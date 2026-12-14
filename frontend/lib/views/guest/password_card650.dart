// 650 (PAM, ordre de Daniel du 30/11/2026) — « Crée ton mot de passe ».
//
// Le compte né du parcours court (e-mail + code) n'a AUCUN mot de passe connu
// de la personne : après une déconnexion, ou sur un autre téléphone, la
// connexion « e-mail + mot de passe » répond « invalide » sans rien expliquer.
// Tant que la personne n'en a pas créé un, l'accueil propriétaire lui propose
// cette carte. L'écran ouvert est celui de Profil › Sécurité, qui ne demande
// pas d'ancien mot de passe. Drapeau LOCAL (aucune donnée serveur).
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/services/firebase_analytics_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/profile/change_password_screen.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/ui661.dart';

class PasswordTodo650 {
  static const String storageKey = 'need650_pwd_todo';

  /// Compteur observé par la carte (elle disparaît dès que c'est fait).
  static final RxInt tick = 0.obs;

  /// Compte créé par e-mail + code : il faudra un mot de passe.
  static void remember(String email) {
    final e = email.trim().toLowerCase();
    if (e.isEmpty) return;
    try {
      GetStorage().write(storageKey, e);
    } catch (_) {/* non bloquant */}
    tick.value++;
  }

  /// Mot de passe créé, ou carte fermée par la personne.
  static void done() {
    try {
      GetStorage().remove(storageKey);
    } catch (_) {/* non bloquant */}
    tick.value++;
  }

  /// La carte concerne-t-elle le compte connecté ? (Jamais celui d'une autre
  /// personne connectée ensuite sur le même téléphone.)
  static bool pendingForCurrentUser() {
    try {
      final box = GetStorage();
      final todo = (box.read(storageKey) ?? '').toString();
      if (todo.isEmpty) return false;
      final profile = box.read(StorageKeys.userProfile);
      final email = profile is Map ? (profile['email'] ?? '').toString().trim().toLowerCase() : '';
      return email.isNotEmpty && email == todo;
    } catch (_) {
      return false;
    }
  }
}

class CreatePasswordCard650 extends StatelessWidget {
  const CreatePasswordCard650({super.key, this.onOpen});

  /// Tests : remplace l'ouverture de l'écran.
  final VoidCallback? onOpen;

  @override
  Widget build(BuildContext context) {
    return Obx(() {
      PasswordTodo650.tick.value; // lecture réactive
      if (!PasswordTodo650.pendingForCurrentUser()) return const SizedBox.shrink();
      final tint = AppColors.accentOn(context, AppColors.primaryColor);
      final br = BorderRadius.circular(16.r);
      return Padding(
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 0),
        child: Material(
          color: U661.surface(context), // 662 — crème teintée du profil (kit), plus de blanc
          borderRadius: br,
          child: InkWell(
            key: const Key('need650_pwd_card'),
            borderRadius: br,
            onTap: () {
              HapticFeedback.selectionClick();
              FirebaseAnalyticsService.instance.logFunnel('need650_pwd_open');
              if (onOpen != null) {
                onOpen!();
              } else {
                Get.to(() => const ChangePasswordScreen(userType: 'pet_owner'));
              }
            },
            child: Container(
              padding: EdgeInsets.fromLTRB(12.w, 10.h, 4.w, 10.h),
              decoration: BoxDecoration(
                borderRadius: br,
                border: Border.all(color: tint.withValues(alpha: 0.45), width: 1.2),
              ),
              child: Row(
                children: [
                  Container(
                    width: 34.w,
                    height: 34.w,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: AppColors.softTint(tint, 0.12),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(Icons.key_rounded, size: 18.sp, color: tint),
                  ),
                  SizedBox(width: 10.w),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        PoppinsText(
                          text: 'need650_pwd_title'.tr,
                          fontSize: 13.sp,
                          fontWeight: FontWeight.w700,
                          color: AppColors.textPrimary(context),
                          maxLines: 2,
                        ),
                        InterText(
                          text: 'need650_pwd_sub'.tr,
                          fontSize: 11.5.sp,
                          color: AppColors.textSecondary(context),
                          maxLines: 3,
                        ),
                        SizedBox(height: 2.h),
                        InterText(
                          text: 'need650_pwd_cta'.tr,
                          fontSize: 12.sp,
                          fontWeight: FontWeight.w800,
                          color: tint,
                          maxLines: 2,
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    key: const Key('need650_pwd_close'),
                    tooltip: MaterialLocalizations.of(context).closeButtonTooltip,
                    onPressed: PasswordTodo650.done,
                    icon: Icon(Icons.close_rounded,
                        size: 18.sp, color: AppColors.textSecondary(context)),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    });
  }
}
