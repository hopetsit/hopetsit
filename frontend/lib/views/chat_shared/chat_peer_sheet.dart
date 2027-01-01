// v569 — Daniel : « dans le chat, si on clique sur le profil ou la photo de la
// personne, on peut la bloquer ou la demander en ami si elle ne l'est pas
// déjà ». Fiche ouverte depuis l'en-tête d'une discussion (3 rôles).
import 'package:hopetsit/views/service_provider/open_profile676.dart';
import 'package:hopetsit/views/chat_shared/chat_peer_map605.dart';
import 'package:hopetsit/views/chat_shared/chat_pair676.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/friend_controller.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart';
import 'package:hopetsit/widgets/ui661.dart' show Primary661, Secondary661;
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/views/chat_shared/chat_avatar.dart';
import 'package:hopetsit/views/chat_shared/chat_session.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/widgets/app_dialog_kit.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';

FriendController _friendController() => Get.isRegistered<FriendController>()
    ? Get.find<FriendController>()
    : Get.put(FriendController());

/// Ouvre la fiche du correspondant de [conversationId]. Sans identité connue
/// (très vieille conversation) on n'affiche rien plutôt qu'une fiche vide.
Future<void> showChatPeerSheet(
  BuildContext context, {
  required ChatSession session,
  required String conversationId,
  required String contactName,
  required String contactImage,
  required ChatRoleTheme theme,

  /// 667 — « Signaler » (motif « Propose de payer en dehors de l'app »).
  VoidCallback? onReport,
  VoidCallback? onMore,
}) async {
  String peerId = '';
  String peerRole = '';
  for (final c in session.conversationsRx) {
    if (c.id == conversationId) {
      peerId = c.contactId;
      peerRole = c.contactRole;
      break;
    }
  }
  // 676 — son profil dans la réservation montrée.
  final ChatThread676? t676 = shownThread676(conversationId);
  if (t676 != null && t676.otherId.isNotEmpty) {
    peerId = t676.otherId;
    peerRole = t676.otherRole;
  }
  if (peerId.isEmpty) return;

  final friends = _friendController();
  // État frais : la liste d'amis n'est pas forcément chargée depuis le chat.
  // ignore: discarded_futures
  friends.loadFriends();
  // ignore: discarded_futures
  friends.loadRequests();

  final blocked = await showModalBottomSheet<bool>(
    context: context,
    barrierColor: D667.veilOf(context), // 667 — voile brun
    useSafeArea: true,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (ctx) => _ChatPeerSheet(
      page: context,
      friends: friends,
      peerId: peerId,
      peerRole: peerRole.isEmpty ? 'owner' : peerRole,
      name: contactName,
      image: contactImage,
      theme: theme,
      onReport: onReport,
      online: session.peerOnline,
      onMore: onMore,
    ),
  );
  // Bloqué → on quitte la discussion (elle n'a plus lieu d'être ouverte).
  if (blocked == true && context.mounted) {
    Navigator.of(context).maybePop();
  }
}

class _ChatPeerSheet extends StatefulWidget {
  const _ChatPeerSheet({
    required this.page,
    required this.friends,
    required this.peerId,
    required this.peerRole,
    required this.name,
    required this.image,
    required this.theme,
    required this.online,
    this.onReport,
    this.onMore,
  });

  /// La page sous la feuille : ses messages s'y affichent une fois la feuille fermée.
  final BuildContext page;
  final RxBool online;
  final VoidCallback? onMore;
  final VoidCallback? onReport;
  final FriendController friends;
  final String peerId;
  final String peerRole;
  final String name;
  final String image;
  final ChatRoleTheme theme;

  @override
  State<_ChatPeerSheet> createState() => _ChatPeerSheetState();
}

class _ChatPeerSheetState extends State<_ChatPeerSheet> {
  bool _sending = false;
  bool _blocking = false;
  bool _justSent = false;

  /// 676 (point 8) — la photo, le nom et « Voir le profil » : la feuille se ferme, la fiche s'ouvre.
  void _profile676() {
    Navigator.of(context).pop();
    openProfile676(id: widget.peerId, role: widget.peerRole, name: widget.name, avatar: widget.image);
  }

  double _bottomInset(BuildContext context) => appBottomInset(context);

