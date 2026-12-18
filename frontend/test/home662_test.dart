// 662 (PAM, 11/12/2026) — retour de Daniel sur le build 661 :
//   « la règle de aucun gris n'est pas respectée », « c'est toute l'app sans
//   gris », « la page d'accueil owner est moche, retravaille ça », « quand
//   une action est finie elle reste affichée ».
//
//   1. GARDE-FOU GRIS : ni `Colors.grey`, ni `Colors.black12/26/38/45/54`, ni
//      `AppColors.grey…`, ni hexadécimal de gris neutre (R = G = B à ±6) dans
//      le kit et les fichiers de l'accueil propriétaire ;
//   2. SATURATION des jetons du kit, clair et sombre, pour les 3 profils :
//      fonds clairs ≥ 14 d'écart entre canaux, pastilles / filets / textes
//      atténués ≥ 24 (« orange / bleu / vert très pâle », jamais beige) ;
//   3. UNE ACTION FINIE NE RESTE PAS : réservation terminée → aucune carte ;
//   4. accueil repensé : « De quoi as-tu besoin ? » toujours là, tuiles
//      bleue / verte qui ouvrent la publication avec le service choisi, plus
//      de lien « + Publier une autre demande », onglets sans gris ≥ 48 dp ;
//   5. 9 langues (paquet home662 branché avant lot657), 320 dp × texte ×1,5.
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/localization/v565/home662_i18n.dart';
import 'package:hopetsit/localization/v565/lot657_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/views/pet_owner/home/home_screen.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/owner_home3110.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/owner_home662.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/owner_main_card661.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/views/shared/widgets/home_hero3110.dart';
import 'package:hopetsit/widgets/todo_card661.dart';
import 'package:hopetsit/widgets/ui661.dart';

import 'home662_shot_test.dart'
    show
        Scene662,
        scenes662,
        serveScene662,
        setUpOwnerHome662,
        tearDownOwnerHome662,
        openOwnerHome662,
        longFavs662,
        longViewed662;
import 'lotd_harness.dart';

const List<Locale> kLocales662 = <Locale>[
  Locale('fr', 'FR'),
  Locale('en', 'US'),
  Locale('es', 'ES'),
  Locale('de', 'DE'),
  Locale('it', 'IT'),
  Locale('pt', 'PT'),
  Locale('ko', 'KR'),
  Locale('ja', 'JP'),
  Locale('pl', 'PL'),
];

const Color kOwner = Color(0xFFE53715);
const Color kSitter = Color(0xFF2B6AFD);
const Color kWalker = Color(0xFF078A3C);

/// Écart max − min des canaux RVB (0–255) : 0 = gris parfait.
int spread(Color c) {
  final r = (c.r * 255).round(),
      g = (c.g * 255).round(),
      b = (c.b * 255).round();
  final mx = [r, g, b].reduce((a, x) => a > x ? a : x);
  final mn = [r, g, b].reduce((a, x) => a < x ? a : x);
  return mx - mn;
}

/// Fichiers surveillés : le kit et tout l'accueil propriétaire.
List<File> guardedFiles662() => <File>[
  File('lib/widgets/ui661.dart'),
  File('lib/widgets/todo_card661.dart'),
  File('lib/views/shared/widgets/home_hero3110.dart'),
  ...Directory('lib/views/pet_owner/home')
      .listSync(recursive: true)
      .whereType<File>()
      .where((f) => f.path.endsWith('.dart')),
];

Map<String, dynamic> _done(DateTime start) => <String, dynamic>{
  'id': 'f1',
  'status': 'completed',
  'paymentStatus': 'paid',
  'date': start.toUtc().toIso8601String(),
  'startDate': start.toUtc().toIso8601String(),
  'endDate': start.add(const Duration(hours: 1)).toUtc().toIso8601String(),
  'completedAt': start.add(const Duration(hours: 1)).toUtc().toIso8601String(),
  'petName': 'helios',
  'serviceType': 'pet_sitting',
  'sitter': <String, dynamic>{'id': 's1', 'name': 'Nora', 'currency': 'EUR'},
  'owner': <String, dynamic>{'id': 'u-test', 'name': 'Daniel C'},
  'totalAmount': 24,
};

