import 'package:hopetsit/widgets/paw_pattern_background.dart';
import 'dart:async' show Timer;
import 'dart:io';

import 'package:get/get.dart';
import 'package:flutter/material.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/booking/booking_agreement_screen.dart';
import 'package:hopetsit/views/booking/bookings_history_screen.dart';
import 'package:hopetsit/views/profile/edit_owner_profile_screen.dart';
import 'package:hopetsit/views/profile/widgets/delete_account_reasons_sheet.dart';
import 'package:hopetsit/views/profile/widgets/appearance_language_section.dart';
import 'package:hopetsit/views/profile/widgets/profile_settings_host.dart';
import 'package:hopetsit/views/profile/view_task_screen.dart';
import 'package:image_picker/image_picker.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/controllers/user_controller.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/data/network/secure_token_store.dart';
import 'package:hopetsit/models/profile_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/repositories/user_repository.dart';
import 'package:hopetsit/utils/app_images.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/pick_image657.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/utils/profile_display_cache.dart';
import 'package:hopetsit/views/auth/login_screen.dart';
import 'package:hopetsit/views/profile/add_card_screen.dart';
import 'package:hopetsit/views/profile/change_password_screen.dart';
import 'package:hopetsit/views/profile/add_task_screen.dart';
import 'package:hopetsit/views/profile/blocked_users_screen.dart';
import 'package:hopetsit/views/profile/my_pets_screen.dart';
import 'package:hopetsit/views/reviews/reviews_screen.dart';
import 'package:hopetsit/views/auth/choose_service_screen.dart';
import 'package:hopetsit/widgets/custom_confirmation_dialog.dart';
import 'package:hopetsit/utils/server_error_message.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/utils/units657.dart';

class ProfileController extends GetxController implements ProfileSettingsHost {
  ProfileController({
    OwnerRepository? ownerRepository,
    UserRepository? userRepository,
    GetStorage? storage,
  }) : _ownerRepository =
           ownerRepository ??
           (Get.isRegistered<OwnerRepository>()
               ? Get.find<OwnerRepository>()
               : throw Exception(
                   'OwnerRepository not registered. Please ensure setupDependencies() is called.',
                 )),
       _userRepository =
           userRepository ??
           (Get.isRegistered<UserRepository>()
               ? Get.find<UserRepository>()
               : throw Exception(
                   'UserRepository not registered. Please ensure setupDependencies() is called.',
                 )),
       _storage = storage ?? GetStorage();

  final OwnerRepository _ownerRepository;
  final UserRepository _userRepository;
  final GetStorage _storage;

  // Observable variables
  final RxBool isLoading = false.obs;
  final RxString userName = ''.obs;
  final RxString phoneNumber = ''.obs;
  final RxString email = ''.obs;
  final RxString profileImageUrl = ''.obs;
  final Rxn<ProfileModel> profile = Rxn<ProfileModel>();
  final RxBool isUploadingImage = false.obs;

  // v406 refonte — onglet actif du profil (0=Profil, 1=Préférences, 2=Sécurité)
  // + état de sauvegarde des préférences/2FA.
  final RxInt profileTab = 0.obs;
  final RxBool prefsSaving = false.obs;

  // Blocked users list
  final RxList<BlockedUser> blockedUsers = <BlockedUser>[].obs;
  final RxBool isLoadingBlockedUsers = false.obs;

  final ImagePicker _imagePicker = ImagePicker();

  @override
  void onInit() {
    super.onInit();
    // Skip authenticated API calls when no token (e.g. signup flow before login).
    final token = SecureTokenStore.currentToken();
    if (token != null && token.isNotEmpty) {
      applyStoredUserProfileDisplay();
      // v592 — Daniel : « ça clignote, ça tremble sur mon profil le temps que
      // ça s'installe ». Le dernier profil connu de CE compte est affiché tout
      // de suite ; la réponse serveur le remplace ensuite en place, sans que
      // la page change de forme.
      _restoreCachedProfile();
      loadMyProfile();
      loadBlockedUsers();
    }
  }

