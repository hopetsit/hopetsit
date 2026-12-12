// 663 (PAM, lot ACCUEIL — Daniel, 12/12/2026 : « améliorer les alertes de l'accueil ») — LE SERVICE DES ALERTES.
//
// Constat de l'essai sur deux téléphones : le propriétaire n'a vu la candidature « qu'après reconnexion ».
// L'accueil se mettait déjà à jour par la prise temps réel (`notification.new`) et par le push reçu app
// ouverte ; mais si la prise est tombée ET que le push n'arrive pas (le cas de l'essai), plus rien ne bougeait
// avant un retour au premier plan. Ce service donne aux accueils UNE porte d'entrée pour se recharger :
//   · [ping] : appelé quand une notification arrive app ouverte (`push`), sur l'événement de la prise
//     (`socket`), sur un message reçu (`message`), au retour au premier plan (`resume`), après un geste de la
//     personne (`action`) et par la minuterie de l'accueil (`timer`, 60 s, accueil affiché seulement) ;
//   · les appels rapprochés sont REGROUPÉS : jamais deux lectures en même temps, jamais deux lectures à moins
//     de [minGap] l'une de l'autre (la dernière demande est rejouée une fois, à la fin) ;
//   · rien ne clignote : une liste n'est remplacée que si la lecture a réussi ET que son contenu a changé.
//
// Ce qu'il lit lui-même (les deux nouvelles alertes) :
//   · `GET /home663/unread`  → qui m'a écrit sans être lu ([unread]) : carte « N gardiens t'ont écrit » ;
//   · `GET /pawsignals0912/new-requests?hours=24&open=1` → nouvelles demandes à portée ([signals]) : alerte
//     « Nouvelle promenade près de chez toi » du gardien / promeneur.
// Ce qu'il fait relire aux contrôleurs existants (aucune règle nouvelle) : la cloche à chaque tour de
// minuterie ; si elle a bougé (une notification est passée sans push ni prise) → candidatures, réservations,
// candidatures du prestataire ; la liste des demandes quand une demande signalée n'y est pas encore.
//
// Coupe-circuit de l'app : `--dart-define=HOME_ALERTS_663=off` (aucune lecture, aucune minuterie : accueils
// de la 662). Côté serveur : HOME_UNREAD_663=off (carte des messages), PAWSIGNALS_OPEN_663=off (signaux).
//
// 663 (passe AFFICHAGE, défaut G3 du contrôle de ZOE) — « L'EN-TÊTE RESTE SUR L'ANCIEN ÉTAT » : après le
// paiement, l'accueil du promeneur gardait « Camille a retenu ta candidature ! Paiement attendu » et « 1 demande
// près de chez toi » jusqu'au tirer-pour-rafraîchir. Cause : ces textes viennent de l'état LOCAL de l'accueil
// (ses candidatures, le fil « Autour de moi »), que rien ne relisait sur un événement de dossier. [work] est la
// porte d'entrée de ces événements (notification hors chat reçue par push ou par la prise, prise revenue,
// retour au premier plan, geste, cloche qui a bougé) :
//   · TOUT DE SUITE (pas d'attente de [minGap]) : [workRev] change → chaque accueil relit son état local ; les
//     contrôleurs partagés (candidatures, réservations, portée des demandes) sont relus ici ;
//   · une SECONDE passe [confirmDelay] plus tard pour un événement venu du serveur : le serveur prévient parfois
//     avant d'avoir fini d'écrire, la première lecture peut encore rendre l'ancien état ;
//   · accueil pas affiché (autre onglet) : rien n'est lu, la relecture est faite en revenant sur l'accueil ;
//   · un message de chat n'est pas un événement de dossier (la carte des messages a déjà [ping]).
import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/controllers/bookings_refresh657.dart' show TabTimer657;
import 'package:hopetsit/controllers/notifications_controller.dart';
import 'package:hopetsit/controllers/posts_controller.dart';
import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/services/home_position663.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/services/socket_service.dart';
import 'package:hopetsit/utils/home_priority663.dart';
import 'package:hopetsit/utils/map_ui_state.dart' show currentMainTab, navWrapperMounted;
import 'package:hopetsit/utils/suivi661.dart' show ProviderApps661;
import 'package:hopetsit/widgets/cand_banner655.dart' show loadOwnerReach655;

class HomeAlerts663 {
  HomeAlerts663._();

