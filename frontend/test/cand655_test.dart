// 655 (PAM, 05/12/2026) — feuille « Tes candidats » : petite carte en haut
// (positions floutées), liste courte (ligne repliée, dépliée en place),
// lignes dépliées d'office, « Refuser » en petit lien, repères de mesure,
// aucun débordement. Le tri (le plus proche d'abord) ne change pas.

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/localization/v565/cand644_i18n.dart';
import 'package:hopetsit/localization/v565/cand655_i18n.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand655.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand661.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/views/service_provider/widgets/cand_profile_bar655.dart';
import 'package:hopetsit/widgets/action_banner_kit.dart';

import 'cand655_harness.dart';
import 'lotd_harness.dart';

const _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const double _pLat = -35, _pLng = -30;
const _bookingId = '6ae3b1bee86658cbe6d9e34c';

Map<String, dynamic> _app(
  String id, {
  String name = 'Imane Benali',
  double? dlat,
  double total = 120,
  String status = 'pending',
  String role = 'sitter',
  bool verified = false,
  String? bookingId,
  Map<String, dynamic>? pricing,
  Map<String, dynamic>? offer,
  Map<String, dynamic>? later,
}) =>
    <String, dynamic>{
      'id': id,
      'postId': 'p1',
      'status': status,
      'createdAt': '2026-11-20T10:00:00Z',
      'description': '',
      if (bookingId != null) 'bookingId': bookingId,
      role: <String, dynamic>{
        'id': 's-$id',
        'name': name,
        'currency': 'EUR',
        'rating': 0,
        'reviewsCount': 0,
        if (verified) 'identityVerified': true,
        if (dlat != null) 'location': {'lat': _pLat + dlat, 'lng': _pLng},
      },
      'pricing': pricing ??
          <String, dynamic>{'totalPrice': total, 'appliedRate': 10, 'unit': 'day', 'currency': 'EUR'},
      if (offer != null) 'priceOffer2211View': offer,
      if (later != null) 'payLater2211View': later,
    };

ApplicationModel _m(Map<String, dynamic> j) => ApplicationModel.fromJson(j);
int? _km(ApplicationModel a) => candidateKm2610(_pLat, _pLng, a.sitter.lat, a.sitter.lng);

const _canOffer = <String, dynamic>{
  'enabled': true, 'canOffer': true, 'count': 0, 'max': 2, 'status': null, 'amount': null,
  'currency': 'EUR', 'currentTotal': 120, 'minAmount': 84, 'negotiated': false,
};
const _waiting = <String, dynamic>{
  'enabled': true, 'canReserve': false, 'status': 'waiting', 'deadline': '2026-12-24T13:00:00.000Z', 'holdHours': null,
};

/// Six candidats, distances mélangées (ordre du serveur ≠ ordre affiché).
List<Map<String, dynamic>> _six() => <Map<String, dynamic>>[
      _app('c1', name: 'Maximilienne Dupont-Lefebvre', dlat: 0.20, total: 1184.85, verified: true),
      _app('c2', name: 'Tom Petit', dlat: 0.02, total: 96),
      _app('c3', name: 'Zoé Roy', dlat: 0.09, role: 'walker', total: 45.5),
      _app('c4', name: 'Léa Martin', dlat: 0.05, total: 210),
      _app('c5', name: 'Hugo Bernard', dlat: 0.31, total: 150),
      _app('c6', name: 'Inès Garcia', dlat: 0.12, total: 132, verified: true),
    ];

