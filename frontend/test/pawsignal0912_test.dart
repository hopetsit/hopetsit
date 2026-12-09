// 09/12/2026 (PAM, lot G — cahier Opetit §4) — signaux de la PawMap
// (`views/map/pawmap_signals0912.dart`).
//
// A. Bandeau « Nouvelle promenade près de toi · Voir » : UNE fois par annonce
//    (mémoire de l'appareil), regroupé (« 3 nouvelles annonces près de toi »),
//    refermable, « Nouveau » jusqu'à l'ouverture, rien pour un propriétaire,
//    arrivée en direct par la notification.
// B. Candidats de MON annonce : filtre « Candidats (n) », rond du candidat qui
//    remplace son rond « membre », regroupement, retrait = disparition.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';

import 'package:hopetsit/localization/v565/pawsignal0912_i18n.dart';
import 'package:hopetsit/views/map/pawmap_signals0912.dart';

import 'lotd_harness.dart';

final DateTime _now = DateTime(2026, 12, 9, 15);

PawNewReq0912 _req(String id, {bool walk = true, Duration ago = const Duration(minutes: 5)}) =>
    PawNewReq0912(
      postId: id,
      alertedAt: _now.subtract(ago),
      serviceTypes: walk ? const <String>['dog_walking'] : const <String>['pet_sitting'],
      lat: -35.0,
      lng: -30.0,
    );

PawSignals0912 _sig(String role, PawSigMemoryStore0912 store,
        {Future<dynamic> Function(String, Map<String, dynamic>?)? fetch}) =>
    PawSignals0912(role: () => role, store: store, now: () => _now, fetch: fetch);

PawCand0912 _cand(String app, String pid, {String role = 'sitter', double? lat, double? lng, String status = 'pending'}) =>
    PawCand0912(
        applicationId: app, role: role, providerId: pid, name: 'Paula M.', status: status, lat: lat, lng: lng);

Marker _m(String id) => Marker(markerId: MarkerId(id), position: const LatLng(-35, -30));

Widget _host(Widget child) => Scaffold(body: Center(child: Padding(padding: const EdgeInsets.all(12), child: child)));

