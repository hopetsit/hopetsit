// 607 (02/10/2026, PAM) — MINI-PELUCHES de la PawMap (idée 2 de Daniel).
//
// · Visibles SEULEMENT pendant MA Balade (le serveur renvoie une liste vide
//   sinon : il est la seule vérité, voir CONTRAT_607_peluches.md).
// · Capture AUTOMATIQUE à moins de 30 m : l'app propose, le serveur juge
//   (distance, vitesse, 1 par jour, 1 par peluche) et crédite +20 PawPoints.
// · Confirmation discrète par la pastille PawSignal existante.
// · Collection = section de la page PawPoints ([PawPlushCollectionSection]).
// · Réglage « Mini-peluches » dans Calques, retenu sur le compte
//   (`pawMap.layers.plush`, absent = affichées).
//
// Rien ici ne touche à l'argent : récompense en PawPoints seulement.

import 'dart:async';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:flutter/services.dart' show rootBundle;
import 'dart:typed_data';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/views/map/widgets/pawmap_units657.dart';
import 'package:get_storage/get_storage.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';

import '../../../data/network/api_client.dart';
import '../../../data/network/api_exception.dart';
import '../../../utils/app_colors.dart';
import 'pawmap_plush_month618.dart';
import 'pawmap_plush667.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/widgets/paw_button_kit.dart';

/// Clé du calque dans `pawMap.layers` (même nom côté serveur et site).
const String kPawPlushLayerKey = 'plush';

/// Les 5 peluches, dans l'ordre de la collection.
const List<String> kPawPlushTypes = <String>['teddy', 'bunny', 'kitty', 'puppy', 'fox'];

/// Rayon de capture (m) — le serveur refuse au-delà.
const double kPawPlushCatchM = 30;

/// Visuel PNG d'une peluche (96 px logiques, variantes 2.0x / 3.0x).
/// 667 (Daniel 15/12 : « améliore les peluches ») — peluche ENTIÈRE assise
/// (corps, pattes, coutures, étiquette) au contour blanc d'autocollant ;
/// dessin : ~/hopetsit-social/peluches_667/dessiner.py. L'ancienne tête dans
/// un rond (`plush607_*`) ne sert plus qu'au bouton PawPoints du rail.
/// [golden] : peluche dorée (tissu doré, contour or, halo, étincelles).
String pawPlushAsset(String type, {bool golden = false}) =>
    'assets/images/plush667_${kPawPlushTypes.contains(type) ? type : 'teddy'}${golden ? '_gold' : ''}.png';

/// 667 — épingle de carte : image de 72 dp (la dorée 80) dont la PELUCHE
/// elle-même mesure ~58 dp de haut (le reste : contour, ombre au sol, halo).
/// Mesuré sur la planche à taille réelle : une image de 56 dp donnait une
/// peluche visible PLUS PETITE que l'ancienne tête ronde de 44 dp.
const double kPawPlushPinDp667 = 72;
const double kPawPlushGoldPinDp667 = 80;
double pawPlushPinDp667(bool golden) => golden ? kPawPlushGoldPinDp667 : kPawPlushPinDp667;

/// 667 — ancre = le SOL sous les pattes (ombre au sol à 88 % de l'image) :
/// la peluche est « assise » sur son point, comme une épingle.
const Offset kPawPlushAnchor667 = Offset(0.5, 0.88);

/// 667 — sous « Moi » (z 10) et au-dessus des lieux et des membres (≤ 8) :
/// une peluche ne cache jamais ma position.
const int kPawPlushZ667 = 9;

/// 667 — centre VISIBLE (px écran) d'une peluche posée au point [at] avec
/// l'ancre [anchor] (le dessin est au-dessus de son point).
Offset pawPlushVisualCenter667(Offset at, {required bool golden, Offset anchor = kPawPlushAnchor667}) {
  final double w = pawPlushPinDp667(golden);
  return at + Offset((0.5 - anchor.dx) * w, (0.5 - anchor.dy) * w);
}

/// 667 — ancre décalée de [off] px écran (peluche dessinée à côté de Moi).
Offset pawPlushShiftedAnchor667(Offset off, {required bool golden}) {
  if (off == Offset.zero) return kPawPlushAnchor667;
  final double w = pawPlushPinDp667(golden);
  return Offset(kPawPlushAnchor667.dx - off.dx / w, kPawPlushAnchor667.dy - off.dy / w);
}

/// Lecture tolérante du réglage : absent = affichées.
bool pawPlushFromLayers(Map<String, bool> layers) => layers[kPawPlushLayerKey] ?? true;

class PawPlush {
  const PawPlush({
    required this.id,
    required this.type,
    required this.lat,
    required this.lng,
    this.golden = false,
  });

  final String id;
  final String type;
  final bool golden;
  final double lat;
  final double lng;

  LatLng get position => LatLng(lat, lng);

  static PawPlush? fromJson(dynamic j) {
    if (j is! Map) return null;
    final id = (j['id'] ?? '').toString();
    final lat = (j['lat'] as num?)?.toDouble();
    final lng = (j['lng'] as num?)?.toDouble();
    if (id.isEmpty || lat == null || lng == null) return null;
    return PawPlush(
        id: id,
        type: (j['type'] ?? 'teddy').toString(),
        lat: lat,
        lng: lng,
        golden: j['golden'] == true);
  }
}

double pawPlushMeters(double aLat, double aLng, double bLat, double bLng) {
  const r = 6371000.0;
  double rad(double d) => d * math.pi / 180;
  final dLat = rad(bLat - aLat);
  final dLng = rad(bLng - aLng);
  final x = math.pow(math.sin(dLat / 2), 2) +
      math.cos(rad(aLat)) * math.cos(rad(bLat)) * math.pow(math.sin(dLng / 2), 2);
  return 2 * r * math.asin(math.min(1.0, math.sqrt(x)));
}

