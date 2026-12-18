// 666 (14/12/2026) — BARRE DE NAVIGATION, design validé par Daniel
// (« HoPetSit-Menu-Claude-Code » : SPEC.md, rectangle cartoon premium, PawMap
// « logo seul »). Remplace la pilule v570 et l'ancienne patte (œil + quatre
// coussinets). Toutes les mesures sont en dp et viennent du SPEC.
//
// ⚠️ CE FICHIER NE CONTIENT QUE DU RENDU. Toute la logique de navigation
// (IndexedStack, requestedTab, compteurs, PromoPopup…) reste dans
// `stacked_navigation_wrapper.dart`.
//
// Couleur : le SPEC décrit le menu orange du propriétaire et demande de garder
// les différences de chaque rôle → gardien bleu et promeneur vert, même dessin,
// teintes de la charte (« la barre porte la couleur du service », décision de
// Daniel). Tout est dans [kPawTabBarPalettes] : un seul endroit à changer.
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/widgets/app_text.dart' show cjkFontFallback;
import 'package:hopetsit/widgets/one_line657.dart';

// ─────────────────────────────────────────────────────────────────────────────
// 1. COULEURS
// ─────────────────────────────────────────────────────────────────────────────

enum PawNavRole { owner, sitter, walker }

/// Jeu de couleurs d'un rôle.
class PawTabBarPalette {
  const PawTabBarPalette({
    required this.bar,
    required this.rim,
    required this.top,
    required this.bottom,
    required this.shadow,
  });

  /// Fond de la barre ; icône sélectionnée ; détails des icônes inactives.
  final Color bar;

  /// Rebord bas de la barre (relief cartoon du SPEC).
  final Color rim;

  /// Dégradé officiel du rôle, pour les éléments qui s'accordent au menu
  /// (boutons de la PawMap, bijoux, languettes).
  final Color top;
  final Color bottom;

  /// Ombre portée (alpha compris).
  final Color shadow;
}

/// ⬅️ LES 3 JEUX DE COULEURS DE LA BARRE. Changer ici suffit.
const Map<PawNavRole, PawTabBarPalette> kPawTabBarPalettes =
    <PawNavRole, PawTabBarPalette>{
  PawNavRole.owner: PawTabBarPalette(
    bar: Color(0xFFF5551A),
    rim: Color(0xFFC9400E),
    top: Color(0xFFF5551A),
    bottom: Color(0xFFE53715),
    shadow: Color(0x4D8C2406), // rgba(140,36,6,.30)
  ),
  PawNavRole.sitter: PawTabBarPalette(
    bar: Color(0xFF2B6AFD),
    rim: Color(0xFF1B50CC),
    top: Color(0xFF2B6AFD),
    bottom: Color(0xFF215DEB),
    shadow: Color(0x4D143FA6),
  ),
  PawNavRole.walker: PawTabBarPalette(
    bar: Color(0xFF078A3C),
    rim: Color(0xFF066B32),
    top: Color(0xFF0A9A45),
    bottom: Color(0xFF078A3C),
    shadow: Color(0x4D066B32),
  ),
};

/// Jetons communs aux trois rôles (SPEC §1).
class PawNavTokens {
  PawNavTokens._();

  /// Capsule de sélection, icônes et libellés inactifs, contour des badges.
  static const Color cream = AppColors.cream;

  /// Rebord bas de la capsule.
  static const Color creamRim = Color(0xFFEEDAC4);

  /// Libellé sélectionné.
  static const Color ink = AppColors.ink;

  /// Badge de notification (chiffre blanc).
  static const Color badge = Color(0xFFFA3479);

  /// Ondes vertes : MOI en direct (667, Daniel 14/12).
  static const Color live = Color(0xFF09B950);

  /// Ondes blanches : un ami en direct (667, Daniel 14/12).
  static const Color friend = Color(0xFFFFFFFF);

