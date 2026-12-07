import 'package:hopetsit/utils/units657.dart';
import 'package:get/get.dart';

/// 655 — une seule façon d'écrire une distance.
/// Lot 8 (contrôle ZOE P2 n°6) : virgule décimale en fr, de, es, it, pt, pl
/// (« 2,1 km ») ; JAMAIS de mètres — les positions sont floutées à ~1 km,
/// « 350 m » promettait une précision fausse : « moins de 1 km ».
/// « 38 km », « 12 698 km » au-delà de 10 km.
/// 657 — miles aux États-Unis (app en anglais) : voir [Units657]. Jamais
/// quand une autre langue est demandée explicitement.
String _u657(String s, String lang) => lang == 'en' ? Units657.text(s) : s;

const Set<String> _comma655 = <String>{'fr', 'de', 'es', 'it', 'pt', 'pl'};

const Map<String, String> _lt1655 = <String, String>{
  'fr': 'moins de 1 km',
  'en': 'less than 1 km',
  'es': 'menos de 1 km',
  'de': 'weniger als 1 km',
  'it': 'meno di 1 km',
  'pt': 'menos de 1 km',
  'pl': 'mniej niż 1 km',
  'ko': '1km 미만',
  'ja': '1km未満',
};

String pawKm655(double km, {String? lang}) {
  if (km.isNaN || km <= 0) return '';
  final l = (lang ?? Get.locale?.languageCode ?? 'fr').toLowerCase();
  if (km < 1) return _u657(_lt1655[l] ?? _lt1655['en']!, l);
  if (km < 10) {
    final s = km.toStringAsFixed(1);
    return _u657('${_comma655.contains(l) ? s.replaceAll('.', ',') : s} km', l);
  }
  final s = km.round().toString();
  final sep = (l == 'en' || l == 'ko' || l == 'ja') ? ',' : ' ';
  final b = StringBuffer();
  for (var i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 == 0) b.write(sep);
    b.write(s[i]);
  }
  return _u657('$b km', l);
}

/// « ~2 km » : distance vers une position FLOUTÉE (~1 km) — entier, ≥ 1,
/// avec « ~ », comme la feuille des candidats (lot 9, BOB A3 / B). Pure.
String approxKm655(double km, {String? lang}) {
  if (km.isNaN || km < 0) return '';
  final n = km < 1 ? 1 : km.round();
  final l = (lang ?? Get.locale?.languageCode ?? 'fr').toLowerCase();
  final sep = (l == 'en' || l == 'ko' || l == 'ja') ? ',' : ' ';
  final s = n.toString();
  final b = StringBuffer();
  for (var i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 == 0) b.write(sep);
    b.write(s[i]);
  }
  return _u657('~$b km', l);
}

/// Lot 9 (BOB A3) — cartes de l'accueil : la position du gardien / promeneur
/// est floutée à ~1 km → « À ~2 km de toi », jamais de décimale.
/// [serverKm] (`distanceKm655`) passe avant le calcul local.
String cardDistance655(double km, {double? serverKm}) {
  final d = approxKm655(serverKm ?? km);
  final tpl = 'card_distance_from_you'.trParams({'km': '\u0001'});
  if (d.isEmpty || !tpl.contains('\u0001 km')) {
    return Units657.text(
        'card_distance_from_you'.trParams({'km': '${(serverKm ?? km).round()}'}));
  }
  return tpl.replaceFirst('\u0001 km', d);
}
