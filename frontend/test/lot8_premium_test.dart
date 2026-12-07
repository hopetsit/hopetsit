// 655 lot 8 (BOB : « on les corrige TOUS ») — prix frais compris partout,
// distance du prestataire = profil → point affiché, libellés jamais coupés,
// ligne du haut sur plusieurs demandes, repères de mesure par liste, bouton
// lecture dans la bulle du 1er appui.
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/cand655_i18n.dart';
import 'package:hopetsit/models/sitter_model.dart';
import 'package:hopetsit/models/walker_model.dart';
import 'package:hopetsit/utils/km655.dart';
import 'package:hopetsit/utils/owner_fee655.dart';
import 'package:hopetsit/utils/provider_distance655.dart';
import 'package:hopetsit/utils/video655.dart';
import 'package:hopetsit/views/map/pawmap_person.dart';
import 'package:hopetsit/views/map/widgets/pawmap_focus_card.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/sitter_card.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/walker_card.dart';
import 'package:hopetsit/views/pet_sitter/widgets/short_post_card655.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';

Widget _app(Widget child, {Size size = const Size(393, 852), double scale = 1}) => MediaQuery(
      data: MediaQueryData(size: size, textScaler: TextScaler.linear(scale)),
      child: ScreenUtilInit(
        designSize: const Size(393, 852),
        builder: (_, __) => GetMaterialApp(
          translations: AppTranslations(),
          locale: const Locale('fr'),
          fallbackLocale: const Locale('en'),
          home: Scaffold(body: SingleChildScrollView(child: child)),
        ),
      ),
    );

