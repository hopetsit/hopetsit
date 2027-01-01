// 661 (ZOE, contrôle phase 3 du 10-11/12/2026) — un test par défaut corrigé
// dans le parcours « demande → accord → paiement » :
//   1 · retour de la page de paiement (abandon, échec, succès) : réservations
//       ET candidatures relues → carte de l'accueil et badge à jour ;
//   2 · ville du profil déjà validée (position connue) acceptée sans geste ;
//       sans position : le message dit quoi faire en un appui ;
//   3 · clavier du prix : « OK » au-dessus du clavier (iOS), toucher dehors le
//       ferme, « Publier » reste accessible clavier ouvert → 7 appuis + 1 saisie ;
//   4 · « Proposer mon prix » : la phrase d'explication sous le champ ;
//   5 · récapitulatif « Payer » d'une promenade : la durée, jamais « Toute la
//       journée » ;
//   6 · textes : « Frais de service » partout, « tu touches » une seule fois,
//       « Choisir · 6,00 € », plus de « Aucune action » sous la carte contact.
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/airwallex_payment_controller.dart';
import 'package:hopetsit/controllers/publish_reservation_request_controller.dart';
import 'package:hopetsit/localization/v565/fix661_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/services/airwallex_payment_service.dart';
import 'package:hopetsit/services/supply_city600.dart';
import 'package:hopetsit/utils/publish_draft600.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/pay661.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'lotd_harness.dart';
import 'zoe676i_dates.dart';
import 'plain_dates677.dart' show slotPlain663;

const List<String> _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];

Finder _k(String k) => find.byKey(Key(k), skipOffstage: false);

int _taps = 0;
Object? _result;

class _Home extends StatelessWidget {
  const _Home();
  @override
  Widget build(BuildContext context) => Scaffold(
        body: Center(
          child: TextButton(
            key: const Key('home_publish'),
            onPressed: () async {
              _result = await Get.to(() => const PublishReservationRequestScreen());
            },
            child: const Text('Publier une demande'),
          ),
        ),
      );
}

Future<void> _tap(WidgetTester t, Finder f) async {
  await t.ensureVisible(f);
  await lotdSettle(t, frames: 1);
  await t.tap(f);
  _taps++;
  await lotdSettle(t, frames: 2);
}

/// Profil du banc de ZOE : « Zone test », SANS code postal.
Future<void> _profile({bool coords = true}) async {
  await GetStorage().write(StorageKeys.userProfile, <String, dynamic>{
    'id': 'u-test',
    '_id': 'u-test',
    'name': 'Camille Essai',
    'email': 'camille@example.test',
    'role': 'owner',
    'city': 'Zone test',
    if (coords)
      'location': <String, dynamic>{
        'type': 'Point',
        'coordinates': <double>[-30.0, -35.0],
        'city': 'Zone test',
      },
  });
}

void _serve() {
  lotdResponder = (req) {
    if (req.method == 'GET' && req.url.path.contains('/pets')) {
      return <String, dynamic>{
        'pets': <Map<String, dynamic>>[
          <String, dynamic>{'id': 'pet1', '_id': 'pet1', 'petName': 'Rex', 'category': 'dog'},
        ],
      };
    }
    if (req.method == 'POST' && req.url.path.endsWith('/posts')) {
      return <String, dynamic>{
        'post': <String, dynamic>{'id': 'p-new', 'postType': 'request'},
        'notified': 3,
      };
    }
    return const <String, dynamic>{};
  };
}

Future<void> _open(WidgetTester t) async {
  lotdPhone(t);
  await t.pumpWidget(lotdApp(const _Home()));
  await lotdSettle(t, frames: 1);
  _taps = 0;
  await _tap(t, find.byKey(const Key('home_publish')));
  await lotdSettle(t, frames: 4);
}

PublishReservationRequestController get _c => Get.find<PublishReservationRequestController>();

