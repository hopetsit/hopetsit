import 'dart:async';
import 'package:hopetsit/views/chat_shared/chat_api.dart';
import 'package:hopetsit/views/chat_shared/chat_pair676.dart';
import 'package:hopetsit/services/live_share_starter.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/chat_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/repositories/chat_repository.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/map_ui_state.dart';
import 'package:hopetsit/views/pet_owner/chat/chat_choose_banner628.dart';
import 'package:hopetsit/views/pet_owner/chat/tracking_request_sheet.dart';
// v23.1 part 240 — LiveWalkMapScreen import retire : "Voir la carte" du
// chat n'utilise plus l'ancienne carte "suivre balade" mais ouvre la
// PawMap avec halo vert (walker) / bleu (sitter) automatique via
// focusUserId. La LiveWalkMapScreen reste pour d'autres flows (notif
// push -> deep link bookingId) mais le chat l'a abandonnee.
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/views/chat_shared/chat_composer.dart';
import 'package:hopetsit/views/chat_shared/chat_context0812.dart'; // 08/12 lot C
import 'package:hopetsit/services/pre_meet667.dart';
import 'package:hopetsit/utils/meet_time667.dart';
import 'package:hopetsit/views/chat_shared/chat_relation667.dart';
import 'package:hopetsit/views/chat_shared/chat_thread667.dart';
import 'package:hopetsit/views/meet667/meet_card667.dart' show showMeetInvite667;
import 'package:hopetsit/views/chat_shared/chat_open0812.dart'; // 08/12 lot C
import 'package:hopetsit/views/chat_shared/chat_conversation_body.dart';
import 'package:hopetsit/views/chat_shared/chat_gates.dart';
import 'package:hopetsit/views/chat_shared/chat_header.dart';
import 'package:hopetsit/views/chat_shared/chat_help669.dart';
import 'package:hopetsit/views/chat_shared/chat_peer_map605.dart';
import 'package:hopetsit/views/chat_shared/chat_models.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/views/chat_shared/contacts_locked_sheet.dart';
import 'package:hopetsit/views/chat_shared/chat_follow655.dart';
import 'package:hopetsit/views/chat_shared/pawfollow_state604.dart';
import 'package:hopetsit/views/chat_shared/pawfollow_widgets.dart';
import 'package:hopetsit/widgets/pawfollow_request_card.dart';
import 'package:hopetsit/widgets/app_text.dart';

class IndividualChatScreen extends StatefulWidget {
  final String conversationId;
  final String contactName;
  final String contactImage;

  /// 644 — texte posé dans le champ à l'ouverture (message prêt de la page
  /// des candidats) ; rien n'est envoyé, l'utilisateur le modifie ou l'envoie.
  final String initialDraft;

  const IndividualChatScreen({
    super.key,
    required this.conversationId,
    required this.contactName,
    required this.contactImage,
    this.initialDraft = '',
  });

  @override
  State<IndividualChatScreen> createState() => _IndividualChatScreenState();
}

class _IndividualChatScreenState extends State<IndividualChatScreen> {
  late ChatController chatController;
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
    // v604 (ZOE) — état SERVEUR du suivi en direct de ce fil (lu à
    // l'ouverture, puis socket `pawfollow:state` + relecture 15 s).
    PawFollowStateStore.watch(widget.conversationId);
    // 655 — la pilule « Suivre en direct » lit les réservations du propriétaire.
    if (kChatFollow655 && !Get.isRegistered<BookingsController>()) {
      try {
        Get.put(BookingsController());
      } catch (_) {/* sans réservations lues : pas de pilule */}
    }
    // Ensure ChatController is properly initialized
    if (!Get.isRegistered<ChatController>()) {
      final chatRepository = Get.find<ChatRepository>();
      final storage = Get.find<GetStorage>();
      Get.put(ChatController(chatRepository, storage: storage));
    }

    chatController = Get.find<ChatController>();

    // 644 — message prêt : il remplace un éventuel reste de brouillon.
    final String initialText = widget.initialDraft.trim().isNotEmpty
        ? widget.initialDraft
        : (chatController.drafts670[widget.conversationId] ?? '');
    _localMessageController = TextEditingController(text: initialText);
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

  // 08/12 (ZOE, lot C) — ce fil est affiché : un « Écrire à … » ouvert plus
  // haut dans la pile y revient au lieu d'empiler une 2e copie.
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

