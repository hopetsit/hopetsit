import 'dart:async';
import 'dart:io' show Platform;

import 'package:app_tracking_transparency/app_tracking_transparency.dart';
import 'package:facebook_app_events/facebook_app_events.dart';
import 'package:flutter/foundation.dart' show debugPrint;
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/services/meta_events_service.dart';

/// 636 (08/11/2026, feu vert de Daniel) — point d'entrée UNIQUE des événements
/// Meta (SDK Facebook App Events) qui servent à optimiser la pub sur les
/// propriétaires qui installent, publient une demande et paient :
///
///   1. `fb_mobile_activate_app`      — [logActivateApp], au lancement ;
///   2. `fb_mobile_complete_registration` — [logRegistrationCompleted], quand
///      l'inscription est TERMINÉE (code e-mail vérifié, ou compte Google /
///      Apple créé) ;
///   3. `demande_publiee` (événement personnalisé) — [logDemandePubliee],
///      quand une demande propriétaire est publiée ;
///   4. `fb_mobile_purchase`          — [logBookingPaid], quand une réservation
///      est payée côté propriétaire (montant + devise → ROAS Meta).
///
/// Règles :
/// - iOS : RIEN ne part sans « Autoriser » à la fenêtre ATT (Apple 5.1.2) ;
///   la fenêtre elle-même reste gérée par [MetaEventsService] (606). Android :
///   pas d'ATT, les événements partent.
/// - jamais bloquant : chaque appel est en try/catch et les appelants
///   l'utilisent en `unawaited(...)`. Pas de `.timeout` : il poserait un Timer
///   qui reste en attente dans les tests de widgets (canal natif jamais répondu).
/// - aucune donnée personnelle dans les paramètres (ids techniques, ville,
///   type de service, montant, devise seulement).
class MetaEvents636 {
  MetaEvents636._();
  static final MetaEvents636 instance = MetaEvents636._();

  static const String eventDemandePubliee = 'demande_publiee';
  static const String eventActivateApp = 'fb_mobile_activate_app';
  final FacebookAppEvents _fb = FacebookAppEvents();

  /// Coupe-circuit pour les tests d'intégration / pilotes internes : aucun
  /// appel natif. Jamais vrai dans une app de store.
  static bool disabledForTests = false;

  Future<bool> _allowed() async {
    if (disabledForTests) return false;
    try {
      if (!Platform.isIOS) return true;
      final status =
          await AppTrackingTransparency.trackingAuthorizationStatus;
      return adTrackingAllowed(isIOS: true, status: status);
    } catch (e) {
      debugPrint('MetaEvents636._allowed error: $e');
      return false;
    }
  }

  /// 650 (PAM) — événements nés AVANT la réponse à la fenêtre « suivi »
  /// d'Apple (elle n'est plus posée sur le tout premier écran). Rien ne part
  /// vers Meta tant que la personne n'a pas répondu ; si elle AUTORISE, ils
  /// partent à ce moment-là ([flushPending650]) ; si elle refuse, ils sont
  /// jetés ([dropPending650]). 12 au plus.
  ///
  /// 650d (ZOE) — ils n'étaient qu'en MÉMOIRE : l'app tuée avant la réponse,
  /// la publication était perdue pour Meta. Ceux qui se décrivent en données
  /// simples ([replay] : inscription, demande publiée, paiement) sont aussi
  /// gardés sur le disque du téléphone ([storageKey650]) et rejoués au
  /// lancement suivant si la personne autorise ([resumeFromDisk650]) ; jetés
  /// si elle refuse, et au bout de 7 jours. Aucune donnée personnelle : ids
  /// techniques, type de service, pays, montant, devise, méthode.
  final List<({String what, Future<void> Function() body, Map<String, dynamic>? replay})>
      _pending650 =
      <({String what, Future<void> Function() body, Map<String, dynamic>? replay})>[];
  static const int maxPending650 = 12;
  static const String storageKey650 = 'meta650_pending';
  static const Duration maxAge650 = Duration(days: 7);

  /// Tests : état de la réponse d'Apple (null = lecture réelle).
  static Future<TrackingStatus> Function()? statusReaderForTests;

  /// Tests : se comporter comme un iPhone.
  static bool? isIOSForTests;

  /// Tests : remplace l'envoi réel d'un événement REJOUÉ depuis le disque.
  static Future<void> Function(Map<String, dynamic> replay)? replaySenderForTests;

  /// Tests : horloge.
  static DateTime Function()? nowForTests;
  DateTime _now() => (nowForTests ?? DateTime.now)();

  int get pendingCount650 => _pending650.length;

  /// Nombre d'événements gardés sur disque (tests, diagnostic).
  int get storedCount650 => _readStored().length;

