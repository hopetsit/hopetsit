// 661 (Daniel, 09/12 — point 4, règles b, d, e) — accueil propriétaire à UNE
// carte principale + carte « À faire » réutilisable.
//
//   1. logique pure : priorité de la carte, étape de profil, « À faire » ;
//   2. 9 langues : clés présentes, placeholders gardés, paquet branché ;
//   3. composant : chaque état × 9 langues × 320 dp × texte ×1,5 → un seul
//      bouton, le BON libellé, rien qui déborde, cible ≥ 48 dp ;
//   4. vrai écran (faux serveur) : une seule carte prioritaire, plus aucun
//      bandeau visible au-dessus, le bon bouton selon l'état, 320 dp ×1,5.
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/localization/v565/home661_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/services/open_on_prefs_3110.dart';
import 'package:hopetsit/utils/profile_completion.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/pet_owner/home/home_screen.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/owner_main_card661.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';
import 'package:hopetsit/widgets/home_quick_action_bar.dart';
import 'package:hopetsit/widgets/todo_card661.dart';
import 'package:hopetsit/views/profile/widgets/my_profiles_card.dart';

import 'cand655_harness.dart';
import 'home640_harness.dart';
import 'lotd_harness.dart';
import 'zoe676i_dates.dart';

const List<Locale> kLocales = <Locale>[
  Locale('fr', 'FR'),
  Locale('en', 'US'),
  Locale('es', 'ES'),
  Locale('de', 'DE'),
  Locale('it', 'IT'),
  Locale('pt', 'PT'),
  Locale('ko', 'KR'),
  Locale('ja', 'JP'),
  Locale('pl', 'PL'),
];

/// 676 (lot I) — midi aujourd'hui ; la réservation [_booking] est 17 jours plus tard (comme 10 → 27 déc. 2026).
final DateTime _now = aVenir676i(jours: 0, heure: 12);

Map<String, dynamic> _booking(String id,
        {String status = 'agreed', String pay = 'pending', double total = 8}) =>
    <String, dynamic>{
      'id': id,
      'status': status,
      'paymentStatus': pay,
      'date': '${jour676i(aVenir676i(jours: 17))}T10:00:00.000Z',
      'startDate': '${jour676i(aVenir676i(jours: 17))}T10:00:00.000Z',
      'endDate': '${jour676i(aVenir676i(jours: 17))}T11:00:00.000Z',
      'timeSlot': '10:00',
      'petName': 'Rex',
      'serviceType': 'dog_walking',
      'sitter': <String, dynamic>{'id': 's-$id', 'name': 'Nora Lambert', 'currency': 'EUR'},
      'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille Durand'},
      'totalAmount': total,
      'pricing': <String, dynamic>{'totalPrice': total, 'currency': 'EUR'},
    };

Map<String, dynamic> _app(String id, String name, {String postId = 'p2', int minutesAgo = 0}) =>
    <String, dynamic>{
      'id': id,
      'postId': postId,
      'status': 'pending',
      'petName': 'Rex',
      'startDate': cetteAnnee676i('12-25'),
      'endDate': cetteAnnee676i('12-28'),
      'createdAt': DateTime.now().toUtc().subtract(Duration(minutes: minutesAgo)).toIso8601String(),
      'description': '',
      'sitter': <String, dynamic>{'id': 's-$id', 'name': name, 'currency': 'EUR', 'rating': 0, 'reviewsCount': 0},
      'pricing': <String, dynamic>{'totalPrice': 96, 'appliedRate': 30, 'unit': 'day', 'currency': 'EUR'},
    };

List<Map<String, dynamic>> _threeApps() => <Map<String, dynamic>>[
      _app('c1', 'Inès Petit', minutesAgo: 30),
      _app('c2', 'Tom Bernard', minutesAgo: 5),
      _app('c3', 'Léa Martin', minutesAgo: 60),
    ];

BookingModel _b(Map<String, dynamic> j) => BookingModel.fromJson(j);
ApplicationModel _a(Map<String, dynamic> j) => ApplicationModel.fromJson(j);

