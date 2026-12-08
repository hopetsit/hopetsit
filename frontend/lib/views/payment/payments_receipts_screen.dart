// 08/12 (lot B) — « Paiements et reçus » (propriétaire).
//
// Par réservation : prix convenu, frais HoPetSit, total, statut du débit
// (à payer, payé, refusé, remboursé, remboursement en cours), et accès au
// reçu / à la facture existante. LECTURE seule : le seul geste d'argent
// proposé est « Payer » pour une réservation à payer, qui ouvre l'écran de
// paiement habituel (récapitulatif + accord explicite).
//
// Ouverture : `openPaymentsAndReceipts()` (lib/views/payment/money_open0812.dart).

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_endpoints.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/invoice_model.dart';
import 'package:hopetsit/repositories/invoice_repository.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/views/booking/widgets/booking_ui_kit.dart';
import 'package:hopetsit/views/invoices/invoice_viewer_screen.dart';
import 'package:hopetsit/views/invoices/invoices_screen.dart';
import 'package:hopetsit/views/payment/airwallex_payment_screen.dart';
import 'package:hopetsit/views/payment/money0812.dart';
import 'package:hopetsit/views/payment/widgets/money_ui0812.dart';
import 'package:hopetsit/views/payment/widgets/price_recap0812.dart';
import 'package:hopetsit/views/pet_owner/payments/saved_cards_screen.dart';
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';

/// Une ligne de l'écran : la réservation lue par le modèle de l'app + les
/// champs bruts du serveur (paymentStatus, refundedAt…) que le modèle ne lit pas.
class OwnerPaymentRow0812 {
  OwnerPaymentRow0812(this.raw, this.booking, this.charge);
  final Map<String, dynamic> raw;
  final BookingModel booking;
  final OwnerCharge0812 charge;
}

/// Lignes à afficher, dans l'ordre : ce qui demande une action d'abord
/// (à payer, refusé), puis le plus récent. Pure, testée.
List<OwnerPaymentRow0812> ownerPaymentRows0812(List<Map<String, dynamic>> raws) {
  final out = <OwnerPaymentRow0812>[];
  for (final r in raws) {
    final c = ownerChargeOf0812(r);
    if (c == null) continue;
    BookingModel b;
    try {
      b = BookingModel.fromJson(r);
    } catch (_) {
      continue;
    }
    out.add(OwnerPaymentRow0812(r, b, c));
  }
  int rank(OwnerCharge0812 c) => (c == OwnerCharge0812.toPay || c == OwnerCharge0812.failed) ? 0 : 1;
  DateTime when(OwnerPaymentRow0812 x) =>
      DateTime.tryParse((x.raw['paidAt'] ?? x.raw['updatedAt'] ?? x.raw['createdAt'] ?? '').toString()) ??
      DateTime.fromMillisecondsSinceEpoch(0);
  out.sort((a, b) {
    final r = rank(a.charge).compareTo(rank(b.charge));
    if (r != 0) return r;
    return when(b).compareTo(when(a));
  });
  return out;
}

class PaymentsReceiptsScreen extends StatefulWidget {
  const PaymentsReceiptsScreen({super.key});

  @override
  State<PaymentsReceiptsScreen> createState() => _PaymentsReceiptsScreenState();
}

class _PaymentsReceiptsScreenState extends State<PaymentsReceiptsScreen> {
  final ApiClient _api = Get.isRegistered<ApiClient>() ? Get.find<ApiClient>() : ApiClient();
  bool _loading = true;
  String? _error;
  List<OwnerPaymentRow0812> _rows = const [];
  Map<String, InvoiceModel> _invoiceByBooking = const {};

