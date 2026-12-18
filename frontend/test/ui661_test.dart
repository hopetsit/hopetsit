// 661 (PAM, finition) — kit commun `lib/widgets/ui661.dart`.
//   RAFFINE661_SHOT=<dossier> flutter test test/ui661_test.dart
//   → ui661_kit.png (planche du kit, clair + sombre côte à côte)
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/widgets/ui661.dart';

import 'lotd_harness.dart';
import 'raffine661_harness.dart';

/// Teinte (°) et saturation HSL d'une couleur.
({double h, double s}) _hsl(Color c) {
  final hsl = HSLColor.fromColor(c);
  return (h: hsl.hue, s: hsl.saturation);
}

/// « Zéro gris » (NORME_DESIGN) : une couleur peu saturée doit être CHAUDE
/// (teinte entre 340° et 45°).
bool _warmOrSaturated(Color c) {
  final v = _hsl(c);
  if (v.s >= 0.25) return true;
  return v.h >= 340 || v.h <= 45;
}

Widget _board(BuildContext context, {bool sel = true}) {
  const owner = AppColors.ownerAccent;
  return Container(
    color: U661.bg(context),
    padding: const EdgeInsets.all(U661.gutter),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text('Titre d’écran', style: T661.screenTitle(context)),
        const SizedBox(height: 4),
        Text('Corps secondaire, gris chaud.', style: T661.secondary(context)),
        const SizedBox(height: U661.s2),
        Card661u(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(children: [
                const Avatar661(initial: 'L', accent: AppColors.sitterAccent, size: 44),
                const SizedBox(width: 12),
                Expanded(child: Text('Titre de carte', style: T661.cardTitle(context))),
                const Pill661(label: 'À faire', tone: Pill661Tone.todo, icon: Icons.bolt_rounded),
              ]),
              const SizedBox(height: U661.s1),
              const Fact661(icon: Icons.event_outlined, label: 'Dates', text: '17 déc. · à 10 h'),
              const Divider661(),
              const AmountRow661(label: 'Prix de la prestation', value: '6,67 €'),
              const AmountRow661(label: 'Frais', value: '1,33 €'),
              const Divider661(),
              const AmountRow661(key: Key('kit_total'), label: 'Total à payer', value: '8,00 €', total: true),
            ],
          ),
        ),
        const SizedBox(height: U661.s2),
        Wrap(spacing: U661.s1, runSpacing: U661.s1, crossAxisAlignment: WrapCrossAlignment.center, children: [
          Choice661(key: const Key('kit_choice_on'), label: 'Promenade', selected: sel, accent: owner, onTap: () {}),
          Choice661(label: 'Garde', selected: false, accent: owner, onTap: () {}),
          const Pill661(label: 'Envoyée'),
        ]),
        const SizedBox(height: U661.s2),
        Primary661(key: const Key('kit_primary'), label: 'Payer 8,00 €', accent: owner, onTap: () {}),
        const SizedBox(height: U661.s1),
        Primary661(label: 'Désactivé', accent: owner, onTap: null),
        const SizedBox(height: U661.s1),
        Secondary661(label: 'Écrire', icon: Icons.chat_bubble_outline_rounded, onTap: () {}),
        Center(child: Link661(label: 'Lien discret', onTap: () {})),
      ],
    ),
  );
}

