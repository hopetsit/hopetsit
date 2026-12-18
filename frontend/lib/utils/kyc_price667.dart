// 667 (Daniel, 17/12) — PRIX DE LA VÉRIFICATION D'IDENTITÉ : l'équivalent de
// 3 € dans la devise du compte, calculé par le SERVEUR. UN SEUL point de
// lecture pour toute l'app. Montant ou devise absents : aucun montant n'est
// montré (jamais « 3 € » par défaut).
import 'package:hopetsit/utils/currency_helper.dart';

class KycPrice667 {
  const KycPrice667(this.amount, this.currency, {this.text = ''});
  final double amount;
  final String currency;

  /// `priceText` du serveur, prêt à afficher.
  final String text;

  /// « 3,20 $US », dans la langue de l'APP ; une devise que l'app ne sait pas
  /// écrire garde le texte du serveur.
  String get label => CurrencyHelper.supportedCurrencies.contains(currency) || text.isEmpty ? CurrencyHelper.format(currency, amount) : text;

  /// Lit `GET /kyc/status` (`price`, `currency`) ou `POST
  /// /kyc/initiate-payment` (`amount`, `currency`). Null si incomplet, nul ou
  /// offert (`free`). Pure.
  static KycPrice667? of(Map<dynamic, dynamic>? m) {
    if (m == null || m['free'] == true) return null;
    final dynamic raw = m['price'] ?? m['amount'];
    final dynamic a = raw is Map ? raw['amount'] : raw;
    final double? v = a is num ? a.toDouble() : double.tryParse('${a ?? ''}');
    final String c = '${(raw is Map ? raw['currency'] : null) ?? m['currency'] ?? ''}'.trim().toUpperCase();
    final String text = '${m['priceText'] ?? ''}'.trim();
    if (v == null || v <= 0 || c.isEmpty || (!CurrencyHelper.supportedCurrencies.contains(c) && text.isEmpty)) return null;
    return KycPrice667(v, c, text: text);
  }

  /// « Vérification rapide » ou « Vérification rapide · 3,20 $US ». Pure.
  static String withPrice(String base, KycPrice667? p) => p == null ? base : '$base · ${p.label}';
}
