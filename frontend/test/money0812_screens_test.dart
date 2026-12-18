// 08/12 (lot B, FLO) — écrans rejoués avec un serveur simulé :
//  * récapitulatif avant paiement (essai réel : budget 5 €, payé 18 €) ;
//  * aucun paiement sans tap sur « Payer 18,00 € », double tap = 1 seule intention ;
//  * total changé par le serveur → feuille, refus = rien de lancé ;
//  * « Paiements et reçus » (propriétaire) et « Mes gains » (prestataire).
// Captures écrites dans $HOME640_SHOTS si la variable est posée.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/controllers/airwallex_payment_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/views/payment/airwallex_payment_screen.dart';
import 'package:hopetsit/views/payment/payments_receipts_screen.dart';
import 'package:hopetsit/views/wallet/my_earnings_screen.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'home640_harness.dart';
import 'lotd_harness.dart';

const _id = '6a1f0c2b9d8e7f6a5b4c3d2e';

Map<String, dynamic> _raw(String id, Map<String, dynamic> extra) => <String, dynamic>{
      'id': id,
      '_id': id,
      'date': '2026-12-16T00:00:00.000Z',
      'serviceDay': '2026-12-16',
      'dayOnly': true,
      'serviceType': 'dog_walking',
      'owner': {'id': 'o1', 'name': 'Daniel Armando'},
      'walker': {'id': 'w1', 'name': 'Marc Armando', 'currency': 'EUR'},
      'sitter': {'id': 'w1', 'name': 'Marc Armando', 'currency': 'EUR'},
      'petName': 'Rex',
      'pricing': {'basePrice': 15, 'commission': 3, 'totalPrice': 18, 'netPayout': 15, 'currency': 'EUR', 'commissionRate': 0.2},
      'createdAt': '2026-12-08T10:00:00.000Z',
      ...extra,
    };

BookingModel _booking() =>
    BookingModel.fromJson(_raw(_id, {'status': 'agreed', 'paymentStatus': 'pending', 'timeSlot': '20:00'}));

const Map<String, dynamic> _summary = {
  'bookingId': _id,
  'currency': 'EUR',
  'total': 18,
  'commission': 3,
  'commissionRate': 0.2,
  'commissionPct': 20,
  'agreed': 15,
  'netPayout': 15,
  'consistent': true,
  'budget': 5,
  'budgetCurrency': 'EUR',
  'budgetGap': 10,
  'status': 'agreed',
  'paymentStatus': 'pending',
  'viewer': 'owner',
};

Future<void> _real(WidgetTester tester, int rounds) async {
  for (int i = 0; i < rounds; i++) {
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 60)));
    await lotdSettle(tester, frames: 2);
  }
}

int _intents() => lotdRequests.where((r) => r.path.endsWith('/create-payment-intent')).length;

