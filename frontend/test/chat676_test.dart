// 676 (lot G) — conversation : « Suivre en direct » part avec la prestation (point 5), la bulle du haut ne se coupe plus
// net sous le bandeau d'aide (point 32), plus de « Réserver » sur une demande masquée (point 22). Vrais écrans.
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:hopetsit/controllers/sitter_chat_controller.dart';
import 'package:hopetsit/repositories/chat_repository.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/views/chat_shared/chat_context0812.dart';
import 'package:hopetsit/views/chat_shared/chat_conversation_body.dart';
import 'package:hopetsit/views/chat_shared/chat_follow655.dart';
import 'package:hopetsit/views/chat_shared/chat_thread667.dart';
import 'package:hopetsit/views/chat_shared/pawfollow_state604.dart';
import 'package:hopetsit/views/chat_shared/pawfollow_widgets.dart' show PawFollowPill;
import 'package:hopetsit/views/pet_owner/chat/individual_chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_individual_chat_screen.dart';

import 'lotd_harness.dart';

const String _cid = 'conv-676';
Map<String, dynamic> _booking({String status = 'paid', String pay = 'paid', String step = 'in_progress', Map<String, dynamic> more = const <String, dynamic>{}}) => <String, dynamic>{
      'id': 'b1', 'status': status, 'paymentStatus': pay, 'confirmationStatus': step, 'serviceType': 'dog_walking', 'petName': 'Rex', 'date': '2030-01-10', 'timeSlot': '',
      'owner': <String, dynamic>{'id': 'peer', 'name': 'Alex Martin'}, 'sitter': <String, dynamic>{'id': 'peer', 'name': 'Alex Martin'}, 'updatedAt': '2030-01-01T10:00:00Z', 'createdAt': '2030-01-01T10:00:00Z', ...more,
    };
const Map<String, dynamic> _ended = <String, dynamic>{'step': 'awaiting_confirmation'};

/// État du suivi écrit par le serveur : « l'autre partageait, son direct est arrêté ».
Map<String, dynamic> _stopped() => <String, dynamic>{
      'conversationId': _cid, 'outgoing': <String, dynamic>{},
      'incoming': <String, dynamic>{'status': 'ended', 'endReason': 'live_stopped', 'endedAt': DateTime.now().toUtc().subtract(const Duration(minutes: 5)).toIso8601String()},
    };

Map<String, dynamic> _ctx(String state, String side, {Object? next = 'choose', Map<String, dynamic> more = const <String, dynamic>{}}) => <String, dynamic>{
      'state': state, 'viewerSide': side, 'nextAction': next, 'applicationId': 'a1', 'postId': 'p1', 'petNames': <String>['Rex'], 'serviceType': 'pet_sitting',
      'slot': <String, dynamic>{'startDay': '2030-01-10', 'endDay': '2030-01-12'}, ...more,
    };

