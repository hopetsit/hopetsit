import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart' show visibleForTesting;
import 'package:get_storage/get_storage.dart';
import 'package:http/http.dart' as http;
// ignore: depend_on_referenced_packages
import 'package:http_parser/http_parser.dart';
import 'package:mime/mime.dart';
import 'package:package_info_plus/package_info_plus.dart';

import 'api_config.dart';
import 'api_exception.dart';
import 'secure_token_store.dart';
import '../../services/app_log655.dart';
import '../../services/perf657.dart';
import '../../utils/logger.dart';
import '../../utils/storage_keys.dart';

/// Lightweight HTTP client wrapper with shared configuration.
class ApiClient {
  /// 657 — [newClient] : fabrique d'un client neuf, utilisée au retour d'une
  /// mise en veille longue (connexions mortes). Par défaut : seulement quand
  /// ApiClient possède son client (aucun [httpClient] fourni).
  ApiClient({
    http.Client? httpClient,
    GetStorage? storage,
    http.Client Function()? newClient,
  })  : _client = httpClient ?? http.Client(),
        _newClient = newClient ?? (httpClient == null ? http.Client.new : null),
        _storage = storage ?? GetStorage() {
    _loadAppVersion();
    if (Perf657.on) Perf657.ensureWatching();
  }

  // v565 audit-inscription — en-têtes `X-App-Version` (« 23.1.562+565 », lu
  // depuis package_info_plus, sinon constante) et `X-App-Platform` : le
  // serveur s'en sert pour exiger la ville à l'inscription (build ≥ 565)
  // sans casser les anciennes apps.
  static const String _fallbackAppVersion = '23.1.637+677';
  static String _appVersion = _fallbackAppVersion;
  static bool _versionLoading = false;
  static String get appVersion => _appVersion;
  static String get appPlatform =>
      Platform.isIOS ? 'ios' : (Platform.isAndroid ? 'android' : 'other');

  static void _loadAppVersion() {
    if (_versionLoading || _appVersion != _fallbackAppVersion) return;
    _versionLoading = true;
    PackageInfo.fromPlatform().then((info) {
      final v = info.version.trim();
      final b = info.buildNumber.trim();
      if (v.isNotEmpty) _appVersion = b.isNotEmpty ? '$v+$b' : v;
    }).catchError((_) {/* constante conservée */});
  }

  http.Client _client;
  final http.Client Function()? _newClient;
  int _clientGen = Perf657.longResumeGen;
  final GetStorage _storage;

  /// 657 — le client HTTP courant. Au retour d'une mise en veille de plus de
  /// 30 s, iOS a coupé les connexions gardées ouvertes : les réutiliser fait
  /// attendre 30 s pour rien (journal : toutes les routes expirent à la même
  /// minute). On repart donc sur un client NEUF. L'ancien n'est PAS fermé
  /// tout de suite : une écriture encore en cours dessus (paiement, envoi)
  /// se termine normalement ; il est rendu 90 s plus tard, quand plus aucun
  /// appel ne peut l'attendre (délai maximal d'un appel : 30 s).
  http.Client get _httpClient {
    final make = _newClient;
    if (make != null && Perf657.on && _clientGen != Perf657.longResumeGen) {
      final old = _client;
      _client = make();
      _clientGen = Perf657.longResumeGen;
      Timer(const Duration(seconds: 90), () {
        try {
          old.close();
        } catch (_) {/* déjà fermé */}
      });
    }
    return _client;
  }

  // ── 657 — lectures identiques : une seule requête ──────────────────────
  final Map<String, _Flight657> _inFlight657 = <String, _Flight657>{};
  final Map<String, _Recent657> _recent657 = <String, _Recent657>{};

  /// Nombre de requêtes GET réellement parties / économisées (mesures).
  @visibleForTesting
  int debugGetSent657 = 0;
  @visibleForTesting
  int debugGetShared657 = 0;

  String _getKey657(Uri uri, Map<String, String> headers) {
    final b = StringBuffer(uri.toString());
    final keys = headers.keys.toList()..sort();
    for (final k in keys) {
      b
        ..write('\n')
        ..write(k)
        ..write('=')
        ..write(headers[k]);
    }
    return b.toString();
  }

