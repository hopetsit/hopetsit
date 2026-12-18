// 667 (PAM, 17/12/2026) — HABILLAGE DE LA PAWMAP, trois rôles.
//
// Source : pack « PawMap, trois rôles » de Daniel (01-Vues fait foi), qui
// remplace les boutons « bijoux » et les barres de verre. Tout ce qui est posé
// SUR la carte vit ici, en widgets purs (l'écran fournit les rappels) :
//
//   · [PawRole667]           — couleurs d'un rôle, de jour et de nuit ;
//   · [PawChrome667]         — surfaces, encres, ombres communes ;
//   · [PawChromeLayout667]   — où se pose chaque élément (pur, testé) ;
//   · [PawMapTopBar667]      — l'en-tête en une carte (logo, 4 boutons) ;
//   · [PawMapAudiencePill667]— « Tout le monde / Mes amis / Personne » ;
//   · [PawMapSideBar667]     — une barre repliable (4 raccourcis, •••, flèche) ;
//   · [PawMapLocate667]      — « Ma position », séparée des barres ;
//   · [PawMapSpotsPill667] / [PawMapRolePill667] — PawSpots, Publier / Gardes /
//     Balades ;
//   · [PawMapDirectBar667]   — la barre Direct du bas, tous ses états ;
//   · [PawMapToolsSheet667]  — « ••• » : tous les outils d'un côté ;
//   · [PawCard667], [PawRow667], [PawAct667], [PawFlag667], [PawWarn667],
//     [PawHero667], [PawSwitchRow667] — pièces des feuilles.
//
// AUCUNE logique ici : ni GPS, ni partage, ni droits. Aucun gris : toutes les
// surfaces sont opaques et teintées ; chaque couleur a un libellé et un symbole.
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';

import '../../../utils/design667.dart';
import '../../../utils/pawmap_theme.dart';
import '../../../widgets/paw_tab_bar.dart' show PawMapLogo;
import 'pawmap_line667.dart';

/// Rex, la mascotte (fichiers du pack, redimensionnés).
const String kRex667 = 'assets/images/pawmap667_rex.png';
const String kRexMap667 = 'assets/images/pawmap667_rex_carte.png';

// ─── couleurs ─────────────────────────────────────────────────────────────

/// Couleurs d'un rôle sur la carte (consigne du 17/12).
class PawRole667 {
  const PawRole667._({
    required this.main,
    required this.light,
    required this.soft,
    required this.onSoft,
    required this.nightAccent,
    required this.nightSoft,
  });

  /// Aplat (bouton, contour) et début du dégradé.
  final Color main;
  final Color light;

  /// Fond teinté de jour et l'encre lisible posée dessus.
  final Color soft;
  final Color onSoft;

  /// De nuit : accent éclairci (texte, icône) et fond teinté foncé.
  final Color nightAccent;
  final Color nightSoft;

  static const PawRole667 owner = PawRole667._(
    main: Color(0xFFE53715),
    light: Color(0xFFFD6D1C),
    soft: Color(0xFFFFE2CE),
    onSoft: Color(0xFFC5360E),
    nightAccent: Color(0xFFFF8C51),
    nightSoft: Color(0xFF63311F),
  );
  static const PawRole667 sitter = PawRole667._(
    main: Color(0xFF255BE0),
    light: Color(0xFF468CFF),
    soft: Color(0xFFE3EDFF),
    onSoft: Color(0xFF2057C8),
    nightAccent: Color(0xFF8DB4FF),
    nightSoft: Color(0xFF24397A),
  );
  static const PawRole667 walker = PawRole667._(
    main: Color(0xFF058547),
    light: Color(0xFF10AB63),
    soft: Color(0xFFD8F6E5),
    onSoft: Color(0xFF057044),
    nightAccent: Color(0xFF4FDB98),
    nightSoft: Color(0xFF14513A),
  );

  static PawRole667 of(String role) => switch (role.trim().toLowerCase()) {
        'sitter' => sitter,
        'walker' => walker,
        _ => owner,
      };

  Color accent(bool dark) => dark ? nightAccent : onSoft;
  Color wash(bool dark) => dark ? nightSoft : soft;

  LinearGradient get gradient => LinearGradient(
        begin: const Alignment(-1, -0.6),
        end: const Alignment(1, 0.6),
        colors: [light, main],
      );
}

/// Teintes des outils (case d'icône) : 0 orange, 1 bleu, 2 vert, 3 rose, 4 or.
enum PawTone667 { orange, blue, green, pink, gold }

class PawChrome667 {
  PawChrome667._();

  // Surfaces. Nuit : #352623 du pack, poussé d'un cran vers le chaud (#38241F)
  // pour tenir la règle « aucun gris » mesurée sur toute l'app.
  static const Color paperDay = D667.cardLight;
  static const Color paperNight = Color(0xFF38241F);
  static const Color tileDay = Color(0xFFFFFFFF);
  static const Color tileNight = Color(0xFF49342F);
  static const Color inkDay = Color(0xFF2B1712);
  static const Color inkNight = Color(0xFFFFF7F0);
  static const Color subDay = Color(0xFF795549);
  static const Color subNight = Color(0xFFEBCBBB);
  static const Color lineDay = Color(0xFFF4DFCF);
  static const Color lineNight = Color(0xFF654736);

  static const Color gold = Color(0xFFFFCA53);
  static const Color goldInk = Color(0xFF361C09);
  static const Color goldRing = Color(0xFFFFA619);
  static const Color start = Color(0xFF00784F);
  static const Color stop = Color(0xFFCB2D26);
  static const Color again = Color(0xFF2159CE);
  static const Color watch = Color(0xFFD83713);
  static const Color follow = Color(0xFFBF2558);
  static const Color notif = Color(0xFFEF2B69);
  static const Color veil = Color(0x652B130D);

  static Color paper(bool dark) => dark ? paperNight : paperDay;
  static Color tile(bool dark) => dark ? tileNight : tileDay;
  static Color ink(bool dark) => dark ? inkNight : inkDay;
  static Color sub(bool dark) => dark ? subNight : subDay;
  static Color line(bool dark) => dark ? lineNight : lineDay;

  static List<BoxShadow> shade(bool dark) => dark
      ? const [BoxShadow(color: Color(0x66160504), blurRadius: 12, offset: Offset(0, 4))]
      : const [
          BoxShadow(color: Color(0x28734324), blurRadius: 12, offset: Offset(0, 3)),
          BoxShadow(color: Color(0x1564331E), blurRadius: 3, offset: Offset(0, 1)),
        ];

