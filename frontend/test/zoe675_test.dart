// 675 (ZOE, 21/12) — défauts trouvés au contrôle avant publication.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/publish_reservation_request_controller.dart';
import 'package:hopetsit/utils/publish_draft600.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/views/profile/my_pets_screen.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'lotd_harness.dart';

const _pets = <String, dynamic>{
  'pets': <dynamic>[
    <String, dynamic>{'id': 'pA', '_id': 'pA', 'petName': 'Rex', 'category': 'dog'},
    <String, dynamic>{'id': 'pB', '_id': 'pB', 'petName': 'Mina', 'category': 'cat'},
  ],
};

void main() {
  setUpAll(() => initializeDateFormatting('fr'));
  setUp(() async {
    await lotdSetUp(role: 'owner');
    clearPublishDraft600();
    lotdResponder = (r) => r.url.path.contains('pets') ? _pets : const <String, dynamic>{};
  });
  tearDown(() async {
    PublishReservationRequestController.freshFix663 = null;
    await Get.deleteAll(force: true);
    Get.reset();
  });

  testWidgets('Mes animaux → publier depuis le 2e animal : lui seul est coché', (t) async {
    lotdPhone(t);
    await t.pumpWidget(lotdApp(const MyPetsScreen()));
    await lotdSettle(t, frames: 6);
    await t.ensureVisible(find.byKey(const ValueKey<String>('publish_for_pB')));
    await t.tap(find.byKey(const ValueKey<String>('publish_for_pB')));
    await lotdSettle(t, frames: 6);
    expect(Get.find<PublishReservationRequestController>().selectedPetIds, <String>['pB']);
  });

  testWidgets('Mes animaux ouvert DEPUIS le formulaire : retour au même formulaire, animal coché', (t) async {
    lotdPhone(t);
    await t.pumpWidget(lotdApp(const PublishReservationRequestScreen()));
    await lotdSettle(t, frames: 6);
    final form = Get.find<PublishReservationRequestController>();
    Get.to<void>(() => const MyPetsScreen());
    await lotdSettle(t, frames: 6);
    await t.ensureVisible(find.byKey(const ValueKey<String>('publish_for_pB')));
    await t.tap(find.byKey(const ValueKey<String>('publish_for_pB')));
    await lotdSettle(t, frames: 6);
    expect(find.byType(MyPetsScreen), findsNothing);
    expect(find.byType(PublishReservationRequestScreen), findsOneWidget);
    expect(form.isClosed, isFalse);
    expect(form.selectedPetIds, <String>['pB']);
    expect(t.takeException(), isNull);
  });

  testWidgets('position encore en route : l\'appui l\'attend au lieu d\'annoncer « il manque la ville »', (t) async {
    lotdPhone(t);
    final fix = Completer<Map<String, dynamic>?>();
    PublishReservationRequestController.freshFix663 = (_) => fix.future;
    await t.pumpWidget(lotdApp(const PublishReservationRequestScreen(initialPetId: 'pB')));
    await lotdSettle(t, frames: 6);
    final c = Get.find<PublishReservationRequestController>();
    c.selectServiceType('pet_sitting');
    c.startDate.value = DateTime.now().add(const Duration(days: 2));
    c.endDate.value = DateTime.now().add(const Duration(days: 3));
    c.budgetController.text = '40';
    c.onBudgetChanged('40');
    c.cityController.clear();
    await lotdSettle(t);
    expect(c.missingAll661, <String>['city']);
    await t.tap(find.byKey(const Key('dem661_publish')));
    await t.pump(const Duration(milliseconds: 200));
    expect(c.triedSubmit661.value, isFalse);
    fix.complete(<String, dynamic>{'latitude': 48.86, 'longitude': 2.34, 'city': 'Paris', 'postalCode': '75001'});
    await lotdSettle(t, frames: 8);
    expect(lotdRequests.where((r) => r.method == 'POST' && r.path.endsWith('/posts')), hasLength(1));
    await t.pump(const Duration(seconds: 20));
  });

  group('gardien', () {
  setUp(() => lotdSetUp(role: 'sitter'));
  testWidgets('Portefeuille : historique en panne = solde toujours visible', (t) async {
    lotdPhone(t);
    var down = true;
    lotdResponder = (r) {
      if (r.url.path.endsWith('/wallet/transactions')) {
        if (down) return <String, dynamic>{'__status': 500, 'error': 'x'};
        return <String, dynamic>{
          'transactions': <dynamic>[
            for (final (id, w) in <(String, bool?)>[('aaaaaaaa1', true), ('bbbbbbbb2', null), ('cccccccc3', false)])
              <String, dynamic>{
                'id': id, 'type': 'credit_booking', 'status': 'completed', 'amount': 10, 'currency': 'EUR',
                'bookingId': id, 'serviceType': 'pet_sitting', 'createdAt': '2026-12-20T10:00:00.000Z',
                'meta': <String, dynamic>{if (w != null) 'withdrawable': w},
              },
          ],
        };
      }
      if (r.url.path.endsWith('/wallet')) return <String, dynamic>{'balance': 124.5, 'currency': 'EUR'};
      return const <String, dynamic>{};
    };
    await t.pumpWidget(lotdApp(const WalletScreen()));
    await lotdSettle(t, frames: 12);
    expect(find.textContaining('124,50'), findsOneWidget);
    await t.scrollUntilVisible(find.text('common_retry'.tr).hitTestable(), 200, scrollable: find.byType(Scrollable).first);
    expect(find.text('Chargement impossible'), findsOneWidget);
    down = false;
    await t.tap(find.text('common_retry'.tr));
    await lotdSettle(t, frames: 12);
    // Crédit réel, ou ancien crédit sans marque (le serveur le compte aussi) : « Solde crédité ».
    expect(find.text('Solde crédité', skipOffstage: false), findsNWidgets(2));
    expect(find.text('Réservation · historique', skipOffstage: false), findsOneWidget);
    expect(t.takeException(), isNull);
  });
  });
}
