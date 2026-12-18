// 663 (PAM, passe AFFICHAGE après le contrôle de ZOE du 12/12/2026) — défauts G2, D2, D8, D5, D4, D3.
// (G3, le rechargement de l'accueil après le paiement, est dans test/affichage663_g3_test.dart.)
//
//   G2 — une promenade qui passe minuit (23 h → 0 h) est UNE promenade : jamais « 2 jours » ni « 12 → 13 déc. » ;
//   D2 — UNE écriture du créneau d'une promenade à heure précise : accueil, Réservations, « Mes candidatures »,
//        fiche de la demande, fiche de réservation ; date dans la forme de la langue (mois avant le jour en anglais) ;
//   D8 — échéance d'une proposition de prix avec l'heure quand elle tombe aujourd'hui ou demain ;
//   D5 — badge « Payée » traduit (9 langues), plus de « $ » pour des euros ;
//   D4 — zéro gris : avatar sans photo, pastille GPS, fond des feuilles PawMap et des bandeaux ;
//   D3 — liste « N demandes autour » de la PawMap : créneau lisible, « Candidature envoyée ».
// Données fictives (zone test en pleine mer, aucun vrai compte).
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/accueil663_i18n.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/nearby_request_model.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/services/home_alerts663.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/post_date_label.dart';
import 'package:hopetsit/utils/slot_display663.dart';
import 'package:hopetsit/utils/suivi661.dart' show offerTodoSub661;
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/views/booking/handover/handover_action_sheet.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_when655.dart';
import 'package:hopetsit/views/booking/widgets/rdv661.dart';
import 'package:hopetsit/views/map/pawmap_signals0912.dart';
import 'package:hopetsit/views/map/widgets/pawmap_sheets.dart';
import 'package:hopetsit/views/notifications/notification_post_view_screen.dart';
import 'package:hopetsit/views/pet_owner/booking-application/owner_booking_detail_screen.dart';
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart';
import 'package:hopetsit/views/pet_sitter/widgets/pet_post_card.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/status0912.dart';

import 'lotd_harness.dart';
import 'raffine661_harness.dart';

/// Espaces insécables (heures, prix) ramenées à des espaces ordinaires ; « gluons de mots » (U+2060, posés par
/// slot663 autour du tiret pour que « 19 h 45–20 h 45 » ne se coupe pas) retirés.
String n(String s) {
  final StringBuffer out = StringBuffer();
  for (final int r in s.runes) {
    // Espaces insécables → espace ; signes invisibles (gluon U+2060, coupure permise U+200B, etc.) → rien.
    if (r == 0x00A0 || r == 0x202F || r == 0x2007) {
      out.write(' ');
    } else if (r == 0x200B || r == 0x200C || r == 0x200D || r == 0x2060 || r == 0xFEFF) {
      continue;
    } else {
      out.writeCharCode(r);
    }
  }
  return out.toString();
}

String _iso(DateTime d) => d.toUtc().toIso8601String();

/// Samedi 12 décembre 2026, 18 h (heure du téléphone) : « maintenant » des règles pures.
final DateTime kNow = DateTime(2026, 12, 12, 18, 0);

PostModel _post({
  String id = 'p1',
  String service = 'dog_walking',
  required DateTime start,
  DateTime? end,
  int? walkMinutes = 60,
  bool? dayOnly = false,
  String ownerName = 'Camille Essai',
  String avatar = '',
}) =>
    PostModel.fromJson(<String, dynamic>{
      'id': id,
      'postType': 'request',
      'body': 'Promenade de Rex',
      'startDate': _iso(start),
      'endDate': _iso(end ?? start.add(Duration(minutes: walkMinutes ?? 60))),
      if (walkMinutes != null) 'walkDurationMinutes': walkMinutes,
      'serviceTypes': <String>[service],
      'budget': 6,
      'budgetCurrency': 'EUR',
      'ownerPriceFixed': true,
      if (dayOnly != null) 'dayOnly': dayOnly,
      'location': <String, dynamic>{'city': 'Zone test', 'lat': -35.2, 'lng': -30.4},
      'createdAt': _iso(DateTime.now().subtract(const Duration(minutes: 3))),
      'owner': <String, dynamic>{'id': 'o-$id', 'name': ownerName, 'email': '', 'avatar': avatar},
      'pets': <dynamic>[<String, dynamic>{'id': 'pet-$id', 'petName': 'Rex', 'category': 'dog'}],
      'petIds': <String>['pet-$id'],
    });

BookingModel _booking({
  String id = 'b1',
  String service = 'dog_walking',
  required DateTime start,
  DateTime? end,
  String slot = '',
  int? duration,
  String status = 'agreed',
  String pay = 'pending',
  Map<String, dynamic>? pricing,
  bool? dayOnly,
}) =>
    BookingModel.fromJson(<String, dynamic>{
      'id': id,
      'status': status,
      'paymentStatus': pay,
      'date': _iso(start),
      'startDate': _iso(start),
      if (end != null) 'endDate': _iso(end),
      'timeSlot': slot,
      if (duration != null) 'duration': duration,
      if (dayOnly != null) 'dayOnly': dayOnly,
      'petName': 'Rex',
      'serviceType': service,
      'sitter': <String, dynamic>{'id': 's1', 'name': 'Paul Essai', 'currency': 'EUR'},
      'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille Essai'},
      'totalAmount': 7.2,
      'pricing': pricing ?? <String, dynamic>{'totalPrice': 7.2, 'currency': 'EUR'},
    });

