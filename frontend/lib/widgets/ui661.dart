// 661 — KIT DE FINITION (PAM, 10/12/2026 — Daniel : « sois plus raffiné dans
// le design, applique-toi »). Base commune des écrans du lot 661 :
// récapitulatif « Payer », feuille des candidats, lire une demande / postuler,
// accueil propriétaire, Mes candidatures, Mes comptes bancaires.
//
// Règles (PROMPT_DANIEL_BUILD_661 §3) :
//   · 667 (maquettes « accueils v2 » validées par Daniel, 15/12) — cartes très
//     rondes SANS contour, à ombre douce teintée ; bouton principal en pilule,
//     dégradé 135° du rôle ; bouton secondaire en pilule de la teinte pâle du
//     rôle. Les valeurs viennent de `utils/design667.dart`, un seul endroit ;
//   · UNE couleur d'accent par écran : celle du profil (propriétaire rouge
//     #C92A12, gardien bleu #2563EB, promeneur vert #16A34A) ;
//   · le TOTAL est anthracite gras, jamais rouge (le rouge se lit « erreur ») ;
//   · « À faire » = jaune doux ; les autres états restent neutres tant que la
//     palette des événements n'est pas validée par Daniel ;
//   · grille de 8, marges latérales 20, zones d'appui ≥ 44, libellés jamais
//     coupés (texte ×1,5, iPhone SE), thème sombre soigné.
//
// « Zéro gris » (NORME_DESIGN) : tous les neutres ci-dessous sont des tons
// CHAUDS (teinte 20°–40°), jamais des gris froids.
//
// HABILLAGE SEULEMENT : aucun widget de ce fichier ne porte de logique ; les
// clés de test restent posées par les écrans.

import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';

import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/widgets/app_text.dart' show cjkFontFallback;
import 'package:hopetsit/widgets/paw_pattern_background.dart';
import 'package:hopetsit/widgets/one_line657.dart';

/// Jetons du kit (couleurs, espacements, rayons).
class U661 {
  U661._();

  // ── Espacements (grille de 8) ───────────────────────────────────────────
  static const double s0 = 4;
  static const double s1 = 8;
  static const double s2 = 16;
  static const double s3 = 24;
  static const double s4 = 32;

  /// Marge latérale des écrans.
  static const double gutter = 20;

  // ── Rayons ──────────────────────────────────────────────────────────────
  static const double rCard = D667.rCard;
  static const double rButton = 29; // pilule
  static const double rChip = D667.rIcon;

  // ── Hauteurs ────────────────────────────────────────────────────────────
  static const double hPrimary = D667.hPrimary;
  static const double hSecondary = 48;
  static const double hTap = 44;

  // ── Couleurs (clair / sombre) ───────────────────────────────────────────
  // 661 (2e passe, Daniel 11/12 : « pas de fond blanc », « garde les mêmes
  // motifs », « premium chill ») — base chaude, légèrement teintée du profil
  // (jamais blanche), le motif de pattes par-dessus ([Backdrop661]) ; cartes
  // en blanc cassé posées dessus.
  //
  // 662 (Daniel 11/12 : « la règle de aucun gris n'est pas respectée ») —
  // plus AUCUN neutre gris-beige : chaque ton ci-dessous a une saturation
  // HSL ≥ 25 % (teinte 10°–25°, brun chaud / pêche), clair comme sombre.
  // Les variantes teintées du PROFIL sont dans [lineFor], [quietFor],
  // [softFor] (couleur du profil à faible dose).
  static const Color ivory = AppColors.cream;
  static const Color ivoryDark = Color(0xFF210702);
  static const Color surfaceLight = Color(0xFFFFFAF1);
  static const Color surfaceDark = Color(0xFF261A16);
  static const Color lineLight = Color(0xFFFCDCCA);
  static const Color lineDark = Color(0xFF4A332B);
  static const Color inkLight = Color(0xFF210702);
  static const Color inkDark = Color(0xFFFFEDE1); // 662 — encre claire teintée (plus de sable)
  static const Color softLight = Color(0xFF602E1B);
  static const Color softDark = Color(0xFFE6C0AD);
  static const Color mutedLight = Color(0xFF8C5640);
  static const Color mutedDark = Color(0xFFC1927D);

  /// Fond d'une pastille / puce au repos (pêche très pâle, jamais gris).
  static const Color quietLight = Color(0xFFFFEADB);
  static const Color quietDark = Color(0xFF3A2622);

