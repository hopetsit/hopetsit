import 'dart:async';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:hopetsit/widgets/net_image620.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/models/walker_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/views/reviews/widgets/rating_stars.dart';
import 'package:hopetsit/widgets/boost_badge.dart';
import 'package:hopetsit/widgets/verified_badge.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/owner_fee655.dart';
import 'package:hopetsit/views/service_provider/widgets/book_as_owner.dart'
    show viewerRoleNow;
import 'package:hopetsit/views/service_provider/widgets/public_profile_kit.dart'
    show feesIncludedNote655;
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/utils/video655.dart';
import 'package:hopetsit/widgets/video655_owner.dart';
import 'package:hopetsit/utils/km655.dart';
import 'package:hopetsit/widgets/name_text655.dart' show firstName655;

/// Premium dog-walker card for the Owner's "Promeneurs" tab.
///
/// Visual parity with [SitterCard] — same premium layout, only the accent
/// colour (green for walkers) and the tariff labels differ. Built to match the
/// premium mockups: avatar with online dot, name + verified + role chip,
/// rating / city / distance, a right-hand stats column (walks done,
/// availability, response time), a bordered tariff group (30 min / 1h / 2h),
/// an "À propos de moi" box and a full-width CTA.
class WalkerCard extends StatelessWidget {
  const WalkerCard({
    super.key,
    required this.walker,
    required this.onRequestWalk,
    this.onTap,
    this.isFavorite = false,
    this.onToggleFavorite,
  });

  final WalkerModel walker;
  final VoidCallback onRequestWalk;
  final VoidCallback? onTap;

  /// v444 — Favoris : true quand l'owner a « liké » ce walker (cœur plein).
  /// [onToggleFavorite] ajoute/retire des favoris. Quand le callback est null
  /// (ex. rôle non-owner), le cœur n'est pas rendu.
  final bool isFavorite;
  final VoidCallback? onToggleFavorite;

  /// Walker accent — green premium mockup.
  static const Color _accent = AppColors.greenColor;

  /// Price for a specific duration (30 / 60 / 120 min). Null when the walker
  /// hasn't configured that tier yet.
  double? _rateFor(int minutes) {
    for (final r in walker.walkRates) {
      if (r.durationMinutes == minutes && r.enabled && r.basePrice > 0) {
        return r.basePrice;
      }
    }
    return null;
  }

  double? get _halfHourRate => _rateFor(30);
  double? get _hourlyRate => _rateFor(60);
  double? get _twoHourRate => _rateFor(120);

  /// True when the walker has configured NO availability at all (no calendar
  /// dates and no recurring weekly slots). Drives the "Indisponible" label.
  bool get _hasNoAvailability =>
      walker.availableDates.isEmpty && walker.availableTimeSlots.isEmpty;

  /// Availability label derived from the walker's calendar.
  /// v445 — par défaut « Disponible aujourd'hui » : un prestataire qui ne
  /// configure RIEN est TOUJOURS disponible. On ne reflète « Indisponible » /
  /// une dispo précise que lorsqu'il a renseigné des dates concrètes.
  String _availabilityLabel() {
    if (_hasNoAvailability) return 'card_available_today'.tr;
    bool sameDay(DateTime a, DateTime b) =>
        a.year == b.year && a.month == b.month && a.day == b.day;
    final now = DateTime.now();
    final tomorrow = now.add(const Duration(days: 1));
    final today = walker.availableDates.any((d) => sameDay(d, now));
    if (today) return 'card_available_today'.tr;
    final tmr = walker.availableDates.any((d) => sameDay(d, tomorrow));
    if (tmr) return 'card_available_tomorrow'.tr;
    return 'card_available_on_request'.tr;
  }

