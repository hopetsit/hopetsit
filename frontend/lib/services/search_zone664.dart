/// 664 (BOB, essai de Daniel du 13/12/2026 : « autour de chez moi a affiché des profils de Paris » alors
/// qu'il était en Espagne).
///
/// CAUSE : après la publication d'une demande, après une reconnexion et sur « Réessayer », l'accueil du
/// propriétaire appelait la liste de TOUS les gardiens (`GET /sitters`, sans position ni rayon), qui
/// remplaçait la liste filtrée ; la plupart des gardiens sont à Paris.
///
/// Ce fichier porte les deux règles communes aux 3 accueils :
///   · la DERNIÈRE VILLE CHOISIE par la personne, gardée par compte et par rôle, pour quand le téléphone ne
///     donne pas sa position ;
///   · le NUMÉRO DE RECHERCHE : une réponse qui arrive après un changement de zone, de rayon ou de profil
///     est ignorée.
library;

import 'dart:math' as math;

import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/utils/storage_keys.dart';

/// D'où vient le point de départ de la recherche.
enum ZoneSource664 { picked, phone, lastPicked, profile, request, none }

class Zone664 {
  const Zone664({required this.lat, required this.lng, this.label = '', this.source = ZoneSource664.picked});

  final double lat;
  final double lng;

  /// Nom affiché (« Alhama de Murcia »), vide quand il n'est pas connu.
  final String label;
  final ZoneSource664 source;
}

/// Coordonnées utilisables : dans les bornes, et pas le point (0, 0). Pure.
bool validPoint664(double? lat, double? lng) {
  if (lat == null || lng == null || !lat.isFinite || !lng.isFinite) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  return !(lat.abs() < 0.01 && lng.abs() < 0.01);
}

/// Ordre de choix, identique pour les 3 profils. Pure, testée :
/// ville choisie maintenant → téléphone → dernière ville choisie → zone du profil → dernière demande.
Zone664? pickZone664({Zone664? picked, Zone664? phone, Zone664? lastPicked, Zone664? profile, Zone664? request}) {
  for (final z in <Zone664?>[picked, phone, lastPicked, profile, request]) {
    if (z != null && validPoint664(z.lat, z.lng)) return z;
  }
  return null;
}

/// Zoom de la PawMap qui montre à peu près le rayon de la liste (10 km → 11, 50 km → 8,7, 500 km → 5,4). Pure.
double zoomForRadius664(double km) {
  final double r = km.isFinite && km > 0 ? km : 50;
  return (14.3 - math.log(r) / math.ln2).clamp(4.0, 14.0).toDouble();
}

class SearchZone664 {
  SearchZone664._();

  static const String storageKey = 'search_zone_664';

  static String _key(String role) {
    String id = '';
    try {
      final p = GetStorage().read(StorageKeys.userProfile);
      if (p is Map) id = (p['id'] ?? p['_id'] ?? p['email'] ?? '').toString();
    } catch (_) {/* stockage indisponible */}
    return '$id|${role.trim().toLowerCase()}';
  }

  /// Dernière ville choisie par ce compte dans ce rôle (null si aucune).
  static Zone664? read(String role) {
    try {
      final all = GetStorage().read(storageKey);
      final v = all is Map ? all[_key(role)] : null;
      if (v is! Map) return null;
      final lat = (v['lat'] as num?)?.toDouble();
      final lng = (v['lng'] as num?)?.toDouble();
      if (!validPoint664(lat, lng)) return null;
      return Zone664(lat: lat!, lng: lng!, label: (v['label'] ?? '').toString(), source: ZoneSource664.lastPicked);
    } catch (_) {
      return null;
    }
  }

  static void write(String role, {required String label, required double lat, required double lng}) {
    if (!validPoint664(lat, lng)) return;
    _save(role, <String, dynamic>{'label': label.trim(), 'lat': lat, 'lng': lng});
  }

  /// « Utiliser ma position » : la ville choisie n'est plus retenue.
  static void clear(String role) => _save(role, null);

  static void _save(String role, Map<String, dynamic>? value) {
    try {
      final box = GetStorage();
      final raw = box.read(storageKey);
      final all = raw is Map ? Map<String, dynamic>.from(raw) : <String, dynamic>{};
      if (value == null) {
        all.remove(_key(role));
      } else {
        all[_key(role)] = value;
      }
      box.write(storageKey, all);
    } catch (_) {/* stockage indisponible : la ville reste valable pour cette session */}
  }
}

/// Numéro de recherche : `start()` avant l'appel, `isCurrent(n)` avant d'afficher.
class RequestGuard664 {
  int _n = 0;
  int start() => ++_n;
  bool isCurrent(int n) => n == _n;

  /// Changement de profil ou fermeture : tout ce qui est en route est périmé.
  void invalidate() => _n++;
}
