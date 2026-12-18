import 'dart:io' show Platform;

import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/services/firebase_analytics_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/app_images.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/auth/login_screen.dart';
import 'package:hopetsit/views/auth/signup_wizard_screen.dart';
import 'package:hopetsit/views/auth/widgets/entry667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart' show ProfileSheetHandle;
import 'package:hopetsit/widgets/ui661.dart';

/// v535 — SPEC ONBOARDING P1.2 : le MUR D'INSCRIPTION CONTEXTUEL.
///
/// Avant, le mur était à l'OUVERTURE de l'app (0 contenu sans compte,
/// ~2 % d'inscriptions). Désormais l'app s'explore librement, et cette
/// feuille n'apparaît qu'au moment où l'invité veut AGIR — contacter,
/// réserver, publier, taguer un spot. À cet instant l'intention est déjà
/// là : c'est le moment où la conversion est la plus forte.
///
/// [trigger] alimente l'événement `signup_wall_shown` (P3) :
/// 'contact' | 'booking' | 'publish' | 'spot' | 'profile'.
/// [name] personnalise le titre (« Crée ton compte pour contacter Marie »).
class SignupWallSheet extends StatelessWidget {
  final String trigger;
  final String? name;

  /// v565 (Daniel 18/09) — le mur propose les 3 rôles ; [recommendedRole]
  /// ('pet_owner' | 'pet_sitter' | 'pet_walker') est mis en avant en premier.
  /// Sans valeur : déduit du contexte d'appel — depuis une fiche de
  /// prestataire, la liste ou un CTA générique → « Propriétaire » ; depuis
  /// une annonce / demande de propriétaire → « Pet-sitter ».
  final String? recommendedRole;
  const SignupWallSheet({
    super.key,
    required this.trigger,
    this.name,
    this.recommendedRole,
  });

  static Future<void> show({
    required String trigger,
    String? name,
    String? recommendedRole,
  }) {
    FirebaseAnalyticsService.instance
        .logFunnel('signup_wall_shown', params: {'trigger': trigger});
    return Get.bottomSheet(
      // 662 — voile teinté du profil (GetX met Colors.black54 par défaut).
      barrierColor: AppColors.modalBarrier(),

      SignupWallSheet(
        trigger: trigger,
        name: name,
        recommendedRole: recommendedRole,
      ),
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
    );
  }

  String get _recommended {
    final r = recommendedRole;
    if (r == 'pet_owner' || r == 'pet_sitter' || r == 'pet_walker') return r!;
    switch (trigger) {
      case 'post':
      case 'request':
      case 'publish':
      case 'apply':
        return 'pet_sitter';
      default:
        return 'pet_owner';
    }
  }

  void _toWizard(String userType) {
    FirebaseAnalyticsService.instance.logFunnel('signup_start',
        params: {'trigger': trigger, 'role': userType});
    Get.back();
    Get.to(() => SignupWizardScreen(userType: userType));
  }

  void _social(String provider) {
    if (!Get.isRegistered<AuthController>()) return;
    Get.back();
    final auth = Get.find<AuthController>();
    if (provider == 'apple') {
      auth.loginWithApple();
    } else {
      auth.loginWithGoogle();
    }
  }

  static const Map<String, (EntryTone667, String, String, String)> _roles667 =
      <String, (EntryTone667, String, String, String)>{
    'pet_owner': (EntryTone667.orange, EntryRex667.heart, 'pm667_role_owner', 'guest_role_owner_sub'),
    'pet_sitter': (EntryTone667.blue, EntryRex667.cat, 'pm667_role_sitter', 'guest_role_sitter_sub'),
    'pet_walker': (EntryTone667.green, EntryRex667.leash, 'pm667_role_walker', 'guest_role_walker_sub'),
  };

  @override
  Widget build(BuildContext context) {
    final title = (name != null && name!.isNotEmpty)
        ? 'guest_wall_title_named'.trParams({'name': name!})
        : 'guest_wall_title'.tr;
    final recommended = _recommended;
    final List<String> roles = <String>[
      recommended,
      for (final String r in _roles667.keys)
        if (r != recommended) r,
    ];
    final Color soft = D667.soft(context);
    return Container(
      decoration: BoxDecoration(
        color: D667.page(context),
        borderRadius: const BorderRadius.vertical(top: Radius.circular(D667.rSheet)),
      ),
      // v569 — `Get.bottomSheet` ne protège pas le bas : sur le Samsung de
      // Daniel le SafeArea n'applique rien, les 3 tuiles de rôle et le bouton
      // finissaient sous la barre système.
      padding: EdgeInsets.fromLTRB(16, 0, 16, 14 + appBottomInsetInsideSafeArea(context)),
      child: SafeArea(
        top: false,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const ProfileSheetHandle(),
              Text(title,
                  textAlign: TextAlign.center, style: pop667(size: 20, color: D667.ink(context))),
              const SizedBox(height: 5),
              Text('guest_wall_subtitle'.tr,
                  textAlign: TextAlign.center,
                  style: inter667(size: 13.5, weight: FontWeight.w500, color: soft, height: 1.4)),
              const SizedBox(height: 14),
              for (final String r in roles)
                EntryRoleCard667(
                  key: Key('wall667_$r'),
                  tone: _roles667[r]!.$1,
                  asset: _roles667[r]!.$2,
                  title: _roles667[r]!.$3.tr,
                  body: _roles667[r]!.$4.tr,
                  badge: r == recommended ? 'guest_wall_recommended'.tr : '',
                  picture: 62,
                  onTap: () => _toWizard(r),
                ),
              Padding(
                padding: const EdgeInsets.fromLTRB(0, 6, 0, 10),
                child: Text('guest_wall_or_social'.tr,
                    textAlign: TextAlign.center, style: inter667(size: 13, color: soft)),
              ),
              if (Platform.isIOS) ...[
                EntrySocial667(
                  label: 'auth569_apple_continue'.tr,
                  icon: Icons.apple,
                  onTap: () => _social('apple'),
                ),
                const SizedBox(height: 8),
              ],
              EntrySocial667(
                label: 'auth569_google_continue'.tr,
                image: AppImages.googleIcon,
                onTap: () => _social('google'),
              ),
              Center(
                child: Link661(
                  label: 'guest_wall_login'.tr,
                  color: D667.accent(context, AppColors.primaryColor),
                  onTap: () {
                    Get.back();
                    Get.to(() => const LoginScreen());
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
