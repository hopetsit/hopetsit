// 653 (04/12/2026, ordre de Daniel : « faut repenser ce truc code postal ville
// pays »).
//
// Rejoue, sur le VRAI écran « Ta demande », le nouveau bloc « Où es-tu ? » :
//   · le défaut vu par Daniel (téléphone en français réglé « Espagne » +
//     06700 → Villanueva de la Serena) : la France est proposée d'un geste ;
//   · le pays est visible et se change (feuille des pays) ;
//   · « Pas ça ? » ouvre de vrais choix ;
//   · code introuvable dans le pays : on le dit avec le pays + les sorties ;
//   · on peut taper sa VILLE ; une grande ville demande son code postal ;
//   · le lieu retenu (ville + pays + position) part avec la demande ;
//   · 9 langues, mode sombre, 320 px : aucune clé manquante, aucun débordement.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';

import 'package:hopetsit/controllers/quick_request649.dart';
import 'package:hopetsit/localization/v565/need653_i18n.dart';
import 'package:hopetsit/services/push_notification_service.dart';
import 'package:hopetsit/views/guest/need649_screen.dart';

import 'lotd_harness.dart';

const _langs = <String>['en', 'fr', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
final DateTime _d1 = DateTime(DateTime.now().year + 1, 2, 10);
final DateTime _d2 = DateTime(DateTime.now().year + 1, 2, 14);

Map<String, dynamic> _p(String city, String cc, double lat, double lng,
        {String? code, List<String>? codes, String? region}) =>
    <String, dynamic>{
      'city': city,
      'country': cc,
      'lat': lat,
      'lng': lng,
      if (code != null) 'postalCode': code,
      if (codes != null) 'postalCodes': codes,
      if (region != null) 'region': region,
    };

const _slv = <String, dynamic>{
  'city': 'Saint-Laurent-du-Var', 'country': 'FR', 'lat': 43.6865, 'lng': 7.1822, 'postalCode': '06700',
};
const _villanueva = <String, dynamic>{
  'city': 'Villanueva de la Serena', 'country': 'ES', 'lat': 38.9785, 'lng': -5.7971, 'postalCode': '06700',
};

/// Faux GET /geo/place : réponses par « PAYS:texte » (minuscules).
class _Geo {
  final Map<String, dynamic> answers = <String, dynamic>{};
  final List<String> calls = <String>[];
  Future<dynamic> call(String q, String country) async {
    calls.add('$country:$q');
    return answers['$country:${q.toLowerCase()}'] ??
        const <String, dynamic>{'ok': false, 'reason': 'UNKNOWN', 'kind': 'postal'};
  }
}

Map<String, dynamic> _ok(String kind, String q, String cc, List<Map<String, dynamic>> places,
        [List<Map<String, dynamic>> elsewhere = const []]) =>
    <String, dynamic>{'ok': true, 'kind': kind, 'q': q, 'country': cc, 'places': places, 'elsewhere': elsewhere};

Future<QuickRequest649Controller> _open(
  WidgetTester tester, {
  required _Geo geo,
  double width = 393,
  double height = 852,
  Brightness brightness = Brightness.light,
  Locale locale = const Locale('fr', 'FR'),
  String country = 'FR',
}) async {
  lotdPhone(tester, width: width, height: height);
  final c = QuickRequest649Controller(initialService: 'garde')..countryForTests = country;
  c.placeFetcher = geo.call;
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

Future<void> _type(WidgetTester tester, String text) async {
  await tester.enterText(find.byKey(const Key('need649_postal')), text);
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 1000)); // attente de frappe (ville : 900 ms)
  await lotdSettle(tester);
}

Future<void> _tap(WidgetTester tester, String key) async {
  await tester.ensureVisible(find.byKey(Key(key)));
  await lotdSettle(tester);
  await tester.tap(find.byKey(Key(key)));
  await lotdSettle(tester, frames: 10);
}

Future<void> _end(WidgetTester tester) async {
  await tester.pumpWidget(const SizedBox.shrink());
  await tester.pump(const Duration(seconds: 1));
}

