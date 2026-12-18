// 667 (PAM, 15/12/2026) — captures des peluches pour Daniel (vraies polices,
// vraies images, vrai thème AppTheme662), sans simulateur :
//   PELUCHES667=~/hopetsit-social/preuves/peluches_667 \
//     flutter test test/pam667_plush_captures_test.dart
// Sans PELUCHES667 : construit chaque cas et échoue au moindre débordement.
// Le fond « carte » est DESSINÉ ici (rues, parc) : la vraie Google Map ne se
// rend pas dans un test. Les peluches, la carte au toucher, le rappel, la
// collection et la fête sont les VRAIS widgets de l'app.
import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/app_theme662.dart';
import 'package:hopetsit/views/map/widgets/pawmap_catch613.dart';
import 'package:hopetsit/views/map/widgets/pawmap_plush607.dart';
import 'package:hopetsit/views/map/widgets/pawmap_plush667.dart';
import 'package:hopetsit/views/map/widgets/pawmap_sheets.dart' show PawMapSheetShell;

import 'home640_harness.dart';
import 'lotd_harness.dart';

String get _out => Platform.environment['PELUCHES667'] ?? '';

Future<void> _fonts() async {
  await home640LoadIconFont();
  final List<dynamic> manifest =
      jsonDecode(await rootBundle.loadString('FontManifest.json')) as List<dynamic>;
  for (final dynamic f in manifest) {
    final loader = FontLoader(f['family'] as String);
    for (final dynamic a in f['fonts'] as List<dynamic>) {
      loader.addFont(rootBundle.load(a['asset'] as String));
    }
    await loader.load();
  }
}

/// Fond « carte » dessiné (rues, parc, eau) — clair ou sombre.
class _FakeMap extends CustomPainter {
  _FakeMap(this.dark);
  final bool dark;
  @override
  void paint(Canvas c, Size s) {
    c.drawRect(Offset.zero & s, Paint()..color = dark ? const Color(0xFF211B28) : const Color(0xFFF2EDE4));
    final park = Paint()..color = dark ? const Color(0xFF1E3828) : const Color(0xFFD0E8C4);
    c.drawRect(Rect.fromLTWH(s.width * 0.05, s.height * 0.5, s.width * 0.4, s.height * 0.3), park);
    c.drawRect(Rect.fromLTWH(s.width * 0.6, s.height * 0.1, s.width * 0.35, s.height * 0.25), park);
    final road = Paint()
      ..color = dark ? const Color(0xFF42394E) : const Color(0xFFFFFFFF)
      ..strokeWidth = 9;
    for (final x in [0.14, 0.38, 0.55, 0.81]) {
      c.drawLine(Offset(s.width * x, 0), Offset(s.width * (x + 0.04), s.height), road);
    }
    for (final y in [0.18, 0.44, 0.7, 0.9]) {
      c.drawLine(Offset(0, s.height * y), Offset(s.width, s.height * (y + 0.02)), road);
    }
  }

  @override
  bool shouldRepaint(covariant _FakeMap old) => old.dark != dark;
}

final GlobalKey _shot = GlobalKey();

Widget _app(Widget home, {required bool dark, Locale locale = const Locale('fr', 'FR'), double h = 812}) {
  Get.addTranslations(AppTranslations().keys);
  Get.locale = locale;
  Get.fallbackLocale = const Locale('en', 'US');
  return ScreenUtilInit(
    designSize: Size(393, h),
    minTextAdapt: true,
    builder: (_, __) => GetMaterialApp(
      debugShowCheckedModeBanner: false,
      translations: AppTranslations(),
      locale: locale,
      theme: AppTheme662.light(),
      darkTheme: AppTheme662.dark(),
      themeMode: dark ? ThemeMode.dark : ThemeMode.light,
      home: home,
    ),
  );
}

Future<void> _capture(WidgetTester t, String name, Widget Function(bool dark) scene,
    {required bool dark, double width = 375, double height = 812, Locale locale = const Locale('fr', 'FR'),
    Duration settle = const Duration(milliseconds: 600)}) async {
  debugDisableShadows = false;
  try {
    await t.runAsync(_fonts);
    lotdPhone(t, width: width, height: height);
    await t.pumpWidget(RepaintBoundary(
      key: _shot,
      child: _app(Builder(builder: (_) => scene(dark)), dark: dark, locale: locale, h: height),
    ));
    for (int i = 0; i < 6; i++) {
      await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 120)));
      await t.pump(Duration(milliseconds: settle.inMilliseconds ~/ 6));
    }
    expect(t.takeException(), isNull, reason: name);
    if (_out.isNotEmpty) {
      final b = _shot.currentContext!.findRenderObject()! as RenderRepaintBoundary;
      await t.runAsync(() async {
        final ui.Image img = await b.toImage(pixelRatio: 2);
        final data = await img.toByteData(format: ui.ImageByteFormat.png);
        Directory(_out).createSync(recursive: true);
        File('$_out/$name.png').writeAsBytesSync(data!.buffer.asUint8List());
      });
    }
    await t.pumpWidget(const SizedBox());
    await t.pump(const Duration(seconds: 4));
  } finally {
    debugDisableShadows = true;
  }
}

Widget _onMap(bool dark, Widget child, {Alignment align = Alignment.center}) => Scaffold(
      body: Stack(children: [
        Positioned.fill(child: CustomPaint(painter: _FakeMap(dark))),
        Positioned.fill(child: SafeArea(child: Align(alignment: align, child: child))),
      ]),
    );

