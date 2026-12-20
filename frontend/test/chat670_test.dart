// 670 (pack « Chat complet V3 » de Daniel, 20/12/2026) — bandeaux avec Rex, aide par motif, règle de contact, amis. Vrais widgets.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/localization/v565/chat670_i18n.dart';
import 'package:hopetsit/views/chat_shared/chat_help669.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/hps_banner670.dart';

import 'lotd_harness.dart';

const List<Locale> _langs = <Locale>[
  Locale('fr', 'FR'), Locale('en', 'US'), Locale('es', 'ES'), Locale('de', 'DE'), Locale('it', 'IT'),
  Locale('pt', 'PT'), Locale('ko', 'KR'), Locale('ja', 'JP'), Locale('pl', 'PL'),
];
BannerEvent670 _e(BannerKind670 k, String t, {VoidCallback? act}) =>
    BannerEvent670(kind: k, title: t, body: 'détail', onAction: act, actionLabel: act == null ? '' : 'Annuler');

Future<void> _screen(WidgetTester t, {double w = 375, double h = 812, String role = 'sitter'}) async {
  t.view.physicalSize = Size(w, h);
  t.view.devicePixelRatio = 1;
  addTearDown(t.view.reset);
  await t.runAsync(() => lotdSetUp(role: role));
}

Future<void> _run(WidgetTester t, {int n = 6}) async {
  for (int i = 0; i < n; i++) {
    await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 10)));
    await t.pump(const Duration(milliseconds: 100));
  }
}