  static (Color fg, Color bg) tone(PawTone667 t, bool dark) => switch ((t, dark)) {
        (PawTone667.orange, false) => (const Color(0xFFC9410A), const Color(0xFFFFE2CE)),
        (PawTone667.blue, false) => (const Color(0xFF2057C8), const Color(0xFFE3EDFF)),
        (PawTone667.green, false) => (const Color(0xFF057044), const Color(0xFFD8F6E5)),
        (PawTone667.pink, false) => (const Color(0xFFBD245A), const Color(0xFFFFE1EC)),
        (PawTone667.gold, false) => (const Color(0xFF884508), const Color(0xFFFFEFBF)),
        (PawTone667.orange, true) => (const Color(0xFFFFA473), const Color(0xFF6B3320)),
        (PawTone667.blue, true) => (const Color(0xFFA9C6FF), const Color(0xFF24397A)),
        (PawTone667.green, true) => (const Color(0xFF7FE3B2), const Color(0xFF14513A)),
        (PawTone667.pink, true) => (const Color(0xFFFFA3C1), const Color(0xFF6E1F3D)),
        (PawTone667.gold, true) => (const Color(0xFFFFD77A), const Color(0xFF64420A)),
      };

  /// Icône posée directement sur une barre (sans case).
  static Color barIcon(PawTone667 t, bool dark) => switch ((t, dark)) {
        (PawTone667.orange, false) => const Color(0xFFD94E10),
        (PawTone667.blue, false) => const Color(0xFF2A66E8),
        (PawTone667.green, false) => const Color(0xFF078A55),
        (PawTone667.pink, false) => const Color(0xFFDD2E67),
        (PawTone667.gold, false) => const Color(0xFFC06A00),
        (PawTone667.orange, true) => const Color(0xFFFF9A66),
        (PawTone667.blue, true) => const Color(0xFF8DB4FF),
        (PawTone667.green, true) => const Color(0xFF4FDB98),
        (PawTone667.pink, true) => const Color(0xFFFF8FB4),
        (PawTone667.gold, true) => const Color(0xFFFFC04A),
      };

  /// Titres Poppins, textes Inter.
  static TextStyle title(bool dark, double size,
          {Color? color, double? height, double spacing = -0.4}) =>
      GoogleFonts.poppins(
          fontSize: size,
          fontWeight: FontWeight.w700,
          letterSpacing: spacing,
          height: height,
          color: color ?? ink(dark));

  static TextStyle text(bool dark, double size,
          {Color? color, FontWeight weight = FontWeight.w500, double? height}) =>
      GoogleFonts.inter(
          fontSize: size, fontWeight: weight, height: height, color: color ?? ink(dark));
}

/// Carte de nuit avec une app claire : ce qui est posé dessus passe en nuit.
bool pawChromeDark667({required bool night, required bool themeDark}) => night || themeDark;

// ─── mise en page ─────────────────────────────────────────────────────────

/// Où se pose chaque élément, en points depuis le BAS ou le HAUT de l'écran.
/// Pure : les tests l'appellent pour 320 × 568 comme pour une tablette.
///
/// De bas en haut : menu · bande du logo Google (toujours visible) · barre
/// Direct · PawSpots et action du rôle · Ma position · barres.
class PawChromeLayout667 {
  factory PawChromeLayout667({
    required Size size,
    required double topBottom,
    required double menuTop,
    bool strip = true,
  }) {
    final bool tight = size.height < 740;
    final double stripBottom = menuTop + kLogoBand;
    final double stripH = tight ? 58 : 64;
    final double pillsBottom =
        strip ? stripBottom + stripH + (tight ? 6 : 9) : stripBottom;
    final double locBottom = pillsBottom + kPillH + (tight ? 6 : 14);
    final double limit = locBottom + kLocSize + (tight ? 6 : 12);
    final double regionTop = topBottom + (tight ? 8 : 14);
    final double avail = size.height - regionTop - limit;
    final int n = ((avail - barHeight(0)) / kCell).floor().clamp(1, kMaxTools);
    final double h = barHeight(n);
    final double lowest = math.max(regionTop, size.height - limit - h);
    final double barTop = (size.height * 0.24).clamp(regionTop, lowest).toDouble();
    return PawChromeLayout667._(
      edge: size.width <= 360 ? 6 : 12,
      tight: tight,
      stripBottom: stripBottom,
      stripHeight: stripH,
      pillsBottom: pillsBottom,
      locateBottom: locBottom,
      barTop: barTop,
      tools: n,
      barHeightPx: h,
      middleBottom: pillsBottom + kPillH + 8,
    );
  }

  const PawChromeLayout667._({
    required this.edge,
    required this.tight,
    required this.stripBottom,
    required this.stripHeight,
    required this.pillsBottom,
    required this.locateBottom,
    required this.barTop,
    required this.tools,
    required this.barHeightPx,
    required this.middleBottom,
  });

  /// Cible de 48 × 48 (44 pt iOS, 48 dp Android demandés) pour la position ;
  /// 44 pour les outils d'une barre, comme la maquette.
  static const double kCell = 44;
  static const double kArrow = 44;
  static const double kPillH = 44;
  static const double kLocSize = 48;
  static const double kBarWidth = 50;
  static const int kMaxTools = 4;

  /// Bande entre le menu et la barre Direct : le logo Google (mention
  /// obligatoire) y reste entier et lisible.
  static const double kLogoBand = 26;

  static double barHeight(int tools) => 6 + tools * kCell + kCell + kArrow;

  final double edge;
  final bool tight;
  final double stripBottom;
  final double stripHeight;
  final double pillsBottom;
  final double locateBottom;
  final double barTop;

  /// Raccourcis montrés par barre (1 à 4) ; les autres restent dans « ••• ».
  final int tools;
  final double barHeightPx;

  /// Bas de la zone du milieu (bandeau d'itinéraire, « Autour de vous »…).
  final double middleBottom;

  double get stripTop => stripBottom + stripHeight;
}

// ─── briques ──────────────────────────────────────────────────────────────

/// Appui : légère réduction et retour haptique ; libellé pour VoiceOver et
/// TalkBack. Même geste pour tout ce qui est posé sur la carte.
class PawTap667 extends StatefulWidget {
  const PawTap667({
    super.key,
    required this.label,
    required this.onTap,
    required this.child,
    this.onLongPress,
    this.selected,
    this.toggled,
    this.enabled = true,
  });

  final String label;
  final VoidCallback? onTap;
  final VoidCallback? onLongPress;
  final Widget child;
  final bool? selected;
  final bool? toggled;
  final bool enabled;

  @override
  State<PawTap667> createState() => _PawTap667State();
}

class _PawTap667State extends State<PawTap667> {
  bool _down = false;
  void _set(bool v) {
    if (_down != v) setState(() => _down = v);
  }

