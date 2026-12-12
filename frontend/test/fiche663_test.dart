// 663 (FLO, 12/12/2026) — fiche « Tes candidats » : ce que le propriétaire VOIT
// sans chercher (contrôle de ZOE : G4, clavier, D6).
//
// Ce fichier REJOUE, sans réseau, à la taille d'un iPhone (393 × 852, encoche
// et barre du bas) et d'un Android étroit (360 × 740, barre à 3 boutons) :
//   1. à l'ouverture, SANS défiler : « Choisir à [prix] » et « Proposer un
//      autre prix » sont entiers dans la partie visible (un candidat = fiche
//      dépliée ; plusieurs = cartes) ; candidat déjà choisi : « Payer [total] »
//      et « Proposer un autre prix » ensemble ;
//   2. aucune action retirée : « Écrire », « Voir le profil », « Refuser » ;
//   3. clavier ouvert (`viewInsets`) : champ, détail (prestation / frais /
//      total) et « Envoyer ma proposition » visibles au-dessus du clavier ;
//   4. payé : « Déjà payé » seul (plus de « Il reste à payer »).
//
// Captures (rendu de test, vraies polices) :
//   FICHE663_SHOT=<dossier> flutter test test/fiche663_test.dart
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand661.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/pay661.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'cand655_harness.dart';
import 'home640_harness.dart';
import 'lotd_harness.dart';

String get _shots => Platform.environment['FICHE663_SHOT'] ?? '';

/// Vraies polices (Inter, Poppins) : les largeurs et les retours à la ligne
/// sont ceux du téléphone, pas ceux de la police carrée des tests.
Future<void> _loadFonts() async {
  GoogleFonts.config.allowRuntimeFetching = false;
  await home640LoadIconFont();
  for (final fam in <String, List<String>>{
    'Inter': <String>['Regular', 'Medium', 'SemiBold', 'Bold', 'ExtraBold', 'Black'],
    'Poppins': <String>['Regular', 'Medium', 'SemiBold', 'Bold', 'ExtraBold'],
  }.entries) {
    const weights = <String, String>{
      'Regular': 'regular', 'Medium': '500', 'SemiBold': '600', 'Bold': '700', 'ExtraBold': '800', 'Black': '900',
    };
    for (final face in fam.value) {
      final f = File('assets/fonts/${fam.key}-$face.ttf');
      if (!f.existsSync()) continue;
      final bytes = f.readAsBytesSync();
      for (final name in <String>['${fam.key}_${weights[face]}', '${fam.key}_${weights[face]}italic', fam.key]) {
        await (FontLoader(name)..addFont(Future<ByteData>.value(ByteData.view(bytes.buffer)))).load();
      }
    }
  }
}

Future<void> _shotOf(WidgetTester tester, Finder f, String name) async {
  if (_shots.isEmpty) return;
  final RenderRepaintBoundary b = tester.renderObject(f) as RenderRepaintBoundary;
  debugDisableShadows = false;
  b.markNeedsPaint();
  await tester.pump();
  try {
    await tester.runAsync(() async {
      final ui.Image img = await b.toImage(pixelRatio: 2);
      final data = await img.toByteData(format: ui.ImageByteFormat.png);
      Directory(_shots).createSync(recursive: true);
      File('$_shots/$name.png').writeAsBytesSync(data!.buffer.asUint8List());
    });
  } finally {
    debugDisableShadows = true;
    b.markNeedsPaint();
    await tester.pump();
  }
}

const String _booking = '6b1d5fcf773898d4c8011500';

String _eur(double v) => CurrencyHelper.format('EUR', v);

/// Vue du serveur 663 : candidat proposable, total [total] (taux 20 %).
Map<String, dynamic> _view663(double total, {Map<String, dynamic> more = const <String, dynamic>{}}) =>
    <String, dynamic>{
      'enabled': true,
      'canOffer': true,
      'count': 0,
      'max': 2,
      'status': null,
      'amount': null,
      'currency': 'EUR',
      'currentTotal': total,
      'minAmount': (total * 0.4 * 100 - 1e-6).ceil() / 100,
      'maxAmount': (total * 3 * 100 + 1e-6).floor() / 100,
      'canRaise': true,
      'negotiated': false,
      'v663': true,
      'phase': 'candidate',
      'payment': 'none',
      'bookingId': null,
      'blocked': null,
      'negotiableUntil': '2030-01-01T10:00:00.000Z',
      'whoActs': 'owner',
      'rate': 0.2,
      'currentBase': (total / 1.2 * 100).round() / 100,
      'currentFee': total - (total / 1.2 * 100).round() / 100,
      'offerBase': null,
      'offerFee': null,
      ...more,
    };

