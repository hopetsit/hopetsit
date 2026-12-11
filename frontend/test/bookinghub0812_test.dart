// 08/12 (PAM, lot A) — « Réservations » point de suivi unique.
//
// 1. Logique pure (`booking_hub0812.dart`) : chaque dossier est rangé dans
//    UNE des 4 sections À faire / En attente / À venir / Historique, pour le
//    propriétaire ET pour le prestataire ; « En cours » est épinglé ; les
//    échéances les plus proches passent devant ; un même dossier n'apparaît
//    qu'une fois ; le badge = nombre de dossiers « À faire ».
// 2. Écrans réels (harnais lotd, sans réseau) : la page du propriétaire ouvre
//    l'onglet utile, la fiche montre la progression, « Message » et la règle
//    des 72 h AVANT l'annulation.
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/views/booking/booking_agreement_screen.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart';
import 'package:hopetsit/views/pet_owner/booking/owner_bookings_screen.dart';
import 'package:hopetsit/views/pet_walker/booking/walker_bookings_screen.dart';

import 'lotd_harness.dart';

/// Dossier au format du serveur (`GET /bookings/my`).
Map<String, dynamic> _json(
  String id, {
  String status = 'agreed',
  String pay = 'pending',
  String conf = 'none',
  String day = '2026-12-20',
  String slot = '20:00',
  int? duration = 60,
  Map<String, dynamic>? handover,
  String? code,
  String? cancelledAt,
  bool? canSelfCancel,
}) =>
    <String, dynamic>{
      'id': id,
      'status': status,
      'paymentStatus': pay,
      'confirmationStatus': conf,
      'date': '${day}T00:00:00.000Z',
      'serviceDay': day,
      'endDay': day,
      'dayOnly': true,
      'timeSlot': slot,
      'serviceType': 'dog_walking',
      'duration': duration,
      'handoverCode': code,
      'cancelledAt': cancelledAt,
      'canSelfCancel': canSelfCancel,
      'handover': handover,
      'pets': <Map<String, dynamic>>[
        <String, dynamic>{'id': 'p1', 'petName': 'Rex', 'category': 'dog'},
      ],
      'owner': <String, dynamic>{'id': 'o-1', 'name': 'Camille Durand'},
      'walker': <String, dynamic>{'id': 'w-1', 'name': 'Lucas Martin'},
      'pricing': <String, dynamic>{
        'basePrice': 18,
        'totalPrice': 21.6,
        'platformFee': 3.6,
        'netPayout': 18,
        'currency': 'EUR',
      },
      'totalAmount': 21.6,
      'createdAt': '2026-12-05T10:00:00Z',
      'updatedAt': '2026-12-05T10:00:00Z',
    };

BookingModel _b(String id,
        {String status = 'agreed',
        String pay = 'pending',
        String conf = 'none',
        String day = '2026-12-20',
        String slot = '20:00',
        int? duration = 60,
        Map<String, dynamic>? handover,
        String? code,
        String? cancelledAt}) =>
    BookingModel.fromJson(_json(id,
        status: status,
        pay: pay,
        conf: conf,
        day: day,
        slot: slot,
        duration: duration,
        handover: handover,
        code: code,
        cancelledAt: cancelledAt));

const String _at = '2026-12-20T19:00:00.000Z';

/// Le 20/12/2026 à 17 h (heure locale) : la remise de 20 h n'est pas ouverte.
final DateTime _early = DateTime(2026, 12, 20, 17, 0);

/// Le 20/12/2026 à 18 h 30 : la remise de 20 h est ouverte (2 h avant).
final DateTime _open = DateTime(2026, 12, 20, 18, 30);

Hub0812State _o(BookingModel b, [DateTime? now]) =>
    classifyHub0812(b, isOwner: true, now: now ?? _early);
Hub0812State _p(BookingModel b, [DateTime? now]) =>
    classifyHub0812(b, isOwner: false, now: now ?? _early);

