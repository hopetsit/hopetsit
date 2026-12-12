// 663 (FLO, 12/12/2026) — « Proposer un autre prix », AVANT et APRÈS le choix
// (cahier de Daniel après l'essai sur deux téléphones, section 4).
//
// Ce fichier REJOUE, sans réseau, contre le contrat du serveur 663 :
//   1. textes : 20 clés `prix663_`, 9 langues, variables gardées, paquet branché ;
//   2. logique pure : décomposition prestation / frais / total (« 6 € → 8 € »,
//      virgule, taux du serveur, won), lecture de la vue 663 et d'une vue
//      ancienne, candidat choisi, libellé « Choisir à … », messages des
//      nouveaux refus, relecture après refus ;
//   3. carte candidat : « Choisir à … » + « Proposer un autre prix » visibles,
//      « Proposition envoyée · En attente de réponse » ;
//   4. zone de proposition : trois lignes avant l'envoi, envoi, attente,
//      double appui = un seul envoi, `already: true`, refus 409 expliqués et
//      état relu ;
//   5. candidat déjà choisi, pas encore payé : « Payer … » + proposition
//      possible ; paiement en cours de vérification / déjà payé : état dit ;
//      aucun choix ni paiement lancé tout seul ;
//   6. récapitulatif « Payer » : lien « Proposer un autre prix » ;
//   7. côté prestataire : la proposition se traite aussi une fois choisi(e).
//
// Captures (rendu de test, vraies polices) :
//   PRIX663_SHOT=<dossier> flutter test test/prix663_test.dart
//   → prix663_cartes.png, prix663_zone.png, prix663_choisi.png
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/prix663_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/suivi661.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand655.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand661.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/pay661.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'cand655_harness.dart';
import 'home640_harness.dart';
import 'lotd_harness.dart';

String get _shots => Platform.environment['PRIX663_SHOT'] ?? '';

// Mêmes polices et même méthode de capture que test/cand661_test.dart.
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

const _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const String _booking = '6b1d5fcf773898d4c8011500';

String _eur(double v) => CurrencyHelper.format('EUR', v);

/// Vue du serveur 663 : candidat proposable, total [total].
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
      'maxAmount': total * 3,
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

/// Proposition en attente de la réponse du prestataire (serveur 663).
Map<String, dynamic> _pending663(double total, double amount, {Map<String, dynamic> more = const <String, dynamic>{}}) =>
    _view663(total, more: <String, dynamic>{
      'canOffer': false,
      'count': 1,
      'status': 'pending',
      'amount': amount,
      'expiresAt': '2030-01-01T10:00:00.000Z',
      'blocked': 'pending',
      'whoActs': 'provider',
      ...more,
    });

/// Candidat déjà choisi, pas encore payé (serveur 663).
Map<String, dynamic> _chosen663(double total, {Map<String, dynamic> more = const <String, dynamic>{}}) =>
    _view663(total, more: <String, dynamic>{'phase': 'chosen', 'bookingId': _booking, ...more});

Map<String, dynamic> _app(
  String id, {
  String name = 'Léa Martin',
  String status = 'pending',
  double total = 12,
  String currency = 'EUR',
  String? bookingId,
  Map<String, dynamic>? offer,
}) {
  final double base = (total / 1.2 * 100).round() / 100;
  return <String, dynamic>{
    'id': id,
    'postId': 'p1',
    'status': status,
    'createdAt': '2026-12-12T14:53:36Z',
    'description': 'Bonjour, je connais bien le quartier.',
    'petName': 'Rex',
    'timeSlot': '15:52',
    'serviceType': 'dog_walking',
    'startDate': '2026-12-17T14:52:00.000Z',
    if (bookingId != null) 'bookingId': bookingId,
    'walker': <String, dynamic>{
      'id': 's-$id',
      'name': name,
      'currency': currency,
      'rating': 0,
      'reviewsCount': 0,
      'location': {'lat': -35.02, 'lng': -30},
    },
    'pricing': <String, dynamic>{
      'totalPrice': total,
      'basePrice': base,
      'commission': (total - base),
      'appliedRate': base,
      'unit': 'walk',
      'currency': currency,
    },
    if (offer != null) 'priceOffer2211View': offer,
  };
}

ApplicationModel _m(Map<String, dynamic> j) => ApplicationModel.fromJson(j);

/// Candidature vue par le PRESTATAIRE (`GET /applications/my`).
Map<String, dynamic> _provApp(
  String id, {
  String status = 'pending',
  String offerStatus = 'pending',
  Object? booking,
}) =>
    <String, dynamic>{
      'id': id,
      'postId': 'p-$id',
      'status': status,
      'serviceType': 'dog_walking',
      'serviceDay': '2026-12-17',
      'dayOnly': true,
      'petName': 'Rex',
      'owner': <String, dynamic>{'id': 'o-1', 'name': 'Camille Essai'},
      'pricing': <String, dynamic>{'totalPrice': 12, 'netPayout': 10, 'commissionRate': 0.2, 'currency': 'EUR'},
      'priceOffer2211': <String, dynamic>{
        'offers': <Map<String, dynamic>>[
          <String, dynamic>{
            'amount': 8,
            'currency': 'EUR',
            'status': offerStatus,
            'originalTotal': 12,
            'expiresAt': DateTime.now().add(const Duration(days: 1)).toUtc().toIso8601String(),
          },
        ],
      },
      if (booking != null) 'bookingId': booking,
    };

