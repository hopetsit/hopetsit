// 676 (ZOE) — choisir un candidat, le rendez-vous, le code, le retour, « Mes candidatures », Messages : mêmes textes, mêmes gestes
// et mêmes écritures que la 675, sous les 3 rôles (relevés ZDUMP comparés).
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/controllers/sitter_chat_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/repositories/chat_repository.dart';
import 'package:hopetsit/views/booking/booking_agreement_screen.dart';
import 'package:hopetsit/views/booking/handover/return_status667.dart';
import 'package:hopetsit/views/pet_owner/chat/chat_screen.dart';
import 'package:hopetsit/views/pet_owner/home/home_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/home/sitter_homescreen.dart';
import 'lotd_harness.dart';
import 'maquette676l_bench.dart';
import 'meet667_bench.dart';
import 'zoe676c_dump.dart';
import 'zoe676i_dates.dart';

const Fmt _haut = Fmt('haut', w: 393, h: 3200);
Map<String, dynamic> cand(String id, String name) => <String, dynamic>{
      'id': id, 'postId': 'p1', 'status': 'pending', 'createdAt': DateTime.now().toUtc().toIso8601String(), 'description': '',
      'startDate': jour676i(aVenir676i(jours: 5)), 'endDate': jour676i(aVenir676i(jours: 8)),
      'sitter': <String, dynamic>{'id': 's-$id', 'name': name, 'currency': 'EUR'},
      'pricing': <String, dynamic>{'totalPrice': 96, 'appliedRate': 5, 'unit': 'day', 'currency': 'EUR'},
    };
/// La même réservation telle que le serveur la rend (celle de `lBooking`).
Map<String, dynamic> zRaw(String service, Map<String, dynamic> x) {
  final String d = jour676i(aVenir676i(jours: 3));
  final bool walk = service == 'dog_walking';
  final Map<String, dynamic> b = <String, dynamic>{
    'id': lBookingId, '_id': lBookingId, 'date': '${d}T00:00:00.000Z', 'serviceDay': d, 'dayOnly': true, 'serviceType': service, 'duration': walk ? 60 : null,
    'owner': {'id': 'o1', 'name': 'Julie Martin'}, (walk ? 'walker' : 'sitter'): {'id': 'w1', 'name': 'Paul Mercier', 'currency': 'EUR'}, 'providerRole': walk ? 'walker' : 'sitter', 'petName': 'Rex',
    'pricing': {'basePrice': 24, 'commission': 6, 'platformFee': 6, 'totalPrice': 30, 'netPayout': 24, 'currency': 'EUR', 'commissionRate': 0.25},
    'createdAt': DateTime.now().toUtc().toIso8601String(), 'status': 'agreed', 'paymentStatus': 'pending', 'timeSlot': '10:00', ...x,
  };
  return <String, dynamic>{'booking': b, ...b};
}

Future<void> close(WidgetTester t) async {
  await t.pumpWidget(const SizedBox.shrink());
  await t.pump(const Duration(seconds: 30));
}