  Future<void> _addFriend() async {
    if (_sending) return;
    setState(() => _sending = true);
    final err = await widget.friends.sendRequest(widget.peerId, widget.peerRole);
    if (!mounted) return;
    setState(() {
      _sending = false;
      _justSent = err.isEmpty || err == 'ALREADY_PENDING';
    });
    if (err.isEmpty) {
      HapticFeedback.lightImpact();
      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'pawmap_member_request_sent'.tr,
      );
    } else if (err == 'ALREADY_PENDING' || err == 'ALREADY_ACCEPTED') {
      CustomSnackbar.showInfo(
        title: widget.name,
        message: 'pawmap_member_already'.tr,
      );
    } else {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'pawmap_member_request_failed'.tr,
      );
    }
  }

  Future<void> _block() async {
    if (_blocking) return;
    // v573 — dialogue maison (app_dialog_kit) : carte coins 22, disque rouge,
    // bouton « Bloquer » principal destructif. Logique inchangée.
    final ok = await showAppConfirmDialog(
      context,
      title: 'block_user_title'.tr,
      message: 'block_user_confirm_message'.tr,
      confirmLabel: 'block_user_action'.tr,
      cancelLabel: 'common_cancel'.tr,
      destructive: true,
      icon: Icons.block_rounded,
      accent: widget.theme.accent,
    );
    if (ok != true || !mounted) return;
    setState(() => _blocking = true);
    final done = await widget.friends.blockUser(
      targetUserId: widget.peerId,
      targetRole: widget.peerRole,
    );
    if (!mounted) return;
    setState(() => _blocking = false);
    if (done) {
      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'block_user_success'.tr,
      );
      Navigator.of(context).pop(true);
    } else {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'block_user_failed'.tr,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    // `accent` sert de FOND au bouton plein (texte blanc dessus) ; `accentOn`
    // sert au texte / à la bordure posés sur la feuille, illisibles en mode
    // sombre avec le rouge propriétaire ou le bleu gardien.
    final accent = widget.theme.accent;
    final accentText = widget.theme.accentOn(context);
    // 667 — feuille crème des maquettes (coins 32, poignée pâle du rôle),
    // portrait cerclé de la couleur du rôle, nom en Poppins, boutons pilule.
    return Container(
      decoration: BoxDecoration(
        color: sheetColor667(context),
        borderRadius: const BorderRadius.vertical(top: Radius.circular(D667.rSheet)),
      ),
      padding: EdgeInsets.fromLTRB(
          20.w, 12, 20.w, 18.h + _bottomInset(context)),
      // 676 — petit téléphone ou grand texte : la feuille défile au lieu de dépasser.
      child: SingleChildScrollView(child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          SheetHandle667(accent: accent),
          const SizedBox(height: 18),
          Semantics(
            button: true,
            hint: 'common_view_profile'.tr,
            child: GestureDetector(
              key: const ValueKey<String>('chat676_sheet_person'),
              behavior: HitTestBehavior.opaque,
              onTap: _profile676,
              child: Column(mainAxisSize: MainAxisSize.min, children: <Widget>[
                // 671 (ZOE) — le même point qu'en haut du chat (il restait « hors ligne »).
                Obx(() => ChatAvatar(
                      imageUrl: widget.image,
                      size: 80,
                      online: widget.online.value,
                      borderColor: accent,
                      borderWidth: 3,
                    )),
                const SizedBox(height: 12),
                Text(
                  widget.name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  textAlign: TextAlign.center,
                  style: pop667(size: 23, color: D667.ink(context)),
                ),
              ]),
            ),
          ),
          const SizedBox(height: 20),
          Obx(() {
            // Lectures directes des listes observables (règle GetX du projet).
            final isFriend = chatPeerFriend(widget.friends.friends, widget.peerId) != null; // 676 — sous n'importe lequel de ses rôles
            final pending = widget.friends.outgoingRequests.any((f) =>
                f.status == 'pending' &&
                (f.other?.id ?? '').trim().toLowerCase() ==
                    widget.peerId.trim().toLowerCase());
            if (isFriend || pending || _justSent) {
              return _StatePill(
                icon: isFriend
                    ? Icons.verified_user_rounded
                    : Icons.hourglass_top_rounded,
                label: isFriend
                    ? 'c670_friends'.tr // 671 — même mot que l'en-tête
                    : 'pawmap_member_request_sent'.tr,
                color: accentText,
              );
            }
            return _ActionButton(
              icon: Icons.person_add_alt_1_rounded,
              label: 'pawmap_member_add_friend'.tr,
              color: accent,
              filled: true,
              busy: _sending,
              onTap: _addFriend,
            );
          }),
          if (widget.onMore != null) ...[
            SizedBox(height: 10.h),
            Secondary661(
              key: const ValueKey<String>('chat671_more'),
              label: 'act667_more'.tr,
              icon: Icons.more_horiz_rounded,
              accent: widget.theme.accent,
              height: D667.hSecondary,
              onTap: () {
                Navigator.of(context).pop();
                widget.onMore!();
              },
            ),
          ],
          // 676 — « Voir sur la carte » un ami : aussi ici (petit téléphone : l'en-tête n'a pas la place de son bouton).
          Obx(() => chatPeerFriend(widget.friends.friends, widget.peerId) == null
              ? const SizedBox.shrink()
              : Padding(
                  padding: EdgeInsets.only(top: 10.h),
                  child: Secondary661(
                    key: const ValueKey<String>('chat676_map'),
                    label: 'friends588_show_on_map'.tr,
                    icon: Icons.location_on_rounded,
                    accent: widget.theme.accent,
                    height: D667.hSecondary,
                    onTap: () {
                      Navigator.of(context).pop();
                      openFriendOnMap676(widget.page, widget.friends.friends, widget.peerId, image: widget.image);
                    },
                  ),
                )),
          // 671, 676 — la fiche s'ouvre aussi d'ici, propriétaire compris.
          SizedBox(height: 10.h),
          Secondary661(
            key: const ValueKey<String>('chat671_profile'),
            label: 'ps0912_view_profile'.tr,
            icon: Icons.person_outline_rounded,
            accent: widget.theme.accent,
            height: D667.hSecondary,
            onTap: _profile676,
          ),
          if (widget.onReport != null) ...[
            SizedBox(height: 10.h),
            Secondary661(
              key: const ValueKey<String>('chat667_report'),
              label: 'report667_title'.tr,
              icon: Icons.flag_outlined,
              accent: widget.theme.accent,
              height: D667.hSecondary,
              onTap: () {
                Navigator.of(context).pop();
                widget.onReport!();
              },
            ),
          ],
          SizedBox(height: 10.h),
          _ActionButton(
            icon: Icons.block_rounded,
            label: 'block_user_action'.tr,
            color: AppColors.errorColor,
            filled: false,
            busy: _blocking,
            onTap: _block,
          ),
        ],
      )),
    );
  }
}

