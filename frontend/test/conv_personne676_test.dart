// 676 (point 10, lot G) — UNE SEULE conversation entre deux personnes, quel que soit le rôle. Scène : deux réservations
// CROISÉES en même temps entre Camille (moi) et John.
//   T1 (la plus récente) : John est le propriétaire de Rex, je suis le GARDIEN (réservation B1) ;
//   T2 : je suis la PROPRIÉTAIRE de Mia, John est le gardien (réservation B2) ; « old2 » mène aussi à T2.
// Ce qui compte : chaque action part sur SA réservation. Vrais contrôleurs, vrais écrans, serveur simulé selon le contrat.
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/chat_controller.dart';
import 'package:hopetsit/controllers/sitter_chat_controller.dart';
import 'package:hopetsit/localization/v565/chat676_i18n.dart';
import 'package:hopetsit/repositories/chat_repository.dart';
import 'package:hopetsit/services/pre_meet667.dart';
import 'package:hopetsit/services/socket_service.dart';
import 'package:hopetsit/views/chat_shared/chat_composer.dart';
import 'package:hopetsit/views/chat_shared/chat_context0812.dart';
import 'package:hopetsit/views/chat_shared/chat_models.dart';
import 'package:hopetsit/views/chat_shared/chat_open0812.dart';
import 'package:hopetsit/views/chat_shared/chat_pair676.dart';
import 'package:hopetsit/views/chat_shared/chat_role676.dart';
import 'package:hopetsit/views/chat_shared/chat_session.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/views/chat_shared/pawfollow_state604.dart';
import 'package:hopetsit/views/pet_owner/chat/individual_chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_individual_chat_screen.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/hps_banner670.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:intl/date_symbol_data_local.dart';
// ignore: depend_on_referenced_packages
import 'package:socket_io_client/socket_io_client.dart' as io;

import 'lotd_harness.dart';

const String t1 = 'aaaaaaaaaaaaaaaaaaaaaa01', t2 = 'bbbbbbbbbbbbbbbbbbbbbb02', old2 = 'cccccccccccccccccccccc77';

class _Sock extends SocketService {
  _Sock({super.storage});
  final List<String> log = <String>[];
  @override
  bool get isConnected => true;
  @override
  Future<void> connect({String? tokenOverride}) async {}
  @override
  void joinConversation(String conversationId) => log.add('join:$conversationId');
  @override
  void leaveConversation(String conversationId) => log.add('leave:$conversationId');
  @override
  void markConversationRead(String conversationId) {}
  final List<void Function(Map<String, dynamic>)> onNew = <void Function(Map<String, dynamic>)>[];
  @override
  void addMessageNewListener(void Function(Map<String, dynamic>) cb) {
    if (!onNew.contains(cb)) onNew.add(cb);
  }
}

class _Io extends Fake implements io.Socket {
  final List<(String, Map<String, dynamic>)> sent = <(String, Map<String, dynamic>)>[];
  @override
  void emit(String event, [dynamic data]) => sent.add((event, Map<String, dynamic>.from(data as Map<dynamic, dynamic>)));
}

class _LiveSock extends SocketService {
  _LiveSock({super.storage});
  final _Io io = _Io();
  @override
  bool get isConnected => true;
  @override
  get socket => io;
}

/// Le serveur : interrupteur, fil de la demande montrée, messages.
class _Server {
  bool on = true;
  String write = t1;
  List<String> threads = <String>[t1, t2];
  List<dynamic> failed = <dynamic>[];
  Map<String, dynamic>? ctx;
  Map<String, int> unread = <String, int>{t1: 2, t2: 1};
  final List<Map<String, dynamic>> messages = <Map<String, dynamic>>[
    _m('m1', t2, 'Bonjour John, tu gardes Mia ?', mine: true, h: 30),
    _m('m2', t2, 'Oui, avec plaisir', h: 29),
    _m('m3', t1, 'Et toi, tu peux prendre Rex ?', h: 2),
    _m('m4', t1, 'Bien sûr', mine: true, h: 1),
  ];

  static Map<String, dynamic> _m(String id, String t, String body, {bool mine = false, required int h, String type = 'text', Map<String, dynamic>? md}) => <String, dynamic>{
        'id': id, 'conversationId': t, 'body': body, 'type': type, 'metadata': md, 'mine': mine, 'attachments': <dynamic>[],
        'senderId': mine ? (t == t1 ? 'me-sitter' : 'me-owner') : (t == t1 ? 'john-owner' : 'john-sitter'),
        'senderRole': mine ? (t == t1 ? 'sitter' : 'owner') : (t == t1 ? 'owner' : 'sitter'),
        'createdAt': DateTime.now().toUtc().subtract(Duration(hours: h)).toIso8601String(),
      };