  /// Fills [userName] / [profileImageUrl] from [StorageKeys.userProfile] when
  /// still empty. Helps app bars show the name immediately after signup/OTP
  /// and keeps UI correct if [ProfileController] was created before the token existed.
  void applyStoredUserProfileDisplay() {
    final raw = _storage.read(StorageKeys.userProfile);
    if (raw is! Map) return;
    final map = Map<String, dynamic>.from(raw);
    final name = map['name'] as String?;
    if (userName.value.isEmpty && name != null && name.trim().isNotEmpty) {
      userName.value = name.trim();
    }
    final avatar = map['avatar'];
    if (profileImageUrl.value.isEmpty && avatar is Map) {
      final url = avatar['url'] as String?;
      if (url != null && url.trim().isNotEmpty) {
        profileImageUrl.value = url.trim();
      }
    }
  }

  String _storedUserId() {
    final raw = _storage.read(StorageKeys.userProfile);
    if (raw is! Map) return '';
    return (raw['id'] ?? raw['_id'] ?? '').toString();
  }

  String _storedRole() =>
      (_storage.read(StorageKeys.userRole) ?? '').toString().toLowerCase();

  /// v592 — profil en cache (même compte, même rôle) → affichage immédiat.
  void _restoreCachedProfile() {
    try {
      if (profile.value != null) return;
      final cached = ProfileDisplayCache.read(
        _storage,
        role: _storedRole(),
        userId: _storedUserId(),
      );
      if (cached == null) return;
      final p = ProfileModel.fromJson(cached);
      profile.value = p;
      if (userName.value.isEmpty && p.name.trim().isNotEmpty) {
        userName.value = p.name;
      }
      if (profileImageUrl.value.isEmpty && p.avatar.url.trim().isNotEmpty) {
        profileImageUrl.value = p.avatar.url;
      }
    } catch (_) {/* cache illisible : on attend simplement le serveur */}
  }

  /// Loads `/users/me/profile` when we have a token but no display name yet
  /// (e.g. controller registered before auth).
  void ensureProfileLoadedForSession() {
    final token = SecureTokenStore.currentToken();
    if (token == null || token.isEmpty) return;
    if (isLoading.value) return;
    if (userName.value.isNotEmpty) return;
    loadMyProfile();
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

  /// Loads the current user's profile from the API.
  Future<void> loadMyProfile({int attempt667 = 0}) async {
    isLoading.value = true;

    try {
      // Get or create UserController
      UserController userController;
      if (Get.isRegistered<UserController>()) {
        userController = Get.find<UserController>();
      } else {
        userController = Get.put(UserController(_userRepository));
      }

      await userController.loadMyProfile();

      // Use the profile model from UserController
      if (userController.profile.value != null) {
        final profileData = userController.profile.value!;
        profile.value = profileData;
        // v586 — « Mon fond » : le compte fait foi (3 profils, site).
        PawWallpaperPrefs.syncFromAccount(profileData.preferences.wallpaperKnown
            ? profileData.preferences.wallpaper
            : null);
        // v592 — jamais de retour en arrière vers du vide : une réponse sans
        // nom ou sans photo (réponse partielle) faisait repasser l'en-tête
        // par l'initiale puis de nouveau par la photo — le « clignotement ».
        if (profileData.name.trim().isNotEmpty || userName.value.isEmpty) {
          userName.value = profileData.name;
        }
        email.value = profileData.email;
        phoneNumber.value = profileData.mobile;
        if (profileData.avatar.url.trim().isNotEmpty ||
            profileImageUrl.value.isEmpty) {
          profileImageUrl.value = profileData.avatar.url;
        }
        final rawProfile = userController.userProfile['profile'];
        if (rawProfile is Map) {
          ProfileDisplayCache.write(
            _storage,
            role: _storedRole(),
            userId: _storedUserId(),
            data: Map<String, dynamic>.from(rawProfile),
          );
        }
        // v420 — Daniel : "photo profil grise sur la map" + "profil pas à
        // jour dans les onglets". Cause : le profil PERSISTANT (GetStorage
        // userProfile), lu par le marqueur PawMap et plusieurs écrans,
        // n'était écrit qu'au login → jamais rafraîchi après modif/upload
        // photo. On le resynchronise à chaque chargement du profil.
        _persistFreshProfile(profileData);
      }
    } on ApiException catch (error) {
      AppLogger.logError('Failed to load profile', error: error.message);
      if (_quietFailure667(error, attempt667)) return;
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'profile_load_error'.tr,
      );
    } catch (error) {
      AppLogger.logError('Failed to load profile', error: error);
      _quietFailure667(error, attempt667); // réessai seul, jamais de bandeau ici
    } finally {
      isLoading.value = false;
    }
  }

