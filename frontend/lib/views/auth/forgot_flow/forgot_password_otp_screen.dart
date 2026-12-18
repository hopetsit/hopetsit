import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/forgot_password_controller.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/auth/forgot_flow/forgot_password_screen.dart';
import 'package:hopetsit/views/auth/forgot_flow/reset_password_screen.dart';
import 'package:hopetsit/views/auth/widgets/entry667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667;
import 'package:hopetsit/widgets/ui661.dart';

/// v569 — RENDU SEULEMENT : longueur du code (6), `otpController`,
/// `verifyPasswordResetOTP`, `resendOTP`, le compte à rebours et le retour
/// « ce n'est pas mon e-mail » sont inchangés. 667 — nouveau design.
class ForgotPasswordOtpScreen extends StatelessWidget {
  const ForgotPasswordOtpScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final controller = Get.find<ForgotPasswordController>();
    final Color brand = D667.accent(context, AppColors.primaryColor);
    return Obx(() {
      // Lus ici : l'adresse et le compte à rebours changent à l'écran.
      final String mail = controller.currentEmail.value;
      final int left = controller.countdownSeconds.value;
      final bool busy = controller.isLoading.value;
      final bool resending = controller.isResending.value;
      return ForgotFlowPage667(
        bar: 'forgot_password_verify_code_title'.tr,
        title: 'forgot_password_enter_code_title'.tr,
        subtitle: 'forgot_password_code_sent_to'.tr.replaceAll('@email', mail),
        children: <Widget>[
          EntryPin667(
            accent: AppColors.primaryColor,
            controller: controller.otpController,
            onCompleted: (_) {},
          ),
          const SizedBox(height: 16),
          Primary661(
            label: busy
                ? 'forgot_password_verifying'.tr
                : 'forgot_password_verify_code_title'.tr,
            accent: AppColors.primaryColor,
            loading: busy,
            onTap: busy
                ? null
                : () async {
                    final success = await controller.verifyPasswordResetOTP();
                    if (success) {
                      Get.to(
                        () => const ResetPasswordScreen(),
                        transition: Transition.rightToLeft,
                      );
                    }
                  },
          ),
          const SizedBox(height: 4),
          if (left > 0)
            EntryNote667('forgot_password_resend_in'.tr.replaceAll('@seconds', '$left'))
          else if (resending)
            Padding(
              padding: const EdgeInsets.all(12),
              child: Center(
                child: SizedBox(
                    width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2.2, color: brand)),
              ),
            )
          else
            Center(
              child: Link661(
                label: 'forgot_password_resend_code'.tr,
                color: brand,
                onTap: () => controller.resendOTP(),
              ),
            ),
          const SizedBox(height: 4),
          Text('forgot_password_wrong_email'.tr,
              textAlign: TextAlign.center, style: inter667(size: 13, color: D667.soft(context))),
          Center(
            child: Link661(
              label: 'forgot_password_change_email'.tr,
              color: brand,
              onTap: () => Get.back<void>(),
            ),
          ),
        ],
      );
    });
  }
}
