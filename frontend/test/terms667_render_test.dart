// 667 — CGU : clause « Payer sur HoPetSit » (Daniel, 17/12/2026) et chat
// ouvert avant le paiement. Rendu de l'écran Conditions en fr / en / de, clair
// et sombre : la section s'affiche, aucune clé brute, aucune exception.
// Captures PNG écrites seulement si TERMS667_SHOTS=<dossier> est défini.
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/views/profile/terms_and_conditions_screen.dart';

import 'lotd_harness.dart';

Future<void> _loadFonts() async {
  Future<ByteData> f(String p) async =>
      ByteData.view(Uint8List.fromList(await File(p).readAsBytes()).buffer);
  for (final family in ['Roboto', 'Inter', '.SF UI Text', 'Poppins']) {
    final l = FontLoader(family)
      ..addFont(f('assets/fonts/Inter-Regular.ttf'))
      ..addFont(f('assets/fonts/Inter-Bold.ttf'));
    await l.load();
  }
}

// 22/12/2026 : § 10 « Paiement » corrigé (plus de « séquestre ») → « Dernière mise à jour » = 22 décembre.
const _cases = <String, List<String>>{
  'fr': ['fr', 'FR', '10 bis. Payer sur HoPetSit', 'tu peux la contester', '22 décembre 2026', 'avant le Paiement'],
  'en': ['en', 'US', '10a. Paying on HoPetSit', 'you can challenge it', 'December 22, 2026', 'before Payment'],
  'de': ['de', 'DE', '10a. Bezahlen über HoPetSit', 'Sie können sie anfechten', '22. Dezember 2026', 'schon vor der Zahlung'],
};

void main() {
  setUpAll(_loadFonts);
  final shots = Platform.environment['TERMS667_SHOTS'];

  for (final c in _cases.values) {
    for (final dark in [false, true]) {
      group('${c[0]} ${dark ? 'sombre' : 'clair'}', () {
        setUp(() async {
          await lotdSetUp(role: 'owner');
          await GetStorage().write('language_code', c[0]);
          // Le serveur n'a pas (encore) la nouvelle version : 404 → texte embarqué.
          lotdResponder = (req) => req.url.path.contains('/terms/')
              ? <String, dynamic>{'__status': 404}
              : <String, dynamic>{};
        });
        tearDown(() => lotdResponder = null);

        testWidgets('section « payer sur HoPetSit » affichée', (tester) async {
          lotdPhone(tester, width: 375, height: 812);
          final key = GlobalKey();
          await tester.pumpWidget(RepaintBoundary(
            key: key,
            child: lotdApp(const TermsAndConditionsScreen(),
                locale: Locale(c[0], c[1]),
                brightness: dark ? Brightness.dark : Brightness.light),
          ));
          await lotdSettle(tester, frames: 6);
          expect(tester.takeException(), isNull);

          // 667 (essai Android, p_149) — le texte est mis en forme (titres,
          // gras, puces) : on lit tous les paragraphes rendus.
          final text = tester
              .widgetList<RichText>(find.byType(RichText))
              .map((RichText r) => r.text.toPlainText())
              .join('\n');
          for (final needle in c.sublist(2)) {
            expect(text, contains(needle), reason: '${c[0]} : « $needle » absent');
          }
          expect(RegExp(r'\b[a-z0-9]+(_[a-z0-9]+){2,}\b').hasMatch(text), isFalse);
          expect(text.contains('**'), isFalse, reason: 'Markdown brut à l’écran');
          expect(find.byType(SelectionArea), findsOneWidget, reason: 'texte sélectionnable');

          // Amène la nouvelle section à l'écran.
          await tester.ensureVisible(find.textContaining(c[2], findRichText: true).first);
          await lotdSettle(tester, frames: 2);
          expect(tester.takeException(), isNull);

          if (shots != null) {
            await tester.runAsync(() async {
              final b = key.currentContext!.findRenderObject()! as RenderRepaintBoundary;
              final img = await b.toImage(pixelRatio: 2);
              final png = await img.toByteData(format: ui.ImageByteFormat.png);
              await File('$shots/cgu667_${c[0]}_${dark ? 'sombre' : 'clair'}.png')
                  .writeAsBytes(png!.buffer.asUint8List());
            });
          }
          Get.reset();
        }, timeout: const Timeout(Duration(seconds: 60)));
      });
    }
  }
}
