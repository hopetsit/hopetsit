// Lot 9 (BOB A, ordre de Daniel « corrige tout de suite ») — accueil
// propriétaire, onglet Pet-sitters, VRAI écran (faux serveur) :
//   1. la bande « Publier… » ne touche ni ne chevauche JAMAIS un bouton de
//      carte, à tout moment du défilement, jusqu'au dernier ;
//      libellés distincts : « Demander à Inès » / « Publier pour tous les gardiens » ;
//   2. filtres « Animaux » / « Dates » en entier (320 dp × 1,5, 9 langues) ;
//   3. « À ~2 km de toi » (entier avec « ~ ») ;
//   4. une seule mention du nombre de résultats.
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/pet_owner/home/home_screen.dart';

import 'lotd_harness.dart';

const double kLat = -35.2;
const double kLng = -30.4;
({double lat, double lng}) eastKm(double km) =>
    (lat: kLat, lng: kLng + km / (111.32 * math.cos(kLat * math.pi / 180)));

const _names = <String>['Inès Petit', 'Hugo Bernard', 'Léa Moreau', 'Nora L.', 'Sami Diallo', 'Zoé Martin', 'Yanis Roux'];

Map<String, dynamic> _sitter(int i) {
  final km = 2.1 + i * 1.3;
  final p = eastKm(km);
  return <String, dynamic>{
    'id': 's$i',
    'name': _names[i],
    'email': 's$i@example.test',
    'city': 'Zone test',
    'location': <String, dynamic>{'type': 'Point', 'coordinates': <double>[p.lng, p.lat]},
    'distanceInMeters': (km * 1000).round(),
    'dailyRate': 30,
    'currency': 'EUR',
  };
}

const List<Locale> kLocales = <Locale>[
  Locale('fr', 'FR'), Locale('en', 'US'), Locale('es', 'ES'), Locale('de', 'DE'), Locale('it', 'IT'),
  Locale('pt', 'PT'), Locale('pl', 'PL'), Locale('ko', 'KR'), Locale('ja', 'JP'),
];

Finder _k(String k) => find.byKey(ValueKey<String>(k));

Future<void> _open(WidgetTester t, {double w = 393, double h = 852, double scale = 1, Locale locale = const Locale('fr', 'FR')}) async {
  lotdPhone(t, width: w, height: h);
  if (scale != 1) {
    t.platformDispatcher.textScaleFactorTestValue = scale;
    addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
  }
  await t.pumpWidget(lotdApp(const HomeScreen(), locale: locale));
  await t.pump(const Duration(seconds: 7)); // délai GPS (sans plugin)
  await lotdSettle(t, frames: 8);
  if (_k('owner_results_header').evaluate().isEmpty) {
    await t.ensureVisible(find.text('home_segment_sitters'.tr).first);
    await lotdSettle(t, frames: 2);
    await t.tap(find.text('home_segment_sitters'.tr).first);
    await lotdSettle(t, frames: 4);
  }
  // 661 — la carte principale et l'accès PawMap passent AVANT la liste des
  // gardiens : on amène les onglets de la liste en haut de l'écran, comme le
  // ferait l'utilisateur, puis les contrôles de la bande restent les mêmes.
  final Finder tabs = find.text('home_segment_sitters'.tr, skipOffstage: false);
  if (tabs.evaluate().isNotEmpty) {
    await t.ensureVisible(tabs.first);
    await lotdSettle(t, frames: 4);
  }
}

/// Aucun bouton de carte VISIBLE (partie dans la fenêtre de la liste) ne
/// recoupe la bande posée ; la liste s'arrête au-dessus du fond de la bande.
void _noOverlap(WidgetTester t, String why, {String cta = 'sitter_card_cta'}) {
  final band = _k('owner_publish_docked655');
  if (band.evaluate().isEmpty) return;
  final Rect pill = t.getRect(band);
  final Rect view = t.getRect(find.byType(CustomScrollView).first);
  expect(view.bottom, lessThanOrEqualTo(pill.top - 8),
      reason: '$why — la liste ($view) descend sous la bande (pilule $pill)');
  for (final e in _k(cta).evaluate()) {
    final ro = e.renderObject as RenderBox?;
    if (ro == null || !ro.attached || !ro.hasSize) continue;
    final Rect r = MatrixUtils.transformRect(ro.getTransformTo(null), Offset.zero & ro.size);
    final Rect vis = r.intersect(view);
    if (vis.isEmpty || vis.height <= 0 || vis.width <= 0) continue;
    expect(vis.overlaps(pill), isFalse, reason: '$why — bouton visible $vis recoupe la pilule $pill');
  }
}

