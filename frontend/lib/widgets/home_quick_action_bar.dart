// v21 — Home Quick Action Bar.
//
// A self-contained, reactive notification bar that sits below the AppBar on
// the 3 home screens (owner / sitter / walker). It is INVISIBLE by default
// and only renders when the user has an urgent action to take :
//
//   OWNER  →  ① a sitter/walker just accepted their request → "Pay €X"
//             ② a payment is pending past its deadline → "Pay now" (orange)
//
//   SITTER →  ① a new booking request is waiting → "Accept ✓ / Refuse ✗"
//             ② a payment was just received → "Voir détails"
//
//   WALKER →  same as sitter, with green accent.
//
// The widget reuses the existing `BookingsController` / `SitterBookingsController`
// / `WalkerBookingsController` — it does NOT make its own API calls, just
// observes the existing RxList<BookingModel>. If the controller isn't
// registered yet (rare race), it renders nothing and waits for the next frame.
//
// USAGE (single line) :
//   HomeQuickActionBar(role: 'owner')
//
// Insert directly under the AppBar in each home screen's body, before the
// existing scrollable content. NOTHING else needs to change.

import 'package:hopetsit/utils/care677.dart';
import 'dart:async';

import 'package:hopetsit/views/service_provider/open_profile676.dart';
import 'package:hopetsit/utils/note671.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/services/service_tracking_helper.dart';
import 'package:hopetsit/views/booking/handover/return_status667.dart';
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart';
import 'package:hopetsit/views/booking/widgets/rdv661.dart' show rdvCodeOpensText661;
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/widgets/banner_confirm3110.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/controllers/bookings_refresh657.dart';
import 'package:hopetsit/controllers/friend_controller.dart';
import 'package:hopetsit/controllers/notifications_controller.dart';
import 'package:hopetsit/controllers/posts_controller.dart';
import 'package:hopetsit/controllers/publish_reservation_request_controller.dart';
import 'package:hopetsit/services/supply_city600.dart';
import 'package:hopetsit/utils/publish_draft600.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/friendship_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/repositories/walker_repository.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart' as snack;
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/map_ui_state.dart';
import 'package:hopetsit/views/booking/bookings_history_screen.dart';
import 'package:hopetsit/views/booking/handover/handover_action_sheet.dart';
import 'package:hopetsit/views/profile/widgets/contact_info_gate.dart';
import 'package:hopetsit/views/friends/friends_screen.dart';
import 'package:hopetsit/views/invoices/invoices_screen.dart';
import 'package:hopetsit/views/chat_shared/chat_open0812.dart';
import 'package:hopetsit/widgets/code_soon672.dart';
// v23.1.327 — écrans de chat pour le bouton "Discuter" du sheet Paiement.
import 'package:hopetsit/views/pet_owner/chat/chat_screen.dart';
import 'package:hopetsit/views/pet_owner/chat/individual_chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_individual_chat_screen.dart';
import 'package:hopetsit/views/payment/airwallex_payment_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/my_posts_screen.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/dates620_candidates.dart';
import 'package:hopetsit/views/service_provider/service_provider_detail_screen.dart';
import 'package:hopetsit/views/service_provider/walker_detail_screen.dart';
import 'package:hopetsit/widgets/action_banner_kit.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart';
import 'package:hopetsit/widgets/home_alerts663.dart' show roleColor663;
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/service_confirmation_card.dart';
import 'package:hopetsit/widgets/verified_badge.dart';
import 'package:hopetsit/widgets/submit_review_dialog.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/utils/booking_date_format.dart';
import 'package:hopetsit/utils/slot_display663.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/widgets/status0912.dart';

class HomeQuickActionBar extends StatefulWidget {
  final String role; // 'owner' | 'sitter' | 'walker'
  // PAM-B 3110 — les 3 accueils portent désormais l'état neutre (« Publie ta
  // première demande » / « Pas de demande en attente ») DANS leur hero : la
  // bande ne rend alors rien. Les bandeaux d'action (payer, candidats, amis…)
  // restent exactement les mêmes.
  final bool hideNeutral;

  /// 667 (accord de Daniel, 14/12) — accueil propriétaire : sa carte principale
  /// dit déjà payer / candidats / remise ; la bande n'y montre QUE les demandes
  /// d'ami et les invitations Famille. Depuis la 661 elle était entièrement
  /// cachée : ces deux-là ne se voyaient plus que dans la cloche.
  final bool socialOnly;
  const HomeQuickActionBar({
    super.key,
    required this.role,
    this.hideNeutral = false,
    this.socialOnly = false,
  });

  @override
  State<HomeQuickActionBar> createState() => _HomeQuickActionBarState();
}

