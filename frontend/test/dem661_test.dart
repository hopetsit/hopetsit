// 661 (B — « Demande : 4 choses, pas plus », décisions de Daniel du 10/12/2026).
//
// Captures (rendu de test, vraies polices) :
//   DEM661_SHOT=<dossier> DEM661_SHOT_NAME=demande_publier_avant flutter test test/dem661_test.dart
import 'dart:async';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/home_controller.dart';
import 'package:hopetsit/controllers/publish_reservation_request_controller.dart';
import 'package:hopetsit/controllers/quick_request649.dart' show Published649;
import 'package:hopetsit/localization/v565/dem661_i18n.dart';
import 'package:hopetsit/localization/v565/roles677_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/services/supply_city600.dart';
import 'package:hopetsit/utils/publish_draft600.dart';
import 'package:hopetsit/views/guest/published649_screen.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/owner_main_card661.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';
import 'package:hopetsit/widgets/notif_nudge654.dart';
import 'package:hopetsit/widgets/owner_contact_todo661.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'home640_harness.dart';
import 'lotd_harness.dart';

String get _shots => Platform.environment['DEM661_SHOT'] ?? '';
String get _shotName => Platform.environment['DEM661_SHOT_NAME'] ?? 'demande_publier_apres';
const Key _kShot = Key('dem661_shot');

Future<void> _loadFonts() async {
  GoogleFonts.config.allowRuntimeFetching = false;
  await home640LoadIconFont();
  for (final fam in <String, List<String>>{
    'Inter': <String>['Regular', 'Medium', 'SemiBold', 'Bold', 'ExtraBold', 'Black'],
    'Poppins': <String>['Regular', 'Medium', 'SemiBold', 'Bold', 'ExtraBold'],
  }.entries) {
    const weights = <String, String>{
      'Regular': 'regular', 'Medium': '500', 'SemiBold': '600', 'Bold': '700', 'ExtraBold': '800', 'Black': '900',
    };
    for (final face in fam.value) {
      final f = File('assets/fonts/${fam.key}-$face.ttf');
      if (!f.existsSync()) continue;
      final bytes = f.readAsBytesSync();
      for (final name in <String>['${fam.key}_${weights[face]}', '${fam.key}_${weights[face]}italic', fam.key]) {
        await (FontLoader(name)..addFont(Future<ByteData>.value(ByteData.view(bytes.buffer)))).load();
      }
    }
  }
}

Future<void> _shotOf(WidgetTester tester, Finder f, String name) async {
  if (_shots.isEmpty) return;
  final RenderRepaintBoundary b = tester.renderObject(f) as RenderRepaintBoundary;
  debugDisableShadows = false;
  b.markNeedsPaint();
  await tester.pump();
  try {
    await tester.runAsync(() async {
      final ui.Image img = await b.toImage(pixelRatio: 2);
      final data = await img.toByteData(format: ui.ImageByteFormat.png);
      Directory(_shots).createSync(recursive: true);
      File('$_shots/$name.png').writeAsBytesSync(data!.buffer.asUint8List());
    });
  } finally {
    debugDisableShadows = true;
    b.markNeedsPaint();
    await tester.pump();
  }
}


const List<String> _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const Map<String, Locale> _locales = <String, Locale>{
  'fr': Locale('fr', 'FR'), 'en': Locale('en', 'US'), 'es': Locale('es', 'ES'),
  'de': Locale('de', 'DE'), 'it': Locale('it', 'IT'), 'pt': Locale('pt', 'PT'),
  'ko': Locale('ko', 'KR'), 'ja': Locale('ja', 'JP'), 'pl': Locale('pl', 'PL'),
};

Finder _k(String k) => find.byKey(Key(k), skipOffstage: false);

/// Appuis comptés entre « Publier une demande » et le retour à l'accueil.
int _taps = 0;
Object? _result;

/// Les listes « près de moi » ne répondent jamais.
class _Stuck668 extends HomeController {
  @override
  // ignore: must_call_super
  void onInit() {}
  @override
  Future<void> reloadNearby664() => Completer<void>().future;
}

/// Accueil factice : son bouton ouvre le formulaire (1er appui compté) et
/// garde ce que le formulaire rend.
class _Home extends StatelessWidget {
  const _Home();
  @override
  Widget build(BuildContext context) => Scaffold(
        body: Center(
          child: TextButton(
            key: const Key('home_publish'),
            onPressed: () async {
              _result = await Get.to(() => const PublishReservationRequestScreen());
            },
            child: const Text('Publier une demande'),
          ),
        ),
      );
}

