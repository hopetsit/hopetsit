// Capture de contrôle de l'écran 1 (Need649Screen) — build 651.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:google_fonts/google_fonts.dart';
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
  for (final b in Brightness.values) {
    for (final w in <double>[393, 320]) {
      testWidgets('écran 1 ${b.name} $w', (tester) async {
        lotdPhone(tester, width: w, height: w == 320 ? 568 : 852);
        final k = GlobalKey();
        await tester.pumpWidget(home640Boundary(k, lotdApp(Need649Screen(key: UniqueKey()), brightness: b)));
        await lotdSettle(tester);
        await home640Precache(tester);
        await lotdSettle(tester, frames: 12);
        expect(tester.takeException(), isNull);
        await home640Shot(tester, k, 'need651_${b.name}_${w.toInt()}');
        await tester.pump(const Duration(seconds: 7));
      });
    }
  }
}