Future<void> _open(WidgetTester t, String role, {List<Map<String, dynamic>> bookings = const <Map<String, dynamic>>[], Map<String, dynamic>? ctx, Map<String, dynamic>? share, bool friend = false, bool candidates = false, int messages = 0, Size size = const Size(375, 812)}) async {
  t.view.physicalSize = size;
  t.view.devicePixelRatio = 1;
  addTearDown(t.view.reset);
  await t.runAsync(() => lotdSetUp(role: role));
  TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(const MethodChannel('com.llfbandit.record/messages'), (MethodCall c) async => null);
  PawFollowStateStore.states.clear();
  lotdResponder = (req) {
    final String p = req.url.path;
    if (p.endsWith('/context0812')) return <String, dynamic>{'context': ctx};
    if (p.endsWith('/pawfollow-state')) return share ?? <String, dynamic>{};
    if (p.contains('/messages')) {
      return <String, dynamic>{'messages': <dynamic>[
        for (int i = 0; i < messages; i++)
          <String, dynamic>{'id': 'm$i', 'senderId': i.isEven ? 'peer' : 'u-test', 'senderRole': 'owner', 'body': 'Message numéro $i, assez long pour tenir sur deux lignes dans sa bulle', 'createdAt': DateTime.now().toUtc().subtract(Duration(minutes: messages - i)).toIso8601String()},
      ]};
    }
    if (p.endsWith('/conversations/list')) {
      return <String, dynamic>{'conversations': <dynamic>[<String, dynamic>{'id': _cid, 'otherParty': <String, dynamic>{'id': 'peer', 'name': 'Alex Martin', 'role': role == 'owner' ? 'walker' : 'owner'}, 'lastMessageAt': '2026-12-31T10:00:00Z'}]};
    }
    if (p.endsWith('/friends')) {
      return <String, dynamic>{'friends': <dynamic>[if (friend) <String, dynamic>{'id': 'f1', 'status': 'accepted', 'other': <String, dynamic>{'id': 'peer', 'name': 'Alex Martin', 'role': 'walker'}}]};
    }
    if (p.contains('/applications')) {
      return <String, dynamic>{'applications': <dynamic>[
        if (candidates)
          <String, dynamic>{'id': 'a1', 'postId': 'p1', 'status': 'pending', 'serviceType': 'pet_sitting', 'petName': 'Rex', 'serviceDay': '2030-01-10', 'endDay': '2030-01-12', 'startDate': '2030-01-10T00:00:00.000Z', 'endDate': '2030-01-12T00:00:00.000Z', 'createdAt': '2030-01-01T00:00:00.000Z', 'sitter': <String, dynamic>{'id': 'peer', 'name': 'Alex Martin'}, 'pricing': <String, dynamic>{'totalPrice': 24, 'currency': 'EUR'}},
      ]};
    }
    if (p.contains('/bookings')) return <String, dynamic>{'bookings': bookings};
    return <String, dynamic>{};
  };
  if (role != 'owner') Get.put(SitterChatController(Get.find<ChatRepository>(), storage: Get.find<GetStorage>()));
  await t.pumpWidget(lotdApp(role == 'owner'
      ? const IndividualChatScreen(conversationId: _cid, contactName: 'Alex Martin', contactImage: '')
      : const SitterIndividualChatScreen(conversationId: _cid, contactName: 'Alex Martin', contactImage: '')));
  await _run(t);
}

Future<void> _run(WidgetTester t) async {
  for (int i = 0; i < 14; i++) {
    await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 25)));
    await t.pump(const Duration(milliseconds: 120));
  }
}

/// Un bouton de suivi, où qu'il soit : carte, en-tête, rond de la carte repliée.
bool _hasFollow() => find.byType(PawFollowPill).evaluate().isNotEmpty || find.byKey(const ValueKey<String>('chat671_pink_round')).evaluate().isNotEmpty;

