// v565 — en-tête de discussion : retour, avatar, nom, statut en ligne /
// vu il y a X (point 10), actions du rôle à droite.
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/status_bar667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart';
import 'package:hopetsit/views/chat_shared/chat_avatar.dart';
import 'package:hopetsit/views/chat_shared/chat_session.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/views/chat_shared/chat_time.dart';
import 'package:hopetsit/widgets/app_text.dart' show InterText;
import 'package:hopetsit/widgets/role_chip.dart' show roleLabelKey;

class ChatHeaderBar extends StatelessWidget implements PreferredSizeWidget {
  const ChatHeaderBar({
    super.key,
    required this.session,
    required this.theme,
    required this.contactName,
    required this.contactImage,
    this.actions = const [],
    this.onTitleTap,
    this.contactRole,
  });

  /// 667 — rôle de l'interlocuteur, écrit sous son nom dans SA couleur.
  /// Lu dans un `Obx` : il arrive avec la liste des conversations.
  final String Function()? contactRole;

  final ChatSession session;
  final ChatRoleTheme theme;
  final String contactName;
  final String contactImage;
  final List<Widget> actions;
  final VoidCallback? onTitleTap;

  @override
  Size get preferredSize => const Size.fromHeight(kToolbarHeight + 12);

  @override
  Widget build(BuildContext context) {
    // 667 (PAM, 15/12) — barre crème des pages empilées (même famille que la
    // fenêtre « Récapitulatif » des maquettes) : bouton rond teinté du rôle
    // pour revenir, portrait cerclé de la couleur du rôle, nom en Poppins,
    // présence en brun (vert quand la personne est en ligne). Heure foncée.
    final Color accent = theme.accent;
    return AppBar(
      elevation: 0,
      scrolledUnderElevation: 0,
      surfaceTintColor: Colors.transparent,
      backgroundColor: D667.page(context),
      systemOverlayStyle: StatusBar667.page(context),
      toolbarHeight: kToolbarHeight + 12,
      titleSpacing: 0,
      leadingWidth: 64,
      leading: Center(
        child: Semantics(
          button: true,
          label: MaterialLocalizations.of(context).backButtonTooltip,
          excludeSemantics: true,
          child: Material(
            color: D667.tint(context, accent),
            shape: const CircleBorder(),
            child: InkWell(
              key: const ValueKey<String>('chat667_back'),
              customBorder: const CircleBorder(),
              onTap: () => Navigator.of(context).maybePop(),
              child: SizedBox(
                width: 44,
                height: 44,
                child: Icon(Icons.arrow_back_ios_new_rounded,
                    color: D667.onTint(context, accent), size: 19),
              ),
            ),
          ),
        ),
      ),
      title: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTitleTap,
        child: Row(
          children: [
            Obx(() => ChatAvatar(
                  imageUrl: contactImage,
                  size: 46,
                  online: session.peerOnline.value,
                  borderColor: accent,
                  borderWidth: 2.5,
                )),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    contactName,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: pop667(size: 17, color: D667.ink(context), height: 1.2),
                  ),
                  const SizedBox(height: 2),
                  Obx(() {
                    final online = session.peerOnline.value;
                    final seen = session.peerLastSeen.value;
                    final String role = contactRole?.call() ?? '';
                    final bool known = const <String>{'owner', 'sitter', 'walker'}.contains(role);
                    final String presence = chatPresenceLabel(online, seen);
                    // 667 — le rôle d'abord ; « En ligne » écrit seulement s'il
                    // tient en entier (le point sur la photo le dit déjà).
                    return LayoutBuilder(builder: (BuildContext context, BoxConstraints box) {
                    // 18/12 (BOB) — « Hors ligne » / « En ligne » toujours affiché à côté
                    // du rôle, comme sur les planches validées : quand la place
                    // manque, OneLine657 réduit le texte au lieu de le retirer.
                    // 668 — plus assez large pour les deux à leur vraie taille
                    // (bouton « Partager ma position » à côté) : l'un sous
                    // l'autre. Avant, le rôle devenait minuscule.
                    final String roleText = known ? roleLabelKey(role).tr : '';
                    final TextStyle roleStyle = inter667(
                      size: 12.5,
                      weight: FontWeight.w700,
                      color: known ? D667.accent(context, D667.role(role).main) : D667.soft(context),
                      height: 1.2,
                    );
                    final TextStyle presStyle = inter667(
                      size: 12.5,
                      weight: online ? FontWeight.w600 : FontWeight.w500,
                      color: online ? D667.accent(context, D667.walker.main) : D667.soft(context),
                      height: 1.2,
                    );
                    double wide(String t, TextStyle st) {
                      final TextPainter p = TextPainter(
                        text: TextSpan(text: t, style: st),
                        textDirection: Directionality.of(context),
                        textScaler: MediaQuery.textScalerOf(context),
                        maxLines: 1,
                      )..layout();
                      final double w = p.width;
                      p.dispose();
                      return w;
                    }

                    final Widget roleLine = OneLine657(
                      child: Text(
                        roleText,
                        key: const ValueKey<String>('chat667_peer_role'),
                        maxLines: 1,
                        softWrap: false,
                        semanticsLabel: '$roleText, $presence',
                        style: roleStyle,
                      ),
                    );
                    final List<Widget> presLine = <Widget>[
                      Container(
                        width: 8,
                        height: 8,
                        decoration: BoxDecoration(
                          color: online ? ChatRoleTheme.online : ChatRoleTheme.offline,
                          shape: BoxShape.circle,
                        ),
                      ),
                      const SizedBox(width: 6),
                      Flexible(
                        child: OneLine657(child: Text(presence, maxLines: 1, softWrap: false, style: presStyle)),
                      ),
                    ];
                    if (known && wide(roleText, roleStyle) + wide(presence, presStyle) + 23 > box.maxWidth) {
                      return Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: <Widget>[roleLine, const SizedBox(height: 1), Row(mainAxisSize: MainAxisSize.min, children: presLine)],
                      );
                    }
                    return Row(mainAxisSize: MainAxisSize.min, children: <Widget>[
                      if (known) ...<Widget>[Flexible(child: roleLine), const SizedBox(width: 8)],
                      ...presLine,
                    ]);
                    });
                  }),
                ],
              ),
            ),
          ],
        ),
      ),
      actions: [...actions, const SizedBox(width: 4)],
    );
  }
}

/// Petit bouton d'action d'en-tête (pilule teintée + icône) — utilisé pour
/// le bouton « Suivre » / « Partager ma position » du rôle.
class ChatHeaderPill extends StatelessWidget {
  const ChatHeaderPill({
    super.key,
    required this.icon,
    required this.label,
    required this.onTap,
    required this.theme,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final ChatRoleTheme theme;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(right: 4.w),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: BorderRadius.circular(20.r),
          onTap: onTap,
          child: Container(
            constraints: BoxConstraints(maxWidth: 150.w),
            padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 6.h),
            // 667 — pilule en dégradé du rôle.
            decoration: BoxDecoration(
              gradient: theme.sentGradient,
              borderRadius: BorderRadius.circular(20.r),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(icon, size: 14.sp, color: Colors.white),
                SizedBox(width: 5.w),
                Flexible(
                  // v583 (lot A) — libellé JAMAIS coupé (norme boutons) :
                  // 2 lignes, coupure à l'espace, aucun « … ».
                  child: InterText(
                    text: label,
                    fontSize: 11.sp,
                    fontWeight: FontWeight.w800,
                    color: Colors.white,
                    maxLines: 2,
                    textAlign: TextAlign.center,
                    overflow: TextOverflow.visible,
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
