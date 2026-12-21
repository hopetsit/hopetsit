// 661 (Daniel, 11/12) — « le rdv et le paiement via l'Accueil et Réservations
// vraiment faciles pour toute personne ». Ce fichier vérifie :
//   · le bloc « Le rendez-vous » (avec et sans `meeting661`, champs absents =
//     boutons absents, Appeler / Itinéraire ouvrent le téléphone / les plans) ;
//   · UNE action par étape dans la fiche, pour chaque rôle et chaque état
//     (la carte « Suivi du service » n'a plus aucun bouton) ;
//   · le vocabulaire unique (9 langues) ;
//   · « Code disponible jeudi dès 16 h » avec heure ; jour seul : « Code disponible jeudi » (le code marche tout le
//     jour du rendez-vous, jamais la veille, jamais « 2 h avant ») ;
//   · la fin du parcours (avis + reçu, versement) sur l'accueil et Réservations ;
//   · Réservations : payée = Rendez-vous, sans réponse = Demandes (664) ;
//   · 9 langues × 320 px × texte ×1,5 : aucune exception, aucune clé brute.
//
//   RAFFINE661_SHOT=~/hopetsit-social/captures_661/rdv flutter test test/rdv661_test.dart
// écrit les captures (sinon rien n'est écrit).
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/controllers/profile_controller.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/localization/v565/rdv661_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/profile_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/suivi661.dart';
import 'package:hopetsit/views/booking/booking_agreement_screen.dart';
import 'package:hopetsit/views/booking/handover/handover_action_sheet.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart';
import 'package:hopetsit/views/booking/widgets/rdv661.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/owner_main_card661.dart';
import 'package:hopetsit/widgets/follow_card661.dart';
import 'package:hopetsit/widgets/service_confirmation_card.dart';

import 'lotd_harness.dart';
import 'raffine661_harness.dart';

const Key _kShot = Key('rdv661_shot');

String _iso(DateTime d) => d.toUtc().toIso8601String();

String _day(DateTime d) =>
    '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

/// États d'une réservation payée.
enum _St { confirmed, codeDue, inProgress, returned, done }

/// Promenade d'1 h de Rex chez Camille (propriétaire), Paul promeneur.
Map<String, dynamic> _raw(
  String id, {
  _St st = _St.confirmed,
  bool meeting = true,
  bool phones = true,
  bool dayOnly = false,
  String place = 'owner_home',
  DateTime? now,
}) {
  final t = now ?? DateTime.now();
  // Rendez-vous : dans 3 jours à 14 h (à venir), aujourd'hui (jour J).
  final DateTime start = switch (st) {
    _St.confirmed => DateTime(t.year, t.month, t.day + 3, 14),
    _St.done => DateTime(t.year, t.month, t.day - 1, 14),
    _ => t.add(const Duration(minutes: 30)),
  };
  final DateTime opens = dayOnly
      ? DateTime(start.year, start.month, start.day) // 11/12 : dès le début du jour même
      : start.subtract(const Duration(hours: 2));
  final Map<String, dynamic> handover = <String, dynamic>{
    if (st == _St.inProgress || st == _St.returned || st == _St.done) ...<String, dynamic>{
      'pickupProviderAt': _iso(t.subtract(const Duration(minutes: 20))),
      'pickupOwnerConfirmedAt': _iso(t.subtract(const Duration(minutes: 15))),
    },
    if (st == _St.returned || st == _St.done)
      'returnProviderAt': _iso(t.subtract(const Duration(minutes: 5))),
    if (st == _St.done)
      'returnOwnerConfirmedAt': _iso(t.subtract(const Duration(days: 1))),
  };
  return jsonDecode(jsonEncode(<String, dynamic>{
    'id': id,
    'status': st == _St.done ? 'completed' : 'paid',
    'paymentStatus': 'paid',
    'confirmationStatus': switch (st) {
      _St.confirmed || _St.codeDue => 'awaiting_start',
      _St.inProgress => 'in_progress',
      _St.returned => 'awaiting_confirmation',
      _St.done => 'confirmed',
    },
    'date': dayOnly ? '${_day(start)}T00:00:00.000Z' : _iso(start),
    'serviceDay': _day(start),
    'endDay': _day(start),
    'dayOnly': dayOnly,
    'dayOnly661': dayOnly,
    'handoverOpensAt661': _iso(opens),
    'timeSlot': dayOnly ? 'All Day' : '${start.hour.toString().padLeft(2, '0')}:00',
    'serviceType': 'dog_walking',
    'duration': 60,
    'handoverCode': '5228',
    'canSelfCancel': st == _St.confirmed,
    'handover': handover,
    if (st == _St.inProgress || st == _St.returned || st == _St.done)
      'serviceStartedAt': _iso(t.subtract(const Duration(minutes: 20))),
    if (st == _St.returned || st == _St.done)
      'serviceEndedAt': _iso(t.subtract(const Duration(minutes: 5))),
    'pets': <Map<String, dynamic>>[
      <String, dynamic>{'id': 'p1', 'petName': 'Rex', 'category': 'dog'},
    ],
    'owner': <String, dynamic>{'id': 'o-1', 'name': 'Camille Durand'},
    'walker': <String, dynamic>{'id': 'w-1', 'name': 'Paul Martin'},
    'pricing': <String, dynamic>{
      'basePrice': 5, 'totalPrice': 6, 'platformFee': 1, 'netPayout': 5, 'currency': 'EUR',
    },
    'totalAmount': 6,
    'createdAt': '2026-12-01T10:00:00Z',
    'updatedAt': _iso(t.subtract(const Duration(days: 1))),
    if (meeting)
      'meeting661': <String, dynamic>{
        'placeLabel': place,
        'whose': place == 'provider_home' ? 'provider' : 'owner',
        'address': '12 rue des Lilas, 75011 Paris',
        'lat': 48.8589,
        'lng': 2.3800,
        if (phones) 'ownerPhone': '+33 6 12 34 56 78',
        if (phones) 'providerPhone': '+33 7 98 76 54 32',
        'ownerFirstName': 'Camille',
        'providerFirstName': 'Paul',
      },
  })) as Map<String, dynamic>;
}

