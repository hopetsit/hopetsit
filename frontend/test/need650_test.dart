// 650 (PAM, ordre de Daniel du 30/11/2026) — ce que la 650 ajoute au parcours
// court, rejoué sur les VRAIS écrans contre un faux serveur qui répond comme
// `adLeadsSite3110.js` et `emailFirst1711.js` :
//   · PRÉNOM obligatoire au-dessus de l'e-mail, envoyé en `firstName` ;
//   · code postal trouvé dans un AUTRE pays : 409 POSTAL_ELSEWHERE → « C'est
//     bien là ? » → « Oui » renvoie la même demande avec le pays proposé, sans
//     nouveau code ; « Corriger » ramène au champ ;
//   · Google / Apple : preuve de la boîte, puis publication directe ;
//   · coche verte retirée à côté du message rouge, clavier à lettres ;
//   · dates : un seul jour en un appui pour les 4 services ;
//   · brouillon local (app tuée), ville sur « Demande publiée », billet selon
//     le pays, carte « Crée ton mot de passe », réinstallation iPhone ;
//   · 9 langues, 320 px, mode sombre : aucun débordement, aucune clé brute.
import 'package:app_tracking_transparency/app_tracking_transparency.dart'
    show TrackingStatus;
import 'package:firebase_messaging/firebase_messaging.dart'
    show AuthorizationStatus;
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:http/http.dart' as http;
import 'package:pinput/pinput.dart';

import 'package:hopetsit/controllers/email_first1711.dart';
import 'package:hopetsit/controllers/home_controller.dart';
import 'package:hopetsit/controllers/quick_request649.dart';
import 'package:hopetsit/data/network/secure_token_store.dart';
import 'package:hopetsit/localization/v565/need650_i18n.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/services/meta_events_636.dart';
import 'package:hopetsit/services/push_notification_service.dart';
import 'package:hopetsit/utils/post_date_label.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/guest/dates650_sheet.dart';
import 'package:hopetsit/views/guest/need649_screen.dart';
import 'package:hopetsit/views/guest/password_card650.dart';
import 'package:hopetsit/views/guest/published649_screen.dart';

import 'lotd_harness.dart';

