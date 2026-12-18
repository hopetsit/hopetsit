// 667 (décision de Daniel, 17/12) — SUPPLÉMENT « animal en plus » d'une
// réservation DIRECTE : une fois par animal au-delà du premier, pour toute la
// réservation (jamais par jour).
//
// Le serveur compte (`extraPets { count, rate, total }`) ; l'app écrit. Ni le
// nombre, ni le montant, ni le total ne sont calculés ici : `extraPets` absent,
// nul ou incohérent = aucune ligne.
import 'package:flutter/foundation.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/currency_helper.dart';

@immutable
class ExtraPets667 {
  const ExtraPets667({required this.count, required this.rate, required this.total});

  /// Animaux au-delà du premier.
  final int count;
  final double rate;

  /// Ce qui s'ajoute au prix du service (avant les frais de service).
  final double total;

  static ExtraPets667? tryParse(dynamic m) {
    if (m is! Map) return null;
    double? d(dynamic v) => v is num ? v.toDouble() : double.tryParse('${v ?? ''}');
    final int count = d(m['count'])?.round() ?? 0;
    final double total = d(m['total']) ?? 0;
    if (count < 1 || !(total > 0)) return null;
    return ExtraPets667(count: count, rate: d(m['rate']) ?? 0, total: total);
  }

  /// « Animal supplémentaire × 1 ».
  String get label => 'xpet667_line'.tr.replaceAll('{n}', '$count');

  /// « + 5,00 € ».
  String value(String currency) => '+ ${CurrencyHelper.format(currency, total)}';
}

/// Prix du service SEUL quand un supplément est compris : total − frais −
/// supplément. Le serveur peut donner [base] avec ou sans le supplément ; si
/// aucun des deux ne retombe sur le total, null (jamais un détail faux). Pure.
double? serviceOnly667({required double total, required double fee, double? base, required ExtraPets667 extra}) {
  final double service = ((total - fee - extra.total) * 100).round() / 100;
  if (!(service > 0)) return null;
  if (base == null) return service;
  bool same(double a, double b) => (a - b).abs() <= 0.011;
  return same(base, service) || same(base, service + extra.total) ? service : null;
}