Future<void> _fonts() async {
  GoogleFonts.config.allowRuntimeFetching = false;
  await home640LoadIconFont();
  // Inter / Poppins embarquées sous les noms que google_fonts demande : les
  // mesures de texte sont celles du téléphone (pas la police carrée de test).
  const weights = <String, String>{
    'Regular': 'regular', 'Medium': '500', 'SemiBold': '600', 'Bold': '700', 'ExtraBold': '800', 'Black': '900',
  };
  for (final fam in <String>['Inter', 'Poppins']) {
    for (final face in weights.keys) {
      final f = File('assets/fonts/$fam-$face.ttf');
      if (!f.existsSync()) continue;
      final bytes = f.readAsBytesSync();
      for (final n in <String>['${fam}_${weights[face]}', fam]) {
        await (FontLoader(n)..addFont(Future<ByteData>.value(ByteData.view(bytes.buffer)))).load();
      }
    }
  }
}

/// Aucun texte de [root] ne sort de [root] ni n'est coupé.
void _expectInside(WidgetTester tester, Finder root, String why) {
  final Rect box = tester.getRect(root);
  for (final Element e in find.descendant(of: root, matching: find.byType(RichText)).evaluate()) {
    final RenderParagraph p = e.renderObject! as RenderParagraph;
    if (p.text.toPlainText().trim().isEmpty) continue;
    expect(p.didExceedMaxLines, isFalse, reason: '$why — coupé : « ${p.text.toPlainText()} »');
    final Rect r = MatrixUtils.transformRect(p.getTransformTo(null), Offset.zero & p.size);
    expect(r.left, greaterThanOrEqualTo(box.left - 0.5), reason: '$why — ${p.text.toPlainText()}');
    expect(r.right, lessThanOrEqualTo(box.right + 0.5), reason: '$why — ${p.text.toPlainText()}');
  }
}