  /// « À faire » : jaune doux.
  static const Color todoBgLight = Color(0xFFFFEDCA);
  static const Color todoFgLight = Color(0xFF7A5200);
  static const Color todoBgDark = Color(0xFF3A2E12);
  static const Color todoFgDark = Color(0xFFFFC869);

  static bool dark(BuildContext c) => Theme.of(c).brightness == Brightness.dark;

  /// 662 — couleur du profil retenue par le dernier fond posé ([bg] /
  /// [Backdrop661], construits AVANT leur contenu). Les neutres ci-dessous en
  /// sont teintés sans relire le stockage à chaque appel. Défaut : propriétaire.
  static Color _role = AppColors.primaryColor;

  /// La couleur du profil courant telle que le kit la voit.
  static Color get roleTint => _role;

  /// Fond d'écran (Daniel 11/12 : « la couleur gris est interdite ») :
  /// la couleur du profil NETTEMENT présente — orange très pâle, bleu très
  /// pâle, vert très pâle ; jamais sable ni beige. Sert aussi aux barres du
  /// haut et du bas et au fond des feuilles : jamais d'aplat blanc.
  static Color bg(BuildContext c, {Color? accent}) {
    final Color a = accent ?? AppColors.activeRoleAccent();
    _role = a;
    if (Scope667.on(c)) return D667.page(c);
    return dark(c)
        ? Color.lerp(const Color(0xFF210702), a, 0.15)!
        : AppColors.pageFor(a);
  }

  /// Opacité du motif de pattes : discret et régulier, jamais criard.
  static double patternOpacity(BuildContext c) => dark(c) ? 0.07 : 0.065;

  /// Surface d'une carte / d'une feuille : crème (clair), brun profond
  /// (sombre) — posée sur le fond teinté du profil.
  /// 662 (Daniel 11/12 : « aucun gris ») — teintée du PROFIL : crème bleu /
  /// vert / orange très pâle en clair, encre foncée du profil en sombre (le
  /// brun unique ressortait au milieu des écrans bleus et verts).
  static Color surface(BuildContext c) => Scope667.on(c)
      ? D667.card(c) // 667 — crème, les 3 rôles
      : dark(c)
      ? Color.lerp(const Color(0xFF210702), _role, 0.20)!
      // ZOE phase 5 : la crème (jaune) + 6 % de bleu donnait un gris neutre
      // (242,242,245) chez le gardien. On part du BLANC : blanc rosé / bleuté /
      // vert d'eau, jamais neutre.
      : AppColors.cardFor(_role);

  /// Filet 1 px et séparateurs : la couleur du profil à faible dose.
  static Color line(BuildContext c) => lineFor(c, _role);

  /// Texte principal (encre brun très foncé).
  static Color ink(BuildContext c) => dark(c) ? inkDark : inkLight;

  /// Texte secondaire : encre teintée du profil (bleu nuit, vert sapin,
  /// bordeaux), jamais gris.
  static Color soft(BuildContext c) => softFor(c, _role);

  /// Légendes, icônes discrètes : la couleur du profil assourdie.
  static Color muted(BuildContext c) => Scope667.on(c)
      ? D667.soft(c)
      : dark(c)
      ? Color.lerp(_role, inkDark, 0.35)!
      : Color.lerp(_role, inkLight, 0.35)!;

  /// Fond de pastille / puce au repos : la couleur du profil très pâle.
  static Color quiet(BuildContext c) => quietFor(c, _role);

  /// 662 — filet teinté de [accent].
  static Color lineFor(BuildContext c, Color accent) => Scope667.on(c)
      ? D667.line(c, accent)
      : dark(c)
      ? Color.lerp(surfaceDark, accent, 0.42)!
      : AppColors.wash(accent, 0.28);

  /// 662 — fond de pastille / encart teinté de [accent] (très pâle, opaque).
  static Color quietFor(BuildContext c, Color accent) => Scope667.on(c)
      ? D667.tint(c, accent)
      : dark(c)
      ? Color.lerp(surfaceDark, accent, 0.28)!
      : AppColors.wash(accent, 0.15);

  /// 662 — texte secondaire teinté de [accent].
  static Color softFor(BuildContext c, Color accent) => Scope667.on(c)
      ? D667.soft(c)
      : dark(c)
      ? Color.lerp(accent, inkDark, 0.55)!
      : Color.lerp(accent, inkLight, 0.60)!;