class _HomeQuickActionBarState extends State<HomeQuickActionBar>
    with SingleTickerProviderStateMixin, WidgetsBindingObserver {
  late final AnimationController _pulse;
  // v22.1 — Bug 14a : worker pour réagir aux nouvelles notifs.
  Worker? _notifWorker;
  Worker? _reachWorker655; // 655
  Timer? _periodicRefresh;
  // 657 (raccord 2) — PERF657=on : la liste des réservations a SA minuterie
  // dans son contrôleur ; il ne reste ici que celle des candidatures du
  // propriétaire, qui ne tourne que sur l'Accueil affiché, app au premier plan.
  TabTimer657? _appsTimer657;
  // Minuterie de la liste des réservations (dans son contrôleur) : tenue en
  // vie tant que ce bandeau est monté. Envoi différé de la langue (ci-dessous).
  BookingsRefresh657? _bookingsHold657;
  Timer? _localeSync657;
  // Portée des demandes (GET /posts/my) : relue quand les candidatures
  // changent, sinon au plus toutes les 2 minutes (avant : à chaque relecture
  // des candidatures, soit toutes les 30 s).
  String? _reachSig657;
  DateTime? _reachAt657;
  static const Duration _reachGap657 = Duration(minutes: 2);
  // v23.1 — bug fix : persisted dismiss list. The X button on the banner
  // adds the booking id here AND to GetStorage so the banner stays hidden
  // across app restarts. Cleared at logout to avoid leaking across accounts
  // (see auth_controller._forceDelete).
  final Set<String> _dismissedIds = <String>{};
  final GetStorage _bannerStorage = GetStorage();
  // v23.1 — debounce double-tap on ✓/✗. Without this, two quick taps
  // both fire respondToBooking → second call hits 'Booking already X'
  // / a 500 (race on save), and the user sees a confusing red toast.
  bool _isResponding = false;
  // v569 — état voulu du point pulsé (cf. _syncPulse).
  bool _pulseWanted = false;

  // v600 NEO — propriétaire à 0 demande : « Publie ta première demande —
  // N gardiens et promeneurs à <ville> ». N vient de /supply/city (ville du
  // profil) ; rien si 0 ou inconnu.
  int? _supplyTotal600;
  String _city600 = '';

  void _loadSupply600() {
    if (widget.role != 'owner') return;
    _city600 = profileCity600();
    if (_city600.isEmpty) return;
    fetchSupplyTotal600(_city600).then((n) {
      if (mounted && n != _supplyTotal600) setState(() => _supplyTotal600 = n);
    });
  }

  /// Vrai quand le propriétaire n'a aucune demande publiée (liste chargée).
  /// Lit des observables : à appeler DANS l'Obx de la bande.
  bool _ownerFirstRequest600() {
    if (widget.role != 'owner' || !Get.isRegistered<PostsController>()) {
      return false;
    }
    final pc = Get.find<PostsController>();
    if (pc.isLoading.value) return false;
    String? uid;
    try {
      final p = GetStorage().read(StorageKeys.userProfile);
      if (p is Map) uid = (p['id'] ?? p['_id'])?.toString();
    } catch (e, st) {
      AppLog655.warn(
        'LOAD_FAILED',
        screen: 'home_quick_action_bar',
        error: e,
        stack: st,
      );
    }
    if (uid == null || uid.isEmpty) return false;
    final mine =
        pc.posts.where((p) => p.owner.id == uid).length +
        pc.postsWithoutMedia.where((p) => p.owner.id == uid).length;
    return mine == 0;
  }

  void _openPublish600() {
    Get.to(() => const PublishReservationRequestScreen())?.then((r) {
      if (!mounted) return;
      if (r == PublishReservationRequestController.kPublishedResult600 &&
          Get.isRegistered<PostsController>()) {
        Get.find<PostsController>().refreshPosts();
      }
    });
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _loadSupply600());
    // v23.1 part 250 — perf : observer lifecycle pour couper le timer de
    // refresh quand l'app passe en background (cf. didChangeAppLifecycleState).
    WidgetsBinding.instance.addObserver(this);
    // v23.1 — hydrate the dismiss set from disk so dismissed banners stay
    // hidden after app restart.
    try {
      final raw = _bannerStorage.read(StorageKeys.dismissedBannerBookings);
      if (raw is List) {
        for (final id in raw) {
          if (id is String && id.isNotEmpty) _dismissedIds.add(id);
        }
      }
    } catch (_) {
      /* 655 : mémoire illisible : aucune carte masquée (voulu) */
    }

    // v569 — UN SEUL AnimationController pour toute la bande (le point
    // d'urgence). Il ne tourne QUE si un état attend une action et il est
    // coupé dès que la bande est neutre ou que l'app passe en arrière-plan.
    _pulse = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1100),
    );

    // v22.1 — Bug 14a : refresh proactif de la liste de bookings.
    //   1. Force reload AU MOUNT (le user a peut-être manqué des updates
    //      pendant qu'il était sur un autre tab).
    //   2. Écoute le compteur de notifs : si une nouvelle notif arrive
    //      (typiquement "Réservation acceptée"), on relance loadBookings()
    //      → la barre passe de "Tout est à jour" à "Payer X€" en moins de 1s.
    //   3. Backup periodic refresh toutes les 30s pour les sessions très
    //      longues sans push.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      // v23.1 part 20 — owner banner needs ApplicationsController. Register it
      // here if the owner just landed on the home screen and no other screen
      // had a chance to put() it yet — otherwise the banner can't show new
      // candidatures before the owner navigates somewhere else.
      // 657 (raccord 10) — né après la 1re image : la bande ne le lisait pas
      // encore (bandeau des candidats absent jusqu'à une reconstruction).
      bool late657 = false;
      if (widget.role == 'owner' &&
          !Get.isRegistered<ApplicationsController>()) {
        try {
          Get.put(ApplicationsController());
          late657 = true;
        } catch (_) {
          /* noop */
        }
      }
      // 655 — chaque nouvelle liste de candidatures relit la portée des
      // demandes (`reach0512` : prévenus, candidats) pour le bandeau et le haut.
      if (widget.role == 'owner' &&
          Flags644.homeBanner &&
          _reachWorker655 == null &&
          Get.isRegistered<ApplicationsController>()) {
        _reachSig657 = _appsSig657();
        _reachAt657 = Perf657.now; // l'accueil la charge à son montage
        _reachWorker655 = debounce(
          Get.find<ApplicationsController>().applications,
          (_) => _reloadReach657(),
          time: const Duration(milliseconds: 700),
        );
      }
      // v23.1.337 — Daniel : "je veux que la demande d'amis s'affiche dans
      // la bande et qu'on puisse voir le profil de celui qui me demande".
      // On enregistre FriendController ici (s'il ne l'est pas déjà) → son
      // onInit() charge incomingRequests ET attache les listeners socket
      // (friend_request:received) → la bande réagit en temps réel sur les
      // 3 home screens (owner/sitter/walker). Si déjà enregistré, on force
      // un loadRequests() pour rafraîchir au mount.
      try {
        if (!Get.isRegistered<FriendController>()) {
          Get.put(FriendController());
        } else {
          Get.find<FriendController>().loadRequests();
        }
      } catch (_) {
        /* noop */
      }
      // v23.1.348 — Daniel : "la langue doit suivre le système dès
      // l'installation". La bande est montée sur les 3 home screens juste
      // après le login → on synchronise la langue UI (choisie ou héritée du
      // téléphone) vers le backend pour les notifications/emails. Best-effort,
      // 1 fois par session (garde interne).
      if (Perf657.on) {
        // 657 (raccord 2) — cette écriture (une fois par session) partait au
        // milieu des lectures du démarrage : toute écriture avance le compteur
        // « quelque chose a changé », et plus aucune lecture identique en vol
        // ne pouvait être partagée (réservations, candidatures, annonces,
        // conversations relues deux fois). Envoyée 5 s plus tard, sans effet
        // sur l'écran (langue des notifications et e-mails côté serveur).
        // Annulée si le bandeau disparaît avant (le suivant la renverra).
        if (mounted) {
          _localeSync657 = Timer(const Duration(seconds: 5), () {
            LocalizationService.syncToBackend();
          });
        }
      } else {
        LocalizationService.syncToBackend();
      }
      // 657 (raccord 2) — le contrôleur des réservations (et celui des
      // candidatures) vient de charger à sa création : au montage, relecture
      // de confort seulement (sautée si une lecture est en vol ou toute
      // récente, sans rien de changé). PERF657=off : relecture forcée (656).
      // 657 (raccord 10) — le contrôleur des réservations du rôle peut naître
      // ICI (après la 1re image) : la bande le relit alors tout de suite, au
      // lieu d'attendre une reconstruction (bandeaux payé / à payer muets).
      final bool hadRx657 = _bookingsRxForRole() != null;
      _refreshBookings(comfort: Perf657.on);
      if (mounted && (late657 || (!hadRx657 && _bookingsRxForRole() != null))) {
        setState(() {});
      }
      if (mounted && _bookingsHold657 == null) {
        _bookingsHold657 = _bookingsRefreshForRole657()?..hold();
      }
      if (Get.isRegistered<NotificationsController>()) {
        final notifs = Get.find<NotificationsController>();
        _notifWorker = ever<int>(notifs.unreadCount, (_) {
          // 657 (raccord 2) — première lecture du compteur depuis le
          // lancement : GetX prévient même sans changement ; ce n'est pas
          // une notification, tout vient d'être chargé au montage.
          if (Perf657.on && notifs.unreadFirstSync657) return;
          _refreshBookings();
          // v23.1.338 — une notif (demande d'ami OU invitation famille) arrive
          // → on rafraîchit aussi le social pour que la bande la surface en
          // temps réel. (le friend_request socket couvre déjà les demandes,
          // mais les invitations famille n'ont pas de listener dédié.)
          _refreshSocial();
        });
      }
      _startPeriodicRefresh();
    });
  }

  // v23.1 part 250 — perf : le timer de refresh 30s tournait meme quand
  // l'app etait en background (le widget reste monte dans l'IndexedStack
  // du nav bottom). 3 appels reseau toutes les 30s pour rien → reveils
  // CPU + radio + batterie sur low-end. On le coupe en background et on
  // le relance au resume (meme pattern que paw_map_screen v243 round 3).
  void _startPeriodicRefresh() {
    if (Perf657.on) {
      // 657 (raccord 2) — UNE minuterie par donnée : les réservations ont la
      // leur dans leur contrôleur (`BookingsRefresh657`). Ici, seulement les
      // candidatures du propriétaire, Accueil affiché et app au premier plan ;
      // rattrapées en revenant sur l'Accueil ou au premier plan.
      if (widget.role == 'owner' && _appsTimer657 == null) {
        _appsTimer657 = TabTimer657(
          tab: 0,
          period: const Duration(seconds: 30),
          load: _reloadApplications657,
        )..start();
      }
      return;
    }
    _periodicRefresh?.cancel();
    _periodicRefresh = Timer.periodic(const Duration(seconds: 30), (_) {
      if (mounted) _refreshBookings();
    });
  }

  void _reloadApplications657() {
    if (!mounted || !Get.isRegistered<ApplicationsController>()) return;
    Get.find<ApplicationsController>().loadApplications(comfort: true);
  }

  /// Empreinte des candidatures (id + état) : la portée n'est relue que si
  /// elle change… ou au plus toutes les 2 minutes.
  String _appsSig657() {
    if (!Get.isRegistered<ApplicationsController>()) return '';
    final list = Get.find<ApplicationsController>().applications;
    return list.map((a) => '${a.id}:${a.status}:${a.updatedAt}').join('|');
  }

  void _reloadReach657() {
    if (!Perf657.on) {
      loadOwnerReach655();
      return;
    }
    final sig = _appsSig657();
    final at = _reachAt657;
    final stale =
        !ownerReachLoaded655.value ||
        at == null ||
        Perf657.now.difference(at) >= _reachGap657;
    if (sig == _reachSig657 && !stale) return;
    _reachSig657 = sig;
    _reachAt657 = Perf657.now;
    loadOwnerReach655();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    super.didChangeAppLifecycleState(state);
    if (!mounted) return;
    if (state == AppLifecycleState.resumed) {
      // Refresh immediat au retour + relance le timer.
      // 657 (raccord 2) — PERF657=on : le contrôleur des réservations relit
      // lui-même au retour (une fois) et `_appsTimer657` les candidatures.
      if (!Perf657.on) {
        _refreshBookings();
        _startPeriodicRefresh();
      }
      // v569 — relance le point pulsé seulement s'il est encore attendu.
      if (_pulseWanted) _startPulse657();
    } else {
      // paused / inactive / detached / hidden → coupe le timer.
      _periodicRefresh?.cancel();
      _periodicRefresh = null;
      // v569 — aucune animation ne tourne en arrière-plan.
      if (_pulse.isAnimating) _pulse.stop();
    }
  }

  /// 657 (raccord 11, ZOE) — le point d'urgence (visages des candidats, bandeau
  /// « à payer »…) battait SANS FIN : ~60 images/s sur l'accueil sans aucun
  /// geste (batterie, chauffe). Il bat 3 fois (aller-retour, ~6,6 s) à
  /// l'arrivée du bandeau et au retour dans l'app, puis se pose.
  /// PERF657=off : boucle d'avant.
  static const int _kPulseHalfCycles657 = 6;
  void _startPulse657() {
    if (_pulse.isAnimating) return;
    if (!Perf657.on) {
      _pulse.repeat(reverse: true);
      return;
    }
    _pulse
        .repeat(reverse: true, count: _kPulseHalfCycles657)
        .whenCompleteOrCancel(() {
          if (mounted && !_pulse.isAnimating) _pulse.value = 0;
        });
  }

  /// v569 — démarre / arrête l'unique animation du point d'urgence. Appelé
  /// depuis `build` : on repousse l'action APRÈS la frame pour ne jamais
  /// notifier un listener pendant la construction de l'arbre.
  void _syncPulse(bool wanted) {
    if (_pulseWanted == wanted) return;
    _pulseWanted = wanted;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      if (_pulseWanted) {
        _startPulse657();
      } else if (_pulse.isAnimating) {
        _pulse.stop();
        _pulse.value = 0;
      }
    });
  }

  /// [comfort] (PERF657=on) : relecture de confort, sautée si une lecture
  /// identique est en vol ou toute récente sans rien de changé.
  void _refreshBookings({bool comfort = false}) {
    try {
      // v532 — LA BANDE ÉTAIT MUETTE CHEZ LE GARDIEN ET LE PROMENEUR.
      // Daniel : « regarde bien que tous les bandeaux marchent sur tous les
      // profils ». Ici, on ne rafraîchissait que si le contrôleur de
      // réservations du rôle était DÉJÀ enregistré — et personne ne
      // l'enregistrait depuis l'accueil. Côté propriétaire, le
      // `Get.put(ApplicationsController())` de l'initState sauvait la mise ;
      // côté gardien et promeneur, tant que l'utilisateur n'avait pas ouvert
      // son écran « Réservations » au moins une fois, `_bookingsRxForRole()`
      // renvoyait null et AUCUN bandeau de réservation ne pouvait s'afficher
      // (paiement reçu, service à démarrer, argent versé…). On enregistre donc
      // le contrôleur manquant, comme pour le propriétaire.
      switch (widget.role) {
        case 'walker':
          if (!Get.isRegistered<WalkerBookingsController>()) {
            Get.put(WalkerBookingsController());
          } else {
            final c = Get.find<WalkerBookingsController>();
            comfort
                ? c.loadBookings(silent: true, minGap: Perf657.bookingsTabGap)
                : c.loadBookings();
          }
          break;
        case 'sitter':
          if (!Get.isRegistered<SitterBookingsController>()) {
            Get.put(SitterBookingsController());
          } else {
            final c = Get.find<SitterBookingsController>();
            comfort
                ? c.loadBookings(silent: true, minGap: Perf657.bookingsTabGap)
                : c.loadBookings();
          }
          break;
        case 'owner':
        default:
          if (!Get.isRegistered<BookingsController>()) {
            Get.put(BookingsController());
          } else {
            final c = Get.find<BookingsController>();
            comfort
                ? c.loadBookings(silent: true, minGap: Perf657.bookingsTabGap)
                : c.loadBookings();
          }
          // v23.1 part 20 — owner banner reads candidates too. When a walker
          // (or sitter) submits an application, only the ApplicationsController
          // is updated by the backend ; the BookingsController stays empty
          // until the owner accepts. Without refreshing here the banner
          // stayed on "Tout est à jour" forever — bug Daniel reported.
          if (Get.isRegistered<ApplicationsController>()) {
            Get.find<ApplicationsController>().loadApplications(
              comfort: comfort,
            );
          }
      }
    } catch (e, st) {
      AppLog655.warn(
        'LOAD_FAILED',
        screen: 'home_quick_action_bar',
        error: e,
        stack: st,
      );
      /* noop */
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _pulse.dispose();
    _notifWorker?.dispose();
    _reachWorker655?.dispose();
    _periodicRefresh?.cancel();
    _appsTimer657?.stop();
    _localeSync657?.cancel();
    _bookingsHold657?.release();
    super.dispose();
  }

  BookingsRefresh657? _bookingsRefreshForRole657() {
    switch (widget.role) {
      case 'walker':
        return Get.isRegistered<WalkerBookingsController>()
            ? Get.find<WalkerBookingsController>().refresh657
            : null;
      case 'sitter':
        return Get.isRegistered<SitterBookingsController>()
            ? Get.find<SitterBookingsController>().refresh657
            : null;
      default:
        return Get.isRegistered<BookingsController>()
            ? Get.find<BookingsController>().refresh657
            : null;
    }
  }

  // ─── Helpers ────────────────────────────────────────────────────────────

  /// Read the right Rx list of bookings depending on the user role.
  /// Returns null if the controller isn't registered yet (the bar simply
  /// hides until the controller boots).
  RxList<BookingModel>? _bookingsRxForRole() {
    switch (widget.role) {
      case 'walker':
        return Get.isRegistered<WalkerBookingsController>()
            ? Get.find<WalkerBookingsController>().bookings
            : null;
      case 'sitter':
        return Get.isRegistered<SitterBookingsController>()
            ? Get.find<SitterBookingsController>().bookings
            : null;
      case 'owner':
      default:
        return Get.isRegistered<BookingsController>()
            ? Get.find<BookingsController>().bookings
            : null;
    }
  }

  /// Pick the most-urgent action across the booking list, or null when
  /// nothing actionable shows up.
  _QuickAction? _pickAction(List<BookingModel> bookings) {
    if (bookings.isEmpty) return null;

    // Priority 1 — pending payment for OWNER.
    if (widget.role == 'owner') {
      // v22.2 — Bug 16c : aggregate les bookings à payer pour afficher leur
      // count quand y en a plus de 1.
      // v23.1 part 65 — Bug 1 : exclude bookings whose service date is
      // already past (>3 days). Without this guard, owner reconnecting
      // weeks later sees stale "X a accepté" banners for bookings the
      // service date already lapsed — Daniel reported "anciens paiements
      // ressortent à reconnexion". We give a small 3-day grace window so
      // a same-day booking that just lapsed still shows briefly.
      final nowDateMs = DateTime.now().millisecondsSinceEpoch;
      const grace3DaysMs = 3 * 24 * 60 * 60 * 1000;
      final acceptedToPay = bookings.where((b) {
        final status = b.status.toLowerCase();
        final pay = (b.paymentStatus ?? '').toLowerCase();
        if (pay == 'paid') return false;
        if (_dismissedIds.contains(b.id)) return false;
        // Exclude cancelled / refunded / completed bookings.
        if (status == 'cancelled' ||
            status == 'refunded' ||
            status == 'completed' ||
            status == 'rejected' ||
            status == 'expired') {
          return false;
        }
        // Exclude stale bookings — service date already > 3 days past.
        final serviceMs = DateTime.tryParse(b.date)?.millisecondsSinceEpoch;
        if (serviceMs != null && (nowDateMs - serviceMs) > grace3DaysMs) {
          return false;
        }
        return status == 'accepted' ||
            status == 'agreed' ||
            status == 'mutually_accepted';
      }).toList();

      if (acceptedToPay.isNotEmpty) {
        // v22.2 — Bug 16b : fallback "Le prestataire" si sitter.name vide
        // (cas où l'API ne populate pas le champ sitter/walker correctement).
        final b = acceptedToPay.first;
        // v23.1.346 — audit traductions : ces labels étaient codés en dur en
        // FRANÇAIS (affichés tels quels en UI es/de/it/pt/en) → clés 6 langues.
        final providerName = b.sitter.name.trim().isNotEmpty
            ? b.sitter.name
            : 'band_provider_fallback'.tr;
        final isWalker = (b.serviceType ?? '').toLowerCase().contains(
          'walking',
        );
        final extraCount = acceptedToPay.length - 1;
        // 644 (ZOE) — réservation « payer plus tard » en cours : « Réservé
        // jusqu'au … » (le prénom passe dans le sous-titre), pas « a accepté ! ».
        final String? held644 = extraCount > 0
            ? null
            : heldBannerTitle644(
                b.id,
                Get.isRegistered<ApplicationsController>()
                    ? Get.find<ApplicationsController>().applications
                    : const <ApplicationModel>[],
              );
        // 651 (PAM) — défaut 4 de ZOE : « Test Sitter a accepté ! » alors que
        // c'est le PROPRIÉTAIRE qui a choisi la candidature. Si la réservation
        // vient d'une candidature choisie : « Tu as choisi Test Sitter ! ».
        // « … a accepté ! » reste pour une demande acceptée par le prestataire.
        // 655 (Daniel, 05/12 — même famille que le bandeau des candidats) :
        // prénom seulement, et « Rex · 25 → 28 déc. » (plus un seul jour).
        final String name655 = Flags644.homeBanner
            ? (providerName.trim().split(RegExp(r'\s+')).first)
            : providerName;
        final String? chose651 = ownerPayTitle651(
          bookingId: b.id,
          providerName: name655,
          extraCount: extraCount,
          applications: Get.isRegistered<ApplicationsController>()
              ? Get.find<ApplicationsController>().applications
              : const <ApplicationModel>[],
        );
        final title =
            held644 ??
            chose651 ??
            (extraCount > 0
                ? 'band_owner_pay_title_extra'.trParams({
                    'name': providerName,
                    'count': extraCount.toString(),
                  })
                : 'band_owner_pay_title'.trParams({'name': providerName}));
        // Total agrégé si plusieurs bookings.
        double totalToPay = 0;
        String? aggCurrency;
        for (final bk in acceptedToPay) {
          final amt = (bk.pricing?.totalPrice ?? bk.totalAmount ?? 0)
              .toDouble();
          totalToPay += amt;
          aggCurrency ??= bk.pricing?.currency ?? bk.sitter.currency;
        }
        final ctaLabel = extraCount > 0
            ? 'band_cta_pay_all'.trParams({
                'amount': CurrencyHelper.format(
                  aggCurrency ?? 'EUR',
                  totalToPay,
                ),
              })
            : 'band_cta_pay'.trParams({
                'amount': CurrencyHelper.format(
                  b.pricing?.currency ?? b.sitter.currency,
                  (b.pricing?.totalPrice ?? b.totalAmount ?? 0).toDouble(),
                ),
              });
        return _QuickAction(
          kind: _Kind.ownerPay,
          color: isWalker ? const Color(0xFF078A3C) : const Color(0xFF2B6AFD),
          // v569 — « à payer » : orange du rôle propriétaire, quel que soit
          // le prestataire (le nombre d'autres paiements est déjà dans le
          // titre, donc pas de pastille « +N » en plus).
          tone: ActionTone.pay,
          icon: Icons.celebration_rounded,
          title: title,
          subtitle: Flags644.homeBanner
              ? ownerPaySubtitle655(b, held: held644 != null ? name655 : '')
              : '${held644 != null ? '$providerName · ' : ''}${_serviceLabel(b.serviceType)} ${b.petName} — '
                    '${_dateLabel(b)}',
          ctaLabel: ctaLabel,
          booking: b,
          pulse: false,
          allBookingIds: acceptedToPay.map((bk) => bk.id).toList(),
        );
      }
      // v23.1.341 — Daniel : "la fin du service passe par le bandeau, plus
      // simple". Le prestataire a marqué "J'ai rendu l'animal" → l'owner doit
      // confirmer (c'est CE clic qui libère le paiement). Priorité haute :
      // juste après le paiement dû, avant les bannières d'information.
      for (final b in bookings) {
        if ((b.paymentStatus ?? '').toLowerCase() != 'paid') continue;
        if (b.confirmationStatus != 'awaiting_confirmation') continue;
        // v448 — AUDIT : anti-zombie. (1) Une résa annulée/remboursée ne doit
        // jamais demander « Confirme la fin ». (2) Borne d'ancienneté : si la
        // date de service est passée de plus de 30 jours, on n'affiche plus la
        // bannière (vieux profil/test bloqué en awaiting_confirmation qui
        // ressortait à CHAQUE reconnexion, et non masquable).
        final st = b.status.toLowerCase();
        if (st == 'cancelled' ||
            st == 'refunded' ||
            st == 'rejected' ||
            st == 'expired') {
          continue;
        }
        final svcMs = DateTime.tryParse(b.date)?.millisecondsSinceEpoch;
        if (svcMs != null &&
            (DateTime.now().millisecondsSinceEpoch - svcMs) >
                30 * 24 * 60 * 60 * 1000) {
          continue;
        }
        final providerName = b.sitter.name.trim().isNotEmpty
            ? b.sitter.name
            : 'role_sitter'.tr;
        return _QuickAction(
          kind: _Kind.serviceAction,
          color: const Color(0xFFE53715), // orange owner
          tone: ActionTone.live, // remise / rendu de l'animal
          icon: Icons.task_alt_rounded,
          title: 'band_owner_confirm_title'.tr,
          subtitle: 'band_owner_confirm_subtitle'.trParams({
            'name': providerName,
          }),
          ctaLabel: 'band_cta_confirm'.tr,
          booking: b,
          pulse: true,
        );
      }
      // v23.1 part 49 — owner-side "Paiement effectué" banner.
      // v23.1 part 65 — Bug 2 : aggregate ALL recently-paid bookings into
      // allBookingIds so a single tap on X dismisses every paid banner at
      // once instead of needing 1 tap per booking (Daniel : "je dois
      // appuyer 4 fois sur fermer avant que le bandeau ce ferme"). Also
      // applies to the provider-side "Paiement reçu" branch below.
      final ownerNowMs = DateTime.now().millisecondsSinceEpoch;
      const ownerMaxAgeMs = 24 * 60 * 60 * 1000; // 24h
      // 09/12 (lot E) — la carte « Paiement confirmé » revient aussi quand le
      // code devient disponible (2 h avant), même au-delà des 24 h.
      final ownerPaidRecent = paidCards0912(bookings,
          isOwner: true, nowMs: ownerNowMs, maxAgeMs: ownerMaxAgeMs, dismissed: _dismissedIds);

      if (ownerPaidRecent.isNotEmpty) {
        final b = ownerPaidRecent.first;
        // v23.1.346 — audit traductions : labels FR codés en dur → clés 6 langues
        // (réutilise payment_made_banner_title déjà existante pour le singulier).
        final providerName = b.sitter.name.trim().isNotEmpty
            ? b.sitter.name
            : 'band_provider_fallback'.tr;
        final extra = ownerPaidRecent.length - 1;
        // 09/12 (lot E) — « Paiement confirmé » (grammaire rose) + le bouton
        // de l'étape : « Voir mon code » quand il est disponible, sinon
        // « Voir le rendez-vous » et QUAND le code apparaîtra.
        final title = extra > 0
            ? 'st0912_paid_title_extra'.tr.replaceAll('{n}', extra.toString())
            : 'st0912_paid_title'.tr;
        final ctaKey = paidHomeCtaKey0912(b, isOwner: true);
        final codeNow = ctaKey != 'st0912_cta_see_booking';
        return _QuickAction(
          kind: _Kind.providerPaid,
          color: const Color(0xFFE53715),
          tone: kStatusPink0912,
          icon: Icons.verified_rounded,
          title: title,
          subtitle:
              '${CurrencyHelper.format(b.pricing?.currency ?? 'EUR', (b.pricing?.totalPrice ?? b.totalAmount ?? 0).toDouble())} → $providerName • ${_dateLabel(b)}'
              // 661 — l'heure RÉELLE du code (« Code disponible jeudi dès 7 h »).
              '${codeNow ? '' : ' • ${_codeWhen661(b, 'st0912_code_when_owner')}'}',
          ctaLabel: ctaKey.tr,
          booking: b,
          pulse: false,
          allBookingIds: paidCardDismissIds0912(ownerPaidRecent, isOwner: true),
          haloKey: '${b.id}:home:$ctaKey',
        );
      }
      // Lower priority — payment pending warning (orange).
      // (We don't model a deadline here, so just look for status=pending_payment.)
      for (final b in bookings) {
        final pay = (b.paymentStatus ?? '').toLowerCase();
        if (pay == 'pending_payment' || pay == 'requires_payment') {
          return _QuickAction(
            kind: _Kind.ownerPay,
            color: const Color(0xFFF09300),
            // Paiement en retard = problème → rouge.
            tone: ActionTone.danger,
            icon: Icons.schedule_rounded,
            // v23.1.346 — audit traductions : FR codé en dur → clés 6 langues.
            title: 'band_payment_pending_title'.tr,
            subtitle: 'band_payment_pending_subtitle'.tr,
            ctaLabel: 'band_cta_pay_now'.tr,
            booking: b,
            pulse: true,
          );
        }
      }
      return null;
    }

    // Priority 1 — a new booking request awaiting accept/refuse.
    for (final b in bookings) {
      final status = b.status.toLowerCase();
      if (status == 'pending' || status == 'requested') {
        final isWalker = widget.role == 'walker';
        final estimated = (b.pricing?.netAmount ?? b.pricing?.basePrice ?? 0)
            .toDouble();
        final ownerName = b.owner.name.isNotEmpty ? b.owner.name : '—';
        return _QuickAction(
          kind: _Kind.providerAccept,
          color: isWalker ? const Color(0xFF078A3C) : const Color(0xFF2B6AFD),
          // Demande reçue, à traiter → ambre (identique sitter/walker).
          tone: ActionTone.pending,
          icon: Icons.notifications_active_rounded,
          // v23.1.346 — audit traductions : FR codé en dur → clés 6 langues.
          title: 'band_new_request_title'.tr,
          subtitle: 'band_new_request_subtitle'.trParams({
            'owner': ownerName,
            'pet': b.petName,
            'date': _dateLabel(b),
            'amount': CurrencyHelper.format(
              b.pricing?.currency ?? 'EUR',
              estimated,
            ),
          }),
          ctaLabel: '',
          booking: b,
          pulse: true,
        );
      }
    }

    // v23.1.341 — Daniel : "le début et la fin de service passent par le
    // bandeau, plus simple". Côté prestataire (sitter/walker) :
    //   a) C'EST L'HEURE : réservation payée, pas encore démarrée, heure de
    //      début atteinte → "Confirme le début du service" (🐾).
    //   b) SERVICE EN COURS : démarré → "Confirme la fin du service" (✅).
    // Tap → sheet avec la ServiceConfirmationCard (mêmes boutons que l'écran
    // Réservations). Priorité : après une nouvelle demande, avant les infos.
    {
      final svcNow = DateTime.now();
      const svcMaxAgeMs = 7 * 24 * 60 * 60 * 1000; // anti-stale 7 jours
      final isWalkerRole = widget.role == 'walker';
      final svcAccent = isWalkerRole
          ? const Color(0xFF078A3C)
          : const Color(0xFF2B6AFD);
      // a) début dû.
      for (final b in bookings) {
        if ((b.paymentStatus ?? '').toLowerCase() != 'paid') continue;
        if (b.confirmationStatus != 'awaiting_start') continue;
        final startAt = _serviceStartAt(b);
        if (startAt == null || startAt.isAfter(svcNow)) continue;
        if (svcNow.difference(startAt).inMilliseconds > svcMaxAgeMs) continue;
        return _QuickAction(
          kind: _Kind.serviceAction,
          color: svcAccent,
          tone: ActionTone.live, // remise de l'animal
          icon: Icons.pets_rounded,
          title: 'band_service_start_title'.tr,
          subtitle: 'band_service_start_subtitle'.trParams({
            'pet': b.petName.isNotEmpty ? b.petName : '—',
          }),
          ctaLabel: 'band_cta_start'.tr,
          booking: b,
          pulse: true,
        );
      }
      // b) fin à confirmer (service démarré).
      // v23.1.354 — Daniel : "la 2e confirmation ne sort pas de suite après
      // la 1re mais 5 min avant la fin du service". On masque l'action tant
      // que la fin (heure de fin du timeSlot / duration) est à plus de 5 min.
      // Fin indéterminable (données legacy) → comportement d'avant (affichée).
      // Le backend envoie la notif push+mail 'service_end_soon' au même moment.
      for (final b in bookings) {
        if ((b.paymentStatus ?? '').toLowerCase() != 'paid') continue;
        if (b.confirmationStatus != 'in_progress') continue;
        final endAt = _serviceEndAt(b);
        // v23.1.357 — Daniel : 5 min avant la fin (et plus 30).
        if (endAt != null && endAt.difference(svcNow).inMinutes > 5) continue;
        // v448 — AUDIT : anti-zombie. La branche start a sa borne svcMaxAgeMs
        // (7 j) mais PAS celle-ci → un booking bloqué en in_progress (sans
        // heure de fin) affichait « Confirme la fin » indéfiniment. On borne
        // sur la fin (ou le début à défaut) : > 7 jours passé = on n'affiche plus.
        final endRef = endAt ?? _serviceStartAt(b);
        if (endRef != null &&
            svcNow.difference(endRef).inMilliseconds > svcMaxAgeMs) {
          continue;
        }
        return _QuickAction(
          kind: _Kind.serviceAction,
          color: svcAccent,
          tone: ActionTone.live, // rendu de l'animal
          icon: Icons.flag_circle_rounded,
          title: 'band_service_end_title'.tr,
          subtitle: 'band_service_end_subtitle'.trParams({
            'pet': b.petName.isNotEmpty ? b.petName : '—',
          }),
          ctaLabel: 'band_cta_end'.tr,
          booking: b,
          pulse: false,
        );
      }
    }

    // v565 (point 38) — owner : service confirmé (7 jours) et pas encore
    // noté → bandeau « Comment s'est passée la garde ? » → dialogue d'avis.
    if (widget.role == 'owner') {
      final revNowMs = DateTime.now().millisecondsSinceEpoch;
      const revMaxAgeMs = 7 * 24 * 60 * 60 * 1000;
      final toReview = bookings.where((b) {
        if (_dismissedIds.contains('rev_${b.id}')) return false;
        if ((b.paymentStatus ?? '').toLowerCase() != 'paid') return false;
        if (b.confirmationStatus != 'confirmed') return false;
        if (b.sitter.id.isEmpty) return false;
        final updMs = DateTime.tryParse(b.updatedAt)?.millisecondsSinceEpoch;
        if (updMs == null) return false;
        return (revNowMs - updMs) <= revMaxAgeMs;
      }).toList();
      if (toReview.isNotEmpty) {
        final b = toReview.first;
        final providerName = b.sitter.name.trim().isNotEmpty
            ? b.sitter.name
            : 'band_provider_fallback'.tr;
        return _QuickAction(
          kind: _Kind.ownerReview,
          color: const Color(0xFFF09300),
          // Avis à laisser = action à traiter → ambre.
          tone: ActionTone.pending,
          extraCount: toReview.length - 1,
          icon: Icons.star_rounded,
          title: 'v565_review_banner_title'.tr,
          subtitle: 'v565_review_banner_subtitle'.trParams({
            'name': providerName,
          }),
          ctaLabel: 'booking_leave_review'.tr,
          booking: b,
          pulse: false,
          allBookingIds: ['rev_${b.id}'],
        );
      }
    }

    // v23.1.349 — Daniel : "service fini → notification bandeau paiement reçu
    // pour sitter/walker". L'owner a confirmé la fin du service → l'argent
    // vient d'être DÉBLOQUÉ dans le wallet. Fenêtre 24h sur updatedAt (bump à
    // la confirmation), dismissible via X, tap → WalletScreen.
    {
      final relNowMs = DateTime.now().millisecondsSinceEpoch;
      const relMaxAgeMs = 24 * 60 * 60 * 1000;
      final released = bookings.where((b) {
        if (_dismissedIds.contains('rel_${b.id}')) return false;
        if ((b.paymentStatus ?? '').toLowerCase() != 'paid') return false;
        if (b.confirmationStatus != 'confirmed') return false;
        final updMs = DateTime.tryParse(b.updatedAt)?.millisecondsSinceEpoch;
        if (updMs == null) return false;
        return (relNowMs - updMs) <= relMaxAgeMs;
      }).toList();
      if (released.isNotEmpty) {
        final b = released.first;
        final isWalkerRole = widget.role == 'walker';
        double total = 0;
        String? cur;
        for (final bk in released) {
          total +=
              (bk.pricing?.netAmount ??
                      bk.pricing?.totalPrice ??
                      bk.totalAmount ??
                      0)
                  .toDouble();
          cur ??= bk.pricing?.currency ?? 'EUR';
        }
        return _QuickAction(
          kind: _Kind.providerReleased,
          color: isWalkerRole
              ? const Color(0xFF078A3C)
              : const Color(0xFF2B6AFD),
          tone: ActionTone.success,
          extraCount: released.length - 1,
          icon: Icons.account_balance_wallet_rounded,
          title: 'band_payment_released_title'.tr,
          subtitle: 'band_payment_released_subtitle'.trParams({
            'amount': CurrencyHelper.format(cur ?? 'EUR', total),
          }),
          ctaLabel: 'band_cta_wallet'.tr,
          booking: b,
          pulse: true,
          allBookingIds: released.map((bk) => 'rel_${bk.id}').toList(),
          amount667: CurrencyHelper.format(cur ?? 'EUR', total),
          currency667: cur ?? 'EUR',
        );
      }
    }

    // Priority 2 — payment received → confirmation banner.
    //
    // v23.1 part 44/49 — uses `paidAt` (canonical payment timestamp) NOT
    // `updatedAt` (which bumps on every booking mutation). 24h window so
    // the user has the whole day to see the confirmation if they were
    // away when the payment landed. Auto-dismissed after first display
    // via the X button, OR auto-hidden once status flips to 'completed'.
    // v23.1 part 65 — Bug 2/5 : aggregate all recently-paid bookings into
    // allBookingIds so a single X tap dismisses every paid banner at
    // once. Same pattern as the owner side.
    final nowMs = DateTime.now().millisecondsSinceEpoch;
    const maxBannerAgeMs = 24 * 60 * 60 * 1000; // 24h
    final providerPaidRecent = paidCards0912(bookings,
        isOwner: false, nowMs: nowMs, maxAgeMs: maxBannerAgeMs, dismissed: _dismissedIds);

    if (providerPaidRecent.isNotEmpty) {
      final b = providerPaidRecent.first;
      final isWalker = widget.role == 'walker';
      final ownerName = b.owner.name.isNotEmpty ? b.owner.name : '—';
      final extra = providerPaidRecent.length - 1;
      // v23.1.162 — Daniel : banner toast en FR sur UI espagnole.
      // 09/12 (lot E) — « Paiement confirmé » (rose) ; le bouton dit l'étape :
      // « Saisir le code » dès que la remise peut commencer.
      final title = extra > 0
          ? 'st0912_paid_title_extra'.tr.replaceAll('{n}', extra.toString())
          : 'st0912_paid_title'.tr;
      final ctaKey = paidHomeCtaKey0912(b, isOwner: false);
      final codeNow = ctaKey != 'st0912_cta_see_booking';
      return _QuickAction(
        kind: _Kind.providerPaid,
        color: isWalker ? const Color(0xFF078A3C) : const Color(0xFF2B6AFD),
        tone: kStatusPink0912,
        icon: Icons.check_circle_rounded,
        title: title,
        // v23.1.162 — subtitle hardcoded FR avant ('$ownerName a payé X').
        // Templated avec @name + @amount maintenant.
        // ZOE 658 : la date passe APRÈS la phrase — glissée dans @amount,
        // elle tombait au milieu en allemand, coréen et japonais (verbe à la
        // fin : « hat 76,80 € • 12. Dez. 2026 bezahlt »).
        subtitle: '${'payment_received_subtitle'.trParams({
          'name': ownerName,
          'amount': CurrencyHelper.format(b.pricing?.currency ?? 'EUR',
              (b.pricing?.totalPrice ?? b.totalAmount ?? 0).toDouble()),
        })} • ${_dateLabel(b)}${codeNow ? '' : ' • ${_codeWhen661(b, 'st0912_code_when_provider')}'}',
        ctaLabel: ctaKey.tr,
        booking: b,
        pulse: false,
        allBookingIds: paidCardDismissIds0912(providerPaidRecent, isOwner: false),
        haloKey: '${b.id}:home:$ctaKey',
      );
    }
    return null;
  }

  /// 661 — « Code disponible jeudi dès 7 h » (jour seul : dès 7 h, jamais
  /// « 2 h avant ») ; repli : la phrase d'avant.
  String _codeWhen661(BookingModel b, String fallbackKey) {
    final t = rdvCodeOpensText661(b);
    return t.isNotEmpty ? t : fallbackKey.tr;
  }

  String _serviceLabel(String? raw) {
    if (raw == null || raw.isEmpty) return '';
    final s = raw.toLowerCase();
    // v532 — ces libellés étaient écrits EN DUR EN FRANÇAIS dans une app
    // traduite en 8 langues : un utilisateur anglais, coréen ou japonais
    // lisait « Promenade » et « Garde nuit » dans le bandeau d'accueil. On
    // réutilise les clés de traduction déjà présentes.
    if (s.contains('walking')) return 'service_dog_walking'.tr;
    if (s.contains('day_care')) return 'service_day_care'.tr;
    if (s.contains('boarding') || s.contains('overnight')) {
      return 'service_overnight_stay'.tr;
    }
    // 650c (ZOE, vu à l'écran) — « home visit » sortait tel quel, en anglais,
    // dans le bandeau « Réservé jusqu'au… » des visites à domicile.
    if (s.contains('visit')) return 'service_home_visit'.tr;
    // v527 — retour Jose (R3-1) : S majuscule, uniforme avec PawMap etc.
    if (s.contains('sitting')) return 'service_pet_sitting'.tr;
    return raw.replaceAll('_', ' ');
  }

  String _dateLabel(BookingModel b) {
    final d = b.date;
    if (d.isEmpty) return '';
    // 613 §9 (ZOE) — jour localisé (« 17 oct. 2026 »), plus le texte ISO brut.
    final day = BookingDateFormat.serviceDay(
      null,
      d,
      b.serviceDay,
      b.dayOnly,
    ); // 650f
    return day.isNotEmpty ? day : d.split('T').first;
  }

  // ─── Build ──────────────────────────────────────────────────────────────

  @override
  Widget build(BuildContext context) {
    return Obx(() {
      // 657 (raccord 10) — relu à chaque passage : un contrôleur enregistré
      // après la 1re image n'est plus ignoré.
      final rx = _bookingsRxForRole();
      // v585 (lot D) — l'Obx lit TOUJOURS un observable : quand aucun
      // contrôleur de réservations / d'amis n'est encore enregistré, aucun
      // `.value` n'était lu et GetX levait « improper use » → ErrorWidget GRIS
      // en release (piège v557). Trouvé par le test « tout mon menu marche ».
      navWrapperMounted.value;
      // v23.1 part 20 — owner banner now also reacts to ApplicationsController.
      // The walker/sitter sends an Application (NOT a Booking) when they tap
      // "Demander" on a publication. The Booking only exists *after* the owner
      // accepts. So if we only watch BookingsController for owner, the banner
      // stays on "Tout est à jour" — bug Daniel reported.
      // v23.1.337 — rx peut être null si le BookingsController du rôle n'est
      // pas encore registered : dans ce cas on saute directement au fallback
      // demande d'ami / neutre (avant on retournait un _NeutralBar fixe, ce
      // qui empêchait la demande d'ami de s'afficher).
      _QuickAction? action =
          rx != null && !widget.socialOnly ? _pickAction(rx.toList()) : null;
      if (action == null && widget.role == 'owner' && !widget.socialOnly) {
        action = _pickOwnerApplicationAction();
      }
      // v23.1.337 — Daniel : la demande d'amis doit apparaître dans LA BANDE
      // (pas seulement la cloche). On la surface dès qu'aucune action booking/
      // candidature plus urgente n'est en attente. Tap → sheet avec le profil
      // du demandeur (avatar/nom/rôle/ville) + Accepter / Refuser. Le widget
      // est partagé → couvre owner + sitter + walker, et tout rôle de demandeur.
      action ??= _pickFriendRequestAction();
      // v23.1.338 — Daniel : "et famille aussi". Invitation PawFollow Famille
      // dans la bande (violet), même logique que la demande d'ami : tap →
      // sheet profil du titulaire + Accepter / Refuser.
      action ??= _pickFamilyInvitationAction();

      // v569 — même gabarit pour tous les états, transition douce d'un état à
      // l'autre (fondu + léger glissement, 200 ms) et hauteur stable.
      final Widget child;
      if (action == null && widget.hideNeutral) {
        _syncPulse(false);
        child = const SizedBox.shrink(
          key: ValueKey<String>('band-hidden-3110'),
        );
      } else if (action == null) {
        // Neutral fallback : rien d'urgent → barre soft "tout est à jour".
        _syncPulse(false);
        final bool first = _ownerFirstRequest600();
        child = _NeutralBar(
          key: ValueKey<String>(first ? 'band-first-request' : 'band-neutral'),
          role: widget.role,
          onTap: first ? _openPublish600 : _onNeutralTap,
          firstRequest: first,
          supplyTotal: _supplyTotal600,
          city: _city600,
        );
      } else {
        final a = action;
        _syncPulse(a.pulse);
        // 657 (raccord 10, ZOE) — un bandeau de paiement / service / avis ne
        // masque plus jamais les candidats des AUTRES demandes : l'accès
        // s'ajoute sous le bandeau (demandes où personne n'est encore choisi).
        final CandTarget657? cand657 =
            (widget.role == 'owner' && !widget.socialOnly && a.kind != _Kind.ownerCandidate)
            ? _ownerCandAccess657()
            : null;
        final Widget banner = _ActionBanner(
          key: ValueKey<String>('band-${a.kind.name}-${a.booking.id}'),
          action: a,
          pulse: _pulse,
          onTap: () => _onActionTap(a),
          onAccept: () => _onAccept(a),
          onRefuse: () => _onRefuse(a),
          // v23.1 — PART 2 : X dismiss callback. Owner-pay AND provider-paid
          // banners (sitter/walker side after payment received).
          onDismiss:
              (a.kind == _Kind.ownerPay ||
                  a.kind == _Kind.providerPaid ||
                  a.kind == _Kind.providerReleased)
              // 631 (PAM-B, point BOB) — confirmation avant de fermer : le
              // bandeau ne disparaît plus sur un toucher malheureux.
              ? () async {
                  if (!await confirmBannerClose3110(context) || !mounted) {
                    return;
                  }
                  _dismissBannerMulti(
                    a.allBookingIds.isNotEmpty
                        ? a.allBookingIds
                        : <String>[a.booking.id],
                  );
                }
              : null,
        );
        child = widget.socialOnly
            // 667 — sous la carte principale : aligné sur ses bords, avec de l'air.
            ? Padding(
                key: ValueKey<String>('band-social-${a.kind.name}'),
                padding: const EdgeInsets.fromLTRB(D667.gutter, D667.gap, D667.gutter, 0),
                child: banner,
              )
            : cand657 == null
            ? banner
            : Column(
                key: ValueKey<String>(
                  'band-${a.kind.name}-${a.booking.id}-cand657',
                ),
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  banner,
                  SizedBox(height: 8.h),
                  _CandAccess657(
                    target: cand657,
                    onTap: () =>
                        openOwnerCandidates657(context, target: cand657),
                  ),
                ],
              );
      }
      return AnimatedSwitcher(
        duration: const Duration(milliseconds: 200),
        switchInCurve: Curves.easeOutCubic,
        switchOutCurve: Curves.easeInCubic,
        layoutBuilder: (current, previous) => Stack(
          alignment: Alignment.topCenter,
          children: <Widget>[...previous, if (current != null) current],
        ),
        transitionBuilder: (widgetChild, animation) => FadeTransition(
          opacity: animation,
          child: SlideTransition(
            position: Tween<Offset>(
              begin: const Offset(0, 0.08),
              end: Offset.zero,
            ).animate(animation),
            child: widgetChild,
          ),
        ),
        child: child,
      );
    });
  }

  /// 657 (raccord 10) — candidats en attente sur une demande où personne
  /// n'est encore choisi ; lit la liste observable (l'Obx se met à jour).
  CandTarget657? _ownerCandAccess657() {
    if (!Get.isRegistered<ApplicationsController>()) return null;
    return candidatesTarget657(
      Get.find<ApplicationsController>().applications.toList(),
      skipIds: _dismissedIds.toSet(),
    );
  }

  /// v23.1 part 20 — owner-only : read pending applications and surface a
  /// banner when at least one candidate is waiting for a response. Aggregates
  /// across multiple posts ("+N autres"). Returns null when none.
  _QuickAction? _pickOwnerApplicationAction() {
    if (!Get.isRegistered<ApplicationsController>()) return null;
    final list = Get.find<ApplicationsController>().applications.toList();
    if (list.isEmpty) return null;
    final pending = list
        .where(
          (a) =>
              (a.status).toLowerCase() == 'pending' &&
              !_dismissedIds.contains(a.id),
        )
        .toList();
    if (pending.isEmpty) return null;
    final first = pending.first;
    final extra = pending.length - 1;
    final providerName = first.sitter.name.trim().isNotEmpty
        ? first.sitter.name
        : (first.providerRole == 'walker'
              ? 'role_walker'.tr
              : 'role_sitter'.tr);
    final isWalker = first.providerRole == 'walker';
    final color = isWalker ? const Color(0xFF078A3C) : const Color(0xFF2B6AFD);
    // v569 — le « (+N) » collé au titre partait à la ligne / rognait le nom :
    // il devient une pastille compteur à droite du titre, et le nom du
    // candidat reste toujours visible.
    final title = '${'notif_title_new_application'.tr} — $providerName';
    final petLbl = first.petName.isNotEmpty ? first.petName : '';
    // 613 §9 (ZOE) — jour LOCAL du début, localisé (avant : « 2026-10-16 »,
    // jour UTC brut, pour une promenade le 17/10 à 1 h 18 à Paris).
    // 651b (ZOE, 01/12) — plage « 21 → 23 déc. » comme la cloche (avant : le 1er jour seul).
    // 663 (ZOE G2) — une promenade à heure précise s'écrit sur UN créneau (« Aujourd'hui · 23 h–0 h »),
    // jamais « 12 → 13 déc. » quand elle passe minuit.
    final walkLbl663 = walkSlotOfApplication663(first);
    final dateLbl = walkLbl663.isNotEmpty ? walkLbl663 : dateRange651(
      startDate: first.startDate,
      serviceDate: first.serviceDate,
      serviceDay: first.serviceDay,
      endDate: first.endDate,
      endDay: first.endDay,
      dayOnly: first.dayOnly,
    ); // 650f
    final subtitle = [
      petLbl,
      dateLbl,
      providerName,
    ].where((s) => s.isNotEmpty).join(' • ');
    // 655 (Daniel, capture du 05/12) — le fait utile en titre, une sous-ligne,
    // les visages, un bouton pleine largeur sur une ligne, la portée.
    if (Flags644.homeBanner) {
      final recent = topPostOnly655(sortRecent655(pending));
      final top = recent.first;
      final reach = Map<String, OwnerReach655>.of(ownerReach655);
      final help = candBannerHelp655(recent, reach);
      // 655 (retouche 3, lecture de lot2_19) : la portée « N gardiens
      // prévenus » n'est plus dans le bandeau ; la ligne du haut de l'accueil
      // la dit déjà (un seul endroit).
      return _QuickAction(
        kind: _Kind.ownerCandidate,
        color: color,
        tone: ActionTone.pending,
        icon: Icons.how_to_reg_rounded,
        title: candBannerTitle655(recent),
        subtitle: candBannerWhat655(top),
        footnote655: help,
        candidates655: recent,
        ctaLabel: candBannerCta655(recent.length),
        booking: _ownerCandidateStubBooking(top),
        pulse: true,
        candidateApplicationId: top.id,
        allCandidateApplicationIds: recent
            .map((a) => a.id)
            .toList(growable: false),
      );
    }
    return _QuickAction(
      kind: _Kind.ownerCandidate,
      color: color,
      // Candidature reçue = à traiter → ambre.
      tone: ActionTone.pending,
      extraCount: extra,
      icon: Icons.how_to_reg_rounded,
      title: title,
      subtitle: subtitle,
      // 628 (point 8) — le bouton dit ce qu'il ouvre : la liste des candidats.
      ctaLabel: 'home628_see_candidates'.tr,
      // We reuse the booking field with a synthetic placeholder ; the tap
      // handler routes to MyPostsScreen and never reads booking-only fields.
      booking: _ownerCandidateStubBooking(first),
      pulse: true,
      candidateApplicationId: first.id,
      allCandidateApplicationIds: pending
          .map((a) => a.id)
          .toList(growable: false),
    );
  }

  /// Build a minimal placeholder BookingModel from an Application so we can
  /// keep _QuickAction's required `booking` field non-null without breaking
  /// the existing render paths (which never run for ownerCandidate kind).
  BookingModel _ownerCandidateStubBooking(ApplicationModel a) {
    return BookingModel.fromJson(<String, dynamic>{
      'id': a.id,
      'status': a.status,
      'paymentStatus': '',
      'serviceType': '',
      'petName': a.petName,
      'date': a.serviceDate ?? '',
      'serviceDay': a.serviceDay, // 650f
      if (a.dayOnly != null) 'dayOnly': a.dayOnly,
      'timeSlot': a.timeSlot,
      'totalAmount': 0,
      'owner': <String, dynamic>{},
      'sitter': <String, dynamic>{},
    });
  }

  /// v23.1.337 — Daniel : "la demande d'amis avec vue profil sur la bande ne
  /// fonctionne pas". On lit la 1re demande d'ami PENDING reçue (FriendController.
  /// incomingRequests, déjà rempli + temps réel via socket) et on en fait une
  /// action de bande. Couvre les 3 rôles de demandeur (owner/sitter/walker) et
  /// s'affiche sur les 3 home screens (le widget est partagé). Retourne null
  /// si FriendController absent ou aucune demande valide.
  _QuickAction? _pickFriendRequestAction() {
    if (!Get.isRegistered<FriendController>()) return null;
    final fc = Get.find<FriendController>();
    final reqs = fc.incomingRequests; // lecture réactive → Obx rebuild
    if (reqs.isEmpty) return null;
    Friendship? pick;
    // v569 — on compte les demandes en attente pour la pastille « +N ». Aucune
    // donnée inventée : c'est la liste déjà chargée par FriendController.
    var pendingCount = 0;
    for (final f in reqs) {
      if (f.status == 'pending' && (f.other?.id ?? '').isNotEmpty) {
        pendingCount++;
        pick ??= f;
      }
    }
    if (pick == null) return null;
    final other = pick.other!;
    final role = other.roleLowercase; // 'owner' | 'sitter' | 'walker'
    final name = other.name.trim().isNotEmpty
        ? other.name
        : _friendRoleLabel(role);
    return _QuickAction(
      kind: _Kind.friendRequest,
      // Couleur par rôle du DEMANDEUR (owner orange · sitter bleu · walker
      // vert) — conservée comme accent DANS la feuille (avatar, pastille rôle).
      color: _friendRoleAccent(role),
      // v569 — le BANDEAU, lui, parle par nature d'état : ami / social = rose.
      tone: ActionTone.social,
      extraCount: pendingCount - 1,
      icon: Icons.person_add_alt_1_rounded,
      title: 'friend_request_banner_title'.tr,
      subtitle: 'friend_request_banner_subtitle'.trParams({'name': name}),
      ctaLabel: 'friend_request_view_profile'.tr,
      // booking obligatoire non-null : stub jamais lu pour ce kind.
      booking: _friendStubBooking(pick),
      pulse: true,
      friendship: pick,
      faceUrl667: other.avatar,
      faceName667: name,
      faceRole667: role,
    );
  }

  Color _friendRoleAccent(String role) {
    switch (role) {
      case 'walker':
        return const Color(0xFF078A3C);
      case 'sitter':
        return const Color(0xFF2B6AFD);
      case 'owner':
      default:
        return const Color(0xFFE53715);
    }
  }

  String _friendRoleLabel(String role) {
    switch (role) {
      case 'walker':
        return 'role_walker'.tr;
      case 'sitter':
        return 'role_sitter'.tr;
      case 'owner':
      default:
        return 'role_pet_owner'.tr;
    }
  }

  /// Placeholder BookingModel pour garder _QuickAction.booking non-null sur le
  /// kind friendRequest (les chemins de rendu booking ne tournent jamais ici).
  BookingModel _friendStubBooking(Friendship f) {
    return BookingModel.fromJson(<String, dynamic>{
      'id': f.id,
      'status': 'pending',
      'paymentStatus': '',
      'serviceType': '',
      'petName': '',
      'date': '',
      'timeSlot': '',
      'totalAmount': 0,
      'owner': <String, dynamic>{},
      'sitter': <String, dynamic>{},
    });
  }

  /// v23.1.338 — Daniel : "et famille aussi". 1re invitation Famille PawFollow
  /// PENDING reçue (FriendController.incomingFamilyInvitations) → action de
  /// bande violette. Tap → sheet profil du titulaire + Accepter / Refuser.
  _QuickAction? _pickFamilyInvitationAction() {
    if (!Get.isRegistered<FriendController>()) return null;
    final fc = Get.find<FriendController>();
    final invs = fc.incomingFamilyInvitations; // lecture réactive → Obx rebuild
    if (invs.isEmpty) return null;
    Map<String, dynamic>? pick;
    var pendingCount = 0;
    for (final i in invs) {
      final id = (i['invitationId'] ?? i['id'] ?? '').toString();
      if (id.isNotEmpty) {
        pendingCount++;
        pick ??= i;
      }
    }
    if (pick == null) return null;
    final role = (pick['familyOwnerRole'] ?? 'owner').toString().toLowerCase();
    final name = (pick['familyOwnerName'] ?? '').toString().trim();
    final displayName = name.isNotEmpty ? name : _friendRoleLabel(role);
    return _QuickAction(
      kind: _Kind.familyInvitation,
      color: const Color(0xFFFC4076), // violet Famille PawFollow
      // Famille PawFollow = suivi en direct → violet de la charte.
      tone: ActionTone.live,
      extraCount: pendingCount - 1,
      icon: Icons.diversity_3_rounded,
      title: 'family_invitation_received_title'.tr,
      subtitle: 'family_invitation_banner_subtitle'.trParams({
        'name': displayName,
      }),
      ctaLabel: 'friend_request_view_profile'.tr,
      booking: _familyStubBooking(pick),
      pulse: true,
      familyInvitation: pick,
      faceUrl667: (pick['familyOwnerAvatar'] ?? '').toString(),
      faceName667: displayName,
      faceRole667: 'family',
    );
  }

  BookingModel _familyStubBooking(Map<String, dynamic> i) {
    return BookingModel.fromJson(<String, dynamic>{
      'id': (i['invitationId'] ?? i['id'] ?? '').toString(),
      'status': 'pending',
      'paymentStatus': '',
      'serviceType': '',
      'petName': '',
      'date': '',
      'timeSlot': '',
      'totalAmount': 0,
      'owner': <String, dynamic>{},
      'sitter': <String, dynamic>{},
    });
  }

  /// v23.1.338 — rafraîchit les demandes d'amis + invitations famille (appelé
  /// quand une notif arrive → la bande surface l'item en temps réel).
  void _refreshSocial() {
    try {
      if (Get.isRegistered<FriendController>()) {
        final fc = Get.find<FriendController>();
        fc.loadRequests();
        fc.loadFamilyInvitations();
      }
    } catch (e, st) {
      AppLog655.warn(
        'LOAD_FAILED',
        screen: 'home_quick_action_bar',
        error: e,
        stack: st,
      );
      /* noop */
    }
  }

  void _onNeutralTap() {
    // v565 (point 22) — le bandeau dit « découvre la PawMap » : il ouvre donc
    // l'ONGLET PawMap (menu conservé), plus l'historique des réservations.
    // Repli : si le wrapper de navigation n'est pas monté (écran poussé hors
    // onglets), on garde l'ancien comportement.
    if (navWrapperMounted.value) {
      try {
        Get.until((route) => route.isFirst);
      } catch (_) {
        /* pile déjà à la racine */
      }
      requestedTab.value = kPawMapTabIndex;
      return;
    }
    // v571 — repli : toujours la PawMap (le bandeau dit « découvre la
    // PawMap »), plus jamais l'ancien historique des réservations.
    openPawMap();
  }

  // ─── Tap handlers (graceful degradation if a route is missing) ─────────

  void _onActionTap(_QuickAction a) {
    // v22.5 — PART 3 : owner pay banner court-circuite la chaîne
    //   Banner → BookingsHistory → BookingDetail → BookingAgreement → Payment
    // pour aller DIRECT à AirwallexPaymentScreen.
    if (a.kind == _Kind.ownerPay) {
      _navigateOwnerPay(a);
      return;
    }
    // v23.1 — B1+B3 : when sitter/walker taps the "Nouvelle demande" banner,
    // open a rich bottom sheet with owner profile + animal + lieu + date +
    // heure + service type, plus inline accept/refuse buttons. Avoids the
    // detour through BookingsHistoryScreen which lacked these details.
    if (a.kind == _Kind.providerAccept) {
      _showProviderRequestSheet(a);
      return;
    }
    // v23.1 part 21 — owner candidature : sheet riche avec 3 actions
    // (Accept / Reject / Voir profil). Si plusieurs candidats sur le même
    // post, on bascule vers PostCandidatesSheet (vue multi-candidats).
    if (a.kind == _Kind.ownerCandidate) {
      _showOwnerCandidateSheet(a);
      return;
    }
    // v23.1 part 34 — fix Daniel : "Voir détails Payer" sur banner walker/sitter
    // après que owner a payé → renvoyait vers ANCIENNE page BookingsHistoryScreen.
    // Maintenant : sheet riche avec détails du paiement + nav vers Factures.
    // 09/12 (lot E) — « Paiement confirmé » → Réservations → CETTE
    // réservation (par son id) → le panneau du code du rôle. Sans id : l'ancienne
    // feuille de détails.
    if (a.kind == _Kind.providerPaid) {
      if (a.booking.id.isEmpty) {
        _showProviderPaidSheet(a);
        return;
      }
      final route = bookingCodeRoute0912(a.booking.id);
      final open = StatusNav0912.opener ?? DeepLinkService.instance.openRoute;
      unawaited(open(route));
      return;
    }
    // v23.1.337 — demande d'ami : sheet avec le profil du demandeur
    // (avatar / nom / rôle / ville) + Accepter / Refuser + (pour un
    // prestataire) bouton "Voir le profil complet".
    if (a.kind == _Kind.friendRequest) {
      _showFriendRequestSheet(a);
      return;
    }
    // v23.1.338 — invitation famille : sheet profil titulaire + Accepter/Refuser.
    if (a.kind == _Kind.familyInvitation) {
      _showFamilyInvitationSheet(a);
      return;
    }
    // v23.1.341 — début / fin de service via le bandeau : sheet avec la
    // ServiceConfirmationCard (mêmes boutons que l'écran Réservations).
    if (a.kind == _Kind.serviceAction) {
      _showServiceActionSheet(a);
      return;
    }
    // v565 (point 38) — noter le prestataire depuis le bandeau.
    if (a.kind == _Kind.ownerReview) {
      _openReviewDialog(a.booking, dismissIds: a.allBookingIds);
      return;
    }
    // v23.1.349 — paiement débloqué (service confirmé) → ouvre le wallet.
    if (a.kind == _Kind.providerReleased) {
      Get.to(() => const WalletScreen());
      return;
    }
    Get.to(() => const BookingsHistoryScreen());
  }

  /// v23.1.341 — heure de début du service côté app (miroir de
  /// resolveBookingStartDate backend) : date + heure du timeSlot si la date
  /// ne porte pas déjà l'heure ; sinon début de journée.
  DateTime? _serviceStartAt(BookingModel b) {
    // 09/12 (lot E) — le serveur envoie `date` = « AAAA-MM-JJT00:00:00.000Z »
    // pour un jour sans heure : l'ancien test « a une partie T » prenait
    // minuit UTC comme début (bandeau « C'est l'heure ! » dès minuit, la
    // veille au soir aux USA) et passait avant la carte « Saisir le code ».
    // Le début prévu du modèle (jour local + créneau, AM/PM compris) fait foi.
    final planned = b.plannedStart;
    if (planned != null) return planned;
    final raw = b.date;
    final parsed = DateTime.tryParse(raw);
    if (parsed == null) return null;
    final hasTimePart = RegExp(r'T\d{2}:').hasMatch(raw);
    if (hasTimePart) return parsed;
    final m = RegExp(r'(\d{1,2})[:hH](\d{2})').firstMatch(b.timeSlot);
    if (m != null) {
      return DateTime(
        parsed.year,
        parsed.month,
        parsed.day,
        int.parse(m.group(1)!),
        int.parse(m.group(2)!),
      );
    }
    return DateTime(parsed.year, parsed.month, parsed.day);
  }

  /// v23.1.354 — heure de FIN du service (miroir de resolveBookingEndDate
  /// backend) : 2e heure du timeSlot ("10:00 - 12:00" → 12:00, créneau de
  /// nuit → lendemain) → sinon duration (minutes) → sinon null (le bandeau
  /// affiche alors l'action sans gate, comme avant).
  DateTime? _serviceEndAt(BookingModel b) {
    final startAt = _serviceStartAt(b);
    if (startAt == null) return null;
    final matches = RegExp(
      r'(\d{1,2})[:hH](\d{2})',
    ).allMatches(b.timeSlot).toList();
    if (matches.length >= 2) {
      final last = matches.last;
      final h = int.parse(last.group(1)!);
      final min = int.parse(last.group(2)!);
      if (h <= 23 && min <= 59) {
        var end = DateTime(startAt.year, startAt.month, startAt.day, h, min);
        if (!end.isAfter(startAt)) end = end.add(const Duration(days: 1));
        return end;
      }
    }
    final dur = b.duration;
    if (dur != null && dur > 0) return startAt.add(Duration(minutes: dur));
    return null;
  }

  /// v23.1.341 — sheet "Début / fin de service" du bandeau. Embarque la
  /// ServiceConfirmationCard existante (déjà traduite 6 langues, role-aware) :
  ///   prestataire : 🐾 J'ai récupéré l'animal / ✅ J'ai rendu l'animal
  ///   owner       : Tout est ok ✅ (libère le paiement) / Signaler un problème
  void _showServiceActionSheet(_QuickAction a) {
    final b = a.booking;
    final accent = a.color;
    final isOwner = widget.role == 'owner';
    final cpName = isOwner
        ? (b.sitter.name.trim().isNotEmpty ? b.sitter.name : '—')
        : (b.owner.name.trim().isNotEmpty ? b.owner.name : '—');
    final cpAvatar = isOwner ? b.sitter.avatar.url : b.owner.avatar.url;
    final cpRole = isOwner
        ? ((b.serviceType ?? '').toLowerCase().contains('walking')
              ? 'role_walker'.tr
              : 'role_sitter'.tr)
        : 'role_pet_owner'.tr;
    final tone = a.bannerTone;
    showModalBottomSheet(
      context: context,
      barrierColor: D667.veilOf(context), // 667 — voile brun
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      useSafeArea: true,
      builder: (ctx) => Container(
        decoration: actionSheetDecoration(ctx),
        padding: EdgeInsets.fromLTRB(
          20.w,
          12.h,
          20.w,
          24.h + appBottomInset(ctx),
        ),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ActionSheetHandle(onClose: () => Navigator.of(ctx).pop()),
              ActionSheetHeader(
                name: cpName,
                avatarUrl: cpAvatar,
                roleLabel: cpRole,
                onTap: _bookingTap676(ctx, b),
                tone: tone,
                statusLabel: a.title,
                statusIcon: a.icon,
              ),
              SizedBox(height: 14.h),
              if (b.petName.isNotEmpty) _sheetRow(Icons.pets, b.petName),
              if (_serviceLabel(b.serviceType).isNotEmpty)
                _sheetRow(Icons.work_outline, careLabelOfBooking677(b, viewerIsOwner: isOwner)), // 677
              if (_dateLabel(b).isNotEmpty)
                _sheetRow(Icons.event_outlined, _dateLabel(b)),
              SizedBox(height: 8.h),
              ServiceConfirmationCard(
                confirmationStatus: b.confirmationStatus,
                role: widget.role,
                isPaid: (b.paymentStatus ?? '').toLowerCase() == 'paid',
                busy: false,
                booking: b,
                accent: accent,
                onConfirmPickup: () async {
                  Navigator.pop(ctx);
                  await _svcConfirmPickup(b);
                },
                onReview: widget.role == 'owner'
                    ? () async {
                        Navigator.pop(ctx);
                        await _openReviewDialog(b);
                      }
                    : null,
                onStart: () async {
                  Navigator.pop(ctx);
                  // 08/12 — laisser la feuille se refermer avant d'ouvrir la
                  // suivante (deux animations superposées = écran qui saute).
                  await Future<void>.delayed(const Duration(milliseconds: 260));
                  await _svcStart(b);
                },
                onComplete: () async {
                  Navigator.pop(ctx);
                  // 08/12 — laisser la feuille se refermer avant d'ouvrir la
                  // suivante (deux animations superposées = écran qui saute).
                  await Future<void>.delayed(const Duration(milliseconds: 260));
                  await _svcComplete(b);
                },
                onConfirm: () async {
                  Navigator.pop(ctx);
                  await _svcConfirm(b);
                },
                onDispute: () async {
                  Navigator.pop(ctx);
                  await _svcDispute(b);
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  // v23.1.341 — actions service depuis le bandeau. Mêmes endpoints + mêmes
  // snackbars que les écrans Réservations, puis refresh → le bandeau passe
  // automatiquement à l'étape suivante.
  Future<void> _svcStart(BookingModel b) async {
    // v565 (point 24) — même feuille de preuve que les écrans Réservations :
    // photo facultative, code de remise, position GPS (lat/lng).
    final proof = await HandoverActionSheet.show(
      isPickup: true,
      accent: _roleAccent(),
      booking: b, // 667 — carte de l'animal, dates, prénoms
      role: widget.role,
      // 08/12 — envoi fait par la feuille (un seul envoi, erreur sous le champ).
      onSubmit: (proof) async {
        if (widget.role == 'walker') {
          final repo = Get.isRegistered<WalkerRepository>()
              ? Get.find<WalkerRepository>()
              : WalkerRepository(Get.find<ApiClient>());
          await repo.startService(
            bookingId: b.id,
            photo: proof.photo,
            code: proof.code,
            lat: proof.lat,
            lng: proof.lng,
          );
        } else {
          final repo = Get.isRegistered<SitterRepository>()
              ? Get.find<SitterRepository>()
              : SitterRepository(Get.find<ApiClient>());
          await repo.startService(
            bookingId: b.id,
            photo: proof.photo,
            code: proof.code,
            lat: proof.lat,
            lng: proof.lng,
          );
        }
      },
    );
    if (proof == null) return;
    // 667 — même départ que depuis Réservations : le suivi commence ici aussi.
    await ServiceTrackingHelper.startForService();
    try {
      snack.CustomSnackbar.showSuccess(
        title: 'service_started_snack_title'.tr,
        message: 'service_started_snack_msg'.tr,
      );
    } catch (e) {
      snack.CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: handoverErrorText0812(e),
      );
    }
    _refreshBookings();
  }

  Future<void> _svcComplete(BookingModel b) async {
    // 667 (essai Android, p_77) — déjà rendu : la page « Attente », jamais un
    // second envoi (même verrou que Réservations et le chat).
    if (BookingActions0812.once667.wasSent(b.id, 'return')) {
      _refreshBookings();
      await openReturnStatus667(b, role: widget.role);
      return;
    }
    final HandoverActionResult? proof = await HandoverActionSheet.show(
        isPickup: false,
        accent: _roleAccent(),
        booking: b, // 667 — carte de l'animal, dates, prénoms
        role: widget.role,
        // 08/12 — envoi fait par la feuille (un seul envoi, erreur sous le champ).
        onSubmit: (proof) async {
          if (widget.role == 'walker') {
            final repo = Get.isRegistered<WalkerRepository>()
                ? Get.find<WalkerRepository>()
                : WalkerRepository(Get.find<ApiClient>());
            await repo.completeService(
              bookingId: b.id,
              photo: proof.photo,
              code: proof.code, // 667 — facultatif au retour
              lat: proof.lat,
              lng: proof.lng,
            );
          } else {
            final repo = Get.isRegistered<SitterRepository>()
                ? Get.find<SitterRepository>()
                : SitterRepository(Get.find<ApiClient>());
            await repo.completeService(
              bookingId: b.id,
              photo: proof.photo,
              code: proof.code, // 667 — facultatif au retour
              lat: proof.lat,
              lng: proof.lng,
            );
          }
          BookingActions0812.once667.markSent(b.id, 'return');
        },
      );
    if (proof == null) return;
    // 667 — fin de la prestation : le partage GPS s'arrête aussi d'ici (il ne
    // s'arrêtait que depuis Réservations), puis l'écran « Attente ».
    await ServiceTrackingHelper.stopForService();
    _refreshBookings();
    await BookingActions0812.reload(widget.role);
    await openReturnStatus667(b, role: widget.role);
  }

  Color _roleAccent() {
    switch (widget.role) {
      case 'walker':
        return const Color(0xFF078A3C);
      case 'sitter':
        return const Color(0xFF2B6AFD);
      default:
        return const Color(0xFFE53715);
    }
  }

  // v565 (point 24) — owner : confirmer la récupération depuis le bandeau.
  Future<void> _svcConfirmPickup(BookingModel b) async {
    try {
      final repo = Get.isRegistered<OwnerRepository>()
          ? Get.find<OwnerRepository>()
          : OwnerRepository(Get.find<ApiClient>());
      await repo.confirmPickup(bookingId: b.id);
      snack.CustomSnackbar.showSuccess(
        title: 'v565_ho_pickup_confirmed_title'.tr,
        message: 'v565_ho_pickup_confirmed_msg'.tr,
      );
    } catch (e) {
      snack.CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: e.toString().replaceAll('ApiException:', '').trim(),
      );
    }
    _refreshBookings();
  }

  /// 667 — la même fenêtre « Retour de Rex » que dans Réservations : la règle
  /// du versement est écrite avant le geste.
  Future<void> _svcConfirm(BookingModel b) async {
    if (!Get.isRegistered<OwnerRepository>()) Get.put(OwnerRepository(Get.find<ApiClient>()));
    await BookingActions0812.ownerReturn667(context, b, accent: _roleAccent());
    _refreshBookings();
  }

  Future<void> _svcDispute(BookingModel b) async {
    try {
      final repo = Get.isRegistered<OwnerRepository>()
          ? Get.find<OwnerRepository>()
          : OwnerRepository(Get.find<ApiClient>());
      await repo.disputeService(bookingId: b.id);
      snack.CustomSnackbar.showWarning(
        title: 'service_disputed_snack_title'.tr,
        message: 'service_disputed_snack_msg'.tr,
      );
    } catch (e) {
      snack.CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: e.toString().replaceAll('ApiException:', '').trim(),
      );
    }
    _refreshBookings();
  }

  /// v23.1.339 — Daniel : "le message auto sort après au lieu de de suite".
  /// Ouvre DIRECTEMENT la conversation de la réservation (où le message système
  /// "Paiement confirmé / Discutons du lieu et de l'heure" est déjà posté) au
  /// lieu de la liste des chats. Owner -> IndividualChatScreen ; prestataire ->
  /// SitterIndividualChatScreen. La conversation existe déjà (créée au paiement)
  /// et l'endpoint /conversations/start* est idempotent (renvoie l'existante).
  /// Fallback : la liste des chats si la résolution échoue.
  Future<void> _openBookingChat(BookingModel b, bool isOwnerView) async {
    try {
      final api = Get.find<ApiClient>();
      if (isOwnerView) {
        final providerId = b.sitter.id;
        if (providerId.isEmpty) {
          _openChatListFallback(true);
          return;
        }
        final isWalkerSvc = (b.serviceType ?? '').toLowerCase().contains(
          'walking',
        );
        final qp = isWalkerSvc
            ? 'walkerId=$providerId'
            : 'sitterId=$providerId';
        final res = await api.post(
          '/conversations/start?$qp',
          body: {'message': 'payment_chat_opener_message'.tr},
          requiresAuth: true,
        );
        final convId = _extractConversationId(res);
        if (convId.isEmpty) {
          _openChatListFallback(true);
          return;
        }
        Get.to(
          () => IndividualChatScreen(
            conversationId: convId,
            contactName: b.sitter.name,
            contactImage: b.sitter.avatar.url,
          ),
        );
      } else {
        final ownerId = b.owner.id;
        if (ownerId.isEmpty) {
          _openChatListFallback(false);
          return;
        }
        final endpoint = widget.role == 'walker'
            ? '/conversations/start-by-walker'
            : '/conversations/start-by-sitter';
        final res = await api.post(
          '$endpoint?ownerId=$ownerId',
          body: const <String, dynamic>{},
          requiresAuth: true,
        );
        final convId = _extractConversationId(res);
        if (convId.isEmpty) {
          _openChatListFallback(false);
          return;
        }
        Get.to(
          () => SitterIndividualChatScreen(
            conversationId: convId,
            contactName: b.owner.name,
            contactImage: b.owner.avatar.url,
          ),
        );
      }
    } catch (e) {
      AppLogger.logError('open booking chat failed', error: e);
      _openChatListFallback(isOwnerView);
    }
  }

  String _extractConversationId(dynamic res) {
    if (res is Map && res['conversation'] is Map) {
      final c = res['conversation'] as Map;
      return (c['id'] ?? c['_id'] ?? '').toString();
    }
    return '';
  }

  /// 676 (point 8) — geste de la photo et du nom : fermer la feuille, ouvrir la fiche. null si on ne sait pas qui c'est.
  VoidCallback? _profileTap676(BuildContext sheet,
      {required String id, required String role, required String name, required String avatar}) {
    if (id.trim().isEmpty) return null;
    return () {
      Navigator.pop(sheet);
      openProfile676(id: id, role: role, name: name, avatar: avatar);
    };
  }

  /// L'autre personne de la réservation : mon gardien / promeneur, ou le propriétaire.
  VoidCallback? _bookingTap676(BuildContext sheet, BookingModel b) {
    if (widget.role != 'owner') {
      return _profileTap676(sheet, id: b.owner.id, role: 'owner', name: b.owner.name, avatar: b.owner.avatar.url);
    }
    final String r = (b.providerRole ?? '').toLowerCase().trim();
    final bool walker = r.isNotEmpty ? r == 'walker' : (b.serviceType ?? '').toLowerCase().contains('walking');
    return _profileTap676(sheet,
        id: b.sitter.id, role: walker ? 'walker' : 'sitter', name: b.sitter.name, avatar: b.sitter.avatar.url);
  }

  void _openChatListFallback(bool isOwnerView) {
    if (isOwnerView) {
      openMainTabOr(1, () => const ChatScreen());
    } else {
      openMainTabOr(1, () => const SitterChatScreen());
    }
  }

  /// v23.1 part 34 — bottom sheet pour le banner "Paiement reçu" côté provider.
  /// Affiche : owner avatar+nom, montant, service, date, + 2 actions :
  /// Voir factures / Voir le chat avec l'owner.
  void _showProviderPaidSheet(_QuickAction a) {
    final b = a.booking;
    final ownerName = b.owner.name.isNotEmpty ? b.owner.name : '—';
    final ownerAvatar = b.owner.avatar.url;
    final petLbl = b.petName;
    final dateLbl = _dateLabel(b);
    final amount = (b.pricing?.totalPrice ?? b.totalAmount ?? 0).toDouble();
    final currency = b.pricing?.currency ?? b.sitter.currency;
    // v569 — un paiement est VERT chez les 3 rôles (couleur de l'état).
    final tone = a.bannerTone;
    // v23.1.327 — Daniel : ce sheet est partagé owner ↔ prestataire. On l'adapte
    // au PROFIL qui le regarde : le prestataire voit l'OWNER ("Paiement reçu"),
    // l'owner voit le PRESTATAIRE ("Paiement effectué"). Le bouton "Discuter"
    // pointe vers la bonne contrepartie + le bon écran de chat.
    final bool isOwnerView = widget.role == 'owner';
    final bool isWalkerSvc = (b.serviceType ?? '').toLowerCase().contains(
      'walking',
    );
    final String cpName = isOwnerView
        ? (b.sitter.name.trim().isNotEmpty ? b.sitter.name : '—')
        : ownerName;
    final String cpAvatar = isOwnerView ? b.sitter.avatar.url : ownerAvatar;
    final String cpRoleKey = isOwnerView
        ? (isWalkerSvc ? 'role_walker' : 'role_sitter')
        : 'role_pet_owner';
    final String titleKey = isOwnerView
        ? 'payment_made_banner_title'
        : 'payment_received_banner_title';
    final String chatBtnKey = isOwnerView
        ? (isWalkerSvc ? 'chat_with_walker_button' : 'chat_with_sitter_button')
        : 'chat_with_owner_button';

    showModalBottomSheet(
      context: context,
      barrierColor: D667.veilOf(context), // 667 — voile brun
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      useSafeArea: true,
      builder: (ctx) => Container(
        decoration: actionSheetDecoration(ctx),
        padding: EdgeInsets.fromLTRB(
          20.w,
          12.h,
          20.w,
          24.h + appBottomInset(ctx),
        ),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // v23.1 part 66 — Bug 3 : Daniel voulait une petite croix pour
              // fermer sans balayer. Elle vit maintenant dans la poignée
              // commune (ActionSheetHandle), au même endroit qu'avant.
              ActionSheetHandle(onClose: () => Navigator.of(ctx).pop()),
              ActionSheetTitle(
                icon: Icons.check_circle_rounded,
                title: titleKey.tr,
                subtitle: CurrencyHelper.format(currency, amount),
                tone: tone,
              ),
              SizedBox(height: 18.h),
              ActionSheetHeader(
                name: cpName,
                avatarUrl: cpAvatar,
                roleLabel: cpRoleKey.tr,
                onTap: _bookingTap676(ctx, b),
                tone: tone,
                statusLabel: CurrencyHelper.format(currency, amount),
                statusIcon: Icons.payments_rounded,
              ),
              SizedBox(height: 12.h),
              if (petLbl.isNotEmpty) _sheetRow(Icons.pets, petLbl),
              if (dateLbl.isNotEmpty) _sheetRow(Icons.event_outlined, dateLbl),
              // 21/12 (Daniel : « ton code disponible demain : plus joli et au-dessus ») — bandeau 672 de PAM.
              CodeSoon672(
                text: rdvCodeOpensText661(b),
                accent: AppColors.activeRoleAccent(),
                compact: true,
                margin: EdgeInsets.only(top: 12.h),
              ),
              SizedBox(height: 18.h),
              // 21/12 (Daniel : « au lieu de Accueil puis Réservation, ça ouvre le chat ») — la carte « Paiement
              // confirmé » mène d'abord à la RÉSERVATION (règle Accueil + Réservations) ; le chat et les factures
              // restent en dessous.
              ActionPillButton(
                key: const Key('home2112_see_booking'),
                label: 'c0812_see_booking'.tr,
                icon: Icons.event_available_rounded,
                tone: tone,
                expand: true,
                onPressed: () {
                  Navigator.pop(ctx);
                  openBookingDetail0812(b.id);
                },
              ),
              SizedBox(height: 10.h),
              ActionPillButton(
                label: 'view_my_invoices_button'.tr,
                icon: Icons.receipt_long_rounded,
                tone: tone,
                kind: ActionPillKind.outlined,
                expand: true,
                onPressed: () {
                  Navigator.pop(ctx);
                  Get.to(() => const InvoicesScreen());
                },
              ),
              SizedBox(height: 10.h),
              // v23.1.327 — Daniel : 2e action "Discuter avec [contrepartie]".
              // Ouvre le chat du bon profil (owner -> ChatScreen ;
              // sitter/walker -> SitterChatScreen). La conversation avec la
              // contrepartie y est en tête (chat débloqué au paiement).
              ActionPillButton(
                label: chatBtnKey.tr,
                icon: Icons.chat_bubble_outline_rounded,
                tone: tone,
                kind: ActionPillKind.outlined,
                expand: true,
                onPressed: () {
                  Navigator.pop(ctx);
                  // v23.1.339 — Daniel : "le message auto sort après au lieu
                  // de de suite". Avant, ce bouton ouvrait la LISTE des chats
                  // → il fallait encore taper la conversation pour voir le
                  // message auto (paiement confirmé). Maintenant on ouvre
                  // DIRECTEMENT la conversation de la réservation → le message
                  // auto est visible de suite.
                  _openBookingChat(b, isOwnerView);
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _showProviderRequestSheet(_QuickAction a) {
    final b = a.booking;
    final ownerName = b.owner.name.isNotEmpty ? b.owner.name : '—';
    final ownerAvatar = b.owner.avatar.url;
    final petLabel = b.petName;
    final dateLbl = _dateLabel(b);
    final timeLbl = BookingDateFormat.localizedTime(b.timeSlot);
    final svcLbl = careLabelOfBooking677(b, viewerIsOwner: false); // 677 — feuille du prestataire
    // BookingModel has no locationType getter; we just use owner.address.
    final addressLbl = b.owner.address.isNotEmpty ? b.owner.address : '';
    // v569 — « nouvelle demande » = état à traiter → ambre, pour les 2 rôles.
    final tone = a.bannerTone;
    final amountLbl = CurrencyHelper.format(
      b.pricing?.currency ?? 'EUR',
      (b.pricing?.netAmount ?? b.pricing?.basePrice ?? 0).toDouble(),
    );

    showModalBottomSheet(
      context: context,
      barrierColor: D667.veilOf(context), // 667 — voile brun
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      // v23.1 — useSafeArea so the sheet respects system insets (gesture
      // nav bar / home indicator). Without this the bottom action buttons
      // were cropped by the OS handle on Android Q+ / iOS.
      useSafeArea: true,
      builder: (ctx) => Container(
        decoration: actionSheetDecoration(ctx),
        padding: EdgeInsets.fromLTRB(
          20.w,
          12.h,
          20.w,
          24.h + appBottomInset(ctx),
        ),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ActionSheetHandle(onClose: () => Navigator.of(ctx).pop()),
              ActionSheetHeader(
                name: ownerName,
                avatarUrl: ownerAvatar,
                onTap: _bookingTap676(ctx, b),
                roleLabel: 'role_pet_owner'.tr,
                tone: tone,
                statusLabel: a.title,
                statusIcon: a.icon,
              ),
              SizedBox(height: 14.h),
              _sheetRow(Icons.pets, petLabel),
              if (svcLbl.isNotEmpty) _sheetRow(Icons.work_outline, svcLbl),
              if (dateLbl.isNotEmpty) _sheetRow(Icons.event_outlined, dateLbl),
              if (timeLbl.isNotEmpty) _sheetRow(Icons.access_time, timeLbl),
              if (addressLbl.isNotEmpty)
                _sheetRow(Icons.location_on_outlined, addressLbl),
              _sheetRow(
                Icons.payments_outlined,
                amountLbl,
                tone: tone,
                strong: true,
              ),
              SizedBox(height: 20.h),
              // v569 — boutons pleine largeur : principale pleine, destructive
              // en rouge texte. Mêmes appels qu'avant.
              ActionPillButton(
                label: 'service_card_accept'.tr, // 613 — action « Accepter »
                icon: Icons.check_rounded,
                tone: tone,
                expand: true,
                haptic: true,
                onPressed: () {
                  Navigator.pop(ctx);
                  _onAccept(a);
                },
              ),
              SizedBox(height: 8.h),
              ActionPillButton(
                label: 'service_card_reject'.tr, // 613 — action « Refuser »
                icon: Icons.close_rounded,
                tone: ActionTone.danger,
                kind: ActionPillKind.danger,
                expand: true,
                haptic: true,
                onPressed: () {
                  Navigator.pop(ctx);
                  _onRefuse(a);
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  // v569 — une seule ligne de récapitulatif pour les 6 feuilles (kit commun).
  Widget _sheetRow(
    IconData icon,
    String text, {
    Color? tone,
    bool strong = false,
  }) {
    return ActionSheetRow(icon: icon, text: text, tone: tone, strong: strong);
  }

  /// v23.1 part 21 — bottom sheet riche pour la candidature owner.
  /// Affiche : avatar + nom + role badge + rating + service/pet/date,
  /// puis 3 boutons : Accept / Refuse / Voir profil.
  /// Pour le multi-candidats (>1 candidat même post), bascule sur PostCandidatesSheet.
  void _showOwnerCandidateSheet(_QuickAction a) {
    if (!Get.isRegistered<ApplicationsController>()) {
      Get.to(() => const MyPostsScreen());
      return;
    }
    final ctrl = Get.find<ApplicationsController>();
    ApplicationModel? app;
    try {
      app = ctrl.applications.firstWhere(
        (x) => x.id == a.candidateApplicationId,
      );
    } catch (_) {
      app = null;
    }
    if (app == null) {
      Get.to(() => const MyPostsScreen());
      return;
    }

    // Si plusieurs candidats sur le même post → ouvre la sheet multi-candidats
    // qui présente la liste et permet le choix optimal.
    final samePostCount = ctrl.applications.where((x) {
      return x.postId == app!.postId && x.status.toLowerCase() == 'pending';
    }).length;
    // 624 — même page des candidats (Écrire d'abord, Choisir ensuite) dès
    // le 1er candidat, celui du bandeau en premier.
    if (samePostCount >= 1 && (app.postId ?? '').isNotEmpty) {
      PostCandidatesSheet.show(
        context: context,
        postId: app.postId!,
        highlightApplicationId: app.id,
      );
      return;
    }

    final isWalker = app.providerRole == 'walker';
    // v569 — candidature reçue = état « à traiter » → ambre, owner ou pas.
    final tone = a.bannerTone;
    final providerName = app.sitter.name.trim().isNotEmpty
        ? app.sitter.name
        : (isWalker ? 'role_walker'.tr : 'role_sitter'.tr);
    final providerAvatar = app.sitter.avatar.url;
    final petLabel = app.petName;
    // 651b (ZOE, 01/12) — plage de dates, comme la cloche.
    // 663 (ZOE G2) — promenade à heure précise : un seul créneau, l'heure y est déjà (pas de 2e ligne d'heure).
    final walkLbl663 = walkSlotOfApplication663(app);
    final dateLbl = walkLbl663.isNotEmpty ? walkLbl663 : dateRange651(
      startDate: app.startDate,
      serviceDate: app.serviceDate,
      serviceDay: app.serviceDay,
      endDate: app.endDate,
      endDay: app.endDay,
      dayOnly: app.dayOnly,
    ); // 613, 650f
    final timeLbl = walkLbl663.isNotEmpty ? '' : BookingDateFormat.localizedTime(app.timeSlot);
    final addrLbl = app.sitter.city ?? app.sitter.address;
    final rating = app.sitter.rating;
    final priceLbl = (app.pricing != null && app.pricing!.totalPrice != null)
        ? CurrencyHelper.format(
            app.pricing!.currency ?? 'EUR',
            (app.pricing!.totalPrice ?? 0).toDouble(),
          )
        : '';

    final localApp = app;
    showModalBottomSheet(
      context: context,
      barrierColor: D667.veilOf(context), // 667 — voile brun
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      useSafeArea: true,
      builder: (ctx) => Container(
        decoration: actionSheetDecoration(ctx),
        padding: EdgeInsets.fromLTRB(
          20.w,
          12.h,
          20.w,
          24.h + appBottomInset(ctx),
        ),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ActionSheetHandle(onClose: () => Navigator.of(ctx).pop()),
              ActionSheetHeader(
                name: providerName,
                avatarUrl: providerAvatar,
                onTap: _profileTap676(ctx,
                    id: localApp.sitter.id, role: isWalker ? 'walker' : 'sitter', name: providerName, avatar: providerAvatar),
                roleLabel: isWalker ? 'role_walker'.tr : 'role_sitter'.tr,
                tone: tone,
                statusLabel: 'notif_title_new_application'.tr,
                statusIcon: Icons.how_to_reg_rounded,
                // v23.1 part 38 — VerifiedBadge conservé dans la feuille.
                trailing: localApp.sitter.verified
                    ? const VerifiedBadge(isVerified: true)
                    : null,
              ),
              SizedBox(height: 12.h),
              // 617 (BOB, §B.3) — sans avis : « Nouveau · vérifié » / « Nouveau »
              // à la place du tiret.
              _sheetRow(
                Icons.star_rounded,
                rating > 0
                    ? note671(rating)
                    : (localApp.sitter.verified
                              ? 'bob617_new_verified'
                              : 'bob617_new')
                          .tr,
                tone: const Color(0xFFF09300),
              ),
              if (priceLbl.isNotEmpty)
                _sheetRow(
                  Icons.payments_outlined,
                  priceLbl,
                  tone: tone,
                  strong: true,
                ),
              if (petLabel.isNotEmpty) _sheetRow(Icons.pets, petLabel),
              if (dateLbl.isNotEmpty) _sheetRow(Icons.event_outlined, dateLbl),
              if (timeLbl.isNotEmpty) _sheetRow(Icons.access_time, timeLbl),
              if (addrLbl.isNotEmpty)
                _sheetRow(Icons.location_on_outlined, addrLbl),
              SizedBox(height: 20.h),
              // 3 actions, inchangées : Accepter / Voir profil / Refuser.
              ActionPillButton(
                // 613 §9 (ZOE) — bouton d'ACTION : « Accepter », pas le message
                // de confirmation « Demande acceptée » (vu sur l'émulateur).
                label: 'service_card_accept'.tr,
                icon: Icons.check_rounded,
                tone: tone,
                expand: true,
                haptic: true,
                onPressed: () {
                  Navigator.pop(ctx);
                  _ownerAcceptCandidate(localApp);
                },
              ),
              SizedBox(height: 8.h),
              ActionPillButton(
                label: isWalker
                    ? 'view_walker_profile'.tr
                    : 'view_sitter_profile'.tr,
                icon: Icons.person_outline,
                tone: tone,
                kind: ActionPillKind.outlined,
                expand: true,
                onPressed: () {
                  Navigator.pop(ctx);
                  // v23.1 part 37 — fix Daniel : navigue vers la screen
                  // complète (sitter ou walker) au lieu d'un dialog minimal.
                  if (isWalker) {
                    Get.to(
                      () => WalkerDetailScreen(walkerId: localApp.sitter.id),
                    );
                  } else {
                    Get.to(
                      () => ServiceProviderDetailScreen(
                        sitterId: localApp.sitter.id,
                        status: 'pending',
                      ),
                    );
                  }
                },
              ),
              SizedBox(height: 8.h),
              ActionPillButton(
                label: 'service_card_reject'.tr, // 613 — « Refuser »
                icon: Icons.close_rounded,
                tone: ActionTone.danger,
                kind: ActionPillKind.danger,
                expand: true,
                haptic: true,
                onPressed: () {
                  Navigator.pop(ctx);
                  _ownerRejectCandidate(localApp);
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  /// v23.1.337 — Daniel : "je veux que la demande d'amis s'affiche dans la
  /// bande et qu'on puisse voir le profil de celui qui me demande, corrige
  /// sur les 3 profils owner/sitter/walker avec traduction". Sheet riche :
  /// avatar + nom + badge rôle + ville du DEMANDEUR (= voir son profil), avec
  /// Accepter / Refuser. Pour un demandeur prestataire (sitter/walker) on
  /// ajoute "Voir le profil complet" → écran détail public dédié. Pour un
  /// demandeur owner (pas d'écran public) la carte fait office de profil.
  void _showFriendRequestSheet(_QuickAction a) {
    final f = a.friendship;
    if (f == null || f.other == null) return;
    final other = f.other!;
    final role = other.roleLowercase; // owner | sitter | walker
    // Accent RÔLE du demandeur dans la feuille (avatar, pastille) ; le
    // bandeau, lui, utilise le rose « social ».
    final accent = a.color;
    final tone = a.bannerTone;
    final name = other.name.trim().isNotEmpty
        ? other.name
        : _friendRoleLabel(role);
    final avatar = other.avatar;
    final city = other.city;
    final roleLabel = _friendRoleLabel(role);
    final isWalker = role == 'walker';
    final isSitter = role == 'sitter';
    final isProvider = isWalker || isSitter;
    final otherId = other.id;

    showModalBottomSheet(
      context: context,
      barrierColor: D667.veilOf(context), // 667 — voile brun
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      useSafeArea: true,
      builder: (ctx) => Container(
        decoration: actionSheetDecoration(ctx),
        padding: EdgeInsets.fromLTRB(
          20.w,
          12.h,
          20.w,
          24.h + appBottomInset(ctx),
        ),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ActionSheetHandle(onClose: () => Navigator.of(ctx).pop()),
              // En-tête : profil du demandeur + pastille "Nouvelle demande".
              ActionSheetHeader(
                name: name,
                avatarUrl: avatar,
                onTap: _profileTap676(ctx, id: otherId, role: role, name: name, avatar: avatar),
                roleLabel: roleLabel,
                tone: accent,
                statusLabel: 'friend_request_banner_title'.tr,
                statusIcon: Icons.person_add_alt_1_rounded,
              ),
              SizedBox(height: 12.h),
              if (city.trim().isNotEmpty)
                _sheetRow(Icons.location_on_outlined, city),
              SizedBox(height: 18.h),
              ActionPillButton(
                label: 'pawfollow_accept'.tr,
                icon: Icons.check_rounded,
                tone: tone,
                expand: true,
                haptic: true,
                onPressed: () {
                  Navigator.pop(ctx);
                  _acceptFriendRequest(a);
                },
              ),
              // Pour un prestataire : "Voir le profil complet" → écran détail.
              if (isProvider && otherId.isNotEmpty) ...[
                SizedBox(height: 8.h),
                ActionPillButton(
                  label: isWalker
                      ? 'view_walker_profile'.tr
                      : 'view_sitter_profile'.tr,
                  icon: Icons.person_outline,
                  tone: accent,
                  kind: ActionPillKind.outlined,
                  expand: true,
                  onPressed: () {
                    Navigator.pop(ctx);
                    if (isWalker) {
                      Get.to(() => WalkerDetailScreen(walkerId: otherId));
                    } else {
                      Get.to(
                        () => ServiceProviderDetailScreen(
                          sitterId: otherId,
                          status: 'pending',
                        ),
                      );
                    }
                  },
                ),
              ],
              SizedBox(height: 8.h),
              ActionPillButton(
                label: 'pawfollow_refuse'.tr,
                icon: Icons.close_rounded,
                tone: ActionTone.danger,
                kind: ActionPillKind.danger,
                expand: true,
                haptic: true,
                onPressed: () {
                  Navigator.pop(ctx);
                  _declineFriendRequest(a);
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  /// v23.1.338 — Daniel : "et famille aussi". Sheet d'invitation Famille
  /// PawFollow (violet) : profil du TITULAIRE qui invite (avatar / nom / badge
  /// rôle) + Accepter / Refuser. Pour un titulaire prestataire on ajoute
  /// "Voir le profil complet". Couvre les 3 rôles d'inviteur.
  void _showFamilyInvitationSheet(_QuickAction a) {
    final inv = a.familyInvitation;
    if (inv == null) return;
    final accent = a.color; // violet 0xFF8B5CF6
    final role = (inv['familyOwnerRole'] ?? 'owner').toString().toLowerCase();
    final rawName = (inv['familyOwnerName'] ?? '').toString().trim();
    final name = rawName.isNotEmpty ? rawName : _friendRoleLabel(role);
    final avatar = (inv['familyOwnerAvatar'] ?? '').toString();
    final roleLabel = _friendRoleLabel(role);
    final isWalker = role == 'walker';
    final isSitter = role == 'sitter';
    final isProvider = isWalker || isSitter;
    final ownerId = (inv['familyOwnerId'] ?? '').toString();

    showModalBottomSheet(
      context: context,
      barrierColor: D667.veilOf(context), // 667 — voile brun
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      useSafeArea: true,
      builder: (ctx) => Container(
        decoration: actionSheetDecoration(ctx),
        padding: EdgeInsets.fromLTRB(
          20.w,
          12.h,
          20.w,
          24.h + appBottomInset(ctx),
        ),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ActionSheetHandle(onClose: () => Navigator.of(ctx).pop()),
              ActionSheetTitle(
                icon: Icons.diversity_3_rounded,
                title: 'family_invitation_received_title'.tr,
                subtitle: 'family_invitation_banner_subtitle'.trParams({
                  'name': name,
                }),
                tone: accent,
              ),
              SizedBox(height: 18.h),
              ActionSheetHeader(
                name: name,
                avatarUrl: avatar,
                onTap: _profileTap676(ctx, id: ownerId, role: role, name: name, avatar: avatar),
                roleLabel: roleLabel,
                tone: accent,
                statusLabel: 'family_invitation_received_title'.tr,
                statusIcon: Icons.diversity_3_rounded,
              ),
              SizedBox(height: 18.h),
              ActionPillButton(
                label: 'pawfollow_accept'.tr,
                icon: Icons.check_rounded,
                tone: accent,
                expand: true,
                haptic: true,
                onPressed: () {
                  Navigator.pop(ctx);
                  _acceptFamilyInvitation(a);
                },
              ),
              if (isProvider && ownerId.isNotEmpty) ...[
                SizedBox(height: 8.h),
                ActionPillButton(
                  label: isWalker
                      ? 'view_walker_profile'.tr
                      : 'view_sitter_profile'.tr,
                  icon: Icons.person_outline,
                  tone: accent,
                  kind: ActionPillKind.outlined,
                  expand: true,
                  onPressed: () {
                    Navigator.pop(ctx);
                    if (isWalker) {
                      Get.to(() => WalkerDetailScreen(walkerId: ownerId));
                    } else {
                      Get.to(
                        () => ServiceProviderDetailScreen(
                          sitterId: ownerId,
                          status: 'pending',
                        ),
                      );
                    }
                  },
                ),
              ],
              SizedBox(height: 8.h),
              ActionPillButton(
                label: 'pawfollow_refuse'.tr,
                icon: Icons.close_rounded,
                tone: ActionTone.danger,
                kind: ActionPillKind.danger,
                expand: true,
                haptic: true,
                onPressed: () {
                  Navigator.pop(ctx);
                  _refuseFamilyInvitation(a);
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _ownerAcceptCandidate(ApplicationModel app) async {
    if (!Get.isRegistered<ApplicationsController>()) return;
    // 620 — candidature indicative (demande « dates à prévoir ») : on pose
    // d'abord les dates. 628 (point 8) : la feuille des candidats le fait en
    // enchaînant dates → « Choisir <prénom> et payer · prix » → paiement
    // (plus d'éditeur isolé qui laissait le propriétaire sans suite).
    if (applicationIsIndicative620(app)) {
      final postId = app.postId ?? '';
      if (postId.isNotEmpty && mounted) {
        await PostCandidatesSheet.show(
          context: context,
          postId: postId,
          highlightApplicationId: app.id,
          source: 'direct',
          chooseNow: true,
        );
        return;
      }
      warnDatesRequired620();
      await openPostDatesEditor620(app.postId);
      return;
    }
    final ctrl = Get.find<ApplicationsController>();
    final ok = await ctrl.respondToApplication(
      applicationId: app.id,
      action: 'accept',
    );
    // 613 §9 (ZOE, émulateur Android) — juste après « Accepter », le bandeau
    // disait « Tout est à jour · Aucune action en attente » jusqu'au prochain
    // rafraîchissement (≈ 10-30 s) alors qu'il reste à PAYER : la réservation
    // créée par l'acceptation est rechargée tout de suite → « Payer 120 € ».
    if (ok && Get.isRegistered<BookingsController>()) {
      await Get.find<BookingsController>().loadBookings();
    }
    // 628 (point 8, audit des accueils) — « Accepter » est le dernier pas
    // avant l'argent : le paiement s'ouvre tout de suite au lieu de laisser
    // le propriétaire sur l'accueil avec un bandeau « Payer ».
    if (ok) {
      final bookingId = chosenBookingId628(ctrl.applications, app.postId ?? '');
      if (bookingId != null) await openBookingPayment628(bookingId);
    }
  }

  Future<void> _ownerRejectCandidate(ApplicationModel app) async {
    if (!Get.isRegistered<ApplicationsController>()) return;
    final ctrl = Get.find<ApplicationsController>();
    await ctrl.respondToApplication(applicationId: app.id, action: 'reject');
  }

  /// v22.5 — PART 3 : pre-warm createPaymentIntent puis push AirwallexPaymentScreen.
  Future<void> _navigateOwnerPay(_QuickAction a) async {
    final booking = a.booking;
    try {
      try {
        if (Get.isRegistered<OwnerRepository>()) {
          await Get.find<OwnerRepository>().createPaymentIntent(
            bookingId: booking.id,
          );
        }
      } catch (e) {
        AppLogger.logDebug('owner banner pre-warm failed: $e');
      }
      final pricing = booking.pricing;
      final base =
          (pricing?.totalPrice ??
              pricing?.resolvedBaseAmount ??
              booking.totalAmount ??
              booking.basePrice) ??
          0.0;
      final serviceLower = (booking.serviceType ?? '').toLowerCase();
      final providerType =
          (serviceLower.contains('walking') ||
              serviceLower.contains('dog_walking'))
          ? 'walker'
          : 'sitter';
      await Get.to(
        () => AirwallexPaymentScreen(
          booking: booking,
          totalAmount: base,
          currency: pricing?.currency ?? booking.sitter.currency,
          providerType: providerType,
        ),
      );
    } catch (e) {
      AppLogger.logError('owner banner navigation failed', error: e);
      Get.to(() => const BookingsHistoryScreen());
    }
  }

  Future<void> _onAccept(_QuickAction a) async {
    // v23.1.337 — demande d'ami (au cas où un bouton inline appellerait ce
    // handler) → on accepte la friendship, pas un booking.
    if (a.kind == _Kind.friendRequest) {
      await _acceptFriendRequest(a);
      return;
    }
    if (a.kind == _Kind.familyInvitation) {
      await _acceptFamilyInvitation(a);
      return;
    }
    // v565 (point 25) — téléphone + adresse obligatoires avant d'accepter.
    if (!mounted) return;
    if (!await ensureContactInfo(context, role: widget.role)) return;
    // v23.1 — bug #3 fix : really call POST /bookings/:id/respond instead of
    // navigating to the details screen. Same endpoint works for sitter AND
    // walker (no role middleware on the route).
    await _respondToBooking(a, 'accept');
  }

  Future<void> _onRefuse(_QuickAction a) async {
    if (a.kind == _Kind.friendRequest) {
      await _declineFriendRequest(a);
      return;
    }
    if (a.kind == _Kind.familyInvitation) {
      await _refuseFamilyInvitation(a);
      return;
    }
    // 631 (PAM-B, point BOB) — le ✗ du bandeau refusait en UN tap : on
    // demande confirmation avant d'appeler le serveur.
    if (!mounted || !await confirmBannerRefuse3110(context) || !mounted) return;
    // v23.1 — bug #2 fix : really call POST /bookings/:id/respond reject.
    await _respondToBooking(a, 'reject');
  }

  // v23.1.338 — onglets de FriendsScreen : 0=Amis · 1=Demandes · 2=Ajouter ·
  // 3=Famille. Daniel : "quand on accepte ou on refuse ça nous envoie dans
  // l'onglet amis ou famille".
  static const int _friendsTabFriends = 0;
  static const int _friendsTabFamily = 3;

  void _openFriendsTab(int index) {
    Get.to(() => FriendsScreen(initialIndex: index));
  }

  /// v23.1.337 — accepte la demande d'ami depuis la bande/sheet, puis refresh
  /// (FriendController.accept appelle déjà refresh() → la bande se met à jour)
  /// et redirige vers l'onglet Amis (v23.1.338).
  Future<void> _acceptFriendRequest(_QuickAction a) async {
    final f = a.friendship;
    if (f == null || f.id.isEmpty) return;
    if (!Get.isRegistered<FriendController>()) return;
    final ok = await Get.find<FriendController>().accept(f.id);
    if (ok) {
      snack.CustomSnackbar.showSuccess(
        title: 'snackbar_text_request_accepted'.tr,
        message: 'friend_request_accepted_msg'.tr,
      );
      _openFriendsTab(_friendsTabFriends);
    } else {
      snack.CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'friends_invite_err_title'.tr,
      );
    }
  }

  Future<void> _declineFriendRequest(_QuickAction a) async {
    final f = a.friendship;
    if (f == null || f.id.isEmpty) return;
    if (!Get.isRegistered<FriendController>()) return;
    final ok = await Get.find<FriendController>().decline(f.id);
    if (ok) {
      snack.CustomSnackbar.showSuccess(
        title: 'snackbar_text_request_refused'.tr,
        message: 'friend_request_declined_msg'.tr,
      );
      _openFriendsTab(_friendsTabFriends);
    }
  }

  /// v23.1.338 — accepte l'invitation Famille puis redirige vers l'onglet
  /// Famille (FriendController.acceptFamilyInvitation recharge déjà loadFamily
  /// + loadFamilyInvitations → la bande se met à jour).
  Future<void> _acceptFamilyInvitation(_QuickAction a) async {
    final inv = a.familyInvitation;
    final id = (inv?['invitationId'] ?? inv?['id'] ?? '').toString();
    if (id.isEmpty) return;
    if (!Get.isRegistered<FriendController>()) return;
    final ok = await Get.find<FriendController>().acceptFamilyInvitation(id);
    if (ok) {
      snack.CustomSnackbar.showSuccess(
        title: 'snackbar_text_request_accepted'.tr,
        message: 'family_invitation_accepted_msg'.tr,
      );
      _openFriendsTab(_friendsTabFamily);
    } else {
      snack.CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'friends_invite_err_title'.tr,
      );
    }
  }

  Future<void> _refuseFamilyInvitation(_QuickAction a) async {
    final inv = a.familyInvitation;
    final id = (inv?['invitationId'] ?? inv?['id'] ?? '').toString();
    if (id.isEmpty) return;
    if (!Get.isRegistered<FriendController>()) return;
    final ok = await Get.find<FriendController>().refuseFamilyInvitation(id);
    if (ok) {
      snack.CustomSnackbar.showSuccess(
        title: 'snackbar_text_request_refused'.tr,
        message: 'family_invitation_declined_msg'.tr,
      );
      _openFriendsTab(_friendsTabFamily);
    }
  }

  Future<void> _respondToBooking(_QuickAction a, String action) async {
    if (_isResponding) return; // v23.1 — debounce double-tap
    _isResponding = true;
    final isAccept = action == 'accept';
    try {
      // v23.1 — SitterRepository requires an ApiClient. The DI registers it
      // at startup, so the fallback path is just defensive in case the repo
      // wasn't put yet (e.g. a hot-reload race).
      final repo = Get.isRegistered<SitterRepository>()
          ? Get.find<SitterRepository>()
          : SitterRepository(Get.find<ApiClient>());
      await repo.respondToBooking(bookingId: a.booking.id, action: action);

      // Refresh the relevant bookings list so the banner updates immediately.
      try {
        if (widget.role == 'sitter' &&
            Get.isRegistered<SitterBookingsController>()) {
          await Get.find<SitterBookingsController>().loadBookings();
        } else if (widget.role == 'walker' &&
            Get.isRegistered<WalkerBookingsController>()) {
          await Get.find<WalkerBookingsController>().loadBookings();
        }
      } catch (e) {
        AppLogger.logError('respondBooking refresh failed', error: e);
      }

      snack.CustomSnackbar.showSuccess(
        title: isAccept
            ? 'snackbar_text_request_accepted'.tr
            : 'snackbar_text_request_refused'.tr,
        message: isAccept
            ? 'snackbar_text_request_accepted_message'.tr
            : 'snackbar_text_request_refused_message'.tr,
      );
    } catch (e) {
      AppLogger.logError('respondToBooking failed', error: e);
      snack.CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: e.toString(),
      );
    } finally {
      // v448 — AUDIT : sans ce reset, _isResponding restait à true après le
      // 1er tap → accepter/refuser depuis la bande ne marchait qu'UNE fois
      // par session (le debounce double-tap bloquait tous les taps suivants).
      _isResponding = false;
    }
  }

  /// v565 (point 38) — dialogue d'avis (étoiles + commentaire) ; une fois
  /// envoyé, le bandeau correspondant est masqué.
  Future<void> _openReviewDialog(
    BookingModel b, {
    List<String> dismissIds = const <String>[],
  }) async {
    if (!mounted || b.sitter.id.isEmpty) return;
    final ok = await SubmitReviewDialog.show(
      context: context,
      revieweeId: b.sitter.id,
      bookingId: b.id,
    );
    if (ok && mounted) {
      _dismissBannerMulti(dismissIds.isEmpty ? ['rev_${b.id}'] : dismissIds);
    }
  }

  void _dismissBannerMulti(List<String> bookingIds) {
    if (bookingIds.isEmpty) return;
    setState(() => _dismissedIds.addAll(bookingIds));
    try {
      _bannerStorage.write(
        StorageKeys.dismissedBannerBookings,
        _dismissedIds.toList(),
      );
    } catch (_) {}
  }
}

// ─── Banner widget ──────────────────────────────────────────────────────────

// v569 — le bandeau n'est plus qu'un habillage d'`ActionBanner`
// (widgets/action_banner_kit.dart) : carte claire teintée + liseré de la
// couleur de l'ÉTAT, pastille ronde, titre/sous-titre lisibles, et à droite
// soit ✓/✗ (nouvelle demande), soit UN bouton compact, soit un chevron.
// Aucune action n'a changé : mêmes callbacks, mêmes conditions, même tap.
/// 657 (raccord 10, ZOE) — accès compact aux candidats, sous un bandeau de
/// paiement / service / avis du propriétaire (« Voir mes 3 candidats › »).
class _CandAccess657 extends StatelessWidget {
  const _CandAccess657({required this.target, required this.onTap});
  final CandTarget657 target;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final Color base = target.walker ? kWalkerGreen655 : kSitterBlue655;
    final Color fg = AppColors.accentOn(context, base);
    final String label = candBannerCta655(target.count);
    return Semantics(
      button: true,
      label: label,
      excludeSemantics: true,
      child: Material(
        color: AppColors.card(context),
        borderRadius: BorderRadius.circular(14),
        child: InkWell(
          key: const ValueKey<String>('home657_cand_access'),
          borderRadius: BorderRadius.circular(14),
          onTap: onTap,
          child: Container(
            width: double.infinity,
            constraints: const BoxConstraints(minHeight: 48),
            padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 10),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: base.withValues(alpha: 0.35)),
            ),
            child: Row(
              children: <Widget>[
                Icon(Icons.how_to_reg_rounded, size: 20, color: fg),
                SizedBox(width: 10.w),
                Expanded(
                  child: OneLine657(
                    child: Text(
                      label,
                      maxLines: 1,
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                        color: fg,
                      ),
                    ),
                  ),
                ),
                Icon(Icons.chevron_right_rounded, size: 22, color: fg),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _ActionBanner extends StatelessWidget {
  final _QuickAction action;
  final AnimationController pulse;
  final VoidCallback onTap;
  final VoidCallback onAccept;
  final VoidCallback onRefuse;
  // v23.1 — PART 2 : optional X dismiss button (owner-pay only).
  final VoidCallback? onDismiss;

  const _ActionBanner({
    super.key,
    required this.action,
    required this.pulse,
    required this.onTap,
    required this.onAccept,
    required this.onRefuse,
    this.onDismiss,
  });

  @override
  Widget build(BuildContext context) {
    final tone = action.bannerTone;

    // 667 — maquettes « accueils v2 » : demande d'ami / invitation Famille en
    // carte crème à portrait ; « Paiement débloqué ! » en grande carte de fête.
    // Mêmes textes, mêmes gestes (appui, bouton, croix).
    if (action.kind == _Kind.friendRequest || action.kind == _Kind.familyInvitation) {
      return _SocialCard667(action: action, onTap: onTap);
    }
    if (action.kind == _Kind.providerReleased) {
      return _ReleasedCard667(action: action, onTap: onTap, onDismiss: onDismiss);
    }

    Widget? trailing;
    if (action.kind == _Kind.providerAccept) {
      // Les deux gestes restent accessibles d'un tap depuis l'accueil.
      trailing = Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          ActionRoundButton(
            icon: Icons.check_rounded,
            tone: tone,
            haptic: true,
            onPressed: onAccept,
            semanticLabel: 'pawfollow_accept'.tr,
          ),
          SizedBox(width: 6.w),
          ActionRoundButton(
            icon: Icons.close_rounded,
            tone: ActionTone.danger,
            filled: false,
            haptic: true,
            onPressed: onRefuse,
            semanticLabel: 'pawfollow_refuse'.tr,
          ),
        ],
      );
    } else if (action.candidates655.isNotEmpty) {
      // 655 — pleine largeur, une ligne : « Voir mes 6 candidats ».
      trailing = ActionPillButton(
        key: const Key('banner655_cta'),
        label: action.ctaLabel,
        icon: Icons.groups_rounded,
        tone: tone,
        expand: true,
        haptic: true,
        onPressed: onTap,
      );
    } else if (action.ctaLabel.isNotEmpty) {
      // 655 (Daniel, capture du 05/12) — même défaut sur toute la famille :
      // le bouton (124 pt max) passait sur deux lignes dans un coin. Il prend
      // toute la largeur du bandeau, sur une ligne.
      trailing = ActionPillButton(
        key: action.haloKey != null ? const Key('st0912_home_cta') : null,
        label: action.ctaLabel,
        tone: tone,
        compact: !Flags644.homeBanner,
        expand: Flags644.homeBanner,
        maxWidth: Flags644.homeBanner ? null : 124.w,
        onPressed: onTap,
      );
      // 09/12 (lot E) — étape nouvelle : halo une fois, puis contour fixe.
      if (action.haloKey != null) {
        trailing = HaloOnce0912(haloKey: action.haloKey!, color: tone, child: trailing);
      }
    }
    final bool c655 = action.candidates655.isNotEmpty;
    final bool wide655 =
        Flags644.homeBanner &&
        action.kind != _Kind.providerAccept &&
        trailing != null;

    return ActionBanner(
      tone: tone,
      icon: action.icon,
      title: action.title,
      subtitle: action.subtitle,
      onTap: onTap,
      trailing: trailing,
      pulse: action.pulse ? pulse : null,
      extraCount: c655 ? 0 : action.extraCount,
      onDismiss: onDismiss,
      leading: c655
          ? CandFaces655(
              apps: action.candidates655,
              ring: actionBannerSurface(context, tone),
              tone: tone,
              pulse: action.pulse ? pulse : null,
            )
          : null,
      wideAction: wide655,
      titleOneLine: c655,
      footnote: c655 ? action.footnote655 : '',
    );
  }
}

/// 667 — demande d'ami / invitation Famille (carte crème, portrait cerclé de la
/// couleur de la personne, rose pour la Famille PawFollow).
class _SocialCard667 extends StatelessWidget {
  const _SocialCard667({required this.action, required this.onTap});
  final _QuickAction action;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final bool family = action.kind == _Kind.familyInvitation;
    final Color who = family ? D667.pawfollow.main : roleColor663(action.faceRole667);
    final Color button = family ? D667.pawfollow.main : AppColors.activeRoleAccent();
    return Card661u(
      onTap: onTap,
      accent: AppColors.activeRoleAccent(),
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Row(
            children: <Widget>[
              Face667(name: action.faceName667, url: action.faceUrl667, accent: who, size: 52),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    Text(action.title, style: T661.title(context, 16)),
                    if (action.subtitle.isNotEmpty)
                      Text(action.subtitle, style: T661.secondary(context).copyWith(fontSize: 13.5)),
                  ],
                ),
              ),
              if (action.extraCount > 0) ...<Widget>[
                const SizedBox(width: 8),
                DotPill667(label: '+${action.extraCount}', accent: button, dot: false),
              ],
            ],
          ),
          const SizedBox(height: 12),
          Secondary661(label: action.ctaLabel, accent: button, height: 46, onTap: onTap),
        ],
      ),
    );
  }
}

/// 667 — « Paiement débloqué ! » : portefeuille dessiné, montant en grand,
/// « Voir le portefeuille », croix (même confirmation qu'avant).
class _ReleasedCard667 extends StatelessWidget {
  const _ReleasedCard667({required this.action, required this.onTap, this.onDismiss});
  final _QuickAction action;
  final VoidCallback onTap;
  final VoidCallback? onDismiss;

  static const Map<String, String> _symbols = <String, String>{
    'EUR': '€',
    'USD': r'$',
    'GBP': '£',
    'KRW': '₩',
    'JPY': '¥',
    'PLN': 'zł',
  };

  @override
  Widget build(BuildContext context) {
    final Color accent = action.color;
    final bool walker = identical(D667.of(accent), D667.walker);
    final String amount = action.amount667;
    final String rest = amount.isEmpty ? action.subtitle : action.subtitle.replaceFirst(amount, '').trim();
    return Card661u(
      onTap: onTap,
      accent: accent,
      main: true,
      radius: D667.rMain,
      padding: EdgeInsets.zero,
      child: Stack(
        children: <Widget>[
          ConfettiField667(items: <Confetti667>[
            const Confetti667(0.06, 22, 8, 14, 20, D667.gold),
            Confetti667(0.76, 120, 8, 14, -25, D667.of(accent).main),
            Confetti667(0.07, 200, 7, 7, 0, D667.of(accent).start),
            const Confetti667(0.64, 30, 7, 7, 0, D667.gold),
            const Confetti667(0.85, 200, 8, 12, 35, D667.gold),
          ]),
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 22, 18, 18),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                Center(child: WalletArt667(walker: walker, symbol: _symbols[action.currency667.toUpperCase()] ?? '')),
                const SizedBox(height: 10),
                Text(
                  action.extraCount > 0 ? '${action.title} (+${action.extraCount})' : action.title,
                  textAlign: TextAlign.center,
                  style: T661.title(context, 26, weight: FontWeight.w800),
                ),
                if (amount.isNotEmpty) ...<Widget>[
                  const SizedBox(height: 8),
                  FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text(amount, style: T661.title(context, 36, color: D667.onTint(context, accent), weight: FontWeight.w800)),
                  ),
                ],
                if (rest.isNotEmpty)
                  Text(rest, textAlign: TextAlign.center, style: T661.secondary(context).copyWith(fontSize: 16)),
                const SizedBox(height: 18),
                Primary661(
                  label: action.ctaLabel,
                  trailing: Icons.arrow_forward_rounded,
                  accent: accent,
                  height: 56,
                  onTap: onTap,
                ),
              ],
            ),
          ),
          if (onDismiss != null)
            Positioned(
              top: 8,
              right: 8,
              child: RoundButton667(
                icon: Icons.close_rounded,
                accent: accent,
                label: MaterialLocalizations.of(context).closeButtonTooltip,
                onTap: onDismiss,
              ),
            ),
        ],
      ),
    );
  }
}

// ─── Neutral fallback banner (no urgent action) ─────────────────────────────
//
// v21.1.1 — barre toujours visible même quand rien d'urgent. Couleur role-
// based mais en alpha bas (subtile, n'écrase pas la home page). Cliquable
// pour ouvrir l'historique des bookings.
class _NeutralBar extends StatelessWidget {
  final String role; // 'owner' | 'sitter' | 'walker'
  final VoidCallback onTap;
  // v600 NEO — propriétaire sans aucune demande : le bandeau invite à
  // publier la première, avec le nombre de prestataires de sa ville.
  final bool firstRequest;
  final int? supplyTotal;
  final String city;
  const _NeutralBar({
    super.key,
    required this.role,
    required this.onTap,
    this.firstRequest = false,
    this.supplyTotal,
    this.city = '',
  });

  Color _accent() => ActionTone.forRole(role);

  String _title() {
    if (firstRequest) return 'neo600_home_first_title'.tr;
    switch (role) {
      case 'walker':
      case 'sitter':
        return 'quick_action_title_provider'.tr;
      case 'owner':
      default:
        return 'quick_action_title_owner'.tr;
    }
  }

  String _subtitle() {
    if (firstRequest) {
      final n = supplyTotal;
      if (n != null && n > 0 && city.isNotEmpty) {
        return 'neo600_home_first_sub_count'.tr
            .replaceAll('{n}', '$n')
            .replaceAll('{city}', city);
      }
      return 'neo600_home_first_sub'.tr;
    }
    switch (role) {
      case 'walker':
        return 'quick_action_subtitle_walker'.tr;
      case 'sitter':
        return 'quick_action_subtitle_sitter'.tr;
      case 'owner':
      default:
        return 'quick_action_subtitle_owner'.tr;
    }
  }

  @override
  Widget build(BuildContext context) {
    // v569 — même gabarit que les états actifs, en version « rôle très pâle » :
    // pas de point d'urgence, pas de bouton, juste un chevron. Le tap ouvre
    // TOUJOURS l'onglet PawMap (comportement inchangé).
    return ActionBanner(
      tone: _accent(),
      icon: firstRequest ? Icons.campaign_rounded : Icons.check_circle_rounded,
      title: _title(),
      subtitle: _subtitle(),
      onTap: onTap,
    );
  }
}

// ─── Internal action descriptor ─────────────────────────────────────────────

enum _Kind {
  ownerPay,
  providerAccept,
  providerPaid,
  ownerCandidate,
  friendRequest,
  familyInvitation,
  // v23.1.341 — Daniel : "les notifications de début et fin de service
  // passent par le bandeau, plus simple". Action de service (début / fin /
  // confirmation owner) : tap → sheet avec ServiceConfirmationCard.
  serviceAction,
  // v565 (point 38) — owner : service confirmé → « Note ton prestataire ».
  ownerReview,
  // v23.1.349 — Daniel : "lorsque le service est fini, je veux la notification
  // bandeau pour sitter et walker : paiement reçu". L'owner a confirmé la fin
  // → l'argent vient d'être DÉBLOQUÉ dans le wallet. Tap → WalletScreen.
  providerReleased,
}

class _QuickAction {
  final _Kind kind;

  /// Couleur « métier » historique (rôle du prestataire / du demandeur). Elle
  /// sert encore d'accent dans les feuilles d'action (avatar, pastille rôle).
  final Color color;

  /// v569 — couleur de l'ÉTAT pour le bandeau (cf. ActionTone) : identique
  /// pour les 3 rôles. `null` → on retombe sur [color].
  final Color? tone;

  /// v569 — nombre d'autres actions du même type en attente (« +2 »). On ne
  /// le renseigne QUE quand ce fichier connaît déjà ce nombre.
  final int extraCount;
  final IconData icon;
  final String title;
  final String subtitle;
  final String ctaLabel;
  final BookingModel booking;
  final bool pulse;
  // v23.1 — when an owner-pay banner aggregates multiple bookings ('+2 autres'),
  // we keep the full list here so a single X tap dismisses *all* of them at
  // once — otherwise the banner reappeared on next refresh with the next
  // unpaid booking and Daniel could never get rid of it.
  final List<String> allBookingIds;
  // v23.1 part 20 — owner-candidate variant : carry the application ids so
  // the X dismiss button can hide them and the tap handler routes to the
  // multi-candidates UI in MyPostsScreen.
  final String? candidateApplicationId;
  final List<String> allCandidateApplicationIds;
  // v23.1.337 — friendRequest variant : on porte la Friendship pending pour
  // que le tap ouvre la sheet profil du demandeur + Accepter/Refuser.
  final Friendship? friendship;
  // v23.1.338 — familyInvitation variant : on porte l'invitation famille
  // pending (Map renvoyée par /friends/family/invitations) pour la sheet +
  // accept/refuse.
  final Map<String, dynamic>? familyInvitation;

  /// Couleur effectivement peinte par le bandeau.
  Color get bannerTone => tone ?? color;

  const _QuickAction({
    required this.kind,
    required this.color,
    this.tone,
    this.extraCount = 0,
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.ctaLabel,
    required this.booking,
    required this.pulse,
    this.allBookingIds = const <String>[],
    this.candidateApplicationId,
    this.allCandidateApplicationIds = const <String>[],
    this.friendship,
    this.familyInvitation,
    this.candidates655 = const <ApplicationModel>[],
    this.footnote655 = '',
    this.haloKey,
    this.amount667 = '',
    this.currency667 = '',
    this.faceUrl667 = '',
    this.faceName667 = '',
    this.faceRole667 = '',
  });

  /// 667 — « Paiement débloqué ! » : le montant en grand et sa devise.
  final String amount667;
  final String currency667;

  /// 667 — demande d'ami / invitation Famille : le portrait de la personne.
  final String faceUrl667;
  final String faceName667;
  final String faceRole667;

  /// 09/12 (lot E) — étape nouvelle (« Voir mon code », « Saisir le code »…) :
  /// halo UNE fois sur le bouton, puis contour fixe. null = pas de halo.
  final String? haloKey;

  /// 655 — candidats en attente (le plus récent d'abord) pour la pile de visages.
  final List<ApplicationModel> candidates655;

  /// 655 — « dès 120 € · le plus proche à 2 km · 12 gardiens prévenus ».
  final String footnote655;
}
