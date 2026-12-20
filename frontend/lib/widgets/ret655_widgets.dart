// 655 (PAM, lot 4) — « retrouver ses profils » : le cœur « Garder », le filtre
// « Tous / Mes préférés » de la feuille des candidats et le bloc « Tes
// profils » de l'accueil propriétaire (dessin du site : captures 24 et 31).
import 'package:hopetsit/utils/note671.dart';
import 'package:hopetsit/widgets/hps_banner670.dart';
import 'dart:async';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';

import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/controllers/ret655_controller.dart';
import 'package:hopetsit/services/self_profiles_service.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/ret655.dart';
import 'package:hopetsit/utils/video655.dart';
import 'package:hopetsit/views/map/pawmap_member_profile_route.dart';
import 'package:hopetsit/views/map/widgets/pawmap_pins.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/net_image620.dart';
import 'package:hopetsit/widgets/paw_button_kit.dart';
import 'package:hopetsit/widgets/video655_owner.dart';

/// Rouge propriétaire (cœur, prix).
const Color _ownerRed = Color(0xFFE53715);

// ───────────────────────────── cœur « Garder » ─────────────────────────────

/// Petit cœur « Garder » (plein = préféré). Un seul geste ; zone d'appui de
/// 44 pt ; « Pas enregistré. Réessaie. » si le serveur n'a pas pris.
class FavHeart655 extends StatelessWidget {
  const FavHeart655({
    super.key,
    required this.providerId,
    required this.providerRole,
    required this.name,
    this.size = 22,
    this.withLabel = false,
    this.disc = false,
    this.onWhite = false,
  });

  final String providerId;
  final String providerRole;
  final String name;
  final double size;

  /// « Garder » / « Gardé » à côté du cœur (profil, fiche dépliée).
  final bool withLabel;

  /// Rond blanc derrière le cœur (posé sur une photo).
  final bool disc;

  /// 671 — posé sur un fond blanc par l'appelant (rond de la fiche) : teinte vive, aussi en mode sombre.
  final bool onWhite;

  @override
  Widget build(BuildContext context) {
    if (!Ret655Flags.on || providerId.trim().isEmpty) {
      return const SizedBox.shrink();
    }
    final ctrl = Ret655Controller.to;
    return Obx(() {
      final bool fav = ctrl.favs.favoriteIds.contains(providerId.trim());
      final Color red = AppColors.accentOn(context, _ownerRed);
      // 671 — sur le rond BLANC (photos, fiche), la teinte claire du mode sombre ne se voyait presque pas.
      final Color ink = disc || onWhite ? _ownerRed : red;
      final Widget icon = Icon(
        fav ? Icons.favorite_rounded : Icons.favorite_border_rounded,
        size: size.sp,
        color: fav || disc || onWhite ? ink : ink.withValues(alpha: 0.75),
      );
      final Widget drawn = disc
          ? Container(
              width: size.sp + 12,
              height: size.sp + 12,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: Colors.white,
                shape: BoxShape.circle,
                boxShadow: <BoxShadow>[
                  BoxShadow(
                    color: AppColors.shadow(0.14),
                    blurRadius: 4,
                    offset: const Offset(0, 1),
                  ),
                ],
              ),
              child: icon,
            )
          : icon;
      return Semantics(
        button: true,
        selected: fav,
        label: (fav ? 'ret655_fav_remove' : 'ret655_fav_add').tr.replaceAll(
          '{name}',
          name,
        ),
        excludeSemantics: true,
        child: InkResponse(
          key: Key('ret655_heart_$providerId'),
          radius: 24,
          onTap: () async {
            final ok = await ctrl.toggleFavorite(providerId, providerRole);
            if (!ok && context.mounted) {
              HpsBanner670.push(BannerEvent670(
                  kind: BannerKind670.error, title: 'ret655_fav_err'.tr, cardKey: const Key('ret655_fav_err')));
            }
          },
          child: ConstrainedBox(
            constraints: const BoxConstraints(minWidth: 44, minHeight: 44),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              mainAxisAlignment: MainAxisAlignment.center,
              children: <Widget>[
                drawn,
                if (withLabel) ...<Widget>[
                  SizedBox(width: 4.w),
                  OneLine657(child: InterText(
                    text: (fav ? 'ret655_fav_kept' : 'ret655_fav_keep').tr,
                    fontSize: 12.5.sp,
                    fontWeight: FontWeight.w800,
                    color: red,
                    maxLines: 1,
                  )),
                ],
              ],
            ),
          ),
        ),
      );
    });
  }
}

