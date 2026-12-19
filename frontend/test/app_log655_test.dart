// 655 — journal de l'app (CONTRAT_JOURNAL_655, « Côté app »).
import 'dart:convert';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'lotd_harness.dart';

Map<String, dynamic> _ctx() => <String, dynamic>{
      'build': 655,
      'version': '23.1.619',
      'platform': 'ios',
      'os': '18.0',
      'locale': 'fr',
      'role': 'sitter',
    };

ApiClient _client(int status, {List<String>? seen}) => ApiClient(
      httpClient: MockClient((http.Request req) async {
        seen?.add(req.url.path);
        return http.Response(
          jsonEncode(<String, dynamic>{
            'error': 'Échec pour camille@example.test',
            'code': 'BOOM_655',
          }),
          status,
          headers: <String, String>{'content-type': 'application/json'},
        );
      }),
      storage: Get.find<GetStorage>(),
    );

void main() {
  setUp(() async {
    await lotdSetUp(role: 'sitter');
    AppLog655.debugReset();
    AppLog655.contextOverride = _ctx;
  });
  tearDown(AppLog655.debugReset);

  group('fonctions pures', () {
    test('routes sans identifiant ni paramètre', () {
      expect(templateRoute655('/api/v1/applications/6b14728cb104c3165ffdb2c4?x=1'),
          '/applications/:id');
      expect(templateRoute655('http://127.0.0.1:5655/api/v1/users/42/favorites'),
          '/users/:n/favorites');
      expect(templateRoute655('/users/by-email/camille@example.test'),
          '/users/by-email/:email');
      expect(
          templateRoute655('/bookings/3f2b8c1e-1d2a-4b9c-8e7f-0a1b2c3d4e5f/pay'),
          '/bookings/:id/pay');
      expect(templateRoute655('/payments/pi_3QxYz1234567890abcdEF/confirm'),
          '/payments/:id/confirm');
      expect(templateRoute655('/share/eyJhbGciOiJIUzI1NiJ9'), '/share/:jeton');
      expect(templateRoute655('/applications/my'), '/applications/my');
    });

    test('aucune donnée personnelle dans le texte', () {
      final s = scrub655(
          'camille@example.test Bearer abc.def.ghi eyJhbGciOiJIUzI1NiJ9.eyJpZCI6IjEifQ.sig '
          '+33 6 12 34 56 78 https://res.cloudinary.com/x/y.jpg?sig=1 6b14728cb104c3165ffdb2c4');
      expect(s, isNot(contains('camille')));
      expect(s, isNot(contains('abc.def')));
      expect(s, isNot(contains('eyJ')));
      expect(s, isNot(contains('12 34')));
      expect(s, isNot(contains('cloudinary')));
      expect(s, isNot(contains('6b14728c')));
      expect(s, contains('[e-mail]'));
      expect(s, contains('[jeton]'));
    });

    test('bannière : seules les clés partent, jamais un texte libre', () {
      expect(snackLogText655('common_error', 'cand2610_write_fail'),
          'common_error / cand2610_write_fail');
      expect(snackLogText655('Erreur', 'Camille ne répond pas'), 'texte / texte');
    });

    test('code, version, rôle, identifiant d\'installation', () {
      expect(normalizeCode655('api 500/x'), 'API_500_X');
      expect(normalizeCode655('x' * 60).length, 40);
      expect(splitVersion655('23.1.619+655').build, 655);
      expect(splitVersion655('23.1.619+655').version, '23.1.619');
      expect(normalizeRole655('pet_owner'), 'owner');
      expect(normalizeRole655('pet_sitter'), 'sitter');
      expect(normalizeRole655('walker'), 'walker');
      expect(normalizeRole655(null), isNull);
      final d = newDevice655();
      expect(isValidDevice655(d), isTrue);
      expect(d, isNot(newDevice655()));
      expect(AppLog655.device(), AppLog655.device(), reason: 'gardé');
      expect(GetStorage().read<String>(AppLog655.deviceKey), AppLog655.device());
    });
  });

  group('file d\'attente', () {
    test('plafonnée à 50 : les plus anciens tombent', () {
      for (var i = 0; i < 60; i++) {
        AppLog655.error('E$i', screen: 's');
      }
      expect(AppLog655.queue.length, 50);
      expect(AppLog655.queue.first['code'], 'E10');
      expect(AppLog655.queue.last['code'], 'E59');
      // gardée sur le disque (lot 8 : écritures regroupées, écrites au
      // passage en arrière-plan ou à l'échéance de 2 s)
      AppLog655.persistPending();
      final disk = jsonDecode(GetStorage().read<String>(AppLog655.storageKey)!);
      expect((disk as List).length, 50);
    });

    test('répétition regroupée avec un compteur « ×N »', () async {
      for (var i = 0; i < 7; i++) {
        AppLog655.error('LOAD_FAILED',
            screen: 'mes_candidatures', route: '/applications/my',
            error: ApiException('x', statusCode: 500));
      }
      expect(AppLog655.queue.length, 1);
      List<Map<String, dynamic>>? got;
      AppLog655.sender = (e) async => got = e;
      expect(await AppLog655.flush(force: true), 1);
      expect(got!.single['detail'], endsWith(' ×7'));
      expect(got!.single.containsKey('_n'), isFalse);
      expect(AppLog655.queue, isEmpty);
    });

    test('20 au plus par envoi, puis 30 s d\'attente', () async {
      for (var i = 0; i < 45; i++) {
        AppLog655.warn('W$i');
      }
      var t = DateTime(2026, 12, 6, 10);
      AppLog655.clock = () => t;
      final sizes = <int>[];
      AppLog655.sender = (e) async => sizes.add(e.length);
      expect(await AppLog655.flush(), 20);
      expect(await AppLog655.flush(), 0, reason: 'moins de 30 s');
      t = t.add(const Duration(seconds: 31));
      expect(await AppLog655.flush(), 20);
      t = t.add(const Duration(seconds: 31));
      expect(await AppLog655.flush(), 5);
      expect(sizes, <int>[20, 20, 5]);
    });

    test('serveur du journal en panne : pas de boucle, rien de journalisé', () async {
      AppLog655.error('LOAD_FAILED', screen: 'chat');
      var t = DateTime(2026, 12, 6, 10);
      AppLog655.clock = () => t;
      AppLog655.sender = (e) async => throw Exception('500');
      expect(await AppLog655.flush(), 0);
      expect(await AppLog655.flush(), 0);
      expect(AppLog655.sendAttempts, 1, reason: 'pas de nouvel essai avant 30 s');
      expect(AppLog655.queue.length, 1, reason: 'l\'échec ne s\'ajoute pas');
      t = t.add(const Duration(seconds: 31));
      expect(await AppLog655.flush(), 0);
      expect(AppLog655.sendAttempts, 2);
      expect(AppLog655.queue.length, 1);
    });

    test('ApiClient : /app-log en erreur n\'est jamais journalisé', () async {
      final seen = <String>[];
      final api = _client(500, seen: seen);
      await expectLater(api.post('/app-log', body: <String, dynamic>{}),
          throwsA(isA<ApiException>()));
      await expectLater(api.post('/site-events', body: <String, dynamic>{}),
          throwsA(isA<ApiException>()));
      expect(seen, hasLength(2));
      expect(AppLog655.queue, isEmpty);
    });

    test('envoi réel par ApiClient : corps conforme, device à la racine, jamais de corps de réponse', () async {
      final bodies = <Map<String, dynamic>>[];
      final api = ApiClient(
        httpClient: MockClient((http.Request req) async {
          if (req.url.path.endsWith('/app-log')) {
            bodies.add(jsonDecode(req.body) as Map<String, dynamic>);
            return http.Response('', 204);
          }
          return http.Response(
              jsonEncode(<String, dynamic>{
                'error': 'Échec pour camille@example.test',
                'code': 'BOOM_655',
              }),
              500,
              headers: <String, String>{'content-type': 'application/json'});
        }),
        storage: Get.find<GetStorage>(),
      );
      await Get.delete<ApiClient>(force: true);
      Get.put<ApiClient>(api, permanent: true);
      await expectLater(
          api.get('/applications/6b14728cb104c3165ffdb2c4', requiresAuth: true),
          throwsA(isA<ApiException>()));
      expect(await AppLog655.flush(force: true), 1);
      final b = bodies.single;
      expect(isValidDevice655(b['device'] as String), isTrue);
      final e = (b['events'] as List).single as Map<String, dynamic>;
      expect(e['code'], 'API_500');
      expect(e['route'], '/applications/:id');
      expect(e['status'], 500);
      expect(e['level'], 'error');
      expect(e['message'], 'GET /applications/:id → 500 (BOOM_655)');
      expect(e['build'], 655);
      expect(e['platform'], 'ios');
      expect((e['message'] as String).length, lessThanOrEqualTo(300));
      final all = jsonEncode(b);
      expect(all, isNot(contains('camille')));
      expect(all, isNot(contains('6b14728c')));
      expect(all, isNot(contains('test-token-lotd')));
      expect(all, isNot(contains('Échec pour')));
      for (final k in e.keys) {
        expect(<String>{
          'level', 'code', 'screen', 'message', 'detail', 'route', 'status',
          'build', 'version', 'platform', 'os', 'locale', 'role', 'at',
        }, contains(k));
      }
    });

    test('ApiClient : 401 et 404 non journalisés, 409 en avertissement', () async {
      await expectLater(_client(401).get('/bookings/my', requiresAuth: true),
          throwsA(isA<ApiException>()));
      await expectLater(_client(404).get('/bookings/my', requiresAuth: true),
          throwsA(isA<ApiException>()));
      expect(AppLog655.queue, isEmpty);
      await expectLater(_client(409).get('/bookings/my', requiresAuth: true),
          throwsA(isA<ApiException>()));
      expect(AppLog655.queue.single['level'], 'warn');
      expect(AppLog655.queue.single['code'], 'API_409');
    });

    test('ApiClient : jeton manquant journalisé (MISSING_TOKEN)', () async {
      await GetStorage().remove(StorageKeys.authToken);
      await expectLater(_client(200).get('/applications/my', requiresAuth: true),
          throwsA(isA<ApiException>()));
      expect(AppLog655.queue.single['code'], 'MISSING_TOKEN');
      expect(AppLog655.queue.single['route'], '/applications/my');
    });

    test('pas connecté (aucun rôle) : appel sans jeton attendu, non journalisé (vu au banc)', () async {
      await GetStorage().remove(StorageKeys.authToken);
      await GetStorage().remove(StorageKeys.userRole);
      await expectLater(_client(200).get('/conversations/list', requiresAuth: true),
          throwsA(isA<ApiException>()));
      expect(AppLog655.queue, isEmpty);
    });

    test('jamais le message du serveur dans message (vu au banc)', () {
      final e = AppLog655.buildEvent('error', 'LOAD_FAILED',
          screen: 'mes_candidatures',
          error: ApiException('Panne pour Camille Durand', statusCode: 500,
              details: <String, dynamic>{'code': 'BANC_FAUTE_655', 'error': 'Panne pour Camille Durand'}),
          context: _ctx());
      expect(e['message'], 'ApiException(500) BANC_FAUTE_655');
      expect(jsonEncode(e), isNot(contains('Camille')));
    });

    test('nom d\'écran propre (le serveur refuse « / »)', () {
      expect(screenName655('/MyApplications651Screen'), 'my_applications651_screen');
      expect(screenName655(''), 'app');
      expect(screenName655('/applications/6b14728cb104c3165ffdb2c4'), 'applications_id');
    });

    test('version lue à l\'envoi (au démarrage : version de secours)', () {
      final out = wireEvents655(<Map<String, dynamic>>[
        <String, dynamic>{'code': 'X', 'build': 650, 'version': '23.1.613'},
      ], current: (version: '23.1.619', build: 655));
      expect(out.single['build'], 655);
      expect(out.single['version'], '23.1.619');
    });
  });

  group('moins de bruit (lot 6) : une erreur vue = un événement', () {
    test('500 deux fois puis « Impossible de charger » : UN LOAD_FAILED avec route, statut, code serveur', () async {
      final api = _client(500);
      for (var i = 0; i < 2; i++) {
        await expectLater(api.get('/applications/my', requiresAuth: true),
            throwsA(isA<ApiException>()));
      }
      expect(AppLog655.queue.single['code'], 'API_500');
      AppLog655.error('LOAD_FAILED',
          screen: 'mes_candidatures',
          error: ApiException('x', statusCode: 500),
          route: '/applications/my');
      final e = AppLog655.queue.single;
      expect(e['code'], 'LOAD_FAILED');
      expect(e['screen'], 'mes_candidatures');
      expect(e['route'], '/applications/my');
      expect(e['status'], 500);
      expect(e['detail'] as String, startsWith('API_500 ×2 (BOOM_655)'));
      final wire = wireEvents655(AppLog655.queue);
      expect(wire.single.keys.where((k) => k.startsWith('_')), isEmpty);
    });

    test('LOAD_RETRY seulement au 2e essai réussi, et il absorbe le 1er échec', () async {
      await expectLater(_client(500).get('/applications/my', requiresAuth: true),
          throwsA(isA<ApiException>()));
      AppLog655.warn('LOAD_RETRY',
          screen: 'mes_candidatures',
          error: ApiException('x', statusCode: 500),
          route: '/applications/my');
      final e = AppLog655.queue.single;
      expect(e['code'], 'LOAD_RETRY');
      expect(e['level'], 'warn');
      expect(e['detail'] as String, startsWith('1er essai : API_500 (BOOM_655)'));
    });

    test('écran sans route : la cause d\'API du même instant est absorbée, pas une erreur sans rapport', () async {
      await expectLater(_client(500).get('/bookings/my', requiresAuth: true),
          throwsA(isA<ApiException>()));
      AppLog655.error('LOAD_FAILED', screen: 'reservations', error: ApiException('x', statusCode: 500));
      expect(AppLog655.queue.single['code'], 'LOAD_FAILED');
      expect(AppLog655.queue.single['route'], '/bookings/my');
      AppLog655.debugReset();
      AppLog655.contextOverride = _ctx;
      await expectLater(_client(500).get('/bookings/my', requiresAuth: true),
          throwsA(isA<ApiException>()));
      AppLog655.error('LOAD_FAILED', screen: 'reservations', error: const FormatException('json'));
      expect(AppLog655.queue.map((e) => e['code']), <String>['API_500', 'LOAD_FAILED']);
    });

    test('un seul nom par écran, en français, le même pour ApiClient et l\'écran', () async {
      AppLog655.enterScreen('candidats');
      await expectLater(_client(409).get('/applications/x/accept', requiresAuth: true),
          throwsA(isA<ApiException>()));
      expect(AppLog655.queue.single['screen'], 'candidats');
      AppLog655.error('LOAD_FAILED', screen: 'post_candidates_sheet', error: const FormatException('json'));
      expect(AppLog655.queue.last['screen'], 'candidats');
      // Un composant n'est pas un écran : l'écran courant, et « dans … ».
      AppLog655.warn('LOGIN_FAILED', screen: 'auth_controller', error: const FormatException('json'));
      expect(AppLog655.queue.last['screen'], 'candidats');
      expect(AppLog655.queue.last['detail'] as String, contains('dans auth_controller'));
      AppLog655.leaveScreen('candidats');
      expect(frenchScreen655('sitter_nav_wrapper', tab: 0), 'accueil_gardien');
      expect(frenchScreen655('walker_nav_wrapper', tab: 0), 'accueil_promeneur');
      expect(frenchScreen655('bottom_nav_wrapper', tab: 0), 'accueil_proprietaire');
      expect(frenchScreen655('bottom_nav_wrapper', tab: 2), 'pawmap');
      expect(frenchScreen655('sitter_nav_wrapper', tab: 3), 'reservations');
      expect(frenchScreen655('my_applications651_screen'), 'mes_candidatures');
      expect(frenchScreen655('airwallex_payment_screen'), 'paiement');
      expect(frenchScreen655('auth_controller'), isNull);
      for (final v in kScreenFr655.values) {
        expect(RegExp(r'^[a-z_]+$').hasMatch(v), isTrue, reason: v);
      }
    });

    test('NO_NETWORK : warn, une fois par écran et par session ; l\'écran qui en découle aussi', () async {
      final off = ApiClient(
        httpClient: MockClient((_) async => throw http.ClientException('offline')),
        storage: Get.find<GetStorage>(),
      );
      for (var i = 0; i < 3; i++) {
        await expectLater(off.get('/bookings/my', requiresAuth: true),
            throwsA(isA<NetworkUnreachableException>()));
      }
      expect(AppLog655.queue.single['code'], 'NO_NETWORK');
      expect(AppLog655.queue.single['level'], 'warn');
      AppLog655.error('LOAD_FAILED', screen: 'reservations',
          error: NetworkUnreachableException('offline'), route: '/bookings/my');
      expect(AppLog655.queue.single['code'], 'LOAD_FAILED');
      expect(AppLog655.queue.single['level'], 'warn');
      await expectLater(off.get('/bookings/my', requiresAuth: true),
          throwsA(isA<NetworkUnreachableException>()));
      AppLog655.error('LOAD_FAILED', screen: 'reservations',
          error: NetworkUnreachableException('offline'), route: '/bookings/my');
      expect(AppLog655.queue, hasLength(1));
    });

    test('TIMEOUT : warn, au plus un par route et par 10 minutes', () {
      var t = DateTime(2026, 12, 6, 10);
      AppLog655.clock = () => t;
      AppLog655.api('TIMEOUT', route: '/bookings/my');
      AppLog655.api('TIMEOUT', route: '/bookings/my');
      expect(AppLog655.queue, hasLength(1));
      expect(AppLog655.queue.single['level'], 'warn');
      AppLog655.api('TIMEOUT', route: '/posts/my');
      expect(AppLog655.queue, hasLength(2));
      t = t.add(const Duration(minutes: 11));
      AppLog655.api('TIMEOUT', route: '/bookings/my');
      // Passé 10 minutes : il compte de nouveau (regroupé, « ×2 »).
      expect(AppLog655.queue, hasLength(2));
      expect(wireEvents655(AppLog655.queue).first['detail'] as String, endsWith('×2'));
    });

    test('MISSING_TOKEN : une fois par session, écran d\'origine, et l\'écran qui échoue n\'en rajoute pas', () async {
      await GetStorage().remove(StorageKeys.authToken);
      AppLog655.enterScreen('mes_candidatures');
      for (var i = 0; i < 3; i++) {
        await expectLater(_client(200).get('/applications/my', requiresAuth: true),
            throwsA(isA<ApiException>()));
      }
      AppLog655.error('LOAD_FAILED', screen: 'mes_candidatures',
          error: ApiException('Missing auth token for authenticated request.'),
          route: '/applications/my');
      final e = AppLog655.queue.single;
      expect(e['code'], 'MISSING_TOKEN');
      expect(e['screen'], 'mes_candidatures');
      AppLog655.leaveScreen('mes_candidatures');
      expect(
          callerLine655(StackTrace.fromString(
              '#0 ApiClient._resolveHeaders (package:hopetsit/data/network/api_client.dart:479:9)\n'
              '#1 AppLog655.api (package:hopetsit/services/app_log655.dart:120:5)\n'
              '#2 SitterRepository.getMyApplicationsRaw (package:hopetsit/repositories/sitter_repository.dart:88:5)')),
          contains('sitter_repository.dart:88'));
    });

    test('détail : la 1re ligne de pile est celle de l\'appelant, pas du client HTTP', () {
      final d = errorDetail655(ApiException('x', statusCode: 500), StackTrace.fromString(
          '#0 ApiClient._decodeResponse (package:hopetsit/data/network/api_client.dart:600:7)\n'
          '#1 ApiClient.get (package:hopetsit/data/network/api_client.dart:127:12)\n'
          '#2 SitterRepository.getMyApplicationsRaw (package:hopetsit/repositories/sitter_repository.dart:88:5)'));
      expect(d, 'ApiException | #2 SitterRepository.getMyApplicationsRaw (package:hopetsit/repositories/sitter_repository.dart:88:5)');
    });

    test('une erreur d\'API attend 10 s en file (l\'écran peut l\'absorber), puis part', () async {
      var t = DateTime(2026, 12, 6, 10);
      AppLog655.clock = () => t;
      final sent = <Map<String, dynamic>>[];
      AppLog655.sender = (ev) async => sent.addAll(ev);
      AppLog655.api('API_500', route: '/bookings/my', status: 500);
      expect(await AppLog655.flush(), 0);
      t = t.add(const Duration(seconds: 11));
      expect(await AppLog655.flush(), 1);
      expect(sent.single['code'], 'API_500');
    });
  });

  group('interrupteur APP_LOG_655=off', () {
    test('rien en file, rien envoyé, l\'app répond pareil', () async {
      AppLog655.enabled = false;
      var sent = 0;
      AppLog655.sender = (e) async => sent++;
      final api = _client(500);
      Object? err;
      try {
        await api.get('/applications/my', requiresAuth: true);
      } catch (e) {
        err = e;
      }
      expect(err, isA<ApiException>());
      expect((err as ApiException).statusCode, 500);
      AppLog655.error('LOAD_FAILED');
      expect(AppLog655.queue, isEmpty);
      expect(await AppLog655.flush(force: true), 0);
      expect(sent, 0);
      AppLog655.init();
      AppLog655.installErrorHooks();
      expect(AppLog655.queue, isEmpty);
    });
  });

  testWidgets('erreur Flutter journalisée, gestionnaire précédent toujours appelé',
      (tester) async {
    final prev = FlutterError.onError;
    var prevCalled = 0;
    FlutterError.onError = (d) => prevCalled++;
    AppLog655.installErrorHooks();
    FlutterError.onError!(FlutterErrorDetails(exception: StateError('boom')));
    expect(prevCalled, 1);
    expect(AppLog655.queue.single['code'], 'FLUTTER_ERROR');
    expect(AppLog655.queue.single['detail'], startsWith('StateError'));
    FlutterError.onError = prev;
    tester.binding.platformDispatcher.onError = null;
  });

  group('lot 8 (contrôle ZOE P2 n°7)', () {
    test('exception hors API : le type seul, jamais le texte recopié', () {
      final m = describeError655(const FormatException('Unexpected token: {"name":"Camille Durand"}'));
      expect(m, 'FormatException');
      expect(m, isNot(contains('Camille')));
      Object? te;
      try {
        final dynamic v = <String, dynamic>{'x': 'Camille'}['x'];
        (v as int).toString();
      } catch (e) {
        te = e;
      }
      expect(describeError655(te!), isNot(contains('Camille')));
    });
    test('table « une seule fois » bornée', () {
      for (var i = 0; i < AppLog655.maxOnce + 50; i++) {
        AppLog655.debugFirstTime('K$i');
      }
      expect(AppLog655.onceSize, AppLog655.maxOnce);
    });
    test('écritures disque regroupées : une toutes les 2 s au plus', () {
      var now = DateTime(2026, 12, 6, 10);
      AppLog655.clock = () => now;
      for (var i = 0; i < 20; i++) {
        AppLog655.warn('LOAD_FAILED', screen: 'accueil', message: 'm$i');
      }
      expect(AppLog655.persistWrites, lessThanOrEqualTo(1));
      now = now.add(const Duration(seconds: 3));
      AppLog655.warn('LOAD_FAILED', screen: 'accueil', message: 'apres');
      expect(AppLog655.persistWrites, lessThanOrEqualTo(2));
    });
  });

  test('19/12 — pile sans aucune ligne de l app : 6 lignes gardées, pas une seule', () {
    final st = StackTrace.fromString([
      for (var i = 0; i < 9; i++) '#$i      Element.f$i (package:flutter/src/widgets/framework.dart:$i)',
    ].join('\n'));
    final d = errorDetail655(TypeError(), st);
    expect(d, contains('#0 Element.f0 (widgets/framework.dart:0)'));
    expect(d, contains('#5 Element.f5'));
    expect(d, isNot(contains('#6')));
    expect(d.length, lessThan(800));
  });
}
