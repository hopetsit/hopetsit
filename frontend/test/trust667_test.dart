// 667 — D. CONFIANCE : « Pourquoi réserver sur HoPetSit ? » (seulement ce qui
// existe dans le code) et le signalement « Propose de payer en dehors de
// l'app » (la conversation n'est jamais copiée).
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/localization/v565/meet667_i18n.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/views/meet667/why667.dart';

import 'lotd_harness.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';

Finder k(String s) => find.byKey(ValueKey<String>(s));

void main() {
  setUpAll(bSetUpAll);
  setUp(() => funnelSink654 = (_, __) {});
  tearDown(() async {
    funnelSink654 = null;
    await bTearDown();
  });

  test('sept points, chacun une fonction de l\'app, dans les 9 langues', () {
    expect(kWhy667.map((x) => x.$2).toList(), <String>['pay', 'code', 'photo', 'back', 'walk', 'history', 'review']);
    for (final String l in meet667I18n.keys) {
      for (final x in kWhy667) {
        expect(meet667I18n[l]!['why667_${x.$2}'], isNotEmpty, reason: l);
        expect(meet667I18n[l]!['why667_${x.$2}_s'], isNotEmpty, reason: l);
      }
    }
  });

  testWidgets('conversation › ••• › Pourquoi : la fenêtre s\'ouvre', (t) async {
    await t.runAsync(() => bSetUp('owner'));
    sServe(owner: true);
    await bPump(t, sChat(true), kClair, frames: 14);
    await t.tap(k('act667_more'));
    await bSettle(t, frames: 4);
    await t.tap(k('act667_row_why'));
    await bSettle(t, frames: 4);
    expect(k('why667_sheet'), findsOneWidget);
    expect(find.text('Paiement sécurisé dans l\'app'), findsOneWidget);
  });

  for (final bool owner in <bool>[true, false]) {
    testWidgets('signaler « payer en dehors de l\'app » (${owner ? 'propriétaire' : 'gardien'}) : ni texte ni photo envoyés, un seul envoi', (t) async {
      await t.runAsync(() => bSetUp(owner ? 'owner' : 'sitter'));
      sServe(owner: owner);
      await bPump(t, sChat(owner), kClair, frames: 14);
      await t.tap(k('act667_more'));
      await bSettle(t, frames: 4);
      await t.tap(k('act667_row_report'));
      await bSettle(t, frames: 4);
      expect(find.text('Propose de payer en dehors de l\'app'), findsOneWidget);
      final Finder send = find.text('Envoyer le signalement');
      await t.tap(send);
      await t.tap(send, warnIfMissed: false);
      await bSettle(t, frames: 5);
      final List<LotdRequest> r = lotdRequests.where((x) => x.method == 'POST' && x.path.endsWith('/reports')).toList();
      expect(r.length, 1);
      final Map<String, dynamic> b = r.single.body!;
      expect(b['reason'], 'off_platform');
      expect(b['targetId'], kPeerId);
      expect(b['conversationId'], kConvId);
      expect(b.containsKey('snapshot'), isFalse);
      expect(b.containsKey('photoUrl'), isFalse);
      expect(b.toString(), isNot(contains('On peut se voir')));
    });
  }
}
