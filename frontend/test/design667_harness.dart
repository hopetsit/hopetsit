// 667 (PAM, 17/12/2026) — BANC DES ÉCRANS : n'importe quel écran de l'app,
// vrai thème, vraies polices, faux serveur, marges d'un vrai téléphone.
// Aucune donnée réelle, aucun réseau. `shot` enregistre une image.
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/controllers/theme_controller.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/app_theme662.dart';

import 'lotd_harness.dart';
import 'pawmap667_harness.dart' show benchFonts667;

final GlobalKey dShot667 = GlobalKey();

class Banc667 {
  Banc667({
    this.role = 'owner',
    this.dark = false,
    this.size = const Size(393, 852),
    this.top = 47,
    this.bottom = 34,
    this.locale = const Locale('fr', 'FR'),
    this.textScale = 1,
    this.signedIn = true,
    this.profile = const <String, dynamic>{},
    this.respond,
    this.before,
  });
  final String role;
  final bool dark;
  final Size size;
  final double top;
  final double bottom;
  final Locale locale;
  final double textScale;
  final bool signedIn;
  final Map<String, dynamic> profile;
  final Map<String, dynamic>? Function(http.Request req)? respond;
  final Future<void> Function()? before;

  Future<void> pump(WidgetTester t, Widget Function() home, {int rounds = 8}) async {
    await t.runAsync(benchFonts667);
    await t.runAsync(() => initializeDateFormatting());
    t.view.physicalSize = size * 2;
    t.view.devicePixelRatio = 2;
    t.view.padding = FakeViewPadding(top: top * 2, bottom: bottom * 2);
    t.view.viewPadding = FakeViewPadding(top: top * 2, bottom: bottom * 2);
    addTearDown(t.view.reset);
    await t.runAsync(() => lotdSetUp(role: role));
    for (final c in const [
      'com.llfbandit.record/messages',
      'dev.fluttercommunity.plus/device_info',
      'flutter.baseflow.com/permissions/methods',
    ]) {
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(MethodChannel(c), (m) async => null);
    }
    final box = GetStorage();
    await t.runAsync(() async {
      if (!signedIn) {
        await box.erase();
      } else {
        await box.write('user_profile',
            <String, dynamic>{...Map<String, dynamic>.from(box.read('user_profile') as Map), ...profile});
      }
      if (before != null) await before!();
    });
    lotdResponder = (req) =>
        respond?.call(req) ??
        <String, dynamic>{
          'posts': <dynamic>[], 'bookings': <dynamic>[], 'sitters': <dynamic>[],
          'walkers': <dynamic>[], 'blocks': <dynamic>[], 'notifications': <dynamic>[],
          'conversations': <dynamic>[], 'pets': <dynamic>[], 'count': 0,
        };
    if (!Get.isRegistered<ThemeController>()) Get.put(ThemeController());
    Get.addTranslations(AppTranslations().keys);
    Get.locale = locale;
    Get.fallbackLocale = const Locale('en', 'US');
    AppColors.activeRoleOverride = role;
    GoogleFonts.config.allowRuntimeFetching = false;
    await t.pumpWidget(RepaintBoundary(
      key: dShot667,
      child: ScreenUtilInit(
        designSize: const Size(393, 852),
        minTextAdapt: true,
        builder: (_, __) => GetMaterialApp(
          debugShowCheckedModeBanner: false,
          translations: AppTranslations(),
          localizationsDelegates: const [
            GlobalMaterialLocalizations.delegate,
            GlobalWidgetsLocalizations.delegate,
            GlobalCupertinoLocalizations.delegate,
          ],
          supportedLocales: const [Locale('fr', 'FR'), Locale('de', 'DE'), Locale('en', 'US'), Locale('ja', 'JP'), Locale('ko', 'KR'), Locale('pl', 'PL'), Locale('es', 'ES'), Locale('it', 'IT'), Locale('pt', 'PT')],
          locale: locale,
          fallbackLocale: const Locale('en', 'US'),
          theme: AppTheme662.light(),
          darkTheme: AppTheme662.dark(),
          themeMode: dark ? ThemeMode.dark : ThemeMode.light,
          builder: (ctx, child) => MediaQuery(
            data: MediaQuery.of(ctx).copyWith(
                disableAnimations: true, textScaler: TextScaler.linear(textScale)),
            child: child!,
          ),
          home: Builder(builder: (_) => home()),
        ),
      ),
    ));
    await settle(t, rounds: rounds);
    await images(t);
  }

  static Future<void> settle(WidgetTester t, {int rounds = 8}) async {
    for (var i = 0; i < rounds; i++) {
      await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 12)));
      await t.pump(const Duration(milliseconds: 250));
    }
  }

  /// Charge pour de vrai les images embarquées montrées à l'écran.
  static Future<void> images(WidgetTester t) async {
    final els = find.byType(Image, skipOffstage: false).evaluate().toList();
    await t.runAsync(() async {
      for (final e in els) {
        final p = (e.widget as Image).image;
        if (p is AssetImage || p is ExactAssetImage || p is ResizeImage) {
          try {
            await precacheImage(p, e).timeout(const Duration(seconds: 2));
          } catch (_) {/* image réseau */}
        }
      }
    });
    await t.pump(const Duration(milliseconds: 100));
  }

  static Future<void> shot(WidgetTester t, String path) async {
    final RenderRepaintBoundary b =
        dShot667.currentContext!.findRenderObject()! as RenderRepaintBoundary;
    final bool old = debugDisableShadows;
    debugDisableShadows = false;
    b.markNeedsPaint();
    await t.pump();
    await t.runAsync(() async {
      final ui.Image img = await b.toImage(pixelRatio: 2);
      final data = await img.toByteData(format: ui.ImageByteFormat.png);
      final f = File(path)..parent.createSync(recursive: true);
      await f.writeAsBytes(data!.buffer.asUint8List());
    });
    debugDisableShadows = old;
  }

  static Future<void> close(WidgetTester t) async {
    await t.pumpWidget(const SizedBox.shrink());
    await t.pump(const Duration(seconds: 1));
    AppColors.activeRoleOverride = null;
    await Get.deleteAll(force: true);
    await t.pump(const Duration(minutes: 3));
  }
}
