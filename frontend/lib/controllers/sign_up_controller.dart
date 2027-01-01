import 'dart:async' show unawaited;
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:image_picker/image_picker.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/services/firebase_analytics_service.dart';
import 'package:hopetsit/views/pet_owner/bottom_nav/bottom_nav_wrapper.dart';
import 'package:hopetsit/views/pet_sitter/bottom_wrapper/sitter_nav_wrapper.dart';
import 'package:hopetsit/views/pet_walker/bottom_wrapper/walker_nav_wrapper.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/controllers/email_first1711.dart';
import 'package:hopetsit/views/auth/email_first1711.dart' show openLoginScreen1711;
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/repositories/auth_repository.dart';
import 'package:hopetsit/services/location_service.dart';
import 'package:hopetsit/utils/server_error_message.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/views/auth/otp_verification_screen.dart';
import 'package:hopetsit/controllers/otp_verification_controller.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/pick_image657.dart';
import 'package:hopetsit/utils/profile_completion.dart' show joinPersonName;
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/home_currency676.dart';
import 'package:country_code_picker/country_code_picker.dart'
    show CountryCode;
import 'package:hopetsit/utils/date_slash_formatter.dart'
    show parseDdMmYyyy, ageInYears;
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/utils/pending_signup_photo.dart';
import 'package:hopetsit/utils/rate_grid620.dart';
import 'package:hopetsit/utils/services620.dart';
import 'package:hopetsit/controllers/my_pets_controller.dart';
import 'package:hopetsit/services/push_notification_service.dart';
import 'package:hopetsit/views/profile/edit_pet_screen.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/utils/ios_store_rules606.dart';
import 'package:hopetsit/utils/postal_code2310.dart';
import 'package:hopetsit/widgets/city_location_picker.dart'
    show cityPickedFromList610, markCityPicked610;

class SignUpController extends GetxController {
  SignUpController({
    required this.userType,
    required AuthRepository authRepository,
  }) : _authRepository = authRepository;

  final String userType;
  final AuthRepository _authRepository;
  final LocationService _locationService = LocationService();

  // Sign Up Form key and controllers
  final formKey = GlobalKey<FormState>();
  final nameController = TextEditingController();
  // v575 — « nom et prénom » : saisis séparément, recomposés dans `name`
  // (source d'affichage de toute l'app et du site).
  final firstNameController = TextEditingController();
  final lastNameController = TextEditingController();
  final emailController = TextEditingController();
  final phoneController = TextEditingController();
  final passwordController = TextEditingController();
  final addressController = TextEditingController();
  final ratePerHourController = TextEditingController();
  final ratePerWeekController = TextEditingController();
  final ratePerMonthController = TextEditingController();
  final skillsController = TextEditingController();
  // v20.0.6 — Walker rates at signup.
  final walkerRate30Controller = TextEditingController();
  final walkerRate60Controller = TextEditingController();
  // 620 — grille par service (gardien) : visite à domicile par visite + durée.
  final visitRateController = TextEditingController();
  final RxInt visitDurationMinutes = 30.obs;
  void selectVisitDuration(int m) => visitDurationMinutes.value = m >= 60 ? 60 : 30;
  /// 620 — services cochés → cartes de tarifs affichées (que les services
  /// cochés). Sans aucun service de garde ni de visite, la garde reste
  /// proposée (comportement historique).
  bool get sitterOffersVisit => selectedServices.contains('home_visit');
  bool get sitterOffersSitting =>
      selectedServices.any((s) => s == 'sit_home' || s == 'sit_owner' || s == 'daycare') ||
      !sitterOffersVisit;
  double? get visitRateValue => double.tryParse(
      visitRateController.text.trim().replaceAll(',', '.').replaceAll(RegExp(r'[^\d.]'), ''));
  final cityController = TextEditingController();
  /// 619 (PAM, ordre de Daniel 23/10) — code postal obligatoire sous la ville :
  /// le serveur place le compte au code postal, plus au centre-ville.
  final postalCodeController = TextEditingController();
  final paypalEmailController = TextEditingController();
  // v20 — Photo de profil uploadée pendant l'inscription. Assignée par
  // _SignupPhotoPicker. Uploadée en post-signup via users/me/profile-picture.
  File? profileImageFile;
  // v409 — avatar réactif (aperçu live dans le wizard). profileImageFile reste
  // synchronisé pour la file d'upload post-OTP.
  final Rxn<File> profileImageRx = Rxn<File>();
  final ImagePicker _imagePicker = ImagePicker();

  Future<void> pickProfileImage() async {
    try {
      // 657 — même sélecteur ; hors release, le banc peut fournir l'image.
      final x = await pickImageOrBench657(
        BenchPick657.profile,
        () => _imagePicker.pickImage(
          source: ImageSource.gallery,
          imageQuality: 85,
        ),
      );
      if (x != null) {
        final f = File(x.path);
        profileImageRx.value = f;
        profileImageFile = f;
      }
    } catch (_) {/* annulé / refusé */}
  }

  // Observable state - Sign Up
  final RxBool isLoading = false.obs;
  final RxBool isGettingLocation = false.obs;

  // v540 — Daniel : « l'erreur "ajoute ta ville" énerve sur les 3 profils ».
  // 1) le wizard remet le scroll en HAUT à chaque étape (avant, on arrivait
  //    sur l'étape localisation déjà défilé en bas → le bloc ville était
  //    invisible) ; 2) la position est détectée AUTOMATIQUEMENT à l'entrée
  //    de l'étape localisation si rien n'est encore renseigné.
  final ScrollController wizardScroll = ScrollController();
  /// v540 — l'utilisateur veut changer la ville détectée (réaffiche le
  /// sélecteur manuel dans le bloc localisation du wizard).
  final RxBool editingLocation = false.obs;

  bool get hasPlace =>
      (userLatitude.value != null && userLongitude.value != null) ||
      (cityController.text.trim().isNotEmpty &&
          cityPickedFromList610(cityController));

  void onStepEntered(int step) {
    if (wizardScroll.hasClients) wizardScroll.jumpTo(0);
    // v583 NEO — l'étape « ville » est la 2e (index 1) pour les 3 rôles
    // depuis que l'étape vide « Vos animaux » du propriétaire a été retirée.
    const locStep = 1;
    if (step == locStep && !hasPlace && !isGettingLocation.value) {
      getCurrentLocationFromMaps();
    }
  }
  final RxBool agreeToTerms = false.obs;
  final RxString selectedLanguage = 'Français'.obs;
  final RxString selectedCountryCode = '+1'.obs;
  /// Sprint 6.5 step 2 — ISO 3166-1 alpha-2 country code (e.g. 'FR').
  /// Populated from CountryCodePicker.onChanged(country.code).
  final RxString selectedCountry = 'US'.obs;

  /// Sprint 7 step 3 — optional referral code entered at signup.
  final TextEditingController referralCodeController = TextEditingController();
  final RxString selectedCurrency = CurrencyHelper.eur.obs;
  final Rxn<double> userLatitude = Rxn<double>();
  final Rxn<double> userLongitude = Rxn<double>();
  final RxString userCity = ''.obs;

