import 'dart:io' show Platform;

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:url_launcher/url_launcher.dart';

import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/services/firebase_analytics_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/app_images.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/auth/login_screen.dart';
import 'package:hopetsit/views/auth/signup_wizard_screen.dart';
import 'package:hopetsit/views/auth/widgets/entry667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/guest/need649_screen.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/micro_anims.dart';
import 'package:hopetsit/widgets/paw_button_kit.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// « Découvrir HoPetSit » (v540, atterrissage invité).
///
/// 667 (maquette « Début V5 » de Daniel, 16/12) — trois grandes cartes avec
/// Rex : trouver de l'aide, être gardien, être promeneur ; puis l'inscription
/// par e-mail, Google (Apple sur iPhone), la connexion et les conditions.
/// « Publier une demande sans compte » n'y est plus (Daniel, 17/12) : « Trouver
/// de l'aide » ouvre la demande.
class GuestLandingScreen extends StatelessWidget {
  const GuestLandingScreen({super.key});

  @override
  Widget build(BuildContext context) {
    FirebaseAnalyticsService.instance.logFunnel('guest_landing');
    final bool small = entrySmall667(context);
    return EntryPage667(
      title: dz667('d_title'),
      onBack: Navigator.of(context).canPop() ? () => Navigator.of(context).maybePop() : null,
      children: <Widget>[
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 2),
          child: Text(dz667('d_h'),
              style: pop667(size: small ? 22 : 27, color: D667.ink(context), letterSpacing: -0.5)),
        ),
        const SizedBox(height: 4),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 2),
          child: Text(dz667('d_sub'),
              style: inter667(size: 14, weight: FontWeight.w500, color: D667.soft(context))),
        ),
        SizedBox(height: small ? 12 : 18),
        EntryRoleCard667(
          key: const Key('guest667_help'),
          tone: EntryTone667.orange,
          asset: EntryRex667.sleep,
          title: dz667('d_help'),
          body: dz667('d_help_b'),
          onTap: () {
            FirebaseAnalyticsService.instance
                .logFunnel('need667_publish', params: {'trigger': 'landing'});
            Get.to(() => const QuickRequest649Screen());
          },
        ),
        EntryRoleCard667(
          key: const Key('guest667_sitter'),
          tone: EntryTone667.blue,
          asset: EntryRex667.house,
          title: dz667('d_sit'),
          body: dz667('d_sit_b'),
          onTap: () => _toWizard('pet_sitter'),
        ),
        EntryRoleCard667(
          key: const Key('guest667_walker'),
          tone: EntryTone667.green,
          asset: EntryRex667.walk,
          title: dz667('d_walk'),
          body: dz667('d_walk_b'),
          onTap: () => _toWizard('pet_walker'),
        ),
        const SizedBox(height: 8),
        Primary661(
          key: const Key('guest667_email'),
          label: 'guest_signup_email'.tr,
          accent: AppColors.primaryColor,
          onTap: () => _toWizard('pet_owner'),
        ),
        const SizedBox(height: 10),
        EntrySocial667(
          label: 'auth569_google_continue'.tr,
          image: AppImages.googleIcon,
          onTap: () => Get.find<AuthController>().loginWithGoogle(),
        ),
        if (Platform.isIOS) ...<Widget>[
          const SizedBox(height: 10),
          EntrySocial667(
            label: 'auth569_apple_continue'.tr,
            icon: Icons.apple,
            onTap: () => Get.find<AuthController>().loginWithApple(),
          ),
        ],
        const SizedBox(height: 8),
        Center(
          child: Link661(
            key: const Key('guest667_login'),
            label: '${'guest_already'.tr} ${'guest_login'.tr}',
            color: D667.accent(context, AppColors.primaryColor),
            onTap: () => Get.to(() => const LoginScreen()),
          ),
        ),
        Center(
          child: Link661(
            label: dz667('terms'),
            color: D667.soft(context),
            onTap: () => launchUrl(Uri.parse('https://www.hopetsit.com/terms'),
                mode: LaunchMode.externalApplication),
          ),
        ),
      ],
    );
  }

  void _toWizard(String userType) {
    FirebaseAnalyticsService.instance
        .logFunnel('signup_start', params: {'trigger': 'landing_$userType'});
    Get.to(() => SignupWizardScreen(userType: userType));
  }
}

