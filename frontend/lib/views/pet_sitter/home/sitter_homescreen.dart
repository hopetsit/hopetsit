import 'package:hopetsit/widgets/feed_radius672.dart';
import 'package:hopetsit/utils/profile_completion.dart' show ProfileFocusField;
import 'package:hopetsit/widgets/review_received672.dart';
import 'package:hopetsit/widgets/provider_todo661.dart';
import 'package:hopetsit/utils/place667.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/utils/apply_pets655.dart';
import 'package:hopetsit/widgets/notif_nudge622.dart';
import 'package:hopetsit/utils/provider_distance655.dart';
import 'dart:async';
import 'package:hopetsit/widgets/bring_clients607.dart';
import 'package:hopetsit/models/pet_model.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:hopetsit/services/pre_meet667.dart' show PreMeetStore667;
import 'package:hopetsit/views/meet667/meet_home667.dart';
import 'package:hopetsit/views/shared/photo_nudge644.dart';
import 'package:hopetsit/utils/commission_rate.dart';
import 'package:get_storage/get_storage.dart';
import 'package:geolocator/geolocator.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/controllers/edit_sitter_profile_controller.dart'
    show providerRatesVersion;
import 'package:hopetsit/controllers/notifications_controller.dart';
import 'package:hopetsit/controllers/posts_controller.dart';
import 'package:hopetsit/controllers/friend_controller.dart';
import 'package:hopetsit/widgets/report_dialog.dart';
import 'package:hopetsit/controllers/sitter_profile_controller.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/repositories/pet_repository.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/repositories/walker_repository.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/post_price_estimator.dart';
import 'package:hopetsit/utils/rate646.dart';
import 'package:hopetsit/services/propose_services_service.dart' show myVisitRate646;
import 'package:hopetsit/views/shared/rate_sheet646.dart';
import 'package:hopetsit/utils/currency_helper.dart'; // 650f
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/booking/widgets/booking_ui_kit.dart';
import 'package:hopetsit/views/profile/widgets/contact_info_gate.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/post_date_label.dart';
import 'package:hopetsit/utils/service_day650.dart';
import 'package:hopetsit/views/shared/widgets/status_bar_veil650.dart';
import 'package:hopetsit/views/pet_sitter/widgets/pet_detail_screen.dart';
import 'package:hopetsit/views/pet_sitter/widgets/pet_post_card.dart';
import 'package:hopetsit/views/pet_sitter/widgets/short_post_card655.dart';
import 'package:hopetsit/utils/owner_price_estimate661.dart'; // 661
import 'package:hopetsit/utils/map_ui_state.dart' show openMainTabOr; // 661
import 'package:hopetsit/views/pet_sitter/booking/sitter_bookings_screen.dart'; // 661
import 'package:hopetsit/views/pet_walker/booking/walker_bookings_screen.dart'; // 661
import 'package:hopetsit/views/pet_sitter/widgets/reservation_request_filter_dialog.dart';
import 'package:hopetsit/views/notifications/notifications_screen.dart';
import 'package:hopetsit/views/service_provider/owner_profile_view_screen.dart';
import 'package:hopetsit/services/search_zone664.dart';
import 'package:hopetsit/utils/home_radius_prefs.dart';
import 'package:hopetsit/utils/search_radius.dart';
import 'package:hopetsit/utils/apply_distance617.dart';
import 'package:hopetsit/services/home_position663.dart'; // 663 — « Autour de moi » part du téléphone
import 'package:hopetsit/views/shared/widgets/city_picker_sheet.dart';
import 'package:hopetsit/views/shared/widgets/home_empty_kit.dart';
import 'package:hopetsit/views/shared/widgets/home_hero3110.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/widgets/ui661.dart' show T661;
import 'package:hopetsit/views/shared/widgets/home667_kit.dart';
import 'package:hopetsit/views/shared/widgets/home640_kit.dart';
import 'package:hopetsit/views/shared/widgets/home0812_kit.dart';
import 'package:hopetsit/views/shared/widgets/provider_home3110.dart';
// v571 — actions de l'état vide : profil du rôle, invitation, boutique.
import 'package:hopetsit/views/boost/coin_shop_screen.dart';
import 'package:hopetsit/views/friends/tabs/friends_ui.dart'
    show shareFriendsInvite;
import 'package:hopetsit/views/pet_sitter/profile/edit_sitter_profile_screen.dart';
import 'package:hopetsit/views/pet_walker/profile/edit_walker_profile_screen.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/home_quick_action_bar.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
// v575 — audit P0-1 / P1-6 : bornes de durée de promenade partagées.
import 'package:hopetsit/utils/walk_duration.dart';
// Comments removed from publications
import 'dart:io';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart';
import 'package:hopetsit/utils/video655.dart';
import 'package:hopetsit/widgets/my_video655_block.dart';
import 'package:hopetsit/widgets/status0912.dart';
import 'package:hopetsit/views/chat_shared/chat_open0812.dart'; // 08/12 lot C
// 663 (lot ACCUEIL) — « Nouvelle promenade près de chez toi », lignes compactes, messages, mise à jour en direct.
import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/services/home_alerts663.dart';
import 'package:hopetsit/utils/home_priority663.dart';
import 'package:hopetsit/utils/suivi661.dart' show ProviderApps661, offerTodoTitle661;
import 'package:hopetsit/utils/slot_display663.dart'; // 663 — créneau unique d'une promenade
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart' show hubPetLine0812;
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart' show hubStatusText0812, hubWhenLabel0812;
import 'package:hopetsit/views/notifications/notification_post_view_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_individual_chat_screen.dart';
import 'package:hopetsit/widgets/home_alerts663.dart';
import 'package:hopetsit/widgets/todo_card661.dart'
    show Todo661, TodoKind661, pickTodo661, openTodoDetail661, openOfferAnswer661;

/// Sort order for the sitter reservation feed (same as owner My Posts).
enum SitterFeedSortOrder { newestFirst, oldestFirst }

class SitterHomescreen extends StatefulWidget {
  const SitterHomescreen({super.key});

  @override
  State<SitterHomescreen> createState() => _SitterHomescreenState();
}

class _SitterHomescreenState extends State<SitterHomescreen> {
  final Map<String, bool> _loadingStates = {};
  final Map<String, String> _pendingApplicationIds = {};
  final Map<String, String> _pendingApplicationIdsByFingerprint = {};
  // Session v17.1 — stable post-id-based lookup. Populated from the backend's
  // `application.postId` field (v17.1) AND when the sitter sends a new
  // application for a post in the current session. Checked FIRST by the
  // card render code; the fingerprint map is kept as a fallback for legacy
  // applications that pre-date v17.1 (no postId stored).
  final Map<String, String> _pendingApplicationIdsByPostId = {};
  // v442 — #100 : filtres avancés + bouton « Trier » retirés du feed (barre
  // « Autour de moi » = source unique). Ces 2 champs gardent un défaut figé
  // (pas de filtre, tri du plus récent) pour le reste du pipeline du feed.
  final ReservationRequestFilterState _filterState =
      const ReservationRequestFilterState();
  final SitterFeedSortOrder _sortOrder = SitterFeedSortOrder.newestFirst;
  Position? _userPosition;

  // v441 — barre « Autour de moi » + rayon km (maquettes 50/51, partagée avec
  // l'accueil owner via AroundMeSearchBar). Le provider (walker/sitter)
  // parcourt les annonces owner autour d'un point choisi, filtrées par
  // distance. Source UNIQUE du rayon + de l'ancre de recherche pour le feed.
  //   _searchCityLabel : libellé affiché (« Paris, France ») ; vide ⇒ position.
  //   _anchorLat/Lng   : point d'ancrage du filtre distance ; null ⇒ GPS
  //                      (_userPosition) puis profil.
  //   _radiusKm        : rayon courant (50 → 500 km), défaut 50.
  // Par défaut on amorce l'ancre sur la localisation enregistrée du profil
  // (comme l'accueil owner) ; cf _seedAnchorFromProfile().
  String _searchCityLabel = '';
  double? _anchorLat;
  double? _anchorLng;
  double _radiusKm = 50.0;

  // v16.3i — provider rates cache for estimated-earning block on post cards.
  // Walker: walkRates from /walkers/me/rates (per-duration prices).
  // Sitter: hourly/daily/weekly/monthly from GET /sitters/:id.
  double _providerHourlyRate = 0.0;
  double _providerDailyRate = 0.0;
  double _providerWeeklyRate = 0.0;
  // v23.1 part 114 — exact per-duration rates for walker (30/60 min).
  double _providerWalkRate30 = 0.0;
  double _providerWalkRate60 = 0.0;
  double _providerMonthlyRate = 0.0;
  String _providerCurrency = 'EUR';
  // 613 §9 (ZOE) — taux réel du prestataire connecté (15 % Top, 20 % sinon).
  double? _providerCommissionRate613;
  // 646 (PAM, 25/11/2026) — tarif par visite, « tarifs chargés » (pour ne pas
  // afficher « Ajoute ton prix » avant de savoir), et demandes où ma
  // candidature est en « tarif à venir » (réponse du serveur).
  double _providerVisitRate = 0.0;
  bool _providerHasWalkRate = false;
  bool _providerRatesLoaded = false;
  final Set<String> _rateToComePostIds = <String>{};

  Worker? _ratesVersionWorker;

  @override
  void initState() {
    super.initState();
    // Lot D — rayon retenu pour ce rôle (appareil, sinon compte), sinon 50 km.
    _radiusKm = HomeRadiusPrefs.resolve(
      _isWalkerViewer ? 'walker' : 'sitter',
      min: _kMinRadiusKm,
      max: _kMaxRadiusKm,
      fallback: _kDefaultRadiusKm,
    );
    _seedAnchorFromProfile();
    _loadPendingApplications();
    _loadUserPosition();
    _loadProviderRates();
    // v20.0.19 — écoute le broadcast "tarifs modifiés" publié par
    // edit_sitter_profile_controller.updateRatesOnly. Dès que le sitter ou
    // walker save ses tarifs dans "Mes tarifs", on recharge immédiatement
    // les rates locaux → les estimations sur les cards se mettent à jour
    // sans avoir besoin de pull-to-refresh.
    _ratesVersionWorker = ever<int>(providerRatesVersion, (_) {
      if (mounted) _loadProviderRates();
    });
    if (Get.isRegistered<NotificationsController>()) {
      final notifs = Get.find<NotificationsController>();
      _notifWorker655 = ever<int>(notifs.unreadCount, (_) {
        // 657 (raccord 2) — première lecture du compteur au lancement : GetX
        // prévient même sans changement ; les candidatures viennent d'être
        // chargées ci-dessus. Une vraie notification relit toujours.
        if (Perf657.on && notifs.unreadFirstSync657) return;
        _refreshApps655();
      });
    }
    _life655 = AppLifecycleListener(onResume: _refreshApps655);
    // P3 (ZOE 06/12) — offre de prix acceptée / refusée : nouvelles cartes
    // tout de suite (avant : l'ancien prix jusqu'au tirer-pour-rafraîchir).
    _offerWorker655 = ever<int>(priceOfferAnswered655, (_) => refreshAfterOfferAnswer655());
    // 663 (lot ACCUEIL) — alertes de l'accueil rechargées en direct (notification reçue app ouverte, prise
    // temps réel, retour au premier plan, 60 s au plus quand l'accueil est affiché).
    HomeAlerts663.attach(_isWalkerViewer ? 'walker' : 'sitter');
    // 663 (G3 du contrôle de ZOE) — événement de dossier (candidature acceptée, prix proposé / accepté / refusé,
    // réservation payée, demande fermée ou attribuée, retour au premier plan) : mes candidatures (« … a retenu ta
    // candidature », « Tu as postulé ») et le fil « Autour de moi » sont relus tout de suite, sans tirer l'écran.
    _workWorker663 = ever<int>(HomeAlerts663.workRev, (_) => reloadOnWork663());
  }

  Worker? _workWorker663;

  /// 663 (G3) — relit l'état LOCAL de l'accueil : mes candidatures (en-tête, cartes) et le fil des demandes
  /// (bandeau « N demandes près de chez toi », liste « Autour de moi »). Silencieux : aucune roue, aucune erreur
  /// affichée, une lecture en échec garde ce qui est à l'écran.
  @visibleForTesting
  void reloadOnWork663() {
    if (!mounted) return;
    _lastAppsLoad655 = DateTime.now();
    unawaited(_loadPendingApplications());
    if (Get.isRegistered<PostsController>()) {
      unawaited(Get.find<PostsController>().loadReservationRequests());
    }
  }

  /// P3 (ZOE 06/12) — recharge candidatures + demandes (le prix de la carte).
  @visibleForTesting
  Future<void> refreshAfterOfferAnswer655() async {
    if (!mounted) return;
    _lastAppsLoad655 = DateTime.now();
    await Future.wait<void>([
      _loadPendingApplications(),
      if (Get.isRegistered<PostsController>()) Get.find<PostsController>().refreshPosts(),
    ]);
  }

  /// 650f — défilement de l'accueil (voile de la barre d'état).
  final ValueNotifier<double> _scroll650 = ValueNotifier<double>(0);

  @override
  void dispose() {
    _ratesVersionWorker?.dispose();
    _notifWorker655?.dispose();
    _offerWorker655?.dispose();
    _life655?.dispose();
    HomeAlerts663.detach(); // 663
    _workWorker663?.dispose(); // 663 (G3)
    _scroll650.dispose();
    super.dispose();
  }

  /// v16.3i — fetch the current provider's rates so the price block on
  /// post cards can be computed. Silent on failure (block will just stay
  /// hidden).
  // 650f — devise du promeneur : profil (devise, sinon pays), sinon tarifs.
  static String _walkerCurrency650(List<dynamic> rates) {
    try {
      final p = GetStorage().read(StorageKeys.userProfile);
      if (p is Map) {
        final c = (p['currency'] ?? '').toString().trim().toUpperCase();
        if (c.isNotEmpty) return c;
        final country = (p['country'] ?? p['countryCode'] ?? '').toString();
        if (country.isNotEmpty) return CurrencyHelper.fromCountry(country);
      }
    } catch (_) {}
    for (final r in rates) {
      final c = (r.currency ?? '').toString().trim().toUpperCase();
      if (c.isNotEmpty) return c;
    }
    return '';
  }