const _langs = <String>['en', 'fr', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const _email = 'lea.martin@example.test';

class _Server {
  /// Réponses successives de POST /ad-leads/site (la dernière se répète).
  List<Map<String, dynamic>> site = <Map<String, dynamic>>[];
  int socialStatus = 200;
  String socialCode = '';
  String socialName = 'Léa Martin';

  static Map<String, dynamic> ok({String? city, String? country, bool created = true}) =>
      <String, dynamic>{
        'id': 'a' * 24,
        'existing': false,
        'pending': false,
        'accountCreated': created,
        'token': 'jwt-650',
        'user': {'id': 'o1', 'name': 'Léa', 'email': _email, 'role': 'owner'},
        'postId': 'p650',
        'published': true,
        'notified': 3,
        if (city != null) 'city': city,
        if (country != null) 'country': country,
      };

  static Map<String, dynamic> elsewhere(String city, String country, String code) =>
      <String, dynamic>{
        '__status': 409,
        'code': 'POSTAL_ELSEWHERE',
        'error': 'POSTAL_ELSEWHERE',
        'suggestion': {'city': city, 'country': country, 'postalCode': code},
      };

  int _n = 0;
  Map<String, dynamic> call(http.Request req) {
    final path = req.url.path;
    if (path.endsWith('/auth/email-first/send')) {
      return {'ok': true, 'sent': true, 'retryAfter': 60};
    }
    if (path.endsWith('/auth/email-first/check')) {
      return {'emailProof': 'proof-code', 'expiresIn': 3600};
    }
    if (path.endsWith('/auth/email-first/social')) {
      if (socialStatus != 200) {
        return {'__status': socialStatus, 'code': socialCode, 'error': socialCode};
      }
      return {
        'ok': true,
        'email': _email,
        'emailProof': 'proof-social',
        'expiresIn': 3600,
        'name': socialName,
        'provider': 'google',
      };
    }
    if (path.endsWith('/ad-leads/site')) {
      if (site.isEmpty) return ok();
      final r = site[_n < site.length ? _n : site.length - 1];
      _n++;
      return r;
    }
    return const <String, dynamic>{};
  }
}

List<LotdRequest> _calls(String suffix) =>
    lotdRequests.where((r) => r.path.endsWith(suffix)).toList();

final DateTime _d1 = DateTime(DateTime.now().year + 1, 2, 10);
final DateTime _d2 = DateTime(DateTime.now().year + 1, 2, 14);

class _Flow {
  _Flow(this.c);
  final QuickRequest649Controller c;
  Published649? done;
  int legacy = 0;
}

Future<_Flow> _openForm(WidgetTester tester,
    {String service = 'garde',
    Brightness brightness = Brightness.light,
    Locale locale = const Locale('fr', 'FR'),
    String country = 'FR',
    double width = 393,
    double height = 852,
    Future<({String idToken, String name})?> Function(String)? prover}) async {
  lotdPhone(tester, width: width, height: height);
  final c = QuickRequest649Controller(initialService: service);
  c.countryForTests = country;
  final f = _Flow(c);
  c.onPublished = (d) => f.done = d;
  c.sessionApplier = (r) async => true;
  c.socialProver = prover;
  c.legacySocialLogin = (p) async => f.legacy++;
  await tester.pumpWidget(lotdApp(
    QuickRequest649Screen(key: UniqueKey(), initialService: service, controller: c),
    brightness: brightness,
    locale: locale,
  ));
  await lotdSettle(tester);
  return f;
}

Future<void> _fill(WidgetTester tester, _Flow f, {String postal = '75011'}) async {
  await tester.tap(find.byKey(const Key('need649_animal_chien')));
  f.c.setDates(_d1, _d2);
  await tester.enterText(find.byKey(const Key('need649_postal')), postal);
  await lotdSettle(tester);
}

Future<void> _primary(WidgetTester tester) async {
  await tester.ensureVisible(find.byKey(const Key('need649_primary')));
  await tester.tap(find.byKey(const Key('need649_primary')));
  await lotdSettle(tester);
}

Future<void> _name(WidgetTester tester, String v) async {
  await tester.enterText(find.byKey(const Key('need650_first_name')), v);
  await tester.pump();
}

Future<void> _mail(WidgetTester tester) async {
  await tester.enterText(find.byKey(const Key('ef_email_field')), _email);
  await tester.pump();
  await _primary(tester);
}

Future<void> _code(WidgetTester tester) async {
  await tester.enterText(
      find.descendant(of: find.byType(Pinput), matching: find.byType(EditableText)),
      '123456');
  await lotdSettle(tester, frames: 8);
}

Future<void> _tapKey(WidgetTester tester, String key) async {
  await tester.ensureVisible(find.byKey(Key(key)));
  await tester.tap(find.byKey(Key(key)));
  await lotdSettle(tester, frames: 6);
}

Future<void> _finish(WidgetTester tester, [QuickRequest649Controller? c]) async {
  c?.emailFirst.dispose();
  await tester.pump(const Duration(seconds: 6));
  await tester.pump(const Duration(seconds: 1));
}

/// Jusqu'à l'écran « C'est bien là ? » : téléphone France + 75201 (Dallas).
Future<_Flow> _untilPlace(WidgetTester tester, _Server server,
    {Locale locale = const Locale('fr', 'FR'),
    Brightness brightness = Brightness.light,
    double width = 393,
    double height = 852}) async {
  server.site = [
    _Server.elsewhere('Dallas', 'US', '75201'),
    _Server.ok(city: 'Dallas', country: 'US'),
  ];
  final f = await _openForm(tester,
      locale: locale, brightness: brightness, width: width, height: height);
  await _fill(tester, f, postal: '75201');
  await _primary(tester);
  await _name(tester, 'léa');
  await _mail(tester);
  await _code(tester);
  return f;
}

PostModel _post({DateTime? start, DateTime? end, double? lat, double? lng, DateTime? created}) =>
    PostModel.fromJson(<String, dynamic>{
      '_id': 'p${(created ?? DateTime(2026)).millisecondsSinceEpoch}',
      'postType': 'request',
      'body': '',
      if (start != null) 'startDate': start.toIso8601String(),
      if (end != null) 'endDate': end.toIso8601String(),
      'serviceTypes': ['pet_sitting'],
      if (lat != null) 'location': {'city': 'Dallas', 'lat': lat, 'lng': lng},
      'createdAt': (created ?? DateTime(2026)).toIso8601String(),
      'updatedAt': (created ?? DateTime(2026)).toIso8601String(),
      'owner': {'_id': 'o1', 'name': 'Léa'},
    });

void main() {
  late _Server server;

  setUp(() async {
    await lotdSetUp(role: 'owner');
    await GetStorage().erase();
    server = _Server();
    lotdResponder = server.call;
    PushNotificationService.deferEntryAsk649 = false;
  });

  tearDown(() async {
    PushNotificationService.deferEntryAsk649 = false;
    MetaEvents636.statusReaderForTests = null;
    MetaEvents636.isIOSForTests = null;
    MetaEvents636.instance.dropPending650();
    await Get.deleteAll(force: true);
    Get.reset();
  });

  group('textes', () {
    test('9 langues : mêmes clés, aucune vide, variables intactes', () {
      final ref = need650I18n['en']!.keys.toSet();
      expect(ref.length, greaterThanOrEqualTo(39));
      for (final l in _langs) {
        final m = need650I18n[l];
        expect(m, isNotNull, reason: l);
        expect(m!.keys.toSet(), ref, reason: l);
        for (final e in m.entries) {
          expect(e.value.trim(), isNotEmpty, reason: '$l ${e.key}');
          for (final v in ['{city}', '{country}']) {
            expect(e.value.contains(v), need650I18n['en']![e.key]!.contains(v),
                reason: '$l ${e.key} $v');
          }
        }
      }
    });

    test('les 14 pays du serveur ont un nom dans les 9 langues', () {
      for (final l in _langs) {
        for (final c in kPlaceCountries650) {
          expect(need650I18n[l]!['need650_country_$c'], isNotNull, reason: '$l $c');
        }
      }
      expect(need650I18n['fr']!['need650_country_US'], 'États-Unis');
      expect(need650I18n['en']!['need650_country_FR'], 'France');
      expect(need650I18n['de']!['need650_country_GB'], 'Vereinigtes Königreich');
    });

    test('hors de France, aucun texte n\'est resté en français', () {
      final fr = need650I18n['fr']!;
      // Prénoms d'exemple et noms de pays identiques d'une langue à l'autre : normal.
      bool skip(String k) => k.startsWith('need650_country_') || k == 'need650_first_name_hint';
      for (final l in _langs.where((l) => l != 'fr')) {
        for (final e in need650I18n[l]!.entries) {
          if (skip(e.key)) continue;
          expect(e.value == fr[e.key], isFalse, reason: '$l ${e.key} = français');
        }
      }
    });
  });

  group('règles pures', () {
    test('prénom : première lettre en majuscule, 2 à 40 caractères', () {
      expect(cleanFirstName650('  léa '), 'Léa');
      expect(cleanFirstName650('marie-claire'), 'Marie-claire');
      expect(cleanFirstName650('jean   paul'), 'Jean paul');
      expect(cleanFirstName650('émile'), 'Émile');
      expect(cleanFirstName650('민지'), '민지');
      expect(firstNameValid650('Léa'), isTrue);
      expect(firstNameValid650("d'Artagnan"), isTrue);
      expect(firstNameValid650('민지'), isTrue);
      expect(firstNameValid650('さくら'), isTrue);
      expect(firstNameValid650('L'), isFalse);
      expect(firstNameValid650(''), isFalse);
      expect(firstNameValid650('   '), isFalse);
      expect(firstNameValid650('Léa2'), isFalse);
      expect(firstNameValid650('lea@mail.fr'), isFalse);
      expect(firstNameValid650('a' * 41), isFalse);
      expect(firstNameValid650('a' * 40), isTrue);
    });

    test('prénom tiré du nom Google / Apple', () {
      expect(firstNameFromFull650('Léa Martin'), 'Léa');
      expect(firstNameFromFull650('  john   smith '), 'John');
      expect(firstNameFromFull650('lea.martin@gmail.com'), '');
      expect(firstNameFromFull650(''), '');
      expect(firstNameFromFull650('J'), '');
    });

    test('corps envoyé : firstName nettoyé + canConfirmPlace', () {
      final b = body649(
        email: _email, emailProof: 'p', service: 'garde', animal: 'chien',
        start: _d1, end: _d2, postal: '75011', country: 'FR', lang: 'fr',
        firstName: ' léa ',
      );
      expect(b['firstName'], 'Léa');
      expect(b['canConfirmPlace'], true);
      expect(b['page'], 'app');
      final sans = body649(
        email: _email, emailProof: 'p', service: 'garde', animal: 'chien',
        start: _d1, end: _d2, postal: '75011', country: 'FR', lang: 'fr',
      );
      expect(sans.containsKey('firstName'), isFalse);
    });

    test('proposition du serveur : lue, ou refusée si incomplète', () {
      final s = PlaceSuggestion650.parse({
        'suggestion': {'city': 'Dallas', 'country': 'us', 'postalCode': '75201'}
      });
      expect(s?.city, 'Dallas');
      expect(s?.country, 'US');
      expect(s?.postalCode, '75201');
      expect(PlaceSuggestion650.parse({'suggestion': {'city': '', 'country': 'US'}}), isNull);
      expect(PlaceSuggestion650.parse({'suggestion': {'city': 'X', 'country': 'USA'}}), isNull);
      expect(PlaceSuggestion650.parse({}), isNull);
      expect(PlaceSuggestion650.parse(null), isNull);
    });

    // 657 (raccord 4) — ajusté : `moneyEmoji650` (billets émoji) remplacé par
    // `moneyKind650` (même répartition des pays, sans émoji ; Corée à part).
    test('monnaie selon le pays du téléphone', () {
      expect(moneyKind650('US'), 'dollar');
      expect(moneyKind650('CA'), 'dollar');
      expect(moneyKind650('FR'), 'euro');
      expect(moneyKind650('DE'), 'euro');
      expect(moneyKind650('GB'), 'pound');
      expect(moneyKind650('JP'), 'yen');
      expect(moneyKind650('KR'), 'won');
      expect(moneyKind650('PL'), 'other');
      expect(moneyKind650('CH'), 'other');
      expect(moneySymbol650('KR'), '₩');
      expect(moneySymbol650('CH'), '€');
    });

    test('clavier à lettres pour les pays à codes postaux à lettres', () {
      for (final c in ['GB', 'CA', 'NL', 'IE']) {
        expect(postalNeedsLetters650(c), isTrue, reason: c);
      }
      for (final c in ['FR', 'US', 'DE', 'ES', 'IT', 'PT', 'PL', 'KR', 'JP', 'BE', 'CH']) {
        expect(postalNeedsLetters650(c), isFalse, reason: c);
      }
    });

    test('dates : un appui = un jour ; 2e appui plus tard = la fin', () {
      final a = DateTime(2027, 3, 10);
      final b = DateTime(2027, 3, 14);
      var r = tapDay650(tapped: a, single: false);
      expect(r, (start: a, end: a));
      r = tapDay650(tapped: b, single: false, start: a, end: a);
      expect(r, (start: a, end: b));
      // 3e appui : on repart d'un jour seul.
      r = tapDay650(tapped: DateTime(2027, 3, 20), single: false, start: a, end: b);
      expect(r.start, r.end);
      // Appui AVANT le début : nouveau jour seul.
      r = tapDay650(tapped: DateTime(2027, 3, 5), single: false, start: a, end: a);
      expect(r, (start: DateTime(2027, 3, 5), end: DateTime(2027, 3, 5)));
      // Service d'un jour : toujours un seul jour.
      r = tapDay650(tapped: b, single: true, start: a, end: a);
      expect(r, (start: b, end: b));
    });

    test('brouillon : 7 jours, dates passées non reprises', () {
      final now = DateTime(2027, 1, 10, 12);
      final ts = now.millisecondsSinceEpoch;
      final d = readDraft650({
        'ts': ts, 'service': 'visites', 'animal': 'chat',
        'start': '2027-01-20', 'end': '2027-01-22', 'postal': '75011',
      }, now)!;
      expect(d['service'], 'visites');
      expect(d['animal'], 'chat');
      expect(d['start'], DateTime(2027, 1, 20));
      expect(d['postal'], '75011');
      final old = readDraft650({
        'ts': ts, 'service': 'garde', 'animal': 'chien',
        'start': '2027-01-02', 'end': '2027-01-03', 'postal': '75011',
      }, now)!;
      expect(old.containsKey('start'), isFalse);
      expect(readDraft650({'ts': ts - 8 * 86400000, 'animal': 'chien'}, now), isNull);
      expect(readDraft650({'ts': ts, 'service': 'garde'}, now), isNull);
      expect(readDraft650('x', now), isNull);
      expect(readDraft650({'animal': 'chien'}, now), isNull);
    });

    test('réinstallation iPhone : jeton effacé seulement sans AUCUNE trace de l\'app', () {
      bool f({bool ios = true, bool seen = false, bool role = false, bool profile = false,
              bool hint = false, bool legacy = false}) =>
          SecureTokenStore.shouldDropKeychain650(
              isIOS: ios, installSeen: seen, hasRole: role, hasProfile: profile,
              hasLoginHint: hint, hasLegacyToken: legacy);
      expect(f(), isTrue); // installation neuve
      expect(f(ios: false), isFalse); // Android : rien à faire
      expect(f(seen: true), isFalse); // déjà contrôlé
      expect(f(role: true), isFalse); // mise à jour d'une personne connectée
      expect(f(profile: true), isFalse);
      expect(f(hint: true), isFalse);
      expect(f(legacy: true), isFalse);
    });

    test('date seule (minuit UTC) : jour du calendrier gardé à l\'ouest de Greenwich', () {
      final p = _post(start: DateTime.utc(2027, 12, 5), end: DateTime.utc(2027, 12, 7));
      expect(PostDateLabel.utcDayOnly650(p, offset: const Duration(hours: -8)), isTrue);
      expect(PostDateLabel.utcDayOnly650(p, offset: const Duration(hours: 1)), isFalse);
      final timed = _post(start: DateTime.utc(2027, 12, 5, 0), end: DateTime.utc(2027, 12, 5, 1));
      expect(PostDateLabel.utcDayOnly650(timed, offset: const Duration(hours: -6)), isFalse);
      expect(PostDateLabel.utcDayOnly650(_post(), offset: const Duration(hours: -6)), isFalse);
    });

    test('ancre de repli : position de la demande la plus récente', () {
      expect(HomeController.anchorFromPosts650(<PostModel>[]), isNull);
      final a = HomeController.anchorFromPosts650([
        _post(lat: 48.85, lng: 2.35, created: DateTime(2026, 11, 1)),
        _post(lat: 32.78, lng: -96.8, created: DateTime(2026, 11, 30)),
        _post(created: DateTime(2026, 12, 1)),
        _post(lat: 0, lng: 0, created: DateTime(2026, 12, 2)),
      ]);
      expect(a, (lat: 32.78, lng: -96.8));
    });
  });

  group('prénom', () {
    testWidgets('le champ est AU-DESSUS de l\'e-mail, sur l\'étape « Où t\'envoyer les réponses ? »',
        (tester) async {
      final f = await _openForm(tester);
      await _fill(tester, f);
      await _primary(tester);
      expect(find.text("Où t'envoyer les réponses ?"), findsOneWidget);
      expect(find.text('Ton prénom'), findsOneWidget);
      final yName = tester.getTopLeft(find.byKey(const Key('need650_first_name'))).dy;
      final yMail = tester.getTopLeft(find.byKey(const Key('ef_email_field'))).dy;
      expect(yName, lessThan(yMail));
      await _finish(tester, f.c);
    });

    testWidgets('sans prénom : message, AUCUN code envoyé', (tester) async {
      final f = await _openForm(tester);
      await _fill(tester, f);
      await _primary(tester);
      await _mail(tester);
      expect(find.text('Indique ton prénom (2 lettres au moins).'), findsOneWidget);
      expect(_calls('/auth/email-first/send'), isEmpty);
      await _name(tester, 'L');
      await _primary(tester);
      expect(_calls('/auth/email-first/send'), isEmpty);
      await _name(tester, 'Léa9');
      await _primary(tester);
      expect(_calls('/auth/email-first/send'), isEmpty);
      // Dès qu'on retape, le message rouge disparaît.
      await _name(tester, 'Lé');
      await lotdSettle(tester);
      expect(find.text('Indique ton prénom (2 lettres au moins).'), findsNothing);
      await _finish(tester, f.c);
    });

    testWidgets('prénom tapé en minuscules : envoyé « Léa » dans firstName, avec canConfirmPlace',
        (tester) async {
      final f = await _openForm(tester);
      await _fill(tester, f);
      await _primary(tester);
      await _name(tester, 'léa');
      await _mail(tester);
      expect(_calls('/auth/email-first/send').length, 1);
      await _code(tester);
      final site = _calls('/ad-leads/site').single;
      expect(site.body?['firstName'], 'Léa');
      expect(site.body?['canConfirmPlace'], true);
      expect(site.body?['emailProof'], 'proof-code');
      expect(f.done?.postId, 'p650');
      // Le prénom gardé pour un retour dans l'app est oublié après la publication.
      expect(GetStorage().read(QuickRequest649Controller.firstNameStorageKey), isNull);
      await _finish(tester, f.c);
    });

    testWidgets('code tapé après un retour dans l\'app SANS prénom : rien ne part, on le demande',
        (tester) async {
      final f = await _openForm(tester);
      await _fill(tester, f);
      await _primary(tester);
      await _name(tester, 'léa');
      await _mail(tester);
      // Le téléphone a fermé l'app : le prénom en mémoire a disparu.
      f.c.firstNameController.clear();
      await _code(tester);
      expect(_calls('/ad-leads/site'), isEmpty);
      expect(f.c.phase.value, QuickPhase649.account);
      expect(find.text('Il nous manque juste ton prénom.'), findsOneWidget);
      await _name(tester, 'léa');
      await _primary(tester);
      expect(_calls('/ad-leads/site').single.body?['firstName'], 'Léa');
      expect(_calls('/auth/email-first/send').length, 1); // pas de 2e code
      await _finish(tester, f.c);
    });
  });

  group('code postal trouvé dans un autre pays', () {
    testWidgets('409 → « C\'est bien là ? » avec la ville et le pays en toutes lettres',
        (tester) async {
      final f = await _untilPlace(tester, server);
      expect(f.done, isNull);
      expect(f.c.phase.value, QuickPhase649.confirmPlace);
      expect(find.text("C'est bien là ?"), findsOneWidget);
      expect(find.text('On trouve ce code postal à Dallas (États-Unis).'), findsOneWidget);
      expect(find.text('75201'), findsOneWidget);
      expect(find.text("Oui, c'est là"), findsOneWidget);
      expect(find.text('Corriger le code postal'), findsOneWidget);
      // Rien à retaper sur cet écran.
      expect(find.byType(TextField), findsNothing);
      final first = _calls('/ad-leads/site').single;
      expect(first.body?['country'], 'FR');
      expect(first.body?['canConfirmPlace'], true);
      await _finish(tester, f.c);
    });

    testWidgets('« Oui, c\'est là » : même demande, pays proposé, même preuve, pas de nouveau code',
        (tester) async {
      final f = await _untilPlace(tester, server);
      await _tapKey(tester, 'need650_place_yes');
      final calls = _calls('/ad-leads/site');
      expect(calls.length, 2);
      expect(calls[1].body?['country'], 'US');
      expect(calls[1].body?['postalCode'], '75201');
      expect(calls[1].body?['emailProof'], calls[0].body?['emailProof']);
      expect(calls[1].body?['firstName'], 'Léa');
      expect(calls[1].body?['startDate'], calls[0].body?['startDate']);
      expect(_calls('/auth/email-first/send').length, 1);
      expect(_calls('/auth/email-first/check').length, 1);
      expect(f.done?.postId, 'p650');
      expect(f.done?.city, 'Dallas');
      expect(f.done?.country, 'US');
      expect(f.done?.phoneCountry, 'FR');
      await _finish(tester, f.c);
    });

    testWidgets('« Corriger le code postal » : retour au champ, rien de plus n\'est parti',
        (tester) async {
      final f = await _untilPlace(tester, server);
      await _tapKey(tester, 'need650_place_fix');
      expect(f.c.phase.value, QuickPhase649.form);
      expect(find.byKey(const Key('need649_postal')), findsOneWidget);
      expect(f.c.postalController.text, '75201');
      expect(_calls('/ad-leads/site').length, 1);
      // Pas de message rouge : ce n'est pas une erreur.
      expect(find.text('On ne trouve pas ce code postal. Vérifie-le.'), findsNothing);
      // Corrigé puis republié : le pays du téléphone repart, sans nouveau code.
      server.site = [_Server.ok(city: 'Paris', country: 'FR')];
      await tester.enterText(find.byKey(const Key('need649_postal')), '75011');
      await lotdSettle(tester);
      await _primary(tester);
      await _primary(tester);
      final last = _calls('/ad-leads/site').last;
      expect(last.body?['country'], 'FR');
      expect(last.body?['postalCode'], '75011');
      expect(_calls('/auth/email-first/send').length, 1);
      expect(f.done?.city, 'Paris');
      await _finish(tester, f.c);
    });

    testWidgets('flèche retour sur « C\'est bien là ? » = corriger (jamais de cul-de-sac)',
        (tester) async {
      final f = await _untilPlace(tester, server);
      await _tapKey(tester, 'need649_back');
      expect(f.c.phase.value, QuickPhase649.form);
      await _finish(tester, f.c);
    });

    testWidgets('pays confirmé oublié dès que le code postal change', (tester) async {
      final f = await _untilPlace(tester, server);
      await _tapKey(tester, 'need650_place_yes');
      expect(f.c.sendCountry, 'US');
      f.c.postalController.text = '75011';
      expect(f.c.sendCountry, 'FR');
      await _finish(tester, f.c);
    });

    testWidgets('409 sans proposition lisible : même issue que « code introuvable »',
        (tester) async {
      server.site = [
        {'__status': 409, 'code': 'POSTAL_ELSEWHERE', 'error': 'POSTAL_ELSEWHERE'}
      ];
      final f = await _openForm(tester);
      await _fill(tester, f, postal: '75201');
      await _primary(tester);
      await _name(tester, 'léa');
      await _mail(tester);
      await _code(tester);
      expect(f.c.phase.value, QuickPhase649.form);
      expect(find.text('Rien trouvé pour « 75201 » (France)'), findsOneWidget);
      await _finish(tester, f.c);
    });

    testWidgets('app en anglais : pays en anglais', (tester) async {
      final f = await _untilPlace(tester, server, locale: const Locale('en', 'US'));
      expect(find.text('We found this ZIP / postal code in Dallas (United States).'),
          findsOneWidget);
      await _finish(tester, f.c);
    });
  });

  group('code postal : coche et clavier', () {
    testWidgets('400 « introuvable » : message rouge SANS coche verte ; la coche revient en retapant',
        (tester) async {
      server.site = [
        {'__status': 400, 'code': 'PLACE_REQUIRED', 'error': 'PLACE_REQUIRED'}
      ];
      final f = await _openForm(tester);
      await _fill(tester, f, postal: '75999');
      // 653 — la coche verte n'existe plus sur la seule FORME du code : il
      // faut un lieu retenu (ville + pays vus à l'écran).
      expect(find.byIcon(Icons.check_circle_rounded), findsNothing);
      await _primary(tester);
      await _name(tester, 'léa');
      await _mail(tester);
      await _code(tester);
      expect(find.text('Rien trouvé pour « 75999 » (France)'), findsOneWidget);
      expect(find.byIcon(Icons.check_circle_rounded), findsNothing);
      await tester.enterText(find.byKey(const Key('need649_postal')), '75011');
      await lotdSettle(tester);
      expect(find.byKey(const Key('need652_postal_unknown_msg')), findsNothing);
      await _finish(tester, f.c);
    });

    testWidgets('champ manquant : pas de coche à côté de « Indique ton code postal »',
        (tester) async {
      final f = await _openForm(tester);
      await _fill(tester, f, postal: '00000');
      await _primary(tester);
      expect(find.text('Ton code postal ou ta ville, pour trouver les gardiens près de chez toi'), findsOneWidget);
      expect(find.byIcon(Icons.check_circle_rounded), findsNothing);
      await _finish(tester, f.c);
    });

    testWidgets('téléphone France : clavier numérique + lien « contient des lettres » → clavier texte',
        (tester) async {
      final f = await _openForm(tester, country: 'FR');
      TextField field() => tester.widget<TextField>(find.byKey(const Key('need649_postal')));
      expect(field().keyboardType, TextInputType.number);
      expect(find.text('Taper ma ville plutôt'), findsOneWidget);
      await _tapKey(tester, 'need650_postal_letters');
      expect(field().keyboardType, TextInputType.text);
      expect(find.text('Taper mon code postal plutôt'), findsOneWidget);
      await tester.enterText(find.byKey(const Key('need649_postal')), 'SW1A 1AA');
      await lotdSettle(tester);
      expect(postalPlausible649(f.c.postalController.text), isTrue);
      await _finish(tester, f.c);
    });

    testWidgets('téléphone Royaume-Uni, Canada, Pays-Bas, Irlande : clavier texte d\'office',
        (tester) async {
      for (final c in ['GB', 'CA', 'NL', 'IE']) {
        final f = await _openForm(tester, country: c, locale: const Locale('en', 'US'));
        final field = tester.widget<TextField>(find.byKey(const Key('need649_postal')));
        expect(field.keyboardType, TextInputType.text, reason: c);
        expect(find.byKey(const Key('need650_postal_letters')), findsNothing, reason: c);
        f.c.emailFirst.dispose();
      }
      await _finish(tester);
    });

    testWidgets('téléphone États-Unis, Allemagne, Japon : clavier numérique', (tester) async {
      for (final c in ['US', 'DE', 'JP']) {
        final f = await _openForm(tester, country: c, locale: const Locale('en', 'US'));
        final field = tester.widget<TextField>(find.byKey(const Key('need649_postal')));
        expect(field.keyboardType, TextInputType.number, reason: c);
        f.c.emailFirst.dispose();
      }
      await _finish(tester);
    });
  });

  group('Google / Apple', () {
    Future<({String idToken, String name})?> google(String p) async =>
        (idToken: 'firebase-token', name: 'Léa Martin');

    testWidgets('compte neuf : preuve par Google, demande publiée TOUTE SEULE, sans code',
        (tester) async {
      final f = await _openForm(tester, prover: google);
      await _fill(tester, f);
      await _primary(tester);
      await _tapKey(tester, 'need649_google');
      final social = _calls('/auth/email-first/social').single;
      expect(social.body?['idToken'], 'firebase-token');
      expect(_calls('/auth/email-first/send'), isEmpty);
      expect(_calls('/auth/google'), isEmpty); // aucune connexion classique
      final site = _calls('/ad-leads/site').single;
      expect(site.body?['email'], _email);
      expect(site.body?['emailProof'], 'proof-social');
      expect(site.body?['firstName'], 'Léa');
      expect(site.body?['canConfirmPlace'], true);
      expect(site.body?['postalCode'], '75011');
      expect(f.done?.postId, 'p650');
      expect(f.legacy, 0);
      // Compte Google : pas de carte « Crée ton mot de passe ».
      expect(GetStorage().read(PasswordTodo650.storageKey), isNull);
      await _finish(tester, f.c);
    });

    testWidgets('le prénom déjà tapé garde la main sur celui de Google', (tester) async {
      final f = await _openForm(tester, prover: google);
      await _fill(tester, f);
      await _primary(tester);
      await _name(tester, 'lili');
      await _tapKey(tester, 'need649_google');
      expect(_calls('/ad-leads/site').single.body?['firstName'], 'Lili');
      await _finish(tester, f.c);
    });

    testWidgets('Apple sans nom : rien ne part, on demande le prénom, puis « Publier » suffit',
        (tester) async {
      server.socialName = '';
      final f = await _openForm(tester,
          prover: (p) async => (idToken: 'firebase-apple', name: ''));
      await _fill(tester, f);
      await _primary(tester);
      // (le bouton Apple n'existe que sur iPhone : appel direct, sans attendre
      // hors de l'horloge du test)
      // ignore: unawaited_futures
      f.c.continueWithSocial('apple');
      await lotdSettle(tester, frames: 6);
      expect(_calls('/ad-leads/site'), isEmpty);
      expect(find.text('Il nous manque juste ton prénom.'), findsOneWidget);
      expect(f.c.emailFirst.hasProofFor(_email), isTrue);
      await _name(tester, 'léa');
      await _primary(tester);
      final site = _calls('/ad-leads/site').single;
      expect(site.body?['emailProof'], 'proof-social');
      expect(site.body?['firstName'], 'Léa');
      expect(_calls('/auth/email-first/send'), isEmpty);
      expect(f.done?.postId, 'p650');
      await _finish(tester, f.c);
    });

    testWidgets('Google + code postal d\'un autre pays : la confirmation marche aussi',
        (tester) async {
      server.site = [
        _Server.elsewhere('Dallas', 'US', '75201'),
        _Server.ok(city: 'Dallas', country: 'US'),
      ];
      final f = await _openForm(tester, prover: google);
      await _fill(tester, f, postal: '75201');
      await _primary(tester);
      await _tapKey(tester, 'need649_google');
      expect(find.text("C'est bien là ?"), findsOneWidget);
      await _tapKey(tester, 'need650_place_yes');
      expect(_calls('/ad-leads/site').last.body?['country'], 'US');
      expect(_calls('/auth/email-first/social').length, 1);
      expect(f.done?.city, 'Dallas');
      await _finish(tester, f.c);
    });

    testWidgets('feuille Google fermée par la personne : rien ne se passe, aucun message',
        (tester) async {
      final f = await _openForm(tester, prover: (p) async => null);
      await _fill(tester, f);
      await _primary(tester);
      await _tapKey(tester, 'need649_google');
      expect(_calls('/auth/email-first/social'), isEmpty);
      expect(_calls('/ad-leads/site'), isEmpty);
      expect(f.c.publishError.value, isEmpty);
      expect(f.c.socialBusy.value, isEmpty);
      await _finish(tester, f.c);
    });

    testWidgets('serveur pas encore à jour (404) : chemin du build 649, brouillon gardé',
        (tester) async {
      server.socialStatus = 404;
      final f = await _openForm(tester, prover: google);
      await _fill(tester, f);
      await _primary(tester);
      await _tapKey(tester, 'need649_google');
      expect(f.legacy, 1);
      expect(_calls('/ad-leads/site'), isEmpty);
      await _finish(tester, f.c);
    });

    testWidgets('compte sans e-mail, panne, trop d\'essais : message clair, e-mail toujours possible',
        (tester) async {
      final f = await _openForm(tester, prover: google);
      await _fill(tester, f);
      await _primary(tester);
      server.socialStatus = 400;
      server.socialCode = 'EMAIL_MISSING';
      await _tapKey(tester, 'need649_google');
      expect(find.text("Ce compte ne nous donne pas d'e-mail. Utilise ton e-mail ci-dessus."),
          findsOneWidget);
      server.socialStatus = 401;
      server.socialCode = 'ID_TOKEN_INVALID';
      await _tapKey(tester, 'need649_google');
      expect(find.text("La connexion n'a pas abouti. Réessaie, ou utilise ton e-mail."),
          findsOneWidget);
      expect(f.legacy, 0);
      expect(find.byKey(const Key('ef_email_field')), findsOneWidget);
      // Le chemin e-mail reste ouvert.
      await _name(tester, 'léa');
      await _mail(tester);
      await _code(tester);
      expect(f.done?.postId, 'p650');
      await _finish(tester, f.c);
    });

    testWidgets('fournisseur en panne (exception) : message, pas de plantage', (tester) async {
      final f = await _openForm(tester, prover: (p) async => throw StateError('boom'));
      await _fill(tester, f);
      await _primary(tester);
      await _tapKey(tester, 'need649_google');
      expect(f.c.publishError.value, isNotEmpty);
      expect(tester.takeException(), isNull);
      await _finish(tester, f.c);
    });
  });

  group('dates : un seul jour en un appui, pour les 4 services', () {
    final today = DateTime.now();
    final target = DateTime(today.year, today.month, today.day).add(const Duration(days: 40));
    final later = target.add(const Duration(days: 3));

    Future<void> openOn(WidgetTester tester, DateTime day) async {
      // 663 (NEO, G5) — promenade : la même feuille s'ouvre par « Choisir une date » du bloc « Jour » (les trois
      // blocs du formulaire connecté) ; les gardes gardent la tuile des jours.
      final tile = find.byKey(const Key('need649_dates'));
      final opener = tile.evaluate().isNotEmpty ? tile : find.byKey(const Key('dem661_day_start'));
      await tester.ensureVisible(opener);
      await tester.tap(opener);
      await lotdSettle(tester, frames: 8);
      expect(find.byKey(const Key('need650_dates_sheet')), findsOneWidget);
      for (var i = 0; i < 3; i++) {
        if (find.byKey(Key('need650_day_${day.year}_${day.month}_${day.day}')).evaluate().isNotEmpty) break;
        await tester.tap(find.byKey(const Key('need650_dates_next')));
        await lotdSettle(tester);
      }
    }

    Future<void> tapDay(WidgetTester tester, DateTime d) async {
      final k = find.byKey(Key('need650_day_${d.year}_${d.month}_${d.day}'));
      if (k.evaluate().isEmpty) {
        await tester.tap(find.byKey(const Key('need650_dates_next')));
        await lotdSettle(tester);
      }
      await tester.ensureVisible(k);
      await tester.tap(k);
      await lotdSettle(tester);
    }

    for (final svc in kServices649) {
      testWidgets('$svc : un appui sur le jour puis « OK » = ce jour seul', (tester) async {
        final f = await _openForm(tester, service: svc);
        await openOn(tester, target);
        // « OK » n'est pas disponible avant d'avoir choisi.
        await tester.tap(find.byKey(const Key('need650_dates_ok')), warnIfMissed: false);
        await lotdSettle(tester);
        expect(f.c.start.value, isNull);
        await tapDay(tester, target);
        await _tapKey(tester, 'need650_dates_ok');
        expect(f.c.start.value, target, reason: svc);
        expect(f.c.end.value, target, reason: svc);
        expect(tester.takeException(), isNull);
        await _finish(tester, f.c);
      });
    }

    for (final svc in ['garde', 'visites']) {
      testWidgets('$svc : deux appuis = une période', (tester) async {
        final f = await _openForm(tester, service: svc);
        await openOn(tester, target);
        await tapDay(tester, target);
        await tapDay(tester, later);
        await _tapKey(tester, 'need650_dates_ok');
        expect(f.c.start.value, target);
        expect(f.c.end.value, later);
        await _finish(tester, f.c);
      });
    }

    for (final svc in ['promenade', 'journee']) {
      testWidgets('$svc : un 2e appui remplace le jour (jamais de période)', (tester) async {
        final f = await _openForm(tester, service: svc);
        await openOn(tester, target);
        await tapDay(tester, target);
        await tapDay(tester, later);
        await _tapKey(tester, 'need650_dates_ok');
        expect(f.c.start.value, later);
        expect(f.c.end.value, later);
        await _finish(tester, f.c);
      });
    }

    testWidgets('période choisie puis passage à « Promenade » : ramenée à un jour', (tester) async {
      final f = await _openForm(tester, service: 'garde');
      f.c.setDates(_d1, _d2);
      f.c.selectService('promenade');
      expect(f.c.end.value, f.c.start.value);
      await _finish(tester, f.c);
    });

    testWidgets('feuille des dates : 9 langues, 320 px, sombre, sans débordement', (tester) async {
      for (final l in _langs) {
        final f = await _openForm(tester,
            locale: Locale(l), width: 320, height: 568, brightness: Brightness.dark);
        await tester.tap(find.byKey(const Key('need649_dates')));
        await lotdSettle(tester, frames: 8);
        expect(find.byKey(const Key('need650_dates_sheet')), findsOneWidget, reason: l);
        expect(tester.takeException(), isNull, reason: 'dates $l');
        f.c.emailFirst.dispose();
      }
      await _finish(tester);
    });
  });

  group('brouillon local (app tuée au milieu du parcours)', () {
    testWidgets('les 4 réponses reviennent à la réouverture', (tester) async {
      final f = await _openForm(tester, service: 'visites');
      await _fill(tester, f);
      f.c.emailFirst.dispose();
      // Nouvelle ouverture, sans service imposé (carte « Reprendre »).
      lotdPhone(tester);
      final c2 = QuickRequest649Controller();
      c2.countryForTests = 'FR';
      await tester.pumpWidget(lotdApp(QuickRequest649Screen(key: UniqueKey(), controller: c2)));
      await lotdSettle(tester);
      expect(c2.service.value, 'visites');
      expect(c2.animal.value, 'chien');
      expect(c2.start.value, _d1);
      expect(c2.end.value, _d2);
      expect(c2.postalController.text, '75011');
      expect(c2.firstMissing, isNull);
      await _finish(tester, c2);
    });

    testWidgets('une tuile de service touchée prime sur le service du brouillon', (tester) async {
      final f = await _openForm(tester, service: 'visites');
      await _fill(tester, f);
      f.c.emailFirst.dispose();
      final g = await _openForm(tester, service: 'garde');
      expect(g.c.service.value, 'garde');
      expect(g.c.animal.value, 'chien');
      await _finish(tester, g.c);
    });

    testWidgets('brouillon oublié après la publication', (tester) async {
      final f = await _openForm(tester);
      await _fill(tester, f);
      expect(QuickRequest649Controller.storedDraft650(), isNotNull);
      await _primary(tester);
      await _name(tester, 'léa');
      await _mail(tester);
      await _code(tester);
      expect(f.done, isNotNull);
      expect(QuickRequest649Controller.storedDraft650(), isNull);
      await _finish(tester, f.c);
    });

    testWidgets('premier écran : carte « Reprendre ma demande » seulement s\'il y a un brouillon',
        (tester) async {
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(Need649Screen(key: UniqueKey())));
      await lotdSettle(tester);
      expect(find.byKey(const Key('need650_resume')), findsNothing);
      await GetStorage().write(QuickRequest649Controller.draftStorageKey, {
        'ts': DateTime.now().millisecondsSinceEpoch,
        'service': 'garde', 'animal': 'chat', 'postal': '75011',
      });
      await tester.pumpWidget(lotdApp(Need649Screen(key: UniqueKey())));
      await lotdSettle(tester);
      expect(find.byKey(const Key('need650_resume')), findsOneWidget);
      expect(find.text('Reprendre ma demande'), findsOneWidget);
      expect(find.textContaining('75011'), findsOneWidget);
      await _finish(tester);
    });

    testWidgets('code envoyé puis app fermée : retour direct sur l\'écran du code', (tester) async {
      final f = await _openForm(tester);
      await _fill(tester, f);
      await _primary(tester);
      await _name(tester, 'léa');
      await _mail(tester);
      expect(QuickRequest649Controller.hasPendingCode650(), isTrue);
      f.c.emailFirst.dispose();
      lotdPhone(tester);
      final c2 = QuickRequest649Controller();
      c2.countryForTests = 'FR';
      Published649? done;
      c2.onPublished = (d) => done = d;
      c2.sessionApplier = (r) async => true;
      await tester.pumpWidget(lotdApp(QuickRequest649Screen(key: UniqueKey(), controller: c2)));
      await lotdSettle(tester);
      expect(c2.phase.value, QuickPhase649.account);
      expect(find.byType(Pinput), findsOneWidget);
      // Le prénom tapé avant est revenu : le code suffit pour publier.
      expect(c2.firstNameController.text, 'Léa');
      await _code(tester);
      expect(done?.postId, 'p650');
      await _finish(tester, c2);
    });
  });

  group('« Demande publiée » : où la demande est placée', () {
    Published649 done({String city = '', String country = '', String phone = ''}) => Published649(
        postId: 'p', notified: 3, service: 'garde', accountCreated: true,
        city: city, country: country, phoneCountry: phone);

    testWidgets('même pays que le téléphone : la ville seule', (tester) async {
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(Published649Screen(
        done: done(city: 'Paris', country: 'FR', phone: 'FR'),
        statusReader: () async => AuthorizationStatus.notDetermined,
      )));
      await lotdSettle(tester);
      expect(find.text('Placée à Paris'), findsOneWidget);
      await _finish(tester);
    });

    testWidgets('autre pays : ville + pays en toutes lettres', (tester) async {
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(Published649Screen(
        done: done(city: 'Dallas', country: 'US', phone: 'FR'),
        statusReader: () async => AuthorizationStatus.notDetermined,
      )));
      await lotdSettle(tester);
      expect(find.text('Placée à Dallas (États-Unis)'), findsOneWidget);
      await _finish(tester);
    });

    testWidgets('ville inconnue (ancien serveur) : aucune ligne, aucun trou', (tester) async {
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(Published649Screen(
        done: done(),
        statusReader: () async => AuthorizationStatus.notDetermined,
      )));
      await lotdSettle(tester);
      expect(find.byKey(const Key('need650_done_place')), findsNothing);
      await _finish(tester);
    });
  });

  group('premier écran', () {
    testWidgets('billet : dollars sur un téléphone américain, euros en France', (tester) async {
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(Need649Screen(key: UniqueKey())));
      await lotdSettle(tester);
      final shown = tester.widget<Text>(find.byKey(const Key('need650_money'))).data;
      expect(shown, moneySymbol650(country649(Get.deviceLocale, 'fr')));
      expect(moneySymbol650('US') == moneySymbol650('FR'), isFalse);
      await _finish(tester);
    });
  });

  group('carte « Crée ton mot de passe »', () {
    testWidgets('compte neuf créé par e-mail + code : carte posée, retirée une fois fait',
        (tester) async {
      final f = await _openForm(tester);
      await _fill(tester, f);
      await _primary(tester);
      await _name(tester, 'léa');
      await _mail(tester);
      await _code(tester);
      expect(GetStorage().read(PasswordTodo650.storageKey), _email);
      f.c.emailFirst.dispose();

      await GetStorage().write(StorageKeys.userProfile, {'email': _email, 'name': 'Léa'});
      var opened = 0;
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(Scaffold(body: CreatePasswordCard650(onOpen: () => opened++))));
      await lotdSettle(tester);
      expect(find.text('Crée ton mot de passe'), findsOneWidget);
      await tester.tap(find.byKey(const Key('need650_pwd_card')));
      expect(opened, 1);
      PasswordTodo650.done();
      await lotdSettle(tester);
      expect(find.text('Crée ton mot de passe'), findsNothing);
      await _finish(tester);
    });

    testWidgets('jamais pour une AUTRE personne connectée sur le même téléphone', (tester) async {
      PasswordTodo650.remember(_email);
      await GetStorage().write(StorageKeys.userProfile, {'email': 'autre@example.test'});
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(const Scaffold(body: CreatePasswordCard650())));
      await lotdSettle(tester);
      expect(find.byKey(const Key('need650_pwd_card')), findsNothing);
      await _finish(tester);
    });

    testWidgets('compte déjà existant : pas de carte', (tester) async {
      server.site = [_Server.ok(created: false)];
      final f = await _openForm(tester);
      await _fill(tester, f);
      await _primary(tester);
      await _name(tester, 'léa');
      await _mail(tester);
      await _code(tester);
      expect(f.done, isNotNull);
      expect(GetStorage().read(PasswordTodo650.storageKey), isNull);
      await _finish(tester, f.c);
    });
  });

  group('événements Meta avant la réponse à la fenêtre « suivi »', () {
    test('sans réponse : gardés ; « Autoriser » : envoyés ; refus : jetés', () async {
      final m = MetaEvents636.instance;
      MetaEvents636.isIOSForTests = true;
      var status = TrackingStatus.notDetermined;
      MetaEvents636.statusReaderForTests = () async => status;
      m.dropPending650();
      await m.logRegistrationCompleted(method: 'email');
      await m.logDemandePubliee(requestId: 'p1', serviceType: 'pet_sitting', country: 'FR', notified: 3);
      expect(m.pendingCount650, 2);
      // Refus : tout est jeté, rien n'est parti.
      m.dropPending650();
      expect(m.pendingCount650, 0);
      // Plafond : 12 au plus.
      for (var i = 0; i < 20; i++) {
        await m.logRegistrationCompleted(method: 'email');
      }
      expect(m.pendingCount650, MetaEvents636.maxPending650);
      // « Autoriser » : la file se vide (l'envoi natif échoue en test, sans bruit).
      status = TrackingStatus.authorized;
      await m.flushPending650();
      expect(m.pendingCount650, 0);
      // Refusé : plus rien n'est gardé.
      status = TrackingStatus.denied;
      await m.logRegistrationCompleted(method: 'email');
      expect(m.pendingCount650, 0);
    });
  });

  group('rendu : 9 langues, 320 px, clair et sombre', () {
    for (final dark in [false, true]) {
      testWidgets('${dark ? 'sombre' : 'clair'} : compte (prénom en erreur), « C\'est bien là ? », publiée avec le lieu, reprise',
          (tester) async {
        final b = dark ? Brightness.dark : Brightness.light;
        for (final l in _langs) {
          final locale = Locale(l);
          // Étape compte, prénom manquant.
          final f = await _openForm(tester, locale: locale, brightness: b, width: 320, height: 568);
          await _fill(tester, f);
          await _primary(tester);
          await _mail(tester);
          expect(f.c.firstNameError.value, isTrue, reason: l);
          expect(tester.takeException(), isNull, reason: 'compte $l');
          expect(find.textContaining('need650_'), findsNothing, reason: 'clé brute compte $l');
          expect(find.textContaining('need649_'), findsNothing, reason: 'clé brute compte $l');
          f.c.emailFirst.dispose();
          await GetStorage().erase();

          // « C'est bien là ? »
          server = _Server();
          lotdResponder = server.call;
          final g = await _untilPlace(tester, server,
              locale: locale, brightness: b, width: 320, height: 568);
          expect(g.c.phase.value, QuickPhase649.confirmPlace, reason: l);
          expect(tester.takeException(), isNull, reason: 'lieu $l');
          expect(find.textContaining('need650_'), findsNothing, reason: 'clé brute lieu $l');
          expect(find.textContaining('{city}'), findsNothing, reason: l);
          expect(find.textContaining('{country}'), findsNothing, reason: l);
          expect(find.textContaining('Dallas'), findsWidgets, reason: l);
          g.c.emailFirst.dispose();
          await GetStorage().erase();

          // « Demande publiée » avec le lieu à l'étranger.
          lotdPhone(tester, width: 320, height: 568);
          await tester.pumpWidget(lotdApp(
            Published649Screen(
              key: UniqueKey(),
              done: const Published649(
                  postId: 'p', notified: 12, service: 'garde', accountCreated: true,
                  city: 'Vereinigtes Königreich-sur-Mer', country: 'GB', phoneCountry: 'FR'),
              statusReader: () async => AuthorizationStatus.notDetermined,
            ),
            locale: locale,
            brightness: b,
          ));
          await lotdSettle(tester);
          expect(find.byKey(const Key('need650_done_place')), findsOneWidget, reason: l);
          expect(tester.takeException(), isNull, reason: 'publiée $l');
          expect(find.textContaining('need650_'), findsNothing, reason: 'clé brute publiée $l');

          // Premier écran avec la carte « Reprendre ».
          await GetStorage().write(QuickRequest649Controller.draftStorageKey, {
            'ts': DateTime.now().millisecondsSinceEpoch,
            'service': 'visites', 'animal': 'autre', 'postal': 'SW1A 1AA',
            'start': day649(_d1), 'end': day649(_d2),
          });
          await tester.pumpWidget(lotdApp(Need649Screen(key: UniqueKey()), locale: locale, brightness: b));
          await lotdSettle(tester);
          expect(find.byKey(const Key('need650_resume')), findsOneWidget, reason: l);
          expect(tester.takeException(), isNull, reason: 'accueil $l');
          expect(find.textContaining('need650_'), findsNothing, reason: 'clé brute accueil $l');
          await GetStorage().erase();

          // Carte « Crée ton mot de passe ».
          PasswordTodo650.remember(_email);
          await GetStorage().write(StorageKeys.userProfile, {'email': _email});
          await tester.pumpWidget(lotdApp(
              Scaffold(key: UniqueKey(), body: const CreatePasswordCard650()),
              locale: locale, brightness: b));
          await lotdSettle(tester);
          expect(find.byKey(const Key('need650_pwd_card')), findsOneWidget, reason: l);
          expect(tester.takeException(), isNull, reason: 'mot de passe $l');
          await GetStorage().erase();
        }
        await _finish(tester);
      });
    }
  });

  // ───────────────────────── 650d (30/11, après ZOE) ─────────────────────────
  group('650d · « Non, ailleurs » : les autres lieux du même code postal', () {
    Map<String, dynamic> multi(String city, String country, String code, List<Map<String, String>> alts) =>
        <String, dynamic>{..._Server.elsewhere(city, country, code), 'alternatives': alts};

    test('lecture de `alternatives` : illisibles, doublons et pays déjà proposé écartés', () {
      final sug = PlaceSuggestion650.parse(<String, dynamic>{
        'suggestion': {'city': 'Bruxelles - Brussel', 'country': 'BE', 'postalCode': '1000'},
        'alternatives': [
          {'city': 'Lausanne', 'country': 'CH'},
          {'city': 'Lisboa', 'country': 'pt'},
          {'city': 'Encore Bruxelles', 'country': 'BE'},
          {'city': '', 'country': 'ES'},
          {'city': 'Sans pays'},
          {'city': 'Doublon', 'country': 'CH'},
          'pas une carte',
        ],
      })!;
      expect(sug.alternatives.map((a) => '${a.city}/${a.country}').toList(), ['Lausanne/CH', 'Lisboa/PT']);
      expect(PlaceSuggestion650.parse(<String, dynamic>{
        'suggestion': {'city': 'Seattle', 'country': 'US', 'postalCode': '98101'},
      })!.alternatives, isEmpty);
      expect(PlaceAlt650.parseList(null), isEmpty);
      expect(PlaceAlt650.parseList(List.generate(20, (i) => {'city': 'V$i', 'country': 'A${String.fromCharCode(65 + i)}'})).length, 6);
    });

    testWidgets('France + 28001 : proposé aux États-Unis → « Non, ailleurs » → Madrid (Espagne) en UN appui, pays ES envoyé, sans nouveau code',
        (tester) async {
      server.site = [
        multi('Smith County', 'US', '28001', [{'city': 'Madrid', 'country': 'ES'}, {'city': 'Bremen', 'country': 'DE'}]),
        _Server.ok(),
      ];
      final f = await _openForm(tester);
      await _fill(tester, f, postal: '28001');
      await _primary(tester);
      await _name(tester, 'léa');
      await _mail(tester);
      await _code(tester);
      expect(f.c.phase.value, QuickPhase649.confirmPlace);
      expect(find.byKey(const Key('need650_place_yes')), findsOneWidget);
      expect(find.byKey(const Key('need650_place_no')), findsOneWidget);
      expect(find.byKey(const Key('need650_place_fix')), findsOneWidget);
      // Liste fermée tant qu'on n'a pas dit « Non, ailleurs ».
      expect(find.byKey(const Key('need650_place_alt_ES')), findsNothing);
      await _tapKey(tester, 'need650_place_no');
      expect(find.byKey(const Key('need650_place_alt_ES')), findsOneWidget);
      expect(find.byKey(const Key('need650_place_alt_DE')), findsOneWidget);
      expect(find.text('Madrid'), findsOneWidget);
      expect(find.text('Espagne'), findsOneWidget);
      expect(find.text('Allemagne'), findsOneWidget);
      // Le bouton a joué son rôle : il ne reste que « Oui » et « Corriger ».
      expect(find.byKey(const Key('need650_place_no')), findsNothing);
      expect(_calls('/ad-leads/site').length, 1);
      await _tapKey(tester, 'need650_place_alt_ES');
      final calls = _calls('/ad-leads/site');
      expect(calls.length, 2);
      expect(calls.last.body!['country'], 'ES');
      expect(calls.last.body!['postalCode'], '28001');
      expect(calls.last.body!['emailProof'], calls.first.body!['emailProof']);
      expect(_calls('/auth/email-first/send').length, 1, reason: 'pas de nouveau code');
      expect(f.done, isNotNull);
      expect(f.done!.city, 'Madrid');
      // 668 — lieu confirmé ailleurs : relu sur la demande, jamais l'ancien point.
      expect(f.done!.near!.lat, isNull);
      expect(f.done!.near!.postId, f.done!.postId);
      expect(f.done!.country, 'ES');
      await _finish(tester, f.c);
    });

    testWidgets('« Oui, c\'est là » reste le premier choix, avec ou sans autres lieux', (tester) async {
      server.site = [
        multi('Bruxelles - Brussel', 'BE', '1000', [{'city': 'Lausanne', 'country': 'CH'}]),
        _Server.ok(),
      ];
      final f = await _openForm(tester);
      await _fill(tester, f, postal: '1000');
      await _primary(tester);
      await _name(tester, 'léa');
      await _mail(tester);
      await _code(tester);
      await _tapKey(tester, 'need650_place_yes');
      expect(_calls('/ad-leads/site').last.body!['country'], 'BE');
      expect(f.done!.city, 'Bruxelles - Brussel');
      await _finish(tester, f.c);
    });

    testWidgets('France + 98101 (un seul pays possible) : question « Seattle (États-Unis) », PAS de « Non, ailleurs », seulement « Corriger le code postal »',
        (tester) async {
      server.site = [_Server.elsewhere('Seattle', 'US', '98101'), _Server.ok(city: 'Seattle', country: 'US')];
      final f = await _openForm(tester);
      await _fill(tester, f, postal: '98101');
      await _primary(tester);
      await _name(tester, 'léa');
      await _mail(tester);
      await _code(tester);
      expect(f.c.phase.value, QuickPhase649.confirmPlace);
      expect(find.textContaining('Seattle (États-Unis)'), findsOneWidget);
      expect(find.byKey(const Key('need650_place_no')), findsNothing);
      expect(find.byKey(const Key('need650_place_fix')), findsOneWidget);
      f.c.askElsewhere(); // sans autre lieu : sans effet
      await lotdSettle(tester);
      expect(f.c.showAlternatives.value, isFalse);
      await _tapKey(tester, 'need650_place_yes');
      expect(_calls('/ad-leads/site').last.body!['country'], 'US');
      expect(f.done!.city, 'Seattle');
      await _finish(tester, f.c);
    });

    testWidgets('« Corriger le code postal » referme la liste ; un lieu hors de la liste du serveur est ignoré', (tester) async {
      server.site = [multi('Smith County', 'US', '28001', [{'city': 'Madrid', 'country': 'ES'}])];
      final f = await _openForm(tester);
      await _fill(tester, f, postal: '28001');
      await _primary(tester);
      await _name(tester, 'léa');
      await _mail(tester);
      await _code(tester);
      await _tapKey(tester, 'need650_place_no');
      await f.c.confirmAlternative(const PlaceAlt650(city: 'Tokyo', country: 'JP'));
      expect(_calls('/ad-leads/site').length, 1);
      await _tapKey(tester, 'need650_place_fix');
      expect(f.c.phase.value, QuickPhase649.form);
      expect(f.c.showAlternatives.value, isFalse);
      expect(f.c.sendCountry, 'FR');
      await _finish(tester, f.c);
    });

    testWidgets('9 langues, 320 px, clair et sombre : liste ouverte, aucun débordement, aucun texte coupé, aucune clé brute', (tester) async {
      for (final dark in [false, true]) {
        for (final l in _langs) {
          server = _Server();
          lotdResponder = server.call;
          server.site = [
            multi('Bruxelles - Brussel', 'BE', '1000', [
              {'city': 'Lausanne', 'country': 'CH'},
              {'city': 'Lisboa', 'country': 'PT'},
              {'city': 'Santa Cruz de la Sierra del Rey', 'country': 'GB'},
            ]),
          ];
          final f = await _openForm(tester,
              locale: Locale(l), brightness: dark ? Brightness.dark : Brightness.light, width: 320, height: 568);
          await _fill(tester, f, postal: '1000');
          await _primary(tester);
          await _name(tester, 'léa');
          await _mail(tester);
          await _code(tester);
          expect(f.c.phase.value, QuickPhase649.confirmPlace, reason: l);
          expect(tester.takeException(), isNull, reason: 'fermé $l');
          await _tapKey(tester, 'need650_place_no');
          expect(find.byKey(const Key('need650_place_alt_PT')), findsOneWidget, reason: l);
          expect(tester.takeException(), isNull, reason: 'ouvert $l');
          expect(find.textContaining('need650_'), findsNothing, reason: 'clé brute $l');
          for (final p in tester.renderObjectList<RenderParagraph>(find.byType(RichText))) {
            expect(p.didExceedMaxLines, isFalse, reason: 'texte coupé ($l) : ${p.text.toPlainText()}');
          }
          f.c.emailFirst.dispose();
          await GetStorage().erase();
        }
      }
      await _finish(tester);
    });
  });

  group('650d · événements Meta gardés sur DISQUE (app tuée avant la réponse « suivi »)', () {
    late MetaEvents636 m;
    late List<Map<String, dynamic>> sent;
    var status = TrackingStatus.notDetermined;
    setUp(() {
      m = MetaEvents636.instance;
      sent = <Map<String, dynamic>>[];
      status = TrackingStatus.notDetermined;
      MetaEvents636.isIOSForTests = true;
      MetaEvents636.statusReaderForTests = () async => status;
      MetaEvents636.replaySenderForTests = (r) async => sent.add(r);
      m.dropPending650();
    });
    tearDown(() {
      MetaEvents636.replaySenderForTests = null;
      MetaEvents636.nowForTests = null;
    });

    /// « L'app est tuée » : la mémoire est vidée, le disque reste.
    Future<List<dynamic>> kill() async {
      final disk = List<dynamic>.from(GetStorage().read(MetaEvents636.storageKey650) as List);
      m.dropPending650();
      await GetStorage().write(MetaEvents636.storageKey650, disk);
      expect(m.pendingCount650, 0);
      return disk;
    }

    test('publication sans réponse → écrite sur disque, sans donnée personnelle', () async {
      await m.logRegistrationCompleted(method: 'email');
      await m.logDemandePubliee(requestId: 'p650', serviceType: 'pet_sitting', country: 'US', notified: 2);
      await m.logActivateApp(); // propre à la session : mémoire seule
      expect(m.pendingCount650, 3);
      expect(m.storedCount650, 2);
      final raw = GetStorage().read(MetaEvents636.storageKey650).toString();
      expect(raw.contains('@'), isFalse);
      expect(raw.toLowerCase().contains('lea'), isFalse);
      expect(raw, contains('p650'));
    });

    test('app tuée, relancée, « Autoriser » déjà donné → rejoués UNE fois, disque vidé', () async {
      await m.logRegistrationCompleted(method: 'google');
      await m.logDemandePubliee(requestId: 'p650', serviceType: 'dog_walking', country: 'FR', notified: 0);
      await kill();
      await m.resumeFromDisk650(TrackingStatus.authorized);
      expect(sent.map((r) => r['k']).toList(), ['reg', 'demande']);
      expect(sent.first['method'], 'google');
      expect((sent.last['params'] as Map)['fb_content_id'], 'p650');
      expect(m.storedCount650, 0);
      expect(m.pendingCount650, 0);
      await m.resumeFromDisk650(TrackingStatus.authorized);
      expect(sent.length, 2, reason: 'jamais deux fois');
    });

    test('app tuée, relancée SANS réponse → attendent ; « Autoriser » plus tard → envoyés ; restent sur disque entre-temps', () async {
      await m.logDemandePubliee(requestId: 'p1', serviceType: 'pet_sitting', country: 'FR');
      await kill();
      await m.resumeFromDisk650(TrackingStatus.notDetermined);
      expect(sent, isEmpty);
      expect(m.pendingCount650, 1);
      expect(m.storedCount650, 1);
      // Relu une 2e fois dans la même session : pas de doublon.
      await m.resumeFromDisk650(TrackingStatus.notDetermined);
      expect(m.pendingCount650, 1);
      await m.flushPending650();
      expect(sent.length, 1);
      expect(m.storedCount650, 0);
    });

    test('app tuée, relancée, REFUS → jetés, rien n\'est parti', () async {
      await m.logDemandePubliee(requestId: 'p1', serviceType: 'pet_sitting', country: 'FR');
      await kill();
      await m.resumeFromDisk650(TrackingStatus.denied);
      expect(sent, isEmpty);
      expect(m.storedCount650, 0);
      await m.logDemandePubliee(requestId: 'p2');
      await kill().catchError((_) => <dynamic>[]);
      await GetStorage().write(MetaEvents636.storageKey650, [
        {'k': 'demande', 'params': {'fb_content_id': 'p3'}, 't': DateTime.now().millisecondsSinceEpoch, 'id': 'x'}
      ]);
      await m.resumeFromDisk650(TrackingStatus.restricted);
      expect(sent, isEmpty);
      expect(m.storedCount650, 0);
    });

    test('refus à la fenêtre (dropPending650) → le disque est vidé aussi', () async {
      await m.logDemandePubliee(requestId: 'p1');
      expect(m.storedCount650, 1);
      m.dropPending650();
      expect(m.storedCount650, 0);
    });

    test('plus de 7 jours, ou entrée illisible → jetés sans être envoyés', () async {
      final old = DateTime.now().subtract(const Duration(days: 8)).millisecondsSinceEpoch;
      await GetStorage().write(MetaEvents636.storageKey650, [
        {'k': 'demande', 'params': {'fb_content_id': 'vieux'}, 't': old, 'id': 'a'},
        {'k': 'demande', 'params': {'fb_content_id': 'sans date'}, 'id': 'b'},
        'pas une carte',
        {'k': 'reg', 'method': 'email', 't': DateTime.now().millisecondsSinceEpoch, 'id': 'c'},
      ]);
      await m.resumeFromDisk650(TrackingStatus.authorized);
      expect(sent.map((r) => r['id']).toList(), ['c']);
      expect(m.storedCount650, 0);
    });

    test('Android (pas de fenêtre) : rien n\'attend, rien sur disque', () async {
      MetaEvents636.isIOSForTests = false;
      await m.logDemandePubliee(requestId: 'p1');
      expect(m.pendingCount650, 0);
      expect(m.storedCount650, 0);
    });
  });
}
