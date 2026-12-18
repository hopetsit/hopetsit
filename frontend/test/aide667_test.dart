// 667 (PAM, 14/12/2026) — « Comprendre la PawMap » refaite (ordre de Daniel :
// « nouvelles icônes, couleurs, et mieux faite »).
//
// 1. Elle montre EXACTEMENT la carte : chaque bouton du rail, de la barre de
//    droite, du haut et des options y est, par son vrai composant, avec la
//    phrase de son appui long. Un bouton ajouté sur la carte sans ligne d'aide
//    fait échouer ce test.
// 2. Le direct : le vrai menu, ondes crème ailleurs et vertes sur la PawMap, et
//    le chemin du réglage.
// 3. 9 langues complètes ; aucun texte coupé ni débordement à 320, 375 et
//    768 px, clair et sombre, 3 profils, police agrandie.
// Remplace pawmap_help587, pawmap_help2709, pam611_help_ranks et pam619_help.
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/help667_i18n.dart';
import 'package:hopetsit/localization/v565/vis587_i18n.dart';
import 'package:hopetsit/views/boost/coin_shop_screen.dart';
import 'package:hopetsit/views/map/pawmap_bars667.dart';
import 'package:hopetsit/views/map/pawmap_help_screen.dart';
import 'package:hopetsit/views/map/widgets/paw_rail_button.dart';
import 'package:hopetsit/views/map/widgets/pawmap_buttons.dart';
import 'package:hopetsit/views/map/widgets/pawmap_chrome667.dart';
import 'package:hopetsit/views/map/widgets/pawmap_discreet.dart';
import 'package:hopetsit/views/map/widgets/pawmap_help619_sections.dart';
import 'package:hopetsit/views/map/widgets/pawmap_line667.dart';
import 'package:hopetsit/views/map/widgets/pawmap_pins.dart';
import 'package:hopetsit/views/map/widgets/pawmap_plush_month618.dart';
import 'package:hopetsit/views/map/widgets/pawmap_rail.dart';
import 'package:hopetsit/views/map/widgets/pawmap_sheet.dart';
import 'package:hopetsit/widgets/paw_tab_bar.dart';

import 'lotd_harness.dart';

const Map<String, Locale> _langs = <String, Locale>{
  'fr': Locale('fr', 'FR'),
  'en': Locale('en', 'US'),
  'es': Locale('es', 'ES'),
  'de': Locale('de', 'DE'),
  'it': Locale('it', 'IT'),
  'pt': Locale('pt', 'PT'),
  'ko': Locale('ko', 'KR'),
  'ja': Locale('ja', 'JP'),
  'pl': Locale('pl', 'PL'),
};

Finder _k(String key) => find.byKey(ValueKey<String>(key), skipOffstage: false);
Finder _in(String key, Type type) =>
    find.descendant(of: _k(key), matching: find.byType(type), skipOffstage: false);

Future<void> _open(
  WidgetTester t,
  String role, {
  double width = 375,
  double height = 812,
  Locale locale = const Locale('fr', 'FR'),
  Brightness brightness = Brightness.light,
  double textScale = 1,
}) async {
  t.view.physicalSize = Size(width * 2, height * 2);
  t.view.devicePixelRatio = 2;
  t.platformDispatcher.textScaleFactorTestValue = textScale;
  addTearDown(t.view.reset);
  addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
  await t.pumpWidget(
    lotdApp(
      PawMapHelpScreen(role: role),
      locale: locale,
      brightness: brightness,
    ),
  );
  await t.pump(const Duration(milliseconds: 200));
}

