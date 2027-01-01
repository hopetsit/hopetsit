// 662 — KIT « ZÉRO GRIS » de la page « Publier ma demande » et de ses voisines
// (feuille « Complète tes coordonnées », « Demande publiée », « Mes annonces »).
//
// Retour de Daniel sur le build 661 (11/12/2026, 08 h 45) : « la page publier
// demande : améliorer, là il y a du gris aussi » · « la règle de aucun gris
// n'est pas respectée ». NORME_DESIGN : « Zéro gris, zéro emoji ».
//
// Règle de ce kit : AUCUN neutre. Tout ce qui était gris (fond de champ,
// filet, pastille, icône discrète, texte d'aide) devient un ton TEINTÉ du
// profil propriétaire (#C92A12) :
//   · surfaces crème chaud (#FFFCF8), champs crème teinté + contour orange
//     pâle (focus = orange plein) ;
//   · puces non choisies = orange très pâle + texte orange foncé ; choisies =
//     couleur pleine (Garde = bleu gardien #2563EB, Promenade = vert
//     promeneur #16A34A, préférence validée par Daniel) ;
//   · texte d'aide brun chaud, séparateurs teintés ;
//   · mode sombre : bruns rougeâtres, jamais de blanc translucide (= gris).
// Chaque couleur ci-dessous a une saturation HSL ≥ 25 % (contrôlé par
// test/pub662_test.dart).
//
// Le kit commun `widgets/ui661.dart` reste intact (un autre chantier le
// modifie) : ce fichier ne fait que définir des tons locaux.
//
// HABILLAGE SEULEMENT : aucun widget de ce fichier ne porte de logique.

import 'package:hopetsit/utils/design667.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';

import 'package:hopetsit/widgets/app_text.dart' show cjkFontFallback;
import 'package:hopetsit/utils/app_colors.dart';

/// Jetons de couleur et de texte du lot 662.
class P662 {
  P662._();

  // ── Couleurs de rôle (NORME_DESIGN, fixes) ─────────────────────────────
  static const Color owner = Color(0xFFE53715);
  static const Color ownerDeep = Color(0xFFA82E06);
  static const Color sitter = Color(0xFF2B6AFD);
  static const Color walker = Color(0xFF078A3C);
  static const Color error = Color(0xFFE63131);

  // ── Clair ───────────────────────────────────────────────────────────────
  static const Color surfaceL = Color(0xFFFFFAF1); // crème chaud teinté (écart RVB 15)
  static const Color fieldL = Color(0xFFFFF0E4); // champ crème teinté
  static const Color lineL = Color(0xFFFFD6BD); // filet teinté
  static const Color fieldLineL = Color(0xFFFFC09A); // contour orange pâle
  static const Color inkL = Color(0xFF2B1712); // texte principal (brun très foncé)
  static const Color softL = Color(0xFF663421); // texte d'aide (brun chaud)
  static const Color mutedL = Color(0xFF8F5A44); // icônes discrètes
  static const Color chipBgL = Color(0xFFFFEBDE); // puce au repos
  static const Color chipFgL = Color(0xFFA82E06); // texte de puce (orange foncé)

  // ── Sombre ──────────────────────────────────────────────────────────────
  static const Color surfaceD = Color(0xFF2A1D18);
  static const Color fieldD = Color(0xFF33221B);
  static const Color lineD = Color(0xFF4A2F25);
  static const Color fieldLineD = Color(0xFF5A2A18);
  static const Color inkD = Color(0xFFFFE4D2);
  static const Color softD = Color(0xFFE4BDAA);
  static const Color mutedD = Color(0xFFC0907B);
  static const Color chipBgD = Color(0xFF3D241B);
  static const Color chipFgD = Color(0xFFFFC39F);
  static const Color ownerOnDark = Color(0xFFFFA873);

  static bool dark(BuildContext c) => Theme.of(c).brightness == Brightness.dark;

  // 667 (17/12) — les tons viennent des jetons du nouveau design (`D667`) :
  // une seule crème dans toute l'app.
  static Color surface(BuildContext c) => D667.card(c);
  static Color field(BuildContext c) => D667.quiet(c);
  static Color line(BuildContext c) => D667.line(c, owner);
  static Color fieldLine(BuildContext c) => D667.slot(c, owner);
  static Color ink(BuildContext c) => D667.ink(c);
  static Color soft(BuildContext c) => D667.soft(c);
  static Color muted(BuildContext c) => D667.soft(c);
  static Color chipBg(BuildContext c) => D667.tint(c, owner);
  static Color chipFg(BuildContext c) => D667.onTint(c, owner);

