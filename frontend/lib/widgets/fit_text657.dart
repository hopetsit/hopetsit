// 657 (07/12/2026 — consigne permanente de Daniel : « aucun texte coupé »).
//
// [FitText657] affiche un texte traduit dans une case de taille imposée
// (tuile de boutique, pastille, onglet) SANS jamais poser « … » : il passe à
// la ligne, puis réduit le corps par petits pas jusqu'à [minScale] pour tenir
// dans la largeur ET la hauteur disponibles. À n'utiliser que là où la case
// est bornée ; ailleurs, un simple Text sans maxLines suffit.
//
// Raccord 657 — PLANCHER DE LISIBILITÉ : le corps ne descend plus sous 78 %
// de la taille demandée ([kFitTextMinScale657], avant : 70 %). Si le texte ne
// tient toujours pas dans la hauteur de la case à 78 %, il s'arrête
// proprement à la fin de la dernière ligne ENTIÈRE qui tient (retour à la
// ligne entre les mots, aucun « … », aucune demi-ligne rognée).
import 'package:flutter/material.dart';

/// Plancher de lisibilité (même valeur que `kOneLineMinScale657`).
const double kFitTextMinScale657 = 0.78;

class FitText657 extends StatelessWidget {
  const FitText657(
    this.text, {
    super.key,
    required this.style,
    this.textAlign,
    this.maxLines,
    this.minScale = kFitTextMinScale657,
  });

  final String text;
  final TextStyle style;
  final TextAlign? textAlign;

  /// Nombre de lignes visé (null = autant que la hauteur le permet).
  final int? maxLines;

  /// Réduction maximale du corps (0,78 = 78 % de la taille demandée).
  final double minScale;

  static bool _fits({
    required String text,
    required TextStyle style,
    required double scale,
    required double maxWidth,
    required double maxHeight,
    required TextScaler textScaler,
    required TextDirection textDirection,
    int? maxLines,
  }) {
    final double base = style.fontSize ?? 14;
    final TextPainter tp = TextPainter(
      text: TextSpan(text: text, style: style.copyWith(fontSize: base * scale)),
      textDirection: textDirection,
      textScaler: textScaler,
      maxLines: maxLines,
    )..layout(maxWidth: maxWidth);
    // Raccord 8 — le plus long mot doit tenir dans la largeur : sinon le
    // moteur de texte le TRANCHE au milieu (« Haustierbetre|uung »).
    final bool fits = !tp.didExceedMaxLines &&
        tp.height <= maxHeight + 0.5 &&
        tp.maxIntrinsicWidth.isFinite &&
        tp.minIntrinsicWidth <= maxWidth;
    tp.dispose();
    return fits;
  }

  /// Largeur du plus long mot de [text] au corps [base] × [scale].
  static double _longestWord(String text, TextStyle style, double scale,
      TextScaler textScaler, TextDirection textDirection) {
    final double base = style.fontSize ?? 14;
    final TextPainter tp = TextPainter(
      text: TextSpan(text: text, style: style.copyWith(fontSize: base * scale)),
      textDirection: textDirection,
      textScaler: textScaler,
    )..layout();
    final double w = tp.minIntrinsicWidth;
    tp.dispose();
    return w;
  }

