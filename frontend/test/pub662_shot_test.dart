// 662 (PAM) — captures « Publier ma demande » zéro gris (retour de Daniel du 11/12/2026).
//   PUB662_SHOT=/Users/rocky/hopetsit-social/captures_661/retour_daniel flutter test test/pub662_shot_test.dart
// Sans PUB662_SHOT : n'écrit rien (chaque écran est quand même construit et contrôlé :
// aucune exception, bouton « Publier » visible et jamais coupé).
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/controllers/publish_reservation_request_controller.dart';
import 'package:hopetsit/services/supply_city600.dart';
import 'package:hopetsit/utils/publish_draft600.dart';
import 'package:hopetsit/views/pet_owner/posts/my_posts_screen.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/views/profile/widgets/contact_info_gate.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'home640_harness.dart';
import 'lotd_harness.dart';

String get _dir => Platform.environment['PUB662_SHOT'] ?? '';
const Key _kRoot = Key('pub662_root');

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
      for (final n in <String>['${fam}_${weights[face]}', '${fam}_${weights[face]}italic', fam]) {
        await (FontLoader(n)..addFont(Future<ByteData>.value(ByteData.view(bytes.buffer)))).load();
      }
    }
  }
}

Future<void> _shot(WidgetTester t, String name) async {
  if (_dir.isEmpty) return;
  final RenderRepaintBoundary b = t.renderObject(find.byKey(_kRoot)) as RenderRepaintBoundary;
  debugDisableShadows = false;
  b.markNeedsPaint();
  await t.pump();
  try {
    await t.runAsync(() async {
      final ui.Image img = await b.toImage(pixelRatio: 2);
      final data = await img.toByteData(format: ui.ImageByteFormat.png);
      Directory(_dir).createSync(recursive: true);
      File('$_dir/$name.png').writeAsBytesSync(data!.buffer.asUint8List());
    });
  } finally {
    debugDisableShadows = true;
    b.markNeedsPaint();
    await t.pump();
  }
}

Finder _k(String k) => find.byKey(Key(k), skipOffstage: false);
PublishReservationRequestController get _c => Get.find<PublishReservationRequestController>();

Map<String, dynamic> _pet(String id, String name, String cat) =>
    <String, dynamic>{'id': id, '_id': id, 'petName': name, 'category': cat};

void _serve() {
  lotdResponder = (http) {
    final p = http.url.path;
    if (http.method == 'GET' && p.contains('/pets')) {
      return <String, dynamic>{
        'pets': <dynamic>[_pet('pet1', 'Rex', 'dog'), _pet('pet2', 'Mia', 'cat')],
      };
    }
    if (p.endsWith('/posts/my') || p.endsWith('/posts')) {
      return <String, dynamic>{
        'posts': <dynamic>[
          <String, dynamic>{
            'id': 'p1',
            '_id': 'p1',
            'postType': 'request',
            'status': 'open',
            'body': '',
            'startDate': '2026-12-17T00:00:00.000Z',
            'endDate': '2026-12-17T00:00:00.000Z',
            'serviceTypes': <String>['dog_walking'],
            'walkDurationMinutes': 60,
            'budget': 15,
            'budgetCurrency': 'EUR',
            'ownerPriceFixed': true,
            'serviceLocation': 'pickup',
            'location': <String, dynamic>{'city': 'Paris', 'lat': -35, 'lng': -30},
            'createdAt': '2026-12-11T08:00:00.000Z',
            'pets': <dynamic>[_pet('pet1', 'Rex', 'dog')],
            'owner': <String, dynamic>{'id': 'u-test', '_id': 'u-test', 'name': 'Camille Durand', 'email': '', 'avatar': ''},
          },
        ],
      };
    }
    if (p.endsWith('/posts/media') || p.endsWith('/posts/requests')) return <String, dynamic>{'posts': <dynamic>[]};
    return <String, dynamic>{
      'posts': <dynamic>[], 'applications': <dynamic>[], 'bookings': <dynamic>[], 'notifications': <dynamic>[],
    };
  };
}

Future<void> _open(WidgetTester t, {double width = 360, double height = 780, Brightness b = Brightness.light}) async {
  lotdPhone(t, width: width, height: height);
  await t.pumpWidget(RepaintBoundary(
    key: _kRoot,
    child: lotdApp(const PublishReservationRequestScreen(), brightness: b),
  ));
  await lotdSettle(t, frames: 6);
  expect(t.takeException(), isNull);
}

Future<void> _tap(WidgetTester t, Finder f) async {
  await t.ensureVisible(f);
  await lotdSettle(t, frames: 1);
  await t.tap(f);
  await lotdSettle(t, frames: 3);
}

/// Rex + promenade + dans deux jours + 15 € (le jour posé directement).
Future<void> _fill(WidgetTester t) async {
  await _tap(t, _k('dem661_pet_pet1'));
  await _tap(t, _k('dates620_service_dog_walking'));
  // 671 — toujours dans deux jours : une date fixe finit par être passée.
  final DateTime now = DateTime.now();
  _c.startDate.value = DateTime(now.year, now.month, now.day + 2);
  _c.onDatesChanged();
  _c.setWalkTime663(const TimeOfDay(hour: 10, minute: 30)); // 663 — heure de départ demandée
  await lotdSettle(t, frames: 2);
  await _tap(t, _k('pub662_price_15'));
  FocusManager.instance.primaryFocus?.unfocus();
  await lotdSettle(t, frames: 3);
}

