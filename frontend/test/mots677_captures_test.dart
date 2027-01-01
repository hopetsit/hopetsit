// 677 — images avant / après des écrans qui nomment le service et son lieu (gardien et propriétaire). Le fichier compile
// aussi sur l'arbre d'avant : il ne cite aucune fonction neuve.
//   MEET667=<dossier> flutter test test/mots677_captures_test.dart      (MEET667_SEUL=<texte> : une partie)
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/booking/booking_agreement_screen.dart';
import 'package:hopetsit/views/booking/handover/handover_action_sheet.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart';
import 'package:hopetsit/views/pet_owner/posts/my_posts_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart';
import 'package:hopetsit/views/pet_sitter/home/sitter_homescreen.dart';
import 'package:hopetsit/widgets/todo_card661.dart';

import 'lotd_harness.dart';
import 'maquette676l_bench.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';

const List<(String, double)> _tous = <(String, double)>[('fr', 375), ('fr', 320), ('de', 320), ('it', 320), ('ko', 320), ('ja', 320)];

Map<String, dynamic> _post(String id, String loc, bool chosen, {String service = 'pet_sitting', String pet = 'Rex'}) => <String, dynamic>{
      'id': id, 'postType': 'request', 'status': 'open', 'hidden': false, 'body': '', 'serviceTypes': <String>[service],
      'startDate': '${sDay(7)}T00:00:00.000Z', 'endDate': '${sDay(10)}T00:00:00.000Z', 'dayOnly': true, 'startDay': sDay(7), 'endDay': sDay(10),
      'createdAt': bIso(DateTime.now()), 'budget': 100, 'budgetCurrency': 'EUR',
      'serviceLocation': loc, 'placeChosen667': chosen,
      'location': <String, dynamic>{'city': 'Paris', 'lat': 48.88, 'lng': 2.32}, 'distanceKm655': 2,
      'owner': <String, dynamic>{'id': 'o-$id', 'name': 'Camille Durand', 'avatar': <String, dynamic>{'url': ph('camille')}},
      'petIds': <String>['p1'],
      'pets': <dynamic>[<String, dynamic>{'id': 'p1', 'petName': pet, 'category': 'dog', 'breed': 'Corgi', 'age': '3', 'avatar': <String, dynamic>{'url': ph('rex1')}}],
    };

Map<String, dynamic> _b(String role, String loc, {bool pet = true, String status = 'paid', String pay = 'paid', String conf = 'awaiting_start', int day = 7, int end = 10, String service = 'pet_sitting'}) {
  final Map<String, dynamic> m = <String, dynamic>{
    ...sBooking(kBookId, role: role, status: status, pay: pay, conf: conf, day: day, end: end),
    'serviceType': service, 'serviceLocation': loc.isEmpty ? null : loc, 'providerRole': 'sitter',
    'owner': <String, dynamic>{'id': role == 'owner' ? 'u-test' : kPeerId, 'name': 'Camille Durand', 'avatar': <String, dynamic>{'url': ph('camille')}},
    'sitter': <String, dynamic>{'id': role == 'owner' ? kPeerId : 'u-test', 'name': 'Léa Bernard', 'currency': 'EUR', 'avatar': <String, dynamic>{'url': ph('lea')}},
  };
  if (!pet) m['pets'] = <dynamic>[];
  return m;
}

Widget _page(Widget w) => Scaffold(body: SafeArea(child: SingleChildScrollView(padding: const EdgeInsets.all(12), child: w)));

Future<void> _close(WidgetTester t) async {
  await t.pumpWidget(const SizedBox.shrink());
  await t.pump(const Duration(seconds: 31));
  await bTearDown();
}

void _scene(String name, Future<void> Function(WidgetTester t, Fmt f) go, {double h = 900, List<(String, double)> on = _tous}) {
  for (final (String l, double w) in on) {
    final String n = '${name}_${l}_${w.toInt()}';
    if (bOnly.isNotEmpty && !n.contains(bOnly)) continue;
    testWidgets(n, (t) async {
      final Fmt f = Fmt(n, lang: l, w: w, h: h);
      await go(t, f);
      await bShot(t, n, f: f, checkGrey: false);
      await _close(t);
    });
  }
}