class _ActionButton extends StatelessWidget {
  const _ActionButton({
    required this.icon,
    required this.label,
    required this.color,
    required this.filled,
    required this.busy,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final Color color;
  final bool filled;
  final bool busy;
  final VoidCallback onTap;

  /// 667 — plein = pilule en dégradé du rôle (Primary661) ; sinon pilule
  /// pâle (rouge doux pour « Bloquer »). Même appui, même état « en cours ».
  @override
  Widget build(BuildContext context) {
    if (filled) {
      return Primary661(
        label: label,
        icon: icon,
        accent: color,
        loading: busy,
        onTap: busy ? null : onTap,
      );
    }
    final bool d = D667.dark(context);
    final bool red = color == AppColors.errorColor;
    return Secondary661(
      label: label,
      icon: icon,
      accent: color,
      loading: busy,
      background: red ? (d ? const Color(0xFF4A1A14) : const Color(0xFFFFE6E1)) : null,
      color: red ? (d ? const Color(0xFFFFB4A8) : const Color(0xFFB42318)) : null,
      height: D667.hSecondary,
      onTap: busy ? null : onTap,
    );
  }
}

class _StatePill extends StatelessWidget {
  const _StatePill({required this.icon, required this.label, required this.color});

  final IconData icon;
  final String label;
  final Color color;

  /// 667 — état (« déjà ami », « demande envoyée ») : pilule pâle du rôle,
  /// sans contour, texte dans le foncé du rôle.
  @override
  Widget build(BuildContext context) {
    final Color fg = D667.onTint(context, color);
    return Container(
      constraints: const BoxConstraints(minHeight: D667.hSecondary),
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: D667.tint(context, color),
        borderRadius: BorderRadius.circular(D667.hSecondary / 2),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(icon, color: fg, size: 18),
          const SizedBox(width: 8),
          Flexible(
            child: OneLine657(child: Text(
              label,
              maxLines: 1,
              softWrap: false,
              style: inter667(size: 15, weight: FontWeight.w700, color: fg, height: 1.2),
            )),
          ),
        ],
      ),
    );
  }
}