  Map<String, dynamic> thread(String t, {bool subject = false}) => <String, dynamic>{
        'conversationId': t, 'kind': 'booking', 'unreadCount': unread[t] ?? 0, 'lastMessageAt': '2027-01-01T09:00:00Z',
        'viewerSide': t == t1 ? 'provider' : 'owner', 'viewerRole': t == t1 ? 'sitter' : 'owner', 'viewerProfileId': t == t1 ? 'me-sitter' : 'me-owner',
        'otherRole': t == t1 ? 'owner' : 'sitter', 'otherId': t == t1 ? 'john-owner' : 'john-sitter',
        'aliases': t == t2 ? <String>[old2] : <String>[],
        if (subject) 'safeNotice669': false,
        if (subject)
          'subject': <String, dynamic>{'viewerSide': t == t1 ? 'provider' : 'owner', 'serviceType': t == t2 ? 'dog_walking' : 'house_sitting', 'petNames': <String>[t == t1 ? 'Rex' : 'Mia'], 'bookingId': t == t1 ? 'B1' : 'B2', 'state': 'booking_paid'},
      };

  Map<String, dynamic> context() => <String, dynamic>{
        'state': 'booking_paid', 'nextAction': 'view_booking', 'viewerSide': write == t1 ? 'provider' : 'owner', 'providerRole': 'sitter',
        'bookingId': write == t1 ? 'B1' : 'B2', 'applicationId': write == t1 ? 'A1' : 'A2', 'serviceType': 'house_sitting', 'petNames': <String>[write == t1 ? 'Rex' : 'Mia'],
        'slot': <String, dynamic>{'startDay': '2030-01-10', 'endDay': '2030-01-12'}, 'others': 1, ...?ctx,
      };

  Map<String, dynamic> row(String t) => <String, dynamic>{
        'id': t, 'unreadCount': unread[t], 'lastMessage': 'x', 'updatedAt': t == t1 ? '2027-01-01T09:00:00Z' : '2026-12-31T09:00:00Z', 'lastMessageMine': true, 'lastMessageStatus': 'sent',
        'otherParty': <String, dynamic>{'id': t == t1 ? 'john-owner' : 'john-sitter', 'name': 'John Roy', 'role': t == t1 ? 'owner' : 'sitter'},
      };

  Map<String, dynamic> answer(http.Request req) {
    final String p = req.url.path;
    final bool par = on && req.url.queryParameters['par'] == 'personne';
    final Iterable<Map<String, dynamic>> all = threads.map(thread);
    if (p.endsWith('/conversations/list')) {
      if (!par) return <String, dynamic>{'conversations': <dynamic>[for (final String t in threads) row(t)]};
      return <String, dynamic>{
        'par': 'personne', 'myIds': <String>['me-owner', 'me-sitter'],
        'conversations': <dynamic>[if (threads.isNotEmpty) <String, dynamic>{...row(threads.first), 'unreadCount': threads.fold<int>(0, (int n, String t) => n + (unread[t] ?? 0)), 'threadIds': threads, 'threads': all.toList()}],
      };
    }
    final RegExpMatch? c = RegExp(r'/conversations/(\w+)/(.+)$').firstMatch(p);
    if (c != null && c.group(2) == 'messages' && req.method == 'GET') {
      if (!par) return <String, dynamic>{'messages': <dynamic>[for (final Map<String, dynamic> m in messages) if (m['conversationId'] == c.group(1)) m]};
      return <String, dynamic>{
        'par': 'personne', 'conversationId': c.group(1), 'mainThreadId': threads.first, 'myIds': <String>['me-owner', 'me-sitter'], 'threadIds': threads,
        'threads': <dynamic>[for (final Map<String, dynamic> t in all) <String, dynamic>{...t, 'unreadCount': 0}],
        'messages': <dynamic>[for (final Map<String, dynamic> m in messages) if (threads.contains(m['conversationId'])) m],
      };
    }
    if (c != null && c.group(2) == 'messages' && req.method == 'POST') {
      final String t = c.group(1)!;
      return <String, dynamic>{'message': _m('sent-${lotdRequests.length}', t, (jsonDecode(req.body) as Map<String, dynamic>)['body'] as String, mine: true, h: 0)};
    }
    if (p.endsWith('/context0812')) {
      return <String, dynamic>{
        'context': context(),
        if (par) ...<String, dynamic>{'par': 'personne', 'writeThreadId': write, 'writeThreadExact': true, 'threadIds': threads, 'threads': <dynamic>[for (final String t in threads) thread(t, subject: true)]},
      };
    }
    if (p.endsWith('/status')) return <String, dynamic>{'enabled': true};
    if (req.method == 'DELETE') return <String, dynamic>{'deleted': true, if (par) 'par': 'personne', 'failedThreadIds': failed};
    return <String, dynamic>{};
  }
}

