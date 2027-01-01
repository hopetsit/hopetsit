// v565 — appels réseau du chat ajoutés par le build 565 (contrat §5).
//
// Le ChatRepository historique n'appartient pas au lot app-chat ; les
// nouvelles routes/champs (drapeaux, replyTo, vocal, envoi média corrigé)
// vivent donc ici, en s'appuyant sur ApiClient pour le JSON et sur `http`
// pour le multipart (le postMultipart historique impose un timeout de 30 s,
// trop court pour un upload Cloudinary via Render : c'est l'une des causes
// des envois de photos/vidéos qui échouaient).
import 'dart:convert';
import 'dart:io';

import 'package:get/get.dart';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';
import 'package:mime/mime.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_config.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/data/network/secure_token_store.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/views/chat_shared/chat_models.dart';
import 'package:hopetsit/views/chat_shared/chat_pair676.dart';

class ChatApi {
  ChatApi._();

  /// Taille max acceptée par le serveur (multer 15 Mo par fichier).
  static const int maxFileBytes = 15 * 1024 * 1024;

  /// Durée max d'un upload (photos/vidéos/vocal) — Render + Cloudinary.
  static const Duration uploadTimeout = Duration(seconds: 150);

  static ApiClient get _api => Get.find<ApiClient>();

  // ── 676 — vue « par personne » (une seule conversation entre deux personnes) ──
  /// Toujours demandée. Un serveur plus ancien, ou son interrupteur éteint, l'ignore et répond comme avant.
  static const Map<String, dynamic> par676 = <String, dynamic>{'par': 'personne'};

  static List<Map<String, dynamic>> _list676(dynamic r, String key, String what) {
    if (r == null) return <Map<String, dynamic>>[];
    final dynamic l = r is List ? r : (r is Map ? (r[key] is List ? r[key] : r['data']) : null);
    if (l is! List) throw ApiException('Unexpected response type when fetching $what.', details: r);
    return <Map<String, dynamic>>[for (final dynamic x in l) if (x is Map) Map<String, dynamic>.from(x)];
  }

  /// `GET /conversations/list`. Les paires sont enregistrées ici (ou oubliées, vue éteinte) : les lignes rendues sont
  /// celles du serveur. `grouped` = une ligne par personne, rien à regrouper dans l'app.
  static Future<({List<Map<String, dynamic>> rows, bool grouped})> list676() async {
    final dynamic r = await _api.get('/conversations/list', queryParameters: par676, requiresAuth: true);
    final List<Map<String, dynamic>> rows = _list676(r, 'conversations', 'chat list');
    final bool on = r is Map && r['par'] == 'personne';
    if (!on) {
      ChatPairs676.clear();
      return (rows: rows, grouped: false);
    }
    final Set<String> mine = <String>{if (r['myIds'] is List) for (final dynamic i in r['myIds'] as List) '$i'};
    ChatPairs676.replaceAll(<ChatPair676>[for (final Map<String, dynamic> c in rows) ?ChatPair676.tryParse(c, myIds: mine)]);
    return (rows: rows, grouped: true);
  }

  /// `GET /conversations/:id/messages` : les messages de tous les fils de la paire, dans l'ordre.
  static Future<List<Map<String, dynamic>>> messages676(String id, {required String role, required String userId}) async {
    final dynamic r = await _api.get('/conversations/$id/messages',
        queryParameters: <String, dynamic>{'role': role, 'userId': userId, ...par676}, requiresAuth: true);
    final List<Map<String, dynamic>> rows = _list676(r, 'messages', 'conversation messages');
    if (r is Map && r['par'] == 'personne') {
      final ChatPair676? p = ChatPair676.tryParse(r);
      if (p != null) ChatPairs676.put(p);
    }
    return rows;
  }

  /// `DELETE /conversations/:id` : tout l'échange avec cette personne, chez moi seulement. Un fil oublié par le serveur
  /// est redemandé une fois (sans danger).
  static Future<bool> deleteConversation676(String id) async {
    for (int i = 0; i < 2; i++) {
      final dynamic r = await _api.delete('/conversations/$id', queryParameters: par676, requiresAuth: true);
      if (r is! Map || r['deleted'] != true) return false;
      if (r['failedThreadIds'] is! List || (r['failedThreadIds'] as List).isEmpty) return true;
    }
    return false;
  }

  /// `DELETE /conversations/:id/messages/:messageId` — [threadId] = le fil DU MESSAGE.
  static Future<bool> deleteMessage676(String threadId, String messageId) async {
    final dynamic r = await _api.delete('/conversations/$threadId/messages/$messageId', queryParameters: par676, requiresAuth: true);
    return r is Map && r['deleted'] == true;
  }

