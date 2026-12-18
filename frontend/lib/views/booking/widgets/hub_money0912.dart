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

import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/design667.dart' show D667, Scope667;
import 'package:hopetsit/views/booking/widgets/booking667_kit.dart';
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
    barrierColor: D667.veilOf(context), // 667 — voile brun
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
      // 667 — feuille crème, coins hauts 32, poignée pâle du rôle (Scope667 :
      // les lignes du kit y sont crème elles aussi).
      final Color accent = AppColors.roleAccent(role);
      return Scope667(
        child: Container(
        key: const ValueKey<String>('resa664_money_sheet'),
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(ctx).height * 0.85),
        decoration: resaSheetDecoration667(ctx),
        child: SingleChildScrollView(
          padding: EdgeInsets.fromLTRB(20, 12, 20, 20 + appBottomInset(ctx)),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              ResaSheetHandle667(accent: accent),
              const SizedBox(height: 18),
              Semantics(
                header: true,
                child: Text('resa664_money'.tr, style: T661.title(ctx, 21)),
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
      ),
      );
    },
  );
}

/// 667 — l'accès « Paiements et factures » sur l'en-tête dégradé de la page
/// Réservations : pilule blanche translucide, même clé, même feuille.
ResaHeaderPill667 hubMoneyHeaderPill667(Hub0812Link link) => ResaHeaderPill667(
      key: ValueKey<String>('m0912_header_${link.keyName}'),
      icon: link.icon,
      label: link.label,
      onTap: link.onTap,
    );

/// Bouton libellé de l'en-tête (remplace l'icône seule).
class HubMoneyHeaderButton0912 extends StatelessWidget {
  const HubMoneyHeaderButton0912({
    super.key,
    required this.link,
    required this.accent,
    this.onGradient = false,
  });

  final Hub0812Link link;
  final Color accent;

  /// 667 — posé sur l'en-tête dégradé du rôle : pilule blanche translucide,
  /// libellé blanc (même clé, même feuille).
  final bool onGradient;

  @override
  Widget build(BuildContext context) {
    if (onGradient) {
      return KeyedSubtree(
        key: ValueKey<String>('m0912_header_${link.keyName}'),
        child: ResaHeaderPill667(icon: link.icon, label: link.label, onTap: link.onTap),
      );
    }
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