  List<Map<String, dynamic>> _readStored() {
    try {
      final raw = GetStorage().read(storageKey650);
      if (raw is! List) return <Map<String, dynamic>>[];
      return raw
          .whereType<Map>()
          .map((m) => Map<String, dynamic>.from(m))
          .toList();
    } catch (_) {
      return <Map<String, dynamic>>[];
    }
  }

  void _writeStored() {
    try {
      final list = _pending650
          .where((e) => e.replay != null)
          .map((e) => e.replay!)
          .toList();
      if (list.isEmpty) {
        GetStorage().remove(storageKey650);
      } else {
        GetStorage().write(storageKey650, list);
      }
    } catch (_) {/* non bloquant */}
  }

  Future<void> flushPending650() async {
    final list = List.of(_pending650);
    _pending650.clear();
    _writeStored(); // d'abord : un envoi qui plante ne rejoue jamais deux fois
    for (final e in list) {
      try {
        await e.body();
      } catch (err) {
        debugPrint('MetaEvents636.${e.what} (rejoué) error: $err');
      }
    }
  }

  void dropPending650() {
    _pending650.clear();
    _writeStored();
  }

  /// 650d — au lancement : reprend les événements gardés sur disque par un
  /// lancement précédent. Autorisé → ils partent ; refusé → jetés ; pas
  /// encore de réponse → ils attendent en mémoire (et restent sur disque).
  /// Android n'en garde jamais (rien n'y attend une réponse).
  Future<void> resumeFromDisk650(TrackingStatus status) async {
    try {
      final stored = _readStored();
      if (stored.isEmpty) return;
      if (status != TrackingStatus.authorized &&
          status != TrackingStatus.notDetermined) {
        dropPending650();
        return;
      }
      final now = _now().millisecondsSinceEpoch;
      final known = _pending650
          .where((e) => e.replay != null)
          .map((e) => e.replay!['id'])
          .toSet();
      for (final r in stored) {
        final t = r['t'];
        if (t is! num || now - t.toInt() > maxAge650.inMilliseconds || now < t.toInt() - 60000) {
          continue; // trop vieux (ou horloge reculée) : jeté
        }
        if (known.contains(r['id'])) continue;
        final body = _bodyFromReplay(r);
        if (body == null) continue;
        if (_pending650.length >= maxPending650) break;
        _pending650.add((what: 'replay:${r['k']}', body: body, replay: r));
      }
      if (status == TrackingStatus.authorized) {
        await flushPending650();
      } else {
        _writeStored();
      }
    } catch (e) {
      debugPrint('MetaEvents636.resumeFromDisk650 error: $e');
    }
  }

  /// Reconstruit l'envoi à partir de sa description ; null si illisible.
  Future<void> Function()? _bodyFromReplay(Map<String, dynamic> r) {
    final test = replaySenderForTests;
    if (test != null) return () => test(r);
    switch (r['k']) {
      case 'reg':
        final method = (r['method'] ?? '').toString();
        return () => MetaEventsService.instance
            .logCompletedRegistration(method: method.isEmpty ? null : method);
      case 'demande':
        final p = r['params'];
        final params = p is Map ? Map<String, dynamic>.from(p) : <String, dynamic>{};
        final v = r['value'];
        return () => _fb.logEvent(
              name: eventDemandePubliee,
              parameters: params.isEmpty ? null : params,
              valueToSum: v is num ? purchaseAmount636(v) : null,
            );
      case 'purchase':
        final a = r['amount'];
        final c = currencyCode636(r['currency']?.toString());
        final amt = a is num ? purchaseAmount636(a) : null;
        if (amt == null || c == null) return null;
        final p = r['params'];
        return () => _fb.logPurchase(
              amount: amt,
              currency: c,
              parameters: p is Map ? Map<String, dynamic>.from(p) : null,
            );
    }
    return null;
  }

  int _seq650 = 0;

  Future<void> _guard(
    String what,
    Future<void> Function() body, {
    Map<String, dynamic>? replay,
  }) async {
    try {
      if (disabledForTests && statusReaderForTests == null) return;
      final ios = isIOSForTests ?? Platform.isIOS;
      if (ios) {
        final status = await (statusReaderForTests?.call() ??
            AppTrackingTransparency.trackingAuthorizationStatus);
        if (status == TrackingStatus.notDetermined) {
          // Pas encore de réponse : gardé, envoyé seulement si « Autoriser ».
          if (_pending650.length < maxPending650) {
            final t = _now().millisecondsSinceEpoch;
            final r = replay == null
                ? null
                : <String, dynamic>{...replay, 't': t, 'id': '$t-${_seq650++}'};
            _pending650.add((what: what, body: body, replay: r));
            if (r != null) _writeStored();
          }
          return;
        }
        if (!adTrackingAllowed(isIOS: true, status: status)) return;
        await body();
        return;
      }
      if (!await _allowed()) return;
      await body();
    } catch (e) {
      debugPrint('MetaEvents636.$what error: $e');
    }
  }