void main() {
  setUpAll(() async {
    if (raffine661Dir.isNotEmpty) await raffine661LoadFonts();
  });

  group('jetons', () {
    test('zéro gris : neutres du kit chauds, clair et sombre', () {
      for (final c in <Color>[
        U661.ivory, U661.ivoryDark, U661.lineLight, U661.lineDark, U661.inkLight, U661.inkDark,
        U661.softLight, U661.softDark, U661.mutedLight, U661.mutedDark, U661.quietLight, U661.quietDark,
        U661.todoBgLight, U661.todoFgLight, U661.todoBgDark, U661.todoFgDark,
      ]) {
        expect(_warmOrSaturated(c), isTrue, reason: '0x${c.toARGB32().toRadixString(16)}');
      }
    });

    test('contraste : texte principal et secondaire lisibles sur la surface', () {
      double lum(Color c) => c.computeLuminance();
      double ratio(Color a, Color b) {
        final l1 = lum(a), l2 = lum(b);
        return (l1 > l2 ? l1 + 0.05 : l2 + 0.05) / (l1 > l2 ? l2 + 0.05 : l1 + 0.05);
      }
      expect(ratio(U661.inkLight, U661.surfaceLight), greaterThan(12));
      expect(ratio(U661.softLight, U661.surfaceLight), greaterThan(4.5));
      expect(ratio(U661.softLight, U661.ivory), greaterThan(4.5));
      expect(ratio(U661.inkDark, U661.surfaceDark), greaterThan(12));
      expect(ratio(U661.softDark, U661.surfaceDark), greaterThan(4.5));
      expect(ratio(U661.todoFgLight, U661.todoBgLight), greaterThan(4.5));
      expect(ratio(U661.todoFgDark, U661.todoBgDark), greaterThan(4.5));
    });
  });

  group('composants', () {
    // 662 (Daniel : « titres de boutons JAMAIS coupés ») — un libellé long à
    // 150 dp reste sur UNE ligne, sans débordement ni « … », hauteur intacte.
    testWidgets('libellé long à 150 dp : une seule ligne, aucun débordement (Primary / Secondary)', (tester) async {
      lotdPhone(tester);
      tester.platformDispatcher.textScaleFactorTestValue = 1.3;
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      await tester.pumpWidget(lotdApp(Scaffold(
        body: Center(
          child: SizedBox(
            width: 150,
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              Primary661(key: const Key('p'), label: 'Choisir · 12,00 €', accent: AppColors.ownerAccent, onTap: () {}),
              const SizedBox(height: 8),
              Secondary661(key: const Key('s'), label: 'Proposer un autre prix', onTap: () {}),
            ]),
          ),
        ),
      )));
      await lotdSettle(tester);
      expect(tester.takeException(), isNull);
      for (final k in <String>['p', 's']) {
        final f = find.byKey(Key(k));
        expect(tester.getSize(f).width, lessThanOrEqualTo(150.5));
        expect(tester.getSize(f).height, k == 'p' ? greaterThanOrEqualTo(52) : greaterThanOrEqualTo(48));
        expect(tester.getSize(f).height, lessThan(k == 'p' ? 60 : 56), reason: 'hauteur inchangée $k');
        final RenderParagraph para = tester.renderObject<RenderParagraph>(
            find.descendant(of: f, matching: find.byType(RichText)).first);
        expect(para.didExceedMaxLines, isFalse, reason: k);
        final Text t = tester.widget<Text>(find.descendant(of: f, matching: find.byType(Text)).first);
        expect(t.maxLines, 1, reason: 'une seule ligne ($k)');
        expect(t.softWrap, isFalse, reason: k);
        final Rect r = MatrixUtils.transformRect(para.getTransformTo(null), Offset.zero & para.size);
        final Rect box = tester.getRect(f);
        expect(r.left, greaterThanOrEqualTo(box.left - 0.5), reason: k);
        expect(r.right, lessThanOrEqualTo(box.right + 0.5), reason: k);
      }
    });

    testWidgets('bouton principal : à plat, ≥ 52, appui → action ; désactivé / chargement → rien', (tester) async {
      lotdPhone(tester);
      var n = 0;
      await tester.pumpWidget(lotdApp(Scaffold(
        body: Column(children: [
          Primary661(key: const Key('a'), label: 'Payer', accent: AppColors.ownerAccent, onTap: () => n++),
          const Primary661(key: Key('b'), label: 'Off', accent: AppColors.ownerAccent, onTap: null),
          Primary661(key: const Key('c'), label: 'Load', accent: AppColors.ownerAccent, loading: true, onTap: () => n++),
        ]),
      )));
      await lotdSettle(tester);
      expect(tester.getSize(find.byKey(const Key('a'))).height, greaterThanOrEqualTo(52));
      await tester.tap(find.byKey(const Key('a')));
      await tester.tap(find.byKey(const Key('b')));
      await tester.tap(find.byKey(const Key('c')));
      await lotdSettle(tester);
      expect(n, 1);
      // 667 (maquettes v2 validées par Daniel) — dégradé du profil et ombre
      // douce teintée (avant 667 : à plat).
      final box = tester.widget<AnimatedContainer>(
          find.descendant(of: find.byKey(const Key('a')), matching: find.byType(AnimatedContainer)));
      final deco = box.decoration! as BoxDecoration;
      expect((deco.gradient! as LinearGradient).colors, <Color>[D667.owner.start, D667.owner.end]);
      expect(deco.boxShadow, isNotEmpty);
      // Le libellé reste pendant le chargement.
      expect(find.text('Load'), findsOneWidget);
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });

    testWidgets('total anthracite gras, jamais rouge ; puce choisie = accent', (tester) async {
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(Scaffold(body: Builder(builder: (c) => _board(c)))));
      await lotdSettle(tester);
      final total = tester.widget<Text>(find.text('8,00 €'));
      expect(total.style!.color, U661.inkLight);
      expect(total.style!.fontWeight, FontWeight.w700);
      final sel = tester.widget<Text>(find.descendant(of: find.byKey(const Key('kit_choice_on')), matching: find.text('Promenade')));
      expect(sel.style!.color, AppColors.ownerText); // 666 — accent en texte, plus foncé
      final off = tester.widget<Text>(find.text('Garde'));
      expect(off.style!.color, U661.inkLight);
      expect(tester.takeException(), isNull);
    });

    for (final b in Brightness.values) {
      testWidgets('320 px, texte ×1,5, ${b.name} : rien ne déborde, zones d’appui ≥ 44', (tester) async {
        lotdPhone(tester, width: 320, height: 1400);
        tester.platformDispatcher.textScaleFactorTestValue = 1.5;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        await tester.pumpWidget(lotdApp(
          brightness: b,
          Scaffold(
            body: SingleChildScrollView(
              child: Builder(builder: (c) => Column(children: [
                    _board(c),
                    Padding(
                      padding: const EdgeInsets.all(U661.gutter),
                      child: Primary661(
                        key: const Key('long'),
                        label: 'Zahlungsbestätigung jetzt sicher abschließen · 1.234,56 €',
                        accent: AppColors.walkerAccent,
                        onTap: () {},
                      ),
                    ),
                  ])),
            ),
          ),
        ));
        await lotdSettle(tester);
        expect(tester.takeException(), isNull);
        for (final t in <Type>[Primary661, Secondary661, Choice661, Link661]) {
          for (final e in find.byType(t).evaluate()) {
            final s = (e.renderObject! as RenderBox).size;
            expect(s.height, greaterThanOrEqualTo(44), reason: '$t');
          }
        }
        // Libellé long : entier (passe à la ligne, jamais « … »).
        final RenderParagraph p = tester.renderObject(
            find.descendant(of: find.byKey(const Key('long')), matching: find.byType(RichText)));
        expect(p.didExceedMaxLines, isFalse);
      });
    }
  });

  testWidgets('planche du kit (clair + sombre)', (tester) async {
    lotdPhone(tester, width: 786, height: 900);
    const k = Key('kit_shot');
    await tester.pumpWidget(RepaintBoundary(
      key: k,
      child: lotdApp(Scaffold(
        body: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Expanded(child: Theme(data: ThemeData(brightness: Brightness.light, useMaterial3: true), child: Builder(builder: (c) => _board(c)))),
          Expanded(child: Theme(data: ThemeData(brightness: Brightness.dark, useMaterial3: true), child: Builder(builder: (c) => _board(c)))),
        ]),
      )),
    ));
    await lotdSettle(tester);
    expect(tester.takeException(), isNull);
    await raffine661Shot(tester, find.byKey(k), 'ui661_kit');
  });
}
