// 667 (PAM, 15/12/2026 — ordre de Daniel : « avec ce nouveau style de l'app,
// fais dans le même design la page Chat et Réservation ») — LES PIÈCES du
// nouveau design pour le Chat (et l'en-tête des pages d'onglet, partagé avec
// Réservations). Même famille que les accueils v2 : dégradé 135° du rôle,
// crème, cartes sans contour à ombre douce teintée, coins 26-32, pilules,
// Poppins pour les titres, Inter pour le texte, AUCUN gris (textes discrets en
// brun #6B3A26).
//
// Jetons : `utils/design667.dart` (lecture seule ici, fichier de l'autre PAM).
//
// HABILLAGE SEULEMENT : ces widgets reçoivent des libellés déjà traduits et des
// callbacks ; ils ne lisent aucun contrôleur et ne connaissent aucune route.
import 'dart:math' as math;

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';

import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/status_bar667.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/widgets/app_text.dart' show cjkFontFallback;
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:hopetsit/widgets/role_chip.dart' show roleLabelKey, roleIconData;

import 'package:get/get.dart';

/// Couleurs 667 du rôle d'un thème de chat.
Role667 chatRole667(ChatRoleTheme t) => D667.role(t.role);

/// Poppins des titres, avec le repli CJK de l'app.
TextStyle pop667({
  required double size,
  FontWeight weight = FontWeight.w700,
  Color? color,
  double height = 1.22,
  double letterSpacing = -0.2,
}) =>
    GoogleFonts.poppins(
      fontSize: size,
      fontWeight: weight,
      color: color,
      height: height,
      letterSpacing: letterSpacing,
    ).copyWith(fontFamilyFallback: cjkFontFallback);

/// Inter du texte, avec le repli CJK de l'app.
TextStyle inter667({
  required double size,
  FontWeight weight = FontWeight.w400,
  Color? color,
  double height = 1.35,
  FontStyle? style,
}) =>
    GoogleFonts.inter(
      fontSize: size,
      fontWeight: weight,
      color: color,
      height: height,
      fontStyle: style,
    ).copyWith(fontFamilyFallback: cjkFontFallback);

// ═══════════════════════ En-tête des pages d'onglet ═══════════════════════

/// Bouton rond de 44 posé sur un dégradé : fond blanc 20 %, icône blanche.
class GlassButton667 extends StatelessWidget {
  const GlassButton667({
    super.key,
    required this.icon,
    required this.onTap,
    required this.label,
    this.size = 44,
    this.badge,
  });

  final IconData icon;
  final VoidCallback? onTap;

  /// Lu par les lecteurs d'écran.
  final String label;
  final double size;

  /// Petit compteur posé en haut à droite (facultatif).
  final Widget? badge;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: label,
      excludeSemantics: true,
      child: SizedBox(
        width: math.max(size, 44),
        height: math.max(size, 44),
        child: Stack(
          clipBehavior: Clip.none,
          alignment: Alignment.center,
          children: <Widget>[
            Material(
              color: Colors.white.withValues(alpha: 0.20),
              shape: const CircleBorder(),
              child: InkWell(
                customBorder: const CircleBorder(),
                onTap: onTap,
                child: SizedBox(
                  width: size,
                  height: size,
                  child: Icon(icon, size: size * 0.48, color: Colors.white),
                ),
              ),
            ),
            if (badge != null) Positioned(top: -2, right: -4, child: IgnorePointer(child: badge!)),
          ],
        ),
      ),
    );
  }
}

/// Portrait rond cerclé de blanc (en-tête dégradé) : photo, sinon initiale.
class HeaderFace667 extends StatelessWidget {
  const HeaderFace667({super.key, required this.url, required this.name, required this.role, this.size = 48});
  final String url;
  final String name;
  final Role667 role;
  final double size;

  @override
  Widget build(BuildContext context) {
    final String t = name.trim();
    final Widget letter = Container(
      color: role.slot,
      alignment: Alignment.center,
      child: t.isEmpty
          ? Icon(Icons.person_rounded, size: size * 0.5, color: role.main)
          : Text(
              t.characters.first.toUpperCase(),
              style: pop667(size: size * 0.38, color: role.main, height: 1),
            ),
    );
    return Container(
      width: size,
      height: size,
      padding: const EdgeInsets.all(3),
      decoration: const BoxDecoration(shape: BoxShape.circle, color: Colors.white),
      child: ClipOval(
        child: url.startsWith('http')
            ? CachedNetworkImage(
                imageUrl: url,
                fit: BoxFit.cover,
                memCacheWidth: 180,
                placeholder: (_, __) => letter,
                errorWidget: (_, __, ___) => letter,
              )
            : letter,
      ),
    );
  }
}