  // ─── v409 refonte — inscription en wizard 5 étapes (maquette). 100% additif :
  // ces champs alimentent _buildUserPayload (le backend accepte déjà
  // dateOfBirth/bio/experienceTags/acceptedPetTypes/availableDays/
  // coverageRadiusKm/preferences/searchPreferences/dailyRate via les schémas).
  final dobController = TextEditingController();           // date de naissance
  final confirmPasswordController = TextEditingController();
  final bioController = TextEditingController();            // « À propos de vous »
  final ratePerDayController = TextEditingController();     // sitter : tarif journée (+10h)
  final walkerRate120Controller = TextEditingController();  // walker : tarif 2h
  final extraAnimalController = TextEditingController();    // tarif animal supplémentaire
  // v444 — temps de réponse type (minutes), aligné sur my_rates_screen
  // (responseTimeController). Persisté en `responseTimeMinutes` pour que la
  // valeur saisie à l'inscription corresponde à ce que montre le profil.
  final responseTimeController = TextEditingController();   // sitter+walker : temps de réponse (min)
  final RxInt currentStep = 0.obs;

  /// 1711 (NEO, ordre de Daniel) — « e-mail d'abord » : la porte e-mail →
  /// code posée devant l'assistant. Aucun compte n'est créé avant le bon code.
  late final EmailFirst1711 emailFirst = EmailFirst1711(
    repo: _authRepository,
    emailController: emailController,
  );
  final RxString passwordLive = ''.obs;                     // pour la checklist live
  final RxList<String> selectedServices = <String>[].obs;   // services proposés/recherchés
  final RxList<String> acceptedAnimals = <String>[].obs;    // animaux acceptés/promenés
  final RxList<String> availableDays = <String>[].obs;      // walker : disponibilités
  final RxList<String> selectedDurations = <String>[].obs;  // walker : '30' | '60' | '120'
  final RxList<String> experienceTags = <String>[].obs;     // expérience (cases)
  final RxString coverageRadius = '20'.obs;                 // rayon km (recherche/intervention)
  // Préférences owner (toggles maquette).
  final RxBool prefNotifications = true.obs;
  final RxBool prefQuickReplies = true.obs;
  final RxBool prefPhotos = true.obs;
  final RxBool prefInsurance = true.obs;
  final RxBool prefFlexCancel = true.obs;

  void toggleInList(RxList<String> list, String value) {
    if (list.contains(value)) {
      list.remove(value);
    } else {
      list.add(value);
    }
  }

  // v441 — préremplissage région à la PREMIÈRE entrée du wizard. La langue de
  // l'app ET l'indicatif téléphonique sont déduits de la locale du device
  // (Get.deviceLocale) : region ES → langue Español + indicatif +34. On ne fixe
  // QUE la valeur initiale (l'utilisateur reste libre de changer les deux).
  /// ISO 3166-1 alpha-2 du device (ex. 'ES'/'FR'). Utilisé comme
  /// `initialSelection` du CountryCodePicker dans le wizard d'inscription.
  /// v527 — Daniel : « à l'inscription, drapeau + indicatif du pays où
  /// l'utilisateur a téléchargé l'app (USA → 🇺🇸 +1, Espagne → 🇪🇸 +34…) ».
  /// Fallback en cascade : région du device → langue du device (es → ES,
  /// fr → FR…) → US (marché principal), au lieu de l'ancien FR figé.
  String get initialCountryIso {
    final iso = Get.deviceLocale?.countryCode?.toUpperCase();
    if (iso != null && RegExp(r'^[A-Z]{2}$').hasMatch(iso)) return iso;
    const langToCountry = {
      'fr': 'FR', 'es': 'ES', 'de': 'DE', 'it': 'IT', 'pt': 'PT', 'en': 'US', 'ko': 'KR', 'ja': 'JP',
    };
    final lang = Get.deviceLocale?.languageCode.toLowerCase();
    return langToCountry[lang] ?? 'US';
  }

  @override
  void onInit() {
    super.onInit();
    // 1711 — reprend une adresse en attente de code ou déjà confirmée.
    emailFirst.restore();
    // Langue de l'app par défaut = langue du device si supportée (sinon on
    // garde 'Français'). Mappe le code locale vers le libellé affiché.
    final lang = Get.deviceLocale?.languageCode;
    if (lang != null) {
      for (final e in _langToLocale.entries) {
        if (e.value == lang) {
          selectedLanguage.value = e.key;
          break;
        }
      }
    }
    // Indicatif + pays par défaut = région du device (ISO-2 → on garde l'ISO
    // pour le CountryCodePicker, qui renverra l'indicatif via onChanged).
    selectedCountry.value = initialCountryIso;
    // v527 — BUG racine du « 🇨🇦 +1 » de Jose : le picker AFFICHAIT le bon
    // drapeau (initialSelection) mais selectedCountryCode restait sur son
    // défaut '+1' tant que l'utilisateur ne TOUCHAIT pas le picker → le
    // profil était enregistré avec +1 quel que soit le pays. On initialise
    // l'indicatif à partir du même ISO que le drapeau affiché.
    try {
      final dial = CountryCode.fromCountryCode(initialCountryIso).dialCode;
      if (dial != null && dial.isNotEmpty) selectedCountryCode.value = dial;
    } catch (_) {/* ISO hors liste du package → on garde +1 */}

    // 676 (décision de Daniel, 01/01/2027) — la monnaie suit le PAYS où la
    // personne travaille, jamais la région du téléphone (un téléphone réglé
    // « États-Unis » à Berlin donnait un profil en dollars, donc des
    // candidatures refusées). La ville choisie décide ; en attendant, le pays
    // du numéro de téléphone que la personne voit et confirme à l'étape 1.
    _applyCurrency676();
    _currencyWorkers676.addAll(<Worker>[
      ever<String>(selectedCountry, (_) => _applyCurrency676()),
      // La latitude est toujours écrite AVANT la longitude.
      ever<double?>(userLongitude, (_) => _readPlaceCountry676()),
      ever<double?>(userLatitude, (_) => _readPlaceCountry676()),
    ]);
  }

  final List<Worker> _currencyWorkers676 = <Worker>[];

  /// Pays (ISO-2) de la ville choisie ; '' tant qu'il n'est pas connu.
  final RxString placeCountry676 = ''.obs;
  (double, double)? _placeRead676;

  /// Pays d'un point de la carte. Remplaçable en test.
  static Future<String?> Function(double lat, double lng)? countryOfPoint676;

