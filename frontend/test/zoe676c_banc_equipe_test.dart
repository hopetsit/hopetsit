// BANC (PAM, lot N3) : le client de l'app contre le VRAI serveur de NEO. À copier dans test/ le temps de l'essai.
import 'dart:convert';
import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/notifications_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/team_chat676/team_chat_store676.dart';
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
  if (Platform.environment['BANC_OUT'] == null) return;
  final Map<String, dynamic> b = jsonDecode(File(Platform.environment['BANC_OUT']!).readAsStringSync()) as Map<String, dynamic>;
  Future<void> boot(String who) async {
    final Map<String, dynamic> w = (b['who'] as Map<String, dynamic>)[who] as Map<String, dynamic>;
    await lotdSetUp(role: w['role'] as String);
    HttpOverrides.global = null;
    TeamChat676.reset();
    final GetStorage s = Get.find<GetStorage>();
    await s.write(StorageKeys.authToken, w['token']);
    await s.write(StorageKeys.userProfile, <String, dynamic>{'id': w['id'], 'name': 'Moi'});
    await Get.delete<ApiClient>(force: true);
    Get.put<ApiClient>(ApiClient(httpClient: _Bridge(b['port'] as int), storage: s), permanent: true);
  }

  Future<Map<String, dynamic>> ctl(Map<String, String> q) async {
    final http.Response r = await IOClient(HttpClient()).get(Uri(scheme: 'http', host: '127.0.0.1', port: b['port'] as int, path: '/ctl', queryParameters: q));
    return jsonDecode(r.body) as Map<String, dynamic>;
  }

  Future<void> nothing() async {
    expect(await TeamChat676.resume(), 0);
    expect(await TeamChat676.load(), isFalse);
    expect(TeamChat676.pinned || TeamChat676.invite, isFalse);
  }

  List<String> texts() => <String>[for (final TeamMessage676 m in TeamChat676.messages) '${m.fromTeam ? 'equipe' : 'moi'}:${m.text}'];

  test('vrai serveur', () async {
    await boot('o');
    await nothing(); // éteint : l'état du jour de la sortie
    await ctl(<String, String>{'old': '1'});
    TeamChat676.reset();
    await nothing(); // serveur plus ancien
    await ctl(<String, String>{'old': '0', 'set': 'TEAM_CHAT_676', 'to': 'on'});
    TeamChat676.reset();
    expect(await TeamChat676.load(), isTrue); // allumé, l'équipe n'a pas écrit : toujours rien à montrer
    expect(TeamChat676.pinned || TeamChat676.invite, isFalse);
    await ctl(<String, String>{'set': 'TEAM_CHAT_START_676', 'to': 'on'});
    await TeamChat676.resume();
    expect(TeamChat676.invite, isTrue, reason: 'elle peut écrire la première');
    await ctl(<String, String>{'set': 'TEAM_CHAT_START_676', 'to': 'off'});
    expect(await TeamChat676.send('Trop tôt'), TeamSend676.cannotWrite);
    expect(TeamChat676.messages, isEmpty);

    expect((await ctl(<String, String>{'team': 'Bonjour Claire'}))['status'], 200);
    final NotificationsController nc = Get.put<NotificationsController>(NotificationsController());
    await nc.syncChatBadgeFromServer();
    expect(nc.unreadChat.value, 1);
    expect(TeamChat676.pinned, isTrue);
    expect(await TeamChat676.load(), isTrue);
    expect(texts(), <String>['equipe:Bonjour Claire']);
    expect((await ctl(<String, String>{}))['bell'], 1);
    await TeamChat676.markRead();
    await nc.syncChatBadgeFromServer();
    expect(nc.unreadChat.value, 0);
    expect((await ctl(<String, String>{}))['bell'], 0, reason: 'la cloche suit');

    expect(await TeamChat676.send('Merci  \n\n à vous'), TeamSend676.sent);
    final String id = TeamChat676.messages.last.id;
    // Le même envoi, rejoué avec la même clé : le serveur rend le même message.
    final String key = TeamChat676.newKey();
    dynamic post() => Get.find<ApiClient>().post('/team-chat', body: <String, dynamic>{'text': 'Rejoué', 'key': key}, requiresAuth: true);
    final dynamic one = await post(), two = await post();
    expect(<dynamic>[one['duplicate'], two['duplicate'], one['message']['id'] == two['message']['id']], <dynamic>[false, true, true]);
    expect(await TeamChat676.load(), isTrue);
    expect(texts(), hasLength(3));
    expect(TeamChat676.messages.where((TeamMessage676 m) => m.id == id), hasLength(1));

    // Les vrais événements émis par le serveur, rejoués dans l'app : aucun double.
    for (final dynamic e in (await ctl(<String, String>{}))['events'] as List<dynamic>) {
      e['ev'] == 'team:message' ? TeamChat676.onTeamMessage(e['data']) : TeamChat676.onTeamRead(e['data']);
    }
    expect(texts(), hasLength(3));
    expect(TeamChat676.unread.value, 0);

    expect(await TeamChat676.send('a' * 1001), TeamSend676.tooLong);
    TeamChat676.maxLength = 5000;
    expect(await TeamChat676.send('a' * 1001), TeamSend676.tooLong, reason: 'refus du serveur');
    TeamChat676.maxLength = 1000;
    TeamSend676 last = TeamSend676.sent;
    for (int i = 0; i < 12 && last == TeamSend676.sent; i++) {
      last = await TeamChat676.send('n$i');
    }
    expect(last, TeamSend676.limit);
    expect(TeamChat676.messages.where((TeamMessage676 m) => m.key.isNotEmpty), isEmpty);

    // Le profil gardien de la même personne : le même fil.
    final List<String> asOwner = texts();
    await boot('s');
    expect(await TeamChat676.load(), isTrue);
    expect(texts(), asOwner);
    // 676 (ZOE) — le promeneur aussi : même fil, il écrit, et le propriétaire le voit.
    await boot('w');
    expect(await TeamChat676.load(), isTrue);
    expect(texts(), asOwner);
    expect(TeamChat676.canWrite.value, isTrue);
    await boot('s');
    expect(await TeamChat676.load(), isTrue);

    // L'équipe éteint pendant que le fil est ouvert.
    await ctl(<String, String>{'set': 'TEAM_CHAT_676', 'to': 'off'});
    expect(await TeamChat676.send('Encore là ?'), TeamSend676.off);
    await nothing();
  }, timeout: const Timeout(Duration(seconds: 80)));
}
