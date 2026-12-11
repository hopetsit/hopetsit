// 661 (10/12/2026 — décision de Daniel « Accord + paiement = UN seul geste »).
// Ce fichier REJOUE, sans réseau :
//   (a) « Choisir » → récapitulatif → retour : AUCUN accord envoyé ;
//   (b) « Payer » : UN seul accord (même en double appui), puis le paiement de
//       la réservation renvoyée s'ouvre directement (page carte, total validé) ;
//   (c) refus du serveur : message sur le récapitulatif, aucun paiement ;
//   (d) total changé entre-temps : nouvel accord demandé AVANT la page carte,
//       et jamais de second récapitulatif ni de second « Payer » ;
//   (e) 9 langues, 320 × 568, caractères ×1,5 : bouton « Payer » visible,
//       aucune clé brute.
//
// Capture (rendu de test, vraies polices) :
//   PAY661_SHOT=<dossier> flutter test test/pay661_test.dart
//   → payer_recap_apres.png
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/localization/v565/pay661_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/views/payment/airwallex_payment_screen.dart';
import 'package:hopetsit/views/payment/money0812.dart';
import 'package:hopetsit/views/payment/widgets/price_recap0812.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand661.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/pay661.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'cand655_harness.dart';
import 'home640_harness.dart';
import 'lotd_harness.dart';

const _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const String _booking = '6a1f0c2b9d8e7f6a5b4c3d2e';
/// 662 — largeur des captures (SHOT_W=360 pour le retour de Daniel).
double get _shotW => double.tryParse(Platform.environment['SHOT_W'] ?? '') ?? 375;
String get _shots => Platform.environment['PAY661_SHOT'] ?? '';

Map<String, dynamic> _app(String id, String name, {double total = 8, double? base = 6.67, double? fee = 1.33}) =>
    <String, dynamic>{
      'id': id,
      'postId': 'p1',
      'status': 'pending',
      'createdAt': '2026-12-01T10:00:00Z',
      'description': 'Bonjour, je connais bien le quartier.',
      'petName': 'Rex',
      'timeSlot': '10:00',
      'serviceType': 'dog_walking',
      'startDate': '2026-12-17T09:00:00.000Z',
      'providerRole': 'walker',
      'walker': <String, dynamic>{
        'id': 's-$id',
        'name': name,
        'currency': 'EUR',
        'rating': 0,
        'reviewsCount': 0,
        'location': {'lat': -35.02, 'lng': -30},
      },
      'pricing': <String, dynamic>{
        'totalPrice': total,
        if (base != null) 'basePrice': base,
        if (fee != null) 'commission': fee,
        'appliedRate': base ?? total,
        'unit': 'walk',
        'currency': 'EUR',
      },
    };

Future<void> _loadFonts() async {
  GoogleFonts.config.allowRuntimeFetching = false;
  await home640LoadIconFont();
  for (final fam in <String, List<String>>{
    'Inter': <String>['Regular', 'Medium', 'SemiBold', 'Bold', 'ExtraBold', 'Black'],
    'Poppins': <String>['Regular', 'Medium', 'SemiBold', 'Bold', 'ExtraBold'],
  }.entries) {
    const weights = <String, String>{
      'Regular': 'regular', 'Medium': '500', 'SemiBold': '600', 'Bold': '700', 'ExtraBold': '800', 'Black': '900',
    };
    for (final face in fam.value) {
      final f = File('assets/fonts/${fam.key}-$face.ttf');
      if (!f.existsSync()) continue;
      final bytes = f.readAsBytesSync();
      for (final name in <String>['${fam.key}_${weights[face]}', '${fam.key}_${weights[face]}italic', fam.key]) {
        await (FontLoader(name)..addFont(Future<ByteData>.value(ByteData.view(bytes.buffer)))).load();
      }
    }
  }
}