  @override
  Widget build(BuildContext context) {
    final bool on = widget.enabled && widget.onTap != null;
    return Semantics(
      button: true,
      enabled: on,
      selected: widget.selected,
      toggled: widget.toggled,
      label: widget.label,
      onTap: on ? widget.onTap : null,
      onLongPress: widget.onLongPress,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        excludeFromSemantics: true,
        onTapDown: on ? (_) => _set(true) : null,
        onTapCancel: on ? () => _set(false) : null,
        onTapUp: on ? (_) => _set(false) : null,
        onTap: on
            ? () {
                HapticFeedback.selectionClick();
                widget.onTap!();
              }
            : null,
        onLongPress: widget.onLongPress == null
            ? null
            : () {
                _set(false);
                HapticFeedback.mediumImpact();
                widget.onLongPress!();
              },
        child: ExcludeSemantics(
          child: AnimatedScale(
            scale: _down ? 0.95 : 1,
            duration: const Duration(milliseconds: 120),
            curve: Curves.easeOut,
            child: widget.child,
          ),
        ),
      ),
    );
  }
}

/// Compteur rose (notifications, demandes).
class PawCount667 extends StatelessWidget {
  const PawCount667(this.count, {super.key});
  final int count;
  @override
  Widget build(BuildContext context) => Container(
        constraints: const BoxConstraints(minWidth: 19),
        height: 19,
        padding: const EdgeInsets.symmetric(horizontal: 4),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: PawChrome667.notif,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: Colors.white, width: 1.5),
        ),
        child: Text(count > 99 ? '99+' : '$count',
            textScaler: TextScaler.noScaling,
            style: GoogleFonts.poppins(
                color: Colors.white, fontSize: 10, fontWeight: FontWeight.w700, height: 1)),
      );
}

Widget _fit(Widget child, [Alignment a = Alignment.centerLeft]) =>
    FittedBox(fit: BoxFit.scaleDown, alignment: a, child: child);

// ─── en-tête ──────────────────────────────────────────────────────────────

class PawMapTopBar667 extends StatelessWidget {
  const PawMapTopBar667({
    super.key,
    required this.role,
    required this.dark,
    required this.onSearch,
    required this.onHelp,
    required this.onRefresh,
    required this.onSettings,
    this.refreshing = false,
    this.settingsDot = false,
  });

  final String role;
  final bool dark;
  final VoidCallback onSearch;
  final VoidCallback onHelp;
  final VoidCallback onRefresh;
  final VoidCallback onSettings;
  final bool refreshing;

  /// Point rose tant qu'un filtre cache des personnes.
  final bool settingsDot;

  @override
  Widget build(BuildContext context) {
    final PawRole667 r = PawRole667.of(role);
    final bool narrow = MediaQuery.sizeOf(context).width <= 360;
    final Color ink = PawChrome667.ink(dark);

    Widget btn(String id, String d, String label, VoidCallback onTap,
        {bool main = false, bool dot = false, bool busy = false}) {
      return PawTap667(
        key: ValueKey<String>('pawmap_header_$id'),
        label: label,
        onTap: onTap,
        child: SizedBox(
          width: 44,
          height: 48,
          child: Stack(alignment: Alignment.center, children: [
            if (main)
              Container(
                width: 42,
                height: 40,
                decoration: BoxDecoration(
                    color: r.wash(dark), borderRadius: BorderRadius.circular(16)),
              ),
            if (busy)
              SizedBox(
                width: 20,
                height: 20,
                child: CircularProgressIndicator(strokeWidth: 2.4, color: r.accent(dark)),
              )
            else
              PawLineIcon667(d, color: main ? r.accent(dark) : ink, size: 22),
            if (dot)
              Positioned(
                right: 7,
                top: 9,
                child: Container(
                  width: 10,
                  height: 10,
                  decoration: BoxDecoration(
                    color: PawChrome667.notif,
                    shape: BoxShape.circle,
                    border: Border.all(color: PawChrome667.paper(dark), width: 1.5),
                  ),
                ),
              ),
          ]),
        ),
      );
    }

    return Container(
      height: 58,
      padding: EdgeInsets.only(left: narrow ? 8 : 12, right: 4),
      decoration: BoxDecoration(
        color: PawChrome667.paper(dark),
        borderRadius: BorderRadius.circular(22),
        boxShadow: PawChrome667.shade(dark),
      ),
      child: Row(children: [
        PawMapLogo(size: narrow ? 32 : 38),
        SizedBox(width: narrow ? 4 : 7),
        Expanded(
          child: _fit(
            Semantics(
              header: true,
              child: Text.rich(
                TextSpan(children: [
                  const TextSpan(text: 'Paw'),
                  TextSpan(text: 'Map', style: TextStyle(color: r.accent(dark))),
                ]),
                textScaler: TextScaler.noScaling,
                style: PawChrome667.title(dark, 20, spacing: -0.8),
              ),
            ),
          ),
        ),
        btn('search', PawLine667.search, 'pawmap_search_city'.tr, onSearch, main: true),
        btn('legend', PawLine667.help, 'pawmap_legend_btn'.tr, onHelp),
        btn('refresh', PawLine667.refresh, 'pawmap_appbar_refresh'.tr,
            refreshing ? () {} : onRefresh,
            busy: refreshing),
        btn('options', PawLine667.settings, 'pawmap589_options'.tr, onSettings,
            dot: settingsDot),
      ]),
    );
  }
}

/// Pilule de la rangée sous l'en-tête (40 pt dans une cible de 44).
class PawFloatPill667 extends StatelessWidget {
  const PawFloatPill667({
    super.key,
    required this.dark,
    required this.child,
    this.fill,
    this.padding = const EdgeInsets.symmetric(horizontal: 13),
  });

  final bool dark;
  final Widget child;
  final Color? fill;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) => SizedBox(
        height: 44,
        child: Center(
          widthFactor: 1,
          child: Container(
            height: 40,
            padding: padding,
            decoration: BoxDecoration(
              color: fill ?? PawChrome667.paper(dark),
              borderRadius: BorderRadius.circular(20),
              boxShadow: PawChrome667.shade(dark),
            ),
            child: child,
          ),
        ),
      );
}

/// « Qui me voit » : œil, cœur ou œil barré + le mot. Ouvre le choix ; ne
/// change rien tout seul.
class PawMapAudiencePill667 extends StatelessWidget {
  const PawMapAudiencePill667({
    super.key,
    required this.state,
    required this.dark,
    required this.onTap,
    this.short = false,
    this.onLongPress,
  });

  /// 'all' | 'friends' | 'hidden'
  final String state;
  final bool dark;

