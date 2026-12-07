// 657 (07/12/2026 — consigne permanente de Daniel : « aucun texte coupé »).
//
// [OneLine657] remplace « maxLines: 1 + overflow: ellipsis » sur les textes
// qui viennent d'une traduction (titres, boutons, pastilles, prix, onglets) :
// le texte reste sur UNE ligne, à sa taille normale quand il tient, et se
// réduit quand il ne tient pas — il n'est jamais coupé par « … ».
//
// Raccord 657 — PLANCHER DE LISIBILITÉ. La réduction s'arrête à 78 % de la
// taille demandée ([kOneLineMinScale657]) : un libellé allemand ou polonais
// ne finit plus en caractères minuscules. Quand le texte ne tient pas sur une
// ligne à 78 % :
//   1. il passe sur DEUX lignes si la case le permet (hauteur libre, ou
//      assez haute pour deux lignes), à la plus grande taille qui tient
//      (souvent la taille normale) ;
//   2. sinon il reste sur une ligne à 78 % et s'arrête proprement à la fin
//      du dernier mot qui tient : jamais de « … », jamais de mot tranché ;
//   3. un mot SEUL plus large que la case à 78 % (mot composé allemand,
//      compteur « 9+ ») ne peut être ni coupé ni renvoyé à la ligne sans
//      être tranché : lui seul descend sous le plancher, juste assez pour
//      tenir en entier (c'est le comportement d'avant, limité à ce cas).
// Tant que le texte tient à 78 % ou plus, le rendu est EXACTEMENT celui d'un
// `FittedBox(fit: BoxFit.scaleDown)` (le comportement d'avant).
//
// Les noms propres saisis par les utilisateurs (prénom, ville, race, message)
// gardent, eux, leur « … » : on ne les passe pas par ici.
import 'dart:math' as math;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

/// Plancher de lisibilité : un texte n'est jamais réduit sous 78 % de la
/// taille demandée par l'écran.
const double kOneLineMinScale657 = 0.78;

/// Ce que [OneLine657] a dû faire pour afficher son texte.
enum OneLineMode657 {
  /// Une ligne, taille normale ou réduite sans passer sous le plancher.
  fit,

  /// Deux lignes (la case le permet).
  twoLines,

  /// Une ligne au plancher, arrêtée à la fin d'un mot.
  cut,
}

class OneLine657 extends SingleChildRenderObjectWidget {
  const OneLine657({
    super.key,
    required Widget super.child,
    this.alignment = AlignmentDirectional.centerStart,
    this.allowTwoLines = true,
  });

  /// Où se place le texte quand la case est plus large que lui.
  final AlignmentGeometry alignment;

  /// Faux : jamais deux lignes (case de hauteur fixe que la mise en page ne
  /// dit pas à ce widget, par exemple une colonne dans une tuile) — sous le
  /// plancher, le texte reste sur une ligne et s'arrête en fin de mot.
  final bool allowTwoLines;

  @override
  RenderOneLine657 createRenderObject(BuildContext context) {
    return RenderOneLine657(
      alignment: alignment,
      textDirection: Directionality.maybeOf(context),
      allowTwoLines: allowTwoLines,
    );
  }

  @override
  void updateRenderObject(
      BuildContext context, RenderOneLine657 renderObject) {
    renderObject
      ..alignment = alignment
      ..textDirection = Directionality.maybeOf(context)
      ..allowTwoLines = allowTwoLines;
  }
}

/// Rendu de [OneLine657] : un `FittedBox.scaleDown` avec un plancher.
///
/// Sous le plancher, il règle lui-même le texte qu'il contient (nombre de
/// lignes, retour à la ligne, pas de « … ») : l'arbre des widgets ne change
/// pas — un seul `Text`, ses clés et sa sémantique restent en place.
class RenderOneLine657 extends RenderFittedBox {
  RenderOneLine657({
    required super.alignment,
    super.textDirection,
    double minScale = kOneLineMinScale657,
    bool allowTwoLines = true,
  })  : _minScale = minScale,
        _allowTwoLines = allowTwoLines,
        super(fit: BoxFit.scaleDown);

  final double _minScale;

