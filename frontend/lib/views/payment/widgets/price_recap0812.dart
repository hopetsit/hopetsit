// 08/12 (lot B) — détail du prix, le même partout : récapitulatif avant
// « Payer », « Paiements et reçus ». Budget indiqué (s'il existe) → prix
// convenu → frais HoPetSit → total. Aucun chiffre inventé : on n'affiche que
// ce que le serveur a renvoyé (PriceRecap0812).

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/views/payment/money0812.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/paw_button_kit.dart';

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
  });

  final PriceRecap0812 recap;
  final Color accent;
  final String providerFirstName;

  /// « Total à payer » par défaut ; « Total payé » dans les reçus.
  final String? totalLabel;
  final bool showNote;

  @override
  Widget build(BuildContext context) {
    final r = recap;
    Widget row(String label, String value, {bool strong = false, bool muted = false, Key? key}) => Padding(
          key: key,
          padding: EdgeInsets.symmetric(vertical: 4.h),
          child: Row(
            children: [
              Expanded(
                child: InterText(
                  text: label,
                  fontSize: strong ? 14.sp : 13.sp,
                  fontWeight: strong ? FontWeight.w700 : FontWeight.w500,
                  color: strong ? AppColors.textPrimary(context) : AppColors.textSecondary(context),
                  maxLines: 2,
                ),
              ),
              SizedBox(width: 8.w),
              InterText(
                text: value,
                fontSize: strong ? 15.sp : 13.sp,
                fontWeight: strong ? FontWeight.w800 : FontWeight.w600,
                color: muted ? AppColors.textSecondary(context) : AppColors.textPrimary(context),
              ),
            ],
          ),
        );
    final gapText = budgetGapText0812(r, providerFirstName);
    return Container(
      key: const Key('m0812_price_recap'),
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(14.w, 10.h, 14.w, 12.h),
      decoration: BoxDecoration(
        color: accent.withValues(alpha: 0.07),
        borderRadius: BorderRadius.circular(16.r),
        border: Border.all(color: accent.withValues(alpha: 0.22)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          if (r.budget != null)
            row(
              'm0812_budget'.tr,
              CurrencyHelper.format(r.budgetCurrency.isEmpty ? r.currency : r.budgetCurrency, r.budget!),
              muted: true,
              key: const Key('m0812_budget_row'),
            ),
          row('m0812_agreed'.tr, CurrencyHelper.format(r.currency, r.agreed), key: const Key('m0812_agreed_row')),
          row(
            r.pct != null ? 'm0812_fee'.tr.replaceAll('{pct}', '${r.pct}') : 'm0812_fee_plain'.tr,
            CurrencyHelper.format(r.currency, r.fee),
          ),
          Divider(height: 10.h, color: accent.withValues(alpha: 0.25)),
          row(totalLabel ?? 'm0812_total'.tr, CurrencyHelper.format(r.currency, r.total), strong: true),
          if (gapText.isNotEmpty) ...[
            SizedBox(height: 6.h),
            InterText(
              text: gapText,
              fontSize: 11.5.sp,
              color: AppColors.textSecondary(context),
              height: 1.4,
              maxLines: 4,
            ),
          ],
          if (showNote) ...[
            SizedBox(height: 6.h),
            InterText(
              text: 'm0812_budget_note'.tr,
              fontSize: 11.5.sp,
              color: AppColors.textSecondary(context),
              height: 1.4,
              maxLines: 4,
            ),
          ],
        ],
      ),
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
          color: AppColors.scaffold(ctx),
          borderRadius: BorderRadius.vertical(top: Radius.circular(24.r)),
        ),
        padding: EdgeInsets.fromLTRB(20.w, 18.h, 20.w, 16.h + pad),
        child: Column(
          key: const Key('m0812_total_changed_sheet'),
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(Icons.info_outline_rounded, color: accent, size: 22.sp),
                SizedBox(width: 10.w),
                Expanded(
                  child: PoppinsText(
                    text: 'm0812_changed_title'.tr,
                    fontSize: 17.sp,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textPrimary(ctx),
                    maxLines: 2,
                  ),
                ),
              ],
            ),
            SizedBox(height: 10.h),
            InterText(
              text: 'm0812_changed_body'.tr.replaceAll('{new}', newT).replaceAll('{old}', oldT),
              fontSize: 13.5.sp,
              color: AppColors.textSecondary(ctx),
              height: 1.45,
              maxLines: 6,
            ),
            if (change.loyaltyDiscount != null) ...[
              SizedBox(height: 8.h),
              InterText(
                text: 'm0812_changed_loyalty'
                    .tr
                    .replaceAll('{amount}', CurrencyHelper.format(change.currency, change.loyaltyDiscount!)),
                fontSize: 13.sp,
                fontWeight: FontWeight.w600,
                color: AppColors.textPrimary(ctx),
                maxLines: 3,
              ),
            ],
            SizedBox(height: 18.h),
            PawButton(
              key: const Key('m0812_changed_accept'),
              label: 'm0812_pay_cta'.tr.replaceAll('{amount}', newT),
              color: accent,
              height: 50.h,
              singleLine: true,
              action: PawButtonAction.pay,
              onTap: () => Navigator.of(ctx).pop(true),
            ),
            SizedBox(height: 8.h),
            PawButton(
              key: const Key('m0812_changed_refuse'),
              label: 'm0812_changed_refuse'.tr,
              kind: PawButtonKind.link,
              color: AppColors.textSecondary(ctx),
              onTap: () => Navigator.of(ctx).pop(false),
            ),
          ],
        ),
      );
    },
  );
  return ok == true;
}