void main() {
  setUp(() async {
    await lotdSetUp(role: 'owner');
    await GetStorage().write(StorageKeys.userProfile, <String, dynamic>{
      'id': 'u-test', '_id': 'u-test', 'name': 'Camille Durand', 'email': 'camille@example.test', 'role': 'owner',
      'city': 'Zone test',
      'location': <String, dynamic>{'city': 'Zone test', 'country': 'Test', 'lat': kLat, 'lng': kLng},
    });
    const geo = MethodChannel('flutter.baseflow.com/geolocator');
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(geo, (MethodCall c) async => throw MissingPluginException(c.method));
    lotdResponder = (req) {
      if (req.url.path.endsWith('/sitters/nearby')) {
        return <String, dynamic>{'sitters': <Map<String, dynamic>>[for (var i = 0; i < 7; i++) _sitter(i)]};
      }
      if (req.url.path.endsWith('/walkers/nearby')) {
        return <String, dynamic>{
          'walkers': <Map<String, dynamic>>[
            for (var i = 0; i < 7; i++) <String, dynamic>{..._sitter(i), 'id': 'w$i', 'walkRate': 20, 'role': 'walker'},
          ],
        };
      }
      return <String, dynamic>{
        'pets': <dynamic>[], 'posts': <dynamic>[], 'notifications': <dynamic>[], 'blocks': <dynamic>[],
        'bookings': <dynamic>[], 'applications': <dynamic>[], 'conversations': <dynamic>[], 'count': 0,
      };
    };
  });

  testWidgets('A1 bande : jamais sur un bouton, du haut jusqu\'au dernier ; libellés distincts', (t) async {
    await _open(t);
    expect(t.takeException(), isNull);
    expect(find.text('Demander à Inès'), findsOneWidget);
    expect(find.text('Demander à Nora'), findsNothing, reason: 'pas encore à l\'écran');
    final scroll = find.byType(Scrollable).first;
    var sawBand = false;
    var sawNora = false;
    for (var i = 0; i < 40; i++) {
      if (find.text('Demander à Nora').evaluate().isNotEmpty) sawNora = true;
      expect(find.textContaining('L..'), findsNothing);
      await t.drag(scroll, const Offset(0, -120));
      await lotdSettle(t, frames: 2);
      if (_k('owner_publish_docked655').evaluate().isNotEmpty) {
        sawBand = true;
        expect(find.descendant(of: _k('owner_publish_docked655'), matching: find.text('Publier pour tous les gardiens')),
            findsOneWidget);
      }
      _noOverlap(t, 'pas $i');
    }
    expect(sawBand, isTrue, reason: 'la bande apparaît après le défilement');
    // Fin de liste : le DERNIER bouton est entièrement visible au-dessus de la bande.
    final last = _k('sitter_card_cta').evaluate().last;
    final ro = last.renderObject! as RenderBox;
    final Rect r = MatrixUtils.transformRect(ro.getTransformTo(null), Offset.zero & ro.size);
    final Rect b = t.getRect(_k('owner_publish_docked655'));
    expect(r.bottom, lessThanOrEqualTo(b.top), reason: 'dernier bouton $r, bande $b');
    expect(find.text('Demander à Yanis'), findsOneWidget);
    expect(sawNora, isTrue, reason: '« Nora L. » → « Demander à Nora » (prénom seul)');
    await t.pump(const Duration(seconds: 10)); // minuteries de l'écran (rafraîchissements différés)
  });

  testWidgets('A1 onglet Promeneurs : « Publier pour tous les promeneurs », jamais sur « Demander à … »', (t) async {
    await _open(t);
    await t.ensureVisible(find.text('home_segment_walkers'.tr).first);
    await lotdSettle(t, frames: 2);
    await t.tap(find.text('home_segment_walkers'.tr).first);
    await lotdSettle(t, frames: 6);
    expect(_k('walker_card_cta'), findsWidgets);
    final scroll = find.byType(Scrollable).first;
    var sawBand = false;
    for (var i = 0; i < 40; i++) {
      await t.drag(scroll, const Offset(0, -120));
      await lotdSettle(t, frames: 2);
      if (_k('owner_publish_docked655').evaluate().isNotEmpty) {
        sawBand = true;
        expect(find.descendant(of: _k('owner_publish_docked655'), matching: find.text('Publier pour tous les promeneurs')),
            findsOneWidget);
      }
      _noOverlap(t, 'promeneurs pas $i', cta: 'walker_card_cta');
    }
    expect(sawBand, isTrue);
    await t.pump(const Duration(seconds: 10));
  });

  testWidgets('A3/A4 : « À ~2 km de toi », un seul compteur', (t) async {
    await _open(t);
    expect(find.textContaining('~2 km'), findsWidgets);
    expect(find.textContaining(RegExp(r'\d[,.]\d km')), findsNothing, reason: 'jamais de décimale');
    expect(_k('owner_results_header'), findsOneWidget);
    expect(find.textContaining('résultats trouvés'), findsNothing);
    expect(find.textContaining('7 gardiens'), findsOneWidget);
  });

  for (final loc in kLocales) {
    testWidgets('A1b/A2 ${loc.languageCode} 320 dp × 1,5 : filtres et boutons en entier', (t) async {
      await _open(t, w: 320, h: 2400, scale: 1.5, locale: loc);
      expect(t.takeException(), isNull);
      for (final key in const ['lot9_filter_pets', 'lot9_filter_dates']) {
        expect(find.text(key.tr), findsWidgets, reason: '${loc.languageCode} $key');
      }
      for (final e in find.byType(RichText).evaluate()) {
        final p = e.renderObject! as RenderParagraph;
        final s = p.text.toPlainText();
        final asks = <String>{for (final n in _names) 'lot9_ask_name'.tr.replaceAll('{name}', n.split(' ').first)};
        if (s == 'lot9_filter_pets'.tr || s == 'lot9_filter_dates'.tr || asks.contains(s)) {
          expect(p.didExceedMaxLines, isFalse, reason: '${loc.languageCode} « $s » coupé');
          expect(s.contains('…'), isFalse);
        }
      }
      final first = 'lot9_ask_name'.tr.replaceAll('{name}', 'Inès');
      expect(find.text(first), findsWidgets, reason: loc.languageCode);
    });
  }
}