  static const String _sw = String.fromEnvironment('HOME_ALERTS_663', defaultValue: 'on');

  /// Coupe-circuit (remplaçable en test).
  static bool enabled = _sw != 'off';

  // ── Ce que les accueils lisent (dans leur Obx) ─────────────────────────────

  /// Les personnes qui m'ont écrit sans être lues (les deux côtés ; filtrer avec `unreadFor663`).
  static final RxList<UnreadWriter663> unread = <UnreadWriter663>[].obs;

  /// Les nouvelles demandes signalées par le serveur (gardien / promeneur).
  static final RxList<NewRequestSignal663> signals = <NewRequestSignal663>[].obs;

  /// Change quand une demande vient d'être ouverte sur cet appareil (elle n'est plus « nouvelle »).
  static final RxInt openedRev = 0.obs;

  /// 663 (G3) — change à chaque événement de dossier ([work]) : les accueils y branchent la relecture de leur
  /// état local (candidatures retenues, fil « Autour de moi »), sans tirer l'écran.
  static final RxInt workRev = 0.obs;

  // ── Réglages ───────────────────────────────────────────────────────────────

  /// Écart minimal entre deux lectures (regroupe les rafales : push + prise + cloche arrivent ensemble).
  static const Duration minGap = Duration(seconds: 4);

  /// Minuterie de l'accueil affiché (« au plus toutes les 60 s »).
  static const Duration timerPeriod = Duration(seconds: 60);

  /// 663 (G3) — seconde passe après un événement venu du serveur (le serveur a fini d'écrire).
  static const Duration confirmDelay = Duration(milliseconds: 1500);

  /// 663 (G3) — le push et la prise annoncent le MÊME événement à quelques dixièmes d'écart : une seule passe.
  static const Duration workGap = Duration(milliseconds: 700);

  /// Mémoire « demande déjà ouverte », partagée avec la PawMap (`PawSignals0912.kOpenedKey`).
  static const String openedKey = 'pawsig0912_opened';

  /// Raisons qui valent « quelque chose a changé ». La minuterie et le montage n'en sont pas : au montage
  /// les contrôleurs viennent de tout charger, on ne lit que les deux alertes de ce service.
  static const Set<String> _events = <String>{'push', 'socket', 'message', 'resume', 'action'};

  // ── Points remplaçables (tests) ────────────────────────────────────────────
  static Future<dynamic> Function(String path, Map<String, dynamic>? query)? fetchForTest;
  static DateTime Function() clock = DateTime.now;

  /// Relit la cloche et renvoie vrai si le nombre a changé.
  static Future<bool> Function()? bellForTest;

  /// Relectures confiées aux contrôleurs existants.
  static Future<void> Function(String role)? reloadWorkForTest;
  static Future<void> Function()? reloadFeedForTest;
  static void Function()? chatBadgeForTest;
  static Set<String> Function()? knownPostIdsForTest;
  static Map<String, int> Function()? readOpenedForTest;
  static void Function(Map<String, int> v)? writeOpenedForTest;

  /// 663 (G3) — relecture des contrôleurs partagés sur un événement de dossier (tests).
  static Future<void> Function(String role)? reloadEventForTest;

  /// 663 (G3) — l'accueil est-il l'écran affiché ? (tests ; sinon l'onglet courant du menu).
  static bool Function()? homeShownForTest;

  // ── État interne ───────────────────────────────────────────────────────────
  static String _role = '';
  static int _holders = 0;
  static TabTimer657? _timer;
  static bool _busy = false;
  static final Set<String> _pending = <String>{};
  static Timer? _later;
  static DateTime? _lastEnd;
  static bool _socketBound = false;
  static int _runs = 0;
  static Timer? _confirm;
  static DateTime? _lastWork;
  static bool _workPending = false;
  static Worker? _tabWorker;
  static int _works = 0;

  /// Nombre de passes « événement de dossier » faites (tests).
  @visibleForTesting
  static int get works => _works;

  /// Nombre de lectures faites (tests : « pas de rafale »).
  @visibleForTesting
  static int get runs => _runs;

  /// Rôle servi ('' = aucun accueil monté).
  static String get role => _role;

  // ── Branchement par les accueils ───────────────────────────────────────────

