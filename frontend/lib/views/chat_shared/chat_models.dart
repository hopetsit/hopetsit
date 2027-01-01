// v565 — modèles partagés du chat (owner + sitter/walker).
//
// Les deux contrôleurs (ChatController / SitterChatController) gardaient
// deux copies quasi identiques des classes de message et de conversation.
// Depuis le build 565 elles héritent de ces bases : les widgets de
// `views/chat_shared/` ne connaissent que ChatMessageBase /
// ChatConversationBase et fonctionnent donc à l'identique sur les deux écrans.
//
// Contrat backend (docs/v565_contracts.md §5) :
//   attachments[] = { url, resourceType: 'image'|'video'|'audio', duration,
//                     thumbnailUrl, width, height }
//   replyTo       = { messageId, body (≤120), senderRole, senderId, kind }
//   type          = 'text' | 'voice' | 'pawfollow_request' | 'phone_share' |
//                   'address_share' | …
import 'package:get/get.dart';
import 'package:hopetsit/utils/slot663.dart' show hoursText671;
import 'package:hopetsit/utils/de_nom667.dart';
import 'package:intl/intl.dart';

/// Pièce jointe typée (photo, vidéo, vocal).
class ChatAttachment {
  const ChatAttachment({
    required this.url,
    required this.resourceType,
    this.duration,
    this.thumbnailUrl,
    this.width,
    this.height,
    this.localPath,
    this.waveform,
  });

  final String url;

  /// 'image' | 'video' | 'audio'
  final String resourceType;

  /// Durée en secondes (vidéo / vocal).
  final double? duration;
  final String? thumbnailUrl;
  final int? width;
  final int? height;

  /// Chemin local pendant l'envoi optimiste (aperçu avant l'URL Cloudinary).
  final String? localPath;

  /// v599 — forme d'onde réelle d'un vocal (0..1, ≤ 64 valeurs) captée à
  /// l'enregistrement. Null pour les vocaux antérieurs.
  final List<double>? waveform;

  bool get isImage => resourceType == 'image';
  bool get isVideo => resourceType == 'video';
  bool get isAudio => resourceType == 'audio';

  /// Vignette d'une vidéo Cloudinary : l'URL vidéo avec l'extension `.jpg`
  /// renvoie la première image (transformation implicite Cloudinary).
  String get posterUrl {
    if (thumbnailUrl != null &&
        thumbnailUrl!.isNotEmpty &&
        thumbnailUrl != url) {
      return thumbnailUrl!;
    }
    if (isVideo && url.contains('res.cloudinary.com')) {
      return url.replaceAll(RegExp(r'\.[A-Za-z0-9]{2,5}$'), '.jpg');
    }
    return url;
  }
}

/// Instantané du message cité (réponse façon WhatsApp).
class ChatReplyRef {
  const ChatReplyRef({
    required this.messageId,
    required this.body,
    required this.senderRole,
    required this.senderId,
    required this.kind,
  });

  final String messageId;
  final String body;
  final String senderRole;
  final String senderId;

  /// 'text' | 'image' | 'video' | 'audio' | 'phone_share' | 'address_share'
  final String kind;

  Map<String, dynamic> toJson() => {
        'messageId': messageId,
        'body': body,
        'senderRole': senderRole,
        'senderId': senderId,
        'kind': kind,
      };
}

/// Drapeaux admin `GET /app-config/chat-features` (§5).
class ChatFeatureFlags {
  const ChatFeatureFlags({
    this.media = true,
    this.voice = true,
    this.reply = true,
  });

  final bool media;
  final bool voice;
  final bool reply;

  static ChatFeatureFlags fromJson(dynamic raw) {
    if (raw is! Map) return const ChatFeatureFlags();
    bool flag(String k) {
      final v = raw[k];
      if (v == null) return true;
      if (v is bool) return v;
      return v.toString().toLowerCase() != 'false';
    }

    return ChatFeatureFlags(
      media: flag('media'),
      voice: flag('voice'),
      reply: flag('reply'),
    );
  }
}

