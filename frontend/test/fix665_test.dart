// 665 (14/12, essai de Daniel sur son vrai téléphone) :
//   · Google Pay depuis l'app Android (onglet Chrome, retour tout seul) ;
//   · « Ma position » et la carte remplissent la RUE, pas seulement la ville.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/localization/v565/fix665_i18n.dart';
import 'package:hopetsit/services/airwallex_payment_service.dart';
import 'package:hopetsit/services/google_pay_tab665.dart';
import 'package:hopetsit/utils/street_address665.dart';
import 'package:hopetsit/views/profile/widgets/contact_info_gate.dart';

import 'lotd_harness.dart';

GooglePayTab665 _tab(List<String> answers, {List<Uri>? opened, List<int>? fronts, bool can = true, bool opens = true}) {
  int i = 0;
  return GooglePayTab665(
    intentId: 'int_1',
    checkoutUrl: Uri.parse('https://x.test/api/v1/airwallex/checkout?intent=int_1&secret=s&currency=EUR'),
    canUse: () async => can,
    readState: (_) async => answers[i < answers.length ? i++ : answers.length - 1],
    open: (u) async {
      opened?.add(u);
      return opens;
    },
    bringToFront: () async => fronts?.add(1),
    pollEvery: const Duration(milliseconds: 20),
    settle: const <Duration>[Duration.zero, Duration(milliseconds: 5)],
  );
}

Future<void> _wait([int ms = 80]) => Future<void>.delayed(Duration(milliseconds: ms));

