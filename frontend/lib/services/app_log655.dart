// 655 (PAM, 06/12/2026 — ordre de Daniel : « corrige tout, crée le journal de
// l'app »). Contrat : ~/hopetsit-social/CONTRAT_JOURNAL_655.md, « Côté app ».
//
// JOURNAL DE L'APP : chaque erreur qu'un utilisateur voit (« Impossible de
// charger », « Réessaie »…) ou que l'app rattrape est enregistrée, avec assez
// de contexte pour la comprendre, SANS donnée personnelle :
//   · route d'API en gabarit (`/applications/:id`), jamais de paramètre ;
//   · jamais de corps de requête ni de réponse, jamais de jeton ni d'e-mail ;
//   · message ≤ 300 caractères, détail ≤ 800, nettoyés (e-mail, jeton,
//     téléphone, identifiant) avant même d'être mis en file.
//
// File en mémoire + sur disque (50 au plus, les plus anciens tombent), envoi
// groupé (20 au plus) au plus toutes les 30 s et au retour au premier plan,
// vers `POST /api/v1/app-log` (le serveur répond toujours 204).
// Jamais bloquant, jamais d'erreur visible, pas de boucle : un échec d'envoi du
// journal ne se journalise JAMAIS (ApiClient ignore `/app-log`).
// Interrupteur de compilation : `--dart-define=APP_LOG_655=off` → plus rien
// n'est mis en file ni envoyé, l'app marche à l'identique.
import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';

import '../data/network/api_client.dart';
import '../data/network/api_config.dart';
import '../data/network/api_exception.dart';
import '../data/network/secure_token_store.dart';
import '../utils/map_ui_state.dart' show currentMainTab;
import '../utils/storage_keys.dart';

/// Routes que le journal ne surveille jamais (évite toute boucle).
const List<String> kAppLogSkipRoutes655 = <String>['/app-log', '/site-events'];

class AppLog655 {
  AppLog655._();

  static const String _sw =
      String.fromEnvironment('APP_LOG_655', defaultValue: 'on');

  /// Interrupteur (compilation), remplaçable en test.
  static bool enabled = _sw != 'off';

  static const int maxQueue = 50;
  static const int maxBatch = 20;
  static const Duration minGap = Duration(seconds: 30);
  static const Duration firstDelay = Duration(seconds: 4);
  static const String storageKey = 'app_log_655_queue';
  static const String deviceKey = 'app_log_655_device';
  static String? _device;

  // ── 655 (lot 6) — moins de bruit : une erreur vue = un événement ──
  /// Un événement d'API attend au moins ce temps en file : le LOAD_FAILED /
  /// LOAD_RETRY de l'écran qui suit l'absorbe (une seule ligne au lieu de 3).
  static const Duration apiHold = Duration(seconds: 10);
  /// Fenêtre « même instant » entre l'erreur d'API et l'échec de l'écran.
  static const Duration causeWindow = Duration(seconds: 5);
  /// TIMEOUT : au plus un par route et par 10 minutes.
  static const Duration timeoutGap = Duration(minutes: 10);
  /// Limites de la session (NO_NETWORK par écran, MISSING_TOKEN, TIMEOUT).
  static final Map<String, DateTime> _once = <String, DateTime>{};
  /// Dernière erreur journalisée par ApiClient (même si elle a été limitée).
  static ({String code, String route, int? status, String? serverCode, DateTime at, String screen})? _lastCause;
  /// Feuille posée sur la route courante (« candidats ») : son nom d'écran.
  static String? _overlay;
  static String? _overlayRoute;

  /// Une feuille (bottom sheet) s'ouvre : elle devient l'écran courant tant
  /// que la route ne change pas.
  static void enterScreen(String name) {
    _overlay = name;
    try {
      _overlayRoute = Get.currentRoute;
    } catch (_) {
      _overlayRoute = null;
    }
  }

  static void leaveScreen(String name) {
    if (_overlay != name) return;
    _overlay = null;
    _overlayRoute = null;
  }

  /// Nom de la feuille si elle est toujours au premier plan.
  static String? overlayFor(String route) =>
      _overlay != null && _overlayRoute == route ? _overlay : null;

  /// 657 (raccord 6a) — écran courant au DÉPART d'une requête, capturé par
  /// ApiClient au lancement : l'erreur qui tombe 8 s plus tard sur un autre
  /// écran est notée sur celui qui a LANCÉ l'appel. Null si le journal est
  /// coupé (`APP_LOG_655=off`) : rien n'est calculé. Jamais bloquant.
  static String? screenAtStart() {
    if (!enabled) return null;
    try {
      return currentScreen655();
    } catch (_) {
      return null;
    }
  }

  /// Erreur vue par ApiClient (statut ≥ 400, réseau, délai, jeton manquant).
  /// [screen] : écran au départ de la requête ([screenAtStart]) ; à défaut,
  /// l'écran courant (comportement 655-656).
  static void api(
    String code, {
    required String route,
    int? status,
    String? serverCode,
    String? message,
    String? screen,
  }) {
    if (!enabled) return;
    try {
      final now = clock();
      final c = normalizeCode655(code);
      final scr = (screen != null && screen.isNotEmpty) ? screen : currentScreen655();
      _lastCause = (code: c, route: route, status: status, serverCode: serverCode, at: now, screen: scr);
      if (c == 'NO_NETWORK') {
        // Pas d'Internet chez l'utilisateur : pas un défaut de l'app.
        if (!_firstTime('NO_NETWORK|$scr', null)) return;
        _add('warn', c, scr, null, null, route, status, message, api: true, atScreen: scr);
        return;
      }
      if (c == 'TIMEOUT') {
        if (!_firstTime('TIMEOUT|$route', timeoutGap)) return;
        _add('warn', c, scr, null, null, route, status, message, api: true, atScreen: scr);
        return;
      }
      if (c == 'MISSING_TOKEN') {
        // LA piste du « Impossible de charger » : une fois par session, avec
        // l'écran d'origine et la 1re ligne de pile hors client HTTP.
        if (!_firstTime('MISSING_TOKEN', null)) return;
        _add('error', c, scr, null, null, route, status, message,
            detail: callerLine655(StackTrace.current), atScreen: scr);
        return;
      }
      final isError = status == null || status >= 500;
      _add(isError ? 'error' : 'warn', c, scr, null, null, route, status, message,
          api: true, serverCode: serverCode, atScreen: scr);
    } catch (_) {/* jamais bloquant */}
  }