/// Peluche la plus proche à portée de capture, sinon null.
/// 611 (PAM) — tolérance GPS ajoutée au rayon de capture (vidéo d'Alhama :
/// « on est à 3 m, pas 30 »). Même plafond que le serveur (20 m).
const double kPawPlushAccuracyMaxM = 20;
double pawPlushReachM(double? accuracy) =>
    kPawPlushCatchM + ((accuracy != null && accuracy > 0) ? math.min(accuracy, kPawPlushAccuracyMaxM) : 0);

/// 611 — angle (degrés, -180..180) de la flèche vers [target] sur un écran
/// où la carte est tournée de [mapBearing] (carte de Balade dans le sens de
/// la marche). 0 = tout droit vers le haut de l'écran.
double pawPlushArrowDeg(LatLng me, LatLng target, {double mapBearing = 0}) {
  double rad(double d) => d * math.pi / 180;
  final dLng = rad(target.longitude - me.longitude);
  final y = math.sin(dLng) * math.cos(rad(target.latitude));
  final x = math.cos(rad(me.latitude)) * math.sin(rad(target.latitude)) -
      math.sin(rad(me.latitude)) * math.cos(rad(target.latitude)) * math.cos(dLng);
  final brng = math.atan2(y, x) * 180 / math.pi;
  var a = brng - mapBearing;
  while (a > 180) {
    a -= 360;
  }
  while (a <= -180) {
    a += 360;
  }
  return a;
}