  /// Place comptée (petit écran en balade) : le symbole seul, libellé lu.
  final bool short;
  final VoidCallback onTap;
  final VoidCallback? onLongPress;

  static String labelOf(String state) => switch (state) {
        'friends' => 'pm667_aud_friends'.tr,
        'hidden' => 'pm667_aud_nobody'.tr,
        _ => 'pm667_aud_all'.tr,
      };

  static String iconOf(String state) => switch (state) {
        'friends' => PawLine667.heart,
        'hidden' => PawLine667.eyeOff,
        _ => PawLine667.eye,
      };

  @override
  Widget build(BuildContext context) {
    final Color ink = PawChrome667.ink(dark);
    return PawTap667(
      key: const ValueKey<String>('pawmap_audience'),
      label: '${'pawmap586_vis_btn'.tr} : ${labelOf(state)}',
      onTap: onTap,
      onLongPress: onLongPress,
      child: PawFloatPill667(
        dark: dark,
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          PawLineIcon667(iconOf(state), color: ink, size: 18),
          if (!short) ...[
            const SizedBox(width: 6),
            Text(labelOf(state),
                maxLines: 1,
                textScaler: TextScaler.noScaling,
                style: PawChrome667.text(dark, 12.5, weight: FontWeight.w700)),
          ],
        ]),
      ),
    );
  }
}

// ─── barres ───────────────────────────────────────────────────────────────

/// Un raccourci de barre.
class PawBarItem667 {
  const PawBarItem667({
    required this.id,
    required this.keyName,
    required this.icon,
    required this.tone,
    required this.label,
    required this.onTap,
    this.onLongPress,
    this.active = false,
    this.badge,
    this.sub = '',
  });

  final String id;

  /// Clé du bouton (`rail_around`, `capsule_satellite`…), gardée d'avant.
  final String keyName;
  final String icon;
  final PawTone667 tone;
  final String label;

  /// Une ligne sous le nom, dans « ••• ».
  final String sub;
  final VoidCallback onTap;
  final VoidCallback? onLongPress;
  final bool active;
  final Widget? badge;
}

/// Une barre repliable : raccourcis, « ••• », flèche. Repliée, elle glisse hors
/// écran et laisse une languette au bord (cible 48 × 56).
class PawMapSideBar667 extends StatelessWidget {
  const PawMapSideBar667({
    super.key,
    required this.left,
    required this.collapsed,
    required this.dark,
    required this.role,
    required this.items,
    required this.onMore,
    required this.onToggle,
    this.edge = 12,
    this.boxKey,
  });

  final bool left;
  final bool collapsed;
  final bool dark;
  final String role;
  final List<PawBarItem667> items;
  final VoidCallback onMore;
  final VoidCallback onToggle;
  final double edge;

  /// Posée sur la surface visible (mesure des obstacles de la carte).
  final Key? boxKey;

  static const Duration duration = Duration(milliseconds: 200);

  @override
  Widget build(BuildContext context) {
    final PawRole667 r = PawRole667.of(role);
    final String side = left ? 'pawmap_rail' : 'pawmap_capsule';
    final double h = PawChromeLayout667.barHeight(items.length);

    final Widget bar = Container(
      key: boxKey,
      width: PawChromeLayout667.kBarWidth,
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(
        color: PawChrome667.paper(dark),
        borderRadius: BorderRadius.circular(25),
        boxShadow: PawChrome667.shade(dark),
      ),
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        for (final it in items)
          PawTap667(
            key: ValueKey<String>(it.keyName),
            label: it.label,
            onTap: it.onTap,
            onLongPress: it.onLongPress,
            selected: it.active,
            child: SizedBox(
              width: 44,
              height: PawChromeLayout667.kCell,
              child: Stack(alignment: Alignment.center, clipBehavior: Clip.none, children: [
                if (it.active)
                  Container(
                    width: 38,
                    height: 38,
                    decoration: BoxDecoration(
                        color: PawChrome667.tone(it.tone, dark).$2, shape: BoxShape.circle),
                  ),
                PawLineIcon667(it.icon, color: PawChrome667.barIcon(it.tone, dark), size: 23),
                if (it.badge != null) Positioned(right: 1, top: 2, child: it.badge!),
              ]),
            ),
          ),
        PawTap667(
          key: ValueKey<String>('${side}_more'),
          label: left ? 'pm667_tools_left'.tr : 'pm667_tools_right'.tr,
          onTap: onMore,
          child: SizedBox(
            width: 44,
            height: PawChromeLayout667.kCell,
            child: Center(
              child: PawLineIcon667(PawLine667.more,
                  color: PawChrome667.ink(dark), size: 22, fill: true, stroke: 1.6),
            ),
          ),
        ),
        PawTap667(
          key: ValueKey<String>('${side}_hide'),
          label: 'pawmap587_bar_hide'.tr,
          onTap: onToggle,
          child: SizedBox(
            width: 44,
            height: PawChromeLayout667.kArrow,
            child: Center(
              child: Container(
                width: 44,
                height: 40,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                    color: r.wash(dark), borderRadius: BorderRadius.circular(20)),
                child: PawLineIcon667(
                    left ? PawLine667.chevronLeft : PawLine667.chevronRight,
                    color: r.accent(dark),
                    size: 18,
                    stroke: 2.6),
              ),
            ),
          ),
        ),
      ]),
    );

    final Widget tab = PawTap667(
      key: ValueKey<String>('${side}_show'),
      label: 'pawmap587_bar_show'.tr,
      onTap: onToggle,
      child: SizedBox(
        width: 48,
        height: 56,
        child: Align(
          alignment: left ? Alignment.centerLeft : Alignment.centerRight,
          child: Container(
            width: 34,
            height: 50,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: r.wash(dark),
              borderRadius: left
                  ? const BorderRadius.horizontal(right: Radius.circular(17))
                  : const BorderRadius.horizontal(left: Radius.circular(17)),
              border: Border.all(color: PawChrome667.paper(dark), width: 2),
              boxShadow: PawChrome667.shade(dark),
            ),
            child: PawLineIcon667(left ? PawLine667.chevronRight : PawLine667.chevronLeft,
                color: r.accent(dark), size: 18, stroke: 2.6),
          ),
        ),
      ),
    );

    // Deux translations seulement (rien n'est remis en page) : fluide sur un
    // petit Android. Ce qui est hors écran ne reçoit aucun appui.
    return SizedBox(
      width: edge + PawChromeLayout667.kBarWidth,
      height: h,
      child: TweenAnimationBuilder<double>(
        tween: Tween<double>(end: collapsed ? 1 : 0),
        duration: duration,
        curve: Curves.easeOutCubic,
        child: RepaintBoundary(child: bar),
        builder: (context, t, child) {
          final double out = (edge + PawChromeLayout667.kBarWidth + 8) * t;
          return Stack(clipBehavior: Clip.none, children: [
            Positioned(
              left: left ? edge - out : null,
              right: left ? null : edge - out,
              top: 0,
              child: IgnorePointer(
                ignoring: collapsed,
                child: ExcludeSemantics(excluding: collapsed, child: child!),
              ),
            ),
            if (t > 0)
              Positioned(
                left: left ? -48 * (1 - t) : null,
                right: left ? null : -48 * (1 - t),
                top: (h - 56) / 2,
                child: tab,
              ),
          ]);
        },
      ),
    );
  }
}

