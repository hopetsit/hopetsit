// Raccords 657 — les paquets de textes écrits à la main par les raccords
// (`raccord657_i18n.dart`, `raccord657_video_i18n.dart`,
// `raccord657_map_i18n.dart`) :
//   · 9 langues, mêmes clés, mêmes paramètres, aucune valeur vide ;
//   · aucun émoji ;
//   · AUCUNE clé de `lot657I18n` redéfinie (le paquet 657 est généré par
//     build657.py : une régénération ne doit rien écraser ni être écrasée) ;
//   · aucune clé partagée entre deux paquets de raccord ;
//   · les noms de produit (HoPetSit, PawMap, PawSpot…) ne sont jamais
//     traduits : présents en français ⇒ présents tels quels partout ;
//   · branchés dans `v565Packs` : `.tr` les trouve.
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/localization/v565/lot657_i18n.dart';
import 'package:hopetsit/localization/v565/raccord657_i18n.dart';
import 'package:hopetsit/localization/v565/raccord657_map_i18n.dart';
import 'package:hopetsit/localization/v565/raccord657_video_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';

const List<String> _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];

final RegExp _emoji = RegExp(
    '[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}\u{231A}\u{231B}\u{23E9}-\u{23F3}\u{23F8}-\u{23FA}\u{FE0F}]',
    unicode: true);
final RegExp _param = RegExp(r'\{[a-zA-Z0-9_]+\}|@[a-zA-Z_]+|%s');
const List<String> _brands = <String>[
  'HoPetSit', 'PawMap', 'PawFollow', 'PawSpot', 'PawBoost', 'Paw Premium', 'PawPoints',
];

void main() {
  final Map<String, Map<String, Map<String, String>>> packs =
      <String, Map<String, Map<String, String>>>{
    'raccord657I18n': raccord657I18n,
    'raccord657VideoI18n': raccord657VideoI18n,
    'raccord657MapI18n': raccord657MapI18n,
  };

  for (final MapEntry<String, Map<String, Map<String, String>>> p in packs.entries) {
    group(p.key, () {
      final Map<String, Map<String, String>> pack = p.value;

      test('9 langues, mêmes clés, mêmes paramètres, rien de vide, aucun émoji', () {
        expect(pack.keys.toSet(), _langs.toSet());
        final Set<String> ref = pack['fr']!.keys.toSet();
        for (final String l in _langs) {
          expect(pack[l]!.keys.toSet(), ref, reason: l);
          for (final MapEntry<String, String> e in pack[l]!.entries) {
            expect(e.value.trim(), isNotEmpty, reason: '$l ${e.key}');
            expect(_emoji.hasMatch(e.value), isFalse, reason: '$l ${e.key} : ${e.value}');
            final List<String> a =
                _param.allMatches(pack['fr']![e.key]!).map((m) => m.group(0)!).toList()..sort();
            final List<String> b = _param.allMatches(e.value).map((m) => m.group(0)!).toList()..sort();
            expect(b, a, reason: 'paramètres $l ${e.key}');
            for (final String brand in _brands) {
              if (pack['fr']![e.key]!.contains(brand)) {
                expect(e.value.contains(brand), isTrue, reason: '$brand traduit : $l ${e.key}');
              }
            }
          }
        }
      });

      test('ne redéfinit aucune clé du paquet 657 généré', () {
        for (final String l in _langs) {
          final Set<String> mine = pack[l]!.keys.toSet();
          final Set<String> theirs = lot657I18n[l]!.keys.toSet();
          expect(mine.intersection(theirs), isEmpty, reason: l);
        }
      });

      test('branché : v565For rend ses textes', () {
        expect(v565Packs.contains(pack), isTrue);
        for (final String l in _langs) {
          final Map<String, String> merged = v565For(l);
          for (final MapEntry<String, String> e in pack[l]!.entries) {
            expect(merged[e.key], e.value, reason: '$l ${e.key}');
          }
        }
      });
    });
  }

  test('aucune clé partagée entre deux paquets de raccord', () {
    final List<Set<String>> sets = packs.values.map((p) => p['fr']!.keys.toSet()).toList();
    for (int i = 0; i < sets.length; i++) {
      for (int j = i + 1; j < sets.length; j++) {
        expect(sets[i].intersection(sets[j]), isEmpty);
      }
    }
  });
}
