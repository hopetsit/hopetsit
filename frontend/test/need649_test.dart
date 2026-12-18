// 649 (PAM, ordre de Daniel du 29/11/2026) — « publier d'abord ».
//
// Ces tests rejouent, sur les VRAIS écrans, contre un faux serveur qui répond
// comme `backend/src/routes/emailFirst1711.js` et `adLeadsSite3110.js` :
//   · sans compte, l'app ouvre « De quoi as-tu besoin ? » (4 services, lien
//     gardien / promeneur, « J'ai déjà un compte », découvrir l'app) ;
//   · un service → formulaire court ; champ manquant → message, aucun appel ;
//   · formulaire complet → e-mail → code → POST /ad-leads/site avec la preuve
//     et les 4 réponses → session posée → « Demande publiée » ;
//   · un compte déjà existant reçoit quand même son code (allowExisting) ;
//   · mauvais code, preuve refusée, trop d'essais, panne : jamais de
//     cul-de-sac, la saisie est gardée ;
//   · Google / Apple : la demande est gardée en brouillon + route mémorisée ;
//   · écran « Demande publiée » : N prévenus, question des notifications ;
//   · mode sombre, 9 langues, petit téléphone : aucun débordement.
import 'dart:io';

import 'package:firebase_messaging/firebase_messaging.dart'
    show AuthorizationStatus;
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:http/http.dart' as http;
import 'package:pinput/pinput.dart';

import 'package:hopetsit/controllers/email_first1711.dart';
import 'package:hopetsit/controllers/publish_reservation_request_controller.dart';
import 'package:hopetsit/controllers/quick_request649.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/need649_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/services/location_service.dart';
import 'package:hopetsit/services/push_notification_service.dart';
import 'package:hopetsit/utils/publish_draft600.dart';
import 'package:hopetsit/views/guest/guest_landing_screen.dart';
import 'package:hopetsit/views/guest/need649_screen.dart';
import 'package:hopetsit/views/guest/published649_screen.dart';
import 'package:hopetsit/views/map/paw_map_screen.dart' show pawNativeDotEnabled649;
import 'package:hopetsit/views/guest/signup_wall_sheet.dart';

import 'lotd_harness.dart';

