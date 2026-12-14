// 656 (point 17 — Daniel) : « dans Réservations des gardiens et des
// promeneurs, rajouter un bouton "Voir mon wallet" qui renvoie au wallet,
// sans slide ».
// Bouton FIXE pleine largeur, posé au-dessus des 4 onglets (qui ne bougent
// pas) : rien ne défile horizontalement. Il POUSSE l'écran portefeuille
// existant (flèche retour, menu du bas retrouvé au retour) — même chemin que
// la carte « Portefeuille » de l'accueil prestataire. Le libellé passe sur
// deux lignes dans les langues longues : jamais coupé.
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart';
import 'package:hopetsit/widgets/app_text.dart';

class WalletShortcut656 extends StatelessWidget {
  const WalletShortcut656({super.key, required this.accent, this.onOpen});

  /// Couleur du rôle (bleu gardien, vert promeneur).
  final Color accent;

  /// Remplaçable en test ; par défaut ouvre le portefeuille.
  final VoidCallback? onOpen;

  @override
  Widget build(BuildContext context) {
    final Color fg = AppColors.accentOn(context, accent);
    return Padding(
      padding: EdgeInsets.fromLTRB(20.w, 8.h, 20.w, 0),
      child: Material(
        color: AppColors.softTint(accent, 0.10),
        borderRadius: BorderRadius.circular(14.r),
        child: InkWell(
          key: const ValueKey<String>('wallet_shortcut656'),
          borderRadius: BorderRadius.circular(14.r),
          onTap: onOpen ?? () => Get.to(() => WalletScreen(accent: accent)),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 46),
            child: Padding(
              padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 8.h),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: <Widget>[
                  Icon(Icons.account_balance_wallet_rounded,
                      size: 20.sp, color: fg),
                  SizedBox(width: 10.w),
                  Expanded(
                    child: InterText(
                      text: 'wallet656_see'.tr,
                      fontSize: 14.sp,
                      fontWeight: FontWeight.w700,
                      color: fg,
                      maxLines: 2,
                    ),
                  ),
                  SizedBox(width: 6.w),
                  Icon(Icons.chevron_right_rounded, size: 22.sp, color: fg),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
