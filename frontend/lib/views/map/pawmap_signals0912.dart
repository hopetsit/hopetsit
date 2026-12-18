// 09/12/2026 (PAM, lot G — cahier Opetit §4) — DEUX SIGNAUX DE LA PAWMAP.
//
// A. Gardien / promeneur — « Nouvelle promenade près de toi · Voir ».
//    Source : `GET /pawsignals0912/new-requests` = les annonces dont le SERVEUR a
//    prévenu la personne (registre des alertes `new_request_nearby` /
//    `new_request_for_you` : même rayon, même ville, mêmes services que la
//    notification). Aucune règle de zone n'est recalculée dans l'app.
//    Arrivée en direct : la notification `new_request_*` insérée par
//    `NotificationsController` (prise `notification.new`) relance la lecture.
//    · bandeau temporaire NON modal, posé entre les deux barres sous l'en-tête :
//      UNE fois par annonce (mémorisé sur l'appareil), refermable, regroupé
//      (« 3 nouvelles annonces près de toi ») ;
//    · pastille « Nouveau » sur la bulle de l'annonce (24 h, jusqu'à ce qu'on
//      l'ouvre) ;
//    · un appui : 1 annonce → la carte va sur sa bulle et l'ouvre (carte focus
//      → fiche → « Proposer mes services ») ; plusieurs → la liste de ces
//      annonces seulement.
//
// B. Propriétaire — candidats autour de MON annonce sélectionnée.
//    Source : `GET /pawsignals0912/posts/:id/candidates` (réservé au
//    propriétaire ; position floutée ~1 km comme la couche monde).
//    · rond à la couleur du rôle (bleu gardien, vert promeneur) + petite coche
//      ROSE, statique ; regroupé quand deux ronds se touchent ;
//    · légende « Candidat à mon annonce », filtre « Candidats (n) » (n'affiche
//      plus que mes annonces, moi et mes candidats), accès à la liste (les
//      candidats sans position y sont) ;
//    · appui = fiche compacte : rôle, état de la candidature, « Voir le
//      profil », « Voir la candidature ».
//
// 663 (PAM, 12/12/2026 — essai de Daniel : « sur la PawMap j'avais aucun signal
// d'annonce ») — le signal A ne dépend plus du SEUL registre des alertes : l'app
// demande aussi (`open=1`) les demandes OUVERTES publiées depuis 24 h à portée
// de la personne (limite de candidature, 250 km par défaut), mesurées depuis la
// position du téléphone quand elle est connue. Un compte jamais prévenu (push
// coupé, alerte limitée à 100 km, compte de l'équipe) a donc quand même son
// bandeau et sa pastille « Nouveau ». Ancien serveur : `open` est ignoré,
// comportement du 09/12.
//
// ⚠️ Règle PawMap : `markerKey` entre dans la clé de `_getMarkersFromCache()` et
// `rev` est lu par l'Obx de la carte (paw_map_screen.dart).
import 'package:hopetsit/utils/units657.dart';
import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';

import '../../controllers/notifications_controller.dart';
import '../../models/nearby_request_model.dart'; // 663 (D3)
import '../../utils/slot_display663.dart'; // 663 (D3) — créneau unique d'une promenade
import '../../utils/ux651.dart' show MyApplication651; // 663 (D3)
import '../../data/network/api_client.dart';
import '../../models/app_notification_model.dart';
import '../../utils/bottom_inset.dart';
import '../../utils/pawmap_theme.dart';
import '../../widgets/net_image620.dart';
import '../../widgets/paw_button_kit.dart';
import 'widgets/paw_rail_button.dart' show PawPressable;
import 'widgets/pawmap_overlap607.dart' show pawMercatorPx;
import 'widgets/pawmap_pins.dart';

// ── Modèles ────────────────────────────────────────────────────────────────

/// Une annonce dont le serveur m'a prévenu.
class PawNewReq0912 {
  const PawNewReq0912({
    required this.postId,
    required this.alertedAt,
    this.serviceTypes = const <String>[],
    this.lat,
    this.lng,
  });

  final String postId;
  final DateTime? alertedAt;
  final List<String> serviceTypes;
  final double? lat;
  final double? lng;

  bool get walking => serviceTypes.contains('dog_walking');

  factory PawNewReq0912.fromJson(Map<String, dynamic> j) => PawNewReq0912(
        postId: (j['postId'] ?? '').toString(),
        alertedAt: DateTime.tryParse((j['alertedAt'] ?? '').toString()),
        serviceTypes: ((j['serviceTypes'] as List?) ?? const [])
            .map((e) => e.toString())
            .toList(),
        lat: (j['lat'] as num?)?.toDouble(),
        lng: (j['lng'] as num?)?.toDouble(),
      );
}

/// Un candidat à mon annonce (position floutée, ou absente).
class PawCand0912 {
  const PawCand0912({
    required this.applicationId,
    required this.role,
    required this.providerId,
    required this.name,
    this.avatar = '',
    this.status = 'pending',
    this.lat,
    this.lng,
  });

  final String applicationId;
  final String role; // sitter | walker
  final String providerId;
  final String name;
  final String avatar;
  final String status; // pending | accepted
  final double? lat;
  final double? lng;

  bool get hasPos => lat != null && lng != null;
  bool get accepted => status == 'accepted';