  /// Ombre chaude des reliefs.
  static const Color relief = Color(0x478C2406);
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. MESURES (SPEC §2 à §5)
// ─────────────────────────────────────────────────────────────────────────────

/// Hauteur de la barre.
const double kPawTabBarPillHeight = 76;

/// La barre occupe 94 % de la largeur, centrée.
const double kPawTabBarWidthFactor = 0.94;

/// Marge latérale repère (3 % d'un écran de 400 dp), pour aligner d'autres
/// éléments sur le bord de la barre.
const double kPawTabBarSideMargin = 12;

/// Marge au-dessus de la zone de sécurité basse.
const double kPawTabBarBottomMargin = 12;

/// Coins de la barre (rectangle à coins doux, pas une capsule).
const double kPawTabBarRadius = 24;

/// Hauteur du rebord bas.
const double kPawTabBarRim = 5;

/// Colonne centrale (PawMap), largeur fixe.
const double kPawTabBarCenterSlot = 74;

/// Hauteur du logo dans la barre.
const double kPawTabBarLogoHeight = 33;

/// Hauteur TOTALE du widget (= hauteur rapportée au Scaffold). Le logo ne
/// dépasse plus de la barre : hauteur totale = hauteur utile.
double pawTabBarTotalHeight(double systemInset) =>
    kPawTabBarBottomMargin + kPawTabBarPillHeight + systemInset;

/// Hauteur UTILE (du bas de l'écran jusqu'au haut de la barre) : c'est elle
/// qu'on annonce aux écrans-onglets (`appBottomInset()`).
double pawTabBarUsefulHeight(double systemInset) =>
    pawTabBarTotalHeight(systemInset);

// ─────────────────────────────────────────────────────────────────────────────
// 3. LE LOGO (le chiot officiel, jamais modifié)
// ─────────────────────────────────────────────────────────────────────────────

/// Logo officiel transparent (fichier fourni par Daniel avec le menu).
const String kPawMapLogoAsset = 'assets/images/pawmap_logo.png';

/// Encres brunes de la marque (fonds très foncés, textes sur aplat clair).
const Color kPawPadLight = Color(0xFF3D1609);
const Color kPawPadDark = AppColors.ink;

/// Le chiot HoPetSit : il EST un repère de carte. Rien ne doit toucher à son
/// dessin, ses proportions ni ses couleurs.
class PawMapLogo extends StatelessWidget {
  const PawMapLogo({super.key, required this.size});

  final double size;

  @override
  Widget build(BuildContext context) => Image.asset(
        kPawMapLogoAsset,
        width: size,
        height: size,
        fit: BoxFit.contain,
        filterQuality: FilterQuality.medium,
        excludeFromSemantics: true,
      );
}

/// Les deux paires d'ondes « (( )) » autour de la tête du chiot (SPEC §6).
/// [t] en secondes ; `null` = fixes, à pleine opacité (animations réduites).
class PawLiveWaves extends StatelessWidget {
  const PawLiveWaves({super.key, required this.tones, this.t, this.width = 62});

  final PawWaveTones tones;
  final double? t;
  final double width;

  static double _wave(double s) {
    final double p = (s / 1.4) % 1;
    final double x = p < 0.45 ? p / 0.45 : (1 - p) / 0.55;
    return 0.2 + 0.8 * Curves.easeInOut.transform(x.clamp(0.0, 1.0));
  }

  @override
  Widget build(BuildContext context) => CustomPaint(
        size: Size(width, width * 30 / 62),
        painter: _WavesPainter(
          tones: tones,
          inner: t == null ? 1 : _wave(t!),
          outer: t == null ? 1 : _wave(t! + 1.4 - 0.35),
        ),
      );
}

/// Le chiot et ses ondes (aide, réglages, illustration de la balade). Même
/// dessin que le menu, fixe. Vertes = moi en direct ; [friendEdge] donné =
/// blanches à liseré, un ami en direct.
class PawMapLiveLogo extends StatelessWidget {
  const PawMapLiveLogo({super.key, required this.width, this.friendEdge});

  final double width;
  final Color? friendEdge;

