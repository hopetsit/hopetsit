// 650 (PAM, ordre de Daniel du 30/11/2026) — choix des dates du formulaire
// court, dans une feuille maison.
//
// Pourquoi : le sélecteur de PÉRIODE du système exige deux appuis sur le même
// jour pour une garde ou des visites d'UN seul jour (défaut relevé par ZOE).
// Ici : un appui = un jour ; un 2e appui plus tard = la fin de la période ;
// « OK » est disponible dès le 1er appui. Promenade et garde à la journée :
// un seul jour, un appui.
import 'package:hopetsit/utils/slot663.dart' show noBreak663;
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/paw_button_kit.dart';

/// Règle du choix, pure : renvoie (début, fin) après un appui sur [tapped].
/// [single] : un seul jour. Sinon : 1er appui = jour seul ; appui sur un jour
/// PLUS TARD quand un seul jour est choisi = fin ; tout autre appui repart
/// d'un jour seul.
({DateTime start, DateTime end}) tapDay650({
  required DateTime tapped,
  required bool single,
  DateTime? start,
  DateTime? end,
}) {
  final t = DateTime(tapped.year, tapped.month, tapped.day);
  if (single || start == null || end == null) return (start: t, end: t);
  final oneDay = start == end;
  if (oneDay && t.isAfter(start)) return (start: start, end: t);
  return (start: t, end: t);
}

/// Ouvre la feuille ; renvoie la période choisie, ou null si fermée.
Future<({DateTime start, DateTime end})?> showDates650(
  BuildContext context, {
  required bool single,
  required Color accent,
  DateTime? start,
  DateTime? end,
  DateTime? today,
}) {
  return showModalBottomSheet<({DateTime start, DateTime end})>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (_) => _Dates650Sheet(
      single: single,
      accent: accent,
      start: start,
      end: end,
      today: today,
    ),
  );
}

class _Dates650Sheet extends StatefulWidget {
  const _Dates650Sheet({
    required this.single,
    required this.accent,
    this.start,
    this.end,
    this.today,
  });
  final bool single;
  final Color accent;
  final DateTime? start;
  final DateTime? end;
  final DateTime? today;

  @override
  State<_Dates650Sheet> createState() => _Dates650SheetState();
}

class _Dates650SheetState extends State<_Dates650Sheet> {
  late final DateTime _today;
  late final DateTime _last;
  late DateTime _month;
  DateTime? _start;
  DateTime? _end;

  @override
  void initState() {
    super.initState();
    final n = widget.today ?? DateTime.now();
    _today = DateTime(n.year, n.month, n.day);
    _last = _today.add(const Duration(days: 540));
    final s = widget.start;
    final e = widget.end;
    if (s != null && e != null && !s.isBefore(_today) && !e.isBefore(s)) {
      _start = DateTime(s.year, s.month, s.day);
      _end = widget.single ? _start : DateTime(e.year, e.month, e.day);
    }
    final base = _start ?? _today;
    _month = DateTime(base.year, base.month);
  }

  bool get _canPrev => _month.isAfter(DateTime(_today.year, _today.month));
  bool get _canNext => DateTime(_month.year, _month.month + 1)
      .isBefore(DateTime(_last.year, _last.month + 1));

  void _tap(DateTime d) {
    final r = tapDay650(tapped: d, single: widget.single, start: _start, end: _end);
    setState(() {
      _start = r.start;
      _end = r.end;
    });
  }

  String _label(MaterialLocalizations loc) {
    final s = _start;
    final e = _end;
    if (s == null || e == null) {
      return (widget.single ? 'need650_dates_single' : 'need650_dates_range').tr;
    }
    final a = loc.formatMediumDate(s);
    return noBreak663(s == e ? a : '$a → ${loc.formatMediumDate(e)}'); // 677
  }