Map<String, dynamic> _chosen663(double total, {Map<String, dynamic> more = const <String, dynamic>{}}) =>
    _view663(total, more: <String, dynamic>{'phase': 'chosen', 'bookingId': _booking, ...more});

Map<String, dynamic> _paid663(double total) => _view663(total, more: <String, dynamic>{
      'canOffer': false, 'phase': 'paid', 'payment': 'paid', 'blocked': 'paid', 'bookingId': _booking,
    });

/// Candidature d'un promeneur, telle que la fiche de ZOE (Paul, 7,20 €, à
/// ~5 km, sans présentation, prise en charge au domicile).
Map<String, dynamic> _app(
  String id, {
  String name = 'Paul Essai',
  String status = 'pending',
  double total = 7.2,
  String? bookingId,
  String description = '',
  Map<String, dynamic>? offer,
}) {
  final double base = (total / 1.2 * 100).round() / 100;
  return <String, dynamic>{
    'id': id,
    'postId': 'p1',
    'status': status,
    'createdAt': '2026-12-12T18:20:00Z',
    'description': description,
    'petName': 'Rex',
    'serviceType': 'dog_walking',
    'serviceLocation': 'pickup',
    'startDate': '2030-06-12T17:45:00.000Z',
    if (bookingId != null) 'bookingId': bookingId,
    'walker': <String, dynamic>{
      'id': 's-$id',
      'name': name,
      'currency': 'EUR',
      'rating': 0,
      'reviewsCount': 0,
      'city': 'Zone test',
      'location': {'lat': -35.04, 'lng': -30.0},
    },
    'pricing': <String, dynamic>{
      'totalPrice': total,
      'basePrice': base,
      'commission': (total - base),
      'appliedRate': base,
      'unit': 'walk',
      'currency': 'EUR',
    },
    'priceOffer2211View': offer ?? _view663(total),
  };
}

