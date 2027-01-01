// 662 (PAM, 11/12/2026) — captures de l'accueil PROPRIÉTAIRE repensé, pour
// Daniel (retour sur le build 661 : « aucun gris », « l'accueil owner est
// moche », « une action finie reste affichée »).
//   HOME662_SHOT=<dossier> flutter test test/home662_shot_test.dart
// Sans HOME662_SHOT : vérifie seulement que chaque état se construit sans
// erreur. Données fictives (zone test, aucun vrai compte).
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/pet_owner/home/home_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';

import 'cand655_harness.dart';
import 'home640_harness.dart';
import 'lotd_harness.dart';
import 'zoe676i_dates.dart'; // 676 — une garde finie n'est plus annoncée

String get _shots => Platform.environment['HOME662_SHOT'] ?? '';

String _iso(DateTime d) => d.toUtc().toIso8601String();

Map<String, dynamic> _booking(String id,
    {required String status, required String pay, required DateTime start, Duration len = const Duration(hours: 1)}) {
  return <String, dynamic>{
    'id': id,
    'status': status,
    'paymentStatus': pay,
    'date': _iso(start),
    'startDate': _iso(start),
    'endDate': _iso(start.add(len)),
    'timeSlot': '10:00',
    'petName': 'Rex',
    'serviceType': 'dog_walking',
    'sitter': <String, dynamic>{'id': 's-$id', 'name': 'Nora Lambert', 'currency': 'EUR'},
    'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille Durand'},
    'totalAmount': 24,
    'pricing': <String, dynamic>{'totalPrice': 24, 'currency': 'EUR'},
    if (status == 'completed') 'completedAt': _iso(start.add(len)),
  };
}

Map<String, dynamic> _app(String id, String name, {int minutesAgo = 0}) => <String, dynamic>{
      'id': id,
      'postId': 'p2',
      'status': 'pending',
      'petName': 'Rex',
      'startDate': jour676i(aVenir676i(jours: 5)),
      'endDate': jour676i(aVenir676i(jours: 8)),
      'createdAt': _iso(DateTime.now().subtract(Duration(minutes: minutesAgo))),
      'description': '',
      'sitter': <String, dynamic>{'id': 's-$id', 'name': name, 'currency': 'EUR', 'rating': 4.9, 'reviewsCount': 12},
      'pricing': <String, dynamic>{'totalPrice': 96, 'appliedRate': 30, 'unit': 'day', 'currency': 'EUR'},
    };

Map<String, dynamic> _provider(String id, String name, String role) => <String, dynamic>{
      'id': id,
      'name': name,
      'email': '',
      'city': 'Zone test',
      'rating': 4.8,
      'reviewsCount': 9,
      'currency': 'EUR',
      'dailyRate': 30,
      'location': <String, dynamic>{'city': 'Zone test', 'lat': -35.2, 'lng': -30.4},
    };

Map<String, dynamic> _fav(String id, String name, String role,
        {String city = 'Paris', double rating = 4.9, String key = 'addedAt'}) =>
    <String, dynamic>{
      'providerId': id,
      'providerRole': role,
      key: '2026-12-08T10:00:00.000Z',
      'provider': <String, dynamic>{
        'id': id, 'name': name, 'firstName': name.split(' ').first, 'role': role, 'city': city, 'rating': rating,
      },
    };

/// Vignettes à noms et villes LONGS (Daniel 11/12 : « la ville ne dépasse
/// pas du petit cadre du profil »).
List<Map<String, dynamic>> longFavs662() => <Map<String, dynamic>>[
      _fav('l1', 'john', 'sitter', city: 'Alhama de Murcia', rating: 0),
      _fav('l2', 'Marie-Charlotte Delacroix-Beaumont', 'walker', city: 'Saint-Rémy-lès-Chevreuse', rating: 0),
      _fav('l3', 'Maximilienne', 'sitter', rating: 4.9),
    ];

List<Map<String, dynamic>> longViewed662() => <Map<String, dynamic>>[
      _fav('v1', 'Marie-Charlotte', 'sitter', city: 'Saint-Rémy-lès-Chevreuse', rating: 0, key: 'viewedAt'),
      _fav('v2', 'Jean-Baptiste', 'walker', city: 'Alhama de Murcia', rating: 0, key: 'viewedAt'),
    ];

