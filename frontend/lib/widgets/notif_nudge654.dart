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
import 'package:hopetsit/widgets/ui661.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:permission_handler/permission_handler.dart' show openAppSettings;

import '../services/funnel654.dart';
import '../services/push_notification_service.dart';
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

  /// 661 (B) — une demande vient d'être publiée et l'écran « Demande
  /// publiée » (qui posait la question des notifications) n'existe plus :
  /// le rappel de l'accueil s'affiche alors UNE fois même s'il a été vu
  /// dans les dernières 24 h (le reste des règles ne change pas).
  static bool forceNextOwner661 = false;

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
    if (oldWidget.hasOpenRequest != widget.hasOpenRequest || oldWidget.role != widget.role ||
        (NotifNudge654.forceNextOwner661 && !_show)) {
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
    // 661 — une nouvelle demande publiée rouvre la question, même après un
    // « Plus tard » donné plus tôt sur cet écran.
    if (NotifNudge654.forceNextOwner661 && widget.surface == 'accueil') _dismissed = false;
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
    final bool forced661 = NotifNudge654.forceNextOwner661 && widget.surface == 'accueil';
    final bool show = notifNudgeVisible654(
      role: widget.role,
      needsPermission: needs,
      hasOpenRequest: widget.hasOpenRequest,
      lastShownMs: forced661 ? null : _lastShown(),
    );
    if (!show) return;
    if (forced661) NotifNudge654.forceNextOwner661 = false;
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
    // 661 (PAM, 2e passe — ZOE r10 : bannière rouge en dégradé au milieu de
    // l'accueil) — carte du kit : surface claire à filet, cloche discrète,
    // texte anthracite, « Activer » plein à plat, « Plus tard » discret.
    const Color a = Color(0xFFC92A12);
    final Widget card = Container(
      key: const ValueKey<String>('notif_nudge_654'),
      padding: EdgeInsets.fromLTRB(16.w, 14.h, 12.w, 12.h),
      decoration: BoxDecoration(
        color: U661.surface(context),
        borderRadius: BorderRadius.circular(U661.rCard),
        border: Border.all(color: U661.line(context)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Container(
            width: 36.r,
            height: 36.r,
            decoration: BoxDecoration(
              color: U661.quiet(context),
              shape: BoxShape.circle,
            ),
            child: Icon(Icons.notifications_none_rounded, color: U661.soft(context), size: 20.r),
          ),
          SizedBox(width: 12.w),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                Text('notif654_title'.tr, maxLines: 2, style: T661.bodyStrong(context)),
                SizedBox(height: 2.h),
                Text('notif654_body'.tr, maxLines: 4, style: T661.caption(context)),
                SizedBox(height: 10.h),
                Row(
                  children: <Widget>[
                    GestureDetector(
                      key: const ValueKey<String>('notif_nudge_654_on'),
                      behavior: HitTestBehavior.opaque,
                      onTap: _activate,
                      child: Container(
                        // 662 — zone d'appui ≥ 48 dp (norme).
                        constraints: const BoxConstraints(minHeight: U661.hTap, minWidth: U661.hTap),
                        alignment: Alignment.center,
                        padding: EdgeInsets.symmetric(horizontal: 16.w, vertical: 8.h),
                        decoration: BoxDecoration(
                          color: a,
                          borderRadius: BorderRadius.circular(U661.rChip),
                        ),
                        child: _busy
                            ? SizedBox(
                                width: 14.r,
                                height: 14.r,
                                child: const CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                            : Text('notif654_cta'.tr,
                                style: T661.button(Colors.white).copyWith(fontSize: 13.5)),
                      ),
                    ),
                    SizedBox(width: 10.w),
                    GestureDetector(
                      key: const ValueKey<String>('notif_nudge_654_later'),
                      behavior: HitTestBehavior.opaque,
                      onTap: _later,
                      child: Container(
                        constraints: const BoxConstraints(minHeight: U661.hTap, minWidth: U661.hTap),
                        alignment: Alignment.center,
                        padding: EdgeInsets.symmetric(horizontal: 12.w),
                        child: Text('notif654_later'.tr,
                            style: T661.caption(context, color: U661.soft(context))
                                .copyWith(fontSize: 13.5, fontWeight: FontWeight.w600)),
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