  @visibleForTesting
  static int get onceSize => _once.length;
  @visibleForTesting
  static bool debugFirstTime(String key) => _firstTime(key, null);

  /// Vrai la première fois (ou après [gap]) ; mémorise le passage.
  static bool _firstTime(String key, Duration? gap) {
    final now = clock();
    final last = _once[key];
    if (last != null && (gap == null || now.difference(last) < gap)) return false;
    // Lot 8 (ZOE P2 n°7) — table bornée : la plus ancienne clé sort.
    if (last == null && _once.length >= maxOnce) {
      _once.remove(_once.keys.first);
    }
    _once[key] = now;
    return true;
  }

  /// Identifiant d'installation tiré au hasard UNE fois (24 caractères
  /// `A-Za-z0-9`), gardé sur le téléphone : ne dit rien de la personne ni de
  /// l'appareil ; sert seulement à compter les « comptes touchés » quand
  /// l'utilisateur n'est pas connecté.
  static String device() {
    final d = _device;
    if (d != null) return d;
    String? v;
    try {
      v = GetStorage().read<String>(deviceKey);
    } catch (_) {/* disque indisponible : identifiant de session */}
    if (v == null || !isValidDevice655(v)) {
      v = newDevice655();
      try {
        GetStorage().write(deviceKey, v);
      } catch (_) {/* idem */}
    }
    return _device = v;
  }

  static final List<Map<String, dynamic>> _queue = <Map<String, dynamic>>[];
  static DateTime? _lastSend;
  static bool _sending = false;
  static bool _restored = false;
  static Timer? _timer;
  static _Resume655? _observer;

  // ── points d'injection (tests) ──
  static Future<void> Function(List<Map<String, dynamic>> events)? sender;
  static Map<String, dynamic> Function()? contextOverride;
  static DateTime Function() clock = DateTime.now;
  static bool? timersOverride;

  /// Nombre d'envois tentés (tests / mesure).
  static int sendAttempts = 0;

  static List<Map<String, dynamic>> get queue =>
      List<Map<String, dynamic>>.unmodifiable(_queue);

  static bool get _timers =>
      timersOverride ??
      !(Platform.environment.containsKey('FLUTTER_TEST'));

  /// À appeler une fois au démarrage, après `GetStorage.init()`.
  static void init() {
    if (!enabled) return;
    _restore();
    if (_observer == null) {
      try {
        _observer = _Resume655();
        WidgetsBinding.instance.addObserver(_observer!);
      } catch (_) {/* jamais bloquant */}
    }
    if (_queue.isNotEmpty) _schedule();
  }

  /// Branche FlutterError.onError et les erreurs hors zone (EN PLUS de
  /// Crashlytics : le gestionnaire déjà posé est toujours appelé).
  static void installErrorHooks() {
    if (!enabled) return;
    final prevFlutter = FlutterError.onError;
    FlutterError.onError = (FlutterErrorDetails d) {
      try {
        error('FLUTTER_ERROR',
            screen: currentScreen655(), error: d.exception, stack: d.stack);
      } catch (_) {/* jamais bloquant */}
      if (prevFlutter != null) {
        prevFlutter(d);
      } else {
        FlutterError.presentError(d);
      }
    };
    final dispatcher = WidgetsBinding.instance.platformDispatcher;
    final prevZone = dispatcher.onError;
    dispatcher.onError = (Object e, StackTrace st) {
      try {
        error('ZONE_ERROR', screen: currentScreen655(), error: e, stack: st);
      } catch (_) {/* jamais bloquant */}
      return prevZone != null ? prevZone(e, st) : false;
    };
  }

  /// [cause] (657, raccord 6c, contrat 657 §3.1) : facultatif — un code court
  /// (`booking_not_found`) ou l'exception elle-même. Nettoyé par
  /// [logCause657] : 80 caractères au plus, jamais de donnée personnelle.
  static void error(
    String code, {
    String? screen,
    Object? error,
    StackTrace? stack,
    String? route,
    int? status,
    String? message,
    Object? cause,
  }) =>
      _screenEvent('error', code, screen, error, stack, route, status, message,
          cause657: logCause657(cause));

  static void warn(
    String code, {
    String? screen,
    Object? error,
    StackTrace? stack,
    String? route,
    int? status,
    String? message,
    Object? cause,
  }) =>
      _screenEvent('warn', code, screen, error, stack, route, status, message,
          cause657: logCause657(cause));

  /// 657 — échec d'une connexion Apple / Google : la CAUSE (courte, stable,
  /// sans donnée personnelle) dans le message, dans le détail (`cause=…`) et
  /// dans le champ optionnel `cause` que le serveur 657 sait lire.
  static void signInFailed657(String provider, String cause, {int? status}) =>
      _add('error', 'SIGNIN_${provider.toUpperCase()}_FAILED', null, null, null,
          null, status, 'connexion $provider : $cause',
          detail: 'cause=$cause', cause: cause);

  static bool _apiError(Object? e) =>
      e is ApiException || e is ApiTimeoutException || e is NetworkUnreachableException;