/// Lit `attachments` (liste de Map ou de String) → pièces typées.
List<ChatAttachment> parseChatAttachments(dynamic raw) {
  if (raw is! List) return const [];
  final out = <ChatAttachment>[];
  for (final item in raw) {
    String url = '';
    String type = 'image';
    double? duration;
    String? thumb;
    int? w;
    int? h;
    List<double>? waveform;
    if (item is String) {
      url = item;
    } else if (item is Map) {
      url = (item['url'] ??
              item['file'] ??
              item['fileUrl'] ??
              item['attachmentUrl'] ??
              '')
          .toString();
      type = (item['resourceType'] ?? item['resource_type'] ?? '')
          .toString()
          .toLowerCase();
      final d = item['duration'];
      if (d is num) duration = d.toDouble();
      if (d is String) duration = double.tryParse(d);
      final t = item['thumbnailUrl'];
      if (t is String && t.isNotEmpty) thumb = t;
      if (item['width'] is num) w = (item['width'] as num).toInt();
      if (item['height'] is num) h = (item['height'] as num).toInt();
      final wf = item['waveform'];
      if (wf is List && wf.isNotEmpty) {
        waveform = wf
            .map((v) => v is num ? v.toDouble().clamp(0.0, 1.0) : 0.0)
            .toList(growable: false);
      }
    }
    if (url.isEmpty ||
        !(url.startsWith('http://') || url.startsWith('https://'))) {
      continue;
    }
    if (type != 'image' && type != 'video' && type != 'audio') {
      type = guessResourceTypeFromUrl(url);
    }
    out.add(ChatAttachment(
      url: url,
      resourceType: type,
      waveform: waveform,
      duration: duration,
      thumbnailUrl: thumb,
      width: w,
      height: h,
    ));
  }
  return out;
}

/// Devine le type d'une URL sans `resourceType` (anciens messages).
String guessResourceTypeFromUrl(String url) {
  final u = url.toLowerCase();
  final path = u.split('?').first;
  if (RegExp(r'\.(m4a|aac|mp3|wav|ogg|opus)$').hasMatch(path)) return 'audio';
  if (RegExp(r'\.(mp4|mov|webm|m4v|3gp|avi)$').hasMatch(path)) return 'video';
  if (u.contains('/video/upload/')) return 'video';
  return 'image';
}

/// Lit `replyTo` (objet) → instantané, ou null.
ChatReplyRef? parseChatReplyTo(dynamic raw) {
  if (raw is! Map) return null;
  final id = (raw['messageId'] ?? raw['_id'] ?? raw['id'] ?? '').toString();
  if (id.isEmpty) return null;
  return ChatReplyRef(
    messageId: id,
    body: (raw['body'] ?? '').toString(),
    senderRole: (raw['senderRole'] ?? '').toString(),
    senderId: (raw['senderId'] ?? '').toString(),
    kind: (raw['kind'] ?? 'text').toString(),
  );
}

/// v566 — état d'un message ENVOYÉ, façon WhatsApp.
///   sending   : horloge (envoi en cours)
///   sent      : une coche grise (le serveur l'a)
///   delivered : deux coches grises (remis à l'appareil du destinataire)
///   read      : deux coches bleues (#34B7F1) — le destinataire l'a lu
///   failed    : l'envoi a échoué (la bulle propose déjà « réessayer »)
enum ChatReceiptStatus { sending, sent, delivered, read, failed }

/// 'sent' | 'delivered' | 'read' (champ `lastMessageStatus` de la liste).
ChatReceiptStatus? chatReceiptStatusFromString(String? raw) {
  switch ((raw ?? '').toLowerCase()) {
    case 'read':
      return ChatReceiptStatus.read;
    case 'delivered':
      return ChatReceiptStatus.delivered;
    case 'sent':
      return ChatReceiptStatus.sent;
    case 'sending':
      return ChatReceiptStatus.sending;
    default:
      return null;
  }
}