Map<String, dynamic> _appJson({
  String id = 'a1',
  bool walker = true,
  String timeSlot = 'allday',
  bool dayOnly = true,
  double? hours = 1,
  Map<String, dynamic>? offer,
}) {
  // 676 (lot I) — le 17 décembre de l'année EN COURS : écrit sans année.
  final String start = '${cetteAnnee676i('12-17')}T00:00:00.000Z';
  return <String, dynamic>{
      'id': id,
      'postId': 'p1',
      'status': 'pending',
      'createdAt': '2026-12-10T10:00:00Z',
      'serviceType': walker ? 'dog_walking' : 'pet_sitting',
      'startDate': start,
      'serviceDate': start,
      'dayOnly': dayOnly,
      'timeSlot': timeSlot,
      walker ? 'walker' : 'sitter': <String, dynamic>{
        'id': 's-$id', 'name': 'Paul Essai', 'currency': 'EUR', 'rating': 0, 'reviewsCount': 0,
      },
      'pricing': <String, dynamic>{
        'totalPrice': 6, 'basePrice': 5, 'platformFee': 1, 'appliedRate': 5,
        'unit': 'walk', 'currency': 'EUR',
        if (hours != null) 'totalHours': hours,
      },
      if (offer != null) 'priceOffer2211View': offer,
    };
}

