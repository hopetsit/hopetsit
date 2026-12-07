// 657 (raccord 11, ZOE — mesures 656 au simulateur) : l'app redessinait
// ~60 images/s en permanence, sans aucun geste, sur l'accueil propriétaire
// (point qui bat sur les visages des candidats, `ActionPulseDot`, boucle
// infinie du bandeau) et sur la PawMap (patte de l'en-tête,
// `PawMapHeaderBadge`, boucle infinie). Les deux battent quelques fois puis se
// posent ; un onglet caché n'anime plus rien (test dans
// raccord657_calls_test.dart). PERF657=off : boucles d'avant.

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:http/http.dart' as http;
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';
import 'package:hopetsit/widgets/home_quick_action_bar.dart';
import 'package:hopetsit/widgets/pawmap_header_badge.dart';

import 'cand655_harness.dart';
import 'lotd_harness.dart';

Map<String, dynamic> _app(String id, String name, int minutesAgo) => <String, dynamic>{
      'id': id,
      'postId': 'p1',
      'status': 'pending',
      'petName': 'Rex',
      'startDate': '2026-12-25',
      'endDate': '2026-12-28',
      'createdAt': DateTime.now().toUtc().subtract(Duration(minutes: minutesAgo)).toIso8601String(),
      'description': '',
      'sitter': <String, dynamic>{'id': 's-$id', 'name': name, 'currency': 'EUR', 'rating': 0, 'reviewsCount': 0},
      'pricing': <String, dynamic>{'totalPrice': 120, 'appliedRate': 30, 'unit': 'day', 'currency': 'EUR'},
    };

/// Animations en cours (tickers actifs) à cet instant.
int _ticking() => SchedulerBinding.instance.transientCallbackCount;

Future<void> _wait(WidgetTester t, Duration d) async {
  for (var ms = 0; ms < d.inMilliseconds; ms += 250) {
    await t.pump(const Duration(milliseconds: 250));
  }
}

void main() {
  setUpAll(() async => initializeDateFormatting('fr'));

  setUp(() async {
    await lotdSetUp(role: 'owner');
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(SystemChannels.platform, (MethodCall c) async => null);
    Flags644.reset();
    installFakeCandMap655();
    ownerReach655.clear();
    ownerReachLoaded655.value = false;
  });
  tearDown(() async {
    Perf657.debugReset();
    Flags644.reset();
    await Get.deleteAll(force: true);
    Get.reset();
  });

  for (final on in <bool>[true, false]) {
    testWidgets('accueil propriétaire, carte des candidats (PERF657=${on ? 'on' : 'off'}) : '
        '${on ? 'le point bat puis se pose' : 'boucle d\'avant'}', (t) async {
      Perf657.debugEnabled = on;
      lotdResponder = (http.Request req) {
        if (req.url.path.endsWith('/applications/my')) {
          return <String, dynamic>{
            'applications': <dynamic>[_app('c1', 'Inès Petit', 2), _app('c2', 'Tom Bernard', 9)],
          };
        }
        return <String, dynamic>{};
      };
      lotdPhone(t);
      await Get.put(ApplicationsController()).loadApplications();
      await t.pumpWidget(lotdApp(
          const Scaffold(body: SingleChildScrollView(child: HomeQuickActionBar(role: 'owner')))));
      await _wait(t, const Duration(seconds: 1));
      expect(find.byKey(const Key('cand655_faces')), findsOneWidget);
      expect(_ticking(), greaterThan(0), reason: 'le point attire l\'œil à l\'arrivée');
      await _wait(t, const Duration(seconds: 9));
      if (on) {
        expect(_ticking(), 0, reason: 'plus aucune animation après quelques battements');
        expect(SchedulerBinding.instance.hasScheduledFrame, isFalse,
            reason: 'aucune image redessinée sans geste');
      } else {
        expect(_ticking(), greaterThan(0));
      }
      await t.pumpWidget(const SizedBox());
    });

    testWidgets('PawMap, patte de l\'en-tête (PERF657=${on ? 'on' : 'off'}) : '
        '${on ? '3 sauts puis repos' : 'boucle d\'avant'}', (t) async {
      Perf657.debugEnabled = on;
      await t.pumpWidget(const MaterialApp(
          home: Scaffold(body: Center(child: PawMapHeaderBadge(size: 40)))));
      await _wait(t, const Duration(seconds: 1));
      expect(_ticking(), greaterThan(0), reason: 'la patte saute à l\'ouverture');
      await _wait(t, const Duration(seconds: 12));
      if (on) {
        expect(_ticking(), 0, reason: 'plus aucune animation après 3 sauts');
        expect(SchedulerBinding.instance.hasScheduledFrame, isFalse);
      } else {
        expect(_ticking(), greaterThan(0));
      }
      await t.pumpWidget(const SizedBox());
    });
  }
}