  /// LOAD_FAILED / LOAD_RETRY : absorbe l'erreur d'API qui en est la cause
  /// (même route, même instant) → un seul événement, avec route, statut et
  /// code serveur. Les autres codes passent tels quels.
  static void _screenEvent(String level, String code, String? screen, Object? err,
      StackTrace? stack, String? route, int? status, String? message,
      {String? cause657}) {
    if (!enabled) return;
    try {
      final c = normalizeCode655(code);
      if (c == 'ZONE_ERROR' && isDiskRefusal676(err)) {
        _diskRefused676(level, code, screen, err!, stack);
        return;
      }
      if (c != 'LOAD_FAILED' && c != 'LOAD_RETRY') {
        _add(level, code, screen, err, stack, route, status, message, cause: cause657);
        return;
      }
      // 669 — déconnecté (ou compte fermé) pendant un chargement : le refus du serveur est normal.
      if (err is ApiException && (err.statusCode == null || err.statusCode == 401) && (SecureTokenStore.currentToken() ?? '').isEmpty) return;
      if (!_restored) _restore();
      final now = clock();
      final cause = _lastCause;
      final fresh = cause != null && now.difference(cause.at) <= causeWindow;
      final String? r = route != null
          ? templateRoute655(route)
          : (fresh && _apiError(err) ? cause.route : null);
      final sameCause = fresh && r != null && cause.route == r;
      // Jeton manquant : MISSING_TOKEN (une fois par session) dit déjà tout.
      if (sameCause && cause.code == 'MISSING_TOKEN' && c == 'LOAD_FAILED') {
        _lastCause = null;
        return;
      }
      int n = 0;
      String? apiCode;
      int? st = status;
      String? sc;
      // 657 (raccord 6a) — écran au DÉPART de la requête absorbée.
      String? apiScreen;
      if (r != null) {
        _queue.removeWhere((q) {
          if (q['_api'] != true || q['route'] != r) return false;
          final t = DateTime.tryParse((q['at'] as String?) ?? '');
          if (t != null && now.difference(t) > const Duration(seconds: 60)) return false;
          n += (q['_n'] as int?) ?? 1;
          apiCode ??= q['code'] as String?;
          st ??= q['status'] as int?;
          sc ??= q['_sc'] as String?;
          apiScreen ??= q['screen'] as String?;
          return true;
        });
      }
      if (sameCause) {
        apiCode ??= cause.code;
        st ??= cause.status;
        sc ??= cause.serverCode;
        apiScreen ??= cause.screen;
        _lastCause = null;
      }
      var lvl = level;
      final scr = screen;
      // Pas d'Internet / délai : niveau warn, une fois par écran et par session.
      if (apiCode == 'NO_NETWORK' || apiCode == 'TIMEOUT') {
        lvl = 'warn';
        final name = _screenOf(scr);
        if (c == 'LOAD_FAILED' && !_firstTime('$apiCode|LOAD|$name', apiCode == 'TIMEOUT' ? timeoutGap : null)) {
          _persist();
          return;
        }
      }
      final cause655 = apiCode == null
          ? null
          : '${c == 'LOAD_RETRY' ? '1er essai : ' : ''}$apiCode'
              '${n > 1 ? ' ×$n' : ''}${sc != null ? ' ($sc)' : ''}';
      // Un écran nommé (« reservations ») reste le sien ; un composant
      // (« sitter_profile_controller ») ou rien → l'écran qui a lancé l'appel.
      _add(lvl, code, scr, err, stack, r ?? route, st, message,
          causeText: cause655, cause: cause657, atScreen: apiScreen);
    } catch (_) {/* le journal ne casse jamais l'app */}
  }

  /// 676 (lot I) — le téléphone refuse d'écrire (plus de place…). Noter cette
  /// erreur réécrivait la file sur ce même disque : nouveau refus, nouvelle
  /// erreur, et ainsi de suite, une toutes les 2 s (99 en 3 minutes le 27/12).
  /// Notée UNE fois par ouverture de l'app, SANS réécrire la file : elle reste
  /// en mémoire, part au serveur, et s'écrit à l'événement suivant ou quand
  /// l'app passe derrière. Les autres erreurs ne changent pas.
  static bool _diskNoted676 = false;

  static void _diskRefused676(
      String level, String code, String? screen, Object err, StackTrace? stack) {
    if (_diskNoted676) return;
    _diskNoted676 = true;
    _add(level, code, screen, err, stack, null, null, null,
        detail: diskRefusalDetail676(err), persist: false);
  }

  static String _screenOf(String? screen) {
    final raw = screen == null ? null : screenName655(screen);
    return (raw == null ? null : frenchScreen655(raw)) ?? currentScreen655();
  }

  /// Événement prêt à envoyer (pur, hors contexte automatique). Exposé aux tests.
  static Map<String, dynamic> buildEvent(
    String level,
    String code, {
    String? screen,
    Object? error,
    StackTrace? stack,
    String? route,
    int? status,
    String? message,
    Map<String, dynamic>? context,
    DateTime? at,
    String? extraDetail,
    String? atScreen,
  }) {
    final ctx = context ?? autoContext655();
    final c = normalizeCode655(code);
    final msg = message ?? (error != null ? describeError655(error) : c);
    // 655 (lot 6) — un seul nom par écran, en français. Un composant (contrôleur,
    // service, bloc) n'est pas un écran : l'écran courant, et « dans <bloc> ».
    final raw = screen == null ? null : screenName655(scrub655(screen));
    final fr = raw == null ? null : frenchScreen655(raw);
    final component = raw != null && fr == null ? raw : null;
    final parts = <String>[
      if (extraDetail != null && extraDetail.isNotEmpty) extraDetail,
      if (component != null) 'dans $component',
      if (error != null) errorDetail655(error, stack),
    ];
    final detail = parts.isEmpty ? null : parts.join(' | ');
    return <String, dynamic>{
      'level': level,
      'code': c,
      // 657 (raccord 6a) — [atScreen] : écran déjà résolu (celui du départ
      // d'une requête), pris quand [screen] n'est pas un écran connu.
      'screen': _clip(
          fr ??
              (atScreen != null && atScreen.isNotEmpty
                  ? scrub655(atScreen)
                  : currentScreen655()),
          60),
      'message': _clip(scrub655(msg), 300),
      if (detail != null && detail.isNotEmpty)
        'detail': _clip(scrub655(detail), 800),
      if (route != null && route.isNotEmpty) 'route': templateRoute655(route),
      if (status != null) 'status': status,
      ...ctx,
      'at': (at ?? clock()).toUtc().toIso8601String(),
    };
  }

