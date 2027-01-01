// 667 — CE QUE FAIT LA CONVERSATION, au même endroit pour les 3 rôles :
//   · la carte de Rex du fil (rencontre gratuite) ;
//   · la barre d'actions au-dessus de la saisie (deux raccourcis + « ••• ») ;
//   · les grandes fenêtres « Dates et prix », « Mon offre », « Plus d'actions ».
// Maquettes : `chat_667_daniel/recu` (Conversations, Etapes, Actions).
//
// Les raccourcis suivent l'ÉTAPE (contexte du serveur) et le rôle. Aucune
// nouvelle règle d'argent : chaque geste ouvre ce qui existe.
import 'package:hopetsit/utils/de_nom667.dart';
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/views/chat_shared/chat_pair676.dart';
import 'package:hopetsit/views/chat_shared/chat_role676.dart';
import 'package:hopetsit/views/chat_shared/chat_open0812.dart' show openBookingDetail0812;
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/services/live_map_service.dart';
import 'package:hopetsit/services/service_tracking_helper.dart';
import 'package:hopetsit/utils/map_ui_state.dart' show openPawMap;
import 'package:hopetsit/views/chat_shared/pawfollow_state604.dart' show PawFollowConvState, PawFollowStateStore;
import 'package:hopetsit/utils/slot663.dart' show clockText663, durationText663;
import 'package:hopetsit/views/booking/handover/handover_kit667.dart' show hoPet667;
import 'package:hopetsit/views/booking/handover/return_status667.dart' show bookingOf667;
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart' show BookingActions0812;
import 'package:hopetsit/widgets/app_dialog_kit.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/repositories/post_repository.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/services/pre_meet667.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/suivi661.dart' show ProviderApps661;
import 'package:hopetsit/utils/ux651.dart' show MyApplication651;
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667;
import 'package:hopetsit/views/chat_shared/chat_change667.dart';
import 'package:hopetsit/views/chat_shared/chat_context0812.dart';
import 'package:hopetsit/views/chat_shared/chat_models.dart';
import 'package:hopetsit/views/chat_shared/chat_session.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/views/meet667/book_now667.dart';
import 'package:hopetsit/views/meet667/meet_after667.dart' show AfterPrice667;
import 'package:hopetsit/views/meet667/meet_card667.dart';
import 'package:hopetsit/views/meet667/meet_kit667.dart';
import 'package:hopetsit/views/meet667/meet_sheet667.dart';
import 'package:hopetsit/views/meet667/rebook667.dart';
import 'package:hopetsit/views/meet667/why667.dart';
import 'package:hopetsit/views/notifications/notification_post_view_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart' show MyApplications651Screen;
import 'package:hopetsit/views/shared/availability_calendar_screen.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/report_dialog.dart';
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// Les gestes possibles dans une conversation.
enum ChatAct667 {
  book,
  pay,
  datesPrice,
  dates,
  price,
  priceDetail,
  candidates,
  request,
  myOffer,
  myPrice,
  myNet,
  availability,
  apply,
  meet,
  seeMeet,
  booking,
  photo,
  news,
  rebook,
  why,
  report,

  /// Suite du 17/12 : pendant une garde ou une balade, et retirer son offre.
  manage,
  map,
  gpsStart,
  gpsStop,
  withdraw,
}

/// Les deux raccourcis de la barre et le contenu de « ••• ». PURE (testée).
({List<ChatAct667> main, List<ChatAct667> more}) chatActs667({
  required bool isOwner,
  ChatContext0812? ctx,
  bool canMeet = false,
  bool hasMeet = false,
  bool canOffer = false,
  bool canMyPrice = false,
  bool peerIsProvider = false,

  /// L'animal est avec le prestataire (dossier commencé, pas encore rendu).
  bool inCare = false,
}) {
  final ChatAct667? meet = hasMeet ? ChatAct667.seeMeet : (canMeet ? ChatAct667.meet : null);
  List<ChatAct667> l(List<ChatAct667?> x) => <ChatAct667>[for (final ChatAct667? a in x) if (a != null) a];
  final String s = ctx?.state ?? '';
  final bool pending = s == 'application_waiting_owner' || s == 'offer_waiting_provider';

  if (ctx == null) {
    // Conversation sans demande : la rencontre, et réserver pour un propriétaire.
    if (isOwner && peerIsProvider) {
      return (main: l(<ChatAct667?>[ChatAct667.book, meet ?? ChatAct667.photo]), more: l(<ChatAct667?>[ChatAct667.photo, ChatAct667.why, ChatAct667.report]));
    }
    return (main: l(<ChatAct667?>[meet, ChatAct667.photo]), more: l(<ChatAct667?>[ChatAct667.photo, ChatAct667.report]));
  }
  if (ctx.isOwner) {
    if (pending && ctx.offline676) {
      // 676 (point 22) — demande masquée par la modération : le serveur refuserait le choix, on ne l'offre plus.
      return (main: l(<ChatAct667?>[meet, ChatAct667.photo]), more: l(<ChatAct667?>[ChatAct667.photo, ChatAct667.why, ChatAct667.report]));
    }
    if (pending) {
      return (
        main: l(<ChatAct667?>[ChatAct667.book, ctx.postId != null || canOffer ? ChatAct667.datesPrice : meet]),
        more: l(<ChatAct667?>[meet, ctx.postId != null ? ChatAct667.candidates : null, ChatAct667.photo, ChatAct667.why, ChatAct667.report]),
      );
    }
    return switch (s) {
      'booking_waiting_payment' => (
          main: l(<ChatAct667?>[ChatAct667.pay, meet ?? ChatAct667.booking]),
          more: l(<ChatAct667?>[ChatAct667.booking, canOffer ? ChatAct667.price : null, ChatAct667.photo, ChatAct667.why, ChatAct667.report]),
        ),
      'booking_waiting_provider' => (
          main: l(<ChatAct667?>[ChatAct667.booking, meet ?? ChatAct667.photo]),
          more: l(<ChatAct667?>[ChatAct667.photo, ChatAct667.why, ChatAct667.report]),
        ),
      'booking_paid' => (
          main: l(<ChatAct667?>[ChatAct667.booking, ChatAct667.photo]),
          more: l(<ChatAct667?>[ChatAct667.booking, ChatAct667.photo, ChatAct667.report]),
        ),
      'booking_done' => (
          main: l(<ChatAct667?>[ChatAct667.rebook, ChatAct667.booking]),
          more: l(<ChatAct667?>[ChatAct667.photo, meet, ChatAct667.report]),
        ),
      _ => (
          main: l(<ChatAct667?>[peerIsProvider ? ChatAct667.book : null, meet ?? ChatAct667.photo]),
          more: l(<ChatAct667?>[ctx.bookingId != null ? ChatAct667.booking : null, ChatAct667.photo, ChatAct667.why, ChatAct667.report]),
        ),
    };
  }
  // Gardien, promeneur.
  if (pending) {
    return (
      main: l(<ChatAct667?>[ChatAct667.myOffer, meet ?? ChatAct667.availability]),
      more: l(<ChatAct667?>[canMyPrice ? ChatAct667.myPrice : null, ChatAct667.request, ChatAct667.availability, ChatAct667.photo, ChatAct667.report]),
    );
  }
  return switch (s) {
    'request_open' => (
        main: l(<ChatAct667?>[ChatAct667.apply, meet ?? ChatAct667.availability]),
        more: l(<ChatAct667?>[ChatAct667.request, ChatAct667.availability, ChatAct667.photo, ChatAct667.report]),
      ),
    'booking_waiting_payment' || 'booking_waiting_provider' => (
        main: l(<ChatAct667?>[ChatAct667.booking, meet ?? ChatAct667.availability]),
        more: l(<ChatAct667?>[ChatAct667.availability, ChatAct667.photo, ChatAct667.report]),
      ),
    // Maquette « Gérer la balade » : tout ce qui se fait pendant la prestation.
    'booking_paid' when inCare => (
        main: l(<ChatAct667?>[ChatAct667.manage, ChatAct667.photo]),
        more: l(<ChatAct667?>[ChatAct667.news, ChatAct667.booking, ChatAct667.report]),
      ),
    'booking_paid' => (
        main: l(<ChatAct667?>[ChatAct667.photo, ChatAct667.news]),
        more: l(<ChatAct667?>[ChatAct667.booking, ChatAct667.availability, ChatAct667.report]),
      ),
    'booking_done' => (
        main: l(<ChatAct667?>[ChatAct667.booking, ChatAct667.photo]),
        more: l(<ChatAct667?>[ChatAct667.availability, meet, ChatAct667.report]),
      ),
    _ => (
        main: l(<ChatAct667?>[meet, ChatAct667.photo]),
        more: l(<ChatAct667?>[ctx.bookingId != null ? ChatAct667.booking : null, ChatAct667.availability, ChatAct667.report]),
      ),
  };
}

