// 624 (PAM, 26/10/2026) — « Poser mes dates » : petite feuille avec les DATES
// SEULES (une date + une heure pour une balade), comme `PostDatesEditor620`
// du site de LEO. Aucun code postal, aucun animal, aucun lieu : FLO a mesuré
// que 27 demandes réelles sur 28 n'ont pas de code postal, et l'ancien
// formulaire complet l'exigeait (publish_reservation_request_controller).
// PATCH /posts/:id { dateMode, startDate, endDate } : le serveur recalcule les
// candidatures en attente (totaux frais compris) et prévient les candidats.
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/server_error_message.dart';
import 'package:hopetsit/utils/pay_state667.dart';
import 'package:hopetsit/utils/dates_notice667.dart';
import 'package:hopetsit/utils/service_day650.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/time_sheet667.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:intl/intl.dart';

import '../../../../controllers/applications_controller.dart';
import '../../../../models/post_model.dart';
import '../../../../repositories/post_repository.dart';
import '../../../../utils/app_colors.dart';
import '../../../../utils/bottom_inset.dart';
import '../../../../utils/post_date_label.dart';
import '../../../../widgets/action_banner_kit.dart';
import '../../../../widgets/app_text.dart';
import 'pets_count667.dart';

/// Vrai si la demande est une balade seule (une date + une heure).
bool postIsWalkOnly2610(PostModel p) =>
    p.serviceTypes.isNotEmpty && p.serviceTypes.every((s) => s == 'dog_walking');

/// Dates envoyées au serveur. Balade : début = jour + heure locale, fin =
/// début + durée (60 min par défaut, 15 au moins). Garde : jour début / fin.
/// Renvoie null si la saisie est incomplète ou dans le désordre. Pure.
({String dateMode, DateTime start, DateTime end})? postDatesPayload2610({
  required bool walk,
  required String mode,
  required DateTime? startDay,
  required DateTime? endDay,
  TimeOfDay? time,
  int? walkMinutes,
}) {
  if (startDay == null) return null;
  if (walk) {
    final t = time ?? const TimeOfDay(hour: 10, minute: 0);
    final s = DateTime(startDay.year, startDay.month, startDay.day, t.hour, t.minute);
    final m = (walkMinutes ?? 60) < 15 ? 15 : (walkMinutes ?? 60);
    return (dateMode: 'exact', start: s, end: s.add(Duration(minutes: m)));
  }
  if (endDay == null) return null;
  final s = DateTime(startDay.year, startDay.month, startDay.day);
  final e = DateTime(endDay.year, endDay.month, endDay.day);
  if (e.isBefore(s)) return null;
  return (dateMode: mode == 'approx' ? 'approx' : 'exact', start: s, end: e);
}

class PostDatesSheet2610 {
  PostDatesSheet2610._();

  /// Ouvre la feuille ; renvoie vrai si les dates (ou le nombre d'animaux,
  /// 667) ont été enregistrés.
  static Future<bool> show(BuildContext context, PostModel post) async {
    final r = await showModalBottomSheet<bool>(
      context: context,
      barrierColor: D667.veilOf(context), // 667 — voile brun
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: Colors.transparent,
      builder: (_) => _DatesSheet(post: post),
    );
    return r == true;
  }
}

class _DatesSheet extends StatefulWidget {
  const _DatesSheet({required this.post});
  final PostModel post;

  @override
  State<_DatesSheet> createState() => _DatesSheetState();
}

class _DatesSheetState extends State<_DatesSheet> {
  late String _mode = widget.post.dateMode == 'approx' ? 'approx' : 'exact';
  DateTime? _start;
  DateTime? _end;
  TimeOfDay _time = const TimeOfDay(hour: 10, minute: 0);
  bool _busy = false;
  String _err = '';
  // 667 (18/12/2026) — nombre d'animaux, et l'état de départ des dates : on
  // n'envoie que ce qui a changé ; rien n'a changé = « Enregistrer » inactif.
  late final int _pets0 = startPets667(widget.post);
  late int _pets = _pets0;
  late final String _mode0;
  DateTime? _start0;
  DateTime? _end0;
  late final TimeOfDay _time0;

