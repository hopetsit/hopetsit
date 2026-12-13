// 661 (PAM, 2e passe de finition) — captures des écrans du parcours
// « demande → accord → paiement » restés à l'ancien style (rapport ZOE phase 3,
// captures ~/hopetsit-social/captures_661/sim2/).
//
//   RAFFINE661_SHOT=<dossier> flutter test test/raffine2_661_test.dart
//
// Sans la variable : rien n'est écrit, chaque écran est seulement construit
// (clair ET sombre) et doit rester sans exception. Mêmes noms que les
// captures du simulateur quand elles existent, suffixe _clair / _sombre.
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/controllers/profile_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/profile_model.dart';
import 'package:hopetsit/views/booking/booking_agreement_screen.dart';
import 'package:hopetsit/views/pet_owner/booking/owner_bookings_screen.dart';
import 'package:hopetsit/views/profile/widgets/contact_info_gate.dart';
import 'package:hopetsit/views/shared/pet_sheet655.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/pet_owner/home/home_screen.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';
import 'package:hopetsit/controllers/publish_reservation_request_controller.dart';
import 'package:hopetsit/services/supply_city600.dart';
import 'package:hopetsit/utils/publish_draft600.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart';

import 'lotd_harness.dart';
import 'raffine661_harness.dart';

const Key _kShot = Key('raffine2_shot');

/// Réponse par défaut du faux serveur : des listes vides bien formées (sinon
/// un contrôleur affiche « Impossible de charger … » par-dessus l'écran).
const Map<String, dynamic> _empty = <String, dynamic>{
  'posts': <dynamic>[], 'bookings': <dynamic>[], 'sitters': <dynamic>[], 'walkers': <dynamic>[],
  'blocks': <dynamic>[], 'blockedUsers': <dynamic>[], 'notifications': <dynamic>[],
  'conversations': <dynamic>[], 'applications': <dynamic>[], 'pets': <dynamic>[], 'count': 0,
};

String _day(int inDays) {
  final d = DateTime.now().add(Duration(days: inDays));
  return '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
}

/// Dossier « promenade d'1 h, 5 € + 1 € de frais » au format du serveur
/// (les chiffres du banc de ZOE : r24 → r28).
Map<String, dynamic> _booking(String id, {String status = 'agreed', String pay = 'pending', String? code, String category = 'dog'}) =>
    jsonDecode(jsonEncode(<String, dynamic>{
      'id': id,
      'status': status,
      'paymentStatus': pay,
      'confirmationStatus': 'none',
      'date': '${_day(6)}T00:00:00.000Z',
      'serviceDay': _day(6),
      'endDay': _day(6),
      'dayOnly': true,
      'serviceType': 'dog_walking',
      'duration': 60,
      'handoverCode': code,
      'canSelfCancel': true,
      'pets': <Map<String, dynamic>>[
        <String, dynamic>{'id': 'p1', 'petName': 'Rex', 'category': category},
      ],
      'owner': <String, dynamic>{'id': 'o-1', 'name': 'Camille Essai'},
      'walker': <String, dynamic>{'id': 'w-1', 'name': 'Paul Essai'},
      'pricing': <String, dynamic>{
        'basePrice': 5,
        'totalPrice': 6,
        'platformFee': 1,
        'netPayout': 5,
        'currency': 'EUR',
      },
      'totalAmount': 6,
      'createdAt': '2026-12-10T10:00:00Z',
      'updatedAt': '2026-12-10T10:00:00Z',
    })) as Map<String, dynamic>;

/// Profil propriétaire SANS téléphone ni adresse : la carte « Ajoute ton
/// téléphone et ton adresse » s'affiche (r27).
void _ownerWithoutContact() {
  final pc = Get.put(ProfileController());
  pc.profile.value = ProfileModel.fromJson(<String, dynamic>{
    'id': 'o-1',
    'name': 'Camille Essai',
    'email': 'camille@example.test',
    'mobile': '',
    'address': '',
    'city': 'Zone test',
  });
}

