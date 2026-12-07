// 656 — libellés affichés une seule fois.
// Fiche gardien : un gardien qui propose `pet_sitting` ET `house_sitting`
// voyait « Garde à domicile » deux fois (les deux services portent le même
// nom depuis la 655). On dédoublonne à l'AFFICHAGE, sans tenir compte de la
// casse ni des espaces ; l'ordre est gardé, les données ne changent pas.

/// [labels] sans doublon ni entrée vide, dans l'ordre d'arrivée.
List<String> uniqueLabels656(Iterable<String> labels) {
  final Set<String> seen = <String>{};
  final List<String> out = <String>[];
  for (final String raw in labels) {
    final String l = raw.trim();
    if (l.isEmpty) continue;
    if (seen.add(l.toLowerCase())) out.add(l);
  }
  return out;
}
