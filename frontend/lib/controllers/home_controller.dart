import 'dart:io';

import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart' show Geolocator, LocationPermission;
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/controllers/posts_controller.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/models/sitter_model.dart';
import 'package:hopetsit/models/walker_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/repositories/walker_repository.dart';
import 'package:hopetsit/services/location_service.dart';
import 'package:hopetsit/utils/home_radius_prefs.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/services/home_position663.dart' show kmBetween663;
import 'package:hopetsit/services/search_zone664.dart';

class HomeController extends GetxController with WidgetsBindingObserver {
  HomeController({
    OwnerRepository? ownerRepository,
    WalkerRepository? walkerRepository,
  })  : _ownerRepository = ownerRepository ?? Get.find<OwnerRepository>(),
        _walkerRepository = walkerRepository ??
            (Get.isRegistered<WalkerRepository>()
                ? Get.find<WalkerRepository>()
                : WalkerRepository(
                    Get.isRegistered<ApiClient>()
                        ? Get.find<ApiClient>()
                        : ApiClient(),
                  ));

  final OwnerRepository _ownerRepository;
  final WalkerRepository _walkerRepository;

  // Post state (legacy)
  final RxBool canPost = false.obs;
  final RxBool isLoading = false.obs;
  final TextEditingController postController = TextEditingController();
  final RxList<File> selectedImages = <File>[].obs;

  // Sitters
  final RxList<SitterModel> sitters = <SitterModel>[].obs;
  final RxBool isLoadingSitters = false.obs;
  // v565 — dernière erreur de chargement (sitters / walkers), vide = OK.
  // 664 — une par liste : la panne d'un onglet ne s'affiche plus dans l'autre.
  final RxString sittersError = ''.obs;
  final RxString walkersError = ''.obs;

  // Walkers (same "Promeneurs" tab layout as sitters — the Near Me slider
  // is shared with sitters via nearMeRadiusKm below).
  final RxList<WalkerModel> walkers = <WalkerModel>[].obs;
  final RxBool isLoadingWalkers = false.obs;

  // FIX #2 — Offers Near Me state
  // v23.1 part 240 — Daniel : "quand la barre est a 0 sa dois mafficher
  // uniquement les profile de 0 a 50km de chez moi et apres plus je monte
  // plus sa safiche avec le bon kms". On enforce desormais 50km minimum
  // (le slider va de 50 à 500). Le filtre est TOUJOURS actif (plus de mode
  // "toutes les distances" qui ramenait tous les sitters/walkers sans
  // limite et brouillait la lecture). Par defaut on demarre a 50.
  final RxBool offersNearMeEnabled = true.obs;
  final RxDouble nearMeRadiusKm = 50.0.obs;

  // v435 — Daniel : "Autour de moi" doit permettre de CHANGER de ville.
  // Quand l'utilisateur choisit une ville dans le picker, on stocke ici son
  // libellé + ses coordonnées. Les loaders nearby utilisent alors ce point
  // d'ancrage au lieu du GPS. Vide ⇒ comportement GPS d'origine inchangé.
  final RxString searchCity = ''.obs;
  final RxnDouble searchLat = RxnDouble();
  final RxnDouble searchLng = RxnDouble();

  /// v565 — vrai si la dernière recherche « Autour de moi » s'est ancrée sur le
  /// GPS de l'appareil (le libellé affiche alors « Ma position », pas la ville
  /// du profil : sur un téléphone loin de sa ville, le libellé mentait).
  final RxBool anchoredOnGps = false.obs;

  /// 664 — d'où vient la zone de la dernière recherche, et son nom.
  final Rx<ZoneSource664> zoneSource = ZoneSource664.phone.obs;
  final RxString zoneLabel = ''.obs;

  /// 664 — une réponse partie avant un changement de zone, de rayon ou de profil est ignorée.
  final RequestGuard664 _sittersRun664 = RequestGuard664();
  final RequestGuard664 _walkersRun664 = RequestGuard664();
  Zone664? _lastPhone664;
  DateTime? _lastPhoneAt664;

