// 08/12 (lot B) — détail du prix, le même partout : récapitulatif avant
// « Payer », « Paiements et reçus ». Budget indiqué (s'il existe) → prix
// convenu → frais HoPetSit → total. Aucun chiffre inventé : on n'affiche que
// ce que le serveur a renvoyé (PriceRecap0812).

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/views/payment/money0812.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/maquette676l.dart';

/// Texte de l'écart budget → prix convenu (même devise seulement), ou '' .
String budgetGapText0812(PriceRecap0812 r, String providerFirstName) {
  final gap = r.budgetGap;
  if (r.budget == null || gap == null) return '';
  final name = providerFirstName.trim().isEmpty ? '—' : providerFirstName.trim();
  if (gap.abs() < 0.005) return 'm0812_gap_equal'.tr;
  final amount = CurrencyHelper.format(r.currency, gap.abs());
  return (gap > 0 ? 'm0812_gap_up' : 'm0812_gap_down')
      .tr
      .replaceAll('{name}', name)
      .replaceAll('{amount}', amount);
}

class PriceRecapCard0812 extends StatelessWidget {
  const PriceRecapCard0812({
    super.key,
    required this.recap,
    required this.accent,
    this.providerFirstName = '',
    this.totalLabel,
    this.showNote = true,
    this.fixedPrice661 = false,
    this.agreedWith661 = '',
    this.maquette676 = false,
    this.flat676 = false,
  });

  /// 676 (maquette « Paiement ») — un filet entre les lignes, montants gras,
  /// total en grand à la couleur du profil. Mêmes lignes, mêmes montants.
  final bool maquette676;

  /// 676 — sans carte autour (déjà posé dans une carte).
  final bool flat676;

  /// 661 (ZOE, simulateur) — demande au PRIX FIXÉ par le propriétaire : pas de
  /// « Budget indiqué », ni d'écart au budget, ni « budget indicatif » (faux et
  /// contradictoire) ; « Prix de la prestation · Frais · Total à payer ».
  final bool fixedPrice661;

  /// 661 — prénom du prestataire quand un prix proposé a été accepté :
  /// « Prix convenu avec {prénom} » (vide = « Prix de la prestation »).
  final String agreedWith661;

  final PriceRecap0812 recap;
  final Color accent;
  final String providerFirstName;

  /// « Total à payer » par défaut ; « Total payé » dans les reçus.
  final String? totalLabel;
  final bool showNote;

