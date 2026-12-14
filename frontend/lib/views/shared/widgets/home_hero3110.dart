// PAM-B 31/10/2026 — HERO des 3 accueils (maquettes Daniel
// `~/hopetsit-social/design_handoff_accueil_3110/`, README = valeurs exactes).
//
// DESIGN UNIQUEMENT : ce fichier ne connaît aucun contrôleur, aucune route.
// Tout passe par callbacks ; l'écran hôte branche exactement les mêmes actions
// qu'avant (fusée → boutique, cloche → notifications, champ → publier,
// « Changer » → feuille de ville).
import 'package:hopetsit/utils/app_colors.dart';
import 'dart:math' as math;

import 'package:hopetsit/utils/units657.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/widgets/app_text.dart' show cjkFontFallback;
import 'package:hopetsit/widgets/role_chip.dart'
    show roleIconData, roleLabelKey;

/// Jetons de couleur par rôle (README « Couleurs par rôle »).
class HomeTokens3110 {
  const HomeTokens3110._({
    required this.primary,
    required this.heroStart,
    required this.heroEnd,
    required this.pageBg,
    required this.tint,
    required this.tintDeco,
    required this.shadowColor,
  });

  final Color primary;
  final Color heroStart;
  final Color heroEnd;
  final Color pageBg;
  final Color tint;
  final Color tintDeco;
  final Color shadowColor;

  static const HomeTokens3110 owner = HomeTokens3110._(
    primary: AppColors.primaryColor,
    heroStart: AppColors.brandMid,
    heroEnd: AppColors.brandDeep,
    pageBg: AppColors.cream,
    tint: Color(0xFFFFE8D9),
    tintDeco: Color(0xFFFFE8D9),
    shadowColor: Color(0x47CF3A0B), // rgba(198,40,23,0.28)
  );
  static const HomeTokens3110 sitter = HomeTokens3110._(
    primary: AppColors.sitterAccent,
    heroStart: AppColors.sitterAccent,
    heroEnd: AppColors.sitterText,
    pageBg: AppColors.scaffoldSitterLight,
    tint: Color(0xFFDBE6FF),
    tintDeco: Color(0xFFE1EAFF),
    shadowColor: Color(0x401F59E1), // 0.25
  );
  static const HomeTokens3110 walker = HomeTokens3110._(
    primary: AppColors.walkerAccent,
    heroStart: Color(0xFF0A9A45),
    heroEnd: AppColors.walkerAccent,
    pageBg: AppColors.scaffoldWalkerLight,
    tint: Color(0xFFCCF4DD),
    tintDeco: Color(0xFFCAF4DB),
    shadowColor: Color(0x40078A3C),
  );

  static HomeTokens3110 forRole(String? role) {
    switch ((role ?? '').toLowerCase()) {
      case 'walker':
        return walker;
      case 'sitter':
        return sitter;
      default:
        return owner;
    }
  }

  /// Couleurs communes (README « Couleurs communes »), adaptées au mode sombre.
  // 662 (Daniel 11/12 : « aucun gris ») — encre et neutres BRUN CHAUD
  // (saturation HSL ≥ 25 %), plus de gris taupe.
  static const Color ink = AppColors.ink;
  static const Color muted = Color(0xFF8C5640);
  static const Color tertiary = Color(0xFFB2806A);
  static const Color chevron = Color(0xFFC69883);
  static const Color chipInk = Color(0xFF663421);
  static const Color notifDot = Color(0xFFFFC664);
  static const Color availableDot = Color(0xFF75DDA1);

  static bool isDark(BuildContext c) =>
      Theme.of(c).brightness == Brightness.dark;
  // 661 (Daniel 11/12 : « pas de fond blanc ») — base chaude teintée du
  // rôle, la même que le kit (le motif de pattes est posé par l'écran).
  Color pageBackground(BuildContext c) => U661.bg(c, accent: primary);
  // 662 — jamais de blanc à plat : la surface crème du kit.
  static Color card(BuildContext c) => isDark(c) ? AppColors.card(c) : U661.surface(c);
  static Color text(BuildContext c) =>
      isDark(c) ? U661.inkDark : ink;
  static Color text2(BuildContext c) =>
      isDark(c) ? U661.softDark : AppColors.textSecondaryLightForRole();
  static Color text3(BuildContext c) =>
      isDark(c) ? U661.mutedDark : AppColors.textTertiaryLightForRole();

