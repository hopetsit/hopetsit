// v565 — formats de temps du chat, localisés sans initialisation intl :
// heure via MaterialLocalizations (suit la langue du téléphone).
import 'package:flutter/material.dart';
import 'package:get/get.dart';

/// « 14:05 » / « 2:05 PM » selon la locale.
/// 613 §9 (ZOE, émulateur Android) — toutes ces fonctions travaillent sur
/// l'heure LOCALE : les dates du serveur arrivent en UTC (`…Z`), et un
/// message envoyé à 1 h 36 à Paris (23 h 36 UTC la veille) s'affichait
/// « Hier » dans la liste des conversations. `toLocal()` ne change rien à
/// une date déjà locale.
String chatClock(BuildContext context, DateTime d) {
  d = d.toLocal();
  try {
    return MaterialLocalizations.of(context)
        .formatTimeOfDay(TimeOfDay.fromDateTime(d));
  } catch (_) {
    final h = d.hour.toString().padLeft(2, '0');
    final m = d.minute.toString().padLeft(2, '0');
    return '$h:$m';
  }
}

bool _sameDay(DateTime a, DateTime b) {
  a = a.toLocal();
  b = b.toLocal();
  return a.year == b.year && a.month == b.month && a.day == b.day;
}

/// Étiquette de jour pour les séparateurs : Aujourd'hui / Hier / date.
String chatDayLabel(BuildContext context, DateTime d) {
  d = d.toLocal();
  final now = DateTime.now();
  if (_sameDay(d, now)) return 'cs_today'.tr;
  if (_sameDay(d, now.subtract(const Duration(days: 1)))) {
    return 'cs_yesterday'.tr;
  }
  try {
    return MaterialLocalizations.of(context).formatMediumDate(d);
  } catch (_) {
    return '${d.day}/${d.month}/${d.year}';
  }
}

/// Heure dans la liste des conversations : heure si aujourd'hui, « Hier »,
/// sinon date courte.
String chatListTime(BuildContext context, DateTime d) {
  d = d.toLocal();
  final now = DateTime.now();
  if (_sameDay(d, now)) return chatClock(context, d);
  if (_sameDay(d, now.subtract(const Duration(days: 1)))) {
    return 'cs_yesterday'.tr;
  }
  try {
    return MaterialLocalizations.of(context).formatShortMonthDay(d);
  } catch (_) {
    return '${d.day}/${d.month}';
  }
}

/// « il y a 5 min » (clés time_* existantes).
String chatRelative(DateTime d) {
  final diff = DateTime.now().difference(d);
  if (diff.inDays > 0) {
    return 'time_days_ago'.trParams({'count': diff.inDays.toString()});
  }
  if (diff.inHours > 0) {
    return 'time_hours_ago'.trParams({'count': diff.inHours.toString()});
  }
  if (diff.inMinutes > 0) {
    return 'time_minutes_ago'.trParams({'count': diff.inMinutes.toString()});
  }
  return 'time_just_now'.tr;
}

/// Statut d'en-tête : « En ligne » / « Vu il y a 5 min » / « Hors ligne ».
String chatPresenceLabel(bool online, DateTime? lastSeen) {
  if (online) return 'cs_online'.tr;
  if (lastSeen == null) return 'cs_offline'.tr;
  var when = chatRelative(lastSeen);
  // ZOE 655 — « Vu À l’instant » / « Last seen Just now » : le libellé seul
  // commence par une majuscule, au milieu de la phrase il n'en faut pas.
  if (when.isNotEmpty && when == 'time_just_now'.tr) {
    when = when[0].toLowerCase() + when.substring(1);
  }
  return 'cs_last_seen'.trParams({'when': when});
}

/// « 0:07 » pour une durée en secondes.
String chatDuration(num? seconds) {
  final s = (seconds ?? 0).round();
  final m = s ~/ 60;
  final r = (s % 60).toString().padLeft(2, '0');
  return '$m:$r';
}

bool chatSameDay(DateTime a, DateTime b) => _sameDay(a, b);
