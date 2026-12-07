import 'dart:io';

import 'package:flutter/material.dart';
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
import 'package:hopetsit/services/app_log655.dart';

class HomeController extends GetxController {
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
  final RxString lastError = ''.obs;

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

  /// v565 — point d'ancrage de la recherche : ville manuelle, sinon GPS,
  /// sinon coordonnées enregistrées du profil (avant : GPS refusé = liste
  /// vide, alors que le profil connaît la ville).
  Future<({double lat, double lng})?> _resolveAnchor() async {
    final mLat = searchLat.value;
    final mLng = searchLng.value;
    if (mLat != null && mLng != null) {
      anchoredOnGps.value = false;
      return (lat: mLat, lng: mLng);
    }
    try {
      final position = await LocationService()
          .getCurrentLocation(openSettingsIfBlocked: false); // 625 — chargement automatique : jamais les Réglages
      if (position != null) {
        anchoredOnGps.value = true;
        return (lat: position.latitude, lng: position.longitude);
      }
    } catch (_) {/* GPS indisponible */}
    try {
      final profile = GetStorage().read(StorageKeys.userProfile) as Map<String, dynamic>?;
      final loc = profile?['location'];
      double? lat;
      double? lng;
      if (loc is Map) {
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
      if (lat != null && lng != null) {
        anchoredOnGps.value = false;
        return (lat: lat, lng: lng);
      }
    } catch (_) {/* profil illisible */}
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
    if (fromPost != null) {
      anchoredOnGps.value = false;
      return fromPost;
    }
    return null;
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
    final r = nearMeRadiusKm.value.round();
    loadNearbySitters(radiusKm: r);
    loadNearbyWalkers(radiusKm: r);
  }

  /// Réinitialise la recherche sur la position GPS de l'appareil.
  void clearSearchCity() {
    searchCity.value = '';
    searchLat.value = null;
    searchLng.value = null;
    final r = nearMeRadiusKm.value.round();
    loadNearbySitters(radiusKm: r);
    loadNearbyWalkers(radiusKm: r);
  }

  @override
  void onInit() {
    super.onInit();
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
    postController.dispose();
    super.onClose();
  }

  void _onTextChanged() {
    canPost.value =
        postController.text.trim().isNotEmpty || selectedImages.isNotEmpty;
  }

  /// Loads all sitters (default, no location filter)
  Future<void> loadSitters() async {
    isLoadingSitters.value = true;
    lastError.value = '';
    offersNearMeEnabled.value = false;
    try {
      final sittersList = await _ownerRepository.getSitters();
      sitters.assignAll(sittersList);
    } on ApiException catch (error) {
      AppLogger.logError('Failed to load sitters', error: error.message);
      AppLog655.error('LOAD_FAILED', screen: 'reservations', error: error);
      lastError.value = error.message;
      sitters.clear();
    } catch (error) {
      AppLogger.logError('Failed to load sitters', error: error);
      AppLog655.error('LOAD_FAILED', screen: 'reservations', error: error);
      lastError.value = 'v565_bk_error_generic'.tr;
      sitters.clear();
    } finally {
      isLoadingSitters.value = false;
    }
  }

  /// FIX #2 — Toggle "Offers Near Me": uses GPS to filter nearby sitters
  Future<void> toggleOffersNearMe(BuildContext context) async {
    if (offersNearMeEnabled.value) {
      // Turn off → reload all sitters
      await loadSitters();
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
    isLoadingSitters.value = true;
    try {
      // v565 — ancre : ville manuelle > GPS > coordonnées du profil.
      final anchor = await _resolveAnchor();
      if (anchor == null) {
        sitters.clear();
        return;
      }
      final list = await _ownerRepository.getNearbySitters(
        lat: anchor.lat,
        lng: anchor.lng,
        radiusInMeters: radiusKm * 1000,
      );
      sitters.assignAll(list);
      offersNearMeEnabled.value = true;
      nearMeRadiusKm.value = radiusKm.toDouble();
    } on ApiException catch (error) {
      AppLogger.logError('Failed to load nearby sitters', error: error.message);
      sitters.clear();
    } catch (error) {
      AppLogger.logError('Failed to load nearby sitters', error: error);
      sitters.clear();
    } finally {
      isLoadingSitters.value = false;
    }
  }

  // ==========================================================================
  // Walkers (Promeneurs) — same UX as sitters: full list by default, optional
  // Near Me filter reusing the same radius slider.
  // ==========================================================================

  /// Loads all walkers (default, no location filter).
  Future<void> loadWalkers() async {
    isLoadingWalkers.value = true;
    lastError.value = '';
    try {
      final list = await _walkerRepository.getAllWalkers();
      walkers.assignAll(list);
    } on ApiException catch (error) {
      AppLogger.logError('Failed to load walkers', error: error.message);
      AppLog655.error('LOAD_FAILED', screen: 'reservations', error: error);
      lastError.value = error.message;
      walkers.clear();
    } catch (error) {
      AppLogger.logError('Failed to load walkers', error: error);
      AppLog655.error('LOAD_FAILED', screen: 'reservations', error: error);
      lastError.value = 'v565_bk_error_generic'.tr;
      walkers.clear();
    } finally {
      isLoadingWalkers.value = false;
    }
  }

  /// Loads walkers filtered by GPS distance radius.
  /// v23.1 part 240 — meme fix que loadNearbySitters : on supprime le
  /// fallback-to-full quand la liste est vide (root cause "barre deconne
  /// regarde le profil est a + de 250 kms"). Liste vide assumee.
  Future<void> loadNearbyWalkers({required int radiusKm}) async {
    isLoadingWalkers.value = true;
    try {
      // v565 — ancre : ville manuelle > GPS > coordonnées du profil.
      final anchor = await _resolveAnchor();
      if (anchor == null) {
        walkers.clear();
        return;
      }
      final list = await _walkerRepository.getNearbyWalkers(
        lat: anchor.lat,
        lng: anchor.lng,
        radiusInMeters: radiusKm * 1000,
      );
      walkers.assignAll(list);
    } on ApiException catch (error) {
      AppLogger.logError('Failed to load nearby walkers', error: error.message);
      walkers.clear();
    } catch (error) {
      AppLogger.logError('Failed to load nearby walkers', error: error);
      walkers.clear();
    } finally {
      isLoadingWalkers.value = false;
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
