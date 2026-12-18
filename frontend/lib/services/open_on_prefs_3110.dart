// 631 (PAM-C, 31/10/2026) — PRÉFÉRENCES « L'app s'ouvre sur » + « Balade rapide ».
//
// Daniel (31/10) : dans Profil › Préférences, choisir sur quel écran l'app
// s'ouvre (Accueil par défaut / PawMap / Chat / Réservations / Dernière page
// visitée), et régler le bouton « Balade rapide » de la carte (affiché ou non,
// à droite ou à gauche pour les gauchers).
//
// Où c'est enregistré : SUR LE TÉLÉPHONE (GetStorage), pas sur le compte.
// Les deux routes de préférences du serveur filtrent strictement leurs clés
// (`userController.js` : seules les clés booléennes connues de `preferences` ;
// `mapPrefsController.js` : `normalizeMapPrefs` jette toute clé inconnue) —
// une synchro entre appareils demanderait 3 lignes côté serveur (632), jamais
// une nouvelle route. Tant que ce n'est pas fait, chaque téléphone a son
// réglage.
//
// Quand la page d'ouverture s'applique (RÈGLE) :
//   · au lancement à froid (premier menu monté dans le processus) ;
//   · au retour depuis l'arrière-plan après PLUS DE 30 MIN (pas à chaque
//     retour) ;
//   · JAMAIS au-dessus d'un lien profond ou d'une notification : si un écran
//     est déjà poussé par-dessus le menu, si la carte a été demandée par un
//     autre chemin, ou si un lien attend d'être rejoué, le lien gagne.
// La décision est une fonction PURE (`openOnDecide3110`) testée seule.
import 'package:flutter/foundation.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';

/// Écran d'ouverture choisi. Les valeurs enregistrées sont les `code`.
enum OpenOnChoice3110 {
  /// 661 (Daniel, 09/12) — « Automatique (recommandé) », le nouveau défaut : on
  /// ouvre sur ce qui rapproche d'une réservation payée (voir [openOnAuto661]).
  auto('auto', -2),
  home('home', 0),
  pawmap('pawmap', 2),
  chat('chat', 1),
  bookings('bookings', 3),
  last('last', -1);

  const OpenOnChoice3110(this.code, this.tabIndex);

  /// Valeur enregistrée.
  final String code;

  /// Onglet du menu du bas (0 Accueil · 1 Chat · 2 PawMap · 3 Réservations) ;
  /// -1 = « dernière page visitée » (lue à part).
  final int tabIndex;

  static OpenOnChoice3110 fromCode(Object? v) {
    final s = (v ?? '').toString();
    for (final c in OpenOnChoice3110.values) {
      if (c.code == s) return c;
    }
    // 661 — rien d'enregistré (ou valeur inconnue) = « Automatique ». Un choix
    // EXPLICITE déjà fait (« Accueil » compris) est gardé tel quel.
    return OpenOnChoice3110.auto;
  }
}

/// Côté du bouton « Balade rapide » sur la carte.
/// 633 (Daniel 01/11 : « pour les gauchers au-dessus du signe Google et au
/// même niveau à droite ») — `both` = un rond de chaque côté, à la même
/// hauteur ; c'est le réglage par défaut. Un choix déjà enregistré
/// (`left` / `right`) est respecté.
enum QuickWalkSide3110 {
  right('right'),
  left('left'),
  both('both');

  const QuickWalkSide3110(this.code);
  final String code;

  static QuickWalkSide3110 fromCode(Object? v) {
    switch ((v ?? '').toString()) {
      case 'left':
        return QuickWalkSide3110.left;
      case 'right':
        return QuickWalkSide3110.right;
      case 'both':
        return QuickWalkSide3110.both;
      default:
        // 634 (Daniel 03/11) — au début, UN seul rond, à droite.
        return QuickWalkSide3110.right;
    }
  }

  /// Le rond doit-il être posé du côté [side] (`left` ou `right`) ?
  bool shows(QuickWalkSide3110 side) => this == both || this == side;
}

/// 661 — règle « Automatique » (décision de Daniel du 09/12), pure :
///   · une action attend la personne ([todoCount] > 0, les 3 profils) →
///     Réservations (3), où la fiche « À faire » est en tête ;
///   · sans action, les 3 profils → Accueil (0) (décision du 11/12 : jamais la
///     PawMap en ouverture automatique).
///
/// 11/12/2026 (Daniel, après la vidéo du parcours) : « la PawMap est un plus pour
/// les gens plus techniques » et, pour le rendez-vous, « pas d'ouverture sur la
/// PawMap ». Le gardien / promeneur sans action s'ouvre donc lui aussi sur son
/// ACCUEIL (demandes proches, « Postuler », carte « Réservation confirmée · Voir
/// le rendez-vous ») ; la PawMap reste à un appui et reste un choix possible
/// dans Profil › Ouverture. « Automatique » n'ouvre plus jamais la PawMap.
int openOnAuto661({required String role, required int todoCount}) {
  if (todoCount > 0) return 3;
  return 0;
}