// ─── Ma position, PawSpots, action du rôle ────────────────────────────────

/// Recentre la carte sur moi au premier appui, barres repliées ou suivi en
/// cours. N'allume jamais un partage.
class PawMapLocate667 extends StatelessWidget {
  const PawMapLocate667({
    super.key,
    required this.dark,
    required this.role,
    required this.onTap,
    this.onLongPress,
  });

  final bool dark;
  final String role;
  final VoidCallback onTap;
  final VoidCallback? onLongPress;

  @override
  Widget build(BuildContext context) {
    final PawRole667 r = PawRole667.of(role);
    return PawTap667(
      key: const ValueKey<String>('pawmap_btn_locate'),
      label: 'pm667_my_position'.tr,
      onTap: onTap,
      onLongPress: onLongPress,
      child: Container(
        width: PawChromeLayout667.kLocSize,
        height: PawChromeLayout667.kLocSize,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: PawChrome667.paper(dark),
          shape: BoxShape.circle,
          border: Border.all(color: r.accent(dark), width: 2),
          boxShadow: PawChrome667.shade(dark),
        ),
        child: PawLineIcon667(PawLine667.locate, color: r.accent(dark), size: 26),
      ),
    );
  }
}

class PawMapSpotsPill667 extends StatelessWidget {
  const PawMapSpotsPill667({super.key, required this.dark, required this.onTap, this.onLongPress});
  final bool dark;
  final VoidCallback onTap;
  final VoidCallback? onLongPress;

  @override
  Widget build(BuildContext context) => PawTap667(
        key: const ValueKey<String>('pawmap_spots_pill'),
        label: 'PawSpots',
        onTap: onTap,
        onLongPress: onLongPress,
        child: Container(
          height: PawChromeLayout667.kPillH,
          padding: const EdgeInsets.symmetric(horizontal: 12),
          decoration: BoxDecoration(
            color: PawChrome667.gold,
            borderRadius: BorderRadius.circular(22),
            boxShadow: PawChrome667.shade(dark),
          ),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            const PawLineIcon667(PawLine667.paw,
                color: PawChrome667.goldInk, size: 19, fill: true, stroke: 1.6),
            const SizedBox(width: 5),
            Text('PawSpots',
                maxLines: 1,
                textScaler: TextScaler.noScaling,
                style: PawChrome667.text(false, 12.5,
                    weight: FontWeight.w700, color: PawChrome667.goldInk)),
          ]),
        ),
      );
}

/// Publier (propriétaire) · Gardes (gardien) · Balades (promeneur).
class PawMapRolePill667 extends StatelessWidget {
  const PawMapRolePill667({
    super.key,
    required this.role,
    required this.dark,
    required this.onTap,
    this.onLongPress,
    this.count = 0,
    this.maxWidth = 170,
  });

  final String role;
  final bool dark;
  final int count;
  final double maxWidth;
  final VoidCallback onTap;
  final VoidCallback? onLongPress;

  static String labelOf(String role) => switch (role.trim().toLowerCase()) {
        'sitter' => 'pm667_action_sitter'.tr,
        'walker' => 'pm667_action_walker'.tr,
        _ => 'pm667_action_owner'.tr,
      };

  @override
  Widget build(BuildContext context) {
    final PawRole667 r = PawRole667.of(role);
    final bool provider = r != PawRole667.owner;
    final String label = labelOf(role);
    return PawTap667(
      key: ValueKey<String>(provider ? 'pawmap_action_requests' : 'pawmap_action_publish'),
      label: count > 0 ? '$label · $count' : label,
      onTap: onTap,
      onLongPress: onLongPress,
      child: Stack(clipBehavior: Clip.none, children: [
        Container(
          height: PawChromeLayout667.kPillH,
          constraints: BoxConstraints(maxWidth: maxWidth),
          padding: const EdgeInsets.symmetric(horizontal: 13),
          decoration: BoxDecoration(
            gradient: r.gradient,
            borderRadius: BorderRadius.circular(22),
            boxShadow: PawChrome667.shade(dark),
          ),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            const PawLineIcon667(PawLine667.megaphone, color: Colors.white, size: 18),
            const SizedBox(width: 6),
            Flexible(
              child: _fit(Text(label,
                  maxLines: 1,
                  textScaler: TextScaler.noScaling,
                  style: PawChrome667.text(false, 12.5,
                      weight: FontWeight.w700, color: Colors.white))),
            ),
          ]),
        ),
        if (count > 0) Positioned(right: -2, top: -7, child: PawCount667(count)),
      ]),
    );
  }
}

// ─── barre Direct ─────────────────────────────────────────────────────────

/// Ce que la barre Direct montre : un titre, une ligne, un bouton.
class PawDirectView667 {
  const PawDirectView667({
    required this.id,
    required this.title,
    required this.sub,
    this.action,
    this.color = PawChrome667.start,
    this.busy = false,
    this.live = false,
    this.centered = false,
  });

  /// 668 (Daniel, 18/12 : « Direct terminé, mieux le centrer ») — texte au milieu exact de la barre.
  final bool centered;

  /// Nom de l'état (clé du bouton, tests).
  final String id;
  final String title;
  final String sub;

  /// Texte du bouton ; null = pas de bouton.
  final String? action;
  final Color color;
  final bool busy;

  /// Point vert devant la ligne : quelque chose est en direct.
  final bool live;
}

class PawMapDirectBar667 extends StatelessWidget {
  const PawMapDirectBar667({
    super.key,
    required this.view,
    required this.dark,
    required this.height,
    required this.onBody,
    required this.onAction,
    this.onLongPress,
    this.avatar,
    this.buttonKey,
    this.buttonLeft = false,
  });

  final PawDirectView667 view;
  final bool dark;
  final double height;

  /// Appui sur le nom : la feuille « En direct » avec tous les choix.
  final VoidCallback onBody;
  final VoidCallback onAction;
  final VoidCallback? onLongPress;