  factory PawCand0912.fromJson(Map<String, dynamic> j) {
    final loc = j['location'];
    double? d(Object? v) => v is num ? v.toDouble() : null;
    return PawCand0912(
      applicationId: (j['applicationId'] ?? '').toString(),
      role: (j['role'] ?? 'sitter').toString() == 'walker' ? 'walker' : 'sitter',
      providerId: (j['providerId'] ?? '').toString(),
      name: (j['name'] ?? '').toString(),
      avatar: (j['avatar'] ?? '').toString(),
      status: (j['status'] ?? 'pending').toString() == 'accepted' ? 'accepted' : 'pending',
      lat: loc is Map ? d(loc['lat']) : null,
      lng: loc is Map ? d(loc['lng']) : null,
    );
  }
}

// ── Mémoire de l'appareil (bandeau déjà montré, annonce déjà ouverte) ──────

abstract class PawSigStore0912 {
  Map<String, int> read(String key);
  void write(String key, Map<String, int> v);
}

class PawSigGetStorage0912 implements PawSigStore0912 {
  @override
  Map<String, int> read(String key) {
    try {
      final raw = GetStorage().read(key);
      if (raw is Map) {
        return raw.map((k, v) => MapEntry(k.toString(), v is int ? v : 0));
      }
    } catch (_) {/* stockage indisponible : rien de mémorisé */}
    return <String, int>{};
  }

  @override
  void write(String key, Map<String, int> v) {
    try {
      GetStorage().write(key, v);
    } catch (_) {/* stockage plein : sans importance */}
  }
}

class PawSigMemoryStore0912 implements PawSigStore0912 {
  final Map<String, Map<String, int>> data = <String, Map<String, int>>{};
  @override
  Map<String, int> read(String key) => Map<String, int>.from(data[key] ?? const {});
  @override
  void write(String key, Map<String, int> v) => data[key] = Map<String, int>.from(v);
}

// ── Regroupement des ronds de candidats (pur, testé) ───────────────────────

/// Candidats AVEC position regroupés quand leurs ronds se touchent au zoom
/// [zoom] (centres à moins de [px] points). Ordre stable.
List<List<PawCand0912>> pawCandClusters0912(List<PawCand0912> cands, double zoom,
    {double px = 38}) {
  final pts = <PawCand0912, Offset>{
    for (final c in cands)
      if (c.hasPos) c: pawMercatorPx(c.lat!, c.lng!, zoom),
  };
  final groups = <List<PawCand0912>>[];
  final centers = <Offset>[];
  for (final c in pts.keys) {
    final p = pts[c]!;
    var placed = false;
    for (var i = 0; i < groups.length; i++) {
      if ((centers[i] - p).distance < px) {
        groups[i].add(c);
        final n = groups[i].length;
        centers[i] = Offset((centers[i].dx * (n - 1) + p.dx) / n,
            (centers[i].dy * (n - 1) + p.dy) / n);
        placed = true;
        break;
      }
    }
    if (!placed) {
      groups.add(<PawCand0912>[c]);
      centers.add(p);
    }
  }
  return groups;
}

/// 663 — paramètres de `GET /pawsignals0912/new-requests` : fenêtre de 24 h,
/// demandes ouvertes à portée comprises (`open=1`), position du téléphone si
/// elle est connue et valide. Pure.
Map<String, dynamic> newRequestsQuery663(({double lat, double lng})? phone) {
  final q = <String, dynamic>{'hours': '24', 'open': '1'};
  if (phone != null &&
      phone.lat.abs() <= 90 &&
      phone.lng.abs() <= 180 &&
      !(phone.lat == 0 && phone.lng == 0)) {
    q['lat'] = phone.lat.toString();
    q['lng'] = phone.lng.toString();
  }
  return q;
}

// ── Le contrôleur des deux signaux ─────────────────────────────────────────

class PawSignals0912 {
  PawSignals0912({
    required this.role,
    this.position,
    PawSigStore0912? store,
    Future<dynamic> Function(String path, Map<String, dynamic>? query)? fetch,
    DateTime Function()? now,
  })  : _store = store ?? PawSigGetStorage0912(),
        _fetch = fetch ?? _apiFetch,
        _now = now ?? DateTime.now;

  /// Rôle ACTIF du spectateur (lu à chaque appel : un changement de rôle
  /// reconstruit l'écran, mais on reste prudent).
  final String Function() role;

  /// 663 — position du téléphone si elle est connue (null sinon) : le serveur
  /// mesure « près de toi » depuis là, sinon depuis la position de profil.
  final ({double lat, double lng})? Function()? position;
  final PawSigStore0912 _store;
  final Future<dynamic> Function(String path, Map<String, dynamic>? query) _fetch;
  final DateTime Function() _now;

  static const String kBannerKey = 'pawsig0912_banner_shown';
  static const String kOpenedKey = 'pawsig0912_opened';
  static const Duration kNewFor = Duration(hours: 24);
  static const Duration kBannerFor = Duration(seconds: 12);

  /// Change dès qu'un marqueur ou un bandeau doit être redessiné.
  final RxInt rev = 0.obs;

  bool get _provider => role() == 'sitter' || role() == 'walker';
  bool get _owner => role() == 'owner';