/// Décide quel onglet ouvrir, ou `null` pour ne rien changer. Pure.
///
/// [choice] le réglage ; [lastTab] le dernier onglet visité (pour « dernière
/// page ») ; [deepLinkPending] un lien / une notification attend d'être
/// rejoué ; [routeOnTop] un écran est déjà poussé par-dessus le menu (lien
/// profond, notification, conversation…) ; [mapRequested] la carte a été
/// demandée par un autre chemin (ami, itinéraire, lien) ; [currentTab]
/// l'onglet affiché (rien à faire s'il est déjà le bon) ; [tabCount] pour ne
/// jamais viser un onglet qui n'existe pas.
int? openOnDecide3110({
  required OpenOnChoice3110 choice,
  required int? lastTab,
  required bool deepLinkPending,
  required bool routeOnTop,
  required bool mapRequested,
  int currentTab = 0,
  int tabCount = 5,
  String role = 'owner',
  int todoCount = 0,
}) {
  if (deepLinkPending || routeOnTop || mapRequested) return null;
  final int target = choice == OpenOnChoice3110.auto
      ? openOnAuto661(role: role, todoCount: todoCount)
      : choice == OpenOnChoice3110.last
          ? (lastTab ?? 0)
          : choice.tabIndex;
  if (target < 0 || target >= tabCount) return null;
  // L'onglet Profil (4) n'est pas une page d'ouverture : jamais proposé, et
  // « dernière page » s'arrête à Réservations.
  if (target == 4) return null;
  if (target == currentTab) return null;
  return target;
}

/// Le retour depuis l'arrière-plan compte-t-il comme une « ouverture » ?
/// Pure : vrai seulement après plus de [threshold] (30 min) hors de l'app.
bool openOnResumeCounts3110(DateTime? pausedAt, DateTime now,
    {Duration threshold = const Duration(minutes: 30)}) {
  if (pausedAt == null) return false;
  return now.difference(pausedAt) > threshold;
}

/// Lecture / écriture des 3 réglages (téléphone seulement) + état réactif
/// pour que la carte et le bouton suivent le changement tout de suite.
class OpenOnPrefs3110 {
  OpenOnPrefs3110._();

  static const String kOpenOn = 'open_on_3110';
  static const String kLastTab = 'open_on_last_tab_3110';
  static const String kQuickWalkVisible = 'quick_walk_visible_3110';
  static const String kQuickWalkSide = 'quick_walk_side_3110';
  // 667 (Daniel, 14/12) — « ami en direct » : réglable dans le profil.
  static const String kFriendWaves = 'friend_waves_667';
  static const String kFriendList = 'friend_list_667';
  static const String kPausedAt = 'open_on_paused_at_3110';

  /// Seuil « retour depuis l'arrière-plan » (Daniel : 30 min).
  static const Duration resumeThreshold = Duration(minutes: 30);

  static GetStorage get _box => GetStorage();

  /// État réactif (la carte, le bouton et l'onglet des préférences lisent ici).
  static final Rx<OpenOnChoice3110> openOn = OpenOnChoice3110.auto.obs;
  static final RxBool quickWalkVisible = true.obs;
  static final Rx<QuickWalkSide3110> quickWalkSide = QuickWalkSide3110.right.obs;


  /// 667 — ondes autour du chiot du menu quand un ami est en direct. Mon propre
  /// direct, lui, se voit toujours (on ne cache jamais que je suis suivi).
  static final RxBool friendWaves = true.obs;

  /// 667 — toucher PawMap propose la liste des amis en direct (je choisis ;
  /// sans choix, la carte reste sur moi).
  static final RxBool friendList = true.obs;

  static bool _loaded = false;

  /// Relit le téléphone (sans effet si déjà fait, sauf [force]).
  static void load({bool force = false}) {
    if (_loaded && !force) return;
    _loaded = true;
    try {
      final b = _box;
      openOn.value = OpenOnChoice3110.fromCode(b.read(kOpenOn));
      final v = b.read(kQuickWalkVisible);
      quickWalkVisible.value = v is bool ? v : true;
      quickWalkSide.value = QuickWalkSide3110.fromCode(b.read(kQuickWalkSide));
      friendWaves.value = b.read(kFriendWaves) != false;
      friendList.value = b.read(kFriendList) != false;
    } catch (e) {
      debugPrint('[OpenOn3110] lecture impossible : $e');
    }
  }

  static Future<void> setOpenOn(OpenOnChoice3110 c) async {
    openOn.value = c;
    await _write(kOpenOn, c.code);
  }

  static Future<void> setQuickWalkVisible(bool v) async {
    quickWalkVisible.value = v;
    await _write(kQuickWalkVisible, v);
  }