  /// v420 — resynchronise le profil PERSISTANT (GetStorage userProfile) avec
  /// les données fraîches du backend, en gardant le format plat attendu par
  /// les lecteurs existants (marqueur PawMap lit `avatar['url']` + `id`,
  /// home/chat lisent name/email…). On ne touche qu'aux champs mutables.
  void _persistFreshProfile(ProfileModel p) {
    try {
      final raw = _storage.read(StorageKeys.userProfile);
      final map = raw is Map
          ? Map<String, dynamic>.from(raw)
          : <String, dynamic>{};
      if (p.name.trim().isNotEmpty) map['name'] = p.name;
      if (p.email.trim().isNotEmpty) map['email'] = p.email;
      if (p.mobile.trim().isNotEmpty) map['mobile'] = p.mobile;
      // avatar stocké en Map {url, publicId} (compat lecteurs existants).
      //
      // v532 — TROU du correctif v523 : cette écriture était INCONDITIONNELLE,
      // contrairement aux champs ci-dessus. Or _persistFreshProfile est appelé
      // à chaque loadMyProfile(), donc juste APRÈS le login que v523 protège.
      // Si la réponse serveur arrive sans avatar (parsing en échec →
      // ProfileAvatar.fromJson({}), réponse partielle…), la photo valide était
      // écrasée par du vide dans le cache → photo grise sur la PawMap, dans le
      // chat et sur les cartes. On ne rétrograde plus vers du vide.
      final freshAvatarUrl = p.avatar.url.trim();
      if (freshAvatarUrl.isNotEmpty) {
        map['avatar'] = p.avatar.toJson();
      } else if (map['avatar'] == null) {
        map['avatar'] = p.avatar.toJson();
      }
      _storage.write(StorageKeys.userProfile, map);
    } catch (_) {/* defensive — non bloquant */}
    // 657 — unités : pays du compte (champ `country`, ISO-2, jamais
    // l'indicatif téléphonique) → miles / livres si anglais + US.
    Units657.syncAccount(p.country);
  }

