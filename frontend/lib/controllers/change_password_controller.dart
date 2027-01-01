import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/repositories/auth_repository.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/views/guest/password_card650.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';

class ChangePasswordController extends GetxController {
  final String userType;

  ChangePasswordController({required this.userType});

  final formKey = GlobalKey<FormState>();
  final newPasswordController = TextEditingController();
  final confirmPasswordController = TextEditingController();

  final RxBool isLoading = false.obs;

  /// 650d — compte né du parcours court (e-mail + code) : il n'a AUCUN mot de
  /// passe, la personne en CRÉE un. Lu une fois à l'ouverture (le drapeau
  /// tombe à l'enregistrement, le titre ne doit pas changer sous les yeux).
  late final bool creating;

  late final AuthRepository _authRepository;
  late final SitterRepository? _sitterRepository;

  @override
  void onInit() {
    super.onInit();
    creating = PasswordTodo650.pendingForCurrentUser();
    _authRepository = Get.find<AuthRepository>();
    if (userType == 'pet_sitter') {
      _sitterRepository = Get.find<SitterRepository>();
    } else {
      _sitterRepository = null;
    }
  }

  @override
  void onClose() {
    newPasswordController.dispose();
    confirmPasswordController.dispose();
    super.onClose();
  }

  String? validateNewPassword(String? value) {
    if (value == null || value.isEmpty) {
      return 'error_password_required'.tr;
    }
    if (value.length < 8) {
      return 'error_password_length'.tr;
    }
    return null;
  }

  String? validateConfirmPassword(String? value) {
    if (value == null || value.isEmpty) {
      return 'error_password_confirm_required'.tr;
    }
    if (value != newPasswordController.text) {
      return 'error_password_match'.tr;
    }
    return null;
  }

  Future<void> savePassword() async {
    // Validate form fields
    if (!(formKey.currentState?.validate() ?? false)) {
      CustomSnackbar.showError(
        title: 'change_password_validation_error'.tr,
        message: 'change_password_fields_required'.tr,
      );
      return;
    }

    // Check if passwords match
    if (newPasswordController.text.trim() !=
        confirmPasswordController.text.trim()) {
      CustomSnackbar.showError(
        title: 'change_password_validation_error'.tr,
        message: 'snackbar_text_passwords_do_not_match'.tr,
      );
      return;
    }

    // Check if both fields are empty
    if (newPasswordController.text.trim().isEmpty &&
        confirmPasswordController.text.trim().isEmpty) {
      CustomSnackbar.showError(
        title: 'change_password_validation_error'.tr,
        message: 'change_password_new_required'.tr,
      );
      return;
    }

    isLoading.value = true;

    try {
      // 676 (NEO, décision de Daniel du 29/12) — changer son mot de passe
      // déconnecte les AUTRES téléphones. Le serveur coupe tous les accès
      // d'avant et rend un accès neuf pour celui-ci : on l'enregistre tout de
      // suite, avant toute autre requête.
      bool othersClosed = false;
      await ApiClient.duringSessionSwap676(() async {
        // Use SitterRepository for pet_sitter, otherwise use AuthRepository
        final Map<String, dynamic> res =
            (userType == 'pet_sitter' && _sitterRepository != null)
                ? await _sitterRepository.changePassword(
                    newPassword: newPasswordController.text.trim(),
                    confirmPassword: confirmPasswordController.text.trim(),
                  )
                : await _authRepository.changePassword(
                    newPassword: newPasswordController.text.trim(),
                    confirmPassword: confirmPasswordController.text.trim(),
                  );
        final String token = (res['token'] ?? '').toString();
        if (token.isNotEmpty) {
          await Get.find<AuthController>().adoptNewSession676(token);
        }
        othersClosed = res['otherSessionsClosed'] == true;
      });

      // Clear fields after successful save
      newPasswordController.clear();
      confirmPasswordController.clear();

      // 650 — le compte né du parcours court a maintenant un mot de passe.
      PasswordTodo650.done();

      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: (creating
                ? 'pwd650_create_success'
                : (othersClosed ? 'secu676_changed_others' : 'change_password_success'))
            .tr,
      );

      // Navigate back after a short delay to ensure snackbar is visible
      await Future.delayed(const Duration(milliseconds: 500));
      Get.back();
    } on ApiException catch (error) {
      // 676 — accès déjà coupé : le retour à la connexion le dit.
      if (ApiClient.isRevokedBody676(error.statusCode ?? 0, error.details)) return;
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: error.message,
      );
    } catch (e) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'change_password_failed'.tr,
      );
    } finally {
      isLoading.value = false;
    }
  }
}
