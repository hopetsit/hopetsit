// 655 (lot 8, contrôle ZOE P1 n°1) — UNE seule formule du prix payé par le
// propriétaire, identique au centime à celle du serveur
// (`utils/pricing.js` calculatePricingBreakdown :
// `parseFloat((base + base * rate).toFixed(2))`). L'ancienne formule
// `(base * (1 + fee) * 100).round() / 100` s'écartait d'un centime sur
// 2 191 tarifs sur 200 000 (12,50 € Top : serveur 14,38, app 14,37).
// Quand le serveur donne lui-même le montant (`ownerPriceFrom655`,
// `totalPrice`), c'est LUI qu'on affiche ; cette fonction ne sert qu'à défaut.

/// Ce que paie le propriétaire pour un tarif de base [base] et un taux [fee]
/// (0,20 ou 0,15). Pure.
double ownerPays655(double base, double fee) {
  if (base <= 0) return base;
  return double.parse((base + base * fee).toStringAsFixed(2));
}