Future<void> _tap(WidgetTester t, Finder f) async {
  await t.ensureVisible(f);
  await lotdSettle(t, frames: 1);
  await t.tap(f);
  _taps++;
  await lotdSettle(t, frames: 2);
}

/// Réponse du faux serveur : POST /posts → demande créée, 7 prévenus.
void _serve({int? notified = 7}) {
  lotdResponder = (req) {
    if (req.method == 'POST' && req.url.path.endsWith('/posts')) {
      return <String, dynamic>{
        'post': <String, dynamic>{'id': 'p-new', 'postType': 'request'},
        if (notified != null) 'notified': notified,
      };
    }
    return const <String, dynamic>{};
  };
}

Future<void> _openFromHome(WidgetTester t, {double width = 393, double height = 852, Locale? locale}) async {
  lotdPhone(t, width: width, height: height);
  await t.pumpWidget(RepaintBoundary(
    key: _kShot,
    child: lotdApp(const _Home(), locale: locale ?? const Locale('fr', 'FR')),
  ));
  await lotdSettle(t, frames: 1);
  _taps = 0;
  await _tap(t, find.byKey(const Key('home_publish')));
  await lotdSettle(t, frames: 4);
}

PublishReservationRequestController get _c => Get.find<PublishReservationRequestController>();

/// Toutes les chaînes affichées ; une CLÉ brute (« dem661_day ») est un défaut.
List<String> _rawKeys(WidgetTester t) {
  final re = RegExp(r'^[a-z][a-z0-9]*_[a-z0-9_]+$');
  final out = <String>[];
  for (final e in find.byType(Text, skipOffstage: false).evaluate()) {
    final w = e.widget as Text;
    final v = w.data ?? w.textSpan?.toPlainText() ?? '';
    if (re.hasMatch(v.trim())) out.add(v);
  }
  return out;
}

