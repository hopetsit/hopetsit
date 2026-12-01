// Capture de contrôle de l'écran 1 (Need649Screen) — build 651.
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
  // 651b — + allemand (libellés les plus longs) ; et les deux tuiles d'une
  // même ligne gardent la même hauteur (grille sans hauteur intrinsèque).
  for (final lang in <String>['fr', 'de']) {
    for (final b in Brightness.values) {
      for (final w in <double>[393, 320]) {
        testWidgets('écran 1 $lang ${b.name} $w', (tester) async {
          lotdPhone(tester, width: w, height: w == 320 ? 568 : 852);
          final k = GlobalKey();
          await tester.pumpWidget(home640Boundary(
              k,
              lotdApp(Need649Screen(key: UniqueKey()),
                  brightness: b,
                  locale: lang == 'de' ? const Locale('de', 'DE') : const Locale('fr', 'FR'))));
          await lotdSettle(tester);
          await home640Precache(tester);
          await lotdSettle(tester, frames: 12);
          expect(tester.takeException(), isNull);
          final ids = kServices649;
          for (var i = 0; i + 1 < ids.length; i += 2) {
            final a = tester.getRect(find.byKey(Key('need649_svc_${ids[i]}')));
            final c = tester.getRect(find.byKey(Key('need649_svc_${ids[i + 1]}')));
            expect(a.height, c.height, reason: '$lang $w ligne ${i ~/ 2}');
            expect(a.top, c.top, reason: '$lang $w ligne ${i ~/ 2}');
            expect(a.width, closeTo(c.width, 0.01));
          }
          final name = lang == 'fr'
              ? 'need651_${b.name}_${w.toInt()}'
              : 'need651_${lang}_${b.name}_${w.toInt()}';
          await home640Shot(tester, k, name);
          await tester.pump(const Duration(seconds: 7));
        });
      }
    }
  }
}