/// Rôle de la personne qui lit (la fiche reçoit aussi `viewerRole`).
void _role(String role) {
  AppColors.activeRoleOverride = role;
}

void _profile(String role) {
  final pc = Get.put(ProfileController());
  pc.profile.value = ProfileModel.fromJson(<String, dynamic>{
    'id': role == 'owner' ? 'o-1' : 'w-1',
    'name': role == 'owner' ? 'Camille Durand' : 'Paul Martin',
    'email': 'test@example.test',
    'mobile': '+33600000000',
    'address': '12 rue des Lilas',
    'city': 'Paris',
  });
}

Future<void> _pumpFiche(
  WidgetTester t,
  Map<String, dynamic> raw, {
  required String role,
  double width = 393,
  double height = 852,
  Locale locale = const Locale('fr', 'FR'),
}) async {
  // Listes vides bien formées (sinon un contrôleur affiche « Impossible de
  // charger … » par-dessus l'écran).
  lotdResponder = (req) => req.url.path.endsWith('/bookings/${raw['id']}')
      ? <String, dynamic>{'booking': raw}
      : <String, dynamic>{
          'bookings': <dynamic>[], 'blocks': <dynamic>[], 'blockedUsers': <dynamic>[],
          'notifications': <dynamic>[], 'conversations': <dynamic>[], 'applications': <dynamic>[],
          'pets': <dynamic>[], 'posts': <dynamic>[], 'count': 0,
        };
  _profile(role);
  lotdPhone(t, width: width, height: height);
  await t.pumpWidget(RepaintBoundary(
    key: _kShot,
    child: lotdApp(
      BookingAgreementScreen(
        booking: BookingModel.fromJson(raw),
        viewerRole: role == 'owner' ? null : role,
      ),
      locale: locale,
    ),
  ));
  await lotdSettle(t, frames: 10);
  expect(t.takeException(), isNull);
}

/// Toutes les chaînes affichées.
List<String> _texts(WidgetTester t) => <String>[
      // Chaque Text se dessine par un RichText : on ne lit que ceux-là.
      for (final w in t.widgetList<RichText>(find.byType(RichText))) w.text.toPlainText(),
    ];

final RegExp _rawKey = RegExp(
    r'\b(rdv661|bh0812|st0912|v565|agr569|suivi661|home661|booking_agreement|service_card|handover)_[a-z0-9_]+\b');

Future<void> _shot(WidgetTester t, String name) => raffine661Shot(t, find.byKey(_kShot), name);

