// 667 (14/12/2026, accord de Daniel) — le lieu en clair + « Postuler » dans la
// conversation quand un gardien a écrit sans avoir postulé.
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/localization/v565/place667_i18n.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/place667.dart';
import 'package:hopetsit/views/chat_shared/chat_context0812.dart';
import 'package:hopetsit/views/pet_sitter/widgets/short_post_card655.dart';

import 'package:intl/date_symbol_data_local.dart';

import 'lotd_harness.dart';
import 'zoe676i_dates.dart';

const _langs = <String, Locale>{
  'fr': Locale('fr', 'FR'), 'en': Locale('en', 'US'), 'es': Locale('es', 'ES'), 'de': Locale('de', 'DE'),
  'it': Locale('it', 'IT'), 'pt': Locale('pt', 'PT'), 'ko': Locale('ko', 'KR'), 'ja': Locale('ja', 'JP'), 'pl': Locale('pl', 'PL'),
};

Map<String, dynamic> _ctx(Map<String, dynamic> o) => <String, dynamic>{
      'conversationId': 'c1',
      'context': <String, dynamic>{
        'state': 'request_open', 'nextAction': 'apply', 'awaiting': 'provider', 'viewerSide': 'provider',
        'postId': 'p1', 'serviceType': 'day_care', 'petNames': <String>['Rex'], 'petPhoto': '', 'others': 0,
        'slot': <String, dynamic>{'startDay': cetteAnnee676i('12-16'), 'endDay': cetteAnnee676i('12-16'), 'timeFrom': '09:00', 'timeTo': '20:00', 'tbd': false},
        'serviceLocation': 'at_owner', 'placeChosen667': true, 'animalTypes': <String>['dog'], ...o,
      },
    };

