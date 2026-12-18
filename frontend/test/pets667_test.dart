// 667 (18/12/2026) — « Changer mes dates ou mes animaux » : compteur du nombre
// d'animaux dans les deux feuilles de dates (candidats : PostDatesSheet2610 ;
// conversation / réservations : ChangeDatesSheet667). Envoi seulement de ce qui
// change, un seul appel, 409 payée dit, double appui = un envoi, 320 px et gros
// texte, aucune clé brute dans les 9 langues.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/localization/v565/meet667_i18n.dart';
import 'package:hopetsit/localization/v565/pets667_i18n.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/views/chat_shared/chat_change667.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/pets_count667.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_dates_sheet2610.dart';

import 'lotd_harness.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';

Finder k(String s) => find.byKey(ValueKey<String>(s));

Map<String, dynamic> postJson({int animalCount = 0, int pets = 0, String dateMode = 'exact', List<String> services = const <String>['pet_sitting']}) =>
    <String, dynamic>{
      '_id': kPostId, 'id': kPostId, 'postType': 'request', 'serviceTypes': services, 'dateMode': dateMode, 'dayOnly': true,
      if (dateMode != 'tbd') ...<String, dynamic>{
        'startDay': sDay(7), 'endDay': sDay(10), 'startDate': '${sDay(7)}T00:00:00.000Z', 'endDate': '${sDay(10)}T00:00:00.000Z',
      },
      'status': 'open', 'animalCount': animalCount,
      'pets': <Map<String, dynamic>>[for (int i = 0; i < pets; i++) <String, dynamic>{'id': 'pet$i', 'petName': 'Rex$i'}],
      'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille'},
      'createdAt': '2026-12-01T10:00:00Z', 'updatedAt': '2026-12-01T10:00:00Z',
    };

PostModel post({int animalCount = 0, int pets = 0, String dateMode = 'exact'}) =>
    PostModel.fromJson(postJson(animalCount: animalCount, pets: pets, dateMode: dateMode));

List<LotdRequest> patches() => lotdRequests.where((LotdRequest r) => r.method == 'PATCH' && r.path.contains('/posts/')).toList();

/// Clé brute visible : « mot_mot » sans espace, ou un préfixe connu.
bool looksLikeKey(String s) =>
    RegExp(r'^[a-z0-9]+(_[a-z0-9]+)+$').hasMatch(s.trim()) || RegExp(r'(pets667|cand2610|chg667|act667)_').hasMatch(s);

List<String> visibleTexts(WidgetTester t) => <String>[
      for (final Element e in find.byType(Text).evaluate()) ...<String>[
        if ((e.widget as Text).data != null) (e.widget as Text).data!,
        if ((e.widget as Text).textSpan != null) (e.widget as Text).textSpan!.toPlainText(),
      ],
      for (final Element e in find.byType(RichText).evaluate()) (e.widget as RichText).text.toPlainText(),
    ];

