// 667 (PAM, 15/12/2026 — suite demandée par BOB) — IMAGES de preuve de la
// page PawPoints (classement + Récompenses) et du bloc « Ma présentation
// vidéo », en clair et en sombre, 393 pt. Vrais widgets, faux serveur.
//
//   SUITE667=<dossier> SUITE667_TAG=avant|apres flutter test test/suite667_captures_test.dart
//
// Sans SUITE667 : vérifie seulement que tout se construit sans erreur ni
// débordement (aussi à 320 pt).
import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';

import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/utils/app_theme662.dart';
import 'package:hopetsit/services/video655_service.dart';
import 'package:hopetsit/utils/video655.dart';
import 'package:hopetsit/views/boost/pawspot_leaderboard_screen.dart';
import 'package:hopetsit/widgets/my_video655_block.dart';

import 'home640_harness.dart';
import 'lotd_harness.dart';

String get _dir => Platform.environment['SUITE667'] ?? '';
String get _tag => Platform.environment['SUITE667_TAG'] ?? 'apres';

final Map<String, dynamic> _cat =
    jsonDecode(File('test/fixtures/catalog607.json').readAsStringSync()) as Map<String, dynamic>;

Future<void> _fonts() async {
  GoogleFonts.config.allowRuntimeFetching = false;
  await home640LoadIconFont();
  const Map<String, String> weights = <String, String>{
    'Regular': 'regular', 'Medium': '500', 'SemiBold': '600', 'Bold': '700', 'ExtraBold': '800', 'Black': '900',
  };
  for (final String fam in <String>['Inter', 'Poppins']) {
    for (final String face in weights.keys) {
      final File f = File('assets/fonts/$fam-$face.ttf');
      if (!f.existsSync()) continue;
      final Uint8List bytes = f.readAsBytesSync();
      for (final String n in <String>['${fam}_${weights[face]}', fam]) {
        await (FontLoader(n)..addFont(Future<ByteData>.value(ByteData.view(bytes.buffer)))).load();
      }
    }
  }
}

Map<String, dynamic> _me(int spendable) => <String, dynamic>{
      'lifetime': 2400, 'spendable': spendable, 'contributions': 3, 'spotsLiked': 5, 'bonusPct': 0,
      'level': (_cat['levels'] as List).first, 'nextLevel': (_cat['levels'] as List)[1],
      'levels': _cat['levels'], 'earnRules': const <dynamic>[], 'claimedRewardKeys': const <String>['perk_gold_frame'],
      'history': const <dynamic>[
        <String, dynamic>{'key': 'walkCompleted', 'points': 15, 'credited': 15, 'at': '2026-10-02T08:00:00Z'},
      ],
      'catalogVersion': 607,
    };

Map<String, dynamic> _row(String id, String name, int pts, {bool gold = false}) =>
    <String, dynamic>{'id': id, 'name': name, 'avatar': '', 'points': pts, 'goldFrame': gold, 'city': 'Paris'};

void _serve() {
  lotdResponder = (req) {
    final String p = req.url.path;
    if (p.endsWith('/pawpoints/catalog')) return _cat;
    if (p.endsWith('/pawpoints/me')) return _me(1600);
    if (p.endsWith('/pawpoints/checkin')) return <String, dynamic>{'ok': true, 'awarded': const <dynamic>[]};
    if (p.endsWith('/pawpoints/history')) return <String, dynamic>{'history': const <dynamic>[]};
    if (p.endsWith('/pawspots/me/points')) return <String, dynamic>{'points': 2400, 'spendable': 1600, 'badge': 'explorer'};
    if (p.endsWith('/pawspots/leaderboard')) {
      return <String, dynamic>{
        'leaderboard': <dynamic>[
          _row('1', 'Inès Petit', 4820, gold: true),
          _row('2', 'Paul Mercier', 3910),
          _row('3', 'Léa Martin', 3150),
          _row('4', 'Hugo Roux', 2400),
          _row('5', 'Chloé Bernard', 1980),
          _row('6', 'Thomas Leroy', 1210),
        ],
        'me': <String, dynamic>{'position': 4, 'points': 2400, 'name': 'Camille Durand'},
      };
    }
    return const <String, dynamic>{};
  };
}