  @override
  Widget build(BuildContext context) {
    final loc = MaterialLocalizations.of(context);
    final ink = AppColors.textPrimary(context);
    final muted = AppColors.textSecondary(context);
    final accent = AppColors.accentOn(context, widget.accent);
    final first = loc.firstDayOfWeekIndex; // 0 = dimanche
    final daysInMonth = DateUtils.getDaysInMonth(_month.year, _month.month);
    final lead = (DateTime(_month.year, _month.month, 1).weekday % 7 - first + 7) % 7;
    final cells = <Widget>[
      for (var i = 0; i < lead; i++) const SizedBox.shrink(),
      for (var d = 1; d <= daysInMonth; d++) _day(DateTime(_month.year, _month.month, d), accent, ink, muted),
    ];
    final picked = _start != null && _end != null;
    return Container(
      key: const Key('need650_dates_sheet'),
      decoration: BoxDecoration(
        color: AppColors.card(context),
        borderRadius: BorderRadius.vertical(top: Radius.circular(26.r)),
      ),
      padding: EdgeInsets.fromLTRB(16.w, 10.h, 16.w, 14.h + appBottomInset(context)),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 42.w,
              height: 4.h,
              decoration: BoxDecoration(
                color: AppColors.divider(context),
                borderRadius: BorderRadius.circular(999),
              ),
            ),
            SizedBox(height: 12.h),
            PoppinsText(
              text: 'need649_q_dates'.tr,
              fontSize: 18.sp,
              fontWeight: FontWeight.w800,
              color: ink,
            ),
            SizedBox(height: 4.h),
            InterText(
              key: const Key('need650_dates_label'),
              text: _label(loc),
              fontSize: picked ? 14.sp : 12.5.sp,
              fontWeight: picked ? FontWeight.w700 : FontWeight.w500,
              color: picked ? accent : muted,
              textAlign: TextAlign.center,
              maxLines: 3,
            ),
            SizedBox(height: 8.h),
            Row(
              children: [
                IconButton(
                  key: const Key('need650_dates_prev'),
                  tooltip: loc.previousMonthTooltip,
                  onPressed: _canPrev
                      ? () => setState(() => _month = DateTime(_month.year, _month.month - 1))
                      : null,
                  icon: Icon(Icons.chevron_left_rounded,
                      color: _canPrev ? ink : AppColors.divider(context), size: 26.sp),
                ),
                Expanded(
                  child: PoppinsText(
                    key: const Key('need650_dates_month'),
                    text: loc.formatMonthYear(_month),
                    fontSize: 15.sp,
                    fontWeight: FontWeight.w700,
                    color: ink,
                    textAlign: TextAlign.center,
                  ),
                ),
                IconButton(
                  key: const Key('need650_dates_next'),
                  tooltip: loc.nextMonthTooltip,
                  onPressed: _canNext
                      ? () => setState(() => _month = DateTime(_month.year, _month.month + 1))
                      : null,
                  icon: Icon(Icons.chevron_right_rounded,
                      color: _canNext ? ink : AppColors.divider(context), size: 26.sp),
                ),
              ],
            ),
            Row(
              children: [
                for (var i = 0; i < 7; i++)
                  Expanded(
                    child: Center(
                      child: InterText(
                        text: loc.narrowWeekdays[(first + i) % 7],
                        fontSize: 12.sp,
                        fontWeight: FontWeight.w700,
                        color: muted,
                      ),
                    ),
                  ),
              ],
            ),
            SizedBox(height: 4.h),
            GridView.count(
              crossAxisCount: 7,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              childAspectRatio: 1.08,
              children: cells,
            ),
            SizedBox(height: 10.h),
            PawButton(
              key: const Key('need650_dates_ok'),
              label: 'common_ok'.tr,
              color: widget.accent,
              enabled: picked,
              onTap: () {
                if (!picked) return;
                Navigator.of(context).pop((start: _start!, end: _end!));
              },
            ),
          ],
        ),
      ),
    );
  }

  Widget _day(DateTime d, Color accent, Color ink, Color muted) {
    final off = d.isBefore(_today) || d.isAfter(_last);
    final s = _start;
    final e = _end;
    final isEdge = (s != null && d == s) || (e != null && d == e);
    final inRange = s != null && e != null && d.isAfter(s) && d.isBefore(e);
    final isToday = d == _today;
    return Padding(
      padding: EdgeInsets.all(2.w),
      child: Material(
        color: isEdge
            ? accent
            : (inRange ? accent.withValues(alpha: 0.16) : Colors.transparent),
        borderRadius: BorderRadius.circular(12.r),
        child: InkWell(
          key: Key('need650_day_${d.year}_${d.month}_${d.day}'),
          borderRadius: BorderRadius.circular(12.r),
          onTap: off ? null : () => _tap(d),
          child: Container(
            alignment: Alignment.center,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(12.r),
              border: isToday && !isEdge ? Border.all(color: accent, width: 1.2) : null,
            ),
            child: InterText(
              text: '${d.day}',
              fontSize: 14.sp,
              fontWeight: isEdge || isToday ? FontWeight.w800 : FontWeight.w600,
              color: isEdge
                  ? Colors.white
                  : (off ? AppColors.divider(context) : ink),
            ),
          ),
        ),
      ),
    );
  }
}
