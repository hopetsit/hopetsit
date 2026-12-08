// 08/12 — lot D (cahier « Opetit » §1-§2) : accueils et page Profil par profil.
//
// Vérifie :
//   · la logique pure du tableau de bord (prochain rendez-vous, priorité du
//     dossier imminent, réponses reçues = TOUS les candidats, libellés) ;
//   · le paquet de traductions : 9 langues, mêmes clés, branché dans v565 ;
//   · les widgets montés seuls sur 320 dp (fr + de, le plus long) : profil
//     actif écrit en toutes lettres + « Changer », tuiles du propriétaire et
//     du prestataire, bouton dominant (« Voir les N demandes proches » /
//     « Élargir mon rayon », jamais de cul-de-sac), Profil : « Modifier mon
//     profil » direct, fiche publique ≠ coordonnées privées.
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/controllers/my_pets_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/localization/v565/home0812_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/pet_model.dart';
import 'package:hopetsit/models/profile_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/repositories/pet_repository.dart';
import 'package:hopetsit/views/profile/widgets/profile0812.dart';
import 'package:hopetsit/views/shared/widgets/home0812_kit.dart';

class _T extends Translations {
  @override
  Map<String, Map<String, String>> get keys => <String, Map<String, String>>{
        for (final l in const ['fr', 'en', 'de']) l: v565For(l),
      };
}

/// Animaux sans réseau : `loadMyPets` ne fait rien.
class _Pets extends MyPetsController {
  _Pets() : super(petRepository: PetRepository(ApiClient()));
  @override
  Future<void> loadMyPets({bool retry657 = false}) async {}
}

/// Réservations sans réseau.
class _Bookings extends BookingsController {
  _Bookings() : super(ownerRepository: OwnerRepository(ApiClient()));
  @override
  Future<void> loadBookings({
    String? status,
    bool silent = false,
    bool force = false,
    Duration? minGap,
  }) async {}
}

/// Candidatures sans réseau.
class _Apps extends ApplicationsController {
  _Apps() : super(ownerRepository: OwnerRepository(ApiClient()));
  @override
  Future<void> loadApplications({bool comfort = false}) async {}
}

Widget _harness(Widget child, {String lang = 'fr'}) {
  return ScreenUtilInit(
    designSize: const Size(393, 852),
    builder: (_, __) => GetMaterialApp(
      translations: _T(),
      locale: Locale(lang),
      fallbackLocale: const Locale('en'),
      home: Scaffold(
        body: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: child,
        ),
      ),
    ),
  );
}

void _sizeTo320(WidgetTester tester) {
  tester.view.physicalSize = const Size(320, 900);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
}

BookingModel _b(Map<String, dynamic> j) => BookingModel.fromJson(<String, dynamic>{
      '_id': j['id'] ?? 'b1',
      'petName': 'Rex',
      'owner': <String, dynamic>{'name': 'Daniel Martin'},
      'walker': <String, dynamic>{'name': 'Hugo Martin'},
      'serviceType': 'dog_walking',
      ...j,
    });

ApplicationModel _a(String id, String status, String postId) =>
    ApplicationModel.fromJson(<String, dynamic>{
      '_id': id,
      'status': status,
      'postId': postId,
    });