  /// v565 — point d'ancrage de la recherche : ville manuelle, sinon GPS,
  /// sinon coordonnées enregistrées du profil (avant : GPS refusé = liste
  /// vide, alors que le profil connaît la ville).
  ///
  /// 664 — ordre unique (services/search_zone664.dart) : ville choisie → téléphone → DERNIÈRE ville choisie →
  /// zone du profil → dernière demande. `zoneSource` et `zoneLabel` disent à l'écran ce qui est vraiment utilisé.
  Future<({double lat, double lng})?> _resolveAnchor(bool Function() stillCurrent) async {
    final zone = await _resolveZone664();
    if (!stillCurrent()) return null; // recherche dépassée : ni zone ni nom affichés
    zoneSource.value = zone?.source ?? ZoneSource664.none;
    zoneLabel.value = zone?.label ?? '';
    anchoredOnGps.value = zone?.source == ZoneSource664.phone;
    if (zone == null) return null;
    return (lat: zone.lat, lng: zone.lng);
  }

  Future<Zone664?> _resolveZone664() async {
    final mLat = searchLat.value;
    final mLng = searchLng.value;
    if (validPoint664(mLat, mLng)) {
      return Zone664(lat: mLat!, lng: mLng!, label: searchCity.value.trim());
    }
    Zone664? phone;
    try {
      final position = await LocationService()
          .getCurrentLocation(openSettingsIfBlocked: false); // 625 — chargement automatique : jamais les Réglages
      if (position != null) {
        phone = Zone664(lat: position.latitude, lng: position.longitude, source: ZoneSource664.phone);
        _lastPhone664 = phone;
        _lastPhoneAt664 = DateTime.now();
      }
    } catch (_) {/* GPS indisponible */}
    final known = pickZone664(phone: phone, lastPicked: SearchZone664.read('owner'), profile: _profileZone664());
    if (known != null) return known;
    // 650 (PAM) — compte créé par le parcours court : ni position accordée,
    // ni coordonnées de profil. Dernier repli : la position de SA demande la
    // plus récente (c'est là qu'il cherche un gardien), sinon les onglets
    // « Gardiens » / « Promeneurs » restaient vides.
    var fromPost = anchorFromPosts650();
    // Les demandes se chargent en même temps que l'accueil : on leur laisse
    // jusqu'à 4 s avant de conclure qu'il n'y a pas de position.
    for (var i = 0; fromPost == null && i < 8; i++) {
      if (!Get.isRegistered<PostsController>() ||
          !Get.find<PostsController>().isLoading.value) {
        break;
      }
      await Future<void>.delayed(const Duration(milliseconds: 500));
      fromPost = anchorFromPosts650();
    }
    if (fromPost == null) return null;
    return Zone664(lat: fromPost.lat, lng: fromPost.lng, source: ZoneSource664.request);
  }

  /// Zone enregistrée dans le profil actif (position + nom de la ville).
  static Zone664? _profileZone664() {
    try {
      final profile = GetStorage().read(StorageKeys.userProfile) as Map<String, dynamic>?;
      final loc = profile?['location'];
      double? lat;
      double? lng;
      String city = '';
      if (loc is Map) {
        city = (loc['city'] as String?)?.trim() ?? '';
        lat = (loc['lat'] as num?)?.toDouble();
        lng = (loc['lng'] as num?)?.toDouble();
        final coords = loc['coordinates'];
        if ((lat == null || lng == null) && coords is List && coords.length == 2) {
          lng = (coords[0] as num?)?.toDouble();
          lat = (coords[1] as num?)?.toDouble();
        }
      }
      lat ??= (profile?['latitude'] as num?)?.toDouble();
      lng ??= (profile?['longitude'] as num?)?.toDouble();
      if (city.isEmpty) city = (profile?['city'] as String?)?.trim() ?? '';
      if (!validPoint664(lat, lng)) return null;
      return Zone664(lat: lat!, lng: lng!, label: city, source: ZoneSource664.profile);
    } catch (_) {
      return null; // profil illisible
    }
  }

  /// Position de la demande la plus récente du propriétaire (null si aucune).
  static ({double lat, double lng})? anchorFromPosts650([List<PostModel>? given]) {
    try {
      var list = given;
      if (list == null) {
        if (!Get.isRegistered<PostsController>()) return null;
        final pc = Get.find<PostsController>();
        list = <PostModel>[...pc.reservationRequests, ...pc.postsWithoutMedia, ...pc.posts];
      }
      final withPlace = list
          .where((p) =>
              p.location?.lat != null &&
              p.location?.lng != null &&
              !(p.location!.lat!.abs() < 0.01 && p.location!.lng!.abs() < 0.01))
          .toList()
        ..sort((a, b) => b.createdAt.compareTo(a.createdAt));
      if (withPlace.isEmpty) return null;
      final l = withPlace.first.location!;
      return (lat: l.lat!, lng: l.lng!);
    } catch (_) {
      return null;
    }
  }