  /// L'orange du profil lisible en texte (éclairci en sombre).
  static Color accentText(BuildContext c) => D667.accent(c, owner);

  /// Une couleur de rôle lisible en texte sur la surface.
  static Color on(BuildContext c, Color a) => D667.accent(c, a);

  /// Fond pâle d'une couleur (tuile de service au repos, encart).
  static Color pale(BuildContext c, Color a) => D667.tint(c, a);

  /// Contour pâle d'une couleur.
  static Color paleLine(BuildContext c, Color a) => D667.slot(c, a);

  /// Bouton désactivé : orange pâle plein (jamais gris).
  static Color disabledBg(BuildContext c) => D667.tint(c, owner);

  /// Couleur d'un service : garde = bleu gardien, promenade = vert promeneur.
  static Color service(String? value) => value == 'dog_walking' ? walker : sitter;

  // ── Texte ───────────────────────────────────────────────────────────────
  static TextStyle _inter(double size, FontWeight w, Color color, {double h = 1.35}) =>
      GoogleFonts.inter(fontSize: size, fontWeight: w, color: color, height: h)
          .copyWith(fontFamilyFallback: cjkFontFallback);

  /// Titre de question (Poppins 18 / 600).
  static TextStyle question(BuildContext c) => GoogleFonts.poppins(
        fontSize: 18,
        fontWeight: FontWeight.w600,
        height: 1.25,
        letterSpacing: -0.2,
        color: ink(c),
      ).copyWith(fontFamilyFallback: cjkFontFallback);

  /// Titre d'écran / de feuille (Poppins 21 / 600).
  static TextStyle title(BuildContext c) => GoogleFonts.poppins(
        fontSize: 21,
        fontWeight: FontWeight.w600,
        height: 1.25,
        letterSpacing: -0.3,
        color: ink(c),
      ).copyWith(fontFamilyFallback: cjkFontFallback);

  /// Grand texte (jour choisi).
  static TextStyle big(BuildContext c, {Color? color}) => GoogleFonts.poppins(
        fontSize: 19,
        fontWeight: FontWeight.w600,
        height: 1.25,
        letterSpacing: -0.2,
        color: color ?? ink(c),
      ).copyWith(fontFamilyFallback: cjkFontFallback);

  static TextStyle help(BuildContext c) => _inter(13.5, FontWeight.w400, soft(c));
  static TextStyle body(BuildContext c, {Color? color}) => _inter(15, FontWeight.w400, color ?? ink(c));
  static TextStyle strong(BuildContext c, {Color? color, double size = 15}) =>
      _inter(size, FontWeight.w600, color ?? ink(c));
  static TextStyle caption(BuildContext c, {Color? color}) => _inter(13, FontWeight.w400, color ?? soft(c));
  static TextStyle amount(BuildContext c, {bool total = false, Color? color}) =>
      _inter(total ? 20 : 15, total ? FontWeight.w700 : FontWeight.w500, color ?? ink(c), h: 1.2).copyWith(
        fontFeatures: const <FontFeature>[FontFeature.tabularFigures()],
        letterSpacing: total ? -0.2 : 0,
      );

  /// Décoration de champ : crème teinté, contour orange pâle, focus orange.
  static InputDecoration fieldDecoration(
    BuildContext c, {
    String? hint,
    String? label,
    Widget? prefix,
    Widget? suffix,
    bool attention = false,
    double radius = 14,
    EdgeInsetsGeometry? padding,
  }) {
    OutlineInputBorder b(Color col, [double w = 1.2]) => OutlineInputBorder(
          borderRadius: BorderRadius.circular(radius),
          borderSide: BorderSide(color: col, width: w),
        );
    return InputDecoration(
      isDense: true,
      counterText: '',
      hintText: hint,
      labelText: label,
      labelStyle: _inter(14.5, FontWeight.w500, soft(c)),
      hintStyle: _inter(14.5, FontWeight.w400, muted(c)),
      prefixIcon: prefix,
      suffixIcon: suffix,
      filled: true,
      fillColor: field(c),
      contentPadding: padding ?? const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      border: b(fieldLine(c)),
      enabledBorder: b(attention ? accentText(c) : fieldLine(c)),
      focusedBorder: b(accentText(c), 1.8),
    );
  }

