// 09/12 (lot H) — DIRECT D'UNE PROMENADE RÉSERVÉE sur la PawMap.
//
// À ne pas confondre avec le partage de position entre AMIS (PawFollow,
// « Balade », `LiveMapService`) : ici, c'est le direct d'UNE promenade payée
// (WalkSession côté serveur : POST /walks/start, /walks/:id/position, /end).
//
//   · Prestataire (gardien / promeneur) dont la promenade est EN COURS :
//     « Lancer le direct » (nom de l'animal si plusieurs dossiers ouverts),
//     chargement DANS le bouton, puis « En direct » + « Arrêter le direct ».
//   · Propriétaire : « Voir le direct » pendant la diffusion, état clair à la
//     fin (« Direct arrêté après 3 h sans activité » / « Le direct est terminé »).
//
// L'arrêt automatique après 3 h sans activité est décidé par le SERVEUR
// (backend/src/services/walkLive0912.js) : l'app ne fait qu'appliquer l'état
// qu'il renvoie — elle coupe sa collecte GPS dès qu'elle l'apprend (410
// WALK_LIVE_ENDED sur une position, socket `walk.ended`, ou relecture de
// GET /walks/pawmap toutes les 60 s). Les permissions de position sont celles
// du partage existant (même demande que `LiveShareStarter`), rien de plus.
//
// Montage : UN point d'insertion dans `paw_map_screen.dart` (en-tête flottant,
// sous les cartes de focus / demande d'ami) : `PawMapLiveWalk0912(role: _role)`.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:geolocator/geolocator.dart';
import 'package:get/get.dart';

import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_endpoints.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/services/socket_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/pet_owner/walk/live_walk_map_screen.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/paw_button_kit.dart';

/// Route d'état pour la PawMap (3 profils).
const String kLiveWalkPawmapPath0912 = '/walks/pawmap';

/// Sous ce temps restant, le prestataire voit « Sans déplacement, le direct
/// s'arrête dans N min » et « Je suis toujours en promenade ».
const Duration kLiveWalkWarnBefore0912 = Duration(minutes: 30);

// ─────────────────────────────────────────────────────────────────────────────
// Modèle
// ─────────────────────────────────────────────────────────────────────────────

class LiveWalkState0912 {
  const LiveWalkState0912({
    required this.id,
    required this.status,
    this.endReason,
    this.expiresAt,
    this.signalStale = false,
  });

  final String id;
  final String status;
  final String? endReason;
  final DateTime? expiresAt;
  final bool signalStale;

  bool get active => status == 'active';
  bool get endedByInactivity => endReason == 'inactivity';

  static LiveWalkState0912? fromJson(dynamic j) {
    if (j is! Map) return null;
    final id = (j['id'] ?? j['_id'])?.toString() ?? '';
    if (id.isEmpty) return null;
    DateTime? d(dynamic v) => v == null ? null : DateTime.tryParse(v.toString());
    return LiveWalkState0912(
      id: id,
      status: (j['status'] ?? '').toString(),
      endReason: j['endReason']?.toString(),
      expiresAt: d(j['expiresAt']),
      signalStale: j['signalStale'] == true,
    );
  }
}

class LiveWalkItem0912 {
  const LiveWalkItem0912({
    required this.bookingId,
    this.petNames = const <String>[],
    this.eligible = true,
    this.walk,
    this.lastEnded,
  });

  final String bookingId;
  final List<String> petNames;
  final bool eligible;
  final LiveWalkState0912? walk;
  final LiveWalkState0912? lastEnded;

  bool get isLive => walk != null && walk!.active;
  String get petLabel => petNames.join(', ');

