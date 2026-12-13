// 663 (PAM, passe AFFICHAGE après le contrôle de ZOE du 12/12/2026 — défauts G2, D2, D8).
//
// UNE écriture du créneau d'une PROMENADE à heure précise, partout (accueil des 3 profils, Réservations,
// « Mes candidatures », fiche de la demande, fiche de réservation, PawMap) :
//   « Aujourd'hui · 19 h 45–20 h 45 » · « Demain · 10 h 30–11 h » · « Sam. 19 déc. · 9 h–10 h »
//   passe minuit : « Aujourd'hui · 23 h–0 h (dim. 13 déc.) » — UNE promenade, jamais « 12 → 13 déc. · 2 jours ».
// Le texte lui-même est celui de `slotShort663` (utils/slot663.dart, lecture seule ici : même heure du lieu, mêmes
// mots, 9 langues, date dans la forme de la langue — « Wed, Dec 16 » en anglais, jamais « 16/12/2026 »).
//
// Ce fichier n'ajoute que :
//   · la règle « est-ce UNE promenade à heure précise ? » ([kShortWalkMaxMinutes663] : 5 h au plus, comme le
//     serveur : au-delà, ou sans vraie heure, l'écran garde son libellé de dates) ;
//   · la lecture des champs de chaque modèle (demande, réservation, candidature, candidature brute) ;
//   · l'échéance d'une proposition de prix AVEC l'heure quand elle tombe aujourd'hui ou demain (D8).
// Tout renvoie '' quand la règle ne s'applique pas : l'appelant garde alors son écriture d'avant (les gardes de
// plusieurs jours ne changent pas). Fonctions pures (`now` et `lang` passés ; par défaut l'heure et la langue de
// l'app).
import 'package:get/get.dart';
import 'package:intl/intl.dart';

import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/booking_date_format.dart';
import 'package:hopetsit/utils/slot663.dart';
import 'package:hopetsit/utils/suivi661.dart' show candNet661;
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/utils/ux651.dart' show MyApplication651;

/// Une promenade à heure précise dure au plus 5 h (règle du serveur, 12/12/2026) : elle compte UNE balade, UN
/// jour, même si elle passe minuit.
const int kShortWalkMaxMinutes663 = 5 * 60;

String _lang663d(String? lang) => lang ?? Get.locale?.languageCode ?? 'fr';

/// Le service est-il une promenade ? (`dog_walking`, `walking`, « Dog walking »…)
bool isWalkService663(String? serviceType) {
  final String s = (serviceType ?? '').toLowerCase();
  return s.contains('walk') || s.contains('promenade');
}

/// Créneau court d'UNE promenade à heure précise, '' sinon.
///
/// [walking] : le service est une promenade. Les autres champs sont ceux de `slotShort663`. '' quand ce n'est pas
/// une promenade, qu'elle n'a pas de vraie heure (jour seul, ancienne donnée à minuit), ou qu'elle dure plus de
/// [kShortWalkMaxMinutes663] (ce n'est plus « une balade »).
String walkSlot663({
  required bool walking,
  DateTime? startDate,
  DateTime? endDate,
  int? walkDurationMinutes,
  bool? dayOnly,
  String? startDay,
  String? timeFrom,
  String? timeTo,
  String? rawStart,
  DateTime? now,
  String? lang,
}) {
  if (!walking || startDate == null) return '';
  final int? walk = (walkDurationMinutes != null && walkDurationMinutes > 0) ? walkDurationMinutes : null;
  int? minutes = walk;
  if (minutes == null) {
    final (int, int)? f = hmOf663(timeFrom);
    final (int, int)? t = hmOf663(timeTo);
    final bool bare = dayOnly == true;
    if (bare && f != null && t != null) {
      final int d = (t.$1 * 60 + t.$2) - (f.$1 * 60 + f.$2);
      if (d > 0) minutes = d;
    } else if (!bare && endDate != null && endDate.isAfter(startDate)) {
      minutes = endDate.difference(startDate).inMinutes;
    }
  }
  if (minutes != null && minutes > kShortWalkMaxMinutes663) return '';
  return slotShort663(
    startDate: startDate,
    endDate: endDate,
    walkDurationMinutes: walk,
    dayOnly: dayOnly,
    startDay: startDay,
    timeFrom: timeFrom,
    timeTo: timeTo,
    rawStart: rawStart,
    now: now,
    lang: _lang663d(lang),
  );
}