void _buttonVisible(WidgetTester t, double height) {
  final r = t.getRect(_k('dem661_publish'));
  expect(r.bottom, lessThanOrEqualTo(height), reason: 'bouton « Publier » jamais coupé');
  expect(r.height, greaterThanOrEqualTo(48));
}

void main() {
  setUpAll(() async {
    await initializeDateFormatting('fr');
    await _fonts();
  });
  setUp(() async {
    await lotdSetUp(role: 'owner');
    resetSupplyCache600();
    clearPublishDraft600();
    _serve();
  });
  tearDown(() async {
    await Get.deleteAll(force: true);
    Get.reset();
  });

  testWidgets('20 · vide', (t) async {
    await _open(t);
    _buttonVisible(t, 780);
    await _shot(t, '20_publier_vide');
  });

  testWidgets('21 · service choisi', (t) async {
    await _open(t);
    await _tap(t, _k('dem661_pet_pet1'));
    await _tap(t, _k('dates620_service_dog_walking'));
    await t.drag(find.byType(Scrollable).first, const Offset(0, -150));
    await lotdSettle(t, frames: 3);
    expect(t.takeException(), isNull);
    await _shot(t, '21_publier_service_choisi');
  });

  testWidgets('22 · jour (calendrier ouvert)', (t) async {
    await _open(t);
    await _tap(t, _k('dem661_pet_pet1'));
    await _tap(t, _k('dates620_service_pet_sitting'));
    await _tap(t, _k('dem661_day_start'));
    await lotdSettle(t, frames: 4);
    expect(find.byType(DatePickerDialog), findsOneWidget);
    await _shot(t, '22_publier_jour');
    final int today = DateTime.now().day; // 671 — aujourd'hui : toujours affiché et choisissable
    await t.tap(find.descendant(of: find.byType(DatePickerDialog), matching: find.text('$today')).last);
    await lotdSettle(t, frames: 2);
    await t.tap(find.text('OK'));
    await lotdSettle(t, frames: 4);
    expect(_c.startDate.value?.day, today);
    await _shot(t, '22b_publier_jour_choisi');
  });

  testWidgets('23 · prix', (t) async {
    await _open(t);
    await _fill(t);
    await t.ensureVisible(_k('price661_recap'));
    await lotdSettle(t, frames: 3);
    await _shot(t, '23_publier_prix');
  });

  testWidgets('24 · prêt', (t) async {
    await _open(t);
    await _fill(t);
    await t.ensureVisible(_k('dem661_more'));
    await lotdSettle(t, frames: 3);
    expect(_c.firstMissingField, isNull);
    expect(_k('pub662_recap'), findsOneWidget);
    _buttonVisible(t, 780);
    await _shot(t, '24_publier_pret');
  });

  testWidgets('27 · sombre', (t) async {
    await _open(t, b: Brightness.dark);
    await _fill(t);
    await t.drag(find.byType(Scrollable).first, const Offset(0, -150));
    await lotdSettle(t, frames: 3);
    expect(t.takeException(), isNull);
    _buttonVisible(t, 780);
    await _shot(t, '27_publier_sombre');
  });

  testWidgets('28 · 320 dp, texte ×1,3', (t) async {
    t.platformDispatcher.textScaleFactorTestValue = 1.3;
    addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
    await _open(t, width: 320, height: 640);
    await _tap(t, _k('dem661_pet_pet1'));
    await _tap(t, _k('dates620_service_pet_sitting'));
    expect(t.takeException(), isNull);
    _buttonVisible(t, 640);
    await _shot(t, '28_publier_320');
  });

  testWidgets('25 · feuille « Complète tes coordonnées »', (t) async {
    lotdPhone(t, width: 360, height: 780);
    await t.pumpWidget(RepaintBoundary(
      key: _kRoot,
      child: lotdApp(Builder(
        builder: (BuildContext ctx) => Scaffold(
          body: Backdrop661(
            child: Center(
              child: TextButton(
                key: const Key('open_sheet'),
                onPressed: () => showContactInfoSheet(ctx, role: 'owner'),
                child: const Text('ouvrir'),
              ),
            ),
          ),
        ),
      )),
    ));
    await lotdSettle(t, frames: 2);
    await t.tap(find.byKey(const Key('open_sheet')));
    await lotdSettle(t, frames: 6);
    expect(t.takeException(), isNull);
    expect(find.text('Complète tes coordonnées'), findsOneWidget);
    await _shot(t, '25_coordonnees');
  });

  testWidgets('26 · Mes annonces', (t) async {
    lotdPhone(t, width: 360, height: 780);
    await t.pumpWidget(RepaintBoundary(key: _kRoot, child: lotdApp(const MyPostsScreen())));
    await t.pump(const Duration(seconds: 3));
    await lotdSettle(t, frames: 8);
    expect(t.takeException(), isNull);
    await _shot(t, '26_mes_annonces');
  });
}