void main() {
  group('Rangement des dossiers (logique pure)', () {
    test('créneau de 20 h : le début prévu reste 20 h (« 8:00 PM » aussi)', () {
      expect(_b('a', slot: '20:00').plannedStart!.hour, 20);
      expect(_b('b', slot: '8:00 PM').plannedStart!.hour, 20);
      expect(_b('c', slot: '20h00').plannedStart!.hour, 20);
    });

    test('demande envoyée : propriétaire « En attente », prestataire « À faire »', () {
      final b = _b('r1', status: 'pending');
      expect(_o(b).section, Hub0812Section.waiting);
      expect(_o(b).needsAction, isFalse);
      expect(_p(b).section, Hub0812Section.todo);
      expect(_p(b).situation, Hub0812Situation.requestPending);
      expect(_p(b).needsAction, isTrue);
      expect(_o(b).stage, Hub0812Stage.request);
    });

    test('acceptée non payée : à payer chez le propriétaire, en attente chez le prestataire', () {
      final b = _b('r2', status: 'agreed', pay: 'pending');
      expect(_o(b).section, Hub0812Section.todo);
      expect(_o(b).situation, Hub0812Situation.toPay);
      expect(_p(b).section, Hub0812Section.waiting);
      expect(_o(b).stage, Hub0812Stage.booking);
    });

    test('paiement refusé : le propriétaire doit réessayer', () {
      final b = _b('r3', status: 'agreed', pay: 'failed');
      expect(_o(b).situation, Hub0812Situation.paymentFailed);
      expect(_o(b).section, Hub0812Section.todo);
      expect(_p(b).section, Hub0812Section.waiting);
    });

    test('payée, avant la fenêtre de remise : « À venir » des deux côtés', () {
      final b = _b('r4', status: 'paid', pay: 'paid', code: '4821');
      expect(_o(b).section, Hub0812Section.upcoming);
      expect(_o(b).situation, Hub0812Situation.confirmed);
      expect(_p(b).section, Hub0812Section.upcoming);
    });

    test('payée, fenêtre ouverte (2 h avant) : montrer / saisir le code = « À faire »', () {
      final withCode = _b('r5', status: 'paid', pay: 'paid', code: '4821');
      expect(_o(withCode, _open).section, Hub0812Section.todo);
      expect(_o(withCode, _open).situation, Hub0812Situation.handoverDue);
      expect(_p(withCode, _open).section, Hub0812Section.todo);
      // Sans code reçu du serveur, le propriétaire n'a rien à montrer.
      final noCode = _b('r5b', status: 'paid', pay: 'paid');
      expect(_o(noCode, _open).section, Hub0812Section.upcoming);
    });

    test('récupéré : « En cours » épinglé ; le propriétaire confirme la récupération', () {
      final picked = _b('r6',
          status: 'paid',
          pay: 'paid',
          conf: 'in_progress',
          handover: <String, dynamic>{'pickupProviderAt': _at});
      final o = _o(picked, _open);
      expect(o.pinned, isTrue);
      expect(o.situation, Hub0812Situation.pickupToConfirm);
      expect(o.section, Hub0812Section.todo);
      final confirmed = _b('r6b',
          status: 'paid',
          pay: 'paid',
          conf: 'in_progress',
          handover: <String, dynamic>{
            'pickupProviderAt': _at,
            'pickupOwnerConfirmedAt': _at,
          });
      expect(_o(confirmed, _open).situation, Hub0812Situation.inProgress);
      expect(_o(confirmed, _open).pinned, isTrue);
      expect(_o(confirmed, _open).needsAction, isFalse);
      // Prestataire : le retour devient son action 30 min avant la fin (21 h).
      expect(_p(confirmed, DateTime(2026, 12, 20, 20, 15)).needsAction, isFalse);
      expect(_p(confirmed, DateTime(2026, 12, 20, 20, 40)).needsAction, isTrue);
      expect(_p(confirmed, DateTime(2026, 12, 20, 20, 40)).pinned, isTrue);
    });

    test('retour signalé : le propriétaire confirme, le prestataire attend', () {
      final b = _b('r7',
          status: 'paid',
          pay: 'paid',
          conf: 'awaiting_confirmation',
          handover: <String, dynamic>{
            'pickupProviderAt': _at,
            'pickupOwnerConfirmedAt': _at,
            'returnProviderAt': _at,
          });
      expect(_o(b).situation, Hub0812Situation.returnToConfirm);
      expect(_o(b).section, Hub0812Section.todo);
      expect(_o(b).pinned, isTrue);
      expect(_p(b).section, Hub0812Section.waiting);
      expect(_p(b).needsAction, isFalse);
    });

    test('terminée, litige, annulée, remboursée, refusée, expirée', () {
      final done = _b('h1', status: 'paid', pay: 'paid', conf: 'confirmed');
      expect(_o(done).section, Hub0812Section.history);
      expect(_o(done).situation, Hub0812Situation.done);
      expect(_o(done).stage, Hub0812Stage.done);
      final dispute = _b('h2', status: 'paid', pay: 'paid', conf: 'disputed');
      expect(_o(dispute).section, Hub0812Section.waiting);
      final cancelled = _b('h3', status: 'cancelled', pay: 'refund');
      expect(_o(cancelled).situation, Hub0812Situation.refundPending);
      expect(_o(cancelled).section, Hub0812Section.history);
      final refunded = _b('h4', status: 'cancelled', pay: 'refunded');
      expect(_o(refunded).situation, Hub0812Situation.refunded);
      final rejected = _b('h5', status: 'rejected');
      expect(_o(rejected).situation, Hub0812Situation.rejected);
      expect(_p(rejected).section, Hub0812Section.history);
      // Jamais payée, et le jour est passé : rangée, plus à payer.
      final expired = _b('h6', status: 'agreed', day: '2026-12-10');
      expect(_o(expired).situation, Hub0812Situation.expired);
      expect(_o(expired).needsAction, isFalse);
    });

    test('regroupement : un dossier une seule fois, épinglé à part, tri par échéance', () {
      final list = <BookingModel>[
        _b('late', status: 'agreed', day: '2026-12-28'),
        _b('soon', status: 'agreed', day: '2026-12-21'),
        _b('soon', status: 'agreed', day: '2026-12-21'), // doublon
        _b('wait', status: 'pending'),
        _b('live',
            status: 'paid',
            pay: 'paid',
            conf: 'in_progress',
            handover: <String, dynamic>{'pickupProviderAt': _at}),
        _b('old1', status: 'cancelled', day: '2026-12-15'),
        _b('old2', status: 'cancelled', day: '2026-12-18'),
      ];
      final g = groupHub0812(list, isOwner: true, now: _early);
      final ids = <String>[
        ...g.pinned.map((b) => b.id),
        for (final s in Hub0812Section.values) ...g.sections[s]!.map((b) => b.id),
      ];
      expect(ids.length, 6, reason: 'chaque dossier une fois : $ids');
      expect(ids.toSet().length, 6);
      expect(g.pinned.map((b) => b.id), <String>['live']);
      expect(g.sections[Hub0812Section.todo]!.map((b) => b.id),
          <String>['soon', 'late']);
      expect(g.sections[Hub0812Section.waiting]!.map((b) => b.id), <String>['wait']);
      // Historique : le plus récent d'abord.
      expect(g.sections[Hub0812Section.history]!.map((b) => b.id),
          <String>['old2', 'old1']);
      // Badge : 2 à payer + 1 récupération à confirmer.
      expect(g.todoCount, 3);
      expect(hubTodoCount0812(list, isOwner: true, now: _early), 3);
      expect(hubDefaultSection0812(g), Hub0812Section.todo);
      // Côté prestataire, les mêmes dossiers : seule la demande est à traiter
      // (la promenade en cours ne finit qu'à 21 h).
      expect(hubTodoCount0812(list, isOwner: false, now: _early), 1);
    });

    test('onglet par défaut : la première section non vide', () {
      final g = groupHub0812(<BookingModel>[_b('x', status: 'pending')],
          isOwner: true, now: _early);
      expect(hubDefaultSection0812(g), Hub0812Section.waiting);
      final empty = groupHub0812(const <BookingModel>[], isOwner: true, now: _early);
      expect(hubDefaultSection0812(empty), Hub0812Section.todo);
    });

    test('onglet par défaut : « À faire » dès qu\'une carte épinglée attend une action (ZOE 658)', () {
      // Promenade en cours, récupération déclarée : épinglée ET à confirmer.
      const g = Hub0812Groups(<BookingModel>[], <Hub0812Section, List<BookingModel>>{}, 1);
      expect(hubDefaultSection0812(g), Hub0812Section.todo);
    });
  });

  group('Écrans réels — propriétaire (harnais, sans réseau)', () {
    setUpAll(() => initializeDateFormatting('fr_FR'));
    setUp(() => lotdSetUp(role: 'owner'));

    testWidgets('propriétaire : onglets, carte « À payer », une seule action', (tester) async {
      final day = DateTime.now().add(const Duration(days: 12));
      final d = '${day.year}-${day.month.toString().padLeft(2, '0')}-'
          '${day.day.toString().padLeft(2, '0')}';
      lotdResponder = (req) => req.url.path.endsWith('/bookings/my')
          ? <String, dynamic>{
              'bookings': <Map<String, dynamic>>[
                _json('pay1', status: 'agreed', day: d),
                _json('wait1', status: 'pending', day: d),
              ],
            }
          : <String, dynamic>{};
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(const OwnerBookingsScreen()));
      await lotdSettle(tester, frames: 8);
      expect(tester.takeException(), isNull);
      // 4 onglets fixes.
      for (final t in <String>['À faire', 'En attente', 'À venir', 'Historique']) {
        expect(find.text(t), findsWidgets, reason: t);
      }
      // Ouverture sur « À faire » : la carte à payer, avec son action unique.
      expect(find.byKey(const ValueKey<String>('bh0812_card_pay1')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('bh0812_card_wait1')), findsNothing);
      expect(find.byKey(const ValueKey<String>('bh0812_action_pay1')), findsOneWidget);
      expect(find.textContaining('Payer 21,60'), findsOneWidget);
      expect(find.text('Lucas Martin'), findsOneWidget);
      expect(find.text('1 chose à faire'), findsOneWidget);
      // Onglet « En attente » : la demande, sans action de paiement.
      await tester.tap(find.byKey(const ValueKey<String>('booking_tab_waiting')));
      await lotdSettle(tester, frames: 4);
      expect(find.byKey(const ValueKey<String>('bh0812_card_wait1')), findsOneWidget);
      expect(find.textContaining('En attente de la réponse de Lucas'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  });

  group('Écrans réels — promeneur (harnais, sans réseau)', () {
    setUpAll(() => initializeDateFormatting('fr_FR'));
    setUp(() => lotdSetUp(role: 'walker'));

    testWidgets('promeneur : demande reçue = « À faire » + « Répondre »', (tester) async {
      final day = DateTime.now().add(const Duration(days: 12));
      final d = '${day.year}-${day.month.toString().padLeft(2, '0')}-'
          '${day.day.toString().padLeft(2, '0')}';
      final j = _json('req1', status: 'pending', day: d)
        ..remove('owner')
        ..remove('walker')
        ..['otherParty'] = <String, dynamic>{'id': 'o-1', 'name': 'Camille Durand'};
      lotdResponder = (req) => req.url.path.endsWith('/bookings/my')
          ? <String, dynamic>{'bookings': <Map<String, dynamic>>[j]}
          : <String, dynamic>{};
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(const WalkerBookingsScreen()));
      await lotdSettle(tester, frames: 8);
      expect(tester.takeException(), isNull);
      expect(find.byKey(const ValueKey<String>('bh0812_card_req1')), findsOneWidget);
      expect(find.text('Répondre'), findsOneWidget);
      expect(find.textContaining('Camille t’envoie une demande'), findsOneWidget);
      // 09/12 (lot F) : « Mon wallet » libellé en haut ; en bas « Mon wallet »
      // + « Mes factures » (boutons fixes), puis le lien candidatures.
      expect(find.byKey(const ValueKey<String>('m0912_header_wallet')), findsOneWidget);
      await tester.scrollUntilVisible(
          find.byKey(const ValueKey<String>('bh0812_link_applications')), 200);
      expect(find.byKey(const ValueKey<String>('m0912_footer_wallet')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('m0912_footer_invoices')), findsOneWidget);
    });
  });

  group('Fiche réelle — propriétaire (harnais, sans réseau)', () {
    setUpAll(() => initializeDateFormatting('fr_FR'));
    setUp(() => lotdSetUp(role: 'owner'));

    testWidgets('fiche payée (propriétaire) : progression, Message, règle des 72 h', (tester) async {
      final day = DateTime.now().add(const Duration(days: 10));
      final d = '${day.year}-${day.month.toString().padLeft(2, '0')}-'
          '${day.day.toString().padLeft(2, '0')}';
      final Map<String, dynamic> raw = jsonDecode(jsonEncode(_json('paid1',
          status: 'paid', pay: 'paid', day: d, code: '4821', canSelfCancel: true)))
          as Map<String, dynamic>;
      final b = BookingModel.fromJson(raw);
      // La fiche relit `GET /bookings/:id` : le serveur renvoie le dossier.
      lotdResponder = (req) => req.url.path.endsWith('/bookings/paid1')
          ? <String, dynamic>{'booking': raw}
          : <String, dynamic>{};
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(BookingAgreementScreen(booking: b, viewerRole: 'owner')));
      await lotdSettle(tester, frames: 8);
      expect(tester.takeException(), isNull);
      expect(find.byKey(const ValueKey<String>('bh0812_fiche_progress')), findsOneWidget);
      for (final t in <String>['Demande', 'Réservation', 'Promenade', 'Terminée']) {
        expect(find.text(t), findsWidgets, reason: t);
      }
      expect(find.text('Réservation confirmée'), findsWidgets);
      expect(find.byKey(const ValueKey<String>('bh0812_message')), findsOneWidget);
      // 661 (Daniel 11/12) — 10 jours avant, le code n'est pas encore utile :
      // la fiche dit QUAND il sera disponible au lieu de l'afficher.
      expect(find.byKey(const ValueKey<String>('bh0812_code_tile')), findsNothing);
      expect(find.textContaining('Code disponible'), findsOneWidget);
      await tester.scrollUntilVisible(
          find.byKey(const ValueKey<String>('bh0812_cancel')), 200);
      expect(find.byKey(const ValueKey<String>('bh0812_cancel_rule')), findsOneWidget);
      expect(find.textContaining('jusqu’à 72 h avant le début'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  });

  group('Fiche réelle — promeneur (harnais, sans réseau, ZOE 658)', () {
    setUpAll(() => initializeDateFormatting('fr_FR'));
    setUp(() => lotdSetUp(role: 'walker'));

    Future<void> openFiche(WidgetTester tester, Map<String, dynamic> raw) async {
      final b = BookingModel.fromJson(raw);
      lotdResponder = (req) => req.url.path.endsWith('/bookings/${raw['id']}')
          ? <String, dynamic>{'booking': raw}
          : <String, dynamic>{};
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(BookingAgreementScreen(booking: b, viewerRole: 'walker')));
      await lotdSettle(tester, frames: 8);
      expect(tester.takeException(), isNull);
    }

    testWidgets('payée, 10 jours avant : pas de bouton grisé, « Code disponible … » (le serveur refuserait)', (tester) async {
      final day = DateTime.now().add(const Duration(days: 10));
      final d = '${day.year}-${day.month.toString().padLeft(2, '0')}-'
          '${day.day.toString().padLeft(2, '0')}';
      final Map<String, dynamic> raw = jsonDecode(jsonEncode(_json('early1',
          status: 'paid', pay: 'paid', day: d, canSelfCancel: true)))
          as Map<String, dynamic>;
      await openFiche(tester, raw);
      // 661 (Daniel 11/12) — une seule action par étape : avant la fenêtre de
      // remise, AUCUN bouton (ni grisé dans le suivi, ni en bas) ; la fiche
      // dit quand le code s'ouvrira.
      expect(find.widgetWithText(ElevatedButton, 'Animal récupéré'), findsNothing);
      expect(find.byKey(const ValueKey<String>('bh0812_fiche_primary')), findsNothing);
      expect(find.textContaining('Code disponible'), findsOneWidget);
      // Avant le début, l'annulation reste proposée.
      await tester.scrollUntilVisible(
          find.byKey(const ValueKey<String>('bh0812_cancel')), 200);
      expect(tester.takeException(), isNull);
    });

    testWidgets('promenade en cours : plus de bouton « Annuler (72h) »', (tester) async {
      final now = DateTime.now();
      final d = '${now.year}-${now.month.toString().padLeft(2, '0')}-'
          '${now.day.toString().padLeft(2, '0')}';
      final at = now.subtract(const Duration(minutes: 10)).toUtc().toIso8601String();
      final Map<String, dynamic> raw = jsonDecode(jsonEncode(_json('live1',
          status: 'paid',
          pay: 'paid',
          conf: 'in_progress',
          day: d,
          slot: '${now.hour.toString().padLeft(2, '0')}:00',
          canSelfCancel: false,
          handover: <String, dynamic>{
            'pickupProviderAt': at,
            'pickupOwnerConfirmedAt': at,
          }))) as Map<String, dynamic>;
      await openFiche(tester, raw);
      await tester.scrollUntilVisible(
          find.byKey(const ValueKey<String>('bh0812_fiche_money')), 200);
      expect(find.byKey(const ValueKey<String>('bh0812_cancel')), findsNothing);
      expect(find.byKey(const ValueKey<String>('bh0812_cancel_rule')), findsNothing);
      expect(tester.takeException(), isNull);
    });
  });
}
