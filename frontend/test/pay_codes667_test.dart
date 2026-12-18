// 667 (BOB, 17/12) — LES NOUVEAUX CODES DU SERVEUR, un test par code :
// jamais deux débits, jamais « payé » sans paiement, double appui sans erreur
// rouge. Et : changement de dates, avis, net du serveur, prix de la
// vérification d'identité, code au retour.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/airwallex_payment_controller.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/services/airwallex_payment_service.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/utils/dates_notice667.dart';
import 'package:hopetsit/utils/kyc_price667.dart';
import 'package:hopetsit/utils/pay_state667.dart';
import 'package:hopetsit/utils/server_error_message.dart';
import 'package:hopetsit/views/booking/handover/handover_action_sheet.dart';
import 'package:hopetsit/views/payment/payment_result_screen.dart';
import 'package:hopetsit/views/payment/widgets/payment_ui_kit.dart' show PayResultBadge;
import 'package:hopetsit/views/pet_sitter/payment/provider_payout_history_screen.dart' show payoutTotal667;
import 'package:hopetsit/views/reviews/widgets/verified_review667.dart';

import 'lotd_harness.dart';
import 'meet667_bench.dart';

BookingModel booking({double? net, String currency = 'EUR', String id = 'bk1'}) => BookingModel.fromJson(<String, dynamic>{
      'id': id, 'status': 'agreed', 'paymentStatus': 'pending', 'serviceType': 'pet_sitting',
      'otherParty': <String, dynamic>{'id': 's-1', 'name': 'Léa Bernard', 'providerType': 'sitter'},
      'pricing': <String, dynamic>{'totalPrice': 134.4, if (net != null) 'netAmount': net, 'currency': currency},
      'createdAt': '2026-12-01T10:00:00Z', 'updatedAt': '2026-12-01T10:00:00Z',
    });

ApiException ex(String code, int status, [Map<String, dynamic> more = const <String, dynamic>{}]) =>
    ApiException('Server text.', statusCode: status, details: <String, dynamic>{'code': code, 'error': 'Server text.', ...more});

