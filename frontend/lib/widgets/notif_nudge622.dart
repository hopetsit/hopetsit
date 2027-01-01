// 622 (PAM, 25/10/2026) — rappel « Active les notifications » pour les
// GARDIENS et PROMENEURS (Daniel : « quand un propriétaire publie, les gens
// autour reçoivent la notif sans le bandeau de la page d'accueil »).
// Mesure serveur de BOB : une partie des prestataires prévenus n'ont rien vu
// hors de l'app. Jusqu'ici, un prestataire qui avait dit « Plus tard » ou
// refusé n'était plus jamais relancé (seul l'écran caché « Tester mes
// notifications » le proposait). Cette carte n'apparaît que si l'autorisation
// manque ; « Activer » ouvre la fenêtre système (jamais répondu) ou les
// Réglages de l'app (refusé) ; « Plus tard » la masque 7 jours.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:permission_handler/permission_handler.dart' show openAppSettings;

import '../services/push_notification_service.dart';
import '../utils/app_colors.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// Clé locale : date (ms) jusqu'à laquelle le rappel est masqué.
const String kNotifNudgeSnoozeKey622 = 'notif_nudge_snooze_622';

/// Règle pure (testée) : montrer le rappel ?
bool notifNudgeVisible622({
  required String role,
  required bool needsPermission,
  int? snoozedUntilMs,
  DateTime? now,
}) {
  final r = role.toLowerCase();
  if (r != 'sitter' && r != 'walker') return false;
  if (!needsPermission) return false;
  final t = (now ?? DateTime.now()).millisecondsSinceEpoch;
  return snoozedUntilMs == null || t >= snoozedUntilMs;
}

class NotifNudge622 extends StatefulWidget {
  const NotifNudge622({super.key, required this.role, this.statusOverride});

  /// 'sitter' | 'walker' (rien pour un propriétaire).
  final String role;

  /// Tests seulement : état d'autorisation imposé.
  final Future<bool> Function()? statusOverride;

  @override
  State<NotifNudge622> createState() => _NotifNudge622State();
}

class _NotifNudge622State extends State<NotifNudge622> with WidgetsBindingObserver {
  bool _show = false;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    PushNotificationService.permissionAnswered676.addListener(_onAnswered676);
    unawaited(_refresh());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    PushNotificationService.permissionAnswered676.removeListener(_onAnswered676);
    super.dispose();
  }

  /// 676 — réponse donnée par un autre chemin (question de l'entrée…). Le
  /// bouton de cette carte, lui, finit son propre geste.
  void _onAnswered676() {
    if (mounted && !_busy) unawaited(_refresh());
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Retour des Réglages : la carte disparaît dès que c'est autorisé.
    if (state == AppLifecycleState.resumed) unawaited(_refresh());
  }

  int? _snoozedUntil() {
    try {
      final v = GetStorage().read(kNotifNudgeSnoozeKey622);
      return v is int ? v : null;
    } catch (_) {
      return null;
    }
  }

  Future<bool> _needsPermission() async {
    if (widget.statusOverride != null) return widget.statusOverride!();
    if (!Get.isRegistered<PushNotificationService>()) return false;
    final st = await Get.find<PushNotificationService>().authorizationStatus();
    return PushNotificationService.needsNudge622(st);
  }

  Future<void> _refresh() async {
    final needs = await _needsPermission();
    if (!mounted) return;
    final show = notifNudgeVisible622(
        role: widget.role, needsPermission: needs, snoozedUntilMs: _snoozedUntil());
    if (show != _show) setState(() => _show = show);
  }

  Future<void> _activate() async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      var granted = false;
      if (Get.isRegistered<PushNotificationService>()) {
        granted = await Get.find<PushNotificationService>().requestFromNudge622();
      }
      if (!granted) await openAppSettings();
    } catch (_) {/* jamais bloquant */}
    if (mounted) setState(() => _busy = false);
    await _refresh();
  }

  void _later() {
    try {
      GetStorage().write(kNotifNudgeSnoozeKey622,
          DateTime.now().add(const Duration(days: 7)).millisecondsSinceEpoch);
    } catch (_) {}
    setState(() => _show = false);
  }

  @override
  Widget build(BuildContext context) {
    if (!_show) return const SizedBox.shrink();
    final bool walker = widget.role.toLowerCase() == 'walker';
    // Couleur du rôle : bleu gardien, vert promeneur (jamais de gris).
    // 667 — carte crème des maquettes : case d'icône, titre, phrase, puis
    // « Activer » plein et « Plus tard » en pilule pâle.
    final Color a = walker ? AppColors.walkerAccent : const Color(0xFF2B6AFD);
    return Padding(
      key: const ValueKey<String>('notif_nudge_622'),
      padding: EdgeInsets.only(bottom: 12.h, top: 8.h),
      child: RemindCard667(
        icon: Icons.notifications_active_rounded,
        accent: a,
        title: 'notif622_title'.tr,
        body: (walker ? 'notif622_body_walker' : 'notif622_body_sitter').tr,
        actions: <Widget>[
          Primary661(
            key: const ValueKey<String>('notif_nudge_622_on'),
            label: 'notif622_cta'.tr,
            accent: a,
            height: 46,
            loading: _busy,
            onTap: _busy ? null : _activate,
          ),
          Secondary661(
            key: const ValueKey<String>('notif_nudge_622_later'),
            label: 'notif622_later'.tr,
            accent: a,
            height: 46,
            onTap: _later,
          ),
        ],
      ),
    );
  }
}