  // ── A. nouvelles annonces ────────────────────────────────────────────────
  final Map<String, PawNewReq0912> _fresh = <String, PawNewReq0912>{};
  final RxList<String> bannerIds = <String>[].obs;
  Timer? _bannerTimer;
  Worker? _notifWorker;
  int _seenNotifs = -1;
  String _lastNotifId = '';
  bool _loadingNew = false;

  /// Appelé quand une annonce vient d'arriver (la carte recharge ses bulles).
  VoidCallback? onNewArrived;

  static Future<dynamic> _apiFetch(String path, Map<String, dynamic>? q) async {
    if (!Get.isRegistered<ApiClient>()) return null;
    return Get.find<ApiClient>().get(path, queryParameters: q, requiresAuth: true);
  }

  Map<String, int> _prune(Map<String, int> m, Duration keep) {
    final cut = _now().subtract(keep).millisecondsSinceEpoch;
    m.removeWhere((_, t) => t < cut);
    return m;
  }

  /// Annonces du serveur → nouveautés. Le bandeau ne reprend QUE les annonces
  /// jamais annoncées sur cet appareil (une fois par annonce).
  void ingestNew(List<PawNewReq0912> list) {
    if (!_provider) return;
    final now = _now();
    final opened = _prune(_store.read(kOpenedKey), const Duration(days: 14));
    final shown = _prune(_store.read(kBannerKey), const Duration(days: 14));
    _fresh
      ..clear()
      ..addEntries(list
          .where((r) =>
              r.postId.isNotEmpty &&
              r.alertedAt != null &&
              now.difference(r.alertedAt!) <= kNewFor &&
              !opened.containsKey(r.postId))
          .map((r) => MapEntry(r.postId, r)));
    final toShow = _fresh.keys.where((id) => !shown.containsKey(id)).toList();
    if (toShow.isNotEmpty) {
      final merged = <String>{...bannerIds, ...toShow}.toList();
      for (final id in toShow) {
        shown[id] = now.millisecondsSinceEpoch;
      }
      _store.write(kBannerKey, shown);
      bannerIds.assignAll(merged);
      _armBannerTimer();
    }
    rev.value++;
  }

  void _armBannerTimer() {
    _bannerTimer?.cancel();
    _bannerTimer = Timer(kBannerFor, () => closeBanner());
  }

  /// Ferme le bandeau (×, appui, minuterie). Les annonces restent « Nouveau ».
  void closeBanner() {
    _bannerTimer?.cancel();
    if (bannerIds.isEmpty) return;
    bannerIds.clear();
    rev.value++;
  }

  List<PawNewReq0912> get bannerItems =>
      [for (final id in bannerIds) if (_fresh[id] != null) _fresh[id]!];

  /// Texte du bandeau : 1 promenade / 1 garde / « N nouvelles annonces ».
  String bannerText() {
    final items = bannerItems;
    final n = items.isEmpty ? bannerIds.length : items.length;
    if (n > 1) return 'ps0912_new_many'.tr.replaceAll('{n}', '$n');
    final walk = items.isNotEmpty ? items.first.walking : role() == 'walker';
    return (walk ? 'ps0912_new_walk' : 'ps0912_new_sit').tr;
  }

  /// Icône du bandeau : promenade si toutes les annonces sont des promenades.
  bool get bannerWalking {
    final items = bannerItems;
    return items.isEmpty ? role() == 'walker' : items.every((r) => r.walking);
  }

  bool isNew(String postId) => _provider && _fresh.containsKey(postId);

  PawNewReq0912? freshOf(String postId) => _fresh[postId];

  /// Pastille de la bulle d'un groupe de demandes (null = pas nouvelle).
  String? newLabelFor(Iterable<String> postIds) =>
      postIds.any(isNew) ? 'ps0912_new_badge'.tr : null;

  /// L'annonce a été ouverte : plus de « Nouveau » ni de bandeau.
  void markOpened(Iterable<String> postIds) {
    final ids = postIds.where((id) => _fresh.containsKey(id) || bannerIds.contains(id)).toList();
    if (ids.isEmpty) return;
    final opened = _store.read(kOpenedKey);
    final t = _now().millisecondsSinceEpoch;
    for (final id in ids) {
      opened[id] = t;
      _fresh.remove(id);
    }
    _store.write(kOpenedKey, opened);
    bannerIds.removeWhere(ids.contains);
    rev.value++;
  }

  Future<void> refreshNew() async {
    if (!_provider || _loadingNew) return;
    _loadingNew = true;
    try {
      final res = await _fetch('/pawsignals0912/new-requests', newRequestsQuery663(position?.call()));
      final list = (res is Map ? res['requests'] : null) as List? ?? const [];
      ingestNew([
        for (final j in list)
          if (j is Map) PawNewReq0912.fromJson(Map<String, dynamic>.from(j)),
      ]);
    } catch (_) {
      // hors ligne / ancien serveur (404) : aucun signal, la carte reste comme avant.
    } finally {
      _loadingNew = false;
    }
  }

  // ── B. candidats de mon annonce ──────────────────────────────────────────
  final RxnString selectedPostId = RxnString();
  final RxList<PawCand0912> cands = <PawCand0912>[].obs;
  final RxBool candOnly = false.obs;
  final RxBool candLoading = false.obs;
  double approxKm = 1;
  DateTime? _candAt;

