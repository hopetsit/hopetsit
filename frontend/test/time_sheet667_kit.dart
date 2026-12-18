// 667 (18/12/2026) — aide de test du choix de l'heure (`showTimeSheet667`) : place les roues sur [h]:[m]
// comme le ferait le doigt (la roue tourne, l'heure affichée suit), puis « Valider ».
// Remplace la saisie dans l'ancienne horloge Material (« OK »).
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

const ValueKey<String> kTimeSheetOk667 = ValueKey<String>('time667_ok');

int _near(int cur, int index, int n) {
  final int base = cur - (cur % n);
  int best = base + index;
  for (final int c in <int>[best - n, best + n]) {
    if ((c - cur).abs() < (best - cur).abs()) best = c;
  }
  return best;
}

List<String> _labels(ListWheelScrollView p) {
  final ListWheelChildDelegate d = p.childDelegate;
  final List<Widget> kids = d is ListWheelChildLoopingListDelegate
      ? d.children
      : (d as ListWheelChildListDelegate).children;
  return <String>[
    for (final Widget w in kids) ((((w as Center).child! as FittedBox).child! as Text).data!),
  ];
}

Future<void> _spin(WidgetTester t, String key, String label) async {
  final Finder f = find.byKey(ValueKey<String>(key));
  expect(f, findsOneWidget, reason: 'roue $key');
  final ListWheelScrollView p = t.widget<ListWheelScrollView>(f);
  final List<String> labels = _labels(p);
  final int i = labels.indexOf(label);
  expect(i, greaterThanOrEqualTo(0), reason: '$label absent de la roue $key ($labels)');
  final FixedExtentScrollController c = p.controller! as FixedExtentScrollController;
  c.jumpToItem(p.childDelegate is ListWheelChildLoopingListDelegate ? _near(c.selectedItem, i, labels.length) : i);
  await t.pump(const Duration(milliseconds: 50));
  await t.pump(const Duration(milliseconds: 250));
}

/// Place la feuille ouverte sur [h]:[m] (24 h ou 12 h selon la roue AM/PM affichée).
Future<void> pickTimeSheet667(WidgetTester t, int h, int m) async {
  final bool twelve = find.byKey(const ValueKey<String>('time667_ampm')).evaluate().isNotEmpty;
  if (twelve) {
    await _spin(t, 'time667_hours', '${h % 12 == 0 ? 12 : h % 12}');
    await _spin(t, 'time667_ampm', h < 12 ? 'AM' : 'PM');
  } else {
    await _spin(t, 'time667_hours', h.toString().padLeft(2, '0'));
  }
  await _spin(t, 'time667_minutes', m.toString().padLeft(2, '0'));
}

/// Appuie sur « Valider » et laisse la feuille se refermer.
Future<void> tapTimeSheetOk667(WidgetTester t) async {
  await t.tap(find.byKey(kTimeSheetOk667));
  for (int i = 0; i < 4; i++) {
    await t.pump(const Duration(milliseconds: 250));
  }
}