  /// GET partagé : même URL (paramètres compris) + mêmes en-têtes (donc même
  /// jeton) → une seule requête, la même réponse brute pour tous les
  /// appelants (chacun la décode de son côté : aucun objet partagé).
  ///   · EN VOL : toujours, sauf si l'app a écrit quelque chose ou reçu un
  ///     événement depuis le départ de la requête (la donnée a pu changer) ;
  ///   · TOUT JUSTE TERMINÉE (< 2 s) : seulement pendant la rafale du
  ///     démarrage, réponse 2xx, et rien de changé entre-temps.
  Future<http.Response> _sharedGet657(Uri uri, Map<String, String> headers) {
    final key = _getKey657(uri, headers);
    final epoch = Perf657.epoch;
    if (Perf657.inStartupBurst) {
      final hit = _recent657[key];
      if (hit != null &&
          hit.epoch == epoch &&
          Perf657.now.difference(hit.at) < Perf657.justDone) {
        debugGetShared657++;
        return Future<http.Response>.value(hit.response);
      }
    }
    final running = _inFlight657[key];
    if (running != null && running.epoch == epoch) {
      debugGetShared657++;
      return running.future;
    }
    debugGetSent657++;
    final future = _resilientGet657(uri, headers);
    final flight = _Flight657(future, epoch);
    _inFlight657[key] = flight;
    // Le résultat (ou l'erreur) appartient aux appelants ; ici on ne fait
    // que ranger la réponse et libérer la place.
    future.then((http.Response r) {
      // Gardée 2 s, et seulement pendant la rafale du démarrage (hors de
      // cette fenêtre, aucune réponse n'est retenue en mémoire).
      if (!Perf657.inStartupBurst) {
        if (_recent657.isNotEmpty) _recent657.clear();
        return;
      }
      if (r.statusCode >= 200 && r.statusCode < 300) {
        final now = Perf657.now;
        _recent657.removeWhere(
            (_, v) => now.difference(v.at) >= Perf657.justDone);
        _recent657[key] = _Recent657(r, now, epoch);
      }
    }, onError: (Object _) {}).whenComplete(() {
      if (identical(_inFlight657[key], flight)) _inFlight657.remove(key);
    });
    return future;
  }

  static bool _transportError657(Object e) =>
      e is TimeoutException ||
      e is SocketException ||
      e is http.ClientException ||
      e is HandshakeException;

  static final Object _abandoned657 = Object();

  /// GET qui survit au réveil de l'app (iPhone surtout).
  ///   · lancé AVANT une mise en veille de plus de 30 s et toujours en
  ///     attente au retour : abandonné tout de suite (sa connexion est
  ///     morte), relancé avec un délai court (8 s), puis une dernière fois au
  ///     délai normal ;
  ///   · lancé dans les 10 s qui suivent un retour : premier essai au délai
  ///     court, puis UN réessai silencieux au délai normal ;
  ///   · échec réseau dans les 10 s qui suivent un retour : un réessai.
  /// Hors de ces cas : exactement le GET de la 656.
  Future<http.Response> _resilientGet657(
      Uri uri, Map<String, String> headers) async {
    final gen0 = Perf657.longResumeGen;
    final quiet0 = Perf657.justResumed;
    final first = _plainGet(uri, headers,
        timeout: quiet0 ? Perf657.shortTimeout : ApiConfig.receiveTimeout);
    final watch = Perf657.watchLongResume();
    try {
      Object? outcome;
      try {
        outcome = await Future.any<Object?>(<Future<Object?>>[
          first,
          watch.future.then<Object?>((_) => _abandoned657),
        ]);
      } catch (e) {
        if (!_transportError657(e)) rethrow;
        final afterResume = Perf657.longResumeGen != gen0 ||
            quiet0 ||
            Perf657.justResumed;
        if (!afterResume) rethrow;
        return await _plainGet(uri, headers, timeout: ApiConfig.receiveTimeout);
      }
      if (!identical(outcome, _abandoned657)) return outcome as http.Response;
      // Abandon : la réponse tardive (ou l'erreur) de l'ancien essai n'a plus
      // de destinataire.
      unawaited(first.then<void>((_) {}, onError: (Object _) {}));
      try {
        return await _plainGet(uri, headers, timeout: Perf657.shortTimeout);
      } catch (e) {
        if (!_transportError657(e)) rethrow;
        return await _plainGet(uri, headers, timeout: ApiConfig.receiveTimeout);
      }
    } finally {
      Perf657.unwatchLongResume(watch);
    }
  }

  /// Le GET de la 656, tel quel (rejeu unique sur connexion périmée).
  Future<http.Response> _plainGet(
    Uri uri,
    Map<String, String> resolvedHeaders, {
    required Duration timeout,
  }) async {
    try {
      return await _httpClient
          .get(uri, headers: resolvedHeaders)
          .timeout(timeout);
    } on http.ClientException catch (e) {
      // ZOE 655 (06/12) — connexion « keep-alive » déjà fermée par le
      // serveur : la 1re requête échoue avant tout en-tête (« Connection
      // closed before full header was received ») alors que le serveur va
      // bien. Vu au banc : liste des conversations du promeneur en erreur,
      // « Réessayer » la charge. Un GET ne change rien côté serveur : on le
      // rejoue UNE fois, sur ce cas seulement.
      if (!isStaleConnection655(e)) rethrow;
      return _httpClient.get(uri, headers: resolvedHeaders).timeout(timeout);
    }
  }

