// 668 — « Les gardiens / promeneurs les plus proches » après « Demande
// publiée » : mêmes prix que la réservation directe.
//   NEAR668_FIXTURE=<fichier.json> : écrit les corps envoyés par l'app, relus
//     par backend/tests/nearPrice668.test.js (vrai serveur, base en mémoire).
//   MEET667=<dossier> : planches.
import 'dart:convert';
import 'dart:io';

import 'package:firebase_messaging/firebase_messaging.dart' show AuthorizationStatus;
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/quick_request649.dart' show Published649;
import 'package:hopetsit/controllers/send_request_controller.dart';
import 'package:hopetsit/localization/v565/near668_i18n.dart';
import 'package:hopetsit/localization/v565/roles677_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/services/live_map_service.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/direct_estimate668.dart';
import 'package:hopetsit/views/guest/near668.dart';
import 'package:hopetsit/views/guest/near668_data.dart';
import 'package:hopetsit/views/guest/published649_screen.dart';
import 'package:hopetsit/views/meet667/book_now667.dart';
import 'package:hopetsit/views/service_provider/send_request_screen.dart';

import 'lotd_harness.dart';
import 'meet667_bench.dart';

Finder k(String s) => find.byKey(ValueKey<String>(s));
String oid(int n) => 'aaaaaaaaaaaaaaaaaaaaaa${n.toString().padLeft(2, '0')}';
const String kP1 = 'bbbbbbbbbbbbbbbbbbbbbb01', kP2 = 'bbbbbbbbbbbbbbbbbbbbbb02';

final DateTime _now = DateTime.now();
DateTime dayIn(int n) => DateTime(_now.year, _now.month, _now.day + n);
double r2(double v) => (v * 100).round() / 100;

/// Un cas d'argent : la demande, et ce que le serveur répond pour elle
/// (service seul ; le serveur réel confirme ces montants dans jest).
class Case {
  const Case(this.name, this.wish, this.service, {this.extra = 0});
  final String name;
  final DirectWish668 Function() wish;
  final double service;
  final double extra;
  double get net => r2(service + extra);
  double get fee => r2(net * 0.2);
  double get total => r2(net + fee);
}

final List<Case> kCases = <Case>[
  Case('garde, 2 jours, sans heure', () => DirectWish668(service: 'pet_sitting', startDate: dayIn(10), endDate: dayIn(12), petIds: const <String>[kP1]), 66.66),
  Case('garde, 2 jours, 2 animaux', () => DirectWish668(service: 'pet_sitting', startDate: dayIn(10), endDate: dayIn(12), petIds: const <String>[kP1, kP2]), 66.66, extra: 5),
  Case('garde avec heures, 2 jours et 9 h', () => DirectWish668(service: 'pet_sitting', startDate: dayIn(10), endDate: dayIn(12), startTime: const TimeOfDay(hour: 9, minute: 0), endTime: const TimeOfDay(hour: 18, minute: 0), petIds: const <String>[kP1]), 99.99),
  Case('garderie 9 h – 18 h', () => DirectWish668(service: 'day_care', startDate: dayIn(10), endDate: dayIn(10), startTime: const TimeOfDay(hour: 9, minute: 0), endTime: const TimeOfDay(hour: 18, minute: 0), petIds: const <String>[kP1]), 33.33),
  Case('promenade 1 h', () => DirectWish668(service: 'dog_walking', startDate: dayIn(10), startTime: const TimeOfDay(hour: 10, minute: 0), walkMinutes: 60, petIds: const <String>[kP1]), 14.5),
  Case('promenade 3 h, 2 animaux', () => DirectWish668(service: 'dog_walking', startDate: dayIn(10), startTime: const TimeOfDay(hour: 10, minute: 0), walkMinutes: 180, petIds: const <String>[kP1, kP2]), 43.5, extra: 5),
];