void main() {
  setUpAll(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    await initializeDateFormatting('fr');
    await home640LoadIconFont();
  });
  setUp(() async {
    await lotdSetUp(role: 'owner');
    funnelSink654 = (_, __) {};
  });
  tearDown(() async {
    funnelSink654 = null;
    await Get.deleteAll(force: true);
    Get.reset();
  });

  testWidgets('récapitulatif 5 € / 18 € : budget, prix convenu, frais 20 %, total, bouton « Payer 18,00 € », rien sans tap',
      (tester) async {
    lotdResponder = (req) {
      if (req.url.path.endsWith('/price-summary')) return Map<String, dynamic>.of(_summary);
      return <String, dynamic>{};
    };
    lotdPhone(tester, width: 375, height: 812);
    final k = GlobalKey();
    await tester.pumpWidget(home640Boundary(
        k, lotdApp(AirwallexPaymentScreen(booking: _booking(), totalAmount: 18, currency: 'EUR', providerType: 'walker'))));
    await _real(tester, 8);
    await home640Precache(tester);
    expect(lotdRequests.where((r) => r.path.endsWith('/bookings/$_id/price-summary')), hasLength(1));
    expect(find.text('Budget indiqué'), findsOneWidget);
    expect(find.text('Prix convenu'), findsOneWidget);
    expect(find.text('Frais de service (20 %)'), findsOneWidget);
    expect(find.text('Total à payer'), findsOneWidget);
    expect(find.textContaining(RegExp(r'Marc : 10,00\s€ au-dessus de ton budget')), findsOneWidget);
    expect(find.textContaining('Payer 18,00'), findsWidgets);
    // 08/12 — le créneau montre l'heure, et la bonne (20 h reste 20 h).
    expect(find.textContaining(RegExp(r'20(:00|\sh)')), findsWidgets);
    expect(_intents(), 0, reason: 'aucun paiement lancé sans tap');
    expect(tester.takeException(), isNull);
    await home640Shot(tester, k, 'm0812_recap_light');
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(seconds: 7));
  });

  testWidgets('total changé par le serveur (18 → 24 €) : feuille, refus = aucun lancement ; double tap = 1 intention',
      (tester) async {
    lotdResponder = (req) {
      if (req.url.path.endsWith('/price-summary')) return Map<String, dynamic>.of(_summary);
      if (req.url.path.endsWith('/create-payment-intent')) {
        return {'paymentIntentId': 'int_x', 'clientSecret': 'cs_x', 'amount': 2400, 'currency': 'EUR'};
      }
      return <String, dynamic>{};
    };
    lotdPhone(tester, width: 375, height: 812);
    final k = GlobalKey();
    await tester.pumpWidget(home640Boundary(
        k, lotdApp(AirwallexPaymentScreen(booking: _booking(), totalAmount: 18, currency: 'EUR', providerType: 'walker'))));
    await _real(tester, 8);
    final c = Get.find<AirwallexPaymentController>(tag: 'airwallex_payment_$_id');
    final btn = find.byKey(const Key('m0812_pay_button'));
    await tester.tap(btn);
    await tester.tap(btn, warnIfMissed: false);
    await _real(tester, 10);
    expect(_intents(), 1, reason: 'double tap : une seule intention');
    expect(find.text('Le montant a changé'), findsOneWidget);
    expect(find.textContaining('24,00'), findsWidgets);
    await home640Precache(tester);
    await home640Shot(tester, k, 'm0812_total_changed_light');
    await tester.tap(find.text('Ne pas payer'));
    await _real(tester, 8);
    expect(find.text('Le montant a changé'), findsNothing);
    expect(c.isProcessing.value, isFalse);
    expect(c.gatewaySucceeded654, isFalse);
    expect(find.byType(AirwallexPaymentScreen), findsOneWidget, reason: 'on reste sur le récapitulatif');
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(seconds: 7));
  });

  testWidgets('« Paiements et reçus » : à payer, payé (reçu), remboursé ; demande en attente absente', (tester) async {
    lotdResponder = (req) {
      if (req.url.path.endsWith('/bookings/my')) {
        return {
          'bookings': [
            _raw('b1', {'status': 'agreed', 'paymentStatus': 'pending'}),
            _raw('b2', {'status': 'paid', 'paymentStatus': 'paid', 'paidAt': '2026-12-08T11:00:00.000Z'}),
            _raw('b3', {'status': 'cancelled', 'paymentStatus': 'refunded', 'paidAt': '2026-12-01T11:00:00.000Z', 'refundedAt': '2026-12-02T11:00:00.000Z'}),
            _raw('b4', {'status': 'pending'}),
          ],
        };
      }
      if (req.url.path.endsWith('/invoices/my')) return {'invoices': <dynamic>[]};
      return <String, dynamic>{};
    };
    lotdPhone(tester, width: 375, height: 812);
    final k = GlobalKey();
    await tester.pumpWidget(home640Boundary(k, lotdApp(const PaymentsReceiptsScreen())));
    await _real(tester, 8);
    await home640Precache(tester);
    expect(find.text('Paiements et reçus'), findsWidgets);
    expect(find.text('À payer'), findsOneWidget);
    expect(find.text('Payé'), findsOneWidget);
    expect(find.text('Remboursé'), findsOneWidget);
    expect(find.byKey(const Key('m0812_receipt_b1')), findsOneWidget);
    expect(find.byKey(const Key('m0812_pay_b1')), findsOneWidget);
    expect(find.byKey(const Key('m0812_receipt_b4')), findsNothing);
    expect(tester.takeException(), isNull);
    await home640Shot(tester, k, 'm0812_receipts_light');
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(seconds: 7));
  });

  group('prestataire', () {
  setUp(() async {
    await lotdSetUp(role: 'walker');
  });
  testWidgets('« Mes gains » : IBAN manquant = action requise, gain net 15 €, statuts, retrait échoué avec référence',
      (tester) async {
    lotdResponder = (req) {
      final p = req.url.path;
      if (p.endsWith('/bookings/my')) {
        return {
          'bookings': [
            _raw('g1', {'status': 'paid', 'paymentStatus': 'paid', 'payoutStatus': 'pending', 'paidAt': '2026-12-08T11:00:00.000Z'}),
            _raw('g2', {'status': 'completed', 'paymentStatus': 'paid', 'payoutStatus': 'completed', 'paidAt': '2026-12-01T11:00:00.000Z', 'payoutCompletedAt': '2026-12-03T11:00:00.000Z'}),
            _raw('g3', {'status': 'agreed', 'paymentStatus': 'pending'}),
          ],
        };
      }
      if (p.endsWith('/wallet/transactions')) {
        return {
          'transactions': [
            {'id': 't1', 'type': 'debit_withdrawal', 'status': 'failed', 'amount': -15, 'currency': 'EUR', 'createdAt': '2026-12-04T10:00:00.000Z', 'reference': 'wd_ABC123', 'issue': 'iban_missing'},
          ],
        };
      }
      if (p.endsWith('/wallet')) return {'balance': 15, 'currency': 'EUR', 'pendingEscrowTotal': 15};
      if (p.endsWith('/iban')) return {'ibanNumberMasked': '', 'ibanVerified': false};
      return <String, dynamic>{};
    };
    lotdPhone(tester, width: 375, height: 812);
    final k = GlobalKey();
    await tester.pumpWidget(home640Boundary(k, lotdApp(const MyEarningsScreen())));
    await _real(tester, 8);
    await home640Precache(tester);
    expect(find.byKey(const Key('m0812_action_iban')), findsOneWidget);
    // 09/12 (lot F) — compte bancaire manquant : marche à suivre EN PREMIER,
    // libellé neutre (pays sans IBAN), « Retirer » rétrogradé en « Voir mon wallet ».
    expect(find.text('Ajoute ton compte bancaire avant de retirer'), findsOneWidget);
    expect(find.textContaining('1. Appuie sur « Ajouter mon compte bancaire »'), findsOneWidget);
    expect(find.byKey(const Key('m0912_add_bank')), findsOneWidget);
    expect(tester.getRect(find.byKey(const Key('m0812_action_iban'))).top,
        lessThan(tester.getRect(find.byKey(const Key('m0812_open_wallet'))).top));
    expect(find.text('Voir mon portefeuille'), findsOneWidget);
    expect(find.textContaining('Un retrait les envoie sur ton compte bancaire'), findsOneWidget);
    expect(find.text('En attente de fin de service'), findsOneWidget);
    expect(find.textContaining('15,00'), findsWidgets);
    await home640Shot(tester, k, 'm0812_earnings_light');
    await tester.scrollUntilVisible(find.text('Crédité sur le portefeuille'), 300, scrollable: find.byType(Scrollable).first);
    await lotdSettle(tester);
    expect(find.text('Crédité sur le portefeuille'), findsOneWidget); // 09/12 (lot F)
    expect(find.textContaining('Crédité sur ton portefeuille le 3 déc.'), findsOneWidget);
    expect(find.text('Gain estimé'), findsWidgets);
    await tester.scrollUntilVisible(find.byKey(const Key('m0812_withdrawal_t1')), 300, scrollable: find.byType(Scrollable).first);
    await lotdSettle(tester);
    expect(find.textContaining('wd_ABC123'), findsOneWidget);
    expect(find.textContaining('Retrait échoué'), findsOneWidget); // 09/12 (lot F)
    expect(find.textContaining('Compte bancaire manquant'), findsOneWidget);
    expect(tester.takeException(), isNull);
    await home640Shot(tester, k, 'm0812_earnings_bottom_light');
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(seconds: 7));
  });
  });
}