  @override
  Widget build(BuildContext context) {
    final avatarUrl = walker.avatar.url;
    final rating = walker.averageRating > 0
        ? walker.averageRating
        : walker.rating;
    final city = walker.displayCity.isNotEmpty
        ? walker.displayCity
        : walker.coverageCity;
    final distance = walker.distanceKm;
    final bio = walker.bio?.trim() ?? '';

    final bool isBoosted = walker.isBoosted;
    const Color boostGold = Color(0xFFF5990A);

    final halfHourRate = _halfHourRate;
    final hourRate = _hourlyRate;
    final twoHourRate = _twoHourRate;

    // Tariff cells — only configured durations are shown. Lot D : devise du
    // promeneur (avant : « € » en dur, faux pour un promeneur en USD / GBP).
    // 655 (lot 8) — le propriétaire voit le prix FRAIS COMPRIS, le même que
    // la feuille PawMap et la fiche (20 %, 15 % pour un Top).
    final double? fee655 = cardOwnerFee655(
      viewerRoleNow(),
      walker.id,
      isTop: walker.isTopWalker,
    );
    String money(double v) => CurrencyHelper.formatCompact(
      walker.currency,
      fee655 == null ? v : ownerPays655(v, fee655),
    );
    final cells = <_TariffCell>[
      if (halfHourRate != null)
        _TariffCell(
          label: 'card_tariff_30min'.tr,
          value: money(halfHourRate),
          sub: '',
        ),
      if (hourRate != null)
        _TariffCell(
          label: 'card_tariff_1h'.tr,
          value: money(hourRate),
          sub: '',
        ),
      if (twoHourRate != null)
        _TariffCell(
          label: 'card_tariff_2h'.tr,
          value: money(twoHourRate),
          sub: '',
        ),
      if (walker.extraPetRate > 0)
        _TariffCell(
          label: 'card_extra_pet'.tr,
          value: '+ ${money(walker.extraPetRate)}',
          sub: 'card_per_animal'.tr,
        ),
    ];

    return GestureDetector(
      onTap: onTap,
      child: Container(
        margin: EdgeInsets.only(bottom: 14.h),
        padding: EdgeInsets.all(16.w),
        decoration: BoxDecoration(
          color: U661.surface(context),
          borderRadius: BorderRadius.circular(20.r),
          border: isBoosted ? Border.all(color: boostGold, width: 2.5) : null,
          boxShadow: [
            if (isBoosted)
              BoxShadow(
                color: boostGold.withValues(alpha: 0.35),
                blurRadius: 8,
                spreadRadius: 1,
              ),
            BoxShadow(
              color: AppColors.shadow(0.05),
              blurRadius: 8,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _buildHeader(context, avatarUrl, rating, city, distance),
            if (cells.isNotEmpty) ...[
              SizedBox(height: 14.h),
              _buildTariffGroup(context, cells),
              if (fee655 != null) feesIncludedNote655(context),
            ],
            if (bio.isNotEmpty) ...[
              SizedBox(height: 14.h),
              _buildAboutBox(context, bio),
            ],
            SizedBox(height: 14.h),
            _buildCta(),
          ],
        ),
      ),
    );
  }

  Widget _buildHeader(
    BuildContext context,
    String avatarUrl,
    double rating,
    String city,
    double? distance,
  ) {
    final bool hasVideo = showVideo655(walker.presentationVideo655);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Avatar with green online dot.
        // 655 (lot 7) — même petit bouton lecture que la liste des candidats
        // quand le prestataire a une présentation vidéo.
        Stack(
          children: [
            VideoAvatarPlay655(
              key: ValueKey<String>('home_card_video655_${walker.id}'),
              video: walker.presentationVideo655,
              name: walker.name,
              color: AppColors.roleAccent('walker'),
              size: 12,
              onPlay: () {
                track654(kEvWalkersListVideoPlayed655, path: '/app/accueil');
                unawaited(
                  showVideoSheet655(
                    context,
                    video: walker.presentationVideo655!,
                    name: walker.name,
                    role: 'walker',
                    providerId: walker.id,
                  ),
                );
              },
              child: CircleAvatar(
                onBackgroundImageError: (avatarUrl.isNotEmpty)
                    ? netImageOnError620
                    : null,
                radius: 30.r,
                backgroundColor: const Color(0xFF4FD084),
                backgroundImage: avatarUrl.isNotEmpty
                    ? CachedNetworkImageProvider(avatarUrl, maxWidth: 180)
                    : null,
                child: avatarUrl.isEmpty
                    ? Icon(
                        Icons.directions_walk_rounded,
                        size: 26.sp,
                        color: Colors.white,
                      )
                    : null,
              ),
            ),
            Positioned(
              right: 1.w,
              // 655 (lot 7) — le bouton lecture prend le coin bas-droit.
              top: hasVideo ? 1.h : null,
              bottom: hasVideo ? null : 1.h,
              child: Container(
                width: 13.w,
                height: 13.w,
                decoration: BoxDecoration(
                  color: AppColors.greenColor,
                  shape: BoxShape.circle,
                  border: Border.all(color: U661.surface(context), width: 2),
                ),
              ),
            ),
          ],
        ),
        SizedBox(width: 12.w),
        // Identity column.
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Flexible(
                    child: OneLine657(child: InterText(
                      text: walker.name.isNotEmpty
                          ? walker.name
                          : 'card_role_walker'.tr,
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary(context),
                      maxLines: 1,
                    )),
                  ),
                  if (walker.identityVerified) ...[
                    SizedBox(width: 5.w),
                    VerifiedBadge(
                      isVerified: true,
                      tooltipText: 'identity_badge_verified'.tr,
                    ),
                  ],
                ],
              ),
              SizedBox(height: 4.h),
              _roleChip(),
              SizedBox(height: 5.h),
              // v565 (point 38) — étoiles modernes, « Nouveau » sans avis.
              Row(
                children: [
                  Flexible(
                    child: RatingStars(
                      rating: rating,
                      reviewsCount: walker.reviewsCount,
                      size: 14,
                      compact: true,
                    ),
                  ),
                ],
              ),
              if (city.isNotEmpty) ...[
                SizedBox(height: 3.h),
                Row(
                  children: [
                    Icon(
                      Icons.place_rounded,
                      size: 14.sp,
                      color: AppColors.textSecondary(context),
                    ),
                    SizedBox(width: 3.w),
                    Flexible(
                      child: InterText(
                        text: city,
                        fontSize: 12,
                        color: AppColors.textSecondary(context),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
              ],
              if (distance != null) ...[
                SizedBox(height: 3.h),
                InterText(
                  text: cardDistance655(
                    distance,
                  ), // lot 8 : « 2,0 km », jamais de mètres
                  fontSize: 11,
                  color: AppColors.textSecondary(context),
                ),
              ],
            ],
          ),
        ),
        SizedBox(width: 8.w),
        // Stats column + badges.
        Column(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (onToggleFavorite != null) _buildFavoriteButton(context),
                if (walker.isBoosted)
                  const BoostBadge()
                else if (walker.isTopWalker)
                  const TopProviderBadge(),
              ],
            ),
            SizedBox(height: 4.h),
            _statRow(
              context,
              Icons.directions_walk_rounded,
              '${walker.completedWalksCount} ${'card_walks_done'.tr}',
            ),
            SizedBox(height: 4.h),
            _statRow(
              context,
              Icons.calendar_today_rounded,
              _availabilityLabel(),
            ),
            if (walker.responseTimeMinutes > 0) ...[
              SizedBox(height: 4.h),
              _statRow(
                context,
                Icons.schedule_rounded,
                '${'card_response_in'.tr} ${walker.responseTimeMinutes} min',
              ),
            ],
          ],
        ),
      ],
    );
  }

  /// v444 — cœur favori. Plein rouge quand liké, contour sinon. Tap → toggle.
  Widget _buildFavoriteButton(BuildContext context) {
    const Color favRed = Color(0xFFE63131);
    return Semantics(
      button: true,
      label: isFavorite
          ? 'favorite_remove_tooltip'.tr
          : 'favorite_add_tooltip'.tr,
      // 656 — Daniel : « je n'ai pas vu les favoris ». Le cœur seul, gris,
      // ne disait pas à quoi il sert : libellé « Garder » / « Gardé » dessous
      // (largeur bornée, le texte se réduit plutôt que de pousser la carte).
      child: InkResponse(
        onTap: onToggleFavorite,
        radius: 26.r,
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: 2.w, vertical: 2.w),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Icon(
                isFavorite
                    ? Icons.favorite_rounded
                    : Icons.favorite_border_rounded,
                size: 20.sp,
                color: isFavorite ? favRed : AppColors.textSecondary(context),
              ),
              SizedBox(
                width: 46.w,
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: InterText(
                    key: const ValueKey<String>('card_fav_label'),
                    text: (isFavorite ? 'ret655_fav_kept' : 'ret655_fav_keep')
                        .tr,
                    fontSize: 10,
                    fontWeight: FontWeight.w700,
                    color: isFavorite
                        ? favRed
                        : AppColors.textSecondary(context),
                    maxLines: 1,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _roleChip() {
    return Container(
      padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 3.h),
      decoration: BoxDecoration(
        color: AppColors.softTint(_accent, 0.12),
        borderRadius: BorderRadius.circular(8.r),
      ),
      child: InterText(
        text: 'card_role_walker'.tr,
        fontSize: 10.5,
        fontWeight: FontWeight.w700,
        color: _accent,
      ),
    );
  }

  Widget _statRow(BuildContext context, IconData icon, String text) {
    // Raccord 657 — en langue longue (« 0 spacerów zrealizowanych ») cette
    // colonne prenait toute la largeur et le NOM tombait à ~30 % de sa
    // taille sur un écran de 320 pt. Elle est bornée à 30 % de l'écran : le
    // libellé passe alors sur deux lignes (`OneLine657`), le nom garde sa
    // place. Sans effet quand le libellé tient (français à 393 pt).
    return ConstrainedBox(
      constraints: BoxConstraints(
        maxWidth: MediaQuery.sizeOf(context).width * 0.30,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 13.sp, color: _accent),
          SizedBox(width: 4.w),
          Flexible(
            child: OneLine657(alignment: AlignmentDirectional.centerEnd, child: InterText(
              text: text,
              fontSize: 10.5,
              fontWeight: FontWeight.w500,
              color: AppColors.textSecondary(context),
              maxLines: 1,
              textAlign: TextAlign.end,
            )),
          ),
        ],
      ),
    );
  }

  Widget _buildTariffGroup(BuildContext context, List<_TariffCell> cells) {
    final children = <Widget>[];
    for (var i = 0; i < cells.length; i++) {
      children.add(Expanded(child: _tariffCellWidget(context, cells[i])));
      if (i != cells.length - 1) {
        children.add(
          Container(
            width: 0.8,
            height: 42.h,
            color: _accent.withValues(alpha: 0.25),
          ),
        );
      }
    }
    return Container(
      padding: EdgeInsets.symmetric(vertical: 10.h, horizontal: 4.w),
      decoration: BoxDecoration(
        color: AppColors.softTint(_accent, 0.06),
        borderRadius: BorderRadius.circular(14.r),
        border: Border.all(color: AppColors.paleTint(_accent).withValues(alpha: 0.20), width: 1),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: children,
      ),
    );
  }

  Widget _tariffCellWidget(BuildContext context, _TariffCell cell) {
    return Padding(
      padding: EdgeInsets.symmetric(horizontal: 4.w),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          OneLine657(alignment: Alignment.center, child: InterText(
            text: cell.label,
            fontSize: 9.5,
            color: AppColors.textSecondary(context),
            maxLines: 1,
            textAlign: TextAlign.center,
          )),
          SizedBox(height: 2.h),
          OneLine657(alignment: Alignment.center, child: InterText(
            text: cell.value,
            fontSize: 15,
            fontWeight: FontWeight.w800,
            color: _accent,
            maxLines: 1,
            textAlign: TextAlign.center,
          )),
          if (cell.sub.isNotEmpty) ...[
            SizedBox(height: 1.h),
            OneLine657(alignment: Alignment.center, child: InterText(
              text: cell.sub,
              fontSize: 9,
              color: AppColors.textSecondary(context),
              maxLines: 1,
              textAlign: TextAlign.center,
            )),
          ],
        ],
      ),
    );
  }

  Widget _buildAboutBox(BuildContext context, String bio) {
    return Container(
      width: double.infinity,
      padding: EdgeInsets.all(12.w),
      decoration: BoxDecoration(
        color: AppColors.softTint(_accent, 0.06),
        borderRadius: BorderRadius.circular(14.r),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.person_outline_rounded, size: 14.sp, color: _accent),
              SizedBox(width: 6.w),
              InterText(
                text: 'post_about_owner'.tr,
                fontSize: 12,
                fontWeight: FontWeight.w700,
                color: _accent,
              ),
            ],
          ),
          SizedBox(height: 6.h),
          InterText(
            text: bio,
            fontSize: 12,
            color: AppColors.textSecondary(context),
            maxLines: 3,
            overflow: TextOverflow.ellipsis,
          ),
        ],
      ),
    );
  }

  Widget _buildCta() {
    return SizedBox(
      key: const ValueKey<String>('walker_card_cta'),
      width: double.infinity,
      child: ElevatedButton.icon(
        onPressed: onRequestWalk,
        style: ElevatedButton.styleFrom(
          backgroundColor: _accent,
          padding: EdgeInsets.symmetric(vertical: 13.h),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(24.r),
          ),
          elevation: 0,
        ),
        icon: Icon(Icons.send_rounded, size: 16.sp, color: Colors.white),
        // Lot 9 (BOB A1) — « Demander à Inès » : à CE prestataire (comme le
        // site), distinct de la bande « Publier pour tous… » ; jamais coupé.
        // ElevatedButton.icon pose déjà un Flexible autour du libellé.
        label: FittedBox(
          fit: BoxFit.scaleDown,
          child: InterText(
            text: 'lot9_ask_name'.tr.replaceAll(
              '{name}',
              firstName655(walker.name),
            ),
            fontSize: 13.5,
            fontWeight: FontWeight.w700,
            color: Colors.white,
            maxLines: 1,
          ),
        ),
      ),
    );
  }
}

/// Single tariff cell data holder for the bordered tariff group.
class _TariffCell {
  const _TariffCell({
    required this.label,
    required this.value,
    required this.sub,
  });

  final String label;
  final String value;
  final String sub;
}
