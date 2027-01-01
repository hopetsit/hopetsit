// 676 (ZOE, contrôle) — relevé d'un écran : tous ses textes, tous ses gestes, toutes les écritures envoyées au serveur.
// Le MÊME essai tourne sur la 675 et sur la 676 ; les deux relevés se comparent ligne à ligne.
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'lotd_harness.dart';

final Map<String, dynamic> zDump = <String, dynamic>{};
String _plain(Widget w) => w is RichText ? w.text.toPlainText(includePlaceholders: false).replaceAll(RegExp(r'[\u00A0\u202F\s]+'), ' ').trim() : '';

List<String> zTexts(WidgetTester t) => <String>[
      for (final Element e in find.byType(RichText, skipOffstage: false).evaluate())
        if (_plain(e.widget).isNotEmpty && !RegExp(r'^[\uE000-\uF8FF\u{F0000}-\u{FFFFF}]+$', unicode: true).hasMatch(_plain(e.widget))) _plain(e.widget),
      for (final Element e in find.byType(EditableText, skipOffstage: false).evaluate()) 'CHAMP:${(e.widget as EditableText).controller.text}',
    ];

String _label(Element e) {
  final List<String> out = <String>[];
  void visit(Element x) {
    final String s = _plain(x.widget);
    if (s.isNotEmpty && !RegExp(r'^[\uE000-\uF8FF]+$').hasMatch(s)) out.add(s);
    if (x.widget is Icon) out.add('icone:${(x.widget as Icon).icon?.codePoint.toRadixString(16)}');
    x.visitChildren(visit);
  }
  e.visitChildren(visit);
  return out.take(4).join(' | ');
}

List<String> zTaps(WidgetTester t) {
  final Set<String> out = <String>{};
  for (final Element e in find.byWidgetPredicate((Widget w) => true, skipOffstage: false).evaluate()) {
    final Widget w = e.widget;
    final bool on = (w is GestureDetector && w.onTap != null) || (w is InkResponse && w.onTap != null) || (w is ButtonStyleButton && w.onPressed != null) || (w is IconButton && w.onPressed != null);
    if (on) out.add(_label(e));
  }
  return out.toList()..sort();
}

List<String> zWrites() => <String>[
      for (final LotdRequest r in lotdRequests)
        if (r.method != 'GET' && !r.path.contains('funnel') && !r.path.contains('app-log') && !r.path.contains('analytics')) '${r.method} ${r.path} ${jsonEncode(r.body)}',
    ];

void zTake(WidgetTester t, String name) {
  zDump[name] = <String, dynamic>{'textes': zTexts(t), 'gestes': zTaps(t), 'ecrits': zWrites()};
}

void zSave(String file) {
  final String dir = Platform.environment['ZDUMP'] ?? '';
  if (dir.isNotEmpty) File('$dir/$file.json').writeAsStringSync(const JsonEncoder.withIndent(' ').convert(zDump));
}
