// 667 — Conditions d'utilisation et confidentialité : le Markdown simple est
// mis en forme (capture p_149), sans paquet. Lecteur pur + rendu.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/data/static/privacy_policy.dart';
import 'package:hopetsit/data/static/terms_of_service.dart';
import 'package:hopetsit/widgets/doc_markdown667.dart';

void main() {
  group('parseDocInline667', () {
    test('gras au milieu d’une phrase', () {
      expect(parseDocInline667('Opéré par **CARDELLI HERMANOS LIMITED** (Hong Kong).'), const <DocSpan667>[
        DocSpan667('Opéré par '),
        DocSpan667('CARDELLI HERMANOS LIMITED', bold: true),
        DocSpan667(' (Hong Kong).'),
      ]);
    });
    test('deux gras, et un gras non fermé laissé tel quel', () {
      expect(parseDocInline667('**A** et **B** puis **C'), const <DocSpan667>[
        DocSpan667('A', bold: true),
        DocSpan667(' et '),
        DocSpan667('B', bold: true),
        DocSpan667(' puis **C'),
      ]);
      expect(parseDocInline667('rien **ici'), const <DocSpan667>[DocSpan667('rien **ici')]);
    });
    test('texte sans Markdown : inchangé', () {
      expect(parseDocInline667('Bonjour, voici le texte.'), const <DocSpan667>[DocSpan667('Bonjour, voici le texte.')]);
    });
  });

  group('parseDocMarkdown667', () {
    test('titres, paragraphe, liste, espaces', () {
      final blocks = parseDocMarkdown667('# Titre\n\nVersion 2.5\n\n## 1. Préambule\n\nLes **règles** :\n\n- un;\n- deux **gras**\n\n\nFin.');
      expect(blocks.map((b) => b.kind).toList(), <DocKind667>[
        DocKind667.title,
        DocKind667.gap,
        DocKind667.paragraph,
        DocKind667.gap,
        DocKind667.subtitle,
        DocKind667.gap,
        DocKind667.paragraph,
        DocKind667.gap,
        DocKind667.bullet,
        DocKind667.bullet,
        DocKind667.gap,
        DocKind667.paragraph,
      ]);
      expect(blocks.first.plain, 'Titre');
      expect(blocks[4].plain, '1. Préambule');
      expect(blocks[6].spans[1], const DocSpan667('règles', bold: true));
      expect(blocks[9].spans.last, const DocSpan667('gras', bold: true));
    });
    test('texte sans Markdown : un paragraphe par ligne, rien ne change', () {
      final blocks = parseDocMarkdown667('Ligne une.\nLigne deux.');
      expect(blocks.map((b) => b.plain).toList(), <String>['Ligne une.', 'Ligne deux.']);
      expect(blocks.every((b) => b.kind == DocKind667.paragraph), isTrue);
    });
    test('tableau : séparateur retiré, en-tête en gras', () {
      final blocks = parseDocMarkdown667('| But | Base |\n|---|---|\n| Compte | Contrat |');
      expect(blocks.length, 2);
      expect(blocks[0].spans.single, const DocSpan667('But · Base', bold: true));
      expect(blocks[1].plain, 'Compte · Contrat');
    });
    test('les vrais textes (CGU et confidentialité, 6 langues) : plus aucun « # » ni « ** » à l’écran', () {
      for (final lang in <String>['fr', 'en', 'es', 'de', 'it', 'pt']) {
        for (final text in <String>[termsOfServiceForLocale(lang), privacyPolicyForLocale(lang)]) {
          final blocks = parseDocMarkdown667(text);
          expect(blocks.where((b) => b.kind == DocKind667.title), isNotEmpty, reason: lang);
          for (final b in blocks) {
            expect(b.plain.startsWith('#'), isFalse, reason: '$lang ${b.plain}');
            expect(b.plain.contains('**'), isFalse, reason: '$lang ${b.plain}');
          }
        }
      }
    });
  });

  testWidgets('rendu : titres en gras, texte sélectionnable, puce', (tester) async {
    await tester.pumpWidget(const MaterialApp(
      home: Scaffold(
        body: SingleChildScrollView(
          child: DocMarkdown667(text: '# Titre\n\n## Sous-titre\n\nUn **mot** fort.\n\n- puce', accent: Color(0xFF2B6AFD)),
        ),
      ),
    ));
    await tester.pumpAndSettle();
    expect(find.byType(SelectionArea), findsOneWidget);
    expect(find.text('Titre', findRichText: true), findsOneWidget);
    expect(find.text('Sous-titre', findRichText: true), findsOneWidget);
    expect(find.text('Un mot fort.', findRichText: true), findsOneWidget);
    expect(find.textContaining('#', findRichText: true), findsNothing);
    expect(find.textContaining('**', findRichText: true), findsNothing);
    TextStyle styleOf(String text) {
      final Text t = tester.widget<Text>(find.byWidgetPredicate(
          (w) => w is Text && w.textSpan != null && w.textSpan!.toPlainText() == text));
      return t.textSpan!.style!;
    }
    final TextStyle title = styleOf('Titre');
    final TextStyle sub = styleOf('Sous-titre');
    expect(title.fontWeight, FontWeight.w700);
    expect(title.fontFamily, contains('Poppins'));
    expect(sub.fontWeight, FontWeight.w700);
    expect(sub.fontSize! < title.fontSize!, isTrue);
    expect(styleOf('Un mot fort.').fontFamily, contains('Inter'));
  });
}
