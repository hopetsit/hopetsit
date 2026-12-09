// 09/12 (lot F, cahier « Opetit » §3) — le débit = le total affiché et accepté.
//
// Rejoue SANS réseau ni prestataire (page de paiement simulée par `gateway654`)
// ce que l'app envoie à la page de paiement Airwallex :
//   · essai du 09/12 : 5,00 € nets + 1,00 € de frais = 6,00 € affichés, le
//     serveur crée l'intention à 600 centimes → page ouverte UNE fois à 6,00 €,
//     sans question ;
//   · ancien incident « 5 € saisis, 18 € payés » : l'intention revient à
//     1 800 centimes alors que 5 € étaient affichés → la personne voit le
//     nouveau total AVANT tout débit ; refus = page jamais ouverte, accord =
//     page ouverte au nouveau total (18,00 €), jamais à un autre montant.
// Côté serveur, la preuve « montant envoyé au prestataire = total de la
// réservation » est dans backend/tests/debit0912.test.js.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:hopetsit/controllers/airwallex_payment_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/services/airwallex_payment_service.dart';
import 'package:hopetsit/views/payment/money0812.dart';
import 'package:hopetsit/views/payment/payment_result_screen.dart';

import 'lotd_harness.dart';

const String _bookingId = '6a1f0c2b9d8e7f6a5b4c3d99';

BookingModel _booking() => BookingModel.fromJson(<String, dynamic>{
      'id': _bookingId,
      'date': '2026-12-16T00:00:00.000Z',
      'serviceDay': '2026-12-16',
      'dayOnly': true,
    });

void main() {
  setUpAll(() async {
    await initializeDateFormatting('fr');
    Get.testMode = true;
    Get.locale = const Locale('fr', 'FR');
    Get.fallbackLocale = const Locale('en', 'US');
  });

  late List<Map<String, Object?>> gateways;
  late List<IntentTotalChange0812> asked;

  setUp(() async {
    await lotdSetUp(role: 'owner');
    gateways = <Map<String, Object?>>[];
    asked = <IntentTotalChange0812>[];
  });
  tearDown(() async {
    await Get.deleteAll(force: true);
    Get.reset();
  });

  AirwallexPaymentController make({required double shown, bool accept = false}) {
    final c = AirwallexPaymentController(booking: _booking(), totalAmount: shown, currency: 'EUR');
    // Ce que l'écran pose au tap sur « Payer X » : le total affiché et accepté.
    c.agreedTotal0812 = shown;
    c.onTotalChanged0812 = (IntentTotalChange0812 ch) async {
      asked.add(ch);
      return accept;
    };
    c.gateway654 = ({
      required String intentId,
      required String clientSecret,
      required double amount,
      required String currency,
      required String countryCode,
      String? customerId,
      String? directUrl,
    }) async {
      gateways.add(<String, Object?>{'intent': intentId, 'amount': amount, 'currency': currency});
      return const AirwallexPaymentResult(AirwallexPaymentOutcome.success);
    };
    c.resultOpener654 = (PayOutcome654 o, String? tx) {};
    c.settleDelays654 = const <Duration>[Duration.zero, Duration.zero, Duration.zero];
    return c;
  }

  void intentAt(int cents) {
    lotdResponder = (req) => req.url.path.endsWith('/create-payment-intent')
        ? <String, dynamic>{
            'clientSecret': 'sec_test',
            'paymentIntentId': 'int_0912',
            'customerId': 'cus_test',
            'amount': cents,
            'currency': 'EUR',
          }
        : <String, dynamic>{};
  }

  testWidgets('09/12 : 6,00 € affichés, intention à 600 centimes → page ouverte une fois à 6,00 €, sans question',
      (tester) async {
    await tester.runAsync(() async {
      intentAt(600);
      final c = make(shown: 6.00);
      await c.initiateAndConfirmPayment();
      expect(asked, isEmpty);
      expect(gateways, hasLength(1));
      expect(gateways.single['amount'], 6.00);
      expect(gateways.single['currency'], 'EUR');
    });
  });

  testWidgets('« 5 € saisis, 18 € payés » : 1 800 centimes ≠ 5 € affichés → question AVANT débit ; refus = rien',
      (tester) async {
    await tester.runAsync(() async {
      intentAt(1800);
      final c = make(shown: 5.00, accept: false);
      await c.initiateAndConfirmPayment();
      expect(asked, hasLength(1));
      expect(asked.single.previous, 5.00);
      expect(asked.single.next, 18.00);
      expect(gateways, isEmpty, reason: 'aucune page de paiement sans accord du nouveau total');
      expect(c.isProcessing.value, isFalse);
    });
  });

  testWidgets('nouveau total accepté → page ouverte au total accepté (18,00 €), jamais à 5 €', (tester) async {
    await tester.runAsync(() async {
      intentAt(1800);
      final c = make(shown: 5.00, accept: true);
      await c.initiateAndConfirmPayment();
      expect(asked, hasLength(1));
      expect(gateways, hasLength(1));
      expect(gateways.single['amount'], 18.00);
      expect(c.chargeTotal0812, 18.00);
    });
  });

  test('détection au centime : 6,00 vs 600 = pareil ; 6,00 vs 599 ou autre devise = à redemander', () {
    expect(IntentTotalChange0812.detect({'amount': 600, 'currency': 'EUR'}, shownTotal: 6, shownCurrency: 'EUR'), isNull);
    expect(IntentTotalChange0812.detect({'amount': 599, 'currency': 'EUR'}, shownTotal: 6, shownCurrency: 'EUR'), isNotNull);
    expect(IntentTotalChange0812.detect({'amount': 600, 'currency': 'USD'}, shownTotal: 6, shownCurrency: 'EUR'), isNotNull);
  });
}
