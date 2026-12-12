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
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand661.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/dates620_candidates.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/pay661.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/widgets/ui661.dart';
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
  Map<String, dynamic>? later,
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
      'location': {'lat': -35.04, 'lng': -30.0, 'city': 'Zone test'},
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
    if (later != null) 'payLater2211View': later,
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
    String? highlight,
    Key? boundary,
  }) async {
    apps = list;
    lotdResponder = (req) {
      final path = req.url.path;
      if (path.endsWith('/applications/my')) return <String, dynamic>{'applications': apps};
      if (req.method == 'POST' && path.endsWith('/price-offer')) {
        final double amount = (lotdRequests.last.body?['amount'] as num).toDouble();
        final String id = path.split('/applications/').last.split('/').first;
        final Map<String, dynamic> me = apps.firstWhere((a) => a['id'] == id);
        final double total = ((me['pricing'] as Map)['totalPrice'] as num).toDouble();
        return <String, dynamic>{
          '__status': 201,
          'offer': {'index': 0, 'amount': amount, 'currency': 'EUR', 'status': 'pending'},
          'priceOffer2211View': _view663(total, more: <String, dynamic>{
            'canOffer': false, 'count': 1, 'status': 'pending', 'amount': amount,
            'expiresAt': '2030-01-01T10:00:00.000Z', 'blocked': 'pending', 'whoActs': 'provider',
            'offerBase': (amount / 1.2 * 100).round() / 100,
            'offerFee': amount - (amount / 1.2 * 100).round() / 100,
            'phase': (me['priceOffer2211View'] as Map?)?['phase'] ?? 'candidate',
          }),
        };
      }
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
              onTap: () => PostCandidatesSheet.show(
                  context: ctx,
                  postId: 'p1',
                  highlightApplicationId: highlight,
                  source: highlight == null ? 'direct' : 'push'),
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

  /// [key] est ENTIER dans la partie visible ; [tappable] : il reçoit bien
  /// les appuis (bouton, champ — pas une simple ligne de texte).
  void expectSeen(WidgetTester tester, String key, {String? reason, bool tappable = true}) {
    final Finder f = k(key);
    expect(f, findsOneWidget, reason: '$key absent${reason == null ? '' : ' ($reason)'}');
    final Rect r = tester.getRect(f);
    final Rect v = visible(tester, f);
    expect(r.top, greaterThanOrEqualTo(v.top - 0.5),
        reason: '$key dépasse en HAUT de la partie visible (${r.top} < ${v.top})${reason == null ? '' : ' — $reason'}');
    expect(r.bottom, lessThanOrEqualTo(v.bottom + 0.5),
        reason: '$key dépasse en BAS de la partie visible (${r.bottom} > ${v.bottom})${reason == null ? '' : ' — $reason'}');
    if (tappable) {
      expect(find.byKey(Key(key)).hitTestable(), findsOneWidget, reason: '$key ne reçoit pas les appuis');
    }
  }

  String textIn(WidgetTester tester, String key) => tester
      .widgetList<Text>(find.descendant(of: k(key), matching: find.byType(Text, skipOffstage: false)))
      .map((t) => t.data ?? t.textSpan?.toPlainText() ?? '')
      .join(' | ');

  List<LotdRequest> sent(String suffix, {String? method}) => lotdRequests
      .where((r) => r.path.endsWith(suffix) && (method == null || r.method == method))
      .toList();

  for (final bool iphone in <bool>[true, false]) {
    final String dev = iphone ? 'iPhone 393 × 852' : 'Android 360 × 740';
    final String tag = iphone ? 'iphone' : 'android';
    // Clavier numérique : 309 pt sur l'iPhone de ZOE (capture 029), 290 sur Android.
    final double kb = iphone ? 309 : 290;

    group(dev, () {
      testWidgets('G4 · un candidat (fiche de ZOE, ouverte par la notification) : « Choisir à 7,20 € » et '
          '« Proposer un autre prix » visibles SANS défiler ; aucune action retirée',
          timeout: const Timeout(Duration(minutes: 2)), (tester) async {
        const bk = Key('fiche663_shot');
        await open(tester, [_app('p1')], iphone: iphone, highlight: 'p1', boundary: bk);
        expect(tester.takeException(), isNull);
        // Les deux choix du cahier de Daniel, entiers dans la partie visible.
        expectSeen(tester, 'dates620_choose_p1', reason: dev);
        expectSeen(tester, 'cand644_offer_btn_p1', reason: dev);
        expect(tester.widget<Primary661>(k('dates620_choose_p1')).label, 'Choisir à ${_eur(7.2)}');
        expect(tester.widget<Secondary661>(k('cand644_offer_btn_p1')).label, 'Proposer un autre prix');
        // « Proposer un autre prix » est juste sous « Choisir » : rien entre les deux.
        final Rect choose = tester.getRect(k('dates620_choose_p1'));
        final Rect offer = tester.getRect(k('cand644_offer_btn_p1'));
        expect(offer.top - choose.bottom, inInclusiveRange(0, 16), reason: 'l\'un sous l\'autre, sans rien entre');
        // La présentation, « Voir le profil » et « Refuser » passent après.
        for (final String after in <String>['cand661_pitch_full_p1', 'cand655_profile_p1', 'cand2610_reject_p1']) {
          expect(tester.getRect(k(after)).top, greaterThanOrEqualTo(offer.bottom), reason: '$after après les deux choix');
        }
        // « Écrire » reste, sur la rangée de « Choisir » (il ne prend aucune hauteur).
        expectSeen(tester, 'cand2610_write_p1');
        // Aucun appel au serveur en ouvrant la fiche.
        expect(sent('/respond'), isEmpty);
        expect(sent('/price-offer'), isEmpty);
        // La mini-carte reste (entière, 120 de haut) : en haut si les deux choix tiennent dessous,
        // sinon après les candidats.
        expect(k('cand655_map'), findsOneWidget);
        expect(tester.getSize(k('cand655_fake_map')).height, closeTo(120, 2), reason: 'carte jamais réduite');
        final double mapTop = tester.getRect(k('cand655_map')).top;
        final Rect card = tester.getRect(k('cand2610_card_p1'));
        if (iphone) {
          expect(mapTop, lessThan(card.top), reason: 'iPhone : la carte reste en haut');
        } else {
          expect(mapTop, greaterThanOrEqualTo(card.bottom), reason: 'Android étroit : la carte passe après le candidat');
        }
        await _shotOf(tester, find.byKey(bk), 'g4_${tag}_ouverture');
        // Aucune action retirée : chacune s'atteint en faisant défiler et reçoit les appuis.
        for (final String key in <String>['cand655_profile_p1', 'cand2610_reject_p1']) {
          await tester.ensureVisible(k(key));
          await tester.pump(const Duration(milliseconds: 300));
          expect(find.byKey(Key(key)).hitTestable(), findsOneWidget, reason: key);
        }
        expect(find.text('Voir le profil'), findsOneWidget);
        expect(find.text('Refuser'), findsOneWidget);
        expect(find.text('Écrire'), findsOneWidget);
        expect(tester.takeException(), isNull);
        await tester.pumpWidget(const SizedBox.shrink());
      });

      testWidgets('G4 · candidat déjà choisi, paiement à faire : « Payer 7,20 € » et « Proposer un autre prix » '
          'visibles ensemble sans défiler',
          timeout: const Timeout(Duration(minutes: 2)), (tester) async {
        const bk = Key('fiche663_shot');
        await open(tester, [
          _app('a1', status: 'accepted', bookingId: _booking, offer: _chosen663(7.2)),
        ], iphone: iphone, boundary: bk);
        expect(tester.takeException(), isNull);
        expectSeen(tester, 'prix663_pay_a1', reason: dev);
        expectSeen(tester, 'cand644_offer_btn_a1', reason: dev);
        expect(tester.widget<Primary661>(k('prix663_pay_a1')).label, 'Payer ${_eur(7.2)}');
        expect(tester.widget<Secondary661>(k('cand644_offer_btn_a1')).label, 'Proposer un autre prix');
        final Rect pay = tester.getRect(k('prix663_pay_a1'));
        final Rect offer = tester.getRect(k('cand644_offer_btn_a1'));
        expect(offer.top - pay.bottom, inInclusiveRange(0, 16), reason: 'l\'un sous l\'autre, sans rien entre');
        expect(textIn(tester, 'prix663_chosen_a1'), 'Tu as choisi Paul. Il reste à payer.');
        expect(find.text("Rien n'est débité tant que tu n'as pas payé."), findsOneWidget);
        expectSeen(tester, 'cand2610_write_a1');
        expect(sent('/respond'), isEmpty);
        expect(opened, isEmpty, reason: 'ouvrir la fiche ne lance aucun paiement');
        await _shotOf(tester, find.byKey(bk), 'g4_${tag}_choisi');
        await tester.pumpWidget(const SizedBox.shrink());
      });

      testWidgets('G4 · réservé « payer plus tard » (choisi, pas payé) : « Payer maintenant · 7,20 € » et '
          '« Proposer un autre prix » visibles ensemble sans défiler',
          timeout: const Timeout(Duration(minutes: 2)), (tester) async {
        await open(tester, [
          _app('h1', status: 'accepted', bookingId: _booking, offer: _chosen663(7.2), later: <String, dynamic>{
            'canReserve': false, 'status': 'waiting', 'deadline': '2030-06-11T10:00:00.000Z', 'holdHours': 48,
          }),
        ], iphone: iphone);
        expect(tester.takeException(), isNull);
        expect(k('cand644_held_h1'), findsOneWidget);
        expectSeen(tester, 'cand644_pay_h1', reason: dev);
        expectSeen(tester, 'cand644_offer_btn_h1', reason: dev);
        final Rect pay = tester.getRect(k('cand644_pay_h1'));
        final Rect offer = tester.getRect(k('cand644_offer_btn_h1'));
        expect(offer.top - pay.bottom, inInclusiveRange(0, 16), reason: 'l\'un sous l\'autre, sans rien entre');
        // « Voir le profil » et « Écrire » restent, après les deux choix ; plus de « prévenu(e) ».
        expect(tester.getRect(k('cand655_actions_h1')).top, greaterThanOrEqualTo(offer.bottom));
        expect(k('cand655_profile_h1'), findsOneWidget);
        expect(k('cand2610_write_h1'), findsOneWidget);
        expect(find.textContaining('Paul a reçu une notification.'), findsOneWidget);
        expect(find.textContaining('(e)'), findsNothing, reason: 'D7');
        expect(opened, isEmpty);
        await tester.pumpWidget(const SizedBox.shrink());
      });

      testWidgets('G4 · trois candidats (cartes) : les deux choix du premier visibles sans défiler',
          timeout: const Timeout(Duration(minutes: 2)), (tester) async {
        const bk = Key('fiche663_shot');
        await open(tester, [
          _app('c1', name: 'Paul Essai', description: 'Bonjour, je connais bien le quartier et les chiens.'),
          _app('c2', name: 'Léa Martin', total: 9.6),
          _app('c3', name: 'Tom Petit', total: 12),
        ], iphone: iphone, boundary: bk);
        expect(tester.takeException(), isNull);
        expectSeen(tester, 'cand661_choose_c1', reason: dev);
        expectSeen(tester, 'prix663_offer_c1', reason: dev);
        expect(tester.widget<Primary661>(k('cand661_choose_c1')).label, 'Choisir à ${_eur(7.2)}');
        expect(tester.widget<OfferButton663>(k('prix663_offer_c1')).label, 'Proposer un autre prix');
        for (final String id in <String>['c2', 'c3']) {
          expect(k('cand661_choose_$id'), findsOneWidget);
          expect(k('prix663_offer_$id'), findsOneWidget);
        }
        expect(k('cand655_map'), findsOneWidget);
        await _shotOf(tester, find.byKey(bk), 'g4_${tag}_trois');
        await tester.pumpWidget(const SizedBox.shrink());
      });

      testWidgets('clavier ouvert : champ, détail (prestation / frais / total) et « Envoyer ma proposition » '
          'visibles ; 8 → 8,00 + 1,60 = 9,60 ; l\'envoi porte le TOTAL 9,60',
          timeout: const Timeout(Duration(minutes: 2)), (tester) async {
        const bk = Key('fiche663_shot');
        await open(tester, [_app('p1')], iphone: iphone, highlight: 'p1', boundary: bk);
        await tester.tap(find.byKey(const Key('cand644_offer_btn_p1')));
        await lotdSettle(tester, frames: 4);
        expect(k('cand644_offer_box_p1'), findsOneWidget);
        // Le clavier monte.
        await keyboard(tester, kb, iphone: iphone);
        expect(tester.takeException(), isNull);
        expectSeen(tester, 'cand644_offer_input_p1', reason: '$dev, clavier $kb');
        expectSeen(tester, 'cand644_offer_send_p1', reason: '$dev, clavier $kb, champ vide');
        // Ce qu'on tape est dit : le prix POUR Paul, bornes dans la même base.
        expect(textIn(tester, 'cand644_offer_hint_p1'),
            "Le prix pour Paul, entre ${_eur(2.4)} et ${_eur(18)}. Les frais de service s'ajoutent : "
            "tu vois le total avant d'envoyer.");
        expect(tester.widget<TextField>(k('cand644_offer_input_p1')).decoration!.hintText, 'Prix pour Paul');
        // Le rappel « Pour Rex · … » et la phrase d'aide du titre s'effacent pendant la saisie.
        expect(find.byKey(const ValueKey<String>('cand655_pet_reminder')), findsNothing);
        expect(find.textContaining('Écris à ceux qui te plaisent'), findsNothing);
        expect(find.byKey(const Key('cand2610_title')), findsOneWidget);
        // 8 € pour Paul.
        await tester.enterText(k('cand644_offer_input_p1'), '8');
        await lotdSettle(tester, frames: 4);
        expect(tester.takeException(), isNull);
        for (final String key in <String>[
          'cand644_offer_input_p1', 'cand661_offer_net_p1', 'prix663_offer_fee_p1', 'cand661_offer_total_p1',
          'cand644_offer_send_p1',
        ]) {
          expectSeen(tester, key, reason: '$dev, clavier $kb, « 8 » tapé', tappable: key.startsWith('cand644_'));
        }
        expect(textIn(tester, 'cand661_offer_net_p1'),
            allOf(contains('Prix de la prestation'), contains('Ce que Paul reçoit'), contains(_eur(8))));
        expect(textIn(tester, 'prix663_offer_fee_p1'), allOf(contains('Frais de service'), contains(_eur(1.6))));
        expect(textIn(tester, 'cand661_offer_total_p1'), allOf(contains('Total que tu paies'), contains(_eur(9.6))));
        expect(tester.widget<Primary661>(k('cand644_offer_send_p1')).label, 'Envoyer ma proposition');
        expect(tester.widget<Primary661>(k('cand644_offer_send_p1')).onTap, isNotNull);
        await _shotOf(tester, find.byKey(bk), 'clavier_${tag}_8');
        // Hors bornes : la phrase prend la place du détail, le bouton reste visible (coupé).
        await tester.enterText(k('cand644_offer_input_p1'), '25');
        await lotdSettle(tester, frames: 4);
        expect(textIn(tester, 'cand644_error_p1'), 'Choisis un montant entre ${_eur(2.4)} et ${_eur(18)}.');
        expectSeen(tester, 'cand644_error_p1', tappable: false);
        expectSeen(tester, 'cand644_offer_send_p1', tappable: false);
        expect(tester.widget<Primary661>(k('cand644_offer_send_p1')).onTap, isNull);
        // Envoi de 8 : le serveur reçoit le total.
        await tester.enterText(k('cand644_offer_input_p1'), '8');
        await lotdSettle(tester, frames: 4);
        await tester.tap(find.byKey(const Key('cand644_offer_send_p1')));
        await lotdSettle(tester, frames: 12);
        final posts = sent('/price-offer', method: 'POST');
        expect(posts, hasLength(1));
        expect(posts.single.path, contains('/applications/p1/price-offer'));
        expect(posts.single.body, {'amount': 9.6});
        // Le clavier se ferme : l'en-tête revient, la proposition est dite dans la base tapée.
        await keyboard(tester, 0, iphone: iphone);
        expect(find.byKey(const ValueKey<String>('cand655_pet_reminder')), findsOneWidget);
        expect(textIn(tester, 'prix663_wait_p1'), 'Proposition envoyée · En attente de réponse');
        expect(textIn(tester, 'prix663_wait_who_p1'),
            "Tu as proposé ${_eur(8)} (${_eur(9.6)} frais compris). C'est à Paul de répondre.");
        expect(tester.widget<Primary661>(k('dates620_choose_p1')).label, 'Choisir à ${_eur(7.2)}',
            reason: 'le prix ne change qu\'après l\'accord de Paul');
        expect(sent('/respond'), isEmpty);
        expect(opened, isEmpty);
        expect(tester.takeException(), isNull);
        await tester.pumpWidget(const SizedBox.shrink());
      });

      testWidgets('clavier ouvert depuis une CARTE (trois candidats) : le bloc d\'envoi reste visible',
          timeout: const Timeout(Duration(minutes: 2)), (tester) async {
        await open(tester, [
          _app('c1', name: 'Paul Essai'),
          _app('c2', name: 'Léa Martin', total: 9.6),
          _app('c3', name: 'Tom Petit', total: 12),
        ], iphone: iphone);
        await tester.ensureVisible(k('prix663_offer_c2'));
        await tester.pump(const Duration(milliseconds: 300));
        await tester.tap(find.byKey(const Key('prix663_offer_c2')));
        await lotdSettle(tester, frames: 6);
        expect(k('cand644_offer_box_c2'), findsOneWidget);
        await keyboard(tester, kb, iphone: iphone);
        await tester.enterText(k('cand644_offer_input_c2'), '7,77');
        await lotdSettle(tester, frames: 4);
        for (final String key in <String>[
          'cand644_offer_input_c2', 'cand661_offer_net_c2', 'prix663_offer_fee_c2', 'cand661_offer_total_c2',
          'cand644_offer_send_c2',
        ]) {
          expectSeen(tester, key, reason: '$dev, carte c2, clavier $kb', tappable: key.startsWith('cand644_'));
        }
        // 7,77 pour Léa : 7,77 + 1,55 = 9,32.
        expect(textIn(tester, 'cand661_offer_net_c2'), contains(_eur(7.77)));
        expect(textIn(tester, 'prix663_offer_fee_c2'), contains(_eur(1.55)));
        expect(textIn(tester, 'cand661_offer_total_c2'), contains(_eur(9.32)));
        expect(tester.takeException(), isNull);
        await tester.pumpWidget(const SizedBox.shrink());
      });

      testWidgets('D6 · payé : « Déjà payé » seul — plus de « Il reste à payer », ni « Payer », ni proposition',
          timeout: const Timeout(Duration(minutes: 2)), (tester) async {
        const bk = Key('fiche663_shot');
        await open(tester, [
          _app('a1', status: 'accepted', bookingId: _booking, offer: _chosen663(7.2)),
        ], iphone: iphone, boundary: bk);
        expect(textIn(tester, 'prix663_chosen_a1'), 'Tu as choisi Paul. Il reste à payer.');
        // Le paiement aboutit pendant que la fiche est ouverte.
        apps = [_app('a1', status: 'accepted', bookingId: _booking, offer: _paid663(7.2))];
        await Get.find<ApplicationsController>().loadApplications();
        await lotdSettle(tester, frames: 6);
        expect(tester.takeException(), isNull);
        expect(k('cand2610_card_a1'), findsOneWidget, reason: 'la carte reste, avec son état');
        expect(textIn(tester, 'prix663_state_a1'), allOf(contains('Déjà payé'), contains('le prix ne change plus')));
        expect(k('prix663_chosen_a1'), findsNothing, reason: 'D6');
        expect(find.textContaining('Il reste à payer'), findsNothing, reason: 'D6');
        expect(find.textContaining('reste à payer'), findsNothing);
        expect(k('prix663_pay_a1'), findsNothing);
        expect(k('cand644_offer_btn_a1'), findsNothing);
        expect(find.text("Rien n'est débité tant que tu n'as pas payé."), findsNothing);
        expect(k('cand2610_write_a1'), findsOneWidget, reason: '« Écrire » reste');
        expect(opened, isEmpty);
        await _shotOf(tester, find.byKey(bk), 'd6_${tag}_paye');
        await tester.pumpWidget(const SizedBox.shrink());
      });
    });
  }

  testWidgets('mini-carte : la liste est « touchée » avant que sa place soit mesurée (ici : clavier déjà ouvert) — '
      'la VRAIE carte est quand même créée, après les candidats, et n\'en bouge plus',
      timeout: const Timeout(Duration(minutes: 2)), (tester) async {
    lotdPhone(tester);
    tester.view.viewInsets = const FakeViewPadding(bottom: 200);
    await open(tester, [_app('p1')], iphone: true);
    await lotdSettle(tester, frames: 4);
    expect(tester.takeException(), isNull);
    expect(k('cand655_map'), findsOneWidget);
    expect(k('cand655_fake_map'), findsOneWidget, reason: 'la carte elle-même, pas seulement son cadre de mesure');
    expect(tester.getSize(k('cand655_fake_map')).height, closeTo(120, 2));
    expect(tester.getRect(k('cand655_map')).top, greaterThanOrEqualTo(tester.getRect(k('cand2610_card_p1')).bottom));
    // Le clavier se ferme : la place est tranchée, la carte ne remonte pas.
    await keyboard(tester, 0, iphone: true);
    expect(k('cand655_fake_map'), findsOneWidget);
    expect(tester.getRect(k('cand655_map')).top, greaterThanOrEqualTo(tester.getRect(k('cand2610_card_p1')).bottom));
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox.shrink());
  });

  testWidgets('clavier ouvert sur un PETIT Android (360 × 640) : le bloc ne tient pas en entier — le champ reste '
      'en haut de la partie visible, rien ne casse',
      timeout: const Timeout(Duration(minutes: 2)), (tester) async {
    apps = [_app('p1')];
    await open(tester, apps, iphone: false);
    // `open` pose 360 × 740 : on repasse à 640 de haut avant d'ouvrir la zone.
    tester.view.physicalSize = const Size(360, 640);
    await lotdSettle(tester, frames: 4);
    await tester.ensureVisible(k('cand644_offer_btn_p1'));
    await tester.pump(const Duration(milliseconds: 300));
    await tester.tap(find.byKey(const Key('cand644_offer_btn_p1')));
    await lotdSettle(tester, frames: 4);
    await keyboard(tester, 290, iphone: false);
    await tester.enterText(k('cand644_offer_input_p1'), '8');
    await lotdSettle(tester, frames: 4);
    expect(tester.takeException(), isNull);
    expectSeen(tester, 'cand644_offer_input_p1', reason: '360 × 640, clavier 290');
    final Rect v = visible(tester, k('cand644_offer_input_p1'));
    expect(tester.getRect(k('cand644_offer_input_p1')).top - v.top, lessThan(24),
        reason: 'le champ est en haut de la partie visible : un maximum du détail tient dessous');
    expectSeen(tester, 'cand661_offer_net_p1', tappable: false);
    // Le bouton d'envoi existe toujours : il s'atteint en faisant défiler.
    await tester.ensureVisible(k('cand644_offer_send_p1'));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.byKey(const Key('cand644_offer_send_p1')).hitTestable(), findsOneWidget);
    await tester.pumpWidget(const SizedBox.shrink());
  });

  testWidgets('D6 · carte repliée d\'un candidat payé : « Déjà payé » sans « Il reste à payer »',
      timeout: const Timeout(Duration(minutes: 2)), (tester) async {
    final RxBool busy = false.obs;
    final RxString writing = ''.obs;
    lotdPhone(tester);
    Widget card(String payState) => lotdApp(Scaffold(
          body: SingleChildScrollView(
            child: CandCard661(
              app: ApplicationModel.fromJson(
                  _app('a1', status: 'accepted', bookingId: _booking, offer: _chosen663(7.2))),
              km: 4,
              highlighted: false,
              selected: false,
              busy: busy,
              writing: writing,
              onOpen: () {},
              onChoose: () {},
              onWrite: () {},
              chosen: true,
              payState: payState,
              onPay: () {},
              onOffer: payState.isEmpty ? () {} : null,
            ),
          ),
        ));
    await tester.pumpWidget(card(''));
    await lotdSettle(tester);
    expect(textIn(tester, 'prix663_chosen_a1'), 'Tu as choisi Paul. Il reste à payer.');
    await tester.pumpWidget(card('paid'));
    await lotdSettle(tester);
    expect(textIn(tester, 'prix663_state_a1'), contains('Déjà payé'));
    expect(k('prix663_chosen_a1'), findsNothing);
    expect(find.textContaining('Il reste à payer'), findsNothing);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox.shrink());
  });

  testWidgets('D7 · « 1 candidat doit » / « 3 candidats doivent » : plus de « candidat(s) »',
      (tester) async {
    lotdPhone(tester);
    for (final (int n, String start) in <(int, String)>[
      (1, '1 candidat doit encore ajouter son tarif'),
      (3, '3 candidats doivent encore ajouter leur tarif'),
    ]) {
      await tester.pumpWidget(lotdApp(Scaffold(body: StaleBanner620(count: n))));
      await lotdSettle(tester);
      expect(find.textContaining(start), findsOneWidget, reason: '$n');
      expect(find.textContaining('(s)'), findsNothing);
      expect(find.textContaining('prix663_'), findsNothing);
    }
    await tester.pumpWidget(const SizedBox.shrink());
  });
}
