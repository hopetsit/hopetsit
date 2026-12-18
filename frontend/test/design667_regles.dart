// 667 (PAM, 17/12/2026) — règles de Daniel lues sur l'écran RENDU :
// textes lisibles (4,5 sur leur fond réel). Les aplats ternes sont lus par
// `gris667_rendu.dart`. Un texte posé sur un dégradé ou une image est ignoré
// ici (bouton plein, bandeau photo) : sa couleur est fixée par le kit.
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';

double contraste667(Color a, Color b) {
  final double la = a.computeLuminance(), lb = b.computeLuminance();
  return (math.max(la, lb) + 0.05) / (math.min(la, lb) + 0.05);
}

/// Fond plein sous [e] ; null si un dégradé ou une image est dessous.
Color? _fond(Element e, Color base) {
  final List<Color> stack = <Color>[];
  bool flou = false;
  RenderObject? ro = e.renderObject;
  // Le premier parent peint est le bon : on remonte l'arbre de rendu.
  for (RenderObject? p = ro?.parent; p != null; p = p.parent) {
    Color? c;
    if (p is RenderDecoratedBox && p.position == DecorationPosition.background) {
      final Decoration d = p.decoration;
      if (d is BoxDecoration) {
        if (d.gradient != null || d.image != null) {
          flou = true;
          break;
        }
        c = d.color;
      }
    } else if (p is RenderPhysicalModel) {
      c = p.color;
    } else if (p is RenderPhysicalShape) {
      c = p.color;
    } else if (p.runtimeType.toString() == '_RenderColoredBox') {
      c = (p as dynamic).color as Color?;
    }
    if (c == null || c.a == 0) continue;
    stack.add(c);
    if (c.a == 1) break;
  }
  if (flou) return null;
  Color comp = base;
  for (final Color c in stack.reversed) {
    comp = Color.alphaBlend(c, comp);
  }
  return comp;
}

/// Textes visibles sous 4,5 (3 pour un grand texte gras), avec leur ratio.
List<String> textesPeuLisibles667(WidgetTester t, {required Color base}) {
  final Size screen = t.view.physicalSize / t.view.devicePixelRatio;
  final Set<String> out = <String>{};
  for (final Element e in find.byType(RichText).evaluate()) {
    final RenderObject? ro = e.renderObject;
    if (ro is! RenderParagraph || !ro.hasSize || ro.size.isEmpty) continue;
    final Offset o = ro.localToGlobal(Offset.zero);
    if (o.dy > screen.height || o.dy + ro.size.height < 0) continue;
    final InlineSpan s = ro.text;
    final String txt = s.toPlainText().trim();
    if (txt.isEmpty) continue;
    final TextStyle? st = s is TextSpan
        ? (s.text == null && (s.children ?? const <InlineSpan>[]).isNotEmpty ? s.children!.first.style ?? s.style : s.style)
        : s.style;
    final Color? c = st?.color;
    if (c == null || (st?.fontFamily ?? '').contains('MaterialIcons')) continue;
    final Color? bg = _fond(e, base);
    if (bg == null) continue;
    final double r = contraste667(Color.alphaBlend(c, bg), bg);
    final double size = st?.fontSize ?? 14;
    final bool big = size >= 18.6 && (st?.fontWeight ?? FontWeight.w400).value >= 700;
    if (r < (big ? 3 : 4.5)) {
      String h(Color x) => (x.toARGB32() & 0xFFFFFF).toRadixString(16).padLeft(6, '0');
      out.add('${r.toStringAsFixed(2)} « ${txt.length > 40 ? txt.substring(0, 40) : txt} » ${h(c)} sur ${h(bg)}');
    }
  }
  return out.toList();
}

/// 18/12 (contrôle 667) — mots coupés au milieu par le retour à la ligne
/// (« Disponibil-ités », « Portefeuil-le ») : une fin de ligne entre deux
/// lettres, sans espace ni tiret. Rend le mot coupé et ses deux morceaux.
List<String> motsCoupes667(WidgetTester t) {
  final Size screen = t.view.physicalSize / t.view.devicePixelRatio;
  final Set<String> out = <String>{};
  final RegExp lettre = RegExp(r'[\p{L}\p{N}]', unicode: true);
  for (final Element e in find.byType(RichText).evaluate()) {
    final RenderObject? ro = e.renderObject;
    if (ro is! RenderParagraph || !ro.hasSize || ro.size.isEmpty) continue;
    final Offset o = ro.localToGlobal(Offset.zero);
    if (o.dy > screen.height || o.dy + ro.size.height < 0) continue;
    final String txt = ro.text.toPlainText();
    if (txt.length < 4) continue;
    if (txt.length > 600) continue;
    // Haut de la boîte de chaque caractère : une lettre qui change de ligne
    // juste après une autre lettre = mot coupé.
    double? top(int k) {
      final List<TextBox> b = ro.getBoxesForSelection(TextSelection(baseOffset: k, extentOffset: k + 1));
      return b.isEmpty ? null : b.first.top;
    }
    double? prev = top(0);
    for (int k = 1; k < txt.length; k++) {
      final double? cur = top(k);
      if (prev != null && cur != null && cur > prev + 1 &&
          lettre.hasMatch(txt[k - 1]) && lettre.hasMatch(txt[k])) {
        int s = k - 1, f = k;
        while (s > 0 && lettre.hasMatch(txt[s - 1])) {
          s--;
        }
        while (f < txt.length && lettre.hasMatch(txt[f])) {
          f++;
        }
        out.add('${txt.substring(s, k)}-${txt.substring(k, f)}');
      }
      if (cur != null) prev = cur;
    }
  }
  return out.toList();
}
