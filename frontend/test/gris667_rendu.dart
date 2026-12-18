// 667 (ZOE, 15/12/2026) — TROU du garde-fou « zéro gris » comblé.
//
// `zero_gris662_test.dart` lit le CODE : il attrape un hexadécimal terne ou un
// `Colors.grey`, mais pas une couleur vive posée en TRANSPARENCE sur un fond
// d'une autre teinte (encart « Présentation » de la fiche animal : bleu du
// chat à 7 % sur la carte rosée du propriétaire = #F0F0F2 mesuré par PAM).
// Aucune ligne de code n'est grise ; c'est le MÉLANGE qui l'est.
//
// Ce module regarde l'écran RENDU : pour chaque aplat peint (Container /
// DecoratedBox / ColoredBox / Material), il compose sa couleur sur les aplats
// qui sont dessous, jusqu'au premier opaque, puis applique la règle chiffrée
// du 11/12 (`isTerne662`). Réutilisable sur n'importe quel écran.
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';

import 'zero_gris662_test.dart' show isTerne662;

/// Un aplat terne trouvé à l'écran.
class AplatTerne667 {
  AplatTerne667(this.color, this.size, this.where);
  final Color color;
  final Size size;
  final String where;
  @override
  String toString() =>
      '#${(color.toARGB32() & 0xFFFFFF).toRadixString(16).padLeft(6, '0').toUpperCase()} '
      '(${size.width.round()}×${size.height.round()}) $where';
}

Color? _fillOf(Element e) {
  final Widget w = e.widget;
  if (w is ColoredBox) return w.color;
  final RenderObject? ro = e.renderObject;
  if (ro is RenderDecoratedBox && ro.position == DecorationPosition.background) {
    final Decoration d = ro.decoration;
    if (d is BoxDecoration && d.gradient == null && d.image == null) return d.color;
  }
  if (ro is RenderPhysicalModel) return ro.color;
  if (ro is RenderPhysicalShape) return ro.color;
  return null;
}

/// Aplats ternes de l'écran affiché. [base] : ce qui est sous tout (fond de
/// page) quand aucun aplat opaque n'est trouvé. [minSide] : ignore les traits
/// et les pastilles de moins de [minSide] px (bordures, séparateurs).
List<AplatTerne667> aplatsTernes667(WidgetTester tester,
    {required Color base, double minSide = 12}) {
  final Map<RenderObject, Color> fills = <RenderObject, Color>{};
  final Map<RenderObject, String> names = <RenderObject, String>{};
  for (final Element e in tester.allElements) {
    final Color? c = _fillOf(e);
    final RenderObject? ro = e.renderObject;
    if (c == null || ro == null || c.a == 0) continue;
    // ColoredBox : le RenderObject est le sien ; on garde la 1re couleur vue.
    fills.putIfAbsent(ro, () => c);
    names.putIfAbsent(ro, () => e.widget.runtimeType.toString());
  }
  final List<AplatTerne667> out = <AplatTerne667>[];
  for (final MapEntry<RenderObject, Color> f in fills.entries) {
    final RenderObject ro = f.key;
    if (ro is! RenderBox || !ro.hasSize || !ro.attached) continue;
    final Size size = ro.size;
    if (size.width < minSide || size.height < minSide) continue;
    // Pile des aplats, du plus proche au plus lointain, jusqu'au 1er opaque.
    final List<Color> stack = <Color>[f.value];
    RenderObject? p = ro.parent;
    while (stack.last.a < 1 && p != null) {
      final Color? under = fills[p];
      if (under != null && under.a > 0) stack.add(under);
      p = p.parent;
    }
    Color comp = stack.last.a < 1 ? Color.alphaBlend(stack.last, base) : stack.last;
    for (int i = stack.length - 2; i >= 0; i--) {
      comp = Color.alphaBlend(stack[i], comp);
    }
    if (isTerne662(comp.withValues(alpha: 1).toARGB32())) {
      out.add(AplatTerne667(comp, size, names[ro] ?? ''));
    }
  }
  return out;
}