void main() {
  setUpAll(() => initializeDateFormatting('fr'));
  tearDown(() async {
    PawFollowStateStore.states.clear();
    await Get.deleteAll(force: true);
    Get.reset();
  });

  group('point 5 — règle', () {
    BookingModel b(Map<String, dynamic> j) => BookingModel.fromJson(j);
    test('en cours = commencée, pas encore rendue', () {
      expect(serviceRunning676(b(_booking())), isTrue);
      for (final String s in <String>['awaiting_start', 'awaiting_confirmation', 'confirmed', 'disputed']) {
        expect(serviceRunning676(b(_booking(step: s))), isFalse, reason: s);
      }
      for (final String s in <String>['cancelled', 'refunded', 'completed']) {
        expect(serviceRunning676(b(_booking(status: s))), isFalse, reason: s);
      }
      expect(serviceRunning676(b(_booking(pay: 'pending'))), isFalse);
      expect(serviceRunning676(b(_booking(more: <String, dynamic>{'serviceEndedAt': '2030-01-10T12:00:00Z'}))), isFalse);
      // Ancienne réservation, sans étape écrite.
      expect(serviceRunning676(b(_booking(step: 'none'))), isFalse);
      expect(serviceRunning676(b(_booking(step: 'none', more: <String, dynamic>{'handover': <String, dynamic>{'pickupProviderAt': '2030-01-10T10:00:00Z'}}))), isTrue);
    });
    test('un partage passé ne garde plus son bouton pour toujours', () {
      bool stays(PawFollowHeaderKind k, {bool service = false, bool friend = false, bool linked = true}) => shareStays676(k, service: service, friend: friend, linked: linked);
      for (final PawFollowHeaderKind k in <PawFollowHeaderKind>[PawFollowHeaderKind.peerStopped, PawFollowHeaderKind.myStopped]) {
        expect(stays(k), isFalse);
        expect(stays(k, service: true), isTrue);
        expect(stays(k, friend: true), isFalse, reason: 'carte d\'une réservation finie');
        expect(stays(k, friend: true, linked: false), isTrue, reason: 'entre amis : inchangé');
      }
      expect(stays(PawFollowHeaderKind.peerLive), isFalse);
      expect(stays(PawFollowHeaderKind.peerLive, friend: true), isTrue);
      expect(stays(PawFollowHeaderKind.myLive), isTrue, reason: 'ma position part : je dois pouvoir l\'arrêter');
    });
  });

  group('point 5 — écrans', () {
    for (final String role in <String>['owner', 'sitter', 'walker']) {
      testWidgets('$role : rendu → plus de bouton, même si un partage a existé', (WidgetTester t) async {
        await _open(t, role, bookings: <Map<String, dynamic>>[_booking(step: _ended['step'] as String)], share: _stopped(), ctx: _ctx('booking_paid', role == 'owner' ? 'owner' : 'provider', more: <String, dynamic>{'bookingId': 'b1'}));
        expect(_hasFollow(), isFalse);
        expect(t.takeException(), isNull);
        await t.pumpWidget(const SizedBox.shrink());
      });
    }
    testWidgets('propriétaire : pendant la promenade, le bouton est là ; l\'arrêt reste relançable', (WidgetTester t) async {
      await _open(t, 'owner', bookings: <Map<String, dynamic>>[_booking()], share: _stopped(), ctx: _ctx('booking_paid', 'owner', more: <String, dynamic>{'bookingId': 'b1'}));
      expect(_hasFollow(), isTrue);
      await t.pumpWidget(const SizedBox.shrink());
    });
    testWidgets('fil ouvert : le serveur termine le suivi → les réservations se relisent, le bouton part', (WidgetTester t) async {
      final List<Map<String, dynamic>> list = <Map<String, dynamic>>[_booking()];
      final Map<String, dynamic> share = <String, dynamic>{'incoming': <String, dynamic>{'status': 'accepted', 'following': true, 'live': true}};
      await _open(t, 'owner', bookings: list, share: share, ctx: _ctx('booking_paid', 'owner', more: <String, dynamic>{'bookingId': 'b1'}));
      expect(_hasFollow(), isTrue);
      list[0] = _booking(step: 'awaiting_confirmation');
      share['incoming'] = <String, dynamic>{'status': 'ended', 'endReason': 'service_ended'};
      PawFollowStateStore.debugApplySocketEvent(<String, dynamic>{'conversationId': _cid, ...share});
      await _run(t);
      expect(_hasFollow(), isFalse);
      await t.pumpWidget(const SizedBox.shrink());
    });
  });

  group('point 22 — demande masquée', () {
    ChatContext0812 c(Map<String, dynamic> j) => ChatContext0812.tryParse(<String, dynamic>{'context': j})!;
    List<ChatAct667> all(ChatContext0812 x) {
      final acts = chatActs667(isOwner: true, ctx: x, canMeet: true, canOffer: true, peerIsProvider: true);
      return <ChatAct667>[...acts.main, ...acts.more];
    }

    test('le propriétaire ne peut plus réserver ; on lui dit pourquoi', () {
      final ChatContext0812 x = c(_ctx('application_waiting_owner', 'owner', next: null));
      expect(x.offline676, isTrue);
      expect(all(x).toSet().intersection(<ChatAct667>{ChatAct667.book, ChatAct667.datesPrice, ChatAct667.candidates}), isEmpty);
      expect(all(x), contains(ChatAct667.meet));
      expect(chatStatusLine0812(x, 'Léa'), 'hide676_offline'.tr);
    });
    test('demande en ligne, prix proposé, ancien serveur : « Réserver » reste', () {
      expect(all(c(_ctx('application_waiting_owner', 'owner'))), contains(ChatAct667.book));
      // « Aucune action » est NORMAL quand c'est au gardien de répondre au prix.
      expect(all(c(_ctx('offer_waiting_provider', 'owner', next: null))), contains(ChatAct667.book));
      expect(all(c(_ctx('application_waiting_owner', 'owner')..remove('nextAction'))), contains(ChatAct667.book));
      expect(all(c(_ctx('offer_waiting_provider', 'owner', next: null, more: <String, dynamic>{'requestOffline676': true}))), isNot(contains(ChatAct667.book)));
    });
    for (final String state in <String>['application_waiting_owner', 'offer_waiting_provider']) {
      testWidgets('contrat 1.2, $state : `requestOffline676` retire tout bouton qui choisit ou réserve', (WidgetTester t) async {
        for (final bool off in <bool>[false, true]) {
          final Map<String, dynamic> ctx = _ctx(state, 'owner', next: state == 'application_waiting_owner' ? 'choose' : null, more: <String, dynamic>{if (off) 'requestOffline676': true});
          await _open(t, 'owner', ctx: ctx, candidates: true);
          expect(find.byKey(const ValueKey<String>('act667_book')), off ? findsNothing : findsOneWidget, reason: 'Réserver, hors ligne : $off');
          expect(find.byKey(const Key('chat628_cta')), off ? findsNothing : findsOneWidget, reason: 'Choisir, hors ligne : $off');
          if (off) expect(find.text('hide676_offline'.tr), findsOneWidget);
          await t.pumpWidget(const SizedBox.shrink());
          await t.pump(const Duration(seconds: 1));
        }
      });
    }
    testWidgets('écran : pas de « Réserver » dans la barre ni dans « ••• »', (WidgetTester t) async {
      await _open(t, 'owner', ctx: _ctx('application_waiting_owner', 'owner', next: null));
      expect(find.byKey(const ValueKey<String>('act667_book')), findsNothing);
      await t.tap(find.byKey(const ValueKey<String>('act667_more')));
      await _run(t);
      expect(find.byKey(const ValueKey<String>('act667_row_book')), findsNothing);
      expect(find.byKey(const ValueKey<String>('act667_row_report')), findsOneWidget);
      await t.pumpWidget(const SizedBox.shrink());
    });
  });

  // ZOE, 01/01 : « 16 déc. 2026 · 9 h / –20 h ». Dates relatives à aujourd'hui : l'essai ne vieillit pas.
  group('heure du bandeau : jamais coupée', () {
    final int y = DateTime.now().year;
    final Map<String, (String, String)> slots = <String, (String, String)>{
      'à cheval sur le Nouvel An': ('$y-12-30', '${y + 1}-01-02'), 'autre année, un jour': ('${y + 1}-12-16', '${y + 1}-12-16'), 'autre année, plusieurs jours': ('${y - 1}-12-25', '${y - 1}-12-28'), 'cette année': ('$y-09-25', '$y-09-28'),
    };
    for (final (String, String) l in const <(String, String)>[('fr', 'FR'), ('en', 'US'), ('es', 'ES'), ('de', 'DE'), ('it', 'IT'), ('pt', 'PT'), ('ko', 'KR'), ('ja', 'JP'), ('pl', 'PL')]) {
      testWidgets('${l.$1} : 320 et 375 px, texte normal et ×1,5', (WidgetTester t) async {
        addTearDown(t.view.reset);
        t.view.devicePixelRatio = 1;
        await t.runAsync(() => initializeDateFormatting(l.$1));
        await t.runAsync(() => lotdSetUp(role: 'owner'));
        for (final double w in <double>[320, 375]) {
          for (final double zoom in <double>[1, 1.5]) {
            for (final MapEntry<String, (String, String)> e in slots.entries) {
              t.view.physicalSize = Size(w, 812);
              final Map<String, dynamic> j = _ctx('booking_paid', 'owner', more: <String, dynamic>{'slot': <String, dynamic>{'startDay': e.value.$1, 'endDay': e.value.$2, 'timeFrom': '09:00', 'timeTo': '20:00'}});
              await t.pumpWidget(lotdApp(
                Builder(builder: (BuildContext c) => MediaQuery(
                      data: MediaQuery.of(c).copyWith(textScaler: TextScaler.linear(zoom)),
                      child: Scaffold(body: Column(children: <Widget>[ChatContextBar0812(key: UniqueKey(), conversationId: 'x', peerName: 'Léa', accent: Colors.red, fetcher: (_) async => <String, dynamic>{'context': j})])),
                    )),
                locale: Locale(l.$1, l.$2),
              ));
              await _run(t);
              final String why = '${e.key}, $w px, ×$zoom';
              expect(t.takeException(), isNull, reason: why);
              final (String days, String hours) = chatSlotParts676(ChatContext0812.tryParse(j)!);
              expect(days, isNotEmpty);
              final List<RenderParagraph> drawn = <RenderParagraph>[
                for (final Element x in find.byType(RichText).evaluate())
                  if ((x.renderObject! as RenderParagraph).text.toPlainText().contains(hours)) x.renderObject! as RenderParagraph,
              ];
              expect(drawn, hasLength(1), reason: '$why : « $hours » écrite en entier, une fois');
              final int at = drawn.single.text.toPlainText().indexOf(hours);
              final Set<int> tops = <int>{for (final TextBox b in drawn.single.getBoxesForSelection(TextSelection(baseOffset: at, extentOffset: at + hours.length))) (b.top / 6).round()};
              expect(tops, hasLength(1), reason: '$why : « $hours » sur une seule ligne');
              expect(drawn.single.didExceedMaxLines, isFalse, reason: why);
            }
          }
        }
        await t.pumpWidget(const SizedBox.shrink());
      });
    }
  });

  group('point 32 — haut du fil', () {
    double opacity(WidgetTester t) => t.widget<AnimatedOpacity>(find.ancestor(of: find.byKey(const ValueKey<String>('chat676_fade')), matching: find.byType(AnimatedOpacity)).first).opacity;
    testWidgets('fil long : fondu ; tout en haut : plus rien ; les appuis passent', (WidgetTester t) async {
      await _open(t, 'owner', messages: 30, size: const Size(320, 640));
      expect(opacity(t), 1);
      await t.drag(find.byType(ListView).last, const Offset(0, 6000));
      await _run(t);
      await t.drag(find.byType(ListView).last, const Offset(0, 6000));
      await _run(t);
      expect(opacity(t), 0);
      expect(find.ancestor(of: find.byKey(const ValueKey<String>('chat676_fade')), matching: find.byWidgetPredicate((Widget w) => w is IgnorePointer && w.ignoring)), findsWidgets);
      expect(t.takeException(), isNull);
      await t.pumpWidget(const SizedBox.shrink());
    });
    testWidgets('fil court : aucun fondu', (WidgetTester t) async {
      await _open(t, 'sitter', messages: 1);
      expect(opacity(t), 0);
      expect(find.byType(TopFade676), findsOneWidget);
      await t.pumpWidget(const SizedBox.shrink());
    });
  });
}
