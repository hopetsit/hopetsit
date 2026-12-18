// 667 (PAM, 17/12/2026) — BANDEAUX DES OFFRES (maquette « Boutique V4 » de
// Daniel, 16/12) : Paw Premium brun, PawFollow rose, PawSpot jaune, PawBoost
// pêche, cercles concentriques et Rex à droite. Mêmes bandeaux sur l'accueil
// de la boutique et en tête de chaque offre.
//
// HABILLAGE SEULEMENT : aucun prix, aucun droit, aucun achat ici.
import 'package:flutter/material.dart';
import 'package:hopetsit/views/auth/widgets/entry667.dart' show dz667;
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/map/widgets/pawmap_line667.dart';
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/app_colors.dart';

/// Les quatre offres, dans l'ordre des onglets de `CoinShopScreen`.
enum Offer667 { boost, follow, spot, premium }

class OfferLook667 {
  const OfferLook667({
    required this.name,
    required this.key,
    required this.fill,
    required this.ring,
    required this.title,
    required this.text,
    required this.eyebrow,
    required this.chip,
    required this.chipText,
    required this.action,
    required this.icon,
    required this.pose,
  });

  /// Nom de marque : jamais traduit.
  final String name;
  final String key;
  final Color fill;
  final Color ring;
  final Color title;
  final Color text;
  final Color eyebrow;
  final Color chip;
  final Color chipText;

  /// Couleur pleine du bouton d'achat : texte blanc lisible dessus.
  final Color action;
  final String icon;
  final RexPose667 pose;

  static const Color _ink = Color(0xFF2E160E);

  static OfferLook667 of(Offer667 o) => switch (o) {
        Offer667.premium => const OfferLook667(
            name: 'Paw Premium',
            key: 'premium',
            fill: Color(0xFF43200F),
            ring: Color(0xFF5E3420),
            title: Color(0xFFFFFFFF),
            text: Color(0xFFFFEBDD),
            eyebrow: Color(0xFFFFD07A),
            chip: Color(0xFFFFD98F),
            chipText: Color(0xFF43200F),
            action: Color(0xFF43200F),
            icon: PawLine667.crown,
            pose: RexPose667.heart),
        Offer667.follow => const OfferLook667(
            name: 'PawFollow',
            key: 'follow',
            fill: Color(0xFFFFD6E6),
            ring: Color(0xFFFFE6F0),
            title: Color(0xFFA4104F),
            text: Color(0xFF4A1529),
            eyebrow: Color(0xFFA4104F),
            chip: Color(0xFFFFFAF1),
            chipText: Color(0xFFA4104F),
            action: Color(0xFFC01C5C),
            icon: PawLine667.navigation,
            pose: RexPose667.gps),
        Offer667.spot => const OfferLook667(
            name: 'PawSpot',
            key: 'spot',
            fill: Color(0xFFFFE69B),
            ring: Color(0xFFFFF0C4),
            title: Color(0xFF7A4300),
            text: _ink,
            eyebrow: Color(0xFF7A4300),
            chip: Color(0xFFFFFAF1),
            chipText: Color(0xFF7A4300),
            action: Color(0xFF9A5600),
            icon: PawLine667.mapPin,
            pose: RexPose667.map),
        Offer667.boost => const OfferLook667(
            name: 'PawBoost',
            key: 'boost',
            fill: Color(0xFFFFCFAE),
            ring: Color(0xFFFFE1CC),
            title: Color(0xFFA82E06),
            text: _ink,
            eyebrow: Color(0xFFA82E06),
            chip: Color(0xFFFFFAF1),
            chipText: Color(0xFFB92D0D),
            action: Color(0xFFC73210),
            icon: PawLine667.rocket,
            pose: RexPose667.happy),
      };

  static OfferLook667 byAccess(String key) => of(switch (key) {
        'premium' => Offer667.premium,
        'family' || 'pawfollow' => Offer667.follow,
        'pawspot' || 'mapboost' => Offer667.spot,
        _ => Offer667.boost,
      });
}

/// Le bandeau : mot-clé, nom, phrase, pastille en bas ; Rex dans ses cercles.
class OfferBanner667 extends StatelessWidget {
  const OfferBanner667({
    super.key,
    required this.offer,
    this.compact = false,
    this.chip,
    this.status,
    this.body,
    this.onTap,
  });
  final Offer667 offer;

  /// Version « à la carte » : sans mot-clé, plus basse.
  final bool compact;

  /// « 6,99 € pour 1 mois » : une pastille claire avec une flèche.
  final String? chip;

  /// État de l'offre (« Actif · 84 j restants ») posé sous la phrase.
  final Widget? status;