void main() {
  setUpAll(() async {
    for (final l in _langs) {
      await initializeDateFormatting(l);
    }
    await _loadFonts();
  });
  setUp(() async {
    await lotdSetUp(role: 'owner');
    resetSupplyCache600();
    clearPublishDraft600();
    _result = null;
    ownerReach655.clear();
    ownerReachSummary655.value = null;
    ownerReachLoaded655.value = false;
    NotifNudge654.forceNextOwner661 = false;
    PublishReservationRequestController.direct661 = true;
    // L'app réelle (service de notifications présent) : avant 661, c'est là
    // que l'écran « Demande publiée » s'ouvrait.
    PublishReservationRequestController.publishedScreenOverride649 = true;
  });
  tearDown(() async {
    PublishReservationRequestController.publishedScreenOverride649 = null;
    PublishReservationRequestController.contactAfterPublish661 = _defaultContactAfter;
    await Get.deleteAll(force: true);
    Get.reset();
  });

  group('textes 661', () {
    test('9 langues, mêmes clés, aucune vide, {what} / {n} gardés, paquet branché (il prime)', () {
      expect(dem661I18n.keys.toSet(), _langs.toSet());
      final keys = dem661I18n['fr']!.keys.toSet();
      for (final l in _langs) {
        final m = dem661I18n[l]!;
        expect(m.keys.toSet(), keys, reason: l);
        for (final k in keys) {
          expect(m[k]!.trim(), isNotEmpty, reason: '$l $k');
          for (final ph in <String>['{what}', '{n}']) {
            if (dem661I18n['fr']![k]!.contains(ph)) expect(m[k], contains(ph), reason: '$l $k $ph');
          }
          // 677 — les noms de rôle unifiés (roles677, ZOE) recouvrent quelques clés, exprès.
          expect(v565For(l)[k], roles677I18n[l]![k] ?? m[k], reason: 'paquet branché ($l $k)');
        }
      }
    });

    test('« Chacun te propose son prix » n\'apparaît plus quand le prix est fixé', () {
      Get.addTranslations(<String, Map<String, String>>{'fr': v565For('fr')});
      Get.locale = const Locale('fr');
      const base = Published649(postId: 'p', notified: 5, service: 'garde', accountCreated: false);
      expect(step1Key652(base), 'need652_step1');
      const fixed = Published649(
          postId: 'p', notified: 5, service: 'garde', accountCreated: false, priceFixed: true);
      expect(step1Key652(fixed), 'dem661_step1_fixed');
      expect('dem661_step1_fixed'.tr, contains('ton prix'));
    });
  });

  group('demande en 4 choses', () {
    testWidgets('animal + service + jour + prix SEULEMENT : publiée, sans heure, sans téléphone ni '
        'adresse, retour DIRECT à l\'accueil (pas d\'écran « Demande publiée »)', (t) async {
      _serve();
      final contactAsked = <String>[];
      PublishReservationRequestController.contactAfterPublish661 = () async => contactAsked.add('after');
      await _openFromHome(t);
      expect(t.takeException(), isNull);
      // Aucune heure, aucun lieu à choisir : seulement les 4 choses.
      await _tap(t, _k('neo600_species_dog'));
      await _tap(t, _k('dates620_service_pet_sitting'));
      expect(_c.serviceLocation.value, 'at_sitter', reason: 'garde : lieu par défaut, jamais bloquant');
      expect(_c.startTime.value, isNull, reason: 'plus d\'heure posée d\'office');
      await _tap(t, _k('dem661_day_start'));
      await _tap(t, find.text('OK')); // le jour proposé (aujourd'hui) : appui « OK »
      expect(_c.startDate.value, isNotNull);
      expect(_c.endDate.value, isNotNull, reason: 'garde : la fin suit (le lendemain)');
      await _tap(t, _k('budget587_field'));
      await t.enterText(_k('budget587_field'), '40');
      await lotdSettle(t, frames: 2);
      expect(_k('price661_recap'), findsOneWidget, reason: 'Prix / Frais / Total toujours là');
      expect(_c.firstMissingField, isNull, reason: 'ville du profil : tout est prêt');
      expect(find.text('Tout est prêt'), findsOneWidget);
      expect(find.text('Ajouter des précisions (facultatif)'), findsOneWidget);
      final before = lotdRequests.length;
      await _tap(t, _k('dem661_publish'));
      await lotdSettle(t, frames: 6);
      expect(t.takeException(), isNull);

      // Aucune feuille téléphone / adresse avant la publication.
      final sentIdx = lotdRequests.indexWhere((r) => r.method == 'POST' && r.path.endsWith('/posts'));
      expect(sentIdx, greaterThanOrEqualTo(before), reason: 'la demande est partie au premier appui');
      expect(lotdRequests.sublist(before, sentIdx).where((r) => r.path.contains('/users/me/profile')), isEmpty);
      expect(find.text('Complète tes coordonnées'), findsNothing);
      final sent = lotdRequests[sentIdx].body!;
      expect(sent['dayOnly'], isTrue, reason: '« dans la journée »');
      expect(sent['startDate'], endsWith('T00:00:00.000Z'));
      expect(sent['startDay'], isNotEmpty);
      expect(sent.containsKey('timeFrom') ? sent['timeFrom'] : '', isEmpty);
      expect(sent['budget'], 40);
      expect(sent['ownerPriceFixed'], isTrue);
      expect(sent['serviceLocation'], 'at_sitter');

      // Accueil directement, sans l'écran « Demande publiée ».
      expect(find.byType(PublishReservationRequestScreen), findsNothing);
      expect(find.byType(Published649Screen), findsNothing);
      expect(_result, PublishReservationRequestController.kPublishedResult600);
      expect(find.byKey(const Key('home_publish')), findsOneWidget);
      // Carte de l'accueil à jour sans rafraîchir : la demande, ses 7 prévenus.
      expect(ownerReach655['p-new']?.notified, 7);
      expect(ownerReachLoaded655.value, isTrue);
      expect(heroReachLine655(ownerReach655, loaded: true, summary: ownerReachSummary655.value),
          startsWith('7 '));
      expect(ownerMainPick661(hasTodo: false, needsSetup: false, hasFollow: false,
          hasOpenRequest: ownerReach655.values.any((r) => r.open)), OwnerMain661.openRequest);
      // La question des notifications est reposée sur l'accueil.
      expect(NotifNudge654.forceNextOwner661, isTrue);
      // Téléphone / adresse proposés APRÈS (sans bloquer).
      await t.pump(const Duration(seconds: 1));
      expect(contactAsked, <String>['after']);
      // Appuis : « Publier une demande », chien, garde, jour, OK, prix, « Publier ».
      expect(_taps, 7, reason: 'AVANT (ZOE, simulateur) : 16 appuis + 4 saisies');
      // ignore: avoid_print
      print('APPUIS 661 (garde) = $_taps');
    });

    testWidgets('668 : une liste « près de moi » muette ne retient pas la publication', (t) async {
      _serve();
      PublishReservationRequestController.contactAfterPublish661 = () async {};
      Get.put<HomeController>(_Stuck668(), permanent: true);
      await _openFromHome(t);
      await _tap(t, _k('neo600_species_dog'));
      await _tap(t, _k('dates620_service_pet_sitting'));
      await _tap(t, _k('dem661_day_start'));
      await _tap(t, find.text('OK'));
      _c.budgetController.text = '40';
      _c.onBudgetChanged('40');
      await lotdSettle(t, frames: 2);
      await _tap(t, _k('dem661_publish'));
      await lotdSettle(t, frames: 8);
      expect(find.byType(PublishReservationRequestScreen), findsNothing);
      expect(_result, PublishReservationRequestController.kPublishedResult600);
    });

    // 668 (accord de Daniel du 18/12) — le serveur dit OÙ est la demande : l'écran « Demande publiée » montre les
    // gardiens les plus proches de CE lieu ; l'accueil est déjà à jour dessous ; coordonnées proposées à la fermeture.
    testWidgets('668 : lieu connu → les plus proches de la demande, puis l\'accueil et les coordonnées', (t) async {
      lotdResponder = (req) {
        if (req.method == 'POST' && req.url.path.endsWith('/posts')) {
          return <String, dynamic>{
            'post': <String, dynamic>{'id': 'p-new', 'location': <String, dynamic>{'city': 'Paris', 'lat': 48.87, 'lng': 2.31}},
            'notified': 7,
          };
        }
        if (req.url.path.endsWith('/sitters/nearby')) {
          return <String, dynamic>{'sitters': <dynamic>[<String, dynamic>{'id': 's1', 'name': 'Léa B.', 'dailyRate': 20, 'distance': '1.00'}]};
        }
        return const <String, dynamic>{};
      };
      final contactAsked = <String>[];
      PublishReservationRequestController.contactAfterPublish661 = () async => contactAsked.add('after');
      await _openFromHome(t);
      await _tap(t, _k('neo600_species_dog'));
      await _tap(t, _k('dates620_service_pet_sitting'));
      await _tap(t, _k('dem661_day_start'));
      await _tap(t, find.text('OK'));
      _c.budgetController.text = '40';
      _c.onBudgetChanged('40');
      await lotdSettle(t, frames: 2);
      await _tap(t, _k('dem661_publish'));
      await lotdSettle(t, frames: 12);
      expect(find.byType(Published649Screen), findsOneWidget);
      expect(_result, PublishReservationRequestController.kPublishedResult600);
      expect(ownerReach655['p-new']?.notified, 7);
      expect(lotdRequests.singleWhere((r) => r.path.endsWith('/sitters/nearby')).query['lat'], '48.87');
      expect(_k('near668_s1'), findsOneWidget);
      expect(contactAsked, isEmpty, reason: 'rien par-dessus cet écran');
      Get.back<void>();
      await lotdSettle(t, frames: 4);
      expect(find.byKey(const Key('home_publish')), findsOneWidget);
      expect(contactAsked, <String>['after']);
    });

    // 663 (Daniel, 12/12) — promenade : Jour / Heure de départ / Durée ; l'heure n'est plus facultative.
    testWidgets('promenade : durée et lieu déjà choisis ; jour puis heure de départ (663), vraie heure envoyée',
        (t) async {
      _serve();
      PublishReservationRequestController.contactAfterPublish661 = () async {};
      await _openFromHome(t);
      await _tap(t, _k('neo600_species_dog'));
      await _tap(t, _k('dates620_service_dog_walking'));
      expect(_c.selectedDuration.value, '60');
      expect(_c.serviceLocation.value, 'pickup');
      expect(_k('dem661_place_line'), findsOneWidget);
      expect(_k('dem661_set_hour'), findsNothing, reason: '663 : plus de « dans la journée » pour une promenade');
      _c.setWalkDate663(DateTime.now().add(const Duration(days: 2)));
      expect(_c.missingAll661, contains('walkTime'));
      _c.setWalkTime663(const TimeOfDay(hour: 10, minute: 0));
      expect(_c.endTime.value, const TimeOfDay(hour: 11, minute: 0), reason: 'fin = départ + 1 h');
      _c.budgetController.text = '12';
      _c.onBudgetChanged('12');
      await lotdSettle(t, frames: 2);
      await _tap(t, _k('dem661_publish'));
      await lotdSettle(t, frames: 6);
      final sent = lotdRequests.lastWhere((r) => r.method == 'POST' && r.path.endsWith('/posts')).body!;
      expect(sent['dayOnly'], isFalse);
      expect(sent['walkDurationMinutes'], 60);
      expect(DateTime.parse(sent['endDate'] as String).difference(DateTime.parse(sent['startDate'] as String)),
          const Duration(hours: 1));
      expect(find.byType(Published649Screen), findsNothing);
    });

    testWidgets('heure précisée : vraie heure envoyée (dayOnly false)', (t) async {
      _serve();
      PublishReservationRequestController.contactAfterPublish661 = () async {};
      await _openFromHome(t);
      await _tap(t, _k('neo600_species_cat'));
      await _tap(t, _k('dates620_service_day_care'));
      final d = DateTime.now().add(const Duration(days: 3));
      _c.startDate.value = DateTime(d.year, d.month, d.day);
      _c.onDatesChanged();
      _c.startTime.value = const TimeOfDay(hour: 9, minute: 30);
      _c.endTime.value = const TimeOfDay(hour: 18, minute: 0);
      _c.budgetController.text = '30';
      _c.onBudgetChanged('30');
      await lotdSettle(t, frames: 2);
      expect(_k('dem661_hours'), findsOneWidget);
      await _c.submit();
      await lotdSettle(t, frames: 4);
      final sent = lotdRequests.lastWhere((r) => r.method == 'POST' && r.path.endsWith('/posts')).body!;
      expect(sent['dayOnly'], isFalse);
      expect(sent['timeFrom'], '09:30');
      expect(sent['timeTo'], '18:00');
    });

    testWidgets('oublis : TOUS signalés d\'un coup, rien ne part', (t) async {
      _serve();
      await _openFromHome(t);
      expect(find.text("Il manque : l'animal, le service, la date, le prix"), findsOneWidget);
      await _tap(t, _k('dem661_publish'));
      expect(_c.triedSubmit661.value, isTrue);
      expect(_c.missingAll661, containsAll(<String>['species', 'serviceType', 'startDate', 'price']));
      expect(_c.missingHint661, "Il manque : l'animal, le service, la date, le prix");
      expect(lotdRequests.where((r) => r.method == 'POST' && r.path.endsWith('/posts')), isEmpty);
      expect(find.byType(PublishReservationRequestScreen), findsOneWidget);
      // Le prix reste obligatoire ; « Modifier » et la PawMap n'en dépendent pas.
      await _tap(t, _k('neo600_species_dog'));
      await _tap(t, _k('dates620_service_pet_sitting'));
      _c.startDate.value = DateTime.now().add(const Duration(days: 1));
      _c.onDatesChanged();
      await lotdSettle(t, frames: 2);
      expect(_c.missingAll661, <String>['price']);
      expect(find.text('Il manque : le prix'), findsOneWidget);
      expect(_k('dem661_pay_later'), findsOneWidget, reason: '« Tu ne paies qu\'après… » dans la barre');
    });

    testWidgets('un seul animal enregistré : déjà coché', (t) async {
      lotdResponder = (req) {
        if (req.method == 'GET' && req.url.path.contains('/pets')) {
          return <String, dynamic>{
            'pets': <Map<String, dynamic>>[
              <String, dynamic>{'id': 'pet1', '_id': 'pet1', 'petName': 'Rex', 'category': 'dog'},
            ],
          };
        }
        return const <String, dynamic>{};
      };
      await _openFromHome(t);
      expect(_c.myPets.length, 1);
      expect(_c.selectedPetIds, <String>['pet1']);
      expect(_c.stepPetsDone, isTrue);
    });

    testWidgets('garde : le dernier lieu choisi est repris', (t) async {
      await GetStorage().write(PublishReservationRequestController.kLastSittingPlaceKey661, 'at_owner');
      await _openFromHome(t);
      await _tap(t, _k('dates620_service_pet_sitting'));
      expect(_c.serviceLocation.value, 'at_owner');
      await _tap(t, _k('dem661_place_change'));
      await _tap(t, _k('svc587_opt_at_sitter'));
      expect(GetStorage().read(PublishReservationRequestController.kLastSittingPlaceKey661), 'at_sitter');
    });
  });

  group('téléphone + adresse avant le rendez-vous', () {
    test('carte « À faire » de la fiche : tant qu\'ils manquent et que la réservation vit', () {
      expect(ownerContactTodoVisible661(hasContactInfo: false, status: 'paid'), isTrue);
      expect(ownerContactTodoVisible661(hasContactInfo: false, status: 'accepted'), isTrue);
      expect(ownerContactTodoVisible661(hasContactInfo: true, status: 'paid'), isFalse);
      expect(ownerContactTodoVisible661(hasContactInfo: false, status: 'cancelled'), isFalse);
      expect(ownerContactTodoVisible661(hasContactInfo: false, status: 'completed'), isFalse);
      expect(ownerContactTodoVisible661(hasContactInfo: false, status: 'rejected'), isFalse);
    });

    test('le rappel de notifications de l\'accueil passe outre les 24 h une fois', () {
      expect(notifNudgeVisible654(role: 'owner', needsPermission: true, hasOpenRequest: true,
          lastShownMs: DateTime.now().millisecondsSinceEpoch), isFalse);
      expect(notifNudgeVisible654(role: 'owner', needsPermission: true, hasOpenRequest: true,
          lastShownMs: null), isTrue);
    });
  });

  group('9 langues × 320 px × texte ×1,5', () {
    for (final l in _langs) {
      testWidgets('$l : aucun débordement, bouton visible, aucune clé brute', (t) async {
        t.platformDispatcher.textScaleFactorTestValue = 1.5;
        addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
        await _openFromHome(t, width: 320, height: 568, locale: _locales[l]);
        expect(t.takeException(), isNull);
        if (l == 'fr') await _shotOf(t, find.byKey(_kShot), '${_shotName}_320_texte150');
        // État chargé : promenade, heure ouverte, oublis marqués, précisions dépliées.
        await _tap(t, _k('dates620_service_dog_walking'));
        await _tap(t, _k('form663_today')); // 663 — Jour / Heure de départ / Durée
        await _tap(t, _k('dem661_publish'));
        await _tap(t, _k('dem661_more'));
        expect(t.takeException(), isNull, reason: 'aucun débordement ($l)');
        final btn = t.getRect(_k('dem661_publish'));
        expect(btn.bottom, lessThanOrEqualTo(568));
        expect(btn.top, greaterThan(300), reason: 'collé en bas, toujours visible');
        expect(_rawKeys(t), isEmpty, reason: 'clé brute ($l)');
      });
    }
  });

  testWidgets('mode sombre : l\'écran se construit, bouton visible', (t) async {
    lotdPhone(t);
    await t.pumpWidget(lotdApp(const _Home(), brightness: Brightness.dark));
    await lotdSettle(t, frames: 1);
    await t.tap(find.byKey(const Key('home_publish')));
    await lotdSettle(t, frames: 4);
    await t.tap(_k('dates620_service_pet_sitting'));
    await t.tap(_k('dem661_more'));
    await lotdSettle(t, frames: 3);
    expect(t.takeException(), isNull);
    expect(_k('dem661_publish'), findsOneWidget);
  });

  testWidgets('capture de l\'écran « Publier ma demande » (iPhone standard)', (t) async {
    await _openFromHome(t);
    expect(t.takeException(), isNull);
    await _shotOf(t, find.byKey(_kShot), _shotName);
    // Rempli : chien, garde, jours, prix (Prix / Frais / Total) — tout tient
    // sans défiler, le bouton en bas.
    await _tap(t, _k('neo600_species_dog'));
    await _tap(t, _k('dates620_service_pet_sitting'));
    _c.startDate.value = DateTime(2026, 12, 19);
    _c.onDatesChanged();
    _c.budgetController.text = '40';
    _c.onBudgetChanged('40');
    await lotdSettle(t, frames: 3);
    FocusManager.instance.primaryFocus?.unfocus();
    await lotdSettle(t, frames: 2);
    await _shotOf(t, find.byKey(_kShot), '${_shotName}_rempli');
    // 662 (PAM) — la page est désormais aérée (une question par carte, aide
    // d'une ligne, exemples de prix) : le total n'est plus forcé dans le
    // premier écran, mais il se montre ENTIER au-dessus de la barre « Publier »
    // dès qu'on y arrive (champ du prix : scrollPadding 240).
    await t.ensureVisible(_k('price661_recap'));
    await lotdSettle(t, frames: 2);
    expect(t.getRect(_k('price661_recap')).bottom,
        lessThanOrEqualTo(t.getRect(_k('neo610_missing_tap')).top),
        reason: 'le total est visible au-dessus de la barre « Publier »');
  });
}

final Future<void> Function() _defaultContactAfter = PublishReservationRequestController.contactAfterPublish661;
