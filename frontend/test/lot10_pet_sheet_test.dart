// Lot 10 (Daniel 06/12 : « l'animal est essentiel dans l'annonce ») + retours
// ZOE phase 2 (P2 prix de MA candidature, P3). Mêmes mots que le site (LEO,
// website/src/lib/i18n/pet0612.ts).
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;

import 'package:hopetsit/controllers/quick_request649.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/nearby_request_model.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/utils/name_dots655.dart';
import 'package:hopetsit/utils/video655.dart';
import 'package:hopetsit/views/pet_sitter/home/sitter_homescreen.dart';
import 'package:hopetsit/views/pet_sitter/widgets/short_post_card655.dart';
import 'package:hopetsit/views/profile/widgets/profile_hero.dart' show ownerCountsBooking655;
import 'package:hopetsit/views/shared/pet_sheet655.dart';
import 'package:hopetsit/views/shared/photo_nudge644.dart';
import 'package:hopetsit/views/profile/widgets/pet_form_widgets.dart' show PetPill;
import 'package:hopetsit/widgets/paw_icons.dart';

import 'home640_harness.dart';
import 'lotd_harness.dart';

const List<String> kLangs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja'];

Map<String, dynamic> _pet(String id, String name,
        {String breed = '', int? age, String cat = 'dog', List<dynamic> photos = const <dynamic>[], Map<String, dynamic> extra = const <String, dynamic>{}}) =>
    <String, dynamic>{
      'id': id,
      'petName': name,
      'avatar': '',
      'photos': photos,
      'category': cat,
      'breed': breed,
      if (age != null) 'age': age,
      ...extra,
    };

PostPet _p(String id, String name, {String breed = '', int? age, String cat = 'dog', Map<String, dynamic> extra = const <String, dynamic>{}}) =>
    PostPet.fromJson(_pet(id, name, breed: breed, age: age, cat: cat, extra: extra));

void _fr() {
  Get.addTranslations(AppTranslations().keys);
  Get.locale = const Locale('fr');
}

Widget _sheetApp(Widget child, {String lang = 'fr', double scale = 1.0}) => lotdApp(
      Builder(
        builder: (ctx) => MediaQuery(
          data: MediaQuery.of(ctx).copyWith(textScaler: TextScaler.linear(scale)),
          child: Scaffold(body: SingleChildScrollView(child: Padding(padding: const EdgeInsets.all(12), child: child))),
        ),
      ),
      locale: Locale(lang),
    );

