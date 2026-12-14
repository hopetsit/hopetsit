// 667 (PAM, 14/12/2026) — captures PAGE ENTIÈRE de « Comprendre la PawMap »,
// vraies polices, vraies images, vrai thème (AppTheme662).
//   AIDE667=~/hopetsit-social/preuves/aide_carte_1412/app/apres \
//     flutter test test/aide667_captures_test.dart
// Sans AIDE667 : construit chaque cas et échoue au moindre débordement.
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
import 'package:hopetsit/views/map/pawmap_help_screen.dart';

import 'home640_harness.dart';
import 'lotd_harness.dart';

String get _out => Platform.environment['AIDE667'] ?? '';

/// Toutes les polices déclarées par l'app (Poppins, PawSymbols, pins…).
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

final GlobalKey _shot = GlobalKey();

/// [hScale] : échelle verticale d'un vrai appareil (tablette 768 × 1024 = 1,2).

Widget _app(String role, bool dark, double h, double hScale, Locale locale) {
  Get.addTranslations(AppTranslations().keys);
  Get.locale = locale;
  Get.fallbackLocale = const Locale('en', 'US');
  return ScreenUtilInit(
    designSize: Size(393, h / hScale),
    minTextAdapt: true, // comme main.dart
    builder: (_, __) => GetMaterialApp(
      debugShowCheckedModeBanner: false,
      translations: AppTranslations(),
      locale: locale,
      theme: AppTheme662.light(),
      darkTheme: AppTheme662.dark(),
      themeMode: dark ? ThemeMode.dark : ThemeMode.light,
      builder: (c, child) =>
          MediaQuery(data: MediaQuery.of(c).copyWith(disableAnimations: true), child: child!),
      home: PawMapHelpScreen(role: role),
    ),
  );
}

Future<void> _run(
  WidgetTester t,
  String name,
  String role,
  bool dark, {
  double width = 375,
  double hScale = 1,
  Locale locale = const Locale('fr', 'FR'),
}) async {
  debugDisableShadows = false;
  try {
    await t.runAsync(_fonts);
    // 1re passe : hauteur réelle de la page ; 2e passe : fenêtre à sa taille.
    double h = 30000;
    lotdPhone(t, width: width, height: h);
    await t.pumpWidget(RepaintBoundary(key: _shot, child: _app(role, dark, h, hScale, locale)));
    await t.pump(const Duration(milliseconds: 200));
    expect(t.takeException(), isNull);
    final body = find.byKey(const ValueKey<String>('pawmap_help_body'));
    h = t.getSize(body).height + 56 + 8 + 28 + 90;
    t.view.physicalSize = Size(width, h);
    await t.pumpWidget(const SizedBox());
    await t.pumpWidget(RepaintBoundary(key: _shot, child: _app(role, dark, h, hScale, locale)));
    for (int i = 0; i < 8; i++) {
      await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 150)));
      await t.pump(const Duration(milliseconds: 300));
    }
    expect(t.takeException(), isNull);
    if (_out.isNotEmpty) {
      final b = _shot.currentContext!.findRenderObject()! as RenderRepaintBoundary;
      await t.runAsync(() async {
        final ui.Image img = await b.toImage(pixelRatio: width > 500 ? 1 : 2);
        final data = await img.toByteData(format: ui.ImageByteFormat.png);
        Directory(_out).createSync(recursive: true);
        File('$_out/$name.png').writeAsBytesSync(data!.buffer.asUint8List());
      });
    }
    // Plus de texture animée en attente.
    await t.pumpWidget(const SizedBox());
    await t.pump(const Duration(seconds: 1));
  } finally {
    debugDisableShadows = true;
  }
}

void main() {
  tearDown(() async {
    AppColors.activeRoleOverride = null;
    await Get.deleteAll(force: true);
    Get.reset();
  });
  void cas(
    String name,
    String role,
    bool dark, {
    double width = 375,
    double hScale = 1,
    Locale locale = const Locale('fr', 'FR'),
  }) {
    group(name, () {
      setUp(() async => lotdSetUp(role: role));
      testWidgets(
        name,
        (t) => _run(t, name, role, dark, width: width, hScale: hScale, locale: locale),
      );
    });
  }

  cas('owner_clair_375', 'owner', false);
  cas('sitter_clair_375', 'sitter', false);
  cas('walker_sombre_375', 'walker', true);
  cas('owner_clair_768', 'owner', false, width: 768, hScale: 1024 / 852);
  cas('sitter_clair_320_de', 'sitter', false, width: 320, locale: const Locale('de', 'DE'));
}
