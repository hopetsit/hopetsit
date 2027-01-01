import 'package:get/get.dart';

/// v451 — Daniel : l'âge s'affichait « 0m ans » (et ne se mettait pas à jour).
/// L'âge renvoyé par le backend peut être :
///   - un NOMBRE D'ANNÉES brut (« 2 »)  → édité dans la fiche,
///   - une forme dérivée de la date de naissance : « 5m » (mois) / « 2y » (ans).
/// Ce helper formate proprement ET localisé, sans JAMAIS coller « ans » derrière
/// un suffixe d'unité (fin du bug « 0m ans »). Retourne '' si vide.
String petAgeDisplay(String? rawAge) {
  final a = (rawAge ?? '').trim();
  if (a.isEmpty) return '';
  // v465 — Daniel : « 0m ans » s'affichait encore. RACINE : un âge INCONNU
  // (0) ne doit RIEN afficher du tout, et certaines valeurs arrivaient
  // malformées (« 0m ans », « 0 mois »). On parse le nombre + l'unité de
  // façon tolérante et on retourne '' dès que le nombre vaut 0.
  // Mois : « 5m », « 5 m », « 5m ans » (malformé), « 5 mois ».
  final months =
      RegExp(r'^(\d+)\s*(?:m\b|mois)', caseSensitive: false).firstMatch(a);
  if (months != null) {
    final n = int.tryParse(months.group(1)!) ?? 0;
    if (n <= 0) return ''; // âge inconnu → on n'affiche rien (fini « 0m ans »)
    return '$n ${(n == 1 ? _oneMonth676[_lang676] : null) ?? 'pet_age_months'.tr}';
  }
  // Années : « 2y », « 2 ans », « 2 », « 2 años/years/jahre/anni/anos ».
  final years = RegExp(
    r'^(\d+)\s*(?:y\b|ans|años|years|jahre|anni|anos)?',
    caseSensitive: false,
  ).firstMatch(a);
  if (years != null && years.group(1) != null) {
    final n = int.tryParse(years.group(1)!) ?? 0;
    if (n <= 0) return '';
    // 676 — polonais : « 3 lata », pas « 3 lat ». Ailleurs, comme avant.
    if (_isPolish676) return '$n ${polishYears676(n)}';
    return '$n ${(n == 1 ? _oneYear676[_lang676] : null) ?? 'pet_age_unit'.tr}';
  }
  return a; // forme inattendue → affichée telle quelle (jamais d'unité en trop)
}

String get _lang676 => (Get.locale?.languageCode ?? '').toLowerCase();
bool get _isPolish676 => _lang676 == 'pl';

/// 676 — « 1 an », « 1 mois » : le singulier, quand il diffère du texte habituel. Absents : allemand « J. », polonais
/// « mies. » (abréviations invariables), français « mois », coréen et japonais (un seul mot).
const Map<String, String> _oneYear676 = <String, String>{'fr': 'an', 'en': 'yr', 'es': 'año', 'it': 'anno', 'pt': 'ano'};
const Map<String, String> _oneMonth676 = <String, String>{'en': 'month', 'es': 'mes', 'de': 'Monat', 'it': 'mese', 'pt': 'mês'};

/// 676 (ZOE, lot I2) — le mot « an » en polonais a trois formes : 1 rok ;
/// 2-4, 22-24, 32-34… lata ; tout le reste lat (5-21, donc 12, 13 et 14). Pure.
String polishYears676(int n) {
  if (n == 1) return 'rok';
  final int d = n % 10, h = n % 100;
  return d >= 2 && d <= 4 && !(h >= 12 && h <= 14) ? 'lata' : 'lat';
}

/// 676 — âge en années d'un animal : [usual] est le texte de la langue, tel
/// qu'avant ; seul le polonais choisit sa forme ici.
String petYears676(int n, String usual) => _isPolish676 && n > 0 ? '$n ${polishYears676(n)}' : usual;
