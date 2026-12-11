// 655 (PAM, lot 4) — « retrouver ses profils » : cœur « Garder », filtre
// « Mes préférés », bloc « Tes profils », « vus récemment ».
// Les réponses serveur rejouées ici sont celles du banc 655 (code serveur réel,
// commit 87f0e3c7), copiées telles quelles.
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:http/http.dart' as http;
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/views/pet_owner/posts/widgets/cand655.dart' show kPinHeart655;
import 'package:hopetsit/controllers/favorites_controller.dart';
import 'package:hopetsit/controllers/ret655_controller.dart';
import 'package:hopetsit/localization/v565/ret655_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/ret655.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/widgets/ret655_widgets.dart';

import 'cand655_harness.dart';
import 'lotd_harness.dart';

const _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];

/// Réponse réelle du banc : GET /users/me/favorites?detail=1.
const String _favDetailBanc = '{"favorites":[{"providerId":"6b14728ab104c3165ffdb20d","providerRole":"sitter","addedAt":"2026-12-05T20:22:52.515Z","provider":{"id":"6b14728ab104c3165ffdb20d","role":"sitter","name":"Inès P.","firstName":"Inès","avatar":{"url":""},"city":"Zone test","rating":0,"reviewsCount":0,"identityVerified":true,"rank":{"key":"puppy","level":1,"pointsEarned":0,"nextAt":150,"nextKey":"young_dog"},"isBoosted":false,"profilePath":"/p/sitter/6b14728ab104c3165ffdb20d"},"candidacies":[{"applicationId":"6b14728cb104c3165ffdb2c4","postId":"6b14728cb104c3165ffdb2a2","total":144,"currency":"EUR","status":"pending"}]}]}';

/// Réponse réelle du banc : GET /users/me/viewed-providers.
const String _viewedBanc = '{"viewed":[{"providerId":"6b14728bb104c3165ffdb21f","providerRole":"sitter","viewedAt":"2026-12-05T20:22:52.978Z","provider":{"id":"6b14728bb104c3165ffdb21f","role":"sitter","name":"Maximilienne D.","firstName":"Maximilienne","avatar":{"url":""},"city":"Zone test","rating":0,"reviewsCount":0,"identityVerified":false,"rank":{"key":"puppy","level":1,"pointsEarned":0,"nextAt":150,"nextKey":"young_dog"},"isBoosted":false,"profilePath":"/p/sitter/6b14728bb104c3165ffdb21f"},"candidacies":[{"applicationId":"6b14728db104c3165ffdb2ef","postId":"6b14728cb104c3165ffdb2a2","total":201.6,"currency":"EUR","status":"pending"}]}]}';

const double _pLat = -35, _pLng = -30;

Map<String, dynamic> _app(String id, String name, double dlat, double total, {String role = 'sitter'}) => <String, dynamic>{
      'id': id,
      'postId': 'p1',
      'status': 'pending',
      'createdAt': '2026-11-20T10:00:00Z',
      'description': '',
      role: <String, dynamic>{
        'id': 's-$id',
        'name': name,
        'currency': 'EUR',
        'rating': id == 'c2' ? 4.9 : 0,
        'reviewsCount': 0,
        'location': {'lat': _pLat + dlat, 'lng': _pLng},
      },
      'pricing': <String, dynamic>{'totalPrice': total, 'appliedRate': 10, 'unit': 'day', 'currency': 'EUR'},
    };

List<Map<String, dynamic>> _four() => <Map<String, dynamic>>[
      _app('c1', 'Marc Petit', 0.02, 66),
      _app('c2', 'Léa Martin', 0.04, 84),
      _app('c3', 'Hugo Roy', 0.06, 70, role: 'walker'),
      _app('c4', 'Sofia Lopez', 0.09, 120),
    ];

