// v587 (point 8 de Daniel) — « Publier une annonce » : le choix du LIEU
// apparaît pour CHAQUE type de service, avec les bonnes options, et il part
// au serveur.
//   garde multi-jours / garderie de jour : Chez moi / Chez le gardien
//   promenade : Récupérer chez moi / Point de rendez-vous (+ adresse)
//   visites : chez moi, fixé
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/publish_reservation_request_controller.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/publish587_i18n.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/utils/service_location587.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';

import 'lotd_harness.dart';

Finder _k(String k) => find.byKey(Key(k), skipOffstage: false);

Future<PublishReservationRequestController> _open(
    WidgetTester tester, String service, {Locale locale = const Locale('fr', 'FR')}) async {
  lotdPhone(tester);
  await tester.pumpWidget(lotdApp(
    PublishReservationRequestScreen(initialServiceType: service),
    locale: locale,
  ));
  await lotdSettle(tester);
  // 661 (B) — le lieu a une valeur par défaut et se change en un appui
  // (« Changer ») : on ouvre le choix complet, objet de ces tests.
  final c = Get.find<PublishReservationRequestController>();
  c.placeOpen661.value = true;
  await lotdSettle(tester, frames: 2);
  return c;
}

Future<void> _tap(WidgetTester tester, String key) async {
  await tester.ensureVisible(_k(key));
  await lotdSettle(tester, frames: 2);
  await tester.tap(_k(key));
  await lotdSettle(tester, frames: 2);
}

