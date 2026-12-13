// 664 (Daniel, 13/12 — cahier §4) — UN seul accès à l'argent dans
// Réservations, pour les 3 rôles : « Paiements et factures », en haut à
// droite, visible depuis les trois vues. Il ouvre une feuille à deux lignes :
//
//   · « Mon wallet » : propriétaire → « Paiements et reçus » (paiements,
//     remboursements, reçus) ; gardien / promeneur → ses gains, retraits et
//     compte bancaire ;
//   · « Mes factures » → `InvoicesScreen` (le serveur ne renvoie que les
//     factures du compte et du rôle connectés).
//
// Remplace (09/12, lot F) le bouton « Mon wallet » de l'en-tête ET les deux
// boutons répétés sous chaque liste. Écrans existants, lecture seule : aucun
// argent ne bouge ici.
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:get/get.dart';

import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart';
import 'package:hopetsit/views/booking/widgets/hub_requests664.dart' show HubRow664;
import 'package:hopetsit/views/invoices/invoices_screen.dart';
import 'package:hopetsit/views/payment/money_open0812.dart';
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

/// 664 — l'accès unique « Paiements et factures » du [role].
Hub0812Link hubMoneyLink664(BuildContext context, String role) => Hub0812Link(
      'money',
      'resa664_money'.tr,
      Icons.receipt_long_rounded,
      () => showHubMoney664(context, role),
    );

/// La feuille « Paiements et factures » : deux lignes, un appui.
Future<void> showHubMoney664(BuildContext context, String role) {
  final Hub0812Link wallet = hubWalletLink0912(role);
  final Hub0812Link invoices = hubInvoicesLink0912();
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (ctx) {
      Widget row(Hub0812Link l, String sub) => HubRow664(
            key: ValueKey<String>('resa664_money_${l.keyName}'),
            icon: l.icon,
            title: l.label,
            sub: sub,
            onTap: () {
              Navigator.of(ctx).pop();
              l.onTap();
            },
          );
      return Container(
        key: const ValueKey<String>('resa664_money_sheet'),
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(ctx).height * 0.85),
        decoration: BoxDecoration(
          color: G662.bg(ctx),
          borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
        ),
        child: SingleChildScrollView(
          padding: EdgeInsets.fromLTRB(20, 12, 20, 20 + appBottomInset(ctx)),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Center(
                child: Container(
                  width: 40,
                  height: 4,
                  decoration: BoxDecoration(
                    color: G662.outline(ctx).withValues(alpha: 0.45),
                    borderRadius: BorderRadius.circular(99),
                  ),
                ),
              ),
              const SizedBox(height: 18),
              Semantics(
                header: true,
                child: Text('resa664_money'.tr, style: T661.screenTitle(ctx).copyWith(fontSize: 20)),
              ),
              const SizedBox(height: 14),
              row(
                  wallet,
                  (_isProvider0912(role) ? 'resa664_money_provider_sub' : 'resa664_money_owner_sub')
                      .tr),
              const SizedBox(height: 10),
              row(invoices, 'resa664_money_invoices_sub'.tr),
            ],
          ),
        ),
      );
    },
  );
}

/// Bouton libellé de l'en-tête (remplace l'icône seule).
class HubMoneyHeaderButton0912 extends StatelessWidget {
  const HubMoneyHeaderButton0912({super.key, required this.link, required this.accent});

  final Hub0812Link link;
  final Color accent;

  @override
  Widget build(BuildContext context) {
    // Au plus 46 % de la largeur : le titre « Réservations » garde sa place ;
    // le libellé tient sur deux lignes, et le texte agrandi est plafonné ici
    // comme l'est le titre de l'en-tête (la feuille, elle, suit le réglage).
    final double maxW = MediaQuery.sizeOf(context).width * 0.46;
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
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    Icon(link.icon, size: 17, color: G662.deep(context)),
                    const SizedBox(width: 7),
                    Flexible(
                      child: Text(link.label,
                          maxLines: 2,
                          textWidthBasis: TextWidthBasis.longestLine,
                          textScaler: MediaQuery.textScalerOf(context).clamp(maxScaleFactor: 1.2),
                          style: T661.caption(context, color: U661.ink(context))
                              .copyWith(fontSize: 13, height: 1.2, fontWeight: FontWeight.w600)),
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