  /// 662 — l'accent foncé (texte d'une pastille pâle, libellé secondaire).
  static Color accentDeep(BuildContext c, Color accent) => Scope667.on(c)
      ? D667.onTint(c, accent)
      : dark(c)
      ? Color.lerp(accent, Colors.white, 0.45)!
      : Color.lerp(accent, Colors.black, 0.28)!;

  /// L'accent du profil lisible en texte sur la surface (éclairci en sombre).
  /// 664 — couleur de lien lisible (contraste ≥ 4,5 sur la surface sombre). Clair : couleur inchangée.
  static Color linkOn664(BuildContext c, Color color) {
    if (!dark(c)) return color;
    final double bg = surface(c).computeLuminance();
    Color out = color;
    for (double t = 0.1; t <= 0.8; t += 0.1) {
      final double l = out.computeLuminance();
      if ((math.max(l, bg) + 0.05) / (math.min(l, bg) + 0.05) >= 4.5) return out;
      out = Color.lerp(color, Colors.white, t)!;
    }
    return out;
  }

  static Color accentText(BuildContext c, Color accent) =>
      dark(c) ? Color.lerp(accent, Colors.white, 0.38)! : AppColors.textFor(accent);

  /// Teinte légère de l'accent (puce sélectionnée, encart).
  static Color accentTint(BuildContext c, Color accent) =>
      AppColors.softTint(accent, dark(c) ? 0.20 : 0.12);

  /// Filet de l'accent (puce sélectionnée).
  static Color accentLine(BuildContext c, Color accent) =>
      accent.withValues(alpha: dark(c) ? 0.55 : 0.40);

  /// Bouton désactivé : la couleur du rôle PÂLE et pleine (jamais grise).
  static Color disabledBg(BuildContext c, Color accent) => dark(c)
      ? Color.lerp(surfaceDark, accent, 0.28)!
      : AppColors.wash(accent, 0.20);
  static Color disabledFg(BuildContext c, Color accent) => dark(c)
      ? Color.lerp(accent, Colors.white, 0.55)!
      : Color.lerp(accent, Colors.black, 0.35)!;

  /// 661 (2e passe) — encart « confirmé » : rose très doux, jamais saturé.
  static Color confirmBg(BuildContext c) =>
      dark(c) ? const Color(0xFF3A1F1A) : const Color(0xFFFFEEE2);
  static Color confirmFg(BuildContext c) =>
      dark(c) ? const Color(0xFFFFC39F) : const Color(0xFFA82E06);

  /// 661 (2e passe) — thème des sélecteurs Material (calendrier, heure) :
  /// surface claire, aucun voile rose (Material 3 teinte sinon la surface
  /// avec la couleur primaire), l'accent seulement sur le jour choisi.
  static ThemeData pickerTheme(BuildContext c, Color accent) {
    final ThemeData base = Theme.of(c);
    final bool d = dark(c);
    final Color s = surface(c);
    final TextStyle head = GoogleFonts.poppins(
        fontSize: 26, fontWeight: FontWeight.w600, color: ink(c), letterSpacing: -0.3);
    final TextStyle small = GoogleFonts.inter(fontSize: 14, fontWeight: FontWeight.w500, color: soft(c));
    return base.copyWith(
      colorScheme: base.colorScheme.copyWith(
        primary: accent,
        onPrimary: Colors.white,
        surface: s,
        onSurface: ink(c),
        onSurfaceVariant: soft(c),
        surfaceTint: Colors.transparent,
        surfaceContainerHigh: s,
        surfaceContainerHighest: quiet(c),
        outline: line(c),
        outlineVariant: line(c),
        secondaryContainer: accentTint(c, accent),
        onSecondaryContainer: accentText(c, accent),
      ),
      dialogTheme: base.dialogTheme.copyWith(backgroundColor: s, surfaceTintColor: Colors.transparent),
      datePickerTheme: DatePickerThemeData(
        backgroundColor: s,
        surfaceTintColor: Colors.transparent,
        elevation: d ? 0 : 6,
        shadowColor: const Color(0x333C140A),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        headerBackgroundColor: s,
        headerForegroundColor: ink(c),
        headerHeadlineStyle: head,
        headerHelpStyle: small,
        dividerColor: line(c),
        weekdayStyle: GoogleFonts.inter(fontSize: 12.5, fontWeight: FontWeight.w600, color: muted(c)),
        dayStyle: GoogleFonts.inter(fontSize: 15, fontWeight: FontWeight.w500),
        yearStyle: GoogleFonts.inter(fontSize: 15, fontWeight: FontWeight.w500),
        dayForegroundColor: WidgetStateProperty.resolveWith((Set<WidgetState> st) {
          if (st.contains(WidgetState.selected)) return Colors.white;
          if (st.contains(WidgetState.disabled)) return muted(c).withValues(alpha: 0.55);
          return ink(c);
        }),
        dayBackgroundColor: WidgetStateProperty.resolveWith((Set<WidgetState> st) =>
            st.contains(WidgetState.selected) ? accent : Colors.transparent),
        dayOverlayColor: WidgetStatePropertyAll<Color>(accentTint(c, accent)),
        todayForegroundColor: WidgetStateProperty.resolveWith((Set<WidgetState> st) =>
            st.contains(WidgetState.selected) ? Colors.white : accentText(c, accent)),
        todayBackgroundColor: WidgetStateProperty.resolveWith((Set<WidgetState> st) =>
            st.contains(WidgetState.selected) ? accent : Colors.transparent),
        todayBorder: BorderSide(color: accentLine(c, accent)),
        // 667 — « décembre 2026 » et ses flèches : l'encre du profil, jamais grise.
        subHeaderForegroundColor: ink(c),
        toggleButtonTextStyle: GoogleFonts.inter(fontSize: 15, fontWeight: FontWeight.w700),
        yearForegroundColor: WidgetStateProperty.resolveWith((Set<WidgetState> st) =>
            st.contains(WidgetState.selected) ? Colors.white : ink(c)),
        yearBackgroundColor: WidgetStateProperty.resolveWith((Set<WidgetState> st) =>
            st.contains(WidgetState.selected) ? accent : Colors.transparent),
        cancelButtonStyle: TextButton.styleFrom(
          foregroundColor: soft(c),
          textStyle: GoogleFonts.inter(fontSize: 15, fontWeight: FontWeight.w600),
        ),
        confirmButtonStyle: TextButton.styleFrom(
          foregroundColor: accentText(c, accent),
          textStyle: GoogleFonts.inter(fontSize: 15, fontWeight: FontWeight.w700),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(foregroundColor: accentText(c, accent)),
      ),
    );
  }
}

/// Échelle typographique FIXE du lot 661 (4 niveaux + chiffres).
class T661 {
  T661._();