/// Lit une date ISO / epoch ms du serveur (`deliveredAt`, `readAt`) → locale.
DateTime? parseChatReceiptDate(dynamic raw) {
  if (raw == null || raw == '') return null;
  if (raw is DateTime) return raw.toLocal();
  if (raw is int) return DateTime.fromMillisecondsSinceEpoch(raw);
  return DateTime.tryParse(raw.toString())?.toLocal();
}

/// Base commune des messages — tous les getters utilisés par les widgets.
abstract class ChatMessageBase {
  ChatMessageBase({
    required this.id,
    required this.senderId,
    required this.senderName,
    required this.senderImage,
    required this.message,
    required this.timestamp,
    required this.isFromCurrentUser,
    this.attachments = const [],
    this.isDeleted = false,
    this.senderRole = '',
    this.type = 'text',
    this.metadata = const {},
    this.media = const [],
    this.replyTo,
    this.isPending = false,
    this.isFailed = false,
    this.deliveredAt,
    this.readAt,
    this.conversationId = '',
  });

  /// 676 — le VRAI fil de ce message : répondre, effacer, agir sur sa carte partent avec lui. '' = pas dit.
  final String conversationId;

  final String id;
  final String senderId;
  final String senderName;
  final String senderImage;
  final String message;
  final DateTime timestamp;
  final bool isFromCurrentUser;

  /// URLs brutes (compatibilité avec l'ancien rendu).
  final List<String> attachments;

  // v19.1.3 — soft-delete flag, backend hides body+attachments for deleted.
  final bool isDeleted;
  final String senderRole;

  /// 'text' | 'voice' | 'pawfollow_request' | 'phone_share' | 'address_share'
  final String type;
  final Map<String, dynamic> metadata;

  /// v565 — pièces typées (photo / vidéo / vocal).
  final List<ChatAttachment> media;

  /// v565 — message cité.
  final ChatReplyRef? replyTo;

  /// v565 — envoi optimiste en cours / échoué (bulle grisée, icône).
  final bool isPending;
  final bool isFailed;

  /// v566 — accusés serveur (null = pas encore remis / pas encore lu).
  final DateTime? deliveredAt;
  final DateTime? readAt;

  /// v566 — état affiché sous un message ENVOYÉ (coches façon WhatsApp).
  ChatReceiptStatus get receiptStatus {
    if (isFailed) return ChatReceiptStatus.failed;
    if (isPending) return ChatReceiptStatus.sending;
    if (readAt != null) return ChatReceiptStatus.read;
    if (deliveredAt != null) return ChatReceiptStatus.delivered;
    return ChatReceiptStatus.sent;
  }

  bool get isSystem => senderRole.toLowerCase() == 'system';

  bool get isVoice =>
      type == 'voice' || media.any((m) => m.isAudio) && media.length == 1;

  ChatAttachment? get voiceAttachment {
    for (final m in media) {
      if (m.isAudio) return m;
    }
    return null;
  }

  List<ChatAttachment> get visualMedia =>
      media.where((m) => m.isImage || m.isVideo).toList();

  /// Type « métier » du message pour la citation (§5 kind).
  String get replyKind {
    if (isPhoneShare) return 'phone_share';
    if (isAddressShare) return 'address_share';
    if (isVoice) return 'audio';
    if (media.any((m) => m.isVideo)) return 'video';
    if (media.any((m) => m.isImage) || attachments.isNotEmpty) return 'image';
    return 'text';
  }