  /// Partager son numéro ou son adresse ([what] : `share-phone`, `share-address`) dans la conversation [id] : part dans
  /// le fil de la demande montrée.
  static Future<void> share676(String id, String what) async {
    final dynamic r = await _api.post('/conversations/${ChatPairs676.writeOf(id)}/$what',
        body: const <String, dynamic>{}, queryParameters: par676, requiresAuth: true);
    if (r is! Map) throw ApiException('Unexpected response when sharing.', details: r);
  }

  /// `GET /app-config/chat-features` → { media, voice, reply }.
  static Future<ChatFeatureFlags> fetchFeatures() async {
    try {
      final r = await _api.get('/app-config/chat-features', requiresAuth: true);
      return ChatFeatureFlags.fromJson(r);
    } catch (e) {
      AppLogger.logError('chat-features unavailable, defaults on', error: e);
      return const ChatFeatureFlags();
    }
  }

  /// v566 — `POST /conversations/:id/read` : remet le compteur à zéro ET pose
  /// `readAt` sur les messages reçus (→ `message:read` chez l'expéditeur).
  /// Best-effort, idempotent côté serveur.
  static Future<void> markRead(String conversationId) async {
    if (conversationId.isEmpty) return;
    try {
      await _api.post('/conversations/$conversationId/read', queryParameters: par676, requiresAuth: true);
    } catch (e) {
      AppLogger.logError('chat markRead failed', error: e);
    }
  }

  /// `POST /conversations/:id/messages` avec `replyTo: { messageId }`.
  static Future<Map<String, dynamic>> sendText({
    required String conversationId,
    required String body,
    required String senderRole,
    required String senderId,
    String? replyToMessageId,
  }) async {
    final r = await _api.post(
      '/conversations/$conversationId/messages',
      body: {
        'body': body,
        'senderRole': senderRole,
        'senderId': senderId,
        if (replyToMessageId != null && replyToMessageId.isNotEmpty)
          'replyTo': {'messageId': replyToMessageId},
      },
      queryParameters: par676,
      requiresAuth: true,
    );
    return _unwrapMessage(r);
  }