/// Les 7 états de l'accueil à photographier.
class Scene662 {
  const Scene662(this.name,
      {this.apps = const <Map<String, dynamic>>[],
      this.bookings = const <Map<String, dynamic>>[],
      this.openRequest = false,
      this.dark = false,
      this.width = 360,
      this.height = 800,
      this.scroll = 0,
      this.textScale = 1.0,
      this.favs,
      this.viewed = const <Map<String, dynamic>>[]});
  final String name;
  final List<Map<String, dynamic>> apps;
  final List<Map<String, dynamic>> bookings;
  final bool openRequest;
  final bool dark;
  final double width;
  final double height;

  /// Défilement avant la capture (voir le bas de l'accueil).
  final double scroll;

  /// Taille du texte du téléphone (gros caractères).
  final double textScale;

  /// « Mes préférés » / « Vus récemment » (null = Léa + Hugo).
  final List<Map<String, dynamic>>? favs;
  final List<Map<String, dynamic>> viewed;
}

List<Scene662> scenes662() {
  final now = DateTime.now();
  final DateTime soon = DateTime(now.year, now.month, now.day, 10).add(const Duration(days: 3));
  final DateTime twoDaysAgo = DateTime(now.year, now.month, now.day, 13, 44).subtract(const Duration(days: 2));
  final cands = <Map<String, dynamic>>[
    _app('c1', 'Inès Petit', minutesAgo: 30),
  ];
  return <Scene662>[
    const Scene662('01_owner_rien'),
    const Scene662('02_owner_demande_en_ligne', openRequest: true),
    Scene662('03_owner_candidat', apps: cands, openRequest: true),
    Scene662('04_owner_a_payer',
        bookings: <Map<String, dynamic>>[_booking('b1', status: 'agreed', pay: 'pending', start: soon)]),
    Scene662('05_owner_reservation_a_venir',
        bookings: <Map<String, dynamic>>[_booking('b2', status: 'agreed', pay: 'paid', start: soon)]),
    Scene662('06_owner_apres_terminee', bookings: <Map<String, dynamic>>[
      _booking('b3', status: 'completed', pay: 'paid', start: twoDaysAgo),
    ]),
    Scene662('07_owner_sombre',
        dark: true,
        openRequest: true,
        bookings: <Map<String, dynamic>>[_booking('b2', status: 'agreed', pay: 'paid', start: soon)]),
    const Scene662('08_owner_rien_320', width: 320, height: 640),
    Scene662('09_owner_bas_onglets', openRequest: true, scroll: 700),
    const Scene662('10_owner_rien_sombre', dark: true),
    const Scene662('11_owner_gros_caracteres', width: 320, height: 720, textScale: 1.3),
    Scene662('12_owner_preferes_ville_longue',
        width: 320, height: 800, textScale: 1.3, scroll: 640, favs: longFavs662(), viewed: longViewed662()),
  ];
}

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

