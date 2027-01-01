import 'dart:async';
import 'package:hopetsit/views/chat_shared/chat_api.dart';
import 'package:hopetsit/views/chat_shared/chat_pair676.dart';
import 'package:hopetsit/services/live_share_starter.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:geolocator/geolocator.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/sitter_chat_controller.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/views/chat_shared/chat_composer.dart';
import 'package:hopetsit/views/chat_shared/chat_context0812.dart'; // 08/12 lot C
import 'package:hopetsit/services/pre_meet667.dart';
import 'package:hopetsit/utils/meet_time667.dart';
import 'package:hopetsit/views/chat_shared/chat_relation667.dart';
import 'package:hopetsit/views/chat_shared/chat_thread667.dart';
import 'package:hopetsit/views/chat_shared/chat_open0812.dart'; // 08/12 lot C
import 'package:hopetsit/views/chat_shared/chat_conversation_body.dart';
import 'package:hopetsit/views/chat_shared/chat_gates.dart';
import 'package:hopetsit/views/chat_shared/chat_header.dart';
import 'package:hopetsit/views/chat_shared/chat_help669.dart';
import 'package:hopetsit/views/chat_shared/chat_peer_map605.dart';
import 'package:hopetsit/views/chat_shared/chat_follow655.dart';
import 'package:hopetsit/controllers/friend_controller.dart';
import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/views/chat_shared/chat_models.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/views/chat_shared/contacts_locked_sheet.dart';
import 'package:hopetsit/views/chat_shared/pawfollow_state604.dart';
import 'package:hopetsit/views/chat_shared/pawfollow_widgets.dart';
import 'package:hopetsit/utils/map_ui_state.dart';
import 'package:hopetsit/widgets/pawfollow_request_card.dart';
import 'package:hopetsit/widgets/app_text.dart';

class SitterIndividualChatScreen extends StatefulWidget {
  final String conversationId;
  final String contactName;
  final String contactImage;

  const SitterIndividualChatScreen({
    super.key,
    required this.conversationId,
    required this.contactName,
    required this.contactImage,
  });

  @override
  State<SitterIndividualChatScreen> createState() =>
      _SitterIndividualChatScreenState();
}