  static TextStyle _inter(double size, FontWeight w, Color c, {double h = 1.4}) =>
      GoogleFonts.inter(fontSize: size, fontWeight: w, color: c, height: h)
          .copyWith(fontFamilyFallback: cjkFontFallback);

  /// Titre d'écran (Poppins 22 / 600).
  static TextStyle screenTitle(BuildContext c) => GoogleFonts.poppins(
        fontSize: 22,
        fontWeight: FontWeight.w700,
        height: 1.25,
        letterSpacing: -0.3,
        color: U661.ink(c),
      ).copyWith(fontFamilyFallback: cjkFontFallback);

  /// Titre de carte (Poppins 17 / 600).
  static TextStyle cardTitle(BuildContext c) => GoogleFonts.poppins(
        fontSize: 17,
        fontWeight: FontWeight.w700,
        height: 1.3,
        letterSpacing: -0.1,
        color: U661.ink(c),
      ).copyWith(fontFamilyFallback: cjkFontFallback);

  /// Corps (Inter 15 / 400).
  static TextStyle body(BuildContext c, {Color? color}) =>
      _inter(15, FontWeight.w400, color ?? U661.ink(c));

  /// Corps appuyé (Inter 15 / 600).
  static TextStyle bodyStrong(BuildContext c, {Color? color}) =>
      _inter(15, FontWeight.w600, color ?? U661.ink(c));

  /// Corps secondaire (Inter 14 / 400, gris chaud).
  static TextStyle secondary(BuildContext c) =>
      _inter(14, FontWeight.w400, U661.soft(c));

  /// Légende (Inter 13 / 400).
  static TextStyle caption(BuildContext c, {Color? color}) =>
      _inter(13, FontWeight.w400, color ?? U661.soft(c), h: 1.35);

  /// Libellé de bouton (Inter 16 / 600).
  static TextStyle button(Color color) =>
      _inter(16, FontWeight.w600, color, h: 1.2);

  /// 667 — libellé du bouton principal (Poppins 600).
  static TextStyle action(Color color, double size) => GoogleFonts.poppins(
        fontSize: size,
        fontWeight: FontWeight.w600,
        height: 1.2,
        color: color,
      ).copyWith(fontFamilyFallback: cjkFontFallback);

