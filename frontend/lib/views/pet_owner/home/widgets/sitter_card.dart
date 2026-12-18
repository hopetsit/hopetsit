import 'dart:async';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/models/sitter_model.dart';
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

/// Premium pet-sitter card for the Owner's "Pet-sitters" tab.
///
/// Visual parity with [WalkerCard] — same premium layout, only the accent
/// colour (blue for sitters) and the tariff labels differ. Built to match the
/// premium mockups: avatar with online dot, name + verified + role chip,
/// rating / city / distance, a right-hand stats column (services done,
/// availability, response time), a bordered tariff group, an "À propos de moi"
/// box and a full-width CTA.
class SitterCard extends StatelessWidget {
  const SitterCard({
    super.key,
    required this.sitter,
    required this.onSendRequest,
    this.onTap,
    this.onBlock,
    this.estimatedCost,
    this.estimatedDays,
    this.isFavorite = false,
    this.onToggleFavorite,
  });

  final SitterModel sitter;
  final VoidCallback onSendRequest;
  final VoidCallback? onTap;

  /// Optional "block this sitter" action shown in the card's ⋮ menu.
  final VoidCallback? onBlock;

  /// v444 — Favoris : true quand l'owner a « liké » ce sitter (cœur plein).
  /// [onToggleFavorite] ajoute/retire des favoris. Quand le callback est null
  /// (ex. rôle non-owner), le cœur n'est pas rendu.
  final bool isFavorite;
  final VoidCallback? onToggleFavorite;

  /// Retained for constructor compatibility with the home screen. The premium
  /// card no longer renders an estimate line, so these may be unused.
  final double? estimatedCost;
  final int? estimatedDays;

  /// Sitter segment accent — premium mockup blue.
  static const Color _sitterBlue = Color(0xFF2B6AFD);

  /// True when the sitter has configured NO availability at all (no calendar
  /// dates and no recurring weekly slots). Drives the "Indisponible" label.
  bool get _hasNoAvailability =>
      sitter.availableDates.isEmpty && sitter.availableTimeSlots.isEmpty;

  /// Availability label derived from the sitter's calendar.
  /// v445 — par défaut « Disponible aujourd'hui » : un prestataire qui ne
  /// configure RIEN est TOUJOURS disponible. On ne reflète « Indisponible » /
  /// une dispo précise que lorsqu'il a renseigné des dates concrètes.
  String _availabilityLabel() {
    if (_hasNoAvailability) return 'card_available_today'.tr;
    bool sameDay(DateTime a, DateTime b) =>
        a.year == b.year && a.month == b.month && a.day == b.day;
    final now = DateTime.now();
    final tomorrow = now.add(const Duration(days: 1));
    final today = sitter.availableDates.any((d) => sameDay(d, now));
    if (today) return 'card_available_today'.tr;
    final tmr = sitter.availableDates.any((d) => sameDay(d, tomorrow));
    if (tmr) return 'card_available_tomorrow'.tr;
    return 'card_available_on_request'.tr;
  }

  @override
  Widget build(BuildContext context) {
    final avatarUrl = sitter.avatar.url;
    final rating = sitter.averageRating > 0
        ? sitter.averageRating
        : sitter.rating;
    final city = sitter.displayCity;
    final distance = sitter.distanceKm;
    // Lot D — même format monétaire que partout (devise du gardien).
    // 655 (lot 8) — le propriétaire voit le prix FRAIS COMPRIS, le même que
    // la feuille PawMap et la fiche (20 %, 15 % pour un Top).
    final double? fee655 = cardOwnerFee655(
      viewerRoleNow(),
      sitter.id,
      isTop: sitter.isTopSitter,
    );
    String money(double v) => CurrencyHelper.formatCompact(
      sitter.currency,
      fee655 == null ? v : ownerPays655(v, fee655),
    );
    final bio = sitter.bio?.trim() ?? '';

    final bool isBoosted = sitter.isBoosted;

    // Tariff cells — only rates that are configured (> 0) are shown.
    final cells = <_TariffCell>[
      if (sitter.dailyRate > 0)
        _TariffCell(
          label: 'card_tariff_day'.tr,
          value: money(sitter.dailyRate),
          sub: 'card_sub_over_10h'.tr,
        ),
      if (sitter.weeklyRate > 0)
        _TariffCell(
          label: 'card_tariff_week'.tr,
          value: money(sitter.weeklyRate),
          sub: 'card_sub_7_days'.tr,
        ),
      if (sitter.monthlyRate > 0)
        _TariffCell(
          label: 'card_tariff_month'.tr,
          value: money(sitter.monthlyRate),
          sub: 'card_sub_30_days'.tr,
        ),
      if (sitter.extraPetRate > 0)
        _TariffCell(
          label: 'card_extra_pet'.tr,
          value: '+ ${money(sitter.extraPetRate)}',
          sub: 'xpet667_per'.tr, // 667 — une fois par réservation, par animal au-delà du premier
        ),
    ];

    // 667 — carte commune du nouveau design (mêmes données, mêmes gestes).
    return ProviderCard667(
      id: sitter.id,
      name: sitter.name.isNotEmpty ? sitter.name : 'card_role_sitter'.tr,
      roleLabel: 'card_role_sitter'.tr,
      accent: _sitterBlue,
      avatarUrl: avatarUrl,
      rating: rating,
      reviewsCount: sitter.reviewsCount,
      city: city,
      distance: distance == null ? '' : cardDistance655(distance), // lot 8 : « 2,0 km »
      verified: sitter.identityVerified,
      verifiedTooltip: 'profile_identity_verified'.tr,
      boosted: isBoosted,
      badge: sitter.isBoosted ? const BoostBadge() : null,
      video: sitter.presentationVideo655,
      onPlay: () {
        track654(kEvSittersListVideoPlayed655, path: '/app/accueil');
        unawaited(
          showVideoSheet655(
            context,
            video: sitter.presentationVideo655!,
            name: sitter.name,
            role: 'sitter',
            providerId: sitter.id,
          ),
        );
      },
      stats: <Stat667>[
      Stat667(Icons.pets_rounded, '${sitter.completedServicesCount} ${'card_keepings_done'.tr}'),
        Stat667(Icons.calendar_today_rounded, _availabilityLabel()),
        if (sitter.responseTimeMinutes > 0)
          Stat667(Icons.schedule_rounded, '${'card_response_in'.tr} ${sitter.responseTimeMinutes} min'),
      ],
      cells: <TariffCell667>[
        for (final _TariffCell c in cells) TariffCell667(label: c.label, value: c.value, sub: c.sub),
      ],
      feesNote: fee655 != null ? feesIncludedNote655(context) : null,
      bio: bio,
      isFavorite: isFavorite,
      onToggleFavorite: onToggleFavorite,
      onBlock: onBlock,
      onTap: onTap,
      ctaKey: const ValueKey<String>('sitter_card_cta'),
      // Lot 9 (BOB A1) — « Demander à Inès » : à CE prestataire (comme le
      // site), distinct de la bande « Publier pour tous… » ; jamais coupé.
      ctaLabel: 'lot9_ask_name'.tr.replaceAll('{name}', firstName655(sitter.name)),
      onCta: onSendRequest,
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
