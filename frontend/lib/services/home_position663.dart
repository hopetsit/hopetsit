// 663 (PAM, lot PAWMAP — essai de Daniel du 12/12/2026, à Pego) :
// « près de chez moi j'étais à Pego il me met Murcia », puis
// « vérifie "près de chez moi" que ça donne le bon endroit ».
//
// CE QUE LE SERVEUR A MONTRÉ. Compte promeneur : coordonnées à Pego, « Alhama
// de Murcia » écrit à côté. Compte propriétaire : position de profil restée à
// Alhama (150 km) alors que le téléphone était à Pego.
//
// CAUSES DANS L'APP (avant ce fichier) :
//   1. la position n'était envoyée au serveur que par la PawMap, UNE fois par
//      montage de la carte, sans nouvel essai : une coupure à ce moment-là (le
//      journal de l'app montre deux délais dépassés sur le téléphone du
//      propriétaire à 14:48) et la position de profil ne suivait plus ;
//   2. l'app n'envoyait que lat/lng, jamais le NOM de la commune : le serveur
//      déplaçait les coordonnées et gardait l'ancien nom ;
//   3. le profil gardé sur l'appareil n'était pas rafraîchi : les accueils
//      continuaient d'écrire l'ancienne ville jusqu'à la reconnexion.
//
// RÈGLE (une seule, pour les 3 profils de la personne) :
//   · à l'ouverture de l'app, au retour au premier plan (au plus toutes les
//     10 min) et à l'ouverture de la carte, si la position est DÉJÀ autorisée
//     (jamais de fenêtre système ici), l'app envoie la position du téléphone
//     ET le nom de sa commune : `POST /users/me/home-position {lat,lng,city}` ;
//   · un envoi raté est retenté (30 s, 2 min, 5 min) au lieu d'attendre la
//     prochaine ouverture ;
//   · le serveur décide (utils/homePosition590) : à plus de 50 km de la
//     position de profil, celle-ci suit le téléphone, AVEC le nom de la ville ;
//     en dessous rien ne bouge (les trajets du quotidien ne sont jamais
//     enregistrés), sauf un nom qui contredit les coordonnées, qui est réparé ;
//   · la réponse met à jour le profil gardé sur l'appareil : les accueils et la
//     carte lisent la bonne ville tout de suite ([rev] prévient les écrans).
// Vie privée inchangée : la carte floute toujours (~1 km) et « masquer mon
// profil » s'applique comme avant ; rien n'est envoyé sans autorisation de
// position.
// Interrupteur de compilation : `--dart-define=HOME_POSITION_663=off` → l'app
// n'envoie plus que lat/lng une fois à l'ouverture de la carte (comme la 662).
import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';

import '../data/network/api_client.dart';
import '../data/network/secure_token_store.dart';
import '../utils/storage_keys.dart';
import '../widgets/custom_snackbar_widget.dart';
import 'location_service.dart';

/// Entre deux envois réussis (même règle que la présence 614).
const Duration kHomeSyncEvery663 = Duration(minutes: 10);

/// Attente avant de retenter après 1, 2, 3 échecs (puis [kHomeSyncEvery663]).
const List<Duration> kHomeSyncRetry663 = <Duration>[
  Duration(seconds: 30),
  Duration(minutes: 2),
  Duration(minutes: 5),
];

/// Au-delà de cette distance entre la position de profil et le téléphone, le
/// nom de la ville du profil ne décrit plus l'endroit où l'on est (même seuil
/// que le serveur : `MOVED_KM`).
const double kHomeFarKm663 = 50;

/// Un envoi est-il dû ? Pure. [lastOk] : dernier envoi accepté ; [lastTry] :
/// dernier essai (réussi ou non) ; [fails] : échecs de suite.
bool homeSyncDue663({
  required DateTime now,
  DateTime? lastOk,
  DateTime? lastTry,
  int fails = 0,
}) {
  if (lastTry == null) return true;
  if (fails > 0) {
    final Duration wait = fails <= kHomeSyncRetry663.length
        ? kHomeSyncRetry663[fails - 1]
        : kHomeSyncEvery663;
    return now.difference(lastTry) >= wait;
  }
  final DateTime ref = lastOk ?? lastTry;
  return now.difference(ref) >= kHomeSyncEvery663;
}

double? _num663(Object? v) {
  final num? n = v is num ? v : (v is String ? num.tryParse(v.trim()) : null);
  if (n == null) return null;
  final double d = n.toDouble();
  return (d.isNaN || d.isInfinite) ? null : d;
}