  bool get _walk => postIsWalkOnly2610(widget.post);

  static bool _sameDay(DateTime? a, DateTime? b) =>
      (a == null && b == null) ||
      (a != null && b != null && a.year == b.year && a.month == b.month && a.day == b.day);

  bool get _datesChanged {
    if (!_sameDay(_start, _start0)) return true;
    if (_walk) return _time != _time0;
    return !_sameDay(_end, _end0) || _mode != _mode0;
  }

  bool get _petsChanged => _pets != _pets0;

  @override
  void initState() {
    super.initState();
    final p = widget.post;
    if (p.dateMode != 'tbd') {
      // 650e (ZOE) — demande « jour seul » (minuit UTC) : le jour écrit par
      // le serveur (un jour de moins à Dallas sinon) et PAS d'heure inventée
      // (« 01:00 » à Paris).
      _start = PostDateLabel.shown650(p, p.startDate);
      _end = PostDateLabel.shown650(p, p.endDate);
      final s = PostDateLabel.hasRealTime(p) ? p.startDate?.toLocal() : null;
      if (s != null && (s.hour != 0 || s.minute != 0)) {
        _time = TimeOfDay(hour: s.hour, minute: s.minute);
      }
    }
    _start0 = _start;
    _end0 = _end;
    _time0 = _time;
    _mode0 = _mode;
  }

  String _fmt(DateTime? d) => d == null
      ? '—'
      : DateFormat.yMMMEd(Get.locale?.languageCode ?? 'fr').format(d);

  Future<void> _pickDay({required bool start}) async {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final first = start ? today : (_start ?? today);
    final init = (start ? _start : _end) ?? first;
    final d = await showDatePicker(
      context: context,
      barrierColor: D667.veilOf(context), // 667 — voile brun
      initialDate: init.isBefore(first) ? first : init,
      firstDate: first,
      lastDate: today.add(const Duration(days: 730)),
    );
    if (d == null || !mounted) return;
    setState(() {
      _err = '';
      if (start) {
        _start = d;
        // Fin pré-remplie au jour du début (comme le site).
        if (_end == null || _end!.isBefore(d)) _end = d;
      } else {
        _end = d;
      }
    });
  }

  Future<void> _pickTime() async {
    final t = await showTimeSheet667(context, initial: _time); // 667 — choix de l'heure commun
    if (t != null && mounted) setState(() => _time = t);
  }

  Future<void> _save() async {
    // 667 — double appui : un seul envoi.
    if (_busy) return;
    final bool dates = _datesChanged;
    final int? pets = _petsChanged ? _pets : null;
    if (!dates && pets == null) {
      // Demande « à prévoir » sans date choisie : on dit ce qui manque.
      if (_start == null) setState(() => _err = 'cand2610_dates_period_required'.tr);
      return;
    }
    if (!dates) return _savePetsOnly(pets!);
    final pl = postDatesPayload2610(
      walk: _walk,
      mode: _mode,
      startDay: _start,
      endDay: _end,
      time: _time,
      walkMinutes: widget.post.walkDurationMinutes,
    );
    if (pl == null) {
      setState(() => _err = (_start == null || (!_walk && _end == null))
          ? 'cand2610_dates_period_required'.tr
          : 'cand2610_dates_order'.tr);
      return;
    }
    setState(() {
      _busy = true;
      _err = '';
    });
    try {
      final Map<String, dynamic> res667 = await Get.find<PostRepository>().updatePost(
        widget.post.id,
        dateMode: pl.dateMode,
        // Balade : instant précis (heure locale → UTC) ; garde : le jour à
        // 00 h UTC, comme le site (`new Date("AAAA-MM-JJ").toISOString()`).
        startDate: _walk
            ? pl.start.toUtc()
            : DateTime.utc(pl.start.year, pl.start.month, pl.start.day),
        endDate: _walk
            ? pl.end.toUtc()
            : DateTime.utc(pl.end.year, pl.end.month, pl.end.day),
        // 650f (30/11/2026) — jours choisis sur place, et garde = jour seul
        // (dates à minuit UTC sans heure), balade = vraie heure.
        startDay: ServiceDay650.format(pl.start),
        endDay: ServiceDay650.format(pl.end),
        dayOnly: !_walk,
        // 667 — même envoi que les dates, seulement s'il a changé.
        animalCount: pets,
      );
      // Les totaux recalculés par le serveur s'affichent tout de suite.
      if (Get.isRegistered<ApplicationsController>()) {
        await Get.find<ApplicationsController>().loadApplications();
      }
      // 667 — nouveau compte de jours ou nouveau prix : lu avant de continuer.
      await acknowledgeDates667(res667);
      if (mounted) Navigator.of(context).pop(true);
      showDatesNotice667(res667); // accord de prix tombé, candidat à rechoisir
    } catch (e) {
      _fail(e);
    }
  }

