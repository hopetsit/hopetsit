// 668 — défauts de l'essai du 18/12 au simulateur (preuves/668/essai).
// Chaque cas 1, 2, 5, 6 et 7 échoue sur le code d'avant.
//   MEET667=<dossier> : images.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_maps_flutter_platform_interface/google_maps_flutter_platform_interface.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/controllers/my_pets_controller.dart';
import 'package:hopetsit/controllers/profile_controller.dart';
import 'package:hopetsit/controllers/send_request_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/services/live_map_service.dart';
import 'package:hopetsit/utils/place_names668.dart';
import 'package:hopetsit/views/map/pawmap_rates.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/views/service_provider/widgets/provider_action_bar.dart';
import 'package:hopetsit/utils/app_theme662.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart';
import 'package:hopetsit/views/payment/airwallex_payment_screen.dart';
import 'package:hopetsit/views/pet_owner/booking-application/owner_booking_detail_screen.dart';
import 'package:hopetsit/views/pet_owner/bottom_nav/bottom_nav_wrapper.dart';
import 'package:hopetsit/views/pet_sitter/booking-application/sitter_booking_detail_screen.dart';
import 'package:hopetsit/views/service_provider/send_request_screen.dart';

import 'lotd_harness.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';
import 'pawmap667_harness.dart' show FakeMaps667;

const String kProv = 'aaaaaaaaaaaaaaaaaaaaaa01';
Finder k(String s) => find.byKey(ValueKey<String>(s), skipOffstage: false);
DateTime dayIn(int n) => DateTime(sNow.year, sNow.month, sNow.day + n);

