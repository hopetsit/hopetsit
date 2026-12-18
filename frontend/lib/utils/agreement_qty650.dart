import 'package:hopetsit/models/booking_model.dart';

/// 650f (PAM, 30/11/2026 — ZOE, vu à l'écran : accord d'une VISITE affichant
/// « Total jours 4 ») — quantité FACTURÉE d'une réservation, dans sa vraie
/// unité. Le serveur rend toujours `totalDays` = nombre de JOURS de la
/// période, même pour des visites (jours × visites par jour), des balades ou
/// des nuits (garde chez le gardien = jours − 1). La quantité réelle est donc
/// lue, dans l'ordre : `quantity` du serveur, sinon `basePrice ÷ appliedRate`
/// quand c'est un nombre entier (c'est ainsi que le serveur calcule le prix),
/// sinon les jours. Pure.
class AgreementQty650 {
  const AgreementQty650(this.unit, this.count);

  /// 'day' | 'night' | 'visit' | 'walk' | 'hour'
  final String unit;
  final int count;

  static int? _ratio(BookingPricing p) {
    final base = p.basePrice;
    final rate = p.appliedRate;
    if (base == null || rate == null || base <= 0 || rate <= 0) return null;
    final q = base / rate;
    final r = q.round();
    if (r < 1 || (q - r).abs() > 0.02) return null;
    return r;
  }

  static AgreementQty650? of(BookingPricing? p) {
    if (p == null || p.indicative) return null;
    final tier = (p.pricingTier ?? '').toLowerCase();
    final unit = p.unit.toLowerCase();
    final days = (p.totalDays ?? 0).round();
    if (tier == 'hourly') {
      final h = (p.totalHours ?? 0).round();
      return h > 0 ? AgreementQty650('hour', h) : null;
    }
    final q = p.quantity ?? _ratio(p);
    if (tier == 'visit' || unit == 'visit') {
      final n = q ?? days;
      return n > 0 ? AgreementQty650('visit', n) : null;
    }
    if (tier == 'walk' || unit == 'walk') {
      final n = q ?? days;
      return n > 0 ? AgreementQty650('walk', n) : null;
    }
    if (tier == 'weekly' || tier == 'monthly') {
      return days > 0 ? AgreementQty650('day', days) : null;
    }
    // Garde / journée : nuits quand le serveur le dit, ou quand le prix
    // correspond à « jours − 1 » (garde chez le gardien).
    if (unit == 'night' || (q != null && days > 1 && q == days - 1)) {
      final n = q ?? (days > 1 ? days - 1 : days);
      return n > 0 ? AgreementQty650('night', n) : null;
    }
    final n = q ?? days;
    return n > 0 ? AgreementQty650('day', n) : null;
  }
}

/// 667 — le tarif à écrire dans le détail d'une réservation, ou null s'il ne
/// retombe pas sur le prix du service (jamais une multiplication fausse). Pure.
///   · semaine, mois : le tarif ANNONCÉ, si le prix en est un nombre entier
///     (une semaine, deux mois) ; jamais prix ÷ jours ;
///   · jour, nuit, visite, promenade : le tarif annoncé × [count] ; à défaut
///     de tarif, ou s'il comprenait les frais (anciennes réservations), le prix
///     divisé par [count].
double? agreementRate667({
  required String tier,
  required double? applied,
  required int count,
  required double service,
  double fee = 0,
}) {
  if (!(service > 0)) return null;
  bool fits(double rate, int n) => n >= 1 && (rate * n - service).abs() <= 0.011 + 0.005 * (n - 1);
  final double? a = applied != null && applied > 0 ? applied : null;
  if (tier == 'weekly' || tier == 'monthly') {
    if (a == null) return null;
    final int n = (service / a).round();
    return n >= 1 && (a * n - service).abs() <= 0.011 ? a : null;
  }
  if (count < 1) return null;
  if (a != null && (a * count - service).abs() <= 0.011) return a;
  final bool feesInside = a != null && (a * count - service - fee).abs() <= 0.011 * count;
  if (a != null && !feesInside) return null;
  final double each = (service / count * 100).round() / 100;
  return fits(each, count) ? each : null;
}
