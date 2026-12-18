// 667 (Daniel, 17/12) — accueil du propriétaire avec une carte de rencontre au-dessus : rien ne se pose SUR « Faire
// garder » / « Faire promener », ni sur la carte de rencontre. Téléphone normal : grandes tuiles, toujours. Petit
// téléphone : elles se réduisent et restent entières au-dessus du menu.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/views/meet667/meet_card667.dart';
import 'package:hopetsit/views/pet_owner/home/home_screen.dart';
import 'package:hopetsit/widgets/paw_tab_bar.dart';

import 'lotd_harness.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';

const kSit = ValueKey<String>('home662_need_sitting');
const kWalk = ValueKey<String>('home662_need_walking');
const kPin = ValueKey<String>('owner_first_post_cta_pinned');

const List<Fmt> kPhones667 = <Fmt>[
  Fmt('393_fr'), Fmt('393_en', lang: 'en'), Fmt('360x800_de', lang: 'de', w: 360, h: 800), Fmt('393_sombre', dark: true),
  Fmt('360x640_fr', w: 360, h: 640), Fmt('se_fr', w: 375, h: 667), Fmt('se_pl', lang: 'pl', w: 375, h: 667),
  Fmt('320x568_fr', w: 320, h: 568), Fmt('320x568_de', lang: 'de', w: 320, h: 568), Fmt('320x568_grand', w: 320, h: 568, text: 1.3),
];

Widget _home() => Scaffold(
      extendBody: true,
      body: const HomeScreen(),
      bottomNavigationBar: PawTabBar(currentIndex: 0, onTap: (_) {}, role: PawNavRole.owner, systemInset: 0,
          labels: const <String>['Accueil', 'Chat', 'PawMap', 'Réservations', 'Profil']),
    );

void _serve({required bool meet}) {
  lotdResponder = (req) {
    final p = req.url.path;
    if (p.endsWith('/pre-meet667/status')) return <String, dynamic>{'enabled': true};
    if (p.endsWith('/pre-meet667/mine')) {
      return <String, dynamic>{'enabled': true, 'items': <dynamic>[if (meet) bMeet(startAt: sAt(1, 18), side: 'owner', status: 'ACCEPTED', proposedBy: 'owner', otherName: 'Léa', petName: 'Rex')]};
    }
    return bEmpty;
  };
}

void main() {
  for (final f in kPhones667) {
    for (final meet in <bool>[false, true]) {
      testWidgets('${f.name} ${meet ? 'avec' : 'sans'} rencontre : tuiles jamais couvertes', (t) async {
        await t.runAsync(() => bSetUp('owner'));
        _serve(meet: meet);
        await bPump(t, _home(), f, frames: 20);
        expect(find.byType(MeetCard667), meet ? findsOneWidget : findsNothing);
        await bShot(t, 'T_tuiles_${meet ? 'rencontre' : 'simple'}_${f.name}', f: f);
        final size = t.view.physicalSize / t.view.devicePixelRatio;
        final pinned = find.byKey(kPin).evaluate().isNotEmpty ? t.getRect(find.byKey(kPin)) : null;
        if (meet) expect(pinned, isNull, reason: 'la rencontre passe en premier : aucun bouton posé dessus');
        if (find.byKey(kSit).evaluate().isEmpty) { expect(meet, isTrue); return; }
        for (final k in <ValueKey<String>>[kSit, kWalk]) {
          final r = t.getRect(find.byKey(k));
          final menu = size.height - pawTabBarTotalHeight(0);
          if (pinned != null) expect(r.top, greaterThanOrEqualTo(pinned.top - 19), reason: 'le bouton couvre une tuile visible : $r / $pinned');
          if (size.height >= 700) {
            expect(r.height, greaterThan(200), reason: 'grande taille gardée');
          } else if (pinned == null && !meet) {
            expect(r.bottom, lessThanOrEqualTo(menu + 0.5), reason: 'tuile entière au-dessus du menu : $r / $menu');
          }
        }
      });
    }
  }
}