/// État partagé d'un écran de conversation.
class ChatThread667 {
  ChatThread667({
    required this.conversationId,
    required this.session,
    required this.contactName,
    required this.contactImage,
    required this.setDraft,
  });

  final String conversationId;
  final ChatSession session;

  // ── 676 — une seule conversation entre deux personnes ──
  /// Le profil connecté.
  String get connected => session.myRole;

  /// Le fil de la demande montrée ; null = vue par personne éteinte.
  ChatThread676? get _shown676 {
    ChatPairs676.tick.value;
    return shownThread676(conversationId);
  }

  /// Le vrai fil où l'on agit (rencontre, suivi, aide, signalement) ; [conversationId] sans vue par personne.
  String get actId => _shown676?.id ?? conversationId;

  /// MON rôle dans la demande montrée, jamais simplement le profil connecté.
  String get role {
    final ChatThread676? t = _shown676;
    if (t == null) return connected;
    final ChatContext0812? c = ctx.value;
    if (c != null) {
      if (c.isOwner) return 'owner';
      if (t.viewerSide == 'provider' && t.viewerRole.isNotEmpty) return t.viewerRole;
      return c.providerRole == 'walker' ? 'walker' : 'sitter';
    }
    return t.isFriend || t.viewerRole.isEmpty ? connected : t.viewerRole;
  }

  /// Mon rôle ici, s'il n'est PAS le profil connecté ('' sinon).
  String get otherRole676 => role == connected ? '' : role;

  ChatRoleTheme get theme => ChatRoleTheme.forRole(role);

  /// Le fil dont on montre le suivi en direct : un direct en cours d'abord (il doit toujours pouvoir s'arrêter), sinon
  /// la demande montrée.
  String get followId {
    final ChatPair676? p = ChatPairs676.of(conversationId);
    if (p == null) return conversationId;
    final String act = actId;
    for (final String id in <String>[act, ...p.ids]) {
      final PawFollowConvState? s = PawFollowStateStore.states[id];
      if (s != null && ((s.incoming.following && s.incoming.live) || (s.outgoing.following && s.outgoing.live))) return id;
    }
    return act;
  }

  /// Le fil d'un message, pour agir sur sa carte.
  String idOf(ChatMessageBase m) => ChatPairs676.of(conversationId)?.thread(m.conversationId)?.id ?? conversationId;

  MeetPeer667 peerOf676(String threadId) {
    final ChatThread676? t = ChatPairs676.of(conversationId)?.thread(threadId);
    return t == null || t.otherId.isEmpty ? peer : MeetPeer667(name: contactName, image: contactImage, id: t.otherId, role: t.otherRole);
  }

  Worker? _pair676;
  final Set<String> _watched676 = <String>{};
  final Set<String> _meets676 = <String>{};

  /// Chaque fil de la conversation a son suivi en direct et sa rencontre : on lit ceux qui viennent d'apparaître.
  void _follow676() {
    final ChatPair676? p = ChatPairs676.of(conversationId);
    if (p == null) return;
    for (final String id in p.ids) {
      if (id != conversationId && _watched676.add(id)) PawFollowStateStore.watch(id);
    }
    _loadMeets676(force: false);
  }