  /// initState d'un accueil. [role] : 'owner' | 'sitter' | 'walker'.
  static void attach(String role) {
    if (!enabled) return;
    final String r = _norm(role);
    if (_role != r) {
      // Changement de profil : les alertes de l'ancien profil ne restent pas à l'écran.
      _role = r;
      if (signals.isNotEmpty) signals.clear();
    }
    _holders++;
    Perf657.addResumeListener(_onResume);
    _bindSocket();
    _timer ??= TabTimer657(tab: 0, period: timerPeriod, load: () => ping('timer'))..start();
    // 663 (G3) — un événement arrivé pendant qu'un autre onglet était affiché est relu en revenant sur l'accueil.
    _tabWorker ??= ever<int>(currentMainTab, (int tab) {
      if (tab == 0 && _workPending) work('tab', confirm: false);
    });
    ping('mount');
  }

  /// dispose du même accueil.
  static void detach() {
    if (_holders > 0) _holders--;
    if (_holders > 0) return;
    _timer?.stop();
    _timer = null;
    _later?.cancel();
    _later = null;
    _pending.clear();
    _confirm?.cancel();
    _confirm = null;
    _workPending = false;
    _lastWork = null;
    _tabWorker?.dispose();
    _tabWorker = null;
    Perf657.removeResumeListener(_onResume);
    _unbindSocket();
    // Plus aucun accueil (déconnexion) : rien ne reste en mémoire pour le compte suivant.
    _role = '';
    _feedTried.clear();
    if (unread.isNotEmpty) unread.clear();
    if (signals.isNotEmpty) signals.clear();
  }

  static String _norm(String role) {
    final r = role.toLowerCase().trim();
    return (r == 'sitter' || r == 'walker') ? r : 'owner';
  }

  static void _onResume(Duration away) {
    ping('resume');
    // 663 (G3) — au retour au premier plan, l'état local des accueils est relu tout de suite (les contrôleurs
    // partagés le sont par la lecture ci-dessus) ; seconde passe : au réveil, la première connexion échoue souvent.
    work('resume', controllers: false);
  }

  static void _onMessage(Map<String, dynamic> _) => ping('message');

  static void _bindSocket() {
    if (_socketBound) return;
    try {
      if (!Get.isRegistered<SocketService>()) return;
      Get.find<SocketService>().addMessageNewListener(_onMessage);
      _socketBound = true;
    } catch (_) {/* prise absente : push, retour et minuterie suffisent */}
  }

  static void _unbindSocket() {
    if (!_socketBound) return;
    _socketBound = false;
    try {
      if (Get.isRegistered<SocketService>()) {
        Get.find<SocketService>().removeMessageNewListener(_onMessage);
      }
    } catch (_) {/* rien à retirer */}
  }

  // ── La porte d'entrée ──────────────────────────────────────────────────────

  /// Quelque chose a pu changer : recharge les alertes de l'accueil (regroupé, jamais en rafale).
  /// [reason] : push | socket | message | resume | action | timer | mount. Sans accueil monté : rien.
  static void ping(String reason) {
    if (!enabled || _holders <= 0) return;
    // 663 (G3) — après un geste de la personne (fiche fermée, fil lu), l'état local des accueils est relu aussi.
    if (reason == 'action') work('action', confirm: false, controllers: false);
    _pending.add(reason);
    if (_busy) return; // rejoué à la fin de la lecture en cours
    final DateTime? last = _lastEnd;
    final Duration wait = last == null ? Duration.zero : minGap - clock().difference(last);
    if (wait > Duration.zero) {
      _later ??= Timer(wait, () {
        _later = null;
        unawaited(_drain());
      });
      return;
    }
    unawaited(_drain());
  }

  // ── 663 (G3) — événement de dossier : relecture immédiate ─────────────────────

  static bool _homeShown() {
    final f = homeShownForTest;
    if (f != null) return f();
    return !navWrapperMounted.value || currentMainTab.value == 0;
  }

  /// Un événement de dossier vient d'arriver (candidature acceptée, prix proposé / accepté / refusé, réservation
  /// payée, demande fermée ou attribuée…) : les accueils relisent ce qu'ils affichent, TOUT DE SUITE.
  /// [reason] : type de la notification, ou push | socket | resume | action | timer | tab.
  /// [confirm] : seconde passe [confirmDelay] plus tard (événement venu du serveur).
  /// [controllers] : relire aussi les contrôleurs partagés (faux quand [ping] s'en charge déjà).
  static void work(String reason, {bool confirm = true, bool controllers = true}) {
    if (!enabled || _holders <= 0) return;
    if (!_homeShown()) {
      _workPending = true; // relu en revenant sur l'accueil
      return;
    }
    _fireWork(controllers: controllers || _workPending);
    if (!confirm) return;
    _confirm?.cancel();
    _confirm = Timer(confirmDelay, () {
      _confirm = null;
      if (!enabled || _holders <= 0) return;
      if (!_homeShown()) {
        _workPending = true;
        return;
      }
      _fireWork(controllers: controllers, force: true);
    });
  }

