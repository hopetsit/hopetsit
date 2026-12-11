// 661 (PAM, 10/12/2026) — candidatures lisibles (carte « Choisir / Écrire »),
// « Proposer un autre prix » en hausse ET en baisse, palette d'événements.
//
// Captures (rendu de test, vraies polices) :
//   EVENT661_SHOT=<dossier> flutter test test/cand661_test.dart
//   → cand661_avant_{light,dark}.png, cand661_apres_{light,dark}.png,
//     cand661_offre_hausse.png, event661_palette.png
import 'dart:io';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/localization/v565/cand655_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/utils/event_palette661.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand661.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'cand655_harness.dart';
import 'home640_harness.dart';
import 'lotd_harness.dart';

const _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const double _pLat = -35, _pLng = -30;
/// 662 — largeur des captures (SHOT_W=360 pour le retour de Daniel).
double get _shotW => double.tryParse(Platform.environment['SHOT_W'] ?? '') ?? 393;
String get _shots => Platform.environment['EVENT661_SHOT'] ?? '';

Map<String, dynamic> _app(
  String id, {
  required String name,
  double dlat = 0.02,
  double total = 120,
  String role = 'sitter',
  bool verified = false,
  double rating = 0,
  int reviews = 0,
  String description = '',
  String? bio,
  Map<String, dynamic>? offer,
}) =>
    <String, dynamic>{
      'id': id,
      'postId': 'p1',
      'status': 'pending',
      'createdAt': '2026-11-20T10:00:00Z',
      'description': description,
      role: <String, dynamic>{
        'id': 's-$id',
        'name': name,
        'currency': 'EUR',
        'rating': rating,
        'reviewsCount': reviews,
        if (bio != null) 'bio': bio,
        if (verified) 'identityVerified': true,
        'location': {'lat': _pLat + dlat, 'lng': _pLng},
      },
      'pricing': <String, dynamic>{'totalPrice': total, 'appliedRate': 5, 'unit': 'day', 'currency': 'EUR'},
      if (offer != null) 'priceOffer2211View': offer,
    };

List<Map<String, dynamic>> _four() => <Map<String, dynamic>>[
      _app('c1', name: 'Léa Martin', dlat: 0.02, total: 96, verified: true, rating: 4.9, reviews: 12,
          description: "J'ai deux chiens à la maison et je travaille de chez moi : Rex ne sera jamais seul."),
      _app('c2', name: 'Tom Petit', dlat: 0.05, total: 84.5, rating: 4.6, reviews: 3,
          bio: 'Étudiant vétérinaire, je promène des chiens depuis 3 ans dans le 17e.'),
      _app('c3', name: 'Zoé Roy', dlat: 0.09, total: 132, role: 'walker'),
      _app('c4', name: 'Maximilienne Dupont-Lefebvre', dlat: 0.2, total: 1184.85, verified: true),
    ];

ApplicationModel _m(Map<String, dynamic> j) => ApplicationModel.fromJson(j);

// ── contraste WCAG ──
double _lin(double c) => c <= 0.04045 ? c / 12.92 : math.pow((c + 0.055) / 1.055, 2.4).toDouble();
double _lum(Color c) => 0.2126 * _lin(c.r) + 0.7152 * _lin(c.g) + 0.0722 * _lin(c.b);
double _contrast(Color a, Color b) {
  final double la = _lum(a), lb = _lum(b);
  return (math.max(la, lb) + 0.05) / (math.min(la, lb) + 0.05);
}

double _hueDist(Color a, Color b) {
  final double d = (HSLColor.fromColor(a).hue - HSLColor.fromColor(b).hue).abs() % 360;
  return math.min(d, 360 - d);
}