  @override
  Widget build(BuildContext context) => SizedBox(
        width: width,
        height: width * 42 / 62,
        child: FittedBox(
          child: SizedBox(
            width: 62,
            height: 42,
            child: Stack(
              children: <Widget>[
                Positioned(
                  left: 0,
                  top: 3,
                  child: PawLiveWaves(
                    tones: friendEdge == null
                        ? const PawWaveTones(inner: PawNavTokens.live, outer: PawNavTokens.live)
                        : PawWaveTones(
                            inner: PawNavTokens.friend,
                            outer: PawNavTokens.friend,
                            innerEdge: friendEdge,
                            outerEdge: friendEdge,
                          ),
                  ),
                ),
                const Positioned(
                  left: 0,
                  right: 0,
                  top: 6,
                  child: Center(child: PawMapLogo(size: kPawTabBarLogoHeight)),
                ),
              ],
            ),
          ),
        ),
      );
}

class _WavesPainter extends CustomPainter {
  const _WavesPainter({required this.tones, required this.inner, required this.outer});

  final PawWaveTones tones;
  final double inner;
  final double outer;

  static final Path _innerPath = Path()
    ..moveTo(43.72, 7.05)
    ..arcToPoint(const Offset(43.72, 22.95), radius: const Radius.circular(15))
    ..moveTo(18.28, 7.05)
    ..arcToPoint(const Offset(18.28, 22.95), radius: const Radius.circular(15), clockwise: false);

  static final Path _outerPath = Path()
    ..moveTo(48.66, 5.61)
    ..arcToPoint(const Offset(48.66, 24.39), radius: const Radius.circular(20))
    ..moveTo(13.34, 5.61)
    ..arcToPoint(const Offset(13.34, 24.39), radius: const Radius.circular(20), clockwise: false);

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 62);
    Paint p(Color c, double o, double w) => Paint()
      ..color = c.withValues(alpha: o)
      ..style = PaintingStyle.stroke
      ..strokeWidth = w
      ..strokeCap = StrokeCap.round;
    void wave(Path path, Color c, Color? edge, double o) {
      // Le liseré d'abord : du vert ou du blanc reste lisible sur tout fond.
      if (edge != null) canvas.drawPath(path, p(edge, o, 4));
      canvas.drawPath(path, p(c, o, 2));
    }

    wave(_innerPath, tones.inner, tones.innerEdge, inner);
    wave(_outerPath, tones.outer, tones.outerEdge, outer);
  }

  @override
  bool shouldRepaint(covariant _WavesPainter old) =>
      old.tones != tones || old.inner != inner || old.outer != outer;
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. LA BARRE
// ─────────────────────────────────────────────────────────────────────────────

class PawTabBar extends StatelessWidget {
  const PawTabBar({
    super.key,
    required this.currentIndex,
    required this.onTap,
    required this.role,
    this.liveFriends = 0,
    this.myLive = false,
    this.myLiveLost = false,
    required this.systemInset,
    required this.labels,
    this.counts = const <int, int>{},
  });

  /// 0 Accueil · 1 Chat · 2 PawMap · 3 Réservations · 4 Profil.
  final int currentIndex;
  final ValueChanged<int> onTap;
  final PawNavRole role;

  /// Nombre d'amis / de personnes suivies en direct sur la carte.
  final int liveFriends;

  /// Ma propre balade est en direct (suivi en cours).
  final bool myLive;

  /// v604 — MON direct est lancé mais ma position ne part plus (GPS perdu,
  /// hors ligne) : ondes figées, encre ou rouge (prioritaire sur le vert).
  final bool myLiveLost;

  /// Inset système (viewPadding.bottom) à ajouter sous la barre.
  final double systemInset;

  /// 5 libellés déjà traduits (aucun texte en dur ici).
  final List<String> labels;

  /// Compteurs par onglet (1 = Chat, 3 = Réservations). 0 = pas de badge.
  final Map<int, int> counts;

  void _tap(int index) {
    HapticFeedback.selectionClick();
    onTap(index);
  }