void main() {
  // 661 (B) — ces tests visent d'autres règles que le prix obligatoire et le
  // repli des précisions (prouvés par test/dem661_test.dart) : prix
  // facultatif et précisions dépliées ici.
  setUp(() {
    PublishReservationRequestController.priceRequired661 = false;
    PublishReservationRequestController.moreOpenDefault661 = true;
  });
  tearDown(() {
    PublishReservationRequestController.priceRequired661 = true;
    PublishReservationRequestController.moreOpenDefault661 = false;
  });

  setUp(() async {
    await lotdSetUp(role: 'owner');
    lotdRequests.clear();
  });
  tearDown(() async {
    await Get.deleteAll(force: true);
    Get.reset();
  });

  for (final svc in <String>['pet_sitting', 'day_care']) {
    testWidgets('$svc : « Chez moi » / « Chez le gardien », choisi par défaut (661), changé en un appui', (tester) async {
      final c = await _open(tester, svc);
      expect(_k('svc587_title'), findsOneWidget);
      expect(find.text('Où se passe la garde ?', skipOffstage: false), findsOneWidget);
      expect(_k('svc587_opt_at_owner'), findsOneWidget);
      expect(_k('svc587_opt_at_sitter'), findsOneWidget);
      expect(_k('svc587_opt_pickup'), findsNothing);
      expect(_k('svc587_opt_both'), findsNothing);
      // 661 (B, Daniel) — plus de blocage « choisis le lieu » : une valeur par
      // défaut (dernier choix, sinon « chez le gardien »), modifiable.
      expect(c.serviceLocation.value, 'at_sitter');
      expect(c.serviceLocationDone, isTrue);
      await _tap(tester, 'svc587_opt_at_owner');
      expect(c.serviceLocationToSend, 'at_owner');
      await _tap(tester, 'svc587_opt_at_sitter');
      expect(c.serviceLocation.value, 'at_sitter');
      expect(c.serviceLocationToSend, 'at_sitter');
      expect(c.stepServiceDone, isTrue);
    });
  }

  testWidgets('promenade : « Récupérer chez moi » / « Point de rendez-vous » + adresse', (tester) async {
    final c = await _open(tester, 'dog_walking');
    expect(find.text('Où commence la promenade ?', skipOffstage: false), findsOneWidget);
    expect(_k('svc587_opt_pickup'), findsOneWidget);
    expect(_k('svc587_opt_meeting_point'), findsOneWidget);
    expect(_k('svc587_opt_at_sitter'), findsNothing);
    expect(_k('svc587_meeting_field'), findsNothing);

    await _tap(tester, 'svc587_opt_meeting_point');
    expect(_k('svc587_meeting_field'), findsOneWidget);
    expect(c.serviceLocationDone, isFalse, reason: 'adresse du rendez-vous requise');
    await tester.enterText(_k('svc587_meeting_field'), 'Parc Monceau');
    await lotdSettle(tester, frames: 2);
    expect(c.meetingPointText.value, 'Parc Monceau');
    expect(c.serviceLocationDone, isTrue);

    await _tap(tester, 'svc587_opt_pickup');
    expect(c.serviceLocationToSend, 'pickup');
    expect(_k('svc587_meeting_field'), findsNothing);
  });

  testWidgets('changer de service vide un lieu qui ne va plus', (tester) async {
    final c = await _open(tester, 'day_care');
    await _tap(tester, 'svc587_opt_at_owner');
    c.selectServiceType('pet_sitting');
    expect(c.serviceLocation.value, 'at_owner', reason: 'garderie → garde : le choix tient');
    c.selectServiceType('dog_walking');
    // 661 (B) — le lieu de garde ne va plus : remplacé par le défaut de la
    // promenade (on vient chercher l'animal), jamais vide.
    expect(c.serviceLocation.value, 'pickup');
  });

  for (final lang in <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
    testWidgets('$lang : question et options traduites, sans débordement (375 dp)', (tester) async {
      lotdPhone(tester, width: 375);
      await tester.pumpWidget(lotdApp(
        const PublishReservationRequestScreen(initialServiceType: 'dog_walking'),
        locale: Locale(lang),
      ));
      await lotdSettle(tester);
      Get.find<PublishReservationRequestController>().placeOpen661.value = true; // 661
      await lotdSettle(tester, frames: 2);
      expect(find.text(publish587I18n[lang]!['svc587_title_walk']!, skipOffstage: false), findsOneWidget);
      expect(find.text(publish587I18n[lang]!['svc587_opt_meeting']!, skipOffstage: false), findsOneWidget);
      expect(find.text(publish587I18n[lang]!['svc587_opt_pickup']!, skipOffstage: false), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }

  test('le lieu et le point de rendez-vous partent au serveur', () async {
    await Get.find<OwnerRepository>().createReservationRequest(
      body: 'Promenade de Rex',
      startDate: DateTime(2026, 10, 1, 9),
      endDate: DateTime(2026, 10, 1, 10),
      serviceTypes: const <String>['dog_walking'],
      petIds: const <String>['pet1'],
      city: 'Zone test',
      lat: -35,
      lng: -30,
      serviceLocation: 'meeting_point',
      meetingPoint: '  Parc Monceau ',
    );
    final sent = lotdRequests.lastWhere((r) => r.method == 'POST');
    expect(sent.body!['serviceLocation'], 'meeting_point');
    expect(sent.body!['meetingPoint'], 'Parc Monceau');
  });

  group('règle commune (formulaire + affichage)', () {
    test('familles et options par service', () {
      expect(serviceLocationOptions('pet_sitting').map((o) => o.value), <String>['at_owner', 'at_sitter']);
      expect(serviceLocationOptions('house_sitting').map((o) => o.value), <String>['at_owner', 'at_sitter']);
      expect(serviceLocationOptions('day_care').map((o) => o.value), <String>['at_owner', 'at_sitter']);
      expect(serviceLocationOptions('dog_walking').map((o) => o.value), <String>['pickup', 'meeting_point']);
      expect(serviceLocationOptions('home_visit').map((o) => o.value), <String>['at_owner']);
      expect(serviceLocationOptions('pet_sitting', current: 'both').map((o) => o.value),
          contains('both'), reason: 'ancienne annonce « Les deux » modifiable');
    });

    test('libellés neutres, lus par les deux parties', () {
      Get.addTranslations(AppTranslations().keys);
      Get.locale = const Locale('fr', 'FR');
      expect(serviceLocationDisplay('at_owner'), 'Chez le propriétaire');
      expect(serviceLocationDisplay('at_sitter'), 'Chez le gardien');
      expect(serviceLocationDisplay('pickup'), 'Prise en charge au domicile');
      expect(serviceLocationDisplay('meeting_point', meetingPoint: 'Parc Monceau'),
          'Point de rendez-vous · Parc Monceau');
      expect(serviceLocationDisplay(''), '');
      expect(serviceLocationDisplay('inconnu'), '');
    });

    test('9 langues, mêmes clés partout', () {
      final ref = publish587I18n['en']!.keys.toSet();
      for (final lang in <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
        expect(publish587I18n[lang]!.keys.toSet(), ref, reason: lang);
        expect(publish587I18n[lang]!.values.where((v) => v.trim().isEmpty), isEmpty, reason: lang);
      }
    });
  });

  test('candidature : le lieu recopié par le serveur est lu (feuille des candidats)', () {
    final a = ApplicationModel.fromJson(<String, dynamic>{
      'id': 'a1', 'status': 'pending', 'postId': 'p1',
      'serviceLocation': 'meeting_point', 'meetingPoint': 'Parc Monceau',
    });
    expect(a.serviceLocation, 'meeting_point');
    expect(a.meetingPoint, 'Parc Monceau');
    final old = ApplicationModel.fromJson(<String, dynamic>{'id': 'a2'});
    expect(old.serviceLocation, '');
    expect(serviceLocationDisplay(old.serviceLocation), '');
  });
}