  void _loadMeets676({required bool force}) {
    final Set<String> ids = <String>{actId, for (final ChatMessageBase m in session.messagesRx) if (m.isPreMeet667) idOf(m)};
    for (final String id in ids) {
      if (_meets676.add(id) || force) unawaited(PreMeetStore667.loadConversation(id));
    }
  }

  /// Ce qui marche avec n'importe quel profil connecté ; le reste demande d'abord le bon profil.
  static const Set<ChatAct667> _anyRole676 = <ChatAct667>{
    ChatAct667.photo, ChatAct667.news, ChatAct667.why, ChatAct667.report, ChatAct667.map, ChatAct667.meet, ChatAct667.seeMeet, ChatAct667.booking, ChatAct667.gpsStop,
  };
  final String contactName;
  final String contactImage;

  /// Pose un texte dans le champ : jamais envoyé tout seul.
  final void Function(String text) setDraft;

  /// Contexte lu par le bandeau (`ChatContextBar0812.onContext`).
  final Rxn<ChatContext0812> ctx = Rxn<ChatContext0812>();
  final RxBool inviteHidden = false.obs;
  Worker? _messages;
  Worker? _shares;
  bool _sharing = false;
  Timer? _debounce;
  String _lastSeen = '';

  /// 669 (Daniel) — rappel « pas de coordonnées » en haut du fil. C'est le serveur qui le dit : vrai exactement
  /// quand il masque les numéros (pas entre amis, pas après le paiement). Pas de réponse : rien.
  final RxBool safeNotice669 = false.obs;

  bool get isOwner => theme.role == 'owner';
  Color get accent => theme.accent;

  MeetPeer667 get peer {
    final ChatThread676? t = _shown676;
    if (t != null && t.otherId.isNotEmpty) return MeetPeer667(name: contactName, image: contactImage, id: t.otherId, role: t.otherRole);
    for (final ChatConversationBase c in session.conversationsRx) {
      if (c.id == conversationId) {
        return MeetPeer667(name: contactName, image: contactImage, id: c.contactId, role: c.contactRole.trim().toLowerCase());
      }
    }
    return MeetPeer667(name: contactName, image: contactImage);
  }

  /// Rôle écrit sous le nom : la conversation, sinon la prestation en cours.
  String get peerRoleShown {
    final String r = peer.role;
    if (r.isNotEmpty) return r;
    if (!isOwner) return 'owner';
    final String service = ctx.value?.serviceType.toLowerCase() ?? '';
    return service.isEmpty ? '' : (service.contains('walk') ? 'walker' : 'sitter');
  }

  bool get _peerProvider => const <String>{'sitter', 'walker'}.contains(peer.role);
  String get _hideKey => 'meet667_hide_$conversationId';

  void start() {
    try {
      inviteHidden.value = GetStorage().read(_hideKey) == true;
    } catch (_) {/* sans stockage : la carte se montre */}
    _loadMeets676(force: false);
    if (connected != 'owner') unawaited(ProviderApps661.refresh(connected, minGap: const Duration(seconds: 20)));
    unawaited(BookingActions0812.reload(connected)); // « Gérer la balade »
    _follow676();
    _pair676 = ever<int>(ChatPairs676.tick, (_) => _follow676());
    _messages = ever<List<ChatMessageBase>>(session.messagesRx, (List<ChatMessageBase> l) {
      final String last = l.isEmpty ? '' : l.last.id;
      if (last == _lastSeen) return;
      _lastSeen = last;
      _debounce?.cancel();
      _debounce = Timer(const Duration(milliseconds: 900), () => _loadMeets676(force: true));
    });
    // 676 — le suivi de ce fil vient de se terminer : les réservations se relisent, le bouton part sans rouvrir l'écran.
    _shares = ever<Map<String, PawFollowConvState>>(PawFollowStateStore.states, (Map<String, PawFollowConvState> all) {
      final bool on = <String>{conversationId, ...?ChatPairs676.of(conversationId)?.ids}.any((String id) {
        final PawFollowConvState? s = all[id];
        return s != null && (s.incoming.following || s.outgoing.following);
      });
      if (_sharing && !on) unawaited(BookingActions0812.reload(connected));
      _sharing = on;
    });
  }

  void dispose() {
    _messages?.dispose();
    _shares?.dispose();
    _pair676?.dispose();
    _watched676.forEach(PawFollowStateStore.unwatch);
    _debounce?.cancel();
  }

  Future<void> reload() async {
    await PreMeetStore667.loadConversation(actId);
    await session.loadChatMessages(conversationId, contactName: contactName, contactImage: contactImage);
  }

  // ───────────────────────────── la carte du fil ─────────────────────────────

