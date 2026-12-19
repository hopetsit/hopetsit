// 667 — à droite de l'en-tête d'une conversation (maquettes `Conversations`) :
// « Ajouter » (rose) tant que la personne n'est pas une amie, puis « Envoyée »,
// puis rien ; et « ••• » = la relation, le signalement et le blocage.
// Même relation serveur que la fiche de l'interlocuteur (`FriendController`) ;
// une amitié ne donne AUCUN droit sur la position.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/friend_controller.dart';
import 'package:hopetsit/models/friendship_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667;
import 'package:hopetsit/views/chat_shared/chat_models.dart';
import 'package:hopetsit/views/chat_shared/chat_peer_sheet.dart';
import 'package:hopetsit/views/chat_shared/chat_session.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';

enum ChatFriend667 { unknown, none, sent, friend }

/// État de l'amitié avec [peerId]. Pure.
ChatFriend667 chatFriendOf667(String peerId, {required Iterable<Friendship> friends, required Iterable<Friendship> sent}) {
  final String id = peerId.trim().toLowerCase();
  if (id.isEmpty) return ChatFriend667.unknown;
  bool same(Friendship f) => (f.other?.id ?? '').trim().toLowerCase() == id;
  if (friends.any((Friendship f) => f.status == 'accepted' && same(f))) return ChatFriend667.friend;
  if (sent.any((Friendship f) => f.status == 'pending' && same(f))) return ChatFriend667.sent;
  return ChatFriend667.none;
}

class ChatRelation667 extends StatefulWidget {
  const ChatRelation667({
    super.key,
    required this.session,
    required this.conversationId,
    required this.contactName,
    required this.contactImage,
    required this.theme,
    this.onReport,
    this.room = true,
  });
  final ChatSession session;
  final String conversationId;
  final String contactName;
  final String contactImage;
  final ChatRoleTheme theme;
  final VoidCallback? onReport;

  /// Faux quand la pilule du suivi en direct prend déjà la place.
  final bool room;

  @override
  State<ChatRelation667> createState() => _ChatRelation667State();
}

class _ChatRelation667State extends State<ChatRelation667> {
  FriendController? _friends;
  bool _sending = false;
  bool _sentNow = false;

  @override
  void initState() {
    super.initState();
    try {
      _friends = Get.isRegistered<FriendController>() ? Get.find<FriendController>() : Get.put(FriendController());
    } catch (_) {/* sans amis lus : « ••• » seul */}
  }

  ChatConversationBase? get _conv => widget.session.conversationsRx.firstWhereOrNull((ChatConversationBase c) => c.id == widget.conversationId);

  Future<void> _add() async {
    final ChatConversationBase? c = _conv;
    if (_sending || c == null || _friends == null) return;
    setState(() => _sending = true);
    final String err = await _friends!.sendRequest(c.contactId, c.contactRole.isEmpty ? 'owner' : c.contactRole);
    if (!mounted) return;
    setState(() {
      _sending = false;
      _sentNow = err.isEmpty || err == 'ALREADY_PENDING';
    });
    if (err.isEmpty) {
      CustomSnackbar.showSuccess(title: 'common_success'.tr, message: 'pawmap_member_request_sent'.tr);
    } else if (err == 'ALREADY_PENDING' || err == 'ALREADY_ACCEPTED') {
      CustomSnackbar.showInfo(title: widget.contactName, message: 'pawmap_member_already'.tr);
    } else {
      CustomSnackbar.showError(title: 'common_error'.tr, message: 'pawmap_member_request_failed'.tr);
    }
  }

  void _menu() => unawaited(showChatPeerSheet(
        context,
        session: widget.session,
        conversationId: widget.conversationId,
        contactName: widget.contactName,
        contactImage: widget.contactImage,
        theme: widget.theme,
        onReport: widget.onReport,
      ));

  @override
  Widget build(BuildContext context) {
    final double w = MediaQuery.sizeOf(context).width;
    // « Ajouter » écrit si le nom tient à côté, sinon l'icône (même geste).
    final bool wide = w >= 375 && (w >= 430 || widget.contactName.length <= 12) && MediaQuery.textScalerOf(context).scale(10) < 12.5;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        if (widget.room && w >= 340 && _friends != null)
          Obx(() {
            final ChatFriend667 st = chatFriendOf667(
              _conv?.contactId ?? '',
              friends: _friends!.friends.toList(),
              sent: _friends!.outgoingRequests.toList(),
            );
            if (st == ChatFriend667.friend || st == ChatFriend667.unknown) return const SizedBox.shrink();
            final bool sent = st == ChatFriend667.sent || _sentNow;
            return _pill(context, sent: sent, wide: wide);
          }),
        IconButton(
          key: const ValueKey<String>('chat667_menu'),
          tooltip: 'chat667_menu_label'.tr,
          constraints: const BoxConstraints(minWidth: 44, minHeight: 44),
          onPressed: _menu,
          icon: Icon(Icons.more_horiz_rounded, size: 26, color: D667.ink(context)),
        ),
      ],
    );
  }

  Widget _pill(BuildContext context, {required bool sent, required bool wide}) {
    // 669 (Daniel : « le bouton rose plus joli ») — dégradé framboise et ombre douce tant qu'on peut l'ajouter ;
    // demande envoyée : pastille pâle, calme, avec une coche.
    final Color fg = sent ? D667.onTint(context, AppColors.raspberry) : Colors.white;
    final BorderRadius round = BorderRadius.circular(22);
    final String label = (sent ? 'chat667_friend_sent' : 'chat667_friend_add').tr;
    return Semantics(
      button: !sent,
      label: label,
      excludeSemantics: true,
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: round,
          color: sent ? D667.tint(context, AppColors.raspberry) : null,
          gradient: sent
              ? null
              : const LinearGradient(
                  begin: Alignment.topLeft, end: Alignment.bottomRight, colors: <Color>[Color(0xFFDE2D67), Color(0xFFB8164C)]),
          boxShadow: sent
              ? null
              : const <BoxShadow>[BoxShadow(color: Color(0x47DE2D67), blurRadius: 12, offset: Offset(0, 4))],
        ),
        child: Material(
        type: MaterialType.transparency,
        borderRadius: round,
        child: InkWell(
          key: const ValueKey<String>('chat667_add_friend'),
          borderRadius: round,
          onTap: sent || _sending ? null : () => unawaited(_add()),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 44, minWidth: 44),
            child: Padding(
              padding: EdgeInsets.symmetric(horizontal: wide ? 12 : 10),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                mainAxisAlignment: MainAxisAlignment.center,
                children: <Widget>[
                  if (_sending)
                    SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: fg))
                  else
                    Icon(sent ? Icons.check_rounded : Icons.person_add_alt_1_rounded, size: sent ? 20 : 21, color: fg),
                  if (wide) ...<Widget>[
                    const SizedBox(width: 6),
                    Text(label, maxLines: 1, style: inter667(size: 13.5, weight: FontWeight.w700, color: fg, height: 1.2)),
                  ],
                ],
              ),
            ),
          ),
        ),
        ),
      ),
    );
  }
}