  // v23.1.255 — messages système localisés par viewer.
  String get systemKind => (metadata['kind'] ?? '').toString();
  String get systemDisplayText {
    switch (systemKind) {
      case 'payment_confirmed':
        return 'chat_system_payment_confirmed'.tr;
      case 'rendezvous_prompt':
        return 'chat_system_rendezvous_prompt'.tr;
      case 'help_asked_669':
        return 'help669_asked'.tr.nom667('{name}', (metadata['name'] ?? '').toString());
      case 'admin_message_1912':
        return message.replaceFirst(RegExp(r'^HoPetSit : '), '');
      default:
        return message;
    }
  }

  // 663 (consolidation) — bulles de paiement : la réservation et son créneau (serveur, metadata) pour distinguer deux
  // réservations entre les mêmes comptes et ouvrir la bonne au tap.
  String get systemBookingId {
    if (systemKind != 'payment_confirmed' && systemKind != 'rendezvous_prompt') return '';
    final id = (metadata['bookingId'] ?? '').toString();
    return RegExp(r'^[a-f0-9]{24}$').hasMatch(id) ? id : '';
  }

  String get systemSlotLabel => systemBookingId.isEmpty
      ? ''
      : paymentBubbleSlot663(metadata, Get.locale?.toLanguageTag() ?? 'fr');

  bool get isPawfollowRequest => type == 'pawfollow_request';

  /// 667 — carte « Rencontre gratuite » (services/pre_meet667.dart).
  bool get isPreMeet667 => systemKind == 'pre_meet_667' && !isDeleted;

  // v449 — type 'phone_share' : le numéro est dans `body` et metadata.phone.
  bool get isPhoneShare => type == 'phone_share';
  String get phoneShareNumber {
    final m = (metadata['phone'] ?? '').toString();
    return m.isNotEmpty ? m : message;
  }

  // v23.1 part 240 — type 'address_share' : metadata { address, city, lat, lng }.
  bool get isAddressShare => type == 'address_share';
  String get addressShareAddress => (metadata['address'] ?? '').toString();
  String get addressShareCity => (metadata['city'] ?? '').toString();
  double? get addressShareLat => _num(metadata['lat']);
  double? get addressShareLng => _num(metadata['lng']);

  String get pawfollowStatus => (metadata['status'] ?? 'pending').toString();
  String get pawfollowResponderRole =>
      (metadata['responderRole'] ?? '').toString();
  String get pawfollowRequesterRole =>
      (metadata['requesterRole'] ?? '').toString();
  String get pawfollowPetName => (metadata['petName'] ?? '').toString();
  String get pawfollowPetPhoto => (metadata['petPhoto'] ?? '').toString();
  DateTime? get pawfollowStartAt => _date(metadata['startAt']);
  DateTime? get pawfollowEndAt => _date(metadata['endAt']);
  double? get pawfollowLastLat => _num(metadata['lastLat']);
  double? get pawfollowLastLng => _num(metadata['lastLng']);
  String get pawfollowServiceType =>
      (metadata['serviceType'] ?? '').toString();
  String get pawfollowBookingId => (metadata['bookingId'] ?? '').toString();

  /// v566 — échéance de la demande (au-delà : « Expirée », plus de boutons).
  DateTime? get pawfollowExpiresAt => _date(metadata['expiresAt']);

  static double? _num(dynamic raw) {
    if (raw is num) return raw.toDouble();
    if (raw is String) return double.tryParse(raw);
    return null;
  }

  static DateTime? _date(dynamic raw) {
    if (raw == null || raw == '') return null;
    return DateTime.tryParse(raw.toString());
  }
}

/// Base commune des conversations (liste).
abstract class ChatConversationBase {
  ChatConversationBase({
    required this.id,
    required this.contactName,
    required this.contactImage,
    required this.lastMessage,
    required this.lastMessageTime,
    required this.isOnline,
    required this.unreadCount,
    this.contactId = '',
    this.contactRole = '',
    this.lastSeenAt,
    this.lastMessageMine = false,
    this.lastMessageStatus,
  });

  final String id;
  final String contactName;
  final String contactImage;
  final String lastMessage;
  final DateTime lastMessageTime;
  final bool isOnline;
  final int unreadCount;