  /// Message `pre_meet_667` → la carte ; null = l'interrupteur est éteint (le
  /// texte lisible du serveur s'affiche comme un message).
  Widget? cardOf(ChatMessageBase m) {
    if (!m.isPreMeet667) return null;
    if (!PreMeetStore667.enabled.value) return null;
    return Obx(() {
      final Map<String, dynamic> md = PreMeetStore667.cards[m.id] ?? m.metadata;
      final String id = idOf(m); // 676 — la rencontre de SA réservation
      final ChatThread676? t = ChatPairs676.of(conversationId)?.thread(id);
      final MeetConv667? c = PreMeetStore667.convs[id];
      final bool owner = t == null || t.isFriend ? isOwner : t.viewerSide == 'owner';
      final PreMeet667? fromCard = PreMeet667.tryParse(<String, dynamic>{...md, 'conversationId': id, 'side': c?.side ?? (owner ? 'owner' : 'provider')});
      final PreMeet667? live = c?.meet;
      final PreMeet667? meet = (live != null && fromCard != null && live.id == fromCard.id) ? live : fromCard;
      if (meet == null) return const SizedBox.shrink();
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: MeetCard667(
          meet: meet,
          conv: c,
          peer: t == null ? peer : peerOf676(id),
          accent: t == null || t.isFriend || t.viewerRole.isEmpty ? accent : ChatRoleTheme.forRole(t.viewerRole).accent,
          onChanged: () => unawaited(reload()),
          onDraft: setDraft,
        ),
      );
    });
  }

  /// Au bout du fil : l'invitation, seulement s'il n'y a pas de rencontre.
  Widget footer({required bool keyboard}) => Obx(() {
        final MeetConv667? c = PreMeetStore667.convs[actId];
        if (!PreMeetStore667.enabled.value || inviteHidden.value || !showMeetInvite667(c)) return const SizedBox.shrink();
        // 670 (ZOE) — prestataire qui n'a pas encore postulé : « Postuler » est déjà ouvert en haut. Sur un petit téléphone, la
        // rencontre reste dans la barre du bas et les messages gardent la place.
        final ChatContext0812? k = ctx.value;
        final double tall = Get.context == null ? 1000 : MediaQuery.sizeOf(Get.context!).height;
        // 671 — la carte ouverte porte déjà « Rencontre ».
        if (!c!.isOwner && _covered671) return const SizedBox.shrink();
        if (keyboard && !c.isOwner && tall < 820 && k != null && chatActions0812(k).any((ChatCtxAction0812 a) => a != ChatCtxAction0812.seeBooking)) {
          return const SizedBox.shrink();
        }
        return Padding(
          padding: const EdgeInsets.only(top: 10, bottom: 6),
          child: MeetInvite667(
            conversationId: actId,
            conv: c,
            peer: peer,
            accent: accent,
            compact: keyboard,
            onChanged: () => unawaited(reload()),
            onHide: () {
              inviteHidden.value = true;
              try {
                GetStorage().write(_hideKey, true);
              } catch (_) {/* le choix vaut pour cet écran */}
            },
          ),
        );
      });

  // ───────────────────────────── la barre d'actions ─────────────────────────────

  bool get _hasMeet {
    final PreMeet667? m = PreMeetStore667.convs[actId]?.meet;
    return PreMeetStore667.enabled.value && m != null && (m.open || m.accepted);
  }

  bool get _canMeet => PreMeetStore667.enabled.value && PreMeetStore667.convs[actId]?.canPropose == true;

  ApplicationModel? get _app => applicationById667(ctx.value?.applicationId);
  MyApplication651? get _mine => isOwner ? null : myApplication667(theme.role, ctx.value?.applicationId);

  /// Le serveur n'accepte de retirer qu'une candidature encore sans réponse.
  bool get _canWithdraw => _mine?.status == 'pending' && (_mine?.bookingId ?? '').isEmpty;

  /// Le dossier de ce fil dans la liste du prestataire.
  BookingModel? get _booking => isOwner ? null : bookingOf667(ctx.value?.bookingId, theme.role);
  bool get inCare => _booking?.confirmationStatus == 'in_progress';
  bool get _walk => (ctx.value?.serviceType ?? '').toLowerCase().contains('walk') || theme.role == 'walker';

  ({List<ChatAct667> main, List<ChatAct667> more}) _acts() => chatActs667(
        isOwner: isOwner,
        ctx: ctx.value,
        canMeet: _canMeet,
        hasMeet: _hasMeet,
        canOffer: ownerCanOffer667(_app),
        canMyPrice: _mine?.canPropose665 == true,
        peerIsProvider: _peerProvider,
        inCare: inCare,
      );

  /// 671 — la carte du haut est ouverte (voir ChatContextBar0812.onOpen671).
  final RxBool cardOpen671 = false.obs;

  /// États où la carte ouverte porte déjà les boutons de la barre : une seule occurrence de « Postuler », « Payer »…
  bool get _covered671 {
    final String s = ctx.value?.state ?? '';
    return cardOpen671.value && (s == 'request_open' || s == 'booking_waiting_payment' || (!isOwner && s == 'application_waiting_owner'));
  }

  /// Boutons du fil montrés dans la carte ouverte, à la suite des siens. À lire dans un `Obx`.
  List<ChatCardAct671> cardActs671(BuildContext context) {
    final String s = ctx.value?.state ?? '';
    // 676 — connecté sous un autre profil : un bouton le dit et y mène.
    final String other = otherRole676;
    if (other.isNotEmpty) {
      return <ChatCardAct671>[
        ChatCardAct671(
          key: const ValueKey<String>('card676_role'),
          label: goRole676(other),
          icon: Icons.swap_horiz_rounded,
          onTap: () => unawaited(askRole676(context, role: other, conversationId: actId, accent: accent)),
        ),
      ];
    }
    if (isOwner || (s != 'request_open' && s != 'application_waiting_owner')) return const <ChatCardAct671>[];
    return <ChatCardAct671>[
      for (final ChatAct667 a in _acts().main)
        if (a != ChatAct667.apply)
          ChatCardAct671(
            key: ValueKey<String>('card671_${a.name}'),
            label: a == ChatAct667.myOffer ? 'c671_offer'.tr : labelOf(a, short: true),
            icon: iconOf(a),
            onTap: () => unawaited(run(context, a)),
          ),
    ];
  }

  /// 671 — « Plus d'options » du menu ••• : toutes les actions du fil, même quand la carte remplace la barre.
  Future<void> moreAll671(BuildContext context) {
    final acts = _acts();
    return more(context, <ChatAct667>[
      ...acts.main,
      for (final ChatAct667 a in acts.more)
        if (!acts.main.contains(a) && a != ChatAct667.report) a,
    ]);
  }

  Widget actionBar() => Obx(() {
        final bool covered = _covered671;
        final acts = _acts();
        if (covered) return const SizedBox(height: 4);
        return _ActionBar667(thread: this, main: acts.main, more: acts.more);
      });

  IconData iconOf(ChatAct667 a) => switch (a) {
        ChatAct667.book => Icons.event_available_rounded,
        ChatAct667.pay => Icons.credit_card_rounded,
        ChatAct667.datesPrice => Icons.edit_outlined,
        ChatAct667.dates => Icons.edit_calendar_rounded,
        ChatAct667.price || ChatAct667.myPrice => Icons.sell_outlined,
        ChatAct667.priceDetail || ChatAct667.myNet => Icons.receipt_long_rounded,
        ChatAct667.candidates => Icons.groups_2_outlined,
        ChatAct667.request => Icons.article_outlined,
        ChatAct667.myOffer => Icons.edit_outlined,
        ChatAct667.availability => Icons.calendar_month_rounded,
        ChatAct667.apply => Icons.send_rounded,
        ChatAct667.meet || ChatAct667.seeMeet => Icons.handshake_outlined,
        ChatAct667.booking => Icons.event_note_rounded,
        ChatAct667.photo => Icons.photo_camera_outlined,
        ChatAct667.news => Icons.favorite_border_rounded,
        ChatAct667.rebook => Icons.replay_rounded,
        ChatAct667.why => Icons.verified_user_outlined,
        ChatAct667.report => Icons.flag_outlined,
        ChatAct667.manage => _walk ? Icons.directions_walk_rounded : Icons.home_outlined,
        ChatAct667.map => Icons.place_outlined,
        ChatAct667.gpsStart => Icons.my_location_rounded,
        ChatAct667.gpsStop => Icons.podcasts_rounded,
        ChatAct667.withdraw => Icons.close_rounded,
      };

  String labelOf(ChatAct667 a, {bool short = false}) {
    final String first = peer.first;
    return switch (a) {
      ChatAct667.book => 'act667_book'.tr,
      ChatAct667.pay => ctx.value?.price == null ? 'owner_pay_now'.tr : 'c0812_pay'.tr.replaceAll('{price}', ctx.value!.price!.label),
      ChatAct667.rebook => short ? 'act667_rebook_short'.tr : 'act667_rebook'.tr.replaceAll('{name}', first),
      ChatAct667.meet => short ? 'act667_meet_short'.tr : 'act667_meet'.tr,
      ChatAct667.seeMeet => short ? 'act667_meet_short'.tr : 'act667_see_meet'.tr,
      ChatAct667.booking => short ? 'act667_booking_short'.tr : 'c0812_see_booking'.tr,
      ChatAct667.apply => 'apply661_apply'.tr,
      ChatAct667.photo => short ? 'act667_photo_short'.tr : 'act667_photo'.tr,
      ChatAct667.news => short ? 'act667_news_short'.tr : 'act667_news'.tr,
      ChatAct667.manage => short ? 'act667_manage_short'.tr : (_walk ? 'act667_walk' : 'act667_sit').tr,
      ChatAct667.gpsStart => 'act667_gps_start'.tr,
      ChatAct667.gpsStop => 'act667_gps_stop'.tr,
      _ => 'act667_${a.name}'.tr,
    };
  }

  Future<void> run(BuildContext context, ChatAct667 a) async {
    final ChatContext0812? c = ctx.value;
    if (otherRole676.isNotEmpty && !_anyRole676.contains(a)) {
      await askRole676(context, role: otherRole676, conversationId: actId, accent: accent);
      return;
    }
    switch (a) {
      case ChatAct667.book:
      case ChatAct667.pay:
        await bookNow667(context, ctx: c, peerId: peer.id, peerRole: peer.role);
        await reload();
      case ChatAct667.datesPrice:
        await _datesPrice(context);
      case ChatAct667.dates:
        if (c != null && await openChangeDates667(context, ctx: c, peerFirst: peer.first, accent: accent, onDraft: setDraft)) await reload();
      case ChatAct667.price:
        if (c?.applicationId != null && await openOwnerPrice667(context, applicationId: c!.applicationId!, peerFirst: peer.first, accent: accent)) await reload();
      case ChatAct667.priceDetail:
        await _priceDetail(context);
      case ChatAct667.candidates:
        if (c?.postId != null) {
          await PostCandidatesSheet.show(context: context, postId: c!.postId!, highlightApplicationId: c.applicationId);
          await reload();
        }
      case ChatAct667.request:
      case ChatAct667.apply:
        if (c?.postId != null) await _openPost(c!.postId!);
      case ChatAct667.myOffer:
        await _myOffer(context);
      case ChatAct667.myPrice:
        final MyApplication651? m = _mine;
        if (m != null && await openProviderPrice667(context, app: m, accent: accent)) {
          await ProviderApps661.refresh(theme.role);
          await reload();
        }
      case ChatAct667.myNet:
        await _myNet(context);
      case ChatAct667.availability:
        await Get.to(() => const AvailabilityCalendarScreen());
      case ChatAct667.meet:
        await _organize(context);
      case ChatAct667.seeMeet:
        await _seeMeet(context);
      case ChatAct667.booking:
        if (c?.bookingId != null) await openBookingDetail0812(c!.bookingId!, role: otherRole676);
      case ChatAct667.photo:
        await _photo(context);
      case ChatAct667.news:
        await _news(context);
      case ChatAct667.rebook:
        await _rebook();
      case ChatAct667.why:
        await openWhy667(context, accent);
      case ChatAct667.report:
        await report(context);
      case ChatAct667.manage:
        await _manage(context);
      case ChatAct667.map:
        openPawMap();
      case ChatAct667.gpsStart:
        await ServiceTrackingHelper.startForService();
      case ChatAct667.gpsStop:
        await _stopGps(context);
      case ChatAct667.withdraw:
        await _withdraw(context);
    }
  }

  /// « Signaler » : la fenêtre existante, avec le motif « Propose de payer en
  /// dehors de l'app ». La conversation n'est jamais copiée.
  Future<void> report(BuildContext context) => ReportDialog.show(
        context: context,
        targetType: 'profile',
        targetId: peer.id,
        conversationId: actId,
        offPlatform: true,
        initialReason: 'off_platform',
      );

  Future<void> _openPost(String id) async {
    try {
      final PostRepository repo = Get.isRegistered<PostRepository>() ? Get.find<PostRepository>() : PostRepository(Get.find<ApiClient>());
      final post = await repo.getPostById(id);
      if (post == null) throw StateError('demande introuvable');
      await Get.to(() => NotificationPostViewScreen(post: post));
      await reload();
    } catch (_) {
      CustomSnackbar.showInfo(title: 'notifications_title'.tr, message: 'notif602_post_gone'.tr);
    }
  }

  Future<void> _organize(BuildContext context) async {
    final MeetConv667? c = PreMeetStore667.convs[actId] ?? await PreMeetStore667.loadConversation(actId);
    if (c == null || !context.mounted) return;
    final PreMeet667? m = await showMeetSheet667(
      context,
      conversationId: actId,
      conv: c,
      peerName: contactName,
      peerImage: contactImage,
      accent: accent,
    );
    if (m != null) await reload();
  }

  /// La rencontre du fil, sans remonter la conversation.
  Future<void> _seeMeet(BuildContext context) => showRexSheet667<void>(
        context,
        accent: accent,
        title: 'meet667_eyebrow'.tr,
        sheetKey: const ValueKey<String>('meet667_view_sheet'),
        body: (BuildContext sheet) => Obx(() {
          final MeetConv667? c = PreMeetStore667.convs[actId];
          final PreMeet667? m = c?.meet;
          if (m == null) return const SizedBox.shrink();
          return MeetCard667(
            meet: m,
            conv: c,
            peer: peer,
            accent: accent,
            onChanged: () => unawaited(reload()),
            onDraft: (String t) {
              Navigator.of(sheet).pop();
              setDraft(t);
            },
          );
        }),
      );

  Widget _head(BuildContext context, RexPose667 pose) {
    final ChatContext0812? c = ctx.value;
    final String pet = chatPetsLabel0812(c?.petNames ?? const <String>[]);
    final String service = c == null ? '' : chatServiceTitle671(c, peer.first);
    return RexPanel667(
      accent: accent,
      eyebrow: '',
      title: <String>[pet, service].where((String s) => s.isNotEmpty).join(' · '),
      pose: pose,
      lines: <RexLine667>[if (c != null) RexLine667(chatSlotLabel0812(c))],
    );
  }

  Future<void> _sheet(
    BuildContext context, {
    required String title,
    required RexPose667 pose,
    required List<ChatAct667> acts,
    String note = '',
    String? bottomLabel,
    Future<void> Function()? onBottom,
  }) async {
    final ChatAct667? pick = await showRexSheet667<ChatAct667>(
      context,
      accent: accent,
      title: title,
      sheetKey: const ValueKey<String>('act667_sheet'),
      body: (BuildContext s) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          if (ctx.value != null) ...<Widget>[_head(s, pose), const SizedBox(height: 14)],
          for (final ChatAct667 a in acts)
            RexRow667(
              key: ValueKey<String>('act667_row_${a.name}'),
              icon: iconOf(a),
              label: labelOf(a),
              accent: accent,
              danger: a == ChatAct667.report,
              onTap: () => Navigator.of(s).pop(a),
            ),
          if (note.isNotEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Text(note, textAlign: TextAlign.center, style: inter667(size: 13.5, color: D667.soft(s))),
            ),
        ],
      ),
      bottom: bottomLabel == null
          ? null
          : (BuildContext s) => Primary661(
                key: const ValueKey<String>('act667_sheet_main'),
                label: bottomLabel,
                accent: accent,
                twoLines: true,
                onTap: () {
                  Navigator.of(s).pop();
                  if (onBottom != null) unawaited(onBottom());
                },
              ),
    );
    if (pick != null && context.mounted) await run(context, pick);
  }

  /// Maquette « Dates et prix » (propriétaire).
  Future<void> _datesPrice(BuildContext context) => _sheet(
        context,
        title: 'act667_datesPrice'.tr,
        pose: RexPose667.heart,
        acts: <ChatAct667>[
          if (ctx.value?.postId != null) ChatAct667.dates,
          if (ownerCanOffer667(_app)) ChatAct667.price,
          if (AfterPrice667.ofApplication(_app) != null) ChatAct667.priceDetail,
          if (_hasMeet) ChatAct667.seeMeet else if (_canMeet) ChatAct667.meet,
        ],
        note: 'act667_price_both'.tr.replaceAll('{name}', peer.first),
        bottomLabel: 'act667_see_request'.tr,
        onBottom: () => run(context, ChatAct667.candidates),
      );

  /// Maquette « Mon offre » (gardien, promeneur).
  Future<void> _myOffer(BuildContext context) => _sheet(
        context,
        title: 'act667_myOffer'.tr,
        pose: rexOf667(theme.role),
        acts: <ChatAct667>[
          ChatAct667.availability,
          if (_mine?.canPropose665 == true) ChatAct667.myPrice,
          if (_mine?.net != null) ChatAct667.myNet,
          if (_canWithdraw) ChatAct667.withdraw,
          if (_hasMeet) ChatAct667.seeMeet else if (_canMeet) ChatAct667.meet,
        ],
        note: 'act667_offer_note'.tr.replaceAll('{name}', peer.first),
        bottomLabel: 'act667_review_offer'.tr,
        onBottom: () async {
          await Get.to(() => MyApplications651Screen(role: theme.role, highlightId: ctx.value?.applicationId));
          await reload();
        },
      );

  /// « Retirer ma proposition » : route existante (`cancel-request`), après une
  /// confirmation. Une seule demande, même en double appui.
  bool _withdrawing = false;
  Future<void> _withdraw(BuildContext context) async {
    final MyApplication651? m = _mine;
    if (m == null || _withdrawing) return;
    _withdrawing = true;
    String f(String k) => k.tr.replaceAll('{name}', peer.first);
    try {
      final bool yes = await showAppConfirmDialog(
            context,
            title: 'wd667_t'.tr,
            message: f('wd667_b'),
            confirmLabel: 'wd667_yes'.tr,
            cancelLabel: 'wd667_keep'.tr,
            destructive: true,
            icon: Icons.undo_rounded,
            accent: accent,
          ) ==
          true;
      if (!yes) return;
      await Get.find<SitterRepository>().cancelApplicationRequest(applicationId: m.id);
      CustomSnackbar.showSuccess(title: 'act667_myOffer'.tr, message: 'wd667_done'.tr);
    } on ApiException catch (e) {
      // 409 : le propriétaire a déjà répondu ; 404 : déjà retirée.
      CustomSnackbar.showError(
        title: 'act667_myOffer'.tr,
        message: e.statusCode == 409 || e.statusCode == 404 ? f('wd667_late') : 'e0812_network'.tr,
      );
    } catch (_) {
      CustomSnackbar.showError(title: 'act667_myOffer'.tr, message: 'e0812_network'.tr);
    } finally {
      _withdrawing = false;
    }
    await ProviderApps661.refresh(theme.role);
    await reload();
  }

  LiveMapService? get _live => Get.isRegistered<LiveMapService>() ? Get.find<LiveMapService>() : null;

  /// Arrêter SEULEMENT le partage GPS : la prestation continue.
  Future<void> _stopGps(BuildContext context) async {
    final bool yes = await showAppConfirmDialog(
          context,
          title: 'walk667_stop_t'.tr,
          message: (_walk ? 'walk667_stop_walk' : 'walk667_stop_sit').tr.replaceAll('{name}', peer.first),
          confirmLabel: 'walk667_stop_yes'.tr,
          cancelLabel: 'walk667_keep'.tr,
          icon: Icons.location_off_outlined,
          accent: accent,
        ) ==
        true;
    if (!yes) return;
    await ServiceTrackingHelper.stopForService();
    CustomSnackbar.showSuccess(title: 'act667_gps_stop'.tr, message: 'walk667_stopped'.tr);
  }

  /// Maquette « Gérer la balade ». Deux gestes séparés : arrêter le partage GPS
  /// (la balade continue) et terminer la balade (fenêtre « Retour de Rex », qui
  /// confirme et arrête aussi le partage).
  Future<void> _manage(BuildContext context) async {
    final BookingModel? b = _booking;
    if (b == null) return;
    final String lang = Get.locale?.languageCode ?? 'fr';
    final DateTime? since = DateTime.tryParse(b.serviceStartedAt ?? b.handover?.pickupProviderAt ?? '')?.toLocal();
    final int minutes = since == null ? 0 : DateTime.now().difference(since).inMinutes;
    final String title = (_walk ? 'walk667_now_walk' : 'walk667_now_sit').tr.nom667('{pet}', hoPet667(b, isOwner: false)); // 677 — lu par le prestataire
    final ChatAct667? pick = await showRexSheet667<ChatAct667>(
      context,
      accent: accent,
      title: (_walk ? 'act667_walk' : 'act667_sit').tr,
      sheetKey: const ValueKey<String>('act667_manage_sheet'),
      body: (BuildContext s) {
        RexRow667 row(ChatAct667 a, {String sub = ''}) => RexRow667(
              key: ValueKey<String>('act667_row_${a.name}'),
              icon: iconOf(a),
              label: labelOf(a),
              sub: sub,
              accent: accent,
              onTap: () => Navigator.of(s).pop(a),
            );
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            RexPanel667(
              accent: accent,
              eyebrow: '',
              title: title,
              pose: rexOf667(theme.role),
              lines: <RexLine667>[
                if (since != null)
                  RexLine667(<String>[
                    'walk667_since'.tr.replaceAll('{time}', clockText663(since, lang)),
                    if (minutes > 0 && minutes < 24 * 60) durationText663(minutes, lang),
                  ].join(' · ')),
              ],
            ),
            const SizedBox(height: 14),
            row(ChatAct667.map),
            row(ChatAct667.photo),
            row(ChatAct667.news),
            if (_live == null)
              row(ChatAct667.gpsStart, sub: 'walk667_gps_off'.tr)
            else
              Obx(() {
                final bool on = _live!.broadcasting.value;
                return row(on ? ChatAct667.gpsStop : ChatAct667.gpsStart, sub: (on ? 'walk667_gps_on' : 'walk667_gps_off').tr);
              }),
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Text((_walk ? 'walk667_note_walk' : 'walk667_note_sit').tr,
                  textAlign: TextAlign.center, style: inter667(size: 13.5, color: D667.soft(s))),
            ),
          ],
        );
      },
      bottom: (BuildContext s) => Primary661(
        key: const ValueKey<String>('act667_end'),
        label: (_walk ? 'walk667_end_walk' : 'walk667_end_sit').tr,
        accent: accent,
        twoLines: true,
        onTap: () => Navigator.of(s).pop(ChatAct667.manage),
      ),
    );
    if (pick == null || !context.mounted) return;
    if (pick != ChatAct667.manage) return run(context, pick);
    // « Terminer » : la fenêtre du retour, qui confirme avant d'envoyer.
    await BookingActions0812.providerComplete(b, role: theme.role, accent: accent);
    await reload();
  }

  Future<void> more(BuildContext context, List<ChatAct667> acts) => _sheet(
        context,
        title: 'act667_more'.tr,
        pose: rexOf667(theme.role),
        acts: acts,
      );

  Future<void> _lines(BuildContext context, String title, List<({String label, String value, bool total})> rows, String note) =>
      showRexSheet667<void>(
        context,
        accent: accent,
        title: title,
        body: (BuildContext s) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            _head(s, rexOf667(theme.role)),
            const SizedBox(height: 14),
            Container(
              key: const ValueKey<String>('act667_price_lines'),
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
              decoration: BoxDecoration(color: D667.card(s), borderRadius: BorderRadius.circular(20)),
              child: Column(
                children: <Widget>[
                  for (final r in rows) ...<Widget>[
                    if (r.total) const Divider661(vertical: 4),
                    AmountRow661(label: r.label, value: r.value, total: r.total),
                  ],
                ],
              ),
            ),
            if (note.isNotEmpty) RexNote667(text: note, accent: accent),
          ],
        ),
      );

  Future<void> _priceDetail(BuildContext context) async {
    final AfterPrice667? p = AfterPrice667.ofApplication(_app);
    if (p == null) return;
    await _lines(context, 'act667_priceDetail'.tr, <({String label, String value, bool total})>[
      if (p.price != null) (label: 'meet667_l_price'.tr, value: p.money(p.price!), total: false),
      if (p.fee != null) (label: 'meet667_l_fee'.tr, value: p.money(p.fee!), total: false),
      (label: 'meet667_l_total'.tr, value: p.money(p.total), total: true),
    ], 'meet667_nodebit'.tr);
  }

  Future<void> _myNet(BuildContext context) async {
    final MyApplication651? m = _mine;
    if (m?.net == null) return;
    String f(double v) => CurrencyHelper.format(m!.currency, v);
    await _lines(context, 'act667_myNet'.tr, <({String label, String value, bool total})>[
      if (m!.total != null) (label: 'act667_owner_pays'.tr, value: f(m.total!), total: false),
      if (m.total != null && m.total! >= m.net!) (label: 'meet667_l_fee'.tr, value: f(m.total! - m.net!), total: false),
      (label: 'act667_you_get'.tr, value: f(m.net!), total: true),
    ], 'meet667_pay_note_provider'.tr);
  }

  Future<void> _photo(BuildContext context) async {
    final String? pick = await showRexSheet667<String>(
      context,
      accent: accent,
      title: 'act667_photo'.tr,
      body: (BuildContext s) => Column(
        children: <Widget>[
          RexRow667(icon: Icons.photo_camera_rounded, label: 'cs_action_camera'.tr, accent: accent, onTap: () => Navigator.of(s).pop('camera')),
          RexRow667(icon: Icons.photo_library_rounded, label: 'cs_action_photo'.tr, accent: accent, onTap: () => Navigator.of(s).pop('library')),
          RexRow667(icon: Icons.videocam_rounded, label: 'cs_action_video'.tr, sub: 'cs_video_limit'.tr, accent: accent, onTap: () => Navigator.of(s).pop('video')),
        ],
      ),
    );
    if (pick == 'camera') await session.takePhoto();
    if (pick == 'library') await session.pickPhotos();
    if (pick == 'video') await session.pickVideo();
  }

  /// « Donner des nouvelles » : un message prêt, à relire et à envoyer.
  Future<void> _news(BuildContext context) async {
    final String pet = chatPetsLabel0812(ctx.value?.petNames ?? const <String>[]);
    const List<(IconData, String)> items = <(IconData, String)>[
      (Icons.restaurant_rounded, 'meal'),
      (Icons.directions_walk_rounded, 'walk'),
      (Icons.bedtime_rounded, 'nap'),
      (Icons.sports_baseball_rounded, 'play'),
      (Icons.home_rounded, 'back'),
    ];
    final String? pick = await showRexSheet667<String>(
      context,
      accent: accent,
      title: 'act667_news'.tr,
      sheetKey: const ValueKey<String>('act667_news_sheet'),
      body: (BuildContext s) => Column(
        children: <Widget>[
          for (final (IconData, String) i in items)
            RexRow667(
              key: ValueKey<String>('news667_${i.$2}'),
              icon: i.$1,
              label: 'news667_${i.$2}'.tr,
              accent: accent,
              onTap: () => Navigator.of(s).pop(i.$2),
            ),
          RexRow667(icon: Icons.photo_camera_outlined, label: 'act667_photo'.tr, accent: accent, onTap: () => Navigator.of(s).pop('photo')),
        ],
      ),
    );
    if (pick == null || !context.mounted) return;
    if (pick == 'photo') {
      await _photo(context);
      return;
    }
    setDraft((pet.isEmpty ? 'news667_${pick}_t0' : 'news667_${pick}_t').tr.replaceAll('{pet}', pet));
  }

  Future<void> _rebook() async {
    final b = ownerBooking667(ctx.value?.bookingId);
    final Rebook667? r = b == null
        ? (_peerProvider
            ? Rebook667(providerId: peer.id, providerRole: peer.role, providerName: contactName, serviceType: ctx.value?.serviceType ?? '')
            : null)
        : Rebook667.of(b);
    if (r != null) await openRebook667(r);
  }
}