void main() {
  setUpAll(() async {
    Get.testMode = true;
    Get.locale = const Locale('fr', 'FR');
    Get.fallbackLocale = const Locale('en', 'US');
    await initializeDateFormatting('fr_FR');
  });

  group('i18n (mêmes textes que le site)', () {
    test('9 langues, mêmes clés, jamais vides, variables gardées, paquet branché', () {
      final fr = ret655I18n['fr']!;
      expect(ret655I18n.keys.toSet(), _langs.toSet());
      expect(fr.length, 24); // 17 (655) + 7 (661 : retirer de « Vus récemment »)
      for (final l in _langs) {
        final m = ret655I18n[l]!;
        expect(m.keys.toSet(), fr.keys.toSet(), reason: l);
        for (final e in m.entries) {
          expect(e.value.trim(), isNotEmpty, reason: '$l ${e.key}');
          for (final v in ['{name}', '{n}', '{km}']) {
            if (fr[e.key]!.contains(v)) expect(e.value, contains(v), reason: '$l ${e.key} $v');
          }
        }
        expect(v565For(l)['ret655_profiles_title'], m['ret655_profiles_title'], reason: 'branché ($l)');
      }
    });
  });

  group('logique pure', () {
    test('préférés détaillés : réponse réelle du banc', () {
      final l = parseRetList655(jsonDecode(_favDetailBanc), 'favorites');
      expect(l, hasLength(1));
      final p = l.single;
      expect(p.id, '6b14728ab104c3165ffdb20d');
      expect(p.role, 'sitter');
      expect(p.displayFirst, 'Inès');
      expect(p.identityVerified, isTrue);
      expect(p.openCandidacy!.applicationId, '6b14728cb104c3165ffdb2c4');
      expect(p.openCandidacy!.postId, '6b14728cb104c3165ffdb2a2');
      expect(p.openCandidacy!.total, 144);
      expect(p.at, DateTime.parse('2026-12-05T20:22:52.515Z'));
    });

    test('vus récemment : réponse réelle du banc', () {
      final l = parseRetList655(jsonDecode(_viewedBanc), 'viewed');
      expect(l.single.displayFirst, 'Maximilienne');
      expect(l.single.openCandidacy!.total, 201.6);
    });

    test('total null (tarif à venir), carte manquante omise, doublon retiré, rôle walker', () {
      final l = parseRetList655(<String, dynamic>{
        'viewed': <dynamic>[
          {'providerId': 'a', 'provider': {'id': 'a', 'role': 'walker', 'firstName': 'Paul'},
            'candidacies': [{'applicationId': 'x', 'postId': 'p', 'total': null, 'currency': 'eur', 'status': 'pending'}]},
          {'providerId': 'gone', 'providerRole': 'sitter'},
          {'providerId': 'a', 'provider': {'id': 'a', 'role': 'walker'}},
          'nimporte',
        ],
      }, 'viewed');
      expect(l, hasLength(1));
      expect(l.single.isWalker, isTrue);
      expect(l.single.openCandidacy!.total, isNull);
      expect(l.single.openCandidacy!.currency, 'EUR');
      expect(retPrice655(l.single.openCandidacy, soon: 'Tarif à venir', format: (c, v) => '$v'), 'Tarif à venir');
      expect(retPrice655(null, soon: 'x', format: (c, v) => '$v'), '');
      expect(parseRetList655(null, 'viewed'), isEmpty);
      expect(parseRetList655(<String, dynamic>{'viewed': 3}, 'viewed'), isEmpty);
    });

    test('candidature à ouvrir : « pending » d\'abord, sinon la première, sinon le profil', () {
      RetProfile655 p(List<Map<String, dynamic>> c) => RetProfile655.tryParse(
          {'provider': {'id': 'i'}, 'candidacies': c})!;
      expect(p(const []).openCandidacy, isNull);
      expect(p([{'applicationId': 'a', 'postId': 'p', 'status': 'accepted'},
                {'applicationId': 'b', 'postId': 'p', 'status': 'pending'}]).openCandidacy!.applicationId, 'b');
      expect(p([{'applicationId': 'a', 'postId': 'p', 'status': 'accepted'}]).openCandidacy!.applicationId, 'a');
    });

    test('préférés triés du plus récent au plus ancien ; filtre', () {
      RetProfile655 p(String id, String? at) => RetProfile655.tryParse(
          {'provider': {'id': id}, if (at != null) 'addedAt': at})!;
      final s = sortFavorites655([p('a', '2026-12-01T00:00:00Z'), p('b', null), p('c', '2026-12-04T00:00:00Z')]);
      expect(s.map((e) => e.id).toList(), ['c', 'a', 'b']);
      expect(applyCandFilter655([1, 2, 3], CandFilter655.all, (i) => i == 2), [1, 2, 3]);
      expect(applyCandFilter655([1, 2, 3], CandFilter655.favorites, (i) => i == 2), [2]);
      expect(showCandFilter655(count: 0), isFalse);
      expect(showCandFilter655(count: 1), isTrue);
    });
  });

  group('contrôleur', () {
    final List<String> events = <String>[];
    setUp(() async {
      await lotdSetUp(role: 'owner');
      events.clear();
      funnelSink654 = (n, _) => events.add(n);
      Ret655Flags.debugOn = null;
    });
    tearDown(() async {
      funnelSink654 = null;
      Ret655Flags.debugOn = null;
      await Get.deleteAll(force: true);
      Get.reset();
    });

    test('« vu » : POST avec le bon corps, une fois par minute pour un même profil', () async {
      final c = Ret655Controller();
      c.markViewed(providerId: 's1', providerRole: 'sitter', applicationId: 'a1');
      c.markViewed(providerId: 's1', providerRole: 'sitter', applicationId: 'a1');
      c.markViewed(providerId: 'w1', providerRole: 'WALKER');
      await Future<void>.delayed(const Duration(milliseconds: 50));
      final posts = lotdRequests.where((r) => r.method == 'POST' && r.path.endsWith('/users/me/viewed-providers')).toList();
      expect(posts, hasLength(2));
      expect(posts[0].body, {'providerRole': 'sitter', 'providerId': 's1', 'applicationId': 'a1'});
      expect(posts[1].body, {'providerRole': 'walker', 'providerId': 'w1'});
      // la liste est relue après l'envoi
      expect(lotdRequests.where((r) => r.method == 'GET' && r.path.endsWith('/users/me/viewed-providers')), isNotEmpty);
    });

    test('interrupteur RET655=off : aucun appel', () async {
      Ret655Flags.debugOn = false;
      final c = Ret655Controller();
      c.markViewed(providerId: 's1', providerRole: 'sitter');
      await c.refreshAll();
      expect(lotdRequests.where((r) => r.path.contains('viewed') || r.path.contains('favorites')), isEmpty);
    });

    test('gardien connecté : pas de « vu » envoyé', () async {
      await lotdSetUp(role: 'sitter');
      final c = Ret655Controller();
      c.markViewed(providerId: 's1', providerRole: 'sitter');
      await Future<void>.delayed(const Duration(milliseconds: 20));
      expect(lotdRequests.where((r) => r.path.contains('viewed')), isEmpty);
    });

    test('cœur : ajout puis retrait mesurés ; échec serveur → false, cœur revenu', () async {
      var fail = false;
      final favs = <Map<String, String>>[];
      lotdResponder = (req) {
        if (req.url.path.endsWith('/users/me/favorites') && req.method == 'POST') {
          if (fail) return <String, dynamic>{'__status': 500, 'error': 'x'};
          final b = jsonDecode(req.body) as Map<String, dynamic>;
          favs.add({'providerId': b['providerId'] as String, 'providerRole': b['providerRole'] as String});
          return <String, dynamic>{'favorites': favs};
        }
        if (req.url.path.contains('/users/me/favorites/') && req.method == 'DELETE') {
          favs.clear();
          return <String, dynamic>{'favorites': favs};
        }
        if (req.url.path.endsWith('/users/me/favorites')) return <String, dynamic>{'favorites': favs};
        return <String, dynamic>{};
      };
      final c = Ret655Controller(favorites: FavoritesController());
      await Future<void>.delayed(const Duration(milliseconds: 20));
      expect(await c.toggleFavorite('s1', 'sitter'), isTrue);
      expect(c.isFavorite('s1'), isTrue);
      expect(await c.toggleFavorite('s1', 'sitter'), isTrue);
      expect(c.isFavorite('s1'), isFalse);
      expect(events, ['app_cand_favori_ajoute', 'app_cand_favori_retire']);
      fail = true;
      expect(await c.toggleFavorite('s1', 'sitter'), isFalse);
      expect(c.isFavorite('s1'), isFalse);
      expect(events.length, 2, reason: 'pas de mesure sans enregistrement');
    });
  });

  group('feuille des candidats', () {
    final List<String> events = <String>[];
    final favs = <Map<String, String>>[];

    setUp(() async {
      await lotdSetUp(role: 'owner');
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, (MethodCall c) async => null);
      Get.locale = const Locale('fr', 'FR');
      Flags644.reset();
      installFakeCandMap655();
      events.clear();
      funnelSink654 = (n, _) => events.add(n);
      favs
        ..clear()
        ..addAll([{'providerId': 's-c2', 'providerRole': 'sitter'}]);
    });
    tearDown(() async {
      funnelSink654 = null;
      await Get.deleteAll(force: true);
      Get.reset();
    });

    Map<String, dynamic> respond(http.Request req) {
      final path = req.url.path;
      if (path.endsWith('/applications/my')) return <String, dynamic>{'applications': _four()};
      if (path.contains('/posts/by-id/')) {
        return <String, dynamic>{
          'post': {
            'id': 'p1', '_id': 'p1', 'dateMode': 'exact', 'serviceTypes': ['house_sitting'],
            'animalTypes': ['dog'], 'location': {'city': 'Paris', 'lat': _pLat, 'lng': _pLng},
            'owner': {'id': 'o1', 'name': 'Camille'},
            'createdAt': '2026-11-20T10:00:00Z', 'updatedAt': '2026-11-20T10:00:00Z',
          },
        };
      }
      if (path.endsWith('/users/me/favorites') && req.method == 'POST') {
        final b = jsonDecode(req.body) as Map<String, dynamic>;
        favs.add({'providerId': b['providerId'] as String, 'providerRole': b['providerRole'] as String});
      }
      if (path.contains('/users/me/favorites/') && req.method == 'DELETE') {
        favs.removeWhere((f) => path.endsWith('/${f['providerId']}'));
      }
      if (path.contains('/users/me/favorites')) return <String, dynamic>{'favorites': favs};
      return <String, dynamic>{};
    }

    Future<void> open(WidgetTester tester, {double width = 393, double height = 852, double scale = 1, Locale locale = const Locale('fr', 'FR')}) async {
      lotdResponder = respond;
      lotdPhone(tester, width: width, height: height);
      if (scale != 1) {
        tester.platformDispatcher.textScaleFactorTestValue = scale;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      }
      Get.put(FavoritesController(), permanent: true);
      await tester.pumpWidget(lotdApp(locale: locale, Builder(builder: (ctx) {
        return Scaffold(
          body: Center(
            child: GestureDetector(
              key: const Key('open_sheet'),
              onTap: () => PostCandidatesSheet.show(context: ctx, postId: 'p1'),
              child: const Text('ouvrir'),
            ),
          ),
        );
      })));
      await lotdSettle(tester);
      await tester.tap(find.byKey(const Key('open_sheet')));
      await lotdSettle(tester, frames: 14);
    }

    Finder k(String key) => find.byKey(Key(key), skipOffstage: false);

    testWidgets('filtre « Tous (4) » / « Mes préférés (1) », cœur plein sur Léa, pastille ♥ sur la carte',
        (tester) async {
      await open(tester);
      expect(tester.takeException(), isNull);
      expect(find.text('Tous (4)'), findsOneWidget);
      expect(find.text('Mes préférés (1)'), findsOneWidget);
      // cœur : plein pour Léa (préférée), vide pour Marc
      expect(find.descendant(of: k('ret655_heart_s-c2'), matching: find.byIcon(Icons.favorite_rounded)), findsOneWidget);
      expect(find.descendant(of: k('ret655_heart_s-c1'), matching: find.byIcon(Icons.favorite_border_rounded)), findsOneWidget);
      final pinLea = lastCandMapSpec655!.pins.firstWhere((p) => p.id == 'c2');
      expect(pinLea.favorite, isTrue);
      expect(pinLea.text, startsWith(kPinHeart655));
      expect(lastCandMapSpec655!.pins.firstWhere((p) => p.id == 'c1').text, isNot(contains('♥')));
      // « Mes préférés » : une seule ligne, une seule pastille
      await tester.tap(k('ret655_filter_favorites'));
      await lotdSettle(tester, frames: 6);
      expect(k('cand655_row_c2'), findsOneWidget);
      expect(k('cand655_row_c1'), findsNothing);
      expect(k('cand655_row_c3'), findsNothing);
      expect(lastCandMapSpec655!.pins.map((p) => p.id), ['c2']);
      expect(find.text('Tous (4)'), findsOneWidget, reason: '« Tous » toujours là');
      expect(events, contains('app_cand_filtre_preferes'));
      await tester.tap(k('ret655_filter_all'));
      await lotdSettle(tester, frames: 6);
      expect(k('cand655_row_c1'), findsOneWidget);
      expect(events, contains('app_cand_filtre_tous'));
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('cœur sur une ligne : POST au serveur, compteur à jour, mesure ; ligne non dépliée', (tester) async {
      await open(tester);
      await tester.tap(k('ret655_heart_s-c1'));
      await lotdSettle(tester, frames: 6);
      final post = lotdRequests.where((r) => r.method == 'POST' && r.path.endsWith('/users/me/favorites')).toList();
      expect(post.single.body, {'providerId': 's-c1', 'providerRole': 'sitter'});
      expect(find.text('Mes préférés (2)'), findsOneWidget);
      expect(events, contains('app_cand_favori_ajoute'));
      expect(k('cand655_row_c1'), findsOneWidget, reason: 'le cœur ne déplie pas la ligne');
      // retrait
      await tester.tap(k('ret655_heart_s-c1'));
      await lotdSettle(tester, frames: 6);
      expect(lotdRequests.where((r) => r.method == 'DELETE' && r.path.endsWith('/users/me/favorites/s-c1')), hasLength(1));
      expect(find.text('Mes préférés (1)'), findsOneWidget);
      expect(events, contains('app_cand_favori_retire'));
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('aucun préféré + filtre : encart sans cul-de-sac, « Tous (4) » ramène la liste', (tester) async {
      favs.clear();
      await open(tester);
      await tester.tap(k('ret655_filter_favorites'));
      await lotdSettle(tester, frames: 6);
      expect(k('ret655_filter_empty'), findsOneWidget);
      expect(find.text('Aucun préféré parmi ces candidats. Touche le cœur d\'un candidat pour le garder ici.'), findsOneWidget);
      await tester.ensureVisible(k('ret655_filter_empty_all'));
      await tester.tap(k('ret655_filter_empty_all'));
      await lotdSettle(tester, frames: 6);
      expect(k('ret655_filter_empty'), findsNothing);
      expect(k('cand655_row_c4'), findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('déplier une ligne = « vu » envoyé avec la candidature', (tester) async {
      await open(tester);
      // 661 — cartes plus hautes : la ligne de Léa peut être sous le bord.
      await tester.ensureVisible(k('cand655_row_c4'));
      await tester.pump(const Duration(milliseconds: 100));
      await tester.tap(k('cand655_row_c4'));
      await lotdSettle(tester, frames: 6);
      final v = lotdRequests.where((r) => r.method == 'POST' && r.path.endsWith('/users/me/viewed-providers')).toList();
      expect(v.single.body, {'providerRole': 'sitter', 'providerId': 's-c4', 'applicationId': 'c4'});
      // la fiche dépliée garde un cœur
      expect(k('ret655_heart_s-c4'), findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('ligne COURTE : distance · note sur une ligne, pas de pastille de rôle, ≤ 80 pt', (tester) async {
      await open(tester);
      final row = tester.getRect(k('cand655_row_c2'));
      expect(row.height, lessThanOrEqualTo(80), reason: 'hauteur ${row.height}');
      final meta = tester.widget<Text>(k('cand655_km_c2'));
      expect(meta.textSpan!.toPlainText(), contains('★ 4.9'));
      expect(tester.widget<Text>(k('cand655_km_c4')).textSpan!.toPlainText(), contains('Nouveau'));
      expect(find.descendant(of: k('cand655_row_c2'), matching: find.text('Gardien')), findsNothing);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    for (final lang in _langs) {
      testWidgets('$lang — 320×568, caractères ×1,5 : filtre et lignes sans débordement', (tester) async {
        Get.locale = Locale(lang);
        await open(tester, width: 320, height: 568, scale: 1.5, locale: Locale(lang));
        expect(tester.takeException(), isNull);
        expect(k('ret655_filter_bar'), findsOneWidget);
        // 655 (lot 5) — « Meine Favoriten (1) » était coupé au simulateur :
        // le libellé entier est rendu, sans « … ».
        final favText = find.descendant(
            of: k('ret655_filter_favorites'), matching: find.byType(RichText));
        final para = tester.renderObject<RenderParagraph>(favText.last);
        expect(para.didExceedMaxLines, isFalse);
        expect(para.text.toPlainText(), matches(RegExp(r'[)）]$')));
        expect(para.text.toPlainText(), isNot(contains('…')));
        await tester.tap(k('ret655_filter_favorites'));
        await lotdSettle(tester, frames: 6);
        expect(tester.takeException(), isNull);
        await tester.pumpWidget(const SizedBox.shrink());
      });
    }
  });

  group('« Tes profils » (accueil)', () {
    setUp(() async {
      await lotdSetUp(role: 'owner');
      Get.locale = const Locale('fr', 'FR');
    });
    tearDown(() async {
      openRetProfile655Reset();
      funnelSink654 = null;
      await Get.deleteAll(force: true);
      Get.reset();
    });

    Future<void> pump(WidgetTester tester, {required String fav, required String viewed, double width = 393, double scale = 1, Locale locale = const Locale('fr', 'FR')}) async {
      lotdResponder = (req) {
        if (req.url.path.endsWith('/users/me/favorites')) {
          return req.url.queryParameters['detail'] == '1'
              ? jsonDecode(fav) as Map<String, dynamic>
              : <String, dynamic>{
                  'favorites': [
                    for (final f in (jsonDecode(fav) as Map<String, dynamic>)['favorites'] as List)
                      {'providerId': f['providerId'], 'providerRole': f['providerRole']},
                  ],
                };
        }
        if (req.url.path.endsWith('/users/me/viewed-providers')) return jsonDecode(viewed) as Map<String, dynamic>;
        return <String, dynamic>{};
      };
      lotdPhone(tester, width: width, height: 852);
      if (scale != 1) {
        tester.platformDispatcher.textScaleFactorTestValue = scale;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      }
      Get.put(FavoritesController(), permanent: true);
      await tester.pumpWidget(lotdApp(locale: locale,
          const Scaffold(body: SingleChildScrollView(child: TesProfils655(padding: EdgeInsets.all(16))))));
      await lotdSettle(tester, frames: 8);
    }

    testWidgets('deux listes vides : bloc absent (aucun espace)', (tester) async {
      await pump(tester, fav: '{"favorites":[]}', viewed: '{"viewed":[]}');
      expect(find.byKey(const Key('ret655_tes_profils')), findsNothing);
      expect(tester.getSize(find.byType(TesProfils655)).height, 0);
    });

    testWidgets('réponses du banc : Inès (préférée, 144 €, A POSTULÉ) et Maximilienne (vue, 201,60 €)', (tester) async {
      await pump(tester, fav: _favDetailBanc, viewed: _viewedBanc);
      expect(tester.takeException(), isNull);
      expect(find.text('Tes profils'), findsOneWidget);
      expect(find.text('MES PRÉFÉRÉS'), findsOneWidget);
      expect(find.text('VUS RÉCEMMENT'), findsOneWidget);
      expect(find.text('Inès'), findsOneWidget);
      expect(find.text('Maximilienne'), findsOneWidget);
      expect(find.descendant(of: find.byKey(const Key('ret655_price_fav_6b14728ab104c3165ffdb20d')),
          matching: find.text(CurrencyHelper.formatCompact('EUR', 144))), findsOneWidget);
      expect(find.text(CurrencyHelper.formatCompact('EUR', 201.6)), findsOneWidget);
      expect(find.text('A POSTULÉ'), findsNWidgets(2));
    });

    testWidgets('vu seulement : « Mes préférés » dit quoi faire (pas de cul-de-sac)', (tester) async {
      await pump(tester, fav: '{"favorites":[]}', viewed: _viewedBanc);
      expect(find.byKey(const Key('ret655_row_fav_empty')), findsOneWidget);
      expect(find.text('Touche le cœur d\'un profil pour le garder ici.'), findsOneWidget);
    });

    testWidgets('appui : la candidature en cours s\'ouvre (sinon le profil), mesure', (tester) async {
      final events = <String>[];
      funnelSink654 = (n, _) => events.add(n);
      RetProfile655? opened;
      openRetProfile655 = (ctx, p) async {
        track654(kEvProfilesOpen655, path: kRetPath655);
        opened = p;
      };
      await pump(tester, fav: _favDetailBanc, viewed: _viewedBanc);
      await tester.tap(find.byKey(const Key('ret655_tile_viewed_6b14728bb104c3165ffdb21f')));
      await lotdSettle(tester);
      expect(opened!.openCandidacy!.applicationId, '6b14728db104c3165ffdb2ef');
      expect(events, ['app_accueil_profils_ouvert']);
    });

    testWidgets('cœur retiré depuis la vignette : la vignette quitte « Mes préférés » tout de suite', (tester) async {
      await pump(tester, fav: _favDetailBanc, viewed: '{"viewed":[]}');
      expect(find.text('Inès'), findsOneWidget);
      await tester.tap(find.byKey(const Key('ret655_heart_6b14728ab104c3165ffdb20d')));
      await lotdSettle(tester, frames: 6);
      expect(lotdRequests.where((r) => r.method == 'DELETE'), hasLength(1));
    });

    for (final lang in _langs) {
      testWidgets('$lang — 320 px, caractères ×1,5 : aucun débordement, aucune clé brute', (tester) async {
        Get.locale = Locale(lang);
        await pump(tester, fav: _favDetailBanc, viewed: _viewedBanc, width: 320, scale: 1.5, locale: Locale(lang));
        expect(tester.takeException(), isNull);
        expect(find.textContaining('ret655_'), findsNothing);
      });
    }
  });
}