/// 668 (Daniel, Android : « la flèche retour ne réagit pas ») — y a-t-il
/// vraiment une page SOUS celle-ci ? `Navigator.canPop()` répond pour toute
/// la pile : dès qu'une page ou une fenêtre était ouverte AU-DESSUS d'un
/// onglet et que l'onglet se redessinait (barres système, thème), il affichait une
/// flèche ; elle restait ensuite, et `maybePop()` n'avait rien à fermer.
/// Seule compte la route de la page elle-même.
bool hasPageBelow668(BuildContext context) {
  final ModalRoute<dynamic>? route = ModalRoute.of(context);
  return route != null && route.canPop && !route.isFirst;
}

/// En-tête des pages d'onglet (Chat, Réservations) : bloc pleine largeur en
/// dégradé 135° du rôle, coins bas 30, heure du téléphone en blanc. Mêmes
/// proportions que l'en-tête des accueils v2.
///
///   · [showBack] : flèche de retour (page empilée, ex. ouverte depuis la
///     PawMap) — `Navigator.maybePop` ;
///   · [name] / [avatarUrl] : la personne connectée (portrait + nom + pastille
///     du rôle), comme l'ancien en-tête du chat ;
///   · [actions] : boutons ronds à droite ([GlassButton667]).
class TabHeader667 extends StatelessWidget {
  const TabHeader667({
    super.key,
    required this.role,
    required this.title,
    this.showBack = false,
    this.name,
    this.avatarUrl = '',
    this.actions = const <Widget>[],
    this.titleKey,
    this.backLabel = '',
  });

  final String role;
  final String title;
  final bool showBack;
  final String? name;
  final String avatarUrl;
  final List<Widget> actions;
  final Key? titleKey;
  final String backLabel;

  @override
  Widget build(BuildContext context) {
    final Role667 r = D667.role(role);
    final double top = math.max(MediaQuery.paddingOf(context).top, 20) + 6;
    final bool person = name != null;
    final bool back = showBack && hasPageBelow668(context); // 668
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: StatusBar667.colored(),
      child: Container(
        key: const ValueKey<String>('tab_header667'),
        width: double.infinity,
        decoration: BoxDecoration(
          gradient: r.gradient,
          borderRadius: const BorderRadius.vertical(bottom: Radius.circular(D667.rHero)),
          boxShadow: D667.dark(context)
              ? const <BoxShadow>[]
              : <BoxShadow>[
                  BoxShadow(color: r.main.withValues(alpha: 0.18), blurRadius: 24, offset: const Offset(0, 8)),
                ],
        ),
        child: Padding(
          padding: EdgeInsets.fromLTRB(16, top, 16, 18),
          child: Row(
            children: <Widget>[
              if (back) ...<Widget>[
                GlassButton667(
                  key: const ValueKey<String>('tab_header667_back'),
                  icon: Icons.arrow_back_ios_new_rounded,
                  size: 40,
                  label: backLabel,
                  onTap: () => Navigator.of(context).maybePop(),
                ),
                const SizedBox(width: 8),
              ],
              if (person) ...<Widget>[
                HeaderFace667(url: avatarUrl, name: name!, role: r),
                const SizedBox(width: 12),
              ],
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    Text(
                      title,
                      key: titleKey,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: pop667(size: 24, color: Colors.white, letterSpacing: -0.4),
                    ),
                    if (person) ...<Widget>[
                      const SizedBox(height: 4),
                      _PersonLine667(name: name!, role: role),
                    ],
                  ],
                ),
              ),
              for (final Widget a in actions) ...<Widget>[const SizedBox(width: 8), a],
            ],
          ),
        ),
      ),
    );
  }
}

/// « Camille Durand · [Propriétaire] » en blanc sous le titre.
class _PersonLine667 extends StatelessWidget {
  const _PersonLine667({required this.name, required this.role});
  final String name;
  final String role;

  @override
  Widget build(BuildContext context) {
    final Widget pill = Container(
      constraints: const BoxConstraints(minHeight: 24),
      padding: const EdgeInsets.fromLTRB(8, 2, 9, 2),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.22),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Icon(roleIconData(role), size: 12, color: Colors.white),
          const SizedBox(width: 4),
          Flexible(
            child: OneLine657(
              child: Text(
                roleLabelKey(role).tr,
                maxLines: 1,
                softWrap: false,
                style: pop667(size: 11.5, weight: FontWeight.w600, color: Colors.white, height: 1.2, letterSpacing: 0),
              ),
            ),
          ),
        ],
      ),
    );
    return Wrap(
      spacing: 8,
      runSpacing: 4,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: <Widget>[
        if (name.trim().isNotEmpty)
          Text(
            name,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: inter667(size: 13.5, weight: FontWeight.w600, color: Colors.white, height: 1.25),
          ),
        pill,
      ],
    );
  }
}