  Future<void> _loadProviderRates() async {
    unawaited(myProviderCommissionRate613(
      Get.isRegistered<AuthController>()
          ? (Get.find<AuthController>().userRole.value ?? '')
          : (GetStorage().read(StorageKeys.userRole) ?? '').toString(),
    ).then((rate) {
      if (rate != null && mounted && rate != _providerCommissionRate613) {
        setState(() => _providerCommissionRate613 = rate);
      }
    }));
    try {
      final role = Get.isRegistered<AuthController>()
          ? (Get.find<AuthController>().userRole.value ?? '').toLowerCase()
          : '';
      if (role == 'walker') {
        final walkerRepo = Get.isRegistered<WalkerRepository>()
            ? Get.find<WalkerRepository>()
            : null;
        if (walkerRepo == null) return;
        final rates = await walkerRepo.getMyWalkerRates();
        double hourly = 0.0;
        double halfHour = 0.0;
        for (final r in rates) {
          if (!r.enabled || r.basePrice <= 0) continue;
          if (r.durationMinutes == 60 && hourly == 0.0) hourly = r.basePrice;
          if (r.durationMinutes == 30 && halfHour == 0.0) {
            halfHour = r.basePrice;
          }
        }
        final anyWalkRate = rates.any((r) => r.enabled && r.basePrice > 0);
        // Prefer hourly; if only half-hour exists, extrapolate x2 so the
        // estimator still has a value for jobs of 1h+.
        final derivedHourly = hourly > 0 ? hourly : halfHour * 2;
        if (!mounted) return;
        setState(() {
          _providerHourlyRate = derivedHourly;
          // v23.1 part 114 — store the EXACT 30/60 rates so the estimator
          // can use them directly for posts of those specific durations
          // (au lieu de proratiser depuis hourly).
          _providerWalkRate30 = halfHour;
          _providerWalkRate60 = hourly;
          _providerHasWalkRate = anyWalkRate; // 646
          _providerRatesLoaded = true; // 646
          // 650f (30/11/2026) — le promeneur n'avait jamais sa devise : un
          // promeneur de Dallas voyait « 24 € » au lieu de « $24 » (vu à
          // l'écran). Devise du compte, sinon celle de ses tarifs.
          final cur = _walkerCurrency650(rates);
          if (cur.isNotEmpty) _providerCurrency = cur;
        });
      } else if (role == 'sitter') {
        final storage = GetStorage();
        final userProfile = storage.read<Map<String, dynamic>>(
          StorageKeys.userProfile,
        );
        final sitterId = userProfile?['id']?.toString();
        if (sitterId == null || sitterId.isEmpty) return;
        final sitterRepo = Get.isRegistered<SitterRepository>()
            ? Get.find<SitterRepository>()
            : null;
        if (sitterRepo == null) return;
        final profile = await sitterRepo.getSitterProfile(sitterId);
        // Session v17.2 — the backend wraps the sitter profile under a
        // `sitter` key (GET /sitters/:id returns `{ sitter: { hourlyRate,
        // dailyRate, weeklyRate, monthlyRate, currency, ... } }`). The
        // previous code read `profile['hourlyRate']` which was always
        // undefined, so all rates silently stayed at 0 and the price
        // estimator short-circuited on `hasAnyRate == false`. We now look
        // inside `profile['sitter']` first and fall back to the top level
        // for robustness (in case a route returns a flat shape).
        final sitterPayload = (profile['sitter'] is Map)
            ? Map<String, dynamic>.from(profile['sitter'] as Map)
            : profile;
        double n(dynamic v) => v is num
            ? v.toDouble()
            : double.tryParse(v?.toString() ?? '') ?? 0.0;
        // 646 (ZOE) — le profil public ne porte pas le tarif par visite.
        final double visit646 = await myVisitRate646(sitterRepo,
            fromProfile: n(sitterPayload['visitRate']));
        if (!mounted) return;
        setState(() {
          _providerHourlyRate = n(sitterPayload['hourlyRate']);
          _providerDailyRate = n(sitterPayload['dailyRate']);
          _providerWeeklyRate = n(sitterPayload['weeklyRate']);
          _providerMonthlyRate = n(sitterPayload['monthlyRate']);
          _providerVisitRate = visit646; // 646
          _providerRatesLoaded = true; // 646
          final cur =
              sitterPayload['currency']?.toString() ??
              sitterPayload['hourlyRateCurrency']?.toString();
          if (cur != null && cur.isNotEmpty) {
            _providerCurrency = cur.toUpperCase();
          }
        });
      }
    } catch (e) {
      AppLogger.logDebug('loadProviderRates failed: $e');
    }
  }

  // v441 — accent du rôle pour la barre « Autour de moi » : walker vert
  // (#16A34A), sitter bleu (#2563EB). Le rôle est détecté au runtime car cet
  // écran est partagé entre les deux nav wrappers.
  static const Color _kSitterAccent = Color(0xFF2B6AFD);
  static const Color _kWalkerAccent = Color(0xFF078A3C);

  bool get _isWalkerViewer {
    final role = Get.isRegistered<AuthController>()
        ? (Get.find<AuthController>().userRole.value ?? '').toLowerCase()
        : (GetStorage().read(StorageKeys.userRole) ?? '')
              .toString()
              .toLowerCase();
    return role == 'walker';
  }

  Color get _accent => _isWalkerViewer ? _kWalkerAccent : _kSitterAccent;

  /// v441 — amorce l'ancre du filtre distance sur la localisation enregistrée
  /// du profil (ville + lat/lng), comme le fait l'accueil owner. Tant que
  /// l'utilisateur n'a pas choisi une autre ville, le feed est filtré autour
  /// de chez lui. Silencieux si le profil n'a pas de coordonnées.
  void _seedAnchorFromProfile() {
    try {
      final profile =
          GetStorage().read(StorageKeys.userProfile) as Map<String, dynamic>?;
      if (profile == null) return;
      String city = '';
      String country = '';
      double? lat;
      double? lng;
      final loc = profile['location'];
      if (loc is Map) {
        city = (loc['city'] as String?)?.trim() ?? '';
        country = (loc['country'] as String?)?.trim() ?? '';
        lat =
            (loc['lat'] as num?)?.toDouble() ??
            (loc['latitude'] as num?)?.toDouble();
        lng =
            (loc['lng'] as num?)?.toDouble() ??
            (loc['longitude'] as num?)?.toDouble();
      }
      if (city.isEmpty) city = (profile['city'] as String?)?.trim() ?? '';
      if (country.isEmpty) {
        country = (profile['country'] as String?)?.trim() ?? '';
      }
      lat ??=
          (profile['lat'] as num?)?.toDouble() ??
          (profile['latitude'] as num?)?.toDouble();
      lng ??=
          (profile['lng'] as num?)?.toDouble() ??
          (profile['longitude'] as num?)?.toDouble();
      // 664 — dernière ville choisie par la personne d'abord (le téléphone la remplace s'il est localisé).
      final Zone664? last = SearchZone664.read(_isWalkerViewer ? 'walker' : 'sitter');
      if (last != null) {
        _anchorLat = last.lat;
        _anchorLng = last.lng;
        _searchCityLabel = last.label;
        return;
      }
      if (validPoint664(lat, lng)) {
        _anchorLat = lat;
        _anchorLng = lng;
      }
      final parts = [city, country].where((s) => s.isNotEmpty).toList();
      if (parts.isNotEmpty) _searchCityLabel = parts.join(', ');
    } catch (_) {
      /* noop */
    }
  }

  /// Libellé de la carte « Autour de moi » : ville choisie/profil sinon GPS.
  String _anchorCityLabel() {
    if (_searchCityLabel.isNotEmpty) return _searchCityLabel;
    return 'home_my_position'.tr;
  }

  /// Point d'ancrage effectif du filtre distance : ville choisie/profil en
  /// priorité, sinon la position GPS de l'appareil. Null si rien de connu (on
  /// n'applique alors aucun filtre distance → toutes les annonces visibles).
  ({double lat, double lng})? get _effectiveAnchor {
    if (_anchorLat != null && _anchorLng != null) {
      return (lat: _anchorLat!, lng: _anchorLng!);
    }
    if (_userPosition != null) {
      return (lat: _userPosition!.latitude, lng: _userPosition!.longitude);
    }
    return null;
  }

  /// v441 — filtre distance (Haversine via Geolocator.distanceBetween) des
  /// annonces owner autour de l'ancre « Autour de moi », dans le rayon courant.
  /// Toujours actif (le slider est en permanence visible, comme l'accueil
  /// owner). 640 : une annonce SANS coordonnées GPS reste gardée ici — c'est
  /// le serveur qui retire celles dont la ville est vraiment loin
  /// (voir [keepPostForAnchor640] et `kFeedNoCoordsStrict640`).
  // 651 (PAM) — dédoublonnage par id + tri par rôle du fil partagé :
  //  - promeneur : seulement les balades (`dog_walking`) ;
  //  - gardien : garde, garderie, visite à domicile (pas les balades) ;
  //  - autre rôle : tout (filet de sécurité).
  // Utilisé par le fil ET par le bandeau d'état du hero (défaut 6 de ZOE :
  // « Pas de demande en attente » affiché au-dessus d'une liste non vide).
  List<PostModel> _rolePrefiltered651(
      List<PostModel> combinedPosts, String currentRole) {
    final seenIds = <String>{};
    final uniquePosts = combinedPosts.where((post) {
      if (post.id.isEmpty) return true;
      if (seenIds.contains(post.id)) return false;
      seenIds.add(post.id);
      return true;
    }).toList();
    if (currentRole == 'walker') {
      return uniquePosts
          .where((p) => p.serviceTypes
              .map((t) => t.toLowerCase())
              .contains('dog_walking'))
          .toList();
    }
    if (currentRole == 'sitter') {
      // 646 — « visite à domicile » incluse (ZOE, 25/11).
      const sitterServices = <String>{
        'pet_sitting',
        'house_sitting',
        'day_care',
        'home_visit',
      };
      return uniquePosts.where((p) {
        final types = p.serviceTypes.map((t) => t.toLowerCase()).toSet();
        return types.any(sitterServices.contains);
      }).toList();
    }
    return uniquePosts;
  }

  /// 651b — id de MA candidature en attente sur [post] (null si je n'ai pas
  /// postulé). Même recherche que la carte : session, puis postId, puis
  /// empreinte des anciennes candidatures sans postId.
  /// 655 (audit ZOE n°16) — annonces où le propriétaire m'a choisi, paiement
  /// attendu : postId → prénom du propriétaire.
  final Map<String, String> _chosen655 = <String, String>{};

  /// ZOE P2 — prix de MA candidature par demande (négocié si accepté).
  final Map<String, PostPriceEstimate> _myPrice655 = <String, PostPriceEstimate>{};
  final Map<String, String> _chosenMine655 = <String, String>{};
  final Set<String> _otherChosen655 = <String>{}; // BOB 06/12
  Worker? _notifWorker655;
  AppLifecycleListener? _life655;
  Worker? _offerWorker655;
  DateTime _lastAppsLoad655 = DateTime.fromMillisecondsSinceEpoch(0);

  /// ZOE P2 — rafraîchit mes candidatures (choisi, prix accepté) à chaque
  /// notification reçue et au retour au premier plan ; 3 s au plus souvent.
  void _refreshApps655() {
    if (!mounted) return;
    final now = DateTime.now();
    if (now.difference(_lastAppsLoad655) < const Duration(seconds: 3)) return;
    _lastAppsLoad655 = now;
    _loadPendingApplications();
  }

  String? _pendingApplicationIdFor651(PostModel post) {
    final ownerId = post.owner.id.isNotEmpty ? post.owner.id : '';
    return _pendingApplicationIds[post.id] ??
        _pendingApplicationIdsByPostId[post.id] ??
        _pendingApplicationIdsByFingerprint[_buildRequestFingerprint(
          ownerId: ownerId,
          petId: _resolvePostPetId(post) ?? '',
          serviceType:
              post.serviceTypes.isNotEmpty ? post.serviceTypes.first : '',
          serviceDate: _serviceDateForPost(post),
          startDate: _startDateForPost(post),
          endDate: _endDateForPost(post),
          timeSlot: _defaultTimeSlotForPost(post),
        )];
  }

  /// 651b — demandes du fil (total) et celles où je n'ai PAS encore postulé.
  ({int total, int open}) _feedStats651(PostsController postsController) {
    final currentRole = Get.isRegistered<AuthController>()
        ? (Get.find<AuthController>().userRole.value ?? '')
        : '';
    final role = _rolePrefiltered651(<PostModel>[
      ...postsController.reservationRequests,
      ...postsController.posts,
    ], currentRole);
    final inRadius = _filterByRadius(role);
    final feed = _filterState.hasActiveFilters
        ? _applyRequestFilters(inRadius)
        : inRadius;
    // Lot 10 — une demande déjà réservée n'est plus « à proposer » : le haut
    // de l'accueil ne la compte plus (« 2 demandes · propose tes services »
    // alors que l'une était prise).
    // 663 (G3) — ni une demande où MA candidature est retenue (payée ou non) : elle est dans Réservations.
    // Avant, une demande déjà attribuée et payée restait comptée « 1 demande près de chez toi » tant que le fil
    // n'était pas relu (ma candidature n'est plus « en attente », donc elle semblait ouverte).
    final offerable =
        feed.where((p) => !p.isReserved && !_chosenMine655.containsKey(p.id)).toList();
    final open = offerable
        .where((p) => _pendingApplicationIdFor651(p) == null && !_chosen655.containsKey(p.id))
        .length;
    return (total: offerable.length, open: open);
  }

  List<PostModel> _filterByRadius(List<PostModel> source) {
    final anchor = _effectiveAnchor;
    // 664 — zone inconnue : avant, TOUTES les demandes du monde passaient. L'écran propose « Choisir ma ville ».
    if (anchor == null) return const <PostModel>[];
    final radiusKm = _radiusKm.clamp(_kMinRadiusKm, _kMaxRadiusKm);
    // 640 — Daniel, en Espagne avec un rayon de 90 km, voyait une demande du
    // Brésil : une annonce SANS coordonnées passait partout. C'est corrigé au
    // SERVEUR (il situe la ville et retire l'annonce si elle est vraiment
    // loin). Ici on la garde (`kFeedNoCoordsStrict640 = false`) : l'app ne
    // sait pas situer une ville et masquerait de vraies demandes proches.
    // Avec coordonnées : règle inchangée (Lot D — même règle que le serveur,
    // haversine, borne inclusive).
    return source.where((post) {
      return keepPostForAnchor640(
        anchorLat: anchor.lat,
        anchorLng: anchor.lng,
        postLat: post.location?.lat,
        postLng: post.location?.lng,
        postCity: post.location?.city,
        providerCity: _searchCityLabel,
        radiusKm: radiusKm.toDouble(),
      );
    }).toList();
  }

  /// v441 — barre « Autour de moi » + rayon (widget partagé). Le slider pilote
  /// le rayon du filtre distance ; le tap localisation ouvre le picker de
  /// ville. Accent = couleur du rôle (vert walker / bleu sitter).
  /// PAM-B 3110 — carte « Rayon de recherche » (maquettes) : mêmes bornes,
  /// même `_applyRadius` au relâchement que la barre « Autour de moi ».
  Widget _buildRadiusCard3110(BuildContext context) {
    return RadiusCard3110(
      tokens: HomeTokens3110.forRole(_isWalkerViewer ? 'walker' : 'sitter'),
      radiusKm: _radiusKm,
      minRadiusKm: _kMinRadiusKm,
      maxRadiusKm: _kMaxRadiusKm,
      onRadiusChanged: (_) {},
      onRadiusCommit: _applyRadius,
    );
  }

  /// Lot D — applique un rayon (relâchement du curseur, « Élargir ») : une
  /// seule reconstruction du flux, valeur entière, mémorisée par rôle.
  void _applyRadius(double km) {
    final v = clampRadiusKm(km, min: _kMinRadiusKm, max: _kMaxRadiusKm);
    if (v != _radiusKm && mounted) setState(() => _radiusKm = v);
    HomeRadiusPrefs.write(_isWalkerViewer ? 'walker' : 'sitter', v);
  }

  /// 655 — rayon replié (pastille « 50 km ») : ouvert / fermé.
  bool _radiusOpen655 = false;

  /// 08/12 (lot D) — ancre du fil des demandes : « Voir les demandes proches »
  /// et la tuile « Rayon » du tableau de bord y font défiler la page.
  final GlobalKey _feedKey0812 = GlobalKey();

