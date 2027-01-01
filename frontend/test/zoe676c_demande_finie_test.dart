// 676 (ZOE) — accueil du propriétaire : une garde FINIE ne doit plus dire « Ta demande est en ligne » (le serveur la garde 48 h).
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/views/pet_owner/home/home_screen.dart';
import 'lotd_harness.dart';
import 'meet667_bench.dart';
import 'zoe676i_dates.dart';

void main() {
  setUpAll(bSetUpAll);
  tearDown(bTearDown);
  for (final (String n, int a, int b, bool live) in <(String, int, int, bool)>[('à venir', 5, 8, true), ('en cours', -1, 1, true), ('finie hier', -4, -1, false)]) {
    testWidgets('demande $n', (t) async {
      await t.runAsync(() => bSetUp('owner'));
      final Map<String, dynamic> post = <String, dynamic>{
        'id': kPostId, '_id': kPostId, 'postType': 'request', 'status': 'open', 'dayOnly': true, 'serviceTypes': <String>['pet_sitting'], 'reach0512': <String, dynamic>{'notified': 12}, 'notifiedCount': 12,
        'startDate': '${jour676i(aVenir676i(jours: a))}T00:00:00.000Z', 'endDate': '${jour676i(aVenir676i(jours: b))}T00:00:00.000Z', 'startDay': jour676i(aVenir676i(jours: a)), 'endDay': jour676i(aVenir676i(jours: b)),
        'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille Durand'}, 'createdAt': DateTime.now().toUtc().toIso8601String(),
      };
      lotdResponder = (r) => r.url.path.contains('/posts') ? <String, dynamic>{'posts': <dynamic>[post]} : bEmpty;
      await bPump(t, const HomeScreen(), const Fmt('h', w: 393, h: 3000), frames: 16);
      t.takeException();
      final int shown = find.textContaining('Ta demande est en ligne', skipOffstage: false).evaluate().length;
      await t.pumpWidget(const SizedBox.shrink());
      await t.pump(const Duration(seconds: 30));
      expect(shown > 0, live, reason: n);
    });
  }
}