void main() {
  setUpAll(() async {
    await bSetUpAll();
    // Coréen et japonais : les polices du Mac, sous les noms de repli de l'app (sinon des carrés).
    for (final (String family, String file) in <(String, String)>[('Apple SD Gothic Neo', 'AppleSDGothicNeo.ttc'), ('Hiragino Sans', 'ヒラギノ角ゴシック W6.ttc')]) {
      final File f = File('/System/Library/Fonts/$file');
      if (!bWriting || !f.existsSync()) continue;
      await (FontLoader(family)..addFont(Future<ByteData>.value(ByteData.view(f.readAsBytesSync().buffer)))).load();
    }
  });

  _scene('1_demandes_gardien', (t, f) async {
    await t.runAsync(() => bSetUp('sitter'));
    await t.runAsync(() => GetStorage().write(StorageKeys.userProfile, <String, dynamic>{
          'id': 'u-test', '_id': 'u-test', 'name': 'Léa Bernard', 'role': 'sitter', 'city': 'Paris', 'mobile': '+33600000000', 'address': '1 rue du Test',
          'location': <String, dynamic>{'city': 'Paris', 'country': 'France', 'lat': 48.87, 'lng': 2.33},
        }));
    lotdResponder = (r) => r.url.path.contains('/posts')
        ? <String, dynamic>{'posts': <dynamic>[_post('a', 'at_sitter', true), _post('b', 'at_owner', true, pet: 'Milo'), _post('c', 'at_owner', false, pet: 'Nala')]}
        : bEmpty;
    await bPump(t, const SitterHomescreen(), f);
    await bSettle(t, frames: 6);
  }, h: 2300);

  _scene('2_demandes_proprietaire', (t, f) async {
    await t.runAsync(() => bSetUp('owner'));
    Map<String, dynamic> mine(Map<String, dynamic> p) => <String, dynamic>{...p, 'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille Durand'}};
    lotdResponder = (r) => r.url.path.contains('/posts')
        ? <String, dynamic>{'posts': <dynamic>[mine(_post('a', 'at_sitter', true)), mine(_post('b', 'at_owner', true, pet: 'Milo')), mine(_post('c', 'at_owner', false, pet: 'Nala'))]}
        : bEmpty;
    await bPumpPushed(t, const MyPostsScreen(), f);
    await bSettle(t, frames: 4);
  }, h: 1900);

  for (final String place in <String>['at_sitter', 'at_owner']) {
    _scene('3_publier_$place', (t, f) async {
      await t.runAsync(() => bSetUp('owner'));
      lotdResponder = (r) => lServe(r);
      await bPumpPushed(t, const PublishReservationRequestScreen(initialServiceType: 'pet_sitting'), f, frames: 10);
      await lFillSitting(t);
      lCtrl.selectServiceLocation(place);
      lCtrl.moreOpen661.value = true;
      await bSettle(t, frames: 3);
      await lTop(t);
    }, h: 3400, on: const <(String, double)>[('fr', 375), ('fr', 320), ('de', 320), ('it', 320)]);
  }

  _scene('4_candidats', (t, f) async {
    await t.runAsync(() => bSetUp('owner'));
    lotdResponder = (r) => r.url.path.contains('/applications')
        ? <String, dynamic>{'applications': <dynamic>[<String, dynamic>{...bApplication(startDay: sDay(7), endDay: sDay(10)), 'serviceLocation': 'at_owner'}]}
        : r.url.path.contains('/posts/')
            ? <String, dynamic>{'post': _post(kPostId, 'at_owner', true)}
            : bEmpty;
    if (!Get.isRegistered<ApplicationsController>()) Get.put(ApplicationsController(ownerRepository: Get.find<OwnerRepository>()));
    await bPump(t, Builder(builder: (c) => Scaffold(body: TextButton(key: const Key('go'), onPressed: () => PostCandidatesSheet.show(context: c, postId: kPostId), child: const Text('go')))), f);
    await t.tap(find.byKey(const Key('go')));
    await bSettle(t, frames: 8);
  }, h: 1000);

  for (final String role in <String>['owner', 'sitter']) {
    final Color c = AppColors.roleAccent(role);
    _scene('5_reservation_$role', (t, f) async {
      await t.runAsync(() => bSetUp(role));
      lotdResponder = (_) => bEmpty;
      Widget card(Map<String, dynamic> m) => BookingHubCard0812(booking: BookingModel.fromJson(m), role: role, accent: c, openDetail: (_) {});
      await bPump(
          t,
          _page(Column(children: <Widget>[
            card(_b(role, 'at_sitter')),
            card(_b(role, 'at_owner')),
            card(_b(role, '', pet: false)),
            card(_b(role, 'at_sitter', status: 'pending', pay: 'pending')),
          ])),
          f);
    }, h: 1900);

    _scene('6_chat_$role', (t, f) async {
      await t.runAsync(() => bSetUp(role));
      sServe(owner: role == 'owner', state: 'application_waiting_owner');
      final inner = lotdResponder!;
      lotdResponder = (r) {
        final Map<String, dynamic> m = inner(r);
        if (r.url.path.endsWith('/context0812')) {
          (m['context'] as Map<String, dynamic>).addAll(<String, dynamic>{'serviceLocation': role == 'owner' ? 'at_owner' : 'at_sitter', 'placeChosen667': true});
        }
        return m;
      };
      await bPump(t, sChat(role == 'owner'), f, frames: 10);
    }, h: 700);

    _scene('7_rendez_vous_$role', (t, f) async {
      await t.runAsync(() => bSetUp(role));
      final Map<String, dynamic> m = _b(role, 'at_owner');
      lotdResponder = (r) => r.url.path.endsWith('/bookings/$kBookId') ? <String, dynamic>{'booking': m} : bEmpty;
      await bPumpPushed(t, BookingAgreementScreen(booking: BookingModel.fromJson(m), viewerRole: role), f);
    }, h: 2000, on: const <(String, double)>[('fr', 375), ('fr', 320), ('de', 320), ('it', 320)]);
  }

  _scene('8_a_faire', (t, f) async {
    await t.runAsync(() => bSetUp('owner'));
    lotdResponder = (_) => bEmpty;
    final BookingModel b = BookingModel.fromJson(_b('owner', 'at_sitter', conf: 'awaiting_start', day: 0, end: 3));
    final Todo661? todo = pickTodo661(isOwner: true, bookings: <BookingModel>[b], applications: const []);
    expect(todo, isNotNull);
    await bPump(t, _page(TodoCard661(todo: todo!, role: 'owner')), f);
  }, h: 620);

  for (final bool pickup in <bool>[true, false]) {
    _scene('9_remise_sans_nom_${pickup ? 'debut' : 'retour'}', (t, f) async {
      await t.runAsync(() => bSetUp('sitter'));
      lotdResponder = (_) => bEmpty;
      final BookingModel b = BookingModel.fromJson(_b('sitter', 'at_sitter', pet: false, day: 0, end: 3, conf: pickup ? 'awaiting_start' : 'in_progress'));
      await bPump(t, Scaffold(body: Align(alignment: Alignment.bottomCenter, child: HandoverActionSheet(isPickup: pickup, accent: AppColors.sitterAccent, callName: 'Camille', booking: b, role: 'sitter'))), f);
    }, h: 1150);
  }

  _scene('10_mes_candidatures', (t, f) async {
    await t.runAsync(() => bSetUp('sitter'));
    lotdResponder = (r) => r.url.path.contains('/applications')
        ? <String, dynamic>{'applications': <dynamic>[
            <String, dynamic>{...sProviderApps().first, 'serviceLocation': 'at_sitter'},
            <String, dynamic>{...sProviderApps().first, 'id': '64b7f0a1c2d3e4f5a6b7c8ff', 'serviceLocation': 'at_owner', 'placeChosen667': true},
          ]}
        : bEmpty;
    await bPumpPushed(t, const MyApplications651Screen(role: 'sitter'), f);
  }, h: 1000);

  // Point 7 (BOB) — « Choisir à 108,00 € » (A, l'app) ou « Choisir Léa et payer · 108,00 € » (B, le site). Le texte B
  // n'existe que dans cet essai : l'app ne change pas.
  const Map<String, String> site = <String, String>{'fr': 'Choisir {name} et payer', 'de': '{name} wählen und bezahlen', 'es': 'Elegir a {name} y pagar', 'pt': 'Escolher {name} e pagar'};
  for (final String who in <String>['Léa', 'Marie-Christine']) {
    for (final bool b in <bool>[false, true]) {
      _scene('11_choisir_${who == 'Léa' ? 'lea' : 'long'}_${b ? 'B' : 'A'}', (t, f) async {
        await t.runAsync(() => bSetUp('owner'));
        lotdResponder = (r) => r.url.path.contains('/applications')
            ? <String, dynamic>{'applications': <dynamic>[bApplication(name: '$who Bernard', base: 90, fee: 18, startDay: sDay(7), endDay: sDay(10))]}
            : r.url.path.contains('/posts/')
                ? <String, dynamic>{'post': _post(kPostId, 'at_sitter', true)}
                : bEmpty;
        if (!Get.isRegistered<ApplicationsController>()) Get.put(ApplicationsController(ownerRepository: Get.find<OwnerRepository>()));
        await bPump(t, Builder(builder: (c) => Scaffold(body: TextButton(key: const Key('go'), onPressed: () => PostCandidatesSheet.show(context: c, postId: kPostId), child: const Text('go')))), f);
        if (b) {
          for (final MapEntry<String, Map<String, String>> e in Get.translations.entries) {
            if (e.key.startsWith(f.lang)) e.value['prix663_choose_at'] = '${site[f.lang]!.replaceAll('{name}', who)} · {price}';
          }
        }
        await t.tap(find.byKey(const Key('go')));
        await bSettle(t, frames: 8);
        for (final Element e in find.textContaining('108').evaluate()) {
          final RenderBox r = e.renderObject! as RenderBox;
          debugPrint('## ${f.name} ${(e.widget as Text).data} h=${r.size.height}');
        }
      }, h: 900, on: const <(String, double)>[('fr', 375), ('fr', 320), ('de', 320), ('es', 320), ('pt', 320)]);
    }
  }
}