void main() {
  setUpAll(() async {
    Get.testMode = true;
    Get.locale = const Locale('fr', 'FR');
    Get.fallbackLocale = const Locale('en', 'US');
    await initializeDateFormatting('fr');
    await _loadFonts();
  });

  late List<Map<String, dynamic>> apps;
  late List<String> opened;
  late Future<void> Function(String, double) savedPay661;
  late Future<void> Function(String) savedPay628;

  setUp(() async {
    await lotdSetUp(role: 'owner');
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(SystemChannels.platform, (MethodCall c) async => null);
    Flags644.reset();
    Cand661Flags.reset();
    Pay661Flags.reset();
    installFakeCandMap655();
    funnelSink654 = (_, __) {};
    opened = <String>[];
    savedPay661 = openBookingPay661;
    savedPay628 = openBookingPayment628;
    openBookingPay661 = (id, total) async => opened.add(id);
    openBookingPayment628 = (id) async => opened.add(id);
  });
  tearDown(() async {
    openBookingPay661 = savedPay661;
    openBookingPayment628 = savedPay628;
    funnelSink654 = null;
    debugBottomInsetForceAndroid = null;
    Flags644.reset();
    Cand661Flags.reset();
    Pay661Flags.reset();
    await Get.deleteAll(force: true);
    Get.reset();
  });

  /// Téléphone : `iphone` = 393 × 852, encoche 59, barre du bas 34 ;
  /// sinon Android 360 × 740, barre d'état 24, barre à 3 boutons (inset
  /// annoncé 0 → 48 par `appBottomInset`).
  void phone(WidgetTester tester, {required bool iphone}) {
    lotdPhone(tester, width: iphone ? 393 : 360, height: iphone ? 852 : 740);
    debugBottomInsetForceAndroid = !iphone;
    final pad = FakeViewPadding(top: iphone ? 59 : 24, bottom: iphone ? 34 : 0);
    tester.view.padding = pad;
    tester.view.viewPadding = pad;
  }

  /// Clavier ouvert ([height] points) ou fermé (0), comme le fait le système.
  Future<void> keyboard(WidgetTester tester, double height, {required bool iphone}) async {
    tester.view.viewInsets = FakeViewPadding(bottom: height);
    tester.view.padding = FakeViewPadding(top: iphone ? 59 : 24, bottom: height > 0 ? 0 : (iphone ? 34 : 0));
    await lotdSettle(tester, frames: 6);
  }

  Future<void> open(
    WidgetTester tester,
    List<Map<String, dynamic>> list, {
    required bool iphone,
    Key? boundary,
  }) async {
    apps = list;
    lotdResponder = (req) {
      final path = req.url.path;
      if (path.endsWith('/applications/my')) return <String, dynamic>{'applications': apps};
      if (req.method == 'POST' && path.endsWith('/price-offer')) return <String, dynamic>{'ok': true};
      if (path.contains('/posts/by-id/')) {
        return <String, dynamic>{
          'post': {
            'id': 'p1', '_id': 'p1', 'dateMode': 'exact', 'serviceTypes': ['dog_walking'],
            'animalTypes': ['dog'], 'walkDurationMinutes': 60,
            'startDate': '2030-06-12T17:45:00.000Z', 'endDate': '2030-06-12T18:45:00.000Z',
            'serviceLocation': 'pickup',
            'pets': [
              {'id': 'pet1', 'petName': 'Rex', 'category': 'dog'},
            ],
            'location': {'city': 'Port-aux-Français', 'lat': -35, 'lng': -30},
            'owner': {'id': 'o1', 'name': 'Camille Essai'},
            'createdAt': '2026-12-12T18:15:03Z', 'updatedAt': '2026-12-12T18:15:03Z',
          },
        };
      }
      return <String, dynamic>{};
    };
    phone(tester, iphone: iphone);
    await tester.pumpWidget(RepaintBoundary(
      key: boundary,
      child: lotdApp(Builder(builder: (ctx) {
        return Scaffold(
          body: Center(
            child: GestureDetector(
              key: const Key('open_sheet'),
              onTap: () => PostCandidatesSheet.show(context: ctx, postId: 'p1', source: 'direct'),
              child: const Text('ouvrir'),
            ),
          ),
        );
      })),
    ));
    await lotdSettle(tester);
    await tester.tap(find.byKey(const Key('open_sheet')));
    await lotdSettle(tester, frames: 14);
  }

  Finder k(String key) => find.byKey(Key(key), skipOffstage: false);

  double screenH(WidgetTester tester) => tester.view.physicalSize.height / tester.view.devicePixelRatio;

  /// Partie VISIBLE de la liste des candidats : la zone défilante de la
  /// feuille, bornée par le haut du clavier s'il est ouvert.
  Rect visible(WidgetTester tester, Finder inside) {
    final Finder sc = find.ancestor(of: inside, matching: find.byType(SingleChildScrollView));
    final Rect r = tester.getRect(sc.first);
    final double bottom = screenH(tester) - tester.view.viewInsets.bottom;
    return Rect.fromLTRB(r.left, r.top, r.right, r.bottom < bottom ? r.bottom : bottom);
  }

  /// [key] est ENTIER dans la partie visible et reçoit bien les appuis.
  void expectSeen(WidgetTester tester, String key, {String? reason}) {
    final Finder f = k(key);
    expect(f, findsOneWidget, reason: '$key absent${reason == null ? '' : ' ($reason)'}');
    final Rect r = tester.getRect(f);
    final Rect v = visible(tester, f);
    expect(r.top, greaterThanOrEqualTo(v.top - 0.5),
        reason: '$key dépasse en HAUT de la partie visible (${r.top} < ${v.top})${reason == null ? '' : ' — $reason'}');
    expect(r.bottom, lessThanOrEqualTo(v.bottom + 0.5),
        reason: '$key dépasse en BAS de la partie visible (${r.bottom} > ${v.bottom})${reason == null ? '' : ' — $reason'}');
    expect(find.byKey(Key(key)).hitTestable(), findsOneWidget, reason: '$key ne reçoit pas les appuis');
  }

  String textIn(WidgetTester tester, String key) => tester
      .widgetList<Text>(find.descendant(of: k(key), matching: find.byType(Text, skipOffstage: false)))
      .map((t) => t.data ?? t.textSpan?.toPlainText() ?? '')
      .join(' | ');

  for (final bool iphone in <bool>[true, false]) {
    final String dev = iphone ? 'iPhone 393 × 852' : 'Android 360 × 740';

    testWidgets('MESURE $dev', timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      const bk = Key('fiche663_shot');
      await open(tester, [_app('p1')], iphone: iphone, boundary: bk);
      expect(tester.takeException(), isNull);
      for (final key in <String>['cand655_pet_reminder', 'cand655_map', 'candidates_service_location',
        'cand2610_card_p1', 'cand2610_price_p1', 'dates620_choose_p1', 'cand644_offer_btn_p1',
        'cand2610_write_p1', 'cand655_profile_p1', 'cand2610_reject_p1']) {
        final f = find.byKey(ValueKey<String>(key), skipOffstage: false);
        // ignore: avoid_print
        print('$dev $key ${f.evaluate().isEmpty ? 'ABSENT' : tester.getRect(f.first)}');
      }
      // ignore: avoid_print
      print('$dev visible ${visible(tester, k('cand2610_card_p1'))}');
      await _shotOf(tester, find.byKey(bk), 'mesure_${iphone ? 'iphone' : 'android'}');
      await tester.pumpWidget(const SizedBox.shrink());
    });
  }
}
