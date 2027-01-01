// 676 (lot F, PAM) — rencontre gratuite « CHEZ MOI » (points 16 et 17) : mêmes mots que le site, adresse du propriétaire
// montrée au prestataire seulement APRÈS l'accord des deux, itinéraire vers le vrai domicile ; sans chien, pas de parc à
// chiens d'office. Aucune date en dur. Images : MEET667=<dossier> flutter test test/meet676_test.dart
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/localization/v565/rencontre676_i18n.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/services/pre_meet667.dart';
import 'package:hopetsit/utils/map_ui_state.dart';
import 'package:hopetsit/views/boost/coin_shop_screen.dart' show CoinShopScreen;
import 'package:hopetsit/views/meet667/meet_places667.dart';
import 'package:hopetsit/views/meet667/meet_sheet667.dart';

import 'lotd_harness.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';

const String kAddr = '12 rue Jean Robert, 75018 Paris';
const List<String> kLangs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];

Finder k(String s) => find.byKey(ValueKey<String>(s));
Future<void> tapAt(WidgetTester t, Finder f) async {
  await t.ensureVisible(f);
  await t.pump(const Duration(milliseconds: 200));
  await t.tap(f);
  await bSettle(t, frames: 5);
}

const List<MeetPlace667> _pool = <MeetPlace667>[
  MeetPlace667(label: 'Parc à chiens', lat: 48.9025, lng: 2.3516, category: 'park', km: 0.2),
  MeetPlace667(label: 'Plage à chiens', lat: 48.9, lng: 2.35, category: 'beach', km: 0.3),
  MeetPlace667(label: 'Café des Arts', lat: 48.885, lng: 2.321, category: 'restaurant', km: 0.9),
];

/// Ce que le serveur renvoie VRAIMENT pour un domicile (`view` de preMeet667.js).
Map<String, dynamic> homeMeet({
  required bool owner,
  String status = 'PENDING',
  String by = 'owner',
  int days = 1,
  bool point = true,
}) {
  final bool shown = status == 'ACCEPTED' || status == 'COMPLETED';
  return <String, dynamic>{
    ...bMeet(
        startAt: sAt(days, 18), side: owner ? 'owner' : 'provider', proposedBy: by, status: status,
        place: shown ? 'Chez Camille · $kAddr' : 'Chez Camille', lat: null, lng: null),
    'placeKind': 'home',
    'homeAddress': owner || shown ? kAddr : '',
    if (shown && point) 'homeLat676': 48.8871,
    if (shown && point) 'homeLng676': 2.3572,
  };
}

PostModel _post(List<String> species, {List<String> types = const <String>[]}) => PostModel.fromJson(<String, dynamic>{
      'id': kPostId,
      'pets': <dynamic>[for (final String s in species) <String, dynamic>{'id': 'p$s', 'petName': 'Mimi', 'category': s}],
      'animalTypes': types,
    });