  /// Fixe une ville de recherche manuelle (depuis le picker "Autour de moi")
  /// puis relance la recherche nearby sitters + walkers autour de ce point.
  void setSearchCity(String city, double lat, double lng) {
    searchCity.value = city.trim();
    searchLat.value = lat;
    searchLng.value = lng;
    SearchZone664.write('owner', label: city, lat: lat, lng: lng); // 664 — retenue si le GPS manque plus tard
    reloadNearby664();
  }

  /// 664 — recharge gardiens ET promeneurs dans la zone et le rayon affichés. C'est la SEULE façon de
  /// recharger ces listes : la liste de tous les gardiens du monde n'est plus jamais montrée ici.
  Future<void> reloadNearby664() async {
    final r = nearMeRadiusKm.value.round();
    await Future.wait(<Future<void>>[
      loadNearbySitters(radiusKm: r),
      loadNearbyWalkers(radiusKm: r),
    ]);
  }

  /// 664 — au retour dans l'app : le téléphone a-t-il changé d'endroit (Paris → Espagne) ? Alors on relance.
  /// Sans effet quand une ville a été choisie à la main, ni plus d'une fois toutes les 2 minutes.
  Future<void> onAppResumed664() async {
    if (validPoint664(searchLat.value, searchLng.value)) return;
    final at = _lastPhoneAt664;
    if (at != null && DateTime.now().difference(at) < const Duration(minutes: 2)) return;
    final before = _lastPhone664;
    try {
      // ZOE 664 — position pas déjà autorisée : on ne demande RIEN ici. Sur Android la fenêtre système met l'app en
      // pause puis « au premier plan » : redemander à chaque retour la rouvrait juste après un refus, et tournait en
      // boucle une fois refusée pour de bon (même règle que services/home_position663.dart).
      final perm = await Geolocator.checkPermission();
      if (perm != LocationPermission.whileInUse && perm != LocationPermission.always) return;
      final p = await LocationService().getCurrentLocation(openSettingsIfBlocked: false);
      if (p == null) return;
      _lastPhoneAt664 = DateTime.now();
      if (before == null || kmBetween663(before.lat, before.lng, p.latitude, p.longitude) > 5) {
        await reloadNearby664();
      }
    } catch (_) {/* position indisponible : la liste reste telle quelle */}
  }

