// 08/12 (lot B) — « Mes gains » (gardien / promeneur).
//
// Par réservation : le gain NET et un statut explicite (« Gain estimé »,
// « En attente de fin de service », « Versement en cours », « Versé au
// portefeuille », « Action requise »). Puis les retraits (« en cours »,
// « viré », « échoué », avec date et référence si connues). LECTURE seule :
// les seuls boutons mènent aux parcours existants (portefeuille pour retirer,
// IBAN pour l'ajouter). Aucun argent ne bouge depuis cet écran.
//
// Ouverture : `openMyEarnings()` (lib/views/payment/money_open0812.dart).
//
// 09/12 (lot F, cahier « Opetit » §3) — crédit du wallet ≠ retrait bancaire :
// carte du wallet avec « Déjà crédité sur ton wallet », « Retrait en cours »,
// « Envoyé à ta banque » (selon l'état réel des transactions), gains versés
// « Crédité sur le wallet » (rose + portefeuille), retraits « Retrait en
// cours / envoyé / échoué ». Compte bancaire manquant : la carte « Ajoute ton
// compte bancaire » passe EN PREMIER avec la marche à suivre, et la même
// entrée qu'avant (`IbanSetupScreen`, qui gère aussi les pays sans IBAN).

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_endpoints.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/views/booking/widgets/booking_ui_kit.dart';
import 'package:hopetsit/views/payment/money0812.dart';
import 'package:hopetsit/views/payment/widgets/money_ui0812.dart';
import 'package:hopetsit/views/pet_owner/payments/saved_cards_screen.dart' show paymentErrorMessage;
import 'package:hopetsit/views/pet_sitter/profile/iban_setup_screen.dart';
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart';
import 'package:hopetsit/widgets/app_text.dart';

class EarningRow0812 {
  EarningRow0812(this.raw, this.booking, this.status);
  final Map<String, dynamic> raw;
  final BookingModel booking;
  final Earning0812 status;

  /// Gain net du prestataire (pricing.netPayout = son prix, frais en plus pour le propriétaire).
  double? get net => booking.pricing?.netAmount;
}

/// Lignes à afficher : action requise d'abord, puis le plus récent. Pure, testée.
List<EarningRow0812> earningRows0812(List<Map<String, dynamic>> raws) {
  final out = <EarningRow0812>[];
  for (final r in raws) {
    final s = earningOf0812(r);
    if (s == null) continue;
    BookingModel b;
    try {
      b = BookingModel.fromJson(r);
    } catch (_) {
      continue;
    }
    out.add(EarningRow0812(r, b, s));
  }
  DateTime when(EarningRow0812 x) =>
      DateTime.tryParse((x.raw['paidAt'] ?? x.raw['updatedAt'] ?? x.raw['createdAt'] ?? '').toString()) ??
      DateTime.fromMillisecondsSinceEpoch(0);
  out.sort((a, b) {
    final ra = a.status == Earning0812.actionIban ? 0 : 1;
    final rb = b.status == Earning0812.actionIban ? 0 : 1;
    if (ra != rb) return ra.compareTo(rb);
    return when(b).compareTo(when(a));
  });
  return out;
}

/// 09/12 (lot F) — rose « gain confirmé » (cahier §1), lisible sur blanc (6:1).
const Color kEarnedRose0912 = Color(0xFFC42259);

/// 09/12 (lot F) — montants de la carte du wallet, lus sur les données réelles
/// (aucun chiffre inventé) : gains déjà crédités sur le wallet, retraits en
/// cours, retraits envoyés à la banque. Seule la devise du wallet compte.
class WalletTotals0912 {
  const WalletTotals0912({required this.credited, required this.withdrawing, required this.sent});
  final double credited;
  final double withdrawing;
  final double sent;
}