void main() {
  setUp(() async => lotdSetUp(role: 'walker'));

  group('A — nouvelle annonce près de moi', () {
    test('le bandeau ne sort qu’UNE fois par annonce (même après redémarrage)', () {
      final store = PawSigMemoryStore0912();
      final s = _sig('walker', store);
      s.ingestNew([_req('a')]);
      expect(s.bannerIds, <String>['a']);
      s.closeBanner();
      expect(s.bannerIds, isEmpty);
      // Nouvelle lecture du serveur (ou nouvel écran, même appareil) : rien.
      s.ingestNew([_req('a')]);
      expect(s.bannerIds, isEmpty);
      final s2 = _sig('walker', store);
      s2.ingestNew([_req('a')]);
      expect(s2.bannerIds, isEmpty, reason: 'mémorisé sur l’appareil');
      // … mais l'annonce garde son « Nouveau » sur la carte.
      expect(s2.isNew('a'), isTrue);
      // Une 2e annonce arrive : seule elle est annoncée.
      s2.ingestNew([_req('a'), _req('b')]);
      expect(s2.bannerIds, <String>['b']);
    });

    test('regroupement : « 3 nouvelles annonces près de toi » ; 1 seule = promenade / garde', () async {
      lotdApp(const SizedBox()); // pose les traductions (fr)
      final s = _sig('walker', PawSigMemoryStore0912());
      s.ingestNew([_req('a')]);
      expect(s.bannerText(), 'Nouvelle promenade près de toi');
      final g = _sig('sitter', PawSigMemoryStore0912());
      g.ingestNew([_req('x', walk: false)]);
      expect(g.bannerText(), 'Nouvelle garde près de toi');
      final many = _sig('walker', PawSigMemoryStore0912());
      many.ingestNew([_req('a'), _req('b'), _req('c')]);
      expect(many.bannerText(), '3 nouvelles annonces près de toi');
      expect(many.bannerItems.map((r) => r.postId), <String>['a', 'b', 'c']);
    });

    test('« Nouveau » : 24 h max, retiré à l’ouverture de l’annonce ; propriétaire : rien', () {
      final s = _sig('walker', PawSigMemoryStore0912());
      s.ingestNew([_req('a'), _req('old', ago: const Duration(hours: 30))]);
      expect(s.isNew('a'), isTrue);
      expect(s.isNew('old'), isFalse);
      expect(s.newLabelFor(<String>['zz', 'a']), isNotNull);
      s.markOpened(<String>['a']);
      expect(s.isNew('a'), isFalse);
      expect(s.bannerIds, isEmpty);
      s.ingestNew([_req('a')]);
      expect(s.isNew('a'), isFalse, reason: 'ouverte = plus jamais « Nouveau »');

      final o = _sig('owner', PawSigMemoryStore0912());
      o.ingestNew([_req('a')]);
      expect(o.bannerIds, isEmpty);
      expect(o.isNew('a'), isFalse);
    });

    test('arrivée en direct : la notification new_request_* relit le serveur et recharge les bulles', () async {
      var calls = 0;
      var reloads = 0;
      final s = _sig('walker', PawSigMemoryStore0912(), fetch: (path, q) async {
        calls++;
        expect(path, '/pawsignals0912/new-requests');
        return <String, dynamic>{
          'requests': [
            {'postId': 'p1', 'alertedAt': _now.toIso8601String(), 'serviceTypes': ['dog_walking'], 'lat': -35.0, 'lng': -30.0},
          ],
        };
      });
      s.onNewArrived = () => reloads++;
      s.onNotification('message_received');
      await Future<void>.delayed(Duration.zero);
      expect(calls, 0);
      s.onNotification('new_request_nearby');
      await Future<void>.delayed(Duration.zero);
      expect(calls, 1);
      expect(reloads, 1);
      expect(s.bannerIds, <String>['p1']);
    });

    test('serveur indisponible (404 / hors ligne) : aucun signal, aucune erreur', () async {
      final s = _sig('walker', PawSigMemoryStore0912(), fetch: (_, __) async => throw Exception('404'));
      await s.refreshNew();
      expect(s.bannerIds, isEmpty);
    });

    testWidgets('bandeau : « Voir » ouvre, × ferme, non modal (la carte reste touchable)', (tester) async {
      lotdPhone(tester);
      var opened = 0;
      var closed = 0;
      var mapTaps = 0;
      await tester.pumpWidget(lotdApp(Scaffold(
        body: Stack(children: [
          Positioned.fill(
              child: GestureDetector(
                  key: const ValueKey<String>('map'),
                  behavior: HitTestBehavior.opaque,
                  onTap: () => mapTaps++)),
          Positioned(
            top: 60,
            left: 66,
            right: 66,
            child: PawNewReqBanner0912(
              text: '3 nouvelles annonces près de toi',
              role: 'walker',
              walking: true,
              onOpen: () => opened++,
              onClose: () => closed++,
            ),
          ),
        ]),
      )));
      await lotdSettle(tester);
      expect(find.text('3 nouvelles annonces près de toi'), findsOneWidget);
      expect(find.text('Voir'), findsOneWidget);
      await tester.tap(find.text('Voir'));
      await lotdSettle(tester);
      expect(opened, 1);
      await tester.tap(find.byKey(const ValueKey<String>('ps0912_banner_close')));
      await lotdSettle(tester);
      expect(closed, 1);
      // Hors du bandeau : la carte reçoit le tap.
      await tester.tapAt(const Offset(200, 600));
      expect(mapTaps, 1);
      expect(tester.takeException(), isNull);
    });

    testWidgets('réduction des animations : bandeau posé sans glissement', (tester) async {
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(MediaQuery(
        data: const MediaQueryData(size: Size(393, 852), disableAnimations: true),
        child: _host(PawNewReqBanner0912(
            text: 'Nouvelle promenade près de toi', role: 'walker', walking: true, onOpen: () {}, onClose: () {})),
      )));
      await tester.pump();
      expect(find.byType(AnimatedSlide), findsNothing);
      expect(find.text('Nouvelle promenade près de toi'), findsOneWidget);
    });
  });

  group('B — candidats autour de mon annonce', () {
    test('filtre « Candidats (n) » : moi, mes annonces et mes candidats seulement', () {
      final s = _sig('owner', PawSigMemoryStore0912());
      s.selectedPostId.value = 'post1';
      s.setCands([
        _cand('a1', 'p1', lat: -35.0, lng: -30.0),
        _cand('a2', 'p2', role: 'walker', lat: -35.3, lng: -30.4, status: 'accepted'),
        _cand('a3', 'p3'), // sans position : liste seulement
      ]);
      final base = <Marker>{_m('me'), _m('myreq_post1'), _m('nearby_p1'), _m('nearby_other'), _m('poi_x'), _m('req_y')};
      Set<String> ids(Set<Marker> m) => m.map((x) => x.markerId.value).toSet();

      final off = ids(s.decorate(base, zoom: 13, pins: null, onTap: (_) {}));
      expect(off.contains('nearby_p1'), isFalse, reason: 'le candidat ne figure pas deux fois');
      expect(off.containsAll(<String>['me', 'myreq_post1', 'nearby_other', 'poi_x', 'req_y']), isTrue);
      expect(off.containsAll(<String>['cand0912_a1', 'cand0912_a2']), isTrue);
      expect(off.where((x) => x.startsWith('cand0912_')).length, 2);

      s.toggleCandOnly();
      expect(s.candOnly.value, isTrue);
      final on = ids(s.decorate(base, zoom: 13, pins: null, onTap: (_) {}));
      expect(on, <String>{'me', 'myreq_post1', 'cand0912_a1', 'cand0912_a2'});
    });

    test('regroupement des ronds qui se touchent ; un appui ouvre le groupe', () {
      final s = _sig('owner', PawSigMemoryStore0912());
      s.selectedPostId.value = 'post1';
      s.setCands([
        _cand('a1', 'p1', lat: -35.0, lng: -30.0),
        _cand('a2', 'p2', role: 'walker', lat: -35.0001, lng: -30.0001),
      ]);
      List<PawCand0912>? tapped;
      final out = s.decorate(<Marker>{}, zoom: 12, pins: null, onTap: (g) => tapped = g);
      expect(out.length, 1);
      expect(out.first.markerId.value.startsWith('cand0912_g_'), isTrue);
      out.first.onTap!();
      expect(tapped!.map((c) => c.applicationId), <String>['a1', 'a2']);
      // Zoomé de près : deux ronds.
      expect(s.decorate(<Marker>{}, zoom: 20, pins: null, onTap: (_) {}).length, 2);
    });

    test('candidat retiré : il disparaît ; plus aucun candidat = filtre éteint', () {
      final s = _sig('owner', PawSigMemoryStore0912());
      s.selectedPostId.value = 'post1';
      s.setCands([_cand('a1', 'p1', lat: -35, lng: -30), _cand('a2', 'p2', lat: -35.2, lng: -30.2)]);
      s.toggleCandOnly();
      s.setCands([_cand('a2', 'p2', lat: -35.2, lng: -30.2)]);
      final ids = s.decorate(<Marker>{}, zoom: 13, pins: null, onTap: (_) {}).map((m) => m.markerId.value);
      expect(ids, <String>['cand0912_a2']);
      s.setCands(const <PawCand0912>[]);
      expect(s.candOnly.value, isFalse);
      s.clearSelection();
      expect(s.candActive, isFalse);
      expect(s.decorate(<Marker>{_m('poi')}, zoom: 13, pins: null, onTap: (_) {}).length, 1);
    });

    test('lecture serveur : seulement pour le propriétaire, liée à l’annonce sélectionnée', () async {
      final paths = <String>[];
      final s = _sig('owner', PawSigMemoryStore0912(), fetch: (path, _) async {
        paths.add(path);
        return <String, dynamic>{
          'approxKm': 1,
          'candidates': [
            {'applicationId': 'a1', 'role': 'walker', 'providerId': 'p1', 'name': 'Wendy R.', 'status': 'accepted', 'location': {'lat': -35.0, 'lng': -30.0}},
            {'applicationId': 'a2', 'role': 'sitter', 'providerId': 'p2', 'name': 'Paula M.', 'status': 'pending', 'location': null},
          ],
        };
      });
      await s.selectMyPost('post1');
      expect(paths, <String>['/pawsignals0912/posts/post1/candidates']);
      expect(s.cands.length, 2);
      expect(s.cands.first.accepted, isTrue);
      expect(s.cands.last.hasPos, isFalse);
      final w = _sig('walker', PawSigMemoryStore0912(), fetch: (p, _) async => fail('jamais appelé'));
      await w.selectMyPost('post1');
      expect(w.candActive, isFalse);
    });

    testWidgets('barre « Candidats (3) » : filtre, liste, fermeture, légende', (tester) async {
      lotdPhone(tester);
      var filter = 0;
      var list = 0;
      var close = 0;
      await tester.pumpWidget(lotdApp(_host(PawCandBar0912(
        count: 3,
        withoutPos: 1,
        filterOn: false,
        loading: false,
        onFilter: () => filter++,
        onList: () => list++,
        onClose: () => close++,
      ))));
      await lotdSettle(tester);
      expect(find.text('Candidats (3)'), findsOneWidget);
      expect(find.textContaining('Candidat à mon annonce'), findsOneWidget);
      expect(find.textContaining('1 sans position sur la carte'), findsOneWidget);
      await tester.tap(find.text('Candidats (3)'));
      await tester.tap(find.byKey(const ValueKey<String>('ps0912_cand_list')));
      await tester.tap(find.byKey(const ValueKey<String>('ps0912_cand_close')));
      await lotdSettle(tester);
      expect([filter, list, close], <int>[1, 1, 1]);
      expect(tester.takeException(), isNull);
    });

    testWidgets('fiche compacte : rôle, état, « Voir le profil », « Voir la candidature »', (tester) async {
      lotdPhone(tester);
      final profiles = <String>[];
      final apps = <String>[];
      await tester.pumpWidget(lotdApp(Scaffold(
        body: PawCandSheet0912(
          cands: [
            _cand('a1', 'p1', role: 'walker', lat: -35, lng: -30, status: 'accepted'),
            _cand('a2', 'p2'),
          ],
          approxKm: 1,
          onProfile: (c) => profiles.add(c.providerId),
          onApplication: (c) => apps.add(c.applicationId),
        ),
      )));
      await lotdSettle(tester);
      expect(find.text('Promeneur'), findsOneWidget);
      expect(find.text('Gardien'), findsOneWidget);
      expect(find.text('Candidature acceptée'), findsOneWidget);
      expect(find.text('En attente de ta réponse'), findsOneWidget);
      expect(find.text('Zone approximative (à environ 1 km près)'), findsOneWidget);
      expect(find.text('Position non affichée sur la carte'), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey<String>('ps0912_profile_a1')));
      await tester.tap(find.byKey(const ValueKey<String>('ps0912_app_a2')));
      await lotdSettle(tester);
      expect(profiles, <String>['p1']);
      expect(apps, <String>['a2']);
      expect(tester.takeException(), isNull);
    });
  });

  test('i18n : 9 langues, mêmes clés, placeholders conservés', () {
    const langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
    final ref = pawsignal0912I18n['fr']!;
    for (final l in langs) {
      final m = pawsignal0912I18n[l];
      expect(m, isNotNull, reason: l);
      expect(m!.keys.toSet(), ref.keys.toSet(), reason: l);
      for (final k in ref.keys) {
        for (final ph in <String>['{n}', '{km}']) {
          if (ref[k]!.contains(ph)) expect(m[k]!.contains(ph), isTrue, reason: '$l $k $ph');
        }
        expect(m[k]!.trim(), isNotEmpty, reason: '$l $k');
      }
    }
  });
}
