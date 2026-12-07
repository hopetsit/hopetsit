// 655 (PAM, lot 3) — envoi / suppression / signalement de la présentation
// vidéo. Contrat : CONTRAT_VIDEO_655.md. L'envoi suit la progression et peut
// être ANNULÉ (comme le site) : flux multipart écrit à la main par
// `dart:io` HttpClient, jamais le fichier entier en mémoire.
import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'dart:math' as math;

import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_config.dart';
import 'package:hopetsit/utils/video655.dart';

/// Résultat d'un appel : `code` = 'OK' ou le code du serveur (ou 'NET',
/// 'CANCELLED', 'HTTP_statut').
class Video655Result {
  const Video655Result(this.code, {this.video, this.maxMb, this.maxSec, this.status = 0});
  final String code;
  final PresentationVideo655? video;
  final int? maxMb;
  final int? maxSec;
  final int status;
  bool get ok => code == 'OK';
}

/// Annulation d'un envoi en cours.
class Video655Cancel {
  HttpClientRequest? _req;
  bool cancelled = false;
  void cancel() {
    cancelled = true;
    try {
      _req?.abort();
    } catch (_) {/* déjà fini */}
  }
}

/// Lecture d'une réponse { error, code, maxMb, maxSec } → résultat.
Video655Result video655ResultOf(int status, String body) {
  Map<String, dynamic> j = const <String, dynamic>{};
  try {
    final dynamic d = jsonDecode(body);
    if (d is Map<String, dynamic>) j = d;
  } catch (_) {/* corps vide ou HTML */}
  if (status >= 200 && status < 300) {
    if (j['already'] == true) return Video655Result('ALREADY', status: status);
    return Video655Result('OK',
        status: status, video: PresentationVideo655.tryParse(j['presentationVideo655']));
  }
  final String code = '${j['code'] ?? ''}'.trim();
  int? n(dynamic v) => v is num ? v.round() : int.tryParse('${v ?? ''}');
  return Video655Result(code.isNotEmpty ? code : 'HTTP_$status',
      status: status, maxMb: n(j['maxMb']), maxSec: n(j['maxSec']));
}

class Video655Service {
  /// Lot 8 (contrôle ZOE P2 n°8) — jamais d'attente sans fin : connexion,
  /// chaque morceau envoyé, puis la réponse du serveur (qui stocke la vidéo
  /// après réception, d'où une marge plus large).
  static Duration connectTimeout = const Duration(seconds: 20);
  static Duration chunkTimeout = const Duration(seconds: 60);
  static Duration responseTimeout = const Duration(seconds: 180);

  Video655Service({HttpClient Function()? client, String? baseUrl, String? Function()? token})
      : _client = client ?? HttpClient.new,
        _base = baseUrl,
        _token = token;

  final HttpClient Function() _client;
  final String? _base;
  final String? Function()? _token;

  String get _baseUrl => _base ?? ApiConfig.baseUrl;
  String? get _auth {
    if (_token != null) return _token();
    try {
      return Get.find<ApiClient>().authToken;
    } catch (_) {
      return null;
    }
  }

  Future<Video655Result> _send(String method, String path,
      {Map<String, dynamic>? json}) async {
    final HttpClient c = _client()..connectionTimeout = connectTimeout;
    try {
      final HttpClientRequest req =
          await c.openUrl(method, Uri.parse('$_baseUrl$path')).timeout(connectTimeout);
      final String? t = _auth;
      if (t != null && t.isNotEmpty) req.headers.set('Authorization', 'Bearer $t');
      if (json != null) {
        req.headers.contentType = ContentType.json;
        req.write(jsonEncode(json));
      }
      final HttpClientResponse res = await req.close().timeout(const Duration(seconds: 30));
      final String body =
          await res.transform(utf8.decoder).join().timeout(const Duration(seconds: 30));
      return video655ResultOf(res.statusCode, body);
    } on SocketException {
      return const Video655Result('NET');
    } on TimeoutException {
      return const Video655Result('NET');
    } on HttpException {
      return const Video655Result('NET');
    } finally {
      c.close(force: true);
    }
  }

  /// DELETE /users/me/presentation-video.
  Future<Video655Result> delete() => _send('DELETE', '/users/me/presentation-video');

  /// POST /users/presentation-video/report.
  Future<Video655Result> report({required String role, required String userId, String reason = ''}) =>
      _send('POST', '/users/presentation-video/report',
          json: <String, dynamic>{'role': role, 'userId': userId, 'reason': reason});

