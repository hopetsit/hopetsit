// 667 (essai iPhone) — « Voir l'itinéraire » d'une rencontre confirmée ouvre
// l'app de cartes du téléphone vers le lieu, GRATUITEMENT : jamais la
// boutique PawFollow, jamais l'itinéraire verrouillé de la PawMap.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/utils/meet_route667.dart';
import 'package:hopetsit/views/boost/coin_shop_screen.dart' show CoinShopScreen;

import 'lotd_harness.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';

Finder k(String s) => find.byKey(ValueKey<String>(s));

void main() {
  group('adresse de l’app de cartes', () {
    test('iPhone : Plans, à pied, vers la position', () {
      final u = meetMapsUri667(lat: 48.8838, lng: 2.327, label: 'Place de Clichy', ios: true)!;
      expect(u.scheme, 'maps');
      expect(u.toString(), contains('daddr=48.8838,2.327'));
      expect(u.toString(), contains('dirflg=w'));
    });
    test('Android : geo: avec le nom du lieu', () {
      final u = meetMapsUri667(lat: 48.8838, lng: 2.327, label: 'Place de Clichy', ios: false)!;
      expect(u.toString(), 'geo:48.8838,2.327?q=48.8838,2.327(Place%20de%20Clichy)');
    });
    test('sans position : recherche par le nom', () {
      expect(meetMapsUri667(label: 'Jardin du Luxembourg', ios: false).toString(), 'geo:0,0?q=Jardin%20du%20Luxembourg');
      expect(meetMapsUri667(label: 'Jardin du Luxembourg', ios: true).toString(), contains('daddr=Jardin%20du%20Luxembourg'));
      expect(meetMapsUri667(ios: true), isNull);
    });
    test('jamais un lien Google Maps', () {
      for (final ios in <bool>[true, false]) {
        expect(meetMapsUri667(lat: 1, lng: 2, label: 'x', ios: ios).toString().contains('google'), isFalse);
      }
      expect(meetMapsWebUri667(lat: 1, lng: 2).toString(), startsWith('https://maps.apple.com/'));
    });
  });

  group('carte de la rencontre', () {
    setUpAll(bSetUpAll);
    final List<Uri> opened = <Uri>[];
    setUp(() {
      funnelSink654 = (_, __) {};
      opened.clear();
      meetLaunch667 = (Uri u) async {
        opened.add(u);
        return true;
      };
    });
    tearDown(() async {
      funnelSink654 = null;
      await bTearDown();
    });

    testWidgets('lieu écrit à la main, sans position : pas de bouton d’itinéraire (18/12, essai iPhone)', (t) async {
      await t.runAsync(() => bSetUp('owner'));
      sServe(owner: true, meet: <String, dynamic>{...bMeet(status: 'ACCEPTED', startAt: DateTime.now().add(const Duration(days: 1))), 'lat': null, 'lng': null, 'placeLabel': 'Banc devant la boulangerie'});
      await bPump(t, sChat(true), kClair, frames: 14);
      expect(k('meet667_route'), findsNothing);
      expect(find.textContaining('Banc devant la boulangerie'), findsWidgets);
    });

    for (final bool ios in <bool>[true, false]) {
      testWidgets('rencontre confirmée, ${ios ? 'iPhone' : 'Android'} : l’itinéraire reste dans l’app, sans boutique', (t) async {
        meetIsIos667 = () => ios;
        addTearDown(() => meetIsIos667 = () => false);
        await t.runAsync(() => bSetUp('owner'));
        sServe(owner: true, meet: bMeet(status: 'ACCEPTED', startAt: DateTime.now().add(const Duration(days: 1))));
        await bPump(t, sChat(true), kClair, frames: 14);
        expect(k('meet667_route'), findsOneWidget);
        await t.ensureVisible(k('meet667_route'));
        await t.pump(const Duration(milliseconds: 200));
        await t.tap(k('meet667_route'));
        await bSettle(t, frames: 6);
        // 667 (BOB, règle de Daniel du 25/09) — jamais une app de cartes extérieure : l'itinéraire s'ouvre dans la PawMap.
        expect(opened, isEmpty);
        expect(find.byType(CoinShopScreen), findsNothing);
      });
    }
  });
}