/// Textes coupés de toute la page : « … », lignes masquées, ou mot cassé en
/// deux lignes (hors japonais / coréen et adresses web). Le menu et la rangée
/// des options, posés en image, ont leurs propres tests.
List<String> _cut(WidgetTester t) {
  final out = <String>[];
  final word = RegExp(r'[^\s\u00a0/·-]+');
  final cjk = RegExp(r'[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]');
  void visit(Element e) {
    final w = e.widget;
    if (w is PawTabBar || w is PawMapDockRow) return;
    final ro = e.renderObject;
    if (w is RichText && ro is RenderParagraph && ro.didExceedMaxLines) {
      out.add(w.text.toPlainText());
    }
    if (w is RichText && ro is RenderParagraph) {
      final String text = w.text.toPlainText();
      for (final RegExpMatch m
          in cjk.hasMatch(text) ? const <RegExpMatch>[] : word.allMatches(text)) {
        final boxes = ro.getBoxesForSelection(
          TextSelection(baseOffset: m.start, extentOffset: m.end),
        );
        if (boxes.isNotEmpty && boxes.last.top - boxes.first.top > 3) {
          out.add('mot cassé « ${m[0]} » dans « $text »');
        }
      }
    }
    e.visitChildren(visit);
  }

  visit(t.element(_k('pawmap_help_body')));
  return out;
}

