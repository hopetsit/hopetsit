// 663 (PAM, passe AFFICHAGE après le contrôle de ZOE du 12/12/2026) — défaut G3 :
// « l'accueil du prestataire n'est pas rafraîchi après le paiement ».
//
// Vu par ZOE (sim/182, sim/183, and/a15, and/a16) : plus de 40 s après le paiement, l'en-tête garde « Camille a
// retenu ta candidature ! Paiement attendu » pendant que la carte dit « saisis le code » ; « 1 demande près de chez
// toi » et la carte « Autour de moi » restent pour une demande déjà attribuée et payée. Seul le geste « tirer »
// les corrigeait.
//
// Ce fichier rejoue :
//   A. le service : un événement de dossier relit TOUT DE SUITE, puis une seconde fois (le serveur a fini d'écrire),
//      le tout en moins de 3 s ; push + prise = une seule passe ; accueil pas affiché = relu en y revenant ;
//      un message de chat n'est pas un événement de dossier ;
//   B. la règle pure « paiement attendu » recoupée avec les réservations ;
//   C. le VRAI accueil du promeneur (faux serveur) : après le paiement, l'en-tête, le bandeau et la liste
//      changent seuls, sans tirer, en moins de 3 s — y compris quand la première lecture rend encore l'ancien état ;
//   D. le branchement (lu dans le source) : push hors chat, prise, reconnexion, retour au premier plan.
// Données fictives (zone test en pleine mer, aucun vrai compte).
import 'dart:io';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:http/http.dart' as http;
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/controllers/notifications_controller.dart' show homeWorkType663;
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/services/home_alerts663.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/utils/apply_distance617.dart';
import 'package:hopetsit/utils/home_priority663.dart';
import 'package:hopetsit/utils/map_ui_state.dart' show currentMainTab, navWrapperMounted;
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/views/pet_owner/home/home_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/views/pet_sitter/home/sitter_homescreen.dart';
import 'package:hopetsit/views/pet_sitter/widgets/short_post_card655.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';
import 'package:hopetsit/widgets/todo_card661.dart';

import 'cand655_harness.dart';
import 'lotd_harness.dart';
import 'raffine661_harness.dart';
import 'zoe676i_dates.dart';

const double kLat = -35.2;
const double kLng = -30.4;
({double lat, double lng}) eastKm(double km) =>
    (lat: kLat, lng: kLng + km / (111.32 * math.cos(kLat * math.pi / 180)));

String _iso(DateTime d) => d.toUtc().toIso8601String();

Map<String, dynamic> _postJson(String id, {required DateTime start, double km = 5}) {
  final p = eastKm(km);
  return <String, dynamic>{
    'id': id,
    'postType': 'request',
    'body': 'Annonce $id',
    'startDate': _iso(start),
    'endDate': _iso(start.add(const Duration(minutes: 60))),
    'walkDurationMinutes': 60,
    'serviceTypes': <String>['dog_walking'],
    'budget': 6,
    'budgetCurrency': 'EUR',
    'ownerPriceFixed': true,
    'dayOnly': false,
    'location': <String, dynamic>{'city': 'Zone test', 'lat': p.lat, 'lng': p.lng},
    'createdAt': _iso(DateTime.now().subtract(const Duration(minutes: 10))),
    'owner': <String, dynamic>{'id': 'o-$id', 'name': 'Camille Essai', 'email': '', 'avatar': ''},
    'pets': <dynamic>[<String, dynamic>{'id': 'pet-$id', 'petName': 'Rex', 'category': 'dog'}],
    'petIds': <String>['pet-$id'],
  };
}

