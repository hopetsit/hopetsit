import 'package:hopetsit/widgets/paw_count_badge.dart';
import 'package:hopetsit/utils/app_theme662.dart';
import 'package:hopetsit/services/live_map_service.dart';
import 'package:hopetsit/views/map/pawmap_friend_focus.dart';
import 'package:hopetsit/views/map/pawmap_snapshot.dart';
import 'dart:ui' show FramePhase;
import 'package:flutter/scheduler.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';
import 'package:hopetsit/views/map/widgets/pawmap_friends610.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/views/booking/widgets/hub_requests664.dart';
import 'package:hopetsit/controllers/chat_controller.dart';
import 'package:hopetsit/controllers/notifications_controller.dart';
import 'package:hopetsit/controllers/sitter_chat_controller.dart';
import 'package:hopetsit/utils/map_ui_state.dart';
import 'package:hopetsit/services/app_update_service.dart';
import 'package:hopetsit/services/meta_events_service.dart';
// v565 — pop-up promo discret (docs/v565_contracts.md §9), monté une fois ici.
import 'package:hopetsit/widgets/promo_code_sheet.dart';
import 'package:hopetsit/utils/ios_store_rules606.dart';
// v570 — rendu de la barre (handoff hi-fi « PawMap Tab Bar » variante 12d).
import 'package:hopetsit/widgets/paw_tab_bar.dart';
// 631 (PAM-C) — « L'app s'ouvre sur » (Profil › Préférences › Ouverture).
import 'package:hopetsit/services/open_on_prefs_3110.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/services/perf657.dart';
// 661 (suivi prestataire) — propositions de prix en attente comptées dans le
// badge Réservations (donc dans l'ouverture « Automatique »).
import 'package:hopetsit/utils/suivi661.dart';

/// v462 — NOUVEAU MENU (maquette Claude Design) appliqué AU VRAI wrapper de
/// navigation (celui réellement monté). Barre flottante blanche arrondie +
/// icônes duotone SVG + bouton central « Paw Map » en pilule orange surélevée.
///
/// ⚠️ Le widget `CustomNavigationBar` (lib/widgets/custom_navigation_bar.dart)
/// n'est PAS utilisé par l'app (code mort, supprimé du build par tree-shaking) :
/// c'est CE wrapper-ci qui dessine la barre du bas. Toute modif visuelle du
/// menu doit se faire ICI.
///
/// Logique 100% préservée : IndexedStack des écrans, onTap (setState +
/// refresh notif onglet Accueil + reload conversations onglet Chat + resync
/// badge chat serveur), badge non-lus Chat (rouge, unreadChat) + badge
/// « action requise » Réservations (vert, pendingActionCount role-aware).
/// v570 — le dessin de la barre vit dans `paw_tab_bar.dart` (variante 12d du
/// handoff). Les COULEURS PAR RÔLE sont dans `kPawTabBarPalettes` : c'est le
/// seul endroit à changer pour retoucher owner / sitter / walker.

class StackedNavigationWrapper extends StatefulWidget {
  final List<Widget> screens;

  const StackedNavigationWrapper({super.key, required this.screens});

  @override
  State<StackedNavigationWrapper> createState() =>
      _StackedNavigationWrapperState();
}

