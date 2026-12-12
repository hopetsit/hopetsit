// 655 (audit ZOE n°8 et n°9) — paiement d'une réservation : rappel sous le
// montant de la page sécurisée (« Gardien Léa · 15 → 18 déc. · annulation
// gratuite 72 h ») et message au retour sans payer (« Rien n'a été débité »).
import 'package:get/get.dart';

import 'package:hopetsit/utils/slot_display663.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/ux651.dart';

const bool kPayRecap655 = bool.fromEnvironment('PAY_RECAP_655', defaultValue: true);

String _first(BookingModel b) {
  final n = b.sitter.name.trim();
  return n.isEmpty ? '' : n.split(RegExp(r'\s+')).first;
}

/// Une ligne : qui · quand · annulation gratuite. Pure.
String payRecap655(BookingModel b, {required bool walker}) {
  final name = _first(b);
  final who = name.isEmpty
      ? ''
      : (walker ? 'cand655_pay_walker' : 'cand655_pay_sitter').tr.replaceAll('{name}', name);
  final range663 = dateRange651(
    startDate: b.date,
    serviceDay: b.serviceDay,
    endDate: b.endDate,
    endDay: b.endDay,
    dayOnly: b.dayOnly,
  );
  // 663 (ZOE G2) — promenade à heure précise qui passe minuit : un seul créneau, pas « 12 → 13 déc. ».
  final walk663 = walkSlotOfBooking663(b);
  final dates = (walk663.isNotEmpty && range663.contains('→')) ? walk663 : range663;
  return <String>[who, dates, 'cand655_pay_free72'.tr].where((s) => s.isNotEmpty).join(' · ');
}

/// Retour sans payer : rien n'est débité, et où reprendre. Pure.
String payNothingCharged655(BookingModel b) {
  final name = _first(b);
  return name.isEmpty
      ? 'cand655_pay_nothing_noname'.tr
      : 'cand655_pay_nothing'.tr.replaceAll('{name}', name);
}