  /// v23.1 part 113 — public getter so external multipart uploaders can
  /// re-use the stored auth token without re-implementing storage access.
  /// v23.1 part 125 — Phase 2 audit C4 : lit en priorité depuis
  /// SecureTokenStore (keystore Android / Keychain iOS) ; fallback
  /// GetStorage le temps que la migration au boot finisse.
  String? get authToken =>
      SecureTokenStore.instance.tokenSync ??
      _storage.read<String>(StorageKeys.authToken);

  Map<String, String> get _defaultHeaders => {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'X-App-Version': _appVersion,
    'X-App-Platform': appPlatform,
  };

  /// v23.1 part 125 — Phase 2 audit C3.
  /// Wrapper qui exécute une requête HTTP et convertit les erreurs bas
  /// niveau en exceptions métier distinctes :
  ///   - `SocketException`     → `NetworkUnreachableException` (pas de réseau)
  ///   - `TimeoutException`    → `ApiTimeoutException` (Render cold start, etc.)
  ///   - `http.ClientException`/autre IO → `NetworkUnreachableException`
  ///   - tout autre throw (incl. `ApiException` levée par `_decodeResponse`)
  ///     remonte tel quel.
  Future<dynamic> _runRequest(
    String method,
    Uri uri,
    Future<http.Response> Function() task,
  ) async {
    final start = DateTime.now();
    // 657 (raccord 6a) — écran d'où PART la requête : l'erreur qui tombe
    // plus tard (autre écran, autre onglet) est notée sur celui-ci.
    // Journal seulement : aucun effet sur la requête elle-même.
    final String? screen0 = AppLog655.screenAtStart();
    try {
      final response = await task();
      _logResponse(uri, response);
      return _decodeResponse(response, method: method, uri: uri, screen: screen0);
    } on SocketException catch (e) {
      journal655('NO_NETWORK', method: method, uri: uri, screen: screen0);
      throw NetworkUnreachableException(
        'No internet connection',
        cause: e,
      );
    } on TimeoutException {
      journal655('TIMEOUT', method: method, uri: uri, screen: screen0);
      throw ApiTimeoutException(
        '$method ${uri.path} timed out',
        elapsed: DateTime.now().difference(start),
      );
    } on http.ClientException catch (e) {
      // Réseau interrompu, TLS handshake KO, DNS introuvable, etc.
      journal655('NO_NETWORK', method: method, uri: uri, screen: screen0);
      throw NetworkUnreachableException(
        'Network request failed: ${e.message}',
        cause: e,
      );
    } on HandshakeException catch (e) {
      journal655('NO_NETWORK', method: method, uri: uri, screen: screen0);
      throw NetworkUnreachableException(
        'TLS handshake failed',
        cause: e,
      );
    }
  }

  /// Executes a GET request and returns the decoded JSON body.
  Future<dynamic> get(
    String endpoint, {
    Map<String, dynamic>? queryParameters,
    Map<String, String>? headers,
    bool requiresAuth = false,
  }) async {
    final uri = _buildUri(endpoint, queryParameters);
    final resolvedHeaders = _resolveHeaders(
      headers,
      requiresAuth: requiresAuth,
      uri: uri,
    );
    _logRequest('GET', uri, resolvedHeaders);
    // 657 — lectures identiques partagées + réveil de l'app. Avec
    // `--dart-define=PERF657=off` : le GET de la 656, sans rien d'autre.
    if (Perf657.on) {
      return _runRequest(
          'GET', uri, () => _sharedGet657(uri, resolvedHeaders));
    }
    return _runRequest(
        'GET',
        uri,
        () => _plainGet(uri, resolvedHeaders,
            timeout: ApiConfig.receiveTimeout));
  }

  /// Executes a POST request and returns the decoded JSON body.
  Future<dynamic> post(
    String endpoint, {
    Map<String, dynamic>? queryParameters,
    Object? body,
    Map<String, String>? headers,
    bool requiresAuth = false,
  }) async {
    final uri = _buildUri(endpoint, queryParameters);
    final resolvedHeaders = _resolveHeaders(
      headers,
      requiresAuth: requiresAuth,
      uri: uri,
    );
    _logRequest('POST', uri, resolvedHeaders, body: body);
    return _write657(uri, () => _runRequest('POST', uri, () => _httpClient
        .post(uri, headers: resolvedHeaders, body: _encodeBody(body))
        .timeout(ApiConfig.receiveTimeout)));
  }

