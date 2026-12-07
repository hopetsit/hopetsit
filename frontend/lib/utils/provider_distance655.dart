// 655 (lot 8, BOB) — UNE distance pour un prestataire : de SA position de
// profil (celle que le serveur utilise pour l'autoriser à postuler,
// `applicationDistance1610.profileCoords`) au point AFFICHÉ de la demande
// (flouté ~1 km, le même sur l'accueil, la liste « Demandes près de moi », la
// bulle et la feuille de la PawMap). Avant : l'accueil mesurait depuis le
// profil (« à 4 km »), la PawMap depuis le centre de la carte (« 500 m »).
import 'package:get_storage/get_storage.dart';

import 'km655.dart';
import 'search_radius.dart';
import 'storage_keys.dart';

double? _n(Object? v) => v is num ? v.toDouble() : (v is String ? double.tryParse(v) : null);

/// Point du profil : `location.lat/lng`, `latitude/longitude`, ou
/// `coordinates [lng, lat]` (forme du serveur) ; null si inconnu ou 0,0. Pure.
({double lat, double lng})? profilePointOf655(Map<dynamic, dynamic>? profile) {
  if (profile == null) return null;
  double? lat;
  double? lng;
  final loc = profile['location'];
  if (loc is Map) {
    lat = _n(loc['lat']) ?? _n(loc['latitude']);
    lng = _n(loc['lng']) ?? _n(loc['longitude']);
    final c = loc['coordinates'];
    if ((lat == null || lng == null) && c is List && c.length >= 2) {
      lng = _n(c[0]);
      lat = _n(c[1]);
    }
  }
  lat ??= _n(profile['lat']) ?? _n(profile['latitude']);
  lng ??= _n(profile['lng']) ?? _n(profile['longitude']);
  if (lat == null || lng == null) return null;
  if (lat == 0 && lng == 0) return null;
  if (lat.abs() > 90 || lng.abs() > 180) return null;
  return (lat: lat, lng: lng);
}

/// Point du profil de la personne connectée (lu dans le stockage local).
({double lat, double lng})? myProfilePoint655() {
  try {
    final p = GetStorage().read(StorageKeys.userProfile);
    return p is Map ? profilePointOf655(p) : null;
  } catch (_) {
    return null;
  }
}

/// Distance (km) du profil [from] au point affiché ; null si l'un manque. Pure.
double? providerKm655(({double lat, double lng})? from, double? lat, double? lng) {
  if (from == null || lat == null || lng == null) return null;
  if (lat == 0 && lng == 0) return null;
  return haversineKm(from.lat, from.lng, lat, lng);
}

// ── Lot 9 (BOB B, 06/12) — la MÊME distance des deux côtés ────────────────
// Le serveur pose `distanceKm655` sur chaque demande vue par un prestataire
// (/posts, /posts/requests/nearby, /posts/by-id/:id, /applications/my) : la
// distance PUBLIQUE demande ↔ son profil, celle que voit le propriétaire sur
// la carte du candidat (« ~8 km »). Quand elle est là, elle passe avant tout
// calcul local ; sinon, le calcul actuel reste (profil → point affiché).

/// `distanceKm655` lu sans exception (nombre ou chaîne) ; null si absent,
/// négatif, NaN ou infini. Pure.
double? serverKm655(Object? v) {
  final num? n = v is num ? v : (v is String ? num.tryParse(v.trim()) : null);
  if (n == null) return null;
  final d = n.toDouble();
  if (d.isNaN || d.isInfinite || d < 0) return null;
  return d;
}

/// Libellé de distance côté prestataire : serveur → « ~8 km » (entier, comme
/// chez le propriétaire) ; sinon calcul local → « 3,8 km » / « moins de 1
/// km » ; '' si rien. Pure (hors langue courante).
String providerKmLabel655({double? serverKm, double? calcKm, String? lang}) {
  if (serverKm != null) return approxKm655(serverKm, lang: lang);
  if (calcKm != null && calcKm > 0) return pawKm655(calcKm, lang: lang);
  return '';
}

/// Valeur de tri (km) : serveur d'abord, puis calcul, sinon [fallback]. Pure.
double providerSortKm655({double? serverKm, double? calcKm, double fallback = 0}) =>
    serverKm ?? calcKm ?? fallback;
