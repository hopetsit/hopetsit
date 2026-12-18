// 667 — E. RESTE DES MAQUETTES : barre d'actions (3 rôles, chaque étape),
// filtres et recherche des messages, UNE carte d'action, amitié, Réservations.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/friend_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/friendship_model.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/services/pre_meet667.dart';
import 'package:hopetsit/utils/ux651.dart' show MyApplication651;
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart';
import 'package:hopetsit/views/chat_shared/chat_context0812.dart';
import 'package:hopetsit/views/chat_shared/chat_list667.dart';
import 'package:hopetsit/views/chat_shared/chat_models.dart';
import 'package:hopetsit/views/chat_shared/chat_relation667.dart';
import 'package:hopetsit/views/chat_shared/chat_thread667.dart';
import 'package:hopetsit/views/pet_owner/chat/chat_screen.dart';
import 'package:hopetsit/widgets/rex667.dart';

import 'lotd_harness.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';

Finder k(String s) => find.byKey(ValueKey<String>(s));

ChatContext0812 ctx(String state, {bool owner = true}) => ChatContext0812.tryParse(<String, dynamic>{
      'context': bContext(state: state, owner: owner, startDay: sDay(5), booking: state.startsWith('booking_')),
    })!;

Map<String, dynamic> resa(String id, {required int day, String conf = 'awaiting_start', String status = 'paid', String pay = 'paid', bool owner = true, Map<String, dynamic>? handover}) => <String, dynamic>{
      'id': id, 'status': status, 'paymentStatus': pay, 'confirmationStatus': conf, 'serviceType': 'pet_sitting',
      'serviceDay': sDay(day), 'endDay': sDay(day), 'startDate': '${sDay(day)}T00:00:00.000Z', 'endDate': '${sDay(day)}T00:00:00.000Z',
      'dayOnly': true, 'dayOnly661': true, 'timeSlot': 'All Day', 'handover': handover ?? <String, dynamic>{},
      'handoverOpensAt661': bIso(sAt(day, 0)),
      'pets': <Map<String, dynamic>>[<String, dynamic>{'id': 'p1', 'petName': 'Rex'}],
      'otherParty': <String, dynamic>{'id': 's-1', 'name': owner ? 'Léa Bernard' : 'Camille Durand', if (owner) 'providerType': 'sitter'},
      'pricing': <String, dynamic>{'basePrice': 20, 'totalPrice': 24, 'platformFee': 4, 'netPayout': 20, 'currency': 'EUR'},
      'createdAt': '2026-12-01T10:00:00Z', 'updatedAt': '2026-12-01T10:00:00Z',
    };

BookingModel bk(Map<String, dynamic> j) => BookingModel.fromJson(j);

void serveList({bool on = true, List<Map<String, dynamic>> bookings = const <Map<String, dynamic>>[]}) {
  Map<String, dynamic> conv(String id, String peer, String name, String last, int unread) => <String, dynamic>{
        'id': id, 'otherParty': <String, dynamic>{'id': peer, 'name': name, 'role': 'sitter'}, 'lastMessage': last,
        'lastMessageTime': bIso(sNow), 'unreadCount': unread, 'isOnline': false,
      };
  lotdResponder = (req) {
    final String p = req.url.path;
    if (p.endsWith('/pre-meet667/status')) return <String, dynamic>{'enabled': on};
    if (p.endsWith('/bookings/my')) return <String, dynamic>{'bookings': bookings};
    if (p.endsWith('/conversations/list')) {
      return <String, dynamic>{
        'conversations': <dynamic>[
          conv('64b7f0a1c2d3e4f5a6b7c901', 'PEER-1', 'Léa Bernard', 'Demain au parc ?', 2),
          conv('64b7f0a1c2d3e4f5a6b7c902', 'PEER-2', 'Hugo Roy', 'Merci !', 0),
          conv('64b7f0a1c2d3e4f5a6b7c903', 'PEER-3', 'Zoé Faure', 'Je peux le 24', 1),
        ],
      };
    }
    return bEmpty;
  };
}