  /// Executes a PUT request and returns the decoded JSON body.
  Future<dynamic> put(
    String endpoint, {
    Map<String, dynamic>? queryParameters,
    Object? body,
    Map<String, String>? headers,
    bool requiresAuth = false,
  }) async {
    final uri = _buildUri(endpoint, queryParameters);
    final resolvedHeaders = _resolveHeaders(
      headers,
      requiresAuth: requiresAuth,
      uri: uri,
    );
    _logRequest('PUT', uri, resolvedHeaders, body: body);
    return _write657(uri, () => _runRequest('PUT', uri, () => _httpClient
        .put(uri, headers: resolvedHeaders, body: _encodeBody(body))
        .timeout(ApiConfig.receiveTimeout)));
  }

  /// Executes a PATCH request and returns the decoded JSON body.
  Future<dynamic> patch(
    String endpoint, {
    Map<String, dynamic>? queryParameters,
    Object? body,
    Map<String, String>? headers,
    bool requiresAuth = false,
  }) async {
    final uri = _buildUri(endpoint, queryParameters);
    final resolvedHeaders = _resolveHeaders(
      headers,
      requiresAuth: requiresAuth,
      uri: uri,
    );
    _logRequest('PATCH', uri, resolvedHeaders, body: body);
    return _write657(uri, () => _runRequest('PATCH', uri, () => _httpClient
        .patch(uri, headers: resolvedHeaders, body: _encodeBody(body))
        .timeout(ApiConfig.receiveTimeout)));
  }

  /// Executes a DELETE request and returns the decoded JSON body (if any).
  Future<dynamic> delete(
    String endpoint, {
    Map<String, dynamic>? queryParameters,
    Object? body,
    Map<String, String>? headers,
    bool requiresAuth = false,
  }) async {
    final uri = _buildUri(endpoint, queryParameters);
    final resolvedHeaders = _resolveHeaders(
      headers,
      requiresAuth: requiresAuth,
      uri: uri,
    );
    _logRequest('DELETE', uri, resolvedHeaders, body: body);
    return _write657(uri, () => _runRequest('DELETE', uri, () => _httpClient
        .delete(uri, headers: resolvedHeaders, body: _encodeBody(body))
        .timeout(ApiConfig.receiveTimeout)));
  }

  /// Executes a POST request with multipart/form-data for file uploads.
  /// Supports both single file and multiple files.
  Future<dynamic> postMultipart(
    String endpoint, {
    File? file,
    List<File>? files,
    String fileFieldName = 'file',
    Map<String, String>? fields,
    Map<String, String>? headers,
    bool requiresAuth = false,
  }) async {
    final uri = _buildUri(endpoint, null);
    final resolvedHeaders = _resolveHeaders(
      headers,
      requiresAuth: requiresAuth,
      uri: uri,
    );

    // Remove Content-Type header for multipart requests (it will be set automatically)
    final multipartHeaders = Map<String, String>.from(resolvedHeaders);
    multipartHeaders.remove('Content-Type');

    final request = http.MultipartRequest('POST', uri);
    request.headers.addAll(multipartHeaders);

    // Handle multiple files
    if (files != null && files.isNotEmpty) {
      for (final file in files) {
        final mimeType = lookupMimeType(file.path) ?? 'image/jpeg';
        final contentType = MediaType.parse(mimeType);
        request.files.add(
          await http.MultipartFile.fromPath(
            fileFieldName,
            file.path,
            contentType: contentType,
          ),
        );
      }
    } else if (file != null) {
      // Handle single file (backward compatibility)
      final mimeType = lookupMimeType(file.path) ?? 'image/jpeg';
      final contentType = MediaType.parse(mimeType);
      request.files.add(
        await http.MultipartFile.fromPath(
          fileFieldName,
          file.path,
          contentType: contentType,
        ),
      );
    }

    // Add additional fields if provided
    if (fields != null) {
      request.fields.addAll(fields);
    }

    _logRequest('POST (multipart)', uri, multipartHeaders);

    Perf657.touch(); // 657 — une écriture part : plus aucune lecture partagée
    final String? screen0 = AppLog655.screenAtStart(); // 657 (raccord 6a)
    try {
      final streamedResponse = await _httpClient
          .send(request)
          .timeout(ApiConfig.receiveTimeout);

      final response = await http.Response.fromStream(streamedResponse);
      _logResponse(uri, response);
      return _decodeResponse(response, uri: uri, screen: screen0);
    } finally {
      Perf657.touch();
    }
  }