  /// Thème des sélecteurs Material (calendrier, heure) — tons teintés, le
  /// jour choisi en orange plein.
  static ThemeData pickerTheme(BuildContext c) {
    final ThemeData base = Theme.of(c);
    final bool d = dark(c);
    final Color s = surface(c);
    final Color a = owner;
    return base.copyWith(
      colorScheme: base.colorScheme.copyWith(
        primary: a,
        onPrimary: Colors.white,
        surface: s,
        onSurface: ink(c),
        onSurfaceVariant: soft(c),
        surfaceTint: Colors.transparent,
        surfaceContainerHigh: s,
        surfaceContainerHighest: chipBg(c),
        outline: fieldLine(c),
        outlineVariant: line(c),
        secondaryContainer: pale(c, a),
        onSecondaryContainer: accentText(c),
      ),
      dialogTheme: base.dialogTheme.copyWith(backgroundColor: s, surfaceTintColor: Colors.transparent),
      datePickerTheme: DatePickerThemeData(
        backgroundColor: s,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(26)),
        headerBackgroundColor: pale(c, a),
        headerForegroundColor: accentText(c),
        headerHeadlineStyle: GoogleFonts.poppins(
            fontSize: 26, fontWeight: FontWeight.w600, color: ink(c), letterSpacing: -0.3),
        headerHelpStyle: _inter(14, FontWeight.w600, soft(c)),
        dividerColor: line(c),
        subHeaderForegroundColor: accentText(c),
        weekdayStyle: _inter(12.5, FontWeight.w700, muted(c)),
        dayStyle: _inter(15.5, FontWeight.w500, ink(c)),
        yearStyle: _inter(15, FontWeight.w500, ink(c)),
        dayForegroundColor: WidgetStateProperty.resolveWith((Set<WidgetState> st) {
          if (st.contains(WidgetState.selected)) return Colors.white;
          if (st.contains(WidgetState.disabled)) return d ? const Color(0xFF6D3B27) : const Color(0xFFDFB7A4);
          return ink(c);
        }),
        dayBackgroundColor: WidgetStateProperty.resolveWith(
            (Set<WidgetState> st) => st.contains(WidgetState.selected) ? a : Colors.transparent),
        dayOverlayColor: WidgetStatePropertyAll<Color>(pale(c, a)),
        todayForegroundColor: WidgetStateProperty.resolveWith(
            (Set<WidgetState> st) => st.contains(WidgetState.selected) ? Colors.white : accentText(c)),
        todayBackgroundColor: WidgetStateProperty.resolveWith(
            (Set<WidgetState> st) => st.contains(WidgetState.selected) ? a : Colors.transparent),
        todayBorder: BorderSide(color: accentText(c), width: 1.4),
        yearForegroundColor: WidgetStateProperty.resolveWith(
            (Set<WidgetState> st) => st.contains(WidgetState.selected) ? Colors.white : ink(c)),
        yearBackgroundColor: WidgetStateProperty.resolveWith(
            (Set<WidgetState> st) => st.contains(WidgetState.selected) ? a : Colors.transparent),
        cancelButtonStyle: TextButton.styleFrom(
          foregroundColor: soft(c),
          minimumSize: const Size(64, 48),
          textStyle: _inter(15, FontWeight.w600, soft(c)),
        ),
        confirmButtonStyle: TextButton.styleFrom(
          foregroundColor: accentText(c),
          minimumSize: const Size(64, 48),
          textStyle: _inter(15, FontWeight.w700, accentText(c)),
        ),
      ),
      timePickerTheme: TimePickerThemeData(
        backgroundColor: s,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(26)),
        hourMinuteShape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        hourMinuteColor: WidgetStateColor.resolveWith(
            (Set<WidgetState> st) => st.contains(WidgetState.selected) ? a : field(c)),
        hourMinuteTextColor: WidgetStateColor.resolveWith(
            (Set<WidgetState> st) => st.contains(WidgetState.selected) ? Colors.white : ink(c)),
        dialHandColor: a,
        dialBackgroundColor: field(c),
        dialTextColor: WidgetStateColor.resolveWith(
            (Set<WidgetState> st) => st.contains(WidgetState.selected) ? Colors.white : ink(c)),
        entryModeIconColor: accentText(c),
        helpTextStyle: _inter(14, FontWeight.w600, soft(c)),
        cancelButtonStyle: TextButton.styleFrom(foregroundColor: soft(c), minimumSize: const Size(64, 48)),
        confirmButtonStyle: TextButton.styleFrom(foregroundColor: accentText(c), minimumSize: const Size(64, 48)),
      ),
      iconButtonTheme: IconButtonThemeData(
        style: IconButton.styleFrom(
          foregroundColor: accentText(c),
          disabledForegroundColor: paleLine(c, owner),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(foregroundColor: accentText(c)),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: field(c),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: fieldLine(c)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: fieldLine(c)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: accentText(c), width: 1.8),
        ),
      ),
    );
  }
}

