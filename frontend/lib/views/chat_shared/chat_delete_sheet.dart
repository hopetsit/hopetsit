// v569 — Daniel : « quand on veut supprimer une conversation : plus moderne,
// et que tout soit bien synchronisé Android / iOS / web ».
//
// Feuille du bas de confirmation, commune aux 3 rôles (owner / sitter /
// walker) : avatar + nom du correspondant, titre, phrase HONNÊTE sur ce que
// fait vraiment le serveur (masquage pour MOI sur tous MES appareils, l'autre
// garde sa copie, retour avec l'historique si elle réécrit), bouton rouge
// pleine largeur, bouton « Annuler ».
//
// ⚠️ `showModalBottomSheet(useSafeArea: true)` enveloppe la feuille dans un
// `SafeArea(bottom: false)` : le BAS n'est jamais protégé. Le dégagement bas
// vient donc de `appBottomInset(context)` (cf. utils/bottom_inset.dart).
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart';
import 'package:hopetsit/widgets/ui661.dart' show Secondary661;
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/views/chat_shared/chat_avatar.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';

/// Ouvre la feuille et renvoie `true` si l'utilisateur confirme.
///
/// [contactName] peut être vide : on bascule alors sur la formulation
/// générique (« l'autre personne »), jamais sur un nom inventé.
Future<bool> showChatDeleteSheet(
  BuildContext context, {
  required String contactName,
  required String contactImage,
  ChatRoleTheme? theme,
  bool isOnline = false,
}) async {
  final t = theme ?? ChatRoleTheme.current();
  final name = contactName.trim();
  final body = name.isEmpty
      ? 'chatdel569_sheet_body_generic'.tr
      : 'chatdel569_sheet_body'.tr.replaceAll('{name}', name);

  // 667 — feuille crème des maquettes (coins 32, poignée pâle du rôle),
  // titre Poppins, texte brun, bouton pilule rouge. Même effet qu'avant.
  final confirmed = await showModalBottomSheet<bool>(
    context: context,
    barrierColor: D667.veilOf(context), // 667 — voile brun
    backgroundColor: sheetColor667(context),
    useSafeArea: true,
    isScrollControlled: true,
    shape: sheetShape667(),
    builder: (ctx) {
      return Padding(
        padding: EdgeInsets.fromLTRB(
          24.w,
          14.h,
          24.w,
          18.h + appBottomInset(ctx),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SheetHandle667(accent: t.accent),
            SizedBox(height: 18.h),
            // Avatar du correspondant, avec une pastille rouge « corbeille »
            // pour dire d'un coup d'œil de quelle action il s'agit.
            Center(
              child: SizedBox(
                width: 78.w,
                height: 78.w,
                child: Stack(
                  children: [
                    Positioned.fill(
                      child: Center(
                        child: ChatAvatar(
                          imageUrl: contactImage,
                          size: 70,
                          online: isOnline ? true : null,
                          borderColor: t.accent,
                          borderWidth: 3,
                        ),
                      ),
                    ),
                    Positioned(
                      right: 0,
                      bottom: 0,
                      child: Container(
                        width: 28.w,
                        height: 28.w,
                        decoration: BoxDecoration(
                          color: AppColors.errorColor,
                          shape: BoxShape.circle,
                          border: Border.all(
                            color: D667.card(ctx),
                            width: 2.5,
                          ),
                        ),
                        child: Icon(
                          Icons.delete_outline_rounded,
                          size: 15.sp,
                          color: Colors.white,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            if (name.isNotEmpty) ...[
              SizedBox(height: 12.h),
              Text(
                name,
                textAlign: TextAlign.center,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: inter667(size: 15, weight: FontWeight.w600, color: D667.soft(ctx)),
              ),
            ],
            SizedBox(height: 8.h),
            Text(
              'chatdel569_sheet_title'.tr,
              textAlign: TextAlign.center,
              style: pop667(size: 23, color: D667.ink(ctx)),
            ),
            SizedBox(height: 10.h),
            Text(
              body,
              textAlign: TextAlign.center,
              style: inter667(size: 15, color: D667.soft(ctx), height: 1.45),
            ),
            SizedBox(height: 20.h),
            // 667 — pilule rouge pleine (action destructive), puis « Annuler »
            // en pilule pâle du rôle.
            _DangerPill667(
              label: 'chatdel569_confirm'.tr,
              onTap: () {
                HapticFeedback.mediumImpact();
                Navigator.of(ctx).pop(true);
              },
            ),
            const SizedBox(height: 10),
            Secondary661(
              key: const ValueKey<String>('chatdel667_cancel'),
              label: 'common_cancel'.tr,
              accent: t.accent,
              onTap: () => Navigator.of(ctx).pop(false),
            ),
          ],
        ),
      );
    },
  );
  return confirmed == true;
}

/// 667 — bouton destructif des feuilles : pilule rouge pleine, 54 de haut.
class _DangerPill667 extends StatelessWidget {
  const _DangerPill667({required this.label, required this.onTap});
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final BorderRadius r = BorderRadius.circular(D667.hPrimary / 2);
    return Semantics(
      button: true,
      label: label,
      excludeSemantics: true,
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: r,
          boxShadow: D667.dark(context)
              ? const <BoxShadow>[]
              : <BoxShadow>[
                  BoxShadow(
                    color: AppColors.errorColor.withValues(alpha: 0.28),
                    blurRadius: 14,
                    offset: const Offset(0, 6),
                  ),
                ],
        ),
        child: Material(
          color: AppColors.errorColor,
          borderRadius: r,
          child: InkWell(
            key: const ValueKey<String>('chatdel667_confirm'),
            borderRadius: r,
            onTap: onTap,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: D667.hPrimary),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: <Widget>[
                    const Icon(Icons.delete_outline_rounded, size: 20, color: Colors.white),
                    const SizedBox(width: 8),
                    Flexible(
                      child: OneLine657(
                        child: Text(
                          label,
                          maxLines: 1,
                          softWrap: false,
                          style: pop667(size: 17, weight: FontWeight.w600, color: Colors.white, height: 1.2, letterSpacing: 0),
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
}