  /// Executes a POST request with multipart/form-data supporting multiple files
  /// with different field names. Accepts a map where keys are field names and
  /// values are either a single File or List`<File>`.
  Future<dynamic> postMultipartWithFields({
    required String endpoint,
    required Map<String, dynamic>
    fileFields, // e.g. {'avatar': File, 'photo': [File, File]}
    Map<String, String>? textFields,
    Map<String, dynamic>? queryParameters,
    Map<String, String>? headers,
    bool requiresAuth = false,
  }) async {
    final uri = _buildUri(endpoint, queryParameters);
    final resolvedHeaders = _resolveHeaders(
      headers,
      requiresAuth: requiresAuth,
      uri: uri,
    );

    // Remove Content-Type header for multipart requests
    final multipartHeaders = Map<String, String>.from(resolvedHeaders);
    multipartHeaders.remove('Content-Type');

    final request = http.MultipartRequest('POST', uri);
    request.headers.addAll(multipartHeaders);

    // Process file fields
    for (final entry in fileFields.entries) {
      final fieldName = entry.key;
      final value = entry.value;

      if (value is File) {
        // Single file
        final mimeType = lookupMimeType(value.path) ?? 'image/jpeg';
        final contentType = MediaType.parse(mimeType);
        request.files.add(
          await http.MultipartFile.fromPath(
            fieldName,
            value.path,
            contentType: contentType,
          ),
        );
      } else if (value is List<File>) {
        // Multiple files with same field name
        for (final file in value) {
          final mimeType = lookupMimeType(file.path) ?? 'image/jpeg';
          final contentType = MediaType.parse(mimeType);
          request.files.add(
            await http.MultipartFile.fromPath(
              fieldName,
              file.path,
              contentType: contentType,
            ),
          );
        }
      }
    }

    // Add text fields if provided
    if (textFields != null) {
      request.fields.addAll(textFields);
    }

    _logRequest('POST (multipart)', uri, multipartHeaders);

    Perf657.touch(); // 657 — une écriture part : plus aucune lecture partagée
    final String? screen0 = AppLog655.screenAtStart(); // 657 (raccord 6a)
    try {
      final streamedResponse = await _httpClient
          .send(request)
          .timeout(ApiConfig.receiveTimeout);

      final response = await http.Response.fromStream(streamedResponse);
      _logResponse(uri, response);
      return _decodeResponse(response, uri: uri, screen: screen0);
    } finally {
      Perf657.touch();
    }
  }

  /// Executes a PUT request with multipart/form-data for file uploads.
  Future<dynamic> putMultipart(
    String endpoint, {
    required File file,
    String fileFieldName = 'file',
    Map<String, String>? fields,
    Map<String, String>? headers,
    Map<String, dynamic>? queryParameters,
    bool requiresAuth = false,
  }) async {
    final uri = _buildUri(endpoint, queryParameters);
    final resolvedHeaders = _resolveHeaders(
      headers,
      requiresAuth: requiresAuth,
      uri: uri,
    );

    // Remove Content-Type header for multipart requests (it will be set automatically)
    final multipartHeaders = Map<String, String>.from(resolvedHeaders);
    multipartHeaders.remove('Content-Type');

    final request = http.MultipartRequest('PUT', uri);
    request.headers.addAll(multipartHeaders);

    // Determine content type from file
    final mimeType = lookupMimeType(file.path) ?? 'image/jpeg';
    final contentType = MediaType.parse(mimeType);

    // Add file with explicit content type
    request.files.add(
      await http.MultipartFile.fromPath(
        fileFieldName,
        file.path,
        contentType: contentType,
      ),
    );

    // Add additional fields if provided
    if (fields != null) {
      request.fields.addAll(fields);
    }

    _logRequest('PUT (multipart)', uri, multipartHeaders);

    Perf657.touch(); // 657 — une écriture part : plus aucune lecture partagée
    final String? screen0 = AppLog655.screenAtStart(); // 657 (raccord 6a)
    try {
      final streamedResponse = await _httpClient
          .send(request)
          .timeout(ApiConfig.receiveTimeout);

      final response = await http.Response.fromStream(streamedResponse);
      _logResponse(uri, response);
      return _decodeResponse(response, uri: uri, screen: screen0);
    } finally {
      Perf657.touch();
    }
  }

