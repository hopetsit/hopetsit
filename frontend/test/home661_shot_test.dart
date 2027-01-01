// 661 — images de l'accueil propriétaire (avant / après la carte unique).
//   HOME661_SHOT=<dossier> HOME661_NAME=accueil_avant flutter test test/home661_shot_test.dart
// Sans HOME661_SHOT : n'écrit rien (le test vérifie seulement que l'écran se
// construit). Données fictives : une demande en ligne, 3 candidats, zone test.
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/views/pet_owner/home/home_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';

import 'cand655_harness.dart';
import 'home640_harness.dart';
import 'lotd_harness.dart';
import 'zoe676i_dates.dart'; // 676 — une garde finie n'est plus annoncée

String get _shots => Platform.environment['HOME661_SHOT'] ?? '';
String get _name => Platform.environment['HOME661_NAME'] ?? 'accueil';

Map<String, dynamic> _app(String id, String name, {int minutesAgo = 0}) => <String, dynamic>{
      'id': id,
      'postId': 'p2',
      'status': 'pending',
      'petName': 'Rex',
      'startDate': jour676i(aVenir676i(jours: 5)),
      'endDate': jour676i(aVenir676i(jours: 8)),
      'createdAt': DateTime.now().toUtc().subtract(Duration(minutes: minutesAgo)).toIso8601String(),
      'description': '',
      'sitter': <String, dynamic>{'id': 's-$id', 'name': name, 'currency': 'EUR', 'rating': 0, 'reviewsCount': 0},
      'pricing': <String, dynamic>{'totalPrice': 96, 'appliedRate': 30, 'unit': 'day', 'currency': 'EUR'},
    };

Map<String, dynamic> _post(String id) => <String, dynamic>{
      'id': id,
      '_id': id,
      'postType': 'request',
      'status': 'open',
      'serviceTypes': <String>['pet_sitting'],
      'location': <String, dynamic>{'city': 'Zone test', 'lat': -35, 'lng': -30},
      'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille Durand'},
      'createdAt': '2026-12-01T10:00:00Z',
    };

Future<void> _fonts() async {
  GoogleFonts.config.allowRuntimeFetching = false;
  await home640LoadIconFont();
  const weights = <String, String>{
    'Regular': 'regular', 'Medium': '500', 'SemiBold': '600', 'Bold': '700', 'ExtraBold': '800', 'Black': '900',
  };
  for (final fam in <String>['Inter', 'Poppins']) {
    for (final face in weights.keys) {
      final f = File('assets/fonts/$fam-$face.ttf');
      if (!f.existsSync()) continue;
      final bytes = f.readAsBytesSync();
      for (final n in <String>['${fam}_${weights[face]}', fam]) {
        await (FontLoader(n)..addFont(Future<ByteData>.value(ByteData.view(bytes.buffer)))).load();
      }
    }
  }
}

void main() {
  setUpAll(() async {
    await initializeDateFormatting('fr');
    await _fonts();
  });
  setUp(() async {
    await lotdSetUp(role: 'owner');
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(SystemChannels.platform, (MethodCall c) async => null);
    const geo = MethodChannel('flutter.baseflow.com/geolocator');
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(geo, (MethodCall c) async => throw MissingPluginException(c.method));
    Flags644.reset();
    installFakeCandMap655();
    ownerReach655.clear();
    ownerReachLoaded655.value = false;
    ownerReachSummary655.value = null;
  });
  tearDown(() async {
    Flags644.reset();
    await Get.deleteAll(force: true);
    Get.reset();
  });

  testWidgets('accueil propriétaire : demande en ligne + 3 candidats', (tester) async {
    lotdResponder = (http.Request req) {
      final p = req.url.path;
      if (p.endsWith('/applications/my')) {
        return <String, dynamic>{
          'applications': <dynamic>[
            _app('c1', 'Inès Petit', minutesAgo: 30),
            _app('c2', 'Tom Bernard', minutesAgo: 5),
            _app('c3', 'Léa Martin', minutesAgo: 60),
          ],
        };
      }
      if (p.endsWith('/posts/my')) {
        return <String, dynamic>{
          'posts': <dynamic>[_post('p2')],
          'reachSummary655': <String, dynamic>{
            'requests': 1, 'notified': 12, 'candidates': 3, 'pending': 3, 'latestPostId': 'p2',
          },
        };
      }
      if (p.endsWith('/posts/media') || p.endsWith('/posts/requests')) return <String, dynamic>{'posts': <dynamic>[]};
      if (p.endsWith('/posts')) {
        // La même demande, vue dans « Mes annonces ».
        return <String, dynamic>{
          'posts': <dynamic>[
            <String, dynamic>{
              'id': 'p2',
              'postType': 'text',
              'body': 'Garde de Rex du 25 au 28 décembre',
              'startDate': '2026-12-25T09:00:00.000Z',
              'endDate': '2026-12-28T18:00:00.000Z',
              'serviceTypes': <String>['pet_sitting'],
              'location': <String, dynamic>{'city': 'Paris', 'lat': -35, 'lng': -30},
              'createdAt': '2026-12-01T10:00:00.000Z',
              'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille Durand', 'email': '', 'avatar': ''},
            },
          ],
        };
      }
      if (p.endsWith('/supply/city')) return <String, dynamic>{'sitters': 18, 'walkers': 9, 'total': 27};
      if (p.endsWith('/pets') || p.contains('/pets/')) {
        return <String, dynamic>{
          'pets': <dynamic>[
            <String, dynamic>{'id': 'pet1', 'petName': 'Rex', 'category': 'dog'},
          ],
        };
      }
      return <String, dynamic>{'posts': <dynamic>[], 'bookings': <dynamic>[], 'sitters': <dynamic>[], 'walkers': <dynamic>[], 'blocks': <dynamic>[], 'notifications': <dynamic>[], 'conversations': <dynamic>[], 'count': 0};
    };
    lotdPhone(tester, width: 393, height: 852);
    final GlobalKey k = GlobalKey();
    await tester.pumpWidget(RepaintBoundary(key: k, child: lotdApp(
        const HomeScreen(),
        // 661 (PAM) — HOME661_DARK=1 : même écran en thème sombre.
        brightness: Platform.environment['HOME661_DARK'] == '1' ? Brightness.dark : Brightness.light,
      )));
    await loadOwnerReach655();
    await tester.pump(const Duration(seconds: 7));
    await lotdSettle(tester, frames: 10);
    expect(tester.takeException(), isNull);
    if (_shots.isEmpty) return;
    final RenderRepaintBoundary b = tester.renderObject(find.byKey(k)) as RenderRepaintBoundary;
    debugDisableShadows = false;
    b.markNeedsPaint();
    await tester.pump();
    try {
      await tester.runAsync(() async {
        final ui.Image img = await b.toImage(pixelRatio: 2);
        final data = await img.toByteData(format: ui.ImageByteFormat.png);
        Directory(_shots).createSync(recursive: true);
        File('$_shots/$_name.png').writeAsBytesSync(data!.buffer.asUint8List());
      });
    } finally {
      debugDisableShadows = true;
      b.markNeedsPaint();
      await tester.pump();
    }
  });
}
