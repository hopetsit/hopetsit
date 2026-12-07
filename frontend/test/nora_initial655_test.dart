// 655 (BOB, 06/12) — avant paiement, l'autre partie arrive en « Nora L. ».
// Aucun texte de l'app ne doit afficher « Nora L.. » ni « Nora L. L. », ni
// une initiale d'initiale ; le prénom reste « Nora ».
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/utils/name_dots655.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/name_text655.dart';

void main() {
  test('nameDots655 : un seul point après une initiale, rien d\'autre ne bouge', () {
    expect(nameDots655('Tu ne peux plus écrire à Nora L..'), 'Tu ne peux plus écrire à Nora L.');
    expect(nameDots655('Nora L.'), 'Nora L.');
    expect(nameDots655('Attends...'), 'Attends...');
    expect(nameDots655('etc..'), 'etc..', reason: 'minuscules : pas un nom');
    expect(nameDots655('Écrire à Élodie É..'), 'Écrire à Élodie É.');
    expect(nameDots655('v1.2..3'), 'v1.2..3');
  });

  test('prénom : « Nora L. » → « Nora » (jamais l\'initiale)', () {
    expect(firstName655('Nora L.'), 'Nora');
    expect(fittedName655('Nora L.', double.infinity, style: const TextStyle()), 'Nora L.');
    expect(fittedName655('Nora L..', double.infinity, style: const TextStyle()), 'Nora L.');
  });

  test('9 langues : chaque phrase avec un nom tient « Nora L. »', () {
    final keys = AppTranslations().keys;
    var checked = 0;
    final bad = <String>[];
    for (final lang in keys.entries) {
      for (final e in lang.value.entries) {
        final v = e.value;
        if (!RegExp(r'\{(name|firstName|owner|sitter|walker|provider)\}|@(name|firstName|owner|sitter|walker)\b').hasMatch(v)) continue;
        final out = nameDots655(v
            .replaceAll(RegExp(r'\{(name|firstName|owner|sitter|walker|provider)\}'), 'Nora L.')
            .replaceAll(RegExp(r'@(name|firstName|owner|sitter|walker)\b'), 'Nora L.'));
        checked++;
        if (out.contains('L..') && !out.contains('L...')) bad.add('${lang.key}:${e.key} → $out');
        if (out.contains('L. L.')) bad.add('${lang.key}:${e.key} → $out');
      }
    }
    expect(checked, greaterThan(100));
    expect(bad, isEmpty, reason: bad.join('\n'));
  });

  testWidgets('InterText et NameText655 affichent « Nora L. » sans double point', (t) async {
    GoogleFonts.config.allowRuntimeFetching = false;
    await t.pumpWidget(ScreenUtilInit(
      designSize: const Size(393, 852),
      builder: (_, __) => const MaterialApp(
        home: Column(children: <Widget>[
          InterText(text: 'Tu ne peux plus écrire à Nora L..'),
          SizedBox(width: 300, child: NameText655('Nora L.')),
        ]),
      ),
    ));
    expect(find.text('Tu ne peux plus écrire à Nora L.'), findsOneWidget);
    expect(find.text('Nora L.'), findsOneWidget);
    expect(find.textContaining('L..'), findsNothing);
  });
}