  /// Photo de la personne suivie à la place de Rex.
  final Widget? avatar;
  final Key? buttonKey;

  /// Réglage « Balade rapide à gauche » (gauchers), gardé du Profil.
  final bool buttonLeft;

  @override
  Widget build(BuildContext context) {
    final bool narrow = MediaQuery.sizeOf(context).width <= 360;
    final Widget body = Expanded(
      child: PawTap667(
        key: const ValueKey<String>('pawmap_direct_body'),
        label: '${view.title}. ${view.sub}',
        onTap: onBody,
        onLongPress: onLongPress,
        child: SizedBox(
          height: height,
          child: Row(children: [
            SizedBox(
              width: narrow ? 34 : 42,
              height: 42,
              child: avatar ??
                  Image.asset(kRex667, fit: BoxFit.contain, excludeFromSemantics: true),
            ),
            SizedBox(width: narrow ? 6 : 9),
            Expanded(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _fit(Text(view.title,
                      key: const ValueKey<String>('pawmap_direct_title'),
                      maxLines: 1,
                      textScaler: TextScaler.noScaling,
                      style: PawChrome667.title(dark, 14, spacing: -0.2, height: 1.25))),
                  const SizedBox(height: 2),
                  Row(children: [
                    if (view.live) ...[
                      Container(
                        width: 7,
                        height: 7,
                        decoration: BoxDecoration(
                            color: dark ? const Color(0xFF4FDB98) : const Color(0xFF008F5C),
                            shape: BoxShape.circle),
                      ),
                      const SizedBox(width: 5),
                    ],
                    Expanded(
                      child: _fit(Text(view.sub,
                          maxLines: 1,
                          textScaler: TextScaler.noScaling,
                          style: PawChrome667.text(dark, 11.5,
                              weight: FontWeight.w600, color: PawChrome667.sub(dark)))),
                    ),
                  ]),
                ],
              ),
            ),
          ]),
        ),
      ),
    );

    final String? action = view.action;
    final Widget? button = action == null
        ? null
        : PawTap667(
            key: ValueKey<String>('pawmap_direct_action_${view.id}'),
            label: action,
            onTap: onAction,
            onLongPress: onLongPress,
            enabled: !view.busy,
            child: Container(
              key: buttonKey,
              height: 46,
              constraints: BoxConstraints(minWidth: 64, maxWidth: narrow ? 104 : 136),
              padding: EdgeInsets.symmetric(horizontal: narrow ? 10 : 14),
              decoration: BoxDecoration(
                  color: view.busy ? Color.lerp(view.color, Colors.white, 0.18) : view.color,
                  borderRadius: BorderRadius.circular(16)),
              child: Row(
                  mainAxisSize: MainAxisSize.min,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                if (view.busy) ...[
                  const SizedBox(
                      width: 14,
                      height: 14,
                      child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white)),
                  const SizedBox(width: 7),
                ],
                Flexible(
                  child: _fit(
                      Text(action,
                          maxLines: 1,
                          textScaler: TextScaler.noScaling,
                          style: PawChrome667.title(false, 13.5,
                              spacing: -0.1, color: Colors.white)),
                      Alignment.center),
                ),
              ]),
            ),
          );

    if (view.centered) {
      final Widget rex = PawTap667(
        label: view.title,
        onTap: onBody,
        child: SizedBox(
          width: narrow ? 34 : 42,
          height: height,
          child: avatar ??
              Image.asset(kRex667, fit: BoxFit.contain, excludeFromSemantics: true),
        ),
      );
      final Widget trailing = button ?? const SizedBox.shrink();
      return Container(
        key: const ValueKey<String>('pawmap_direct_bar'),
        height: height,
        padding: const EdgeInsets.symmetric(horizontal: 9),
        decoration: BoxDecoration(
          color: PawChrome667.paper(dark),
          borderRadius: BorderRadius.circular(22),
          boxShadow: PawChrome667.shade(dark),
        ),
        // NavigationToolbar : milieu exact tant que la place le permet, sinon décalé, jamais coupé.
        child: NavigationToolbar(
          middleSpacing: 8,
          leading: Center(widthFactor: 1, child: buttonLeft ? trailing : rex),
          trailing: Center(widthFactor: 1, child: buttonLeft ? rex : trailing),
          middle: PawTap667(
            key: const ValueKey<String>('pawmap_direct_body'),
            label: '${view.title}. ${view.sub}',
            onTap: onBody,
            onLongPress: onLongPress,
            child: SizedBox(
              height: height,
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                mainAxisSize: MainAxisSize.min,
                children: [
                  _fit(Text(view.title,
                      key: const ValueKey<String>('pawmap_direct_title'),
                      maxLines: 1,
                      textScaler: TextScaler.noScaling,
                      style: PawChrome667.title(dark, 14, spacing: -0.2, height: 1.25)), Alignment.center),
                  const SizedBox(height: 2),
                  _fit(Text(view.sub,
                      maxLines: 1,
                      textScaler: TextScaler.noScaling,
                      style: PawChrome667.text(dark, 11.5,
                          weight: FontWeight.w600, color: PawChrome667.sub(dark))), Alignment.center),
                ],
              ),
            ),
          ),
        ),
      );
    }

    return Container(
      key: const ValueKey<String>('pawmap_direct_bar'),
      height: height,
      padding: const EdgeInsets.symmetric(horizontal: 9),
      decoration: BoxDecoration(
        color: PawChrome667.paper(dark),
        borderRadius: BorderRadius.circular(22),
        boxShadow: PawChrome667.shade(dark),
      ),
      child: Row(children: [
        if (button != null && buttonLeft) ...[button, const SizedBox(width: 9)],
        body,
        if (button != null && !buttonLeft) ...[const SizedBox(width: 8), button],
      ]),
    );
  }
}

// ─── pièces des feuilles ──────────────────────────────────────────────────

/// Titre d'une feuille (Poppins 21) avec retour facultatif et croix de 44.
class PawSheetHead667 extends StatelessWidget {
  const PawSheetHead667(
      {super.key,
      required this.title,
      this.onBack,
      this.onClose,
      this.closeKey = 'sheet667_close'});
  final String closeKey;
  final String title;
  final VoidCallback? onBack;
  final VoidCallback? onClose;

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    Widget round(String key, String d, String label, VoidCallback onTap) => PawTap667(
          key: ValueKey<String>(key),
          label: label,
          onTap: onTap,
          child: SizedBox(
            width: 44,
            height: 44,
            child: Center(
              child: Container(
                width: 36,
                height: 36,
                alignment: Alignment.center,
                decoration:
                    BoxDecoration(color: PawChrome667.tile(dark), shape: BoxShape.circle),
                child: PawLineIcon667(d, color: PawChrome667.ink(dark), size: 20),
              ),
            ),
          ),
        );
    return Row(children: [
      if (onBack != null) ...[
        round('sheet667_back', PawLine667.chevronLeft, 'pm667_back'.tr, onBack!),
        const SizedBox(width: 2),
      ],
      Expanded(
        child: Semantics(
          header: true,
          child: Text(title,
              maxLines: 2, style: PawChrome667.title(dark, 20, spacing: -0.6, height: 1.2)),
        ),
      ),
      round(closeKey, PawLine667.close, 'live0912_close'.tr,
          onClose ?? () => Navigator.of(context).maybePop()),
    ]);
  }
}