  Future<void> loadBlockedUsers() async {
    isLoadingBlockedUsers.value = true;

    try {
      final blocksList = await _ownerRepository.getBlockedUsers();
      blockedUsers.value = blocksList.map((block) {
        return BlockedUser(
          id: block.id,
          sitterId: block.blocked.id,
          name: block.blocked.name,
          company: block.blocked.service.isNotEmpty
              ? block.blocked.service.join(', ')
              : 'Pet Sitter',
          profileImage: block.blocked.avatar.url.isNotEmpty
              ? block.blocked.avatar.url
              : '',
          blockedAt: DateTime.parse(block.createdAt),
        );
      }).toList();
    } on ApiException catch (error) {
      AppLogger.logError('Failed to load blocked users', error: error.message);
      blockedUsers.clear();
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'profile_blocked_users_load_error'.tr,
      );
    } catch (error) {
      AppLogger.logError('Failed to load blocked users', error: error);
      blockedUsers.clear();
    } finally {
      isLoadingBlockedUsers.value = false;
    }
  }

  Future<void> unblockUser(String userId) async {
    // Find the blocked user to get the sitterId
    final blockedUser = blockedUsers.firstWhere(
      (user) => user.id == userId,
      orElse: () => BlockedUser(
        id: '',
        sitterId: '',
        name: '',
        company: '',
        profileImage: '',
        blockedAt: DateTime.now(),
      ),
    );

    if (blockedUser.id.isEmpty || blockedUser.sitterId.isEmpty) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'profile_user_not_found'.tr,
      );
      return;
    }

    try {
      await _ownerRepository.unblockSitter(sitterId: blockedUser.sitterId);

      // Reload the blocked users list
      await loadBlockedUsers();

      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'profile_unblock_success'.tr,
      );
    } on ApiException catch (error) {
      CustomSnackbar.showError(
        title: 'profile_unblock_failed'.tr,
        message: errorKeyFor(error, fallbackKey: 'profile_unblock_failed_generic'),
      );
    } catch (error) {
      AppLogger.logError('Failed to unblock user', error: error);
      CustomSnackbar.showError(
        title: 'profile_unblock_failed'.tr,
        message: 'profile_unblock_failed_generic'.tr,
      );
    }
  }

  // void saveBlockedUsers() {
  //   // TODO: Implement API call to save blocked users
  //   CustomSnackbar.showSuccess(
  //     title: 'snackbar_text_success',
  //     message: 'snackbar_text_blocked_users_saved_successfully',
  //   );
  //   Get.back();
  // }

  // Navigation methods
  void navigateToViewTask() {
    Get.to(() => const ViewTaskScreen());
  }

  void navigateToAddTasks() {
    Get.to(() => const AddTaskScreen());
  }

  void navigateToBookingsHistory() {
    Get.to(() => const BookingsHistoryScreen());
  }

  void navigateToBookingAgreement() {
    Get.to(
      () => BookingAgreementScreen(
        booking: BookingModel(
          id: '',
          petName: '',
          petWeight: '',
          petHeight: '',
          petColor: '',
          description: '',
          date: '',
          timeSlot: '',
          status: '',
          createdAt: '',
          updatedAt: '',
          owner: BookingUser(
            id: '',
            name: '',
            email: '',
            mobile: '',
            language: '',
            address: '',
            acceptedTerms: false,
            service: [],
            verified: false,
            createdAt: '',
            updatedAt: '',
            avatar: BookingAvatar(url: '', publicId: ''),
          ),
          sitter: BookingSitter(
            id: '',
            name: '',
            email: '',
            mobile: '',
            language: '',
            address: '',
            rate: '',
            skills: '',
            bio: '',
            acceptedTerms: false,
            service: [],
            verified: false,
            rating: 0,
            reviewsCount: 0,
            feedback: [],
            hourlyRate: 0,
            createdAt: '',
            updatedAt: '',
            avatar: BookingAvatar(url: '', publicId: ''),
          ),
          pets: [],
        ),
      ),
    );
  }

  void navigateToChangePassword() {
    Get.to(() => const ChangePasswordScreen(userType: 'pet_owner'));
  }

  void navigateToAddCard() {
    Get.to(() => const AddCardScreen(userType: 'pet_owner'));
  }

  /// v576 — `Future` ATTENDABLE : la pastille « Mes animaux » de la barre de
  /// complétion recharge le profil au RETOUR de cet écran. Tant que la
  /// méthode était `void`, le rechargement partait à l'ouverture et le
  /// pourcentage ne bougeait pas après l'ajout d'un animal.
  Future<void> navigateToEditPetProfile() async {
    await Get.to(() => const MyPetsScreen());
  }

  /// v575 — `focusField` (facultatif) : champ à mettre en évidence à
  /// l'ouverture, envoyé par la barre « profil complété ». Au retour, le
  /// profil est rechargé DEPUIS LE SERVEUR pour que le pourcentage bouge.
  Future<void> navigateToEditProfile({String? focusField}) async {
    await Get.to(() => EditOwnerProfileScreen(focusField: focusField));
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
        userType: 'pet_owner',
        email: email,
        isFromProfile: true,
      ),
    );
  }

  void showLanguageDialog() {
    // v441 — sélecteur 6 langues propre (bottom sheet theme-aware) partagé avec
    // « Modifier le profil ». Remplace l'ancien Get.defaultDialog fond blanc
    // (illisible en mode sombre).
    final ctx = Get.context;
    if (ctx != null) {
      showAppLanguagePicker(ctx, AppColors.primaryColor);
    }
  }

  void navigateToBlockedUsers() {
    Get.to(() => const BlockedUsersScreen(userType: 'pet_owner'));
  }

  void navigateToReviews() {
    Get.to(
      () => ReviewsScreen(
        serviceProviderName: 'Darlene Robertson',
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

  /// v567 — Daniel : « si quelqu'un supprime son compte, demander 3 raisons ».
  /// La feuille « Avant de partir… » passe AVANT le dialogue de confirmation
  /// existant : si l'utilisateur la ferme, rien ne se passe.
  void showDeleteAccountDialog(BuildContext context) async {
    final answer = await showDeleteAccountReasonsSheet(
      context,
      accent: AppColors.activeRoleAccent(),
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

  /// v406 — sauvegarde les préférences (toggles maquette) via PATCH profil.
  /// Met à jour optimistement profile.value puis persiste (additif backend).
  Future<void> savePreferences(Map<String, dynamic> prefsJson) async {
    final id = profile.value?.id;
    if (id == null || id.isEmpty) return;
    prefsSaving.value = true;
    try {
      final uc = Get.isRegistered<UserController>()
          ? Get.find<UserController>()
          : Get.put(UserController(_userRepository));
      await uc.updateUserProfile(id, {'preferences': prefsJson});
      await loadMyProfile();
    } catch (error) {
      AppLogger.logError('Failed to save preferences', error: error);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'profile_update_failed'.tr,
      );
    } finally {
      prefsSaving.value = false;
    }
  }

  /// v406 — active/désactive la double authentification (2FA).
  Future<void> setTwoFactor(bool enabled) async {
    final id = profile.value?.id;
    if (id == null || id.isEmpty) return;
    prefsSaving.value = true;
    try {
      final uc = Get.isRegistered<UserController>()
          ? Get.find<UserController>()
          : Get.put(UserController(_userRepository));
      await uc.updateUserProfile(id, {'twoFactorEnabled': enabled});
      await loadMyProfile();
      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: enabled ? 'profile_2fa_enabled'.tr : 'profile_2fa_disabled'.tr,
      );
    } catch (error) {
      AppLogger.logError('Failed to toggle 2FA', error: error);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'profile_update_failed'.tr,
      );
    } finally {
      prefsSaving.value = false;
    }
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
      await _userRepository.deleteAccount(reasons: reasons, comment: comment);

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
    String userId,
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
        unblockUser(userId);
      },
    );
  }

  void showLogoutDialog(BuildContext context) {
    CustomConfirmationDialog.show(
      context: context,
      message: 'logout_dialog_message'.tr,
      yesText: 'common_yes'.tr,
      cancelText: 'common_cancel'.tr,
      onYes: () async {
        // Get AuthController and call logout
        if (Get.isRegistered<AuthController>()) {
          final authController = Get.find<AuthController>();
          await authController.logout();
        } else {
          // Fallback: navigate to login if AuthController is not registered
          Get.offAll(() => const LoginScreen());
        }
      },
    );
  }

  void editProfile() {
    // TODO: Implement edit profile functionality
    CustomSnackbar.showWarning(
      title: 'edit_profile_title'.tr,
      message: 'profile_edit_coming_soon'.tr,
    );
  }

  /// Picks an image from gallery and uploads it as profile picture.
  Future<void> pickAndUploadProfilePicture() async {
    try {
      // 657 — même sélecteur ; hors release, le banc peut fournir l'image.
      final XFile? pickedFile = await pickImageOrBench657(
        BenchPick657.profile,
        () => _imagePicker.pickImage(
          source: ImageSource.gallery,
          imageQuality: 85,
          // Ensure we only pick valid image formats
          preferredCameraDevice: CameraDevice.rear,
        ),
      );

      if (pickedFile == null) {
        return; // User cancelled
      }

      // Verify the file extension is valid
      final fileExtension = pickedFile.path.split('.').last.toLowerCase();
      if (!['jpg', 'jpeg', 'png', 'webp'].contains(fileExtension)) {
        CustomSnackbar.showError(
          title: 'profile_invalid_file_type'.tr,
          message: 'profile_invalid_file_type_message'.tr,
        );
        return;
      }

      final imageFile = File(pickedFile.path);
      await uploadProfilePicture(imageFile);
    } catch (error) {
      AppLogger.logError('Failed to pick image', error: error);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'profile_image_pick_failed'.tr,
      );
    }
  }

  /// Uploads the profile picture to the server.
  Future<void> uploadProfilePicture(File imageFile) async {
    isUploadingImage.value = true;

    try {
      final response = await _userRepository.updateProfilePicture(imageFile);

      // Extract the updated profile picture URL from response
      final profileData = response['profile'] as Map<String, dynamic>?;
      if (profileData != null) {
        final avatar = profileData['avatar'] as Map<String, dynamic>?;
        if (avatar != null) {
          final newImageUrl = avatar['url'] as String? ?? '';
          profileImageUrl.value = newImageUrl;

          // Update the profile model if it exists
          if (profile.value != null) {
            profile.value = ProfileModel.fromJson(profileData);
          }
        }
      }

      // Reload profile to get updated data
      await loadMyProfile();

      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'profile_picture_update_success'.tr,
      );
    } on ApiException catch (error) {
      AppLogger.logError(
        'Failed to upload profile picture',
        error: error.message,
      );
      CustomSnackbar.showError(
        title: 'profile_upload_failed'.tr,
        message: errorKeyFor(error, fallbackKey: 'profile_upload_failed_generic'),
      );
    } catch (error) {
      AppLogger.logError('Failed to upload profile picture', error: error);
      CustomSnackbar.showError(
        title: 'profile_upload_failed'.tr,
        message: 'profile_upload_failed_generic'.tr,
      );
    } finally {
      isUploadingImage.value = false;
    }
  }
}
