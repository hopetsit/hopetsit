// 676 (lot I, ZOE, 01/01/2027) — dates d'exemple qui ne vieillissent pas.
//
// Le 1er janvier 2027, 21 tests sont devenus rouges sans que le code change :
// leurs exemples étaient datés de décembre 2026. L'app écrit l'année d'une
// date qui n'est pas dans l'année en cours, et range une réservation passée
// dans l'historique. Les écrans lisent l'heure eux-mêmes (`DateTime.now()`) :
// c'est donc l'EXEMPLE qui suit le calendrier, avec ces deux fonctions.
//
//   · le texte attendu contient la date (« 25 → 28 déc. ») et le test ne
//     demande PAS que le jour soit à venir → [cetteAnnee676i] ;
//   · la réservation doit être À VENIR, et aucun texte attendu ne contient sa
//     date → [aVenir676i].
//
// Une fonction qui accepte `now` (`dateRange651`…) n'a besoin de rien d'ici :
// passer `now`, et garder des dates fixes.

/// « 12-25 » → « 2027-12-25 » en 2027 : toujours l'année EN COURS, donc écrite
/// sans année par l'app. Peut être passé ou à venir selon le jour du test.
String cetteAnnee676i(String moisJour) => '${DateTime.now().year}-$moisJour';

/// Un jour À VENIR (heure locale). Peut tomber l'année prochaine : ne jamais
/// attendre son texte mot pour mot.
DateTime aVenir676i({int jours = 15, int heure = 10}) {
  final DateTime n = DateTime.now();
  return DateTime(n.year, n.month, n.day + jours, heure);
}

/// « 2027-01-16 ».
String jour676i(DateTime d) =>
    '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