/// Tuile de rôle de l'ancien atterrissage invité. 667 — l'écran n'en pose plus ;
/// gardée pour ses contrôles (`lot1_573_test`, `guest600_titles_test`).
///
/// Deux variantes :
///   · [gradient] non nul → tuile pleine à la couleur du rôle (le texte blanc
///     est posé sur un aplat saturé : il est lisible dans les deux thèmes) ;
///   · [accent] non nul → tuile « Invité », posée sur `AppColors.card` avec un
///     liseré et un texte à l'accent (éclairci en sombre par `accentOn`).
///
/// Publique pour être montée seule dans `test/lot1_573_test.dart`.
class GuestRoleTile extends StatelessWidget {
  const GuestRoleTile({
    super.key,
    required this.photo,
    required this.title,
    required this.subtitle,
    required this.onTap,
    this.gradient,
    this.accent,
  });

  final String photo;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  /// Dégradé du rôle (2 couleurs). Null = variante « Invité ».
  final List<Color>? gradient;

  /// Accent de la variante « Invité ». Ignoré si [gradient] est fourni.
  final Color? accent;

  @override
  Widget build(BuildContext context) {
    final List<Color>? g = gradient;
    final bool filled = g != null;
    final Color tint = AppColors.accentOn(
      context,
      accent ?? AppColors.primaryColor,
    );
    final Color titleColor = filled ? Colors.white : tint;
    final Color subtitleColor = filled
        ? Colors.white.withValues(alpha: 0.92)
        : AppColors.textSecondary(context);
    final BorderRadius br = BorderRadius.circular(20.r);

    return Semantics(
      button: true,
      label: title,
      child: Material(
        color: filled ? Colors.transparent : AppColors.card(context),
        borderRadius: br,
        clipBehavior: Clip.antiAlias,
        child: Ink(
          decoration: BoxDecoration(
            gradient: filled
                ? LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: g,
                  )
                : null,
            borderRadius: br,
            border: filled
                ? null
                : Border.all(color: tint.withValues(alpha: 0.45), width: 1.4),
          ),
          child: InkWell(
            borderRadius: br,
            onTap: onTap,
            child: Padding(
              padding: EdgeInsets.all(8.w),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  ClipRRect(
                    borderRadius: BorderRadius.circular(14.r),
                    child: Image.asset(
                      photo,
                      width: double.infinity,
                      height: 82.h,
                      fit: BoxFit.cover,
                    ),
                  ),
                  SizedBox(height: 8.h),
                  Padding(
                    padding: EdgeInsets.symmetric(horizontal: 4.w),
                    child: Row(
                      children: [
                        // v600 — titre JAMAIS coupé (NORME_DESIGN, capture
                        // de Daniel « Garde d'anima… » sur iPhone) : une
                        // ligne, sinon 2 lignes coupées à un espace, sinon
                        // réduction douce. Un seul `.sp` (le double `.sp`
                        // d'avant grossissait le titre sur les grands iPhone).
                        Expanded(
                          child: PawButtonLabel(
                            text: title,
                            textAlign: TextAlign.start,
                            style: GoogleFonts.poppins(
                              fontSize: 13.5.sp,
                              fontWeight: FontWeight.w800,
                              color: titleColor,
                              height: 1.2,
                            ).copyWith(fontFamilyFallback: cjkFontFallback),
                          ),
                        ),
                        SizedBox(width: 4.w),
                        ArrowNudge(
                          child: Container(
                            width: 22.w,
                            height: 22.w,
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              color: filled
                                  ? Colors.white.withValues(alpha: 0.25)
                                  : AppColors.paleTint(tint).withValues(alpha: 0.14),
                              shape: BoxShape.circle,
                            ),
                            child: Icon(
                              Icons.chevron_right_rounded,
                              size: 15.sp,
                              color: filled ? Colors.white : tint,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  SizedBox(height: 3.h),
                  Padding(
                    padding:
                        EdgeInsets.only(left: 4.w, right: 4.w, bottom: 4.h),
                    child: InterText(
                      text: subtitle,
                      fontSize: 10.5.sp,
                      fontWeight: FontWeight.w600,
                      color: subtitleColor,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