Future<void> _loadFonts() async {
  GoogleFonts.config.allowRuntimeFetching = false;
  await home640LoadIconFont();
  // Inter / Poppins embarquées (assets/fonts) sous les noms que google_fonts
  // demande, pour des captures lisibles.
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

void main() {
  setUpAll(() async {
    Get.testMode = true;
    await initializeDateFormatting('fr');
    await _loadFonts();
  });

  group('i18n 661', () {
    test('clés 661 présentes dans les 9 langues, {name}/{price}/{min}/{max} gardés, paquet branché', () {
      final fr = cand655I18n['fr']!;
      final keys = fr.keys.where((k) => k.startsWith('cand661_') || k.startsWith('event661_')).toList();
      expect(keys.length, 20); // + cand661_offer_net (ce que touche le prestataire)
      for (final l in _langs) {
        final m = cand655I18n[l]!;
        for (final k in keys) {
          expect(m[k]?.trim(), isNotEmpty, reason: '$l $k');
          for (final ph in <String>['{name}', '{price}', '{min}', '{max}']) {
            if (fr[k]!.contains(ph)) expect(m[k], contains(ph), reason: '$l $k $ph');
          }
          expect(v565For(l)[k], m[k], reason: 'paquet branché ($l $k)');
        }
      }
    });
  });

  group('proposer un autre prix : hausse et baisse (bug 6 € → 8 €)', () {
    setUp(() {
      Get.locale = const Locale('fr', 'FR');
      Get.addTranslations(<String, Map<String, String>>{'fr_FR': v565For('fr')});
    });

    test('canRaise : 8 € accepté au-dessus de 6 €, bornes min/max, même montant refusé', () {
      expect(offerLocalCheck644(8, min: 2.4, max: 18, canRaise: true, current: 6), '');
      expect(offerLocalCheck644(5, min: 2.4, max: 18, canRaise: true, current: 6), '');
      expect(offerLocalCheck644(18, min: 2.4, max: 18, canRaise: true, current: 6), '');
      expect(offerLocalCheck644(18.01, min: 2.4, max: 18, canRaise: true, current: 6), 'OFFER_TOO_HIGH');
      expect(offerLocalCheck644(2.39, min: 2.4, max: 18, canRaise: true, current: 6), 'OFFER_TOO_LOW');
      expect(offerLocalCheck644(6, min: 2.4, max: 18, canRaise: true, current: 6), 'OFFER_SAME');
      expect(offerLocalCheck644(null, min: 2.4, max: 18, canRaise: true, current: 6), 'OFFER_TOO_LOW');
    });

    test('sans canRaise : règle d\'avant inchangée (strictement sous le total)', () {
      expect(offerLocalCheck644(8, min: 2.4, max: 6), 'OFFER_NOT_LOWER');
      expect(offerLocalCheck644(5, min: 2.4, max: 6), '');
    });

    test('messages des deux nouveaux codes serveur', () {
      expect(offerErrorText644('OFFER_TOO_HIGH', max: 18, currency: 'EUR'), contains('au plus'));
      expect(offerErrorText644('OFFER_TOO_HIGH', max: 18, currency: 'EUR'), contains('18'));
      expect(offerErrorText644('OFFER_SAME', currency: 'EUR', current: 6), contains('prix actuel'));
      expect(offerErrorText644('OFFER_SAME', currency: 'EUR', current: 6), contains('6'));
      expect(offerErrorText644('OFFER_SAME', currency: 'EUR'), "C'est déjà le prix actuel : propose un autre montant.");
      expect(offerErrorText655('OFFER_TOO_HIGH', name: 'Léa', currency: 'EUR', max: 18), contains('au plus'));
      expect(offerErrorText655('OFFER_SAME', name: 'Léa', currency: 'EUR', price: 6), contains('prix actuel'));
      expect(offerErrorText644('OFFER_NOT_LOWER', max: 6, currency: 'EUR'), contains('inférieur'),
          reason: 'OFFER_NOT_LOWER garde son texte');
    });

    test('bornes lues dans la vue serveur', () {
      final raise = _m(_app('x', name: 'A', total: 6, offer: {
        'enabled': true, 'canOffer': true, 'currentTotal': 6, 'minAmount': 2.4, 'maxAmount': 18, 'canRaise': true,
      }));
      final b = offerBounds661(raise);
      expect(b.raise, isTrue);
      expect(b.max, 18);
      expect(b.current, 6);
      expect(offerHint661(raise, 'A', 'EUR'), allOf(contains('Entre'), contains('18'), contains('2,40')));
      final old = _m(_app('y', name: 'B', total: 6, offer: {
        'enabled': true, 'canOffer': true, 'currentTotal': 6, 'minAmount': 2.4,
      }));
      final o = offerBounds661(old);
      expect(o.raise, isFalse);
      expect(o.max, 6, reason: 'ancien serveur : plafond = total actuel');
    });

    test('ce que touche le prestataire = total ÷ (1 + taux), taux lu sur le prix actuel', () {
      // Taux par défaut (20 %) : 8 € → 6,67 €.
      final a = _m(_app('n', name: 'A', total: 6));
      expect(offerNet661(a, 8), 6.67);
      expect(offerNet661(a, null), isNull);
      // Prestataire « Top » à 15 % : base 100, total 115 → 23 € → 20 €.
      final j = _app('t', name: 'T', total: 115);
      (j['pricing'] as Map<String, dynamic>)['basePrice'] = 100;
      expect(offerNet661(_m(j), 23), 20);
    });
  });

  group('présentation du candidat (jamais de trou)', () {
    setUp(() {
      Get.locale = const Locale('fr', 'FR');
      Get.addTranslations(<String, Map<String, String>>{'fr_FR': v565For('fr')});
    });
    test('message > bio > invitation', () {
      expect(candPitch661(_m(_app('a', name: 'A', description: '  Bonjour   Rex ', bio: 'bio')), 'A'),
          (text: 'Bonjour Rex', invite: false));
      expect(candPitch661(_m(_app('b', name: 'B', bio: 'Ma bio')), 'B'), (text: 'Ma bio', invite: false));
      final inv = candPitch661(_m(_app('c', name: 'Zoé')), 'Zoé');
      expect(inv.invite, isTrue);
      expect(inv.text, startsWith('Zoé'));
    });
  });

  group('palette d\'événements 661 (proposition)', () {
    test('8 familles, couleurs distinctes des profils, AA clair et sombre, zéro gris', () {
      expect(kEventPalette661.length, 8);
      final icons = <IconData>{};
      for (final e in kEventPalette661.entries) {
        final s = e.value;
        icons.add(s.icon);
        expect(HSLColor.fromColor(s.color).saturation, greaterThanOrEqualTo(0.25), reason: '${e.key}');
        for (final p in kProfileColors661) {
          expect(_hueDist(s.color, p), greaterThanOrEqualTo(20), reason: '${e.key} trop proche de $p');
        }
        expect(_contrast(s.color, Colors.white), greaterThanOrEqualTo(4.5), reason: '${e.key} sur blanc');
        expect(_contrast(s.color, s.tintLight), greaterThanOrEqualTo(4.5), reason: '${e.key} sur teinte');
        expect(_contrast(s.colorDark, kEventCardDark661), greaterThanOrEqualTo(4.5), reason: '${e.key} sombre');
        expect(_contrast(s.colorDark, s.tintDark), greaterThanOrEqualTo(4.5), reason: '${e.key} sombre teinte');
      }
      expect(icons.length, 8, reason: 'une icône par famille');
      expect(_contrast(kEventStateAction661.color, kEventActionYellowLight661), greaterThanOrEqualTo(4.5));
      expect(_contrast(kEventStateAction661.colorDark, kEventActionYellowDark661), greaterThanOrEqualTo(4.5));
      expect(kEventPalette661[EventKind661.done]!.color, kEventStateConfirmed661.color, reason: 'rose = confirmation');
    });

    testWidgets('planche de la palette (clair + sombre)', (tester) async {
      lotdPhone(tester, width: 760, height: 900);
      Get.addTranslations(<String, Map<String, String>>{'fr_FR': v565For('fr')});
      Get.locale = const Locale('fr', 'FR');
      const k = Key('palette661');
      Widget column(Brightness b) {
        final bool dark = b == Brightness.dark;
        final Color bg = dark ? kEventCardDark661 : Colors.white;
        final Color ink = dark ? const Color(0xFFF5EFEE) : const Color(0xFF17141F);
        Widget chip(EventStyle661 s, {Color? fill}) => Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
              decoration: BoxDecoration(color: fill ?? s.tint(b), borderRadius: BorderRadius.circular(999)),
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                Icon(s.icon, size: 18, color: s.on(b)),
                const SizedBox(width: 6),
                Text(s.labelKey.tr,
                    style: GoogleFonts.inter(fontSize: 15, fontWeight: FontWeight.w700, color: s.on(b))),
              ]),
            );
        return Container(
          width: 370,
          color: bg,
          padding: const EdgeInsets.all(18),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(dark ? 'Thème sombre' : 'Thème clair',
                style: GoogleFonts.poppins(fontSize: 18, fontWeight: FontWeight.w800, color: ink)),
            const SizedBox(height: 12),
            for (final s in kEventPalette661.values) ...[
              Row(children: [
                Container(width: 30, height: 30, decoration: BoxDecoration(color: s.on(b), shape: BoxShape.circle)),
                const SizedBox(width: 10),
                chip(s),
              ]),
              const SizedBox(height: 10),
            ],
            const SizedBox(height: 6),
            Text('États', style: GoogleFonts.poppins(fontSize: 15, fontWeight: FontWeight.w800, color: ink)),
            const SizedBox(height: 8),
            Wrap(spacing: 8, runSpacing: 8, children: [
              chip(kEventStateAction661,
                  fill: dark ? kEventActionYellowDark661 : kEventActionYellowLight661),
              chip(kEventStateConfirmed661),
            ]),
            const SizedBox(height: 12),
            Text('Profils (à ne pas confondre)',
                style: GoogleFonts.inter(fontSize: 12.5, fontWeight: FontWeight.w700, color: ink)),
            const SizedBox(height: 6),
            Row(children: [
              for (final p in kProfileColors661) ...[
                Container(width: 26, height: 26, decoration: BoxDecoration(color: p, borderRadius: BorderRadius.circular(8))),
                const SizedBox(width: 6),
              ],
            ]),
          ]),
        );
      }

      await tester.pumpWidget(lotdApp(Material(
        child: Align(
          alignment: Alignment.topLeft,
          child: RepaintBoundary(
            key: k,
            child: Row(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
              column(Brightness.light),
              column(Brightness.dark),
            ]),
          ),
        ),
      )));
      await tester.pump();
      expect(tester.takeException(), isNull);
      for (final s in kEventPalette661.values) {
        expect(find.text(s.labelKey.tr), findsNWidgets(2));
      }
      await _shotOf(tester, find.byKey(k), 'event661_palette');
    });
  });

  group('feuille des candidats 661', () {
    late List<Map<String, dynamic>> apps;
    setUp(() async {
      await lotdSetUp(role: 'owner');
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, (MethodCall c) async => null);
      Flags644.reset();
      Cand661Flags.reset();
      installFakeCandMap655();
      funnelSink654 = (_, __) {};
    });
    tearDown(() async {
      funnelSink654 = null;
      Flags644.reset();
      Cand661Flags.reset();
      await Get.deleteAll(force: true);
      Get.reset();
    });

    Future<void> open(
      WidgetTester tester,
      List<Map<String, dynamic>> list, {
      double width = 393,
      double height = 852,
      double textScale = 1.0,
      Locale locale = const Locale('fr', 'FR'),
      Brightness brightness = Brightness.light,
      Key? boundary,
    }) async {
      apps = list;
      lotdResponder = (req) {
        final path = req.url.path;
        if (path.endsWith('/applications/my')) return <String, dynamic>{'applications': apps};
        if (path.endsWith('/price-offer')) return <String, dynamic>{'ok': true};
        if (path.contains('/posts/by-id/')) {
          return <String, dynamic>{
            'post': {
              'id': 'p1', '_id': 'p1', 'dateMode': 'exact', 'serviceTypes': ['house_sitting'],
              'animalTypes': ['dog'],
              'location': {'city': 'Paris', 'lat': _pLat, 'lng': _pLng},
              'owner': {'id': 'o1', 'name': 'Camille'},
              'createdAt': '2026-11-20T10:00:00Z', 'updatedAt': '2026-11-20T10:00:00Z',
            },
          };
        }
        return <String, dynamic>{};
      };
      lotdPhone(tester, width: width, height: height);
      if (textScale != 1.0) {
        tester.platformDispatcher.textScaleFactorTestValue = textScale;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      }
      await tester.pumpWidget(RepaintBoundary(
        key: boundary,
        child: lotdApp(locale: locale, brightness: brightness, Builder(builder: (ctx) {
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

    testWidgets('chaque candidat : prix total serveur, présentation, « Choisir » et « Écrire » sans déplier',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, _four());
      expect(tester.takeException(), isNull);
      for (final id in <String>['c1', 'c2', 'c3', 'c4']) {
        expect(k('cand661_card_$id'), findsOneWidget, reason: id);
        expect(k('cand661_choose_$id'), findsOneWidget, reason: id);
        expect(k('cand661_write_$id'), findsOneWidget, reason: id);
        expect(k('cand661_pitch_$id'), findsOneWidget, reason: id);
        expect(tester.getRect(k('cand655_row_$id')).height, lessThanOrEqualTo(80), reason: 'en-tête $id');
      }
      // Prix = total du serveur, jamais recalculé.
      expect(find.descendant(of: k('cand655_price_c1'), matching: find.textContaining('96')), findsOneWidget);
      expect(find.descendant(of: k('cand655_price_c2'), matching: find.textContaining('84,50')), findsOneWidget);
      // Présentation : message, bio, invitation.
      expect(find.descendant(of: k('cand661_pitch_c1'), matching: find.textContaining('Rex ne sera jamais seul')),
          findsOneWidget);
      expect(find.descendant(of: k('cand661_pitch_c2'), matching: find.textContaining('Étudiant vétérinaire')),
          findsOneWidget);
      expect(find.descendant(of: k('cand661_pitch_c3'), matching: find.textContaining('Écris-lui')), findsOneWidget);
      // Avis et identité.
      expect(tester.widget<Text>(k('cand655_km_c1')).textSpan!.toPlainText(), contains('★ 4.9 (12)'));
      expect(tester.widget<Text>(k('cand655_km_c3')).textSpan!.toPlainText(), contains('Nouveau'));
      expect(k('cand655_verified_c1'), findsOneWidget);
      // Pas de pastille de rôle, aucun « recommandé ».
      expect(find.descendant(of: k('cand661_card_c1'), matching: find.text('Gardien')), findsNothing);
      // Au moins 2 cartes entières visibles sous la carte sur un iPhone standard.
      final double screen = tester.view.physicalSize.height / tester.view.devicePixelRatio;
      final double mapBottom = tester.getRect(k('cand655_map')).bottom;
      var full = 0;
      for (final id in <String>['c1', 'c2', 'c3', 'c4']) {
        final r = tester.getRect(k('cand661_card_$id'));
        if (r.top >= mapBottom && r.bottom <= screen) full++;
      }
      expect(full, greaterThanOrEqualTo(2), reason: '$full cartes entières visibles (Daniel : « comparer facilement »)');
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('« Choisir » sur la carte ouvre le récapitulatif « Payer » (661 : plus de boîte de confirmation)',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, _four());
      await tester.ensureVisible(k('cand661_choose_c1'));
      await tester.pump(const Duration(milliseconds: 100));
      await tester.tap(k('cand661_choose_c1'));
      await lotdSettle(tester, frames: 6);
      expect(find.text('candidates_choose_confirm'.tr), findsNothing);
      expect(find.byKey(const Key('pay661_recap')), findsOneWidget);
      expect(find.text('Léa'), findsOneWidget);
      expect(lotdRequests.where((r) => r.path.endsWith('/respond')), isEmpty, reason: 'aucun accord avant « Payer »');
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('« Plus de détails » déplie la fiche complète (proposer un prix, refuser)',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, _four());
      await tester.ensureVisible(k('cand661_more_c2'));
      await tester.pump(const Duration(milliseconds: 100));
      await tester.tap(k('cand661_more_c2'));
      await lotdSettle(tester, frames: 6);
      expect(k('cand661_card_c2'), findsNothing);
      expect(k('dates620_choose_c2'), findsOneWidget);
      expect(k('cand2610_reject_c2'), findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('hausse : 6 € → 8 € accepté, limite dite dès la saisie, « Total que tu paieras », envoi de 8',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      const bk = Key('shot_offer');
      await open(tester, <Map<String, dynamic>>[
        _app('o1', name: 'Inès Petit', total: 6, offer: {
          'enabled': true, 'canOffer': true, 'count': 0, 'max': 2, 'currency': 'EUR',
          'currentTotal': 6, 'minAmount': 2.4, 'maxAmount': 18, 'canRaise': true, 'negotiated': false,
        }),
      ], boundary: bk);
      // un seul candidat : fiche dépliée d'office
      final f = k('cand644_offer_btn_o1');
      await tester.ensureVisible(f);
      await tester.pump(const Duration(milliseconds: 100));
      await tester.tap(f);
      await lotdSettle(tester, frames: 4);
      final hint = tester.widget<Text>(find.descendant(of: k('cand644_offer_hint_o1'), matching: find.byType(Text)));
      expect(hint.data, allOf(contains('2,40'), contains('18,00')));
      await tester.enterText(k('cand644_offer_input_o1'), '8');
      await lotdSettle(tester, frames: 2);
      expect(find.descendant(of: k('cand661_offer_total_o1'), matching: find.textContaining('8,00')), findsOneWidget);
      // Ce que touche le prestataire : 8 ÷ 1,20 (taux 20 % par défaut, comme le serveur).
      expect(find.descendant(of: k('cand661_offer_net_o1'), matching: find.textContaining('6,67')), findsOneWidget);
      await _shotOf(tester, find.byKey(bk), 'cand661_offre_hausse');
      await tester.ensureVisible(k('cand644_offer_send_o1'));
      await tester.pump(const Duration(milliseconds: 100));
      await tester.tap(k('cand644_offer_send_o1'));
      await lotdSettle(tester, frames: 8);
      expect(k('cand644_error_o1'), findsNothing, reason: 'plus de « doit être inférieure »');
      final sent = lotdRequests.where((r) => r.method == 'POST' && r.path.endsWith('/price-offer')).toList();
      expect(sent, hasLength(1));
      expect(sent.single.body!['amount'], 8);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('hausse au-delà du plafond : refus local expliqué, rien n\'est envoyé',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, <Map<String, dynamic>>[
        _app('o2', name: 'Inès Petit', total: 6, offer: {
          'enabled': true, 'canOffer': true, 'currency': 'EUR',
          'currentTotal': 6, 'minAmount': 2.4, 'maxAmount': 18, 'canRaise': true,
        }),
      ]);
      await tester.ensureVisible(k('cand644_offer_btn_o2'));
      await tester.pump(const Duration(milliseconds: 100));
      await tester.tap(k('cand644_offer_btn_o2'));
      await lotdSettle(tester, frames: 4);
      await tester.enterText(k('cand644_offer_input_o2'), '25');
      await tester.ensureVisible(k('cand644_offer_send_o2'));
      await tester.pump(const Duration(milliseconds: 100));
      await tester.tap(k('cand644_offer_send_o2'));
      await lotdSettle(tester, frames: 4);
      expect(find.descendant(of: k('cand644_error_o2'), matching: find.textContaining('Choisis un montant entre')), findsOneWidget); // fix661 n°4
      expect(lotdRequests.where((r) => r.path.endsWith('/price-offer')), isEmpty);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    for (final lang in _langs) {
      testWidgets('$lang — 320×568, caractères ×1,5 : cartes sans débordement',
          timeout: const Timeout(Duration(minutes: 2)), (tester) async {
        Get.locale = Locale(lang);
        await open(tester, _four(), width: 320, height: 568, textScale: 1.5, locale: Locale(lang));
        expect(tester.takeException(), isNull);
        for (final id in <String>['c1', 'c2', 'c3', 'c4']) {
          expect(k('cand661_choose_$id'), findsOneWidget);
          expect(tester.getSize(k('cand661_card_$id')).width, lessThanOrEqualTo(320));
        }
        await tester.pumpWidget(const SizedBox.shrink());
      });
    }

    for (final b in Brightness.values) {
      for (final after in <bool>[false, true]) {
        testWidgets('capture ${after ? 'après' : 'avant'} (${b.name})',
            timeout: const Timeout(Duration(minutes: 2)), (tester) async {
          Cand661Flags.on = after;
          const bk = Key('shot');
          await open(tester, _four(), brightness: b, boundary: bk, width: _shotW);
          expect(tester.takeException(), isNull);
          await _shotOf(tester, find.byKey(bk), 'cand661_${after ? 'apres' : 'avant'}_${b.name}');
          await tester.pumpWidget(const SizedBox.shrink());
        });
      }
    }
  });
}