String _country(WidgetTester tester) =>
    (tester.widget(find.byKey(const Key('need653_country_name'))) as dynamic).text as String;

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
    test('9 langues : mêmes clés partout, aucune vide', () {
      final keys = need653I18n['fr']!.keys.toSet();
      for (final l in _langs) {
        expect(need653I18n[l]!.keys.toSet(), keys, reason: l);
        expect(need653I18n[l]!.values.where((v) => v.trim().isEmpty), isEmpty, reason: l);
      }
      for (final cc in kCountries653) {
        // les 14 pays du build 650 + les 4 ajoutés : tous ont un nom
        expect(kPlaceCountries650.contains(cc) || keys.contains('need650_country_$cc'), isTrue, reason: cc);
      }
    });

    // 657 (raccord 4) — ajusté : `flag653` (drapeau émoji, affiché nulle
    // part) retiré de quick_request649.dart ; reste le pays de départ.
    test('pays de départ', () {
      expect(defaultCountry653(const Locale('fr', 'FR'), 'fr'), 'FR');
      // le cas de Daniel : téléphone en français, région Espagne → Espagne AFFICHÉE (donc corrigeable)
      expect(defaultCountry653(const Locale('fr', 'ES'), 'fr'), 'ES');
      // région hors liste (Lituanie, Hong Kong) → pays de la langue
      expect(defaultCountry653(const Locale('fr', 'LT'), 'fr'), 'FR');
      expect(defaultCountry653(const Locale('en', 'HK'), 'en'), 'US');
      expect(defaultCountry653(null, 'ja'), 'JP');
    });

    test('code postal ou ville ?', () {
      expect(isCityQuery653('06700'), isFalse);
      expect(isCityQuery653('SW1A 1AA'), isFalse);
      expect(isCityQuery653('Pa'), isTrue);
      expect(cityQueryReady653('Pa'), isFalse);
      expect(cityQueryReady653('Saint-Laurent-du-Var'), isTrue);
      expect(isCityQuery653(''), isFalse);
    });

    test('parsePlaceLookup653', () {
      final found = parsePlaceLookup653(_ok('postal', '06700', 'ES', [_villanueva], [_slv]));
      expect(found.state, PostalLookup652.found);
      expect(found.places.single.city, 'Villanueva de la Serena');
      expect(found.elsewhere.single.country, 'FR');
      final only = parsePlaceLookup653(_ok('postal', '75201', 'FR', [], [_p('Dallas', 'US', 32.7, -96.8)]));
      expect(only.state, PostalLookup652.unknown);
      expect(only.elsewhere.single.postalCode, '75201', reason: 'le code tapé suit le lieu');
      expect(parsePlaceLookup653({'ok': false, 'reason': 'UNKNOWN'}).state, PostalLookup652.unknown);
      expect(parsePlaceLookup653(null).state, PostalLookup652.unavailable);
      expect(parsePlaceLookup653(const <String, dynamic>{}).state, PostalLookup652.unavailable);
      // un lieu sans position est écarté (il ne pourrait pas être envoyé)
      expect(
          parsePlaceLookup653(_ok('postal', '1', 'FR', [
            {'city': 'X', 'country': 'FR'}
          ])).state,
          PostalLookup652.unavailable);
    });

    test('lieu envoyé + oublis', () {
      expect(placeBody653(null), isNull);
      expect(placeBody653(const Place652(city: 'X', country: 'FR')), isNull);
      expect(
          placeBody653(const Place652(city: 'Southlake', country: 'US', lat: 32.9, lng: -97.1)),
          {'city': 'Southlake', 'country': 'US', 'lat': 32.9, 'lng': -97.1});
      // ville tapée et choisie : pas de code postal, mais le lieu est bon
      expect(missingAll652(animal: 'chat', start: _d1, end: _d2, postal: 'Southlake', placeOk: true), isEmpty);
      // ville tapée, rien de choisi : il manque le lieu
      expect(missingAll652(animal: 'chat', start: _d1, end: _d2, postal: 'Southlake', placeOk: false), ['postal']);
      expect(missing649(animal: 'chat', start: _d1, end: _d2, postal: 'Saint-Laurent-du-Var', placeOk: true), isNull);
    });
  });

  group('le défaut vu par Daniel (06700, téléphone réglé Espagne)', () {
    testWidgets('l\'Espagne est AFFICHÉE, la France est proposée d\'un geste, et part avec la demande',
        (tester) async {
      final geo = _Geo()..answers['ES:06700'] = _ok('postal', '06700', 'ES', [_villanueva], [_slv]);
      final c = await _open(tester, geo: geo, country: 'ES', locale: const Locale('fr', 'ES'));
      expect(_country(tester), 'Espagne', reason: 'le pays n\'est plus caché');
      await _type(tester, '06700');
      expect(geo.calls, ['ES:06700']);
      expect(find.text('Villanueva de la Serena, Espagne'), findsOneWidget);
      expect(find.text('Ou plutôt ici ?'), findsOneWidget);
      expect(find.text('Saint-Laurent-du-Var, France'), findsOneWidget);
      await _tap(tester, 'need653_home_alt_0');
      expect(_country(tester), 'France');
      expect(find.text('Saint-Laurent-du-Var, France'), findsOneWidget);
      expect(find.byKey(const Key('need653_ok')), findsOneWidget);
      expect(c.sendCountry, 'FR');
      expect(c.sendPostal, '06700');
      expect(placeBody653(c.chosenPlace.value),
          {'city': 'Saint-Laurent-du-Var', 'country': 'FR', 'lat': 43.6865, 'lng': 7.1822, 'postalCode': '06700'});
      expect(geo.calls, ['ES:06700'], reason: 'aucun appel de plus');
      // le pays choisi est gardé pour la prochaine fois
      expect(GetStorage().read(QuickRequest649Controller.countryStorageKey653), 'FR');
      await _end(tester);
    });

    testWidgets('changer de pays par la pastille : la recherche repart dans ce pays', (tester) async {
      final geo = _Geo()
        ..answers['ES:06700'] = _ok('postal', '06700', 'ES', [_villanueva])
        ..answers['FR:06700'] = _ok('postal', '06700', 'FR', [_slv], [_villanueva]);
      final c = await _open(tester, geo: geo, country: 'ES', locale: const Locale('fr', 'ES'));
      await _type(tester, '06700');
      expect(c.chosenPlace.value?.country, 'ES');
      await _tap(tester, 'need653_country');
      expect(find.byKey(const Key('need653_country_sheet')), findsOneWidget);
      expect(find.text('Dans quel pays ?'), findsOneWidget);
      await _tap(tester, 'need653_country_FR');
      await tester.pump(const Duration(milliseconds: 600));
      await lotdSettle(tester);
      expect(find.byKey(const Key('need653_country_sheet')), findsNothing);
      expect(geo.calls, ['ES:06700', 'FR:06700']);
      expect(c.chosenPlace.value?.city, 'Saint-Laurent-du-Var');
      expect(find.text('Saint-Laurent-du-Var, France'), findsOneWidget);
      // pays FR = pays de la langue : pas de « Ou plutôt ici ? » vers l'Espagne
      expect(find.text('Ou plutôt ici ?'), findsNothing);
      await _end(tester);
    });

    testWidgets('« Pas ça ? » : feuille avec l\'autre pays, changer de pays, taper sa ville, retaper',
        (tester) async {
      final geo = _Geo()..answers['FR:06700'] = _ok('postal', '06700', 'FR', [_slv], [_villanueva]);
      final c = await _open(tester, geo: geo);
      await _type(tester, '06700');
      await _tap(tester, 'need652_not_this');
      expect(find.byKey(const Key('need653_not_sheet')), findsOneWidget);
      expect(find.text('Pas le bon endroit ?'), findsOneWidget);
      expect(find.text('Villanueva de la Serena, Espagne'), findsOneWidget);
      expect(find.byKey(const Key('need653_not_country')), findsOneWidget);
      expect(find.byKey(const Key('need653_not_city')), findsOneWidget);
      expect(find.byKey(const Key('need653_not_retype')), findsOneWidget);
      await _tap(tester, 'need653_not_else_0');
      expect(c.sendCountry, 'ES');
      expect(_country(tester), 'Espagne');
      // … et « changer de pays » ouvre bien la feuille des pays
      await _tap(tester, 'need652_not_this');
      await _tap(tester, 'need653_not_country');
      expect(find.byKey(const Key('need653_country_sheet')), findsOneWidget);
      await _tap(tester, 'need653_country_US');
      expect(_country(tester), 'États-Unis');
      await _end(tester);
    });
  });

  group('introuvable dans le pays affiché', () {
    testWidgets('France + 75201 : on le dit avec le pays, Dallas proposé, un geste pour y aller',
        (tester) async {
      final geo = _Geo()
        ..answers['FR:75201'] = _ok('postal', '75201', 'FR', [], [_p('Dallas', 'US', 32.78, -96.8)]);
      final c = await _open(tester, geo: geo);
      await tester.tap(find.byKey(const Key('need649_animal_chien')));
      c.setDates(_d1, _d2);
      await _type(tester, '75201');
      expect(find.text('Rien trouvé pour « 75201 » (France)'), findsOneWidget);
      expect(find.text('C\'est peut-être ici ?'), findsOneWidget);
      expect(find.byKey(const Key('need653_ok')), findsNothing, reason: 'jamais de coche verte ici');
      expect(c.missingNow, ['postal']);
      await _tap(tester, 'need653_else_0');
      expect(c.sendCountry, 'US');
      expect(_country(tester), 'États-Unis');
      expect(find.text('Dallas, États-Unis'), findsOneWidget);
      expect(c.missingNow, isEmpty);
      expect(c.submitForm(), isNull);
      await _end(tester);
    });

    testWidgets('nulle part : message + « Changer de pays » + « Taper ma ville plutôt » (jamais un cul-de-sac)',
        (tester) async {
      final geo = _Geo();
      await _open(tester, geo: geo);
      await _type(tester, '99999');
      expect(find.text('Rien trouvé pour « 99999 » (France)'), findsOneWidget);
      expect(find.byKey(const Key('need653_unknown_country')), findsOneWidget);
      expect(find.byKey(const Key('need653_unknown_city')), findsOneWidget);
      await _tap(tester, 'need653_unknown_country');
      expect(find.byKey(const Key('need653_country_sheet')), findsOneWidget);
      await _end(tester);
    });

    testWidgets('Monaco se choisit dans la liste : 98000 → Monaco', (tester) async {
      final geo = _Geo()
        ..answers['MC:98000'] = _ok('postal', '98000', 'MC', [_p('Monaco', 'MC', 43.73, 7.42, code: '98000')]);
      final c = await _open(tester, geo: geo);
      await _tap(tester, 'need653_country');
      await _tap(tester, 'need653_country_MC');
      await _type(tester, '98000');
      // ZOE 04/12 — ville-État : « Monaco », jamais « Monaco, Monaco » (le test
      // attendait encore l'ancien libellé et tombait).
      expect(find.text('Monaco'), findsWidgets); // pays + lieu, sans drapeau (06/12)
      expect(find.textContaining('Monaco, Monaco'), findsNothing);
      expect(c.sendCountry, 'MC');
      await _end(tester);
    });
  });

  group('taper sa ville', () {
    testWidgets('États-Unis + « Southlake » : liste, choix, lieu envoyé sans code postal', (tester) async {
      final geo = _Geo()
        ..answers['US:southlake'] = _ok('city', 'Southlake', 'US', [_p('Southlake', 'US', 32.94, -97.13, region: 'Texas')]);
      final c = await _open(tester, geo: geo, country: 'US', locale: const Locale('en', 'US'));
      TextField field() => tester.widget<TextField>(find.byKey(const Key('need649_postal')));
      expect(field().keyboardType, TextInputType.number);
      await _tap(tester, 'need650_postal_letters');
      expect(field().keyboardType, TextInputType.text);
      await tester.tap(find.byKey(const Key('need649_animal_chien')));
      c.setDates(_d1, _d2);
      await _type(tester, 'So'); // trop court : rien demandé
      expect(geo.calls, isEmpty);
      await _type(tester, 'Southlake');
      expect(geo.calls, ['US:Southlake']);
      expect(find.text('Southlake (Texas), United States'), findsOneWidget);
      expect(c.chosenPlace.value?.city, 'Southlake');
      expect(c.sendPostal, '');
      expect(c.missingNow, isEmpty);
      expect(c.submitForm(), isNull);
      await _end(tester);
    });

    testWidgets('ville tapée mais introuvable : « Publier » ne passe pas, on reste guidé', (tester) async {
      final geo = _Geo();
      final c = await _open(tester, geo: geo);
      await _tap(tester, 'need650_postal_letters');
      await tester.tap(find.byKey(const Key('need649_animal_chien')));
      c.setDates(_d1, _d2);
      await _type(tester, 'Zzzzville');
      expect(c.missingNow, ['postal']);
      expect(c.submitForm(), 'postal');
      expect(c.submitForm(), 'postal', reason: 'pas de passage en force avec une ville inconnue');
      await _end(tester);
    });

    testWidgets('grande ville (Paris, 20 codes) : on demande le code postal, puis tout est bon', (tester) async {
      final geo = _Geo()
        ..answers['FR:paris'] = _ok('city', 'Paris', 'FR', [
          _p('Paris', 'FR', 48.85, 2.35, codes: ['75001', '75011', '75016'], region: 'Paris'),
          _p('Parisot', 'FR', 44.26, 1.85, code: '82160', region: 'Tarn-et-Garonne'),
        ])
        ..answers['FR:75016'] = _ok('postal', '75016', 'FR', [_p('Paris', 'FR', 48.86, 2.27, code: '75016')]);
      final c = await _open(tester, geo: geo);
      TextField field() => tester.widget<TextField>(find.byKey(const Key('need649_postal')));
      await _tap(tester, 'need650_postal_letters');
      await _type(tester, 'Paris');
      expect(find.byKey(const Key('need652_place_choice')), findsOneWidget);
      expect(find.text('Touche ta ville'), findsOneWidget);
      expect(c.chosenPlace.value, isNull);
      await _tap(tester, 'need652_place_0');
      expect(c.needCodeFor.value?.city, 'Paris');
      expect(c.postalController.text, isEmpty);
      expect(field().keyboardType, TextInputType.number);
      expect(find.byKey(const Key('need653_need_code')), findsOneWidget);
      await _type(tester, '75016');
      expect(c.chosenPlace.value?.postalCode, '75016');
      expect(find.text('Paris, France'), findsOneWidget);
      await _end(tester);
    });
  });

  group('envoi', () {
    testWidgets('la demande part avec place653 (ville + pays choisi + position) et le bon pays', (tester) async {
      final geo = _Geo()..answers['ES:06700'] = _ok('postal', '06700', 'ES', [_villanueva], [_slv]);
      final c = await _open(tester, geo: geo, country: 'ES', locale: const Locale('fr', 'ES'));
      await _type(tester, '06700');
      await _tap(tester, 'need653_home_alt_0');
      final body = body649(
        email: 'a@b.fr', emailProof: 'p', service: 'garde', animal: 'chat', start: _d1, end: _d2,
        postal: c.sendPostal, country: c.sendCountry, lang: 'fr',
        placeCity: c.placeCityToSend, place653: placeBody653(c.chosenPlace.value),
      );
      expect(body['country'], 'FR');
      expect(body['postalCode'], '06700');
      expect(body['placeCity'], 'Saint-Laurent-du-Var');
      expect(body['place653'], {
        'city': 'Saint-Laurent-du-Var', 'country': 'FR', 'lat': 43.6865, 'lng': 7.1822, 'postalCode': '06700',
      });
      await _end(tester);
    });

    testWidgets('ancien serveur (route /geo/place absente) : l\'ancien chemin /geo/postal répond encore', (tester) async {
      lotdResponder = (req) => req.url.path.endsWith('/geo/postal')
          ? <String, dynamic>{
              'ok': true,
              'places': [
                {'city': 'Paris', 'country': 'FR', 'lat': 48.85, 'lng': 2.35}
              ]
            }
          : const <String, dynamic>{};
      lotdPhone(tester, width: 393, height: 852);
      final c = QuickRequest649Controller(initialService: 'garde')..countryForTests = 'FR';
      c.onPublished = (_) {};
      await tester.pumpWidget(lotdApp(QuickRequest649Screen(initialService: 'garde', controller: c)));
      await lotdSettle(tester);
      await _type(tester, '75011');
      expect(lotdRequests.any((q) => q.path.endsWith('/geo/place')), isTrue);
      expect(lotdRequests.any((q) => q.path.endsWith('/geo/postal')), isTrue);
      expect(c.chosenPlace.value?.city, 'Paris');
      await _end(tester);
    });
  });

  group('rendu', () {
    testWidgets('9 langues, clair + sombre, 320 px : pays, ville trouvée + « Ou plutôt ici ? », introuvable, feuilles — aucun débordement',
        (tester) async {
      for (final l in _langs) {
        for (final b in Brightness.values) {
          final geo = _Geo()
            ..answers['ES:06700'] = _ok('postal', '06700', 'ES', [_villanueva], [_slv, _p('Somewhere Very Long Name City', 'US', 1, 2)]);
          final c = await _open(tester,
              geo: geo, country: 'ES', locale: Locale(l), width: 320, height: 568, brightness: b);
          await _type(tester, '06700');
          expect(tester.takeException(), isNull, reason: 'ville $l ${b.name}');
          await _tap(tester, 'need652_not_this');
          expect(find.byKey(const Key('need653_not_sheet')), findsOneWidget, reason: l);
          expect(tester.takeException(), isNull, reason: 'feuille $l ${b.name}');
          await _tap(tester, 'need653_not_country');
          expect(find.byKey(const Key('need653_country_sheet')), findsOneWidget, reason: l);
          expect(tester.takeException(), isNull, reason: 'pays $l ${b.name}');
          await _tap(tester, 'need653_country_DE');
          await _type(tester, '99999');
          expect(find.byKey(const Key('need653_unknown')), findsOneWidget, reason: l);
          expect(tester.takeException(), isNull, reason: 'introuvable $l ${b.name}');
          // aucune clé affichée telle quelle
          expect(find.textContaining('need653_'), findsNothing, reason: l);
          expect(find.textContaining('need650_country_'), findsNothing, reason: l);
          c.emailFirst.dispose();
          await _end(tester);
          await GetStorage().erase();
        }
      }
    });
  });
}