  static void _fireWork({required bool controllers, bool force = false}) {
    final DateTime now = clock();
    final DateTime? last = _lastWork;
    if (!force && last != null && now.difference(last) < workGap) return; // push + prise : le même événement
    _lastWork = now;
    _workPending = false;
    _works++;
    workRev.value++;
    if (controllers) unawaited(_reloadEvent(_role));
  }

  /// Contrôleurs partagés relus sur un événement de dossier : ce que lisent la carte « À faire », les lignes
  /// « Aussi en attente » et la carte « Ta demande ». Jamais d'erreur affichée : chaque liste garde son contenu.
  static Future<void> _reloadEvent(String role) async {
    final f = reloadEventForTest;
    if (f != null) return f(role);
    try {
      if (role == 'owner') {
        if (Get.isRegistered<ApplicationsController>()) {
          unawaited(Get.find<ApplicationsController>().loadApplications(comfort: true));
        }
        if (Get.isRegistered<BookingsController>()) {
          unawaited(Get.find<BookingsController>().loadBookings(silent: true, force: true));
        }
        unawaited(loadOwnerReach655());
        return;
      }
      unawaited(ProviderApps661.refresh(role, minGap: const Duration(seconds: 1)));
      if (role == 'walker' && Get.isRegistered<WalkerBookingsController>()) {
        unawaited(Get.find<WalkerBookingsController>().loadBookings(silent: true, force: true));
      } else if (role == 'sitter' && Get.isRegistered<SitterBookingsController>()) {
        unawaited(Get.find<SitterBookingsController>().loadBookings(silent: true, force: true));
      }
    } catch (_) {/* chaque écran garde ce qu'il affiche */}
  }

  /// Attend la fin des lectures en cours (tests).
  @visibleForTesting
  static Future<void> settle() async {
    for (int i = 0; i < 200 && (_busy || _later != null); i++) {
      await Future<void>.delayed(const Duration(milliseconds: 5));
    }
  }

  static Future<void> _drain() async {
    if (_busy || _pending.isEmpty || !enabled || _holders <= 0) return;
    _busy = true;
    final Set<String> reasons = Set<String>.of(_pending);
    _pending.clear();
    try {
      await _run(reasons);
    } catch (e) {
      debugPrint('[ACCUEIL663] lecture des alertes impossible : $e');
    } finally {
      _busy = false;
      _lastEnd = clock();
    }
    if (_pending.isNotEmpty && _later == null && _holders > 0) {
      _later = Timer(minGap, () {
        _later = null;
        unawaited(_drain());
      });
    }
  }

  static Future<void> _run(Set<String> reasons) async {
    _runs++;
    final String role = _role;
    final bool provider = role == 'sitter' || role == 'walker';
    bool event = reasons.any(_events.contains);

    // 1. Les deux alertes propres à ce service, en même temps.
    final String beforeUnread = _unreadSig(unread);
    await Future.wait<void>(<Future<void>>[
      _loadUnread(),
      if (provider) _loadSignals(),
    ]);
    if (role != _role) return; // profil changé pendant la lecture

    // 2. Tour de minuterie : la cloche. Si elle a bougé, une notification est passée sans push ni prise.
    if (!event && reasons.contains('timer')) {
      if (await _bellChanged()) {
        event = true;
        // 663 (G3) — l'état local des accueils est relu aussi (les contrôleurs le sont à l'étape 3).
        work('timer', confirm: false, controllers: false);
      }
    }

    // 3. Quelque chose a changé : les contrôleurs existants relisent ce que l'accueil affiche.
    if (event) await _reloadWork(role, reasons);

    // 4. Gardien / promeneur : une demande signalée que la liste ne connaît pas encore → la liste est relue,
    //    UNE fois par demande (une demande signalée que la liste ne donne jamais ne la fait pas relire sans fin).
    if (provider) {
      final Set<String> ids = <String>{for (final s in signals) s.postId};
      _feedTried.removeWhere((String id) => !ids.contains(id));
      final Set<String> known = _knownPostIds();
      final List<String> fresh = <String>[
        for (final String id in ids)
          if (!known.contains(id) && !_feedTried.contains(id)) id,
      ];
      if (fresh.isNotEmpty) {
        _feedTried.addAll(fresh);
        await _reloadFeed();
      }
    }

    // 5. La pastille Chat suit la carte des messages (une personne de plus ou de moins).
    if (_unreadSig(unread) != beforeUnread) _chatBadge();
  }