void main() {
  setUpAll(() async {
    for (final l in <String>['fr', 'fr_FR', 'en', 'en_US', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
      await initializeDateFormatting(l);
    }
    await raffine661LoadFonts();
  });

  // ───────────────────────── logique pure ─────────────────────────
  group('logique pure', () {
    setUp(() {
      Get.addTranslations(<String, Map<String, String>>{
        'fr_FR': v565For('fr'),
      });
      Get.locale = const Locale('fr', 'FR');
    });

    test('meeting661 : bloc absent ou mal formé → null ; champs absents → vides', () {
      expect(Meeting661.tryParse(null), isNull);
      expect(Meeting661.tryParse(<String, dynamic>{'placeLabel': 'mars'}), isNull);
      final m = Meeting661.tryParse(<String, dynamic>{'placeLabel': 'owner_home', 'lat': 0, 'lng': 0})!;
      expect(m.hasCoords, isFalse);
      expect(m.hasPlace, isFalse);
      expect(m.otherPhone(viewerIsOwner: true), '');
      expect(m.atViewerHome(viewerIsOwner: true), isTrue);
      expect(m.atViewerHome(viewerIsOwner: false), isFalse);
      final b = BookingModel.fromJson(_raw('m1', meeting: false));
      expect(b.meeting661, isNull);
      expect(BookingModel.fromJson(_raw('m2')).meeting661!.providerFirstName, 'Paul');
    });

    test('« Code disponible … dès … » : aujourd\'hui, demain, jour de la semaine, date', () {
      final now = DateTime(2026, 12, 14, 10); // lundi
      expect(rdvCodeOpensPhrase661(DateTime(2026, 12, 14, 16), now: now), 'Code disponible dès 16 h');
      expect(rdvCodeOpensPhrase661(DateTime(2026, 12, 15, 7), now: now), 'Code disponible demain dès 7 h');
      expect(rdvCodeOpensPhrase661(DateTime(2026, 12, 17, 7), now: now), 'Code disponible jeudi dès 7 h');
      expect(rdvCodeOpensPhrase661(DateTime(2026, 12, 28, 9, 30), now: now),
          'Code disponible le 28 décembre dès 9 h 30');
    });

    test('jour seul SANS champ du serveur : le code s\'ouvre dès le début du jour même, jamais la veille', () {
      final raw = _raw('d1', dayOnly: true)..remove('handoverOpensAt661')..remove('dayOnly661');
      final b = BookingModel.fromJson(raw);
      final o = hub0812CodeOpensAt(b)!;
      expect(o.hour, 0); // 11/12 : une remise matinale n'est jamais refusée
      expect(_day(o), raw['serviceDay']);
      // La veille à 23 h : toujours « À venir », pas « Code à saisir ».
      final eve = DateTime(o.year, o.month, o.day - 1, 23);
      expect(classifyHub0812(b, isOwner: false, now: eve).situation, Hub0812Situation.confirmed);
      expect(classifyHub0812(b, isOwner: false, now: o.add(const Duration(minutes: 1))).situation,
          Hub0812Situation.handoverDue);
      // Le texte annonce le JOUR, sans heure, jamais « 2 h avant ».
      final txt = rdvCodeOpensText661(b, now: eve);
      expect(txt, 'Code disponible demain');
      expect(rdvCodeOpensDayPhrase661(DateTime(2026, 12, 17), now: DateTime(2026, 12, 14, 10)), 'Code disponible jeudi');
      expect(hubNextText0812(b, classifyHub0812(b, isOwner: false, now: eve), isOwner: false),
          isNot(contains('2 h')));
    });

    test('heure du serveur (handoverOpensAt661) prioritaire sur « début − 2 h »', () {
      final now = DateTime.now();
      final raw = _raw('s1', now: now);
      final opens = DateTime.now().add(const Duration(days: 3, hours: 5));
      raw['handoverOpensAt661'] = _iso(opens);
      final b = BookingModel.fromJson(raw);
      expect(hub0812CodeOpensAt(b)!.isAtSameMomentAs(opens), isTrue);
    });

    test('409 SERVICE_NOT_STARTED_YET : message clair avec l\'heure ; code faux : « appelle Camille »', () {
      final opens = DateTime.now().add(const Duration(days: 1));
      final at = DateTime(opens.year, opens.month, opens.day, 7);
      final early = ApiException('x', statusCode: 409, details: <String, dynamic>{
        'code': 'SERVICE_NOT_STARTED_YET',
        'handoverOpensAt661': _iso(at),
      });
      expect(handoverErrorText0812(early), "C'est encore trop tôt. Code disponible demain dès 7 h.");
      final wrong = ApiException('x', statusCode: 422, details: <String, dynamic>{
        'code': 'HANDOVER_CODE_INVALID',
        'attemptsLeft': 3,
      });
      expect(handoverErrorText0812(wrong, name: 'Camille'), contains('Appelle Camille'));
      expect(handoverErrorText0812(wrong, name: 'Camille'), contains('3'));
    });

    test('664 : payée = Rendez-vous, pas encore acceptée = Demandes', () {
      final up = BookingModel.fromJson(_raw('u1'));
      final waiting = BookingModel.fromJson(<String, dynamic>{
        ..._raw('w1'),
        'status': 'pending',
        'paymentStatus': 'pending',
        'meeting661': null,
      });
      final g = groupHub0812(<BookingModel>[waiting, up], isOwner: true);
      expect(g.count(Hub0812Section.waiting), 1);
      expect(g.count(Hub0812Section.upcoming), 1);
      final due = BookingModel.fromJson(_raw('c1', st: _St.codeDue));
      final v = groupHub664(<BookingModel>[waiting, up, due], isOwner: true);
      // Le jour J d'abord ; la demande sans réponse n'est pas un rendez-vous.
      expect(v.upcoming.map((b) => b.id), <String>['c1', 'u1']);
      expect(v.requestsWaiting.map((b) => b.id), <String>['w1']);
      expect(v.todo.map((b) => b.id), <String>['c1']);
    });

    test('fin du parcours : la réservation terminée ne reste plus sur l\'accueil (662)', () {
      final done = BookingModel.fromJson(_raw('f1', st: _St.done));
      // 662 — côté propriétaire aussi (owner_main_card661, autre lot du 11/12).
      expect(ownerFollowBooking661(<BookingModel>[done]), isNull);
      // 662 (Daniel 11/12 : « quand une action est finie elle reste
      // affichée ») — côté gardien / promeneur, plus jamais sur l'accueil.
      expect(providerFollowBooking661(<BookingModel>[done]), isNull);
      final later = DateTime.now().add(const Duration(days: 8));
      expect(ownerFollowBooking661(<BookingModel>[done], now: later), isNull);
      // 662 — plus de « réservation terminée » à départager avec une demande
      // en ligne : ownerFollowBooking661 ne la renvoie plus (hasFollow = false).
      expect(
          ownerMainPick661(hasTodo: false, needsSetup: false, hasFollow: false, hasOpenRequest: true),
          OwnerMain661.openRequest);
    });

    test('itinéraire : application de plans du téléphone (jamais la PawMap)', () {
      final m = BookingModel.fromJson(_raw('i1')).meeting661!;
      final ios = rdvDirectionsUris661(m, platform: TargetPlatform.iOS);
      expect(ios.first.host, 'maps.apple.com');
      final android = rdvDirectionsUris661(m, platform: TargetPlatform.android);
      expect(android.first.scheme, 'geo');
      expect(android.last.host, 'www.openstreetmap.org');
      expect(ios.last.host, 'www.openstreetmap.org');
      for (final u in <Uri>[...ios, ...android]) {
        expect(u.toString(), isNot(contains('google.com/maps')));
      }
      for (final u in <Uri>[...ios, ...android]) {
        expect(u.toString(), isNot(contains('pawmap')));
      }
      expect(rdvDialable661('+33 6 12 34 56 78'), '+33612345678');
    });

    test('vocabulaire unique dans les 9 langues (aucune clé manquante, plus de « rendu » / « Voir mon code »)', () {
      final fr = rdv661I18n['fr']!;
      for (final lang in <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
        final m = rdv661I18n[lang]!;
        for (final k in fr.keys) {
          expect(m[k], isNotNull, reason: '$lang : $k');
          expect(m[k]!.trim(), isNotEmpty, reason: '$lang : $k');
        }
        // Le paquet passe en DERNIER : ses mots priment.
        final merged = v565For(lang);
        expect(merged['v565_ho_btn_confirm_return'], m['v565_ho_btn_confirm_return']);
        expect(merged['st0912_cta_see_code'], m['st0912_cta_see_code']);
      }
      final f = v565For('fr');
      expect(f['st0912_cta_see_code'], 'Montrer mon code');
      expect(f['bh0812_a_show_code'], 'Montrer mon code');
      expect(f['bh0812_a_enter_code'], 'Saisir le code');
      expect(f['bh0812_a_confirm_return'], 'Confirmer le retour');
      expect(f['v565_ho_btn_confirm_return'], 'Confirmer le retour');
      expect(f['rdv661_p_returned'], "J'ai rendu {pet}");
      for (final k in <String>['v565_ho_btn_confirm_return', 'v565_ho_step_returned', 'handover_confirm_return',
        'v565_ho_return_now', 'v565_ho_reminder_return', 'st0912_cta_see_code']) {
        expect(f[k], isNot(matches(RegExp(r'\b[Rr]endu\b|restitution|Voir mon code'))), reason: k);
      }
      // Mêmes mots de statut entre Réservations, l'Accueil et Mes candidatures.
      expect(f['st0912_paid'], f['st0912_booking_paid']);
      expect(provPill661(ProvStep661.confirmed).key, 'st0912_booking_paid');
      expect(provPill661(ProvStep661.awaitingPayment).key, 'st0912_accepted');
      expect(provPill661(ProvStep661.codeDue).key, 'st0912_code_enter');
      expect(provPill661(ProvStep661.inProgress).key, 'st0912_in_progress');
      expect(provPill661(ProvStep661.returnToConfirm).key, 'st0912_return_wait');
      expect(provPill661(ProvStep661.done).key, 'st0912_done');
      expect(f['st0912_return_wait'], 'Retour signalé');
      expect(f['st0912_await_pay'], 'En attente de paiement');
      expect(f['st0912_to_pay'], 'À payer');
    });
  });

  // ───────────────────────── fiche « Mon rendez-vous » ─────────────────────────
  group('fiche « Mon rendez-vous »', () {
    // ⚠️ lotdSetUp touche au disque : jamais DANS un testWidgets (zone de
    // temps simulé, l'attente ne finit pas).
    setUp(() => lotdSetUp(role: 'owner'));
    tearDown(() async {
      rdvLaunchForTest661 = null;
      await Get.deleteAll(force: true);
      Get.reset();
    });

    testWidgets('propriétaire, payé : bloc en tête, Chez toi, Appeler + Écrire, pas d\'itinéraire, code « dès »', (t) async {
      _role('owner');
      await _pumpFiche(t, _raw('o1'), role: 'owner');
      expect(find.text('Mon rendez-vous'), findsOneWidget);
      expect(find.text('Accord de réservation'), findsNothing);
      expect(find.byIcon(Icons.refresh_rounded), findsNothing);
      expect(find.byKey(const ValueKey<String>('rdv661_block')), findsOneWidget);
      expect(find.text('Chez toi'), findsOneWidget);
      expect(find.text('12 rue des Lilas, 75011 Paris'), findsOneWidget);
      expect(find.text('Avec Paul'), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('rdv661_call')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('rdv661_write')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('rdv661_directions')), findsNothing);
      expect(find.byKey(const ValueKey<String>('rdv661_code_opens')), findsOneWidget);
      expect(_texts(t).where((s) => s.startsWith('Code disponible')).length, 1);
      // Le code n'est pas montré avant l'heure ; pas de bouton grisé non plus.
      expect(find.byKey(const ValueKey<String>('bh0812_code_tile')), findsNothing);
      expect(find.byKey(const ValueKey<String>('bh0812_fiche_primary')), findsNothing);
      // 672 (Daniel, 21/12 : « au-dessus ») — le bandeau du code passe EN TÊTE de la fiche, le bloc juste dessous.
      final double codeY = t.getTopLeft(find.byKey(const ValueKey<String>('rdv661_code_opens'))).dy;
      expect(codeY, lessThan(t.getTopLeft(find.byKey(const ValueKey<String>('rdv661_block'))).dy));
      expect(codeY, lessThan(120));
      expect(t.getTopLeft(find.byKey(const ValueKey<String>('rdv661_block'))).dy, lessThan(300));
      await _shot(t, 'rdv_proprio_payee_clair');
      // Appeler : le téléphone avec le numéro du promeneur.
      Uri? opened;
      rdvLaunchForTest661 = (u) async {
        opened = u;
        return true;
      };
      await t.tap(find.byKey(const ValueKey<String>('rdv661_call')));
      await t.pump();
      expect(opened.toString(), 'tel:+33798765432');
      // Référence rangée tout en bas, dans « Autres actions ».
      await t.scrollUntilVisible(find.byKey(const ValueKey<String>('rdv661_ref')), 300,
          scrollable: find.byType(Scrollable).first);
      expect(find.byKey(const ValueKey<String>('rdv661_ref')), findsOneWidget);
    });

    testWidgets('prestataire, payé : Chez Camille, Appeler + Écrire + Itinéraire (plans du téléphone)', (t) async {
      _role('walker');
      await _pumpFiche(t, _raw('p1'), role: 'walker');
      expect(find.text('Chez Camille'), findsOneWidget);
      expect(find.text('Avec Camille'), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('rdv661_call')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('rdv661_directions')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('rdv661_code_opens')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('bh0812_fiche_primary')), findsNothing);
      await _shot(t, 'rdv_prestataire_payee_clair');
      Uri? opened;
      rdvLaunchForTest661 = (u) async {
        opened = u;
        return true;
      };
      await t.tap(find.byKey(const ValueKey<String>('rdv661_directions')));
      await t.pump();
      expect(opened!.scheme, 'geo');
      expect(opened.toString(), contains('48.8589'));
    });

    testWidgets('sans meeting661 (non payé, verrou, ancien serveur) : l\'affichage d\'avant, sans erreur', (t) async {
      _role('owner');
      await _pumpFiche(t, _raw('n1', meeting: false), role: 'owner');
      expect(find.byKey(const ValueKey<String>('rdv661_block')), findsNothing);
      expect(find.byKey(const ValueKey<String>('rdv661_call')), findsNothing);
      // L'en-tête d'avant (nom + « Message ») reste.
      expect(find.byKey(const ValueKey<String>('bh0812_message')), findsOneWidget);
    });

    testWidgets('sans téléphone ni position : pas de bouton Appeler, jamais de numéro inventé', (t) async {
      _role('walker');
      final raw = _raw('n2', phones: false);
      (raw['meeting661'] as Map).remove('address');
      (raw['meeting661'] as Map).remove('lat');
      (raw['meeting661'] as Map).remove('lng');
      await _pumpFiche(t, raw, role: 'walker');
      expect(find.byKey(const ValueKey<String>('rdv661_block')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('rdv661_call')), findsNothing);
      expect(find.byKey(const ValueKey<String>('rdv661_directions')), findsNothing);
      expect(find.byKey(const ValueKey<String>('rdv661_write')), findsOneWidget);
      expect(_texts(t).any((s) => s.contains('+33')), isFalse);
    });

    // UNE action par étape : le bouton du bas, et rien dans « Suivi du service ».
    final Map<String, (String, _St, String?)> steps = <String, (String, _St, String?)>{
      'propriétaire · jour J': ('owner', _St.codeDue, 'Montrer mon code'),
      'propriétaire · pendant': ('owner', _St.inProgress, 'Suivre Rex en direct'),
      'propriétaire · retour': ('owner', _St.returned, 'Confirmer le retour'),
      'propriétaire · terminée': ('owner', _St.done, null),
      'promeneur · à venir': ('walker', _St.confirmed, null),
      'promeneur · jour J': ('walker', _St.codeDue, 'Saisir le code'),
      'promeneur · pendant': ('walker', _St.inProgress, "J'ai rendu Rex"),
      'promeneur · retour': ('walker', _St.returned, null),
      'promeneur · terminée': ('walker', _St.done, null),
    };
    const Map<String, String> shots = <String, String>{
      'propriétaire · jour J': 'rdv_proprio_jourJ_code_clair',
      'propriétaire · pendant': 'rdv_proprio_pendant_clair',
      'propriétaire · retour': 'rdv_proprio_retour_clair',
      'propriétaire · terminée': 'rdv_proprio_terminee_clair',
      'promeneur · jour J': 'rdv_prestataire_jourJ_code_clair',
      'promeneur · pendant': 'rdv_prestataire_pendant_clair',
      'promeneur · retour': 'rdv_prestataire_retour_clair',
      'promeneur · terminée': 'rdv_prestataire_terminee_clair',
    };
    steps.forEach((name, v) {
      testWidgets('une seule action : $name', (t) async {
        final (role, st, label) = v;
        _role(role);
        await _pumpFiche(t, _raw('s_${st.name}_$role', st: st), role: role);
        final bar = find.byKey(const ValueKey<String>('bh0812_fiche_primary'));
        if (label == null) {
          expect(bar, findsNothing);
        } else {
          expect(bar, findsOneWidget);
          expect(find.descendant(of: bar, matching: find.text(label)), findsOneWidget);
          // Le même geste n'apparaît nulle part ailleurs dans la fiche.
          expect(find.text(label), findsOneWidget);
          // Toujours visible sans défiler (barre du bas).
          expect(t.getBottomLeft(bar).dy, lessThanOrEqualTo(852));
        }
        // La carte « Suivi du service » n'a plus aucun bouton.
        await t.scrollUntilVisible(find.byType(ServiceConfirmationCard), 300,
            scrollable: find.byType(Scrollable).first);
        expect(
            find.descendant(of: find.byType(ServiceConfirmationCard), matching: find.byType(ElevatedButton)),
            findsNothing);
        // Plus jamais l'ancien vocabulaire.
        final all = _texts(t).join(' | ');
        expect(all, isNot(contains('Voir mon code')));
        expect(all, isNot(contains('Confirmer le rendu')));
        expect(all, isNot(contains('restitution')));
        expect(all, isNot(contains('Dec ')));
        if (role == 'owner' && st == _St.returned) {
          expect(find.byKey(const ValueKey<String>('rdv661_dispute')), findsOneWidget);
        }
        await t.scrollUntilVisible(find.byType(ServiceConfirmationCard), -2000,
            scrollable: find.byType(Scrollable).first);
        final shot = shots[name];
        if (shot != null) await _shot(t, shot);
      });
    });

    testWidgets('jour J propriétaire : le code s\'affiche en grand dans la fiche', (t) async {
      _role('owner');
      await _pumpFiche(t, _raw('c1', st: _St.codeDue), role: 'owner');
      await t.scrollUntilVisible(find.byKey(const ValueKey<String>('bh0812_code_tile')), 300,
          scrollable: find.byType(Scrollable).first);
      // 667 — un chiffre par case (maquette `Code`).
      for (int i = 0; i < 4; i++) {
        expect(find.descendant(of: find.byKey(ValueKey<String>('ho667_box_$i')), matching: find.text('5228'[i])), findsOneWidget);
      }
      await _shot(t, 'rdv_proprio_jourJ_code_tuile_clair');
    });

    testWidgets('rendez-vous sans heure : « dans la journée », jamais « 1 h » ni « 2 h avant »', (t) async {
      _role('walker');
      await _pumpFiche(t, _raw('j1', dayOnly: true), role: 'walker');
      expect(_texts(t).any((s) => s.contains('dans la journée')), isTrue);
      expect(_texts(t).any((s) => s.contains('2 h avant')), isFalse);
      final String dispo = _texts(t).where((s) => s.startsWith('Code disponible')).first;
      expect(dispo, isNot(contains('dès'))); // jour seul : le jour, sans heure
      expect(dispo, isNot(contains(' h')));
    });

    testWidgets('feuille d\'annulation : tutoiement, « Garder le rendez-vous »', (t) async {
      _role('owner');
      await _pumpFiche(t, _raw('x1'), role: 'owner');
      final cancel = find.byKey(const ValueKey<String>('bh0812_cancel'));
      await t.scrollUntilVisible(cancel, 300, scrollable: find.byType(Scrollable).first);
      await t.ensureVisible(cancel); // sinon son centre reste sous le bord bas
      await lotdSettle(t, frames: 2);
      expect(find.descendant(of: cancel, matching: find.text('Annuler le rendez-vous')), findsOneWidget);
      await t.tap(cancel);
      await lotdSettle(t, frames: 6);
      expect(find.textContaining('Tu seras remboursé'), findsOneWidget);
      expect(find.text('Garder le rendez-vous'), findsOneWidget);
      expect(_texts(t).join(' '), isNot(matches(RegExp(r'(?<![-\w])[Vv]ous\b'))));
      await t.tap(find.text('Garder le rendez-vous'));
      await lotdSettle(t, frames: 4);
    });

    // 9 langues × 320 px × texte ×1,5 : rien ne déborde, aucune clé brute.
    for (final String lang in <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
      testWidgets('320 px, texte ×1,5, $lang : aucune exception, aucune clé brute, bouton visible', (t) async {
        _role('walker');
        t.platformDispatcher.textScaleFactorTestValue = 1.5;
        addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
        await _pumpFiche(t, _raw('l_$lang', st: _St.inProgress), role: 'walker',
            width: 320, height: 640, locale: Locale(lang));
        final raw = _texts(t).where((s) => _rawKey.hasMatch(s)).toList();
        expect(raw, isEmpty, reason: raw.join(' | '));
        final bar = find.byKey(const ValueKey<String>('bh0812_fiche_primary'));
        expect(bar, findsOneWidget);
        expect(t.getBottomLeft(bar).dy, lessThanOrEqualTo(640));
        expect(find.byKey(const ValueKey<String>('rdv661_block')), findsOneWidget);
        if (lang == 'fr') await _shot(t, 'rdv_prestataire_320_texte150_clair');
        // Avant le jour J (propriétaire) : textes du code et du bloc.
        _role('owner');
        await _pumpFiche(t, _raw('lo_$lang'), role: 'owner', width: 320, height: 640, locale: Locale(lang));
        final raw2 = _texts(t).where((s) => _rawKey.hasMatch(s)).toList();
        expect(raw2, isEmpty, reason: raw2.join(' | '));
        expect(t.takeException(), isNull);
      });
    }
  });

  // ───────────────────────── Accueil et Réservations ─────────────────────────
  group('Accueil et Réservations', () {
    setUp(() => lotdSetUp(role: 'owner'));
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    Future<void> pump(WidgetTester t, Widget w, {double height = 520}) async {
      lotdPhone(t, height: height);
      await t.pumpWidget(RepaintBoundary(
        key: _kShot,
        child: lotdApp(Scaffold(
          body: Padding(padding: const EdgeInsets.all(20), child: SingleChildScrollView(child: w)),
        )),
      ));
      await lotdSettle(t, frames: 4);
      expect(t.takeException(), isNull);
    }

    testWidgets('accueil propriétaire, payé : « Voir le rendez-vous » + « Code disponible … »', (t) async {
      final b = BookingModel.fromJson(_raw('h1'));
      await pump(t, FollowCard661(booking: b, role: 'owner'));
      expect(find.text('Réservation confirmée'), findsWidgets);
      expect(find.text('Voir le rendez-vous'), findsOneWidget);
      expect(find.textContaining('Code disponible'), findsOneWidget);
      await _shot(t, 'rdv_accueil_proprio_payee_clair');
    });

    testWidgets('accueil propriétaire, pendant : « Suivre Rex en direct »', (t) async {
      final b = BookingModel.fromJson(_raw('h2', st: _St.inProgress));
      await pump(t, FollowCard661(booking: b, role: 'owner'));
      expect(find.text('Suivre Rex en direct'), findsOneWidget);
      await _shot(t, 'rdv_accueil_proprio_pendant_clair');
    });

    testWidgets('accueil propriétaire, terminée : « Laisser un avis » + « Voir le reçu »', (t) async {
      final b = BookingModel.fromJson(_raw('h3', st: _St.done));
      await pump(t, FollowCard661(booking: b, role: 'owner'));
      expect(find.text('Laisser un avis'), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('rdv661_home_receipt')), findsOneWidget);
      await _shot(t, 'rdv_accueil_proprio_terminee_clair');
    });

    testWidgets('accueil prestataire : payé → « Voir le rendez-vous » ; terminée → « Suivre mon versement »', (t) async {
      final paid = BookingModel.fromJson(_raw('h4'));
      expect(providerFollowBooking661(<BookingModel>[paid]), same(paid));
      await pump(t, FollowCard661(booking: paid, role: 'walker'));
      expect(find.text('Voir le rendez-vous'), findsOneWidget);
      expect(find.text('Réservation confirmée'), findsWidgets);
      await _shot(t, 'rdv_accueil_prestataire_payee_clair');
      final done = BookingModel.fromJson(_raw('h5', st: _St.done));
      // 662 (Daniel 11/12) — une réservation terminée ne revient plus sur
      // l'accueil prestataire ; la carte reste possible ailleurs (Réservations).
      expect(providerFollowBooking661(<BookingModel>[done]), isNull);
      await pump(t, FollowCard661(booking: done, role: 'walker'));
      expect(find.text('Suivre mon versement'), findsOneWidget);
      await _shot(t, 'rdv_accueil_prestataire_terminee_clair');
    });

    testWidgets('Réservations : carte « À venir » avec l\'heure du code, carte terminée avec reçu / versement', (t) async {
      final up = BookingModel.fromJson(_raw('r1'));
      await pump(t, BookingHubCard0812(booking: up, role: 'owner', accent: Colors.deepOrange, openDetail: (_) {}),
          height: 600);
      expect(find.byKey(const ValueKey<String>('rdv661_card_code_r1')), findsOneWidget);
      await _shot(t, 'rdv_reservations_a_venir_clair');
      final done = BookingModel.fromJson(_raw('r2', st: _St.done));
      await pump(t, BookingHubCard0812(booking: done, role: 'owner', accent: Colors.deepOrange, openDetail: (_) {}),
          height: 600);
      expect(find.text('Laisser un avis'), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('rdv661_receipt_r2')), findsOneWidget);
      await pump(t, BookingHubCard0812(booking: done, role: 'walker', accent: Colors.green, openDetail: (_) {}),
          height: 600);
      expect(find.text('Suivre mon versement'), findsOneWidget);
      final prog = BookingModel.fromJson(_raw('r3', st: _St.inProgress));
      await pump(t, BookingHubCard0812(booking: prog, role: 'walker', accent: Colors.green, openDetail: (_) {}),
          height: 600);
      expect(find.text("J'ai rendu Rex"), findsOneWidget);
      expect(find.text('Confirmer le retour'), findsNothing);
    });
  });
}
