// 655 (décision BOB, 05/12) — « fonction coupée ? » : UNE question au serveur
// par session, jamais à chaque ouverture de l'écran. Vrai serveur HTTP local.
import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/services/video655_service.dart';

void main() {
  late HttpServer server;
  var calls = 0;
  var answer = <String, dynamic>{'code': 'VIDEO_DISABLED'};
  var status = 404;

  setUp(() async {
    HttpOverrides.global = null; // vrai réseau local (pas le faux client 400 des tests)
    calls = 0;
    Video655Service.debugResetSession();
    server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    server.listen((req) async {
      if (req.uri.path.endsWith('/users/presentation-video/report')) calls++;
      req.response.statusCode = status;
      req.response.headers.contentType = ContentType.json;
      req.response.write(jsonEncode(answer));
      await req.response.close();
    });
  });
  tearDown(() async {
    await server.close(force: true);
    Video655Service.debugResetSession();
  });

  Video655Service svc() => Video655Service(baseUrl: 'http://127.0.0.1:${server.port}', token: () => 't');

  test('fonction coupée : une seule question, trois ouvertures', () async {
    answer = {'code': 'VIDEO_DISABLED', 'error': 'off'};
    status = 404;
    expect(await svc().isOff(), isTrue);
    expect(await svc().isOff(), isTrue);
    expect(await svc().isOff(), isTrue);
    expect(calls, 1);
  });

  test('fonction allumée (400 VIDEO_REPORT_INVALID) : une seule question aussi', () async {
    answer = {'code': 'VIDEO_REPORT_INVALID', 'error': 'x'};
    status = 400;
    expect(await svc().isOff(), isFalse);
    expect(await svc().isOff(), isFalse);
    expect(calls, 1);
  });

  test('serveur en panne (500) : rien n\'est mémorisé, on redemandera', () async {
    answer = {'error': 'boom'};
    status = 500;
    expect(await svc().isOff(), isFalse);
    expect(await svc().isOff(), isFalse);
    expect(calls, 2);
  });
}