  // ── Lectures ───────────────────────────────────────────────────────────────

  static Future<dynamic> _fetch(String path, Map<String, dynamic>? query) {
    final f = fetchForTest;
    if (f != null) return f(path, query);
    if (!Get.isRegistered<ApiClient>()) return Future<dynamic>.value(null);
    return Get.find<ApiClient>().get(path, queryParameters: query, requiresAuth: true);
  }

  static String _unreadSig(Iterable<UnreadWriter663> l) =>
      l.map((w) => '${w.conversationId}:${w.mySide}:${w.unread}:${w.name}').join('|');

  static Future<void> _loadUnread() async {
    try {
      final dynamic res = await _fetch('/home663/unread', null);
      if (res is! Map) return; // pas de réponse lisible : on garde ce qui est affiché
      final List<UnreadWriter663> list =
          res['on'] == false ? const <UnreadWriter663>[] : parseUnreadWriters663(res);
      if (_unreadSig(list) != _unreadSig(unread)) unread.assignAll(list);
    } catch (_) {
      // Hors ligne ou serveur plus ancien (404) : aucune carte en plus, rien d'effacé.
    }
  }

  static String _signalSig(Iterable<NewRequestSignal663> l) =>
      l.map((s) => '${s.postId}:${s.alertedAt?.millisecondsSinceEpoch ?? 0}').join('|');

  static Future<void> _loadSignals() async {
    try {
      // Mêmes paramètres que la PawMap (`newRequestsQuery663`) : 24 h, demandes ouvertes à portée comprises,
      // mesurées depuis le téléphone quand sa position est connue.
      final q = <String, dynamic>{'hours': '24', 'open': '1'};
      final p = HomePosition663.lastPlace;
      if (p != null && p.lat.abs() <= 90 && p.lng.abs() <= 180 && !(p.lat == 0 && p.lng == 0)) {
        q['lat'] = p.lat.toString();
        q['lng'] = p.lng.toString();
      }
      final dynamic res = await _fetch('/pawsignals0912/new-requests', q);
      if (res is! Map) return;
      final List<NewRequestSignal663> list = parseNewRequestSignals663(res);
      if (_signalSig(list) != _signalSig(signals)) signals.assignAll(list);
    } catch (_) {
      // Hors ligne : l'alerte affichée reste, la liste « Autour de moi » aussi.
    }
  }

  static Future<bool> _bellChanged() async {
    final f = bellForTest;
    if (f != null) return f();
    try {
      if (!Get.isRegistered<NotificationsController>()) return false;
      final c = Get.find<NotificationsController>();
      final int before = c.unreadCount.value;
      await c.refreshUnreadCount();
      return c.unreadCount.value != before;
    } catch (_) {
      return false;
    }
  }

  /// Relectures confiées aux contrôleurs existants — sans jamais doubler une lecture :
  ///   · push et prise : `NotificationsController` et la bande de l'accueil relisent déjà candidatures,
  ///     réservations et « Mes candidatures » → rien ici ;
  ///   · retour au premier plan, cloche qui a bougé, geste de la personne : relecture « de confort » (elle
  ///     rejoint une lecture déjà en vol au lieu d'en lancer une seconde).
  static Future<void> _reloadWork(String role, Set<String> reasons) async {
    if (reasons.where(_events.contains).every((String r) => r == 'push' || r == 'socket' || r == 'message') &&
        !reasons.contains('timer')) {
      return;
    }
    final f = reloadWorkForTest;
    if (f != null) return f(role);
    try {
      if (role == 'owner') {
        if (Get.isRegistered<ApplicationsController>()) {
          await Get.find<ApplicationsController>().loadApplications(comfort: true);
        }
        if (Get.isRegistered<BookingsController>()) {
          unawaited(Get.find<BookingsController>().loadBookings(silent: true));
        }
        return;
      }
      await ProviderApps661.refresh(role, minGap: const Duration(seconds: 3));
      if (role == 'walker' && Get.isRegistered<WalkerBookingsController>()) {
        unawaited(Get.find<WalkerBookingsController>().loadBookings(silent: true));
      } else if (role == 'sitter' && Get.isRegistered<SitterBookingsController>()) {
        unawaited(Get.find<SitterBookingsController>().loadBookings(silent: true));
      }
    } catch (_) {/* chaque écran garde ce qu'il affiche */}
  }