  bool get candActive => _owner && selectedPostId.value != null;

  Future<void> selectMyPost(String postId) async {
    if (!_owner || postId.isEmpty) return;
    final same = selectedPostId.value == postId;
    if (!same) {
      selectedPostId.value = postId;
      cands.clear();
      candOnly.value = false;
      rev.value++;
    } else if (_candAt != null && _now().difference(_candAt!) < const Duration(seconds: 20)) {
      return;
    }
    await refreshCands();
  }

  Future<void> refreshCands() async {
    final id = selectedPostId.value;
    if (id == null) return;
    candLoading.value = true;
    try {
      final res = await _fetch('/pawsignals0912/posts/$id/candidates', null);
      if (selectedPostId.value != id) return; // autre annonce choisie entre-temps
      final list = (res is Map ? res['candidates'] : null) as List? ?? const [];
      approxKm = ((res is Map ? res['approxKm'] : null) as num?)?.toDouble() ?? 1;
      setCands([
        for (final j in list)
          if (j is Map) PawCand0912.fromJson(Map<String, dynamic>.from(j)),
      ]);
    } catch (_) {
      // garde la liste affichée (réseau) ; 404 = l'annonce n'est plus à moi.
    } finally {
      candLoading.value = false;
    }
  }

  /// Remplace la liste (les retirés / refusés disparaissent).
  void setCands(List<PawCand0912> list) {
    cands.assignAll(list);
    _candAt = _now();
    if (cands.isEmpty) candOnly.value = false;
    rev.value++;
  }

  void clearSelection() {
    selectedPostId.value = null;
    cands.clear();
    candOnly.value = false;
    rev.value++;
  }

  void toggleCandOnly() {
    if (cands.isEmpty) return;
    candOnly.value = !candOnly.value;
    rev.value++;
  }

  Iterable<String> get _candProviderIds => cands.map((c) => c.providerId);

  // ── Écoute des notifications (arrivée en direct) ─────────────────────────

  void attach() {
    if (!Get.isRegistered<NotificationsController>()) return;
    final ctl = Get.find<NotificationsController>();
    _seenNotifs = ctl.notifications.length;
    _lastNotifId = ctl.notifications.isEmpty ? '' : ctl.notifications.first.id;
    _notifWorker = ever<List<AppNotificationModel>>(ctl.notifications, (list) {
      if (list.isEmpty) return;
      final first = list.first;
      if (first.id == _lastNotifId && list.length <= _seenNotifs) return;
      _lastNotifId = first.id;
      _seenNotifs = list.length;
      onNotification(first.type);
    });
  }

  /// Une notification vient d'arriver : relit ce qui la concerne.
  void onNotification(String type) {
    final t = type.toLowerCase();
    if (_provider && (t == 'new_request_nearby' || t == 'new_request_for_you')) {
      onNewArrived?.call();
      unawaited(refreshNew());
    } else if (candActive && t.startsWith('application')) {
      unawaited(refreshCands());
    }
  }

  void dispose() {
    _bannerTimer?.cancel();
    _notifWorker?.dispose();
  }

  // ── Marqueurs ────────────────────────────────────────────────────────────

  /// Entre dans la clé du cache des marqueurs.
  String get markerKey => [
        rev.value,
        selectedPostId.value ?? '',
        candOnly.value ? 1 : 0,
        cands.length,
        _fresh.length,
      ].join(':');

  /// Pose les candidats sur [base] (déjà mise en page) ; avec le filtre
  /// « Candidats », ne garde que moi, mes annonces et mes candidats.
  Set<Marker> decorate(
    Set<Marker> base, {
    required double zoom,
    required PawMapPinCache? pins,
    required void Function(List<PawCand0912>) onTap,
  }) {
    if (!candActive) return base;
    final ids = _candProviderIds.toSet();
    final out = <Marker>{
      for (final m in base)
        if (_keep(m.markerId.value, ids)) m,
    };
    for (final g in pawCandClusters0912(cands, zoom)) {
      final lat = g.map((c) => c.lat!).reduce((a, b) => a + b) / g.length;
      final lng = g.map((c) => c.lng!).reduce((a, b) => a + b) / g.length;
      final roles = g.map((c) => c.role).toSet().toList()..sort();
      final key = g.length == 1
          ? 'cand0912_${g.first.applicationId}'
          : 'cand0912_g_${g.map((c) => c.applicationId).join('_').hashCode}';
      out.add(Marker(
        markerId: MarkerId(key),
        position: LatLng(lat, lng),
        icon: candIcon(pins, roles: roles, count: g.length) ?? PawMapPinCache.transparent,
        anchor: const Offset(0.5, 0.5),
        zIndexInt: 7,
        consumeTapEvents: true,
        onTap: () => onTap(g),
      ));
    }
    return out;
  }

  bool _keep(String id, Set<String> candIds) {
    // Un candidat ne figure pas deux fois (son rond « membre » est retiré).
    if (id.startsWith('nearby_') && candIds.contains(id.substring(7))) return false;
    if (!candOnly.value) return true;
    return id == 'me' || id.startsWith('myreq_');
  }