Map<String, dynamic> _collection() => {
      'total': 7,
      'golden': 1,
      'streak': 3,
      'badges': <String>[],
      'counts': {'teddy': 3, 'bunny': 0, 'kitty': 1, 'puppy': 0, 'fox': 3},
      'items': [
        {'type': 'fox', 'golden': true, 'day': '2026-12-12', 'month': '2026-12', 'theme': 'winter'},
        {'type': 'teddy', 'golden': false, 'day': '2026-12-10', 'month': '2026-12', 'theme': 'winter'},
        {'type': 'kitty', 'golden': false, 'day': '2026-12-08', 'month': '2026-12', 'theme': 'winter'},
      ],
      'monthly': {
        'key': '2026-12',
        'theme': 'winter',
        'label': 'Hiver',
        'labels': {'fr': 'Hiver', 'de': 'Winter'},
        'color': '#2B6AFD',
        'caughtTypes': ['teddy', 'fox', 'kitty'],
        'bonusPoints': 500,
        'startsAt': '2026-11-30T23:00:00.000Z',
        'endsAt': '2026-12-31T23:00:00.000Z',
      },
    };

void main() {
  setUpAll(() => PawCatchCelebration.silentForTests = true);
  tearDown(() async {
    AppColors.activeRoleOverride = null;
    await Get.deleteAll(force: true);
    Get.reset();
  });

  void cas(String name, String role, bool dark, Widget Function(bool dark) scene,
      {double width = 375, double height = 812, Locale locale = const Locale('fr', 'FR'),
      Duration settle = const Duration(milliseconds: 600)}) {
    group(name, () {
      setUp(() async => lotdSetUp(role: role));
      testWidgets(name, (t) => _capture(t, name, scene,
          dark: dark, width: width, height: height, locale: locale, settle: settle));
    });
  }

  // ── 3. toucher une peluche ─────────────────────────────────────────────
  Widget sheet(bool dark, {bool golden = false, String type = 'puppy', double m = 240, Color accent = const Color(0xFFF5551A)}) =>
      _onMap(
        dark,
        PawMapSheetShell(
          maxHeightFactor: 0.7,
          child: PawPlushSheet667(
            plush: PawPlush(id: 'p', type: type, lat: 0, lng: 0, golden: golden),
            meters: m,
            accent: accent,
            onGo: () {},
          ),
        ),
        align: Alignment.bottomCenter,
      );
  cas('03_toucher_peluche_clair', 'owner', false, (d) => sheet(d));
  cas('03_toucher_peluche_sombre', 'owner', true, (d) => sheet(d));
  cas('03_toucher_peluche_doree_clair_promeneur', 'walker', false,
      (d) => sheet(d, golden: true, type: 'fox', m: 1234, accent: const Color(0xFF0A9A45)));
  cas('03_toucher_peluche_320_de', 'sitter', false,
      (d) => sheet(d, type: 'bunny', accent: const Color(0xFF2B6AFD)),
      width: 320, height: 640, locale: const Locale('de', 'DE'));

  // ── 4. rappel hors balade ──────────────────────────────────────────────
  Widget hint(bool dark, {int n = 3, double maxW = 230, Color accent = const Color(0xFFF5551A)}) => _onMap(
        dark,
        Padding(
          padding: const EdgeInsets.only(right: 76),
          child: PawPlushHint(count: n, accent: accent, dark: dark, maxWidth: maxW, onTap: () {}, onClose: () {}),
        ),
        align: Alignment.centerRight,
      );
  cas('04_rappel_hors_balade_clair', 'owner', false, (d) => hint(d), height: 420);
  cas('04_rappel_hors_balade_sombre', 'owner', true, (d) => hint(d), height: 420);
  cas('04_rappel_hors_balade_1_peluche_gardien', 'sitter', false,
      (d) => hint(d, n: 1, accent: const Color(0xFF2B6AFD)), height: 420);
  cas('04_rappel_hors_balade_320_pl', 'walker', false,
      (d) => hint(d, maxW: 182, accent: const Color(0xFF0A9A45)),
      width: 320, height: 420, locale: const Locale('pl', 'PL'));

  // ── 5. collection (page PawPoints) ─────────────────────────────────────
  Widget coll(bool dark) => Scaffold(
        body: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(14),
            child: PawPlushCollectionSection(
              load: () async => _collection(),
              now: () => DateTime.utc(2026, 12, 15, 12),
            ),
          ),
        ),
      );
  cas('05_collection_clair', 'owner', false, coll, height: 1180);
  cas('05_collection_sombre', 'owner', true, coll, height: 1180);
  cas('05_collection_320_de', 'sitter', false, coll, width: 320, height: 1300, locale: const Locale('de', 'DE'));

  // ── 6. la fête de la capture ───────────────────────────────────────────
  Widget fete(bool dark, PawPlushWin win) => _onMap(dark, SizedBox.expand(child: PawCatchFx613(win: win)));
  cas('06_fete_clair', 'walker', false,
      (d) => fete(d, const PawPlushWin(points: 20, type: 'puppy')), height: 600,
      settle: const Duration(milliseconds: 520));
  cas('06_fete_sombre', 'walker', true,
      (d) => fete(d, const PawPlushWin(points: 20, type: 'kitty')), height: 600,
      settle: const Duration(milliseconds: 520));
  cas('06_fete_doree_clair', 'owner', false,
      (d) => fete(d, const PawPlushWin(points: 200, type: 'fox', golden: true)), height: 600,
      settle: const Duration(milliseconds: 520));
}