  /// 1. Activation. Android : le SDK l'envoie lui-même (journal automatique
  /// actif par défaut) → rien à faire ici, sinon l'événement serait compté
  /// deux fois. iOS : le journal automatique est éteint dans Info.plist et
  /// rallumé seulement après « Autoriser » (606) — le SDK a donc déjà manqué
  /// l'activation de CETTE session ; on l'envoie à la main, une fois, au
  /// lancement, quand l'utilisateur a autorisé.
  Future<void> logActivateApp() => _guard('logActivateApp', () async {
        if (!Platform.isIOS) return;
        await _fb.logEvent(name: eventActivateApp);
      });

  /// 2. Inscription terminée ([method] : `email`, `google`, `apple`).
  Future<void> logRegistrationCompleted({required String method}) =>
      _guard('logRegistrationCompleted', () async {
        await MetaEventsService.instance
            .logCompletedRegistration(method: method);
      }, replay: <String, dynamic>{'k': 'reg', 'method': method});

  /// 3. Demande propriétaire publiée. [budget] + [currency] alimentent
  /// `valueToSum` pour que Meta connaisse la valeur attendue.
  Future<void> logDemandePubliee({
    String? requestId,
    String? serviceType,
    String? city,
    String? country,
    double? budget,
    String? currency,
    int? notified,
  }) =>
      _guard('logDemandePubliee', () async {
        final params = demandeParams636(
          requestId: requestId,
          serviceType: serviceType,
          city: city,
          country: country,
          currency: currency,
          notified: notified,
        );
        await _fb.logEvent(
          name: eventDemandePubliee,
          parameters: params.isEmpty ? null : params,
          valueToSum: purchaseAmount636(budget),
        );
      }, replay: <String, dynamic>{
        'k': 'demande',
        'params': demandeParams636(
          requestId: requestId,
          serviceType: serviceType,
          city: city,
          country: country,
          currency: currency,
          notified: notified,
        ),
        if (purchaseAmount636(budget) != null) 'value': purchaseAmount636(budget),
      });

  /// 4. Réservation payée côté propriétaire → `fb_mobile_purchase`.
  Future<void> logBookingPaid({
    required double amount,
    required String currency,
    String? bookingId,
    String? paymentIntentId,
    String method = 'airwallex',
  }) =>
      _guard('logBookingPaid', () async {
        final a = purchaseAmount636(amount);
        final c = currencyCode636(currency);
        if (a == null || c == null) return; // montant ou devise inexploitable
        await _fb.logPurchase(
          amount: a,
          currency: c,
          parameters: <String, dynamic>{
            'fb_content_type': 'booking',
            if (bookingId != null && bookingId.isNotEmpty)
              'fb_content_id': bookingId,
            if (paymentIntentId != null && paymentIntentId.isNotEmpty)
              'payment_intent': paymentIntentId,
            'payment_method': method,
          },
        );
      }, replay: <String, dynamic>{
        'k': 'purchase',
        'amount': amount,
        'currency': currency,
        'params': <String, dynamic>{
          'fb_content_type': 'booking',
          if (bookingId != null && bookingId.isNotEmpty) 'fb_content_id': bookingId,
          if (paymentIntentId != null && paymentIntentId.isNotEmpty)
            'payment_intent': paymentIntentId,
          'payment_method': method,
        },
      });
}

/// Montant exploitable par Meta : positif, fini, arrondi au centime.
/// `null` sinon (Meta refuse les montants négatifs ou NaN).
double? purchaseAmount636(num? value) {
  if (value == null) return null;
  final d = value.toDouble();
  if (d.isNaN || d.isInfinite || d <= 0) return null;
  return (d * 100).roundToDouble() / 100;
}

/// Code devise ISO 4217 en majuscules (3 lettres), `null` sinon.
String? currencyCode636(String? value) {
  if (value == null) return null;
  final c = value.trim().toUpperCase();
  return RegExp(r'^[A-Z]{3}$').hasMatch(c) ? c : null;
}

/// Paramètres de `demande_publiee` sans valeur vide ni donnée personnelle.
Map<String, dynamic> demandeParams636({
  String? requestId,
  String? serviceType,
  String? city,
  String? country,
  String? currency,
  int? notified,
}) {
  String? clean(String? s) {
    final t = s?.trim();
    return (t == null || t.isEmpty) ? null : t;
  }

  return <String, dynamic>{
    if (clean(requestId) != null) 'fb_content_id': clean(requestId),
    'fb_content_type': 'request',
    if (clean(serviceType) != null) 'service_type': clean(serviceType),
    if (clean(city) != null) 'city': clean(city),
    if (clean(country) != null) 'country': clean(country),
    if (currencyCode636(currency) != null) 'fb_currency': currencyCode636(currency),
    if (notified != null && notified >= 0) 'notified': notified,
  };
}