// ═══════════════════════════════ Feuilles ═══════════════════════════════

/// Forme des feuilles du bas 667 : crème, coins hauts 32.
ShapeBorder sheetShape667() => const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(D667.rSheet)),
    );

/// Fond des feuilles 667 (crème / brun foncé).
Color sheetColor667(BuildContext context) => D667.card(context);

/// Poignée d'une feuille : pilule pâle de la couleur du rôle.
class SheetHandle667 extends StatelessWidget {
  const SheetHandle667({super.key, required this.accent});
  final Color accent;

  @override
  Widget build(BuildContext context) => Center(
        child: Container(
          width: 44,
          height: 5,
          decoration: BoxDecoration(
            color: D667.tint(context, accent),
            borderRadius: BorderRadius.circular(3),
          ),
        ),
      );
}

/// Ligne d'action d'une feuille : case d'icône teintée + libellé (+ sous-titre).
class SheetRow667 extends StatelessWidget {
  const SheetRow667({
    super.key,
    required this.icon,
    required this.label,
    required this.accent,
    required this.onTap,
    this.subtitle,
    this.danger = false,
    this.highlight = false,
  });

  final IconData icon;
  final String label;
  final String? subtitle;
  final Color accent;
  final VoidCallback onTap;

  /// Action destructive : rouge (supprimer, signaler).
  final bool danger;

  /// Case d'icône pleine (dégradé) au lieu de la teinte pâle.
  final bool highlight;

  static const Color _red = Color(0xFFD92D20);

  @override
  Widget build(BuildContext context) {
    final Color a = danger ? _red : accent;
    final Role667 r = D667.of(a);
    final Color fg = danger
        ? (D667.dark(context) ? const Color(0xFFFF9A8F) : _red)
        : D667.ink(context);
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 56),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 7),
            child: Row(
              children: <Widget>[
                Container(
                  width: 42,
                  height: 42,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: highlight ? null : D667.tint(context, a),
                    gradient: highlight ? r.gradient : null,
                    borderRadius: BorderRadius.circular(D667.rIcon),
                  ),
                  child: Icon(icon,
                      size: 21, color: highlight ? Colors.white : D667.accent(context, a)),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      Text(label, style: inter667(size: 15, weight: FontWeight.w600, color: fg, height: 1.25)),
                      if ((subtitle ?? '').trim().isNotEmpty) ...<Widget>[
                        const SizedBox(height: 2),
                        Text(subtitle!, style: inter667(size: 12.5, color: D667.soft(context), height: 1.3)),
                      ],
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

// ═══════════════════════════════ Pastilles ═══════════════════════════════

/// Compteur de non-lus : pilule en dégradé du rôle, chiffre blanc.
class UnreadBadge667 extends StatelessWidget {
  const UnreadBadge667({super.key, required this.count, required this.accent});
  final int count;
  final Color accent;

  @override
  Widget build(BuildContext context) {
    final Role667 r = D667.of(accent);
    return Container(
      constraints: const BoxConstraints(minWidth: 24, minHeight: 24),
      padding: const EdgeInsets.symmetric(horizontal: 7),
      alignment: Alignment.center,
      decoration: BoxDecoration(
        gradient: r.gradient,
        borderRadius: BorderRadius.circular(12),
        boxShadow: D667.dark(context)
            ? const <BoxShadow>[]
            : <BoxShadow>[BoxShadow(color: r.main.withValues(alpha: 0.28), blurRadius: 8, offset: const Offset(0, 3))],
      ),
      child: Text(
        count > 99 ? '99+' : '$count',
        textAlign: TextAlign.center,
        style: inter667(size: 12, weight: FontWeight.w800, color: Colors.white, height: 1.1),
      ),
    );
  }
}

/// Séparateur de jour d'une discussion : pastille pâle du rôle.
class DayPill667 extends StatelessWidget {
  const DayPill667({super.key, required this.label, required this.accent});
  final String label;
  final Color accent;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
        decoration: BoxDecoration(
          color: D667.tint(context, accent),
          borderRadius: BorderRadius.circular(999),
        ),
        child: Text(
          label,
          style: inter667(size: 12, weight: FontWeight.w700, color: D667.onTint(context, accent), height: 1.2),
        ),
      );
}
