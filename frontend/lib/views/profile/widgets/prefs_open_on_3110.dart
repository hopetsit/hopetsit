// 631 (PAM-C, 31/10/2026) — contenu de l'onglet « Ouverture » de Profil ›
// Préférences (3 rôles) : « L'app s'ouvre sur » + bouton « Balade rapide ».
// Même langage visuel que les autres onglets du profil : cartes blanches à
// ombre douce, pilules de choix à la couleur du rôle, interrupteur `AppSwitch`,
// aucun gris terne (textes = `AppColors.textPrimary/textSecondary`).
// Les réglages vivent dans `OpenOnPrefs3110` (téléphone seulement, voir là-bas).
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';

import 'package:hopetsit/services/open_on_prefs_3110.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/auth/widgets/entry667.dart' show EntryChip667;
import 'package:hopetsit/widgets/app_switch.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/paw_icons.dart';
import 'package:hopetsit/widgets/paw_tab_bar.dart' show PawMapLiveLogo;

class PrefsOpenOnTab3110 extends StatelessWidget {
  final Color accent;
  const PrefsOpenOnTab3110({super.key, required this.accent});

  @override
  Widget build(BuildContext context) {
    OpenOnPrefs3110.load();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _title(context, 'pamc3110_open_title'.tr),
        _openOnCard(context),
        SizedBox(height: 18.h),
        _title(context, 'pamc3110_qw_title'.tr),
        _quickWalkCard(context),
        SizedBox(height: 18.h),
        _title(context, 'live667_title'.tr),
        _friendLiveCard(context),
        SizedBox(height: 10.h),
        Padding(
          padding: EdgeInsets.only(left: 4.w),
          child: InterText(
            key: const ValueKey<String>('pamc3110_local_note'),
            text: 'pamc3110_local_note'.tr,
            fontSize: 11.sp,
            color: AppColors.textSecondary(context),
          ),
        ),
      ],
    );
  }

  /// 18/12 (contrôle 667) — pastille du kit (`EntryChip667`) : pleine à la
  /// couleur du rôle quand elle est choisie, crème à filet teinté sinon
  /// (avant : pastilles à contour de l'ancien kit). Mêmes clés, même action.
  Widget _chip(
    BuildContext context, {
    required Key key,
    required String label,
    required Object icon,
    required bool selected,
    required VoidCallback onTap,
  }) {
    final Color fg = selected ? Colors.white : D667.accent(context, accent);
    final Widget ic = icon is PawIcon
        ? PawIconWidget(icon, size: 16, color: fg)
        : Icon(icon as IconData, size: 16, color: fg);
    return EntryChip667(
      key: key,
      label: label,
      icon: ic,
      accent: accent,
      selected: selected,
      onTap: onTap,
    );
  }

  Widget _title(BuildContext context, String text) => Padding(
        padding: EdgeInsets.only(left: 4.w, bottom: 10.h),
        child: PoppinsText(
          text: text,
          fontSize: 15.sp,
          fontWeight: FontWeight.w700,
          color: AppColors.textPrimary(context),
        ),
      );

  BoxDecoration _card(BuildContext context) => BoxDecoration(
        color: AppColors.card(context),
        borderRadius: BorderRadius.circular(16.r),
        boxShadow: AppColors.cardShadow(context),
      );

  Widget _openOnCard(BuildContext context) {
    const options = <(OpenOnChoice3110, PawIcon, String)>[
      (OpenOnChoice3110.auto, PawIcon.home, 'open661_auto'), // 661 — défaut
      (OpenOnChoice3110.home, PawIcon.home, 'pamc3110_open_home'),
      (OpenOnChoice3110.pawmap, PawIcon.pin, 'pamc3110_open_pawmap'),
      (OpenOnChoice3110.chat, PawIcon.chat, 'pamc3110_open_chat'),
      (OpenOnChoice3110.bookings, PawIcon.calendar, 'pamc3110_open_bookings'),
      (OpenOnChoice3110.last, PawIcon.clock, 'pamc3110_open_last'),
    ];
    return Container(
      key: const ValueKey<String>('pamc3110_open_card'),
      padding: EdgeInsets.fromLTRB(14.w, 12.h, 14.w, 12.h),
      decoration: _card(context),
      child: Obx(() {
        final current = OpenOnPrefs3110.openOn.value;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            InterText(
              text: 'pamc3110_open_sub'.tr,
              fontSize: 11.5.sp,
              color: AppColors.textSecondary(context),
              maxLines: 4,
            ),
            SizedBox(height: 10.h),
            Wrap(
              spacing: 8.w,
              runSpacing: 8.h,
              children: [
                for (final o in options)
                  _chip(
                    context,
                    key: ValueKey<String>('pamc3110_open_${o.$1.code}'),
                    label: o.$1 == OpenOnChoice3110.auto
                        ? '${o.$3.tr} · ${'open661_recommended'.tr}'
                        : o.$3.tr,
                    icon: o.$2,
                    selected: current == o.$1,
                    onTap: () {
                      if (current == o.$1) return;
                      OpenOnPrefs3110.setOpenOn(o.$1);
                    },
                  ),
              ],
            ),
            if (current == OpenOnChoice3110.auto) ...[
              SizedBox(height: 10.h),
              InterText(
                key: const ValueKey<String>('open661_auto_sub'),
                text: 'open661_auto_sub'.tr,
                fontSize: 11.sp,
                color: AppColors.textSecondary(context),
                maxLines: 4,
              ),
            ],
            if (current == OpenOnChoice3110.last) ...[
              SizedBox(height: 10.h),
              InterText(
                key: const ValueKey<String>('pamc3110_open_last_sub'),
                text: 'pamc3110_open_last_sub'.tr,
                fontSize: 11.sp,
                color: AppColors.textSecondary(context),
                maxLines: 3,
              ),
            ],
          ],
        );
      }),
    );
  }

  /// 667 (Daniel, 14/12) — « ami en direct » : les ondes blanches du menu et la
  /// liste « je choisis qui je vois », chacune avec son interrupteur.
  Widget _friendLiveCard(BuildContext context) {
    Widget row(String id, String title, String sub, RxBool value,
            Future<void> Function(bool) onChanged) =>
        Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  PoppinsText(
                    text: title.tr,
                    fontSize: 14.sp,
                    fontWeight: FontWeight.w600,
                    color: AppColors.textPrimary(context),
                    maxLines: 2,
                  ),
                  SizedBox(height: 2.h),
                  InterText(
                    text: sub.tr,
                    fontSize: 11.sp,
                    color: AppColors.textSecondary(context),
                    maxLines: 4,
                  ),
                ],
              ),
            ),
            SizedBox(width: 8.w),
            Obx(() => AppSwitch(
                  key: ValueKey<String>(id),
                  value: value.value,
                  accent: accent,
                  onChanged: (v) => onChanged(v),
                )),
          ],
        );
    return Container(
      key: const ValueKey<String>('live667_card'),
      padding: EdgeInsets.fromLTRB(14.w, 12.h, 14.w, 12.h),
      decoration: _card(context),
      child: Column(
        children: [
          Row(
            children: [
              PawMapLiveLogo(width: 50.w, friendEdge: accent),
              SizedBox(width: 10.w),
              Expanded(
                child: row('live667_waves_switch', 'live667_waves',
                    'live667_waves_sub', OpenOnPrefs3110.friendWaves,
                    OpenOnPrefs3110.setFriendWaves),
              ),
            ],
          ),
          SizedBox(height: 14.h),
          row('live667_list_switch', 'live667_list', 'live667_list_sub',
              OpenOnPrefs3110.friendList, OpenOnPrefs3110.setFriendList),
        ],
      ),
    );
  }

  Widget _quickWalkCard(BuildContext context) {
    return Container(
      key: const ValueKey<String>('pamc3110_qw_card'),
      padding: EdgeInsets.fromLTRB(14.w, 10.h, 14.w, 12.h),
      decoration: _card(context),
      child: Obx(() {
        final visible = OpenOnPrefs3110.quickWalkVisible.value;
        final side = OpenOnPrefs3110.quickWalkSide.value;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 38.w,
                  height: 38.w,
                  decoration: BoxDecoration(
                    color: AppColors.walkerAccent,
                    borderRadius: BorderRadius.circular(12.r),
                  ),
                  child: Center(
                    child: PawIconWidget(PawIcon.walker,
                        size: 20.sp, color: Colors.white),
                  ),
                ),
                SizedBox(width: 12.w),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      PoppinsText(
                        text: 'pamc3110_qw_visible'.tr,
                        fontSize: 14.sp,
                        fontWeight: FontWeight.w600,
                        color: AppColors.textPrimary(context),
                        maxLines: 2,
                      ),
                      SizedBox(height: 2.h),
                      InterText(
                        text: 'pamc3110_qw_visible_sub'.tr,
                        fontSize: 11.sp,
                        color: AppColors.textSecondary(context),
                        maxLines: 3,
                      ),
                    ],
                  ),
                ),
                SizedBox(width: 8.w),
                AppSwitch(
                  key: const ValueKey<String>('pamc3110_qw_switch'),
                  value: visible,
                  accent: accent,
                  onChanged: (v) => OpenOnPrefs3110.setQuickWalkVisible(v),
                ),
              ],
            ),
            AnimatedSize(
              duration: const Duration(milliseconds: 180),
              alignment: Alignment.topLeft,
              child: !visible
                  ? const SizedBox(width: double.infinity)
                  : Padding(
                      key: const ValueKey<String>('pamc3110_qw_side_block'),
                      padding: EdgeInsets.only(top: 12.h),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          PoppinsText(
                            text: 'pamc3110_qw_side'.tr,
                            fontSize: 13.sp,
                            fontWeight: FontWeight.w700,
                            color: AppColors.textPrimary(context),
                          ),
                          SizedBox(height: 8.h),
                          Wrap(
                            spacing: 8.w,
                            runSpacing: 8.h,
                            children: [
                              // 633 — un rond de chaque côté (par défaut).
                              _chip(
                                context,
                                key: const ValueKey<String>('pamc3110_qw_both'),
                                label: 'pamc3110_qw_both'.tr,
                                icon: Icons.swap_horiz_rounded,
                                selected: side == QuickWalkSide3110.both,
                                onTap: () {
                                  if (side == QuickWalkSide3110.both) return;
                                  OpenOnPrefs3110.setQuickWalkSide(
                                        QuickWalkSide3110.both);
                                },
                              ),
                              _chip(
                                context,
                                key: const ValueKey<String>('pamc3110_qw_right'),
                                label: 'pamc3110_qw_right'.tr,
                                icon: Icons.east_rounded,
                                selected: side == QuickWalkSide3110.right,
                                onTap: () {
                                  if (side == QuickWalkSide3110.right) return;
                                  OpenOnPrefs3110.setQuickWalkSide(
                                        QuickWalkSide3110.right);
                                },
                              ),
                              _chip(
                                context,
                                key: const ValueKey<String>('pamc3110_qw_left'),
                                label: 'pamc3110_qw_left'.tr,
                                icon: Icons.west_rounded,
                                selected: side == QuickWalkSide3110.left,
                                onTap: () {
                                  if (side == QuickWalkSide3110.left) return;
                                  OpenOnPrefs3110.setQuickWalkSide(
                                        QuickWalkSide3110.left);
                                },
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
            ),
          ],
        );
      }),
    );
  }
}