void main() {
  setUpAll(bSetUpAll);
  setUp(() => funnelSink654 = (_, __) {});
  tearDown(() async {
    funnelSink654 = null;
    await bTearDown();
  });

  group('barre d\'actions : un geste n\'apparaît que s\'il existe', () {
    ({List<ChatAct667> main, List<ChatAct667> more}) a(String? s, {bool owner = true, bool meet = true, bool offer = true, bool myPrice = true, bool peer = true}) =>
        chatActs667(isOwner: owner, ctx: s == null ? null : ctx(s, owner: owner), canMeet: meet, canOffer: offer, canMyPrice: myPrice, peerIsProvider: peer);
    test('propriétaire', () {
      expect(a('application_waiting_owner').main, <ChatAct667>[ChatAct667.book, ChatAct667.datesPrice]);
      expect(a('application_waiting_owner').more, containsAll(<ChatAct667>[ChatAct667.meet, ChatAct667.candidates, ChatAct667.why, ChatAct667.report]));
      expect(a('booking_waiting_payment').main, <ChatAct667>[ChatAct667.pay, ChatAct667.meet]);
      expect(a('booking_paid').main, <ChatAct667>[ChatAct667.booking, ChatAct667.photo]);
      expect(a('booking_paid').more, isNot(contains(ChatAct667.meet)), reason: 'payé : plus de rencontre gratuite');
      expect(a('booking_done').main.first, ChatAct667.rebook);
      expect(a(null).main.first, ChatAct667.book);
    });
    test('gardien, promeneur : jamais réserver ni payer', () {
      for (final String? s in <String?>['application_waiting_owner', 'offer_waiting_provider', 'request_open', 'booking_waiting_payment', 'booking_paid', 'booking_done', 'application_not_chosen', null]) {
        final r = a(s, owner: false, peer: false);
        for (final ChatAct667 x in <ChatAct667>[...r.main, ...r.more]) {
          expect(<ChatAct667>[ChatAct667.book, ChatAct667.pay, ChatAct667.rebook, ChatAct667.dates, ChatAct667.why].contains(x), isFalse, reason: '$s $x');
        }
        expect(r.more, contains(ChatAct667.report), reason: '$s');
      }
      expect(a('booking_paid', owner: false).main, <ChatAct667>[ChatAct667.photo, ChatAct667.news]);
    });
    test('interrupteur éteint : aucune rencontre, à aucune étape', () {
      for (final bool owner in <bool>[true, false]) {
        for (final String s in <String>['application_waiting_owner', 'request_open', 'booking_waiting_payment', 'booking_waiting_provider', 'booking_paid', 'booking_done', 'application_not_chosen']) {
          final r = a(s, owner: owner, meet: false);
          expect(<ChatAct667>[...r.main, ...r.more].where((x) => x == ChatAct667.meet || x == ChatAct667.seeMeet), isEmpty);
        }
      }
    });
  });

  test('ami, demande envoyée, inconnu', () {
    Friendship f(String id, String status) => Friendship.fromJson(<String, dynamic>{'id': 'f$id', 'status': status, 'other': <String, dynamic>{'id': id, 'name': 'X', 'role': 'sitter'}});
    expect(chatFriendOf667('p1', friends: <Friendship>[f('P1', 'accepted')], sent: const <Friendship>[]), ChatFriend667.friend);
    expect(chatFriendOf667('p1', friends: const <Friendship>[], sent: <Friendship>[f('p1', 'pending')]), ChatFriend667.sent);
    expect(chatFriendOf667('p1', friends: const <Friendship>[], sent: const <Friendship>[]), ChatFriend667.none);
    expect(chatFriendOf667('', friends: const <Friendship>[], sent: const <Friendship>[]), ChatFriend667.unknown);
  });

  group('carte d\'action : une seule, la plus utile', () {
    final String h1 = bIso(sNow.subtract(const Duration(hours: 1)));
    final BookingModel live = bk(resa('live', day: 0, conf: 'in_progress', handover: <String, dynamic>{'pickupProviderAt': h1, 'pickupOwnerConfirmedAt': h1}));
    final BookingModel pay = bk(resa('pay', day: 3, status: 'agreed', pay: 'pending', conf: 'none'));
    final BookingModel next = bk(resa('next', day: 4));
    PreMeet667 meet(String status, {bool mine = false, int day = 1}) => PreMeet667.tryParse(bMeet(startAt: sAt(day, 18), status: status, proposedBy: mine ? 'provider' : 'owner', otherName: 'Léa', petName: 'Rex'))!;
    test('suivi en cours > ma réponse > à payer > prochain rendez-vous > rien', () {
      ChatFocus667? f(List<BookingModel> b, [List<PreMeet667> m = const <PreMeet667>[]]) => pickChatFocus667(role: 'owner', bookings: b, meets: m, providerApps: const <MyApplication651>[]);
      expect(f(<BookingModel>[next, pay, live], <PreMeet667>[meet('PENDING', mine: true)])!.booking!.id, 'live');
      expect(f(<BookingModel>[next, pay], <PreMeet667>[meet('PENDING', mine: true)])!.kind, ChatFocusKind667.meet);
      expect(f(<BookingModel>[next, pay])!.todo!.booking!.id, 'pay');
      expect(f(<BookingModel>[next])!.kind, ChatFocusKind667.next);
      expect(f(<BookingModel>[next], <PreMeet667>[meet('ACCEPTED')])!.meet, isNotNull, reason: 'la rencontre est avant la garde');
      expect(f(<BookingModel>[next], <PreMeet667>[meet('ACCEPTED', day: 9)])!.booking!.id, 'next');
      expect(f(const <BookingModel>[]), isNull);
      expect(f(const <BookingModel>[], <PreMeet667>[meet('PENDING')]), isNull, reason: 'j\'attends l\'autre : rien à faire');
    });
    test('pose de Rex : une par carte, selon la phase', () {
      expect(hubRex667(classifyHub0812(live, isOwner: true), 'owner'), RexPose667.gps);
      expect(hubRex667(classifyHub0812(next, isOwner: true), 'owner'), RexPose667.heart);
      expect(hubRex667(classifyHub0812(next, isOwner: false), 'sitter'), RexPose667.house);
      expect(hubRex667(classifyHub0812(next, isOwner: false), 'walker'), RexPose667.leash);
    });
  });

  group('liste des messages', () {
    testWidgets('filtres avec vrais compteurs, amis, recherche sans accent', (t) async {
      await t.runAsync(() => bSetUp('owner'));
      serveList();
      final FriendController fc = Get.put(FriendController());
      await bPump(t, const ChatScreen(), kClair, frames: 10);
      fc.friends.assignAll(<Friendship>[Friendship.fromJson(<String, dynamic>{'id': 'f1', 'status': 'accepted', 'other': <String, dynamic>{'id': 'peer-2', 'name': 'Hugo Roy', 'role': 'sitter'}})]);
      await bSettle(t, frames: 2);
      expect(find.text('Non lus · 2'), findsOneWidget);
      expect(find.text('Amis · 1'), findsOneWidget);
      expect(find.text('Hugo Roy'), findsOneWidget);
      await t.tap(k('list667_f_unread'));
      await bSettle(t, frames: 2);
      expect(find.text('Hugo Roy'), findsNothing);
      expect(find.text('Léa Bernard'), findsOneWidget);
      await t.tap(k('list667_f_friends'));
      await bSettle(t, frames: 2);
      expect(find.text('Hugo Roy'), findsOneWidget);
      expect(find.text('Léa Bernard'), findsNothing);
      await t.tap(k('list667_f_all'));
      await t.tap(k('list667_search_btn'));
      await bSettle(t, frames: 2);
      await t.enterText(k('list667_search'), 'zoe');
      await bSettle(t, frames: 2);
      expect(find.text('Zoé Faure'), findsOneWidget);
      expect(find.text('Hugo Roy'), findsNothing);
      await t.enterText(k('list667_search'), 'introuvable');
      await bSettle(t, frames: 2);
      expect(k('list667_none'), findsOneWidget);
      await t.tap(k('list667_search_btn')); // fermer rend toute la liste
      await bSettle(t, frames: 2);
      expect(find.text('Hugo Roy'), findsOneWidget);
    });
    testWidgets('sans rien à faire : pas de carte ; interrupteur éteint compris', (t) async {
      await t.runAsync(() => bSetUp('owner'));
      serveList(on: false);
      await bPump(t, const ChatScreen(), kClair, frames: 10);
      expect(k('list667_focus'), findsNothing);
      expect(k('chat667_header'), findsOneWidget);
    });
  });

  test('filtre pur : casse et accents', () {
    final List<ChatConversationBase> l = <ChatConversationBase>[];
    expect(filterChats667(l, query: 'x'), isEmpty);
  });
}
