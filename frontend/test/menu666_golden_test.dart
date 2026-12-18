// 666 — images des 7 états du menu (à comparer à `reference/screenshots/` du
// pack de Daniel), pour les 3 rôles. Régénérer après un changement VOULU :
// `flutter test test/pawtab599_dot_test.dart --update-goldens`, puis relire.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/widgets/paw_tab_bar.dart';

import 'lotd_harness.dart';

const List<String> _labels = <String>['Accueil', 'Chat', 'PawMap', 'Réservations', 'Profil'];

void main() {
  for (final PawNavRole role in PawNavRole.values) {
    testWidgets('les états du menu — ${role.name}', (tester) async {
      lotdPhone(tester, width: 390, height: 1120);
      const Key k = Key('menu666');
      Widget bar(int i, {int chat = 0, int book = 0, int live = 0, bool me = false}) => SizedBox(
            height: 100,
            child: PawTabBar(
              currentIndex: i,
              onTap: (_) {},
              role: role,
              systemInset: 0,
              labels: _labels,
              counts: <int, int>{1: chat, 3: book},
              liveFriends: live,
              myLive: me,
            ),
          );
      await tester.pumpWidget(lotdApp(MediaQuery(
        data: const MediaQueryData(size: Size(390, 1120), disableAnimations: true),
        child: RepaintBoundary(
          key: k,
          child: Material(
            color: const Color(0xFFFDF6EE),
            child: Column(children: <Widget>[
              bar(0, chat: 3, book: 1),
              bar(1, book: 1),
              bar(2, chat: 3, book: 1),
              bar(3, chat: 3),
              bar(4, chat: 120, book: 1),
              bar(0, chat: 3, book: 1, live: 1),
              bar(2, book: 1, live: 1),
              // 667 — vert = moi ; les deux = vert et blanc.
              bar(0, me: true),
              bar(2, me: true),
              bar(0, live: 1, me: true),
              bar(2, live: 1, me: true),
            ]),
          ),
        ),
      )));
      await tester.runAsync(() async {
        final BuildContext c = tester.element(find.byKey(k));
        await precacheImage(const AssetImage(kPawMapLogoAsset), c);
      });
      await lotdSettle(tester);
      expect(tester.takeException(), isNull);
      await expectLater(find.byKey(k), matchesGoldenFile('goldens/menu666/${role.name}.png'));
    });
  }
}
