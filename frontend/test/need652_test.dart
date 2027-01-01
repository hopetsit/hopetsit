// 652 (PAM, ordre de Daniel du 02/12/2026 : « corrige tout et build tout »).
//
// Rejoue, sur le VRAI écran « Ta demande » :
//   · oublis : un appui sur « Publier » marque TOUS les champs oubliés d'un
//     coup (cadre rouge + message ludique), aucun appel réseau, le rappel
//     « Encore N choses » au-dessus du bouton ;
//   · ville : code complet → GET /geo/postal → « 📍 Ville, Pays » + « Pas
//     ça ? » ; plusieurs villes → liste à choisir ; code inconnu → message
//     tout de suite ; serveur en panne → rien ne bloque ;
//   · « Demande publiée » : texte selon le nombre RÉEL de prévenus
//     (absent / 0 / 1 à 9 / 10 et plus) ;
//   · 9 langues, mode sombre, 375 px : aucune clé manquante, aucun débordement.
import 'package:firebase_messaging/firebase_messaging.dart' show AuthorizationStatus;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';

import 'package:hopetsit/controllers/quick_request649.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/lot657_i18n.dart';
import 'package:hopetsit/localization/v565/need652_i18n.dart';
import 'package:hopetsit/services/push_notification_service.dart';
import 'package:hopetsit/views/guest/need649_screen.dart';
import 'package:hopetsit/views/guest/published649_screen.dart';

import 'lotd_harness.dart';

const _langs = <String>['en', 'fr', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
final DateTime _d1 = DateTime(DateTime.now().year + 1, 2, 10);
final DateTime _d2 = DateTime(DateTime.now().year + 1, 2, 14);
// 657 — le texte affiché est celui du dernier paquet (sans émoji).
String _fr(String k) => lot657I18n['fr']![k] ?? need652I18n['fr']![k]!;

Map<String, dynamic> _places(List<List<String>> l) => <String, dynamic>{
      'ok': true,
      'code': '95000',
      'country': 'FR',
      'places': [
        for (final p in l) {'city': p[0], 'country': p[1], 'lat': 49.0, 'lng': 2.0},
      ],
    };

class _Geo {
  dynamic answer;
  bool fail = false;
  final List<String> calls = <String>[];
  Future<dynamic> call(String code, String country) async {
    calls.add('$country:$code');
    if (fail) throw Exception('réseau coupé');
    return answer;
  }
}

Future<QuickRequest649Controller> _open(
  WidgetTester tester, {
  _Geo? geo,
  double width = 393,
  double height = 852,
  Brightness brightness = Brightness.light,
  Locale locale = const Locale('fr', 'FR'),
  String country = 'FR',
}) async {
  lotdPhone(tester, width: width, height: height);
  final c = QuickRequest649Controller(initialService: 'garde')..countryForTests = country;
  if (geo != null) c.postalFetcher = geo.call;
  c.onPublished = (_) {};
  c.sessionApplier = (_) async => true;
  await tester.pumpWidget(lotdApp(
    QuickRequest649Screen(initialService: 'garde', controller: c),
    brightness: brightness,
    locale: locale,
  ));
  await lotdSettle(tester);
  return c;
}

Future<void> _tapPublish(WidgetTester tester) async {
  await tester.ensureVisible(find.byKey(const Key('need649_primary')));
  await tester.tap(find.byKey(const Key('need649_primary')));
  await lotdSettle(tester);
}

Future<void> _typePostal(WidgetTester tester, String code) async {
  await tester.enterText(find.byKey(const Key('need649_postal')), code);
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 500)); // attente de frappe
  await lotdSettle(tester);
}

Future<void> _end(WidgetTester tester) async {
  await tester.pumpWidget(const SizedBox.shrink());
  await tester.pump(const Duration(seconds: 1));
}

