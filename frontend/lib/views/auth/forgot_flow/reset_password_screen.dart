import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/forgot_password_controller.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/auth/forgot_flow/forgot_password_screen.dart';
import 'package:hopetsit/views/auth/forgot_flow/password_reset_success_screen.dart';
import 'package:hopetsit/widgets/custom_text_field.dart';
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// v569 — RENDU SEULEMENT : la `formKey` locale, les deux contrôleurs de mot
/// de passe, `validatePassword` / `validateConfirmPassword`, `resetPassword`
/// et la navigation vers l'écran de succès sont inchangés. 667 — nouveau design.
class ResetPasswordScreen extends StatelessWidget {
  const ResetPasswordScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final controller = Get.find<ForgotPasswordController>();
    final formKey = GlobalKey<FormState>(); // Local form key for this screen
    return ForgotFlowPage667(
      bar: 'forgot_password_create_new_title'.tr,
      title: 'forgot_password_set_new_title'.tr,
      subtitle: 'forgot_password_set_new_message'.tr,
      pose: RexPose667.heart,
      children: <Widget>[
        Form(
          key: formKey,
          child: Column(children: <Widget>[
            CustomTextField(
              labelText: 'change_password_new_label'.tr,
              hintText: 'forgot_password_new_hint'.tr,
              controller: controller.newPasswordController,
              obscureText: true,
              showPasswordToggle: true,
              textInputAction: TextInputAction.next,
              validator: controller.validatePassword,
            ),
            const SizedBox(height: 8),
            CustomTextField(
              labelText: 'change_password_confirm_label'.tr,
              hintText: 'forgot_password_confirm_hint'.tr,
              controller: controller.confirmPasswordController,
              obscureText: true,
              showPasswordToggle: true,
              textInputAction: TextInputAction.done,
              validator: controller.validateConfirmPassword,
            ),
          ]),
        ),
        const SizedBox(height: 14),
        Obx(
          () => Primary661(
            label: controller.isLoading.value
                ? 'forgot_password_resetting'.tr
                : 'forgot_password_reset_button'.tr,
            accent: AppColors.primaryColor,
            loading: controller.isLoading.value,
            onTap: controller.isLoading.value
                ? null
                : () async {
                    final success = await controller.resetPassword(formKey: formKey);
                    if (success) {
                      Get.to(
                        () => const PasswordResetSuccessScreen(),
                        transition: Transition.rightToLeft,
                      );
                    }
                  },
          ),
        ),
      ],
    );
  }
}