void main() {
  setUpAll(bSetUpAll);
  tearDown(bTearDown);

  final List<Map<String, dynamic>> bookings = <Map<String, dynamic>>[];
  Map<String, dynamic> Function()? detail;
  bool petsDown = false, contact = true;
  Map<String, dynamic> created = const <String, dynamic>{};

  setUp(() {
    bookings.clear();
    detail = null;
    petsDown = false;
    contact = true;
    created = <String, dynamic>{'booking': <String, dynamic>{'id': 'b-new'}};
  });

  void serve() {
    lotdResponder = (req) {
      final String p = req.url.path;
      if (p.endsWith('/bookings') && req.method == 'POST') return created;
      if (p.endsWith('/bookings/my')) return <String, dynamic>{'bookings': bookings};
      if (p.endsWith('/bookings/b1') && detail != null) return <String, dynamic>{'booking': detail!()};
      if (p.endsWith('/pricing/commission-rate')) return <String, dynamic>{'commissionRate': 0.2};
      if (p.endsWith('/sitters/$kProv')) return <String, dynamic>{'sitter': <String, dynamic>{'id': kProv, 'name': 'Léa', 'dailyRate': 35, 'currency': 'EUR'}};
      if (p.contains('/pets')) {
        if (petsDown) return <String, dynamic>{'__status': 503};
        return <String, dynamic>{'pets': <dynamic>[<String, dynamic>{'id': 'p1', 'petName': 'Rex'}], 'count': 1};
      }
      if (p.endsWith('/users/me/profile')) {
        return <String, dynamic>{'profile': <String, dynamic>{
          'id': 'u-test', 'name': 'Camille', 'role': 'owner', 'country': 'FR', 'countryCode': '+33', 'city': 'Paris',
          'mobile': contact ? '612345678' : '', 'address': contact ? '1 rue de Paris' : '',
        }};
      }
      return bEmpty;
    };
  }

  Future<void> start(WidgetTester t, {String role = 'owner'}) async {
    await t.runAsync(() => bSetUp(role));
    serve();
  }

  const SendRequestScreen form = SendRequestScreen(
    serviceProviderName: 'Léa', serviceProviderId: kProv, sitterDailyRate: 35, currencyCode: 'EUR',
    initialServiceType: 'pet_sitting', preselectFirstPet: true,
  );
  SendRequestController ctl() => Get.find<SendRequestController>(tag: 'send_request_$kProv');
  void fill(SendRequestController c) {
    c.startDate.value = dayIn(10);
    c.endDate.value = dayIn(13);
    c.startTime.value = const TimeOfDay(hour: 9, minute: 0);
    c.endTime.value = const TimeOfDay(hour: 9, minute: 0);
    c.descriptionController.text = 'Il aime les balles';
  }

  /// Ouvre puis ferme le clavier : l'écran se redessine.
  Future<void> keyboard(WidgetTester t) async {
    t.view.viewInsets = const FakeViewPadding(bottom: 300);
    t.view.padding = const FakeViewPadding(top: kTop);
    await t.pump(const Duration(milliseconds: 100));
    t.view.resetViewInsets();
    t.view.padding = const FakeViewPadding(top: kTop, bottom: kBottom);
    await t.pump(const Duration(milliseconds: 100));
  }

  List<LotdRequest> sent() => lotdRequests.where((r) => r.method == 'POST' && r.path.endsWith('/bookings')).toList();

  Future<void> end(WidgetTester t) async {
    await t.pumpWidget(const SizedBox.shrink());
    await Get.delete<LiveMapService>(force: true);
    for (int i = 0; i < 4; i++) {
      await t.pump(const Duration(seconds: 10));
    }
  }

  group('1 · réservation directe', () {
    testWidgets('clavier, rotation, thème : la saisie reste', (t) async {
      await start(t);
      await bPumpPushed(t, form, kClair);
      final SendRequestController c = ctl();
      fill(c);
      await keyboard(t);
      t.view.physicalSize = const Size(852, 393);
      await t.pump(const Duration(milliseconds: 100));
      t.view.physicalSize = const Size(393, 852);
      await t.pump(const Duration(milliseconds: 100));
      expect(identical(ctl(), c), isTrue);
      expect(ctl().endDate.value, dayIn(13));
      expect(ctl().descriptionController.text, 'Il aime les balles');
      expect(ctl().selectedPetIds, <String>['p1']);
      await end(t);
      expect(Get.isRegistered<SendRequestController>(tag: 'send_request_$kProv'), isFalse, reason: 'libéré en quittant');
      expect(c.isClosed, isTrue);
    });

    for (final bool dup in <bool>[false, true]) {
      testWidgets('double appui${dup ? ' (déjà là : duplicate)' : ''} : succès, jamais d\'erreur, un seul envoi', (t) async {
        created = <String, dynamic>{'booking': <String, dynamic>{'id': 'b-new'}, if (dup) 'duplicate': true};
        await start(t);
        await bPumpPushed(t, form, kClair);
        fill(ctl());
        await t.pump(const Duration(milliseconds: 400));
        final Finder b = find.text('Envoyer la demande');
        await t.ensureVisible(b);
        await t.pump(const Duration(milliseconds: 300));
        await t.tap(b);
        await t.tap(b, warnIfMissed: false);
        await keyboard(t);
        final List<String> said = <String>[];
        for (int i = 0; i < 12; i++) {
          await t.pump(const Duration(milliseconds: 30));
          said.addAll(t.widgetList<Text>(find.byType(Text)).map((Text x) => x.data ?? ''));
        }
        expect(sent(), hasLength(1));
        expect(said.where((String s) => s.contains('Impossible')), isEmpty);
        expect(t.takeException(), isNull);
        await end(t);
      });
    }

    for (final (String svc, String? venue) in <(String, String?)>[
      ('pet_sitting', 'sitters_home'), ('day_care', 'owners_home'), ('pet_sitting', null), ('home_visit', null),
    ]) {
      testWidgets('lieu de la garde · $svc · $venue : même lieu dans le prix affiché et dans la réservation', (t) async {
        await start(t);
        await bPumpPushed(t, form, kClair);
        final SendRequestController c = ctl();
        c.selectServiceType(svc);
        fill(c);
        if (svc == 'day_care') {
          c.endDate.value = c.startDate.value;
          c.endTime.value = const TimeOfDay(hour: 17, minute: 0);
        }
        if (venue != null) c.selectHouseSittingVenue(venue);
        for (int i = 0; i < 4; i++) {
          await t.pump(const Duration(milliseconds: 400));
        }
        unawaited(c.sendRequest());
        for (int i = 0; i < 20 && sent().isEmpty; i++) {
          await t.pump(const Duration(milliseconds: 40));
        }
        expect(sent(), hasLength(1));
        expect(sent().single.body!['houseSittingVenue'], venue);
        final List<LotdRequest> prices = lotdRequests.where((r) => r.path.endsWith('/pricing/estimate')).toList();
        expect(prices, isNotEmpty);
        expect('${prices.last.body}', venue == null ? isNot(contains('s_home')) : contains(venue));
        await end(t);
      });
    }

    testWidgets('« Complète tes coordonnées » puis envoi : une réservation, aucune erreur ; l\'adresse écrite efface son erreur', (t) async {
      contact = false;
      await start(t);
      await bPumpPushed(t, form, kClair);
      fill(ctl());
      final SendRequestController c = ctl();
      await t.pump(const Duration(milliseconds: 400));
      await t.ensureVisible(find.text('Envoyer la demande'));
      await t.pump(const Duration(milliseconds: 300));
      await t.tap(find.text('Envoyer la demande'));
      await bSettle(t, frames: 8);
      expect(find.text('Complète tes coordonnées'), findsOneWidget);
      final Finder save = find.text('Enregistrer mes coordonnées');
      await t.ensureVisible(save);
      await t.tap(save);
      await bSettle(t, frames: 3);
      expect(find.text('Entre ton adresse'), findsOneWidget);
      final Finder fields = find.descendant(of: find.byType(BottomSheet), matching: find.byType(TextFormField));
      await t.enterText(fields.at(1), '1 rue de Paris');
      await bSettle(t, frames: 2);
      expect(find.text('Entre ton adresse'), findsNothing);
      await t.enterText(fields.at(0), '612345678');
      await keyboard(t);
      contact = true;
      await t.ensureVisible(save);
      await t.tap(save);
      final List<String> said = <String>[];
      for (int i = 0; i < 40 && sent().isEmpty; i++) {
        await t.pump(const Duration(milliseconds: 40));
      }
      for (int i = 0; i < 8; i++) {
        await t.pump(const Duration(milliseconds: 30));
        said.addAll(t.widgetList<Text>(find.byType(Text)).map((Text x) => x.data ?? ''));
      }
      expect(sent(), hasLength(1));
      expect(sent().single.body!['endDay'], isNotEmpty);
      expect(c.endDate.value, dayIn(13));
      expect(said.where((String s) => s.contains('Impossible')), isEmpty);
      expect(t.takeException(), isNull);
      await end(t);
    });

    testWidgets('9 · réseau coupé : « réessayer », pas « Aucun animal »', (t) async {
      petsDown = true;
      await start(t);
      await bPumpPushed(t, form, kClair);
      expect(k('near668_pets_retry'), findsOneWidget);
      expect(find.textContaining('Aucun animal'), findsNothing);
      petsDown = false;
      await t.tap(k('near668_pets_retry'));
      await bSettle(t, frames: 4);
      expect(find.textContaining('Rex'), findsWidgets);
      await end(t);
    });

    testWidgets('11 · sombre : le total se lit (contraste ≥ 4,5)', (t) async {
      await start(t);
      await bPumpPushed(t, form, kFr320Sombre);
      double lum(Color c) => c.computeLuminance();
      final BuildContext ctx = t.element(find.byType(SendRequestScreen));
      final Text total = t.widget<Text>(find.descendant(of: find.byType(SendRequestScreen), matching: find.text('À confirmer')));
      const Color night = Color(0xFF0F2558);
      expect((lum(total.style!.color!) + 0.05) / (lum(night) + 0.05), greaterThan(4.5), reason: '$ctx');
      await bShot(t, 'fix668_sombre_320', f: kFr320Sombre, checkGrey: false);
      await end(t);
    });
  });

  group('2 · retour à l\'accueil', () {
    testWidgets('après l\'envoi, les contrôleurs de l\'accueil sont toujours là', (t) async {
      GoogleMapsFlutterPlatform.instance = FakeMaps667.instance;
      await start(t);
      bWindow(t, kClair);
      // Comme dans l'app : l'accueil est une route posée par Get.offAll.
      await t.pumpWidget(bApp(const Scaffold(body: SizedBox.shrink()), kClair));
      await t.pump();
      unawaited(Get.offAll<void>(() => const BottomNavWrapper(), transition: Transition.noTransition));
      await bSettle(t, frames: 8);
      unawaited(Get.to<void>(() => form, transition: Transition.noTransition));
      await bSettle(t, frames: 4);
      fill(ctl());
      await t.pump(const Duration(milliseconds: 400));
      unawaited(ctl().sendRequest());
      await bSettle(t, frames: 16);
      expect(sent(), hasLength(1));
      expect(find.byType(SendRequestScreen), findsNothing);
      expect(find.byType(BottomNavWrapper), findsOneWidget);
      expect(Get.isRegistered<ApplicationsController>(), isTrue);
      expect(Get.isRegistered<BookingsController>(), isTrue);
      expect(Get.isRegistered<MyPetsController>(), isTrue);
      expect(Get.isRegistered<ProfileController>(), isTrue);
      t.takeException();
      await end(t);
    });

    testWidgets('carte « Payer pour confirmer » sans candidatures chargées : pas de bloc d\'erreur', (t) async {
      await start(t);
      final BookingModel b = BookingModel.fromJson(sBooking('b1', status: 'agreed', pay: 'pending', conf: 'none', day: 5, end: 8));
      expect(Get.isRegistered<ApplicationsController>(), isFalse);
      await bPumpPushed(
        t,
        Scaffold(body: SingleChildScrollView(child: BookingHubCard0812(
          booking: b, role: 'owner', accent: const Color(0xFFC92A12), openDetail: (_) {}))),
        kClair,
      );
      expect(t.takeException(), isNull);
      await end(t);
    });
  });

  group('5 · annulée et remboursée', () {
    for (final bool owner in <bool>[true, false]) {
      testWidgets(owner ? 'propriétaire' : 'gardien', (t) async {
        final Map<String, dynamic> paid = sBooking('b1', role: owner ? 'owner' : 'sitter', day: 8, end: 10);
        detail = () => <String, dynamic>{...paid, 'status': 'cancelled', 'paymentStatus': 'refunded'};
        await start(t, role: owner ? 'owner' : 'sitter');
        final BookingModel b = BookingModel.fromJson(paid);
        await bPumpPushed(t, owner ? OwnerBookingDetailScreen(booking: b) : SitterBookingDetailScreen(booking: b), kClair);
        expect(find.text('Payée', skipOffstage: false), findsNothing);
        expect(find.text('Annuler la réservation', skipOffstage: false), findsNothing);
        expect(find.textContaining('remboursement intégral', skipOffstage: false), findsNothing);
        expect(find.textContaining('Annulée', skipOffstage: false), findsWidgets);
        await bShot(t, 'fix668_annulee_${owner ? 'proprio' : 'gardien'}', checkGrey: false);
        await end(t);
      });
    }
  });

  // 6 · publication retenue par une liste muette : voir dem661_test.

  testWidgets('7 · paiement : toute la période, pas le premier jour', (t) async {
    await start(t);
    final BookingModel b = BookingModel.fromJson(sBooking('b1', status: 'agreed', pay: 'pending', conf: 'none', day: 8, end: 11));
    await bPumpPushed(t, AirwallexPaymentScreen(booking: b, totalAmount: 126, currency: 'EUR', providerType: 'sitter'), kClair);
    final Iterable<String> all = t.widgetList<Text>(find.byType(Text, skipOffstage: false)).map((Text x) => x.data ?? '');
    expect(all.where((String s) => s.contains('${dayIn(8).day}') && s.contains('${dayIn(11).day}') && s.contains('3 jours')), isNotEmpty, reason: '$all');
    expect(find.textContaining('126,00', skipOffstage: false), findsWidgets);
    await end(t);
  });

  testWidgets('8 · calendrier : aucun jour gris, clair et sombre', (t) async {
    await start(t);
    for (final Brightness br in Brightness.values) {
      final ThemeData th = br == Brightness.dark ? AppTheme662.dark(fonts: false) : AppTheme662.light(fonts: false);
      for (final Color? c in <Color?>[
        th.datePickerTheme.subHeaderForegroundColor,
        th.datePickerTheme.dayForegroundColor?.resolve(<WidgetState>{WidgetState.disabled}),
        th.datePickerTheme.yearForegroundColor?.resolve(<WidgetState>{WidgetState.disabled}),
        th.iconButtonTheme.style?.foregroundColor?.resolve(<WidgetState>{WidgetState.disabled}),
      ]) {
        expect(c, isNotNull);
        expect(c!.a, 1.0);
        expect(HSLColor.fromColor(c).saturation, greaterThan(0.25), reason: '$br $c');
      }
    }
  });

  test('10, 13, 15 · textes : son « HoPetSit », une seule adresse, lieux traduits', () {
    Get.addTranslations(AppTranslations().keys);
    for (final String l in <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
      expect(v565For(l)['notif_sound_default'], 'HoPetSit', reason: l);
      expect(v565For(l)['blocked664_body'], contains('contact@hopetsit.com'), reason: l);
      expect(v565For(l)['blocked664_body'], isNot(contains('gmail')), reason: l);
    }
    Get.locale = const Locale('fr', 'FR');
    expect(placeName668('Dog park'), 'Parc à chiens');
    expect(placeName668('Hundepark'), 'Parc à chiens', reason: 'choisi par une personne en allemand');
    expect(placeName668('Parc Monceau'), 'Parc Monceau');
    Get.locale = const Locale('en', 'US');
    expect(placeName668('Parc à chiens'), 'Dog park');
  });

  testWidgets('14 · sans tarif : « Tarif à venir », pas de « Réserver », Message reste', (t) async {
    await start(t);
    await bPumpPushed(
      t,
      Scaffold(body: ProviderActionBar(
        role: 'sitter', rates: const PawProviderRates(currency: 'EUR', role: 'sitter'), noRate668: true,
        messageName: 'Camille', onBook: () {}, onMessage: () {})),
      kClair,
    );
    expect(find.text('Tarif à venir'), findsOneWidget);
    expect(k('provider_book'), findsNothing);
    expect(k('provider_message'), findsOneWidget);
    await end(t);
  });

  for (final Fmt f in <Fmt>[kFr320, kDe320, kPl320Texte]) {
    testWidgets('montants 100 et 1000 : rien ne déborde, ${f.name}', (t) async {
      await start(t);
      await bPumpPushed(t, const PublishReservationRequestScreen(), f, frames: 12);
      expect(t.takeException(), isNull);
      final Finder big = find.textContaining(RegExp(r'1[\s\u202f\u00a0.,]?000'), skipOffstage: false);
      if (big.evaluate().isNotEmpty) {
        await t.ensureVisible(big.first);
        await bSettle(t, frames: 2);
        final Rect r = t.getRect(big.first);
        expect(r.left >= 0 && r.right <= f.w, isTrue, reason: '$r');
      }
      await bShot(t, 'fix668_montants_${f.name}', f: f, checkGrey: false);
      expect(big, findsWidgets);
      await end(t);
    });
  }
}