// Même méthode que `_shotOf` de test/cand661_test.dart.
Future<void> _shotOf(WidgetTester tester, Finder f, String name) async {
  if (_shots.isEmpty) return;
  final RenderRepaintBoundary b = tester.renderObject(f) as RenderRepaintBoundary;
  debugDisableShadows = false;
  b.markNeedsPaint();
  await tester.pump();
  try {
    await tester.runAsync(() async {
      final ui.Image img = await b.toImage(pixelRatio: 3);
      final data = await img.toByteData(format: ui.ImageByteFormat.png);
      Directory(_shots).createSync(recursive: true);
      File('$_shots/$name.png').writeAsBytesSync(data!.buffer.asUint8List());
    });
  } finally {
    debugDisableShadows = true;
    b.markNeedsPaint();
    await tester.pump();
  }
}

void main() {
  setUpAll(() async {
    Get.testMode = true;
    await initializeDateFormatting('fr');
    for (final l in _langs) {
      await initializeDateFormatting(l);
    }
    await _loadFonts();
  });

  group('textes 661', () {
    test('9 langues, mêmes clés, jamais vides, {name}/{amount} gardés, paquet branché', () {
      final fr = pay661I18n['fr']!;
      for (final l in _langs) {
        final m = pay661I18n[l]!;
        expect(m.keys.toSet(), fr.keys.toSet(), reason: l);
        for (final e in m.entries) {
          expect(e.value.trim(), isNotEmpty, reason: '$l ${e.key}');
          for (final ph in <String>['{name}', '{amount}']) {
            if (fr[e.key]!.contains(ph)) expect(e.value, contains(ph), reason: '$l ${e.key} $ph');
          }
        }
        expect(v565For(l)['pay661_pay'], m['pay661_pay'], reason: 'paquet branché ($l)');
      }
      expect(fr['pay661_nodebit'], "Rien n'est débité tant que tu n'as pas payé.");
    });

    test('récapitulatif lu sur la candidature (serveur), jamais recalculé', () {
      final r = payRecap661(ApplicationModel.fromJson(_app('a', 'Inès')))!;
      expect(r.total, 8);
      expect(r.price, 6.67);
      expect(r.fee, 1.33);
      // détail incohérent → total seul
      final r2 = payRecap661(ApplicationModel.fromJson(_app('b', 'Inès', base: 7, fee: 2)))!;
      expect(r2.price, isNull);
      expect(r2.fee, isNull);
      expect(r2.total, 8);
      // pas de total → rien à payer
      final j = _app('c', 'Inès');
      (j['pricing'] as Map<String, dynamic>).remove('totalPrice');
      expect(payRecap661(ApplicationModel.fromJson(j)), isNull);
      // prix proposé puis accepté → « Prix convenu avec … »
      final n = _app('d', 'Inès')..['priceOffer2211View'] = {'status': 'accepted', 'negotiated': true};
      expect(payRecap661(ApplicationModel.fromJson(n))!.agreed, isTrue);
    });
  });

  group('choisir → payer (feuille des candidats)', () {
    late List<String> opened;
    late List<double> totals;
    late Future<void> Function(String, double) saved;
    late Map<String, dynamic> respond;

    setUp(() async {
      await lotdSetUp(role: 'owner');
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, (MethodCall c) async => null);
      Flags644.reset();
      Cand661Flags.reset();
      Pay661Flags.reset();
      installFakeCandMap655();
      funnelSink654 = (_, __) {};
      opened = <String>[];
      totals = <double>[];
      saved = openBookingPay661;
      openBookingPay661 = (id, total) async {
        opened.add(id);
        totals.add(total);
      };
      respond = <String, dynamic>{
        'application': {'id': 'a1', 'status': 'accepted'},
        'booking': {'id': _booking, 'paymentStatus': 'pending'},
      };
    });
    tearDown(() async {
      openBookingPay661 = saved;
      funnelSink654 = null;
      Flags644.reset();
      Cand661Flags.reset();
      Pay661Flags.reset();
      await Get.deleteAll(force: true);
      Get.reset();
    });

    int responds() => lotdRequests.where((r) => r.method == 'POST' && r.path.endsWith('/respond')).length;

    Future<void> open(WidgetTester tester, List<Map<String, dynamic>> apps,
        {double width = 375, double height = 667, Key? boundary, Brightness brightness = Brightness.light}) async {
      lotdResponder = (req) {
        final path = req.url.path;
        if (path.endsWith('/applications/my')) return <String, dynamic>{'applications': apps};
        if (path.endsWith('/respond')) return Map<String, dynamic>.from(respond);
        if (path.contains('/posts/by-id/')) {
          return <String, dynamic>{
            'post': {
              'id': 'p1', '_id': 'p1', 'dateMode': 'exact', 'serviceTypes': ['dog_walking'],
              'animalTypes': ['dog'],
              'location': {'city': 'Paris', 'lat': -35, 'lng': -30},
              'owner': {'id': 'o1', 'name': 'Camille'},
              'createdAt': '2026-12-01T10:00:00Z', 'updatedAt': '2026-12-01T10:00:00Z',
            },
          };
        }
        return <String, dynamic>{};
      };
      lotdPhone(tester, width: width, height: height);
      await tester.pumpWidget(RepaintBoundary(
        key: boundary,
        child: lotdApp(brightness: brightness, Builder(builder: (ctx) {
          return Scaffold(
            body: Center(
              child: TextButton(
                key: const Key('open_sheet'),
                onPressed: () => PostCandidatesSheet.show(context: ctx, postId: 'p1', source: 'direct'),
                child: const Text('ouvrir'),
              ),
            ),
          );
        })),
      ));
      await lotdSettle(tester);
      await tester.tap(find.byKey(const Key('open_sheet')));
      await lotdSettle(tester, frames: 14);
    }

    Future<void> choose(WidgetTester tester, String id) async {
      final f = find.byKey(Key('cand661_choose_$id'), skipOffstage: false).evaluate().isNotEmpty
          ? find.byKey(Key('cand661_choose_$id'))
          : find.byKey(Key('dates620_choose_$id'));
      await tester.ensureVisible(f);
      await tester.pump(const Duration(milliseconds: 100));
      await tester.tap(f);
      await lotdSettle(tester, frames: 6);
    }

    testWidgets('(a) « Choisir » ouvre DIRECTEMENT le récapitulatif ; retour = aucun accord, personne choisi',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, [_app('a1', 'Inès Petit'), _app('a2', 'Tom Roy', total: 9, base: 7.5, fee: 1.5)]);
      await choose(tester, 'a1');
      expect(find.byKey(const Key('pay661_recap')), findsOneWidget);
      expect(find.text('candidates_choose_confirm'.tr), findsNothing, reason: 'plus de boîte « Choisir ? »');
      expect(find.text('Inès'), findsOneWidget);
      expect(find.text('Prix de la prestation'), findsOneWidget);
      expect(find.textContaining('6,67'), findsOneWidget);
      expect(find.textContaining('1,33'), findsOneWidget);
      expect(find.text('Total à payer'), findsOneWidget);
      expect(find.text("Rien n'est débité tant que tu n'as pas payé."), findsOneWidget);
      expect(find.textContaining(RegExp(r'^Payer 8,00\s€$')), findsOneWidget);
      expect(find.byKey(const Key('pay661_pay')), findsOneWidget);
      expect(responds(), 0, reason: 'rien n\'est envoyé à l\'ouverture');
      // Retour (flèche).
      await tester.tap(find.byTooltip('pay661_back'.tr));
      await lotdSettle(tester, frames: 6);
      expect(find.byKey(const Key('pay661_recap')), findsNothing);
      expect(find.byKey(const Key('cand2610_sheet')), findsOneWidget, reason: 'devant ses candidats');
      expect(responds(), 0, reason: 'AUCUN accord');
      expect(opened, isEmpty);
      expect(lotdRequests.where((r) => r.path.contains('payment')), isEmpty);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('(b) « Payer » : UN accord même en double appui, puis le paiement de la réservation renvoyée',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, [_app('a1', 'Inès Petit'), _app('a2', 'Tom Roy', total: 9, base: 7.5, fee: 1.5)]);
      await choose(tester, 'a1');
      final pay = find.byKey(const Key('pay661_pay'));
      await tester.tap(pay);
      await tester.tap(pay, warnIfMissed: false);
      await tester.pump();
      await tester.tap(pay, warnIfMissed: false);
      await lotdSettle(tester, frames: 12);
      expect(responds(), 1, reason: 'un seul accord');
      final sent = lotdRequests.firstWhere((r) => r.path.endsWith('/respond'));
      expect(sent.path, contains('/a1/'));
      expect(sent.body, {'action': 'accept'});
      expect(find.byKey(const Key('pay661_recap')), findsNothing);
      expect(find.byKey(const Key('cand2610_sheet')), findsNothing, reason: 'feuille fermée');
      expect(opened, [_booking], reason: 'un seul paiement, celui de la réservation renvoyée');
      expect(totals, [8.0], reason: 'le total validé suit jusqu\'à la page carte');
      expect(tester.takeException(), isNull);
      await tester.pump(const Duration(seconds: 6));
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('(b) depuis la fiche dépliée : deux boutons clairs, « Choisir » mène au MÊME récapitulatif',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, [_app('a1', 'Inès Petit')]); // seul candidat : dépliée d'office
      expect(find.byKey(const Key('dates620_choose_a1')), findsOneWidget);
      expect(find.byKey(const Key('cand2610_write_a1')), findsOneWidget);
      expect(find.text('Lui parler'), findsNothing, reason: '« Écrire » partout');
      expect(find.byKey(const Key('cand644_later_btn_a1')), findsNothing);
      await choose(tester, 'a1');
      expect(find.byKey(const Key('pay661_recap')), findsOneWidget);
      expect(responds(), 0);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('(c) refus du serveur : message sur le récapitulatif, aucun paiement, retour aux candidats',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      respond = <String, dynamic>{'__status': 500, 'error': 'Unable to update application. Please try again later.'};
      await open(tester, [_app('a1', 'Inès Petit'), _app('a2', 'Tom Roy')]);
      await choose(tester, 'a1');
      await tester.tap(find.byKey(const Key('pay661_pay')));
      await lotdSettle(tester, frames: 10);
      expect(responds(), 1);
      expect(find.byKey(const Key('pay661_error')), findsOneWidget);
      expect(find.text("Ça n'a pas marché. Réessaie dans un instant."), findsOneWidget);
      expect(find.textContaining('Unable to update'), findsNothing);
      expect(opened, isEmpty, reason: 'pas de paiement');
      expect(find.byKey(const Key('pay661_recap')), findsOneWidget);
      await tester.tap(find.byKey(const Key('pay661_back_btn')));
      await lotdSettle(tester, frames: 6);
      expect(find.byKey(const Key('cand2610_sheet')), findsOneWidget, reason: 'rien n\'est perdu');
      expect(tester.takeException(), isNull);
      await tester.pump(const Duration(seconds: 6));
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('(c) 409 RATE_PENDING : phrase du serveur sur le récapitulatif, jamais le code',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      respond = <String, dynamic>{
        '__status': 409,
        'error': 'Ce gardien doit d\'abord indiquer son tarif pour ce service.',
        'code': 'RATE_PENDING',
      };
      await open(tester, [_app('a1', 'Inès Petit'), _app('a2', 'Tom Roy')]);
      await choose(tester, 'a1');
      await tester.tap(find.byKey(const Key('pay661_pay')));
      await lotdSettle(tester, frames: 10);
      expect(find.byKey(const Key('pay661_error')), findsOneWidget);
      expect(find.textContaining('RATE_PENDING'), findsNothing);
      expect(opened, isEmpty);
      expect(tester.takeException(), isNull);
      await tester.pump(const Duration(seconds: 6));
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('« payer plus tard » : lien discret du récapitulatif (drapeau actif), jamais de paiement ouvert',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      respond = <String, dynamic>{
        'application': {'id': 'a1', 'status': 'accepted', 'bookingId': _booking},
        'booking': {'id': _booking},
      };
      await open(tester, [
        _app('a1', 'Inès Petit')..['payLater2211View'] = {'canReserve': true, 'holdHours': 48},
        _app('a2', 'Tom Roy'),
      ]);
      expect(find.byKey(const Key('cand644_later_btn_a1')), findsNothing, reason: 'plus sur la carte');
      await choose(tester, 'a1');
      expect(find.byKey(const Key('pay661_later')), findsOneWidget);
      await tester.tap(find.byKey(const Key('pay661_later')));
      await lotdSettle(tester, frames: 4);
      expect(find.textContaining('48 h'), findsOneWidget);
      expect(responds(), 0, reason: 'deux temps : rien d\'envoyé au premier appui');
      await tester.ensureVisible(find.byKey(const Key('pay661_later_confirm')));
      await tester.tap(find.byKey(const Key('pay661_later_confirm')));
      await lotdSettle(tester, frames: 12);
      final reqs = lotdRequests.where((r) => r.path.endsWith('/respond')).toList();
      expect(reqs, hasLength(1));
      expect(reqs.single.body, {'action': 'accept', 'payLater': true});
      expect(find.byKey(const Key('pay661_recap')), findsNothing);
      expect(find.byKey(const Key('cand2610_sheet')), findsOneWidget);
      expect(opened, isEmpty, reason: 'payer plus tard : aucun paiement ouvert seul');
      expect(tester.takeException(), isNull);
      await tester.pump(const Duration(seconds: 6));
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('sans « payer plus tard » permis : pas de lien', timeout: const Timeout(Duration(minutes: 2)),
        (tester) async {
      await open(tester, [_app('a1', 'Inès Petit'), _app('a2', 'Tom Roy')]);
      await choose(tester, 'a1');
      expect(find.byKey(const Key('pay661_later')), findsNothing);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('ZOE n°1 — « Proposer mon prix » : hors limite signalé À LA SAISIE, bouton coupé, pas de total',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, [
        _app('o1', 'Paul Essai', total: 6, base: 5, fee: 1)
          ..['priceOffer2211View'] = {
            'enabled': true, 'canOffer': true, 'count': 0, 'max': 2, 'currency': 'EUR',
            'currentTotal': 6, 'minAmount': 2.4, 'maxAmount': 18, 'canRaise': true,
          },
      ]);
      final btn = find.byKey(const Key('cand644_offer_btn_o1'));
      await tester.ensureVisible(btn);
      await tester.pump(const Duration(milliseconds: 100));
      await tester.tap(btn);
      await lotdSettle(tester, frames: 4);
      await tester.enterText(find.byKey(const Key('cand644_offer_input_o1')), '20');
      await lotdSettle(tester, frames: 2);
      expect(find.byKey(const Key('cand644_error_o1')), findsOneWidget, reason: 'dit tout de suite');
      expect(find.byKey(const Key('cand661_offer_total_o1')), findsNothing, reason: 'pas de « Total que tu paieras : 20 € »');
      final send = tester.widget<Primary661>(find.byKey(const Key('cand644_offer_send_o1')));
      expect(send.onTap, isNull, reason: 'bouton désactivé hors bornes');
      await tester.enterText(find.byKey(const Key('cand644_offer_input_o1')), '6');
      await lotdSettle(tester, frames: 2);
      expect(tester.widget<Primary661>(find.byKey(const Key('cand644_offer_send_o1'))).onTap, isNull,
          reason: 'même montant');
      await tester.enterText(find.byKey(const Key('cand644_offer_input_o1')), '8');
      await lotdSettle(tester, frames: 2);
      expect(find.byKey(const Key('cand644_error_o1')), findsNothing);
      expect(find.byKey(const Key('cand661_offer_total_o1')), findsOneWidget);
      expect(tester.widget<Primary661>(find.byKey(const Key('cand644_offer_send_o1'))).onTap, isNotNull);
      expect(lotdRequests.where((r) => r.path.endsWith('/price-offer')), isEmpty);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('capture du récapitulatif (iPhone 375 × 667)', timeout: const Timeout(Duration(minutes: 2)),
        (tester) async {
      const bk = Key('shot');
      await open(tester, [_app('a1', 'Inès Petit'), _app('a2', 'Tom Roy')], boundary: bk, width: _shotW);
      await choose(tester, 'a1');
      await lotdSettle(tester, frames: 4);
      expect(tester.takeException(), isNull);
      await _shotOf(tester, find.byKey(bk), 'payer_recap_apres');
      await tester.pumpWidget(const SizedBox.shrink());
    });

    // 661 (PAM, finition) — même récapitulatif en thème sombre.
    testWidgets('capture du récapitulatif, thème sombre', timeout: const Timeout(Duration(minutes: 2)),
        (tester) async {
      const bk = Key('shot');
      await open(tester, [_app('a1', 'Inès Petit'), _app('a2', 'Tom Roy')], boundary: bk, brightness: Brightness.dark);
      await choose(tester, 'a1');
      await lotdSettle(tester, frames: 4);
      expect(tester.takeException(), isNull);
      await _shotOf(tester, find.byKey(bk), 'payer_recap_apres_sombre');
      await tester.pumpWidget(const SizedBox.shrink());
    });
  });

  group('(d) page carte directe, total changé', () {
    setUp(() async {
      await lotdSetUp(role: 'owner');
      funnelSink654 = (_, __) {};
    });
    tearDown(() async {
      funnelSink654 = null;
      await Get.deleteAll(force: true);
      Get.reset();
    });

    testWidgets('total réel ≠ total validé : « le total a changé » AVANT la page carte ; refus = rien, retour',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      lotdResponder = (req) {
        if (req.url.path.endsWith('/create-payment-intent')) {
          return {'clientSecret': 'sec_test', 'paymentIntentId': 'int_test', 'amount': 900, 'currency': 'EUR'};
        }
        return <String, dynamic>{};
      };
      Future<void> settleReal(int rounds) async {
        for (int i = 0; i < rounds; i++) {
          await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 60)));
          await lotdSettle(tester, frames: 2);
        }
      }

      lotdPhone(tester, width: 375, height: 667);
      final booking = BookingModel.fromJson(<String, dynamic>{
        'id': _booking,
        'date': '2026-12-17T00:00:00.000Z',
        'serviceDay': '2026-12-17',
        'dayOnly': true,
      });
      await tester.pumpWidget(lotdApp(Scaffold(
        body: Center(
          child: TextButton(
            key: const Key('go_pay'),
            onPressed: () => Get.to<void>(() => AirwallexPaymentScreen(
                booking: booking, totalAmount: 8, currency: 'EUR', providerType: 'walker', autoPayTotal661: 8)),
            child: const Text('payer'),
          ),
        ),
      )));
      await lotdSettle(tester);
      await tester.tap(find.byKey(const Key('go_pay')));
      await settleReal(10);
      // Lancement direct : aucun second récapitulatif, aucun second « Payer ».
      expect(find.byKey(const Key('m0812_pay_button')), findsNothing);
      expect(find.byKey(const Key('m0812_price_recap')), findsNothing);
      expect(lotdRequests.where((r) => r.path.endsWith('/create-payment-intent')), hasLength(1));
      // Le serveur demande 9,00 € au lieu des 8,00 € validés : nouvel accord.
      expect(find.byKey(const Key('m0812_total_changed_sheet')), findsOneWidget);
      await tester.tap(find.byKey(const Key('m0812_changed_refuse')));
      await settleReal(10);
      expect(find.byKey(const Key('m0812_total_changed_sheet')), findsNothing);
      expect(find.byType(AirwallexPaymentScreen), findsNothing, reason: 'retour propre, réservation « À payer »');
      expect(find.byKey(const Key('go_pay')), findsOneWidget);
      expect(lotdRequests.where((r) => r.path.endsWith('/create-payment-intent')), hasLength(1));
      expect(tester.takeException(), isNull);
      await tester.pump(const Duration(seconds: 6));
      await tester.pumpWidget(const SizedBox.shrink());
    });
  });

  group('(e) 9 langues, 320 × 568, caractères ×1,5', () {
    setUp(() async {
      await lotdSetUp(role: 'owner');
    });
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    for (final lang in _langs) {
      testWidgets('$lang — bouton « Payer » entier et visible, aucune clé brute',
          timeout: const Timeout(Duration(minutes: 2)), (tester) async {
        Get.locale = Locale(lang);
        lotdPhone(tester, width: 320, height: 568);
        tester.platformDispatcher.textScaleFactorTestValue = 1.5;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        final app = ApplicationModel.fromJson(
            _app('a1', 'Maximilienne Dupont-Lefebvre', total: 1184.85, base: 987.38, fee: 197.47)
              ..['priceOffer2211View'] = {'status': 'accepted', 'negotiated': true}
              ..['payLater2211View'] = {'canReserve': true});
        await tester.pumpWidget(lotdApp(
          locale: Locale(lang),
          PayRecapScreen661(
            app: app,
            recap: payRecap661(app)!,
            accept: (_) async => null,
            onPayLater: () async => const Result644.ok(),
          ),
        ));
        await lotdSettle(tester, frames: 4);
        expect(tester.takeException(), isNull, reason: 'aucun débordement');
        final pay = find.byKey(const Key('pay661_pay'));
        expect(pay, findsOneWidget);
        final r = tester.getRect(pay);
        expect(r.bottom, lessThanOrEqualTo(568));
        expect(r.top, greaterThanOrEqualTo(0));
        expect(r.width, lessThanOrEqualTo(320));
        for (final t in tester.widgetList<Text>(find.byType(Text))) {
          final s = t.data ?? t.textSpan?.toPlainText() ?? '';
          expect(s, isNot(matches(RegExp(r'\b(pay661|cand644|pay654|common)_[a-z_0-9]+'))), reason: '$lang : « $s »');
        }
        for (final t in tester.widgetList<RichText>(find.byType(RichText))) {
          final s = t.text.toPlainText();
          expect(s, isNot(matches(RegExp(r'\b(pay661|cand644|pay654|common)_[a-z_0-9]+'))), reason: '$lang : « $s »');
        }
        expect(find.textContaining(pay661I18n[lang]!['pay661_nodebit']!), findsOneWidget);
        await tester.pumpWidget(const SizedBox.shrink());
      });
    }
  });

  group('ZOE n°4 — paiement d\'une demande au PRIX FIXÉ', () {
    setUp(() async {
      await lotdSetUp(role: 'owner');
    });
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    testWidgets('ni « Budget indiqué », ni écart, ni « budget indicatif » ; prix convenu avec le prénom',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      const recap = PriceRecap0812(
          agreed: 6.67, fee: 1.33, total: 8, currency: 'EUR', pct: 20, budget: 5, budgetCurrency: 'EUR', budgetGap: 1.67);
      lotdPhone(tester, width: 375, height: 667);
      await tester.pumpWidget(lotdApp(const Scaffold(
        body: Column(children: [
          PriceRecapCard0812(key: Key('before'), recap: recap, accent: Colors.red, providerFirstName: 'Paul'),
          PriceRecapCard0812(
              key: Key('after'), recap: recap, accent: Colors.red, providerFirstName: 'Paul',
              fixedPrice661: true, agreedWith661: 'Paul'),
        ]),
      )));
      await lotdSettle(tester, frames: 2);
      Finder inside(String key, Finder f) => find.descendant(of: find.byKey(Key(key)), matching: f);
      // avant (demande à budget indicatif) : inchangé
      expect(inside('before', find.byKey(const Key('m0812_budget_row'))), findsOneWidget);
      // prix fixé
      expect(inside('after', find.byKey(const Key('m0812_budget_row'))), findsNothing);
      expect(inside('after', find.textContaining('au-dessus')), findsNothing);
      expect(inside('after', find.textContaining('indicatif')), findsNothing);
      expect(inside('after', find.text('Prix convenu avec Paul')), findsOneWidget);
      expect(inside('after', find.text('Total à payer')), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  });
}
