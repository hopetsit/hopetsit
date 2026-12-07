// 657 (raccord 5, partie CARTE) — distances AFFICHÉES de la PawMap dans
// l'unité du pays : miles / pieds pour un compte en anglais aux États-Unis
// (`Units657.imperial`), mètres / kilomètres partout ailleurs — et dans ce
// cas le texte est EXACTEMENT celui d'avant.
//
// `Units657` (lib/utils/units657.dart, autre lot) convertit « N km » et
// « N kg » ; la carte affiche aussi des MÈTRES (« 40 m devant toi »,
// « 350 m » dans « Autour de moi ») : ils passent par ici.
//
// Affichage seulement : aucune valeur envoyée au serveur ne passe par ces
// fonctions (rayons, coordonnées et distances partent toujours en km / m).
import 'package:hopetsit/utils/units657.dart';

const double _kFtPerKm657 = 3280.84;

/// Distance (km) en unités impériales : « 130 ft » sous ~1 000 pieds,
/// sinon « 0.7 mi », « 12 mi » (règle de `Units657.miles`).
String pawImperialDistance657(double km) {
  final double k = km.isFinite && km > 0 ? km : 0;
  final double ft = k * _kFtPerKm657;
  if (ft < 1000) {
    final int step = ft < 100 ? 5 : 10;
    int r = (ft / step).round() * step;
    if (r < 5) r = 5;
    return '$r ft';
  }
  return '${Units657.miles(k)} mi';
}

/// [metric] = le texte d'avant (« 350 m », « 1,2 km »…) pour la distance
/// [km] : rendu tel quel hors impérial, sinon converti.
/// [force] : tests (true / false) ; null = réglage réel.
String pawDistance657(double km, String metric, {bool? force}) {
  if (!(force ?? Units657.imperial)) return metric;
  return pawImperialDistance657(km);
}

/// « 40 m » dans un texte → « 130 ft » ; « 5 km » → « 3.1 mi » (via
/// `Units657.text`). Hors impérial : le texte tel quel.
/// Ne s'applique qu'à des textes de DISTANCE (un « m » de minutes serait
/// converti à tort) : « 5 min » n'est pas touché (`m` suivi d'une lettre).
String pawUnitsText657(String s, {bool? force}) {
  if (!(force ?? Units657.imperial) || s.isEmpty) return s;
  final String out = s.replaceAllMapped(_meters657, (Match m) {
    final double? v = double.tryParse(m.group(1)!.replaceAll(',', ''));
    if (v == null) return m.group(0)!;
    return pawImperialDistance657(v / 1000);
  });
  return Units657.text(out, force: true);
}

// « 40 m », « 1,200 m », « 40m » — pas « 40 min », « 40 mi », « 40 ms ».
final RegExp _meters657 = RegExp(r'(\d[\d,]*(?:\.\d+)?)\s?m(?![A-Za-z])');