/// Filet teinté (1 px).
class Rule662 extends StatelessWidget {
  const Rule662({super.key, this.vertical = 8});
  final double vertical;
  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.symmetric(vertical: vertical),
        child: Container(height: 1, color: P662.line(context)),
      );
}

/// Ligne de montant (libellé brun chaud à gauche, chiffres alignés à droite).
class Amount662 extends StatelessWidget {
  const Amount662({super.key, required this.label, required this.value, this.total = false});
  final String label;
  final String value;
  final bool total;
  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.symmetric(vertical: total ? 5 : 3),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.baseline,
          textBaseline: TextBaseline.alphabetic,
          children: <Widget>[
            Expanded(
              child: Text(label,
                  style: total ? P662.strong(context) : P662.body(context, color: P662.soft(context))),
            ),
            const SizedBox(width: 16),
            Text(value, style: P662.amount(context, total: total)),
          ],
        ),
      );
}

/// Puce de choix : orange très pâle + texte orange foncé au repos ; choisie
/// = couleur pleine [selectedColor] (orange par défaut), texte blanc. ≥ 48 dp.
class Chip662 extends StatelessWidget {
  const Chip662({
    super.key,
    required this.label,
    required this.selected,
    required this.onTap,
    this.leading,
    this.selectedColor = P662.owner,
  });
  final String label;
  final bool selected;
  final VoidCallback? onTap;
  final Widget? leading;
  final Color selectedColor;