  static Set<String> _knownPostIds() {
    final f = knownPostIdsForTest;
    if (f != null) return f();
    try {
      if (!Get.isRegistered<PostsController>()) return <String>{};
      final c = Get.find<PostsController>();
      return <String>{
        for (final p in c.reservationRequests) p.id,
        for (final p in c.posts) p.id,
      };
    } catch (_) {
      return <String>{};
    }
  }

  /// Demandes signalées pour lesquelles la liste a déjà été relue.
  static final Set<String> _feedTried = <String>{};
  static Future<void> _reloadFeed() async {
    final f = reloadFeedForTest;
    if (f != null) return f();
    try {
      if (Get.isRegistered<PostsController>()) {
        await Get.find<PostsController>().loadReservationRequests();
      }
    } catch (_) {/* la liste garde son contenu */}
  }

  static void _chatBadge() {
    final f = chatBadgeForTest;
    if (f != null) return f();
    try {
      if (Get.isRegistered<NotificationsController>()) {
        Get.find<NotificationsController>().scheduleChatBadgeResync();
      }
    } catch (_) {/* la pastille se recale au prochain retour */}
  }

  // ── « Déjà ouverte » (mémoire partagée avec la PawMap) ─────────────────────

  static Map<String, int> _readOpened() {
    final f = readOpenedForTest;
    if (f != null) return f();
    try {
      final raw = GetStorage().read(openedKey);
      if (raw is Map) return raw.map((k, v) => MapEntry(k.toString(), v is int ? v : 0));
    } catch (_) {/* stockage indisponible : rien de mémorisé */}
    return <String, int>{};
  }

  /// Demandes déjà ouvertes sur cet appareil (14 jours).
  static Set<String> openedPostIds() {
    final int cut = clock().subtract(const Duration(days: 14)).millisecondsSinceEpoch;
    final m = _readOpened()..removeWhere((_, t) => t < cut);
    return m.keys.toSet();
  }

  /// La personne vient d'ouvrir la fiche de cette demande : elle n'est plus « nouvelle » (ni ici, ni sur la
  /// PawMap). La demande reste dans la liste « Autour de moi ».
  static void markOpened(String postId) {
    final String id = postId.trim();
    if (id.isEmpty) return;
    final m = _readOpened();
    m[id] = clock().millisecondsSinceEpoch;
    final w = writeOpenedForTest;
    if (w != null) {
      w(m);
    } else {
      try {
        GetStorage().write(openedKey, m);
      } catch (_) {/* stockage plein : sans importance */}
    }
    openedRev.value++;
  }

  /// La personne vient de lire ce fil : la carte s'efface tout de suite, puis le serveur confirme.
  static void markRead(String conversationId) {
    final String id = conversationId.trim();
    if (id.isEmpty) return;
    if (unread.any((w) => w.conversationId == id)) {
      unread.removeWhere((w) => w.conversationId == id);
    }
    ping('action');
  }

  // ── Tests ──────────────────────────────────────────────────────────────────

  @visibleForTesting
  static void resetForTest() {
    _timer?.stop();
    _timer = null;
    _later?.cancel();
    _later = null;
    _pending.clear();
    _busy = false;
    _lastEnd = null;
    _feedTried.clear();
    _holders = 0;
    _role = '';
    _runs = 0;
    _confirm?.cancel();
    _confirm = null;
    _lastWork = null;
    _workPending = false;
    _works = 0;
    _tabWorker?.dispose();
    _tabWorker = null;
    workRev.value = 0;
    reloadEventForTest = null;
    homeShownForTest = null;
    Perf657.removeResumeListener(_onResume);
    _unbindSocket();
    unread.clear();
    signals.clear();
    openedRev.value = 0;
    enabled = _sw != 'off';
    clock = DateTime.now;
    fetchForTest = null;
    bellForTest = null;
    reloadWorkForTest = null;
    reloadFeedForTest = null;
    chatBadgeForTest = null;
    knownPostIdsForTest = null;
    readOpenedForTest = null;
    writeOpenedForTest = null;
  }
}
