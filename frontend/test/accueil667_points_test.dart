// 667 (PAM, 15/12/2026) — nouveaux accueils (maquettes v2) : les 9 défauts que
// BOB a demandé de corriger au passage, les nouveaux textes, et le récapitulatif
// de paiement (les deux moyens affichés directement).
//
// Les parcours complets (accueils, fenêtres, « Écrire à Camille ») sont rejoués
// par test/accueil667_design_test.dart ; ici, chaque point est prouvé seul.
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart' show RenderParagraph;
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/localization/translations/fr.dart' show frFRTranslations;
import 'package:hopetsit/localization/v565/accueil667_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/models/sitter_model.dart';
import 'package:hopetsit/services/google_pay_tab665.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/place667.dart';
import 'package:hopetsit/utils/slot663.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/views/payment/widgets/pay667_kit.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/owner_main_card661.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/sitter_card.dart';
import 'package:hopetsit/widgets/follow_card661.dart' show providerFollowBooking661, providerFollowShows667;
import 'package:hopetsit/views/pet_sitter/widgets/pet_post_card.dart';
import 'package:hopetsit/views/shared/widgets/home0812_kit.dart';
import 'package:hopetsit/widgets/custom_confirmation_dialog.dart';

import 'package:flutter/services.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/views/payment/airwallex_payment_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/pay661.dart';

import 'lotd_harness.dart';

const List<String> _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];

Map<String, dynamic> _booking(String id, {String status = 'paid', String pay = 'paid'}) => <String, dynamic>{
      'id': id,
      'status': status,
      'paymentStatus': pay,
      'date': '2026-12-27T10:00:00.000Z',
      'startDate': '2026-12-27T10:00:00.000Z',
      'endDate': '2026-12-27T11:00:00.000Z',
      'timeSlot': '10:00',
      'petName': 'Rex',
      'serviceType': 'dog_walking',
      'sitter': <String, dynamic>{'id': 's-$id', 'name': 'Paul Mercier', 'currency': 'EUR'},
      'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille Durand'},
      'totalAmount': 48,
      'pricing': <String, dynamic>{'totalPrice': 48, 'currency': 'EUR'},
    };

/// Saturation HSL d'une couleur (le « gris » se juge à la saturation).
double _sat(Color c) => HSLColor.fromColor(c).saturation;

