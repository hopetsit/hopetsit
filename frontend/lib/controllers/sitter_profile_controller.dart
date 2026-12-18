import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';
import 'package:hopetsit/utils/map_ui_state.dart';
import 'dart:async' show Timer, unawaited;

import 'package:get/get.dart';
import 'package:hopetsit/views/profile/widgets/profile_settings_host.dart';
import 'package:flutter/material.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/data/network/secure_token_store.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/repositories/user_repository.dart';
import 'package:hopetsit/controllers/user_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/profile/widgets/delete_account_reasons_sheet.dart';
import 'package:hopetsit/views/profile/widgets/appearance_language_section.dart';
import 'package:hopetsit/utils/app_images.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/utils/profile_display_cache.dart';
import 'package:hopetsit/views/auth/login_screen.dart';
import 'package:hopetsit/views/profile/add_card_screen.dart';
import 'package:hopetsit/views/profile/change_password_screen.dart';
import 'package:hopetsit/views/profile/blocked_users_screen.dart';
import 'package:hopetsit/views/reviews/reviews_screen.dart';
import 'package:hopetsit/views/pet_sitter/onboarding/petsitter_onboarding_screen.dart';
import 'package:hopetsit/views/pet_sitter/payment/payout_status_screen.dart';
import 'package:hopetsit/views/pet_sitter/profile/edit_sitter_profile_screen.dart';
import 'package:hopetsit/views/pet_sitter/booking/sitter_bookings_screen.dart';
import 'package:hopetsit/views/auth/choose_service_screen.dart';
import 'package:hopetsit/models/profile_model.dart';
import 'package:hopetsit/widgets/custom_confirmation_dialog.dart';
import 'package:hopetsit/utils/server_error_message.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/utils/units657.dart';

class SitterProfileController extends GetxController implements ProfileSettingsHost {
  SitterProfileController({
    SitterRepository? sitterRepository,
    GetStorage? storage,
  }) : _sitterRepository =
           sitterRepository ??
           (Get.isRegistered<SitterRepository>()
               ? Get.find<SitterRepository>()
               : throw Exception(
                   'SitterRepository not registered. Please ensure setupDependencies() is called.',
                 )),
       _storage = storage ?? GetStorage();

  final SitterRepository _sitterRepository;
  final GetStorage _storage;

  // Observable variables
  final RxBool isLoading = false.obs;
  final RxString userName = ''.obs;
  final RxString phoneNumber = ''.obs;
  final RxString email = ''.obs;
  final RxString profileImageUrl = ''.obs;
  final RxString selectedCountryCode = '+1'.obs;
  final Rxn<ProfileModel> profile = Rxn<ProfileModel>();

  // v406 refonte — onglet profil + sauvegarde préférences/2FA.
  final RxInt profileTab = 0.obs;
  final RxBool prefsSaving = false.obs;

  // Blocked users list
  final RxList<BlockedUser> blockedUsers = <BlockedUser>[].obs;

  @override
  void onInit() {
    super.onInit();
    // v592 — Daniel : « ça clignote, ça tremble sur mon profil le temps que ça
    // s'installe ». Le gardien partait d'un en-tête VIDE (libellé du rôle à la
    // place du nom, silhouette à la place de la photo) jusqu'à la réponse de
    // GET /sitters/{id}. On affiche d'abord ce que l'appareil connaît déjà.
    _seedFromStorage();
    loadMyProfile();
    loadBlockedUsers();
  }

  String _storedUserId() {
    final raw = _storage.read(StorageKeys.userProfile);
    if (raw is! Map) return '';
    return (raw['id'] ?? raw['_id'] ?? '').toString();
  }

  /// v592 — nom + photo du profil persistant, puis le dernier profil complet
  /// reçu pour CE compte (cache par rôle) : l'onglet Profil a sa forme finale
  /// dès la première image.
  void _seedFromStorage() {
    try {
      final raw = _storage.read(StorageKeys.userProfile);
      if (raw is Map) {
        final name = (raw['name'] ?? '').toString().trim();
        if (userName.value.isEmpty && name.isNotEmpty) userName.value = name;
        final avatar = raw['avatar'];
        final url = (avatar is Map ? avatar['url'] : avatar)?.toString().trim() ?? '';
        if (profileImageUrl.value.isEmpty && url.isNotEmpty) {
          profileImageUrl.value = url;
        }
      }
      if (profile.value == null) {
        final cached = ProfileDisplayCache.read(
          _storage,
          role: 'sitter',
          userId: _storedUserId(),
        );
        if (cached != null) profile.value = ProfileModel.fromJson(cached);
      }
    } catch (_) {/* rien en cache : on attend le serveur */}
  }

