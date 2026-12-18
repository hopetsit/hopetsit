import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/auth/login_screen.dart';
import 'package:hopetsit/views/auth/widgets/entry667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart' show ProfileInfoBanner;
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// Mot de passe changé : on ne revient qu'à la connexion
/// (`Get.offAll(() => const LoginScreen())`, inchangé). 667 — nouveau design.
class PasswordResetSuccessScreen extends StatelessWidget {
  const PasswordResetSuccessScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return EntryPage667(
      children: <Widget>[
        EntryHero667(
          title: 'forgot_password_reset_success_title'.tr,
          sub: 'forgot_password_reset_success_message'.tr,
          pose: RexPose667.happy,
        ),
        _done(context, Icons.mail_outline, 'forgot_password_email_verified_title'.tr,
            'forgot_password_email_verified_subtitle'.tr),
        _done(context, Icons.lock_outline, 'forgot_password_password_updated_title'.tr,
            'forgot_password_password_updated_subtitle'.tr),
        const SizedBox(height: 8),
        Primary661(
          label: 'forgot_password_login_new_password'.tr,
          accent: AppColors.primaryColor,
          onTap: () => Get.offAll(() => const LoginScreen()),
        ),
        const SizedBox(height: 12),
        ProfileInfoBanner(
          text: 'forgot_password_security_warning'.tr,
          accent: AppColors.primaryColor,
          icon: Icons.info_outline,
        ),
      ],
    );
  }

  Widget _done(BuildContext context, IconData icon, String title, String sub) => Container(
        margin: const EdgeInsets.only(bottom: 8),
        padding: const EdgeInsets.fromLTRB(11, 10, 12, 10),
        decoration: BoxDecoration(color: D667.card(context), borderRadius: BorderRadius.circular(18)),
        child: Row(children: <Widget>[
          Container(
            width: 38,
            height: 38,
            alignment: Alignment.center,
            decoration: BoxDecoration(
                color: D667.tint(context, AppColors.primaryColor), borderRadius: BorderRadius.circular(13)),
            child: Icon(icon, size: 20, color: D667.onTint(context, AppColors.primaryColor)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
              Text(title, style: pop667(size: 14.5, color: D667.ink(context))),
              const SizedBox(height: 2),
              Text(sub, style: inter667(size: 12.5, color: D667.soft(context))),
            ]),
          ),
          const SizedBox(width: 8),
          Icon(Icons.check_circle_rounded, size: 20, color: D667.accent(context, AppColors.walkerAccent)),
        ]),
      );
}