  /// 667 — seul le nombre d'animaux change : les dates ne sont pas renvoyées.
  Future<void> _savePetsOnly(int pets) async {
    setState(() {
      _busy = true;
      _err = '';
    });
    try {
      await Get.find<PostRepository>().updatePost(widget.post.id, animalCount: pets);
      if (Get.isRegistered<ApplicationsController>()) {
        await Get.find<ApplicationsController>().loadApplications();
      }
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      _fail(e);
    }
  }

  /// Erreur : la feuille reste ouverte, rien n'est perdu (409 payée : dit).
  void _fail(Object e) {
    if (!mounted) return;
    setState(() {
      _busy = false;
      _err = postLockedText667(e).isNotEmpty
          ? postLockedText667(e)
          : (payRefusalOf667(e) == PayRefusal667.other ? 'cand2610_editor_error'.tr : errorKeyFor(e).tr);
    });
  }

  Widget _field(String label, String value, VoidCallback onTap, Key key) {
    return Expanded(
      child: GestureDetector(
        key: key,
        behavior: HitTestBehavior.opaque,
        onTap: _busy ? null : onTap,
        child: Container(
          padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 10.h),
          decoration: BoxDecoration(
            color: AppColors.card(context),
            borderRadius: BorderRadius.circular(12.r),
            border: Border.all(color: AppColors.primaryColor.withValues(alpha: 0.45)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              InterText(
                text: label,
                fontSize: 11.sp,
                fontWeight: FontWeight.w600,
                color: AppColors.textSecondary(context),
              ),
              SizedBox(height: 3.h),
              OneLine657(child: InterText(
                text: value,
                fontSize: 14.sp,
                fontWeight: FontWeight.w700,
                color: AppColors.textPrimary(context),
                maxLines: 1,
              )),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final tone = AppColors.primaryColor;
    // 667 — texte sur teinte pâle : D667.onTint (l'ancien accentOn faisait
    // 3,8 de contraste sur « Dates précises »).
    final on = D667.onTint(context, tone);
    Widget modeChip(String m) {
      final sel = _mode == m;
      return GestureDetector(
        key: Key('dates2610_mode_$m'),
        onTap: _busy ? null : () => setState(() => _mode = m),
        child: Container(
          padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 8.h),
          decoration: BoxDecoration(
            color: sel ? D667.tint(context, tone) : AppColors.card(context),
            borderRadius: BorderRadius.circular(999),
            border: Border.all(color: sel ? tone : AppColors.divider(context), width: 1.5),
          ),
          child: InterText(
            text: 'cand2610_mode_$m'.tr,
            fontSize: 13.sp,
            fontWeight: FontWeight.w700,
            color: sel ? on : AppColors.textPrimary(context),
          ),
        ),
      );
    }

    final approx = !_walk && _mode == 'approx';
    return Container(
      key: const Key('dates2610_sheet'),
      decoration: BoxDecoration(
        color: AppColors.scaffold(context),
        borderRadius: BorderRadius.vertical(top: Radius.circular(20.r)),
      ),
      padding: EdgeInsets.fromLTRB(16.w, 12.h, 16.w, 18.h + appBottomInset(context)),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Center(
            child: Container(
              width: 44.w,
              height: 4.h,
              margin: EdgeInsets.only(bottom: 12.h),
              decoration: BoxDecoration(
                color: AppColors.divider(context),
                borderRadius: BorderRadius.circular(2.r),
              ),
            ),
          ),
          Row(
            children: [
              Icon(Icons.edit_calendar_rounded, size: 20.sp, color: on),
              SizedBox(width: 8.w),
              Expanded(
                child: PoppinsText(
                  // 667 — « Changer mes dates ou mes animaux » (mots du site),
                  // sur deux lignes si besoin, jamais coupé.
                  text: 'pets667_title'.tr,
                  fontSize: 16.sp,
                  fontWeight: FontWeight.w800,
                  color: AppColors.textPrimary(context),
                ),
              ),
            ],
          ),
          SizedBox(height: 12.h),
          if (!_walk) ...[
            Wrap(spacing: 8.w, children: [modeChip('exact'), modeChip('approx')]),
            SizedBox(height: 12.h),
          ],
          Row(
            children: [
              _field(
                _walk
                    ? 'cand2610_date_label'.tr
                    : (approx ? 'cand2610_approx_from'.tr : 'edit_post_start_date'.tr),
                _fmt(_start),
                () => _pickDay(start: true),
                const Key('dates2610_start'),
              ),
              SizedBox(width: 8.w),
              _walk
                  ? _field('cand2610_time_label'.tr, _time.format(context), _pickTime,
                      const Key('dates2610_time'))
                  : _field(
                      approx ? 'cand2610_approx_to'.tr : 'edit_post_end_date'.tr,
                      _fmt(_end),
                      () => _pickDay(start: false),
                      const Key('dates2610_end')),
            ],
          ),
          // 667 — nombre d'animaux, sous les dates.
          SizedBox(height: 12.h),
          PetsCounter667(
            value: _pets,
            start: _pets0,
            accent: tone,
            enabled: !_busy,
            told: petsWillBeTold667(widget.post),
            onChanged: (int n) => setState(() {
              _err = '';
              _pets = n.clamp(kPetsMin667, kPetsMax667);
            }),
          ),
          if (_err.isNotEmpty) ...[
            SizedBox(height: 10.h),
            Container(
              width: double.infinity,
              padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 8.h),
              decoration: BoxDecoration(
                color: D667.tint(context, tone),
                borderRadius: BorderRadius.circular(12.r),
              ),
              child: InterText(
                text: _err,
                fontSize: 12.sp,
                fontWeight: FontWeight.w700,
                color: on,
              ),
            ),
          ],
          SizedBox(height: 16.h),
          ActionPillButton(
            key: const Key('dates2610_save'),
            label: _busy
                ? 'cand2610_editor_saving'.tr
                : (_datesChanged || !_petsChanged ? 'cand2610_editor_save'.tr : 'pets667_save'.tr),
            icon: Icons.check_rounded,
            tone: tone,
            expand: true,
            busy: _busy,
            // 667 — rien n'a changé : inactif. Demande « à prévoir » : actif,
            // pour dire qu'il manque la date.
            onPressed: (_datesChanged || _petsChanged || widget.post.dateMode == 'tbd') ? _save : null,
          ),
          SizedBox(height: 6.h),
          ActionPillButton(
            label: 'cand2610_editor_cancel'.tr,
            tone: AppColors.textSecondary(context),
            kind: ActionPillKind.ghost,
            expand: true,
            onPressed: _busy ? null : () => Navigator.of(context).pop(false),
          ),
        ],
      ),
    );
  }
}
