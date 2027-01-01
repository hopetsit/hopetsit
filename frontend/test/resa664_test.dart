// 664 (Daniel, 13/12/2026 — cahier §4 et §5) — « Réservations » en trois vues.
//
// Prouvé ici :
//   1. rangement : payée = Rendez-vous, pas payée = Demandes, finie =
//      Historique, pour les deux côtés ; dossiers anciens (champs absents) ;
//   2. LA garde du cahier : payée, confirmée, « jour seul », lundi 14 décembre
//      2026 — la veille « Confirmée », « Toute la journée », « Code disponible
//      demain », rien à faire ; le jour J l'instruction de chacun ; le code
//      n'existe pas avant 0 h au lieu de la garde ;
//   3. « aujourd'hui / demain » au fuseau du LIEU : les mêmes attentes passent
//      quel que soit le fuseau du téléphone — à lancer aussi avec
//        TZ=America/New_York, TZ=Asia/Tokyo, TZ=America/Chicago ;
//   4. « Action requise » et les chiffres des onglets = gestes attendus, jamais
//      un rendez-vous futur confirmé ;
//   5. écrans réels des 3 rôles : vue par défaut, accès, position gardée,
//      pas de squelette qui clignote, dernier bouton au-dessus du menu ;
//   6. 9 langues, petit écran, texte agrandi ; captures :
//        RESA664_SHOT=~/hopetsit-social/preuves/pam_664 \
//          flutter test test/resa664_test.dart
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/localization/v565/resa664_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/slot663.dart' show slotPlain663;
import 'package:hopetsit/utils/suivi661.dart';
import 'package:hopetsit/utils/ux651.dart' show MyApplication651;
import 'package:hopetsit/views/booking/booking_agreement_screen.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart';
import 'package:hopetsit/views/booking/widgets/booking667_kit.dart' show ResaLoading667;
import 'package:hopetsit/views/booking/widgets/hub_labels664.dart';
import 'package:hopetsit/views/booking/widgets/hub_requests664.dart';
import 'package:hopetsit/views/booking/widgets/rdv661.dart';
import 'package:hopetsit/views/pet_owner/booking/owner_bookings_screen.dart';
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart';
import 'package:hopetsit/views/pet_sitter/booking/sitter_bookings_screen.dart';
import 'package:hopetsit/views/pet_walker/booking/walker_bookings_screen.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';
import 'package:hopetsit/widgets/paw_tab_bar.dart';
import 'package:hopetsit/widgets/status0912.dart';

import 'lotd_harness.dart';
import 'raffine661_harness.dart';
import 'plain_dates677.dart';

const List<String> _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];

String _p(int n) => n.toString().padLeft(2, '0');
String _day(DateTime d) => '${d.year}-${_p(d.month)}-${_p(d.day)}';

/// Décalage de Paris en décembre (aucun fuseau nommé en Dart sans paquet).
const Duration _paris = Duration(hours: 1);
const Duration _dallas = Duration(hours: -6);

/// Réservation telle que `GET /bookings/my` l'envoie. [opensAt] = 0 h AU LIEU
/// pour un jour seul, début − 2 h sinon (règles du serveur, rdvDay661.js).
Map<String, dynamic> _raw(
  String id, {
  String status = 'paid',
  String pay = 'paid',
  String conf = 'awaiting_start',
  required String day,
  String? endDay,
  bool dayOnly = true,
  String slot = 'All Day',
  String? instant,
  String? opensAt,
  String service = 'pet_sitting',
  int? duration,
  String? code = '5228',
  Map<String, dynamic>? handover,
  String role = 'owner',
  double total = 24,
  double net = 20,
  String pet = 'Rex',
  String owner = 'Camille Durand',
  String? provider,
  String? updatedAt,
}) {
  final bool walk = service.contains('walk');
  final String who = provider ?? (walk ? 'Paul Martin' : 'Léa Bernard');
  return <String, dynamic>{
    'id': id,
    'status': status,
    'paymentStatus': pay,
    'confirmationStatus': conf,
    'date': instant ?? '${day}T00:00:00.000Z',
    'startDate': instant ?? '${day}T00:00:00.000Z',
    'endDate': '${endDay ?? day}T00:00:00.000Z',
    'serviceDay': day,
    'endDay': endDay ?? day,
    'dayOnly': dayOnly,
    'dayOnly661': dayOnly,
    'handoverOpensAt661': opensAt,
    'timeSlot': slot,
    'serviceType': service,
    'duration': duration ?? (walk ? 60 : null),
    'handoverCode': role == 'owner' ? code : null,
    'handover': handover ?? <String, dynamic>{},
    'pets': <Map<String, dynamic>>[
      <String, dynamic>{'id': 'p1', 'petName': pet, 'category': 'dog', 'breed': ''},
    ],
    'otherParty': <String, dynamic>{
      'id': role == 'owner' ? 's-1' : 'o-1',
      'name': role == 'owner' ? who : owner,
      if (role == 'owner') 'providerType': walk ? 'walker' : 'sitter',
    },
    'pricing': <String, dynamic>{
      'basePrice': net,
      'totalPrice': total,
      'platformFee': total - net,
      'netPayout': net,
      'currency': 'EUR',
    },
    'createdAt': '2026-12-01T10:00:00Z',
    'updatedAt': updatedAt ?? '2026-12-01T10:00:00Z',
  };
}

/// La garde du cahier : lundi 14 décembre 2026, Paris, sans heure.
Map<String, dynamic> _garde14(String role) => _raw('g14',
    day: '2026-12-14', opensAt: '2026-12-13T23:00:00.000Z', role: role);

BookingModel _b(Map<String, dynamic> j) => BookingModel.fromJson(j);

Hub0812State _s(BookingModel b, {required bool owner, required DateTime at}) =>
    classifyHub0812(b, isOwner: owner, now: at);

/// Instant d'une heure « au mur » à Paris en décembre.
DateTime _atParis(int d, int h, [int m = 0, int s = 0]) =>
    DateTime.utc(2026, 12, d, h, m, s).subtract(_paris);

