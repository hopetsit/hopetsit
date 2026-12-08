// Captures de contrôle 654 (PAM, 04/12/2026) — rendu de test, 375 px :
// (1) paiement : « Un dernier petit pas » (e-mail à confirmer),
// (2) « Paiement reçu, on finalise », (3) rappel notifications du propriétaire.
// HOME640_SHOTS=<dossier> flutter test test/shot654_pay_test.dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/controllers/airwallex_payment_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/views/payment/airwallex_payment_screen.dart';
import 'package:hopetsit/views/payment/payment_result_screen.dart';
import 'package:hopetsit/widgets/notif_nudge654.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'home640_harness.dart';
import 'lotd_harness.dart';

BookingModel _booking() => BookingModel.fromJson(<String, dynamic>{
      'id': '6a1f0c2b9d8e7f6a5b4c3d2e',
      'date': '2026-12-16T00:00:00.000Z',
      'serviceDay': '2026-12-16',
      'dayOnly': true,
      'serviceType': 'dog_walking',
      'sitter': {'id': 's1', 'name': 'Imane Benali', 'currency': 'EUR'},
    });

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

  for (final b in Brightness.values) {
    testWidgets('654 e-mail ${b.name}', (tester) async {
      lotdResponder = (req) => req.url.path.endsWith('/create-payment-intent')
          ? {'__status': 403, 'error': 'Please verify your email to continue.', 'code': 'EMAIL_NOT_VERIFIED'}
          : <String, dynamic>{};
      lotdPhone(tester, width: 375, height: 812);
      final k = GlobalKey();
      await tester.pumpWidget(home640Boundary(
          k,
          lotdApp(
              AirwallexPaymentScreen(
                  booking: _booking(), totalAmount: 86.4, currency: 'EUR', providerType: 'walker'),
              brightness: b)));
      // Le contrôleur de l'écran : l'écran du code est remplacé par « retour
      // sans code » pour photographier l'écran de paiement qui reste.
      final c = Get.find<AirwallexPaymentController>(tag: 'airwallex_payment_6a1f0c2b9d8e7f6a5b4c3d2e');
      c.emailVerifier654 = (_) async => null;
      for (int i = 0; i < 4; i++) {
        await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 60)));
        await lotdSettle(tester, frames: 2);
      }
      // 08/12 (lot B) : le paiement part au tap sur « Payer [total] ».
      await tester.tap(find.byKey(const Key('m0812_pay_button')));
      for (int i = 0; i < 10; i++) {
        await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 60)));
        await lotdSettle(tester, frames: 2);
      }
      await tester.pump(const Duration(seconds: 6)); // bandeau refermé
      await home640Precache(tester);
      expect(find.byKey(const Key('pay654_email_card')), findsOneWidget);
      expect(tester.takeException(), isNull);
      await home640Shot(tester, k, 'pay654_email_${b.name}');
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pump(const Duration(seconds: 7));
    });

    testWidgets('654 on finalise ${b.name}', (tester) async {
      lotdPhone(tester, width: 375, height: 812);
      final k = GlobalKey();
      await tester.pumpWidget(home640Boundary(
          k,
          lotdApp(
              PaymentResultScreen(
                isSuccess: false,
                pending654: true,
                onRecheck654: () async => false,
                transactionId: 'int_test',
                amount: 86.4,
                currency: 'EUR',
                booking: _booking(),
              ),
              brightness: b)));
      await lotdSettle(tester, frames: 10);
      await home640Precache(tester);
      expect(find.byKey(const Key('pay654_result_pending')), findsOneWidget);
      expect(tester.takeException(), isNull);
      await home640Shot(tester, k, 'pay654_finalise_${b.name}');
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pump(const Duration(seconds: 7));
    });

    testWidgets('654 rappel notifications ${b.name}', (tester) async {
      lotdPhone(tester, width: 375, height: 260);
      final k = GlobalKey();
      await tester.pumpWidget(home640Boundary(
          k,
          lotdApp(
              Scaffold(
                body: Padding(
                  padding: const EdgeInsets.all(20),
                  child: Column(children: [
                    NotifNudge654(surface: 'accueil', statusOverride: () async => true),
                  ]),
                ),
              ),
              brightness: b)));
      await lotdSettle(tester, frames: 6);
      await home640Precache(tester);
      expect(find.byKey(const ValueKey<String>('notif_nudge_654')), findsOneWidget);
      expect(tester.takeException(), isNull);
      await home640Shot(tester, k, 'notif654_rappel_${b.name}');
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pump(const Duration(seconds: 7));
    });
  }
}
