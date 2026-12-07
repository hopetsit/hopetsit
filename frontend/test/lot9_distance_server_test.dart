// Lot 9 (BOB B, 06/12) — la MÊME distance des deux côtés : quand le serveur
// pose `distanceKm655` sur une demande vue par un prestataire, l'app affiche
// « à ~N km » (entier, comme chez le propriétaire) partout ; sinon, le calcul
// actuel. Champ présent ET absent, sur les 3 modèles et sur le vrai écran.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;

import 'package:hopetsit/models/nearby_request_model.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/provider_distance655.dart';
import 'package:hopetsit/utils/service_location587.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/views/pet_sitter/home/sitter_homescreen.dart';
import 'package:hopetsit/views/pet_sitter/widgets/short_post_card655.dart';
import 'package:hopetsit/views/shared/photo_nudge644.dart';

import 'home640_harness.dart';
import 'lotd_harness.dart';

const double kLat = -35.0;
const double kLng = -30.0;

Map<String, dynamic> _post(String id, double kmEast, {Object? server}) => <String, dynamic>{
      'id': id,
      'postType': 'request',
      'body': 'lot 9',
      'serviceTypes': <String>['house_sitting'],
      'startDate': DateTime.utc(2026, 12, 20, 9).toIso8601String(),
      'endDate': DateTime.utc(2026, 12, 22, 18).toIso8601String(),
      'houseSittingVenue': 'owners_home',
      'notes': '',
      'images': const <dynamic>[],
      'videos': const <dynamic>[],
      'likes': const <dynamic>[],
      'comments': const <dynamic>[],
      'location': <String, dynamic>{'city': 'Zone test', 'lat': kLat, 'lng': kLng + kmEast / 91.2},
      'createdAt': '2026-11-25T10:00:00Z',
      'updatedAt': '2026-11-25T10:00:00Z',
      'owner': <String, dynamic>{'id': 'o-$id', 'name': 'Camille Proprio', 'email': '', 'avatar': ''},
      'pets': <Map<String, dynamic>>[
        <String, dynamic>{'id': 'p-$id', 'petName': 'Rex', 'avatar': '', 'photos': <String>[], 'breed': 'x', 'age': 3, 'sex': 'male'},
      ],
      if (server != null) 'distanceKm655': server,
    };

