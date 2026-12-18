import 'dart:async';
import 'package:hopetsit/views/booking/handover/handover_kit667.dart' show hoName667;
import 'package:hopetsit/widgets/net_image620.dart';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/views/booking/widgets/rdv661.dart'
    show hubAllDayText664, rdvShortDay661;

/// v23.1.259 — Carte de confirmation de service (Daniel).
///
/// Affiche, sur l'écran détail réservation, l'état du flux de confirmation et
/// le bon bouton selon le rôle :
///   PROVIDER (sitter/walker) :
///     awaiting_start/none  → "J'ai récupéré l'animal"   (onStart)
///     in_progress          → "J'ai rendu l'animal"       (onComplete)
///     awaiting_confirmation→ "En attente de l'owner"     (info)
///     confirmed            → "Confirmé — paiement libéré"
///     disputed             → "Problème signalé"
///   OWNER :
///     awaiting_start/none  → "Pas encore démarré"
///     in_progress          → "Service en cours"
///     awaiting_confirmation→ carte CONFIRMER / SIGNALER UN PROBLÈME
///     confirmed            → "Confirmé"
///     disputed             → "Litige en cours"
///
/// Ne s'affiche que pour les réservations PAYÉES (le flux ne concerne que
/// l'argent en séquestre). Pour `confirmationStatus == 'none'` (bookings
/// payés avant que le backend ne pose 'awaiting_start') on traite comme
/// `awaiting_start` côté provider → le prestataire peut démarrer le service
/// et le système reste visible sur toute réservation payée.
///
/// v23.1.265 — Daniel : "les deux boutons tournent en même temps". Le `busy`
/// du parent est par-réservation, pas par-bouton → quand l'owner tape
/// CONFIRMER, le spinner s'affichait AUSSI sur SIGNALER. La carte est
/// désormais Stateful et mémorise quel bouton a été tapé (`_pending`) : seul
/// ce bouton-là tourne, l'autre est juste désactivé le temps de l'appel.
/// v565 (point 24 / contrat §7) — la carte devient la « chronologie de
/// remise » : prévu → récupéré → rendu → confirmé, lue depuis `timeline` et
/// `handover` quand le serveur les renvoie, sinon dérivée de
/// `confirmationStatus` (compatibilité listes / vieux backend). Elle affiche
/// aussi les rappels (30 min avant, retard 1 h), la photo/position de chaque
/// étape et, côté propriétaire, le bouton « Confirmer la récupération »
/// (`onConfirmPickup`) en plus de « Confirmer le rendu » (`onConfirm`).
/// Tous les nouveaux paramètres sont facultatifs : les anciens appels
/// (sans `booking`) continuent de marcher.
class ServiceConfirmationCard extends StatefulWidget {
  const ServiceConfirmationCard({
    super.key,
    required this.confirmationStatus,
    required this.role,
    required this.isPaid,
    this.busy = false,
    this.onStart,
    this.onComplete,
    this.onConfirm,
    this.onDispute,
    this.onConfirmPickup,
    this.booking,
    this.accent,
    this.onReview,
    this.reviewed = false,
    this.actionsInFooter = false,
    this.style667 = false,
  });

  /// 661 (Daniel 11/12 — « une seule action par étape ») : la fiche porte le
  /// bouton de l'étape dans sa barre du bas ; la carte n'est alors qu'une
  /// frise d'état, sans bouton (sauf « Signaler un problème », lien discret).
  final bool actionsInFooter;

  /// 667 (PAM, 15/12 — fiche de réservation « dans le même design » que les
  /// accueils v2) : carte crème SANS contour à ombre douce du rôle, titre
  /// Poppins, étapes à venir en brun pâle opaque. Faux par défaut : la carte
  /// de l'accueil (`home_quick_action_bar.dart`) garde son rendu.
  final bool style667;

  final String confirmationStatus;
  final String role; // 'owner' | 'sitter' | 'walker'
  final bool isPaid;
  final bool busy;
  final Future<void> Function()? onStart;
  final Future<void> Function()? onComplete;
  final Future<void> Function()? onConfirm;
  final Future<void> Function()? onDispute;
  /// v565 — owner : confirmer la récupération déclarée par le prestataire.
  final Future<void> Function()? onConfirmPickup;
  /// v565 — la réservation complète (chronologie, handover, dates, photos).
  final BookingModel? booking;
  /// v565 — couleur du rôle (orange owner / bleu sitter / vert walker).
  final Color? accent;
  /// v565 (point 38) — owner : noter le prestataire une fois le service
  /// confirmé. `reviewed` = avis déjà envoyé (le bouton devient « Modifier »).
  final Future<void> Function()? onReview;
  final bool reviewed;

