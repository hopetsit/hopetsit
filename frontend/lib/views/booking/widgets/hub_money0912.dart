// 09/12 (lot F, cahier « Opetit » §3) — portefeuille et factures SANS balayage
// dans Réservations, pour les 3 rôles :
//
//   · en haut à droite : un vrai bouton LIBELLÉ (« Mon portefeuille » côté
//     propriétaire, « Mon wallet » côté gardien / promeneur) à la place de la
//     petite icône ;
//   · en bas du contenu : deux boutons statiques distincts, « Mon portefeuille »
//     / « Mon wallet » + « Mes factures », côte à côte quand la largeur le
//     permet, empilés sur un petit écran ou en grand texte. Pas de carrousel,
//     pas de glissement horizontal, pas de tiroir.
//
// Branchements (écrans existants, lecture seule, aucun argent ne bouge ici) :
//   propriétaire → « Paiements et reçus » (paiements, frais, remboursements,
//   reçus) ; gardien / promeneur → « Mes gains » (wallet, retraits, compte
//   bancaire) ; « Mes factures » → `InvoicesScreen` (le serveur ne renvoie que
//   les factures du compte et du rôle connectés).
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';

import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart';
import 'package:hopetsit/views/invoices/invoices_screen.dart';
import 'package:hopetsit/views/payment/money_open0812.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:hopetsit/widgets/status0912.dart';

bool _isProvider0912(String role) {
  final r = role.trim().toLowerCase();
  return r == 'sitter' || r == 'walker';
}

/// « Mon portefeuille » (propriétaire) / « Mon wallet » (gardien, promeneur).
String hubWalletLabel0912(String role) =>
    _isProvider0912(role) ? 'm0912_wallet_provider'.tr : 'm0912_wallet_owner'.tr;

/// Le lien « portefeuille » du rôle, branché sur l'écran d'argent existant.
Hub0812Link hubWalletLink0912(String role) => Hub0812Link(
      'wallet',
      hubWalletLabel0912(role),
      Icons.account_balance_wallet_rounded,
      // 662 (Daniel 11/12) — gardien / promeneur : « Mon wallet » par le
      // routeur argent du profil (plus l'ancien écran « Mes gains »).
      _isProvider0912(role) ? () => openMoneyForRole(role) : openPaymentsAndReceipts,
    );

/// « Mes factures » (3 rôles).
Hub0812Link hubInvoicesLink0912() => Hub0812Link(
      'invoices',
      'm0912_invoices'.tr,
      Icons.receipt_long_rounded,
      () => Get.to(() => const InvoicesScreen()),
    );

/// Les deux boutons tiennent-ils côte à côte ? Largeur utile ramenée à la
/// taille de texte choisie par la personne : 300 pt « à taille normale ».
bool hubMoneySideBySide0912(double maxWidth, double textScale) =>
    maxWidth / (textScale <= 0 ? 1 : textScale) >= 300;

/// Bouton libellé de l'en-tête (remplace l'icône seule).
class HubMoneyHeaderButton0912 extends StatelessWidget {
  const HubMoneyHeaderButton0912({super.key, required this.link, required this.accent});

  final Hub0812Link link;
  final Color accent;

  @override
  Widget build(BuildContext context) {
    // Au plus 42 % de la largeur : le titre « Réservations » garde sa place.
    final double maxW = MediaQuery.sizeOf(context).width * 0.42;
    return Center(
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: maxW),
        // 661 (PAM, 2e passe) — pastille discrète du kit (contour fin,
        // texte anthracite) au lieu du bouton cerclé à la couleur du rôle.
        child: Material(
          key: ValueKey<String>('m0912_header_${link.keyName}'),
          color: G662.surface(context),
          shape: StadiumBorder(side: BorderSide(color: G662.line(context))),
          child: InkWell(
            customBorder: const StadiumBorder(),
            onTap: link.onTap,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: U661.hTap),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    Icon(link.icon, size: 17, color: G662.muted(context)),
                    const SizedBox(width: 8),
                    Flexible(
                      child: Text(link.label,
                          style: T661.caption(context, color: U661.ink(context))
                              .copyWith(fontSize: 14, fontWeight: FontWeight.w600)),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Les deux boutons du bas : portefeuille / wallet + factures.
class HubMoneyButtons0912 extends StatelessWidget {
  const HubMoneyButtons0912({
    super.key,
    required this.wallet,
    required this.invoices,
    required this.accent,
  });

  final Hub0812Link wallet;
  final Hub0812Link invoices;
  final Color accent;

  // 661 (PAM, 2e passe) — boutons secondaires du kit (contour fin, texte
  // anthracite), plus de contour rouge.
  Widget _button(Hub0812Link l) => Secondary662(
        key: ValueKey<String>('m0912_footer_${l.keyName}'),
        label: l.label,
        icon: l.icon,
        onTap: l.onTap,
      );

  @override
  Widget build(BuildContext context) {
    final double scale = MediaQuery.textScalerOf(context).scale(14) / 14;
    return Padding(
      key: const ValueKey<String>('m0912_money_buttons'),
      padding: EdgeInsets.only(top: 14.h, bottom: 4.h),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Semantics(
            header: true,
            child: OneLine657(
              child: Text('m0912_money_title'.tr,
                  maxLines: 1, style: T661.cardTitle(context).copyWith(fontSize: 16)),
            ),
          ),
          SizedBox(height: 8.h),
          LayoutBuilder(builder: (context, c) {
            if (hubMoneySideBySide0912(c.maxWidth, scale)) {
              return Row(
                key: const ValueKey<String>('m0912_money_row'),
                children: <Widget>[
                  Expanded(child: _button(wallet)),
                  SizedBox(width: 10.w),
                  Expanded(child: _button(invoices)),
                ],
              );
            }
            return Column(
              key: const ValueKey<String>('m0912_money_column'),
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                _button(wallet),
                SizedBox(height: 10.h),
                _button(invoices),
              ],
            );
          }),
        ],
      ),
    );
  }
}