void main() {
  tearDown(() async {
    HpsBanner670.clear();
    CustomSnackbar.debugResetBannerDedupe();
    await Get.deleteAll(force: true);
    Get.reset();
  });

  test('9 langues, mêmes clés, aucune vide', () {
    expect(chat670I18n.length, 9);
    for (final MapEntry<String, Map<String, String>> e in chat670I18n.entries) {
      expect(e.value.keys.toSet(), chat670I18n['fr']!.keys.toSet(), reason: e.key);
      expect(e.value.values.every((String v) => v.trim().isNotEmpty), isTrue, reason: e.key);
    }
  });

  test('file : doublon ignoré, échec prioritaire, un message qui reste ne retient pas le suivant', () {
    final BannerEvent670 ok = _e(BannerKind670.success, 'a'), info = _e(BannerKind670.info, 'b'), ko = _e(BannerKind670.error, 'c');
    expect(bannerMove670(null, const <BannerEvent670>[], ok), BannerMove670.show);
    expect(bannerMove670(ok, const <BannerEvent670>[], _e(BannerKind670.success, 'a')), BannerMove670.skip);
    expect(bannerMove670(ok, <BannerEvent670>[info], _e(BannerKind670.info, 'b')), BannerMove670.skip);
    expect(bannerMove670(ok, const <BannerEvent670>[], info), BannerMove670.wait);
    expect(bannerMove670(ok, const <BannerEvent670>[], ko), BannerMove670.show);
    expect(bannerMove670(ko, const <BannerEvent670>[], ok), BannerMove670.show);
  });

  testWidgets('réussite 3 s puis le suivant ; échec : reste, se ferme à la croix', (WidgetTester t) async {
    await _screen(t);
    await t.pumpWidget(lotdApp(const Scaffold(body: SizedBox())));
    await _run(t);
    CustomSnackbar.showSuccess(title: 'Réussi', message: 'Bien parti');
    CustomSnackbar.showInfo(title: 'Info', message: 'Après');
    await t.pump();
    await t.pump(const Duration(milliseconds: 300));
    expect(find.text('Réussi'), findsOneWidget);
    expect(find.text('Info'), findsNothing);
    await t.pump(const Duration(milliseconds: 3100));
    await t.pump(const Duration(milliseconds: 200));
    await t.pump(const Duration(milliseconds: 300));
    expect(find.text('Réussi'), findsNothing);
    expect(find.text('Info'), findsOneWidget);
    CustomSnackbar.showError(title: 'Raté', message: 'Vérifie ta connexion');
    await t.pump();
    await t.pump(const Duration(milliseconds: 300));
    expect(find.text('Raté'), findsOneWidget);
    await t.pump(const Duration(seconds: 20));
    expect(find.text('Raté'), findsOneWidget);
    expect(t.getSize(find.byKey(const ValueKey<String>('banner670_close'))).shortestSide, greaterThanOrEqualTo(48));
    await t.tap(find.byKey(const ValueKey<String>('banner670_close')));
    await t.pump();
    await t.pump(const Duration(milliseconds: 300));
    expect(find.text('Raté'), findsNothing);
    await _run(t);
  });

  testWidgets('bouton du bandeau : une seule action, puis fermé ; déconnexion : plus rien', (WidgetTester t) async {
    await _screen(t);
    await t.pumpWidget(lotdApp(const Scaffold(body: SizedBox())));
    await _run(t);
    int n = 0;
    HpsBanner670.push(_e(BannerKind670.info, 'Liste effacée', act: () => n++));
    await t.pump();
    await t.pump(const Duration(milliseconds: 300));
    await t.pump(const Duration(milliseconds: 300));
    await t.tap(find.text('Annuler'));
    await t.pump();
    await t.pump(const Duration(milliseconds: 300));
    expect(n, 1);
    expect(find.text('Liste effacée'), findsNothing);
    HpsBanner670.push(_e(BannerKind670.error, 'Ancien compte'));
    await t.pump();
    HpsBanner670.clear();
    await t.pump();
    expect(find.text('Ancien compte'), findsNothing);
  });

  testWidgets('échec : réglé par un envoi réussi, ou fermé par un appui ailleurs (qui agit quand même)', (WidgetTester t) async {
    await _screen(t);
    int back = 0;
    await t.pumpWidget(lotdApp(Scaffold(body: Align(alignment: Alignment.bottomCenter, child: TextButton(onPressed: () => back++, child: const Text('dessous'))))));
    await _run(t);
    CustomSnackbar.showError(title: 'Non envoyé', message: 'Vérifie ta connexion');
    await t.pump();
    await t.pump(const Duration(milliseconds: 300));
    expect(find.text('Non envoyé'), findsOneWidget);
    HpsBanner670.resolved();
    await t.pump(const Duration(milliseconds: 400));
    await t.pump(const Duration(milliseconds: 400));
    expect(find.text('Non envoyé'), findsNothing);
    CustomSnackbar.debugResetBannerDedupe();
    CustomSnackbar.showError(title: 'Raté encore', message: 'Vérifie ta connexion');
    await t.pump();
    await t.pump(const Duration(milliseconds: 300));
    await t.tap(find.text('dessous')); // trop tôt : le message n'a pas pu être lu
    await t.pump(const Duration(milliseconds: 400));
    expect(find.text('Raté encore'), findsOneWidget);
    await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 1300)));
    await t.tap(find.text('dessous'));
    await t.pump(const Duration(milliseconds: 400));
    await t.pump(const Duration(milliseconds: 400));
    expect(back, 2);
    expect(find.text('Raté encore'), findsNothing);
    await _run(t);
  });

  testWidgets('671 (U1) · le même échec juste après la fermeture du premier se montre encore ; encore visible : une seule fois', (WidgetTester t) async {
    await _screen(t);
    await t.pumpWidget(lotdApp(const Scaffold(body: SizedBox())));
    await _run(t);
    void fail() => CustomSnackbar.showError(title: 'Non envoyé', message: 'Réessaie');
    fail();
    await t.pump();
    fail();
    await t.pump(const Duration(milliseconds: 300));
    expect(find.text('Non envoyé'), findsOneWidget);
    await t.tap(find.byKey(const ValueKey<String>('banner670_close')));
    await t.pump(const Duration(milliseconds: 60)); // encore en train de partir
    fail();
    await t.pump();
    await t.pump(const Duration(milliseconds: 400));
    await t.pump(const Duration(milliseconds: 400));
    expect(find.text('Non envoyé'), findsOneWidget);
    HpsBanner670.clear();
    await _run(t);
  });

  for (final Locale l in _langs) {
    testWidgets('320 px, texte × 2 : bandeaux, aide, règle : ${l.languageCode}', (WidgetTester t) async {
      await _screen(t, w: 320, h: 640);
      await t.pumpWidget(lotdApp(
          Builder(builder: (BuildContext x) => MediaQuery(
              data: MediaQuery.of(x).copyWith(textScaler: const TextScaler.linear(1.6)),
              child: Scaffold(body: Column(children: <Widget>[
                ChatHelpButton669(conversationId: 'c1', theme: ChatRoleTheme.forRole('walker')),
                const Spacer(),
                const SafeNotice669(),
              ])))),
          locale: l));
      await _run(t);
      await t.tap(find.byKey(const ValueKey<String>('safe670_toggle')));
      await _run(t);
      expect(t.takeException(), isNull);
      await t.tap(find.byKey(const ValueKey<String>('help669_button')));
      await _run(t);
      await t.ensureVisible(find.byKey(const ValueKey<String>('help670_payment')));
      await t.pump();
      await t.tap(find.byKey(const ValueKey<String>('help670_payment')));
      await _run(t);
      expect(find.byKey(const ValueKey<String>('help669_send')), findsOneWidget);
      expect(t.takeException(), isNull);
    });
  }

}