  /// 657 — toute écriture (POST / PUT / PATCH / DELETE) avance le compteur
  /// « quelque chose a changé », au départ ET à la fin : une lecture lancée
  /// avant ou pendant l'écriture n'est jamais resservie à une lecture
  /// lancée après. Une écriture n'est JAMAIS relancée automatiquement.
  ///
  /// Exception : l'envoi du journal de l'app et de la mesure d'audience
  /// (toutes les 30 s) ne change aucune donnée affichée — il ne compte pas,
  /// sinon aucune lecture ne resterait « fraîche » plus de 30 s.
  Future<dynamic> _write657(Uri uri, Future<dynamic> Function() task) async {
    final bool counts = !kAppLogSkipRoutes655.any(uri.path.contains);
    if (counts) Perf657.touch();
    try {
      return await task();
    } finally {
      if (counts) Perf657.touch();
    }
  }

  /// 655 — journal de l'app (CONTRAT_JOURNAL_655) : route en gabarit,
  /// statut et code serveur court, JAMAIS le corps. 401 (session) et 404
  /// (ressource absente, souvent voulue) ne sont pas journalisés ici ; les
  /// routes du journal lui-même et de la mesure sont ignorées (pas de boucle).
  static void journal655(
    String code, {
    String? method,
    Uri? uri,
    int? status,
    String? serverCode,
    String? screen,
  }) {
    try {
      final path = uri?.path ?? '';
      if (kAppLogSkipRoutes655.any(path.contains)) return;
      final route = templateRoute655(path);
      final m = method ?? '';
      final msg = [
        if (m.isNotEmpty) m,
        route,
        if (status != null) '→ $status' else '→ $code',
        if (serverCode != null) '($serverCode)',
      ].join(' ');
      // 655 (lot 6) — niveaux, limites (NO_NETWORK, TIMEOUT, MISSING_TOKEN)
      // et absorption par l'écran : dans AppLog655.api.
      // 657 (raccord 6a) — [screen] : écran au départ de la requête.
      AppLog655.api(code,
          route: route,
          status: status,
          serverCode: serverCode,
          message: msg,
          screen: screen);
    } catch (_) {/* jamais bloquant */}
  }

  Uri _buildUri(String endpoint, Map<String, dynamic>? queryParameters) {
    final uri = Uri.parse('${ApiConfig.baseUrl}$endpoint');
    if (queryParameters == null) {
      return uri;
    }

    final sanitizedQuery = queryParameters.map(
      (key, value) => MapEntry(key, value?.toString() ?? ''),
    );

    return uri.replace(queryParameters: sanitizedQuery);
  }

  Map<String, String> _mergeHeaders(Map<String, String>? headers) {
    if (headers == null) {
      return _defaultHeaders;
    }
    return {..._defaultHeaders, ...headers};
  }

  Map<String, String> _resolveHeaders(
    Map<String, String>? headers, {
    required bool requiresAuth,
    Uri? uri,
  }) {
    final mergedHeaders = _mergeHeaders(headers);

    if (!requiresAuth) {
      return mergedHeaders;
    }

    // v23.1 part 125 — Phase 2 audit C4 : SecureTokenStore prioritaire,
    // GetStorage en fallback (cas où l'app vient juste d'être upgrade et
    // la migration au boot n'a pas encore tourné).
    final token = SecureTokenStore.instance.tokenSync ??
        _storage.read<String>(StorageKeys.authToken);

    if (token == null || token.isEmpty) {
      // Pas connecté (aucun rôle enregistré) : appel attendu sans jeton, non
      // journalisé ; connecté sans jeton = anomalie, journalisée.
      final role = _storage.read<String>(StorageKeys.userRole);
      if (role != null && role.isNotEmpty) {
        journal655('MISSING_TOKEN', uri: uri);
      }
      throw ApiException(
        'Missing auth token for authenticated request.',
        details: token,
      );
    }

    return {...mergedHeaders, 'Authorization': 'Bearer $token'};
  }

  void _logRequest(
    String method,
    Uri uri,
    Map<String, String> headers, {
    Object? body,
  }) {
    final sanitizedHeaders = _sanitizeHeaders(headers);
    final sanitizedBody = _sanitizeBody(body);

    AppLogger.logRequest(
      method: method,
      url: uri.toString(),
      headers: sanitizedHeaders,
      body: _asLoggableBody(sanitizedBody),
    );
  }

  void _logResponse(Uri uri, http.Response response) {
    AppLogger.logResponse(
      statusCode: response.statusCode,
      url: uri.toString(),
      responseBody: response.body.isEmpty
          ? null
          : _tryDecodeJson(hideHandoverCode667(response.body)),
    );
  }

  /// 667 — le code de remise reçu par le propriétaire ne s'écrit jamais dans
  /// le journal. Pure.
  static String hideHandoverCode667(String body) =>
      body.replaceAll(RegExp(r'"handoverCode"\s*:\s*"[^"]*"'), '"handoverCode":"***"');

