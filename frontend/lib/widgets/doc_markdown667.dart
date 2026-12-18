// 667 (essai Android, capture p_149) — les Conditions d'utilisation et la
// Politique de confidentialité sont écrites en Markdown simple ; l'écran
// montrait les « # », « ## » et « ** » tels quels.
//
// Ici, SANS paquet : un petit lecteur pur (testé dans
// test/doc_markdown667_test.dart) et son affichage.
//   « # »  et « ## » (« ### ») → titres Poppins gras, deux tailles ;
//   « **gras** »               → gras dans la phrase (non fermé : laissé tel quel) ;
//   « - » ou « * »             → liste à puce ;
//   ligne vide                 → espace entre paragraphes ;
//   tableau « | a | b | »      → une ligne « a · b » (l'en-tête en gras) ;
//   le reste                   → tel quel.
// Le texte reste sélectionnable (SelectionArea).
import 'package:flutter/material.dart';

import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show pop667, inter667;

enum DocKind667 { title, subtitle, paragraph, bullet, gap }

/// Un morceau de phrase, gras ou non.
class DocSpan667 {
  const DocSpan667(this.text, {this.bold = false});
  final String text;
  final bool bold;

  @override
  bool operator ==(Object other) =>
      other is DocSpan667 && other.text == text && other.bold == bold;

  @override
  int get hashCode => Object.hash(text, bold);

  @override
  String toString() => bold ? '**$text**' : text;
}

/// Un bloc du document : un titre, un paragraphe, une puce ou un espace.
class DocBlock667 {
  const DocBlock667(this.kind, [this.spans = const <DocSpan667>[]]);
  final DocKind667 kind;
  final List<DocSpan667> spans;

  /// Le texte sans mise en forme.
  String get plain => spans.map((DocSpan667 s) => s.text).join();

  @override
  String toString() => '$kind($spans)';
}

/// « **gras** » au milieu d'une phrase. Un « ** » sans fermeture reste tel quel.
List<DocSpan667> parseDocInline667(String line) {
  final List<DocSpan667> out = <DocSpan667>[];
  int i = 0;
  final StringBuffer plain = StringBuffer();
  while (i < line.length) {
    final int open = line.indexOf('**', i);
    if (open < 0) break;
    final int close = line.indexOf('**', open + 2);
    if (close < 0 || close == open + 2) break;
    plain.write(line.substring(i, open));
    if (plain.isNotEmpty) {
      out.add(DocSpan667(plain.toString()));
      plain.clear();
    }
    out.add(DocSpan667(line.substring(open + 2, close), bold: true));
    i = close + 2;
  }
  plain.write(line.substring(i));
  if (plain.isNotEmpty) out.add(DocSpan667(plain.toString()));
  return out;
}

final RegExp _tableSep667 = RegExp(r'^\|?[\s:\-|]+\|?$');

List<String> _cells667(String row) {
  String r = row.trim();
  if (r.startsWith('|')) r = r.substring(1);
  if (r.endsWith('|')) r = r.substring(0, r.length - 1);
  return r.split('|').map((String c) => c.trim()).where((String c) => c.isNotEmpty).toList();
}

/// Lecteur pur : le texte Markdown devient une liste de blocs.
List<DocBlock667> parseDocMarkdown667(String text) {
  final List<DocBlock667> out = <DocBlock667>[];
  final List<String> lines = text.replaceAll('\r\n', '\n').split('\n');

  void gap() {
    if (out.isNotEmpty && out.last.kind != DocKind667.gap) {
      out.add(const DocBlock667(DocKind667.gap));
    }
  }

  for (int n = 0; n < lines.length; n++) {
    final String raw = lines[n];
    final String line = raw.trim();
    if (line.isEmpty) {
      gap();
      continue;
    }
    if (line.startsWith('# ')) {
      out.add(DocBlock667(DocKind667.title, parseDocInline667(line.substring(2).trim())));
      continue;
    }
    final Match? h = RegExp(r'^#{2,6} ').firstMatch(line);
    if (h != null) {
      out.add(DocBlock667(DocKind667.subtitle, parseDocInline667(line.substring(h.end).trim())));
      continue;
    }
    if (line.startsWith('- ') || line.startsWith('* ')) {
      out.add(DocBlock667(DocKind667.bullet, parseDocInline667(line.substring(2).trim())));
      continue;
    }
    if (line.startsWith('|') && line.endsWith('|') && line.length > 1) {
      if (_tableSep667.hasMatch(line) && line.contains('-')) continue;
      final String next = n + 1 < lines.length ? lines[n + 1].trim() : '';
      final bool header = next.startsWith('|') && _tableSep667.hasMatch(next) && next.contains('-');
      final String joined = _cells667(line).join(' · ');
      out.add(DocBlock667(
        DocKind667.paragraph,
        header ? <DocSpan667>[DocSpan667(joined, bold: true)] : parseDocInline667(joined),
      ));
      continue;
    }
    out.add(DocBlock667(DocKind667.paragraph, parseDocInline667(line)));
  }
  while (out.isNotEmpty && out.last.kind == DocKind667.gap) {
    out.removeLast();
  }
  return out;
}

/// Affichage du document, dans la carte de l'écran. [accent] : couleur du rôle
/// (puces).
class DocMarkdown667 extends StatelessWidget {
  const DocMarkdown667({super.key, required this.text, required this.accent});

  final String text;
  final Color accent;

  @override
  Widget build(BuildContext context) {
    final Color ink = D667.ink(context);
    final TextStyle body = inter667(size: 14, color: ink, height: 1.5);
    final List<DocBlock667> blocks = parseDocMarkdown667(text);

    TextSpan rich(List<DocSpan667> spans, TextStyle base) => TextSpan(
          style: base,
          children: <InlineSpan>[
            for (final DocSpan667 s in spans)
              TextSpan(
                text: s.text,
                style: s.bold ? const TextStyle(fontWeight: FontWeight.w700) : null,
              ),
          ],
        );

    final List<Widget> children = <Widget>[];
    for (int i = 0; i < blocks.length; i++) {
      final DocBlock667 b = blocks[i];
      switch (b.kind) {
        case DocKind667.gap:
          children.add(const SizedBox(height: 10));
        case DocKind667.title:
          children.add(Padding(
            padding: EdgeInsets.only(top: i == 0 ? 0 : 8, bottom: 2),
            child: Text.rich(rich(b.spans, pop667(size: 20, weight: FontWeight.w700, color: ink))),
          ));
        case DocKind667.subtitle:
          children.add(Padding(
            padding: const EdgeInsets.only(top: 6, bottom: 2),
            child: Text.rich(rich(b.spans, pop667(size: 16, weight: FontWeight.w700, color: ink))),
          ));
        case DocKind667.bullet:
          children.add(Padding(
            padding: const EdgeInsets.only(left: 4, top: 2, bottom: 2),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Padding(
                  padding: const EdgeInsets.only(top: 8, right: 10),
                  child: Container(
                    width: 6,
                    height: 6,
                    decoration: BoxDecoration(
                      color: D667.accent(context, accent),
                      shape: BoxShape.circle,
                    ),
                  ),
                ),
                Expanded(child: Text.rich(rich(b.spans, body))),
              ],
            ),
          ));
        case DocKind667.paragraph:
          children.add(Text.rich(rich(b.spans, body)));
      }
    }
    return SelectionArea(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: children,
      ),
    );
  }
}
