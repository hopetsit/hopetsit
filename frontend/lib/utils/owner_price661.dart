// 661 (prompt de Daniel du 09/12/2026, §5) — LE PROPRIÉTAIRE FIXE LE PRIX DE SA DEMANDE.
// Même calcul que le serveur (backend/src/utils/pricing.js → calculatePricingBreakdown, appelé par
// utils/ownerPrice661.js) : frais = prix × 20 %, total = prix + frais, arrondi au centime (à l'unité pour
// le won et le yen). Un prestataire « Top » est à 15 % : le total réel est alors un peu plus bas, jamais
// plus haut que celui affiché ici.
class OwnerPrice661 {
  const OwnerPrice661({required this.price, required this.fee, required this.total});

  /// Prix de la prestation (ce que touche le prestataire).
  final double price;

  /// Frais de service.
  final double fee;

  /// Total à payer par le propriétaire.
  final double total;

  static const double rate = 0.20;
  static const Set<String> _zeroDecimal = <String>{'KRW', 'JPY'};

  static double _round(double v, String currency) {
    if (_zeroDecimal.contains(currency.toUpperCase())) return v.roundToDouble();
    return (v * 100 + 1e-9).round() / 100;
  }

  /// null si le prix est vide ou ≤ 0.
  static OwnerPrice661? of(double? price, String currency) {
    if (price == null || !(price > 0) || price.isNaN || price.isInfinite) return null;
    final p = _round(price, currency);
    if (!(p > 0)) return null;
    final fee = _round(p * rate, currency);
    return OwnerPrice661(price: p, fee: fee, total: _round(p + fee, currency));
  }
}