  // v23.1 part 68 — Bug 13 : "Suivre" button handler.
  // Looks up the most recent active paid booking with this contact, then
  // calls /bookings/:id/provider-location. Handles 4 cases :
  //   200      → opens PawMap (live location of the provider)
  //   402      → CoinShop tab 1 (PawFollow upsell)
  //   204      → snackbar "Le prestataire n'a pas encore partagé sa
  //              position"
  //   no book  → snackbar "Aucune réservation active à suivre"
  // v23.1.176 — Daniel : "demande suivre votre animale ds le chat ya pas".
  // Carte custom pour les messages type='pawfollow_request' qui affiche :
  //  - Icône + texte explicatif
  //  - Statut courant (pending / accepted / refused)
  //  - Si pending ET je suis le responder → boutons Accepter / Refuser
  // v23.1 part 200 — Daniel : "refonte carte chat pawfollow_request"
  // (mockup avec pet card top + dates orange + section GPS + badge statut +
  // boutons accept/refuse). Avant : on rendait une carte interne minimale
  // ici. Maintenant : on délègue au widget partagé `PawfollowRequestCard`
  // (qui est déjà utilisé côté sitter) — UI cohérente sur les 2 profils.
  // Le widget consomme directement le snapshot enrichi par le backend
  // (petName, petPhoto, startAt, endAt, lastLat/Lng, serviceType).
  Widget _buildPawfollowRequestCard(
    ChatMessage message,
    ChatController controller,
  ) {
    final myRole =
        (Get.find<GetStorage>().read<String>(StorageKeys.userRole) ?? 'owner')
            .toLowerCase();
    // v23.1 part 206 — Daniel : "qd la demande accepte japuis sur le
    // bouton ds le chat et sa menvoi sur la geoloc du walker/sitter sur
    // mon animal". Si la demande est accepted, on expose un onOpenMap.
    // v23.1 part 207 — Daniel screenshot : le bouton n'apparaissait pas
    // sur ses vieux messages accepted car bookingId vide dans metadata
    // (messages créés AVANT le snapshot backend v200). Fallback :
    //   - Si bookingId présent → LiveWalkMapScreen(bookingId)
    //   - Sinon → on resolve le booking via _onSuivreTap (fuzzy match
    //     sur le nom du contact, déjà utilisé pour le bouton "Suivre"
    //     du header). Au pire on ouvre la PawMap globale.
    // v23.1 part 209 — Daniel : "page blanche pas de balade" quand on tap
    // le bouton "Voir sur la carte". Cause : LiveWalkMapScreen ne montre
    // rien si /walks/active retourne null (le walker n'a pas démarré de
    // balade explicite). Fix : on passe AUSSI le snapshot lat/lng du
    // metadata du message → LiveWalkMapScreen fait du fallback (cf v209
    // dans live_walk_map_screen.dart).
    final fallbackLat = message.pawfollowLastLat;
    final fallbackLng = message.pawfollowLastLng;
    // v23.1 part 239 — Daniel : "voir la carte sa mouvre la carte google
    // dans la ville au lieu de mouvrir le paw map sur la position excat
    // du sitter". Root cause = fallbackLat/Lng du metadata du message
    // sont fixes au moment de la creation du message (souvent null ou
    // ville). On refresh la position FRESH via /conversations/:id/
    // peer-position qui lit User.location.coordinates mise a jour par
    // mapSocket toutes les 10s. resolvedLat/Lng overrides fallback si dispo.
    // v23.1 part 240 — Daniel : "quand on met voir la carte pour quoi tu
    // met suivre balade une nouvelle map au lieu dutiliser la paw map et
    // je vois le halo vert si c un walker ou halo bleu si c un sitter".
    // On abandonne LiveWalkMapScreen ici. resolveFresh() ne retourne plus
    // juste lat/lng, mais aussi peerId + peerRole, pour que la PawMap
    // injecte une FriendPosition synthetique et dessine le halo couleur.
    Future<({double? lat, double? lng, String? peerId, String? peerRole})> resolveFresh() async {
      try {
        final api = Get.find<ApiClient>();
        final r = await api.get(
          '/conversations/${_thread667.idOf(message)}/peer-position',
          requiresAuth: true,
        );
        if (r is Map) {
          final rLat = r['lat'];
          final rLng = r['lng'];
          final pid = r['peerId']?.toString();
          final prole = r['peerRole']?.toString();
          if (rLat is num && rLng is num) {
            return (
              lat: rLat.toDouble(),
              lng: rLng.toDouble(),
              peerId: pid,
              peerRole: prole,
            );
          }
          // Pas de coords mais on a peerId/role → on retourne quand meme.
          return (lat: null, lng: null, peerId: pid, peerRole: prole);
        }
      } catch (_) {/* defensive */}
      return (lat: fallbackLat, lng: fallbackLng, peerId: null, peerRole: null);
    }

    VoidCallback? openMap;
    if (message.pawfollowStatus == 'accepted') {
      openMap = () async {
        // v23.1 part 240 — on resolve fresh + on ouvre TOUJOURS la PawMap
        // (plus de LiveWalkMapScreen). focusUserId/Role injecte une
        // FriendPosition synthetique dans LiveMapService → halo vert
        // (walker) / bleu (sitter) automatique.
        final fresh = await resolveFresh();
        final useLat = fresh.lat ?? fallbackLat;
        final useLng = fresh.lng ?? fallbackLng;
        // v604 — onglet PawMap du menu (le menu ne disparaît jamais).
        openPawMap(
          lat: useLat,
          lng: useLng,
          focusUserId: fresh.peerId,
          focusUserRole: fresh.peerRole,
          focusUserName: widget.contactName,
          focusUserAvatar: widget.contactImage, // v599 — rond jamais vide
        );
      };
    }
    // v602 — c'est moi qui partage ? La carte montre alors mon direct réel.
    final bool iShare = pawfollowSharerIsMe(
      requesterRole: message.pawfollowRequesterRole,
      isMine: message.isFromCurrentUser,
    );
    return pawFollowWithLiveState(message,
        contactId: pawFollowContactId(chatController.conversations, _thread667.idOf(message)),
        conversationId: _thread667.idOf(message), // 676 — le fil DU MESSAGE
        build: (liveNow, peerLiveNow) => PawfollowRequestCard(
          peerFirst671: ChatOpen0812.firstNameOf(widget.contactName),
      peerLiveNow: peerLiveNow,
      // v604 (ZOE) — arrêter CE sens (suiveur) ou mon direct (partageur).
      onStop: () => openLiveSheetFromChat(context,
          conversationId: _thread667.idOf(message),
          messageId: message.id,
          iShare: iShare),
      iShare: iShare,
      liveNow: liveNow,
      onStartLive: () => unawaited(LiveShareStarter.startWithFeedback()),
      messageId: message.id,
      requesterRole: message.pawfollowRequesterRole,
      responderRole: message.pawfollowResponderRole,
      status: message.pawfollowStatus,
      myRole: myRole,
      // v599 — la personne compte, pas le rôle (deux propriétaires amis).
      isMine: message.isFromCurrentUser,
      onAccept: () => _respondPawfollow(message, 'accept'),
      onRefuse: () => _respondPawfollow(message, 'refuse'),
      onOpenMap: openMap,
      // v566 — réponse en cours (boutons figés) + expiration.
      busy: _respondingIds.contains(message.id),
      expiresAt: message.pawfollowExpiresAt,
      // v23.1 part 200 — snapshot booking
      petName: message.pawfollowPetName,
      petPhoto: message.pawfollowPetPhoto,
      startAt: message.pawfollowStartAt,
      endAt: message.pawfollowEndAt,
      lastLat: message.pawfollowLastLat,
      lastLng: message.pawfollowLastLng,
      serviceType: message.pawfollowServiceType,
    ));
  }

