// 676 (ZOE) — l'app (675 ou 676, même essai) contre le VRAI serveur de l'état final. Lancé par `lot_q/banc.sh`.
import 'dart:convert';
import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/chat_controller.dart';
import 'package:hopetsit/controllers/notifications_controller.dart';
import 'package:hopetsit/controllers/sitter_chat_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/repositories/chat_repository.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/chat_shared/chat_models.dart';
import 'package:hopetsit/views/chat_shared/chat_session.dart';
import 'package:http/http.dart' as http;
import 'package:http/io_client.dart';
import 'lotd_harness.dart';

class _Bridge extends http.BaseClient {
  _Bridge(this.port);
  final int port;
  final IOClient io = IOClient(HttpClient());
  @override
  Future<http.StreamedResponse> send(http.BaseRequest r) async {
    final http.Request q = http.Request(r.method, r.url.replace(scheme: 'http', host: '127.0.0.1', port: port));
    q.headers.addAll(r.headers);
    if (r is http.Request) q.bodyBytes = r.bodyBytes;
    return io.send(q);
  }
}

void main() {
  final String out = Platform.environment['BANC_OUT'] ?? '';
  test('app contre le vrai serveur', () async {
    final Map<String, dynamic> b = jsonDecode(File(out).readAsStringSync()) as Map<String, dynamic>;
    final Map<String, String> names = <String, String>{for (final MapEntry<String, dynamic> e in (b['threads'] as Map<String, dynamic>).entries) '${e.value}': e.key};
    for (final MapEntry<String, dynamic> e in (b['who'] as Map<String, dynamic>).entries) { names['${e.value['id']}'] = e.key; }
    final Map<String, dynamic> dump = <String, dynamic>{};
    Future<ChatSession> boot(String who) async {
      final Map<String, dynamic> w = (b['who'] as Map<String, dynamic>)[who] as Map<String, dynamic>;
      await lotdSetUp(role: w['role'] as String);
      HttpOverrides.global = null;
      final GetStorage s = Get.find<GetStorage>();
      await s.write(StorageKeys.authToken, w['token']);
      await s.write(StorageKeys.userProfile, <String, dynamic>{'id': w['id'], 'name': 'Moi'});
      await Get.delete<ApiClient>(force: true);
      final ApiClient api = Get.put<ApiClient>(ApiClient(httpClient: _Bridge(b['port'] as int), storage: s), permanent: true);
      final ChatSession c = w['role'] == 'owner' ? Get.put<ChatController>(ChatController(ChatRepository(api), storage: s)) : Get.put<SitterChatController>(SitterChatController(ChatRepository(api), storage: s));
      await Future<void>.delayed(const Duration(milliseconds: 1000));
      return c;
    }
    List<String> rows(ChatSession c) => <String>[for (final ChatConversationBase r in c.conversationsRx) '${names[r.id] ?? '?'} ${names[r.contactId] ?? '?'} ${r.contactName} ${r.contactRole} nonlus=${r.unreadCount} « ${r.lastMessage} »'];
    List<String> msgs(ChatSession c) => <String>[for (final ChatMessageBase m in c.messagesRx) '${m.isFromCurrentUser ? 'moi' : 'lui'}:${m.message}'];
    for (final String who in <String>['dO', 'dS', 'dW', 'jO', 'jS']) {
      final ChatSession c = await boot(who);
      final NotificationsController nc = Get.put<NotificationsController>(NotificationsController());
      await nc.syncChatBadgeFromServer();
      final int listed = c.conversationsRx.fold<int>(0, (int n, ChatConversationBase r) => n + r.unreadCount);
      dump['$who liste'] = rows(c);
      dump['$who pastille'] = nc.unreadChat.value;
      dump['$who somme des lignes'] = listed;
    }
    for (final String who in <String>['dO', 'dS', 'dW']) {
      final ChatSession c = await boot(who);
      for (final String id in <String>[for (final ChatConversationBase r in c.conversationsRx) r.id]) {
        await c.loadChatMessages(id, contactName: 'John');
        dump['$who messages ${names[id]}'] = msgs(c);
        c.messageController.text = 'ecrit par $who dans ${names[id]}';
        await c.sendMessage();
        dump['$who après envoi ${names[id]}'] = msgs(c);
      }
      await c.reloadConversations();
      dump['$who liste après lecture'] = rows(c);
    }
    // John : ses non-lus bougent-ils parce que DANIEL a lu et écrit ? puis il efface.
    final ChatSession j = await boot('jO');
    dump['jO liste à la fin'] = rows(j);
    if (j.conversationsRx.isNotEmpty) await j.deleteConversation(j.conversationsRx.first.id);
    await j.reloadConversations();
    dump['jO après effacement'] = rows(j);
    final ChatSession d = await boot('dO');
    dump['dO après effacement chez John'] = rows(d);
    File('$out.${Platform.environment['BANC_NAME']}').writeAsStringSync(const JsonEncoder.withIndent(' ').convert(dump));
  }, timeout: const Timeout(Duration(minutes: 2)), skip: out.isEmpty);
}
