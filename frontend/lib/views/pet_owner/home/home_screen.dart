import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/services/pre_meet667.dart' show PreMeetStore667, pickHomeMeet667;
import 'package:hopetsit/views/meet667/meet_home667.dart';
import 'package:hopetsit/views/pet_owner/pet_profile/open_pet_gallery655.dart';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/review_received672.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';
import 'package:hopetsit/widgets/notif_nudge654.dart';
import 'package:hopetsit/controllers/favorites_controller.dart';
import 'package:hopetsit/controllers/home_controller.dart';
import 'package:hopetsit/controllers/my_pets_controller.dart';
import 'package:hopetsit/controllers/notifications_controller.dart';
import 'package:hopetsit/controllers/posts_controller.dart';
import 'package:hopetsit/controllers/profile_controller.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/repositories/post_repository.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/widgets/paw_tab_bar.dart'
    show pawTabBarTotalHeight;
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/utils/post_date_label.dart';
import 'package:hopetsit/views/pet_sitter/widgets/pet_post_card.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/owner_home_kit.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/owner_home3110.dart';
import 'package:hopetsit/views/shared/widgets/home_hero3110.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/owner_hero676.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/site_live676.dart';
import 'package:hopetsit/views/boost/coin_shop_screen.dart';
import 'package:hopetsit/utils/publish_draft600.dart' show profileCity600;
import 'package:hopetsit/services/supply_city600.dart' show fetchSupplyTotal600;
import 'package:hopetsit/services/home_position663.dart'; // 663 — ville du profil qui suit le téléphone
import 'package:hopetsit/views/pet_owner/home/widgets/sitter_card.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/walker_card.dart';
import 'package:hopetsit/views/pet_owner/posts/edit_post_screen.dart';
import 'package:hopetsit/views/profile/edit_pet_screen.dart';
import 'package:hopetsit/views/friends/tabs/friends_ui.dart' as friends_invite;
import 'package:hopetsit/controllers/publish_reservation_request_controller.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/utils/service_type_translator.dart';
import 'package:hopetsit/widgets/active_benefits_row.dart';
import 'package:hopetsit/views/service_provider/send_request_screen.dart';
import 'package:hopetsit/views/service_provider/service_provider_detail_screen.dart';
import 'package:hopetsit/views/service_provider/walker_detail_screen.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/views/booking/widgets/booking_ui_kit.dart';
import 'package:hopetsit/widgets/custom_confirmation_dialog.dart';
import 'package:hopetsit/widgets/home_quick_action_bar.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/views/notifications/notifications_screen.dart';
import 'package:hopetsit/services/search_zone664.dart';
import 'package:hopetsit/utils/home_radius_prefs.dart';
import 'package:hopetsit/views/shared/widgets/around_me_search_bar.dart';
import 'package:hopetsit/views/shared/widgets/city_picker_sheet.dart';
import 'package:hopetsit/views/guest/password_card650.dart';
import 'package:hopetsit/views/shared/widgets/status_bar_veil650.dart'; // 650f
import 'package:share_plus/share_plus.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';
// 661 — carte principale unique + carte « À faire ».
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/map_ui_state.dart' show openMainTab, openMainTabOr, openPawMap, openPawMapAt, kPawMapTabIndex;
import 'package:hopetsit/utils/profile_completion.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/owner_main_card661.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/owner_home662.dart';
import 'package:hopetsit/views/pet_owner/posts/my_posts_screen.dart';
import 'package:hopetsit/views/profile/widgets/contact_info_gate.dart' show showContactInfoSheet;
import 'package:hopetsit/widgets/todo_card661.dart' show Todo661, openTodoDetail661, refreshTodo661, usefulApplications676;
import 'package:hopetsit/views/shared/widgets/home0812_kit.dart' show showProfilesSheet0812;
// 663 (lot ACCUEIL) — carte « N gardiens t'ont écrit », UNE action principale + lignes compactes, mise à jour en direct.
import 'package:hopetsit/services/home_alerts663.dart';
import 'package:hopetsit/utils/home_priority663.dart';
import 'package:hopetsit/widgets/home_alerts663.dart';
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart' show hubPetLine0812;
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart' show hubStatusText0812, hubWhenLabel0812;
import 'package:hopetsit/utils/slot_display663.dart'; // 663 — créneau unique d'une promenade
import 'package:hopetsit/views/pet_owner/chat/individual_chat_screen.dart';
import 'package:hopetsit/views/pet_owner/chat/chat_screen.dart';
import 'package:hopetsit/views/pet_owner/booking/owner_bookings_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/utils/de_nom667.dart';

enum HomeMyPostsSortOrder { newestFirst, oldestFirst }

