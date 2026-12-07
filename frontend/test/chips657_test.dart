// 657 (ZOE) — onglets « Mes demandes / Gardiens / Promeneurs » de l'accueil
// propriétaire. Contrôle de la correction du 07/12 :
//   * aucun onglet coupé au bord de l'écran, dans les 9 langues, de 320 à
//     412 dp (avant : rangée défilante, 3e onglet tranché en pl et pt) ;
//   * jamais de texte minuscule (réduction ≥ 85 %) ;
//   * en français et en anglais, une seule ligne dès 360 dp (sinon le bouton
//     « Publier » de la carte du dessous passe sous le menu — test 641).
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/owner_home3110.dart';

void main() {
  final Map<String, Map<String, String>> tr = AppTranslations().keys;
  const List<String> langs = <String>[
    'en_US', 'fr_FR', 'es_ES', 'de_DE', 'it_IT', 'pt_PT', 'ko_KR', 'ja_JP', 'pl_PL',
  ];
  const List<double> widths = <double>[320, 360, 375, 393, 412];

  for (final double scale in const <double>[1.0, 1.3, 1.6]) {
  for (final String lang in langs) {
    for (final double w in widths) {
      if (scale != 1.0 && w > 360) continue; // gros caractères : petits écrans
      testWidgets('$lang à ${w.toInt()} dp, caractères ×$scale : 3 onglets entiers, lisibles', (WidgetTester t) async {
        t.view.physicalSize = Size(w, 800);
        t.view.devicePixelRatio = 1.0;
        addTearDown(t.view.reset);
        if (scale != 1.0) {
          t.platformDispatcher.textScaleFactorTestValue = scale;
          addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
        }
        final Map<String, String> m = tr[lang]!;
        final List<String> labels = <String>[
          m['my_posts_title']!,
          m['home_segment_sitters']!,
          m['home_segment_walkers']!,
        ];
        await t.pumpWidget(MaterialApp(
          home: Scaffold(
            body: Padding(
              padding: const EdgeInsets.fromLTRB(20, 40, 20, 0),
              child: Align(
                alignment: Alignment.topLeft,
                child: FilterChips3110(
                  selectedIndex: 0,
                  myCount: 3,
                  labels: labels,
                  onSelected: (_) {},
                ),
              ),
            ),
          ),
        ));
        await t.pump();
        expect(t.takeException(), isNull, reason: '$lang ${w.toInt()} : débordement');
        final List<Rect> rects = <Rect>[
          for (int i = 0; i < 3; i++) t.getRect(find.byKey(ValueKey<String>('owner_chip_$i'))),
        ];
        for (final Rect r in rects) {
          expect(r.left, greaterThanOrEqualTo(20 - 0.5), reason: '$lang ${w.toInt()} : onglet hors écran à gauche');
          expect(r.right, lessThanOrEqualTo(w - 20 + 0.5), reason: '$lang ${w.toInt()} : onglet coupé à droite ($r)');
          expect(r.height, greaterThanOrEqualTo(34 * kChipsMinScale657 - 0.5),
              reason: '$lang ${w.toInt()} : onglet réduit sous le plancher');
        }
        for (int i = 0; i < 3; i++) {
          expect(find.text(labels[i]), findsOneWidget, reason: '$lang : libellé $i absent');
        }
        final bool oneLine = rects.every((Rect r) => (r.top - rects.first.top).abs() < 0.5);
        final int lines = rects.map((Rect r) => r.top.round()).toSet().length;
        // À 320 dp, les libellés polonais (« Opiekunowie zwierząt ») ne tiennent
        // pas à deux par ligne sans passer sous le plancher : 3 lignes entières.
        expect(lines, lessThanOrEqualTo(w >= 360 && scale == 1.0 ? 2 : 3), reason: '$lang ${w.toInt()} : $lines lignes d\'onglets');
        // ignore: avoid_print
        print('CHIPS657 $lang ${w.toInt()} x$scale $lines ligne(s) '
            'h=${rects.first.height.toStringAsFixed(1)} droite=${rects.map((Rect r) => r.right.toStringAsFixed(0)).join("/")}');
        if ((lang == 'fr_FR' || lang == 'en_US') && w >= 360 && scale == 1.0) {
          expect(oneLine, isTrue, reason: '$lang ${w.toInt()} : les onglets doivent tenir sur une ligne');
        }
      });
    }
  }
  }
}