void main() {
  setUpAll(() async {
    Get.testMode = true;
    for (final l in _langs) {
      await initializeDateFormatting(l);
    }
    await raffine661LoadFonts();
  });

  void fr() {
    Get.addTranslations(<String, Map<String, String>>{'fr_FR': v565For('fr'), 'fr': v565For('fr')});
    Get.locale = const Locale('fr', 'FR');
  }

  group('1. rangement dans les trois vues (pur)', () {
    final at = _atParis(13, 18);
    Hub664View v(Map<String, dynamic> j, {required bool owner}) =>
        hubViewOf664(_s(_b(j), owner: owner, at: at));

    test('payée = Rendez-vous ; pas payée = Demandes ; finie = Historique (les 2 côtés)', () {
      Map<String, dynamic> j(String st, String pay, {String conf = 'none', Map<String, dynamic>? h}) =>
          _raw('x', status: st, pay: pay, conf: conf, day: '2026-12-20', handover: h);
      const up = <String, dynamic>{'pickupProviderAt': '2026-12-13T08:00:00Z'};
      for (final owner in <bool>[true, false]) {
        // Offre acceptée, rien de payé : une DEMANDE.
        for (final st in <String>['agreed', 'accepted', 'confirmed']) {
          expect(v(j(st, 'pending'), owner: owner), Hub664View.requests, reason: st);
        }
        expect(v(j('pending', 'pending'), owner: owner), Hub664View.requests);
        expect(v(j('agreed', 'failed'), owner: owner), Hub664View.requests);
        expect(v(j('payment_failed', 'failed'), owner: owner), Hub664View.requests);
        expect(v(j('paid', 'paid'), owner: owner), Hub664View.meetings);
        expect(v(j('paid', 'paid', conf: 'in_progress', h: up), owner: owner), Hub664View.meetings);
        expect(v(j('paid', 'paid', conf: 'awaiting_confirmation', h: up), owner: owner), Hub664View.meetings);
        expect(v(j('paid', 'paid', conf: 'disputed'), owner: owner), Hub664View.meetings);
        expect(v(j('paid', 'paid', conf: 'confirmed'), owner: owner), Hub664View.history);
        for (final st in <String>['cancelled', 'rejected', 'refunded', 'completed', 'expired', 'declined']) {
          expect(v(j(st, 'pending'), owner: owner), Hub664View.history, reason: st);
        }
      }
    });

    test('Rendez-vous : en cours en haut, puis le plus proche d’abord ; chaque dossier une fois', () {
      final list = <BookingModel>[
        _b(_raw('late', day: '2026-12-28')),
        _b(_raw('soon', day: '2026-12-15')),
        _b(_raw('soon', day: '2026-12-15')),
        _b(_raw('live', day: '2026-12-12', endDay: '2026-12-16', conf: 'in_progress',
            handover: <String, dynamic>{
              'pickupProviderAt': '2026-12-12T08:00:00Z',
              'pickupOwnerConfirmedAt': '2026-12-12T08:05:00Z',
            })),
        _b(_raw('pay', status: 'agreed', pay: 'pending', day: '2026-12-18')),
        _b(_raw('wait', status: 'pending', pay: 'pending', day: '2026-12-17')),
        _b(_raw('old1', status: 'cancelled', day: '2026-11-02')),
        _b(_raw('old2', conf: 'confirmed', day: '2026-12-02')),
      ];
      final g = groupHub664(list, isOwner: true, now: at);
      expect(g.ongoing.map((b) => b.id), <String>['live']);
      expect(g.upcoming.map((b) => b.id), <String>['soon', 'late']);
      expect(g.requestsTodo.map((b) => b.id), <String>['pay']);
      expect(g.requestsWaiting.map((b) => b.id), <String>['wait']);
      expect(g.history.map((b) => b.id), <String>['old2', 'old1']);
      expect(g.todo.map((b) => b.id), <String>['pay'], reason: 'ni un rendez-vous futur, ni une attente');
    });

    test('dossiers anciens (champs absents) : rangés, sans plantage', () {
      final now = DateTime.utc(2026, 12, 13, 17);
      Hub0812State o(Map<String, dynamic> j) => classifyHub0812(_b(j), isOwner: true, now: now);
      Hub0812State p(Map<String, dynamic> j) => classifyHub0812(_b(j), isOwner: false, now: now);
      // « Terminée » sans état de paiement : terminée (avant : « date passée sans paiement »).
      final done = <String, dynamic>{'id': 'a', 'status': 'completed', 'date': '2026-05-02', 'timeSlot': '10:00'};
      expect(o(done).situation, Hub0812Situation.done);
      expect(hubViewOf664(p(done)), Hub664View.history);
      // Payée en mai, remise jamais enregistrée : plus « saisis le code » en décembre.
      final stale = <String, dynamic>{'id': 'b', 'status': 'paid', 'date': '2026-05-02', 'timeSlot': '10:00'};
      for (final s in <Hub0812State>[o(stale), p(stale)]) {
        expect(hubViewOf664(s), Hub664View.history);
        expect(s.needsAction, isFalse);
        expect(hubCardStatus664(s, isOwner: true).kind, StatusKind0912.refused);
      }
      // Payée, finie hier : encore un rendez-vous (le serveur clôt 48 h après).
      final late = _raw('c', day: '2026-12-12', conf: 'none', role: 'sitter');
      expect(hubViewOf664(p(late)), Hub664View.meetings);
      expect(p(late).situation, Hub0812Situation.handoverDue);
      // Jamais payée : date passée, date au format d'avant, ou pas de date du tout.
      for (final j in <Map<String, dynamic>>[
        <String, dynamic>{'id': 'd', 'status': 'agreed', 'date': '2026-05-02'},
        <String, dynamic>{'id': 'e', 'status': 'pending', 'date': '02/05/2026'},
        <String, dynamic>{'id': 'f', 'status': 'pending', 'date': '', 'createdAt': '2026-06-01T10:00:00Z'},
      ]) {
        expect(o(j).situation, Hub0812Situation.expired, reason: '${j['id']}');
      }
      // Sans date mais récente, ou sans rien du tout : visible dans Demandes.
      expect(hubViewOf664(o(<String, dynamic>{'id': 'g', 'status': 'pending', 'createdAt': '2026-12-10T10:00:00Z'})),
          Hub664View.requests);
      expect(hubViewOf664(o(<String, dynamic>{'id': 'h'})), Hub664View.requests);
      // Un « paidAt » suffit à dire qu'elle est payée.
      expect(
          hubViewOf664(o(<String, dynamic>{
            'id': 'i', 'status': 'accepted', 'paidAt': '2026-12-10T10:00:00Z', 'date': '2026-12-20',
          })),
          Hub664View.meetings);
    });
  });

  group('2. la garde payée « jour seul » du lundi 14 décembre 2026 (Paris)', () {
    setUp(fr);

    test('la veille : Confirmée, Toute la journée, Code disponible demain, rien à faire', () {
      for (final role in <String>['owner', 'sitter']) {
        final bool owner = role == 'owner';
        final b = _b(_garde14(role));
        for (final at in <DateTime>[_atParis(13, 0, 5), _atParis(13, 18), _atParis(13, 23, 59, 59)]) {
          final s = _s(b, owner: owner, at: at);
          expect(hubViewOf664(s), Hub664View.meetings, reason: '$role $at');
          expect(s.situation, Hub0812Situation.confirmed, reason: '$role $at');
          expect(s.needsAction, isFalse);
          expect(hubActionLabel664(b, s, isOwner: owner), isEmpty);
          expect(hubCardStatus664(s, isOwner: owner).label, 'Confirmée');
          final w = hubWhenLines664(b, now: at);
          expect(w.day, 'Demain, lundi 14 décembre');
          expect(w.time, 'Toute la journée');
          expect(hubWhenLabel0812(b, now: at), 'Demain · toute la journée');
          expect(rdvCodeOpensText661(b, now: at), 'Code disponible demain');
          expect(codePanelFor0912(b, isOwner: owner, now: at), CodePanel0912.none,
              reason: 'le code n’est pas accessible la veille');
        }
        expect(hubMoneyLine664(b, _s(b, owner: owner, at: _atParis(13, 18)), isOwner: owner),
            owner ? startsWith('Paiement confirmé · total 24,00') : startsWith('Paiement confirmé · gain net 20,00'));
      }
    });

    test('le jour J dès 0 h au lieu : l’instruction de chacun, comptée une fois', () {
      for (final at in <DateTime>[_atParis(14, 0), _atParis(14, 9), _atParis(14, 21)]) {
        final o = _b(_garde14('owner'));
        final so = _s(o, owner: true, at: at);
        expect(so.situation, Hub0812Situation.handoverDue, reason: '$at');
        expect(hubActionLabel664(o, so, isOwner: true), 'Montrer mon code');
        expect(hubCardPhrase664(o, so, isOwner: true), 'Montre ton code à Léa en confiant Rex');
        expect(codePanelFor0912(o, isOwner: true, now: at), CodePanel0912.showCode);

        final p = _b(_garde14('sitter'));
        final sp = _s(p, owner: false, at: at);
        expect(sp.situation, Hub0812Situation.handoverDue);
        expect(hubActionLabel664(p, sp, isOwner: false), 'Saisir le code');
        expect(hubCardPhrase664(p, sp, isOwner: false),
            "C'est aujourd'hui : demande son code à Camille et saisis-le");
        expect(p.handoverCode, isNull, reason: 'le prestataire ne reçoit jamais le code');
        for (final (b, owner) in <(BookingModel, bool)>[(o, true), (p, false)]) {
          expect(hubWhenLines664(b, now: at).day, "Aujourd'hui, lundi 14 décembre");
          expect(rdvCodeOpensText661(b, now: at), isEmpty);
          expect(hubTodoCount0812(<BookingModel>[b], isOwner: owner, now: at), 1);
          expect(hubTodoCount0812(<BookingModel>[b], isOwner: owner, now: _atParis(13, 18)), 0);
        }
      }
    });

    test('après la remise : « J’ai rendu Rex » n’est une action qu’en fin de journée', () {
      final j = _garde14('sitter')
        ..['confirmationStatus'] = 'in_progress'
        ..['handover'] = <String, dynamic>{'pickupProviderAt': _atParis(14, 9).toIso8601String()};
      final b = _b(j);
      expect(_s(b, owner: false, at: _atParis(14, 9, 30)).needsAction, isFalse);
      expect(_s(b, owner: false, at: _atParis(14, 9, 30)).pinned, isTrue);
      expect(_s(b, owner: false, at: _atParis(14, 21, 30)).needsAction, isTrue);
    });
  });

  group('3. fuseau du lieu de la prestation', () {
    setUp(fr);

    test('décalage du lieu déduit du serveur ; douteux ou impossible = inconnu', () {
      expect(hubPlaceOffset664(_b(_garde14('owner'))), _paris);
      // Jour seul à Dallas : code à 0 h locale = 6 h UTC.
      expect(hubPlaceOffset664(_b(_raw('d', day: '2026-12-15', opensAt: '2026-12-15T06:00:00.000Z'))), _dallas);
      // Promenade du 15 à 19 h à Dallas = le 16 à 1 h UTC ; code 2 h avant.
      final walk = _b(_raw('w', day: '2026-12-15', dayOnly: false, slot: '7:00 PM', service: 'dog_walking',
          duration: 60, instant: '2026-12-16T01:00:00.000Z', opensAt: '2026-12-15T23:00:00.000Z'));
      expect(hubPlaceOffset664(walk), _dallas);
      // Ancien dossier daté à minuit UTC avec une heure à côté : on ne sait pas.
      expect(hubPlaceOffset664(_b(_raw('x', day: '2026-12-15', dayOnly: false, slot: '10:00',
          opensAt: '2026-12-14T22:00:00.000Z'))), isNull);
      expect(hubPlaceOffset664(_b(_raw('y', day: '2026-12-15', dayOnly: false, slot: '20:00',
          opensAt: '2026-12-14T22:00:00.000Z'))), isNull);
      expect(hubPlaceOffset664(_b(_raw('z', day: '2026-12-15'))), isNull, reason: 'serveur muet');
    });

    test('promenade du soir à Dallas : le 15 à 19 h, demain la veille, aujourd’hui le jour même', () {
      final b = _b(_raw('w', day: '2026-12-15', dayOnly: false, slot: '7:00 PM', service: 'dog_walking',
          duration: 60, instant: '2026-12-16T01:00:00.000Z', opensAt: '2026-12-15T23:00:00.000Z'));
      DateTime at(int d, int h) => DateTime.utc(2026, 12, d, h).subtract(_dallas);
      String line(DateTime t) => slotPlain663(hubWhenLabel0812(b, now: t));
      expect(line(at(14, 23)), 'Demain · 19 h–20 h');
      expect(line(at(15, 0)), "Aujourd'hui · 19 h–20 h");
      expect(line(at(15, 18)), "Aujourd'hui · 19 h–20 h");
      expect(hubWhenLines664(b, now: at(14, 12)).day, 'Demain, mardi 15 décembre');
      expect(slotPlain663(hubWhenLines664(b, now: at(14, 12)).time), '19 h–20 h · 1 h');
      expect(slotPlain663(rdvCodeOpensText661(b, now: at(14, 12))), 'Code disponible demain dès 17 h');
      expect(slotPlain663(rdvCodeOpensText661(b, now: at(15, 12))), 'Code disponible dès 17 h');
      expect(_s(b, owner: true, at: at(15, 16)).situation, Hub0812Situation.confirmed);
      expect(_s(b, owner: true, at: at(15, 17)).situation, Hub0812Situation.handoverDue);
    });

    test('pas encore payée : « passée » se juge au calendrier du lieu', () {
      final b = _b(_raw('p', status: 'agreed', pay: 'pending', day: '2026-12-15',
          opensAt: '2026-12-15T06:00:00.000Z'));
      // 15 décembre, 23 h à Dallas = le 16 partout à l'est : toujours à payer.
      final t = DateTime.utc(2026, 12, 15, 23).subtract(_dallas);
      expect(_s(b, owner: true, at: t).situation, Hub0812Situation.toPay);
      expect(_s(b, owner: true, at: t.add(const Duration(hours: 2))).situation, Hub0812Situation.expired);
    });

    test('garde de plusieurs jours : « Demain · 14 → 17 déc. », « 3 jours · Toute la journée »', () {
      // 667 (Daniel, « 2 jours partout ») — le nombre de jours vient du SERVEUR.
      final Map<String, dynamic> raw = _raw('m', day: '2026-12-14', endDay: '2026-12-17', opensAt: '2026-12-13T23:00:00.000Z');
      expect(hubWhenLines664(_b(raw), now: _atParis(13, 12)).time, isNot(contains('jours')), reason: 'serveur muet : aucun nombre');
      raw['pricing'] = <String, dynamic>{...(raw['pricing'] as Map<String, dynamic>? ?? const <String, dynamic>{}), 'totalDays': 3};
      final b = _b(raw);
      final w = hubWhenLines664(b, now: _atParis(13, 12));
      expect(slotPlain663(w.day), startsWith('Demain · 14 → 17')); // 677 — la flèche, comme partout
      expect(slotPlain663(w.day), contains('17 déc'));
      expect(w.time, '3 jours · toute la journée');
      // En cours : plus « demain », et toujours pas « passée ».
      expect(hubWhenLines664(b, now: _atParis(16, 12)).day, startsWith('14'));
      // Historique : la date entière, avec l'année.
      expect(hubWhenLines664(_b(_garde14('owner')), now: _atParis(20, 12), withYear: true).day, contains('2026'));
    });
  });

  test('3b. créneau « flexible » posé d\'office : une promenade qui passe minuit reste UN rendez-vous d\'un soir', () {
    for (final String slot in <String>['flexible', 'Flexible', 'All Day', 'anytime', '']) {
      // 23 h 44 → 0 h 44 à l'heure du téléphone.
      final DateTime start = DateTime(2026, 12, 13, 23, 44);
      final BookingModel b = _b(_raw('n1',
          day: '2026-12-13', endDay: '2026-12-14', dayOnly: false, slot: slot, instant: start.toUtc().toIso8601String(),
          opensAt: start.subtract(const Duration(hours: 2)).toUtc().toIso8601String(), service: 'dog_walking'));
      final w = hubWhenLines664(b, now: DateTime(2026, 12, 13, 20, 49));
      expect(w.day, isNot(contains('14')), reason: 'créneau « $slot » → ${w.day}');
      expect('${w.day} ${w.time}', contains('44'), reason: 'l\'heure exacte est écrite');
      expect(w.time, isNot(contains('jour')));
    }
  });

  group('4. « Action requise » et le badge', () {
    setUp(fr);
    final now = DateTime.now();
    String iso(int days) => '${_day(now.add(Duration(days: days)))}T00:00:00.000Z';

    Map<String, dynamic> cand(String id, String post, {String status = 'pending', int days = 5, String? offer}) =>
        <String, dynamic>{
          'id': id,
          'postId': post,
          'status': status,
          'petName': 'Rex',
          'serviceType': 'pet_sitting',
          'dayOnly': true,
          'serviceDay': _day(now.add(Duration(days: days))),
          'endDay': _day(now.add(Duration(days: days))),
          'startDate': iso(days),
          'endDate': iso(days),
          'createdAt': now.toUtc().toIso8601String(),
          'sitter': <String, dynamic>{'id': 's-$id', 'name': 'Léa Bernard'},
          if (offer != null) 'priceOffer2211View': <String, dynamic>{'status': offer, 'amount': 20},
        };
    List<ApplicationModel> apps(List<Map<String, dynamic>> l) => l.map(ApplicationModel.fromJson).toList();

    test('candidats : une action par demande ; déjà choisi ou date passée = plus d’action', () {
      final g = hubCandGroups664(apps(<Map<String, dynamic>>[
        cand('a1', 'p1'), cand('a2', 'p1'), cand('b1', 'p2'),
        cand('c1', 'p3'), cand('c2', 'p3', status: 'accepted'),
        cand('d1', 'p4', days: -3),
      ]));
      expect(g.map((x) => x.target.postId).toSet(), <String>{'p1', 'p2'});
      expect(g.firstWhere((x) => x.target.postId == 'p1').apps.length, 2);
      expect(g.every((x) => !x.waits), isTrue);
    });

    test('propriétaire : à payer + candidat à choisir = 2 ; une confirmée future = 0', () {
      final future = _b(_raw('f', day: _day(now.add(const Duration(days: 4)))));
      final pay = _b(_raw('p', status: 'agreed', pay: 'pending', day: _day(now.add(const Duration(days: 4)))));
      final c = apps(<Map<String, dynamic>>[cand('a1', 'p1')]);
      expect(hubOwnerActionCount664(<BookingModel>[future], const <ApplicationModel>[]), 0);
      expect(hubOwnerActionCount664(<BookingModel>[future, pay], c), 2);
      final acts = hubActions664(
        isOwner: true,
        groups: groupHub664(<BookingModel>[future, pay], isOwner: true),
        candidates: hubCandGroups664(c),
      );
      expect(acts.map((a) => a.label), <String>['Payer pour confirmer', 'Choisir un candidat']);
      expect(acts.every((a) => a.view == Hub664View.requests), isTrue);
    });

    test('argent : prix accepté ≠ paiement confirmé ≠ terminée', () {
      String st(Map<String, dynamic> j, bool owner) {
        final b = _b(j);
        final s = classifyHub0812(b, isOwner: owner);
        return '${hubCardStatus664(s, isOwner: owner).label} | '
            '${hubMoneyLine664(b, s, isOwner: owner).replaceAll(RegExp(r'[  ]'), ' ')}';
      }
      final d = _day(now.add(const Duration(days: 4)));
      final pay = _raw('p', status: 'agreed', pay: 'pending', day: d);
      expect(st(pay, true), 'Prix accepté · à payer | Total : 24,00 €');
      expect(st(pay, false), 'Prix accepté | Gain net : 20,00 €');
      final paid = _raw('q', day: d);
      expect(st(paid, true), 'Confirmée | Paiement confirmé · total 24,00 €');
      expect(st(paid, false), 'Confirmée | Paiement confirmé · gain net 20,00 €');
      final done = _raw('r', conf: 'confirmed', day: d);
      expect(st(done, true), 'Terminée | Total payé : 24,00 €');
      expect(st(done, false), 'Terminée | Gain net : 20,00 €');
      expect(st(_raw('s', status: 'rejected', pay: 'pending', day: d), true), 'Refusée | ');
    });
  });

  group('5. textes', () {
    test('9 langues : mêmes clés, mêmes variables, paquet branché', () {
      final base = resa664I18n['fr']!;
      final ph = RegExp(r'\{\w+\}');
      for (final l in _langs) {
        final m = resa664I18n[l]!;
        expect(m.keys.toSet(), base.keys.toSet(), reason: l);
        for (final k in base.keys) {
          expect(m[k]!.trim(), isNotEmpty, reason: '$l $k');
          expect(ph.allMatches(m[k]!).map((x) => x[0]).toSet(), ph.allMatches(base[k]!).map((x) => x[0]).toSet(),
              reason: '$l $k');
          expect(v565For(l)[k], m[k], reason: '$l $k');
        }
      }
    });
  });

  // ───────────────────────────── écrans réels ─────────────────────────────

  final now = DateTime.now();
  String rel(int days) => _day(DateTime(now.year, now.month, now.day + days));
  String opens(int days) => DateTime(now.year, now.month, now.day + days).toUtc().toIso8601String();

  /// Candidature (`GET /applications/my`) vue par le prestataire.
  Map<String, dynamic> app(String id, {String status = 'pending', bool offer = false, String pet = 'Mia', String owner = 'Nora'}) =>
      <String, dynamic>{
        'id': id,
        'status': status,
        'petName': pet,
        'serviceType': 'pet_sitting',
        'postId': 'post-$id',
        'dayOnly': true,
        'serviceDay': rel(9),
        'endDay': rel(9),
        'startDate': '${rel(9)}T00:00:00.000Z',
        'endDate': '${rel(9)}T00:00:00.000Z',
        'owner': <String, dynamic>{'id': 'o-$id', 'name': owner},
        'pricing': <String, dynamic>{
          'totalPrice': 24, 'netPayout': 20, 'commissionRate': 0.2, 'currency': 'EUR',
        },
        if (offer)
          'priceOffer2211': <String, dynamic>{
            'offers': <Map<String, dynamic>>[
              <String, dynamic>{
                'id': 'of-$id', 'amount': 18, 'currency': 'EUR', 'status': 'pending',
                'expiresAt': now.add(const Duration(days: 2)).toUtc().toIso8601String(),
              },
            ],
          },
      };

  /// Candidature reçue par le propriétaire.
  Map<String, dynamic> received(String id, String post, String name, {String status = 'pending'}) =>
      <String, dynamic>{
        'id': id,
        'postId': post,
        'status': status,
        'petName': 'Mia',
        'serviceType': 'pet_sitting',
        'dayOnly': true,
        'serviceDay': rel(9),
        'endDay': rel(9),
        'startDate': '${rel(9)}T00:00:00.000Z',
        'endDate': '${rel(9)}T00:00:00.000Z',
        'createdAt': now.toUtc().toIso8601String(),
        'sitter': <String, dynamic>{'id': 's-$id', 'name': name},
        'pricing': <String, dynamic>{'totalPrice': 24, 'currency': 'EUR'},
      };

  Widget screen(String role) => switch (role) {
        'sitter' => const SitterBookingsScreen(),
        'walker' => const WalkerBookingsScreen(),
        _ => const OwnerBookingsScreen(),
      };
  String serviceOf(String role) => role == 'walker' ? 'dog_walking' : 'pet_sitting';

  void serve(String role, List<Map<String, dynamic>> bookings,
      {List<Map<String, dynamic>> apps = const <Map<String, dynamic>>[], int requests = 0}) {
    lotdResponder = (req) {
      final p = req.url.path;
      if (p.endsWith('/bookings/my')) return <String, dynamic>{'bookings': bookings};
      if (p.contains('/applications')) return <String, dynamic>{'applications': apps};
      if (p.endsWith('/posts/my')) {
        return <String, dynamic>{
          'posts': <Map<String, dynamic>>[
            for (int i = 0; i < requests; i++)
              <String, dynamic>{
                'id': 'post-$i', 'postType': 'request', 'status': 'open',
                'serviceTypes': <String>['pet_sitting'],
                'reach0512': <String, dynamic>{'notified': 12, 'candidates': 2, 'pending': 2},
              },
          ],
          if (requests > 0)
            'reachSummary655': <String, dynamic>{
              'requests': requests, 'notified': 12, 'candidates': 2, 'pending': 2,
            },
        };
      }
      return <String, dynamic>{};
    };
    if (role != 'owner') {
      ProviderApps661.put(role, apps.map((m) => MyApplication651.fromJson(m)).toList());
    }
  }

  Future<void> pump(WidgetTester t, String role,
      {double w = 393,
      double h = 852,
      double scale = 1,
      Brightness b = Brightness.light,
      Locale locale = const Locale('fr', 'FR')}) async {
    lotdPhone(t, width: w, height: h);
    t.platformDispatcher.textScaleFactorTestValue = scale;
    addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
    await t.pumpWidget(RepaintBoundary(key: _kShot, child: lotdApp(screen(role), brightness: b, locale: locale)));
    await lotdSettle(t, frames: 10);
  }

  Future<void> tab(WidgetTester t, String v) async {
    await t.tap(find.byKey(ValueKey<String>('booking_tab_$v')));
    await lotdSettle(t, frames: 4);
  }

  /// Le jeu complet d'un rôle : en cours, demain, plus tard, demandes, passé.
  List<Map<String, dynamic>> full(String role) {
    final svc = serviceOf(role);
    return <Map<String, dynamic>>[
      _raw('tomorrow', day: rel(1), opensAt: opens(1), role: role, service: svc, total: 24, net: 20),
      _raw('later', day: rel(6), endDay: svc == 'dog_walking' ? null : rel(9), opensAt: opens(6), role: role,
          service: svc, pet: 'Mia', owner: 'Nora Petit', provider: 'Hugo Roy', total: 96, net: 80),
      _raw('pay', status: 'agreed', pay: 'pending', conf: 'none', day: rel(3), role: role, service: svc,
          pet: 'Nala', owner: 'Inès Morel', provider: 'Zoé Faure', total: 36, net: 30),
      _raw('ask', status: 'pending', pay: 'pending', conf: 'none', day: rel(4), role: role, service: svc,
          pet: 'Iti', owner: 'Marc Leroy', provider: 'Tom Garnier', total: 12, net: 10),
      _raw('done', conf: 'confirmed', day: rel(-8), role: role, service: svc, total: 24, net: 20),
      _raw('cancel', status: 'cancelled', pay: 'refunded', day: rel(-15), role: role, service: svc, pet: 'Mia',
          owner: 'Nora Petit', provider: 'Hugo Roy'),
      _raw('expired', status: 'agreed', pay: 'pending', conf: 'none', day: rel(-20), role: role, service: svc,
          pet: 'Nala', owner: 'Inès Morel', provider: 'Zoé Faure'),
    ];
  }

  List<Map<String, dynamic>> fullApps(String role) => role == 'owner'
      ? <Map<String, dynamic>>[received('r1', 'post-0', 'Léa Bernard'), received('r2', 'post-0', 'Hugo Roy')]
      : <Map<String, dynamic>>[app('of1', offer: true, owner: 'Camille'), app('s1')];

  group('6. écrans réels des trois rôles', () {
    tearDown(() async {
      AppColors.activeRoleOverride = null;
      ProviderApps661.resetForTest();
      ownerReach655.clear();
      ownerReachSummary655.value = null;
      ownerReachLoaded655.value = false;
      await Get.deleteAll(force: true);
      Get.reset();
    });

    for (final role in <String>['owner', 'sitter', 'walker']) {
      group(role, () {
        setUp(() => lotdSetUp(role: role));

        for (final (double w, double h) in <(double, double)>[(393, 852), (320, 640)]) {
          testWidgets('payée pour demain : visible d’emblée, rien à faire (${w.toInt()} × ${h.toInt()})', (t) async {
            serve(role, <Map<String, dynamic>>[
              _raw('g', day: rel(1), opensAt: opens(1), role: role, service: serviceOf(role)),
            ]);
            await pump(t, role, w: w, h: h);
            expect(t.takeException(), isNull);
            final card = find.byKey(const ValueKey<String>('bh0812_card_g'));
            expect(card, findsOneWidget);
            for (final String x in <String>[
              'Confirmée',
              role == 'walker' ? 'Dans la journée · 1 h' : 'Toute la journée',
              'Code disponible demain',
            ]) {
              final f = find.descendant(
                  of: card,
                  matching: find.byWidgetPredicate((e) => e is Text && slotPlain663(e.data ?? '') == x));
              expect(f, findsOneWidget, reason: x);
              // Au-dessus de la pilule du menu, sans défiler.
              expect(t.getRect(f).bottom, lessThan(h - pawTabBarUsefulHeight(0)), reason: x);
            }
            expect(find.descendant(of: card, matching: find.textContaining('Demain, ')), findsOneWidget);
            expect(find.descendant(of: card, matching: find.text('Voir le rendez-vous')), findsOneWidget);
            expect(find.text('5228'), findsNothing, reason: 'le code ne s’affiche pas la veille');
            expect(find.byKey(const ValueKey<String>('resa664_action_access')), findsNothing);
          });
        }

        testWidgets('le jour J : instruction sur la carte ET dans l’accès, puis la fiche', (t) async {
          final raw = _raw('j', day: rel(0), opensAt: opens(0), role: role, service: serviceOf(role));
          serve(role, <Map<String, dynamic>>[raw, _raw('next', day: rel(3), opensAt: opens(3), role: role, service: serviceOf(role))]);
          await pump(t, role);
          final String label = role == 'owner' ? 'Montrer mon code' : 'Saisir le code';
          final access = find.byKey(const ValueKey<String>('resa664_action_access'));
          expect(access, findsOneWidget);
          expect(find.descendant(of: access, matching: find.text('Action requise')), findsOneWidget);
          expect(find.descendant(of: access, matching: find.textContaining(label)), findsOneWidget);
          final card = find.byKey(const ValueKey<String>('bh0812_card_j'));
          expect(find.descendant(of: card, matching: find.text(label)), findsOneWidget);
          expect(find.descendant(of: card, matching: find.text('Voir le rendez-vous')), findsOneWidget);
          await t.tap(access);
          await lotdSettle(t, frames: 6);
          expect(find.byType(BookingAgreementScreen), findsOneWidget);
        });

        testWidgets('plusieurs actions : l’accès ouvre Demandes, les actions en tête', (t) async {
          serve(role, full(role), apps: fullApps(role), requests: 1);
          await pump(t, role, h: 3200);
          expect(t.takeException(), isNull);
          // Rendez-vous : seulement les deux payées, la plus proche en haut.
          expect(find.byType(BookingHubCard0812), findsNWidgets(2));
          expect(t.getTopLeft(find.byKey(const ValueKey<String>('bh0812_card_tomorrow'))).dy,
              lessThan(t.getTopLeft(find.byKey(const ValueKey<String>('bh0812_card_later'))).dy));
          expect(find.byKey(const ValueKey<String>('bh0812_link_applications')), findsNothing);
          expect(find.byKey(const ValueKey<String>('bh0812_link_posts')), findsNothing);
          expect(find.text('2 actions requises'), findsOneWidget);
          await t.tap(find.byKey(const ValueKey<String>('resa664_action_access')));
          await lotdSettle(t, frames: 4);

          double y(String k) => t.getTopLeft(find.byKey(ValueKey<String>(k))).dy;
          final double you = t.getTopLeft(find.text("À toi d'agir")).dy;
          final double other = t.getTopLeft(find.text("En attente de l'autre personne")).dy;
          expect(you, lessThan(other));
          if (role == 'owner') {
            expect(y('bh0812_card_pay'), inInclusiveRange(you, other));
            expect(y('resa664_cand_post-0'), inInclusiveRange(you, other));
            expect(y('bh0812_card_ask'), greaterThan(other));
            expect(find.text('En attente de la réponse de Tom'), findsOneWidget);
            expect(find.byKey(const ValueKey<String>('bh0812_link_posts')), findsOneWidget);
          } else {
            expect(y('bh0812_card_ask'), inInclusiveRange(you, other));
            expect(y('suivi661_hub_offer_of1'), inInclusiveRange(you, other));
            expect(y('bh0812_card_pay'), greaterThan(other));
            expect(find.text("En attente du paiement d'Inès"), findsOneWidget);
            expect(y('resa664_sent_s1'), greaterThan(other));
            expect(y('bh0812_link_applications'), greaterThan(y('resa664_sent_s1')));
            await t.tap(find.byKey(const ValueKey<String>('bh0812_link_applications')));
            await lotdSettle(t, frames: 6);
            expect(find.byType(MyApplications651Screen), findsOneWidget);
            return;
          }
          // Historique : terminée, annulée, expirée, statut lisible, aucune action requise.
          await tab(t, 'history');
          expect(find.byType(BookingHubCard0812), findsNWidgets(3));
          for (final String s in <String>['Terminée', 'Remboursée', 'Expirée']) {
            expect(find.text(s), findsOneWidget, reason: s);
          }
          expect(find.byKey(const ValueKey<String>('resa664_action_access')), findsNothing);
        });

        testWidgets('tout est vide : un texte par vue, aucun raccourci d’argent répété', (t) async {
          serve(role, const <Map<String, dynamic>>[]);
          await pump(t, role);
          expect(find.text('Pas encore de rendez-vous'), findsOneWidget);
          expect(find.byKey(const ValueKey<String>('resa664_action_access')), findsNothing);
          await tab(t, 'requests');
          expect(find.text('Aucune demande en cours'), findsOneWidget);
          expect(find.byKey(ValueKey<String>(role == 'owner' ? 'bh0812_link_posts' : 'bh0812_link_applications')),
              findsOneWidget);
          await tab(t, 'history');
          expect(find.text("Pas encore d'historique"), findsOneWidget);
          expect(find.text('Mon wallet'), findsNothing);
          expect(find.text('Mes factures'), findsNothing);
          expect(t.takeException(), isNull);
        });

        for (final (double w, double h, double scale) in <(double, double, double)>[
          (320, 568, 1), (320, 640, 1.6), (375, 667, 2), (393, 852, 1.3),
        ]) {
          testWidgets('aucun débordement, dernier bouton au-dessus du menu (${w.toInt()} × ${h.toInt()}, texte ×$scale)',
              (t) async {
            serve(role, full(role), apps: fullApps(role), requests: 1);
            await pump(t, role, w: w, h: h, scale: scale);
            for (final v in <String>['meetings', 'requests', 'history']) {
              await tab(t, v);
              expect(t.takeException(), isNull, reason: v);
              final pos = t.state<ScrollableState>(find.byType(Scrollable).first).position;
              for (int i = 0; i < 12 && pos.pixels < pos.maxScrollExtent; i++) {
                pos.jumpTo(pos.maxScrollExtent);
                await t.pump(const Duration(milliseconds: 100));
              }
              await lotdSettle(t, frames: 2);
              expect(t.takeException(), isNull, reason: v);
              double bottom = 0;
              for (final e in find.byType(BookingHubCard0812).evaluate()) {
                final r = t.getRect(find.byWidget(e.widget));
                if (r.bottom > bottom) bottom = r.bottom;
              }
              for (final e in find.byType(HubRow664).evaluate()) {
                final r = t.getRect(find.byWidget(e.widget));
                if (r.bottom > bottom) bottom = r.bottom;
              }
              expect(bottom, greaterThan(0), reason: v);
              expect(bottom, lessThanOrEqualTo(h - pawTabBarTotalHeight(0)), reason: 'sous la patte du menu : $v');
            }
          });
        }
      });
    }

    group('position et relecture (propriétaire)', () {
    setUp(() => lotdSetUp(role: 'owner'));
    testWidgets('position gardée : d’une vue à l’autre et au retour d’une fiche ; pas de squelette', (t) async {
      final list = <Map<String, dynamic>>[
        for (int i = 0; i < 9; i++) _raw('u$i', day: rel(2 + i), opensAt: opens(2 + i)),
        for (int i = 0; i < 6; i++) _raw('h$i', conf: 'confirmed', day: rel(-5 - i)),
      ];
      serve('owner', list);
      await pump(t, 'owner');
      ScrollPosition pos() => t.state<ScrollableState>(find.byType(Scrollable).first).position;
      pos().jumpTo(700);
      await lotdSettle(t, frames: 2);
      await tab(t, 'history');
      expect(pos().pixels, 0, reason: 'une autre vue commence en haut');
      pos().jumpTo(300);
      await lotdSettle(t, frames: 2);
      await tab(t, 'meetings');
      expect(pos().pixels, 700);
      await tab(t, 'history');
      expect(pos().pixels, 300);
      await tab(t, 'meetings');
      // Fiche et retour (la liste est relue au retour).
      await t.tap(find.byType(BookingHubCard0812).hitTestable().first);
      await lotdSettle(t, frames: 6);
      expect(find.byType(BookingAgreementScreen), findsOneWidget);
      Navigator.of(t.element(find.byType(BookingAgreementScreen))).pop();
      await lotdSettle(t, frames: 6);
      expect(pos().pixels, 700);
      // Relecture complète (événement de paiement, tirer) : jamais de squelette.
      final c = Get.find<BookingsController>();
      c.isLoading.value = true;
      await t.pump();
      // 667 — le squelette des pages Réservations est désormais ResaLoading667.
      expect(find.byType(ResaLoading667), findsNothing);
      c.isLoading.value = false;
      c.loadBookings();
      await lotdSettle(t, frames: 4);
      expect(pos().pixels, 700);
    });

    testWidgets('compte sans dossier : une relecture ne remet pas le squelette', (t) async {
      serve('owner', const <Map<String, dynamic>>[]);
      await pump(t, 'owner');
      expect(find.text('Pas encore de rendez-vous'), findsOneWidget);
      Get.find<BookingsController>().isLoading.value = true; // relecture en cours
      await t.pump();
      // 667 — le squelette des pages Réservations est désormais ResaLoading667.
      expect(find.byType(ResaLoading667), findsNothing);
      expect(find.text('Pas encore de rendez-vous'), findsOneWidget);
    });
    });

    for (final role in <String>['owner', 'walker']) {
      group('langues ($role)', () {
        setUp(() => lotdSetUp(role: role));
        for (final l in _langs) {
          testWidgets('$l : aucune clé brute, aucun débordement (320 × 640, texte ×1.3)', (t) async {
            serve(role, full(role), apps: fullApps(role), requests: 1);
            await pump(t, role, w: 320, h: 640, scale: 1.3, locale: Locale(l));
            for (final v in <String>['meetings', 'requests', 'history']) {
              await tab(t, v);
              expect(t.takeException(), isNull, reason: '$l $role $v');
              for (final x in t.widgetList<Text>(find.byType(Text))) {
                expect(x.data ?? '', isNot(matches(RegExp(r'^[a-z]+\d+_|\{(name|n|amount)\}'))),
                    reason: '$l $role $v');
              }
            }
          });
        }
      });
    }
  });

  // ───────────────────────────── captures ─────────────────────────────
  group('7. captures (RESA664_SHOT)', () {
    final String dir = Platform.environment['RESA664_SHOT'] ?? '';
    tearDown(() async {
      AppColors.activeRoleOverride = null;
      ProviderApps661.resetForTest();
      ownerReach655.clear();
      ownerReachSummary655.value = null;
      ownerReachLoaded655.value = false;
      await Get.deleteAll(force: true);
      Get.reset();
    });

    const names = <String, String>{'owner': 'proprietaire', 'sitter': 'gardien', 'walker': 'promeneur'};
    const views = <String, String>{'meetings': 'rendez-vous', 'requests': 'demandes', 'history': 'historique'};
    final formats = <(String, double, double, double, Brightness)>[
      ('clair', 393, 852, 1, Brightness.light),
      ('sombre', 393, 852, 1, Brightness.dark),
      ('petit320', 320, 640, 1, Brightness.light),
      ('texte160', 375, 812, 1.6, Brightness.light),
    ];
    for (final role in names.keys) {
      group(names[role]!, () {
        setUp(() => lotdSetUp(role: role));
        for (final (String f, double w, double h, double s, Brightness b) in formats) {
          testWidgets('trois vues, $f', (t) async {
            serve(role, full(role), apps: fullApps(role), requests: 1);
            await pump(t, role, w: w, h: h, scale: s, b: b);
            for (final v in views.entries) {
              await tab(t, v.key);
              await _shot(t, '$dir/${names[role]}_${v.value}_$f.png');
            }
          });
        }
        testWidgets('garde payée pour demain', (t) async {
          serve(role, <Map<String, dynamic>>[
            _raw('g', day: rel(1), opensAt: opens(1), role: role, service: serviceOf(role)),
          ]);
          await pump(t, role);
          await _shot(t, '$dir/cas_demain_${names[role]}.png');
        });
        testWidgets('missions en cours', (t) async {
          Map<String, dynamic> up(String at, {String? back, bool ok = true}) => <String, dynamic>{
                'pickupProviderAt': at,
                if (ok) 'pickupOwnerConfirmedAt': at,
                if (back != null) 'returnProviderAt': back,
              };
          final String h1 = now.subtract(const Duration(hours: 1)).toUtc().toIso8601String();
          serve(role, <Map<String, dynamic>>[
            _raw('e1', day: rel(0), opensAt: opens(0), role: role, service: serviceOf(role), conf: 'in_progress',
                handover: up(h1)),
            _raw('e2', day: rel(0), opensAt: opens(0), role: role, service: serviceOf(role), pet: 'Mia',
                conf: 'awaiting_confirmation', handover: up(h1, back: h1)),
            _raw('e3', day: rel(1), opensAt: opens(1), role: role, service: serviceOf(role), pet: 'Nala'),
          ]);
          await pump(t, role, h: 1500);
          expect(find.text('En cours'), findsWidgets);
          expect(find.text('À venir'), findsOneWidget);
          await _shot(t, '$dir/en_cours_${names[role]}.png');
        });
        testWidgets('le jour J, puis « Paiements et factures »', (t) async {
          serve(role, <Map<String, dynamic>>[
            _raw('g', day: rel(0), opensAt: opens(0), role: role, service: serviceOf(role)),
            _raw('n', day: rel(5), opensAt: opens(5), role: role, service: serviceOf(role), pet: 'Mia'),
          ]);
          await pump(t, role);
          await _shot(t, '$dir/cas_jourJ_${names[role]}.png');
          await t.tap(find.byKey(const ValueKey<String>('m0912_header_money')));
          await lotdSettle(t, frames: 6);
          await _shot(t, '$dir/paiements_factures_${names[role]}.png');
        });
        testWidgets('vues vides', (t) async {
          serve(role, const <Map<String, dynamic>>[]);
          await pump(t, role);
          await _shot(t, '$dir/vide_rendez-vous_${names[role]}.png');
          await tab(t, 'requests');
          await _shot(t, '$dir/vide_demandes_${names[role]}.png');
        });
      });
    }
  });
}

const Key _kShot = Key('resa664_shot');

Future<void> _shot(WidgetTester t, String path) async {
  if ((Platform.environment['RESA664_SHOT'] ?? '').isEmpty) return;
  final RenderRepaintBoundary b = t.renderObject(find.byKey(_kShot)) as RenderRepaintBoundary;
  debugDisableShadows = false;
  b.markNeedsPaint();
  await t.pump();
  try {
    await t.runAsync(() async {
      final ui.Image img = await b.toImage(pixelRatio: 2);
      final data = await img.toByteData(format: ui.ImageByteFormat.png);
      File(path)
        ..parent.createSync(recursive: true)
        ..writeAsBytesSync(data!.buffer.asUint8List());
    });
  } finally {
    debugDisableShadows = true;
    b.markNeedsPaint();
    await t.pump();
  }
}