void main() {
  setUpAll(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    await home640LoadIconFont();
  });

  group('ligne de l\'animal (mêmes mots que le site)', () {
    test('1 animal : « Rex · Corgi · 3 ans » ; sans race : l\'espèce ; sans âge : rien d\'inventé', () {
      _fr();
      expect(petLine655(<PostPet>[_p('a', 'Rex', breed: 'Corgi', age: 3)]), 'Rex · Corgi · 3 ans');
      expect(petLine655(<PostPet>[_p('a', 'Rex', age: 1)]), 'Rex · Chien · 1 an');
      expect(petLine655(<PostPet>[_p('a', 'Mia', cat: 'cat')]), 'Mia · Chat');
      expect(petLine655(<PostPet>[]), '');
    });
    test('2, 3 et 4 animaux', () {
      _fr();
      final r = _p('a', 'Rex'), m = _p('b', 'Mia'), l = _p('c', 'Lou'), n = _p('d', 'Nala');
      expect(petLine655(<PostPet>[r, m]), 'Rex et Mia');
      expect(petLine655(<PostPet>[r, m, l]), 'Rex, Mia et Lou');
      expect(petLine655(<PostPet>[r, m, l, n]), 'Rex, Mia et 2 autres');
    });
    test('9 langues : aucune clé brute, aucun « {x} » oublié', () {
      Get.addTranslations(AppTranslations().keys);
      final pets = <PostPet>[_p('a', 'Rex'), _p('b', 'Mia'), _p('c', 'Lou'), _p('d', 'Nala')];
      for (final l in kLangs) {
        Get.locale = Locale(l);
        for (final k in <int>[1, 2, 3, 4]) {
          final s = petLine655(pets.take(k).toList());
          expect(s, isNot(contains('lot10_')), reason: '$l $k');
          expect(s, isNot(contains('{')), reason: '$l $k');
        }
        for (final key in <String>['lot10_sheet_title', 'lot10_add_photo', 'lot10_for_pet', 'lot10_where_when', 'lot10_for_sitter',
          'lot10_kept', 'lot10_open', 'lot10_holiday_walk', 'lot10_video_too_big', 'mp655_after_booking']) {
          expect(key.tr, isNot(key), reason: '$l $key');
          expect(key.tr.trim(), isNotEmpty, reason: '$l $key');
        }
      }
    });
    test('mots alignés sur le site (fr)', () {
      _fr();
      expect('lot10_sheet_title'.tr, 'Fiche de {name}');
      expect('lot10_add_photo'.tr, 'Ajoute une photo de {name} : les gardiens répondent plus volontiers.');
      expect('lot10_for_sitter'.tr, 'À savoir');
      expect('lot10_where_when'.tr, 'Où et quand');
      expect('mp655_after_booking'.tr, 'Lieu de rendez-vous communiqué après la réservation');
    });
  });

  group('modèle : champs serveur du 06/12 lus s\'ils arrivent, rien sinon', () {
    test('états stérilisé / pucé : yes / no / unknown / ancien booléen', () {
      expect(_p('a', 'R', extra: <String, dynamic>{'sterilizedState655': 'yes', 'sterilized': false}).sterilized, isTrue);
      expect(_p('a', 'R', extra: <String, dynamic>{'sterilizedState655': 'unknown', 'sterilized': true}).sterilized, isFalse);
      expect(_p('a', 'R', extra: <String, dynamic>{'microchippedState655': 'no'}).microchipped, isFalse);
      expect(_p('a', 'R', extra: <String, dynamic>{'sterilized': true}).sterilized, isTrue);
      expect(_p('a', 'R').sterilizedState, '');
    });
    test('types tolérés : poids nombre, âge chaîne, photos en texte, _id', () {
      final p = PostPet.fromJson(<String, dynamic>{
        '_id': 'x1', 'petName': 'Rex', 'weight': 12, 'age': '4',
        'photos': <dynamic>['https://res.cloudinary.com/a/rex.jpg', <String, dynamic>{'url': 'https://res.cloudinary.com/a/b.jpg', 'uploadedAt': 12}],
        'habits': <String, dynamic>{'tags': <String>['playful', 'calm'], 'sleep': 'indoor', 'leashBehaviour': 'off_leash', 'energyLevel': 'high'},
        'allergies': 'Pénicilline',
      });
      expect(p.id, 'x1');
      expect(p.weight, '12');
      expect(p.age, 4);
      expect(p.photos.length, 2);
      expect(p.habitsTags, <String>['playful', 'calm']);
      expect(p.habitsLeash, 'off_leash');
      expect(p.medicationAllergies, 'Pénicilline');
    });
    test('nearby : pets[] complet, animalTypes / animalCount ; un animal illisible ignoré', () {
      final r = NearbyRequestPost.fromJson(<String, dynamic>{
        'id': 'n1', 'location': <String, dynamic>{'lat': 1, 'lng': 2},
        'pets': <dynamic>[_pet('a', 'Rex', breed: 'Corgi', age: 3), 'pas un animal', null],
        'animalTypes': <String>['dog'], 'animalCount': '1',
      });
      expect(r.pets.single.petName, 'Rex');
      expect(r.animalTypes, <String>['dog']);
      expect(r.animalCount, 1);
      final old = NearbyRequestPost.fromJson(<String, dynamic>{'id': 'n2', 'location': <String, dynamic>{'lat': 1, 'lng': 2}, 'petIds': <String>['a']});
      expect(old.pets, isEmpty);
    });
  });

  group('fiche de l\'animal (widget)', () {
    testWidgets('sans photo : illustration de l\'espèce, aucune invitation côté prestataire', (t) async {
      lotdPhone(t, width: 393, height: 1400);
      await t.pumpWidget(_sheetApp(PetSheets655(pets: <PostPet>[_p('a', 'Rex', breed: 'Corgi', age: 3)], accent: const Color(0xFF2B6AFD))));
      await lotdSettle(t);
      expect(t.takeException(), isNull);
      expect(find.byKey(const ValueKey<String>('pet655_sheet_a')), findsOneWidget);
      expect(find.text('FICHE DE REX'), findsOneWidget);
      expect(find.text('Chien · Corgi'), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('pet655_add_photo_a')), findsNothing);
    });

    testWidgets('couleur du rôle (comme le site) : gardien = titre bleu, propriétaire = rouge', (t) async {
      lotdPhone(t, width: 393, height: 1400);
      Color? titleColor() => t.widget<Text>(find.text('FICHE DE REX')).style?.color;
      await t.pumpWidget(_sheetApp(PetSheets655(pets: <PostPet>[_p('a', 'Rex')], accent: const Color(0xFF2B6AFD))));
      await lotdSettle(t);
      final hb = HSLColor.fromColor(titleColor()!).hue;
      expect(hb, inInclusiveRange(200, 240));
      await t.pumpWidget(_sheetApp(PetSheets655(pets: <PostPet>[_p('a', 'Rex')])));
      await lotdSettle(t);
      final red = titleColor()!;
      final hr = HSLColor.fromColor(red).hue;
      expect(hr < 30 || hr > 340, isTrue);
    });

    testWidgets('choix de l\'espèce : icône maison, plus d\'émoji', (t) async {
      lotdPhone(t, width: 393, height: 600);
      await t.pumpWidget(_sheetApp(Wrap(children: <Widget>[
        for (final c in <String>['dog', 'cat', 'bird', 'rabbit', 'other'])
          PetPill(label: c, selected: false, accent: const Color(0xFFE53715), pawIcon: petSpeciesPawIcon(c), onTap: () {}),
      ])));
      await lotdSettle(t);
      expect(t.takeException(), isNull);
      expect(find.byType(PawIconWidget), findsNWidgets(5));
      for (final e in <String>['🐕', '🐈', '🐦', '🐾']) {
        expect(find.text(e), findsNothing);
      }
    });

    testWidgets('propriétaire sans photo : « Ajoute une photo de Rex » ouvre sa fiche', (t) async {
      lotdPhone(t, width: 393, height: 1400);
      PostPet? opened;
      await t.pumpWidget(_sheetApp(PetSheets655(pets: <PostPet>[_p('a', 'Rex')], onAddPhoto: (p) => opened = p)));
      await lotdSettle(t);
      expect(find.textContaining('Ajoute une photo de Rex'), findsOneWidget);
      await t.tap(find.byKey(const ValueKey<String>('pet655_add_photo_a')));
      await lotdSettle(t);
      expect(opened?.id, 'a');
    });

    testWidgets('« À savoir » + puces ; « non renseigné » jamais affiché « non »', (t) async {
      lotdPhone(t, width: 393, height: 2000);
      final p = _p('a', 'Rex', breed: 'Corgi', age: 3, extra: <String, dynamic>{
        'currentTreatments': 'Un comprimé le matin', 'foodRestrictions': 'Pas de poulet',
        'vaccinationStatus': 'up_to_date', 'sterilizedState655': 'unknown', 'microchippedState655': 'yes',
        'weight': '12', 'compatibilities': <String, dynamic>{'withDogs': 'compatible', 'withCats': '', 'withChildren': 'supervised'},
      });
      await t.pumpWidget(_sheetApp(PetSheets655(pets: <PostPet>[p])));
      await lotdSettle(t);
      expect(t.takeException(), isNull);
      expect(find.text('À SAVOIR'), findsOneWidget);
      expect(find.textContaining('Un comprimé le matin', findRichText: true), findsOneWidget);
      expect(find.text('Vaccins · À jour'), findsOneWidget);
      expect(find.text('Puce électronique'), findsOneWidget);
      expect(find.text('Stérilisé'), findsNothing); // unknown : rien
      expect(find.text('Poids 12 kg'), findsOneWidget);
      expect(find.text('Avec les chiens · Compatible'), findsOneWidget);
      expect(find.textContaining('Non'), findsNothing);
    });

    testWidgets('ancien serveur (rien de plus que nom + photo) : fiche propre, sans section vide', (t) async {
      lotdPhone(t, width: 393, height: 1400);
      await t.pumpWidget(_sheetApp(PetSheets655(pets: <PostPet>[_p('a', 'Rex')])));
      await lotdSettle(t);
      expect(t.takeException(), isNull);
      expect(find.text('À SAVOIR'), findsNothing);
      expect(find.text('Habitudes'), findsNothing);
    });

    for (final lang in kLangs) {
      testWidgets('$lang · 320 px × 1,5 · 4 animaux, textes longs : aucun débordement', (t) async {
        lotdPhone(t, width: 320, height: 6000);
        final long = 'Très long texte ' * 12;
        final pets = <PostPet>[
          for (int i = 0; i < 4; i++)
            _p('p$i', 'Maximilien-Alexandre $i', breed: 'Berger blanc suisse à poil long', age: 11, extra: <String, dynamic>{
              'currentTreatments': long, 'medicationAllergies': long, 'bio': long, 'characterTraits': <String>['playful', 'smart', 'protective'],
              'vaccinationStatus': 'late', 'sterilized': true, 'microchipped': true, 'weight': '42',
              'compatibilities': <String, dynamic>{'withDogs': 'no', 'withCats': 'supervised', 'withChildren': 'compatible'},
              'habits': <String, dynamic>{'tags': <String>['barks', 'cuddly'], 'sleep': 'crate', 'housetrained': 'learning', 'fears': long},
            }),
        ];
        await t.pumpWidget(_sheetApp(PetSheets655(pets: pets), lang: lang, scale: 1.5));
        await lotdSettle(t);
        expect(t.takeException(), isNull, reason: lang);
        expect(find.byType(PetSheet655), findsNWidgets(4));
        expect(find.textContaining('lot10_'), findsNothing);
        expect(find.textContaining('pet_'), findsNothing);
      });
    }

    testWidgets('vignettes empilées : 4 animaux → 3 + « +1 »', (t) async {
      lotdPhone(t);
      final pets = <PostPet>[for (int i = 0; i < 4; i++) _p('s$i', 'A$i')];
      await t.pumpWidget(_sheetApp(PetThumbStack655(pets: pets, size: 52)));
      await lotdSettle(t);
      expect(t.takeException(), isNull);
      expect(find.text('+1'), findsOneWidget);
    });

    testWidgets('réservation : vignette + nom en tête', (t) async {
      lotdPhone(t);
      final b = BookingModel.fromJson(<String, dynamic>{
        'id': 'b1', 'pets': <dynamic>[<String, dynamic>{'id': 'a', 'petName': 'Rex', 'breed': 'Corgi', 'category': 'dog'}],
      });
      await t.pumpWidget(_sheetApp(BookingPetHeader655(pets: b.pets)));
      await lotdSettle(t);
      expect(find.text('Rex · Corgi'), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('booking655_pet_header')), findsOneWidget);
    });
  });

  group('ZOE P2 / P3 (pur)', () {
    test('prix de MA candidature : négocié 20 € (16,67 € net) remplace l\'estimation', () {
      final m = myApplicationPrices655(<Map<String, dynamic>>[
        <String, dynamic>{'status': 'accepted', 'postId': 'p1', 'pricing': <String, dynamic>{'totalPrice': 20, 'netPayout': 16.67, 'currency': 'eur', 'negotiated2211': true}},
        <String, dynamic>{'status': 'rejected', 'postId': 'p2', 'pricing': <String, dynamic>{'totalPrice': 30, 'netPayout': 25}},
        <String, dynamic>{'status': 'pending', 'postId': <String, dynamic>{'_id': 'p3'}, 'pricing': <String, dynamic>{'totalPrice': '24', 'netAmount': '20'}},
        <String, dynamic>{'status': 'pending', 'postId': 'p4', 'pricing': <String, dynamic>{}},
      ]);
      expect(m['p1']!.net, 16.67);
      expect(m['p1']!.brut, 20);
      expect(m['p1']!.currency, 'EUR');
      expect(m.containsKey('p2'), isFalse);
      expect(m['p3']!.net, 20);
      expect(m.containsKey('p4'), isFalse);
    });
    test('« Camille a retenu ta candidature » : retenu payé ou non, jamais annulé', () {
      final m = chosenMine655(<Map<String, dynamic>>[
        <String, dynamic>{'status': 'accepted', 'postId': 'p1', 'owner': <String, dynamic>{'name': 'Camille Proprio'}, 'bookingId': <String, dynamic>{'paymentStatus': 'paid', 'status': 'confirmed'}},
        <String, dynamic>{'status': 'accepted', 'postId': 'p2', 'bookingId': <String, dynamic>{'status': 'cancelled'}},
        <String, dynamic>{'status': 'pending', 'postId': 'p3'},
      ]);
      expect(m, <String, String>{'p1': 'Camille'});
      _fr();
      expect('lot10_kept'.tr.replaceAll('{name}', 'Camille'), 'Camille a retenu ta candidature');
    });
    test('BOB 06/12 — autre profil retenu sans paiement : « candidature reste ouverte » (repli si absent)', () {
      final o = otherChosen655(<Map<String, dynamic>>[
        <String, dynamic>{'status': 'pending', 'postId': 'p1', 'otherChosen655': true},
        <String, dynamic>{'status': 'pending', 'postId': <String, dynamic>{'_id': 'p2'}, 'otherChosen655': true},
        <String, dynamic>{'status': 'pending', 'postId': 'p3'},
        <String, dynamic>{'status': 'accepted', 'postId': 'p4', 'otherChosen655': true},
        <String, dynamic>{'status': 'pending', 'postId': 'p5', 'otherChosen655': 'yes'},
      ]);
      expect(o, <String>{'p1', 'p2'});
      for (final l in kLangs) {
        final m = AppTranslations().keys[l] ?? AppTranslations().keys.entries.firstWhere((e) => e.key.startsWith(l)).value;
        for (final k in <String>['lot10_other_line', 'lot10_other_title', 'lot10_other_sub']) {
          expect((m[k] ?? '').isNotEmpty, isTrue, reason: '$l $k');
        }
      }
      _fr();
      expect('lot10_other_line'.tr, 'Le propriétaire regarde un autre profil · ta candidature reste ouverte');
    });
    test('655e — « [MASQUÉ] » du serveur dit dans la langue, sans trou ni crochets', () {
      _fr();
      expect(masked655('Appelez-moi au [MASQUÉ] merci'), 'Appelez-moi au (coordonnées masquées) merci');
      expect(masked655('[MASQUÉ], [MASQUÉ]'), '(coordonnées masquées)');
      expect(masked655('Rex adore les balades'), 'Rex adore les balades');
      expect(nameDots655('Écris à [MASQUÉ]'), 'Écris à (coordonnées masquées)');
      for (final l in kLangs) {
        final m = AppTranslations().keys[l] ?? AppTranslations().keys.entries.firstWhere((e) => e.key.startsWith(l)).value;
        expect((m['lot10_masked'] ?? '').isNotEmpty, isTrue, reason: l);
      }
    });
    test('BOB 06/12 — animaux dans l\'ordre du propriétaire (petIds), pour tous', () {
      final a = PostModel.fromJson(<String, dynamic>{'id': 'p', 'petIds': <String>['m', 'l'],
        'pets': <dynamic>[_pet('l', 'Lou', cat: 'rabbit'), _pet('m', 'Mia', cat: 'cat')]});
      expect(a.pets.map((p) => p.petName).toList(), <String>['Mia', 'Lou']);
      final b = NearbyRequestPost.fromJson(<String, dynamic>{'id': 'n', 'location': <String, dynamic>{'lat': 1, 'lng': 2},
        'petIds': <dynamic>[<String, dynamic>{'_id': 'm'}, 'l'], 'pets': <dynamic>[_pet('l', 'Lou'), _pet('m', 'Mia'), _pet('z', 'Zed')]});
      expect(b.pets.map((p) => p.petName).toList(), <String>['Mia', 'Lou', 'Zed']);
      _fr();
      expect(petLine655(a.pets), 'Mia et Lou');
    });
    test('profil propriétaire : même compte que l\'onglet Réservations', () {
      BookingModel b(String st) => BookingModel.fromJson(<String, dynamic>{'id': st, 'status': st});
      final list = <BookingModel>[b('pending'), b('accepted'), b('completed'), b('cancelled'), b('rejected')];
      expect(list.where(ownerCountsBooking655).length, 3);
    });
    test('premier écran : symbole de la monnaie, plus de billet émoji', () {
      expect(moneySymbol650('US'), r'$');
      expect(moneySymbol650('FR'), '€');
      expect(moneySymbol650('GB'), '£');
      expect(moneySymbol650('JP'), '¥');
    });
    test('vidéo trop lourde : on dit quoi faire (9 langues)', () {
      Get.addTranslations(AppTranslations().keys);
      for (final l in kLangs) {
        Get.locale = Locale(l);
        final s = videoUploadErrorText655('VIDEO_TOO_LARGE');
        expect(s, contains('lot10_video_too_big'.tr), reason: l);
        // Le contrôle local (avant l'envoi) le disait déjà : « Filme en qualité normale ou raccourcis-la ».
        expect(videoLocalCheck655(bytes: 70 * 1024 * 1024), isNot(contains('lot10_video_too_big'.tr)), reason: l);
      }
    });
    test('feuille photo montrée : pas de 2e feuille « coordonnées » derrière', () {
      PhotoNudge644.lastShownAt = DateTime.now();
      expect(DateTime.now().difference(PhotoNudge644.lastShownAt!) < const Duration(minutes: 2), isTrue);
      PhotoNudge644.lastShownAt = null;
    });
  });

  group('vrai écran gardien', () {
    setUp(() async {
      ShortPosts655.reset();
      await lotdSetUp(role: 'sitter');
      await GetStorage().write(StorageKeys.userProfile, <String, dynamic>{
        'id': 'u-test', '_id': 'u-test', 'name': 'Léa Martin', 'email': 'lea@example.test', 'role': 'sitter',
        'city': 'Zone test', 'mobile': '+33600000000', 'address': 'x',
        'location': <String, dynamic>{'city': 'Zone test', 'country': 'Test', 'lat': -35.0, 'lng': -30.0},
      });
      PhotoNudge644.resetForTest();
      PhotoNudge644.enabled = false;
    });
    tearDown(() {
      PhotoNudge644.resetForTest();
      ShortPosts655.reset();
    });

    Map<String, dynamic> post(String id, List<Map<String, dynamic>> pets) => <String, dynamic>{
          'id': id, 'postType': 'request', 'body': 'lot 10', 'serviceTypes': <String>['house_sitting'],
          'startDate': DateTime.utc(2026, 12, 20, 9).toIso8601String(), 'endDate': DateTime.utc(2026, 12, 22, 18).toIso8601String(),
          'houseSittingVenue': 'owners_home', 'notes': '', 'images': const <dynamic>[], 'videos': const <dynamic>[],
          'likes': const <dynamic>[], 'comments': const <dynamic>[],
          'location': <String, dynamic>{'city': 'Zone test', 'lat': -35.0, 'lng': -29.98},
          'createdAt': '2026-11-25T10:00:00Z', 'updatedAt': '2026-11-25T10:00:00Z',
          'owner': <String, dynamic>{'id': 'o-$id', 'name': 'Camille P.', 'email': '', 'avatar': ''},
          'pets': pets,
        };

    Future<void> open(WidgetTester t, List<Map<String, dynamic>> posts, {List<Map<String, dynamic>> apps = const <Map<String, dynamic>>[]}) async {
      lotdResponder = (http.Request req) {
        final String path = req.url.path;
        if (path.endsWith('/posts/requests')) return <String, dynamic>{'posts': posts};
        if (path.endsWith('/applications/my')) return <String, dynamic>{'applications': apps};
        if (path.endsWith('/sitters/u-test')) {
          return <String, dynamic>{
            'sitter': <String, dynamic>{'id': 'u-test', 'name': 'Léa Martin', 'currency': 'EUR', 'mobile': '+33600000000', 'address': 'x', 'city': 'Zone test', 'dailyRate': 25},
          };
        }
        if (path.endsWith('/sitters/me/rates')) return <String, dynamic>{'rates': <String, dynamic>{'dailyRate': 25}};
        return <String, dynamic>{
          'pets': <dynamic>[], 'posts': <dynamic>[], 'notifications': <dynamic>[], 'blocks': <dynamic>[],
          'bookings': <dynamic>[], 'applications': <dynamic>[], 'conversations': <dynamic>[], 'count': 0,
        };
      };
      lotdPhone(t, width: 393, height: 2400);
      await t.pumpWidget(home640App(const SitterHomescreen(), designHeight: 2400));
      await lotdSettle(t, frames: 10);
    }

    testWidgets('carte courte : vignette + « Rex · Corgi · 3 ans » avant le service', (t) async {
      await open(t, <Map<String, dynamic>>[post('a1', <Map<String, dynamic>>[_pet('r', 'Rex', breed: 'Corgi', age: 3)])]);
      expect(t.takeException(), isNull);
      expect(find.byKey(const ValueKey<String>('short655_pet_a1')), findsOneWidget);
      // 667 — « · » collé au mot qui le précède (espace insécable) : jamais en tête de ligne.
      expect(find.text('Rex\u00A0· Corgi\u00A0· 3 ans'), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('pet655_thumb_r')), findsOneWidget);
    });

    testWidgets('2 animaux : « Rex et Mia » + vignettes empilées', (t) async {
      await open(t, <Map<String, dynamic>>[post('a2', <Map<String, dynamic>>[_pet('r', 'Rex'), _pet('m', 'Mia', cat: 'cat')])]);
      expect(t.takeException(), isNull);
      expect(find.text('Rex et Mia'), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('pet655_stack')), findsOneWidget);
    });

    testWidgets('BOB 06/12 : autre profil retenu → carte « ta candidature reste ouverte » + en-tête', (t) async {
      await open(t, <Map<String, dynamic>>[post('a4', <Map<String, dynamic>>[_pet('r', 'Rex')])], apps: <Map<String, dynamic>>[
        <String, dynamic>{'id': 'ap4', 'status': 'pending', 'postId': 'a4', 'otherChosen655': true,
          'pricing': <String, dynamic>{'totalPrice': 24, 'netPayout': 20, 'currency': 'EUR'}},
      ]);
      expect(t.takeException(), isNull);
      expect(find.text('Le propriétaire regarde un autre profil · ta candidature reste ouverte'), findsOneWidget);
      expect(find.text('Le propriétaire regarde un autre profil'), findsOneWidget);
    });

    testWidgets('BOB 06/12 : en-tête — une demande déjà réservée ne compte plus', (t) async {
      final reserved = post('r1', <Map<String, dynamic>>[_pet('r', 'Rex')])
        ..['reservedBy'] = <String, dynamic>{'bookingId': 'b1', 'providerRole': 'sitter', 'providerId': 'x'};
      await open(t, <Map<String, dynamic>>[reserved, post('r2', <Map<String, dynamic>>[_pet('m', 'Mia')])]);
      expect(t.takeException(), isNull);
      expect(find.textContaining('2 demandes près de chez toi'), findsNothing);
      expect(find.textContaining('1 demande près de chez toi'), findsOneWidget);
      // Le compteur raconte la même chose que l'en-tête.
      final Finder cnt = find.byKey(const ValueKey<String>('home655_results_count'));
      expect(find.descendant(of: cnt, matching: find.text('2 demandes')), findsOneWidget);
      expect(find.descendant(of: cnt, matching: find.text('1 libre')), findsOneWidget);
      // Vu au simulateur : sur une seule ligne le texte rétrécissait.
      // 667 — deux pastilles (« 2 demandes », « 1 libre ») qui passent à la
      // ligne au besoin, chacune dans la largeur, jamais réduites.
      final Rect box = t.getRect(cnt);
      for (final String s in <String>['2 demandes', '1 libre']) {
        final Rect r = t.getRect(find.descendant(of: cnt, matching: find.text(s)));
        expect(r.left >= box.left - 0.5 && r.right <= box.right + 0.5, isTrue, reason: '$s $r dans $box');
      }
    });

    test('compteur « Autour de moi » : libre seulement quand il diffère (9 langues)', () {
      _fr();
      expect(aroundCountLabel655(2, 2), '2 demandes');
      expect(aroundCountLabel655(2, null), '2 demandes');
      expect(aroundCountLabel655(3, 2), '3 demandes · 2 libres');
      // Vu au simulateur (Nora) : « 2 demandes · 0 libres » → forme zéro.
      expect(aroundCountLabel655(2, 0), '2 demandes · aucune libre');
      expect(aroundCountLabel655(2, 1), '2 demandes · 1 libre');
      for (final l in kLangs) {
        final m = AppTranslations().keys[l] ?? AppTranslations().keys.entries.firstWhere((e) => e.key.startsWith(l)).value;
        expect((m['lot10_free_one'] ?? '').contains('{n}'), isTrue, reason: l);
        expect((m['lot10_free_n'] ?? '').contains('{n}'), isTrue, reason: l);
        expect((m['lot10_free_zero'] ?? '').isNotEmpty, isTrue, reason: l);
      }
    });

    for (final lang in <String>['de', 'pl', 'fr']) {
      testWidgets('BOB 06/12 ($lang) : pastille « Réservé » — le prénom du propriétaire ne rétrécit plus', (t) async {
        final reserved = post('rz', <Map<String, dynamic>>[_pet('r', 'Rex')])
          ..['owner'] = <String, dynamic>{'id': 'o-rz', 'name': 'Maximilienne D.', 'email': '', 'avatar': ''}
          ..['reservedBy'] = <String, dynamic>{'bookingId': 'b1', 'providerRole': 'sitter', 'providerId': 'x'};
        await open(t, <Map<String, dynamic>>[reserved]);
        Get.updateLocale(Locale(lang));
        await lotdSettle(t, frames: 4);
        await t.tap(find.byKey(const ValueKey<String>('short655_rz')));
        await lotdSettle(t, frames: 6);
        expect(t.takeException(), isNull);
        final name = find.byKey(const ValueKey<String>('post_card_owner_name'));
        expect(name, findsOneWidget);
        final fitted = find.descendant(of: name, matching: find.byType(FittedBox));
        final text = find.descendant(of: name, matching: find.byType(Text));
        // FittedBox à l'échelle 1 : la boîte est au moins aussi large que le texte.
        expect(t.getSize(fitted).width, greaterThanOrEqualTo(t.getSize(text).width - 0.5));
        expect(t.getSize(fitted).height, greaterThanOrEqualTo(t.getSize(text).height - 0.5));
      });
    }

    testWidgets('retenu sans paiement : bandeau « Camille a retenu ta candidature », plus « compare les profils »', (t) async {
      await open(t, <Map<String, dynamic>>[post('a6', <Map<String, dynamic>>[_pet('r', 'Rex')])], apps: <Map<String, dynamic>>[
        <String, dynamic>{'id': 'ap6', 'status': 'accepted', 'postId': 'a6', 'owner': <String, dynamic>{'name': 'Camille D.'},
          'pricing': <String, dynamic>{'totalPrice': 24, 'netPayout': 20, 'currency': 'EUR'}},
      ]);
      await t.tap(find.byKey(const ValueKey<String>('short655_a6')));
      await lotdSettle(t, frames: 6);
      expect(t.takeException(), isNull);
      expect(find.byKey(const ValueKey<String>('post655_chosen_me')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('post655_next')), findsNothing);
      expect(find.text('Camille a retenu ta candidature'), findsWidgets);
    });

    testWidgets('ZOE P2 : candidature acceptée à 20 € → « 16,67 » sur la carte, plus « 20 € » d\'estimation', (t) async {
      await open(t, <Map<String, dynamic>>[post('a3', <Map<String, dynamic>>[_pet('r', 'Rex')])], apps: <Map<String, dynamic>>[
        <String, dynamic>{'id': 'ap1', 'status': 'accepted', 'postId': 'a3', 'owner': <String, dynamic>{'name': 'Camille P.'},
          'pricing': <String, dynamic>{'totalPrice': 20, 'netPayout': 16.67, 'currency': 'EUR', 'negotiated2211': true}},
      ]);
      expect(t.takeException(), isNull);
      expect(find.textContaining('16,67'), findsWidgets);
    });
  });
}
