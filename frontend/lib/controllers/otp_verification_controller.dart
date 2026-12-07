import 'dart:async' show unawaited;
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/data/network/secure_token_store.dart';
import 'package:hopetsit/repositories/auth_repository.dart';
import 'package:hopetsit/repositories/user_repository.dart';
import 'package:hopetsit/services/meta_events_636.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/pending_signup_photo.dart';
import 'package:hopetsit/utils/rate_grid620.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/views/pet_owner/bottom_nav/bottom_nav_wrapper.dart';
import 'package:hopetsit/views/pet_sitter/bottom_wrapper/sitter_nav_wrapper.dart';
import 'package:hopetsit/views/pet_walker/bottom_wrapper/walker_nav_wrapper.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/utils/units657.dart';

enum VerificationType { signup, login }

class OtpVerificationController extends GetxController
    with WidgetsBindingObserver {
  final String email;
  final VerificationType verificationType;
  final String? userType; // Only needed for signup

  /// 654 — écran ouvert PAR-DESSUS un parcours en cours (paiement) par un
  /// compte déjà connecté : une fois le code validé, l'écran se referme en
  /// renvoyant `true` (pas de reconnexion ni de retour à l'accueil, qui
  /// faisaient perdre le paiement). « J'ai déjà validé par le lien » renvoie
  /// `'check'` : l'appelant revérifie auprès du serveur.
  final bool returnOnVerified;

  /// 654 — envoie un code dès l'ouverture (l'écran arrive sans qu'aucun code
  /// récent n'ait été envoyé : le serveur a seulement refusé le paiement).
  final bool sendCodeOnOpen;
  final AuthRepository _authRepository;
  final GetStorage _storage = GetStorage();

  OtpVerificationController({
    required this.email,
    required this.verificationType,
    this.userType,
    this.returnOnVerified = false,
    this.sendCodeOnOpen = false,
    AuthRepository? authRepository,
  }) : _authRepository = authRepository ?? Get.find<AuthRepository>();

  final pinController = TextEditingController();

  // Individual digit controllers for custom text fields
  final List<TextEditingController> digitControllers = List.generate(
    6,
    (index) => TextEditingController(),
  );

  // Focus nodes for each digit field
  final List<FocusNode> focusNodes = List.generate(6, (index) => FocusNode());

  final RxInt countdownSeconds = 60.obs;
  final RxBool isResendEnabled = false.obs;
  final RxBool isLoading = false.obs;
  final RxBool isResending = false.obs;
  bool _countdownStarted = false;

  @override
  void onInit() {
    super.onInit();
    startCountdown();
    // v565 — l'utilisateur peut valider par le bouton « Activer mon compte »
    // de l'e-mail (GET /auth/verify-link) puis revenir dans l'app : au retour
    // au premier plan, on vérifie silencieusement et l'écran se ferme seul.
    WidgetsBinding.instance.addObserver(this);
    if (sendCodeOnOpen) unawaited(_sendCodeOnOpen654());
  }

  /// 654 — code envoyé à l'ouverture, en silence : un refus « trop tôt »
  /// (429) veut dire qu'un code est déjà parti il y a moins d'une minute.
  Future<void> _sendCodeOnOpen654() async {
    if (email.trim().isEmpty) return;
    try {
      await _authRepository.resendVerificationCode(email: email);
    } catch (_) {/* le bouton « Renvoyer » reste disponible */}
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      checkAlreadyVerified(silent: true);
    }
  }

  /// Rôle API du compte en cours de vérification (signup) — null au login.
  String? get _signupRole => userType == 'pet_walker'
      ? 'walker'
      : userType == 'pet_sitter'
          ? 'sitter'
          : userType == 'pet_owner'
              ? 'owner'
              : null;

  /// v565 — « J'ai déjà validé par e-mail » : le lien de l'e-mail a posé
  /// verified:true côté serveur ; on se reconnecte avec les identifiants déjà
  /// en mémoire (pré-remplis par le wizard ou l'écran de connexion). Si le
  /// serveur répond emailVerified:false, on reste ici (code à saisir).
  Future<void> checkAlreadyVerified({bool silent = false}) async {
    if (isLoading.value || _checkingLink) return;
    if (returnOnVerified) {
      // 654 — compte déjà connecté : pas de reconnexion ici. Le bouton rend
      // la main à l'appelant, qui redemande au serveur si c'est validé.
      if (!silent && !_returned654) {
        _returned654 = true;
        resetVerificationState();
        Get.back<Object>(result: 'check');
      }
      return;
    }
    if (!Get.isRegistered<AuthController>()) return;
    final auth = Get.find<AuthController>();
    if (auth.emailController.text.trim().isEmpty ||
        auth.passwordController.text.isEmpty) {
      if (!silent) {
        CustomSnackbar.showInfo(
          title: 'otp_title'.tr,
          message: 'otp_login_again'.tr,
        );
      }
      return;
    }
    _checkingLink = true;
    if (!silent) isLoading.value = true;
    try {
      final ok = await auth.login(
        preferredRole: _signupRole,
        skipFormValidation: true,
      );
      if (ok && auth.lastLoginEmailVerified) {
        resetVerificationState();
        await uploadPendingSignupPhotoIfAny();
        await pushPendingRateGrid620(); // 620 — grille de tarifs du wizard
        final role = auth.userRole.value;
        if (role == 'owner') {
          Get.offAll(() => const BottomNavWrapper());
        } else if (role == 'sitter') {
          Get.offAll(() => const SitterNavWrapper());
        } else if (role == 'walker') {
          Get.offAll(() => const WalkerNavWrapper());
        } else {
          return;
        }
        CustomSnackbar.showSuccess(
          title: 'common_success'.tr,
          message: 'email_verification_success'.tr,
        );
      } else if (!silent) {
        CustomSnackbar.showInfo(
          title: 'otp_title'.tr,
          message: 'otp_not_verified_yet'.tr,
        );
      }
    } catch (_) {
      if (!silent) {
        CustomSnackbar.showError(
          title: 'common_error'.tr,
          message: 'common_error_generic'.tr,
        );
      }
    } finally {
      _checkingLink = false;
      if (!silent) isLoading.value = false;
    }
  }

  bool _checkingLink = false;

  /// 654 — l'écran a déjà rendu la main à l'appelant.
  bool _returned654 = false;

  /// v565 — messages d'erreur traduits (avant : texte brut anglais du serveur).
  String _verifyErrorMessage(ApiException error) {
    switch (error.statusCode) {
      case 400:
        return 'otp_error_invalid'.tr;
      case 410:
        return 'otp_error_expired'.tr;
      case 429:
        return 'otp_error_too_many'.tr;
      case 404:
        return 'otp_login_again'.tr;
      default:
        return 'common_error_generic'.tr;
    }
  }

  @override
  void onClose() {
    WidgetsBinding.instance.removeObserver(this);
    // Dispose individual controllers and focus nodes
    for (final controller in digitControllers) {
      controller.dispose();
    }
    for (final node in focusNodes) {
      node.dispose();
    }
    pinController.dispose();
    super.onClose();
  }

  /// Handles input changes for individual digit fields
  void onDigitChanged(String value, int index) {
    // Update the digit controller
    digitControllers[index].text = value;

    // Update the combined PIN
    _updateCombinedPin();

    // Auto-focus next field if a digit was entered
    if (value.isNotEmpty && index < 5) {
      focusNodes[index + 1].requestFocus();
    }

    // Auto-verify if all digits are filled.
    //
    // v532 — l'auto-vérification repartait à CHAQUE fois que les 6 cases
    // étaient pleines : corriger un seul chiffre après un code faux relançait
    // un appel /auth/verify. Combiné au rate-limit, l'utilisateur se faisait
    // éjecter en 429 juste avant l'auto-login — compte vérifié mais session
    // perdue. On ne soumet donc plus deux fois le même code, ni pendant
    // qu'une vérification est déjà en vol.
    if (_isCompletePin() && !isLoading.value) {
      final code = pinController.text.trim();
      if (code == _lastSubmittedCode) return;
      _lastSubmittedCode = code;
      handleVerificationWithNavigation();
    }
  }

  /// Dernier code réellement envoyé à /auth/verify (anti-relance, cf. ci-dessus).
  String _lastSubmittedCode = '';

  /// Handles backspace for individual digit fields
  void onDigitBackspace(int index) {
    // If current field is empty and not the first field, move to previous
    if (digitControllers[index].text.isEmpty && index > 0) {
      focusNodes[index - 1].requestFocus();
    }
  }

  /// Updates the combined PIN from individual digit controllers
  void _updateCombinedPin() {
    final combined = digitControllers
        .map((controller) => controller.text)
        .join();
    pinController.text = combined;
  }

  /// Checks if all digit fields have values
  bool _isCompletePin() {
    return digitControllers.every((controller) => controller.text.isNotEmpty);
  }

  /// Resets all digit fields
  void resetDigits() {
    for (final controller in digitControllers) {
      controller.clear();
    }
    focusNodes[0].requestFocus();
  }

  void startCountdown() {
    if (_countdownStarted && countdownSeconds.value != 60) return;
    _countdownStarted = true;
    countdownSeconds.value = 60;
    isResendEnabled.value = false;
    _runCountdown();
  }

  void _runCountdown() {
    Future.delayed(const Duration(seconds: 1), () {
      if (countdownSeconds.value > 0) {
        countdownSeconds.value--;
        _runCountdown();
      } else {
        isResendEnabled.value = true;
      }
    });
  }

  Future<void> resendCode() async {
    if (isResending.value) return;

    isResending.value = true;

    try {
      await _authRepository.resendVerificationCode(email: email);

      // Only restart countdown after successful API call
      _countdownStarted = false;
      startCountdown();

      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'snackbar_text_verification_code_has_been_resent_to_your_email',
      );
    } on ApiException catch (error) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: error.statusCode == 429
            ? 'otp_resend_too_soon'.tr
            : 'common_error_generic'.tr,
      );
    } catch (error) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'common_error_generic'.tr,
      );
    } finally {
      isResending.value = false;
    }
  }

  Future<bool> verifyCode() async {
    if (pinController.text.length != 6) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'email_verification_code_required'.tr,
      );
      return false;
    }

    isLoading.value = true;

    try {
      final response = await _authRepository.verifyCode(
        email: email,
        code: pinController.text,
        role: _signupRole, // v565 — jeton émis pour le rôle inscrit
      );

      // Persist token returned by /auth/verify so subsequent
      // authenticated requests can use it.
      final token = response['token'] as String?;
      if (token != null && token.isNotEmpty) {
        // v23.1 part 125 — Phase 2 audit C4 : SecureTokenStore.
        await SecureTokenStore.instance.writeToken(token);
        await _storage.write(StorageKeys.authToken, token);
      }

      // Persist user profile and role so SitterProfileController, SitterChatController, etc.
      // can resolve userId/sitterId and avoid redirecting to login.
      final userData = response['user'];
      final role = response['role'] as String?;
      if (userData != null && userData is Map<String, dynamic>) {
        final userProfile = Map<String, dynamic>.from(userData);
        if (role != null &&
            role.isNotEmpty &&
            !userProfile.containsKey('role')) {
          userProfile['role'] = role;
        }
        await _storage.write(StorageKeys.userProfile, userProfile);
        // 657 (raccord 5) — entrée par le code : unités du pays du compte
        // (miles / livres pour un compte US), comme à la connexion.
        Units657.syncAccount(userProfile);
      }
      if (role != null && role.isNotEmpty) {
        await _storage.write(StorageKeys.userRole, role);
      }

      // Sync AuthController's userRole so navigation and session stay consistent
      if (Get.isRegistered<AuthController>()) {
        Get.find<AuthController>().userRole.value = role;
      }

      // v20.2.1 — bug fix : si une photo de profil a été sélectionnée pendant
      // l'inscription, on l'upload maintenant que /auth/verify a renvoyé un
      // token (donc /users/me/profile-picture peut être appelé authentifié).
      // v492 — Daniel : « la photo d'inscription n'apparaît pas dans le profil ».
      // On ATTEND désormais l'upload (au lieu de fire-and-forget) pour que la
      // photo soit bien sur le serveur ET dans le profil mis en cache AVANT
      // d'arriver sur l'accueil/profil. Best-effort : ne throw jamais.
      await _uploadPendingSignupPhotoIfAny();
      await pushPendingRateGrid620(); // 620
      // 636 — inscription TERMINÉE (code e-mail vérifié, jeton reçu) → Meta
      // `fb_mobile_complete_registration`. Non bloquant.
      unawaited(
        MetaEvents636.instance.logRegistrationCompleted(method: 'email'),
      );

      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'email_verification_success'.tr,
      );
      return true;
    } on ApiException catch (error) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: _verifyErrorMessage(error),
      );
      _clearCodeAfterFailure();
      return false;
    } catch (error) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'common_error_generic'.tr,
      );
      _clearCodeAfterFailure();
      return false;
    } finally {
      isLoading.value = false;
    }
  }

  /// v532 — après un code refusé, les 6 cases restaient remplies : l'utilisateur
  /// devait les effacer une par une, et chaque case re-remplie relançait une
  /// vérification. On vide le code et on redonne le focus à la première case.
  void _clearCodeAfterFailure() {
    _lastSubmittedCode = '';
    pinController.clear();
    resetDigits();
    if (focusNodes.isNotEmpty) focusNodes.first.requestFocus();
  }

  /// v20.2.1 — Reads the pending profile-photo path persisted by
  /// SignUpController (see signup_controller.dart) and uploads it now that
  /// /auth/verify has returned an auth token. Best-effort : never throws,
  /// only logs failures so the OTP flow continues uninterrupted.
  Future<void> _uploadPendingSignupPhotoIfAny() async {
    // v565 — logique partagée avec l'entrée directe (utils/pending_signup_photo).
    await uploadPendingSignupPhotoIfAny();
    if ((_storage.read(StorageKeys.pendingSignupPhotoPath) ?? '')
        .toString()
        .trim()
        .isEmpty) {
      return;
    }
    try {
      final path = (_storage.read(StorageKeys.pendingSignupPhotoPath) ?? '')
          .toString()
          .trim();
      if (path.isEmpty) return;
      final file = File(path);
      if (!file.existsSync()) {
        await _storage.remove(StorageKeys.pendingSignupPhotoPath);
        return;
      }
      // Resolve UserRepository via GetIt-style lookup. At this stage the
      // dependency injection container should already have it registered
      // (it's set up at app boot in helper/dependency_injection.dart).
      // If not, fall back to constructing one with a fresh ApiClient.
      final UserRepository repo = Get.isRegistered<UserRepository>()
          ? Get.find<UserRepository>()
          : UserRepository(Get.find());
      final result = await repo.updateProfilePicture(file);
      await _storage.remove(StorageKeys.pendingSignupPhotoPath);
      // v492 — Daniel : la photo ne s'affichait pas dans le profil après
      // inscription (le profil mis en cache n'avait pas l'avatar). On écrit
      // l'URL renvoyée par le backend dans `user_profile` pour que l'en-tête
      // de profil (3 rôles) l'affiche immédiatement, sans attendre un refetch.
      try {
        final avatarUrl = (result['avatar'] is Map)
            ? (result['avatar']['url'] ?? '').toString()
            : '';
        if (avatarUrl.isNotEmpty) {
          final prof = _storage.read<Map>(StorageKeys.userProfile);
          if (prof != null) {
            final updated = Map<String, dynamic>.from(prof);
            updated['avatar'] = {'url': avatarUrl};
            await _storage.write(StorageKeys.userProfile, updated);
          }
        }
      } catch (e, st) {
        AppLog655.warn('LOAD_FAILED', screen: 'otp_verification_controller', error: e, stack: st);
        /* non-fatal */
      }
      AppLogger.logInfo('[otp] post-signup profile photo uploaded OK');
    } catch (e) {
      AppLogger.logError(
        '[otp] failed to upload post-signup profile photo (will retry next session)',
        error: e,
      );
      // Don't clear the storage key on failure — leave it so a future
      // session can retry, OR the user can re-upload from profile screen
      // and that path overrides this one.
    }
  }

  String getMaskedEmail() {
    if (email.length <= 10) return email;
    final start = email.substring(0, 2);
    final end = email.substring(email.length - 10);
    return '$start****$end';
  }

  String formatTime(int seconds) {
    final minutes = seconds ~/ 60;
    final remainingSeconds = seconds % 60;
    return '${minutes.toString().padLeft(2, '0')}:${remainingSeconds.toString().padLeft(2, '0')}';
  }

  /// Reset verification state (call when going back or leaving screen)
  void resetVerificationState() {
    pinController.clear();
    resetDigits();
    _countdownStarted = false;
    countdownSeconds.value = 60;
    isResendEnabled.value = false;
  }

  /// Restart countdown (call when returning to screen)
  void restartCountdown() {
    _countdownStarted = false;
    startCountdown();
  }

  /// Handles verification with navigation logic
  Future<void> handleVerificationWithNavigation() async {
    // 654 — en mode « retour à l'appelant », un seul passage : deux
    // validations concurrentes (saisie complète + bouton) refermeraient
    // DEUX écrans, dont celui du paiement.
    if (returnOnVerified && (_returned654 || isLoading.value)) return;
    final success = await verifyCode();

    if (success) {
      // Clear OTP state before navigating
      resetVerificationState();

      // 654 — ouvert par-dessus le paiement : on rend la main (le paiement
      // repart tout seul), sans reconnexion ni retour à l'accueil.
      if (returnOnVerified) {
        if (_returned654) return;
        _returned654 = true;
        Get.back<Object>(result: true);
        return;
      }

      // v419 — Daniel : "après Créer mon compte sitter, une page owner
      // (garderie/promenades + ajouter animal) réapparaît et me bascule en
      // propriétaire". CAUSE : le signup routait vers ChooseServiceScreen
      // (ancien onboarding owner) alors que le wizard 5 étapes collecte DÉJÀ
      // tout (services, animaux, tarifs…). FIX : signup ET login → auto-login
      // + redirection vers le home du BON rôle (owner = orange, sitter = bleu,
      // walker = vert). Plus aucune page garderie/add-animal après l'inscription.
      //
      // v527 — retour Jose (R3-14) : « la fin de l'inscription est molle ».
      // verifyCode() remettait isLoading à false dans son finally → pendant
      // l'auto-login le bouton réaffichait « Continuer » comme si rien ne se
      // passait. On garde le spinner visible pendant TOUT le chemin de succès
      // (auto-login + navigation), remis à false quoi qu'il arrive.
      isLoading.value = true;
      try {
        await _retryLoginAfterVerification();
      } finally {
        isLoading.value = false;
      }
    }
  }

  /// Retries login after successful email verification
  Future<void> _retryLoginAfterVerification() async {
    try {
      // Get the AuthController to retry login
      if (!Get.isRegistered<AuthController>()) {
        CustomSnackbar.showError(
          title: 'common_error'.tr,
          message: 'snackbar_text_please_try_logging_in_again',
        );
        Get.back();
        return;
      }

      final authController = Get.find<AuthController>();

      // v527 — retour Jose (R3-14) : délai artificiel 800 ms → 200 ms. Le
      // snackbar de succès reste visible par-dessus le home après navigation,
      // inutile de bloquer l'utilisateur presque 1 s sur l'écran OTP.
      await Future.delayed(const Duration(milliseconds: 200));

      // v425 — Daniel : "j'ai créé promeneur, ça m'a ouvert sitter". Cause :
      // le backend résout le rôle par ordre fixe owner>sitter>walker, donc un
      // email DÉJÀ sitter qui s'inscrit promeneur se reconnecte en sitter. On
      // force la connexion sur le rôle qui vient d'être créé (userType).
      final signupRole = userType == 'pet_walker'
          ? 'walker'
          : userType == 'pet_sitter'
              ? 'sitter'
              : userType == 'pet_owner'
                  ? 'owner'
                  : null;

      // Retry login (le formulaire de login n'est pas à l'écran pendant
      // l'inscription → skipFormValidation).
      final loginSuccess = await authController.login(
        preferredRole: signupRole,
        skipFormValidation: true,
      );

      if (loginSuccess) {
        // Get the user role to navigate appropriately
        final role = authController.userRole.value;

        // v19.1.5 — Navigate based on user role. Walker was falling through
        // the else branch (→ "unknown user role" or stale Sitter screen);
        // now routed explicitly to the dedicated Walker wrapper.
        if (role == 'owner') {
          Get.offAll(() => const BottomNavWrapper());
        } else if (role == 'sitter') {
          Get.offAll(() => const SitterNavWrapper());
        } else if (role == 'walker') {
          Get.offAll(() => const WalkerNavWrapper());
        } else {
          // Fallback: go back to login if role is not recognized
          Get.back();
          CustomSnackbar.showError(
            title: 'common_error'.tr,
            message: 'snackbar_text_unknown_user_role_please_try_again',
          );
          return;
        }

        CustomSnackbar.showSuccess(
          title: 'common_success'.tr,
          message: 'snackbar_text_welcome_back',
        );
      } else {
        // Login failed even after verification
        Get.back();
        final errorMessage =
            authController.errorMessage.value ??
            'Login failed. Please try again.';
        CustomSnackbar.showError(
          title: 'common_error'.tr,
          message: errorMessage,
        );
      }
    } catch (error) {
      Get.back();
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'snackbar_text_something_went_wrong_please_try_logging_in_again',
      );
    }
  }
}