/// Ma candidature sur [postId] : retenue, réservation [pay] (pending = paiement attendu, paid = payée).
Map<String, dynamic> _myApp(String postId, {String status = 'accepted', String pay = 'pending'}) => <String, dynamic>{
      'id': 'app-$postId',
      'status': status,
      'postId': postId,
      'serviceType': 'dog_walking',
      'petName': 'Rex',
      'owner': <String, dynamic>{'id': 'o-$postId', 'name': 'Camille Essai'},
      if (status == 'accepted')
        'bookingId': <String, dynamic>{
          'id': 'bk-$postId',
          'status': pay == 'paid' ? 'paid' : 'agreed',
          'paymentStatus': pay,
        },
    };

MyApplication651 _app(String postId, {String pay = 'pending', String bookingStatus = 'agreed'}) => MyApplication651(
      id: 'app-$postId',
      ownerName: 'Camille Essai',
      petName: 'Rex',
      serviceType: 'dog_walking',
      status: 'accepted',
      dates: '',
      postId: postId,
      bookingId: 'bk-$postId',
      bookingStatus: bookingStatus,
      bookingPaymentStatus: pay,
    );

BookingModel _booking(String postId, {String status = 'agreed', String pay = 'pending'}) =>
    BookingModel.fromJson(<String, dynamic>{
      'id': 'bk-$postId',
      'status': status,
      'paymentStatus': pay,
      'date': _iso(DateTime(2026, 12, 27, 10)),
      'timeSlot': '10:00',
      'petName': 'Rex',
      'serviceType': 'dog_walking',
      'sitter': <String, dynamic>{'id': 'u-test', 'name': 'Paul Essai'},
      'owner': <String, dynamic>{'id': 'o-$postId', 'name': 'Camille Essai'},
      'totalAmount': 8,
    });

String _src(String rel) => File(rel).readAsStringSync();

