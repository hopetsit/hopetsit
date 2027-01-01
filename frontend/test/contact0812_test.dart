// 08/12/2026 (ZOE, lot C) — « Facilite la mise en relation » (§3 de Daniel) :
//   1. qui peut écrire à qui (3 rôles) et l'étape qui manque (402 du serveur) ;
//   2. double appui : UN appel, UN écran ; feuille « une étape d'abord » avec
//      l'action pour avancer ;
//   3. résumé du fil (animal, créneau, prix, qui doit répondre) et boutons
//      selon le rôle connecté (Accepter / Garder mon prix, Payer, Voir la
//      réservation, Répondre) ;
//   4. ligne « proposition de prix » sur la rangée d'un candidat ;
//   5. « Écrire à [prénom] » sous « Réserver » (9 langues, 320 dp) ;
//   6. paquet i18n : 9 langues, mêmes clés, mêmes variables.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/contact0812_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/views/chat_shared/chat_context0812.dart';
import 'package:hopetsit/views/chat_shared/chat_open0812.dart';
import 'package:hopetsit/views/map/pawmap_rates.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand655.dart';
import 'package:hopetsit/views/service_provider/widgets/provider_action_bar.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'plain_dates677.dart' show slotPlain663;

const _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];

Widget _app(Widget child, {String lang = 'fr'}) => ScreenUtilInit(
      designSize: const Size(393, 852),
      builder: (_, __) => GetMaterialApp(
        translations: AppTranslations(),
        locale: Locale(lang),
        fallbackLocale: const Locale('en'),
        home: Scaffold(body: child),
      ),
    );

void _phone(WidgetTester tester, {double width = 393}) {
  tester.view.physicalSize = Size(width, 852);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
}

ApiException _gate(String step) => ApiException('Chat requires…',
    statusCode: 402,
    details: <String, dynamic>{'code': 'CHAT_ACCESS_REQUIRED', 'missingStep0812': step});

Map<String, dynamic> _ctx(Map<String, dynamic> over) => <String, dynamic>{
      'conversationId': 'c1',
      'context': <String, dynamic>{
        'applicationId': 'a1',
        'postId': 'p1',
        'bookingId': null,
        'providerRole': 'walker',
        'serviceType': 'dog_walking',
        'slot': <String, dynamic>{
          'startDay': '2026-12-20',
          'endDay': '2026-12-20',
          'timeFrom': '18:00',
          'timeTo': '',
          'timeSlot': '',
          'tbd': false,
        },
        'applicationStatus': 'pending',
        'price': <String, dynamic>{'amount': 120, 'currency': 'EUR', 'feesIncluded': true},
        'offer': null,
        'state': 'application_waiting_owner',
        'awaiting': 'owner',
        'nextAction': 'choose',
        'viewerSide': 'owner',
        'petNames': <String>['Hélios'],
        'petPhoto': '',
        'others': 0,
        ...over,
      },
    };

ApplicationModel _cand({Map<String, dynamic>? offer, String status = 'pending'}) =>
    ApplicationModel.fromJson(<String, dynamic>{
      'id': 'x1',
      'postId': 'p1',
      'status': status,
      'createdAt': '2026-12-01T10:00:00Z',
      'description': '',
      'walker': <String, dynamic>{'id': 'w1', 'name': 'Léo Martin', 'currency': 'EUR', 'rating': 0, 'reviewsCount': 0},
      'pricing': <String, dynamic>{'totalPrice': 120, 'appliedRate': 10, 'unit': 'day', 'currency': 'EUR'},
      if (offer != null) 'priceOffer2211View': offer,
    });