Map<String, dynamic> sitter(int n, {double? km, double daily = 33.33, double visit = 0, String cur = 'EUR', double avg = 0, int reviews = 0, String name = ''}) => <String, dynamic>{
      'id': oid(n), 'name': name.isEmpty ? 'Léa$n B.' : name, 'dailyRate': daily, 'visitRate': visit, 'extraPetRate': 5, 'currency': cur,
      if (km != null) 'distance': km.toStringAsFixed(2), 'averageRating': avg, 'reviewsCount': reviews,
      'avatar': <String, dynamic>{'url': n <= 2 ? ph('lea') : ''}, 'location': <String, dynamic>{'city': 'Paris', 'coordinates': <double>[2.35, 48.85]},
    };
Map<String, dynamic> walker(int n, {double? km, double hour = 14.5, String cur = 'EUR'}) => <String, dynamic>{
      'id': oid(n), 'name': 'Paul$n M.', 'extraPetRate': 5, 'currency': cur,
      'walkRates': <dynamic>[if (hour > 0) <String, dynamic>{'durationMinutes': 60, 'basePrice': hour, 'enabled': true, 'currency': cur}],
      if (km != null) 'distance': km.toStringAsFixed(2), 'averageRating': 4.8, 'reviewsCount': 12,
      'avatar': <String, dynamic>{'url': ''}, 'location': <String, dynamic>{'city': 'Paris', 'coordinates': <double>[2.35, 48.85]},
    };

