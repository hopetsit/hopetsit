// 665 (14/12, vrai téléphone de Daniel : « Échec de la demande [OR_BIBED_11] »)
// — Google Pay depuis l'app ANDROID.
//
// Google refuse Google Pay dans la fenêtre web d'une app tant qu'il n'a pas
// approuvé cette app. Dans Chrome, la même page marche. L'app ouvre donc la
// page de paiement dans un onglet Chrome posé PAR-DESSUS l'app (même tâche),
// suit l'état de ce paiement auprès de notre serveur et revient toute seule
// dès que c'est payé. C'est la MÊME intention de paiement que la page carte :
// payer deux fois est impossible.
//
// iPhone : rien de tout cela, Apple Pay s'affiche dans la page de paiement.
import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:url_launcher/url_launcher.dart';

enum GpayState665 {
  /// Bouton affiché (ou caché si [GooglePayTab665.available] est faux).
  idle,

  /// L'onglet Chrome est ouvert.
  waiting,

  /// La personne est revenue : on vérifie le paiement.
  checking,

  /// Payé : l'écran de paiement se ferme sur un succès.
  paid,
}

class GooglePayTab665 extends ChangeNotifier {
  GooglePayTab665({
    required this.intentId,
    required this.checkoutUrl,
    Future<bool> Function()? canUse,
    Future<String> Function(String intentId)? readState,
    Future<bool> Function(Uri url)? open,
    Future<void> Function()? bringToFront,
    this.pollEvery = const Duration(seconds: 3),
    this.settle = const <Duration>[Duration.zero, Duration(seconds: 2), Duration(seconds: 3)],
  })  : _canUse = canUse ?? _defaultCanUse,
        _readState = readState ?? _defaultReadState,
        _open = open ?? _defaultOpen,
        _bringToFront = bringToFront ?? _defaultBringToFront;

  final String intentId;
  final Uri checkoutUrl;
  final Duration pollEvery;

  /// Lectures faites au retour dans l'app avant de dire « pas encore payé ».
  final List<Duration> settle;

  final Future<bool> Function() _canUse;
  final Future<String> Function(String intentId) _readState;
  final Future<bool> Function(Uri url) _open;
  final Future<void> Function() _bringToFront;

  bool available = false;
  bool notDone = false;
  GpayState665 state = GpayState665.idle;

  Timer? _timer;
  bool _reading = false;
  bool _left = false;
  bool _disposed = false;
  int _round = 0;

  /// Le bouton n'apparaît que si le serveur dit oui ET si le téléphone a un
  /// navigateur à onglets. Au moindre doute : pas de bouton, la carte reste.
  Future<void> prepare() async {
    if (intentId.isEmpty) return;
    try {
      available = await _canUse();
    } catch (e) {
      AppLogger.logError('[gpay665] options indisponibles : $e');
      available = false;
    }
    _notify();
  }

  Future<void> start() async {
    if (!available || state == GpayState665.waiting || state == GpayState665.paid) return;
    notDone = false;
    _left = false;
    _round++;
    state = GpayState665.waiting;
    _notify();
    bool opened = false;
    try {
      final q = Map<String, String>.from(checkoutUrl.queryParameters)..['tab'] = '1';
      opened = await _open(checkoutUrl.replace(queryParameters: q));
    } catch (e) {
      AppLogger.logError('[gpay665] onglet non ouvert : $e');
    }
    if (_disposed) return;
    if (!opened) {
      available = false; // ce téléphone ne sait pas : la carte, sans bouton mort
      state = GpayState665.idle;
      _notify();
      return;
    }
    _timer?.cancel();
    _timer = Timer.periodic(pollEvery, (_) => unawaited(_poll()));
  }

  /// À appeler quand l'app passe en arrière-plan (onglet au-dessus).
  void appHidden() {
    if (state == GpayState665.waiting) _left = true;
  }