  // v566 — réponses Accepter / Refuser en cours (anti double-tap).
  final Set<String> _respondingIds = <String>{};

  /// v566 — pilule d'en-tête « En direct · voir la carte » : ouvre la PawMap
  /// centrée sur le correspondant (position fraîche via peer-position).
  Future<void> _openLiveMap(ChatMessageBase message) async {
    double? lat = message.pawfollowLastLat;
    double? lng = message.pawfollowLastLng;
    String? peerId;
    String? peerRole;
    try {
      final r = await Get.find<ApiClient>().get(
        '/conversations/${_thread667.idOf(message)}/peer-position',
        requiresAuth: true,
      );
      if (r is Map) {
        if (r['lat'] is num && r['lng'] is num) {
          lat = (r['lat'] as num).toDouble();
          lng = (r['lng'] as num).toDouble();
        }
        peerId = r['peerId']?.toString();
        peerRole = r['peerRole']?.toString();
      }
    } catch (_) {/* on ouvre quand même la carte */}
    if (!mounted) return;
    // v604 — onglet PawMap du menu (le menu ne disparaît jamais).
    openPawMap(
      lat: lat,
      lng: lng,
      focusUserId: peerId,
      focusUserRole: peerRole,
      focusUserName: widget.contactName,
      focusUserAvatar: widget.contactImage, // v599 — rond jamais vide
    );
  }

