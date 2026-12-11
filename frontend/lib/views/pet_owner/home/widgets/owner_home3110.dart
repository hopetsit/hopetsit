// PAM-B 31/10/2026 — accueil propriétaire, contenu sous le hero (maquette
// `Accueil Owner v3.dc.html`). DESIGN UNIQUEMENT : chaque bouton reçoit le
// callback que l'écran branchait déjà (« Faire garder », « Faire promener »,
// onglets, « Publier mon annonce »).
import 'package:flutter/material.dart';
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
            start: const Color(0xFF3B6FE0),
            end: const Color(0xFF2457C5),
            shadow: const Color(0x472457C5),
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
            start: const Color(0xFF2BB35E),
            end: const Color(0xFF1F9A4B),
            shadow: const Color(0x471F9A4B),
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

/// Chips filtres : « Mes annonces (N) » / « Pet-sitters » / « Promeneurs ».
class FilterChips3110 extends StatelessWidget {
  const FilterChips3110({
    super.key,
    required this.selectedIndex,
    required this.onSelected,
    required this.labels,
    required this.myCount,
    this.accents,
  });

  /// 662 — couleur de chaque onglet (défaut : propriétaire rouge, gardien
  /// bleu, promeneur vert). Actif = couleur pleine, inactif = sa teinte pâle.
  final List<Color>? accents;

  static const List<Color> kDefaultAccents662 = <Color>[
    Color(0xFFC92A12),
    Color(0xFF2563EB),
    Color(0xFF16A34A),
  ];

  final int selectedIndex;
  final ValueChanged<int> onSelected;

  /// 3 libellés, dans l'ordre des onglets.
  final List<String> labels;
  final int myCount;

  @override
  Widget build(BuildContext context) {
    // 657 (ZOE, iPhone SE) — la rangée défilait de côté : en polonais
    // (« Opiekunowie zwierząt ») et en portugais (« Passeadores ») le 3e onglet
    // était coupé net au bord de l'écran. Jamais de défilement de côté ni de
    // texte coupé, et la rangée reste sur UNE ligne tant que c'est lisible
    // (sinon le bouton « Publier » de la carte du dessous passe sous le menu
    // sur un Android de 360 dp — test 641). Par ordre :
    //   1. taille normale ;
    //   2. marges et écarts resserrés ;
    //   3. rangée resserrée réduite, jamais sous [kChipsMinScale657] ;
    //   4. sinon les onglets passent à la ligne (taille normale, marges
    //      resserrées).
    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints box) {
        // 662 — zone d'appui ≥ 48 dp MÊME quand la rangée est réduite.
        double hit = 48;
        List<Widget> chips(double pad) => <Widget>[
              for (int i = 0; i < labels.length; i++)
                _Chip3110(
                  key: ValueKey<String>('owner_chip_$i'),
                  label: labels[i],
                  active: i == selectedIndex,
                  accent: (accents ?? kDefaultAccents662)[
                      i % (accents ?? kDefaultAccents662).length],
                  count: i == 0 ? myCount : null,
                  hPad: pad,
                  hitHeight: hit,
                  onTap: () => onSelected(i),
                ),
            ];
        Widget row(double pad, double gap) {
          final List<Widget> list = chips(pad);
          return Row(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              for (int i = 0; i < list.length; i++) ...<Widget>[
                if (i > 0) SizedBox(width: gap),
                list[i],
              ],
            ],
          );
        }

        if (!box.hasBoundedWidth) return row(13, 8);
        final double maxW = box.maxWidth;
        double total(double pad, double gap) {
          double t = gap * (labels.length - 1);
          for (int i = 0; i < labels.length; i++) {
            t += _chipWidth657(context, labels[i], i == 0 ? myCount : null, pad);
          }
          return t;
        }

        // Toujours dans un FittedBox(scaleDown) : sans effet quand la rangée
        // tient, et jamais de débordement si la mesure diffère d'un cheveu du
        // rendu (vu : 0,35 px en japonais, caractères ×1,6, 320 dp).
        Widget fitted(Widget child) => SizedBox(
              width: maxW,
              child: FittedBox(
                fit: BoxFit.scaleDown,
                alignment: AlignmentDirectional.centerStart,
                child: child,
              ),
            );
        if (total(13, 8) <= maxW) return fitted(row(13, 8));
        final double scale = maxW / total(9, 6);
        if (scale >= kChipsMinScale657) {
          hit = (50 / (scale < 1 ? scale : 1)).ceilToDouble();
          return fitted(row(9, 6));
        }
        // Marges resserrées : en polonais à 360 dp, 2 lignes au lieu de 3.
        return Wrap(spacing: 6, runSpacing: 8, children: chips(9));
      },
    );
  }
}

/// 657 — plancher de la rangée d'onglets réduite (85 % : libellé ≥ 10,2 px).
const double kChipsMinScale657 = 0.85;

