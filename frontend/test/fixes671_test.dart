// 671 (20/12/2026, Daniel : « sans aucun défaut, ni petit ni grand ») — un test par défaut relevé par ZOE sur la 670.
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/chat_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/dates620.dart';
import 'package:hopetsit/utils/note671.dart';
import 'package:hopetsit/utils/slot663.dart' show hoursText671;
import 'package:hopetsit/views/booking/widgets/booking667_kit.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand655.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/widgets/pub662_kit.dart';
import 'package:hopetsit/views/service_provider/service_provider_detail_screen.dart';

import 'meet667_bench.dart';
import 'meet667_serve.dart';

Finder _k(String s) => find.byKey(Key(s));
Map<String, dynamic> _ctx(String state, {bool owner = true}) => <String, dynamic>{
      'conversationId': 'x',
      'context': <String, dynamic>{
        'state': state, 'viewerSide': owner ? 'owner' : 'provider', 'bookingId': 'b1', 'applicationId': 'a1', 'serviceType': 'pet_sitting',
        'petNames': <String>['Yuki'], 'price': <String, dynamic>{'amount': 21.6, 'currency': 'EUR'},
        'others': 2, 'slot': <String, dynamic>{'startDay': sDay(1), 'endDay': sDay(2)},
      },
    };

void main() {
  // 676 (lot I) — GetStorage ouvert ICI, dans le vrai temps. Sinon le premier test qui le touche le crée dans le
  // temps factice de `testWidgets` : son ouverture (une minuterie de 0 s) reste en attente, « A Timer is still pending ».
  setUpAll(() async => GetStorage.init());
  tearDown(() async => bTearDown());

  for (final (String state, String? label) in <(String, String?)>[
    ('booking_waiting_payment', 'Total à payer'), ('booking_paid', 'Total payé'), ('booking_done', 'Total payé'), ('booking_closed', null),
  ]) {
    testWidgets('M · chat, $state : ${label ?? 'aucun total'}', (WidgetTester t) async {
      await t.runAsync(() => bSetUp('owner'));
      sServe(owner: true, more: (String p, String m) => p.endsWith('/context0812') ? _ctx(state) : <String, dynamic>{});
      await bPump(t, sChat(true), kClair, frames: 14);
      if (_k('chat667_price').evaluate().isEmpty) {
        await t.tap(_k('chat667_chevron'));
        await bSettle(t);
      }
      expect(_k('chat667_price'), label == null ? findsNothing : findsOneWidget);
      if (label != null) expect(find.textContaining('$label\u00A0: 21,60'), findsOneWidget);
    });
  }

  testWidgets('N · fiche ouverte de l\'accueil (« Disponible » traduit) : pas de carte de réservation ; vrai état : carte', (WidgetTester t) async {
    for (final (String status, bool card) in <(String, bool)>[('Disponible', false), ('Verfügbar', false), ('', false), ('pending', true), ('Paid', true)]) {
      expect(ServiceProviderDetailScreen.hasBooking671(status, null), card, reason: status);
    }
    expect(BookingModel, isNotNull);
  });

  testWidgets('D · citation rendue en revenant dans le fil quitté avant l\'échec', (WidgetTester t) async {
    await t.runAsync(() => bSetUp('owner'));
    bool down = false;
    sServe(owner: true, more: (String p, String m) => down && m == 'POST' && p.contains('/messages') ? <String, dynamic>{'__status': 500, 'error': 'x'} : <String, dynamic>{});
    await bPump(t, sChat(true), kClair, frames: 14);
    final ChatController c = Get.find<ChatController>();
    final m = c.currentChatMessages.first;
    c.replyTarget.value = m;
    c.messageController.text = 'Ma réponse';
    down = true;
    final String id = c.currentChatId.value;
    await t.runAsync(() async {
      final Future<void> f = c.sendMessage();
      c.currentChatId.value = 'autre-fil'; // la personne a déjà ouvert un autre chat
      await f;
    });
    expect(c.replyTarget.value, isNull, reason: 'jamais dans un autre fil');
    down = false;
    await t.runAsync(() => c.loadChatMessages(id));
    expect(c.replyTarget.value?.id, m.id);
    await t.pumpWidget(const SizedBox());
    await t.pump(const Duration(seconds: 12));
  });

  test('S2 · note : virgule en français, point en anglais', () {
    expect(note671(4.5, lang: 'fr'), '4,5');
    expect(note671(5, lang: 'de'), '5,0');
    expect(note671(4.5, lang: 'en'), '4.5');
  });

  test('S7 · prestataire sans tarif : on peut lui demander ce que son métier permet', () {
    const TargetProvider620 w = TargetProvider620(id: 'w', role: 'walker'), g = TargetProvider620(id: 's', role: 'sitter');
    expect(w.offers('dog_walking'), isTrue);
    expect(w.offers('pet_sitting'), isFalse);
    expect(g.offers('pet_sitting'), isTrue);
    expect(g.offers('dog_walking'), isFalse);
    const TargetProvider620 visits = TargetProvider620(id: 's', role: 'sitter', rateVisit: 12);
    expect(visits.offers('pet_sitting'), isFalse, reason: 'un tarif posé : seul ce qu\'il propose');
  });

  test('S10 · carte des candidats : maison, étiquette et chaque bulle entières dans 358 × 120', () {
    double mx(double v) => (v + 180) / 360 * 256;
    double my(double v) {
      final double s = math.sin(v * math.pi / 180);
      return (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * 256;
    }
    for (final List<(double, double)> at in <List<(double, double)>>[
      <(double, double)>[(48.887, 2.31), (48.850, 2.30), (48.851, 2.33)], <(double, double)>[(48.8586, 2.2945)], <(double, double)>[(48.40, 2.70), (49.1, 1.9)],
    ]) {
      final List<CandPin655> pins = <CandPin655>[for (final (double a, double b) in at) CandPin655(id: '$a', lat: a, lng: b, label: '126 €', role: 'sitter')];
      final f = fitCandMap671(homeLat: 48.8584, homeLng: 2.2945, pins: pins, w: 358, h: 120);
      final double k = math.pow(2, f.zoom).toDouble();
      void inside(double lat, double lng, double up, double down) {
        final double x = (mx(lng) - mx(f.lng)) * k + 179, y = (my(lat) - my(f.lat)) * k + 60;
        expect(x - 46, greaterThanOrEqualTo(-0.5));
        expect(x + 46, lessThanOrEqualTo(358.5));
        expect(y - up, greaterThanOrEqualTo(-0.5), reason: '$at');
        expect(y + down, lessThanOrEqualTo(120.5), reason: '$at');
      }
      inside(48.8584, 2.2945, 66, 10);
      for (final (double a, double b) in at) {
        inside(a, b, 44, 6);
      }
    }
  });

  testWidgets('X17 · service pas proposé : fond à sa vraie teinte, aucun voile, aucun gris', (WidgetTester t) async {
    for (final Color c in <Color>[P662.service('pet_sitting'), P662.service('dog_walking')]) {
      late BuildContext at;
      await t.pumpWidget(MaterialApp(home: Scaffold(body: Builder(builder: (BuildContext x) {
        at = x;
        return ServiceTile662(label: 'Garde', icon: (Color i) => Icon(Icons.home, color: i), color: c, selected: false, onTap: null);
      }))));
      final BoxDecoration d = t.widget<AnimatedContainer>(find.byType(AnimatedContainer).first).decoration! as BoxDecoration;
      expect(d.color, P662.pale(at, c));
      expect(find.byType(Opacity), findsNothing);
      for (final Color x in <Color>[d.color!, t.widget<Text>(find.text('Garde')).style!.color!, t.widget<Icon>(find.byIcon(Icons.home)).color!]) {
        final List<double> v = <double>[x.r, x.g, x.b]..sort();
        expect((v.last - v.first) * 255, greaterThan(8), reason: '$x');
      }
    }
  });

  test('X23 · heures du fil écrites comme partout', () {
    String say(String a, String b, String l) => hoursText671(a, b, l).replaceAll(RegExp('[\u00A0\u2060\u200B\u202F]'), ' ').replaceAll(RegExp(r'\s*–\s*'), '–');
    expect(say('10:00', '11:00', 'fr'), '10 h–11 h');
    expect(say('09:30', '', 'fr'), '9 h 30');
    expect(say('10:00', '11:00', 'en'), '10:00 AM–11:00 AM');
  });

  for (final double w in <double>[320, 360, 375, 393, 430]) {
    for (final double k in <double>[1, 1.3]) {
      testWidgets('X25 · « Paiements et factures » jamais coupé dans un mot · $w × $k', (WidgetTester t) async {
        t.view
          ..physicalSize = Size(w, 800)
          ..devicePixelRatio = 1;
        addTearDown(t.view.reset);
        for (final String label in <String>['Paiements et factures', 'Zahlungen und Rechnungen', 'Payments and invoices', '결제 및 영수증']) {
          await t.pumpWidget(MaterialApp(home: MediaQuery(data: MediaQueryData(size: Size(w, 800), textScaler: TextScaler.linear(k)), child: Scaffold(body: ResaHeader667(role: 'walker', title: 'Mes réservations', pill: ResaHeaderPill667(icon: Icons.receipt_long_rounded, label: label, onTap: () {}))))));
          expect(t.takeException(), isNull);
          final Text shown = t.widget<Text>(find.descendant(of: find.byType(ResaHeaderPill667), matching: find.byType(Text)));
          expect(shown.data!.replaceAll('\n', ' '), label);
          for (final String line in shown.data!.split('\n')) {
            expect(label.contains(line), isTrue);
          }
          if (shown.data!.contains('\n')) expect(shown.softWrap, isFalse);
        }
      });
    }
  }
}