  /// POST /users/me/presentation-video (multipart, champ `video`).
  /// `onProgress` reçoit 0..1 (envoi des octets).
  Future<Video655Result> upload(File file,
      {void Function(double)? onProgress, Video655Cancel? cancel}) async {
    final HttpClient c = _client()..connectionTimeout = connectTimeout;
    try {
      final int len = await file.length();
      final String name = file.uri.pathSegments.isNotEmpty ? file.uri.pathSegments.last : 'video.mp4';
      final String ext = name.contains('.') ? name.split('.').last.toLowerCase() : 'mp4';
      final String mime = ext == 'mov' ? 'video/quicktime' : (ext == 'webm' ? 'video/webm' : 'video/mp4');
      final String boundary = 'hps655${DateTime.now().microsecondsSinceEpoch}';
      final List<int> head = utf8.encode('--$boundary\r\n'
          'Content-Disposition: form-data; name="video"; filename="video.$ext"\r\n'
          'Content-Type: $mime\r\n\r\n');
      final List<int> tail = utf8.encode('\r\n--$boundary--\r\n');
      final HttpClientRequest req = await c
          .postUrl(Uri.parse('$_baseUrl/users/me/presentation-video'))
          .timeout(connectTimeout);
      cancel?._req = req;
      if (cancel?.cancelled == true) {
        req.abort();
        return const Video655Result('CANCELLED');
      }
      final String? t = _auth;
      if (t != null && t.isNotEmpty) req.headers.set('Authorization', 'Bearer $t');
      req.headers.set('Content-Type', 'multipart/form-data; boundary=$boundary');
      req.contentLength = head.length + len + tail.length;
      req.add(head);
      int sent = 0;
      await for (final List<int> chunk in file.openRead()) {
        if (cancel?.cancelled == true) return const Video655Result('CANCELLED');
        req.add(chunk);
        sent += chunk.length;
        onProgress?.call(math.min(1, sent / math.max(1, len)));
        await req.flush().timeout(chunkTimeout);
      }
      req.add(tail);
      final HttpClientResponse res = await req.close().timeout(responseTimeout);
      final String body =
          await res.transform(utf8.decoder).join().timeout(const Duration(seconds: 30));
      return video655ResultOf(res.statusCode, body);
    } catch (e) {
      if (cancel?.cancelled == true) return const Video655Result('CANCELLED');
      if (e is SocketException || e is HttpException || e is TimeoutException) {
        return const Video655Result('NET');
      }
      return const Video655Result('NET');
    } finally {
      c.close(force: true);
    }
  }

  /// La fonction est-elle coupée côté serveur ? Le profil ne le dit pas (le
  /// champ est simplement absent) : un signalement VIDE est refusé avant tout
  /// effet, par l'interrupteur d'abord (404 VIDEO_DISABLED), sinon par la
  /// validation (400 VIDEO_REPORT_INVALID). Aucun signalement n'est créé.
  ///
  /// UNE fois par session (décision BOB, 05/12) : la réponse est gardée en
  /// mémoire, jamais redemandée à chaque ouverture de l'écran. Une erreur
  /// réseau n'est pas mémorisée (on réessaiera à la prochaine ouverture).
  Future<bool> isOff() async {
    final bool? known = sessionOff655;
    if (known != null) return known;
    final Video655Result r = await _send('POST', '/users/presentation-video/report',
        json: const <String, dynamic>{});
    if (r.code == 'VIDEO_DISABLED') {
      sessionOff655 = true;
    } else if (r.code == 'VIDEO_REPORT_INVALID' || (r.status >= 400 && r.status < 500)) {
      sessionOff655 = false;
    }
    return sessionOff655 ?? false;
  }

  /// Résultat de [isOff] pour la session (null = pas encore su).
  static bool? sessionOff655;

  /// Oublie le résultat de la session (tests, déconnexion).
  @visibleForTesting
  static void debugResetSession() => sessionOff655 = null;

  /// Ma vidéo telle que je la vois (status, hiddenReason) : GET /users/me/profile.
  /// null si je n'en ai pas ; lève une erreur réseau.
  Future<({bool ok, PresentationVideo655? video})> mine() async {
    final HttpClient c = _client()..connectionTimeout = connectTimeout;
    try {
      final HttpClientRequest req =
          await c.getUrl(Uri.parse('$_baseUrl/users/me/profile')).timeout(connectTimeout);
      final String? t = _auth;
      if (t != null && t.isNotEmpty) req.headers.set('Authorization', 'Bearer $t');
      final HttpClientResponse res = await req.close().timeout(const Duration(seconds: 20));
      final String body =
          await res.transform(utf8.decoder).join().timeout(const Duration(seconds: 20));
      if (res.statusCode >= 300) return (ok: false, video: null);
      final dynamic d = jsonDecode(body);
      return (ok: true, video: PresentationVideo655.tryParse(findVideoField655(d)));
    } catch (_) {
      return (ok: false, video: null);
    } finally {
      c.close(force: true);
    }
  }
}

/// Cherche `presentationVideo655` dans la réponse du profil (racine, `user`,
/// `sitter`, `walker`, `profile`, `data`).
dynamic findVideoField655(dynamic d) {
  if (d is! Map) return null;
  if (d.containsKey('presentationVideo655')) return d['presentationVideo655'];
  for (final k in const ['user', 'sitter', 'walker', 'profile', 'data']) {
    final dynamic v = d[k];
    if (v is Map && v.containsKey('presentationVideo655')) return v['presentationVideo655'];
  }
  return null;
}