  /// Réinitialise la recherche sur la position GPS de l'appareil.
  void clearSearchCity() {
    searchCity.value = '';
    searchLat.value = null;
    searchLng.value = null;
    SearchZone664.clear('owner');
    reloadNearby664();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) onAppResumed664(); // 664 — Paris le matin, l'Espagne le soir
  }

  @override
  void onInit() {
    super.onInit();
    WidgetsBinding.instance.addObserver(this); // 664
    postController.addListener(_onTextChanged);
    // v23.1 part 240 — on demarre directement en mode nearby 50km plutot
    // que loadSitters() (full list sans distance). Daniel ne veut plus
    // de "toutes les distances" qui melangeait sitters loin + sans km
    // affiche sur la card.
    // Lot D (25/09/2026) — rayon retenu pour le propriétaire (appareil, sinon
    // compte), sinon 50 km : la liste repart là où l'utilisateur l'a laissée.
    nearMeRadiusKm.value = HomeRadiusPrefs.resolve('owner', min: 10, max: 500, fallback: 50);
    loadNearbySitters(radiusKm: nearMeRadiusKm.value.round());
    loadNearbyWalkers(radiusKm: nearMeRadiusKm.value.round());
  }

  @override
  void onClose() {
    WidgetsBinding.instance.removeObserver(this);
    _sittersRun664.invalidate(); // 664 — profil changé : les réponses en route ne comptent plus
    _walkersRun664.invalidate();
    postController.dispose();
    super.onClose();
  }

  void _onTextChanged() {
    canPost.value =
        postController.text.trim().isNotEmpty || selectedImages.isNotEmpty;
  }

  /// FIX #2 — Toggle "Offers Near Me": uses GPS to filter nearby sitters
  Future<void> toggleOffersNearMe(BuildContext context) async {
    if (offersNearMeEnabled.value) {
      // 664 — « désactiver » ramenait la liste du monde entier : on garde la zone.
      await loadNearbySitters(radiusKm: nearMeRadiusKm.value.round());
      return;
    }
    await loadNearbySitters(radiusKm: nearMeRadiusKm.value.round());
  }

  /// FIX #2 — Load sitters filtered by GPS distance radius
  /// v23.1 part 240 — Daniel : "deja quand la barre est a 0 sa dois
  /// mafficher uniquement les profile de 0 a 50km de chez moi". On
  /// supprime le fallback-to-full quand la liste nearby est vide :
  /// c'etait la cause du "je vois witoulek a 250km dans le filtre 120km"
  /// (le backend ne renvoyait personne → on ramenait toute la base
  /// sans aucun filtre). Desormais : liste vide assumee, l'UI affiche
  /// un empty state.
  Future<void> loadNearbySitters({required int radiusKm}) async {
    final int run = _sittersRun664.start();
    isLoadingSitters.value = true;
    sittersError.value = '';
    try {
      // v565 — ancre : ville manuelle > GPS > dernière ville choisie > profil.
      final anchor = await _resolveAnchor(() => _sittersRun664.isCurrent(run));
      if (!_sittersRun664.isCurrent(run)) return;
      if (anchor == null) {
        sitters.clear();
        return;
      }
      final list = await _ownerRepository.getNearbySitters(
        lat: anchor.lat,
        lng: anchor.lng,
        radiusInMeters: radiusKm * 1000,
      );
      if (!_sittersRun664.isCurrent(run)) return; // zone changée pendant l'attente
      sitters.assignAll(list);
      offersNearMeEnabled.value = true;
      nearMeRadiusKm.value = radiusKm.toDouble();
    } catch (error) {
      if (!_sittersRun664.isCurrent(run)) return;
      AppLogger.logError('Failed to load nearby sitters', error: error);
      // 664 — une panne n'est pas « aucun profil » : l'écran propose « Réessayer ».
      sittersError.value = error is ApiException && error.message.isNotEmpty ? error.message : 'v565_bk_error_generic'.tr;
      sitters.clear();
    } finally {
      if (_sittersRun664.isCurrent(run)) isLoadingSitters.value = false;
    }
  }

  // ==========================================================================
  // Walkers (Promeneurs) — same UX as sitters: full list by default, optional
  // Near Me filter reusing the same radius slider.
  // ==========================================================================

  /// Loads walkers filtered by GPS distance radius.
  /// v23.1 part 240 — meme fix que loadNearbySitters : on supprime le
  /// fallback-to-full quand la liste est vide (root cause "barre deconne
  /// regarde le profil est a + de 250 kms"). Liste vide assumee.
  Future<void> loadNearbyWalkers({required int radiusKm}) async {
    final int run = _walkersRun664.start();
    isLoadingWalkers.value = true;
    walkersError.value = '';
    try {
      final anchor = await _resolveAnchor(() => _walkersRun664.isCurrent(run));
      if (!_walkersRun664.isCurrent(run)) return;
      if (anchor == null) {
        walkers.clear();
        return;
      }
      final list = await _walkerRepository.getNearbyWalkers(
        lat: anchor.lat,
        lng: anchor.lng,
        radiusInMeters: radiusKm * 1000,
      );
      if (!_walkersRun664.isCurrent(run)) return;
      walkers.assignAll(list);
    } catch (error) {
      if (!_walkersRun664.isCurrent(run)) return;
      AppLogger.logError('Failed to load nearby walkers', error: error);
      walkersError.value = error is ApiException && error.message.isNotEmpty ? error.message : 'v565_bk_error_generic'.tr;
      walkers.clear();
    } finally {
      if (_walkersRun664.isCurrent(run)) isLoadingWalkers.value = false;
    }
  }

  /// Blocks a sitter
  Future<void> blockSitter(String sitterId) async {
    try {
      await _ownerRepository.blockSitter(sitterId: sitterId);
      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'snackbar_text_sitter_blocked_successfully',
      );
    } on ApiException catch (error) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: error.message,
      );
    } catch (error) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'common_error_generic'.tr,
      );
    }
  }
}