void main() {
  setUpAll(() async {
    for (final l in _langs) {
      await initializeDateFormatting(l);
    }
  });

  // ── 1 · retour de la page de paiement ────────────────────────────────────
  group('1 · listes relues au retour du paiement', () {
    late int refreshes;
    final Future<void> Function() original = refreshOwnerLists661;

    setUp(() async {
      await lotdSetUp(role: 'owner');
      Get.addTranslations(<String, Map<String, String>>{'fr_FR': v565For('fr')});
      Get.locale = const Locale('fr', 'FR');
      refreshes = 0;
      refreshOwnerLists661 = () async => refreshes++;
    });
    tearDown(() async {
      refreshOwnerLists661 = original;
      await Get.deleteAll(force: true);
      Get.reset();
    });

    AirwallexPaymentController make(AirwallexPaymentOutcome outcome) {
      final c = AirwallexPaymentController(
        booking: BookingModel.fromJson(<String, dynamic>{
          'id': '6a1f0c2b9d8e7f6a5b4c3d2e',
          'date': '2026-12-17T00:00:00.000Z',
          'serviceDay': '2026-12-17',
          'dayOnly': true,
        }),
        totalAmount: 6,
      );
      c.gateway654 = ({
        required String intentId,
        required String clientSecret,
        required double amount,
        required String currency,
        required String countryCode,
        String? customerId,
        String? directUrl,
      }) async =>
          AirwallexPaymentResult(outcome);
      c.resultOpener654 = (PayOutcome654 o, String? tx) {};
      c.settleDelays654 = const <Duration>[Duration.zero];
      return c;
    }

    void intentOk() => lotdResponder = (req) => req.url.path.endsWith('/create-payment-intent')
        ? <String, dynamic>{'clientSecret': 'sec_test', 'paymentIntentId': 'int_test'}
        : <String, dynamic>{};

    for (final o in <AirwallexPaymentOutcome>[
      AirwallexPaymentOutcome.cancelled,
      AirwallexPaymentOutcome.failed,
      AirwallexPaymentOutcome.success,
    ]) {
      testWidgets('page carte → ${o.name} : réservations + candidatures relues UNE fois', (t) async {
        await t.runAsync(() async {
          intentOk();
          final c = make(o);
          await c.initiateAndConfirmPayment();
          expect(refreshes, 1, reason: 'accueil (carte principale) et badge Réservations à jour tout de suite');
          expect(c.isProcessing.value, isFalse);
        });
      });
    }

    testWidgets('erreur serveur avant la page carte : relues aussi (l\'accord existe déjà)', (t) async {
      await t.runAsync(() async {
        lotdResponder = (req) => req.url.path.endsWith('/create-payment-intent')
            ? <String, dynamic>{'__status': 500, 'error': 'boom'}
            : <String, dynamic>{};
        final c = make(AirwallexPaymentOutcome.success);
        await c.initiateAndConfirmPayment();
        expect(refreshes, 1);
      });
    });
  });

  // ── 2 & 3 · publication ──────────────────────────────────────────────────
  group('2-3 · publication', () {
    setUp(() async {
      await lotdSetUp(role: 'owner');
      resetSupplyCache600();
      clearPublishDraft600();
      _result = null;
      PublishReservationRequestController.direct661 = true;
      PublishReservationRequestController.publishedScreenOverride649 = true;
    });
    final Future<void> Function() defaultAfter = PublishReservationRequestController.contactAfterPublish661;
    tearDown(() async {
      PublishReservationRequestController.publishedScreenOverride649 = null;
      PublishReservationRequestController.contactAfterPublish661 = defaultAfter;
      await Get.deleteAll(force: true);
      Get.reset();
    });

    test('2 · position connue d\'une ville : profil, puis dernier « Utiliser ma position », jamais une autre ville', () async {
      await lotdSetUp(role: 'owner');
      await _profile();
      expect(knownCityPosition661('Zone test'), (lat: -35.0, lng: -30.0));
      expect(knownCityPosition661('zone TEST '), isNotNull, reason: 'casse et espaces');
      expect(knownCityPosition661('Lyon'), isNull, reason: 'jamais la position d\'une autre ville');
      await _profile(coords: false);
      expect(knownCityPosition661('Zone test'), isNull);
      rememberCityPosition661('Zone test', 48.85, 2.35);
      expect(knownCityPosition661('Zone test'), (lat: 48.85, lng: 2.35));
      expect(knownCityPosition661('Paris'), isNull);
    });

    testWidgets('2 · ville du profil AVEC position : acceptée sans geste (plus de « Il manque : la ville »)', (t) async {
      await _profile();
      _serve();
      await _open(t);
      expect(_c.cityController.text, 'Zone test');
      expect(_c.missingAll661, isNot(contains('postal')));
      expect(_c.missingAll661, isNot(contains('city')));
      expect(_c.missingAll661, isNot(contains('cityPick')));
      expect(_c.userLat.value, -35.0);
      expect(_c.gpsPrecise.value, isTrue);
    });

    testWidgets('2 · ville du profil SANS position : le message dit quoi faire, en un appui', (t) async {
      await _profile(coords: false);
      _serve();
      await _open(t);
      expect(_c.missingAll661, contains('postal'));
      expect(_c.missingWhat661('postal'), contains('Utiliser ma position'));
      expect(_c.missingFieldLabel('postal'), contains('Utiliser ma position'));
      expect(find.textContaining('Utiliser ma position'), findsWidgets);
    });

    testWidgets('3 · iOS : « OK » au-dessus du clavier, « Publier » accessible clavier ouvert, '
        '7 appuis + 1 saisie de « Publier une demande » à l\'accueil', variant: TargetPlatformVariant.only(TargetPlatform.iOS), (t) async {
      PublishReservationRequestController.contactAfterPublish661 = () async {};
      await _profile();
      _serve();
      await _open(t); // 1 : « Publier une demande »
      expect(_c.selectedPetIds, <String>['pet1'], reason: 'Rex coché d\'office');
      await _tap(t, _k('dates620_service_dog_walking')); // 2 : Promenade
      await _tap(t, _k('dem661_day_start')); // 3 : Choisir le jour
      // (4 : le jour voulu dans le calendrier ; ici le jour proposé convient)
      await _tap(t, find.text('OK')); // 5 : OK du calendrier
      await _tap(t, _k('form663_asap')); // 663 : heure de départ (« Dès que possible »)
      await _tap(t, _k('budget587_field')); // 6 : champ prix
      await t.enterText(_k('budget587_field'), '5'); // saisie
      // Clavier ouvert (simulé) : la barre « OK » et « Publier » restent au-dessus.
      t.view.viewInsets = const FakeViewPadding(bottom: 300);
      addTearDown(t.view.resetViewInsets);
      await lotdSettle(t, frames: 2);
      expect(_k('dem661_kb_ok'), findsOneWidget, reason: 'barre « OK » au-dessus du clavier (iOS)');
      expect(_c.firstMissingField, isNull, reason: 'ville du profil + position : tout est prêt');
      final Rect pub = t.getRect(_k('dem661_publish'));
      expect(pub.bottom, lessThanOrEqualTo(852 - 300), reason: '« Publier » n\'est pas sous le clavier');
      await _tap(t, _k('dem661_publish')); // 7 : Publier ma demande
      await lotdSettle(t, frames: 6);
      expect(_taps, 7, reason: '663 : + l\'heure de départ (Daniel, 12/12) ; 7 appuis ici + le choix du jour = 8');
      expect(_result, PublishReservationRequestController.kPublishedResult600);
      expect(find.byKey(const Key('home_publish')), findsOneWidget, reason: 'retour à l\'accueil');
      final sent = lotdRequests.lastWhere((r) => r.method == 'POST' && r.path.endsWith('/posts')).body!;
      expect(sent['budget'], 5);
      expect('${sent['postalCode'] ?? ''}', isEmpty, reason: 'position connue : pas de code postal exigé');
    });

    testWidgets('3 · OK et toucher hors du champ ferment le clavier',
        variant: TargetPlatformVariant.only(TargetPlatform.iOS), (t) async {
      await _profile();
      _serve();
      await _open(t);
      await _tap(t, _k('budget587_field'));
      t.view.viewInsets = const FakeViewPadding(bottom: 300);
      addTearDown(t.view.resetViewInsets);
      await lotdSettle(t, frames: 2);
      final EditableTextState ed = t.state(find.descendant(of: _k('budget587_field'), matching: find.byType(EditableText)));
      expect(ed.widget.focusNode.hasFocus, isTrue);
      expect(ed.widget.textInputAction, TextInputAction.done);
      await t.tap(_k('dem661_kb_ok'));
      await lotdSettle(t, frames: 2);
      expect(ed.widget.focusNode.hasFocus, isFalse, reason: '« OK » ferme le clavier');
      await t.tap(_k('budget587_field'));
      await lotdSettle(t, frames: 2);
      expect(ed.widget.focusNode.hasFocus, isTrue);
      await t.tapAt(const Offset(200, 70)); // hors du champ (en-tête)
      await lotdSettle(t, frames: 2);
      expect(ed.widget.focusNode.hasFocus, isFalse, reason: 'toucher ailleurs ferme le clavier');
    });
  });

  // ── 4, 5, 6 · textes et règles pures ────────────────────────────────────
  group('4-6 · textes', () {
    setUp(() {
      Get.testMode = true;
      Get.addTranslations(<String, Map<String, String>>{'fr_FR': v565For('fr')});
      Get.locale = const Locale('fr', 'FR');
    });

    test('4 · « Proposer mon prix » : phrase claire dès la saisie', () {
      final a = ApplicationModel.fromJson(_appJson(offer: <String, dynamic>{
        'enabled': true, 'canOffer': true, 'currency': 'EUR',
        'currentTotal': 6, 'minAmount': 2.4, 'maxAmount': 18, 'canRaise': true,
      }));
      final String high = offerLiveError661(a, '20');
      expect(high, contains('Choisis un montant entre'));
      expect(high, allOf(contains('2,40'), contains('18,00')));
      expect(offerLiveError661(a, '1'), contains('Choisis un montant entre'));
      expect(offerLiveError661(a, '6'), contains("C'est déjà le prix actuel"));
      expect(offerLiveError661(a, '8'), isEmpty, reason: 'montant valable : pas de phrase');
      expect(offerLiveError661(a, ''), isEmpty);
    });

    test('5 · promenade d\'1 h : la durée, « Dans la journée » sans heure, l\'heure si fixée', () {
      final noHour = slotPlain663(payWhen661(ApplicationModel.fromJson(_appJson())));
      expect(noHour, '17 déc. · 1 h · dans la journée'); // 671 — au milieu d'une ligne
      expect(noHour, isNot(contains('Toute la journée')));
      final slot = slotPlain663(payWhen661(ApplicationModel.fromJson(_appJson(timeSlot: '09:30'))));
      expect(slot, startsWith('17 déc. · 1 h · '));
      expect(slot, contains('9'));
      expect(slot.toLowerCase(), isNot(contains('dans la journée')));
      // Garde : inchangé (dates + créneau).
      final sit = slotPlain663(payWhen661(ApplicationModel.fromJson(_appJson(walker: false, hours: null))));
      expect(sit, startsWith('17 déc.'));
      expect(sit, isNot(contains('1 h')));
    });

    test('6a · UN seul nom pour les frais : « Frais de service » (9 langues, mêmes mots partout)', () {
      const keys = <String>[
        'price661_row_fee', // publication
        'pay661_fee', // récapitulatif « Payer »
        'm0812_fee_plain', // page de paiement
        'booking_agreement_platform_fee_label', // accord de réservation
        'earnings_fee_label', // gains / reçus du prestataire
      ];
      for (final l in _langs) {
        final m = v565For(l);
        final first = m[keys.first];
        for (final k in keys) {
          expect(m[k], first, reason: '$l $k');
        }
        expect(m['m0812_fee']!.startsWith(first!), isTrue, reason: '$l m0812_fee');
        expect(m['send_request_commission_label']!.startsWith(first), isTrue, reason: l);
      }
      expect(v565For('fr')['pay661_fee'], 'Frais de service');
      expect(v565For('fr')['booking_agreement_platform_fee_label'], 'Frais de service');
      for (final v in v565For('fr').values) {
        expect(v.contains('Frais de plateforme'), isFalse, reason: v);
      }
    });

    test('6b · « tu touches » une seule fois dans l\'encadré du promeneur', () {
      final fr = v565For('fr');
      expect(fr['apply661_you_get'], 'Tu touches');
      expect(fr['apply661_owner_price_note']!.toLowerCase(), isNot(contains('touche')));
      expect(fr['apply661_net_note']!.toLowerCase(), isNot(contains('touche')));
    });

    test('6c · bouton « Choisir · 6,00 € » : libellé court dans les 9 langues', () {
      for (final l in _langs) {
        final m = v565For(l);
        expect(m['cand655_choose_current']!.length, lessThanOrEqualTo(9), reason: l);
      }
      expect(v565For('fr')['cand655_choose_current'], 'Choisir');
    });

    test('6d · fiche de réservation : plus de « Aucune action à faire » (sous la carte téléphone + adresse)', () {
      final src = File('lib/views/booking/booking_agreement_screen.dart').readAsStringSync();
      expect(src.contains("'agr569_no_action'.tr"), isFalse);
    });

    test('textes 661 : 9 langues, mêmes clés, jamais vides', () {
      expect(fix661I18n.keys.toSet(), _langs.toSet());
      final fr = fix661I18n['fr']!;
      for (final e in fix661I18n.entries) {
        expect(e.value.keys.toSet(), fr.keys.toSet(), reason: e.key);
        for (final v in e.value.values) {
          expect(v.trim(), isNotEmpty);
        }
        expect(e.value['fix661_offer_between'], allOf(contains('{min}'), contains('{max}')), reason: e.key);
      }
      // 661 (11/12) — rdv661 passe après fix661 ; ses libellés de frais
      // restent ceux de fix661 (aucun recouvrement).
      // 663 — d'autres paquets (663) s'ajoutent après : la règle est qu'AUCUN paquet suivant ne
      // reprend une clé de fix661 (vérifié ci-dessous par v565For), pas sa position exacte.
      final i661 = v565Packs.indexOf(fix661I18n);
      expect(i661, greaterThanOrEqualTo(0));
      for (final later in v565Packs.sublist(i661 + 1)) {
        expect(later['fr']!.keys.toSet().intersection(fr.keys.toSet()), isEmpty,
            reason: 'un paquet après fix661 remplacerait ses libellés');
      }
      for (final l in fix661I18n.keys) {
        for (final e in fix661I18n[l]!.entries) {
          expect(v565For(l)[e.key], e.value, reason: '$l ${e.key}');
        }
      }
    });
  });
}