/// v426 — tri client-side de la liste de prestataires affichée (bouton
/// "Trier" du nouveau bloc recherche). Distance = plus proche d'abord ;
/// Note = meilleure note d'abord.
enum HomeProviderSortOrder { distance, rating }

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  int _selectedTabIndex = 0;

  // v571 — onglet ouvert par défaut. Un propriétaire SANS annonce arrive sur
  // « Gardiens » (il n'a rien à voir dans « Mes annonces ») ; dès qu'il a une
  // annonce, le comportement historique (onglet 0) est conservé. La bascule
  // n'a lieu QU'UNE fois, et jamais si l'utilisateur a déjà choisi un onglet
  // lui-même (ou si un lien profond / la navigation en a demandé un autre).
  bool _autoTabApplied = false;
  // v571 — le bouton « + » flottant chevauchait la carte du rayon : les deux
  // grandes cartes d'action font le même travail en haut de page, il
  // n'apparaît donc qu'une fois la page défilée.
  bool _showFab = false;
  // 650f (30/11/2026) — défilement lu par le voile de la barre d'état.
  final ValueNotifier<double> _scroll650 = ValueNotifier<double>(0);

  // 642 — petits écrans (360×640, 320×568) et gros caractères : le bouton
  // « Publier » de la carte « première annonce » reste sous le menu flottant
  // au repos. Tant qu'il n'est pas entièrement visible, le MÊME bouton est
  // épinglé juste au-dessus du menu (hauteur annoncée par le menu, jamais un
  // chiffre en dur). Dès que celui de la carte est visible, l'épinglé s'efface.
  final GlobalKey _firstCtaAnchor642 = GlobalKey();
  bool _pinPublish642 = false;
  // Lot 9 (BOB A1) — hauteur mesurée de la bande « Publier… » posée.
  final GlobalKey _band655Key = GlobalKey();
  double _band655H = 0;

  void _measureBand655() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final h = (_band655Key.currentContext?.findRenderObject() as RenderBox?)
              ?.size
              .height ??
          0;
      if ((h - _band655H).abs() > 0.5) setState(() => _band655H = h);
    });
  }

  /// Libellé de la bande selon l'onglet : « Publier pour tous les gardiens »
  /// sur Pet-sitters, « … promeneurs » sur Promeneurs, sinon « Publier une
  /// demande ».
  String get _bandLabel655 => _selectedTabIndex == 1
      ? 'lot9_publish_all_sitters'.tr
      : (_selectedTabIndex == 2
          ? 'lot9_publish_all_walkers'.tr
          : 'publish_request_title'.tr);
  bool _pinSyncScheduled642 = false;

  /// Écart entre le bouton épinglé et le haut du menu.
  static const double _kPinnedGap642 = 6;
  bool _userPickedTab = false;
  // v443 — Daniel : « le tri Plus récent en premier sur l'accueil sert à
  // rien ». Sélecteur de tri RETIRÉ ; les publications restent en ordre
  // chronologique fixe (plus ancien d'abord).
  final HomeMyPostsSortOrder _myPostsSortOrder =
      HomeMyPostsSortOrder.oldestFirst;

  // v426 — tri client-side de la liste de prestataires (bouton "Trier" du
  // bloc recherche premium). Defaut : par distance (plus proche d'abord).
  HomeProviderSortOrder _providerSortOrder = HomeProviderSortOrder.distance;

  // v435 — filtres client-side fonctionnels (Daniel : "Trier marche mais
  // Animaux gardés et Disponibilité ouvrent juste 'Bientôt'").
  //   _petTypeFilter      : 'dog' | 'cat' | 'small' | 'nac' | 'bird' | null(=tous)
  //   _availabilityFilter : 'today' | 'week' | null(=tous)
  // Le filtre s'applique sur la liste réactive du HomeController (même
  // approche assignAll que le tri). Choisir "Tous" relance la recherche
  // nearby pour restaurer l'ensemble complet.
  String? _petTypeFilter;
  String? _availabilityFilter;

  // v426 — refonte header recherche (maquettes 50/51) : la valeur du rayon
  // est portée par le HomeController (nearMeRadiusKm) ; on n'a plus besoin
  // du flag offersNearMeEnabled côté UI. Bornes du slider : 10 → 500 km.
  static const double _kMinRadiusKm = 10.0;
  static const double _kMaxRadiusKm = 500.0;

  /// Accent de l'onglet actif (bleu pet-sitters / vert promeneurs).
  static const Color _kSitterAccent = Color(0xFF2B6AFD);
  static const Color _kWalkerAccent = Color(0xFF078A3C);

  late final HomeController _homeController;
  late final ProfileController _profileController;
  late final NotificationsController _notificationsController;
  late final PostsController _postsController;
  // v444 — Favoris prestataires (cœur sur les cartes de recherche).
  late final FavoritesController _favoritesController;
  // v571 — « Ajoute ton animal » : sans animal, le propriétaire ne peut pas
  // réserver. Lecture réactive DIRECTE de la liste observable (règle GetX).
  late final MyPetsController _petsController;
  late final GetStorage _storage;
  String? _userId;

  @override
  void dispose() {
    HomePosition663.rev.removeListener(_onPlace663); // 663
    _siteLive676?.dispose(); // 676
    SiteLiveStore676.stop();
    HomeAlerts663.detach(); // 663 — alertes de l'accueil
    _scroll650.dispose(); // 650f
    super.dispose();
  }

  @override
  void initState() {
    super.initState();

    _homeController = Get.isRegistered<HomeController>()
        ? Get.find<HomeController>()
        : Get.put(HomeController(), permanent: true);

    _profileController = Get.isRegistered<ProfileController>()
        ? Get.find<ProfileController>()
        : Get.put(ProfileController());

    _notificationsController = Get.isRegistered<NotificationsController>()
        ? Get.find<NotificationsController>()
        : Get.put(NotificationsController(), permanent: true);

    _postsController = Get.put(PostsController());

    // v444 — Favoris : permanent (partagé entre onglets), chargé une fois.
    _favoritesController = Get.isRegistered<FavoritesController>()
        ? Get.find<FavoritesController>()
        : Get.put(FavoritesController(), permanent: true);
    _favoritesController.ensureLoaded();

    // v571 — animaux du propriétaire (chargés par onInit du contrôleur).
    _petsController = Get.isRegistered<MyPetsController>()
        ? Get.find<MyPetsController>()
        : Get.put(MyPetsController());

    // 661 — la carte principale lit réservations et candidatures dès la 1re
    // image (Obx) : les mêmes contrôleurs que la bande d'action et que
    // Réservations, enregistrés ici s'ils ne le sont pas encore (leur onInit
    // fait le chargement habituel, aucun nouvel appel).
    if (!Get.isRegistered<BookingsController>()) Get.put(BookingsController());
    if (!Get.isRegistered<ApplicationsController>()) Get.put(ApplicationsController());

    _storage = Get.find<GetStorage>();

    final userProfile =
        _storage.read(StorageKeys.userProfile) as Map<String, dynamic>?;
    _userId = userProfile?['id'] as String?;

    // PAM-B 3110 — ligne « N gardiens … à <ville> » du hero (même source que
    // l'ancien bandeau neo600 : /supply/city sur la ville du profil).
    WidgetsBinding.instance.addPostFrameCallback((_) => _loadSupply3110());
    HomePosition663.rev.addListener(_onPlace663); // 663
    // 663 (lot ACCUEIL) — alertes de l'accueil rechargées en direct (notification reçue app ouverte, prise
    // temps réel, retour au premier plan, 60 s au plus quand l'accueil est affiché).
    HomeAlerts663.attach('owner');
    // 655 (audit ZOE P1 n°5) — portée de mes demandes (`reach0512`).
    WidgetsBinding.instance.addPostFrameCallback((_) => loadOwnerReach655());
    _siteLive676 = ever(ownerReach655, (_) => SiteLiveStore676.check());
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      try {
        await _postsController.refreshPosts();
      } finally {
        // Même si le chargement échoue, on ne laisse pas le nouveau
        // propriétaire bloqué sur un onglet « Mes annonces » vide.
        _maybeOpenSittersTabOnce();
      }
    });
  }

  /// 676 (point 14) — à chaque relecture de mes demandes (ouverture, retour dans l'app, tirer) : une demande du
  /// site vient-elle de passer en ligne ?
  Worker? _siteLive676;

  // PAM-B 3110 — hero propriétaire (maquette « Accueil Owner v3 »).
  int? _supplyTotal3110;
  String _city3110 = '';

  /// 663 (PAM, essai de Daniel du 12/12 : « j'étais à Pego il me met Murcia ») — la position de profil
  /// vient de suivre le téléphone (services/home_position663.dart) : « Près de chez toi » relit la ville
  /// du profil et recompte, sans attendre une reconnexion.
  void _onPlace663() {
    if (!mounted || profileCity600() == _city3110) return;
    setState(() => _supplyTotal3110 = null);
    _loadSupply3110();
  }

  void _loadSupply3110() {
    _city3110 = profileCity600();
    if (_city3110.isEmpty) return;
    fetchSupplyTotal600(_city3110).then((int? n) {
      if (mounted && n != _supplyTotal3110) {
        setState(() => _supplyTotal3110 = n);
      }
    });
  }

  /// Hero : en-tête (avatar, nom, rôle, fusée, cloche) + champ de demande +
  /// ligne « disponibles ». Mêmes actions qu'avant : fusée → boutique, cloche →
  /// notifications, champ → « Publier ma demande ». À appeler DANS l'Obx.
  Widget _buildHero3110(BuildContext context) {
    final String name = _profileController.userName.value.isNotEmpty
        ? _profileController.userName.value
        : 'home_default_user_name'.tr;
    // 661 (point 4 d) — ni champ « Écris ta demande » ni ligne « N prévenus » :
    // la carte principale, juste dessous, le dit déjà.
    // 676 (maquette du 21/12) — « Bonjour Camille ! », rôle et ville, le chiot.
    return OwnerHero676(
      name: name,
      city: _city3110.isNotEmpty ? _city3110 : (_profileController.profile.value?.city ?? ''),
      avatarUrl: _profileController.profileImageUrl.value,
      unreadCount: _notificationsController.unreadCount.value,
      onRocket: () => Get.to(() => const CoinShopScreen()),
      onBell: () {
        Get.to(() => const NotificationsScreen())?.then((_) {
          _notificationsController.refreshUnreadCount();
        });
      },
      // 661 (§1 du prompt) — « Propriétaire ⌄ » ouvre « Mes profils ».
      onRoleTap: () => showProfilesSheet0812(context),
    );
  }

  // ==========================================================================
  // 661 (Daniel, 09/12 — point 4, règles b, d, e) — UNE carte principale.
  // ==========================================================================
  OwnerMain661 _mainKind661 = OwnerMain661.publish;

  void _onSetup661(ProfileFixItem step) async {
    if (step.target == ProfileFixTarget.pets) {
      await Get.to(() => const EditPetScreen());
      await _petsController.refreshPets();
      return;
    }
    await showContactInfoSheet(context,
        role: 'owner', profile: _profileController.profile.value);
    if (mounted) setState(() {}); // la ville vient d'être relue
  }

  void _openMyRequest661() {
    Get.to(() => const MyPostsScreen())?.then((_) {
      if (!mounted) return;
      _postsController.refreshPosts();
      loadOwnerReach655();
    });
  }

  void _openPawMap661() {
    // 664 — une ville choisie ici : la carte s'ouvre sur la MÊME zone et le même rayon que la liste.
    final double? lat = _homeController.searchLat.value;
    final double? lng = _homeController.searchLng.value;
    if (validPoint664(lat, lng)) {
      openPawMapAt(lat!, lng!, zoom: zoomForRadius664(_homeController.nearMeRadiusKm.value));
      return;
    }
    if (!openMainTab(kPawMapTabIndex)) openPawMap();
  }

  /// 662 — « Garde · jeu. 25 déc. » : service et jour de ma demande en
  /// ligne (la plus récente connue du résumé serveur), vide si inconnue.
  String _requestLine662(String? latestPostId) {
    if (_userId == null) return '';
    PostModel? found;
    for (final PostModel p in <PostModel>[
      ..._postsController.postsWithoutMedia,
      ..._postsController.posts,
    ]) {
      if (p.owner.id != _userId) continue;
      if (latestPostId != null && p.id == latestPostId) {
        found = p;
        break;
      }
      if (found == null || p.createdAt.isAfter(found.createdAt)) found = p;
    }
    if (found == null) return '';
    // 663 (D2 du contrôle de ZOE) — une promenade à heure précise dit son créneau, écrit comme partout
    // (« Promenade · Aujourd'hui · 19 h 45–20 h 45 »), plus le seul jour en chiffres (« Promenade · 12/12/2026 ») :
    // voir [_postDateRangeLabel].
    return <String>[
      _serviceTypesDisplay(found.serviceTypes),
      _postDateRangeLabel(found) ?? '',
    ].where((String x) => x.trim().isNotEmpty).join(' · ');
  }

  /// 662 — visages « Près de chez toi » : gardiens et promeneurs DÉJÀ
  /// chargés par l'accueil (aucun nouvel appel), en alternance. À lire dans
  /// l'Obx.
  List<NearbyFace662> _nearbyFaces662() {
    final sitters = _homeController.sitters.toList();
    final walkers = _homeController.walkers.toList();
    final List<NearbyFace662> out = <NearbyFace662>[];
    final Set<String> seen = <String>{};
    for (int i = 0; out.length < 4 && (i < sitters.length || i < walkers.length); i++) {
      if (i < sitters.length && seen.add(sitters[i].id)) {
        out.add(NearbyFace662(
            id: sitters[i].id, name: sitters[i].name, avatarUrl: sitters[i].avatar.url, walker: false));
      }
      if (out.length < 4 && i < walkers.length && seen.add(walkers[i].id)) {
        out.add(NearbyFace662(
            id: walkers[i].id, name: walkers[i].name, avatarUrl: walkers[i].avatar.url, walker: true));
      }
    }
    return out;
  }

  void _openFace662(NearbyFace662 f) {
    if (f.walker) {
      Get.to(() => WalkerDetailScreen(walkerId: f.id));
    } else {
      Get.to(() => ServiceProviderDetailScreen(sitterId: f.id, status: 'status_available'.tr));
    }
  }

  /// 662 (Daniel 11/12 : « la page accueil owner est à repenser ») — le haut
  /// de l'accueil, dans cet ordre, chaque bloc seulement s'il a du sens :
  ///   1. ce qui ATTEND le propriétaire (candidat, payer, code, retour…) —
  ///      ou, compte incomplet, « Terminer mon profil » ;
  ///   2. TOUJOURS : « De quoi as-tu besoin ? » (Faire garder / promener) ;
  ///   3. sa demande en ligne (« Ta demande ») ;
  ///   4. sa réservation à venir ou en cours (suivi).
  /// Une réservation terminée, annulée, refusée ou expirée n'y figure JAMAIS
  /// (« Laisser un avis » et le reçu sont dans Réservations).
  /// À appeler DANS l'Obx de [build] : tous les observables sont lus ici,
  /// directement (règle d'or GetX).
  ///
  /// 667 — mêmes blocs, mêmes conditions ; ils sont rendus SÉPARÉMENT pour
  /// suivre l'ordre des maquettes : ce qui attend, « De quoi as-tu besoin ? »,
  /// « Près de chez toi », puis « Ta demande » (demande en ligne et suivi).
  ({Widget? top, Widget? live, Widget needs, List<Widget> requests}) _buildMain661(BuildContext context) {
    final List<BookingModel> bookings = Get.isRegistered<BookingsController>()
        ? Get.find<BookingsController>().bookings.toList()
        : const <BookingModel>[];
    final List<ApplicationModel> apps = Get.isRegistered<ApplicationsController>()
        // 676 (ZOE) — jamais « N candidats t'attendent » pour une garde déjà finie.
        ? usefulApplications676(Get.find<ApplicationsController>().applications.toList())
        : const <ApplicationModel>[];
    final bool petsLoading = _petsController.isLoading.value;
    final bool petsFailed = _petsController.errorMessage.value.isNotEmpty;
    final int petsCount = _petsController.pets.length;
    final profile = _profileController.profile.value;
    final String storedCity = profileCity600();
    final String city = storedCity.isNotEmpty ? storedCity : (profile?.city ?? '').trim();
    final bool reachLoaded = ownerReachLoaded655.value;
    final summary = ownerReachSummary655.value;
    final Map<String, OwnerReach655> reach = Map<String, OwnerReach655>.of(ownerReach655);

    // 663 (lot ACCUEIL) — tout ce qui attend le propriétaire, dans l'ordre (utils/home_priority663.dart) :
    // le premier est LA carte principale (une seule action), les autres des lignes compactes dessous.
    final List<OwnerWaitItem663> waits663 = ownerWaits663(
      bookings: bookings,
      applications: apps,
      unread: HomeAlerts663.unread.toList(),
    );
    final OwnerWaitItem663? main663 = waits663.isEmpty ? null : waits663.first;
    final Todo661? todo = main663 == null
        ? null
        : (main663.isBooking
            ? Todo661.booking(main663.booking!, main663.state!)
            : (main663.isCandidates ? Todo661.candidates(main663.target!, main663.candidates) : null));
    final bool mainIsMessages663 = main663?.kind == OwnerWait663.messages;
    final ProfileFixItem? step = ownerSetupStep661(
      cityKnown: storedCity.isNotEmpty || profile != null,
      city: city,
      // Jamais de faux « Terminer mon profil » pendant le chargement ni
      // après une erreur (le contrôleur charge dès sa création : onInit).
      petsKnown: !petsLoading && !petsFailed,
      petsCount: petsCount,
    );
    // 662 — à venir / en cours / réponse attendue SEULEMENT (jamais terminée).
    // 667 (BOB, point 1) — jamais le dossier qui attend déjà une action (carte
    // « À faire » ou ligne « Aussi en attente ») : une seule carte par geste.
    final BookingModel? follow = ownerFollowExcept667(bookings, <String>{
      for (final OwnerWaitItem663 w in waits663)
        if (w.booking != null) w.booking!.id,
    });
    // 661 (ZOE, phase 4) — le résumé du serveur fait foi pour « en ligne ».
    // 676 (ZOE) — toutes mes demandes lues sont finies ou fermées : plus « en ligne », même si le compteur du serveur retarde.
    final bool openRequest = !allRequestsOver676(reach, loaded: reachLoaded) && ownerHasOpenRequest661(
      summaryRequests: summary?.requests,
      anyReachOpen: reach.values.any((r) => r.open),
      myPostsCount: _myPostsCount(),
    );
    final OwnerMain661 kind = ownerMainPick661(
      hasTodo: main663 != null,
      needsSetup: step != null,
      hasFollow: follow != null,
      hasOpenRequest: openRequest,
    );
    _mainKind661 = kind;
    final String reachLine =
        heroReachLine655(reach, loaded: reachLoaded, summary: summary) ?? '';
    // 663 — la demande dont les candidats attendent est déjà dite (carte ou ligne compacte).
    final bool todoIsCandidates = waits663.any((OwnerWaitItem663 w) => w.isCandidates);

    final MediaQueryData mq676 = MediaQuery.of(context);
    final bool tight676 = ownerTight676(size: mq676.size, textScale: mq676.textScaler.scale(100) / 100);
    // 676 (point 14) — la demande du site vient de passer en ligne : dit une fois,
    // jamais quand une réservation attend (payer, code, confirmer…).
    final SiteLive676? live676 = SiteLiveStore676.live.value;
    final bool showLive676 =
        live676 != null && step == null && !waits663.any((OwnerWaitItem663 w) => w.isBooking);

    OwnerMainCard661 card(OwnerMain661 k) => OwnerMainCard661(
          key: ValueKey<String>('home661_main_${k.name}'),
          kind: k,
          todo: todo,
          setupStep: step,
          follow: follow,
          tight: tight676,
          reachLine: reachLine,
          requestLine: k == OwnerMain661.openRequest
              ? _requestLine662(summary?.latestPostId)
              : '',
          onPublish: () => _openPublishRequest(),
          onOpenRequest: _openMyRequest661,
          onSetup: _onSetup661,
        );

    // 663 — la carte principale : « N gardiens t'ont écrit » quand lire les messages est la première chose
    // à faire, sinon la carte « À faire » de la 661 (payer, code, candidats…).
    final Widget? mainCard663 = mainIsMessages663
        ? KeyedSubtree(
            key: const ValueKey<String>('home663_main_messages'),
            child: MessagesCard663(
              writers: main663!.unread,
              accent: AppColors.ownerAccent,
              onOpen: () => _openUnread663(main663.unread),
            ),
          )
        : (todo != null ? card(OwnerMain661.todo) : null);
    // 1. ce qui attend (ou le profil à terminer).
    final Widget? top = mainCard663 != null
        ? Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              mainCard663,
              // 663 — « Aussi en attente » : les autres choses à faire, une ligne chacune.
              if (waits663.length > 1) ...<Widget>[
                const SizedBox(height: D667.beforeTitle),
                MoreLines663(
                  lines: _moreLines663(context, waits663.sublist(1)),
                  accent: AppColors.ownerAccent,
                  onSeeAll: () => openMainTabOr(3, () => const OwnerBookingsScreen()),
                ),
              ],
            ],
          )
        : (step != null ? card(OwnerMain661.setup) : null);
    return (
      top: top,
      live: !showLive676
          ? null
          : SiteLiveCard676(
              key: ValueKey<String>('site_live676_${live676.postId}'),
              live: live676,
              onOpen: () {
                SiteLiveStore676.close();
                _openMyRequest661();
              },
              onClose: SiteLiveStore676.close,
            ),
      // 2. toujours : « De quoi as-tu besoin ? ».
      needs: KeyedSubtree(
        key: ValueKey<String>(
            kind == OwnerMain661.publish ? 'home661_main_publish' : 'home662_needs'),
        child: OwnerNeeds662(
          anchorKey: kind == OwnerMain661.publish ? _firstCtaAnchor642 : null,
          fit: kind == OwnerMain661.publish ? _needFit667 : NeedFit667.full,
          // 676 — une demande, un candidat ou une réservation en cours.
          another: openRequest || follow != null || waits663.any((OwnerWaitItem663 w) => w.isBooking || w.isCandidates),
          onSitting: () => _openPublishRequest(serviceType: kServiceSitting),
          onWalking: () => _openPublishRequest(serviceType: kServiceWalking),
        ),
      ),
      requests: <Widget>[
        // 3. la demande en ligne (sauf si la carte « À faire » parle déjà de
        //    ses candidats).
        if (openRequest && !todoIsCandidates && !showLive676) card(OwnerMain661.openRequest),
        // 4. la réservation à venir ou en cours.
        if (follow != null) card(OwnerMain661.follow),
      ],
    );
  }

  // ==========================================================================
  // 663 (lot ACCUEIL) — gestes de la carte des messages et des lignes compactes.
  // ==========================================================================

  /// « Lire le message » : UNE personne → son fil ; plusieurs → la feuille « Tes messages non lus »
  /// (les non-lus d'abord), puis l'onglet Chat. Au retour, la carte se recale sur le serveur.
  void _openUnread663(List<UnreadWriter663> writers) {
    if (writers.isEmpty) return;
    if (writers.length == 1) {
      _openWriter663(writers.first);
      return;
    }
    showUnreadSheet663(
      context,
      writers: writers,
      accent: AppColors.ownerAccent,
      onOpen: _openWriter663,
      onSeeAll: () => openMainTabOr(1, () => const ChatScreen()),
    );
  }

  void _openWriter663(UnreadWriter663 w) {
    Get.to(() => IndividualChatScreen(
          conversationId: w.conversationId,
          contactName: w.name,
          contactImage: w.avatar,
        ))?.then((_) => HomeAlerts663.markRead(w.conversationId));
  }

  /// Feuille des candidats de CETTE demande, puis relecture (la ligne s'efface dès qu'un candidat est choisi).
  Future<void> _openCandidates663(OwnerWaitItem663 item) async {
    final t = item.target!;
    await PostCandidatesSheet.show(
      context: context,
      postId: t.postId,
      highlightApplicationId: t.highlightId,
    );
    await refreshTodo661('owner');
  }

  static String _firstName663(ApplicationModel a) {
    final String n = a.sitter.name.trim();
    if (n.isEmpty) return (a.providerRole == 'walker' ? 'role_walker' : 'role_sitter').tr;
    return n.split(RegExp(r'\s+')).first;
  }

  /// Les autres choses en attente → lignes compactes (mêmes textes que la carte « À faire » et Réservations).
  List<MoreLine663> _moreLines663(BuildContext context, List<OwnerWaitItem663> rest) {
    final List<MoreLine663> out = <MoreLine663>[];
    for (final OwnerWaitItem663 w in rest) {
      if (w.isBooking) {
        final BookingModel b = w.booking!;
        out.add(MoreLine663(
          id: w.id,
          icon: w.kind == OwnerWait663.pay
              ? Icons.payments_outlined
              : (w.kind == OwnerWait663.code ? Icons.key_rounded : Icons.bolt_rounded),
          title: hubStatusText0812(b, w.state!, isOwner: true),
          sub: <String>[hubPetLine0812(b), hubWhenLabel0812(b)].where((String x) => x.trim().isNotEmpty).join(' · '),
          onTap: () => openTodoDetail661(b, role: 'owner'),
        ));
      } else if (w.isCandidates) {
        final List<ApplicationModel> list = w.candidates;
        final int n = list.isNotEmpty ? list.length : w.target!.count;
        final String first = list.isEmpty ? '' : _firstName663(list.first);
        String title;
        if (w.kind == OwnerWait663.offerWait) {
          title = 'suivi661_owner_wait'.tr.nom667('{name}', first);
        } else if (w.kind == OwnerWait663.priceAnswer) {
          final ApplicationModel who = list.firstWhere(priceAnswered663, orElse: () => list.first);
          title = 'acc663_line_price_answer'.tr.nom667('{name}', _firstName663(who));
        } else {
          title = n <= 1 && first.isNotEmpty
              ? 'home661_cand_one'.tr.nom667('{name}', first)
              : 'home661_cand_many'.tr.replaceAll('{n}', '${n < 1 ? 1 : n}');
        }
        out.add(MoreLine663(
          id: w.id,
          icon: w.kind == OwnerWait663.offerWait ? Icons.schedule_rounded : Icons.how_to_reg_outlined,
          title: title,
          sub: list.isEmpty ? '' : candBannerWhat655(list.first),
          onTap: () => _openCandidates663(w),
          keep: true,
        ));
      } else {
        final t = unreadCardText663(w.unread, tr: (String k) => k.tr);
        out.add(MoreLine663(
          id: w.id,
          icon: Icons.mark_chat_unread_outlined,
          title: t.title,
          sub: t.sub,
          // 667 — couleur de la personne qui a écrit (gardien bleu, promeneur vert).
          accent: w.unread.isEmpty ? null : roleColor663(w.unread.first.otherRole),
          onTap: () => _openUnread663(w.unread),
          keep: true,
        ));
      }
    }
    return out;
  }

  /// 667 (BOB, point 9) — « tirer pour rafraîchir » : les chargements que
  /// l'accueil fait déjà (annonces, portée, réservations et candidatures,
  /// prestataires proches, animaux, notifications, alertes). Aucune route
  /// nouvelle ; une panne d'un chargement n'empêche pas les autres.
  Future<void> _pullRefresh667() async {
    Future<void> safe(Future<void> Function() f) async {
      try {
        await f();
      } catch (e) {
        AppLogger.logError('HomeScreen: pull refresh', error: e);
      }
    }

    HomeAlerts663.ping('pull');
    _loadSupply3110();
    await Future.wait(<Future<void>>[
      safe(() => _postsController.refreshPosts()),
      safe(() => refreshTodo661('owner')),
      safe(PreMeetStore667.loadMine),
      safe(() => _homeController.reloadNearby664()),
      safe(() => _petsController.refreshPets()),
      safe(() async => _notificationsController.refreshUnreadCount()),
    ]);
  }

  /// v571 — une fois les annonces chargées : si le propriétaire n'en a AUCUNE,
  /// on ouvre l'onglet « Gardiens ». Jamais deux fois, jamais par-dessus un
  /// choix manuel, jamais si l'onglet courant n'est plus celui par défaut.
  void _maybeOpenSittersTabOnce() {
    if (!mounted || _autoTabApplied || _userPickedTab) return;
    _autoTabApplied = true;
    if (_selectedTabIndex != 0) return; // onglet déjà imposé ailleurs
    if (_myPostsCount() > 0) return; // comportement actuel inchangé
    // v571 — on n'ouvre « Gardiens » que s'il y a des gardiens à montrer :
    // sinon le guide « Publie ta première annonce » est plus utile qu'une
    // liste vide.
    if (_homeController.sitters.isEmpty) return;
    setState(() => _selectedTabIndex = 1);
  }

  /// Nombre d'annonces publiées par l'utilisateur courant.
  int _myPostsCount() {
    if (_userId == null) return 0;
    final String uid = _userId!;
    int n = 0;
    for (final PostModel p in _postsController.posts) {
      if (p.owner.id == uid) n++;
    }
    for (final PostModel p in _postsController.postsWithoutMedia) {
      if (p.owner.id == uid) n++;
    }
    return n;
  }

  // ==========================================================================
  // v571 — ouverture de la création d'annonce.
  //
  // `PublishReservationRequestScreen` n'accepte qu'un `editPost` : aucun
  // argument de type de service. Son contrôleur est créé dans l'initState de
  // l'écran (`Get.put`), donc on le pré-règle JUSTE APRÈS la navigation, dès
  // qu'il est enregistré — sans toucher un fichier hors périmètre.
  // ==========================================================================
  static const String kServiceSitting = 'pet_sitting';
  static const String kServiceWalking = 'dog_walking';

  void _openPublishRequest({String? serviceType}) {
    Get.to(
      () => PublishReservationRequestScreen(initialServiceType: serviceType),
    )?.then((r) {
      if (!mounted) return;
      // v600 NEO — après « Publier », on reste sur « Mes demandes » (la
      // demande fraîche est la première chose à voir).
      if (r == PublishReservationRequestController.kPublishedResult600 &&
          _selectedTabIndex != 0) {
        setState(() => _selectedTabIndex = 0);
      }
      _postsController.refreshPosts();
      loadOwnerReach655(); // 655 — la demande publiée compte ses prévenus
    });
  }

  /// v571 — « Élargir le rayon » des états vides : palier suivant (ou maximum)
  /// puis MÊMES appels que `onRadiusCommit` du bloc recherche.
  static const List<double> _kRadiusSteps = <double>[25, 50, 100, 250, 500];

  double? _nextRadiusStep() {
    final double current = _homeController.nearMeRadiusKm.value;
    for (final double step in _kRadiusSteps) {
      if (step > current + 0.5) return step;
    }
    return null; // déjà au maximum
  }

  void _widenRadius() {
    final double? next = _nextRadiusStep();
    if (next == null) return;
    final double v = next.clamp(_kMinRadiusKm, _kMaxRadiusKm).toDouble();
    _homeController.nearMeRadiusKm.value = v;
    _homeController.offersNearMeEnabled.value = true;
    _homeController.loadNearbySitters(radiusKm: v.round());
    _homeController.loadNearbyWalkers(radiusKm: v.round());
    HomeRadiusPrefs.write('owner', v);
  }

  /// Bandeau de confiance (3 mini-éléments) affiché sous le bloc recherche.
  Widget _buildTrustRow(BuildContext context) {
    return OwnerTrustRow(
      accent: _accent,
      items: <OwnerTrustItem>[
        OwnerTrustItem(
          icon: Icons.lock_rounded,
          label: 'ownerhome571_trust_payment'.tr,
        ),
        OwnerTrustItem(
          icon: Icons.verified_user_rounded,
          label: 'ownerhome571_trust_identity'.tr,
        ),
        OwnerTrustItem(
          icon: Icons.undo_rounded,
          label: 'ownerhome571_trust_cancel'.tr,
        ),
      ],
    );
  }

  /// 642 → 661 — le bouton « Publier une demande » de la carte principale est
  /// affiché (état « publier »). L'accueil vérifie après la mise en page qu'il
  /// est visible au-dessus du menu, sinon il épingle son double. Seulement
  /// au repos : après 260 px de défilement, la bande 655 (« Publier pour tous
  /// les gardiens / promeneurs ») prend le relais, comme avant.
  /// 667 — une rencontre affichée passe en premier : sur un petit téléphone le
  /// double cachait « Voir l'itinéraire » ou « Annuler ». On publie alors par
  /// les tuiles, juste en dessous.
  bool get _firstPostCardShown642 =>
      _mainKind661 == OwnerMain661.publish && !_showFab && !_meetOnTop667;

  bool get _meetOnTop667 =>
      PreMeetStore667.enabled.value &&
      pickHomeMeet667(
              meetsForRole667(PreMeetStore667.mine.toList(), 'owner')) !=
          null;

  /// 667 (Daniel, 17/12 : « fais gaffe que ce soit pas gêné ») — avec la carte
  /// de rencontre au-dessus, le double épinglé se posait SUR les tuiles et
  /// coupait « Faire garder » / « Faire promener ».
  ///   · téléphone normal : les tuiles gardent TOUJOURS leur grande taille
  ///     (« elles se réduisent que sur les petits, sinon laisse la bonne
  ///     taille ») ; le double ne sort que si elles sont hors de vue ;
  ///   · petit téléphone : la plus grande taille qui tient entière au-dessus du
  ///     menu ; le double seulement si même la plus petite ne tient pas.
  NeedFit667 _needFit667 = NeedFit667.full;

  /// iPhone SE (667), 360 × 640, 320 × 568 = petits ; 740 et plus = normaux.
  static const double _kSmallPhone667 = 700;

  /// Place que prendrait le double : dégradé, bouton, marge.
  static const double _kPinnedBand667 = 18 + 56 + _kPinnedGap642;

  /// Place libre (page en haut) entre le début des tuiles et le menu ; quand
  /// elle change (carte ajoutée, retirée, rotation), on repart de la grande.
  double? _needRoom667;

  /// 642 — haut du menu flottant, PATTE centrale comprise (elle dépasse de la
  /// pilule et recouvrirait le milieu du bouton), en coordonnées de la fenêtre.
  double _menuTop642(BuildContext context) =>
      MediaQueryData.fromView(View.of(context)).size.height -
      pawTabBarTotalHeight(windowBottomViewPadding(context));

  /// 642 — après la mise en page : le bouton de la carte est-il ENTIÈREMENT
  /// visible entre la barre d'état et le menu ? Sinon on épingle son double.
  void _schedulePinnedSync642() {
    if (_pinSyncScheduled642) return;
    _pinSyncScheduled642 = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _pinSyncScheduled642 = false;
      if (!mounted) return;
      bool pin = false;
      if (_firstPostCardShown642) {
        // Carte pas encore construite (hors de la zone de cache) = cachée.
        pin = true;
        final RenderObject? box =
            _firstCtaAnchor642.currentContext?.findRenderObject();
        if (box is RenderBox && box.attached && box.hasSize) {
          final double top = box.localToGlobal(Offset.zero).dy;
          final double statusBar =
              MediaQueryData.fromView(View.of(context)).viewPadding.top;
          final double limit = _menuTop642(context) - _kPinnedGap642;
          final double room = limit - (top + _scroll650.value);
          final bool small =
              MediaQueryData.fromView(View.of(context)).size.height <
                  _kSmallPhone667;
          if (!small) {
            if (_needFit667 != NeedFit667.full) {
              setState(() => _needFit667 = NeedFit667.full);
              return;
            }
            // Rien ne se pose jamais SUR une tuile visible.
            pin = top < statusBar || limit - top < _kPinnedBand667;
            if (pin != _pinPublish642) setState(() => _pinPublish642 = pin);
            return;
          }
          final double? before = _needRoom667;
          if (before == null || (room - before).abs() > 1) {
            _needRoom667 = room;
            if (_needFit667 != NeedFit667.full) {
              setState(() => _needFit667 = NeedFit667.full);
              return; // la page se redessine, puis on mesure de nouveau
            }
          }
          if (box.size.height > room && _needFit667 != NeedFit667.mini) {
            setState(() => _needFit667 = NeedFit667.values[_needFit667.index + 1]);
            return;
          }
          pin = top < statusBar || box.size.height > room;
        }
      }
      if (pin != _pinPublish642) setState(() => _pinPublish642 = pin);
    });
  }

  /// 642 — le bouton « Publier » épinglé au-dessus du menu, sur une bande au
  /// fond de la page (le contenu qui défile ne passe pas derrière le texte).
  Widget _buildPinnedPublish642(BuildContext context,
      {String? label,
      String keyName = 'owner_first_post_cta_pinned',
      bool docked = false}) {
    final Color bg = D667.page(context);
    return Positioned(
      left: 0,
      right: 0,
      bottom: 0,
      child: Column(
        key: docked ? _band655Key : null,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          // Lot 9 (BOB A1) — bande posée : fond opaque et ombre nette (plus
          // de dégradé sur le contenu) ; la liste s'arrête AU-DESSUS d'elle.
          if (!docked)
            IgnorePointer(
              child: Container(
                height: 18,
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: <Color>[bg.withValues(alpha: 0), bg],
                  ),
                ),
              ),
            ),
          DecoratedBox(
            // 661 (PAM, 2e passe) — bande fixe de la teinte du fond, filet
            // fin au lieu d'une ombre grise.
            decoration: BoxDecoration(
              color: bg,
              border: docked ? Border(top: BorderSide(color: D667.line(context, AppColors.ownerAccent))) : null,
            ),
            child: Padding(
              padding: EdgeInsets.fromLTRB(
                D667.gutter,
                docked ? 10 : 0,
                D667.gutter,
                pawTabBarTotalHeight(windowBottomViewPadding(context)) +
                    _kPinnedGap642,
              ),
              child: PrimaryPill3110(
                key: ValueKey<String>(keyName),
                label: label ?? 'home661_publish_cta'.tr, // 661 — même libellé que la carte
                color: HomeTokens3110.owner.primary,
                shadow: Colors.transparent, // 661 — bouton plein à plat
                onTap: _openPublishRequest,
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// v571 — carte « Ajoute ton animal » (aucun animal enregistré).
  /// Lecture réactive DIRECTE des observables ; tant que la liste n'est pas
  /// chargée (ou en erreur) on n'affiche RIEN (jamais de faux positif).
  /// 661 — secondaire : sous la carte principale et l'accès PawMap.
  Widget _buildAddPetCard() {
    return Obx(() {
      final bool loading = _petsController.isLoading.value;
      final bool failed = _petsController.errorMessage.value.isNotEmpty;
      final bool empty = _petsController.pets.isEmpty;
      if (loading || failed || !empty) {
        return const SizedBox.shrink();
      }
      return Padding(
        padding: const EdgeInsets.fromLTRB(D667.gutter, D667.gap, D667.gutter, 0),
        child: OwnerAddPetCard(
          accent: AppColors.primaryColor,
          title: 'ownerhome571_addpet_title'.tr,
          ctaLabel: 'ownerhome571_addpet_cta'.tr,
          onTap: () async {
            await Get.to(() => const EditPetScreen());
            await _petsController.refreshPets();
          },
        ),
      );
    });
  }

  /// État vide commun aux onglets Gardiens / Promeneurs.
  Widget _buildProvidersEmpty(BuildContext context, {required bool walkers}) {
    final double? next = _nextRadiusStep();
    // 664 — aucune zone connue (position refusée, pas de ville) : une seule chose à faire, choisir sa ville.
    final bool noZone = _homeController.zoneSource.value == ZoneSource664.none;
    if (noZone) {
      return OwnerProvidersEmpty(
        accent: walkers ? _kWalkerAccent : _kSitterAccent,
        icon: Icons.location_on_rounded,
        title: 'zone664_where_title'.tr,
        body: 'zone664_where_body'.tr,
        primaryLabel: 'zone664_choose_city'.tr,
        onPrimary: () => _showCityPickerSheet(context),
        inviteTitle: 'ownerhome571_invite_title'.tr,
        inviteBody: 'ownerhome571_invite_body'.tr,
        inviteCta: 'ownerhome571_invite_cta'.tr,
        onInvite: friends_invite.shareFriendsInvite,
      );
    }
    return OwnerProvidersEmpty(
      accent: walkers ? _kWalkerAccent : _kSitterAccent,
      icon: walkers ? Icons.directions_walk_rounded : Icons.home_work_rounded,
      title: 'zone664_none_title'.tr, // 664 — « Aucun profil dans ce rayon »
      body: Units657.text('zone664_none_body'.tr
          .replaceAll('{zone}', _ownerCityCountryLabel())
          .replaceAll('{km}', _homeController.nearMeRadiusKm.value.round().toString())),
      zoneLabel: 'zone664_change'.tr,
      onZone: () => _showCityPickerSheet(context),
      primaryLabel: 'ownerhome571_empty_cta'.tr,
      onPrimary: () => _openPublishRequest(
        serviceType: walkers ? kServiceWalking : kServiceSitting,
      ),
      widenLabel: next == null
          ? null
          : Units657.text('ownerhome571_widen_to_km'.tr.replaceAll(
              '{km}',
              next.round().toString(),
            )),
      onWiden: next == null ? null : _widenRadius,
      inviteTitle: 'ownerhome571_invite_title'.tr,
      inviteBody: 'ownerhome571_invite_body'.tr,
      inviteCta: 'ownerhome571_invite_cta'.tr,
      onInvite: friends_invite.shareFriendsInvite,
    );
  }

  static String _serviceTypesDisplay(List<String> types) {
    if (types.isEmpty) return '';
    // v23.1 — bug #34 fix : use translateServiceType so 'day_care' becomes
    // 'Garderie' (FR) / 'Day Care' (EN) / etc. instead of the raw 'day care'.
    return types
        .map(translateServiceType)
        .where((s) => s.isNotEmpty)
        .toSet()
        .join(', ');
  }

  // v440 — délègue au helper partagé qui inclut l'heure (HH:mm) si présente.
  // v443 — date SEULE dans la grille ; l'heure part dans l'horloge sous
  // « Service » (serviceTime ci-dessous).
  // 663 (G2 + D2) — promenade à heure précise : le créneau unique (« Aujourd'hui · 19 h 45–20 h 45 », heures
  // comprises), jamais « 12 → 13 déc. » pour une balade qui passe minuit.
  static String? _postDateRangeLabel(PostModel post) =>
      postDatesOrWalk663(post, PostDateLabel.dateOnly(post));

  // ignore: unused_element
  static bool _postHasDisplayableMedia(PostModel post) {
    return post.images.any((img) => img.url.isNotEmpty) ||
        post.videos.isNotEmpty ||
        post.postType.toLowerCase() == 'media';
  }

  Future<void> _confirmAndDeletePost(
    BuildContext context,
    String postId,
  ) async {
    CustomConfirmationDialog.show(
      context: context,
      message: 'my_posts_delete_message'.tr,
      yesText: 'post_action_delete'.tr,
      cancelText: 'common_cancel'.tr,
      onYes: () async {
        try {
          final postRepository = Get.find<PostRepository>();
          await postRepository.deletePost(postId);
          await _postsController.refreshPosts();
          loadOwnerReach655(); // 655
          CustomSnackbar.showSuccess(
            title: 'common_success'.tr,
            message: 'my_posts_delete_success'.tr,
          );
        } on ApiException catch (error) {
          CustomSnackbar.showError(
            title: 'common_error'.tr,
            message: error.message,
          );
        } catch (error) {
          AppLogger.logError('HomeScreen: delete post failed', error: error);
          CustomSnackbar.showError(
            title: 'common_error'.tr,
            message: 'my_posts_delete_failed'.tr,
          );
        }
      },
    );
  }

  List<PostModel> _filterAndSortMyPosts({
    required List<PostModel> media,
    required List<PostModel> withoutMedia,
    required String userId,
  }) {
    final seen = <String>{};
    final merged = <PostModel>[];

    for (final p in withoutMedia) {
      if (p.owner.id == userId && seen.add(p.id)) merged.add(p);
    }
    for (final p in media) {
      if (p.owner.id == userId && seen.add(p.id)) merged.add(p);
    }

    merged.sort((a, b) {
      final cmp = a.createdAt.compareTo(b.createdAt);
      return _myPostsSortOrder == HomeMyPostsSortOrder.newestFirst ? -cmp : cmp;
    });

    return merged;
  }

  /// Walkers tab (index 2) — real listing now that /walkers is wired.
  /// Same layout as the sitters tab: reactive list + pull-to-refresh.
  /// Shares the "Près de chez moi" slider with the sitters tab (both lists
  /// filter themselves against the same radius via the HomeController).
  // v23.1 part 240 — retourne un Sliver pour s'integrer au CustomScrollView
  // de la home (page entierement scrollable). loading + empty utilisent
  // SliverFillRemaining ; la liste utilise SliverList.builder lazy.
  Widget _buildWalkersTab() {
    return Obx(() {
      // v597 — Daniel : « l'accueil aussi, pas de lag ni d'attente ». Le
      // squelette ne s'affiche plus qu'au TOUT premier chargement : pendant
      // une actualisation, la liste déjà là reste affichée.
      if (_homeController.isLoadingWalkers.value &&
          _homeController.walkers.isEmpty) {
        // v565 — squelette de chargement (kit Réservations).
        return const SliverToBoxAdapter(
          child: BookingLoadingList(accent: AppColors.greenColor),
        );
      }
      // v565 — erreur réseau lisible + « Réessayer ».
      if (_homeController.walkersError.value.isNotEmpty &&
          _homeController.walkers.isEmpty) {
        return SliverToBoxAdapter(
          child: BookingErrorState(
            embedded: true,
            message: _homeController.walkersError.value,
            onRetry: () => _homeController.reloadNearby664(),
          ),
        );
      }

      if (_homeController.walkers.isEmpty) {
        // v571 — état vide accueillant : illustration, explication, CTA
        // « Publier mon annonce », « Élargir le rayon » et invitation.
        return SliverPadding(
          padding: EdgeInsets.fromLTRB(D667.gutter, 4.h, D667.gutter, 8.h),
          sliver: SliverToBoxAdapter(
            child: _buildProvidersEmpty(context, walkers: true),
          ),
        );
      }

      // v23.1 part 240 — SliverPadding+SliverList.builder pour scroll unifie.
      // Le RefreshIndicator parent vient du CustomScrollView (au niveau du
      // body Scaffold) ou est gere via gesture sur la page entiere — on le
      // retire ici car SliverList n'accepte pas de wrapper non-sliver.
      return SliverPadding(
        padding: const EdgeInsets.symmetric(horizontal: D667.gutter),
        sliver: SliverList.builder(
          itemCount: _homeController.walkers.length,
          itemBuilder: (context, index) {
            final walker = _homeController.walkers[index];
            double? halfHour;
            double? hour;
            for (final r in walker.walkRates) {
              if (!r.enabled || r.basePrice <= 0) continue;
              if (r.durationMinutes == 30) halfHour = r.basePrice;
              if (r.durationMinutes == 60) hour = r.basePrice;
            }
            // v444 — Obx pour que le cœur favori reflète l'état réactif du
            // FavoritesController (mise à jour optimiste au tap).
            return Obx(
              () => WalkerCard(
                walker: walker,
                isFavorite: _favoritesController.isFavorite(walker.id),
                onToggleFavorite: () =>
                    _favoritesController.toggle(walker.id, 'walker'),
                onTap: () {
                  Get.to(() => WalkerDetailScreen(walkerId: walker.id));
                },
                onRequestWalk: () {
                  // 668 — sans tarif, la demande ne pourrait pas partir : sa fiche.
                  if (!walker.walkRates.any((r) => r.enabled && r.basePrice > 0)) {
                    Get.to(() => WalkerDetailScreen(walkerId: walker.id));
                    return;
                  }
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (context) => SendRequestScreen(
                        serviceProviderName: walker.name,
                        serviceProviderId: walker.id,
                        serviceProviderRole: 'walker',
                        walkerHalfHourRate: halfHour,
                        walkerHourlyRate: hour,
                        currencyCode: walker.currency,
                      ),
                    ),
                  );
                },
              ),
            );
          },
        ),
      );
    });
  }

  // ==========================================================================
  // v426 — Refonte header recherche owner (maquettes 50 = pet-sitters bleu,
  // 51 = promeneurs vert). Remplace l'ancien slider rouge "Près de chez moi".
  //   1) bloc recherche (chip localisation + slider rayon 10→500 km)
  //   2) rangée de filtres (chips Animaux gardés / Disponibilité / Trier)
  //   3) en-tête résultats (compteur autour de moi + résultats trouvés)
  // Le slider déclenche les MÊMES appels que l'ancien (loadNearbySitters /
  // loadNearbyWalkers) → la recherche par rayon fonctionne à l'identique.
  // ==========================================================================

  bool get _isWalkerTab => _selectedTabIndex == 2;
  Color get _accent => _isWalkerTab ? _kWalkerAccent : _kSitterAccent;

  /// Ville + pays de l'owner depuis le profil persistant (sinon "Ma position").
  /// v435 — si une ville de recherche manuelle est fixée, elle prime sur le
  /// profil (l'utilisateur a explicitement choisi de chercher ailleurs).
  String _ownerCityCountryLabel() {
    final manual = _homeController.searchCity.value.trim();
    if (manual.isNotEmpty) return manual;
    // v565 — recherche ancrée sur le GPS → « Ma position » (la ville du profil
    // ne correspond pas forcément à l'endroit où l'on est).
    if (_homeController.anchoredOnGps.value) return 'home_my_position'.tr;
    // 664 — le nom affiché est celui de la zone VRAIMENT utilisée (dernière ville choisie, zone du profil).
    final String used = _homeController.zoneLabel.value.trim();
    if (used.isNotEmpty) return used;
    if (_homeController.zoneSource.value == ZoneSource664.none) return 'zone664_choose_city'.tr;
    try {
      final profile =
          _storage.read(StorageKeys.userProfile) as Map<String, dynamic>?;
      String city = '';
      String country = '';
      final loc = profile?['location'];
      if (loc is Map) {
        city = (loc['city'] as String?)?.trim() ?? '';
        country = (loc['country'] as String?)?.trim() ?? '';
      }
      if (city.isEmpty) city = (profile?['city'] as String?)?.trim() ?? '';
      if (country.isEmpty) {
        country = (profile?['country'] as String?)?.trim() ?? '';
      }
      final parts = [city, country].where((s) => s.isNotEmpty).toList();
      if (parts.isNotEmpty) return parts.join(', ');
    } catch (_) {
      /* noop */
    }
    return 'home_my_position'.tr;
  }

  /// v426 — barre d'onglets pill (icône + label) façon maquettes 50/51.
  /// Garde EXACTEMENT la logique de switch (setState _selectedTabIndex).
  /// Actif : pill plein coloré (orange/bleu/vert) + texte blanc ;
  /// inactif : transparent + texte gris.
  Widget _buildTabBar(BuildContext context) {
    // PAM-B 3110 — chips des maquettes (« Mes annonces N » noir actif, autres
    // blancs). Même état `_selectedTabIndex`, même gel de la bascule auto.
    return FilterChips3110(
      selectedIndex: _selectedTabIndex,
      myCount: _myPostsCount(),
      labels: <String>[
        'my_posts_title'.tr,
        'home_segment_sitters'.tr,
        'home_segment_walkers'.tr,
      ],
      onSelected: (int index) {
        // v571 — un choix manuel gèle la bascule automatique vers « Gardiens ».
        _userPickedTab = true;
        if (_selectedTabIndex == index) return;
        setState(() => _selectedTabIndex = index);
      },
    );
  }

  /// Bloc recherche premium : chip localisation (gauche) + rayon (droite).
  /// v441 — extrait dans le widget partagé [AroundMeSearchBar] (réutilisé par
  /// les accueils sitter/walker). Comportement owner INCHANGÉ : le slider
  /// déclenche loadNearbySitters/loadNearbyWalkers, le tap ville ouvre le
  /// picker. Le wrapper Obx garde le rebuild réactif sur nearMeRadiusKm.
  Widget _buildSearchBlock(BuildContext context) {
    return Obx(() {
      final current = _homeController.nearMeRadiusKm.value
          .clamp(_kMinRadiusKm, _kMaxRadiusKm)
          .toDouble();
      return AroundMeSearchBar(
        accent: _accent,
        cityLabel: _ownerCityCountryLabel(),
        radiusKm: current,
        minRadiusKm: _kMinRadiusKm,
        maxRadiusKm: _kMaxRadiusKm,
        onTapCity: () => _showCityPickerSheet(context),
        // Lot D — pendant le glissement la barre affiche la valeur toute
        // seule (état local) : on n'écrit plus le Rx à chaque pixel.
        onRadiusChanged: (_) {
          _homeController.offersNearMeEnabled.value = true;
        },
        onRadiusCommit: (v) {
          // MÊMES appels que l'ancien slider → recherche intacte ; la valeur
          // entière affichée est celle envoyée (radiusInMeters = km × 1000).
          _homeController.nearMeRadiusKm.value = v;
          _homeController.loadNearbySitters(radiusKm: v.round());
          _homeController.loadNearbyWalkers(radiusKm: v.round());
          HomeRadiusPrefs.write('owner', v);
        },
      );
    });
  }

  /// Rangée de 3 chips filtre. Animaux/Promenades + Disponibilité ouvrent un
  /// bottomsheet placeholder léger ; "Trier" ouvre un sheet de tri fonctionnel.
  Widget _buildFilterRow(BuildContext context) {
    final accent = _accent;
    // Lot 9 (BOB A2) — libellés courts, jamais « Animau… » ni « Disponi… ».
    final keptLabel = _isWalkerTab
        ? 'lot9_filter_walks'.tr
        : 'lot9_filter_pets'.tr;
    final keptIcon = _isWalkerTab
        ? Icons.directions_walk_rounded
        : Icons.pets_rounded;
    // v435 — la puce reflète si un filtre est actif (label dynamique + accent).
    final petActive = _petTypeFilter != null;
    final availActive = _availabilityFilter != null;
    final keptDynamicLabel = petActive
        ? _petTypeShortLabel(_petTypeFilter!)
        : keptLabel;
    final availLabel = availActive
        ? (_availabilityFilter == 'today'
              ? 'home_avail_today'.tr
              : 'home_avail_week'.tr)
        : 'lot9_filter_dates'.tr;
    return Row(
      children: [
        Expanded(
          child: _filterChip(
            context,
            icon: keptIcon,
            label: keptDynamicLabel,
            showChevron: true,
            accent: petActive ? accent : null,
            onTap: () => _showPetTypeFilterSheet(context, keptLabel),
          ),
        ),
        SizedBox(width: 8.w),
        Expanded(
          child: _filterChip(
            context,
            icon: Icons.event_available_rounded,
            label: availLabel,
            showChevron: true,
            accent: availActive ? accent : null,
            onTap: () => _showAvailabilityFilterSheet(context),
          ),
        ),
        SizedBox(width: 8.w),
        Expanded(
          child: _filterChip(
            context,
            icon: Icons.tune_rounded,
            label: 'home_filter_sort'.tr,
            showChevron: false,
            accent: accent,
            onTap: () => _showSortSheet(context),
          ),
        ),
      ],
    );
  }

  Widget _filterChip(
    BuildContext context, {
    required IconData icon,
    required String label,
    required bool showChevron,
    required VoidCallback onTap,
    Color? accent,
  }) {
    // 667 — pilule : crème au repos, teinte de l'onglet quand un filtre est actif.
    final bool on = accent != null;
    final Color tab = accent ?? _accent;
    final Color fg = on ? D667.onTint(context, tab) : D667.ink(context);
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(22),
        boxShadow: on ? null : D667.cardShadow(context, tab),
      ),
      child: Material(
        color: on ? D667.tint(context, tab) : D667.card(context),
        borderRadius: BorderRadius.circular(22),
        child: InkWell(
          borderRadius: BorderRadius.circular(22),
          onTap: onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 44),
            // 667 — petit écran : l'icône s'efface d'abord, le libellé reste lisible.
            child: LayoutBuilder(
              builder: (BuildContext context, BoxConstraints c) {
                final bool withIcon = !c.hasBoundedWidth || c.maxWidth >= 112;
                return Padding(
                  padding: EdgeInsets.symmetric(horizontal: withIcon ? 10 : 8),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      if (withIcon) ...[
                        Icon(icon, size: 16, color: D667.accent(context, tab)),
                        const SizedBox(width: 5),
                      ],
                      Flexible(
                        // Lot 9 (BOB A2) — rétréci plutôt que coupé.
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: InterText(
                            text: label,
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            color: fg,
                            maxLines: 1,
                          ),
                        ),
                      ),
                      if (showChevron)
                        Icon(Icons.keyboard_arrow_down_rounded, size: 16, color: D667.soft(context)),
                    ],
                  ),
                );
              },
            ),
          ),
        ),
      ),
    );
  }

  /// En-tête résultats : "🎯 N pet-sitters/promeneurs autour de moi" + count.
  Widget _buildResultsHeader(BuildContext context) {
    return Obx(() {
      final count = _isWalkerTab
          ? _homeController.walkers.length
          : _homeController.sitters.length;
      final leftText = _isWalkerTab
          ? (count == 1
              ? 'home635_results_walker_one'.tr
              : 'home_results_walkers'.trParams({'count': count.toString()}))
          : (count == 1
              ? 'home635_results_sitter_one'.tr
              : 'home_results_sitters'.trParams({'count': count.toString()}));
      // Lot 9 (BOB A4) — une seule mention du nombre (plus de « 7 résultats
      // trouvés » à côté de « 7 pet-sitters autour de moi ») ; icône de la
      // maison au lieu de l'émoji ; jamais coupé.
      return Row(
        key: const ValueKey<String>('owner_results_header'),
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          const SizedBox(width: 4),
          Icon(Icons.my_location_rounded, size: 18, color: D667.accent(context, _accent)),
          const SizedBox(width: 8),
          // 667 — libellé long (polonais) : deux lignes plutôt que rétréci.
          Expanded(
            child: Text(leftText, maxLines: 2, overflow: TextOverflow.ellipsis, style: T661.title(context, 18)),
          ),
        ],
      );
    });
  }

  /// Bottomsheet de tri fonctionnel — applique un tri client-side (Distance /
  /// Note) sur la liste de prestataires actuellement affichée.
  void _showSortSheet(BuildContext context) {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (ctx) => Container(
        decoration: BoxDecoration(
          color: U661.surface(ctx),
          borderRadius: BorderRadius.vertical(top: Radius.circular(20.r)),
        ),
        // v569 — `padding.bottom` vaut 0 sur le Samsung de Daniel : la
        // dernière option de la feuille passait sous la barre système.
        padding: EdgeInsets.fromLTRB(
          20.w,
          14.h,
          20.w,
          20.h + appBottomInset(ctx),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Center(
              child: Container(
                width: 36.w,
                height: 4.h,
                margin: EdgeInsets.only(bottom: 14.h),
                decoration: BoxDecoration(
                  color: AppColors.divider(ctx),
                  borderRadius: BorderRadius.circular(2.r),
                ),
              ),
            ),
            PoppinsText(
              text: 'home_filter_sort'.tr,
              fontSize: 16.sp,
              fontWeight: FontWeight.w800,
              color: AppColors.textPrimary(ctx),
            ),
            SizedBox(height: 8.h),
            _sortTile(
              ctx,
              icon: Icons.near_me_rounded,
              label: 'home_sort_distance'.tr,
              selected: _providerSortOrder == HomeProviderSortOrder.distance,
              onTap: () {
                Navigator.pop(ctx);
                _applyProviderSort(HomeProviderSortOrder.distance);
              },
            ),
            _sortTile(
              ctx,
              icon: Icons.star_rounded,
              label: 'home_sort_rating'.tr,
              selected: _providerSortOrder == HomeProviderSortOrder.rating,
              onTap: () {
                Navigator.pop(ctx);
                _applyProviderSort(HomeProviderSortOrder.rating);
              },
            ),
          ],
        ),
      ),
    );
  }

  Widget _sortTile(
    BuildContext context, {
    required IconData icon,
    required String label,
    required bool selected,
    required VoidCallback onTap,
  }) {
    final accent = _accent;
    return InkWell(
      borderRadius: BorderRadius.circular(12.r),
      onTap: onTap,
      child: Padding(
        padding: EdgeInsets.symmetric(vertical: 12.h, horizontal: 4.w),
        child: Row(
          children: [
            Icon(
              icon,
              size: 20.sp,
              color: selected ? accent : U661.muted(context),
            ),
            SizedBox(width: 12.w),
            Expanded(
              child: InterText(
                text: label,
                fontSize: 14.sp,
                fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                color: AppColors.textPrimary(context),
              ),
            ),
            if (selected) Icon(Icons.check_rounded, size: 18.sp, color: accent),
          ],
        ),
      ),
    );
  }

  /// Applique le tri choisi sur la liste réactive du HomeController. Le tri
  /// est purement client-side et ne touche pas au chargement réseau.
  void _applyProviderSort(HomeProviderSortOrder order) {
    setState(() => _providerSortOrder = order);
    if (_isWalkerTab) {
      final list = _homeController.walkers.toList();
      list.sort((a, b) {
        if (order == HomeProviderSortOrder.rating) {
          return b.rating.compareTo(a.rating);
        }
        final da = a.distanceKm ?? double.infinity;
        final db = b.distanceKm ?? double.infinity;
        return da.compareTo(db);
      });
      _homeController.walkers.assignAll(list);
    } else {
      final list = _homeController.sitters.toList();
      list.sort((a, b) {
        if (order == HomeProviderSortOrder.rating) {
          return b.rating.compareTo(a.rating);
        }
        final da = a.distanceKm ?? double.infinity;
        final db = b.distanceKm ?? double.infinity;
        return da.compareTo(db);
      });
      _homeController.sitters.assignAll(list);
    }
  }

  // v435 — libellé court d'un type d'animal pour la puce de filtre.
  String _petTypeShortLabel(String key) {
    switch (key) {
      case 'dog':
        return 'pet_type_dog'.tr;
      case 'cat':
        return 'pet_type_cat'.tr;
      case 'small':
        return 'pet_type_small'.tr;
      case 'nac':
        return 'pet_type_nac'.tr;
      case 'bird':
        return 'pet_type_bird'.tr;
      default:
        return key;
    }
  }

  /// v435 — recharge la liste nearby complète (réinitialise les filtres en
  /// les ré-appliquant ensuite sur la liste fraîche).
  Future<void> _reloadProviders() async {
    final r = _homeController.nearMeRadiusKm.value.round();
    if (_isWalkerTab) {
      await _homeController.loadNearbyWalkers(radiusKm: r);
    } else {
      await _homeController.loadNearbySitters(radiusKm: r);
    }
  }

  /// v435 — applique les filtres actifs (type d'animal + disponibilité) sur la
  /// liste réactive du HomeController, après l'avoir rechargée complète.
  Future<void> _applyProviderFilters() async {
    await _reloadProviders();
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final weekEnd = today.add(const Duration(days: 7));

    // v440 — la dispo matche les DATES du calendrier + les CRÉNEAUX
    // hebdomadaires récurrents (availableTimeSlots). Un prestataire qui a
    // configuré des créneaux récurrents est considéré dispo « cette semaine »
    // (et aujourd'hui si le créneau couvre le jour courant) même sans dates
    // ponctuelles. Connecté au même calendrier que la carte (availableDates).
    bool availMatch(List<DateTime> dates, List<dynamic> slots) {
      if (_availabilityFilter == null) return true;
      // v444 — Daniel : un prestataire qui n'a RIEN configuré (ni dates ni
      // créneaux récurrents) doit quand même APPARAÎTRE quand l'owner filtre
      // « aujourd'hui » / « cette semaine » (on ne l'exclut pas par défaut).
      if (dates.isEmpty && slots.isEmpty) return true;
      for (final d in dates) {
        final day = DateTime(d.year, d.month, d.day);
        if (_availabilityFilter == 'today') {
          if (day == today) return true;
        } else {
          if (!day.isBefore(today) && day.isBefore(weekEnd)) return true;
        }
      }
      // Créneaux récurrents : présents = dispo cette semaine. Pour
      // « aujourd'hui », on tente de matcher le jour de la semaine si le
      // créneau l'indique (dayOfWeek/weekday/day), sinon on l'accepte.
      if (slots.isNotEmpty) {
        if (_availabilityFilter == 'week') return true;
        final todayWeekday = today.weekday % 7; // 0=Dim … 6=Sam (compat)
        for (final s in slots) {
          if (s is Map) {
            final dow = s['dayOfWeek'] ?? s['weekday'] ?? s['day'];
            if (dow == null) return true;
            final dowInt = dow is num ? dow.toInt() : int.tryParse('$dow');
            if (dowInt == null) return true;
            if (dowInt % 7 == todayWeekday || dowInt == today.weekday) {
              return true;
            }
          } else {
            return true;
          }
        }
      }
      return false;
    }

    if (_isWalkerTab) {
      // Walker a acceptedPetTypes → filtre type réel ; availableDates +
      // availableTimeSlots → dispo.
      final filtered = _homeController.walkers.where((w) {
        final typeOk =
            _petTypeFilter == null ||
            w.acceptedPetTypes
                .map((e) => e.toLowerCase())
                .contains(_petTypeFilter);
        return typeOk && availMatch(w.availableDates, w.availableTimeSlots);
      }).toList();
      _homeController.walkers.assignAll(filtered);
    } else {
      // v440 — le sitter expose désormais acceptedPetTypes → le filtre type
      // s'applique vraiment ; la dispo via availableDates + availableTimeSlots.
      final filtered = _homeController.sitters.where((s) {
        final typeOk =
            _petTypeFilter == null ||
            s.acceptedPetTypes
                .map((e) => e.toLowerCase())
                .contains(_petTypeFilter);
        return typeOk && availMatch(s.availableDates, s.availableTimeSlots);
      }).toList();
      _homeController.sitters.assignAll(filtered);
    }
    if (mounted) setState(() {});
  }

  /// v435 — sheet "Animaux gardés / Promenades" : choix d'un type d'animal.
  void _showPetTypeFilterSheet(BuildContext context, String title) {
    final options = <Map<String, String>>[
      {'key': '', 'label': 'home_filter_all'.tr},
      {'key': 'dog', 'label': 'pet_type_dog'.tr},
      {'key': 'cat', 'label': 'pet_type_cat'.tr},
      {'key': 'small', 'label': 'pet_type_small'.tr},
      {'key': 'nac', 'label': 'pet_type_nac'.tr},
      {'key': 'bird', 'label': 'pet_type_bird'.tr},
    ];
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (ctx) => _filterSheetShell(
        ctx,
        title: title,
        children: options.map((o) {
          final key = o['key']!;
          final selected =
              (key.isEmpty && _petTypeFilter == null) || _petTypeFilter == key;
          return _sortTile(
            ctx,
            icon: key.isEmpty ? Icons.clear_all_rounded : Icons.pets_rounded,
            label: o['label']!,
            selected: selected,
            onTap: () {
              Navigator.pop(ctx);
              _petTypeFilter = key.isEmpty ? null : key;
              _applyProviderFilters();
            },
          );
        }).toList(),
      ),
    );
  }

  /// v435 — sheet "Disponibilité" : aujourd'hui / cette semaine / tous.
  void _showAvailabilityFilterSheet(BuildContext context) {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (ctx) => _filterSheetShell(
        ctx,
        title: 'home_filter_availability'.tr,
        children: [
          _sortTile(
            ctx,
            icon: Icons.clear_all_rounded,
            label: 'home_filter_all'.tr,
            selected: _availabilityFilter == null,
            onTap: () {
              Navigator.pop(ctx);
              _availabilityFilter = null;
              _applyProviderFilters();
            },
          ),
          _sortTile(
            ctx,
            icon: Icons.today_rounded,
            label: 'home_avail_today'.tr,
            selected: _availabilityFilter == 'today',
            onTap: () {
              Navigator.pop(ctx);
              _availabilityFilter = 'today';
              _applyProviderFilters();
            },
          ),
          _sortTile(
            ctx,
            icon: Icons.date_range_rounded,
            label: 'home_avail_week'.tr,
            selected: _availabilityFilter == 'week',
            onTap: () {
              Navigator.pop(ctx);
              _availabilityFilter = 'week';
              _applyProviderFilters();
            },
          ),
        ],
      ),
    );
  }

  /// Coquille commune des bottomsheets de filtre (poignée + titre + items).
  Widget _filterSheetShell(
    BuildContext ctx, {
    required String title,
    required List<Widget> children,
  }) {
    return Container(
      decoration: BoxDecoration(
        color: U661.surface(ctx),
        borderRadius: BorderRadius.vertical(top: Radius.circular(20.r)),
      ),
      // v569 — idem : dernière ligne des filtres au-dessus de la barre.
      padding: EdgeInsets.fromLTRB(
        20.w,
        14.h,
        20.w,
        20.h + appBottomInset(ctx),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Center(
            child: Container(
              width: 36.w,
              height: 4.h,
              margin: EdgeInsets.only(bottom: 14.h),
              decoration: BoxDecoration(
                color: AppColors.divider(ctx),
                borderRadius: BorderRadius.circular(2.r),
              ),
            ),
          ),
          PoppinsText(
            text: title,
            fontSize: 16.sp,
            fontWeight: FontWeight.w800,
            color: AppColors.textPrimary(ctx),
          ),
          SizedBox(height: 8.h),
          ...children,
        ],
      ),
    );
  }

  /// v435 — sheet "Autour de moi" : champ ville avec autocomplétion (réutilise
  /// CityLocationPicker) pour changer la ville de recherche, + bouton retour GPS.
  /// v571 — feuille de ville partagée (même rendu que gardien/promeneur).
  Future<void> _showCityPickerSheet(BuildContext context) async {
    final result = await showCityPickerSheet(
      context,
      accent: _accent,
      initialCity: _homeController.searchCity.value,
    );
    if (result == null || !mounted) return;
    if (result.useMyPosition) {
      _homeController.clearSearchCity();
    } else if (result.lat != null && result.lng != null) {
      _homeController.setSearchCity(result.city, result.lat!, result.lng!);
    }
    setState(() {});
  }

  // v23.1 part 240 — retourne un Sliver pour s'integrer au CustomScrollView.
  // Le SortBar devient le premier item de la SliverList (index 0).
  Widget _buildMyPostsTab() {
    return Obx(() {
      final isLoading = _postsController.isLoading.value;
      final sortedMine = _userId == null
          ? <PostModel>[]
          : _filterAndSortMyPosts(
              media: _postsController.posts,
              withoutMedia: _postsController.postsWithoutMedia,
              userId: _userId!,
            );

      if (isLoading && sortedMine.isEmpty) {
        // v565 — squelette de chargement (kit Réservations).
        return const SliverToBoxAdapter(
          child: BookingLoadingList(accent: AppColors.primaryColor),
        );
      }

      if (sortedMine.isEmpty) {
        // v571 — l'ancienne phrase grise (« Aucune publication trouvée » +
        // conseil) laissait le nouveau propriétaire deviner quoi faire. On la
        // remplace par une carte d'accueil : les 3 étapes du parcours et UN
        // seul gros bouton qui ouvre la création d'annonce.
        // 635 (Daniel 03/11) — hauteur NATURELLE : la hauteur minimale
        // calculée sur `remainingPaintExtent` grandissait à chaque défilement
        // (carte blanche étirée, grand vide entre les étapes et le bouton).
        // 661 — la carte principale en haut porte déjà « Publier une
        // demande » : ici une ligne discrète, plus de second gros bouton —
        // et rien du tout quand une demande est en cours (jamais « Publie
        // ta première annonce » à côté d'une demande en ligne).
        if (_mainKind661 != OwnerMain661.publish) {
          return const SliverToBoxAdapter(child: SizedBox.shrink());
        }
        return SliverToBoxAdapter(
          child: Padding(
            key: const ValueKey<String>('home661_myposts_empty'),
            padding: const EdgeInsets.fromLTRB(28, 6, 28, 12),
            child: Text(
              'ownerhome571_first_title'.tr,
              textAlign: TextAlign.center,
              style: T661.secondary(context),
            ),
          ),
        );
      }

      return SliverPadding(
        padding: const EdgeInsets.symmetric(horizontal: D667.gutter),
        sliver: SliverList.builder(
          itemCount: sortedMine.length,
          itemBuilder: (context, idx) {
            final index = idx;
            final post = sortedMine[index];
            final rawCity = post.location?.city.trim();
            final locationLabel = (rawCity != null && rawCity.isNotEmpty)
                ? rawCity
                : null;
            // v18.6 — ajout onEdit + isReserved + ownerViewOfOwnPost
            // + share subject deep-link (cohérence avec my_posts_screen).
            return PetPostCard(
              onPetTap: openOwnPetGallery655, // 655 (audit P3-28)
          // Lot 10 — animal sans photo : « Ajoute une photo de Rex » → sa fiche.
          onAddPetPhoto: (pet) async {
            await Get.to(() => EditPetScreen(petId: pet.id));
            await _postsController.refreshPosts();
          },
              userName: post.owner.name,
              userEmail: post.owner.email,
              // 1011 — heures de la garde en journée + « propriétaire sans voiture ».
              hoursLabel: post.hoursLabel,
              ownerNoCar: post.ownerNoCar,
              foodProvided: post.foodProvided, // 639
              userAvatar: post.owner.avatar.isNotEmpty
                  ? post.owner.avatar
                  : null,
              petImages: post.images.map((img) => img.url).toList(),
              // v420 — maquette détail annonce : animaux + bio owner.
              pets: post.pets,
              ownerBio: post.owner.bio,
              // v435 — lieu de garde affiché dans la grille.
              serviceLocation: post.serviceLocation,
              placeChosen: post.placeChosen667,
              meetingPoint: post.meetingPoint,
              budgetLabel: post.budgetLabel,
              postBody: post.body,
              serviceTypes: _serviceTypesDisplay(post.serviceTypes),
              dateRange: _postDateRangeLabel(post),
              serviceTime: postTimeOrWalk663(post, PostDateLabel.timeLabel(post)), // 663 — pas de doublon d'heure
              location: locationLabel,
              isNetworkImage: post.images.isNotEmpty,
              likeCount: post.likesCount,
              // v444 — Daniel : « le like de la publication marche pas ».
              // Le like n'était pas câblé sur l'accueil owner (Mes
              // publications) → cœur inerte. On câble isLiked + onLike.
              isLiked: _postsController.isPostLiked(post.id),
              onLike: () => _postsController.toggleLike(post.id),
              commentCount: post.commentsCount,
              isReserved: post.reservedBy != null,
              reservedProviderRole: post.reservedBy?.providerRole,
              ownerViewOfOwnPost: true,
              // v23.1.152 — Daniel : "pour la 5eme fois ds owner le
              // cadre urgend sur ma publication naparait pa". CETTE
              // page (home owner tab "Mes publications") etait celle
              // qu'il regardait, pas MyPostsScreen. Fix : forwarder
              // les flags boost au PetPostCard ici aussi.
              //
              // v23.1.180 — Daniel : "le cadre urgent boost naparait
              // tjr pa". Fallback frontend : si MES propres posts ET
              // que MOI j'ai un boost/abo actif localement (lu via
              // ActiveBenefitsRow.boostActiveAccessor qui combine
              // boostExpiry + mapBoostExpiry + UserSubscription
              // active depuis v175), on force isOwnerBoosted=true
              // indépendamment du backend cache.
              isOwnerBoosted:
                  post.isOwnerBoosted ||
                  ActiveBenefitsRow.boostActiveAccessor.value,
              ownerBoostTier: post.ownerBoostTier,
              onDelete: () => _confirmAndDeletePost(context, post.id),
              onEdit: () {
                Get.to(() => EditPostScreen(post: post));
              },
              onShare: () async {
                try {
                  final petName = post.pets.isNotEmpty
                      ? post.pets.first.petName
                      : '';
                  // v23.1.170 — Daniel : "tout les boutons des email
                  // ne marche pas". Audit a aussi révélé que les
                  // share links pointaient sur hopetsit.app (un
                  // domaine qui n'existe PAS) au lieu de hopetsit.com.
                  // On unifie : tous les liens passent désormais par
                  // hopetsit.com → intercepté par universal links
                  // iOS/Android ou fallback web /post/:id.
                  final link = 'https://hopetsit.com/post/${post.id}';
                  final subject = 'share_post_subject'.trParams({
                    'petName': petName.isEmpty ? 'HoPetSit' : petName,
                  });
                  final shareText = 'share_post_body'.trParams({'link': link});
                  final imageUrls = post.images
                      .where((img) => img.url.isNotEmpty)
                      .map((img) => img.url)
                      .toList();
                  if (imageUrls.isNotEmpty) {
                    final tempDir = await getTemporaryDirectory();
                    final List<XFile> xFiles = [];
                    for (int i = 0; i < imageUrls.length; i++) {
                      final url = imageUrls[i];
                      // v23.1.175 — Daniel : fix crash _Uri.resolve
                      // FormatException. tryParse + skip si invalid.
                      final uri = Uri.tryParse(url);
                      if (uri == null || !uri.hasScheme) {
                        continue;
                      }
                      final response = await http.get(uri);
                      final file = File('${tempDir.path}/share_image_$i.jpg');
                      await file.writeAsBytes(response.bodyBytes);
                      xFiles.add(XFile(file.path));
                    }
                    await SharePlus.instance.share(
                      ShareParams(
                        files: xFiles,
                        text: shareText,
                        subject: subject,
                      ),
                    );
                  } else {
                    await SharePlus.instance.share(
                      ShareParams(text: shareText, subject: subject),
                    );
                  }
                } catch (e) {
                  AppLogger.logError('Failed to share post', error: e);
                  await SharePlus.instance.share(ShareParams(text: post.body));
                }
              },
            );
          },
        ),
      );
    });
  }

  // v23.1 part 240 — SITTERS tab simplifiee : retourne UN sliver, plus de
  // duplicata "Offers Near Me" button (le slider inline en haut de la home
  // joue maintenant ce role). loading/empty state via SliverFillRemaining ;
  // liste via SliverList.builder lazy.
  Widget _buildSittersTab() {
    return Obx(() {
      final isLoading = _homeController.isLoadingSitters.value;

      // v597 — squelette seulement si rien n'est encore affiché.
      if (isLoading && _homeController.sitters.isEmpty) {
        // v565 — squelette de chargement (kit Réservations).
        return const SliverToBoxAdapter(
          child: BookingLoadingList(accent: AppColors.primaryColor),
        );
      }
      // v565 — erreur réseau lisible + « Réessayer ».
      if (_homeController.sittersError.value.isNotEmpty &&
          _homeController.sitters.isEmpty) {
        return SliverToBoxAdapter(
          child: BookingErrorState(
            embedded: true,
            message: _homeController.sittersError.value,
            onRetry: () => _homeController.reloadNearby664(),
          ),
        );
      }
      if (_homeController.sitters.isEmpty) {
        // v571 — même état vide accueillant que l'onglet Promeneurs.
        return SliverPadding(
          padding: EdgeInsets.fromLTRB(D667.gutter, 4.h, D667.gutter, 8.h),
          sliver: SliverToBoxAdapter(
            child: _buildProvidersEmpty(context, walkers: false),
          ),
        );
      }
      // v23.1 part 250 — perf : le calcul du "latest post" (filter + sort
      // de postsWithoutMedia) etait fait DANS l'itemBuilder, donc re-execute
      // pour CHAQUE sitter a chaque frame de scroll → O(posts) × O(sitters).
      // Or `days` ne depend ni de l'index ni du sitter (c'est le dernier
      // post de l'user courant). On le calcule UNE SEULE FOIS ici, hors du
      // builder. Dans l'itemBuilder on ne fait plus que la multiplication
      // par les tarifs du sitter. Gain direct sur le jank de scroll low-end.
      int? sharedEstDays;
      if (_userId != null) {
        final myPosts = _postsController.postsWithoutMedia
            .where(
              (p) =>
                  p.owner.id == _userId &&
                  p.startDate != null &&
                  p.endDate != null,
            )
            .toList();
        if (myPosts.isNotEmpty) {
          myPosts.sort((a, b) => b.createdAt.compareTo(a.createdAt));
          final latestPost = myPosts.first;
          final rawDays = latestPost.endDate!
              .difference(latestPost.startDate!)
              .inDays;
          // Treat same-day requests as 1 day (avoid hiding total).
          sharedEstDays = rawDays > 0 ? rawDays : 1;
        }
      }

      return SliverPadding(
        padding: const EdgeInsets.symmetric(horizontal: D667.gutter),
        sliver: SliverList.builder(
          itemCount: _homeController.sitters.length,
          itemBuilder: (context, index) {
            final sitter = _homeController.sitters[index];

            // Session v15-3 — the new SitterCard reads rates directly
            // from the SitterModel (including the hourly × 8 fallback),
            // so we only compute the "estimated cost" here from the
            // Owner's latest active reservation post and hand it in.
            // v23.1 part 250 — days hisse hors builder ; ici on ne
            // calcule plus que le cout par sitter (cheap).
            double? estCost;
            final int? estDays = sharedEstDays;
            if (estDays != null) {
              final days = estDays;
              if (sitter.dailyRate > 0) {
                estCost = sitter.dailyRate * days;
              } else if (sitter.hourlyRate > 0) {
                estCost = sitter.hourlyRate * 8 * days; // 8h/day
              } else if (sitter.weeklyRate > 0) {
                estCost = (sitter.weeklyRate / 7) * days;
              } else if (sitter.monthlyRate > 0) {
                estCost = (sitter.monthlyRate / 30) * days;
              }
            }

            // v444 — Obx pour que le cœur favori reflète l'état
            // réactif du FavoritesController (toggle optimiste).
            return Obx(
              () => SitterCard(
                sitter: sitter,
                estimatedCost: estCost,
                estimatedDays: estDays,
                isFavorite: _favoritesController.isFavorite(sitter.id),
                onToggleFavorite: () =>
                    _favoritesController.toggle(sitter.id, 'sitter'),
                onTap: () {
                  Get.to(
                    () => ServiceProviderDetailScreen(
                      sitterId: sitter.id,
                      status: 'status_available'.tr,
                    ),
                  );
                },
                onSendRequest: () {
                  if (sitter.hourlyRate <= 0 && sitter.dailyRate <= 0 && sitter.weeklyRate <= 0 && sitter.monthlyRate <= 0) {
                    Get.to(() => ServiceProviderDetailScreen(sitterId: sitter.id, status: 'status_available'.tr)); // 668
                    return;
                  }
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (context) => SendRequestScreen(
                        serviceProviderName: sitter.name,
                        serviceProviderId: sitter.id,
                        serviceProviderRole: 'sitter',
                        // Session v15 — pass rates so the Total row
                        // on the request screen can compute live.
                        sitterDailyRate: sitter.dailyRate > 0
                            ? sitter.dailyRate
                            : null,
                        sitterWeeklyRate: sitter.weeklyRate > 0
                            ? sitter.weeklyRate
                            : null,
                        sitterMonthlyRate: sitter.monthlyRate > 0
                            ? sitter.monthlyRate
                            : null,
                        currencyCode: sitter.currency,
                      ),
                    ),
                  );
                },
                onBlock: () {
                  CustomConfirmationDialog.show(
                    context: context,
                    message: 'home_block_sitter_message'.trParams({
                      'name': sitter.name,
                    }),
                    // v569 — les clés sont nommées à l'envers (…_yes = « Annuler »,
                    // …_no = « Bloquer ») : on met l'action destructive sur le
                    // bouton principal rouge, l'annulation en secondaire.
                    yesText: 'home_block_sitter_no'.tr,
                    cancelText: 'home_block_sitter_yes'.tr,
                    yesButtonColor: const Color(0xFFE63131),
                    onYes: () {
                      _homeController.blockSitter(sitter.id);
                    },
                  );
                },
              ),
            );
          },
        ),
      );
    });
  }

  /// 635 → 661 — la bande « Publier » n'apparaît qu'après défilement (la
  /// carte principale, en haut, est alors hors de l'écran).
  bool _fabVisible635() => _showFab;

  @override
  Widget build(BuildContext context) {
    return Obx(() {
      // 642 — lu ici pour que l'Obx suive la fin du chargement des annonces.
      final bool pinPublish = _firstPostCardShown642 && _pinPublish642;
      final bool docked655 = !pinPublish && _fabVisible635();
      if (docked655) _measureBand655();
      _schedulePinnedSync642();
      // Tout est lu ICI, dans l'Obx (règle d'or GetX).
      final main667 = _buildMain661(context);
      const EdgeInsets side = EdgeInsets.symmetric(horizontal: D667.gutter);
      return Scaffold(
        // PAM-B 3110 — maquettes du 31/10 : fond uni de la page, plus
        // d'AppBar (le hero porte nom, rôle, fusée et cloche), plus de motif
        // à pattes. Même CustomScrollView, mêmes slivers de contenu.
        backgroundColor: D667.page(context),
        extendBody: false,
        extendBodyBehindAppBar: false,
        body: HomeBackdrop667(accent: HomeTokens3110.owner.primary, child: Stack(
          // Lot 9 — tous les enfants sont positionnés : la pile prend tout
          // le corps (sinon elle mesurait 0 et la liste disparaissait).
          fit: StackFit.expand,
          children: <Widget>[
            // Lot 9 (BOB A1) — bande posée : la liste s'arrête au-dessus
            // d'elle (aucun bouton de carte ne passe jamais dessous).
            Positioned.fill(
              bottom: docked655 ? _band655H : 0,
              child: NotificationListener<ScrollNotification>(
            onNotification: (ScrollNotification n) {
              if (n.metrics.axis == Axis.vertical) {
                if (n.depth == 0) _scroll650.value = n.metrics.pixels; // 650f
                _schedulePinnedSync642();
                final bool show = n.metrics.pixels > 260;
                if (show != _showFab && mounted) {
                  setState(() => _showFab = show);
                }
              }
              return false;
            },
            // 667 (BOB, point 9) — tirer vers le bas pour rafraîchir, comme chez
            // le gardien et le promeneur : mêmes chargements que l'ouverture.
            child: RefreshIndicator(
            key: const ValueKey<String>('owner667_refresh'),
            onRefresh: _pullRefresh667,
            color: AppColors.ownerAccent,
            backgroundColor: D667.card(context),
            child: CustomScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            // Hint Flutter de garder seulement 80px hors viewport en cache
            // pour scroller fluide sur low-end (Oppo / petits ecrans).
            cacheExtent: 80,
            slivers: [
              // ── Hero (statut + champ de demande fusionnés) ──
              SliverToBoxAdapter(child: _buildHero3110(context)),

              // ── 661 (point 4 d / e, règle b) : UNE carte principale ──
              // Action à faire > terminer le profil > dossier en cours >
              // demande en ligne > « Publier une demande ».
              //
              // Et, sous elle, le moteur des bandeaux : il enregistre et
              // rafraîchit les contrôleurs que la carte lit (réservations,
              // candidatures, portée des demandes, amis) ; il doit donc être
              // MONTÉ AVANT elle, d'où la colonne de bas en haut (1er enfant =
              // en bas). 667 (accord de Daniel, 14/12) — il montre de nouveau
              // les demandes d'ami et les invitations Famille, rien d'autre :
              // depuis la 661 elles ne se voyaient plus que dans la cloche.
              SliverToBoxAdapter(
                child: Column(
                  verticalDirection: VerticalDirection.up,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    // ── « De quoi as-tu besoin ? » (toujours) — dans la même
                    // colonne (1er enfant = en bas) : la bande sociale, même
                    // vide, reste dans une tranche visible de l'écran.
                    Padding(
                      padding: side.copyWith(
                          top: main667.top == null && main667.live == null ? 22 : D667.beforeTitle),
                      child: main667.needs,
                    ),
                    // 676 (point 14) — « Ta demande est en ligne » (commencée sur le site).
                    if (main667.live != null)
                      Padding(
                        padding: const EdgeInsets.fromLTRB(D667.gutter, 14, D667.gutter, 0),
                        child: main667.live,
                      ),
                    const HomeQuickActionBar(
                      role: 'owner',
                      hideNeutral: true,
                      socialOnly: true,
                    ),
                    // 672 (Daniel, 21/12) — « Avis reçu » : sous la carte principale, partie une fois vue.
                    const ReviewReceived672(
                      role: 'owner',
                      padding: EdgeInsets.fromLTRB(D667.gutter, 14, D667.gutter, 0),
                    ),
                    // 667 — la rencontre gratuite prévue (ou à répondre).
                    const MeetHome667(
                      role: 'owner',
                      accent: AppColors.ownerAccent,
                      padding: EdgeInsets.fromLTRB(D667.gutter, 14, D667.gutter, 0),
                    ),
                    if (main667.top != null)
                      Padding(
                        padding: const EdgeInsets.fromLTRB(D667.gutter, 14, D667.gutter, 0),
                        child: main667.top,
                      )
                    else
                      const SizedBox.shrink(),
                  ],
                ),
              ),

              // ── 661 : prestataires proches + accès PawMap ──
              SliverToBoxAdapter(
                child: Padding(
                  padding: side.copyWith(top: D667.beforeTitle - 8),
                  child: OwnerNearby661(
                    count: _supplyTotal3110,
                    city: _city3110,
                    onPawMap: _openPawMap661,
                    faces: _nearbyFaces662(),
                    onFaceTap: _openFace662,
                    onSeeAll: () {
                      _userPickedTab = true;
                      if (_selectedTabIndex != 1) setState(() => _selectedTabIndex = 1);
                    },
                  ),
                ),
              ),

              // ── 667 : « Ta demande » — en ligne, puis le rendez-vous ──
              if (main667.requests.isNotEmpty)
                SliverToBoxAdapter(
                  child: Padding(
                    padding: side.copyWith(top: D667.beforeTitle - 8),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: <Widget>[
                        SectionTitle667('home667_your_request'.tr),
                        for (int i = 0; i < main667.requests.length; i++) ...<Widget>[
                          if (i > 0) const SizedBox(height: D667.gap),
                          main667.requests[i],
                        ],
                      ],
                    ),
                  ),
                ),

              // ── Sous la ligne de flottaison : le secondaire ──
              // 654 : rappel doux « Active les notifications » (demande en
              // cours, sans autorisation, une fois par 24 h ; sinon rien).
              SliverToBoxAdapter(
                child: NotifNudge654(
                  surface: 'accueil',
                  // 661 (B) — la demande tout juste publiée compte tout de
                  // suite (ownerReach655 est mis à jour à la publication).
                  hasOpenRequest: _myPostsCount() > 0 ||
                      ownerReach655.values.any((OwnerReach655 r) => r.open),
                  padding: side.copyWith(top: D667.beforeTitle),
                ),
              ),
              // 650 — compte né du parcours court : « Crée ton mot de passe ».
              const SliverToBoxAdapter(child: CreatePasswordCard650()),
              // v571 — « Ajoute ton animal » (aucun animal enregistré).
              SliverToBoxAdapter(child: _buildAddPetCard()),

              // ── 655 (lot 4) : « Tes profils » (préférés + vus récemment) ──
              // Absent tant que les deux listes sont vides (aucun espace).
              // 662 — « Mes préférés » sur carte crème (même contenu et mêmes
              // gestes que l'ancien bloc blanc « Tes profils »).
              const SliverToBoxAdapter(
                child: OwnerFavorites662(
                  padding: EdgeInsets.fromLTRB(D667.gutter, D667.beforeTitle, D667.gutter, 0),
                ),
              ),
              // 661 — retirés de l'accueil : la carte « Profil actif · mon
              // animal · prochain rendez-vous · réponses reçues » (0812, en
              // double avec la carte principale et Réservations), les deux
              // grandes cartes Garde / Promenade (même geste que « Publier une
              // demande ») ; « Ajoute ton animal » descend ici, sous la ligne
              // de flottaison.
              const SliverToBoxAdapter(child: SizedBox(height: 26)),

              // ── Chips (Mes annonces / Pet-sitters / Promeneurs) ──
              SliverToBoxAdapter(
                child: Padding(
                  padding: side,
                  child: _buildTabBar(context),
                ),
              ),
              const SliverToBoxAdapter(child: SizedBox(height: 14)),

              // ── Header recherche premium (sitters/walkers tabs only) ──
              if (_selectedTabIndex != 0) ...[
                SliverToBoxAdapter(
                  child: Padding(
                    padding: side,
                    child: _buildSearchBlock(context),
                  ),
                ),
                // ── v571 : bandeau de confiance sous le bloc recherche ──
                SliverToBoxAdapter(child: SizedBox(height: 10.h)),
                SliverToBoxAdapter(
                  child: Padding(
                    padding: side,
                    child: _buildTrustRow(context),
                  ),
                ),
                SliverToBoxAdapter(child: SizedBox(height: 10.h)),
                SliverToBoxAdapter(
                  child: Padding(
                    padding: side,
                    child: _buildFilterRow(context),
                  ),
                ),
                SliverToBoxAdapter(child: SizedBox(height: 12.h)),
                SliverToBoxAdapter(
                  child: Padding(
                    padding: side,
                    child: _buildResultsHeader(context),
                  ),
                ),
                SliverToBoxAdapter(child: SizedBox(height: 10.h)),
              ],

              // ── Tab content (Sliver-based pour scroll unifie) ──
              // Chaque _buildXxxTab() retourne maintenant un Widget Sliver
              // (SliverList ou SliverFillRemaining selon loading/empty).
              if (_selectedTabIndex == 0)
                _buildMyPostsTab()
              else if (_selectedTabIndex == 1)
                _buildSittersTab()
              else
                _buildWalkersTab(),

              // Bottom padding pour eviter que le dernier item soit cache
              // par la pill flottante du bottom nav.
              // v468 — dégage le bas au-dessus du menu pleine largeur
              // v569 — `viewPadding.bottom` = 0 sur le Samsung de Daniel : le
              // dernier élément finissait sous la pilule + la barre système.
              SliverToBoxAdapter(
                // 635 — + la hauteur du « + » flottant (52) et son écart :
                // la dernière carte ne passe plus jamais dessous.
                child: SizedBox(
                    height: docked655 ? 24.h : 180.h + appBottomInset(context)),
              ),
            ],
          ),
          ),
        ),
            ),
            // 650f (30/11/2026, vu à l'écran à Dallas) — comme l'accueil
            // gardien : le contenu ne défile plus sous l'heure du téléphone.
            StatusBarVeil650(
              scroll: _scroll650,
              color: D667.page(context),
            ),
            if (pinPublish) _buildPinnedPublish642(context),
            // 655 (lot 8, BOB) — l'ancien « + » rond flottait SUR les cartes
            // (bord de la case prix de « Pet-sitters »). Après défilement, le
            // même geste vit sur une bande au fond de la page, au-dessus du
            // menu : il ne recouvre plus aucun contenu, sur aucun onglet.
            if (docked655)
              _buildPinnedPublish642(context,
                  label: _bandLabel655,
                  keyName: 'owner_publish_docked655',
                  docked: true),
          ],
        )),
      );
    });
  }
}