  bool _allowTwoLines;
  bool get allowTwoLines => _allowTwoLines;
  set allowTwoLines(bool value) {
    if (_allowTwoLines == value) return;
    _allowTwoLines = value;
    markNeedsLayout();
  }

  OneLineMode657 _mode = OneLineMode657.fit;
  double _shownScale = 1.0;
  bool _truncated = false;

  /// Ce que le dernier calcul a retenu (tests et contrôle à l'écran).
  OneLineMode657 get mode => _mode;

  /// Taille réellement affichée / taille demandée (1.0 = taille normale).
  double get shownScale => _shownScale;

  /// Vrai si une partie du texte n'est pas affichée (arrêt en fin de mot).
  bool get truncated => _truncated;

  // ── Réglage du texte contenu (sous le plancher seulement) ───────────────
  RenderParagraph? _heldPara;
  int? _heldOrig;
  int? _heldMine;
  // Raccord 8 — réglages d'origine complets : rendus tels quels quand le
  // texte tient de nouveau sur une ligne.
  bool _heldSoftWrap = true;
  TextOverflow _heldOverflow = TextOverflow.clip;

  /// Le texte porté par ce widget, si on peut le régler sans risque. Rien
  /// (comportement d'avant) quand une autre boîte entre les deux change
  /// l'échelle ou borne la largeur : la mesure « taille naturelle » ne
  /// serait plus celle du texte (réductions empilées sous le plancher).
  static RenderParagraph? _paragraphOf(RenderObject? r) {
    RenderObject? o = r;
    for (int i = 0; i < 8 && o != null; i++) {
      if (o is RenderParagraph) return o;
      if (o is RenderFittedBox ||
          o is RenderTransform ||
          o is RenderRotatedBox ||
          o is RenderAspectRatio ||
          o is RenderConstrainedOverflowBox ||
          o is RenderSizedOverflowBox ||
          o is RenderFractionallySizedOverflowBox ||
          (o is RenderConstrainedBox &&
              o.additionalConstraints.hasBoundedWidth) ||
          (o is RenderLimitedBox && o.maxWidth.isFinite)) {
        return null;
      }
      if (o is RenderObjectWithChildMixin<RenderBox>) {
        o = o.child;
      } else {
        return null;
      }
    }
    return null;
  }

  /// Impose [lines] ligne(s), le retour à la ligne entre les mots et aucun
  /// « … ». Les réglages d'un descendant ne se changent pendant la mise en
  /// page que dans [invokeLayoutCallback] (même voie que `LayoutBuilder`).
  void _force(RenderParagraph p, int lines) {
    if (p.maxLines == lines &&
        p.softWrap &&
        p.overflow == TextOverflow.clip) {
      if (identical(_heldPara, p)) _heldMine = lines;
      return;
    }
    invokeLayoutCallback<BoxConstraints>((BoxConstraints _) {
      // Valeur du widget : celle d'avant notre premier réglage, ou celle
      // qu'une reconstruction vient de reposer.
      if (!identical(_heldPara, p) || p.maxLines != _heldMine) {
        _heldPara = p;
        _heldOrig = p.maxLines;
        _heldSoftWrap = p.softWrap;
        _heldOverflow = p.overflow;
      }
      p.maxLines = lines;
      _heldMine = lines;
      p.softWrap = true;
      p.overflow = TextOverflow.clip;
    });
  }

  /// Le texte tient de nouveau sur une ligne : il retrouve le nombre de
  /// lignes voulu par son widget. Rend vrai s'il a fallu le changer.
  bool _release(RenderParagraph? p) {
    final RenderParagraph? held = _heldPara;
    if (held == null) return false;
    bool changed = false;
    // Toujours nos réglages (une reconstruction du `Text` les a sinon déjà
    // remplacés par les siens) : on rend les trois valeurs du widget.
    if (identical(held, p) &&
        p!.maxLines == _heldMine &&
        (p.maxLines != _heldOrig ||
            p.softWrap != _heldSoftWrap ||
            p.overflow != _heldOverflow)) {
      final int? orig = _heldOrig;
      final bool wrap = _heldSoftWrap;
      final TextOverflow over = _heldOverflow;
      invokeLayoutCallback<BoxConstraints>((BoxConstraints _) {
        p.maxLines = orig;
        p.softWrap = wrap;
        p.overflow = over;
      });
      changed = true;
    }
    _heldPara = null;
    _heldOrig = null;
    _heldMine = null;
    return changed;
  }

