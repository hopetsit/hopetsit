// 657 — vidéos de la galerie de l'animal : envoi DIRECT au stockage.
// Contrat : `~/hopetsit-social/CONTRAT_657.md`, §2 (lu le 07/12).
//
// Avant : la vidéo passait par notre serveur (10 Mo au plus, délai de 30 s,
// aucune progression) — une vidéo d'iPhone dépasse vite, et en 4G le délai
// tombait avant la fin. Maintenant, en trois temps :
//   1. `POST /pets/:id/media/sign {kind:'video'}` → `uploadUrl`, `fields`
//      signés, `fileField`, `uploadToken`, `limits` (60 Mo, 60 s, 5 vidéos) ;
//   2. envoi du fichier DIRECTEMENT au stockage (multipart, tous les champs
//      de `fields` tels quels, sans en-tête d'autorisation), avec la
//      progression en pourcentage, une annulation possible, et un délai
//      adapté : pas de durée totale imposée, mais un arrêt si plus rien ne
//      part pendant [stallTimeout] ;
//   3. `POST /pets/:id/media/attach {uploadToken}` : le serveur vérifie le
//      fichier (taille, durée, format) et l'ajoute à l'animal. Cet appel est
//      rejouable sans doublon (contrat : `alreadyAttached`) : sur une panne
//      réseau ou une erreur 500 / 503, il est retenté [attachRetries] fois —
//      on ne fait pas renvoyer 60 Mo pour une coupure d'une seconde.
// Voie directe éteinte ou inconnue du serveur (404 `DIRECT_UPLOAD_OFF`, 404
// sans code, 405, 501) : [PetVideoLegacy657] → l'écran reprend l'ancienne
// voie (10 Mo), telle quelle.
//
// L'envoi du fichier lui-même n'est jamais relancé tout seul : un envoi raté
// est dit à l'utilisateur, qui recommence.
import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;
// ignore: depend_on_referenced_packages
import 'package:http_parser/http_parser.dart';
import 'package:mime/mime.dart';

import '../data/network/api_exception.dart';
import '../repositories/pet_repository.dart';
import '../utils/video655.dart' show videoFileDurationSec655;

enum PetVideoFail657 {
  cancelled,
  tooBig,
  tooLong,
  stalled,
  format,
  limit,
  failed,
}

class PetVideoException657 implements Exception {
  const PetVideoException657(this.kind, {this.maxMb, this.maxSec});
  final PetVideoFail657 kind;
  final int? maxMb;
  final int? maxSec;
  @override
  String toString() => 'PetVideoException657(${kind.name})';
}

/// Le serveur ne connaît pas l'envoi direct : reprendre l'ancienne voie.
class PetVideoLegacy657 implements Exception {
  const PetVideoLegacy657();
}

/// Réponse de la signature (contrat §2.1). Tolérante : `fields` peut porter
/// des nombres ; les limites sont lues dans `limits` (ou à la racine).
class PetVideoSign657 {
  const PetVideoSign657({
    required this.uploadUrl,
    required this.fields,
    required this.uploadToken,
    required this.maxBytes,
    required this.maxSeconds,
    this.fileField = 'file',
  });

  final Uri uploadUrl;
  final Map<String, String> fields;

  /// Jeton du serveur, à renvoyer tel quel à `/attach`.
  final String uploadToken;
  final int maxBytes;
  final int maxSeconds;
  final String fileField;

