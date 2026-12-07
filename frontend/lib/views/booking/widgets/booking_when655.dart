// 655 (PAM, audit 13 et 31 de ZOE) — une réservation de plusieurs jours se lit
// sur TOUTE la garde (« 25 → 28 déc. · 4 jours »), sans créneau horaire ; un
// seul statut lisible (« À payer » pour le propriétaire, « Paiement attendu »
// pour le gardien / promeneur) au lieu de « Acceptée ».
import 'package:get/get.dart';

import '../../../models/booking_model.dart';
import '../../../utils/booking_date_format.dart';
import '../../../utils/ux651.dart';

/// Jour civil (local) d'une date ISO, null si illisible.
DateTime? _day655(String? iso) {
  final d = DateTime.tryParse(iso ?? '');
  if (d == null) return null;
  final l = d.toLocal();
  return DateTime(l.year, l.month, l.day);
}

/// Nombre de jours de la garde (jours civils, bornes comprises), 1 au moins.
int bookingDays655(BookingModel b) {
  final billed = b.pricing?.totalDays;
  if (billed != null && billed >= 1 && (b.pricing?.pricingTier ?? '').toLowerCase() != 'hourly') {
    return billed.round();
  }
  final s = _day655(b.date);
  final e = _day655(b.endDate);
  if (s == null || e == null || !e.isAfter(s)) return 1;
  return e.difference(s).inDays + 1;
}

/// La réservation couvre-t-elle plusieurs jours ?
bool bookingMultiDay655(BookingModel b) {
  final s = _day655(b.date);
  final e = _day655(b.endDate);
  return s != null && e != null && e.isAfter(s);
}

/// P3 (ZOE 06/12, accord du promeneur) — « Toute la journée » est le créneau
/// PAR DÉFAUT d'une demande ; à côté d'une durée courte (balade de 1 h) il
/// dit le contraire de la durée. Vrai seulement si le créneau est « toute la
/// journée » ET qu'une durée de moins de 12 h est connue. Pure.
bool slotContradictsDuration655(String timeSlot, int? durationMinutes) {
  if (durationMinutes == null || durationMinutes <= 0 || durationMinutes >= 12 * 60) return false;
  return BookingDateFormat.namedSlot(timeSlot, 'en') == 'All day';
}

/// Créneau horaire à montrer ? Jamais pour une garde de plusieurs jours, ni
/// « Toute la journée » quand la vraie durée (promenade) est connue : une
/// seule information juste, la durée. [durationMinutes] remplace la durée de
/// la réservation quand l'écran en connaît une plus fraîche (accord).
bool bookingShowsSlot655(BookingModel b, {int? durationMinutes}) =>
    !bookingMultiDay655(b) &&
    b.timeSlot.trim().isNotEmpty &&
    !slotContradictsDuration655(b.timeSlot, durationMinutes ?? b.duration);

/// « 25 → 28 déc. · 4 jours » ; un seul jour : la date d'avant.
String bookingWhen655(BookingModel b) {
  if (!bookingMultiDay655(b)) {
    return BookingDateFormat.localizedDate(b.date, day: b.serviceDay, dayOnly: b.dayOnly);
  }
  final range = dateRange651(
    startDate: b.date,
    serviceDay: b.serviceDay,
    endDate: b.endDate,
    endDay: b.endDay,
    dayOnly: b.dayOnly,
  );
  final n = bookingDays655(b);
  final days = n <= 1 ? 'agr569_one_day'.tr : 'agr569_days_count'.trParams({'n': '$n'});
  return '$range · $days';
}
