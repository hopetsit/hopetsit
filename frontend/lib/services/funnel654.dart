// 654 (PAM, 04/12/2026 — analyse des paiements : « dans l'app, aucune mesure
// entre "candidats vus" et "payé" »).
//
// MESURE du parcours du propriétaire dans l'app : candidats → choix → paiement.
// Aucune route serveur n'est inventée : chaque événement part
//   1. vers Firebase Analytics (`logFunnel`, comme les autres entonnoirs) ;
//   2. vers la mesure maison du site, `POST /site-events` (publique, répond
//      toujours 204), sous la forme déjà acceptée `cta_click` + libellé —
//      exactement ce que le site envoie pour `cand_choisir_payer`. Les
//      événements se lisent donc dans Admin › « Trafic du site », par libellé,
//      à côté de ceux du site (chemins `/app/candidats` et `/app/paiement`).
//
// Jamais bloquant, jamais d'erreur visible, aucune donnée personnelle (ni
// identifiant de compte, ni identifiant de demande).
import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:get/get.dart';

import '../data/network/api_client.dart';
import 'firebase_analytics_service.dart';

/// Chemins fictifs (jamais des pages du site) sous lesquels les événements
/// de l'app sont rangés dans la mesure maison.
const String kFunnelPathCandidates654 = '/app/candidats';
const String kFunnelPathPayment654 = '/app/paiement';

/// Les 8 événements fixes du parcours (+ `app_cand_erreur_<code>`).
const String kEvCandSeen654 = 'app_cand_vus';
const String kEvCandProfile654 = 'app_cand_profil';
const String kEvCandChoose654 = 'app_cand_choisir';
const String kEvCandChosen654 = 'app_cand_choix_ok';
const String kEvPayOpen654 = 'app_pay_ouvert';
const String kEvPayOk654 = 'app_pay_ok';
const String kEvPayFail654 = 'app_pay_echec';
const String kEvPayClosed654 = 'app_pay_ferme';

/// Tests : reçoit chaque événement à la place des envois réels.
@visibleForTesting
void Function(String name, String path)? funnelSink654;

/// Nom d'événement propre : minuscules, chiffres et « _ », 40 caractères au
/// plus (limite Firebase), jamais vide. Pure, testée.
String funnelName654(String raw) {
  var s = raw.trim().toLowerCase().replaceAll(RegExp(r'[^a-z0-9_]+'), '_');
  s = s.replaceAll(RegExp(r'_+'), '_').replaceAll(RegExp(r'^_|_$'), '');
  if (s.isEmpty) return 'app_evenement';
  return s.length > 40 ? s.substring(0, 40) : s;
}

/// `app_cand_erreur_<code>` : le code du serveur en minuscules
/// (`RATE_PENDING` → `app_cand_erreur_rate_pending`), `inconnu` sans code,
/// `http_<statut>` quand seul le statut est connu. Pure, testée.
String candErrorEvent654(String code, {int? statusCode}) {
  final c = code.trim();
  if (c.isNotEmpty) return funnelName654('app_cand_erreur_$c');
  if (statusCode != null) return 'app_cand_erreur_http_$statusCode';
  return 'app_cand_erreur_inconnu';
}

/// Corps envoyé à `/site-events` (forme du site : t, p, l, lb). Pur, testé.
Map<String, String> funnelBody654(String name, String path, String lang) => <String, String>{
      't': 'cta_click',
      'p': path,
      'l': lang,
      'lb': funnelName654(name),
    };

/// Envoie un événement du parcours. Ne lève jamais, n'attend rien.
void track654(String name, {String path = kFunnelPathCandidates654}) {
  final String n = funnelName654(name);
  final sink = funnelSink654;
  if (sink != null) {
    sink(n, path);
    return;
  }
  try {
    // ignore: discarded_futures
    FirebaseAnalyticsService.instance.logFunnel(n);
  } catch (_) {/* mesure jamais bloquante */}
  unawaited(() async {
    try {
      if (!Get.isRegistered<ApiClient>()) return;
      final String lang = Get.locale?.languageCode ?? '';
      await Get.find<ApiClient>().post(
        '/site-events',
        body: funnelBody654(n, path, lang),
        // Le serveur classe l'appareil d'après cet en-tête (« Mobile ») et
        // écarte les clients sans en-tête : celui de l'app est explicite.
        headers: <String, String>{
          'User-Agent': 'HoPetSitApp/${ApiClient.appVersion} (Mobile; ${ApiClient.appPlatform})',
        },
      );
    } catch (_) {/* mesure jamais bloquante */}
  }());
}