/// Carte blanche au liseré crème (rayon 22).
class PawCard667 extends StatelessWidget {
  const PawCard667(
      {super.key, required this.child, this.padding = const EdgeInsets.all(15), this.border});
  final Widget child;
  final EdgeInsets padding;
  final Color? border;

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    return Container(
      width: double.infinity,
      padding: padding,
      decoration: BoxDecoration(
        color: PawChrome667.tile(dark),
        borderRadius: BorderRadius.circular(22),
        border: Border.all(
            color: border ?? PawChrome667.line(dark), width: border == null ? 1 : 2),
      ),
      child: child,
    );
  }
}

/// Case d'icône teintée.
class PawIconTile667 extends StatelessWidget {
  const PawIconTile667(this.icon, this.tone, {super.key, this.size = 37});
  final String icon;
  final PawTone667 tone;
  final double size;

  @override
  Widget build(BuildContext context) {
    final (fg, bg) = PawChrome667.tone(tone, PawMapTheme.isDark(context));
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(size * 0.35)),
      child: PawLineIcon667(icon, color: fg, size: size * 0.55),
    );
  }
}

/// Ligne touchable : case d'icône, nom, précision, chevron.
class PawRow667 extends StatelessWidget {
  const PawRow667({
    super.key,
    required this.icon,
    required this.tone,
    required this.title,
    required this.onTap,
    this.sub = '',
    this.chosen = false,
    this.trailing,
  });

  final String icon;
  final PawTone667 tone;
  final String title;
  final String sub;
  final VoidCallback? onTap;
  final bool chosen;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    return PawTap667(
      label: sub.isEmpty ? title : '$title. $sub',
      selected: chosen,
      onTap: onTap,
      child: PawCard667(
        padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 11),
        border: chosen ? PawChrome667.tone(tone, dark).$1 : null,
        child: Row(children: [
          PawIconTile667(icon, tone),
          const SizedBox(width: 10),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Flexible(
                  child: Text(title,
                      style: PawChrome667.text(dark, 13.5, weight: FontWeight.w700)),
                ),
                if (chosen) ...[
                  const SizedBox(width: 5),
                  PawLineIcon667(PawLine667.check,
                      color: PawChrome667.tone(tone, dark).$1, size: 15, stroke: 3),
                ],
              ]),
              if (sub.isNotEmpty) ...[
                const SizedBox(height: 3),
                Text(sub,
                    style: PawChrome667.text(dark, 12,
                        color: PawChrome667.sub(dark), height: 1.3)),
              ],
            ]),
          ),
          const SizedBox(width: 6),
          trailing ??
              PawLineIcon667(PawLine667.chevronRight,
                  color: PawChrome667.sub(dark), size: 17),
        ]),
      ),
    );
  }
}

/// Pastille d'état « • En direct · 11 min ».
class PawFlag667 extends StatelessWidget {
  const PawFlag667(this.text, this.tone, {super.key});
  final String text;
  final PawTone667 tone;

  @override
  Widget build(BuildContext context) {
    final (fg, bg) = PawChrome667.tone(tone, PawMapTheme.isDark(context));
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(30)),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        Container(
            width: 7, height: 7, decoration: BoxDecoration(color: fg, shape: BoxShape.circle)),
        const SizedBox(width: 6),
        Flexible(
          child: Text(text,
              style: PawChrome667.title(false, 12, color: fg, spacing: -0.1, height: 1.25)),
        ),
      ]),
    );
  }
}

/// Encart « à savoir » (signal perdu, arrêt proche).
class PawWarn667 extends StatelessWidget {
  const PawWarn667(this.text, {super.key});
  final String text;

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    return Semantics(
      liveRegion: true,
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
        decoration: BoxDecoration(
          color: dark ? const Color(0xFF64420A) : const Color(0xFFFFF0C7),
          borderRadius: BorderRadius.circular(15),
        ),
        child: Text(text,
            style: PawChrome667.text(dark, 13,
                weight: FontWeight.w600,
                height: 1.4,
                color: dark ? const Color(0xFFFFE3A3) : const Color(0xFF764113))),
      ),
    );
  }
}

/// Bouton plein d'une feuille (48 pt) : symbole + mot, jamais coupé.
class PawAct667 extends StatelessWidget {
  const PawAct667({
    super.key,
    required this.label,
    required this.color,
    required this.onTap,
    this.icon,
    this.loading = false,
    this.outlined = false,
  });

  final String label;
  final Color color;
  final String? icon;
  final VoidCallback? onTap;
  final bool loading;

  /// Action secondaire : fond de carte, liseré, texte à l'encre.
  final bool outlined;

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    final Color fg = outlined ? PawChrome667.ink(dark) : Colors.white;
    return PawTap667(
      label: label,
      onTap: onTap,
      enabled: !loading,
      child: Container(
        constraints: const BoxConstraints(minHeight: 48),
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: outlined
              ? PawChrome667.tile(dark)
              : (loading ? Color.lerp(color, Colors.white, 0.28) : color),
          borderRadius: BorderRadius.circular(15),
          border: outlined ? Border.all(color: PawChrome667.line(dark)) : null,
        ),
        child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          if (loading) ...[
            SizedBox(
                width: 18,
                height: 18,
                child: CircularProgressIndicator(strokeWidth: 2.4, color: fg)),
            const SizedBox(width: 9),
          ] else if (icon != null) ...[
            PawLineIcon667(icon!, color: fg, size: 20),
            const SizedBox(width: 8),
          ],
          Flexible(
            child: Text(label,
                textAlign: TextAlign.center,
                style: PawChrome667.title(false, 14, color: fg, spacing: -0.2, height: 1.25)),
          ),
        ]),
      ),
    );
  }
}

/// Bandeau coloré avec Rex (PawSpots en or, aide à la couleur du rôle).
class PawHero667 extends StatelessWidget {
  const PawHero667({
    super.key,
    required this.title,
    required this.sub,
    required this.ink,
    this.color,
    this.gradient,
    this.image = kRexMap667,
  });

