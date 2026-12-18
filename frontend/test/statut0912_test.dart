// 09/12 (lot E) — grammaire de statut commune (Accueil, Notifications,
// Réservations), carte « Paiement confirmé » → panneau du code, doublons de
// notifications, halo unique, clavier du code de remise.

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:get/get.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/localization/v565/statut0912_i18n.dart';
import 'package:hopetsit/models/app_notification_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/views/booking/handover/handover_action_sheet.dart';
import 'package:hopetsit/views/payment/payment_result_screen.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart';
import 'package:hopetsit/widgets/home_quick_action_bar.dart';
import 'package:hopetsit/widgets/notification_card.dart';
import 'package:hopetsit/widgets/status0912.dart';

import 'lotd_harness.dart';

const String _id1 = '64b7f0c2a1b2c3d4e5f60711';
const String _id2 = '64b7f0c2a1b2c3d4e5f60722';
const String _code = '4821';

String _two(int v) => v.toString().padLeft(2, '0');

/// Réservation payée qui commence à [start] (heure locale).
Map<String, dynamic> _paid(String id, DateTime start,
        {String? code, String service = 'dog_walking', String pay = 'paid', String status = 'agreed'}) =>
    <String, dynamic>{
      'id': id,
      'status': status,
      'paymentStatus': pay,
      'confirmationStatus': 'awaiting_start',
      'paidAt': DateTime.now().toUtc().subtract(const Duration(minutes: 10)).toIso8601String(),
      'date': '${start.year}-${_two(start.month)}-${_two(start.day)}T00:00:00.000Z',
      'serviceDay': '${start.year}-${_two(start.month)}-${_two(start.day)}',
      'endDay': '${start.year}-${_two(start.month)}-${_two(start.day)}',
      'dayOnly': true,
      'timeSlot': '${_two(start.hour)}:${_two(start.minute)}',
      'serviceType': service,
      'duration': 60,
      'handoverCode': code,
      'petName': 'Rex',
      'pets': <Map<String, dynamic>>[
        <String, dynamic>{'id': 'p1', 'petName': 'Rex', 'category': 'dog'},
      ],
      'owner': <String, dynamic>{'id': 'o-1', 'name': 'Camille Durand'},
      'sitter': <String, dynamic>{'id': 's-1', 'name': 'Nora Lambert'},
      'walker': <String, dynamic>{'id': 's-1', 'name': 'Nora Lambert'},
      'pricing': <String, dynamic>{
        'basePrice': 5,
        'totalPrice': 6,
        'platformFee': 1,
        'currency': 'EUR',
      },
      'totalAmount': 6,
      'createdAt': '2026-12-05T10:00:00Z',
      'updatedAt': DateTime.now().toUtc().toIso8601String(),
    };

// 661 — ce que l'app AFFICHE (paquets fusionnés : le paquet rdv661, dernier,
// aligne le vocabulaire du rendez-vous sur tout l'app).
String _fr(String k) => v565For('fr')[k] ?? statut0912I18n['fr']![k]!;

Future<void> openBar(WidgetTester t, String role, List<Map<String, dynamic>> bookings) async {
  lotdResponder = (dynamic req) {
    final String p = req.url.path as String;
    if (p.contains('/bookings/my')) return <String, dynamic>{'bookings': bookings};
    if (p.endsWith('/applications/my')) return <String, dynamic>{'applications': <dynamic>[]};
    if (p.endsWith('/posts/my')) return <String, dynamic>{'posts': <dynamic>[]};
    return <String, dynamic>{};
  };
  lotdPhone(t);
  await t.pumpWidget(lotdApp(Scaffold(body: SingleChildScrollView(child: HomeQuickActionBar(role: role)))));
  await lotdSettle(t, frames: 10);
}