void main() {
  setUpAll(bSetUpAll);
  tearDown(bTearDown);
  tearDownAll(() => zSave('parcours'));

  testWidgets('choisir un candidat : une seule écriture, la bonne', (t) async {
    await t.runAsync(() => bSetUp('owner'));
    lotdResponder = (r) => r.method == 'GET' && r.url.path.contains('/applications') ? <String, dynamic>{'applications': <dynamic>[cand('a', 'Inès'), cand('b', 'Tom')]} : (r.method == 'GET' ? bEmpty : <String, dynamic>{'__status': 500, 'error': 'essai'});
    if (!Get.isRegistered<ApplicationsController>()) Get.put(ApplicationsController());
    await bPump(t, Builder(builder: (c) => Scaffold(body: TextButton(key: const Key('go'), onPressed: () => PostCandidatesSheet.show(context: c, postId: 'p1'), child: const Text('go')))), const Fmt('h', w: 393, h: 1400));
    await t.tap(find.byKey(const Key('go')));
    await bSettle(t, frames: 8);
    zTake(t, 'candidats');
    lotdRequests.clear();
    await t.tap(find.byKey(const Key('cand661_choose_a')));
    await bSettle(t, frames: 8);
    zTake(t, 'candidats : après Choisir');
    for (final String yes in <String>['Payer 96']) {
      final Finder f = find.textContaining(yes).hitTestable();
      if (f.evaluate().isNotEmpty) { await t.tap(f.last); await bSettle(t, frames: 6); }
    }
    zTake(t, 'candidats : confirmé');
    expect(lotdRequests.where((r) => r.path.endsWith('/respond')).length, 1);
    await close(t);
  });

  for (final String role in <String>['owner', 'sitter', 'walker']) {
    for (final (String n, Map<String, dynamic> x) in <(String, Map<String, dynamic>)>[
      ('à payer', <String, dynamic>{}),
      ('payée', <String, dynamic>{'status': 'paid', 'paymentStatus': 'paid', 'confirmationStatus': 'awaiting_start', 'handoverCode': '4821'}),
      ('en cours', <String, dynamic>{'status': 'paid', 'paymentStatus': 'paid', 'confirmationStatus': 'in_progress', 'handoverCode': '4821', 'serviceStartedAt': DateTime.now().toUtc().toIso8601String()}),
      ('rendu', <String, dynamic>{'status': 'paid', 'paymentStatus': 'paid', 'confirmationStatus': 'awaiting_confirmation', 'handoverCode': '4821', 'serviceEndedAt': DateTime.now().toUtc().toIso8601String()}),
      ('terminée', <String, dynamic>{'status': 'completed', 'paymentStatus': 'paid', 'confirmationStatus': 'confirmed'}),
      ('annulée', <String, dynamic>{'status': 'cancelled', 'paymentStatus': 'refunded'}),
    ]) {
      testWidgets('$role · rendez-vous $n', (t) async {
        await t.runAsync(() => bSetUp(role));
        final BookingModel b = lBooking(service: role == 'sitter' ? 'pet_sitting' : 'dog_walking', extra: x);
        lotdResponder = (r) => r.method == 'GET' ? (r.url.path.contains('/bookings/$lBookingId') && !r.url.path.endsWith('/price-summary') ? zRaw(role == 'sitter' ? 'pet_sitting' : 'dog_walking', x) : lServe(r, paymentStatus: '${x['paymentStatus'] ?? 'pending'}')) : <String, dynamic>{'__status': 500, 'error': 'essai'};
        await bPumpPushed(t, BookingAgreementScreen(booking: b), _haut);
        t.takeException();
        zTake(t, '$role rdv $n');
        await close(t);
        if (n == 'rendu' || n == 'terminée') {
          await t.runAsync(() => bSetUp(role));
          lotdResponder = lServe;
          await bPumpPushed(t, ReturnStatus667Screen(booking: b, role: role, confirmed: n == 'terminée'), _haut);
          zTake(t, '$role retour $n');
          await close(t);
        }
      });
    }
    testWidgets('$role · accueil et Messages', (t) async {
      await t.runAsync(() => bSetUp(role));
      if (role != 'owner') Get.put<SitterChatController>(SitterChatController(Get.find<ChatRepository>(), storage: Get.find<GetStorage>()));
      lotdResponder = (r) => r.url.path.endsWith('/conversations/list')
          ? <String, dynamic>{'conversations': <dynamic>[<String, dynamic>{'id': kConvId, 'lastMessage': 'Bonjour', 'unreadCount': 2, 'otherParty': <String, dynamic>{'id': 'peer', 'name': 'Ana Lopez', 'role': role == 'owner' ? 'sitter' : 'owner'}}]} : bEmpty;
      await bPumpPushed(t, role == 'owner' ? const ChatScreen() : const SitterChatScreen(), _haut, frames: 14);
      zTake(t, '$role messages');
      await close(t);
      await t.runAsync(() => bSetUp(role));
      lotdResponder = (r) => bEmpty;
      await bPumpPushed(t, role == 'owner' ? const HomeScreen() : const SitterHomescreen(), _haut, frames: 14);
      t.takeException();
      zTake(t, '$role accueil');
      await close(t);
    });
  }
}
