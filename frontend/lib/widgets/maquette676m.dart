// 676 (lot M, PAM, 01/01/2027) — briques des maquettes de Daniel du 21/12 (« PawMap, proches et
// portefeuille »), pour « Amis et famille », « Mon portefeuille » et « Mes gains ». Même dessin que le kit
// du lot L (rond de retour, bandeau, filets), mais dans la couleur du RÔLE (ces écrans sont ceux des trois).
// HABILLAGE SEULEMENT : aucune logique, aucun appel, aucun montant calculé ici. Jetons `D667` (zéro gris).
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';

import 'package:hopetsit/localization/v565/maquette676m_i18n.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/shared/widgets/bar667.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show HomeBackdrop667;
import 'package:hopetsit/widgets/app_text.dart' show cjkFontFallback;
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// Un texte du lot, lu dans le paquet tant qu'il n'est pas branché : jamais une clé brute à l'écran.
String m676(String key) {
  final String t = key.tr;
  if (t != key) return t;
  final String lang = Get.locale?.languageCode ?? 'fr';
  return (maquette676mI18n[lang] ?? maquette676mI18n['en']!)[key] ?? key;
}

/// Dégradé FONCÉ d'un rôle : un texte blanc y reste lisible partout (4,5 et plus).
LinearGradient deepGradient676(Color accent) {
  final Color full = AppColors.textFor(accent);
  // Trop clair sous un texte blanc (rose de la famille) : la nuance foncée de la même couleur.
  final Color start = full.computeLuminance() > 0.18 ? D667.of(accent).onTint : full;
  return LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: <Color>[Color.lerp(start, D667.inkLight, 0.02)!, Color.lerp(start, D667.inkLight, 0.16)!],
  );
}

/// Rond clair à filet fin autour d'un bouton de la barre du haut (zone d'appui 48).
class Circle676 extends StatelessWidget {
  const Circle676({super.key, required this.accent, required this.child});
  final Color accent;
  final Widget child;

  @override
  Widget build(BuildContext context) => Center(
    child: Container(
      width: 40,
      height: 40,
      margin: const EdgeInsets.symmetric(horizontal: 3),
      decoration: BoxDecoration(
        color: D667.card(context),
        shape: BoxShape.circle,
        border: Border.all(color: D667.line(context, accent)),
      ),
      child: OverflowBox(maxWidth: 48, maxHeight: 48, child: child),
    ),
  );
}

/// La flèche de retour dans son rond ; null s'il n'y a rien derrière.
Widget? back676(BuildContext context, Color accent) => !Navigator.of(context).canPop()
    ? null
    : Circle676(
        accent: accent,
        child: IconButton(
          key: const ValueKey<String>('m676_back'),
          tooltip: MaterialLocalizations.of(context).backButtonTooltip,
          icon: Icon(Icons.arrow_back_ios_new_rounded, size: 18, color: D667.ink(context)),
          onPressed: () => Navigator.of(context).maybePop(),
        ),
      );

/// Page à barre du haut des maquettes ; le corps défile lui-même.
class Page676 extends StatelessWidget {
  const Page676({super.key, required this.title, required this.accent, required this.body});
  final String title;
  final Color accent;
  final Widget body;

  @override
  Widget build(BuildContext context) {
    U661.bg(context, accent: accent);
    return Scaffold(
      backgroundColor: D667.page(context),
      appBar: bar667(context, title, leading: back676(context, accent)),
      body: HomeBackdrop667(
        accent: accent,
        child: SafeArea(top: false, child: body),
      ),
    );
  }
}

/// Carte des maquettes : coins 24, filet fin du rôle, ombre douce.
class Box676 extends StatelessWidget {
  const Box676({super.key, required this.accent, required this.child, this.padding = const EdgeInsets.all(16)});
  final Color accent;
  final Widget child;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    final BorderRadius r = BorderRadius.circular(24);
    return Container(
      width: double.infinity,
      decoration: BoxDecoration(borderRadius: r, boxShadow: D667.cardShadow(context, accent)),
      child: Material(
        color: D667.card(context),
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(
          borderRadius: r,
          side: BorderSide(color: D667.line(context, accent)),
        ),
        child: Padding(padding: padding, child: child),
      ),
    );
  }
}

/// Filet fin entre deux lignes d'une carte.
class Line676m extends StatelessWidget {
  const Line676m({super.key, required this.accent});
  final Color accent;
  @override
  Widget build(BuildContext context) => Container(height: 1, color: D667.line(context, accent));
}

/// Petit téléphone ou texte agrandi : Rex plus petit, la place va aux mots.
double rexSize676(BuildContext context) =>
    MediaQuery.sizeOf(context).width / MediaQuery.textScalerOf(context).scale(1) < 330 ? 48 : 80;

/// Bandeau pâle du haut : petites capitales, titre, phrase, Rex à droite, et [below] dessous.
class Hero676m extends StatelessWidget {
  const Hero676m({
    super.key,
    required this.accent,
    this.eyebrow = '',
    required this.title,
    this.subtitle = '',
    this.pose = RexPose667.happy,
    this.below,
  });
  final Color accent;
  final String eyebrow;
  final String title;
  final String subtitle;
  final RexPose667 pose;
  final Widget? below;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: const EdgeInsetsDirectional.fromSTEB(18, 12, 14, 12),
    decoration: BoxDecoration(color: D667.tint(context, accent), borderRadius: BorderRadius.circular(D667.rCard)),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        Row(
          children: <Widget>[
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  if (eyebrow.isNotEmpty) ...<Widget>[
                    Text(
                      eyebrow.toUpperCase(),
                      style: GoogleFonts.inter(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.8,
                        height: 1.3,
                        color: D667.onTint(context, accent),
                      ).copyWith(fontFamilyFallback: cjkFontFallback),
                    ),
                    const SizedBox(height: 4),
                  ],
                  Text(title, style: T661.title(context, 19)),
                  if (subtitle.isNotEmpty) ...<Widget>[
                    const SizedBox(height: 4),
                    Text(subtitle, style: T661.secondary(context)),
                  ],
                ],
              ),
            ),
            const SizedBox(width: 10),
            Rex667(pose, size: rexSize676(context)),
          ],
        ),
        if (below != null) ...<Widget>[const SizedBox(height: 12), below!],
      ],
    ),
  );
}

/// Panneau clair collé en bas, coins ronds en haut. [inset] = la barre du téléphone (`bottom_inset.dart`).
class BottomPanel676 extends StatelessWidget {
  const BottomPanel676({super.key, required this.accent, required this.inset, required this.child});
  final Color accent;
  final double inset;
  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: EdgeInsets.fromLTRB(20, 12, 20, 12 + inset),
    decoration: BoxDecoration(
      color: D667.card(context),
      borderRadius: const BorderRadius.vertical(top: Radius.circular(28)),
      border: Border(top: BorderSide(color: D667.line(context, accent))),
      boxShadow: D667.cardShadow(context, accent),
    ),
    child: child,
  );
}
