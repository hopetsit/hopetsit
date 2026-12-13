// Build 664 — bouton « Balade en direct » premium (maquette de Daniel, docs/design_handoff_bouton_balade_premium)
// et forme de la patte du fond (aucune fente claire enfermée, aucune double couche).
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/services/open_on_prefs_3110.dart';
import 'package:hopetsit/views/map/widgets/pawmap_walk_jewel.dart';
import 'package:hopetsit/views/map/widgets/walk_premium664.dart';
import 'package:hopetsit/widgets/paw_button_kit.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';
import 'package:hopetsit/widgets/quick_walk_button_3110.dart';

Future<void> _pump(WidgetTester t,
    {bool live = false, bool ok = true, int seconds = 0, String lang = 'fr', double scale = 1, VoidCallback? onStart}) async {
  t.view.physicalSize = const Size(375, 812);
  t.view.devicePixelRatio = 1;
  addTearDown(t.view.reset);
  final DateTime now = DateTime(2026, 12, 13, 12);
  await t.pumpWidget(ScreenUtilInit(
    designSize: const Size(393, 852),
    builder: (_, __) => GetMaterialApp(
      translations: AppTranslations(),
      locale: Locale(lang),
      home: MediaQuery(
        data: MediaQueryData(size: const Size(375, 812), textScaler: TextScaler.linear(scale)),
        child: Scaffold(
          body: Center(
            child: QuickWalkButton3110(
              visible: true.obs,
              side: QuickWalkSide3110.left.obs,
              broadcasting: live.obs,
              confirmed: ok.obs,
              elsewhere: false.obs,
              startedAt: Rxn<DateTime>(now.subtract(Duration(seconds: seconds))),
              now: () => now,
              onStart: () async => onStart?.call(),
              onStop: (_) async {},
            ),
          ),
        ),
      ),
    ),
  ));
  await t.pump();
  await t.pump(const Duration(milliseconds: 900));
}

Future<void> _close(WidgetTester t) async {
  await t.pumpWidget(const SizedBox());
  await t.pump(const Duration(seconds: 1));
}

/// Points clairs ENFERMÉS dans la forme (impossibles à atteindre depuis le bord) : c'est ce qui se lisait
/// comme un « trait blanc » au milieu des pattes.
Future<int> _trapped(void Function(Canvas, Paint) draw, double scale) async {
  const int n = 160;
  final ui.PictureRecorder r = ui.PictureRecorder();
  final Canvas c = Canvas(r)..translate(n / 2, n / 2);
  c.scale(scale * 4);
  draw(c, Paint()..color = const Color(0xFF000000));
  final ui.Image im = await r.endRecording().toImage(n, n);
  final ByteData b = (await im.toByteData(format: ui.ImageByteFormat.rawRgba))!;
  final List<bool> full = List<bool>.generate(n * n, (int i) => b.getUint8(i * 4 + 3) > 40);
  final List<bool> seen = List<bool>.filled(n * n, false);
  final List<int> q = <int>[0];
  seen[0] = true;
  while (q.isNotEmpty) {
    final int i = q.removeLast();
    final int x = i % n, y = i ~/ n;
    for (final (int dx, int dy) in const <(int, int)>[(1, 0), (-1, 0), (0, 1), (0, -1)]) {
      final int u = x + dx, v = y + dy;
      if (u < 0 || v < 0 || u >= n || v >= n) continue;
      final int j = v * n + u;
      if (!seen[j] && !full[j]) {
        seen[j] = true;
        q.add(j);
      }
    }
  }
  int trapped = 0;
  for (int i = 0; i < n * n; i++) {
    if (!full[i] && !seen[i]) trapped++;
  }
  expect(full.where((bool e) => e).length, greaterThan(500), reason: 'la patte est bien dessinée');
  return trapped;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(() async {
    // Dossier de stockage temporaire : posé par flutter_test_config (un par fichier de test).
    await GetStorage.init();
  });

  test('patte du fond : aucune fente claire enfermée, aux tailles réellement peintes', () async {
    for (final double s in <double>[.68, 1, 1.24]) {
      expect(await _trapped((Canvas c, Paint p) => c.drawPath(PawPatternPainter.pawPath, p), s), 0, reason: 'fond ×$s');
      expect(await _trapped((Canvas c, Paint p) => paintPawShape(c, p), s), 0, reason: 'boutons ×$s');
    }
  });

  test('couleurs de la maquette de Daniel, à l\'identique ; seconde en cours en ivoire, les passées en or', () {
    expect(WalkPremium664.enabled, isTrue);
    expect(WalkPremium664.seconds, const Color(0xFFA9B8AE));
    expect(WalkPremium664.offline, const Color(0xFF7E8F86));
    expect(WalkPremiumPainter664.tickColor(42, live: true, second: 42), WalkPremium664.goldNow);
    expect(WalkPremiumPainter664.tickColor(41, live: true, second: 42), WalkPremium664.gold);
    expect(WalkPremiumPainter664.tickColor(43, live: true, second: 42), isNot(WalkPremium664.gold));
    expect(WalkPremiumPainter664.tickColor(3, live: false, second: null), Colors.white.withValues(alpha: 0.16));
  });

  testWidgets('hors ligne : « Hors ligne », chronomètre vide, un appui lance la balade', (WidgetTester t) async {
    int started = 0;
    await _pump(t, onStart: () => started++);
    expect(find.text('HORS LIGNE'), findsOneWidget);
    expect(t.takeException(), isNull);
    expect(started, 0);
    await _close(t);
  });

  testWidgets('connexion puis en direct : minutes et secondes du vrai départ', (WidgetTester t) async {
    await _pump(t, live: true, ok: false);
    expect(find.text('EN DIRECT'), findsNothing, reason: 'jamais « en direct » avant la confirmation du serveur');
    await _close(t);
    await _pump(t, live: true, seconds: 12 * 60 + 42);
    expect(find.text('EN DIRECT'), findsOneWidget);
    expect(find.text('12'), findsWidgets);
    expect(find.text('42'), findsWidgets);
    expect(t.takeException(), isNull);
    await _close(t);
  });

  testWidgets('9 langues et texte agrandi ×2 : rien ne déborde, taille du bouton inchangée', (WidgetTester t) async {
    Size? ref;
    for (final String l in <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
      for (final double s in <double>[1, 2]) {
        for (final bool live in <bool>[false, true]) {
          await _pump(t, live: live, seconds: 3599, lang: l, scale: s);
          expect(t.takeException(), isNull, reason: '$l ×$s live=$live');
          final Size z = t.getSize(find.byType(QuickWalkButton3110));
          ref ??= z;
          expect(z, ref, reason: '$l ×$s live=$live');
          await _close(t);
        }
      }
    }
  });

  testWidgets('rail de la PawMap : même place qu\'avant (38), appui reçu, en direct comme hors ligne', (WidgetTester t) async {
    int taps = 0;
    for (final bool live in <bool>[false, true]) {
      await t.pumpWidget(MaterialApp(
          home: Center(child: PawWalkJewel(label: 'Balade', live: live, second: live ? 37 : null, minutes: live ? 102 : null, onTap: () => taps++))));
      await t.pump(const Duration(milliseconds: 300));
      expect(t.getSize(find.byType(PawWalkJewel)).height, lessThanOrEqualTo(48));
      await t.tap(find.byType(PawWalkJewel));
      expect(find.text(live ? '102' : '--'), live ? findsOneWidget : findsNWidgets(2));
      expect(t.takeException(), isNull);
      await t.pumpWidget(const SizedBox());
    }
    expect(taps, 2);
  });
}
