// v584 (révision PawMap du 25/09, point 8) — barre du bas des fiches GARDIEN
// et PROMENEUR (ouvertes depuis la carte, l'accueil et les listes).
// Daniel : « Réserver en PREMIER, avec le prix dedans ; le chat en second,
// plus petit ». Widget PUR : les écrans fournissent les tarifs (PawProviderRates,
// devise du prestataire) et les rappels. Bouton signature (dégradé du rôle),
// jamais coupé (9 langues, 320 / 375 px), au-dessus de la barre Samsung
// (`PublicProfileActionBar` → `appBottomInset`).
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';

import '../../../utils/app_colors.dart';
import '../../../utils/pawmap_theme.dart';
import '../../map/pawmap_rates.dart';
import '../../map/widgets/pawmap_buttons.dart';
import '../../map/widgets/pawmap_pins.dart';
import 'public_profile_kit.dart';
import '../../chat_shared/chat_open0812.dart'; // 08/12 lot C

class ProviderActionBar extends StatelessWidget {
  const ProviderActionBar({
    super.key,
    required this.role,
    required this.rates,
    required this.onBook,
    required this.onMessage,
    this.canBook = true,
    this.noRate668 = false,
    this.onAsk671,
    this.askFirst = false,
    this.messageLocked = false,
    this.messageLoading = false,
    this.messageName,
  });

  /// 'sitter' | 'walker' — couleur du bouton.
  final String role;
  final PawProviderRates rates;
  final VoidCallback onBook;
  final VoidCallback? onMessage;

  /// false = Message seul. v586 (point 8) : les écrans ne s'en servent plus —
  /// Réserver est proposé à TOUS les spectateurs, sauf sur sa propre fiche
  /// (où la barre n'est pas affichée du tout).
  final bool canBook;

  /// 668 — aucun tarif réservable : « Tarif à venir » à la place de
  /// « Réserver » (la demande aurait été refusée à l'envoi), Message reste.
  final bool noRate668;

  /// 671 — sans tarif : « Envoyer une demande », il proposera son prix. Null = le texte seul.
  final VoidCallback? onAsk671;

  /// « Demander une réservation » quand il faut d'abord une demande acceptée.
  final bool askFirst;
  final bool messageLocked;
  final bool messageLoading;

  /// 08/12 (ZOE, lot C, §3) — prénom de la personne : le chat devient un lien
  /// lisible « Écrire à [prénom] » SOUS « Réserver » (Réserver reste premier,
  /// le chat second et plus petit — règle 584 de Daniel). Null = ancien rond.
  final String? messageName;

  @override
  Widget build(BuildContext context) {
    final Color color = PawMapLegend.roleColor(role);
    final String? from = rates.fromLabel;
    final Widget message = _MessageButton(
      color: color,
      locked: messageLocked,
      loading: messageLoading,
      onTap: onMessage,
      compact: canBook,
    );
    if (!canBook) {
      return PublicProfileActionBar(child: message);
    }
    final String? writeName = (messageName ?? '').trim().isEmpty ? null : messageName!.trim();
    final Widget book = noRate668
        ? Padding(
            key: const ValueKey<String>('provider_no_rate668'),
            padding: EdgeInsets.symmetric(vertical: 8.h),
            child: Column(mainAxisSize: MainAxisSize.min, children: <Widget>[
              Text(
                ((rates.visit ?? 0) > 0 ? 'near668_sub_visit' : 'near668_no_rate').tr,
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 15.sp, fontWeight: FontWeight.w800, color: AppColors.textPrimary(context)),
              ),
              if (onAsk671 != null) ...<Widget>[
                SizedBox(height: 8.h),
                PawSignatureButton(
                  key: const ValueKey<String>('provider_ask671'),
                  label: 'send_request_title'.tr,
                  icon: Icons.send_rounded,
                  color: color,
                  onTap: onAsk671!,
                ),
              ],
            ]),
          )
        : PawSignatureButton(
        key: const ValueKey<String>('provider_book'),
        label: askFirst
            ? 'pawmap_profile_ask_booking'.tr
            : (from == null
                ? 'pawmap_member_book'.tr
                : 'pawmap_book_from'.trParams({'price': from})),
        icon: Icons.event_available_rounded,
        color: color,
        action: PawButtonAction.book,
        onTap: onBook,
      );
    if (writeName != null && !messageLocked) {
      return PublicProfileActionBar(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            book,
            SizedBox(height: 4.h),
            _WriteLink0812(
              label: ChatOpen0812.writeLabel(writeName),
              color: color,
              loading: messageLoading,
              onTap: onMessage,
            ),
          ],
        ),
      );
    }
    return PublicProfileActionBar(
      secondary: [message],
      child: book,
    );
  }
}

