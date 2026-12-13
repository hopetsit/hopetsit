// 661 (Daniel, 10/12 — défauts de ZOE, phase 2) — SUIVI côté gardien /
// promeneur.
//
// 1. Une proposition de prix du propriétaire en attente = une action « À
//    faire » du prestataire : comptée dans le badge Réservations (donc dans
//    l'ouverture « Automatique »), carte « Camille te propose 6,67 € ·
//    Répondre au prix » dans l'onglet (plus de « Rien à faire »), sur
//    l'accueil, et côté propriétaire « En attente de la réponse de Paul ».
// 2. Chaque état de la candidature : un statut, un prix (ce qu'il touche),
//    une prochaine étape, qui agit, un bouton au plus.
// 3. Carte « À faire » posée UNE seule fois (accueil : carte OU bandeau).
// 4. Reconnexion : dernier profil retenu, ouverture appliquée après connexion.
// 5. 9 langues, 320 px, texte × 1,5, aucune clé brute.
//
// Capture : SUIVI661_SHOT=<dossier> flutter test test/suivi661_test.dart
//   → suivi_prestataire_apres.png
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/localization/v565/suivi661_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/services/open_on_prefs_3110.dart';
import 'package:hopetsit/utils/map_ui_state.dart';
import 'package:hopetsit/utils/suivi661.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart';
import 'package:hopetsit/views/pet_walker/booking/walker_bookings_screen.dart';
import 'package:hopetsit/widgets/provider_todo661.dart';
import 'package:hopetsit/widgets/stacked_navigation_wrapper.dart';
import 'package:hopetsit/widgets/todo_card661.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'home640_harness.dart';
import 'lotd_harness.dart';

const _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
String get _shots => Platform.environment['SUIVI661_SHOT'] ?? '';

final DateTime _future = DateTime.now().add(const Duration(days: 2));