  /// `POST /conversations/:id/messages/attachments` (multipart, champ
  /// `files`). `kind` = 'media' (photo/vidéo, défaut) ou 'voice' (+ duration).
  static Future<Map<String, dynamic>> sendAttachment({
    required String conversationId,
    required File file,
    required String senderRole,
    required String senderId,
    String kind = 'media',
    int? durationSeconds,
    String? body,
    String? replyToMessageId,
    List<double>? waveform,
  }) async {
    final token = SecureTokenStore.currentToken();
    if (token == null || token.isEmpty) {
      throw ApiException('Auth token not found. Please login again.',
          statusCode: 401);
    }
    final uri = Uri.parse(
      '${ApiConfig.baseUrl}/conversations/$conversationId/messages/attachments?par=personne',
    );
    final request = http.MultipartRequest('POST', uri);
    request.headers['Authorization'] = 'Bearer $token';
    request.headers['Accept'] = 'application/json';

    final mime = _mimeFor(file.path, kind);
    request.files.add(await http.MultipartFile.fromPath(
      'files',
      file.path,
      contentType: MediaType.parse(mime),
    ));
    request.fields['senderRole'] = senderRole;
    request.fields['senderId'] = senderId;
    request.fields['kind'] = kind;
    if (durationSeconds != null) {
      request.fields['duration'] = durationSeconds.toString();
    }
    // v599 — forme d'onde réelle du vocal (0..1, ≤ 64 valeurs), rendue dans
    // la bulle chez le destinataire.
    if (waveform != null && waveform.isNotEmpty) {
      request.fields['waveform'] = jsonEncode(
        waveform.take(64).map((v) => (v.clamp(0.0, 1.0) * 100).round() / 100).toList(),
      );
    }
    if (body != null && body.trim().isNotEmpty) {
      request.fields['body'] = body.trim();
    }
    if (replyToMessageId != null && replyToMessageId.isNotEmpty) {
      request.fields['replyTo'] = jsonEncode({'messageId': replyToMessageId});
    }

    AppLogger.logInfo(
      '[chat] upload $kind ${file.path.split('/').last} ($mime) → $uri',
    );
    http.Response response;
    try {
      final streamed = await request.send().timeout(uploadTimeout);
      response = await http.Response.fromStream(streamed);
    } on SocketException catch (e) {
      throw NetworkUnreachableException('No internet connection', cause: e);
    } on http.ClientException catch (e) {
      throw NetworkUnreachableException('Network request failed: ${e.message}',
          cause: e);
    }
    final decoded = _decode(response.body);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException(
        _errorMessage(decoded, response.statusCode),
        statusCode: response.statusCode,
        details: decoded,
      );
    }
    return _unwrapMessage(decoded);
  }

  /// Traduction d'un message (route racine `/translate`).
  static Future<String?> translate({
    required String text,
    required String targetLang,
  }) async {
    final r = await _api.post(
      '/translate',
      body: {'text': text, 'targetLang': targetLang},
      requiresAuth: true,
    );
    if (r is Map) {
      if (r['warning'] == 'translation_unavailable') return null;
      final t = r['translation'];
      if (t is String && t.trim().isNotEmpty) return t;
    }
    return null;
  }

  static String _mimeFor(String path, String kind) {
    final guessed = lookupMimeType(path);
    if (kind == 'voice') {
      if (guessed != null && guessed.startsWith('audio/')) return guessed;
      return path.toLowerCase().endsWith('.aac') ? 'audio/aac' : 'audio/mp4';
    }
    if (guessed != null) return guessed;
    final p = path.toLowerCase();
    if (p.endsWith('.mov')) return 'video/quicktime';
    if (p.endsWith('.mp4') || p.endsWith('.m4v')) return 'video/mp4';
    if (p.endsWith('.heic')) return 'image/heic';
    if (p.endsWith('.png')) return 'image/png';
    return 'image/jpeg';
  }

  static dynamic _decode(String body) {
    if (body.isEmpty) return null;
    try {
      return jsonDecode(body);
    } catch (_) {
      return body;
    }
  }

  static String _errorMessage(dynamic data, int status) {
    if (data is Map) {
      for (final k in const ['error', 'message', 'msg']) {
        final v = data[k];
        if (v is String && v.trim().isNotEmpty) return v;
      }
    }
    return 'Request failed ($status)';
  }

  static Map<String, dynamic> _unwrapMessage(dynamic r) {
    if (r is Map) {
      final m = Map<String, dynamic>.from(r);
      if (m['message'] is Map) return Map<String, dynamic>.from(m['message']);
      if (m['sentMessage'] is Map) {
        return Map<String, dynamic>.from(m['sentMessage']);
      }
      return m;
    }
    throw ApiException('Unexpected response when sending message.',
        details: r);
  }

  /// Code d'erreur métier (`{ code: 'FEATURE_DISABLED' }`, `CONTACTS_LOCKED`…).
  static String? errorCode(Object error) {
    if (error is! ApiException) return null;
    final d = error.details;
    if (d is Map) {
      final c = d['code'];
      if (c != null) return c.toString();
    }
    return null;
  }

  /// 676 — mon profil de ce fil est suspendu ou bloqué : le texte du serveur, tel quel. null = autre refus.
  static String? profileRefusal676(Object e) =>
      e is ApiException && errorCode(e) == 'PROFILE_NOT_ACTIVE' && e.message.trim().isNotEmpty ? e.message : null;

  /// 676 — ce que dit le serveur quand il refuse un partage (personne en pause, profil suspendu, blocage), sans code ni
  /// détail technique.
  static String refusalText676(Object e) =>
      e is ApiException && e.message.trim().isNotEmpty ? e.message.trim() : e.toString().replaceAll('ApiException:', '').trim();

  static bool isFeatureDisabled(Object e) =>
      e is ApiException &&
      e.statusCode == 403 &&
      errorCode(e) == 'FEATURE_DISABLED';

  static bool isContactsLocked(Object e) =>
      e is ApiException &&
      e.statusCode == 402 &&
      errorCode(e) == 'CONTACTS_LOCKED';

  /// 656 — le serveur précise (`offeredSubscription: true`) que la personne a
  /// déjà un abonnement en cours, mais OFFERT : la feuille « contacts
  /// verrouillés » ne lui propose alors pas « Voir les abonnements ».
  /// Champ absent (serveur plus ancien) → false : le bouton reste, comme avant.
  static bool hasOfferedSubscription656(Object e) {
    if (e is! ApiException) return false;
    final d = e.details;
    return d is Map && d['offeredSubscription'] == true;
  }

  /// 657 — seuil du verrou des contacts envoyé par le serveur dans le 402
  /// (`contactsFreeUntil`, nombre de membres en dessous duquel le partage
  /// était libre). Absent (serveur plus ancien) ou invalide → null : la
  /// feuille affiche alors une phrase sans nombre, jamais un chiffre en dur.
  static int? contactsFreeUntil657(Object e) {
    if (e is! ApiException) return null;
    final d = e.details;
    if (d is! Map) return null;
    final Object? v = d['contactsFreeUntil'];
    final int? n = v is num ? v.toInt() : int.tryParse('${v ?? ''}'.trim());
    return (n != null && n > 0) ? n : null;
  }
}
