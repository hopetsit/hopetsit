// 667 (essai Android, capture p_31 : « la réponse de Inès ») — en français,
// « de » devant un prénom qui commence par une voyelle ou un h muet devient
// « d' » : « d'Inès », « d'Hugo », mais « de Paul », « de Yann ».
//
// Seul le FRANÇAIS change : les autres langues gardent leur texte tel quel
// (« de Inés » est juste en espagnol, « de Inês » en portugais).
//
// Emploi : à la place de `.tr.replaceAll('{name}', prenom)`, écrire
// `.tr.nom667('{name}', prenom)` ; à la place de `.trParams({'name': p})`,
// écrire `.trParamsNom667({'name': p})`.
import 'package:get/get.dart';

const String _voyelles667 = 'AEIOUHÀÂÄÆÉÈÊËÎÏÔÖŒÙÛÜaeiouhàâäæéèêëîïôöœùûü';

/// Vrai si « de » doit s'élider devant [name] (voyelle ou h muet).
bool elideDe667(String name) {
  final String n = name.trimLeft();
  if (n.isEmpty) return false;
  return _voyelles667.contains(n[0]);
}

/// « de » + prénom, à la française : `deNom667('Inès')` → « d'Inès »,
/// `deNom667('Paul')` → « de Paul », `deNom667('Hugo')` → « d'Hugo »,
/// `deNom667('Yann')` → « de Yann ».
String deNom667(String name) {
  final String n = name.trim();
  return elideDe667(n) ? "d'$n" : 'de $n';
}

/// 677 (C1) — l'animal SANS NOM (« ton animal », « l'animal »…) dans les langues où l'article se fond dans la
/// préposition ou se décline. Les mêmes mots que `bh0812_pet_fallback` et `pet_any677` (un essai le vérifie).
const Map<String, List<String>> _anyPet677 = <String, List<String>>{
  'fr': <String>['ton animal', "l'animal"],
  'en': <String>['your pet', 'the pet'],
  'es': <String>['tu mascota', 'la mascota'],
  'de': <String>['dein Tier', 'das Tier'],
  'it': <String>['il tuo animale', "l'animale"],
  'pt': <String>['o teu animal', 'o animal'],
  'pl': <String>['twoje zwierzę', 'zwierzę'],
};

/// « vom Tier », « dell'animale », « do teu animal » : la préposition [prep] et l'animal sans nom [v]. Pure.
String _prepPet677(String lang, String prep, String v) {
  final bool up = prep[0] != prep[0].toLowerCase();
  String cap(String s) => up ? s[0].toUpperCase() + s.substring(1) : s;
  switch (lang) {
    case 'de': // datif
      if (v.startsWith('dein ')) return '$prep deinem ${v.substring(5)}';
      if (prep.toLowerCase() == 'von') return cap('vom ${v.substring(4)}');
      return '$prep dem ${v.substring(4)}';
    case 'it':
      const Map<String, String> stem = <String, String>{'di': 'del', 'a': 'al', 'da': 'dal', 'su': 'sul'};
      final String s = stem[prep.toLowerCase()]!;
      return cap(v.startsWith("l'") ? "${s}l'${v.substring(2)}" : '$s ${v.substring(3)}');
    default: // pt
      const Map<String, String> join = <String, String>{'de': 'do', 'a': 'ao', 'em': 'no', 'por': 'pelo'};
      return cap('${join[prep.toLowerCase()]!} ${v.substring(2)}');
  }
}

const Map<String, String> _preps677 = <String, String>{
  'de': 'von|mit|bei|zu|nach|aus',
  'it': 'di|a|da|su',
  'pt': 'de|a|em|por',
};

/// 677 — [value] est un animal sans nom : contractions, et majuscule quand la phrase COMMENCE par lui.
String _anyPetInText677(String text, String token, String value, String lang) {
  final String t = RegExp.escape(token);
  String out = text;
  final String? preps = _preps677[lang];
  if (preps != null) {
    out = out.replaceAllMapped(RegExp('(^|[^\\p{L}])($preps) $t', unicode: true, caseSensitive: false),
        (Match m) => '${m.group(1)}${_prepPet677(lang, m.group(2)!, value)}');
  }
  return out.replaceAllMapped(RegExp('(^[¿¡«"“„]?|[.!?…] [¿¡]?)$t', unicode: true),
      (Match m) => '${m.group(1)}${value[0].toUpperCase()}${value.substring(1)}');
}

/// Remplace [token] par [value] dans un texte déjà traduit. En français (ou si
/// [lang] commence par « fr »), « de {token} » / « De {token} » devient
/// « d'Inès » / « D'Inès » quand le prénom commence par une voyelle.
String nomInText667(String text, String token, String value, {String? lang}) {
  final String code = (lang ?? Get.locale?.languageCode ?? '').toLowerCase();
  String out = text;
  final String lang677 = code.split(RegExp('[-_]')).first;
  if (_anyPet677[lang677]?.contains(value.trim()) ?? false) {
    return _anyPetInText677(text, token, value.trim(), lang677).replaceAll(token, value);
  }
  if (code.startsWith('fr') && elideDe667(value)) {
    final String v = value.trim();
    out = out.replaceAllMapped(
      RegExp(r'\b([Dd])e ' + RegExp.escape(token)),
      (Match m) => "${m.group(1)}'$v",
    );
  }
  return out.replaceAll(token, value);
}

extension Nom667 on String {
  /// `.tr.nom667('{name}', prenom)` : comme `replaceAll`, avec « d'Inès » en
  /// français.
  String nom667(String token, String value, {String? lang}) =>
      nomInText667(this, token, value, lang: lang);

  /// `.trParamsNom667({'name': prenom})` : comme `trParams` (clés `@name`),
  /// avec « d'Inès » en français.
  String trParamsNom667(Map<String, String> params, {String? lang}) {
    String out = tr;
    params.forEach((String k, String v) {
      out = nomInText667(out, '@$k', v, lang: lang);
    });
    return out;
  }
}
