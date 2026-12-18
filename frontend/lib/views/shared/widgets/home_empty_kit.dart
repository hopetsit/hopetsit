// v571 — Kit « vraiment rien à afficher » des accueils prestataires.
//
// Daniel : « quand il n'y a pas d'annonce, l'écran est triste » (icône boîte
// grise + « Aucune publication disponible » + « Rafraîchir » en rouge). Ce kit
// le remplace par un état vide accueillant : le logo PawMap qui respire, un
// titre chaleureux, une phrase qui rassure, puis 3 cartes d'action utiles et un
// bouton « Rafraîchir » à la couleur du rôle.
//
// Les widgets sont PUBLICS et paramétrés par la couleur d'accent : l'accueil
// gardien (bleu), promeneur (vert) et, le cas échéant, propriétaire (orange)
// peuvent tous s'en servir. Aucune navigation ici — tout passe par callbacks,
// pour que le kit reste testable et réutilisable.
//
// ⚠️ Le kit ne défile PAS tout seul : il s'insère dans le scroll de l'écran
// appelant, qui porte déjà le dégagement du menu flottant du bas
// (`110.h + appBottomInset(context)` sur l'accueil gardien/promeneur).
import 'dart:math' as math;
import 'package:hopetsit/utils/units657.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/apply_distance617.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/paw_tab_bar.dart' show PawMapLogo;
import 'package:hopetsit/views/shared/widgets/home_hero3110.dart';
import 'package:hopetsit/views/shared/widgets/provider_home3110.dart';
import 'package:hopetsit/widgets/status0912.dart';
import 'package:hopetsit/widgets/ui661.dart' show T661, Primary661;
import 'package:hopetsit/views/shared/widgets/home667_kit.dart';

/// Illustration de l'état vide : le logo PawMap posé dans un halo teinté à
/// l'accent du rôle, avec une douce animation de respiration.
class HomeEmptyIllustration extends StatefulWidget {
  const HomeEmptyIllustration({
    super.key,
    required this.accent,
    this.size = 116,
  });

  final Color accent;

  /// Diamètre du halo (en dp logiques, passé tel quel — l'appelant décide s'il
  /// veut le multiplier par `.w`).
  final double size;

  @override
  State<HomeEmptyIllustration> createState() => _HomeEmptyIllustrationState();
}