void main() {
  group('textes', () {
    test('mêmes mots que le site, 9 langues', () {
      final String ts = File('../website/src/lib/i18n/meetSite667.ts').readAsStringSync();
      const Map<String, String> site = <String, String>{
        'st_invite': 'meet667_st_invite', 'other_time': 'meet667_other_time', 'sheet_move': 'meet667_sheet_move', 'where': 'meet676_where',
        'place_public': 'meet676_place_public', 'home_chip': 'meet676_home_chip', 'address': 'meet676_address',
        'address_hint': 'meet676_address_hint', 'home_safe': 'meet676_home_safe', 'home_wait': 'meet676_home_wait', 'err_address': 'meet676_err_address',
      };
      expect(rencontre676I18n.keys.toList(), kLangs);
      for (final String l in kLangs) {
        final String line = RegExp('^  $l: \\{(.*)\\},\$', multiLine: true).firstMatch(ts)!.group(1)!;
        for (final MapEntry<String, String> e in site.entries) {
          final String said = jsonDecode(RegExp('\\b${e.key}: ("(?:[^"\\\\]|\\\\.)*")').firstMatch(line)!.group(1)!) as String;
          expect(rencontre676I18n[l]![e.value], said, reason: '$l ${e.key}');
        }
        expect(rencontre676I18n[l]!.keys.toSet(), rencontre676I18n['fr']!.keys.toSet(), reason: l);
        expect(rencontre676I18n[l]!['meet676_route_none']!.trim(), isNotEmpty);
      }
    });
  });

  group('données', () {
    test('ancien serveur, sans les nouveaux champs : même objet qu\'avant', () {
      final Map<String, dynamic> raw = bMeet(startAt: sAt(1, 18), side: 'provider');
      for (final Map<String, dynamic> r in <Map<String, dynamic>>[raw, <String, dynamic>{...raw, 'placeKind': '', 'homeAddress': ''}, <String, dynamic>{...raw, 'placeKind': 7, 'homeAddress': null, 'homeLat676': 'x'}]) {
        final PreMeet667 m = PreMeet667.tryParse(r)!;
        expect(m.atHome676, isFalse);
        expect(m.homeAddress676, '');
        expect(m.homeLat676, isNull);
        expect(<dynamic>[m.placeLabel, m.lat, m.lng, m.canAccept, m.hasGeo], <dynamic>['Place de Clichy, Paris', 48.8838, 2.3270, true, true]);
      }
    });
    test('domicile : avant l\'accord aucune adresse pour le prestataire, après oui', () {
      final PreMeet667 before = PreMeet667.tryParse(homeMeet(owner: false))!;
      expect(<dynamic>[before.atHome676, before.homeAddress676, before.homeLat676], <dynamic>[true, '', null]);
      final PreMeet667 after = PreMeet667.tryParse(homeMeet(owner: false, status: 'ACCEPTED'))!;
      expect(<dynamic>[after.homeAddress676, after.homeLat676, after.homeLng676], <dynamic>[kAddr, 48.8871, 2.3572]);
    });
  });

  group('sans chien', () {
    test('espèces', () {
      for (final List<String> l in <List<String>>[<String>['cat'], <String>['Cat', 'Rabbit'], <String>['Chat'], <String>['고양이']]) {
        expect(noDog676(l), isTrue, reason: '$l');
      }
      for (final List<String> l in <List<String>>[<String>[], <String>[''], <String>['dog'], <String>['Cat', 'Dog'], <String>['Chien'], <String>['Perro'], <String>['강아지']]) {
        expect(noDog676(l), isFalse, reason: '$l');
      }
    });
    test('lieux d\'office', () {
      expect(meetNear676(_pool, noDog: true).map((p) => p.label), <String>['Café des Arts']);
      expect(meetNear676(_pool, noDog: false).first.label, 'Parc à chiens');
    });
    test('demande : fiches d\'abord, sinon types écrits ; une fiche sans espèce = on ne sait pas', () {
      expect(MeetPlaces667.speciesOf676(_post(<String>['cat'])), <String>['cat']);
      expect(MeetPlaces667.speciesOf676(_post(<String>[], types: <String>['Cat'])), <String>['Cat']);
      expect(MeetPlaces667.speciesOf676(_post(<String>['cat', ''])), isEmpty);
      expect(MeetPlaces667.speciesOf676(null), isEmpty);
    });
  });

  group('écrans', () {
    setUpAll(bSetUpAll);
    late String species;
    setUp(() {
      species = 'dog';
      funnelSink654 = (_, __) {};
      MeetPlaces667.originOverride = (_) async => (lat: 48.88, lng: 2.32);
      MeetPlaces667.nearbyOverride = (_) async => _pool;
      MeetPlaces667.postOverride676 = (_) async => _post(<String>[species]);
    });
    tearDown(() async {
      funnelSink654 = null;
      MeetPlaces667.originOverride = null;
      MeetPlaces667.nearbyOverride = null;
      MeetPlaces667.postOverride676 = null;
      MeetDraft667.kept.clear();
      pawMapPendingRoute.value = null;
      await bTearDown();
    });

    Future<void> chat(WidgetTester t, bool owner, {Map<String, dynamic>? meet, Map<String, dynamic>? answer, Fmt f = kClair, String role = 'sitter'}) async {
      await t.runAsync(() => bSetUp(owner ? 'owner' : role));
      sServe(owner: owner, meet: meet, more: (String p, String m) => m == 'POST' && p.contains('/pre-meet667/') ? <String, dynamic>{'meet': answer ?? meet ?? homeMeet(owner: owner)} : <String, dynamic>{});
      await bPump(t, sChat(owner), f, frames: 14);
    }

    Map<String, dynamic> sent(String end) => lotdRequests.lastWhere((r) => r.method == 'POST' && r.path.endsWith(end)).body!;
    String screen(WidgetTester t) => <String>[for (final RichText w in t.widgetList<RichText>(find.byType(RichText))) w.text.toPlainText()].join('\n');
    String field(WidgetTester t, String key) => t.widget<TextField>(k(key)).controller!.text;

    testWidgets('propriétaire : « Chez moi » → adresse, qui la verra, envoi sans lieu ni position', (t) async {
      await chat(t, true);
      await sOrganize(t);
      expect(find.text('Lieu'), findsOneWidget);
      expect(k('meet667_place_field'), findsOneWidget, reason: 'lieu public d\'abord, comme sur le site');
      await tapAt(t, k('meet676_home'));
      expect(k('meet667_place_field'), findsNothing);
      expect(find.text('Choisis un lieu public. Ne donne pas ton adresse personnelle.'), findsNothing);
      expect(find.text('Léa ne verra ton adresse qu\'une fois la rencontre acceptée par vous deux.'), findsOneWidget);
      await t.enterText(k('meet676_address_field'), '12');
      await tapAt(t, k('meet667_send'));
      expect(find.text('Indique ton adresse.'), findsOneWidget);
      expect(lotdRequests.where((r) => r.method == 'POST' && r.path.contains('/pre-meet667/')), isEmpty);
      await t.enterText(k('meet676_address_field'), ' $kAddr ');
      await t.pump();
      expect(find.text('Indique ton adresse.'), findsNothing);
      await tapAt(t, k('meet667_send'));
      final Map<String, dynamic> b = sent('/conversation/$kConvId');
      expect(b['placeKind'], 'home');
      expect(b['homeAddress'], kAddr);
      for (final String x in <String>['placeLabel', 'lat', 'lng']) {
        expect(b.containsKey(x), isFalse, reason: x);
      }
    });

    testWidgets('propriétaire : revenu sur « Lieu public », l\'adresse écrite ne part pas', (t) async {
      await chat(t, true);
      await sOrganize(t);
      await tapAt(t, k('meet676_home'));
      await t.enterText(k('meet676_address_field'), kAddr);
      await tapAt(t, k('meet676_public'));
      await tapAt(t, k('meet667_send'));
      final Map<String, dynamic> b = sent('/conversation/$kConvId');
      expect(b['placeLabel'], 'Parc à chiens');
      expect(jsonEncode(b), isNot(contains('Jean Robert')));
      expect(b.containsKey('placeKind'), isFalse);
    });

    testWidgets('propriétaire : fermée sans envoyer, le choix et l\'adresse sont gardés', (t) async {
      await chat(t, true);
      await sOrganize(t);
      await tapAt(t, k('meet676_home'));
      await t.enterText(k('meet676_address_field'), kAddr);
      await t.tap(k('rex667_close'));
      await bSettle(t, frames: 4);
      await sOrganize(t);
      expect(field(t, 'meet676_address_field'), kAddr);
    });

    testWidgets('le gardien propose un parc → le propriétaire répond « Chez moi »', (t) async {
      await chat(t, true, meet: bMeet(startAt: sAt(1, 18), proposedBy: 'provider', place: 'Parc à chiens'), answer: homeMeet(owner: true, status: 'RESCHEDULE_PROPOSED'));
      expect(find.text('Léa te propose cette rencontre. À toi de répondre.'), findsOneWidget);
      expect(find.text('Autre horaire ou autre lieu'), findsOneWidget);
      await tapAt(t, k('meet667_other_time'));
      expect(find.text('Proposer un autre créneau ou un autre lieu'), findsOneWidget);
      await tapAt(t, k('meet676_home'));
      await t.enterText(k('meet676_address_field'), kAddr);
      await tapAt(t, k('meet667_send'));
      final Map<String, dynamic> b = sent('/reschedule');
      expect(<dynamic>[b['placeKind'], b['homeAddress'], b.containsKey('placeLabel')], <dynamic>['home', kAddr, false]);
    });

    testWidgets('le propriétaire accepte un domicile remis par le gardien à une autre heure', (t) async {
      await chat(t, true, meet: homeMeet(owner: true, by: 'provider', status: 'RESCHEDULE_PROPOSED'), answer: homeMeet(owner: true, by: 'provider', status: 'ACCEPTED'));
      await tapAt(t, k('meet667_accept'));
      expect(lotdRequests.where((r) => r.path.endsWith('/accept')).length, 1);
    });

    testWidgets('le propriétaire modifie son domicile : « Chez moi » et son adresse déjà là', (t) async {
      await chat(t, true, meet: homeMeet(owner: true));
      await tapAt(t, k('meet667_edit'));
      expect(field(t, 'meet676_address_field'), kAddr);
      await tapAt(t, k('meet676_public'));
      expect(field(t, 'meet667_place_field'), isNot(contains('Chez')));
    });

    for (final String role in <String>['sitter', 'walker']) {
      testWidgets('$role : avant l\'accord, « Chez Camille » et aucune adresse nulle part', (t) async {
        await chat(t, false, meet: homeMeet(owner: false), role: role);
        expect(screen(t), contains('Chez Camille'));
        expect(screen(t), isNot(contains('Jean Robert')));
        expect(find.text('L\'adresse s\'affiche dès que la rencontre est acceptée par vous deux.'), findsOneWidget);
        expect(k('meet667_route'), findsNothing);
        expect(k('meet667_accept'), findsOneWidget);
      });
    }

    testWidgets('gardien : jamais « Chez moi » quand c\'est lui qui propose', (t) async {
      await chat(t, false);
      await sOrganize(t);
      expect(k('meet667_sheet'), findsOneWidget);
      expect(k('meet676_home'), findsNothing);
      expect(find.text('Choisis un lieu public. Ne donne pas ton adresse personnelle.'), findsOneWidget);
    });

    for (final String st in <String>['PENDING', 'ACCEPTED']) {
      testWidgets('gardien, autre créneau d\'un domicile ($st) : « Chez Camille », pas « Ne donne pas ton adresse » ; le lieu ne part pas', (t) async {
        await chat(t, false, meet: homeMeet(owner: false, status: st), answer: homeMeet(owner: false, by: 'provider', status: 'RESCHEDULE_PROPOSED'));
        await tapAt(t, k(st == 'PENDING' ? 'meet667_other_time' : 'meet667_edit'));
        expect(find.descendant(of: k('meet676_home'), matching: find.text('Chez Camille')), findsOneWidget);
        expect(k('meet676_home_wait'), findsOneWidget);
        expect(find.text('Choisis un lieu public. Ne donne pas ton adresse personnelle.'), findsNothing);
        await tapAt(t, k('meet667_time_10_0'));
        await tapAt(t, k('meet667_send'));
        final Map<String, dynamic> b = sent('/reschedule');
        expect(b.keys.toSet(), <String>{'day', 'time', 'durationMin'});
      });
    }

    testWidgets('gardien : il peut aussi proposer un lieu public à la place', (t) async {
      await chat(t, false, meet: homeMeet(owner: false), answer: bMeet(startAt: sAt(1, 18), side: 'provider', proposedBy: 'provider'));
      await tapAt(t, k('meet667_other_time'));
      await tapAt(t, k('meet676_public'));
      await t.enterText(k('meet667_place_field'), 'Café des Arts');
      await t.pump();
      await tapAt(t, k('meet667_send'));
      expect(sent('/reschedule')['placeLabel'], 'Café des Arts');
    });

    for (final bool owner in <bool>[true, false]) {
      testWidgets('accord des deux, ${owner ? 'propriétaire' : 'gardien'} : adresse et itinéraire vers le vrai domicile', (t) async {
        await chat(t, owner, meet: homeMeet(owner: owner, status: 'ACCEPTED'));
        expect(screen(t), contains('Chez Camille · $kAddr'));
        expect(k('meet676_hidden'), findsNothing);
        await tapAt(t, k('meet667_route'));
        expect(pawMapPendingRoute.value?.latitude, 48.8871);
        expect(pawMapPendingRoute.value?.longitude, 2.3572);
        expect(find.byType(CoinShopScreen), findsNothing);
      });
    }

    testWidgets('position du domicile introuvable : on le dit, jamais la boutique ni un faux chemin', (t) async {
      await chat(t, false, meet: homeMeet(owner: false, status: 'ACCEPTED', point: false));
      await tapAt(t, k('meet667_route'));
      expect(pawMapPendingRoute.value, isNull);
      expect(find.byType(CoinShopScreen), findsNothing);
      expect(find.text('Cette adresse est introuvable sur la carte. Écris à l\'autre personne pour la vérifier.'), findsOneWidget);
      await t.pump(const Duration(seconds: 6));
      await t.pump(const Duration(seconds: 1));
    });

    test('refus du serveur « adresse » : phrase claire', () {
      Get.addTranslations(rencontre676I18n);
      Get.locale = const Locale('fr');
      expect(meetErrorText667(ApiException('x', statusCode: 400, details: <String, dynamic>{'code': 'MEET_ADDRESS_REQUIRED'})), 'Indique ton adresse.');
    });

    for (final bool owner in <bool>[true, false]) {
      testWidgets('chat (${owner ? 'propriétaire' : 'gardien'}) : le café est proposé, jamais « Parc à chiens » d\'office ; la frappe le trouve encore', (t) async {
        species = 'cat';
        await chat(t, owner);
        await sOrganize(t);
        expect(field(t, 'meet667_place_field'), 'Café des Arts');
        expect(find.text('Parc à chiens'), findsNothing);
        await t.ensureVisible(k('meet667_place_field'));
        await t.enterText(k('meet667_place_field'), 'parc');
        await bSettle(t, frames: 3);
        expect(find.text('Parc à chiens'), findsOneWidget);
      });
    }
    testWidgets('chien : le parc le plus proche reste proposé', (t) async {
      await chat(t, false);
      await sOrganize(t);
      expect(field(t, 'meet667_place_field'), 'Parc à chiens');
    });
    testWidgets('chat sans café autour : champ vide, rien d\'inventé', (t) async {
      species = 'cat';
      MeetPlaces667.nearbyOverride = (_) async => _pool.take(2).toList();
      await chat(t, false);
      await sOrganize(t);
      expect(field(t, 'meet667_place_field'), '');
      expect(k('meet667_near_0'), findsNothing);
    });

    final List<Fmt> all = <Fmt>[
      kClair, kSombre, kFr320Sombre, kPl320Texte,
      for (final String l in kLangs) Fmt('${l}_320', lang: l, w: 320, h: 640),
    ];
    for (final Fmt f in all) {
      testWidgets('rendu ${f.name} : fenêtres et cartes, ni débordement, ni gris, ni clé', (t) async {
        void noKey() => expect(screen(t), isNot(contains('meet676_')));
        await chat(t, true, f: f);
        await sOrganize(t);
        await tapAt(t, k('meet676_home'));
        await t.enterText(k('meet676_address_field'), kAddr);
        await t.ensureVisible(k('meet676_home_safe'));
        noKey();
        await bShot(t, 'F676_proprio_chez_moi_${f.name}', f: f);
      });
      testWidgets('rendu ${f.name} : gardien', (t) async {
        await chat(t, false, meet: homeMeet(owner: false), f: f);
        await t.ensureVisible(k('meet676_hidden'));
        await bShot(t, 'F676_gardien_carte_${f.name}', f: f);
        await tapAt(t, k('meet667_other_time'));
        await t.ensureVisible(k('meet676_home_wait'));
        expect(screen(t), isNot(contains('meet676_')));
        await bShot(t, 'F676_gardien_creneau_${f.name}', f: f);
      });
      testWidgets('rendu ${f.name} : confirmée', (t) async {
        await chat(t, false, meet: homeMeet(owner: false, status: 'ACCEPTED'), f: f, role: 'walker');
        await t.ensureVisible(k('meet667_route'));
        await bShot(t, 'F676_confirmee_${f.name}', f: f);
      });
    }
  });
}