/// Créneau court d'une DEMANDE de promenade ('' : garde, dates à prévoir / approximatives, sans heure, > 5 h).
String walkSlotOfPost663(PostModel post, {DateTime? now, String? lang}) {
  if (post.isDatesTbd || post.isDatesApprox) return '';
  return walkSlot663(
    walking: post.serviceTypes.any(isWalkService663),
    startDate: post.startDate,
    endDate: post.endDate,
    walkDurationMinutes: post.walkDurationMinutes,
    dayOnly: post.dayOnly,
    startDay: post.startDay,
    timeFrom: post.timeFrom,
    timeTo: post.timeTo,
    now: now,
    lang: lang,
  );
}

/// Ligne « dates » d'une carte ou d'une fiche de demande : le créneau unique d'une promenade à heure précise,
/// sinon [fallback] (le libellé de dates d'avant : gardes, dates à prévoir…).
String? postDatesOrWalk663(PostModel post, String? fallback, {DateTime? now, String? lang}) {
  final String walk = walkSlotOfPost663(post, now: now, lang: lang);
  return walk.isNotEmpty ? walk : fallback;
}

/// Ligne « heure » de la même carte : '' quand le créneau porte déjà les heures (pas de doublon « de 19 h 45 à
/// 20 h 45 » à côté), sinon [fallback].
String postTimeOrWalk663(PostModel post, String fallback, {DateTime? now, String? lang}) =>
    walkSlotOfPost663(post, now: now, lang: lang).isNotEmpty ? '' : fallback;

/// Début (heure du téléphone) et durée en minutes d'une RÉSERVATION de promenade à heure précise ; null sinon.
({DateTime start, int? minutes})? walkSpanOfBooking663(BookingModel b) {
  final bool walking = isWalkService663(b.serviceType) ||
      ((b.serviceType ?? '').trim().isEmpty && (b.providerRole ?? '').toLowerCase() == 'walker');
  if (!walking || b.isDayOnly661) return null;
  final DateTime? start = b.plannedStart;
  if (start == null) return null;
  // Vraie heure : le créneau en porte une (« 7:45 PM », « 20:00 - 21:00 ») ; sinon l'instant du serveur, s'il
  // n'est pas minuit pile (jour seul) et que le créneau est vide ou le « Toute la journée » posé par défaut.
  // Un créneau NOMMÉ (« Matin », « Soir ») n'est pas une heure : la réservation garde son libellé d'avant.
  final String rawSlot = b.timeSlot.trim();
  final bool slotHour = BookingModel.slotTime0812(rawSlot) != null;
  if (!slotHour) {
    final DateTime? iso = DateTime.tryParse(b.date.trim());
    final bool instantHour = iso != null && iso.isUtc && (iso.hour != 0 || iso.minute != 0 || iso.second != 0);
    if (!instantHour) return null;
    // 664 — « flexible » est aussi une valeur posée d'office (par le serveur, quand la candidature n'a pas de
    // créneau) : l'instant exact fait foi. Vu le 13/12 : promenade 23 h 44–0 h 44 écrite « 13 – 14 déc. · 1 jour ».
    const byDefault = <String>{'All day', 'Flexible', 'Any time'};
    if (rawSlot.isNotEmpty && !byDefault.contains(BookingDateFormat.namedSlot(rawSlot, 'en'))) return null;
  }
  int? minutes = (b.duration != null && b.duration! > 0) ? b.duration : null;
  if (minutes == null) {
    final DateTime? end = b.plannedEnd;
    if (end != null && end.isAfter(start)) minutes = end.difference(start).inMinutes;
  }
  if (minutes != null && minutes > kShortWalkMaxMinutes663) return null;
  return (start: start, minutes: minutes);
}

/// La réservation est-elle UNE promenade à heure précise (5 h au plus) ? Elle se lit alors sur UN jour, même si
/// elle finit après minuit (plus « 12 → 13 déc. · 2 jours »).
bool bookingIsTimedWalk663(BookingModel b) => walkSpanOfBooking663(b) != null;

/// Créneau court d'une RÉSERVATION de promenade ('' sinon).
String walkSlotOfBooking663(BookingModel b, {DateTime? now, String? lang}) {
  final span = walkSpanOfBooking663(b);
  if (span == null) return '';
  return slotShort663(
    startDate: span.start,
    walkDurationMinutes: span.minutes,
    dayOnly: false,
    now: now,
    lang: _lang663d(lang),
  );
}