/// 08/12 (ZOE, lot C) — lien « Écrire à [prénom] » sous « Réserver ».
class _WriteLink0812 extends StatelessWidget {
  const _WriteLink0812({
    required this.label,
    required this.color,
    required this.loading,
    required this.onTap,
  });
  final String label;
  final Color color;
  final bool loading;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final Color ink = AppColors.accentOn(context, color);
    return Semantics(
      button: true,
      label: label,
      child: InkWell(
        key: const ValueKey<String>('provider_message'),
        borderRadius: BorderRadius.circular(14.r),
        onTap: loading ? null : onTap,
        child: SizedBox(
          height: 40.h,
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: <Widget>[
              if (loading)
                SizedBox(
                  width: 16.w,
                  height: 16.w,
                  child: CircularProgressIndicator(strokeWidth: 2, color: ink),
                )
              else
                Icon(Icons.chat_bubble_rounded, size: 17.sp, color: ink),
              SizedBox(width: 8.w),
              Flexible(
                child: Text(
                  label,
                  key: const ValueKey<String>('provider_message_label'),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 14.sp,
                    fontWeight: FontWeight.w800,
                    color: ink,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _MessageButton extends StatelessWidget {
  const _MessageButton({
    required this.color,
    required this.locked,
    required this.loading,
    required this.onTap,
    required this.compact,
  });
  final Color color;
  final bool locked;
  final bool loading;
  final VoidCallback? onTap;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final String label = locked
        ? 'sitter_detail_unlock_after_payment'.tr
        : 'pawmap_profile_message'.tr;
    if (!compact) {
      return PawSignatureButton(
        key: const ValueKey<String>('provider_message'),
        kind: PawButtonKind.secondary,
        label: label,
        icon: locked ? Icons.lock_rounded : Icons.chat_bubble_rounded,
        color: color,
        loading: loading,
        enabled: !locked && onTap != null,
        onTap: onTap,
      );
    }
    // Petit : rond 48 avec l'icône + libellé court sous forme d'infobulle
    // (le bouton Réserver garde toute la largeur utile).
    return Tooltip(
      message: label,
      child: Semantics(
        button: true,
        label: label,
        child: GestureDetector(
          key: const ValueKey<String>('provider_message'),
          behavior: HitTestBehavior.opaque,
          onTap: (locked || loading) ? null : onTap,
          child: Container(
            width: 52.w,
            height: 52.h,
            decoration: BoxDecoration(
              color: AppColors.softTint(color, PawMapTheme.isDark(context) ? 0.22 : 0.10),
              borderRadius: BorderRadius.circular(18.r),
              border: Border.all(color: color.withValues(alpha: locked ? 0.25 : 0.55), width: 1.4),
            ),
            child: Center(
              child: loading
                  ? SizedBox(
                      width: 20.w,
                      height: 20.w,
                      child: CircularProgressIndicator(strokeWidth: 2.2, color: AppColors.accentOn(context, color)),
                    )
                  : Icon(locked ? Icons.lock_rounded : Icons.chat_bubble_rounded,
                      size: 22.sp, color: AppColors.accentOn(context, color)),
            ),
          ),
        ),
      ),
    );
  }
}
