// 654 (PAM, 04/12/2026 — analyse des paiements, problème n° 1 : « sur 116
// candidatures annoncées à des propriétaires, 11 seulement pouvaient recevoir
// une notification sur le téléphone »).
//
// Rappel doux « Active les notifications » pour le PROPRIÉTAIRE qui a une
// demande en cours. Jusqu'ici, un propriétaire qui avait dit « Plus tard » sur
// l'écran « Demande publiée » ou refusé la fenêtre système n'était plus jamais
// relancé : le rappel 622 ne vise que les gardiens et les promeneurs.
//
// Règles (testées) :
//   · propriétaire seulement — jamais gardien ni promeneur ici ;
//   · seulement si l'autorisation manque ET qu'une demande est en cours ;
//   · au plus UNE fois par 24 h, toutes surfaces confondues (accueil et
//     « Mes candidats » partagent le même compteur) ;
//   · jamais bloquant : une carte dans la page, deux boutons, rien d'autre.
// « Activer » ouvre la fenêtre système si la question n'a jamais été posée,
// sinon les Réglages de l'app. Au retour, la carte disparaît dès que c'est
// autorisé, et le jeton est renvoyé au serveur.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:permission_handler/permission_handler.dart' show openAppSettings;

import '../services/funnel654.dart';
import '../services/push_notification_service.dart';
import 'app_text.dart';
import 'package:hopetsit/services/app_log655.dart';

/// Clé locale : date (ms) du dernier affichage du rappel propriétaire.
const String kNotifNudgeShownKey654 = 'notif_nudge_owner_shown_654';

/// Un affichage par 24 h au plus.
const Duration kNotifNudgeEvery654 = Duration(hours: 24);

/// Chemin de mesure (voir `funnel654.dart`).
const String kFunnelPathNotif654 = '/app/notifications';

/// Règle pure (testée) : montrer le rappel au propriétaire ?
bool notifNudgeVisible654({
  required String role,
  required bool needsPermission,
  required bool hasOpenRequest,
  int? lastShownMs,
  DateTime? now,
}) {
  if (role.toLowerCase().trim() != 'owner') return false;
  if (!needsPermission || !hasOpenRequest) return false;
  if (lastShownMs == null) return true;
  final int t = (now ?? DateTime.now()).millisecondsSinceEpoch;
  return t - lastShownMs >= kNotifNudgeEvery654.inMilliseconds;
}

class NotifNudge654 extends StatefulWidget {
  const NotifNudge654({
    super.key,
    required this.surface,
    this.role = 'owner',
    this.hasOpenRequest = true,
    this.padding,
    this.statusOverride,
    this.requestOverride,
    this.settingsOverride,
  });

  /// 'accueil' | 'candidats' (mesure seulement).
  final String surface;

  /// Rôle affiché : la carte ne rend rien hors « owner ».
  final String role;

  /// Vrai quand le propriétaire a une demande en cours.
  final bool hasOpenRequest;

  /// Marge autour de la carte quand elle est visible.
  final EdgeInsetsGeometry? padding;

  /// Tests : autorisation manquante ?
  final Future<bool> Function()? statusOverride;

  /// Tests : demande système ; renvoie vrai si accordée.
  final Future<bool> Function()? requestOverride;

  /// Tests : ouverture des Réglages.
  final Future<void> Function()? settingsOverride;

  @override
  State<NotifNudge654> createState() => _NotifNudge654State();
}

class _NotifNudge654State extends State<NotifNudge654> with WidgetsBindingObserver {
  bool _show = false;
  bool _busy = false;
  bool _dismissed = false;