  @override
  Widget build(BuildContext context) {
    final Color fg = selected ? Colors.white : P662.chipFg(context);
    // Assez foncé pour un texte blanc (4,5), même en vert.
    final Color fill = AppColors.textFor(selectedColor);
    return Semantics(
      button: true,
      selected: selected,
      label: label,
      excludeSemantics: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap == null
            ? null
            : () {
                HapticFeedback.selectionClick();
                onTap!();
              },
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          curve: Curves.easeOutCubic,
          constraints: const BoxConstraints(minHeight: 48),
          padding: EdgeInsets.fromLTRB(leading == null ? 16 : 8, 8, 16, 8),
          decoration: BoxDecoration(
            color: selected ? fill : P662.chipBg(context),
            borderRadius: BorderRadius.circular(999),
            border: Border.all(color: selected ? fill : P662.paleLine(context, P662.owner)),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              if (leading != null) ...<Widget>[leading!, const SizedBox(width: 8)],
              if (selected && leading == null) ...<Widget>[
                const Icon(Icons.check_rounded, size: 17, color: Colors.white),
                const SizedBox(width: 6),
              ],
              Flexible(
                child: Text(
                  label,
                  maxLines: 2,
                  textAlign: TextAlign.center,
                  style: P662.strong(context, color: fg, size: 15),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Une question : pastille numérotée (ou coche une fois remplie), titre fort
/// et aide d'une ligne AU-DESSUS de la carte (676, maquette « Publier une
/// demande »), puis la carte à filet fin. Contour orange = la prochaine chose
/// à remplir ([next]) ; contour rouge = oubliée.
class Step662 extends StatelessWidget {
  const Step662({
    super.key,
    required this.number,
    required this.title,
    required this.child,
    this.help,
    this.done = false,
    this.error = false,
    this.next = false,
    this.optionalLabel,
    this.trailing,
  });
  final int number;
  final String title;
  final String? help;
  final Widget child;
  final bool done;
  final bool error;

  /// 676 — la première question qui reste à remplir.
  final bool next;
  final String? optionalLabel;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final Color badgeBg = done ? P662.owner : P662.chipBg(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 4),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: <Widget>[
              AnimatedContainer(
                duration: const Duration(milliseconds: 250),
                width: 30,
                height: 30,
                alignment: Alignment.center,
                decoration: BoxDecoration(color: badgeBg, shape: BoxShape.circle),
                child: done
                    ? const Icon(Icons.check_rounded, size: 18, color: Colors.white)
                    : number == 0
                        ? Icon(Icons.location_on_rounded, size: 17, color: P662.chipFg(context))
                        : Text('$number', style: P662.strong(context, color: P662.chipFg(context), size: 14)),
              ),
              const SizedBox(width: 12),
              Expanded(child: Text(title, style: P662.question(context))),
              if (optionalLabel != null)
                Padding(
                  padding: const EdgeInsets.only(left: 8),
                  child: Text(optionalLabel!, style: P662.caption(context, color: P662.muted(context))),
                ),
              if (trailing != null) ...<Widget>[const SizedBox(width: 8), trailing!],
            ],
          ),
        ),
        if (help != null && help!.isNotEmpty) ...<Widget>[
          const SizedBox(height: 2),
          Padding(
            padding: const EdgeInsetsDirectional.only(start: 46, end: 4),
            child: Text(help!, style: P662.help(context)),
          ),
        ],
        const SizedBox(height: 10),
        AnimatedContainer(
          duration: const Duration(milliseconds: 250),
          width: double.infinity,
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: next ? P662.field(context) : P662.surface(context),
            borderRadius: BorderRadius.circular(D667.rCard),
            border: error
                ? Border.all(color: P662.error, width: 1.6)
                : next
                    ? Border.all(color: P662.accentText(context), width: 1.6)
                    : Border.all(color: P662.line(context)),
            boxShadow: D667.cardShadow(context, P662.owner),
          ),
          child: child,
        ),
      ],
    );
  }
}

/// 676 — un animal à choisir (maquette : photo en carré arrondi, nom, race) :
/// une ligne entière, cochée une fois choisie. ≥ 60 dp.
class PetRow676 extends StatelessWidget {
  const PetRow676({
    super.key,
    required this.name,
    required this.detail,
    required this.photo,
    required this.selected,
    required this.onTap,
  });
  final String name;
  final String detail;
  final Widget photo;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        selected: selected,
        label: detail.isEmpty ? name : '$name, $detail',
        excludeSemantics: true,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: () {
            HapticFeedback.selectionClick();
            onTap();
          },
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 200),
            curve: Curves.easeOutCubic,
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(
              color: selected ? P662.pale(context, P662.owner) : P662.field(context),
              borderRadius: BorderRadius.circular(22),
              border: Border.all(
                color: selected ? P662.accentText(context) : P662.line(context),
                width: 1.5,
              ),
            ),
            child: Row(
              children: <Widget>[
                photo,
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      Text(name, style: P662.question(context).copyWith(fontSize: 17)),
                      if (detail.isNotEmpty) Text(detail, style: P662.help(context)),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                Icon(
                  selected ? Icons.check_circle_rounded : Icons.radio_button_unchecked_rounded,
                  size: 24,
                  color: P662.accentText(context),
                ),
                const SizedBox(width: 6),
              ],
            ),
          ),
        ),
      );
}

