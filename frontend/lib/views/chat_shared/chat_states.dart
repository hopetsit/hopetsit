// v565 — états vide / chargement / erreur du chat (liste et discussion).
import 'package:hopetsit/utils/server_error_message.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/views/chat_shared/new_conversation_button.dart';
import 'package:hopetsit/widgets/ui661.dart' show Secondary661;

// 667 (PAM, 15/12) — même famille que les accueils v2 : case d'icône teintée
// du rôle (coins 28), titre Poppins, texte brun, bouton pilule. Aucun gris.

/// Grande case d'icône teintée du rôle (états vide / erreur).
class _StateIcon667 extends StatelessWidget {
  const _StateIcon667({required this.icon, required this.accent});
  final IconData icon;
  final Color accent;

  @override
  Widget build(BuildContext context) => Container(
        width: 84,
        height: 84,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: D667.tint(context, accent),
          borderRadius: BorderRadius.circular(D667.rTile),
        ),
        child: Icon(icon, size: 38, color: D667.accent(context, accent)),
      );
}

class ChatLoadingState extends StatelessWidget {
  const ChatLoadingState({super.key, required this.theme, this.label});
  final ChatRoleTheme theme;
  final String? label;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 56,
            height: 56,
            padding: const EdgeInsets.all(15),
            decoration: BoxDecoration(
              color: D667.tint(context, theme.accent),
              shape: BoxShape.circle,
            ),
            child: CircularProgressIndicator(
              strokeWidth: 2.6,
              valueColor: AlwaysStoppedAnimation<Color>(
                D667.accent(context, theme.accent),
              ),
            ),
          ),
          if (label != null) ...[
            const SizedBox(height: 14),
            Text(
              label!,
              textAlign: TextAlign.center,
              style: inter667(size: 14, weight: FontWeight.w500, color: D667.soft(context)),
            ),
          ],
        ],
      ),
    );
  }
}

class ChatEmptyState extends StatelessWidget {
  const ChatEmptyState({
    super.key,
    required this.theme,
    required this.icon,
    required this.title,
    required this.body,
    this.action,
    this.actionLabel,
  });

  final ChatRoleTheme theme;
  final IconData icon;
  final String title;
  final String body;
  final VoidCallback? action;
  final String? actionLabel;

  @override
  Widget build(BuildContext context) {
    // ZOE 655 — clavier ouvert : la zone devient basse (« BOTTOM OVERFLOWED »).
    // On laisse défiler au lieu de déborder.
    return LayoutBuilder(
      builder: (context, box) => SingleChildScrollView(
        child: ConstrainedBox(
          constraints: BoxConstraints(
            minHeight: box.maxHeight.isFinite ? box.maxHeight : 0,
          ),
          child: _content(context),
        ),
      ),
    );
  }

  Widget _content(BuildContext context) {
    return Center(
      child: Padding(
        padding: EdgeInsets.symmetric(horizontal: 32.w, vertical: 24.h),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            _StateIcon667(icon: icon, accent: theme.accent),
            const SizedBox(height: 18),
            Text(
              title,
              textAlign: TextAlign.center,
              style: pop667(size: 21, color: D667.ink(context)),
            ),
            const SizedBox(height: 8),
            Text(
              body,
              textAlign: TextAlign.center,
              style: inter667(size: 15, color: D667.soft(context), height: 1.45),
            ),
            if (action != null && actionLabel != null) ...[
              const SizedBox(height: 24),
              // v566 — grand bouton centré « Démarrer une conversation ».
              StartConversationButton(
                theme: theme,
                label: actionLabel!,
                onTap: action!,
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class ChatErrorState extends StatelessWidget {
  const ChatErrorState({
    super.key,
    required this.theme,
    required this.title,
    required this.detail,
    required this.onRetry,
    this.locked = false,
  });

  final ChatRoleTheme theme;
  final String title;
  final String detail;
  final VoidCallback onRetry;
  final bool locked;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: SingleChildScrollView(
        padding: EdgeInsets.all(24.w),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            _StateIcon667(
              icon: locked ? Icons.lock_outline_rounded : Icons.wifi_off_rounded,
              accent: theme.accent,
            ),
            const SizedBox(height: 16),
            Text(
              title,
              textAlign: TextAlign.center,
              style: pop667(size: 19, color: D667.ink(context)),
            ),
            if (detail.isNotEmpty) ...[
              const SizedBox(height: 6),
              Text(
                displayError667(detail), // 667 — jamais un texte technique
                textAlign: TextAlign.center,
                style: inter667(size: 13.5, color: D667.soft(context)),
              ),
            ],
            const SizedBox(height: 20),
            ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 280),
              child: Secondary661(
                key: const ValueKey<String>('chat_retry667'),
                label: 'chat_retry'.tr,
                icon: Icons.refresh_rounded,
                accent: theme.accent,
                onTap: onRetry,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
