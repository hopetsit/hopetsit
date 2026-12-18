// v565 — avatar rond du chat + pastille de présence (point 10).
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';

bool chatIsHttp(String url) =>
    url.startsWith('http://') || url.startsWith('https://');

class ChatAvatar extends StatelessWidget {
  const ChatAvatar({
    super.key,
    required this.imageUrl,
    this.size = 48,
    this.online,
    this.borderColor,
    this.borderWidth = 1.5,
    this.accent,
  });

  /// 667 — couleur du rôle pour le fond d'un portrait sans photo (défaut :
  /// [borderColor], sinon le profil actif). Jamais un disque gris.
  final Color? accent;

  final String imageUrl;
  final double size;

  /// null = pas de pastille.
  final bool? online;
  final Color? borderColor;

  /// v583 — épaisseur de l'anneau (liste des conversations : anneau à la
  /// couleur du rôle, 2,5 px).
  final double borderWidth;

  @override
  Widget build(BuildContext context) {
    final s = size.w;
    // 667 — portrait des maquettes : anneau plein de la couleur du rôle, et
    // sans photo le disque pâle du rôle avec la silhouette dans son foncé.
    Color tone = AppColors.primaryColor;
    try {
      tone = accent ?? borderColor ?? AppColors.activeRoleAccent();
    } catch (_) {/* hors application : la marque */}
    final Widget silhouette = Icon(
      Icons.person_rounded,
      size: s * 0.55,
      color: D667.onTint(context, tone),
    );
    final avatar = Container(
      width: s,
      height: s,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: D667.slot(context, tone),
        border: borderColor != null
            ? Border.all(color: borderColor!, width: borderWidth)
            : null,
      ),
      clipBehavior: Clip.antiAlias,
      child: chatIsHttp(imageUrl)
          ? CachedNetworkImage(
              imageUrl: imageUrl,
              width: s,
              height: s,
              memCacheWidth: 160,
              fit: BoxFit.cover,
              placeholder: (_, __) => silhouette,
              errorWidget: (_, __, ___) => silhouette,
            )
          : silhouette,
    );
    if (online == null) return avatar;
    final dot = s * 0.28;
    return SizedBox(
      width: s,
      height: s,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          avatar,
          Positioned(
            right: -1,
            bottom: -1,
            child: Container(
              width: dot,
              height: dot,
              decoration: BoxDecoration(
                color: online! ? ChatRoleTheme.online : ChatRoleTheme.offline,
                shape: BoxShape.circle,
                // 667 — liseré de la couleur de la carte crème.
                border: Border.all(
                  color: D667.card(context),
                  width: 2.4,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