  /// À appeler quand l'app revient devant : la personne a fini, ou fermé l'onglet.
  Future<void> appVisible() async {
    if (state != GpayState665.waiting || !_left) return;
    _left = false;
    state = GpayState665.checking;
    _notify();
    final int round = _round;
    for (final d in settle) {
      if (d > Duration.zero) await Future<void>.delayed(d);
      if (_disposed || state == GpayState665.paid || round != _round) return;
      final s = await _safeRead();
      if (_disposed || state == GpayState665.paid || round != _round) return;
      if (s == 'paid') return _paid();
      if (s == 'cancelled') break;
    }
    // Encore en traitement chez la banque : on continue de suivre sans bloquer.
    if (await _safeRead() == 'pending') return;
    if (_disposed || state == GpayState665.paid || round != _round) return;
    _timer?.cancel();
    state = GpayState665.idle;
    notDone = true;
    _notify();
  }

  /// « Payer par carte » pendant l'attente.
  void useCard() {
    _round++;
    _timer?.cancel();
    state = GpayState665.idle;
    notDone = false;
    _notify();
  }

  Future<void> _poll() async {
    if (_reading || _disposed || (state != GpayState665.waiting && state != GpayState665.checking)) return;
    final s = await _safeRead();
    if (_disposed) return;
    if (s == 'paid' && (state == GpayState665.waiting || state == GpayState665.checking)) _paid();
  }

  Future<String> _safeRead() async {
    _reading = true;
    try {
      return await _readState(intentId);
    } catch (_) {
      return 'unknown';
    } finally {
      _reading = false;
    }
  }

  void _paid() {
    _timer?.cancel();
    state = GpayState665.paid;
    unawaited(_bringToFront().catchError((Object e) {
      AppLogger.logError('[gpay665] retour devant impossible : $e');
    }));
    _notify();
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    _timer?.cancel();
    super.dispose();
  }

  // ── Branchements réels ────────────────────────────────────────────────
  static ApiClient get _api => Get.isRegistered<ApiClient>() ? Get.find<ApiClient>() : ApiClient();

  static Future<bool> _defaultCanUse() async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) return false;
    if (!await supportsLaunchMode(LaunchMode.inAppBrowserView)) return false;
    return (await _options())['googlePayTab'] == true;
  }

  static Future<Map<String, dynamic>> _options() async {
    final r = await _api.get('/airwallex/pay-options').timeout(const Duration(seconds: 5));
    return r is Map ? Map<String, dynamic>.from(r) : const <String, dynamic>{};
  }

  /// iPhone : Apple Pay s'affiche dans la page de paiement de l'app ; le
  /// serveur peut l'éteindre. Au moindre doute : la page de paiement complète.
  static Future<bool> applePayOn() async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.iOS) return false;
    try {
      return (await _options())['applePay'] == true;
    } catch (e) {
      AppLogger.logError('[apple665] options indisponibles : $e');
      return false;
    }
  }

  /// 667 — tests : force le moyen du téléphone ('google', 'apple', '').
  static String? walletForTests667;

  /// 667 (récapitulatif, maquettes 08 et 09) — le moyen du téléphone à proposer
  /// SUR le récapitulatif : 'google' (Android), 'apple' (iPhone) ou '' (aucun :
  /// seul le bouton carte s'affiche). Mêmes conditions que l'écran « Comment
  /// veux-tu payer ? » ([prepare], [applePayOn]) ; au moindre doute : ''.
  static Future<String> phoneWallet667() async {
    final String? forced = walletForTests667;
    if (forced != null) return forced;
    try {
      if (await _defaultCanUse()) return 'google';
    } catch (e) {
      AppLogger.logError('[gpay667] options indisponibles : $e');
    }
    try {
      if (await applePayOn()) return 'apple';
    } catch (_) {/* au moindre doute : la carte seule */}
    return '';
  }

  static Future<String> _defaultReadState(String id) async {
    final r = await _api
        .get('/airwallex/intent-status', queryParameters: {'intent': id}, requiresAuth: true)
        .timeout(const Duration(seconds: 8));
    return r is Map ? (r['state'] ?? 'unknown').toString() : 'unknown';
  }

  static Future<bool> _defaultOpen(Uri url) =>
      launchUrl(url, mode: LaunchMode.inAppBrowserView, browserConfiguration: const BrowserConfiguration(showTitle: true));

  /// L'onglet Chrome est dans la tâche de l'app : MainActivity se remet devant
  /// et Android referme l'onglet.
  static const MethodChannel _channel = MethodChannel('hopetsit/front665');
  static Future<void> _defaultBringToFront() => _channel.invokeMethod<void>('front');
}