WalletTotals0912 walletTotals0912(
  List<EarningRow0812> rows,
  List<Map<String, dynamic>> withdrawals,
  String currency,
) {
  final cur = currency.toUpperCase();
  double credited = 0;
  for (final r in rows) {
    if (r.status != Earning0812.credited) continue;
    final c = (r.booking.pricing?.currency ?? cur).toUpperCase();
    final n = r.net;
    if (c == cur && n != null && n > 0) credited += n;
  }
  double withdrawing = 0;
  double sent = 0;
  for (final w in withdrawals) {
    final c = ((w['currency'] as String?) ?? cur).toUpperCase();
    if (c != cur) continue;
    final a = (w['amount'] as num?)?.toDouble().abs() ?? 0;
    switch (withdrawalOf0812(w)) {
      case Withdrawal0812.inProgress:
        withdrawing += a;
        break;
      case Withdrawal0812.done:
        sent += a;
        break;
      case Withdrawal0812.failed:
      case null:
        break;
    }
  }
  double r2(double v) => (v * 100).roundToDouble() / 100;
  return WalletTotals0912(credited: r2(credited), withdrawing: r2(withdrawing), sent: r2(sent));
}

class MyEarningsScreen extends StatefulWidget {
  const MyEarningsScreen({super.key, this.fromWallet = false});

  /// 662 — ouvert depuis « Mon wallet » : le bouton wallet REVIENT en
  /// arrière au lieu d'empiler un second wallet.
  final bool fromWallet;

  @override
  State<MyEarningsScreen> createState() => _MyEarningsScreenState();
}

class _MyEarningsScreenState extends State<MyEarningsScreen> {
  final ApiClient _api = Get.isRegistered<ApiClient>() ? Get.find<ApiClient>() : ApiClient();
  bool _loading = true;
  String? _error;
  List<EarningRow0812> _rows = const [];
  List<Map<String, dynamic>> _withdrawals = const [];
  double? _balance;
  double _escrow = 0;
  String _currency = 'EUR';
  Iban0812? _iban;

