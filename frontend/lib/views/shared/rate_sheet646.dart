// 646 (PAM, 25/11/2026 — ordre de Daniel : « je veux que les clients
// comprennent », « ça doit être ludique ») — UNE petite feuille, UNE action.
//
//  · après l'envoi d'une candidature en « tarif à venir » : « Candidature
//    envoyée 💶 — Il manque ton prix par jour / par visite / de promenade… »
//    + « Ajouter mon tarif » (676 : le tarif qui manque vraiment) ;
//  · quand le serveur refuse faute de tarif (visite, balade…) : la phrase qui
//    dit quoi faire et où + « Ouvrir Mes tarifs ».
// Le bouton ouvre Mes tarifs sur la bonne rubrique, curseur dans le champ.
// Marge basse : `lib/utils/bottom_inset.dart` (règle du dépôt).
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';

import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/rate646.dart';
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart';
import 'package:hopetsit/views/profile/my_rates_screen.dart';
import 'package:hopetsit/widgets/action_banner_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';

class RateSheet646 {
  RateSheet646._();

  /// Ouvre Mes tarifs sur la rubrique [focus] ('day' | 'visit' | 'walk' |
  /// 'auto'). Remplaçable en test.
  static void Function(String role, String focus) openRates = _openRatesDefault;

  static void resetForTest() {
    openRates = _openRatesDefault;
    openApplications = _openApplicationsDefault;
  }

  static void _openRatesDefault(String role, String focus) {
    Get.to(() => MyRatesScreen(role: role, focus: focus));
  }

  /// 676 — « Mes candidatures », où se trouve « Proposer mon prix »
  /// ([applicationId] mise en avant). Remplaçable en test.
  static void Function(String role, String applicationId) openApplications = _openApplicationsDefault;

  static void _openApplicationsDefault(String role, String applicationId) {
    Get.to(() => MyApplications651Screen(role: role, highlightId: applicationId.isEmpty ? null : applicationId));
  }

  /// 676 — ce qui manque VRAIMENT à une candidature partie sans prix, même
  /// règle que le message du serveur (`utils/rateMissingTemplate3012.js`) :
  ///   · promeneur               → 'walk'  (son prix de promenade) ;
  ///   · gardien, promenade      → 'offer' (il n'a AUCUN prix de promenade :
  ///     « Mes candidatures › Proposer mon prix ») ;
  ///   · gardien, visite         → 'visit' ;
  ///   · gardien, garde          → 'day' ;
  ///   · service inconnu         → '' (phrase neutre, rubrique vide). Pure.
  static String sentNeed676({required String role, String service = ''}) {
    if (role.toLowerCase() == 'walker') return 'walk';
    final String s = service.trim().toLowerCase().replaceAll(RegExp(r'[-\s]+'), '_');
    if (s.isEmpty) return '';
    if (s == 'dog_walking' || s == 'walking' || s == 'promenade') return 'offer';
    return needOfService646(s) == 'visit' ? 'visit' : 'day';
  }

  /// Après l'envoi : la candidature est partie, il manque un prix. Avant la
  /// 676, la feuille réclamait « ton prix par jour » même pour une promenade ou
  /// une visite. [service] = service principal de la demande (le premier) ;
  /// [applicationId] = la candidature créée.
  static Future<void> showSent({
    BuildContext? context,
    required String role,
    String service = '',
    String applicationId = '',
  }) {
    final String need = sentNeed676(role: role, service: service);
    final bool offer = need == 'offer';
    return _show(
      context: context,
      role: role,
      sheetKey: const Key('rate646_sent_sheet'),
      icon: Icons.check_circle_rounded,
      titleKey: 'pam646_sent_title',
      bodyKey: need.isEmpty ? 'pam646_sent_body' : 'argent676_sent_$need',
      ctaKey: offer ? 'argent676_offer_cta' : 'pam646_sent_cta',
      focus: need.isEmpty ? 'auto' : need,
      onOpen: offer ? () => openApplications(role, applicationId) : null,
    );
  }

  /// Le serveur a refusé faute de tarif : quoi faire, et où.
  static Future<void> showNeed(String need, {BuildContext? context, required String role}) {
    final bool notForMe = need == 'not_for_walker';
    return _show(
      context: context,
      role: role,
      sheetKey: const Key('rate646_need_sheet'),
      icon: notForMe ? Icons.visibility_rounded : Icons.payments_rounded,
      titleKey: notForMe ? 'pam646_walker_not_for_you_title' : 'pam646_need_title',
      bodyKey: needKey646(need),
      ctaKey: notForMe ? null : 'pam646_open_rates',
      focus: need == 'any' ? 'auto' : need,
    );
  }