  Future<void> _readPlaceCountry676() async {
    final double? lat = userLatitude.value, lng = userLongitude.value;
    if (lat == null || lng == null) {
      _placeRead676 = null;
      placeCountry676.value = '';
      _applyCurrency676();
      return;
    }
    if (_placeRead676 == (lat, lng)) return;
    _placeRead676 = (lat, lng);
    // Deux écritures à la suite (latitude, puis longitude) : on attend la fin
    // du geste pour ne pas chercher un point qui n'existe pas.
    await Future<void>.value();
    if (_placeRead676 != (lat, lng) || userLatitude.value != lat || userLongitude.value != lng) return;
    String iso = '';
    try {
      final Future<String?> Function(double, double)? test = countryOfPoint676;
      iso = (test != null
              ? await test(lat, lng)
              : (await _locationService.getAddressFromCoordinates(lat, lng))?['countryCodeIso'] as String?) ??
          '';
    } catch (e) {
      AppLogger.logError('Signup: country of the place not found', error: e);
    }
    // La personne a changé de ville pendant la recherche : réponse périmée.
    if (isClosed || _placeRead676 != (lat, lng)) return;
    placeCountry676.value = iso.trim().toUpperCase();
    _applyCurrency676();
  }

  void _applyCurrency676() {
    final String place = placeCountry676.value;
    // Un pays dont HoPetSit ne gère pas la monnaie reste en euros, comme côté serveur.
    selectedCurrency.value =
        currencyOfCountry676(place.isNotEmpty ? place : selectedCountry.value) ?? CurrencyHelper.defaultCurrency;
  }

  /// La monnaie affichée est-elle bien celle du pays (phrase complète) ?
  bool get currencyIsHome676 => isHomeCurrency676(
        currency: selectedCurrency.value,
        country: placeCountry676.value.isNotEmpty ? placeCountry676.value : selectedCountry.value,
      );

  /// v532 — symbole de la devise CHOISIE à l'étape 4. Les champs de tarif
  /// affichaient « € » en dur alors que la devise est sélectionnable juste
  /// au-dessus : un prestataire en USD saisissait « 25 » à côté d'un €.
  String get currencySymbol => CurrencyHelper.symbol(selectedCurrency.value);

  /// Règles mot de passe (pour la checklist live de l'étape 1).
  ///
  /// v532 — la checklist MENTAIT : elle affichait « caractère spécial » (non
  /// exigé) et taisait « minuscule » (exigée par validatePassword). Un
  /// « PASSWORD1! » cochait les 4 pastilles en vert puis était refusé au
  /// clic sur Suivant. Les 4 règles ci-dessous sont désormais exactement
  /// celles de validatePassword().
  bool get pwMinLength => passwordLive.value.length >= 8;
  bool get pwHasUpper => passwordLive.value.contains(RegExp(r'[A-Z]'));
  bool get pwHasLower => passwordLive.value.contains(RegExp(r'[a-z]'));
  bool get pwHasDigit => passwordLive.value.contains(RegExp(r'[0-9]'));

  // v417 — Daniel : "ya que 3 langues c'est n'importe quoi". L'app gère 6
  // langues (fr/en/es/de/it/pt) → on les propose toutes (et on retire 'Urdu').
  final List<String> languageOptions = const [
    'Français', 'English', 'Español', 'Deutsch', 'Italiano', 'Português',
    // v532 — coréen et japonais.
    '한국어', '日本語',
  ];
  // 667 — relue à chaque construction : l'étape 1 peut changer la langue.
  List<String> get currencyOptions =>
      CurrencyHelper.supportedCurrencies.map(CurrencyHelper.label).toList();

  @override
  void onClose() {
    emailFirst.dispose(); // 1711 — arrête le compte à rebours
    for (final Worker w in _currencyWorkers676) {
      w.dispose();
    }
    // Don't dispose controllers here - they should persist during auth flow
    // Since SignUpController is permanent with tags, controllers will persist across navigation
    // They will be cleaned up when the auth flow is complete or user logs out
    super.onClose();
  }

  // v420 — Daniel : "ce n'est pas langue parlée, c'est la langue de l'app, et
  // la changer doit VRAIMENT changer la langue". On mappe le nom affiché vers
  // le code locale et on bascule l'app immédiatement (LocalizationService).
  static const Map<String, String> _langToLocale = {
    'Français': 'fr',
    'English': 'en',
    'Español': 'es',
    'Deutsch': 'de',
    'Italiano': 'it',
    'Português': 'pt',
    '한국어': 'ko',
    '日本語': 'ja',
  };

  void updateLanguage(String? value) {
    if (value == null || value.isEmpty) {
      return;
    }
    selectedLanguage.value = value;
    final code = _langToLocale[value];
    if (code != null) {
      try {
        LocalizationService.updateLocale(code);
      } catch (_) {/* best-effort : le changement de langue ne doit pas crasher */}
    }
  }

  void updateCurrency(String? label) {
    if (label == null || label.isEmpty) return;
    // 667 — un CODE (« USD ») ou un libellé, comme « Mes tarifs » du profil.
    if (CurrencyHelper.supportedCurrencies.contains(label.toUpperCase())) {
      selectedCurrency.value = label.toUpperCase();
      return;
    }
    for (final code in CurrencyHelper.supportedCurrencies) {
      if (CurrencyHelper.label(code) == label) {
        selectedCurrency.value = code;
        return;
      }
    }
  }

  // Validation methods
  String? validateName(String? value) {
    if (value == null || value.isEmpty) {
      return 'error_name_required'.tr;
    }
    if (value.length < 2) {
      return 'error_name_length'.tr;
    }
    return null;
  }

  String? validateEmail(String? value) {
    if (value == null || value.isEmpty) {
      return 'error_email_required'.tr;
    }
    // v532 — le TLD était limité à 4 caractères ({2,4}) : « .online »,
    // « .travel », « .agency », « .consulting », « .london »… étaient rejetés
    // comme « email invalide » et rendaient l'inscription impossible. On
    // s'aligne sur validatePayPalEmail et sur le backend ({2,}).
    final emailRegex = RegExp(r'^[\w+.-]+@([\w-]+\.)+[\w-]{2,}$');
    if (!emailRegex.hasMatch(value)) {
      return 'error_email_invalid'.tr;
    }
    return null;
  }

  String? validatePayPalEmail(String? value) {
    final v = value?.trim() ?? '';
    if (userType == 'pet_sitter') {
      // Optional for sitter signup: validate only when user enters a value.
      if (v.isEmpty) return null;
      final emailRegex = RegExp(r'^[\w+.-]+@([\w-]+\.)+[\w-]{2,}$');
      if (!emailRegex.hasMatch(v)) {
        return 'error_email_invalid'.tr;
      }
    }
    return null;
  }