  static void _add(String level, String code, String? screen, Object? err,
      StackTrace? stack, String? route, int? status, String? message,
      {bool api = false,
      String? serverCode,
      String? detail,
      String? causeText,
      String? cause,
      String? atScreen,
      bool persist = true}) {
    if (!enabled) return;
    try {
      if (route != null && kAppLogSkipRoutes655.any(route.contains)) return;
      final e = buildEvent(level, code,
          screen: screen,
          error: err,
          stack: stack,
          route: route,
          status: status,
          message: message,
          extraDetail: causeText ?? detail,
          atScreen: atScreen);
      if (api) {
        e['_api'] = true;
        if (serverCode != null) e['_sc'] = serverCode;
      }
      if (cause != null && cause.isNotEmpty) e['cause'] = cause;
      if (!_restored) _restore();
      // Anti-rafale (contrat, point 3) : même code + écran + route + statut
      // encore en file → un seul événement, avec un compteur (« ×7 »).
      final key = eventKey655(e);
      final same = _queue.indexWhere((q) => eventKey655(q) == key);
      if (same >= 0) {
        final q = _queue[same];
        q['_n'] = ((q['_n'] as int?) ?? 1) + 1;
        q['at'] = e['at'];
        // 657 — la cause de la DERNIÈRE occurrence (comme le serveur).
        if (e['cause'] != null) q['cause'] = e['cause'];
        persist ? _persist() : _dirty = true;
        _schedule();
        return;
      }
      _queue.add(e);
      while (_queue.length > maxQueue) {
        _queue.removeAt(0);
      }
      persist ? _persist() : _dirty = true;
      if (kDebugMode) debugPrint('[APPLOG655] ${e['code']} ${e['screen']} ${e['route'] ?? ''} ${e['status'] ?? ''}');
      _schedule();
    } catch (_) {/* le journal ne casse jamais l'app */}
  }

  static void _schedule() {
    if (!_timers || _timer != null) return;
    Duration wait = firstDelay;
    final last = _lastSend;
    if (last != null) {
      final left = minGap - clock().difference(last);
      if (left > wait) wait = left;
    }
    _timer = Timer(wait, () {
      _timer = null;
      unawaited(flush());
    });
  }

  /// Retour au premier plan : envoi immédiat si 30 s se sont écoulées.
  static void onResume() {
    if (!enabled || _queue.isEmpty) return;
    unawaited(flush());
  }

  /// Envoie au plus [maxBatch] événements. Ne lève jamais. Renvoie le nombre
  /// d'événements acceptés (0 si rien n'est parti).
  static Future<int> flush({bool force = false}) async {
    if (!enabled || _sending || _queue.isEmpty) return 0;
    final now = clock();
    if (!force && _lastSend != null && now.difference(_lastSend!) < minGap) {
      _schedule();
      return 0;
    }
    // Les erreurs d'API attendent [apiHold] : l'écran peut encore les absorber.
    final batch = _queue
        .where((e) {
          if (force || e['_api'] != true) return true;
          final t = DateTime.tryParse((e['at'] as String?) ?? '');
          return t == null || now.difference(t) >= apiHold;
        })
        .take(maxBatch)
        .toList();
    if (batch.isEmpty) {
      _schedule();
      return 0;
    }
    _sending = true;
    _lastSend = now;
    var sent = 0;
    try {
      sendAttempts++;
      await (sender ?? _send)(wireEvents655(batch, current: _currentVersion()));
      _queue.removeWhere((e) => batch.any((b) => identical(b, e)));
      _persist();
      sent = batch.length;
    } catch (_) {
      // Silence voulu : un échec d'envoi n'est JAMAIS journalisé (pas de
      // boucle). La file reste, nouvel essai dans 30 s au plus tôt.
    } finally {
      _sending = false;
    }
    if (_queue.isNotEmpty) _schedule();
    return sent;
  }

  /// Version lue AU MOMENT DE L'ENVOI (au démarrage, l'app ne connaît
  /// encore que la version de secours).
  static ({String version, int? build})? _currentVersion() =>
      contextOverride != null ? null : splitVersion655(ApiClient.appVersion);

  /// 667 (15/12) — nos propres essais au simulateur d'iPhone arrivaient dans le journal des vraies personnes
  /// (« 5 téléphones » = 5 installations de test). Le simulateur se reconnaît à son environnement ; un banc d'essai
  /// local (`HPS_API_ROOT`) garde son journal. Pure, testée.
  static bool isSimulator667({required bool ios, required Map<String, String> env}) =>
      ios && (env.containsKey('SIMULATOR_UDID') || env.containsKey('SIMULATOR_DEVICE_NAME'));

  static final bool _mute667 = !ApiConfig.isRig667 &&
      isSimulator667(ios: Platform.isIOS, env: Platform.environment);

