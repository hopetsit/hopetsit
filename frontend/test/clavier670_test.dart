// 670 (ZOE, défaut L) — petit téléphone, clavier ouvert : le champ de message reste visible AU-DESSUS du clavier, même quand la
// carte de la prestation était dépliée (« Postuler »), avec la règle de contact, l'aide et un texte agrandi. Vrais écrans.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';


import 'meet667_bench.dart';
import 'meet667_serve.dart';

Finder _k(String s) => find.byKey(Key(s));

void main() {
  tearDown(() async {
    await bTearDown();
  });
  const List<(Fmt, double)> sizes = <(Fmt, double)>[
    (Fmt('360x640', w: 360, h: 640), 300),
    (Fmt('360x640 texte 1,3', w: 360, h: 640, text: 1.3), 300),
    (Fmt('360x640 de texte 2', lang: 'de', w: 360, h: 640, text: 2), 300),
    (Fmt('320x568 pl', lang: 'pl', w: 320, h: 568), 260),
    (Fmt('375x667', w: 375, h: 667), 300),
    (Fmt('360x800', w: 360, h: 800), 310),
    (Fmt('411x891', w: 411, h: 891), 320),
  ];
  for (final bool owner in <bool>[false, true]) {
    for (final (Fmt f, double kb) in sizes) {
      testWidgets('${owner ? 'propriétaire' : 'gardien pas encore candidat'} ${f.name} : champ visible, clavier ouvert', (WidgetTester t) async {
        await t.runAsync(() => bSetUp(owner ? 'owner' : 'sitter'));
        sServe(
          owner: owner,
          answer: 'Oui, avec plaisir !',
          more: (String p, String m) {
            if (!p.endsWith('/context0812')) return <String, dynamic>{};
            return <String, dynamic>{
              'conversationId': 'x',
              'safeNotice669': true,
              'context': <String, dynamic>{
                'state': owner ? 'application_waiting_owner' : 'post_open',
                'viewerSide': owner ? 'owner' : 'provider',
                'postId': 'p1',
                if (owner) 'applicationId': 'a1',
                if (!owner) 'nextAction': 'apply',
                'awaiting': 'me',
                'serviceType': 'pet_sitting',
                'petNames': <String>['Yuki'],
                'slot': <String, dynamic>{'startDay': sDay(13), 'endDay': sDay(16)},
              },
            };
          },
        );
        await bPump(t, sChat(owner), f, frames: 14);
        expect(t.takeException(), isNull);
        expect(_k('chat0812_context_bar'), findsOneWidget);
        if (!owner) expect(find.byType(TextField), findsOneWidget);
        // À l'ouverture, au moins le dernier message se lit (petits téléphones compris, texte normal).
        if (f.text == 1 && f.h >= 640) {
          final Rect last = t.getRect(find.textContaining('avec plaisir'));
          expect(last.bottom, lessThanOrEqualTo(t.getRect(_kv('chat667_bottom_bar')).top), reason: 'dernier message caché');
          expect(last.top, greaterThan(t.getRect(_k('chat0812_context_bar')).bottom), reason: 'dernier message sous la carte');
        }
        await t.tap(find.byType(TextField).last, warnIfMissed: false);
        t.view.viewInsets = FakeViewPadding(bottom: kb);
        t.view.padding = const FakeViewPadding(top: kTop); // comme un vrai téléphone : la marge du bas disparaît sous le clavier
        await bSettle(t, frames: 6);
        expect(t.takeException(), isNull, reason: 'débordement clavier ouvert');
        final Rect field = t.getRect(find.byType(TextField).last);
        expect(field.bottom, lessThanOrEqualTo(f.h - kb + 0.5), reason: 'champ sous le clavier : $field');
        expect(field.top, greaterThan(60));
        expect(find.byType(TextField).last.hitTestable(), findsOneWidget);
        // Clavier rangé : la carte et la règle reviennent.
        // Un message au moins reste lisible pendant la saisie (texte normal, sauf le tout petit 320 × 568).
        if (f.text == 1 && f.h >= 640) {
          expect(find.textContaining('avec plaisir').hitTestable(), findsOneWidget, reason: 'aucun message visible en écrivant');
        }
        t.view.viewInsets = FakeViewPadding.zero;
        t.view.padding = const FakeViewPadding(top: kTop, bottom: kBottom);
        await bSettle(t, frames: 6);
        expect(t.takeException(), isNull);
        expect(_k('chat0812_context_bar'), findsOneWidget);
      });
    }
  }
}

Finder _kv(String s) => find.byKey(ValueKey<String>(s));