  Widget _row({Key? key, required String label, required String value, bool total = false}) {
    if (!maquette676) return AmountRow661(key: key, label: label, value: value, total: total);
    if (!total) {
      return Column(
        key: key,
        mainAxisSize: MainAxisSize.min,
        children: [FactRow676(label: label, value: value, money: true), const Line676()],
      );
    }
    return Builder(
      builder: (BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 12, bottom: 4),
        child: SizedBox(
          width: double.infinity,
          // Grand texte ou gros montant : le total passe sous son libellé, entier.
          child: Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 12,
            children: [
              Text(label, style: T661.title(context, 17)),
              FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  value,
                  style: T661.title(context, 27, color: D667.accent(context, accent), weight: FontWeight.w800),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    // 661 (PAM, finition) — carte blanche à filet fin, montants en chiffres
    // alignés, total anthracite gras (plus d'aplat teinté ni de total coloré).
    final r = recap;
    final bool fixed = fixedPrice661;
    final gapText = fixed ? '' : budgetGapText0812(r, providerFirstName);
    final Widget rows = Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          if (r.budget != null && !fixed)
            _row(
              key: const Key('m0812_budget_row'),
              label: 'm0812_budget'.tr,
              value: CurrencyHelper.format(r.budgetCurrency.isEmpty ? r.currency : r.budgetCurrency, r.budget!),
            ),
          _row(
            key: const Key('m0812_agreed_row'),
            label: fixed
                ? (agreedWith661.trim().isNotEmpty
                    ? 'pay661_price_agreed'.tr.replaceAll('{name}', agreedWith661.trim())
                    : 'pay661_price'.tr)
                : 'm0812_agreed'.tr,
            value: CurrencyHelper.format(r.currency, r.service),
          ),
          if (r.extraPets != null)
            _row(
              key: const Key('xpet667_row'),
              label: r.extraPets!.label,
              value: r.extraPets!.value(r.currency),
            ),
          _row(
            label: r.pct != null ? 'm0812_fee'.tr.replaceAll('{pct}', '${r.pct}') : 'm0812_fee_plain'.tr,
            value: CurrencyHelper.format(r.currency, r.fee),
          ),
          if (!maquette676) const Divider661(vertical: 6),
          _row(
            label: totalLabel ?? (fixed ? 'pay661_total'.tr : 'm0812_total'.tr),
            value: CurrencyHelper.format(r.currency, r.total),
            total: true,
          ),
          if (gapText.isNotEmpty) ...[
            const SizedBox(height: U661.s1),
            Text(gapText, style: T661.caption(context)),
          ],
          if (showNote && !fixed) ...[
            const SizedBox(height: U661.s1),
            Text('m0812_budget_note'.tr, style: T661.caption(context)),
          ],
        ],
    );
    if (flat676) return KeyedSubtree(key: const Key('m0812_price_recap'), child: rows);
    return Card661u(
      key: const Key('m0812_price_recap'),
      padding: const EdgeInsets.fromLTRB(U661.s2, 10, U661.s2, 12),
      child: rows,
    );
  }
}

/// Feuille « Le total a changé » : nouveau détail + accord explicite.
/// Renvoie true seulement sur « Payer [nouveau total] ».
Future<bool> showTotalChangedSheet0812(
  BuildContext context, {
  required IntentTotalChange0812 change,
  required Color accent,
}) async {
  final ok = await showModalBottomSheet<bool>(
    context: context,
    barrierColor: D667.veilOf(context), // 667 — voile brun
    isScrollControlled: true,
    useSafeArea: true,
    isDismissible: false,
    enableDrag: false,
    backgroundColor: Colors.transparent,
    builder: (ctx) {
      // Règle du dépôt : dégagement du bas par l'utilitaire unique (Samsung = 48 px).
      final pad = appBottomInset(ctx);
      final oldT = CurrencyHelper.format(change.currency, change.previous);
      final newT = CurrencyHelper.format(change.currency, change.next);
      return Container(
        decoration: BoxDecoration(
          color: U661.bg(ctx),
          borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
        ),
        padding: EdgeInsets.fromLTRB(20.w, 18.h, 20.w, 16.h + pad),
        child: Column(
          key: const Key('m0812_total_changed_sheet'),
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('m0812_changed_title'.tr, style: T661.cardTitle(ctx)),
            const SizedBox(height: U661.s1),
            Text(
              'm0812_changed_body'.tr.replaceAll('{new}', newT).replaceAll('{old}', oldT),
              style: T661.secondary(ctx),
            ),
            if (change.loyaltyDiscount != null) ...[
              const SizedBox(height: U661.s1),
              Text(
                'm0812_changed_loyalty'
                    .tr
                    .replaceAll('{amount}', CurrencyHelper.format(change.currency, change.loyaltyDiscount!)),
                style: T661.bodyStrong(ctx),
              ),
            ],
            const SizedBox(height: U661.s3),
            Primary661(
              key: const Key('m0812_changed_accept'),
              label: 'm0812_pay_cta'.tr.replaceAll('{amount}', newT),
              accent: accent,
              onTap: () => Navigator.of(ctx).pop(true),
            ),
            const SizedBox(height: U661.s1),
            Center(
              child: Link661(
                key: const Key('m0812_changed_refuse'),
                label: 'm0812_changed_refuse'.tr,
                onTap: () => Navigator.of(ctx).pop(false),
              ),
            ),
          ],
        ),
      );
    },
  );
  return ok == true;
}