void main() {
  setUpAll(() async {
    for (final l in <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
      await initializeDateFormatting(l);
    }
  });

  group('grammaire (logique pure)', () {
    test('contrastes ≥ 4,5:1 : pastille (clair + sombre) et texte blanc des boutons', () {
      for (final t in StatusTone0912.values) {
        for (final dark in <bool>[false, true]) {
          final c = statusColorsFor0912(t, dark: dark);
          expect(contrastRatio0912(c.fg, c.bg), greaterThanOrEqualTo(4.5),
              reason: '$t dark=$dark : texte sur fond');
          expect(contrastRatio0912(Colors.white, c.button), greaterThanOrEqualTo(4.5),
              reason: '$t : texte blanc sur le bouton');
        }
      }
    });

    test('couleurs : acceptée / payée / terminée / gains = rose ; étapes = jaune ; erreur = rouge ; envoyé = neutre', () {
      expect(statusTone0912(StatusKind0912.accepted), StatusTone0912.pink);
      expect(statusTone0912(StatusKind0912.paid), StatusTone0912.pink);
      expect(statusTone0912(StatusKind0912.earnings), StatusTone0912.pink);
      expect(statusTone0912(StatusKind0912.toPay), StatusTone0912.yellow);
      expect(statusTone0912(StatusKind0912.code), StatusTone0912.yellow);
      expect(statusTone0912(StatusKind0912.confirm), StatusTone0912.yellow);
      expect(statusTone0912(StatusKind0912.error), StatusTone0912.red);
      expect(statusTone0912(StatusKind0912.sent), StatusTone0912.neutral);
      expect(statusTone0912(StatusKind0912.refused), StatusTone0912.neutral);
      expect(statusIcon0912(StatusKind0912.sent), Icons.schedule_rounded);
      expect(statusIcon0912(StatusKind0912.code), Icons.vpn_key_rounded);
    });

    test('Réservations : statut par rôle', () {
      List<StatusKind0912> k(Hub0812Situation s, bool o) =>
          hubStatusLabels0912(s, isOwner: o).map((e) => e.kind).toList();
      expect(k(Hub0812Situation.toPay, true), <StatusKind0912>[StatusKind0912.toPay]);
      expect(k(Hub0812Situation.toPay, false),
          <StatusKind0912>[StatusKind0912.accepted, StatusKind0912.awaitingPayment]);
      expect(k(Hub0812Situation.confirmed, true), <StatusKind0912>[StatusKind0912.paid]);
      expect(k(Hub0812Situation.confirmed, false), <StatusKind0912>[StatusKind0912.paid]);
      expect(k(Hub0812Situation.handoverDue, true), <StatusKind0912>[StatusKind0912.code]);
      expect(k(Hub0812Situation.handoverDue, false), <StatusKind0912>[StatusKind0912.code]);
      expect(k(Hub0812Situation.returnToConfirm, true), <StatusKind0912>[StatusKind0912.confirm]);
      expect(k(Hub0812Situation.requestPending, true), <StatusKind0912>[StatusKind0912.sent]);
      expect(k(Hub0812Situation.paymentFailed, true), <StatusKind0912>[StatusKind0912.error]);
      expect(k(Hub0812Situation.rejected, false), <StatusKind0912>[StatusKind0912.refused]);
    });

    test('annonce côté prestataire : retenue ≠ « Candidature envoyée »', () {
      List<StatusKind0912> k({bool chosen = false, bool kept = false, bool sent = false}) =>
          providerPostStatus0912(
                  chosenAwaitingPay: chosen, kept: kept, reserved: false, sent: sent, otherChosen: false)
              .map((e) => e.kind)
              .toList();
      expect(k(chosen: true, kept: true, sent: true),
          <StatusKind0912>[StatusKind0912.accepted, StatusKind0912.awaitingPayment]);
      expect(k(kept: true, sent: true), <StatusKind0912>[StatusKind0912.paid]);
      expect(k(sent: true), <StatusKind0912>[StatusKind0912.sent]);
      expect(k(), isEmpty);
    });

    test('notifications : pastille selon le type', () {
      expect(notificationStatus0912('application_accepted')!.kind, StatusKind0912.accepted);
      expect(notificationStatus0912('application_accepted_paylater_2211')!.kind, StatusKind0912.accepted);
      expect(notificationStatus0912('booking_paid')!.kind, StatusKind0912.paid);
      expect(notificationStatus0912('handover_returned')!.kind, StatusKind0912.confirm);
      expect(notificationStatus0912('wallet_credited')!.kind, StatusKind0912.earnings);
      expect(notificationStatus0912('payment_failed')!.kind, StatusKind0912.error);
      expect(notificationStatus0912('new_message'), isNull);
    });

    test('9 langues, aucune clé manquante, aucun texte vide', () {
      final keys = statut0912I18n['fr']!.keys.toSet();
      for (final l in <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
        final m = statut0912I18n[l]!;
        expect(m.keys.toSet(), keys, reason: l);
        expect(m.values.where((v) => v.trim().isEmpty), isEmpty, reason: l);
      }
      expect(_fr('st0912_paid'), 'Paiement confirmé');
      // 661 (Daniel 11/12) — un seul vocabulaire : « Montrer mon code ».
      expect(_fr('st0912_cta_see_code'), 'Montrer mon code');
      expect(_fr('st0912_paid_title'), 'Réservation confirmée');
      expect(_fr('st0912_cta_enter_code'), 'Saisir le code');
      expect(_fr('st0912_amount_paid'), 'Montant payé');
    });

    test('route du panneau : id de LA réservation, jamais le code', () {
      final now = DateTime.now();
      final a = BookingModel.fromJson(_paid(_id1, now.add(const Duration(hours: 1)), code: _code));
      final b = BookingModel.fromJson(_paid(_id2, now.add(const Duration(hours: 1, minutes: 30)), code: '9999'));
      expect(codePanelFor0912(a, isOwner: true), CodePanel0912.showCode);
      expect(codePanelFor0912(a, isOwner: false), CodePanel0912.enterCode);
      expect(bookingCodeRoute0912(a.id), '/bookings/$_id1?panel=code');
      expect(bookingCodeRoute0912(b.id), '/bookings/$_id2?panel=code');
      expect(bookingCodeRoute0912(a.id).contains(_code), isFalse);
      // Code pas encore disponible (dans 3 jours) : « Voir le rendez-vous ».
      final later = BookingModel.fromJson(_paid(_id1, now.add(const Duration(days: 3)), code: _code));
      expect(paidHomeCtaKey0912(later, isOwner: true), 'st0912_cta_see_booking');
      expect(paidHomeCtaKey0912(later, isOwner: false), 'st0912_cta_see_booking');
      // Côté propriétaire, sans code reçu du serveur : rien à montrer.
      final noCode = BookingModel.fromJson(_paid(_id1, now.add(const Duration(hours: 1))));
      expect(paidHomeCtaKey0912(noCode, isOwner: true), 'st0912_cta_see_booking');
    });

    test('accueil : carte du code en premier, fermetures indépendantes', () {
      final now = DateTime.now();
      final recent = BookingModel.fromJson(_paid(_id1, now.add(const Duration(days: 3))));
      final due = BookingModel.fromJson(_paid(_id2, now.add(const Duration(hours: 1)), code: _code));
      final ms = now.millisecondsSinceEpoch;
      const day = 24 * 3600 * 1000;
      final shown = paidCards0912(<BookingModel>[recent, due],
          isOwner: true, nowMs: ms, maxAgeMs: day, dismissed: const <String>{});
      expect(shown.map((b) => b.id), <String>[_id2, _id1]);
      expect(paidCardDismissIds0912(shown, isOwner: true), <String>['code_$_id2', _id2, _id1]);
      // Carte de paiement déjà fermée : la carte du code revient quand même.
      final again = paidCards0912(<BookingModel>[due],
          isOwner: true, nowMs: ms, maxAgeMs: day, dismissed: <String>{_id2});
      expect(again.map((b) => b.id), <String>[_id2]);
      final closed = paidCards0912(<BookingModel>[due],
          isOwner: true, nowMs: ms, maxAgeMs: day, dismissed: <String>{'code_$_id2'});
      expect(closed, isEmpty);
    });

    test('667 — animal remis ou rendu : « Réservation confirmée » ne revient plus, pour les deux côtés', () {
      final now = DateTime.now();
      for (final step in const <String>['in_progress', 'awaiting_confirmation', 'confirmed', 'disputed']) {
        final b = BookingModel.fromJson(
            <String, dynamic>{..._paid(_id1, now.add(const Duration(minutes: 15)), code: _code), 'confirmationStatus': step});
        for (final owner in const <bool>[true, false]) {
          expect(
              paidCards0912(<BookingModel>[b],
                  isOwner: owner, nowMs: now.millisecondsSinceEpoch, maxAgeMs: 24 * 3600 * 1000, dismissed: const <String>{}),
              isEmpty,
              reason: '$step owner=$owner');
        }
      }
    });

    test('doublons : même notification par push puis socket = 1 ; deux notifications de la même étape = 1', () {
      StepDedup0912.resetForTests();
      var t = DateTime(2026, 12, 9, 12);
      StepDedup0912.now = () => t;
      addTearDown(() => StepDedup0912.now = DateTime.now);
      final push = <String, dynamic>{'type': 'booking_paid', 'notificationId': 'n1', 'bookingId': _id1};
      final socket = <String, dynamic>{'type': 'booking_paid', 'id': 'n1', 'data': <String, dynamic>{'bookingId': _id1}};
      final again = <String, dynamic>{'type': 'booking_paid', 'id': 'n2', 'data': <String, dynamic>{'bookingId': _id1}};
      final other = <String, dynamic>{'type': 'booking_paid', 'id': 'n3', 'data': <String, dynamic>{'bookingId': _id2}};
      expect(StepDedup0912.isDuplicate(push), isFalse);
      expect(StepDedup0912.isDuplicate(socket), isFalse, reason: 'même notification');
      expect(StepDedup0912.isDuplicate(again), isTrue, reason: 'même étape, autre notification');
      expect(StepDedup0912.isDuplicate(other), isFalse, reason: 'autre réservation');
      t = t.add(const Duration(minutes: 6));
      expect(StepDedup0912.isDuplicate(again), isFalse, reason: 'après la fenêtre');
      expect(StepDedup0912.isDuplicate(<String, dynamic>{'type': 'new_message', 'id': 'm1', 'bookingId': _id1}), isFalse);
    });
  });

  group('écrans', () {
    setUp(() async {
      await lotdSetUp(role: 'owner');
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, (MethodCall c) async => null);
      HaloOnce0912.resetForTests();
      StepDedup0912.resetForTests();
    });
    tearDown(() async {
      StatusNav0912.opener = null;
      await Get.deleteAll(force: true);
      Get.reset();
    });

    testWidgets('carte Réservations (gardien, acceptée non payée) : « Prix accepté », qui doit payer, jamais « Candidature envoyée »',
        (t) async {
      lotdPhone(t);
      final b = BookingModel.fromJson(_paid(_id1, DateTime.now().add(const Duration(days: 2)),
          pay: 'pending', service: 'house_sitting'));
      await t.pumpWidget(lotdApp(Scaffold(
          body: SingleChildScrollView(
              child: BookingHubCard0812(booking: b, role: 'sitter', accent: const Color(0xFF2B6AFD), openDetail: (_) {})))));
      await lotdSettle(t);
      expect(t.takeException(), isNull);
      // 664 — une pastille (le prix est accepté, rien n'est payé) + qui agit.
      expect(find.text(_fr('resa664_st_price_ok')), findsOneWidget);
      expect(find.textContaining(_fr('resa664_wait_pay').split('{name}').first.trim()), findsOneWidget);
      expect(find.text(_fr('st0912_sent')), findsNothing);
      // Couleur de la grammaire (rose), pas le bleu du gardien.
      final chip = t.widget<Icon>(find.descendant(
          of: find.byKey(const ValueKey<String>('st0912_chip_accepted')), matching: find.byType(Icon)));
      expect(chip.color, const Color(0xFFA61B4C));
    });

    testWidgets('notification « Candidature acceptée » : pastille rose', (t) async {
      lotdPhone(t);
      final n = AppNotificationModel.fromJson(<String, dynamic>{
        'id': 'n1',
        'type': 'application_accepted',
        'title': 'Candidature acceptée',
        'body': 'Le propriétaire t\'a choisi.',
        'recipientRole': 'sitter',
        'data': <String, dynamic>{'bookingId': _id1},
        'createdAt': DateTime.now().toUtc().toIso8601String(),
      });
      await t.pumpWidget(lotdApp(Scaffold(body: NotificationCard(notification: n, onTap: () {}))));
      await lotdSettle(t);
      expect(t.takeException(), isNull);
      expect(find.byKey(const ValueKey<String>('st0912_notif_n1')), findsOneWidget);
    });

    testWidgets('Accueil propriétaire → « Réservation confirmée » + « Montrer mon code » → LA réservation, panneau du code',
        timeout: const Timeout(Duration(minutes: 2)), (t) async {
      final opened = <String>[];
      StatusNav0912.opener = (r) async => opened.add(r);
      final now = DateTime.now();
      await openBar(t, 'owner', <Map<String, dynamic>>[
        _paid(_id1, now.add(const Duration(hours: 1)), code: _code),
        _paid(_id2, now.add(const Duration(hours: 1, minutes: 20)), code: '9999'),
      ]);
      expect(t.takeException(), isNull);
      expect(find.text(_fr('st0912_paid_title_extra').replaceAll('{n}', '1')), findsOneWidget);
      final cta = find.byKey(const Key('st0912_home_cta'));
      expect(cta, findsOneWidget);
      expect(find.descendant(of: cta, matching: find.text(_fr('st0912_cta_see_code'))), findsOneWidget);
      expect(find.textContaining(_code), findsNothing, reason: 'le code ne s\'affiche jamais sur l\'accueil');
      await t.tap(cta);
      await lotdSettle(t);
      expect(opened, <String>['/bookings/$_id1?panel=code']);
    });

    testWidgets('Accueil propriétaire, rendez-vous dans 3 jours : « Voir le rendez-vous » + quand le code arrive',
        timeout: const Timeout(Duration(minutes: 2)), (t) async {
      final opened = <String>[];
      StatusNav0912.opener = (r) async => opened.add(r);
      await openBar(t, 'owner', <Map<String, dynamic>>[
        _paid(_id1, DateTime.now().add(const Duration(days: 3)), code: _code),
      ]);
      expect(find.text(_fr('st0912_paid_title')), findsOneWidget);
      expect(find.text(_fr('st0912_cta_see_booking')), findsOneWidget);
      // 661 — l'heure réelle du code (« Code disponible jeudi dès 12 h »),
      // plus « 2 h avant le rendez-vous ».
      expect(find.textContaining('Code disponible'), findsOneWidget);
      await t.tap(find.byKey(const Key('st0912_home_cta')));
      await lotdSettle(t);
      expect(opened, <String>['/bookings/$_id1?panel=code']);
    });

    testWidgets('paiement réussi : « Montant payé » + prix 5,00 / frais 1,00 / total payé 6,00, jamais « Montant à payer »',
        timeout: const Timeout(Duration(minutes: 2)), (t) async {
      lotdPhone(t, width: 375, height: 812);
      final b = BookingModel.fromJson(_paid(_id1, DateTime.now().add(const Duration(days: 2))));
      await t.pumpWidget(lotdApp(PaymentResultScreen(
        isSuccess: true,
        transactionId: 'int_test',
        amount: 6,
        currency: 'EUR',
        booking: b,
      )));
      await lotdSettle(t, frames: 8);
      expect(t.takeException(), isNull);
      expect(find.text(_fr('st0912_amount_paid')), findsWidgets);
      expect(find.text('payment_amount_label'.tr), findsNothing);
      final recap = find.byKey(const Key('st0912_paid_recap'));
      await t.scrollUntilVisible(recap, 200, scrollable: find.byType(Scrollable).first);
      expect(recap, findsOneWidget);
      expect(find.descendant(of: recap, matching: find.textContaining('5,00')), findsOneWidget);
      expect(find.descendant(of: recap, matching: find.textContaining('1,00')), findsOneWidget);
      expect(find.descendant(of: recap, matching: find.textContaining('6,00')), findsOneWidget);
      expect(find.descendant(of: recap, matching: find.text('m0812_total_paid'.tr)), findsOneWidget);
    });

    testWidgets('halo : une fois, jamais rejoué au rafraîchissement, absent si « Réduire les animations »',
        (t) async {
      Widget halo(String key, {bool reduce = false}) => lotdApp(Builder(
          builder: (ctx) => MediaQuery(
                data: MediaQuery.of(ctx).copyWith(disableAnimations: reduce),
                child: Scaffold(
                  body: Center(
                    child: HaloOnce0912(
                        haloKey: key,
                        color: kStatusPink0912,
                        child: const SizedBox(width: 120, height: 44)),
                  ),
                ),
              )));
      await t.pumpWidget(halo('b1:code'));
      await t.pump(const Duration(milliseconds: 300));
      expect(find.byType(AnimatedBuilder), findsWidgets);
      final first = t.widget<Container>(find.byKey(const ValueKey<String>('st0912_halo')));
      expect((first.decoration as BoxDecoration).boxShadow, isNotNull, reason: 'halo en cours');
      await t.pump(const Duration(seconds: 2));
      final after = t.widget<Container>(find.byKey(const ValueKey<String>('st0912_halo')));
      expect((after.decoration as BoxDecoration).boxShadow, isNull, reason: 'contour fixe ensuite');
      expect(after.foregroundDecoration, isNotNull);

      // « Rafraîchissement » : nouvel arbre, même étape → pas de halo.
      await t.pumpWidget(const SizedBox());
      await t.pumpWidget(halo('b1:code'));
      await t.pump(const Duration(milliseconds: 300));
      final replay = t.widget<Container>(find.byKey(const ValueKey<String>('st0912_halo')));
      expect((replay.decoration as BoxDecoration).boxShadow, isNull);

      // Étape nouvelle mais animations réduites → contour seul.
      await t.pumpWidget(const SizedBox());
      await t.pumpWidget(halo('b2:code', reduce: true));
      await t.pump(const Duration(milliseconds: 300));
      final reduced = t.widget<Container>(find.byKey(const ValueKey<String>('st0912_halo')));
      expect((reduced.decoration as BoxDecoration).boxShadow, isNull);
    });

    testWidgets('clavier du code : « Valider le code » visible au-dessus du clavier, clavier rangé à 4 chiffres et après succès',
        (t) async {
      lotdPhone(t);
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(
          const MethodChannel('flutter.baseflow.com/geolocator'),
          (MethodCall c) async => throw MissingPluginException(c.method));
      HandoverActionResult? sent;
      await t.pumpWidget(lotdApp(Builder(
          builder: (ctx) => MediaQuery(
                data: MediaQuery.of(ctx).copyWith(viewInsets: const EdgeInsets.only(bottom: 320)),
                child: Scaffold(
                  body: Align(
                    alignment: Alignment.bottomCenter,
                    child: HandoverActionSheet(
                      isPickup: true,
                      accent: const Color(0xFF078A3C),
                      onSubmit: (p) async => sent = p,
                    ),
                  ),
                ),
              ))));
      await lotdSettle(t);
      await t.tap(find.byType(TextField));
      await t.pump();
      await t.enterText(find.byType(TextField), '48');
      await t.pump();
      final btn = find.byKey(const ValueKey<String>('st0912_handover_submit'));
      expect(find.descendant(of: btn, matching: find.text(_fr('st0912_validate_code'))), findsOneWidget);
      final rect = t.getRect(btn);
      expect(rect.bottom, lessThanOrEqualTo(852 - 320 + 0.5), reason: 'au-dessus du clavier');
      expect(rect.top, greaterThanOrEqualTo(0));
      await t.enterText(find.byType(TextField), _code);
      await t.pump();
      expect(FocusManager.instance.primaryFocus?.context?.widget is EditableText, isFalse,
          reason: '4 chiffres : clavier rangé');
      await t.tap(btn);
      await lotdSettle(t);
      expect(t.takeException(), isNull);
      expect(sent?.code, _code);
      expect(FocusManager.instance.primaryFocus?.context?.widget is EditableText, isFalse);
    });
  });

  group('accueil promeneur', () {
    setUp(() async {
      await lotdSetUp(role: 'walker');
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, (MethodCall c) async => null);
      HaloOnce0912.resetForTests();
    });
    tearDown(() async {
      StatusNav0912.opener = null;
      await Get.deleteAll(force: true);
      Get.reset();
    });

    testWidgets('Accueil promeneur : « Réservation confirmée » + « Saisir le code » dans la fenêtre de remise',
        timeout: const Timeout(Duration(minutes: 2)), (t) async {
      final opened = <String>[];
      StatusNav0912.opener = (r) async => opened.add(r);
      await openBar(t, 'walker', <Map<String, dynamic>>[
        _paid(_id2, DateTime.now().add(const Duration(minutes: 50))),
      ]);
      expect(t.takeException(), isNull);
      expect(find.text(_fr('st0912_paid_title')), findsOneWidget);
      expect(find.text(_fr('st0912_cta_enter_code')), findsOneWidget);
      await t.tap(find.byKey(const Key('st0912_home_cta')));
      await lotdSettle(t);
      expect(opened, <String>['/bookings/$_id2?panel=code']);
    });

  });
}
