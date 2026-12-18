import 'dart:async';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/models/walker_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/widgets/boost_badge.dart';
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
import 'package:hopetsit/views/pet_owner/home/widgets/provider_card667.dart';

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
          sub: 'xpet667_per'.tr, // 667 — une fois par réservation, par animal au-delà du premier
        ),
    ];

    // 667 — carte commune du nouveau design (mêmes données, mêmes gestes).
    return ProviderCard667(
      id: walker.id,
      name: walker.name.isNotEmpty ? walker.name : 'card_role_walker'.tr,
      roleLabel: 'card_role_walker'.tr,
      accent: _accent,
      avatarUrl: avatarUrl,
      rating: rating,
      reviewsCount: walker.reviewsCount,
      city: city,
      distance: distance == null ? '' : cardDistance655(distance), // lot 8 : « 2,0 km »
      verified: walker.identityVerified,
      verifiedTooltip: 'identity_badge_verified'.tr,
      boosted: isBoosted,
      badge: walker.isBoosted ? const BoostBadge() : (walker.isTopWalker ? const TopProviderBadge() : null),
      video: walker.presentationVideo655,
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
      stats: <Stat667>[
      Stat667(Icons.directions_walk_rounded, '${walker.completedWalksCount} ${'card_walks_done'.tr}'),
        Stat667(Icons.calendar_today_rounded, _availabilityLabel()),
        if (walker.responseTimeMinutes > 0)
          Stat667(Icons.schedule_rounded, '${'card_response_in'.tr} ${walker.responseTimeMinutes} min'),
      ],
      cells: <TariffCell667>[
        for (final _TariffCell c in cells) TariffCell667(label: c.label, value: c.value, sub: c.sub),
      ],
      feesNote: fee655 != null ? feesIncludedNote655(context) : null,
      bio: bio,
      isFavorite: isFavorite,
      onToggleFavorite: onToggleFavorite,
      onBlock: null,
      onTap: onTap,
      ctaKey: const ValueKey<String>('walker_card_cta'),
      // Lot 9 (BOB A1) — « Demander à Inès » : à CE prestataire (comme le
      // site), distinct de la bande « Publier pour tous… » ; jamais coupé.
      ctaLabel: 'lot9_ask_name'.tr.replaceAll('{name}', firstName655(walker.name)),
      onCta: onRequestWalk,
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