/// Candidature au format de `GET /applications/my` (côté prestataire).
Map<String, dynamic> _app(
  String id, {
  String status = 'pending',
  double total = 6,
  double net = 5,
  bool negotiated = false,
  List<Map<String, dynamic>>? offers,
  Object? booking,
  bool otherChosen = false,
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
      'pricing': <String, dynamic>{
        'totalPrice': total,
        'netPayout': net,
        'commissionRate': 0.2,
        'currency': 'EUR',
        if (negotiated) 'negotiated2211': true,
      },
      if (offers != null) 'priceOffer2211': <String, dynamic>{'offers': offers},
      if (booking != null) 'bookingId': booking,
      if (otherChosen) 'otherChosen655': true,
    };

Map<String, dynamic> _offer(String status, {double amount = 8}) => <String, dynamic>{
      'amount': amount,
      'currency': 'EUR',
      'status': status,
      'originalTotal': 6,
      'expiresAt': _future.toUtc().toIso8601String(),
    };

MyApplication651 _m(Map<String, dynamic> j) => MyApplication651.fromJson(j);

/// La proposition de Camille : 8,00 € frais compris → 6,67 € pour Paul.
Map<String, dynamic> _pendingOfferJson() => _app('a1', offers: [_offer('pending')]);

/// Réservation (format `GET /bookings/my`) du promeneur.
Map<String, dynamic> _bookingJson(
  String id, {
  String status = 'paid',
  String pay = 'paid',
  String conf = 'none',
  String day = '2026-12-20',
  String? code,
}) =>
    <String, dynamic>{
      'id': id,
      'status': status,
      'paymentStatus': pay,
      'confirmationStatus': conf,
      'date': '${day}T00:00:00.000Z',
      'serviceDay': day,
      'endDay': day,
      'dayOnly': true,
      'timeSlot': '20:00',
      'serviceType': 'dog_walking',
      'duration': 60,
      'handoverCode': code,
      'pets': <Map<String, dynamic>>[
        <String, dynamic>{'id': 'p1', 'petName': 'Rex', 'category': 'dog'},
      ],
      'owner': <String, dynamic>{'id': 'o-1', 'name': 'Camille Essai'},
      'walker': <String, dynamic>{'id': 'w-1', 'name': 'Paul Essai'},
      'pricing': <String, dynamic>{
        'basePrice': 6.67,
        'totalPrice': 8,
        'platformFee': 1.33,
        'netPayout': 6.67,
        'currency': 'EUR',
      },
      'totalAmount': 8,
      'createdAt': '2026-12-05T10:00:00Z',
      'updatedAt': '2026-12-05T10:00:00Z',
    };

BookingModel _bk(String id, {String status = 'paid', String pay = 'paid', String conf = 'none'}) =>
    BookingModel.fromJson(_bookingJson(id, status: status, pay: pay, conf: conf));

/// 20/12 à 17 h : la remise de 20 h n'est pas encore ouverte ; 18 h 30 : ouverte.
final DateTime _early = DateTime(2026, 12, 20, 17, 0);
final DateTime _open = DateTime(2026, 12, 20, 18, 30);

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

/// Espaces insécables (montants « 6,67 € ») ramenés à l'espace simple.
String _n(String s) => s.replaceAll('\u202f', ' ').replaceAll('\u00a0', ' ');

/// Texte affiché, espaces insécables ignorés.
Finder _t(String text) => find.byWidgetPredicate(
    (w) => w is Text && _n(w.data ?? w.textSpan?.toPlainText() ?? '') == text,
    skipOffstage: false);

/// Aucun texte affiché ne doit être une clé brute.
void _noRawKeys(WidgetTester tester, {String? reason}) {
  for (final w in tester.widgetList<Text>(find.byType(Text, skipOffstage: false))) {
    final t = w.data ?? w.textSpan?.toPlainText() ?? '';
    expect(RegExp(r'(suivi661|ux651|ux655|home661|bh0812)_[a-z_]+').hasMatch(t), isFalse,
        reason: '${reason ?? ''} clé brute : « $t »');
  }
}

/// Les 9 états montrés sur la capture (et rendus en 9 langues).
List<Map<String, dynamic>> _screenList() => <Map<String, dynamic>>[
      _pendingOfferJson(),
      _app('a2', total: 8, net: 6.67, negotiated: true, offers: [_offer('accepted')]),
      _app('a3', status: 'accepted', total: 8, net: 6.67,
          booking: <String, dynamic>{'_id': 'b3', 'status': 'agreed', 'paymentStatus': 'pending'}),
      _app('a4', status: 'accepted', total: 8, net: 6.67,
          booking: <String, dynamic>{'_id': 'b4', 'status': 'paid', 'paymentStatus': 'paid'}),
      _app('a5'),
      _app('a6', status: 'rejected'),
    ];

void main() {
  setUpAll(() async {
    Get.testMode = true;
    await initializeDateFormatting('fr');
    for (final l in _langs) {
      await initializeDateFormatting(l);
    }
    await _loadFonts();
  });

  group('i18n suivi661', () {
    test('toutes les clés dans les 9 langues, placeholders gardés, paquet branché', () {
      final fr = suivi661I18n['fr']!;
      expect(fr.length, greaterThanOrEqualTo(50));
      for (final l in _langs) {
        final m = suivi661I18n[l]!;
        expect(m.keys.toSet(), fr.keys.toSet(), reason: l);
        for (final k in fr.keys) {
          expect(m[k]?.trim(), isNotEmpty, reason: '$l $k');
          for (final ph in <String>['{name}', '{amount}', '{date}']) {
            if (fr[k]!.contains(ph)) expect(m[k], contains(ph), reason: '$l $k $ph');
          }
          // 664 — le libellé du bouton vit dans resa664 (« Répondre à l'offre »).
          if (k == 'suivi661_answer_cta') continue;
          expect(v565For(l)[k], m[k], reason: 'paquet branché ($l $k)');
        }
      }
    });
  });

  group('1. proposition de prix en attente = « À faire » + badge', () {
    setUp(() {
      Get.locale = const Locale('fr', 'FR');
      ProviderApps661.resetForTest();
    });

    test('comptée dans le badge du prestataire, avec les dossiers', () {
      final offer = _m(_pendingOfferJson());
      final sent = _m(_app('a5'));
      expect(pendingOffers661(<MyApplication651>[offer, sent]), <MyApplication651>[offer]);
      expect(providerTodoCount661(const <BookingModel>[], <MyApplication651>[offer, sent]), 1);
      // + un dossier « À faire » (demande reçue) = 2.
      final req = _bk('r1', status: 'pending', pay: 'pending');
      expect(providerTodoCount661(<BookingModel>[req], <MyApplication651>[offer], now: _early), 2);
      // Une proposition acceptée, refusée ou échue n'est plus une action.
      expect(providerTodoCount661(const <BookingModel>[], <MyApplication651>[
        _m(_app('x', offers: [_offer('accepted')])),
        _m(_app('y', offers: [_offer('declined')])),
        _m(_app('z', offers: [
          <String, dynamic>{..._offer('pending'), 'expiresAt': '2020-01-01T00:00:00Z'},
        ])),
      ]), 0);
    });

    test('ouverture « Automatique » : la proposition envoie sur Réservations', () {
      final n = providerTodoCount661(const <BookingModel>[], <MyApplication651>[_m(_pendingOfferJson())]);
      expect(openOnAuto661(role: 'walker', todoCount: n), 3);
      expect(openOnAuto661(role: 'sitter', todoCount: n), 3);
      expect(openOnAuto661(role: 'walker', todoCount: 0), 0); // 11/12 : Accueil, plus la PawMap
    });

    test('carte « À faire » : « Camille te propose 6,67 € » · « Répondre à l’offre »', () {
      Get.addTranslations(<String, Map<String, String>>{'fr_FR': v565For('fr')});
      final a = _m(_pendingOfferJson());
      final t = pickTodo661(isOwner: false, bookings: const <BookingModel>[], providerApps: <MyApplication651>[a]);
      expect(t?.kind, TodoKind661.offer);
      expect(offerTodoTitle661(a), allOf(contains('Camille'), contains('6,67')));
      expect(offerTodoSub661(a), contains('5,00'));
      // Un dossier à traiter passe devant la proposition.
      final req = _bk('r1', status: 'pending', pay: 'pending');
      expect(pickTodo661(isOwner: false, bookings: <BookingModel>[req], providerApps: <MyApplication651>[a], now: _early)?.kind,
          TodoKind661.booking);
      // Le propriétaire n'est pas concerné par cette liste.
      expect(pickTodo661(isOwner: true, bookings: const <BookingModel>[], providerApps: <MyApplication651>[a]), isNull);
    });

    test('réserve : seulement pour le profil chargé', () {
      ProviderApps661.put('walker', <MyApplication651>[_m(_pendingOfferJson())]);
      expect(ProviderApps661.offersFor('walker').length, 1);
      expect(ProviderApps661.offersFor('sitter'), isEmpty);
      expect(ProviderApps661.offersFor('owner'), isEmpty);
      ProviderApps661.reset();
      expect(ProviderApps661.offersFor('walker'), isEmpty);
    });

    test('côté propriétaire : « En attente de la réponse de Paul »', () {
      final cand = ApplicationModel.fromJson(<String, dynamic>{
        'id': 'c1',
        'postId': 'p1',
        'status': 'pending',
        'walker': <String, dynamic>{'id': 'w-1', 'name': 'Paul Essai'},
        'pricing': <String, dynamic>{'totalPrice': 6, 'currency': 'EUR'},
        'priceOffer2211View': <String, dynamic>{'status': 'pending', 'amount': 8, 'currency': 'EUR'},
      });
      expect(ownerWaitsOfferAnswer661(<ApplicationModel>[cand]), isTrue);
      final free = ApplicationModel.fromJson(<String, dynamic>{
        'id': 'c2',
        'postId': 'p1',
        'status': 'pending',
        'walker': <String, dynamic>{'id': 'w-2', 'name': 'Inès'},
        'pricing': <String, dynamic>{'totalPrice': 6, 'currency': 'EUR'},
      });
      expect(ownerWaitsOfferAnswer661(<ApplicationModel>[cand, free]), isFalse);
      expect(v565For('fr')['suivi661_owner_wait'], 'En attente de la réponse de {name}');
    });
  });

  group('2. chaque état de candidature : statut + prix + prochaine étape + 1 bouton au plus', () {
    setUp(() {
      Get.addTranslations(<String, Map<String, String>>{'fr_FR': v565For('fr')});
      Get.locale = const Locale('fr', 'FR');
    });

    test('table des états', () {
      final cases = <String, (MyApplication651, BookingModel?, DateTime?, ProvStep661, ProvWho661, bool)>{
        'envoyée': (_m(_app('s')), null, null, ProvStep661.sent, ProvWho661.other, true),
        'proposition reçue': (_m(_pendingOfferJson()), null, null, ProvStep661.offerReceived, ProvWho661.you, true),
        'prix accepté': (_m(_app('pa', total: 8, net: 6.67, negotiated: true, offers: [_offer('accepted')])), null,
            null, ProvStep661.offerAccepted, ProvWho661.other, false),
        'prix gardé': (_m(_app('pd', offers: [_offer('declined')])), null, null, ProvStep661.offerDeclined,
            ProvWho661.other, true),
        'autre profil retenu': (_m(_app('oc', otherChosen: true)), null, null, ProvStep661.otherChosen,
            ProvWho661.other, true),
        'refusée': (_m(_app('rj', status: 'rejected')), null, null, ProvStep661.rejected, ProvWho661.nobody, false),
        'choisi, en attente de paiement': (_m(_app('ap', status: 'accepted', total: 8, net: 6.67,
                booking: <String, dynamic>{'_id': 'b1', 'status': 'agreed', 'paymentStatus': 'pending'})),
            null, null, ProvStep661.awaitingPayment, ProvWho661.other, true),
        'payée (sans liste)': (_m(_app('pd2', status: 'accepted', total: 8, net: 6.67,
                booking: <String, dynamic>{'_id': 'b2', 'status': 'paid', 'paymentStatus': 'paid'})),
            null, null, ProvStep661.confirmed, ProvWho661.nobody, true),
        'payée (fiche)': (_m(_app('c', status: 'accepted', total: 8, net: 6.67, booking: 'bk-c')), _bk('bk-c'),
            _early, ProvStep661.confirmed, ProvWho661.nobody, true),
        'code à saisir': (_m(_app('cd', status: 'accepted', total: 8, net: 6.67, booking: 'bk-cd')),
            _bk('bk-cd'), _open, ProvStep661.codeDue, ProvWho661.you, true),
        'en cours': (_m(_app('ip', status: 'accepted', total: 8, net: 6.67, booking: 'bk-ip')),
            _bk('bk-ip', conf: 'in_progress'), _early, ProvStep661.inProgress, ProvWho661.you, true),
        'retour à confirmer': (_m(_app('rt', status: 'accepted', total: 8, net: 6.67, booking: 'bk-rt')),
            _bk('bk-rt', conf: 'awaiting_confirmation'), _early, ProvStep661.returnToConfirm, ProvWho661.other, true),
        'terminée': (_m(_app('dn', status: 'accepted', total: 8, net: 6.67, booking: 'bk-dn')),
            _bk('bk-dn', status: 'completed', conf: 'confirmed'), _early, ProvStep661.done, ProvWho661.nobody, true),
        'annulée': (_m(_app('cx', status: 'accepted', total: 8, net: 6.67, booking: 'bk-cx')),
            _bk('bk-cx', status: 'cancelled', pay: 'pending'), _early, ProvStep661.cancelled, ProvWho661.nobody, false),
      };
      for (final e in cases.entries) {
        final (a, b, now, step, who, hasPriceLine) = e.value;
        final v = providerCandStep661(a, booking: b, now: now);
        expect(v.step, step, reason: e.key);
        expect(v.status.trim(), isNotEmpty, reason: '${e.key} : statut');
        expect(v.next.trim(), isNotEmpty, reason: '${e.key} : prochaine étape');
        expect(v.who, who, reason: '${e.key} : qui agit');
        if (hasPriceLine) {
          expect(v.price, matches(RegExp(r'\d')), reason: '${e.key} : prix');
        }
        // Un bouton au plus : l'action est unique (la réponse au prix =
        // Accepter / Refuser, la réponse elle-même).
        if (v.action != ProvAction661.none) {
          expect(v.actionLabel.trim(), isNotEmpty, reason: '${e.key} : libellé du bouton');
        }
        for (final t in <String>[v.status, v.price, v.next, v.actionLabel, v.whoLabel('Camille')]) {
          expect(t.contains('suivi661_'), isFalse, reason: '${e.key} : clé brute « $t »');
        }
      }
      // Les textes exacts demandés.
      final ok = providerCandStep661(_m(_app('pa', total: 8, net: 6.67, negotiated: true, offers: [_offer('accepted')])));
      expect(_n(ok.status), 'Prix accepté : tu toucheras 6,67 €');
      expect(ok.next, 'Camille peut maintenant te choisir et payer.');
      expect(providerCandStep661(cases['choisi, en attente de paiement']!.$1).status, 'En attente de paiement');
      final paid = providerCandStep661(cases['payée (sans liste)']!.$1);
      expect(paid.status, 'Réservation confirmée');
      expect(paid.actionLabel, 'Voir le rendez-vous');
      expect(providerCandStep661(_m(_pendingOfferJson())).price, contains('6,67'));
    });
  });

  group('écrans (harnais, sans réseau)', () {
    setUp(() async {
      await lotdSetUp(role: 'walker');
      ProviderApps661.resetForTest();
      // Retour haptique (« Accepter ») : canal de la plateforme simulé.
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, (MethodCall c) async => null);
    });
    tearDown(() async {
      ProviderApps661.resetForTest();
      await Get.deleteAll(force: true);
      Get.reset();
    });

    Future<void> pumpScreen(
      WidgetTester tester,
      Widget home, {
      double width = 393,
      double height = 852,
      double textScale = 1.0,
      Locale locale = const Locale('fr', 'FR'),
      Key? boundary,
    }) async {
      lotdPhone(tester, width: width, height: height);
      if (textScale != 1.0) {
        tester.platformDispatcher.textScaleFactorTestValue = textScale;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      }
      await tester.pumpWidget(RepaintBoundary(key: boundary, child: lotdApp(home, locale: locale)));
      await lotdSettle(tester, frames: 8);
    }

    testWidgets('Réservations › Demandes : la proposition est là, « Action requise » la signale', (tester) async {
      lotdResponder = (req) {
        if (req.url.path.endsWith('/bookings/my')) return <String, dynamic>{'bookings': <Object>[]};
        if (req.url.path.endsWith('/applications/my')) {
          return <String, dynamic>{'applications': <Object>[_pendingOfferJson()]};
        }
        return <String, dynamic>{};
      };
      ProviderApps661.put('walker', <MyApplication651>[_m(_pendingOfferJson())]);
      await pumpScreen(tester, const WalkerBookingsScreen());
      expect(tester.takeException(), isNull);
      // 664 — la page s'ouvre sur Rendez-vous : l'accès « Action requise » y
      // nomme le geste ; la carte est dans Demandes.
      expect(find.byKey(const ValueKey<String>('resa664_action_access')), findsOneWidget);
      expect(find.textContaining("Répondre à l'offre"), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('suivi661_hub_offer_a1')), findsNothing);
      await tester.tap(find.byKey(const ValueKey<String>('booking_tab_requests')));
      await lotdSettle(tester, frames: 4);
      expect(find.byKey(const ValueKey<String>('suivi661_hub_offer_a1')), findsOneWidget);
      expect(find.text("Répondre à l'offre"), findsOneWidget);
      expect(find.textContaining('Camille te propose'), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('resa664_empty_requests')), findsNothing);
      _noRawKeys(tester);
    });

    testWidgets('badge Réservations + ouverture « Automatique » après connexion', (tester) async {
      lotdResponder = (req) {
        if (req.url.path.endsWith('/applications/my')) {
          return <String, dynamic>{'applications': <Object>[_pendingOfferJson()]};
        }
        if (req.url.path.endsWith('/bookings/my')) return <String, dynamic>{'bookings': <Object>[]};
        return <String, dynamic>{};
      };
      Get.put(WalkerBookingsController(), permanent: true);
      OpenOnPrefs3110.load(force: true);
      expect(OpenOnPrefs3110.openOn.value, OpenOnChoice3110.auto);
      OpenOnPrefs3110.markAfterLogin661();
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(StackedNavigationWrapper(screens: const <Widget>[
        SizedBox.expand(key: Key('t0')),
        SizedBox.expand(key: Key('t1')),
        SizedBox.expand(key: Key('t2')),
        SizedBox.expand(key: Key('t3')),
        SizedBox.expand(key: Key('t4')),
      ])));
      for (var i = 0; i < 40; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }
      tester.takeException();
      expect(ProviderApps661.offersFor('walker').length, 1);
      // Le badge de l'onglet Réservations affiche 1.
      expect(find.text('1'), findsWidgets);
      // « Automatique » : une action attend → Réservations.
      expect(currentMainTab.value, 3);
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pump(const Duration(seconds: 3));
    });

    testWidgets('accueil : carte « À faire » OU bandeau, jamais les deux', (tester) async {
      ProviderApps661.put('walker', <MyApplication651>[_m(_pendingOfferJson())]);
      await pumpScreen(tester, const Scaffold(body: SingleChildScrollView(child: ProviderHomeTodo661(role: 'walker'))));
      expect(tester.takeException(), isNull);
      expect(find.byKey(const ValueKey<String>('suivi661_home_todo')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('suivi661_home_band')), findsNothing);
      expect(find.byType(TodoCard661), findsOneWidget);
      // Rien à faire : le bandeau d'avant revient (neutre masqué), sans carte.
      ProviderApps661.reset();
      await lotdSettle(tester);
      expect(find.byType(TodoCard661), findsNothing);
      expect(find.byKey(const ValueKey<String>('suivi661_home_band')), findsOneWidget);
    });

    testWidgets('PawMap / écrans choisis : la carte auto ne s\'affiche qu\'en ouverture explicite', (tester) async {
      ProviderApps661.put('walker', <MyApplication651>[_m(_pendingOfferJson())]);
      OpenOnPrefs3110.openOn.value = OpenOnChoice3110.auto;
      await pumpScreen(tester, Scaffold(body: Column(children: <Widget>[TodoCard661.auto(role: 'walker', dense: true)])));
      expect(find.byType(TodoCard661), findsNothing);
      OpenOnPrefs3110.openOn.value = OpenOnChoice3110.pawmap;
      await lotdSettle(tester);
      expect(find.byType(TodoCard661), findsOneWidget);
      expect(find.text("Répondre à l'offre"), findsOneWidget);
      OpenOnPrefs3110.openOn.value = OpenOnChoice3110.auto;
    });

    testWidgets('Mes candidatures : chaque carte a statut, prix, prochaine étape (capture)', (tester) async {
      const k = Key('suivi661_shot');
      // Fenêtre d'iPhone (393 × 852, échelle 1) ; l'écran est dessiné sur
      // 2 700 px de haut au-delà de la fenêtre pour tout voir sur une image
      // sans gonfler les hauteurs (une fenêtre plus haute les étirerait).
      await pumpScreen(
        tester,
        OverflowBox(
          alignment: Alignment.topCenter,
          maxHeight: 1640,
          child: RepaintBoundary(
            key: k,
            child: SizedBox(
              height: 1640,
              child: MyApplications651Screen(role: 'walker', loader: () async => _screenList()),
            ),
          ),
        ),
      );
      expect(tester.takeException(), isNull);
      // a1 (proposition reçue) : son encadré = statut « Camille te propose
      // 6,67 € », ce qu'il toucherait, l'échéance, Accepter / Refuser.
      expect(find.byKey(const ValueKey<String>('ux651_offer_a1')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('suivi661_status_a1')), findsNothing);
      expect(_t('Camille te propose 6,67 €'), findsOneWidget);
      for (final id in <String>['a2', 'a3', 'a4', 'a5', 'a6']) {
        expect(find.byKey(ValueKey<String>('suivi661_status_$id')), findsOneWidget, reason: id);
        expect(find.byKey(ValueKey<String>('suivi661_next_$id')), findsOneWidget, reason: id);
      }
      for (final id in <String>['a2', 'a3', 'a4', 'a5']) {
        // a2 : le prix est DANS le statut (« Prix accepté : tu toucheras 6,67 € »).
        if (id == 'a2') continue;
        expect(find.byKey(ValueKey<String>('suivi661_price_$id')), findsOneWidget, reason: id);
      }
      expect(_t('Prix accepté : tu toucheras 6,67 €'), findsOneWidget);
      expect(find.text('Camille peut maintenant te choisir et payer.'), findsOneWidget);
      expect(find.text('En attente de paiement'), findsOneWidget);
      expect(find.text('Réservation confirmée'), findsOneWidget);
      expect(find.text('Accepter'), findsOneWidget);
      expect(find.text('Refuser'), findsOneWidget);
      // Un bouton au plus par carte (hors Accepter / Refuser de la proposition).
      expect(find.byKey(const ValueKey<String>('suivi661_btn_a4')), findsOneWidget);
      for (final id in <String>['a2', 'a3', 'a5', 'a6']) {
        expect(find.byKey(ValueKey<String>('suivi661_btn_$id')), findsNothing, reason: id);
      }
      // La réserve partagée est alimentée par l'écran (pas de 2e appel).
      expect(ProviderApps661.offersFor('walker').length, 1);
      _noRawKeys(tester);
      await _shotOf(tester, find.byKey(k), 'suivi_prestataire_apres');
    });

    testWidgets('Accepter → « Prix accepté : tu toucheras 6,67 € » et la prochaine étape', (tester) async {
      var accepted = false;
      await pumpScreen(
        tester,
        MyApplications651Screen(
          role: 'walker',
          loader: () async => <Map<String, dynamic>>[
            accepted
                ? _app('a1', total: 8, net: 6.67, negotiated: true, offers: [_offer('accepted')])
                : _pendingOfferJson(),
          ],
          answerer: (id, ok) async {
            accepted = ok;
            return <String, dynamic>{'ok': true};
          },
        ),
      );
      final accept = find.byKey(const ValueKey<String>('ux651_accept_a1'));
      await tester.ensureVisible(accept);
      await tester.pump();
      await tester.tap(accept, warnIfMissed: true);
      await lotdSettle(tester, frames: 8);
      expect(accepted, isTrue);
      expect(_t('Prix accepté : tu toucheras 6,67 €'), findsOneWidget);
      expect(find.text('Camille peut maintenant te choisir et payer.'), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('ux651_offer_a1')), findsNothing);
      // Bandeau de confirmation.
      expect(find.textContaining('tu toucheras 6,67'), findsWidgets);
      tester.takeException();
      await lotdSettle(tester, frames: 20);
    });

    for (final l in _langs) {
      testWidgets('langue $l : 320 px, texte × 1,5, aucune clé brute, aucun débordement', (tester) async {
        await initializeDateFormatting(l);
        await pumpScreen(
          tester,
          MyApplications651Screen(role: 'walker', loader: () async => _screenList()),
          width: 320,
          height: 3600,
          textScale: 1.5,
          locale: Locale(l),
        );
        expect(tester.takeException(), isNull, reason: l);
        _noRawKeys(tester, reason: l);
        ProviderApps661.put('walker', <MyApplication651>[_m(_pendingOfferJson())]);
        await tester.pumpWidget(RepaintBoundary(
            child: lotdApp(const Scaffold(body: SingleChildScrollView(child: ProviderHomeTodo661(role: 'walker'))),
                locale: Locale(l))));
        await lotdSettle(tester);
        expect(tester.takeException(), isNull, reason: '$l carte « À faire »');
        _noRawKeys(tester, reason: '$l carte');
      });
    }
  });

  group('4. reconnexion', () {
    setUp(() async {
      await lotdSetUp(role: 'walker');
    });

    test('le dernier profil actif est retenu par e-mail et survit à la déconnexion', () async {
      expect(OpenOnPrefs3110.lastRoleFor('paul@example.test'), isNull);
      OpenOnPrefs3110.rememberRoleFor('Paul@Example.test ', 'walker');
      expect(OpenOnPrefs3110.lastRoleFor('paul@example.test'), 'walker');
      OpenOnPrefs3110.rememberRoleFor('paul@example.test', 'sitter');
      expect(OpenOnPrefs3110.lastRoleFor('PAUL@example.test'), 'sitter');
      // Valeurs invalides ignorées.
      OpenOnPrefs3110.rememberRoleFor('paul@example.test', 'admin');
      OpenOnPrefs3110.rememberRoleFor('', 'walker');
      expect(OpenOnPrefs3110.lastRoleFor('paul@example.test'), 'sitter');
      // Clé hors de celles que la déconnexion efface.
      final box = GetStorage();
      await box.remove('auth_token');
      await box.remove('user_role');
      expect(OpenOnPrefs3110.lastRoleFor('paul@example.test'), 'sitter');
    });

    test('drapeau « après connexion » lu une seule fois', () {
      expect(OpenOnPrefs3110.takeAfterLogin661(), isFalse);
      OpenOnPrefs3110.markAfterLogin661();
      expect(OpenOnPrefs3110.takeAfterLogin661(), isTrue);
      expect(OpenOnPrefs3110.takeAfterLogin661(), isFalse);
    });
  });
}