/// Deux raccourcis et « ••• » (un seul raccourci à 320 px ou texte agrandi).
class _ActionBar667 extends StatelessWidget {
  const _ActionBar667({required this.thread, required this.main, required this.more});
  final ChatThread667 thread;
  final List<ChatAct667> main;
  final List<ChatAct667> more;

  @override
  Widget build(BuildContext context) {
    final Color a = thread.accent;
    return Padding(
      key: const ValueKey<String>('act667_bar'),
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 10),
      child: LayoutBuilder(
        builder: (BuildContext context, BoxConstraints box) {
          final bool tight = box.maxWidth < 320 || MediaQuery.textScalerOf(context).scale(10) >= 12.5;
          final List<ChatAct667> shown = main.take(tight ? 1 : 2).toList();
          final List<ChatAct667> rest = <ChatAct667>[
            ...main.skip(shown.length),
            for (final ChatAct667 x in more)
              if (!main.contains(x)) x,
          ];
          return Row(
            children: <Widget>[
              for (final ChatAct667 x in shown) ...<Widget>[
                Expanded(child: _pill(context, x)),
                const SizedBox(width: 8),
              ],
              if (shown.isEmpty) const Spacer(),
              Semantics(
                button: true,
                label: 'act667_more'.tr,
                excludeSemantics: true,
                child: Material(
                  color: D667.tint(context, a),
                  borderRadius: BorderRadius.circular(23),
                  child: InkWell(
                    key: const ValueKey<String>('act667_more'),
                    borderRadius: BorderRadius.circular(23),
                    onTap: () => unawaited(thread.more(context, rest)),
                    child: SizedBox(
                      width: 52,
                      height: 46,
                      child: Icon(Icons.more_horiz_rounded, size: 24, color: D667.onTint(context, a)),
                    ),
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  Widget _pill(BuildContext context, ChatAct667 x) => Semantics(
        button: true,
        label: thread.labelOf(x),
        excludeSemantics: true,
        child: DecoratedBox(
          decoration: BoxDecoration(borderRadius: BorderRadius.circular(23), boxShadow: D667.cardShadow(context, thread.accent)),
          child: Material(
            color: D667.card(context),
            borderRadius: BorderRadius.circular(23),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              key: ValueKey<String>('act667_${x.name}'),
              onTap: () => unawaited(thread.run(context, x)),
              child: SizedBox(
                height: 46,
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: <Widget>[
                      Icon(thread.iconOf(x), size: 20, color: D667.accent(context, thread.accent)),
                      const SizedBox(width: 8),
                      Flexible(
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Text(
                            thread.labelOf(x, short: true),
                            maxLines: 1,
                            softWrap: false,
                            style: inter667(size: 14.5, weight: FontWeight.w700, color: D667.ink(context), height: 1.2),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      );
}
