// 667 — A. RENCONTRE GRATUITE : données, interrupteur, heure du lieu, double
// appui, réseau coupé, fenêtre d'organisation, carte qui évolue sur place,
// accueil et Réservations.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/localization/v565/meet667_i18n.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/services/pre_meet667.dart';
import 'package:hopetsit/utils/meet_time667.dart';
import 'package:hopetsit/utils/slot663.dart' show kNbsp663, slotPlain663;
import 'package:hopetsit/views/chat_shared/chat_context0812.dart';
import 'package:hopetsit/views/meet667/meet_card667.dart';
import 'package:hopetsit/views/meet667/meet_places667.dart';
import 'package:hopetsit/views/meet667/meet_sheet667.dart';

import 'lotd_harness.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';

String _day(int n) => sDay(n);
DateTime _at(int days, int h) => sAt(days, h);

Finder k(String s) => find.byKey(ValueKey<String>(s));

Future<void> tapAt(WidgetTester t, Finder f) async {
  await t.ensureVisible(f);
  await t.pump(const Duration(milliseconds: 200));
  await t.tap(f);
  await bSettle(t, frames: 4);
}

void main() {
  setUpAll(bSetUpAll);
  setUp(() {
    funnelSink654 = (_, __) {};
    MeetPlaces667.originOverride = (_) async => (lat: 48.88, lng: 2.32);
    MeetPlaces667.nearbyOverride = (_) async => const <MeetPlace667>[
          MeetPlace667(label: 'Parc Monceau', lat: 48.8797, lng: 2.3090, category: 'park', km: 0.9),
          MeetPlace667(label: 'Square des Batignolles', lat: 48.8876, lng: 2.3165, category: 'park', km: 1.1),
        ];
  });
  tearDown(() async {
    funnelSink654 = null;
    MeetPlaces667.originOverride = null;
    MeetPlaces667.nearbyOverride = null;
    MeetDraft667.kept.clear();
    await bTearDown();
  });

  group('textes', () {
    test('9 langues : mêmes clés, aucun trou, mêmes variables', () {
      const List<String> langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
      final Set<String> ref = meet667I18n['fr']!.keys.toSet();
      final RegExp v = RegExp(r'\{[a-z]+\}');
      for (final String l in langs) {
        expect(meet667I18n[l]!.keys.toSet(), ref, reason: l);
        for (final String key in ref) {
          final String s = meet667I18n[l]![key]!;
          expect(s.trim(), isNotEmpty, reason: '$l $key');
          expect((v.allMatches(s).map((m) => m.group(0)).toList()..sort()),
              (v.allMatches(meet667I18n['fr']![key]!).map((m) => m.group(0)).toList()..sort()), reason: '$l $key');
        }
      }
    });
    test('règles de Daniel : ni « Pet-sitter » en français, ni promesse inventée, anglais américain', () {
      for (final String s in meet667I18n['fr']!.values) {
        expect(s.toLowerCase(), isNot(contains('sitter')), reason: s);
        expect(s.toLowerCase(), isNot(contains('wallet')), reason: s);
      }
      for (final String l in meet667I18n.keys) {
        for (final String s in meet667I18n[l]!.values) {
          expect(
            RegExp(r'assur|insur|garanti|guarant|rembours|refund|reembols|rimbors|erstatt|versicher|ubezpiecz|zwrot|환불|보험|返金|保険', caseSensitive: false).hasMatch(s),
            isFalse,
            reason: '$l : $s',
          );
        }
      }
      for (final String s in meet667I18n['en']!.values) {
        expect(RegExp(r'cancelled|colour|favourite|organise').hasMatch(s), isFalse, reason: s);
      }
    });
  });

  group('heure du lieu', () {
    final DateTime dallas = DateTime.utc(2026, 12, 20, 0); // 18 h le 19 à Dallas, 1 h le 20 à Paris
    test('Dallas vu de Paris : toujours l\'heure de Dallas', () {
      expect(placeWall667(dallas, 'America/Chicago'), DateTime(2026, 12, 19, 18));
      final DateTime now = DateTime.utc(2026, 12, 18, 20); // le 18 à Dallas
      expect(meetWhen667(dallas, 'America/Chicago', now: now, lang: 'en').replaceAll(' ', ' ').replaceAll('⁠', ''), 'Tomorrow at 6:00 PM');
      expect(meetWhen667(dallas, 'Europe/Paris', now: now, lang: 'fr').replaceAll(kNbsp663, ' '), 'Dim. 20 déc. à 1 h');
      expect(meetWhen667(dallas, 'America/Chicago', now: now.subtract(const Duration(days: 4)), lang: 'en').replaceAll(' ', ' ').replaceAll('⁠', ''), 'Sat, Dec 19 at 6:00 PM');
    });
    test('changement d\'heure et fuseau illisible', () {
      expect(placeWall667(DateTime.utc(2026, 10, 24, 16), 'Europe/Paris').hour, 18);
      expect(placeWall667(DateTime.utc(2026, 10, 25, 16), 'Europe/Paris').hour, 17);
      final DateTime d = DateTime.utc(2026, 6, 1, 12);
      expect(placeWall667(d, 'Nulle/Part').hour, d.toLocal().hour);
      expect(otherZone667(d, 'Nulle/Part'), isFalse);
    });
    test('« (heure du lieu) » seulement quand le téléphone est ailleurs', () {
      final DateTime d = DateTime.utc(2026, 12, 20, 0);
      final bool diff = d.toLocal().hour != 18;
      expect(otherZone667(d, 'America/Chicago'), diff);
    });
    test('ce qui part au serveur : jour et heure du lieu', () {
      expect(meetDayBody667(DateTime(2026, 1, 5)), '2026-01-05');
      expect(meetTimeBody667(9, 5), '09:05');
    });
    test('trop tôt : moins de 15 minutes au lieu', () {
      final DateTime n = DateTime(2026, 12, 17, 17, 50);
      expect(meetTooSoon667(DateTime(2026, 12, 17), 18, 0, n), isTrue);
      expect(meetTooSoon667(DateTime(2026, 12, 17), 18, 5, n), isFalse);
    });
  });

  group('données', () {
    test('lecture d\'une rencontre ; illisible = null', () {
      final PreMeet667 m = PreMeet667.tryParse(bMeet(startAt: _at(1, 18), side: 'provider'))!;
      expect(m.myTurn, isTrue);
      expect(m.canAccept && m.canDecline && m.canReschedule, isTrue);
      expect(PreMeet667.tryParse(<String, dynamic>{'id': 'x'}), isNull);
      expect(PreMeet667.tryParse('texte'), isNull);
    });
    test('accueil : ma réponse d\'abord, puis « alors ? », puis la prochaine', () {
      final PreMeet667 wait = PreMeet667.tryParse(bMeet(id: 'a', startAt: _at(3, 10), side: 'owner', proposedBy: 'provider'))!;
      final PreMeet667 next = PreMeet667.tryParse(bMeet(id: 'b', startAt: _at(1, 10), status: 'ACCEPTED'))!;
      final PreMeet667 done = PreMeet667.tryParse(bMeet(id: 'c', startAt: _at(-1, 10), status: 'ACCEPTED', after: true))!;
      expect(pickHomeMeet667(<PreMeet667>[next, done, wait])!.id, 'a');
      expect(pickHomeMeet667(<PreMeet667>[next, done])!.id, 'c');
      expect(pickHomeMeet667(<PreMeet667>[next])!.id, 'b');
      expect(pickHomeMeet667(const <PreMeet667>[]), isNull);
    });
    test('invitation : seulement avant paiement et sans rencontre en cours', () {
      MeetConv667 c(String st, {bool can = true, Map<String, dynamic>? meet}) => MeetConv667.tryParse(<String, dynamic>{
            'enabled': true, 'side': 'owner', 'canPropose': can, 'tz': 'Europe/Paris', 'meet': meet, 'context': bContext(state: st, startDay: _day(5)),
          })!;
      expect(showMeetInvite667(c('application_waiting_owner')), isTrue);
      expect(showMeetInvite667(c('booking_waiting_payment')), isFalse); // 671 — « Payer » est déjà là deux fois
      expect(showMeetInvite667(c('booking_paid', can: false)), isFalse);
      expect(showMeetInvite667(c('application_not_chosen')), isFalse);
      expect(showMeetInvite667(c('application_waiting_owner', meet: bMeet(startAt: _at(1, 18)))), isFalse);
      expect(showMeetInvite667(null), isFalse);
    });
    test('refus du serveur : phrase claire, jamais l\'anglais brut', () {
      Get.addTranslations(<String, Map<String, String>>{'fr_FR': meet667I18n['fr']!});
      Get.locale = const Locale('fr', 'FR');
      String f(String code) => meetErrorText667(ApiException('Choose a later time.', statusCode: 400, details: <String, dynamic>{'code': code}));
      for (final String c in <String>['MEET_DATE_INVALID', 'MEET_DATE_PAST', 'MEET_DATE_FAR', 'MEET_PLACE_REQUIRED', 'MEET_BLOCKED', 'MEET_ALREADY_BOOKED', 'MEET_ALREADY_ACTIVE', 'MEET_EXPIRED', 'MEET_NOT_ALLOWED', 'MEET_CHANGED', 'MEET_NOT_AVAILABLE', 'PRE_MEET_OFF']) {
        expect(f(c), isNot(contains('Choose')), reason: c);
        expect(f(c), isNot(startsWith('meet667_')), reason: c);
      }
    });
    test('notifications : conversation, ou « Alors, cette rencontre ? » pour le propriétaire', () {
      const Map<String, dynamic> d = <String, dynamic>{'conversationId': kConvId, 'route': '/chat/$kConvId'};
      expect(DeepLinkService.resolvePushRoute('pre_meet_proposed', d, role: 'sitter'), '/chat/$kConvId');
      expect(DeepLinkService.resolvePushRoute('pre_meet_h1', d, role: 'owner'), '/chat/$kConvId');
      expect(DeepLinkService.resolvePushRoute('pre_meet_after_owner', d, role: 'owner'), '/meet-after/$kConvId');
      expect(DeepLinkService.resolvePushRoute('pre_meet_after_owner_pet', d, role: 'owner'), '/meet-after/$kConvId');
      expect(DeepLinkService.resolvePushRoute('pre_meet_after_sitter_pet', d, role: 'sitter'), '/chat/$kConvId');
    });
    test('rue sans numéro : jamais une adresse privée', () {
      expect(streetNoNumber667('12 rue de Lévis'), 'rue de Lévis');
      expect(streetNoNumber667('12 bis rue de Lévis'), 'rue de Lévis');
      expect(streetNoNumber667('Carrer de Sant Josep, 12'), 'Carrer de Sant Josep');
      expect(streetNoNumber667('123 Main St'), 'Main St');
      expect(streetNoNumber667('Place de Clichy'), 'Place de Clichy');
    });
  });

  group('état partagé', () {
    test('éteint : rien n\'est lu ni affiché ; 404 d\'un ancien serveur = éteint', () async {
      final List<String> calls = <String>[];
      PreMeetStore667.getOverride = (String p) async {
        calls.add(p);
        return <String, dynamic>{'enabled': false};
      };
      await PreMeetStore667.loadMine();
      expect(await PreMeetStore667.loadConversation('c1'), isNull);
      expect(PreMeetStore667.enabled.value, isFalse);
      expect(calls, <String>['/status']);
      PreMeetStore667.resetForTest();
      PreMeetStore667.getOverride = (String p) async => throw ApiException('Not found', statusCode: 404);
      expect(await PreMeetStore667.ensureEnabled(), isFalse);
    });
    test('double appui : un seul envoi, la même rencontre rendue', () async {
      int posts = 0;
      final Completer<dynamic> gate = Completer<dynamic>();
      PreMeetStore667.getOverride = (String p) async => p == '/status' ? <String, dynamic>{'enabled': true} : <String, dynamic>{'enabled': true, 'items': <dynamic>[]};
      PreMeetStore667.postOverride = (String p, Map<String, dynamic> b) {
        posts++;
        return gate.future;
      };
      Future<PreMeet667> go() => PreMeetStore667.propose('c1', day: '2026-12-20', time: '18:00', durationMin: 30, placeLabel: 'Parc');
      final Future<PreMeet667> a = go();
      final Future<PreMeet667> b = go();
      gate.complete(<String, dynamic>{'meet': bMeet(startAt: _at(1, 18))});
      expect((await a).id, (await b).id);
      expect(posts, 1);
    });
    test('réseau coupé : la dernière lecture reste affichée', () async {
      bool down = false;
      PreMeetStore667.getOverride = (String p) async {
        if (down) throw NetworkUnreachableException('hors ligne');
        if (p == '/status') return <String, dynamic>{'enabled': true};
        return <String, dynamic>{'enabled': true, 'side': 'owner', 'canPropose': true, 'tz': 'Europe/Paris', 'meet': null, 'context': null};
      };
      expect(await PreMeetStore667.loadConversation('c1'), isNotNull);
      down = true;
      expect(await PreMeetStore667.loadConversation('c1'), isNotNull);
      expect(PreMeetStore667.convs['c1'], isNotNull);
      expect(PreMeetStore667.enabled.value, isTrue);
    });
    test('temps réel : la carte du message change sur place', () async {
      PreMeetStore667.getOverride = (String p) async => <String, dynamic>{'enabled': true, 'items': <dynamic>[]};
      PreMeetStore667.onSocketUpdate(<String, dynamic>{
        'conversationId': 'c1', 'messageId': 'm2', 'metadata': <String, dynamic>{'kind': kMeetKind667, 'status': 'ACCEPTED'},
      });
      expect(PreMeetStore667.cards['m2']!['status'], 'ACCEPTED');
      PreMeetStore667.onSocketUpdate('illisible');
    });
  });

  group('conversation', () {
    testWidgets('propriétaire : invitation, « Réserver directement » avec le total du serveur', (t) async {
      await t.runAsync(() => bSetUp('owner'));
      sServe(owner: true);
      await bPump(t, sChat(true), kClair, frames: 14);
      expect(k('meet667_invite'), findsOneWidget);
      expect(find.text('Prêt à réserver ?'), findsOneWidget); // 670 — réserver d'abord
      // Des messages : carte réduite, mais réserver reste à un appui ; la toucher ouvre le reste.
      expect(find.textContaining('Réserver directement · 134,40'), findsOneWidget);
      expect(find.text('Organiser une rencontre gratuite'), findsNothing);
      await tapAt(t, find.text('Prêt à réserver ?'));
      expect(find.text('Organiser une rencontre gratuite'), findsOneWidget);
      expect(find.textContaining('Réserver directement · 134,40'), findsOneWidget);
      expect(t.getTopLeft(k('meet667_invite_book')).dy, lessThan(t.getTopLeft(k('meet667_invite_cta')).dy));
      // Une seule carte d'action : le bandeau « Choisir … » s'efface.
      expect(find.byKey(const Key('chat628_choose')), findsNothing);
    });
    testWidgets('gardien : invitation sans bouton de réservation', (t) async {
      await t.runAsync(() => bSetUp('sitter'));
      sServe(owner: false);
      await bPump(t, sChat(false), kClair, frames: 14);
      expect(k('meet667_invite'), findsOneWidget);
      expect(k('meet667_invite_book'), findsNothing);
      expect(find.descendant(of: k('meet667_invite'), matching: find.textContaining('encontre')), findsWidgets); // 670 — carte réduite, les messages d'abord
    });
    testWidgets('interrupteur éteint : aucune trace de la rencontre, le reste marche', (t) async {
      await t.runAsync(() => bSetUp('owner'));
      sServe(owner: true, on: false);
      await bPump(t, sChat(true), kClair, frames: 14);
      expect(k('meet667_invite'), findsNothing);
      expect(k('act667_meet'), findsNothing);
      expect(find.byKey(const Key('chat628_choose')), findsOneWidget);
      await tapAt(t, k('act667_more'));
      expect(k('act667_row_meet'), findsNothing);
      expect(find.textContaining('encontre'), findsNothing);
      expect(lotdRequests.where((r) => r.path.contains('/pre-meet667/') && !r.path.endsWith('/status')), isEmpty);
    });
    testWidgets('« Plus tard » range la carte ; la rencontre reste dans la barre', (t) async {
      await t.runAsync(() => bSetUp('owner'));
      sServe(owner: true);
      await bPump(t, sChat(true), kClair, frames: 14);
      await sOpenInvite(t);
      await tapAt(t, k('meet667_invite_hide'));
      expect(k('meet667_invite'), findsNothing);
      await tapAt(t, k('act667_more'));
      expect(k('act667_row_meet'), findsOneWidget);
    });
    testWidgets('organiser : lieu public proposé, double appui = un envoi, heure du lieu', (t) async {
      await t.runAsync(() => bSetUp('owner'));
      int posts = 0;
      sServe(owner: true, more: (String p, String m) {
        if (m == 'POST' && p.endsWith('/pre-meet667/conversation/$kConvId')) {
          posts++;
          return <String, dynamic>{'meet': bMeet(startAt: _at(1, 18))};
        }
        return <String, dynamic>{};
      });
      await bPump(t, sChat(true), kClair, frames: 14);
      await sOrganize(t);
      expect(k('meet667_sheet'), findsOneWidget);
      expect(find.text('Rex rencontre Léa'), findsOneWidget);
      expect(find.text('Parc Monceau'), findsWidgets); // proposé par défaut
      await t.tap(k('meet667_send'));
      await t.tap(k('meet667_send'), warnIfMissed: false);
      await bSettle(t, frames: 6);
      expect(posts, 1);
      expect(k('meet667_sheet'), findsNothing);
      final Map<String, dynamic> b = lotdRequests.lastWhere((r) => r.method == 'POST' && r.path.contains('/pre-meet667/conversation/')).body!;
      expect(b['day'], _day(1));
      expect(b['time'], '18:00');
      expect(b['durationMin'], 30);
      expect(b['placeLabel'], 'Parc Monceau');
      expect(b['lat'], 48.8797);
    });
    testWidgets('organiser : réseau coupé → message clair, saisie gardée', (t) async {
      await t.runAsync(() => bSetUp('owner'));
      sServe(owner: true);
      await bPump(t, sChat(true), kClair, frames: 14);
      PreMeetStore667.postOverride = (_, __) async => throw NetworkUnreachableException('hors ligne');
      await sOrganize(t);
      await t.enterText(k('meet667_place_field'), 'Café des Arts');
      await t.pump();
      await t.tap(k('meet667_send'));
      await bSettle(t, frames: 4);
      expect(k('meet667_sheet_err'), findsOneWidget);
      expect(k('meet667_sheet'), findsOneWidget);
      await t.tap(k('rex667_close'));
      await bSettle(t, frames: 4);
      await sOrganize(t);
      expect(find.text('Café des Arts'), findsOneWidget);
    });
    testWidgets('gardien invité : Accepter, Autre horaire, Refuser ; accepté sur place', (t) async {
      await t.runAsync(() => bSetUp('sitter'));
      Map<String, dynamic> m = bMeet(startAt: _at(1, 18), side: 'provider');
      void on() => sServe(owner: false, meet: m, more: (String p, String method) {
            if (method == 'POST' && p.endsWith('/accept')) {
              m = bMeet(startAt: _at(1, 18), side: 'provider', status: 'ACCEPTED');
              scheduleMicrotask(on2);
              return <String, dynamic>{'meet': m};
            }
            return <String, dynamic>{};
          });
      on2 = on;
      on();
      await bPump(t, sChat(false), kClair, frames: 14);
      expect(find.text('Camille te propose cette rencontre. À toi de répondre.'), findsOneWidget);
      final String title = slotPlain663(t.widget<Text>(k('meet667_title')).data!);
      expect(title, slotPlain663(meetWhenFull667(_at(1, 18), 'Europe/Paris', lang: 'fr')));
      if (!otherZone667(_at(1, 18), 'Europe/Paris')) expect(title, 'Demain à 18 h');
      expect(k('meet667_other_time'), findsOneWidget);
      expect(k('meet667_decline'), findsOneWidget);
      expect(k('meet667_cancel'), findsNothing);
      await tapAt(t, k('meet667_accept'));
      await bSettle(t, frames: 8);
      expect(k('meet667_accept'), findsNothing);
      expect(k('meet667_route'), findsOneWidget);
      expect(k('meet667_edit'), findsOneWidget);
      expect(k('meet667_cancel'), findsOneWidget);
    });
    testWidgets('celui qui a proposé attend ; il peut annuler (avec confirmation) et réserver', (t) async {
      await t.runAsync(() => bSetUp('owner'));
      sServe(owner: true, meet: bMeet(startAt: _at(1, 18)));
      await bPump(t, sChat(true), kClair, frames: 14);
      expect(find.text('En attente de la réponse de Léa'), findsOneWidget);
      expect(k('meet667_accept'), findsNothing);
      expect(k('meet667_book'), findsOneWidget);
      await tapAt(t, k('meet667_cancel'));
      expect(find.text('Annuler la rencontre ?'), findsOneWidget);
      await t.tap(find.text('Garder la rencontre'));
      await bSettle(t, frames: 3);
      expect(lotdRequests.where((r) => r.path.endsWith('/cancel')), isEmpty);
    });
    testWidgets('bandeau : « Rencontre · demain à 18 h »', (t) async {
      await t.runAsync(() => bSetUp('owner'));
      sServe(owner: true, meet: bMeet(startAt: _at(1, 18), status: 'ACCEPTED'));
      await bPump(t, sChat(true), kClair, frames: 14);
      expect(find.byKey(const Key('chat667_extra')), findsOneWidget);
    });
    testWidgets('aucun geste sans `can` : refus, annulation, rencontre finie', (t) async {
      await t.runAsync(() => bSetUp('owner'));
      sServe(owner: true, meet: bMeet(startAt: _at(1, 18), status: 'CANCELLED'));
      await bPump(t, sChat(true), kClair, frames: 14);
      expect(find.text('Rencontre annulée'), findsOneWidget);
      for (final String x in <String>['accept', 'decline', 'cancel', 'edit', 'route', 'other_time']) {
        expect(k('meet667_$x'), findsNothing, reason: x);
      }
    });
  });

  test('bandeau du contexte : toujours lisible sans rencontre', () {
    expect(ChatContext0812.tryParse(<String, dynamic>{'context': bContext(startDay: _day(2))})!.isOwner, isTrue);
  });
}

late void Function() on2;