// ───────────────────────────── filtre ─────────────────────────────

/// « Tous (6) » · « ♥ Mes préférés (3) » en haut de la feuille des candidats.
class CandFilterBar655 extends StatelessWidget {
  const CandFilterBar655({
    super.key,
    required this.filter,
    required this.total,
    required this.favCount,
    required this.onChanged,
  });

  final CandFilter655 filter;
  final int total;
  final int favCount;
  final ValueChanged<CandFilter655> onChanged;

  @override
  Widget build(BuildContext context) {
    // 661 (PAM, finition) — même puce de choix que le kit 661 (rayon 12,
    // neutre au repos, teinte + filet de l'accent quand elle est choisie).
    Widget chip(CandFilter655 f, String text, {bool heart = false}) {
      final bool on = filter == f;
      final Color red = U661.accentText(context, _ownerRed);
      return Semantics(
        button: true,
        selected: on,
        child: Material(
          color: on ? U661.accentTint(context, _ownerRed) : U661.surface(context),
          borderRadius: BorderRadius.circular(U661.rChip),
          child: InkWell(
            key: Key('ret655_filter_${f.name}'),
            borderRadius: BorderRadius.circular(U661.rChip),
            onTap: () => onChanged(f),
            child: Container(
              constraints: const BoxConstraints(minHeight: U661.hTap),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(U661.rChip),
                border: Border.all(
                  color: on ? U661.accentLine(context, _ownerRed) : U661.line(context),
                ),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  if (heart) ...<Widget>[
                    Icon(on ? Icons.favorite_rounded : Icons.favorite_border_rounded,
                        size: 15, color: on ? red : U661.soft(context)),
                    const SizedBox(width: 6),
                  ],
                  // 655 (lot 5) — en allemand « Meine Favoriten (1) » était
                  // coupé : le libellé rétrécit plutôt que de perdre le compte.
                  Flexible(
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: Alignment.centerLeft,
                      child: Text(
                        text,
                        maxLines: 1,
                        style: T661.bodyStrong(context, color: on ? red : U661.ink(context))
                            .copyWith(fontSize: 14, fontWeight: on ? FontWeight.w600 : FontWeight.w500),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    }

    return Row(
      key: const Key('ret655_filter_bar'),
      children: <Widget>[
        // « Tous (n) » est court : un tiers lui suffit, le reste va aux préférés.
        Flexible(
          child: chip(
            CandFilter655.all,
            'ret655_filter_all'.tr.replaceAll('{n}', '$total'),
          ),
        ),
        SizedBox(width: 8.w),
        Flexible(
          flex: 2,
          child: chip(
            CandFilter655.favorites,
            'ret655_filter_fav'.tr.replaceAll('{n}', '$favCount'),
            heart: true,
          ),
        ),
      ],
    );
  }
}

/// Filtre « Mes préférés » sans aucun préféré : jamais de cul-de-sac (même
/// encart que le site : cœur, phrase, bouton « Tous (n) »).
class CandFilterEmpty655 extends StatelessWidget {
  const CandFilterEmpty655({
    super.key,
    required this.total,
    required this.onAll,
  });
  final int total;
  final VoidCallback onAll;

  @override
  Widget build(BuildContext context) {
    final Color red = AppColors.accentOn(context, _ownerRed);
    return Container(
      key: const Key('ret655_filter_empty'),
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(16.w, 16.h, 16.w, 16.h),
      decoration: BoxDecoration(
        color: AppColors.card(context),
        borderRadius: BorderRadius.circular(18.r),
        border: Border.all(color: AppColors.divider(context)),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Container(
            width: 44.w,
            height: 44.w,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: AppColors.softTint(_ownerRed, 0.10),
              shape: BoxShape.circle,
            ),
            child: Icon(Icons.favorite_border_rounded, size: 20.sp, color: red),
          ),
          SizedBox(height: 8.h),
          InterText(
            text: 'ret655_filter_empty'.tr,
            fontSize: 13.5.sp,
            fontWeight: FontWeight.w600,
            textAlign: TextAlign.center,
            color: AppColors.textPrimary(context),
          ),
          SizedBox(height: 12.h),
          PawButton(
            key: const Key('ret655_filter_empty_all'),
            label: 'ret655_filter_all'.tr.replaceAll('{n}', '$total'),
            onTap: onAll,
            color: _ownerRed,
            expand: false,
            compact: true,
          ),
        ],
      ),
    );
  }
}

// ───────────────────────────── « Tes profils » ─────────────────────────────

/// Appui sur une vignette : la fiche du candidat dans SA demande quand une
/// candidature est en cours, sinon le profil. Remplaçable en test.
Future<void> Function(BuildContext context, RetProfile655 p) openRetProfile655 =
    _openRetProfile655;

/// Remet l'ouverture réelle (tests).
@visibleForTesting
void openRetProfile655Reset() => openRetProfile655 = _openRetProfile655;

Future<void> _openRetProfile655(BuildContext context, RetProfile655 p) async {
  track654(kEvProfilesOpen655, path: kRetPath655);
  final c = p.openCandidacy;
  if (c != null) {
    await PostCandidatesSheet.show(
      context: context,
      postId: c.postId,
      highlightApplicationId: c.applicationId,
      source: 'profils',
    );
  } else {
    await Get.to(
      () => pawMapMemberProfilePage(
        id: p.id,
        role: p.role,
        name: p.displayFirst,
        avatar: p.avatarUrl,
      ),
    );
  }
  unawaited(Ret655Controller.to.refreshAll());
}

/// Bloc « Tes profils » de l'accueil propriétaire : « Mes préférés » et « Vus
/// récemment » en deux rangées horizontales. Absent tant que les deux listes
/// sont vides.
class TesProfils655 extends StatefulWidget {
  const TesProfils655({super.key, this.padding = EdgeInsets.zero});
  final EdgeInsets padding;

  @override
  State<TesProfils655> createState() => _TesProfils655State();
}

class _TesProfils655State extends State<TesProfils655> {
  @override
  void initState() {
    super.initState();
    if (Ret655Flags.on) unawaited(Ret655Controller.to.refreshAll());
  }

  // 661 — « Vus récemment » : retirer un profil / tout effacer, puis un
  // message court avec « Annuler » pendant quelques secondes.
  Future<void> _removeViewed661(RetProfile655 p) async {
    final ctrl = Ret655Controller.to;
    final snapshot = List<RetProfile655>.of(ctrl.viewed);
    final entries = await ctrl.removeViewed661(p);
    if (!mounted) return;
    _snack661(
      entries == null ? 'ret661_viewed_err'.tr : 'ret661_viewed_removed'.tr,
      key: entries == null ? 'ret661_viewed_err' : 'ret661_viewed_removed',
      onUndo: entries == null ? null : () => ctrl.undoViewed661(snapshot, entries),
    );
  }

  Future<void> _clearViewed661() async {
    final ctrl = Ret655Controller.to;
    final snapshot = List<RetProfile655>.of(ctrl.viewed);
    final entries = await ctrl.clearViewed661();
    if (!mounted) return;
    _snack661(
      entries == null ? 'ret661_viewed_err'.tr : 'ret661_viewed_cleared'.tr,
      key: entries == null ? 'ret661_viewed_err' : 'ret661_viewed_cleared',
      onUndo: entries == null ? null : () => ctrl.undoViewed661(snapshot, entries),
    );
  }

  void _snack661(String text, {required String key, VoidCallback? onUndo}) => HpsBanner670.push(BannerEvent670(
        kind: onUndo == null ? BannerKind670.error : BannerKind670.info,
        title: text,
        cardKey: Key(key),
        actionKey: const Key('ret661_viewed_undo'),
        actionLabel: onUndo == null ? '' : 'ret661_viewed_undo'.tr,
        onAction: onUndo,
      ));

  @override
  Widget build(BuildContext context) {
    if (!Ret655Flags.on) return const SizedBox.shrink();
    final ctrl = Ret655Controller.to;
    return Obx(() {
      // Le cœur retiré ailleurs disparaît tout de suite d'ici.
      final ids = ctrl.favs.favoriteIds;
      final favs = ctrl.favorites.where((p) => ids.contains(p.id)).toList();
      // 657 — un profil à la fois préféré et vu n'est montré qu'une fois :
      // dans « Mes préférés », pas une 2e fois dans « Vus récemment ».
      final viewed = viewedWithoutFavs657(ctrl.viewed, favs.map((p) => p.id));
      if (favs.isEmpty && viewed.isEmpty) return const SizedBox.shrink();
      final Color red = AppColors.accentOn(context, _ownerRed);
      return Padding(
        padding: widget.padding,
        child: Container(
          key: const Key('ret655_tes_profils'),
          padding: EdgeInsets.fromLTRB(14.w, 14.h, 0, 14.h),
          decoration: BoxDecoration(
            color: AppColors.card(context),
            borderRadius: BorderRadius.circular(20.r),
            border: Border.all(color: AppColors.paleTint(_ownerRed).withValues(alpha: 0.16)),
            boxShadow: <BoxShadow>[
              BoxShadow(
                color: _ownerRed.withValues(alpha: 0.06),
                blurRadius: 14,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Padding(
                padding: EdgeInsets.only(right: 14.w),
                child: Row(
                  children: <Widget>[
                    Container(
                      width: 40.w,
                      height: 40.w,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: AppColors.softTint(_ownerRed, 0.10),
                        shape: BoxShape.circle,
                      ),
                      child: Icon(
                        Icons.favorite_rounded,
                        size: 20.sp,
                        color: red,
                      ),
                    ),
                    SizedBox(width: 10.w),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: <Widget>[
                          PoppinsText(
                            text: 'ret655_profiles_title'.tr,
                            fontSize: 17.sp,
                            fontWeight: FontWeight.w800,
                            color: AppColors.textPrimary(context),
                          ),
                          InterText(
                            text: 'ret655_profiles_sub'.tr,
                            fontSize: 12.sp,
                            color: AppColors.textSecondary(context),
                            maxLines: 2,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              SizedBox(height: 12.h),
              _RowTitle655(
                icon: Icons.favorite_border_rounded,
                text: 'ret655_row_fav'.tr,
                count: favs.length,
              ),
              SizedBox(height: 8.h),
              if (favs.isEmpty)
                Padding(
                  padding: EdgeInsets.only(right: 14.w, bottom: 4.h),
                  child: InterText(
                    key: const Key('ret655_row_fav_empty'),
                    text: 'ret655_row_fav_empty'.tr,
                    fontSize: 12.5.sp,
                    fontWeight: FontWeight.w600,
                    color: AppColors.textSecondary(context),
                  ),
                )
              else
                _ProfileStrip655(keyName: 'fav', items: favs),
              if (viewed.isNotEmpty) ...<Widget>[
                SizedBox(height: 14.h),
                _RowTitle655(
                  icon: Icons.history_rounded,
                  text: 'ret655_row_viewed'.tr,
                  count: viewed.length,
                ),
                SizedBox(height: 8.h),
                _ProfileStrip655(
                  keyName: 'viewed',
                  items: viewed,
                  onRemove: (p) => _removeViewed661(p),
                  onClearAll: _clearViewed661,
                ),
              ],
            ],
          ),
        ),
      );
    });
  }
}

class _RowTitle655 extends StatelessWidget {
  const _RowTitle655({
    required this.icon,
    required this.text,
    required this.count,
  });
  final IconData icon;
  final String text;
  final int count;

  @override
  Widget build(BuildContext context) {
    final Color red = AppColors.accentOn(context, _ownerRed);
    return Padding(
      padding: EdgeInsets.only(right: 14.w),
      child: Row(
        children: <Widget>[
          Icon(icon, size: 16.sp, color: red),
          SizedBox(width: 6.w),
          Flexible(
            child: OneLine657(child: InterText(
              text: text.toUpperCase(),
              fontSize: 12.5.sp,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.4,
              color: red,
              maxLines: 1,
            )),
          ),
          SizedBox(width: 6.w),
          Container(
            padding: EdgeInsets.symmetric(horizontal: 7.w, vertical: 1.h),
            decoration: BoxDecoration(
              color: AppColors.softTint(_ownerRed, 0.10),
              borderRadius: BorderRadius.circular(999),
            ),
            child: InterText(
              text: '$count',
              fontSize: 11.5.sp,
              fontWeight: FontWeight.w800,
              color: red,
            ),
          ),
        ],
      ),
    );
  }
}

class _ProfileStrip655 extends StatelessWidget {
  const _ProfileStrip655({
    required this.keyName,
    required this.items,
    this.onRemove,
    this.onClearAll,
  });
  final String keyName;
  final List<RetProfile655> items;

  /// 661 — « × » sur chaque vignette (Vus récemment seulement).
  final void Function(RetProfile655 p)? onRemove;

  /// 661 — vignette « Tout effacer » en bout de liste.
  final VoidCallback? onClearAll;

  @override
  Widget build(BuildContext context) {
    // Rangée horizontale à la hauteur de la plus haute vignette (toutes de
    // même hauteur) : rien n'est coupé, quelle que soit la taille du texte.
    return SingleChildScrollView(
      key: Key('ret655_strip_$keyName'),
      scrollDirection: Axis.horizontal,
      padding: EdgeInsets.only(right: 14.w, top: 6.h, bottom: 4.h),
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            for (var i = 0; i < items.length; i++) ...<Widget>[
              if (i > 0) SizedBox(width: 10.w),
              _ProfileTile655(
                keyName: keyName,
                p: items[i],
                onRemove: onRemove == null ? null : () => onRemove!(items[i]),
              ),
            ],
            if (onClearAll != null && items.isNotEmpty) ...<Widget>[
              SizedBox(width: 10.w),
              _ClearAllTile661(onTap: onClearAll!),
            ],
          ],
        ),
      ),
    );
  }
}

class _ProfileTile655 extends StatelessWidget {
  const _ProfileTile655({required this.keyName, required this.p, this.onRemove});
  final String keyName;
  final RetProfile655 p;

  /// 661 — retirer de « Vus récemment » (« × » + appui long).
  final VoidCallback? onRemove;

  Future<void> _longPress661(BuildContext context) async {
    final Color red = AppColors.accentOn(context, _ownerRed);
    final bool? ok = await showModalBottomSheet<bool>(
      context: context,
      useSafeArea: true,
      backgroundColor: AppColors.card(context),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22.r)),
      ),
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(8.w, 10.h, 8.w, 10.h + appBottomInset(ctx)),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            Padding(
              padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 6.h),
              child: PoppinsText(
                text: p.displayFirst,
                fontSize: 16.sp,
                fontWeight: FontWeight.w800,
                color: AppColors.textPrimary(ctx),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
            ListTile(
              key: const Key('ret661_viewed_remove_sheet'),
              leading: Icon(Icons.close_rounded, color: red),
              title: InterText(
                text: 'ret661_viewed_remove'.tr,
                fontSize: 15.sp,
                fontWeight: FontWeight.w700,
                color: red,
              ),
              onTap: () => Navigator.of(ctx).pop(true),
            ),
          ],
        ),
      ),
    );
    if (ok == true) onRemove?.call();
  }

  @override
  Widget build(BuildContext context) {
    final Color role = p.isWalker ? PawMapLegend.walker : PawMapLegend.sitter;
    final Color roleOn = AppColors.accentOn(context, role);
    final Color red = AppColors.accentOn(context, _ownerRed);
    final c = p.openCandidacy;
    final String price = retPrice655(
      c,
      soon: 'ret655_price_soon'.tr,
      format: (cur, v) => CurrencyHelper.formatCompact(cur, v),
    );
    final video = PresentationVideo655.tryParse(p.video);
    final String sub = p.rating > 0
        ? '★ ${note671(p.rating)}'
        : p.city;
    // Le cœur est posé DANS la vignette (coin haut droit) : un élément qui
    // déborde d'un Stack ne reçoit pas les appuis.
    return Stack(
      children: <Widget>[
        Semantics(
          button: true,
          label: p.displayFirst,
          child: Material(
            color: AppColors.scaffold(context),
            borderRadius: BorderRadius.circular(18.r),
            child: InkWell(
              key: Key('ret655_tile_${keyName}_${p.id}'),
              borderRadius: BorderRadius.circular(18.r),
              onTap: () => openRetProfile655(context, p),
              onLongPress: onRemove == null ? null : () => _longPress661(context),
              child: Container(
                width: 118.w,
                padding: EdgeInsets.fromLTRB(8.w, 10.h, 8.w, 8.h),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(18.r),
                  border: Border.all(color: AppColors.divider(context)),
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    Stack(
                      clipBehavior: Clip.none,
                      children: <Widget>[
                        VideoAvatarPlay655(
                          video: video,
                          name: p.displayFirst,
                          size: 12,
                          color: role,
                          onPlay: () => showVideoSheet655(
                            context,
                            video: video!,
                            name: p.displayFirst,
                            role: p.role,
                            providerId: p.id,
                          ),
                          child: CircleAvatar(
                            radius: 26.r,
                            backgroundColor: role,
                            onBackgroundImageError: p.avatarUrl.isNotEmpty
                                ? netImageOnError620
                                : null,
                            backgroundImage: p.avatarUrl.isNotEmpty
                                ? CachedNetworkImageProvider(
                                    p.avatarUrl,
                                    maxWidth: 160,
                                  )
                                : null,
                            child: p.avatarUrl.isEmpty
                                ? PoppinsText(
                                    text: p.displayFirst.characters.first
                                        .toUpperCase(),
                                    fontSize: 20.sp,
                                    fontWeight: FontWeight.w800,
                                    color: Colors.white,
                                  )
                                : null,
                          ),
                        ),
                      ],
                    ),
                    SizedBox(height: 6.h),
                    PoppinsText(
                      text: p.displayFirst,
                      fontSize: 14.sp,
                      fontWeight: FontWeight.w800,
                      color: AppColors.textPrimary(context),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: <Widget>[
                        Icon(
                          p.isWalker
                              ? Icons.directions_walk_rounded
                              : Icons.home_rounded,
                          size: 12.sp,
                          color: roleOn,
                        ),
                        if (sub.isNotEmpty) ...<Widget>[
                          SizedBox(width: 3.w),
                          // 662 (Daniel 11/12 : « fais gaffe que la ville ne
                          // dépasse pas du petit cadre du profil ») — une
                          // ligne, DANS le cadre, raccourcie par « … ».
                          Flexible(
                            child: InterText(
                              key: Key('ret662_sub_${keyName}_${p.id}'),
                              text: sub,
                              fontSize: 11.5.sp,
                              fontWeight: FontWeight.w700,
                              color: roleOn,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ],
                    ),
                    if (price.isNotEmpty) ...<Widget>[
                      SizedBox(height: 5.h),
                      Container(
                        padding: EdgeInsets.symmetric(
                          horizontal: 8.w,
                          vertical: 2.h,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.softTint(_ownerRed, 0.09),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: OneLine657(child: InterText(
                          key: Key('ret655_price_${keyName}_${p.id}'),
                          text: price,
                          fontSize: c?.total == null ? 10.5.sp : 13.sp,
                          fontWeight: FontWeight.w800,
                          color: red,
                          maxLines: 1,
                        )),
                      ),
                      SizedBox(height: 2.h),
                      // ZOE phase 2 (06/12) — « HAT SICH BEWOR… » en allemand :
                      // le libellé se réduit pour tenir, il n'est jamais coupé.
                      FittedBox(
                        fit: BoxFit.scaleDown,
                        child: InterText(
                          text: 'ret655_applied'.tr.toUpperCase(),
                          fontSize: 9.5.sp,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 0.3,
                          color: AppColors.textSecondary(context),
                          maxLines: 1,
                          overflow: TextOverflow.visible,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
        ),
        Positioned(
          top: 0,
          right: 0,
          child: FavHeart655(
            providerId: p.id,
            providerRole: p.role,
            name: p.displayFirst,
            size: 13,
            disc: true,
          ),
        ),
        if (onRemove != null)
          Positioned(
            top: 0,
            left: 0,
            child: _RemoveX661(
              providerId: p.id,
              name: p.displayFirst,
              onTap: onRemove!,
            ),
          ),
      ],
    );
  }
}

/// 661 — petit « × » bien visible (rond foncé, croix blanche), zone d'appui
/// de 40 pt, posé en haut à gauche de la vignette (le cœur est à droite).
class _RemoveX661 extends StatelessWidget {
  const _RemoveX661({
    required this.providerId,
    required this.name,
    required this.onTap,
  });
  final String providerId;
  final String name;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final double d = 13.sp + 12;
    return Semantics(
      button: true,
      label: 'ret661_viewed_remove_name'.tr.replaceAll('{name}', name),
      excludeSemantics: true,
      child: InkResponse(
        key: Key('ret661_remove_$providerId'),
        radius: 22,
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minWidth: 40, minHeight: 40),
          child: Center(
            child: Container(
              width: d,
              height: d,
              alignment: Alignment.center,
              // 661 (PAM, finition) — pastille claire à filet fin, croix
              // anthracite ; ombre minime pour rester lisible sur une photo.
              decoration: BoxDecoration(
                color: U661.surface(context),
                shape: BoxShape.circle,
                border: Border.all(color: U661.line(context)),
                boxShadow: <BoxShadow>[
                  BoxShadow(
                    color: AppColors.shadow(0.12),
                    blurRadius: 3,
                    offset: const Offset(0, 1),
                  ),
                ],
              ),
              child: Icon(Icons.close_rounded, size: 14.sp, color: U661.ink(context)),
            ),
          ),
        ),
      ),
    );
  }
}

/// 661 — « Tout effacer » en bout de la rangée « Vus récemment ».
class _ClearAllTile661 extends StatelessWidget {
  const _ClearAllTile661({required this.onTap});
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    // 661 (PAM, finition) — vignette discrète : surface claire, filet fin,
    // icône sans disque, libellé gris chaud.
    final Color ink = U661.soft(context);
    return Semantics(
      button: true,
      label: 'ret661_viewed_clear_all'.tr,
      excludeSemantics: true,
      child: Material(
        color: U661.surface(context),
        borderRadius: BorderRadius.circular(U661.rCard),
        child: InkWell(
          key: const Key('ret661_viewed_clear_all'),
          borderRadius: BorderRadius.circular(U661.rCard),
          onTap: onTap,
          child: Container(
            width: 92.w,
            padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 10.h),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(U661.rCard),
              border: Border.all(color: U661.line(context)),
            ),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: <Widget>[
                Icon(Icons.delete_sweep_outlined, size: 22.sp, color: U661.muted(context)),
                SizedBox(height: 8.h),
                Text(
                  'ret661_viewed_clear_all'.tr,
                  maxLines: 2,
                  textAlign: TextAlign.center,
                  style: T661.caption(context, color: ink).copyWith(fontWeight: FontWeight.w600, fontSize: 12.5),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// ───────────────────────────── profil ─────────────────────────────

/// Profil public d'un gardien / promeneur vu par un propriétaire : le cœur
/// « Garder / Gardé » (aligné à droite, sous l'en-tête) et le repère « vu ».
/// Rien sur son propre profil ni pour un gardien / promeneur qui regarde.
class ProfileRet655 extends StatefulWidget {
  const ProfileRet655({
    super.key,
    required this.providerId,
    required this.role,
    required this.name,
    this.applicationId,
    this.round670 = false,
  });

  /// 670 — rond blanc dans la barre du haut de la fiche (même cœur, mêmes règles, même compteur « vu récemment »).
  final bool round670;

  final String providerId;
  final String role;
  final String name;

  /// Candidature d'où vient le propriétaire (feuille des candidats).
  final String? applicationId;

  @override
  State<ProfileRet655> createState() => _ProfileRet655State();
}

class _ProfileRet655State extends State<ProfileRet655> {
  bool get _ownerViewer {
    try {
      final r = (Get.find<AuthController>().userRole.value ?? '').toLowerCase();
      return r == 'owner';
    } catch (_) {
      return false;
    }
  }

  @override
  void initState() {
    super.initState();
    if (Ret655Flags.on &&
        _ownerViewer &&
        !SelfProfiles.isMe(widget.providerId)) {
      Ret655Controller.to.markViewed(
        providerId: widget.providerId,
        providerRole: widget.role,
        applicationId: widget.applicationId,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!Ret655Flags.on ||
        !_ownerViewer ||
        SelfProfiles.isMe(widget.providerId)) {
      return SizedBox(width: widget.round670 ? 44 : 0);
    }
    if (widget.round670) {
      return Container(
        key: const Key('ret655_profile_heart'),
        width: 44,
        height: 44,
        decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle),
        child: FavHeart655(providerId: widget.providerId, providerRole: widget.role, name: widget.name, size: 23, onWhite: true),
      );
    }
    return Padding(
      padding: EdgeInsets.fromLTRB(16.w, 6.h, 16.w, 0),
      child: Align(
        alignment: Alignment.center,
        child: Container(
          key: const Key('ret655_profile_heart'),
          decoration: BoxDecoration(
            color: AppColors.card(context),
            borderRadius: BorderRadius.circular(999),
            border: Border.all(color: _ownerRed.withValues(alpha: 0.25)),
          ),
          padding: EdgeInsets.symmetric(horizontal: 6.w),
          child: FavHeart655(
            providerId: widget.providerId,
            providerRole: widget.role,
            name: widget.name,
            size: 19,
            withLabel: true,
          ),
        ),
      ),
    );
  }
}