  static PetVideoSign657? fromJson(Object? json) {
    if (json is! Map) return null;
    final Object? root = json['data'] is Map ? json['data'] : json;
    if (root is! Map) return null;
    final url = Uri.tryParse((root['uploadUrl'] ?? '').toString());
    // Jamais d'envoi vers une adresse non chiffrée.
    if (url == null || !url.hasScheme || url.scheme != 'https') return null;
    final token = (root['uploadToken'] ?? '').toString();
    if (token.isEmpty) return null;
    final fields = <String, String>{};
    final raw = root['fields'];
    if (raw is Map) {
      raw.forEach((k, v) {
        if (v != null) fields[k.toString()] = v.toString();
      });
    }
    int n(Object? v) => v is num ? v.toInt() : int.tryParse('${v ?? ''}') ?? 0;
    final limits = root['limits'] is Map ? root['limits'] as Map : root;
    final ff = (root['fileField'] ?? '').toString();
    return PetVideoSign657(
      uploadUrl: url,
      fields: fields,
      uploadToken: token,
      maxBytes: n(limits['maxBytes']),
      maxSeconds: n(limits['maxSeconds']),
      fileField: ff.isEmpty ? 'file' : ff,
    );
  }
}

/// Bouton « Annuler » : coupe l'envoi en cours.
class PetVideoCancel657 {
  bool _cancelled = false;
  void Function()? _abort;
  bool get cancelled => _cancelled;
  void cancel() {
    if (_cancelled) return;
    _cancelled = true;
    final a = _abort;
    _abort = null;
    try {
      a?.call();
    } catch (_) {/* déjà fermé */}
  }
}

class _ProgressMultipart657 extends http.MultipartRequest {
  _ProgressMultipart657(super.method, super.url, this._onBytes);
  final void Function(int sent, int total) _onBytes;

  @override
  http.ByteStream finalize() {
    final stream = super.finalize();
    final total = contentLength;
    var sent = 0;
    return http.ByteStream(stream.transform(
      StreamTransformer<List<int>, List<int>>.fromHandlers(
        handleData: (data, sink) {
          sent += data.length;
          _onBytes(sent, total);
          sink.add(data);
        },
      ),
    ));
  }
}

int _mb(int bytes) => bytes <= 0 ? 0 : (bytes / (1024 * 1024)).floor();

class PetVideoUpload657 {
  PetVideoUpload657(this._repo, {http.Client Function()? newClient})
      : _newClient = newClient ?? http.Client.new;

  final PetRepository _repo;
  final http.Client Function() _newClient;

  /// Plus rien ne part pendant ce temps → envoi arrêté (« connexion trop
  /// lente ou coupée »). Pas de durée totale : un gros fichier en 4G peut
  /// prendre plusieurs minutes tant qu'il avance.
  static Duration stallTimeout = const Duration(seconds: 45);

  /// Tout est parti, le stockage traite la vidéo : attente de sa réponse.
  static Duration responseTimeout = const Duration(seconds: 180);

  /// `/attach` : essais en plus après une panne réseau ou une erreur 500 /
  /// 503 (appel rejouable sans doublon, contrat §2.3), et attente entre deux.
  static int attachRetries = 2;
  static Duration attachRetryDelay = const Duration(seconds: 2);

  /// Durée (s) d'un fichier vidéo, null si illisible. Remplaçable (tests).
  static Future<double?> Function(File file) durationOf =
      videoFileDurationSec655;

