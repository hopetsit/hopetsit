// 657 — raccord 6 (journal de l'app) :
//   a. erreur d'appel réseau : l'écran noté = celui au DÉPART de la requête
//      (capturé par ApiClient au lancement), pas celui au premier plan quand
//      l'erreur tombe ;
//   b. délais maison (8 s…) : le LOAD_FAILED porte la route de l'appel ;
//   c. CustomSnackbar.showError(cause: …) → champ `cause` de ERROR_SHOWN
//      (contrat 657 §3.1 : 80 caractères au plus, jamais de donnée
//      personnelle), et une ligne par MESSAGE (§3.2).
import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/services/my_link607.dart';
import 'package:hopetsit/services/supply_city600.dart';
import 'package:hopetsit/utils/dates620.dart';
import 'package:hopetsit/utils/from_rate620.dart';
import 'package:hopetsit/utils/services620.dart';
import 'package:hopetsit/widgets/bring_clients607.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'lotd_harness.dart';

Map<String, dynamic> _ctx() => <String, dynamic>{
      'build': 657,
      'version': '23.1.630',
      'platform': 'ios',
      'os': '18.0',
      'locale': 'en',
      'role': 'sitter',
    };

http.Response _json(int status, Map<String, dynamic> body) => http.Response(
      jsonEncode(body),
      status,
      headers: <String, String>{'content-type': 'application/json'},
    );

/// La personne change d'écran PENDANT la requête (feuille « candidats » →
/// « mes_candidatures »), puis la réponse tombe.
void _moveDuringRequest() {
  AppLog655.leaveScreen('candidats');
  AppLog655.enterScreen('mes_candidatures');
}

ApiClient _client(Future<http.Response> Function(http.Request) h) =>
    ApiClient(httpClient: MockClient(h), storage: Get.find<GetStorage>());

/// Client dont la réponse n'arrive jamais : seul le délai maison tranche.
ApiClient _hanging(List<Completer<http.Response>> pending) => _client((_) {
      final c = Completer<http.Response>();
      pending.add(c);
      return c.future;
    });

void _useApi(ApiClient api) {
  Get.delete<ApiClient>(force: true);
  Get.put<ApiClient>(api, permanent: true);
}