  @override
  State<ServiceConfirmationCard> createState() =>
      _ServiceConfirmationCardState();
}

class _ServiceConfirmationCardState extends State<ServiceConfirmationCard> {
  /// Identifiant du bouton actuellement tapé ('start'|'complete'|'confirm'|
  /// 'dispute'|'confirm_pickup'). Seul ce bouton affiche le spinner.
  String? _pending;
  Timer? _tick;

  bool get _isProvider =>
      widget.role == 'sitter' || widget.role == 'walker';
  String get _status =>
      widget.confirmationStatus.isEmpty ? 'none' : widget.confirmationStatus;
  Color get _accent =>
      widget.accent ??
      (widget.role == 'walker'
          ? const Color(0xFF078A3C)
          : widget.role == 'sitter'
              ? const Color(0xFF2B6AFD)
              : AppColors.primaryColor);

  @override
  void initState() {
    super.initState();
    // Les rappels « dans X min » se recalculent chaque minute.
    _tick = Timer.periodic(const Duration(seconds: 60), (_) {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _tick?.cancel();
    super.dispose();
  }

  @override
  void didUpdateWidget(covariant ServiceConfirmationCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!widget.busy && _pending != null) {
      _pending = null;
    }
  }

  // ── État dérivé (handover > timeline > confirmationStatus) ───────────────
  BookingHandover? get _h => widget.booking?.handover;

  String? _tlAt(String step) {
    final tl = widget.booking?.timeline ?? const <BookingTimelineStep>[];
    for (final e in tl) {
      if (e.step == step && e.at != null) return e.at;
    }
    return null;
  }

  bool get _pickedUp {
    if (_h?.pickedUp == true) return true;
    if (_tlAt('picked_up') != null) return true;
    if ((widget.booking?.serviceStartedAt ?? '').isNotEmpty) return true;
    return _status == 'in_progress' ||
        _status == 'awaiting_confirmation' ||
        _status == 'confirmed';
  }

  bool get _pickupConfirmed =>
      _h?.pickupConfirmed == true || _tlAt('pickup_confirmed') != null;

  bool get _returned {
    if (_h?.returned == true) return true;
    if (_tlAt('returned') != null) return true;
    if ((widget.booking?.serviceEndedAt ?? '').isNotEmpty) return true;
    return _status == 'awaiting_confirmation' || _status == 'confirmed';
  }

  bool get _returnConfirmed =>
      _status == 'confirmed' ||
      _h?.returnConfirmed == true ||
      _tlAt('return_confirmed') != null;

  /// Le propriétaire doit confirmer la récupération (handover connu, action
  /// disponible).
  bool get _pickupAwaitingOwner =>
      _pickedUp && !_pickupConfirmed && _h != null && !_returned;

  String? get _pickedUpAt =>
      _h?.pickupProviderAt ?? _tlAt('picked_up') ?? widget.booking?.serviceStartedAt;
  String? get _pickupConfirmedAt =>
      _h?.pickupOwnerConfirmedAt ?? _h?.pickupAutoConfirmedAt ?? _tlAt('pickup_confirmed');
  String? get _returnedAt =>
      _h?.returnProviderAt ?? _tlAt('returned') ?? widget.booking?.serviceEndedAt;
  String? get _returnConfirmedAt =>
      _h?.returnOwnerConfirmedAt ??
      _h?.returnAutoConfirmedAt ??
      _tlAt('return_confirmed') ??
      _tlAt('completed');

  static String _fmt(BuildContext context, DateTime? d) {
    if (d == null) return '';
    final l = d.toLocal();
    final now = DateTime.now();
    // 657 — même mise en forme de l'heure que partout (« 1 h », « 1:00 AM »).
    final time = TimePhrase656.ofDate(l);
    final sameDay =
        l.year == now.year && l.month == now.month && l.day == now.day;
    if (sameDay) return time;
    // 661 — « Dec 17 » sortait en anglais (MaterialLocalizations sans les
    // délégués de la langue) : date dans la langue de l'app.
    return '${rdvShortDay661(l)} · $time';
  }

  /// 661 — « Prévu » d'un rendez-vous sans heure : « 17 déc. · dans la
  /// journée » (jamais « 1 h », minuit UTC lu à l'heure de Paris).
  String? _plannedLabel() {
    final b = widget.booking;
    if (b == null || !b.isDayOnly661) return null;
    final p = b.plannedStart;
    if (p == null) return hubAllDayText664(b);
    return '${rdvShortDay661(p)} · ${hubAllDayText664(b)}';
  }

  static DateTime? _parse(String? iso) =>
      iso == null ? null : DateTime.tryParse(iso);

  @override
  Widget build(BuildContext context) {
    if (!widget.isPaid) return const SizedBox.shrink();
    final st = _status;
    final accent = _accent;

    return Container(
      width: double.infinity,
      margin: EdgeInsets.only(top: 12.h),
      padding: EdgeInsets.all(16.w),
      // 661 (PAM, 2e passe) — carte du kit : surface, filet chaud, icône
      // discrète, titre anthracite (plus de liseré ni de tuile rouges).
      decoration: widget.style667
          ? BoxDecoration(
              color: D667.card(context),
              borderRadius: BorderRadius.circular(D667.rCard),
              boxShadow: D667.cardShadow(context, accent),
            )
          : BoxDecoration(
              color: U661.surface(context),
              borderRadius: BorderRadius.circular(U661.rCard),
              border: Border.all(color: U661.line(context), width: 1),
            ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              if (widget.style667)
                Container(
                  width: 36,
                  height: 36,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: D667.tint(context, accent),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Icon(Icons.verified_user_outlined, color: D667.onTint(context, accent), size: 19),
                )
              else
                Icon(Icons.verified_user_outlined, color: U661.muted(context), size: 19.sp),
              SizedBox(width: 10.w),
              Expanded(
                child: OneLine657(child: Text(
                  'service_card_header'.tr,
                  maxLines: 1,
                  style: widget.style667
                      ? T661.title(context, 18)
                      : T661.cardTitle(context).copyWith(fontSize: 16),
                )),
              ),
              if (_awaitingMe(st)) _badge(context, 'v565_ho_awaiting_you'.tr, accent),
            ],
          ),
          SizedBox(height: 12.h),
          _timeline(context, accent),
          ..._reminder(context),
          SizedBox(height: 10.h),
          ..._buildBody(context, st, accent),
        ],
      ),
    );
  }

  bool _awaitingMe(String st) {
    if (_isProvider) return false;
    if (st == 'confirmed' || st == 'disputed') return false;
    return (_pickupAwaitingOwner && widget.onConfirmPickup != null) ||
        st == 'awaiting_confirmation' ||
        (_returned && !_returnConfirmed);
  }

  Widget _badge(BuildContext context, String text, Color c) {
    return Container(
      padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 4.h),
      decoration: BoxDecoration(
        color: AppColors.softTint(c, 0.12),
        borderRadius: BorderRadius.circular(999),
      ),
      child: OneLine657(child: InterText(
        text: text,
        fontSize: 10.sp,
        fontWeight: FontWeight.w700,
        color: c,
        maxLines: 1,
      )),
    );
  }

  // ── Chronologie prévu / récupéré / rendu / confirmé ──────────────────────
  Widget _timeline(BuildContext context, Color accent) {
    final b = widget.booking;
    final planned = b?.plannedStart;
    final steps = <_Step>[
      _Step(
        label: 'v565_ho_step_planned'.tr,
        at: _plannedLabel() == null ? planned : null,
        atLabel: _plannedLabel(),
        done: true,
        current: !_pickedUp,
      ),
      _Step(
        label: 'v565_ho_step_picked_up'.tr,
        at: _parse(_pickedUpAt),
        done: _pickedUp,
        current: _pickedUp && !_returned,
        note: _pickedUp
            ? (_pickupConfirmed
                ? [
                    _h?.pickupAutoConfirmedAt != null
                        ? 'v565_ho_confirmed_auto'.tr
                        : 'v565_ho_confirmed_by_owner'.tr,
                    if (_parse(_pickupConfirmedAt) != null)
                      _fmt(context, _parse(_pickupConfirmedAt)),
                  ].join(' ')
                : (_h != null ? 'v565_ho_pending_owner'.tr : null))
            : null,
        photoUrl: b?.pickupProofUrl,
        hasGps: _h?.pickupLat != null,
      ),
      _Step(
        label: 'v565_ho_step_returned'.tr,
        at: _parse(_returnedAt),
        done: _returned,
        current: _returned && !_returnConfirmed,
        photoUrl: b?.returnProofUrl,
        hasGps: _h?.returnLat != null,
      ),
      _Step(
        label: 'v565_ho_step_confirmed'.tr,
        at: _parse(_returnConfirmedAt),
        done: _returnConfirmed,
        current: _returnConfirmed,
        note: _returnConfirmed
            ? (_h?.returnAutoConfirmedAt != null
                ? 'v565_ho_confirmed_auto'.tr
                : null)
            : null,
      ),
    ];

    // 667 — étape à venir : ton pâle OPAQUE du rôle (jamais un gris
    // translucide) quand la carte suit le nouveau design.
    final grey = widget.style667
        ? D667.line(context, accent)
        : AppColors.textSecondary(context).withValues(alpha: 0.35);
    return Column(
      children: [
        for (int i = 0; i < steps.length; i++)
          _stepRow(context, steps[i], accent, grey, last: i == steps.length - 1),
      ],
    );
  }

  Widget _stepRow(BuildContext context, _Step s, Color accent, Color grey,
      {required bool last}) {
    final c = s.done ? accent : grey;
    final primary = AppColors.textPrimary(context);
    final secondary = AppColors.textSecondary(context);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 22.w,
          child: Column(
            children: [
              Container(
                width: 14.w,
                height: 14.w,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: s.done ? accent : Colors.transparent,
                  border: Border.all(
                    color: s.current && !s.done ? accent : c,
                    width: 2,
                  ),
                ),
                child: s.done
                    ? Icon(Icons.check_rounded, size: 9.sp, color: Colors.white)
                    : null,
              ),
              if (!last)
                Container(
                  width: 2,
                  height: 22.h,
                  color: s.done ? accent.withValues(alpha: 0.5) : grey,
                ),
            ],
          ),
        ),
        SizedBox(width: 8.w),
        Expanded(
          child: Padding(
            padding: EdgeInsets.only(bottom: last ? 0 : 6.h),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Flexible(
                            child: OneLine657(child: InterText(
                              text: s.label,
                              fontSize: 13.sp,
                              fontWeight:
                                  s.done || s.current ? FontWeight.w700 : FontWeight.w500,
                              color: s.done || s.current ? primary : secondary,
                              maxLines: 1,
                            )),
                          ),
                          if (s.hasGps) ...[
                            SizedBox(width: 4.w),
                            Icon(Icons.location_on_rounded,
                                size: 13.sp, color: accent),
                          ],
                        ],
                      ),
                      if (s.at != null || s.note != null || s.atLabel != null)
                        InterText(
                          text: [
                            if (s.atLabel != null) s.atLabel!,
                            if (s.at != null) _fmt(context, s.at),
                            if (s.note != null) s.note!,
                          ].join(' · '),
                          fontSize: 11.sp,
                          color: secondary,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                        ),
                    ],
                  ),
                ),
                if ((s.photoUrl ?? '').isNotEmpty) ...[
                  SizedBox(width: 8.w),
                  GestureDetector(
                    onTap: () => _openPhoto(context, s.photoUrl!),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(8.r),
                      child: CachedNetworkImage(
                        imageUrl: s.photoUrl!,
                        width: 34.w,
                        height: 34.w,
                        fit: BoxFit.cover,
                        errorWidget: (_, __, ___) => const SizedBox.shrink(),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      ],
    );
  }

  void _openPhoto(BuildContext context, String url) {
    showDialog<void>(
      context: context,
      barrierColor: D667.veilOf(context), // 667 — voile brun
      builder: (ctx) => Dialog(
        backgroundColor: Colors.transparent,
        insetPadding: EdgeInsets.all(16.w),
        child: GestureDetector(
          onTap: () => Navigator.of(ctx).pop(),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(16.r),
            child: CachedNetworkImage(errorWidget: (_, __, ___) => const NetImageFallback620(), imageUrl: url, fit: BoxFit.contain),
          ),
        ),
      ),
    );
  }

  // ── Rappels (30 min avant / à l'heure / retard 1 h) ──────────────────────
  List<Widget> _reminder(BuildContext context) {
    final b = widget.booking;
    if (b == null || _status == 'confirmed' || _status == 'disputed') {
      return const [];
    }
    final now = DateTime.now();
    String? text;
    Color color = _accent;
    if (!_pickedUp) {
      // 661 — rendez-vous sans heure : pas de « dans 30 min » ni de « en
      // retard » calculés sur minuit UTC.
      final start = b.isDayOnly661 ? null : b.plannedStart;
      if (start != null) {
        final diff = start.difference(now);
        if (diff.inMinutes > 0 && diff.inMinutes <= 30) {
          text = 'v565_ho_reminder_pickup'.tr
              .replaceAll('@min', diff.inMinutes.toString());
        } else if (diff.inMinutes <= 0 && now.difference(start).inMinutes < 60) {
          text = 'v565_ho_pickup_now'.tr;
        } else if (now.difference(start).inMinutes >= 60 &&
            now.difference(start).inHours < 48) {
          text = 'v565_ho_pickup_overdue'.tr;
          color = const Color(0xFFE28800);
        }
      }
    } else if (!_returned) {
      final end = b.plannedEnd;
      if (end != null) {
        final diff = end.difference(now);
        if (diff.inMinutes > 0 && diff.inMinutes <= 30) {
          text = 'v565_ho_reminder_return'.tr
              .replaceAll('@min', diff.inMinutes.toString());
        } else if (diff.inMinutes <= 0 && now.difference(end).inMinutes < 60) {
          text = 'v565_ho_return_now'.tr;
        }
      }
    }
    if (text == null) return const [];
    return [
      SizedBox(height: 10.h),
      Container(
        width: double.infinity,
        padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 8.h),
        decoration: BoxDecoration(
          color: AppColors.softTint(color, 0.10),
          borderRadius: BorderRadius.circular(12.r),
        ),
        child: Row(
          children: [
            // Audit mode sombre — l'orange owner #C92A12 en texte tombait à
            // 1,8:1 sur le fond sombre.
            Icon(Icons.alarm_rounded,
                size: 16.sp, color: AppColors.accentOn(context, color)),
            SizedBox(width: 8.w),
            Expanded(
              child: InterText(
                text: text,
                fontSize: 12.sp,
                fontWeight: FontWeight.w600,
                color: AppColors.accentOn(context, color),
              ),
            ),
          ],
        ),
      ),
    ];
  }

  // ── Corps : boutons et états ─────────────────────────────────────────────
  List<Widget> _buildBody(BuildContext context, String st, Color accent) {
    if (widget.actionsInFooter) return _statusOnly(context, st);
    if (st == 'confirmed') {
      return [
        _infoLine(context, 'service_card_confirmed'.tr, green: true),
        if (!_isProvider && widget.onReview != null) ...[
          SizedBox(height: 10.h),
          _actionButton(
            action: 'review',
            label: widget.reviewed
                ? 'v565_review_edit'.tr
                : 'booking_leave_review'.tr,
            icon: Icons.star_rounded,
            onTap: widget.onReview,
            color: const Color(0xFFF09300),
            outlined: widget.reviewed,
          ),
        ],
      ];
    }
    if (st == 'disputed') {
      return [
        _infoLine(
          context,
          (_isProvider ? 'service_card_disputed_provider' : 'service_card_disputed_owner').tr,
          warn: true,
        ),
      ];
    }

    if (_isProvider) {
      if (_returned && !_returnConfirmed) {
        return [
          _infoLine(context, 'service_card_awaiting_owner'.tr),
          SizedBox(height: 4.h),
          _hint(context, _returnRule667),
        ];
      }
      if (_pickedUp) {
        return [
          if (_h != null && !_pickupConfirmed) ...[
            _infoLine(context, 'v565_ho_pending_owner_pickup'.tr),
            SizedBox(height: 4.h),
            _hint(context, 'v565_ho_auto_confirm_hint'.tr),
          ] else
            _infoLine(context, 'service_card_in_progress'.tr),
          SizedBox(height: 10.h),
          _actionButton(
            action: 'complete',
            label: 'v565_ho_btn_returned'.tr,
            icon: Icons.home_rounded,
            onTap: widget.onComplete,
            color: const Color(0xFF078A3C),
          ),
        ];
      }
      return [
        _actionButton(
          action: 'start',
          label: 'v565_ho_btn_picked_up'.tr,
          icon: Icons.pets_rounded,
          onTap: widget.onStart,
          color: accent,
        ),
      ];
    }

    // OWNER
    if (_returned && !_returnConfirmed) {
      return [
        InterText(
          text: 'service_card_owner_confirm_desc'.tr,
          fontSize: 13.sp,
          color: AppColors.textSecondary(context),
        ),
        SizedBox(height: 4.h),
        _hint(context, _returnRule667),
        SizedBox(height: 12.h),
        Row(
          children: [
            Expanded(
              child: _actionButton(
                action: 'confirm',
                label: 'v565_ho_btn_confirm_return'.tr,
                icon: Icons.check_circle_rounded,
                onTap: widget.onConfirm,
                color: const Color(0xFF078A3C),
              ),
            ),
            SizedBox(width: 10.w),
            Expanded(
              child: _actionButton(
                action: 'dispute',
                label: 'service_card_dispute_btn'.tr,
                onTap: widget.onDispute,
                color: const Color(0xFFE63131),
                outlined: true,
              ),
            ),
          ],
        ),
      ];
    }
    if (_pickupAwaitingOwner && widget.onConfirmPickup != null) {
      return [
        InterText(
          text: 'v565_ho_owner_confirm_pickup_desc'.tr,
          fontSize: 13.sp,
          color: AppColors.textSecondary(context),
        ),
        SizedBox(height: 4.h),
        _hint(context, 'v565_ho_auto_confirm_hint'.tr),
        SizedBox(height: 12.h),
        _actionButton(
          action: 'confirm_pickup',
          label: 'v565_ho_btn_confirm_pickup'.tr,
          icon: Icons.check_circle_rounded,
          onTap: widget.onConfirmPickup,
          color: accent,
        ),
      ];
    }
    if (_pickedUp) {
      return [_infoLine(context, 'service_card_owner_in_progress'.tr)];
    }
    return [_infoLine(context, 'service_card_owner_not_started'.tr)];
  }

  /// 661 — frise seule : l'état en une phrase, l'action est en bas de la
  /// fiche. Seul « Signaler un problème » reste ici (lien discret, au retour).
  List<Widget> _statusOnly(BuildContext context, String st) {
    if (st == 'confirmed') {
      return [_infoLine(context, 'service_card_confirmed'.tr, green: true)];
    }
    if (st == 'disputed') {
      return [
        _infoLine(
          context,
          (_isProvider ? 'service_card_disputed_provider' : 'service_card_disputed_owner').tr,
          warn: true,
        ),
      ];
    }
    if (_isProvider) {
      if (_returned && !_returnConfirmed) {
        return [
          _infoLine(context, 'service_card_awaiting_owner'.tr),
          SizedBox(height: 4.h),
          _hint(context, _returnRule667),
        ];
      }
      if (_pickedUp && _h != null && !_pickupConfirmed) {
        return [_infoLine(context, 'v565_ho_pending_owner_pickup'.tr)];
      }
      if (_pickedUp) return [_infoLine(context, 'service_card_in_progress'.tr)];
      return const <Widget>[];
    }
    if (_returned && !_returnConfirmed) {
      return [
        InterText(
          text: 'service_card_owner_confirm_desc'.tr,
          fontSize: 13.sp,
          color: AppColors.textSecondary(context),
        ),
        SizedBox(height: 4.h),
        _hint(context, _returnRule667),
        if (widget.onDispute != null)
          Align(
            alignment: Alignment.centerLeft,
            child: Link661(
              key: const ValueKey<String>('rdv661_dispute'),
              label: 'service_card_dispute_btn'.tr,
              icon: Icons.report_gmailerrorred_rounded,
              color: AppColors.textSecondary(context),
              onTap: widget.busy ? null : () => widget.onDispute!(),
            ),
          ),
      ];
    }
    if (_pickupAwaitingOwner) {
      return [
        InterText(
          text: 'v565_ho_owner_confirm_pickup_desc'.tr,
          fontSize: 13.sp,
          color: AppColors.textSecondary(context),
        ),
        SizedBox(height: 4.h),
        _hint(context, 'v565_ho_auto_confirm_hint'.tr),
      ];
    }
    if (_pickedUp) return [_infoLine(context, 'service_card_owner_in_progress'.tr)];
    return [_infoLine(context, 'service_card_owner_not_started'.tr)];
  }

  /// 667 — la vraie règle du versement au retour : tout de suite si le
  /// propriétaire confirme, sinon 48 h après (l'ancien texte disait 2 h, qui ne
  /// vaut que pour la récupération).
  String get _returnRule667 {
    final BookingModel? b = widget.booking;
    final String name = b == null ? (_isProvider ? 'role_owner' : 'role_sitter').tr : hoName667(b, isOwner: !_isProvider);
    return (_isProvider ? 'ho667_rule_p' : 'ho667_rule_o').tr.replaceAll('{name}', name);
  }

  Widget _hint(BuildContext context, String text) {
    return InterText(
      text: text,
      fontSize: 11.sp,
      color: AppColors.textSecondary(context),
    );
  }

  Widget _infoLine(BuildContext context, String text,
      {bool green = false, bool warn = false}) {
    final c = green
        ? const Color(0xFF078A3C)
        : warn
            ? const Color(0xFFE63131)
            : AppColors.textSecondary(context);
    final Widget line = InterText(
      text: text,
      fontSize: 13.sp,
      fontWeight: (green || warn) ? FontWeight.w700 : FontWeight.w500,
      color: c,
    );
    if (!green && !warn) return line;
    // 657 — icône du kit à la place de l'émoji (coche verte / alerte).
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: EdgeInsets.only(top: 1.h),
          child: Icon(
            green ? Icons.check_circle_rounded : Icons.warning_amber_rounded,
            size: 16.sp,
            color: c,
          ),
        ),
        SizedBox(width: 6.w),
        Expanded(child: line),
      ],
    );
  }

  Widget _actionButton({
    required String action,
    required String label,
    required Future<void> Function()? onTap,
    required Color color,
    IconData? icon,
    bool outlined = false,
  }) {
    final spinning = widget.busy && _pending == action;
    final disabled = widget.busy || onTap == null;
    // Audit mode sombre — en variante « outlined » la couleur de statut sert
    // de TEXTE sur le fond sombre : les rouges/verts foncés (#DC2626,
    // #15803D) y tombent sous 3:1. Le bouton PLEIN garde sa couleur exacte
    // (texte blanc dessus).
    final Color fg = outlined ? AppColors.accentOn(context, color) : Colors.white;
    return SizedBox(
      width: double.infinity,
      child: ElevatedButton(
        onPressed: disabled
            ? null
            : () {
                setState(() => _pending = action);
                onTap();
              },
        style: ElevatedButton.styleFrom(
          backgroundColor: outlined ? Colors.transparent : color,
          foregroundColor: fg,
          disabledBackgroundColor:
              outlined ? Colors.transparent : color.withValues(alpha: 0.4),
          elevation: 0,
          side: outlined ? BorderSide(color: fg, width: 1.3) : null,
          padding: EdgeInsets.symmetric(vertical: 13.h, horizontal: 10.w),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14.r),
          ),
        ),
        child: spinning
            ? SizedBox(
                width: 18.w,
                height: 18.w,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: fg,
                ),
              )
            : Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (icon != null) ...[
                    Icon(icon, size: 16.sp, color: fg),
                    SizedBox(width: 6.w),
                  ],
                  Flexible(
                    child: OneLine657(alignment: Alignment.center, child: InterText(
                      text: label,
                      fontSize: 13.sp,
                      fontWeight: FontWeight.w700,
                      color: fg,
                      textAlign: TextAlign.center,
                      maxLines: 1,
                    )),
                  ),
                ],
              ),
      ),
    );
  }
}

class _Step {
  final String label;
  final DateTime? at;
  final bool done;
  final bool current;
  final String? note;
  final String? photoUrl;
  final bool hasGps;

  /// 661 — texte tout fait à la place de [at] (jour seul).
  final String? atLabel;
  const _Step({
    required this.label,
    required this.at,
    this.atLabel,
    required this.done,
    required this.current,
    this.note,
    this.photoUrl,
    this.hasGps = false,
  });
}