  static Future<void> _send(List<Map<String, dynamic>> events) async {
    if (_mute667) return; // simulateur branché sur le vrai serveur : rien ne part
    if (!Get.isRegistered<ApiClient>()) {
      throw StateError('no client');
    }
    final token = SecureTokenStore.currentToken();
    await Get.find<ApiClient>().post(
      '/app-log',
      body: <String, dynamic>{'device': device(), 'events': events},
      headers: <String, String>{
        if (token != null && token.isNotEmpty) 'Authorization': 'Bearer $token',
      },
    );
  }

  static void _restore() {
    _restored = true;
    try {
      final raw = GetStorage().read<String>(storageKey);
      if (raw == null || raw.isEmpty) return;
      final list = jsonDecode(raw);
      if (list is! List) return;
      final old = list
          .whereType<Map>()
          .map((m) => Map<String, dynamic>.from(m))
          .toList();
      _queue.insertAll(0, old);
      while (_queue.length > maxQueue) {
        _queue.removeAt(0);
      }
    } catch (_) {/* file illisible : on repart de zéro */}
  }

  /// Lot 8 (ZOE P2 n°7) — écritures disque regroupées : au plus une toutes
  /// les [persistEvery] (la dernière file est toujours écrite à l'échéance).
  static Duration persistEvery = const Duration(seconds: 2);
  static Timer? _persistTimer;
  static DateTime? _lastPersist;
  @visibleForTesting
  static int persistWrites = 0;

  static bool _dirty = false;

  static void _persist() {
    final now = clock();
    final last = _lastPersist;
    if (last == null || now.difference(last) >= persistEvery) {
      _persistNow();
      return;
    }
    _dirty = true;
    // Sous `flutter test`, pas de minuterie (comme l'envoi) : la file est
    // écrite au prochain événement après l'échéance ou par [persistPending].
    if (_persistTimer != null || !_timers) return;
    final wait = persistEvery - now.difference(last);
    _persistTimer = Timer(wait, () {
      _persistTimer = null;
      if (_dirty) _persistNow();
    });
  }

  /// Écrit tout de suite la file si une écriture attend (app en arrière-plan).
  static void persistPending() {
    _persistTimer?.cancel();
    _persistTimer = null;
    if (_dirty) _persistNow();
  }

  static void _persistNow() {
    _dirty = false;
    _lastPersist = clock();
    persistWrites++;
    try {
      GetStorage().write(storageKey, jsonEncode(_queue));
    } catch (_) {/* disque indisponible : la file reste en mémoire */}
  }

  /// Taille maximale de la table « une seule fois » (clés distinctes).
  static const int maxOnce = 200;

  @visibleForTesting
  static void debugReset() {
    _queue.clear();
    _lastSend = null;
    _sending = false;
    _restored = true;
    _timer?.cancel();
    _timer = null;
    sender = null;
    contextOverride = null;
    clock = DateTime.now;
    timersOverride = null;
    sendAttempts = 0;
    _device = null;
    _once.clear();
    _persistTimer?.cancel();
    _persistTimer = null;
    _lastPersist = null;
    _dirty = false;
    _diskNoted676 = false;
    persistWrites = 0;
    _lastCause = null;
    _overlay = null;
    _overlayRoute = null;
    enabled = _sw != 'off';
  }
}

class _Resume655 with WidgetsBindingObserver {
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) AppLog655.onResume();
    // Lot 8 — écritures regroupées : rien de perdu quand l'app passe derrière.
    if (state == AppLifecycleState.paused || state == AppLifecycleState.detached) {
      AppLog655.persistPending();
    }
  }
}

// ───────────── fonctions pures (testées) ─────────────

/// 676 — le téléphone a refusé une écriture du stockage de l'app : fichier de
/// GetStorage (`.gs`) ou sa copie de secours (`.bak`), ou disque plein / en
/// lecture seule quel que soit le fichier. Pure.
bool isDiskRefusal676(Object? e) {
  if (e is! FileSystemException) return false;
  final p = e.path ?? '';
  if (p.endsWith('.gs') || p.endsWith('.bak')) return true;
  // ENOSPC, EROFS, EDQUOT (iPhone), EDQUOT (Android).
  return const <int>{28, 30, 69, 122}.contains(e.osError?.errorCode);
}

/// « errno 28, GetStorage.gs » : le numéro donné par le téléphone et le nom du
/// fichier de GetStorage ; jamais le chemin, jamais le nom d'un autre fichier. Pure.
String diskRefusalDetail676(Object e) {
  if (e is! FileSystemException) return '';
  final name = (e.path ?? '').split('/').last;
  return 'errno ${e.osError?.errorCode ?? '?'}'
      '${name.endsWith('.gs') || name.endsWith('.bak') ? ', $name' : ''}';
}

/// Clé de regroupement : code + écran + route + statut.
/// 657 (contrat §3.2) — `ERROR_SHOWN` : + le message (ses clés de texte), sinon
/// deux bandeaux différents d'un même écran fusionnaient en un seul « ×2 » et
/// le serveur ne pouvait plus faire une ligne par message.
String eventKey655(Map<String, dynamic> e) =>
    '${e['code']}|${e['screen']}|${e['route'] ?? ''}|${e['status'] ?? ''}'
    '${e['code'] == 'ERROR_SHOWN' ? '|${e['message'] ?? ''}' : ''}';