void main() {
  setUpAll(bSetUpAll);
  final List<String> events = <String>[];
  late List<Map<String, dynamic>> people;
  final List<Map<String, dynamic>> asks = <Map<String, dynamic>>[];
  String cur = 'EUR';
  Case? money;
  bool netDown = false, priceDown = false;
  List<Map<String, dynamic>> pets = <Map<String, dynamic>>[];

  Map<String, dynamic> pet(String id, String name) => <String, dynamic>{'id': id, '_id': id, 'petName': name, 'breed': '', 'category': 'dog'};

  setUp(() {
    events.clear();
    asks.clear();
    cur = 'EUR';
    money = kCases.first;
    netDown = priceDown = false;
    people = <Map<String, dynamic>>[];
    pets = <Map<String, dynamic>>[pet(kP1, 'Rex'), pet(kP2, 'Mina')];
    funnelSink654 = (String n, String p) => events.add('$p $n');
  });
  tearDown(() async {
    funnelSink654 = null;
    Near668.onForTests = null;
    await bTearDown();
  });

  void serve() {
    lotdResponder = (req) {
      final String p = req.url.path;
      if (p.endsWith('/nearby') && netDown) return <String, dynamic>{'__status': 503};
      if (p.endsWith('/sitters/nearby')) return <String, dynamic>{'sitters': people};
      if (p.endsWith('/walkers/nearby')) return <String, dynamic>{'walkers': people};
      if (p.endsWith('/blocks')) return <String, dynamic>{'blocks': <dynamic>[<String, dynamic>{'id': 'b', 'blocked': <String, dynamic>{'id': oid(90), 'name': 'X'}}]};
      if (p.endsWith('/pricing/commission-rate')) return <String, dynamic>{'commissionRate': 0.2};
      if (p.endsWith('/pricing/estimate')) {
        if (priceDown) return <String, dynamic>{'__status': 503};
        final Map<String, dynamic> b = jsonDecode(req.body) as Map<String, dynamic>;
        asks.add(b);
        final Case c = money!;
        final bool two = (b['petCount'] as num) > 1;
        final double net = two ? c.net : c.service, fee = r2(net * 0.2);
        return <String, dynamic>{
          'direct': true, 'rateSource': 'direct', 'indicative': false, 'quantity': 2, 'unit': 'day', 'unitRate': 33.33,
          'unitTotal': c.service, 'commission': fee, 'ownerTotal': r2(net + fee), 'providerTotal': net, 'commissionRate': 0.2, 'currency': cur,
          'extraPets': two ? <String, dynamic>{'count': 1, 'rate': c.extra, 'total': c.extra} : null,
        };
      }
      if (p.contains('/pets')) return <String, dynamic>{'pets': pets, 'count': pets.length};
      if (p.endsWith('/users/me/profile')) {
        return <String, dynamic>{'profile': <String, dynamic>{'id': 'u-test', 'name': 'Camille', 'role': 'owner', 'mobile': '612345678', 'countryCode': '+33', 'address': '1 rue de Paris', 'city': 'Paris'}};
      }
      if (p.endsWith('/bookings') && req.method == 'POST') return <String, dynamic>{'booking': <String, dynamic>{'id': 'b-new'}};
      if (p.contains('/sitters/aaaa')) return <String, dynamic>{'sitter': sitter(1, cur: cur)};
      if (p.contains('/walkers/aaaa')) return <String, dynamic>{'walker': walker(1, cur: cur)};
      return bEmpty;
    };
  }

  Future<void> open(WidgetTester t, DirectWish668 w, {Fmt f = kClair, bool ask = false, double? lat = 48.85, double? lng = 2.35, String postId = 'p1'}) async {
    await t.runAsync(() => bSetUp('owner'));
    serve();
    await bPumpPushed(
      t,
      Published649Screen(
        done: Published649(
          postId: postId, notified: 7, service: w.service, accountCreated: true, city: 'Paris', country: 'FR', phoneCountry: 'FR',
          near: NearRequest668(wish: w, postId: postId, lat: lat, lng: lng),
        ),
        statusReader: () async => ask ? AuthorizationStatus.notDetermined : AuthorizationStatus.authorized,
      ),
      f,
      frames: 12,
    );
  }

  Future<void> tapOn(WidgetTester t, Finder f) async {
    await t.ensureVisible(f);
    await t.pump(const Duration(milliseconds: 300));
    await t.tap(f);
    await bSettle(t, frames: 12);
  }

  Future<void> end(WidgetTester t) async {
    await t.pumpWidget(const SizedBox.shrink());
    await Get.delete<LiveMapService>(force: true);
    for (int i = 0; i < 4; i++) {
      await t.pump(const Duration(seconds: 10));
    }
  }

  List<String> shownIds(WidgetTester t) => <String>[
        for (final NearCard668 c in t.widgetList<NearCard668>(find.byType(NearCard668, skipOffstage: false))) c.provider.id,
      ];

  final List<Map<String, dynamic>> fixture = <Map<String, dynamic>>[];
  tearDownAll(() {
    final String out = Platform.environment['NEAR668_FIXTURE'] ?? '';
    if (out.isNotEmpty) File(out).writeAsStringSync(const JsonEncoder.withIndent(' ').convert(fixture));
  });

  group('PRIX : carte = récapitulatif = réservation', () {
    for (final String c in <String>['EUR', 'USD']) {
      for (final Case x in kCases) {
        testWidgets('${x.name}, $c', (t) async {
          cur = c;
          money = x;
          final DirectWish668 w = x.wish();
          people = <Map<String, dynamic>>[w.walk ? walker(1, km: 1.2, cur: c) : sitter(1, km: 1.2, cur: c)];
          await open(t, w);
          final String want = CurrencyHelper.format(c, x.total);
          expect(t.widget<Text>(k('near668_price_${oid(1)}')).data, want, reason: 'la carte');
          expect(asks, hasLength(1));
          final Map<String, dynamic> cardAsk = asks.single;
          expect(cardAsk['direct'], true);
          expect(cardAsk['providerId'], oid(1));
          expect(cardAsk['providerRole'], w.walk ? 'walker' : 'sitter');

          await tapOn(t, k('near668_book_${oid(1)}'));
          expect(find.byType(SendRequestScreen), findsOneWidget);
          final SendRequestController s = Get.find<SendRequestController>(tag: 'send_request_${oid(1)}');
          expect(s.selectedServiceType.value, w.service);
          expect(s.startDate.value, w.startDate);
          expect(s.startTime.value, w.startTime);
          expect(s.selectedPetIds, w.petIds);
          if (w.walk) expect(s.selectedDuration.value, '${w.walkMinutes}');
          expect(find.text(want, skipOffstage: false), findsWidgets, reason: 'le récapitulatif');
          expect(asks.last, cardAsk, reason: 'la même question, donc le même prix');
          expect(find.text('À confirmer'), findsNothing);

          // L'accueil, 500 ms après l'envoi, pose une carte Google (vue native
          // absente du banc) : on s'arrête juste avant.
          await t.ensureVisible(find.text('Envoyer la demande'));
          await t.pump(const Duration(milliseconds: 300));
          await t.tap(find.text('Envoyer la demande'));
          for (int i = 0; i < 12 && !lotdRequests.any((r) => r.method == 'POST' && r.path.endsWith('/bookings')); i++) {
            await t.pump(const Duration(milliseconds: 20));
          }
          final List<LotdRequest> sent = lotdRequests.where((r) => r.method == 'POST' && r.path.endsWith('/bookings')).toList();
          expect(sent, hasLength(1), reason: 'rien d\'autre à remplir');
          final Map<String, dynamic> b = sent.single.body!;
          expect(b['petIds'], w.petIds);
          expect(b['serviceType'], w.service);
          expect(b['serviceDay'], cardAsk['startDay']);
          expect(b['endDay'], cardAsk['endDay']);
          expect(b['dayOnly'], cardAsk['dayOnly']);
          expect(b['extraPet667'] == true, x.extra > 0);
          fixture.add(<String, dynamic>{'name': x.name, 'cur': c, 'role': w.providerRole, 'shown': x.total, 'estimate': cardAsk, 'booking': b});
          expect(t.takeException(), isNull);
          await end(t);
        });
      }
    }
  });

  group('qui est montré', () {
    testWidgets('3 cartes, du plus proche au plus loin (pas les mis en avant), puis « Voir plus » ; pas un bloqué', (t) async {
      people = <Map<String, dynamic>>[
        sitter(5, km: 22), sitter(4, km: 9), sitter(90, km: 0.1), sitter(1, km: 0.4), sitter(3, km: 5.2), sitter(2, km: 2.1), sitter(6), sitter(4, km: 9),
      ];
      await open(t, kCases.first.wish());
      expect(find.text('Les gardiens les plus proches'), findsOneWidget);
      expect(shownIds(t), <String>[oid(1), oid(2), oid(3)]);
      expect(asks, hasLength(3), reason: 'un prix par carte affichée seulement');
      expect(events, contains('/app/demande-publiee app_proches_vu_gardien'));
      final LotdRequest q = lotdRequests.singleWhere((r) => r.path.endsWith('/sitters/nearby'));
      expect(q.query['lat'], '48.85');
      expect(q.query['lng'], '2.35');
      await tapOn(t, k('near668_more'));
      expect(shownIds(t), <String>[oid(1), oid(2), oid(3), oid(4), oid(5), oid(6)]);
      expect(k('near668_more'), findsNothing);
      expect(find.text('Paris', skipOffstage: false), findsWidgets, reason: 'sans distance : la ville');
      await end(t);
    });
    testWidgets('promenade : des promeneurs ; mesure avec le rôle ; carte = profil', (t) async {
      money = kCases[4];
      people = <Map<String, dynamic>>[walker(1, km: 1.2)];
      final prev = openProviderProfile667;
      final List<String> opened = <String>[];
      openProviderProfile667 = (String id, String role) async => opened.add('$role $id');
      addTearDown(() => openProviderProfile667 = prev);
      await open(t, kCases[4].wish());
      expect(lotdRequests.where((r) => r.path.endsWith('/sitters/nearby')), isEmpty);
      expect(find.text('Les promeneurs les plus proches'), findsOneWidget);
      expect(find.textContaining('4,8 (12)'), findsOneWidget);
      await tapOn(t, find.text('Paul1'));
      expect(opened, <String>['walker ${oid(1)}']);
      await tapOn(t, k('near668_book_${oid(1)}'));
      expect(events, containsAll(<String>['/app/demande-publiee app_proches_vu_promeneur', '/app/demande-publiee app_proches_reserver_promeneur']));
      await end(t);
    });
    testWidgets('sans note : aucune note ; sans tarif : « Tarif à venir » et la fiche', (t) async {
      people = <Map<String, dynamic>>[sitter(1, km: 1, daily: 0)];
      await open(t, kCases.first.wish());
      expect(find.byIcon(Icons.star_rounded), findsNothing);
      expect(find.text('Tarif à venir'), findsOneWidget);
      expect(asks, isEmpty);
      expect(k('near668_book_${oid(1)}'), findsNothing);
      expect(k('near668_see_${oid(1)}'), findsOneWidget);
      await end(t);
    });
    testWidgets('prix injoignable : « Prix à confirmer », jamais un montant', (t) async {
      people = <Map<String, dynamic>>[sitter(1, km: 1)];
      priceDown = true;
      await open(t, kCases.first.wish());
      expect(find.text('Prix à confirmer'), findsOneWidget);
      expect(find.textContaining('€'), findsNothing);
      await end(t);
    });
    testWidgets('garderie sans heures, demande sans dates : pas de montant supposé', (t) async {
      people = <Map<String, dynamic>>[sitter(1, km: 1)];
      await open(t, DirectWish668(service: 'day_care', startDate: dayIn(4)));
      expect(find.text('Prix selon tes heures'), findsOneWidget);
      expect(asks, isEmpty);
      await end(t);
      await open(t, DirectWish668(service: 'pet_sitting'));
      expect(find.text('Prix selon tes dates'), findsOneWidget);
      await end(t);
    });
    testWidgets('visites : prix d\'UNE visite, la fiche au lieu d\'une garde', (t) async {
      people = <Map<String, dynamic>>[sitter(1, km: 1, visit: 12), sitter(2, km: 2)];
      money = const Case('visite', _none, 12);
      await open(t, DirectWish668(service: 'home_visit', startDate: dayIn(4), endDate: dayIn(9)));
      expect(t.widget<Text>(k('near668_price_${oid(1)}')).data, CurrencyHelper.format('EUR', 14.4));
      expect(find.text('par visite, frais compris'), findsOneWidget);
      expect(asks.single['startDay'], asks.single['endDay']);
      expect(find.text('Tarif à venir'), findsOneWidget);
      expect(find.text('Réserver'), findsNothing);
      await end(t);
    });
  });

  group('jamais un écran vide ou bloqué', () {
    Future<void> nothing(WidgetTester t) async {
      expect(k('near668'), findsNothing);
      expect(find.byKey(const Key('need649_done_title')), findsOneWidget);
      expect(find.byKey(const Key('need649_notif_cta')), findsOneWidget);
      expect(events.where((e) => e.contains('proches')), isEmpty);
      expect(t.takeException(), isNull);
      await end(t);
    }

    testWidgets('personne', (t) async {
      await open(t, kCases.first.wish(), ask: true);
      await nothing(t);
    });
    testWidgets('réseau coupé', (t) async {
      people = <Map<String, dynamic>>[sitter(1, km: 1)];
      netDown = true;
      await open(t, kCases.first.wish(), ask: true);
      await nothing(t);
    });
    testWidgets('lieu inconnu', (t) async {
      people = <Map<String, dynamic>>[sitter(1, km: 1)];
      await open(t, kCases.first.wish(), ask: true, lat: null, lng: null);
      expect(lotdRequests.where((r) => r.path.endsWith('/nearby')), isEmpty, reason: 'jamais la position du téléphone');
      await nothing(t);
    });
    testWidgets('coupe-circuit', (t) async {
      people = <Map<String, dynamic>>[sitter(1, km: 1)];
      Near668.onForTests = false;
      await open(t, kCases.first.wish(), ask: true);
      expect(lotdRequests.where((r) => r.path.endsWith('/nearby')), isEmpty);
      await nothing(t);
    });
    testWidgets('lieu relu sur la demande publiée', (t) async {
      people = <Map<String, dynamic>>[sitter(1, km: 1)];
      await t.runAsync(() => bSetUp('owner'));
      serve();
      final base = lotdResponder!;
      lotdResponder = (req) => req.url.path.endsWith('/posts/by-id/p1')
          ? <String, dynamic>{'post': <String, dynamic>{'id': 'p1', 'location': <String, dynamic>{'city': 'Dallas', 'lat': 32.7, 'lng': -96.8}}}
          : base(req);
      late List<NearProvider668> l;
      await t.runAsync(() async => l = await loadNear668(NearRequest668(wish: kCases.first.wish(), postId: 'p1')));
      expect(l, hasLength(1));
      expect(lotdRequests.singleWhere((r) => r.path.endsWith('/sitters/nearby')).query['lat'], '32.7');
    });
    testWidgets('la question des notifications reste visible sans défiler, avant la liste', (t) async {
      people = <Map<String, dynamic>>[for (int i = 1; i < 9; i++) sitter(i, km: i.toDouble())];
      await open(t, kCases.first.wish(), ask: true, f: kFr320);
      expect(t.getRect(find.byKey(const Key('need649_notif_cta'))).bottom, lessThanOrEqualTo(640));
      expect(t.getTopLeft(find.byKey(const Key('need649_notif_card'))).dy, lessThan(t.getTopLeft(k('near668')).dy));
      await end(t);
    });
  });

  group('formulaire', () {
    testWidgets('nouveau compte sans animal : l\'animal ajouté apparaît au retour', (t) async {
      people = <Map<String, dynamic>>[sitter(1, km: 1)];
      pets = <Map<String, dynamic>>[];
      await open(t, DirectWish668(service: 'pet_sitting', startDate: dayIn(10), endDate: dayIn(12)));
      await tapOn(t, k('near668_book_${oid(1)}'));
      final SendRequestController s = Get.find<SendRequestController>(tag: 'send_request_${oid(1)}');
      expect(s.selectedPetIds, isEmpty);
      await tapOn(t, find.byIcon(Icons.arrow_forward_ios).first);
      expect(find.byType(SendRequestScreen), findsNothing);
      pets = <Map<String, dynamic>>[pet(kP1, 'Rex')];
      Get.back<void>();
      await bSettle(t, frames: 12);
      expect(s.selectedPetIds, <String>[kP1]);
      await end(t);
    });
    for (final Fmt f in <Fmt>[kClair, kFr320Sombre, kDe320]) {
      testWidgets('formulaire prérempli, ${f.name}', (t) async {
        people = <Map<String, dynamic>>[sitter(1, km: 1)];
        await open(t, kCases.first.wish(), f: f);
        await tapOn(t, k('near668_book_${oid(1)}'));
        await t.ensureVisible(k('near668_hours_optional'));
        await bSettle(t, frames: 2);
        expect(t.takeException(), isNull);
        await bShot(t, 'near668_formulaire_${f.name}', f: f, checkGrey: false);
        await end(t);
      });
    }
    testWidgets('une seule heure choisie : il faut les deux ; garderie : la fin d\'avant ne reste pas', (t) async {
      people = <Map<String, dynamic>>[sitter(1, km: 1)];
      await open(t, kCases.first.wish());
      await tapOn(t, k('near668_book_${oid(1)}'));
      final SendRequestController s = Get.find<SendRequestController>(tag: 'send_request_${oid(1)}');
      expect(s.hoursOptional668, isTrue);
      expect(k('near668_hours_optional'), findsOneWidget);
      s.startTime.value = const TimeOfDay(hour: 9, minute: 0);
      expect(s.hoursOptional668, isFalse);
      await tapOn(t, find.text('Envoyer la demande'));
      expect(lotdRequests.where((r) => r.method == 'POST' && r.path.endsWith('/bookings')), isEmpty);
      s.startTime.value = null;
      s.selectServiceType('day_care');
      expect(s.endDate.value, s.startDate.value);
      expect(s.hoursOptional668, isFalse);
      await end(t);
    });
    test('mes propres profils sont écartés, une distance inconnue passe à la fin', () {
      NearProvider668 p(int n, double? km) => NearProvider668(id: oid(n), role: 'sitter', name: 'A', currency: 'EUR', distanceKm: km);
      expect(sortNear668(<NearProvider668>[p(1, null), p(2, 3), p(3, 1)], isMe: (String id) => id == oid(3)).map((x) => x.id), <String>[oid(2), oid(1)]);
    });
    test('promenade tardive et jours normalisés', () {
      expect(walkEnd668(const TimeOfDay(hour: 23, minute: 30), 60), const TimeOfDay(hour: 23, minute: 59));
      final DirectWish668 w = DirectWish668(service: 'promenade', startDate: dayIn(1), endDate: dayIn(5), walkMinutes: 50);
      expect(w.endDate, dayIn(1));
      expect(w.walkMinutes, isNull);
      expect(DirectWish668(service: 'house_sitting').service, 'pet_sitting');
    });
  });

  test('9 langues, mêmes clés, {when} gardé, paquet branché', () {
    final Set<String> keys = near668I18n['fr']!.keys.toSet();
    expect(near668I18n.keys.toSet(), <String>{'fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'});
    near668I18n.forEach((String l, Map<String, String> m) {
      expect(m.keys.toSet(), keys, reason: l);
      expect(m['near668_when'], contains('{when}'), reason: l);
      for (final String x in keys) {
        expect(m[x]!.trim(), isNotEmpty, reason: '$l $x');
        // 677 — les noms de rôle unifiés (roles677, ZOE) recouvrent « near668_title » (de) et « near668_title_walk » (ja), exprès.
        expect(v565For(l)[x], roles677I18n[l]![x] ?? m[x], reason: '$l $x');
      }
    });
    expect(near668I18n['fr']!.values.join(' ').toLowerCase(), isNot(contains('sitter')));
  });

  group('tailles, thèmes, langues', () {
    const List<Fmt> fmts = <Fmt>[
      kClair, kSombre, kFr320, kFr320Sombre, Fmt('375', w: 375, h: 667), Fmt('430', w: 430, h: 932), Fmt('430_sombre', w: 430, h: 932, dark: true),
      kEn, kDe320, kPl320Texte, Fmt('es_320', lang: 'es', w: 320, h: 640), Fmt('it_320', lang: 'it', w: 320, h: 640), Fmt('pt_320', lang: 'pt', w: 320, h: 640),
      Fmt('ko_320', lang: 'ko', w: 320, h: 640), Fmt('ja_320', lang: 'ja', w: 320, h: 640), Fmt('fr_320_texte150', w: 320, h: 640, text: 1.5),
    ];
    for (final Fmt f in fmts) {
      for (final bool walk in <bool>[false, true]) {
        testWidgets('${f.name} ${walk ? 'promeneurs' : 'gardiens'}', (t) async {
          if (f.lang == 'en') cur = 'USD';
          money = walk ? kCases[4] : kCases.first;
          people = walk
              ? <Map<String, dynamic>>[for (int i = 1; i < 6; i++) walker(i, km: i * 1.4, cur: cur)]
              : <Map<String, dynamic>>[
                  sitter(1, km: 0.6, cur: cur, avg: 4.9, reviews: 31), sitter(2, km: 2.1, cur: cur, name: 'Maximiliane-Alexandra W.'), sitter(3, km: 5, daily: 0, cur: cur), sitter(4, km: 6, cur: cur),
                ];
          await open(t, money!.wish(), f: f, ask: true);
          expect(k('near668'), findsOneWidget);
          expect(t.takeException(), isNull);
          for (final RichText r in t.widgetList<RichText>(find.byType(RichText, skipOffstage: false))) {
            expect(r.text.toPlainText(), isNot(matches(RegExp(r'(near668|need649|need652)_'))));
          }
          final String n = 'near668_${f.name}_${walk ? 'promeneurs' : 'gardiens'}';
          await bShot(t, n, f: f);
          await t.ensureVisible(k('near668'));
          await t.drag(find.byType(SingleChildScrollView).first, const Offset(0, -260));
          await bSettle(t, frames: 4);
          await bShot(t, '${n}_bas', f: f);
          await end(t);
        });
      }
    }
  });
}

DirectWish668 _none() => DirectWish668(service: 'home_visit');