NearbyRequestPost _near({
  String id = 'r1',
  String service = 'dog_walking',
  required DateTime start,
  DateTime? end,
  int? walkMinutes = 60,
}) =>
    NearbyRequestPost(
      id: id,
      ownerId: 'o1',
      ownerName: 'Camille E.',
      ownerAvatar: '',
      body: '',
      serviceTypes: <String>[service],
      serviceLocation: 'at_owner',
      startDate: start,
      endDate: end ?? start.add(Duration(minutes: walkMinutes ?? 60)),
      city: 'Zone nord',
      lat: -35.2,
      lng: -30.4,
      distanceKm: 179,
      createdAt: DateTime.now(),
      dayOnly: false,
      walkDurationMinutes: walkMinutes,
    );

int _spread(Color c) {
  final List<int> v = <int>[(c.r * 255).round(), (c.g * 255).round(), (c.b * 255).round()];
  v.sort();
  return v.last - v.first;
}

String _src(String rel) => File(rel).readAsStringSync();

void main() {
  setUpAll(() async {
    await initializeDateFormatting();
    await raffine661LoadFonts();
  });

  // ═══════════════════════════ G2 + D2 — RÈGLES PURES ═══════════════════════════
  group('G2 + D2 — le créneau d\'une promenade à heure précise, une seule écriture', () {
    test('aujourd\'hui, demain, plus tard : « Aujourd\'hui · 19 h 45–20 h 45 », « Demain · … », « Sam. 19 déc. · … »', () {
      String slot(DateTime start, int minutes) => n(walkSlot663(
          walking: true, startDate: start, walkDurationMinutes: minutes, dayOnly: false, now: kNow, lang: 'fr'));
      expect(slot(DateTime(2026, 12, 12, 19, 45), 60), "Aujourd'hui · 19 h 45–20 h 45");
      expect(slot(DateTime(2026, 12, 13, 10, 30), 30), 'Demain · 10 h 30–11 h');
      expect(slot(DateTime(2026, 12, 19, 9, 0), 60), 'Sam. 19 déc. · 9 h–10 h');
    });

    test('G2 — 23 h → 0 h : UNE promenade, le soir même ; jamais « 2 jours » ni « 12 → 13 déc. »', () {
      final String s = n(walkSlot663(
          walking: true,
          startDate: DateTime(2026, 12, 12, 23, 0),
          endDate: DateTime(2026, 12, 13, 0, 0),
          walkDurationMinutes: 60,
          dayOnly: false,
          now: kNow,
          lang: 'fr'));
      expect(s, startsWith("Aujourd'hui · 23 h–0 h"));
      expect(s, isNot(contains('→')));
      expect(s, isNot(contains('jours')));
      // Vue un autre jour : le samedi, à 23 h.
      final String later = n(walkSlot663(
          walking: true,
          startDate: DateTime(2026, 12, 12, 23, 0),
          walkDurationMinutes: 60,
          dayOnly: false,
          now: DateTime(2026, 12, 9, 10),
          lang: 'fr'));
      expect(later, startsWith('Sam. 12 déc. · 23 h–0 h'));
      expect(later, isNot(contains('→')));
    });

    test('D2 — anglais : le mois avant le jour (« Wed, Dec 16 »), jamais « 16/12/2026 »', () {
      final String s = n(walkSlot663(
          walking: true,
          startDate: DateTime(2026, 12, 16, 9, 30),
          walkDurationMinutes: 30,
          dayOnly: false,
          now: kNow,
          lang: 'en'));
      expect(s, 'Wed, Dec 16 · 9:30 AM–10:00 AM');
      expect(s, isNot(contains('16/12')));
    });

    test('9 langues : un créneau partout, jamais vide, jamais de date en chiffres', () {
      for (final String l in <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
        final String s = walkSlot663(
            walking: true,
            startDate: DateTime(2026, 12, 16, 9, 30),
            walkDurationMinutes: 30,
            dayOnly: false,
            now: kNow,
            lang: l);
        expect(s.trim(), isNotEmpty, reason: l);
        expect(s, isNot(contains('/2026')), reason: l);
        expect(s, isNot(contains('→')), reason: l);
      }
    });

    test('ce qui n\'est PAS une promenade à heure précise garde son écriture d\'avant (\'\')', () {
      // Une garde (même avec une heure).
      expect(
          walkSlot663(
              walking: false, startDate: DateTime(2026, 12, 12, 9), walkDurationMinutes: 60, dayOnly: false, now: kNow, lang: 'fr'),
          '');
      // Promenade sans vraie heure (jour seul).
      expect(walkSlot663(walking: true, startDate: DateTime.utc(2026, 12, 12), dayOnly: true, now: kNow, lang: 'fr'), '');
      // Plus de 5 h : ce n'est plus « une balade ».
      expect(
          walkSlot663(
              walking: true,
              startDate: DateTime(2026, 12, 12, 9),
              endDate: DateTime(2026, 12, 12, 15),
              dayOnly: false,
              now: kNow,
              lang: 'fr'),
          '');
      // 5 h pile : encore une promenade.
      expect(
          n(walkSlot663(
              walking: true, startDate: DateTime(2026, 12, 12, 9), walkDurationMinutes: 300, dayOnly: false, now: kNow, lang: 'fr')),
          "Aujourd'hui · 9 h–14 h");
      expect(isWalkService663('dog_walking'), isTrue);
      expect(isWalkService663('pet_sitting'), isFalse);
      expect(isWalkService663(null), isFalse);
    });

    test('demande (PostModel) : promenade 23 h → 0 h = créneau ; garde de 4 jours = libellé de dates inchangé', () {
      final PostModel walk = _post(start: DateTime(2027, 3, 6, 23, 0));
      final String s = n(walkSlotOfPost663(walk, now: DateTime(2027, 3, 1, 10), lang: 'fr'));
      expect(s, startsWith('Sam. 6 mars · 23 h–0 h'));
      expect(n(postDatesOrWalk663(walk, 'AVANT', now: DateTime(2027, 3, 1, 10), lang: 'fr')!), s);
      expect(postTimeOrWalk663(walk, 'de 23 h à 0 h', now: DateTime(2027, 3, 1, 10), lang: 'fr'), '',
          reason: 'les heures sont déjà dans le créneau : pas de doublon');

      final PostModel sit = _post(
          service: 'pet_sitting',
          start: DateTime(2027, 3, 6, 9),
          end: DateTime(2027, 3, 9, 18),
          walkMinutes: null);
      expect(walkSlotOfPost663(sit, lang: 'fr'), '');
      expect(postDatesOrWalk663(sit, 'AVANT', lang: 'fr'), 'AVANT');
      expect(postTimeOrWalk663(sit, 'à 9 h', lang: 'fr'), 'à 9 h');
    });

    test('candidature brute (GET /applications/my) : créneau par id pour les promenades seulement', () {
      final Map<String, String> slots = walkSlotsOfApplicationsJson663(<Map<String, dynamic>>[
        <String, dynamic>{
          'id': 'a1',
          'serviceType': 'dog_walking',
          'startDate': _iso(DateTime(2026, 12, 12, 19, 45)),
          'endDate': _iso(DateTime(2026, 12, 12, 20, 45)),
          'duration': 60,
          'dayOnly': false,
        },
        <String, dynamic>{
          'id': 'a2',
          'serviceType': 'pet_sitting',
          'startDate': _iso(DateTime(2026, 12, 25, 9)),
          'endDate': _iso(DateTime(2026, 12, 28, 18)),
          'dayOnly': false,
        },
        <String, dynamic>{'id': 'a3', 'serviceType': 'dog_walking', 'startDate': '2026-12-25', 'dayOnly': true},
      ], now: kNow, lang: 'fr');
      expect(slots.keys, <String>['a1']);
      expect(n(slots['a1']!), "Aujourd'hui · 19 h 45–20 h 45");
    });

    test('candidature vue par le propriétaire (ApplicationModel) : même créneau', () {
      final ApplicationModel a = ApplicationModel.fromJson(<String, dynamic>{
        'id': 'app1',
        'postId': 'p1',
        'status': 'pending',
        'petName': 'Rex',
        'serviceType': 'dog_walking',
        'startDate': _iso(DateTime(2026, 12, 12, 23, 0)),
        'endDate': _iso(DateTime(2026, 12, 13, 0, 0)),
        'dayOnly': false,
        'createdAt': _iso(DateTime(2026, 12, 12, 17)),
        'description': '',
        'walker': <String, dynamic>{'id': 'w1', 'name': 'Paul Essai', 'currency': 'EUR', 'rating': 0, 'reviewsCount': 0},
      });
      final String s = n(walkSlotOfApplication663(a, now: kNow, lang: 'fr'));
      expect(s, startsWith("Aujourd'hui · 23 h–0 h"));
    });
  });

  // ═══════════════════════════ G2 + D2 — RÉSERVATIONS ═══════════════════════════
  group('G2 + D2 — réservation de promenade : accueil, Réservations, fiche', () {
    setUp(() async {
      await lotdSetUp(role: 'owner');
      Get.addTranslations(AppTranslations().keys);
      Get.locale = const Locale('fr', 'FR');
    });
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    test('G2 — promenade 23 h → 0 h : UN jour, UNE balade, même si le serveur compte encore 2 jours', () {
      final BookingModel b = _booking(
        start: DateTime(2027, 3, 6, 23, 0),
        end: DateTime(2027, 3, 7, 0, 0),
        slot: '11:00 PM',
        duration: 60,
        pricing: <String, dynamic>{'totalPrice': 7.2, 'currency': 'EUR', 'totalDays': 2, 'pricingTier': 'daily'},
      );
      expect(bookingIsTimedWalk663(b), isTrue);
      expect(bookingMultiDay655(b), isFalse, reason: 'ce n\'est pas une garde de deux jours');
      expect(bookingDays655(b), 1);
      for (final String label in <String>[hubWhenLabel0812(b), rdvWhenLine661(b), bookingWhenOrWalk663(b)]) {
        final String s = n(label);
        expect(s, startsWith('Sam. 6 mars · 23 h–0 h'), reason: s);
        expect(s, isNot(contains('→')), reason: s);
        expect(s, isNot(contains('jours')), reason: s);
        expect(s, isNot(contains('2027')), reason: 'plus de « sam. 6 mars 2027 · 23 h »');
      }
    });

    test('D2 — promenade de 19 h 45 (créneau « 7:45 PM » du serveur) : début ET fin, écrits comme partout', () {
      final BookingModel b = _booking(start: DateTime(2027, 3, 6, 19, 45), slot: '7:45 PM', duration: 60);
      expect(n(hubWhenLabel0812(b)), 'Sam. 6 mars · 19 h 45–20 h 45');
      expect(n(walkSlotOfBooking663(b, now: DateTime(2027, 3, 6, 9), lang: 'fr')), "Aujourd'hui · 19 h 45–20 h 45");
      expect(n(walkSlotOfBooking663(b, now: DateTime(2027, 3, 5, 9), lang: 'fr')), 'Demain · 19 h 45–20 h 45');
      expect(n(walkSlotOfBooking663(b, now: DateTime(2027, 3, 1, 9), lang: 'en')), 'Sat, Mar 6 · 7:45 PM–8:45 PM');
    });

    test('une garde de plusieurs jours garde son écriture (« 25 → 28 déc. »), sans nombre inventé (667)', () {
      final BookingModel b = _booking(
        service: 'pet_sitting',
        start: DateTime(2026, 12, 25, 9),
        end: DateTime(2026, 12, 28, 18),
        slot: '',
      );
      expect(bookingIsTimedWalk663(b), isFalse);
      expect(bookingMultiDay655(b), isTrue);
      expect(bookingDays655(b), isNull);
      final String s = n(hubWhenLabel0812(b));
      expect(s, contains('→'));
      expect(s, isNot(contains('jours')));
    });

    test('promenade sans heure (jour seul) : libellé d\'avant, jamais une heure inventée', () {
      final BookingModel b = _booking(start: DateTime.utc(2026, 12, 25), slot: '', dayOnly: true);
      expect(bookingIsTimedWalk663(b), isFalse);
      expect(walkSlotOfBooking663(b, lang: 'fr'), '');
    });

    test('créneau NOMMÉ (« morning ») : ce n\'est pas une heure, libellé d\'avant ; « All day » par défaut + instant réel : créneau', () {
      final BookingModel named = _booking(start: DateTime(2027, 3, 6, 9, 0), slot: 'morning', duration: 60);
      expect(bookingIsTimedWalk663(named), isFalse);
      final BookingModel allDay = _booking(start: DateTime(2027, 3, 6, 19, 45), slot: 'All day', duration: 60);
      expect(n(hubWhenLabel0812(allDay)), 'Sam. 6 mars · 19 h 45–20 h 45');
    });

    test('les écrans passent tous par la même fonction (lu dans le source)', () {
      // 664 — même créneau, jour et « demain » au lieu de la prestation (`hubWalkSlot664`).
      expect(_src('lib/views/booking/widgets/booking_hub_view0812.dart'), contains('final walk = hubWalkSlot664(b, now: now);'));
      expect(_src('lib/views/booking/widgets/rdv661.dart'), contains('final walk = hubWalkSlot664(b);'));
      expect(_src('lib/views/booking/widgets/rdv661.dart'), contains('walkSpanOfBooking663(b)'));
      expect(_src('lib/views/booking/booking_agreement_screen.dart'), contains('final walk663 = walkSlotOfBooking663(_booking);'));
      expect(_src('lib/views/booking/bookings_history_screen.dart'), contains('bookingWhenOrWalk663(booking)'));
      expect(_src('lib/views/pet_owner/booking-application/owner_booking_detail_screen.dart'),
          contains('walkSlotOfBooking663(booking)'));
      expect(_src('lib/views/pet_owner/home/home_screen.dart'), contains('postDatesOrWalk663(post, PostDateLabel.dateOnly(post))'));
      expect(_src('lib/views/pet_sitter/home/sitter_homescreen.dart'), contains('final String walk663 = walkSlotOfPost663(post);'));
      expect(_src('lib/views/notifications/notification_post_view_screen.dart'),
          contains('postDatesOrWalk663(post, PostDateLabel.dateOnly(post))'));
      expect(_src('lib/views/pet_owner/posts/my_posts_screen.dart'), contains('postDatesOrWalk663(post, PostDateLabel.dateOnly(post))'));
      expect(_src('lib/views/pet_sitter/applications/my_applications651_screen.dart'), contains('_slots663[a.id] ?? a.dates'));
    });
  });

  // ═══════════════════════════ D2 — ÉCRANS ═══════════════════════════
  group('D2 + D4 — fiche « Demande de … » vue par le promeneur', () {
    setUp(() async {
      await lotdSetUp(role: 'walker');
      Perf657.debugReset();
      HomeAlerts663.resetForTest();
      PostDateLabel.countryForTests = 'FR';
    });
    tearDown(() async {
      PostDateLabel.countryForTests = null;
      HomeAlerts663.resetForTest();
      await Get.deleteAll(force: true);
      Get.reset();
    });

    Future<void> open(WidgetTester tester, PostModel post, {Locale locale = const Locale('fr', 'FR')}) async {
      lotdPhone(tester, width: 393, height: 1400);
      await tester.pumpWidget(lotdApp(NotificationPostViewScreen(post: post), locale: locale));
      await lotdSettle(tester, frames: 8);
    }

    List<String> texts(WidgetTester tester) => tester
        .widgetList<Text>(find.byType(Text))
        .map((Text t) => n(t.data ?? t.textSpan?.toPlainText() ?? ''))
        .toList();

    testWidgets('promenade 23 h → 0 h : « … · 23 h–0 h » sur UNE ligne, plus « 6 → 7 mars · à 23 h »', (tester) async {
      await open(tester, _post(start: DateTime(2027, 3, 6, 23, 0)));
      expect(tester.takeException(), isNull);
      final List<String> all = texts(tester);
      expect(all.where((String t) => t.startsWith('Sam. 6 mars · 23 h–0 h')), isNotEmpty, reason: all.join(' | '));
      expect(all.where((String t) => t.contains('→')), isEmpty);
      expect(all.where((String t) => t.contains('à 23 h')), isEmpty, reason: 'pas de seconde écriture de l\'heure');
    });

    testWidgets('promenade de 19 h 45 : « Sam. 6 mars · 19 h 45–20 h 45 », plus « 06/03/2027 · de 19 h 45 à 20 h 45 »', (tester) async {
      await open(tester, _post(start: DateTime(2027, 3, 6, 19, 45)));
      expect(tester.takeException(), isNull);
      final List<String> all = texts(tester);
      expect(all, contains('Sam. 6 mars · 19 h 45–20 h 45'));
      expect(all.where((String t) => t.contains('06/03/2027')), isEmpty);
      expect(all.where((String t) => t.contains('de 19 h 45 à 20 h 45')), isEmpty);
    });

    testWidgets('anglais : « Sat, Mar 6 · 9:30 AM–10:00 AM », plus « 06/03/2027 » (jour/mois)', (tester) async {
      await open(tester, _post(start: DateTime(2027, 3, 6, 9, 30), walkMinutes: 30), locale: const Locale('en', 'US'));
      expect(tester.takeException(), isNull);
      final List<String> all = texts(tester);
      expect(all, contains('Sat, Mar 6 · 9:30 AM–10:00 AM'));
      expect(all.where((String t) => t.contains('06/03/2027')), isEmpty);
    });

    testWidgets('une garde de 4 jours garde ses dates (« 6 → 9 mars »)', (tester) async {
      await open(
          tester,
          _post(
              service: 'pet_sitting',
              start: DateTime(2027, 3, 6, 9),
              end: DateTime(2027, 3, 9, 18),
              walkMinutes: null));
      expect(tester.takeException(), isNull);
      expect(texts(tester).where((String t) => t.contains('→')), isNotEmpty);
    });

    testWidgets('D4 — propriétaire sans photo : son initiale sur fond teinté, plus l\'image grise placeholder.jpg', (tester) async {
      await open(tester, _post(start: DateTime(2027, 3, 6, 19, 45)));
      final Finder avatar = find.byKey(const ValueKey<String>('aff663_owner_initial'));
      expect(avatar, findsOneWidget);
      expect(find.descendant(of: avatar, matching: find.text('C')), findsOneWidget);
      // Aucune image d'asset « placeholder » dans la fiche.
      final Iterable<CircleAvatar> avatars = tester.widgetList<CircleAvatar>(find.byType(CircleAvatar));
      for (final CircleAvatar a in avatars) {
        final ImageProvider? img = a.backgroundImage;
        expect(img is AssetImage && img.assetName.contains('placeholder'), isFalse);
      }
      // Le disque : ton du rouge propriétaire, écart des canaux ≥ 24 (jamais gris), opaque.
      final BuildContext ctx = tester.element(avatar);
      final Color fill = G662.quiet(ctx, accent: kOwnerAvatarTint663);
      expect(_spread(fill), greaterThanOrEqualTo(24));
      expect(fill.a, 1.0);
      expect(ownerInitial663('  camille E.'), 'C');
      expect(ownerInitial663(''), '?');
      expect(_src('lib/views/pet_sitter/widgets/pet_post_card.dart'), isNot(contains('AppImages.placeholderImage')));
    });
  });

  group('D2 — « Mes candidatures » : la ligne du créneau', () {
    setUp(() async {
      await lotdSetUp(role: 'walker');
    });
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    testWidgets('promenade : « Rex · Sam. 6 mars · 19 h 45–20 h 45 · à ~5 km » ; garde : ses dates, inchangées', (tester) async {
      lotdPhone(tester, width: 393, height: 1200);
      final List<Map<String, dynamic>> raw = <Map<String, dynamic>>[
        <String, dynamic>{
          'id': 'a1',
          'status': 'pending',
          'postId': 'p1',
          'serviceType': 'dog_walking',
          'petName': 'Rex',
          'startDate': _iso(DateTime(2027, 3, 6, 19, 45)),
          'endDate': _iso(DateTime(2027, 3, 6, 20, 45)),
          'duration': 60,
          'dayOnly': false,
          'distanceKm655': 5,
          'owner': <String, dynamic>{'id': 'o1', 'name': 'Camille Essai'},
          'pricing': <String, dynamic>{'totalPrice': 7.2, 'netPayout': 6, 'currency': 'EUR'},
        },
        <String, dynamic>{
          'id': 'a2',
          'status': 'pending',
          'postId': 'p2',
          'serviceType': 'pet_sitting',
          'petName': 'Mia',
          'startDate': '2027-03-10',
          'endDate': '2027-03-13',
          'serviceDay': '2027-03-10',
          'endDay': '2027-03-13',
          'dayOnly': true,
          'owner': <String, dynamic>{'id': 'o2', 'name': 'Olivier B'},
          'pricing': <String, dynamic>{'totalPrice': 96, 'netPayout': 80, 'currency': 'EUR'},
        },
      ];
      await tester.pumpWidget(lotdApp(MyApplications651Screen(role: 'walker', loader: () async => raw)));
      await lotdSettle(tester, frames: 8);
      expect(tester.takeException(), isNull);
      String line(String id) => n(tester
          .widget<Text>(find.descendant(
              of: find.byKey(ValueKey<String>('ux651_app_line_$id')), matching: find.byType(Text)))
          .data!);
      expect(line('a1'), startsWith('Rex · Sam. 6 mars · 19 h 45–20 h 45'));
      expect(line('a2'), contains('→'), reason: 'la garde garde « 10 → 13 mars »');
      expect(line('a2'), isNot(contains(' h ')));
    });
  });

  // ═══════════════════════════ D8 ═══════════════════════════
  group('D8 — « Réponds avant le 12 déc. à 20 h 45 » : l\'heure quand c\'est aujourd\'hui ou demain', () {
    setUp(() async {
      await lotdSetUp(role: 'walker');
      Get.addTranslations(AppTranslations().keys);
      Get.locale = const Locale('fr', 'FR');
    });
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    MyApplication651 app(DateTime expires) => MyApplication651(
          id: 'a1',
          ownerName: 'Camille Essai',
          petName: 'Rex',
          serviceType: 'dog_walking',
          status: 'pending',
          dates: '12 déc.',
          total: 7.2,
          net: 6,
          offer: PendingOffer651(amount: 8, currency: 'EUR', expiresAt: expires),
        );

    test('échéance aujourd\'hui : avec l\'heure (avant : « Réponds avant le 12 déc », sans heure)', () {
      final DateTime exp = DateTime(2026, 12, 12, 20, 45);
      expect(n(offerDeadline663(exp, now: kNow, lang: 'fr')), '12 déc. à 20 h 45');
      expect(n(offerTodoSub663(app(exp), now: kNow, lang: 'fr')), 'Au lieu de 6,00 € · Réponds avant le 12 déc. à 20 h 45');
      // L'ancienne fonction, pour mémoire : pas d'heure.
      expect(n(offerTodoSub661(app(exp))), 'Au lieu de 6,00 € · Réponds avant le 12 déc');
    });

    test('échéance demain : avec l\'heure ; dans 3 jours : le jour seul', () {
      expect(n(offerDeadline663(DateTime(2026, 12, 13, 9, 0), now: kNow, lang: 'fr')), '13 déc. à 9 h');
      expect(n(offerDeadline663(DateTime(2026, 12, 15, 9, 0), now: kNow, lang: 'fr')), '15 déc.');
      expect(n(offerTodoSub663(app(DateTime(2026, 12, 15, 9, 0)), now: kNow, lang: 'fr')),
          'Au lieu de 6,00 € · Réponds avant le 15 déc');
    });

    test('anglais : « Dec 12 at 8:45 PM »', () {
      expect(n(offerDeadline663(DateTime(2026, 12, 12, 20, 45), now: kNow, lang: 'en')), 'Dec 12 at 8:45 PM');
    });

    test('la carte « À faire » et la ligne de l\'accueil utilisent cette écriture (lu dans le source)', () {
      expect(_src('lib/widgets/todo_card661.dart'), contains('subtitle: offerTodoSub663(a),'));
      expect(_src('lib/views/pet_sitter/home/sitter_homescreen.dart'), contains('sub: offerTodoSub663(a),'));
    });
  });

  // ═══════════════════════════ D5 ═══════════════════════════
  group('D5 — « Détails de la réservation » : badge « Payée », pas de « \$ »', () {
    setUp(() async {
      await lotdSetUp(role: 'owner');
    });
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    test('9 langues : « Payée », « Paiement refusé », « Remboursée » traduits ; jamais le mot brut du serveur', () {
      const Map<String, String> paid = <String, String>{
        'fr': 'Payée',
        'en': 'Paid',
        'es': 'Pagada',
        'de': 'Bezahlt',
        'it': 'Pagata',
        'pt': 'Paga',
        'ko': '결제 완료',
        'ja': '支払い済み',
        'pl': 'Opłacona',
      };
      for (final MapEntry<String, String> e in paid.entries) {
        final Map<String, String> m = accueil663I18n[e.key]!;
        expect(m['aff663_bk_paid'], e.value, reason: e.key);
        expect(m['aff663_bk_payment_failed']!.trim(), isNotEmpty, reason: e.key);
        expect(m['aff663_bk_refunded']!.trim(), isNotEmpty, reason: e.key);
      }
      Get.addTranslations(AppTranslations().keys);
      for (final String l in paid.keys) {
        Get.locale = Locale(l);
        expect(ownerBookingStatusLabel663('paid'), paid[l], reason: l);
        expect(ownerBookingStatusLabel663('PAID'), paid[l], reason: l);
        for (final String st in <String>[
          'pending', 'accepted', 'rejected', 'agreed', 'paid', 'completed', 'payment_failed', 'cancelled', 'refunded',
        ]) {
          final String label = ownerBookingStatusLabel663(st);
          expect(label.trim(), isNotEmpty, reason: '$l $st');
          expect(label, isNot(contains('_')), reason: '$l $st : clé ou mot brut');
          if (l != 'en') expect(label.toLowerCase(), isNot(st), reason: '$l $st : mot brut du serveur');
        }
      }
      expect(ownerBookingStatusLabel663('etat_inconnu'), '—');
    });

    test('« Payée » + « Payé » : un seul badge', () {
      expect(ownerBookingBadgesSame663('paid', 'paid'), isTrue);
      expect(ownerBookingBadgesSame663('refunded', 'refunded'), isTrue);
      expect(ownerBookingBadgesSame663('payment_failed', 'failed'), isTrue);
      expect(ownerBookingBadgesSame663('agreed', 'pending'), isFalse);
      expect(ownerBookingBadgesSame663('completed', 'paid'), isFalse);
    });

    testWidgets('réservation payée, en français : « Payée » (une fois), aucun « Paid », aucune icône « \$ »', (tester) async {
      lotdPhone(tester, width: 393, height: 1400);
      final BookingModel b =
          _booking(start: DateTime(2027, 3, 6, 10, 30), slot: '10:30 AM', duration: 60, status: 'paid', pay: 'paid');
      await tester.pumpWidget(lotdApp(OwnerBookingDetailScreen(booking: b)));
      await lotdSettle(tester, frames: 8);
      expect(tester.takeException(), isNull);
      expect(find.text('Payée'), findsOneWidget);
      expect(find.text('Paid'), findsNothing);
      expect(find.text('Payé'), findsNothing, reason: 'pas deux badges qui disent la même chose');
      expect(find.byIcon(Icons.attach_money), findsNothing);
      expect(find.byIcon(Icons.account_balance_wallet_outlined), findsOneWidget);
      // Le créneau de la promenade, écrit comme partout (D2).
      final List<String> all = tester.widgetList<Text>(find.byType(Text)).map((Text t) => n(t.data ?? '')).toList();
      expect(all, contains('Sam. 6 mars · 10 h 30–11 h 30'));
    });

    testWidgets('en anglais : « Paid » vient de la traduction, plus du mot brut', (tester) async {
      lotdPhone(tester, width: 393, height: 1400);
      final BookingModel b =
          _booking(start: DateTime(2027, 3, 6, 10, 30), slot: '10:30 AM', duration: 60, status: 'paid', pay: 'paid');
      await tester.pumpWidget(lotdApp(OwnerBookingDetailScreen(booking: b), locale: const Locale('es', 'ES')));
      await lotdSettle(tester, frames: 8);
      expect(tester.takeException(), isNull);
      expect(find.text('Pagada'), findsOneWidget);
      expect(find.text('Paid'), findsNothing);
    });
  });

  // ═══════════════════════════ D4 ═══════════════════════════
  group('D4 — zéro gris : pastille GPS, feuilles PawMap, bandeaux', () {
    setUp(() async {
      await lotdSetUp(role: 'walker');
    });
    tearDown(() async {
      AppColors.activeRoleOverride = null;
      await Get.deleteAll(force: true);
      Get.reset();
    });

    Future<BuildContext> ctx(WidgetTester tester, {Brightness brightness = Brightness.light}) async {
      await tester.pumpWidget(lotdApp(const Scaffold(body: SizedBox(key: ValueKey<String>('probe'))), brightness: brightness));
      await tester.pump();
      return tester.element(find.byKey(const ValueKey<String>('probe')));
    }

    testWidgets('pastille « Position GPS enregistrée » : fond OPAQUE vert, écart des canaux ≥ 24 (avant : 226, 224, 213 = 13)', (tester) async {
      for (final Brightness br in <Brightness>[Brightness.light, Brightness.dark]) {
        final BuildContext c = await ctx(tester, brightness: br);
        for (final ({bool done, bool ok}) s in <({bool done, bool ok})>[
          (done: true, ok: true),
          (done: true, ok: false),
          (done: false, ok: false),
        ]) {
          final Color fill = gpsChipFill663(c, done: s.done, ok: s.ok);
          expect(fill.a, 1.0, reason: 'opaque : un ton translucide sur un fond d\'une autre teinte vire au gris');
          expect(_spread(fill), greaterThanOrEqualTo(24), reason: '$br $s → $fill');
        }
      }
      // « Enregistrée » est bien vert (le canal vert domine), quel que soit le profil qui ouvre la feuille.
      final BuildContext c = await ctx(tester);
      final Color ok = gpsChipFill663(c, done: true, ok: true);
      expect(ok.g, greaterThan(ok.r));
      expect(ok.g, greaterThan(ok.b));
    });

    test('feuille « Saisir le code » : sans couleur donnée, celle du profil qui l\'ouvre (plus le rouge propriétaire)', () {
      final String src = _src('lib/views/booking/handover/handover_action_sheet.dart');
      expect(src, contains('accent: accent ?? AppColors.activeRoleAccent(),'));
      expect(src, isNot(contains('Color accent = AppColors.primaryColor')));
      expect(src, isNot(contains('color.withValues(alpha: 0.10)')), reason: 'plus de fond translucide sur la pastille');
    });

    testWidgets('feuilles PawMap et bandeaux : plus de blanc pur en clair, ton du profil (écart ≥ 14) pour les 3 profils', (tester) async {
      for (final String role in <String>['owner', 'sitter', 'walker']) {
        AppColors.activeRoleOverride = role;
        final BuildContext c = await ctx(tester);
        for (final Color fill in <Color>[pawSheetFill663(c), snackSurface663(c)]) {
          expect(fill, isNot(Colors.white), reason: role);
          expect(fill.a, 1.0);
          expect(_spread(fill), greaterThanOrEqualTo(14), reason: '$role → $fill');
        }
      }
      // Sombre : le panneau teinté d'avant.
      final BuildContext d = await ctx(tester, brightness: Brightness.dark);
      expect(_spread(pawSheetFill663(d)), greaterThanOrEqualTo(14));
    });

    testWidgets('la coquille des feuilles PawMap peint ce fond', (tester) async {
      AppColors.activeRoleOverride = 'walker';
      await tester.pumpWidget(lotdApp(const Scaffold(
          body: Align(
              alignment: Alignment.bottomCenter,
              child: PawMapSheetShell(child: SizedBox(height: 80, child: Center(child: Text('contenu'))))))));
      await tester.pump();
      final BuildContext c = tester.element(find.text('contenu'));
      final Container box = tester
          .widgetList<Container>(find.ancestor(of: find.text('contenu'), matching: find.byType(Container)))
          .firstWhere((Container x) => x.decoration is BoxDecoration && (x.decoration! as BoxDecoration).color != null);
      final Color fill = (box.decoration! as BoxDecoration).color!;
      expect(fill, pawSheetFill663(c));
      expect(fill, isNot(Colors.white));
    });
  });

  // ═══════════════════════════ D3 ═══════════════════════════
  group('D3 — PawMap, liste « N demandes autour » : créneau lisible, « Candidature envoyée »', () {
    setUp(() async {
      await lotdSetUp(role: 'walker');
    });
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    test('créneau : promenade = l\'écriture unique ; garde = ses dates ; dates à prévoir = le libellé donné', () {
      expect(n(pawReqWhen663(_near(start: DateTime(2026, 12, 14, 10)), fallback: '14 déc.', now: kNow, lang: 'fr')),
          'Lun. 14 déc. · 10 h–11 h');
      expect(n(pawReqWhen663(_near(start: DateTime(2026, 12, 12, 19, 45)), fallback: 'x', now: kNow, lang: 'fr')),
          "Aujourd'hui · 19 h 45–20 h 45");
      expect(
          pawReqWhen663(
              _near(service: 'pet_sitting', start: DateTime(2026, 12, 25, 9), end: DateTime(2026, 12, 28, 18), walkMinutes: null),
              fallback: '25 déc. – 28 déc.',
              now: kNow,
              lang: 'fr'),
          '25 déc. – 28 déc.');
    });

    test('seconde ligne : chaque morceau seulement s\'il est connu ; candidatures en cours → demandes marquées', () {
      expect(pawReqSubtitle663(owner: 'Camille E.', service: 'Promenade', km: '~179 km', gain: '9 €'),
          'Camille E. · Promenade · ~179 km · 9 €');
      expect(pawReqSubtitle663(service: 'Promenade', km: '', gain: ''), 'Promenade');
      MyApplication651 a(String post, String status) => MyApplication651(
          id: 'a-$post', ownerName: '', petName: '', serviceType: 'dog_walking', status: status, dates: '', postId: post);
      expect(pawAppliedPostIds663(<MyApplication651>[a('p1', 'pending'), a('p2', 'accepted'), a('p3', 'rejected'), a('', 'pending')]),
          <String>{'p1', 'p2'});
    });

    for (final double width in <double>[320, 393]) {
      testWidgets('$width px : le créneau n\'est jamais coupé, le sous-titre tient sur 2 lignes, la marque est visible', (tester) async {
        lotdPhone(tester, width: width, height: 800);
        final String when = "Aujourd'hui · 23 h–0 h (dim. 13 déc.)";
        await tester.pumpWidget(lotdApp(Scaffold(
          body: Align(
            alignment: Alignment.bottomCenter,
            child: PawMapSheetShell(
              child: PawMapClusterList(
                title: '2 demandes autour',
                items: <PawMapClusterItem>[
                  PawMapClusterItem(
                    id: 'r:1',
                    title: 'Rex',
                    when: when,
                    subtitle: pawReqSubtitle663(owner: 'Camille E.', service: 'Promenade', km: '~179 km', gain: 'Tu reçois 6,67 €'),
                    subtitleLines: 2,
                    badge: 'Candidature envoyée',
                    color: const Color(0xFF078A3C),
                    icon: Icons.assignment_rounded,
                  ),
                  const PawMapClusterItem(
                    id: 'r:2',
                    title: 'Mia',
                    when: 'Lun. 14 déc. · 10 h–11 h',
                    subtitle: 'Olivier B. · Promenade · ~12 km',
                    subtitleLines: 2,
                    color: Color(0xFF078A3C),
                    icon: Icons.assignment_rounded,
                  ),
                ],
                onOpen: (_) {},
              ),
            ),
          ),
        )));
        await lotdSettle(tester, frames: 4);
        expect(tester.takeException(), isNull, reason: 'aucun débordement');
        final RenderParagraph whenBox =
            tester.renderObject<RenderParagraph>(find.byKey(const ValueKey<String>('cluster_when_r:1')));
        expect(whenBox.didExceedMaxLines, isFalse, reason: 'le créneau est entier');
        expect(whenBox.text.toPlainText(), when);
        final RenderParagraph sub =
            tester.renderObject<RenderParagraph>(find.byKey(const ValueKey<String>('cluster_sub_r:1')));
        expect(sub.didExceedMaxLines, isFalse, reason: 'plus de « … ~179 km · D… »');
        expect(find.byKey(const ValueKey<String>('cluster_badge_r:1')), findsOneWidget);
        expect(find.text('Candidature envoyée'), findsOneWidget);
        expect(find.byKey(const ValueKey<String>('cluster_badge_r:2')), findsNothing);
      });
    }

    test('la PawMap donne le créneau, deux lignes et la marque à la liste (lu dans le source)', () {
      final String src = _src('lib/views/map/paw_map_screen.dart');
      expect(src, contains('when: pawReqWhen663(r, fallback: _requestDateLabel(r)),'));
      expect(src, contains('subtitleLines: 2,'));
      expect(src, contains("badge: applied663.contains(r.id) ? 'post655_applied'.tr : '',"));
      expect(src, contains('pawAppliedPostIds663(ProviderApps661.appsFor(_role))'));
    });
  });
}