  static Future<void> setQuickWalkSide(QuickWalkSide3110 s) async {
    quickWalkSide.value = s;
    await _write(kQuickWalkSide, s.code);
  }

  static Future<void> setFriendWaves(bool v) async {
    friendWaves.value = v;
    await _write(kFriendWaves, v);
  }

  static Future<void> setFriendList(bool v) async {
    friendList.value = v;
    await _write(kFriendList, v);
  }

  /// Dernier onglet visité (0-3 ; le Profil n'est pas mémorisé).
  static int? lastTab() {
    try {
      final v = _box.read(kLastTab);
      return v is int ? v : null;
    } catch (_) {
      return null;
    }
  }

  static void rememberTab(int index) {
    if (index < 0 || index > 3) return;
    // ignore: discarded_futures
    _write(kLastTab, index);
  }

  /// Heure du passage en arrière-plan (pour le seuil de 30 min).
  static void markPaused([DateTime? now]) =>
      // ignore: discarded_futures
      _write(kPausedAt, (now ?? DateTime.now()).millisecondsSinceEpoch);

  static DateTime? pausedAt() {
    try {
      final v = _box.read(kPausedAt);
      return v is int ? DateTime.fromMillisecondsSinceEpoch(v) : null;
    } catch (_) {
      return null;
    }
  }

  static void clearPaused() {
    try {
      _box.remove(kPausedAt);
    } catch (_) {/* rien */}
  }

  static Future<void> _write(String k, Object v) async {
    try {
      await _box.write(k, v);
    } catch (e) {
      debugPrint('[OpenOn3110] écriture impossible : $e');
    }
  }

  // ── 661 (ZOE, phase 2) — reconnexion ─────────────────────────────────────
  //
  // (a) « Mémorise le dernier mode utilisé » (§1 de Daniel) : l'app rouvrait
  //     toujours le profil Gardien alors que le dernier profil actif était
  //     Promeneur. Cause : l'écran de connexion appelait `login()` SANS rôle ;
  //     le serveur prend alors le premier compte trouvé dans l'ordre FIXE
  //     propriétaire → gardien → promeneur (backend authController.js,
  //     `login` → `findAccountByEmail`). Le dernier profil actif est retenu
  //     ICI, sur le téléphone, par adresse e-mail, et renvoyé au serveur comme
  //     `role` préféré (v425 : s'il n'existe pas pour ce compte, le serveur
  //     retombe sur son ordre habituel). Gardé à la déconnexion.
  // (b) La règle « Automatique » doit aussi s'appliquer juste après une
  //     connexion (le menu ne l'appliquait qu'au tout premier montage du
  //     lancement) : [markAfterLogin661] / [takeAfterLogin661].
  static const String kLastRoleByEmail = 'last_role_by_email_661';

  static String _emailKey(String email) => email.trim().toLowerCase();

  static bool _isRole(String r) => r == 'owner' || r == 'sitter' || r == 'walker';

  /// Retient [role] comme dernier profil actif du compte [email].
  static void rememberRoleFor(String? email, String? role) {
    final e = _emailKey(email ?? '');
    final r = (role ?? '').trim().toLowerCase();
    if (e.isEmpty || !e.contains('@') || !_isRole(r)) return;
    try {
      final raw = _box.read(kLastRoleByEmail);
      final map = raw is Map ? Map<String, dynamic>.from(raw) : <String, dynamic>{};
      if (map[e] == r) return;
      map[e] = r;
      // ignore: discarded_futures
      _write(kLastRoleByEmail, map);
    } catch (e2) {
      debugPrint('[OpenOn3110] rôle non retenu : $e2');
    }
  }

  /// Dernier profil actif connu pour [email], sinon null.
  static String? lastRoleFor(String? email) {
    final e = _emailKey(email ?? '');
    if (e.isEmpty) return null;
    try {
      final raw = _box.read(kLastRoleByEmail);
      if (raw is! Map) return null;
      final r = (raw[e] ?? '').toString();
      return _isRole(r) ? r : null;
    } catch (_) {
      return null;
    }
  }

  static bool _afterLogin661 = false;

  /// Une connexion vient de réussir : le prochain menu monté applique la page
  /// d'ouverture (comme un lancement à froid).
  static void markAfterLogin661() => _afterLogin661 = true;

  /// Lu UNE fois par le menu qui se monte.
  static bool takeAfterLogin661() {
    final v = _afterLogin661;
    _afterLogin661 = false;
    return v;
  }

  /// Tests seulement.
  @visibleForTesting
  static void resetForTest() {
    _afterLogin661 = false;
    _loaded = false;
    openOn.value = OpenOnChoice3110.home;
    quickWalkVisible.value = true;
    quickWalkSide.value = QuickWalkSide3110.right;
    friendWaves.value = true;
    friendList.value = true;
  }
}