void main() {
  setUpAll(() async {
    Get.testMode = true;
    Get.locale = const Locale('fr', 'FR');
    Get.fallbackLocale = const Locale('en', 'US');
    await initializeDateFormatting('fr');
    if (_shots.isNotEmpty) await _loadFonts();
  });

  group('1 · textes 663', () {
    test('20 clés prix663_, 9 langues, jamais vides, {name}/{price} gardés, paquet branché', () {
      final fr = prix663I18n['fr']!;
      expect(fr.length, 20);
      expect(fr.keys.every((k) => k.startsWith('prix663_')), isTrue);
      expect(prix663I18n.keys.toSet(), _langs.toSet());
      for (final l in _langs) {
        final m = prix663I18n[l]!;
        expect(m.keys.toSet(), fr.keys.toSet(), reason: l);
        for (final e in m.entries) {
          expect(e.value.trim(), isNotEmpty, reason: '$l ${e.key}');
          for (final ph in const <String>['{name}', '{price}']) {
            expect(e.value.contains(ph), fr[e.key]!.contains(ph), reason: '$l ${e.key} $ph');
          }
          expect(v565For(l)[e.key], e.value, reason: 'paquet branché ($l ${e.key})');
        }
      }
      // Les mots de Daniel, tels quels.
      expect(fr['prix663_choose_at'], 'Choisir à {price}');
      expect(fr['prix663_offer_btn'], 'Proposer un autre prix');
      expect(fr['prix663_wait_title'], 'Proposition envoyée · En attente de réponse');
      expect(fr['prix663_state_paying'], 'Paiement en cours de vérification');
      expect(fr['prix663_state_paid'], 'Déjà payé');
    });
  });

  group('2 · logique pure', () {
    setUp(() {
      Get.locale = const Locale('fr', 'FR');
      Get.addTranslations(AppTranslations().keys);
    });

    test('décomposition : 6 € → 8 € = 6,67 + 1,33 ; virgule ; taux du serveur ; won à l\'unité', () {
      final a = _m(_app('a', total: 6, offer: _view663(6)));
      final s = offerSplit663(a, 8)!;
      expect(s.base, 6.67);
      expect(s.fee, 1.33);
      expect(s.total, 8);
      expect(s.base + s.fee, closeTo(8, 1e-9));
      // « 7,50 » saisi avec une virgule.
      expect(parseAmount644('7,50'), 7.5);
      final c = offerSplit663(a, parseAmount644('7,50'))!;
      expect(c.base, 6.25);
      expect(c.fee, 1.25);
      // Taux dit par le serveur (15 %) : il prime sur le prix actuel.
      final top = _m(_app('t', total: 6, offer: _view663(6, more: {'rate': 0.15})));
      expect(offerRate663(top), 0.15);
      expect(offerSplit663(top, 23)!.base, 20);
      expect(offerSplit663(top, 23)!.fee, 3);
      // Serveur plus ancien (pas de taux) : lu sur le prix actuel, sinon 20 %.
      final old = _m(_app('o', total: 6, offer: {'enabled': true, 'canOffer': true, 'currentTotal': 6}));
      expect(offerRate663(old), closeTo(0.2, 1e-9));
      expect(offerSplit663(old, 8)!.base, 6.67);
      // Même formule que « ce que touche le prestataire » de la 661.
      expect(offerNet661(a, 8), 6.67);
      expect(offerNet661(a, null), isNull);
      expect(offerSplit663(a, null), isNull);
      expect(offerSplit663(a, 0), isNull);
      // Won : pas de centimes.
      final krw = _m(_app('k', total: 12000, currency: 'KRW', offer: _view663(12000)));
      final w = offerSplit663(krw, 10000)!;
      expect(w.base, 8333);
      expect(w.fee, 1667);
    });

    test('vue 663 lue en entier ; vue ancienne : rien de nouveau, écran d\'avant', () {
      final v = PriceOffer2211View.tryParse(_chosen663(12, more: {'payment': 'started'}))!;
      expect(v.v663, isTrue);
      expect(v.phase, 'chosen');
      expect(v.payment, 'started');
      expect(v.bookingId, _booking);
      expect(v.blocked, '');
      expect(v.whoActs, 'owner');
      expect(v.rate, 0.2);
      expect(v.currentBase, 10);
      expect(v.currentFee, 2);
      expect(v.negotiableUntil, DateTime.parse('2030-01-01T10:00:00.000Z'));
      final p = PriceOffer2211View.tryParse(_pending663(12, 9.6, more: {'offerBase': 8, 'offerFee': 1.6}))!;
      expect(p.status, 'pending');
      expect(p.blocked, 'pending');
      expect(p.whoActs, 'provider');
      expect(p.offerBase, 8);
      expect(p.offerFee, 1.6);
      // Serveur plus ancien : aucun champ 663.
      final old = PriceOffer2211View.tryParse({'enabled': true, 'canOffer': true, 'currentTotal': 12, 'minAmount': 4.8})!;
      expect(old.v663, isFalse);
      expect(old.phase, '');
      expect(old.payment, '');
      expect(old.blocked, '');
      expect(old.bookingId, isNull);
      expect(old.rate, isNull);
      expect(old.canOffer, isTrue);
      // Valeurs absurdes écartées.
      final bad = PriceOffer2211View.tryParse({'v663': true, 'rate': 2, 'bookingId': 'abc', 'phase': 'CHOSEN'})!;
      expect(bad.rate, isNull);
      expect(bad.bookingId, isNull);
      expect(bad.phase, 'chosen');
      // Lien fermé : la raison est gardée, « payé » passe la phase à payé.
      final paid = v.closed(because: 'paid');
      expect(paid.canOffer, isFalse);
      expect(paid.phase, 'paid');
      expect(paid.blocked, 'paid');
      expect(v.closed(because: 'slot_over').blocked, 'slot_over');
      expect(v.closed().phase, 'chosen');
    });

    test('candidat choisi (pas payé), proposable, libellé « Choisir à … », état du paiement', () {
      final cand = _m(_app('a1', total: 12, offer: _view663(12)));
      final chosen = _m(_app('a2', status: 'accepted', bookingId: _booking, total: 12, offer: _chosen663(12)));
      final oldAccepted = _m(_app('a3', status: 'accepted', bookingId: _booking, total: 12,
          offer: {'enabled': true, 'canOffer': false}));
      final paid = _m(_app('a4', status: 'accepted', bookingId: _booking, total: 12,
          offer: _view663(12, more: {'phase': 'paid', 'payment': 'paid', 'canOffer': false, 'blocked': 'paid'})));
      expect(isChosen663(cand), isFalse);
      expect(isChosen663(chosen), isTrue);
      expect(isChosen663(oldAccepted), isFalse, reason: 'serveur plus ancien : écran d\'avant');
      expect(isChosen663(paid), isFalse);
      expect(canOffer663(cand), isTrue);
      expect(canOffer663(chosen), isTrue, reason: 'après le choix, tant que rien n\'est payé');
      expect(canOffer663(oldAccepted), isFalse);
      expect(canOffer663(paid), isFalse);
      expect(canOffer663(cand, tbd: true), isFalse, reason: 'demande sans dates');
      expect(chooseLabel663(cand, _eur(12)), 'Choisir à ${_eur(12)}');
      expect(chooseLabel663(cand, ''), 'Choisir');
      expect(chooseLabel663(oldAccepted, _eur(12)), 'Choisir', reason: 'serveur plus ancien');
      expect(payState663(chosen), '');
      expect(payState663(chosen, paying: true), 'paying');
      expect(payState663(paid), 'paid');
      expect(payState663(paid, paying: true), 'paid');
    });

    test('fermeture de la feuille : pas de paiement ouvert d\'office quand une proposition attend', () {
      final chosen = _m(_app('a1', status: 'accepted', bookingId: _booking, offer: _chosen663(12)));
      final waiting = _m(_app('a1', status: 'accepted', bookingId: _booking,
          offer: _pending663(12, 9.6, more: {'phase': 'chosen', 'bookingId': _booking})));
      expect(chosenBookingId663([chosen], 'p1'), _booking);
      expect(chosenBookingId663([waiting], 'p1'), isNull);
      expect(chosenBookingId644([waiting], 'p1'), _booking, reason: 'la règle 628 est inchangée ailleurs');
      expect(chosenBookingId663([chosen], 'autre'), isNull);
    });

    test('messages des nouveaux refus du serveur (propriétaire)', () {
      String t(String code, [String reason = '']) =>
          offerErrorText655(code, reason: reason, name: 'Léa', currency: 'EUR', min: 4.8, max: 36, price: 12);
      expect(t('OFFER_ALREADY_PAID'), 'Cette réservation est déjà payée : le prix ne change plus.');
      expect(t('OFFER_PAYMENT_IN_PROGRESS', 'verifying'),
          'Un paiement est en cours de vérification. Réessaie dans un instant.');
      expect(t('OFFER_REQUEST_CLOSED', 'slot_over'),
          'Le créneau de ta demande est terminé : tu ne peux plus proposer de prix.');
      expect(t('OFFER_REQUEST_CLOSED', 'past'), contains('créneau'));
      expect(t('OFFER_REQUEST_CLOSED', 'reserved'), 'Ta demande est déjà réservée et payée avec une autre personne.');
      expect(t('OFFER_REQUEST_CLOSED', 'closed'), startsWith("Ta demande n'est plus ouverte"));
      expect(t('OFFER_REQUEST_CLOSED'), startsWith("Ta demande n'est plus ouverte"));
      for (final c in const <String>['OFFER_ALREADY_PAID', 'OFFER_PAYMENT_IN_PROGRESS', 'OFFER_REQUEST_CLOSED']) {
        expect(t(c, 'slot_over'), isNot(contains('prix663_')), reason: c);
        expect(t(c, 'slot_over'), isNot(contains('OFFER_')), reason: c);
      }
    });

    test('après un refus : lien retiré ou gardé, état relu, raison gardée', () {
      expect(offerClosesLink655('OFFER_ALREADY_PAID'), isTrue);
      expect(offerClosesLink655('OFFER_PAYMENT_IN_PROGRESS'), isFalse, reason: 'on peut réessayer');
      expect(offerReloads663('OFFER_ALREADY_PAID', '', 409), isTrue);
      expect(offerReloads663('OFFER_PAYMENT_IN_PROGRESS', 'verifying', 409), isTrue);
      expect(offerReloads663('OFFER_REQUEST_CLOSED', 'slot_over', 409), isTrue);
      expect(offerReloads663('OFFER_LIMIT', 'pending', 409), isTrue);
      expect(offerReloads663('OFFER_LIMIT', 'max', 409), isFalse);
      expect(offerReloads663('OFFER_NO_PRICE', '', 409), isTrue, reason: 'tout autre refus 409');
      expect(offerReloads663('OFFER_TOO_LOW', '', 400), isFalse, reason: 'refus de saisie');
      expect(offerReloads663('OFFER_SAME', '', 400), isFalse);
      expect(offerReloads663('', '', null), isTrue, reason: 'réponse incertaine (réseau)');
      expect(offerReloads663('', '', 502), isTrue);
      expect(offerReloads663('', '', 400), isFalse);
      // Serveur plus ancien : la règle de la 655, sans rien de plus.
      expect(offerReloads663('OFFER_LIMIT', 'pending', 409, v663: false), isFalse);
      expect(offerReloads663('OFFER_LIMIT', 'negotiated', 409, v663: false), isTrue);
      expect(offerReloads663('OFFER_REQUEST_CLOSED', 'past', 409, v663: false), isFalse);
      expect(offerBlockedBy663('OFFER_ALREADY_PAID', ''), 'paid');
      expect(offerBlockedBy663('OFFER_REQUEST_CLOSED', 'slot_over'), 'slot_over');
      expect(offerBlockedBy663('OFFER_REQUEST_CLOSED', 'past'), 'slot_over');
      expect(offerBlockedBy663('OFFER_REQUEST_CLOSED', ''), 'closed');
      expect(offerBlockedBy663('OFFER_LIMIT', 'max'), '');
    });

    test('note « en attente » : les mots de Daniel avec le serveur 663, le texte d\'avant sinon', () {
      final v = _m(_app('a1', total: 12, offer: _pending663(12, 9.6)));
      final n = offerNote644(v, 'Léa');
      expect(n.good, isTrue);
      expect(n.text, startsWith('Proposition envoyée · En attente de réponse'));
      expect(n.text, contains(_eur(9.6)));
      expect(n.text, contains("C'est à Léa de répondre"));
      final old = _m(_app('a2', total: 12, offer: {
        'enabled': true, 'canOffer': false, 'status': 'pending', 'amount': 9.6, 'currency': 'EUR',
      }));
      expect(offerNote644(old, 'Léa').text,
          'Ta proposition de ${_eur(9.6)} est envoyée à Léa · réponse par notification et e-mail');
      // Candidat choisi (663) : la note reste visible.
      final chosen = _m(_app('a3', status: 'accepted', bookingId: _booking,
          offer: _pending663(12, 9.6, more: {'phase': 'chosen', 'bookingId': _booking})));
      expect(offerNote644(chosen, 'Léa').text, startsWith('Proposition envoyée'));
      expect(candOfferLine0812(chosen, 'Léa'), contains(_eur(9.6)), reason: 'ligne courte aussi après le choix');
    });

    test('prestataire : la proposition se traite aussi une fois choisi(e), jamais une fois payé', () {
      final pending = MyApplication651.fromJson(_provApp('p1'));
      final chosen = MyApplication651.fromJson(_provApp('p2',
          status: 'accepted', booking: {'id': _booking, 'status': 'agreed', 'paymentStatus': 'pending'}));
      final chosenNoBooking = MyApplication651.fromJson(_provApp('p3', status: 'accepted'));
      final paid = MyApplication651.fromJson(_provApp('p4',
          status: 'accepted', booking: {'id': _booking, 'status': 'paid', 'paymentStatus': 'paid'}));
      final rejected = MyApplication651.fromJson(_provApp('p5', status: 'rejected'));
      final answered = MyApplication651.fromJson(_provApp('p6',
          status: 'accepted', offerStatus: 'accepted', booking: {'id': _booking, 'status': 'agreed', 'paymentStatus': 'pending'}));
      expect(offerToAnswer663(pending), isTrue);
      expect(offerToAnswer663(chosen), isTrue);
      expect(offerToAnswer663(chosenNoBooking), isTrue, reason: 'le serveur tranche');
      expect(offerToAnswer663(paid), isFalse);
      expect(offerToAnswer663(rejected), isFalse);
      expect(offerToAnswer663(answered), isFalse);
      expect(provStep661(pending), ProvStep661.offerReceived);
      expect(provStep661(chosen), ProvStep661.offerReceived, reason: 'à TOI de répondre');
      expect(provStep661(paid), ProvStep661.confirmed);
      expect(provStep661(answered), ProvStep661.awaitingPayment);
      expect(pendingOffers661([pending, chosen, paid, rejected]).map((a) => a.id), <String>['p1', 'p2']);
      // Ce que le prestataire toucherait : 8 € ÷ 1,20 = 6,67 €.
      expect(chosen.offer!.netFor(chosen.commissionRate), 6.67);
      // Nouveaux refus de la réponse.
      expect(answerErrorKey651(ApiException('x', statusCode: 409, details: {'code': 'OFFER_PAYMENT_IN_PROGRESS'})),
          'prix663_prov_err_paying');
      expect(answerErrorKey651(ApiException('x', statusCode: 409, details: {'code': 'OFFER_ALREADY_PAID'})),
          'prix663_prov_err_paid');
      expect(answerErrorKey651(ApiException('x', statusCode: 409, details: {'code': 'OFFER_GONE'})), 'ux651_offer_gone');
      expect(answerErrorKey651(ApiException('x', statusCode: 410, details: {'code': 'OFFER_EXPIRED'})), 'ux651_offer_expired');
    });
  });

  group('3-6 · fiche de la demande (propriétaire)', () {
    late List<Map<String, dynamic>> apps;
    late List<String> opened;
    late List<double> totals;
    late List<String> opened628;
    late Future<void> Function(String, double) savedPay661;
    late Future<void> Function(String) savedPay628;
    Map<String, dynamic> Function(Map<String, dynamic>? body)? onOffer;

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
      totals = <double>[];
      opened628 = <String>[];
      onOffer = null;
      savedPay661 = openBookingPay661;
      savedPay628 = openBookingPayment628;
      openBookingPay661 = (id, total) async {
        opened.add(id);
        totals.add(total);
      };
      openBookingPayment628 = (id) async => opened628.add(id);
    });
    tearDown(() async {
      openBookingPay661 = savedPay661;
      openBookingPayment628 = savedPay628;
      funnelSink654 = null;
      Flags644.reset();
      Cand661Flags.reset();
      Pay661Flags.reset();
      await Get.deleteAll(force: true);
      Get.reset();
    });

    List<LotdRequest> sent(String suffix, {String? method}) => lotdRequests
        .where((r) => r.path.endsWith(suffix) && (method == null || r.method == method))
        .toList();

    Future<void> open(
      WidgetTester tester,
      List<Map<String, dynamic>> list, {
      double width = 393,
      double height = 852,
      double textScale = 1.0,
      Locale locale = const Locale('fr', 'FR'),
      Key? boundary,
    }) async {
      apps = list;
      lotdResponder = (req) {
        final path = req.url.path;
        if (path.endsWith('/applications/my')) return <String, dynamic>{'applications': apps};
        if (req.method == 'POST' && path.endsWith('/price-offer')) {
          final body = lotdRequests.last.body;
          return onOffer?.call(body) ?? <String, dynamic>{'ok': true};
        }
        if (path.endsWith('/respond')) {
          return <String, dynamic>{
            'application': {'id': 'x', 'status': 'accepted'},
            'booking': {'id': _booking, 'paymentStatus': 'pending'},
          };
        }
        if (path.contains('/posts/by-id/')) {
          return <String, dynamic>{
            'post': {
              'id': 'p1', '_id': 'p1', 'dateMode': 'exact', 'serviceTypes': ['dog_walking'],
              'animalTypes': ['dog'], 'walkDurationMinutes': 60,
              'location': {'city': 'Pego', 'lat': -35, 'lng': -30},
              'owner': {'id': 'o1', 'name': 'John'},
              'createdAt': '2026-12-12T14:53:03Z', 'updatedAt': '2026-12-12T14:53:03Z',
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
        child: lotdApp(locale: locale, Builder(builder: (ctx) {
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

    Future<void> tapKey(WidgetTester tester, String key, {int frames = 8}) async {
      final f = find.byKey(Key(key));
      await tester.ensureVisible(f);
      await tester.pump(const Duration(milliseconds: 100));
      await tester.tap(f);
      await lotdSettle(tester, frames: frames);
    }

    String textIn(WidgetTester tester, String key) => tester
        .widgetList<Text>(find.descendant(of: k(key), matching: find.byType(Text, skipOffstage: false)))
        .map((t) => t.data ?? t.textSpan?.toPlainText() ?? '')
        .join(' | ');

    testWidgets('carte candidat : « Choisir à … » + « Proposer un autre prix » visibles ; '
        '« Proposition envoyée · En attente de réponse »',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, [
        _app('c1', name: 'Léa Martin', total: 12, offer: _view663(12)),
        _app('c2', name: 'Tom Petit', total: 12, offer: _pending663(12, 9.6)),
      ]);
      expect(tester.takeException(), isNull);
      // c1 : les deux choix simples, sans déplier.
      expect(tester.widget<Primary661>(k('cand661_choose_c1')).label, 'Choisir à ${_eur(12)}');
      expect(k('prix663_offer_c1'), findsOneWidget);
      expect(tester.widget<OfferButton663>(k('prix663_offer_c1')).label, 'Proposer un autre prix');
      expect(k('cand661_write_c1'), findsOneWidget);
      expect(k('cand661_more_c1'), findsOneWidget);
      // c2 : proposition en attente — état dit, qui doit agir, plus de bouton « Proposer ».
      expect(textIn(tester, 'prix663_wait_c2'), 'Proposition envoyée · En attente de réponse');
      expect(textIn(tester, 'prix663_wait_who_c2'), allOf(contains(_eur(9.6)), contains("C'est à Tom de répondre")));
      expect(k('prix663_offer_c2'), findsNothing);
      expect(tester.widget<Primary661>(k('cand661_choose_c2')).label, 'Choisir à ${_eur(12)}',
          reason: 'le prix valable reste 12 € tant que Tom n\'a pas répondu');
      // « Proposer un autre prix » sur la carte : la fiche se déplie, la zone s'ouvre, rien n'est envoyé.
      await tapKey(tester, 'prix663_offer_c1');
      expect(k('cand644_offer_box_c1'), findsOneWidget);
      expect(k('cand644_offer_input_c1'), findsOneWidget);
      expect(sent('/price-offer'), isEmpty);
      expect(sent('/respond'), isEmpty);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('serveur plus ancien (vue sans v663) : la carte et la fiche d\'avant, rien de cassé',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      const old = <String, dynamic>{
        'enabled': true, 'canOffer': true, 'count': 0, 'max': 2, 'currency': 'EUR',
        'currentTotal': 12, 'minAmount': 4.8, 'maxAmount': 36, 'canRaise': true,
      };
      await open(tester, [
        _app('c1', name: 'Léa Martin', offer: old),
        _app('c2', name: 'Tom Petit', offer: old),
      ]);
      expect(tester.widget<Primary661>(k('cand661_choose_c1')).label, 'Choisir');
      expect(k('prix663_offer_c1'), findsNothing);
      await tapKey(tester, 'cand661_more_c1');
      expect(find.text('Proposer mon prix'), findsOneWidget);
      expect(find.textContaining('Choisir · 12,00'), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('zone de proposition : prestation / frais / total (6 → 8 €, virgule), envoi de 8, '
        'puis « Proposition envoyée · En attente de réponse »',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      onOffer = (body) => <String, dynamic>{
            '__status': 201,
            'offer': {'index': 0, 'amount': body?['amount'], 'currency': 'EUR', 'status': 'pending'},
            'priceOffer2211View': _pending663(6, (body?['amount'] as num).toDouble()),
          };
      await open(tester, [_app('o1', name: 'Inès Petit', total: 6, offer: _view663(6))]);
      // Un seul candidat : fiche dépliée. Les deux choix simples.
      expect(tester.widget<Primary661>(k('dates620_choose_o1')).label, 'Choisir à ${_eur(6)}');
      expect(tester.widget<Secondary661>(k('cand644_offer_btn_o1')).label, 'Proposer un autre prix');
      await tapKey(tester, 'cand644_offer_btn_o1', frames: 4);
      // Bornes du serveur dites avant la saisie.
      expect(textIn(tester, 'cand644_offer_hint_o1'), allOf(contains('2,40'), contains('18,00')));
      // 6 € → 8 € : 6,67 + 1,33 = 8,00.
      await tester.enterText(k('cand644_offer_input_o1'), '8');
      await lotdSettle(tester, frames: 2);
      expect(textIn(tester, 'cand661_offer_net_o1'), allOf(contains('Prix de la prestation'), contains('6,67'), contains('Inès')));
      expect(textIn(tester, 'prix663_offer_fee_o1'), allOf(contains('Frais de service'), contains('1,33')));
      expect(textIn(tester, 'cand661_offer_total_o1'), allOf(contains('Total que tu paies'), contains('8,00')));
      // Virgule décimale.
      await tester.enterText(k('cand644_offer_input_o1'), '7,5');
      await lotdSettle(tester, frames: 2);
      expect(textIn(tester, 'cand661_offer_net_o1'), contains('6,25'));
      expect(textIn(tester, 'prix663_offer_fee_o1'), contains('1,25'));
      expect(textIn(tester, 'cand661_offer_total_o1'), contains('7,50'));
      // Hors bornes : dit tout de suite, pas de décomposition, bouton coupé.
      await tester.enterText(k('cand644_offer_input_o1'), '25');
      await lotdSettle(tester, frames: 2);
      expect(k('prix663_split_o1'), findsNothing);
      expect(tester.widget<Primary661>(k('cand644_offer_send_o1')).onTap, isNull);
      // Envoi de 8 €.
      await tester.enterText(k('cand644_offer_input_o1'), '8');
      await lotdSettle(tester, frames: 2);
      await tapKey(tester, 'cand644_offer_send_o1', frames: 12);
      final posts = sent('/price-offer', method: 'POST');
      expect(posts, hasLength(1));
      expect(posts.single.path, contains('/applications/o1/price-offer'));
      expect(posts.single.body, {'amount': 8});
      expect(k('cand644_offer_box_o1'), findsNothing);
      expect(textIn(tester, 'prix663_wait_o1'), 'Proposition envoyée · En attente de réponse');
      expect(textIn(tester, 'prix663_wait_who_o1'), allOf(contains('8,00'), contains("C'est à Inès de répondre")));
      expect(k('cand644_offer_btn_o1'), findsNothing, reason: 'une proposition attend : pas de seconde');
      expect(tester.widget<Primary661>(k('dates620_choose_o1')).label, 'Choisir à ${_eur(6)}',
          reason: 'le prix ne change qu\'après l\'accord du prestataire');
      expect(sent('/respond'), isEmpty, reason: 'proposer ne choisit personne et ne paie rien');
      expect(opened, isEmpty);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('double appui / deux appels en même temps : UN seul envoi ; `already: true` = succès sans doublon',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      var calls = 0;
      apps = [_app('a1', total: 6, offer: _view663(6))];
      lotdResponder = (req) {
        if (req.url.path.endsWith('/applications/my')) return <String, dynamic>{'applications': apps};
        if (req.method == 'POST' && req.url.path.endsWith('/price-offer')) {
          calls++;
          return <String, dynamic>{
            '__status': calls == 1 ? 201 : 200,
            if (calls > 1) 'already': true,
            'offer': {'index': 0, 'amount': 8, 'currency': 'EUR', 'status': 'pending'},
            'priceOffer2211View': _pending663(6, 8),
          };
        }
        return <String, dynamic>{};
      };
      await tester.runAsync(() async {
        final c = Get.put(ApplicationsController());
        await c.loadApplications();
        final f1 = c.proposePrice644(applicationId: 'a1', amount: 8, currency: 'EUR');
        final f2 = c.proposePrice644(applicationId: 'a1', amount: 8, currency: 'EUR');
        expect(identical(f1, f2), isTrue, reason: 'le 2e appel rejoint le 1er');
        final r = await Future.wait(<Future<Result644>>[f1, f2]);
        expect(r.every((x) => x.ok), isTrue);
        expect(calls, 1);
        expect(c.applications.single.priceOffer!.status, 'pending');
        // Retour réseau incertain : le propriétaire renvoie la même proposition → 200 already.
        final again = await c.proposePrice644(applicationId: 'a1', amount: 8, currency: 'EUR');
        expect(again.ok, isTrue);
        expect(calls, 2);
        expect(c.applications.single.priceOffer!.status, 'pending');
        expect(c.applications.single.priceOffer!.amount, 8);
      });
    });

    testWidgets('refus du serveur expliqué, puis état relu : créneau terminé (409 OFFER_REQUEST_CLOSED / slot_over)',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, [_app('o1', name: 'Inès Petit', total: 6, offer: _view663(6))]);
      onOffer = (_) {
        apps = [_app('o1', name: 'Inès Petit', total: 6, offer: _view663(6, more: {'canOffer': false, 'blocked': 'slot_over'}))];
        return <String, dynamic>{'__status': 409, 'error': 'The request is no longer open.', 'code': 'OFFER_REQUEST_CLOSED', 'reason': 'slot_over'};
      };
      final int reads = sent('/applications/my').length;
      await tapKey(tester, 'cand644_offer_btn_o1', frames: 4);
      await tester.enterText(k('cand644_offer_input_o1'), '8');
      await lotdSettle(tester, frames: 2);
      await tapKey(tester, 'cand644_offer_send_o1', frames: 12);
      expect(find.text('Le créneau de ta demande est terminé : tu ne peux plus proposer de prix.'), findsOneWidget);
      expect(k('cand644_offer_btn_o1'), findsNothing);
      expect(k('cand644_offer_box_o1'), findsNothing);
      expect(sent('/applications/my').length, greaterThan(reads), reason: 'état relu après le refus');
      expect(find.textContaining('OFFER_'), findsNothing);
      expect(k('dates620_choose_o1'), findsOneWidget, reason: 'on peut toujours choisir au prix actuel');
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('candidat DÉJÀ choisi, pas encore payé : « Payer 12,00 € » + « Proposer un autre prix » ; '
        'aucun second choix ; « Payer » ouvre le paiement de SA réservation au total affiché',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, [
        _app('a1', name: 'Daniel C', status: 'accepted', bookingId: _booking, total: 12, offer: _chosen663(12)),
      ]);
      expect(tester.takeException(), isNull);
      expect(textIn(tester, 'prix663_chosen_a1'), 'Tu as choisi Daniel. Il reste à payer.');
      expect(tester.widget<Primary661>(k('prix663_pay_a1')).label, 'Payer ${_eur(12)}');
      expect(tester.widget<Secondary661>(k('cand644_offer_btn_a1')).label, 'Proposer un autre prix');
      expect(k('dates620_choose_a1'), findsNothing, reason: 'déjà choisi : plus de « Choisir »');
      expect(k('cand2610_reject_a1'), findsNothing);
      expect(k('prix663_state_a1'), findsNothing);
      // Ouvrir la fiche n'a rien envoyé : ni choix, ni proposition, ni paiement.
      expect(sent('/respond'), isEmpty);
      expect(sent('/price-offer'), isEmpty);
      expect(opened, isEmpty);
      // La proposition reste possible après le choix.
      await tapKey(tester, 'cand644_offer_btn_a1', frames: 4);
      expect(k('cand644_offer_box_a1'), findsOneWidget);
      await tester.enterText(k('cand644_offer_input_a1'), '9,60');
      await lotdSettle(tester, frames: 2);
      expect(textIn(tester, 'cand661_offer_net_a1'), contains('8,00'));
      expect(textIn(tester, 'prix663_offer_fee_a1'), contains('1,60'));
      expect(textIn(tester, 'cand661_offer_total_a1'), contains('9,60'));
      await tapKey(tester, 'cand644_offer_close_a1', frames: 4);
      // « Payer 12,00 € » : seul ce bouton ouvre le paiement.
      await tapKey(tester, 'prix663_pay_a1', frames: 8);
      expect(opened, <String>[_booking]);
      expect(totals, <double>[12]);
      expect(sent('/respond'), isEmpty, reason: 'aucun second accord envoyé');
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('candidat choisi + proposition en attente : fermer la fiche n\'ouvre PAS le paiement ; '
        'sans proposition en attente, la règle d\'avant (628) reste',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, [
        _app('a1', name: 'Daniel C', status: 'accepted', bookingId: _booking, total: 12,
            offer: _pending663(12, 9.6, more: {'phase': 'chosen', 'bookingId': _booking})),
      ]);
      expect(textIn(tester, 'prix663_wait_a1'), 'Proposition envoyée · En attente de réponse');
      expect(tester.widget<Primary661>(k('prix663_pay_a1')).label, 'Payer ${_eur(12)}',
          reason: 'le propriétaire peut toujours payer le prix actuel');
      expect(k('cand644_offer_btn_a1'), findsNothing);
      Navigator.of(tester.element(find.byKey(const Key('cand2610_sheet')))).pop();
      await lotdSettle(tester, frames: 8);
      expect(opened628, isEmpty, reason: 'pas de paiement de l\'ancien montant ouvert tout seul');
      expect(opened, isEmpty);
      // Même candidat, sans proposition en attente : le paiement s'ouvre à la fermeture (628).
      apps = [_app('a1', name: 'Daniel C', status: 'accepted', bookingId: _booking, total: 12, offer: _chosen663(12))];
      await Get.find<ApplicationsController>().loadApplications();
      await tester.tap(find.byKey(const Key('open_sheet')));
      await lotdSettle(tester, frames: 14);
      Navigator.of(tester.element(find.byKey(const Key('cand2610_sheet')))).pop();
      await lotdSettle(tester, frames: 8);
      expect(opened628, <String>[_booking]);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('paiement en cours de vérification (409) : état dit, ni « Payer » ni proposition, état relu ; '
        'puis la proposition redevient possible',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, [
        _app('a1', name: 'Daniel C', status: 'accepted', bookingId: _booking, total: 12,
            offer: _chosen663(12, more: {'payment': 'started'})),
      ]);
      onOffer = (_) => <String, dynamic>{
            '__status': 409, 'error': 'A payment is being verified.', 'code': 'OFFER_PAYMENT_IN_PROGRESS', 'reason': 'verifying',
          };
      final int reads = sent('/applications/my').length;
      await tapKey(tester, 'cand644_offer_btn_a1', frames: 4);
      await tester.enterText(k('cand644_offer_input_a1'), '10');
      await lotdSettle(tester, frames: 2);
      await tapKey(tester, 'cand644_offer_send_a1', frames: 12);
      expect(sent('/price-offer', method: 'POST'), hasLength(1));
      expect(textIn(tester, 'prix663_state_a1'),
          allOf(contains('Paiement en cours de vérification'), contains('Réessaie dans un instant')));
      expect(k('cand644_offer_btn_a1'), findsNothing, reason: 'pas de proposition concurrente pendant la vérification');
      expect(k('cand644_offer_box_a1'), findsNothing);
      expect(k('prix663_pay_a1'), findsNothing, reason: 'pas de second paiement pendant la vérification');
      expect(sent('/applications/my').length, greaterThan(reads), reason: 'état relu');
      expect(find.textContaining('OFFER_'), findsNothing);
      // 46 s plus tard : on peut réessayer.
      await tester.pump(const Duration(seconds: 47));
      await lotdSettle(tester, frames: 2);
      expect(k('prix663_state_a1'), findsNothing);
      expect(k('cand644_offer_btn_a1'), findsOneWidget);
      expect(k('prix663_pay_a1'), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('déjà payé (409 OFFER_ALREADY_PAID) : « Déjà payé », le prix ne change plus, plus de proposition',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, [
        _app('a1', name: 'Daniel C', status: 'accepted', bookingId: _booking, total: 12, offer: _chosen663(12)),
      ]);
      onOffer = (_) {
        apps = [
          _app('a1', name: 'Daniel C', status: 'accepted', bookingId: _booking, total: 12,
              offer: _view663(12, more: {'canOffer': false, 'phase': 'paid', 'payment': 'paid', 'blocked': 'paid', 'bookingId': _booking})),
        ];
        return <String, dynamic>{'__status': 409, 'error': 'Already paid.', 'code': 'OFFER_ALREADY_PAID', 'bookingId': _booking};
      };
      await tapKey(tester, 'cand644_offer_btn_a1', frames: 4);
      await tester.enterText(k('cand644_offer_input_a1'), '10');
      await lotdSettle(tester, frames: 2);
      await tapKey(tester, 'cand644_offer_send_a1', frames: 12);
      expect(k('cand2610_card_a1'), findsOneWidget, reason: 'la carte reste, avec son état');
      expect(textIn(tester, 'prix663_state_a1'), allOf(contains('Déjà payé'), contains('le prix ne change plus')));
      expect(k('cand644_offer_btn_a1'), findsNothing);
      expect(k('prix663_pay_a1'), findsNothing);
      expect(find.textContaining('OFFER_'), findsNothing);
      expect(opened, isEmpty);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('récapitulatif « Payer » : lien « Proposer un autre prix » → le récapitulatif se referme, '
        'la zone du candidat s\'ouvre, AUCUN choix ni paiement envoyé',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, [
        _app('c1', name: 'Léa Martin', total: 12, offer: _view663(12)),
        _app('c2', name: 'Tom Petit', total: 14.4, offer: _view663(14.4)),
      ]);
      await tapKey(tester, 'cand661_choose_c1', frames: 6);
      expect(find.byKey(const Key('pay661_recap')), findsOneWidget);
      expect(tester.widget<Primary661>(find.byKey(const Key('pay661_pay'))).label, 'Payer ${_eur(12)}');
      expect(find.byKey(const Key('prix663_recap_offer')), findsOneWidget);
      expect(find.text('Proposer un autre prix'), findsWidgets);
      await tapKey(tester, 'prix663_recap_offer', frames: 10);
      expect(find.byKey(const Key('pay661_recap')), findsNothing);
      expect(k('cand644_offer_box_c1'), findsOneWidget);
      expect(k('cand644_offer_box_c2'), findsNothing);
      expect(sent('/respond'), isEmpty, reason: 'aucun accord');
      expect(sent('/price-offer'), isEmpty);
      expect(opened, isEmpty, reason: 'aucun paiement');
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('récapitulatif : pas de lien quand le serveur ne permet pas de proposer',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await open(tester, [
        _app('c1', name: 'Léa Martin', total: 12, offer: _pending663(12, 9.6)),
        _app('c2', name: 'Tom Petit', total: 14.4, offer: _view663(14.4)),
      ]);
      await tapKey(tester, 'cand661_choose_c1', frames: 6);
      expect(find.byKey(const Key('pay661_recap')), findsOneWidget);
      expect(find.byKey(const Key('prix663_recap_offer')), findsNothing);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    for (final lang in _langs) {
      testWidgets('$lang — 320 × 568, caractères ×1,5 : cartes 663 sans débordement, aucune clé brute',
          timeout: const Timeout(Duration(minutes: 2)), (tester) async {
        Get.locale = Locale(lang);
        await open(tester, [
          _app('c1', name: 'Léa Martin', total: 12, offer: _view663(12)),
          _app('c2', name: 'Maximilienne Dupont-Lefebvre', total: 1184.85, offer: _pending663(1184.85, 990)),
          _app('c3', name: 'Tom Petit', total: 14.4, offer: _view663(14.4)),
        ], width: 320, height: 568, textScale: 1.5, locale: Locale(lang));
        expect(tester.takeException(), isNull);
        for (final id in <String>['c1', 'c2', 'c3']) {
          expect(k('cand661_choose_$id'), findsOneWidget);
          expect(tester.getSize(k('cand661_card_$id')).width, lessThanOrEqualTo(320));
        }
        expect(k('prix663_offer_c1'), findsOneWidget);
        expect(k('prix663_wait_c2'), findsOneWidget);
        // La zone de proposition et sa décomposition tiennent aussi.
        await tapKey(tester, 'prix663_offer_c1', frames: 6);
        await tester.enterText(k('cand644_offer_input_c1'), '9,60');
        await lotdSettle(tester, frames: 3);
        expect(k('prix663_split_c1'), findsOneWidget);
        expect(tester.takeException(), isNull);
        for (final w in tester.widgetList<Text>(find.byType(Text, skipOffstage: false))) {
          final t = w.data ?? w.textSpan?.toPlainText() ?? '';
          expect(RegExp(r'prix663_[a-z_]+').hasMatch(t), isFalse, reason: '$lang clé brute : « $t »');
        }
        await tester.pumpWidget(const SizedBox.shrink());
      });
    }

    testWidgets('captures 375 × 812 : cartes, zone de proposition',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      const bk = Key('prix663_shot');
      await open(tester, [
        _app('c1', name: 'Léa Martin', total: 12, offer: _view663(12)),
        _app('c2', name: 'Tom Petit', total: 12, offer: _pending663(12, 9.6)),
      ], width: 375, height: 812, boundary: bk);
      expect(tester.takeException(), isNull);
      await _shotOf(tester, find.byKey(bk), 'prix663_cartes');
      await tapKey(tester, 'prix663_offer_c1', frames: 6);
      await tester.enterText(k('cand644_offer_input_c1'), '9,60');
      await lotdSettle(tester, frames: 3);
      expect(k('prix663_split_c1'), findsOneWidget);
      await tester.ensureVisible(k('cand644_offer_box_c1'));
      await lotdSettle(tester, frames: 3);
      await _shotOf(tester, find.byKey(bk), 'prix663_zone');
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('tablette 768 × 1024 : cartes 663, zone de proposition et candidat choisi sans débordement',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      const bk = Key('prix663_shot768');
      await open(tester, [
        _app('a1', name: 'Daniel C', status: 'accepted', bookingId: _booking, total: 12, offer: _chosen663(12)),
        _app('c1', name: 'Léa Martin', total: 12, offer: _view663(12)),
        _app('c2', name: 'Tom Petit', total: 12, offer: _pending663(12, 9.6)),
      ], width: 768, height: 1024, boundary: bk);
      expect(tester.takeException(), isNull);
      expect(k('prix663_pay_a1'), findsOneWidget, reason: 'le candidat choisi est en tête, déplié');
      expect(k('prix663_offer_c1'), findsOneWidget);
      expect(k('prix663_wait_c2'), findsOneWidget);
      // Le candidat choisi passe devant les autres.
      expect(tester.getTopLeft(k('cand2610_card_a1')).dy, lessThan(tester.getTopLeft(k('cand661_card_c1')).dy));
      await tapKey(tester, 'prix663_offer_c1', frames: 6);
      await tester.enterText(k('cand644_offer_input_c1'), '9,60');
      await lotdSettle(tester, frames: 3);
      expect(k('prix663_split_c1'), findsOneWidget);
      expect(tester.takeException(), isNull);
      await _shotOf(tester, find.byKey(bk), 'prix663_768');
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('capture 375 × 667 : candidat déjà choisi, pas encore payé',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      const bk = Key('prix663_shot');
      await open(tester, [
        _app('a1', name: 'Daniel C', status: 'accepted', bookingId: _booking, total: 12, offer: _chosen663(12)),
      ], width: 375, height: 667, boundary: bk);
      expect(tester.takeException(), isNull);
      expect(k('prix663_pay_a1'), findsOneWidget);
      await tester.ensureVisible(k('cand644_offer_btn_a1'));
      await lotdSettle(tester, frames: 3);
      await _shotOf(tester, find.byKey(bk), 'prix663_choisi');
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('candidat choisi, carte REPLIÉE : « Payer … », état, « Proposer un autre prix »',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      final RxBool busy = false.obs;
      final RxString writing = ''.obs;
      var paid = 0, offered = 0;
      lotdPhone(tester);
      Widget card(String payState) => lotdApp(Scaffold(
            body: SingleChildScrollView(
              child: CandCard661(
                app: _m(_app('a1', name: 'Daniel C', status: 'accepted', bookingId: _booking, total: 12, offer: _chosen663(12))),
                km: 4,
                highlighted: false,
                selected: false,
                busy: busy,
                writing: writing,
                onOpen: () {},
                onChoose: () => fail('déjà choisi : jamais de second choix'),
                onWrite: () {},
                chosen: true,
                payState: payState,
                onPay: () => paid++,
                onOffer: payState.isEmpty ? () => offered++ : null,
              ),
            ),
          ));
      await tester.pumpWidget(card(''));
      await lotdSettle(tester);
      expect(tester.takeException(), isNull);
      expect(textIn(tester, 'prix663_chosen_a1'), 'Tu as choisi Daniel. Il reste à payer.');
      expect(tester.widget<Primary661>(k('prix663_pay_a1')).label, 'Payer ${_eur(12)}');
      expect(k('cand661_choose_a1'), findsNothing);
      await tester.tap(k('prix663_offer_a1'));
      await tester.tap(k('prix663_pay_a1'));
      await lotdSettle(tester, frames: 2);
      expect(offered, 1);
      expect(paid, 1);
      // Paiement en cours de vérification : état dit, ni « Payer » ni proposition.
      await tester.pumpWidget(card('paying'));
      await lotdSettle(tester);
      expect(textIn(tester, 'prix663_state_a1'), contains('Paiement en cours de vérification'));
      expect(k('prix663_pay_a1'), findsNothing);
      expect(k('prix663_offer_a1'), findsNothing);
      expect(k('cand661_write_a1'), findsOneWidget);
      // Déjà payé.
      await tester.pumpWidget(card('paid'));
      await lotdSettle(tester);
      expect(textIn(tester, 'prix663_state_a1'), contains('Déjà payé'));
      expect(k('prix663_pay_a1'), findsNothing);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });
  });

  group('7 · côté prestataire (Mes candidatures)', () {
    setUp(() async {
      await lotdSetUp(role: 'walker');
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, (MethodCall c) async => null);
    });
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    Future<void> pumpScreen(WidgetTester tester, Widget home) async {
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(home));
      await lotdSettle(tester, frames: 8);
    }

    testWidgets('déjà choisi(e), pas encore payé : la proposition est visible, le NET est dit, Accepter envoie la réponse',
        (tester) async {
      final answers = <bool>[];
      var done = false;
      await pumpScreen(
        tester,
        MyApplications651Screen(
          role: 'walker',
          loader: () async => <Map<String, dynamic>>[
            done
                ? (_provApp('a1', status: 'accepted', offerStatus: 'accepted',
                    booking: {'id': _booking, 'status': 'agreed', 'paymentStatus': 'pending'})
                  ..['pricing'] = {'totalPrice': 8, 'netPayout': 6.67, 'commissionRate': 0.2, 'currency': 'EUR', 'negotiated2211': true})
                : _provApp('a1', status: 'accepted',
                    booking: {'id': _booking, 'status': 'agreed', 'paymentStatus': 'pending'}),
          ],
          answerer: (id, ok) async {
            answers.add(ok);
            done = true;
            return <String, dynamic>{'ok': true, 'answer': 'accepted'};
          },
        ),
      );
      expect(tester.takeException(), isNull);
      expect(find.byKey(const ValueKey<String>('ux651_offer_a1')), findsOneWidget);
      expect(find.textContaining('6,67'), findsWidgets, reason: 'ce que le prestataire toucherait (8 € ÷ 1,20)');
      expect(find.byKey(const ValueKey<String>('prix663_prov_chosen_a1')), findsOneWidget);
      expect(find.textContaining('Tu es déjà choisi(e)'), findsOneWidget);
      expect(find.text('Accepter'), findsOneWidget);
      expect(find.text('Refuser'), findsOneWidget);
      final accept = find.byKey(const ValueKey<String>('ux651_accept_a1'));
      await tester.ensureVisible(accept);
      await tester.pump();
      await tester.tap(accept);
      await lotdSettle(tester, frames: 8);
      expect(answers, <bool>[true]);
      expect(find.byKey(const ValueKey<String>('ux651_offer_a1')), findsNothing);
      tester.takeException();
      await lotdSettle(tester, frames: 20);
    });

    testWidgets('le propriétaire est en train de payer (409) : message clair, la proposition reste, état relu',
        (tester) async {
      var loads = 0;
      await pumpScreen(
        tester,
        MyApplications651Screen(
          role: 'walker',
          loader: () async {
            loads++;
            return <Map<String, dynamic>>[
              _provApp('a1', status: 'accepted', booking: {'id': _booking, 'status': 'agreed', 'paymentStatus': 'pending'}),
            ];
          },
          answerer: (id, ok) async => throw ApiException('Payment in progress',
              statusCode: 409, details: {'code': 'OFFER_PAYMENT_IN_PROGRESS', 'reason': 'verifying'}),
        ),
      );
      final int before = loads;
      final accept = find.byKey(const ValueKey<String>('ux651_accept_a1'));
      await tester.ensureVisible(accept);
      await tester.pump();
      await tester.tap(accept);
      await lotdSettle(tester, frames: 8);
      expect(find.text('Le propriétaire est en train de payer. Réessaie dans un instant.'), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('ux651_offer_a1')), findsOneWidget, reason: 'on peut réessayer');
      expect(loads, greaterThan(before), reason: 'état relu après le refus');
      expect(find.textContaining('OFFER_'), findsNothing);
      tester.takeException();
      await lotdSettle(tester, frames: 20);
    });
  });
}
