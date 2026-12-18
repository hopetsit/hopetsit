// PAM-B 31/10/2026 — accueil propriétaire, contenu sous le hero (maquette
// `Accueil Owner v3.dc.html`). DESIGN UNIQUEMENT : chaque bouton reçoit le
// callback que l'écran branchait déjà (« Faire garder », « Faire promener »,
// onglets, « Publier mon annonce »).
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/widgets/app_text.dart' show cjkFontFallback;
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:get/get.dart';
import 'package:hopetsit/views/shared/widgets/home_hero3110.dart';

/// Les 2 cartes services « Garde » (bleu) / « Promenade » (vert).
class ServiceCards3110 extends StatelessWidget {
  const ServiceCards3110({
    super.key,
    required this.onSitting,
    required this.onWalking,
    required this.sittingSubtitle,
    required this.walkingSubtitle,
    this.compact = false,
  });

  final VoidCallback onSitting;
  final VoidCallback onWalking;
  final String sittingSubtitle;
  final String walkingSubtitle;

  /// Version basse dès qu'une annonce existe (comportement 571 conservé).
  final bool compact;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        Expanded(
          child: ServiceCard3110(
            key: const ValueKey<String>('owner_card_sitting'),
            title: 'pamb3110_card_sitting'.tr,
            subtitle: sittingSubtitle,
            icon: Icons.home_outlined,
            start: const Color(0xFF3D77FE),
            end: const Color(0xFF1F59E1),
            shadow: const Color(0x471F59E1),
            compact: compact,
            onTap: onSitting,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: ServiceCard3110(
            key: const ValueKey<String>('owner_card_walking'),
            title: 'pamb3110_card_walking'.tr,
            subtitle: walkingSubtitle,
            icon: Icons.directions_walk_rounded,
            start: const Color(0xFF09AD4C),
            end: const Color(0xFF078A3C),
            shadow: const Color(0x47078A3C),
            compact: compact,
            onTap: onWalking,
          ),
        ),
      ],
    );
  }
}

class ServiceCard3110 extends StatelessWidget {
  const ServiceCard3110({
    super.key,
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.start,
    required this.end,
    required this.shadow,
    required this.onTap,
    this.compact = false,
  });