/// Nom de ville utilisable venu du serveur ou du téléphone ('' sinon). Pure.
String cleanCity663(Object? v) {
  final String s = (v ?? '').toString().trim();
  if (s.isEmpty || s.length > 80 || s.contains('@')) return '';
  return s;
}

/// Profil de l'appareil mis à jour d'après la réponse de
/// `POST /users/me/home-position`, ou null si rien ne change. Pure.
///   · `city` (non vide) → `city` et `location.city` ;
///   · `lat` / `lng` (après un déplacement) → `location.coordinates` et, s'ils
///     existent déjà, `location.lat/lng` et `latitude/longitude`.
Map<String, dynamic>? applyHomePosition663(Map<dynamic, dynamic>? profile, Object? response) {
  if (profile == null || response is! Map) return null;
  final String city = cleanCity663(response['city']);
  final double? lat = _num663(response['lat']);
  final double? lng = _num663(response['lng']);
  final bool moved = lat != null && lng != null && !(lat == 0 && lng == 0);
  if (city.isEmpty && !moved) return null;
  final Map<String, dynamic> out = Map<String, dynamic>.from(profile);
  final Object? rawLoc = out['location'];
  final Map<String, dynamic> loc =
      rawLoc is Map ? Map<String, dynamic>.from(rawLoc) : <String, dynamic>{};
  bool changed = false;
  if (city.isNotEmpty) {
    if ((out['city'] ?? '').toString().trim() != city) {
      out['city'] = city;
      changed = true;
    }
    if ((loc['city'] ?? '').toString().trim() != city) {
      loc['city'] = city;
      changed = true;
    }
  }
  if (moved) {
    final Object? c = loc['coordinates'];
    final bool same = c is List &&
        c.length >= 2 &&
        _num663(c[0]) == lng &&
        _num663(c[1]) == lat;
    if (!same) {
      loc['type'] = 'Point';
      loc['coordinates'] = <double>[lng, lat];
      changed = true;
    }
    for (final List<String> pair in const <List<String>>[
      <String>['lat', 'lng'],
      <String>['latitude', 'longitude'],
    ]) {
      if (loc.containsKey(pair[0]) || loc.containsKey(pair[1])) {
        if (_num663(loc[pair[0]]) != lat || _num663(loc[pair[1]]) != lng) {
          loc[pair[0]] = lat;
          loc[pair[1]] = lng;
          changed = true;
        }
      }
    }
  }
  if (!changed) return null;
  out['location'] = loc;
  return out;
}

/// Distance à vol d'oiseau (km). Pure.
double kmBetween663(double lat1, double lng1, double lat2, double lng2) {
  const double r = 6371;
  double rad(double d) => d * math.pi / 180;
  final double dLat = rad(lat2 - lat1);
  final double dLng = rad(lng2 - lng1);
  final double a = math.sin(dLat / 2) * math.sin(dLat / 2) +
      math.cos(rad(lat1)) * math.cos(rad(lat2)) * math.sin(dLng / 2) * math.sin(dLng / 2);
  return 2 * r * math.asin(math.min(1, math.sqrt(a)));
}

/// POINT DE DÉPART de « près de chez moi » (accueil gardien / promeneur,
/// demandes de la PawMap). Pure. Ordre :
///   1. une ville choisie par la personne elle-même (elle sait ce qu'elle veut) ;
///   2. la position réelle du téléphone, quand elle est connue ;
///   3. sinon la position de profil.
({double lat, double lng, String source})? nearMeAnchor663({
  ({double lat, double lng})? picked,
  ({double lat, double lng})? phone,
  ({double lat, double lng})? profile,
}) {
  if (picked != null) return (lat: picked.lat, lng: picked.lng, source: 'picked');
  if (phone != null) return (lat: phone.lat, lng: phone.lng, source: 'phone');
  if (profile != null) return (lat: profile.lat, lng: profile.lng, source: 'profile');
  return null;
}

/// NOM affiché à côté de « près de chez moi » quand l'ancre est le téléphone :
/// la commune du téléphone si on la connaît ; sinon la ville du profil
/// seulement si le téléphone en est proche (≤ 50 km) ; sinon '' (l'écran écrit
/// alors « Ma position ») — jamais une ville qui contredit l'endroit. Pure.
String nearMeLabel663({
  String phoneCity = '',
  String profileCity = '',
  double? kmProfileToPhone,
}) {
  final String p = cleanCity663(phoneCity);
  if (p.isNotEmpty) return p;
  final String h = cleanCity663(profileCity);
  if (h.isEmpty) return '';
  if (kmProfileToPhone == null || kmProfileToPhone <= kHomeFarKm663) return h;
  return '';
}