void main() {
  setUpAll(() {
    Get.testMode = true;
    Get.locale = const Locale('fr', 'FR');
    Get.fallbackLocale = const Locale('en', 'US');
  });

  group('i18n 655', () {
    test('9 langues, mêmes clés, jamais vides, {name} gardé, paquet branché', () {
      final fr = cand655I18n['fr']!;
      expect(cand655I18n.keys.toSet(), _langs.toSet());
      for (final l in _langs) {
        final m = cand655I18n[l]!;
        expect(m.keys.toSet(), fr.keys.toSet(), reason: l);
        for (final e in m.entries) {
          expect(e.value.trim(), isNotEmpty, reason: '$l ${e.key}');
          if (fr[e.key]!.contains('{name}')) expect(e.value, contains('{name}'), reason: '$l ${e.key}');
        }
        expect(v565For(l)['cand655_map_hint'], m['cand655_map_hint'], reason: 'paquet branché ($l)');
      }
    });
  });

  group('table E (audit ZOE) : « Proposer mon prix », un message par code', () {
    setUp(() async {
      Get.locale = const Locale('fr', 'FR');
      Get.addTranslations(<String, Map<String, String>>{
        'fr_FR': <String, String>{...cand644I18n['fr']!, ...cand655I18n['fr']!},
      });
      await initializeDateFormatting('fr');
    });
    test('placeholders gardés dans les 9 langues', () {
      final fr = cand655I18n['fr']!;
      for (final l in _langs) {
        for (final e in cand655I18n[l]!.entries) {
          for (final ph in const ['{price}', '{date}', '{dates}', '{example}']) {
            if (fr[e.key]!.contains(ph)) expect(e.value, contains(ph), reason: '$l ${e.key} $ph');
          }
        }
      }
    });

    test('chaque ligne de la table E en français', () {
      final dl = DateTime(2026, 12, 7, 14, 0);
      String t(String code, [String reason = '', double? price = 134, DateTime? d]) => offerErrorText655(code,
          reason: reason, name: 'Inès', currency: 'EUR', min: 84, max: 134, price: price, deadline: d);
      expect(t('OFFER_TOO_LOW'), contains('trop bas'));
      expect(t('OFFER_NOT_LOWER'), contains('inférieur'));
      expect(t('OFFER_INVALID'), startsWith('Écris un montant, par exemple 84'));
      expect(t('OFFER_LIMIT', 'pending', 134, dl),
          "Ta proposition attend déjà la réponse d'Inès, jusqu'au ${heldDate644(dl)}.");
      expect(t('OFFER_LIMIT', 'pending'), "Ta proposition attend déjà la réponse d'Inès.");
      expect(t('OFFER_LIMIT', 'max'), allOf(startsWith('Tu as déjà fait 2 propositions à Inès. Tu peux retenir sa candidature à 134'), endsWith('ou lui écrire.')));
      expect(t('OFFER_LIMIT', 'max', null), contains('au prix actuel'));
      expect(t('OFFER_LIMIT', 'negotiated'), startsWith('Inès a déjà accepté ton prix : 134'));
      expect(t('DATES_REQUIRED'), "Ajoute d'abord les dates de ta demande : le prix en dépend.");
      expect(t('OFFER_NO_PRICE', 'none'), "Le prix d'Inès n'est pas encore fixé. Écris-lui pour le connaître.");
      expect(t('OFFER_NO_PRICE', 'price_outdated'), "Le prix d'Inès vient de changer. Regarde le nouveau total.");
      expect(t('OFFER_REQUEST_CLOSED'), startsWith("Ta demande n'est plus ouverte"));
      expect(t('OFFER_NOT_PENDING'), "Inès n'est plus disponible pour cette demande.");
      expect(t('BLOCKED'), 'Tu ne peux plus échanger avec Inès.');
      expect(t('OFFER_DISABLED'), "La proposition de prix n'est pas disponible pour le moment.");
      for (final c in const ['NOT_FOUND', 'FORBIDDEN', 'INVALID_ID']) {
        expect(t(c), "Cette candidature n'existe plus. Recharge la page.", reason: c);
      }
      expect(t(''), "La proposition n'est pas partie. Réessaie dans un instant.");
      expect(t('INTERNAL'), "La proposition n'est pas partie. Réessaie dans un instant.");
      // fermeture du lien et rechargement
      for (final c in const ['OFFER_LIMIT', 'OFFER_DISABLED', 'OFFER_REQUEST_CLOSED', 'BLOCKED', 'OFFER_NOT_PENDING']) {
        expect(offerClosesLink655(c), isTrue, reason: c);
      }
      expect(offerClosesLink655('OFFER_TOO_LOW'), isFalse);
      expect(offerReloads655('OFFER_LIMIT', 'negotiated'), isTrue);
      expect(offerReloads655('OFFER_LIMIT', 'max'), isFalse);
      expect(offerReloads655('OFFER_NO_PRICE', 'price_outdated'), isTrue);
      expect(offerReloads655('NOT_FOUND', ''), isTrue);
    });

    test('dialogue « Choisir » (P2 n°6) : prénom, dates, prix, rien débité, plus de promesse aux autres', () {
      final a = _m(_app('a1', name: 'Inès Petit', total: 134)
        ..['startDate'] = '2026-12-25'
        ..['endDate'] = '2026-12-28');
      final d = chooseDialog655(a);
      expect(d.title, 'Choisir Inès ?');
      expect(d.message, allOf(startsWith('Pour 25'), contains("Tu paies à l'écran suivant (134"),
          endsWith("Tant que tu n'as pas payé, rien n'est débité.")));
      expect(d.message, isNot(contains('informés')));
      expect(d.message, isNot(contains('..')), reason: '« déc.. » vu au simulateur le 05/12');
      final noDates = chooseDialog655(_m(_app('a2', name: 'Tom', total: 96)));
      expect(noDates.message, startsWith("Tu paies à l'écran suivant (96"));
    });
  });

  group('logique pure', () {
    test('flou : 150 à 300 m, toujours le même pour une candidature, différent d\'une autre', () {
      for (var i = 0; i < 400; i++) {
        final id = '6ae3b1bee86658cbe6d9e${i.toString().padLeft(3, '0')}';
        for (final lat in const <double>[48.8566, -35, 0, 64.1]) {
          final p = fuzzPoint655(id, lat, 2.35);
          final d = metersBetween655(lat, 2.35, p.lat, p.lng);
          expect(d, inInclusiveRange(149, 301), reason: '$id @ $lat → $d m');
          final q = fuzzPoint655(id, lat, 2.35);
          expect(q.lat, p.lat);
          expect(q.lng, p.lng);
        }
      }
      final a = fuzzPoint655('a1', 48.85, 2.35), b = fuzzPoint655('a2', 48.85, 2.35);
      expect(a.lat == b.lat && a.lng == b.lng, isFalse);
      expect(kCandMapMaxZoom655, lessThanOrEqualTo(15));
    });

    test('pastilles : en attente ou choisi, avec position seulement ; prix total, sinon la distance ; jamais la position du serveur', () {
      final list = <ApplicationModel>[
        _m(_app('p1', dlat: 0.05, total: 96)),
        _m(_app('p2', dlat: 0.1, pricing: {'stale': true, 'unit': 'day', 'currency': 'EUR'})),
        _m(_app('p3')), // sans position
        _m(_app('p4', dlat: 0.02, status: 'accepted', bookingId: _bookingId, later: _waiting)),
      ];
      final pins = candPins655(list, kmOf: _km);
      expect(pins.map((p) => p.id), ['p1', 'p2', 'p4']); // 671 — le candidat choisi garde son prix sur la carte
      expect(pins[0].label, contains('96'));
      expect(pins[1].label, contains('km'), reason: 'tarif à venir → la distance');
      expect(pins[0].lat == list[0].sitter.lat, isFalse, reason: 'position décalée');
      expect(metersBetween655(list[0].sitter.lat!, list[0].sitter.lng!, pins[0].lat, pins[0].lng),
          inInclusiveRange(149, 301));
      expect(pins[0].role, 'sitter');
    });

    test('carte affichée seulement avec le point de la demande ET une pastille ; coupe-circuit', () {
      const pin = CandPin655(id: 'x', lat: 1, lng: 1, label: '1 €', role: 'sitter');
      expect(showCandMap655(postLat: 48.8, postLng: 2.3, pins: const [pin]), isTrue);
      expect(showCandMap655(postLat: null, postLng: 2.3, pins: const [pin]), isFalse);
      expect(showCandMap655(postLat: 0, postLng: 0, pins: const [pin]), isFalse);
      expect(showCandMap655(postLat: 48.8, postLng: 2.3, pins: const []), isFalse);
      Flags644.candMap = false;
      expect(showCandMap655(postLat: 48.8, postLng: 2.3, pins: const [pin]), isFalse);
      Flags644.reset();
    });

    test('dépliée d\'office : seul candidat, notification, réservée, acceptée, libérée ; sinon repliée', () {
      final p = _m(_app('a'));
      expect(autoOpen655(p, count: 1), isTrue);
      expect(autoOpen655(p, count: 3), isFalse);
      expect(autoOpen655(p, count: 3, highlightId: 'a'), isTrue);
      expect(autoOpen655(_m(_app('h', status: 'accepted', bookingId: _bookingId, later: _waiting)), count: 3), isTrue);
      expect(autoOpen655(_m(_app('k', status: 'accepted')), count: 3), isTrue);
      expect(autoOpen655(_m(_app('r', later: {..._waiting, 'status': 'released'})), count: 3), isTrue);
    });
  });

  group('feuille', () {
    late List<Map<String, dynamic>> apps;
    final List<String> events = <String>[];
    bool postHasPoint = true;

    setUp(() async {
      await lotdSetUp(role: 'owner');
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, (MethodCall c) async => null);
      Get.locale = const Locale('fr', 'FR');
      Flags644.reset();
      installFakeCandMap655();
      events.clear();
      funnelSink654 = (n, _) => events.add(n);
      postHasPoint = true;
    });
    tearDown(() async {
      funnelSink654 = null;
      Flags644.reset();
      await Get.deleteAll(force: true);
      Get.reset();
    });

    Future<void> open(
      WidgetTester tester,
      List<Map<String, dynamic>> list, {
      double width = 393,
      double height = 852,
      double textScale = 1.0,
      String? highlight,
      Locale locale = const Locale('fr', 'FR'),
    }) async {
      apps = list;
      lotdResponder = (req) {
        final path = req.url.path;
        if (path.endsWith('/applications/my')) return <String, dynamic>{'applications': apps};
        if (path.contains('/posts/by-id/')) {
          return <String, dynamic>{
            'post': {
              'id': 'p1', '_id': 'p1', 'dateMode': 'exact', 'serviceTypes': ['house_sitting'],
              'animalTypes': ['dog'],
              'location': postHasPoint ? {'city': 'Paris', 'lat': _pLat, 'lng': _pLng} : {'city': 'Paris'},
              'owner': {'id': 'o1', 'name': 'Camille'},
              'createdAt': '2026-11-20T10:00:00Z', 'updatedAt': '2026-11-20T10:00:00Z',
            },
          };
        }
        return <String, dynamic>{};
      };
      lotdPhone(tester, width: width, height: height);
      if (textScale != 1.0) {
        tester.platformDispatcher.textScaleFactorTestValue = textScale;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      }
      await tester.pumpWidget(lotdApp(locale: locale, Builder(builder: (ctx) {
        return Scaffold(
          body: Center(
            child: GestureDetector(
              key: const Key('open_sheet'),
              onTap: () => PostCandidatesSheet.show(
                  context: ctx, postId: 'p1', source: 'direct', highlightApplicationId: highlight),
              child: const Text('ouvrir'),
            ),
          ),
        );
      })));
      await lotdSettle(tester);
      await tester.tap(find.byKey(const Key('open_sheet')));
      await lotdSettle(tester, frames: 14);
    }

    Finder k(String key, {bool off = false}) => find.byKey(Key(key), skipOffstage: !off);

    Future<void> tapKey(WidgetTester tester, String key) async {
      final f = find.byKey(Key(key), skipOffstage: false);
      await tester.ensureVisible(f);
      await tester.pump(const Duration(milliseconds: 100));
      await tester.tap(f);
      await lotdSettle(tester, frames: 6);
    }

    testWidgets('6 candidats : carte + 6 lignes repliées, ordre inchangé (le plus proche d\'abord), mesure',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, _six());
      expect(tester.takeException(), isNull);
      expect(k('cand655_map'), findsOneWidget);
      expect(k('cand655_map_hint'), findsOneWidget);
      final spec = lastCandMapSpec655!;
      expect(spec.homeLat, _pLat);
      expect(spec.homeLng, _pLng);
      expect(spec.pins.length, 6);
      for (var i = 1; i <= 6; i++) {
        expect(k('cand655_row_c$i', off: true), findsOneWidget);
        expect(k('cand2610_card_c$i', off: true), findsOneWidget, reason: 'clé de carte gardée');
        expect(k('dates620_choose_c$i', off: true), findsNothing, reason: 'repliée');
        expect(k('cand2610_reject_c$i', off: true), findsNothing);
      }
      // ordre : celui de sortCandidates644 (inchangé)
      final expected = sortCandidates644(_six().map(_m), kmOf: _km, postServices: const ['house_sitting'])
          .map((a) => a.id)
          .toList();
      expect(expected.first, 'c2');
      final ys = <String, double>{
        for (final id in expected) id: tester.getTopLeft(k('cand655_row_$id', off: true)).dy,
      };
      for (var i = 1; i < expected.length; i++) {
        expect(ys[expected[i - 1]]! < ys[expected[i]]!, isTrue, reason: '${expected[i - 1]} avant ${expected[i]}');
      }
      // pastilles dans le même ordre que la liste
      expect(spec.pins.map((p) => p.id).toList(), expected);
      // prix et distance sur la ligne
      expect(find.descendant(of: k('cand655_price_c2'), matching: find.textContaining('96')), findsOneWidget);
      expect(k('cand655_km_c2'), findsOneWidget);
      expect(k('cand655_verified_c6', off: true), findsOneWidget);
      expect(events, containsAll(<String>['app_cand_vus', 'app_cand_carte']));
      expect(events.where((e) => e == 'app_cand_carte').length, 1);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('iPhone standard (393×852) : au moins 4 lignes visibles sans défiler, sous la carte',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      // 661 — la ligne courte 655 est gardée derrière l'interrupteur ; la
      // carte lisible 661 a son propre test (test/cand661_test.dart).
      Cand661Flags.on = false;
      addTearDown(Cand661Flags.reset);
      await open(tester, _six());
      final screen = tester.view.physicalSize.height / tester.view.devicePixelRatio;
      final mapBottom = tester.getRect(k('cand655_map')).bottom;
      var visible = 0;
      for (var i = 1; i <= 6; i++) {
        final f = k('cand655_row_c$i');
        if (f.evaluate().isEmpty) continue;
        final r = tester.getRect(f);
        if (r.top >= mapBottom && r.bottom <= screen) visible++;
      }
      expect(visible, greaterThanOrEqualTo(4), reason: '$visible lignes entières visibles');
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('appui sur une ligne : dépliée EN PLACE (toutes les actions), « Refuser » en petit lien, puis repliée',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, _six());
      await tester.ensureVisible(k('cand655_row_c4', off: true));
      await lotdSettle(tester, frames: 2);
      final y0 = tester.getTopLeft(k('cand2610_card_c4', off: true)).dy;
      await tapKey(tester, 'cand655_row_c4');
      expect(tester.takeException(), isNull);
      expect(k('cand655_row_c4', off: true), findsNothing);
      expect(k('dates620_choose_c4', off: true), findsOneWidget);
      expect(k('cand2610_write_c4', off: true), findsOneWidget);
      expect(find.textContaining('Choisir · ', skipOffstage: false), findsOneWidget);
      expect((tester.getTopLeft(k('cand2610_card_c4', off: true)).dy - y0).abs(), lessThan(1),
          reason: 'la carte s\'ouvre à la place de la ligne');
      final reject = k('cand2610_reject_c4', off: true);
      expect(reject, findsOneWidget);
      expect(tester.widget(reject), isA<RejectLink655>());
      expect(find.descendant(of: reject, matching: find.byType(ActionPillButton)), findsNothing);
      expect(tester.getSize(reject).height, greaterThanOrEqualTo(44));
      expect(events, contains('app_cand_ligne'));
      // les autres restent repliées
      expect(k('cand655_row_c2', off: true), findsOneWidget);
      // Refuser : même confirmation qu'avant (dialogue, Annuler = rien)
      await tapKey(tester, 'cand2610_reject_c4');
      expect(find.text('Annuler'), findsOneWidget);
      await tester.tap(find.text('Annuler'));
      await lotdSettle(tester, frames: 4);
      expect(lotdRequests.where((r) => r.path.endsWith('/respond')), isEmpty);
      // repliée par le chevron
      await tapKey(tester, 'cand655_collapse_c4');
      expect(k('cand655_row_c4', off: true), findsOneWidget);
      expect(k('dates620_choose_c4', off: true), findsNothing);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('appui sur une pastille : la ligne s\'ouvre et vient à l\'écran, pastille marquée, mesure',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, _six());
      // c5 = la plus loin, en bas de liste
      await tester.tap(k('cand655_pin_c5'));
      await lotdSettle(tester, frames: 6);
      expect(tester.takeException(), isNull);
      expect(k('dates620_choose_c5', off: true), findsOneWidget);
      final r = tester.getRect(k('cand2610_card_c5', off: true));
      final screen = tester.view.physicalSize.height / tester.view.devicePixelRatio;
      expect(r.top, lessThan(screen - 40), reason: 'la carte du candidat est à l\'écran');
      expect(r.top, greaterThanOrEqualTo(0));
      expect(lastCandMapSpec655!.selectedId, 'c5');
      expect(events, contains('app_cand_carte_pastille'));
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('dépliées d\'office : candidat de la notification et réservation « payer plus tard »',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, <Map<String, dynamic>>[
        ..._six(),
        _app('held', name: 'Rémi Held', dlat: 0.04, status: 'accepted', bookingId: _bookingId, later: _waiting),
      ], highlight: 'c5');
      expect(k('cand655_row_c5', off: true), findsNothing);
      expect(k('dates620_choose_c5', off: true), findsOneWidget);
      expect(k('cand644_pay_held', off: true), findsOneWidget);
      expect(k('cand655_row_held', off: true), findsNothing);
      expect(k('cand655_row_c2', off: true), findsOneWidget);
      // la réservation n'a pas de pastille (pas « en attente »)
      expect(lastCandMapSpec655!.pins.map((p) => p.id), contains('held'));
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('un seul candidat : dépliée d\'office, pas de chevron pour replier',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, [_app('seul', dlat: 0.03)]);
      expect(k('cand655_row_seul', off: true), findsNothing);
      expect(k('dates620_choose_seul', off: true), findsOneWidget);
      expect(k('cand655_collapse_seul', off: true), findsNothing);
      expect(k('cand655_map'), findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('zone « Proposer mon prix » ouverte : la ligne ne se replie pas',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, [
        _app('a1', dlat: 0.02, offer: _canOffer),
        _app('a2', name: 'Tom Petit', dlat: 0.05),
      ]);
      await tapKey(tester, 'cand655_row_a1');
      await tapKey(tester, 'cand644_offer_btn_a1');
      expect(k('cand644_offer_box_a1', off: true), findsOneWidget);
      await tapKey(tester, 'cand655_collapse_a1');
      expect(k('cand644_offer_box_a1', off: true), findsOneWidget, reason: 'zone ouverte gardée');
      expect(k('cand655_row_a1', off: true), findsNothing);
      // fermée → se replie normalement
      await tapKey(tester, 'cand644_offer_close_a1');
      await lotdSettle(tester, frames: 2);
      await tapKey(tester, 'cand655_collapse_a1');
      expect(k('cand655_row_a1', off: true), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('aucune position de candidat → pas de carte, feuille intacte',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, [_app('a1'), _app('a2', name: 'Tom Petit')]);
      expect(k('cand655_map', off: true), findsNothing);
      expect(k('cand655_row_a1', off: true), findsOneWidget);
      expect(k('cand655_row_a2', off: true), findsOneWidget);
      expect(events, isNot(contains('app_cand_carte')));
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('demande sans point → pas de carte',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      postHasPoint = false;
      await open(tester, _six());
      expect(k('cand655_map', off: true), findsNothing);
      expect(k('cand655_row_c1', off: true), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('moteur de carte qui lève : la feuille reste utilisable',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      candMapEngine655 = (_) => throw StateError('carte en panne');
      await open(tester, _six());
      expect(tester.takeException(), isNull);
      expect(k('cand655_map'), findsOneWidget);
      expect(k('cand655_row_c2'), findsOneWidget);
      await tapKey(tester, 'cand655_row_c2');
      expect(k('dates620_choose_c2', off: true), findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('coupe-circuits : CAND_LIST_655 et CAND_MAP_655 éteints = feuille d\'avant',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      Flags644.compactList = false;
      Flags644.candMap = false;
      await open(tester, _six());
      expect(k('cand655_map', off: true), findsNothing);
      expect(find.byType(CandRow655, skipOffstage: false), findsNothing);
      expect(k('dates620_choose_c2', off: true), findsOneWidget);
      expect(tester.widget(k('cand2610_reject_c2', off: true)), isA<ActionPillButton>());
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('carte dépliée : « Voir le profil » + « Lui parler » côte à côte, en tête, une seule entrée chacun',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      // 661 — disposition 655 gardée derrière le coupe-circuit de la carte 661
      // (la nouvelle — « Choisir » / « Écrire » + lien profil — est testée
      // dans test/pay661_test.dart).
      Cand661Flags.on = false;
      addTearDown(Cand661Flags.reset);
      final opened = <String>[];
      final saved = openCandidateProfile628;
      openCandidateProfile628 = (a) async => opened.add(a.id);
      addTearDown(() => openCandidateProfile628 = saved);
      await open(tester, _six());
      await tapKey(tester, 'cand655_row_c4');
      final prof = k('cand655_profile_c4', off: true);
      final talk = k('cand2610_write_c4', off: true);
      expect(prof, findsOneWidget);
      expect(talk, findsOneWidget);
      expect(k('cand655_actions_c4', off: true), findsOneWidget);
      // même largeur, même rangée, au-dessus de « Choisir »
      expect((tester.getSize(prof).width - tester.getSize(talk).width).abs(), lessThan(1));
      expect((tester.getTopLeft(prof).dy - tester.getTopLeft(talk).dy).abs(), lessThan(1));
      expect(tester.getTopLeft(prof).dx, lessThan(tester.getTopLeft(talk).dx));
      expect(tester.getTopLeft(talk).dy, lessThan(tester.getTopLeft(k('dates620_choose_c4', off: true)).dy));
      // une seule entrée « parler » dans la carte
      final card = find.byKey(const Key('cand2610_card_c4'), skipOffstage: false);
      expect(find.descendant(of: card, matching: find.text('Lui parler'), skipOffstage: false), findsOneWidget);
      expect(find.descendant(of: card, matching: find.textContaining('avant de réserver'), skipOffstage: false), findsNothing);
      expect(find.descendant(of: card, matching: find.text('Voir le profil'), skipOffstage: false), findsOneWidget);
      // « Voir le profil » ouvre la fiche publique de CE candidat
      await tapKey(tester, 'cand655_profile_c4');
      expect(opened, ['c4']);
      // « Lui parler » : même chemin qu'avant (messages prêts → conversation)
      await tapKey(tester, 'cand2610_write_c4');
      expect(k('cand644_talk_open', off: true), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('notification d\'un candidat lointain : sa ligne dépliée vient à l\'écran (défilement)',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, _six(), width: 360, height: 640, highlight: 'c5');
      await tester.pump(const Duration(milliseconds: 400));
      await lotdSettle(tester, frames: 10);
      final card = k('cand2610_card_c5', off: true);
      expect(card, findsOneWidget, reason: 'dépliée d\'office');
      final top = tester.getTopLeft(card).dy;
      expect(top, greaterThanOrEqualTo(0));
      expect(top, lessThan(640 * 0.6), reason: 'la carte du candidat est à l\'écran');
      // 661 — « Choisir » puis « Écrire » (deux boutons) : l'action de contact est à l'écran.
      expect(tester.getBottomLeft(k('cand2610_write_c5', off: true)).dy, lessThan(640), reason: 'Choisir / Écrire visibles');
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('sans profil ouvrable : « Lui parler » prend toute la largeur',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      final a = _app('np', dlat: 0.03);
      (a['sitter'] as Map<String, dynamic>)['id'] = '';
      await open(tester, [a, _app('a2', name: 'Tom Petit', dlat: 0.05)], highlight: 'np');
      expect(k('cand655_profile_np', off: true), findsNothing);
      final talk = k('cand2610_write_np', off: true);
      expect(talk, findsOneWidget);
      final choose = k('dates620_choose_np', off: true);
      // 662 (coordinateur, règle Daniel « titres de boutons jamais coupés ») —
      // avec un montant, « Choisir · 96 € » prend 3/5 de la rangée et
      // « Écrire » 2/5 (avant : moitié / moitié, d'où l'écart de 62,5). Les
      // deux restent côte à côte, sur la même ligne, et sans lien « Voir le
      // profil » rien d'autre ne s'intercale.
      final Rect rc = tester.getRect(choose), rt = tester.getRect(talk);
      expect((rc.top - rt.top).abs(), lessThan(1), reason: 'même rangée');
      expect(rc.width / rt.width, closeTo(1.5, 0.02), reason: '3/5 – 2/5');
      expect(rt.left - rc.right, closeTo(10, 0.5), reason: 'seul l\'écart de 10 entre les deux');
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    for (final lang in _langs) {
      testWidgets('9 langues ($lang) — 320×568 caractères ×1,5 : titres « profil » / « parler » entiers',
          timeout: const Timeout(Duration(minutes: 2)), (tester) async {
        const codes = {'fr': 'FR', 'en': 'US', 'es': 'ES', 'de': 'DE', 'it': 'IT', 'pt': 'PT', 'ko': 'KR', 'ja': 'JP', 'pl': 'PL'};
        await open(tester, [_app('a1', dlat: 0.02), _app('a2', name: 'Tom Petit', dlat: 0.05)],
            width: 320, height: 568, textScale: 1.5, highlight: 'a1', locale: Locale(lang, codes[lang]));
        expect(tester.takeException(), isNull);
        for (final key in ['cand655_profile_a1', 'cand2610_write_a1']) {
          final btn = k(key, off: true);
          expect(btn, findsOneWidget);
          // 661 — « Écrire » partout (carte repliée comme dépliée).
          final label = key.startsWith('cand655_profile') ? cand655I18n[lang]!['cand655_profile']! : cand655I18n[lang]!['cand661_write']!;
          final t = find.descendant(of: btn, matching: find.text(label), skipOffstage: false);
          expect(t, findsOneWidget, reason: '$lang : libellé complet « $label »');
          final para = tester.renderObject<RenderParagraph>(
              find.descendant(of: t, matching: find.byType(RichText), skipOffstage: false).first);
          expect(para.didExceedMaxLines, isFalse, reason: '$lang : « $label » coupé');
          // le texte tient dans son bouton
          expect(tester.getRect(t).left, greaterThanOrEqualTo(tester.getRect(btn).left - 0.5));
          expect(tester.getRect(t).right, lessThanOrEqualTo(tester.getRect(btn).right + 0.5));
        }
        await tester.pumpWidget(const SizedBox.shrink());
      });
    }

    for (final size in const <Size>[Size(360, 640), Size(320, 568), Size(768, 1024)]) {
      for (final scale in const <double>[1.0, 1.5]) {
        testWidgets('${size.width.toInt()}×${size.height.toInt()}, caractères ×$scale : aucun débordement (carte, lignes, ligne dépliée)',
            timeout: const Timeout(Duration(minutes: 2)), (tester) async {
          await open(tester, _six(), width: size.width, height: size.height, textScale: scale);
          expect(tester.takeException(), isNull);
          expect(k('cand655_map'), findsOneWidget);
          for (var i = 1; i <= 6; i++) {
            final f = k('cand655_row_c$i', off: true);
            expect(f, findsOneWidget);
            expect(tester.getSize(f).width, lessThanOrEqualTo(size.width));
          }
          await tapKey(tester, 'cand655_row_c1'); // nom le plus long, total à 4 chiffres
          expect(tester.takeException(), isNull);
          expect(k('dates620_choose_c1', off: true), findsOneWidget);
          await tester.pumpWidget(const SizedBox.shrink());
        });
      }
    }

    testWidgets('table E : « pending » → message avec l\'échéance, zone refermée ; « negotiated » → liste rechargée',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      const String reason = 'pending';
      await open(tester, [_app('a1', name: 'Inès Petit', dlat: 0.02, total: 134,
          offer: {..._canOffer, 'currentTotal': 134, 'expiresAt': '2026-12-07T13:00:00.000Z'})]);
      final prev = lotdResponder!;
      lotdResponder = (req) => req.url.path.endsWith('/price-offer')
          ? <String, dynamic>{'__status': 409, 'error': 'x', 'code': 'OFFER_LIMIT', 'reason': reason}
          : prev(req);
      Future<void> send() async {
        await tapKey(tester, 'cand644_offer_btn_a1');
        await tester.enterText(find.byKey(const Key('cand644_offer_input_a1')), '100');
        await tapKey(tester, 'cand644_offer_send_a1');
        await lotdSettle(tester, frames: 8);
      }
      await send();
      expect(find.text("Ta proposition attend déjà la réponse d'Inès, jusqu'au ${heldDate644(DateTime.parse('2026-12-07T13:00:00.000Z'))}."),
          findsOneWidget);
      expect(k('cand644_offer_box_a1', off: true), findsNothing, reason: 'zone refermée');
      expect(k('cand644_offer_btn_a1', off: true), findsNothing, reason: 'lien retiré');
      expect(find.textContaining('OFFER_'), findsNothing);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('table E : « negotiated » → la liste est rechargée, message avec le prix accepté',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, [_app('a1', name: 'Inès Petit', dlat: 0.02, total: 134,
          offer: {..._canOffer, 'currentTotal': 134})]);
      final prev = lotdResponder!;
      lotdResponder = (req) => req.url.path.endsWith('/price-offer')
          ? <String, dynamic>{'__status': 409, 'error': 'x', 'code': 'OFFER_LIMIT', 'reason': 'negotiated'}
          : prev(req);
      Future<void> send() async {
        await tapKey(tester, 'cand644_offer_btn_a1');
        await tester.enterText(find.byKey(const Key('cand644_offer_input_a1')), '100');
        await tapKey(tester, 'cand644_offer_send_a1');
        await lotdSettle(tester, frames: 8);
      }
      final before = lotdRequests.where((r) => r.path.endsWith('/applications/my')).length;
      await send();
      expect(lotdRequests.where((r) => r.path.endsWith('/applications/my')).length, greaterThan(before));
      expect(find.textContaining('Inès a déjà accepté ton prix : 134'), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });



    testWidgets('P1 n°3 : la feuille prépare le profil de chaque candidat (prénom, total de la ligne, même « Choisir »)',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, _six());
      final c = candProfileCtx655['c2'];
      expect(c, isNotNull);
      expect(c!.providerId, 's-c2');
      expect(c.chooseLabel, 'Choisir Tom · ${candidateTotal2610(_m(_six()[1]))}');
      // même action que « Choisir » de la feuille : 661 — le récapitulatif
      // « Payer » (plus de boîte « Choisir Tom ? »), rien d'envoyé au serveur.
      unawaited(c.onChoose());
      await lotdSettle(tester, frames: 8);
      expect(find.byKey(const Key('pay661_recap')), findsOneWidget);
      expect(find.text('Tom'), findsOneWidget);
      expect(find.text("Rien n'est débité tant que tu n'as pas payé."), findsOneWidget);
      expect(find.textContaining('informés'), findsNothing);
      expect(lotdRequests.where((r) => r.path.endsWith('/respond')), isEmpty);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    test('PawMap : nombre de candidats en attente d\'une demande (0 si aucun / autre demande)', () async {
      apps = [
        _app('a1', dlat: 0.02),
        _app('a2', dlat: 0.05, status: 'rejected'),
        _app('a3', dlat: 0.05, status: 'accepted', bookingId: _bookingId, later: _waiting),
      ];
      lotdResponder = (req) => req.url.path.endsWith('/applications/my')
          ? <String, dynamic>{'applications': apps}
          : <String, dynamic>{};
      expect(await pendingCandidatesCount655('p1'), 2, reason: 'en attente + réservée');
      expect(await pendingCandidatesCount655('autre'), 0);
      expect(await pendingCandidatesCount655(''), 0);
      expect(Get.isRegistered<ApplicationsController>(), isTrue);
      expect(kCandFromPawMap655, isTrue);
      Flags644.candMap = false;
      expect(kCandFromPawMap655, isFalse);
    });
  });

  test('flou : jamais à moins de 150 m même au cercle polaire', () {
    final p = fuzzPoint655('x', 78.2, 15.6);
    expect(metersBetween655(78.2, 15.6, p.lat, p.lng), inInclusiveRange(149, 301));
  });
}
