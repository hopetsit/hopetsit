// v605 (30/09) — « Comprendre la PawMap » : Daniel, « vu que tout est
// numéroté, fais un menu avec les titres pour aller directement à la section
// sans défiler ». Sommaire cliquable en haut (9 langues). Les ondes du menu dans
// l'aide : test/aide667_test.dart.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/localization/v565/balade599_i18n.dart';
import 'package:hopetsit/localization/v565/pawmap605_i18n.dart';
import 'package:hopetsit/views/map/pawmap_help_screen.dart';

import 'lotd_harness.dart';

Future<void> _open(WidgetTester t, {double width = 375, Locale locale = const Locale('fr', 'FR')}) async {
  t.view.physicalSize = Size(width * 2, 812 * 2);
  t.view.devicePixelRatio = 2;
  addTearDown(t.view.reset);
  await t.pumpWidget(lotdApp(const PawMapHelpScreen(role: 'owner'), locale: locale));
  await t.pump(const Duration(milliseconds: 100));
}

void main() {
  setUp(() async => lotdSetUp(role: 'owner'));

  test('titre du sommaire + nouveau texte du contour : 9 langues', () {
    for (final l in const ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
      expect(pawmap605I18n[l]!['pm605_help_toc']!.trim(), isNotEmpty, reason: l);
      expect(balade599I18n[l]!['help599_t_dot']!.trim(), isNotEmpty, reason: l);
    }
    expect(balade599I18n['fr']!['help599_t_dot'], 'Le chiot du menu');
    for (final l in balade599I18n.keys) {
      expect(balade599I18n[l]!['nav666_pawmap_live'], startsWith('PawMap'), reason: l);
    }
  });

  for (final width in const [375.0, 768.0]) {
    testWidgets('${width.toInt()} px : chaque puce du sommaire amène à SA section', (t) async {
      await _open(t, width: width);
      expect(find.byKey(const ValueKey<String>('help_toc')), findsOneWidget);
      for (final sec in kPawHelpSections) {
        final chip = find.byKey(ValueKey<String>('help_toc_${sec.$1}'));
        await t.ensureVisible(chip);
        for (var i = 0; i < 8; i++) {
          await t.pump(const Duration(milliseconds: 80));
        }
        await t.tap(chip);
        for (var i = 0; i < 8; i++) {
          await t.pump(const Duration(milliseconds: 80));
        }
        final title = find.byKey(ValueKey<String>('help_sec_${sec.$1}'));
        final top = t.getTopLeft(title).dy;
        // Dernière section, plus courte que l'écran : la page est tout en bas.
        final pos = Scrollable.of(t.element(title)).position;
        final double limit = pos.pixels >= pos.maxScrollExtent - 1 ? 600 : 260;
        expect(top, inInclusiveRange(0, limit), reason: '${sec.$1} : titre à y=$top');
      }
      expect(t.takeException(), isNull);
    });
  }
}
