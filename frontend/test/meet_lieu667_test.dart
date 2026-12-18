// 667 (18/12/2026, Daniel : « quand on choisit le lieu, plus moderne : quand on écrit, ça sélectionne le bon
// endroit ») — suggestions de lieux publics pendant la frappe dans la feuille « Organiser une rencontre ».
// + le nouveau choix de l'heure ouvert depuis la même feuille (« Autre heure »).
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/views/meet667/meet_places667.dart';
import 'package:hopetsit/views/meet667/meet_sheet667.dart' show MeetDraft667;

import 'design667_regles.dart';
import 'lotd_harness.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';
import 'time_sheet667_kit.dart';

Finder k(String s) => find.byKey(ValueKey<String>(s));

Future<void> tapAt(WidgetTester t, Finder f) async {
  await t.ensureVisible(f);
  await t.pump(const Duration(milliseconds: 200));
  await t.tap(f);
  await bSettle(t, frames: 4);
}

const List<MeetPlace667> _pool = <MeetPlace667>[
  MeetPlace667(label: 'Parc Monceau', lat: 48.8797, lng: 2.3090, category: 'park', km: 0.4),
  MeetPlace667(label: 'Square des Batignolles', lat: 48.8876, lng: 2.3165, category: 'park', km: 1.1),
  MeetPlace667(label: 'Parc Martin Luther King', lat: 48.8890, lng: 2.3170, category: 'park', km: 1.6),
  MeetPlace667(label: 'Café de l’Élysée', lat: 48.8700, lng: 2.3160, category: 'restaurant', km: 1.3),
  MeetPlace667(label: 'Grand parc des Buttes', lat: 48.8800, lng: 2.3800, category: 'park', km: 0.2),
];