/// Avancement discret : 4 segments à la couleur du profil.
class Progress662 extends StatelessWidget {
  const Progress662({super.key, required this.done, this.total = 4});
  final List<bool> done;
  final int total;
  @override
  Widget build(BuildContext context) {
    final int n = done.where((bool b) => b).length;
    return Semantics(
      label: '$n / $total',
      child: Row(
        children: <Widget>[
          for (int i = 0; i < done.length; i++) ...<Widget>[
            if (i > 0) const SizedBox(width: 6),
            Expanded(
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 300),
                curve: Curves.easeOutCubic,
                height: 5,
                decoration: BoxDecoration(
                  color: done[i] ? P662.owner : P662.paleLine(context, P662.owner),
                  borderRadius: BorderRadius.circular(99),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// Grande tuile de service : disque plein + icône, libellé ; au repos pâle
/// de sa couleur (bleu gardien / vert promeneur), choisie = couleur pleine.
class ServiceTile662 extends StatelessWidget {
  const ServiceTile662({
    super.key,
    required this.label,
    required this.icon,
    required this.color,
    required this.selected,
    required this.onTap,
  });
  final String label;
  final Widget Function(Color iconColor) icon;
  final Color color;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    // 671 (ZOE) — service pas proposé : le fond garde sa vraie teinte pâle (un voile sur le crème virait au gris), le contenu s'efface.
    final bool off = onTap == null && !selected;
    final Color ink = off
        ? Color.alphaBlend(D667.onTint(context, color).withValues(alpha: 0.5), P662.pale(context, color))
        : D667.onTint(context, color);
    final Color fg = selected ? Colors.white : ink;
    final Color fill = AppColors.textFor(color);
    return Semantics(
      button: true,
      enabled: !off,
      selected: selected,
      label: label,
      excludeSemantics: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap == null
            ? null
            : () {
                HapticFeedback.selectionClick();
                onTap!();
              },
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOutCubic,
          constraints: const BoxConstraints(minHeight: 118),
          padding: const EdgeInsets.fromLTRB(14, 14, 12, 14),
          decoration: BoxDecoration(
            color: selected ? fill : P662.pale(context, color),
            borderRadius: BorderRadius.circular(24),
            boxShadow: selected && !P662.dark(context)
                ? <BoxShadow>[BoxShadow(color: color.withValues(alpha: 0.30), blurRadius: 16, offset: const Offset(0, 6))]
                : null,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Row(
                children: <Widget>[
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 220),
                    width: 42,
                    height: 42,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(14),
                      color: selected ? Colors.white : D667.card(context),
                    ),
                    child: icon(selected ? fill : ink),
                  ),
                  const Spacer(),
                  AnimatedOpacity(
                    duration: const Duration(milliseconds: 200),
                    opacity: selected ? 1 : 0,
                    child: const Icon(Icons.check_circle_rounded, size: 22, color: Colors.white),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              // 18/12 (contrôle 667) — un mot plus large que la tuile
              // (« Tagesbetreuung » en allemand, 320 px) était coupé en deux :
              // le texte se réduit alors juste assez pour que le plus long mot
              // tienne. Les autres libellés restent à leur taille, sur 3 lignes.
              LayoutBuilder(builder: (BuildContext ctx, BoxConstraints box) {
                final TextStyle st = P662.strong(context, color: fg, size: 15)
                    .copyWith(height: 1.2, fontWeight: FontWeight.w700);
                double longest = 0;
                for (final String w in label.split(RegExp(r'\s+'))) {
                  final TextPainter tp = TextPainter(
                    text: TextSpan(text: w, style: DefaultTextStyle.of(ctx).style.merge(st)), // 671 (X29) — même espacement que le texte posé
                    textDirection: Directionality.of(ctx),
                    textScaler: MediaQuery.textScalerOf(ctx),
                    maxLines: 1,
                  )..layout();
                  if (tp.width > longest) longest = tp.width;
                  tp.dispose();
                }
                final double k = box.maxWidth.isFinite && longest > box.maxWidth
                    ? (box.maxWidth / longest) * 0.98
                    : 1;
                return Text(
                  label,
                  maxLines: 3,
                  style: k < 1 ? st.copyWith(fontSize: (st.fontSize ?? 15) * k) : st,
                );
              }),
            ],
          ),
        ),
      ),
    );
  }
}

/// Lien teinté (orange), zone d'appui ≥ 48.
class Link662 extends StatelessWidget {
  const Link662({super.key, required this.label, required this.onTap, this.icon, this.color});
  final String label;
  final VoidCallback? onTap;
  final IconData? icon;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final Color fg = color ?? P662.accentText(context);
    return Semantics(
      button: true,
      label: label,
      excludeSemantics: true,
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: onTap,
        splashColor: P662.pale(context, P662.owner),
        highlightColor: P662.pale(context, P662.owner),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 48, minWidth: 48),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                if (icon != null) ...<Widget>[Icon(icon, size: 18, color: fg), const SizedBox(width: 6)],
                Flexible(child: Text(label, textAlign: TextAlign.center, style: P662.strong(context, color: fg, size: 14.5))),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
