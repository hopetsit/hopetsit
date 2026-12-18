// 667 (PAM, 15/12/2026) — carte d'un gardien ou d'un promeneur dans les
// onglets « Gardiens » / « Promeneurs » de l'accueil propriétaire, au nouveau
// design (maquettes « accueils v2 »). Commune à `SitterCard` et `WalkerCard`,
// qui gardent leurs données, leurs tarifs et leurs gestes.
//
// Corrige au passage (BOB, point 3) : sur un profil boosté, le prénom était
// écrasé et la distance coupée par la colonne de droite ; les repères
// (gardes réalisées, disponibilité, réponse) passent sous le nom, en pastilles.
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/video655.dart';
import 'package:hopetsit/views/reviews/widgets/rating_stars.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/verified_badge.dart';
import 'package:hopetsit/widgets/video655_owner.dart';

/// Une case de tarif (« Tarif jour / 36 € / + de 10 h »).
class TariffCell667 {
  const TariffCell667({required this.label, required this.value, this.sub = ''});
  final String label;
  final String value;
  final String sub;
}

/// Un repère sous le nom (« 12 gardes réalisées »).
class Stat667 {
  const Stat667(this.icon, this.text);
  final IconData icon;
  final String text;
}

class ProviderCard667 extends StatelessWidget {
  const ProviderCard667({
    super.key,
    required this.id,
    required this.name,
    required this.roleLabel,
    required this.accent,
    required this.avatarUrl,
    required this.rating,
    required this.reviewsCount,
    required this.city,
    required this.distance,
    required this.stats,
    required this.cells,
    required this.bio,
    required this.ctaKey,
    required this.ctaLabel,
    required this.onCta,
    this.video,
    this.onPlay,
    this.verified = false,
    this.verifiedTooltip = '',
    this.boosted = false,
    this.badge,
    this.feesNote,
    this.isFavorite = false,
    this.onToggleFavorite,
    this.onBlock,
    this.onTap,
  });

  final String id;
  final String name;
  final String roleLabel;
  final Color accent;
  final String avatarUrl;
  final double rating;
  final int reviewsCount;
  final String city;

  /// « À ~2 km de toi » (déjà écrit) ; '' = inconnue.
  final String distance;
  final List<Stat667> stats;
  final List<TariffCell667> cells;
  final String bio;
  final Key ctaKey;
  final String ctaLabel;
  final VoidCallback onCta;
  final PresentationVideo655? video;
  final VoidCallback? onPlay;
  final bool verified;
  final String verifiedTooltip;

  /// Boosté : cadre doré (comme avant).
  final bool boosted;

  /// « Boosté » / « Top ».
  final Widget? badge;

  /// « Prix que tu paies, frais de service compris » (null = rien).
  final Widget? feesNote;
  final bool isFavorite;
  final VoidCallback? onToggleFavorite;
  final VoidCallback? onBlock;
  final VoidCallback? onTap;

  static const Color _boostGold = Color(0xFFF5990A);

