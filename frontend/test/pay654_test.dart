// 654 (PAM, 04/12/2026 — analyse des paiements et des notifications du 04/12,
// accord de Daniel « Tout, avec l'app »). Ce fichier REJOUE, sans réseau :
//   A2 · e-mail non confirmé au paiement : l'écran du code est attendu, le
//        paiement repart tout seul, sinon on reste sur l'écran de paiement ;
//   A5 · confirmation en échec après un paiement accepté : jamais « échec » ;
//   A6 · pays de la page de paiement déduit de la devise ;
//   4/5 · choix d'un candidat : paiement ouvert depuis la réponse du serveur
//        (gardien en euros, promeneur en dollars), refus sans phrase anglaise ;
//   6 · événements de mesure du parcours ;
//   7 · rappel « Active les notifications » du propriétaire, jeton renvoyé.
import 'dart:io';

import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:hopetsit/controllers/airwallex_payment_controller.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/controllers/otp_verification_controller.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/localization/v565/pay654_i18n.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/services/airwallex_payment_service.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/services/push_notification_service.dart';
import 'package:hopetsit/views/auth/otp_verification_screen.dart';
import 'package:hopetsit/views/payment/airwallex_payment_screen.dart';
import 'package:hopetsit/views/payment/payment_result_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/widgets/notif_nudge654.dart';

import 'lotd_harness.dart';

const String _bookingId = '6a1f0c2b9d8e7f6a5b4c3d2e';
const String _bookingUsd = '6a1f0c2b9d8e7f6a5b4c3d2f';

BookingModel _booking({String id = _bookingId}) => BookingModel.fromJson(<String, dynamic>{
      'id': id,
      'date': '2026-12-16T00:00:00.000Z',
      'serviceDay': '2026-12-16',
      'dayOnly': true,
    });

Map<String, dynamic> _app(String id, String name, {String currency = 'EUR', String? role}) =>
    <String, dynamic>{
      'id': id,
      'postId': 'p1',
      'status': 'pending',
      'createdAt': '2026-12-01T10:00:00Z',
      'description': 'Bonjour, je suis dispo.',
      if (role != null) 'providerRole': role,
      'sitter': {
        'id': 's-$id',
        'name': name,
        'currency': currency,
        'rating': 0,
        'reviewsCount': 0,
        'verified': true,
      },
      'pricing': {'totalPrice': 120, 'appliedRate': 20, 'unit': 'day', 'currency': currency},
    };