PawPlush? pawPlushInReach(LatLng me, List<PawPlush> list, {double radiusM = kPawPlushCatchM}) {
  PawPlush? best;
  double bestD = double.infinity;
  for (final p in list) {
    final d = pawPlushMeters(me.latitude, me.longitude, p.lat, p.lng);
    if (d <= radiusM && d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

/// Résultat d'une tentative de capture.
enum PawPlushCatch { caught, dailyDone, taken, refused, none }

/// 607 — délai avant de retenter la MÊME peluche après un refus du serveur.
const Duration kPlushRetryCooldown = Duration(seconds: 20);

/// 632 — après un échec passager (réseau, 5xx), on retente au bout de 5 s.
const Duration kPlushRetryAfter632 = Duration(seconds: 5);

/// 632 (contrôle ZOE) — au plus 3 relances rapides par peluche ; ensuite le
/// délai normal reprend (une panne serveur durable ne fait pas tourner
/// l'app en boucle toutes les 5 s).
const int kPlushQuickRetryMax632 = 3;

/// 632 — un refus est passager (à retenter vite) quand le serveur n'a pas
/// donné de raison (réseau, délai, 5xx). TOO_FAR / TOO_FAST / WALK_REQUIRED
/// sont des réponses claires. Pure, testée.
bool pawPlushRetryable632({required String code, int? statusCode}) {
  if (statusCode != null && statusCode >= 500) return true;
  return code.isEmpty;
}

/// Détail d'une capture réussie (pour la pastille de confirmation).
class PawPlushWin {
  const PawPlushWin({
    this.points = 20,
    this.golden = false,
    this.collector = false,
    this.streak = 0,
    this.type = 'teddy',
    this.already = false,
    this.premiumDoubled = false,
    this.monthCollector = false,
  });
  final int points;
  final bool golden;
  final bool collector;
  final int streak;
  /// 613 — type de la peluche (nom affiché : « Chiot attrapé ! »).
  final String type;
  /// 613 — capture déjà enregistrée pour moi (réponse précédente perdue) :
  /// on la fête quand même, aucun point recrédité.
  final bool already;
  /// 618 (§A) — gain doublé par Paw Premium (serveur `premiumDoubled`) :
  /// la carte dit « +500 ×2 Premium = 1000 » au lieu de « +1000 » seul.
  final bool premiumDoubled;
  /// 618 (§C) — cette capture complète la collection du mois.
  final bool monthCollector;
}

typedef PawPlushGet = Future<dynamic> Function(String path, Map<String, String> query);
typedef PawPlushPost = Future<dynamic> Function(String path, Map<String, dynamic> body);

/// La couche « peluches » de la carte : liste, rafraîchissement, capture.
/// Les appels réseau sont injectables (tests).
class PawPlushLayer {
  PawPlushLayer({PawPlushGet? get, PawPlushPost? post})
      : _get = get ?? _apiGet,
        _post = post ?? _apiPost;

  final PawPlushGet _get;
  final PawPlushPost _post;

  /// Peluches visibles (vide hors Balade).
  final RxList<PawPlush> items = <PawPlush>[].obs;

  /// Réglage « Mini-peluches » (Calques).
  final RxBool shown = true.obs;

  /// Déjà une capture aujourd'hui : on n'essaie plus d'en attraper.
  /// 611 — miroir observable (pastille « peluche du jour attrapée »).
  final RxBool caughtTodayRx611 = false.obs;
  /// 611 — 2 peluches par jour : attrapées aujourd'hui / maximum du jour
  /// (serveur ≥ 611 ; un ancien serveur = 1 par jour).
  final RxInt caughtTodayCount611 = 0.obs;
  int dailyMax611 = 1;
  bool _caughtToday = false;
  bool get caughtToday => _caughtToday;
  set caughtToday(bool v) {
    _caughtToday = v;
    caughtTodayRx611.value = v;
  }

  /// 607 (BOB/Daniel 02/10) — peluches libres à 5 km, connues même HORS
  /// Balade (le serveur ne donne alors que le nombre, jamais les positions).
  /// Nourrit le rappel « N peluches près de toi ».
  final RxInt nearbyCount = 0.obs;

  /// 607 (bouton PawPoints de la barre de gauche) — peluches attrapées
  /// AUJOURD'HUI (pastille verte ; rien si 0). Lu dans /plush/collection.
  final RxInt caughtTodayCount = 0.obs;

  Future<void> refreshTodayCount({DateTime? now}) async {
    try {
      final res = await _get('/plush/collection', const <String, String>{});
      if (res is! Map) return;
      final today = pawPlushDayKey(now ?? DateTime.now());
      final items = (res['items'] as List?) ?? const [];
      caughtTodayCount.value =
          items.where((it) => it is Map && it['day'] == today).length;
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'pawmap_plush607', error: e, stack: st);
      // Réseau : on garde la dernière valeur.
    }
  }
  LatLng? _hintAt;
  DateTime? _hintTime;
  bool _hintFetching = false;

  /// Hors Balade : redemande le NOMBRE au plus toutes les 5 min, ou après
  /// 1 km de déplacement (ou si [force]).
  Future<void> refreshHint(LatLng me, {bool force = false, DateTime? now}) async {
    if (_hintFetching) return;
    final t = now ?? DateTime.now();
    if (!force &&
        _hintAt != null &&
        _hintTime != null &&
        t.difference(_hintTime!) < const Duration(minutes: 5) &&
        pawPlushMeters(_hintAt!.latitude, _hintAt!.longitude, me.latitude, me.longitude) < 1000) {
      return;
    }
    _hintFetching = true;
    try {
      final res = await _get('/plush/active', <String, String>{
        'lat': me.latitude.toStringAsFixed(6),
        'lng': me.longitude.toStringAsFixed(6),
      });
      if (res is Map) {
        nearbyCount.value = (res['nearbyCount'] as num?)?.toInt() ?? 0;
        _hintAt = me;
        _hintTime = t;
      }
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'pawmap_plush607', error: e, stack: st);
      // Réseau : on garde la dernière valeur (le rappel est facultatif).
    } finally {
      _hintFetching = false;
    }
  }

  /// Dernière réponse du serveur (diagnostic) : Balade vue côté serveur ?
  bool? lastWalkActive;
  String lastError = '';

  LatLng? _lastFetchAt;
  DateTime? _lastFetchTime;
  bool _fetching = false;
  bool _catching = false;
  final Map<String, DateTime> _tried = <String, DateTime>{};

  static Future<dynamic> _apiGet(String path, Map<String, String> q) =>
      Get.find<ApiClient>().get(path, queryParameters: q, requiresAuth: true);
  static Future<dynamic> _apiPost(String path, Map<String, dynamic> b) =>
      Get.find<ApiClient>().post(path, body: b, requiresAuth: true);

  /// Ma Balade s'arrête : plus rien à l'écran.
  void clear() {
    if (items.isNotEmpty) items.clear();
    _lastFetchAt = null;
    _lastFetchTime = null;
  }

  /// Recharge si l'on a bougé de 300 m ou après 60 s (ou si [force]).
  Future<void> refresh(LatLng me, {bool force = false, DateTime? now}) async {
    if (_fetching) return;
    final t = now ?? DateTime.now();
    final last = _lastFetchAt;
    if (!force &&
        last != null &&
        _lastFetchTime != null &&
        t.difference(_lastFetchTime!) < const Duration(seconds: 60) &&
        pawPlushMeters(last.latitude, last.longitude, me.latitude, me.longitude) < 300) {
      return;
    }
    _fetching = true;
    try {
      final res = await _get('/plush/active', <String, String>{
        'lat': me.latitude.toStringAsFixed(6),
        'lng': me.longitude.toStringAsFixed(6),
      });
      if (res is Map) {
        lastWalkActive = res['walkActive'] == true;
        caughtToday = res['caughtToday'] == true;
        dailyMax611 = (res['dailyMax'] as num?)?.toInt() ?? 1;
        caughtTodayCount611.value = (res['caughtTodayCount'] as num?)?.toInt() ??
            (res['caughtToday'] == true ? dailyMax611 : 0);
        if (res['nearbyCount'] is num) {
          nearbyCount.value = (res['nearbyCount'] as num).toInt();
        }
        final list = ((res['plushies'] as List?) ?? const [])
            .map(PawPlush.fromJson)
            .whereType<PawPlush>()
            .toList();
        items.assignAll(list);
        _lastFetchAt = me;
        _lastFetchTime = t;
      }
    } catch (e) {
      // Réseau : on garde la liste affichée (jamais de carte qui se vide).
      lastError = e.toString();
    } finally {
      _fetching = false;
    }
  }

  /// Nouvelle position GPS pendant la Balade : tente la capture d'une
  /// peluche à portée. Renvoie le résultat et les points crédités.
  /// Dernière capture réussie (points, dorée, collection complète…).
  PawPlushWin? lastWin;

  /// 607 — dernier refus du serveur (TOO_FAST, TOO_FAR, WALK_REQUIRED…).
  String lastRefusal = '';
  int? lastRefusalMeters;

  /// 632 (PAM, Daniel 01/11, vidéo 2 : « La peluche n'a pas pu être
  /// attrapée : on réessaie tout seul », jamais attrapée) — le dernier échec
  /// est passager (réseau, serveur qui ne répond pas) : l'écran réessaie
  /// sans attendre un nouveau point GPS (immobile à 20 m, le GPS filtré à
  /// 5 m n'en envoie plus), et la même peluche est retentée après
  /// [kPlushRetryAfter632] au lieu de 20 s.
  bool lastRefusalRetryable = false;

  /// 607 — la peluche la plus proche de [me] et sa distance (m), ou null.
  (PawPlush, double)? nearest(LatLng me) {
    (PawPlush, double)? best;
    for (final p in items) {
      final d = pawPlushMeters(me.latitude, me.longitude, p.lat, p.lng);
      if (best == null || d < best.$2) best = (p, d);
    }
    return best;
  }

  /// 632 — relances rapides déjà faites, par peluche.
  final Map<String, int> _quickRetries632 = <String, int>{};

  /// 632 — échec passager : relance après [kPlushRetryAfter632], au plus
  /// [kPlushQuickRetryMax632] fois ; au-delà, délai normal et pas de relance
  /// automatique de l'écran.
  void _quickRetry632(String id, DateTime t) {
    final n = _quickRetries632[id] ?? 0;
    if (n >= kPlushQuickRetryMax632) {
      lastRefusalRetryable = false;
      return; // _tried[id] = t : délai normal de 20 s
    }
    _quickRetries632[id] = n + 1;
    lastRefusalRetryable = true;
    _tried[id] = t.subtract(kPlushRetryCooldown - kPlushRetryAfter632);
  }

  Future<(PawPlushCatch, int)> onPosition(LatLng me, {DateTime? now, double? accuracy}) async {
    if (_catching || caughtToday || !shown.value) return (PawPlushCatch.none, 0);
    // 611 — rayon + précision du point GPS (20 m au plus, comme le serveur).
    final p = pawPlushInReach(me, items, radiusM: pawPlushReachM(accuracy));
    if (p == null) return (PawPlushCatch.none, 0);
    final t = now ?? DateTime.now();
    final prev = _tried[p.id];
    if (prev != null && t.difference(prev) < kPlushRetryCooldown) {
      return (PawPlushCatch.none, 0);
    }
    _tried[p.id] = t;
    _catching = true;
    lastRefusalRetryable = false; // 632
    try {
      final res = await _post('/plush/${p.id}/catch', <String, dynamic>{
        'lat': me.latitude,
        'lng': me.longitude,
        if (accuracy != null && accuracy > 0) 'accuracy': accuracy, // 611
      });
      items.removeWhere((x) => x.id == p.id);
      _quickRetries632.remove(p.id); // 632
      // 611 — 2 par jour : on continue tant que le maximum n'est pas atteint.
      caughtTodayCount611.value += 1;
      caughtToday = caughtTodayCount611.value >= dailyMax611;
      caughtTodayCount.value += 1; // pastille du bouton PawPoints
      // 613 — « déjà à moi » sans points connus : 0 = la carte n'affiche
      // que le nom de la peluche (jamais un chiffre inventé).
      final bool already = res is Map && res['already'] == true;
      final pts = res is Map ? ((res['points'] as num?)?.toInt() ?? (already ? 0 : 20)) : 20;
      final bonuses = res is Map && res['bonuses'] is List ? res['bonuses'] as List : const [];
      final rp = res is Map && res['plush'] is Map ? res['plush'] as Map : const {};
      lastWin = PawPlushWin(
        points: pts,
        type: (rp['type'] ?? p.type).toString(),
        already: already,
        golden: p.golden,
        collector: bonuses.any((b) => b is Map && b['kind'] == 'collector'),
        streak: res is Map ? ((res['streak'] as num?)?.toInt() ?? 0) : 0,
        premiumDoubled: res is Map && res['premiumDoubled'] == true, // 618
        monthCollector: bonuses.any((b) => b is Map && b['kind'] == 'collector_month'), // 618
      );
      return (PawPlushCatch.caught, pts);
    } on ApiException catch (e) {
      final code = e.details is Map ? (e.details['code'] ?? '').toString() : '';
      if (code == 'DAILY_LIMIT') {
        caughtTodayCount611.value = dailyMax611;
        caughtToday = true;
        return (PawPlushCatch.dailyDone, 0);
      }
      if (code == 'ALREADY_CAUGHT' || code == 'EXPIRED' || code == 'NOT_FOUND') {
        items.removeWhere((x) => x.id == p.id);
        return (PawPlushCatch.taken, 0);
      }
      lastRefusal = code; // 607 — l'écran l'explique (plus d'échec muet)
      lastRefusalMeters = e.details is Map ? (e.details['distanceM'] as num?)?.toInt() : null;
      // 632 — sans code (erreur serveur 5xx, réponse illisible) = passager.
      if (pawPlushRetryable632(code: code, statusCode: e.statusCode)) {
        _quickRetry632(p.id, t);
      }
      return (PawPlushCatch.refused, 0); // trop loin / trop vite / pas en Balade
    } catch (_) {
      // 632 — réseau coupé / délai dépassé : passager, on réessaie vite.
      lastRefusal = '';
      lastRefusalMeters = null;
      _quickRetry632(p.id, t);
      return (PawPlushCatch.refused, 0);
    } finally {
      _catching = false;
    }
  }

  // ── épingles ────────────────────────────────────────────────────────────
  static final Map<String, BitmapDescriptor> _icons = <String, BitmapDescriptor>{};
  static bool _loading = false;

  /// Charge les 10 visuels une fois (5 + 5 dorés, variante selon la densité).
  static Future<void> preloadIcons(BuildContext context) async {
    if (iconsReady || _loading) return;
    _loading = true;
    try {
      // 607 (mesuré au simulateur, 02/10) — avec BitmapDescriptor.asset, les
      // 3 peluches étaient remises à la carte (journal) mais JAMAIS
      // dessinées sur iOS. On passe par des octets PNG (comme toutes les
      // autres épingles de la carte, qui s'affichent) : la version 3× du
      // dessin, affichée à 44 dp (50 pour la dorée).
      // 667 — peluche entière 72 dp (dorée 80), image RÉDUITE une fois à la
      // taille exacte de l'écran (texture légère, gardée en cache).
      final double dpr =
          (MediaQuery.maybeDevicePixelRatioOf(context) ?? 3.0).clamp(1.0, 3.0).toDouble();
      for (final t in kPawPlushTypes) {
        _icons[t] = BitmapDescriptor.bytes(
            await _pinPng667(await _png(t, false), (kPawPlushPinDp667 * dpr).round()),
            width: kPawPlushPinDp667);
        _icons['${t}_gold'] = BitmapDescriptor.bytes(
            await _pinPng667(await _png(t, true), (kPawPlushGoldPinDp667 * dpr).round()),
            width: kPawPlushGoldPinDp667);
      }
    } catch (e) {
      // Visuel indisponible : la peluche n'est pas posée (jamais d'épingle Google).
      debugPrint('[plush607] visuels non chargés : $e');
    } finally {
      _loading = false;
      // 607 — la carte se redessine quand les visuels sont prêts (avant : un
      // booléen statique, lu par personne → peluches jamais posées tant que
      // rien d'autre ne reconstruisait la carte).
      iconsReadyRx.value = iconsReady;
    }
  }

  static Future<Uint8List> _png(String type, bool golden) async {
    final name = pawPlushAsset(type, golden: golden).split('/').last;
    final data = await rootBundle.load('assets/images/3.0x/$name');
    return data.buffer.asUint8List();
  }

  /// 667 — réduit le PNG à [px] de large (une fois) ; en cas d'échec, l'image
  /// d'origine (affichée à la même taille par la carte).
  static Future<Uint8List> _pinPng667(Uint8List src, int px) async {
    try {
      final codec = await ui.instantiateImageCodec(src, targetWidth: px, targetHeight: px);
      final frame = await codec.getNextFrame();
      final data = await frame.image.toByteData(format: ui.ImageByteFormat.png);
      frame.image.dispose();
      return data == null ? src : data.buffer.asUint8List();
    } catch (_) {
      return src;
    }
  }

  static final RxBool iconsReadyRx = false.obs;
  static bool get iconsReady => _icons.length == kPawPlushTypes.length * 2;

  /// Marqueurs à poser (aucun si le réglage est éteint ou les visuels absents).
  /// 667 — [onTap] : la petite carte claire (nom, distance, « Y aller ») ;
  /// sans [onTap], l'ancienne bulle Google (titre + règle des 30 m).
  Set<Marker> markers({
    required String Function(String key) tr,
    void Function(PawPlush p)? onTap,
  }) {
    if (!shown.value || items.isEmpty || !iconsReady) return const <Marker>{};
    return <Marker>{
      for (final p in items)
        Marker(
          markerId: MarkerId('plush_${p.id}'),
          position: p.position,
          icon: _icons[p.golden ? '${p.type}_gold' : p.type] ?? _icons['teddy']!,
          anchor: kPawPlushAnchor667,
          zIndexInt: kPawPlushZ667,
          consumeTapEvents: onTap != null,
          onTap: onTap == null ? null : () => onTap(p),
          infoWindow: onTap != null
              ? InfoWindow.noText
              : InfoWindow(title: tr('plush607_marker_title'), snippet: pawUnitsText657(tr('plush607_marker_hint'))),
        ),
    };
  }
}

/// Section « Ma collection de peluches » de la page PawPoints (3 rôles).
// ─── 607 (BOB/Daniel 02/10) — rappel « N peluches près de toi » ──────────

/// Clé GetStorage : jour local (AAAA-MM-JJ) où le rappel a été refermé.
const String kPawPlushHintClosedKey = 'plush607_hint_closed_day';

String pawPlushDayKey(DateTime d) =>
    '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

/// Refermé aujourd'hui ? (ne revient pas avant le lendemain).
bool pawPlushHintClosedToday({GetStorage? box, DateTime? now}) {
  try {
    final v = (box ?? GetStorage()).read(kPawPlushHintClosedKey);
    return v is String && v == pawPlushDayKey(now ?? DateTime.now());
  } catch (_) {
    return false;
  }
}

void pawPlushHintClose({GetStorage? box, DateTime? now}) {
  try {
    (box ?? GetStorage()).write(kPawPlushHintClosedKey, pawPlushDayKey(now ?? DateTime.now()));
  } catch (_) {/* stockage indisponible : rappel refermé pour la session */}
}

/// Le rappel s'affiche-t-il ? Rien en Balade, rien si N = 0, rien si la
/// couche est éteinte, rien si refermé aujourd'hui.
bool pawPlushHintVisible({
  required bool loggedIn,
  required bool walking,
  required bool layerShown,
  required int count,
  required bool closedToday,
}) =>
    loggedIn && !walking && layerShown && count > 0 && !closedToday;

/// Rappel posé à côté du bouton Balade, hors Balade seulement.
/// 667 (Daniel 15/12 : « améliore les peluches ») — plus visible et joyeux :
/// les visages des peluches, la phrase, et un vrai bouton « Démarrer ma
/// balade » qui ouvre le lancement EXISTANT (la feuille Balade, [onTap]).
/// La croix = plus rien jusqu'à demain. Une entrée douce, une seule fois
/// (« Réduire les animations » = aucune) ; rien ne bouge ensuite.
class PawPlushHint extends StatelessWidget {
  const PawPlushHint({
    super.key,
    required this.count,
    required this.accent,
    required this.onTap,
    required this.onClose,
    this.dark = false,
    this.maxWidth = 230,
  });

  final int count;
  final Color accent;
  final VoidCallback onTap;
  final VoidCallback onClose;
  final bool dark;
  final double maxWidth;

  @override
  Widget build(BuildContext context) {
    final text = count == 1
        ? 'plush607_hint_one'.tr
        : 'plush607_hint'.trParams(<String, String>{'count': '$count'});
    final bg = dark ? const Color(0xFF351207) : const Color(0xFFFFFAF1);
    final ink = dark ? const Color(0xFFFFEDE1) : const Color(0xFF210702);
    final bool reduce = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final card = ConstrainedBox(
      constraints: BoxConstraints(maxWidth: maxWidth),
      child: Material(
        key: const ValueKey<String>('pawmap_plush_hint'),
        color: Colors.transparent,
        child: Container(
          decoration: BoxDecoration(
            color: bg,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: kPawPlushRose667.withValues(alpha: dark ? 0.8 : 0.6), width: 1.4),
            boxShadow: [
              BoxShadow(color: kPawPlushRose667.withValues(alpha: 0.26), blurRadius: 16, offset: const Offset(0, 6)),
            ],
          ),
          child: InkWell(
            borderRadius: BorderRadius.circular(18),
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(10, 6, 4, 10),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Padding(
                        padding: const EdgeInsets.only(top: 2),
                        // 3 visages = 2 × la taille : ils tiennent à côté
                        // de la croix, même dans le rappel le plus étroit.
                        child: PawPlushFaces667(
                            count: count, size: ((maxWidth - 58) / 2).clamp(36.0, 56.0).toDouble()),
                      ),
                      const Spacer(),
                      Semantics(
                        button: true,
                        label: 'plush607_hint_close'.tr,
                        child: InkWell(
                          key: const ValueKey<String>('pawmap_plush_hint_close'),
                          customBorder: const CircleBorder(),
                          onTap: onClose,
                          child: SizedBox(
                            width: 36,
                            height: 36,
                            child: Center(
                              child: Container(
                                width: 22,
                                height: 22,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: AppColors.softTint(kPawPlushRose667, dark ? 0.35 : 0.14),
                                ),
                                child: Icon(Icons.close_rounded, size: 14,
                                    color: dark ? Colors.white : kPawPlushRoseDark667),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: Text(
                      text,
                      style: GoogleFonts.poppins(
                        fontSize: 12.5,
                        height: 1.28,
                        fontWeight: FontWeight.w700,
                        color: ink,
                      ),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: KeyedSubtree(
                      key: const ValueKey<String>('pawmap_plush_hint_open'),
                      child: PawButton(
                        label: 'pm605_live_start'.tr,
                        icon: Icons.directions_walk_rounded,
                        color: accent,
                        compact: true,
                        onTap: onTap,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
    if (reduce) return card;
    return TweenAnimationBuilder<double>(
      tween: Tween<double>(begin: 0.86, end: 1),
      duration: const Duration(milliseconds: 320),
      curve: Curves.easeOutBack,
      builder: (_, v, child) =>
          Transform.scale(scale: v, alignment: Alignment.centerRight, child: child),
      child: card,
    );
  }
}

/// 607 — « Peluche la plus proche · 350 m » (pendant la Balade).
class PawNearestPlushPill extends StatelessWidget {
  const PawNearestPlushPill({
    super.key,
    required this.type,
    required this.golden,
    required this.label,
    required this.onTap,
    this.semantics,
    this.arrowDeg,
    this.progress,
  });
  /// 611 — « 1/2 » : peluches du jour déjà attrapées (null = rien).
  final String? progress;
  final String type;
  final bool golden;
  final String label;
  final String? semantics;
  final VoidCallback onTap;
  /// 611 — flèche vers la peluche (voir [pawPlushArrowDeg]) ; null = aucune.
  final double? arrowDeg;

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Semantics(
      button: true,
      label: semantics ?? label,
      child: Material(
      color: Colors.transparent,
      child: InkWell(
        key: const ValueKey<String>('pawmap_nearest_plush'),
        borderRadius: BorderRadius.circular(18),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.fromLTRB(4, 3, 10, 3),
          decoration: BoxDecoration(
            color: (dark ? const Color(0xFF351207) : const Color(0xFFFFFAF1)).withValues(alpha: 0.96),
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: const Color(0xFFE02F68).withValues(alpha: 0.55), width: 1.2),
            boxShadow: [
              BoxShadow(color: const Color(0xFFE02F68).withValues(alpha: 0.22), blurRadius: 10, offset: const Offset(0, 3)),
            ],
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Image.asset(pawPlushAsset(type, golden: golden), width: 32, height: 32),
              const SizedBox(width: 6),
              Text(
                label,
                style: GoogleFonts.poppins(
                  fontSize: 11.5,
                  fontWeight: FontWeight.w700,
                  color: dark ? const Color(0xFFFFEDE1) : const Color(0xFF210702),
                ),
              ),
              if (progress != null) ...[
                const SizedBox(width: 6),
                Text(
                  'plush611_progress'.trParams({
                    'n': progress!.split('/').first,
                    'max': progress!.split('/').last,
                  }),
                  key: const ValueKey<String>('pawmap_plush_progress'),
                  style: GoogleFonts.poppins(fontSize: 10.5, fontWeight: FontWeight.w700, color: const Color(0xFF077A38)),
                ),
              ],
              if (arrowDeg != null) ...[
                const SizedBox(width: 4),
                Semantics(
                  label: 'plush611_arrow'.tr,
                  child: Transform.rotate(
                    key: const ValueKey<String>('pawmap_plush_arrow'),
                    angle: arrowDeg! * math.pi / 180,
                    child: const Icon(Icons.navigation_rounded, size: 17, color: Color(0xFFE02F68)),
                  ),
                ),
              ],
              const SizedBox(width: 2),
              const Icon(Icons.chevron_right_rounded, size: 16, color: Color(0xFFE02F68)),
            ],
          ),
        ),
      ),
    ),
    );
  }
}

/// 611 — Balade après la peluche du jour : on le DIT (avant : les peluches
/// restaient à l'écran, impossibles à prendre, et rien ne s'expliquait).
class PawPlushDonePill extends StatelessWidget {
  const PawPlushDonePill({super.key});

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      key: const ValueKey<String>('pawmap_plush_done'),
      padding: const EdgeInsets.fromLTRB(4, 3, 10, 3),
      decoration: BoxDecoration(
        color: dark ? const Color(0xFF351207) : const Color(0xFFFFF6F8),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: const Color(0xFF078A3C), width: 1.2),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(Icons.check_circle_rounded, size: 20, color: Color(0xFF078A3C)),
          const SizedBox(width: 6),
          Flexible(
            child: Text(
              'plush611_done_today'.tr,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: GoogleFonts.poppins(
                fontSize: 11.5,
                fontWeight: FontWeight.w700,
                color: dark ? const Color(0xFFFFEDE1) : const Color(0xFF210702),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// 607 — pastille verte du bouton PawPoints : peluches attrapées aujourd'hui
/// (même dessin que le site : vert promeneur, liseré blanc).
class PawPlushTodayBadge extends StatelessWidget {
  const PawPlushTodayBadge({super.key, required this.count});
  final int count;

  @override
  Widget build(BuildContext context) => Container(
        key: const ValueKey<String>('pawpoints_today_badge'),
        constraints: const BoxConstraints(minWidth: 18, minHeight: 18),
        padding: const EdgeInsets.symmetric(horizontal: 4),
        decoration: BoxDecoration(
          color: const Color(0xFF078A3C),
          borderRadius: BorderRadius.circular(9),
          border: Border.all(color: Colors.white, width: 2),
        ),
        alignment: Alignment.center,
        child: Text(
          '$count',
          style: GoogleFonts.poppins(
            fontSize: 10.5,
            height: 1.1,
            fontWeight: FontWeight.w800,
            color: Colors.white,
          ),
        ),
      );
}

class PawPlushCollectionSection extends StatefulWidget {
  const PawPlushCollectionSection({super.key, this.load, this.now});

  /// Lecture de /plush/collection (injectable pour les tests).
  final Future<dynamic> Function()? load;
  /// 618 — horloge injectable (tests du compte à rebours).
  final DateTime Function()? now;

  @override
  State<PawPlushCollectionSection> createState() => _PawPlushCollectionSectionState();
}

class _PawPlushCollectionSectionState extends State<PawPlushCollectionSection> {
  Map<String, int> _counts = const {};
  int _total = 0;
  int _golden = 0;
  int _streak = 0;
  bool _collector = false;
  bool _ready = false;
  PawMonthly618? _monthly; // 618 — collection du mois (null = ancien serveur)
  List<Map<String, dynamic>> _monthBadges = const []; // 618 — mois déjà gagnés
  Map<String, List<String>> _album = const {}; // 618 — 'YYYY-MM' → types (thème)
  Map<String, String> _albumTheme = const {};
  Set<String> _goldenTypes = const {}; // 667 — types dont une DORÉE a été attrapée

  @override
  void initState() {
    super.initState();
    unawaited(_read());
  }

  Future<void> _read() async {
    try {
      final lang = Get.locale?.languageCode ?? 'fr';
      final res = await (widget.load ??
          () => Get.find<ApiClient>().get('/plush/collection',
              queryParameters: <String, String>{'lang': lang}, requiresAuth: true))();
      if (!mounted) return;
      if (res is Map) {
        final c = res['counts'];
        setState(() {
          _counts = c is Map
              ? {for (final e in c.entries) e.key.toString(): (e.value as num?)?.toInt() ?? 0}
              : const {};
          _total = (res['total'] as num?)?.toInt() ?? 0;
          _golden = (res['golden'] as num?)?.toInt() ?? 0;
          _streak = (res['streak'] as num?)?.toInt() ?? 0;
          _collector = res['badges'] is List && (res['badges'] as List).contains('collector');
          // 618 — collection du mois + badges des mois gagnés + album par mois.
          _monthly = PawMonthly618.fromJson(res['monthly'], lang: Get.locale?.languageCode);
          _monthBadges = (res['monthlyBadges'] as List? ?? const [])
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList();
          final album = <String, List<String>>{};
          final albumTheme = <String, String>{};
          _goldenTypes = <String>{
            for (final it in (res['items'] as List? ?? const []).whereType<Map>())
              if (it['golden'] == true && kPawPlushTypes.contains(it['type'])) it['type'].toString(),
          };
          for (final it in (res['items'] as List? ?? const []).whereType<Map>()) {
            final th = (it['theme'] ?? '').toString();
            final mk = (it['month'] ?? '').toString();
            if (th.isEmpty || pawMonthOfKey618(mk) == null) continue; // octobre : pas de thème
            final t = (it['type'] ?? '').toString();
            final l = album.putIfAbsent(mk, () => <String>[]);
            if (kPawPlushTypes.contains(t) && !l.contains(t)) l.add(t);
            albumTheme[mk] = th;
          }
          _album = album;
          _albumTheme = albumTheme;
          _ready = true;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _ready = true);
    }
  }

  static const Color _rose = Color(0xFFE02F68);

  @override
  Widget build(BuildContext context) {
    final ink = AppColors.textPrimary(context);
    final sub = AppColors.textSecondary(context);
    return Container(
      key: const ValueKey<String>('plush607_collection'),
      padding: EdgeInsets.all(14.w),
      decoration: BoxDecoration(
        color: AppColors.card(context),
        borderRadius: BorderRadius.circular(18.r),
        border: Border.all(color: _rose.withValues(alpha: 0.55), width: 1.4),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(children: [
            Expanded(
              child: Text('plush607_collection_title'.tr,
                  style: TextStyle(fontSize: 16.sp, fontWeight: FontWeight.w800, color: ink)),
            ),
            if (_ready)
              Text('plush607_total'.trParams({'count': '$_total'}),
                  style: TextStyle(fontSize: 12.sp, fontWeight: FontWeight.w700, color: D667.onTint(context, _rose))),
          ]),
          SizedBox(height: 3.h),
          Text(_ready && _total == 0 ? 'plush607_collection_empty'.tr : 'plush607_collection_sub'.tr,
              style: TextStyle(fontSize: 12.sp, color: sub)),
          if (_collector || _golden > 0 || _streak > 1) ...[
            SizedBox(height: 8.h),
            Wrap(spacing: 6.w, runSpacing: 6.h, children: [
              if (_collector)
                _chip('plush607_collector_badge'.tr, const Color(0xFFC57200),
                    icon: Icons.emoji_events_rounded,
                    key: const ValueKey<String>('plush607_badge_collector')),
              if (_golden > 0)
                _chip('plush607_golden_count'.trParams({'count': '$_golden'}), const Color(0xFFC57200),
                    icon: Icons.auto_awesome_rounded),
              if (_streak > 1)
                _chip('plush607_streak'.trParams({'days': '$_streak'}), _rose,
                    icon: Icons.local_fire_department_rounded),
            ]),
          ],
          SizedBox(height: 12.h),
          // 667 — grandes cartes : en couleur une fois attrapée (« ×N »),
          // silhouette « À trouver » sinon, carte dorée si une dorée a été
          // attrapée. Grille fixe (3 + 2), jamais de défilement horizontal.
          PawPlushCards667(counts: _counts, goldenTypes: _goldenTypes),
          SizedBox(height: 10.h),
          Text('plush607_rules'.tr, style: TextStyle(fontSize: 10.5.sp, color: sub, height: 1.3)),
          ..._month618(context),
        ],
      ),
    );
  }

  /// 618 (§C) — fin de collection, collection du mois, badges, album.
  List<Widget> _month618(BuildContext context) {
    if (!_ready) return const <Widget>[];
    final now = widget.now?.call() ?? DateTime.now();
    final bool originComplete =
        _collector || kPawPlushTypes.every((t) => (_counts[t] ?? 0) > 0);
    final done = pawCollectionDoneMessage618(
        originComplete: originComplete, monthly: _monthly, now: now);
    final sub = AppColors.textSecondary(context);
    return <Widget>[
      if (done.isNotEmpty) ...[
        SizedBox(height: 12.h),
        PawCollectionDoneBanner618(text: done, color: _monthly?.color ?? _rose),
      ],
      if (_monthly != null) ...[
        SizedBox(height: 12.h),
        PawMonthlyCard618(monthly: _monthly!, now: now),
      ],
      if (_monthBadges.isNotEmpty) ...[
        SizedBox(height: 10.h),
        Wrap(spacing: 6.w, runSpacing: 6.h, children: [
          for (final b in _monthBadges)
            _chip((b['badgeLabel'] ?? b['key'] ?? '').toString(),
                Color.lerp(kPawMonthThemeColors618[(b['theme'] ?? '').toString()] ?? _rose, Colors.black, 0.15)!,
                icon: Icons.military_tech_rounded,
                key: ValueKey<String>('month618_badge_${b['key']}')),
        ]),
      ],
      if (_album.isNotEmpty) ...[
        SizedBox(height: 12.h),
        Text('month618_album'.tr,
            style: TextStyle(fontSize: 12.5.sp, fontWeight: FontWeight.w800, color: AppColors.textPrimary(context))),
        SizedBox(height: 6.h),
        for (final mk in (_album.keys.toList()..sort((a, b) => b.compareTo(a))))
          Padding(
            key: ValueKey<String>('month618_album_$mk'),
            padding: EdgeInsets.only(bottom: 6.h),
            child: Row(children: [
              SizedBox(
                width: 92.w,
                child: Text('${pawMonthName618(pawMonthOfKey618(mk)!)} ${mk.substring(0, 4)}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 11.sp, fontWeight: FontWeight.w700, color: sub)),
              ),
              for (final t in _album[mk]!)
                Padding(
                  padding: EdgeInsets.only(right: 4.w),
                  child: PawThemedPlush618(
                    type: t,
                    theme: _albumTheme[mk] ?? '',
                    color: kPawMonthThemeColors618[_albumTheme[mk]] ?? _rose,
                    size: 40.w,
                  ),
                ),
            ]),
          ),
      ],
    ];
  }

  /// 657 — pastille : icône du kit (plus d'émoji) + texte.
  Widget _chip(String text, Color c, {IconData? icon, Key? key}) => Container(
        key: key,
        padding: EdgeInsets.symmetric(horizontal: 9.w, vertical: 4.h),
        decoration: BoxDecoration(
          color: c,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          if (icon != null) ...[
            Icon(icon, size: 12.sp, color: Colors.white),
            SizedBox(width: 4.w),
          ],
          Flexible(
            child: Text(text,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(fontSize: 11.sp, fontWeight: FontWeight.w800, color: Colors.white)),
          ),
        ]),
      );
}