void main() {
  setUpAll(() async {
    await initializeDateFormatting('fr');
    await _fonts();
  });

  // ── 1. logique pure ──────────────────────────────────────────────────────
  group('logique pure', () {
    test('priorité : à faire > profil > dossier en cours > demande en ligne > publier', () {
      OwnerMain661 p({bool t = false, bool s = false, bool f = false, bool o = false}) =>
          ownerMainPick661(hasTodo: t, needsSetup: s, hasFollow: f, hasOpenRequest: o);
      expect(p(t: true, s: true, f: true, o: true), OwnerMain661.todo);
      expect(p(s: true, f: true, o: true), OwnerMain661.setup);
      expect(p(f: true, o: true), OwnerMain661.follow);
      expect(p(o: true), OwnerMain661.openRequest);
      expect(p(), OwnerMain661.publish);
    });

    test('demande en ligne : le résumé du serveur fait foi, le compte brut ne sert que de repli', () {
      // Résumé connu : une demande réservée (0 ouverte) n'est plus « en ligne »,
      // même si l'annonce existe encore et n'est pas « closed ».
      expect(ownerHasOpenRequest661(summaryRequests: 0, anyReachOpen: true, myPostsCount: 1), isFalse);
      expect(ownerHasOpenRequest661(summaryRequests: 2, anyReachOpen: false, myPostsCount: 0), isTrue);
      // Résumé inconnu (chargement, ancien serveur) : comportement d'avant.
      expect(ownerHasOpenRequest661(summaryRequests: null, anyReachOpen: false, myPostsCount: 1), isTrue);
      expect(ownerHasOpenRequest661(summaryRequests: null, anyReachOpen: true, myPostsCount: 0), isTrue);
      expect(ownerHasOpenRequest661(summaryRequests: null, anyReachOpen: false, myPostsCount: 0), isFalse);
      // 662 (Daniel 11/12) — une réservation terminée n'est plus une carte de
      // l'accueil : sans dossier en cours ni demande ouverte → « publier »
      // (les tuiles « De quoi as-tu besoin ? »).
      expect(
        ownerMainPick661(
          hasTodo: false,
          needsSetup: false,
          hasFollow: false,
          hasOpenRequest: ownerHasOpenRequest661(summaryRequests: 0, anyReachOpen: true, myPostsCount: 1),
        ),
        OwnerMain661.publish,
      );
    });

    test('étape de profil : la ville seule bloque, jamais sur une donnée inconnue', () {
      expect(ownerSetupStep661(cityKnown: false, city: '', petsKnown: false, petsCount: 0), isNull,
          reason: 'rien de chargé : pas de faux « Terminer mon profil »');
      expect(ownerSetupStep661(cityKnown: true, city: '', petsKnown: true, petsCount: 1)?.key, 'city');
      expect(ownerSetupStep661(cityKnown: true, city: '', petsKnown: true, petsCount: 1)?.target,
          ProfileFixTarget.contactSheet);
      // 649 « publier d'abord » : une demande part sans fiche animal.
      expect(ownerSetupStep661(cityKnown: true, city: 'Paris', petsKnown: true, petsCount: 0), isNull);
      expect(ownerSetupStep661(cityKnown: true, city: 'Paris', petsKnown: true, petsCount: 2), isNull,
          reason: 'photo, téléphone, présentation ne bloquent pas l\'accueil');
    });

    test('« À faire » : payer d\'abord, puis les candidats ; jamais les candidats côté prestataire', () {
      final pay = _b(_booking('b1'));
      final apps = _threeApps().map(_a).toList();
      final t1 = pickTodo661(isOwner: true, bookings: <BookingModel>[pay], applications: apps, now: _now);
      expect(t1?.kind, TodoKind661.booking);
      expect(t1?.state?.situation, Hub0812Situation.toPay);
      final t2 = pickTodo661(isOwner: true, bookings: const <BookingModel>[], applications: apps, now: _now);
      expect(t2?.kind, TodoKind661.candidates);
      expect(t2?.target?.postId, 'p2');
      expect(t2?.candidates.length, 3);
      expect(t2?.candidates.first.id, 'c2', reason: 'le plus récent d\'abord');
      expect(pickTodo661(isOwner: false, bookings: const <BookingModel>[], applications: apps), isNull);
      // Dossier payé à venir : rien à faire, c'est du suivi.
      final paid = _b(_booking('b2', pay: 'paid'));
      expect(pickTodo661(isOwner: true, bookings: <BookingModel>[paid], now: _now), isNull);
      expect(ownerFollowBooking661(<BookingModel>[paid], now: _now)?.id, 'b2');
    });

    test('règle b : la carte « À faire » hors accueil seulement si l\'ouverture est choisie', () {
      expect(todoCardWanted661(OpenOnChoice3110.auto), isFalse);
      for (final c in OpenOnChoice3110.values.where((c) => c != OpenOnChoice3110.auto)) {
        expect(todoCardWanted661(c), isTrue, reason: c.code);
      }
    });
  });

  // ── 2. 9 langues ─────────────────────────────────────────────────────────
  test('clés home661 présentes dans les 9 langues, placeholders gardés, paquet branché', () {
    final fr = home661I18n['fr']!;
    expect(fr.length, 18);
    for (final l in <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
      final m = home661I18n[l]!;
      expect(m.keys.toSet(), fr.keys.toSet(), reason: l);
      for (final k in fr.keys) {
        expect(m[k]!.trim(), isNotEmpty, reason: '$l $k');
        for (final ph in <String>['{n}', '{name}', '{city}', '{step}']) {
          if (fr[k]!.contains(ph)) expect(m[k], contains(ph), reason: '$l $k $ph');
        }
        expect(v565For(l)[k], m[k], reason: 'paquet branché ($l $k)');
      }
    }
  });

  // ── 3. composant : chaque état, 9 langues, 320 dp, ×1,5 ─────────────────
  group('carte principale — chaque état', () {
    setUp(() async => lotdSetUp(role: 'owner'));
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    final pay = _b(_booking('b1'));
    final paid = _b(_booking('b2', pay: 'paid'));
    final cands = pickTodo661(
        isOwner: true, bookings: const <BookingModel>[], applications: _threeApps().map(_a), now: _now)!;
    final payTodo = pickTodo661(isOwner: true, bookings: <BookingModel>[pay], now: _now)!;
    final ProfileFixItem petStep =
        ownerSetupStep661(cityKnown: true, city: '', petsKnown: true, petsCount: 1)!;

    // État → (carte, libellé attendu du SEUL bouton).
    final Map<String, (OwnerMainCard661 Function(), String Function())> states =
        <String, (OwnerMainCard661 Function(), String Function())>{
      'publish': (
        () => OwnerMainCard661(
            kind: OwnerMain661.publish, onPublish: () {}, onOpenRequest: () {}, onSetup: (_) {}),
        () => 'home661_publish_cta'.tr,
      ),
      'setup': (
        () => OwnerMainCard661(
            kind: OwnerMain661.setup,
            setupStep: petStep,
            onPublish: () {},
            onOpenRequest: () {},
            onSetup: (_) {}),
        () => 'home661_setup_cta'.tr,
      ),
      'open': (
        () => OwnerMainCard661(
            kind: OwnerMain661.openRequest,
            reachLine: '12 · 0',
            onPublish: () {},
            onOpenRequest: () {},
            onSetup: (_) {}),
        () => 'home661_open_cta'.tr,
      ),
      'follow': (
        () => OwnerMainCard661(
            kind: OwnerMain661.follow,
            follow: paid,
            now: _now,
            onPublish: () {},
            onOpenRequest: () {},
            onSetup: (_) {}),
        () => 'bh0812_a_see'.tr,
      ),
      'pay': (
        () => OwnerMainCard661(
            kind: OwnerMain661.todo,
            todo: payTodo,
            now: _now,
            onPublish: () {},
            onOpenRequest: () {},
            onSetup: (_) {}),
        () => 'bh0812_a_pay'.tr.replaceAll('{amount}', '8,00 €'),
      ),
      'candidates': (
        () => OwnerMainCard661(
            kind: OwnerMain661.todo,
            todo: cands,
            onPublish: () {},
            onOpenRequest: () {},
            onSetup: (_) {}),
        () => 'home661_cand_cta'.tr,
      ),
    };

    for (final entry in states.entries) {
      testWidgets('${entry.key} : 9 langues × 320 dp × texte ×1,5 — un bouton, le bon, rien ne déborde',
          (tester) async {
        lotdPhone(tester, width: 320, height: 900);
        tester.platformDispatcher.textScaleFactorTestValue = 1.5;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        final Set<String> labels = <String>{};
        for (final loc in kLocales) {
          final why = '${entry.key} ${loc.languageCode}';
          await tester.pumpWidget(lotdApp(
            Scaffold(
              body: SingleChildScrollView(
                child: Padding(
                  padding: const EdgeInsets.all(20),
                  child: Builder(builder: (_) => entry.value.$1()),
                ),
              ),
            ),
            locale: loc,
          ));
          await tester.pump(const Duration(milliseconds: 50));
          expect(tester.takeException(), isNull, reason: why);
          expect(Get.locale?.languageCode, loc.languageCode, reason: why);
          final Finder card = find.byType(OwnerMainCard661);
          // UN seul bouton plein dans la carte.
          final Finder buttons = find.descendant(of: card, matching: find.byType(Button661));
          expect(buttons, findsOneWidget, reason: why);
          final Button661 btn = tester.widget<Button661>(buttons);
          // Montant au format de la langue : on vérifie le début du libellé.
          final String expected = entry.value.$2();
          if (entry.key == 'pay') {
            expect(btn.label, contains('8'), reason: why);
            expect(btn.label, isNot(contains('{amount}')), reason: why);
            expect(expected, contains('8'), reason: why);
          } else {
            expect(btn.label, expected, reason: why);
          }
          expect(btn.label.startsWith('home661_'), isFalse, reason: 'clé brute ($why)');
          labels.add(btn.label);
          final Rect r = tester.getRect(buttons);
          expect(r.height, greaterThanOrEqualTo(48), reason: why);
          expect(r.left, greaterThanOrEqualTo(20 - 0.5), reason: why);
          expect(r.right, lessThanOrEqualTo(300 + 0.5), reason: why);
          _expectInside(tester, card, why);
        }
        expect(labels.length, greaterThanOrEqualTo(7), reason: 'les langues changent vraiment : $labels');
      });
    }

    testWidgets('« Voir la PawMap » : 9 langues × 320 dp × ×1,5, cible ≥ 48 dp', (tester) async {
      lotdPhone(tester, width: 320, height: 600);
      tester.platformDispatcher.textScaleFactorTestValue = 1.5;
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      for (final loc in kLocales) {
        int taps = 0;
        await tester.pumpWidget(lotdApp(
          Scaffold(
            body: Padding(
              padding: const EdgeInsets.all(20),
              child: OwnerNearby661(count: 27, city: 'Paris', onPawMap: () => taps++),
            ),
          ),
          locale: loc,
        ));
        await tester.pump(const Duration(milliseconds: 50));
        expect(tester.takeException(), isNull, reason: loc.languageCode);
        expect(find.text('home661_nearby_count'.tr.replaceAll('{n}', '27').replaceAll('{city}', 'Paris')),
            findsOneWidget);
        final Finder b = find.byKey(const ValueKey<String>('home661_pawmap_cta'));
        expect(tester.getRect(b).height, greaterThanOrEqualTo(48));
        await tester.tap(b);
        expect(taps, 1);
        _expectInside(tester, find.byType(OwnerNearby661), loc.languageCode);
      }
    });
  });

  // ── 4. vrai écran ────────────────────────────────────────────────────────
  group('vrai écran d\'accueil', () {
    setUp(() async {
      await lotdSetUp(role: 'owner');
      await GetStorage().write(StorageKeys.userProfile, <String, dynamic>{
        'id': 'u-test',
        '_id': 'u-test',
        'name': 'Camille Durand',
        'email': 'camille@example.test',
        'role': 'owner',
        'city': 'Zone test',
        'location': <String, dynamic>{'city': 'Zone test', 'country': 'Test', 'lat': -35.2, 'lng': -30.4},
      });
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, (MethodCall c) async => null);
      const geo = MethodChannel('flutter.baseflow.com/geolocator');
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(geo, (MethodCall c) async => throw MissingPluginException(c.method));
      Flags644.reset();
      installFakeCandMap655();
      ownerReach655.clear();
      ownerReachLoaded655.value = false;
      ownerReachSummary655.value = null;
    });
    tearDown(() async {
      Flags644.reset();
      ownerReach655.clear();
      ownerReachLoaded655.value = false;
      ownerReachSummary655.value = null;
      await Get.deleteAll(force: true);
      Get.reset();
    });

    void serve({
      List<Map<String, dynamic>> apps = const <Map<String, dynamic>>[],
      List<Map<String, dynamic>> bookings = const <Map<String, dynamic>>[],
      bool withPet = true,
      bool openRequest = false,
      bool withCity = true,
    }) {
      lotdResponder = (http.Request req) {
        final p = req.url.path;
        if (p.endsWith('/users/me/profile')) {
          return <String, dynamic>{
            'profile': <String, dynamic>{
              'id': 'u-test',
              'name': 'Camille Durand',
              'email': 'camille@example.test',
              if (withCity) 'city': 'Zone test',
            },
          };
        }
        if (p.endsWith('/applications/my')) return <String, dynamic>{'applications': apps};
        if (p.endsWith('/bookings/my')) return <String, dynamic>{'bookings': bookings};
        if (p.endsWith('/pets/me')) {
          return <String, dynamic>{
            'pets': withPet
                ? <dynamic>[<String, dynamic>{'id': 'pet1', '_id': 'pet1', 'petName': 'Rex', 'category': 'dog'}]
                : <dynamic>[],
          };
        }
        if (p.endsWith('/supply/city')) return <String, dynamic>{'sitters': 18, 'walkers': 9, 'total': 27};
        if (p.endsWith('/posts/my')) {
          if (!openRequest) return <String, dynamic>{'posts': <dynamic>[]};
          return <String, dynamic>{
            'posts': <dynamic>[
              <String, dynamic>{
                'id': 'p2',
                'postType': 'request',
                'status': 'open',
                'serviceTypes': <String>['pet_sitting'],
                'reach0512': <String, dynamic>{'notified': 12, 'candidates': 0, 'pending': 0},
              },
            ],
            'reachSummary655': <String, dynamic>{
              'requests': 1, 'notified': 12, 'candidates': apps.length, 'pending': apps.length, 'latestPostId': 'p2',
            },
          };
        }
        return <String, dynamic>{
          'posts': <dynamic>[],
          'sitters': <dynamic>[],
          'walkers': <dynamic>[],
          'blocks': <dynamic>[],
          'notifications': <dynamic>[],
          'conversations': <dynamic>[],
          'count': 0,
        };
      };
    }

    Future<void> open(WidgetTester tester,
        {double width = 393, double height = 852, Locale locale = const Locale('fr', 'FR')}) async {
      lotdPhone(tester, width: width, height: height);
      await tester.pumpWidget(lotdApp(const HomeScreen(), locale: locale));
      await loadOwnerReach655();
      await tester.pump(const Duration(seconds: 7)); // délai GPS (sans plugin)
      await lotdSettle(tester, frames: 8);
    }

    /// Cartes principales VISIBLES (une seule attendue).
    int mainCards() => find
        .byWidgetPredicate((w) =>
            w.key is ValueKey<String> &&
            (w.key! as ValueKey<String>).value.startsWith('home661_main_') &&
            w is OwnerMainCard661)
        .evaluate()
        .length;

    String buttonLabel(WidgetTester tester) => tester
        .widget<Button661>(find.descendant(of: find.byType(OwnerMainCard661), matching: find.byType(Button661)))
        .label;

    testWidgets('rien en cours : « De quoi as-tu besoin ? » ; tuile → écran de publication', (tester) async {
      serve();
      await open(tester);
      expect(tester.takeException(), isNull);
      // 662 — plus de carte « Publier une demande » : les deux tuiles la
      // remplacent (bloc gardé sous la clé home661_main_publish).
      expect(mainCards(), 0);
      expect(find.byKey(const ValueKey<String>('home661_main_publish')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('home662_need_sitting')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('home662_need_walking')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('owner_card_sitting')), findsNothing);
      expect(find.byKey(const ValueKey<String>('home0812_owner_card')), findsNothing);
      expect(find.text('27 gardiens et promeneurs à Zone test'), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('home661_publish_another')), findsNothing,
          reason: 'en état « publier », pas de doublon');
      // §1 — changer de profil depuis l'en-tête : « Propriétaire ⌄ », ≥ 44 px.
      final Finder role = find.byKey(const ValueKey<String>('home_hero_role_switch661'));
      expect(role, findsOneWidget);
      expect(tester.getRect(role).height, greaterThanOrEqualTo(44));
      await tester.tap(role);
      await lotdSettle(tester, frames: 4);
      expect(find.byType(MyProfilesCard), findsOneWidget);
      Navigator.of(tester.element(find.byType(MyProfilesCard))).pop();
      await lotdSettle(tester, frames: 4);
      await tester.tap(find.byKey(const ValueKey<String>('home662_need_sitting')));
      await lotdSettle(tester, frames: 6);
      expect(find.byType(PublishReservationRequestScreen), findsOneWidget);
    });

    testWidgets('sans animal : « Publier une demande » (649), « Ajoute ton animal » plus bas', (tester) async {
      serve(withPet: false);
      await open(tester);
      expect(tester.takeException(), isNull);
      expect(mainCards(), 0);
      expect(find.byKey(const ValueKey<String>('home661_main_publish')), findsOneWidget);
      expect(find.text('ownerhome571_addpet_title'.tr, skipOffstage: false), findsOneWidget);
      final double addPet = tester.getRect(find.text('ownerhome571_addpet_title'.tr, skipOffstage: false)).top;
      expect(addPet, greaterThan(tester.getRect(find.byKey(const ValueKey<String>('home661_main_publish'))).bottom));
    });

    testWidgets('sans ville : le seul bouton « Terminer mon profil » + l\'étape', (tester) async {
      serve(withCity: false);
      await GetStorage().write(StorageKeys.userProfile, <String, dynamic>{
        'id': 'u-test',
        '_id': 'u-test',
        'name': 'Camille Durand',
        'email': 'camille@example.test',
        'role': 'owner',
      });
      await open(tester);
      expect(tester.takeException(), isNull);
      expect(mainCards(), 1);
      expect(find.byKey(const ValueKey<String>('home661_main_setup')), findsOneWidget);
      expect(buttonLabel(tester), 'Terminer mon profil');
      expect(find.text('Étape à reprendre : Ville'), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('home662_need_sitting')), findsOneWidget,
          reason: '662 — « De quoi as-tu besoin ? » reste toujours visible');
    });

    testWidgets('demande en ligne sans candidat : « Ta demande est en ligne » + prévenus', (tester) async {
      serve(openRequest: true);
      await open(tester);
      expect(tester.takeException(), isNull);
      expect(mainCards(), 1);
      expect(find.byKey(const ValueKey<String>('home661_main_openRequest')), findsOneWidget);
      expect(buttonLabel(tester), 'Voir ma demande');
      expect(find.textContaining('12 gardiens prévenus'), findsOneWidget);
    });

    testWidgets('à payer : « Payer 8,00 € » prime sur les candidats ; « À faire » en haut', (tester) async {
      serve(apps: _threeApps(), bookings: <Map<String, dynamic>>[_booking('b1')], openRequest: true);
      await open(tester);
      expect(tester.takeException(), isNull);
      // 663 (lot ACCUEIL) — UNE carte « À faire » (payer), et les candidats de la demande en ligne compacte
      // juste dessous (« Aussi en attente ») : plus de seconde grosse carte « Ta demande » pour la même chose.
      expect(mainCards(), 1);
      expect(find.byKey(const ValueKey<String>('acc663_more')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('acc663_line_c_p2')), findsOneWidget);
      expect(find.text('3 candidats t\'attendent'), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('home661_main_openRequest')), findsNothing);
      final Finder todo = find.byKey(const ValueKey<String>('home661_main_todo'));
      expect(todo, findsOneWidget);
      expect(tester.getRect(todo).bottom,
          lessThan(tester.getRect(find.byKey(const ValueKey<String>('home662_need_sitting'))).top));
      final String label = tester
          .widget<Button661>(find.descendant(of: todo, matching: find.byType(Button661)))
          .label;
      expect(label.replaceAll(RegExp(r'[\s\u00A0\u202F]+'), ' '), 'Payer 8,00 €');
      expect(find.byType(TodoCard661), findsOneWidget);
    });

    testWidgets('candidats : « 3 candidats t\'attendent » → « Voir les candidats » ; aucun bandeau visible',
        (tester) async {
      serve(apps: _threeApps(), openRequest: true);
      await open(tester);
      expect(tester.takeException(), isNull);
      expect(mainCards(), 1);
      expect(find.text('3 candidats t\'attendent'), findsOneWidget);
      expect(buttonLabel(tester), 'Voir les candidats');
      // 662 — plus de petit lien « + Publier une autre demande » : les tuiles
      // « De quoi as-tu besoin ? » sont juste sous la carte « À faire ».
      expect(find.byKey(const ValueKey<String>('home661_publish_another')), findsNothing);
      final Finder tiles = find.byKey(const ValueKey<String>('home662_need_sitting'));
      expect(tiles, findsOneWidget);
      expect(tester.getRect(tiles).top, greaterThan(tester.getRect(find.byType(TodoCard661)).bottom));
      // « Mes annonces » ne dit jamais « Publie ta première annonce » ici.
      expect(find.byKey(const ValueKey<String>('home661_myposts_empty'), skipOffstage: false), findsNothing);
      // La bande d'action reste montée (elle rafraîchit les données) mais
      // n'affiche plus rien : pas de deuxième carte prioritaire.
      // 667 — la bande ne montre plus ici que les demandes d'ami et de Famille : sans elles, aucune place.
      expect(tester.getSize(find.byType(HomeQuickActionBar)).height, 0);
      expect(find.byType(HomeQuickActionBar, skipOffstage: false), findsOneWidget);
    });

    for (final loc in kLocales) {
      testWidgets('iPhone SE 320 × 568, texte ×1,5, ${loc.languageCode} : une carte, bouton visible et entier',
          (tester) async {
        tester.platformDispatcher.textScaleFactorTestValue = 1.5;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        serve(apps: _threeApps(), openRequest: true);
        await open(tester, width: 320, height: 568, locale: loc);
        expect(tester.takeException(), isNull, reason: loc.languageCode);
        expect(mainCards(), 1, reason: loc.languageCode);
        final Finder btn = find.descendant(of: find.byType(OwnerMainCard661), matching: find.byType(Button661));
        final Rect r = tester.getRect(btn);
        expect(r.height, greaterThanOrEqualTo(48));
        expect(r.right, lessThanOrEqualTo(320));
        expect(r.bottom, lessThanOrEqualTo(568), reason: 'le bouton de la carte est visible au repos');
        expect(tester.widget<Button661>(btn).label, 'home661_cand_cta'.tr);
        _expectInside(tester, find.byType(OwnerMainCard661), loc.languageCode);
      });
    }
  });
}