  /// Teinte claire : en sombre, la couleur primaire très transparente lirait
  /// gris → on garde une teinte PLEINE sombre dérivée du primaire.
  Color tintOn(BuildContext c) => isDark(c)
      ? Color.alphaBlend(AppColors.paleTint(primary).withValues(alpha: 0.22), AppColors.card(c))
      : tint;
  Color tintDecoOn(BuildContext c) => isDark(c)
      ? Color.alphaBlend(AppColors.paleTint(primary).withValues(alpha: 0.12), AppColors.card(c))
      : tintDeco;

  /// Ombre de carte : `0 2px 12px rgba(…,0.05), 0 0 0 1px rgba(28,25,23,0.04)`.
  List<BoxShadow> cardShadow(BuildContext c) => isDark(c)
      ? const <BoxShadow>[]
      : <BoxShadow>[
          BoxShadow(
            color: _cardShadowInk.withValues(alpha: 0.05),
            blurRadius: 12,
            offset: const Offset(0, 2),
          ),
          const BoxShadow(color: Color(0x0A3C140A), spreadRadius: 1),
        ];

  Color get _cardShadowInk {
    if (identical(this, sitter)) return const Color(0xFF14285A);
    if (identical(this, walker)) return const Color(0xFF0A3C1E);
    return const Color(0xFF3C140A);
  }
}

/// Bloc pleine largeur en dégradé 160°, coins bas 32, cercle décoratif.
class HomeHero3110 extends StatelessWidget {
  const HomeHero3110({
    super.key,
    required this.role,
    required this.name,
    required this.avatarUrl,
    required this.onRocket,
    required this.onBell,
    required this.unreadCount,
    required this.child,
    this.bottomPadding = 22,
    this.onRoleTap,
  });

  final String role;
  final String name;
  final String avatarUrl;
  final VoidCallback onRocket;
  final VoidCallback onBell;
  final int unreadCount;

  /// Contenu sous l'en-tête : champ + ligne dispo (propriétaire) ou bloc
  /// statut + ligne lieu (prestataire).
  final Widget child;
  final double bottomPadding;

  /// 661 — facultatif : la pastille du rôle devient un bouton « Propriétaire
  /// ⌄ » (zone ≥ 44 px) qui ouvre la liste des 3 profils. 665 — les trois
  /// accueils s'en servent ; null = pastille simple.
  final VoidCallback? onRoleTap;