class _StackedNavigationWrapperState extends State<StackedNavigationWrapper>
    with WidgetsBindingObserver {
  /// Nombre de wrappers de navigation actuellement montés (voir initState).
  static int _mountedWrappers = 0;

  /// 631 (PAM-C) — la page d'ouverture ne s'applique qu'UNE fois par
  /// lancement à froid (un changement de rôle remonte un menu : pas un
  /// lancement), puis au retour depuis l'arrière-plan après plus de 30 min.
  static bool _openOnAppliedAtLaunch = false;

  /// 631 (PAM-C) — applique « L'app s'ouvre sur » si rien de plus prioritaire
  /// n'est en cours (lien, notification, écran poussé, carte demandée).
  void _applyOpenOn3110({bool secondLook = false}) {
    if (!mounted) return;
    OpenOnPrefs3110.load();
    bool deepLinkPending = DeepLinkService.instance.hasPendingLink3110;
    try {
      deepLinkPending =
          deepLinkPending ||
          (GetStorage().read('pending_deep_route') ?? '').toString().isNotEmpty;
    } catch (_) {
      /* stockage indisponible : on ne bloque pas */
    }
    final explicitAt = pawMapExplicitOpenAt;
    final bool mapRequested =
        pawMapOpenOnMount ||
        requestedTab.value >= 0 ||
        (explicitAt != null &&
            DateTime.now().difference(explicitAt) <
                const Duration(seconds: 10));
    final bool routeOnTop = !(ModalRoute.of(context)?.isCurrent ?? true);
    final int? target = openOnDecide3110(
      choice: OpenOnPrefs3110.openOn.value,
      lastTab: OpenOnPrefs3110.lastTab(),
      deepLinkPending: deepLinkPending,
      routeOnTop: routeOnTop,
      mapRequested: mapRequested,
      currentTab: _currentIndex,
      tabCount: widget.screens.length,
      role: _role661(),
      todoCount: _todo661(),
    );
    if (target != null) {
      pawMap603Log('OPEN_ON_3110 → onglet $target');
      _autoTab661 = target;
      _onTap(target);
    }
    // 661 — « Automatique » : les réservations arrivent parfois après ce 1er
    // passage. UN seul second regard, 2,5 s plus tard, et seulement si la
    // personne n'a pas bougé entre-temps : une action en attente → Réservations.
    if (!secondLook &&
        OpenOnPrefs3110.openOn.value == OpenOnChoice3110.auto &&
        _todo661() == 0) {
      final int at = _currentIndex;
      Future.delayed(const Duration(milliseconds: 2500), () {
        if (!mounted || _currentIndex != at || _todo661() == 0) return;
        _applyOpenOn3110(secondLook: true);
      });
    }
  }

  // ignore: unused_field
  int? _autoTab661;

  String _role661() {
    try {
      return Get.isRegistered<AuthController>()
          ? (Get.find<AuthController>().userRole.value ?? 'owner').toLowerCase()
          : 'owner';
    } catch (_) {
      return 'owner';
    }
  }

  int _todo661() {
    try {
      return _bookingsBadgeCount();
    } catch (_) {
      return 0;
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused) {
      OpenOnPrefs3110.markPaused();
    } else if (state == AppLifecycleState.resumed) {
      final pausedAt = OpenOnPrefs3110.pausedAt();
      OpenOnPrefs3110.clearPaused();
      if (openOnResumeCounts3110(pausedAt, DateTime.now())) {
        // Un lien ou une notification qui a réveillé l'app arrive dans la
        // foulée : on lui laisse le temps de pousser son écran.
        Future.delayed(const Duration(milliseconds: 700), _applyOpenOn3110);
      }
    }
  }

  int _currentIndex = 0;
  // v597 — Daniel (27/09) : « mini-lag au démarrage ». La PawMap (vue Google
  // + couches) se construisait AU MÊME MOMENT que l'accueil. Elle est montée
  // 1,2 s après la première image (l'accueil s'affiche d'abord), ou tout de
  // suite si on touche l'onglet avant. Ensuite, elle reste dessinée (v596).
  bool _pawMapMounted = false;
  Worker? _tabRequestWorker;

  /// v603 — délai de montage de la PawMap après la 1re image de l'accueil
  /// (mesuré au 603 : voir PAM_rapport). Réglable pour les mesures A/B
  /// seulement (`--dart-define=HPS_MOUNT_MS=…`), jamais dans les stores.
  static const int kPawMapMountMs = int.fromEnvironment(
    'HPS_MOUNT_MS',
    defaultValue: 300,
  );

  /// v603 — mesures seulement : ouvre l'onglet PawMap tout seul N ms après
  /// la 1re image de l'accueil (-1 = jamais, valeur des stores).
  static final int _kAutoTabMs = pawMap603Int(
    'HPS_AUTOTAB_MS',
    const int.fromEnvironment('HPS_AUTOTAB_MS', defaultValue: -1),
  );
  static final int _mountMs = pawMap603Int('HPS_MOUNT_MS', kPawMapMountMs);

  void _mountPawMap() {
    if (mounted && !_pawMapMounted) {
      pawMap603Log('PawMap MONTÉE (délai $_mountMs ms)');
      setState(() => _pawMapMounted = true);
    }
  }

  // v603 — mesures seulement : images de l'accueil trop longues (jank).
  int _probeFrames = 0;
  int _probeJankMs = 0;
  int _probeWorstMs = 0;
  final List<String> _probeSlow = <String>[];
  int? _probeT0;
  void _onProbeTimings(List<FrameTiming> list) {
    for (final t in list) {
      final ms = t.totalSpan.inMicroseconds / 1000.0;
      final at = t.timestampInMicroseconds(FramePhase.vsyncStart) ~/ 1000;
      _probeT0 ??= at;
      _probeFrames++;
      if (ms > 16.7) _probeJankMs += (ms - 16.7).round();
      if (ms > _probeWorstMs) _probeWorstMs = ms.round();
      if (ms > 33) _probeSlow.add('+${at - _probeT0!}:${ms.round()}');
    }
  }

  @override
  void initState() {
    super.initState();
    // 657 — le menu se monte (lancement, connexion, changement de rôle) :
    // début de la rafale du démarrage (lectures identiques non refaites).
    Perf657.ensureWatching();
    Perf657.markStartup();
    WidgetsBinding.instance.addObserver(this); // 631 (PAM-C)
    // 662 — changement de profil sans redémarrage : le thème Material reprend
    // la teinte du nouveau profil (après la 1re image, jamais pendant un build).
    WidgetsBinding.instance.addPostFrameCallback((_) => AppTheme662.syncWithRole());
    // 661 (ZOE, phase 2) — juste après une CONNEXION (déconnexion puis
    // reconnexion dans le même lancement), la règle d'ouverture s'applique
    // aussi : avant, ce drapeau statique déjà levé au 1er lancement faisait
    // arriver sur l'accueil même quand une action attendait. Un changement de
    // profil, lui, ne compte toujours pas comme une ouverture.
    final bool afterLogin661 = OpenOnPrefs3110.takeAfterLogin661();
    if (!_openOnAppliedAtLaunch || afterLogin661) {
      _openOnAppliedAtLaunch = true;
      // 631 (PAM-C) — lancement à froid : après la 1re image de l'accueil, et
      // après le rejeu des liens en attente (splash → flushPending).
      WidgetsBinding.instance.addPostFrameCallback((_) {
        Future.delayed(const Duration(milliseconds: 450), _applyOpenOn3110);
      });
    }
    // 661 — candidatures du prestataire : réserve vidée (autre compte ou
    // autre profil), relue tout de suite, puis à chaque notification de
    // candidature / prix et après chaque réponse à un prix.
    // Écrit APRÈS l'image (piège 607 : écrire un Rx pendant le montage du
    // nouveau menu marque les Obx de l'ancien → écran rouge).
    ProviderApps661.ensureWorkers(_role661);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ProviderApps661.reset();
      // ignore: discarded_futures
      ProviderApps661.refresh(_role661());
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      // 606 (refus Apple 2.1) — arrivée sur l'accueil (connexion, inscription,
      // relance) : fenêtre de suivi publicitaire d'Apple, juste après la
      // question « notifications ». No-op hors iOS ou si Apple a sa réponse.
      // ignore: discarded_futures
      MetaEventsService.instance.requestTrackingAfterEntry();
      pawMap603Log(
        'ACCUEIL 1re image (auto-onglet $_kAutoTabMs ms, '
        'montage $_mountMs ms, sans photo dessus $pawMap603NoCover)',
      );
      if (kPawMap603Probe) {
        SchedulerBinding.instance.addTimingsCallback(_onProbeTimings);
        Future.delayed(const Duration(milliseconds: 2500), () {
          SchedulerBinding.instance.removeTimingsCallback(_onProbeTimings);
          pawMap603Log(
            'JANK 2,5 s : $_probeFrames images, '
            'retard cumulé $_probeJankMs ms, pire $_probeWorstMs ms ; '
            'lentes (début:durée ms) ${_probeSlow.join(' ')}',
          );
        });
      }
      if (_kAutoTabMs >= 0) {
        Future.delayed(Duration(milliseconds: _kAutoTabMs), () {
          pawMap603Log('TAB_OPEN (auto)');
          if (mounted) _onTap(kPawMapTabIndex);
        });
      }
      _refreshNotificationBadge();
      // v561 — mise à jour de l'app (Play In-App Updates / feuille App Store),
      // vérifiée une fois par lancement, après que le menu est affiché.
      Future.delayed(const Duration(seconds: 3), AppUpdateService.checkOnce);
      // v603 — Daniel (29/09, 602) : « toujours la mini attente de la
      // map ». Montée plus tôt (1,2 s au 597) pour que la vue Google ait
      // peint avant qu'on touche l'onglet ; le coût pour l'accueil a été
      // mesuré (PAM_rapport, section 603).
      if (_mountMs <= 0) {
        _mountPawMap();
      } else {
        Future.delayed(Duration(milliseconds: _mountMs), _mountPawMap);
      }
    });
    // v559 — un autre écran demande un onglet (ex. PawMap avec itinéraire).
    // v571 — compteur et non simple booléen : au changement de rôle le
    // NOUVEAU wrapper se monte AVANT que l'ancien soit démonté ; l'ancien
    // remettait alors le drapeau à false et le bandeau « Tout est à jour »
    // retombait sur l'historique des réservations au lieu d'ouvrir la PawMap.
    _mountedWrappers++;
    // 607 (PAM, mesuré au simulateur) — au changement de rôle par « Mes
    // profils », ce menu se monte PENDANT un build alors que l'ancien menu
    // est encore là : écrire ces Rx tout de suite marquait les Obx de
    // l'ancien menu → écran rouge « setState() or markNeedsBuild() called
    // during build » (BottomNavWrapper / SitterNavWrapper). En plein build,
    // on écrit juste après l'image.
    void publish() {
      navWrapperMounted.value = _mountedWrappers > 0;
      if (mounted) currentMainTab.value = _currentIndex;
    }

    if (SchedulerBinding.instance.schedulerPhase ==
        SchedulerPhase.persistentCallbacks) {
      WidgetsBinding.instance.addPostFrameCallback((_) => publish());
    } else {
      publish();
    }
    _tabRequestWorker = ever<int>(requestedTab, (i) {
      if (i < 0 || !mounted) return;
      requestedTab.value = -1;
      if (i < widget.screens.length) _onTap(i);
    });
    // v604 — une demande de carte arrivée AVANT le menu (lien, notification
    // au démarrage à froid) : l'onglet PawMap s'ouvre dès le montage.
    if (pawMapOpenOnMount || requestedTab.value == kPawMapTabIndex) {
      pawMapOpenOnMount = false;
      requestedTab.value = -1;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _onTap(kPawMapTabIndex);
      });
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this); // 631 (PAM-C)
    _tabRequestWorker?.dispose();
    _mountedWrappers = (_mountedWrappers - 1).clamp(0, 99);
    navWrapperMounted.value = _mountedWrappers > 0;
    super.dispose();
  }

  void _refreshNotificationBadge() {
    if (!Get.isRegistered<NotificationsController>()) return;
    Get.find<NotificationsController>().refreshUnreadCount();
  }

  /// Nombre de réservations en attente d'action (owner : à confirmer ;
  /// prestataire : à démarrer/terminer). Role-aware.
  int _bookingsBadgeCount() {
    final role = Get.isRegistered<AuthController>()
        ? (Get.find<AuthController>().userRole.value ?? 'owner').toLowerCase()
        : 'owner';
    try {
      // 08/12 (lot A) — badge = dossiers « À faire » du rôle actif.
      // 661 — + les propositions de prix qui attendent la réponse du
      // prestataire (avant : « Rien à faire » alors qu'un prix attendait).
      if (role == 'sitter') {
        return providerTodoCount661(
          Get.isRegistered<SitterBookingsController>()
              ? Get.find<SitterBookingsController>().bookings.toList()
              : const [],
          ProviderApps661.appsFor(role),
        );
      }
      if (role == 'walker') {
        return providerTodoCount661(
          Get.isRegistered<WalkerBookingsController>()
              ? Get.find<WalkerBookingsController>().bookings.toList()
              : const [],
          ProviderApps661.appsFor(role),
        );
      }
      if (Get.isRegistered<BookingsController>()) {
        // 664 — même nombre que l'onglet « Demandes » : candidats à choisir compris.
        return hubOwnerActionCount664(
          Get.find<BookingsController>().bookings,
          Get.isRegistered<ApplicationsController>()
              ? Get.find<ApplicationsController>().applications
              : const [],
        );
      }
    } catch (e, st) {
      AppLog655.warn(
        'LOAD_FAILED',
        screen: 'stacked_navigation_wrapper',
        error: e,
        stack: st,
      );
      /* defensive */
    }
    return 0;
  }

  void _reloadBookings656() {
    // 657 — toujours relu à l'arrivée sur l'onglet, mais pas plus d'une fois
    // toutes les 20 s si rien n'a changé (ni écriture, ni événement temps
    // réel, ni notification), et jamais en double avec la minuterie : la
    // garde est dans le contrôleur. PERF657=off : relu à chaque fois (656).
    const gap = Perf657.bookingsTabGap;
    try {
      if (Get.isRegistered<BookingsController>()) {
        Get.find<BookingsController>().loadBookings(silent: true, minGap: gap);
      }
      if (Get.isRegistered<SitterBookingsController>()) {
        Get.find<SitterBookingsController>().loadBookings(
          silent: true,
          minGap: gap,
        );
      }
      if (Get.isRegistered<WalkerBookingsController>()) {
        Get.find<WalkerBookingsController>().loadBookings(
          silent: true,
          minGap: gap,
        );
      }
      // 661 — les propositions de prix du prestataire, même cadence.
      // ignore: discarded_futures
      ProviderApps661.refresh(_role661(), minGap: gap);
    } catch (_) {
      /* rafraîchissement de confort : jamais bloquant */
    }
  }

  void _onTap(int index) {
    // 631 (PAM-C) — « Dernière page visitée » (Accueil, Chat, PawMap,
    // Réservations ; le Profil n'est pas mémorisé).
    OpenOnPrefs3110.rememberTab(index);
    // v599 — un seul ami en balade : l'onglet PawMap ouvre la carte SUR lui
    // (vol doux, fiche courte, suivi), uniquement en arrivant d'un autre
    // onglet ; sinon l'onglet se comporte comme d'habitude.
    // v604 — sauf si un autre écran vient de demander la carte sur un point
    // précis (chat, lien, ami) : sa demande passe avant.
    final explicitAt = pawMapExplicitOpenAt;
    final explicitNow =
        explicitAt != null &&
        DateTime.now().difference(explicitAt) < const Duration(seconds: 3);
    if (index == kPawMapTabIndex && Get.isRegistered<LiveMapService>()) {
      final live = Get.find<LiveMapService>();
      final one = live.singleLiveFriend;
      // 610 (Daniel, 04/10) — patte au contour VERT : un seul ami en direct
      // → la carte file sur lui ; plusieurs (ou l'unique a été lâché, ou je
      // suis déjà sur la carte) → feuille « En direct maintenant ».
      final action = pawTabLiveAction610(
        liveCount: live.liveFriendsCount.value,
        myLiveLost: live.myLiveIsLost,
        onPawMapTab: _currentIndex == kPawMapTabIndex,
        explicitNow: explicitNow,
        // v604/v605 — lâché volontairement : jamais suivi d'office.
        singleDeclined: one != null && live.isFollowDeclined(one),
      );
      if (action == PawTabLiveAction610.showList) {
        pawMapLiveListRequest610.value++;
      }
      if (action == PawTabLiveAction610.focusOne &&
          one != null &&
          one.userId.isNotEmpty) {
        pawMapPendingFriend.value = PawMapFriendFocus(
          userId: one.userId,
          role: one.role.isEmpty ? 'owner' : one.role,
          name: one.name,
          avatar: one.avatar,
          lat: one.latitude,
          lng: one.longitude,
          live: true,
          personIds: one.personIds,
        );
      }
    }
    if (index == kPawMapTabIndex) pawMap603Log('onglet PawMap touché');
    setState(() {
      _currentIndex = index;
      if (index == kPawMapTabIndex) _pawMapMounted = true;
    });
    currentMainTab.value = index;
    if (index == 0) _refreshNotificationBadge();
    // 656 (PAM, vu au simulateur) — onglet Réservations (index 3, les 3
    // rôles) : la liste ne se rechargeait qu'à la création du contrôleur,
    // toutes les 30 s ou sur un événement temps réel ; une réservation « à
    // payer » toute neuve pouvait donc manquer pendant ~30 s. On relit en
    // silence à chaque arrivée sur l'onglet (même appel que la minuterie).
    if (index == 3) _reloadBookings656();
    // v574 — onglet Profil : « Mes profils » reflète les rôles activés sur
    // n'importe quel appareil (Android, iOS, web).
    if (index == 4 && Get.isRegistered<AuthController>()) {
      Get.find<AuthController>().refreshAvailableRoles();
    }
    if (index == 1) {
      if (Get.isRegistered<ChatController>()) {
        Get.find<ChatController>().reloadConversations();
      }
      if (Get.isRegistered<SitterChatController>()) {
        Get.find<SitterChatController>().reloadConversations();
      }
      // v448 — resync sur le VRAI total serveur (ne pas forcer 0 localement).
      if (Get.isRegistered<NotificationsController>()) {
        Get.find<NotificationsController>().syncChatBadgeFromServer();
      }
    }
  }

  /// Rôle courant → jeu de couleurs de la barre.
  PawNavRole _navRole() {
    final role = Get.isRegistered<AuthController>()
        ? (Get.find<AuthController>().userRole.value ?? 'owner').toLowerCase()
        : 'owner';
    if (role == 'sitter') return PawNavRole.sitter;
    if (role == 'walker') return PawNavRole.walker;
    return PawNavRole.owner;
  }

  /// 657 (raccord 11, ZOE) — un `IndexedStack` garde les animations de ses
  /// onglets cachés EN MARCHE (`Visibility.maintain`) : l'accueil continuait
  /// de redessiner (~60 images/s) sous la PawMap ou la messagerie. Un onglet
  /// caché n'anime plus rien (comme la PawMap cachée, v596) ; il reprend là
  /// où il en était dès qu'il revient. PERF657=off : comportement d'avant.
  Widget _hiddenTabTicker657(int i, Widget screen) {
    if (!Perf657.on) return screen;
    return TickerMode(enabled: i == _currentIndex, child: screen);
  }

  @override
  Widget build(BuildContext context) {
    // v465 — Daniel : « le menu doit être collé au menu Samsung ». On lit
    // l'inset PHYSIQUE (viewPadding, fiable même en navigation gestuelle) et on
    // colle le menu juste au-dessus de la barre système.
    // v585 — la même source que la PawMap : l'inset de la FENÊTRE.
    final bottomInset = windowBottomViewPadding(context);
    final role = _navRole();
    // v570 — la barre mesure `pawTabBarTotalHeight` (saillie de la patte
    // comprise, pour qu'elle reste cliquable), mais on n'annonce aux écrans
    // que la hauteur UTILE (haut de la pilule) : sinon chaque liste gagnerait
    // ~58 px de vide et les FAB remonteraient d'autant.
    final usefulInset = pawTabBarUsefulHeight(bottomInset);
    // 08/12 — essai réel (iPhone) : l'écran CLIGNOTAIT à l'ouverture du
    // clavier (feuille « Animal récupéré »). La PawMap (vue native) est
    // toujours dessinée sous les onglets (v596) et le Scaffold rétrécissait
    // son corps à CHAQUE image de l'animation du clavier : une vue native
    // redimensionnée image par image clignote sur iOS. La carte garde
    // désormais sa taille ; le clavier la recouvre simplement.
    final keyboard = MediaQuery.viewInsetsOf(context).bottom;
    // v469 — Daniel : barre système Samsung teintée par RÔLE. Le wrapper se
    // rebuild au changement d'onglet → la couleur suit le rôle courant.
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        statusBarIconBrightness: Brightness.dark,
        systemNavigationBarColor: AppColors.scaffoldLightForRole(),
        systemNavigationBarIconBrightness: Brightness.dark,
        systemNavigationBarContrastEnforced: true,
      ),
      child: Scaffold(
        extendBody: true,
        body: Stack(
          children: [
            // Le Scaffold annonce au body la hauteur TOTALE de la barre
            // (patte comprise) ; on la ramène à la hauteur utile pour les
            // écrans-onglets, qui la lisent via `appBottomInset()`.
            Builder(
              builder: (ctx) {
                final mq = MediaQuery.of(ctx);
                // Données vues par les écrans (inset utile du menu).
                final tabsMq = mq.copyWith(
                  padding: mq.padding.copyWith(
                    bottom: mq.padding.bottom > usefulInset
                        ? usefulInset
                        : mq.padding.bottom,
                  ),
                );
                return MediaQuery(
                  data: mq.copyWith(
                    padding: mq.padding.copyWith(
                      bottom: mq.padding.bottom > usefulInset
                          ? usefulInset
                          : mq.padding.bottom,
                    ),
                  ),
                  // v596 — Daniel (27/09) : « aucune attente, sur TOUS les
                  // téléphones ». Dans un IndexedStack, l'onglet caché n'est
                  // plus dessiné : à l'ouverture, Android devait redessiner la
                  // vue Google de zéro (noir ~3,5 s sur l'Oppo A40). La PawMap
                  // est maintenant TOUJOURS dessinée, sous les autres onglets
                  // (qui sont opaques) : quand on la touche, elle est déjà
                  // là. Cachée, elle ne reçoit aucun toucher ni animation.
                  child: widget.screens.length > kPawMapTabIndex
                      ? Stack(
                          children: [
                            Positioned(
                              left: 0,
                              top: 0,
                              right: 0,
                              // Onglet carte affiché : comportement inchangé
                              // (sa recherche doit rester au-dessus du clavier).
                              bottom: _currentIndex == kPawMapTabIndex
                                  ? 0
                                  : -keyboard,
                              // Même structure d'arbre dans les deux cas (la
                              // carte n'est jamais recréée) ; cachée, elle ne
                              // voit pas le clavier, donc son propre Scaffold
                              // ne la rétrécit pas non plus.
                              child: MediaQuery(
                                data: _currentIndex == kPawMapTabIndex
                                    ? tabsMq
                                    : MediaQuery.of(
                                        ctx,
                                      ).removeViewInsets(removeBottom: true),
                                child: IgnorePointer(
                                  ignoring: _currentIndex != kPawMapTabIndex,
                                  child: ExcludeSemantics(
                                    excluding: _currentIndex != kPawMapTabIndex,
                                    child: TickerMode(
                                      enabled: _currentIndex == kPawMapTabIndex,
                                      child:
                                          _pawMapMounted ||
                                              _currentIndex == kPawMapTabIndex
                                          ? widget.screens[kPawMapTabIndex]
                                          : const SizedBox.shrink(),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                            Positioned.fill(
                              child: IndexedStack(
                                index: _currentIndex,
                                children: [
                                  for (
                                    var i = 0;
                                    i < widget.screens.length;
                                    i++
                                  )
                                    i == kPawMapTabIndex
                                        ? const SizedBox.shrink()
                                        : _hiddenTabTicker657(
                                            i,
                                            widget.screens[i],
                                          ),
                                ],
                              ),
                            ),
                          ],
                        )
                      : IndexedStack(
                          index: _currentIndex,
                          children: <Widget>[
                            for (var i = 0; i < widget.screens.length; i++)
                              _hiddenTabTicker657(i, widget.screens[i]),
                          ],
                        ),
                );
              },
            ),
            // v565 — pop-up promo (une fois, jamais à la 1re ouverture). Elle
            // reste HORS de l'override : elle est centrée en bas et doit donc
            // dégager la patte entière (hauteur totale).
            // v585 — jamais par-dessus la feuille de la PawMap (elle cachait
            // son bouton principal, vu sur iPhone) : la pop-up attend un
            // autre onglet.
            // 606 — jamais sur iOS (refus Apple 3.1.1 : codes maison).
            if (_currentIndex != kPawMapTabIndex && houseCodesAllowed())
              const PromoPopup(),
          ],
        ),
        // v465 — en mode « carte agrandie » (PawMap), on MASQUE le menu pour
        // que la carte soit plein écran.
        // v604 — Daniel (30/09) : « Le menu ne doit JAMAIS disparaître !! ».
        // Plus aucune condition ne le masque (l'ancien mode « carte
        // agrandie » v465 n'existe plus depuis la fusion des cartes).
        bottomNavigationBar: Obx(() {
          // Un observable toujours lu (Obx) même sans LiveMapService.
          currentMainTab.value;
          return PawTabBar(
            currentIndex: _currentIndex,
            onTap: _onTap,
            role: role,
            // v599 — point vert : un ami / la famille / une personne
            // suivie est en balade (lu en direct, socket + relecture).
            liveFriends: Get.isRegistered<LiveMapService>()
                ? Get.find<LiveMapService>().liveFriendsCount.value
                : 0,
            // v604 — contour rouge : mon direct ne part plus.
            myLiveLost:
                Get.isRegistered<LiveMapService>() &&
                Get.find<LiveMapService>().myLiveIsLost,
            systemInset: bottomInset,
            labels: [
              'nav_home'.tr,
              'nav_chat'.tr,
              'nav_pawmap'.tr,
              'nav_bookings'.tr,
              'nav_profile'.tr,
            ],
            badges: {
              1: (_) => _chatBadge(role),
              3: (_) => _bookingsBadge(role),
            },
          );
        }),
      ),
    );
  }

  /// Badge non-lus Chat (unreadChat).
  Widget _chatBadge(PawNavRole role) {
    if (!Get.isRegistered<NotificationsController>()) {
      return const SizedBox.shrink();
    }
    return Obx(() {
      final n = Get.find<NotificationsController>().unreadChat.value;
      if (n <= 0) return const SizedBox.shrink();
      // v599 — Daniel (29/09) : non-lus en petit, en haut à droite de l'icône
      // Chat, badge ROUGE et chiffre BLANC, « 99+ » au-delà, disparaît à zéro.
      // v602 — la pastille commune (taille fixe, « 99+ », jamais grise).
      return PawCountBadge(count: n);
    });
  }

  /// Badge « action requise » Réservations (pendingActionCount).
  Widget _bookingsBadge(PawNavRole role) {
    return Obx(() {
      // v604 — un observable toujours lu (aucun contrôleur de réservations
      // encore enregistré juste après la connexion : Obx sans observable).
      currentMainTab.value;
      final n = _bookingsBadgeCount();
      if (n <= 0) return const SizedBox.shrink();
      return _pill(n > 9 ? '9+' : n.toString(), role);
    });
  }

  /// v570 — la barre est désormais COLORÉE : une pastille rouge dessus ne se
  /// lirait plus. Fond blanc, chiffre à la couleur du rôle, liseré sombre +
  /// ombre pour la détacher du dégradé.
  Widget _pill(String label, PawNavRole role) {
    final palette =
        kPawTabBarPalettes[role] ?? kPawTabBarPalettes[PawNavRole.owner]!;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
      constraints: const BoxConstraints(minWidth: 16, minHeight: 16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: palette.bottom, width: 1.2),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF1E1513).withValues(alpha: 0.25),
            blurRadius: 4,
            offset: const Offset(0, 1),
          ),
        ],
      ),
      child: Text(
        label,
        textAlign: TextAlign.center,
        style: TextStyle(
          color: palette.bottom,
          fontSize: 10,
          fontWeight: FontWeight.w800,
          height: 1.1,
        ),
      ),
    );
  }
}