void main() {
  setUp(() async {
    await lotdSetUp(role: 'owner');
    await GetStorage().erase();
    lotdResponder = (_) => const <String, dynamic>{};
    PushNotificationService.deferEntryAsk649 = false;
    QuickRequest649Controller.lookupDelay652 = const Duration(milliseconds: 450);
  });
  tearDown(() async {
    await Get.deleteAll(force: true);
    Get.reset();
  });

  group('règles (pures)', () {
    test('missingAll652 : tous les oublis, dans l\'ordre de l\'écran', () {
      expect(missingAll652(animal: null, start: null, end: null, postal: ''),
          ['animal', 'dates', 'postal']);
      expect(missingAll652(animal: 'chat', start: null, end: null, postal: '75011'), ['dates']);
      expect(missingAll652(animal: 'chat', start: _d2, end: _d1, postal: '75011'), ['dates']);
      expect(missingAll652(animal: 'chat', start: _d1, end: _d2, postal: '75011'), isEmpty);
      expect(
          missingAll652(
              animal: 'chat', start: _d1, end: _d2, postal: '75025', postalUnknown: true),
          ['postal']);
    });

    test('postalComplete652 : un code complet, pas avant', () {
      expect(postalComplete652('7501', 'FR'), isFalse);
      expect(postalComplete652('75011', 'FR'), isTrue);
      expect(postalComplete652('98101', 'FR'), isTrue); // Seattle sur un téléphone français
      expect(postalComplete652('1000', 'BE'), isTrue);
      expect(postalComplete652('100', 'BE'), isFalse);
      expect(postalComplete652('1000001', 'JP'), isTrue);
      expect(postalComplete652('SW1A', 'GB'), isFalse);
      expect(postalComplete652('SW1A 1AA', 'GB'), isTrue);
      expect(postalComplete652('00000', 'FR'), isFalse);
    });

    test('parsePostalLookup652 : trouvé / inconnu / panne, jamais « inconnu » par défaut', () {
      final f = parsePostalLookup652(_places([
        ['Cergy', 'FR'],
        ['Cergy', 'FR'], // doublon écarté
        ['Neuville-sur-Oise', 'fr'],
        ['', 'FR'], // illisible écarté
        ['Nowhere', 'France'], // pays illisible écarté
      ]));
      expect(f.state, PostalLookup652.found);
      expect(f.places.map((p) => '${p.city}|${p.country}'), ['Cergy|FR', 'Neuville-sur-Oise|FR']);
      expect(parsePostalLookup652({'ok': false, 'reason': 'UNKNOWN'}).state,
          PostalLookup652.unknown);
      for (final r in <dynamic>[
        null,
        <String, dynamic>{},
        {'ok': false, 'reason': 'UNAVAILABLE'},
        {'ok': true, 'places': []},
        'texte',
      ]) {
        expect(parsePostalLookup652(r).state, PostalLookup652.unavailable, reason: '$r');
      }
      final many = parsePostalLookup652(_places([
        for (var i = 0; i < 12; i++) ['Ville $i', 'FR'],
      ]));
      expect(many.places.length, 8);
    });

    test('body649 : la ville vue part avec la demande, « touchée » seulement si choisie', () {
      Map<String, dynamic> b({String city = '', bool picked = false}) => body649(
            email: 'a@b.test',
            emailProof: 'p',
            service: 'garde',
            animal: 'chien',
            start: _d1,
            end: _d2,
            postal: '95000',
            country: 'FR',
            lang: 'fr',
            placeCity: city,
            placePicked: picked,
          );
      expect(b().containsKey('placeCity'), isFalse);
      expect(b(city: 'Cergy')['placeCity'], 'Cergy');
      expect(b(city: 'Cergy').containsKey('placePicked'), isFalse);
      expect(b(city: 'Cergy', picked: true)['placePicked'], isTrue);
      expect(b(picked: true).containsKey('placePicked'), isFalse);
    });
  });

  group('« Demande publiée » selon le nombre de prévenus', () {
    setUp(() {
      // 676 — les traductions de la vraie app, tous paquets chargés.
      Get.addTranslations(AppTranslations().keys);
      Get.locale = const Locale('fr', 'FR');
    });

    test('absent → texte d\'avant ; 0 → pas encore ; 1-9 → peu ; 10+ → beaucoup', () {
      expect(notifiedLine649(null, 'garde'), isNot(contains('Pas encore')));
      expect(notifiedLine649(0, 'garde'), _fr('need652_done_zero'));
      expect(notifiedLine649(0, 'promenade'), _fr('need652_done_zero_walk'));
      expect(notifiedLine649(1, 'garde'), _fr('need652_done_few_one'));
      expect(notifiedLine649(1, 'dog_walking'), _fr('need652_done_few_one_walk'));
      expect(notifiedLine649(5, 'garde'),
          '5 gardiens prévenus près de chez toi. Les réponses peuvent prendre un peu de temps.');
      expect(notifiedLine649(9, 'garde'), startsWith('9 gardiens prévenus près de chez toi.'));
      expect(notifiedLine649(10, 'garde'),
          '10 gardiens prévenus près de chez toi.'); // 676 — le délai est dit par le bloc des réponses
      expect(notifiedLine649(76, 'promenade'), '76 promeneurs prévenus près de chez toi.');
      // Jamais une clé brute, dans aucun des cas ni aucune langue.
      for (final String l in AppTranslations().keys.keys) {
        Get.locale = Locale(l.split('_').first, l.split('_').last);
        for (final int? n in <int?>[null, 0, 1, 5, 10, 76]) {
          for (final String s in <String>['garde', 'promenade']) {
            expect(notifiedLine649(n, s), isNot(matches(RegExp(r'need6|pub676|\{n\}'))), reason: '$l $n $s');
          }
        }
      }
    });

    test('1re étape : jamais « souvent dans l\'heure » quand on sait combien sont prévenus', () {
      Published649 d(int? n, {bool online = false}) => Published649(
          postId: 'p', notified: n, service: 'garde', accountCreated: false, alreadyOnline: online);
      expect(step1Key652(d(null)), 'need649_done_step1');
      expect(step1Key652(d(3, online: true)), 'need649_done_step1');
      expect(step1Key652(d(0)), 'need652_step1_zero');
      expect(step1Key652(d(4)), 'need652_step1');
      expect(step1Key652(d(40)), 'need652_step1');
    });

    testWidgets('écran : 0 prévenu → « Pas encore de gardien près de chez toi »', (tester) async {
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(Published649Screen(
        done: const Published649(postId: 'p', notified: 0, service: 'garde', accountCreated: true),
        statusReader: () async => AuthorizationStatus.notDetermined,
        permissionRequester: () async => false,
      )));
      await lotdSettle(tester);
      expect(find.text(_fr('need652_done_zero')), findsOneWidget);
      expect(find.text(_fr('need652_step1_zero')), findsOneWidget);
      expect(find.byKey(const Key('need649_notif_card')), findsOneWidget,
          reason: 'la question des notifications est gardée');
      await _end(tester);
    });
  });

  group('oublis', () {
    testWidgets('formulaire vide : les 3 oublis marqués d\'un coup, aucun appel', (tester) async {
      final c = await _open(tester);
      expect(find.byKey(const Key('need652_left_hint')), findsNothing,
          reason: 'pas de rappel à l\'ouverture');
      await _tapPublish(tester);
      expect(c.missingAll, ['animal', 'dates', 'postal']);
      expect(find.byKey(const Key('need652_miss_animal_msg')), findsOneWidget);
      expect(find.byKey(const Key('need652_miss_dates_msg')), findsOneWidget);
      expect(find.byKey(const Key('need653_miss_place_msg')), findsOneWidget);
      expect(find.text(_fr('need652_miss_animal')), findsOneWidget);
      expect(find.text('Encore 3 choses : ton animal, les dates, ton code postal ou ta ville'), findsOneWidget);
      expect(lotdRequests.where((r) => r.path.contains('/ad-leads') || r.path.contains('/email-first')), isEmpty);
      expect(c.phase.value, QuickPhase649.form);
      // Un oubli réparé disparaît seul, les autres restent.
      await tester.tap(find.byKey(const Key('need649_animal_chat')));
      await lotdSettle(tester);
      expect(find.byKey(const Key('need652_miss_animal_msg')), findsNothing);
      expect(find.byKey(const Key('need652_miss_dates_msg')), findsOneWidget);
      expect(find.text('Encore 2 choses : les dates, ton code postal ou ta ville'), findsOneWidget);
      c.setDates(_d1, _d2);
      await lotdSettle(tester);
      expect(find.text('Encore 1 chose : ton code postal ou ta ville'), findsOneWidget);
      await _end(tester);
    });

    testWidgets('petit téléphone : l\'écran défile jusqu\'au 1er oubli, avec une vibration',
        (tester) async {
      final haptics = <String>[];
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform,
          (call) async {
        if (call.method == 'HapticFeedback.vibrate') haptics.add('${call.arguments}');
        return null;
      });
      final c = await _open(tester, width: 375, height: 560);
      await tester.tap(find.byKey(const Key('need649_animal_chien')));
      c.setDates(_d1, _d2);
      await lotdSettle(tester);
      // L'écran est remonté tout en haut : le champ code postal est sous le pli.
      await tester.drag(find.byKey(const Key('need649_form')), const Offset(0, 600));
      await lotdSettle(tester);
      await _tapPublish(tester);
      expect(haptics, isNotEmpty, reason: 'petite vibration');
      final msg = find.byKey(const Key('need653_miss_place_msg'));
      expect(msg, findsOneWidget);
      final y = tester.getTopLeft(msg).dy;
      expect(y, lessThan(560), reason: 'le message est à l\'écran');
      expect(tester.takeException(), isNull);
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, null);
      await _end(tester);
    });
  });

  group('ville du code postal', () {
    testWidgets('une seule ville : « 📍 Ville, Pays » + « Pas ça ? » remet le champ en main',
        (tester) async {
      final geo = _Geo()
        ..answer = _places([
          ['Saint-Laurent-du-Var', 'FR'],
        ]);
      final c = await _open(tester, geo: geo);
      await _typePostal(tester, '0670'); // incomplet : rien demandé
      expect(geo.calls, isEmpty);
      await _typePostal(tester, '06700');
      expect(geo.calls, ['FR:06700']);
      expect(find.text('Saint-Laurent-du-Var, France'), findsOneWidget);
      expect(c.chosenPlace.value?.city, 'Saint-Laurent-du-Var');
      // 653 — « Pas ça ? » ouvre de vrais choix (plus une simple resélection).
      await tester.tap(find.byKey(const Key('need652_not_this')));
      await lotdSettle(tester, frames: 8);
      expect(find.byKey(const Key('need653_not_sheet')), findsOneWidget);
      expect(find.byKey(const Key('need653_not_country')), findsOneWidget);
      expect(find.byKey(const Key('need653_not_city')), findsOneWidget);
      await tester.tap(find.byKey(const Key('need653_not_retype')));
      await lotdSettle(tester, frames: 8);
      expect(find.byKey(const Key('need653_not_sheet')), findsNothing);
      expect(c.postalController.text, isEmpty, reason: 'le champ est vidé, prêt à être retapé');
      final field = tester.widget<TextField>(find.byKey(const Key('need649_postal')));
      expect(field.focusNode!.hasFocus, isTrue);
      await _typePostal(tester, '06700');
      expect(geo.calls.length, 2);
      await _end(tester);
    });

    testWidgets('plusieurs villes : liste, choix, et la ville choisie part avec la demande',
        (tester) async {
      final geo = _Geo()
        ..answer = _places([
          ['Cergy', 'FR'],
          ['Neuville-sur-Oise', 'FR'],
        ]);
      final c = await _open(tester, geo: geo);
      await _typePostal(tester, '95000');
      expect(find.byKey(const Key('need652_place_choice')), findsOneWidget);
      expect(c.chosenPlace.value, isNull);
      expect(c.placeCityToSend, '');
      await tester.ensureVisible(find.byKey(const Key('need652_place_1')));
      await tester.tap(find.byKey(const Key('need652_place_1')));
      await lotdSettle(tester);
      expect(c.chosenPlace.value?.city, 'Neuville-sur-Oise');
      expect(c.placeCityToSend, 'Neuville-sur-Oise');
      expect(c.sendCountry, 'FR');
      // un autre code : le choix est oublié
      await _typePostal(tester, '75011');
      expect(c.placeCityToSend, '');
      await _end(tester);
    });

    testWidgets('ville d\'un autre pays touchée dans la liste : la demande part dans ce pays',
        (tester) async {
      final geo = _Geo()
        ..answer = <String, dynamic>{
          'ok': true,
          'places': [
            {'city': 'Bruxelles', 'country': 'BE'},
            {'city': 'Lausanne', 'country': 'CH'},
          ],
        };
      final c = await _open(tester, geo: geo, country: 'BE');
      await _typePostal(tester, '1000');
      await tester.ensureVisible(find.byKey(const Key('need652_place_1')));
      await tester.tap(find.byKey(const Key('need652_place_1')));
      await lotdSettle(tester);
      expect(geo.calls, ['BE:1000']);
      expect(c.sendCountry, 'CH');
      expect(c.placeCityToSend, 'Lausanne');
      await _end(tester);
    });

    testWidgets('code inconnu : message tout de suite, oubli au 1er appui, le serveur tranche au 2e',
        (tester) async {
      final geo = _Geo()..answer = <String, dynamic>{'ok': false, 'reason': 'UNKNOWN'};
      final c = await _open(tester, geo: geo);
      await tester.tap(find.byKey(const Key('need649_animal_chien')));
      c.setDates(_d1, _d2);
      await _typePostal(tester, '75025');
      expect(find.byKey(const Key('need652_postal_unknown_msg')), findsOneWidget);
      await _tapPublish(tester);
      expect(c.missingAll, ['postal']);
      expect(c.phase.value, QuickPhase649.form);
      expect(lotdRequests.where((r) => r.path.contains('/ad-leads') || r.path.contains('/email-first')), isEmpty);
      // ZOE 02/12 — 2e appui avec le même code : le serveur tranche (il peut
      // proposer un lieu à l'étranger, 409 « C'est bien là ? ») ; jamais bloqué.
      await _tapPublish(tester);
      expect(c.phase.value, QuickPhase649.account);
      expect(c.stepBack(), isTrue);
      await lotdSettle(tester);
      expect(c.phase.value, QuickPhase649.form);
      // un autre code efface le message
      geo.answer = _places([
        ['Paris', 'FR'],
      ]);
      await _typePostal(tester, '75011');
      expect(find.byKey(const Key('need652_postal_unknown_msg')), findsNothing);
      expect(find.text('Paris, France'), findsOneWidget);
      await _end(tester);
    });

    testWidgets('serveur en panne ou ancien (404) : rien n\'est bloqué, aucun message faux',
        (tester) async {
      final geo = _Geo()..fail = true;
      final c = await _open(tester, geo: geo);
      await tester.tap(find.byKey(const Key('need649_animal_chien')));
      c.setDates(_d1, _d2);
      await _typePostal(tester, '75011');
      expect(c.postalLookup.value, PostalLookup652.unavailable);
      expect(find.byKey(const Key('need652_postal_unknown_msg')), findsNothing);
      expect(c.submitForm(), isNull, reason: 'on passe à l\'e-mail comme avant');
      expect(c.phase.value, QuickPhase649.account);
      await _end(tester);
    });

    testWidgets('vrai appel : GET /geo/postal?code=…&country=… (faux serveur)', (tester) async {
      lotdResponder = (req) => req.url.path.endsWith('/geo/postal')
          ? _places([
              ['Paris', 'FR'],
            ])
          : const <String, dynamic>{};
      final c = await _open(tester);
      await _typePostal(tester, '75011');
      final r = lotdRequests.lastWhere((q) => q.path.endsWith('/geo/postal'));
      expect(r.method, 'GET');
      expect(r.query, {'code': '75011', 'country': 'FR'});
      expect(c.chosenPlace.value?.city, 'Paris');
      await _end(tester);
    });
  });

  group('rendu', () {
    testWidgets('mode sombre, 375 px, 9 langues : oublis + liste de villes sans débordement',
        (tester) async {
      for (final l in _langs) {
        for (final b in Brightness.values) {
          final geo = _Geo()
            ..answer = _places([
              ['Saint-Ouen-l\'Aumône', 'FR'],
              ['Neuville-sur-Oise', 'FR'],
              ['Cergy', 'FR'],
            ]);
          await _open(tester, geo: geo, width: 375, height: 667, brightness: b, locale: Locale(l));
          await _tapPublish(tester);
          await _typePostal(tester, '95000');
          expect(tester.takeException(), isNull, reason: '$l $b');
          await _end(tester);
        }
      }
    });
  });

  test('9 langues : mêmes clés, aucune vide, variables gardées, tutoiement en français', () {
    expect(need652I18n.keys.toSet(), _langs.toSet());
    final keys = need652I18n['fr']!.keys.toSet();
    for (final l in _langs) {
      final m = need652I18n[l]!;
      expect(m.keys.toSet(), keys, reason: l);
      expect(m.values.every((v) => v.trim().isNotEmpty), isTrue, reason: l);
      for (final k in ['need652_done_few', 'need652_done_few_walk', 'need652_done_many', 'need652_done_many_walk', 'need652_left_n']) {
        expect(m[k], contains('{n}'), reason: '$l $k');
      }
      expect(m['need652_left_one'], contains('{what}'), reason: l);
      expect(m['need652_left_n'], contains('{what}'), reason: l);
    }
    for (final v in need652I18n['fr']!.values) {
      expect(RegExp(r'\b(vous|votre|vos)\b').hasMatch(v), isFalse, reason: v);
    }
  });
}