  /// Si [error] est un refus « il manque ton tarif », montre la feuille et
  /// renvoie `true` ; sinon `false` (l'appelant garde son message habituel).
  static Future<bool> handleApplyError(Object error,
      {BuildContext? context, required String role, String service = ''}) async {
    final String? need = rateNeedOfError646(error, role: role, service: service);
    if (need == null) return false;
    await showNeed(need, context: context, role: role);
    return true;
  }

  static Future<void> _show({
    required BuildContext? context,
    required String role,
    required Key sheetKey,
    required IconData icon,
    required String titleKey,
    required String bodyKey,
    required String? ctaKey,
    required String focus,
    VoidCallback? onOpen, // 676 — autre destination que Mes tarifs
  }) async {
    try {
      final BuildContext? host = context ?? Get.context;
      if (host == null || !host.mounted) return;
      final bool? open = await showModalBottomSheet<bool>(
        context: host,
        isScrollControlled: true,
        useSafeArea: true,
        backgroundColor: Colors.transparent,
        builder: (ctx) {
          final Color tone = AppColors.activeRoleAccent();
          return Container(
            key: sheetKey,
            constraints: BoxConstraints(maxHeight: MediaQuery.of(ctx).size.height * 0.86),
            decoration: BoxDecoration(
              color: AppColors.scaffold(ctx),
              borderRadius: BorderRadius.vertical(top: Radius.circular(20.r)),
            ),
            padding: EdgeInsets.fromLTRB(20.w, 12.h, 20.w, 16.h + appBottomInset(ctx)),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 44.w,
                    height: 4.h,
                    margin: EdgeInsets.only(bottom: 14.h),
                    decoration: BoxDecoration(
                      color: AppColors.divider(ctx),
                      borderRadius: BorderRadius.circular(2.r),
                    ),
                  ),
                  Container(
                    width: 60.w,
                    height: 60.w,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: AppColors.softTint(tone, 0.12),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(icon, size: 30.sp, color: AppColors.accentOn(ctx, tone)),
                  ),
                  SizedBox(height: 12.h),
                  PoppinsText(
                    text: titleKey.tr,
                    fontSize: 18.sp,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textPrimary(ctx),
                    textAlign: TextAlign.center,
                  ),
                  SizedBox(height: 6.h),
                  InterText(
                    text: bodyKey.tr.replaceAll('{apps}', 'ux651_my_apps_title'.tr),
                    fontSize: 14.sp,
                    height: 1.4,
                    color: AppColors.textSecondary(ctx),
                    textAlign: TextAlign.center,
                  ),
                  SizedBox(height: 18.h),
                  if (ctaKey != null)
                    ActionPillButton(
                      key: const Key('rate646_cta'),
                      label: ctaKey.tr,
                      icon: Icons.payments_rounded,
                      tone: tone,
                      expand: true,
                      onPressed: () => Navigator.of(ctx).pop(true),
                    )
                  else
                    ActionPillButton(
                      key: const Key('rate646_ok'),
                      label: 'common_ok'.tr,
                      tone: tone,
                      expand: true,
                      onPressed: () => Navigator.of(ctx).pop(false),
                    ),
                  if (ctaKey != null) ...[
                    SizedBox(height: 4.h),
                    Semantics(
                      button: true,
                      child: InkWell(
                        key: const Key('rate646_later'),
                        borderRadius: BorderRadius.circular(10.r),
                        onTap: () => Navigator.of(ctx).pop(false),
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(minHeight: 44, minWidth: 120),
                          child: Center(
                            widthFactor: 1,
                            child: Padding(
                              padding: EdgeInsets.symmetric(horizontal: 16.w, vertical: 6.h),
                              child: InterText(
                                text: 'cand644_photo_later'.tr,
                                fontSize: 13.5.sp,
                                fontWeight: FontWeight.w700,
                                color: AppColors.textSecondary(ctx),
                                textDecoration: TextDecoration.underline,
                                textAlign: TextAlign.center,
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          );
        },
      );
      if (open == true) onOpen != null ? onOpen() : openRates(role, focus);
    } catch (e) {
      AppLogger.logError('[rate646] feuille tarif', error: e);
    }
  }
}
