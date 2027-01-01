// 676 (FLO, décision de Daniel du 01/01/2027) — LA MONNAIE SUIT LE PAYS, côté
// app. Un prestataire ne choisit plus sa devise : elle est celle du pays où il
// travaille. Mêmes listes que le serveur (`utils/serviceCurrency667.js`), qui
// reste le seul à décider de la monnaie rangée sur le compte.
//
// Fonctions PURES : aucun réseau, aucun widget.
import 'package:hopetsit/utils/currency_helper.dart';

const Set<String> _euroIso676 = <String>{
  'AT', 'BE', 'BG', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MC', 'MT', 'NL', //
  'PT', 'SI', 'SK', 'AD', 'SM', 'VA', 'ME', 'XK', 'GP', 'MQ', 'GF', 'RE', 'YT',
};
const Map<String, String> _isoCurrency676 = <String, String>{
  'US': CurrencyHelper.usd, 'PR': CurrencyHelper.usd, 'GB': CurrencyHelper.gbp, 'UK': CurrencyHelper.gbp, //
  'CH': CurrencyHelper.chf, 'LI': CurrencyHelper.chf, 'KR': CurrencyHelper.krw, 'JP': CurrencyHelper.jpy,
};

/// Monnaie d'un pays (ISO-2), ou null : pays inconnu, ou monnaie que HoPetSit
/// ne gère pas (Pologne, Canada, Australie…). Rien n'est inventé.
String? currencyOfCountry676(String? iso) {
  final String c = (iso ?? '').trim().toUpperCase();
  return _isoCurrency676[c] ?? (_euroIso676.contains(c) ? CurrencyHelper.eur : null);
}

final Map<String, String> _dialCurrency676 = <String, String>{
  '1': CurrencyHelper.usd, '44': CurrencyHelper.gbp, '41': CurrencyHelper.chf, '423': CurrencyHelper.chf, //
  '82': CurrencyHelper.krw, '81': CurrencyHelper.jpy,
  for (final String d in <String>[
    '33', '34', '351', '39', '49', '32', '352', '31', '353', '43', '358', '30', '356', '357', '372', '371', '370', //
    '386', '421', '385', '359', '377', '376', '378', '382', '383', '262', '590', '594', '596',
  ])
    d: CurrencyHelper.eur,
};

/// Peut-on dire que [currency] est bien « la monnaie du pays où tu
/// travailles » ? Le pays du compte décide ; sans pays, l'indicatif peut
/// seulement dire NON (un Polonais payé en euros). Sans aucun indice : oui, le
/// serveur range la monnaie du lieu.
bool isHomeCurrency676({required String currency, String? country, String? dialCode}) {
  final String cur = currency.trim().toUpperCase();
  final String iso = (country ?? '').trim();
  if (iso.isNotEmpty) return currencyOfCountry676(iso) == cur;
  final String dial = (dialCode ?? '').replaceAll(RegExp(r'[^0-9]'), '');
  if (dial.isEmpty) return true;
  return _dialCurrency676[dial] == cur;
}

/// Au-delà, le prix d'un animal supplémentaire mérite une relecture (une
/// gardienne avait mis 250 € ; la médiane est de 10 €) : 100 €, ou l'équivalent
/// arrondi (taux BCE du 31/12/2026).
double extraPetWarnAbove676(String currency) => switch (currency.trim().toUpperCase()) {
      CurrencyHelper.gbp => 80,
      CurrencyHelper.krw => 140000,
      CurrencyHelper.jpy => 17000,
      _ => 100,
    };