  @override
  Widget build(BuildContext context) {
    final t = HomeTokens3110.forRole(role);
    // Maquette : padding haut 60 « status bar comprise » → encoche réelle + 4.
    final double top = math.max(MediaQuery.paddingOf(context).top, 44);
    // 661 (PAM, 2e passe) — en-tête allégé : la couleur de marque reste, mais
    // à PLAT (plus de dégradé), sans le grand cercle décoratif, coins 24,
    // marges réduites ; hiérarchie nette (bonjour discret, nom, rôle).
    return Container(
      key: const ValueKey<String>('home_hero_3110'),
      width: double.infinity,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        // 666 — dégradé officiel du profil, à plat (charte du 14/12).
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: <Color>[t.heroStart, t.heroEnd],
        ),
        borderRadius: const BorderRadius.vertical(bottom: Radius.circular(28)),
      ),
      child: Padding(
        padding: EdgeInsets.fromLTRB(20, top, 20, math.min(bottomPadding, 18)),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[_header(context, t), child],
        ),
      ),
    );
  }

  Widget _header(BuildContext context, HomeTokens3110 t) {
    return Row(
      children: <Widget>[
        HeroAvatar3110(url: avatarUrl, name: name),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              OneLine657(child: Text(
                'pamb3110_hello'.tr,
                maxLines: 1,
                style: pop3110(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: Colors.white,
                  height: 1.2,
                ),
              )),
              const SizedBox(height: 1),
              // 631 (ZOE) : le badge passe sous le nom quand les deux ne
              // tiennent pas sur la ligne (« Camill… » coupé sur iPhone 16).
              // 665 (Daniel, 14/12) — la pastille reste À CÔTÉ du nom chez les
              // trois profils : quand il manque quelques points (« Promeneur »
              // est plus long que « Gardien »), la ligne se resserre un peu
              // (jamais sous 80 %) au lieu de passer dessous.
              LayoutBuilder(builder: (BuildContext context, BoxConstraints box) {
                final TextStyle nameStyle = pop3110(
                  fontSize: 20,
                  fontWeight: FontWeight.w700,
                  letterSpacing: -0.3,
                  color: Colors.white,
                  height: 1.15,
                );
                final double need = _textWidth(context, name, nameStyle) +
                    8 +
                    _textWidth(context, roleLabelKey(role).tr, _roleLabelStyle) +
                    (onRoleTap == null ? 34 : 51);
                final double k = box.maxWidth / need;
                if (k < 1 && k >= 0.8) {
                  return FittedBox(
                    fit: BoxFit.scaleDown,
                    alignment: AlignmentDirectional.centerStart,
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: <Widget>[
                        Text(name,
                            key: const ValueKey<String>('home_hero_name'),
                            maxLines: 1,
                            softWrap: false,
                            style: nameStyle),
                        const SizedBox(width: 8),
                        // Cible tactile : toujours 44 points à l'écran.
                        if (onRoleTap == null) _roleBadge() else _roleButton661(minHeight: 44.5 / k),
                      ],
                    ),
                  );
                }
                return Wrap(
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 8,
                  runSpacing: 3,
                  children: <Widget>[
                    Text(
                      name,
                      key: const ValueKey<String>('home_hero_name'),
                      // 662 — le nom passe sur 2 lignes plutôt que d'être coupé
                      // (« Camille Du… » à 320 dp).
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: nameStyle,
                    ),
                    if (onRoleTap == null) _roleBadge() else _roleButton661(),
                  ],
                );
              }),
            ],
          ),
        ),
        const SizedBox(width: 8),
        HeroRoundButton3110(
          key: const ValueKey<String>('home_hero_rocket'),
          icon: Icons.rocket_launch_outlined,
          onTap: onRocket,
          semanticLabel: 'home571_card_boost_title'.tr,
        ),
        const SizedBox(width: 8),
        HeroRoundButton3110(
          key: const ValueKey<String>('home_hero_bell'),
          icon: Icons.notifications_none_rounded,
          onTap: onBell,
          dot: unreadCount > 0,
          heroColor: t.heroEnd,
          semanticLabel: 'notifications_title'.tr,
        ),
      ],
    );
  }

  static TextStyle get _roleLabelStyle => pop3110(
        fontSize: 11,
        fontWeight: FontWeight.w600,
        color: Colors.white,
        height: 1.2,
      );

  static double _textWidth(BuildContext context, String text, TextStyle style) {
    final TextPainter p = TextPainter(
      text: TextSpan(text: text, style: DefaultTextStyle.of(context).style.merge(style)),
      textDirection: Directionality.of(context),
      textScaler: MediaQuery.textScalerOf(context),
      maxLines: 1,
    )..layout();
    final double w = p.width;
    p.dispose();
    return w;
  }

  /// 661 — pastille du rôle + chevron, cible tactile de 44 px de haut.
  Widget _roleButton661({double minHeight = 44}) {
    return Semantics(
      button: true,
      label: '${roleLabelKey(role).tr} · ${'h0812_switch_a11y'.tr}',
      excludeSemantics: true,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          key: const ValueKey<String>('home_hero_role_switch661'),
          borderRadius: BorderRadius.circular(999),
          onTap: onRoleTap,
          child: ConstrainedBox(
            constraints: BoxConstraints(minHeight: minHeight),
            child: Align(
              widthFactor: 1,
              alignment: Alignment.centerLeft,
              child: _roleBadge(chevron: true),
            ),
          ),
        ),
      ),
    );
  }

  Widget _roleBadge({bool chevron = false}) {
    return Container(
      padding: const EdgeInsets.fromLTRB(9, 3, 9, 3),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.18),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Icon(roleIconData(role), size: 11, color: Colors.white),
          const SizedBox(width: 4),
          // 642 (ZOE) — libellés longs (polonais « Wyprowadzacz psów ») ou
          // gros caractères : la pastille débordait de la rangée. Le libellé
          // reste ENTIER et rétrécit juste ce qu'il faut pour tenir.
          // 665 — jamais sous 78 % (avec le chevron, « Wyprowadzacz psów »
          // tombait à 64 %) : au-delà, deux lignes.
          Flexible(
            child: OneLine657(
              child: Text(
                roleLabelKey(role).tr,
                maxLines: 1,
                softWrap: false,
                style: _roleLabelStyle,
              ),
            ),
          ),
          if (chevron) ...<Widget>[
            const SizedBox(width: 2),
            const Icon(Icons.expand_more_rounded, size: 15, color: Colors.white),
          ],
        ],
      ),
    );
  }
}