void main() {
  setUpAll(bSetUpAll);
  setUp(() {
    funnelSink654 = (_, __) {};
    busyWait667 = Duration.zero;
  });
  tearDown(() async {
    funnelSink654 = null;
    busyWait667 = const Duration(milliseconds: 2500);
    await bTearDown();
  });

  group('paiement d\'une réservation', () {
    late List<PayOutcome654> results;
    late List<String> gateways;

    Future<AirwallexPaymentController> pay(WidgetTester t, Map<String, dynamic> refusal, {bool confirmed = true, String status = 'SUCCEEDED'}) async {
      results = <PayOutcome654>[];
      gateways = <String>[];
      await t.runAsync(() => bSetUp('owner'));
      lotdResponder = (req) {
        final String p = req.url.path;
        if (p.endsWith('/create-payment-intent')) return refusal;
        if (p.contains('/confirm-payment/')) {
          return confirmed ? <String, dynamic>{'success': true} : <String, dynamic>{'__status': 409, 'error': 'not yet'};
        }
        if (p.endsWith('/payment-status')) {
          return <String, dynamic>{'paymentStatus': 'pending', 'paymentIntentId': 'int_old', 'intentStatus': status, 'settling': true};
        }
        return bEmpty;
      };
      await bPump(t, const Scaffold(body: SizedBox.shrink()), kClair, frames: 1);
      final AirwallexPaymentController c = AirwallexPaymentController(booking: booking(), totalAmount: 134.4, currency: 'EUR');
      c.settleDelays654 = const <Duration>[Duration.zero];
      c.gateway654 = ({required String intentId, required String clientSecret, required double amount, required String currency, required String countryCode, String? customerId, String? directUrl}) async {
        gateways.add(intentId);
        return const AirwallexPaymentResult(AirwallexPaymentOutcome.success);
      };
      c.resultOpener654 = (PayOutcome654 o, String? tx) => results.add(o);
      await t.runAsync(() => c.initiateAndConfirmPayment());
      await bSettle(t, frames: 2);
      return c;
    }

    testWidgets('PAYMENT_ALREADY_SUCCEEDED : on confirme l\'ancien paiement, écran « payé », aucune page de carte', (t) async {
      await pay(t, <String, dynamic>{'__status': 400, 'code': 'PAYMENT_ALREADY_SUCCEEDED', 'error': 'x', 'paymentIntentId': 'int_old'});
      expect(results, <PayOutcome654>[PayOutcome654.paid]);
      expect(gateways, isEmpty);
      expect(lotdRequests.where((r) => r.path.endsWith('/confirm-payment/int_old')).length, 1);
    });
    for (final String code in <String>['PAYMENT_PROCESSING', 'PAYMENT_IN_PROGRESS']) {
      testWidgets('$code : écran d\'attente, jamais un nouveau débit', (t) async {
        final c = await pay(t, <String, dynamic>{'__status': 409, 'code': code, 'error': 'x', 'paymentIntentId': 'int_old'});
        expect(results, <PayOutcome654>[PayOutcome654.pending]);
        expect(gateways, isEmpty);
        expect(c.gatewaySucceeded654, isTrue, reason: 'l\'ancien paiement n\'est pas annulé au retour');
        expect(c.isProcessing.value, isFalse);
      });
    }
    testWidgets('PAYMENT_STATUS_UNKNOWN (503) : message calme, on peut réessayer, aucun écran « payé »', (t) async {
      final c = await pay(t, <String, dynamic>{'__status': 503, 'code': 'PAYMENT_STATUS_UNKNOWN', 'error': 'x', 'paymentIntentId': 'int_old'});
      expect(results, isEmpty);
      expect(gateways, isEmpty);
      expect(c.isProcessing.value, isFalse);
      expect(find.text('On vérifie ton paiement'), findsOneWidget);
      await t.pump(const Duration(seconds: 8));
    });
    testWidgets('ACTION_BUSY au paiement : information, pas d\'erreur', (t) async {
      final c = await pay(t, <String, dynamic>{'__status': 409, 'code': 'ACTION_BUSY', 'error': 'x'});
      expect(results, isEmpty);
      expect(gateways, isEmpty);
      expect(c.isProcessing.value, isFalse);
      expect(find.text('Un instant'), findsOneWidget);
      await t.pump(const Duration(seconds: 8));
    });

    testWidgets('écran d\'attente : relit l\'état tout seul, dit « on vérifie », jamais « Paiement reçu »', (t) async {
      await t.runAsync(() => bSetUp('owner'));
      int reads = 0;
      await bPump(
        t,
        PaymentResultScreen(isSuccess: false, pending654: true, checking667: true, onRecheck654: () async => ++reads >= 3, message: 'x'),
        kClair,
        frames: 2,
      );
      expect(find.text('On vérifie ton paiement'), findsOneWidget);
      expect(find.text('En vérification'), findsOneWidget);
      expect(find.textContaining('Paiement reçu'), findsNothing);
      expect(find.byKey(const Key('pay667_waiting')), findsOneWidget);
      expect(find.byType(PayResultBadge), findsNothing, reason: 'la coche verte voudrait dire « payé »');
      await t.pump(const Duration(seconds: 4));
      await t.pump(const Duration(seconds: 4));
      await t.pump(const Duration(seconds: 4));
      await t.pump();
      expect(reads, 3);
      await t.pump(const Duration(seconds: 20));
      expect(reads, 3, reason: 'état trouvé : la relecture s\'arrête');
    });
  });

  group('ACTION_BUSY : double appui', () {
    test('on attend puis on rejoue : même résultat ; autre refus remonté tout de suite', () async {
      int n = 0;
      expect(await waitWhileBusy667<String>(() async => ++n < 3 ? throw ex('ACTION_BUSY', 409) : 'ok'), 'ok');
      expect(n, 3);
      n = 0;
      await expectLater(waitWhileBusy667<String>(() async {
        n++;
        throw ex('NOT_PAID', 409);
      }), throwsA(isA<ApiException>()));
      expect(n, 1);
      n = 0;
      await expectLater(waitWhileBusy667<String>(() async {
        n++;
        throw ex('ACTION_BUSY', 409);
      }), throwsA(isA<ApiException>()));
      expect(n, 3, reason: 'jamais une boucle sans fin');
    });
    testWidgets('« Choisir » : deux appuis = une seule réservation rendue', (t) async {
      await t.runAsync(() => bSetUp('owner'));
      int n = 0;
      lotdResponder = (req) => req.url.path.endsWith('/respond')
          ? (++n == 1 ? <String, dynamic>{'__status': 409, 'code': 'ACTION_BUSY', 'error': 'x'} : <String, dynamic>{'booking': <String, dynamic>{'id': 'b1'}})
          : bEmpty;
      final Map<String, dynamic> r = (await t.runAsync(() => OwnerRepository(Get.find<ApiClient>()).respondToApplication(applicationId: 'a1', action: 'accept')))!;
      expect((r['booking'] as Map)['id'], 'b1');
      expect(n, 2);
    });
  });

  group('messages', () {
    test('chaque code a sa phrase dans l\'app, jamais l\'anglais brut', () {
      const Map<String, String> keys = <String, String>{
        'PAYMENT_PROCESSING': 'pay667_check_body', 'PAYMENT_IN_PROGRESS': 'pay667_in_progress', 'PAYMENT_STATUS_UNKNOWN': 'pay667_unknown',
        'PAYMENT_ALREADY_SUCCEEDED': 'pay667_already', 'ACTION_BUSY': 'pay667_busy', 'REVIEW_TOO_EARLY': 'rev667_early',
      };
      keys.forEach((String code, String key) => expect(errorKeyFor(ex(code, 409)), key));
      expect(choiceErrorKey654(ex('ACTION_BUSY', 409)), 'pay667_busy');
      expect(choiceErrorKey654(ex('PAYMENT_PROCESSING', 409)), 'pay667_in_progress');
    });
    test('CURRENCY_MISMATCH : la phrase du serveur, déjà dans la langue de la personne', () {
      expect(localizedServerText667(ex('CURRENCY_MISMATCH', 409, <String, dynamic>{'error': 'Léa est payée en euros.'})), 'Léa est payée en euros.');
      expect(localizedServerText667(ex('ACTION_BUSY', 409)), isNull);
      expect(choiceErrorKey654(ex('CURRENCY_MISMATCH', 409)), isNull);
    });
    test('changement de dates : prix négocié tombé, candidat choisi recalculé ou sans tarif', () async {
      await bSetUp('owner');
      lotdApp(const SizedBox.shrink()); // traductions chargées
      String f(Map<String, dynamic>? r) => datesNoticeText667(r, currencyOf: (_) => 'EUR').replaceAll(' ', ' ').replaceAll(' ', ' ');
      expect(f(null), '');
      expect(f(<String, dynamic>{'post': <String, dynamic>{}}), '');
      expect(f(<String, dynamic>{'negotiationsCancelled667': 1}), 'Le prix négocié ne compte plus : il valait pour les anciennes dates.');
      expect(
        f(<String, dynamic>{'chosenRepriced667': <String, dynamic>{'applicationId': 'a', 'before': 120, 'after': 144, 'released': false, 'updated': true}}),
        'Nouveau prix du candidat choisi : 144,00 € (avant : 120,00 €).',
      );
      expect(f(<String, dynamic>{'chosenRepriced667': <String, dynamic>{'applicationId': 'a', 'before': 120, 'after': null, 'released': true, 'updated': true}}), contains('choisis à nouveau'));
      expect(f(<String, dynamic>{'chosenRepriced667': <String, dynamic>{'applicationId': 'a', 'before': 120, 'after': 120, 'released': false, 'updated': true}}), '');
      expect(datesNoticeText667(<String, dynamic>{'chosenRepriced667': <String, dynamic>{'before': 1, 'after': 2}}), '', reason: 'devise inconnue : aucun montant');
    });
  });

  testWidgets('avis : « Avis vérifié » seulement si le serveur le dit', (t) async {
    await t.runAsync(() => bSetUp('owner'));
    await bPump(
      t,
      const Scaffold(
        body: Column(children: <Widget>[
          VerifiedReview667(<String, dynamic>{'verifiedBooking': true}),
          VerifiedReview667(<String, dynamic>{'verifiedBooking': false, 'bookingId': 'x'}),
          VerifiedReview667(null),
        ]),
      ),
      kClair,
      frames: 1,
    );
    expect(find.text('Avis vérifié · réservation payée sur HoPetSit'), findsOneWidget);
  });

  test('gains : le net du serveur ou rien, jamais « total × 0,8 »', () {
    expect(payoutTotal667(<BookingModel>[booking(net: 112), booking(net: 20, id: 'b')]), 132);
    expect(payoutTotal667(<BookingModel>[booking(net: 112), booking(net: 20, currency: 'USD', id: 'b')]), isNull, reason: 'deux devises');
    expect(payoutTotal667(const <BookingModel>[]), 0);
  });

  test('vérification d\'identité : montant et devise du serveur, sinon aucun montant', () {
    Get.locale = const Locale('fr', 'FR');
    expect(KycPrice667.of(<String, dynamic>{'price': 3.2, 'currency': 'USD'})!.amount, 3.2);
    expect(KycPrice667.of(<String, dynamic>{'amount': 4800, 'currency': 'KRW'})!.currency, 'KRW');
    expect(KycPrice667.of(<String, dynamic>{'price': 3}), isNull, reason: 'devise absente');
    expect(KycPrice667.of(<String, dynamic>{'currency': 'EUR'}), isNull);
    expect(KycPrice667.of(<String, dynamic>{'price': 0, 'currency': 'EUR'}), isNull);
    expect(KycPrice667.of(<String, dynamic>{'price': 3, 'currency': 'EUR', 'free': true}), isNull);
    expect(KycPrice667.of(null), isNull);
    expect(KycPrice667.withPrice('Vérification rapide', null), 'Vérification rapide');
    expect(payAmountLabel667('', 0), '');
  });

  group('code au retour (facultatif)', () {
    Future<List<HandoverActionResult>> open(WidgetTester t, {ApiException? fail}) async {
      final List<HandoverActionResult> sent = <HandoverActionResult>[];
      await t.runAsync(() => bSetUp('walker'));
      await bPump(t, const Scaffold(body: SizedBox.shrink()), kClair, frames: 1);
      HandoverActionSheet.show(
        isPickup: false,
        accent: const Color(0xFF16A34A),
        petName: 'Rex',
        callName: 'Camille',
        onSubmit: (HandoverActionResult p) async {
          sent.add(p);
          if (fail != null) throw fail;
        },
      );
      await bSettle(t, frames: 4);
      return sent;
    }

    const Key field = ValueKey<String>('handover667_code');
    const Key ok = ValueKey<String>('st0912_handover_submit');
    testWidgets('jamais prérempli ; sans code : accepté comme avant', (t) async {
      final sent = await open(t);
      expect(t.widget<TextField>(find.byKey(field)).controller!.text, '');
      expect(find.text('Code du propriétaire (facultatif)'), findsOneWidget);
      await t.tap(find.byKey(ok));
      await bSettle(t, frames: 4);
      expect(sent.single.code, isNull);
    });
    testWidgets('code juste : envoyé ; code incomplet : bouton éteint', (t) async {
      final sent = await open(t);
      await t.enterText(find.byKey(field), '52');
      await t.pump();
      await t.tap(find.byKey(ok), warnIfMissed: false);
      await t.pump();
      expect(sent, isEmpty);
      await t.enterText(find.byKey(field), '0528');
      await t.pump();
      await t.tap(find.byKey(ok));
      await bSettle(t, frames: 4);
      expect(sent.single.code, '0528', reason: 'zéro initial gardé');
    });
    testWidgets('HANDOVER_CODE_INVALID : essais restants, la feuille reste', (t) async {
      await open(t, fail: ex('HANDOVER_CODE_INVALID', 422, <String, dynamic>{'attemptsLeft': 3}));
      await t.enterText(find.byKey(field), '1111');
      await t.pump();
      await t.tap(find.byKey(ok));
      await bSettle(t, frames: 4);
      expect(find.byKey(field), findsOneWidget);
      expect(find.textContaining('3'), findsWidgets);
    });
    testWidgets('HANDOVER_CODE_LOCKED : pause dite', (t) async {
      await open(t, fail: ex('HANDOVER_CODE_LOCKED', 429));
      await t.enterText(find.byKey(field), '1111');
      await t.pump();
      await t.tap(find.byKey(ok));
      await bSettle(t, frames: 4);
      expect(find.textContaining('15'), findsWidgets);
    });
    test('jamais dans le journal', () {
      expect(ApiClient.hideHandoverCode667('{"handoverCode":"5228","a":1}'), '{"handoverCode":"***","a":1}');
    });
  });
}