  @override
  Widget build(BuildContext context) {
    final PawTabBarPalette palette =
        kPawTabBarPalettes[role] ?? kPawTabBarPalettes[PawNavRole.owner]!;
    final bool reduce = MediaQuery.maybeOf(context)?.disableAnimations ?? false;
    final double width = MediaQuery.sizeOf(context).width * kPawTabBarWidthFactor;

    Widget tab(int index, int flex) => Expanded(
          flex: flex,
          child: _IconTab(
            key: ValueKey<String>('paw_tab_$index'),
            index: index,
            label: labels[index],
            selected: currentIndex == index,
            count: counts[index] ?? 0,
            palette: palette,
            reduceMotion: reduce,
            onTap: () => _tap(index),
          ),
        );

    return SizedBox(
      height: pawTabBarTotalHeight(systemInset),
      child: Align(
        alignment: Alignment.topCenter,
        child: SizedBox(
          width: width,
          height: kPawTabBarPillHeight,
          child: RepaintBoundary(
            child: DecoratedBox(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(kPawTabBarRadius),
                boxShadow: <BoxShadow>[
                  BoxShadow(color: palette.shadow, blurRadius: 16, offset: const Offset(0, 10)),
                  const BoxShadow(color: Color(0x1F210702), blurRadius: 4, offset: Offset(0, 2)),
                ],
              ),
              child: _RimBox(
                radius: kPawTabBarRadius,
                color: palette.bar,
                rimColor: palette.rim,
                rim: kPawTabBarRim,
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 6),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: <Widget>[
                      tab(0, 100),
                      tab(1, 100),
                      SizedBox(
                        width: kPawTabBarCenterSlot,
                        child: _PawMapTab(
                          key: const ValueKey<String>('paw_tab_2'),
                          label: labels[2],
                          selected: currentIndex == 2,
                          live: pawTabIsLive(liveFriends: liveFriends, myLive: myLive, myLiveLost: myLiveLost),
                          friendLive: liveFriends > 0,
                          myLive: myLive,
                          bar: palette.bar,
                          lost: myLiveLost,
                          reduceMotion: reduce,
                          onTap: () => _tap(2),
                        ),
                      ),
                      tab(3, 125),
                      tab(4, 75),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Les ondes s'affichent-elles ? (pure, testée)
bool pawTabIsLive({required int liveFriends, bool myLive = false, bool myLiveLost = false}) =>
    liveFriends > 0 || myLive || myLiveLost;

/// Boîte à coins doux avec un rebord plus foncé en bas (relief cartoon).
class _RimBox extends StatelessWidget {
  const _RimBox({
    required this.radius,
    required this.color,
    required this.rimColor,
    required this.rim,
    required this.child,
  });

  final double radius;
  final Color color;
  final Color rimColor;
  final double rim;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final BorderRadius r = BorderRadius.circular(radius);
    return ClipRRect(
      borderRadius: r,
      child: Stack(
        fit: StackFit.expand,
        children: <Widget>[
          ColoredBox(color: rimColor),
          Positioned(
            left: 0,
            right: 0,
            top: 0,
            bottom: rim,
            child: DecoratedBox(decoration: BoxDecoration(color: color, borderRadius: r)),
          ),
          child,
        ],
      ),
    );
  }
}

/// Capsule crème derrière l'onglet choisi (fondu + échelle, 200 ms).
class _Capsule extends StatelessWidget {
  const _Capsule({required this.visible, required this.inset, required this.reduceMotion});

  final bool visible;
  final double inset;
  final bool reduceMotion;

  @override
  Widget build(BuildContext context) {
    final Duration d = reduceMotion ? Duration.zero : const Duration(milliseconds: 200);
    return Positioned.fill(
      child: Padding(
        padding: EdgeInsets.symmetric(vertical: 6, horizontal: inset),
        child: AnimatedOpacity(
          opacity: visible ? 1 : 0,
          duration: d,
          child: AnimatedScale(
            scale: visible ? 1 : 0.7,
            duration: d,
            curve: Curves.easeOutBack,
            child: const DecoratedBox(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.all(Radius.circular(16)),
                boxShadow: <BoxShadow>[
                  BoxShadow(color: PawNavTokens.relief, blurRadius: 6, offset: Offset(0, 3)),
                ],
              ),
              child: _RimBox(
                radius: 16,
                color: PawNavTokens.cream,
                rimColor: PawNavTokens.creamRim,
                rim: 3,
                child: SizedBox.expand(),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Appui : échelle 0,9 en 120 ms.
class _Pressable extends StatefulWidget {
  const _Pressable({required this.onTap, required this.child, required this.reduceMotion});

  final VoidCallback onTap;
  final Widget child;
  final bool reduceMotion;

  @override
  State<_Pressable> createState() => _PressableState();
}

class _PressableState extends State<_Pressable> {
  bool _down = false;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTapDown: (_) => setState(() => _down = true),
      onTapCancel: () => setState(() => _down = false),
      onTapUp: (_) => setState(() => _down = false),
      onTap: widget.onTap,
      child: AnimatedScale(
        scale: _down ? 0.9 : 1,
        duration: widget.reduceMotion ? Duration.zero : const Duration(milliseconds: 120),
        child: widget.child,
      ),
    );
  }
}

/// Petit « pop » joué une fois à la sélection (0,82 → 1,1 → 1, 300 ms).
class _SelectPop extends StatelessWidget {
  const _SelectPop({required this.selected, required this.reduceMotion, required this.child});

  final bool selected;
  final bool reduceMotion;
  final Widget child;

  static final Animatable<double> _pop = TweenSequence<double>(<TweenSequenceItem<double>>[
    TweenSequenceItem<double>(
      tween: Tween<double>(begin: 0.82, end: 1.1).chain(CurveTween(curve: Curves.easeOut)),
      weight: 55,
    ),
    TweenSequenceItem<double>(
      tween: Tween<double>(begin: 1.1, end: 1).chain(CurveTween(curve: Curves.easeInOut)),
      weight: 45,
    ),
  ]);

  @override
  Widget build(BuildContext context) {
    if (!selected || reduceMotion) return child;
    return TweenAnimationBuilder<double>(
      key: const ValueKey<String>('paw_tab_pop'),
      tween: Tween<double>(begin: 0, end: 1),
      duration: const Duration(milliseconds: 300),
      builder: (BuildContext _, double v, Widget? c) =>
          Transform.scale(scale: _pop.transform(v), alignment: Alignment.bottomCenter, child: c),
      child: child,
    );
  }
}

/// Libellé d'onglet : Poppins SemiBold 11 / 16, jamais tronqué (il se réduit
/// sur les petits écrans et dans les langues longues).
class _TabLabel extends StatelessWidget {
  const _TabLabel({required this.text, required this.selected, required this.reduceMotion});

  final String text;
  final bool selected;
  final bool reduceMotion;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 1),
      child: SizedBox(
        height: 16,
        child: FittedBox(
          fit: BoxFit.scaleDown,
          child: AnimatedDefaultTextStyle(
            duration: reduceMotion ? Duration.zero : const Duration(milliseconds: 200),
            style: GoogleFonts.poppins(
              fontSize: 11,
              fontWeight: FontWeight.w600,
              height: 16 / 11,
              color: selected ? PawNavTokens.ink : PawNavTokens.cream,
            ).copyWith(fontFamilyFallback: cjkFontFallback),
            child: Text(text, maxLines: 1, softWrap: false, textScaler: TextScaler.noScaling),
          ),
        ),
      ),
    );
  }
}

class _IconTab extends StatelessWidget {
  const _IconTab({
    super.key,
    required this.index,
    required this.label,
    required this.selected,
    required this.count,
    required this.palette,
    required this.reduceMotion,
    required this.onTap,
  });

  final int index;
  final String label;
  final bool selected;
  final int count;
  final PawTabBarPalette palette;
  final bool reduceMotion;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final String badge = PawMenuBadge.textFor(count);
    return Semantics(
      button: true,
      selected: selected,
      label: count > 0 ? '$label, $badge' : label,
      excludeSemantics: true,
      onTap: onTap,
      child: _Pressable(
        onTap: onTap,
        reduceMotion: reduceMotion,
        child: Stack(
          children: <Widget>[
            _Capsule(visible: selected, inset: 2, reduceMotion: reduceMotion),
            Positioned.fill(
              child: Transform.translate(
                offset: const Offset(0, -1),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: <Widget>[
                    SizedBox(
                      width: 30,
                      height: 30,
                      child: Stack(
                        clipBehavior: Clip.none,
                        children: <Widget>[
                          _SelectPop(
                            selected: selected,
                            reduceMotion: reduceMotion,
                            child: CustomPaint(
                              size: const Size(30, 30),
                              painter: PawTabIconPainter(index: index, selected: selected, bar: palette.bar),
                            ),
                          ),
                          if (count > 0)
                            Positioned(top: -5, left: 19, child: PawMenuBadge(count: count)),
                        ],
                      ),
                    ),
                    const SizedBox(height: 1),
                    _TabLabel(text: label, selected: selected, reduceMotion: reduceMotion),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Badge du menu (SPEC §7) : rose framboise, chiffre blanc, contour crème.
class PawMenuBadge extends StatelessWidget {
  const PawMenuBadge({super.key, required this.count});

  final int count;

  static String textFor(int n) => n > 99 ? '99+' : '$n';

  @override
  Widget build(BuildContext context) {
    if (count <= 0) return const SizedBox.shrink();
    return Container(
      constraints: const BoxConstraints(minWidth: 18),
      height: 18,
      padding: const EdgeInsets.symmetric(horizontal: 4),
      decoration: BoxDecoration(
        color: PawNavTokens.badge,
        borderRadius: BorderRadius.circular(9),
        border: Border.all(
          color: PawNavTokens.cream,
          width: 2,
          strokeAlign: BorderSide.strokeAlignOutside,
        ),
      ),
      child: Center(
        widthFactor: 1,
        child: OneLine657(
          alignment: Alignment.center,
          child: Text(
            textFor(count),
            maxLines: 1,
            softWrap: false,
            textScaler: TextScaler.noScaling,
            style: GoogleFonts.poppins(
              fontSize: 10,
              fontWeight: FontWeight.w700,
              height: 1,
              color: Colors.white,
            ),
          ),
        ),
      ),
    );
  }
}

/// Colonne centrale : le logo officiel seul, sans rond ni fond.
class _PawMapTab extends StatefulWidget {
  const _PawMapTab({
    super.key,
    required this.label,
    required this.selected,
    required this.live,
    required this.friendLive,
    required this.myLive,
    required this.bar,
    required this.lost,
    required this.reduceMotion,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final bool live;
  final bool friendLive;
  final bool myLive;
  final Color bar;
  final bool lost;
  final bool reduceMotion;
  final VoidCallback onTap;

  @override
  State<_PawMapTab> createState() => _PawMapTabState();
}

class _PawMapTabState extends State<_PawMapTab> with SingleTickerProviderStateMixin {
  // 16,8 s = 12 cycles d'ondes (1,4 s) = 7 flottements du logo (2,4 s) : la
  // boucle se referme sans à-coup.
  static const double _loopSeconds = 16.8;
  late final AnimationController _loop = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 16800),
  );

  @override
  void initState() {
    super.initState();
    _sync();
  }

  @override
  void didUpdateWidget(covariant _PawMapTab old) {
    super.didUpdateWidget(old);
    _sync();
  }

  void _sync() {
    final bool run = widget.live && !widget.lost && !widget.reduceMotion;
    if (run && !_loop.isAnimating) {
      _loop.repeat();
    } else if (!run && _loop.isAnimating) {
      _loop
        ..stop()
        ..value = 0;
    }
  }

  @override
  void dispose() {
    _loop.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final bool moving = widget.live && !widget.lost && !widget.reduceMotion;
    final PawWaveTones waves = pawTabWaveTones(
      selected: widget.selected,
      myLive: widget.myLive,
      friendLive: widget.friendLive,
      myLiveLost: widget.lost,
      bar: widget.bar,
    );
    return Semantics(
      button: true,
      selected: widget.selected,
      label: widget.friendLive
          ? 'nav666_pawmap_live'.tr
          : widget.myLive
              ? 'live667_nav_me'.tr
              : widget.label,
      excludeSemantics: true,
      onTap: widget.onTap,
      child: _Pressable(
        onTap: widget.onTap,
        reduceMotion: widget.reduceMotion,
        child: Stack(
          clipBehavior: Clip.none,
          children: <Widget>[
            _Capsule(visible: widget.selected, inset: 0, reduceMotion: widget.reduceMotion),
            if (widget.live)
              Positioned(
                top: 6,
                left: 0,
                right: 0,
                child: Center(
                  child: AnimatedBuilder(
                    animation: _loop,
                    builder: (BuildContext _, Widget? __) => PawLiveWaves(
                      key: const ValueKey<String>('paw_tab_waves'),
                      tones: waves,
                      t: moving ? _loop.value * _loopSeconds : null,
                    ),
                  ),
                ),
              ),
            Positioned(
              top: 9,
              left: 0,
              right: 0,
              child: Center(
                child: AnimatedBuilder(
                  animation: _loop,
                  builder: (BuildContext _, Widget? child) => Transform.translate(
                    offset: Offset(
                      0,
                      moving
                          ? -0.75 * (1 - math.cos(2 * math.pi * _loop.value * _loopSeconds / 2.4))
                          : 0,
                    ),
                    child: child,
                  ),
                  child: _SelectPop(
                    selected: widget.selected,
                    reduceMotion: widget.reduceMotion,
                    child: const PawMapLogo(size: kPawTabBarLogoHeight),
                  ),
                ),
              ),
            ),
            Positioned(
              top: 44,
              left: 0,
              right: 0,
              child: _TabLabel(
                text: widget.label,
                selected: widget.selected,
                reduceMotion: widget.reduceMotion,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Icônes pleines et arrondies du SPEC (grille 24) : inactif = forme crème,
/// détails à la couleur de la barre ; sélectionné = l'inverse.
class PawTabIconPainter extends CustomPainter {
  const PawTabIconPainter({required this.index, required this.selected, required this.bar});

  final int index;
  final bool selected;
  final Color bar;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 24);
    final Color shapeColor = selected ? bar : PawNavTokens.cream;
    final Color detailColor = selected ? PawNavTokens.cream : bar;
    Paint stroke(Color c, double w) => Paint()
      ..color = c
      ..style = PaintingStyle.stroke
      ..strokeWidth = w
      ..strokeJoin = StrokeJoin.round
      ..strokeCap = StrokeCap.round;
    final Paint fill = Paint()..color = shapeColor;
    final Paint outline = stroke(shapeColor, 2);
    final Paint detail = Paint()..color = detailColor;

    void shape(Path path) {
      canvas.drawPath(path, fill);
      canvas.drawPath(path, outline); // même couleur : coins doux et ronds
    }

    switch (index) {
      case 0: // maison avec une patte
        shape(Path()
          ..moveTo(4, 11.2)
          ..lineTo(10.6, 5.3)
          ..arcToPoint(const Offset(13.4, 5.3), radius: const Radius.circular(2.1))
          ..lineTo(20, 11.2)
          ..lineTo(20, 18)
          ..arcToPoint(const Offset(17.4, 20.6), radius: const Radius.circular(2.6))
          ..lineTo(6.6, 20.6)
          ..arcToPoint(const Offset(4, 18), radius: const Radius.circular(2.6))
          ..close());
        canvas.drawOval(
            Rect.fromCenter(center: const Offset(12, 16.2), width: 4.6, height: 3.6), detail);
        canvas.drawCircle(const Offset(9.3, 13.6), 1.05, detail);
        canvas.drawCircle(const Offset(12, 12.4), 1.05, detail);
        canvas.drawCircle(const Offset(14.7, 13.6), 1.05, detail);
      case 1: // bulle avec trois points
        shape(Path()
          ..moveTo(12, 4)
          ..cubicTo(16.8, 4, 20.6, 7.1, 20.6, 11)
          ..cubicTo(20.6, 14.9, 16.8, 18, 12, 18)
          ..cubicTo(11, 18, 10, 17.9, 9.1, 17.6)
          ..lineTo(5.7, 19.3)
          ..cubicTo(5.2, 19.5, 4.7, 19.1, 4.8, 18.6)
          ..lineTo(5.5, 15.8)
          ..cubicTo(4.2, 14.6, 3.4, 12.9, 3.4, 11)
          ..cubicTo(3.4, 7.1, 7.2, 4, 12, 4)
          ..close());
        for (final double x in const <double>[8.6, 12, 15.4]) {
          canvas.drawCircle(Offset(x, 11), 1.3, detail);
        }
      case 3: // calendrier avec une coche
        shape(Path()
          ..addRRect(RRect.fromRectAndRadius(
              const Rect.fromLTWH(3.6, 5.2, 16.8, 15.4), const Radius.circular(4))));
        canvas.drawLine(const Offset(8.2, 3.2), const Offset(8.2, 6.8), outline);
        canvas.drawLine(const Offset(15.8, 3.2), const Offset(15.8, 6.8), outline);
        canvas.drawLine(const Offset(5, 9.9), const Offset(19, 9.9), stroke(detailColor, 1.6));
        canvas.drawPath(
          Path()
            ..moveTo(9.2, 15.1)
            ..lineTo(11.2, 17.1)
            ..lineTo(15, 13.1),
          stroke(detailColor, 2),
        );
      case 4: // silhouette
        canvas.drawCircle(const Offset(12, 8.2), 3.9, fill);
        canvas.drawCircle(const Offset(12, 8.2), 3.9, outline);
        shape(Path()
          ..moveTo(4.6, 20.2)
          ..cubicTo(5, 16.6, 8.2, 14.3, 12, 14.3)
          ..cubicTo(15.8, 14.3, 19, 16.6, 19.4, 20.2)
          ..close());
    }
  }

  @override
  bool shouldRepaint(covariant PawTabIconPainter old) =>
      old.index != index || old.selected != selected || old.bar != bar;
}

/// Rouge « mon direct ne part plus ».
const Color kPawRimLost = Color(0xFFE63131);

/// Couleurs des deux paires d'ondes, avec un liseré quand le fond l'exige.
@immutable
class PawWaveTones {
  const PawWaveTones({required this.inner, required this.outer, this.innerEdge, this.outerEdge});

  final Color inner;
  final Color outer;
  final Color? innerEdge;
  final Color? outerEdge;

  @override
  bool operator ==(Object other) =>
      other is PawWaveTones &&
      other.inner == inner &&
      other.outer == outer &&
      other.innerEdge == innerEdge &&
      other.outerEdge == outerEdge;

  @override
  int get hashCode => Object.hash(inner, outer, innerEdge, outerEdge);
}

/// Couleurs des ondes (pure, testée). 667 — Daniel, 14/12 : « quand on est en
/// direct il y a les effets verts, et si un ami est en ligne les effets
/// blancs ». La couleur dit donc QUI est en direct, plus l'onglet ouvert :
///   · moi seul : vert ; un ami seul : blanc ;
///   · les deux : vert près du chiot (moi), blanc autour (les amis) ;
///   · liseré crème sous le vert quand il est posé sur la barre, liseré à la
///     couleur du rôle sous le blanc quand il est sur la capsule crème ;
///   · MON direct est lancé mais ne part plus : rouge sur la capsule, encre
///     brune sur la barre (un rouge n'y serait pas visible), ondes figées.
PawWaveTones pawTabWaveTones({
  required bool selected,
  required bool myLive,
  required bool friendLive,
  required Color bar,
  bool myLiveLost = false,
}) {
  if (myLiveLost) {
    final Color c = selected ? kPawRimLost : PawNavTokens.ink;
    return PawWaveTones(inner: c, outer: c);
  }
  final Color? greenEdge = selected ? null : PawNavTokens.cream;
  final Color? whiteEdge = selected ? bar : null;
  return PawWaveTones(
    inner: myLive ? PawNavTokens.live : PawNavTokens.friend,
    innerEdge: myLive ? greenEdge : whiteEdge,
    outer: friendLive ? PawNavTokens.friend : PawNavTokens.live,
    outerEdge: friendLive ? whiteEdge : greenEdge,
  );
}