void main() {
  setUpAll(() async => initializeDateFormatting('fr'));
  // ── 1. garde-fou : aucun gris écrit dans le code ─────────────────────────
  test(
    'aucun gris dans le kit et l\'accueil propriétaire (Colors.grey, black12…, gris hexa)',
    () {
      final banned = RegExp(
        r'Colors\.grey|Colors\.blueGrey|Colors\.black(12|26|38|45|54)\b|AppColors\.(grey|lightGrey)',
      );
      final hex = RegExp(
        r'0x([0-9A-Fa-f]{2})([0-9A-Fa-f]{2})([0-9A-Fa-f]{2})([0-9A-Fa-f]{2})\b',
      );
      final List<String> bad = <String>[];
      final files = guardedFiles662();
      expect(files.length, greaterThan(6));
      for (final f in files) {
        final lines = f.readAsLinesSync();
        for (var i = 0; i < lines.length; i++) {
          final l = lines[i];
          if (l.trimLeft().startsWith('//')) continue;
          if (banned.hasMatch(l)) bad.add('${f.path}:${i + 1}  ${l.trim()}');
          for (final m in hex.allMatches(l)) {
            final r = int.parse(m.group(2)!, radix: 16);
            final g = int.parse(m.group(3)!, radix: 16);
            final b = int.parse(m.group(4)!, radix: 16);
            final mx = [r, g, b].reduce((a, x) => a > x ? a : x);
            final mn = [r, g, b].reduce((a, x) => a < x ? a : x);
            if (mx - mn <= 6) bad.add('${f.path}:${i + 1}  gris ${m.group(0)}');
          }
        }
      }
      expect(bad, isEmpty, reason: bad.join('\n'));
    },
  );

  // ── 2. jetons : nettement teintés, clair et sombre, 3 profils ────────────
  test(
    'constantes du kit : aucune « beige-gris » (fonds ≥ 14, le reste ≥ 24)',
    () {
      expect(spread(U661.ivory), greaterThanOrEqualTo(14));
      expect(spread(U661.ivoryDark), greaterThanOrEqualTo(14));
      for (final c in <Color>[
        U661.lineLight,
        U661.lineDark,
        U661.softLight,
        U661.softDark,
        U661.mutedLight,
        U661.mutedDark,
        U661.quietLight,
        U661.quietDark,
        HomeTokens3110.muted,
        HomeTokens3110.tertiary,
        HomeTokens3110.chevron,
        HomeTokens3110.chipInk,
      ]) {
        expect(
          spread(c),
          greaterThanOrEqualTo(24),
          reason: '0x${c.toARGB32().toRadixString(16)}',
        );
      }
      for (final t in <HomeTokens3110>[
        HomeTokens3110.owner,
        HomeTokens3110.sitter,
        HomeTokens3110.walker,
      ]) {
        expect(
          spread(t.pageBg),
          greaterThanOrEqualTo(14),
          reason: 'pageBg ${t.pageBg}',
        );
        expect(
          spread(t.tint),
          greaterThanOrEqualTo(24),
          reason: 'tint ${t.tint}',
        );
        expect(
          spread(t.tintDeco),
          greaterThanOrEqualTo(24),
          reason: 'tintDeco ${t.tintDeco}',
        );
      }
    },
  );

  for (final b in Brightness.values) {
    testWidgets(
      'jetons teintés du profil (${b.name}) : fond ≥ 14, pastille / filet / texte atténué ≥ 24',
      (tester) async {
        for (final a in <Color>[kOwner, kSitter, kWalker]) {
          late BuildContext ctx;
          await tester.pumpWidget(
            MaterialApp(
              theme: ThemeData(brightness: b),
              home: Builder(
                builder: (c) {
                  ctx = c;
                  return const SizedBox();
                },
              ),
            ),
          );
          final why = '${b.name} 0x${a.toARGB32().toRadixString(16)}';
          final Color bg = U661.bg(ctx, accent: a); // retient aussi le profil
          expect(U661.roleTint, a, reason: why);
          expect(spread(bg), greaterThanOrEqualTo(14), reason: 'fond $why');
          for (final e in <String, Color>{
            'quiet': U661.quiet(ctx),
            'line': U661.line(ctx),
            'soft': U661.soft(ctx),
            'muted': U661.muted(ctx),
            'quietFor': U661.quietFor(ctx, a),
            'lineFor': U661.lineFor(ctx, a),
            'softFor': U661.softFor(ctx, a),
            'accentDeep': U661.accentDeep(ctx, a),
            'disabledBg': U661.disabledBg(ctx, a),
          }.entries) {
            expect(
              spread(e.value),
              greaterThanOrEqualTo(24),
              reason: '${e.key} $why',
            );
          }
          // Lisibilité : texte secondaire sur la carte crème.
          double lum(Color c) => c.computeLuminance();
          final s = U661.surface(ctx), t = U661.soft(ctx);
          final hi = lum(s) > lum(t) ? lum(s) : lum(t),
              lo = lum(s) > lum(t) ? lum(t) : lum(s);
          expect(
            (hi + 0.05) / (lo + 0.05),
            greaterThan(4.5),
            reason: 'contraste soft $why',
          );
        }
      },
    );
  }

  // ── 3. une action finie ne reste pas ─────────────────────────────────────
  test('réservation terminée : plus jamais sur l\'accueil (choix de carte)', () {
    final done = BookingModel.fromJson(
      _done(DateTime.now().subtract(const Duration(days: 2))),
    );
    expect(ownerFollowBooking661(<BookingModel>[done]), isNull);
    expect(
      pickTodo661(isOwner: true, bookings: <BookingModel>[done]),
      isNull,
      reason:
          '« Laisser un avis » reste dans Réservations, pas en « À faire » sur l\'accueil',
    );
    expect(
      ownerMainPick661(
        hasTodo: false,
        needsSetup: false,
        hasFollow: false,
        hasOpenRequest: false,
      ),
      OwnerMain661.publish,
    );
  });

  // ── 4. i18n ──────────────────────────────────────────────────────────────
  test(
    'clés home662 : 9 langues, aucune vide, paquet branché AVANT lot657',
    () {
      final fr = home662I18n['fr']!;
      expect(fr.length, 9);
      for (final l in <String>[
        'fr',
        'en',
        'es',
        'de',
        'it',
        'pt',
        'ko',
        'ja',
        'pl',
      ]) {
        final m = home662I18n[l]!;
        expect(m.keys.toSet(), fr.keys.toSet(), reason: l);
        for (final k in fr.keys) {
          expect(m[k]!.trim(), isNotEmpty, reason: '$l $k');
          expect(v565For(l)[k], m[k], reason: 'branché $l $k');
        }
      }
      expect(
        v565Packs.indexOf(home662I18n),
        lessThan(v565Packs.indexOf(lot657I18n)),
      );
      expect(v565Packs.indexOf(home662I18n), greaterThanOrEqualTo(0));
    },
  );

  // ── 5. composants : 9 langues × 320 dp × texte ×1,5 ─────────────────────
  group('composants', () {
    setUp(() async => lotdSetUp(role: 'owner'));
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });
    testWidgets(
      '« De quoi as-tu besoin ? » : 2 tuiles même hauteur, rien de coupé, cibles ≥ 48, 9 langues',
      (tester) async {
        lotdPhone(tester, width: 320, height: 700);
        tester.platformDispatcher.textScaleFactorTestValue = 1.5;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        for (final loc in kLocales662) {
          int s = 0, w = 0;
          await tester.pumpWidget(
            lotdApp(
              Scaffold(
                body: SingleChildScrollView(
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: OwnerNeeds662(
                      onSitting: () => s++,
                      onWalking: () => w++,
                    ),
                  ),
                ),
              ),
              locale: loc,
            ),
          );
          await tester.pump(const Duration(milliseconds: 50));
          final why = loc.languageCode;
          expect(tester.takeException(), isNull, reason: why);
          final a = tester.getRect(
            find.byKey(const ValueKey<String>('home662_need_sitting')),
          );
          final b = tester.getRect(
            find.byKey(const ValueKey<String>('home662_need_walking')),
          );
          expect(
            (a.height - b.height).abs(),
            lessThan(0.5),
            reason: 'même hauteur $why',
          );
          expect(a.height, greaterThanOrEqualTo(48));
          expect(b.right, lessThanOrEqualTo(300.5), reason: why);
          for (final Element e in find.byType(RichText).evaluate()) {
            final RenderParagraph p = e.renderObject! as RenderParagraph;
            expect(
              p.didExceedMaxLines,
              isFalse,
              reason: '$why ${p.text.toPlainText()}',
            );
            expect(
              p.text.toPlainText().startsWith('home662_'),
              isFalse,
              reason: 'clé brute $why',
            );
          }
          await tester.tap(
            find.byKey(const ValueKey<String>('home662_need_sitting')),
          );
          await tester.tap(
            find.byKey(const ValueKey<String>('home662_need_walking')),
          );
          expect((s, w), (1, 1), reason: why);
        }
      },
    );

    testWidgets(
      'onglets du bas : couleur pleine / pâle du profil, jamais noir ni gris, cible 48 dp',
      (tester) async {
        lotdPhone(tester, width: 320, height: 400);
        int picked = -1;
        await tester.pumpWidget(
          lotdApp(
            Scaffold(
              body: Padding(
                padding: const EdgeInsets.all(20),
                child: FilterChips3110(
                  selectedIndex: 0,
                  myCount: 0,
                  labels: const <String>[
                    'Mes annonces',
                    'Gardiens',
                    'Promeneurs',
                  ],
                  onSelected: (i) => picked = i,
                ),
              ),
            ),
          ),
        );
        await tester.pump();
        expect(tester.takeException(), isNull);
        for (var i = 0; i < 3; i++) {
          final f = find.byKey(ValueKey<String>('owner_chip_$i'));
          expect(
            tester.getRect(f).height,
            greaterThanOrEqualTo(48),
            reason: 'chip $i',
          );
          final box = tester.widget<AnimatedContainer>(
            find.descendant(of: f, matching: find.byType(AnimatedContainer)),
          );
          // 667 (maquettes v2) — onglet actif : dégradé du profil ; onglets au
          // repos : posés sur la rangée teintée (fond transparent), libellé
          // dans le foncé du profil. Jamais noir ni gris.
          final BoxDecoration d = box.decoration! as BoxDecoration;
          final List<Color> paints = <Color>[
            if (d.gradient is LinearGradient) ...(d.gradient! as LinearGradient).colors,
            if (d.color != null && d.color!.a > 0.1) d.color!,
            for (final Text t in tester.widgetList<Text>(find.descendant(of: f, matching: find.byType(Text))))
              if (t.style?.color != null && t.style!.color != Colors.white) t.style!.color!,
          ];
          expect(paints, isNotEmpty, reason: 'chip $i');
          for (final Color bg in paints) {
            expect(
              spread(bg),
              greaterThanOrEqualTo(24),
              reason: 'chip $i couleur $bg',
            );
          }
        }
        await tester.tap(find.byKey(const ValueKey<String>('owner_chip_2')));
        expect(picked, 2);
      },
    );
  });

  // ── 6. vrai écran ────────────────────────────────────────────────────────
  group('vrai écran d\'accueil propriétaire', () {
    setUp(setUpOwnerHome662);
    tearDown(tearDownOwnerHome662);

    Scene662 scene(String name) =>
        scenes662().firstWhere((s) => s.name == name);

    testWidgets(
      'garde terminée il y a 2 jours : AUCUNE carte terminée, « Laisser un avis » absent',
      (tester) async {
        final s = scene('06_owner_apres_terminee');
        serveScene662(s);
        await openOwnerHome662(tester, s);
        expect(tester.takeException(), isNull);
        expect(
          find.byKey(
            const ValueKey<String>('home661_main_follow'),
            skipOffstage: false,
          ),
          findsNothing,
        );
        expect(
          find.byKey(
            const ValueKey<String>('home661_main_todo'),
            skipOffstage: false,
          ),
          findsNothing,
        );
        expect(
          find.text('bh0812_a_review'.tr, skipOffstage: false),
          findsNothing,
        );
        expect(
          find.byKey(const ValueKey<String>('home662_need_sitting')),
          findsOneWidget,
        );
        expect(
          find.byKey(
            const ValueKey<String>('home661_publish_another'),
            skipOffstage: false,
          ),
          findsNothing,
        );
      },
    );

    testWidgets(
      'rien en cours : tuile « Faire garder » → publication, service garde pré-choisi',
      (tester) async {
        final s = scene('01_owner_rien');
        serveScene662(s);
        await openOwnerHome662(tester, s);
        expect(find.text('De quoi as-tu besoin ?'), findsOneWidget);
        expect(
          find.byKey(const ValueKey<String>('home661_main_publish')),
          findsOneWidget,
        );
        expect(
          find.byKey(const ValueKey<String>('home662_nearby_faces')),
          findsOneWidget,
          reason: 'visages des gardiens / promeneurs déjà chargés',
        );
        await tester.tap(
          find.byKey(const ValueKey<String>('home662_need_sitting')),
        );
        await lotdSettle(tester, frames: 6);
        final scr = tester.widget<PublishReservationRequestScreen>(
          find.byType(PublishReservationRequestScreen),
        );
        expect(scr.initialServiceType, 'pet_sitting');
      },
    );

    testWidgets('tuile « Faire promener » → service promenade pré-choisi', (
      tester,
    ) async {
      final s = scene('01_owner_rien');
      serveScene662(s);
      await openOwnerHome662(tester, s);
      await tester.tap(
        find.byKey(const ValueKey<String>('home662_need_walking')),
      );
      await lotdSettle(tester, frames: 6);
      final scr = tester.widget<PublishReservationRequestScreen>(
        find.byType(PublishReservationRequestScreen),
      );
      expect(scr.initialServiceType, 'dog_walking');
    });

    testWidgets(
      'demande en ligne : « Ta demande » (En ligne, service · jour, prévenus) + tuiles toujours là',
      (tester) async {
        final s = scene('02_owner_demande_en_ligne');
        serveScene662(s);
        await openOwnerHome662(tester, s);
        expect(
          find.byKey(const ValueKey<String>('home661_main_openRequest')),
          findsOneWidget,
        );
        expect(
          find.byKey(const ValueKey<String>('home662_request_live')),
          findsOneWidget,
        );
        expect(find.textContaining('12 gardiens prévenus'), findsOneWidget);
        expect(
          find.byKey(const ValueKey<String>('home662_needs')),
          findsOneWidget,
        );
      },
    );

    testWidgets('à payer : la carte « À faire » d\'abord, puis les tuiles', (
      tester,
    ) async {
      final s = scene('04_owner_a_payer');
      serveScene662(s);
      await openOwnerHome662(tester, s);
      final todo = find.byKey(const ValueKey<String>('home661_main_todo'));
      expect(todo, findsOneWidget);
      expect(
        tester.getRect(todo).bottom,
        lessThan(
          tester
              .getRect(
                find.byKey(const ValueKey<String>('home662_need_sitting')),
              )
              .top,
        ),
      );
      expect(find.byType(TodoCard661), findsOneWidget);
    });

    testWidgets('réservation à venir : carte de suivi sous les tuiles', (
      tester,
    ) async {
      final s = scene('05_owner_reservation_a_venir');
      serveScene662(s);
      await openOwnerHome662(tester, s);
      expect(
        find.byKey(const ValueKey<String>('home661_main_follow')),
        findsOneWidget,
      );
      expect(
        find.byKey(const ValueKey<String>('home661_main_todo')),
        findsNothing,
      );
    });

    for (final loc in kLocales662) {
      testWidgets(
        '320 × 640, texte ×1,5, ${loc.languageCode} : tuiles entières, aucune exception',
        (tester) async {
          tester.platformDispatcher.textScaleFactorTestValue = 1.5;
          addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
          const s = Scene662('320', width: 320, height: 640);
          serveScene662(s);
          lotdPhone(tester, width: 320, height: 640);
          await tester.pumpWidget(lotdApp(const HomeScreen(), locale: loc));
          await tester.pump(const Duration(seconds: 7));
          await lotdSettle(tester, frames: 8);
          expect(tester.takeException(), isNull, reason: loc.languageCode);
          final a = tester.getRect(
            find.byKey(const ValueKey<String>('home662_need_sitting')),
          );
          expect(a.right, lessThanOrEqualTo(320));
          final b = tester.getRect(
            find.byKey(const ValueKey<String>('home662_need_walking')),
          );
          expect(b.right, lessThanOrEqualTo(320.5));
          for (final Element e
              in find
                  .descendant(
                    of: find.byType(OwnerNeeds662),
                    matching: find.byType(RichText),
                  )
                  .evaluate()) {
            final RenderParagraph p = e.renderObject! as RenderParagraph;
            expect(
              p.didExceedMaxLines,
              isFalse,
              reason: '${loc.languageCode} ${p.text.toPlainText()}',
            );
          }
        },
      );
    }
  });

  // ── 7. vignettes « Mes préférés » / « Vus récemment » ────────────────────
  // Daniel 11/12 : « fais gaffe que la ville ne dépasse pas du petit cadre du
  // profil » (« Alhama de Murcia » débordait, icône maison hors du cadre).
  group('vignettes des préférés : rien ne sort du cadre', () {
    setUp(setUpOwnerHome662);
    tearDown(tearDownOwnerHome662);
    for (final double w in const <double>[360, 320]) {
      for (final double scale in const <double>[1.0, 1.3]) {
        for (final Brightness b in Brightness.values) {
          testWidgets('${w.toInt()} dp × $scale ${b.name} : prénom, ville, note DANS la vignette', (tester) async {
            serveScene662(Scene662('fav', favs: longFavs662(), viewed: longViewed662()));
            lotdPhone(tester, width: w, height: 900);
            tester.platformDispatcher.textScaleFactorTestValue = scale;
            addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
            await tester.pumpWidget(lotdApp(
              const Scaffold(
                body: SingleChildScrollView(child: OwnerFavorites662(padding: EdgeInsets.all(20))),
              ),
              brightness: b,
            ));
            await tester.pump(const Duration(seconds: 1));
            await lotdSettle(tester, frames: 6);
            expect(tester.takeException(), isNull);
            final Finder tiles = find.byWidgetPredicate((Widget x) =>
                x is InkWell && x.key is ValueKey<String> &&
                (x.key! as ValueKey<String>).value.startsWith('ret655_tile_'));
            expect(tiles.evaluate().length, 5, reason: '3 préférés + 2 vus');
            for (final Element t in tiles.evaluate()) {
              final Finder tile = find.byWidget(t.widget);
              final Rect box = tester.getRect(tile);
              for (final Element e in find.descendant(of: tile, matching: find.byType(RichText)).evaluate()) {
                final RenderParagraph p = e.renderObject! as RenderParagraph;
                final String txt = p.text.toPlainText();
                if (txt.trim().isEmpty) continue;
                final Rect r = MatrixUtils.transformRect(p.getTransformTo(null), Offset.zero & p.size);
                final String why = '${(t.widget.key! as ValueKey<String>).value} « $txt »';
                expect(r.left, greaterThanOrEqualTo(box.left + 1), reason: '$why sort à gauche');
                expect(r.right, lessThanOrEqualTo(box.right - 1), reason: '$why sort à droite');
                expect(r.top, greaterThanOrEqualTo(box.top), reason: '$why sort en haut');
                expect(r.bottom, lessThanOrEqualTo(box.bottom), reason: '$why sort en bas');
              }
              // L'icône de rôle (dans la ligne ville) reste dans le cadre.
              for (final Element e in find.descendant(of: tile, matching: find.byType(Icon)).evaluate()) {
                final Rect r = tester.getRect(find.byWidget(e.widget).first);
                expect(r.left, greaterThanOrEqualTo(box.left), reason: 'icône hors cadre');
                expect(r.right, lessThanOrEqualTo(box.right), reason: 'icône hors cadre');
              }
            }
            // La ligne ville est bien là (raccourcie au besoin, jamais absente).
            expect(find.byKey(const Key('home662_tile_sub_fav_l1')), findsOneWidget);
            expect(find.byKey(const Key('home662_tile_sub_viewed_v1')), findsOneWidget);
          });
        }
      }
    }
  });
}
