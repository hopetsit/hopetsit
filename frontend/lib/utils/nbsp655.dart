import 'package:get/get.dart';
import 'package:hopetsit/utils/name_dots655.dart';

// ZOE 655 (06/12) — typographie : « merci ! » ne doit jamais se couper en
// « merci » / « ! » en fin de ligne. Un espace ordinaire devant ! ? : ; » (et
// après «) devient insécable. Rien d'autre ne change.
String nbsp655(String s) => s
    .replaceAllMapped(RegExp(r' +([!?:;»])'), (m) => ' ${m[1]}')
    .replaceAllMapped(RegExp(r'« +'), (_) => '« ');

/// Texte d'un message de discussion tel qu'affiché : masque du serveur dans
/// la langue de l'utilisateur, puis espaces insécables. Pure (hors langue).
String chatBodyText655(String s) => nbsp655(masked655(s));

/// ZOE 655 (06/12) — « Libellé : » selon la langue : espace insécable avant
/// les deux-points en français, deux-points pleine chasse en japonais, « : »
/// collé ailleurs (capture se5 : « 現在の治療 : » en japonais).
String labelColon655(String label, [String? languageCode]) {
  final l = (languageCode ?? '').toLowerCase();
  if (l == 'fr') return '$label : ';
  if (l == 'ja') return '$label：';
  return '$label: ';
}

/// 671 (ZOE) — même règle dans la langue de l'app ; la valeur suit, ou se trouve à côté.
String label671(String label) => labelColon655(label, Get.locale?.languageCode);

/// 667 (ZOE, vu par PAM : « … » dans l'app en anglais) — un texte cité entre
/// les guillemets de la langue : « … » en français (espaces insécables),
/// “…” en anglais et en coréen, „…“ en allemand, „…” en polonais, 「…」 en
/// japonais, «…» en espagnol, italien et portugais. Pure.
String quote667(String text, [String? languageCode]) {
  final String t = text.trim();
  switch ((languageCode ?? '').toLowerCase().split(RegExp('[-_]')).first) {
    case 'fr':
      return '« $t »';
    case 'de':
      return '„$t“';
    case 'pl':
      return '„$t”';
    case 'ja':
      return '「$t」';
    case 'es':
    case 'it':
    case 'pt':
      return '«$t»';
    default: // en, ko, et toute autre langue
      return '“$t”';
  }
}