  /// Plus grand facteur (1 → [minScale]) pour lequel [text] tient dans la
  /// case ; [minScale] si rien ne tient. Public pour les tests.
  static double scaleFor({
    required String text,
    required TextStyle style,
    required double maxWidth,
    required double maxHeight,
    required TextScaler textScaler,
    required TextDirection textDirection,
    int? maxLines,
    double minScale = kFitTextMinScale657,
  }) {
    bool ok(double s) => _fits(
          text: text,
          style: style,
          scale: s,
          maxWidth: maxWidth,
          maxHeight: maxHeight,
          textScaler: textScaler,
          textDirection: textDirection,
          maxLines: maxLines,
        );
    for (double s = 1.0; s > minScale + 0.001; s -= 0.05) {
      if (ok(s)) return s;
    }
    // Un mot SEUL plus large que la case au plancher (mot composé allemand)
    // ne peut être ni coupé ni renvoyé à la ligne sans être tranché : lui
    // seul descend sous le plancher, juste assez pour tenir en entier (même
    // règle que OneLine657).
    final double word =
        _longestWord(text, style, minScale, textScaler, textDirection);
    if (maxWidth > 1 && word.isFinite && word > maxWidth + 0.5) {
      // Jamais sous la moitié de la taille demandée (case dégénérée).
      double s = (minScale * (maxWidth / word) * 0.995).clamp(0.5, minScale);
      // La largeur d'un mot n'est pas exactement proportionnelle au corps
      // (arrondis de la police) : on vérifie, et on resserre par petits pas.
      for (int i = 0; i < 6 && s > 0.5; i++) {
        if (_longestWord(text, style, s, textScaler, textDirection) <=
            maxWidth - 0.25) {
          break;
        }
        s = (s * 0.98).clamp(0.5, minScale);
      }
      return s;
    }
    return minScale;
  }

  /// Au plancher [scale], le texte tient-il ? Sinon, nombre de lignes
  /// ENTIÈRES qui tiennent dans [maxHeight] (au moins 1) : c'est là que le
  /// texte s'arrête. null = tout tient (ou hauteur libre). Public pour les
  /// tests.
  static int? wholeLinesFor({
    required String text,
    required TextStyle style,
    required double scale,
    required double maxWidth,
    required double maxHeight,
    required TextScaler textScaler,
    required TextDirection textDirection,
  }) {
    if (!maxHeight.isFinite) return null;
    final double base = style.fontSize ?? 14;
    final TextPainter tp = TextPainter(
      text: TextSpan(text: text, style: style.copyWith(fontSize: base * scale)),
      textDirection: textDirection,
      textScaler: textScaler,
    )..layout(maxWidth: maxWidth);
    int? keep;
    if (tp.height > maxHeight + 0.5) {
      double used = 0;
      int n = 0;
      for (final LineMetrics m in tp.computeLineMetrics()) {
        if (used + m.height > maxHeight + 0.5) break;
        used += m.height;
        n++;
      }
      keep = n < 1 ? 1 : n;
    }
    tp.dispose();
    return keep;
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints c) {
        final double maxW = c.maxWidth;
        if (!maxW.isFinite) {
          return Text(text, style: style, textAlign: textAlign);
        }
        final TextScaler scaler = MediaQuery.textScalerOf(context);
        final TextDirection dir = Directionality.of(context);
        // Mesure avec la police RÉELLEMENT affichée : le style de l'écran
        // complété par celui du thème (police Inter de l'app), comme le fait
        // `Text` — sinon la mesure part avec la police du système, plus
        // étroite, et le texte affiché dépasse de la case.
        TextStyle measured = DefaultTextStyle.of(context).style.merge(style);
        // « Texte en gras » (accessibilité iOS) : `Text` épaissit le corps,
        // la mesure doit le faire aussi (texte plus large).
        if (MediaQuery.boldTextOf(context)) {
          measured =
              measured.merge(const TextStyle(fontWeight: FontWeight.bold));
        }
        final double s = scaleFor(
          text: text,
          style: measured,
          maxWidth: maxW,
          maxHeight: c.maxHeight,
          textScaler: scaler,
          textDirection: dir,
          maxLines: maxLines,
          minScale: minScale,
        );
        // Plancher atteint et la case est trop basse : arrêt à la fin de la
        // dernière ligne entière (jamais de « … », jamais de demi-ligne).
        final int? keep = s > minScale + 0.001
            ? null
            : wholeLinesFor(
                text: text,
                style: measured,
                scale: s,
                maxWidth: maxW,
                maxHeight: c.maxHeight,
                textScaler: scaler,
                textDirection: dir,
              );
        return Text(
          text,
          textAlign: textAlign,
          softWrap: true,
          maxLines: keep,
          overflow: keep == null ? null : TextOverflow.clip,
          style: style.copyWith(fontSize: (measured.fontSize ?? 14) * s),
        );
      },
    );
  }
}