/// 657 (raccord 6c, contrat 657 §3.1) — cause jointe à un événement : courte
/// (80 caractères au plus), jamais de donnée personnelle. Pure.
///   · texte : gardé seulement s'il a la forme d'un code (`booking_not_found`,
///     `apple_auth_canceled`, `firebase_network-request-failed`) — un texte
///     libre (espaces, e-mail, numéro…) devient « texte », jamais son contenu ;
///   · exception : son TYPE (`api_500_BOOM`, `api_timeout`, `api_no_network`,
///     `timeout`, `FormatException`), jamais son message ;
///   · null / vide → null (aucun champ `cause`).
String? logCause657(Object? c) {
  if (c == null) return null;
  String s;
  if (c is String) {
    final t = scrub655(c.trim());
    if (t.isEmpty) return null;
    s = RegExp(r'^[A-Za-z0-9_][A-Za-z0-9_.:-]*$').hasMatch(t) ? t : 'texte';
  } else if (c is ApiException) {
    final code = serverCode655(c.details);
    final st = c.statusCode;
    s = st != null
        ? 'api_$st${code != null ? '_$code' : ''}'
        : (c.message.toLowerCase().contains('token') ? 'api_no_token' : 'api_error');
  } else if (c is ApiTimeoutException) {
    s = 'api_timeout';
  } else if (c is NetworkUnreachableException) {
    s = 'api_no_network';
  } else if (c is TimeoutException) {
    s = 'timeout';
  } else {
    s = c.runtimeType.toString().replaceAll(RegExp(r'[^A-Za-z0-9_.]'), '');
    if (s.isEmpty) return null;
  }
  return s.length > 80 ? s.substring(0, 80) : s;
}

/// Ce qui part réellement : le compteur interne devient « ×N » à la fin du
/// détail (800 caractères au plus), aucun champ interne ne sort. Pure.
List<Map<String, dynamic>> wireEvents655(List<Map<String, dynamic>> batch,
        {({String version, int? build})? current}) =>
    batch.map((e) {
      final out = Map<String, dynamic>.from(e)
        ..removeWhere((k, _) => k.startsWith('_'));
      if (current != null && current.build != null) {
        out['build'] = current.build;
        out['version'] = current.version;
      }
      final n = (e['_n'] as int?) ?? 1;
      if (n > 1) {
        final tag = ' ×$n';
        final d = (out['detail'] as String?) ?? '';
        out['detail'] = d.length + tag.length > 800
            ? '${d.substring(0, 800 - tag.length)}$tag'
            : '$d$tag';
      }
      return out;
    }).toList();

bool isValidDevice655(String v) => RegExp(r'^[A-Za-z0-9_-]{8,64}$').hasMatch(v);

String newDevice655() {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  final r = Random.secure();
  return List<String>.generate(24, (_) => abc[r.nextInt(abc.length)]).join();
}

String _clip(String s, int n) => s.length <= n ? s : '${s.substring(0, n - 1)}…';

/// Code court et stable : lettres, chiffres, `_ . -`, 40 au plus, majuscules.
String normalizeCode655(String code) {
  final c = code.toUpperCase().replaceAll(RegExp(r'[^A-Z0-9_.-]'), '_');
  if (c.isEmpty) return 'UNKNOWN';
  return c.length > 40 ? c.substring(0, 40) : c;
}

final RegExp _hex24 = RegExp(r'^[a-fA-F0-9]{24}$');
final RegExp _uuid = RegExp(
    r'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$');

/// `/api/v1/applications/6b14…?x=1` → `/applications/:id`. Pure.
String templateRoute655(String raw) {
  var path = raw.trim();
  try {
    final u = Uri.parse(path);
    path = u.path;
  } catch (_) {
    final q = path.indexOf('?');
    if (q >= 0) path = path.substring(0, q);
  }
  final hash = path.indexOf('#');
  if (hash >= 0) path = path.substring(0, hash);
  path = path.replaceFirst(RegExp(r'^/api/v\d+'), '');
  final segs = path.split('/').map((s) {
    if (s.isEmpty) return s;
    if (_hex24.hasMatch(s) || _uuid.hasMatch(s)) return ':id';
    if (s.contains('@') || s.contains('%40')) return ':email';
    if (RegExp(r'^\d+$').hasMatch(s)) return ':n';
    if (s.startsWith('eyJ')) return ':jeton';
    // Identifiant opaque (Stripe pi_…, jeton de partage…) : long et chiffré.
    if (s.length >= 16 && RegExp(r'\d').hasMatch(s)) return ':id';
    return s;
  }).join('/');
  final out = segs.isEmpty ? '/' : segs;
  return out.length > 120 ? out.substring(0, 120) : out;
}