  Color get _accent => currentRoleAccent();

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final r = await _api.get(ApiEndpoints.myBookings, requiresAuth: true);
      final list = (r is Map && r['bookings'] is List) ? r['bookings'] as List : const [];
      final raws = <Map<String, dynamic>>[
        for (final e in list)
          if (e is Map) Map<String, dynamic>.from(e),
      ];
      // Portefeuille, retraits, IBAN : chacun facultatif (l'écran reste lisible).
      double? balance;
      double escrow = 0;
      String currency = _currency;
      final withdrawals = <Map<String, dynamic>>[];
      Iban0812? iban;
      try {
        final w = await _api.get('/wallet', requiresAuth: true);
        if (w is Map) {
          balance = (w['balance'] as num?)?.toDouble();
          escrow = (w['pendingEscrowTotal'] as num?)?.toDouble() ?? 0;
          currency = ((w['currency'] as String?) ?? currency).toUpperCase();
        }
      } catch (e, st) {
        AppLog655.warn('LOAD_FAILED', screen: 'mes_gains0812', error: e, stack: st);
      }
      try {
        final t = await _api.get('/wallet/transactions?limit=50', requiresAuth: true);
        if (t is Map && t['transactions'] is List) {
          for (final x in t['transactions'] as List) {
            if (x is Map) {
              final m = Map<String, dynamic>.from(x);
              if (withdrawalOf0812(m) != null) withdrawals.add(m);
            }
          }
        }
      } catch (e, st) {
        AppLog655.warn('LOAD_FAILED', screen: 'mes_gains0812', error: e, stack: st);
      }
      try {
        final i = await _api.get(ApiEndpoints.sitterMeIban, requiresAuth: true);
        if (i is Map) iban = ibanStateOf0812(Map<String, dynamic>.from(i));
      } catch (e, st) {
        AppLog655.warn('LOAD_FAILED', screen: 'mes_gains0812', error: e, stack: st);
      }
      if (!mounted) return;
      setState(() {
        _rows = earningRows0812(raws);
        _withdrawals = withdrawals;
        _balance = balance;
        _escrow = escrow;
        _currency = currency;
        _iban = iban;
        _loading = false;
      });
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'mes_gains0812', error: e, stack: st);
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = paymentErrorMessage(e);
      });
    }
  }

  Future<void> _openIban() async {
    await Get.to(() => const IbanSetupScreen());
    if (mounted) await _load();
  }

  Future<void> _openWallet() async {
    if (widget.fromWallet) {
      Get.back();
      return;
    }
    await Get.to(() => WalletScreen(accent: _accent));
    if (mounted) await _load();
  }

  @override
  Widget build(BuildContext context) {
    final accent = _accent;
    return ProfileSubPageScaffold(
      title: 'm0812_earnings_title'.tr,
      accent: accent,
      scroll: false,
      padding: EdgeInsets.zero,
      body: RefreshIndicator(
        color: accent,
        onRefresh: _load,
        child: _body(context, accent),
      ),
    );
  }

  Widget _body(BuildContext context, Color accent) {
    if (_loading && _rows.isEmpty && _balance == null) return BookingLoadingList(accent: accent);
    if (_error != null && _rows.isEmpty) return BookingErrorState(message: _error!, onRetry: _load);
    final needIban = _iban == Iban0812.missing ||
        _rows.any((r) => r.status == Earning0812.actionIban) ||
        _withdrawals.any(withdrawalNeedsIban0812);
    return ListView(
      key: const Key('m0812_earnings_list'),
      physics: const AlwaysScrollableScrollPhysics(),
      padding: EdgeInsets.fromLTRB(16.w, 12.h, 16.w, 24.h),
      children: [
        // 09/12 (lot F) — compte bancaire manquant : la marche à suivre AVANT
        // tout le reste (on ne peut pas retirer sans lui).
        if (needIban) ...[
          _actionCard(context),
          SizedBox(height: 12.h),
        ],
        _walletCard(context, accent, needIban: needIban),
        if (!needIban && _iban == Iban0812.checking) ...[
          SizedBox(height: 12.h),
          ProfileInfoBanner(icon: Icons.hourglass_top_rounded, text: 'm0812_iban_checking'.tr, accent: accent),
        ],
        SizedBox(height: 18.h),
        ProfileSectionTitle('m0812_by_booking'.tr),
        SizedBox(height: 8.h),
        if (_rows.isEmpty)
          Padding(
            padding: EdgeInsets.only(top: 16.h),
            child: ProfileEmptyState(
              icon: Icons.savings_outlined,
              title: 'm0812_earnings_empty_title'.tr,
              message: 'm0812_earnings_empty_body'.tr,
              accent: accent,
            ),
          )
        else
          for (final row in _rows) ...[
            _earningCard(context, accent, row),
            SizedBox(height: 12.h),
          ],
        if (_withdrawals.isNotEmpty) ...[
          SizedBox(height: 10.h),
          ProfileSectionTitle('m0812_withdrawals'.tr),
          SizedBox(height: 8.h),
          ProfileGroupCard(
            children: [for (final w in _withdrawals) _withdrawalRow(context, w)],
          ),
        ],
      ],
    );
  }

  Widget _walletCard(BuildContext context, Color accent, {required bool needIban}) {
    final t = walletTotals0912(_rows, _withdrawals, _currency);
    return Container(
      key: const Key('m0812_wallet_card'),
      padding: EdgeInsets.all(16.w),
      decoration: BoxDecoration(
        color: AppColors.card(context),
        borderRadius: BorderRadius.circular(18.r),
        boxShadow: AppColors.cardShadow(context),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          InterText(
            text: 'm0812_balance'.tr,
            fontSize: 12.sp,
            color: AppColors.textSecondary(context),
          ),
          SizedBox(height: 4.h),
          PoppinsText(
            text: _balance == null ? '—' : CurrencyHelper.format(_currency, _balance!),
            fontSize: 26.sp,
            fontWeight: FontWeight.w800,
            color: AppColors.textPrimary(context),
          ),
          if (t.credited > 0 || t.withdrawing > 0 || t.sent > 0) ...[
            SizedBox(height: 10.h),
            if (t.credited > 0)
              _totalLine(context, const Key('m0912_total_credited'), 'm0912_credited_total'.tr,
                  t.credited, AppColors.accentOn(context, kEarnedRose0912), Icons.account_balance_wallet_rounded),
            if (t.withdrawing > 0)
              _totalLine(context, const Key('m0912_total_withdrawing'), 'm0912_w_in_progress'.tr,
                  t.withdrawing, AppColors.accentOn(context, AppColors.sitterAccent), Icons.sync_rounded),
            if (t.sent > 0)
              _totalLine(context, const Key('m0912_total_sent'), 'm0912_w_done_total'.tr,
                  t.sent, AppColors.accentOn(context, AppColors.walkerAccent), Icons.account_balance_rounded),
          ],
          if (_escrow > 0) ...[
            SizedBox(height: 6.h),
            MoneyNote0812(
              text: 'm0812_escrow'.tr.replaceAll('{amount}', CurrencyHelper.format(_currency, _escrow)),
              color: accent,
              icon: Icons.lock_clock_rounded,
            ),
          ],
          SizedBox(height: 6.h),
          MoneyNote0812(
            text: 'm0912_wallet_vs_bank'.tr,
            color: accent,
            icon: Icons.info_outline_rounded,
          ),
          SizedBox(height: 12.h),
          // Sans compte bancaire, « Retirer » ne mène à rien : l'action
          // principale est au-dessus (« Ajouter mon compte bancaire »).
          if (needIban)
            ProfileSecondaryButton(
              key: const Key('m0812_open_wallet'),
              label: 'm0912_open_wallet'.tr,
              accent: accent,
              icon: Icons.account_balance_wallet_rounded,
              onTap: _openWallet,
            )
          else
            ProfilePrimaryButton(
              key: const Key('m0812_open_wallet'),
              label: 'm0812_withdraw'.tr,
              accent: accent,
              icon: Icons.account_balance_wallet_rounded,
              onTap: _openWallet,
            ),
        ],
      ),
    );
  }

  /// 09/12 (lot F) — une ligne « libellé · montant » de la carte du wallet.
  Widget _totalLine(BuildContext context, Key key, String label, double amount, Color color, IconData icon) {
    return Padding(
      key: key,
      padding: EdgeInsets.only(top: 4.h),
      child: Row(
        children: [
          Icon(icon, size: 16.sp, color: color),
          SizedBox(width: 8.w),
          Expanded(
            child: InterText(
              text: label,
              fontSize: 12.5.sp,
              fontWeight: FontWeight.w600,
              color: AppColors.textSecondaryStrong(context),
              maxLines: 2,
            ),
          ),
          SizedBox(width: 8.w),
          PoppinsText(
            text: CurrencyHelper.format(_currency, amount),
            fontSize: 13.5.sp,
            fontWeight: FontWeight.w700,
            color: color,
          ),
        ],
      ),
    );
  }

  Widget _actionCard(BuildContext context) {
    final c = AppColors.errorColor;
    return Container(
      key: const Key('m0812_action_iban'),
      padding: EdgeInsets.all(14.w),
      decoration: BoxDecoration(
        color: AppColors.softTint(c, 0.08),
        borderRadius: BorderRadius.circular(16.r),
        border: Border.all(color: c.withValues(alpha: 0.35)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          MoneyStatusChip0812(label: 'm0812_e_action'.tr, color: c, icon: Icons.priority_high_rounded),
          SizedBox(height: 8.h),
          InterText(
            text: 'm0912_bank_title'.tr,
            fontSize: 14.sp,
            fontWeight: FontWeight.w700,
            color: AppColors.textPrimary(context),
            height: 1.35,
            maxLines: 3,
          ),
          SizedBox(height: 8.h),
          for (final step in <String>[
            'm0912_bank_step1'.tr.replaceAll('{button}', 'm0912_add_bank'.tr),
            'm0912_bank_step2'.tr,
            'm0912_bank_step3'.tr.replaceAll('{button}', 'm0812_withdraw'.tr),
          ])
            Padding(
              padding: EdgeInsets.only(bottom: 4.h),
              child: InterText(
                text: step,
                fontSize: 12.5.sp,
                color: AppColors.textSecondaryStrong(context),
                height: 1.4,
                maxLines: 4,
              ),
            ),
          SizedBox(height: 8.h),
          ProfilePrimaryButton(
            key: const Key('m0912_add_bank'),
            label: 'm0912_add_bank'.tr,
            accent: c,
            icon: Icons.account_balance_rounded,
            onTap: _openIban,
          ),
        ],
      ),
    );
  }

  (String, String, Color, IconData) _earningLabel(EarningRow0812 row) {
    final ownerFirst = row.booking.owner.name.trim().split(' ').first;
    switch (row.status) {
      case Earning0812.estimated:
        return (
          'm0812_e_estimated'.tr,
          'm0812_e_estimated_body'.tr.replaceAll('{name}', ownerFirst.isEmpty ? '—' : ownerFirst),
          AppColors.textSecondary(context),
          Icons.schedule_rounded,
        );
      case Earning0812.awaitingEnd:
        return ('m0812_e_awaiting_end'.tr, 'm0812_e_awaiting_end_body'.tr, AppColors.sitterAccent, Icons.lock_clock_rounded);
      case Earning0812.inProgress:
        return ('m0812_e_in_progress'.tr, 'm0812_e_in_progress_body'.tr, AppColors.sitterAccent, Icons.sync_rounded);
      case Earning0812.credited:
        final d = creditedAt0812(row.raw);
        final when = d == null ? '' : shortDate0812(d.toIso8601String());
        // 09/12 (lot F) — « Crédité sur le wallet », rose + portefeuille.
        return (
          'm0912_credited'.tr,
          when.isEmpty ? 'm0812_e_credited_body'.tr : 'm0912_credited_on'.tr.replaceAll('{date}', when),
          AppColors.accentOn(context, kEarnedRose0912),
          Icons.account_balance_wallet_rounded,
        );
      case Earning0812.actionIban:
        return ('m0812_e_action'.tr, 'm0912_e_action_bank'.tr, AppColors.errorColor, Icons.priority_high_rounded);
      case Earning0812.issue:
        return ('m0812_e_issue'.tr, 'm0812_e_issue_body'.tr, AppColors.sitterAccent, Icons.support_agent_rounded);
      case Earning0812.cancelled:
        return ('m0812_e_cancelled'.tr, 'm0812_e_cancelled_body'.tr, AppColors.textSecondary(context), Icons.block_rounded);
    }
  }

  Widget _earningCard(BuildContext context, Color accent, EarningRow0812 row) {
    final b = row.booking;
    final l = _earningLabel(row);
    final currency = (b.pricing?.currency ?? _currency).toUpperCase();
    final net = row.net;
    final total = b.pricing?.totalPrice;
    final fee = b.pricing?.platformFee;
    return Container(
      key: Key('m0812_earning_${b.id}'),
      padding: EdgeInsets.all(14.w),
      decoration: BoxDecoration(
        color: AppColors.card(context),
        borderRadius: BorderRadius.circular(18.r),
        boxShadow: AppColors.cardShadow(context),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          MoneyBookingHeader0812(
            booking: b,
            otherName: b.owner.name,
            accent: accent,
            chip: MoneyStatusChip0812(label: l.$1, color: l.$3, icon: l.$4),
          ),
          if (net != null && net > 0) ...[
            SizedBox(height: 12.h),
            Row(
              children: [
                Expanded(
                  child: InterText(
                    text: row.status == Earning0812.estimated ? 'm0812_net_estimated'.tr : 'm0812_net'.tr,
                    fontSize: 13.sp,
                    fontWeight: FontWeight.w600,
                    color: AppColors.textSecondary(context),
                  ),
                ),
                PoppinsText(
                  text: CurrencyHelper.format(currency, net),
                  fontSize: 17.sp,
                  fontWeight: FontWeight.w800,
                  color: row.status == Earning0812.cancelled ? AppColors.textSecondary(context) : accent,
                ),
              ],
            ),
            if (total != null && total > 0 && fee != null && fee > 0 && row.status != Earning0812.estimated) ...[
              SizedBox(height: 4.h),
              InterText(
                text: 'm0812_owner_paid'
                    .tr
                    .replaceAll('{amount}', CurrencyHelper.format(currency, total))
                    .replaceAll('{fee}', CurrencyHelper.format(currency, fee)),
                fontSize: 11.5.sp,
                color: AppColors.textSecondary(context),
                maxLines: 2,
              ),
            ],
          ],
          SizedBox(height: 10.h),
          MoneyNote0812(text: l.$2, color: l.$3, icon: l.$4),
          if (row.status == Earning0812.actionIban) ...[
            SizedBox(height: 10.h),
            ProfilePrimaryButton(
              label: 'm0912_add_bank'.tr,
              accent: AppColors.errorColor,
              icon: Icons.account_balance_rounded,
              onTap: _openIban,
            ),
          ],
        ],
      ),
    );
  }

  Widget _withdrawalRow(BuildContext context, Map<String, dynamic> tx) {
    final s = withdrawalOf0812(tx) ?? Withdrawal0812.inProgress;
    final amount = (tx['amount'] as num?)?.toDouble().abs() ?? 0;
    final currency = ((tx['currency'] as String?) ?? _currency).toUpperCase();
    final created = shortDate0812(tx['createdAt']);
    final done = shortDate0812(tx['completedAt']);
    final ref = (tx['reference'] ?? '').toString().trim();
    final issue = (tx['issue'] ?? '').toString();
    late final String label;
    late final Color color;
    late final IconData icon;
    // 21/12 (FLO) — attend le règlement Airwallex : « Virement prévu vers le 26 déc. », couleur du rôle.
    final planned = plannedTransferAt2112(tx);
    switch (s) {
      case Withdrawal0812.inProgress:
        label = planned != null
            ? 'm2112_w_planned'.tr.replaceAll('{date}', plannedDay2112(planned))
            : 'm0912_w_in_progress'.tr;
        color = planned != null ? _accent : AppColors.sitterAccent;
        icon = planned != null ? Icons.event_available_rounded : Icons.sync_rounded;
        break;
      case Withdrawal0812.done:
        label = 'm0912_w_done'.tr;
        color = AppColors.walkerAccent;
        icon = Icons.check_circle_rounded;
        break;
      case Withdrawal0812.failed:
        label = 'm0912_w_failed'.tr;
        color = AppColors.errorColor;
        icon = Icons.error_outline_rounded;
        break;
    }
    final parts = <String>[
      label,
      if (s == Withdrawal0812.done && done.isNotEmpty) 'm0812_w_on'.tr.replaceAll('{date}', done)
      else if (created.isNotEmpty) 'm0812_w_asked_on'.tr.replaceAll('{date}', created),
      if (ref.isNotEmpty) 'm0812_w_ref'.tr.replaceAll('{ref}', ref.length > 24 ? '…${ref.substring(ref.length - 24)}' : ref),
      if (issue == 'iban_missing') 'm0812_w_iban_missing'.tr,
      if (issue == 'iban_unverified') 'm0812_w_iban_unverified'.tr,
      if (issue == 'bank_rejected') 'm0812_w_bank_rejected'.tr,
      if (planned != null) 'm2112_w_planned_why'.tr,
    ];
    return ProfileRow(
      key: Key('m0812_withdrawal_${tx['id']}'),
      icon: icon,
      color: color,
      title: CurrencyHelper.format(currency, amount),
      subtitle: parts.join(' · '),
      showChevron: withdrawalNeedsIban0812(tx),
      onTap: withdrawalNeedsIban0812(tx) ? _openIban : null,
    );
  }
}
