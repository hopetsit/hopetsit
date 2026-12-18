// 667 (suite du 17/12) — remise, retour, versement, « Gérer la balade »,
// « Retirer ma proposition », emojis, Demandes, jours du serveur, voiles.
// Chaque point : un seul envoi en double appui, réseau coupé dit clairement,
// rien d'envoyé sans appui explicite.
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/services/live_map_service.dart';
import 'package:hopetsit/services/pre_meet667.dart';
import 'package:hopetsit/utils/dates620.dart';
import 'package:hopetsit/utils/dates_notice667.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/kyc_price667.dart';
import 'package:hopetsit/utils/nbsp655.dart' show quote667;
import 'package:hopetsit/utils/post_price_estimator.dart';
import 'package:hopetsit/views/booking/handover/handover_windows667.dart';
import 'package:hopetsit/views/booking/handover/return_status667.dart';
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart';
import 'package:hopetsit/views/booking/widgets/hub_change667.dart';
import 'package:hopetsit/views/chat_shared/chat_context0812.dart';
import 'package:hopetsit/views/chat_shared/chat_emoji667.dart';
import 'package:hopetsit/views/chat_shared/chat_thread667.dart';
import 'package:hopetsit/views/meet667/meet_card667.dart';
import 'package:hopetsit/views/meet667/meet_home667.dart';
import 'package:hopetsit/views/pet_owner/booking/owner_bookings_screen.dart';
import 'package:hopetsit/views/pet_sitter/widgets/short_post_card655.dart' show applyDuration661;
import 'package:hopetsit/views/pet_walker/booking/walker_bookings_screen.dart';

import 'lotd_harness.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';

Finder k(String s) => find.byKey(ValueKey<String>(s));
Iterable<dynamic> sent(String end, {String method = 'POST'}) => lotdRequests.where((r) => r.method == method && r.path.endsWith(end));

/// Le vrai service, sans ses minuteries de fond (prise, horloge).
class _Live667 extends LiveMapService {
  @override
  // ignore: must_call_super
  void onInit() {}
}

Future<void> tapAt(WidgetTester t, Finder f) async {
  await t.ensureVisible(f);
  await t.pump(const Duration(milliseconds: 200));
  await t.tap(f);
  await bSettle(t, frames: 6);
}