  /// Phrase ; par défaut celle de l'offre.
  final String? body;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final OfferLook667 l = OfferLook667.of(offer);
    final bool narrow = MediaQuery.sizeOf(context).width < 350;
    final double rex = compact ? (narrow ? 62 : 78) : (narrow ? 80 : 104);
    return Semantics(
      button: onTap != null,
      child: Material(
        color: l.fill,
        borderRadius: BorderRadius.circular(24),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: CustomPaint(
            painter: _Rings667(l.ring, compact ? 46 : 60),
            child: Padding(
              padding: EdgeInsets.fromLTRB(16, compact ? 13 : 15, 12, compact ? 13 : 16),
              child: Row(children: <Widget>[
                Expanded(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      if (!compact) ...<Widget>[
                        Row(children: <Widget>[
                          PawLineIcon667(l.icon, color: l.eyebrow, size: 17),
                          const SizedBox(width: 7),
                          Flexible(
                            child: Text(dz667('b_e_${l.key}').toUpperCase(),
                                style: inter667(
                                    size: 12, weight: FontWeight.w800, color: l.eyebrow, height: 1.2)),
                          ),
                        ]),
                        const SizedBox(height: 4),
                      ],
                      Text(l.name,
                          style: pop667(size: compact ? 18 : 23, color: l.title, letterSpacing: -0.4)),
                      const SizedBox(height: 3),
                      Text(body ?? dz667('b_d_${l.key}'),
                          style: inter667(
                              size: compact ? 13 : 14, weight: FontWeight.w600, color: l.text, height: 1.35)),
                      if (status != null) ...<Widget>[const SizedBox(height: 10), status!],
                      if (chip != null) ...<Widget>[
                        const SizedBox(height: 10),
                        Container(
                          padding: const EdgeInsets.fromLTRB(12, 6, 9, 6),
                          decoration:
                              BoxDecoration(color: l.chip, borderRadius: BorderRadius.circular(14)),
                          child: Row(mainAxisSize: MainAxisSize.min, children: <Widget>[
                            Flexible(
                              child: Text(chip!,
                                  style: inter667(
                                      size: 13, weight: FontWeight.w800, color: l.chipText, height: 1.2)),
                            ),
                            const SizedBox(width: 10),
                            Icon(Icons.arrow_forward_rounded, size: 16, color: l.chipText),
                          ]),
                        ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                _rex(l.pose, rex),
              ]),
            ),
          ),
        ),
      ),
    );
  }

  /// Toujours sur un fond clair ou dans ses cercles : pas de support crème.
  Widget _rex(RexPose667 pose, double size) => Image.asset(
        'assets/rex/grand/rex-${pose.name}.png',
        width: size,
        height: size,
        fit: BoxFit.contain,
        filterQuality: FilterQuality.medium,
        excludeFromSemantics: true,
      );
}

/// Trois cercles de plus en plus clairs, centrés sur Rex.
class _Rings667 extends CustomPainter {
  const _Rings667(this.color, this.inset);
  final Color color;
  final double inset;

  @override
  void paint(Canvas canvas, Size size) {
    final Offset c = Offset(size.width - inset - 4, size.height / 2);
    final double r = size.height * 0.92;
    for (final (double k, double a) in const <(double, double)>[(1, 0.40), (0.76, 0.55), (0.54, 0.8)]) {
      canvas.drawCircle(c, r * k, Paint()..color = color.withValues(alpha: a));
    }
  }

  @override
  bool shouldRepaint(covariant _Rings667 o) => o.color != color || o.inset != inset;
}

/// Pastille d'état posée sur un bandeau.
class OfferState667 extends StatelessWidget {
  const OfferState667({super.key, required this.offer, required this.text});
  final Offer667 offer;
  final String text;

  @override
  Widget build(BuildContext context) {
    final OfferLook667 l = OfferLook667.of(offer);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(color: l.chip, borderRadius: BorderRadius.circular(14)),
      child: Text(text,
          style: inter667(size: 12.5, weight: FontWeight.w800, color: l.chipText, height: 1.25)),
    );
  }
}

/// Les quatre offres en pastilles, à parts égales (jamais de défilement).
class OfferTabs667 extends StatelessWidget {
  const OfferTabs667({super.key});

  static const List<(Offer667, String)> _tabs = <(Offer667, String)>[
    (Offer667.boost, 'PawBoost'),
    (Offer667.follow, 'PawFollow'),
    (Offer667.spot, 'PawSpot'),
    (Offer667.premium, 'Premium'),
  ];

  @override
  Widget build(BuildContext context) {
    final TabController ctl = DefaultTabController.of(context);
    return Padding(
      padding: const EdgeInsets.fromLTRB(14, 4, 14, 8),
      child: AnimatedBuilder(
        animation: ctl.animation ?? ctl,
        builder: (context, _) => Row(children: <Widget>[
          for (int i = 0; i < _tabs.length; i++) ...<Widget>[
            if (i > 0) const SizedBox(width: 6),
            Expanded(child: _tab(context, ctl, i)),
          ],
        ]),
      ),
    );
  }

  Widget _tab(BuildContext context, TabController ctl, int i) {
    final (Offer667 offer, String name) = _tabs[i];
    final OfferLook667 l = OfferLook667.of(offer);
    final bool on = ctl.index == i;
    return Semantics(
      button: true,
      selected: on,
      label: name,
      excludeSemantics: true,
      child: GestureDetector(
        key: ValueKey<String>('shop667_tab_$i'),
        behavior: HitTestBehavior.opaque,
        onTap: () => ctl.animateTo(i),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 160),
          height: 44,
          alignment: Alignment.center,
          padding: const EdgeInsets.symmetric(horizontal: 6),
          decoration: BoxDecoration(
            color: on ? l.fill : D667.card(context),
            borderRadius: BorderRadius.circular(22),
            border: Border.all(color: on ? l.fill : D667.line(context, AppColors.activeRoleAccent())),
          ),
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(name,
                maxLines: 1, style: pop667(size: 13.5, color: on ? l.title : D667.ink(context))),
          ),
        ),
      ),
    );
  }
}