  /// 667 — titre Poppins des cartes et sections ([size] : 23 carte « À faire »,
  /// 21 section, 18 carte, 17 rappel).
  static TextStyle title(BuildContext c, double size, {Color? color, FontWeight weight = FontWeight.w700}) =>
      GoogleFonts.poppins(
        fontSize: size,
        fontWeight: weight,
        height: 1.26,
        letterSpacing: -0.2,
        color: color ?? U661.ink(c),
      ).copyWith(fontFamilyFallback: cjkFontFallback);

  /// Montant : chiffres alignés.
  static TextStyle amount(BuildContext c, {bool total = false, Color? color}) =>
      _inter(total ? 20 : 15, total ? FontWeight.w700 : FontWeight.w500,
              color ?? U661.ink(c), h: 1.2)
          .copyWith(
        fontFeatures: const <FontFeature>[FontFeature.tabularFigures()],
        letterSpacing: total ? -0.2 : 0,
      );
}

/// Carte : rayon 26, SANS contour, ombre douce teintée du profil (667).
/// [borderColor] : seulement quand le contour veut dire quelque chose (« un
/// prix t'attend »). [onTap] facultatif.
class Card661u extends StatelessWidget {
  const Card661u({
    super.key,
    required this.child,
    this.onTap,
    this.padding = const EdgeInsets.all(U661.s2),
    this.color,
    this.borderColor,
    this.radius = U661.rCard,
    this.accent,
    this.main = false,
  });
  final Widget child;
  final VoidCallback? onTap;
  final EdgeInsetsGeometry padding;
  final Color? color;
  final Color? borderColor;
  final double radius;

  /// Teinte de l'ombre (défaut : le profil du fond posé).
  final Color? accent;

  /// Carte principale : ombre un peu plus large.
  final bool main;

  @override
  Widget build(BuildContext context) {
    final BorderRadius r = BorderRadius.circular(radius);
    final Widget box = Container(
      width: double.infinity,
      padding: padding,
      decoration: borderColor == null
          ? null
          : BoxDecoration(
              borderRadius: r,
              border: Border.all(color: borderColor!, width: 1.6),
            ),
      child: child,
    );
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: r,
        boxShadow: D667.cardShadow(context, accent ?? U661.roleTint, main: main),
      ),
      child: Material(
        color: color ?? U661.surface(context),
        borderRadius: r,
        clipBehavior: Clip.antiAlias,
        child: onTap == null
            ? box
            : InkWell(
                onTap: onTap,
                splashColor: U661.line(context).withValues(alpha: 0.5),
                highlightColor: U661.line(context).withValues(alpha: 0.35),
                child: box,
              ),
      ),
    );
  }
}

/// Séparateur fin (1 px, ton chaud).
class Divider661 extends StatelessWidget {
  const Divider661({super.key, this.vertical = U661.s1, this.indent = 0});
  final double vertical;
  final double indent;

  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.symmetric(vertical: vertical),
        child: Container(
          height: 1,
          margin: EdgeInsetsDirectional.only(start: indent),
          color: U661.line(context),
        ),
      );
}

/// Bouton principal (667) : pilule de 54, dégradé 135° du rôle, ombre douce
/// teintée, texte blanc Poppins. Une seule ligne, rétrécie si besoin.
/// Désactivé = couleur du rôle pâle (jamais gris). Chargement = petit rond
/// à côté du libellé, qui reste lisible.
class Primary661 extends StatefulWidget {
  const Primary661({
    super.key,
    required this.label,
    required this.accent,
    required this.onTap,
    this.icon,
    this.trailing,
    this.loading = false,
    this.height = U661.hPrimary,
    this.semanticsLabel,
    this.fontSize,
    this.twoLines = false,
  });
  final String label;
  final Color accent;
  final VoidCallback? onTap;

  /// 667 — libellé long (polonais, 320 pt) : rétrécit jusqu'à 78 % puis passe
  /// sur deux lignes (règle 657 des boutons « Publier… »), jamais coupé.
  final bool twoLines;
  final IconData? icon;

  /// Flèche après le libellé (cartes « À faire »).
  final IconData? trailing;

  /// Taille du libellé (défaut : 17, ou 15 sous 50 de haut).
  final double? fontSize;
  final bool loading;
  final double height;
  final String? semanticsLabel;

  @override
  State<Primary661> createState() => _Primary661State();
}

class _Primary661State extends State<Primary661> {
  bool _down = false;