late _Server srv;
late _Sock sock;

Future<void> _boot(String role) async {
  await lotdSetUp(role: role);
  ChatPairs676.clear();
  ChatPairs676.openId = '';
  PawFollowStateStore.states.clear();
  PreMeetStore667.clear();
  srv = _Server();
  lotdResponder = srv.answer;
  await Get.delete<SocketService>(force: true);
  sock = _Sock(storage: Get.find<GetStorage>());
  Get.put<SocketService>(sock, permanent: true);
  await Get.find<GetStorage>().write('userProfile', null);
}

Future<void> _wait([int n = 8]) async {
  for (int i = 0; i < n; i++) {
    await Future<void>.delayed(const Duration(milliseconds: 10));
  }
}

/// Le contrôleur du propriétaire ou son jumeau : les mêmes essais pour les deux.
ChatSession _ctl(String role) {
  final ChatSession c = role == 'owner'
      ? Get.put<ChatController>(ChatController(Get.find<ChatRepository>(), storage: Get.find<GetStorage>(), socketService: sock))
      : Get.put<SitterChatController>(SitterChatController(Get.find<ChatRepository>(), storage: Get.find<GetStorage>(), socketService: sock));
  return c;
}

Future<void> _send(ChatSession c, String text) async {
  c.messageController.text = text;
  await c.sendMessage();
}

LotdRequest _last(String method, String part) => lotdRequests.lastWhere((LotdRequest r) => r.method == method && r.path.contains(part));
List<String> _ids(ChatSession c) => <String>[for (final ChatMessageBase m in c.messagesRx) m.id];

Future<void> _screen(WidgetTester t, String role, {String id = t1, Size size = const Size(375, 812), Brightness b = Brightness.light, Locale locale = const Locale('fr', 'FR')}) async {
  t.view.physicalSize = size;
  t.view.devicePixelRatio = 1;
  addTearDown(t.view.reset);
  TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(const MethodChannel('com.llfbandit.record/messages'), (MethodCall c) async => null);
  _ctl(role);
  await t.pumpWidget(lotdApp(
      role == 'owner'
          ? IndividualChatScreen(conversationId: id, contactName: 'John Roy', contactImage: '')
          : SitterIndividualChatScreen(conversationId: id, contactName: 'John Roy', contactImage: ''),
      brightness: b,
      locale: locale));
  await _run(t);
}

Future<void> _run(WidgetTester t, [int n = 14]) async {
  for (int i = 0; i < n; i++) {
    await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 20)));
    await t.pump(const Duration(milliseconds: 120));
  }
}

Finder _line(String id) => find.byKey(ValueKey<String>('chat676_line_$id'), skipOffstage: false);
String _lineText(WidgetTester t, String id) => t.widget<Text>(find.descendant(of: _line(id), matching: find.byType(Text), skipOffstage: false)).data!;