void main() {
  setUp(() async {
    await lotdSetUp(role: 'sitter');
    AppLog655.debugReset();
    AppLog655.contextOverride = _ctx;
    CustomSnackbar.debugResetBannerDedupe();
    resetMyLinkCache607();
  });
  tearDown(() {
    AppLog655.leaveScreen('candidats');
    AppLog655.leaveScreen('mes_candidatures');
    AppLog655.debugReset();
  });

  group('6a — écran au DÉPART de la requête', () {
    test('API_500 : noté sur l\'écran qui a lancé l\'appel, pas celui au premier plan', () async {
      final api = _client((_) async {
        _moveDuringRequest();
        return _json(500, <String, dynamic>{'code': 'BOOM_657', 'error': 'Échec pour camille@example.test'});
      });
      AppLog655.enterScreen('candidats');
      await expectLater(api.get('/applications/abc/accept', requiresAuth: true),
          throwsA(isA<ApiException>()));
      expect(currentScreen655(), 'mes_candidatures', reason: 'la personne a bien changé d\'écran');
      final e = AppLog655.queue.single;
      expect(e['code'], 'API_500');
      expect(e['screen'], 'candidats');
      expect(e['route'], '/applications/abc/accept');
      expect(jsonEncode(e), isNot(contains('camille')));
    });

    test('écriture (POST) et pas de réseau : même règle', () async {
      final api = _client((_) async {
        _moveDuringRequest();
        throw http.ClientException('offline');
      });
      AppLog655.enterScreen('candidats');
      await expectLater(api.post('/applications/abc/accept', body: <String, dynamic>{}, requiresAuth: true),
          throwsA(isA<NetworkUnreachableException>()));
      final e = AppLog655.queue.single;
      expect(e['code'], 'NO_NETWORK');
      expect(e['screen'], 'candidats');
    });

    test('envoi de fichier (multipart) : même règle', () async {
      final api = _client((_) async {
        _moveDuringRequest();
        return _json(409, <String, dynamic>{'code': 'TOO_MANY'});
      });
      AppLog655.enterScreen('candidats');
      await expectLater(
          api.postMultipart('/pets/abc/photos', fields: <String, String>{'x': '1'}, requiresAuth: true),
          throwsA(isA<ApiException>()));
      final e = AppLog655.queue.single;
      expect(e['code'], 'API_409');
      expect(e['screen'], 'candidats');
    });

    test('LOAD_FAILED d\'un composant absorbe l\'erreur : écran du départ, composant en détail', () async {
      final api = _client((_) async {
        _moveDuringRequest();
        return _json(500, <String, dynamic>{'code': 'BOOM_657'});
      });
      AppLog655.enterScreen('candidats');
      await expectLater(api.get('/bookings/my', requiresAuth: true), throwsA(isA<ApiException>()));
      AppLog655.error('LOAD_FAILED',
          screen: 'sitter_profile_controller',
          error: ApiException('x', statusCode: 500),
          route: '/bookings/my');
      final e = AppLog655.queue.single;
      expect(e['code'], 'LOAD_FAILED');
      expect(e['screen'], 'candidats');
      expect(e['route'], '/bookings/my');
      expect(e['status'], 500);
      expect(e['detail'] as String, startsWith('API_500 (BOOM_657)'));
      expect(e['detail'] as String, contains('dans sitter_profile_controller'));
    });

    test('LOAD_FAILED d\'un écran nommé : il reste le sien', () async {
      final api = _client((_) async {
        _moveDuringRequest();
        return _json(500, <String, dynamic>{'code': 'BOOM_657'});
      });
      AppLog655.enterScreen('candidats');
      await expectLater(api.get('/bookings/my', requiresAuth: true), throwsA(isA<ApiException>()));
      AppLog655.error('LOAD_FAILED',
          screen: 'reservations', error: ApiException('x', statusCode: 500), route: '/bookings/my');
      expect(AppLog655.queue.single['screen'], 'reservations');
    });

    test('appel direct sans écran de départ : l\'écran courant, comme en 656', () {
      AppLog655.enterScreen('candidats');
      AppLog655.api('API_500', route: '/bookings/my', status: 500);
      expect(AppLog655.queue.single['screen'], 'candidats');
      AppLog655.api('API_502', route: '/bookings/my', status: 502, screen: 'mes_candidatures');
      expect(AppLog655.queue.last['screen'], 'mes_candidatures');
    });

    test('journal coupé (APP_LOG_655=off) : rien n\'est capturé ni journalisé', () async {
      AppLog655.enabled = false;
      expect(AppLog655.screenAtStart(), isNull);
      final api = _client((_) async => _json(500, <String, dynamic>{'code': 'BOOM_657'}));
      await expectLater(api.get('/bookings/my', requiresAuth: true), throwsA(isA<ApiException>()));
      expect(AppLog655.queue, isEmpty);
    });
  });

  group('6b — délais maison : la route est jointe', () {
    Future<void> runOut(WidgetTester t, List<Completer<http.Response>> pending) async {
      // Laisse partir les délais internes d'ApiClient (30 s) : aucune
      // minuterie ne reste en attente à la fin du test.
      await t.pump(const Duration(seconds: 31));
      for (final c in pending) {
        if (!c.isCompleted) c.complete(_json(200, <String, dynamic>{}));
      }
      await t.pump();
    }

    testWidgets('dates620 : POST /pricing/estimate (8 s)', (t) async {
      final pending = <Completer<http.Response>>[];
      var done = false;
      PricingEstimate620? out;
      fetchEstimate620(_hanging(pending), <String, dynamic>{'x': 1}).then((v) {
        out = v;
        done = true;
      });
      await t.pump(const Duration(seconds: 9));
      expect(done, isTrue, reason: 'le délai maison de 8 s a tranché');
      expect(out, isNull);
      final e = AppLog655.queue.single;
      expect(e['code'], 'LOAD_FAILED');
      expect(e['route'], '/pricing/estimate');
      expect(e['detail'] as String, contains('TimeoutException'));
      await runOut(t, pending);
    });

    testWidgets('from_rate620 : POST /pricing/estimate/public (8 s)', (t) async {
      final pending = <Completer<http.Response>>[];
      unawaited(fetchPublicEstimate622(_hanging(pending), <String, dynamic>{'x': 1}));
      await t.pump(const Duration(seconds: 9));
      expect(AppLog655.queue.single['route'], '/pricing/estimate/public');
      await runOut(t, pending);
    });

    testWidgets('supply_city600 : GET /supply/city (4 s), sans la ville', (t) async {
      final pending = <Completer<http.Response>>[];
      unawaited(fetchSupplyTotal600('Zz657ville', api: _hanging(pending)));
      await t.pump(const Duration(seconds: 5));
      final e = AppLog655.queue.single;
      expect(e['route'], '/supply/city');
      expect(jsonEncode(e), isNot(contains('Zz657ville')));
      await runOut(t, pending);
    });

    testWidgets('my_link607 : GET /public/providers/me/link (8 s)', (t) async {
      final pending = <Completer<http.Response>>[];
      unawaited(fetchMyLink607(api: _hanging(pending), force: true));
      await t.pump(const Duration(seconds: 9));
      expect(AppLog655.queue.single['route'], '/public/providers/me/link');
      await runOut(t, pending);
    });

    testWidgets('bring_clients607 : GET /public/providers/badge/:role/:id (6 s), identifiant masqué', (t) async {
      final pending = <Completer<http.Response>>[];
      _useApi(_hanging(pending));
      unawaited(fetchPioneerBadge607('sitter', '6b14728cb104c3165ffdb2c4'));
      await t.pump(const Duration(seconds: 7));
      final e = AppLog655.queue.single;
      expect(e['route'], '/public/providers/badge/sitter/:id');
      expect(jsonEncode(e), isNot(contains('6b14728cb104c3165ffdb2c4')));
      await runOut(t, pending);
    });

    test('affiche PDF : gabarit fixe, jamais le lien personnel', () async {
      const link = MyLink607(slug: 'camille-durand', url: 'https://example.test/s/camille-durand', role: 'sitter');
      final ok = await downloadPoster607(link,
          httpClient: MockClient((_) async => throw const SocketException('offline')));
      expect(ok, isFalse);
      final e = AppLog655.queue.single;
      expect(e['route'], '/public/providers/:slug/poster.pdf');
      expect(jsonEncode(e).toLowerCase(), isNot(contains('camille')));
    });

    test('services620 : échec hors API → GET /app-config/services', () async {
      final api = _client((_) async => throw StateError('boom'));
      await ServiceCatalog620.load(client: api, force: true);
      final e = AppLog655.queue.single;
      expect(e['code'], 'LOAD_FAILED');
      expect(e['route'], '/app-config/services');
    });
  });

  group('6c — cause des bandeaux d\'erreur', () {
    test('logCause657 : court, jamais de donnée personnelle', () {
      expect(logCause657(null), isNull);
      expect(logCause657('  '), isNull);
      expect(logCause657('booking_not_found'), 'booking_not_found');
      expect(logCause657('firebase_network-request-failed'), 'firebase_network-request-failed');
      expect(logCause657('notHandled'), 'notHandled');
      expect(logCause657('Camille ne répond pas'), 'texte');
      expect(logCause657('camille@example.test'), 'texte');
      expect(logCause657('+33 6 12 34 56 78'), 'texte');
      expect(logCause657('https://hopetsit.com/s/camille'), 'texte');
      expect(logCause657(ApiException('Échec pour Camille', statusCode: 409,
          details: <String, dynamic>{'code': 'ALREADY_APPLIED', 'error': 'Camille'})), 'api_409_ALREADY_APPLIED');
      expect(logCause657(ApiException('x', statusCode: 500)), 'api_500');
      expect(logCause657(ApiException('Missing auth token for authenticated request.')), 'api_no_token');
      expect(logCause657(ApiTimeoutException('GET /x timed out')), 'api_timeout');
      expect(logCause657(NetworkUnreachableException('offline')), 'api_no_network');
      expect(logCause657(TimeoutException('8 s')), 'timeout');
      expect(logCause657(const FormatException('Camille Durand')), 'FormatException');
      expect(logCause657('a' * 200)!.length, 80);
    });

    test('showError(cause:) → ERROR_SHOWN.cause ; le message garde les clés (§3.2)', () {
      CustomSnackbar.showError(
        title: 'common_error',
        message: 'cand2610_write_fail',
        cause: ApiException('Camille', statusCode: 409, details: <String, dynamic>{'code': 'ALREADY_APPLIED'}),
      );
      final e = AppLog655.queue.single;
      expect(e['code'], 'ERROR_SHOWN');
      expect(e['message'], 'common_error / cand2610_write_fail');
      expect(e['cause'], 'api_409_ALREADY_APPLIED');
      final wire = wireEvents655(AppLog655.queue).single;
      expect(wire['cause'], 'api_409_ALREADY_APPLIED');
      expect(wire.keys.where((k) => k.startsWith('_')), isEmpty);
      expect(jsonEncode(wire), isNot(contains('Camille')));
    });

    test('appel existant sans cause : aucun champ `cause` (inchangé)', () {
      CustomSnackbar.showError(title: 'common_error', message: 'cand2610_write_fail');
      expect(AppLog655.queue.single.containsKey('cause'), isFalse);
    });

    test('une ligne par MESSAGE : deux bandeaux différents d\'un même écran restent deux', () {
      AppLog655.error('ERROR_SHOWN', message: 'common_error / posts_load_failed');
      AppLog655.error('ERROR_SHOWN', message: 'common_error / bookings_load_failed');
      expect(AppLog655.queue, hasLength(2));
      // Le même bandeau deux fois : regroupé (« ×2 »), cause de la dernière fois.
      AppLog655.error('ERROR_SHOWN', message: 'common_error / posts_load_failed', cause: 'first_cause');
      AppLog655.error('ERROR_SHOWN', message: 'common_error / posts_load_failed', cause: 'last_cause');
      expect(AppLog655.queue, hasLength(2));
      final first = AppLog655.queue.first;
      expect(first['_n'], 3);
      expect(first['cause'], 'last_cause');
      // Les autres codes gardent leur clé : même code + écran → regroupés.
      AppLog655.warn('LOGIN_FAILED', message: 'a');
      AppLog655.warn('LOGIN_FAILED', message: 'b');
      expect(AppLog655.queue, hasLength(3));
    });

    test('LOAD_FAILED : la cause passe aussi quand l\'erreur d\'API est absorbée', () async {
      final api = _client((_) async => _json(500, <String, dynamic>{'code': 'BOOM_657'}));
      await expectLater(api.get('/bookings/my', requiresAuth: true), throwsA(isA<ApiException>()));
      AppLog655.error('LOAD_FAILED',
          screen: 'reservations',
          error: ApiException('x', statusCode: 500),
          route: '/bookings/my',
          cause: 'bookings_list');
      final e = AppLog655.queue.single;
      expect(e['code'], 'LOAD_FAILED');
      expect(e['cause'], 'bookings_list');
    });

    test('connexion Apple / Google : SIGNIN_*_FAILED inchangé', () {
      AppLog655.signInFailed657('apple', 'apple_auth_canceled');
      final e = AppLog655.queue.single;
      expect(e['code'], 'SIGNIN_APPLE_FAILED');
      expect(e['cause'], 'apple_auth_canceled');
      expect(e['message'], 'connexion apple : apple_auth_canceled');
    });
  });
}
