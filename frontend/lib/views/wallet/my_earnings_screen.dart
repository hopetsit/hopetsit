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

class MyEarningsScreen extends StatefulWidget {
  const MyEarningsScreen({super.key});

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
        _walletCard(context, accent),
        if (needIban) ...[
          SizedBox(height: 12.h),
          _actionCard(context),
        ] else if (_iban == Iban0812.checking) ...[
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

  Widget _walletCard(BuildContext context, Color accent) {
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
          if (_escrow > 0) ...[
            SizedBox(height: 6.h),
            MoneyNote0812(
              text: 'm0812_escrow'.tr.replaceAll('{amount}', CurrencyHelper.format(_currency, _escrow)),
              color: accent,
              icon: Icons.lock_clock_rounded,
            ),
          ],
          SizedBox(height: 12.h),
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

  Widget _actionCard(BuildContext context) {
    final c = AppColors.errorColor;
    return Container(
      key: const Key('m0812_action_iban'),
      padding: EdgeInsets.all(14.w),
      decoration: BoxDecoration(
        color: c.withValues(alpha: 0.08),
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
            text: 'm0812_iban_missing_banner'.tr,
            fontSize: 13.sp,
            fontWeight: FontWeight.w600,
            color: AppColors.textPrimary(context),
            height: 1.4,
            maxLines: 4,
          ),
          SizedBox(height: 10.h),
          ProfilePrimaryButton(
            label: 'm0812_add_iban'.tr,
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
        return (
          'm0812_e_credited'.tr,
          when.isEmpty ? 'm0812_e_credited_body'.tr : 'm0812_e_credited_on'.tr.replaceAll('{date}', when),
          AppColors.walkerAccent,
          Icons.check_circle_rounded,
        );
      case Earning0812.actionIban:
        return ('m0812_e_action'.tr, 'm0812_e_action_iban'.tr, AppColors.errorColor, Icons.priority_high_rounded);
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
              label: 'm0812_add_iban'.tr,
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
    switch (s) {
      case Withdrawal0812.inProgress:
        label = 'm0812_w_in_progress'.tr;
        color = AppColors.sitterAccent;
        icon = Icons.sync_rounded;
        break;
      case Withdrawal0812.done:
        label = 'm0812_w_done'.tr;
        color = AppColors.walkerAccent;
        icon = Icons.check_circle_rounded;
        break;
      case Withdrawal0812.failed:
        label = 'm0812_w_failed'.tr;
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