void main() {
  setUpAll(() async {
    for (final String l in <String>['fr', 'de', 'ko', 'en', 'es', 'it', 'pt', 'ja', 'pl']) {
      await initializeDateFormatting(l);
    }
  });
  tearDown(() async {
    openAsOverride676 = null;
    ChatPairs676.clear();
    ChatOpen0812.resetForTest();
    await Get.deleteAll(force: true);
    Get.reset();
  });

  for (final String role in <String>['owner', 'sitter', 'walker']) {
    group('contrôleur ($role)', () {
      setUp(() => _boot(role));

      test('1er essai : interrupteur éteint → deux lignes, tout part comme la 675', () async {
        srv.on = false;
        final ChatSession c = _ctl(role);
        await _wait();
        expect(_last('GET', '/conversations/list').query['par'], 'personne', reason: 'toujours demandé');
        expect(c.conversationsRx.map((ChatConversationBase x) => x.id), <String>[t1, t2]);
        expect(c.conversationsRx.map((ChatConversationBase x) => x.unreadCount), <int>[2, 1]);
        expect(ChatPairs676.of(t1), isNull);
        await c.loadChatMessages(t2, contactName: 'John');
        expect(_ids(c), <String>['m1', 'm2']);
        // Un message d'un autre fil n'entre pas dans celui-ci.
        for (final void Function(Map<String, dynamic>) f in sock.onNew) {
          f(<String, dynamic>{'conversationId': t1, 'message': srv.messages[2]});
        }
        expect(_ids(c), <String>['m1', 'm2']);
        await _send(c, 'Coucou');
        expect(_last('POST', '/messages').path, contains('/$t2/'));
        c.setReply(c.messagesRx.first);
        await _send(c, 'Réponse');
        expect(_last('POST', '/messages').path, contains('/$t2/'));
        expect(await c.deleteMessage('m1'), isTrue);
        expect(_last('DELETE', '/messages/m1').path, contains('/$t2/'));
        expect(await c.deleteConversation(t2), isTrue);
        expect(c.conversationsRx.map((ChatConversationBase x) => x.id), <String>[t1]);
        expect(c.deletedConversationId.value, t2);
      });

      test('une ligne par personne, non-lus additionnés ; « lu » ne vide que SON fil', () async {
        final ChatSession c = _ctl(role);
        await _wait();
        expect(c.conversationsRx, hasLength(1));
        expect(c.conversationsRx.single.unreadCount, 3);
        c is ChatController ? c.markConversationReadLocally(old2) : (c as SitterChatController).markConversationReadLocally(old2);
        expect(c.conversationsRx.single.unreadCount, 2);
        c is ChatController ? c.markConversationReadLocally(t1) : (c as SitterChatController).markConversationReadLocally(t1);
        expect(c.conversationsRx.single.unreadCount, 0);
      });

      test('ouverture par n\'importe quel identifiant : tous les messages, dans l\'ordre, une seule salle', () async {
        final ChatSession c = _ctl(role);
        await _wait();
        for (final String id in <String>[t1, t2, old2]) {
          await c.loadChatMessages(id, contactName: 'John');
          expect(_ids(c), <String>['m1', 'm2', 'm3', 'm4'], reason: id);
        }
        expect(sock.log.where((String x) => x.startsWith('leave')), isEmpty, reason: 'même conversation : on ne sort pas');
      });

      test('CROISÉ : écrire, répondre, effacer partent chacun sur la bonne réservation', () async {
        final ChatSession c = _ctl(role);
        await _wait();
        await c.loadChatMessages(t2, contactName: 'John');
        // Pas encore de contexte : le fil le plus récent.
        await _send(c, 'Sans contexte');
        expect(_last('POST', '/messages').path, contains('/$t1/'));
        // La demande montrée est Mia (T2) : on écrit là.
        ChatPairs676.applyContext(t2, <String, dynamic>{'par': 'personne', 'writeThreadId': t2, 'threads': <dynamic>[srv.thread(t1, subject: true), srv.thread(t2, subject: true)]});
        await _send(c, 'Pour Mia');
        expect(_last('POST', '/messages').path, contains('/$t2/'));
        expect(_last('POST', '/messages').query['par'], 'personne');
        expect(c.messagesRx.last.conversationId, t2);
        // Répondre à un message de Rex (T1) : son fil, même si la carte montre Mia.
        c.setReply(c.messagesRx.firstWhere((ChatMessageBase m) => m.id == 'm3'));
        await _send(c, 'Je réponds pour Rex');
        expect(_last('POST', '/messages').path, contains('/$t1/'));
        expect((_last('POST', '/messages').body!['replyTo'] as Map<String, dynamic>)['messageId'], 'm3');
        // … et l'inverse.
        ChatPairs676.applyContext(t2, <String, dynamic>{'par': 'personne', 'writeThreadId': t1, 'threads': <dynamic>[srv.thread(t1), srv.thread(t2)]});
        c.setReply(c.messagesRx.firstWhere((ChatMessageBase m) => m.id == 'm2'));
        await _send(c, 'Je réponds pour Mia');
        expect(_last('POST', '/messages').path, contains('/$t2/'));
        expect(await c.deleteMessage('m1'), isTrue);
        expect(_last('DELETE', '/messages/m1').path, contains('/$t2/'));
        expect(await c.deleteMessage('m4'), isTrue);
        expect(_last('DELETE', '/messages/m4').path, contains('/$t1/'));
      });

      test('photo, puis réessai : le fil ne change pas en route', () async {
        final ChatSession c = _ctl(role);
        await _wait();
        await c.loadChatMessages(t1, contactName: 'John');
        final File f = File('${Directory.systemTemp.createTempSync('g676').path}/p.jpg')..writeAsBytesSync(<int>[1, 2, 3]);
        final List<Uri> sent = <Uri>[];
        bool ok = false;
        await http.runWithClient(() async {
          ChatPairs676.applyContext(t1, <String, dynamic>{'par': 'personne', 'writeThreadId': t2, 'threads': <dynamic>[srv.thread(t1), srv.thread(t2)]});
          await c.sendVoice(f, 3);
          expect(c.messagesRx.last.isFailed, isTrue);
          // La carte montre maintenant l'autre réservation : le vocal raté repart quand même là où il allait.
          ChatPairs676.applyContext(t1, <String, dynamic>{'par': 'personne', 'writeThreadId': t1, 'threads': <dynamic>[srv.thread(t1), srv.thread(t2)]});
          ok = true;
          await c.retryFailed(c.messagesRx.last.id);
        }, () => MockClient((http.Request r) async {
              sent.add(r.url);
              return ok ? http.Response('{"message":{"id":"v1","conversationId":"$t2","type":"voice","mine":true}}', 200) : http.Response('{}', 500);
            }));
        expect(sent, hasLength(2));
        for (final Uri u in sent) {
          expect(u.path, contains('/$t2/'));
          expect(u.queryParameters['par'], 'personne');
        }
      });

      test('direct : les deux fils arrivent, jamais en double ; « lu » vaut pour son fil', () async {
        final ChatSession c = _ctl(role);
        await _wait();
        await c.loadChatMessages(t1, contactName: 'John');
        void push(String t, String id, {String sender = 'john-x'}) {
          for (final void Function(Map<String, dynamic>) f in sock.onNew) {
            f(<String, dynamic>{'conversationId': t, 'message': <String, dynamic>{'id': id, 'body': 'Salut $id', 'senderId': sender, 'createdAt': DateTime.now().toUtc().toIso8601String()}});
          }
        }

        push(t2, 'n1');
        push(t2, 'n1');
        push(old2, 'n2');
        push(t1, 'n3');
        push('zzz', 'n4'); // une autre personne
        push(t2, 'n5', sender: 'me-sitter'); // écho de mon autre profil : déjà affiché à l'envoi
        expect(_ids(c), <String>['m1', 'm2', 'm3', 'm4', 'n1', 'n2', 'n3']);
        expect(c.messagesRx.firstWhere((ChatMessageBase m) => m.id == 'n1').conversationId, t2);
        final ChatSessionMixin<ChatMessageBase, ChatConversationBase> x = c as ChatSessionMixin<ChatMessageBase, ChatConversationBase>;
        x.handleReceiptEvent('message:read', <String, dynamic>{'conversationId': t2, 'readAt': DateTime.now().toUtc().toIso8601String(), 'messageIds': <String>['m1']});
        expect(c.messagesRx.firstWhere((ChatMessageBase m) => m.id == 'm1').readAt, isNotNull);
        expect(c.messagesRx.firstWhere((ChatMessageBase m) => m.id == 'm4').readAt, isNull, reason: 'Rex n\'a pas été lu');
      });

      test('1re réservation dans l\'autre sens, conversation ouverte : le nouveau fil rejoint l\'écran', () async {
        srv.threads = <String>[t1];
        final ChatSession c = _ctl(role);
        await _wait();
        c.setChatVisible(t1, true);
        await c.loadChatMessages(t1, contactName: 'John');
        expect(_ids(c), <String>['m3', 'm4']);
        srv.threads = <String>[t2, t1];
        for (final void Function(Map<String, dynamic>) f in sock.onNew) {
          f(<String, dynamic>{'conversationId': t2, 'message': srv.messages[1]});
        }
        await _wait(20);
        expect(_ids(c), <String>['m1', 'm2', 'm3', 'm4']);
        expect(c.conversationsRx, hasLength(1));
        c.setChatVisible(t1, false);
      });

      test('effacer la conversation : tout l\'échange, en un appel ; un fil oublié est redemandé', () async {
        final ChatSession c = _ctl(role);
        await _wait();
        await c.loadChatMessages(t2, contactName: 'John');
        expect(await c.deleteConversation(t1), isTrue);
        expect(lotdRequests.where((LotdRequest r) => r.method == 'DELETE').map((LotdRequest r) => r.query['par']), <String>['personne']);
        expect(c.conversationsRx, isEmpty);
        expect(c.messagesRx, isEmpty);
        expect(c.deletedConversationId.value, t2, reason: 'l\'écran ouvert se ferme');
        srv.failed = <dynamic>[t2];
        await c.reloadConversations();
        lotdRequests.clear();
        expect(await c.deleteConversation(t1), isFalse);
        expect(lotdRequests.where((LotdRequest r) => r.method == 'DELETE'), hasLength(2));
        expect(c.conversationsRx, hasLength(1), reason: 'la ligne revient');
      });

      test('un seul fil effacé (app plus ancienne) : le reste de la conversation vit', () async {
        final ChatSession c = _ctl(role);
        await _wait();
        await c.loadChatMessages(t2, contactName: 'John');
        final ChatSessionMixin<ChatMessageBase, ChatConversationBase> x = c as ChatSessionMixin<ChatMessageBase, ChatConversationBase>;
        srv.threads = <String>[t1];
        x.handleConversationDeleted(<String, dynamic>{'conversationId': t2});
        expect(_ids(c), <String>['m3', 'm4']);
        expect(c.deletedConversationId.value, isEmpty);
        await _send(c, 'Encore là');
        expect(_last('POST', '/messages').path, contains('/$t1/'));
        x.handleConversationDeleted(<String, dynamic>{'conversationId': t1});
        expect(c.messagesRx, isEmpty);
        expect(c.deletedConversationId.value, isNotEmpty);
      });

      test('réponse en retard : les messages de l\'un ne s\'affichent jamais chez l\'autre', () async {
        final ChatSession c = _ctl(role);
        await _wait();
        final Future<void> slow = c.loadChatMessages(t1, contactName: 'John');
        c.currentChatId.value = 'autre-personne';
        await slow;
        expect(c.messagesRx, isEmpty);
      });
    });
  }

  group('écran', () {
    for (final String role in <String>['owner', 'sitter', 'walker']) {
      testWidgets('$role : séparateurs, rôle de la réservation montrée, puis l\'autre réservation', (WidgetTester t) async {
        await t.runAsync(() => _boot(role));
        await _screen(t, role, id: old2);
        expect(_lineText(t, 'm1'), 'Promenade de Mia · tu es le propriétaire');
        expect(_lineText(t, 'm3'), 'Garde de Rex · tu es le gardien');
        expect(_line('m2'), findsNothing);
        expect(_line('m4'), findsNothing);
        // La carte montre Rex : je suis le gardien, quel que soit le profil connecté ; John est le propriétaire.
        ChatContextBar0812 bar() => t.widget<ChatContextBar0812>(find.byType(ChatContextBar0812));
        expect(bar().role671, 'sitter');
        expect(bar().accent, ChatRoleTheme.sitter.accent);
        expect(bar().otherRole676, role == 'sitter' ? '' : 'sitter');
        // Le serveur met Mia devant : je suis la propriétaire.
        srv.write = t2;
        srv.messages.add(_Server._m('m9', t2, 'Pour Mia', h: 0));
        await t.runAsync(() async {
          final ChatSession c = role == 'owner' ? Get.find<ChatController>() : Get.find<SitterChatController>();
          await c.loadChatMessages(old2, contactName: 'John Roy');
          await Future<void>.delayed(const Duration(milliseconds: 1200)); // la carte se relit 0,9 s après
        });
        await t.pump(const Duration(seconds: 1));
        await _run(t);
        expect(bar().role671, 'owner');
        expect(bar().accent, ChatRoleTheme.owner.accent);
        expect(bar().otherRole676, role == 'owner' ? '' : 'owner');
        expect(t.takeException(), isNull);
        await t.pumpWidget(const SizedBox.shrink());
        await t.pump(const Duration(seconds: 1));
      });
    }

    testWidgets('répondre à un prix sous le mauvais profil : on propose de changer, RIEN ne part', (WidgetTester t) async {
      await t.runAsync(() => _boot('owner'));
      srv.ctx = <String, dynamic>{'state': 'offer_waiting_provider', 'awaiting': 'provider', 'nextAction': 'answer_offer', 'bookingId': null, 'offer': <String, dynamic>{'status': 'pending', 'amount': 24, 'currency': 'EUR', 'providerNet': 20}};
      final List<(String, String)> went = <(String, String)>[];
      openAsOverride676 = (String route, String role) async => went.add((route, role));
      await _screen(t, 'owner');
      await t.tap(find.byKey(const Key('chat0812_accept_offer')));
      await _run(t, 6);
      expect(find.text('Dans cette réservation, tu es le gardien. On passe sur ce profil et tu reviens ici.'), findsOneWidget);
      expect(lotdRequests.where((LotdRequest r) => r.method == 'POST' && r.path.contains('offer')), isEmpty);
      await t.tap(find.text('Passer en gardien').last);
      await _run(t, 6);
      expect(went, <(String, String)>[('/chat/$t1', 'sitter')]);
      await t.pumpWidget(const SizedBox.shrink());
      await t.pump(const Duration(seconds: 1));
    });

    testWidgets('code de remise croisé : chaque carte garde SA réservation ; la mienne se valide sous le bon profil', (WidgetTester t) async {
      await t.runAsync(() => _boot('owner'));
      srv.messages
        ..add(_Server._m('k2', t2, '', mine: true, h: 0, type: 'handover_code', md: <String, dynamic>{'code': '2222', 'bookingId': 'B2', 'petName': 'Mia', 'providerName': 'John'}))
        ..add(_Server._m('k1', t1, '', h: 0, type: 'handover_code', md: <String, dynamic>{'code': '1111', 'bookingId': 'B1', 'petName': 'Rex'}));
      final List<(String, String)> went = <(String, String)>[];
      openAsOverride676 = (String route, String role) async => went.add((route, role));
      await _screen(t, 'owner', size: const Size(393, 1400));
      // Ma carte envoyée (Mia) : rien à valider. Celle de John (Rex) : sous mon profil gardien.
      expect(find.byKey(const ValueKey<String>('chat676_code_guard_k2')), findsNothing);
      final Finder guard = find.byKey(const ValueKey<String>('chat676_code_guard_k1'));
      expect(guard, findsOneWidget);
      await t.tap(guard);
      await _run(t, 6);
      await t.tap(find.text('Passer en gardien').last);
      await _run(t, 6);
      expect(went, <(String, String)>[('/chat/$t1', 'sitter')]);
      await t.pumpWidget(const SizedBox.shrink());
      await t.pump(const Duration(seconds: 1));
    });

    testWidgets('suivi et rencontre : lus pour chaque fil ; adresse et aide partent sur la demande montrée', (WidgetTester t) async {
      await t.runAsync(() => _boot('sitter'));
      srv.write = t2;
      srv.messages.add(_Server._m('r1', t1, '', h: 0, type: 'pre_meet_667', md: <String, dynamic>{'id': 'meet1'}));
      await _screen(t, 'sitter');
      final Set<String> paths = <String>{for (final LotdRequest r in lotdRequests) r.path};
      for (final String id in <String>[t1, t2]) {
        expect(paths.any((String p) => p.endsWith('/conversations/$id/pawfollow-state')), isTrue, reason: 'suivi $id');
        expect(paths.any((String p) => p.endsWith('/pre-meet667/conversation/$id')), isTrue, reason: 'rencontre $id');
      }
      expect(ChatPairs676.writeOf(t1), t2);
      await t.pumpWidget(const SizedBox.shrink());
      await t.pump(const Duration(seconds: 1));
    });

    for (final String role in <String>['owner', 'sitter']) {
      testWidgets('$role en pause : partager son adresse ou son numéro dit pourquoi, avec les mots du serveur', (WidgetTester t) async {
        await t.runAsync(() => _boot(role));
        srv.write = t2;
        const String why = 'Ton chat est en pause jusqu’à demain.';
        await _screen(t, role);
        lotdResponder = (http.Request r) => r.url.path.contains('/share-') ? <String, dynamic>{'__status': 403, 'error': why, 'code': 'CHAT_PAUSED_1912'} : srv.answer(r);
        for (final (String, String) b in <(String, String)>[('cs_action_share_address', 'share-address'), ('chat_share_phone_button', 'share-phone')]) {
          final ChatComposer composer = t.widget<ChatComposer>(find.byType(ChatComposer));
          composer.roleMenuItems.firstWhere((ChatMenuItem i) => i.label == b.$1.tr).onTap();
          await _run(t, 6);
          if (b.$2 == 'share-phone') {
            await t.tap(find.widgetWithText(ElevatedButton, 'chat_share_phone_button'.tr));
            await _run(t, 6);
          }
          expect(_last('POST', b.$2).path, endsWith('/$t2/${b.$2}'), reason: 'le fil de la demande montrée');
          expect(_last('POST', b.$2).query['par'], 'personne');
          expect(find.text(why), findsOneWidget, reason: b.$2);
          HpsBanner670.clear();
          CustomSnackbar.debugResetBannerDedupe();
          await _run(t, 4);
        }
        await t.pumpWidget(const SizedBox.shrink());
        await t.pump(const Duration(seconds: 1));
      });
    }

    testWidgets('interrupteur éteint : aucun séparateur, couleurs du profil connecté', (WidgetTester t) async {
      await t.runAsync(() => _boot('owner'));
      srv.on = false;
      await _screen(t, 'owner');
      expect(find.byWidgetPredicate((Widget w) => w.key is ValueKey<String> && (w.key! as ValueKey<String>).value.startsWith('chat676_line_')), findsNothing);
      final ChatContextBar0812 bar = t.widget<ChatContextBar0812>(find.byType(ChatContextBar0812));
      expect(bar.role671, 'owner');
      expect(bar.otherRole676, '');
      await t.pumpWidget(const SizedBox.shrink());
      await t.pump(const Duration(seconds: 1));
    });

    for (final (Locale, Brightness) v in const <(Locale, Brightness)>[
      (Locale('de', 'DE'), Brightness.light), (Locale('ko', 'KR'), Brightness.light), (Locale('pl', 'PL'), Brightness.dark), (Locale('fr', 'FR'), Brightness.dark),
    ]) {
      testWidgets('320 px ${v.$1.languageCode} ${v.$2.name} : rien ne déborde, chaque bouton de la carte est entier', (WidgetTester t) async {
        await t.runAsync(() => _boot('owner'));
        srv.write = t2;
        srv.ctx = <String, dynamic>{'state': 'booking_waiting_payment', 'awaiting': 'owner', 'nextAction': 'pay', 'price': <String, dynamic>{'amount': 135, 'currency': 'EUR', 'feesIncluded': true}};
        await _screen(t, 'owner', size: const Size(320, 640), b: v.$2, locale: v.$1);
        expect(t.takeException(), isNull);
        final double help = t.getTopLeft(find.byKey(const ValueKey<String>('help669_button'))).dy;
        for (final Key k in const <Key>[Key('chat0812_pay'), Key('chat0812_see_booking')]) {
          if (find.byKey(k).evaluate().isNotEmpty) expect(t.getBottomLeft(find.byKey(k)).dy, lessThanOrEqualTo(help), reason: '$k');
        }
        expect(find.byKey(const Key('chat0812_pay')), findsOneWidget);
        await t.pumpWidget(const SizedBox.shrink());
        await t.pump(const Duration(seconds: 1));
      });
    }
  });

  test('§ 9 : entrer et sortir en UN appel, avec `par`', () async {
    await _boot('sitter');
    final _LiveSock live = _LiveSock(storage: Get.find<GetStorage>());
    room676(live, t2, join: true);
    room676(live, t2, join: false);
    expect(live.io.sent.map((e) => e.$1), <String>['conversation:join', 'conversation:leave']);
    for (final (String, Map<String, dynamic>) e in live.io.sent) {
      expect(e.$2['conversationId'], t2);
      expect(e.$2['par'], 'personne');
    }
    expect(live.io.sent.first.$2['role'], 'sitter');
  });

  test('§ 5 : `serviceDone676` → « Terminée » ; absent → comme aujourd\'hui', () {
    Map<String, dynamic> j(Map<String, dynamic> more) => <String, dynamic>{'context': <String, dynamic>{'state': 'booking_paid', 'viewerSide': 'owner', 'bookingId': 'B2', ...more}};
    expect(ChatContext0812.tryParse(j(<String, dynamic>{'serviceDone676': true}))!.state, 'booking_done');
    expect(ChatContext0812.tryParse(j(<String, dynamic>{}))!.state, 'booking_paid');
  });

  for (final String role in <String>['owner', 'sitter']) {
    testWidgets('§ 6 : profil suspendu ($role) → le texte du serveur, sans code ; le message n\'est pas perdu', (WidgetTester t) async {
      await t.runAsync(() => _boot(role));
      await _screen(t, role);
      const String why = 'Ce profil est suspendu.';
      lotdResponder = (http.Request r) => r.method == 'POST' && r.url.path.endsWith('/messages') ? <String, dynamic>{'__status': 403, 'error': why, 'code': 'PROFILE_NOT_ACTIVE'} : srv.answer(r);
      final ChatSession c = role == 'owner' ? Get.find<ChatController>() : Get.find<SitterChatController>();
      await t.runAsync(() => _send(c, 'Bonjour'));
      await _run(t, 6);
      expect(find.text(why), findsOneWidget);
      expect(c.messagesRx.any((ChatMessageBase m) => m.message == 'Bonjour'), isFalse);
      expect(t.widget<TextField>(find.byType(TextField).last).controller!.text, 'Bonjour');
      HpsBanner670.clear();
      await t.pumpWidget(const SizedBox.shrink());
      await t.pump(const Duration(seconds: 1));
    });
  }

  test('textes : 9 langues, mêmes clés, aucune vide', () {
    expect(chat676I18n.length, 9);
    for (final MapEntry<String, Map<String, String>> e in chat676I18n.entries) {
      expect(e.value.keys.toSet(), chat676I18n['fr']!.keys.toSet(), reason: e.key);
      expect(e.value.values.every((String v) => v.trim().isNotEmpty), isTrue, reason: e.key);
      expect(e.value['c676_care'], contains('{pet}'));
      expect(e.value['c676_go_body'], contains('{you}'));
    }
  });
}
