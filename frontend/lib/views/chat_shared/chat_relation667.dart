// 667 — à droite de l'en-tête d'une conversation (maquettes `Conversations`) :
// « Ajouter » (rose) tant que la personne n'est pas une amie, puis « Envoyée »,
// puis rien ; et « ••• » = la relation, le signalement et le blocage.
// Même relation serveur que la fiche de l'interlocuteur (`FriendController`) ;
// une amitié ne donne AUCUN droit sur la position.
import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/views/chat_shared/chat_peer_map605.dart' show chatPeerFriend, openFriendOnMap676;
import 'package:hopetsit/views/chat_shared/chat_pair676.dart';
import 'package:hopetsit/controllers/friend_controller.dart';
import 'package:hopetsit/models/friendship_model.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/chat_shared/chat_models.dart';
import 'package:hopetsit/views/chat_shared/chat_peer_sheet.dart';
import 'package:hopetsit/views/chat_shared/chat_session.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';

enum ChatFriend667 { unknown, none, sent, received, friend }

/// État de l'amitié avec [peerId]. Pure.
ChatFriend667 chatFriendOf667(String peerId,
    {required Iterable<Friendship> friends, required Iterable<Friendship> sent, Iterable<Friendship> received = const <Friendship>[]}) {
  final String id = peerId.trim().toLowerCase();
  if (id.isEmpty) return ChatFriend667.unknown;
  bool same(Friendship f) => (f.other?.id ?? '').trim().toLowerCase() == id;
  // 676 — reconnu aussi sous un autre de ses rôles, comme pour la carte.
  if (chatPeerFriend(friends, peerId) != null) return ChatFriend667.friend;
  if (sent.any((Friendship f) => f.status == 'pending' && same(f))) return ChatFriend667.sent;
  if (received.any((Friendship f) => f.status == 'pending' && same(f))) return ChatFriend667.received; // 670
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

    this.onMore,
    this.room = true,
  });
  final ChatSession session;
  final String conversationId;
  final String contactName;
  final String contactImage;
  final ChatRoleTheme theme;
  final VoidCallback? onReport;

  /// 671 — « Plus d'options » : les actions du fil, même quand la carte remplace la barre.
  final VoidCallback? onMore;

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

  ChatConversationBase? get _conv => widget.session.conversationsRx.firstWhereOrNull((ChatConversationBase c) => ChatPairs676.same(c.id, widget.conversationId));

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
      CustomSnackbar.showSuccess(title: 'c670_waiting', message: 'pawmap_member_request_sent');
    } else if (err == 'ALREADY_PENDING' || err == 'ALREADY_ACCEPTED') {
      CustomSnackbar.showInfo(title: widget.contactName, message: 'pawmap_member_already'.tr);
    } else {
      CustomSnackbar.showError(title: 'c670_fail', message: 'pawmap_member_request_failed');
      unawaited(_friends!.refresh()); // 670 — l'état vrai avant un nouvel essai
    }
  }

  /// 670 — invitation reçue : accepter ou refuser sans quitter la conversation.
  Future<void> _answer(bool yes) async {
    final Friendship? f = _friends?.incomingRequestFrom(_conv?.contactId ?? '');
    if (_sending || f == null) return;
    setState(() => _sending = true);
    final bool ok = yes ? await _friends!.accept(f.id) : await _friends!.decline(f.id);
    if (!mounted) return;
    setState(() => _sending = false);
    if (!ok) {
      CustomSnackbar.showError(title: 'common_error', message: 'fixes576_err_generic');
      unawaited(_friends!.refresh());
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
        onMore: widget.onMore,
      ));

  @override
  Widget build(BuildContext context) {
    final double w = MediaQuery.sizeOf(context).width;
    // « Ajouter en ami » écrit si le nom tient à côté, sinon l'icône (même geste, même libellé lu).
    // Mesuré : le nom n'est jamais coupé pour laisser la place au libellé.
    final TextScaler scaler = MediaQuery.textScalerOf(context);
    double textW(String t, TextStyle st) {
      final TextPainter p = TextPainter(text: TextSpan(text: t, style: st), textDirection: TextDirection.ltr, textScaler: scaler, maxLines: 1)..layout();
      final double v = p.width;
      p.dispose();
      return v;
    }

    const double chrome = 64 + 46 + 10 + 44 + 6 + 6; // retour, photo, marges, « ••• »
    final double nameW = textW(widget.contactName, pop667(size: 17, color: Colors.black, height: 1.2));
    final double left = w - chrome - nameW - 42;
    // Largeur du texte : une ligne, sinon deux (coupure à l'espace), sinon 0 = l'icône seule.
    double label(String key) {
      final TextStyle st = _labelStyle(Colors.black);
      final double one = textW(key.tr, st);
      if (one + 2 <= left) return one + 2;
      final List<String> words = key.tr.split(' ');
      if (words.length < 2) return 0;
      double best = one;
      for (int i = 1; i < words.length; i++) {
        best = math.min(best, math.max(textW(words.take(i).join(' '), st), textW(words.skip(i).join(' '), st)));
      }
      return best + 2 <= left ? best + 2 : 0;
    }

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        if (widget.room && w >= 340 && _friends != null)
          Obx(() {
            final ChatFriend667 st = chatFriendOf667(
              _conv?.contactId ?? '',
              friends: _friends!.friends.toList(),
              sent: _friends!.outgoingRequests.toList(),
              received: _friends!.incomingRequests.toList(),
            );
            return switch (st) {
              ChatFriend667.unknown => const SizedBox.shrink(),
              ChatFriend667.friend =>
                // 676 — « Voir sur la carte » un ami : un appui, ici (avant : en touchant sa photo, qui ouvre maintenant sa fiche).
                _pill(context,
                    id: 'friends',
                    label: 'c670_friends',
                    icon: Icons.location_on_rounded,
                    text: label('c670_friends'),
                    green: true,
                    hint: 'friends588_show_on_map',
                    onTap: () => openFriendOnMap676(context, _friends!.friends, _conv?.contactId ?? '', image: widget.contactImage)),
              ChatFriend667.received => Row(mainAxisSize: MainAxisSize.min, children: <Widget>[
                  _pill(context, id: 'accept', label: 'c670_accept', icon: Icons.check_rounded, text: 0, green: true, onTap: () => unawaited(_answer(true))),
                  const SizedBox(width: 4),
                  _pill(context, id: 'reject', label: 'c670_reject', icon: Icons.close_rounded, text: 0, onTap: () => unawaited(_answer(false))),
                ]),
              _ when st == ChatFriend667.sent || _sentNow =>
                _pill(context, id: 'sent', label: 'c670_waiting', icon: Icons.schedule_rounded, text: 0, green: true),
              _ => _pill(context, id: 'add', label: 'c670_add', icon: Icons.person_add_alt_1_rounded, text: label('c670_add'), onTap: () => unawaited(_add())),
            };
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

  /// Le même style pour mesurer et pour écrire : sinon un mot se coupait en deux (« Ajoute / r en »).
  static TextStyle _labelStyle(Color c) => inter667(size: 11.5, weight: FontWeight.w700, color: c, height: 1.15).copyWith(letterSpacing: 0);

  /// 670 (pack V3) — pastille pêche cerclée d'orange ; vert pâle quand c'est fait. Sans [onTap] : un état, pas un bouton.
  Widget _pill(BuildContext context,
      {required String id, required String label, required IconData icon, required double text, bool green = false, VoidCallback? onTap, String hint = ''}) {
    final bool dark = D667.dark(context);
    final Color fg = green
        ? (dark ? const Color(0xFF8FE5AE) : const Color(0xFF08663D))
        : (dark ? const Color(0xFFFFB794) : const Color(0xFFAB310B));
    final Color bg = green
        ? (dark ? const Color(0xFF12351F) : const Color(0xFFE2FAE9))
        : (dark ? const Color(0xFF45200F) : const Color(0xFFFFEAD9));
    final Color line = green
        ? (dark ? const Color(0xFF2E7A4A) : const Color(0xFF94E6BE))
        : (dark ? const Color(0xFFB4532A) : const Color(0xFFEE6B28));
    final bool busy = _sending && onTap != null;
    final bool wide = text > 0;
    return Semantics(
      button: onTap != null,
      label: hint.isEmpty ? label.tr : '${label.tr}, ${hint.tr}',
      excludeSemantics: true,
      child: Tooltip(
        message: hint.isNotEmpty ? hint.tr : (wide ? '' : label.tr),
        child: Material(
          color: bg,
          shape: StadiumBorder(side: BorderSide(color: line, width: 1.2)),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            key: ValueKey<String>(id == 'add' ? 'chat667_add_friend' : 'chat670_friend_$id'),
            onTap: _sending ? null : onTap,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 44, minWidth: 44),
              child: Padding(
                padding: EdgeInsets.symmetric(horizontal: wide ? 9 : 0),
                child: Row(mainAxisSize: MainAxisSize.min, mainAxisAlignment: MainAxisAlignment.center, children: <Widget>[
                  if (busy)
                    SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: fg))
                  else
                    Icon(icon, size: wide ? 18 : 20, color: fg),
                  if (wide) ...<Widget>[
                    const SizedBox(width: 4),
                    SizedBox(
                      width: text,
                      child: Text(label.tr, maxLines: 2, textAlign: TextAlign.center, style: _labelStyle(fg)),
                    ),
                  ],
                ]),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
