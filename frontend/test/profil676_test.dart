// 676 (lot H, PAM) — points 7, 33 et 8 de Daniel (23/12) :
//   A. la fiche d'un propriétaire : même habillage que gardien et promeneur, vrai nom, tous ses animaux ;
//   B. toucher la photo ou le nom ouvre la fiche, dans les 3 rôles.
// Aucune date en dur : tout est relatif au jour de l'essai.
//   MEET667=<dossier> flutter test test/profil676_test.dart   → écrit aussi les images.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/profil676_i18n.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/owner_active_request.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/models/pet_map_item.dart';
import 'package:hopetsit/models/sitter_model.dart';
import 'package:hopetsit/services/propose_services_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/booking/widgets/rdv661.dart';
import 'package:hopetsit/views/friends/tabs/friends_ui.dart' show openMemberProfile;
import 'package:hopetsit/views/map/widgets/pet_bottom_sheet.dart';
import 'package:hopetsit/views/map/widgets/sitter_bottom_sheet.dart';
import 'package:hopetsit/views/pet_owner/booking-application/owner_booking_detail_screen.dart';
import 'package:hopetsit/views/pet_owner/booking/provider_sheet656.dart';
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart';
import 'package:hopetsit/views/pet_sitter/booking-application/sitter_booking_detail_screen.dart';
import 'package:hopetsit/views/pet_sitter/widgets/pet_sitter_application_card.dart';
import 'package:hopetsit/views/service_provider/owner_profile_view_screen.dart';
import 'package:hopetsit/views/service_provider/service_provider_detail_screen.dart';
import 'package:hopetsit/views/service_provider/walker_detail_screen.dart';
import 'package:hopetsit/views/service_provider/widgets/owner_profile676.dart';
import 'package:hopetsit/views/service_provider/widgets/profile_kit670.dart';
import 'package:hopetsit/views/service_provider/widgets/public_profile_kit.dart' show PublicProfileHero;

import 'package:hopetsit/utils/video655.dart';
import 'package:hopetsit/utils/ux651.dart' show dateRange651;
import 'package:hopetsit/views/booking/booking_agreement_screen.dart';
import 'package:hopetsit/views/map/widgets/pawmap_sheets.dart';
import 'package:hopetsit/views/service_provider/widgets/owner_requests_card.dart';

import 'lotd_harness.dart';
import 'meet667_bench.dart';
import 'zoe676i_dates.dart';

const List<String> _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const String _ownerId = '64b0000000000000000000a1';
final DateTime _joined = DateTime(DateTime.now().year - 1, 3, 15, 12);
const String _bio = 'Je vis avec Rex, Mia et Lou près du parc. On marche beaucoup, et on adore les nouvelles rencontres.';

Finder _k(String k) => find.byKey(ValueKey<String>(k));

Map<String, dynamic> _public() => <String, dynamic>{
      'id': _ownerId,
      'name': 'Camille D.',
      'avatar': ph('camille'),
      'bio': _bio,
      'city': 'Paris',
      'createdAt': _joined.toUtc().toIso8601String(),
      'pets': <Map<String, dynamic>>[
        <String, dynamic>{'id': 'p1', 'petName': 'Rex', 'breed': 'Golden retriever', 'category': 'dog', 'age': 3, 'avatar': ph('rex1')},
        <String, dynamic>{'id': 'p2', 'petName': 'Mia', 'breed': 'Européen', 'category': 'cat', 'age': 1, 'avatar': ph('mia1')},
        <String, dynamic>{'id': 'p3', 'petName': 'Lou', 'breed': '', 'category': 'rabbit', 'age': null, 'avatar': ''},
      ],
    };

PostPet _pet(String id, String name) => PostPet.fromJson(<String, dynamic>{'id': id, 'petName': name, 'category': 'dog'});

OwnerActiveRequest _request() {
  final DateTime d = DateTime.now().add(const Duration(days: 20));
  return OwnerActiveRequest(
    id: 'r1',
    ownerId: _ownerId,
    serviceTypes: const <String>['pet_sitting'],
    startDate: d,
    endDate: d.add(const Duration(days: 3)),
    city: 'Paris',
    distanceKm: 3,
    budget: 120,
    currency: 'EUR',
    petIds: const <String>['p1'],
    pets: const <OwnerActiveRequestPet>[OwnerActiveRequestPet(id: 'p1', name: 'Rex', category: 'dog')],
  );
}