void main() {
  setUpAll(() async {
    await initializeDateFormatting('fr');
    await initializeDateFormatting('fr_FR');
    Get.testMode = true;
    Get.locale = const Locale('fr', 'FR');
  });

  group('textes 667', () {
    test('9 langues, mêmes clés, jamais vides, variables gardées, paquet branché', () {
      final Map<String, String> fr = accueil667I18n['fr']!;
      for (final String l in _langs) {
        final Map<String, String> m = accueil667I18n[l]!;
        expect(m.keys.toSet(), fr.keys.toSet(), reason: l);
        for (final MapEntry<String, String> e in m.entries) {
          expect(e.value.trim(), isNotEmpty, reason: '$l ${e.key}');
          for (final String ph in <String>['{name}', '{amount}', '{brand}', '{pet}']) {
            if (fr[e.key]!.contains(ph)) expect(e.value, contains(ph), reason: '$l ${e.key} $ph');
          }
        }
        expect(v565For(l)['home667_dashboard'], m['home667_dashboard'], reason: 'paquet branché ($l)');
      }
      expect(fr['home667_your_request'], 'Ta demande');
      expect(fr['home667_dashboard'], 'Tableau de bord');
      expect(fr['place667_walk_pickup'], 'Départ de chez {name}');
    });

    test('français : « portefeuille », plus jamais « wallet » dans un texte lu dans l\'app', () {
      final RegExp word = RegExp(r'(?<![_\w])[Ww]allet(?![_\w])');
      final Map<String, String> v = v565For('fr');
      final List<String> bad = <String>[
        for (final MapEntry<String, String> e in v.entries)
          if (word.hasMatch(e.value)) e.key,
        for (final MapEntry<String, String> e in frFRTranslations.entries)
          if (word.hasMatch(e.value)) e.key,
      ];
      expect(bad, isEmpty, reason: bad.join(', '));
      expect(frFRTranslations['band_cta_wallet'], 'Voir le portefeuille');
      expect(v['m0912_wallet_provider'], 'Mon portefeuille');
    });

    test('promenade : « Départ de chez Camille » seulement si la prise en charge est choisie', () {
      Get.addTranslations(<String, Map<String, String>>{'fr_FR': v565For('fr')});
      Get.locale = const Locale('fr', 'FR');
      String walk(String loc, bool chosen) => placeSentence667(
          serviceType: 'dog_walking', serviceLocation: loc, chosen: chosen, ownerFirst: 'Camille');
      expect(walk('pickup', true), 'Départ de chez Camille');
      expect(walk('pickup', false), '', reason: 'jamais affirmé sans le choix du propriétaire');
      expect(walk('meeting_point', true), '', reason: 'le point de rendez-vous est dit ailleurs');
      expect(
          placeSentence667(serviceType: 'dog_walking', serviceLocation: 'pickup', chosen: true, ownerFirst: ''),
          '');
      // La garde ne change pas.
      expect(
          placeSentence667(serviceType: 'house_sitting', serviceLocation: 'at_sitter', chosen: true, ownerFirst: 'Camille'),
          'Tu gardes son animal chez toi');
    });
  });

  group('points de BOB', () {
    test('1 — « Confirmer le retour » : une seule carte (le suivi saute la réservation déjà en « À faire »)', () {
      final BookingModel b = BookingModel.fromJson(_booking('b1'));
      final DateTime now = DateTime(2026, 12, 10, 12);
      expect(ownerFollowBooking661(<BookingModel>[b], now: now)?.id, 'b1', reason: 'suivi d\'avant');
      expect(ownerFollowExcept667(<BookingModel>[b], <String>{'b1'}, now: now), isNull,
          reason: 'déjà affichée par la carte d\'action : pas de doublon');
      final BookingModel other = BookingModel.fromJson(_booking('b2'));
      expect(ownerFollowExcept667(<BookingModel>[b, other], <String>{'b1'}, now: now)?.id, 'b2');
    });

    test('§0.6 — prestataire : « Réservation confirmée » ET « Prochain rendez-vous » = une seule carte', () {
      final DateTime now = DateTime(2026, 12, 10, 12);
      final BookingModel paid = BookingModel.fromJson(_booking('b1'));
      // Le suivi montre ce rendez-vous : le tableau de bord retire sa ligne.
      expect(providerFollowBooking661(<BookingModel>[paid], now: now)?.id, 'b1');
      expect(providerFollowShows667(<BookingModel>[paid], 'b1', now: now), isTrue);
      expect(providerFollowShows667(<BookingModel>[paid], 'autre', now: now), isFalse);
      expect(providerFollowShows667(<BookingModel>[paid], '', now: now), isFalse);
    });

    test('6 — garde en journée : l\'heure dite une seule fois (« 9 h–18 h », plus « · 9 h »)', () {
      final DateTime now = DateTime(2026, 12, 10, 12);
      for (final String l in _langs) {
        final String s = slotOfPost663(
          startDate: DateTime.utc(2026, 12, 20),
          endDate: DateTime.utc(2026, 12, 20),
          dayOnly: true,
          startDay: '2026-12-20',
          timeFrom: '09:00',
          timeTo: '18:00',
          now: now,
          lang: l,
        );
        expect(' · '.allMatches(s).length, 1, reason: '$l « $s » : le jour puis la plage, sans durée');
      }
      // La promenade garde sa durée (« 10 h 30–11 h 30 · 1 h »).
      final String walk = slotText663(
          start: DateTime(2026, 12, 20, 10, 30), durationMinutes: 60, now: now, lang: 'fr');
      expect(' · '.allMatches(walk).length, 2, reason: walk);
    });

    testWidgets('3 — gardien boosté : prénom lisible et distance entière, même à 320 px', (t) async {
      await t.runAsync(() => lotdSetUp(role: 'owner'));
      addTearDown(() async {
        await Get.deleteAll(force: true);
        Get.reset();
      });
      lotdPhone(t, width: 320, height: 900);
      final SitterModel s = SitterModel.fromJson(<String, dynamic>{
        'id': 's1',
        'name': 'Marie-Christine Lefebvre',
        'dailyRate': 36,
        'hourlyRate': 12,
        'weeklyRate': 220,
        'currency': 'EUR',
        'location': <String, dynamic>{'city': 'Boulogne-Billancourt', 'lat': 48.835, 'lng': 2.24},
        'rating': 4.9,
        'reviewsCount': 23,
        'isBoosted': true,
        'completedServicesCount': 12,
        'responseTimeMinutes': 20,
        'distance': 12.4,
        'bio': 'Je garde les chiens depuis 10 ans.',
      });
      await t.pumpWidget(lotdApp(Scaffold(
        body: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: SitterCard(sitter: s, onTap: () {}, onSendRequest: () {}),
        ),
      )));
      await lotdSettle(t, frames: 4);
      expect(t.takeException(), isNull);
      final Finder name = find.text('Marie-Christine Lefebvre');
      expect(name, findsOneWidget);
      final Rect r = t.getRect(name);
      expect(r.height, greaterThanOrEqualTo(14), reason: 'prénom lisible (plus écrasé par la colonne de droite)');
      expect(r.width, greaterThan(150), reason: 'le nom prend toute la largeur');
      // Ville et distance : passent à la ligne, jamais coupées.
      final Finder place = find.textContaining('Boulogne-Billancourt');
      expect(place, findsOneWidget);
      final RenderParagraph p = t.renderObject<RenderParagraph>(place);
      expect(p.didExceedMaxLines, isFalse);
      expect((p.text as TextSpan).toPlainText(), contains('km'));
    });

    testWidgets('4 — rayon : « 100 km » se lit en miles aux États-Unis', (t) async {
      await t.runAsync(() => lotdSetUp(role: 'sitter'));
      Units657.imperialForTests = true;
      addTearDown(() async {
        Units657.imperialForTests = null;
        await Get.deleteAll(force: true);
        Get.reset();
      });
      lotdPhone(t, width: 320, height: 800);
      await t.pumpWidget(lotdApp(
        Scaffold(
          body: SingleChildScrollView(
            child: ProviderGlanceCard0812(
              role: 'sitter',
              nearbyCount: 3,
              radiusKm: 100,
              onSeeRequests: () {},
              onRadius: () {},
              now: DateTime(2026, 12, 10, 12),
            ),
          ),
        ),
        locale: const Locale('en', 'US'),
      ));
      await lotdSettle(t, frames: 3);
      expect(t.takeException(), isNull);
      expect(find.text('100 km'), findsNothing);
      expect(find.textContaining('mi'), findsWidgets);
    });

    testWidgets('5 — « Annuler » : teinte pâle du profil, jamais grise', (t) async {
      await t.runAsync(() => lotdSetUp(role: 'walker'));
      addTearDown(() async {
        await Get.deleteAll(force: true);
        Get.reset();
      });
      lotdPhone(t, width: 375, height: 812);
      await t.pumpWidget(lotdApp(Scaffold(
        body: CustomConfirmationDialog(message: 'Supprimer ?', yesText: 'Oui', cancelText: 'Annuler', onYes: () {}),
      )));
      await lotdSettle(t, frames: 3);
      expect(t.takeException(), isNull);
      // Le fond du bouton « Annuler » : toutes les couleurs peintes sous son texte.
      final Finder cancel = find.ancestor(of: find.text('Annuler'), matching: find.byType(Material));
      final List<Color> fills = <Color>[
        for (final Element e in cancel.evaluate())
          if ((e.widget as Material).color != null && (e.widget as Material).color!.a > 0.2)
            (e.widget as Material).color!,
      ];
      expect(fills, isNotEmpty);
      for (final Color c in fills) {
        expect(_sat(c), greaterThanOrEqualTo(0.25), reason: 'fond $c : gris interdit');
      }
      expect(fills.first, D667.tint(t.element(find.text('Annuler')), AppColorsAlias.walker));
    });

    testWidgets('8 — coche « vérifié » sur l\'avatar seulement si l\'identité l\'est', (t) async {
      await t.runAsync(() => lotdSetUp(role: 'sitter'));
      addTearDown(() async {
        await Get.deleteAll(force: true);
        Get.reset();
      });
      lotdPhone(t, width: 375, height: 812);
      Widget card(bool verified) => lotdApp(Scaffold(
            body: SingleChildScrollView(
              child: PetPostCard(
                userName: 'Camille Durand',
                userEmail: '',
                petImages: const <String>[],
                isNetworkImage: false,
                likeCount: 0,
                commentCount: 0,
                dateRange: '25 → 28 déc.',
                serviceTypes: 'house_sitting',
                location: 'Paris',
                viewerRole: 'sitter',
                ownerVerified: verified,
                onSendRequest: () {},
              ),
            ),
          ));
      await t.pumpWidget(card(false));
      await lotdSettle(t, frames: 3);
      expect(t.takeException(), isNull);
      expect(find.byKey(const ValueKey<String>('post667_owner_verified')), findsNothing);
      await t.pumpWidget(card(true));
      await lotdSettle(t, frames: 3);
      expect(find.byKey(const ValueKey<String>('post667_owner_verified')), findsOneWidget);
      // Lu sur la demande telle que le serveur l'envoie (champ public du propriétaire).
      final PostModel p = PostModel.fromJson(<String, dynamic>{
        'id': 'p1',
        'owner': <String, dynamic>{'id': 'o1', 'name': 'Camille', 'identityVerified': true},
      });
      expect(p.owner.identityVerified, isTrue);
      final PostModel q = PostModel.fromJson(<String, dynamic>{
        'id': 'p2',
        'owner': <String, dynamic>{'id': 'o1', 'name': 'Camille'},
      });
      expect(q.owner.identityVerified, isFalse);
    });
  });

  group('récapitulatif de paiement 667', () {
    testWidgets('bouton du téléphone : « Payer avec » + la marque, JAMAIS le montant', (t) async {
      await t.runAsync(() => lotdSetUp(role: 'owner'));
      addTearDown(() async {
        await Get.deleteAll(force: true);
        Get.reset();
      });
      for (final String w in <String>['apple', 'google']) {
        for (final String l in _langs) {
          int taps = 0;
          lotdPhone(t, width: 320, height: 400);
          await t.pumpWidget(lotdApp(
            Scaffold(body: Center(child: PayWalletButton667(wallet: w, onTap: () => taps++))),
            locale: Locale(l),
          ));
          await lotdSettle(t, frames: 2);
          expect(t.takeException(), isNull, reason: '$w $l');
          final String all = find
              .byType(Text)
              .evaluate()
              .map((Element e) => (e.widget as Text).data ?? '')
              .join(' ');
          expect(all, isNot(matches(RegExp(r'\d'))), reason: '$w $l : aucun montant sur le bouton ($all)');
          expect(all, contains('Pay'));
          await t.tap(find.byType(PayWalletButton667));
          expect(taps, 1);
        }
      }
    });

    test('moyen du téléphone : forcé en test, sinon lu par les mêmes règles que l\'écran de choix', () async {
      GooglePayTab665.walletForTests667 = 'apple';
      expect(await GooglePayTab665.phoneWallet667(), 'apple');
      GooglePayTab665.walletForTests667 = '';
      expect(await GooglePayTab665.phoneWallet667(), '');
      GooglePayTab665.walletForTests667 = null;
    });

    testWidgets('fenêtre « Réservation confirmée » : même titre, même phrase, « Voir le rendez-vous » la ferme', (t) async {
      await t.runAsync(() => lotdSetUp(role: 'owner'));
      addTearDown(() async {
        await Get.deleteAll(force: true);
        Get.reset();
      });
      lotdPhone(t, width: 375, height: 812);
      final BookingModel b = BookingModel.fromJson(_booking('b9'));
      await t.pumpWidget(lotdApp(Scaffold(
        body: Builder(
          builder: (BuildContext ctx) => Center(
            child: TextButton(
              key: const Key('open'),
              onPressed: () => showPaidSheet667(ctx,
                  booking: b, message: 'On a annoncé la bonne nouvelle à Paul. Tout est dans Réservations.'),
              child: const Text('ouvrir'),
            ),
          ),
        ),
      )));
      await t.tap(find.byKey(const Key('open')));
      await lotdSettle(t, frames: 8);
      expect(t.takeException(), isNull);
      expect(find.byKey(const ValueKey<String>('pay667_paid_sheet')), findsOneWidget);
      expect(find.text('Réservation confirmée'), findsOneWidget);
      expect(find.text('On a annoncé la bonne nouvelle à Paul. Tout est dans Réservations.'), findsOneWidget);
      expect(find.text('Rex avec Paul'), findsOneWidget);
      await t.tap(find.byKey(const ValueKey<String>('pay667_paid_see')));
      await lotdSettle(t, frames: 8);
      expect(find.byKey(const ValueKey<String>('pay667_paid_sheet')), findsNothing);
    });
  });

  group('paiement 667 : les deux moyens affichés directement, mêmes appels', () {
    setUp(() async {
      await lotdSetUp(role: 'owner');
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, (MethodCall c) async => null);
    });
    tearDown(() async {
      GooglePayTab665.walletForTests667 = null;
      Pay667.take();
      await Get.deleteAll(force: true);
      Get.reset();
    });

    ApplicationModel app() => ApplicationModel.fromJson(<String, dynamic>{
          'id': 'a1',
          'postId': 'p1',
          'status': 'pending',
          'petName': 'Rex',
          'serviceType': 'dog_walking',
          'startDate': '2026-12-17T09:00:00.000Z',
          'providerRole': 'walker',
          'walker': <String, dynamic>{'id': 's-a1', 'name': 'Paul Mercier', 'currency': 'EUR'},
          'pricing': <String, dynamic>{'totalPrice': 48, 'basePrice': 40, 'serviceFee': 8, 'currency': 'EUR'},
        });

    Future<Pay661Go?> openRecap(WidgetTester t, String wallet, Future<void> Function() tap) async {
      GooglePayTab665.walletForTests667 = wallet;
      Pay661Go? got;
      final ApplicationModel a = app();
      lotdPhone(t, width: 375, height: 812);
      await t.pumpWidget(lotdApp(Scaffold(
        body: Builder(
          builder: (BuildContext ctx) => Center(
            child: TextButton(
              key: const Key('open'),
              onPressed: () async {
                got = await Navigator.of(ctx).push<Pay661Go>(MaterialPageRoute<Pay661Go>(
                  builder: (_) => PayRecapScreen661(
                    app: a,
                    recap: payRecap661(a)!,
                    accept: (_) async => <String, dynamic>{
                      'application': <String, dynamic>{'id': 'a1', 'status': 'accepted'},
                      'booking': <String, dynamic>{'id': 'b1', 'paymentStatus': 'pending'},
                    },
                  ),
                ));
              },
              child: const Text('ouvrir'),
            ),
          ),
        ),
      )));
      await t.tap(find.byKey(const Key('open')));
      await lotdSettle(t, frames: 8);
      expect(t.takeException(), isNull);
      await tap();
      await lotdSettle(t, frames: 8);
      return got;
    }

    testWidgets('iPhone : « Payer avec Apple Pay » → moyen « wallet » ; carte → « card »', (t) async {
      final Pay661Go? w = await openRecap(t, 'apple', () async {
        expect(find.byKey(const Key('pay667_wallet')), findsOneWidget);
        expect(find.textContaining(RegExp(r'^Payer 48,00\s€ par carte bancaire$')), findsOneWidget);
        await t.tap(find.byKey(const Key('pay667_wallet')));
      });
      expect(w?.method667, 'wallet');
      expect(w?.total, 48);
      final Pay661Go? c = await openRecap(t, 'apple', () => t.tap(find.byKey(const Key('pay661_pay'))));
      expect(c?.method667, 'card');
    });

    testWidgets('sans moyen du téléphone : un seul bouton « Payer 48,00 € », moyen inchangé (écran de choix)', (t) async {
      final Pay661Go? g = await openRecap(t, '', () async {
        expect(find.byKey(const Key('pay667_wallet')), findsNothing);
        expect(find.textContaining(RegExp(r'^Payer 48,00\s€$')), findsOneWidget);
        await t.tap(find.byKey(const Key('pay661_pay')));
      });
      expect(g, isNotNull);
      expect(g!.method667, isNull);
    });

    test('le moyen choisi est remis une seule fois à l\'écran de paiement', () {
      Pay667.hold('wallet');
      expect(Pay667.take(), 'wallet');
      expect(Pay667.take(), isNull);
    });

    testWidgets('paiement manuel : Apple Pay n\'envoie JAMAIS la carte enregistrée ; la carte, si', (t) async {
      GooglePayTab665.walletForTests667 = 'apple';
      lotdResponder = (req) {
        if (req.url.path.endsWith('/owner/payments/methods')) {
          return <String, dynamic>{
            'paymentMethods': <dynamic>[
              <String, dynamic>{'id': 'cst_card_1', 'isDefault': true, 'brand': 'visa', 'last4': '4242'},
            ],
          };
        }
        if (req.url.path.endsWith('/create-payment-intent')) {
          return <String, dynamic>{'__status': 409, 'error': 'stop', 'code': 'TEST_STOP'};
        }
        return <String, dynamic>{};
      };
      Future<void> settleReal(int rounds) async {
        for (int i = 0; i < rounds; i++) {
          await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 60)));
          await lotdSettle(t, frames: 2);
        }
      }

      lotdPhone(t, width: 375, height: 812);
      await t.pumpWidget(lotdApp(Scaffold(
        body: Center(
          child: TextButton(
            key: const Key('go_pay'),
            onPressed: () => Get.to<void>(() => AirwallexPaymentScreen(
                  booking: BookingModel.fromJson(_booking('6a1f0c2b9d8e7f6a5b4c3d2e', status: 'agreed', pay: 'pending')),
                  totalAmount: 48,
                  currency: 'EUR',
                  providerType: 'walker',
                )),
            child: const Text('payer'),
          ),
        ),
      )));
      await t.tap(find.byKey(const Key('go_pay')));
      await settleReal(12);
      expect(find.byKey(const Key('m0812_wallet_button')), findsOneWidget);
      // La carte enregistrée est bien chargée et choisie (sinon le test ne prouverait rien).
      expect(find.textContaining('4242'), findsWidgets);
      // Apple Pay : intention créée SANS la carte enregistrée.
      await t.tap(find.byKey(const Key('m0812_wallet_button')));
      await settleReal(12);
      final List<LotdRequest> intents =
          lotdRequests.where((LotdRequest r) => r.path.endsWith('/create-payment-intent')).toList();
      expect(intents, isNotEmpty);
      expect(intents.last.body!['paymentConsentId'], isNull);
      // Carte : la carte enregistrée part, comme avant.
      Get.until((Route<dynamic> r) => r.settings.name != null || r.isFirst);
      await settleReal(4);
      expect(find.byKey(const Key('m0812_pay_button')), findsOneWidget);
      await t.tap(find.byKey(const Key('m0812_pay_button')));
      await settleReal(12);
      final List<LotdRequest> again =
          lotdRequests.where((LotdRequest r) => r.path.endsWith('/create-payment-intent')).toList();
      expect(again.length, greaterThan(intents.length));
      expect(again.last.body!['paymentConsentId'], 'cst_card_1');
      await t.pumpWidget(const SizedBox.shrink());
    });
  });

  group('paiement 667 : moyen transmis à l\'écran de paiement automatique (après « Choisir »)', () {
    setUp(() async {
      await lotdSetUp(role: 'owner');
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, (MethodCall c) async => null);
    });
    tearDown(() async {
      GooglePayTab665.walletForTests667 = null;
      await Get.deleteAll(force: true);
      Get.reset();
    });

    for (final String method in <String>['wallet', 'card']) {
      testWidgets('payMethod667 = $method', (t) async {
        GooglePayTab665.walletForTests667 = 'apple';
        lotdResponder = (req) {
          if (req.url.path.endsWith('/owner/payments/methods')) {
            return <String, dynamic>{
              'paymentMethods': <dynamic>[
                <String, dynamic>{'id': 'cst_card_1', 'isDefault': true, 'brand': 'visa', 'last4': '4242'},
              ],
            };
          }
          if (req.url.path.endsWith('/create-payment-intent')) {
            return <String, dynamic>{'__status': 409, 'error': 'stop', 'code': 'TEST_STOP'};
          }
          return <String, dynamic>{};
        };
        lotdPhone(t, width: 375, height: 812);
        await t.pumpWidget(lotdApp(Scaffold(
          body: Center(
            child: TextButton(
              key: const Key('go_pay'),
              onPressed: () => Get.to<void>(() => AirwallexPaymentScreen(
                    booking: BookingModel.fromJson(_booking('6a1f0c2b9d8e7f6a5b4c3d2e', status: 'agreed', pay: 'pending')),
                    totalAmount: 48,
                    currency: 'EUR',
                    providerType: 'walker',
                    autoPayTotal661: 48,
                    payMethod667: method,
                  )),
              child: const Text('payer'),
            ),
          ),
        )));
        await t.tap(find.byKey(const Key('go_pay')));
        for (int i = 0; i < 20; i++) {
          await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 60)));
          await lotdSettle(t, frames: 2);
        }
        final List<LotdRequest> intents =
            lotdRequests.where((LotdRequest r) => r.path.endsWith('/create-payment-intent')).toList();
        expect(intents, hasLength(1), reason: 'le paiement part seul, une fois');
        expect(intents.single.body!['paymentConsentId'], method == 'wallet' ? isNull : 'cst_card_1');
        await t.pumpWidget(const SizedBox.shrink());
      });
    }
  });

  test('aucune couleur 667 n\'est grise (saturation ≥ 25 % hors crèmes et encres)', () {
    final List<Color> all = <Color>[
      for (final Role667 r in <Role667>[D667.owner, D667.sitter, D667.walker, D667.pawfollow, D667.amber]) ...<Color>[
        r.main, r.start, r.end, r.tint, r.onTint, r.tile, r.slot, r.line,
      ],
    ];
    for (final Color c in all) {
      expect(_sat(c), greaterThanOrEqualTo(0.25), reason: '$c');
    }
    // ignore: deprecated_member_use
    expect(ui.Color(D667.cardLight.value), isNot(const Color(0xFFFFFBF6)), reason: 'FFFBF6 jugée terne par le test zéro gris');
  });
}

/// Couleur du profil promeneur (alias local, lisible dans les attentes).
class AppColorsAlias {
  static const Color walker = Color(0xFF078A3C);
}