void main() {
  setUpAll(bSetUpAll);
  setUp(() => funnelSink654 = (_, __) {});
  tearDown(() async {
    funnelSink654 = null;
    ServerBilling667.reset();
    await bTearDown();
  });

  // Réservations d'un rôle ; [answer] répond aux envois.
  void serve(List<Map<String, dynamic>> Function() bookings, {Map<String, dynamic>? Function(String path)? answer, List<Map<String, dynamic>> apps = const <Map<String, dynamic>>[]}) {
    lotdResponder = (req) {
      final String p = req.url.path;
      if (req.method != 'GET') {
        final Map<String, dynamic>? a = answer?.call(p);
        if (a != null) return a;
      }
      if (p.endsWith('/bookings/my')) return <String, dynamic>{'bookings': bookings()};
      if (p.endsWith('/applications/my')) return <String, dynamic>{'applications': apps};
      return bEmpty;
    };
  }

  group('retour, côté promeneur', () {
    testWidgets('double appui : un seul envoi ; puis l\'écran « Attente » avec la date du serveur', (t) async {
      await t.runAsync(() => bSetUp('walker'));
      bool done = false;
      serve(
        () => <Map<String, dynamic>>[
          done
              ? sBooking('b1', role: 'walker', conf: 'awaiting_confirmation', returned: sNow, releaseAt: DateTime(2026, 12, 26, 11, 5))
              : sBooking('b1', role: 'walker', conf: 'in_progress', started: sNow.subtract(const Duration(hours: 1))),
        ],
        answer: (String p) {
          if (!p.endsWith('/service/complete')) return null;
          done = true;
          return <String, dynamic>{'success': true, 'confirmationStatus': 'awaiting_confirmation'};
        },
      );
      await bPump(t, const WalkerBookingsScreen(), kClair, frames: 14);
      await tapAt(t, k('bh0812_action_b1'));
      // La carte, le panneau, la question, la vraie règle.
      expect(find.text('Rex avec Camille'), findsWidgets);
      expect(find.text('As-tu rendu Rex à Camille ?'), findsOneWidget);
      expect(find.textContaining('sinon 48 h après'), findsOneWidget);
      expect(find.textContaining('requises'), findsNothing);
      expect(sent('/service/complete'), isEmpty);
      await t.ensureVisible(k('st0912_handover_submit'));
      await t.tap(k('st0912_handover_submit'));
      await t.tap(k('st0912_handover_submit'), warnIfMissed: false);
      await bSettle(t, frames: 12);
      expect(sent('/service/complete'), hasLength(1));
      expect(k('ho667_wait'), findsOneWidget);
      expect(find.text('Camille doit encore confirmer.'), findsOneWidget);
      expect(find.textContaining('26 déc.'), findsOneWidget);
    });

    testWidgets('réseau coupé : la fenêtre reste, l\'erreur est dite', (t) async {
      await t.runAsync(() => bSetUp('walker'));
      serve(
        () => <Map<String, dynamic>>[sBooking('b1', role: 'walker', conf: 'in_progress', started: sNow)],
        answer: (String p) => p.endsWith('/service/complete') ? <String, dynamic>{'__status': 503} : null,
      );
      await bPump(t, const WalkerBookingsScreen(), kClair, frames: 14);
      await tapAt(t, k('bh0812_action_b1'));
      await t.tap(k('st0912_handover_submit'));
      await bSettle(t, frames: 12);
      expect(k('handover667_code'), findsOneWidget);
      expect(k('ho667_wait'), findsNothing);
    });
  });

  group('retour, côté propriétaire', () {
    Future<void> open(WidgetTester t, {Map<String, dynamic>? Function(String path)? answer}) async {
      await t.runAsync(() => bSetUp('owner'));
      bool done = false;
      serve(
        () => <Map<String, dynamic>>[sBooking('b1', day: -2, end: 0, conf: done ? 'confirmed' : 'awaiting_confirmation', returned: sNow)],
        answer: (String p) {
          final Map<String, dynamic>? a = answer?.call(p);
          if (a != null) return a;
          if (p.endsWith('/handover/confirm-return')) {
            done = true;
            return <String, dynamic>{'success': true, 'confirmationStatus': 'confirmed'};
          }
          return null;
        },
      );
      await bPump(t, const OwnerBookingsScreen(), kClair, frames: 14);
      await tapAt(t, k('bh0812_action_b1'));
    }

    testWidgets('la règle d\'abord, rien n\'est envoyé ; puis un seul envoi et « Rex est de retour ! »', (t) async {
      await open(t);
      expect(k('ho667_owner_return'), findsOneWidget);
      expect(find.textContaining('Il part tout de suite vers Léa si tu confirmes, sinon 48 h après.'), findsOneWidget);
      expect(sent('/handover/confirm-return'), isEmpty, reason: 'ouvrir n\'envoie rien');
      await t.tap(k('ho667_owner_ok'));
      await t.tap(k('ho667_owner_ok'), warnIfMissed: false);
      await bSettle(t, frames: 14);
      expect(sent('/handover/confirm-return'), hasLength(1));
      expect(k('ho667_done'), findsOneWidget);
      expect(find.text('Rex est de retour !'), findsOneWidget);
      expect(k('ho667_review'), findsOneWidget);
    });

    testWidgets('échec : la fenêtre reste ouverte, aucun « confirmé »', (t) async {
      await open(t, answer: (String p) => p.endsWith('confirm-return') || p.endsWith('service/confirm') ? <String, dynamic>{'__status': 500} : null);
      await t.tap(k('ho667_owner_ok'));
      await bSettle(t, frames: 14);
      expect(k('ho667_owner_return'), findsOneWidget);
      expect(k('ho667_error'), findsOneWidget);
      expect(k('ho667_done'), findsNothing);
    });

    testWidgets('« Signaler un problème » demande une confirmation', (t) async {
      await open(t);
      await t.tap(k('ho667_owner_problem'));
      await bSettle(t, frames: 6);
      expect(find.text('Signaler un problème ?'), findsOneWidget);
      expect(sent('/service/dispute'), isEmpty);
      await t.tap(find.text('Signaler'));
      await bSettle(t, frames: 10);
      expect(sent('/service/dispute'), hasLength(1));
      expect(sent('/handover/confirm-return'), isEmpty);
    });
  });

  testWidgets('« Mon code » : 4 cases, jamais copié, pas de confirmation possible pendant la garde', (t) async {
    await t.runAsync(() => bSetUp('owner'));
    final List<MethodCall> clip = <MethodCall>[];
    t.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (MethodCall c) async {
      if (c.method == 'Clipboard.setData') clip.add(c);
      return null;
    });
    await bPump(t, const Scaffold(body: SizedBox.shrink()), kClair, frames: 1);
    showHandoverCode667(t.element(find.byType(Scaffold).first), BookingModel.fromJson(sBooking('b1', day: -1, end: 2, conf: 'in_progress')), isReturn: true);
    await bSettle(t, frames: 6);
    expect(find.descendant(of: k('ho667_box_0'), matching: find.text('5')), findsOneWidget);
    expect(find.descendant(of: k('ho667_box_3'), matching: find.text('8')), findsOneWidget);
    await t.longPress(k('bh0812_code_value'), warnIfMissed: false);
    await t.pump();
    expect(clip, isEmpty);
    expect(k('ho667_owner_ok'), findsNothing);
    t.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, null);
  });

  testWidgets('versement : confirmé seul après 48 h → dit, pas « des deux côtés »', (t) async {
    await t.runAsync(() => bSetUp('sitter'));
    final BookingModel b = BookingModel.fromJson(sBooking('b1', role: 'sitter', day: -5, end: -3, conf: 'confirmed', status: 'completed', returned: sNow, handover: <String, dynamic>{'returnProviderAt': bIso(sNow), 'returnAutoConfirmedAt': bIso(sNow)}));
    await bPumpPushed(t, ReturnStatus667Screen(booking: b, role: 'sitter'), kClair);
    expect(find.text('Confirmé automatiquement après 48 h.'), findsOneWidget);
    expect(find.text('Automatique'), findsOneWidget);
    expect(find.text('Le retour est confirmé des deux côtés.'), findsNothing);
  });

  group('« Gérer la balade »', () {
    Future<void> chat(WidgetTester t, {String conf = 'in_progress'}) async {
      await t.runAsync(() => bSetUp('walker'));
      sServe(
        owner: false, state: 'booking_paid', service: 'dog_walking',
        more: (String p, String m) => p.endsWith('/bookings/my')
            ? <String, dynamic>{'bookings': <dynamic>[sBooking(kBookId, role: 'walker', conf: conf, started: sNow.subtract(const Duration(minutes: 15)))]}
            : <String, dynamic>{},
      );
      await t.runAsync(() => bBookings('walker'));
      await bPump(t, sChat(false), kClair, frames: 18);
    }

    test('seulement quand l\'animal est avec le prestataire', () {
      const ChatContext0812 c = ChatContext0812(state: 'booking_paid', viewerSide: 'provider', bookingId: 'b');
      expect(chatActs667(isOwner: false, ctx: c, inCare: true).main.first, ChatAct667.manage);
      expect(chatActs667(isOwner: false, ctx: c).main, isNot(contains(ChatAct667.manage)));
      const ChatContext0812 o = ChatContext0812(state: 'booking_paid', viewerSide: 'owner', bookingId: 'b');
      expect(chatActs667(isOwner: true, ctx: o, inCare: true).main, isNot(contains(ChatAct667.manage)));
    });

    testWidgets('pas commencée : pas de « Gérer »', (t) async {
      await chat(t, conf: 'awaiting_start');
      expect(k('act667_manage'), findsNothing);
    });

    testWidgets('arrêter le GPS : confirmé, séparé de la fin ; terminer ouvre le retour sans rien envoyer', (t) async {
      await chat(t);
      await Get.delete<LiveMapService>(force: true);
      final LiveMapService live = Get.put<LiveMapService>(_Live667());
      live.broadcasting.value = true;
      await tapAt(t, k('act667_manage'));
      expect(k('act667_row_gpsStop'), findsOneWidget);
      await tapAt(t, k('act667_row_gpsStop'));
      expect(find.text('Arrêter le partage GPS ?'), findsOneWidget);
      expect(find.textContaining('La balade continue.'), findsOneWidget);
      await t.tap(find.text('Continuer le partage'));
      await bSettle(t, frames: 6);
      expect(live.broadcasting.value, isTrue);
      await tapAt(t, k('act667_manage'));
      await tapAt(t, k('act667_row_gpsStop'));
      await t.tap(find.text('Arrêter le partage'));
      await bSettle(t, frames: 8);
      expect(live.broadcasting.value, isFalse);
      expect(sent('/service/complete'), isEmpty, reason: 'la balade continue');
      await tapAt(t, k('act667_manage'));
      expect(k('act667_row_gpsStart'), findsOneWidget);
      await tapAt(t, k('act667_end'));
      expect(find.text('As-tu rendu Rex à Camille ?'), findsOneWidget);
      expect(sent('/service/complete'), isEmpty, reason: 'la fenêtre confirme d\'abord');
      // Bandeau « partage arrêté » et recherche GPS (8 s) : laissés finir.
      await t.pumpWidget(const SizedBox.shrink());
      await t.pump(const Duration(seconds: 15));
    });
  });

  group('« Retirer ma proposition »', () {
    Future<void> open(WidgetTester t, {int status = 200}) async {
      await t.runAsync(() => bSetUp('sitter'));
      sServe(
        owner: false,
        more: (String p, String m) => p.endsWith('/cancel-request') ? <String, dynamic>{if (status != 200) '__status': status, 'message': 'ok'} : <String, dynamic>{},
      );
      await bPump(t, sChat(false), kClair, frames: 16);
      await tapAt(t, k('act667_myOffer'));
      await tapAt(t, k('act667_row_withdraw'));
    }

    testWidgets('garder : rien d\'envoyé', (t) async {
      await open(t);
      expect(sent('/cancel-request'), isEmpty);
      await t.tap(find.text('Garder ma proposition'));
      await bSettle(t, frames: 6);
      expect(sent('/cancel-request'), isEmpty);
    });
    testWidgets('retirer : un seul envoi', (t) async {
      await open(t);
      await t.tap(find.text('Retirer'));
      await t.tap(find.text('Retirer'), warnIfMissed: false);
      await bSettle(t, frames: 12);
      expect(sent('/cancel-request'), hasLength(1));
      expect(find.text('Ta proposition est retirée.'), findsOneWidget);
      await t.pump(const Duration(seconds: 6));
    });
    testWidgets('409 : le propriétaire a déjà répondu, phrase simple', (t) async {
      await open(t, status: 409);
      await t.tap(find.text('Retirer'));
      await bSettle(t, frames: 12);
      expect(find.textContaining('Camille a déjà répondu'), findsOneWidget);
      await t.pump(const Duration(seconds: 6));
    });
  });

  group('emojis', () {
    test('posé au curseur, effacé en entier', () {
      TextEditingValue v = const TextEditingValue(text: 'Bonjour !', selection: TextSelection.collapsed(offset: 7));
      v = insertEmoji667(v, '🐶');
      expect(v.text, 'Bonjour🐶 !');
      expect(backspace667(v).text, 'Bonjour !');
      expect(insertEmoji667(const TextEditingValue(text: 'a'), '❤️').text, 'a❤️');
      expect(backspace667(insertEmoji667(const TextEditingValue(text: 'a'), '❤️')).text, 'a', reason: 'cœur = deux codes, un seul caractère');
      expect(backspace667(TextEditingValue.empty).text, '');
      expect(kChatEmojis667.toSet().length, kChatEmojis667.length);
    });
    testWidgets('le panneau remplace le clavier ; rien n\'est envoyé', (t) async {
      await t.runAsync(() => bSetUp('owner'));
      sServe(owner: true);
      await bPump(t, sChat(true), kClair, frames: 16);
      await tapAt(t, k('chat_composer_emoji'));
      expect(k('emoji667_panel'), findsOneWidget);
      await t.tap(k('emoji667_🐶'));
      await t.pump();
      expect(find.text('🐶'), findsWidgets);
      expect(lotdRequests.where((r) => r.method == 'POST' && r.path.contains('/messages')), isEmpty);
      await t.tap(k('emoji667_keyboard'));
      await bSettle(t, frames: 4);
      expect(k('emoji667_panel'), findsNothing);
    });
  });

  group('Demandes', () {
    Future<void> open(WidgetTester t, {required bool fromPost}) async {
      await t.runAsync(() => bSetUp('owner'));
      serve(
        () => <Map<String, dynamic>>[sBooking('b-ask', status: 'agreed', pay: 'pending', conf: 'none', day: 7, end: 10)],
        apps: fromPost ? <Map<String, dynamic>>[<String, dynamic>{...bApplication(startDay: sDay(7), endDay: sDay(10), status: 'accepted'), 'bookingId': 'b-ask'}] : const <Map<String, dynamic>>[],
      );
      await bPump(t, const OwnerBookingsScreen(), kClair, frames: 14);
      await tapAt(t, k('booking_tab_requests'));
    }

    testWidgets('le montant à régler, la personne, dates ou prix', (t) async {
      await open(t, fromPost: true);
      expect(find.text('OFFRE ACCEPTÉE'), findsOneWidget);
      expect(find.textContaining('à régler'), findsOneWidget);
      expect(k('dem667_write_b-ask'), findsOneWidget);
      await tapAt(t, k('dem667_change_b-ask'));
      expect(k('dem667_sheet'), findsOneWidget);
      expect(k('dem667_dates'), findsOneWidget);
    });
    testWidgets('réservation directe : pas de « Modifier » sans demande', (t) async {
      await open(t, fromPost: false);
      expect(k('dem667_title_b-ask'), findsOneWidget);
      expect(k('dem667_change_b-ask'), findsNothing);
    });
    test('le lieu n\'est jamais supposé', () {
      Get.addTranslations(<String, Map<String, String>>{});
      expect(rdvPlaceOf667(BookingModel.fromJson(<String, dynamic>{...sBooking('x', role: 'walker')})), '');
    });
  });

  group('jours et prix du serveur', () {
    PostModel post(Map<String, dynamic> more) => PostModel.fromJson(<String, dynamic>{
          '_id': 'p-9', 'id': 'p-9', 'serviceTypes': <String>['pet_sitting'], 'dateMode': 'exact', 'dayOnly': true,
          'startDay': '2026-12-18', 'endDay': '2026-12-20', 'startDate': '2026-12-18T00:00:00.000Z', 'endDate': '2026-12-20T00:00:00.000Z', ...more,
        });
    testWidgets('billing667 affiché tel quel ; ancienne demande : l\'ancien compte', (t) async {
      await t.runAsync(() => bSetUp('sitter'));
      await bPump(t, const SizedBox.shrink(), kClair, frames: 1);
      final PostModel now = post(<String, dynamic>{'billing667': <String, dynamic>{'quantity': 2, 'unit': 'day', 'rule': 'slices24'}});
      String days(PostModel p) => applyDuration661(serviceType: 'pet_sitting', start: p.startDate, end: p.endDate, post: p);
      expect(days(now), '2 jours');
      final PostModel old = post(<String, dynamic>{'billing667': <String, dynamic>{'quantity': 3, 'unit': 'day', 'rule': 'calendar'}});
      expect(days(old), '3 jours');
      expect(days(post(const <String, dynamic>{})), '3 jours', reason: 'lecture partielle : on garde ce que le serveur avait dit');
      expect(ServerBilling667.daysOf('p-9'), 3);
      post(<String, dynamic>{'billing667': null});
      expect(ServerBilling667.daysOf('p-9'), isNull);
    });
    test('estimation : « jour seul » envoyé', () {
      Map<String, dynamic> b(bool? d) => estimateBody620(serviceType: 'pet_sitting', dateMode: DateMode620.exact, startDate: DateTime(2026, 12, 18), endDate: DateTime(2026, 12, 20), dayOnly: d);
      expect((b(true)['post'] as Map<String, dynamic>)['dayOnly'], true);
      expect((b(false)['post'] as Map<String, dynamic>)['dayOnly'], false);
      expect((b(null)['post'] as Map<String, dynamic>).containsKey('dayOnly'), isFalse);
    });
    testWidgets('nouveau compte et nouveau prix : lus avant de continuer', (t) async {
      await t.runAsync(() => bSetUp('owner'));
      await bPump(t, const Scaffold(body: SizedBox.shrink()), kClair, frames: 1);
      final Map<String, dynamic> res = <String, dynamic>{
        'dayRuleChanged667': <String, dynamic>{'days': 2, 'message': 'Ta garde compte maintenant 2 jours.'},
        'chosenRepriced667': <String, dynamic>{'applicationId': 'a', 'before': 84, 'after': 56, 'updated': true},
      };
      final a = datesAck667(res, currencyOf: (_) => 'EUR')!;
      expect(a.title, contains('56'));
      expect(a.was, contains('84'));
      expect(a.text, 'Ta garde compte maintenant 2 jours.');
      expect(datesAck667(const <String, dynamic>{'post': <String, dynamic>{}}), isNull);
      expect(datesAck667(<String, dynamic>{'chosenRepriced667': <String, dynamic>{'before': 84, 'after': 84}}, currencyOf: (_) => 'EUR'), isNull);
      bool next = false;
      acknowledgeDates667(res).then((_) => next = true);
      await bSettle(t, frames: 6);
      expect(k('chg667_ack'), findsOneWidget);
      expect(next, isFalse);
      await t.tap(k('chg667_ack_ok'));
      await bSettle(t, frames: 6);
      expect(next, isTrue);
    });
    test('demande payée : phrase simple', () {
      expect(postLockedText667(Exception('x')), '');
    });
    test('identité : montant du serveur, jamais 3 € en dur', () {
      expect(KycPrice667.of(<String, dynamic>{'price': 3.2, 'currency': 'USD', 'priceText': '3,20 \$US'})!.amount, 3.2);
      expect(KycPrice667.of(<String, dynamic>{'price': 3.2, 'currency': 'SEK', 'priceText': '3,20 kr'})!.label, '3,20 kr');
      expect(KycPrice667.of(<String, dynamic>{'price': 3.2, 'currency': 'SEK'}), isNull);
      expect(KycPrice667.of(<String, dynamic>{'price': 3, 'currency': 'EUR', 'free': true}), isNull);
    });
  });

  group('rencontre : serveur du 17/12', () {
    testWidgets('celui qui a proposé corrige son horaire sans annuler', (t) async {
      await t.runAsync(() => bSetUp('owner'));
      sServe(owner: true, meet: bMeet(startAt: sAt(1, 18), side: 'owner', proposedBy: 'owner'));
      await bPump(t, sChat(true), kClair, frames: 16);
      expect(k('meet667_edit'), findsOneWidget);
      expect(k('meet667_other_time'), findsNothing);
      expect(k('meet667_cancel'), findsOneWidget);
    });
    testWidgets('la réponse de l\'autre n\'est jamais annoncée ; la mienne ferme ma carte', (t) async {
      await t.runAsync(() => bSetUp('sitter'));
      await bPump(t, const SizedBox.shrink(), kClair, frames: 1);
      final PreMeet667 other = PreMeet667.tryParse(bMeet(startAt: sAt(-1, 18), side: 'provider', status: 'NO_SHOW'))!;
      expect(meetClosedText667(other), 'Rencontre terminée');
      final PreMeet667 mine = PreMeet667.tryParse(bMeet(startAt: sAt(-1, 18), side: 'provider', status: 'ACCEPTED', after: true, outcome: 'postponed'))!;
      expect(mine.saidNo, isTrue);
      expect(meetClosedText667(mine), 'Rencontre reportée');
    });
    test('photo, compte et rôle de l\'autre viennent de /mine', () {
      final PreMeet667 m = PreMeet667.tryParse(<String, dynamic>{...bMeet(startAt: sAt(1, 18), otherName: 'Léa', petName: 'Rex'), 'otherPhoto': 'https://x/y.jpg', 'otherId': 's-1', 'otherRole': 'walker'})!;
      final MeetPeer667 p = meetPeerOf667(m);
      expect(<String>[p.image, p.id, p.role], <String>['https://x/y.jpg', 's-1', 'walker']);
    });
  });

  test('guillemets de la langue : jamais « » en anglais', () {
    expect(quote667('Hi Emily', 'en'), '“Hi Emily”');
    expect(quote667('Hi Emily', 'en_US'), '“Hi Emily”');
    expect(quote667('Salut', 'fr'), startsWith('«'));
    AppTranslations().keys.forEach((String lang, Map<String, String> m) {
      if (RegExp('^(fr|es|it|pt)').hasMatch(lang)) return;
      m.forEach((String key, String v) => expect(v.contains('«') || v.contains('»'), isFalse, reason: '$lang $key'));
    });
  });

  group('voiles', () {
    test('brun sur la crème, le bleu et le vert pâles ; jamais gris', () {
      Color mix(Color v, Color b) => Color.alphaBlend(v, b);
      for (final Color b in <Color>[D667.cream, D667.cardLight, D667.sitter.tint, D667.walker.tint, const Color(0xFFFFFFFF)]) {
        final Color c = mix(D667.veil, b);
        final List<double> l = <double>[c.r * 255, c.g * 255, c.b * 255]..sort();
        expect(l.last - l.first, greaterThanOrEqualTo(30), reason: '$b → $c');
        expect(c.r, greaterThan(c.b), reason: 'chaud');
      }
    });
    test('chaque fenêtre du chat, de la rencontre, des réservations et du paiement a son voile', () {
      final RegExp call = RegExp(r'\b(showModalBottomSheet|showDialog|showDatePicker|showTimePicker|Get\.bottomSheet|Get\.dialog)(<[^(]*>)?\(');
      final List<String> bad = <String>[];
      for (final String d in <String>['lib/views/chat_shared', 'lib/views/meet667', 'lib/views/booking', 'lib/views/payment', 'lib/views/pet_owner/chat', 'lib/views/pet_sitter/chat']) {
        for (final FileSystemEntity e in Directory(d).listSync(recursive: true)) {
          if (e is! File || !e.path.endsWith('.dart')) continue;
          final List<String> lines = e.readAsLinesSync();
          for (int i = 0; i < lines.length; i++) {
            if (lines[i].trimLeft().startsWith('//') || !call.hasMatch(lines[i])) continue;
            final String body = lines.skip(i).take(40).join('\n');
            if (!body.contains('barrierColor:')) bad.add('${e.path}:${i + 1}');
          }
        }
      }
      expect(bad, isEmpty);
    });
  });

  test('les actions restent branchées', () => expect(BookingActions0812.ownerReturn667, isNotNull));
}