  final String title;
  final String sub;
  final Color ink;
  final Color? color;
  final Gradient? gradient;
  final String image;

  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        padding: const EdgeInsets.fromLTRB(17, 12, 10, 12),
        decoration: BoxDecoration(
            color: color, gradient: gradient, borderRadius: BorderRadius.circular(21)),
        child: Row(children: [
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title,
                  style:
                      PawChrome667.title(false, 18, color: ink, spacing: -0.4, height: 1.15)),
              if (sub.isNotEmpty) ...[
                const SizedBox(height: 5),
                Text(sub,
                    style: PawChrome667.text(false, 13,
                        color: ink, weight: FontWeight.w700, height: 1.35)),
              ],
            ]),
          ),
          const SizedBox(width: 8),
          Image.asset(image, width: 76, height: 76, excludeFromSemantics: true),
        ]),
      );
}

/// Interrupteur d'une famille (« Ce que je vois ») : case, nom, interrupteur.
class PawSwitchRow667 extends StatelessWidget {
  const PawSwitchRow667({
    super.key,
    required this.icon,
    required this.tone,
    required this.title,
    required this.on,
    required this.onTap,
    this.last = false,
  });

  final String icon;
  final PawTone667 tone;
  final String title;
  final bool on;
  final VoidCallback onTap;
  final bool last;

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    return PawTap667(
      label: title,
      toggled: on,
      onTap: onTap,
      child: Container(
        constraints: const BoxConstraints(minHeight: 50),
        padding: const EdgeInsets.symmetric(vertical: 6),
        decoration: BoxDecoration(
          border: last
              ? null
              : Border(bottom: BorderSide(color: PawChrome667.line(dark))),
        ),
        child: Row(children: [
          PawIconTile667(icon, tone, size: 34),
          const SizedBox(width: 11),
          Expanded(
              child: Text(title,
                  style: PawChrome667.text(dark, 14, weight: FontWeight.w700))),
          const SizedBox(width: 8),
          _SwitchFace667(on: on),
        ]),
      ),
    );
  }
}

class _SwitchFace667 extends StatelessWidget {
  const _SwitchFace667({required this.on});
  final bool on;

  @override
  Widget build(BuildContext context) {
    final bool still = MediaQuery.maybeOf(context)?.disableAnimations ?? false;
    return AnimatedContainer(
      duration: still ? Duration.zero : const Duration(milliseconds: 160),
      width: 44,
      height: 26,
      padding: const EdgeInsets.all(3),
      alignment: on ? Alignment.centerRight : Alignment.centerLeft,
      decoration: BoxDecoration(
        color: on ? const Color(0xFF00815A) : const Color(0xFFB9805F),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Container(
        width: 20,
        height: 20,
        alignment: Alignment.center,
        decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle),
        // Jamais la couleur seule : une coche quand c'est affiché.
        child: on
            ? const PawLineIcon667(PawLine667.check,
                color: Color(0xFF00815A), size: 12, stroke: 3.4)
            : null,
      ),
    );
  }
}

/// Interrupteur seul (cible 48 × 44).
class PawSwitch667 extends StatelessWidget {
  const PawSwitch667(
      {super.key, required this.on, required this.label, required this.onTap});
  final bool on;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => PawTap667(
        label: label,
        toggled: on,
        onTap: onTap,
        child: SizedBox(
            width: 48, height: 44, child: Center(child: _SwitchFace667(on: on))),
      );
}

// ─── « ••• » : tous les outils d'un côté ──────────────────────────────────

class PawMapToolsSheet667 extends StatelessWidget {
  const PawMapToolsSheet667({
    super.key,
    required this.title,
    required this.items,
    required this.role,
    required this.onCustomize,
    this.header,
    this.footer = const <Widget>[],
  });

  final String title;
  final List<PawBarItem667> items;
  final String role;
  final VoidCallback? onCustomize;

  /// Bandeau au-dessus de la grille (PawSpots).
  final Widget? header;
  final List<Widget> footer;

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          PawSheetHead667(title: title),
          const SizedBox(height: 8),
          if (header != null) ...[header!, const SizedBox(height: 12)],
          LayoutBuilder(builder: (context, c) {
            final int cols = c.maxWidth >= 520 ? 3 : 2;
            const double gap = 9;
            final double w = (c.maxWidth - gap * (cols - 1)) / cols;
            final rows = <Widget>[];
            for (var i = 0; i < items.length; i += cols) {
              rows.add(Padding(
                padding: EdgeInsets.only(top: i == 0 ? 0 : gap),
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  for (var j = i; j < math.min(i + cols, items.length); j++) ...[
                    if (j > i) const SizedBox(width: gap),
                    SizedBox(width: w, child: _tile(context, items[j], dark)),
                  ],
                ]),
              ));
            }
            return Column(children: rows);
          }),
          ...footer,
          if (onCustomize != null) ...[
            const SizedBox(height: 12),
            PawAct667(
              key: const ValueKey<String>('tools667_customize'),
              label: 'pm667_customize_bar'.tr,
              color: PawRole667.of(role).main,
              onTap: onCustomize,
            ),
          ],
        ],
      ),
    );
  }

  Widget _tile(BuildContext context, PawBarItem667 it, bool dark) => PawTap667(
        key: ValueKey<String>('tool667_${it.id}'),
        label: it.sub.isEmpty ? it.label : '${it.label}. ${it.sub}',
        onTap: it.onTap,
        onLongPress: it.onLongPress,
        selected: it.active,
        child: Container(
          constraints: const BoxConstraints(minHeight: 96),
          padding: const EdgeInsets.all(11),
          decoration: BoxDecoration(
            color: PawChrome667.tile(dark),
            borderRadius: BorderRadius.circular(17),
            border: Border.all(
                color: it.active
                    ? PawChrome667.tone(it.tone, dark).$1
                    : PawChrome667.line(dark),
                width: it.active ? 2 : 1),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(children: [
                PawIconTile667(it.icon, it.tone, size: 33),
                const Spacer(),
                if (it.badge != null) it.badge!,
              ]),
              const SizedBox(height: 6),
              Text(it.label,
                  maxLines: 2,
                  style: PawChrome667.title(dark, 13, spacing: -0.2, height: 1.25)),
              if (it.sub.isNotEmpty) ...[
                const SizedBox(height: 2),
                Text(it.sub,
                    maxLines: 2,
                    style: PawChrome667.text(dark, 11.5,
                        color: PawChrome667.sub(dark), height: 1.3)),
              ],
            ],
          ),
        ),
      );
}
