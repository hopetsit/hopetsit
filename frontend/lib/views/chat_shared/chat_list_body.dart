// v565 — points 16 + 36 : liste des conversations modernisée, commune aux
// écrans owner (ChatScreen) et sitter/walker (SitterChatScreen).
// Avatar + point vert, aperçu, heure, badge non-lus, glisser pour supprimer,
// états chargement / vide / erreur, tirer pour rafraîchir.
import 'dart:async';

import 'package:hopetsit/views/team_chat676/team_chat_store676.dart';
import 'package:hopetsit/views/team_chat676/team_row676.dart';
import 'package:hopetsit/views/service_provider/open_profile676.dart';
import 'package:hopetsit/utils/name_dots655.dart' show masked655;
import 'package:hopetsit/utils/nbsp655.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/services/live_map_service.dart';
import 'package:hopetsit/services/pre_meet667.dart' show PreMeetStore667;
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart';
import 'package:hopetsit/views/chat_shared/chat_avatar.dart';
import 'package:hopetsit/views/chat_shared/chat_delete_sheet.dart';
import 'package:hopetsit/views/chat_shared/chat_list667.dart';
import 'package:hopetsit/views/chat_shared/chat_models.dart';
import 'package:hopetsit/views/chat_shared/chat_peer_map605.dart';
import 'package:hopetsit/views/chat_shared/chat_receipt_ticks.dart';
import 'package:hopetsit/views/chat_shared/chat_session.dart';
import 'package:hopetsit/views/chat_shared/chat_states.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/views/chat_shared/chat_time.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/rex667.dart';

class ChatListBody extends StatefulWidget {
  const ChatListBody({
    super.key,
    required this.session,
    required this.theme,
    required this.onOpen,
    this.onNewConversation,
    this.searching,
  });

  /// 667 — recherche ouverte depuis l'en-tête.
  final RxBool? searching;

  final ChatSession session;
  final ChatRoleTheme theme;
  final void Function(ChatConversationBase conversation) onOpen;
  final VoidCallback? onNewConversation;

  @override
  State<ChatListBody> createState() => _ChatListBodyState();
}

class _ChatListBodyState extends State<ChatListBody> {
  ChatSession get session => widget.session;
  ChatRoleTheme get theme => widget.theme;
  void Function(ChatConversationBase conversation) get onOpen => widget.onOpen;
  VoidCallback? get onNewConversation => widget.onNewConversation;

  // v566 — bouton « Nouvelle conversation » : pilule quand la liste est en
  // haut ou à l'arrêt, rond pendant le défilement.
  Timer? _idle;

  // 667 — filtre et recherche de la liste.
  ChatFilter667 _filter = ChatFilter667.all;
  final TextEditingController _query = TextEditingController();
  Worker? _searchWorker;

  void _setExpanded(bool v) {
    if (session.newChatExpanded.value != v) session.newChatExpanded.value = v;
  }

  bool _onScroll(ScrollNotification n) {
    if (n.metrics.axis != Axis.vertical) return false;
    final atTop = n.metrics.pixels <= 4;
    if (n is ScrollEndNotification) {
      _idle?.cancel();
      _idle = Timer(const Duration(milliseconds: 250), () {
        if (mounted) _setExpanded(true);
      });
    } else if (n is ScrollUpdateNotification && n.dragDetails != null ||
        n is ScrollStartNotification && n.dragDetails != null) {
      _idle?.cancel();
      _setExpanded(atTop);
    } else if (atTop) {
      _setExpanded(true);
    }
    return false;
  }

