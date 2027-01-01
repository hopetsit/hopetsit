import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/server_error_message.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/utils/currency_helper.dart';

class PetsitterOnboardingController extends GetxController {
  final formKey = GlobalKey<FormState>();
  final bioController = TextEditingController();
  final skillsController = TextEditingController();
  final hourlyRateController = TextEditingController();
  // 620 — visite à domicile : tarif par visite (vide = non proposé) + durée.
  final visitRateController = TextEditingController();
  final RxInt visitDurationMinutes = 30.obs;
  void selectVisitDuration(int m) => visitDurationMinutes.value = m >= 60 ? 60 : 30;
  double get visitRateValue =>
      double.tryParse(visitRateController.text.trim().replaceAll(',', '.').replaceAll(RegExp(r'[^\d.]'), '')) ?? 0;

  final RxBool isLoading = false.obs;
  final RxBool acceptTerms = false.obs;
  final RxList<String> selectedServices = <String>[].obs;
  final RxString selectedCurrency = CurrencyHelper.eur.obs;

  /// 676 — pays et indicatif du compte (pour la phrase de la monnaie).
  final RxString accountCountry = ''.obs;
  final RxString accountDial = ''.obs;

  /// 676 (décision de Daniel, 01/01/2027) — plus de menu : la monnaie est celle
  /// du COMPTE, que le serveur range d'après le pays. Avant : « EUR » d'office,
  /// puis un choix. Le profil gardé sur le téléphone d'abord, puis le serveur.
  Future<void> loadCurrency676() async {
    void read(Object? raw) {
      final Object? p = raw is Map ? (raw['sitter'] ?? raw['profile'] ?? raw) : null;
      if (p is! Map) return;
      final String c = (p['currency'] ?? '').toString().trim().toUpperCase();
      if (CurrencyHelper.supportedCurrencies.contains(c)) {
        selectedCurrency.value = c;
        _currencyKnown676 = true;
      }
      accountCountry.value = (p['country'] ?? '').toString();
      accountDial.value = (p['countryCode'] ?? '').toString();
    }

    try {
      read(GetStorage().read(StorageKeys.userProfile));
      read(await Get.find<SitterRepository>().getMySitterProfile());
    } catch (e) {
      AppLogger.logError('Onboarding: currency not loaded', error: e);
    }
  }

  /// Monnaie lue sur le compte ? Sinon on n'en envoie aucune (le serveur garde
  /// la sienne) : jamais « EUR » inventé.
  bool _currencyKnown676 = false;

  final List<String> serviceTypes = [
    'Dog Walking',
    'Pet Sitting',
    'Pet Grooming',
    'Pet Training',
    'Overnight Care',
    'Pet Boarding',
  ];

  final List<String> availabilityDays = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
  ];

  final RxMap<String, bool> availability = <String, bool>{}.obs;

  @override
  void onInit() {
    super.onInit();
    loadCurrency676();
    // Initialize availability map
    for (var day in availabilityDays) {
      availability[day] = false;
    }
  }

  @override
  void onClose() {
    bioController.dispose();
    skillsController.dispose();
    hourlyRateController.dispose();
    visitRateController.dispose(); // 620
    super.onClose();
  }

  void toggleService(String service) {
    if (selectedServices.contains(service)) {
      selectedServices.remove(service);
    } else {
      selectedServices.add(service);
    }
  }

  void setAvailability(String day, bool value) {
    availability[day] = value;
  }

  Future<void> completeOnboarding() async {
    if (!acceptTerms.value) {
      CustomSnackbar.showWarning(
        title: 'snackbar_text_required'.tr,
        message: 'snackbar_text_please_accept_the_terms_and_conditions'.tr,
      );
      return;
    }

    isLoading.value = true;

    try {
      // Validate hourly rate: must be numeric and greater than 0
      final rateText = hourlyRateController.text.replaceAll(
        RegExp(r'[^\d.]'),
        '',
      );
      final rate = double.tryParse(rateText);
      if (rate == null || rate <= 0) {
        CustomSnackbar.showError(
          title: 'snackbar_text_invalid_hourly_rate'.tr,
          message: 'snackbar_text_hourly_rate_must_be_greater_than_0'.tr,
        );
        return;
      }

      // Persist the onboarding data on the backend so it survives app
      // reinstall / rebuild. Previously this was a simulated delay which
      // caused the owner to lose their bio/rate/services every time.
      AppLogger.logUserAction(
        'Completing Petsitter Onboarding',
        data: {
          'bio': bioController.text.trim(),
          'skills': skillsController.text.trim(),
          'hourlyRate': hourlyRateController.text.trim(),
          'currency': selectedCurrency.value,
          'services': selectedServices.toList(),
          'availability': availability,
        },
      );

      final sitterRepository = Get.find<SitterRepository>();

      // 1) Save bio + skills + hourly rate + currency on the sitter profile.
      try {
        await sitterRepository.updateMyBioAndSkills(
          bio: bioController.text.trim(),
          skills: skillsController.text.trim(),
          hourlyRate: rate,
          currency: _currencyKnown676 ? selectedCurrency.value : null,
        );
      } catch (e) {
        AppLogger.logError('Onboarding: profile save failed', error: e);
        rethrow;
      }

      // 2) Save rates (hourly = rate, weekly = 5 days * 8h * rate, monthly = 4x weekly).
      try {
        final weekly = (rate * 40).roundToDouble();
        final monthly = (rate * 160).roundToDouble();
        final daily = (rate * 8).roundToDouble();
        await sitterRepository.setMyRates(
          hourlyRate: rate,
          dailyRate: daily,
          weeklyRate: weekly,
          monthlyRate: monthly,
          visitRate: visitRateValue, // 620 — 0 = non proposé
          visitDurationMinutes: visitDurationMinutes.value,
        );
      } catch (e) {
        AppLogger.logError('Onboarding: rates save failed (non-blocking)', error: e);
      }

      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'snackbar_text_profile_completed_successfully'.tr,
      );

      // v21.1.1 — Stripe Connect onboarding retiré (Stripe purgé). On retourne
      // simplement à la racine — le sitter renseignera son IBAN plus tard via
      // Profil → Compte bancaire (Airwallex Beneficiary auto-créé).
      Get.until((route) => route.isFirst);
    } on ApiException catch (error) {
      AppLogger.logError('Failed to complete onboarding', error: error.message);
      // v576 — message serveur anglais → clé traduite.
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: errorKeyFor(error,
            fallbackKey: 'snackbar_text_failed_to_complete_profile_please_try_again'),
      );
    } catch (e) {
      AppLogger.logError('Failed to complete onboarding', error: e);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'snackbar_text_failed_to_complete_profile_please_try_again'.tr,
      );
    } finally {
      isLoading.value = false;
    }
  }
}
