// 656 — UNE seule écriture pour une durée de service en minutes.
// Audit ZOE : la même promenade s'affichait « 60 min » sur une carte et
// « 1 h » sur l'accord. Règle unique, déjà celle de l'accord de réservation
// (clés `agr569_*`, 9 langues) : 30 → « 30 min », 60 → « 1 h »,
// 90 → « 1 h 30 », 120 → « 2 h ». Affichage seulement : la valeur envoyée au
// serveur reste le nombre de minutes.
import 'package:get/get.dart';

/// Durée lisible pour [minutes] (> 0). Chaîne vide si la durée est nulle,
/// négative ou illisible.
String minutesLabel656(Object? minutes) {
  final int n = minutes is int
      ? minutes
      : (minutes is num ? minutes.round() : int.tryParse('${minutes ?? ''}'.trim()) ?? 0);
  if (n <= 0) return '';
  if (n < 60) return _t('agr569_minutes_count', '@n min', {'n': '$n'});
  final int h = n ~/ 60;
  final int m = n % 60;
  if (m == 0) return _t('agr569_hours_count', '@n h', {'n': '$h'});
  return _t('agr569_hours_minutes', '@h h @m', {'h': '$h', 'm': '$m'});
}

/// Traduction avec repli (tests sans traductions chargées : `.tr` rend la clé).
String _t(String key, String fallback, Map<String, String> params) {
  String out = key.tr;
  if (out == key) out = fallback;
  params.forEach((k, v) => out = out.replaceAll('@$k', v));
  return out;
}