  Map<String, String> _sanitizeHeaders(Map<String, String> headers) {
    final sanitized = <String, String>{};
    for (final entry in headers.entries) {
      final key = entry.key;
      final lowerKey = key.toLowerCase();
      if (lowerKey == 'authorization' || lowerKey == 'cookie') {
        sanitized[key] = '***';
      } else {
        sanitized[key] = entry.value;
      }
    }
    return sanitized;
  }

  Object? _sanitizeBody(Object? body) {
    if (body == null) {
      return null;
    }

    if (body is Map) {
      return body.map((key, value) {
        final lowerKey = key.toString().toLowerCase();
        if (lowerKey.contains('password') ||
            lowerKey.contains('token') ||
            lowerKey.contains('secret') ||
            // 661 — jamais un numéro de compte complet dans le journal.
            lowerKey == 'iban' ||
            // 667 — jamais un code (remise, e-mail) dans le journal.
            lowerKey == 'code' ||
            lowerKey == 'handovercode' ||
            lowerKey == 'ibannumber' ||
            lowerKey == 'accountnumber') {
          return MapEntry(key, '***');
        }
        return MapEntry(key, value);
      });
    }

    if (body is String) {
      try {
        final decoded = jsonDecode(body);
        return _sanitizeBody(decoded);
      } catch (_) {
        return body.replaceAll(
          RegExp(r'"password"\s*:\s*"[^"]+"'),
          '"password":"***"',
        );
      }
    }

    return body;
  }

  Map<String, dynamic>? _asLoggableBody(Object? body) {
    if (body == null) {
      return null;
    }

    if (body is Map<String, dynamic>) {
      return body;
    }

    if (body is Map) {
      return body.map((key, value) => MapEntry(key.toString(), value));
    }

    return {'raw': body.toString()};
  }

  Object? _encodeBody(Object? body) {
    if (body == null) {
      return null;
    }
    if (body is String) {
      return body;
    }
    return jsonEncode(body);
  }

  /// 664 — appelé quand le serveur répond « compte suspendu / banni » (posé par AuthController).
  static void Function(String status)? onAccountBlocked664;

  // ── 676 (NEO, décision de Daniel du 29/12) — accès coupé par le serveur ──
  //
  // Le serveur répond 401 `SESSION_REVOKED` quand l'accès de CE téléphone a
  // été annulé (mot de passe refait ou changé ailleurs). L'app revient alors
  // à la connexion avec un message clair, au lieu de « Session expirée » et
  // d'écrans vides. Un 401 sans ce code (jeton périmé, réseau) ne déconnecte
  // toujours JAMAIS (règle de Daniel, v23.1.154).

  /// Posé par AuthController : l'accès en main vient d'être coupé.
  static void Function()? onSessionRevoked676;

  static int _swapDepth676 = 0;
  static String? _revokedDuringSwap676;
  static DateTime? _swapAt676;

  /// Code serveur d'un accès coupé. Pure.
  static bool isRevokedBody676(int statusCode, Object? body) =>
      statusCode == 401 && body is Map && body['code'] == 'SESSION_REVOKED';

  /// Vrai pendant (et 10 s après) un changement d'accès sur ce téléphone : une
  /// lecture partie avec l'ancien jeton peut être refusée, ce n'est pas une
  /// session expirée.
  static bool get swappingSession676 =>
      _swapDepth676 > 0 ||
      (_swapAt676 != null &&
          DateTime.now().difference(_swapAt676!) < const Duration(seconds: 10));

  /// Exécute [task], qui coupe les accès d'avant puis enregistre le nouveau
  /// (changer son mot de passe). Un refus reçu entre-temps est mis de côté :
  /// il ne compte que si, à la fin, le jeton refusé est toujours celui en main.
  static Future<T> duringSessionSwap676<T>(Future<T> Function() task) async {
    _swapDepth676++;
    try {
      return await task();
    } finally {
      _swapDepth676--;
      _swapAt676 = DateTime.now();
      if (_swapDepth676 == 0) {
        final String? refused = _revokedDuringSwap676;
        _revokedDuringSwap676 = null;
        if (refused != null && refused == SecureTokenStore.currentToken()) {
          _swapAt676 = null;
          onSessionRevoked676?.call();
        }
      }
    }
  }