void main() {
  group('Google Pay (onglet Chrome)', () {
    test('payé pendant que l\'onglet est ouvert → succès, l\'app repasse devant', () async {
      final opened = <Uri>[], fronts = <int>[];
      final t = _tab(<String>['open', 'open', 'paid'], opened: opened, fronts: fronts);
      await t.prepare();
      expect(t.available, isTrue);
      await t.start();
      expect(opened.single.queryParameters['tab'], '1');
      expect(opened.single.queryParameters['intent'], 'int_1', reason: 'la même intention : jamais deux paiements');
      t.appHidden();
      await _wait(150);
      expect(t.state, GpayState665.paid);
      expect(fronts, <int>[1]);
      t.dispose();
    });

    test('onglet fermé sans payer → le bouton revient avec « Pas encore payé »', () async {
      final t = _tab(<String>['open']);
      await t.prepare();
      await t.start();
      t.appHidden();
      await t.appVisible();
      expect(t.state, GpayState665.idle);
      expect(t.notDone, isTrue);
      await t.start(); // on peut réessayer
      expect(t.state, GpayState665.waiting);
      expect(t.notDone, isFalse);
      t.dispose();
    });

    test('réseau coupé au retour → jamais « payé », la carte reste', () async {
      final t = GooglePayTab665(
        intentId: 'int_1',
        checkoutUrl: Uri.parse('https://x.test/c'),
        canUse: () async => true,
        readState: (_) async => throw TimeoutException('x'),
        open: (_) async => true,
        bringToFront: () async {},
        pollEvery: const Duration(seconds: 9),
        settle: const <Duration>[Duration.zero],
      );
      await t.prepare();
      await t.start();
      t.appHidden();
      await t.appVisible();
      expect(t.state, GpayState665.idle);
      t.dispose();
    });

    test('la banque traite encore → on continue de suivre, puis succès', () async {
      final t = _tab(<String>['pending', 'pending', 'pending', 'pending', 'paid']);
      await t.prepare();
      await t.start();
      t.appHidden();
      await t.appVisible();
      expect(t.state, anyOf(GpayState665.checking, GpayState665.paid));
      await _wait(150);
      expect(t.state, GpayState665.paid);
      t.dispose();
    });

    test('serveur éteint, erreur, ou téléphone sans onglets → pas de bouton mort', () async {
      final non = _tab(<String>['open'], can: false);
      await non.prepare();
      expect(non.available, isFalse);
      final sans = _tab(<String>['open'], opens: false);
      await sans.prepare();
      await sans.start();
      expect(sans.available, isFalse);
      expect(sans.state, GpayState665.idle);
      non.dispose();
      sans.dispose();
    });

    test('« Payer par carte » pendant l\'attente → retour à la page carte', () async {
      final t = _tab(<String>['open']);
      await t.prepare();
      await t.start();
      t.useCard();
      expect(t.state, GpayState665.idle);
      expect(t.notDone, isFalse);
      t.dispose();
    });
  });

  group('adresse', () {
    test('écrite comme dans le pays', () {
      expect(joinStreet665(road: 'rue de Lévis', number: '12', iso: 'FR'), '12 rue de Lévis');
      expect(joinStreet665(road: 'Carrer de Sant Josep', number: '12', iso: 'ES'), 'Carrer de Sant Josep, 12');
      expect(joinStreet665(road: 'Hauptstraße', number: '5a', iso: 'DE'), 'Hauptstraße 5a');
      expect(joinStreet665(road: 'Main St', number: '400', iso: 'US'), '400 Main St');
      expect(joinStreet665(road: 'Main St', number: '', iso: 'US'), 'Main St');
    });
    test('jamais un code Plus, jamais la ville à la place de la rue', () {
      expect(streetOfPlacemark665(street: 'V9MG+XX Pego', city: 'Pego', iso: 'ES'), '');
      expect(streetOfPlacemark665(street: 'Pego', city: 'Pego', iso: 'ES'), '');
      expect(streetOfPlacemark665(thoroughfare: 'V9MG+XX', street: 'Pego', city: 'Pego'), '');
      expect(streetOfPlacemark665(thoroughfare: 'Carrer Major', subThoroughfare: '3', city: 'Pego', iso: 'ES'), 'Carrer Major, 3');
      expect(streetOfPlacemark665(street: '日本、〒150-0002 東京都渋谷区渋谷2丁目21−1', city: '渋谷区', iso: 'JP'), '東京都渋谷区渋谷2丁目21−1');
    });
    test('ligne complète : rue + code postal ; vide sans rue', () {
      expect(addressLine665(<String, dynamic>{'street': '12 rue de Lévis', 'postalCode': '75017'}), '12 rue de Lévis, 75017');
      expect(addressLine665(<String, dynamic>{'street': '', 'postalCode': '75017'}), '');
      expect(addressLine665(null), '');
    });
  });

  test('9 langues, mêmes clés, aucun texte vide', () {
    expect(fix665I18n.keys.toSet(), <String>{'fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'});
    for (final l in fix665I18n.values) {
      expect(l.keys.toSet(), fix665I18n['fr']!.keys.toSet());
      expect(l.values.every((v) => v.trim().isNotEmpty), isTrue);
    }
  });

  for (final String role in <String>['owner', 'sitter', 'walker']) {
    testWidgets('$role : « Remplir avec ma position » remplit la rue ET la ville, l\'erreur rouge s\'en va', (tester) async {
      await tester.runAsync(() => lotdSetUp(role: role));
      tester.view.physicalSize = const Size(320 * 3, 800 * 3);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);
      detectForTests665 = () async => <String, dynamic>{
            'city': 'Pego', 'street': 'Carrer Major, 3', 'postalCode': '03780', 'latitude': 38.84, 'longitude': -0.11,
          };
      addTearDown(() => detectForTests665 = null);
      await tester.pumpWidget(lotdApp(Builder(
        builder: (ctx) => Scaffold(
          body: TextButton(onPressed: () => showContactInfoSheet(ctx, role: role), child: const Text('ouvrir')),
        ),
      )));
      await lotdSettle(tester, frames: 3);
      await tester.tap(find.text('ouvrir'));
      await lotdSettle(tester, frames: 8);
      // Premier essai sans rien : les erreurs rouges sortent.
      await tester.ensureVisible(find.text('contact_gate_save'.tr));
      await tester.tap(find.text('contact_gate_save'.tr));
      await lotdSettle(tester, frames: 4);
      expect(find.text('error_address_required'.tr), findsOneWidget);
      // Un seul geste pour la position : plus de puce en double.
      expect(find.byKey(const Key('city610_auto_chip')), findsNothing);
      final pos = find.byKey(const Key('addr665_use_position'));
      await tester.ensureVisible(pos);
      await tester.tap(pos);
      await lotdSettle(tester, frames: 8);
      expect(find.text('Carrer Major, 3, 03780'), findsOneWidget);
      expect(find.text('Pego'), findsOneWidget);
      expect(find.text('error_address_required'.tr), findsNothing);
      expect(find.text('addr665_found'.tr), findsOneWidget);
      // Une adresse TAPÉE à la main n'est jamais remplacée.
      await tester.enterText(find.text('Carrer Major, 3, 03780'), 'Carrer Major, 5');
      await tester.ensureVisible(pos);
      await tester.tap(pos);
      await lotdSettle(tester, frames: 8);
      expect(find.text('Carrer Major, 5'), findsOneWidget);
      // Rue inconnue : on le dit, sans inventer.
      detectForTests665 = () async => <String, dynamic>{'city': 'Pego', 'street': '', 'postalCode': '03780', 'latitude': 38.84, 'longitude': -0.11};
      await tester.enterText(find.text('Carrer Major, 5'), '');
      await tester.ensureVisible(pos);
      await tester.tap(pos);
      await lotdSettle(tester, frames: 8);
      expect(find.text('addr665_city_only'.tr), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.pump(const Duration(seconds: 6));
    });
  }

  testWidgets('écran de choix : 320 px, 9 langues, clair et sombre, rien ne déborde ; un appui = un choix', (tester) async {
    await tester.runAsync(() => lotdSetUp(role: 'owner'));
    tester.view.physicalSize = const Size(320 * 3, 640 * 3);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    for (final l in fix665I18n.keys) {
      for (final b in Brightness.values) {
        for (final w in <String>['google', 'apple']) {
          final taps = <String>[];
          await tester.pumpWidget(lotdApp(
            Scaffold(
              body: PayChoice665(
                amount: '1 234,00 €',
                wallet: w,
                recap: 'Promeneur Paul · 14 déc. · annulation gratuite 72 h',
                notDone: true,
                onWallet: () => taps.add('wallet'),
                onCard: () => taps.add('card'),
              ),
            ),
            locale: Locale(l),
            brightness: b,
          ));
          await lotdSettle(tester, frames: 3);
          final wallet = find.byKey(const Key('pay665_wallet')), card = find.byKey(const Key('pay665_card'));
          expect(find.text(w == 'apple' ? 'Apple Pay' : 'Google Pay'), findsOneWidget);
          expect(find.text(fix665I18n[l]!['pay665_card']!), findsOneWidget, reason: l);
          // Le moyen du téléphone d'abord, la carte dessous ; grandes cibles.
          expect(tester.getRect(wallet).bottom, lessThan(tester.getRect(card).top));
          expect(tester.getSize(wallet).height, greaterThanOrEqualTo(80));
          await tester.ensureVisible(wallet);
          await tester.tap(wallet);
          await tester.ensureVisible(card);
          await tester.pump();
          await tester.tap(card);
          expect(taps, <String>['wallet', 'card']);
          expect(tester.takeException(), isNull, reason: '$l $w $b');
        }
      }
    }
  });

  testWidgets('attente Google Pay : 320 px, 9 langues', (tester) async {
    await tester.runAsync(() => lotdSetUp(role: 'owner'));
    tester.view.physicalSize = const Size(320 * 3, 560 * 3);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    for (final l in fix665I18n.keys) {
      int taps = 0;
      await tester.pumpWidget(lotdApp(
        Scaffold(body: GooglePayWait665(checking: false, onCard: () => taps++)),
        locale: Locale(l),
      ));
      await lotdSettle(tester, frames: 3);
      await tester.tap(find.byKey(const Key('gpay665_by_card')));
      expect(taps, 1);
      expect(tester.takeException(), isNull, reason: l);
    }
  });
}