  final String title;
  final String subtitle;
  final IconData icon;
  final Color start;
  final Color end;
  final Color shadow;
  final VoidCallback onTap;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final Widget arrow = Container(
      width: 28,
      height: 28,
      decoration: const BoxDecoration(
        shape: BoxShape.circle,
        color: Colors.white,
      ),
      child: Icon(Icons.north_east_rounded, size: 15, color: end),
    );
    final Widget tile = Container(
      width: compact ? 36 : 48,
      height: compact ? 36 : 48,
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.2),
        borderRadius: BorderRadius.circular(compact ? 12 : 16),
      ),
      child: Icon(icon, size: compact ? 20 : 24, color: Colors.white),
    );
    final Widget titleText = OneLine657(child: Text(
      title,
      maxLines: 1,
      style: pop3110(
        fontSize: compact ? 15 : 18,
        fontWeight: FontWeight.w700,
        color: Colors.white,
        height: 1.15,
      ),
    ));
    final Widget subText = Text(
      subtitle,
      style: pop3110(
        fontSize: 12,
        fontWeight: FontWeight.w400,
        color: Colors.white.withValues(alpha: 0.85),
        height: 1.25,
      ),
    );

    return Semantics(
      button: true,
      label: subtitle,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: BorderRadius.circular(24),
          onTap: onTap,
          child: Container(
            constraints: BoxConstraints(minHeight: compact ? 76 : 150),
            clipBehavior: Clip.antiAlias,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(24),
              gradient: LinearGradient(
                begin: const Alignment(-0.34, -1),
                end: const Alignment(0.34, 1),
                colors: <Color>[start, end],
              ),
              boxShadow: <BoxShadow>[
                BoxShadow(
                  color: shadow,
                  blurRadius: 24,
                  offset: const Offset(0, 10),
                ),
              ],
            ),
            child: Stack(
              children: <Widget>[
                Positioned(
                  top: -50,
                  right: -40,
                  child: Container(
                    width: 120,
                    height: 120,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: Colors.white.withValues(alpha: 0.12),
                    ),
                  ),
                ),
                Padding(
                  padding: EdgeInsets.fromLTRB(
                    compact ? 12 : 16,
                    compact ? 12 : 16,
                    compact ? 12 : 16,
                    compact ? 12 : 14,
                  ),
                  child: compact
                      ? Row(
                          children: <Widget>[
                            tile,
                            const SizedBox(width: 10),
                            // 631 (ZOE) : en version basse, le titre seul,
                            // réduit s'il le faut — « Prome… » / « Faire
                            // garder m… » étaient coupés sur iPhone 16.
                            // 657 (raccord 8) — plus de FittedBox au-dessus du
                            // OneLine657 (il l'empêchait d'appliquer son
                            // plancher de 78 %) : le titre gère seul sa taille.
                            Expanded(
                              child: Align(
                                alignment: Alignment.centerLeft,
                                child: titleText,
                              ),
                            ),
                            const SizedBox(width: 6),
                            arrow,
                          ],
                        )
                      : Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: <Widget>[
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: <Widget>[tile, arrow],
                            ),
                            const SizedBox(height: 18),
                            titleText,
                            const SizedBox(height: 2),
                            subText,
                          ],
                        ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Onglets « Mes annonces (N) » / « Gardiens » / « Promeneurs » (667) : une
/// seule pilule crème, l'onglet ouvert en dégradé de sa couleur.
class FilterChips3110 extends StatelessWidget {
  const FilterChips3110({
    super.key,
    required this.selectedIndex,
    required this.onSelected,
    required this.labels,
    required this.myCount,
    this.accents,
  });

  /// 662 — couleur de chaque onglet (défaut : propriétaire orange, gardien
  /// bleu, promeneur vert). Actif = dégradé plein, inactif = texte coloré.
  final List<Color>? accents;

  static const List<Color> kDefaultAccents662 = <Color>[
    Color(0xFFE53715),
    Color(0xFF2B6AFD),
    Color(0xFF078A3C),
  ];

  final int selectedIndex;
  final ValueChanged<int> onSelected;

  /// 3 libellés, dans l'ordre des onglets.
  final List<String> labels;
  final int myCount;

  static const double _font = 13.5;
  static const double _gap = 4;
  static const double _edge = 5;

  @override
  Widget build(BuildContext context) {
    // 657 (ZOE, iPhone SE) — jamais de défilement de côté ni de texte coupé, et
    // la rangée reste sur UNE ligne tant que c'est lisible (sinon le bouton
    // « Publier » passe sous le menu sur un Android de 360 dp — test 641). Par
    // ordre : 1. taille normale ; 2. marges resserrées et libellés réduits,
    // jamais sous [kChipsMinScale657] ; 3. les onglets passent à la ligne.
    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints box) {
        final double maxW = box.hasBoundedWidth ? box.maxWidth : 400;
        final List<double> texts = <double>[
          for (int i = 0; i < labels.length; i++)
            _segTextWidth667(context, labels[i], i == 0 ? myCount : null, _font),
        ];
        final double sum = texts.fold<double>(0, (double a, double b) => a + b);
        final double room = maxW - 2 * _edge - _gap * (labels.length - 1);

        Widget seg(int i, {required double font, required double pad, bool loose = false}) => _Seg667(
              key: ValueKey<String>('owner_chip_$i'),
              label: labels[i],
              active: i == selectedIndex,
              accent: (accents ?? kDefaultAccents662)[i % (accents ?? kDefaultAccents662).length],
              count: i == 0 ? myCount : null,
              font: font,
              hPad: pad,
              loose: loose,
              onTap: () => onSelected(i),
            );

        Widget bar(double font, double pad) => Container(
              decoration: BoxDecoration(
                color: D667.quiet(context),
                borderRadius: BorderRadius.circular(26),
              ),
              padding: const EdgeInsets.symmetric(horizontal: _edge),
              child: Row(
                children: <Widget>[
                  for (int i = 0; i < labels.length; i++) ...<Widget>[
                    if (i > 0) const SizedBox(width: _gap),
                    Expanded(
                      flex: ((texts[i] * font / _font + 2 * pad) * 10).round().clamp(1, 1000000),
                      child: seg(i, font: font, pad: pad),
                    ),
                  ],
                ],
              ),
            );

        if (sum + 2 * 9 * labels.length <= room) return bar(_font, 9);
        final double k = (room - 2 * 5 * labels.length) / sum;
        if (k >= kChipsMinScale657) return bar(_font * (k < 1 ? k : 1), 5);
        // Langues longues : les onglets passent à la ligne, au plancher de
        // lecture (85 %) et marges resserrées, pour tenir sur 2 lignes.
        return Wrap(
          spacing: 6,
          runSpacing: 2,
          children: <Widget>[
            for (int i = 0; i < labels.length; i++)
              seg(i, font: _font * kChipsMinScale657, pad: 10, loose: true),
          ],
        );
      },
    );
  }
}