  /// v565 — identité du correspondant pour la présence (`presence:update`).
  final String contactId;
  final String contactRole;
  final DateTime? lastSeenAt;

  /// v566 — le dernier message est le mien → coches devant l'aperçu.
  final bool lastMessageMine;
  final ChatReceiptStatus? lastMessageStatus;
}

/// Aperçu lisible d'un message pour la liste et les citations.
/// 670 — aperçu « 🛟 Tom a demandé l'aide… » : écrit par le serveur dans la langue de celui qui demande, relu ici dans
/// celle du lecteur. Tout autre texte passe inchangé. Pure, testée avec les 9 phrases du serveur.
final RegExp _helpPreview670 = RegExp(
    r'^🛟 (.+?)(?: a demandé l’aide de HoPetSit| asked HoPetSit for help| ha pedido ayuda a HoPetSit| hat HoPetSit um Hilfe| ha chiesto aiuto a HoPetSit| pediu ajuda à HoPetSit|님이 HoPetSit에|さんがHoPetSitに| prosi HoPetSit o pomoc)');
String chatPreviewText670(String raw) {
  final RegExpMatch? m = _helpPreview670.firstMatch(raw);
  return m == null ? raw : '🛟 ${'help669_asked'.tr.nom667('{name}', m.group(1)!)}';
}

String chatPreviewForKind(String kind, String body) {
  switch (kind) {
    case 'audio':
    case 'voice':
      return 'cs_kind_voice'.tr;
    case 'image':
      return 'cs_kind_photo'.tr;
    case 'video':
      return 'cs_kind_video'.tr;
    case 'phone_share':
      return 'cs_kind_phone'.tr;
    case 'address_share':
      return 'cs_kind_address'.tr;
    case 'pre_meet_667':
      return 'meet667_eyebrow'.tr;
    case 'handover_code': // 672 — jamais le code dans l'aperçu
      return 'send672_preview'.tr;
    default:
      return body.trim().isNotEmpty ? body.trim() : 'cs_kind_attachment'.tr;
  }
}


/// 663 (consolidation) — « sam. 20 déc. · 20:00 » depuis le metadata d'une bulle de paiement (serviceDay, timeSlot,
/// sinon startDate lue dans l'heure du téléphone). '' si rien de sûr à afficher. Pure, testée (test/push663_test.dart).
String paymentBubbleSlot663(Map<String, dynamic> md, String locale) {
  DateTime? day;
  final sd = (md['serviceDay'] ?? '').toString();
  if (RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(sd)) {
    day = DateTime.tryParse(sd);
  } else {
    final st = DateTime.tryParse((md['startDate'] ?? '').toString());
    if (st != null) day = st.toLocal();
  }
  if (day == null) return '';
  String dayText;
  try {
    dayText = DateFormat.MMMEd(locale).format(day);
  } catch (_) {
    dayText = DateFormat('d/M').format(day);
  }
  // ZOE 663 — le serveur écrit aussi « 7:45 PM » : sans lire AM / PM, 19 h 45 s'affichait « 07:45 ».
  final m = RegExp(r'^(\d{1,2})[:hH](\d{2})?\s*([AaPp])?').firstMatch((md['timeSlot'] ?? '').toString().trim());
  if (m == null) return dayText;
  int? h = int.tryParse(m.group(1) ?? '');
  final mm = int.tryParse(m.group(2) ?? '0') ?? 0;
  final ap = (m.group(3) ?? '').toLowerCase();
  if (h != null && ap == 'p' && h < 12) h += 12;
  if (h != null && ap == 'a' && h == 12) h = 0;
  if (h == null || h > 23 || mm > 59) return dayText;
  return '$dayText · ${hoursText671('$h:${mm.toString().padLeft(2, '0')}', '', locale.split(RegExp('[-_]')).first)}'; // 671 (X28) — « 10 h »
}
