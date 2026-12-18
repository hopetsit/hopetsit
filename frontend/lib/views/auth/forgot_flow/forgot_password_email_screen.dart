import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/forgot_password_controller.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/auth/forgot_flow/forgot_password_otp_screen.dart';
import 'package:hopetsit/views/auth/forgot_flow/forgot_password_screen.dart';
import 'package:hopetsit/widgets/custom_text_field.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// v569 — RENDU SEULEMENT : `Get.put(ForgotPasswordController(...))`, la
/// `formKey` locale, `requestPasswordResetOTP`, `startCountdown()` et la
/// navigation vers l'écran de code sont inchangés. 667 — nouveau design.
class ForgotPasswordEmailScreen extends StatelessWidget {
  const ForgotPasswordEmailScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final controller = Get.put(ForgotPasswordController(Get.find()));
    final formKey = GlobalKey<FormState>(); // Local form key for this screen
    return ForgotFlowPage667(
      bar: 'forgot_password'.tr,
      title: 'forgot_password_reset_title'.tr,
      subtitle: 'forgot_password_reset_message'.tr,
      children: <Widget>[
        Form(
          key: formKey,
          child: CustomTextField(
            labelText: 'forgot_password_email_label'.tr,
            hintText: 'hint_email'.tr,
            controller: controller.emailController,
            keyboardType: TextInputType.emailAddress,
            textInputAction: TextInputAction.done,
            validator: controller.validateEmail,
          ),
        ),
        const SizedBox(height: 14),
        Obx(
          () => Primary661(
            label: controller.isLoading.value
                ? 'forgot_password_sending_code'.tr
                : 'forgot_password_send_code'.tr,
            accent: AppColors.primaryColor,
            loading: controller.isLoading.value,
            onTap: controller.isLoading.value
                ? null
                : () async {
                    final success =
                        await controller.requestPasswordResetOTP(formKey: formKey);
                    if (success) {
                      controller.startCountdown();
                      Get.to(
                        () => const ForgotPasswordOtpScreen(),
                        transition: Transition.rightToLeft,
                      );
                    }
                  },
          ),
        ),
        const SizedBox(height: 4),
        Center(
          child: Link661(
            label: '${'forgot_password_remember'.tr.trim()} ${'title_login'.tr}',
            color: D667.accent(context, AppColors.primaryColor),
            onTap: () => Get.back<void>(),
          ),
        ),
      ],
    );
  }
}