  @override
  void initState() {
    super.initState();
    // Après la frame : jamais de notification pendant un build.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _setExpanded(true);
    });
    unawaited(PreMeetStore667.loadMine()); // 667 — carte d'action
    unawaited(TeamChat676.resume()); // 676 — fil « HoPetSit »
    if (widget.searching != null) {
      _searchWorker = ever<bool>(widget.searching!, (bool on) {
        if (!on && _query.text.isNotEmpty && mounted) setState(_query.clear);
      });
    }
    // 610 — à l'ouverture de la liste, les directs des amis sont relus : la
    // pastille verte « en direct » est juste dès le premier écran.
    if (Get.isRegistered<LiveMapService>()) {
      unawaited(Get.find<LiveMapService>().refreshFriendPositions());
    }
  }

  @override
  void dispose() {
    _idle?.cancel();
    _searchWorker?.dispose();
    _query.dispose();
    super.dispose();
  }

  // v569 — confirmation dans une FEUILLE DU BAS moderne (plus d'AlertDialog
  // brut) : avatar + nom, titre, phrase honnête sur l'effet réel côté serveur.
  // Retour haptique dès que le geste déclenche la feuille (glisser ou appui
  // long), comme dans les apps de messagerie.
  Future<bool> _confirmDelete(
      BuildContext context, ChatConversationBase c) async {
    HapticFeedback.mediumImpact();
    return showChatDeleteSheet(
      context,
      contactName: c.contactName,
      contactImage: c.contactImage,
      theme: theme,
      isOnline: c.isOnline,
    );
  }

  /// Suppression OPTIMISTE : le contrôleur retire la ligne tout de suite puis
  /// appelle le serveur ; en cas d'échec il la remet (et affiche l'erreur).
  /// Ici on n'ajoute que la bannière de succès.
  Future<void> _delete(ChatConversationBase c) async {
    final ok = await session.deleteConversation(c.id);
    if (!ok) return;
    CustomSnackbar.showSuccess(
      title: 'chatdel569_deleted_title'.tr,
      message: 'chatdel569_deleted_body'.tr,
    );
  }

  @override
  Widget build(BuildContext context) {
    return Obx(() {
      final loading = session.isLoading.value;
      final error = session.errorMessage.value;
      final items = session.conversationsRx;
      if (loading && items.isEmpty) {
        return ChatLoadingState(theme: theme);
      }
      if (error.isNotEmpty && items.isEmpty) {
        final low = error.toLowerCase();
        final locked = low.contains('403') ||
            low.contains('permission') ||
            low.contains('forbidden');
        return ChatErrorState(
          theme: theme,
          locked: locked,
          title: locked
              ? 'chat_error_403_title'.tr
              : 'chat_error_loading_conversations'.tr,
          detail: error,
          onRetry: session.reloadConversations,
        );
      }
      // 676 — fil « HoPetSit » : ligne épinglée, ou entrée discrète ; éteint, rien ne change.
      final bool pinned676 = TeamChat676.pinned, invite676 = TeamChat676.invite;
      if (items.isEmpty) {
        final Widget empty = ChatEmptyState(
          theme: theme,
          icon: Icons.forum_rounded,
          title: 'cs_list_empty_title'.tr,
          body: 'cs_list_empty_body'.tr,
          action: onNewConversation,
          actionLabel:
              onNewConversation == null ? null : 'cs_start_conversation'.tr,
        );
        if (!pinned676 && !invite676) return empty;
        return Column(children: <Widget>[
          if (pinned676) Padding(padding: const EdgeInsets.fromLTRB(D667.gutter, 14, D667.gutter, 0), child: TeamRow676(theme: theme)),
          Expanded(child: empty),
          if (invite676) Padding(padding: EdgeInsets.fromLTRB(D667.gutter, 8, D667.gutter, 24 + appBottomInsetInsideSafeArea(context)), child: TeamStart676(theme: theme)),
        ]);
      }
      // 667 — filtres sur la vraie liste, recherche, UNE carte d'action.
      final bool searching = widget.searching?.value ?? false;
      final Set<String> friendIds = chatFriendIds667();
      final List<ChatConversationBase> all = items.toList();
      final List<ChatConversationBase> shown =
          filterChats667(all, filter: _filter, friendIds: friendIds, query: searching ? _query.text : '');
      final Widget head = Padding(
        padding: const EdgeInsets.only(bottom: 14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            ChatFilters667(
              accent: theme.accent,
              selected: _filter,
              unread: filterChats667(all, filter: ChatFilter667.unread).length + (pinned676 && TeamChat676.unread.value > 0 ? 1 : 0),
              friends: filterChats667(all, filter: ChatFilter667.friends, friendIds: friendIds).length,
              onSelected: (ChatFilter667 f) => setState(() => _filter = f),
            ),
            if (searching) ...<Widget>[
              const SizedBox(height: 10),
              ChatSearch667(controller: _query, accent: theme.accent, onChanged: (_) => setState(() {})),
            ],
          ],
        ),
      );
      final bool focus = _filter == ChatFilter667.all && !searching;
      // 676 — la ligne suit les filtres : « Non lus » si elle l'est, la recherche si son nom y répond, jamais « Amis ».
      final bool team676 = pinned676 &&
          switch (_filter) { ChatFilter667.all => true, ChatFilter667.unread => TeamChat676.unread.value > 0, ChatFilter667.friends => false } &&
          (!searching || 'team676_name'.tr.toLowerCase().contains(_query.text.trim().toLowerCase()));
      final int top676 = team676 ? 1 : 0;
      final int rows676 = shown.isEmpty ? (team676 ? 0 : 1) : shown.length;
      final bool end676 = invite676 && focus;
      return NotificationListener<ScrollNotification>(
        onNotification: _onScroll,
        child: RefreshIndicator(
        color: theme.accentOn(context),
        onRefresh: () => Future.wait<void>(<Future<void>>[session.reloadConversations(), TeamChat676.resume()]),
        child: ListView.separated(
          physics: const AlwaysScrollableScrollPhysics(),
          // v569 — dégagement sous la pilule du menu : sur le Samsung de
          // Daniel le SafeArea parent n'applique rien, la dernière
          // conversation finissait sous le menu + la barre système.
          // 667 — marges des maquettes (16), cartes espacées de 12.
          padding: EdgeInsets.fromLTRB(
              D667.gutter, 10, D667.gutter, 140.h + appBottomInsetInsideSafeArea(context)),
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          itemCount: rows676 + 2 + top676 + (end676 ? 1 : 0),
          separatorBuilder: (_, int i) => SizedBox(height: i < 2 ? 0 : 12),
          itemBuilder: (context, position) {
            if (position == 0) return head;
            if (position == 1) {
              return focus ? ChatFocusAuto667(role: theme.role, accent: theme.accent) : const SizedBox.shrink();
            }
            if (team676 && position == 2) return TeamRow676(theme: theme);
            if (end676 && position == rows676 + 2 + top676) return Padding(padding: const EdgeInsets.only(bottom: 44), child: TeamStart676(theme: theme)); // au-dessus du bouton flottant
            if (shown.isEmpty) {
              return Padding(
                padding: const EdgeInsets.only(top: 24),
                child: Column(
                  key: const ValueKey<String>('list667_none'),
                  children: <Widget>[
                    Rex667(rexOf667(theme.role), size: 120),
                    const SizedBox(height: 14),
                    Text(
                      (searching && _query.text.trim().isNotEmpty
                              ? 'list667_none'
                              : switch (_filter) {
                                  ChatFilter667.unread => 'list667_none_unread',
                                  ChatFilter667.friends => 'list667_none_friends',
                                  _ => 'list667_none',
                                })
                          .tr,
                      textAlign: TextAlign.center,
                      style: inter667(size: 16, weight: FontWeight.w600, color: D667.ink(context)),
                    ),
                  ],
                ),
              );
            }
            final c = shown[position - 2 - top676];
            return Dismissible(
              key: ValueKey('conv_${c.id}'),
              direction: DismissDirection.endToStart,
              // v569 — le geste doit être franc (pas de suppression au frôlement).
              dismissThresholds: const {DismissDirection.endToStart: 0.35},
              confirmDismiss: (_) => _confirmDelete(context, c),
              onDismissed: (_) => _delete(c),
              background: Container(
                alignment: Alignment.centerRight,
                padding: const EdgeInsets.only(right: 24),
                decoration: BoxDecoration(
                  color: AppColors.errorColor,
                  borderRadius: BorderRadius.circular(D667.rCard),
                ),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    const Icon(Icons.delete_outline_rounded,
                        color: Colors.white, size: 24),
                    const SizedBox(height: 3),
                    Text(
                      'cs_swipe_delete'.tr,
                      style: inter667(size: 12, weight: FontWeight.w700, color: Colors.white),
                    ),
                  ],
                ),
              ),
              child: _ConversationTile(
                conversation: c,
                session: session,
                theme: theme,
                onTap: () => onOpen(c),
                // Appui long → EXACTEMENT la même feuille que le glissement.
                onLongPress: () async {
                  if (await _confirmDelete(context, c)) {
                    await _delete(c);
                  }
                },
              ),
            );
          },
        ),
        ),
      );
    });
  }
}