class _FakeVideo extends Video655Service {
  _FakeVideo(this.video);
  final PresentationVideo655? video;
  @override
  Future<({bool ok, PresentationVideo655? video})> mine() async => (ok: true, video: video);
  @override
  Future<bool> isOff() async => false;
}

Future<void> _shot(WidgetTester t, GlobalKey k, String name) async {
  expect(t.takeException(), isNull, reason: name);
  if (_dir.isEmpty) return;
  final RenderRepaintBoundary b = k.currentContext!.findRenderObject()! as RenderRepaintBoundary;
  debugDisableShadows = false;
  void all(RenderObject o) {
    o.markNeedsPaint();
    o.visitChildren(all);
  }

  all(b);
  await t.pump();
  try {
    await t.runAsync(() async {
      final ui.Image img = await b.toImage(pixelRatio: 3);
      final ByteData? bytes = await img.toByteData(format: ui.ImageByteFormat.png);
      final File f = File('$_dir/${name}_$_tag.png');
      f.parent.createSync(recursive: true);
      f.writeAsBytesSync(bytes!.buffer.asUint8List());
    });
  } finally {
    debugDisableShadows = true;
    all(b);
    await t.pump();
  }
}

/// App de capture : ScreenUtil à l'échelle 1 (conception = fenêtre), vrais thèmes.
Widget _app(Widget home, {required double height, required Brightness b}) {
  Get.addTranslations(AppTranslations().keys);
  Get.locale = const Locale('fr', 'FR');
  Get.fallbackLocale = const Locale('en', 'US');
  return ScreenUtilInit(
    designSize: Size(393, height),
    builder: (_, __) => GetMaterialApp(
      debugShowCheckedModeBanner: false,
      translations: AppTranslations(),
      locale: const Locale('fr', 'FR'),
      fallbackLocale: const Locale('en', 'US'),
      theme: AppTheme662.light(),
      darkTheme: AppTheme662.dark(),
      themeMode: b == Brightness.dark ? ThemeMode.dark : ThemeMode.light,
      home: home,
    ),
  );
}

Future<void> _settle(WidgetTester t, [int n = 12]) async {
  for (int i = 0; i < n; i++) {
    await t.pump(const Duration(milliseconds: 120));
  }
}

void main() {
  setUpAll(() async {
    await _fonts();
  });
  setUp(() async {
    await lotdSetUp(role: 'sitter');
    Video655Flags.on = true;
  });
  tearDown(() async {
    lotdResponder = null;
    await Get.deleteAll(force: true);
    Get.reset();
  });

  for (final double w in <double>[393, 320]) {
    for (final Brightness b in Brightness.values) {
      final String sfx = '${w.toInt()}_${b == Brightness.dark ? 'sombre' : 'clair'}';
      for (final int tab in <int>[0, 3]) {
        testWidgets('PawPoints onglet $tab $sfx', (WidgetTester t) async {
          final double h = tab == 3 ? 4200 : 1100;
          lotdPhone(t, width: w, height: h);
          _serve();
          final GlobalKey k = GlobalKey();
          await t.pumpWidget(RepaintBoundary(
            key: k,
            child: _app(PawspotLeaderboardScreen(initialTab: tab), height: h, b: b),
          ));
          await _settle(t);
          await _shot(t, k, 'pawpoints_${tab == 0 ? 'classement' : 'recompenses'}_$sfx');
          await t.pumpWidget(const SizedBox.shrink());
          await _settle(t, 2);
        });
      }
      for (final bool online in <bool>[false, true]) {
        testWidgets('Vidéo ${online ? 'en ligne' : 'vide'} $sfx', (WidgetTester t) async {
          lotdPhone(t, width: w, height: 900);
          final GlobalKey k = GlobalKey();
          await t.pumpWidget(RepaintBoundary(
            key: k,
            child: _app(
              height: 900,
              Scaffold(
                body: SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(16, 60, 16, 16),
                  child: MyVideo655Block(
                    role: 'sitter',
                    service: _FakeVideo(online
                        ? const PresentationVideo655(url: 'https://x.test/v.mp4', durationSec: 24, status: 'visible')
                        : null),
                  ),
                ),
              ),
              b: b,
            ),
          ));
          await _settle(t, 8);
          await _shot(t, k, 'video_${online ? 'en_ligne' : 'vide'}_$sfx');
        });
      }
    }
  }
}