void main() {
  setUpAll(bSetUpAll);
  tearDown(() async {
    ChangeDates667.saveOverride = null;
    ChangeDates667.estimateOverride = null;
    await bTearDown();
  });

  group('pur', () {
    test('valeur de départ : celle de la demande, sinon les animaux liés, sinon 1 ; 1 à 50', () {
      expect(startPets667(post(animalCount: 3)), 3);
      expect(startPets667(post(animalCount: 0, pets: 2)), 2);
      expect(startPets667(post()), 1);
      expect(startPets667(post(animalCount: 80)), 50);
      expect(petsWillBeTold667(post(animalCount: 2)), isTrue);
      // 18/12 (BOB) — le serveur déduit maintenant le nombre d'avant (animaux liés, sinon 1) : il prévient toujours.
      expect(petsWillBeTold667(post()), isTrue);
    });
    test('9 langues, mêmes clés, jamais vides, {n} gardé ; titre = mots du site', () {
      final Set<String> ref = pets667I18n['fr']!.keys.toSet();
      for (final String l in <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
        final Map<String, String> m = pets667I18n[l]!;
        expect(m.keys.toSet(), ref, reason: l);
        expect(m.values.where((String v) => v.trim().isEmpty), isEmpty, reason: l);
        expect(m['pets667_count_sr'], contains('{n}'), reason: l);
        expect(meet667I18n[l]!['act667_dates'], m['pets667_title'], reason: 'libellé qui ouvre = titre ($l)');
        expect(meet667I18n[l]!['chg667_dates_title'], m['pets667_title'], reason: l);
      }
      expect(pets667I18n['fr']!['pets667_title'], 'Changer mes dates ou mes animaux');
      expect(pets667I18n['fr']!['pets667_count'], 'Nombre d\'animaux');
    });
  });

  // ═══════════════════ Feuille des candidats (PostDatesSheet2610) ═══════════════════
  group('feuille des dates (candidats)', () {
    final List<bool> closed = <bool>[];
    Future<void> open(WidgetTester t, PostModel p, {Fmt f = kClair, Map<String, dynamic> Function()? patch}) async {
      await t.runAsync(() => bSetUp('owner'));
      closed.clear();
      lotdResponder = (req) => req.method == 'PATCH' ? (patch?.call() ?? <String, dynamic>{'post': postJson()}) : <String, dynamic>{};
      await bPump(
        t,
        Scaffold(
          body: Builder(
            builder: (BuildContext c) => Center(
              child: TextButton(
                key: const Key('open'),
                onPressed: () async => closed.add(await PostDatesSheet2610.show(c, p)),
                child: const Text('ouvrir'),
              ),
            ),
          ),
        ),
        f,
        frames: 3,
      );
      await t.tap(find.byKey(const Key('open')));
      await bSettle(t, frames: 6);
      expect(k('dates2610_sheet'), findsOneWidget);
    }

    Future<void> tapK(WidgetTester t, String key) async {
      await t.ensureVisible(k(key));
      await t.tap(k(key), warnIfMissed: false);
      await bSettle(t, frames: 2);
    }

    String value(WidgetTester t) => (t.widget(k('dates2610_pets_value')) as Text).data!;

    testWidgets('valeur de départ, titre, − ne descend pas sous 1', (t) async {
      await open(t, post(animalCount: 0, pets: 2));
      expect(find.text('Changer mes dates ou mes animaux'), findsOneWidget);
      expect(value(t), '2');
      await tapK(t, 'dates2610_pets_minus');
      expect(value(t), '1');
      await tapK(t, 'dates2610_pets_minus');
      expect(value(t), '1', reason: 'jamais sous 1');
      // Lecteur d'écran : « Nombre d'animaux : 1 ».
      expect(find.bySemanticsLabel('Nombre d\'animaux : 1'), findsOneWidget);
    });

    testWidgets('+ ne dépasse pas 50', (t) async {
      await open(t, post(animalCount: 49));
      expect(value(t), '49');
      await tapK(t, 'dates2610_pets_plus');
      await tapK(t, 'dates2610_pets_plus');
      expect(value(t), '50');
    });

    testWidgets('rien ne change : « Enregistrer » inactif, aucun envoi', (t) async {
      await open(t, post(animalCount: 2));
      await tapK(t, 'dates2610_save');
      await bSettle(t, frames: 3);
      expect(patches(), isEmpty);
      expect(k('dates2610_sheet'), findsOneWidget);
      // + puis − : revenu au départ = toujours rien à envoyer.
      await tapK(t, 'dates2610_pets_plus');
      await tapK(t, 'dates2610_pets_minus');
      await tapK(t, 'dates2610_save');
      expect(patches(), isEmpty);
    });

    testWidgets('seul le nombre change : un envoi avec animalCount, sans dates ; feuille fermée', (t) async {
      await open(t, post(animalCount: 2));
      await tapK(t, 'dates2610_pets_plus');
      expect(find.text('Les personnes qui ont répondu seront prévenues pour vérifier leur prix.'), findsOneWidget);
      await tapK(t, 'dates2610_save');
      await bSettle(t, frames: 6);
      expect(patches(), hasLength(1));
      final Map<String, dynamic> b = patches().single.body!;
      expect(b['animalCount'], 3);
      for (final String x in <String>['startDate', 'endDate', 'startDay', 'endDay', 'dateMode', 'dayOnly']) {
        expect(b.containsKey(x), isFalse, reason: '$x non renvoyé');
      }
      expect(k('dates2610_sheet'), findsNothing);
      expect(closed, <bool>[true], reason: 'l\'écran d\'origine relit la demande');
    });

    testWidgets('dates et nombre : UN seul envoi avec les deux', (t) async {
      await open(t, post(animalCount: 1));
      // Dates : passer en « dates approximatives » change la demande.
      await tapK(t, 'dates2610_mode_approx');
      await tapK(t, 'dates2610_pets_plus');
      await tapK(t, 'dates2610_save');
      await bSettle(t, frames: 6);
      expect(patches(), hasLength(1));
      final Map<String, dynamic> b = patches().single.body!;
      expect(b['animalCount'], 2);
      expect(b['dateMode'], 'approx');
      expect(b['startDay'], sDay(7));
    });

    testWidgets('seules les dates changent : rien de nouveau (pas d\'animalCount)', (t) async {
      await open(t, post(animalCount: 1));
      await tapK(t, 'dates2610_mode_approx');
      await tapK(t, 'dates2610_save');
      await bSettle(t, frames: 6);
      expect(patches(), hasLength(1));
      expect(patches().single.body!.containsKey('animalCount'), isFalse);
    });

    testWidgets('409 payée : message simple, feuille ouverte, valeur gardée', (t) async {
      await open(t, post(animalCount: 2),
          patch: () => <String, dynamic>{'__status': 409, 'code': 'POST_PAID_LOCKED', 'error': 'paid'});
      await tapK(t, 'dates2610_pets_plus');
      await tapK(t, 'dates2610_save');
      await bSettle(t, frames: 6);
      expect(find.text('chg667_locked'.tr), findsOneWidget);
      expect('chg667_locked'.tr, startsWith('Cette demande est déjà payée'));
      expect(k('dates2610_sheet'), findsOneWidget);
      expect(value(t), '3', reason: 'rien n\'est perdu');
    });

    testWidgets('double appui sur « Enregistrer » : un seul envoi', (t) async {
      await open(t, post(animalCount: 2));
      await tapK(t, 'dates2610_pets_plus');
      await t.ensureVisible(k('dates2610_save'));
      await t.tap(k('dates2610_save'));
      await t.tap(k('dates2610_save'), warnIfMissed: false);
      await bSettle(t, frames: 6);
      expect(patches(), hasLength(1));
    });

    for (final Fmt f in <Fmt>[kPl320Texte, const Fmt('de_320_texte130', lang: 'de', w: 320, h: 640, text: 1.3), kFr320Sombre]) {
      testWidgets('320 px, gros texte : aucun débordement, titre entier (${f.name})', (t) async {
        await open(t, post(animalCount: 2), f: f);
        await tapK(t, 'dates2610_pets_plus');
        expect(t.takeException(), isNull);
        final Size minus = t.getSize(k('dates2610_pets_minus'));
        expect(minus.width, greaterThanOrEqualTo(44));
        expect(minus.height, greaterThanOrEqualTo(44));
        expect(find.text('pets667_title'.tr), findsOneWidget);
      });
    }

    for (final String l in <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
      testWidgets('aucune clé visible ($l)', (t) async {
        await open(t, post(animalCount: 2), f: Fmt('k_$l', lang: l));
        await tapK(t, 'dates2610_pets_plus');
        final List<String> bad = visibleTexts(t).where(looksLikeKey).toList();
        expect(bad, isEmpty, reason: '$l : $bad');
      });
    }
  });

  // ═══════════ Conversation / réservations (ChangeDatesSheet667) ═══════════
  group('« Changer mes dates ou mes animaux » (conversation)', () {
    Future<void> open(WidgetTester t, PostModel p, {Fmt f = kClair}) async {
      await t.runAsync(() => bSetUp('owner'));
      sServe(owner: true);
      ChangeDates667.estimateOverride = (_) async => null;
      await bPump(
        t,
        Scaffold(body: ChangeDatesSheet667(post: p, app: null, peerFirst: 'Léa', accent: const Color(0xFFE53715))),
        f,
        frames: 4,
      );
    }

    testWidgets('seul le nombre : un envoi sans dates ; double appui = un envoi', (t) async {
      final List<Map<String, dynamic>> sent = <Map<String, dynamic>>[];
      final Completer<void> gate = Completer<void>();
      ChangeDates667.saveOverride = (String id, Map<String, dynamic> b) {
        sent.add(b);
        return gate.future;
      };
      await open(t, post(animalCount: 1));
      expect(find.text('Changer mes dates ou mes animaux'), findsOneWidget);
      expect((t.widget(k('dates2610_pets_value')) as Text).data, '1');
      await t.ensureVisible(k('dates2610_pets_plus'));
      await t.tap(k('dates2610_pets_plus'));
      await bSettle(t, frames: 2);
      await t.ensureVisible(k('chg667_save'));
      await t.tap(k('chg667_save'));
      await t.pump();
      await t.tap(k('chg667_save'), warnIfMissed: false);
      await t.pump();
      expect(sent, <Map<String, dynamic>>[<String, dynamic>{'animalCount': 2}]);
      gate.complete();
      await bSettle(t, frames: 3);
    });

    testWidgets('rien ne change : confirmer impossible', (t) async {
      int saves = 0;
      ChangeDates667.saveOverride = (String id, Map<String, dynamic> b) async => saves++;
      await open(t, post(animalCount: 2));
      await t.ensureVisible(k('chg667_save'));
      await t.tap(k('chg667_save'), warnIfMissed: false);
      await bSettle(t, frames: 3);
      expect(saves, 0);
    });

    testWidgets('409 payée : message simple, fenêtre ouverte, valeur gardée', (t) async {
      ChangeDates667.saveOverride = (String id, Map<String, dynamic> b) async =>
          throw ApiException('paid', statusCode: 409, details: <String, dynamic>{'code': 'POST_PAID_LOCKED'});
      await open(t, post(animalCount: 2));
      await t.ensureVisible(k('dates2610_pets_plus'));
      await t.tap(k('dates2610_pets_plus'));
      await bSettle(t, frames: 2);
      await t.ensureVisible(k('chg667_save'));
      await t.tap(k('chg667_save'));
      await bSettle(t, frames: 4);
      expect(k('chg667_err'), findsOneWidget);
      expect(find.textContaining('Cette demande est déjà payée'), findsOneWidget);
      expect(k('chg667_dates_sheet'), findsOneWidget);
      expect((t.widget(k('dates2610_pets_value')) as Text).data, '3');
    });

    testWidgets('dates et nombre : un seul envoi avec les deux', (t) async {
      final List<Map<String, dynamic>> sent = <Map<String, dynamic>>[];
      ChangeDates667.saveOverride = (String id, Map<String, dynamic> b) async => sent.add(b);
      await open(t, post(animalCount: 1));
      await t.ensureVisible(k('dates2610_pets_plus'));
      await t.tap(k('dates2610_pets_plus'));
      await bSettle(t, frames: 2);
      await t.tap(k('chg667_start'));
      await bSettle(t, frames: 3);
      final DateTime d = sAt(8, 0);
      if (d.month != sAt(7, 0).month) return; // fin de mois : le calendrier change de page
      await t.tap(find.text('${d.day}').last);
      await bSettle(t, frames: 2);
      final Finder ok = find.text('OK');
      if (ok.evaluate().isNotEmpty) await t.tap(ok.last);
      await bSettle(t, frames: 4);
      await t.ensureVisible(k('chg667_save'));
      await t.tap(k('chg667_save'));
      await bSettle(t, frames: 4);
      expect(sent, hasLength(1));
      expect(sent.single['animalCount'], 2);
      expect(sent.single['startDay'], sDay(8));
    });

    for (final Fmt f in <Fmt>[kPl320Texte, const Fmt('de_320_texte130', lang: 'de', w: 320, h: 640, text: 1.3), kSombre]) {
      testWidgets('320 px, gros texte, sombre : aucun débordement (${f.name})', (t) async {
        await open(t, post(animalCount: 2), f: f);
        await t.ensureVisible(k('dates2610_pets_plus'));
        await t.tap(k('dates2610_pets_plus'));
        await bSettle(t, frames: 2);
        expect(t.takeException(), isNull);
        final List<String> bad = visibleTexts(t).where(looksLikeKey).toList();
        expect(bad, isEmpty, reason: '$bad');
      });
    }
  });
}
