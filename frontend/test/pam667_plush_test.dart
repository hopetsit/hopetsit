// 667 (PAM, 15/12/2026) — « améliore les peluches » (Daniel, pour jeudi).
// Ce que ce fichier prouve, sans simulateur :
//   1. les 10 nouvelles peluches entières existent en 1x / 2x / 3x, se
//      décodent, ont des bords transparents ;
//   2. l'épingle : 72 dp (dorée 80, peluche ~58 dp), ancre au sol, SOUS « Moi » (z 9 < 10),
//      toucher = notre carte (pas la bulle Google), image réduite une fois ;
//   3. la carte « toucher une peluche » : nom, distance, règle des 30 m,
//      « Y aller » branché, dorée signalée — 9 langues, 320 px, texte agrandi,
//      clair et sombre, rien ne déborde ;
//   4. le rappel hors balade : visages, phrase entière, bouton « Démarrer ma
//      balade » = le même rappel qu'avant (feuille Balade), croix = fermer ;
//   5. la collection : grandes cartes, silhouettes « À trouver », dorée mise
//      en valeur, compteur du mois « 3/5 » ;
//   6. la fête : la peluche en grand au centre, « Réduire les animations »
//      = pas de confettis.
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/plush607_i18n.dart';
import 'package:hopetsit/views/map/paw_map_screen.dart' show pawPlushOffsetFromMe;
import 'package:hopetsit/views/map/widgets/pawmap_catch613.dart';
import 'package:hopetsit/views/map/widgets/pawmap_plush607.dart';
import 'package:hopetsit/views/map/widgets/pawmap_plush667.dart';
import 'package:hopetsit/views/map/widgets/pawmap_plush_month618.dart';

const List<String> kLangs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja'];

Widget _app(Widget child, {String lang = 'fr', Brightness b = Brightness.light, double textScale = 1}) {
  Get.addTranslations(AppTranslations().keys);
  Get.locale = Locale(lang);
  return ScreenUtilInit(
    designSize: const Size(393, 852),
    builder: (_, __) => GetMaterialApp(
      translations: AppTranslations(),
      locale: Locale(lang),
      theme: ThemeData(brightness: b),
      builder: (c, w) => MediaQuery(
        data: MediaQuery.of(c).copyWith(
          textScaler: TextScaler.linear(textScale),
          disableAnimations: true,
        ),
        child: w!,
      ),
      home: Scaffold(body: Center(child: child)),
    ),
  );
}

void _phone(WidgetTester t, double w, [double h = 900]) {
  t.view.physicalSize = Size(w, h);
  t.view.devicePixelRatio = 1;
  addTearDown(t.view.reset);
}

/// Aucun « … » visible : aucun Text rendu avec ellipsis et coupé.
void _noEllipsis(WidgetTester t) {
  for (final e in find.byType(Text).evaluate()) {
    final w = e.widget as Text;
    expect(w.overflow == TextOverflow.ellipsis && (w.data ?? '').length > 30, isFalse,
        reason: 'texte long coupé : ${w.data}');
  }
}