void main() {
  final List<String> events = <String>[];

  setUpAll(() async {
    await initializeDateFormatting('fr');
    await initializeDateFormatting('en');
    Get.testMode = true;
    Get.locale = const Locale('fr', 'FR');
    Get.fallbackLocale = const Locale('en', 'US');
  });

  setUp(() {
    events.clear();
    funnelSink654 = (String name, String path) => events.add(name);
  });
  tearDown(() => funnelSink654 = null);

  group('textes 654', () {
    test('9 langues, mêmes clés, jamais vides ; français exact', () {
      final fr = pay654I18n['fr']!;
      expect(pay654I18n.keys.toSet(), {'fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja'});
      for (final e in pay654I18n.entries) {
        expect(e.value.keys.toSet(), fr.keys.toSet(), reason: e.key);
        for (final t in e.value.entries) {
          expect(t.value.trim(), isNotEmpty, reason: '${e.key} ${t.key}');
        }
      }
      expect(fr['pay654_choice_error'], "Ça n'a pas marché. Réessaie dans un instant.");
      expect(fr['notif654_body'],
          "Active les notifications pour savoir tout de suite quand un gardien te répond.");
      expect(fr['pay654_pending_title'], 'Paiement reçu 🎉'); // texte du paquet 654 ; l'app affiche celui du paquet 657, sans émoji
      expect(fr['pay654_pending_body'], contains('On finalise ta réservation'));
      // Tutoiement : aucun « vous / votre » en français.
      for (final t in fr.values) {
        expect(RegExp(r'\b(vous|votre|vos)\b', caseSensitive: false).hasMatch(t), isFalse, reason: t);
      }
    });

    test('la phrase anglaise n\'est plus utilisée comme clé dans l\'app', () {
      final bad = <String>[];
      for (final f in Directory('lib').listSync(recursive: true).whereType<File>()) {
        if (!f.path.endsWith('.dart') || f.path.contains('/localization/')) continue;
        if (f.readAsStringSync().contains("'Please verify your email to continue.'.tr")) bad.add(f.path);
      }
      expect(bad, isEmpty);
    });
  });

  group('règles pures', () {
    test('A6 : pays d\'après la devise', () {
      expect(countryForCurrency654('USD'), 'US');
      expect(countryForCurrency654('usd'), 'US');
      expect(countryForCurrency654('GBP'), 'GB');
      expect(countryForCurrency654('CHF'), 'CH');
      expect(countryForCurrency654('KRW'), 'KR');
      expect(countryForCurrency654('JPY'), 'JP');
      expect(countryForCurrency654('EUR'), 'FR');
      expect(countryForCurrency654(''), 'FR');
      expect(countryForCurrency654(null), 'FR');
      expect(countryForCurrency654('PLN'), 'FR');
    });

    test('A5 : état réel de la réservation', () {
      expect(paidFromStatus654({'paymentStatus': 'paid'}), isTrue);
      expect(paidFromStatus654({'paymentStatus': 'pending', 'paymentIntentStatus': 'SUCCEEDED'}), isTrue);
      expect(paidFromStatus654({'paymentStatus': 'pending', 'paymentIntentStatus': 'REQUIRES_PAYMENT_METHOD'}),
          isFalse);
      expect(paidFromStatus654({'paymentStatus': 'pending'}), isFalse);
      expect(paidFromStatus654(const <String, dynamic>{}), isFalse);
    });

    test('mesure : noms et corps envoyés', () {
      expect(candErrorEvent654('RATE_PENDING'), 'app_cand_erreur_rate_pending');
      expect(candErrorEvent654('', statusCode: 500), 'app_cand_erreur_http_500');
      expect(candErrorEvent654(''), 'app_cand_erreur_inconnu');
      expect(funnelName654('App Cand VUS !'), 'app_cand_vus');
      expect(funnelName654(''), 'app_evenement');
      expect(funnelName654('a' * 80).length, 40);
      expect(funnelBody654(kEvPayOk654, kFunnelPathPayment654, 'fr'),
          {'t': 'cta_click', 'p': '/app/paiement', 'l': 'fr', 'lb': 'app_pay_ok'});
      expect(<String>{
        kEvCandSeen654, kEvCandProfile654, kEvCandChoose654, kEvCandChosen654,
        kEvPayOpen654, kEvPayOk654, kEvPayFail654, kEvPayClosed654,
      }, {
        'app_cand_vus', 'app_cand_profil', 'app_cand_choisir', 'app_cand_choix_ok',
        'app_pay_ouvert', 'app_pay_ok', 'app_pay_echec', 'app_pay_ferme',
      });
    });

    test('5 : message d\'un refus du choix — jamais l\'anglais du serveur', () {
      ApiException e(int s, String m, [Map<String, dynamic>? d]) => ApiException(m, statusCode: s, details: d);
      expect(choiceErrorKey654(e(409, 'x', {'code': 'PAY_LATER_DISABLED'})), 'pay654_later_disabled');
      expect(choiceErrorKey654(e(409, 'x', {'code': 'PAY_LATER_TOO_LATE'})), 'pay654_later_late');
      expect(choiceErrorKey654(e(409, 'x', {'code': 'PAY_LATER_ALREADY_USED'})), 'pay654_later_used');
      expect(choiceErrorKey654(e(409, 'Application already accepted.', {'error': 'Application already accepted.'})),
          'pay654_choice_gone');
      expect(choiceErrorKey654(e(500, 'Unable to update application. Please try again later.')),
          'pay654_choice_error');
      expect(choiceErrorKey654(e(403, 'You do not have permission to update this application.')),
          'pay654_choice_error');
      // Phrase déjà écrite par le serveur dans la langue du propriétaire.
      expect(
          choiceErrorKey654(e(409, 'Devise différente', {'code': 'CURRENCY_MISMATCH', 'error': 'Devise différente'})),
          isNull);
      expect(choiceErrorKey654(e(409, 'Request failed', {'code': 'PRICE_TO_CONFIRM'})), 'pay654_choice_error');
    });

    test('4 : réservation lue dans la réponse du choix', () {
      expect(bookingIdFromRespond654({'booking': {'id': _bookingId}}), _bookingId);
      expect(bookingIdFromRespond654({'booking': {'_id': _bookingId}}), _bookingId);
      expect(bookingIdFromRespond654({'application': {'bookingId': _bookingId}}), _bookingId);
      expect(bookingIdFromRespond654({'application': {'bookingId': {'_id': _bookingId}}}), _bookingId);
      expect(bookingIdFromRespond654({'application': {'id': 'a1', 'status': 'accepted'}}), isNull);
      expect(bookingIdFromRespond654({'booking': {'id': 'abc'}}), isNull);
      expect(bookingIdFromRespond654(null), isNull);
    });

    test('7 : rappel propriétaire — qui, quand, une fois par 24 h', () {
      final now = DateTime(2026, 12, 4, 12);
      bool v({String role = 'owner', bool needs = true, bool open = true, int? last}) =>
          notifNudgeVisible654(
              role: role, needsPermission: needs, hasOpenRequest: open, lastShownMs: last, now: now);
      expect(v(), isTrue);
      expect(v(role: 'sitter'), isFalse);
      expect(v(role: 'walker'), isFalse);
      expect(v(needs: false), isFalse);
      expect(v(open: false), isFalse);
      expect(v(last: now.subtract(const Duration(hours: 23, minutes: 59)).millisecondsSinceEpoch), isFalse);
      expect(v(last: now.subtract(const Duration(hours: 24)).millisecondsSinceEpoch), isTrue);
    });

    test('7 : état de l\'autorisation joint au jeton', () {
      String l(AuthorizationStatus s, {bool android = false, bool asked = false}) =>
          PushNotificationService.permissionLabel654(s, isAndroid: android, askedBefore: asked);
      expect(l(AuthorizationStatus.authorized), 'authorized');
      expect(l(AuthorizationStatus.provisional), 'provisional');
      expect(l(AuthorizationStatus.notDetermined), 'undecided');
      expect(l(AuthorizationStatus.denied), 'denied');
      expect(l(AuthorizationStatus.denied, android: true, asked: false), 'undecided',
          reason: 'Android répond « denied » avant toute question');
      expect(l(AuthorizationStatus.denied, android: true, asked: true), 'denied');
      expect(PushNotificationService.permissionLabel654(null), '');
    });
  });

  group('paiement (contrôleur, faux serveur)', () {
    late List<Map<String, Object?>> gateways;
    late List<PayOutcome654> results;

    setUp(() async {
      await lotdSetUp(role: 'owner');
      Get.addTranslations(<String, Map<String, String>>{'fr_FR': pay654I18n['fr']!});
      gateways = <Map<String, Object?>>[];
      results = <PayOutcome654>[];
    });
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    AirwallexPaymentController make({
      String currency = 'EUR',
      AirwallexPaymentOutcome outcome = AirwallexPaymentOutcome.success,
      Future<Object?> Function(String email)? verifier,
    }) {
      final c = AirwallexPaymentController(booking: _booking(), totalAmount: 120, currency: currency);
      c.gateway654 = ({
        required String intentId,
        required String clientSecret,
        required double amount,
        required String currency,
        required String countryCode,
        String? customerId,
        String? directUrl,
      }) async {
        gateways.add(<String, Object?>{
          'intent': intentId, 'currency': currency, 'country': countryCode, 'customer': customerId,
        });
        return AirwallexPaymentResult(outcome);
      };
      c.resultOpener654 = (PayOutcome654 o, String? tx) => results.add(o);
      c.emailVerifier654 = verifier;
      c.settleDelays654 = const <Duration>[Duration.zero, Duration.zero, Duration.zero];
      return c;
    }

    int count(String suffix) => lotdRequests.where((r) => r.path.contains(suffix)).length;

    testWidgets('A2 : e-mail non confirmé → code validé → le paiement repart TOUT SEUL (dollars → US)',
        (tester) async {
      await tester.runAsync(() async {
        int creates = 0;
        final asked = <String>[];
        lotdResponder = (req) {
          if (req.url.path.endsWith('/create-payment-intent')) {
            creates++;
            if (creates == 1) {
              return {'__status': 403, 'error': 'Please verify your email to continue.', 'code': 'EMAIL_NOT_VERIFIED'};
            }
            return {'clientSecret': 'sec_test', 'paymentIntentId': 'int_test', 'customerId': 'cus_test'};
          }
          return <String, dynamic>{};
        };
        final c = make(currency: 'USD', verifier: (email) async {
          asked.add(email);
          return true;
        });
        await c.initiateAndConfirmPayment();
        expect(asked, ['camille@example.test'], reason: 'l\'écran du code est ouvert ET attendu, une fois');
        expect(creates, 2, reason: 'relance automatique après le code');
        expect(gateways, hasLength(1));
        expect(gateways.single['country'], 'US', reason: 'A6 : dollars → US, plus « FR » par défaut');
        expect(gateways.single['currency'], 'USD');
        expect(gateways.single['customer'], 'cus_test');
        expect(count('/confirm-payment/int_test'), 1);
        expect(results, [PayOutcome654.paid]);
        expect(c.emailNeeded.value, isFalse);
        expect(c.isProcessing.value, isFalse);
        expect(c.gatewaySucceeded654, isTrue);
        expect(events, contains('app_pay_ok'));
      });
    });

    testWidgets('A2 : retour sans code → on RESTE sur le paiement (bouton), rien n\'est ouvert', (tester) async {
      await tester.runAsync(() async {
        lotdResponder = (req) => req.url.path.endsWith('/create-payment-intent')
            ? {'__status': 403, 'error': 'Please verify your email to continue.', 'code': 'EMAIL_NOT_VERIFIED'}
            : <String, dynamic>{};
        final c = make(verifier: (email) async => null);
        await c.initiateAndConfirmPayment();
        expect(c.emailNeeded.value, isTrue);
        expect(c.isProcessing.value, isFalse);
        expect(count('/create-payment-intent'), 1);
        expect(gateways, isEmpty);
        expect(results, isEmpty);
        expect(c.gatewaySucceeded654, isFalse);
      });
    });

    testWidgets('A2 : « déjà validé » mais le serveur dit encore non → pas de boucle, on reste', (tester) async {
      await tester.runAsync(() async {
        int opened = 0;
        lotdResponder = (req) => req.url.path.endsWith('/create-payment-intent')
            ? {'__status': 403, 'error': 'Please verify your email to continue.', 'code': 'EMAIL_NOT_VERIFIED'}
            : <String, dynamic>{};
        final c = make(verifier: (email) async {
          opened++;
          return 'check';
        });
        await c.initiateAndConfirmPayment();
        expect(opened, 1, reason: 'l\'écran du code n\'est pas rouvert en boucle');
        expect(count('/create-payment-intent'), 2);
        expect(c.emailNeeded.value, isTrue);
        expect(gateways, isEmpty);
        expect(results, isEmpty);
      });
    });

    testWidgets('A5 : confirmation en panne puis réservation payée → SUCCÈS (jamais « échec »)', (tester) async {
      await tester.runAsync(() async {
        int reads = 0;
        lotdResponder = (req) {
          final p = req.url.path;
          if (p.endsWith('/create-payment-intent')) {
            return {'clientSecret': 'sec_test', 'paymentIntentId': 'int_test'};
          }
          if (p.contains('/confirm-payment/')) return {'__status': 500, 'error': 'Internal error'};
          if (p.endsWith('/payment-status')) {
            reads++;
            return {'paymentStatus': reads >= 2 ? 'paid' : 'pending', 'paymentIntentStatus': 'REQUIRES_CAPTURE'};
          }
          return <String, dynamic>{};
        };
        final c = make();
        await c.initiateAndConfirmPayment();
        expect(reads, 2, reason: 'état réel relu jusqu\'à « payée »');
        expect(results, [PayOutcome654.paid]);
        expect(events, isNot(contains('app_pay_echec')));
      });
    });

    testWidgets('A5 : confirmation en panne, état toujours inconnu → « on finalise », pas « échec »',
        (tester) async {
      await tester.runAsync(() async {
        lotdResponder = (req) {
          final p = req.url.path;
          if (p.endsWith('/create-payment-intent')) {
            return {'clientSecret': 'sec_test', 'paymentIntentId': 'int_test'};
          }
          if (p.contains('/confirm-payment/')) return {'__status': 503, 'error': 'Service unavailable'};
          if (p.endsWith('/payment-status')) return {'__status': 503, 'error': 'Service unavailable'};
          return <String, dynamic>{};
        };
        final c = make();
        await c.initiateAndConfirmPayment();
        expect(count('/payment-status'), 3, reason: '3 essais espacés');
        expect(count('/confirm-payment/'), 4, reason: '1 confirmation + 1 nouvelle tentative par essai');
        expect(results, [PayOutcome654.pending]);
        expect(results, isNot(contains(PayOutcome654.failed)));
        expect(c.gatewaySucceeded654, isTrue, reason: 'fermer l\'écran n\'annule pas un paiement accepté');
        expect(events, contains('app_pay_en_attente'));
        expect(events, isNot(contains('app_pay_echec')));
        // Le bouton « Voir si c'est prêt » : toujours pas → faux, puis payé → vrai.
        expect(await c.recheckPaid654(paymentIntentId: 'int_test'), isFalse);
        lotdResponder = (req) => req.url.path.endsWith('/payment-status')
            ? {'paymentStatus': 'paid'}
            : (req.url.path.contains('/confirm-payment/') ? {'__status': 500} : <String, dynamic>{});
        expect(await c.recheckPaid654(paymentIntentId: 'int_test'), isTrue);
        expect(results.last, PayOutcome654.paid);
      });
    });

    testWidgets('ZOE — confirmation refusée ET la banque dit « rien de payé » → ÉCHEC, jamais « Paiement reçu »',
        (tester) async {
      await tester.runAsync(() async {
        lotdResponder = (req) {
          final p = req.url.path;
          if (p.endsWith('/create-payment-intent')) {
            return {'clientSecret': 'sec_test', 'paymentIntentId': 'int_test'};
          }
          if (p.contains('/confirm-payment/')) return {'__status': 400, 'error': 'Payment not completed'};
          if (p.endsWith('/payment-status')) {
            return {'paymentStatus': 'pending', 'paymentIntentId': 'int_test', 'paymentIntentStatus': 'REQUIRES_PAYMENT_METHOD'};
          }
          return <String, dynamic>{};
        };
        final c = make();
        await c.initiateAndConfirmPayment();
        expect(count('/payment-status'), 3, reason: 'on a bien laissé sa chance au paiement (3 lectures)');
        expect(results, [PayOutcome654.failed]);
        expect(results, isNot(contains(PayOutcome654.pending)));
        expect(c.gatewaySucceeded654, isFalse);
        expect(c.resultShown654, isTrue, reason: 'l\'écran de paiement ne referme pas le résultat');
        expect(events, contains('app_pay_echec'));
      });
    });

    test('ZOE — lecture à trois issues : « non payé » seulement si la banque le dit pour CETTE intention', () {
      expect(settleFromStatus654({'paymentStatus': 'paid'}), Settle654.paid);
      expect(settleFromStatus654({'paymentStatus': 'pending', 'paymentIntentStatus': 'SUCCEEDED'}), Settle654.paid);
      expect(settleFromStatus654({'paymentStatus': 'pending', 'paymentIntentId': 'a', 'paymentIntentStatus': 'CANCELLED'}, paymentIntentId: 'a'),
          Settle654.notPaid);
      expect(settleFromStatus654({'paymentStatus': 'pending', 'paymentIntentId': 'b', 'paymentIntentStatus': 'CANCELLED'}, paymentIntentId: 'a'),
          Settle654.unknown, reason: 'autre intention : on ne conclut rien');
      expect(settleFromStatus654({'paymentStatus': 'pending', 'paymentIntentStatus': null}, paymentIntentId: 'a'), Settle654.unknown,
          reason: 'intention détachée : on ne conclut rien');
      expect(settleFromStatus654({'paymentStatus': 'pending', 'paymentIntentId': 'a', 'paymentIntentStatus': 'REQUIRES_CAPTURE'}, paymentIntentId: 'a'),
          Settle654.unknown);
      expect(settleFromStatus654(const <String, dynamic>{}), Settle654.unknown);
    });

    testWidgets('carte refusée / page fermée : ni succès ni « on finalise »', (tester) async {
      await tester.runAsync(() async {
        lotdResponder = (req) => req.url.path.endsWith('/create-payment-intent')
            ? {'clientSecret': 'sec_test', 'paymentIntentId': 'int_test'}
            : <String, dynamic>{};
        final failed = make(outcome: AirwallexPaymentOutcome.failed);
        await failed.initiateAndConfirmPayment();
        expect(results, isEmpty);
        expect(failed.gatewaySucceeded654, isFalse);
        expect(events, contains('app_pay_echec'));
        expect(count('/confirm-payment/'), 0);
        events.clear();
        final cancelled = make(outcome: AirwallexPaymentOutcome.cancelled);
        await cancelled.initiateAndConfirmPayment();
        expect(results, isEmpty);
        expect(events, isNot(contains('app_pay_echec')));
        expect(gateways.every((g) => g['country'] == 'FR'), isTrue, reason: 'euros → FR');
      });
    });
  });

  group('écrans', () {
    setUp(() async {
      await lotdSetUp(role: 'owner');
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, (MethodCall c) async => null);
    });
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    testWidgets('A5 : écran « Paiement reçu, on finalise » — pas d\'« échec », bouton qui relit l\'état',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      int rechecks = 0;
      lotdPhone(tester, width: 375, height: 812);
      await tester.pumpWidget(lotdApp(PaymentResultScreen(
        isSuccess: false,
        pending654: true,
        onRecheck654: () async {
          rechecks++;
          return false;
        },
        transactionId: 'int_test',
        amount: 120,
        currency: 'EUR',
        booking: _booking(),
      )));
      await lotdSettle(tester, frames: 8);
      expect(find.byKey(const Key('pay654_result_pending')), findsOneWidget);
      expect(find.text('Paiement reçu'), findsOneWidget);
      expect(find.textContaining('On finalise ta réservation'), findsOneWidget);
      expect(find.text('Échec du paiement'), findsNothing);
      expect(find.text('Réessayer'), findsNothing, reason: 'jamais d\'invitation à repayer');
      expect(find.text("Voir si c'est prêt"), findsOneWidget);
      expect(find.text("Retour à l'accueil"), findsOneWidget);
      await tester.tap(find.byKey(const Key('pay654_recheck')));
      await lotdSettle(tester, frames: 6);
      expect(rechecks, 1);
      expect(tester.takeException(), isNull);
      await tester.pump(const Duration(seconds: 6)); // bandeau d'information refermé
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('A2 : écran du code ouvert par-dessus — code validé → il se referme en renvoyant vrai, un code est envoyé à l\'ouverture',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      lotdResponder = (req) {
        if (req.url.path.endsWith('/auth/verify')) {
          return {'token': 'test-token-after', 'role': 'owner', 'user': {'id': 'u-test', 'email': 'camille@example.test'}};
        }
        return <String, dynamic>{};
      };
      Object? answer = 'pas encore';
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(Scaffold(
        body: Center(
          child: TextButton(
            key: const Key('open_code'),
            onPressed: () async {
              answer = await Get.to<Object>(() => const OtpVerificationScreen(
                    email: 'camille@example.test',
                    verificationType: VerificationType.signup,
                    userType: 'pet_owner',
                    returnOnVerified: true,
                    sendCodeOnOpen: true,
                  ));
            },
            child: const Text('payer'),
          ),
        ),
      )));
      await lotdSettle(tester);
      await tester.tap(find.byKey(const Key('open_code')));
      await lotdSettle(tester, frames: 8);
      expect(find.byType(OtpVerificationScreen), findsOneWidget);
      final resend = lotdRequests.where((r) => r.path.endsWith('/auth/resend-code')).toList();
      expect(resend, hasLength(1), reason: 'un code part dès l\'ouverture');
      expect(resend.single.query['email'], 'camille@example.test');
      final c = Get.find<OtpVerificationController>(tag: 'inline654_camille@example.test');
      expect(c.returnOnVerified, isTrue);
      // Les 6 chiffres saisis : la vérification part toute seule.
      c.pinController.text = '123456';
      await tester.pump();
      if (lotdRequests.where((r) => r.path.endsWith('/auth/verify')).isEmpty) {
        // ignore: discarded_futures
        c.handleVerificationWithNavigation();
      }
      for (int i = 0; i < 20 && answer != true; i++) {
        await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 100)));
        await lotdSettle(tester, frames: 2);
      }
      await lotdSettle(tester, frames: 8); // fin de la transition de retour
      expect(lotdRequests.where((r) => r.path.endsWith('/auth/verify')), hasLength(1));
      expect(answer, isTrue, reason: 'rend la main à l\'appelant : le paiement repart');
      expect(find.byType(OtpVerificationScreen), findsNothing);
      expect(find.byKey(const Key('open_code')), findsOneWidget, reason: 'l\'écran d\'origine est toujours là');
      // Une 2e validation concurrente ne referme pas un écran de plus.
      await c.handleVerificationWithNavigation();
      await lotdSettle(tester);
      expect(find.byKey(const Key('open_code')), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.pump(const Duration(seconds: 70)); // compte à rebours du renvoi
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('A2 REJOUÉ à l\'écran : e-mail non confirmé → l\'écran du code s\'ouvre et RESTE ; retour sans code → l\'écran de paiement est toujours là, avec son bouton',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      lotdResponder = (req) {
        if (req.url.path.endsWith('/create-payment-intent')) {
          return {'__status': 403, 'error': 'Please verify your email to continue.', 'code': 'EMAIL_NOT_VERIFIED'};
        }
        return <String, dynamic>{};
      };
      Future<void> settleReal(int rounds) async {
        for (int i = 0; i < rounds; i++) {
          await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 60)));
          await lotdSettle(tester, frames: 2);
        }
      }

      lotdPhone(tester, width: 375, height: 812);
      await tester.pumpWidget(lotdApp(Scaffold(
        body: Center(
          child: TextButton(
            key: const Key('go_pay'),
            onPressed: () => Get.to<void>(() => AirwallexPaymentScreen(
                  booking: _booking(), totalAmount: 120, currency: 'EUR', providerType: 'sitter')),
            child: const Text('payer'),
          ),
        ),
      )));
      await lotdSettle(tester);
      await tester.tap(find.byKey(const Key('go_pay')));
      await settleReal(10);
      // 08/12 (lot B) : plus de lancement automatique, le paiement part au tap
      // sur « Payer [total] » du récapitulatif.
      expect(lotdRequests.where((r) => r.path.endsWith('/create-payment-intent')), isEmpty);
      await tester.tap(find.byKey(const Key('m0812_pay_button')));
      await settleReal(10);
      // L'écran du code est ouvert PAR-DESSUS le paiement, et il y reste
      // (avant le correctif : il était refermé aussitôt par l'écran de paiement).
      expect(lotdRequests.where((r) => r.path.endsWith('/create-payment-intent')), hasLength(1));
      expect(find.byType(OtpVerificationScreen), findsOneWidget);
      await settleReal(6);
      expect(find.byType(OtpVerificationScreen), findsOneWidget, reason: 'toujours ouvert 1 s plus tard');
      expect(lotdRequests.where((r) => r.path.endsWith('/auth/resend-code')), hasLength(1));
      expect(events, contains('app_pay_ouvert'));

      // Retour sans saisir de code.
      Get.back<Object>();
      await settleReal(8);
      expect(find.byType(OtpVerificationScreen), findsNothing);
      expect(find.byType(AirwallexPaymentScreen), findsOneWidget, reason: 'le paiement n\'est pas refermé');
      expect(find.byKey(const Key('pay654_email_card')), findsOneWidget);
      expect(find.text('Un dernier petit pas'), findsOneWidget);
      expect(find.text('Confirmer mon e-mail'), findsOneWidget);
      expect(find.textContaining('Please verify'), findsNothing);
      expect(lotdRequests.where((r) => r.path.endsWith('/cancel-payment-intent')), isEmpty);
      expect(events, isNot(contains('app_pay_ferme')));

      // Le bouton rouvre l'écran du code (jamais de cul-de-sac).
      await tester.tap(find.byKey(const Key('pay654_email_cta')));
      await settleReal(10);
      expect(find.byType(OtpVerificationScreen), findsOneWidget);
      expect(lotdRequests.where((r) => r.path.endsWith('/create-payment-intent')), hasLength(2));
      Get.back<Object>();
      await settleReal(8);
      expect(find.byType(AirwallexPaymentScreen), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.pump(const Duration(seconds: 70)); // comptes à rebours et bandeaux
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pump(const Duration(seconds: 1));
      expect(events, contains('app_pay_ferme'), reason: 'écran quitté sans paiement : mesuré');
    });

    Future<void> openSheet(WidgetTester tester, List<Map<String, dynamic>> apps,
        {required Map<String, dynamic> respond}) async {
      lotdResponder = (req) {
        if (req.url.path.endsWith('/applications/my')) return <String, dynamic>{'applications': apps};
        if (req.url.path.endsWith('/respond')) return respond;
        if (req.url.path.contains('/posts/by-id/')) {
          return <String, dynamic>{
            'post': {
              'id': 'p1', '_id': 'p1', 'dateMode': 'exact', 'serviceTypes': ['dog_walking'],
              'location': {'city': 'Seattle', 'lat': 47.6062, 'lng': -122.3321},
              'owner': {'id': 'o1', 'name': 'Camille'},
              'createdAt': '2026-12-01T10:00:00Z', 'updatedAt': '2026-12-01T10:00:00Z',
            },
          };
        }
        return <String, dynamic>{};
      };
      lotdPhone(tester, width: 375, height: 667);
      await tester.pumpWidget(lotdApp(Builder(builder: (ctx) {
        return Scaffold(
          body: Center(
            child: TextButton(
              key: const Key('open_sheet'),
              onPressed: () => PostCandidatesSheet.show(
                  context: ctx, postId: 'p1', highlightApplicationId: 'a1', source: 'push', chooseNow: true),
              child: const Text('ouvrir'),
            ),
          ),
        );
      })));
      await lotdSettle(tester);
      await tester.tap(find.byKey(const Key('open_sheet')));
      await lotdSettle(tester, frames: 14);
    }

    testWidgets('4 : PROMENEUR en DOLLARS — choix → le paiement de la réservation renvoyée s\'ouvre, sans écran mort',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      final opened = <String>[];
      final previous = openBookingPayment628;
      openBookingPayment628 = (String id) async => opened.add(id);
      addTearDown(() => openBookingPayment628 = previous);
      // 661 — « Payer » du récapitulatif : paiement direct de la réservation.
      final previous661 = openBookingPay661;
      openBookingPay661 = (String id, double total) async => opened.add(id);
      addTearDown(() => openBookingPay661 = previous661);
      // Le rechargement de la liste ne renvoie PAS encore la réservation :
      // c'est la réponse du choix qui ouvre le paiement.
      await openSheet(tester, [_app('a1', 'Jordan Lee', currency: 'USD', role: 'walker')], respond: {
        'application': {'id': 'a1', 'status': 'accepted'},
        'booking': {'id': _bookingUsd, 'paymentStatus': 'pending'},
        'payment': {'clientSecret': 'ignored', 'paymentIntentId': 'ignored'},
      });
      expect(events, contains('app_cand_vus'));
      expect(find.textContaining('Choisir Jordan et payer'), findsOneWidget);
      expect(find.textContaining(r'$'), findsWidgets, reason: 'prix en dollars');
      await tester.tap(find.byKey(const Key('cand627_fast_cta')));
      await lotdSettle(tester, frames: 8);
      // 661 — récapitulatif (montant en dollars), puis « Payer ».
      expect(find.byKey(const Key('pay661_recap')), findsOneWidget);
      expect(find.textContaining(r'$'), findsWidgets);
      await tester.tap(find.byKey(const Key('pay661_pay')));
      await lotdSettle(tester, frames: 12);
      expect(lotdRequests.where((r) => r.path.endsWith('/respond')), hasLength(1));
      expect(find.byKey(const Key('cand2610_sheet')), findsNothing);
      expect(opened, [_bookingUsd]);
      expect(events, containsAllInOrder(<String>['app_cand_vus', 'app_cand_choisir', 'app_cand_choix_ok']));
      expect(tester.takeException(), isNull);
      await tester.pump(const Duration(seconds: 6));
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('5 : refus inconnu (anglais) → « Ça n\'a pas marché. Réessaie dans un instant. », feuille ouverte',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      final opened = <String>[];
      final previous = openBookingPayment628;
      openBookingPayment628 = (String id) async => opened.add(id);
      addTearDown(() => openBookingPayment628 = previous);
      // 661 — « Payer » du récapitulatif : paiement direct de la réservation.
      final previous661 = openBookingPay661;
      openBookingPay661 = (String id, double total) async => opened.add(id);
      addTearDown(() => openBookingPay661 = previous661);
      await openSheet(tester, [_app('a1', 'Imane Benali')], respond: {
        '__status': 500, 'error': 'Unable to update application. Please try again later.',
      });
      await tester.tap(find.byKey(const Key('cand627_fast_cta')));
      await lotdSettle(tester, frames: 6);
      await tester.tap(find.byKey(const Key('pay661_pay')));
      await lotdSettle(tester, frames: 6);
      // 661 — le message s'affiche sur le récapitulatif ; retour = ses candidats.
      expect(find.text("Ça n'a pas marché. Réessaie dans un instant."), findsOneWidget);
      expect(find.textContaining('Unable to update'), findsNothing);
      await tester.tap(find.byKey(const Key('pay661_back_btn')));
      await lotdSettle(tester, frames: 6);
      expect(find.byKey(const Key('cand2610_sheet')), findsOneWidget, reason: 'il reste devant ses candidats');
      expect(find.byKey(const Key('cand627_fast_cta')), findsOneWidget, reason: 'le bouton est toujours là');
      expect(opened, isEmpty);
      expect(events, contains('app_cand_erreur_http_500'));
      expect(events, isNot(contains('app_cand_choix_ok')));
      expect(tester.takeException(), isNull);
      await tester.pump(const Duration(seconds: 6));
      await tester.pumpWidget(const SizedBox.shrink());
    });
  });

  group('7 · rappel « Active les notifications » (propriétaire)', () {
    setUp(() async {
      await lotdSetUp(role: 'owner');
    });
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    testWidgets('propriétaire + demande en cours + pas d\'autorisation : carte, bouton, une fois par jour',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      int asked = 0;
      int settings = 0;
      lotdPhone(tester, width: 375, height: 667);
      Widget nudge({Key? key, String role = 'owner', bool open = true}) => NotifNudge654(
            key: key,
            surface: 'accueil',
            role: role,
            hasOpenRequest: open,
            statusOverride: () async => true,
            requestOverride: () async {
              asked++;
              return false; // déjà refusé une fois → Réglages
            },
            settingsOverride: () async => settings++,
          );
      await tester.pumpWidget(lotdApp(Scaffold(body: Column(children: [nudge(key: const Key('n1'))]))));
      await lotdSettle(tester);
      expect(find.byKey(const ValueKey<String>('notif_nudge_654')), findsOneWidget);
      expect(find.text('Ne rate aucune réponse'), findsOneWidget);
      expect(find.text('Active les notifications pour savoir tout de suite quand un gardien te répond.'),
          findsOneWidget);
      expect(events, contains('app_notif_encart_accueil'));
      expect(GetStorage().read(kNotifNudgeShownKey654), isA<int>());
      await tester.tap(find.byKey(const ValueKey<String>('notif_nudge_654_on')));
      await lotdSettle(tester);
      expect(asked, 1);
      expect(settings, 1, reason: 'refusé auparavant : on ouvre les Réglages');
      expect(tester.takeException(), isNull, reason: 'aucun débordement à 375 px');

      // Une AUTRE surface le même jour : rien (au plus une fois par 24 h).
      await tester.pumpWidget(lotdApp(Scaffold(body: Column(children: [nudge(key: const Key('n2'))]))));
      await lotdSettle(tester);
      expect(find.byKey(const ValueKey<String>('notif_nudge_654')), findsNothing);

      // Le lendemain : de nouveau, puis « Plus tard » la referme.
      await GetStorage().write(kNotifNudgeShownKey654,
          DateTime.now().subtract(const Duration(hours: 25)).millisecondsSinceEpoch);
      await tester.pumpWidget(lotdApp(Scaffold(body: Column(children: [nudge(key: const Key('n3'))]))));
      await lotdSettle(tester);
      expect(find.byKey(const ValueKey<String>('notif_nudge_654')), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey<String>('notif_nudge_654_later')));
      await lotdSettle(tester);
      expect(find.byKey(const ValueKey<String>('notif_nudge_654')), findsNothing);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('gardien, promeneur, ou propriétaire sans demande : jamais',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(Scaffold(
        body: Column(children: [
          NotifNudge654(surface: 'accueil', role: 'sitter', statusOverride: () async => true),
          NotifNudge654(surface: 'accueil', role: 'walker', statusOverride: () async => true),
          NotifNudge654(surface: 'accueil', hasOpenRequest: false, statusOverride: () async => true),
          NotifNudge654(surface: 'accueil', statusOverride: () async => false),
        ]),
      )));
      await lotdSettle(tester);
      expect(find.byKey(const ValueKey<String>('notif_nudge_654')), findsNothing);
      expect(GetStorage().read(kNotifNudgeShownKey654), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('accordé à la fenêtre système : la carte disparaît', timeout: const Timeout(Duration(minutes: 2)),
        (tester) async {
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(Scaffold(
        body: Column(children: [
          NotifNudge654(
            surface: 'candidats',
            statusOverride: () async => true,
            requestOverride: () async => true,
            settingsOverride: () async => fail('pas de Réglages quand c\'est accordé'),
          ),
        ]),
      )));
      await lotdSettle(tester);
      expect(find.byKey(const ValueKey<String>('notif_nudge_654')), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey<String>('notif_nudge_654_on')));
      await lotdSettle(tester);
      expect(find.byKey(const ValueKey<String>('notif_nudge_654')), findsNothing);
      expect(events, containsAll(<String>['app_notif_encart_candidats', 'app_notif_activer', 'app_notif_accorde']));
      await tester.pumpWidget(const SizedBox.shrink());
    });
  });
}