/// Largeur naturelle d'un onglet (libellé + marges + pastille du compteur),
/// mesurée avec la même police et le même agrandissement que l'écran.
double _chipWidth657(BuildContext context, String label, int? count, double pad) {
  final TextScaler scaler = MediaQuery.textScalerOf(context);
  final TextDirection dir = Directionality.maybeOf(context) ?? TextDirection.ltr;
  final Locale? locale = Localizations.maybeLocaleOf(context);
  final TextPainter tp = TextPainter(
    text: TextSpan(
      text: label,
      style: pop3110(fontSize: 12, fontWeight: FontWeight.w600, height: 1.2),
    ),
    textDirection: dir,
    textScaler: scaler,
    locale: locale,
    maxLines: 1,
  )..layout();
  double w = tp.width + 2 * pad;
  tp.dispose();
  if (count != null) {
    final TextPainter cp = TextPainter(
      text: TextSpan(
        text: '$count',
        style: pop3110(fontSize: 10.5, fontWeight: FontWeight.w700, height: 1),
      ),
      textDirection: dir,
      textScaler: scaler,
      maxLines: 1,
    )..layout();
    w += 6 + (cp.width + 10 > 18 ? cp.width + 10 : 18);
    cp.dispose();
  }
  return w.ceilToDouble() + 1; // marge d'arrondi
}

class _Chip3110 extends StatelessWidget {
  const _Chip3110({
    super.key,
    required this.label,
    required this.active,
    required this.onTap,
    required this.accent,
    this.count,
    this.hPad = 13,
    this.hitHeight = 48,
  });
  final String label;
  final bool active;
  final Color accent;

  /// Hauteur de la zone d'appui (agrandie si la rangée est réduite).
  final double hitHeight;
  final VoidCallback onTap;
  final int? count;
  final double hPad;

  @override
  Widget build(BuildContext context) {
    // 662 (Daniel 11/12 : « aucun gris ») — actif = la couleur de l'onglet
    // pleine, texte blanc ; inactif = sa teinte très pâle, texte dans son
    // foncé, filet de la même couleur. Plus de pilule noire ni grise.
    // Pilule de 40 dp dans une zone d'appui de 48 dp.
    final Color bg = active ? accent : U661.quietFor(context, accent);
    final Color fg = active ? Colors.white : U661.accentDeep(context, accent);
    return Semantics(
      button: true,
      selected: active,
      label: count == null ? label : '$label $count',
      excludeSemantics: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: SizedBox(
          height: hitHeight,
          child: Center(
            widthFactor: 1, // largeur du libellé, même dans un Wrap
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 220),
              curve: Curves.easeOutCubic,
              height: 40,
              padding: EdgeInsets.symmetric(horizontal: hPad),
              decoration: BoxDecoration(
                color: bg,
                borderRadius: BorderRadius.circular(999),
                border: Border.all(
                  color: active ? accent : U661.lineFor(context, accent),
                ),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  OneLine657(child: Text(
                    label,
                    maxLines: 1,
                    style: pop3110(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: fg,
                      height: 1.2,
                    ),
                  )),
                  if (count != null) ...<Widget>[
                    const SizedBox(width: 6),
                    Container(
                      constraints: const BoxConstraints(minWidth: 18),
                      height: 18,
                      padding: const EdgeInsets.symmetric(horizontal: 5),
                      decoration: BoxDecoration(
                        color: active
                            ? Color.lerp(accent, Colors.white, 0.28)
                            : U661.lineFor(context, accent),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      alignment: Alignment.center,
                      child: Text(
                        '$count',
                        style: pop3110(
                          fontSize: 10.5,
                          fontWeight: FontWeight.w700,
                          color: fg,
                          height: 1,
                        ),
                      ),
                    ),
                  ],
                ],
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
                            color: Color(0x4DC62817),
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

/// Bouton primaire pill 48 px avec flèche →.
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
  final Color shadow;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    // 635 — l'ombre vit sur un DecoratedBox en pilule : posée dans un `Ink`,
    // elle se dessinait en rectangle rose derrière le bouton (vu au simulateur).
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(999),
        boxShadow: <BoxShadow>[
          BoxShadow(
            color: shadow,
            blurRadius: 20,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: Material(
        color: color,
        shape: const StadiumBorder(),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          borderRadius: BorderRadius.circular(999),
          onTap: onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 48),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: <Widget>[
                // 642 (ZOE) — libellé long ou gros caractères : il était
                // coupé (« Publier mon ann… »). 657 (raccord 8) : il rétrécit
                // jusqu'à 78 % au plus, puis passe sur deux lignes (avant : 59 %
                // en polonais à 320 pt) ; le bouton garde 48 px au moins.
                const SizedBox(width: 16),
                Flexible(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 4),
                    child: OneLine657(
                      alignment: Alignment.center,
                      child: Text(
                        label,
                        maxLines: 1,
                        textAlign: TextAlign.center,
                        style: pop3110(
                          fontSize: 14.5,
                          fontWeight: FontWeight.w600,
                          color: Colors.white,
                          height: 1.2,
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                const Icon(
                  Icons.arrow_forward_rounded,
                  size: 18,
                  color: Colors.white,
                ),
                const SizedBox(width: 16),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
