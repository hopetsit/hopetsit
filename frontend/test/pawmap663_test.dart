// 663 (PAM, lot PAWMAP — essai de Daniel du 12/12/2026 sur deux téléphones, à Pego) :
// « sur la PawMap j'avais aucun signal d'annonce ; près de chez moi j'étais à Pego il me met Murcia ;
//   agrandir le rayon à 250 km ».
// Ce que ces tests verrouillent (tout en zone fictive, lat -35 / lng -30) :
//   1. la limite de candidature vient du serveur (repli 250 km), plus « 100 » en dur ;
//   2. le refus « trop loin » s'écrit avec la distance et la limite, dans les 9 langues ;
//   3. « près de moi » part du téléphone ; le nom affiché ne contredit jamais l'endroit ;
//   4. la position ET la commune partent au serveur, un envoi raté est retenté, le profil de
//      l'appareil est mis à jour ;
//   5. le signal « Nouveau » accepte une demande ouverte dont on n'a pas été prévenu ;
//   6. la fiche d'une demande écrit le même créneau que le formulaire (utils/slot663.dart).
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/localization/v565/pawmap663_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/models/nearby_request_model.dart';
import 'package:hopetsit/services/home_position663.dart';
import 'package:hopetsit/utils/apply_distance617.dart';
import 'package:hopetsit/utils/server_error_message.dart';
import 'package:hopetsit/utils/slot663.dart';
import 'package:hopetsit/views/map/pawmap_signals0912.dart';

const List<String> _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];

ApiException _tooFar({Object? km = 150.2, Object? limitKm = 100}) => ApiException(
      'Cette demande est à 150,2 km de toi : les candidatures sont réservées aux prestataires à moins de 100 km.',
      statusCode: 403,
      details: <String, dynamic>{
        'code': 'TOO_FAR',
        if (km != null) 'km': km,
        if (limitKm != null) 'limitKm': limitKm,
      },
    );

String Function(String) _tr(String lang) => (String k) => pawmap663I18n[lang]![k] ?? k;

/// 663 (passe AFFICHAGE) — slot663 colle désormais les heures (espaces insécables, gluon U+2060 autour du tiret) pour
/// qu'elles ne se coupent pas en fin de ligne : les textes se comparent une fois ces caractères ramenés à l'ordinaire.
String _n663(String s) {
  final StringBuffer out = StringBuffer();
  for (final int r in s.runes) {
    // Espaces insécables → espace ; signes invisibles (gluon U+2060, coupure permise U+200B, etc.) → rien.
    if (r == 0x00A0 || r == 0x202F || r == 0x2007) {
      out.write(' ');
    } else if (r == 0x200B || r == 0x200C || r == 0x200D || r == 0x2060 || r == 0xFEFF) {
      continue;
    } else {
      out.writeCharCode(r);
    }
  }
  return out.toString();
}

