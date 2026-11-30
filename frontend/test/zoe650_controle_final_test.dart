// ZOE, 30/11/2026 — contrôle final du build 650.
// 1) Les 9 langues ont exactement les mêmes clés que l'anglais, et les mêmes
//    variables ({x}, @x) dans chaque texte.
// 2) L'estimation du formulaire envoie les jours LOCAUX choisis (startDay /
//    endDay), y compris pour une date « jour seul » (DateTime.utc à minuit).
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/utils/dates620.dart';

final _vars = RegExp(r'(\{[A-Za-z_][A-Za-z0-9_]*\}|(?<![A-Za-z0-9.])@[A-Za-z_][A-Za-z0-9_]*)');

// Écarts voulus, antérieurs au 650 : « @ne » (ordinal français de @n) et « Lui parler avant de réserver » (sans prénom).
const _ok = {'lb611_ordinal', 'cand644_ask_btn'};

Set<String> _varsOf(String s) => _vars.allMatches(s).map((m) => m.group(0)!).toSet();

void main() {
  test('9 langues : mêmes clés que l\'anglais, aucune valeur vide', () {
    final all = AppTranslations().keys;
    expect(all.keys.length, 9);
    final en = all['en_US']!;
    for (final e in all.entries) {
      final missing = en.keys.where((k) => !e.value.containsKey(k)).toList();
      final extra = e.value.keys.where((k) => !en.containsKey(k)).toList();
      final empty = e.value.entries.where((x) => x.value.trim().isEmpty && (en[x.key] ?? '').trim().isNotEmpty).map((x) => x.key).toList();
      expect(missing, isEmpty, reason: '${e.key} : clés absentes $missing');
      expect(extra, isEmpty, reason: '${e.key} : clés inconnues $extra');
      expect(empty, isEmpty, reason: '${e.key} : valeurs vides $empty');
    }
  });

  test('variables identiques à l\'anglais dans le français', () {
    final all = AppTranslations().keys;
    final en = all['en_US']!;
    final fr = all['fr_FR']!;
    final bad = <String>[];
    for (final k in en.keys) {
      final a = _varsOf(en[k]!);
      final b = _varsOf(fr[k] ?? '');
      if (a.isNotEmpty && !a.every(b.contains) && !_ok.contains(k)) bad.add(k);
    }
    expect(bad, isEmpty, reason: 'variables perdues en français : $bad');
  });

  test('estimation : startDay / endDay envoyés (jours choisis)', () {
    final local = estimateBody620(
      serviceType: 'home_visit',
      dateMode: DateMode620.exact,
      startDate: DateTime(2026, 12, 15, 19, 0),
      endDate: DateTime(2026, 12, 16, 20, 0),
      visitsPerDay: 2,
    );
    expect(local['startDay'], '2026-12-15');
    expect(local['endDay'], '2026-12-16');
    expect((local['post'] as Map)['startDay'], '2026-12-15');
    final bare = estimateBody620(
      serviceType: 'house_sitting',
      dateMode: DateMode620.exact,
      startDate: DateTime.utc(2026, 12, 15),
      endDate: DateTime.utc(2026, 12, 18),
    );
    expect(bare['startDay'], '2026-12-15');
    expect(bare['endDay'], '2026-12-18');
    final tbd = estimateBody620(serviceType: 'house_sitting', dateMode: DateMode620.tbd);
    expect(tbd.containsKey('startDay'), isFalse);
    expect(tbd.containsKey('endDay'), isFalse);
  });
}
