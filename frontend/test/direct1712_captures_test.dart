// 17/12 (BOB) — captures de TOUS les états du bouton « Direct » adaptable de la
// PawMap (pawmap_live_walk0912.dart), pour le dossier de design ChatGPT.
//   DIRECT1712=<dossier> flutter test test/direct1712_captures_test.dart
import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/map/pawmap_live_walk0912.dart';

import 'home640_harness.dart';
import 'lotd_harness.dart';

String get _out => Platform.environment['DIRECT1712'] ?? '';

Future<void> _fonts() async {
  await home640LoadIconFont();
  final List<dynamic> manifest =
      jsonDecode(await rootBundle.loadString('FontManifest.json')) as List<dynamic>;
  for (final dynamic f in manifest) {
    final loader = FontLoader(f['family'] as String);
    for (final dynamic a in f['fonts'] as List<dynamic>) {
      loader.addFont(rootBundle.load(a['asset'] as String));
    }
    await loader.load();
  }
}

final GlobalKey _shot = GlobalKey();
final DateTime _now = DateTime.utc(2026, 12, 9, 12);

LiveWalkItem0912 _item({String id = 'b1', List<String> pets = const <String>['Rex'],
        LiveWalkState0912? walk, LiveWalkState0912? lastEnded}) =>
    LiveWalkItem0912(bookingId: id, petNames: pets, walk: walk, lastEnded: lastEnded, eligible: true);
LiveWalkState0912 _live({bool stale = false, DateTime? exp}) =>
    LiveWalkState0912(id: 'w1', status: 'active', signalStale: stale, expiresAt: exp);
const LiveWalkState0912 _endInactive = LiveWalkState0912(id: 'w0', status: 'ended', endReason: 'inactivity');
const LiveWalkState0912 _endManual = LiveWalkState0912(id: 'w0', status: 'ended', endReason: 'manual');

void main() {
  tearDown(() async {
    AppColors.activeRoleOverride = null;
    await Get.deleteAll(force: true);
    Get.reset();
  });
  void cas(String name, String role, List<LiveWalkItem0912> items, {Set<String> busy = const <String>{}}) {
    group(name, () {
      setUp(() async => lotdSetUp(role: role));
      testWidgets(name, (t) async {
        debugDisableShadows = false;
        try {
          await t.runAsync(_fonts);
          lotdPhone(t, width: 393, height: 420);
          await t.pumpWidget(RepaintBoundary(
            key: _shot,
            child: lotdApp(Scaffold(
              backgroundColor: const Color(0xFFE9EEF0),
              body: SafeArea(child: Padding(
                padding: const EdgeInsets.all(12),
                child: Align(alignment: Alignment.topCenter, child: PawMapLiveWalkCard0912(
                  role: role, items: items, busy: busy, now: _now,
                  onStart: (_) {}, onStop: (_) {}, onResume: (_) {}, onWatch: (_) {}, onDismiss: (_) {},
                )),
              )),
            )),
          ));
          for (int i = 0; i < 4; i++) {
            await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 150)));
            await t.pump(const Duration(milliseconds: 300));
          }
          expect(t.takeException(), isNull);
          if (_out.isNotEmpty) {
            final b = _shot.currentContext!.findRenderObject()! as RenderRepaintBoundary;
            await t.runAsync(() async {
              final ui.Image img = await b.toImage(pixelRatio: 3);
              final data = await img.toByteData(format: ui.ImageByteFormat.png);
              Directory(_out).createSync(recursive: true);
              File('$_out/$name.png').writeAsBytesSync(data!.buffer.asUint8List());
            });
          }
          await t.pumpWidget(const SizedBox());
          await t.pump(const Duration(seconds: 1));
        } finally {
          debugDisableShadows = true;
        }
      });
    });
  }

  cas('1_promeneur_lancer_le_direct', 'walker', [_item()]);
  cas('2_promeneur_chargement_dans_le_bouton', 'walker', [_item()], busy: const <String>{'b1'});
  cas('3_promeneur_deux_animaux', 'walker', [_item(), _item(id: 'b2', pets: const <String>['Luna'])]);
  cas('4_promeneur_en_direct', 'walker', [_item(walk: _live())]);
  cas('5_promeneur_position_indisponible', 'walker', [_item(walk: _live(stale: true))]);
  cas('6_promeneur_arret_dans_20_min', 'walker', [_item(walk: _live(exp: _now.add(const Duration(minutes: 20))))]);
  cas('7_gardien_arrete_apres_3h', 'sitter', [_item(lastEnded: _endInactive)]);
  cas('8_proprietaire_voir_le_direct', 'owner', [_item(walk: _live())]);
  cas('9_proprietaire_direct_termine', 'owner', [_item(lastEnded: _endInactive), _item(id: 'b2', pets: const <String>['Luna'], lastEnded: _endManual)]);
}
