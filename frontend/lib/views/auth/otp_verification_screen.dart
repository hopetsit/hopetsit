import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/otp_verification_controller.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/auth/widgets/entry667.dart';
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// Code reçu par e-mail. 667 — nouveau design, parcours inchangé.
class OtpVerificationScreen extends StatelessWidget {
  final String email;
  final VerificationType verificationType;
  final String? userType; // Only needed for signup

  const OtpVerificationScreen({
    super.key,
    required this.email,
    required this.verificationType,
    this.userType,
    this.returnOnVerified = false,
    this.sendCodeOnOpen = false,
  });

  /// 654 — voir [OtpVerificationController.returnOnVerified] : l'écran se
  /// referme avec `true` une fois le code validé (parcours de paiement).
  final bool returnOnVerified;

  /// 654 — envoie un code dès l'ouverture.
  final bool sendCodeOnOpen;

  @override
  Widget build(BuildContext context) {
    debugPrint('email: $email');
    debugPrint('verificationType: $verificationType');
    debugPrint('userType: $userType');
    // Create a unique tag based on verification type and email
    // 654 — le mode « retour à l'appelant » a son propre contrôleur (jamais
    // celui, permanent, d'une inscription du même e-mail).
    final tag = returnOnVerified
        ? 'inline654_$email'
        : '${verificationType.name}_$email';

    // Check if controller is already registered, if not create it
    final controller = Get.isRegistered<OtpVerificationController>(tag: tag)
        ? Get.find<OtpVerificationController>(tag: tag)
        : Get.put(
            OtpVerificationController(
              email: email,
              verificationType: verificationType,
              userType: userType,
              returnOnVerified: returnOnVerified,
              sendCodeOnOpen: sendCodeOnOpen,
            ),
            tag: tag,
            // Prevents disposal during navigation (654 : sauf en mode
            // « retour à l'appelant », recréé à chaque ouverture pour
            // renvoyer un code).
            permanent: !returnOnVerified,
          );

    // v420 — Daniel : "la page de vérification email ne suit pas le code
    // couleur (que orange) et n'est pas centrée". On colore selon le rôle en
    // cours d'inscription (owner=orange, sitter=bleu, walker=vert) et on centre
    // tout le contenu.
    final Color accent = userType == 'pet_sitter'
        ? AppColors.sitterAccent
        : userType == 'pet_walker'
            ? AppColors.greenColor
            : AppColors.primaryColor;

    return PopScope(
      canPop: true,
      onPopInvokedWithResult: (didPop, result) {
        if (didPop) {
          controller.resetVerificationState();
        }
      },
      child: EntryPage667(
        accent: accent,
        title: 'otp_title'.tr,
        onBack: Navigator.of(context).canPop() ? () => Navigator.of(context).maybePop() : null,
        // Bouton Continuer à la couleur du rôle, sous le contenu.
        bottom: Obx(
          () => Primary661(
            label: controller.isLoading.value ? 'otp_verifying'.tr : 'otp_continue'.tr,
            accent: accent,
            loading: controller.isLoading.value,
            onTap: controller.isLoading.value
                ? null
                : () => controller.handleVerificationWithNavigation(),
          ),
        ),
        children: <Widget>[
          EntryHero667(
            accent: accent,
            title: 'otp_subtitle'.tr,
            sub: controller.getMaskedEmail(),
            pose: RexPose667.gps,
          ),
          EntryPin667(
            accent: accent,
            controller: controller.pinController,
            onCompleted: (_) => controller.handleVerificationWithNavigation(),
          ),
          const SizedBox(height: 10),
          // v565 — validation faite depuis le bouton de l'e-mail :
          // l'utilisateur entre sans ressaisir.
          Obx(
            () => Center(
              child: Link661(
                label: 'otp_already_verified_btn'.tr,
                color: D667.accent(context, accent),
                onTap: controller.isLoading.value ? null : () => controller.checkAlreadyVerified(),
              ),
            ),
          ),
          Obx(() {
            final bool ready = controller.isResendEnabled.value;
            final bool sending = controller.isResending.value;
            final int left = controller.countdownSeconds.value;
            if (sending) {
              return Padding(
                padding: const EdgeInsets.all(12),
                child: Center(
                  child: SizedBox(
                      width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2.2, color: accent)),
                ),
              );
            }
            if (!ready) return EntryNote667('${'otp_resend_in'.tr.trim()} ${controller.formatTime(left)}');
            return Center(
              child: Link661(
                label: 'otp_resend'.tr,
                color: D667.accent(context, accent),
                onTap: controller.resendCode,
              ),
            );
          }),
        ],
      ),
    );
  }
}
