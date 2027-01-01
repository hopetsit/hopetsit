// 677 — un texte qui porte un morceau INSÉCABLE : un lieu (« Garde · chez le gardien », utils/care677.dart) ou une plage de
// dates (« 8 → 11 janv. », `dateRange651`). Le morceau passe ENTIER à la ligne. S'il est plus large que sa boîte à lui seul
// (petit écran, texte agrandi), Flutter le couperait au milieu d'un mot (« proprieta / rio ») ; alors :
//   · une plage de dates rétrécit, jamais coupée (Daniel, 01/01/2027) ;
//   · un lieu reprend des espaces ordinaires : une coupure entre deux mots.
import 'package:flutter/material.dart';
import 'package:hopetsit/utils/slot663.dart' show kBreak663, kJoin663, kNbsp663;

class CareText677 extends StatelessWidget {
  const CareText677(this.text, {super.key, required this.style, this.textAlign, this.maxLines, this.overflow, this.textKey});
  final String text;
  final TextStyle style;
  final TextAlign? textAlign;
  final int? maxLines;
  final TextOverflow? overflow;

  /// Clé du `Text` lui-même.
  final Key? textKey;

  /// Ce texte porte-t-il un morceau insécable ?
  static bool glued(String s) => s.contains(kNbsp663) || s.contains(kJoin663);

  static String _loose(String s) => s.replaceAll(kNbsp663, ' ').replaceAll(kJoin663, '');

  /// Le texte et l'échelle de police à montrer dans [width].
  static (String, double) fit(BuildContext context, String text, TextStyle style, double width) {
    if (!width.isFinite || width <= 0) return (text, 1);
    final TextStyle full = DefaultTextStyle.of(context).style.merge(style);
    double scale = 1;
    final String out = text.splitMapJoin(RegExp('[ \n$kBreak663]'), onNonMatch: (String part) {
      if (!glued(part)) return part;
      if (_width(context, part, full, 1) <= width) return part;
      if (!part.contains('→')) return _loose(part);
      // L'espacement des lettres ne suit pas la taille : on mesure, on ne calcule pas.
      while (scale > 0.5 && _width(context, part, full, scale) > width) {
        scale -= 0.02;
      }
      return part;
    });
    return (out, scale);
  }

  static double _width(BuildContext context, String part, TextStyle full, double k) {
    final TextPainter p = TextPainter(
      text: TextSpan(text: part, style: full.copyWith(fontSize: (full.fontSize ?? 14) * k)),
      maxLines: 1,
      textDirection: Directionality.of(context),
      textScaler: MediaQuery.textScalerOf(context),
    )..layout();
    final double w = p.width;
    p.dispose();
    return w;
  }

  @override
  Widget build(BuildContext context) {
    Widget show(String s, double k) => Text(
          s,
          key: textKey,
          style: k == 1 ? style : style.copyWith(fontSize: (style.fontSize ?? DefaultTextStyle.of(context).style.fontSize ?? 14) * k),
          textAlign: textAlign,
          maxLines: maxLines,
          overflow: overflow,
        );
    if (!glued(text)) return show(text, 1);
    return LayoutBuilder(builder: (BuildContext context, BoxConstraints box) {
      final (String s, double k) = fit(context, text, style, box.maxWidth);
      return show(s, k);
    });
  }
}