  double _scaleOf(Size natural) {
    if (natural.isEmpty || size.isEmpty) return 1.0;
    final double s = math.min(
      size.width / natural.width,
      size.height / natural.height,
    );
    return s > 1.0 ? 1.0 : s;
  }

  @override
  void performLayout() {
    // 1. Comme avant : l'enfant sur une ligne, à sa taille naturelle, réduit
    //    pour tenir (FittedBox.scaleDown).
    super.performLayout();
    _mode = OneLineMode657.fit;
    _truncated = false;
    _shownScale = 1.0;
    final RenderBox? c = child;
    if (c == null) return;
    final RenderParagraph? p = _paragraphOf(c);
    final BoxConstraints k = constraints;
    Size natural = c.size;
    final double w = k.maxWidth;
    final bool under = p != null &&
        !natural.isEmpty &&
        w.isFinite &&
        w > 0 &&
        // la largeur demande moins que le plancher…
        w / natural.width < _minScale - 0.0005 &&
        // …et ce n'est pas la hauteur qui l'impose déjà (case très basse :
        // rien à gagner, on garde la réduction d'avant).
        (!k.maxHeight.isFinite || k.maxHeight / natural.height >= _minScale);
    if (!under) {
      // Tient à 78 % ou plus (ou pas un texte) : rendu d'avant, inchangé.
      if (_release(p)) {
        super.performLayout();
        natural = c.size;
      }
      _shownScale = _scaleOf(natural);
      return;
    }

    // 2. Sous le plancher. Deux lignes d'abord (la mesure du plus long mot
    //    n'est juste que si le texte a droit à plus d'une ligne).
    _force(p, 2);
    final double lineH = natural.height;
    final double word = p.getMinIntrinsicWidth(double.infinity);
    double floor = _minScale;
    // Largeur utile d'une ligne pour le plus long mot (marge d'arrondi).
    final double capWord =
        (word.isFinite && word > 0) ? (w / word) * 0.995 : double.infinity;
    if (capWord < floor) {
      // Un mot plus large que la case à 78 % : ni coupé ni tranché, il
      // descend juste assez pour tenir en entier.
      floor = capWord;
    }
    final double capHeight = !_allowTwoLines
        ? 0.0
        : k.maxHeight.isFinite
            ? (k.maxHeight + 0.5) / (2 * lineH)
            : double.infinity;
    final double top = math.min(1.0, math.min(capWord, capHeight));
    if (top >= floor - 0.0005) {
      // Plus grande taille pour laquelle tout le texte tient sur 2 lignes.
      double s = math.max(floor, math.min(top, 2 * w / natural.width));
      for (int guard = 0; guard < 12; guard++) {
        c.layout(BoxConstraints(maxWidth: w / s), parentUsesSize: true);
        if (!p.didExceedMaxLines || s <= floor + 0.0005) break;
        s = math.max(floor, s - 0.04);
      }
      // Un mot seul : il tient sur une ligne, à sa taille réduite.
      _mode = c.size.height > lineH * 1.5
          ? OneLineMode657.twoLines
          : OneLineMode657.fit;
      _shownScale = s;
      _truncated = p.didExceedMaxLines;
      size = k.constrain(Size(w, c.size.height * s));
      return;
    }

    // 3. Pas la place pour deux lignes : une ligne au plancher, arrêtée à
    //    la fin du dernier mot qui tient (sans « … »).
    _force(p, 1);
    c.layout(BoxConstraints(maxWidth: w / floor), parentUsesSize: true);
    _mode = OneLineMode657.cut;
    _shownScale = floor;
    _truncated = p.didExceedMaxLines;
    size = k.constrain(Size(w, c.size.height * floor));
  }

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(EnumProperty<OneLineMode657>('mode657', _mode))
      ..add(DoubleProperty('shownScale657', _shownScale))
      ..add(FlagProperty('truncated657',
          value: _truncated, ifTrue: 'arrêté en fin de mot'));
  }
}