  String? validatePhone(String? value, {String? countryCode}) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) {
      return null; // Phone is optional
    }
    // Accept common formatting chars (digits, spaces, hyphens, parentheses, leading +)
    final allowedChars = RegExp(r'^\+?[0-9\s\-\(\)]+$');
    if (!allowedChars.hasMatch(v)) {
      return 'error_phone_invalid'.tr;
    }
    // Combine country code + phone for full number validation (E.164: 7-15 digits)
    final countryDigits = (countryCode ?? '').replaceAll(RegExp(r'\D'), '');
    final phoneDigits = v.replaceAll(RegExp(r'\D'), '');
    final fullDigits = countryDigits + phoneDigits;
    if (!RegExp(r'^\d{7,15}$').hasMatch(fullDigits)) {
      return 'error_phone_invalid'.tr;
    }
    return null;
  }

  String? validatePassword(String? value) {
    if (value == null || value.isEmpty) {
      return 'error_password_required'.tr;
    }
    if (value.length < 8) {
      return 'error_password_length'.tr;
    }
    if (!value.contains(RegExp(r'[A-Z]'))) {
      return 'error_password_uppercase'.tr;
    }
    if (!value.contains(RegExp(r'[a-z]'))) {
      return 'error_password_lowercase'.tr;
    }
    if (!value.contains(RegExp(r'[0-9]'))) {
      return 'error_password_number'.tr;
    }
    return null;
  }

  String? validateAddress(String? value) {
    // v565 — point 25 : l'adresse est FACULTATIVE à l'inscription (demandée
    // au moment utile via ensureContactInfo).
    if (value == null || value.trim().isEmpty) {
      return null;
    }
    if (value.length < 2) {
      return 'error_address_length'.tr;
    }
    return null;
  }

  String? validateRatePerHour(String? value) {
    if (userType == 'pet_sitter') {
      if (value == null || value.isEmpty) {
        return 'error_rate_required'.tr;
      }
      final rate = double.tryParse(value.replaceAll(RegExp(r'[^\d.]'), ''));
      if (rate == null) {
        return 'error_rate_invalid'.tr;
      }
      if (rate == 0) {
        return 'error_rate_zero'.tr;
      }
      if (rate < 0) {
        return 'error_rate_invalid'.tr;
      }
    }
    return null;
  }

  String? validateRatePerWeek(String? value) {
    if (userType == 'pet_sitter') {
      // Optional in signup. Validate only when provided.
      if (value == null || value.isEmpty) {
        return null;
      }
      final rate = double.tryParse(value.replaceAll(RegExp(r'[^\d.]'), ''));
      if (rate == null) {
        return 'error_rate_invalid'.tr;
      }
      if (rate <= 0) {
        return 'error_rate_zero'.tr;
      }
    }
    return null;
  }

  String? validateRatePerMonth(String? value) {
    if (userType == 'pet_sitter') {
      // Optional in signup. Validate only when provided.
      if (value == null || value.isEmpty) {
        return null;
      }
      final rate = double.tryParse(value.replaceAll(RegExp(r'[^\d.]'), ''));
      if (rate == null) {
        return 'error_rate_invalid'.tr;
      }
      if (rate <= 0) {
        return 'error_rate_zero'.tr;
      }
    }
    return null;
  }

  String? validateSkills(String? value) {
    if (userType == 'pet_sitter') {
      if (value == null || value.isEmpty) {
        return 'error_skills_required'.tr;
      }
      if (value.length < 2) {
        return 'error_skills_length'.tr;
      }
    }
    return null;
  }

  /// Get user's current location using Google Maps
  Future<void> getCurrentLocationFromMaps() async {
    try {
      isGettingLocation.value = true;

      // Get location and city information
      Map<String, dynamic>? locationData = await _locationService
          .getUserLocationWithCity();

      if (locationData != null) {
        userLatitude.value = locationData['latitude'] as double?;
        userLongitude.value = locationData['longitude'] as double?;
        userCity.value = locationData['city'] as String? ?? '';
        // Sprint 6.5 step 2 — default country from reverse geocoding (user can override via CountryCodePicker).
        final iso = (locationData['countryCodeIso'] as String?)?.toUpperCase();
        if (iso != null && RegExp(r'^[A-Z]{2}$').hasMatch(iso)) {
          selectedCountry.value = iso;
        }

        // Auto-fill city and address fields
        if (userCity.value.isNotEmpty) {
          // v610 NEO — ville trouvée par « Ma position » = ville validée.
          markCityPicked610(cityController, userCity.value);
          cityController.text = userCity.value;
        }

        if (locationData['street'] != null) {
          addressController.text = locationData['street'] as String;
        }

        CustomSnackbar.showSuccess(
          title: 'Location Found'.tr,
          message: 'Your city (@city) has been detected'.trParams({
            'city': userCity.value,
          }),
        );

        AppLogger.logInfo(
          'Location detected: City=${userCity.value}, Lat=${userLatitude.value}, Lon=${userLongitude.value}',
        );
      } else {
        CustomSnackbar.showWarning(
          title: 'snackbar_text_location_not_found',
          message:
              'snackbar_text_could_not_detect_your_location_please_enable_location_servic',
        );
      }
    } catch (e) {
      AppLogger.logError('Error getting location', error: e);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'map_load_error'.tr,
      );
    } finally {
      isGettingLocation.value = false;
    }
  }

  void toggleAgreeToTerms(bool? value) {
    agreeToTerms.value = value ?? false;
  }

  /// Clears all form text fields (e.g. after success or error).
  void clearFields() {
    nameController.clear();
    firstNameController.clear();
    lastNameController.clear();
    emailController.clear();
    phoneController.clear();
    passwordController.clear();
    addressController.clear();
    ratePerHourController.clear();
    visitRateController.clear(); // 620
    skillsController.clear();
    cityController.clear();
    postalCodeController.clear();
    paypalEmailController.clear();
    agreeToTerms.value = false;
  }

  Future<bool> handleSignUp() async {
    if (!(formKey.currentState?.validate() ?? false)) {
      CustomSnackbar.showError(
        title: 'error_invalid_details_title'.tr,
        message: 'error_invalid_details_message'.tr,
      );
      return false;
    }

    if (!agreeToTerms.value) {
      CustomSnackbar.showWarning(
        title: 'error_terms_required_title'.tr,
        message: 'error_terms_required_message'.tr,
      );
      return false;
    }

    isLoading.value = true;

    try {
      await _authRepository.signup(role: _apiRole, user: _buildUserPayload());
      // 620 — grille de tarifs du gardien, retentée dès l'entrée dans l'app.
      if (userType == 'pet_sitter' && pendingRateGrid620 != null) {
        await savePendingRateGrid620(pendingRateGrid620!);
      }

      // v20.2.1 — bug fix : la photo profil sélectionnée pendant l'inscription
      // n'était jamais uploadée car aucun token d'auth n'existe encore à ce
      // stade (signup retourne juste "compte créé, vérifie ton email"). On
      // persiste le chemin du fichier en GetStorage ; OtpVerificationController
      // l'upload via /users/me/profile-picture dès que /auth/verify renvoie
      // un token. Le fichier reste sur le téléphone le temps de la vérif OTP.
      try {
        final pending = profileImageFile;
        if (pending != null && pending.existsSync()) {
          await GetStorage().write(
            StorageKeys.pendingSignupPhotoPath,
            pending.path,
          );
          AppLogger.logInfo(
            '[signup] queued profile photo for post-OTP upload: ${pending.path}',
          );
        }
      } catch (e) {
        AppLogger.logError(
          '[signup] failed to queue profile photo (non-fatal)',
          error: e,
        );
      }

      CustomSnackbar.showSuccess(
        title: 'signup_account_created_title'.tr,
        message: 'signup_account_created_message'.tr,
      );
      clearFields();
      return true;
    } on ApiException catch (error) {
      // v576 — l'inscription affichait le message serveur en anglais.
      CustomSnackbar.showError(
        title: 'signup_failed_title'.tr,
        message: errorKeyFor(error, fallbackKey: 'common_error_generic'),
      );
      return false;
    } catch (error) {
      CustomSnackbar.showError(
        title: 'signup_failed_title'.tr,
        message: 'common_error_generic'.tr,
      );
      return false;
    } finally {
      isLoading.value = false;
    }
  }

  /// 620 — données d'inscription telles qu'envoyées à `POST /auth/signup`
  /// (exposé pour les tests, sans navigation ni réseau).
  Map<String, dynamic> buildSignupPayload620() => _buildUserPayload();

  Map<String, dynamic> _buildUserPayload() {
    // Mobile: send number only; countryCode as separate field (API format).
    final phone = phoneController.text.trim();
    final data = <String, dynamic>{
      'name': nameController.text.trim(),
      // v575 — envoyés en plus de `name` : le serveur les stocke tels quels
      // (et recalcule `name`), les anciens serveurs les ignorent.
      'firstName': firstNameController.text.trim(),
      'lastName': lastNameController.text.trim(),
      'email': emailController.text.trim(),
      'password': passwordController.text,
      'mobile': phone,
      'countryCode': selectedCountryCode.value,
      // Sprint 6.5 step 2 — ISO-2 country code for Stripe Connect + pricing.
      'country': selectedCountry.value,
      // Sprint 7 step 3 — optional referral code (parrain).
      // 607 — jamais envoyé depuis iOS (le serveur l'ignore aussi pour iOS ≥ 607).
      if (referralCodesAllowed() &&
          referralCodeController.text.trim().isNotEmpty)
        'referralCode': referralCodeController.text.trim().toUpperCase(),
      'language': selectedLanguage.value,
      // v565 audit-inscription — langue de l'UI envoyée dès l'inscription :
      // l'e-mail de vérification part dans cette langue et `appLocale` est
      // posé sur le compte (avant : e-mail toujours en anglais, appLocale
      // vide jusqu'à la synchro après le premier login).
      'appLocale': LocalizationService.getCurrentLanguageCode(),
      'address': addressController.text.trim(),
      'acceptedTerms': agreeToTerms.value,
    };

    // API expects location as { lat, lng }, not latitude/longitude.
    // v565 — point 1 : la VILLE part TOUJOURS (obligatoire à l'inscription),
    // même sans coordonnées GPS (saisie manuelle refusée / permission
    // refusée) — avant, `location` n'était envoyé qu'avec lat/lng, d'où les
    // comptes « pays/ville ? ».
    final cityText = cityController.text.trim().isNotEmpty
        ? cityController.text.trim()
        : userCity.value.trim();
    // v565 audit-inscription — ville plate `city` en plus de location.city
    // (le serveur lit les deux ; la plate survit à l'absence de GPS).
    if (cityText.isNotEmpty) data['city'] = cityText;
    // 619 — code postal (nettoyé comme le serveur) : position du compte.
    final postal = cleanPostalCode2310(postalCodeController.text);
    if (postal.isNotEmpty) data['postalCode'] = postal;
    if (userLatitude.value != null && userLongitude.value != null) {
      data['location'] = {
        'lat': userLatitude.value,
        'lng': userLongitude.value,
        'city': cityText,
      };
    } else if (cityText.isNotEmpty) {
      data['location'] = {'city': cityText};
    }

    if (userType == 'pet_sitter') {
      data['skills'] = skillsController.text.trim();
      data['currency'] = selectedCurrency.value;

      final rateText = ratePerHourController.text.replaceAll(
        RegExp(r'[^\d.]'),
        '',
      );
      final rate = double.tryParse(rateText);
      if (rate != null) {
        data['hourlyRate'] = rate;
      }

      final weeklyRateText = ratePerWeekController.text.replaceAll(
        RegExp(r'[^\d.]'),
        '',
      );
      final weeklyRate = double.tryParse(weeklyRateText);
      if (weeklyRate != null) {
        data['weeklyRate'] = weeklyRate;
      }

      final monthlyRateText = ratePerMonthController.text.replaceAll(
        RegExp(r'[^\d.]'),
        '',
      );
      final monthlyRate = double.tryParse(monthlyRateText);
      if (monthlyRate != null) {
        data['monthlyRate'] = monthlyRate;
      }

      final paypal = paypalEmailController.text.trim();
      if (paypal.isNotEmpty) {
        data['paypalEmail'] = paypal;
      }
    }

    // Walker-specific signup payload. At signup the walker only provides base
    // account info + currency. Detailed walkRates (per duration pricing) and
    // coverage preferences are configured later in the walker onboarding flow.
    if (userType == 'pet_walker') {
      data['currency'] = selectedCurrency.value;
      // The walker service is always seeded with dog_walking by default —
      // the backend will fill this if it's empty.
      data['service'] = ['dog_walking'];

      // v20.0.6 — walker rates captured at signup (30 min / 60 min). We ship
      // them as `walkRates` (same shape used by edit-profile) so the walker
      // can start accepting requests immediately after OTP.
      final r30 = double.tryParse(
        walkerRate30Controller.text.trim().replaceAll(',', '.'),
      );
      final r60 = double.tryParse(
        walkerRate60Controller.text.trim().replaceAll(',', '.'),
      );
      // v23.1 part 141 — fix : aligner sur le shape du Walker model
      // backend (durationMinutes + basePrice au lieu de duration + amount).
      // Backend tolère désormais les 2 formats pour rétrocompat, mais
      // on envoie le bon format pour rester clean.
      final rates = <Map<String, dynamic>>[];
      if (r30 != null && r30 > 0) {
        rates.add({
          'durationMinutes': 30,
          'basePrice': r30,
          'currency': selectedCurrency.value,
        });
      }
      if (r60 != null && r60 > 0) {
        rates.add({
          'durationMinutes': 60,
          'basePrice': r60,
          'currency': selectedCurrency.value,
        });
      }
      if (rates.isNotEmpty) {
        data['walkRates'] = rates;
      }

      final paypal = paypalEmailController.text.trim();
      if (paypal.isNotEmpty) {
        data['paypalEmail'] = paypal;
      }
    }

    // v20.0.6 — Owner also gets a currency at signup (used for Premium,
    // Boost, donation displays). Defaults to EUR.
    if (userType == 'pet_owner') {
      data['currency'] = selectedCurrency.value;
    }

    // ─── v409 refonte — champs collectés par le wizard 5 étapes. Additifs :
    // Mongoose strict mode ne garde que ceux présents dans le schéma du rôle.
    final dob = dobController.text.trim();
    if (dob.isNotEmpty) data['dateOfBirth'] = dob;
    final bio = bioController.text.trim();
    if (bio.isNotEmpty) data['bio'] = bio;
    if (experienceTags.isNotEmpty) {
      data['experienceTags'] = experienceTags.toList();
    }
    final extra = double.tryParse(
      extraAnimalController.text.trim().replaceAll(',', '.'),
    );
    // v444 — temps de réponse type (minutes), aligné sur my_rates_screen. On le
    // persiste en `responseTimeMinutes` pour les 2 rôles prestataires (sitter
    // et walker) → la valeur saisie à l'inscription matche celle du profil.
    final responseTime = int.tryParse(
      responseTimeController.text.trim().replaceAll(RegExp(r'[^\d]'), ''),
    );

    if (userType == 'pet_owner') {
      data['searchPreferences'] = {
        'services': selectedServices.toList(),
        'radiusKm': int.tryParse(coverageRadius.value) ?? 20,
        'preferredLanguage': selectedLanguage.value,
      };
      data['preferences'] = {
        'sendPhotosVideos': prefPhotos.value,
        'quickReplies': prefQuickReplies.value,
        'flexibleCancellation': prefFlexCancel.value,
        'pawMapInsurance': prefInsurance.value,
        'notifications': prefNotifications.value,
      };
    }

    if (userType == 'pet_sitter') {
      if (selectedServices.isNotEmpty) data['service'] = selectedServices.toList();
      if (acceptedAnimals.isNotEmpty) {
        data['acceptedPetTypes'] = acceptedAnimals.toList();
      }
      data['coverageRadiusKm'] = int.tryParse(coverageRadius.value) ?? 20;
      final daily = double.tryParse(
        ratePerDayController.text.trim().replaceAll(',', '.'),
      );
      if (daily != null && daily > 0) data['dailyRate'] = daily;
      // 620 — grille par service : visite à domicile (par visite + durée) et
      // type de tarif par défaut ; les cartes non cochées ne partent pas.
      final visit = sitterOffersVisit ? visitRateValue : null;
      final weeklyG = double.tryParse(ratePerWeekController.text.trim().replaceAll(',', '.').replaceAll(RegExp(r'[^\d.]'), ''));
      final monthlyG = double.tryParse(ratePerMonthController.text.trim().replaceAll(',', '.').replaceAll(RegExp(r'[^\d.]'), ''));
      final grid620 = rateGridPayload620(
        daily: sitterOffersSitting ? daily : null,
        weekly: sitterOffersSitting ? weeklyG : null,
        monthly: sitterOffersSitting ? monthlyG : null,
        visit: visit,
        visitDurationMinutes: visitDurationMinutes.value,
      );
      data['visitRate'] = grid620['visitRate'];
      data['visitDurationMinutes'] = grid620['visitDurationMinutes'];
      data['defaultRateType'] = grid620['defaultRateType'];
      if (!sitterOffersSitting) {
        data.remove('dailyRate');
        data.remove('weeklyRate');
        data.remove('monthlyRate');
      }
      pendingRateGrid620 = grid620;
      // v444 — on envoie l'animal suppl. sous les DEUX clés : `extraPetRate`
      // (lue/sauvegardée par my_rates_screen via Sitter.extraPetRate) ET
      // `additionalAnimalFee` (legacy) pour un round-trip propre vers le profil.
      if (extra != null && extra >= 0) {
        data['additionalAnimalFee'] = extra;
        data['extraPetRate'] = extra;
      }
      if (responseTime != null && responseTime > 0) {
        data['responseTimeMinutes'] = responseTime;
      }
    }

    if (userType == 'pet_walker') {
      if (acceptedAnimals.isNotEmpty) {
        data['acceptedPetTypes'] = acceptedAnimals.toList();
      }
      if (availableDays.isNotEmpty) data['availableDays'] = availableDays.toList();
      data['coverageRadiusKm'] = int.tryParse(coverageRadius.value) ?? 15;
      // Tarif 2h en plus des 30/60 min déjà ajoutés au bloc walker ci-dessus.
      final r120 = double.tryParse(
        walkerRate120Controller.text.trim().replaceAll(',', '.'),
      );
      if (r120 != null && r120 > 0) {
        final rates = (data['walkRates'] as List?)?.cast<Map<String, dynamic>>() ??
            <Map<String, dynamic>>[];
        rates.add({
          'durationMinutes': 120,
          'basePrice': r120,
          'currency': selectedCurrency.value,
        });
        data['walkRates'] = rates;
      }
      // v444 — idem côté walker : `extraPetRate` (Walker.extraPetRate, lu par
      // my_rates_screen) + `additionalAnimalFee` (legacy) + `responseTimeMinutes`.
      if (extra != null && extra >= 0) {
        data['additionalAnimalFee'] = extra;
        data['extraPetRate'] = extra;
      }
      if (responseTime != null && responseTime > 0) {
        data['responseTimeMinutes'] = responseTime;
      }
    }

    return data;
  }

  /// Maps the frontend userType (used across the auth UI) to the backend role
  /// string expected by the /auth/signup endpoint.
  /// - pet_owner  -> owner
  /// - pet_sitter -> sitter
  /// - pet_walker -> walker
  String get _apiRole {
    switch (userType) {
      case 'pet_owner':
        return 'owner';
      case 'pet_walker':
        return 'walker';
      case 'pet_sitter':
      default:
        return 'sitter';
    }
  }

  /// v409 — validation de l'étape 1 du wizard (infos perso), sans formKey
  /// (les champs des autres étapes ne sont pas montés dans un Form unique).
  String? validateStep1() {
    // v575 — le nom complet est recomposé depuis prénom + nom avant toute
    // validation : `validateName` et le récapitulatif restent inchangés.
    nameController.text = joinPersonName(
        firstNameController.text, lastNameController.text);
    if (firstNameController.text.trim().isEmpty) {
      return 'error_first_name_required'.tr;
    }
    if (lastNameController.text.trim().isEmpty) {
      return 'error_last_name_required'.tr;
    }
    final e = validateName(nameController.text) ??
        validateEmail(emailController.text) ??
        validatePassword(passwordController.text);
    if (e != null) return e;
    if (confirmPasswordController.text != passwordController.text) {
      return 'signup_pw_mismatch'.tr;
    }
    // v527 — retour Jose (R3-9) : si une date de naissance est saisie (champ
    // toujours FACULTATIF), elle doit être une date RÉELLE (JJ/MM/AAAA), non
    // future, et l'utilisateur doit avoir au moins 18 ans.
    final dobText = dobController.text.trim();
    if (dobText.isNotEmpty) {
      final birth = parseDdMmYyyy(dobText);
      if (birth == null || birth.isAfter(DateTime.now())) {
        return 'dob_invalid'.tr;
      }
      if (ageInYears(birth) < 18) {
        return 'dob_minor'.tr;
      }
    }
    return null;
  }

  /// v409 — soumission depuis le wizard 5 étapes. Validation MANUELLE (le
  /// wizard n'utilise pas un Form unique), puis réutilise exactement le même
  /// flux que handleSignUp (signup → file photo → OTP).
  /// v532 — validation des étapes 2 à 4 du wizard.
  ///
  /// AVANT, seul l'écran 1 était validé (`_onNext` ne testait que `step == 0`) :
  /// on pouvait enchaîner « Suivant / Suivant / Suivant », cocher les CGU et
  /// créer un compte prestataire SANS ville, SANS coordonnées, SANS service,
  /// SANS animal accepté et avec tous les tarifs à 0. Le message « Profil
  /// créé ! » s'affichait, mais le profil était absent de la recherche géo et
  /// de la PawMap : le prestataire attendait des demandes qui n'arrivaient
  /// jamais. On bloque désormais sur le strict minimum exploitable.
  ///
  /// Retourne `null` si l'étape est valide, sinon le message à afficher.
  String? validateStep(int step) {
    if (step == 0) return validateStep1();

    // v610 NEO (Daniel, 04/10 : « on peut écrire n'importe quoi ») — une
    // ville TAPÉE ne compte que si elle a été choisie dans la liste (ou
    // trouvée par « Ma position » / la carte). Sans texte, la position GPS
    // suffit comme avant.
    final typedCity = cityController.text.trim().isNotEmpty;
    final hasCoords = userLatitude.value != null && userLongitude.value != null;
    final hasPlace = typedCity || hasCoords;
    final cityNotPicked = typedCity && !cityPickedFromList610(cityController);

    if (userType == 'pet_owner') {
      // Étape 2 (index 1, v583) : ville + au moins un service recherché.
      if (step == 1) {
        if (!hasPlace) return 'signup_error_city_required'.tr;
        if (cityNotPicked) return 'city610_pick_from_list'.tr;
        if (!isPostalCodeValid2310(postalCodeController.text)) {
          return 'postal2310_required'.tr; // 619
        }
        if (selectedServices.isEmpty) return 'signup_error_service_required'.tr;
      }
      return null;
    }

    // Prestataires (sitter / walker).
    if (step == 1) {
      if (!hasPlace) return 'signup_error_city_required'.tr;
      if (cityNotPicked) return 'city610_pick_from_list'.tr;
      if (!isPostalCodeValid2310(postalCodeController.text)) {
        return 'postal2310_required'.tr; // 619
      }
      if (acceptedAnimals.isEmpty) return 'signup_error_animals_required'.tr;
      if (selectedServices.isEmpty && userType == 'pet_sitter') {
        return 'signup_error_service_required'.tr;
      }
    }
    if (step == 3 && !_hasAtLeastOneRate()) {
      return 'signup_error_rate_required'.tr;
    }
    return null;
  }

  /// 620 — grille construite avec les données d'inscription, envoyée aussi
  /// par `PUT /users/me/profile` dès qu'un jeton existe.
  Map<String, dynamic>? pendingRateGrid620;

  /// Au moins un tarif renseigné et strictement positif (620 : parmi les
  /// cartes AFFICHÉES — garde et/ou visite selon les services cochés).
  bool _hasAtLeastOneRate() {
    final fields = userType == 'pet_walker'
        ? [walkerRate30Controller, walkerRate60Controller, walkerRate120Controller]
        : [
            if (sitterOffersSitting) ...[ratePerDayController, ratePerWeekController, ratePerMonthController],
            if (sitterOffersVisit) visitRateController,
          ];
    for (final f in fields) {
      final v = double.tryParse(
        f.text.trim().replaceAll(',', '.').replaceAll(RegExp(r'[^\d.]'), ''),
      );
      if (v != null && v > 0) return true;
    }
    return false;
  }

  Future<void> handleWizardSignUp({required String email}) async {
    // 1711 — « e-mail d'abord » : l'adresse confirmée par le code est celle du
    // compte, et sa preuve part avec l'inscription. Preuve expirée (plus de
    // 60 min dans l'assistant) : on redemande un code AVANT d'appeler le
    // serveur, la saisie des autres étapes est conservée.
    final useProof = emailFirst.phase.value == EmailGatePhase.done;
    if (useProof) {
      if (!emailFirst.hasValidProof) {
        emailFirst.invalidateProof();
        currentStep.value = 0;
        return;
      }
      emailController.text = emailFirst.confirmedEmail;
      email = emailFirst.confirmedEmail;
    }
    final err = validateStep1();
    if (err != null) {
      CustomSnackbar.showError(
        title: err, // 671
        message: '',
      );
      currentStep.value = 0; // ramène à l'étape infos perso
      return;
    }
    if (!agreeToTerms.value) {
      CustomSnackbar.showWarning(
        title: 'error_terms_required_title'.tr,
        message: 'error_terms_required_message'.tr,
      );
      return;
    }
    isLoading.value = true;
    try {
      await _authRepository.signup(
        role: _apiRole,
        user: _buildUserPayload(),
        emailProof: useProof ? emailFirst.proof : null,
      );
      // 620 — grille de tarifs du gardien, retentée dès l'entrée dans l'app.
      if (userType == 'pet_sitter' && pendingRateGrid620 != null) {
        await savePendingRateGrid620(pendingRateGrid620!);
      }
      try {
        final pending = profileImageFile;
        if (pending != null && pending.existsSync()) {
          await GetStorage().write(
            StorageKeys.pendingSignupPhotoPath,
            pending.path,
          );
        }
      } catch (_) {/* non-fatal */}
      CustomSnackbar.showSuccess(
        title: 'signup_account_created_title'.tr,
        // 1711 — avec la preuve, plus de « vérifie ton e-mail » : c'est fait.
        message: useProof
            ? 'ef_created_message'.tr
            : 'signup_account_created_message'.tr,
      );
      // v419 — Daniel : "après Créer mon compte sitter, une page owner
      // garderie/add-animal réapparaît et me bascule en propriétaire". CAUSE :
      // l'OTP routait TOUS les inscrits vers ChooseServiceScreen (ancien
      // onboarding owner) alors que le wizard 5 étapes collecte déjà tout.
      // FIX : on pré-remplit AuthController pour l'auto-login après l'OTP →
      // l'OTP route ensuite vers le home du BON rôle (sitter = bleu), sans
      // ChooseServiceScreen.
      try {
        if (Get.isRegistered<AuthController>()) {
          final auth = Get.find<AuthController>();
          auth.emailController.text = email.trim();
          auth.passwordController.text = passwordController.text;
        }
      } catch (_) {/* non-fatal : l'OTP retombera sur le login manuel */}
      // v535 — SPEC ONBOARDING P2 : le compte est utilisable IMMÉDIATEMENT.
      // Le backend délivre le jeton dès l'inscription et le login accepte les
      // comptes non vérifiés : on entre donc DIRECTEMENT dans l'app (le code
      // OTP reste envoyé par email ; il ne sera exigé qu'au moment de payer
      // une garde ou de retirer ses gains — EMAIL_NOT_VERIFIED). Si
      // l'auto-login échoue (réseau…), on retombe sur l'écran OTP historique.
      var entered = false;
      try {
        if (Get.isRegistered<AuthController>()) {
          final auth = Get.find<AuthController>();
          final ok = await auth.login(
            preferredRole: _apiRole,
            skipFormValidation: true,
          );
          if (ok) {
            FirebaseAnalyticsService.instance
                .logFunnel('signup_direct_entry', params: {'role': _apiRole});
            final role = auth.userRole.value;
            if (role == 'sitter') {
              Get.offAll(() => const SitterNavWrapper());
            } else if (role == 'walker') {
              Get.offAll(() => const WalkerNavWrapper());
            } else {
              Get.offAll(() => const BottomNavWrapper());
            }
            entered = true;
            // v565 audit-inscription — la photo choisie au wizard n'était
            // uploadée QUE par l'écran OTP ; sur ce chemin direct elle était
            // perdue. On l'envoie maintenant qu'un jeton existe.
            // v583 NEO — envoyée APRÈS l'entrée dans l'app (et non plus
            // avant) : l'accueil s'affiche sans attendre le réseau, et la
            // question « notifications » ne tombe plus sur l'assistant.
            unawaited(uploadPendingSignupPhotoIfAny());
            unawaited(pushPendingRateGrid620()); // 620 — grille de tarifs
            if (role != 'sitter' && role != 'walker') {
              unawaited(_openOwnerFirstSteps());
            }
          }
        }
      } catch (_) {/* repli OTP ci-dessous */}
      // 1711 — le compte existe : l'adresse en attente et la preuve ne
      // servent plus.
      if (useProof) emailFirst.clear();
      if (!entered && useProof) {
        // 1711 — compte créé DÉJÀ vérifié mais la connexion automatique a
        // échoué (réseau) : aucun code à taper, on envoie vers la connexion.
        openLoginScreen1711(); // 643 — jamais deux écrans de connexion montés
      } else if (!entered) {
        Get.off(
          () => OtpVerificationScreen(
            email: email,
            verificationType: VerificationType.signup,
            userType: userType,
          ),
        );
      }
    } on ApiException catch (error) {
      // v565 — ville obligatoire côté serveur (400 CITY_REQUIRED) : on
      // ramène à l'étape ville (owner = étape 3, prestataire = étape 2).
      final code = error.details is Map ? (error.details as Map)['code'] : null;
      // 1711 — preuve refusée (expirée) ou exigée par le serveur : retour à
      // l'étape e-mail pour un nouveau code, le reste de la saisie est gardé.
      if (error.statusCode == 400 &&
          (code == 'EMAIL_PROOF_INVALID' || code == 'EMAIL_PROOF_REQUIRED')) {
        emailFirst.invalidateProof();
        currentStep.value = 0;
        return;
      }
      // 607 (NEO) — CITY_INVALID : ville = e-mail, lien ou numéro → même étape.
      if (error.statusCode == 400 && (code == 'CITY_REQUIRED' || code == 'CITY_INVALID')) {
        currentStep.value = 1; // v583 — étape ville, pour les 3 rôles
        onStepEntered(currentStep.value);
        editingLocation.value = true;
        CustomSnackbar.showError(
          title: 'signup_failed_title'.tr,
          message: code == 'CITY_INVALID'
              ? 'neo607_err_city_invalid'.tr
              : 'signup_error_city_required'.tr,
        );
        return;
      }
      CustomSnackbar.showError(
        title: 'signup_failed_title'.tr,
        message: _signupErrorMessage(error),
      );
    } on NetworkUnreachableException {
      // v532 — AVANT, une coupure réseau (ou un réveil à froid du serveur
      // Render, 30-45 s) tombait dans le catch générique : l'utilisateur
      // lisait « Something went wrong » sans savoir si son compte avait été
      // créé ou non.
      CustomSnackbar.showError(
        title: 'signup_failed_title'.tr,
        message: 'common_error_no_network'.tr,
      );
    } on ApiTimeoutException {
      CustomSnackbar.showError(
        title: 'signup_failed_title'.tr,
        message: 'common_error_no_network'.tr,
      );
    } catch (_) {
      CustomSnackbar.showError(
        title: 'signup_failed_title'.tr,
        message: 'common_error_generic'.tr,
      );
    } finally {
      isLoading.value = false;
    }
  }

  /// v583 NEO — premiers pas du propriétaire, juste après l'inscription.
  ///
  /// Mesure du 23/09 : 14 propriétaires inscrits, 4 avec un animal, 0 demande
  /// publiée. Une demande exige un animal (PublishReservationRequestController
  /// ._firstMissingField) : on ouvre donc « Ajouter un animal », puis, s'il a
  /// été enregistré, « Publier ma demande » avec le service choisi pendant
  /// l'inscription déjà sélectionné. Un retour arrière laisse simplement le
  /// propriétaire sur son accueil (qui garde sa carte « Ajoute ton animal »).
  Future<void> _openOwnerFirstSteps() async {
    try {
      // Laisse la question « notifications » (posée à l'entrée, une seule
      // fois) se terminer avant d'ouvrir l'écran suivant.
      if (Get.isRegistered<PushNotificationService>()) {
        await Get.find<PushNotificationService>().askAfterEntryIfUndecided();
      } else {
        await Future.delayed(const Duration(milliseconds: 600));
      }
      final added = await Get.to(() => const EditPetScreen());
      if (added != true) return;
      if (Get.isRegistered<MyPetsController>()) {
        await Get.find<MyPetsController>().refreshPets();
      }
      FirebaseAnalyticsService.instance.logFunnel('signup_owner_pet_added');
      Get.to(() => PublishReservationRequestScreen(
            initialServiceType: _publishServiceFromSignup(),
          ));
    } catch (e) {
      AppLogger.logWarning('Premiers pas propriétaire interrompus : $e');
    }
  }

  /// Service coché à l'inscription → type de demande de l'écran de
  /// publication (walk → promenade, daycare → garderie, garde/visite →
  /// pet-sitting). Aucun coché : l'écran reste sans présélection.
  String? _publishServiceFromSignup() {
    for (final s in selectedServices) {
      switch (s) {
        case 'walk':
          return 'dog_walking';
        case 'daycare':
          return 'day_care';
        case 'boarding':
          return 'pet_sitting';
        case 'visit':
          // 620 — « visites » = visite à domicile quand le serveur la propose.
          return ServiceCatalog620.hasHomeVisit ? 'home_visit' : 'pet_sitting';
      }
    }
    return null;
  }

  /// v532 — traduit une erreur d'inscription en message compréhensible.
  ///
  /// AVANT : on affichait `error.message`, c'est-à-dire le texte brut du
  /// backend — en anglais et souvent technique (ex. « [ValidationError]
  /// Validation failed on: currency… »). Règle projet : mapper le code de
  /// statut vers une clé i18n, jamais afficher le message serveur tel quel.
  /// Les 400 restent affichés : ce sont des refus de validation courts et
  /// actionnables, déjà rédigés pour l'utilisateur.
  String _signupErrorMessage(ApiException error) {
    switch (error.statusCode) {
      case 409:
        return 'signup_error_email_taken'.tr;
      case 429:
        return 'signup_error_too_many'.tr;
      case 400:
        final m = error.message.trim();
        return m.isEmpty ? 'common_error_generic'.tr : m;
      default:
        return 'common_error_generic'.tr;
    }
  }

  /// Handles signup with navigation logic
  Future<void> handleSignUpWithNavigation({required String email}) async {
    // Store email before signup (in case fields are cleared)
    final success = await handleSignUp();

    if (success) {
      Get.off(
        () => OtpVerificationScreen(
          email: email,
          verificationType: VerificationType.signup,
          userType: userType,
        ),
      );
    }
  }
}