Widget _fiche({String name = '', List<PostPet> pets = const <PostPet>[], bool request = false, Future<Map<String, dynamic>?> Function(String)? loader}) =>
    OwnerProfileViewScreen(
      ownerId: _ownerId,
      ownerName: name,
      pets: pets,
      profileLoader: loader ?? (_) async => _public(),
      requestsLoader: (_) async => request ? <OwnerActiveRequest>[_request()] : const <OwnerActiveRequest>[],
      proposer: (_, __) async => OwnerRequestApplyState.sent,
    );

Map<String, dynamic> _bookingJson({bool walk = false, String pay = 'paid', bool meeting = true}) {
  final DateTime s = DateTime.now().add(const Duration(days: 6));
  return <String, dynamic>{
    'id': '64b0000000000000000000b1',
    'status': pay == 'paid' ? 'paid' : 'accepted',
    'paymentStatus': pay,
    'date': s.toUtc().toIso8601String(),
    'startDate': s.toUtc().toIso8601String(),
    'serviceType': walk ? 'dog_walking' : 'pet_sitting',
    'pets': <Map<String, dynamic>>[
      <String, dynamic>{'id': 'p1', 'petName': 'Rex', 'category': 'dog'},
    ],
    'owner': <String, dynamic>{'id': _ownerId, 'name': 'Camille Durand', 'avatar': ph('camille')},
    (walk ? 'walker' : 'sitter'): <String, dynamic>{'id': walk ? 'w-1' : 's-1', 'name': 'Paul Martin', 'avatar': ph('paul')},
    'providerRole': walk ? 'walker' : 'sitter',
    'pricing': <String, dynamic>{'basePrice': 5, 'totalPrice': 6, 'currency': 'EUR'},
    'totalAmount': 6,
    'createdAt': DateTime.now().subtract(const Duration(days: 2)).toUtc().toIso8601String(),
    if (meeting) 'meeting661': <String, dynamic>{'ownerFirstName': 'Camille', 'providerFirstName': 'Paul', 'placeLabel': 'owner_home'},
  };
}

Future<void> _as(WidgetTester t, String role) async {
  await t.runAsync(() => bSetUp(role));
  Get.find<AuthController>().userRole.value = role;
  lotdResponder = (req) {
    if (req.url.path.contains('/users/owners/')) return <String, dynamic>{'owner': _public()};
    return Map<String, dynamic>.of(bEmpty);
  };
}

Future<void> _pump(WidgetTester t, Widget w, Fmt f) async {
  bWindow(t, f);
  await t.pumpWidget(bApp(w, f));
  await bSettle(t);
}

/// Touche [f] et attend l'écran suivant.
Future<void> _tap(WidgetTester t, Finder f) async {
  await t.ensureVisible(f);
  await t.pump();
  await t.tap(f);
  await bSettle(t);
}

OwnerProfileViewScreen _opened(WidgetTester t) => t.widget<OwnerProfileViewScreen>(find.byType(OwnerProfileViewScreen));