const _langs = <String>['en', 'fr', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const _email = 'lea.martin@example.test';

class _Server {
  String goodCode = '123456';
  int? siteStatus;
  String? siteCode;
  bool sitePending = false;
  bool existing = false;
  bool alreadyOnline = false;

  Map<String, dynamic> call(http.Request req) {
    final path = req.url.path;
    if (path.endsWith('/auth/email-first/send')) {
      final allow = lotdRequests.last.body?['allowExisting'] == true;
      if (existing && !allow) return {'exists': true};
      return {'ok': true, 'sent': true, 'retryAfter': 60, if (existing) 'exists': true};
    }
    if (path.endsWith('/auth/email-first/check')) {
      final code = (lotdRequests.last.body?['code'] ?? '').toString();
      if (code == goodCode) return {'emailProof': 'proof-649', 'expiresIn': 3600};
      return {'__status': 400, 'code': 'CODE_INVALID', 'error': 'CODE_INVALID', 'left': 4};
    }
    if (path.endsWith('/ad-leads/site')) {
      if (siteStatus != null) {
        return {'__status': siteStatus, 'code': siteCode, 'error': siteCode};
      }
      if (sitePending) return {'__status': 202, 'pending': true, 'session': 'email'};
      return {
        'id': 'a' * 24,
        if (!alreadyOnline) 'existing': false,
        'pending': false,
        'accountCreated': !existing,
        'token': 'jwt-649',
        'user': {'id': 'o1', 'name': 'Léa', 'email': _email, 'role': 'owner'},
        'postId': 'p649',
        'published': !alreadyOnline,
        if (alreadyOnline) 'existing': true,
        if (!alreadyOnline) 'notified': 7,
      };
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
  Map<String, dynamic>? session;
}

Future<_Flow> _openForm(WidgetTester tester,
    {String service = 'garde',
    Brightness brightness = Brightness.light,
    Locale locale = const Locale('fr', 'FR'),
    double width = 393,
    double height = 852}) async {
  lotdPhone(tester, width: width, height: height);
  final c = QuickRequest649Controller(initialService: service);
  final f = _Flow(c);
  c.onPublished = (d) => f.done = d;
  c.sessionApplier = (r) async {
    f.session = r;
    return true;
  };
  await tester.pumpWidget(lotdApp(
    QuickRequest649Screen(initialService: service, controller: c),
    brightness: brightness,
    locale: locale,
  ));
  await lotdSettle(tester);
  return f;
}

Future<void> _fill(WidgetTester tester, _Flow f, {String animal = 'chien'}) async {
  await tester.tap(find.byKey(Key('need649_animal_$animal')));
  f.c.setDates(_d1, _d2); // le sélecteur de dates du système n'est pas rejoué
  await tester.enterText(find.byKey(const Key('need649_postal')), '75011');
  await lotdSettle(tester);
}

Future<void> _primary(WidgetTester tester) async {
  await tester.ensureVisible(find.byKey(const Key('need649_primary')));
  await tester.tap(find.byKey(const Key('need649_primary')));
  await lotdSettle(tester);
}

Future<void> _typeEmail(WidgetTester tester, String email,
    {String? firstName = 'léa'}) async {
  // 650 — le prénom est demandé au-dessus de l'e-mail (obligatoire).
  if (firstName != null && find.byKey(const Key('need650_first_name')).evaluate().isNotEmpty) {
    await tester.enterText(find.byKey(const Key('need650_first_name')), firstName);
  }
  await tester.enterText(find.byKey(const Key('ef_email_field')), email);
  await tester.pump();
  await _primary(tester);
}

Future<void> _typeCode(WidgetTester tester, String code) async {
  await tester.enterText(
      find.descendant(of: find.byType(Pinput), matching: find.byType(EditableText)), code);
  await lotdSettle(tester, frames: 8);
}

Future<void> _finish(WidgetTester tester, [QuickRequest649Controller? c]) async {
  c?.emailFirst.dispose();
  await tester.pump(const Duration(seconds: 6));
  await tester.pump(const Duration(seconds: 1));
}

void main() {
  late _Server server;

  setUp(() async {
    await lotdSetUp(role: 'owner');
    await GetStorage().erase(); // personne n'est connecté
    server = _Server();
    lotdResponder = server.call;
    PushNotificationService.deferEntryAsk649 = false;
  });

  tearDown(() async {
    PushNotificationService.deferEntryAsk649 = false;
    PublishReservationRequestController.publishedScreenOverride649 = null;
    await Get.deleteAll(force: true);
    Get.reset();
  });

  group('textes', () {
    test('9 langues, mêmes clés, aucune valeur vide, {n} conservé', () {
      expect(need649I18n.keys.toSet(), _langs.toSet());
      final keys = need649I18n['fr']!.keys.toSet();
      expect(keys.length, 57);
      for (final l in _langs) {
        final m = need649I18n[l]!;
        expect(m.keys.toSet(), keys, reason: l);
        expect(m.values.every((v) => v.trim().isNotEmpty), isTrue, reason: l);
        expect(m['need649_done_n'], contains('{n}'), reason: l);
        expect(m['need649_done_n_walk'], contains('{n}'), reason: l);
      }
      for (final s in kServices649) {
        expect(keys, containsAll(['need649_svc_$s', 'need649_svc_${s}_sub']));
      }
      for (final a in kAnimals649) {
        expect(keys, contains('need649_animal_$a'));
      }
    });

    test('paquet branché dans le registre et dans AppTranslations', () {
      expect(v565Packs.contains(need649I18n), isTrue);
      final all = AppTranslations().keys;
      for (final l in _langs) {
        final locale =
            all.keys.firstWhere((k) => k == l || k.startsWith('${l}_'), orElse: () => '');
        expect(all[locale]!['need649_title'], need649I18n[l]!['need649_title'], reason: l);
      }
    });
  });

  group('règles pures', () {
    test('champ manquant : animal, puis dates, puis code postal', () {
      expect(missing649(animal: null, start: null, end: null, postal: ''), 'animal');
      expect(missing649(animal: 'chien', start: null, end: null, postal: ''), 'dates');
      expect(missing649(animal: 'chien', start: _d2, end: _d1, postal: '75011'), 'dates');
      expect(missing649(animal: 'chien', start: _d1, end: _d2, postal: '7'), 'postal');
      expect(missing649(animal: 'chien', start: _d1, end: _d1, postal: '75011'), isNull);
      expect(missing649(animal: 'lapin', start: _d1, end: _d2, postal: '75011'), 'animal');
    });

    test('pays et langue envoyés au serveur', () {
      expect(country649(const Locale('en', 'US'), 'en'), 'US');
      expect(country649(const Locale('fr', 'BE'), 'fr'), 'BE');
      expect(country649(const Locale('fr'), 'fr'), 'FR');
      expect(country649(null, 'de'), 'US');
      expect(serverLang649('fr'), 'fr');
      expect(serverLang649('de'), 'en');
    });

    test('corps de POST /ad-leads/site', () {
      final b = body649(
        email: _email,
        emailProof: 'p',
        service: 'visites',
        animal: 'chat',
        start: DateTime(2027, 2, 3),
        end: DateTime(2027, 2, 9),
        postal: '75 011',
        country: 'FR',
        lang: 'es',
      );
      expect(b['startDate'], '2027-02-03');
      expect(b['endDate'], '2027-02-09');
      expect(b['postalCode'], '75011');
      expect(b['lang'], 'en');
      expect(b['appLocale'], 'es');
      expect(b['campaign'], 'app_649');
      expect(b['website'], '');
      expect(b['service'], 'visites');
      expect(b['animal'], 'chat');
    });

    test('brouillon du formulaire complet (chemin Google / Apple)', () {
      final d = draft649(
          service: 'promenade', animal: 'chien', start: _d1, end: _d2, postal: '75011');
      expect(d['serviceType'], 'dog_walking');
      expect(d['animalTypes'], ['dog']);
      expect(d['postalCode'], '75011');
      expect(publishDraftIsMeaningful600(d), isTrue);
      expect(appServiceType649('journee'), 'day_care');
      expect(appServiceType649('visites'), 'home_visit');
      expect(appServiceType649('garde'), 'pet_sitting');
      expect(appSpecies649('autre'), 'other');
    });
  });

  group('« De quoi as-tu besoin ? »', () {
    testWidgets('sans compte : le nouvel écran, 4 services et 3 sorties', (tester) async {
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(guestHome649()));
      await lotdSettle(tester);
      expect(find.byType(Need649Screen), findsOneWidget);
      // 667 (maquette « Début V5 ») — le titre est sur deux lignes de couleurs
      // différentes ; la connexion est la pilule du haut.
      expect(find.byKey(const Key('need649_title')), findsOneWidget);
      expect(find.text('De quoi'), findsOneWidget);
      expect(find.text('as-tu besoin ?'), findsOneWidget);
      expect(find.byKey(const Key('need667_publish')), findsOneWidget);
      for (final s in kServices649) {
        expect(find.byKey(Key('need649_svc_$s')), findsOneWidget);
      }
      expect(find.textContaining('Je suis gardien ou promeneur'), findsOneWidget);
      expect(find.byKey(const Key('need649_login')), findsOneWidget);
      expect(find.text('Connexion'), findsOneWidget);
      expect(find.text("Découvrir l'app d'abord"), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('un service ouvre le formulaire avec ce service choisi', (tester) async {
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(const Need649Screen()));
      await lotdSettle(tester);
      await tester.tap(find.byKey(const Key('need649_svc_promenade')));
      await lotdSettle(tester, frames: 12);
      expect(find.byType(QuickRequest649Screen), findsOneWidget);
      expect(find.byKey(const Key('need649_form')), findsOneWidget);
      final s = tester.state(find.byType(QuickRequest649Screen)) as dynamic;
      expect((s.c as QuickRequest649Controller).service.value, 'promenade');
      await _finish(tester);
    });

    testWidgets('« Je suis gardien ou promeneur » ouvre le choix du rôle', (tester) async {
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(const Need649Screen()));
      await lotdSettle(tester);
      await tester.ensureVisible(find.byKey(const Key('need649_pro')));
      await tester.tap(find.byKey(const Key('need649_pro')));
      await lotdSettle(tester, frames: 12);
      expect(find.byType(SignupWallSheet), findsOneWidget);
      await _finish(tester);
    });

    testWidgets('« Découvrir l\'app d\'abord » ouvre l\'atterrissage d\'avant', (tester) async {
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(const Need649Screen()));
      await lotdSettle(tester);
      await tester.ensureVisible(find.byKey(const Key('need649_explore')));
      await tester.tap(find.byKey(const Key('need649_explore')));
      await lotdSettle(tester, frames: 12);
      expect(find.byType(GuestLandingScreen), findsOneWidget);
      await _finish(tester);
    });
  });

  group('formulaire puis compte', () {
    testWidgets('champ manquant : message, on reste sur le formulaire, aucun appel',
        (tester) async {
      final f = await _openForm(tester);
      await _primary(tester);
      expect(find.text('Choisis ton animal'), findsOneWidget);
      await tester.tap(find.byKey(const Key('need649_animal_chat')));
      await lotdSettle(tester);
      await _primary(tester);
      expect(find.text('Choisis tes dates'), findsOneWidget);
      f.c.setDates(_d1, _d2);
      await lotdSettle(tester);
      await _primary(tester);
      expect(find.text('Ton code postal ou ta ville, pour trouver les gardiens près de chez toi'), findsOneWidget);
      expect(f.c.phase.value, QuickPhase649.form);
      expect(_calls('/auth/email-first/send'), isEmpty);
      expect(_calls('/ad-leads/site'), isEmpty);
      await _finish(tester, f.c);
    });

    testWidgets('parcours complet : 4 réponses → e-mail → code → demande publiée',
        (tester) async {
      final f = await _openForm(tester, service: 'visites');
      await _fill(tester, f, animal: 'chat');
      await _primary(tester);
      expect(find.byKey(const Key('need649_account')), findsOneWidget);
      expect(find.text("Où t'envoyer les réponses ?"), findsOneWidget);
      expect(_calls('/ad-leads/site'), isEmpty);

      await _typeEmail(tester, _email);
      final send = _calls('/auth/email-first/send').single;
      expect(send.body?['email'], _email);
      expect(send.body?['allowExisting'], true);
      expect(find.byType(Pinput), findsOneWidget);

      await _typeCode(tester, '123456');
      final site = _calls('/ad-leads/site').single;
      expect(site.body?['emailProof'], 'proof-649');
      expect(site.body?['email'], _email);
      expect(site.body?['service'], 'visites');
      expect(site.body?['animal'], 'chat');
      expect(site.body?['startDate'], day649(_d1));
      expect(site.body?['endDate'], day649(_d2));
      expect(site.body?['postalCode'], '75011');
      expect(site.body?['campaign'], 'app_649');
      expect(site.body?['lang'],
          serverLang649(LocalizationService.getCurrentLanguageCode()));

      expect(f.session?['token'], 'jwt-649');
      expect(f.done?.postId, 'p649');
      expect(f.done?.notified, 7);
      expect(f.done?.accountCreated, isTrue);
      expect(PushNotificationService.deferEntryAsk649, isTrue);
      // La preuve et l'adresse en attente ne restent pas dans le téléphone.
      expect(GetStorage().read(EmailFirst1711.storageKey), isNull);
      expect(tester.takeException(), isNull);
      await _finish(tester, f.c);
    });

    testWidgets('compte déjà existant : le code part quand même, la demande est publiée',
        (tester) async {
      server.existing = true;
      final f = await _openForm(tester);
      await _fill(tester, f);
      await _primary(tester);
      await _typeEmail(tester, _email);
      expect(find.byType(Pinput), findsOneWidget);
      await _typeCode(tester, '123456');
      expect(f.done?.postId, 'p649');
      expect(f.done?.accountCreated, isFalse);
      await _finish(tester, f.c);
    });

    testWidgets('mauvais code : essais restants, rien ne part', (tester) async {
      final f = await _openForm(tester);
      await _fill(tester, f);
      await _primary(tester);
      await _typeEmail(tester, _email);
      await _typeCode(tester, '000000');
      expect(find.byKey(const Key('ef_error')), findsOneWidget);
      expect(_calls('/ad-leads/site'), isEmpty);
      expect(f.done, isNull);
      await _typeCode(tester, '123456');
      expect(f.done?.postId, 'p649');
      await _finish(tester, f.c);
    });

    testWidgets('serveur en panne : message, bouton « Réessayer », 2e essai réussi',
        (tester) async {
      server.siteStatus = 500;
      final f = await _openForm(tester);
      await _fill(tester, f);
      await _primary(tester);
      await _typeEmail(tester, _email);
      await _typeCode(tester, '123456');
      expect(f.done, isNull);
      expect(find.byKey(const Key('need649_publish_error')), findsOneWidget);
      expect(find.text('Réessayer'), findsOneWidget);
      expect(f.c.phase.value, QuickPhase649.account);
      server.siteStatus = null;
      await _primary(tester);
      expect(_calls('/auth/email-first/send').length, 1, reason: 'aucun nouveau code');
      expect(_calls('/ad-leads/site').length, 2);
      expect(f.done?.postId, 'p649');
      await _finish(tester, f.c);
    });

    testWidgets('trop d\'essais (429) et réponse sans session : jamais « publiée »',
        (tester) async {
      server.siteStatus = 429;
      server.siteCode = 'TOO_MANY';
      final f = await _openForm(tester);
      await _fill(tester, f);
      await _primary(tester);
      await _typeEmail(tester, _email);
      await _typeCode(tester, '123456');
      expect(find.text("Trop d'essais. Attends quelques minutes et réessaie."), findsOneWidget);
      server.siteStatus = null;
      server.sitePending = true;
      await _primary(tester);
      expect(f.done, isNull);
      expect(find.byKey(const Key('need649_publish_error')), findsOneWidget);
      await _finish(tester, f.c);
    });

    testWidgets('preuve refusée : retour à l\'e-mail, les 4 réponses sont gardées',
        (tester) async {
      server.siteStatus = 400;
      server.siteCode = 'EMAIL_PROOF_INVALID';
      final f = await _openForm(tester);
      await _fill(tester, f);
      await _primary(tester);
      await _typeEmail(tester, _email);
      await _typeCode(tester, '123456');
      expect(f.c.emailFirst.phase.value, EmailGatePhase.email);
      expect(f.c.phase.value, QuickPhase649.account);
      expect(f.c.animal.value, 'chien');
      expect(f.c.postalController.text, '75011');
      await _finish(tester, f.c);
    });

    testWidgets('dates refusées par le serveur : retour au formulaire, dates signalées',
        (tester) async {
      server.siteStatus = 400;
      server.siteCode = 'DATES_INVALID';
      final f = await _openForm(tester);
      await _fill(tester, f);
      await _primary(tester);
      await _typeEmail(tester, _email);
      await _typeCode(tester, '123456');
      expect(f.c.phase.value, QuickPhase649.form);
      expect(find.text('Choisis tes dates'), findsOneWidget);
      await _finish(tester, f.c);
    });

    testWidgets('retour arrière : code → e-mail → formulaire, saisie gardée', (tester) async {
      final f = await _openForm(tester);
      await _fill(tester, f);
      await _primary(tester);
      await _typeEmail(tester, _email);
      expect(f.c.emailFirst.phase.value, EmailGatePhase.code);
      await tester.tap(find.byKey(const Key('need649_back')));
      await lotdSettle(tester);
      expect(f.c.emailFirst.phase.value, EmailGatePhase.email);
      await tester.tap(find.byKey(const Key('need649_back')));
      await lotdSettle(tester);
      expect(f.c.phase.value, QuickPhase649.form);
      expect(f.c.animal.value, 'chien');
      expect(find.byKey(const Key('need649_form')), findsOneWidget);
      await _finish(tester, f.c);
    });

    testWidgets('Google / Apple : la demande est gardée et le formulaire rouvert après',
        (tester) async {
      final f = await _openForm(tester, service: 'promenade');
      await _fill(tester, f);
      f.c.keepForSocial();
      final d = readPublishDraft600();
      expect(d?['serviceType'], 'dog_walking');
      expect(d?['animalTypes'], ['dog']);
      expect(d?['postalCode'], '75011');
      expect(GetStorage().read('pending_deep_route'), DeepLinkService.kPublishRoute648);
      await _finish(tester, f.c);
    });

    testWidgets('ZOE — Google abandonné puis e-mail + code : le formulaire complet ne se rouvre pas',
        (tester) async {
      final f = await _openForm(tester);
      await _fill(tester, f);
      await _primary(tester);
      f.c.keepForSocial(); // appui sur « Continuer avec Google », puis abandon
      expect(GetStorage().read('pending_deep_route'), DeepLinkService.kPublishRoute648);
      await _typeEmail(tester, _email);
      await _typeCode(tester, server.goodCode);
      expect(f.done?.postId, 'p649');
      expect(GetStorage().read('pending_deep_route'), isNull);
      await _finish(tester, f.c);
    });

    testWidgets('ZOE — demande déjà en ligne (existing sans published) : session ouverte, jamais « publiée »',
        (tester) async {
      server.existing = true;
      server.alreadyOnline = true;
      final f = await _openForm(tester);
      await _fill(tester, f);
      await _primary(tester);
      await _typeEmail(tester, _email);
      await _typeCode(tester, server.goodCode);
      expect(f.session?['token'], 'jwt-649');
      expect(f.done?.alreadyOnline, isTrue);
      await _finish(tester, f.c);
      await tester.pumpWidget(lotdApp(Published649Screen(
        done: f.done!,
        statusReader: () async => AuthorizationStatus.authorized,
      )));
      await lotdSettle(tester);
      expect(find.text(need649I18n['fr']!['need649_done_existing_title']!), findsOneWidget);
      expect(find.text(need649I18n['fr']!['need649_done_title']!), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('ZOE — une AUTRE route en attente (lien reçu sans session) est gardée',
        (tester) async {
      await GetStorage().write('pending_deep_route', '/application/abc');
      final f = await _openForm(tester);
      await _fill(tester, f);
      await _primary(tester);
      await _typeEmail(tester, _email);
      await _typeCode(tester, server.goodCode);
      expect(f.done?.postId, 'p649');
      expect(GetStorage().read('pending_deep_route'), '/application/abc');
      await _finish(tester, f.c);
    });

    testWidgets('une preuve gardée d\'un passage précédent ne publie rien toute seule',
        (tester) async {
      await GetStorage().write(EmailFirst1711.storageKey, <String, dynamic>{
        'email': _email,
        'proof': 'proof-old',
        'proofExp': DateTime.now().add(const Duration(minutes: 30)).millisecondsSinceEpoch,
      });
      final f = await _openForm(tester);
      expect(_calls('/ad-leads/site'), isEmpty);
      await _fill(tester, f);
      await _primary(tester);
      expect(_calls('/ad-leads/site'), isEmpty);
      expect(f.c.phase.value, QuickPhase649.account);
      await _finish(tester, f.c);
    });
  });

  group('« Demande publiée »', () {
    const done = Published649(
        postId: 'p649', notified: 7, service: 'garde', accountCreated: true);

    testWidgets('N gardiens prévenus + question des notifications posée ICI',
        (tester) async {
      lotdPhone(tester);
      var asked = 0;
      await tester.pumpWidget(lotdApp(Published649Screen(
        done: done,
        statusReader: () async => AuthorizationStatus.notDetermined,
        permissionRequester: () async {
          asked++;
          return true;
        },
      )));
      await lotdSettle(tester);
      expect(find.text('Demande publiée'), findsOneWidget);
      expect(find.text('7 gardiens prévenus près de chez toi. Les réponses peuvent prendre un peu de temps.'), findsOneWidget);
      expect(find.byKey(const Key('need649_notif_card')), findsOneWidget);
      expect(find.text('Me prévenir'), findsOneWidget);
      expect(find.text('Plus tard'), findsOneWidget);
      await tester.tap(find.byKey(const Key('need649_notif_cta')));
      await lotdSettle(tester);
      expect(asked, 1);
      expect(find.byKey(const Key('need649_notif_on')), findsOneWidget);
      expect(find.text('Voir ma demande'), findsOneWidget);
      expect(tester.takeException(), isNull);
      await _finish(tester);
    });

    testWidgets('déjà autorisé ou déjà refusé : pas de question, « Voir ma demande »',
        (tester) async {
      for (final st in [AuthorizationStatus.authorized, AuthorizationStatus.denied]) {
        lotdPhone(tester);
        await tester.pumpWidget(lotdApp(Published649Screen(
          key: ValueKey(st),
          done: done,
          statusReader: () async => st,
        )));
        await lotdSettle(tester);
        expect(find.byKey(const Key('need649_notif_card')), findsNothing, reason: '$st');
        expect(find.text('Voir ma demande'), findsOneWidget, reason: '$st');
      }
      await _finish(tester);
    });

    testWidgets('en quittant l\'écran, la question générale de l\'entrée est rendue',
        (tester) async {
      PushNotificationService.deferEntryAsk649 = true;
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(Published649Screen(
        done: done,
        statusReader: () async => AuthorizationStatus.authorized,
      )));
      await lotdSettle(tester);
      await tester.pumpWidget(lotdApp(const SizedBox()));
      await lotdSettle(tester);
      expect(PushNotificationService.deferEntryAsk649, isFalse);
      await _finish(tester);
    });

    test('phrase : 0, 1, N, promeneurs', () {
      Get.addTranslations(AppTranslations().keys);
      Get.locale = const Locale('fr', 'FR');
      // 652 — textes selon le nombre réel (absent : texte d'avant).
      expect(notifiedLine649(null, 'garde'), need649I18n['fr']!['need649_done_zero']);
      expect(notifiedLine649(0, 'garde'), startsWith('Pas encore de gardien près de chez toi.'));
      expect(notifiedLine649(1, 'garde'),
          '1 gardien prévenu près de chez toi. Les réponses peuvent prendre un peu de temps.');
      expect(notifiedLine649(1, 'promenade'), startsWith('1 promeneur prévenu près de chez toi.'));
      expect(notifiedLine649(12, 'dog_walking'),
          '12 promeneurs prévenus. Les premières réponses arrivent souvent en quelques heures.');
    });
  });

  group('rendu', () {
    testWidgets('9 langues × petit téléphone : les 3 écrans sans débordement',
        (tester) async {
      for (final l in _langs) {
        final locale = Locale(l);
        lotdPhone(tester, width: 320, height: 640);
        await tester.pumpWidget(lotdApp(Need649Screen(key: ValueKey('n$l')), locale: locale));
        await lotdSettle(tester);
        expect(tester.takeException(), isNull, reason: 'accueil $l');

        final f = await _openForm(tester, locale: locale, width: 320, height: 640);
        expect(tester.takeException(), isNull, reason: 'formulaire $l');
        await _fill(tester, f);
        await _primary(tester);
        expect(find.byKey(const Key('need649_account')), findsOneWidget, reason: l);
        expect(tester.takeException(), isNull, reason: 'compte $l');
        f.c.emailFirst.dispose();

        lotdPhone(tester, width: 320, height: 640);
        await tester.pumpWidget(lotdApp(
          Published649Screen(
            key: ValueKey('p$l'),
            done: const Published649(
                postId: 'p', notified: 12, service: 'promenade', accountCreated: true),
            statusReader: () async => AuthorizationStatus.notDetermined,
          ),
          locale: locale,
        ));
        await lotdSettle(tester);
        expect(tester.takeException(), isNull, reason: 'publiée $l');
      }
      await _finish(tester);
    });

    testWidgets('mode sombre : les 3 écrans se construisent', (tester) async {
      lotdPhone(tester);
      await tester.pumpWidget(
          lotdApp(const Need649Screen(), brightness: Brightness.dark));
      await lotdSettle(tester);
      expect(tester.takeException(), isNull);
      final f = await _openForm(tester, brightness: Brightness.dark);
      await _fill(tester, f);
      await _primary(tester);
      expect(tester.takeException(), isNull);
      f.c.emailFirst.dispose();
      await tester.pumpWidget(lotdApp(
        Published649Screen(
          done: const Published649(
              postId: 'p', notified: 3, service: 'garde', accountCreated: false),
          statusReader: () async => AuthorizationStatus.notDetermined,
        ),
        brightness: Brightness.dark,
      ));
      await lotdSettle(tester);
      expect(tester.takeException(), isNull);
      await _finish(tester);
    });
  });
  // 649 (ordre de Daniel du 29/11, soir) — écran d'accueil sans compte : la
  // tuile « Invité » est remplacée par « Publier ma demande ».
  // 667 (Daniel, 17/12) — « je pense pas que c'est nécessaire » : la tuile
  // « Publier ma demande, sans compte » est retirée ; le bouton du premier
  // écran reste et mène au même formulaire court.
  group('accueil sans compte : plus de tuile « sans compte »', () {
    testWidgets('les trois profils restent, « sans compte » a disparu', (tester) async {
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(const GuestLandingScreen()));
      await lotdSettle(tester, frames: 12);
      await tester.pump(const Duration(seconds: 2));
      expect(find.text('Invité'), findsNothing);
      expect(find.text('Publier ma demande'), findsNothing);
      expect(find.text('Sans compte, en 1 minute.'), findsNothing);
      expect(find.textContaining('sans compte'), findsNothing);
      // 667 (maquette « Début V5 ») — les trois profils, dits en clair.
      expect(find.text('Trouver de l’aide'), findsOneWidget);
      expect(find.text('Être gardien'), findsOneWidget);
      expect(find.text('Être promeneur'), findsOneWidget);
      expect(tester.takeException(), isNull);
      await _finish(tester);
    });

    test('plus aucune entrée vers la découverte invitée dans l\'app', () {
      final hits = <String>[];
      for (final f in Directory('lib').listSync(recursive: true).whereType<File>()) {
        if (!f.path.endsWith('.dart') || f.path.endsWith('guest_discovery_screen.dart')) continue;
        if (f.readAsStringSync().contains('GuestDiscoveryScreen')) hits.add(f.path);
      }
      expect(hits, isEmpty);
    });

    testWidgets('9 langues à 320 px et mode sombre : aucun débordement', (tester) async {
      for (final l in _langs) {
        lotdPhone(tester, width: 320, height: 640);
        await tester.pumpWidget(lotdApp(GuestLandingScreen(key: ValueKey('g$l')),
            locale: Locale(l), brightness: l == 'fr' ? Brightness.dark : Brightness.light));
        await lotdSettle(tester, frames: 12);
        await tester.pump(const Duration(seconds: 2));
        expect(find.text(need649I18n[l]!['need649_tile_sub']!), findsNothing, reason: l);
        expect(tester.takeException(), isNull, reason: l);
      }
      await _finish(tester);
    });
  });
  // 649 — corrections demandées après le 1er contrôle de ZOE (29/11, soir).
  group('après le contrôle de ZOE', () {
    test('code postal plausible : jamais « 00000 », contrôle large (le serveur décide)', () {
      expect(postalPlausible649('00000', 'FR'), isFalse);
      expect(postalPlausible649('000', ''), isFalse);
      expect(postalPlausible649('75', 'FR'), isFalse);
      expect(postalPlausible649('75011', 'FR'), isTrue);
      expect(postalPlausible649('98101', 'US'), isTrue);
      expect(postalPlausible649('SW1A 1AA', 'GB'), isTrue);
      expect(missing649(animal: 'chien', start: _d1, end: _d1, postal: '00000', country: 'FR'),
          'postal');
    });

    testWidgets('« 00000 » : pas de coche verte, on reste sur le formulaire', (tester) async {
      final f = await _openForm(tester);
      await tester.tap(find.byKey(const Key('need649_animal_chien')));
      f.c.setDates(_d1, _d2);
      await tester.enterText(find.byKey(const Key('need649_postal')), '00000');
      await lotdSettle(tester);
      expect(find.byIcon(Icons.check_circle_rounded), findsNothing);
      await _primary(tester);
      expect(f.c.phase.value, QuickPhase649.form);
      await _finish(tester, f.c);
    });

    testWidgets('code postal introuvable par le serveur (400) : retour au champ, message clair',
        (tester) async {
      server.siteStatus = 400;
      server.siteCode = 'POSTAL_NOT_FOUND';
      final f = await _openForm(tester);
      await _fill(tester, f);
      await _primary(tester);
      await _typeEmail(tester, _email);
      await _typeCode(tester, '123456');
      expect(f.done, isNull);
      expect(f.c.phase.value, QuickPhase649.form);
      expect(find.byKey(const Key('need652_postal_unknown_msg')), findsOneWidget);
      // La personne corrige : le message s'efface.
      await tester.enterText(find.byKey(const Key('need649_postal')), '75012');
      await lotdSettle(tester);
      expect(find.text('On ne trouve pas ce code postal. Vérifie-le.'), findsNothing);
      await _finish(tester, f.c);
    });

    // 650 — le choix des dates passe par une feuille maison : ces deux cas
    // sont rejoués, et étendus à la garde à la journée et aux visites, dans
    // test/need650_test.dart (groupe « dates »).

    testWidgets('0 gardien prévenu : aucune promesse « dans l\'heure »', (tester) async {
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(Published649Screen(
        done: const Published649(
            postId: 'p', notified: 0, service: 'garde', accountCreated: true),
        statusReader: () async => AuthorizationStatus.notDetermined,
      )));
      await lotdSettle(tester);
      expect(find.textContaining("dans l'heure"), findsNothing);
      // 652 — 0 prévenu : on le dit honnêtement, et la 1re étape ne promet rien.
      expect(find.text('Dès qu\'une réponse arrive, tu es prévenu.'), findsOneWidget);
      expect(
          find.text('Pas encore de gardien près de chez toi. Ta demande reste en ligne et on te '
              'prévient dès qu\'un gardien postule.'),
          findsOneWidget);
      await _finish(tester);
    });

    testWidgets('fenêtre « position » retenue pendant « Demande publiée », rendue ensuite',
        (tester) async {
      final f = await _openForm(tester);
      await _fill(tester, f);
      await _primary(tester);
      await _typeEmail(tester, _email);
      await _typeCode(tester, '123456');
      expect(LocationService.deferPrompt649, isTrue);
      await tester.pumpWidget(lotdApp(Published649Screen(
        done: f.done!,
        statusReader: () async => AuthorizationStatus.authorized,
      )));
      await lotdSettle(tester);
      await tester.pumpWidget(lotdApp(const SizedBox()));
      await lotdSettle(tester);
      expect(LocationService.deferPrompt649, isFalse);
      await _finish(tester, f.c);
    });
  });

  // 649 — ZOE (4 fois à l'écran) : c'est le point bleu natif de la PawMap,
  // montée sous « Demande publiée », qui ouvrait la fenêtre « position ».
  group('point bleu natif de la carte retenu pendant « Demande publiée »', () {
    test('éteint tant que le drapeau est levé, rallumé dès qu\'il retombe', () {
      expect(pawNativeDotEnabled649(hasMe: false, debugOff: false, deferred: true), isFalse);
      expect(pawNativeDotEnabled649(hasMe: false, debugOff: false, deferred: false), isTrue);
      // Règles d'avant, inchangées : « Moi » posé (612) et sondes (625).
      expect(pawNativeDotEnabled649(hasMe: true, debugOff: false, deferred: false), isFalse);
      expect(pawNativeDotEnabled649(hasMe: false, debugOff: true, deferred: false), isFalse);
    });

    test('la carte est prévenue quand le drapeau change (elle se reconstruit)', () {
      final seen = <bool>[];
      void l() => seen.add(LocationService.deferPrompt649);
      LocationService.deferPrompt649Listenable.addListener(l);
      addTearDown(() {
        LocationService.deferPrompt649Listenable.removeListener(l);
        LocationService.deferPrompt649 = false;
      });
      LocationService.deferPrompt649 = true;
      LocationService.deferPrompt649 = false;
      expect(seen, <bool>[true, false]);
    });

    test('source : la carte lit le drapeau, l\'écoute, et redemande la position', () {
      final src = File('lib/views/map/paw_map_screen.dart').readAsStringSync();
      expect(RegExp(r'myLocationEnabled:\s*pawNativeDotEnabled649\(').hasMatch(src), isTrue);
      expect(src.contains('deferred: LocationService.deferPrompt649'), isTrue);
      expect(src.contains('deferPrompt649Listenable.addListener(_onDeferPrompt649)'), isTrue);
      expect(src.contains('deferPrompt649Listenable.removeListener(_onDeferPrompt649)'), isTrue);
      // Aucune autre carte de lib/ n'est montée sous cet écran avec le point
      // bleu allumé : les 2 autres sont des pages ouvertes à la demande (665 :
      // « Choisis ton adresse » ne l'allume qu'une fois la position accordée).
      final others = <String>[];
      for (final e in Directory('lib').listSync(recursive: true)) {
        if (e is! File || !e.path.endsWith('.dart')) continue;
        if (e.readAsLinesSync().any((l) =>
            !l.trimLeft().startsWith('//') &&
            RegExp(r'myLocationEnabled:\s*true').hasMatch(l))) {
          others.add(e.path.replaceAll('\\', '/').split('/').last);
        }
      }
      others.sort();
      expect(others, <String>[
        'fullscreen_map_screen.dart',
        'pets_map_screen.dart',
      ]);
    });
  });

  // 649 — ordre de Daniel du 29/11 (nuit) : « corrige ça aussi ».
  group('langue réelle et code postal étranger', () {
    test('langue de l\'app sur 2 lettres, version réduite fr|en à part', () {
      expect(appLocale649('es'), 'es');
      expect(appLocale649('ko'), 'ko');
      expect(appLocale649('pt_BR'), 'pt');
      expect(appLocale649('FR'), 'fr');
      expect(appLocale649(''), 'en');
      expect(appLocale649('7x'), 'en');
      expect(serverLang649('es'), 'en');
      expect(serverLang649('ko'), 'en');
      expect(serverLang649('fr'), 'fr');
    });

    test('code postal : la forme du pays du téléphone n\'est plus exigée', () {
      // Un Français à Seattle, un Américain à Londres, un Français à Lisbonne.
      expect(postalPlausible649('98101', 'FR'), isTrue);
      expect(postalPlausible649('SW1A 1AA', 'US'), isTrue);
      expect(postalPlausible649('1000-205', 'FR'), isTrue);
      expect(postalPlausible649('7501', 'FR'), isTrue);
      // Toujours refusés avant l'envoi.
      expect(postalPlausible649('75', 'FR'), isFalse);
      expect(postalPlausible649('00000', 'US'), isFalse);
      expect(postalPlausible649('0 0-0', ''), isFalse);
      expect(postalPlausible649('75_011', 'FR'), isFalse);
      expect(postalPlausible649('75011!', 'FR'), isFalse);
      expect(postalPlausible649('12345678901', 'FR'), isFalse);
      expect(missing649(animal: 'chien', start: _d1, end: _d1, postal: '98101', country: 'FR'),
          isNull);
    });

    for (final code in <String>['es', 'ko']) {
      testWidgets('app en « $code » : /send reçoit lang=$code, /ad-leads/site lang=en + appLocale=$code',
          (tester) async {
        await GetStorage().write(StorageKeys.languageCode, code);
        expect(LocalizationService.getCurrentLanguageCode(), code);
        final f = await _openForm(tester);
        await _fill(tester, f);
        await _primary(tester);
        await _typeEmail(tester, _email);
        final send = _calls('/auth/email-first/send').single;
        expect(send.body?['lang'], code);
        await _typeCode(tester, '123456');
        final site = _calls('/ad-leads/site').single;
        expect(site.body?['lang'], 'en');
        expect(site.body?['appLocale'], code);
        expect(f.done?.postId, 'p649');
        await _finish(tester, f.c);
      });
    }

    testWidgets('app en français : lang=fr des deux côtés, appLocale=fr', (tester) async {
      await GetStorage().write(StorageKeys.languageCode, 'fr');
      final f = await _openForm(tester);
      await _fill(tester, f);
      await _primary(tester);
      await _typeEmail(tester, _email);
      expect(_calls('/auth/email-first/send').single.body?['lang'], 'fr');
      await _typeCode(tester, '123456');
      final site = _calls('/ad-leads/site').single;
      expect(site.body?['lang'], 'fr');
      expect(site.body?['appLocale'], 'fr');
      await _finish(tester, f.c);
    });

    testWidgets('téléphone « France », code postal américain 98101 : l\'app ne bloque pas, il part tel quel',
        (tester) async {
      final f = await _openForm(tester, locale: const Locale('fr', 'FR'));
      await tester.tap(find.byKey(const Key('need649_animal_chien')));
      f.c.setDates(_d1, _d2);
      await tester.enterText(find.byKey(const Key('need649_postal')), '98101');
      await lotdSettle(tester);
      expect(postalPlausible649('98101', f.c.country), isTrue);
      await _primary(tester);
      expect(find.text('Ton code postal, pour trouver les gardiens près de chez toi'), findsNothing);
      expect(f.c.phase.value, QuickPhase649.account);
      await _typeEmail(tester, _email);
      await _typeCode(tester, '123456');
      final site = _calls('/ad-leads/site').single;
      expect(site.body?['postalCode'], '98101');
      expect(site.body?['country'], f.c.country);
      expect(f.done?.postId, 'p649');
      await _finish(tester, f.c);
    });

    testWidgets('code étranger introuvable partout (400 PLACE_REQUIRED) : retour au champ, message clair',
        (tester) async {
      server.siteStatus = 400;
      server.siteCode = 'PLACE_REQUIRED';
      final f = await _openForm(tester);
      await tester.tap(find.byKey(const Key('need649_animal_chien')));
      f.c.setDates(_d1, _d2);
      await tester.enterText(find.byKey(const Key('need649_postal')), '99999');
      await lotdSettle(tester);
      await _primary(tester);
      await _typeEmail(tester, _email);
      await _typeCode(tester, '123456');
      expect(f.done, isNull);
      expect(f.c.phase.value, QuickPhase649.form);
      expect(f.c.postalController.text, '99999');
      expect(find.byKey(const Key('need652_postal_unknown_msg')), findsOneWidget);
      await _finish(tester, f.c);
    });
  });
}
