// v565 — « session de chat » : l'interface que les widgets partagés
// (views/chat_shared/*) attendent d'un contrôleur, et le mixin qui porte
// toute la logique NOUVELLE du build 565 (drapeaux admin, réponse à un
// message, envoi photo/vidéo réparé, message vocal, présence en ligne,
// traduction) — une seule implémentation pour ChatController (owner) et
// SitterChatController (sitter/walker).
import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/notifications_controller.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/services/socket_service.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/chat_shared/chat_api.dart';
import 'package:hopetsit/views/chat_shared/chat_models.dart';
import 'package:hopetsit/views/chat_shared/chat_open0812.dart';
import 'package:hopetsit/views/chat_shared/chat_pair676.dart';
import 'package:hopetsit/views/chat_shared/chat_refusal668.dart';
import 'package:hopetsit/views/chat_shared/photo_spam668.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:image_picker/image_picker.dart';

/// Ce que les écrans partagés lisent / appellent sur un contrôleur de chat.
abstract class ChatSession {
  RxList<ChatMessageBase> get messagesRx;
  RxList<ChatConversationBase> get conversationsRx;
  RxBool get isLoading;
  RxBool get isMessagesLoading;
  RxString get errorMessage;
  RxString get currentChatId;
  RxBool get isPaymentRequired;
  RxBool get isChatLocked;
  Rx<ChatFeatureFlags> get features;
  Rxn<ChatMessageBase> get replyTarget;
  RxBool get autoTranslate;
  RxBool get peerOnline;
  Rxn<DateTime> get peerLastSeen;
  RxMap<String, String> get translations;
  RxSet<String> get translating;
  TextEditingController get messageController;
  String get myRole;
  String get currentUserId;

  Future<void> sendMessage();
  Future<void> sendMediaFiles(List<File> files);
  /// v599 — `waveform` = forme d'onde captée à l'enregistrement (0..1).
  Future<void> sendVoice(File file, int durationSeconds,
      [List<double>? waveform]);
  Future<void> retryFailed(String messageId);
  Future<bool> deleteMessage(String messageId);
  Future<bool> deleteConversation(String conversationId);
  Future<void> loadChatMessages(
    String chatId, {
    String? contactName,
    String? contactImage,
  });
  Future<void> reloadConversations();
  Future<void> loadFeatures();
  void setReply(ChatMessageBase? message);
  Future<void> pickPhotos();
  Future<void> pickVideo();
  Future<void> takePhoto();
  Future<void> ensureTranslated(ChatMessageBase message);
  void syncPeerPresence(String chatId);
  String formatTime(DateTime dateTime);

  /// v566 — bouton « Nouvelle conversation » : pilule (true) quand la liste
  /// est en haut ou à l'arrêt, rond (false) pendant le défilement.
  ValueNotifier<bool> get newChatExpanded;

  /// v569 — id de la DERNIÈRE conversation supprimée, qu'elle l'ait été ici
  /// ou sur un autre de mes appareils (socket `conversation:deleted`).
  /// L'écran de discussion ouvert sur cette conversation se referme tout seul.
  RxString get deletedConversationId;

  /// v566 — l'écran de discussion signale qu'il est affiché / masqué : une
  /// conversation À L'ÉCRAN marque les messages reçus comme LUS, sinon ils
  /// sont seulement « remis ». `markRead` = appeler `/read` tout de suite
  /// (retour au premier plan).
  void setChatVisible(String conversationId, bool visible,
      {bool markRead = false});
}

/// 676 — entre dans une conversation du direct (ou en sort) : UN seul appel, le serveur ouvre ou ferme les salles de tous
/// ses fils (`par`). Un serveur plus ancien ignore `par` et fait comme avant.
void room676(SocketService s, String conversationId, {required bool join}) {
  final io = s.socket;
  if (io == null || !s.isConnected) {
    join ? s.joinConversation(conversationId) : s.leaveConversation(conversationId);
    return;
  }
  final Map<String, dynamic> body = <String, dynamic>{'conversationId': conversationId, ...ChatApi.par676};
  if (join) {
    final GetStorage box = GetStorage();
    final String? role = box.read<String>(StorageKeys.userRole);
    final String? me = box.read<Map<String, dynamic>>(StorageKeys.userProfile)?['id']?.toString();
    if (role != null) body['role'] = role;
    if (me != null) body['userId'] = me;
  }
  io.emit(join ? 'conversation:join' : 'conversation:leave', body);
}