  /// Loads the current sitter's profile from the API.
  /// Uses GET /sitters/{id} to fetch the logged-in sitter's profile.
  ///
  /// When the logged-in user is a Walker (Promeneur), we skip this call
  /// entirely because the `/sitters/{id}` endpoint returns 404 for walkers.
  /// The walker flow reuses several sitter screens (feed, chat, etc.) so
  /// this controller can still be mounted — we just leave its observables
  /// empty instead of triggering a spurious "Échec du chargement du profil"
  /// snackbar.
  /// v532 — récupère l'avatar du walker depuis le serveur quand le cache
  /// local n'en a pas (nouvel appareil, connexion Apple sans photo…), puis
  /// met à jour l'affichage ET le cache pour les autres écrans (PawMap,
  /// chat, cartes). Best-effort : toute erreur est ignorée silencieusement.
  Future<void> _refreshWalkerAvatarFromServer() async {
    try {
      final repo = Get.isRegistered<UserRepository>()
          ? Get.find<UserRepository>()
          : UserRepository(Get.find<ApiClient>());
      final data = await repo.getMyProfile();
      // 657 — unités : pays du compte (champ `country`, ISO-2).
      Units657.syncAccount(data);
      final avatar = data['avatar'];
      final url = avatar is Map
          ? (avatar['url'] ?? '').toString()
          : (avatar ?? '').toString();
      if (url.trim().isEmpty) return;
      profileImageUrl.value = url;
      final raw = _storage.read(StorageKeys.userProfile);
      if (raw is Map) {
        final map = Map<String, dynamic>.from(raw);
        map['avatar'] = avatar;
        await _storage.write(StorageKeys.userProfile, map);
      }
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'sitter_profile_controller', error: e, stack: st);
      /* défensif — l'écran reste utilisable sans photo */
    }
  }

  /// 667 (17/12/2026) — journal de l'app : trois gardiens ont vu le bandeau
  /// rouge « Erreur » à l'ouverture, profil déjà affiché (réseau lent). Le
  /// chargement est « de confort » : on réessaie seul, en silence, après 3 s
  /// puis 10 s ; le bandeau ne sort que si l'écran est resté VIDE.
  static const List<Duration> quietRetries667 = [
    Duration(seconds: 3),
    Duration(seconds: 10),
  ];
  Timer? _retry667;

  @override
  void onClose() {
    _retry667?.cancel();
    super.onClose();
  }

  /// Vrai = le bandeau doit rester muet.
  bool _quietFailure667(Object error, int attempt) {
    if (attempt == 0) {
      AppLog655.warn('LOAD_FAILED',
          screen: 'profil', route: '/users/me/profile', error: error);
    }
    if (attempt < quietRetries667.length) {
      _retry667?.cancel();
      _retry667 = Timer(quietRetries667[attempt], () {
        if (!isClosed) loadMyProfile(attempt667: attempt + 1);
      });
      return true;
    }
    return userName.value.trim().isNotEmpty;
  }

  Future<void> loadMyProfile(
      {bool retry657 = false, int attempt667 = 0}) async {
    isLoading.value = true;

    try {
      // Get sitter ID from storage
      final userProfile = _storage.read<Map<String, dynamic>>(
        StorageKeys.userProfile,
      );
      final sitterId = userProfile?['id']?.toString();

      if (sitterId == null || sitterId.isEmpty) {
        await AuthController.handleLoginRequiredError();
        return;
      }

      // Short-circuit for walkers — they don't have a sitter profile.
      final role = userProfile?['role']?.toString().toLowerCase() ?? '';
      if (role == 'walker') {
        AppLogger.logDebug(
          'SitterProfileController.loadMyProfile: skipping — user role is walker',
        );
        // Seed display name/email from the stored user profile so app bars
        // have something to show.
        userName.value = userProfile?['name']?.toString() ?? '';
        email.value = userProfile?['email']?.toString() ?? '';
        phoneNumber.value = userProfile?['mobile']?.toString() ?? '';

        // Session v15-2 — also seed the avatar so the home / chat /
        // reservations tabs stop rendering a grey placeholder for walkers.
        // Avatar may be stored either as a Map {'url': ..., 'publicId': ...}
        // (preferred shape) or a plain String URL from older payloads.
        final avatar = userProfile?['avatar'];
        if (avatar is Map) {
          profileImageUrl.value = avatar['url']?.toString() ?? '';
        } else if (avatar is String) {
          profileImageUrl.value = avatar;
        } else if (userProfile?['profileImage'] != null) {
          profileImageUrl.value = userProfile!['profileImage'].toString();
        } else {
          profileImageUrl.value = '';
        }
        // v532 — le walker se contentait du CACHE local et ne contactait
        // jamais le serveur : sur un appareil neuf (cache vide), ou après une
        // réponse de login sans avatar (systématique via Apple), il restait
        // sans photo jusqu'à un passage par un écran d'édition. On complète
        // depuis le serveur uniquement quand le cache est vide — best-effort,
        // aucun blocage de l'écran si l'appel échoue.
        if (profileImageUrl.value.trim().isEmpty) {
          unawaited(_refreshWalkerAvatarFromServer());
        }
        return;
      }

      // Use GET /sitters/{id} to fetch current sitter's profile
      final response = await _sitterRepository.getSitterProfile(sitterId);

      // Extract profile data from response
      // The response structure is flat with all fields at the root level
      final profileData =
          response['sitter'] as Map<String, dynamic>? ??
          response['profile'] as Map<String, dynamic>? ??
          response;

      // Store the full profile data
      try {
        profile.value = ProfileModel.fromJson(profileData);
        ProfileDisplayCache.write(
          _storage,
          role: 'sitter',
          userId: _storedUserId(),
          data: profileData,
        );
        // v586 — « Mon fond » : le compte fait foi (3 profils, site).
        final pr = profile.value!.preferences;
        PawWallpaperPrefs.syncFromAccount(pr.wallpaperKnown ? pr.wallpaper : null);
      } catch (e) {
        AppLogger.logError('Failed to parse profile model', error: e);
        // Fallback: create a basic profile model with available data
        profile.value = ProfileModel(
          id: profileData['id']?.toString() ?? '',
          name: profileData['name']?.toString() ?? '',
          email: profileData['email']?.toString() ?? '',
          mobile:
              profileData['mobile']?.toString() ??
              profileData['phone']?.toString() ??
              '',
          language: profileData['language']?.toString() ?? '',
          address: profileData['address']?.toString() ?? '',
          acceptedTerms: profileData['acceptedTerms'] as bool? ?? false,
          service: profileData['service'] is List
              ? (profileData['service'] as List)
                    .map((e) => e.toString())
                    .toList()
              : (profileData['service'] is String &&
                        (profileData['service'] as String).isNotEmpty
                    ? [(profileData['service'] as String)]
                    : []),
          verified: profileData['verified'] as bool? ?? false,
          createdAt: profileData['createdAt']?.toString() ?? '',
          updatedAt: profileData['updatedAt']?.toString() ?? '',
          avatar: ProfileAvatar.fromJson(
            profileData['avatar'] as Map<String, dynamic>? ?? {},
          ),
          pets: profileData['pets'] as List<dynamic>? ?? [],
          bookings: profileData['bookings'] as List<dynamic>? ?? [],
          posts: profileData['posts'] as List<dynamic>? ?? [],
          tasks: profileData['tasks'] as List<dynamic>? ?? [],
          reviewsGiven: profileData['reviewsGiven'] as List<dynamic>? ?? [],
          reviewsReceived:
              profileData['reviewsReceived'] as List<dynamic>? ?? [],
          stats: ProfileStats.fromJson(
            profileData['stats'] as Map<String, dynamic>? ?? {},
          ),
        );
      }

      // Update observable variables for backward compatibility
      // v592 — jamais de retour vers du vide (en-tête qui clignote).
      final freshName = profileData['name']?.toString() ?? '';
      if (freshName.trim().isNotEmpty || userName.value.isEmpty) {
        userName.value = freshName;
      }
      email.value = profileData['email']?.toString() ?? '';
      phoneNumber.value =
          profileData['mobile']?.toString() ??
          profileData['phone']?.toString() ??
          '';
      selectedCountryCode.value =
          profileData['countryCode']?.toString() ?? '+1';
      // 657 — unités : pays du compte (champ `country`, ISO-2) ; jamais
      // l'indicatif ci-dessus (« +1 » n'est pas un pays).
      Units657.syncAccount(profileData);

      // Extract profile image
      final avatar = profileData['avatar'];
      String freshUrl = '';
      if (avatar is Map<String, dynamic>) {
        freshUrl = avatar['url']?.toString() ?? '';
      } else if (avatar is String) {
        freshUrl = avatar;
      } else if (profileData['profileImage'] != null) {
        freshUrl = profileData['profileImage'].toString();
      }
      if (freshUrl.trim().isNotEmpty || profileImageUrl.value.isEmpty) {
        profileImageUrl.value = freshUrl;
      }
    } on ApiException catch (error) {
      AppLogger.logError('Failed to load sitter profile', error: error.message);
      if (AuthController.isLoginRequiredError(
        error.message,
        statusCode: error.statusCode,
      )) {
        await AuthController.handleLoginRequiredError();
        return;
      }
      if (_quietFailure667(error, attempt667)) return;
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'profile_load_error'.tr,
      );
    } catch (error) {
      AppLogger.logError('Failed to load sitter profile', error: error);
      final errorMessage = error.toString();
      if (AuthController.isLoginRequiredError(errorMessage)) {
        await AuthController.handleLoginRequiredError();
        return;
      }
      // 657 — panne réseau juste après un retour au premier plan : pas de
      // bandeau, le profil reste affiché, un réessai silencieux.
      if (Perf657.muteAndRetry(error,
          isRetry: retry657, retry: () => loadMyProfile(retry657: true))) {
        return;
      }
      if (_quietFailure667(error, attempt667)) return;
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'profile_load_error'.tr,
      );
    } finally {
      isLoading.value = false;
    }
  }

  void loadBlockedUsers() {
    // TODO: Replace with actual API call
    blockedUsers.value = [
      BlockedUser(
        id: '1',
        sitterId: 'sitter_1',
        name: 'Darlene Robertson',
        company: 'Pet Owner',
        profileImage: AppImages.placeholderImage,
        blockedAt: DateTime.now().subtract(const Duration(days: 5)),
      ),
      BlockedUser(
        id: '2',
        sitterId: 'sitter_2',
        name: 'John Smith',
        company: 'Pet Owner',
        profileImage: AppImages.placeholderImage,
        blockedAt: DateTime.now().subtract(const Duration(days: 3)),
      ),
      BlockedUser(
        id: '3',
        sitterId: 'sitter_3',
        name: 'Sarah Johnson',
        company: 'Pet Owner',
        profileImage: AppImages.placeholderImage,
        blockedAt: DateTime.now().subtract(const Duration(days: 1)),
      ),
      BlockedUser(
        id: '4',
        sitterId: 'sitter_4',
        name: 'Michael Brown',
        company: 'Pet Owner',
        profileImage: AppImages.placeholderImage,
        blockedAt: DateTime.now().subtract(const Duration(hours: 12)),
      ),
      BlockedUser(
        id: '5',
        sitterId: 'sitter_5',
        name: 'Emily Davis',
        company: 'Pet Owner',
        profileImage: AppImages.placeholderImage,
        blockedAt: DateTime.now().subtract(const Duration(hours: 6)),
      ),
      BlockedUser(
        id: '6',
        sitterId: 'sitter_6',
        name: 'David Wilson',
        company: 'Pet Owner',
        profileImage: AppImages.placeholderImage,
        blockedAt: DateTime.now().subtract(const Duration(hours: 2)),
      ),
    ];
  }

  void unblockUser(String userId) {
    // TODO: Implement API call to unblock user
    blockedUsers.removeWhere((user) => user.id == userId);
    CustomSnackbar.showSuccess(
      title: 'common_success'.tr,
      message: 'blocked_users_unblock_success'.tr,
    );
  }

  /// Shows the logout confirmation dialog. Mirrors [ProfileController.showLogoutDialog]
  /// so the sitter profile screen can call the same API on its own controller.
  void showLogoutDialog(BuildContext context) {
    CustomConfirmationDialog.show(
      context: context,
      message: 'logout_dialog_message'.tr,
      yesText: 'common_yes'.tr,
      cancelText: 'common_cancel'.tr,
      onYes: () async {
        if (Get.isRegistered<AuthController>()) {
          final authController = Get.find<AuthController>();
          await authController.logout();
        } else {
          Get.offAll(() => const LoginScreen());
        }
      },
    );
  }

  /// Navigates to the edit sitter profile screen.
  void editProfile() {
    navigateToEditProfile();
  }

  void saveBlockedUsers() {
    // TODO: Implement API call to save blocked users
    CustomSnackbar.showSuccess(
      title: 'common_success'.tr,
      message: 'blocked_users_save_success'.tr,
    );
    Get.back();
  }

  // Navigation methods
  /// v575 — `focusField` (facultatif) : champ à mettre en évidence à
  /// l'ouverture. Au retour, le profil est rechargé depuis le serveur.
  Future<void> navigateToEditProfile({String? focusField}) async {
    await Get.to(() => EditSitterProfileScreen(focusField: focusField));
    await loadMyProfile();
  }

  void navigateToChooseService() {
    // Get user email from storage
    final userProfile = _storage.read<Map<String, dynamic>>(
      StorageKeys.userProfile,
    );
    if (userProfile == null || userProfile['email'] == null) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'error_email_not_found'.tr,
      );
      return;
    }

    final email = userProfile['email'] as String;
    Get.to(
      () => ChooseServiceScreen(
        userType: 'pet_sitter',
        email: email,
        isFromProfile: true,
      ),
    );
  }

  void navigateToChangePassword() {
    Get.to(() => const ChangePasswordScreen(userType: 'pet_sitter'));
  }

  void navigateToAddCard() {
    Get.to(() => const AddCardScreen(userType: 'pet_sitter'));
  }

  void showLanguageDialog() {
    // v441 — sélecteur 6 langues propre (bottom sheet theme-aware).
    final ctx = Get.context;
    if (ctx != null) {
      showAppLanguagePicker(ctx, AppColors.sitterAccent);
    }
  }

  void navigateToBlockedUsers() {
    Get.to(() => const BlockedUsersScreen(userType: 'pet_sitter'));
  }

  void navigateToReviews() {
    Get.to(
      () => ReviewsScreen(
        serviceProviderName: 'Maryam Shakoor',
        phoneNumber: '04848204834',
        email: 'doisv@gmail.com',
        profileImagePath: AppImages.placeholderImage,
        serviceProviderId: '1',
      ),
    );
  }

  void navigateToDonate() {
    // TODO: Implement donate navigation
    CustomSnackbar.showWarning(
      title: 'common_coming_soon'.tr,
      message: 'donate_coming_soon'.tr,
    );
  }

  void navigateToPetsitterOnboarding() {
    Get.to(() => const PetsitterOnboardingScreen());
  }

  // v21.1.1 — Stripe Connect onboarding retiré (Stripe purgé). Le sitter
  // configure désormais ses payouts via l'écran IBAN (Airwallex Beneficiary).
  void navigateToStripeConnect() {
    CustomSnackbar.showWarning(
      title: 'payout_setup_title'.tr,
      message: 'payout_setup_msg'.tr,
    );
  }

  void navigateToPayoutStatus() {
    Get.to(() => const PayoutStatusScreen());
  }

  void navigateToBookings() {
    openMainTabOr(3, () => const SitterBookingsScreen());
  }

  // v406 — sauvegarde préférences/2FA via PATCH profil (PUT /users/:id/profile).
  UserController _userController() {
    if (Get.isRegistered<UserController>()) return Get.find<UserController>();
    return Get.put(UserController(UserRepository(Get.find<ApiClient>())));
  }

  Future<void> savePreferences(Map<String, dynamic> prefsJson) async {
    final id = profile.value?.id;
    if (id == null || id.isEmpty) return;
    prefsSaving.value = true;
    try {
      await _userController().updateUserProfile(id, {'preferences': prefsJson});
      await loadMyProfile();
    } catch (error) {
      AppLogger.logError('Failed to save sitter preferences', error: error);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'profile_update_failed'.tr,
      );
    } finally {
      prefsSaving.value = false;
    }
  }

  Future<void> setTwoFactor(bool enabled) async {
    final id = profile.value?.id;
    if (id == null || id.isEmpty) return;
    prefsSaving.value = true;
    try {
      await _userController()
          .updateUserProfile(id, {'twoFactorEnabled': enabled});
      await loadMyProfile();
      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: enabled ? 'profile_2fa_enabled'.tr : 'profile_2fa_disabled'.tr,
      );
    } catch (error) {
      AppLogger.logError('Failed to toggle sitter 2FA', error: error);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'profile_update_failed'.tr,
      );
    } finally {
      prefsSaving.value = false;
    }
  }

  /// v567 — Daniel : « si quelqu'un supprime son compte, demander 3 raisons ».
  /// La feuille « Avant de partir… » passe AVANT le dialogue de confirmation
  /// existant : si l'utilisateur la ferme, rien ne se passe.
  void showDeleteAccountDialog(BuildContext context) async {
    final answer = await showDeleteAccountReasonsSheet(
      context,
      accent: AppColors.sitterAccent,
    );
    if (answer == null) return;
    if (!context.mounted) return;

    CustomConfirmationDialog.show(
      context: context,
      message: 'delete_account_dialog_message'.tr,
      yesText: 'common_yes'.tr,
      cancelText: 'common_cancel'.tr,
      onYes: () async {
        await deleteAccount(
          reasons: answer.reasons,
          comment: answer.comment,
        );
      },
    );
  }

  /// v567 — [reasons] (1 à 3 identifiants stables) et [comment] facultatif
  /// sont enregistrés côté serveur AVANT la suppression. Une liste vide reste
  /// acceptée (appels historiques).
  Future<void> deleteAccount({
    List<String> reasons = const <String>[],
    String comment = '',
  }) async {
    Get.dialog(
      // 662 — voile teinté du profil (GetX met Colors.black54 par défaut).
      barrierColor: AppColors.modalBarrier(),

      const Center(child: CircularProgressIndicator()),
      barrierDismissible: false,
    );
    try {
      await _sitterRepository.deleteAccount(reasons: reasons, comment: comment);

      // Clear authentication token and user data
      // v23.1 part 125 — Phase 2 audit C4 : purge SecureTokenStore aussi.
      await SecureTokenStore.instance.clear();
      await _storage.remove(StorageKeys.authToken);
      await _storage.remove(StorageKeys.userProfile);
      await _storage.remove(StorageKeys.userRole);
      Units657.clearAccount();

      CustomSnackbar.showSuccess(
        title: 'delete_account_success_title'.tr,
        message: 'delete_account_success_message'.tr,
      );

      // Navigate to login screen
      Get.offAll(() => const LoginScreen());
    } on ApiException catch (error) {
      AppLogger.logError('Failed to delete account', error: error.message);
      // v576 — message serveur anglais → clé traduite.
      CustomSnackbar.showError(
        title: 'delete_account_failed_title'.tr,
        message: errorKeyFor(error, fallbackKey: 'delete_account_failed_generic'),
      );
    } catch (error) {
      AppLogger.logError('Failed to delete account', error: error);
      CustomSnackbar.showError(
        title: 'delete_account_failed_title'.tr,
        message: 'delete_account_failed_generic'.tr,
      );
    } finally {
      if (Get.isDialogOpen == true) Get.back();
    }
  }

  void showUnblockUserDialog(
    BuildContext context,
    String blockId,
    String userName,
  ) {
    CustomConfirmationDialog.show(
      context: context,
      message: 'blocked_users_unblock_dialog_message'.trParams({
        'name': userName,
      }),
      yesText: 'common_yes'.tr,
      cancelText: 'common_cancel'.tr,
      onYes: () {
        unblockUser(blockId);
      },
    );
  }
}