void main() {
  setUpAll(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    Get.testMode = true;
    await initializeDateFormatting('fr');
  });
  setUp(() {
    Get.locale = const Locale('fr', 'FR');
    Get.addTranslations(<String, Map<String, String>>{'fr_FR': v565For('fr')});
    ChatOpen0812.resetForTest();
  });

  group('6. paquet i18n', () {
    test('9 langues, mêmes clés, jamais vides, mêmes variables, paquet branché', () {
      final fr = contact0812I18n['fr']!;
      final ph = RegExp(r'\{[a-z]+\}');
      for (final l in _langs) {
        final m = contact0812I18n[l]!;
        expect(m.keys.toSet(), fr.keys.toSet(), reason: l);
        for (final e in m.entries) {
          expect(e.value.trim(), isNotEmpty, reason: '$l ${e.key}');
          expect(ph.allMatches(e.value).map((x) => x[0]).toSet(),
              ph.allMatches(fr[e.key]!).map((x) => x[0]).toSet(),
              reason: '$l ${e.key}');
        }
        expect(v565For(l)['c0812_write_to'], m['c0812_write_to'], reason: 'branché ($l)');
      }
    });
  });

  group('1. qui écrit à qui, étape manquante', () {
    test('routes des 3 rôles', () {
      expect(ChatOpen0812.routeFor('owner', 'sitter'), ChatRoute0812.ownerToProvider);
      expect(ChatOpen0812.routeFor('owner', 'walker'), ChatRoute0812.ownerToProvider);
      expect(ChatOpen0812.routeFor('sitter', 'owner'), ChatRoute0812.sitterToOwner);
      expect(ChatOpen0812.routeFor('pet_sitter', 'owner'), ChatRoute0812.sitterToOwner);
      expect(ChatOpen0812.routeFor('walker', 'owner'), ChatRoute0812.walkerToOwner);
      expect(ChatOpen0812.routeFor('walker', 'sitter'), ChatRoute0812.notAllowed);
      expect(ChatOpen0812.routeFor('owner', 'owner'), ChatRoute0812.notAllowed);
    });
    test('402 → étape lue dans la réponse ; 403 bloqué ; autre erreur = ni l\'un ni l\'autre', () {
      expect(ChatOpen0812.gateStepOf(_gate('send_request')), ChatGateStep0812.sendRequest);
      expect(ChatOpen0812.gateStepOf(_gate('apply')), ChatGateStep0812.apply);
      expect(ChatOpen0812.gateStepOf(_gate('?')), ChatGateStep0812.unknown);
      final blocked = ApiException('x', statusCode: 403, details: {'error': 'Messaging is disabled because one user has been blocked.'});
      expect(ChatOpen0812.isBlocked(blocked), isTrue);
      expect(ChatOpen0812.isGate(blocked), isFalse);
      expect(ChatOpen0812.isBlocked(ApiException('x', statusCode: 500)), isFalse);
    });
    test('identifiant du fil et libellé « Écrire à [prénom] »', () {
      expect(ChatOpen0812.conversationIdOf({'conversation': {'_id': 'abc'}}), 'abc');
      expect(ChatOpen0812.conversationIdOf({'conversation': {'id': 'def'}}), 'def');
      expect(ChatOpen0812.conversationIdOf({}), '');
      expect(ChatOpen0812.writeLabel('Camille Durand'), 'Écrire à Camille');
    });
  });

  group('2. double appui et feuille « une étape d\'abord »', () {
    testWidgets('3 appuis pendant l\'appel → 1 appel serveur, 1 écran', (tester) async {
      _phone(tester);
      var calls = 0, navs = 0;
      final done = Completer<Map<String, dynamic>>();
      ChatOpen0812.starterOverride = (route, id, role) {
        calls++;
        expect(route, ChatRoute0812.ownerToProvider);
        return done.future;
      };
      ChatOpen0812.navigatorOverride = (route, id, name, avatar, draft) {
        navs++;
        expect(id, 'conv-1');
        expect(draft, 'Bonjour');
      };
      await tester.pumpWidget(_app(const SizedBox()));
      final f = <Future<String?>>[
        for (var i = 0; i < 3; i++)
          ChatOpen0812.open(peerId: 'w1', peerRole: 'walker', peerName: 'Léo', viewerRole: 'owner', initialDraft: 'Bonjour'),
      ];
      expect(ChatOpen0812.isBusy(ChatOpen0812.keyOf('owner', 'walker', 'w1')), isTrue);
      done.complete({'conversation': {'id': 'conv-1'}});
      final r = await Future.wait(f);
      expect(calls, 1);
      expect(navs, 1);
      expect(r.whereType<String>().toList(), ['conv-1']);
      expect(ChatOpen0812.isBusy(ChatOpen0812.keyOf('owner', 'walker', 'w1')), isFalse);
    });

    testWidgets('402 « send_request » → feuille, l\'action ouvre la demande', (tester) async {
      _phone(tester);
      var asked = 0;
      ChatOpen0812.starterOverride = (r, id, role) => Future.error(_gate('send_request'));
      await tester.pumpWidget(_app(Builder(
        builder: (ctx) => TextButton(
          onPressed: () => ChatOpen0812.open(
            context: ctx, peerId: 's1', peerRole: 'sitter', peerName: 'Camille Durand',
            viewerRole: 'owner', onSendRequest: () => asked++),
          child: const Text('go'),
        ),
      )));
      await tester.tap(find.text('go'));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('chat0812_gate_sheet')), findsOneWidget);
      expect(find.text('Pour écrire à Camille, une étape d\'abord'), findsOneWidget);
      expect(find.textContaining('Envoie une demande de garde ou de promenade à Camille'), findsOneWidget);
      expect(find.text('Envoyer une demande à Camille'), findsOneWidget);
      expect(find.text('Écrire sans attendre avec Paw Premium'), findsOneWidget);
      await tester.tap(find.byKey(const Key('chat0812_gate_action')));
      await tester.pumpAndSettle();
      expect(asked, 1);
      expect(find.byKey(const Key('chat0812_gate_sheet')), findsNothing);
    });

    testWidgets('402 « apply » côté gardien → « Voir les demandes de … »', (tester) async {
      _phone(tester);
      ChatOpen0812.starterOverride = (r, id, role) {
        expect(r, ChatRoute0812.sitterToOwner);
        return Future.error(_gate('apply'));
      };
      await tester.pumpWidget(_app(Builder(
        builder: (ctx) => TextButton(
          onPressed: () => ChatOpen0812.open(
            context: ctx, peerId: 'o1', peerRole: 'owner', peerName: 'Daniel',
            viewerRole: 'sitter', onApply: () {}),
          child: const Text('go'),
        ),
      )));
      await tester.tap(find.text('go'));
      await tester.pumpAndSettle();
      expect(find.text('Voir les demandes de Daniel'), findsOneWidget);
      await tester.tap(find.byKey(const Key('chat0812_gate_close')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('chat0812_gate_sheet')), findsNothing);
    });
  });

  group('3. résumé du fil et actions selon le rôle', () {
    test('propriétaire, candidature en attente : résumé, pas de doublon avec le bandeau 628', () {
      final c = ChatContext0812.tryParse(_ctx({}))!;
      final line = slotPlain663(chatSummaryLine0812(c, now: DateTime(2026, 12, 8)));
      expect(line, startsWith('Hélios · '));
      expect(line, contains('20 déc.'));
      expect(line.replaceAll('\u00A0', ' ').replaceAll('\u2060', ''), endsWith('18 h'));
      expect(chatStatusLine0812(c, 'Léo'), '');
      expect(chatActions0812(c), isEmpty);
      expect(c.myTurn, isTrue);
    });
    test('proposition en attente : le propriétaire attend, le promeneur répond (net affiché)', () {
      final offer = {'status': 'pending', 'amount': 90, 'currency': 'EUR', 'providerNet': 75, 'expiresAt': '2026-12-10T10:00:00Z'};
      final o = ChatContext0812.tryParse(_ctx({'state': 'offer_waiting_provider', 'awaiting': 'provider', 'nextAction': null, 'offer': offer}))!;
      expect(chatStatusLine0812(o, 'Léo'), contains('attend la réponse de Léo'));
      expect(chatStatusLine0812(o, 'Léo'), contains('90'));
      expect(chatActions0812(o), isEmpty);
      expect(o.myTurn, isFalse);
      final p = ChatContext0812.tryParse(_ctx({
        'state': 'offer_waiting_provider', 'awaiting': 'provider', 'nextAction': 'answer_offer',
        'viewerSide': 'provider', 'offer': offer,
        'price': {'amount': 100, 'currency': 'EUR', 'feesIncluded': false},
      }))!;
      expect(chatStatusLine0812(p, 'Daniel'), startsWith('Daniel te propose'));
      expect(chatNetLine0812(p), contains('75'));
      expect(chatActions0812(p), [ChatCtxAction0812.acceptOffer, ChatCtxAction0812.keepPrice]);
      expect(p.myTurn, isTrue);
    });
    test('réservation à payer : propriétaire « Payer » + « Voir la réservation », prestataire « Voir »', () {
      final o = ChatContext0812.tryParse(_ctx({'bookingId': 'b1', 'state': 'booking_waiting_payment', 'nextAction': 'pay'}))!;
      expect(chatActions0812(o), [ChatCtxAction0812.pay, ChatCtxAction0812.seeBooking]);
      expect(chatStatusLine0812(o, 'Léo'), 'Léo a accepté · à toi de payer');
      final p = ChatContext0812.tryParse(_ctx({'bookingId': 'b1', 'state': 'booking_waiting_payment', 'nextAction': 'view_booking', 'viewerSide': 'provider'}))!;
      expect(chatActions0812(p), [ChatCtxAction0812.seeBooking]);
      final q = ChatContext0812.tryParse(_ctx({'bookingId': 'b1', 'state': 'booking_waiting_provider', 'nextAction': 'answer_booking', 'viewerSide': 'provider', 'awaiting': 'provider'}))!;
      expect(chatActions0812(q), [ChatCtxAction0812.answerBooking]);
      expect(chatStatusLine0812(q, 'Daniel'), 'Daniel attend ta réponse');
    });
    test('rien de lié / dates à prévoir / plusieurs animaux', () {
      expect(ChatContext0812.tryParse({'conversationId': 'c', 'context': null}), isNull);
      final t = ChatContext0812.tryParse(_ctx({'slot': {'tbd': true}, 'petNames': ['Hélios', 'Nala', 'Rex']}))!;
      expect(chatSlotLabel0812(t), 'Dates à prévoir');
      expect(chatPetsLabel0812(t.petNames), 'Hélios, Nala et Rex');
    });

    testWidgets('barre du prestataire : « Accepter 90,00 € » envoie la réponse et relit le résumé', (tester) async {
      _phone(tester);
      var reads = 0;
      final answers = <bool>[];
      final offer = {'status': 'pending', 'amount': 90, 'currency': 'EUR', 'providerNet': 75};
      await tester.pumpWidget(_app(ChatContextBar0812(
        conversationId: 'c1',
        peerName: 'Daniel Armando',
        accent: const Color(0xFF078A3C),
        fetcher: (_) async {
          reads++;
          return _ctx({
            'state': reads == 1 ? 'offer_waiting_provider' : 'application_waiting_owner',
            'awaiting': reads == 1 ? 'provider' : 'owner',
            'nextAction': reads == 1 ? 'answer_offer' : null,
            'viewerSide': 'provider',
            'offer': reads == 1 ? offer : {...offer, 'status': 'accepted'},
            'price': {'amount': reads == 1 ? 100 : 75, 'currency': 'EUR', 'feesIncluded': false},
          });
        },
        onAnswerOffer: (id, accept) async {
          expect(id, 'a1');
          answers.add(accept);
        },
      )));
      await tester.pump();
      expect(find.byKey(const Key('chat0812_context_bar')), findsOneWidget);
      expect(find.textContaining('Daniel te propose'), findsOneWidget);
      expect(find.textContaining('Tu toucherais'), findsOneWidget);
      expect(find.byKey(const Key('chat0812_accept_offer')), findsOneWidget);
      // Retour haptique : le canal plateforme répond (sinon il n'aboutit jamais en test).
      tester.binding.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, (call) async => null);
      await tester.tap(find.byKey(const Key('chat0812_accept_offer')));
      for (var i = 0; i < 10; i++) {
        await tester.pump(const Duration(milliseconds: 300));
      }
      expect(answers, [true]);
      expect(reads, 2);
      expect(find.byKey(const Key('chat0812_accept_offer')), findsNothing);
      expect(find.textContaining('Tu as accepté'), findsOneWidget);
      await tester.pump(const Duration(seconds: 5));
    });

    testWidgets('serveur sans la route (404) : pas de barre, pas d\'erreur', (tester) async {
      _phone(tester);
      await tester.pumpWidget(_app(ChatContextBar0812(
        conversationId: 'c1', peerName: 'Léo', accent: Colors.orange,
        fetcher: (_) async => throw ApiException('Not found', statusCode: 404),
      )));
      await tester.pump();
      expect(find.byKey(const Key('chat0812_context_bar')), findsNothing);
    });
  });

  group('4. rangée d\'un candidat : proposition de prix', () {
    test('en attente / acceptée / gardée / expirée (même à l\'heure dépassée)', () {
      final now = DateTime.utc(2026, 12, 8, 12);
      String line(Map<String, dynamic> o) => candOfferLine0812(_cand(offer: o), 'Léo', now: now);
      expect(line({'status': 'pending', 'amount': 90, 'currency': 'EUR', 'expiresAt': '2026-12-10T10:00:00Z'}),
          'Ta proposition 90,00 € · réponse de Léo attendue');
      expect(line({'status': 'pending', 'amount': 90, 'currency': 'EUR', 'expiresAt': '2026-12-08T10:00:00Z'}),
          contains('a expiré sans réponse'));
      expect(line({'status': 'accepted', 'amount': 90, 'currency': 'EUR'}), 'Prix accepté par Léo : 90,00 €');
      expect(line({'status': 'declined', 'amount': 90, 'currency': 'EUR'}), 'Léo garde son prix');
      expect(candOfferLine0812(_cand(), 'Léo', now: now), '');
      expect(candOfferLine0812(_cand(offer: {'status': 'pending', 'amount': 90}, status: 'rejected'), 'Léo', now: now), '');
    });
  });

  group('5. « Écrire à [prénom] » sous « Réserver »', () {
    for (final width in [320.0, 375.0]) {
      testWidgets('9 langues à $width dp : lisible, rien ne déborde, le tap appelle onMessage', (tester) async {
        _phone(tester, width: width);
        for (final l in _langs) {
          var msg = 0, book = 0;
          await tester.pumpWidget(_app(
            Align(
              alignment: Alignment.bottomCenter,
              child: ProviderActionBar(
                role: 'walker',
                rates: const PawProviderRates(currency: 'EUR', role: 'walker', halfHour: 10),
                messageName: 'Maximilienne Dupont-Lefebvre',
                onBook: () => book++,
                onMessage: () => msg++,
              ),
            ),
            lang: l,
          ));
          await tester.pump();
          expect(tester.takeException(), isNull, reason: '$l $width');
          final label = tester.widget<Text>(find.byKey(const ValueKey<String>('provider_message_label'))).data!;
          expect(label, contains('Maximilienne'), reason: l);
          expect(label, isNot(contains('{name}')), reason: l);
          await tester.tap(find.byKey(const ValueKey<String>('provider_message')));
          await tester.tap(find.byKey(const ValueKey<String>('provider_book')));
          await tester.pump(const Duration(milliseconds: 100));
          expect(msg, 1, reason: l);
          expect(book, 1, reason: l);
        }
      });
    }
  });
}