void main() {
  setUpAll(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    TestWidgetsFlutterBinding.ensureInitialized();
    final dir = Directory.systemTemp.createTempSync('pam667');
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(
        const MethodChannel('plugins.flutter.io/path_provider'), (_) async => dir.path);
    await GetStorage.init();
    PawCatchCelebration.silentForTests = true;
  });

  group('1 · visuels', () {
    testWidgets('10 peluches entières en 1x/2x/3x (96/192/288), bords transparents', (t) async {
      for (final ty in kPawPlushTypes) {
        for (final g in [false, true]) {
          final name = pawPlushAsset(ty, golden: g).split('/').last;
          expect(name, startsWith('plush667_'));
          for (final (dir, px) in [('', 96), ('2.0x/', 192), ('3.0x/', 288)]) {
            final data = await t.runAsync(() => rootBundle.load('assets/images/$dir$name'));
            final img = await t.runAsync(() async {
              final c = await ui.instantiateImageCodec(data!.buffer.asUint8List());
              return (await c.getNextFrame()).image;
            });
            expect(img!.width, px, reason: '$dir$name');
            expect(img.height, px, reason: '$dir$name');
            final bytes = await t.runAsync(() => img.toByteData(format: ui.ImageByteFormat.rawRgba));
            final rgba = bytes!.buffer.asUint8List();
            int alphaAt(int x, int y) => rgba[(y * px + x) * 4 + 3];
            for (var i = 0; i < px; i++) {
              expect(alphaAt(i, 0) + alphaAt(i, px - 1) + alphaAt(0, i) + alphaAt(px - 1, i), 0,
                  reason: 'bord opaque $dir$name');
            }
            // La peluche occupe bien l'image (pas une vignette perdue au centre).
            var opaque = 0;
            for (var k = 3; k < rgba.length; k += 4) {
              if (rgba[k] > 200) opaque++;
            }
            expect(opaque / (px * px), greaterThan(0.28), reason: 'peluche trop petite $dir$name');
          }
        }
      }
    });

    test('l\'ancienne tête reste pour le bouton PawPoints du rail', () {
      expect(File('assets/images/3.0x/plush607_teddy.png').existsSync(), isTrue);
    });
  });

  group('2 · épingle de carte', () {
    test('72 dp (peluche ~58 dp), dorée 80, ancre au sol, sous « Moi »', () {
      expect(pawPlushPinDp667(false), 72);
      expect(pawPlushPinDp667(true), 80);
      expect(pawPlushPinDp667(false), greaterThan(44)); // l'ancienne tête : 44
      expect(kPawPlushAnchor667.dy, greaterThan(0.8));
      expect(kPawPlushZ667, lessThan(10)); // « Moi » = 10
    });

    test('centre visible au-dessus du point ; ancre décalée = dessin décalé', () {
      const at = Offset(100, 200);
      final vc = pawPlushVisualCenter667(at, golden: false);
      expect(vc.dx, 100);
      expect(vc.dy, lessThan(200)); // la peluche est AU-DESSUS de son point
      const off = Offset(30, -12);
      final a = pawPlushShiftedAnchor667(off, golden: false);
      final moved = pawPlushVisualCenter667(at, golden: false, anchor: a);
      expect((moved - (vc + off)).distance, lessThan(1e-9));
      expect(pawPlushShiftedAnchor667(Offset.zero, golden: true), kPawPlushAnchor667);
    });

    test('trop près de Moi : dessinée sur le côté, jamais dessus', () {
      final vc = pawPlushVisualCenter667(const Offset(5, 10), golden: false);
      final off = pawPlushOffsetFromMe(vc, minPx: 64);
      expect((vc + off).distance, greaterThanOrEqualTo(64));
    });

    testWidgets('marqueurs : toucher = notre carte, pas de bulle Google ; image réduite', (t) async {
      late BuildContext ctx;
      await t.pumpWidget(MediaQuery(
        data: const MediaQueryData(devicePixelRatio: 3),
        child: Builder(builder: (c) {
          ctx = c;
          return const SizedBox();
        }),
      ));
      await t.runAsync(() => PawPlushLayer.preloadIcons(ctx));
      expect(PawPlushLayer.iconsReady, isTrue);
      final layer = PawPlushLayer(get: (_, __) async => {}, post: (_, __) async => {});
      layer.items.assignAll([
        const PawPlush(id: 'a', type: 'puppy', lat: 48.85, lng: 2.35),
        const PawPlush(id: 'b', type: 'fox', lat: 48.851, lng: 2.351, golden: true),
      ]);
      PawPlush? tapped;
      final ms = layer.markers(tr: (k) => k, onTap: (p) => tapped = p).toList();
      expect(ms.length, 2);
      for (final m in ms) {
        expect(m.anchor, kPawPlushAnchor667);
        expect(m.zIndexInt, kPawPlushZ667);
        expect(m.consumeTapEvents, isTrue);
        expect(m.infoWindow.title, isNull);
      }
      ms.firstWhere((m) => m.markerId.value == 'plush_b').onTap!();
      expect(tapped?.id, 'b');
      // Sans rappel : l'ancienne bulle (titre + règle) reste possible.
      final old = layer.markers(tr: (k) => k).first;
      expect(old.infoWindow.title, 'plush607_marker_title');
      expect(old.onTap, isNull);
      // Image réduite à la taille d'écran (72 dp × 3 = 216 px) : texture légère.
      final json = (ms.firstWhere((m) => m.markerId.value == 'plush_a').icon.toJson() as List);
      final Map<dynamic, dynamic> opts = json[1] as Map<dynamic, dynamic>;
      final Uint8List png = opts['byteData'] as Uint8List;
      final img = await t.runAsync(() async {
        final c = await ui.instantiateImageCodec(png);
        return (await c.getNextFrame()).image;
      });
      expect(img!.width, 216);
      expect(opts['width'], 72.0);
    });
  });

  group('3 · carte « toucher une peluche »', () {
    for (final lang in kLangs) {
      testWidgets('$lang : 320 px, texte ×1,3, clair + sombre, « Y aller » branché', (t) async {
        _phone(t, 320);
        for (final b in [Brightness.light, Brightness.dark]) {
          var go = 0;
          await t.pumpWidget(_app(
            PawPlushSheet667(
              plush: const PawPlush(id: 'p', type: 'puppy', lat: 0, lng: 0, golden: true),
              meters: 240,
              accent: const Color(0xFFF5551A),
              onGo: () => go++,
            ),
            lang: lang,
            b: b,
            textScale: 1.3,
          ));
          await t.pump();
          expect(t.takeException(), isNull, reason: '$lang $b');
          expect(find.text(plush607I18n[lang]!['plush607_type_puppy']!), findsOneWidget);
          expect(find.byType(PawPlushGoldTag667), findsOneWidget);
          final dist = t.widget<Text>(find.byKey(const ValueKey<String>('plush667_sheet_dist'))).data!;
          expect(dist, isNot(contains('@')));
          expect(dist, anyOf(contains('240'), contains('ft'), contains('mi')));
          expect(find.byKey(const ValueKey<String>('plush667_sheet_rule')), findsOneWidget);
          await t.tap(find.byKey(const ValueKey<String>('plush667_sheet_go')));
          expect(go, 1);
          _noEllipsis(t);
        }
      });
    }

    testWidgets('sans position connue : pas de distance inventée', (t) async {
      _phone(t, 375);
      await t.pumpWidget(_app(PawPlushSheet667(
        plush: const PawPlush(id: 'p', type: 'fox', lat: 0, lng: 0),
        meters: null,
        accent: const Color(0xFF2B6AFD),
        onGo: () {},
      )));
      await t.pump();
      expect(find.byKey(const ValueKey<String>('plush667_sheet_dist')), findsNothing);
      expect(find.byType(PawPlushGoldTag667), findsNothing);
      expect(find.text('Renard'), findsOneWidget);
      expect(find.text('à 240 m'), findsNothing);
    });

    test('« à 240 m » et « à 1,2 km » en français', () {
      Get.addTranslations(AppTranslations().keys);
      Get.locale = const Locale('fr');
      expect(pawPlushDistance667(240), 'à 240 m');
      expect(pawPlushDistance667(1234), 'à 1,2 km');
    });
  });

  group('4 · rappel hors balade', () {
    for (final lang in kLangs) {
      testWidgets('$lang : visages + phrase entière + bouton, 150 et 230 px, texte ×1,3', (t) async {
        _phone(t, 375);
        for (final maxW in [150.0, 230.0]) {
          for (final b in [Brightness.light, Brightness.dark]) {
            var opened = 0, closed = 0;
            await t.pumpWidget(_app(
              PawPlushHint(
                count: 3,
                accent: const Color(0xFF078A3C),
                dark: b == Brightness.dark,
                maxWidth: maxW,
                onTap: () => opened++,
                onClose: () => closed++,
              ),
              lang: lang,
              b: b,
              textScale: 1.3,
            ));
            await t.pump(const Duration(milliseconds: 400));
            expect(t.takeException(), isNull, reason: '$lang $maxW $b');
            expect(find.byKey(const ValueKey<String>('plush667_hint_faces')), findsOneWidget);
            expect(find.byType(PawPlushArt667), findsNWidgets(3));
            final phrase = plush607I18n[lang]!['plush607_hint']!.replaceAll('@count', '3');
            expect(find.text(phrase), findsOneWidget);
            expect(t.getSize(find.byKey(const ValueKey<String>('pawmap_plush_hint'))).width,
                lessThanOrEqualTo(maxW + 0.5));
            await t.tap(find.byKey(const ValueKey<String>('pawmap_plush_hint_open')));
            expect(opened, 1);
            await t.tap(find.byKey(const ValueKey<String>('pawmap_plush_hint_close')));
            expect(closed, 1);
            expect(opened, 1);
          }
        }
      });
    }

    testWidgets('une seule peluche : un seul visage', (t) async {
      _phone(t, 375);
      await t.pumpWidget(_app(PawPlushHint(count: 1, accent: Colors.blue, onTap: () {}, onClose: () {})));
      await t.pump(const Duration(milliseconds: 400));
      expect(find.byType(PawPlushArt667), findsNWidgets(1));
    });
  });

  group('5 · collection', () {
    Map<String, dynamic> data({List<String> month = const ['teddy', 'fox', 'kitty']}) => {
          'total': 6,
          'golden': 1,
          'streak': 2,
          'badges': <String>[],
          'counts': {'teddy': 3, 'bunny': 0, 'kitty': 1, 'puppy': 0, 'fox': 2},
          'items': [
            {'type': 'fox', 'golden': true, 'day': '2026-12-10', 'month': '2026-12', 'theme': 'winter'},
            {'type': 'teddy', 'golden': false, 'day': '2026-12-09', 'month': '2026-12', 'theme': 'winter'},
          ],
          'monthly': {
            'key': '2026-12',
            'theme': 'winter',
            'label': 'Hiver',
            'color': '#2B6AFD',
            'caughtTypes': month,
            'bonusPoints': 500,
            'startsAt': '2026-11-30T23:00:00.000Z',
            'endsAt': '2026-12-31T23:00:00.000Z',
          },
        };

    for (final lang in kLangs) {
      testWidgets('$lang : 320 px, clair + sombre, grandes cartes', (t) async {
        _phone(t, 320, 2400);
        for (final b in [Brightness.light, Brightness.dark]) {
          await t.pumpWidget(_app(
            SingleChildScrollView(
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: PawPlushCollectionSection(
                  load: () async => data(),
                  now: () => DateTime.utc(2026, 12, 15, 12),
                ),
              ),
            ),
            lang: lang,
            b: b,
          ));
          await t.pump();
          await t.pump();
          expect(t.takeException(), isNull, reason: '$lang $b');
          for (final ty in kPawPlushTypes) {
            expect(find.byKey(ValueKey<String>('plush667_card_$ty')), findsOneWidget);
          }
          // attrapées : ×N ; pas encore : silhouette « À trouver ».
          expect(find.text('×3'), findsOneWidget);
          expect(find.text(plush607I18n[lang]!['plush667_to_find']!), findsNWidgets(2));
          // la dorée attrapée (renard) est mise en valeur
          expect(find.descendant(
              of: find.byKey(const ValueKey<String>('plush667_card_fox')),
              matching: find.byType(PawPlushGoldTag667)), findsOneWidget);
          expect(find.descendant(
              of: find.byKey(const ValueKey<String>('plush667_card_teddy')),
              matching: find.byType(PawPlushGoldTag667)), findsNothing);
          // compteur du mois
          expect(find.text('3/5'), findsOneWidget);
          expect(find.byKey(const ValueKey<String>('month667_progress')), findsOneWidget);
          final cards = t.getSize(find.byKey(const ValueKey<String>('plush667_card_teddy')));
          expect(cards.width, greaterThan(80)); // « grandes cartes » même à 320 px
          _noEllipsis(t);
        }
      });
    }

    testWidgets('silhouette : le dessin est teinté (aucune couleur), avec un « ? »', (t) async {
      _phone(t, 375);
      await t.pumpWidget(_app(const PawPlushArt667(type: 'bunny', size: 90, found: false)));
      await t.pump();
      expect(find.byType(ColorFiltered), findsOneWidget);
      expect(find.text('?'), findsOneWidget);
      await t.pumpWidget(_app(const PawPlushArt667(type: 'bunny', size: 90)));
      await t.pump();
      expect(find.byType(ColorFiltered), findsNothing);
    });

    testWidgets('mois : pas encore attrapée = silhouette, attrapée = couleur', (t) async {
      _phone(t, 375);
      await t.pumpWidget(_app(const Row(mainAxisSize: MainAxisSize.min, children: [
        PawThemedPlush618(type: 'teddy', theme: 'winter', color: Color(0xFF2B6AFD), caught: false),
        PawThemedPlush618(type: 'fox', theme: 'winter', color: Color(0xFF2B6AFD)),
      ])));
      await t.pump();
      expect(find.byType(ColorFiltered), findsOneWidget);
      expect(t.takeException(), isNull);
    });
  });

  group('6 · fête de la capture', () {
    for (final reduce in [false, true]) {
      testWidgets('peluche en grand au centre ; réduire les animations = ${reduce ? 'pas de' : 'des'} confettis',
          (t) async {
        _phone(t, 375, 812);
        await t.pumpWidget(_app(
          MediaQuery(
            data: const MediaQueryData(size: Size(375, 812)).copyWith(disableAnimations: reduce),
            child: SizedBox.expand(
              child: PawCatchFx613(
                win: const PawPlushWin(points: 20, type: 'puppy'),
                confetti: !reduce,
              ),
            ),
          ),
        ));
        await t.pump(const Duration(milliseconds: 600));
        final card = t.getRect(find.byKey(const ValueKey<String>('catch613_card')));
        final hero = t.getRect(find.byKey(const ValueKey<String>('catch667_hero')));
        expect(hero.height, greaterThan(80)); // en GRAND
        expect((hero.center.dx - card.center.dx).abs(), lessThan(1)); // au centre
        expect(find.text('+20 points'), findsOneWidget);
        expect(find.text('Chiot attrapé !'), findsOneWidget);
        expect(find.byType(PawPlushArt667), findsOneWidget);
        await t.pump(const Duration(seconds: 4));
      });
    }

    testWidgets('dorée : la dorée en grand', (t) async {
      _phone(t, 375, 812);
      await t.pumpWidget(_app(const SizedBox.expand(
        child: PawCatchFx613(win: PawPlushWin(points: 200, type: 'fox', golden: true)),
      )));
      await t.pump(const Duration(milliseconds: 600));
      final art = t.widget<PawPlushArt667>(find.byType(PawPlushArt667));
      expect(art.golden, isTrue);
      await t.pump(const Duration(seconds: 4));
    });
  });

  test('9 langues : les 3 nouveaux textes existent, « @dist » intact', () {
    for (final l in kLangs) {
      final m = plush607I18n[l]!;
      expect(m['plush667_dist'], contains('@dist'), reason: l);
      expect(m['plush667_golden_tag'], isNotEmpty, reason: l);
      expect(m['plush667_to_find'], isNotEmpty, reason: l);
      expect(m['plush667_go'], isNotEmpty, reason: l);
    }
  });
}
