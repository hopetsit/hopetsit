// 665 (Daniel, 14/12 : « vérifie que le sitter et walker ont l'option négocier
// le prix et que tout marche ») — le prix du gardien / promeneur, côté app.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/localization/v565/fix665_i18n.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/utils/suivi661.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart';
import 'package:hopetsit/views/pet_sitter/widgets/short_post_card655.dart';
import 'package:hopetsit/views/shared/my_price665.dart';

import 'package:intl/date_symbol_data_local.dart';

import 'lotd_harness.dart';

Finder _k(String k) => find.byKey(ValueKey<String>(k));

Map<String, dynamic> _app({bool mine = false, bool can = true, Map<String, dynamic>? offer, double? net = 10, String status = 'pending'}) =>
    <String, dynamic>{
      'id': 'a1',
      'status': status,
      'postId': 'p1',
      'serviceType': 'dog_walking',
      'owner': <String, dynamic>{'id': 'o1', 'name': 'Camille Essai'},
      'petName': 'Rex',
      'pricing': <String, dynamic>{
        'totalPrice': net == null ? null : net * 1.2, 'netPayout': net, 'commissionRate': 0.2, 'currency': 'EUR',
        if (mine) 'negotiated2211': true,
        if (net == null) 'stale': true,
      },
      if (offer != null) 'priceOffer2211': <String, dynamic>{'offers': <dynamic>[offer]},
      'providerPrice665View': <String, dynamic>{
        'canPropose': can, 'mine': mine, 'currentNet': net, 'minNet': 1, 'maxNet': net == null ? 5000 : net * 5, 'left': 3, 'rate': 0.2, 'currency': 'EUR',
      },
    };