class _HomeEmptyIllustrationState extends State<HomeEmptyIllustration>
    with SingleTickerProviderStateMixin {
  // v571 — Daniel : « la patte un peu animée, mais classe ». Une seule boucle
  // lente (5,2 s) pilote tout : deux ondes « je cherche autour de toi » qui
  // partent de l'épingle, une respiration douce, et les 4 doigts qui se
  // rangent puis ressortent l'un après l'autre une fois par cycle.
  late final AnimationController _loop = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 5200),
  )..repeat();

  @override
  void dispose() {
    _loop.dispose();
    super.dispose();
  }


  @override
  Widget build(BuildContext context) {
    final double size = widget.size;
    return RepaintBoundary(
      child: AnimatedBuilder(
        animation: _loop,
        builder: (BuildContext context, Widget? _) {
          final double t = _loop.value;
          // Respiration : 2 allers-retours par cycle, amplitude discrète.
          final double breath = 0.5 - 0.5 * math.cos(t * 4 * math.pi);
          return SizedBox(
            width: size,
            height: size,
            child: Stack(
              alignment: Alignment.center,
              children: <Widget>[
                // Halo de fond.
                Container(
                  width: size,
                  height: size,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: RadialGradient(
                      colors: <Color>[
                        AppColors.paleTint(widget.accent).withValues(alpha: 0.10 + 0.06 * breath),
                        AppColors.paleTint(widget.accent).withValues(alpha: 0.04),
                      ],
                    ),
                  ),
                ),
                // Deux ondes décalées d'un demi-cycle.
                for (final double phase in const <double>[0.0, 0.5])
                  _ring(size, (t * 2 + phase) % 1.0),
                Transform.scale(
                  scale: 1.0 + 0.035 * breath,
                  child: PawMapLogo(size: size * 0.58),
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _ring(double size, double p) {
    final double eased = Curves.easeOutCubic.transform(p);
    final double d = size * (0.42 + 0.58 * eased);
    return Container(
      width: d,
      height: d,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(
          color: widget.accent.withValues(alpha: 0.30 * (1 - p)),
          width: 1.4,
        ),
      ),
    );
  }
}

/// Carte d'action de l'état vide : icône dans un rond teinté, titre,
/// sous-titre, chevron.
class HomeEmptyActionCard extends StatelessWidget {
  const HomeEmptyActionCard({
    super.key,
    required this.accent,
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final Color accent;
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(bottom: 10.h),
      child: Material(
        color: G662.surface(context),
        borderRadius: BorderRadius.circular(18.r),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Container(
            padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 12.h),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(18.r),
              border: Border.all(
                color: G662.line(context),
                width: 1,
              ),
            ),
            child: Row(
              children: <Widget>[
                Container(
                  width: 38.w,
                  height: 38.w,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: AppColors.softTint(accent, 0.12),
                    borderRadius: BorderRadius.circular(12.r),
                  ),
                  child: Icon(icon, size: 19.sp, color: accent),
                ),
                SizedBox(width: 12.w),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      PoppinsText(
                        text: title,
                        fontSize: 13.5.sp,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textPrimary(context),
                      ),
                      SizedBox(height: 2.h),
                      InterText(
                        text: subtitle,
                        fontSize: 11.5,
                        fontWeight: FontWeight.w400,
                        color: G662.soft(context),
                      ),
                    ],
                  ),
                ),
                SizedBox(width: 6.w),
                Icon(
                  Icons.chevron_right_rounded,
                  size: 18.sp,
                  color: G662.soft(context),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// État vide complet des accueils prestataires.
///
/// Les 3 cartes sont optionnelles : une action sans callback n'est pas
/// affichée (l'accueil propriétaire, par exemple, n'a pas de « Mets-toi en
/// avant » au même endroit).
class HomeEmptyKit extends StatelessWidget {
  const HomeEmptyKit({
    super.key,
    required this.accent,
    required this.onRefresh,
    this.onCompleteProfile,
    this.onInvite,
    this.onBoost,
    this.title,
    this.body,
  });

  final Color accent;
  final VoidCallback onRefresh;
  final VoidCallback? onCompleteProfile;
  final VoidCallback? onInvite;
  final VoidCallback? onBoost;

  /// Titre / texte personnalisés (par défaut : les clés `home571_empty_*`).
  final String? title;
  final String? body;

  @override
  Widget build(BuildContext context) {
    // PAM-B 3110 — rendu « C'est calme autour de toi » des maquettes du 31/10 :
    // mêmes clés, mêmes callbacks, mêmes ValueKey (tests 571 conservés).
    final HomeTokens3110 t = _tokensFor(accent);
    return QuietCard3110(
      tokens: t,
      title: title ?? 'home571_empty_title'.tr,
      subtitle: body ?? 'home571_empty_body'.tr,
      onRefresh: onRefresh,
      rows: <QuietRow3110>[
        if (onCompleteProfile != null)
          QuietRow3110(
            key: const ValueKey<String>('home_empty_profile'),
            icon: Icons.person_outline_rounded,
            title: 'home571_card_profile_title'.tr,
            subtitle: 'home571_card_profile_sub'.tr,
            onTap: onCompleteProfile!,
          ),
        if (onInvite != null)
          QuietRow3110(
            key: const ValueKey<String>('home_empty_invite'),
            icon: Icons.person_add_alt_1_outlined,
            title: 'home571_card_invite_title'.tr,
            subtitle: 'home571_card_invite_sub'.tr,
            onTap: onInvite!,
          ),
        if (onBoost != null)
          QuietRow3110(
            key: const ValueKey<String>('home_empty_boost'),
            icon: Icons.rocket_launch_outlined,
            title: 'home571_card_boost_title'.tr,
            subtitle: 'home571_card_boost_sub'.tr,
            onTap: onBoost!,
          ),
      ],
    );
  }

  static HomeTokens3110 _tokensFor(Color accent) {
    final HSLColor h = HSLColor.fromColor(accent);
    if (h.hue >= 190 && h.hue <= 260) return HomeTokens3110.sitter;
    if (h.hue >= 90 && h.hue < 190) return HomeTokens3110.walker;
    return HomeTokens3110.owner;
  }
}

/// Carte-info « Rien dans un rayon de {km} km » + bouton « Élargir à {km} km ».
///
/// Affichée en tête de la section « Les plus proches de toi » quand le filtre
/// distance ne laisse rien mais qu'il existe des annonces plus loin.
class HomeRadiusHintCard extends StatelessWidget {
  const HomeRadiusHintCard({
    super.key,
    required this.accent,
    required this.currentKm,
    required this.suggestedKm,
    this.onExpand,
  });

  final Color accent;

  /// Rayon courant (celui qui ne donne rien).
  final int currentKm;

  /// Rayon proposé : la plus petite valeur (arrondie au 10 km supérieur,
  /// bornée au max) qui inclut l'annonce la plus proche.
  final int suggestedKm;

  /// null quand le rayon est déjà au maximum : la carte reste informative,
  /// sans bouton qui ne changerait rien.
  final VoidCallback? onExpand;

  @override
  Widget build(BuildContext context) {
    // 667 — carte crème : case d'icône, titre, phrase, « Élargir à … » plein.
    return Padding(
      padding: EdgeInsets.only(bottom: 14.h),
      child: Card662(
        accent: accent,
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                IconTile667(icon: Icons.explore_rounded, accent: accent, size: 42),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      Text(
                        Units657.text('home571_nothing_within'.tr.replaceAll('{km}', '$currentKm')),
                        style: T661.title(context, 16),
                      ),
                      const SizedBox(height: 2),
                      Text('home571_nothing_within_sub'.tr, style: G662.secondary(context)),
                    ],
                  ),
                ),
              ],
            ),
            if (onExpand != null) ...<Widget>[
              const SizedBox(height: 12),
              Primary661(
                key: const ValueKey<String>('home_expand_radius'),
                label: Units657.text('home571_expand_to'.tr.replaceAll('{km}', '$suggestedKm')),
                accent: accent,
                height: 46,
                onTap: onExpand,
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Pastille « à 82 km » posée au-dessus d'une carte d'annonce hors rayon.
class HomeDistancePill extends StatelessWidget {
  const HomeDistancePill({
    super.key,
    required this.accent,
    required this.km,
  });

  final Color accent;
  final int km;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(bottom: 6.h, left: 2.w),
      child: Align(
        alignment: Alignment.centerLeft,
        child: DotPill667(
          accent: accent,
          icon: Icons.near_me_rounded,
          label: Units657.text('home571_distance_away'.tr.replaceAll('{km}', '$km')),
        ),
      ),
    );
  }
}


/// 617 (BOB, 16/10/2026) — « Aucune demande à moins de 100 km » : des
/// demandes existent, mais toutes au-delà de la distance de candidature du
/// serveur. On l'explique au lieu de proposer des annonces impossibles à
/// honorer (cas réel : gardien de Busan candidat à New York).
class HomeTooFarCard617 extends StatelessWidget {
  const HomeTooFarCard617({super.key, required this.accent});

  final Color accent;

  @override
  Widget build(BuildContext context) {
    final int maxKm = applyMaxKm663().round(); // 663 — limite donnée par le serveur (250 km par défaut)
    // 667 — carte crème, case d'icône (« position barrée »), titre, phrase.
    return Padding(
      key: const ValueKey<String>('home617_too_far'),
      padding: EdgeInsets.only(bottom: 14.h),
      child: Card662(
        accent: accent,
        padding: const EdgeInsets.all(16),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            KeyedSubtree(
              key: const ValueKey<String>('home640_too_far_tile'),
              child: IconTile667(icon: Icons.near_me_disabled_rounded, accent: accent, size: 42),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  Text(
                    Units657.text('bob617_nothing_within_max'.tr.replaceAll('{max}', '$maxKm')),
                    style: T661.title(context, 16),
                  ),
                  const SizedBox(height: 2),
                  Text('bob617_nothing_within_max_sub'.tr, style: G662.secondary(context)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