void main() {
  setUpAll(() async => initializeDateFormatting());
  setUp(() async => lotdSetUp(role: 'sitter'));

  String say(String? loc, {bool chosen = true, String service = 'house_sitting', String name = 'Corinne', List<String> t = const ['dog'], int n = 1}) =>
      placeSentence667(serviceType: service, serviceLocation: loc, chosen: chosen, ownerFirst: name, petTypes: t, petCount: n);

  testWidgets('la phrase (français)', (t) async {
    await t.pumpWidget(lotdApp(const SizedBox()));
    expect(say('at_owner'), 'Tu gardes son chien chez Corinne');
    expect(say('at_sitter'), 'Tu gardes son chien chez toi');
    expect(say('at_sitter', t: ['cat']), 'Tu gardes son chat chez toi');
    expect(say('at_owner', t: ['rabbit']), 'Tu gardes son animal chez Corinne');
    expect(say('at_owner', t: ['dog', 'cat'], n: 2), 'Tu gardes ses animaux chez Corinne');
    expect(say('at_owner', service: 'home_visit', t: ['cat']), 'Tu passes voir son chat chez Corinne');
    // Lieu par défaut d'un formulaire rapide : jamais affirmé.
    expect(say('at_owner', chosen: false), 'Chez Corinne ou chez toi : à voir ensemble');
    expect(say(null, chosen: false), 'Chez Corinne ou chez toi : à voir ensemble');
    expect(say('both'), 'Chez Corinne ou chez toi, au choix');
    // 667 (maquettes v2, BOB) — promenade : « Départ de chez Corinne » seulement si
    // la prise en charge chez elle est vraiment choisie ; sinon rien. Sans prénom : libellé neutre.
    expect(say('pickup', service: 'dog_walking'), 'Départ de chez Corinne');
    expect(say('pickup', service: 'dog_walking', chosen: false), '');
    expect(say('meeting_point', service: 'dog_walking'), '');
    expect(say('at_owner', name: ''), 'Chez le propriétaire');
    expect(say('at_owner', name: '', chosen: false), 'Chez le propriétaire ou le gardien');
    expect(say('at_sitter', name: ''), 'Tu gardes son chien chez toi');
  });

  testWidgets('9 langues : mêmes clés, aucun trou, aucune clé brute', (t) async {
    final ref = place667I18n['fr']!.keys.toSet();
    expect(place667I18n.keys.toSet(), _langs.keys.toSet());
    for (final e in _langs.entries) {
      expect(place667I18n[e.key]!.keys.toSet(), ref, reason: e.key);
      await t.pumpWidget(lotdApp(const SizedBox(), locale: e.value));
      Get.locale = e.value;
      for (final s in <String>[
        say('at_owner'), say('at_sitter'), say('both'), say('at_owner', chosen: false), say('at_owner', service: 'home_visit'),
        'apply667_chat_status'.tr.replaceAll('{name}', 'Corinne'),
      ]) {
        expect(s, isNotEmpty, reason: e.key);
        expect(s.contains('{') || s.contains('667') || s.contains('587'), isFalse, reason: '${e.key} : $s');
      }
    }
  });

  ShortPostCard655 card(String place) => ShortPostCard655(
        postId: 'p1', accent: const Color(0xFF2563EB), title: 'Garde en journée', dates: 'mer. 16 déc.', km: 4, city: 'Paris',
        gain: '20 €', hint: '', sent: false, reserved: false, boosted: false, time: '09:00 → 20:00', place: place,
        pets: <PostPet>[PostPet.fromJson(const {'id': 'x', 'petName': 'Rex', 'category': 'dog', 'breed': 'Golden retriever', 'age': 3})],
        onOpen: () {},
      );

  testWidgets('carte courte et fiche : le lieu se voit sans rien ouvrir', (t) async {
    lotdPhone(t, width: 320, height: 900);
    final shown = <String>[];
    await t.pumpWidget(lotdApp(Scaffold(body: ListView(children: <Widget>[
      card('Tu gardes son chien chez Corinne'),
      const ApplyFacts661(accent: Color(0xFF2563EB), pets: <PostPet>[], service: 'Garde en journée', date: 'mer. 16 déc.', place: 'Tu gardes son chien chez Corinne'),
    ]))));
    await lotdSettle(t);
    expect(t.takeException(), isNull);
    expect(find.byKey(const ValueKey<String>('short667_place_p1')), findsOneWidget);
    expect(find.byKey(const ValueKey<String>('apply667_place')), findsOneWidget);
    expect(find.text('Tu gardes son chien chez Corinne'), findsNWidgets(2));
    // Rien de coupé : le prénom est lisible à 320 px.
    for (final p in t.renderObjectList<RenderParagraph>(find.descendant(of: find.byKey(const ValueKey<String>('short667_place_p1')), matching: find.byType(RichText)))) {
      if (p.text.toPlainText().contains('Corinne')) shown.add(p.didExceedMaxLines ? 'COUPÉ' : 'ok');
    }
    expect(shown, <String>['ok']);
    await t.pumpWidget(lotdApp(Scaffold(body: card(''))));
    await lotdSettle(t);
    expect(find.byKey(const ValueKey<String>('short667_place_p1')), findsNothing);
  });

  testWidgets('chat : « pas encore postulé » + lieu + « Postuler » ; après, « en attente »', (t) async {
    lotdPhone(t, width: 320);
    var reads = 0;
    final opened = <String>[];
    await t.pumpWidget(lotdApp(Scaffold(body: ChatContextBar0812(
      conversationId: 'c1', peerName: 'Corinne Martin', accent: const Color(0xFF2563EB),
      fetcher: (_) async {
        reads++;
        return reads == 1
            ? _ctx({})
            : _ctx({'state': 'application_waiting_owner', 'nextAction': null, 'awaiting': 'owner', 'applicationId': 'a1',
                'price': {'amount': 20, 'currency': 'EUR', 'feesIncluded': false}});
      },
      onApply667: (id) async => opened.add(id),
    ))));
    await lotdSettle(t);
    expect(t.takeException(), isNull);
    expect(find.text('Postule pour que Corinne puisse te choisir.'), findsOneWidget); // 671 — maquette de Daniel
    // 671 (ZOE, X14) — 320 de large : repliée d'office, les messages restent visibles ; un appui l'ouvre.
    expect(find.text('Postuler'), findsNothing);
    await t.tap(find.byKey(const Key('chat667_chevron')));
    await lotdSettle(t);
    // 677 — la garde en journée garde son nom et reçoit le lieu : il est dans le titre, pas répété dessous.
    expect(find.textContaining(RegExp('Garde en journée · chez.le.propriétaire')), findsOneWidget);
    expect(find.byKey(const Key('chat667_place')), findsNothing);
    expect(find.text('Postuler'), findsOneWidget);
    // Retour haptique : le canal plateforme répond (sinon il n'aboutit jamais en test).
    t.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (call) async => null);
    await t.tap(find.byKey(const Key('chat667_apply')));
    await lotdSettle(t, frames: 8);
    expect(opened, <String>['p1']);
    expect(reads, 2); // relu au retour
    expect(find.byKey(const Key('chat667_apply')), findsNothing);
    expect(find.byKey(const Key('chat667_place')), findsNothing);
  });

  test('propriétaire, ou serveur sans postId : jamais de « Postuler »', () {
    expect(chatActions0812(ChatContext0812.tryParse(_ctx({'viewerSide': 'owner'}))!), isEmpty);
    expect(chatActions0812(ChatContext0812.tryParse(_ctx({'postId': null}))!), isEmpty);
  });

  for (final dark in <bool>[false, true]) {
    testWidgets('image — carte + chat (${dark ? 'sombre' : 'clair'})', (t) async {
      // 667 — cartes au nouveau design, plus hautes ; le bandeau porte le
      // chevron des maquettes (créneau à la ligne) : image de 790 de haut.
      lotdPhone(t, width: 375, height: 900);
      const k = Key('p667');
      await t.pumpWidget(lotdApp(RepaintBoundary(key: k, child: Scaffold(body: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(children: <Widget>[
          card('Tu gardes son chien chez Corinne'),
          card('Chez Corinne ou chez toi : à voir ensemble'),
          ChatContextBar0812(conversationId: 'c1', peerName: 'Corinne', accent: const Color(0xFF2563EB), fetcher: (_) async => _ctx({})),
        ]),
      ))), brightness: dark ? Brightness.dark : Brightness.light));
      await lotdSettle(t);
      expect(t.takeException(), isNull);
      await expectLater(find.byKey(k), matchesGoldenFile('goldens/place667/${dark ? 'sombre' : 'clair'}.png'));
    });
  }
}