  static LiveWalkItem0912? fromJson(dynamic j) {
    if (j is! Map) return null;
    final id = j['bookingId']?.toString() ?? '';
    if (id.isEmpty) return null;
    final pets = (j['petNames'] is List)
        ? (j['petNames'] as List).map((e) => e.toString()).where((e) => e.isNotEmpty).toList()
        : <String>[];
    return LiveWalkItem0912(
      bookingId: id,
      petNames: pets,
      eligible: j['eligible'] != false,
      walk: LiveWalkState0912.fromJson(j['walk']),
      lastEnded: LiveWalkState0912.fromJson(j['lastEnded']),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Contrôleur (permanent : la collecte continue quand on quitte l'onglet)
// ─────────────────────────────────────────────────────────────────────────────

class LiveWalk0912Controller extends GetxController {
  LiveWalk0912Controller({ApiClient? api}) : _apiOverride = api;

  static LiveWalk0912Controller get to => Get.isRegistered<LiveWalk0912Controller>()
      ? Get.find<LiveWalk0912Controller>()
      : Get.put(LiveWalk0912Controller(), permanent: true);

  final ApiClient? _apiOverride;
  ApiClient get _api => _apiOverride ??
      (Get.isRegistered<ApiClient>() ? Get.find<ApiClient>() : ApiClient());

  final RxList<LiveWalkItem0912> items = <LiveWalkItem0912>[].obs;
  /// Réservations dont le démarrage / l'arrêt est en cours (chargement DANS le bouton).
  final RxSet<String> busy = <String>{}.obs;
  /// États de fin refermés par le propriétaire (cette session).
  final RxSet<String> dismissed = <String>{}.obs;
  /// Horloge d'affichage (minutes restantes), avancée par la relecture.
  final Rx<DateTime> clock = DateTime.now().obs;

  final Map<String, StreamSubscription<Position>> _collect =
      <String, StreamSubscription<Position>>{};
  Timer? _timer;
  int _watchers = 0;
  bool _loading = false;
  void Function(dynamic)? _endedHandler;

  /// La PawMap est affichée : relecture immédiate puis toutes les 60 s.
  void attach() {
    _watchers++;
    unawaited(reload());
    _ensureTimer();
  }

  void detach() {
    if (_watchers > 0) _watchers--;
    _ensureTimer();
  }

  void _ensureTimer() {
    final need = _watchers > 0 || _collect.isNotEmpty;
    if (need && _timer == null) {
      _timer = Timer.periodic(const Duration(seconds: 60), (_) => unawaited(reload()));
    } else if (!need) {
      _timer?.cancel();
      _timer = null;
    }
  }

  void _listenSocket() {
    try {
      final s = Get.isRegistered<SocketService>() ? Get.find<SocketService>().socket : null;
      if (s == null) return;
      if (_endedHandler != null) s.off('walk.ended', _endedHandler);
      _endedHandler = (dynamic data) {
        final id = data is Map ? data['walkId']?.toString() : null;
        if (id != null) _stopCollect(id);
        unawaited(reload());
      };
      s.on('walk.ended', _endedHandler!);
    } catch (_) {/* socket absent : la relecture de 60 s suffit */}
  }

  Future<void> reload() async {
    if (_loading) return;
    _loading = true;
    try {
      _listenSocket();
      final r = await _api.get(kLiveWalkPawmapPath0912, requiresAuth: true);
      final list = (r is Map && r['items'] is List) ? r['items'] as List : const [];
      final parsed = list.map(LiveWalkItem0912.fromJson).whereType<LiveWalkItem0912>().toList();
      items.assignAll(parsed);
      clock.value = DateTime.now();
      final role = r is Map ? r['role']?.toString() : null;
      final provider = role == 'sitter' || role == 'walker';
      // Le serveur fait autorité : un direct qu'il ne connaît plus comme actif
      // → la collecte s'arrête tout de suite.
      final liveIds = parsed.where((i) => i.isLive).map((i) => i.walk!.id).toSet();
      for (final id in _collect.keys.toList()) {
        if (!liveIds.contains(id)) _stopCollect(id);
      }
      // Retour après fermeture de l'app : un direct encore ouvert reprend sa
      // collecte, SANS redemander la permission (seulement si déjà accordée).
      if (provider) {
        for (final id in liveIds) {
          if (!_collect.containsKey(id) && await _permissionAlreadyGranted()) {
            _startCollect(id);
          }
        }
      }
    } catch (_) {
      // Réseau absent : on garde le dernier état connu ; le serveur, lui,
      // applique l'échéance même hors ligne.
    } finally {
      _loading = false;
      _ensureTimer();
    }
  }

  Future<bool> _permissionAlreadyGranted() async {
    try {
      final p = await Geolocator.checkPermission();
      return p == LocationPermission.always || p == LocationPermission.whileInUse;
    } catch (_) {
      return false;
    }
  }

  /// Même demande que le partage existant (`LiveShareStarter.start`).
  Future<bool> _ensurePermission() async {
    try {
      if (!await Geolocator.isLocationServiceEnabled()) {
        CustomSnackbar.showWarning(
            title: 'pawmap602_perm_title'.tr, message: 'pawmap602_gps_off_msg'.tr);
        return false;
      }
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) {
        perm = await Geolocator.requestPermission();
      }
      if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) {
        CustomSnackbar.showWarning(
            title: 'pawmap602_perm_title'.tr, message: 'pawmap602_perm_msg'.tr);
        return false;
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<void> start(String bookingId) async {
    if (busy.contains(bookingId)) return;
    busy.add(bookingId);
    try {
      if (!await _ensurePermission()) return;
      final r = await _api.post(ApiEndpoints.walksStart,
          body: <String, dynamic>{'bookingId': bookingId}, requiresAuth: true);
      final walk = LiveWalkState0912.fromJson(r is Map ? r['walk'] : null);
      if (walk != null) {
        _startCollect(walk.id);
        CustomSnackbar.showSuccess(
            title: 'live0912_started_title'.tr, message: 'live0912_started_msg'.tr);
      }
    } on ApiException catch (e) {
      final code = e.details is Map ? (e.details as Map)['code']?.toString() : null;
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: code == 'WALK_NOT_ELIGIBLE'
            ? 'live0912_not_eligible'.tr
            : 'live0912_start_failed'.tr,
      );
    } catch (_) {
      CustomSnackbar.showError(title: 'common_error'.tr, message: 'live0912_start_failed'.tr);
    } finally {
      busy.remove(bookingId);
      await reload();
    }
  }

  Future<void> stop(String bookingId, String walkId) async {
    if (busy.contains(bookingId)) return;
    busy.add(bookingId);
    // La collecte s'arrête d'abord : plus aucune position ne part.
    _stopCollect(walkId);
    try {
      await _api.post('${ApiEndpoints.walksEnd}/$walkId/end',
          body: const <String, dynamic>{}, requiresAuth: true);
    } catch (_) {
      CustomSnackbar.showError(title: 'common_error'.tr, message: 'live0912_stop_failed'.tr);
    } finally {
      busy.remove(bookingId);
      await reload();
    }
  }

  Future<void> resume(String bookingId, String walkId) async {
    if (busy.contains(bookingId)) return;
    busy.add(bookingId);
    try {
      await _api.post('${ApiEndpoints.walksEnd}/$walkId/resume',
          body: const <String, dynamic>{}, requiresAuth: true);
    } catch (_) {/* 410 : la relecture montre l'état de fin */} finally {
      busy.remove(bookingId);
      await reload();
    }
  }

  void watch(LiveWalkItem0912 item) {
    Get.to(() => LiveWalkMapScreen(
          bookingId: item.bookingId,
          contactName: item.petLabel.isEmpty ? null : item.petLabel,
        ));
  }

  void dismiss(String bookingId) => dismissed.add(bookingId);

  void _startCollect(String walkId) {
    if (_collect.containsKey(walkId)) return;
    try {
      final stream = Geolocator.getPositionStream(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          distanceFilter: 10,
        ),
      );
      _collect[walkId] = stream.listen((p) => unawaited(_send(walkId, p)), onError: (_) {});
      _ensureTimer();
      // Une 1re position tout de suite (le propriétaire voit le point au départ).
      unawaited(Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 8),
        ),
      ).then((p) => _send(walkId, p)).catchError((_) {}));
    } catch (_) {/* GPS indisponible : le serveur affichera « Position indisponible » */}
  }