  Color get _accent => profileAccentFor('owner');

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
      final invoices = <String, InvoiceModel>{};
      try {
        final repo = Get.isRegistered<InvoiceRepository>()
            ? Get.find<InvoiceRepository>()
            : InvoiceRepository(_api);
        for (final inv in await repo.getMyInvoices()) {
          if (inv.bookingId.isNotEmpty) invoices[inv.bookingId] = inv;
        }
      } catch (e, st) {
        // Les factures sont facultatives : la liste des paiements reste lisible.
        AppLog655.warn('LOAD_FAILED', screen: 'paiements_recus0812', error: e, stack: st);
      }
      if (!mounted) return;
      setState(() {
        _rows = ownerPaymentRows0812(raws);
        _invoiceByBooking = invoices;
        _loading = false;
      });
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'paiements_recus0812', error: e, stack: st);
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = paymentErrorMessage(e);
      });
    }
  }

  void _openInvoice(InvoiceModel inv) {
    final repo = Get.isRegistered<InvoiceRepository>() ? Get.find<InvoiceRepository>() : InvoiceRepository(_api);
    final base = repo.htmlUrlFor(inv.id);
    final lang = (Get.locale?.languageCode ?? 'en').toLowerCase();
    final sep = base.contains('?') ? '&' : '?';
    Get.to(() => InvoiceViewerScreen(url: '$base${sep}lang=$lang', invoiceNumber: inv.invoiceNumber, invoice: inv));
  }

  Future<void> _pay(OwnerPaymentRow0812 row) async {
    final b = row.booking;
    final total = b.pricing?.totalPrice ?? b.totalAmount ?? 0;
    if (!(total > 0)) return;
    await Get.to(() => AirwallexPaymentScreen(
          booking: b,
          totalAmount: total,
          currency: b.pricing?.currency ?? b.sitter.currency,
          providerType: b.providerRole,
        ));
    if (mounted) await _load();
  }

  @override
  Widget build(BuildContext context) {
    final accent = _accent;
    return ProfileSubPageScaffold(
      title: 'm0812_receipts_title'.tr,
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
    if (_loading && _rows.isEmpty) return BookingLoadingList(accent: accent);
    if (_error != null && _rows.isEmpty) {
      return BookingErrorState(message: _error!, onRetry: _load);
    }
    return ListView(
      key: const Key('m0812_receipts_list'),
      physics: const AlwaysScrollableScrollPhysics(),
      padding: EdgeInsets.fromLTRB(16.w, 12.h, 16.w, 24.h),
      children: [
        Row(
          children: [
            Expanded(
              child: ProfileSecondaryButton(
                label: 'm0812_my_cards'.tr,
                accent: accent,
                icon: Icons.credit_card_rounded,
                onTap: () => Get.to(() => const SavedCardsScreen()),
              ),
            ),
            SizedBox(width: 10.w),
            Expanded(
              child: ProfileSecondaryButton(
                label: 'm0812_all_invoices'.tr,
                accent: accent,
                icon: Icons.receipt_long_rounded,
                onTap: () => Get.to(() => const InvoicesScreen()),
              ),
            ),
          ],
        ),
        SizedBox(height: 14.h),
        if (_rows.isEmpty)
          Padding(
            padding: EdgeInsets.only(top: 40.h),
            child: ProfileEmptyState(
              icon: Icons.receipt_long_rounded,
              title: 'm0812_receipts_empty_title'.tr,
              message: 'm0812_receipts_empty_body'.tr,
              accent: accent,
            ),
          )
        else
          for (final row in _rows) ...[
            _card(context, accent, row),
            SizedBox(height: 12.h),
          ],
      ],
    );
  }

  (String, Color, IconData) _chip(OwnerCharge0812 c) {
    switch (c) {
      case OwnerCharge0812.toPay:
        return ('m0812_st_to_pay'.tr, AppColors.primaryColor, Icons.schedule_rounded);
      case OwnerCharge0812.paid:
        return ('m0812_st_paid'.tr, AppColors.walkerAccent, Icons.check_circle_rounded);
      case OwnerCharge0812.failed:
        return ('m0812_st_failed'.tr, AppColors.errorColor, Icons.error_outline_rounded);
      case OwnerCharge0812.refunded:
        return ('m0812_st_refunded'.tr, AppColors.sitterAccent, Icons.replay_rounded);
      case OwnerCharge0812.refundProcessing:
        return ('m0812_st_refund_processing'.tr, AppColors.sitterAccent, Icons.hourglass_top_rounded);
    }
  }

  Widget _card(BuildContext context, Color accent, OwnerPaymentRow0812 row) {
    final b = row.booking;
    final c = row.charge;
    final chip = _chip(c);
    final currency = (b.pricing?.currency ?? b.sitter.currency).toUpperCase();
    final total = b.pricing?.totalPrice ?? b.totalAmount ?? 0;
    final recap = PriceRecap0812.fromPricing(b.pricing, total, currency);
    final inv = _invoiceByBooking[b.id];
    final first = b.sitter.name.trim().split(' ').first;
    String note = '';
    IconData noteIcon = Icons.info_outline_rounded;
    switch (c) {
      case OwnerCharge0812.paid:
        final d = shortDate0812(row.raw['paidAt']);
        note = d.isEmpty ? '' : 'm0812_paid_on'.tr.replaceAll('{date}', d);
        noteIcon = Icons.check_rounded;
        break;
      case OwnerCharge0812.refunded:
        final d = shortDate0812(row.raw['refundedAt']);
        note = d.isEmpty ? 'm0812_st_refunded'.tr : 'm0812_refunded_on'.tr.replaceAll('{date}', d);
        noteIcon = Icons.replay_rounded;
        break;
      case OwnerCharge0812.refundProcessing:
        note = 'm0812_refund_processing_body'.tr;
        noteIcon = Icons.hourglass_top_rounded;
        break;
      case OwnerCharge0812.failed:
        note = 'm0812_failed_body'.tr;
        noteIcon = Icons.error_outline_rounded;
        break;
      case OwnerCharge0812.toPay:
        note = 'm0812_to_pay_body'.tr.replaceAll('{name}', first.isEmpty ? '—' : first);
        noteIcon = Icons.schedule_rounded;
        break;
    }
    final canPay = (c == OwnerCharge0812.toPay || c == OwnerCharge0812.failed) && total > 0;
    return Container(
      key: Key('m0812_receipt_${b.id}'),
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
            otherName: b.sitter.name,
            accent: accent,
            chip: MoneyStatusChip0812(label: chip.$1, color: chip.$2, icon: chip.$3),
          ),
          SizedBox(height: 12.h),
          if (recap != null)
            PriceRecapCard0812(
              recap: recap,
              accent: accent,
              providerFirstName: first,
              showNote: false,
              totalLabel: c == OwnerCharge0812.paid || c == OwnerCharge0812.refunded || c == OwnerCharge0812.refundProcessing
                  ? 'm0812_total_paid'.tr
                  : 'm0812_total'.tr,
            )
          else if (total > 0)
            BookingPriceRow(amount: CurrencyHelper.format(currency, total), caption: 'm0812_total'.tr, accent: accent),
          if (note.isNotEmpty) ...[
            SizedBox(height: 10.h),
            MoneyNote0812(text: note, color: chip.$2, icon: noteIcon),
          ],
          if (canPay) ...[
            SizedBox(height: 12.h),
            ProfilePrimaryButton(
              key: Key('m0812_pay_${b.id}'),
              label: 'm0812_pay_cta'.tr.replaceAll('{amount}', CurrencyHelper.format(currency, total)),
              accent: accent,
              icon: Icons.lock_rounded,
              onTap: () => _pay(row),
            ),
          ],
          if (c == OwnerCharge0812.paid || c == OwnerCharge0812.refunded) ...[
            SizedBox(height: 10.h),
            if (inv != null)
              ProfileSecondaryButton(
                key: Key('m0812_invoice_${b.id}'),
                label: 'm0812_receipt'.tr,
                accent: accent,
                icon: Icons.receipt_long_rounded,
                onTap: () => _openInvoice(inv),
              )
            else
              InterText(
                text: 'm0812_receipt_pending'.tr,
                fontSize: 11.5.sp,
                color: AppColors.textSecondary(context),
                maxLines: 2,
              ),
          ],
        ],
      ),
    );
  }
}