  /// Envoie [file] pour l'animal [petId]. Rend la réponse du rattachement
  /// (`{video, videos, …}`). [onProgress] : 0.0 → 1.0 (octets partis).
  Future<Map<String, dynamic>> send({
    required String petId,
    required File file,
    void Function(double progress)? onProgress,
    PetVideoCancel657? cancel,
  }) async {
    final int size = await file.length();
    // 1 — signature
    PetVideoSign657? sign;
    try {
      sign = PetVideoSign657.fromJson(
          await _repo.signPetMedia(petId: petId, kind: 'video'));
    } on ApiException catch (e) {
      if (_isLegacy(e)) throw const PetVideoLegacy657();
      final mapped = _fromServer(e);
      if (mapped != null) throw mapped;
      rethrow;
    }
    if (sign == null) throw const PetVideoLegacy657();
    if (cancel?.cancelled ?? false) {
      throw const PetVideoException657(PetVideoFail657.cancelled);
    }
    // Dit AVANT d'envoyer (le stockage ne refuse pas un fichier trop lourd :
    // c'est `/attach` qui le refuserait, après tout l'envoi).
    if (sign.maxBytes > 0 && size > sign.maxBytes) {
      throw PetVideoException657(PetVideoFail657.tooBig,
          maxMb: _mb(sign.maxBytes), maxSec: sign.maxSeconds);
    }
    // Raccord 1 — la durée aussi, AVANT d'envoyer (contrat §2.2) : sur
    // Android, le sélecteur de la galerie ne borne pas la durée. Lue dans le
    // fichier (mp4 / mov) ; illisible (webm…) = le serveur tranchera.
    // Tolérance du serveur : 2 s (62 s pour 60).
    if (sign.maxSeconds > 0) {
      final double? sec = await durationOf(file);
      if (sec != null && sec > sign.maxSeconds + 2) {
        throw PetVideoException657(PetVideoFail657.tooLong,
            maxMb: _mb(sign.maxBytes), maxSec: sign.maxSeconds);
      }
    }

    // 2 — envoi direct (rien à garder de la réponse du stockage)
    await _upload(sign, file, size, onProgress, cancel);

    // 3 — rattachement (c'est le serveur qui vérifie durée, taille, format)
    for (var attempt = 0;; attempt++) {
      try {
        return await _repo.attachPetMedia(
            petId: petId, uploadToken: sign.uploadToken);
      } on ApiException catch (e) {
        final s = e.statusCode ?? 0;
        if ((s == 500 || s == 503) && attempt < attachRetries) {
          await Future<void>.delayed(attachRetryDelay * (attempt + 1));
          continue;
        }
        final mapped = _fromServer(e, sign: sign);
        if (mapped != null) throw mapped;
        rethrow;
      } catch (e) {
        if (e is PetVideoException657) rethrow;
        // Panne réseau : le fichier est déjà au stockage, on retente.
        if (attempt < attachRetries) {
          await Future<void>.delayed(attachRetryDelay * (attempt + 1));
          continue;
        }
        throw const PetVideoException657(PetVideoFail657.stalled);
      }
    }
  }

  /// Le serveur ne propose pas (ou plus) la voie directe.
  static bool _isLegacy(ApiException e) {
    final d = e.details;
    final code = d is Map ? (d['code'] ?? '').toString().toUpperCase() : '';
    final s = e.statusCode;
    if (code == 'DIRECT_UPLOAD_OFF') return true;
    if (s == 405 || s == 501) return true;
    // 404 sans code = route inconnue (serveur d'avant la 657) ; un 404
    // `PET_NOT_FOUND` est une vraie erreur.
    return s == 404 && code.isEmpty;
  }

  PetVideoException657? _fromServer(ApiException e, {PetVideoSign657? sign}) {
    final d = e.details;
    final code = d is Map ? (d['code'] ?? '').toString().toUpperCase() : '';
    int? n(String k) {
      final v = d is Map ? d[k] : null;
      return v is num ? v.toInt() : int.tryParse('${v ?? ''}');
    }

    if (code == 'VIDEO_TOO_LARGE' || e.statusCode == 413) {
      final int? mb = n('maxMb') ??
          (n('maxBytes') != null ? _mb(n('maxBytes')!) : null) ??
          (sign == null ? null : _mb(sign.maxBytes));
      return PetVideoException657(PetVideoFail657.tooBig, maxMb: mb);
    }
    if (code == 'VIDEO_TOO_LONG') {
      return PetVideoException657(PetVideoFail657.tooLong,
          maxSec: n('maxSeconds') ?? n('maxSec') ?? sign?.maxSeconds);
    }
    if (code == 'NOT_A_VIDEO' ||
        code == 'FORMAT_REFUSED' ||
        code == 'VIDEO_ONLY' ||
        e.statusCode == 415) {
      return const PetVideoException657(PetVideoFail657.format);
    }
    if (code == 'VIDEO_LIMIT') {
      return const PetVideoException657(PetVideoFail657.limit);
    }
    if (code == 'FILE_NOT_FOUND' ||
        code == 'SIGNATURE_EXPIRED' ||
        code == 'INVALID_TOKEN' ||
        code == 'TOO_MANY' ||
        code == 'STORAGE_UNAVAILABLE' ||
        code == 'SERVER_ERROR') {
      return const PetVideoException657(PetVideoFail657.failed);
    }
    return null;
  }