  void _stopCollect(String walkId) {
    final sub = _collect.remove(walkId);
    unawaited(sub?.cancel());
    _ensureTimer();
  }

  Future<void> _send(String walkId, Position p) async {
    if (!_collect.containsKey(walkId)) return;
    try {
      await _api.post('${ApiEndpoints.walksPosition}/$walkId/position',
          body: <String, dynamic>{
            'lat': p.latitude,
            'lng': p.longitude,
            if (p.accuracy > 0) 'accuracy': p.accuracy,
          },
          requiresAuth: true);
    } on ApiException catch (e) {
      // 410 = le serveur a arrêté le direct (3 h sans activité, fin de service) :
      // la collecte s'arrête dès maintenant.
      if (e.statusCode == 410 || e.statusCode == 404 || e.statusCode == 403) {
        _stopCollect(walkId);
        unawaited(reload());
      }
    } catch (_) {/* hors ligne : point perdu, sans conséquence */}
  }

  @override
  void onClose() {
    _timer?.cancel();
    for (final s in _collect.values) {
      unawaited(s.cancel());
    }
    _collect.clear();
    super.onClose();
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Widget branché (PawMap)
// ─────────────────────────────────────────────────────────────────────────────

class PawMapLiveWalk0912 extends StatefulWidget {
  const PawMapLiveWalk0912({super.key, required this.role});

  /// Rôle actif : 'owner' | 'sitter' | 'walker' ('' = invité → rien).
  final String role;

  @override
  State<PawMapLiveWalk0912> createState() => _PawMapLiveWalk0912State();
}

class _PawMapLiveWalk0912State extends State<PawMapLiveWalk0912> {
  LiveWalk0912Controller? _c;
  bool _attached = false;

  bool get _known => const <String>{'owner', 'sitter', 'walker'}.contains(widget.role);

  void _sync() {
    if (_known && !_attached) {
      _c ??= LiveWalk0912Controller.to;
      _c!.attach();
      _attached = true;
    } else if (!_known && _attached) {
      _c?.detach();
      _attached = false;
    }
  }

  @override
  void initState() {
    super.initState();
    _sync();
  }

  @override
  void didUpdateWidget(covariant PawMapLiveWalk0912 old) {
    super.didUpdateWidget(old);
    if (old.role != widget.role) {
      final wasAttached = _attached;
      _sync();
      // Changement de profil (promeneur → propriétaire…) : relire tout de suite.
      if (wasAttached && _attached) unawaited(_c!.reload());
    }
  }

  @override
  void dispose() {
    if (_attached) _c?.detach();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = _c;
    if (c == null || !_known) return const SizedBox.shrink();
    return Obx(() {
      // Lecture DIRECTE des .value (règle d'or GetX).
      final list = c.items.toList();
      final busy = c.busy.toSet();
      final dismissed = c.dismissed.toSet();
      final now = c.clock.value;
      return PawMapLiveWalkCard0912(
        role: widget.role,
        items: list,
        busy: busy,
        dismissed: dismissed,
        now: now,
        onStart: (i) => unawaited(c.start(i.bookingId)),
        onStop: (i) => unawaited(c.stop(i.bookingId, i.walk!.id)),
        onResume: (i) => unawaited(c.resume(i.bookingId, i.walk!.id)),
        onWatch: c.watch,
        onDismiss: (i) => c.dismiss(i.bookingId),
      );
    });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Rendu (testable sans réseau)
// ─────────────────────────────────────────────────────────────────────────────

class PawMapLiveWalkCard0912 extends StatelessWidget {
  const PawMapLiveWalkCard0912({
    super.key,
    required this.role,
    required this.items,
    this.busy = const <String>{},
    this.dismissed = const <String>{},
    this.now,
    this.onStart,
    this.onStop,
    this.onResume,
    this.onWatch,
    this.onDismiss,
  });

  final String role;
  final List<LiveWalkItem0912> items;
  final Set<String> busy;
  final Set<String> dismissed;
  final DateTime? now;
  final void Function(LiveWalkItem0912)? onStart;
  final void Function(LiveWalkItem0912)? onStop;
  final void Function(LiveWalkItem0912)? onResume;
  final void Function(LiveWalkItem0912)? onWatch;
  final void Function(LiveWalkItem0912)? onDismiss;

  bool get _provider => role == 'sitter' || role == 'walker';

  static const Color _liveRed = Color(0xFFDC2626);

  @override
  Widget build(BuildContext context) {
    final shown = items.where((i) {
      if (_provider) return true;
      if (i.isLive) return true;
      return i.lastEnded != null && !dismissed.contains(i.bookingId);
    }).take(3).toList();
    if (shown.isEmpty) return const SizedBox.shrink();
    final several = shown.length > 1;
    return Padding(
      padding: EdgeInsets.fromLTRB(66.w, 8.h, 66.w, 0),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (final i in shown) ...[
            _card(context, i, several),
            SizedBox(height: 6.h),
          ],
        ],
      ),
    );
  }

  Widget _card(BuildContext context, LiveWalkItem0912 i, bool several) {
    final Color accent = AppColors.roleAccent(role);
    final bool loading = busy.contains(i.bookingId);
    final String pet = i.petLabel;
    final List<Widget> rows = <Widget>[];

    if (_provider) {
      if (i.isLive) {
        rows.add(_liveLine(context,
            pet.isEmpty ? 'live0912_live'.tr : 'live0912_live_pet'.trParams({'pet': pet})));
        if (i.walk!.signalStale) rows.add(_noPosition(context));
        final left = _remaining(i.walk!);
        if (left != null && left <= kLiveWalkWarnBefore0912) {
          rows.add(_note(context, 'live0912_auto_soon'
              .trParams({'min': '${(left.inSeconds / 60).ceil().clamp(1, 30)}'})));
          rows.add(PawButton(
            key: ValueKey<String>('live0912_resume_${i.bookingId}'),
            label: 'live0912_still_walking'.tr,
            kind: PawButtonKind.link,
            color: accent,
            compact: true,
            onTap: loading ? null : () => onResume?.call(i),
          ));
        }
        rows.add(SizedBox(height: 6.h));
        rows.add(PawButton(
          key: ValueKey<String>('live0912_stop_${i.bookingId}'),
          label: 'live0912_stop'.tr,
          kind: PawButtonKind.danger,
          icon: Icons.stop_rounded,
          compact: true,
          loading: loading,
          onTap: () => onStop?.call(i),
        ));
      } else {
        final ended = i.lastEnded;
        if (ended != null && ended.endedByInactivity) {
          rows.add(_endedLine(context, 'live0912_stopped_inactive'.tr));
          rows.add(SizedBox(height: 6.h));
        } else if (several && pet.isNotEmpty) {
          rows.add(_note(context, 'live0912_walk_of'.trParams({'pet': pet})));
          rows.add(SizedBox(height: 4.h));
        }
        final again = ended != null && ended.endedByInactivity;
        rows.add(PawButton(
          key: ValueKey<String>('live0912_start_${i.bookingId}'),
          label: again
              ? 'live0912_restart'.tr
              : (several && pet.isNotEmpty
                  ? 'live0912_start_pet'.trParams({'pet': pet})
                  : 'live0912_start'.tr),
          color: accent,
          icon: Icons.podcasts_rounded,
          compact: true,
          loading: loading,
          enabled: i.eligible,
          disabledReason: 'live0912_not_eligible'.tr,
          onTap: () => onStart?.call(i),
        ));
      }
    } else {
      if (i.isLive) {
        rows.add(_liveLine(
            context,
            pet.isEmpty
                ? 'live0912_owner_live_generic'.tr
                : 'live0912_owner_live'.trParams({'pet': pet})));
        if (i.walk!.signalStale) rows.add(_noPosition(context));
        rows.add(SizedBox(height: 6.h));
        rows.add(PawButton(
          key: ValueKey<String>('live0912_watch_${i.bookingId}'),
          label: 'live0912_watch'.tr,
          color: accent,
          icon: Icons.map_rounded,
          compact: true,
          onTap: () => onWatch?.call(i),
        ));
      } else {
        rows.add(Row(
          children: [
            Expanded(
              child: _endedLine(
                  context,
                  i.lastEnded!.endedByInactivity
                      ? 'live0912_stopped_inactive'.tr
                      : 'live0912_stopped'.tr),
            ),
            Semantics(
              button: true,
              label: 'live0912_close'.tr,
              child: GestureDetector(
                key: ValueKey<String>('live0912_close_${i.bookingId}'),
                behavior: HitTestBehavior.opaque,
                onTap: () => onDismiss?.call(i),
                child: SizedBox(
                  width: 44,
                  height: 44,
                  child: Icon(Icons.close_rounded,
                      size: 20.sp, color: AppColors.textSecondary(context)),
                ),
              ),
            ),
          ],
        ));
      }
    }

    return Container(
      key: ValueKey<String>('live0912_card_${i.bookingId}'),
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(12.w, 10.h, 12.w, 10.h),
      decoration: BoxDecoration(
        color: AppColors.card(context),
        borderRadius: BorderRadius.circular(18.r),
        border: Border.all(
            color: i.isLive ? _liveRed.withValues(alpha: 0.55) : accent.withValues(alpha: 0.35),
            width: 1.4),
        boxShadow: AppColors.cardShadow(context),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: rows,
      ),
    );
  }

  Duration? _remaining(LiveWalkState0912 w) {
    final exp = w.expiresAt;
    if (exp == null) return null;
    final d = exp.difference(now ?? DateTime.now());
    return d.isNegative ? Duration.zero : d;
  }

  // Point rouge FIXE + texte : l'état ne repose jamais sur la couleur seule,
  // et rien ne clignote (réduction des animations respectée d'office).
  Widget _liveLine(BuildContext context, String text) => Semantics(
        liveRegion: true,
        child: Row(
          children: [
            Container(
              width: 10.w,
              height: 10.w,
              decoration: const BoxDecoration(color: _liveRed, shape: BoxShape.circle),
            ),
            SizedBox(width: 8.w),
            Expanded(
              child: Text(
                text,
                style: TextStyle(
                  fontSize: 13.5.sp,
                  fontWeight: FontWeight.w800,
                  color: AppColors.textPrimary(context),
                ),
              ),
            ),
          ],
        ),
      );

  Widget _noPosition(BuildContext context) => Padding(
        padding: EdgeInsets.only(top: 4.h),
        child: Row(
          children: [
            Icon(Icons.location_off_rounded, size: 15.sp, color: const Color(0xFFB45309)),
            SizedBox(width: 6.w),
            Expanded(
              child: Text(
                'live0912_no_position'.tr,
                style: TextStyle(
                  fontSize: 12.sp,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textPrimary(context),
                ),
              ),
            ),
          ],
        ),
      );

  Widget _endedLine(BuildContext context, String text) => Semantics(
        liveRegion: true,
        child: Row(
          children: [
            Icon(Icons.stop_circle_outlined,
                size: 17.sp, color: AppColors.textSecondary(context)),
            SizedBox(width: 6.w),
            Expanded(
              child: Text(
                text,
                style: TextStyle(
                  fontSize: 12.5.sp,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textPrimary(context),
                ),
              ),
            ),
          ],
        ),
      );

  Widget _note(BuildContext context, String text) => Padding(
        padding: EdgeInsets.only(top: 4.h),
        child: Text(
          text,
          style: TextStyle(fontSize: 12.sp, color: AppColors.textSecondary(context)),
        ),
      );
}
