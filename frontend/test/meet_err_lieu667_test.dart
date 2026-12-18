// 667 (essai Android, p_26) — « Indique un lieu public » disparaît dès qu'un
// lieu est écrit ou choisi dans « Organiser une rencontre ».
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/views/meet667/meet_places667.dart';
import 'package:hopetsit/views/meet667/meet_sheet667.dart' show MeetDraft667;

import 'meet667_bench.dart';
import 'meet667_serve.dart';

Finder k(String s) => find.byKey(ValueKey<String>(s));

Future<void> tapAt(WidgetTester t, Finder f) async {
  await t.ensureVisible(f);
  await t.pump(const Duration(milliseconds: 200));
  await t.tap(f);
  await bSettle(t, frames: 4);
}

const List<MeetPlace667> _pool = <MeetPlace667>[
  MeetPlace667(label: 'Parc Monceau', lat: 48.8797, lng: 2.3090, category: 'park', km: 0.4),
  MeetPlace667(label: 'Jardin du Luxembourg', lat: 48.8462, lng: 2.3371, category: 'park', km: 0.9),
];

void main() {
  setUpAll(bSetUpAll);
  setUp(() {
    funnelSink654 = (_, __) {};
    MeetPlaces667.originOverride = (_) async => (lat: 48.88, lng: 2.32);
    MeetPlaces667.nearbyOverride = (_) async => _pool;
  });
  tearDown(() async {
    funnelSink654 = null;
    MeetPlaces667.originOverride = null;
    MeetPlaces667.nearbyOverride = null;
    MeetDraft667.kept.clear();
    await bTearDown();
  });

  Future<int Function()> open(WidgetTester t, Fmt f) async {
    await t.runAsync(() => bSetUp('owner'));
    int posts = 0;
    sServe(owner: true, more: (String p, String m) {
      if (m == 'POST' && p.endsWith('/pre-meet667/conversation/$kConvId')) {
        posts++;
        return <String, dynamic>{'meet': bMeet(startAt: sAt(1, 18))};
      }
      return <String, dynamic>{};
    });
    await bPump(t, sChat(true), f, frames: 14);
    await tapAt(t, k('meet667_invite_cta'));
    expect(k('meet667_sheet'), findsOneWidget);
    return () => posts;
  }

  for (final Fmt f in <Fmt>[kClair, kFr320Sombre]) {
    testWidgets('${f.name} : lieu vide → message ; lieu écrit → le message disparaît ; lieu choisi aussi', (t) async {
      final int Function() posts = await open(t, f);
      await t.ensureVisible(k('meet667_place_field'));
      await t.enterText(k('meet667_place_field'), '');
      await bSettle(t, frames: 3);
      await tapAt(t, k('meet667_send'));
      expect(posts(), 0);
      expect(k('meet667_sheet_err'), findsOneWidget);
      expect(find.text('Indique un lieu public.'), findsOneWidget);
      await bShot(t, 'G_lieu_vide_${f.name}', f: f);

      await t.ensureVisible(k('meet667_place_field'));
      await t.enterText(k('meet667_place_field'), 'Jardin du Luxembourg');
      await bSettle(t, frames: 3);
      expect(k('meet667_sheet_err'), findsNothing, reason: 'lieu écrit : plus de « Indique un lieu public »');
      await bShot(t, 'G_lieu_ecrit_${f.name}', f: f);

      // Effacé de nouveau : le message revient (le dernier envoi a été refusé pour ça).
      await t.enterText(k('meet667_place_field'), '');
      await bSettle(t, frames: 3);
      expect(k('meet667_sheet_err'), findsOneWidget);

      // Un lieu choisi dans les propositions : le message disparaît aussi.
      await t.enterText(k('meet667_place_field'), 'parc');
      await bSettle(t, frames: 3);
      await tapAt(t, k('meet667_sugg_0'));
      expect(k('meet667_sheet_err'), findsNothing);
      await tapAt(t, k('meet667_send'));
      expect(posts(), 1);
    });
  }
}