const PresentationVideo655 _v = PresentationVideo655(
    url: 'https://x.test/v.mp4', thumbUrl: '', durationSec: 13, status: 'ready');

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  group('1. prix frais compris', () {
    test('même formule que la feuille PawMap : 30 € → 36 € (20 %), 25,50 € Top → 29,32 € (comme le serveur)', () {
      expect(ownerPays655(30, 0.20), 36);
      expect(ownerPays655(25.5, 0.15), 29.32);
      expect(ownerPays655(0, 0.2), 0);
      expect(cardOwnerFee655('owner', 's1', isTop: false), 0.20);
      expect(cardOwnerFee655('', 's1', isTop: true), 0.15); // invité = paiera
      expect(cardOwnerFee655('sitter', 's1', isTop: false), isNull);
      expect(cardOwnerFee655('walker', 's1', isTop: false), isNull);
    });

    testWidgets('carte Pet-sitters de l\'accueil : « 36 € » + « frais compris », plus « 30 € »', (t) async {
      final s = SitterModel.fromJson(<String, dynamic>{'id': 's1', 'name': 'Inès P.', 'dailyRate': 30, 'currency': 'EUR'});
      await t.pumpWidget(_app(SitterCard(sitter: s, onTap: () {}, onSendRequest: () {})));
      await t.pump(const Duration(milliseconds: 80));
      expect(find.textContaining('36'), findsWidgets);
      expect(find.textContaining('30'), findsNothing);
      expect(find.byKey(const ValueKey<String>('fees655_included')), findsOneWidget);
    });

    testWidgets('carte Promeneurs : 20 € la balade → 24 € frais compris', (t) async {
      final w = WalkerModel.fromJson(<String, dynamic>{
        'id': 'w1', 'name': 'Paul M.', 'currency': 'EUR',
        'walkRates': [
          {'durationMinutes': 60, 'basePrice': 20, 'currency': 'EUR', 'enabled': true},
        ],
      });
      await t.pumpWidget(_app(WalkerCard(walker: w, onRequestWalk: () {})));
      await t.pump(const Duration(milliseconds: 80));
      expect(find.textContaining('24'), findsWidgets);
      expect(find.byKey(const ValueKey<String>('fees655_included')), findsOneWidget);
    });
  });

  group('3. distance du prestataire', () {
    test('profil : lat/lng, latitude/longitude ou coordinates [lng, lat]', () {
      expect(profilePointOf655({'location': {'lat': 1.5, 'lng': 2.5}}), (lat: 1.5, lng: 2.5));
      expect(profilePointOf655({'location': {'type': 'Point', 'coordinates': [70.22, -49.35]}}), (lat: -49.35, lng: 70.22));
      expect(profilePointOf655({'latitude': 3, 'longitude': 4}), (lat: 3.0, lng: 4.0));
      expect(profilePointOf655({'location': {'coordinates': [0, 0]}}), isNull);
      expect(profilePointOf655(null), isNull);
    });
    test('même chiffre partout : profil → point affiché, écrit comme sur la PawMap', () {
      final km = providerKm655((lat: 48.8566, lng: 2.3522), 48.8566 + 0.0045, 2.3522);
      expect(km, closeTo(0.5, 0.01));
      expect(pawKm655(km!, lang: 'fr'), 'moins de 1 km');
      expect(providerKm655(null, 1, 2), isNull);
      expect(providerKm655((lat: 1, lng: 2), null, 2), isNull);
    });
    testWidgets('carte courte de l\'accueil : « à moins de 1 km » (jamais de mètres : positions floutées)', (t) async {
      Get.addTranslations(<String, Map<String, String>>{'fr': cand655I18n['fr']!});
      await t.pumpWidget(_app(ShortPostCard655(
        postId: 'p1', accent: const Color(0xFF2563EB), title: 'Garde · Rex', dates: '26 → 29 déc.',
        km: 1, kmExact: 0.5, city: 'Zone test', gain: '132 €', hint: '',
        sent: false, reserved: false, boosted: false, onOpen: () {},
      )));
      await t.pump(const Duration(milliseconds: 80));
      expect(find.textContaining('à moins de 1 km'), findsOneWidget);
    });
  });

  group('4-5. libellés', () {
    test('« 2 demandes » et « sur tes 2 demandes » dans les 9 langues', () {
      for (final l in <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja']) {
        final m = cand655I18n[l]!;
        expect(m['home655_requests_n'], contains('{n}'), reason: l);
        expect(m['home655_requests_one'], isNotEmpty, reason: l);
        expect(m['cand655_hero_multi'], allOf(contains('{c}'), contains('{k}')), reason: l);
        expect(m['post655_dist'], contains('{d}'), reason: l);
        for (final v in [m['home655_requests_n']!, m['home655_requests_one']!]) {
          expect(v.contains('…'), isFalse, reason: l);
        }
      }
    });
    test('ligne du haut : 2 demandes ouvertes → « 7 candidats sur tes 2 demandes »', () {
      Get.locale = const Locale('fr', 'FR');
      Get.addTranslations(<String, Map<String, String>>{'fr_FR': cand655I18n['fr']!});
      final line = heroReachLine655(<String, OwnerReach655>{
        'p1': const OwnerReach655(postId: 'p1', notified: 1, candidates: 6),
        'p2': const OwnerReach655(postId: 'p2', notified: 1, candidates: 1, walking: true),
      }, loaded: true);
      expect(line, '7 candidats sur tes 2 demandes');
      final one = heroReachLine655(<String, OwnerReach655>{
        'p1': const OwnerReach655(postId: 'p1', notified: 12, candidates: 6),
      }, loaded: true);
      expect(one, '12 gardiens prévenus · 6 candidats');
    });
    test('ligne du haut : reachSummary655 du serveur fait foi', () {
      Get.locale = const Locale('fr', 'FR');
      Get.addTranslations(<String, Map<String, String>>{'fr_FR': cand655I18n['fr']!});
      final reach = <String, OwnerReach655>{
        'p1': const OwnerReach655(postId: 'p1', notified: 9, candidates: 6),
        'p2': const OwnerReach655(postId: 'p2', notified: 9, candidates: 1),
      };
      final multi = OwnerReachSummary655.tryParse(
          {'requests': 2, 'notified': 12, 'candidates': 7, 'pending': 5, 'latestPostId': 'p2'});
      expect(heroReachLine655(reach, loaded: true, summary: multi),
          '12 gardiens prévenus · 7 candidats sur tes 2 demandes');
      final single = OwnerReachSummary655.tryParse(
          {'requests': 1, 'notified': 12, 'candidates': 7, 'pending': 7, 'latestPostId': 'p1'});
      expect(heroReachLine655(reach, loaded: true, summary: single),
          '12 gardiens prévenus · 7 candidats');
      final none = OwnerReachSummary655.tryParse(
          {'requests': 0, 'notified': 0, 'candidates': 0, 'pending': 0, 'latestPostId': null});
      expect(heroReachLine655(reach, loaded: true, summary: none), isNull);
      final zero = OwnerReachSummary655.tryParse(
          {'requests': 2, 'notified': 0, 'candidates': 6, 'pending': 6});
      expect(heroReachLine655(reach, loaded: true, summary: zero), '6 candidats sur tes 2 demandes');
      final rien = OwnerReachSummary655.tryParse(
          {'requests': 1, 'notified': 0, 'candidates': 0, 'pending': 0});
      expect(heroReachLine655(reach, loaded: true, summary: rien), '');
      // Champ absent (ancien serveur) : comportement d'avant, rien d'inventé.
      expect(OwnerReachSummary655.tryParse(null), isNull);
      expect(OwnerReachSummary655.tryParse({'requests': 2}), isNull);
      expect(heroReachLine655(reach, loaded: true, summary: null),
          '7 candidats sur tes 2 demandes');
    });
    test('chargement : le résumé est lu à la racine de GET /posts/my', () async {
      final saved = fetchMyPosts655;
      fetchMyPosts655 = () async => {
            'posts': [
              {'id': 'p1', 'status': 'open', 'reach0512': {'notified': 3, 'candidates': 1}},
            ],
            'reachSummary655': {'requests': 1, 'notified': 3, 'candidates': 1, 'pending': 1, 'latestPostId': 'p1'},
          };
      await loadOwnerReach655();
      expect(ownerReachSummary655.value?.notified, 3);
      fetchMyPosts655 = () async => {'posts': []};
      await loadOwnerReach655();
      expect(ownerReachSummary655.value, isNull);
      fetchMyPosts655 = saved;
    });
  });

  test('7. chaque liste a son repère de mesure', () {
    expect(kEvWalkersListVideoPlayed655, 'app_accueil_promeneurs_video_lue');
    expect(kEvSittersListVideoPlayed655, 'app_accueil_gardiens_video_lue');
    expect({kEvWalkersListVideoPlayed655, kEvSittersListVideoPlayed655, kEvCandVideoPlayed655, kEvPawMapVideoPlayed655}.length, 4);
  });

  group('8. bulle du 1er appui', () {
    PawFocusCard card({PresentationVideo655? video, VoidCallback? onPlay}) => PawFocusCard(
          info: PawFocusInfo(
            key: 's1', name: 'Inès P.', role: 'sitter', info: '36 €/jour',
            onOpen: () {}, video: video, onPlayVideo: onPlay,
          ),
          onClose: () {},
        );
    testWidgets('champ présent (simulé comme la couche serveur) → bouton lecture, appui = lecture', (t) async {
      var played = 0;
      await t.pumpWidget(_app(card(video: _v, onPlay: () => played++)));
      await t.pump(const Duration(milliseconds: 80));
      final play = find.descendant(
          of: find.byKey(const ValueKey<String>('focus_video655')),
          matching: find.byKey(const ValueKey<String>('video655_avatar_play')));
      expect(play, findsOneWidget);
      await t.tap(play);
      expect(played, 1);
      expect(PresentationVideo655.tryParse(<String, dynamic>{'url': 'https://x.test/v.mp4', 'durationSec': 13, 'status': 'ready'}), isNotNull);
    });
    testWidgets('champ absent → rien', (t) async {
      await t.pumpWidget(_app(card()));
      await t.pump(const Duration(milliseconds: 80));
      expect(find.byKey(const ValueKey<String>('video655_avatar_play')), findsNothing);
    });
  });

  test('8. épingle à 2 rôles : chaque onglet garde la vidéo de SON rôle', () {
    final v = {'url': 'https://x.test/v.mp4', 'durationSec': 30};
    final e = pawMapExpandRoles({
      'id': 'u1',
      'presentationVideo655': v,
      'roles': [
        {'id': 's1', 'role': 'sitter', 'presentationVideo655': v},
        {'id': 'w1', 'role': 'walker'},
      ],
    });
    expect(PresentationVideo655.tryParse(e.firstWhere((m) => m['role'] == 'sitter')['presentationVideo655']), isNotNull);
    expect(PresentationVideo655.tryParse(e.firstWhere((m) => m['role'] == 'walker')['presentationVideo655']), isNull);
  });
}