void main() {
  setUpAll(() => initializeDateFormatting('fr'));
  group('calculs', () {
    test('total du propriétaire, bornes et saisie : comme le serveur', () {
      expect(ownerTotal665(15, 0.2, 'EUR'), 18);
      expect(ownerTotal665(12.5, 0.2, 'EUR'), 15);
      expect(ownerTotal665(14, 0.2, 'EUR'), 16.8);
      expect(ownerTotal665(8000, 0.2, 'KRW'), 9600);
      expect(priceBounds665(10, 'EUR'), (min: 1.0, max: 50.0));
      expect(priceBounds665(2, 'EUR').max, 20);
      expect(priceBounds665(null, 'EUR').max, 5000);
      expect(parsePrice665('12,5'), 12.5);
      expect(parsePrice665('1 250'), 1250);
      expect(parsePrice665('0'), isNull);
      expect(parsePrice665('abc'), isNull);
    });
    test('un prix retenu ne sert qu\'à SA demande, une seule fois', () {
      ApplyPrice665.put('p1', 15);
      expect(ApplyPrice665.take('p2'), isNull);
      expect(ApplyPrice665.take('p1'), 15);
      expect(ApplyPrice665.take('p1'), isNull);
    });
    test('refus du serveur → phrase claire, jamais le code brut', () {
      for (final (String code, String key) in <(String, String)>[
        ('PRICE_TOO_HIGH', 'price665_err_range'), ('PRICE_AGREED', 'price665_err_agreed'), ('PRICE_LIMIT', 'price665_err_limit'),
        ('PRICE_CLOSED', 'price665_err_closed'), ('DATES_REQUIRED', 'price665_err_dates'), ('?', 'price665_err_retry'),
      ]) {
        expect(myPriceErrorKey665(ApiException('x', statusCode: 409, details: <String, dynamic>{'code': code})), key);
        expect(fix665I18n['fr']!.containsKey(key), isTrue);
      }
    });
    test('suivi : mon prix n\'est pas « prix accepté » ; le propriétaire voit d\'où il vient', () {
      final a = MyApplication651.fromJson(_app(mine: true, net: 15));
      expect(a.minePrice665, isTrue);
      expect(a.negotiated, isFalse);
      expect(provStep661(a), ProvStep661.sent);
      final o = PriceOffer2211View.tryParse(<String, dynamic>{'canOffer': true, 'negotiated': false, 'providerPrice': <String, dynamic>{'net': 15, 'total': 18}});
      expect(o!.providerNet665, 15);
      expect(o.canOffer, isTrue);
      expect(PriceOffer2211View.tryParse(<String, dynamic>{'canOffer': true})!.providerNet665, isNull);
    });
  });

  testWidgets('« Ta candidature » : proposer 15 € au lieu de 10 € → le bouton le dit, l\'envoi porte 15', (tester) async {
    await tester.runAsync(() => lotdSetUp(role: 'walker'));
    lotdPhone(tester, width: 375, height: 812);
    bool? sent;
    await tester.pumpWidget(lotdApp(Builder(
      builder: (ctx) => Scaffold(
        body: TextButton(
          child: const Text('ouvrir'),
          onPressed: () async => sent = await showApplySheet661(
            ctx,
            accent: const Color(0xFF16A34A),
            pets: const <PostPet>[],
            service: 'Promenade',
            gain: '10 €',
            gainNote: 'Prix fixé par le propriétaire, versé en entier',
            ownerFirst: 'Camille',
            postId: 'p1',
            net665: 10,
          ),
        ),
      ),
    )));
    await lotdSettle(tester, frames: 3);
    await tester.tap(find.text('ouvrir'));
    await lotdSettle(tester, frames: 8);
    expect(find.text('apply661_send'.tr), findsOneWidget);
    await tester.tap(_k('price665_open'));
    await lotdSettle(tester, frames: 8);
    // Même prix : rien à envoyer. « + » cinq fois → 15.
    for (int i = 0; i < 5; i++) {
      await tester.tap(_k('price665_plus'));
      await tester.pump();
    }
    expect(find.textContaining('18,00'), findsOneWidget, reason: 'Camille paiera 18 €');
    // Hors bornes : pas de bouton actif.
    await tester.enterText(_k('price665_field'), '500');
    await tester.pump();
    expect(find.textContaining(RegExp(r'50\s€')), findsOneWidget);
    await tester.tap(_k('price665_ok'));
    await lotdSettle(tester, frames: 4);
    expect(_k('price665_sheet'), findsOneWidget);
    await tester.enterText(_k('price665_field'), '15');
    await tester.pump();
    await tester.tap(_k('price665_ok'));
    await lotdSettle(tester, frames: 8);
    expect(find.textContaining('Envoyer à 15'), findsOneWidget);
    // On peut revenir au prix de départ, puis reproposer.
    await tester.ensureVisible(_k('price665_reset'));
    await tester.tap(_k('price665_reset'));
    await lotdSettle(tester, frames: 3);
    expect(find.text('apply661_send'.tr), findsOneWidget);
    expect(ApplyPrice665.peek('p1'), isNull);
    await tester.tap(_k('price665_open'));
    await lotdSettle(tester, frames: 8);
    await tester.enterText(_k('price665_field'), '15');
    await tester.pump();
    await tester.tap(_k('price665_ok'));
    await lotdSettle(tester, frames: 8);
    await tester.tap(_k('apply661_sheet_send'));
    await lotdSettle(tester, frames: 8);
    expect(sent, isTrue);
    expect(ApplyPrice665.peek('p1'), 15);
    // L'envoi réel porte `proposedNet`, une seule fois.
    Future<void> send() => Get.find<SitterRepository>().createApplication(
          ownerId: 'o1', petIds: const <String>['r1'], serviceType: 'dog_walking', serviceDate: '2026-12-16', timeSlot: 'flexible', duration: 30, postId: 'p1',
        );
    await tester.runAsync(send);
    expect(lotdRequests.last.body!['proposedNet'], 15);
    await tester.runAsync(send);
    expect(lotdRequests.last.body!.containsKey('proposedNet'), isFalse);
    expect(tester.takeException(), isNull);
  });

  testWidgets('« Annuler » après avoir changé le prix : rien n\'est retenu ; sans demande datée, pas de bouton', (tester) async {
    await tester.runAsync(() => lotdSetUp(role: 'sitter'));
    lotdPhone(tester, width: 375, height: 812);
    Widget host(String postId) => lotdApp(Builder(
          builder: (ctx) => Scaffold(
            body: TextButton(
              child: const Text('ouvrir'),
              onPressed: () => showApplySheet661(ctx, accent: const Color(0xFF2563EB), pets: const <PostPet>[], service: 'Garde', hint: 'Ajoute ton tarif', postId: postId),
            ),
          ),
        ));
    await tester.pumpWidget(host('p9'));
    await lotdSettle(tester, frames: 3);
    await tester.tap(find.text('ouvrir'));
    await lotdSettle(tester, frames: 8);
    expect(find.text('price665_propose_first'.tr), findsOneWidget, reason: 'sans prix : « Proposer mon prix »');
    await tester.tap(_k('price665_open'));
    await lotdSettle(tester, frames: 8);
    await tester.enterText(_k('price665_field'), '60');
    await tester.pump();
    await tester.tap(_k('price665_ok'));
    await lotdSettle(tester, frames: 8);
    expect(ApplyPrice665.peek('p9'), 60);
    await tester.tap(_k('apply661_sheet_cancel'));
    await lotdSettle(tester, frames: 8);
    expect(ApplyPrice665.peek('p9'), isNull);
    await tester.pumpWidget(host(''));
    await lotdSettle(tester, frames: 3);
    await tester.tap(find.text('ouvrir'));
    await lotdSettle(tester, frames: 8);
    expect(_k('price665_open'), findsNothing);
  });

  for (final String role in <String>['sitter', 'walker']) {
    testWidgets('$role — « Mes candidatures » : proposer, puis contre-proposer ; 320 px', (tester) async {
      await tester.runAsync(() => lotdSetUp(role: role));
      lotdPhone(tester, width: 320, height: 700);
      final calls = <(String, double)>[];
      Map<String, dynamic> current = _app();
      await tester.pumpWidget(lotdApp(MyApplications651Screen(
        role: role,
        loader: () async => <Map<String, dynamic>>[current],
        pricer665: (id, net) async {
          calls.add((id, net));
          current = _app(mine: true, net: net);
          return <String, dynamic>{};
        },
      )));
      await lotdSettle(tester, frames: 8);
      final b = _k('price665_mine_a1');
      await tester.ensureVisible(b);
      await tester.tap(b);
      await lotdSettle(tester, frames: 8);
      await tester.enterText(_k('price665_field'), '14');
      await tester.pump();
      expect(find.textContaining('16,80'), findsOneWidget);
      await tester.tap(_k('price665_ok'));
      await lotdSettle(tester, frames: 10);
      expect(calls, <(String, double)>[('a1', 14.0)]);
      expect(find.textContaining('Ton prix : 14'), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.pump(const Duration(seconds: 6));

    });

    testWidgets('$role — le propriétaire propose 13 € : accepter, refuser, ou répondre par mon prix', (tester) async {
      await tester.runAsync(() => lotdSetUp(role: role));
      lotdPhone(tester, width: 320, height: 1100);
      final calls = <(String, double)>[];
      final Map<String, dynamic> current = _app(mine: true, net: 14, offer: <String, dynamic>{
        'amount': 13, 'currency': 'EUR', 'status': 'pending', 'originalTotal': 16.8,
        'expiresAt': DateTime.now().add(const Duration(days: 1)).toUtc().toIso8601String(),
      });
      await tester.pumpWidget(lotdApp(MyApplications651Screen(
        role: role,
        loader: () async => <Map<String, dynamic>>[current],
        pricer665: (id, net) async {
          calls.add((id, net));
          return <String, dynamic>{};
        },
      )));
      await lotdSettle(tester, frames: 8);
      expect(_k('ux651_accept_a1'), findsOneWidget);
      expect(_k('ux651_decline_a1'), findsOneWidget);
      final c = _k('price665_counter_a1');
      await tester.ensureVisible(c);
      await tester.tap(c);
      await lotdSettle(tester, frames: 8);
      await tester.tap(_k('price665_minus'));
      await tester.pump();
      await tester.tap(_k('price665_ok'));
      await lotdSettle(tester, frames: 10);
      expect(calls.last, ('a1', 13.0));
      expect(tester.takeException(), isNull);
      await tester.pump(const Duration(seconds: 6));

    });

    testWidgets('$role — choisi ou prix convenu : plus de bouton « Proposer »', (tester) async {
      await tester.runAsync(() => lotdSetUp(role: role));
      lotdPhone(tester, width: 320, height: 700);
      await tester.pumpWidget(lotdApp(MyApplications651Screen(role: role, loader: () async => <Map<String, dynamic>>[_app(can: false)])));
      await lotdSettle(tester, frames: 8);
      expect(_k('price665_mine_a1'), findsNothing);
      await tester.pump(const Duration(seconds: 2));
    });
  }

  testWidgets('feuille « Ton prix » : 9 langues, 320 px, clair et sombre, gros caractères', (tester) async {
    await tester.runAsync(() => lotdSetUp(role: 'sitter'));
    lotdPhone(tester, width: 320, height: 640);
    tester.platformDispatcher.textScaleFactorTestValue = 1.4;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    for (final l in fix665I18n.keys) {
      for (final b in Brightness.values) {
        final String cur = l == 'ko' ? 'KRW' : (l == 'ja' ? 'JPY' : 'EUR');
        await tester.pumpWidget(lotdApp(
          Scaffold(
            body: MyPriceSheet665(accent: const Color(0xFF2563EB), currency: cur, currentNet: cur == 'EUR' ? 12.5 : 15000, minNet: 1, maxNet: 99999, ownerFirst: 'Maximiliana'),
          ),
          locale: Locale(l),
          brightness: b,
        ));
        await lotdSettle(tester, frames: 3);
        await tester.tap(_k('price665_plus'));
        await tester.pump();
        expect(tester.takeException(), isNull, reason: '$l $b');
      }
    }
  });
}