class HomePosition663 {
  HomePosition663._();

  static const String _sw = String.fromEnvironment('HOME_POSITION_663', defaultValue: 'on');

  /// Interrupteur (compilation), remplaçable en test.
  static bool enabled = _sw != 'off';

  /// Change quand le profil gardé sur l'appareil a été mis à jour (ville ou
  /// coordonnées) : les écrans qui affichent « près de chez toi » relisent.
  static final ValueNotifier<int> rev = ValueNotifier<int>(0);

  /// Dernière position du téléphone envoyée, avec sa commune ('' si inconnue).
  static ({double lat, double lng, String city})? lastPlace;

  static DateTime? _lastOk;
  static DateTime? _lastTry;
  static int _fails = 0;
  static bool _busy = false;
  static Timer? _retry;
  static final Map<String, String> _cityCache = <String, String>{};

  // ── Points d'injection (tests) ──────────────────────────────────────────
  @visibleForTesting
  static Future<dynamic> Function(Map<String, dynamic> body)? postForTest;
  @visibleForTesting
  static Future<({double lat, double lng})?> Function()? positionForTest;
  @visibleForTesting
  static Future<({String city, String country})?> Function(double lat, double lng)? placeForTest;
  @visibleForTesting
  static bool Function()? loggedInForTest;
  @visibleForTesting
  static DateTime Function() clock = DateTime.now;
  @visibleForTesting
  static Map<dynamic, dynamic>? Function()? readProfileForTest;
  @visibleForTesting
  static void Function(Map<String, dynamic> profile)? writeProfileForTest;
  @visibleForTesting
  static void Function(String city)? toldForTest;

  @visibleForTesting
  static void resetForTest() {
    _lastOk = null;
    _lastTry = null;
    _fails = 0;
    _busy = false;
    _retry?.cancel();
    _retry = null;
    _cityCache.clear();
    lastPlace = null;
    postForTest = null;
    positionForTest = null;
    placeForTest = null;
    loggedInForTest = null;
    readProfileForTest = null;
    writeProfileForTest = null;
    toldForTest = null;
    clock = DateTime.now;
    enabled = true;
  }

  static bool get _loggedIn => loggedInForTest != null
      ? loggedInForTest!()
      : (SecureTokenStore.currentToken() ?? '').isNotEmpty;

  /// Commune d'un point (géocodage inverse du téléphone, puis OpenStreetMap),
  /// '' si inconnue. Mémorisée par point arrondi (~1 km) pour la session.
  static Future<String> cityAt(double lat, double lng) async =>
      (await _placeAt(lat, lng))?.city ?? '';

  static Future<({String city, String country})?> _placeAt(double lat, double lng) async {
    final String key = '${lat.toStringAsFixed(2)},${lng.toStringAsFixed(2)}';
    final String? hit = _cityCache[key];
    if (hit != null) {
      final List<String> parts = hit.split('|');
      return (city: parts.first, country: parts.length > 1 ? parts[1] : '');
    }
    ({String city, String country})? place;
    try {
      if (placeForTest != null) {
        place = await placeForTest!(lat, lng);
      } else {
        final Map<String, dynamic>? a = await LocationService()
            .getAddressFromCoordinates(lat, lng)
            .timeout(const Duration(seconds: 12), onTimeout: () => null);
        if (a != null) {
          place = (
            city: cleanCity663(a['city']),
            country: (a['countryCodeIso'] ?? '').toString().trim().toUpperCase(),
          );
        }
      }
    } catch (_) {
      place = null;
    }
    if (place == null || place.city.isEmpty) return null; // pas mémorisé : on réessaiera
    _cityCache[key] = '${place.city}|${place.country}';
    return place;
  }

  /// Position du téléphone SANS jamais ouvrir la fenêtre système : null si la
  /// position n'est pas déjà autorisée (ou introuvable).
  static Future<({double lat, double lng})?> _phonePosition() async {
    if (positionForTest != null) return positionForTest!();
    try {
      final LocationPermission p = await Geolocator.checkPermission()
          .timeout(const Duration(seconds: 3), onTimeout: () => LocationPermission.denied);
      if (p != LocationPermission.whileInUse && p != LocationPermission.always) return null;
      final Position? pos = await LocationService()
          .getCurrentLocation(openSettingsIfBlocked: false)
          .timeout(const Duration(seconds: 12), onTimeout: () => null);
      if (pos == null) return null;
      return (lat: pos.latitude, lng: pos.longitude);
    } catch (_) {
      return null;
    }
  }