/// Créneau court d'une CANDIDATURE vue par le propriétaire (instants recopiés de la demande), '' sinon.
String walkSlotOfApplication663(ApplicationModel a, {DateTime? now, String? lang}) {
  final String raw = (a.startDate ?? '').trim();
  final DateTime? s = DateTime.tryParse(raw);
  if (s == null) return '';
  return walkSlot663(
    walking: isWalkService663(a.serviceType) || (a.serviceType.trim().isEmpty && a.providerRole == 'walker'),
    startDate: s,
    endDate: DateTime.tryParse((a.endDate ?? '').trim()),
    dayOnly: a.dayOnly,
    startDay: a.serviceDay,
    rawStart: raw,
    now: now,
    lang: lang,
  );
}

/// Créneau court d'une candidature BRUTE (une ligne de `GET /applications/my`, côté gardien / promeneur), '' sinon.
/// Champs lus : `serviceType`, `startDate`, `endDate`, `duration` (minutes), `dayOnly`, `serviceDay`.
String walkSlotOfApplicationJson663(Map<String, dynamic> j, {DateTime? now, String? lang}) {
  final String raw = (j['startDate'] ?? '').toString().trim();
  final DateTime? s = DateTime.tryParse(raw);
  if (s == null) return '';
  final dynamic d = j['duration'];
  final int? dur = d is num ? d.round() : int.tryParse((d ?? '').toString());
  final dynamic day = j['dayOnly'];
  final String serviceDay = (j['serviceDay'] ?? '').toString().trim();
  return walkSlot663(
    walking: isWalkService663(j['serviceType']?.toString()),
    startDate: s,
    endDate: DateTime.tryParse((j['endDate'] ?? '').toString().trim()),
    walkDurationMinutes: (dur != null && dur > 0 && dur <= kShortWalkMaxMinutes663) ? dur : null,
    dayOnly: day is bool ? day : null,
    startDay: serviceDay.isEmpty ? null : serviceDay,
    rawStart: raw,
    now: now,
    lang: lang,
  );
}

/// id de candidature → créneau court, pour toute une réponse de `GET /applications/my` (seulement les promenades
/// à heure précise).
Map<String, String> walkSlotsOfApplicationsJson663(Iterable<Map<String, dynamic>> raw, {DateTime? now, String? lang}) {
  final Map<String, String> out = <String, String>{};
  for (final Map<String, dynamic> j in raw) {
    final String id = (j['id'] ?? j['_id'] ?? '').toString();
    if (id.isEmpty) continue;
    final String slot = walkSlotOfApplicationJson663(j, now: now, lang: lang);
    if (slot.isNotEmpty) out[id] = slot;
  }
  return out;
}

// ───────────────────────── D8 — échéance d'une proposition de prix ─────────────────────────

/// « 12 déc. à 20 h 45 » quand l'échéance tombe aujourd'hui ou demain (l'heure compte), « 15 déc. » au-delà.
/// Même écriture que la fiche « Mes candidatures ». [expiresAt] : instant ; [now] : heure du téléphone.
String offerDeadline663(DateTime expiresAt, {DateTime? now, String? lang}) {
  final String l = _lang663d(lang);
  final DateTime e = expiresAt.toLocal();
  final DateTime n = (now ?? DateTime.now()).toLocal();
  String day;
  try {
    day = DateFormat.MMMd(l).format(e);
  } catch (_) {
    day = DateFormat.MMMd('en').format(e);
  }
  final int diff = dayDiff663(n, e);
  if (diff < 0 || diff > 1) return day;
  return '$day ${TimePhrase656.atDate(e, l)}';
}

/// Sous-titre de la carte « À faire » d'une proposition de prix : « Au lieu de 6,00 € · Réponds avant le 12 déc.
/// à 20 h 45 » (avant : « … le 12 déc », sans l'heure, alors que la fiche la donnait).
String offerTodoSub663(MyApplication651 a, {DateTime? now, String? lang}) {
  String bare(String x) {
    final String t = x.trim();
    return t.endsWith('.') || t.endsWith('。') ? t.substring(0, t.length - 1) : t;
  }

  final List<String> parts = <String>[];
  final String cur = candNet661(a);
  if (cur.isNotEmpty) parts.add(bare('ux655_offer_instead'.tr.replaceAll('{current}', cur)));
  final DateTime? exp = a.offer?.expiresAt;
  if (exp != null) {
    final String until = 'suivi661_next_offer_until'
        .tr
        .replaceAll('{date}', offerDeadline663(exp, now: now, lang: lang))
        .replaceAll('..', '.');
    parts.add(bare(until));
  }
  return parts.join(' · ');
}