/// 657 — plancher de la rangée d'onglets réduite (85 % : libellé ≥ 11,4 px).
const double kChipsMinScale657 = 0.85;

TextStyle _segStyle667(double font) => GoogleFonts.inter(
      fontSize: font,
      fontWeight: FontWeight.w700,
      height: 1.2,
    ).copyWith(fontFamilyFallback: cjkFontFallback);

/// Largeur du libellé d'un onglet (et de sa pastille), mesurée avec la même
/// police et le même agrandissement que l'écran.
double _segTextWidth667(BuildContext context, String label, int? count, double font) {
  final TextPainter tp = TextPainter(
    text: TextSpan(text: label, style: _segStyle667(font)),
    textDirection: Directionality.maybeOf(context) ?? TextDirection.ltr,
    textScaler: MediaQuery.textScalerOf(context),
    locale: Localizations.maybeLocaleOf(context),
    maxLines: 1,
  )..layout();
  double w = tp.width;
  tp.dispose();
  if (count != null) w += 6 + (count > 9 ? 28 : 21);
  return w.ceilToDouble() + 1; // marge d'arrondi
}

class _Seg667 extends StatelessWidget {
  const _Seg667({
    super.key,
    required this.label,
    required this.active,
    required this.onTap,
    required this.accent,
    required this.font,
    required this.hPad,
    this.count,
    this.loose = false,
  });
  final String label;
  final bool active;
  final Color accent;
  final VoidCallback onTap;
  final int? count;
  final double font;
  final double hPad;

  /// Onglet seul sur sa ligne (langues longues) : sa propre pilule.
  final bool loose;