void main() {
  setUpAll(bSetUpAll);
  tearDown(bTearDown);

  group('A — ce que la fiche dit (fonctions pures)', () {
    setUp(() {
      Get.addTranslations(AppTranslations().keys);
    });
    test('nom : celui du serveur quand on ne le connaît pas, ou quand il est plus complet', () {
      String n(String g, String s) => ownerName676(g, s, generic: 'Utilisateur');
      expect(n('', 'Camille D.'), 'Camille D.');
      expect(n('Utilisateur', 'Camille D.'), 'Camille D.');
      expect(n('Camille', 'Camille D.'), 'Camille D.');
      expect(n('Camille Durand', 'Camille D.'), 'Camille Durand');
      expect(n('Cam', 'Camille D.'), 'Cam', reason: 'un début de mot n\'est pas le même prénom');
      expect(n('Camille D.', ''), 'Camille D.');
      expect(n('Utilisateur', ''), '');
    });
    test('animaux : ceux de la demande d\'abord, puis les autres, sans doublon', () {
      final List<PostPet> all = <PostPet>[_pet('p3', 'Lou'), _pet('p2', 'Mia'), _pet('p1', 'Rex')];
      List<String> names(List<PostPet> a) => ownerPets676(a, all).map((p) => p.petName).toList();
      expect(names(<PostPet>[_pet('p1', 'Rex')]), <String>['Rex', 'Lou', 'Mia']);
      expect(names(<PostPet>[_pet('', 'rex ')]), <String>['rex', 'Lou', 'Mia']);
      expect(names(const <PostPet>[]), <String>['Lou', 'Mia', 'Rex']);
      expect(ownerPets676(<PostPet>[_pet('p1', 'Rex')], const <PostPet>[]).length, 1);
      // Deux animaux différents qui portent le même nom restent deux.
      expect(ownerPets676(<PostPet>[_pet('p1', 'Rex')], <PostPet>[_pet('p9', 'Rex')]).length, 2);
    });
    test('9 langues : mêmes clés, rien de vide, pluriels polonais', () {
      final Set<String> ref = profil676I18n['fr']!.keys.toSet();
      expect(profil676I18n.keys.toSet(), _langs.toSet());
      for (final String l in _langs) {
        expect(profil676I18n[l]!.keys.toSet(), ref, reason: l);
        expect(profil676I18n[l]!.values.every((v) => v.trim().isNotEmpty), isTrue, reason: l);
        Get.locale = Locale(l);
        expect(petsText676(3), contains('3'), reason: l);
        final String since = memberSince676(_joined.toUtc().toIso8601String());
        expect(since, contains('${_joined.year}'), reason: l);
        expect(since, isNot(contains('{')), reason: l);
      }
      Get.locale = const Locale('pl');
      expect(<int>[1, 3, 5, 12, 22].map(petsText676), <String>['1 zwierzę', '3 zwierzęta', '5 zwierząt', '12 zwierząt', '22 zwierzęta']);
      expect(memberSince676(_joined.toIso8601String()), 'W HoPetSit od marca ${_joined.year}');
      Get.locale = const Locale('fr');
      expect(memberSince676(_joined.toIso8601String()), 'Membre depuis mars ${_joined.year}');
      expect(memberSince676(null), '');
      expect(memberSince676('bientôt'), '');
    });
  });

  group('A — la fiche', () {
    for (final String role in <String>['owner', 'sitter', 'walker']) {
      testWidgets('ouverte par un lien, vue par $role : vrai nom, 3 animaux, habillage moderne', (t) async {
        await _as(t, role);
        await _pump(t, _fiche(name: role == 'owner' ? '' : 'Utilisateur', request: true), kClair);
        expect(t.takeException(), isNull);
        expect(find.byType(Profile670), findsOneWidget);
        expect(find.byType(PublicProfileHero), findsNothing);
        expect(t.widget<Text>(_k('profile670_name')).data, 'Camille D.');
        expect(find.text('Utilisateur'), findsNothing);
        for (final String n in <String>['Rex', 'Mia', 'Lou']) {
          expect(find.descendant(of: _k('owner676_pets'), matching: find.text(n)), findsOneWidget, reason: n);
        }
        expect(find.text('3 animaux'), findsOneWidget);
        expect(find.text('Membre depuis mars ${_joined.year}'), findsOneWidget);
        expect(find.text('À propos de Camille'), findsOneWidget);
        expect(find.text('À propos de moi'), findsNothing);
        // Rien d'inventé pour un propriétaire.
        for (final String k in <String>['profile670_rates', 'profile670_new', 'profile670_reviews', 'profile670_services', 'profile670_meet', 'profile670_verified']) {
          expect(_k(k), findsNothing, reason: k);
        }
        // Fonctions gardées : candidature et « Écrire » pour un prestataire seulement.
        final Matcher one = role == 'owner' ? findsNothing : findsOneWidget;
        expect(_k('owner_requests_card'), one);
        expect(_k('owner_request_propose_r1'), one);
        expect(_k('owner_profile_message'), one);
        if (role != 'owner') expect(find.text('Écrire à Camille'), findsOneWidget);
      });
    }

    testWidgets('par le vrai chemin du lien (/member/owner/<id>) et la vraie route du serveur', (t) async {
      await _as(t, 'sitter');
      await _pump(t, const Scaffold(body: Text('accueil')), kClair);
      openMemberProfile(userId: _ownerId, role: 'owner', name: '');
      await bSettle(t);
      expect(lotdRequests.where((r) => r.path.endsWith('/users/owners/$_ownerId/public')), hasLength(1));
      expect(t.widget<Text>(_k('profile670_name')).data, 'Camille D.');
      expect(find.text('Lou'), findsOneWidget);
    });

    testWidgets('ouverte depuis une demande : l\'animal de la demande d\'abord, puis les autres', (t) async {
      await _as(t, 'walker');
      await _pump(t, _fiche(name: 'Camille D.', pets: <PostPet>[_pet('p2', 'Mia')]), kClair);
      expect(find.byType(ProfilePet676), findsNWidgets(3));
      expect(t.widgetList<ProfilePet676>(find.byType(ProfilePet676)).map((w) => w.name), <String>['Mia', 'Rex', 'Lou']);
    });

    testWidgets('en attendant le serveur : pas de « Utilisateur » ; profil introuvable : « Utilisateur »', (t) async {
      await _as(t, 'sitter');
      bWindow(t, kClair);
      await t.pumpWidget(bApp(
          _fiche(name: 'Utilisateur', loader: (_) => Future<Map<String, dynamic>?>.delayed(const Duration(seconds: 2), () => null)), kClair));
      await t.pump(const Duration(milliseconds: 300));
      expect(find.text('Utilisateur'), findsNothing);
      await t.pump(const Duration(seconds: 3));
      expect(find.text('Utilisateur'), findsOneWidget);
      expect(t.takeException(), isNull);
    });

    testWidgets('« Identité vérifiée » le jour où le serveur le dit', (t) async {
      await _as(t, 'sitter');
      await _pump(t, _fiche(loader: (_) async => <String, dynamic>{..._public(), 'identityVerified': true}), kClair);
      expect(_k('profile670_verified'), findsOneWidget);
    });

    for (final String lang in _langs) {
      testWidgets('$lang : 320 px, clair et sombre, texte ×1,3 — ni débordement, ni clé brute, ni gris', (t) async {
        for (final bool dark in <bool>[false, true]) {
          await _as(t, 'walker');
          final Fmt f = Fmt('${lang}_320_${dark ? 'sombre' : 'clair'}', lang: lang, w: 320, h: 640, dark: dark, text: 1.3);
          await _pump(t, _fiche(request: true), f);
          for (int i = 0; i < 5; i++) {
            final Iterable<String> raw =
                t.widgetList<RichText>(find.byType(RichText)).map((w) => w.text.toPlainText()).where((s) => RegExp(r'\b(profil676|p670|owner_profile|pawmap586b|lot10)_').hasMatch(s));
            expect(raw, isEmpty, reason: f.name);
            await bShot(t, 'fiche_${f.name}_$i', f: f);
            await t.drag(_k('profile670_scroll'), const Offset(0, -420));
            await t.pump(const Duration(milliseconds: 300));
          }
          await t.pumpWidget(const SizedBox.shrink());
          await bTearDown();
        }
      });
    }

    for (final String role in <String>['sitter', 'walker', 'owner']) {
      for (final Fmt f in <Fmt>[kClair, kSombre]) {
        testWidgets('image $role ${f.name}', (t) async {
          await _as(t, role);
          await _pump(t, _fiche(request: true), f);
          await bShot(t, 'fiche_${role}_${f.name}_haut', f: f);
          await t.drag(_k('profile670_scroll'), const Offset(0, -900));
          await t.pump(const Duration(milliseconds: 400));
          await bShot(t, 'fiche_${role}_${f.name}_bas', f: f);
        });
      }
    }
  });

  group('B — la photo et le nom ouvrent la fiche', () {
    for (final (String role, bool walk) in <(String, bool)>[('owner', false), ('owner', true), ('sitter', false), ('walker', true)]) {
      testWidgets('« Mon rendez-vous » · $role${walk ? ' (promenade)' : ''}', (t) async {
        await _as(t, role);
        await _pump(
            t,
            Scaffold(
                body: SingleChildScrollView(
                    child: RdvBlock661(
                        booking: BookingModel.fromJson(_bookingJson(walk: walk)), isOwner: role == 'owner', accent: AppColors.roleAccent(role), onWrite: () {}))),
            kClair);
        await bShot(t, 'rdv_${role}_$walk');
        await _tap(t, _k('rdv661_who'));
        expect(t.takeException(), isNull);
        if (role != 'owner') {
          expect(_opened(t).ownerId, _ownerId);
        } else if (walk) {
          expect(t.widget<WalkerDetailScreen>(find.byType(WalkerDetailScreen)).walkerId, 'w-1');
        } else {
          expect(t.widget<ServiceProviderDetailScreen>(find.byType(ServiceProviderDetailScreen)).sitterId, 's-1');
        }
      });
    }

    for (final String role in <String>['sitter', 'walker']) {
      for (final String where in <String>['app676_face_a1', 'app676_name_a1']) {
        testWidgets('« Mes candidatures » · $role · $where', (t) async {
          await _as(t, role);
          await _pump(
              t,
              MyApplications651Screen(
                role: role,
                loader: () async => <Map<String, dynamic>>[
                  <String, dynamic>{
                    'id': 'a1', 'status': 'pending', 'serviceType': 'dog_walking', 'petName': 'Rex',
                    'startDate': DateTime.now().add(const Duration(days: 5)).toUtc().toIso8601String(),
                    'owner': <String, dynamic>{'id': _ownerId, 'name': 'Camille Durand', 'avatar': ph('camille')},
                    'pricing': <String, dynamic>{'totalPrice': 36.0, 'netPayout': 30.0, 'commissionRate': 0.2, 'currency': 'EUR'},
                  },
                ],
              ),
              kClair);
          await bShot(t, 'candidatures_$role');
          await _tap(t, _k(where));
          expect(_opened(t).ownerId, _ownerId);
          expect(t.widget<Text>(_k('profile670_name')).data, 'Camille D.');
        });
      }
    }

    for (final String where in <String>['demande676_face', 'demande676_name']) {
      testWidgets('carte « demande reçue » · $where ; « Voir profil » garde sa feuille', (t) async {
        await _as(t, 'sitter');
        int sheet = 0, outer = 0;
        await _pump(
            t,
            Scaffold(
                body: SingleChildScrollView(
                    child: GestureDetector(
              onTap: () => outer++, // la liste ouvre le détail au toucher de la carte
              child: PetSitterApplicationCard(
                onViewOwnerProfile: () => sheet++,
                application: PetSitterApplication(
                    id: 'x', petName: 'Rex', petType: 'dog', petImage: '', weight: '', height: '', color: '', date: '', time: '',
                    phoneNumber: '', email: '', location: 'Paris', ownerId: _ownerId, ownerName: 'Camille D.', ownerCity: 'Paris'),
              ),
            ))),
            kClair);
        await _tap(t, find.text('sitter_view_owner_profile'.tr));
        expect(sheet, 1);
        await _tap(t, _k(where));
        expect(_opened(t).ownerId, _ownerId);
        expect(outer, 0);
      });
    }

    for (final String where in <String>['detail676_owner_face', 'detail676_owner_name']) {
      testWidgets('détail d\'une réservation, prestataire · $where', (t) async {
        await _as(t, 'sitter');
        await _pump(t, SitterBookingDetailScreen(booking: BookingModel.fromJson(_bookingJson())), kClair);
        await bSettle(t);
        await _tap(t, _k(where));
        expect(_opened(t).ownerId, _ownerId);
      });
    }

    for (final String pay in <String>['paid', 'pending']) {
      for (final String where in <String>['booking_detail_party_tap656', 'booking_detail_name_tap657']) {
        testWidgets('détail d\'une réservation, propriétaire · $pay · $where : la fiche, sans feuille', (t) async {
          await _as(t, 'owner');
          await _pump(t, OwnerBookingDetailScreen(booking: BookingModel.fromJson(_bookingJson(walk: true, pay: pay))), kClair);
          await t.ensureVisible(_k(where));
          await bSettle(t, frames: 2);
          await bShot(t, 'detail_proprio_$pay');
          // Écrire / garder / noter : sur leur bouton, et seulement une fois payé (règle 656 inchangée).
          expect(_k('booking_detail_more676'), pay == 'paid' ? findsOneWidget : findsNothing);
          await _tap(t, _k(where));
          expect(find.byType(ProviderSheet656), findsNothing);
          expect(t.widget<WalkerDetailScreen>(find.byType(WalkerDetailScreen)).walkerId, 'w-1');
        });
      }
    }

    testWidgets('« ··· » ouvre la feuille écrire / garder / noter ; sa photo ouvre la fiche', (t) async {
      await _as(t, 'owner');
      await _pump(t, OwnerBookingDetailScreen(booking: BookingModel.fromJson(_bookingJson(walk: true))), kClair);
      await _tap(t, _k('booking_detail_more676'));
      expect(find.byType(ProviderSheet656), findsOneWidget);
      for (final String k in <String>['prov656_write', 'prov656_profile']) {
        expect(_k(k), findsOneWidget, reason: k);
      }
      await bShot(t, 'feuille_prestataire');
      await _tap(t, _k('prov676_face_tap'));
      expect(find.byType(ProviderSheet656), findsNothing);
      expect(find.byType(WalkerDetailScreen), findsOneWidget);
    });

    testWidgets('anciennes feuilles de la carte : la photo fait comme « Voir le profil »', (t) async {
      await _as(t, 'owner');
      int n = 0;
      final SitterModel s = SitterModel.fromJson(<String, dynamic>{'id': 's-1', 'name': 'Paul Martin'});
      final PetMapItem p = PetMapItem.fromJson(<String, dynamic>{'id': 'p1', 'name': 'Rex', 'petType': 'dog', 'latitude': 48.85, 'longitude': 2.35, 'lat': 48.85, 'lng': 2.35});
      await _pump(t, Scaffold(body: Column(children: <Widget>[sitterBottomSheet(s, onViewProfile: () => n++), petBottomSheet(p, onViewProfile: () => n++)])), kClair);
      await t.tap(find.byType(CircleAvatar).first);
      await t.tap(find.byType(CircleAvatar).last);
      expect(n, 2);
    });

    for (final bool video in <bool>[false, true]) {
      for (final (String viewer, String member) in <(String, String)>[('owner', 'sitter'), ('sitter', 'owner'), ('walker', 'walker')]) {
        testWidgets('PawMap · $viewer regarde $member${video ? ' avec vidéo' : ''} : photo et nom → fiche, lecture → vidéo', (t) async {
          await _as(t, viewer);
          int profile = 0, played = 0;
          await _pump(
              t,
              Scaffold(
                  body: PawMapMemberSheet(
                member: PawMapMemberData(id: 'm1', role: member, name: 'Inès P.', online: true, avatar: ph('ines')),
                viewerRole: viewer, viewerLoggedIn: true, friendState: PawFriendState.idle, priceLabel: '',
                video: video ? const PresentationVideo655(url: 'https://x.test/v.mp4', thumbUrl: '', durationSec: 13, status: 'ready') : null,
                onPlayVideo: () => played++, onProfile: () => profile++,
                onBook: () {}, onMessage: () {}, onFriend: () {}, onDirections: null, onPropose: () {}, onSignup: () {},
              )),
              kClair);
          expect(t.takeException(), isNull);
          await t.tap(_k('member676_face'));
          expect(profile, 1);
          await t.tap(_k('member676_name'));
          expect(<int>[profile, played], <int>[2, 0]);
          // La vidéo n'existe que pour un prestataire (règle 655, inchangée).
          expect(_k('video655_avatar_play'), video && member != 'owner' ? findsOneWidget : findsNothing);
          if (video && member != 'owner') {
            await t.tap(_k('video655_avatar_play'));
            expect(<int>[profile, played], <int>[2, 1], reason: 'le bouton lecture ne doit pas ouvrir la fiche');
          }
        });
      }
    }

    for (final String role in <String>['owner', 'sitter', 'walker']) {
      for (final String where in <String>['agreement676_face', 'agreement676_name']) {
        testWidgets('« Mon rendez-vous » avant paiement · $role · $where', (t) async {
          await _as(t, role);
          final bool walk = role == 'walker';
          // Le serveur répond la même réservation (l'écran la relit en s'ouvrant).
          final Map<String, dynamic> json = _bookingJson(walk: walk, pay: 'pending', meeting: false);
          lotdResponder = (req) => req.url.path.contains('/users/owners/')
              ? <String, dynamic>{'owner': _public()}
              : req.url.path.contains('/bookings/')
                  ? <String, dynamic>{...json, 'booking': json}
                  : Map<String, dynamic>.of(bEmpty);
          await _pump(
              t,
              BookingAgreementScreen(
                  booking: BookingModel.fromJson(json), viewerRole: role == 'owner' ? null : role),
              kClair);
          await bSettle(t);
          await bShot(t, 'mon_rdv_avant_paiement_$role');
          // Là où l'écran le montre, sans le faire glisser sous la barre du haut.
          await t.tap(_k(where));
          await bSettle(t);
          if (role == 'owner') {
            expect(t.widget<ServiceProviderDetailScreen>(find.byType(ServiceProviderDetailScreen)).sitterId, 's-1');
          } else {
            expect(_opened(t).ownerId, _ownerId);
          }
        });
      }
    }
  });

  group('C — dates de la carte « Demandes en cours »', () {
    final int y = DateTime.now().year;

    /// La ligne des dates, telle qu'elle s'affiche.
    Future<String> line(WidgetTester t, DateTime? a, DateTime? b, {String lang = 'fr'}) async {
      await t.pumpWidget(const SizedBox.shrink());
      await _pump(
          t,
          Scaffold(
              body: SingleChildScrollView(
                  child: OwnerRequestsCard(
            requests: <OwnerActiveRequest>[
              OwnerActiveRequest(
                  id: 'd1', ownerId: _ownerId, serviceTypes: const <String>['pet_sitting'], startDate: a, endDate: b, city: 'Paris',
                  budget: 0, currency: 'EUR', petIds: const <String>[], pets: const <OwnerActiveRequestPet>[]),
            ],
            viewerRole: 'sitter',
            states: const <String, OwnerRequestApplyState>{},
            onPropose: (_) {},
          ))),
          Fmt('dates_$lang', lang: lang, w: 320, h: 640));
      expect(t.takeException(), isNull, reason: lang);
      final Finder row = find.ancestor(of: find.byIcon(Icons.event_rounded), matching: find.byType(Row)).first;
      return t.widget<RichText>(find.descendant(of: row, matching: find.byType(RichText)).last).text.toPlainText();
    }

    testWidgets('français : la forme courte, l\'année une fois, un seul jour, deux années', (t) async {
      await _as(t, 'sitter');
      expect(await line(t, DateTime.utc(y, 3, 21), DateTime.utc(y, 3, 24)), '21 → 24 mars');
      expect(await line(t, DateTime(y, 3, 21, 9), DateTime(y, 3, 24, 18)), '21 → 24 mars');
      expect(await line(t, DateTime.utc(y + 1, 3, 21), DateTime.utc(y + 1, 3, 24)), '21 → 24 mars ${y + 1}');
      expect(await line(t, DateTime.utc(y, 12, 28), DateTime.utc(y + 1, 1, 2)), '28 déc. $y → 2 janv. ${y + 1}');
      expect(await line(t, DateTime.utc(y, 3, 21), DateTime.utc(y, 3, 21)), '21 mars');
      expect(await line(t, DateTime(y, 3, 21, 9), DateTime(y, 3, 21, 18)), '21 mars');
      expect(await line(t, DateTime.utc(y, 3, 21), null), '21 mars');
      expect(await line(t, null, DateTime.utc(y, 3, 24)), '24 mars');
    });

    for (final String lang in _langs) {
      testWidgets('$lang, 320 px : même texte que le reste de l\'app, l\'année une fois au plus', (t) async {
        await _as(t, 'sitter');
        int years(String s) => RegExp(r'\d{4}').allMatches(s).length;
        final String now = await line(t, DateTime.utc(y, 3, 21), DateTime.utc(y, 3, 24), lang: lang);
        expect(now, dateRange651(serviceDay: jour676i(DateTime(y, 3, 21)), endDay: jour676i(DateTime(y, 3, 24))));
        expect(years(now), 0, reason: now);
        expect(years(await line(t, DateTime.utc(y + 1, 3, 21), DateTime.utc(y + 1, 3, 24), lang: lang)), 1);
      });
    }
  });
}