/// Retire de [s] tout ce qui ressemble à une donnée personnelle. Pure.
String scrub655(String s) {
  var t = s;
  t = t.replaceAll(RegExp(r'Bearer\s+[A-Za-z0-9._~+/=-]+'), 'Bearer [jeton]');
  t = t.replaceAll(
      RegExp(r'eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+'), '[jeton]');
  t = t.replaceAll(
      RegExp(r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'), '[e-mail]');
  t = t.replaceAll(RegExp(r'https?://[^\s"<>]+'), '[url]');
  t = t.replaceAll(RegExp(r'\b[a-fA-F0-9]{24}\b'), ':id');
  t = t.replaceAll(
      RegExp(r'(?<![\w.])\+?\d[\d .-]{7,}\d(?![\w.])'), '[tél]');
  return t;
}

/// Message court d'une exception (sans corps de réponse). Pure.
String describeError655(Object e) {
  if (e is ApiException) {
    // Jamais le message du serveur (il vient du corps de la réponse) : le
    // statut et le code court suffisent ; « jeton » pour le jeton manquant.
    final code = serverCode655(e.details);
    final tok = e.statusCode == null && e.message.toLowerCase().contains('token');
    return 'ApiException(${e.statusCode ?? '-'})'
        '${code != null ? ' $code' : ''}${tok ? ' jeton manquant' : ''}';
  }
  if (e is ApiTimeoutException) return 'ApiTimeoutException';
  if (e is NetworkUnreachableException) {
    return 'NetworkUnreachableException(${e.message})';
  }
  // Lot 8 (contrôle ZOE P2 n°7) — hors API : le TYPE seul, jamais '$e'
  // (une FormatException ou un TypeError peut recopier un morceau du corps
  // de la réponse : nom, texte libre). La 1re ligne de pile est dans
  // `errorDetail655`.
  return e.runtimeType.toString();
}

/// « Type | 1re ligne de pile de l'app » — hors client HTTP et journal (655
/// lot 6 : « ApiClient._decodeResponse » ne dit pas QUI appelait). Pure.
String errorDetail655(Object e, StackTrace? st) {
  final lines = (st?.toString() ?? '').split('\n').map((l) => l.trim());
  final line = lines.firstWhere(
      (l) => l.contains('package:hopetsit/') &&
          !l.contains('api_client.dart') &&
          !l.contains('app_log655.dart'),
      orElse: () => lines.firstWhere((l) => l.contains('package:hopetsit/'),
          // 19/12 (BOB) — aucune ligne de l'app dans la pile (« Element.widget » du journal du 19/12 : endroit
          // introuvable) : les 6 premières lignes au lieu d'une, sans le chemin complet des paquets.
          orElse: () => lines
              .where((l) => l.isNotEmpty)
              .take(6)
              .map((l) => l.replaceAll(RegExp(r'package:flutter/src/'), '').replaceAll(RegExp(r'\s+'), ' '))
              .join(' < ')));
  final type = e.runtimeType.toString();
  return line.isEmpty ? type : '$type | $line';
}

/// Code serveur court (`details.code`) s'il est sûr, sinon null. Jamais le corps.
String? serverCode655(Object? details) {
  if (details is Map) {
    final c = details['code'] ?? details['errorCode'];
    if (c is String && RegExp(r'^[A-Za-z0-9_.-]{1,40}$').hasMatch(c)) return c;
  }
  return null;
}

/// Écran courant, en français (« candidats », « accueil_gardien »…). La
/// feuille ouverte d'abord, puis l'onglet du menu, puis la route. Jamais bloquant.
String currentScreen655() {
  try {
    final route = Get.currentRoute;
    final sheet = AppLog655.overlayFor(route);
    if (sheet != null) return sheet;
    String? role;
    try {
      role = normalizeRole655(GetStorage().read<String>(StorageKeys.userRole));
    } catch (_) {}
    final raw = screenName655(route);
    return frenchScreen655(raw, tab: currentMainTab.value, role: role) ??
        raw.replaceFirst(RegExp(r'_screen$'), '');
  } catch (_) {
    return 'app';
  }
}

/// Noms d'écran lisibles par Daniel. Clé = nom de classe / fichier en
/// minuscules (`post_candidates_sheet`) ou nom déjà français.
const Map<String, String> kScreenFr655 = <String, String>{
  'my_applications651_screen': 'mes_candidatures',
  'mes_candidatures': 'mes_candidatures',
  'post_candidates_sheet': 'candidats',
  'candidats': 'candidats',
  'paw_map_screen': 'pawmap',
  'pawmap': 'pawmap',
  'pawmap_pins': 'pawmap',
  'pawmap_osm_tiles': 'pawmap',
  'pawmap_plush607': 'pawmap',
  'pawmap_catch613': 'pawmap',
  'pets_map_controller': 'pawmap',
  'people_live_screen': 'pawmap',
  'airwallex_payment_screen': 'paiement',
  'paiement': 'paiement',
  'owner_fee655': 'paiement',
  'promo_code_sheet': 'paiement',
  'owner_bookings_screen': 'reservations',
  'sitter_bookings_screen': 'reservations',
  'walker_bookings_screen': 'reservations',
  'reservations': 'reservations',
  'owner_booking_detail_screen': 'reservation_detail',
  'sitter_booking_detail_screen': 'reservation_detail',
  'booking_agreement_screen': 'reservation_detail',
  'chat_screen': 'chat',
  'sitter_chat_screen': 'chat',
  'chat': 'chat',
  'notifications_screen': 'notifications',
  'notifications': 'notifications',
  'notifications_controller': 'notifications',
  'profile_screen': 'profil',
  'sitter_profile_screen': 'profil',
  'walker_profile_screen': 'profil',
  'profil': 'profil',
  'tes_profils': 'accueil_proprietaire',
  'home_screen': 'accueil_proprietaire',
  'accueil_proprietaire': 'accueil_proprietaire',
  'accueil_gardien': 'accueil_gardien',
  'accueil_promeneur': 'accueil_promeneur',
  'mes_demandes': 'mes_demandes',
  'mes_animaux': 'mes_animaux',
  'coin_shop_screen': 'boutique',
  'wallet_screen': 'portefeuille',
  'pawspot_leaderboard_screen': 'classement',
  'reviews_screen': 'avis',
  'iban_setup_screen': 'iban',
  'sitter_iban_screen': 'iban',
  'pet_profile_screen': 'fiche_animal',
  'pet_gallery_screen': 'photos_animal',
  'guest_discovery_screen': 'decouverte',
  'notification_test_screen': 'test_notifications',
  'service_provider_detail_screen': 'profil_prestataire',
  'walker_detail_screen': 'profil_prestataire',
  'video_presentation': 'video_presentation',
  'login_screen': 'connexion',
  'demarrage': 'demarrage',
};

const Map<String, String> _wrapperRole655 = <String, String>{
  'bottom_nav_wrapper': 'owner',
  'sitter_nav_wrapper': 'sitter',
  'walker_nav_wrapper': 'walker',
};

/// Nom français d'un écran, ou null pour un composant (contrôleur, service,
/// bloc). Les menus à onglets donnent l'onglet ouvert. Pure.
String? frenchScreen655(String raw, {int? tab, String? role}) {
  final wrap = _wrapperRole655[raw];
  if (wrap != null) {
    final who = role ?? wrap;
    switch (tab ?? 0) {
      case 1:
        return 'chat';
      case 2:
        return 'pawmap';
      case 3:
        return 'reservations';
      case 4:
        return 'profil';
      default:
        return who == 'sitter'
            ? 'accueil_gardien'
            : who == 'walker'
                ? 'accueil_promeneur'
                : 'accueil_proprietaire';
    }
  }
  if (raw == 'app') return 'demarrage';
  return kScreenFr655[raw];
}

/// 1re ligne de pile de l'app HORS client HTTP et journal (l'appelant). Pure.
String callerLine655(StackTrace st) {
  for (final l in st.toString().split('\n')) {
    final t = l.trim();
    if (!t.contains('package:hopetsit/')) continue;
    if (t.contains('app_log655.dart') || t.contains('api_client.dart')) continue;
    return t.length > 300 ? t.substring(0, 300) : t;
  }
  return '';
}

/// `/MyApplications651Screen` → `my_applications651_screen`. Pure.
String screenName655(String route) {
  var r = route.split('?').first.split('/').map((seg) {
    if (_hex24.hasMatch(seg) || _uuid.hasMatch(seg)) return 'id';
    if (seg.contains('@') || RegExp(r'^\d+$').hasMatch(seg)) return 'n';
    return seg;
  }).join('/');
  r = r.replaceAllMapped(RegExp(r'([a-z0-9])([A-Z])'), (m) => '${m[1]}_${m[2]}');
  r = r.toLowerCase().replaceAll(RegExp(r'[^a-z0-9_]+'), '_');
  r = r.replaceAll(RegExp(r'_+'), '_').replaceAll(RegExp(r'^_|_$'), '');
  return r.isEmpty ? 'app' : r;
}

/// owner | sitter | walker | null, d'après le rôle enregistré. Pure.
String? normalizeRole655(String? r) {
  final s = (r ?? '').toLowerCase();
  if (s.contains('owner')) return 'owner';
  if (s.contains('sitter')) return 'sitter';
  if (s.contains('walker')) return 'walker';
  return null;
}

/// `23.1.613+650` → (version 23.1.613, build 650). Pure.
({String version, int? build}) splitVersion655(String v) {
  final i = v.indexOf('+');
  if (i < 0) return (version: v, build: null);
  return (version: v.substring(0, i), build: int.tryParse(v.substring(i + 1)));
}

/// Champs automatiques : build, version, platform, os, locale, role.
Map<String, dynamic> autoContext655() {
  final o = AppLog655.contextOverride;
  if (o != null) return o();
  final v = splitVersion655(ApiClient.appVersion);
  String? role;
  try {
    role = normalizeRole655(GetStorage().read<String>(StorageKeys.userRole));
  } catch (_) {}
  String os = '';
  try {
    os = Platform.operatingSystemVersion;
  } catch (_) {}
  final p = ApiClient.appPlatform;
  return <String, dynamic>{
    'build': v.build,
    'version': v.version,
    'platform': p,
    'os': _clip(os, 60),
    'locale': Get.locale?.languageCode ?? '',
    'role': role,
  };
}

/// Texte journalisé d'une bannière d'erreur : clés de traduction seulement,
/// « texte » pour un texte libre (jamais son contenu).
///
/// 661 (BOB, 10/12) — les écrans passent souvent un texte DÉJÀ traduit
/// (`'common_error'.tr`) : on retrouve alors sa clé dans la langue courante
/// (index inverse texte → clé). Un texte qui n'est la traduction d'aucune clé
/// (message libre du serveur, texte complété par un prénom…) reste « texte ».
/// [dict] (clé → texte) remplace la langue courante, pour les tests.
String snackLogText655(String title, String message,
    {Map<String, String>? dict}) {
  final Map<String, String> rev = dict != null
      ? reverseTranslations661(dict)
      : _currentReverse661();
  String k(String v) {
    final t = v.trim();
    if (RegExp(r'^[a-z][a-z0-9_.]{1,80}$').hasMatch(t)) return t;
    final key = rev[t];
    return key ?? 'texte';
  }
  return '${k(title)} / ${k(message)}';
}

/// Index inverse texte traduit → clé (la première clé rencontrée gagne ;
/// textes vides et textes à variable `{x}` / `@x` écartés). Pure.
Map<String, String> reverseTranslations661(Map<String, String> dict) {
  final out = <String, String>{};
  dict.forEach((String key, String text) {
    final t = text.trim();
    if (t.isEmpty || t.contains('{') || t.contains('@')) return;
    if (!RegExp(r'^[a-z][a-z0-9_.]{1,80}$').hasMatch(key)) return;
    out.putIfAbsent(t, () => key);
  });
  return out;
}

String? _rev661Locale;
Map<String, String> _rev661 = const <String, String>{};

/// Index inverse de la langue courante, calculé une fois par langue.
Map<String, String> _currentReverse661() {
  try {
    final loc = Get.locale;
    if (loc == null) return const <String, String>{};
    final String tag = loc.toString();
    if (_rev661Locale == tag) return _rev661;
    final all = Get.translations;
    final Map<String, String>? dict = all[tag] ??
        all[loc.languageCode] ??
        () {
          for (final e in all.entries) {
            if (e.key.split('_').first == loc.languageCode) return e.value;
          }
          return null;
        }();
    if (dict == null || dict.isEmpty) return const <String, String>{};
    _rev661 = reverseTranslations661(dict);
    _rev661Locale = tag;
    return _rev661;
  } catch (_) {
    return const <String, String>{};
  }
}