  PushNotificationService? get _push => Get.isRegistered<PushNotificationService>()
      ? Get.find<PushNotificationService>()
      : null;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    // Le serveur doit connaître le jeton de cet appareil, autorisé ou non.
    if (widget.role.toLowerCase().trim() == 'owner') {
      try {
        // ignore: discarded_futures
        _push?.ensureRegistered654();
      } catch (_) {/* jamais bloquant */}
    }
    unawaited(_refresh());
  }

  @override
  void didUpdateWidget(covariant NotifNudge654 oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.hasOpenRequest != widget.hasOpenRequest || oldWidget.role != widget.role) {
      unawaited(_refresh());
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Retour des Réglages : la carte disparaît dès que c'est autorisé.
    if (state == AppLifecycleState.resumed) unawaited(_refresh(fromResume: true));
  }

  int? _lastShown() {
    try {
      final v = GetStorage().read(kNotifNudgeShownKey654);
      return v is int ? v : null;
    } catch (_) {
      return null;
    }
  }

  void _markShown() {
    try {
      GetStorage().write(kNotifNudgeShownKey654, DateTime.now().millisecondsSinceEpoch);
    } catch (_) {}
  }

  Future<bool> _needsPermission() async {
    if (widget.statusOverride != null) return widget.statusOverride!();
    final p = _push;
    if (p == null) return false;
    return PushNotificationService.needsNudge622(await p.authorizationStatus());
  }

  Future<void> _refresh({bool fromResume = false}) async {
    if (_dismissed) return;
    bool needs = false;
    try {
      needs = await _needsPermission();
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'notif_nudge654', error: e, stack: st);
      needs = false;
    }
    if (!mounted) return;
    if (_show) {
      // Déjà affichée : elle reste tant que l'autorisation manque.
      if (!needs || !widget.hasOpenRequest) {
        if (!needs && fromResume) {
          track654('app_notif_accorde', path: kFunnelPathNotif654);
          try {
            // ignore: discarded_futures
            _push?.syncOnResume();
          } catch (e, st) {
            AppLog655.warn('LOAD_FAILED', screen: 'notif_nudge654', error: e, stack: st);
          }
        }
        setState(() => _show = false);
      }
      return;
    }
    final bool show = notifNudgeVisible654(
      role: widget.role,
      needsPermission: needs,
      hasOpenRequest: widget.hasOpenRequest,
      lastShownMs: _lastShown(),
    );
    if (!show) return;
    _markShown();
    track654('app_notif_encart_${widget.surface}', path: kFunnelPathNotif654);
    setState(() => _show = true);
  }

  Future<void> _activate() async {
    if (_busy) return;
    setState(() => _busy = true);
    track654('app_notif_activer', path: kFunnelPathNotif654);
    bool granted = false;
    try {
      if (widget.requestOverride != null) {
        granted = await widget.requestOverride!();
      } else {
        granted = await (_push?.requestFromNudge622() ?? Future<bool>.value(false));
      }
      if (!granted) {
        // Déjà refusé une fois : seule la page Réglages peut le changer.
        await (widget.settingsOverride?.call() ?? openAppSettings());
      }
    } catch (_) {/* jamais bloquant */}
    if (!mounted) return;
    if (granted) track654('app_notif_accorde', path: kFunnelPathNotif654);
    setState(() {
      _busy = false;
      if (granted) _show = false;
    });
  }

  void _later() {
    track654('app_notif_plus_tard', path: kFunnelPathNotif654);
    setState(() {
      _dismissed = true;
      _show = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    if (!_show) return const SizedBox.shrink();
    // Rouge du propriétaire, en plein (jamais de gris).
    const Color a = Color(0xFFD83C28);
    const Color b = Color(0xFFB92425);
    final Widget card = Container(
      key: const ValueKey<String>('notif_nudge_654'),
      padding: EdgeInsets.fromLTRB(14.w, 12.h, 10.w, 12.h),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(18.r),
        gradient: const LinearGradient(colors: <Color>[a, b]),
        boxShadow: <BoxShadow>[
          BoxShadow(color: a.withValues(alpha: 0.28), blurRadius: 14, offset: const Offset(0, 6)),
        ],
      ),
      child: Row(
        children: <Widget>[
          Container(
            width: 40.r,
            height: 40.r,
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(12.r),
            ),
            child: Icon(Icons.notifications_active_rounded, color: a, size: 22.r),
          ),
          SizedBox(width: 12.w),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                InterText(
                  text: 'notif654_title'.tr,
                  fontSize: 14.sp,
                  fontWeight: FontWeight.w800,
                  color: Colors.white,
                  maxLines: 2,
                ),
                SizedBox(height: 2.h),
                InterText(
                  text: 'notif654_body'.tr,
                  fontSize: 12.sp,
                  fontWeight: FontWeight.w600,
                  color: Colors.white,
                  maxLines: 4,
                ),
                SizedBox(height: 8.h),
                Row(
                  children: <Widget>[
                    GestureDetector(
                      key: const ValueKey<String>('notif_nudge_654_on'),
                      behavior: HitTestBehavior.opaque,
                      onTap: _activate,
                      child: Container(
                        constraints: BoxConstraints(minHeight: 36.h),
                        alignment: Alignment.center,
                        padding: EdgeInsets.symmetric(horizontal: 16.w, vertical: 8.h),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(12.r),
                        ),
                        child: _busy
                            ? SizedBox(
                                width: 14.r,
                                height: 14.r,
                                child: const CircularProgressIndicator(strokeWidth: 2, color: a))
                            : InterText(
                                text: 'notif654_cta'.tr,
                                fontSize: 12.5.sp,
                                fontWeight: FontWeight.w800,
                                color: b,
                              ),
                      ),
                    ),
                    SizedBox(width: 10.w),
                    GestureDetector(
                      key: const ValueKey<String>('notif_nudge_654_later'),
                      behavior: HitTestBehavior.opaque,
                      onTap: _later,
                      child: Padding(
                        padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 9.h),
                        child: InterText(
                          text: 'notif654_later'.tr,
                          fontSize: 12.5.sp,
                          fontWeight: FontWeight.w700,
                          color: Colors.white,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
    final EdgeInsetsGeometry? pad = widget.padding;
    return pad == null ? card : Padding(padding: pad, child: card);
  }
}
