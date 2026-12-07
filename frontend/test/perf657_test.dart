// 657 — LOT « vitesse, réseau, connexion » : tests unitaires.
//   1. ApiClient : lectures identiques partagées (comptées avec un faux
//      client), jamais après une écriture ; PERF657=off = 656.
//   2. Réveil de l'app : lecture en vol abandonnée et relancée, écriture
//      jamais relancée, client neuf après une longue mise en veille.
//   3. Réservations : une relecture de confort par tranche.
//   4. Bandeau d'erreur tu juste après un retour au premier plan.
//   5. Cause d'un échec de connexion Apple / Google.
//   6. Android : mise à jour souple (décision + installation en arrière-plan).
//   7. PawMap : démarrage différé, zone visible, vignettes.
//   8. Vidéo de l'animal : envoi direct, repli, limites, annulation.
//   9. Textes : 9 langues, mêmes clés.
import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sign_in_with_apple/sign_in_with_apple.dart';

import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/controllers/bookings_refresh657.dart';
import 'package:hopetsit/controllers/posts_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/localization/v565/perf657_i18n.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/repositories/pet_repository.dart';
import 'package:hopetsit/repositories/post_repository.dart';
import 'package:hopetsit/services/app_update_service.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/services/pet_video_upload657.dart';
import 'package:hopetsit/services/signin_cause657.dart';
import 'package:hopetsit/utils/map_ui_state.dart';
import 'package:hopetsit/views/map/pawmap_start657.dart';
import 'package:hopetsit/views/map/widgets/pawmap_pins.dart';
import 'package:hopetsit/views/pet_owner/pet_profile/pet_gallery_screen.dart';

import 'lotd_harness.dart';

http.Response _ok([Map<String, dynamic> body = const <String, dynamic>{'ok': true}]) =>
    http.Response(jsonEncode(body), 200,
        headers: <String, String>{'content-type': 'application/json'});

/// Faux client : compte les requêtes ; chaque réponse attend [gate] si donné.
class _Fake {
  final List<String> calls = <String>[];
  Completer<void>? gate;
  http.Response Function(http.Request req)? answer;
  Object? Function(http.Request req, int n)? fail;

  http.Client client() => MockClient((http.Request req) async {
        calls.add('${req.method} ${req.url.path.replaceFirst('/api/v1', '')}'
            '${req.url.query.isEmpty ? '' : '?${req.url.query}'}');
        final n = calls.length;
        final g = gate;
        if (g != null) await g.future;
        final err = fail?.call(req, n);
        if (err != null) throw err;
        return answer?.call(req) ?? _ok();
      });
}

DateTime _t0 = DateTime(2026, 12, 7, 12);

void _clock(Duration d) => Perf657.clock = () => _t0.add(d);