  static void _noteRevoked676(http.Response response) {
    final Map<String, String> sent =
        response.request?.headers ?? const <String, String>{};
    String auth = '';
    sent.forEach((String k, String v) {
      if (k.toLowerCase() == 'authorization') auth = v;
    });
    // Requête sans jeton (échange d'un lien…) : la session en main n'est pas
    // en cause.
    if (!auth.startsWith('Bearer ')) return;
    final String used = auth.substring(7);
    // Réponse tardive à un ANCIEN jeton (mot de passe changé, reconnexion,
    // changement de profil) : le jeton en main, lui, est bon.
    if (used.isEmpty || used != SecureTokenStore.currentToken()) return;
    if (_swapDepth676 > 0) {
      _revokedDuringSwap676 = used;
      return;
    }
    onSessionRevoked676?.call();
  }

  @visibleForTesting
  static void resetRevoked676() {
    onSessionRevoked676 = null;
    _swapDepth676 = 0;
    _revokedDuringSwap676 = null;
    _swapAt676 = null;
  }

  dynamic _decodeResponse(http.Response response,
      {String? method, Uri? uri, String? screen}) {
    final statusCode = response.statusCode;
    if (statusCode < 200 || statusCode >= 300) {
      final decodedBody = response.body.isEmpty
          ? null
          : _tryDecodeJson(response.body);
      if (statusCode >= 400 && statusCode != 401 && statusCode != 404) {
        journal655('API_$statusCode',
            method: method ?? response.request?.method,
            uri: uri ?? response.request?.url,
            status: statusCode,
            serverCode: serverCode655(decodedBody),
            screen: screen);
      }
      // 664 — compte suspendu ou banni par l'admin : l'app le dit et déconnecte (avant : des écrans vides en 401).
      if (statusCode == 401 && decodedBody is Map) {
        final String st = (decodedBody['status'] ?? '').toString();
        if (st == 'suspended' || st == 'banned') onAccountBlocked664?.call(st);
      }
      if (isRevokedBody676(statusCode, decodedBody)) _noteRevoked676(response);
      throw ApiException(
        _extractErrorMessage(decodedBody, statusCode),
        statusCode: statusCode,
        details: decodedBody,
      );
    }

    if (response.body.isEmpty) {
      return null;
    }

    return _tryDecodeJson(response.body);
  }

  dynamic _tryDecodeJson(String body) {
    try {
      return jsonDecode(body);
    } catch (_) {
      return body;
    }
  }

  String _extractErrorMessage(dynamic data, int statusCode) {
    if (data == null) {
      return 'Request failed ($statusCode)';
    }

    if (data is String && data.trim().isNotEmpty) {
      return data;
    }

    if (data is Map) {
      final normalized = data.map(
        (key, value) => MapEntry(key.toString().toLowerCase(), value),
      );

      // v532 — `details` n'est PLUS prioritaire. Le backend y met la cause
      // technique brute des 500 (ex. « [ValidationError] Validation failed
      // on: currency. Sitter validation failed: currency: `GBP` is not a
      // valid enum value for path `currency`. »), en anglais et incompréhen-
      // sible : c'était ce texte qui s'affichait dans le toast d'inscription.
      // On sert d'abord le message destiné à l'utilisateur et on ne retombe
      // sur `details` que si rien d'autre n'est exploitable.
      for (final key in const [
        'message',
        'error',
        'error_message',
        'detail',
        'description',
      ]) {
        final value = normalized[key];
        final message = _valueToMessage(value);
        if (message != null) {
          return message;
        }
      }
      // Dernier recours : cause technique (mieux que « Request failed 500 »).
      final fallback = _valueToMessage(normalized['details']);
      if (fallback != null) return fallback;
    }

    if (data is List && data.isNotEmpty) {
      final message = _valueToMessage(data.first);
      if (message != null) {
        return message;
      }
    }

    return 'Request failed ($statusCode)';
  }

  String? _valueToMessage(dynamic value) {
    if (value == null) {
      return null;
    }
    if (value is String && value.trim().isNotEmpty) {
      return value;
    }
    if (value is List && value.isNotEmpty) {
      return _valueToMessage(value.first);
    }
    if (value is Map &&
        value.isNotEmpty &&
        value.values.first is String &&
        (value.values.first as String).trim().isNotEmpty) {
      return value.values.first as String;
    }
    return null;
  }

  /// Dispose the underlying HTTP client when no longer needed.
  void dispose() {
    _client.close();
  }
}

class _Flight657 {
  _Flight657(this.future, this.epoch);
  final Future<http.Response> future;
  final int epoch;
}

class _Recent657 {
  _Recent657(this.response, this.at, this.epoch);
  final http.Response response;
  final DateTime at;
  final int epoch;
}

/// ZOE 655 — socket réutilisé déjà fermé par le serveur (aucun octet de
/// réponse reçu) : seul cas où un GET est rejoué une fois.
bool isStaleConnection655(http.ClientException e) {
  return e.message
      .toLowerCase()
      .contains('connection closed before full header was received');
}