class _SitterIndividualChatScreenState
    extends State<SitterIndividualChatScreen> {
  late SitterChatController chatController;
  late TextEditingController _localMessageController;

  /// v500 — Daniel : « le clavier s'ouvre mais se referme en une demi-
  /// seconde ». FocusNode STABLE possédé par le State : sans lui, le
  /// TextField gérait son focus en interne et un rebuild déclenché ~0,5 s
  /// après l'ouverture (fin du rechargement réseau, resync badge, événement
  /// socket) pouvait le faire sauter → clavier fermé. Ce nœud survit à
  /// TOUS les rebuilds.
  final FocusNode _inputFocusNode = FocusNode();

  /// 667 — carte de Rex, barre d'actions et gestes de la conversation.
  late final ChatThread667 _thread667;
  Worker? _roleWatch676;
  String _shownRole676 = '';

  /// Un message prêt va dans le champ : la personne le relit et l'envoie.
  void _setDraft667(String text) {
    if (!mounted) return;
    // Un message commencé n'est jamais écrasé : le texte prêt s'ajoute.
    final String had = _localMessageController.text.trim();
    final String next = had.isEmpty || had == text ? text : '$had\n$text';
    _localMessageController.value =
        TextEditingValue(text: next, selection: TextSelection.collapsed(offset: next.length));
    _inputFocusNode.requestFocus();
  }

  /// « Rencontre : demain à 18 h » dans le bandeau, tant qu'elle est devant.
  String _meetLine667() {
    final PreMeet667? m = PreMeetStore667.convs[_thread667.actId]?.meet;
    if (!PreMeetStore667.enabled.value || m == null || m.after || !(m.open || m.accepted)) return '';
    return 'meet667_line'.tr.replaceAll('{when}', meetWhen667(m.startAt, m.tz));
  }

  @override
  void initState() {
    super.initState();
    // v604 (ZOE) — état SERVEUR du suivi en direct de ce fil.
    PawFollowStateStore.watch(widget.conversationId);
    chatController = Get.find<SitterChatController>();
    // P3 (ZOE 06/12) — « Partager ma position » lit mes réservations (payée
    // avec ce propriétaire ?) et mes amis ; sans eux : pas de pastille.
    if (kChatFollow655) {
      try {
        if (chatController.myRole == 'walker') {
          if (!Get.isRegistered<WalkerBookingsController>()) Get.put(WalkerBookingsController());
        } else if (!Get.isRegistered<SitterBookingsController>()) {
          Get.put(SitterBookingsController());
        }
      } catch (_) {/* sans réservations lues : pas de pastille */}
      try {
        if (!Get.isRegistered<FriendController>()) Get.put(FriendController());
      } catch (_) {/* sans amis lus : règle des réservations seule */}
    }
    _localMessageController = TextEditingController(text: chatController.drafts670[widget.conversationId] ?? '');
    // 670 — le brouillon de CETTE conversation, et rien d'autre (voir drafts670).
    _localMessageController.addListener(() {
      final String t = _localMessageController.text;
      if (t.trim().isEmpty) {
        chatController.drafts670.remove(widget.conversationId);
      } else {
        chatController.drafts670[widget.conversationId] = t;
      }
    });
    _unsentWorker670 = ever<(String, String)?>(chatController.unsent670, (_) => _restoreUnsent670());
    _restoreUnsent670();
    _thread667 = ChatThread667(
      conversationId: widget.conversationId,
      session: chatController,
      contactName: widget.contactName,
      contactImage: widget.contactImage,
      setDraft: _setDraft667,
    )..start();
    // 676 — les couleurs suivent MON rôle dans la demande montrée, et changent avec elle.
    _shownRole676 = _thread667.role;
    _roleWatch676 = everAll(<RxInterface<dynamic>>[ChatPairs676.tick, _thread667.ctx], (_) {
      if (!mounted || _thread667.role == _shownRole676) return;
      setState(() => _shownRole676 = _thread667.role);
    });
    // Set contact information in controller
    chatController.setContactInfo(widget.contactName, widget.contactImage);
    // Load messages after the build is complete to avoid setState during build
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        // Always reload messages when entering the screen to ensure fresh data
        chatController.loadChatMessages(
          widget.conversationId,
          contactName: widget.contactName,
          contactImage: widget.contactImage,
        );
      }
    });
  }

  // 08/12 (ZOE, lot C) — ce fil est affiché (voir ChatOpen0812.bringToFront).
  Route<dynamic>? _route0812;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final route = ModalRoute.of(context);
    if (route != null && !identical(route, _route0812)) {
      ChatOpen0812.markClosed(widget.conversationId, _route0812);
      _route0812 = route;
      ChatOpen0812.markOpen(widget.conversationId, route);
    }
    // Reload messages when screen becomes visible again
    WidgetsBinding.instance.addPostFrameCallback((_) {
      // v500 — didChangeDependencies se déclenche AUSSI quand le CLAVIER
      // s'ouvre (MediaQuery change). Si l'utilisateur est en train d'écrire,
      // on ne recharge JAMAIS (le rechargement faisait sauter le focus →
      // clavier refermé « tout seul »).
      if (_inputFocusNode.hasFocus) return;
      // 668 — cachée sous une autre conversation, celle-ci ne reprend jamais
      // la main ; elle se recharge quand on y revient.
      if (_route0812?.isCurrent == false) return;
      if (mounted &&
          chatController.currentChatId.value != widget.conversationId) {
        chatController.setContactInfo(widget.contactName, widget.contactImage);
        chatController.loadChatMessages(
          widget.conversationId,
          contactName: widget.contactName,
          contactImage: widget.contactImage,
        );
      }
    });
  }

  /// 670 — message non parti : son texte revient dans le champ, devant ce qui a été écrit entre-temps.
  Worker? _unsentWorker670;
  void _restoreUnsent670() {
    final (String, String)? u = chatController.unsent670.value;
    if (!mounted || u == null || u.$1 != widget.conversationId) return;
    chatController.unsent670.value = null;
    final String typed = _localMessageController.text.trim();
    final String text = typed.isEmpty || typed == u.$2 ? u.$2 : '${u.$2}\n$typed';
    _localMessageController.value = TextEditingValue(text: text, selection: TextSelection.collapsed(offset: text.length));
  }

  @override
  void dispose() {
    _unsentWorker670?.dispose();
    _roleWatch676?.dispose();
    _thread667.dispose();
    _localMessageController.dispose();
    _inputFocusNode.dispose();
    ChatOpen0812.markClosed(widget.conversationId, _route0812); // 08/12 lot C
    PawFollowStateStore.unwatch(widget.conversationId);
    super.dispose();
  }

  // v23.1.176 — handler des boutons Accepter / Refuser sur la carte
  // pawfollow_request. Appelle le repo + refresh la conversation.
  // v566 — réponses Accepter / Refuser en cours (anti double-tap).
  final Set<String> _respondingIds = <String>{};

  Future<void> _respondPawfollow(
    SitterChatMessage message,
    String action,
  ) async {
    if (_respondingIds.contains(message.id)) return;
    setState(() => _respondingIds.add(message.id));
    try {
      final repo = Get.find<SitterRepository>();
      await repo.respondPawfollowRequest(
        messageId: message.id,
        action: action,
      );
      if (!mounted) return;
      // v602 — Daniel : « j'accepte le suivi depuis les messages, ma position
      // précise ne part pas, je dois appuyer sur Direct sur la carte ».
      // Accepter une demande qui me SUIT = démarrer mon direct, par le même
      // chemin que le bouton Balade (permission, GPS réel, socket) : le
      // chat, la PawMap et la Balade lisent la même vérité.
      final bool iShare = action == 'accept' &&
          pawfollowSharerIsMe(
            requesterRole: message.pawfollowRequesterRole,
            isMine: message.isFromCurrentUser,
          );
      if (iShare) {
        await LiveShareStarter.startWithFeedback();
      } else {
        CustomSnackbar.showSuccess(
          title: action == 'accept'
              ? 'pawfollow_accepted_title'.tr
              : 'pawfollow_refused_title'.tr,
          message: action == 'accept'
              ? 'pawfollow_accepted_msg'.tr
              : 'pawfollow_refused_msg'.tr,
        );
      }
      await chatController.loadChatMessages(
        widget.conversationId,
        contactName: widget.contactName,
      );
    } catch (e) {
      if (!mounted) return;
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: e.toString().replaceAll('ApiException:', '').trim(),
      );
    } finally {
      if (mounted) setState(() => _respondingIds.remove(message.id));
    }
  }

  /// v566 — feuille « Partager ma position » modernisée : explication courte,
  /// état d'envoi, erreurs lisibles. L'envoi réel reste `_sendFollowMe`
  /// (position GPS + POST /conversations/:id/follow-request).
  Future<void> _onFollowMeSheet() async {
    final sent = await showPawFollowRequestSheet(
      context,
      contactName: widget.contactName,
      contactImage: widget.contactImage,
      sharing: true,
      onSend: _sendFollowMe,
    );
    if (!sent || !mounted) return;
    await chatController.loadChatMessages(
      widget.conversationId,
      contactName: widget.contactName,
    );
  }

  /// Lève en cas d'échec (l'erreur est affichée dans la feuille).
  Future<void> _sendFollowMe() async {
    final repo = Get.find<SitterRepository>();
    double? lat;
    double? lng;
    try {
      final perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) {
        await Geolocator.requestPermission();
      }
      final pos = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 8),
        ),
      );
      lat = pos.latitude;
      lng = pos.longitude;
    } catch (_) {/* on continue sans coords */}
    await repo.requestLiveTrackingByConversation(
      conversationId: _thread667.actId,
      lat: lat,
      lng: lng,
    );
  }

  // v23.1.170 — handler du bouton "Suis-moi" miroir côté sitter/walker.
  // v566 — conservé (aucune fonction retirée) ; l'UI passe par _onFollowMeSheet.
  // 1. Cherche un booking actif (paid + non-cancelled) avec ce owner
  // 2. POST /bookings/:id/follow-request → backend push notif à l'owner
  // 3. Snackbar de confirmation
  // ignore: unused_element
  Future<void> _onFollowMeTap() async {
    // v23.1.256 — DEEP FIX : on envoie TOUJOURS la demande de suivi dans la
    // conversation actuellement OUVERTE (widget.conversationId). Avant, on
    // cherchait un booking par NOM (norm(owner.name)) + paymentStatus=='paid'
    // — fragile : si le match échouait ou si paymentStatus manquait, on
    // basculait sur un autre chemin qui pouvait 403er ou créer la carte dans
    // une autre conversation → "la demande s'affiche dans aucun profil". Le
    // backend (requestLiveTrackingByConversation) accepte désormais tout
    // participant (booking OU friendChat) et crée la carte dans CETTE
    // conversation. On capture aussi la position GPS pour que l'owner puisse
    // suivre. Puis on recharge le chat → la carte apparaît immédiatement.
    try {
      final repo = Get.find<SitterRepository>();
      double? lat;
      double? lng;
      try {
        final perm = await Geolocator.checkPermission();
        if (perm == LocationPermission.denied) {
          await Geolocator.requestPermission();
        }
        final pos = await Geolocator.getCurrentPosition(
          locationSettings: const LocationSettings(
            accuracy: LocationAccuracy.high,
            timeLimit: Duration(seconds: 8),
          ),
        );
        lat = pos.latitude;
        lng = pos.longitude;
      } catch (_) {/* on continue sans coords */}

      await repo.requestLiveTrackingByConversation(
        conversationId: _thread667.actId,
        lat: lat,
        lng: lng,
      );
      if (!mounted) return;
      CustomSnackbar.showSuccess(
        title: 'follow_request_sent_title'.tr,
        message: 'follow_request_sent_msg'.tr,
      );
      // Recharge le chat → la carte pawfollow_request apparaît tout de suite
      // côté expéditeur (sans dépendre du socket).
      await chatController.loadChatMessages(
        widget.conversationId,
        contactName: widget.contactName,
      );
    } catch (e) {
      if (!mounted) return;
      // v23.1.349 — service fini → message clair traduit (cf côté owner).
      final raw = e.toString();
      if (raw.contains('TRACKING_NOT_PAID')) {
        CustomSnackbar.showInfo(title: 'c671_after_pay'.tr, message: '');
        return;
      }
      if (raw.contains('TRACKING_ENDED') || raw.contains('Service is over')) {
        CustomSnackbar.showWarning(
          title: 'tracking_service_over_title'.tr,
          message: 'tracking_service_over_msg'.tr,
        );
        return;
      }
      CustomSnackbar.showError(
        title: 'follow_unavailable_title'.tr,
        message: raw.replaceAll('ApiException:', '').trim(),
      );
    }
  }

  /// v23.1 part 240 — Daniel : "sur les 3 profile rajoute partager mon
  /// adresse pour rdv". Endpoint POST /conversations/:id/share-address
  /// est disponible pour les 3 roles ; ChatRepository.shareAddress en
  /// fait le wiring (cf chat_repository.dart).
  Future<void> _onShareAddressTap() async {
    try {
      await ChatApi.share676(widget.conversationId, 'share-address');
      if (!mounted) return;
      CustomSnackbar.showSuccess(
        title: 'address_share_sent_title'.tr,
        message: 'address_share_sent_msg'.tr,
      );
      await chatController.loadChatMessages(
        widget.conversationId,
        contactName: widget.contactName,
      );
    } catch (e) {
      if (!mounted) return;
      // v565 — point 14 : verrou contacts (402 CONTACTS_LOCKED) → feuille.
      if (maybeShowContactsLocked(context, e, theme: _theme)) return;
      final raw = ChatApi.refusalText676(e);
      final isMissingAddress = raw.toLowerCase().contains('no address');
      CustomSnackbar.showError(
        title: isMissingAddress
            ? 'address_share_no_profile_title'.tr
            : 'common_error'.tr,
        message: isMissingAddress
            ? 'address_share_no_profile_msg'.tr
            : raw,
      );
    }
  }

  /// v449 — Daniel : « améliore le partage de mon numéro sur les 3 profils ».
  /// Confirmation explicite (le numéro devient visible par l'interlocuteur),
  /// puis POST /conversations/:id/share-phone (role-agnostic) + feedback.
  Future<void> _onSharePhoneTap() async {
    final confirmed = await showDialog<bool>(
      context: context,
      barrierColor: D667.veilOf(context), // 667 — voile brun
      builder: (dctx) => AlertDialog(
        backgroundColor: D667.card(dctx),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(D667.rCard),
        ),
        title: InterText(
          text: 'phone_share_confirm_title'.tr,
          fontSize: 16.sp,
          fontWeight: FontWeight.w800,
          color: D667.ink(dctx),
        ),
        content: InterText(
          text: 'phone_share_confirm_msg'.tr,
          fontSize: 13.sp,
          color: D667.soft(dctx),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dctx).pop(false),
            child: InterText(
              text: 'common_cancel'.tr,
              fontSize: 14.sp,
              fontWeight: FontWeight.w600,
              color: D667.soft(dctx),
            ),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              // 656 — une confirmation normale n'est pas rouge : couleur du
              // rôle (vert gardien, bleu promeneur), comme le reste du chat.
              backgroundColor: _theme.accent,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12.r),
              ),
            ),
            onPressed: () => Navigator.of(dctx).pop(true),
            child: InterText(
              text: 'chat_share_phone_button'.tr,
              fontSize: 14.sp,
              fontWeight: FontWeight.w700,
              color: Colors.white,
            ),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    try {
      await ChatApi.share676(widget.conversationId, 'share-phone');
      if (!mounted) return;
      CustomSnackbar.showSuccess(
        title: 'phone_share_sent_title'.tr,
        message: 'phone_share_sent_msg'.tr,
      );
      await chatController.loadChatMessages(widget.conversationId);
    } catch (e) {
      if (!mounted) return;
      // v565 — point 14 : verrou contacts (402 CONTACTS_LOCKED) → feuille.
      if (maybeShowContactsLocked(context, e, theme: _theme)) return;
      final raw = ChatApi.refusalText676(e);
      final isMissing = raw.toLowerCase().contains('no phone');
      CustomSnackbar.showError(
        title: isMissing
            ? 'phone_share_no_profile_title'.tr
            : 'common_error'.tr,
        message: isMissing ? 'phone_share_no_profile_msg'.tr : raw,
      );
    }
  }

  // ── v565 — écran de discussion partagé (views/chat_shared/) ──────────────
  // Points 13 / 16 / 18 / 36 : en-tête avec présence, bulles Apple, menu « + »
  // (photo, caméra, vidéo, vocal, numéro, adresse, PawFollow, traduction),
  // réponse à un message, états vide / chargement / erreur. Les actions
  // propres au rôle restent dans cet écran (sitter).
  ChatRoleTheme get _theme => _thread667.theme; // 676 — mon rôle dans la demande montrée

  Widget? _specialCard(ChatMessageBase m) {
    if (m is SitterChatMessage && m.isPawfollowRequest) {
      final myRole = (Get.find<GetStorage>().read<String>(StorageKeys.userRole) ??
              'sitter')
          .toLowerCase();
      // v602 — c'est moi qui partage ? La carte montre alors mon direct réel.
      final bool iShare = pawfollowSharerIsMe(
        requesterRole: m.pawfollowRequesterRole,
        isMine: m.isFromCurrentUser,
      );
      return pawFollowWithLiveState(m,
        contactId: pawFollowContactId(chatController.conversations, _thread667.idOf(m)),
        conversationId: _thread667.idOf(m), // 676 — le fil DU MESSAGE
        build: (liveNow, peerLiveNow) => PawfollowRequestCard(
          peerFirst671: ChatOpen0812.firstNameOf(widget.contactName),
      peerLiveNow: peerLiveNow,
        // v604 (ZOE) — arrêter CE sens (suiveur) ou mon direct (partageur).
        onStop: () => openLiveSheetFromChat(context,
            conversationId: _thread667.idOf(m),
            messageId: m.id,
            iShare: iShare),
        iShare: iShare,
        liveNow: liveNow,
        onStartLive: () => unawaited(LiveShareStarter.startWithFeedback()),
        messageId: m.id,
        requesterRole: m.pawfollowRequesterRole,
        responderRole: m.pawfollowResponderRole,
        status: m.pawfollowStatus,
        myRole: myRole,
        // v599 — la personne compte, pas le rôle.
        isMine: m.isFromCurrentUser,
        onAccept: () => _respondPawfollow(m, 'accept'),
        onRefuse: () => _respondPawfollow(m, 'refuse'),
        // v566 — « Suivi actif → Ouvrir la carte » aussi côté prestataire
        // (il voit sa propre position partagée sur la PawMap).
        onOpenMap: m.pawfollowStatus == 'accepted'
            ? () => openPawMap(
                  lat: m.pawfollowLastLat,
                  lng: m.pawfollowLastLng,
                )
            : null,
        busy: _respondingIds.contains(m.id),
        expiresAt: m.pawfollowExpiresAt,
        // v23.1 part 200 — snapshot booking pour la refonte mockup
        petName: m.pawfollowPetName,
        petPhoto: m.pawfollowPetPhoto,
        startAt: m.pawfollowStartAt,
        endAt: m.pawfollowEndAt,
        lastLat: m.pawfollowLastLat,
        lastLng: m.pawfollowLastLng,
        serviceType: m.pawfollowServiceType,
      ));
    }
    return _thread667.cardOf(m); // 667 — rencontre gratuite
  }

  /// P3 (ZOE 06/12) — partager sa position : réservation payée en cours avec
  /// ce propriétaire, ou ami (inchangé). Lu dans un Obx : réactif.
  List<BookingModel> get _myBookings671 => chatController.myRole == 'walker'
      ? (Get.isRegistered<WalkerBookingsController>()
          ? Get.find<WalkerBookingsController>().bookings.toList()
          : const <BookingModel>[])
      : (Get.isRegistered<SitterBookingsController>()
          ? Get.find<SitterBookingsController>().bookings.toList()
          : const <BookingModel>[]);

  /// 676 — du début de la prestation au rendu. [card] : pour la carte du haut (sinon menu « + »).
  bool _shareAllowed655({bool card = false}) {
    if (!card && _thread667.otherRole676.isNotEmpty) return false; // 676 — autre profil connecté
    final String peerId =
        pawFollowContactId(chatController.conversations, _thread667.followId);
    final List<BookingModel> bookings = _myBookings671;
    final bool paid = hasLivePaidBookingAsProvider655(bookings,
        ownerId: peerId, ownerName: widget.contactName);
    final bool friend = chatIsFriend676(peerId);
    final h = pawFollowHeaderFor(chatController.currentChatMessages,
        conversationId: _thread667.followId, contactId: peerId);
    return providerShareChipVisible655(
        existingShare: shareStays676(h.kind, service: paid, friend: friend, linked: card),
        paid: paid,
        // 671 (ZOE) — l'amitié ne suffit pas quand le fil porte une demande pas encore payée : le serveur refusait, avec une
        // raison fausse (« la prestation est terminée »). Entre amis, sans demande : inchangé.
        friend: friend && _thread667.ctx.value == null);
  }

  /// 667 — la pilule « Partager » occupe déjà la place de « Ajouter ».
  bool get _followShown667 => _shareAllowed655();

  List<ChatMenuItem> _roleMenuItems() => [
        ChatMenuItem(
          icon: Icons.phone_rounded,
          label: 'chat_share_phone_button'.tr,
          subtitle: 'cs_action_share_phone_sub'.tr,
          color: _theme.accent,
          onTap: _onSharePhoneTap,
        ),
        ChatMenuItem(
          icon: Icons.home_rounded,
          label: 'cs_action_share_address'.tr,
          subtitle: 'cs_action_share_address_sub'.tr,
          color: _theme.accentDark,
          onTap: _onShareAddressTap,
        ),
        // P3 (ZOE 06/12) — même règle que la pastille de l'en-tête.
        if (_shareAllowed655())
        ChatMenuItem(
          icon: Icons.share_location_rounded,
          label: 'follow_share_position_button'.tr,
          subtitle: 'cs_action_pawfollow_sub'.tr,
          color: kPawFollowPurple,
          highlight: true,
          onTap: _onFollowMeSheet,
        ),
      ];

  void _sendText() {
    if (!mounted || _localMessageController.text.trim().isEmpty) return;
    final String text = _localMessageController.text;
    try {
      // 670 — toujours vers la personne affichée : le contrôleur peut encore être sur un autre fil.
      if (chatController.currentChatId.value != widget.conversationId) {
        chatController.setContactInfo(widget.contactName, widget.contactImage);
        chatController.loadChatMessages(widget.conversationId, contactName: widget.contactName, contactImage: widget.contactImage);
      }
      chatController.messageController.text = text;
      _localMessageController.clear();
      chatController.sendMessage();
    } catch (_) {
      // Contrôleur déjà libéré : rien n'est parti, le texte reste.
      if (mounted && _localMessageController.text.isEmpty) _localMessageController.text = text;
    }
  }

  Widget _bottom() {
    // Lit les .value dans l'Obx du corps (chat_conversation_body) ; ici on
    // choisit simplement le panneau.
    if (chatController.isPaymentRequired.value) {
      return ChatPaymentGate(theme: _theme);
    }
    if (chatController.isChatLocked.value) {
      return ChatLockedNotice(theme: _theme);
    }
    return ChatComposer(
      session: chatController,
      theme: _theme,
      textController: _localMessageController,
      focusNode: _inputFocusNode,
      onSendText: _sendText,
      contactName: widget.contactName,
      roleMenuItems: _roleMenuItems(),
    );
  }

  /// 670 — « Suivre en direct » / « Partager ma position » : mêmes règles et mêmes gestes qu'avant, nouvelle place. null = rien.
  /// À appeler dans un `Obx`.
  Widget? _live670({bool card = false}) {
    // v604 (ZOE) — état SERVEUR par sens, croisé avec mon direct et
    // ce que la PawMap reçoit de l'autre. Un gardien / promeneur ne
    // peut pas « demander à suivre » (sa demande PARTAGE sa position) :
    // son direct arrêté côté autre = « Direct arrêté », tap = carte.
    final msgs = chatController.currentChatMessages;
    final h = pawFollowHeaderFor(
      msgs,
      conversationId: _thread667.followId,
      contactId: pawFollowContactId(
          chatController.conversations, _thread667.followId),
    );
    final ChatMessageBase? m = h.message;
    void openMap() => openPawMap(
          lat: m?.pawfollowLastLat,
          lng: m?.pawfollowLastLng,
        );
    // P3 (ZOE 06/12) — pas de « Partager ma position » avant une
    // réservation payée avec ce propriétaire (amis : inchangé).
    // 676 — sous un autre profil que celui de cette réservation : un direct en cours se voit et s'arrête, rien de plus.
    if (_thread667.otherRole676.isNotEmpty && !h.live) return null;
    if (!_shareAllowed655(card: card)) {
      return null;
    }
    // 667 — pendant la garde ou la balade, « Gérer » porte le partage
    // GPS : la pilule ne coupe plus le nom (« Ca… »). Un direct en
    // cours ou arrêté garde sa pilule.
    if (h.kind == PawFollowHeaderKind.none && _thread667.inCare) {
      return null;
    }
    return PawFollowPill(
      inCard670: card,
      // 671 — c'est MOI qui partage : l'arrêt reste à un geste.
      onStop671: h.kind == PawFollowHeaderKind.myLive ? () => unawaited(_thread667.run(context, ChatAct667.gpsStop)) : null,
      key: ValueKey<String>('chat_pf_pill_${h.kind.name}'),
      icon: Icons.share_location_rounded,
      // v583 (lot A) — libellé court, jamais coupé (9 langues).
      label: 'cs_pf_pill_share'.tr,
      live: h.live,
      stoppedLabel: switch (h.kind) {
        PawFollowHeaderKind.myStopped => 'chat603_live_restart'.tr,
        PawFollowHeaderKind.peerStopped => 'chat604_peer_live_off'.tr,
        _ => null,
      },
      stoppedIcon: h.kind == PawFollowHeaderKind.peerStopped
          ? Icons.location_off_rounded
          : Icons.replay_rounded,
      onTap: switch (h.kind) {
        PawFollowHeaderKind.peerLive ||
        PawFollowHeaderKind.myLive ||
        PawFollowHeaderKind.peerStopped =>
          openMap,
        PawFollowHeaderKind.myStopped => () =>
            unawaited(LiveShareStarter.startWithFeedback()),
        PawFollowHeaderKind.none => _onFollowMeSheet,
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = _theme;
    return Scaffold(
      // 667 — crème des accueils v2 (brun foncé en sombre).
      backgroundColor: D667.page(context),
      appBar: ChatHeaderBar(
        session: chatController,
        theme: t,
        // 676 (point 8) — la photo et le nom ouvrent la fiche, ami ou pas ; la feuille est sur « ••• ».
        onTitleTap: () => onChatPeerTap(
          session: chatController,
          conversationId: widget.conversationId,
          contactName: widget.contactName,
          contactImage: widget.contactImage,
        ),
        contactName: widget.contactName,
        contactImage: widget.contactImage,
        contactRole: () => _thread667.peerRoleShown,
        actions: [
          // v566 — pilule violette PawFollow ; suivi EN COURS → point vert
          // animé + « En direct · voir la carte ».
          // v603 (ZOE) — la pilule suit l'état RÉEL du partage (socket du
          // direct) : arrêté → « Relancer le direct » (ma position) ou
          // « Direct arrêté · redemander » (celle de l'autre).
          // 670 (pack V3) — dans la carte de la prestation quand il y en a une ; ici sinon (amis, pas de demande liée).
          Obx(() => _thread667.ctx.value != null ? const SizedBox.shrink() : (_live670() ?? const SizedBox.shrink())),
          Obx(() {
            final bool follow667 = _followShown667; // réservations, amis, partage : observables
            return ChatRelation667(
              session: chatController,
              conversationId: widget.conversationId,
              contactName: widget.contactName,
              contactImage: widget.contactImage,
              theme: t,
              onReport: () => unawaited(_thread667.report(context)),
              onMore: () => unawaited(_thread667.moreAll671(context)),
              room: !follow667 || _thread667.ctx.value != null, // 670 — la pilule est dans la carte
            );
          }),
        ],
      ),
      // 667 — motif très pâle sur la crème : pêche pour les 3 profils en clair
      // (un bleu ou un vert translucide virerait au gris), rôle en sombre.
      body: PawPatternBackground(
        color: D667.dark(context) ? t.accent : AppColors.brandLight,
        paintBase: false,
        opacity: D667.dark(context) ? 0.07 : 0.05,
        // 08/12 (ZOE, lot C) — résumé de la demande liée en tête du fil
        // (animal, créneau, prix NET, qui doit répondre) + « Accepter » /
        // « Garder mon prix » quand le propriétaire a proposé un prix.
        // Column + Expanded hors de tout défilement.
        child: Column(
          children: [
            Obx(() {
              // 667 — la ligne « Rencontre » suit l'état en direct.
              final String line667 = _meetLine667();
              final Widget? live = _live670(card: true);
              // ignore: unused_local_variable
              final String shown676 = _thread667.role; // observable : la carte suit la demande montrée
              final List<ChatCardAct671> acts671 = _thread667.cardActs671(context);
              return ChatContextBar0812(
              key: const ValueKey<String>('chat667_ctx'),
              conversationId: widget.conversationId,
              peerName: widget.contactName,
              accent: t.accent,
              watch: chatController.currentChatMessages,
              onContext: (c) => _thread667.ctx.value = c,
              onSafeNotice: (on) => _thread667.safeNotice669.value = on,
              extraLine: () => line667,
              trailing670: () => live,
              liveFor671: () => livePaidLabel671(
                _myBookings671,
                contactId: pawFollowContactId(chatController.conversations, _thread667.actId),
                contactName: widget.contactName,
                asProvider: true,
              ),
              role671: t.role,
              otherRole676: _thread667.otherRole676,
              acts671: () => acts671,
              onOpen671: (bool open) => _thread667.cardOpen671.value = open,
            );
            }),
            ChatHelpButton669(conversationId: widget.conversationId, theme: t),
            Expanded(
              child: ChatConversationBody(
                session: chatController,
                theme: t,
                conversationId: widget.conversationId,
                contactName: widget.contactName,
                specialCardBuilder: _specialCard,
                bottomBuilder: _bottom,
                footerBuilder: _thread667.footer,
                actionsBuilder: _thread667.actionBar,
                safeNotice: () => _thread667.safeNotice669.value,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