/// Avatar rond 44 px, anneau 2,5 px blanc 70 %.
class HeroAvatar3110 extends StatelessWidget {
  const HeroAvatar3110({super.key, required this.url, required this.name});
  final String url;
  final String name;

  @override
  Widget build(BuildContext context) {
    final String initial = name.trim().isEmpty
        ? ''
        : name.trim().characters.first.toUpperCase();
    // 661 (PAM, 2e passe) — initiale sur un voile blanc (plus de bleu-gris
    // froid sur l'en-tête rouge / vert / bleu).
    final Widget fallback = Container(
      color: Colors.white.withValues(alpha: 0.20),
      alignment: Alignment.center,
      child: Text(
        initial,
        style: pop3110(
          color: Colors.white,
          fontWeight: FontWeight.w700,
          fontSize: 18,
        ),
      ),
    );
    return Container(
      width: 44,
      height: 44,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(
          color: Colors.white.withValues(alpha: 0.55),
          width: 1.5,
        ),
      ),
      child: ClipOval(
        child: url.isEmpty
            ? fallback
            : Image.network(
                url,
                fit: BoxFit.cover,
                errorBuilder: (_, __, ___) => fallback,
              ),
      ),
    );
  }
}

/// Bouton rond 40 px, fond blanc 16 %, icône blanche 18 px, point optionnel.
class HeroRoundButton3110 extends StatelessWidget {
  const HeroRoundButton3110({
    super.key,
    required this.icon,
    required this.onTap,
    this.dot = false,
    this.heroColor,
    this.semanticLabel,
  });
  final IconData icon;
  final VoidCallback onTap;
  final bool dot;
  final Color? heroColor;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: semanticLabel,
      child: Material(
        color: Colors.white.withValues(alpha: 0.14),
        shape: const CircleBorder(),
        child: InkWell(
          customBorder: const CircleBorder(),
          onTap: onTap,
          child: SizedBox(
            width: 40,
            height: 40,
            child: Stack(
              clipBehavior: Clip.none,
              children: <Widget>[
                Center(child: Icon(icon, size: 18, color: Colors.white)),
                if (dot)
                  Positioned(
                    top: 9,
                    right: 9,
                    child: Container(
                      width: 8,
                      height: 8,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: HomeTokens3110.notifDot,
                        border: Border.all(
                          color: heroColor ?? const Color(0xFFE53715),
                          width: 2,
                        ),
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

/// Propriétaire — champ « Écris ta demande ici… » (pill blanc + bouton noir →).
class HeroRequestField3110 extends StatelessWidget {
  const HeroRequestField3110({super.key, required this.onTap, this.hint});
  final VoidCallback onTap;
  final String? hint;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 18),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          key: const ValueKey<String>('home_hero_field'),
          borderRadius: BorderRadius.circular(999),
          onTap: onTap,
          child: Container(
            padding: const EdgeInsets.fromLTRB(18, 5, 5, 5),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(999),
              boxShadow: const <BoxShadow>[
                BoxShadow(
                  color: Color(0x405A0A00), // rgba(90,10,0,0.25)
                  blurRadius: 26,
                  offset: Offset(0, 10),
                ),
              ],
            ),
            child: Row(
              children: <Widget>[
                Expanded(
                  child: Text(
                    hint ?? 'post_input_hint'.tr,
                    // 642 (ZOE) — gros caractères : l'invite était coupée
                    // (« Écris ta demande i… »). Une ligne en taille normale.
                    style: pop3110(
                      fontSize: 14.5,
                      fontWeight: FontWeight.w400,
                      color: HomeTokens3110.tertiary,
                      height: 1.3,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Container(
                  width: 42,
                  height: 42,
                  decoration: const BoxDecoration(
                    shape: BoxShape.circle,
                    color: HomeTokens3110.ink,
                  ),
                  child: const Icon(
                    Icons.arrow_forward_rounded,
                    size: 18,
                    color: Colors.white,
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

/// Propriétaire — ligne « ● N gardien disponible à Ville ».
class HeroAvailableLine3110 extends StatelessWidget {
  const HeroAvailableLine3110({super.key, required this.text, this.onTap});
  final String text;

  /// 657 (raccord 10, ZOE) — « 5 candidats sur tes 2 demandes » ouvre la
  /// feuille des candidats (avant : la ligne ne réagissait pas). null = texte seul.
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final Widget line = _line();
    if (onTap == null) return line;
    return Semantics(
      button: true,
      child: Material(
        type: MaterialType.transparency,
        child: InkWell(
          key: const ValueKey<String>('home657_reach_line'),
          onTap: onTap,
          borderRadius: BorderRadius.circular(10),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 44),
            child: line,
          ),
        ),
      ),
    );
  }

  Widget _line() {
    return Padding(
      padding: EdgeInsets.only(top: 12, bottom: onTap == null ? 0 : 4),
      child: Row(
        children: <Widget>[
          Container(
            width: 8,
            height: 8,
            decoration: const BoxDecoration(
              shape: BoxShape.circle,
              color: HomeTokens3110.availableDot,
              boxShadow: <BoxShadow>[
                BoxShadow(color: Color(0x4075DDA1), spreadRadius: 3),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              text,
              key: const ValueKey<String>('home_hero_available'),
              // 631 (ZOE) : 2 lignes — coupée en anglais (« …as soon as y… »).
              // 642 : gros caractères sur petit écran → jusqu'à 5 lignes.
              style: pop3110(
                fontSize: 12,
                fontWeight: FontWeight.w400,
                color: Colors.white.withValues(alpha: 0.85),
                height: 1.3,
              ),
            ),
          ),
          if (onTap != null)
            Icon(
              Icons.chevron_right_rounded,
              size: 20,
              color: Colors.white.withValues(alpha: 0.85),
            ),
        ],
      ),
    );
  }
}

/// Prestataire — bloc statut (rond blanc + check, titre, sous-titre).
class HeroStatusBlock3110 extends StatelessWidget {
  const HeroStatusBlock3110({
    super.key,
    required this.primary,
    required this.title,
    required this.subtitle,
    this.icon = Icons.check_rounded,
  });
  final Color primary;
  final String title;
  final String subtitle;

  /// 651 — icône du rond blanc (coche par défaut).
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const ValueKey<String>('home_hero_status'),
      margin: const EdgeInsets.only(top: 14),
      padding: const EdgeInsets.fromLTRB(14, 10, 14, 10),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(
        children: <Widget>[
          Container(
            width: 38,
            height: 38,
            decoration: const BoxDecoration(
              shape: BoxShape.circle,
              color: Colors.white,
            ),
            child: Icon(icon, size: 20, color: primary),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                Text(
                  title,
                  style: pop3110(
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                    color: Colors.white,
                    height: 1.2,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  subtitle,
                  style: pop3110(
                    fontSize: 12,
                    fontWeight: FontWeight.w400,
                    color: Colors.white.withValues(alpha: 0.8),
                    height: 1.3,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Prestataire — ligne lieu « 📍 Ville · 50 km … Changer ».
class HeroLocationLine3110 extends StatelessWidget {
  const HeroLocationLine3110({
    super.key,
    required this.city,
    required this.radiusKm,
    required this.onChange,
  });
  final String city;
  final int radiusKm;
  final VoidCallback onChange;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 10),
      child: Row(
        children: <Widget>[
          const Icon(Icons.location_on_outlined, size: 14, color: Colors.white),
          const SizedBox(width: 6),
          Expanded(
            child: RichText(
              // 642 (ZOE) — gros caractères : « ville · rayon » était coupé.
              textScaler: MediaQuery.textScalerOf(context),
              text: TextSpan(
                style: pop3110(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                  color: Colors.white,
                  height: 1.3,
                ),
                children: <InlineSpan>[
                  TextSpan(text: city),
                  TextSpan(
                    text: Units657.text(' · $radiusKm km'),
                    style: pop3110(
                      fontWeight: FontWeight.w500,
                      color: Colors.white.withValues(alpha: 0.75),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(width: 8),
          InkWell(
            key: const ValueKey<String>('home_hero_change_city'),
            borderRadius: BorderRadius.circular(8),
            onTap: onChange,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
              child: Text(
                'home571_change'.tr,
                style: pop3110(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                  color: Colors.white,
                  height: 1.3,
                  decoration: TextDecoration.underline,
                  decorationColor: Colors.white,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Poppins (police des maquettes) avec le repli CJK de l'app.
TextStyle pop3110({
  double? fontSize,
  FontWeight? fontWeight,
  Color? color,
  double? letterSpacing,
  double? height,
  TextDecoration? decoration,
  Color? decorationColor,
}) => GoogleFonts.poppins(
  fontSize: fontSize,
  fontWeight: fontWeight,
  color: color,
  letterSpacing: letterSpacing,
  height: height,
  decoration: decoration,
  decorationColor: decorationColor,
).copyWith(fontFamilyFallback: cjkFontFallback);
