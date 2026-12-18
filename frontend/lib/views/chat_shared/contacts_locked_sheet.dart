// v565 — point 14 : verrou contacts à 700 comptes (contrat §4).
// Sur `402 { code: 'CONTACTS_LOCKED' }` (partage numéro / adresse) : feuille
// claire → titre, explication, bouton vers la boutique (CoinShopScreen).
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart';
import 'package:hopetsit/widgets/ui661.dart' show Primary661, Secondary661;
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/views/boost/coin_shop_screen.dart';
import 'package:hopetsit/views/chat_shared/chat_api.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/widgets/app_text.dart';

/// Renvoie true si l'erreur était le verrou contacts (et a été affichée).
bool maybeShowContactsLocked(
  BuildContext context,
  Object error, {
  ChatRoleTheme? theme,
}) {
  if (!ChatApi.isContactsLocked(error)) return false;
  showContactsLockedSheet(
    context,
    theme: theme,
    offeredSubscription: ChatApi.hasOfferedSubscription656(error),
    freeUntil: ChatApi.contactsFreeUntil657(error),
  );
  return true;
}

/// [offeredSubscription] (656) — la personne a déjà un Premium OFFERT : on ne
/// lui propose pas « Voir les abonnements » ; « Fermer » devient le bouton.
Future<void> showContactsLockedSheet(
  BuildContext context, {
  ChatRoleTheme? theme,
  bool offeredSubscription = false,
  int? freeUntil,
}) {
  final t = theme ?? ChatRoleTheme.current();
  // 667 — feuille crème des maquettes (coins 32, poignée pâle du rôle),
  // case d'icône teintée, titre Poppins, boutons pilule. Mêmes destinations.
  return showModalBottomSheet<void>(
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
            Center(
              child: Container(
                width: 76,
                height: 76,
                decoration: BoxDecoration(
                  color: t.softTintStrong(ctx),
                  borderRadius: BorderRadius.circular(D667.rTile - 2),
                ),
                child: Icon(Icons.lock_rounded,
                    size: 34, color: D667.accent(ctx, t.accent)),
              ),
            ),
            SizedBox(height: 16.h),
            Text(
              'contacts_locked_title'.tr,
              textAlign: TextAlign.center,
              style: pop667(size: 23, color: D667.ink(ctx)),
            ),
            SizedBox(height: 10.h),
            InterText(
              // 657 — plus de « 700 membres » en dur : le seuil vient du
              // serveur ; sans seuil, une phrase sans nombre.
              key: const ValueKey<String>('contacts_locked_body'),
              text: contactsLockedBody657(freeUntil),
              fontSize: 14.sp,
              color: D667.soft(ctx),
              textAlign: TextAlign.center,
              height: 1.45,
            ),
            SizedBox(height: 20.h),
            if (!offeredSubscription)
              Primary661(
                key: const ValueKey<String>('contacts_locked_cta'),
                label: 'contacts_locked_cta'.tr,
                icon: Icons.storefront_rounded,
                accent: t.accent,
                onTap: () {
                  Navigator.of(ctx).pop();
                  Get.to(() => const CoinShopScreen(initialTab: 3));
                },
              ),
            const SizedBox(height: 10),
            Secondary661(
              key: const ValueKey<String>('contacts_locked_close667'),
              label: (offeredSubscription ? 'common_close' : 'common_cancel').tr,
              accent: t.accent,
              onTap: () => Navigator.of(ctx).pop(),
            ),
          ],
        ),
      );
    },
  );
}

/// 657 — texte de la feuille : avec le seuil du serveur quand il est connu,
/// sinon la même explication sans nombre.
String contactsLockedBody657(int? freeUntil) {
  if (freeUntil == null || freeUntil <= 0) return 'lock657_body'.tr;
  return 'lock657_body_n'.tr.replaceAll('{n}', '$freeUntil');
}
