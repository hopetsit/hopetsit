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
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/services/firebase_analytics_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/profile/change_password_screen.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart';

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
      void open() {
        HapticFeedback.selectionClick();
        FirebaseAnalyticsService.instance.logFunnel('need650_pwd_open');
        if (onOpen != null) {
          onOpen!();
        } else {
          Get.to(() => const ChangePasswordScreen(userType: 'pet_owner'));
        }
      }

      // 667 — carte crème des maquettes : case d'icône (clé), titre, phrase,
      // croix ronde en haut à droite, « Créer mon mot de passe » en pilule pâle.
      return Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
        child: RemindCard667(
          key: const Key('need650_pwd_card'),
          icon: Icons.key_rounded,
          accent: AppColors.primaryColor,
          title: 'need650_pwd_title'.tr,
          body: 'need650_pwd_sub'.tr,
          onTap: open,
          onClose: PasswordTodo650.done,
          closeKey: const Key('need650_pwd_close'),
          closeLabel: MaterialLocalizations.of(context).closeButtonTooltip,
          actions: <Widget>[
            Secondary661(
              label: 'need650_pwd_cta'.tr,
              accent: AppColors.primaryColor,
              height: 46,
              onTap: open,
            ),
          ],
        ),
      );
    });
  }
}
