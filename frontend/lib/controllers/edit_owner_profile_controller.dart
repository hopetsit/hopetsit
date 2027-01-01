import 'dart:io';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:image_picker/image_picker.dart';
import 'package:hopetsit/views/profile/widgets/profile_about_fields.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/controllers/profile_controller.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/repositories/user_repository.dart';
import 'package:hopetsit/utils/street_address665.dart';
import 'package:hopetsit/utils/postal_code2310.dart';
import 'package:hopetsit/utils/date_slash_formatter.dart'
    show parseDdMmYyyy, ageInYears;
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/pick_image657.dart';
import 'package:hopetsit/utils/profile_completion.dart'
    show splitPersonName, joinPersonName;
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/profile/widgets/phone_prefix_helper.dart';
import 'package:hopetsit/utils/name_reserved676.dart';
import 'package:hopetsit/utils/server_error_message.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/services/location_service.dart';
import 'package:hopetsit/widgets/city_location_picker.dart'
    show markCityPicked610;
import 'package:hopetsit/services/app_log655.dart';

class EditOwnerProfileController extends GetxController {
  EditOwnerProfileController({
    UserRepository? userRepository,
    GetStorage? storage,
  }) : _userRepository =
           userRepository ??
           (Get.isRegistered<UserRepository>()
               ? Get.find<UserRepository>()
               : throw Exception(
                   'UserRepository not registered. Please ensure setupDependencies() is called.',
                 )),
       _storage = storage ?? GetStorage();

  final UserRepository _userRepository;
  final GetStorage _storage;

  // Form key and controllers
  final formKey = GlobalKey<FormState>();
  final nameController = TextEditingController();
  // v575 — « dans mon profil j'ai que "nom" et pas "nom et prénom" ».
  // `nameController` reste alimenté (compatibilité) mais c'est désormais
  // « Prénom » + « Nom » qui sont saisis et envoyés.
  final firstNameController = TextEditingController();
  final lastNameController = TextEditingController();
  final emailController = TextEditingController();
  final phoneController = TextEditingController();
  final addressController = TextEditingController();
  final locationController = TextEditingController();
  /// 619 (PAM, ordre de Daniel 23/10) — code postal du compte : le serveur
  /// place le compte au code postal (plus au centre-ville) et renvoie la
  /// position ; la PawMap suit sans redémarrer.
  final postalCodeController = TextEditingController();
  /// Pays ISO-2 du compte (pour le clavier du code postal et le géocodage).
  final RxString profileCountry = ''.obs;
  final bioController = TextEditingController();
  final languageController = TextEditingController();
  // v575 — « Langues parlées » : même sélecteur que gardien/promeneur (le
  // propriétaire avait un champ texte libre, confondu avec « Langue de
  // l'app »). Source de vérité ; `languageController` reste synchronisé
  // (join « , ») pour l'API, dont le champ `language` est un texte libre.
  final RxList<String> selectedLanguages = <String>[].obs;
  // v426 — synchro inscription↔profil : champs collectés par le wizard owner
  // (date de naissance + préférences de recherche : services + rayon).
  final dobController = TextEditingController();
  final RxList<String> searchServices = <String>[].obs;
  final RxString searchRadius = '20'.obs;

  // Observable state
  final Rx<File?> profileImage = Rx<File?>(null);
  final RxBool isLoading = false.obs;
  final RxBool isFetching = false.obs;
  // v565 — point 39 : message d'erreur de chargement (état « Réessayer »
  // de l'écran) ; vide = chargement OK.
  final RxString loadError = ''.obs;
  final RxBool isUploadingImage = false.obs;
  final RxString currentAvatarUrl = ''.obs;
  final RxString selectedCountryCode = ''.obs;
  final RxString _currentUserId = ''.obs;

  // Location state (mirrors SignUpController)
  final LocationService _locationService = LocationService();
  final RxBool isGettingLocation = false.obs;
  final Rxn<double> userLatitude = Rxn<double>();
  final Rxn<double> userLongitude = Rxn<double>();
  final RxString userCity = ''.obs;

  final ImagePicker _picker = ImagePicker();

  @override
  void onInit() {
    super.onInit();
    loadProfileData();
  }

