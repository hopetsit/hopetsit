// 676 (ZOE) — tous les textes de l'app : clés utilisées et absentes, mots interdits, promesse de revenu, repères, émojis des paquets 676.
import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/localization/app_translations.dart';

void main() {
  final Map<String, Map<String, String>> all = AppTranslations().keys;
  test('9 langues', () => expect(all.length, greaterThanOrEqualTo(9), reason: '${all.keys}'));
  test('toute clé écrite en toutes lettres avec .tr existe dans les 9 langues', () {
    final Set<String> used = <String>{};
    for (final File f in Directory('lib').listSync(recursive: true).whereType<File>()) {
      if (!f.path.endsWith('.dart') || f.path.contains('/localization/')) continue;
      for (final RegExpMatch m in RegExp(r"'([a-z][a-z0-9]*_[a-z0-9_]+)'\s*\.tr\b").allMatches(f.readAsStringSync())) { used.add(m.group(1)!); }
      for (final RegExpMatch m in RegExp(r"(?:l676|m676)\('([a-z0-9_]+)'\)").allMatches(f.readAsStringSync())) { used.add(m.group(1)!); }
    }
    final List<String> bad = <String>[];
    all.forEach((String l, Map<String, String> m) { for (final String k in used) { if (!m.containsKey(k)) bad.add('$l $k'); } });
    // ignore: avoid_print
    print('clés vérifiées : ${used.length}');
    // ignore: avoid_print
    print('ABSENTES ${bad.length}');
    expect(bad, isEmpty);
  });
  test('mots interdits dans les valeurs', () {
    final List<String> bad = <String>[];
    all.forEach((String l, Map<String, String> m) => m.forEach((String k, String v) {
          if (RegExp(r'séquestre|sequestre', caseSensitive: false).hasMatch(v) || (l.startsWith('fr') && RegExp(r'\bwallet\b', caseSensitive: false).hasMatch(v))) bad.add('$l $k : $v');
          if (l.startsWith('fr') && RegExp(r'(gagne|gagner|revenu).{0,30}\d+\s*€|jusqu.à \d+ ?€ par', caseSensitive: false).hasMatch(v)) bad.add('PROMESSE? $l $k : $v');
        }));
    // ignore: avoid_print
    print('INTERDITS ${bad.length}');
    expect(bad, isEmpty);
  });
  test('mêmes repères que le français, clés 676', () {
    final Map<String, String> fr = all['fr_FR'] ?? all['fr']!;
    final List<String> bad = <String>[];
    Set<String> marks(String s) => RegExp(r'\{[a-zA-Z]+\}|@[a-zA-Z]+').allMatches(s).map((m) => m.group(0)!).toSet();
    all.forEach((String l, Map<String, String> m) => m.forEach((String k, String v) {
          if (!k.contains('676')) return;
          if (v.trim().isEmpty) bad.add('$l $k vide');
          if (fr[k] != null && !(marks(v).containsAll(marks(fr[k]!)) && marks(fr[k]!).containsAll(marks(v)))) bad.add('$l $k : $v  ≠ ${fr[k]}');
          if (!l.startsWith('fr') && v == fr[k] && v.length > 14) bad.add('FRANÇAIS? $l $k : $v');
        }));
    // ignore: avoid_print
    print('REPÈRES ${bad.length} : ${bad.take(40).join('\n')}');
  });
}