  /// Envoie la position du téléphone et sa commune au serveur, puis met à
  /// jour le profil gardé sur l'appareil. Jamais bloquant, jamais d'erreur
  /// visible. [known] : position déjà relevée par l'appelant (la carte).
  /// [force] : sans attendre les 10 minutes (ouverture de l'app, connexion).
  /// Renvoie vrai si le serveur a répondu.
  static Future<bool> sync({({double lat, double lng})? known, bool force = false}) async {
    if (!_loggedIn || _busy) return false;
    final DateTime now = clock();
    if (!force && !homeSyncDue663(now: now, lastOk: _lastOk, lastTry: _lastTry, fails: _fails)) {
      return false;
    }
    _busy = true;
    _lastTry = now;
    _retry?.cancel();
    bool ok = false;
    try {
      final ({double lat, double lng})? pos = known ?? await _phonePosition();
      if (pos == null || (pos.lat == 0 && pos.lng == 0)) {
        // Position non autorisée ou introuvable : rien à envoyer, pas un échec réseau.
        _fails = 0;
        return false;
      }
      final Map<String, dynamic> body = <String, dynamic>{'lat': pos.lat, 'lng': pos.lng};
      ({String city, String country})? place;
      if (enabled) {
        place = await _placeAt(pos.lat, pos.lng);
        if (place != null) {
          body['city'] = place.city;
          if (place.country.length == 2) body['country'] = place.country;
        }
      }
      lastPlace = (lat: pos.lat, lng: pos.lng, city: place?.city ?? '');
      final dynamic res = postForTest != null
          ? await postForTest!(body)
          : await _post(body);
      ok = true;
      _fails = 0;
      _lastOk = clock();
      if (enabled) _applyResponse(res);
    } catch (_) {
      // Coupure, délai dépassé, session en cours de renouvellement : on retente.
      _fails += 1;
      if (enabled && _fails <= kHomeSyncRetry663.length) {
        _retry = Timer(kHomeSyncRetry663[_fails - 1], () => unawaited(sync()));
      }
    } finally {
      _busy = false;
    }
    return ok;
  }

  static Future<dynamic> _post(Map<String, dynamic> body) async {
    if (!Get.isRegistered<ApiClient>()) throw StateError('no api');
    return Get.find<ApiClient>().post('/users/me/home-position', body: body, requiresAuth: true);
  }

  static void _applyResponse(dynamic res) {
    try {
      final Map<dynamic, dynamic>? profile = readProfileForTest != null
          ? readProfileForTest!()
          : _readProfile();
      final String before = cleanCity663(profile?['city']).isNotEmpty
          ? cleanCity663(profile?['city'])
          : cleanCity663(profile?['location'] is Map ? (profile!['location'] as Map)['city'] : '');
      final Map<String, dynamic>? next = applyHomePosition663(profile, res);
      if (next == null) return;
      if (writeProfileForTest != null) {
        writeProfileForTest!(next);
      } else {
        GetStorage().write(StorageKeys.userProfile, next).catchError((Object _) {});
      }
      rev.value++;
      final String after = cleanCity663(next['city']);
      // La personne lit que sa position a suivi (une fois par changement de ville) — seulement quand le
      // serveur vient de déplacer la position ou de réparer le nom, pas pour une simple remise à niveau
      // du profil gardé sur l'appareil.
      final String reason = res is Map ? (res['reason'] ?? '').toString() : '';
      final bool serverChanged = res is Map &&
          (res['cityFixed'] == true || reason == 'moved' || reason == 'replaced_city_center');
      if (serverChanged && after.isNotEmpty && after.toLowerCase() != before.toLowerCase()) {
        if (toldForTest != null) {
          toldForTest!(after);
        } else {
          CustomSnackbar.showInfo(
            title: 'pm663_place_title'.tr,
            message: 'pm663_place_updated'.tr.replaceAll('{city}', after),
          );
        }
      }
    } catch (_) {/* jamais bloquant */}
  }

  static Map<dynamic, dynamic>? _readProfile() {
    try {
      final Object? p = GetStorage().read(StorageKeys.userProfile);
      return p is Map ? p : null;
    } catch (_) {
      return null;
    }
  }
}
