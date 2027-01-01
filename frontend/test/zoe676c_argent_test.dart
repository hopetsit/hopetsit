// 676 (ZOE, contrôle indépendant) — L'ARGENT : les mêmes écrans, les mêmes réponses du serveur, les mêmes appuis, joués sur
// la 675 et sur la 676. Montants, gestes et écritures envoyées sont relevés (ZDUMP=<dossier>) puis comparés.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:http/http.dart' as http;

import 'package:hopetsit/services/google_pay_tab665.dart';
import 'package:hopetsit/services/supply_city600.dart';
import 'package:hopetsit/utils/publish_draft600.dart';
import 'package:hopetsit/views/payment/airwallex_payment_screen.dart';
import 'package:hopetsit/views/payment/payment_result_screen.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/views/friends/friends_screen.dart';
import 'package:hopetsit/views/wallet/my_earnings_screen.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart';

import 'design667_harness.dart';
import 'lotd_harness.dart';
import 'maquette676l_bench.dart';
import 'maquette676m_harness.dart';
import 'meet667_bench.dart';
import 'zoe676c_dump.dart';

const Fmt _haut = Fmt('haut', w: 393, h: 3000);

Future<void> _close(WidgetTester t) async {
  await t.pumpWidget(const SizedBox.shrink());
  await t.pump(const Duration(seconds: 12));
}

void main() {
  setUpAll(bSetUpAll);
  tearDownAll(() => zSave('argent'));

  group('paiement', () {
    setUp(() async {
      await bSetUp('owner');
      resetSupplyCache600();
      clearPublishDraft600();
      GooglePayTab665.walletForTests667 = '';
    });
    tearDown(() async {
      GooglePayTab665.walletForTests667 = null;
      await bTearDown();
    });
    for (final bool walk in <bool>[true, false]) {
      for (final (String n, num? budget, num total, String st) in <(String, num?, num, String)>[
        ('simple', null, 30, 'pending'), ('budget', 20, 30, 'pending'), ('change', null, 36, 'pending'), ('payee', null, 30, 'paid'),
      ]) {
        testWidgets('écran de paiement ${walk ? 'promenade' : 'garde'} $n', (t) async {
          lotdResponder = (r) => r.url.path.endsWith('/create-payment-intent')
              ? <String, dynamic>{'__status': 500, 'error': 'essai'}
              : lServe(r, budget: budget, total: total, paymentStatus: st);
          await bPumpPushed(t, AirwallexPaymentScreen(booking: lBooking(service: walk ? 'dog_walking' : 'pet_sitting'), totalAmount: 30, currency: 'EUR', providerType: walk ? 'walker' : 'sitter'), _haut);
          zTake(t, 'paiement ${walk ? 'promenade' : 'garde'} $n');
          final Finder pay = find.byKey(const Key('m0812_pay_button'));
          if (pay.evaluate().isNotEmpty) {
            lotdRequests.clear();
            await t.tap(pay);
            await bSettle(t, frames: 8);
            zTake(t, 'paiement ${walk ? 'promenade' : 'garde'} $n après appui');
            expect(lotdRequests.where((r) => r.path.endsWith('/create-payment-intent')).length, 1, reason: 'un appui = un seul paiement');
          }
          await _close(t);
        });
      }
    }
    testWidgets('résultat', (t) async {
      lotdResponder = lServe;
      await bPumpPushed(t, PaymentResultScreen(isSuccess: true, amount: 30, currency: 'EUR', transactionId: 'int_x', booking: lBooking()), _haut);
      zTake(t, 'resultat payé');
      await _close(t);
    });
    for (final bool walk in <bool>[true, false]) {
      testWidgets('publier ${walk ? 'promenade' : 'garde'} : même demande envoyée', (t) async {
        lotdResponder = (http.Request r) => r.method == 'POST' && r.url.path.contains('/posts')
            ? <String, dynamic>{'__status': 500, 'error': 'essai'} : lServe(r);
        await bPumpPushed(t, PublishReservationRequestScreen(initialServiceType: walk ? 'dog_walking' : 'pet_sitting'), _haut);
        zTake(t, 'publier vide ${walk ? 'promenade' : 'garde'}');
        if (walk) {
          await lFillWalk(t);
          await lTap(t, lKey('pub662_price_15'));
        } else {
          await lFillSitting(t);
        }
        FocusManager.instance.primaryFocus?.unfocus();
        await bSettle(t, frames: 3);
        expect(lCtrl.firstMissingField, isNull);
        zTake(t, 'publier prêt ${walk ? 'promenade' : 'garde'}');
        lotdRequests.clear();
        await lTap(t, lKey('dem661_publish'));
        await bSettle(t, frames: 10);
        zTake(t, 'publier envoyé ${walk ? 'promenade' : 'garde'}');
        expect(zWrites().where((String s) => s.contains('/posts')).length, 1, reason: zWrites().join('\n'));
        await _close(t);
      });
    }
  });

  group('portefeuille', () {
    for (final String role in <String>['sitter', 'walker', 'owner']) {
      for (final (String n, Map<String, dynamic>? Function(http.Request) r) in <(String, Map<String, dynamic>? Function(http.Request))>[
        ('euros', wallet676),
        ('wons', (http.Request r) => wallet676(r, cur: 'KRW', balance: 1234567, escrow: 48000, min: 7000)),
        ('sans iban', (http.Request r) => wallet676(r, iban: false)),
        ('retrait en cours', (http.Request r) => wallet676(r, pending: 1)),
        ('vide', (http.Request r) => wallet676(r, empty: true, balance: 0, escrow: 0)),
        ('juste sous', (http.Request r) => wallet676(r, balance: 4.99)),
        ('pile', (http.Request r) => wallet676(r, balance: 5)),
      ]) {
        testWidgets('$role $n', (t) async {
          await Banc667(role: role, size: const Size(393, 3000), respond: r).pump(t, () => Pushed676(() => const WalletScreen()), rounds: 12);
          zTake(t, 'portefeuille $role $n');
          await t.tap(find.text('Retirer').first);
          await Banc667.settle(t, rounds: 6);
          zTake(t, 'portefeuille $role $n · Retirer');
          final Finder field = find.byType(TextField);
          if (field.evaluate().isNotEmpty) {
            lotdRequests.clear();
            final Finder go = find.text('Retirer').hitTestable();
            if (go.evaluate().isNotEmpty) {
              await t.tap(go.last);
              await Banc667.settle(t, rounds: 6);
            }
            zTake(t, 'portefeuille $role $n · confirmé');
          }
          await Banc667.close(t);
        });
        testWidgets('mes gains $role $n', (t) async {
          await Banc667(role: role, size: const Size(393, 3000), respond: r).pump(t, () => Pushed676(() => const MyEarningsScreen()), rounds: 12);
          zTake(t, 'gains $role $n');
          await Banc667.close(t);
        });
      }
      for (int tab = 0; tab < 4; tab++) {
        testWidgets('amis $role onglet $tab', (t) async {
          await Banc667(role: role, size: const Size(393, 3000), respond: friends676).pump(t, () => Pushed676(() => FriendsScreen(initialIndex: tab)), rounds: 12);
          zTake(t, 'amis $role $tab');
          await Banc667.close(t);
        });
      }
    }
  });
}
