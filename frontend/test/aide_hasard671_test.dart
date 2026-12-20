// 671 — l'aide du chat ouverte, ratée, fermée et rouverte au hasard (iPhone, clavier, appuis longs, bandeaux) : jamais d'erreur.
import 'dart:math';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/hps_banner670.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';
Finder kv(String s) => find.byKey(ValueKey<String>(s));
void main() {
  setUp(() {
    TestWidgetsFlutterBinding.ensureInitialized();
    // Le micro n'existe pas dans le banc.
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(const MethodChannel('com.llfbandit.record/messages'), (MethodCall c) async => null);
  });
  tearDown(() async { debugDefaultTargetPlatformOverride = null; HpsBanner670.clear(); await bTearDown(); });
  for (int seed = 0; seed < 24; seed++) {
    testWidgets('aide au hasard $seed', (WidgetTester t) async {
      final Random r = Random(seed);
      debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
      final SemanticsHandle h = t.ensureSemantics();
      final bool owner = r.nextBool();
      await t.runAsync(() => bSetUp(owner ? 'owner' : 'sitter'));
      sServe(owner: owner, answer: 'Oui', more: (String p, String m) => p.endsWith('/help669') ? <String, dynamic>{'__status': 500, 'error': 'x'} : <String, dynamic>{});
      await bPump(t, sChat(owner), const Fmt('se', w: 375, h: 667), frames: 10);
      final List<String> log = <String>[];
      Future<void> wait() async {
        final int n = r.nextInt(6);
        for (int i = 0; i < n; i++) { await t.pump(Duration(milliseconds: <int>[0, 8, 16, 50, 120, 300][r.nextInt(6)])); }
        if (r.nextInt(3) == 0) await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 5)));
      }
      for (int i = 0; i < 60; i++) {
        final int a = r.nextInt(12);
        final String key = switch (a) { 0 || 1 => 'help669_button', 2 || 3 => 'help670_payment', 4 || 5 => 'help669_send', 6 => 'help670_x', 7 => 'help670_back', 8 => 'banner670_close', _ => '' };
        if (key.isNotEmpty) {
          final Finder f = kv(key).hitTestable();
          if (f.evaluate().isNotEmpty) {
            log.add(key);
            if (key == 'help670_x' && r.nextInt(3) == 0) { await t.longPress(f.first); log.add('long'); await t.pump(const Duration(milliseconds: 20)); if (f.evaluate().isNotEmpty) await t.tap(f.first, warnIfMissed: false); }
            else { await t.tap(f.first, warnIfMissed: false); }
          }
        } else if (a == 9) {
          final bool kb = r.nextBool(); log.add('kb $kb');
          t.view.viewInsets = FakeViewPadding(bottom: kb ? 300 : 0); t.view.padding = FakeViewPadding(top: kTop, bottom: kb ? 0 : kBottom);
        } else if (a == 10) {
          final Finder f = kv('help669_note').hitTestable();
          if (f.evaluate().isNotEmpty) { log.add('text'); await t.enterText(f.first, 'abc$i mot'); if (r.nextBool()) { log.add('longtext'); await t.longPressAt(t.getTopLeft(f.first) + const Offset(30, 20)); } else if (r.nextInt(3) == 0) { log.add('drag'); await t.fling(kv('help670_x').first, const Offset(0, 400), 1500, warnIfMissed: false); } }
        } else {
          log.add('banner'); CustomSnackbar.showError(title: 'E$i', message: 'm');
        }
        await wait();
        final Object? e = t.takeException();
        if (e != null && e is! MissingPluginException) fail('seed $seed étape $i ${log.join(" > ")}\n$e');
      }
      await t.pump(const Duration(seconds: 2));
      await t.pumpWidget(const SizedBox());
      await t.pump(const Duration(seconds: 12));
      h.dispose();
      debugDefaultTargetPlatformOverride = null;
    });
  }
}