/// Logique commune (build 565). Le contrôleur fournit les fabriques de ses
/// propres types (M / C) ; le mixin fait le reste.
mixin ChatSessionMixin<M extends ChatMessageBase,
    C extends ChatConversationBase> on GetxController implements ChatSession {
  // ── à fournir par le contrôleur ──────────────────────────────────────────
  RxList<M> get currentChatMessages;
  RxList<C> get conversations;

  /// Construit un message local (optimiste) du type du contrôleur.
  M buildLocalMessage({
    required String id,
    required String body,
    required String type,
    List<ChatAttachment> media,
    ChatReplyRef? replyTo,
    bool isPending,
    bool isFailed,
    String conversationId,
  });

  /// 676 — copie d'une ligne avec son compteur.
  C withUnread676(C c, int unread);

  /// Mappe la réponse serveur (déjà déballée) vers le type du contrôleur.
  M mapServerMessage(Map<String, dynamic> raw);

  /// Copie avec statut.
  M withStatus(M m, {bool? isPending, bool? isFailed});

  /// Copie d'une conversation avec la présence mise à jour.
  C withPresence(C c, {required bool isOnline, DateTime? lastSeenAt});

  /// Met à jour l'aperçu « dernier message » de la conversation ouverte.
  void updateLastMessagePreview(String preview);

  /// v566 — copie avec accusés (null = on garde l'existant).
  M withReceipts(M m, {DateTime? deliveredAt, DateTime? readAt});

  /// v566 — copie d'une conversation avec le statut de son dernier message.
  C withLastReceipt(
    C c, {
    required bool mine,
    required ChatReceiptStatus status,
  });

  // ── état partagé ─────────────────────────────────────────────────────────
  @override
  RxList<ChatMessageBase> get messagesRx => currentChatMessages;
  @override
  RxList<ChatConversationBase> get conversationsRx => conversations;

  @override
  final Rx<ChatFeatureFlags> features = const ChatFeatureFlags().obs;
  @override
  final Rxn<ChatMessageBase> replyTarget = Rxn<ChatMessageBase>();
  @override
  final RxBool autoTranslate = false.obs;
  @override
  final RxBool peerOnline = false.obs;
  @override
  final Rxn<DateTime> peerLastSeen = Rxn<DateTime>();
  @override
  final RxMap<String, String> translations = <String, String>{}.obs;
  @override
  final RxSet<String> translating = <String>{}.obs;

  @override
  final ValueNotifier<bool> newChatExpanded = ValueNotifier<bool>(true);

  @override
  final RxString deletedConversationId = ''.obs;

  final ImagePicker _mediaPicker = ImagePicker();

  /// Fichiers en attente / échoués, pour « réessayer ».
  final Map<String, _PendingUpload> _pendingUploads = {};

  // ── 676 — une seule conversation entre deux personnes ────────────────────
  /// Les fils de la conversation ouverte ; null = vue par personne éteinte : tout se passe comme avant.
  ChatPair676? get pair676 => ChatPairs676.of(currentChatId.value);

  /// Ce fil appartient-il à la conversation ouverte ?
  bool inOpen676(String conversationId) => ChatPairs676.same(conversationId, currentChatId.value);

  /// Le VRAI fil où part une action : celui du message [m] (réponse, effacement), sinon celui de la demande montrée.
  String threadFor676([ChatMessageBase? m]) {
    final ChatPair676? p = pair676;
    if (p == null) return currentChatId.value;
    final String own = m?.conversationId ?? '';
    return p.holds(own) ? p.canonical(own) : p.writeId;
  }

  /// Ce message est-il de moi ? Le serveur le dit ; sinon l'un de mes profils ([userId] = celui qui est connecté).
  bool isMine676(Map<String, dynamic> raw, Map<String, dynamic> outer, String conversationId, String userId) {
    final String sender = (raw['senderId'] ?? outer['senderId'] ?? '').toString();
    final ChatPair676? p = ChatPairs676.of(conversationId);
    if (p == null) return sender.isNotEmpty && sender == userId;
    final dynamic flag = raw['mine'] ?? outer['mine'];
    return flag is bool ? flag : (sender.isNotEmpty && (sender == userId || p.myIds.contains(sender)));
  }

  /// Un message est arrivé dans un fil inconnu (première réservation dans l'autre sens) et la liste vient d'être relue :
  /// si c'est la personne dont la conversation est ouverte, son nouveau fil rejoint l'écran.
  Future<void> adopt676(String conversationId) async {
    final String open = currentChatId.value;
    if (open.isEmpty || conversationId == open || _visibleChatId.isEmpty) return;
    if (ChatPairs676.of(open) == null || !inOpen676(conversationId)) return;
    await loadChatMessages(open);
  }

  // ── drapeaux admin ───────────────────────────────────────────────────────
  @override
  Future<void> loadFeatures() async {
    features.value = await ChatApi.fetchFeatures();
  }

  // ── réponse à un message ─────────────────────────────────────────────────
  @override
  void setReply(ChatMessageBase? message) {
    if (message != null && !features.value.reply) return;
    if (message != null && (message.isDeleted || message.isSystem)) return;
    replyTarget.value = message;
  }

  ChatReplyRef? snapshotReply() {
    final t = replyTarget.value;
    if (t == null) return null;
    final body = t.isVoice || t.visualMedia.isNotEmpty || t.isPhoneShare ||
            t.isAddressShare
        ? chatPreviewForKind(t.replyKind, t.message)
        : t.message;
    return ChatReplyRef(
      messageId: t.id,
      body: body.length > 120 ? body.substring(0, 120) : body,
      senderRole: t.senderRole,
      senderId: t.senderId,
      kind: t.replyKind,
    );
  }

  // ── envoi photo / vidéo (kind=media) ─────────────────────────────────────
  @override
  Future<void> pickPhotos() async {
    try {
      final picked = await _mediaPicker.pickMultiImage(
        imageQuality: 82,
        maxWidth: 1800,
        limit: 5,
      );
      if (picked.isEmpty) return;
      await sendMediaFiles(picked.map((x) => File(x.path)).toList());
    } catch (e) {
      AppLogger.logError('pickPhotos failed', error: e);
    }
  }

  @override
  Future<void> takePhoto() async {
    try {
      final x = await _mediaPicker.pickImage(
        source: ImageSource.camera,
        imageQuality: 82,
        maxWidth: 1800,
      );
      if (x == null) return;
      await sendMediaFiles([File(x.path)]);
    } catch (e) {
      AppLogger.logError('takePhoto failed', error: e);
    }
  }

  @override
  Future<void> pickVideo() async {
    try {
      final x = await _mediaPicker.pickVideo(
        source: ImageSource.gallery,
        maxDuration: const Duration(seconds: 60),
      );
      if (x == null) return;
      await sendMediaFiles([File(x.path)]);
    } catch (e) {
      AppLogger.logError('pickVideo failed', error: e);
    }
  }

  static String _mediaType(File file) =>
      guessResourceTypeFromUrl('https://x/${file.path}') == 'video'
          ? 'video'
          : 'image';

  // ── 668 — rappel « les mêmes photos à tout le monde » ────────────────────
  /// Le propriétaire de ce fil, vu d'un gardien ou promeneur (son id, sinon
  /// celui du fil) ; null = la règle ne s'applique pas.
  String? _spamOwner668(String chatId) {
    if (myRole != 'sitter' && myRole != 'walker') return null;
    for (final c in conversations) {
      if (!ChatPairs676.same(c.id, chatId)) continue;
      final role = c.contactRole.trim().toLowerCase();
      if (role.isNotEmpty && role != 'owner') return null;
      if (c.contactId.isNotEmpty) return c.contactId;
    }
    return chatId;
  }

  bool get _peerWrote668 => currentChatMessages
      .any((m) => !m.isFromCurrentUser && !m.isSystem);

  /// Il a répondu (dernier message de la liste), ou nous avons une
  /// réservation payée ensemble.
  bool _spamSettled668(String owner) =>
      PhotoSpam668.paidWith(owner) ||
      conversations.any((c) =>
          (c.contactId == owner || c.id == owner || (ChatPairs676.of(c.id)?.threads.any((t) => t.otherId == owner) ?? false)) && !c.lastMessageMine);

  Future<bool> _maySendPhotos668(String chatId, int photos) async {
    final owner = _spamOwner668(chatId);
    if (owner == null || photos == 0) return true;
    // Fil pas encore lu : on ne sait pas s'il a répondu, donc pas de rappel.
    if (isMessagesLoading.value) return true;
    if (_peerWrote668) {
      await PhotoSpam668.forget(owner);
      return true;
    }
    return PhotoSpam668.maySend(
      owner: owner,
      photos: photos,
      settled: (o) => o == owner
          ? PhotoSpam668.paidWith(o)
          : _spamSettled668(o),
    );
  }

  @override
  Future<void> sendMediaFiles(List<File> files) async {
    if (currentChatId.value.isEmpty) return;
    if (!features.value.media) {
      CustomSnackbar.showWarning(
        title: 'common_error'.tr,
        message: 'cs_feature_disabled'.tr,
      );
      return;
    }
    final chatId = currentChatId.value;
    final photos = files.where((f) => _mediaType(f) == 'image').length;
    if (!await _maySendPhotos668(chatId, photos)) return;
    if (currentChatId.value != chatId) return; // fil changé entre-temps
    final String thread = threadFor676(replyTarget.value);
    final reply = snapshotReply();
    replyTarget.value = null;
    // Un message par fichier : requêtes courtes (Render + Cloudinary), bulle
    // individuelle, réessai unitaire — et jamais plus que la limite serveur.
    for (final file in files) {
      int size = 0;
      try {
        size = await file.length();
      } catch (_) {/* fichier inaccessible → l'upload échouera proprement */}
      if (size > ChatApi.maxFileBytes) {
        CustomSnackbar.showWarning(
          title: 'common_error'.tr,
          message: 'cs_file_too_big'.tr,
        );
        continue;
      }
      final type = _mediaType(file);
      final tempId = 'tmp_${DateTime.now().microsecondsSinceEpoch}';
      final local = buildLocalMessage(
        id: tempId,
        body: '',
        type: 'text',
        media: [
          ChatAttachment(
            url: 'https://local/${file.path.split('/').last}',
            resourceType: type,
            localPath: file.path,
          ),
        ],
        replyTo: reply,
        isPending: true,
        isFailed: false,
        conversationId: thread,
      );
      currentChatMessages.add(local);
      _pendingUploads[tempId] = _PendingUpload(
        threadId: thread,
        openId: chatId,
        file: file,
        kind: 'media',
        replyToId: reply?.messageId,
        listRowBefore: _openConversation(),
      );
      updateLastMessagePreview(chatPreviewForKind(type, ''));
      // 668 — compte bloqué : la session se ferme, rien d'autre ne part.
      if (await _upload(tempId) == ChatRefusal668.accountBlocked) return;
    }
  }

  // ── message vocal (kind=voice) ───────────────────────────────────────────
  @override
  Future<void> sendVoice(File file, int durationSeconds,
      [List<double>? waveform]) async {
    if (currentChatId.value.isEmpty) return;
    if (!features.value.voice) {
      CustomSnackbar.showWarning(
        title: 'common_error'.tr,
        message: 'cs_feature_disabled'.tr,
      );
      return;
    }
    final String thread = threadFor676(replyTarget.value);
    final reply = snapshotReply();
    replyTarget.value = null;
    final tempId = 'tmp_${DateTime.now().microsecondsSinceEpoch}';
    final local = buildLocalMessage(
      id: tempId,
      body: '',
      type: 'voice',
      media: [
        ChatAttachment(
          url: 'https://local/${file.path.split('/').last}',
          resourceType: 'audio',
          duration: durationSeconds.toDouble(),
          localPath: file.path,
          waveform: waveform,
        ),
      ],
      replyTo: reply,
      isPending: true,
      isFailed: false,
      conversationId: thread,
    );
    currentChatMessages.add(local);
    _pendingUploads[tempId] = _PendingUpload(
      threadId: thread,
      openId: currentChatId.value,
      file: file,
      kind: 'voice',
      duration: durationSeconds,
      waveform: waveform,
      replyToId: reply?.messageId,
    );
    updateLastMessagePreview(chatPreviewForKind('audio', ''));
    await _upload(tempId);
  }

  @override
  Future<void> retryFailed(String messageId) async {
    if (!_pendingUploads.containsKey(messageId)) return;
    final idx = currentChatMessages.indexWhere((m) => m.id == messageId);
    if (idx >= 0) {
      currentChatMessages[idx] =
          withStatus(currentChatMessages[idx], isPending: true, isFailed: false);
    }
    await _upload(messageId);
  }

  /// 668 — une photo est partie vers quelqu'un qui n'a pas répondu. Une panne
  /// du compteur ne fait jamais passer la photo pour « non envoyée ».
  Future<void> _countPhoto668(String chatId) async {
    try {
      final owner = _spamOwner668(chatId);
      if (owner == null) return;
      if (currentChatId.value == chatId && _peerWrote668) return;
      await PhotoSpam668.recordSent(owner);
    } catch (e) {
      AppLogger.logError('compteur photos 668 échoué', error: e);
    }
  }

  /// 668 — photo refusée : la bulle part (ni « en cours », ni « réessayer »)
  /// et la ligne de la liste reprend son dernier message.
  void _dropRefused668(String tempId, _PendingUpload p) {
    _pendingUploads.remove(tempId);
    currentChatMessages.removeWhere((m) => m.id == tempId);
    final before = p.listRowBefore;
    if (before is! C) return;
    final i = conversations.indexWhere((c) => c.id == before.id);
    if (i >= 0 && conversations[i].lastMessageMine) conversations[i] = before;
  }

  /// Renvoie le refus du serveur (668), sinon null.
  Future<ChatRefusal668?> _upload(String tempId) async {
    final p = _pendingUploads[tempId];
    if (p == null) return null;
    final chatId = p.openId;
    try {
      // 676 — le fil choisi AU MOMENT de l'envoi : ni la personne ni la réservation ne changent en route (réessai compris).
      final raw = await ChatApi.sendAttachment(
        conversationId: p.threadId,
        file: p.file,
        senderRole: myRole,
        senderId: currentUserId,
        kind: p.kind,
        durationSeconds: p.duration,
        waveform: p.waveform,
        replyToMessageId: p.replyToId,
      );
      _pendingUploads.remove(tempId);
      if (p.kind == 'media' && _mediaType(p.file) == 'image') {
        await _countPhoto668(chatId);
      }
      final idx = currentChatMessages.indexWhere((m) => m.id == tempId);
      M? mapped;
      try {
        mapped = mapServerMessage(raw);
      } catch (e) {
        AppLogger.logError('map uploaded message failed', error: e);
      }
      if (idx < 0) return null;
      if (mapped != null && mapped.media.isNotEmpty) {
        currentChatMessages[idx] = applyCachedReceipts(mapped);
      } else {
        // Réponse illisible : on garde la bulle locale mais plus « en cours ».
        currentChatMessages[idx] =
            withStatus(currentChatMessages[idx], isPending: false);
      }
    } catch (e) {
      AppLogger.logError('chat upload failed', error: e);
      // 668 — AVANT `isBlocked` : « Account blocked » contient « blocked » et
      // s'affichait comme « l'un de vous a bloqué l'autre ».
      final refusal = chatRefusalOf668(e);
      if (refusal != null) {
        _dropRefused668(tempId, p);
        final text = (e as ApiException).message;
        if (refusal == ChatRefusal668.accountBlocked) {
          await leaveBlocked668(text);
        } else {
          await showPhotoRefused668(text);
        }
        return refusal;
      }
      final idx = currentChatMessages.indexWhere((m) => m.id == tempId);
      if (idx >= 0) {
        currentChatMessages[idx] = withStatus(
          currentChatMessages[idx],
          isPending: false,
          isFailed: true,
        );
      }
      if (ChatApi.isFeatureDisabled(e)) {
        // Le drapeau a changé côté admin pendant la session : on cache le
        // bouton et on retire la bulle (rien ne partira).
        final f = features.value;
        features.value = p.kind == 'voice'
            ? ChatFeatureFlags(media: f.media, voice: false, reply: f.reply)
            : ChatFeatureFlags(media: false, voice: f.voice, reply: f.reply);
        _pendingUploads.remove(tempId);
        currentChatMessages.removeWhere((m) => m.id == tempId);
        CustomSnackbar.showWarning(
          title: 'common_error'.tr,
          message: 'cs_feature_disabled'.tr,
        );
        return null;
      }
      // 667 — l'un des deux a bloqué l'autre : message clair dans la langue de
      // la personne (avant : « [403] Messaging is disabled… » en anglais).
      if (ChatOpen0812.isBlocked(e)) {
        CustomSnackbar.showWarning(
          title: 'cs_send_failed_title'.tr,
          message: 'c0812_blocked_user'.tr,
        );
        return null;
      }
      final msg = ChatApi.profileRefusal676(e) ?? (e is ApiException
          ? '[${e.statusCode ?? '?'}] ${e.message}'
          : (e is NetworkUnreachableException
              ? 'cs_send_failed_body'.tr
              : e.toString()));
      CustomSnackbar.showError(
        title: 'cs_send_failed_title'.tr,
        message: msg.length > 200 ? msg.substring(0, 200) : msg,
      );
    }
    return null;
  }

  // ── accusés de réception / lecture (v566) ────────────────────────────────
  // Serveur → expéditeur :
  //   message:delivered { conversationId, messageId, messageIds, deliveredAt }
  //   message:read      { conversationId, readerId, readAt, messageIds }
  // Les bulles se mettent à jour SANS recharger la conversation.

  /// Conversation réellement affichée (≠ currentChatId, jamais remis à zéro
  /// quand on revient à la liste).
  String _visibleChatId = '';
  Timer? _readDebounce;

  /// Accusés arrivés avant que le message n'ait son id serveur (course entre
  /// la réponse du POST et l'événement socket). Petit cache borné.
  final Map<String, _CachedReceipt> _receiptCache = {};

  @override
  void setChatVisible(String conversationId, bool visible,
      {bool markRead = false}) {
    try {
      if (visible) {
        _visibleChatId = conversationId;
        SocketService.visibleConversationId = conversationId;
        ChatPairs676.openId = conversationId;
        // 612 — de retour à l'écran (ou au premier plan) : on rentre dans la
        // salle du fil, quittée en le masquant.
        _room612(conversationId, join: true);
        if (markRead) _scheduleRead(conversationId);
      } else {
        // 668 — en quittant le fil : s'il a répondu, il ne compte plus pour
        // le rappel « les mêmes photos à tout le monde ».
        if (currentChatId.value == conversationId && _peerWrote668) {
          final owner = _spamOwner668(conversationId);
          if (owner != null) unawaited(PhotoSpam668.forget(owner));
        }
        if (_visibleChatId == conversationId) {
          _visibleChatId = '';
          if (SocketService.visibleConversationId == conversationId) {
            SocketService.visibleConversationId = '';
          }
          if (ChatPairs676.openId == conversationId) ChatPairs676.openId = '';
          _readDebounce?.cancel();
        }
        // 612 (ZOE, 05/10) — MESURÉ : l'app ne quittait JAMAIS la salle du fil
        // en revenant à la liste ou à un autre onglet. Le serveur croyait donc
        // le fil « ouvert à l'écran » et ne faisait plus sonner le téléphone
        // pour ses messages. Écran masqué (retour, autre onglet, app en
        // arrière-plan) = on quitte la salle ; les messages continuent
        // d'arriver par la salle de la personne (pastille, liste).
        if (!ChatPairs676.same(_visibleChatId, conversationId)) {
          _room612(conversationId, join: false);
        }
      }
    } catch (e) {
      AppLogger.logError('setChatVisible failed', error: e);
    }
  }

  /// 612 — entre dans / quitte la salle temps réel d'un fil. Jamais bloquant.
  void _room612(String conversationId, {required bool join}) {
    if (conversationId.isEmpty) return;
    try {
      if (!Get.isRegistered<SocketService>()) return;
      final s = Get.find<SocketService>();
      room676(s, conversationId, join: join);
    } catch (e) {
      AppLogger.logError('chat room 612 failed', error: e);
    }
  }

  /// Un message de l'autre partie arrive dans la conversation ouverte.
  void onIncomingMessageWhileOpen(String conversationId) {
    if (conversationId.isEmpty || !ChatPairs676.same(_visibleChatId, conversationId)) return;
    _scheduleRead(_visibleChatId);
  }

  void _scheduleRead(String conversationId) {
    _readDebounce?.cancel();
    _readDebounce = Timer(const Duration(milliseconds: 350), () {
      if (_visibleChatId != conversationId) return;
      ChatApi.markRead(conversationId);
    });
  }

  /// Rejoue un accusé mis en cache sur un message fraîchement identifié.
  M applyCachedReceipts(M m) {
    final c = _receiptCache.remove(m.id);
    if (c == null) return m;
    return withReceipts(m, deliveredAt: c.deliveredAt, readAt: c.readAt);
  }

  void _cacheReceipt(String id, {DateTime? deliveredAt, DateTime? readAt}) {
    if (id.isEmpty) return;
    if (_receiptCache.length > 60) {
      _receiptCache.remove(_receiptCache.keys.first);
    }
    final old = _receiptCache[id];
    _receiptCache[id] = _CachedReceipt(
      deliveredAt: deliveredAt ?? old?.deliveredAt,
      readAt: readAt ?? old?.readAt,
    );
  }

  /// Handler socket unique (réf. stable) pour les deux événements.
  void handleReceiptEvent(String event, Map<String, dynamic> data) {
    try {
      final conversationId = (data['conversationId'] ?? '').toString();
      if (conversationId.isEmpty) return;
      final isRead = event == 'message:read';
      final at = parseChatReceiptDate(isRead ? data['readAt'] : data['deliveredAt']) ??
          DateTime.now();
      final ids = <String>{};
      final rawIds = data['messageIds'];
      if (rawIds is List) {
        for (final v in rawIds) {
          if (v != null) ids.add(v.toString());
        }
      }
      final single = data['messageId'];
      if (single != null && single.toString().isNotEmpty) {
        ids.add(single.toString());
      }

      // 1) Bulles de la conversation ouverte.
      if (inOpen676(conversationId)) {
        // 676 — « lu » vaut pour SON fil : lire la réservation d'aujourd'hui ne dit rien des messages de l'autre.
        final ChatPair676? pair = pair676;
        bool sameThread(M m) => pair == null || m.conversationId.isEmpty || pair.canonical(m.conversationId) == pair.canonical(conversationId);
        final known = <String>{};
        var touched = false;
        for (var i = 0; i < currentChatMessages.length; i++) {
          final m = currentChatMessages[i];
          known.add(m.id);
          if (!m.isFromCurrentUser || m.isSystem || !sameThread(m)) continue;
          if (isRead) {
            // « Lu » = pointeur : tout ce que j'ai envoyé avant `readAt`.
            final hit = ids.contains(m.id) ||
                (!m.isPending && !m.isFailed && !m.timestamp.isAfter(at));
            if (hit && m.readAt == null) {
              currentChatMessages[i] = withReceipts(
                m,
                deliveredAt: m.deliveredAt ?? at,
                readAt: at,
              );
              touched = true;
            }
          } else if (ids.contains(m.id) && m.deliveredAt == null) {
            currentChatMessages[i] = withReceipts(m, deliveredAt: at);
            touched = true;
          }
        }
        for (final id in ids) {
          if (!known.contains(id)) {
            _cacheReceipt(id,
                deliveredAt: at, readAt: isRead ? at : null);
          }
        }
        if (touched) currentChatMessages.refresh();
      }

      // 2) Coches de la liste des conversations.
      for (var i = 0; i < conversations.length; i++) {
        final c = conversations[i];
        if (!ChatPairs676.same(c.id, conversationId) || !c.lastMessageMine) continue;
        final ChatPair676? rowPair = ChatPairs676.of(c.id);
        if (rowPair != null && rowPair.canonical(rowPair.lastId) != rowPair.canonical(conversationId)) break;
        final current = c.lastMessageStatus;
        if (current == ChatReceiptStatus.read) break;
        if (!isRead && current == ChatReceiptStatus.delivered) break;
        conversations[i] = withLastReceipt(
          c,
          mine: true,
          status: isRead ? ChatReceiptStatus.read : ChatReceiptStatus.delivered,
        );
        conversations.refresh();
        break;
      }
    } catch (e) {
      AppLogger.logError('receipt event handling failed', error: e);
    }
  }

  // ── suppression d'une conversation (v569) ────────────────────────────────
  // Daniel : « que tout soit bien synchronisé Android / iOS / web ».
  // Le serveur émet `conversation:deleted { conversationId, at }` vers MES
  // trois rooms de rôle (cf. services/conversationDeleteService.js) : tous mes
  // appareils retirent la ligne SANS recharger — y compris celui d'où part la
  // suppression, où l'événement ne fait alors rien (la ligne est déjà partie).
  //
  // Rappel de ce que fait vraiment le serveur : la conversation est masquée
  // pour MOI seul. L'autre garde la sienne, et si elle m'écrit de nouveau la
  // conversation revient (avec son historique) au prochain `message:new` /
  // rechargement de la liste — c'est voulu, on ne la bloque pas ici.

  /// Handler socket `conversation:deleted` (référence STABLE, idempotent).
  void handleConversationDeleted(Map<String, dynamic> data) {
    try {
      final id = (data['conversationId'] ?? data['id'] ?? '').toString();
      if (id.isEmpty) return;
      // 676 — un événement PAR fil. Tant qu'il en reste un, la conversation reste, sans les messages de celui-ci.
      final ChatPair676? pair = ChatPairs676.of(id);
      final bool open = inOpen676(id);
      if (pair != null && pair.many) {
        final ChatThread676 gone = pair.thread(id)!;
        final int row = conversations.indexWhere((c) => ChatPairs676.same(c.id, id));
        if (open) currentChatMessages.removeWhere((m) => gone.holds(m.conversationId));
        ChatPairs676.drop(id);
        if (row >= 0) conversations[row] = withUnread676(conversations[row], ChatPairs676.of(id)?.unread ?? 0);
        decreaseChatBadge(gone.unread);
        unawaited(reloadConversations());
        return;
      }
      final idx = conversations.indexWhere((c) => ChatPairs676.same(c.id, id));
      if (idx >= 0) {
        final removed = conversations.removeAt(idx);
        decreaseChatBadge(removed.unreadCount);
      }
      if (open) {
        currentChatMessages.clear();
        translations.clear();
        translating.clear();
        replyTarget.value = null;
      }
      // Ferme l'écran de discussion s'il est ouvert sur cette conversation.
      ChatPairs676.forget(id);
      deletedConversationId.value = open ? currentChatId.value : id;
    } catch (e) {
      AppLogger.logError('conversation:deleted handling failed', error: e);
    }
  }

  /// Retire du badge chat les non-lus d'une conversation qui disparaît, puis
  /// laisse la vérité serveur recaler le total. Best-effort : si le contrôleur
  /// de notifications n'est pas enregistré, on ne fait rien.
  void decreaseChatBadge(int unread) {
    try {
      if (!Get.isRegistered<NotificationsController>()) return;
      final nc = Get.find<NotificationsController>();
      if (unread > 0) {
        final next = nc.unreadChat.value - unread;
        nc.unreadChat.value = next < 0 ? 0 : next;
      }
      nc.scheduleChatBadgeResync();
    } catch (e) {
      AppLogger.logError('chat badge decrease failed', error: e);
    }
  }

  // ── présence ─────────────────────────────────────────────────────────────
  /// Handler socket `presence:update { userId, online, at }` (réf. stable).
  void handlePresenceUpdate(Map<String, dynamic> data) {
    try {
      final userId = (data['userId'] ?? data['id'] ?? '').toString();
      if (userId.isEmpty) return;
      final online = data['online'] == true;
      DateTime? at;
      final rawAt = data['at'];
      if (rawAt is String) at = DateTime.tryParse(rawAt);
      if (rawAt is int) at = DateTime.fromMillisecondsSinceEpoch(rawAt);
      var touched = false;
      for (var i = 0; i < conversations.length; i++) {
        final c = conversations[i];
        if (_isPeer676(c, userId) && c.isOnline != online) {
          conversations[i] = withPresence(
            c,
            isOnline: online,
            lastSeenAt: online ? c.lastSeenAt : (at ?? DateTime.now()),
          );
          touched = true;
        }
      }
      if (touched) conversations.refresh();
      final open = _openConversation();
      if (open != null && _isPeer676(open, userId)) {
        peerOnline.value = online;
        if (!online) peerLastSeen.value = at ?? DateTime.now();
      }
    } catch (e) {
      AppLogger.logError('presence:update handling failed', error: e);
    }
  }

  /// La personne de cette ligne, sous n'importe lequel de ses profils.
  bool _isPeer676(C c, String userId) =>
      c.contactId == userId || (ChatPairs676.of(c.id)?.threads.any((t) => t.otherId == userId) ?? false);

  C? _openConversation() {
    final id = currentChatId.value;
    if (id.isEmpty) return null;
    for (final c in conversations) {
      if (ChatPairs676.same(c.id, id)) return c;
    }
    return null;
  }

  @override
  void syncPeerPresence(String chatId) {
    for (final c in conversations) {
      if (ChatPairs676.same(c.id, chatId)) {
        peerOnline.value = c.isOnline;
        peerLastSeen.value = c.lastSeenAt;
        return;
      }
    }
    peerOnline.value = false;
  }

  // ── traduction ───────────────────────────────────────────────────────────
  @override
  Future<void> ensureTranslated(ChatMessageBase message) async {
    final id = message.id;
    if (translations.containsKey(id) || translating.contains(id)) return;
    final text = message.message.trim();
    if (text.isEmpty) return;
    translating.add(id);
    try {
      final t = await ChatApi.translate(
        text: text,
        targetLang: Get.locale?.languageCode ?? 'fr',
      );
      translations[id] = t ?? '';
    } catch (e) {
      translations[id] = '';
    } finally {
      translating.remove(id);
    }
  }
}

class _CachedReceipt {
  const _CachedReceipt({this.deliveredAt, this.readAt});
  final DateTime? deliveredAt;
  final DateTime? readAt;
}

class _PendingUpload {
  _PendingUpload({
    required this.threadId,
    required this.openId,
    required this.file,
    required this.kind,
    this.duration,
    this.waveform,
    this.replyToId,
    this.listRowBefore,
  });

  /// 668 — la ligne de la liste avant l'envoi, remise si la photo est refusée.
  final ChatConversationBase? listRowBefore;
  /// 676 — le vrai fil où part ce fichier, et la conversation à l'écran quand il est parti.
  final String threadId;
  final String openId;
  final File file;
  final String kind;
  final int? duration;
  final List<double>? waveform;
  final String? replyToId;
}
