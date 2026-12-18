// v565 — Daniel : « dans Messages, moderniser le bouton Nouvelle conversation ».
// v566 — Daniel : « améliorer le bouton nouvelle conversation » → plus élégant
// et moins encombrant : bouton flottant ROND de 56 à la couleur du rôle
// (dégradé doux, anneau blanc fin, ombre colorée, icône « nouveau message »)
// qui s'ÉTEND en pilule avec le libellé quand la liste est en haut ou à
// l'arrêt, et se replie en rond pendant le défilement (200 ms). Retour
// haptique. `expanded` est piloté par ChatListBody (ChatSession.newChatExpanded).
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';

class NewConversationButton extends StatelessWidget {
  const NewConversationButton({
    super.key,
    required this.theme,
    required this.onTap,
    this.expanded,
  });

  final ChatRoleTheme theme;
  final VoidCallback onTap;

  /// true = pilule avec libellé, false = rond. null = toujours étendu.
  final ValueListenable<bool>? expanded;

  static const double size = 56;
  static const double _ring = 1.5;

  @override
  Widget build(BuildContext context) {
    final listenable = expanded;
    if (listenable == null) return _button(context, true);
    return ValueListenableBuilder<bool>(
      valueListenable: listenable,
      builder: (context, isExpanded, _) => _button(context, isExpanded),
    );
  }

  Widget _button(BuildContext context, bool isExpanded) {
    // 667 — pilule en dégradé 135° du rôle, ombre douce teintée (comme le
    // bouton « Publier une demande » des accueils v2), plus de liseré blanc.
    final accent = theme.accent;
    final inner = size - 2 * _ring;
    final radius = BorderRadius.circular(size / 2);
    return Semantics(
      button: true,
      label: 'chat_new_conversation_btn'.tr,
      child: Container(
        height: size,
        decoration: BoxDecoration(
          gradient: theme.sentGradient,
          borderRadius: radius,
          boxShadow: D667.buttonShadow(context, accent),
        ),
        child: Material(
          color: Colors.transparent,
          borderRadius: radius,
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: () {
              HapticFeedback.lightImpact();
              onTap();
            },
            child: AnimatedSize(
              duration: const Duration(milliseconds: 200),
              curve: Curves.easeOutCubic,
              alignment: Alignment.centerRight,
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  SizedBox(
                    width: inner,
                    height: inner,
                    child: const Icon(
                      Icons.maps_ugc_rounded,
                      color: Colors.white,
                      size: 26,
                    ),
                  ),
                  if (isExpanded)
                    Padding(
                      padding: const EdgeInsets.only(right: 22),
                      child: ConstrainedBox(
                        constraints: BoxConstraints(maxWidth: 190.w),
                        child: OneLine657(child: Text(
                          'chat_new_conversation_btn'.tr,
                          maxLines: 1,
                          softWrap: false,
                          style: pop667(size: 16, weight: FontWeight.w600, color: Colors.white, height: 1.2, letterSpacing: 0),
                        )),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class StartConversationButton extends StatelessWidget {
  const StartConversationButton({
    super.key,
    required this.theme,
    required this.label,
    required this.onTap,
  });

  final ChatRoleTheme theme;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    // 667 — bouton principal des maquettes : pilule de 54 en dégradé du rôle,
    // ombre douce teintée, Poppins blanc.
    final accent = theme.accent;
    final radius = BorderRadius.circular(D667.hPrimary / 2);
    return ConstrainedBox(
      constraints: BoxConstraints(maxWidth: 340.w, minHeight: D667.hPrimary),
      child: Container(
        width: double.infinity,
        decoration: BoxDecoration(
          gradient: theme.sentGradient,
          borderRadius: radius,
          boxShadow: D667.buttonShadow(context, accent),
        ),
        child: Material(
          color: Colors.transparent,
          borderRadius: radius,
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: () {
              HapticFeedback.lightImpact();
              onTap();
            },
            child: Padding(
              padding: EdgeInsets.symmetric(horizontal: 22.w, vertical: 15),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.maps_ugc_rounded,
                      color: Colors.white, size: 22),
                  SizedBox(width: 10.w),
                  Flexible(
                    child: OneLine657(child: Text(
                      label,
                      maxLines: 1,
                      softWrap: false,
                      style: pop667(size: 17, weight: FontWeight.w600, color: Colors.white, height: 1.2, letterSpacing: 0),
                    )),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