  /// Rond du candidat : couleur du rôle + coche rose ; groupe = chiffre.
  static BitmapDescriptor? candIcon(PawMapPinCache? pins,
      {required List<String> roles, int count = 1}) {
    if (pins == null) return null;
    const double s = 40;
    return pins.getOrBuild(
      'cand0912:${roles.join(',')}:${count > 99 ? 100 : count}',
      s,
      s,
      (c) => paintCandPin0912(c, roles: roles, count: count),
      scale: pawMemberPinScale(),
    );
  }
}

/// Dessin du rond candidat (40 × 40 points), statique.
void paintCandPin0912(Canvas c, {required List<String> roles, int count = 1}) {
  const center = Offset(20, 21);
  const double r = 14;
  c.drawCircle(
      center + const Offset(0, 1.5),
      r + 1.5,
      Paint()
        ..color = PawMapLegend.ink.withValues(alpha: 0.28)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 2.5));
  c.drawCircle(center, r + 1.5, Paint()..color = Colors.white);
  final rect = Rect.fromCircle(center: center, radius: r - 1.5);
  final list = roles.isEmpty ? const <String>['sitter'] : roles;
  final sweep = 2 * math.pi / list.length;
  for (var i = 0; i < list.length; i++) {
    c.drawArc(
        rect,
        -math.pi / 2 + i * sweep,
        sweep,
        false,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 3.4
          ..color = PawMapLegend.roleColor(list[i]));
  }
  if (count > 1) {
    final tp = TextPainter(
      text: TextSpan(
        text: count > 99 ? '99+' : '$count',
        style: TextStyle(
            fontFamily: kPawPinPoppins,
            fontFamilyFallback: const ['Roboto'],
            fontSize: count > 9 ? 10.5 : 12.5,
            fontWeight: FontWeight.w800,
            color: PawMapLegend.ink),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    tp.paint(c, center - Offset(tp.width / 2, tp.height / 2));
  } else {
    final glyph = list.first == 'walker' ? PawGlyphs.msWalk : PawGlyphs.msHome;
    PawMapPinPainter.drawSvg(c, glyph, Rect.fromCircle(center: center, radius: 7.5),
        PawMapLegend.roleColor(list.first));
  }
  // Coche ROSE (candidat à mon annonce), en haut à droite.
  const b = Offset(32, 8);
  c.drawCircle(b, 7.2, Paint()..color = Colors.white);
  c.drawCircle(b, 5.8, Paint()..color = PawMapTheme.roseDark);
  PawMapPinPainter.drawSvg(c, PawGlyphs.check, Rect.fromCircle(center: b, radius: 4.2),
      Colors.white,
      stroke: 3.2);
}

/// Bulle d'une demande NOUVELLE : la bulle habituelle + pastille « Nouveau »
/// à la couleur du rôle du spectateur (au lieu de l'encre de « Ma demande »).
BitmapDescriptor? pawNewRequestIcon0912(PawMapPinCache pins,
    {String? priceLabel,
    required bool walking,
    required String label,
    required String viewerRole,
    int count = 1}) {
  final w = PawMapPinPainter.requestBubbleBitmapWidth(
      priceLabel: priceLabel, mineLabel: label);
  final h = PawMapPinPainter.requestBubbleBitmapHeight();
  final Color bg = PawMapLegend.roleDark(viewerRole);
  return pins.getOrBuild(
    'request0912new:${priceLabel ?? ''}:${walking ? 1 : 0}:$label:$count:$viewerRole',
    w,
    h,
    (c) => PawMapPinPainter.paintRequestBubble(c,
        priceLabel: priceLabel,
        walking: walking,
        mineLabel: label,
        pillBg: bg,
        count: count),
  );
}

// ── Bandeau « Nouvelle promenade près de toi · Voir » ──────────────────────

class PawNewReqBanner0912 extends StatefulWidget {
  const PawNewReqBanner0912({
    super.key,
    required this.text,
    required this.role,
    required this.walking,
    required this.onOpen,
    required this.onClose,
  });

  final String text;
  final String role;
  final bool walking;
  final VoidCallback onOpen;
  final VoidCallback onClose;

  @override
  State<PawNewReqBanner0912> createState() => _PawNewReqBanner0912State();
}

class _PawNewReqBanner0912State extends State<PawNewReqBanner0912> {
  bool _in = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) setState(() => _in = true);
    });
  }

  @override
  Widget build(BuildContext context) {
    final reduce = MediaQuery.maybeOf(context)?.disableAnimations ?? false;
    final Color accent = PawMapLegend.roleDark(widget.role);
    final Widget card = Semantics(
      container: true,
      liveRegion: true,
      label: widget.text,
      child: Container(
        key: const ValueKey<String>('ps0912_banner'),
        padding: EdgeInsets.fromLTRB(8.w, 6.h, 4.w, 6.h),
        decoration: BoxDecoration(
          color: PawMapTheme.panelOn(context),
          borderRadius: BorderRadius.circular(16.r),
          border: Border.all(color: accent, width: 1.4),
          boxShadow: [
            BoxShadow(
              color: accent.withValues(alpha: 0.22),
              blurRadius: 10,
              offset: const Offset(0, 3),
            ),
          ],
        ),
        child: Row(
          children: [
            Expanded(
              child: PawPressable(
                key: const ValueKey<String>('ps0912_banner_open'),
                label: '${widget.text} · ${'ps0912_see'.tr}',
                onTap: widget.onOpen,
                child: Row(
                  children: [
                    Container(
                      width: 30.w,
                      height: 30.w,
                      decoration: BoxDecoration(shape: BoxShape.circle, color: PawMapTheme.accent),
                      child: Icon(
                        widget.walking ? Icons.directions_walk_rounded : Icons.home_rounded,
                        size: 17.sp,
                        color: Colors.white,
                      ),
                    ),
                    SizedBox(width: 8.w),
                    Expanded(
                      child: Text(
                        widget.text,
                        maxLines: 3, // ZOE 659 : 2 lignes coupaient « près de toi » sans points de suspension
                        overflow: TextOverflow.ellipsis,
                        style: PawMapTheme.fontOn(context, size: 12.5.sp, weight: FontWeight.w700),
                      ),
                    ),
                    SizedBox(width: 6.w),
                    Container(
                      padding: EdgeInsets.symmetric(horizontal: 10.w, vertical: 6.h),
                      decoration: BoxDecoration(
                        color: accent,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        'ps0912_see'.tr,
                        style: PawMapTheme.font(size: 12.sp, weight: FontWeight.w800, color: Colors.white),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            Semantics(
              button: true,
              label: 'ps0912_close'.tr,
              child: InkResponse(
                key: const ValueKey<String>('ps0912_banner_close'),
                onTap: widget.onClose,
                radius: 22,
                child: SizedBox(
                  width: 40.w,
                  height: 40.w,
                  child: Icon(Icons.close_rounded, size: 18.sp, color: PawMapTheme.subOn(context)),
                ),
              ),
            ),
          ],
        ),
      ),
    );
    if (reduce) return card; // réduction des animations : posé, sans mouvement
    return AnimatedSlide(
      offset: _in ? Offset.zero : const Offset(0, -0.25),
      duration: const Duration(milliseconds: 220),
      curve: Curves.easeOut,
      child: AnimatedOpacity(
        opacity: _in ? 1 : 0,
        duration: const Duration(milliseconds: 220),
        child: card,
      ),
    );
  }
}

// ── Barre propriétaire : légende + filtre « Candidats (n) » + liste ───────

class PawCandBar0912 extends StatelessWidget {
  const PawCandBar0912({
    super.key,
    required this.count,
    required this.withoutPos,
    required this.filterOn,
    required this.loading,
    required this.onFilter,
    required this.onList,
    required this.onClose,
  });

  final int count;
  final int withoutPos;
  final bool filterOn;
  final bool loading;
  final VoidCallback onFilter;
  final VoidCallback onList;
  final VoidCallback onClose;

  @override
  Widget build(BuildContext context) {
    final bool empty = count == 0;
    return Container(
      key: const ValueKey<String>('ps0912_cand_bar'),
      padding: EdgeInsets.fromLTRB(8.w, 6.h, 4.w, 6.h),
      decoration: BoxDecoration(
        color: PawMapTheme.panelOn(context),
        borderRadius: BorderRadius.circular(16.r),
        border: Border.all(color: PawMapTheme.roseDark.withValues(alpha: 0.55), width: 1.2),
        boxShadow: PawMapTheme.pillShadow,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: empty
                    ? Text(
                        loading ? 'ps0912_cand_loading'.tr : 'ps0912_cand_none'.tr,
                        maxLines: 2,
                        style: PawMapTheme.fontOn(context, size: 12.sp, weight: FontWeight.w700),
                      )
                    : Align(
                        alignment: Alignment.centerLeft,
                        child: PawChoicePill(
                          key: const ValueKey<String>('ps0912_cand_filter'),
                          label: 'ps0912_cand_filter'.tr.replaceAll('{n}', '$count'),
                          selected: filterOn,
                          color: PawMapTheme.roseDark,
                          icon: Icons.check_circle_rounded,
                          onTap: onFilter,
                        ),
                      ),
              ),
              if (!empty)
                Semantics(
                  button: true,
                  label: 'ps0912_cand_list'.tr,
                  child: InkResponse(
                    key: const ValueKey<String>('ps0912_cand_list'),
                    onTap: onList,
                    radius: 22,
                    child: SizedBox(
                      width: 40.w,
                      height: 40.w,
                      child: Icon(Icons.format_list_bulleted_rounded,
                          size: 19.sp, color: PawMapTheme.roseDark),
                    ),
                  ),
                ),
              Semantics(
                button: true,
                label: 'ps0912_hide_cand'.tr,
                child: InkResponse(
                  key: const ValueKey<String>('ps0912_cand_close'),
                  onTap: onClose,
                  radius: 22,
                  child: SizedBox(
                    width: 40.w,
                    height: 40.w,
                    child: Icon(Icons.close_rounded, size: 18.sp, color: PawMapTheme.subOn(context)),
                  ),
                ),
              ),
            ],
          ),
          if (!empty) ...[
            SizedBox(height: 4.h),
            Row(
              children: [
                const PawCandDot0912(),
                SizedBox(width: 6.w),
                Flexible(
                  child: Text(
                    withoutPos > 0
                        ? '${'ps0912_cand_legend'.tr} · ${'ps0912_cand_nopos_n'.tr.replaceAll('{n}', '$withoutPos')}'
                        : 'ps0912_cand_legend'.tr,
                    maxLines: 2,
                    style: PawMapTheme.fontOn(context,
                        size: 11.sp, weight: FontWeight.w600, color: PawMapTheme.subOn(context)),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

/// Pastille de légende : rond blanc + coche rose (comme sur la carte).
class PawCandDot0912 extends StatelessWidget {
  const PawCandDot0912({super.key, this.size = 16});
  final double size;
  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        decoration: const BoxDecoration(shape: BoxShape.circle, color: PawMapTheme.roseDark),
        child: Icon(Icons.check_rounded, size: size * 0.72, color: Colors.white),
      );
}

// ── Fiche compacte d'un candidat (ou d'un groupe) ──────────────────────────

Future<void> showPawCandSheet0912(
  BuildContext context, {
  required List<PawCand0912> cands,
  required double approxKm,
  required void Function(PawCand0912) onProfile,
  required void Function(PawCand0912) onApplication,
  String? title,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (ctx) => PawCandSheet0912(
      cands: cands,
      approxKm: approxKm,
      title: title,
      onProfile: (c) {
        Navigator.of(ctx).pop();
        onProfile(c);
      },
      onApplication: (c) {
        Navigator.of(ctx).pop();
        onApplication(c);
      },
    ),
  );
}

class PawCandSheet0912 extends StatelessWidget {
  const PawCandSheet0912({
    super.key,
    required this.cands,
    required this.approxKm,
    required this.onProfile,
    required this.onApplication,
    this.title,
  });

  final List<PawCand0912> cands;
  final double approxKm;
  final void Function(PawCand0912) onProfile;
  final void Function(PawCand0912) onApplication;
  final String? title;

  @override
  Widget build(BuildContext context) {
    final maxH = MediaQuery.sizeOf(context).height * 0.8;
    return Container(
      constraints: BoxConstraints(maxHeight: maxH),
      decoration: BoxDecoration(
        color: PawMapTheme.bgOn(context),
        borderRadius: BorderRadius.vertical(top: Radius.circular(24.r)),
      ),
      padding: EdgeInsets.fromLTRB(16.w, 10.h, 16.w, 12.h + appBottomInset(context)),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Center(
            child: Container(
              width: 40.w,
              height: 4.h,
              decoration: BoxDecoration(
                color: PawMapTheme.borderOn(context),
                borderRadius: BorderRadius.circular(4),
              ),
            ),
          ),
          SizedBox(height: 10.h),
          Row(children: [
            const PawCandDot0912(size: 20),
            SizedBox(width: 8.w),
            Expanded(
              child: Text(
                title ??
                    (cands.length > 1
                        ? 'ps0912_cand_here'.tr.replaceAll('{n}', '${cands.length}')
                        : 'ps0912_cand_legend'.tr),
                style: PawMapTheme.fontOn(context, size: 15.sp, weight: FontWeight.w800),
              ),
            ),
          ]),
          SizedBox(height: 10.h),
          Flexible(
            child: ListView.separated(
              shrinkWrap: true,
              itemCount: cands.length,
              separatorBuilder: (_, __) => SizedBox(height: 10.h),
              itemBuilder: (_, i) => _CandCard(
                c: cands[i],
                approxKm: approxKm,
                onProfile: onProfile,
                onApplication: onApplication,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _CandCard extends StatelessWidget {
  const _CandCard({
    required this.c,
    required this.approxKm,
    required this.onProfile,
    required this.onApplication,
  });

  final PawCand0912 c;
  final double approxKm;
  final void Function(PawCand0912) onProfile;
  final void Function(PawCand0912) onApplication;

  @override
  Widget build(BuildContext context) {
    final Color roleC = PawMapLegend.roleColor(c.role);
    final String roleLabel = (c.role == 'walker' ? 'ps0912_role_walker' : 'ps0912_role_sitter').tr;
    final bool acc = c.accepted;
    return Container(
      key: ValueKey<String>('ps0912_cand_${c.applicationId}'),
      padding: EdgeInsets.all(12.w),
      decoration: BoxDecoration(
        color: PawMapTheme.panelOn(context),
        borderRadius: BorderRadius.circular(18.r),
        border: Border.all(color: PawMapTheme.borderOn(context)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Stack(clipBehavior: Clip.none, children: [
                Container(
                  width: 46.w,
                  height: 46.w,
                  padding: EdgeInsets.all(2.5.w),
                  decoration: BoxDecoration(shape: BoxShape.circle, color: roleC),
                  child: ClipOval(
                    child: c.avatar.startsWith('http')
                        ? NetImage620(c.avatar,
                            fallback: Icon(
                                c.role == 'walker' ? Icons.directions_walk_rounded : Icons.home_rounded,
                                color: Colors.white))
                        : Container(
                            color: roleC,
                            alignment: Alignment.center,
                            child: Icon(
                                c.role == 'walker' ? Icons.directions_walk_rounded : Icons.home_rounded,
                                color: Colors.white,
                                size: 22.sp),
                          ),
                  ),
                ),
                const Positioned(right: -2, top: -2, child: PawCandDot0912()),
              ]),
              SizedBox(width: 10.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(c.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: PawMapTheme.fontOn(context, size: 15.sp, weight: FontWeight.w800)),
                    SizedBox(height: 4.h),
                    Wrap(spacing: 6.w, runSpacing: 4.h, children: [
                      _Chip(
                        icon: c.role == 'walker' ? Icons.directions_walk_rounded : Icons.home_rounded,
                        label: roleLabel,
                        fg: Colors.white,
                        bg: PawMapLegend.roleDark(c.role),
                      ),
                      acc
                          ? _Chip(
                              key: const ValueKey<String>('ps0912_status_accepted'),
                              icon: Icons.verified_rounded,
                              label: 'ps0912_status_accepted'.tr,
                              fg: const Color(0xFF971845),
                              bg: const Color(0xFFFFE6ED),
                            )
                          : _Chip(
                              key: const ValueKey<String>('ps0912_status_pending'),
                              icon: Icons.schedule_rounded,
                              label: 'ps0912_status_pending'.tr,
                              fg: PawMapTheme.inkOn(context),
                              bg: PawMapTheme.toneOn(context, PawMapTheme.pastelPeach),
                            ),
                    ]),
                  ],
                ),
              ),
            ],
          ),
          SizedBox(height: 6.h),
          Text(
            c.hasPos
                // 667 — miles pour un compte US (Units657).
                ? Units657.text('ps0912_cand_approx'.tr.replaceAll('{km}', approxKm % 1 == 0 ? '${approxKm.toInt()}' : approxKm.toStringAsFixed(1)))
                : 'ps0912_cand_nopos'.tr,
            style: PawMapTheme.fontOn(context,
                size: 11.sp, weight: FontWeight.w600, color: PawMapTheme.subOn(context)),
          ),
          SizedBox(height: 10.h),
          Row(children: [
            Expanded(
              child: PawButton(
                key: ValueKey<String>('ps0912_profile_${c.applicationId}'),
                label: 'ps0912_view_profile'.tr,
                kind: PawButtonKind.secondary,
                color: PawMapLegend.roleColor(c.role),
                compact: true,
                onTap: () => onProfile(c),
              ),
            ),
            SizedBox(width: 8.w),
            Expanded(
              child: PawButton(
                key: ValueKey<String>('ps0912_app_${c.applicationId}'),
                label: 'ps0912_view_application'.tr,
                color: PawMapTheme.accent,
                compact: true,
                onTap: () => onApplication(c),
              ),
            ),
          ]),
        ],
      ),
    );
  }
}

class _Chip extends StatelessWidget {
  const _Chip({super.key, required this.icon, required this.label, required this.fg, required this.bg});
  final IconData icon;
  final String label;
  final Color fg;
  final Color bg;
  @override
  Widget build(BuildContext context) => Container(
        padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 3.h),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(icon, size: 13.sp, color: fg),
          SizedBox(width: 4.w),
          Flexible(
            child: Text(label,
                style: PawMapTheme.font(size: 11.sp, weight: FontWeight.w700, color: fg)),
          ),
        ]),
      );
}

// ═══════════════════════════════════════════════════════════════════════════
// 663 (PAM, passe AFFICHAGE — D3 du contrôle de ZOE) — liste « N demandes autour ».
//
// Vu sur les deux téléphones (and/a35, sim/131) : la ligne « Camille E. · Promenade · ~179 km · D… » était
// coupée, le créneau ne se lisait pas (il n'y était même pas : la fin de ligne était le prix ou la date) ; et
// une demande où le promeneur avait DÉJÀ postulé restait dans la liste, sans rien dire.
// Désormais, par demande : le créneau sur SA ligne (jamais coupé), puis « propriétaire · service · distance ·
// prix » sur deux lignes au besoin, et « Candidature envoyée » quand c'est fait (la demande reste ouvrable).
// Fonctions pures, testées dans test/affichage663_test.dart.
// ═══════════════════════════════════════════════════════════════════════════

/// Créneau lisible d'une demande pour la liste : une promenade à heure précise s'écrit comme partout
/// (« Lun. 14 déc. · 10 h–11 h », « Aujourd'hui · 19 h 45–20 h 45 ») ; sinon [fallback] (les dates d'une garde,
/// « Dates à prévoir »…).
String pawReqWhen663(NearbyRequestPost r, {String fallback = '', DateTime? now, String? lang}) {
  if (r.isDatesTbd || r.dateMode == 'approx') return fallback;
  final String walk = walkSlot663(
    walking: r.serviceTypes.any(isWalkService663),
    startDate: r.startDate,
    endDate: r.endDate,
    walkDurationMinutes: r.walkDurationMinutes,
    dayOnly: r.dayOnly,
    startDay: r.startDay,
    timeFrom: r.timeFrom,
    timeTo: r.timeTo,
    now: now,
    lang: lang,
  );
  return walk.isNotEmpty ? walk : fallback;
}

/// Seconde ligne : « Camille E. · Promenade · ~179 km · 9 € » ; chaque morceau seulement s'il est connu.
String pawReqSubtitle663({String owner = '', required String service, String km = '', String gain = ''}) =>
    <String>[owner.trim(), service.trim(), km.trim(), gain.trim()].where((String x) => x.isNotEmpty).join(' · ');

/// Demandes où j'ai déjà une candidature en cours (en attente ou retenue).
Set<String> pawAppliedPostIds663(Iterable<MyApplication651> apps) => <String>{
      for (final MyApplication651 a in apps)
        if (a.postId.isNotEmpty && (a.status == 'pending' || a.status == 'accepted')) a.postId,
    };