  Future<void> _respondPawfollow(
    ChatMessage message,
    String action,
  ) async {
    if (_respondingIds.contains(message.id)) return;
    setState(() => _respondingIds.add(message.id));
    try {
      final repo = Get.find<OwnerRepository>();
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
      // Refresh la conversation pour récupérer le statut mis à jour.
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

  /// v566 — feuille de demande modernisée (views/chat_shared/
  /// pawfollow_widgets.dart) : s'ouvre TOUT DE SUITE (plus d'attente sur la
  /// liste des réservations), affiche l'envoi, puis une erreur lisible avec
  /// un bouton vers la boutique quand il faut PawFollow / une réservation.
  /// L'ancien écran plein format reste disponible (_onSuivreTapLegacy).
  Future<void> _onSuivreTap() async {
    String petName = '';
    for (final m in chatController.currentChatMessages.reversed) {
      if (m.isPawfollowRequest && m.pawfollowPetName.isNotEmpty) {
        petName = m.pawfollowPetName;
        break;
      }
    }
    final sent = await showPawFollowRequestSheet(
      context,
      contactName: widget.contactName,
      contactImage: widget.contactImage,
      petName: petName,
      onSend: () => Get.find<OwnerRepository>()
          .requestLiveTrackingByConversation(
        conversationId: _thread667.actId,
      ),
    );
    if (!sent || !mounted) return;
    await chatController.loadChatMessages(
      widget.conversationId,
      contactName: widget.contactName,
    );
  }

  // ignore: unused_element
  Future<void> _onSuivreTapLegacy() async {
    try {
      final repo = Get.find<OwnerRepository>();

      // v23.1 part 70 — Bug 12 : Daniel "bouton suivre chat marche pas".
      // Previous logic only matched booking where sitter.name == contactName,
      // which fails when :
      //   - contactName has trailing spaces / slightly different casing
      //   - the provider is a walker (booking.sitter is the populated
      //     sitter struct ; for walker bookings it contains the walker
      //     but the model holds different name normalization)
      //   - or the booking has multiple statuses ('paid' but also
      //     'agreed', 'accepted'). We were too restrictive.
      // Now we relax : ANY booking that's at least 'paid' (whatever
      // status flag) AND whose provider name fuzzily matches.
      final bookings = await repo.getMyBookings();
      String norm(String s) =>
          s.trim().toLowerCase().replaceAll(RegExp(r'\s+'), ' ');
      final wantedName = norm(widget.contactName);
      final candidate = bookings
          .where((b) {
            final pay = (b.paymentStatus ?? '').toLowerCase();
            final st  = b.status.toLowerCase();
            if (pay != 'paid') return false;
            if (st == 'cancelled' || st == 'refunded' || st == 'completed') {
              return false;
            }
            return norm(b.sitter.name) == wantedName ||
                norm(b.sitter.name).contains(wantedName) ||
                wantedName.contains(norm(b.sitter.name));
          })
          .toList()
          // Most recent first.
          ..sort((a, b) => (b.updatedAt).compareTo(a.updatedAt));

      // v23.1.193 — Daniel : "chat rien changer aucun bouton". Avant on
      // n'ouvrait le sheet QUE si bookingId trouve via fuzzy match nom
      // → quand le match foirait (espaces, casse, walker vs sitter),
      // Daniel ne voyait rien. Maintenant on ouvre TOUJOURS le sheet :
      //   - Si booking trouve → onConfirm = requestLiveTracking(bookingId)
      //   - Sinon → onConfirm = requestLiveTrackingByConversation
      // Le sheet utilise booking pour les details si dispo, sinon
      // fallback sur les infos de la conversation (contact name + avatar).
      final BookingModel? booking =
          candidate.isNotEmpty ? candidate.first : null;
      if (mounted) {
        await Get.to(() => TrackingRequestSheet(
              booking: booking,
              fallbackContactName: widget.contactName,
              fallbackContactImage: widget.contactImage,
              onConfirm: () async {
                try {
                  // v23.1.256 — DEEP FIX : on envoie TOUJOURS via la
                  // conversation ouverte (backend permissif) pour que la carte
                  // atterrisse à coup sûr dans CE chat. Avant, le chemin
                  // booking (requestLiveTracking) pouvait créer la carte
                  // ailleurs ou échouer → "demande s'affiche dans aucun profil".
                  await repo.requestLiveTrackingByConversation(
                    conversationId: _thread667.actId,
                  );
                } catch (e) {
                  if (mounted) {
                    // v23.1.349 — Daniel (bug grave) : "service fini, la
                    // demande de suivi doit être bloquée avec un message
                    // 'refaites un service ou prenez PawFollow/PawFamily'".
                    // Le backend renvoie 410 TRACKING_ENDED → message clair
                    // traduit au lieu de l'erreur brute.
                    final raw = e.toString();
                    if (raw.contains('TRACKING_ENDED') ||
                        raw.contains('Service is over')) {
                      CustomSnackbar.showWarning(
                        title: 'tracking_service_over_title'.tr,
                        message: 'tracking_service_over_msg'.tr,
                      );
                    } else {
                      CustomSnackbar.showError(
                        title: 'follow_unavailable_title'.tr,
                        message: raw.replaceAll('ApiException:', '').trim(),
                      );
                    }
                  }
                  return;
                }
                if (mounted) {
                  CustomSnackbar.showSuccess(
                    title: 'pawfollow_request_sent_title'.tr,
                    message: 'pawfollow_request_sent_msg'.tr,
                  );
                  await chatController.loadChatMessages(
                    widget.conversationId,
                    contactName: widget.contactName,
                  );
                }
              },
            ));
      }
    } catch (e) {
      CustomSnackbar.showError(
        title: 'follow_unavailable_title'.tr,
        message: e.toString().replaceAll('ApiException:', '').trim(),
      );
    }
  }

  /// v23.1 part 240 — Daniel : "sur les 3 profile rajoute partager mon
  /// adresse pour rdv fais un truc styler pour les 3 profile qduand y
  /// font recuperer lanimal y senvoi ladresse directement dans le chat".
  /// POST /conversations/:id/share-address → cree un message
  /// type='address_share' visible cote owner + sitter/walker.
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
  /// Confirmation explicite, puis POST /conversations/:id/share-phone
  /// (role-agnostic) + feedback. Mirror de _onShareAddressTap.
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
              backgroundColor: _theme.accent, // 667 — couleur du rôle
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
      await chatController.loadChatMessages(
        widget.conversationId,
        contactName: widget.contactName,
      );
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
  // propres au rôle restent dans cet écran (owner).
  ChatRoleTheme get _theme => _thread667.theme; // 676 — mon rôle dans la demande montrée

  Widget? _specialCard(ChatMessageBase m) {
    if (m is ChatMessage && m.isPawfollowRequest) {
      return _buildPawfollowRequestCard(m, chatController);
    }
    return _thread667.cardOf(m); // 667 — rencontre gratuite
  }

  /// 676 — du début de la prestation au rendu ; entre amis, inchangé. [card] : pour la carte du haut (sinon menu « + »).
  bool _ownerFollowAllowed655({bool card = false}) {
    if (!card && _thread667.otherRole676.isNotEmpty) return false; // 676 — autre profil connecté
    final String peerId =
        pawFollowContactId(chatController.conversations, _thread667.followId);
    final h = pawFollowHeaderFor(chatController.currentChatMessages,
        conversationId: _thread667.followId, contactId: peerId);
    final bookings = Get.isRegistered<BookingsController>()
        ? Get.find<BookingsController>().bookings.toList()
        : const <BookingModel>[];
    final bool service = hasLivePaidBooking655(bookings,
        contactId: peerId, contactName: widget.contactName);
    return ownerFollowMenuVisible655(
      existingShare: shareStays676(h.kind, service: service, friend: chatIsFriend676(peerId), linked: card),
      paid: service,
    );
  }

  /// 667 — la pilule « Suivre » occupe déjà la place de « Ajouter ».
  bool get _followShown667 => _ownerFollowAllowed655();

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
        // ZOE 655 (06/12) — même règle que la pastille de l'en-tête : avant
        // une réservation payée, la demande arrivait chez un gardien qui n'a
        // plus « Partager ma position » (cul-de-sac).
        if (_ownerFollowAllowed655())
        ChatMenuItem(
          icon: Icons.location_on_rounded,
          label: 'follow_button_live_my_pet'.tr,
          subtitle: 'cs_action_pawfollow_sub'.tr,
          color: kPawFollowPurple,
          highlight: true,
          onTap: _onSuivreTap,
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
    // v604 (ZOE) — état SERVEUR par sens (socket `pawfollow:state`
    // + relecture), croisé avec mon direct et ce que la PawMap reçoit
    // de l'autre. Priorité à l'autre : son direct, puis son arrêt.
    final msgs = chatController.currentChatMessages;
    final h = pawFollowHeaderFor(
      msgs,
      conversationId: _thread667.followId,
      contactId: pawFollowContactId(
          chatController.conversations, _thread667.followId),
    );
    final ChatMessageBase? m = h.message;
    // 655 (ZOE P2 n°14), 676 — ni avant la prestation, ni après.
    // 676 — sous un autre profil que celui de cette réservation : un direct en cours se voit et s'arrête, rien de plus.
    if (_thread667.otherRole676.isNotEmpty && !h.live) return null;
    if (!_ownerFollowAllowed655(card: card)) return null;
    return PawFollowPill(
      inCard670: card,
      // 671 — c'est MOI qui partage : l'arrêt reste à un geste.
      onStop671: h.kind == PawFollowHeaderKind.myLive ? () => unawaited(_thread667.run(context, ChatAct667.gpsStop)) : null,
      key: ValueKey<String>('chat_pf_pill_${h.kind.name}'),
      icon: Icons.my_location_rounded,
      // v583 (lot A) — libellé court, jamais coupé (9 langues).
      label: 'c670_live'.tr,
      live: h.live,
      stoppedLabel: switch (h.kind) {
        PawFollowHeaderKind.myStopped => 'chat603_live_restart'.tr,
        PawFollowHeaderKind.peerStopped =>
          'chat603_live_stopped_ask'.tr,
        _ => null,
      },
      onTap: switch (h.kind) {
        PawFollowHeaderKind.peerLive ||
        PawFollowHeaderKind.myLive =>
          m != null ? () => _openLiveMap(m) : _onSuivreTap,
        PawFollowHeaderKind.myStopped => () =>
            unawaited(LiveShareStarter.startWithFeedback()),
        PawFollowHeaderKind.peerStopped ||
        PawFollowHeaderKind.none =>
          _onSuivreTap,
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
          // animé + « En direct · voir la carte » (ouvre la PawMap).
          // v603 (ZOE) — la pilule suit l'état RÉEL du partage (socket du
          // direct), plus seulement la demande acceptée : arrêté → « Relancer
          // le direct » (si c'est ma position) ou « Direct arrêté ·
          // redemander » (si c'est celle de l'autre).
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
        // 628 — bandeau « <Prénom> a candidaté à ta demande » + « Choisir
        // <prénom> et payer · prix » quand l'interlocuteur a candidaté
        // (parité site /chat). Column + Expanded hors de tout défilement.
        child: Column(
          children: [
            // 08/12 (ZOE, lot C) — résumé de la demande liée (animal,
            // créneau, prix, qui doit répondre) + « Voir la réservation » /
            // « Payer » quand c'est au propriétaire.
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
                Get.isRegistered<BookingsController>() ? Get.find<BookingsController>().bookings.toList() : const <BookingModel>[],
                contactId: pawFollowContactId(chatController.conversations, _thread667.actId),
                contactName: widget.contactName,
              ),
              role671: t.role,
              otherRole676: _thread667.otherRole676,
              acts671: () => acts671,
              onOpen671: (bool open) => _thread667.cardOpen671.value = open,
            );
            }),
            // 667 — UNE seule carte d'action : quand la carte de la rencontre
            // est là, elle porte « Réserver directement » (même récapitulatif).
            Obx(() {
              final MeetConv667? c = PreMeetStore667.convs[_thread667.actId];
              final bool card = PreMeetStore667.enabled.value &&
                  ((!_thread667.inviteHidden.value && showMeetInvite667(c)) ||
                      (c?.meet != null && (c!.meet!.open || c.meet!.accepted)));
              // Déjà payée ou terminée : plus rien à choisir ici.
              final String state = _thread667.ctx.value?.state ?? '';
              if (card || state == 'booking_paid' || state == 'booking_done') {
                return const SizedBox.shrink(key: ValueKey<String>('chat667_no_choose'));
              }
              return ChatChooseBanner628(
                conversationId: widget.conversationId,
                conversations: () => chatController.conversations,
                offlineApplicationId676: (_thread667.ctx.value?.offline676 ?? false) ? (_thread667.ctx.value?.applicationId ?? '') : '',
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