  @override
  Widget build(BuildContext context) {
    final bool enabled = widget.onTap != null && !widget.loading;
    final bool pale = widget.onTap == null && !widget.loading;
    final Role667 role = D667.of(widget.accent);
    final Color fg = pale ? U661.disabledFg(context, widget.accent) : Colors.white;
    final double size = widget.fontSize ?? (widget.height < 50 ? 15 : 17);
    return Semantics(
      button: true,
      enabled: enabled,
      label: widget.semanticsLabel ?? widget.label,
      excludeSemantics: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTapDown: enabled ? (_) => setState(() => _down = true) : null,
        onTapCancel: enabled ? () => setState(() => _down = false) : null,
        onTapUp: enabled ? (_) => setState(() => _down = false) : null,
        onTap: enabled
            ? () {
                HapticFeedback.selectionClick();
                widget.onTap!();
              }
            : null,
        child: AnimatedScale(
          scale: _down ? 0.98 : 1,
          duration: const Duration(milliseconds: 120),
          curve: Curves.easeOut,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 160),
            constraints: BoxConstraints(minHeight: widget.height, minWidth: double.infinity),
            padding: EdgeInsets.symmetric(horizontal: U661.s2, vertical: widget.height < 50 ? 8 : 12),
            decoration: BoxDecoration(
              color: pale ? U661.disabledBg(context, widget.accent) : null,
              gradient: pale
                  ? null
                  : LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: _down
                          ? <Color>[role.main, Color.lerp(role.end, D667.inkLight, 0.10)!]
                          : <Color>[role.start, role.end],
                    ),
              borderRadius: BorderRadius.circular(U661.rButton),
              boxShadow: pale ? null : D667.buttonShadow(context, widget.accent),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: <Widget>[
                if (widget.loading) ...<Widget>[
                  SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2, color: fg),
                  ),
                  const SizedBox(width: 10),
                ] else if (widget.icon != null) ...<Widget>[
                  Icon(widget.icon, size: 19, color: fg),
                  const SizedBox(width: 8),
                ],
                // 662 (Daniel : « titres de boutons JAMAIS coupés ») — une
                // seule ligne ; un libellé long rétrécit légèrement au lieu
                // de passer à la ligne ou d'être coupé.
                Flexible(
                  child: widget.twoLines
                      ? OneLine657(
                          alignment: Alignment.center,
                          child: Text(
                            widget.label,
                            maxLines: 1,
                            softWrap: false,
                            textAlign: TextAlign.center,
                            style: T661.action(fg, size),
                          ),
                        )
                      : FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Text(
                            widget.label,
                            maxLines: 1,
                            softWrap: false,
                            textAlign: TextAlign.center,
                            style: T661.action(fg, size),
                          ),
                        ),
                ),
                if (widget.trailing != null && !widget.loading) ...<Widget>[
                  const SizedBox(width: 8),
                  Icon(widget.trailing, size: 20, color: fg),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Bouton secondaire (667) : pilule de la teinte pâle du rôle, texte dans le
/// foncé du rôle, sans contour.
class Secondary661 extends StatelessWidget {
  const Secondary661({
    super.key,
    required this.label,
    required this.onTap,
    this.icon,
    this.height = U661.hSecondary,
    this.color,
    this.loading = false,
    this.accent,
    this.background,
  });

  /// 662 — couleur du profil (fond pâle, texte) ; défaut : le profil actif.
  final Color? accent;

  /// 667 — fond (sur une zone déjà teintée : la crème de la carte).
  final Color? background;
  final String label;
  final VoidCallback? onTap;
  final IconData? icon;
  final double height;

  /// Petit rond à la place de l'icône (le libellé reste).
  final bool loading;

  /// Couleur du texte (défaut anthracite).
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final Color a = accent ?? AppColors.activeRoleAccent();
    final Color fg = color ?? D667.onTint(context, a);
    final BorderRadius r = BorderRadius.circular(U661.rButton);
    return Semantics(
      button: true,
      enabled: onTap != null,
      label: label,
      excludeSemantics: true,
      child: Material(
        color: background ?? D667.tint(context, a),
        borderRadius: r,
        child: InkWell(
          borderRadius: r,
          onTap: onTap,
          child: Container(
            constraints: BoxConstraints(minHeight: height, minWidth: double.infinity),
            padding: const EdgeInsets.symmetric(horizontal: U661.s2, vertical: 10),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: <Widget>[
                if (loading) ...<Widget>[
                  SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(strokeWidth: 2, color: fg),
                  ),
                  const SizedBox(width: 8),
                ] else if (icon != null) ...<Widget>[
                  Icon(icon, size: 18, color: fg),
                  const SizedBox(width: 8),
                ],
                // 662 — une seule ligne, rétrécie si besoin (jamais coupée).
                Flexible(
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text(
                      label,
                      maxLines: 1,
                      softWrap: false,
                      textAlign: TextAlign.center,
                      style: T661.button(fg).copyWith(fontSize: 15, fontWeight: FontWeight.w700),
                    ),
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

/// Lien discret (texte, zone d'appui ≥ 44).
class Link661 extends StatelessWidget {
  const Link661({
    super.key,
    required this.label,
    required this.onTap,
    this.color,
    this.icon,
    this.align = TextAlign.center,
  });
  final String label;
  final VoidCallback? onTap;
  final Color? color;
  final IconData? icon;
  final TextAlign align;

  @override
  Widget build(BuildContext context) {
    // 664 (Daniel, 13/12 : « les liens bleus sur fond sombre ») — en sombre, une couleur de profil trop foncée
    // est éclaircie jusqu'à être lisible ; une couleur déjà claire ne bouge pas.
    final Color fg = color == null ? U661.soft(context) : U661.linkOn664(context, color!);
    return Semantics(
      button: true,
      enabled: onTap != null,
      label: label,
      excludeSemantics: true,
      child: InkWell(
        borderRadius: BorderRadius.circular(10),
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: U661.hTap, minWidth: U661.hTap),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: U661.s1, vertical: 10),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                if (icon != null) ...<Widget>[
                  Icon(icon, size: 17, color: fg),
                  const SizedBox(width: 6),
                ],
                Flexible(
                  child: Text(
                    label,
                    textAlign: align,
                    style: GoogleFonts.inter(
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                      height: 1.3,
                      color: fg,
                    ).copyWith(fontFamilyFallback: cjkFontFallback),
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

/// Puce de choix : neutre au repos ; sélectionnée = teinte légère + filet +
/// texte de l'accent. Hauteur ≥ 44.
class Choice661 extends StatelessWidget {
  const Choice661({
    super.key,
    required this.label,
    required this.selected,
    required this.accent,
    required this.onTap,
    this.icon,
  });
  final String label;
  final bool selected;
  final Color accent;
  final VoidCallback? onTap;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final Color fg = selected ? U661.accentText(context, accent) : U661.ink(context);
    final BorderRadius r = BorderRadius.circular(U661.rChip);
    return Semantics(
      button: true,
      selected: selected,
      label: label,
      excludeSemantics: true,
      child: Material(
        color: selected ? U661.accentTint(context, accent) : U661.surface(context),
        borderRadius: r,
        child: InkWell(
          borderRadius: r,
          onTap: onTap,
          child: Container(
            constraints: const BoxConstraints(minHeight: U661.hTap),
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            decoration: BoxDecoration(
              borderRadius: r,
              border: Border.all(
                color: selected ? U661.accentLine(context, accent) : U661.line(context),
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                if (icon != null) ...<Widget>[
                  Icon(icon, size: 16, color: fg),
                  const SizedBox(width: 6),
                ],
                Flexible(
                  child: Text(
                    label,
                    textAlign: TextAlign.center,
                    style: GoogleFonts.inter(
                      fontSize: 14,
                      fontWeight: selected ? FontWeight.w600 : FontWeight.w500,
                      height: 1.2,
                      color: fg,
                    ).copyWith(fontFamilyFallback: cjkFontFallback),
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

/// Ligne de montant : libellé à gauche (secondaire), valeur à droite en
/// chiffres alignés. [total] : libellé et valeur anthracite gras.
class AmountRow661 extends StatelessWidget {
  const AmountRow661({
    super.key,
    required this.label,
    required this.value,
    this.total = false,
    this.hint,
  });
  final String label;
  final String value;
  final bool total;

  /// Petite précision sous le libellé (« frais compris »…).
  final String? hint;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.symmetric(vertical: total ? 5 : 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.baseline,
        textBaseline: TextBaseline.alphabetic,
        children: <Widget>[
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                Text(
                  label,
                  style: total ? T661.bodyStrong(context) : T661.body(context, color: U661.soft(context)),
                ),
                if (hint != null && hint!.isNotEmpty)
                  Text(hint!, style: T661.caption(context)),
              ],
            ),
          ),
          const SizedBox(width: U661.s2),
          Text(value, style: T661.amount(context, total: total)),
        ],
      ),
    );
  }
}

/// Ton d'une pastille d'état.
enum Pill661Tone { todo, neutral, accent }

/// Pastille d'état sobre : « À faire » jaune doux, le reste neutre.
class Pill661 extends StatelessWidget {
  const Pill661({
    super.key,
    required this.label,
    this.tone = Pill661Tone.neutral,
    this.icon,
    this.accent,
  });
  final String label;
  final Pill661Tone tone;
  final IconData? icon;

  /// Couleur du profil ([Pill661Tone.accent] et, depuis 662,
  /// [Pill661Tone.neutral] ; défaut : le profil actif).
  final Color? accent;

  @override
  Widget build(BuildContext context) {
    final bool d = U661.dark(context);
    late final Color bg;
    late final Color fg;
    switch (tone) {
      case Pill661Tone.todo:
        bg = d ? U661.todoBgDark : U661.todoBgLight;
        fg = d ? U661.todoFgDark : U661.todoFgLight;
        break;
      case Pill661Tone.accent:
        final Color a = accent ?? U661.ink(context);
        bg = U661.accentTint(context, a);
        fg = U661.accentText(context, a);
        break;
      case Pill661Tone.neutral:
        // 662 — « neutre » = la couleur du profil très pâle + son foncé
        // (plus de pastille grise « Terminée »).
        final Color a = accent ?? AppColors.activeRoleAccent();
        bg = U661.quietFor(context, a);
        fg = U661.accentDeep(context, a);
        break;
    }
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          if (icon != null) ...<Widget>[
            Icon(icon, size: 13, color: fg),
            const SizedBox(width: 5),
          ],
          Flexible(
            child: Text(
              label,
              style: GoogleFonts.inter(
                fontSize: 12.5,
                fontWeight: FontWeight.w600,
                height: 1.25,
                color: fg,
              ).copyWith(fontFamilyFallback: cjkFontFallback),
            ),
          ),
        ],
      ),
    );
  }
}

/// Ligne d'information : petite icône discrète + texte (« 14/12 · 09:00 »).
class Fact661 extends StatelessWidget {
  const Fact661({super.key, required this.icon, required this.text, this.label, this.strong = true});
  final IconData icon;
  final String text;

  /// Libellé facultatif devant la valeur (« Service »).
  final String? label;
  final bool strong;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Padding(
            padding: const EdgeInsets.only(top: 2),
            child: Icon(icon, size: 18, color: U661.muted(context)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: label == null
                ? Text(text, style: strong ? T661.bodyStrong(context) : T661.body(context))
                : Text.rich(
                    TextSpan(children: <InlineSpan>[
                      TextSpan(text: '$label  ', style: T661.body(context, color: U661.soft(context))),
                      TextSpan(text: text, style: T661.bodyStrong(context)),
                    ]),
                  ),
          ),
        ],
      ),
    );
  }
}

/// Avatar sobre : photo si elle existe, sinon initiale sur une teinte légère
/// de l'accent (plus d'aplat saturé).
class Avatar661 extends StatelessWidget {
  const Avatar661({
    super.key,
    required this.initial,
    required this.accent,
    this.image,
    this.size = 48,
    this.onImageError,
  });
  final String initial;
  final Color accent;
  final ImageProvider? image;
  final double size;
  final ImageErrorListener? onImageError;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: U661.accentTint(context, accent),
        border: Border.all(color: U661.line(context)),
        image: image == null
            ? null
            : DecorationImage(image: image!, fit: BoxFit.cover, onError: onImageError),
      ),
      alignment: Alignment.center,
      child: image != null
          ? null
          : Text(
              initial,
              style: GoogleFonts.poppins(
                fontSize: size * 0.40,
                fontWeight: FontWeight.w600,
                color: U661.accentText(context, accent),
                height: 1,
              ),
            ),
    );
  }
}

/// 661 (2e passe) — LE fond d'écran du kit, un seul endroit : base chaude
/// teintée du profil ([U661.bg]) + le motif de pattes habituel de l'app
/// (`PawPatternBackground`, mêmes motifs, réglage « Mon fond » respecté),
/// à une opacité soignée. Les cartes posées dessus restent opaques.
class Backdrop661 extends StatelessWidget {
  const Backdrop661({super.key, required this.child, this.accent});
  final Widget child;

  /// Couleur du profil (défaut : le profil actif).
  final Color? accent;

  @override
  Widget build(BuildContext context) {
    final Color a = accent ?? AppColors.activeRoleAccent();
    return ColoredBox(
      color: U661.bg(context, accent: a),
      child: PawPatternBackground(
        color: a,
        paintBase: false,
        opacity: U661.patternOpacity(context),
        child: child,
      ),
    );
  }
}