void main() {
  setUpAll(() async {
    for (final l in _langs) {
      await initializeDateFormatting(l);
    }
  });

  group('1 — limite de candidature donnée par le serveur', () {
    setUp(resetApplyMaxKm663ForTests);

    test('sans réponse du serveur : 250 km (« 250 km partout », Daniel 12/12)', () {
      expect(kApplyMaxKm617, 250.0);
      expect(applyMaxKm663(), 250.0);
    });

    test('la valeur du serveur est retenue (nombre ou chaîne) ; une valeur illisible est ignorée', () {
      expect(rememberApplyMaxKm663(100), isTrue);
      expect(applyMaxKm663(), 100.0);
      expect(rememberApplyMaxKm663(100), isFalse, reason: 'inchangée');
      expect(rememberApplyMaxKm663('180'), isTrue);
      expect(applyMaxKm663(), 180.0);
      for (final Object? bad in <Object?>[null, 'abc', -5, double.nan, <String, int>{}]) {
        expect(rememberApplyMaxKm663(bad), isFalse, reason: '$bad');
      }
      expect(applyMaxKm663(), 180.0);
    });

    test('0 = refus coupé côté serveur → plafond des curseurs (500 km) ; bornes 10–500', () {
      expect(applyMaxKmFromServer663(0), 500.0);
      expect(applyMaxKmFromServer663(3), 10.0);
      expect(applyMaxKmFromServer663(9000), 500.0);
      expect(applyMaxKmFromServer663(250), 250.0);
    });

    test('filtre « on peut postuler » : suit la limite en vigueur, ou celle qu’on lui donne', () {
      final List<double> kms = <double>[4.5, 150, 249.9, 250, 250.1, 262];
      expect(withinApplyRange617<double>(kms, (k) => k), <double>[4.5, 150, 249.9, 250]);
      expect(withinApplyRange617<double>(kms, (k) => k, maxKm: 100), <double>[4.5]);
      rememberApplyMaxKm663(100);
      expect(withinApplyRange617<double>(kms, (k) => k), <double>[4.5]);
    });
  });

  group('2 — refus « trop loin » expliqué', () {
    setUp(resetApplyMaxKm663ForTests);

    test('distance et limite lues dans la réponse du serveur', () {
      final t = tooFarOf663(_tooFar());
      expect(t, isNotNull);
      expect(t!.km, 150.2);
      expect(t.limitKm, 100);
      expect(tooFarOf663(_tooFar(km: '262.4', limitKm: '250'))!.km, 262.4);
    });

    test('autre refus, autre erreur : ce n’est pas « trop loin »', () {
      expect(tooFarOf663(ApiException('x', statusCode: 403, details: <String, dynamic>{'code': 'OWN_POST'})), isNull);
      expect(tooFarOf663(ApiException('x', statusCode: 403)), isNull);
      expect(tooFarOf663(Exception('réseau')), isNull);
      expect(tooFarOf663(null), isNull);
      expect(tooFarText663(Exception('réseau'), tr: _tr('fr'), lang: 'fr'), isNull);
    });

    test('texte français : titre clair, la distance et la limite du serveur — plus « Erreur » ni « 100 km » en dur', () {
      final t = tooFarText663(_tooFar(km: 150.2, limitKm: 250), tr: _tr('fr'), lang: 'fr')!;
      expect(t.title, 'Trop loin pour postuler');
      expect(t.message, "Cette demande est à 150 km de toi. Tu peux postuler jusqu'à 250 km.");
      expect(t.message, isNot(contains('{')));
    });

    test('le refus retient la limite du serveur (l’app ne propose plus ce qu’il refuse)', () {
      expect(applyMaxKm663(), 250.0);
      tooFarText663(_tooFar(km: 150.2, limitKm: 100), tr: _tr('fr'), lang: 'fr');
      expect(applyMaxKm663(), 100.0);
    });

    test('petite distance : une décimale, virgule en français, point en anglais', () {
      expect(tooFarKmText663(4.46, lang: 'fr'), '4,5');
      expect(tooFarKmText663(4.46, lang: 'en'), '4.5');
      expect(tooFarKmText663(4.0, lang: 'fr'), '4');
      expect(tooFarKmText663(262.4, lang: 'fr'), '262');
    });

    test('sans distance dans la réponse : la limite seule, jamais de variable nue', () {
      final t = tooFarText663(_tooFar(km: null, limitKm: 250), tr: _tr('fr'), lang: 'fr')!;
      expect(t.message, "Cette demande est trop loin de toi. Tu peux postuler jusqu'à 250 km.");
      final noLimit = tooFarText663(_tooFar(km: null, limitKm: null), tr: _tr('en'), lang: 'en')!;
      expect(noLimit.message, contains('250 km'));
      expect(noLimit.message, isNot(contains('{')));
    });

    test('9 langues : aucune variable oubliée, aucune phrase vide', () {
      for (final l in _langs) {
        final t = tooFarText663(_tooFar(km: 262.4, limitKm: 250), tr: _tr(l), lang: l)!;
        expect(t.title.trim(), isNotEmpty, reason: l);
        expect(t.message, contains('262'), reason: l);
        expect(t.message, contains('250'), reason: l);
        expect(t.message, isNot(contains('{')), reason: l);
        expect(t.title, isNot(startsWith('pm663_')), reason: l);
      }
    });

    test('code TOO_FAR → texte sans chiffre en dur', () {
      expect(serverErrorKey(code: 'TOO_FAR', statusCode: 403), 'pm663_too_far_plain');
      for (final l in _langs) {
        expect(pawmap663I18n[l]!['pm663_too_far_plain'], isNot(contains(RegExp(r'\d'))), reason: l);
      }
    });
  });

  group('paquet de textes 663 (PawMap)', () {
    test('9 langues, mêmes clés, aucune valeur vide, variables intactes', () {
      expect(pawmap663I18n.keys.toSet(), _langs.toSet());
      final Set<String> keys = pawmap663I18n['fr']!.keys.toSet();
      for (final l in _langs) {
        final Map<String, String> m = pawmap663I18n[l]!;
        expect(m.keys.toSet(), keys, reason: l);
        for (final e in m.entries) {
          expect(e.value.trim(), isNotEmpty, reason: '$l ${e.key}');
          final Set<String> vars = RegExp(r'\{[a-z]+\}').allMatches(pawmap663I18n['fr']![e.key]!).map((x) => x.group(0)!).toSet();
          final Set<String> got = RegExp(r'\{[a-z]+\}').allMatches(e.value).map((x) => x.group(0)!).toSet();
          expect(got, vars, reason: '$l ${e.key}');
        }
      }
    });

    test('branché dans la fusion des traductions (9 langues)', () {
      for (final l in _langs) {
        expect(v565For(l)['pm663_too_far_title'], pawmap663I18n[l]!['pm663_too_far_title'], reason: l);
      }
    });
  });

  group('3 — « près de moi » : le bon endroit', () {
    const ({double lat, double lng}) profile = (lat: -35.0, lng: -30.0);
    const ({double lat, double lng}) phone = (lat: -33.65, lng: -30.0); // ~150 km au nord
    const ({double lat, double lng}) picked = (lat: -36.0, lng: -31.0);

    test('le téléphone passe avant la position de profil ; une ville choisie à la main passe avant tout', () {
      expect(nearMeAnchor663(phone: phone, profile: profile)!.source, 'phone');
      expect(nearMeAnchor663(phone: phone, profile: profile)!.lat, phone.lat);
      expect(nearMeAnchor663(profile: profile)!.source, 'profile');
      expect(nearMeAnchor663(picked: picked, phone: phone, profile: profile)!.source, 'picked');
      expect(nearMeAnchor663(), isNull);
    });

    test('distance fictive ≈ 150 km', () {
      expect(kmBetween663(profile.lat, profile.lng, phone.lat, phone.lng), closeTo(150, 1));
    });

    test('nom affiché : la commune du téléphone ; jamais la ville du profil quand on en est loin', () {
      // Le cas de l'essai : profil « Zone A », téléphone à 150 km dans « Zone B ».
      expect(nearMeLabel663(phoneCity: 'Zone B', profileCity: 'Zone A', kmProfileToPhone: 150), 'Zone B');
      // Commune du téléphone inconnue, loin du profil : rien (l'écran écrit « Ma position »).
      expect(nearMeLabel663(profileCity: 'Zone A', kmProfileToPhone: 150), '');
      // Commune inconnue mais tout près du profil : la ville du profil reste juste.
      expect(nearMeLabel663(profileCity: 'Zone A', kmProfileToPhone: 12), 'Zone A');
      expect(nearMeLabel663(profileCity: 'Zone A'), 'Zone A');
      // Jamais une adresse e-mail à la place d'une ville.
      expect(nearMeLabel663(phoneCity: 'moi@example.test', profileCity: 'Zone A', kmProfileToPhone: 2), 'Zone A');
    });
  });

  group('4 — position et commune envoyées au serveur', () {
    setUp(HomePosition663.resetForTest);
    tearDown(HomePosition663.resetForTest);

    test('rythme : tout de suite la 1re fois, 10 min après un succès, 30 s / 2 min / 5 min après des échecs', () {
      final DateTime t0 = DateTime(2026, 12, 12, 15);
      expect(homeSyncDue663(now: t0), isTrue);
      expect(homeSyncDue663(now: t0.add(const Duration(minutes: 9)), lastOk: t0, lastTry: t0), isFalse);
      expect(homeSyncDue663(now: t0.add(const Duration(minutes: 10)), lastOk: t0, lastTry: t0), isTrue);
      expect(homeSyncDue663(now: t0.add(const Duration(seconds: 29)), lastTry: t0, fails: 1), isFalse);
      expect(homeSyncDue663(now: t0.add(const Duration(seconds: 30)), lastTry: t0, fails: 1), isTrue);
      expect(homeSyncDue663(now: t0.add(const Duration(seconds: 119)), lastTry: t0, fails: 2), isFalse);
      expect(homeSyncDue663(now: t0.add(const Duration(minutes: 2)), lastTry: t0, fails: 2), isTrue);
      expect(homeSyncDue663(now: t0.add(const Duration(minutes: 5)), lastTry: t0, fails: 3), isTrue);
      expect(homeSyncDue663(now: t0.add(const Duration(minutes: 9)), lastTry: t0, fails: 4), isFalse);
    });

    test('profil de l’appareil : ville et coordonnées suivent la réponse du serveur', () {
      final Map<String, dynamic> profile = <String, dynamic>{
        'id': 'u1',
        'city': 'Zone A',
        'location': <String, dynamic>{'city': 'Zone A', 'coordinates': <double>[-30.0, -35.0], 'lat': -35.0, 'lng': -30.0},
      };
      final Map<String, dynamic>? next = applyHomePosition663(profile, <String, dynamic>{
        'updated': 3, 'reason': 'moved', 'city': 'Zone B', 'cityFixed': true, 'lat': -33.65, 'lng': -30.0,
      });
      expect(next, isNotNull);
      expect(next!['city'], 'Zone B');
      expect((next['location'] as Map)['city'], 'Zone B');
      expect((next['location'] as Map)['coordinates'], <double>[-30.0, -33.65]);
      expect((next['location'] as Map)['lat'], -33.65);
      expect(next['id'], 'u1');
      expect(profile['city'], 'Zone A', reason: 'la carte d’origine n’est pas modifiée');
      // Nom réparé sans déplacement : seule la ville change.
      final Map<String, dynamic>? fixed = applyHomePosition663(profile, <String, dynamic>{'reason': 'same_city', 'city': 'Zone B', 'cityFixed': true});
      expect(fixed!['city'], 'Zone B');
      expect((fixed['location'] as Map)['coordinates'], <double>[-30.0, -35.0]);
      // Rien à changer / réponse inutilisable.
      expect(applyHomePosition663(profile, <String, dynamic>{'reason': 'same_city', 'city': 'Zone A'}), isNull);
      expect(applyHomePosition663(profile, <String, dynamic>{'reason': 'same_city', 'city': ''}), isNull);
      expect(applyHomePosition663(profile, 'ok'), isNull);
      expect(applyHomePosition663(null, <String, dynamic>{'city': 'Zone B'}), isNull);
      expect(applyHomePosition663(profile, <String, dynamic>{'city': 'moi@example.test'}), isNull);
    });

    test('l’envoi porte lat, lng ET la commune ; le profil local est mis à jour ; la personne est prévenue une fois', () async {
      final List<Map<String, dynamic>> sent = <Map<String, dynamic>>[];
      Map<dynamic, dynamic> profile = <String, dynamic>{'city': 'Zone A', 'location': <String, dynamic>{'city': 'Zone A'}};
      final List<String> told = <String>[];
      HomePosition663.loggedInForTest = () => true;
      HomePosition663.positionForTest = () async => (lat: -33.65, lng: -30.0);
      HomePosition663.placeForTest = (lat, lng) async => (city: 'Zone B', country: 'ZZ');
      HomePosition663.postForTest = (body) async {
        sent.add(body);
        return <String, dynamic>{'updated': 3, 'reason': 'moved', 'city': 'Zone B', 'cityFixed': true, 'lat': body['lat'], 'lng': body['lng']};
      };
      HomePosition663.readProfileForTest = () => profile;
      HomePosition663.writeProfileForTest = (p) => profile = p;
      HomePosition663.toldForTest = told.add;
      final int rev0 = HomePosition663.rev.value;

      expect(await HomePosition663.sync(force: true), isTrue);
      expect(sent.single, <String, dynamic>{'lat': -33.65, 'lng': -30.0, 'city': 'Zone B', 'country': 'ZZ'});
      expect(profile['city'], 'Zone B');
      expect(HomePosition663.rev.value, rev0 + 1);
      expect(told, <String>['Zone B']);
      expect(HomePosition663.lastPlace!.city, 'Zone B');

      // Deuxième passage au même endroit : envoyé, mais rien de nouveau à dire.
      HomePosition663.postForTest = (body) async {
        sent.add(body);
        return <String, dynamic>{'updated': 0, 'reason': 'same_city', 'city': 'Zone B', 'cityFixed': false};
      };
      expect(await HomePosition663.sync(force: true), isTrue);
      expect(told, <String>['Zone B']);
      expect(HomePosition663.rev.value, rev0 + 1);

      // Profil de l'appareil en retard sur le serveur (ville changée ailleurs) : remis à niveau en
      // silence — le serveur n'a rien déplacé, donc pas de « Te voilà à … ».
      profile = <String, dynamic>{'city': 'Zone A'};
      expect(await HomePosition663.sync(force: true), isTrue);
      expect(profile['city'], 'Zone B');
      expect(told, <String>['Zone B']);
      expect(HomePosition663.rev.value, rev0 + 2);
    });

    test('pas plus d’un envoi toutes les 10 minutes sans demande expresse', () async {
      int n = 0;
      DateTime now = DateTime(2026, 12, 12, 15);
      HomePosition663.clock = () => now;
      HomePosition663.loggedInForTest = () => true;
      HomePosition663.positionForTest = () async => (lat: -35.0, lng: -30.0);
      HomePosition663.placeForTest = (lat, lng) async => (city: 'Zone A', country: '');
      HomePosition663.postForTest = (body) async {
        n++;
        return <String, dynamic>{'updated': 0, 'reason': 'same_city', 'city': 'Zone A'};
      };
      HomePosition663.readProfileForTest = () => <String, dynamic>{'city': 'Zone A'};
      HomePosition663.writeProfileForTest = (_) {};
      expect(await HomePosition663.sync(), isTrue);
      now = now.add(const Duration(minutes: 3));
      expect(await HomePosition663.sync(), isFalse);
      expect(n, 1);
      now = now.add(const Duration(minutes: 8));
      expect(await HomePosition663.sync(), isTrue);
      expect(n, 2);
    });

    test('envoi raté (coupure) : compté comme un échec et retenté, au lieu d’attendre la prochaine ouverture', () async {
      int n = 0;
      DateTime now = DateTime(2026, 12, 12, 14, 48);
      HomePosition663.clock = () => now;
      HomePosition663.loggedInForTest = () => true;
      HomePosition663.positionForTest = () async => (lat: -33.65, lng: -30.0);
      HomePosition663.placeForTest = (lat, lng) async => (city: 'Zone B', country: '');
      HomePosition663.readProfileForTest = () => <String, dynamic>{'city': 'Zone A'};
      String city = 'Zone A';
      HomePosition663.writeProfileForTest = (p) => city = p['city'] as String;
      HomePosition663.toldForTest = (_) {};
      HomePosition663.postForTest = (body) async {
        n++;
        throw ApiTimeoutException('délai dépassé');
      };
      expect(await HomePosition663.sync(force: true), isFalse);
      expect(n, 1);
      // 10 s plus tard : trop tôt ; 30 s plus tard : nouvel essai, qui passe.
      now = now.add(const Duration(seconds: 10));
      expect(await HomePosition663.sync(), isFalse);
      expect(n, 1);
      HomePosition663.postForTest = (body) async {
        n++;
        return <String, dynamic>{'updated': 3, 'reason': 'moved', 'city': 'Zone B', 'cityFixed': true};
      };
      now = now.add(const Duration(seconds: 25));
      expect(await HomePosition663.sync(), isTrue);
      expect(n, 2);
      expect(city, 'Zone B');
      HomePosition663.resetForTest(); // coupe la minuterie de relance
    });

    test('sans session, ou sans position autorisée : rien ne part', () async {
      int n = 0;
      HomePosition663.postForTest = (body) async {
        n++;
        return <String, dynamic>{};
      };
      HomePosition663.loggedInForTest = () => false;
      HomePosition663.positionForTest = () async => (lat: -35.0, lng: -30.0);
      expect(await HomePosition663.sync(force: true), isFalse);
      HomePosition663.loggedInForTest = () => true;
      HomePosition663.positionForTest = () async => null; // position non autorisée : jamais de fenêtre système
      expect(await HomePosition663.sync(force: true), isFalse);
      expect(n, 0);
    });

    test('interrupteur coupé : lat/lng seuls, profil de l’appareil non touché (comportement 662)', () async {
      final List<Map<String, dynamic>> sent = <Map<String, dynamic>>[];
      bool wrote = false;
      HomePosition663.enabled = false;
      HomePosition663.loggedInForTest = () => true;
      HomePosition663.positionForTest = () async => (lat: -33.65, lng: -30.0);
      HomePosition663.placeForTest = (lat, lng) async => (city: 'Zone B', country: '');
      HomePosition663.postForTest = (body) async {
        sent.add(body);
        return <String, dynamic>{'updated': 3, 'reason': 'moved', 'city': 'Zone B', 'cityFixed': true};
      };
      HomePosition663.readProfileForTest = () => <String, dynamic>{'city': 'Zone A'};
      HomePosition663.writeProfileForTest = (_) => wrote = true;
      expect(await HomePosition663.sync(force: true), isTrue);
      expect(sent.single, <String, dynamic>{'lat': -33.65, 'lng': -30.0});
      expect(wrote, isFalse);
    });

    test('commune d’un point : mémorisée, une seule recherche par endroit', () async {
      int n = 0;
      HomePosition663.placeForTest = (lat, lng) async {
        n++;
        return (city: 'Zone B', country: '');
      };
      expect(await HomePosition663.cityAt(-33.651, -30.001), 'Zone B');
      expect(await HomePosition663.cityAt(-33.652, -30.002), 'Zone B');
      expect(n, 1);
    });
  });

  group('5 — signal « Nouveau » sans alerte envoyée', () {
    final DateTime now = DateTime(2026, 12, 12, 15);

    test('l’app demande les demandes ouvertes à portée, depuis la position du téléphone', () {
      expect(newRequestsQuery663(null), <String, dynamic>{'hours': '24', 'open': '1'});
      expect(newRequestsQuery663((lat: -35.0, lng: -30.0)),
          <String, dynamic>{'hours': '24', 'open': '1', 'lat': '-35.0', 'lng': '-30.0'});
      expect(newRequestsQuery663((lat: 0, lng: 0)), <String, dynamic>{'hours': '24', 'open': '1'});
      expect(newRequestsQuery663((lat: 95, lng: 10)), <String, dynamic>{'hours': '24', 'open': '1'});
    });

    test('une demande ouverte jamais notifiée (type open_request_nearby) a son bandeau et sa pastille', () async {
      Map<String, dynamic>? asked;
      final s = PawSignals0912(
        role: () => 'walker',
        position: () => (lat: -35.0, lng: -30.0),
        store: PawSigMemoryStore0912(),
        now: () => now,
        fetch: (path, q) async {
          asked = q;
          expect(path, '/pawsignals0912/new-requests');
          return <String, dynamic>{
            'hours': 24, 'open': true, 'radiusKm': 250,
            'requests': <Map<String, dynamic>>[
              <String, dynamic>{
                'postId': 'p-open', 'alertedAt': now.subtract(const Duration(minutes: 1)).toIso8601String(),
                'type': 'open_request_nearby', 'alerted': false, 'serviceTypes': <String>['dog_walking'],
                'lat': -34.96, 'lng': -30.0, 'km': 4.5,
              },
            ],
          };
        },
      );
      await s.refreshNew();
      expect(asked!['open'], '1');
      expect(asked!['lat'], '-35.0');
      expect(s.bannerIds, <String>['p-open']);
      expect(s.isNew('p-open'), isTrue);
      expect(s.bannerWalking, isTrue);
      s.markOpened(<String>['p-open']);
      expect(s.isNew('p-open'), isFalse);
    });
  });

  group('branchements dans les écrans (lecture du code source)', () {
    String src(String path) => File(path).readAsStringSync();

    test('PawMap : les demandes se cherchent autour de MOI, jusqu’à la limite du serveur — plus autour du centre de la carte', () {
      final String s = src('lib/views/map/paw_map_screen.dart');
      final int i = s.indexOf('Future<void> _loadNearbyRequests() async {');
      expect(i, greaterThan(0));
      final String body = s.substring(i, s.indexOf('/// v598 (28/09)', i));
      expect(body, contains('_requestsCenter663()'));
      expect(body, contains("'maxDistance': applyMaxKm663().round().toString()"));
      expect(body, contains("rememberApplyMaxKm663(res['applyMaxKm'])"));
      expect(body, isNot(contains('_spotRadiusM')), reason: 'le rayon ne dépend plus du zoom');
      expect(body, isNot(contains("'lat': _currentCenter")), reason: 'plus le centre de la carte');
      // Le point de départ : téléphone, sinon profil (règle testée plus haut).
      expect(s, contains('nearMeAnchor663('));
      // Relecture sans notification : onglet visible, sondage, première position.
      expect('_refreshRequests663'.allMatches(s).length, greaterThanOrEqualTo(4));
    });

    test('PawMap : la position part avec la commune (service 663) et le signal demande les demandes ouvertes', () {
      final String s = src('lib/views/map/paw_map_screen.dart');
      expect(s, contains('HomePosition663.sync(known: (lat: p.latitude, lng: p.longitude), force: true)'));
      expect(src('lib/views/map/pawmap_signals0912.dart'), contains("newRequestsQuery663(position?.call())"));
    });

    test('le refus « trop loin » est expliqué partout où une candidature part', () {
      for (final String f in <String>[
        'lib/views/map/paw_map_screen.dart',
        'lib/services/propose_services_service.dart', // fiche d'un propriétaire, demande ouverte depuis une notification
        'lib/views/pet_sitter/home/sitter_homescreen.dart',
      ]) {
        expect(src(f), contains('tooFarText663('), reason: f);
      }
    });

    test('plus aucun plafond de candidature écrit en dur dans les écrans', () {
      for (final String f in <String>[
        'lib/views/pet_sitter/home/sitter_homescreen.dart',
        'lib/views/pet_sitter/widgets/reservation_request_filter_dialog.dart',
        'lib/views/shared/widgets/home_empty_kit.dart',
      ]) {
        final String s = src(f);
        expect(s, contains('applyMaxKm663()'), reason: f);
        final Iterable<String> code = s.split('\n').where((l) => !l.trimLeft().startsWith('//'));
        expect(code.any((l) => l.contains('kApplyMaxKm617')), isFalse, reason: f);
      }
    });

    test('accueil gardien / promeneur : « Autour de moi » part du téléphone, sauf ville choisie à la main', () {
      final String s = src('lib/views/pet_sitter/home/sitter_homescreen.dart');
      expect(s, contains('_anchorOnPhone663(position)'));
      expect(s, contains('nearMeLabel663('));
      expect(s, contains('_cityPicked663 = !result.useMyPosition'));
    });
  });

  group('6 — fiche d’une demande : le même créneau que le formulaire', () {
    final DateTime now = DateTime(2026, 12, 12, 15, 0);
    NearbyRequestPost post(Map<String, dynamic> extra) => NearbyRequestPost.fromJson(<String, dynamic>{
          'id': 'p1', 'ownerId': 'o1', 'ownerName': 'Camille D.', 'serviceTypes': <String>['dog_walking'],
          'location': <String, dynamic>{'city': 'Zone test', 'lat': -35.0, 'lng': -30.0},
          ...extra,
        });

    test('promenade demain 10 h 30, 1 h : jour, heure de départ, durée — texte identique à celui du formulaire', () {
      final DateTime start = DateTime(2026, 12, 13, 10, 30);
      final r = post(<String, dynamic>{'startDate': start.toUtc().toIso8601String(), 'walkDurationMinutes': 60, 'dayOnly': false});
      expect(r.walkDurationMinutes, 60);
      final String fiche = r.slotLabel663('fr', now: now);
      expect(fiche, slotText663(start: start, durationMinutes: 60, now: now, lang: 'fr'));
      expect(fiche, contains('Demain'));
      expect(fiche, contains('dimanche 13 décembre'));
      expect(_n663(fiche), contains('10 h 30')); // 663 (passe AFFICHAGE) — heures collées par slot663
      expect(_n663(fiche), contains('11 h 30'));
      expect(_n663(fiche), endsWith('1 h'));
      expect(r.slotHasHours663, isTrue);
    });

    test('durée lue même en chaîne ; 9 langues sans variable nue', () {
      final DateTime start = DateTime(2026, 12, 12, 15, 30);
      final r = post(<String, dynamic>{'startDate': start.toUtc().toIso8601String(), 'walkDurationMinutes': '30', 'dayOnly': false});
      expect(r.walkDurationMinutes, 30);
      for (final l in _langs) {
        final String t = r.slotLabel663(l, now: now);
        expect(t.trim(), isNotEmpty, reason: l);
        expect(t, isNot(contains('{')), reason: l);
        expect(t, isNot(contains('form663_')), reason: l);
      }
    });

    test('demande « jour seul » : pas d’heure inventée', () {
      final r = post(<String, dynamic>{
        'serviceTypes': <String>['pet_sitting'], 'startDate': '2026-12-15T00:00:00.000Z', 'endDate': '2026-12-15T00:00:00.000Z',
        'dayOnly': true, 'startDay': '2026-12-15', 'endDay': '2026-12-15',
      });
      final String t = r.slotLabel663('fr', now: now);
      expect(t, contains('15 décembre'));
      expect(t, isNot(contains(' h ')));
      expect(r.slotHasHours663, isFalse);
      // Ancien serveur (pas de marqueur) : minuit UTC pile sans horaire = jour seul aussi.
      final old = post(<String, dynamic>{'serviceTypes': <String>['pet_sitting'], 'startDate': '2026-12-15T00:00:00.000Z'});
      expect(old.slotHasHours663, isFalse);
      expect(old.slotLabel663('fr', now: now), isNot(contains(' h ')));
    });

    test('garde de plusieurs jours, dates approximatives ou à prévoir : la fiche garde son libellé de dates', () {
      final multi = post(<String, dynamic>{
        'serviceTypes': <String>['pet_sitting'], 'startDate': '2026-12-15T00:00:00.000Z', 'endDate': '2026-12-20T00:00:00.000Z',
        'dayOnly': true, 'startDay': '2026-12-15', 'endDay': '2026-12-20',
      });
      expect(multi.slotLabel663('fr', now: now), '');
      final timed = post(<String, dynamic>{
        'serviceTypes': <String>['pet_sitting'], 'startDate': '2026-12-15T09:00:00.000Z', 'endDate': '2026-12-17T18:00:00.000Z', 'dayOnly': false,
      });
      expect(timed.slotLabel663('fr', now: now), '');
      final approx = post(<String, dynamic>{'startDate': '2026-12-15T09:00:00.000Z', 'dateMode': 'approx'});
      expect(approx.slotLabel663('fr', now: now), '');
      final tbd = post(<String, dynamic>{'dateMode': 'tbd'});
      expect(tbd.slotLabel663('fr', now: now), '');
    });
  });
}