void main() {
  setUp(() async {
    await lotdSetUp(role: 'owner');
    Perf657.debugReset();
    Perf657.debugEnabled = true;
    _clock(Duration.zero);
  });
  tearDown(Perf657.debugReset);

  ApiClient api(_Fake f, {http.Client Function()? newClient}) => ApiClient(
      httpClient: f.client(),
      storage: Get.find<GetStorage>(),
      newClient: newClient);

  group('1. lectures identiques', () {
    test('deux GET identiques EN VOL → une seule requête, même réponse',
        () async {
      final f = _Fake()..gate = Completer<void>();
      final a = api(f);
      final r1 = a.get('/bookings/my', requiresAuth: true);
      final r2 = a.get('/bookings/my', requiresAuth: true);
      await Future<void>.delayed(Duration.zero);
      f.gate!.complete();
      final v1 = await r1;
      final v2 = await r2;
      expect(f.calls, <String>['GET /bookings/my']);
      expect(v1, v2);
      // Chacun a SON objet décodé (aucun objet partagé entre appelants).
      expect(identical(v1, v2), isFalse);
    });

    test('PERF657=off → deux requêtes (656)', () async {
      Perf657.debugEnabled = false;
      final f = _Fake()..gate = Completer<void>();
      final a = api(f);
      final r1 = a.get('/bookings/my', requiresAuth: true);
      final r2 = a.get('/bookings/my', requiresAuth: true);
      await Future<void>.delayed(Duration.zero);
      f.gate!.complete();
      await Future.wait(<Future<dynamic>>[r1, r2]);
      expect(f.calls.length, 2);
    });

    test('paramètres différents ou jeton différent → pas de partage', () async {
      final f = _Fake()..gate = Completer<void>();
      final a = api(f);
      final r = <Future<dynamic>>[
        a.get('/sitters/nearby', queryParameters: <String, dynamic>{'r': 10}),
        a.get('/sitters/nearby', queryParameters: <String, dynamic>{'r': 50}),
        a.get('/sitters/nearby',
            queryParameters: <String, dynamic>{'r': 10}, requiresAuth: true),
      ];
      await Future<void>.delayed(Duration.zero);
      f.gate!.complete();
      await Future.wait(r);
      expect(f.calls.length, 3);
    });

    test('une écriture entre deux lectures → la seconde repart', () async {
      final f = _Fake()..gate = Completer<void>();
      final a = api(f);
      final r1 = a.get('/bookings/my', requiresAuth: true);
      await Future<void>.delayed(Duration.zero);
      // L'app écrit (annulation…) pendant que la 1re lecture attend.
      final w = a.post('/bookings/x/cancel', requiresAuth: true);
      final r2 = a.get('/bookings/my', requiresAuth: true);
      await Future<void>.delayed(Duration.zero);
      f.gate!.complete();
      await Future.wait(<Future<dynamic>>[r1, w, r2]);
      expect(f.calls.where((c) => c == 'GET /bookings/my').length, 2);
    });

    test('un événement temps réel entre deux lectures → la seconde repart',
        () async {
      final f = _Fake()..gate = Completer<void>();
      final a = api(f);
      final r1 = a.get('/bookings/my', requiresAuth: true);
      await Future<void>.delayed(Duration.zero);
      Perf657.touch(); // booking:paid reçu
      final r2 = a.get('/bookings/my', requiresAuth: true);
      await Future<void>.delayed(Duration.zero);
      f.gate!.complete();
      await Future.wait(<Future<dynamic>>[r1, r2]);
      expect(f.calls.length, 2);
    });

    test('tout juste terminée : resservie pendant la rafale du démarrage '
        'seulement, 2 s au plus, et jamais après un changement', () async {
      final f = _Fake();
      final a = api(f);
      // Hors démarrage : chaque lecture part.
      await a.get('/x');
      await a.get('/x');
      expect(f.calls.length, 2);
      // Démarrage : la seconde est resservie.
      Perf657.markStartup();
      await a.get('/y');
      await a.get('/y');
      expect(f.calls.where((c) => c == 'GET /y').length, 1);
      // … mais pas après un changement,
      Perf657.touch();
      await a.get('/y');
      expect(f.calls.where((c) => c == 'GET /y').length, 2);
      // … ni au-delà de 2 s.
      _clock(const Duration(seconds: 3));
      await a.get('/y');
      expect(f.calls.where((c) => c == 'GET /y').length, 3);
      // … ni une fois la rafale passée (20 s).
      _clock(const Duration(seconds: 30));
      await a.get('/y');
      await a.get('/y');
      expect(f.calls.where((c) => c == 'GET /y').length, 5);
    });

    test('une réponse en erreur n\'est jamais resservie', () async {
      final f = _Fake()
        ..answer = (_) => http.Response('{"code":"X"}', 500,
            headers: <String, String>{'content-type': 'application/json'});
      final a = api(f);
      Perf657.markStartup();
      await expectLater(a.get('/z'), throwsA(isA<ApiException>()));
      await expectLater(a.get('/z'), throwsA(isA<ApiException>()));
      expect(f.calls.length, 2);
    });

    test('événements temps réel qui comptent', () {
      expect(Perf657.socketEventCounts('booking:paid'), isTrue);
      expect(Perf657.socketEventCounts('notification.new'), isTrue);
      expect(Perf657.socketEventCounts('message:new'), isTrue);
      expect(Perf657.socketEventCounts('map:friend-position'), isFalse);
      expect(Perf657.socketEventCounts('presence:update'), isFalse);
      expect(Perf657.socketEventCounts('chat:typing'), isFalse);
    });
  });

  group('2. réveil de l\'app', () {
    void away(Duration d) {
      Perf657.onLifecycle(AppLifecycleState.paused);
      _clock(d);
      Perf657.onLifecycle(AppLifecycleState.resumed);
    }

    test('GET en vol avant une mise en veille de 40 s → abandonné, relancé '
        'une fois sur un client NEUF', () async {
      final dead = _Fake()..gate = Completer<void>(); // ne répondra jamais
      final fresh = _Fake();
      final a = api(dead, newClient: fresh.client);
      final r = a.get('/conversations/list', requiresAuth: true);
      await Future<void>.delayed(Duration.zero);
      expect(dead.calls.length, 1);
      away(const Duration(seconds: 40));
      final v = await r;
      expect((v as Map)['ok'], true);
      expect(dead.calls.length, 1);
      expect(fresh.calls, <String>['GET /conversations/list']);
      expect(Perf657.debugWatchers, 0, reason: 'aucun témoin oublié');
    });

    test('mise en veille courte (10 s) → rien n\'est abandonné', () async {
      final f = _Fake()..gate = Completer<void>();
      final fresh = _Fake();
      final a = api(f, newClient: fresh.client);
      final r = a.get('/conversations/list', requiresAuth: true);
      await Future<void>.delayed(Duration.zero);
      away(const Duration(seconds: 10));
      await Future<void>.delayed(Duration.zero);
      expect(fresh.calls, isEmpty);
      f.gate!.complete();
      await r;
      expect(f.calls.length, 1);
    });

    test('POST en vol pendant la mise en veille → JAMAIS relancé', () async {
      final dead = _Fake()..gate = Completer<void>();
      final fresh = _Fake();
      final a = api(dead, newClient: fresh.client);
      var done = false;
      unawaited(a
          .post('/payments/intent', requiresAuth: true)
          .then<void>((_) => done = true, onError: (Object _) => done = true));
      await Future<void>.delayed(Duration.zero);
      away(const Duration(seconds: 40));
      await Future<void>.delayed(const Duration(milliseconds: 20));
      expect(dead.calls, <String>['POST /payments/intent']);
      expect(fresh.calls, isEmpty, reason: 'un paiement ne part jamais deux fois');
      expect(done, isFalse, reason: 'il attend toujours SA réponse');
      // L'ancien client n'a pas été fermé : la réponse arrive normalement.
      dead.gate!.complete();
      await Future<void>.delayed(const Duration(milliseconds: 20));
      expect(done, isTrue);
    });

    test('échec réseau juste après un retour → un réessai silencieux',
        () async {
      final f = _Fake()
        ..fail = (req, n) => n == 1 ? const SocketException('mort') : null;
      final a = api(f);
      away(const Duration(seconds: 5));
      final v = await a.get('/notifications/my', requiresAuth: true);
      expect((v as Map)['ok'], true);
      expect(f.calls.length, 2);
    });

    test('deux échecs juste après un retour → l\'erreur remonte', () async {
      final f = _Fake()..fail = (req, n) => const SocketException('mort');
      final a = api(f);
      away(const Duration(seconds: 5));
      await expectLater(a.get('/notifications/my', requiresAuth: true),
          throwsA(isA<NetworkUnreachableException>()));
      expect(f.calls.length, 2);
    });

    test('échec réseau en temps normal → pas de réessai (656)', () async {
      final f = _Fake()..fail = (req, n) => const SocketException('mort');
      final a = api(f);
      await expectLater(a.get('/notifications/my', requiresAuth: true),
          throwsA(isA<NetworkUnreachableException>()));
      expect(f.calls.length, 1);
    });

    test('POST raté juste après un retour → jamais rejoué', () async {
      final f = _Fake()..fail = (req, n) => const SocketException('mort');
      final a = api(f);
      away(const Duration(seconds: 5));
      await expectLater(a.post('/bookings', requiresAuth: true),
          throwsA(isA<NetworkUnreachableException>()));
      expect(f.calls.length, 1);
    });

    test('fenêtre calme : 10 s après le retour, pas avant, pas après', () {
      expect(Perf657.justResumed, isFalse);
      away(const Duration(seconds: 5));
      expect(Perf657.justResumed, isTrue);
      expect(Perf657.quietLoadError(NetworkUnreachableException('x')), isTrue);
      expect(Perf657.quietLoadError(ApiException('refus', statusCode: 500)), isFalse);
      _clock(const Duration(seconds: 16));
      expect(Perf657.justResumed, isFalse);
      expect(Perf657.quietLoadError(NetworkUnreachableException('x')), isFalse);
    });

    test('« inactive » (centre de contrôle) n\'est pas une mise en veille', () {
      Perf657.onLifecycle(AppLifecycleState.inactive);
      expect(Perf657.inForeground, isTrue);
      Perf657.onLifecycle(AppLifecycleState.resumed);
      expect(Perf657.sinceResume, isNull);
    });
  });

  group('3. réservations : une relecture de confort par tranche', () {
    test('garde : fraîche tant que rien ne change', () {
      final g = LoadGate657();
      expect(g.fresh(const Duration(seconds: 20)), isFalse);
      g.done(g.begin());
      expect(g.fresh(const Duration(seconds: 20)), isTrue);
      Perf657.touch();
      expect(g.fresh(const Duration(seconds: 20)), isFalse);
      g.done(g.begin());
      _clock(const Duration(seconds: 21));
      expect(g.fresh(const Duration(seconds: 20)), isFalse);
    });

    test('un changement PENDANT la lecture : elle ne compte pas comme fraîche',
        () {
      final g = LoadGate657();
      final mark = g.begin();
      Perf657.touch();
      g.done(mark);
      expect(g.fresh(const Duration(seconds: 20)), isFalse);
    });

    testWidgets('contrôleur : minuteries, onglet, arrière-plan', (tester) async {
      final f = _Fake()
        ..answer = (_) => _ok(<String, dynamic>{'bookings': <dynamic>[]});
      final a = api(f);
      Get.delete<ApiClient>(force: true);
      Get.put<ApiClient>(a, permanent: true);
      // Dépôt du propriétaire rebranché sur ce faux client.
      await tester.runAsync(() async {
        final repo = OwnerRepository(a);
        final c = BookingsController(ownerRepository: repo);
        Get.put(c);
        int n() => f.calls.where((x) => x.startsWith('GET /bookings/my')).length;
        await Future<void>.delayed(const Duration(milliseconds: 20));
        expect(n(), 1, reason: 'chargement initial');
        // Les écritures du lancement du banc (session, jeton…) sont passées :
        // une lecture voulue pose l'état de départ.
        await Future<void>.delayed(const Duration(milliseconds: 50));
        await c.loadBookings();
        final int base = n() - 1;
        int d() => n() - base;
        navWrapperMounted.value = true;
        currentMainTab.value = 0;

        // Deux minuteries de 30 s tombent ensemble : rien ne repart si tout
        // est frais.
        await c.loadBookings(silent: true);
        await c.loadBookings(silent: true);
        expect(d(), 1);

        // 26 s plus tard : UNE relecture pour les deux minuteries.
        _clock(const Duration(seconds: 26));
        await c.loadBookings(silent: true);
        await c.loadBookings(silent: true);
        expect(d(), 2);

        // Arrivée sur l'onglet (656) : pas avant 20 s si rien n'a changé…
        _clock(const Duration(seconds: 40));
        currentMainTab.value = 3;
        await c.loadBookings(silent: true, minGap: Perf657.bookingsTabGap);
        expect(d(), 2);
        // … mais tout de suite si quelque chose a changé,
        Perf657.touch();
        await c.loadBookings(silent: true, minGap: Perf657.bookingsTabGap);
        expect(d(), 3);
        // … et après 20 s.
        _clock(const Duration(seconds: 61));
        await c.loadBookings(silent: true, minGap: Perf657.bookingsTabGap);
        expect(d(), 4);

        // Une relecture voulue (tirer, événement, notification) part toujours.
        await c.loadBookings();
        await c.loadBookings(silent: true, force: true);
        expect(d(), 6);

        // Arrière-plan : la minuterie est sautée…
        _clock(const Duration(seconds: 200));
        Perf657.onLifecycle(AppLifecycleState.paused);
        await c.loadBookings(silent: true);
        expect(d(), 6);
        expect(c.refresh657.gate.pending, isTrue);
        // … et rattrapée tout de suite au retour.
        _clock(const Duration(seconds: 260));
        Perf657.onLifecycle(AppLifecycleState.resumed);
        await Future<void>.delayed(const Duration(milliseconds: 20));
        expect(d(), 7);
        expect(c.refresh657.gate.pending, isFalse);

        // Onglet caché (Chat) : au plus une relecture toutes les 2 minutes.
        currentMainTab.value = 1;
        _clock(const Duration(seconds: 300));
        await c.loadBookings(silent: true);
        expect(d(), 7);
        _clock(const Duration(seconds: 390));
        await c.loadBookings(silent: true);
        expect(d(), 8, reason: 'filet de sécurité de la pastille du menu');

        // PERF657=off : chaque appel part (656).
        Perf657.debugEnabled = false;
        await c.loadBookings(silent: true);
        await c.loadBookings(silent: true);
        expect(d(), 10);
        c.refresh657.detach();
      });
      navWrapperMounted.value = false;
      currentMainTab.value = 0;
    });

    test('liste à l\'écran : accueil et onglet Réservations', () {
      navWrapperMounted.value = true;
      currentMainTab.value = 0;
      expect(BookingsRefresh657.listOnScreen, isTrue);
      currentMainTab.value = 3;
      expect(BookingsRefresh657.listOnScreen, isTrue);
      currentMainTab.value = 2;
      expect(BookingsRefresh657.listOnScreen, isFalse);
      navWrapperMounted.value = false;
      expect(BookingsRefresh657.listOnScreen, isTrue);
      currentMainTab.value = 0;
    });
  });

  group('4. bandeau d\'erreur au réveil', () {
    testWidgets('loadMediaPosts : pas de bandeau, un réessai silencieux',
        (tester) async {
      var fails = 0;
      final f = _Fake()
        ..fail = (req, n) {
          if (req.url.path.endsWith('/posts/media') && fails > 0) {
            fails--;
            return const SocketException('connexion morte');
          }
          return null;
        }
        ..answer = (_) => _ok(<String, dynamic>{'posts': <dynamic>[]});
      final a = api(f);
      final c = PostsController(
          postRepository: PostRepository(a), storage: Get.find<GetStorage>());
      int n() => f.calls.where((x) => x == 'GET /posts/media').length;
      // Le réveil : 5 s d'arrière-plan, retour à l'instant.
      Perf657.onLifecycle(AppLifecycleState.paused);
      _clock(const Duration(seconds: 5));
      Perf657.onLifecycle(AppLifecycleState.resumed);
      // Le transport réessaie lui-même une fois : DEUX échecs de suite.
      fails = 2;
      await c.loadMediaPosts();
      expect(n(), 2);
      expect(c.errorMessage.value, isEmpty,
          reason: 'aucune erreur montrée dans la fenêtre des 10 s');
      expect(c.isLoading.value, isFalse);
      // Le réessai silencieux part à la fin de la fenêtre, et réussit.
      await tester.pump(const Duration(seconds: 11));
      await tester.pump();
      expect(n(), 3);
      expect(c.errorMessage.value, isEmpty);
    });

    test('second essai : le bandeau n\'est plus tu', () {
      Perf657.onLifecycle(AppLifecycleState.paused);
      _clock(const Duration(seconds: 3));
      Perf657.onLifecycle(AppLifecycleState.resumed);
      expect(
          Perf657.muteAndRetry(NetworkUnreachableException('x'),
              isRetry: true, retry: () {}),
          isFalse);
      expect(Perf657.retryDelay >= const Duration(seconds: 1), isTrue);
    });

    test('hors fenêtre ou erreur du serveur : bandeau normal', () {
      var retried = 0;
      expect(
          Perf657.muteAndRetry(NetworkUnreachableException('x'),
              isRetry: false, retry: () => retried++),
          isFalse);
      Perf657.onLifecycle(AppLifecycleState.paused);
      _clock(const Duration(seconds: 3));
      Perf657.onLifecycle(AppLifecycleState.resumed);
      expect(
          Perf657.muteAndRetry(ApiException('refus', statusCode: 500),
              isRetry: false, retry: () => retried++),
          isFalse);
      expect(retried, 0);
    });
  });

  group('5. cause d\'un échec de connexion', () {
    test('causes', () {
      expect(
          signInCause657(SignInWithAppleAuthorizationException(
              code: AuthorizationErrorCode.failed, message: 'x')),
          'apple_auth_failed');
      expect(
          signInCause657(SignInWithAppleAuthorizationException(
              code: AuthorizationErrorCode.notHandled, message: 'x')),
          'apple_auth_nothandled');
      expect(signInCause657(FirebaseAuthException(code: 'invalid-credential')),
          'firebase_invalid-credential');
      expect(signInCause657(ApiException('refus', statusCode: 500)), 'server_500');
      expect(signInStatus657(ApiException('refus', statusCode: 409)), 409);
      expect(signInCause657(ApiException('x')), 'api_error');
      expect(signInCause657(ApiTimeoutException('t')), 'api_timeout');
      expect(signInCause657(NetworkUnreachableException('n')),
          'api_no_network');
      expect(signInCause657(PlatformException(code: 'sign_in_failed')),
          'platform_sign_in_failed');
      expect(signInCause657(StateError('x')), 'error_stateerror');
    });

    test('jamais de donnée personnelle, jamais plus de 31 caractères', () {
      final c = cleanCause657('firebase_Jean.Dupont@example.com a échoué !!');
      expect(c.contains('@'), isFalse);
      expect(c.contains(' '), isFalse);
      expect(c.length <= 31, isTrue);
      expect(cleanCause657(''), 'unknown');
    });
  });

  group('6. Android : mise à jour souple', () {
    AndroidUpdateStep657 step({
      bool perfOn = true,
      bool forced = false,
      bool available = false,
      bool inProgress = false,
      bool downloaded = false,
      bool immediate = true,
      bool flexible = true,
    }) =>
        androidUpdateStep657(
          perfOn: perfOn,
          forced: forced,
          available: available,
          inProgress: inProgress,
          downloaded: downloaded,
          immediateAllowed: immediate,
          flexibleAllowed: flexible,
        );

    test('décision', () {
      expect(step(available: true, forced: true), AndroidUpdateStep657.immediate);
      expect(step(available: true), AndroidUpdateStep657.startFlexible);
      expect(step(available: true, downloaded: true),
          AndroidUpdateStep657.installWhenBackgrounded);
      expect(step(available: true, flexible: false),
          AndroidUpdateStep657.storeSheet);
      expect(step(), AndroidUpdateStep657.storeSheet);
      // 657 — téléchargée mais plus annoncée « disponible ».
      expect(step(downloaded: true),
          AndroidUpdateStep657.installWhenBackgrounded);
      expect(step(downloaded: true, perfOn: false),
          AndroidUpdateStep657.storeSheet);
      // 657 — mise à jour immédiate interrompue : reprise.
      expect(step(inProgress: true), AndroidUpdateStep657.immediate);
      expect(step(inProgress: true, perfOn: false),
          AndroidUpdateStep657.storeSheet);
    });

    ({InstallOnPause657 i, List<void Function()> timers, List<int> done})
        make({required bool perfOn, bool calm = true, bool fail = false}) {
      final timers = <void Function()>[];
      final done = <int>[];
      final i = InstallOnPause657(
        perfOn: perfOn,
        complete: () async {
          done.add(1);
          if (fail) throw StateError('Play occupé');
        },
        isCalm: () => calm,
        clock: () => Perf657.now,
        schedule: (d, cb) {
          timers.add(cb);
          return Timer(const Duration(days: 1), () {})..cancel();
        },
      );
      return (i: i, timers: timers, done: done);
    }

    test('656 (PERF657=off) : installe au premier passage en arrière-plan',
        () {
      final m = make(perfOn: false);
      m.i.onState(AppLifecycleState.inactive);
      expect(m.done, isEmpty);
      m.i.onState(AppLifecycleState.paused);
      expect(m.done.length, 1);
      m.i.onState(AppLifecycleState.paused);
      expect(m.done.length, 1);
    });

    test('657 : au repos + 10 s en arrière-plan → installe', () {
      final m = make(perfOn: true);
      m.i.onState(AppLifecycleState.paused);
      expect(m.done, isEmpty, reason: 'pas tout de suite');
      expect(m.timers.length, 1);
      _clock(const Duration(seconds: 10));
      m.timers.single();
      expect(m.done.length, 1);
    });

    test('657 : retour avant 10 s → rien', () {
      final m = make(perfOn: true);
      m.i.onState(AppLifecycleState.paused);
      _clock(const Duration(seconds: 4));
      m.i.onState(AppLifecycleState.resumed);
      m.timers.single(); // la minuterie annulée sonnerait quand même
      expect(m.done, isEmpty);
    });

    test('657 : une autre fenêtre par-dessus un écran (photo, banque) → rien',
        () {
      final m = make(perfOn: true, calm: false);
      m.i.onState(AppLifecycleState.paused);
      expect(m.timers, isEmpty);
      expect(m.done, isEmpty);
    });

    test('657 : minuterie en retard (app gelée, l\'utilisateur revient) → rien',
        () {
      final m = make(perfOn: true);
      m.i.onState(AppLifecycleState.paused);
      _clock(const Duration(minutes: 20));
      m.timers.single();
      expect(m.done, isEmpty);
      expect(m.i.done, isFalse, reason: 'toujours armé pour la prochaine sortie');
    });

    test('657 : échec de Google Play → réarmé, 3 essais au plus', () async {
      final m = make(perfOn: true, fail: true);
      for (var k = 0; k < 5; k++) {
        final before = m.timers.length;
        _clock(Duration(seconds: k * 100));
        m.i.onState(AppLifecycleState.paused);
        if (m.timers.length > before) {
          _clock(Duration(seconds: k * 100 + 10));
          m.timers.last();
        }
        await Future<void>.delayed(Duration.zero);
        _clock(Duration(seconds: k * 100 + 20));
        m.i.onState(AppLifecycleState.resumed);
      }
      expect(m.done.length, InstallOnPause657.maxAttempts);
    });
  });

  group('7. PawMap', () {
    test('démarrage différé', () {
      bool s({bool perf = true, bool vis = false, bool req = false, bool walk = false}) =>
          pawMapStartsNow657(
              perfOn: perf, tabVisible: vis, requested: req, walkOn: walk);
      expect(s(), isFalse, reason: 'montée sous l\'accueil : elle attend');
      expect(s(vis: true), isTrue);
      expect(s(req: true), isTrue, reason: 'lien, notification, autre écran');
      expect(s(walk: true), isTrue, reason: 'ma Balade est en cours');
      expect(s(perf: false), isTrue, reason: '656');
    });

    test('second lot de lectures : seulement si le centre a bougé', () {
      expect(pawMapSecondReload657(perfOn: true, movedMeters: 0), isFalse);
      expect(pawMapSecondReload657(perfOn: true, movedMeters: 249), isFalse);
      expect(pawMapSecondReload657(perfOn: true, movedMeters: 250), isTrue);
      expect(pawMapSecondReload657(perfOn: false, movedMeters: 0), isTrue);
      final d = pawMapMeters657(48.8566, 2.3522, 48.8606, 2.3376);
      expect(d > 1000 && d < 1300, isTrue, reason: 'Hôtel de Ville → Louvre ≈ 1,1 km ($d)');
    });

    test('zone visible : un repère à 30 km n\'est pas « à l\'écran » au zoom 14',
        () {
      final cache = PawMapPinCache();
      expect(cache.avatarOnScreen657(48.9, 2.4), isTrue,
          reason: 'zone inconnue : tout est tenu pour visible');
      cache.setViewport657(
          lat: 48.8566, lng: 2.3522, zoom: 14, widthPx: 393, heightPx: 852);
      expect(cache.avatarOnScreen657(48.8570, 2.3530), isTrue);
      expect(cache.avatarOnScreen657(49.10, 2.35), isFalse);
      expect(cache.avatarOnScreen657(48.8566, 2.80), isFalse);
      expect(cache.avatarOnScreen657(null, null), isTrue);
      final span = pawViewportHalfSpan657(
          lat: 48.8566, zoom: 14, widthPx: 393, heightPx: 852);
      expect(span.$1 > 0.02 && span.$1 < 0.2, isTrue, reason: '${span.$1}');
    });

    test('vignettes : 6 à la fois, échec mémorisé 10 min, hors écran ignoré',
        () async {
      final cache = PawMapPinCache();
      final gates = <String, Completer<Uint8List?>>{};
      final asked = <String>[];
      cache.debugFetchAvatar657 = (url) {
        asked.add(url);
        return (gates[url] = Completer<Uint8List?>()).future;
      };
      for (var i = 0; i < 20; i++) {
        cache.avatarFor('https://img.test/p$i.jpg');
      }
      await Future<void>.delayed(const Duration(milliseconds: 50));
      expect(cache.debugAvatarRunning657, kPawAvatarParallel657);
      expect(asked.length, kPawAvatarParallel657);
      expect(cache.debugAvatarQueued657, 20 - kPawAvatarParallel657);
      // Une vignette échoue : la suivante de la file part.
      gates['https://img.test/p0.jpg']!.complete(null);
      await Future<void>.delayed(const Duration(milliseconds: 50));
      expect(asked.length, kPawAvatarParallel657 + 1);
      expect(cache.debugAvatarFails657, 1);
      // Elle n'est pas redemandée avant 10 minutes…
      final before = asked.length;
      cache.avatarFor('https://img.test/p0.jpg');
      await Future<void>.delayed(const Duration(milliseconds: 20));
      expect(asked.length, before);
      expect(cache.debugAvatarQueued657, 20 - kPawAvatarParallel657 - 1);
      // … puis elle l'est.
      _clock(const Duration(minutes: 11));
      cache.avatarFor('https://img.test/p0.jpg');
      expect(cache.debugAvatarQueued657, 20 - kPawAvatarParallel657);
      // Hors écran : rien n'est demandé.
      cache.setViewport657(
          lat: 48.8566, lng: 2.3522, zoom: 15, widthPx: 393, heightPx: 852);
      final q = cache.debugAvatarQueued657;
      cache.avatarFor('https://img.test/loin.jpg', lat: 45.76, lng: 4.83);
      expect(cache.debugAvatarQueued657, q);
      cache.avatarFor('https://img.test/pres.jpg', lat: 48.8570, lng: 2.3530);
      expect(cache.debugAvatarQueued657, q + 1);
      for (final g in gates.values) {
        if (!g.isCompleted) g.complete(null);
      }
      await Future<void>.delayed(const Duration(milliseconds: 100));
    });
  });

  group('8. vidéo de l\'animal : envoi direct', () {
    late Directory tmp;
    late File video;
    setUp(() async {
      tmp = await Directory.systemTemp.createTemp('vid657_');
      video = File('${tmp.path}/rex.mp4');
      await video.writeAsBytes(List<int>.filled(300 * 1024, 7));
    });
    tearDown(() async {
      try {
        await tmp.delete(recursive: true);
      } catch (_) {}
    });

    Map<String, dynamic> signBody({int maxBytes = 100 * 1024 * 1024}) =>
        <String, dynamic>{
          'uploadUrl': 'https://stockage.test/v1_1/demo/video/upload',
          'fields': <String, dynamic>{
            'api_key': '123',
            'timestamp': 1765100000,
            'signature': 'abc',
            'public_id': 'pets/p1/v9',
          },
          'fileField': 'file',
          'publicId': 'pets/p1/v9',
          'uploadToken': 'jeton-serveur-test',
          'limits': <String, dynamic>{
            'maxBytes': maxBytes,
            'maxMb': maxBytes ~/ (1024 * 1024),
            'maxSeconds': 60,
            'maxVideos': 5,
          },
          'videos': 2,
        };

    test('signature → envoi direct (progression) → rattachement', () async {
      Map<String, dynamic>? attachBody;
      String? auth;
      final f = _Fake()
        ..answer = (req) {
          if (req.url.path.endsWith('/media/sign')) return _ok(signBody());
          attachBody = jsonDecode(req.body) as Map<String, dynamic>;
          return _ok(<String, dynamic>{
            'video': <String, dynamic>{'url': 'https://res.test/v.mp4'},
            'videos': 3,
          });
        };
      final a = api(f);
      final storage = <String>[];
      String? sentFields;
      final up = PetVideoUpload657(PetRepository(a),
          newClient: () => MockClient.streaming((req, body) async {
                final bytes = await body.toBytes();
                auth = req.headers['Authorization'] ?? req.headers['authorization'];
                storage.add('${req.method} ${req.url} ${bytes.length}');
                sentFields = utf8.decode(bytes, allowMalformed: true);
                return http.StreamedResponse(
                    Stream<List<int>>.value(utf8.encode(jsonEncode(
                        <String, dynamic>{'public_id': 'pets/p1/v9', 'duration': 12.5}))),
                    200);
              }));
      final progress = <double>[];
      final res = await up.send(
          petId: 'p1', file: video, onProgress: progress.add);
      expect(res['videos'], 3);
      expect(attachBody, <String, dynamic>{'uploadToken': 'jeton-serveur-test'});
      expect(auth, isNull, reason: 'jamais notre jeton vers le stockage');
      expect(f.calls, <String>[
        'POST /pets/p1/media/sign',
        'POST /pets/p1/media/attach',
      ]);
      expect(storage.single.startsWith(
          'POST https://stockage.test/v1_1/demo/video/upload'), isTrue);
      expect(sentFields!.contains('name="signature"'), isTrue);
      expect(sentFields!.contains('name="file"; filename="rex.mp4"'), isTrue);
      expect(progress.isNotEmpty && progress.last == 1.0, isTrue);
      for (var i = 1; i < progress.length; i++) {
        expect(progress[i] >= progress[i - 1], isTrue);
      }
    });

    test('serveur sans la route (404) → repli sur l\'ancienne voie', () async {
      final f = _Fake()
        ..answer = (_) => http.Response('{"error":"Not found"}', 404,
            headers: <String, String>{'content-type': 'application/json'});
      final up = PetVideoUpload657(PetRepository(api(f)),
          newClient: () => fail('aucun envoi direct ne doit partir'));
      await expectLater(up.send(petId: 'p1', file: video),
          throwsA(isA<PetVideoLegacy657>()));
      expect(f.calls, <String>['POST /pets/p1/media/sign']);
    });

    test('trop lourde pour la limite du serveur → dit avant l\'envoi',
        () async {
      final f = _Fake()..answer = (_) => _ok(signBody(maxBytes: 100 * 1024));
      final up = PetVideoUpload657(PetRepository(api(f)),
          newClient: () => fail('rien ne doit partir'));
      await expectLater(
          up.send(petId: 'p1', file: video),
          throwsA(isA<PetVideoException657>()
              .having((e) => e.kind, 'kind', PetVideoFail657.tooBig)));
    });

    test('trop longue : c\'est /attach qui refuse (422) → message avec la limite',
        () async {
      final f = _Fake()
        ..answer = (req) => req.url.path.endsWith('/media/sign')
            ? _ok(signBody())
            : http.Response(
                jsonEncode(<String, dynamic>{
                  'error': 'Vidéo trop longue',
                  'code': 'VIDEO_TOO_LONG',
                  'maxSeconds': 60,
                  'seconds': 95
                }),
                422,
                headers: <String, String>{'content-type': 'application/json'});
      final up = PetVideoUpload657(PetRepository(api(f)),
          newClient: () => MockClient((_) async => _ok()));
      await expectLater(
          up.send(petId: 'p1', file: video),
          throwsA(isA<PetVideoException657>()
              .having((e) => e.kind, 'kind', PetVideoFail657.tooLong)
              .having((e) => e.maxSec, 'maxSec', 60)));
      expect(f.calls.where((c) => c.contains('/attach')).length, 1,
          reason: 'un refus n\'est pas retenté');
    });

    test('/attach : 503 puis 200 → retenté (rejouable), le fichier n\'est pas renvoyé',
        () async {
      PetVideoUpload657.attachRetryDelay = const Duration(milliseconds: 5);
      addTearDown(() =>
          PetVideoUpload657.attachRetryDelay = const Duration(seconds: 2));
      var attach = 0;
      final f = _Fake()
        ..answer = (req) {
          if (req.url.path.endsWith('/media/sign')) return _ok(signBody());
          attach++;
          return attach == 1
              ? http.Response('{"code":"STORAGE_UNAVAILABLE"}', 503,
                  headers: <String, String>{'content-type': 'application/json'})
              : _ok(<String, dynamic>{'alreadyAttached': false, 'videos': 3});
        };
      var uploads = 0;
      final up = PetVideoUpload657(PetRepository(api(f)), newClient: () {
        uploads++;
        return MockClient((_) async => _ok());
      });
      final res = await up.send(petId: 'p1', file: video);
      expect(res['videos'], 3);
      expect(attach, 2);
      expect(uploads, 1);
    });

    test('voie directe éteinte (404 DIRECT_UPLOAD_OFF) → repli ; animal '
        'introuvable (404 PET_NOT_FOUND) → vraie erreur ; 5 vidéos → limite',
        () async {
      http.Response r(int status, String code) => http.Response(
          jsonEncode(<String, dynamic>{'error': 'x', 'code': code}), status,
          headers: <String, String>{'content-type': 'application/json'});
      Future<void> run(http.Response resp, Matcher m) async {
        final f = _Fake()..answer = (_) => resp;
        final up = PetVideoUpload657(PetRepository(api(f)),
            newClient: () => fail('rien ne doit partir'));
        await expectLater(up.send(petId: 'p1', file: video), throwsA(m));
      }

      await run(r(404, 'DIRECT_UPLOAD_OFF'), isA<PetVideoLegacy657>());
      await run(r(404, 'PET_NOT_FOUND'), isA<ApiException>());
      await run(
          r(409, 'VIDEO_LIMIT'),
          isA<PetVideoException657>()
              .having((e) => e.kind, 'kind', PetVideoFail657.limit));
      await run(
          r(429, 'TOO_MANY'),
          isA<PetVideoException657>()
              .having((e) => e.kind, 'kind', PetVideoFail657.failed));
    });

    test('annulation pendant l\'envoi → « annulé », pas de rattachement',
        () async {
      final f = _Fake()..answer = (_) => _ok(signBody());
      final cancel = PetVideoCancel657();
      final hang = Completer<http.Response>();
      final up = PetVideoUpload657(PetRepository(api(f)),
          newClient: () => _ClosableClient(hang));
      final fut = up.send(petId: 'p1', file: video, cancel: cancel);
      await Future<void>.delayed(const Duration(milliseconds: 50));
      cancel.cancel();
      await expectLater(
          fut,
          throwsA(isA<PetVideoException657>()
              .having((e) => e.kind, 'kind', PetVideoFail657.cancelled)));
      expect(f.calls.where((c) => c.contains('/attach')), isEmpty);
    });

    test('plus rien ne part → « connexion trop lente », pas de relance',
        () async {
      final old = PetVideoUpload657.stallTimeout;
      PetVideoUpload657.stallTimeout = const Duration(milliseconds: 80);
      addTearDown(() => PetVideoUpload657.stallTimeout = old);
      final f = _Fake()..answer = (_) => _ok(signBody());
      var clients = 0;
      final up = PetVideoUpload657(PetRepository(api(f)), newClient: () {
        clients++;
        return _ClosableClient(Completer<http.Response>(), drain: false);
      });
      await expectLater(
          up.send(petId: 'p1', file: video),
          throwsA(isA<PetVideoException657>()
              .having((e) => e.kind, 'kind', PetVideoFail657.stalled)));
      expect(clients, 1, reason: 'un envoi raté n\'est jamais relancé seul');
    });

    test('refus du stockage : format', () async {
      final f = _Fake()..answer = (_) => _ok(signBody());
      final up = PetVideoUpload657(PetRepository(api(f)),
          newClient: () => MockClient((_) async => http.Response(
              '{"error":{"message":"Unsupported video format or file"}}', 400)));
      await expectLater(
          up.send(petId: 'p1', file: video),
          throwsA(isA<PetVideoException657>()
              .having((e) => e.kind, 'kind', PetVideoFail657.format)));
    });

    test('adresse d\'envoi non sûre (http) → repli, rien n\'est envoyé',
        () async {
      final body = signBody()..['uploadUrl'] = 'http://stockage.test/upload';
      final f = _Fake()..answer = (_) => _ok(body);
      final up = PetVideoUpload657(PetRepository(api(f)),
          newClient: () => fail('rien ne doit partir'));
      await expectLater(up.send(petId: 'p1', file: video),
          throwsA(isA<PetVideoLegacy657>()));
    });

    test('textes du voile et des erreurs, dans la langue', () {
      expect(petVideoBusyText657(null), isNull);
      expect(petVideoBusyText657(0.426, lang: 'fr'), 'Envoi de la vidéo… 42 %');
      expect(petVideoBusyText657(1, lang: 'fr'),
          'Presque fini, on range ta vidéo…');
      expect(
          petVideoMessage657(
              const PetVideoException657(PetVideoFail657.tooBig, maxMb: 100),
              lang: 'fr'),
          'Cette vidéo est trop lourde : 100 Mo au plus. Choisis-en une plus courte.');
      expect(
          petVideoMessage657(
              const PetVideoException657(PetVideoFail657.tooLong, maxSec: 60),
              lang: 'en'),
          'This video is too long: 60 seconds at most.');
      expect(
          petVideoMessage657(
              const PetVideoException657(PetVideoFail657.tooBig),
              lang: 'fr'),
          perf657Text('petvid657_failed', lang: 'fr'),
          reason: 'limite inconnue : pas de « 0 Mo »');
    });
  });

  group('9. textes', () {
    test('9 langues, mêmes clés, mêmes variables, aucune vide', () {
      const langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
      expect(perf657I18n.keys.toSet(), langs.toSet());
      final ref = perf657I18n['fr']!;
      final vars = RegExp(r'\{[a-z]+\}');
      for (final l in langs) {
        final m = perf657I18n[l]!;
        expect(m.keys.toSet(), ref.keys.toSet(), reason: l);
        for (final k in ref.keys) {
          expect(m[k]!.trim(), isNotEmpty, reason: '$l $k');
          expect(vars.allMatches(m[k]!).map((x) => x.group(0)).toSet(),
              vars.allMatches(ref[k]!).map((x) => x.group(0)).toSet(),
              reason: '$l $k');
        }
      }
      expect(perf657Text('petvid657_cancel', lang: 'xx'),
          perf657I18n['en']!['petvid657_cancel']);
    });
  });
}

/// Client dont l'envoi reste en attente jusqu'à `close()` (annulation).
class _ClosableClient extends http.BaseClient {
  _ClosableClient(this._hang, {this.drain = true});
  final Completer<http.Response> _hang;
  final bool drain;
  final Completer<void> _closed = Completer<void>();

  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) async {
    if (drain) {
      // Lit le corps (la progression avance), puis attend.
      unawaited(request.finalize().drain<void>().catchError((Object _) {}));
    }
    await Future.any<void>(<Future<void>>[_hang.future, _closed.future]);
    throw http.ClientException('Connection closed', request.url);
  }

  @override
  void close() {
    if (!_closed.isCompleted) _closed.complete();
  }
}
