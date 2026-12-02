// Capture de contrôle 652 (PAM, 02/12/2026) — écran « Ta demande » :
// (1) oublis marqués d'un coup, (2) ville sous le code postal, (3) plusieurs villes.
// HOME640_SHOTS=<dossier> flutter test test/shot652_need_test.dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/controllers/quick_request649.dart';
import 'package:hopetsit/services/push_notification_service.dart';
import 'package:hopetsit/views/guest/need649_screen.dart';

import 'home640_harness.dart';
import 'lotd_harness.dart';

Map<String, dynamic> _places(List<String> cities) => <String, dynamic>{
      'ok': true,
      'code': '95000',
      'country': 'FR',
      'places': [for (final c in cities) {'city': c, 'country': 'FR', 'lat': 49.0, 'lng': 2.0}],
    };

void main() {
  setUpAll(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    await home640LoadIconFont();
  });
  setUp(() async {
    await lotdSetUp(role: 'owner');
    await GetStorage().erase();
    lotdResponder = (_) => const <String, dynamic>{};
    PushNotificationService.deferEntryAsk649 = false;
  });
  tearDown(() async {
    await Get.deleteAll(force: true);
    Get.reset();
  });

  for (final b in Brightness.values) {
    for (final scene in <String>['oublis', 'ville', 'villes']) {
      testWidgets('652 $scene ${b.name}', (tester) async {
        lotdPhone(tester, width: 375, height: 812);
        final c = QuickRequest649Controller(initialService: 'garde')..countryForTests = 'FR';
        c.postalFetcher = (code, country) async => scene == 'villes'
            ? _places(['Boisemont', 'Cergy', 'Neuville-sur-Oise'])
            : _places(['Cergy']);
        c.onPublished = (_) {};
        c.sessionApplier = (_) async => true;
        final k = GlobalKey();
        await tester.pumpWidget(home640Boundary(
            k,
            lotdApp(QuickRequest649Screen(initialService: 'garde', controller: c),
                brightness: b)));
        await lotdSettle(tester);
        await home640Precache(tester);
        if (scene == 'oublis') {
          await tester.ensureVisible(find.byKey(const Key('need649_primary')));
          await tester.tap(find.byKey(const Key('need649_primary')));
          await lotdSettle(tester, frames: 12);
          expect(find.byKey(const Key('need652_miss_animal_msg')), findsOneWidget);
        } else {
          await tester.tap(find.byKey(const Key('need649_animal_chien')));
          await tester.enterText(find.byKey(const Key('need649_postal')), '95000');
          await tester.pump(const Duration(milliseconds: 600));
          await lotdSettle(tester, frames: 12);
          await tester.ensureVisible(find.byKey(const Key('need649_postal')));
          await lotdSettle(tester);
          expect(
              find.byKey(Key(scene == 'ville' ? 'need652_place_line' : 'need652_place_choice')),
              findsOneWidget);
        }
        expect(tester.takeException(), isNull);
        await home640Shot(tester, k, 'need652_${scene}_${b.name}');
        await tester.pumpWidget(const SizedBox.shrink());
        await tester.pump(const Duration(seconds: 7));
      });
    }
  }
}