void main() {
  test('textes : 9 langues complètes, jamais vides, mêmes variables', () {
    final fr = help667I18n['fr']!;
    final vars = RegExp(r'\{\w+\}');
    expect(help667I18n.keys.toSet(), _langs.keys.toSet());
    for (final l in _langs.keys) {
      final m = help667I18n[l]!;
      expect(m.keys.toSet(), fr.keys.toSet(), reason: l);
      m.forEach((k, v) {
        expect(v.trim(), isNotEmpty, reason: '$l $k');
        expect(
          vars.allMatches(v).map((x) => x[0]).toSet(),
          vars.allMatches(fr[k]!).map((x) => x[0]).toSet(),
          reason: '$l $k',
        );
      });
      if (l != 'fr') {
        final same = m.entries
            .where((e) => e.value == fr[e.key] && e.key != 'h667_rep_blue')
            .map((e) => e.key);
        // « Danger », « Attention »… peuvent coïncider ; pas les phrases.
        expect(same.where((k) => k.endsWith('_b')), isEmpty, reason: l);
      }
    }
  });

  test('ondes du menu : vertes = moi, blanches = un ami — comme le dit l\'aide', () {
    PawWaveTones tones({bool me = false, bool friend = false}) => pawTabWaveTones(
        selected: false, myLive: me, friendLive: friend, bar: const Color(0xFFF5551A));
    expect(tones(me: true).inner, PawNavTokens.live);
    expect(tones(friend: true).inner, PawNavTokens.friend);
    expect(help667I18n['fr']!['h667_wave_me'], contains('vertes'));
    expect(help667I18n['fr']!['h667_wave_friend'], contains('blanches'));
  });

  test('sections : numérotées 1 à 9 puis la FAQ ; l\'essentiel d\'abord', () {
    expect(kPawHelpSections.map((s) => s.$1).toList(), [
      'see',
      'live',
      'act',
      'reports',
      'places',
      'plush',
      'ranks',
      'pioneer',
      'subs',
      'faq',
    ]);
    expect(kPawHelpSections.map((s) => s.$2).toList(), [1, 2, 3, 4, 5, 6, 7, 8, 9, null]);
    final tr = AppTranslations().keys;
    for (final l in tr.keys) {
      for (final s in kPawHelpSections) {
        expect(tr[l]![s.$3]?.trim(), isNotEmpty, reason: '$l ${s.$3}');
      }
    }
  });

  test('collection du mois : novembre = automne, décembre = hiver (serveur MONTH_THEMES)', () {
    expect(pawHelpMonthTheme667(1), 'snow');
    expect(pawHelpMonthTheme667(11), 'autumn');
    expect(pawHelpMonthTheme667(12), 'winter');
    expect(kPawMonthThemeColors618.length, 12);
  });

  for (final role in const ['owner', 'sitter', 'walker']) {
    group(role, () {
      setUp(() async => lotdSetUp(role: role));

      testWidgets('chaque bouton de la carte a sa ligne, par son vrai composant', (t) async {
        await _open(t, role);
        expect(t.takeException(), isNull);

        // Barre de gauche : le bijou de la carte (même palette, même icône) et
        // la phrase de l'appui long.
        for (final s in kPawRailSpecs) {
          // 667 (pack) — la case au trait de la carte, même icône, même teinte.
          final PawIconTile667 j = t.widget(_in('help_rail_${s.id}', PawIconTile667));
          expect(j.icon, kPawToolLooks667[s.id]!.icon, reason: s.id);
          expect(j.tone, kPawToolLooks667[s.id]!.tone, reason: s.id);
          expect(
            find.descendant(
              of: _k('help_rail_${s.id}'),
              matching: find.text(helpText(s.help)),
              skipOffstage: false,
            ),
            findsOneWidget,
            reason: s.id,
          );
        }
        // L'ancien bouton (icônes d'avant la v590) a disparu de l'aide.
        expect(find.byType(PawRailButton, skipOffstage: false), findsNothing);

        // Barre de droite, dans l'ordre de la carte.
        for (final s in kPawRightSpecs667) {
          final String id = s.id.startsWith('zoom') ? 'zoom' : s.id;
          expect(_k('help_capsule_$id'), findsOneWidget, reason: s.id);
        }
        // En bas : « Ma position », PawSpots et l'action du rôle, en vrai.
        expect(_in('help_capsule_locate', PawMapLocate667), findsOneWidget);
        expect(_in('help_capsule_spots_pill', PawMapSpotsPill667), findsOneWidget);
        expect(
            _in('help_capsule_${role == 'owner' ? 'publish' : 'requests'}', PawMapRolePill667),
            findsOneWidget);
        // Publier = propriétaire ; Demandes = gardien et promeneur.
        expect(_k('help_capsule_publish'), role == 'owner' ? findsOneWidget : findsNothing);
        expect(_k('help_capsule_requests'), role == 'owner' ? findsNothing : findsOneWidget);

        // Les 4 ronds du haut, à la couleur du profil.
        for (final id in const ['legend', 'search', 'refresh', 'options']) {
          expect(_in('help_top_$id', PawLineIcon667), findsOneWidget, reason: id);
        }

        // Options : l'icône cadrée est bien celle de l'action décrite.
        for (var i = 0; i < kPawDockSpecs.length; i++) {
          final String key = 'help_dock_${kPawDockSpecs[i].id}';
          expect(_in(key, PawMapDockRow), findsOneWidget);
          final Rect frame = t.getRect(_in(key, HelpDockIcon667));
          final Finder icon = find.descendant(
            of: find.descendant(
              of: _k(key),
              matching: _k('dock_${kPawDockSpecs[i].id}'),
              skipOffstage: false,
            ),
            matching: find.byType(Icon),
            skipOffstage: false,
          );
          expect((t.getCenter(icon) - frame.center).distance, lessThan(1.5), reason: key);
        }
        // La vraie barre Direct : à l'arrêt puis en balade.
        expect(_in('help667_walk', PawMapDirectBar667), findsNWidgets(2));
      });

      testWidgets('le direct : le vrai menu, deux états, et où le régler', (t) async {
        await _open(t, role);
        final bars = t.widgetList<PawTabBar>(_in('help667_waves', PawTabBar)).toList();
        expect(bars.map((b) => (b.myLive, b.liveFriends)), [(true, 0), (false, 1)]);
        for (final b in bars) {
          expect(b.role.name, role);
        }
        expect(
          t
              .widgetList<PawLiveWaves>(_in('help667_waves', PawLiveWaves))
              .map((w) => w.tones.inner)
              .toList(),
          [PawNavTokens.live, PawNavTokens.friend],
        );
        // Chemin écrit avec les VRAIS noms des écrans du profil.
        expect(
          find.text(
            'Ce signal se règle dans Profil › Préférences & notifications › Ouverture › Ami en direct.',
            skipOffstage: false,
          ),
          findsOneWidget,
        );
        // Toucher une image du menu ne change pas d'écran.
        await t.ensureVisible(_k('help667_menu_friend'));
        await t.pump(const Duration(milliseconds: 100));
        await t.tap(_k('help667_menu_friend'), warnIfMissed: false);
        await t.pump(const Duration(milliseconds: 100));
        expect(find.byType(PawMapHelpScreen), findsOneWidget);
      });

      for (final dark in const [false, true]) {
        for (final w in const [320.0, 375.0, 768.0]) {
          testWidgets(
            '${w.toInt()} px ${dark ? 'sombre' : 'clair'} : rien ne dépasse, rien de coupé',
            (t) async {
              await _open(
                t,
                role,
                width: w,
                height: w == 320 ? 568 : (w == 768 ? 1024 : 812),
                brightness: dark ? Brightness.dark : Brightness.light,
              );
              expect(t.takeException(), isNull);
              expect(_cut(t), isEmpty);
            },
          );
        }
      }
    });
  }

  group('langues', () {
    setUp(() async => lotdSetUp(role: 'owner'));
    for (final l in _langs.entries) {
      for (final scale in const [1.0, 1.35]) {
        testWidgets(
          '${l.key}, 320 px, police ×$scale : rien ne dépasse, rien de coupé, aucune clé brute',
          (t) async {
            await _open(t, 'owner', width: 320, height: 568, locale: l.value, textScale: scale);
            expect(t.takeException(), isNull);
            expect(_cut(t), isEmpty);
            final raw = RegExp(r'^(h667|help\d|vis587|pawmap|nav_|pm6|pamc|live667)\w*$|\{\w+\}');
            for (final r in t.widgetList<RichText>(find.byType(RichText, skipOffstage: false))) {
              expect(raw.hasMatch(r.text.toPlainText()), isFalse, reason: r.text.toPlainText());
            }
          },
        );
      }
    }

    testWidgets('« Qui me voit ? » : mot pour mot le réglage du profil', (t) async {
      await _open(t, 'owner');
      final v = vis587I18n['fr']!;
      for (final s in const ['all', 'friends', 'hidden']) {
        expect(t.widget<PawCapsuleEyeButton>(_in('help667_eye_$s', PawCapsuleEyeButton)).state, s);
        expect(find.text(helpText(v['vis587_${s}_d']!), skipOffstage: false), findsOneWidget);
      }
    });

    testWidgets('lieux : 9 catégories ; offres : chaque carte ouvre SON onglet de la boutique', (
      t,
    ) async {
      await _open(t, 'owner');
      expect(kPawHelpCategories619.length, 9);
      for (final c in kPawHelpCategories619) {
        expect(PawGlyphs.place.containsKey(c), isTrue, reason: c);
        expect(_k('help619_cat_$c'), findsOneWidget, reason: c);
      }
      for (final p in kPawHelpPlans619) {
        await t.ensureVisible(_k('help619_plan_cta_${p.id}'));
        await t.pump(const Duration(milliseconds: 300));
        await t.tap(_k('help619_plan_cta_${p.id}'));
        await lotdSettle(t);
        expect(
          t.widget<CoinShopScreen>(find.byType(CoinShopScreen)).initialTab,
          p.tab,
          reason: p.id,
        );
        Get.back();
        await lotdSettle(t);
      }
    });

    testWidgets('« Voir sur la carte » : toujours en bas, revient à la carte', (t) async {
      t.view.physicalSize = const Size(750, 1624);
      t.view.devicePixelRatio = 2;
      addTearDown(t.view.reset);
      await t.pumpWidget(lotdApp(const Scaffold(body: Text('la carte'))));
      await lotdSettle(t);
      Get.to(() => const PawMapHelpScreen(fromMap: true, role: 'owner'));
      await lotdSettle(t);
      final b = _k('pawmap_help_see_map');
      expect(t.widget<PawSignatureButton>(b).label, 'Retour à la carte');
      await t.tap(b);
      await lotdSettle(t);
      expect(find.text('la carte'), findsOneWidget);
      expect(find.byType(PawMapHelpScreen), findsNothing);
    });
  });
}