void main() {
  setUpAll(() async {
    await initializeDateFormatting();
    await raffine661LoadFonts();
  });

  // ═══════════════════════════ A. LE SERVICE ═══════════════════════════
  group('G3-A — un événement de dossier relit tout de suite, puis confirme, en moins de 3 s', () {
    late List<String> events;
    late bool shown;

    setUp(() {
      Perf657.debugReset();
      HomeAlerts663.resetForTest();
      navWrapperMounted.value = false;
      currentMainTab.value = 0;
      events = <String>[];
      shown = true;
      HomeAlerts663.fetchForTest = (String path, Map<String, dynamic>? q) async => <String, dynamic>{};
      HomeAlerts663.bellForTest = () async => false;
      HomeAlerts663.reloadWorkForTest = (String role) async {};
      HomeAlerts663.reloadFeedForTest = () async {};
      HomeAlerts663.chatBadgeForTest = () {};
      HomeAlerts663.knownPostIdsForTest = () => <String>{};
      HomeAlerts663.readOpenedForTest = () => <String, int>{};
      HomeAlerts663.writeOpenedForTest = (_) {};
      HomeAlerts663.reloadEventForTest = (String role) async => events.add(role);
      HomeAlerts663.homeShownForTest = () => shown;
    });
    tearDown(() {
      HomeAlerts663.resetForTest();
      Perf657.debugReset();
      currentMainTab.value = 0;
    });

    test('sans accueil monté : rien', () async {
      HomeAlerts663.work('booking_paid');
      await Future<void>.delayed(HomeAlerts663.confirmDelay + const Duration(milliseconds: 200));
      expect(HomeAlerts663.workRev.value, 0);
      expect(events, isEmpty);
    });

    test('réservation payée : passe immédiate (même instant), seconde passe à 1,5 s — le tout sous 3 s', () async {
      HomeAlerts663.attach('walker');
      await HomeAlerts663.settle();
      final sw = Stopwatch()..start();
      HomeAlerts663.work('booking_paid');
      // Tout de suite : aucune attente de l'écart « anti-rafale » de 4 s des alertes.
      expect(HomeAlerts663.workRev.value, 1, reason: 'les accueils sont prévenus dans le même instant');
      expect(events, <String>['walker'], reason: 'candidatures et réservations relues dans le même instant');
      await Future<void>.delayed(HomeAlerts663.confirmDelay + const Duration(milliseconds: 250));
      expect(HomeAlerts663.workRev.value, 2, reason: 'seconde passe : le serveur a fini d\'écrire');
      expect(events, <String>['walker', 'walker']);
      expect(sw.elapsed, lessThan(const Duration(seconds: 3)));
      expect(HomeAlerts663.confirmDelay + const Duration(seconds: 1), lessThan(const Duration(seconds: 3)),
          reason: 'même avec 1 s de réseau, la seconde lecture finit avant 3 s');
      await Future<void>.delayed(const Duration(seconds: 2));
      expect(HomeAlerts663.workRev.value, 2, reason: 'pas de troisième passe');
      HomeAlerts663.detach();
    }, timeout: const Timeout(Duration(seconds: 30)));

    test('push + prise pour le même événement : UNE passe immédiate et UNE confirmation, pas quatre', () async {
      HomeAlerts663.attach('owner');
      await HomeAlerts663.settle();
      HomeAlerts663.work('push');
      await Future<void>.delayed(const Duration(milliseconds: 150));
      HomeAlerts663.work('application_new');
      await Future<void>.delayed(const Duration(milliseconds: 150));
      HomeAlerts663.work('socket');
      expect(HomeAlerts663.works, 1);
      await Future<void>.delayed(HomeAlerts663.confirmDelay + const Duration(milliseconds: 300));
      expect(HomeAlerts663.works, 2);
      expect(events, <String>['owner', 'owner']);
      HomeAlerts663.detach();
    }, timeout: const Timeout(Duration(seconds: 30)));

    test('accueil pas affiché (autre onglet) : aucune lecture ; en revenant sur l\'accueil, tout est relu', () async {
      HomeAlerts663.attach('walker');
      await HomeAlerts663.settle();
      shown = false;
      currentMainTab.value = 3;
      HomeAlerts663.work('booking_paid');
      await Future<void>.delayed(HomeAlerts663.confirmDelay + const Duration(milliseconds: 200));
      expect(HomeAlerts663.workRev.value, 0);
      expect(events, isEmpty);
      shown = true;
      currentMainTab.value = 0; // retour sur l'onglet Accueil
      await Future<void>.delayed(const Duration(milliseconds: 50));
      expect(HomeAlerts663.workRev.value, 1);
      expect(events, <String>['walker']);
      HomeAlerts663.detach();
    }, timeout: const Timeout(Duration(seconds: 30)));

    test('retour au premier plan : l\'état local des accueils est relu tout de suite (et confirmé)', () async {
      HomeAlerts663.attach('walker');
      await HomeAlerts663.settle();
      Perf657.onLifecycle(AppLifecycleState.paused);
      Perf657.onLifecycle(AppLifecycleState.resumed);
      expect(HomeAlerts663.workRev.value, 1);
      expect(events, isEmpty, reason: 'les contrôleurs partagés sont relus par la lecture « resume » existante');
      await Future<void>.delayed(HomeAlerts663.confirmDelay + const Duration(milliseconds: 250));
      expect(HomeAlerts663.workRev.value, 2, reason: 'au réveil la première connexion échoue souvent : seconde passe');
      HomeAlerts663.detach();
    }, timeout: const Timeout(Duration(seconds: 30)));

    test('geste de la personne (fiche fermée) : une passe, sans confirmation', () async {
      HomeAlerts663.attach('walker');
      await HomeAlerts663.settle();
      HomeAlerts663.ping('action');
      expect(HomeAlerts663.workRev.value, 1);
      await Future<void>.delayed(HomeAlerts663.confirmDelay + const Duration(milliseconds: 250));
      expect(HomeAlerts663.workRev.value, 1);
      HomeAlerts663.detach();
    }, timeout: const Timeout(Duration(seconds: 30)));

    test('cloche qui a bougé à la minuterie (ni push ni prise) : l\'état local est relu aussi', () async {
      HomeAlerts663.attach('walker');
      await HomeAlerts663.settle();
      await Future<void>.delayed(HomeAlerts663.minGap);
      HomeAlerts663.bellForTest = () async => true;
      HomeAlerts663.ping('timer');
      await HomeAlerts663.settle();
      expect(HomeAlerts663.workRev.value, 1);
      HomeAlerts663.detach();
    }, timeout: const Timeout(Duration(seconds: 30)));

    test('types : tout événement de dossier compte ; un message de chat ou le recalage du badge, non', () {
      for (final String t in <String>[
        'application_accepted',
        'application_new',
        'application_pricing_updated',
        'price_offer_received',
        'price_offer_accepted',
        'price_offer_declined',
        'booking_paid',
        'PAYMENT_SUCCESS',
        'booking_cancelled',
        'new_request_nearby',
        'service_started',
        '',
      ]) {
        expect(homeWorkType663(t), isTrue, reason: t);
      }
      for (final String t in <String>['new_message', 'NEW_MESSAGE', 'message', 'message_new', 'badge_sync']) {
        expect(homeWorkType663(t), isFalse, reason: t);
      }
      expect(homeWorkType663(null), isTrue);
    });
  });

  // ═══════════════════════════ B. RÈGLE PURE ═══════════════════════════
  group('G3-B — « paiement attendu » recoupé avec les réservations', () {
    const Map<String, String> chosen = <String, String>{'p9': 'Camille'};

    test('rien de neuf : la candidature retenue attend toujours le paiement', () {
      expect(chosenStillAwaitingPay663(chosen: chosen), chosen);
      expect(
        chosenStillAwaitingPay663(chosen: chosen, apps: <MyApplication651>[_app('p9')], bookings: <BookingModel>[_booking('p9')]),
        chosen,
      );
    });

    test('la liste des réservations dit « payée » : plus de « Paiement attendu », même si mes candidatures datent', () {
      expect(
        chosenStillAwaitingPay663(
          chosen: chosen,
          apps: <MyApplication651>[_app('p9')], // encore « pending » : lecture d'avant le paiement
          bookings: <BookingModel>[_booking('p9', status: 'paid', pay: 'paid')],
        ),
        isEmpty,
      );
    });

    test('mes candidatures disent « payée » : pareil, même sans la liste des réservations', () {
      expect(chosenStillAwaitingPay663(chosen: chosen, apps: <MyApplication651>[_app('p9', pay: 'paid')]), isEmpty);
    });

    test('annulée, refusée, expirée, remboursée, terminée : n\'attend plus de paiement', () {
      for (final String st in <String>['cancelled', 'rejected', 'expired', 'refunded', 'completed']) {
        expect(
          chosenStillAwaitingPay663(chosen: chosen, apps: <MyApplication651>[_app('p9', bookingStatus: st)]),
          isEmpty,
          reason: st,
        );
      }
    });

    test('deux candidatures retenues, une seule payée : l\'autre reste annoncée', () {
      final out = chosenStillAwaitingPay663(
        chosen: const <String, String>{'p9': 'Camille', 'p8': 'Olivier'},
        apps: <MyApplication651>[_app('p9', pay: 'paid'), _app('p8')],
      );
      expect(out, <String, String>{'p8': 'Olivier'});
    });
  });

  // ═══════════════════════════ C. VRAI ACCUEIL DU PROMENEUR ═══════════════════════════
  group('G3-C — vrai accueil du promeneur : après le paiement, tout change seul, sans tirer, sous 3 s', () {
    late List<Map<String, dynamic>> posts;
    late List<Map<String, dynamic>> myApps;
    late int appsReads;
    late int feedReads;

    /// Réponses « en retard » : les N premières lectures de mes candidatures rendent encore [staleApps].
    late int staleReads;
    late List<Map<String, dynamic>> staleApps;

    setUp(() async {
      await lotdSetUp(role: 'walker');
      await initializeDateFormatting('fr');
      await GetStorage().write(StorageKeys.userProfile, <String, dynamic>{
        'id': 'u-test',
        '_id': 'u-test',
        'name': 'Paul Essai',
        'email': 'paul@example.test',
        'role': 'walker',
        'city': 'Zone test',
        'location': <String, dynamic>{'city': 'Zone test', 'country': 'Test', 'lat': kLat, 'lng': kLng},
      });
      Perf657.debugReset();
      HomeAlerts663.resetForTest();
      resetApplyMaxKm663ForTests();
      ShortPosts655.reset();
      navWrapperMounted.value = false;
      currentMainTab.value = 0;
      posts = <Map<String, dynamic>>[];
      myApps = <Map<String, dynamic>>[];
      appsReads = 0;
      feedReads = 0;
      staleReads = 0;
      staleApps = <Map<String, dynamic>>[];
      lotdResponder = (http.Request req) {
        final p = req.url.path;
        if (p.endsWith('/applications/my')) {
          appsReads++;
          if (staleReads > 0) {
            staleReads--;
            return <String, dynamic>{'applications': staleApps};
          }
          return <String, dynamic>{'applications': myApps};
        }
        if (p.endsWith('/posts/requests')) {
          feedReads++;
          return <String, dynamic>{'posts': posts, 'applyMaxKm': 250};
        }
        if (p.endsWith('/pawsignals0912/new-requests')) {
          return <String, dynamic>{'hours': 24, 'requests': <dynamic>[], 'open': true, 'radiusKm': 250};
        }
        if (p.endsWith('/home663/unread')) return <String, dynamic>{'on': true, 'items': <dynamic>[]};
        return <String, dynamic>{};
      };
    });
    tearDown(() async {
      HomeAlerts663.resetForTest();
      Perf657.debugReset();
      ShortPosts655.reset();
      await Get.deleteAll(force: true);
      Get.reset();
    });

    Future<void> open(WidgetTester tester) async {
      lotdPhone(tester, width: 393, height: 1200);
      await tester.pumpWidget(lotdApp(const SitterHomescreen()));
      await lotdSettle(tester, frames: 8);
      await tester.pump(HomeAlerts663.minGap + const Duration(milliseconds: 500));
      await lotdSettle(tester, frames: 6);
    }

    /// Laisse passer [d] par pas de 100 ms (le temps simulé du test), sans aucun geste.
    Future<void> wait(WidgetTester tester, Duration d) async {
      for (int ms = 0; ms < d.inMilliseconds; ms += 100) {
        await tester.pump(const Duration(milliseconds: 100));
      }
    }

    testWidgets('en-tête : « Camille a retenu ta candidature ! » → le paiement arrive → l\'en-tête change seul', (tester) async {
      myApps = <Map<String, dynamic>>[_myApp('p9')];
      await open(tester);
      expect(tester.takeException(), isNull);
      expect(find.text('Camille a retenu ta candidature !'), findsOneWidget);
      expect(find.textContaining('Paiement attendu'), findsWidgets);

      // Le propriétaire paie : le serveur change, la notification « réservation payée » arrive (push ou prise).
      myApps = <Map<String, dynamic>>[_myApp('p9', pay: 'paid')];
      final int before = appsReads;
      HomeAlerts663.work('booking_paid');
      await wait(tester, const Duration(milliseconds: 600));
      expect(appsReads, greaterThan(before), reason: 'mes candidatures sont relues sans geste');
      expect(find.text('Camille a retenu ta candidature !'), findsNothing,
          reason: 'moins d\'une seconde après l\'événement, sans tirer l\'écran');
      expect(find.textContaining('Paiement attendu'), findsNothing);
      expect(find.text('Pas de demande en attente'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('le serveur prévient AVANT d\'avoir fini d\'écrire : la seconde passe corrige, sous 3 s', (tester) async {
      myApps = <Map<String, dynamic>>[_myApp('p9')];
      await open(tester);
      expect(find.text('Camille a retenu ta candidature !'), findsOneWidget);

      staleApps = <Map<String, dynamic>>[_myApp('p9')]; // la 1re lecture rend encore « paiement attendu »
      staleReads = 1;
      myApps = <Map<String, dynamic>>[_myApp('p9', pay: 'paid')];
      HomeAlerts663.work('booking_paid');
      await wait(tester, const Duration(milliseconds: 600));
      expect(find.text('Camille a retenu ta candidature !'), findsOneWidget, reason: 'la 1re lecture était en avance');
      await wait(tester, const Duration(milliseconds: 1900)); // 2,5 s après l'événement
      expect(find.text('Camille a retenu ta candidature !'), findsNothing, reason: 'corrigé à la seconde passe, < 3 s');
      expect(find.text('Pas de demande en attente'), findsOneWidget);
    });

    testWidgets('demande attribuée et payée : « 1 demande près de chez toi » et la carte « Autour de moi » partent seules', (tester) async {
      final DateTime start = DateTime.now().add(const Duration(hours: 2));
      posts = <Map<String, dynamic>>[_postJson('p9', start: start)];
      myApps = <Map<String, dynamic>>[_myApp('p9', status: 'pending')];
      await open(tester);
      expect(tester.takeException(), isNull);
      expect(find.text('Tu as postulé'), findsOneWidget);
      expect(find.byType(ShortPostCard655), findsOneWidget);

      // Le propriétaire me choisit puis paie : la demande sort du fil du serveur (les routes rendent 0).
      posts = <Map<String, dynamic>>[];
      myApps = <Map<String, dynamic>>[_myApp('p9', pay: 'paid')];
      final int before = feedReads;
      HomeAlerts663.work('booking_paid');
      await wait(tester, const Duration(milliseconds: 800));
      expect(feedReads, greaterThan(before), reason: 'le fil « Autour de moi » est relu sans geste');
      expect(find.byType(ShortPostCard655), findsNothing);
      expect(find.text('1 demande près de chez toi'), findsNothing);
      expect(find.text('Tu as postulé'), findsNothing);
      expect(find.text('Pas de demande en attente'), findsOneWidget);
    });

    testWidgets('fil encore ancien (lecture en échec) : une demande où je suis retenu n\'est jamais comptée « à proposer »', (tester) async {
      final DateTime start = DateTime.now().add(const Duration(hours: 2));
      posts = <Map<String, dynamic>>[_postJson('p9', start: start)]; // le fil rend encore la demande
      myApps = <Map<String, dynamic>>[_myApp('p9', pay: 'paid')]; // … alors qu'elle est à moi, et payée
      await open(tester);
      expect(tester.takeException(), isNull);
      expect(find.text('1 demande près de chez toi'), findsNothing,
          reason: 'avant : ma candidature n\'étant plus « en attente », la demande était comptée ouverte');
      expect(find.text('Pas de demande en attente'), findsOneWidget);
    });

    testWidgets('retour au premier plan : candidatures et fil relus sans geste', (tester) async {
      myApps = <Map<String, dynamic>>[_myApp('p9')];
      await open(tester);
      expect(find.text('Camille a retenu ta candidature !'), findsOneWidget);
      myApps = <Map<String, dynamic>>[_myApp('p9', pay: 'paid')];
      final int feedBefore = feedReads;
      Perf657.onLifecycle(AppLifecycleState.paused);
      await tester.pump(const Duration(seconds: 5));
      Perf657.onLifecycle(AppLifecycleState.resumed);
      await wait(tester, const Duration(milliseconds: 800));
      expect(find.text('Camille a retenu ta candidature !'), findsNothing);
      expect(feedReads, greaterThan(feedBefore));
    });
  });

  // ═══════════════════════════ C2. VRAI ACCUEIL DU PROPRIÉTAIRE ═══════════════════════════
  group('G3-C2 — vrai accueil du propriétaire : la carte se met à jour seule', () {
    late List<Map<String, dynamic>> apps;
    late int appsReads;

    Map<String, dynamic> appJson(String id, String name, {String? offerStatus}) => <String, dynamic>{
          'id': id,
          'postId': 'p2',
          'status': 'pending',
          'petName': 'Rex',
          'startDate': jour676i(aVenir676i(jours: 5)), // 676 — une garde finie n'est plus annoncée
          'endDate': jour676i(aVenir676i(jours: 8)),
          'createdAt': _iso(DateTime.now()),
          'description': '',
          'sitter': <String, dynamic>{'id': 's-$id', 'name': name, 'currency': 'EUR', 'rating': 0, 'reviewsCount': 0},
          'pricing': <String, dynamic>{'totalPrice': 96, 'appliedRate': 30, 'unit': 'day', 'currency': 'EUR'},
          if (offerStatus != null)
            'priceOffer2211View': <String, dynamic>{'status': offerStatus, 'amount': 80, 'currency': 'EUR'},
        };

    setUp(() async {
      await lotdSetUp(role: 'owner');
      await initializeDateFormatting('fr');
      Perf657.debugReset();
      HomeAlerts663.resetForTest();
      Flags644.reset();
      installFakeCandMap655();
      ownerReach655.clear();
      ownerReachLoaded655.value = false;
      ownerReachSummary655.value = null;
      navWrapperMounted.value = false;
      currentMainTab.value = 0;
      apps = <Map<String, dynamic>>[];
      appsReads = 0;
      lotdResponder = (http.Request req) {
        final p = req.url.path;
        if (p.endsWith('/users/me/profile')) {
          return <String, dynamic>{
            'profile': <String, dynamic>{'id': 'u-test', 'name': 'Camille Durand', 'email': 'camille@example.test', 'city': 'Zone test'},
          };
        }
        if (p.endsWith('/home663/unread')) return <String, dynamic>{'on': true, 'items': <dynamic>[]};
        if (p.endsWith('/applications/my')) {
          appsReads++;
          return <String, dynamic>{'applications': apps};
        }
        if (p.endsWith('/bookings/my')) return <String, dynamic>{'bookings': <dynamic>[]};
        if (p.endsWith('/pets/me')) {
          return <String, dynamic>{
            'pets': <dynamic>[<String, dynamic>{'id': 'pet1', '_id': 'pet1', 'petName': 'Rex', 'category': 'dog'}],
          };
        }
        if (p.endsWith('/supply/city')) return <String, dynamic>{'sitters': 18, 'walkers': 9, 'total': 27};
        return <String, dynamic>{
          'posts': <dynamic>[], 'sitters': <dynamic>[], 'walkers': <dynamic>[], 'blocks': <dynamic>[],
          'notifications': <dynamic>[], 'conversations': <dynamic>[], 'count': 0,
        };
      };
    });
    tearDown(() async {
      HomeAlerts663.resetForTest();
      Perf657.debugReset();
      Flags644.reset();
      ownerReach655.clear();
      ownerReachLoaded655.value = false;
      ownerReachSummary655.value = null;
      await Get.deleteAll(force: true);
      Get.reset();
    });

    Future<void> open(WidgetTester tester) async {
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(const HomeScreen()));
      await loadOwnerReach655();
      await tester.pump(const Duration(seconds: 7)); // délai GPS (sans plugin)
      await lotdSettle(tester, frames: 8);
      // Hors de l'écart « anti-rafale » des alertes : seul l'événement de dossier agit dans ce test.
      await tester.pump(HomeAlerts663.minGap + const Duration(milliseconds: 500));
    }

    Future<void> wait(WidgetTester tester, Duration d) async {
      for (int ms = 0; ms < d.inMilliseconds; ms += 100) {
        await tester.pump(const Duration(milliseconds: 100));
      }
    }

    testWidgets('une candidature arrive (push ou prise) : « Un candidat t\'attend » en moins d\'une seconde, sans tirer', (tester) async {
      await open(tester);
      expect(find.byType(TodoCard661), findsNothing);
      apps = <Map<String, dynamic>>[appJson('c1', 'Inès Petit')];
      final int before = appsReads;
      HomeAlerts663.work('application_new');
      await wait(tester, const Duration(milliseconds: 800));
      expect(appsReads, greaterThan(before));
      expect(find.text('Un candidat t\'attend : Inès'), findsOneWidget);
      expect(tester.takeException(), isNull);
    }, timeout: const Timeout(Duration(seconds: 60)));

    testWidgets('« Ton prix est accepté » : la carte quitte « En attente de la réponse de Paul » toute seule', (tester) async {
      apps = <Map<String, dynamic>>[appJson('c1', 'Paul Martin', offerStatus: 'pending')];
      await open(tester);
      expect(find.textContaining('En attente de la réponse de Paul'), findsWidgets);
      // Le promeneur accepte le prix : notification « prix accepté » reçue app ouverte.
      apps = <Map<String, dynamic>>[appJson('c1', 'Paul Martin', offerStatus: 'accepted')];
      HomeAlerts663.work('price_offer_accepted');
      await wait(tester, const Duration(milliseconds: 800));
      expect(find.textContaining('En attente de la réponse de Paul'), findsNothing,
          reason: 'la carte a changé sans geste, moins d\'une seconde après l\'événement');
      expect(find.byType(TodoCard661), findsOneWidget, reason: 'il lui reste à choisir / payer : la carte « À faire » est là');
      expect(tester.takeException(), isNull);
    }, timeout: const Timeout(Duration(seconds: 60)));
  });

  // ═══════════════════════════ D. BRANCHEMENT ═══════════════════════════
  group('G3-D — points d\'entrée (lus dans le source)', () {
    final String nc = _src('lib/controllers/notifications_controller.dart');

    test('prise temps réel : notification.new hors chat → HomeAlerts663.work, avant les sorties « déjà vue »', () {
      final int work = nc.indexOf('if (homeWorkType663(map[\'type\'])) HomeAlerts663.work(');
      final int dupe = nc.indexOf('if (_markSeenOrDupe(map)) {');
      expect(work, greaterThan(0));
      expect(dupe, greaterThan(work), reason: 'une notification déjà comptée par le push reste un événement');
    });

    test('push hors chat reçu app ouverte (bumpUnreadCountImmediate) et prise revenue → HomeAlerts663.work', () {
      expect(RegExp(r"void bumpUnreadCountImmediate\(\) \{[\s\S]{0,400}HomeAlerts663\.work\('push'\)").hasMatch(nc), isTrue);
      expect(RegExp(r"void _onSocketConnected\(\) \{[\s\S]{0,400}HomeAlerts663\.work\('socket'\)").hasMatch(nc), isTrue);
      final String push = _src('lib/services/push_notification_service.dart');
      expect(RegExp(r"if \(!chatTypes\.contains\(rawType\)\) \{\s*nc\.bumpUnreadCountImmediate\(\);").hasMatch(push), isTrue,
          reason: 'le push appelle ce compteur pour tout type hors chat');
    });

    test('l\'accueil du prestataire s\'abonne à workRev et relit candidatures + fil ; il se désabonne', () {
      final String home = _src('lib/views/pet_sitter/home/sitter_homescreen.dart');
      expect(home, contains('ever<int>(HomeAlerts663.workRev, (_) => reloadOnWork663())'));
      expect(home, contains('_workWorker663?.dispose()'));
      expect(RegExp(r'void reloadOnWork663\(\) \{[\s\S]{0,500}_loadPendingApplications\(\)[\s\S]{0,300}loadReservationRequests\(\)')
          .hasMatch(home), isTrue);
    });
  });
}