  void _scrollToFeed0812() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final ctx = _feedKey0812.currentContext;
      if (ctx == null) return;
      Scrollable.ensureVisible(
        ctx,
        duration: const Duration(milliseconds: 380),
        curve: Curves.easeOutCubic,
        alignment: 0.02,
      );
    });
  }

  /// Tuile « Rayon » / « Élargir mon rayon » : ouvre le curseur du rayon
  /// (même curseur qu'avant) et l'amène à l'écran.
  void _openRadius0812() {
    if (ShortPosts655.on && !_radiusOpen655) {
      setState(() => _radiusOpen655 = true);
    }
    _scrollToFeed0812();
  }

  /// 655 — « Mes candidatures », rappel des notifications et « Ramène tes
  /// clients » : sous les annonces quand les cartes courtes sont actives.
  List<Widget> _secondaryBlocks655() => <Widget>[
        // 651 (PAM) — défaut 2 de ZOE : « Mes candidatures » (comme le
        // tableau de bord du site), avec « Un prix t'attend ».
        if (ShortPosts655.on) ...<Widget>[
          MyApplicationsEntry651(role: _isWalkerViewer ? 'walker' : 'sitter'),
          // 667 — l'air d'avant le titre de section suivant (vidéo).
          const SizedBox(height: 24),
        ],
        // 655 (PAM, lot 3) — « Ma présentation vidéo », comme le tableau de
        // bord du site (absent si la fonction est coupée).
        if (Video655Flags.on && !Video655Flags.serverOff) ...<Widget>[
          MyVideo655Block(
            key: ValueKey<String>('video655_home_${_isWalkerViewer ? 'walker' : 'sitter'}'),
            role: _isWalkerViewer ? 'walker' : 'sitter',
            bottomGap: 20,
          ),
        ],
        // 622 (PAM) — notifications non autorisées : rappel.
        NotifNudge622(role: _isWalkerViewer ? 'walker' : 'sitter'),
        // 607 NEO — « Ramène tes clients » (0 réservation) ou « Pionnier ».
        const BringClientsHomeCard607(),
        if (!ShortPosts655.on)
          MyApplicationsEntry651(role: _isWalkerViewer ? 'walker' : 'sitter'),
      ];

  /// 655 — « Autour de moi » + pastille du rayon ; 667 : titre de section,
  /// compteur en pastilles dessous (« 2 demandes », « 1 libre »).
  Widget _buildAroundMeHeader655(BuildContext context, int count, {int? free}) {
    final Color deep = D667.onTint(context, _accent);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Row(
          children: [
            const SizedBox(width: 4),
            Expanded(
              child: OneLine657(
                child: Text(
                  'home_around_me'.tr,
                  key: const ValueKey<String>('home657_around_title'),
                  maxLines: 1,
                  style: T661.title(context, 21),
                ),
              ),
            ),
            const SizedBox(width: 8),
            Semantics(
              button: true,
              label: 'pamb3110_radius_title'.tr,
              child: InkWell(
                key: const ValueKey<String>('radius655_chip'),
                borderRadius: BorderRadius.circular(22),
                onTap: () => setState(() => _radiusOpen655 = !_radiusOpen655),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(minHeight: 44),
                  child: Center(
                    widthFactor: 1,
                    child: Container(
                      height: 34,
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      decoration: BoxDecoration(
                        color: D667.tint(context, _accent),
                        borderRadius: BorderRadius.circular(17),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            Units657.text('${_radiusKm.round()} km'),
                            style: T661.bodyStrong(context, color: deep)
                                .copyWith(fontSize: 13.5, fontWeight: FontWeight.w700),
                          ),
                          const SizedBox(width: 2),
                          Icon(_radiusOpen655 ? Icons.expand_less_rounded : Icons.expand_more_rounded,
                              size: 18, color: deep),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
        Padding(
          padding: const EdgeInsets.only(left: 4),
          child: _buildAroundMeResults(context, count, free: free),
        ),
      ],
    );
  }

  /// v441 — compteur : « 2 demandes · 1 libre » (clé existante). 667 : deux
  /// pastilles, la quantité à la couleur du profil, « libre » en jaune doux.
  Widget _buildAroundMeResults(BuildContext context, int count, {int? free}) {
    // Lot 10 (BOB) — l'en-tête ne compte que les demandes encore libres :
    // le compteur dit la même chose (« 2 demandes · 1 libre »).
    final List<String> parts = aroundCountLabel655(count, free).split(' · ');
    return Wrap(
      key: const ValueKey<String>('home655_results_count'),
      spacing: 8,
      runSpacing: 6,
      children: [
        for (int i = 0; i < parts.length; i++)
          DotPill667(label: parts[i], accent: i == 0 ? _accent : D667.amber.main, dot: false),
      ],
    );
  }

  /// v441 — sheet de changement de ville. v571 : la feuille est désormais la
  /// feuille PARTAGÉE `showCityPickerSheet` (même géocodage Nominatim, même
  /// « utiliser ma position », même valeur renvoyée qu'avant, rendu modernisé).
  /// Choisir une ville fixe l'ancre + relance le filtre ; « ma position » remet
  /// l'ancre sur la position GPS de l'appareil.
  Future<void> _showAroundMeCityPicker(BuildContext context) async {
    final result = await showCityPickerSheet(
      context,
      accent: _accent,
      initialCity: _searchCityLabel,
      subtitle: 'home571_city_hint_provider'.tr,
    );
    if (result == null || !mounted) return;
    setState(() {
      _cityPicked663 = !result.useMyPosition; // 663 — une ville choisie à la main passe avant le téléphone
      if (result.useMyPosition) {
        _searchCityLabel = '';
        _anchorLat = null;
        _anchorLng = null;
        SearchZone664.clear(_isWalkerViewer ? 'walker' : 'sitter'); // 664
      } else {
        _searchCityLabel = result.city.trim();
        _anchorLat = result.lat;
        _anchorLng = result.lng;
        if (validPoint664(result.lat, result.lng)) {
          SearchZone664.write(_isWalkerViewer ? 'walker' : 'sitter',
              label: _searchCityLabel, lat: result.lat!, lng: result.lng!);
        }
      }
    });
    // 664 — « Utiliser ma position » : on relit le téléphone maintenant (la position gardée peut dater).
    if (result.useMyPosition) unawaited(_loadUserPosition());
  }

  Future<void> _loadUserPosition() async {
    try {
      final permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        final requested = await Geolocator.requestPermission();
        if (requested == LocationPermission.denied ||
            requested == LocationPermission.deniedForever) {
          AppLogger.logDebug('Location permission denied');
          return;
        }
      }

      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.medium,
          timeLimit: Duration(seconds: 10),
        ),
      );
      if (mounted) {
        setState(() => _userPosition = position);
        unawaited(_anchorOnPhone663(position)); // 663
      }
    } catch (e) {
      AppLogger.logError('Failed to load user position', error: e);
    }
  }

  /// 663 (PAM, essai de Daniel du 12/12 : « j'étais à Pego il me met Murcia ») — tant que la personne
  /// n'a pas choisi une ville elle-même, « Autour de moi » part de la position RÉELLE du téléphone, avec
  /// le nom de sa commune (avant : la position et la ville du profil, qui peuvent dater). Règle et
  /// tests : services/home_position663.dart (nearMeAnchor663, nearMeLabel663).
  bool _cityPicked663 = false;
  Future<void> _anchorOnPhone663(Position p) async {
    if (_cityPicked663) return;
    final double? km = (_anchorLat != null && _anchorLng != null)
        ? kmBetween663(_anchorLat!, _anchorLng!, p.latitude, p.longitude)
        : null;
    final String profileLabel = _searchCityLabel;
    final String city = await HomePosition663.cityAt(p.latitude, p.longitude);
    if (!mounted || _cityPicked663) return;
    setState(() {
      _anchorLat = p.latitude;
      _anchorLng = p.longitude;
      _searchCityLabel = nearMeLabel663(phoneCity: city, profileCity: profileLabel, kmProfileToPhone: km);
    });
  }

  // ==========================================================================
  // 663 (lot ACCUEIL) — nouvelle demande près de moi, messages, lignes compactes.
  // ==========================================================================

  /// Les nouvelles demandes à annoncer (signalées par le serveur depuis 24 h, de mon service, où je n'ai pas
  /// encore postulé, pas encore ouvertes sur cet appareil), la plus proche dans le temps d'abord. À lire
  /// DANS l'Obx : les listes observables sont lues ici.
  List<HomeNewRequest663> _newRequests663(PostsController postsController) {
    final signals = HomeAlerts663.signals.toList();
    if (signals.isEmpty) return const <HomeNewRequest663>[];
    final currentRole = Get.isRegistered<AuthController>()
        ? (Get.find<AuthController>().userRole.value ?? '')
        : '';
    final List<PostModel> posts = _rolePrefiltered651(<PostModel>[
      ...postsController.reservationRequests,
      ...postsController.posts,
    ], currentRole);
    final Set<String> applied = <String>{
      for (final PostModel p in posts)
        if (_pendingApplicationIdFor651(p) != null ||
            _chosen655.containsKey(p.id) ||
            _chosenMine655.containsKey(p.id))
          p.id,
    };
    return pickNewRequests663(
      signals: signals,
      posts: posts,
      appliedPostIds: applied,
      openedPostIds: HomeAlerts663.openedPostIds(),
      now: DateTime.now(),
    );
  }

  Widget _buildNewRequestAlert663(List<HomeNewRequest663> list, {required bool compact}) {
    final HomeNewRequest663 r = list.first;
    final v = newRequestView663(
      r,
      lang: Get.locale?.languageCode ?? 'fr',
      now: DateTime.now(),
      myPoint: myProfilePoint655(),
    );
    return NewRequestAlert663(
      walking: v.walking,
      lead: v.lead,
      slot: v.slot,
      price: v.price,
      distance: v.distance,
      city: v.city,
      others: list.length - 1,
      compact: compact,
      accent: _accent,
      onOpen: () => _openNewRequest663(r),
      onOthers: _scrollToFeed0812,
    );
  }

  /// « Voir la demande » : la fiche où il postule. Ouverte, la demande n'est plus « nouvelle » (elle reste
  /// dans la liste « Autour de moi ») ; au retour, candidatures et alertes sont relues.
  void _openNewRequest663(HomeNewRequest663 r) {
    HomeAlerts663.markOpened(r.postId);
    Get.to(() => NotificationPostViewScreen(post: r.post))?.then((_) {
      if (!mounted) return;
      _loadPendingApplications();
      HomeAlerts663.ping('action');
    });
  }

  /// UNE personne → son fil ; plusieurs → « Tes messages non lus » (les non-lus d'abord), puis l'onglet Chat.
  void _openUnread663(List<UnreadWriter663> writers) {
    if (writers.isEmpty) return;
    if (writers.length == 1) {
      _openWriter663(writers.first);
      return;
    }
    showUnreadSheet663(
      context,
      writers: writers,
      accent: _accent,
      onOpen: _openWriter663,
      onSeeAll: () => openMainTabOr(1, () => const SitterChatScreen()),
    );
  }

  void _openWriter663(UnreadWriter663 w) {
    Get.to(() => SitterIndividualChatScreen(
          conversationId: w.conversationId,
          contactName: w.name,
          contactImage: w.avatar,
        ))?.then((_) => HomeAlerts663.markRead(w.conversationId));
  }

  /// Les choses en attente qui ne sont PAS déjà dites par la carte « À faire » ([todo]), l'en-tête
  /// (candidature retenue, ou nouvelle demande si [alertInHero]) ou la carte des messages
  /// ([messagesAsCard]) → lignes compactes.
  List<MoreLine663> _moreLines663(
    List<ProviderWaitItem663> waits, {
    required String role,
    required Todo661? todo,
    required bool alertInHero,
    required bool messagesAsCard,
  }) {
    final String shown = todo == null
        ? ''
        : (todo.kind == TodoKind661.booking
            ? 'b_${todo.booking!.id}'
            : (todo.kind == TodoKind661.offer ? 'o_${todo.offerApp!.id}' : ''));
    final List<MoreLine663> out = <MoreLine663>[];
    for (final ProviderWaitItem663 w in waits) {
      switch (w.kind) {
        case ProviderWait663.booking:
          if (w.id == shown) continue;
          final BookingModel b = w.booking!;
          out.add(MoreLine663(
            id: w.id,
            icon: Icons.bolt_rounded,
            title: hubStatusText0812(b, w.state!, isOwner: false),
            sub: <String>[hubPetLine0812(b), hubWhenLabel0812(b)].where((String x) => x.trim().isNotEmpty).join(' · '),
            onTap: () => openTodoDetail661(b, role: role),
          ));
        case ProviderWait663.offer:
          if (w.id == shown) continue;
          final MyApplication651 a = w.offerApp!;
          out.add(MoreLine663(
            id: w.id,
            icon: Icons.payments_outlined,
            title: offerTodoTitle661(a),
            sub: offerTodoSub663(a), // 663 (D8) — échéance avec l'heure aujourd'hui / demain
            onTap: () => openOfferAnswer661(a, role: role),
            keep: true,
          ));
        case ProviderWait663.accepted:
          continue; // déjà dit par l'en-tête (« … a retenu ta candidature ! »)
        case ProviderWait663.newRequest:
          if (alertInHero) continue;
          final HomeNewRequest663 r = w.requests.first;
          final v = newRequestView663(
            r,
            lang: Get.locale?.languageCode ?? 'fr',
            now: DateTime.now(),
            myPoint: myProfilePoint655(),
          );
          out.add(MoreLine663(
            id: w.id,
            icon: Icons.notifications_active_outlined,
            title: (v.walking ? 'acc663_new_walk' : 'acc663_new_sit').tr,
            sub: <String>[
              v.lead.isNotEmpty ? v.lead : (v.slot.isNotEmpty ? v.slot : 'acc663_new_dates_tbd'.tr),
              v.price,
              v.distance,
            ].where((String x) => x.trim().isNotEmpty).join(' · '),
            onTap: () => _openNewRequest663(r),
            keep: true,
          ));
        case ProviderWait663.messages:
          if (messagesAsCard) continue;
          final t = unreadCardText663(w.unread, tr: (String k) => k.tr);
          out.add(MoreLine663(
            id: w.id,
            icon: Icons.mark_chat_unread_outlined,
            title: t.title,
            sub: t.sub,
            onTap: () => _openUnread663(w.unread),
            keep: true,
          ));
      }
    }
    return out;
  }

  List<PostModel> _applyRequestFilters(List<PostModel> source) {
    return source.where((post) {
      if (post.location == null &&
          post.startDate == null &&
          post.endDate == null &&
          post.serviceTypes.isEmpty) {
        return false;
      }

      if (_filterState.city != null && _filterState.city!.trim().isNotEmpty) {
        final city = post.location?.city ?? '';
        if (!city.toLowerCase().contains(
          _filterState.city!.trim().toLowerCase(),
        )) {
          return false;
        }
      }

      if (_filterState.serviceType != null &&
          _filterState.serviceType!.isNotEmpty) {
        final types = post.serviceTypes.map((e) => e.toLowerCase()).toList();
        if (!types.contains(_filterState.serviceType!.toLowerCase())) {
          return false;
        }
      }

      if (_filterState.dateRange != null) {
        final start = post.startDate;
        final end = post.endDate;
        if (start == null && end == null) return false;
        final postStart = start ?? end!;
        final postEnd = end ?? start!;
        final range = _filterState.dateRange!;
        if (postEnd.isBefore(range.start) || postStart.isAfter(range.end)) {
          return false;
        }
      }

      // v441 — le filtre DISTANCE n'est plus géré ici : il l'est en amont par
      // _filterByRadius (barre « Autour de moi » + rayon, source unique). On
      // ne garde dans ce dialog que les filtres ville-texte / service / dates.

      return true;
    }).toList();
  }

  static String _formatDateShort(DateTime d) {
    // 650e (ZOE, vu à l'écran : « 15 Dec → 18 Dec » dans l'app en français) —
    // le mois était écrit en anglais, en dur, pour les 9 langues.
    try {
      return DateFormat.MMMd(Get.locale?.languageCode ?? 'fr').format(d);
    } catch (_) {
      const months = 'JanFebMarAprMayJunJulAugSepOctNovDec';
      final i = (d.month - 1) * 3;
      return '${d.day} ${months.substring(i, i + 3)}';
    }
  }

  // v443 — Daniel : la cellule « Dates » n'affiche plus que la DATE ; l'heure
  // part dans une horloge sous « Service » (cf _postTimeLabel + serviceTime).
  static String? _postDateRangeLabel(PostModel post) {
    // 620 — « Dates à prévoir » / « Environ du … au … ».
    final m620 = PostDateLabel.mode620(post);
    if (m620 != null) return m620;
    // 663 (G2 + D2 du contrôle de ZOE) — promenade à heure précise : le créneau unique, écrit comme partout
    // (« Aujourd'hui · 19 h 45–20 h 45 »), heures comprises ; passe minuit : UNE balade, jamais « 12 → 13 déc. ».
    final String walk663 = walkSlotOfPost663(post);
    if (walk663.isNotEmpty) return walk663;
    final s = post.startDate;
    final e = post.endDate;
    // 650e (ZOE) — même lecture que côté propriétaire (PostDateLabel) : une
    // demande « jour seul » (minuit UTC) reculait d'UN JOUR pour un gardien à
    // l'ouest de Greenwich (Dallas, Seattle : « 14 → 17 » pour « 15 → 18 »).
    if (s != null && e != null) {
      final sl = PostDateLabel.shown650(post, s)!;
      final el = PostDateLabel.shown650(post, e)!;
      final sameDay =
          sl.year == el.year && sl.month == el.month && sl.day == el.day;
      if (sameDay) return _formatDateShort(sl);
      // 677 — la même plage que partout : « 8 → 11 janv. », insécable.
      return PostDateLabel.dateOnly(post);
    }
    if (s != null) return _formatDateShort(PostDateLabel.shown650(post, s)!);
    if (e != null) return _formatDateShort(PostDateLabel.shown650(post, e)!);
    return null;
  }

  // v443 — heure SEULE pour l'horloge sous « Service » (« 14h → 15h », « 14h »).
  // '' si aucune heure réelle (minuit).
  static String _postTimeLabel(PostModel post) {
    // 620 + 650b — pas d'heure réelle (dates à prévoir, minuit local ou UTC,
    // début = fin) : pas de ligne « Heure ».
    if (!PostDateLabel.hasRealTime(post)) return '';
    // 663 — promenade à heure précise : les heures sont déjà dans le créneau ([_postDateRangeLabel]).
    if (walkSlotOfPost663(post).isNotEmpty) return '';
    // 656 — même phrase que côté propriétaire (« à 14 h », « de 14 h à
    // 15 h ») : avant, « 14h → 15h » ici et « 14:00 → 15:00 » chez lui.
    return PostDateLabel.timePhrase656(
        post.startDate?.toLocal(), post.endDate?.toLocal());
  }

  // v20.0.19 — i18n des service types sur les cards de publication côté sitter.
  // Avant ce fix, on affichait juste `t.replaceAll('_', ' ')` → "day care",
  // "dog walking", "pet sitting" en anglais brut même en FR/ES/etc.
  // Maintenant on mappe chaque valeur canonique vers une clé i18n existante.
  static String _serviceTypesDisplay(List<String> types) {
    if (types.isEmpty) return '';
    return types.map(_localizeServiceType).toSet().join(', ');
  }

  static String _localizeServiceType(String raw) {
    final v = raw.trim().toLowerCase();
    switch (v) {
      case 'day_care':
      case 'daycare':
      case 'garderie':
        return 'choose_service_card_day_care_title'.tr;
      case 'dog_walking':
      case 'walking':
      case 'promenade':
        return 'choose_service_card_dog_walking_title'.tr;
      case 'pet_sitting':
      case 'petsitting':
        return 'service_pet_sitting'.tr;
      case 'house_sitting':
      case 'housesitting':
        return 'service_house_sitting'.tr;
      case 'overnight_stay':
      case 'overnight':
        return 'service_overnight_stay'.tr;
      case 'long_stay':
      case 'longstay':
        return 'service_long_stay'.tr;
      case 'home_visit':
      case 'homevisit':
        return 'service_home_visit'.tr;
      default:
        // Fallback : raw humanisé (avec majuscule) si la clé n'existe pas.
        return raw.replaceAll('_', ' ');
    }
  }

  /// 661 — « Suivre dans Réservations » après une candidature.
  void _track661() {
    if (_isWalkerViewer) {
      openMainTabOr(3, () => const WalkerBookingsScreen());
    } else {
      openMainTabOr(3, () => const SitterBookingsScreen());
    }
  }

  /// v16.3g — Build an earning estimate for [post] using the rates loaded by
  /// [_loadProviderRates] from the backend (walker /walkers/me/rates, sitter
  /// GET /sitters/:id). Returns null when no post dates, no usable rate, or
  /// user is not a provider.
  PostPriceEstimate? _estimateForPost(PostModel post) {
    try {
      final role = Get.isRegistered<AuthController>()
          ? (Get.find<AuthController>().userRole.value ?? '').toLowerCase()
          : '';
      if (role != 'sitter' && role != 'walker') return null;
      // 661 — prix FIXÉ par le propriétaire : c'est lui que je touche, jamais
      // le tarif de mon profil (et même avant le chargement de mes tarifs).
      final fixed661 = ownerFixedEstimate661(post);
      if (fixed661 != null) return fixed661;
      // If rates haven't loaded yet, we simply skip — the block stays hidden.
      // 646 — l'estimateur décide seul (il connaît aussi le tarif par visite) ;
      // sans le bon tarif il rend null et la carte affiche la phrase
      // « Ajoute ton prix par jour pour voir ton gain. » (_missingRateFor).
      if (!_providerRatesLoaded) return null;

      return estimatePostPrice(
        post: post,
        userRole: role,
        hourlyRate: _providerHourlyRate,
        dailyRate: _providerDailyRate,
        weeklyRate: _providerWeeklyRate,
        monthlyRate: _providerMonthlyRate,
        currency: _providerCurrency,
        // v23.1 part 114 — passe les tarifs exacts pour 30/60 min.
        walkRate30: _providerWalkRate30 > 0 ? _providerWalkRate30 : null,
        walkRate60: _providerWalkRate60 > 0 ? _providerWalkRate60 : null,
        visitRate: _providerVisitRate, // 646 — visite à domicile
        commissionRate: _providerCommissionRate613 ?? 0.20,
      );
    } catch (e) {
      AppLogger.logDebug('estimateForPost failed: $e');
      return null;
    }
  }

  /// 646 — tarif qui me MANQUE pour chiffrer [post] : 'day' | 'visit' |
  /// 'walk', ou null (j'ai ce qu'il faut, ou mes tarifs ne sont pas chargés).
  String? _missingRateFor(PostModel post) {
    if (!_providerRatesLoaded) return null;
    return missingRate646(
      post: post,
      userRole: _isWalkerViewer ? 'walker' : 'sitter',
      dailyRate: _providerDailyRate,
      weeklyRate: _providerWeeklyRate,
      monthlyRate: _providerMonthlyRate,
      visitRate: _providerVisitRate,
      hasWalkRate: _providerHasWalkRate,
    );
  }

  List<PostModel> _sortFeedPosts(List<PostModel> posts) {
    final sorted = List<PostModel>.from(posts);
    sorted.sort((a, b) {
      // 655 (audit ZOE P1 n°1) — la plus proche d'abord ; sans position,
      // après ; à égalité, la plus récente.
      if (ShortPosts655.on) {
        final da = _distanceKmTo(a), db = _distanceKmTo(b);
        if (da != null && db != null && (da - db).abs() > 0.05) return da.compareTo(db);
        if (da != null && db == null) return -1;
        if (da == null && db != null) return 1;
      }
      final cmp = a.createdAt.compareTo(b.createdAt);
      return _sortOrder == SitterFeedSortOrder.newestFirst ? -cmp : cmp;
    });
    return sorted;
  }

  static String _defaultTimeSlotForPost(PostModel post) {
    // 650e (ZOE, vu à l'écran) — une demande SANS heure (jour seul, minuit
    // UTC) partait avec le créneau « 1:00 AM » à Paris (« 6:00 PM » à Dallas) :
    // le propriétaire lisait « Créneau horaire 01:00 » sur sa réservation.
    if (!PostDateLabel.hasRealTime(post)) return 'All Day';
    final start = post.startDate?.toLocal();
    if (start != null) {
      final h24 = start.hour;
      final h12 = h24 % 12 == 0 ? 12 : h24 % 12;
      final minute = start.minute.toString().padLeft(2, '0');
      final amPm = h24 < 12 ? 'AM' : 'PM';
      return '$h12:$minute $amPm';
    }
    return 'All Day';
  }

  /// 650f (30/11/2026 — ZOE, vu à l'écran à Dallas) — le jour envoyé avec la
  /// candidature est le jour DU LIEU DE LA GARDE, plus le jour UTC : une
  /// promenade « 15 décembre, 19 h » à Dallas partait avec le 16.
  static ServiceDayFields650 _dayFieldsForPost(PostModel post) =>
      ServiceDay650.forApplication(
        start: post.startDate,
        end: post.endDate,
        bare: post.dayOnly ??
            PostDateLabel.bareDays650(post.startDate, post.endDate,
                timeFrom: post.timeFrom, timeTo: post.timeTo),
        startDay: post.startDay,
        endDay: post.endDay,
      );

  static String _serviceDateForPost(PostModel post) =>
      _dayFieldsForPost(post).serviceDate;

  static String? _startDateForPost(PostModel post) {
    return post.startDate?.toUtc().toIso8601String();
  }

  static String? _endDateForPost(PostModel post) {
    return post.endDate?.toUtc().toIso8601String();
  }

  String _normalizeIso(String? v) {
    if (v == null || v.trim().isEmpty) return '';
    final parsed = DateTime.tryParse(v);
    if (parsed == null) return v.trim();
    return parsed.toUtc().toIso8601String();
  }

  String _buildRequestFingerprint({
    required String ownerId,
    required String petId,
    required String serviceType,
    required String serviceDate,
    required String timeSlot,
    String? startDate,
    String? endDate,
  }) {
    return [
      ownerId.trim(),
      petId.trim(),
      serviceType.trim().toLowerCase(),
      _normalizeIso(serviceDate),
      _normalizeIso(startDate),
      _normalizeIso(endDate),
      timeSlot.trim().toLowerCase(),
    ].join('|');
  }

  /// v575 — audit P1-6 / P1-7 : durée de la promenade proposée à l'annonce.
  ///
  /// AVANT, la vraie durée était ÉCRASÉE : `<= 45 ? 30 : 60`. Une annonce de
  /// 90 minutes partait donc à 60, et le propriétaire payait moins que ce
  /// qu'il avait demandé (ou recevait une promenade plus courte).
  /// Désormais, dans l'ordre :
  ///   1. `walkDurationMinutes` — la durée que le propriétaire a CHOISIE
  ///      (nouveau champ de l'annonce, v575) ;
  ///   2. fin − début de l'annonce, arrondi au multiple de 15 le plus proche
  ///      et borné à 15–300 minutes (mêmes bornes que le serveur) ;
  ///   3. 30 minutes en dernier recours (annonce sans dates, comme avant).
  static int? _durationForPostService(PostModel post, String serviceType) {
    final normalized = serviceType
        .trim()
        .toLowerCase()
        .replaceAll('-', '_')
        .replaceAll(' ', '_');
    if (normalized != 'dog_walking' && normalized != 'walking') {
      return null;
    }

    return walkDurationForPost(
      chosen: post.walkDurationMinutes,
      start: post.startDate,
      end: post.endDate,
    );
  }

  /// DEEP WORK — résout l'id de l'animal à utiliser pour la demande envoyée par
  /// le prestataire. Ordre : 1) premier animal résolu de l'annonce (post.pets,
  /// le plus fiable car enrichi par le backend), 2) premier id du tableau
  /// post.petIds (multi-animaux), 3) post.petId (legacy mono-animal). Retourne
  /// null UNIQUEMENT s'il n'y a réellement aucun animal rattaché à l'annonce.
  static String? _resolvePostPetId(PostModel post) {
    if (post.pets.isNotEmpty && post.pets.first.id.trim().isNotEmpty) {
      return post.pets.first.id.trim();
    }
    if (post.petIds.isNotEmpty && post.petIds.first.trim().isNotEmpty) {
      return post.petIds.first.trim();
    }
    final single = post.petId?.trim() ?? '';
    if (single.isNotEmpty) return single;
    return null;
  }

  @override
  Widget build(BuildContext context) {
    final PostsController postsController = Get.put(PostsController());
    // Initialize SitterProfileController to call GET /sitters/{sitterId} API
    final SitterProfileController profileController = Get.put(
      SitterProfileController(),
    );

    final notificationsController = Get.isRegistered<NotificationsController>()
        ? Get.find<NotificationsController>()
        : Get.put(NotificationsController(), permanent: true);

    final String viewerRole = Get.isRegistered<AuthController>()
        ? (Get.find<AuthController>().userRole.value ?? 'sitter')
        : 'sitter';
    final HomeTokens3110 tokens3110 = HomeTokens3110.forRole(viewerRole);

    return Obx(() {
      // 651 (PAM) — défaut 6 de ZOE : le bandeau d'état ne dit « Pas de
      // demande en attente » que si le fil est VRAIMENT vide ; sinon il
      // annonce le nombre de demandes affichées dessous.
      // 651b (ZOE) — on n'invite à proposer ses services que sur les demandes
      // où il n'a pas encore postulé ; toutes postulées → « Tu as postulé ».
      final stats651 = _feedStats651(postsController);
      // 663 (G3) — lus ICI, dans l'Obx (listes observables réelles) : mes réservations et mes candidatures.
      final String role663 = viewerRole == 'walker' ? 'walker' : 'sitter';
      final List<BookingModel> bookings663 = role663 == 'walker'
          ? (Get.isRegistered<WalkerBookingsController>()
              ? Get.find<WalkerBookingsController>().bookings.toList()
              : const <BookingModel>[])
          : (Get.isRegistered<SitterBookingsController>()
              ? Get.find<SitterBookingsController>().bookings.toList()
              : const <BookingModel>[]);
      final List<MyApplication651> myApps663 = ProviderApps661.appsFor(role663);
      // 663 (G3) — « Paiement attendu » ne se dit plus dès que la réservation est payée : la carte « À faire »
      // lit la liste des réservations (relue en direct), l'en-tête lit la même, plus seulement l'état local.
      final Map<String, String> awaitPay663 =
          chosenStillAwaitingPay663(chosen: _chosen655, apps: myApps663, bookings: bookings663);
      // 655 (audit ZOE n°16) — choisi par un propriétaire, paiement attendu :
      // le haut de l'accueil le dit, plus « 1 demande près de chez toi ».
      final String? chosenName655 = awaitPay663.isNotEmpty ? awaitPay663.values.first : null;
      final hero651 = chosenName655 != null
          ? (
              title: 'post655_chosen_title'.tr.replaceAll(
                  '{name}', chosenName655.isNotEmpty ? chosenName655 : 'ux651_owner_fallback'.tr),
              subtitle: 'post655_chosen_sub'.tr,
            )
          : _otherChosen655.isNotEmpty
          // BOB 06/12 — un autre profil retenu sans paiement : on le dit
          // simplement, la candidature reste ouverte (pas de cul-de-sac).
          ? (title: 'lot10_other_title'.tr, subtitle: 'lot10_other_sub'.tr)
          : heroStatusForFeed651(total: stats651.total, open: stats651.open);
      // 663 (lot ACCUEIL) — ce qui attend le gardien / promeneur, dans l'ordre (utils/home_priority663.dart) :
      // dossier > prix à répondre > candidature retenue > nouvelle demande près de lui > messages.
      // Tout est lu ICI, dans l'Obx (listes observables réelles).
      HomeAlerts663.openedRev.value; // une demande ouverte n'est plus « nouvelle »
      final List<HomeNewRequest663> newReqs663 = _newRequests663(postsController);
      final List<ProviderWaitItem663> waits663 = providerWaits663(
        bookings: bookings663,
        providerApps: myApps663,
        accepted: awaitPay663, // 663 (G3) — recoupé avec les réservations
        newRequests: newReqs663,
        unread: HomeAlerts663.unread.toList(),
      );
      // La carte « À faire » de la 661 (dossier ou prix à répondre), montrée par ProviderHomeTodo661.
      final Todo661? todo663 = pickTodo661(isOwner: false, bookings: bookings663, providerApps: myApps663);
      // L'en-tête annonce la nouvelle demande, sauf si une candidature retenue y est déjà dite.
      final bool alertInHero663 = chosenName655 == null && newReqs663.isNotEmpty;
      final bool messagesMain663 = waits663.isNotEmpty && waits663.first.kind == ProviderWait663.messages;
      final List<MoreLine663> lines663 = _moreLines663(
        waits663,
        role: role663,
        todo: todo663,
        alertInHero: alertInHero663,
        messagesAsCard: messagesMain663,
      );
      return Scaffold(
        // PAM-B 3110 — maquettes du 31/10 : fond uni de la page, plus
        // d'AppBar (le hero porte nom, rôle, fusée et cloche), plus de motif
        // à pattes. Même RefreshIndicator, même flux de cartes dessous.
        backgroundColor: D667.page(context),
        // 650f (30/11/2026 — ZOE, vu à l'écran) — le contenu défilait sous
        // l'heure et la batterie du téléphone : un voile de la couleur de la
        // page couvre la zone de la barre d'état dès que l'on défile.
        body: HomeBackdrop667(accent: _accent, child: NotificationListener<ScrollNotification>(
          onNotification: (n) {
            if (n.depth == 0 && n.metrics.axis == Axis.vertical) {
              _scroll650.value = n.metrics.pixels;
            }
            return false;
          },
          child: Stack(children: <Widget>[
          RefreshIndicator(
            onRefresh: () async {
              // v20.0.19 — also reload rates so the "Estimation" block on
              // post cards updates when the sitter just saved new rates in
              // "Mes tarifs". Avant ce fix, _loadProviderRates ne tournait
              // qu'au initState : un sitter qui modifiait son tarif et
              // revenait sur la home voyait toujours l'ancien estimé (ou
              // pas d'estimé du tout si dailyRate était à 0).
              await Future.wait([
                postsController.refreshPosts(),
                PreMeetStore667.loadMine(),
                profileController.loadMyProfile(),
                _loadPendingApplications(),
                _loadProviderRates(),
              ]);
            },
            color: AppColors.primaryColor,
            child: SingleChildScrollView(
              physics: const AlwaysScrollableScrollPhysics(),
              // v468 — dégage le bas au-dessus du menu pleine largeur
              padding: EdgeInsets.fromLTRB(
                0,
                0,
                0,
                // 635 — le menu (pilule + patte) mesure ~100 pt : avec 84 le
                // dernier élément finissait sous la patte. Même marge que
                // l'accueil propriétaire.
                150 + appBottomInset(context),
              ),
              child: Column(
                children: [
                  // ── Hero : en-tête + bloc statut + ligne lieu ──
                  // 640 — patte en filigrane sur le hero du promeneur
                  // (peinte par-dessus, jamais tactile).
                  // 661 (PAM, 2e passe) — en-tête allégé : plus de patte en
                  // filigrane sur l'en-tête du promeneur.
                  HeroPawOverlay640(
                    show: false,
                    child: HomeHero3110(
                    role: viewerRole,
                    // 665 (Daniel, 14/12) — le changement de profil est le MÊME
                    // que chez le propriétaire : « Gardien ⌄ » / « Promeneur ⌄ »
                    // à côté du nom (la ligne « Profil actif · Changer » de la
                    // carte du dessous est retirée).
                    onRoleTap: () => showProfilesSheet0812(context),
                    bottomPadding: 20,
                    name: profileController.userName.value.isNotEmpty
                        ? profileController.userName.value
                        : 'common_user'.tr,
                    avatarUrl: profileController.profileImageUrl.value,
                    unreadCount: notificationsController.unreadCount.value,
                    onRocket: () => Get.to(() => const CoinShopScreen()),
                    onBell: () {
                      Get.to(() => const NotificationsScreen())?.then((_) {
                        notificationsController.refreshUnreadCount();
                      });
                    },
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      mainAxisSize: MainAxisSize.min,
                      children: <Widget>[
                        // 663 — une nouvelle demande de son service est à portée : le bloc d'état devient
                        // une vraie alerte (créneau, prix, distance, UN bouton). Si la carte « À faire »
                        // porte déjà le bouton principal, l'alerte est une ligne cliquable.
                        if (alertInHero663)
                          _buildNewRequestAlert663(newReqs663, compact: todo663 != null)
                        else if (kProviderHome640)
                          HeroStatusBlock640(
                            primary: tokens3110.primary,
                            title: hero651?.title ??
                                'quick_action_title_provider'.tr,
                            subtitle: hero651?.subtitle ??
                                (_isWalkerViewer
                                    ? 'pamb3110_status_sub_walker'.tr
                                    : 'pamb3110_status_sub_sitter'.tr),
                            icon: hero651 != null
                                ? Icons.notifications_active_rounded
                                : Icons.check_rounded,
                            // 641 — le gardien a aussi son dessin (chien et
                            // chat en blanc, comme la carte « Garde » du
                            // propriétaire) ; le promeneur garde la laisse.
                            deco: _isWalkerViewer
                                ? HomeDeco640.dogOnLeash
                                : HomeDeco640.dogAndCat,
                          )
                        else
                          HeroStatusBlock3110(
                            primary: tokens3110.primary,
                            title: hero651?.title ??
                                'quick_action_title_provider'.tr,
                            subtitle: hero651?.subtitle ??
                                (_isWalkerViewer
                                    ? 'pamb3110_status_sub_walker'.tr
                                    : 'pamb3110_status_sub_sitter'.tr),
                            icon: hero651 != null
                                ? Icons.notifications_active_rounded
                                : Icons.check_rounded,
                          ),
                        HeroLocationLine3110(
                          accent: _accent,
                          city: _anchorCityLabel(),
                          radiusKm: _radiusKm.round(),
                          onChange: () => _showAroundMeCityPicker(context),
                        ),
                      ],
                    ),
                  ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(D667.gutter, 18, D667.gutter, 0),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                  // v21.1.1 — Quick action bar. Le rôle EST détecté au
                  // runtime depuis GetStorage : SitterHomescreen est aussi
                  // utilisé par WalkerNavWrapper (feed partagé), donc on
                  // ne peut pas hardcoder 'sitter' sinon le walker charge
                  // les bookings du sitter (vides) et la barre reste muette.
                  // 661 (ZOE) — UNE carte « À faire » (dossier ou prix à
                  // répondre) à la place du bandeau quand une action attend ;
                  // sinon le bandeau d'avant, état neutre masqué.
                  () {
                    final r = (GetStorage().read(StorageKeys.userRole) ?? '')
                        .toString()
                        .toLowerCase();
                    if (r == 'owner') {
                      return const HomeQuickActionBar(
                          hideNeutral: true, role: 'owner');
                    }
                    return ProviderHomeTodo661(
                        role: r == 'walker' ? 'walker' : 'sitter');
                  }(),
                  // 667 — la rencontre gratuite prévue (ou à répondre).
                  MeetHome667(
                    key: ValueKey<String>('meet667_home_${_isWalkerViewer ? 'walker' : 'sitter'}'),
                    role: _isWalkerViewer ? 'walker' : 'sitter',
                    accent: _accent,
                    padding: const EdgeInsets.only(top: D667.gap),
                  ),
                  // 672 (Daniel, 21/12) — « Avis reçu » : prénom, étoiles, début du commentaire ; partie une fois vue.
                  ReviewReceived672(
                    key: ValueKey<String>('rev672_home_${_isWalkerViewer ? 'walker' : 'sitter'}'),
                    role: _isWalkerViewer ? 'walker' : 'sitter',
                    padding: const EdgeInsets.only(top: D667.gap),
                  ),
                  // 663 — « N propriétaires t'ont écrit » : la carte quand c'est la première chose à faire.
                  if (messagesMain663)
                    Padding(
                      padding: const EdgeInsets.only(top: D667.gap),
                      child: KeyedSubtree(
                        key: const ValueKey<String>('home663_main_messages'),
                        child: MessagesCard663(
                          writers: waits663.first.unread,
                          accent: _accent,
                          onOpen: () => _openUnread663(waits663.first.unread),
                        ),
                      ),
                    ),
                  // 663 — « Aussi en attente » : les autres choses à faire, une ligne chacune.
                  if (lines663.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: D667.beforeTitle - 8),
                      child: MoreLines663(
                        lines: lines663,
                        accent: _accent,
                        onSeeAll: () => openMainTabOr(
                            3,
                            () => role663 == 'walker'
                                ? const WalkerBookingsScreen()
                                : const SitterBookingsScreen()),
                      ),
                    ),
                  // 08/12 (lot D, cahier §2) — rendez-vous en priorité s'il est imminent, disponibilités ·
                  // rayon · Mes gains, et « Voir les demandes proches ».
                  // 667 — « Tableau de bord » (titre des maquettes).
                  Padding(
                    padding: const EdgeInsets.only(top: D667.beforeTitle - 8),
                    child: SectionTitle667(
                      'home667_dashboard'.tr,
                      textKey: const ValueKey<String>('home667_dashboard_title'),
                    ),
                  ),
                  Padding(
                    padding: EdgeInsets.zero,
                    child: ProviderGlanceCard0812(
                      role: _isWalkerViewer ? 'walker' : 'sitter',
                      nearbyCount: stats651.total,
                      radiusKm: _radiusKm.round(),
                      onSeeRequests: _scrollToFeed0812,
                      onRadius: _openRadius0812,
                    ),
                  ),
                  const SizedBox(height: D667.beforeTitle - 10),
                  // 622 (PAM) — notifications non autorisées : rappel pour
                  // être prévenu des demandes autour, app fermée.
                  // 655 (Daniel : « aucun souci pour trouver les annonces ») —
                  // avec les cartes courtes, les annonces viennent JUSTE sous
                  // l'en-tête ; candidatures, rappel et partage passent après.
                  if (!ShortPosts655.on) ..._secondaryBlocks655(),
                  // 672 — « Demandes à 20 km autour de toi · Changer » (seulement si une distance est choisie).
                  FeedRadiusLine672(
                    accent: _accent,
                    padding: const EdgeInsets.only(bottom: 12),
                    onChange: () => _isWalkerViewer
                        ? Get.to(() => const EditWalkerProfileScreen(focusField: ProfileFocusField.radius))
                        : Get.to(() => const EditSitterProfileScreen(focusField: ProfileFocusField.radius)),
                  ),
                  KeyedSubtree(
                    key: _feedKey0812,
                    child: Obx(() {
                    // Session v15-6 — the Sitter/Walker feed is now driven by
                    // `reservationRequests` which comes from /posts/requests
                    // (already filtered by role on the backend). The legacy
                    // combinedPosts path is kept as a fallback for safety —
                    // if reservationRequests is empty but a media post exists
                    // we still show something.
                    final combinedPosts = <PostModel>[
                      ...postsController.reservationRequests,
                      ...postsController.posts,
                    ];

                    // v23.1 part 143 — Daniel : "je veux que on vois les
                    // filtre pres de chez moi constament". Avant : quand
                    // combinedPosts.isEmpty, on retournait juste un
                    // bouton refresh, masquant TOUTE la barre de filtres
                    // (incluant le slider distance "Près de chez moi").
                    // Maintenant : on garde le spinner pendant le chargement,
                    // mais quand vide on LAISSE LE FLOW continuer pour
                    // que la barre de filtres + le slider distance restent
                    // affichés. L'empty state s'affichera plus bas (icône
                    // inbox + bouton refresh), juste sous les filtres.
                    if (postsController.isLoading.value &&
                        combinedPosts.isEmpty) {
                      // v565 — squelette de chargement (kit Réservations).
                      return BookingLoadingList(accent: _accent);
                    }
                    // Note : pas de early-return empty ici. Le flow continue
                    // avec uniquePosts/rolePrefiltered/feedPosts/sortedFeed
                    // potentiellement vides → barre de filtres visible,
                    // empty state plus bas.

                    // 651 — dédoublonnage + tri par rôle partagés avec le
                    // bandeau d'état du hero (même compte des deux côtés).
                    final currentRole = Get.isRegistered<AuthController>()
                        ? (Get.find<AuthController>().userRole.value ?? '')
                        : '';
                    final rolePrefiltered =
                        _rolePrefiltered651(combinedPosts, currentRole);

                    // v441 — filtre distance « Autour de moi » TOUJOURS appliqué
                    // (barre + slider visibles en permanence). Les autres
                    // filtres (ville texte / service / dates) du dialog
                    // s'ajoutent par-dessus quand actifs.
                    final distanceFiltered = _filterByRadius(rolePrefiltered);
                    final feedPosts = _filterState.hasActiveFilters
                        ? _applyRequestFilters(distanceFiltered)
                        : distanceFiltered;

                    final sortedFeed = _sortFeedPosts(feedPosts);
                    // v571 — même lot SANS le filtre distance : sert à
                    // proposer « Les plus proches de toi » quand le rayon
                    // courant ne laisse rien.
                    final beforeDistance = _filterState.hasActiveFilters
                        ? _applyRequestFilters(rolePrefiltered)
                        : rolePrefiltered;

                    return Column(
                      children: [
                        // v441 — barre « Autour de moi » + rayon km (maquettes
                        // 50/51, partagée avec l'accueil owner). Remplace
                        // l'ancien bouton « Près de chez moi » + l'inline
                        // slider : SOURCE UNIQUE du rayon + de l'ancre de
                        // recherche du feed. Accent vert (walker) / bleu
                        // (sitter).
                        // PAM-B 3110 — la ville est dans le hero (« Changer »),
                        // le rayon dans sa carte ; même logique de curseur.
                        if (ShortPosts655.on) ...<Widget>[
                          // 655 — compteur + rayon replié sur UNE ligne ; le
                          // curseur s'ouvre au toucher de la pastille.
                          const SizedBox(height: 4),
                          _buildAroundMeHeader655(context, sortedFeed.length,
                              free: sortedFeed.where((p) => !p.isReserved).length),
                          if (_radiusOpen655) ...<Widget>[
                            const SizedBox(height: 8),
                            _buildRadiusCard3110(context),
                          ],
                          SizedBox(height: 10.h),
                        ] else ...<Widget>[
                        const SizedBox(height: 10),
                        _buildRadiusCard3110(context),
                        const SizedBox(height: 10),
                        if (sortedFeed.isNotEmpty) ...<Widget>[
                          // Compteur « 🎯 Autour de moi · N résultats trouvés ».
                          _buildAroundMeResults(context, sortedFeed.length,
                              free: sortedFeed.where((p) => !p.isReserved).length),
                          SizedBox(height: 12.h),
                        ],
                        ],
                        if (sortedFeed.isEmpty)
                          // v571 — plus jamais d'écran vide et triste : soit on
                          // propose les annonces les plus proches hors rayon,
                          // soit on affiche le kit d'accueil (illustration +
                          // cartes d'action + rafraîchir à la couleur du rôle).
                          _buildEmptyArea(
                            context,
                            postsController: postsController,
                            currentRole: currentRole,
                            outOfRange: beforeDistance,
                          )
                        else
                          // Display all posts from API
                          ...sortedFeed.map(
                            (post) => _buildPostTile(
                              post,
                              postsController: postsController,
                              currentRole: currentRole,
                            ),
                          ),
                        SizedBox(height: ShortPosts655.on ? 6.h : 50.h),
                      ],
                    );
                  }),
                  ),
                  if (ShortPosts655.on) ...<Widget>[
                    ..._secondaryBlocks655(),
                    SizedBox(height: 50.h),
                  ],
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          StatusBarVeil650(
            scroll: _scroll650,
            color: tokens3110.pageBackground(context),
          ),
          ]),
        )),
      );
    },
    );
  }

  /// v571 — distance (km) entre l'ancre « Autour de moi » et une annonce.
  /// null si l'annonce n'a pas de coordonnées ou s'il n'y a pas d'ancre.
  double? _distanceKmTo(PostModel post) {
    final anchor = _effectiveAnchor;
    if (anchor == null) return null;
    final lat = post.location?.lat;
    final lng = post.location?.lng;
    if (lat == null || lng == null) return null;
    return haversineKm(anchor.lat, anchor.lng, lat, lng); // Lot D : même règle que le filtre
  }

  /// v571 — écran de modification du profil DU RÔLE (même écran que l'onglet
  /// Profil › « Modifier le profil »).
  void _openMyProfileEditor() {
    if (_isWalkerViewer) {
      Get.to(() => const EditWalkerProfileScreen());
    } else {
      Get.to(() => const EditSitterProfileScreen());
    }
  }

  /// v571 — ce qu'on affiche quand le feed filtré est VIDE.
  ///
  ///   · s'il existe des annonces hors rayon (avec coordonnées) → section
  ///     « Les plus proches de toi » : carte-info « Rien dans un rayon de X km »
  ///     + bouton « Élargir à Y km », puis les 10 annonces les plus proches,
  ///     chacune avec sa pastille de distance ;
  ///   · sinon → le kit d'accueil (illustration qui respire, cartes d'action,
  ///     bouton « Rafraîchir » à la couleur du rôle).
  Widget _buildEmptyArea(
    BuildContext context, {
    required PostsController postsController,
    required String currentRole,
    required List<PostModel> outOfRange,
  }) {
    if (_effectiveAnchor == null) {
      // 664 — ni téléphone localisé, ni ville : on la demande, au lieu de montrer le monde entier.
      return QuietCard3110(
        tokens: HomeTokens3110.forRole(_isWalkerViewer ? 'walker' : 'sitter'),
        title: 'zone664_where_title'.tr,
        subtitle: 'zone664_where_body_provider'.tr,
        onRefresh: () => postsController.refreshPosts(),
        rows: <QuietRow3110>[
          QuietRow3110(
            key: const ValueKey<String>('zone664_choose_city'),
            icon: Icons.location_on_outlined,
            title: 'zone664_choose_city'.tr,
            subtitle: 'zone664_choose_city_sub'.tr,
            onTap: () => _showAroundMeCityPicker(context),
          ),
        ],
      );
    }
    final nearest = <({PostModel post, double km})>[];
    bool anyTooFar617 = false;
    for (final post in outOfRange) {
      final km = _distanceKmTo(post);
      if (km == null) continue;
      // Les annonces DANS le rayon sont déjà couvertes par le feed (si elles
      // n'y sont pas, c'est un autre filtre : on ne les remonte pas ici).
      if (km <= _radiusKm) continue;
      // 617 (BOB) — jamais au-delà de la distance de candidature du serveur
      // (100 km) : avant, cette section montrait les demandes du monde entier
      // et un gardien de Busan candidatait à New York (refus « trop loin »).
      if (km > applyMaxKm663()) { // 663 — limite donnée par le serveur (250 km par défaut)
        anyTooFar617 = true;
        continue;
      }
      nearest.add((post: post, km: km));
    }
    nearest.sort((a, b) => a.km.compareTo(b.km));
    final shortlist = nearest.take(10).toList();

    if (shortlist.isEmpty) {
      if (anyTooFar617) {
        // Il existe des demandes, mais toutes trop loin : on le dit.
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            HomeTooFarCard617(accent: _accent),
            HomeEmptyKit(
              accent: _accent,
              body: 'pamb3110_in_radius'.tr.replaceAll('{n}', '0'),
              onRefresh: () => postsController.refreshPosts(),
              onCompleteProfile: _openMyProfileEditor,
              onInvite: shareFriendsInvite,
              onBoost: () => Get.to(() => const CoinShopScreen()),
            ),
          ],
        );
      }
      return HomeEmptyKit(
        accent: _accent,
        body: 'pamb3110_in_radius'.tr.replaceAll('{n}', '0'),
        onRefresh: () => postsController.refreshPosts(),
        onCompleteProfile: _openMyProfileEditor,
        onInvite: shareFriendsInvite,
        onBoost: () => Get.to(() => const CoinShopScreen()),
      );
    }

    // Plus petite valeur (arrondie au 10 km SUPÉRIEUR, bornée au max) qui
    // inclut l'annonce la plus proche.
    final suggested = ((shortlist.first.km / 10).ceil() * 10).clamp(
      _kMinRadiusKm.toInt(),
      _kMaxRadiusKm.toInt(),
    );
    final currentKm = _radiusKm.round();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        HomeRadiusHintCard(
          accent: _accent,
          currentKm: currentKm,
          suggestedKm: suggested,
          onExpand: suggested > currentKm
              ? () => _applyRadius(suggested.toDouble())
              : null,
        ),
        PoppinsText(
          text: 'home571_nearest_title'.tr,
          fontSize: 14.sp,
          fontWeight: FontWeight.w800,
          color: AppColors.textPrimary(context),
          maxLines: 2,
        ),
        SizedBox(height: 10.h),
        ...shortlist.map(
          (e) => _buildPostTile(
            e.post,
            postsController: postsController,
            currentRole: currentRole,
            // Lot 9 (BOB B) — chiffre du serveur d'abord (le même que chez le propriétaire).
            distanceKm: (e.post.distanceKm655 ?? e.km).round(),
          ),
        ),
      ],
    );
  }

  /// v571 — rendu d'UNE carte d'annonce. Extrait tel quel du `build` pour
  /// être réutilisé par la section « Les plus proches de toi » SANS dupliquer
  /// le rendu. [distanceKm] non nul ajoute la pastille « à 82 km » au-dessus.
  Widget _buildPostTile(
    PostModel post, {
    required PostsController postsController,
    required String currentRole,
    int? distanceKm,
  }) {
    // Get all image URLs from the post
    final imageUrls = post.images
        .map((img) => img.url)
        .where((url) => url.isNotEmpty)
        .toList();
    final petName = post.pets.isNotEmpty
        ? post.pets.first.petName
        : null;
    // DEEP WORK — résolution robuste du petId pour la
    // demande : on prend l'animal résolu de l'annonce en
    // priorité (post.pets), puis on retombe sur post.petIds
    // / post.petId pour les anciennes annonces où la liste
    // d'animaux sérialisée serait vide alors qu'un pet
    // existe bien. Évite le faux « annonce incomplète ».
    final petId = _resolvePostPetId(post);
    final ownerId = post.owner.id.isNotEmpty
        ? post.owner.id
        : '';
    final rawCity = post.location?.city.trim();
    final locationLabel =
        (rawCity != null && rawCity.isNotEmpty)
        ? rawCity
        : null;
    final dateRangeLabel = _postDateRangeLabel(post);
    final serviceTypesLabel = _serviceTypesDisplay(
      post.serviceTypes,
    );
    // Session v17.1 — lookup priority:
    //   1) in-session map (when the sitter just sent
    //      the request this session)
    //   2) stable post-id map (populated from
    //      application.postId — 100% reliable across
    //      logouts)
    //   3) legacy multi-field fingerprint (fallback
    //      for apps sent before v17.1 without postId).
    final pendingApplicationId = _pendingApplicationIdFor651(post);
    final isCancelMode = pendingApplicationId != null;

    // ZOE P2 — j'ai une candidature : SON prix (négocié si accepté), net pour moi.
    final priceEstimate = _myPrice655[post.id] ?? _estimateForPost(post);
    // 646 — pas de gain inventé : sans le tarif qu'il faut, une phrase simple
    // (et « Tarif à venir » une fois ma candidature partie sans prix).
    final String? missingRate = priceEstimate == null ? _missingRateFor(post) : null;
    final bool rateToCome = missingRate != null &&
        isCancelMode &&
        _rateToComePostIds.contains(post.id);
    // 661 — durée lisible et « Tu touches » (prix du propriétaire quand il le
    // fixe ; ma candidature sinon ; sinon l'estimation d'avant).
    final String duration661 = applyDuration661(
      serviceType: post.serviceTypes.isNotEmpty ? post.serviceTypes.first : '',
      walkMinutes: post.serviceTypes.isNotEmpty
          ? _durationForPostService(post, post.serviceTypes.first)
          : null,
      start: post.startDate,
      end: post.endDate,
      post: post,
    );
    final String gain661 = (priceEstimate != null && !priceEstimate.isZero && priceEstimate.net > 0)
        ? CurrencyHelper.formatCompact(priceEstimate.currency, priceEstimate.net)
        : '';
    final String gainNote661 = _myPrice655[post.id] == null && ownerFixedEstimate661(post) != null
        ? 'apply661_owner_price_note'.tr
        : '';
    final String place667 = placeSentence667(
      serviceType: post.serviceTypes.isEmpty ? null : post.serviceTypes.first,
      serviceLocation: post.serviceLocation,
      chosen: post.placeChosen667,
      ownerFirst: post.owner.name.trim().split(RegExp(r'\s+')).first,
      petTypes: post.pets.map((p) => p.category).toList(),
      petCount: post.pets.isEmpty ? 1 : post.pets.length,
    );
    final Widget card = Padding(
      padding: EdgeInsets.only(bottom: 16.h),
      child: PetPostCard(
        userName: post.owner.name,
        userEmail: '',
        // 1011 — heures de la garde en journée + « propriétaire sans voiture ».
        hoursLabel: post.hoursLabel,
        ownerNoCar: post.ownerNoCar,
        foodProvided: post.foodProvided, // 639
        userAvatar: post.owner.avatar.isNotEmpty
            ? post.owner.avatar
            : null,
        petImages: imageUrls,
        // v420 — maquette détail annonce : animaux + bio.
        pets: post.pets,
        ownerBio: post.owner.bio,
        serviceLocation: post.serviceLocation,
        placeChosen: post.placeChosen667,
        placeSentence: place667,
        meetingPoint: post.meetingPoint,
        meetingPointHidden: post.meetingPointHidden655,
        budgetLabel: post.budgetLabel,
        postBody: post.body,
        petName: petName,
        serviceTypes: serviceTypesLabel.isEmpty
            ? null
            : serviceTypesLabel,
        dateRange: dateRangeLabel,
        // v443 — heure → horloge sous « Service ».
        serviceTime: _postTimeLabel(post),
        location: locationLabel,
        isNetworkImage: imageUrls.isNotEmpty,
        likeCount: post.likesCount,
        priceEstimate: priceEstimate,
        priceHint: missingRate == null
            ? null
            : (rateToCome
                ? 'pam646_stale_card'.tr
                : gainHintKey646(missingRate).tr),
        priceHintTitle: rateToCome ? 'dates620_stale_label'.tr : null,
        onPriceHintTap: missingRate == null
            ? null
            : () => RateSheet646.openRates(
                _isWalkerViewer ? 'walker' : 'sitter', missingRate),
        viewerRole: currentRole,
        // #107 — en-tête annonce cliquable côté
        // prestataire → profil propriétaire (lecture
        // seule) avec ses animaux. Désactivé si l'owner
        // est inconnu.
        onOwnerTap: ownerId.isNotEmpty
            ? () => _openOwnerProfile(post, ownerId)
            : null,
        ownerVerified: post.owner.identityVerified, // 667 (BOB, point 8)
        // 08/12 (lot C → D) — « Écrire à [prénom] » : le même fil que depuis
        // son profil (refus serveur = l'étape qui manque, expliquée).
        onMessageOwner: ownerId.isNotEmpty
            ? () => ChatOpen0812.open(
                  context: context,
                  peerId: ownerId,
                  peerRole: 'owner',
                  peerName: post.owner.name,
                  peerAvatar: post.owner.avatar,
                  viewerRole: _isWalkerViewer ? 'walker' : 'sitter',
                  // 667 (BOB, point 2) — refus « postule d'abord » : « Voir les
                  // demandes de Camille » ouvre son profil, avec ses demandes
                  // (avant : bouton jamais proposé, impasse).
                  onApply: () => _openOwnerProfile(post, ownerId),
                )
            : null,
        // DEEP WORK — chaque animal de la bande annonce
        // est cliquable → fiche complète (même chemin que
        // « Voir les animaux »).
        onPetTap: (id) => _handleCardTap(id),
        // Session v17.1 — show the "Réservé" badge when
        // the owner has already accepted someone for
        // this post.
        isReserved: post.isReserved,
        chosenMe655: _chosenMine655[post.id], // ZOE P3
        chosenAwaitingPay0912: _chosenMine655.containsKey(post.id)
            ? _chosen655.containsKey(post.id)
            : null, // 09/12 (lot E)
        reservedProviderRole:
            post.reservedBy?.providerRole,
        // v23.1 part 116 — annonce boostée (owner a un
        // Boost actif). Affiche le ruban "🚀 URGENT".
        isOwnerBoosted: post.isOwnerBoosted,
        ownerBoostTier: post.ownerBoostTier,
        // Comments disabled on publications
        commentCount: 0,
        isLiked: postsController.isPostLiked(post.id),
        onViewPetDetails: petId != null
            ? () async => _handleCardTap(petId)
            : null,
        // v23.1.153 — Daniel : "le bouton demande
        // direct n'apparait pas". Avant : si
        // ownerId/petId/serviceTypes manquaient
        // dans le post (cas owner sans pet, ou
        // post sans serviceType), le callback
        // etait null → bouton invisible →
        // sitter/walker ne pouvait plus envoyer
        // de demande. Maintenant : on TOUJOURS
        // passe un callback (le bouton est visible)
        // et on valide les donnees a l'interieur,
        // avec snackbar explicite si quelque
        // chose manque.
        onSendRequest: () async {
          // v565 (point 25) — coordonnées obligatoires
          // avant de postuler à une annonce.
          // 655 (audit 17) — la candidature part d'abord ; les
          // coordonnées sont demandées après (kApplyFirst655).
          if (!kApplyFirst655 &&
              !await ensureContactInfo(
            context,
            role: _isWalkerViewer ? 'walker' : 'sitter',
          )) {
            return;
          }
          if (ownerId.isEmpty ||
              petId == null ||
              post.serviceTypes.isEmpty) {
            CustomSnackbar.showError(
              title: 'common_error'.tr,
              message: 'post_incomplete_for_request'.tr,
            );
            return;
          }
          if (isCancelMode) {
            await _handleCancelRequest(
              requestKey: post.id,
              applicationId: pendingApplicationId,
            );
          } else {
            await _handleSendRequest(
              requestKey: post.id,
              ownerId: ownerId,
              petId: petId,
              serviceType: post.serviceTypes.first,
              serviceDate: _serviceDateForPost(post),
              startDate: _startDateForPost(post),
              endDate: _endDateForPost(post),
              timeSlot: _defaultTimeSlotForPost(post),
              houseSittingVenue: post.houseSittingVenue,
              duration: _durationForPostService(
                post,
                post.serviceTypes.first,
              ),
              // v17.1 — forward the post id so the
              // backend stores Application.postId.
              postId: post.id,
              days: _dayFieldsForPost(post), // 650f
              allPetIds: applyPetIds655(
                <String>[...post.pets.map((p) => p.id), ...post.petIds],
                fallback: petId,
              ),
            );
            // 655 (audit 17) — envoyée : alors seulement les coordonnées.
            if (mounted &&
                (_pendingApplicationIdsByPostId[post.id] ?? '').isNotEmpty) {
              await contactAfterApply655(context,
                  role: _isWalkerViewer ? 'walker' : 'sitter');
            }
          }
        },
        // 628 (point 8) — « Envoyer la demande » laissait croire que le gardien
        // demandait quelque chose : il PROPOSE ses services au propriétaire.
        requestButtonText: isCancelMode
            ? 'request_cancel_button'.tr
            : 'apply661_apply'.tr,
        isCancelRequest: isCancelMode,
        isRequestLoading:
            _loadingStates[post.id] ?? false,
        // 661 — résumé du haut, feuille courte avant l'envoi, suivi.
        applyDuration661: duration661,
        applyGain661: gain661,
        applyGainNote661: gainNote661,
        confirmApply661: () => showApplySheet661(
          context,
          accent: _accent,
          pets: post.pets,
          service: serviceTypesLabel,
          date: dateRangeLabel ?? '',
          time: _postTimeLabel(post),
          duration: duration661,
          where: locationLabel ?? '',
          place: place667,
          gain: gain661,
          gainNote: gainNote661,
          hint: missingRate == null ? '' : gainHintKey646(missingRate).tr,
          ownerFirst: post.owner.name.trim().split(RegExp(r'\s+')).first,
          // 665 — « Proposer un autre prix » (demande datée seulement).
          postId: post.isDatesTbd ? '' : post.id,
          net665: (priceEstimate != null && priceEstimate.net > 0) ? priceEstimate.net : null,
          currency665: priceCurrency665(post, priceEstimate),
        ),
        onTrackApplication661: _track661,
        onLike: () {
          // Toggle like with optimistic update
          postsController.toggleLike(post.id);
        },
        // Comments disabled on publications
        onComment: null,
        onBlockUser: ownerId.isNotEmpty
            ? () => _handleBlockOwner(
                ownerId: ownerId,
                ownerName: post.owner.name,
              )
            : null,
        onReportPost: () =>
            _handleReportPost(postId: post.id),
        // v23.1.170 — Daniel : "quand je partage la
        // demande dune publication sa menvoi lannonce
        // de la photo corrige sur les 3 profile".
        // Sitter envoyait `shareText = post.body` sans
        // lien deep-link → WhatsApp/Telegram/Instagram
        // priorise l'image et tronque le texte. On
        // mirror le pattern owner home (l.494) : texte
        // i18n avec @link + subject traduit.
        onShare: () {
          () async {
            try {
              final petName = post.pets.isNotEmpty
                  ? post.pets.first.petName
                  : '';
              // v23.1.170 — voir home_screen.dart
              // pour le pourquoi du .com au lieu de
              // .app (domaine inexistant).
              final link =
                  'https://hopetsit.com/post/${post.id}';
              final subject = 'share_post_subject'
                  .trParams({
                    'petName': petName.isEmpty
                        ? 'HoPetSit'
                        : petName,
                  });
              final shareText = 'share_post_body'
                  .trParams({'link': link});

              final filesToShare = <XFile>[];

              if (imageUrls.isNotEmpty) {
                final tmp = await getTemporaryDirectory();
                for (
                  var i = 0;
                  i < imageUrls.length;
                  i++
                ) {
                  final imageUrl = imageUrls[i];
                  if (imageUrl.startsWith('http')) {
                    // v23.1.175 — Daniel : 14 crashes
                    // _Uri.resolve FormatException sur
                    // v169/v170. Cause : Uri.parse(url)
                    // throw si url contient espace ou
                    // caractères interdits. Fix : tryParse.
                    final uri = Uri.tryParse(imageUrl);
                    if (uri == null || !uri.hasScheme) {
                      continue;
                    }
                    final resp = await http.get(uri);
                    if (resp.statusCode == 200) {
                      final bytes = resp.bodyBytes;
                      final file = File(
                        '${tmp.path}/share_${post.id}_$i.jpg',
                      );
                      await file.writeAsBytes(bytes);
                      filesToShare.add(XFile(file.path));
                    }
                  } else {
                    // Treat as local asset path.
                    try {
                      final data = await rootBundle.load(
                        imageUrl,
                      );
                      final bytes = data.buffer
                          .asUint8List();
                      final file = File(
                        '${tmp.path}/share_${post.id}_$i.png',
                      );
                      await file.writeAsBytes(bytes);
                      filesToShare.add(XFile(file.path));
                    } catch (_) {
                      // Ignore only failed image and continue sharing others.
                    }
                  }
                }
              }

              if (filesToShare.isNotEmpty) {
                await SharePlus.instance.share(
                  ShareParams(
                    files: filesToShare,
                    text: shareText,
                    subject: subject,
                  ),
                );
              } else {
                await SharePlus.instance.share(
                  ShareParams(
                    text: shareText,
                    subject: subject,
                  ),
                );
              }
            } catch (error) {
              AppLogger.logError(
                'SitterHomescreen: share failed',
                error: error,
              );
              CustomSnackbar.showError(
                title: 'common_error'.tr,
                message: 'share_failed'.tr,
              );
            }
          }();
        },
      ),
    );
    // 655 (audit ZOE P1 n°1) — carte COURTE d'abord ; la fiche complète
    // (et toutes ses actions, inchangées) s'ouvre au toucher, en place.
    if (ShortPosts655.on) {
      final bool busy = _loadingStates[post.id] ?? false;
      if (!_expanded655.contains(post.id) && !busy) {
        final double? d = _distanceKmTo(post);
        // 655 (lot 8) — distance annoncée = profil → point affiché (comme la PawMap).
        final double? dp = providerKm655(myProfilePoint655(), post.location?.lat, post.location?.lng);
        final String pet = petName ?? '';
        final String gain = (priceEstimate != null && !priceEstimate.isZero)
            ? CurrencyHelper.formatCompact(priceEstimate.currency, priceEstimate.net)
            : '';
        return ShortPostCard655(
          postId: post.id,
          accent: _accent,
          // Lot 10 — l'animal d'abord (vignette + « Rex · Golden · 3 ans »),
          // le service en 2e ligne ; sans animal, l'ancien titre.
          title: post.pets.isNotEmpty
              ? serviceTypesLabel
              : <String>[serviceTypesLabel, pet].where((x) => x.trim().isNotEmpty).join(' · '),
          pets: post.pets,
          dates: dateRangeLabel ?? '',
          km: distanceKm ?? d?.round(),
          kmExact: dp,
          kmServer: post.distanceKm655, // lot 9 (BOB B)
          time: _postTimeLabel(post), // 661
          duration: duration661, // 661
          city: locationLabel ?? '',
          place: place667,
          gain: gain,
          hint: missingRate == null
              ? ''
              : (rateToCome ? 'pam646_stale_card'.tr : gainHintKey646(missingRate).tr),
          sent: isCancelMode,
          reserved: post.isReserved,
          boosted: post.isOwnerBoosted,
          chosenBy: _chosen655[post.id],
          keptBy: _chosenMine655[post.id], // ZOE P3
          otherChosen: _otherChosen655.contains(post.id), // BOB 06/12
          onOpen: () => setState(() => _expanded655.add(post.id)),
        );
      }
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Align(
            alignment: AlignmentDirectional.centerEnd,
            child: InkWell(
              key: ValueKey<String>('short655_close_${post.id}'),
              borderRadius: BorderRadius.circular(10.r),
              onTap: () => setState(() => _expanded655.remove(post.id)),
              child: Padding(
                padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 8.h),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    InterText(
                      text: 'cand655_close'.tr,
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                      color: AppColors.accentOn(context, _accent),
                    ),
                    Icon(Icons.keyboard_arrow_up_rounded, size: 18.sp, color: AppColors.accentOn(context, _accent)),
                  ],
                ),
              ),
            ),
          ),
          card,
        ],
      );
    }
    if (distanceKm == null) return card;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        HomeDistancePill(accent: _accent, km: distanceKm),
        card,
      ],
    );
  }

  /// 655 — annonces ouvertes en fiche complète (les autres restent courtes).
  final Set<String> _expanded655 = <String>{};

  Future<void> _handleSendRequest({
    required String requestKey,
    required String ownerId,
    required String? petId,
    required String serviceType,
    required String serviceDate,
    String? startDate,
    String? endDate,
    required String timeSlot,
    String? houseSittingVenue,
    int? duration,
    // Session v17.1 — postId of the originating Post, forwarded to the
    // backend so Application.postId is set. This is what the sitter home
    // screen uses as the stable key to decide whether to show Cancel vs
    // Send-request on each post card after a fresh login.
    String? postId,
    ServiceDayFields650? days, // 650f — jours au lieu de la garde
    List<String> allPetIds = const <String>[], // ZOE 655 — tous les animaux
  }) async {
    // Button is only enabled when petId is non-null, but guard anyway.
    if (petId == null || petId.isEmpty) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'request_pet_required'.tr,
      );
      return;
    }

    setState(() {
      _loadingStates[requestKey] = true;
    });

    try {
      // 644 — « Ajoute ta photo » : une fois par demande, jamais bloquant
      // (bouton déjà « en cours » : pas de second appui pendant la feuille).
      if (!kApplyFirst655) {
        await PhotoNudge644.maybeShow(
            (postId ?? '').isNotEmpty ? postId! : requestKey, context: context);
      }
      final sitterRepository = Get.find<SitterRepository>();
      // 646 (PAM, 25/11/2026 — ordre de Daniel) : l'app ne BLOQUE plus un
      // prestataire sans tarif. Le serveur décide : garde à la journée sans
      // prix par jour → candidature créée en « tarif à venir » ; sinon un
      // refus clair (RATE_REQUIRED, VISIT_RATE_REQUIRED…) traduit plus bas.
      // Avant : « Veuillez d'abord définir votre tarif horaire dans le
      // profil. », et le nouveau parcours n'était jamais atteint (ZOE, 25/11).
      // `basePrice` n'est qu'un champ historique : le serveur ne le lit pas
      // (il prend les tarifs du profil) ; 1.0 quand je n'en ai aucun.
      final resolvedBasePrice =
          await _resolveProviderBasePrice(sitterRepository);
      final basePrice = resolvedBasePrice > 0 ? resolvedBasePrice : 1.0;
      final normalizedService = serviceType
          .trim()
          .toLowerCase()
          .replaceAll('-', '_')
          .replaceAll(' ', '_');
      final venueForHouseSitting = normalizedService == 'house_sitting'
          ? ((houseSittingVenue == 'owners_home' ||
                    houseSittingVenue == 'sitters_home')
                ? houseSittingVenue
                : 'owners_home')
          : null;

      final response = await sitterRepository.createApplication(
        ownerId: ownerId,
        petIds: applyPetIds655(allPetIds, fallback: petId),
        serviceType: serviceType,
        houseSittingVenue: venueForHouseSitting,
        serviceDate: serviceDate,
        startDate: startDate,
        endDate: endDate,
        timeSlot: timeSlot,
        basePrice: basePrice,
        duration: duration,
        postId: postId, // v17.1 — stable post reference
        serviceDay: days?.serviceDay, // 650f
        endDay: days?.endDay,
        dayOnly: days?.dayOnly,
      );

      final application =
          response['application'] as Map<String, dynamic>? ?? const {};
      final applicationId = application['id']?.toString() ?? '';
      final duplicatePrevented = response['duplicatePrevented'] == true;
      final fingerprint = _buildRequestFingerprint(
        ownerId: ownerId,
        petId: petId,
        serviceType: serviceType,
        serviceDate: serviceDate,
        startDate: startDate,
        endDate: endDate,
        timeSlot: timeSlot,
      );
      // 646 — le serveur dit « tarif à venir » : candidature partie, sans prix.
      final bool rateToCome = isRateToCome646(response);
      // 655 (audit 17) — la photo est proposée APRÈS l'envoi (jamais avant).
      final bool sent655 = applicationId.isNotEmpty;
      if (applicationId.isNotEmpty && mounted) {
        setState(() {
          if (rateToCome) {
            _rateToComePostIds.add(requestKey);
            if (postId != null && postId.isNotEmpty) {
              _rateToComePostIds.add(postId);
            }
          }
          _pendingApplicationIds[requestKey] = applicationId;
          _pendingApplicationIdsByFingerprint[fingerprint] = applicationId;
          // v17.1 — record the stable (postId → appId) mapping so reloads
          // after logout/login resolve the Cancel button reliably.
          if (postId != null && postId.isNotEmpty) {
            _pendingApplicationIdsByPostId[postId] = applicationId;
          }
        });
      }

      if (rateToCome) {
        // 646 — « Candidature envoyée 💶 — Il manque ton prix par jour… »
        // + « Ajouter mon tarif » (ouvre Mes tarifs sur la bonne rubrique).
        if (mounted) {
          // Le bouton de la carte quitte « en cours » AVANT la feuille (sinon
          // il affiche « Annulation… » derrière elle).
          setState(() => _loadingStates[requestKey] = false);
          await RateSheet646.showSent(
            context: context,
            role: _isWalkerViewer ? 'walker' : 'sitter',
            service: serviceType, // 676 — le prix qui manque vraiment
            applicationId: applicationId,
          );
        }
      } else {
        CustomSnackbar.showSuccess(
          title: 'common_success'.tr,
          message: duplicatePrevented
              ? (response['message']?.toString() ?? 'apply661_sent_title'.tr)
              : 'apply661_sent_title'.tr,
        );
      }
      if (kApplyFirst655 && sent655 && mounted) {
        setState(() => _loadingStates[requestKey] = false);
        await PhotoNudge644.maybeShow(
            (postId ?? '').isNotEmpty ? postId! : requestKey, context: context);
      }
    } on ApiException catch (error) {
      // v575 — audit P2-3 : toutes les erreurs étaient remplacées par
      // « Échec de l'envoi de la demande », y compris celles qui disent
      // EXACTEMENT quoi corriger (durée invalide, tarif manquant, annonce
      // déjà réservée…). On affiche le message du serveur quand il existe,
      // et un message dédié pour sa propre annonce (code `OWN_POST`).
      AppLogger.logError('Failed to send request', error: error.message);
      final details = error.details;
      final code = details is Map ? (details['code'] ?? '').toString() : '';
      final serverMessage = error.message.trim();
      // 646 — refus « il manque ton tarif » : une feuille qui dit quoi faire
      // et où, avec le bouton « Ouvrir Mes tarifs » (plus la phrase anglaise
      // du serveur dans un bandeau rouge).
      if (code != 'OWN_POST' &&
          await RateSheet646.handleApplyError(
            error,
            context: mounted ? context : null,
            role: _isWalkerViewer ? 'walker' : 'sitter',
            service: serviceType,
          )) {
        return;
      }
      // 663 — refus « trop loin » : distance et limite du serveur, dans la langue de l'app.
      final far663 = tooFarText663(error);
      if (far663 != null) {
        CustomSnackbar.showError(title: far663.title, message: far663.message, cause: 'TOO_FAR');
        return;
      }
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: code == 'OWN_POST'
            ? 'fixes575_own_post'.tr
            : (serverMessage.isNotEmpty
                ? serverMessage
                : 'apply671_send_failed'.tr),
      );
    } catch (error) {
      AppLogger.logError('Failed to send request', error: error);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'apply671_send_failed'.tr,
      );
    } finally {
      if (mounted) {
        setState(() {
          _loadingStates[requestKey] = false;
        });
      }
    }
  }

  Future<void> _handleCancelRequest({
    required String requestKey,
    required String? applicationId,
  }) async {
    if (applicationId == null || applicationId.isEmpty) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'request_cancel_error'.tr,
      );
      return;
    }

    setState(() {
      _loadingStates[requestKey] = true;
    });

    try {
      final sitterRepository = Get.find<SitterRepository>();
      await sitterRepository.cancelApplicationRequest(
        applicationId: applicationId,
      );

      if (mounted) {
        setState(() {
          _pendingApplicationIds.remove(requestKey);
          _rateToComePostIds.remove(requestKey); // 646
          _pendingApplicationIdsByFingerprint.removeWhere(
            (_, id) => id == applicationId,
          );
          // v17.1 — also drop the stable post-id mapping so the button flips
          // back to "Send request" immediately.
          _pendingApplicationIdsByPostId.removeWhere(
            (_, id) => id == applicationId,
          );
        });
      }

      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'request_cancel_success'.tr,
      );
    } on ApiException catch (error) {
      AppLogger.logError('Failed to cancel request', error: error.message);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: error.message,
      );
    } catch (error) {
      AppLogger.logError('Failed to cancel request', error: error);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'request_cancel_error'.tr,
      );
    } finally {
      if (mounted) {
        setState(() {
          _loadingStates[requestKey] = false;
        });
      }
    }
  }

  Future<void> _loadPendingApplications() async {
    try {
      final sitterRepository = Get.find<SitterRepository>();
      final applications = await sitterRepository.getMyApplicationsRaw();

      if (!mounted) return;
      setState(() {
        _chosen655
          ..clear()
          ..addAll(chosenAwaitingPay655(applications));
        _myPrice655
          ..clear()
          ..addAll(myApplicationPrices655(applications));
        _chosenMine655
          ..clear()
          ..addAll(chosenMine655(applications));
        _otherChosen655
          ..clear()
          ..addAll(otherChosen655(applications));
        _pendingApplicationIdsByFingerprint.clear();
        _pendingApplicationIdsByPostId.clear();
        _rateToComePostIds.clear(); // 646
        for (final app in applications) {
          final status = (app['status']?.toString() ?? '').toLowerCase();
          if (status != 'pending') continue;

          final appId = app['id']?.toString() ?? '';
          if (appId.isEmpty) continue;

          // Session v17.1 — if the application carries a stable postId
          // reference (applications created on v17.1+ servers), record it
          // in the postId map. The card rendering code checks this first
          // before falling back to the fragile fingerprint map.
          final postIdValue = app['postId']?.toString();
          if (postIdValue != null &&
              postIdValue.isNotEmpty &&
              postIdValue != 'null') {
            _pendingApplicationIdsByPostId[postIdValue] = appId;
            // 646 — candidature en « tarif à venir » (réponse du serveur).
            if (isRateToCome646(app)) _rateToComePostIds.add(postIdValue);
          }

          final owner = app['owner'];
          final ownerId = owner is Map ? owner['id']?.toString() ?? '' : '';
          if (ownerId.isEmpty) continue;

          final petIds = app['petIds'];
          String petId = '';
          if (petIds is List && petIds.isNotEmpty) {
            petId = petIds.first?.toString() ?? '';
          }
          if (petId.isEmpty) continue;

          final serviceType = app['serviceType']?.toString() ?? '';
          final serviceDate = app['serviceDate']?.toString() ?? '';
          final startDate = app['startDate']?.toString();
          final endDate = app['endDate']?.toString();
          final timeSlot = app['timeSlot']?.toString() ?? '';
          if (serviceType.isEmpty || serviceDate.isEmpty || timeSlot.isEmpty) {
            continue;
          }

          final key = _buildRequestFingerprint(
            ownerId: ownerId,
            petId: petId,
            serviceType: serviceType,
            serviceDate: serviceDate,
            startDate: startDate,
            endDate: endDate,
            timeSlot: timeSlot,
          );
          _pendingApplicationIdsByFingerprint[key] = appId;
        }
      });
    } catch (error) {
      AppLogger.logError('Failed to load pending applications', error: error);
    }
  }

  /// Session v16-owner-walker — renamed from `_resolveSitterBasePrice`
  /// so it can cover both provider roles. When the connected user is a
  /// walker we fetch their walkRates and convert to an hourly equivalent
  /// (60-min rate, or 30-min × 2, or per-hour prorata of 90/120 slots).
  /// Otherwise the existing sitter path runs unchanged, so the large
  /// majority of calls (Sitter → annonce Owner) keep the same behaviour.
  Future<double> _resolveProviderBasePrice(
    SitterRepository sitterRepository,
  ) async {
    try {
      final storage = GetStorage();
      final userProfile = storage.read<Map<String, dynamic>>(
        StorageKeys.userProfile,
      );
      final providerId = userProfile?['id']?.toString() ?? '';
      if (providerId.isEmpty) {
        return 0;
      }

      final role = Get.isRegistered<AuthController>()
          ? (Get.find<AuthController>().userRole.value ?? '')
          : '';

      if (role == 'walker') {
        // Fetch the walker's own rate grid and normalise to an hourly
        // equivalent. We don't want to crash when walkRates is empty or
        // every entry is disabled — just return 0 and let the UI ask the
        // walker to set a rate in the profile first.
        final walkerRepository = Get.find<WalkerRepository>();
        final walker = await walkerRepository.getWalkerProfile(providerId);
        double? findRate(int minutes) {
          for (final r in walker.walkRates) {
            if (r.durationMinutes == minutes && r.enabled && r.basePrice > 0) {
              return r.basePrice;
            }
          }
          return null;
        }

        final hour = findRate(60);
        if (hour != null) return hour;
        final half = findRate(30);
        if (half != null) return half * 2;
        final ninety = findRate(90);
        if (ninety != null) return ninety * (60 / 90);
        final twoHours = findRate(120);
        if (twoHours != null) return twoHours / 2;
        return 0;
      }

      // Sitter path — /sitters/me/profile is not available in current
      // backend env; use /sitters/{id}.
      final profile = await sitterRepository.getSitterProfile(providerId);
      final data =
          profile['sitter'] as Map<String, dynamic>? ??
          profile['profile'] as Map<String, dynamic>? ??
          profile;

      final fromHourly = (data['hourlyRate'] as num?)?.toDouble();
      if (fromHourly != null && fromHourly > 0) {
        return fromHourly;
      }
      final fromDaily = (data['dailyRate'] as num?)?.toDouble();
      if (fromDaily != null && fromDaily > 0) {
        return fromDaily;
      }
      final fromWeekly = (data['weeklyRate'] as num?)?.toDouble();
      if (fromWeekly != null && fromWeekly > 0) {
        return fromWeekly;
      }
      final fromMonthly = (data['monthlyRate'] as num?)?.toDouble();
      if (fromMonthly != null && fromMonthly > 0) {
        return fromMonthly;
      }
      // 646 — le tarif PAR VISITE est un tarif (gardien « visites seulement »).
      final fromVisit = (data['visitRate'] as num?)?.toDouble();
      if (fromVisit != null && fromVisit > 0) {
        return fromVisit;
      }
      final fromRateString = double.tryParse(data['rate']?.toString() ?? '');
      if (fromRateString != null && fromRateString > 0) {
        return fromRateString;
      }
    } catch (error) {
      AppLogger.logError('Failed to resolve provider base price', error: error);
    }

    // Do not send fallback for invalid/unknown provider pricing.
    return 0;
  }

  /// #107 — ouvre le profil PROPRIÉTAIRE en lecture seule depuis l'en-tête de
  /// l'annonce. Réutilise les données déjà portées par le post (owner + pets) ;
  /// les fiches animaux sont chargées au tap d'une carte (même chemin que
  /// _handleCardTap).
  void _openOwnerProfile(PostModel post, String ownerId) {
    final rawCity = post.location?.city.trim();
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => OwnerProfileViewScreen(
          ownerId: ownerId,
          ownerName: post.owner.name,
          ownerAvatar: post.owner.avatar.isNotEmpty ? post.owner.avatar : null,
          ownerBio: post.owner.bio,
          ownerCity: (rawCity != null && rawCity.isNotEmpty) ? rawCity : null,
          pets: post.pets,
        ),
      ),
    );
  }

  /// v597 — animaux déjà ouverts (pas de 2e attente).
  static final Map<String, PetModel> _petCache = <String, PetModel>{};

  Future<void> _handleCardTap(String petId) async {
    // v597 — Daniel : « aucune attente » (accueil gardien ET promeneur, même
    // écran). Un animal déjà ouvert s'affiche tout de suite (cache mémoire,
    // rafraîchi en arrière-plan) ; sinon, fenêtre de chargement comme avant.
    final Future<PetModel> fetch =
        Get.find<PetRepository>().getPetById(petId).then((p) {
      _petCache[petId] = p;
      return p;
    });
    final cachedPet = _petCache[petId];
    if (cachedPet == null) {
    // Show loading dialog
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => Center(
        child: Container(
          padding: EdgeInsets.all(20.w),
          decoration: BoxDecoration(
            color: G662.surface(context),
            borderRadius: BorderRadius.circular(12.r),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              CircularProgressIndicator(
                valueColor: AlwaysStoppedAnimation<Color>(
                  AppColors.activeRoleAccent(), // 667 — bleu ou vert, pas rouge
                ),
              ),
              SizedBox(height: 16.h),
              InterText(
                text: 'pet_detail_loading'.tr,
                fontSize: 14.sp,
                fontWeight: FontWeight.w400,
                color: AppColors.textPrimary(context),
              ),
            ],
          ),
        ),
      ),
    );

    }

    try {
      final pet = cachedPet ?? await fetch;
      if (cachedPet != null) unawaited(fetch.then((_) {}, onError: (_) {}));

      // Close loading dialog
      if (mounted && cachedPet == null) {
        Navigator.of(context).pop();
      }

      // Map pet data to PetDetailScreen format
      final age = pet.age.isNotEmpty ? pet.age : 'label_not_available'.tr;
      final gender = 'pet_detail_gender_unknown'
          .tr; // Gender not in PetModel, using default
      // 667 (BOB) — livres et pouces aux États-Unis (Units657).
      final weight = pet.weight.isNotEmpty
          ? Units657.weight(pet.weight)
          : 'label_not_available'.tr;
      final height = pet.height.isNotEmpty
          ? Units657.height(pet.height)
          : 'label_not_available'.tr;
      // v21.1 — `color` (couleur de l'animal) supprimé de PetDetailScreen.
      final description = pet.bio.isNotEmpty
          ? pet.bio
          : 'pet_detail_no_description'.tr;

      // Get gallery images from photos
      final List<String> galleryImages = [];
      if (pet.photos.isNotEmpty) {
        for (var photo in pet.photos) {
          if (photo is Map<String, dynamic> && photo['url'] != null) {
            galleryImages.add(photo['url'].toString());
          } else if (photo is String) {
            galleryImages.add(photo);
          }
        }
      }

      // Get vaccinations
      // Lot 10 — rien de renseigné (ou masqué par le serveur) : section
      // cachée, jamais « Aucune vaccination » à la place de « non précisé ».
      final vaccinations = pet.vaccinations;

      // Get pet images array (avatar + gallery images, removing duplicates)
      final List<String> petImages = [];
      if (pet.avatar.url.isNotEmpty) {
        petImages.add(pet.avatar.url);
      }
      // Add gallery images that are different from avatar
      for (var galleryImage in galleryImages) {
        if (!petImages.contains(galleryImage)) {
          petImages.add(galleryImage);
        }
      }
      // If no images at all, use empty list (will show placeholder)

      // Get sitter profile image
      final SitterProfileController profileController =
          Get.find<SitterProfileController>();
      final sitterProfileImage = profileController.profileImageUrl.value;

      // Get owner information from pet model
      final ownerName = pet.owner?.name;
      final ownerAvatar = pet.owner?.avatar;
      // v22.1 — Bug 11c : ville propriétaire pour la page détails animal.
      final ownerCity = pet.owner?.city;
      final ownerCreatedAt = pet.owner?.createdAt;
      final ownerUpdatedAt = pet.owner?.updatedAt;

      // Get additional pet details
      final passportNumber = pet.passportNumber.isNotEmpty
          ? pet.passportNumber
          : null;
      final chipNumber = pet.chipNumber.isNotEmpty ? pet.chipNumber : null;
      final medicationAllergies = pet.medicationAllergies.isNotEmpty
          ? pet.medicationAllergies
          : null;
      final dob = pet.dob.isNotEmpty ? pet.dob : null;
      final category = pet.category.isNotEmpty ? pet.category : null;

      if (mounted) {
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (context) => PetDetailScreen(
              petName: pet.petName,
              breed: pet.breed.isNotEmpty
                  ? pet.breed
                  : 'pet_detail_breed_unknown'.tr,
              age: age,
              gender: gender,
              weight: weight,
              height: height,
              description: description,
              vaccinations: vaccinations,
              galleryImages: galleryImages,
              petImages: petImages,
              sitterProfileImage: sitterProfileImage,
              ownerName: ownerName,
              ownerAvatar: ownerAvatar,
              ownerCity: ownerCity,
              ownerCreatedAt: ownerCreatedAt,
              ownerUpdatedAt: ownerUpdatedAt,
              passportNumber: passportNumber,
              chipNumber: chipNumber,
              medicationAllergies: medicationAllergies,
              dob: dob,
              category: category,
            ),
          ),
        );
      }
    } on ApiException catch (error) {
      // Close loading dialog
      if (mounted) {
        Navigator.of(context).pop();
      }
      AppLogger.logError('Failed to load pet details', error: error.message);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: error.message,
      );
    } catch (error) {
      // Close loading dialog
      if (mounted) {
        Navigator.of(context).pop();
      }
      AppLogger.logError('Failed to load pet details', error: error);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'pet_detail_load_error'.tr,
      );
    }
  }

  Future<void> _handleBlockOwner({
    required String ownerId,
    required String ownerName,
  }) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        backgroundColor: G662.surface(dialogContext),
        title: InterText(
          text: 'block_user_title'.tr,
          fontSize: 16.sp,
          fontWeight: FontWeight.w600,
          color: AppColors.textPrimary(dialogContext),
        ),
        content: InterText(
          text: 'block_user_confirm_message'.tr.replaceAll('{name}', ownerName),
          fontSize: 14.sp,
          color: AppColors.textPrimary(dialogContext),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: InterText(
              text: 'common_cancel'.tr,
              fontSize: 14.sp,
              color: G662.soft(dialogContext),
            ),
          ),
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: InterText(
              text: 'block_user_action'.tr,
              fontSize: 14.sp,
              color: AppColors.errorColor,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    // PAM 12/10/2026 — le bouton affichait une bannière de succès SANS rien
    // bloquer (ancien stub). Branché sur la vraie API
    // (`POST /blocks`, FriendController.blockUser, 3 rôles côté serveur), puis
    // le fil est rechargé pour que les annonces de la personne disparaissent.
    final FriendController friends = Get.isRegistered<FriendController>()
        ? Get.find<FriendController>()
        : Get.put(FriendController());
    final bool ok = await friends.blockUser(
      targetUserId: ownerId,
      targetRole: 'owner',
    );
    if (!mounted) return;
    if (!ok) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'block_user_failed'.tr,
      );
      return;
    }
    CustomSnackbar.showSuccess(
      title: 'common_success'.tr,
      message: 'block_user_success'.tr,
    );
    if (Get.isRegistered<PostsController>()) {
      await Get.find<PostsController>().refreshPosts();
    }
  }

  /// v23.1 part 240 — Daniel : "deja quand la barre est a 0 sa dois
  /// mafficher uniquement les profile de 0 a 50km de chez moi et apres
  /// plus je monte plus sa safiche avec le bon kms, et sa verifie sur
  /// chaque profile et chaque barre dans owner sitter et walker". Sitter
  /// side : meme contrainte que owner home — slider min 50 km, plus de
  /// mode "toutes les distances".
  // v441 — bornes du rayon « Autour de moi » (slider 50 → 500 km). L'ancien
  // _buildInlineDistanceSlider + le StatefulWidget _InlineDistanceSlider ont
  // été supprimés : le rayon est maintenant porté par la barre partagée
  // AroundMeSearchBar (cf _buildAroundMeBar).
  // Lot D (25/09/2026) — mêmes bornes que l'accueil propriétaire (10–500 km,
  // pas de 10) : un gardien en ville veut aussi les annonces à moins de 50 km.
  static const double _kMinRadiusKm = 10.0;
  // 617 (BOB, 16/10) — plafond = distance maximale d'une candidature côté
  // serveur (100 km, décision de Daniel) : au-delà, le serveur refuse, donc
  // l'app ne propose plus (cas réel : candidatures de Busan sur New York).
  // 663 (PAM) — plus « 100 » en dur : la limite de candidature donnée par le serveur (250 km par défaut).
  static double get _kMaxRadiusKm => applyMaxKm663();
  // 663 (lot ACCUEIL — Daniel 12/12 : « notifier quand il y a une annonce à 100 km de chez moi ») — le rayon
  // par défaut de la liste est celui de l'ALERTE (100 km, avant : 50) : toute demande dont la personne a été
  // prévenue est dans « Autour de moi ». Jamais au-delà de la limite de candidature donnée par le serveur ;
  // un rayon CHOISI par la personne n'est jamais écrasé (`HomeRadiusPrefs.resolve` le rend en premier).
  static double get _kDefaultRadiusKm => defaultProviderRadiusKm663(applyMaxKm663());

  /// PAM 12/10/2026 — « Signaler » ne faisait qu'écrire une ligne de journal
  /// (stub). Il ouvre désormais le même dialogue de signalement que la fiche
  /// d'un membre et le chat (`POST /reports`, targetType `post`).
  Future<void> _handleReportPost({required String postId}) async {
    AppLogger.logUserAction('Report post pressed', data: {'postId': postId});
    if (!mounted) return;
    await ReportDialog.show(
      context: context,
      targetType: 'post',
      targetId: postId,
      postId: postId,
    );
  }
}


/// Lot 10 (BOB, 06/12) — « 2 demandes », ou « 2 demandes · 1 libre » quand
/// certaines sont déjà réservées (même chiffre que l'en-tête). Pure (hors langue).
String aroundCountLabel655(int count, int? free) {
  final String base = count == 1
      ? 'home655_requests_one'.tr
      : 'home655_requests_n'.tr.replaceAll('{n}', '$count');
  if (free == null || free >= count || free < 0) return base;
  final String f = (free == 0 ? 'lot10_free_zero' : free == 1 ? 'lot10_free_one' : 'lot10_free_n').tr.replaceAll('{n}', '$free');
  return '$base · $f';
}