  @override
  void onClose() {
    nameController.dispose();
    firstNameController.dispose();
    lastNameController.dispose();
    emailController.dispose();
    phoneController.dispose();
    addressController.dispose();
    locationController.dispose();
    bioController.dispose();
    languageController.dispose();
    dobController.dispose();
    super.onClose();
  }

  /// Loads the current sitter's profile data into the form.
  /// Uses GET /sitters/{id} to fetch the logged-in sitter's profile.
  Future<void> loadProfileData() async {
    isFetching.value = true;
    loadError.value = '';

    try {
      final userProfile = _storage.read<Map<String, dynamic>>(
        StorageKeys.userProfile,
      );

      // Use GET /users/me/profile to fetch current owner's profile
      final response = await _userRepository.getMyProfile();

      // Extract profile data from response
      // The response structure is flat with all fields at the root level
      final profileData =
          response['profile'] as Map<String, dynamic>? ?? response;

      // Capture current user id for update calls
      _currentUserId.value =
          profileData['id']?.toString() ?? userProfile?['id']?.toString() ?? '';

      // Populate form fields
      nameController.text = profileData['name']?.toString() ?? '';
      // v575 — prénom / nom : renvoyés par le serveur, dérivés de `name` pour
      // un compte antérieur (1er mot = prénom, le reste = nom).
      final nameParts = splitPersonName(
        nameController.text,
        firstName: profileData['firstName']?.toString() ?? '',
        lastName: profileData['lastName']?.toString() ?? '',
      );
      firstNameController.text = nameParts.firstName;
      lastNameController.text = nameParts.lastName;
      emailController.text = profileData['email']?.toString() ?? '';
      // v565 — point 12 : indicatif = stocké, sinon déduit du PAYS du compte,
      // sinon extrait du numéro ; le champ n'affiche que le numéro national.
      final rawMobile = profileData['mobile']?.toString() ??
          profileData['phone']?.toString() ??
          '';
      selectedCountryCode.value = PhonePrefix.resolveDial(
        storedCode: profileData['countryCode']?.toString(),
        countryIso: profileData['country']?.toString(),
        rawMobile: rawMobile,
      );
      // 619 — code postal + pays du compte.
      postalCodeController.text = (profileData['postalCode'] ?? '').toString();
      profileCountry.value = (profileData['country'] ?? '').toString().toUpperCase();
      phoneController.text =
          PhonePrefix.nationalNumber(rawMobile, selectedCountryCode.value);

      // Address + location handling
      // Backend returns location as an object, e.g.:
      // \"location\": { \"type\": \"Point\", \"coordinates\": [...], \"city\": \"Islamabad\" }
      // We want to render address like: \"{address}, {location.city}\" without brackets.
      final rawAddress = profileData['address']?.toString() ?? '';
      final rawLocation = profileData['location'];
      String city = '';
      if (rawLocation is Map<String, dynamic>) {
        city = rawLocation['city']?.toString() ?? '';

        // Extract coordinates if available (GeoJSON [lng, lat])
        final coordinates = rawLocation['coordinates'];
        if (coordinates is List && coordinates.length >= 2) {
          final lng = (coordinates[0] as num?)?.toDouble();
          final lat = (coordinates[1] as num?)?.toDouble();
          if (lat != null) {
            userLatitude.value = lat;
          }
          if (lng != null) {
            userLongitude.value = lng;
          }
        }
      }

      // v575 — sans GPS, le serveur renvoie `location.city` vide et la ville
      // dans le champ PLAT `city` : on prend la première valeur non vide.
      if (city.trim().isEmpty) {
        city = profileData['city']?.toString() ?? '';
      }

      userCity.value = city;

      addressController.text = rawAddress;

      // For the separate Location field, just show the city (or empty)
      locationController.text = city;
      markCityPicked610(locationController); // v610 — ville du profil
      bioController.text = profileData['bio']?.toString() ?? '';

      // v426 — synchro inscription↔profil : recharge les champs du wizard owner.
      dobController.text = profileData['dateOfBirth']?.toString() ?? '';
      final sp = profileData['searchPreferences'];
      if (sp is Map) {
        searchServices.value =
            (sp['services'] as List?)?.map((e) => e.toString()).toList() ?? [];
        final r = sp['radiusKm'];
        if (r is num && r > 0) searchRadius.value = r.toInt().toString();
      }

      final rawLanguage = profileData['language'];
      if (rawLanguage is List) {
        languageController.text = rawLanguage.join(', ');
      } else {
        languageController.text = rawLanguage?.toString() ?? '';
      }
      // v575 — puces « Langues parlées » alimentées par la chaîne serveur.
      final langText = ProfileLanguageField.nameOf670(languageController.text); // 670
      selectedLanguages.value = langText.isEmpty
          ? <String>[]
          : langText
              .split(RegExp(r'[,;]\s*'))
              .map((e) => e.trim())
              .where((e) => e.isNotEmpty)
              .toList();

      // Set current avatar URL
      final avatar = profileData['avatar'];
      if (avatar is Map<String, dynamic>) {
        currentAvatarUrl.value = avatar['url']?.toString() ?? '';
      } else if (avatar is String) {
        currentAvatarUrl.value = avatar;
      } else if (profileData['profileImage'] != null) {
        currentAvatarUrl.value = profileData['profileImage'].toString();
      }

    } on ApiException catch (error) {
      AppLogger.logError('Failed to load profile', error: error.message);
      // Scoped fix : pas d'auto-logout UNIQUEMENT si l'utilisateur est
      // Walker (le Walker réutilise cet écran d'édition mais n'a pas
      // toujours de profil owner côté backend, ce qui déclenchait des
      // 401/403 et donc un logout intempestif). Pour Owner/Sitter on
      // garde le comportement historique (auto-logout sur 401/403 ou
      // messages liés à JWT / unauthorized).
      final currentRole = Get.isRegistered<AuthController>()
          ? (Get.find<AuthController>().userRole.value ?? '')
          : '';
      final isWalker = currentRole == 'walker';
      if (!isWalker && AuthController.isLoginRequiredError(
            error.message,
            statusCode: error.statusCode,
          )) {
        await AuthController.handleLoginRequiredError();
        return;
      }
      // v576 — clé traduite, jamais le texte serveur (anglais).
      loadError.value = errorKeyFor(error, fallbackKey: 'profile_load_error').tr;
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: errorKeyFor(error, fallbackKey: 'profile_load_error'),
      );
    } catch (error) {
      AppLogger.logError('Failed to load profile', error: error);
      AppLog655.error('LOAD_FAILED', screen: 'profil', error: error);
      loadError.value = 'profile_load_error'.tr;
      final currentRole = Get.isRegistered<AuthController>()
          ? (Get.find<AuthController>().userRole.value ?? '')
          : '';
      final isWalker = currentRole == 'walker';
      final errorMessage = error.toString();
      if (!isWalker && AuthController.isLoginRequiredError(errorMessage)) {
        await AuthController.handleLoginRequiredError();
        return;
      }
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'profile_load_error'.tr,
      );
    } finally {
      isFetching.value = false;
    }
  }

  /// Picks an image from gallery and uploads it immediately
  Future<void> pickProfileImage(BuildContext context) async {
    try {
      // 657 — même sélecteur ; hors release, le banc peut fournir l'image.
      final XFile? image = await pickImageOrBench657(
        BenchPick657.profile,
        () => _picker.pickImage(
          source: ImageSource.gallery,
          imageQuality: 85,
        ),
      );

      if (image != null) {
        final imageFile = File(image.path);
        profileImage.value = imageFile;

        // Upload the image immediately using uploadProfileImage
        await uploadProfileImage(imageFile);
      }
    } catch (error) {
      AppLogger.logError('Failed to pick image', error: error);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'profile_image_pick_failed'.tr,
      );
    }
  }

  /// Validates and updates the profile
  Future<bool> validateAndUpdateProfile() async {
    if (!formKey.currentState!.validate()) {
      CustomSnackbar.showError(
        title: 'pet_validation_error'.tr,
        message: 'error_invalid_details_message'.tr,
      );
      return false;
    }

    isLoading.value = true;

    try {
      final userId = _currentUserId.value.isNotEmpty
          ? _currentUserId.value
          : (_storage
                    .read<Map<String, dynamic>>(StorageKeys.userProfile)?['id']
                    ?.toString() ??
                '');

      if (userId.isEmpty) {
        await AuthController.handleLoginRequiredError();
        return false;
      }

      // v565 — point 12 : `mobile` = numéro NATIONAL, `countryCode` = indicatif
      // (le serveur joint les deux au partage de téléphone).
      final mobile = PhonePrefix.nationalNumber(
          phoneController.text, selectedCountryCode.value);

      // v575 — prénom + nom. Le serveur recalcule `name` (source d'affichage
      // partout ailleurs) ; on l'envoie aussi pour les vieux serveurs.
      final firstName = firstNameController.text.trim();
      final lastName = lastNameController.text.trim();
      final fullName = joinPersonName(firstName, lastName);
      nameController.text = fullName;

      final payload = <String, dynamic>{
        'name': fullName,
        'firstName': firstName,
        'lastName': lastName,
        'email': emailController.text.trim(),
        'mobile': mobile,
      };

      final address = addressController.text.trim();
      final language = languageController.text.trim();
      final bio = bioController.text.trim();
      final countryCode = selectedCountryCode.value;

      if (address.isNotEmpty) {
        payload['address'] = address;
      }
      if (language.isNotEmpty) {
        payload['language'] = language;
      }
      if (bio.isNotEmpty) {
        payload['bio'] = bio;
      }
      if (countryCode.isNotEmpty) {
        payload['countryCode'] = countryCode;
      }

      // v527 — retour Jose (R3-9) : la date de naissance saisie (facultative)
      // doit être RÉELLE (JJ/MM/AAAA), non future, et ≥ 18 ans. Sinon on
      // bloque la sauvegarde avec un message clair.
      final dobText = dobController.text.trim();
      if (dobText.isNotEmpty) {
        final birth = parseDdMmYyyy(dobText);
        if (birth == null || birth.isAfter(DateTime.now())) {
          CustomSnackbar.showError(
            title: 'common_error'.tr,
            message: 'dob_invalid'.tr,
          );
          return false;
        }
        if (ageInYears(birth) < 18) {
          CustomSnackbar.showError(
            title: 'common_error'.tr,
            message: 'dob_minor'.tr,
          );
          return false;
        }
      }

      // v426 — synchro inscription↔profil : champs additifs du wizard owner.
      payload['dateOfBirth'] = dobText;
      payload['searchPreferences'] = {
        'services': searchServices.toList(),
        'radiusKm': int.tryParse(searchRadius.value) ?? 20,
        'preferredLanguage': language,
      };

      // v575 — BUG « la ville ne s'enregistre jamais » : `location` n'était
      // envoyé QUE si des coordonnées GPS existaient. Une ville tapée à la
      // main n'atteignait donc jamais le serveur et l'élément « Ville » de la
      // barre de complétion restait rouge quoi qu'on fasse. La ville PLATE
      // part désormais toujours ; les coordonnées s'ajoutent si on les a.
      final cityForLocation = (userCity.value.isNotEmpty
              ? userCity.value
              : locationController.text)
          .trim();
      if (cityForLocation.isNotEmpty) {
        payload['city'] = cityForLocation;
      }
      if (userLatitude.value != null && userLongitude.value != null) {
        payload['location'] = {
          'lat': userLatitude.value,
          'lng': userLongitude.value,
          if (cityForLocation.isNotEmpty) 'city': cityForLocation,
        };
      } else if (cityForLocation.isNotEmpty) {
        payload['location'] = {'city': cityForLocation};
      }

      // 619 — code postal : envoyé avec le profil (vide = effacé) ; le pays
      // du compte aide le géocodage. Le serveur renvoie la position → PawMap.
      final postal619 = cleanPostalCode2310(postalCodeController.text);
      payload['postalCode'] = postal619;
      if (profileCountry.value.isNotEmpty) payload['country'] = profileCountry.value;
      final saved619 = await _userRepository.updateUserProfile(userId, payload);
      if (postal619.isNotEmpty) {
        applyMovedPosition2310(positionFromProfileResponse2310(saved619), postal619);
      }

      // Note: Profile image is uploaded immediately when picked,
      // so we don't need to upload it again here

      // Reload profile to get updated data
      await loadProfileData();

      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'edit_profile_update_success'.tr,
      );

      return true;
    } on ApiException catch (error) {
      // v575 — « ça refuse » sans rien dire : le titre et le message étaient
      // des CLÉS BRUTES (pas de `.tr`).
      // v576 — la « raison exacte » du serveur est en ANGLAIS : on la
      // convertit en clé traduite (code / mots-clés / statut HTTP).
      AppLogger.logError('Failed to update profile', error: error.message);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: nameReserved676(error) ?? errorKeyFor(error, fallbackKey: 'profile_update_failed'),
      );
      return false;
    } catch (error) {
      AppLogger.logError('Failed to update profile', error: error);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'profile_update_failed'.tr,
      );
      return false;
    } finally {
      isLoading.value = false;
    }
  }

  /// Uploads profile image using /users/me/profile-picture endpoint
  Future<void> uploadProfileImage(File imageFile) async {
    isUploadingImage.value = true;

    try {
      // Upload current user's profile picture
      // The API uses "avatar" as the key in multipart request
      await _userRepository.updateProfilePicture(imageFile);

      // Reload profile to get updated avatar URL
      await loadProfileData();

      // v449 — Daniel : photo profil pas synchro (bande accueil / onglet « Mon
      // profil » / inscription). On rafraîchit ProfileController : son
      // _persistFreshProfile RÉÉCRIT user_profile (lu par le marqueur map et la
      // cohérence globale) ET met à jour l'onglet profil + l'en-tête. Sans ça,
      // seule la page d'édition voyait la nouvelle photo.
      try {
        if (Get.isRegistered<ProfileController>()) {
          await Get.find<ProfileController>().loadMyProfile();
        }
      } catch (e, st) {
        AppLog655.warn('LOAD_FAILED', screen: 'edit_owner_profile_controller', error: e, stack: st);
        /* best-effort */
      }

      CustomSnackbar.showSuccess(
        title: 'common_success',
        message: 'profile_picture_update_success',
      );
    } on ApiException catch (error) {
      AppLogger.logError('Failed to upload image', error: error.message);
      // v576 — titre et message étaient des CLÉS BRUTES (pas de `.tr`).
      CustomSnackbar.showError(
        title: 'profile_upload_failed'.tr,
        message: errorKeyFor(error, fallbackKey: 'fixes576_err_photo_failed'),
      );
    } catch (error) {
      AppLogger.logError('Failed to upload image', error: error);
      CustomSnackbar.showError(
        title: 'profile_upload_failed'.tr,
        message: 'common_error_generic'.tr,
      );
    } finally {
      isUploadingImage.value = false;
    }
  }

  /// Get user's current location using Google Maps (same behavior as SignUpController)
  Future<void> getCurrentLocationFromMaps() async {
    try {
      isGettingLocation.value = true;

      // Get location and city information
      final locationData = await _locationService.getUserLocationWithCity();

      if (locationData != null) {
        userLatitude.value = locationData['latitude'] as double?;
        userLongitude.value = locationData['longitude'] as double?;
        userCity.value = locationData['city'] as String? ?? '';

        // Auto-fill city and address fields
        if (userCity.value.isNotEmpty) {
          // v610 NEO — « Ma position » = ville validée.
          markCityPicked610(locationController, userCity.value);
          locationController.text = userCity.value;
        }

        // 665 — la rue et son numéro, et le code postal ; jamais un champ
        // vidé (ni un code « V9MG+XX ») quand la rue n'est pas connue.
        final street665 = addressLine665(locationData, withPostal: false);
        if (street665.isNotEmpty) addressController.text = street665;
        final postal665 = (locationData['postalCode'] ?? '').toString().trim();
        if (postal665.isNotEmpty) postalCodeController.text = postal665;

        CustomSnackbar.showSuccess(
          title: 'location_found_title',
          message: 'location_found_message'.trParams({
            'city': userCity.value,
          }),
        );

        AppLogger.logInfo(
          'EditOwnerProfile location detected: City=${userCity.value}, '
          'Lat=${userLatitude.value}, Lon=${userLongitude.value}',
        );
      } else {
        CustomSnackbar.showWarning(
          title: 'snackbar_text_location_not_found',
          message:
              'snackbar_text_could_not_detect_your_location_please_enable_location_servic',
        );
      }
    } catch (e) {
      AppLogger.logError(
        'Error getting location in EditOwnerProfile',
        error: e,
      );
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'map_load_error'.tr,
      );
    } finally {
      isGettingLocation.value = false;
    }
  }

  /// Handles update with navigation
  Future<void> handleUpdateProfileWithNavigation() async {
    final success = await validateAndUpdateProfile();
    if (success) {
      // Refresh profile screen state if it's active
      if (Get.isRegistered<ProfileController>()) {
        final profileController = Get.find<ProfileController>();
        await profileController.loadMyProfile();
      }

      Get.back();
    }
  }
}