  @override
  Widget build(BuildContext context) {
    final Color tone = D667.accent(context, accent);
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Card661u(
        accent: accent,
        onTap: onTap,
        borderColor: boosted ? _boostGold : null,
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                _avatar(context),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Row(
                        children: <Widget>[
                          Flexible(
                            child: OneLine657(
                              child: Text(name, maxLines: 1, style: T661.title(context, 17)),
                            ),
                          ),
                          if (verified) ...<Widget>[
                            const SizedBox(width: 5),
                            VerifiedBadge(isVerified: true, tooltipText: verifiedTooltip),
                          ],
                        ],
                      ),
                      const SizedBox(height: 4),
                      Wrap(
                        spacing: 6,
                        runSpacing: 4,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: <Widget>[
                          DotPill667(label: roleLabel, accent: accent, dot: false),
                          if (badge != null) badge!,
                        ],
                      ),
                      const SizedBox(height: 6),
                      // 667 (BOB, point 7) — la note OU « Nouveau », jamais les deux.
                      RatingStars(rating: rating, reviewsCount: reviewsCount, size: 14, compact: true),
                      if (city.isNotEmpty || distance.isNotEmpty) ...<Widget>[
                        const SizedBox(height: 4),
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: <Widget>[
                            Padding(
                              padding: const EdgeInsets.only(top: 1),
                              child: Icon(Icons.place_rounded, size: 15, color: tone),
                            ),
                            const SizedBox(width: 3),
                            // Ville et distance : passent à la ligne, jamais coupées.
                            Expanded(
                              child: Text(
                                <String>[city, distance].where((String x) => x.isNotEmpty).join(' · '),
                                style: T661.caption(context, color: D667.soft(context)),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(width: 4),
                Column(
                  children: <Widget>[
                    if (onToggleFavorite != null) _favorite(context),
                    if (onBlock != null) _menu(context),
                  ],
                ),
              ],
            ),
            if (stats.isNotEmpty) ...<Widget>[
              const SizedBox(height: 12),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: <Widget>[
                  for (final Stat667 st in stats)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        color: infoFill667(context, accent),
                        borderRadius: BorderRadius.circular(13),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: <Widget>[
                          Icon(st.icon, size: 14, color: tone),
                          const SizedBox(width: 5),
                          Flexible(
                            child: Text(
                              st.text,
                              style: T661.caption(context, color: D667.ink(context))
                                  .copyWith(fontSize: 12, fontWeight: FontWeight.w600),
                            ),
                          ),
                        ],
                      ),
                    ),
                ],
              ),
            ],
            if (cells.isNotEmpty) ...<Widget>[
              const SizedBox(height: 12),
              _tariffs(context, tone),
              if (feesNote != null) feesNote!,
            ],
            if (bio.isNotEmpty) ...<Widget>[
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: D667.quiet(context),
                  borderRadius: BorderRadius.circular(D667.rInfo),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Text(
                      'post_about_owner'.tr,
                      style: T661.caption(context, color: D667.soft(context))
                          .copyWith(fontSize: 12, fontWeight: FontWeight.w700),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      bio,
                      maxLines: 3,
                      overflow: TextOverflow.ellipsis,
                      style: T661.body(context).copyWith(fontSize: 14),
                    ),
                  ],
                ),
              ),
            ],
            const SizedBox(height: 14),
            Primary661(
              key: ctaKey,
              label: ctaLabel,
              icon: Icons.send_rounded,
              accent: accent,
              height: 52,
              fontSize: 16,
              onTap: onCta,
            ),
          ],
        ),
      ),
    );
  }

  Widget _avatar(BuildContext context) {
    final Widget face = Face667(name: name, url: avatarUrl, accent: accent, size: 64);
    return Stack(
      clipBehavior: Clip.none,
      children: <Widget>[
        VideoAvatarPlay655(
          key: ValueKey<String>('home_card_video655_$id'),
          video: video,
          name: name,
          color: accent,
          size: 12,
          onPlay: onPlay ?? () {},
          child: face,
        ),
        // Point vert décoratif (comme avant), en haut quand le bouton vidéo
        // prend le coin bas-droit.
        Positioned(
          right: 1,
          top: showVideo655(video) ? 1 : null,
          bottom: showVideo655(video) ? null : 1,
          child: Container(
            width: 14,
            height: 14,
            decoration: BoxDecoration(
              color: AppColors.greenColor,
              shape: BoxShape.circle,
              border: Border.all(color: D667.card(context), width: 2.5),
            ),
          ),
        ),
      ],
    );
  }

  Widget _favorite(BuildContext context) {
    const Color favRed = Color(0xFFE63131);
    return Semantics(
      button: true,
      label: isFavorite ? 'favorite_remove_tooltip'.tr : 'favorite_add_tooltip'.tr,
      child: InkResponse(
        onTap: onToggleFavorite,
        radius: 26,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minWidth: 48, minHeight: 44),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Icon(
                isFavorite ? Icons.favorite_rounded : Icons.favorite_border_rounded,
                size: 22,
                color: isFavorite ? favRed : D667.soft(context),
              ),
              SizedBox(
                width: 52,
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text(
                    (isFavorite ? 'ret655_fav_kept' : 'ret655_fav_keep').tr,
                    key: const ValueKey<String>('card_fav_label'),
                    maxLines: 1,
                    style: T661.caption(context, color: isFavorite ? favRed : D667.soft(context))
                        .copyWith(fontSize: 11, fontWeight: FontWeight.w700),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _menu(BuildContext context) {
    return PopupMenuButton<String>(
      icon: Icon(Icons.more_vert, size: 20, color: D667.soft(context)),
      padding: EdgeInsets.zero,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      color: D667.card(context),
      itemBuilder: (_) => <PopupMenuEntry<String>>[
        PopupMenuItem<String>(
          value: 'block',
          child: Row(
            children: <Widget>[
              const Icon(Icons.block, size: 16, color: AppColors.primaryColor),
              const SizedBox(width: 8),
              Text(
                'service_card_block'.tr,
                style: T661.bodyStrong(context, color: AppColors.ownerText).copyWith(fontSize: 13),
              ),
            ],
          ),
        ),
      ],
      onSelected: (String value) {
        if (value == 'block') onBlock?.call();
      },
    );
  }

  Widget _tariffs(BuildContext context, Color tone) {
    // 667 — petit écran (320 pt) ou texte agrandi : les 4 cases passent en
    // grille 2 × 2 plutôt que de couper « supplémentaire » au milieu du mot.
    return LayoutBuilder(builder: (BuildContext context, BoxConstraints box) {
      final double perCell = (box.maxWidth - 8 - (cells.length - 1)) / cells.length;
      // Le mot le plus long d'un libellé (« supplémentaire ») doit tenir
      // entier dans sa case ; sinon : grille 2 × 2.
      final TextStyle label = T661.caption(context, color: D667.soft(context)).copyWith(fontSize: 11, height: 1.15);
      double longest = 0;
      for (final TariffCell667 c in cells) {
        for (final String w in '${c.label} ${c.sub}'.split(RegExp(r'\s+'))) {
          if (w.isEmpty) continue;
          final TextPainter tp = TextPainter(
            text: TextSpan(text: w, style: label),
            textDirection: Directionality.of(context),
            textScaler: MediaQuery.textScalerOf(context),
            maxLines: 1,
          )..layout();
          longest = math.max(longest, tp.width);
          tp.dispose();
        }
      }
      if (cells.length > 2 && longest > perCell - 10) {
        final List<Widget> rows = <Widget>[];
        for (int i = 0; i < cells.length; i += 2) {
          if (i > 0) rows.add(Container(height: 1, color: D667.line(context, accent)));
          rows.add(Padding(
            padding: const EdgeInsets.symmetric(vertical: 6),
            child: _tariffRow(context, tone, cells.sublist(i, math.min(i + 2, cells.length))),
          ));
        }
        return Container(
          padding: const EdgeInsets.symmetric(vertical: 4, horizontal: 4),
          decoration: BoxDecoration(
            color: infoFill667(context, accent),
            borderRadius: BorderRadius.circular(D667.rInfo),
          ),
          child: Column(mainAxisSize: MainAxisSize.min, children: rows),
        );
      }
      return Container(
        padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 4),
        decoration: BoxDecoration(
          color: infoFill667(context, accent),
          borderRadius: BorderRadius.circular(D667.rInfo),
        ),
        child: _tariffRow(context, tone, cells),
      );
    });
  }

  Widget _tariffRow(BuildContext context, Color tone, List<TariffCell667> cells) {
    final List<Widget> row = <Widget>[];
    for (int i = 0; i < cells.length; i++) {
      if (i > 0) {
        row.add(Container(width: 1, height: 40, color: D667.line(context, accent)));
      }
      final TariffCell667 c = cells[i];
      row.add(Expanded(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 4),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              // Libellés : deux lignes au besoin (allemand, polonais), jamais coupés.
              Text(c.label, maxLines: 3, textAlign: TextAlign.center,
                  style: T661.caption(context, color: D667.soft(context)).copyWith(fontSize: 11, height: 1.15)),
              const SizedBox(height: 2),
              OneLine657(
                alignment: Alignment.center,
                child: Text(c.value, maxLines: 1, textAlign: TextAlign.center,
                    style: T661.title(context, 16, color: tone)),
              ),
              if (c.sub.isNotEmpty)
                Text(c.sub, maxLines: 2, textAlign: TextAlign.center,
                    style: T661.caption(context, color: D667.soft(context)).copyWith(fontSize: 10.5, height: 1.15)),
            ],
          ),
        ),
      ));
    }
    return Row(crossAxisAlignment: CrossAxisAlignment.center, children: row);
  }
}
