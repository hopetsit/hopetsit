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

/// Remplace [token] par [value] dans un texte déjà traduit. En français (ou si
/// [lang] commence par « fr »), « de {token} » / « De {token} » devient
/// « d'Inès » / « D'Inès » quand le prénom commence par une voyelle.
String nomInText667(String text, String token, String value, {String? lang}) {
  final String code = (lang ?? Get.locale?.languageCode ?? '').toLowerCase();
  String out = text;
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