  Future<Map<String, dynamic>> _upload(
    PetVideoSign657 sign,
    File file,
    int size,
    void Function(double progress)? onProgress,
    PetVideoCancel657? cancel,
  ) async {
    final client = _newClient();
    var stalled = false;
    Timer? stall;
    void armStall(Duration d) {
      stall?.cancel();
      stall = Timer(d, () {
        stalled = true;
        try {
          client.close();
        } catch (_) {/* déjà fermé */}
      });
    }

    cancel?._abort = () {
      stall?.cancel();
      client.close();
    };
    try {
      final req = _ProgressMultipart657('POST', sign.uploadUrl, (sent, total) {
        armStall(sent >= total ? responseTimeout : stallTimeout);
        if (onProgress != null && total > 0) {
          final p = sent / total;
          onProgress(p > 1 ? 1 : p);
        }
      });
      req.fields.addAll(sign.fields);
      final mime = lookupMimeType(file.path) ?? 'video/mp4';
      final name = file.uri.pathSegments.isEmpty
          ? 'video.mp4'
          : file.uri.pathSegments.last;
      req.files.add(http.MultipartFile(
        sign.fileField,
        file.openRead(),
        size,
        filename: name,
        contentType: MediaType.parse(mime),
      ));
      armStall(stallTimeout);
      final streamed = await client.send(req);
      armStall(responseTimeout);
      final resp = await http.Response.fromStream(streamed);
      stall?.cancel();
      Object? body;
      try {
        body = resp.body.isEmpty ? null : jsonDecode(resp.body);
      } catch (_) {
        body = null;
      }
      if (resp.statusCode < 200 || resp.statusCode >= 300) {
        final msg = (body is Map && body['error'] is Map)
            ? ((body['error'] as Map)['message'] ?? '').toString().toLowerCase()
            : '';
        if (msg.contains('too large') || resp.statusCode == 413) {
          throw PetVideoException657(PetVideoFail657.tooBig,
              maxMb: _mb(sign.maxBytes));
        }
        if (msg.contains('format') ||
            msg.contains('unsupported') ||
            resp.statusCode == 415) {
          throw const PetVideoException657(PetVideoFail657.format);
        }
        throw const PetVideoException657(PetVideoFail657.failed);
      }
      return body is Map
          ? Map<String, dynamic>.from(body)
          : <String, dynamic>{};
    } on PetVideoException657 {
      rethrow;
    } catch (_) {
      if (cancel?.cancelled ?? false) {
        throw const PetVideoException657(PetVideoFail657.cancelled);
      }
      throw PetVideoException657(
          stalled ? PetVideoFail657.stalled : PetVideoFail657.failed);
    } finally {
      stall?.cancel();
      cancel?._abort = null;
      try {
        client.close();
      } catch (_) {/* déjà fermé */}
    }
  }
}

/// Raccord 9 — réponse de `/attach` (contrat §2.3) : adresses de lecture à
/// tenir « en préparation ». `processing: true` = vidéo lourde dont la
/// version mp4 est encore en fabrication : `video.url` (= `playUrl`) répond
/// 423 quelques minutes, puis 200 sans changer d'adresse. Vide sinon.
Set<String> petVideoProcessingUrls657(Map<String, dynamic>? res) {
  if (res == null) return const <String>{};
  final Object? root = res['data'] is Map ? res['data'] : res;
  if (root is! Map || root['processing'] != true) return const <String>{};
  final Set<String> out = <String>{};
  final Object? v = root['video'];
  if (v is Map) {
    final String u = (v['url'] ?? '').toString();
    if (u.isNotEmpty) out.add(u);
  }
  final String play = (root['playUrl'] ?? '').toString();
  if (play.isNotEmpty) out.add(play);
  return out;
}
