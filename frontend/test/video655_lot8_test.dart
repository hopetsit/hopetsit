// Lot 8 — contrôle ZOE (P2 n°8, P3 n°10) : vidéo de présentation.
import 'dart:async';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/services/video655_service.dart';
import 'package:hopetsit/utils/video655.dart';

void main() {
  setUp(() => HttpOverrides.global = null); // vrai réseau LOCAL (127.0.0.1 seulement)
  test('lecteur : production = Cloudinary seulement (comme le site)', () {
    expect(okVideoUrl655('https://res.cloudinary.com/x/video/upload/a.mp4', release: true), isTrue);
    expect(okVideoUrl655('https://evil.example/a.mp4', release: true), isFalse);
    expect(okVideoUrl655('http://127.0.0.1:5655/_banc/media/a.mp4', release: true), isFalse);
    expect(okVideoUrl655('http://127.0.0.1:5655/_banc/media/a.mp4', release: false), isTrue);
    expect(okVideoUrl655('http://evil.example/a.mp4', release: false), isFalse);
    expect(PresentationVideo655.tryParse({'url': 'http://evil.example/a.mp4'}), isNull);
  });

  test('envoi : jamais d\'attente sans fin (serveur muet → « NET »)', () async {
    final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    final held = <HttpRequest>[];
    server.listen(held.add); // reçoit tout, ne répond jamais
    final dir = Directory.systemTemp.createTempSync('v655');
    final f = File('${dir.path}/a.mp4')..writeAsBytesSync(List<int>.filled(2048, 1));
    final saved = Video655Service.responseTimeout;
    Video655Service.responseTimeout = const Duration(milliseconds: 400);
    try {
      final svc = Video655Service(
          baseUrl: 'http://127.0.0.1:${server.port}/api/v1', token: () => 't');
      final sw = Stopwatch()..start();
      final r = await svc.upload(f).timeout(const Duration(seconds: 10));
      expect(r.code, 'NET');
      expect(sw.elapsed, lessThan(const Duration(seconds: 5)));
    } finally {
      Video655Service.responseTimeout = saved;
      for (final h in held) {
        unawaited(h.response.close().catchError((_) {}));
      }
      await server.close(force: true);
      dir.deleteSync(recursive: true);
    }
  });

  test('annulation : un envoi annulé s\'arrête', () async {
    final dir = Directory.systemTemp.createTempSync('v655c');
    final f = File('${dir.path}/a.mp4')..writeAsBytesSync(List<int>.filled(2048, 1));
    final c = Video655Cancel()..cancel();
    final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    server.listen((r) => r.response.close());
    try {
      final r = await Video655Service(
              baseUrl: 'http://127.0.0.1:${server.port}/api/v1', token: () => 't')
          .upload(f, cancel: c);
      expect(r.code, 'CANCELLED');
    } finally {
      await server.close(force: true);
      dir.deleteSync(recursive: true);
    }
  });
}
