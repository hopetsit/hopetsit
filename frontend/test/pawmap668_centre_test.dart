// 668 (BOB, Daniel 18/12 : « le bouton Direct terminé qui pop up, mieux le centrer »).
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/views/map/widgets/pawmap_chrome667.dart';

Widget _page(Locale l, double w, {bool dark = false, bool left = false, String sub = 'Rex'}) => GetMaterialApp(
      translations: AppTranslations(),
      locale: l,
      home: Scaffold(
        body: Center(
          child: SizedBox(
            width: w - 24,
            child: Builder(
              builder: (_) => PawMapDirectBar667(
                view: PawDirectView667(
                    id: 'owner_end',
                    title: 'pm667_bar_end'.tr,
                    sub: sub,
                    action: 'live0912_close'.tr,
                    color: PawChrome667.watch,
                    centered: true),
                dark: dark,
                height: 62,
                buttonLeft: left,
                onBody: () {},
                onAction: () {},
              ),
            ),
          ),
        ),
      ),
    );

void main() {
  for (final lang in ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
    for (final w in [320.0, 375.0, 430.0]) {
      testWidgets('« Direct terminé » · $lang · ${w.toInt()} px : entier, sans débordement ni chevauchement', (t) async {
        t.view.devicePixelRatio = 1;
        t.view.physicalSize = Size(w, 800);
        addTearDown(t.view.reset);
        await t.pumpWidget(_page(Locale(lang), w));
        await t.pump();
        expect(t.takeException(), isNull);
        final title = t.getRect(find.byKey(const ValueKey('pawmap_direct_title')));
        final button = t.getRect(find.byKey(const ValueKey('pawmap_direct_action_owner_end')));
        expect(title.right, lessThanOrEqualTo(button.left));
      });
    }
  }
  for (final left in [false, true]) {
    testWidgets('texte au milieu exact de la barre (bouton à ${left ? 'gauche' : 'droite'})', (t) async {
      t.view.devicePixelRatio = 1;
      t.view.physicalSize = const Size(430, 800);
      addTearDown(t.view.reset);
      await t.pumpWidget(_page(const Locale('fr'), 430, left: left, dark: left));
      await t.pump();
      final bar = t.getRect(find.byKey(const ValueKey('pawmap_direct_bar')));
      final title = t.getRect(find.byKey(const ValueKey('pawmap_direct_title')));
      expect((title.center.dx - bar.center.dx).abs(), lessThan(1));
      expect((t.getRect(find.byKey(const ValueKey('pawmap_direct_action_owner_end'))).center.dy - bar.center.dy).abs(), lessThan(1));
    });
  }
}