class _ConversationTile extends StatelessWidget {
  const _ConversationTile({
    required this.conversation,
    required this.session,
    required this.theme,
    required this.onTap,
    required this.onLongPress,
  });

  final ChatConversationBase conversation;
  final ChatSession session;
  final ChatRoleTheme theme;
  final VoidCallback onTap;
  final VoidCallback onLongPress;

  /// 610 (03/10) — la pastille passe au VERT quand la personne partage sa position en direct (pas seulement « en ligne »).
  /// 676 (point 8) — la photo ouvre la fiche, en direct ou pas, ami ou pas ; le reste de la ligne ouvre la conversation.
  Widget _liveAwareAvatar(
      BuildContext context, ChatConversationBase c, Color roleAccent) {
    // 667 — portrait des maquettes : anneau plein de 3 à la couleur du rôle.
    Widget avatar(bool live) => ChatAvatar(
          key: ValueKey<String>('conv_avatar_${c.id}'),
          imageUrl: c.contactImage,
          size: 54,
          online: c.isOnline || live,
          borderColor: roleAccent,
          borderWidth: 3,
        );
    if (c.contactId.isEmpty) return avatar(false);
    return ProfileTap676(
      key: ValueKey<String>('conv_photo676_${c.id}'),
      id: c.contactId,
      role: c.contactRole,
      name: c.contactName,
      avatar: c.contactImage,
      child: !Get.isRegistered<LiveMapService>()
          ? avatar(false)
          : Obx(() {
              final LiveMapService live = Get.find<LiveMapService>();
              live.staleTick.value; // « en direct » expire tout seul (2 / 10 min)
              return avatar(chatPeerIsLive(c.contactId, live.friendPositions));
            }),
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = conversation;
    final unread = c.unreadCount > 0;
    // v566 — coches devant l'aperçu quand le dernier message est le mien
    // (le préfixe « Vous : » devient alors redondant).
    final status = c.lastMessageMine && c.lastMessage.isNotEmpty
        ? c.lastMessageStatus
        : null;
    var preview = masked655(c.lastMessage);
    if (status != null) {
      final youPrefix = label671('cs_you'.tr);
      if (preview.startsWith(youPrefix)) {
        preview = preview.substring(youPrefix.length);
      }
    }
    // 667 (maquettes « accueils v2 ») — carte crème SANS contour, coins 26,
    // ombre douce teintée du rôle ; la couleur du rôle reste portée par
    // l'anneau du portrait, le nom et l'aperçu d'une conversation non lue
    // (règle v583 de Daniel) et la pastille de non-lus en dégradé.
    final roleAccent = theme.accent;
    final roleInk = theme.accentOn(context);
    final BorderRadius radius = BorderRadius.circular(D667.rCard);
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: radius,
        boxShadow: D667.cardShadow(context, roleAccent),
      ),
      child: Material(
        color: D667.card(context),
        borderRadius: radius,
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          onLongPress: onLongPress,
          splashColor: D667.tint(context, roleAccent).withValues(alpha: 0.6),
          highlightColor: D667.tint(context, roleAccent).withValues(alpha: 0.4),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(14, 14, 16, 14),
            child: Row(
              children: [
                _liveAwareAvatar(context, c, roleAccent),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.center,
                        children: [
                          Expanded(
                            child: Text(
                              c.contactName,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              // Non lu : nom à la couleur du rôle (v583).
                              style: pop667(
                                size: 16,
                                weight: unread ? FontWeight.w800 : FontWeight.w700,
                                color: unread ? roleInk : D667.ink(context),
                                height: 1.25,
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            chatListTime(context, c.lastMessageTime),
                            style: inter667(
                              size: 12.5,
                              weight: unread ? FontWeight.w700 : FontWeight.w500,
                              color: unread ? roleInk : D667.soft(context),
                              height: 1.2,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Row(
                        children: [
                          if (status != null) ...[
                            ChatReceiptTicks(
                              status: status,
                              greyColor: D667.soft(context),
                              size: 16,
                            ),
                            const SizedBox(width: 4),
                          ],
                          Expanded(
                            child: Text(
                              c.lastMessage.isNotEmpty
                                  ? preview
                                  : chatPresenceLabel(c.isOnline, c.lastSeenAt),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              // Non lu : aperçu à la couleur du rôle (v583) ;
                              // lu : brun discret des maquettes (jamais gris).
                              style: inter667(
                                size: 14,
                                weight: unread ? FontWeight.w600 : FontWeight.w400,
                                color: unread ? roleInk : D667.soft(context),
                                height: 1.3,
                              ),
                            ),
                          ),
                          if (unread) ...[
                            const SizedBox(width: 8),
                            RoseBadge667(c.unreadCount),
                          ],
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