void main() {
  group('pur', () {
    test('sans accents ni majuscules', () {
      expect(meetFold667('Café de l’Élysée'), "cafe de l'elysee");
      expect(meetFold667('  PARC   Monceau '), 'parc monceau');
      expect(meetFold667('Łazienki-Królewskie'), 'lazienki krolewskie');
    });
    test('« parc » : le plus proche d\'abord, 5 au plus ; rien sous 2 lettres', () {
      expect(meetSuggest667(_pool, 'parc').map((p) => p.label).toList(),
          <String>['Grand parc des Buttes', 'Parc Monceau', 'Parc Martin Luther King']);
      expect(meetSuggest667(_pool, 'p'), isEmpty);
      expect(meetSuggest667(_pool, 'a').length, 0);
      final List<MeetPlace667> many = <MeetPlace667>[
        for (int i = 0; i < 9; i++) MeetPlace667(label: 'Parc $i', lat: 1, lng: 1, category: 'park', km: 9.0 - i),
      ];
      expect(meetSuggest667(many, 'parc').length, 5);
      expect(meetSuggest667(many, 'parc').first.label, 'Parc 8');
    });
    test('accents : « elysee » trouve « Café de l’Élysée », « CAFE » aussi', () {
      expect(meetSuggest667(_pool, 'elysee').single.label, 'Café de l’Élysée');
      expect(meetSuggest667(_pool, 'CAFE').single.label, 'Café de l’Élysée');
    });
    test('un lieu sans position n\'est jamais proposé', () {
      expect(meetSuggest667(const <MeetPlace667>[MeetPlace667(label: 'Parc X')], 'parc'), isEmpty);
    });
    test('distance : mètres, km, miles pour un compte américain', () {
      expect(meetDistance667(0.4, lang: 'fr'), '400 m');
      expect(meetDistance667(0.01, lang: 'fr'), '50 m');
      expect(meetDistance667(1.26, lang: 'fr'), '1,3 km');
      Units657.imperialForTests = true;
      expect(meetDistance667(1.6, lang: 'en'), '1 mi');
      expect(meetDistance667(0.05, lang: 'en'), '0.1 mi');
      Units657.imperialForTests = false;
      expect(meetDistance667(0.4, lang: 'en'), '400 m');
      Units657.imperialForTests = null;
    });
  });

  group('feuille', () {
    setUpAll(bSetUpAll);
    setUp(() {
      funnelSink654 = (_, __) {};
      MeetPlaces667.originOverride = (_) async => (lat: 48.88, lng: 2.32);
      MeetPlaces667.nearbyOverride = (_) async => _pool;
    });
    tearDown(() async {
      funnelSink654 = null;
      MeetPlaces667.originOverride = null;
      MeetPlaces667.nearbyOverride = null;
      MeetDraft667.kept.clear();
      await bTearDown();
    });

    Future<int Function()> open(WidgetTester t, [Fmt f = kClair]) async {
      await t.runAsync(() => bSetUp('owner'));
      int posts = 0;
      sServe(owner: true, more: (String p, String m) {
        if (m == 'POST' && p.endsWith('/pre-meet667/conversation/$kConvId')) {
          posts++;
          return <String, dynamic>{'meet': bMeet(startAt: sAt(1, 18))};
        }
        return <String, dynamic>{};
      });
      await bPump(t, sChat(true), f, frames: 14);
      await tapAt(t, k('meet667_invite_cta'));
      expect(k('meet667_sheet'), findsOneWidget);
      return () => posts;
    }

    Map<String, dynamic> sent() =>
        lotdRequests.lastWhere((r) => r.method == 'POST' && r.path.contains('/pre-meet667/conversation/')).body!;

    testWidgets('rien de tapé : les propositions d\'avant (lieu le plus proche déjà retenu, coche)', (t) async {
      await open(t);
      expect(k('meet667_suggestions'), findsNothing);
      expect(k('meet667_near_0'), findsOneWidget);
      expect(k('meet667_place_ok'), findsOneWidget, reason: 'lieu public retenu par défaut');
    });

    testWidgets('« parc » → liste triée par distance ; un appui retient nom ET position, clavier fermé', (t) async {
      final int Function() posts = await open(t);
      await t.ensureVisible(k('meet667_place_field'));
      await t.enterText(k('meet667_place_field'), 'parc');
      await bSettle(t, frames: 3);
      expect(k('meet667_suggestions'), findsOneWidget);
      expect(k('meet667_near_0'), findsNothing, reason: 'pendant la frappe : la liste remplace les pastilles');
      expect(find.descendant(of: k('meet667_sugg_0'), matching: find.text('Grand parc des Buttes')), findsOneWidget);
      expect(find.descendant(of: k('meet667_sugg_0'), matching: find.text('200 m')), findsOneWidget);
      expect(find.descendant(of: k('meet667_sugg_1'), matching: find.text('Parc Monceau')), findsOneWidget);
      expect(find.descendant(of: k('meet667_sugg_2'), matching: find.text('Parc Martin Luther King')), findsOneWidget);
      expect(k('meet667_sugg_3'), findsNothing);
      expect(k('meet667_use_typed'), findsNothing);
      await tapAt(t, k('meet667_sugg_1'));
      expect(k('meet667_suggestions'), findsNothing);
      expect(k('meet667_place_ok'), findsOneWidget);
      expect(FocusManager.instance.primaryFocus?.context?.widget is EditableText, isFalse, reason: 'clavier fermé');
      await tapAt(t, k('meet667_send'));
      expect(posts(), 1);
      expect(sent()['placeLabel'], 'Parc Monceau');
      expect(sent()['lat'], 48.8797);
      expect(sent()['lng'], 2.3090);
    });

    testWidgets('accents : « elysee » propose « Café de l’Élysée »', (t) async {
      await open(t);
      await t.ensureVisible(k('meet667_place_field'));
      await t.enterText(k('meet667_place_field'), 'elysee');
      await bSettle(t, frames: 3);
      expect(find.descendant(of: k('meet667_sugg_0'), matching: find.text('Café de l’Élysée')), findsOneWidget);
    });

    testWidgets('aucun résultat → « Utiliser “…” » (texte gardé tel quel, sans position) et « Choisir sur la carte »', (t) async {
      final int Function() posts = await open(t);
      await t.ensureVisible(k('meet667_place_field'));
      await t.enterText(k('meet667_place_field'), 'Devant la boulangerie');
      await bSettle(t, frames: 3);
      expect(k('meet667_sugg_0'), findsNothing);
      expect(k('meet667_use_typed'), findsOneWidget);
      expect(k('meet667_sugg_map'), findsOneWidget);
      expect(find.text('Utiliser « Devant la boulangerie »'), findsOneWidget);
      await tapAt(t, k('meet667_use_typed'));
      expect(k('meet667_suggestions'), findsNothing);
      await tapAt(t, k('meet667_send'));
      expect(posts(), 1);
      expect(sent()['placeLabel'], 'Devant la boulangerie');
      expect(sent()['lat'], isNull);
    });

    testWidgets('clavier ouvert (320 px) : la liste reste au-dessus du clavier', (t) async {
      await open(t, kFr320);
      await t.ensureVisible(k('meet667_place_field'));
      t.view.viewInsets = const FakeViewPadding(bottom: 300);
      await bSettle(t, frames: 3);
      await t.enterText(k('meet667_place_field'), 'parc');
      await bSettle(t, frames: 4);
      final Rect r = t.getRect(k('meet667_sugg_0'));
      expect(r.bottom, lessThanOrEqualTo(640 - 300 + 0.5), reason: '1re suggestion visible au-dessus du clavier');
      expect(t.takeException(), isNull);
    });

    for (final (Fmt f, String typed) in <(Fmt, String)>[
      (kClair, 'parc'), (kSombre, 'parc'), (kEn, 'parc'), (kDe320, 'parc'), (kPl320Texte, 'parc'),
      (kFr320Sombre, 'parc'), (kClair, 'Devant la boulangerie'), (kSombre, 'Devant la boulangerie'),
    ]) {
      testWidgets('rendu ${f.name} « $typed » : rien ne déborde, aucun gris, lisible', (t) async {
        Units657.imperialForTests = f.lang == 'en';
        addTearDown(() => Units657.imperialForTests = null);
        await open(t, f);
        await t.ensureVisible(k('meet667_place_field'));
        await t.enterText(k('meet667_place_field'), typed);
        await bSettle(t, frames: 3);
        await bSettle(t, frames: 2);
        if (typed == 'parc' && f.lang == 'en') {
          expect(find.descendant(of: k('meet667_sugg_0'), matching: find.text('0.1 mi')), findsOneWidget);
        }
        // Contraste des textes de la LISTE (le reste de la feuille n'est pas changé ici : voir le rapport).
        final Set<String> mine = <String>{
          for (final Text w in t.widgetList<Text>(find.descendant(of: k('meet667_suggestions'), matching: find.byType(Text))))
            w.data ?? '',
        };
        final List<String> bad = textesPeuLisibles667(t, base: f.dark ? const Color(0xFF210702) : const Color(0xFFFDF6EE))
            .where((String l) => mine.any((String m) => m.isNotEmpty && l.contains('« $m »')))
            .toList();
        expect(bad, isEmpty);
        await bShot(t, 'L_lieu_${typed == 'parc' ? 'parc' : 'aucun'}_${f.name}', f: f);
      });
    }

    testWidgets('choix de l\'heure : « Autre heure » ouvre la nouvelle feuille, 20 h 15 part au serveur', (t) async {
      await open(t);
      await tapAt(t, k('meet667_time_other'));
      expect(k('time667_sheet'), findsOneWidget);
      await pickTimeSheet667(t, 20, 15);
      await tapTimeSheetOk667(t);
      expect(k('time667_sheet'), findsNothing);
      await tapAt(t, k('meet667_send'));
      expect(sent()['time'], '20:15');
    });
  });
}
