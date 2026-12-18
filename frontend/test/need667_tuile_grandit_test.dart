// 667 → 668 (BOB, 18/12/2026) — écran d'ouverture « De quoi as-tu besoin ? ».
// Défaut vu sur iPhone 17 Pro Max : la tuile « Promenade » coupait sa 2e ligne
// (« BOTTOM OVERFLOWED BY 18 PIXELS »). Cause : la rangée à hauteur égale
// (_EqualRow651) posait ses tuiles sous une contrainte SERRÉE ; quand le texte
// d'une tuile grandit APRÈS la première mise en page (police Inter chargée un
// instant plus tard, taille de texte du téléphone), la rangée n'était pas
// remesurée. Ce test fait grandir le texte après coup : rien ne doit déborder
// et les deux tuiles d'une ligne gardent la même hauteur.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/controllers/quick_request649.dart';
import 'package:hopetsit/views/guest/need649_screen.dart';

import 'home640_harness.dart';
import 'lotd_harness.dart';

void main() {
  setUpAll(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    await home640LoadIconFont();
  });
  setUp(() async {
    await lotdSetUp(role: 'owner');
    await GetStorage().erase();
  });
  tearDown(() async {
    await Get.deleteAll(force: true);
    Get.reset();
  });

  for (final double w in <double>[440, 393, 360]) {
    testWidgets('une tuile dont le texte grandit après coup ne déborde pas ($w)', (tester) async {
      lotdPhone(tester, width: w, height: w == 440 ? 956 : 852);
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      await tester.pumpWidget(lotdApp(Need649Screen(key: UniqueKey()), locale: const Locale('fr', 'FR')));
      await lotdSettle(tester);
      expect(tester.takeException(), isNull);
      final List<String> ids = kServices649;
      final double before = tester.getRect(find.byKey(Key('need649_svc_${ids[2]}'))).height;

      // Le texte grandit APRÈS la première mise en page (comme une police qui arrive).
      tester.platformDispatcher.textScaleFactorTestValue = 1.25;
      await tester.pump();
      await lotdSettle(tester, frames: 6);
      expect(tester.takeException(), isNull, reason: 'une tuile déborde quand son texte grandit');
      for (int i = 0; i + 1 < ids.length; i += 2) {
        final Rect a = tester.getRect(find.byKey(Key('need649_svc_${ids[i]}')));
        final Rect c = tester.getRect(find.byKey(Key('need649_svc_${ids[i + 1]}')));
        expect(a.height, c.height, reason: 'ligne ${i ~/ 2}');
      }
      expect(tester.getRect(find.byKey(Key('need649_svc_${ids[2]}'))).height, greaterThanOrEqualTo(before));
    });
  }
}