void main() {
  final now = DateTime(2026, 12, 8, 18, 0);

  setUp(() {
    Get.testMode = true;
    Get.locale = const Locale('fr');
    Get.addTranslations(_T().keys);
  });
  tearDown(Get.reset);

  group('prochain rendez-vous', () {
    test('payé, ce soir 20:00 (créneau 12 h) → retenu et imminent', () {
      final v = nextVisit0812(<BookingModel>[
        _b({'date': '2026-12-08', 'timeSlot': '8:00 PM', 'status': 'paid', 'paymentStatus': 'paid'}),
      ], now: now);
      expect(v, isNotNull);
      expect(v!.start, DateTime(2026, 12, 8, 20, 0));
      expect(v.toPay, isFalse);
      expect(isImminent0812(v, now), isTrue);
    });

    test('le plus proche des payés gagne ; annulé et passé ignorés', () {
      final v = nextVisit0812(<BookingModel>[
        _b({'id': 'far', 'date': '2026-12-20', 'timeSlot': '10:00', 'status': 'paid', 'paymentStatus': 'paid'}),
        _b({'id': 'near', 'date': '2026-12-10', 'timeSlot': '09:00', 'status': 'paid', 'paymentStatus': 'paid'}),
        _b({'id': 'cancel', 'date': '2026-12-09', 'timeSlot': '09:00', 'status': 'cancelled', 'paymentStatus': 'paid'}),
        _b({'id': 'past', 'date': '2026-12-01', 'timeSlot': '09:00', 'status': 'paid', 'paymentStatus': 'paid'}),
      ], now: now);
      expect(v!.booking.id, 'near');
      expect(isImminent0812(v, now), isFalse); // dans 39 h
    });

    test('animal récupéré (en cours) passe avant tout', () {
      final v = nextVisit0812(<BookingModel>[
        _b({'id': 'paid', 'date': '2026-12-09', 'timeSlot': '09:00', 'status': 'paid', 'paymentStatus': 'paid'}),
        _b({'id': 'run', 'date': '2026-12-08', 'timeSlot': '17:00', 'status': 'paid', 'paymentStatus': 'paid',
            'serviceStartedAt': '2026-12-08T16:00:00Z'}),
      ], now: now);
      expect(v!.booking.id, 'run');
      expect(v.inProgress, isTrue);
      expect(isImminent0812(v, now), isTrue);
    });

    test('rendu (serviceEndedAt) ou terminé : plus de rendez-vous', () {
      expect(
          nextVisit0812(<BookingModel>[
            _b({'date': '2026-12-08', 'timeSlot': '17:00', 'status': 'paid', 'paymentStatus': 'paid',
                'serviceStartedAt': '2026-12-08T16:00:00Z', 'serviceEndedAt': '2026-12-08T17:00:00Z'}),
            _b({'id': 'c', 'date': '2026-12-09', 'status': 'completed', 'paymentStatus': 'paid'}),
          ], now: now),
          isNull);
    });

    test('propriétaire : accepté non payé = « à payer » seulement avec withToPay', () {
      final list = <BookingModel>[
        _b({'date': '2026-12-09', 'timeSlot': '20:00', 'status': 'accepted', 'paymentStatus': 'pending'}),
      ];
      expect(nextVisit0812(list, now: now), isNull); // prestataire : rien
      final v = nextVisit0812(list, now: now, withToPay: true);
      expect(v!.toPay, isTrue);
      expect(isImminent0812(v, now), isFalse); // un paiement n'est pas un dossier imminent
    });

    test('à payer vieux de plus de 3 jours : oublié (même garde que le bandeau)', () {
      expect(
          nextVisit0812(<BookingModel>[
            _b({'date': '2026-12-01', 'status': 'accepted', 'paymentStatus': 'pending'}),
          ], now: now, withToPay: true),
          isNull);
    });

    test('un payé à venir passe avant un « à payer »', () {
      final v = nextVisit0812(<BookingModel>[
        _b({'id': 'topay', 'date': '2026-12-09', 'status': 'accepted', 'paymentStatus': 'pending'}),
        _b({'id': 'paid', 'date': '2026-12-12', 'timeSlot': '10:00', 'status': 'paid', 'paymentStatus': 'paid'}),
      ], now: now, withToPay: true);
      expect(v!.booking.id, 'paid');
    });
  });

  test('carte propriétaire visible seulement avec un rendez-vous ou des réponses', () {
    final v = nextVisit0812(<BookingModel>[
      _b({'date': '2026-12-08', 'timeSlot': '8:00 PM', 'status': 'paid', 'paymentStatus': 'paid'}),
    ], now: now);
    expect(ownerGlanceVisible0812(null, 0), isFalse);
    expect(ownerGlanceVisible0812(null, 1), isTrue);
    expect(ownerGlanceVisible0812(v, 0), isTrue);
  });

  group('libellés', () {
    test('quand : aujourd\'hui / demain / en cours', () {
      final today = HomeVisit0812(booking: _b({}), start: DateTime(2026, 12, 8, 20));
      final tomorrow = HomeVisit0812(booking: _b({}), start: DateTime(2026, 12, 9, 9, 30));
      final running = HomeVisit0812(booking: _b({}), start: null, inProgress: true);
      // intl met une espace insécable fine avant AM/PM : on la normalise.
      String n(String s) => s.replaceAll('\u202f', ' ');
      expect(n(visitWhenLabel0812(today, now, locale: 'en')), 'Aujourd\'hui · 8:00 PM');
      expect(n(visitWhenLabel0812(tomorrow, now, locale: 'en')), 'Demain · 9:30 AM');
      expect(visitWhenLabel0812(running, now), 'En cours');
      final later = HomeVisit0812(booking: _b({}), start: DateTime(2026, 12, 20, 10));
      expect(n(visitWhenLabel0812(later, now, locale: 'en')), contains('10:00 AM'));
    });

    test('bouton dominant du prestataire : jamais de cul-de-sac', () {
      expect(nearbyCtaLabel0812(0), 'Élargir mon rayon');
      expect(nearbyCtaLabel0812(1), 'Voir la demande proche');
      expect(nearbyCtaLabel0812(4), 'Voir les 4 demandes proches');
    });

    test('réponses reçues : TOUS les candidats en attente comptés', () {
      final apps = <ApplicationModel>[
        _a('1', 'pending', 'p1'),
        _a('2', 'pending', 'p1'),
        _a('3', 'pending', 'p2'),
        _a('4', 'accepted', 'p3'),
        _a('5', 'pending', 'p3'), // demande déjà réservée : plus une réponse à traiter
        _a('6', 'rejected', 'p1'),
      ];
      expect(pendingAnswers0812(apps), 3);
      expect(answersLabel0812(3, hasOpenRequest: true), '3 candidats');
      expect(answersLabel0812(1, hasOpenRequest: true), '1 candidat');
      expect(answersLabel0812(0, hasOpenRequest: true), 'En attente');
      expect(answersLabel0812(0, hasOpenRequest: false), 'Publier une demande');
    });

    test('Profil : coordonnée vide = « Rien pour l’instant », texte public par rôle', () {
      expect(privateValue0812('  '), 'Rien pour l’instant');
      expect(privateValue0812('+33 6 00 00 00 00'), '+33 6 00 00 00 00');
      expect(publicFieldsKey0812('owner'), 'h0812_public_owner');
      expect(publicFieldsKey0812('walker'), 'h0812_public_provider');
      expect(publicFieldsKey0812('sitter'), 'h0812_public_provider');
    });
  });

  group('traductions', () {
    test('9 langues, mêmes clés que le français, aucune valeur vide', () {
      const langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
      expect(home0812I18n.keys.toSet(), langs.toSet());
      final ref = home0812I18n['fr']!.keys.toSet();
      for (final l in langs) {
        expect(home0812I18n[l]!.keys.toSet(), ref, reason: l);
        for (final e in home0812I18n[l]!.entries) {
          expect(e.value.trim(), isNotEmpty, reason: '$l ${e.key}');
          // Mêmes marqueurs {x} que le français.
          final want = RegExp(r'\{\w+\}').allMatches(home0812I18n['fr']![e.key]!).map((m) => m[0]).toSet();
          final got = RegExp(r'\{\w+\}').allMatches(e.value).map((m) => m[0]).toSet();
          expect(got, want, reason: '$l ${e.key}');
        }
      }
    });

    test('branché dans v565 (fusion par langue)', () {
      expect(v565Packs.contains(home0812I18n), isTrue);
      expect(v565For('pl')['h0812_edit_profile'], 'Edytuj mój profil');
    });
  });

  group('widgets (320 dp)', () {
    for (final lang in const <String>['fr', 'de']) {
      testWidgets('prestataire $lang : profil actif écrit, 3 tuiles, bouton dominant', (tester) async {
        _sizeTo320(tester);
        var seen = 0;
        var radius = 0;
        await tester.pumpWidget(_harness(
            ProviderGlanceCard0812(
              role: 'walker',
              nearbyCount: 3,
              radiusKm: 50,
              onSeeRequests: () => seen++,
              onRadius: () => radius++,
              now: now,
            ),
            lang: lang));
        await tester.pump(const Duration(milliseconds: 50));
        expect(tester.takeException(), isNull);
        expect(find.text(lang == 'fr' ? 'Profil actif' : 'Aktives Profil'), findsOneWidget);
        expect(find.text(lang == 'fr' ? 'Promeneur' : 'Gassigeher'), findsWidgets);
        expect(find.byKey(const ValueKey<String>('home0812_switch')), findsOneWidget);
        expect(find.byKey(const ValueKey<String>('home0812_tile_availability')), findsOneWidget);
        expect(find.byKey(const ValueKey<String>('home0812_tile_earnings')), findsOneWidget);
        expect(find.text('50 km'), findsOneWidget);
        await tester.tap(find.byKey(const ValueKey<String>('home0812_see_requests')));
        await tester.tap(find.byKey(const ValueKey<String>('home0812_tile_radius')));
        expect(seen, 1);
        expect(radius, 1);
      });
    }

    testWidgets('prestataire sans demande dans le rayon → « Élargir mon rayon »', (tester) async {
      _sizeTo320(tester);
      var radius = 0;
      await tester.pumpWidget(_harness(ProviderGlanceCard0812(
        role: 'sitter',
        nearbyCount: 0,
        radiusKm: 25,
        onSeeRequests: () {},
        onRadius: () => radius++,
        now: now,
      )));
      await tester.pump(const Duration(milliseconds: 50));
      expect(find.text('Élargir mon rayon'), findsOneWidget);
      expect(find.text('Gardien'), findsWidgets);
      await tester.tap(find.byKey(const ValueKey<String>('home0812_see_requests')));
      expect(radius, 1);
    });

    testWidgets('propriétaire neuf (rien en cours) : carte cachée, « Publie ta demande » reste seule', (tester) async {
      _sizeTo320(tester);
      Get.put<MyPetsController>(_Pets());
      addTearDown(Get.reset);
      await tester.pumpWidget(_harness(OwnerGlanceCard0812(
        hasOpenRequest: false,
        onPublish: () {},
        now: now,
      )));
      await tester.pump(const Duration(milliseconds: 50));
      expect(tester.takeException(), isNull);
      expect(find.byKey(const ValueKey<String>('home0812_owner_card')), findsNothing);
    });

    testWidgets('propriétaire : animal, rendez-vous de ce soir, 2 réponses → tous les candidats', (tester) async {
      _sizeTo320(tester);
      final pets = Get.put<MyPetsController>(_Pets());
      final bk = Get.put<BookingsController>(_Bookings());
      final ap = Get.put<ApplicationsController>(_Apps());
      addTearDown(Get.reset);
      pets.pets.assignAll(<PetModel>[
        PetModel.fromJson(<String, dynamic>{'_id': 'pet1', 'petName': 'Hélios', 'category': 'dog'}),
      ]);
      bk.bookings.assignAll(<BookingModel>[
        _b({'date': '2026-12-08', 'timeSlot': '8:00 PM', 'status': 'paid', 'paymentStatus': 'paid'}),
      ]);
      ap.applications.assignAll(<ApplicationModel>[
        _a('a1', 'pending', 'p1'),
        _a('a2', 'pending', 'p1'),
      ]);
      await tester.pumpWidget(_harness(OwnerGlanceCard0812(
        hasOpenRequest: true,
        onPublish: () {},
        now: now,
      )));
      await tester.pump(const Duration(milliseconds: 50));
      expect(tester.takeException(), isNull);
      expect(find.byKey(const ValueKey<String>('home0812_owner_card')), findsOneWidget);
      expect(find.text('Propriétaire'), findsWidgets);
      expect(find.text('Hélios'), findsOneWidget);
      expect(find.textContaining("Aujourd'hui"), findsOneWidget);
      expect(find.textContaining('Hugo'), findsOneWidget);
      expect(_glance('2 candidats'), findsOneWidget);
    });

    testWidgets('propriétaire : rendez-vous mais 0 réponse et aucune demande → la tuile publie', (tester) async {
      _sizeTo320(tester);
      Get.put<MyPetsController>(_Pets());
      final bk = Get.put<BookingsController>(_Bookings());
      addTearDown(Get.reset);
      bk.bookings.assignAll(<BookingModel>[
        _b({'date': '2026-12-09', 'timeSlot': '8:00 AM', 'status': 'paid', 'paymentStatus': 'paid'}),
      ]);
      var published = 0;
      await tester.pumpWidget(_harness(OwnerGlanceCard0812(
        hasOpenRequest: false,
        onPublish: () => published++,
        now: now,
      )));
      await tester.pump(const Duration(milliseconds: 50));
      expect(tester.takeException(), isNull);
      expect(_glance('Publier une demande'), findsOneWidget);
      expect(find.textContaining('Demain'), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey<String>('home0812_tile_answers')));
      expect(published, 1);
    });

    testWidgets('Profil : modifier en direct + public / privé séparés', (tester) async {
      _sizeTo320(tester);
      var edits = 0;
      final profile = Rxn<ProfileModel>(ProfileModel.fromJson(<String, dynamic>{
        '_id': 'u1',
        'email': 'daniel@example.com',
        'mobile': '',
        'address': '',
      }));
      await tester.pumpWidget(_harness(Column(children: <Widget>[
        ProfileTopActions0812(role: 'walker', onEdit: () => edits++),
        const SizedBox(height: 12),
        ProfileVisibilityCard0812(role: 'walker', profile: profile),
      ])));
      await tester.pump(const Duration(milliseconds: 50));
      expect(tester.takeException(), isNull);
      expect(find.text('Modifier mon profil'), findsOneWidget);
      expect(find.text('Mes tarifs'), findsOneWidget);
      expect(find.text('Ce que les autres voient'), findsOneWidget);
      expect(find.text('Privé, rien que pour toi'), findsOneWidget);
      expect(find.text('daniel@example.com'), findsOneWidget);
      expect(find.text('Rien pour l’instant'), findsNWidgets(2));
      expect(find.text('Ajouter'), findsNWidgets(2));
      await tester.tap(find.byKey(const ValueKey<String>('profile0812_edit')));
      expect(edits, 1);
    });
  });

  testWidgets('tuile : un mot long (allemand) n’est jamais coupé au milieu (ZOE 658)', (tester) async {
    await tester.pumpWidget(const MaterialApp(
      home: Scaffold(
        body: Center(
          child: SizedBox(
            width: 60,
            child: GlanceWords0812(text: '3 Bewerbungen', maxWidth: 60, color: Colors.black),
          ),
        ),
      ),
    ));
    await tester.pump();
    expect(tester.takeException(), isNull);
    // Deux mots, chacun sur UNE ligne au plus : « Bewerbungen » rétrécit
    // au lieu de passer « n » à la ligne.
    final texts = tester.widgetList<Text>(find.byType(Text)).toList();
    expect(texts.map((t) => t.data), <String>['3', 'Bewerbungen']);
    expect(texts.every((t) => t.maxLines == 1), isTrue);
    expect(tester.getSize(find.byType(GlanceWords0812)).width, lessThanOrEqualTo(60));
  });
}

/// ZOE 658 — la valeur d'une tuile est posée mot par mot (GlanceWords0812) :
/// on la retrouve par son texte complet.
Finder _glance(String text) => find.byWidgetPredicate(
    (w) => w is GlanceWords0812 && w.text == text,
    description: 'tuile « $text »');