void main() {
  group('helpers', () {
    test('serverKm655 : nombre, chaîne, absent, invalide', () {
      expect(serverKm655(8), 8);
      expect(serverKm655('7.6'), 7.6);
      expect(serverKm655(null), isNull);
      expect(serverKm655('abc'), isNull);
      expect(serverKm655(-1), isNull);
      expect(serverKm655(double.nan), isNull);
    });
    test('providerKmLabel655 : serveur « ~8 km » avant le calcul', () {
      Get.locale = const Locale('fr');
      expect(providerKmLabel655(serverKm: 7.6, calcKm: 3.8, lang: 'fr'), '~8 km');
      expect(providerKmLabel655(serverKm: 0.4, lang: 'fr'), '~1 km');
      expect(providerKmLabel655(calcKm: 3.8, lang: 'fr'), '3,8 km');
      expect(providerKmLabel655(lang: 'fr'), '');
      expect(providerSortKm655(serverKm: 8, calcKm: 3), 8);
      expect(providerSortKm655(calcKm: 3, fallback: 9), 3);
      expect(providerSortKm655(fallback: 9), 9);
    });
  });

  group('modèles', () {
    test('NearbyRequestPost (/posts/requests/nearby)', () {
      final j = <String, dynamic>{'id': 'a', 'location': <String, dynamic>{'lat': 1, 'lng': 2}, 'distanceKm': 0.4};
      expect(NearbyRequestPost.fromJson(<String, dynamic>{...j, 'distanceKm655': 8}).distanceKm655, 8);
      expect(NearbyRequestPost.fromJson(j).distanceKm655, isNull);
    });
    test('PostModel (/posts, /posts/by-id/:id) + copyWith garde le champ', () {
      final p = PostModel.fromJson(_post('a', 2, server: 8));
      expect(p.distanceKm655, 8);
      expect(p.copyWith(likesCount: 3).distanceKm655, 8);
      expect(PostModel.fromJson(_post('b', 2)).distanceKm655, isNull);
    });
    test('MyApplication651 (/applications/my)', () {
      final j = <String, dynamic>{'id': 'x', 'status': 'pending', 'postId': 'p1'};
      expect(MyApplication651.fromJson(<String, dynamic>{...j, 'distanceKm655': 8}).distanceKm655, 8);
      expect(MyApplication651.fromJson(j).distanceKm655, isNull);
    });
  });

  group('BOB 06/12 — lieu de RDV masqué avant paiement', () {
    test('serviceLocationDisplay : masqué → phrase claire ; rempli → inchangé', () {
      Get.addTranslations(<String, Map<String, String>>{
        'fr': <String, String>{
          'mp655_after_booking': 'Lieu de rendez-vous communiqué après la réservation',
          'svc587_show_meeting': 'Point de rendez-vous',
        },
      });
      Get.locale = const Locale('fr');
      expect(serviceLocationDisplay('meeting_point', meetingPoint: '', meetingHidden: true),
          'Lieu de rendez-vous communiqué après la réservation');
      expect(serviceLocationDisplay('', meetingHidden: true),
          'Lieu de rendez-vous communiqué après la réservation');
      expect(serviceLocationDisplay('meeting_point', meetingPoint: 'Parc Monceau', meetingHidden: true),
          'Point de rendez-vous · Parc Monceau');
      expect(serviceLocationDisplay('meeting_point', meetingPoint: 'Parc Monceau'),
          'Point de rendez-vous · Parc Monceau');
      expect(serviceLocationDisplay('meeting_point', meetingPoint: ''), 'Point de rendez-vous');
    });
    test('les 4 modèles lisent meetingPointHidden655 (présent / absent)', () {
      final post = _post('m', 1)..['meetingPoint'] = ''..['meetingPointHidden655'] = true;
      expect(PostModel.fromJson(post).meetingPointHidden655, isTrue);
      expect(PostModel.fromJson(post).copyWith(likesCount: 1).meetingPointHidden655, isTrue);
      expect(PostModel.fromJson(_post('n', 1)).meetingPointHidden655, isFalse);
      expect(NearbyRequestPost.fromJson(<String, dynamic>{'id': 'a', 'meetingPointHidden655': true}).meetingPointHidden655, isTrue);
      expect(NearbyRequestPost.fromJson(<String, dynamic>{'id': 'a'}).meetingPointHidden655, isFalse);
      expect(BookingModel.fromJson(<String, dynamic>{'id': 'b', 'meetingPointHidden655': true}).meetingPointHidden655, isTrue);
      expect(BookingModel.fromJson(<String, dynamic>{'id': 'b'}).meetingPointHidden655, isFalse);
    });
    test('9 langues : la phrase existe, jamais vide ni « — »', () {
      Get.addTranslations(AppTranslations().keys);
      for (final l in const ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja']) {
        Get.locale = Locale(l);
        final v = 'mp655_after_booking'.tr;
        expect(v, isNot('mp655_after_booking'), reason: l);
        expect(v.trim(), isNot(anyOf('', '—', '-')), reason: l);
      }
    });
  });

  group('vrai écran gardien', () {
    setUpAll(() async {
      GoogleFonts.config.allowRuntimeFetching = false;
      await home640LoadIconFont();
    });
    setUp(() async {
      ShortPosts655.reset();
      await lotdSetUp(role: 'sitter');
      await GetStorage().write(StorageKeys.userProfile, <String, dynamic>{
        'id': 'u-test', '_id': 'u-test', 'name': 'Léa Martin', 'email': 'lea@example.test', 'role': 'sitter',
        'city': 'Zone test', 'mobile': '+33600000000', 'address': 'x',
        'location': <String, dynamic>{'city': 'Zone test', 'country': 'Test', 'lat': kLat, 'lng': kLng},
      });
      PhotoNudge644.resetForTest();
      PhotoNudge644.enabled = false;
    });
    tearDown(() {
      PhotoNudge644.resetForTest();
      ShortPosts655.reset();
    });

    Future<void> open(WidgetTester t, List<Map<String, dynamic>> posts) async {
      lotdResponder = (http.Request req) {
        final String path = req.url.path;
        if (path.endsWith('/posts/requests')) return <String, dynamic>{'posts': posts};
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

    testWidgets('champ PRÉSENT : « à ~8 km » (serveur), jamais le calcul « 2,0 km »', (t) async {
      await open(t, <Map<String, dynamic>>[_post('srv', 2, server: 7.6)]);
      expect(t.takeException(), isNull);
      expect(find.byType(ShortPostCard655), findsOneWidget);
      expect(find.textContaining('à ~8 km'), findsOneWidget);
      expect(find.textContaining(RegExp(r'à 2[,.]\d km')), findsNothing);
    });

    testWidgets('champ ABSENT : calcul actuel « à 2,0 km »', (t) async {
      await open(t, <Map<String, dynamic>>[_post('calc', 2)]);
      expect(t.takeException(), isNull);
      expect(find.textContaining(RegExp(r'à 2[,.]\d km')), findsOneWidget);
      expect(find.textContaining('~'), findsNothing);
    });
  });
}