  @override
  Widget build(BuildContext context) {
    final Color fg = active ? Colors.white : D667.onTint(context, accent);
    return Semantics(
      button: true,
      selected: active,
      label: count == null ? label : '$label $count',
      excludeSemantics: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        // Pilule de 42 dans une zone d'appui de 52.
        child: SizedBox(
          height: 52,
          child: Center(
            widthFactor: loose ? 1 : null,
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 220),
              curve: Curves.easeOutCubic,
              height: 42,
              width: loose ? null : double.infinity,
              padding: EdgeInsets.symmetric(horizontal: hPad),
              decoration: BoxDecoration(
                color: active ? null : (loose ? D667.quiet(context) : D667.quiet(context).withValues(alpha: 0)),
                gradient: active ? D667.of(accent).gradient : null,
                borderRadius: BorderRadius.circular(21),
              ),
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    Text(
                      label,
                      maxLines: 1,
                      softWrap: false,
                      style: _segStyle667(font).copyWith(color: fg),
                    ),
                    if (count != null) ...<Widget>[
                      const SizedBox(width: 6),
                      Container(
                        constraints: const BoxConstraints(minWidth: 20),
                        height: 20,
                        padding: const EdgeInsets.symmetric(horizontal: 5),
                        decoration: BoxDecoration(
                          color: active
                              ? Colors.white.withValues(alpha: 0.30)
                              : D667.tint(context, accent),
                          borderRadius: BorderRadius.circular(10),
                        ),
                        alignment: Alignment.center,
                        child: Text(
                          '$count',
                          style: _segStyle667(11.5).copyWith(color: fg, height: 1),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Carte état vide « Ta première annonce en 1 minute » (3 étapes + CTA).
class FirstPostCard3110 extends StatelessWidget {
  const FirstPostCard3110({
    super.key,
    required this.title,
    required this.steps,
    required this.ctaLabel,
    required this.onCta,
    this.ctaAnchorKey,
  });

  final String title;
  final List<String> steps;
  final String ctaLabel;
  final VoidCallback onCta;

  /// 642 — repère posé autour du bouton : l'accueil mesure sa position pour
  /// savoir s'il est caché par le menu flottant (petits écrans).
  final GlobalKey? ctaAnchorKey;

  @override
  Widget build(BuildContext context) {
    const HomeTokens3110 t = HomeTokens3110.owner;
    return Container(
      key: const ValueKey<String>('owner_first_post_card'),
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: HomeTokens3110.card(context),
        borderRadius: BorderRadius.circular(26),
        boxShadow: t.cardShadow(context),
      ),
      // 635 (Daniel 03/11) — plus de rond décoratif coupé dans le coin, et
      // hauteur naturelle (la colonne n'est plus étirée).
      child: Stack(
        children: <Widget>[
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 18, 18, 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: <Widget>[
                    Container(
                      width: 46,
                      height: 46,
                      decoration: BoxDecoration(
                        color: t.primary,
                        borderRadius: BorderRadius.circular(16),
                        boxShadow: const <BoxShadow>[
                          BoxShadow(
                            color: Color(0x4DCF3A0B),
                            blurRadius: 16,
                            offset: Offset(0, 6),
                          ),
                        ],
                      ),
                      child: const Icon(
                        Icons.campaign_outlined,
                        size: 22,
                        color: Colors.white,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: <Widget>[
                          Text(
                            title,
                            // 642 (ZOE) — gros caractères / petit écran : le
                            // titre, le sous-titre et les étapes étaient
                            // coupés. La carte a une hauteur naturelle : on
                            // laisse les lignes nécessaires.
                            style: pop3110(
                              fontSize: 15.5,
                              fontWeight: FontWeight.w700,
                              letterSpacing: -0.2,
                              color: HomeTokens3110.text(context),
                              height: 1.2,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            'pamb3110_three_steps'.tr,
                            style: pop3110(
                              fontSize: 12,
                              fontWeight: FontWeight.w400,
                              color: HomeTokens3110.text2(context),
                              height: 1.3,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                // 641 — le bouton passe JUSTE SOUS le titre (retour testeur :
                // en bas de la carte, le menu flottant le recouvrait au repos).
                // Les 3 étapes suivent, en dessous.
                const SizedBox(height: 14),
                KeyedSubtree(
                  key: ctaAnchorKey,
                  child: PrimaryPill3110(
                    key: const ValueKey<String>('owner_first_post_cta'),
                    label: ctaLabel,
                    color: t.primary,
                    shadow: t.shadowColor,
                    onTap: onCta,
                  ),
                ),
                const SizedBox(height: 16),
                for (int i = 0; i < steps.length; i++) ...<Widget>[
                  if (i > 0) const SizedBox(height: 9),
                  Row(
                    children: <Widget>[
                      Container(
                        width: 22,
                        height: 22,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: t.tintOn(context),
                        ),
                        alignment: Alignment.center,
                        child: Text(
                          '${i + 1}',
                          style: pop3110(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: t.primary,
                            height: 1,
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          steps[i],
                          style: pop3110(
                            fontSize: 13,
                            fontWeight: FontWeight.w400,
                            color: HomeTokens3110.text(context),
                            height: 1.3,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Bouton « Publier » collé au-dessus du menu : bouton principal du kit, « + »
/// devant (667).
class PrimaryPill3110 extends StatelessWidget {
  const PrimaryPill3110({
    super.key,
    required this.label,
    required this.color,
    required this.shadow,
    required this.onTap,
  });
  final String label;
  final Color color;

  /// Ancienne ombre : celle du kit fait foi.
  final Color shadow;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) =>
      // 667 — bouton du kit, flèche à droite comme avant ; libellé long :
      // 78 % au plus puis deux lignes (règle 657), jamais coupé.
      Primary661(
        label: label,
        trailing: Icons.arrow_forward_rounded,
        accent: color,
        height: 48,
        fontSize: 15,
        twoLines: true,
        onTap: onTap,
      );
}