/// Faux serveur de l'accueil propriétaire pour une scène.
void serveScene662(Scene662 s) {
  lotdResponder = (http.Request req) {
    final p = req.url.path;
    if (p.endsWith('/users/me/profile')) {
      return <String, dynamic>{
        'profile': <String, dynamic>{'id': 'u-test', 'name': 'Camille Durand', 'email': '', 'city': 'Zone test'},
      };
    }
    if (p.endsWith('/applications/my')) return <String, dynamic>{'applications': s.apps};
    if (p.endsWith('/bookings/my')) return <String, dynamic>{'bookings': s.bookings};
    if (p.endsWith('/pets/me') || p.endsWith('/pets')) {
      return <String, dynamic>{
        'pets': <dynamic>[<String, dynamic>{'id': 'pet1', '_id': 'pet1', 'petName': 'Rex', 'category': 'dog'}],
      };
    }
    if (p.endsWith('/supply/city')) return <String, dynamic>{'sitters': 18, 'walkers': 9, 'total': 27};
    if (p.endsWith('/users/me/favorites')) {
      return <String, dynamic>{
        'favorites': s.favs ?? <dynamic>[_fav('f1', 'Léa Martin', 'sitter'), _fav('f2', 'Hugo Roux', 'walker')],
      };
    }
    if (p.endsWith('/users/me/viewed-providers')) return <String, dynamic>{'viewed': s.viewed};
    if (p.endsWith('/sitters/nearby') || p.endsWith('/sitters')) {
      return <String, dynamic>{
        'sitters': <dynamic>[
          _provider('n1', 'Léa Martin', 'sitter'),
          _provider('n2', 'Inès Petit', 'sitter'),
          _provider('n3', 'Sarah Cohen', 'sitter'),
        ],
      };
    }
    if (p.endsWith('/walkers/nearby') || p.endsWith('/walkers')) {
      return <String, dynamic>{
        'walkers': <dynamic>[
          _provider('w1', 'Hugo Roux', 'walker'),
          _provider('w2', 'Tom Bernard', 'walker'),
        ],
      };
    }
    if (p.endsWith('/posts/my')) {
      if (!s.openRequest) return <String, dynamic>{'posts': <dynamic>[]};
      return <String, dynamic>{
        'posts': <dynamic>[
          <String, dynamic>{
            'id': 'p2',
            'postType': 'request',
            'status': 'open',
            'serviceTypes': <String>['pet_sitting'],
            'reach0512': <String, dynamic>{'notified': 12, 'candidates': s.apps.length, 'pending': s.apps.length},
          },
        ],
        'reachSummary655': <String, dynamic>{
          'requests': 1, 'notified': 12, 'candidates': s.apps.length, 'pending': s.apps.length, 'latestPostId': 'p2',
        },
      };
    }
    if (p.endsWith('/posts') && s.openRequest) {
      return <String, dynamic>{
        'posts': <dynamic>[
          <String, dynamic>{
            'id': 'p2',
            'postType': 'text',
            'body': 'Garde de Rex',
            'startDate': '2026-12-25T09:00:00.000Z',
            'endDate': '2026-12-28T18:00:00.000Z',
            'serviceTypes': <String>['pet_sitting'],
            'location': <String, dynamic>{'city': 'Zone test', 'lat': -35, 'lng': -30},
            'createdAt': '2026-12-01T10:00:00.000Z',
            'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille Durand', 'email': '', 'avatar': ''},
          },
        ],
      };
    }
    return <String, dynamic>{
      'posts': <dynamic>[], 'bookings': <dynamic>[], 'sitters': <dynamic>[], 'walkers': <dynamic>[],
      'blocks': <dynamic>[], 'notifications': <dynamic>[], 'conversations': <dynamic>[], 'count': 0,
    };
  };
}

Future<void> setUpOwnerHome662() async {
  await lotdSetUp(role: 'owner');
  await GetStorage().write(StorageKeys.userProfile, <String, dynamic>{
    'id': 'u-test',
    '_id': 'u-test',
    'name': 'Camille Durand',
    'email': 'camille@example.test',
    'role': 'owner',
    'city': 'Zone test',
    'location': <String, dynamic>{'city': 'Zone test', 'country': 'Test', 'lat': -35.2, 'lng': -30.4},
  });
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
}

Future<void> tearDownOwnerHome662() async {
  Flags644.reset();
  ownerReach655.clear();
  ownerReachLoaded655.value = false;
  ownerReachSummary655.value = null;
  await Get.deleteAll(force: true);
  Get.reset();
}

/// Ouvre l'accueil pour [s] (faux serveur déjà posé).
Future<GlobalKey> openOwnerHome662(WidgetTester tester, Scene662 s) async {
  lotdPhone(tester, width: s.width, height: s.height);
  if (s.textScale != 1.0) {
    tester.platformDispatcher.textScaleFactorTestValue = s.textScale;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
  }
  final GlobalKey k = GlobalKey();
  await tester.pumpWidget(RepaintBoundary(
    key: k,
    child: lotdApp(const HomeScreen(), brightness: s.dark ? Brightness.dark : Brightness.light),
  ));
  await loadOwnerReach655();
  await tester.pump(const Duration(seconds: 7));
  await lotdSettle(tester, frames: 10);
  return k;
}

void main() {
  setUpAll(() async {
    await initializeDateFormatting('fr');
    await _fonts();
  });
  setUp(setUpOwnerHome662);
  tearDown(tearDownOwnerHome662);

  for (final s in scenes662()) {
    testWidgets('capture ${s.name}', (tester) async {
      serveScene662(s);
      final k = await openOwnerHome662(tester, s);
      expect(tester.takeException(), isNull);
      if (s.scroll > 0) {
        await tester.drag(find.byType(CustomScrollView).first, Offset(0, -s.scroll));
        await lotdSettle(tester, frames: 10);
        expect(tester.takeException(), isNull);
      }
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
          File('$_shots/${s.name}.png').writeAsBytesSync(data!.buffer.asUint8List());
        });
      } finally {
        debugDisableShadows = true;
        b.markNeedsPaint();
        await tester.pump();
      }
    });
  }
}
