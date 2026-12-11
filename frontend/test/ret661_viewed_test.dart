// 661 (Daniel, 09/12/2026) — « Vus récemment » : « × » sur chaque profil,
// appui long « Retirer de la liste », « Profil retiré » + « Annuler »,
// « Tout effacer ». + 2 corrections du journal (BOB, 10/12) : clé retrouvée
// à partir du texte traduit ; « pas de jeton → on sort » dans
// refreshAvailableRoles.
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/controllers/favorites_controller.dart';
import 'package:hopetsit/controllers/ret655_controller.dart';
import 'package:hopetsit/localization/v565/ret655_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/utils/ret655.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/widgets/ret655_widgets.dart';

import 'lotd_harness.dart';
import 'raffine661_harness.dart';

const _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const _s1 = '6b14728bb104c3165ffdb21f';
const _s2 = '6b14728bb104c3165ffdb22a';
const _w1 = '6b14728bb104c3165ffdb23b';

Map<String, dynamic> _entry(String id, String role, String first, String at) => <String, dynamic>{
      'providerId': id,
      'providerRole': role,
      'viewedAt': at,
      'provider': <String, dynamic>{'id': id, 'role': role, 'name': '$first D.', 'firstName': first, 'avatar': {'url': ''}, 'city': 'Zone test', 'rating': 0, 'reviewsCount': 0},
      'candidacies': <dynamic>[],
    };

List<Map<String, dynamic>> _three() => <Map<String, dynamic>>[
      _entry(_s1, 'sitter', 'Maximilienne', '2026-12-10T10:00:00.000Z'),
      _entry(_w1, 'walker', 'Willy', '2026-12-10T09:00:00.000Z'),
      _entry(_s2, 'sitter', 'Sam', '2026-12-10T08:00:00.000Z'),
    ];

RetProfile655 _p(String id, [String role = 'sitter']) =>
    RetProfile655.tryParse(_entry(id, role, 'X$id', '2026-12-10T10:00:00Z'))!;