Future<void> _pump(WidgetTester t, Widget home, Brightness b, {double height = 852}) async {
  lotdPhone(t, width: 393, height: height);
  await t.pumpWidget(RepaintBoundary(key: _kShot, child: lotdApp(home, brightness: b)));
  await lotdSettle(t, frames: 10);
  expect(t.takeException(), isNull);
}

String _sfx(Brightness b) => b == Brightness.dark ? 'sombre' : 'clair';

void main() {
  setUpAll(() async {
    await initializeDateFormatting('fr_FR');
    await initializeDateFormatting('fr');
    await raffine661LoadFonts();
  });

  for (final Brightness b in Brightness.values) {
    group('2e passe (${b.name})', () {
      setUp(() => lotdSetUp(role: 'owner'));
      tearDown(() async {
        await Get.deleteAll(force: true);
        Get.reset();
      });

      testWidgets('accord de réservation payé (r27/r28) : ivoire, code lisible, carte coordonnées dans la page', (t) async {
        final raw = _booking('paid1', status: 'paid', pay: 'paid', code: '5228', category: '');
        lotdResponder = (req) => req.url.path.endsWith('/bookings/paid1')
            ? <String, dynamic>{'booking': raw}
            : _empty;
        _ownerWithoutContact();
        await _pump(t, BookingAgreementScreen(booking: BookingModel.fromJson(raw), viewerRole: 'owner'), b);
        expect(find.byKey(const ValueKey<String>('dem661_contact_todo')), findsOneWidget);
        // Plus de « Aucune action à faire » sous la carte d'action.
        expect(find.text('agr569_no_action'.tr), findsNothing);
        // Espèce inconnue : « Rex », jamais « Rex · Animal ».
        expect(find.text('Rex · Animal'), findsNothing);
        // Écran d'iPhone réel (393 × 852) : ce que voit le propriétaire en
        // arrivant (r27), puis plus bas : prix et code (r28), puis la fin.
        // 661 — la phrase d'état dit quand le code sera disponible (dès 7 h).
        expect(find.textContaining('Code disponible'), findsOneWidget);
        await raffine661Shot(t, find.byKey(_kShot), 'r27_fiche_${_sfx(b)}');
        await t.drag(find.byType(ListView).first, const Offset(0, -640));
        await lotdSettle(t, frames: 6);
        // 661 (Daniel 11/12) — 6 jours avant, la fiche dit QUAND le code sera
        // disponible ; les 4 chiffres s'affichent le jour J (rdv661_test).
        expect(find.byKey(const ValueKey<String>('bh0812_code_tile')), findsNothing);
        await raffine661Shot(t, find.byKey(_kShot), 'r28_fiche_code_${_sfx(b)}');
        await t.drag(find.byType(ListView).first, const Offset(0, -900));
        await lotdSettle(t, frames: 6);
        await raffine661Shot(t, find.byKey(_kShot), 'r28b_fiche_fin_${_sfx(b)}');
      });

      testWidgets('Réservations › Demandes, à payer (r24)', (t) async {
        lotdResponder = (req) => req.url.path.endsWith('/bookings/my')
            ? <String, dynamic>{
                'bookings': <Map<String, dynamic>>[_booking('pay1')],
              }
            : _empty;
        await _pump(t, const OwnerBookingsScreen(), b);
        // 664 — pas encore payée : une demande, pas un rendez-vous.
        expect(find.byKey(const ValueKey<String>('bh0812_action_pay1')), findsNothing);
        await t.tap(find.byKey(const ValueKey<String>('booking_tab_requests')));
        await lotdSettle(t, frames: 4);
        expect(find.byKey(const ValueKey<String>('bh0812_action_pay1')), findsOneWidget);
        await raffine661Shot(t, find.byKey(_kShot), 'r24_resa_a_payer_${_sfx(b)}');
      });

      testWidgets('Réservations › Rendez-vous, payée (r26)', (t) async {
        lotdResponder = (req) => req.url.path.endsWith('/bookings/my')
            ? <String, dynamic>{
                'bookings': <Map<String, dynamic>>[_booking('paid2', status: 'paid', pay: 'paid', code: '5228')],
              }
            : _empty;
        await _pump(t, const OwnerBookingsScreen(), b);
        await raffine661Shot(t, find.byKey(_kShot), 'r26_resa_payee_${_sfx(b)}');
      });

      testWidgets('feuille « Complète tes coordonnées » (r09)', (t) async {
        lotdPhone(t, width: 393, height: 852);
        await t.pumpWidget(RepaintBoundary(
          key: _kShot,
          child: lotdApp(
            Scaffold(
              body: Builder(
                builder: (ctx) => Center(
                  child: GestureDetector(
                    key: const Key('open'),
                    behavior: HitTestBehavior.opaque,
                    onTap: () => showContactInfoSheet(ctx, role: 'owner'),
                    child: const SizedBox(width: 100, height: 100),
                  ),
                ),
              ),
            ),
            brightness: b,
          ),
        ));
        await lotdSettle(t);
        await t.tap(find.byKey(const Key('open')));
        await lotdSettle(t, frames: 8);
        expect(t.takeException(), isNull);
        await raffine661Shot(t, find.byKey(_kShot), 'r09_coordonnees_${_sfx(b)}');
        // Le bouton « Enregistrer » garde son icône (test fix650d).
        expect(find.byIcon(Icons.check_rounded, skipOffstage: false), findsOneWidget);
      });

      testWidgets('accueil propriétaire : demande en ligne, Mes annonces (r10 / r25 / d01)', (t) async {
        ownerReach655.clear();
        ownerReachLoaded655.value = false;
        ownerReachSummary655.value = null;
        final Map<String, dynamic> post = <String, dynamic>{
          'id': 'p2', '_id': 'p2', 'postType': 'request', 'status': 'open',
          'serviceTypes': <String>['dog_walking'],
          'startDate': '${_day(6)}T09:00:00.000Z', 'endDate': '${_day(6)}T10:00:00.000Z',
          'body': 'Promenade de Rex',
          'location': <String, dynamic>{'city': 'Zone test', 'lat': -35, 'lng': -30},
          'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille Durand', 'email': '', 'avatar': ''},
          'pets': <Map<String, dynamic>>[<String, dynamic>{'id': 'pet1', 'petName': 'Rex', 'category': 'dog'}],
          'createdAt': '2026-12-10T10:00:00.000Z',
        };
        lotdResponder = (req) {
          final p = req.url.path;
          if (p.endsWith('/posts/my')) {
            return <String, dynamic>{
              'posts': <dynamic>[post],
              'reachSummary655': <String, dynamic>{'requests': 1, 'notified': 1, 'candidates': 0, 'pending': 0, 'latestPostId': 'p2'},
            };
          }
          if (p.endsWith('/posts/media') || p.endsWith('/posts/requests')) return _empty;
          if (p.endsWith('/posts')) {
            return <String, dynamic>{'posts': <dynamic>[<String, dynamic>{...post, 'postType': 'text'}]};
          }
          if (p.endsWith('/supply/city')) return <String, dynamic>{'sitters': 3, 'walkers': 2, 'total': 5};
          if (p.endsWith('/pets') || p.contains('/pets/')) {
            return <String, dynamic>{'pets': <dynamic>[<String, dynamic>{'id': 'pet1', 'petName': 'Rex', 'category': 'dog'}]};
          }
          return _empty;
        };
        lotdPhone(t, width: 393, height: 852);
        await t.pumpWidget(RepaintBoundary(key: _kShot, child: lotdApp(const HomeScreen(), brightness: b)));
        await loadOwnerReach655();
        await t.pump(const Duration(seconds: 7));
        await lotdSettle(t, frames: 10);
        expect(t.takeException(), isNull);
        await raffine661Shot(t, find.byKey(_kShot), 'r10_accueil_en_ligne_${_sfx(b)}');
        await t.drag(find.text('Ta demande est en ligne').first, const Offset(0, -560), warnIfMissed: false);
        await lotdSettle(t, frames: 6);
        await raffine661Shot(t, find.byKey(_kShot), 'r10b_mes_annonces_${_sfx(b)}');
      });

      testWidgets('publication : calendrier (r04) et bloc « Localisation » (r07)', (t) async {
        resetSupplyCache600();
        clearPublishDraft600();
        PublishReservationRequestController.direct661 = true;
        await _pump(t, const PublishReservationRequestScreen(), b);
        await raffine661Shot(t, find.byKey(_kShot), 'd02_publier_${_sfx(b)}');
        // Bloc ville ouvert (comme quand la ville du profil est refusée).
        final c = Get.find<PublishReservationRequestController>();
        c.cityOpen661.value = true;
        await lotdSettle(t, frames: 4);
        final Finder city = find.byKey(const Key('dem661_city'), skipOffstage: false);
        await t.ensureVisible(city);
        await lotdSettle(t, frames: 4);
        await raffine661Shot(t, find.byKey(_kShot), 'r07_lieu_${_sfx(b)}');
        // Calendrier.
        final Finder day = find.byKey(const Key('dem661_day_start'), skipOffstage: false);
        await t.ensureVisible(day);
        await lotdSettle(t, frames: 2);
        await t.tap(day);
        await lotdSettle(t, frames: 8);
        expect(find.text('OK'), findsOneWidget);
        await raffine661Shot(t, find.byKey(_kShot), 'r04_jour_${_sfx(b)}');
        await t.tap(find.text('OK'));
        await lotdSettle(t, frames: 4);
        expect(t.takeException(), isNull);
      });

      testWidgets('Mes candidatures (prestataire)', (t) async {
        await GetStorage().write(StorageKeys.userRole, 'walker');
        Map<String, dynamic> app(String id, {String status = 'pending', Object? booking}) => <String, dynamic>{
              'id': id, 'postId': 'p-$id', 'status': status, 'serviceType': 'dog_walking',
              'serviceDay': _day(6), 'dayOnly': true, 'petName': 'Rex',
              'owner': <String, dynamic>{'id': 'o-1', 'name': 'Camille Essai'},
              'pricing': <String, dynamic>{'totalPrice': 6, 'netPayout': 5, 'commissionRate': 0.2, 'currency': 'EUR'},
              if (booking != null) 'bookingId': booking,
            };
        await _pump(
          t,
          MyApplications651Screen(
            role: 'walker',
            loader: () async => <Map<String, dynamic>>[
              app('a4', status: 'accepted', booking: <String, dynamic>{'_id': 'b4', 'status': 'paid', 'paymentStatus': 'paid'}),
              app('a5'),
            ],
          ),
          b,
        );
        await raffine661Shot(t, find.byKey(_kShot), 'mes_candidatures_${_sfx(b)}');
      });

      testWidgets('image de l\'animal sans photo : pictogramme sobre', (t) async {
        PostPet pet(String id, String cat) => PostPet.fromJson(<String, dynamic>{'id': id, 'petName': 'Rex', 'category': cat});
        await _pump(
          t,
          Scaffold(
            body: Center(
              child: Wrap(
                spacing: 16,
                runSpacing: 16,
                children: <Widget>[
                  for (final c in <String>['dog', 'cat', 'bird', 'rabbit', ''])
                    PetThumb655(pet: pet('p$c', c), size: 64),
                  for (final c in <String>['dog', ''])
                    PetSpeciesArt655(category: c, size: 48),
                ],
              ),
            ),
          ),
          b,
          height: 320,
        );
        expect(petLine655(<PostPet>[pet('x', '')]), 'Rex');
        await raffine661Shot(t, find.byKey(_kShot), 'animal_sans_photo_${_sfx(b)}');
      });
    });
  }
}
