// ZOE 655 (06/12) — un GET dont la connexion « keep-alive » était déjà
// fermée par le serveur est rejoué UNE fois ; un POST ne l'est jamais ; une
// autre panne réseau n'est pas rejouée.
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'lotd_harness.dart';

const _stale = 'Connection closed before full header was received';

ApiClient _client(List<String> calls, {required int failFirst, String msg = _stale}) {
  var n = 0;
  return ApiClient(
    httpClient: MockClient((http.Request req) async {
      calls.add(req.method);
      n += 1;
      if (n <= failFirst) throw http.ClientException(msg, req.url);
      return http.Response(jsonEncode(<String, dynamic>{'ok': true}), 200,
          headers: <String, String>{'content-type': 'application/json'});
    }),
    storage: Get.find<GetStorage>(),
  );
}

void main() {
  setUp(() async => lotdSetUp(role: 'walker'));

  test('GET : connexion périmée → rejoué une fois, réussit', () async {
    final calls = <String>[];
    final r = await _client(calls, failFirst: 1).get('/conversations/list');
    expect((r as Map)['ok'], true);
    expect(calls, <String>['GET', 'GET']);
  });

  test('GET : deux échecs de suite → erreur réseau, pas de boucle', () async {
    final calls = <String>[];
    await expectLater(_client(calls, failFirst: 5).get('/conversations/list'),
        throwsA(isA<NetworkUnreachableException>()));
    expect(calls.length, 2);
  });

  test('GET : autre panne réseau → pas rejoué', () async {
    final calls = <String>[];
    await expectLater(
        _client(calls, failFirst: 1, msg: 'Failed host lookup').get('/x'),
        throwsA(isA<NetworkUnreachableException>()));
    expect(calls.length, 1);
  });

  test('POST : jamais rejoué (pas de double envoi)', () async {
    final calls = <String>[];
    await expectLater(
        _client(calls, failFirst: 1).post('/conversations/x/messages', body: <String, dynamic>{'t': 'a'}),
        throwsA(isA<NetworkUnreachableException>()));
    expect(calls, <String>['POST']);
  });

  test('reconnaissance du cas', () {
    expect(isStaleConnection655(http.ClientException(_stale)), true);
    expect(isStaleConnection655(http.ClientException('Failed host lookup')), false);
  });
}