void main() {
  setUpAll(() async {
    Get.testMode = true;
    Get.locale = const Locale('fr', 'FR');
    Get.fallbackLocale = const Locale('en', 'US');
    await initializeDateFormatting('fr_FR');
  });

  group('i18n 661', () {
    test('7 clés ret661_ dans les 9 langues, non vides, {name} gardé, branchées', () {
      final fr = ret655I18n['fr']!.keys.where((k) => k.startsWith('ret661_')).toSet();
      expect(fr, hasLength(7));
      for (final l in _langs) {
        final m = ret655I18n[l]!;
        for (final k in fr) {
          expect((m[k] ?? '').trim(), isNotEmpty, reason: '$l $k');
          if (ret655I18n['fr']![k]!.contains('{name}')) expect(m[k], contains('{name}'), reason: '$l $k');
          expect(v565For(l)[k], m[k], reason: 'branché $l $k');
        }
      }
      expect(ret655I18n['fr']!['ret661_viewed_removed'], 'Profil retiré');
      expect(ret655I18n['fr']!['ret661_viewed_undo'], 'Annuler');
      expect(ret655I18n['fr']!['ret661_viewed_clear_all'], 'Tout effacer');
    });
  });

  group('logique pure 661', () {
    test('réponse { removed } lue ; 204 vide / ancien serveur → liste vide', () {
      final r = removedViewedEntries661(<String, dynamic>{
        'removed': [
          {'providerId': _s1, 'providerRole': 'sitter', 'applicationId': 'a1', 'viewedAt': '2026-12-10T10:00:00.000Z'},
          {'providerId': '', 'providerRole': 'sitter'},
          'x',
        ],
      });
      expect(r, hasLength(1));
      expect(r.single['providerId'], _s1);
      expect(r.single['applicationId'], 'a1');
      expect(removedViewedEntries661(null), isEmpty);
      expect(removedViewedEntries661(''), isEmpty);
      expect(removedViewedEntries661(<String, dynamic>{}), isEmpty);
    });

    test('« Annuler » : chacun à SA place, les reconsultés en tête, sans doublon', () {
      final a = _p('a'), b = _p('b'), c = _p('c'), d = _p('d');
      expect(reinsertViewed661([a, c], [a, b, c]).map((p) => p.id), ['a', 'b', 'c']);
      expect(reinsertViewed661([], [a, b, c]).map((p) => p.id), ['a', 'b', 'c']);
      expect(reinsertViewed661([d, b], [a, b, c]).map((p) => p.id), ['d', 'a', 'b', 'c']);
    });
  });

  group('journal : clé retrouvée à partir du texte traduit', () {
    test('texte traduit → clé ; texte libre → « texte » ; clé brute inchangée', () {
      final dict = <String, String>{
        'common_error': 'Erreur',
        'cand2610_write_fail': 'Pas enregistré. Réessaie.',
        'hello_name': 'Bonjour {name}',
        'Bad Key': 'Erreur bis',
      };
      expect(snackLogText655('Erreur', 'Pas enregistré. Réessaie.', dict: dict),
          'common_error / cand2610_write_fail');
      expect(snackLogText655('Erreur', 'Camille ne répond pas', dict: dict), 'common_error / texte');
      expect(snackLogText655('common_error', 'Bonjour Camille', dict: dict), 'common_error / texte');
      expect(snackLogText655('Erreur bis', '  Erreur  ', dict: dict), 'texte / common_error');
    });

    test('langue courante : Get.translations sert d\'index inverse', () {
      Get.addTranslations(<String, Map<String, String>>{
        'fr_FR': <String, String>{'common_error': 'Erreur', 'ret661_viewed_err': 'Pas retiré. Réessaie.'},
      });
      Get.locale = const Locale('fr', 'FR');
      expect(snackLogText655('Erreur', 'Pas retiré. Réessaie.'), 'common_error / ret661_viewed_err');
      expect(snackLogText655('Erreur', 'texte inconnu'), 'common_error / texte');
    });
  });

  group('refreshAvailableRoles : pas de jeton → on sort', () {
    setUp(() async {
      await lotdSetUp(role: 'owner');
      lotdResponder = (req) => req.url.path.endsWith('/users/me/roles')
          ? <String, dynamic>{'roles': ['owner', 'sitter']}
          : <String, dynamic>{};
      // laisser finir l'appel lancé à l'initialisation du contrôleur
      await Future<void>.delayed(const Duration(milliseconds: 200));
      lotdRequests.clear();
    });
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    test('rôle posé mais aucun jeton (inscription en cours) : aucun appel', () async {
      await Get.find<GetStorage>().remove(StorageKeys.authToken);
      await Get.find<AuthController>().refreshAvailableRoles();
      expect(lotdRequests.where((r) => r.path.endsWith('/users/me/roles')), isEmpty);
    });

    test('jeton présent : les rôles sont relus', () async {
      expect(Get.find<GetStorage>().read<String>(StorageKeys.authToken), isNotNull,
          reason: 'le harnais pose un jeton');
      await Get.find<AuthController>().refreshAvailableRoles();
      expect(lotdRequests.where((r) => r.path.endsWith('/users/me/roles')), isNotEmpty);
    });
  });

  group('« Vus récemment » : retirer / tout effacer / annuler (écran)', () {
    late List<Map<String, dynamic>> server;
    setUp(() async {
      await lotdSetUp(role: 'owner');
      Get.locale = const Locale('fr', 'FR');
      server = _three();
      lotdResponder = (req) {
        final path = req.url.path;
        if (path.endsWith('/users/me/favorites')) return <String, dynamic>{'favorites': <dynamic>[]};
        if (path.endsWith('/users/me/viewed-providers/restore')) {
          final entries = (jsonDecode(req.body) as Map)['entries'] as List;
          final all = _three();
          for (final e in entries) {
            final full = all.firstWhere((x) => x['providerId'] == (e as Map)['providerId']);
            if (!server.any((x) => x['providerId'] == full['providerId'])) server.add(full);
          }
          server.sort((a, b) => (b['viewedAt'] as String).compareTo(a['viewedAt'] as String));
          return <String, dynamic>{'restored': entries.length};
        }
        if (req.method == 'DELETE' && path.endsWith('/users/me/viewed-providers')) {
          if (req.url.queryParameters['all'] != '1') return <String, dynamic>{'__status': 400};
          final removed = server.map((x) => {'providerId': x['providerId'], 'providerRole': x['providerRole'], 'viewedAt': x['viewedAt']}).toList();
          server.clear();
          return <String, dynamic>{'removed': removed};
        }
        if (req.method == 'DELETE' && path.contains('/users/me/viewed-providers/')) {
          final id = path.split('/').last;
          final hit = server.where((x) => x['providerId'] == id).toList();
          server.removeWhere((x) => x['providerId'] == id);
          return <String, dynamic>{
            'removed': [for (final x in hit) {'providerId': x['providerId'], 'providerRole': x['providerRole'], 'viewedAt': x['viewedAt']}],
          };
        }
        if (path.endsWith('/users/me/viewed-providers')) return <String, dynamic>{'viewed': List<Map<String, dynamic>>.of(server)};
        return <String, dynamic>{};
      };
    });
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    Future<void> pump(WidgetTester tester,
        {double width = 393, double scale = 1, Locale locale = const Locale('fr', 'FR'), Brightness brightness = Brightness.light}) async {
      lotdPhone(tester, width: width, height: 852);
      if (scale != 1) {
        tester.platformDispatcher.textScaleFactorTestValue = scale;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      }
      Get.put(FavoritesController(), permanent: true);
      await tester.pumpWidget(RepaintBoundary(
          key: const Key('ret661_shot'),
          child: lotdApp(locale: locale, brightness: brightness,
              const Scaffold(body: SingleChildScrollView(child: TesProfils655(padding: EdgeInsets.all(16)))))));
      await lotdSettle(tester, frames: 8);
    }

    List<String> names(WidgetTester tester) => Ret655Controller.to.viewed.map((p) => p.displayFirst).toList();

    // 661 (PAM, finition) — captures « Vus récemment » (× et « Tout effacer »).
    for (final b in Brightness.values) {
      testWidgets('capture Vus récemment (${b.name})', (tester) async {
        if (raffine661Dir.isNotEmpty) await tester.runAsync(raffine661LoadFonts);
        await pump(tester, brightness: b);
        expect(tester.takeException(), isNull);
        await raffine661Shot(tester, find.byKey(const Key('ret661_shot')),
            'p61_vus_${b == Brightness.dark ? 'sombre' : 'clair'}');
        await tester.pumpWidget(const SizedBox.shrink());
      });
    }

    testWidgets('« × » : retiré tout de suite, DELETE au serveur, « Profil retiré » + « Annuler » le remet à sa place', (tester) async {
      await pump(tester);
      expect(names(tester), ['Maximilienne', 'Willy', 'Sam']);
      expect(find.byKey(const Key('ret661_remove_$_w1')), findsOneWidget);
      await tester.tap(find.byKey(const Key('ret661_remove_$_w1')));
      await lotdSettle(tester, frames: 6);
      expect(names(tester), ['Maximilienne', 'Sam']);
      final del = lotdRequests.where((r) => r.method == 'DELETE').toList();
      expect(del, hasLength(1));
      expect(del.single.path, endsWith('/users/me/viewed-providers/$_w1'));
      expect(del.single.query['providerRole'], 'walker');
      expect(find.text('Profil retiré'), findsOneWidget);
      expect(find.text('Annuler'), findsOneWidget);
      // les préférés ne sont jamais touchés
      expect(lotdRequests.where((r) => r.path.contains('/favorites') && r.method != 'GET'), isEmpty);

      await tester.tap(find.text('Annuler'));
      await lotdSettle(tester, frames: 8);
      expect(names(tester), ['Maximilienne', 'Willy', 'Sam']);
      final restore = lotdRequests.where((r) => r.path.endsWith('/viewed-providers/restore')).toList();
      expect(restore, hasLength(1));
      expect((restore.single.body!['entries'] as List).single['providerId'], _w1);
      expect(tester.takeException(), isNull);
    });

    testWidgets('appui long : feuille « Retirer de la liste » puis retrait', (tester) async {
      await pump(tester);
      await tester.longPress(find.byKey(const Key('ret655_tile_viewed_$_s2')));
      await lotdSettle(tester, frames: 6);
      expect(find.text('Retirer de la liste'), findsOneWidget);
      await tester.tap(find.byKey(const Key('ret661_viewed_remove_sheet')));
      await lotdSettle(tester, frames: 8);
      expect(names(tester), ['Maximilienne', 'Willy']);
      expect(lotdRequests.where((r) => r.method == 'DELETE').single.path, endsWith('/$_s2'));
    });

    testWidgets('« Tout effacer » en bout de liste : liste vide, bloc masqué, « Annuler » rend tout', (tester) async {
      await pump(tester);
      final clear = find.byKey(const Key('ret661_viewed_clear_all'));
      await tester.ensureVisible(clear);
      await tester.tap(clear);
      await lotdSettle(tester, frames: 6);
      expect(Ret655Controller.to.viewed, isEmpty);
      expect(lotdRequests.where((r) => r.method == 'DELETE').single.query['all'], '1');
      expect(find.byKey(const Key('ret655_tes_profils')), findsNothing);
      expect(find.text('Liste effacée'), findsOneWidget);
      await tester.tap(find.text('Annuler'));
      await lotdSettle(tester, frames: 8);
      expect(names(tester), ['Maximilienne', 'Willy', 'Sam']);
    });

    testWidgets('serveur d\'avant 661 (404) : la liste revient, « Pas retiré. Réessaie. »', (tester) async {
      final base = lotdResponder!;
      lotdResponder = (req) => req.method == 'DELETE' ? <String, dynamic>{'__status': 404} : base(req);
      await pump(tester);
      await tester.tap(find.byKey(const Key('ret661_remove_$_s1')));
      await lotdSettle(tester, frames: 6);
      expect(names(tester), ['Maximilienne', 'Willy', 'Sam']);
      expect(find.text('Pas retiré. Réessaie.'), findsOneWidget);
      expect(find.text('Annuler'), findsNothing);
    });

    for (final lang in _langs) {
      testWidgets('$lang — 320 px, caractères ×1,5 : « × » et « Tout effacer » sans débordement ni clé brute', (tester) async {
        Get.locale = Locale(lang);
        await pump(tester, width: 320, scale: 1.5, locale: Locale(lang));
        expect(tester.takeException(), isNull);
        expect(find.byKey(const Key('ret661_viewed_clear_all')), findsOneWidget);
        expect(find.textContaining('ret661_'), findsNothing);
        expect(find.textContaining('ret655_'), findsNothing);
      });
    }
  });
}
