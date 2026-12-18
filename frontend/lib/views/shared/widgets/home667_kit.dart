// 667 (PAM, 15/12/2026) — LES PIÈCES du nouveau design des accueils (maquettes
// « accueils v2 » validées par Daniel). Jetons : `utils/design667.dart` ;
// boutons et cartes : `widgets/ui661.dart`.
//
// HABILLAGE SEULEMENT : ces widgets reçoivent des libellés déjà traduits et des
// callbacks ; ils ne lisent aucun contrôleur et ne connaissent aucune route.
import 'dart:math' as math;

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:google_fonts/google_fonts.dart';

import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/widgets/app_text.dart' show cjkFontFallback;
import 'package:hopetsit/widgets/paw_pattern_background.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// Fond des accueils : crème (brun foncé en sombre), papier peint très pâle
/// (réglage « Mon fond » respecté) et surfaces du nouveau design dessous.
class HomeBackdrop667 extends StatelessWidget {
  const HomeBackdrop667({super.key, required this.accent, required this.child});

  /// Couleur du profil (ombres, filets).
  final Color accent;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    U661.bg(context, accent: accent); // le kit retient la couleur du profil
    final bool dark = D667.dark(context);
    return ColoredBox(
      color: D667.page(context),
      child: PawPatternBackground(
        // Sur la crème, un motif bleu ou vert translucide virerait au gris :
        // motif pêche pour les trois profils.
        color: dark ? accent : AppColors.brandLight,
        paintBase: false,
        opacity: dark ? 0.07 : 0.05,
        child: Scope667(child: child),
      ),
    );
  }
}

/// Titre de section (Poppins 21) + élément à droite (lien, pastille).
class SectionTitle667 extends StatelessWidget {
  const SectionTitle667(
    this.text, {
    super.key,
    this.textKey,
    this.trailing,
    this.size = 21,
    this.padding = const EdgeInsets.fromLTRB(4, 0, 4, D667.underTitle),
  });

  final String text;
  final Key? textKey;
  final Widget? trailing;
  final double size;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    final Widget title = Text(text, key: textKey, style: T661.title(context, size));
    return Padding(
      padding: padding,
      child: trailing == null
          ? Align(alignment: AlignmentDirectional.centerStart, child: title)
          // Titre et lien sur la même ligne quand ils tiennent ; sinon le lien
          // passe dessous, à sa taille (jamais rétréci : 320 pt, allemand).
          : SizedBox(
              width: double.infinity,
              child: Wrap(
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                spacing: 10,
                children: <Widget>[title, trailing!],
              ),
            ),
    );
  }
}

/// Lien d'une section : « Voir sur la PawMap › » (zone d'appui ≥ 44).
class SectionLink667 extends StatelessWidget {
  const SectionLink667({
    super.key,
    required this.label,
    required this.accent,
    required this.onTap,
    this.chevron = true,
  });

  final String label;
  final Color accent;
  final VoidCallback? onTap;
  final bool chevron;

  @override
  Widget build(BuildContext context) {
    final Color fg = D667.accent(context, accent);
    return Semantics(
      button: true,
      label: label,
      excludeSemantics: true,
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: onTap,
        child: ConstrainedBox(
          // 48 dp : la règle des liens de l'accueil (test 661).
          constraints: const BoxConstraints(minHeight: 48),
          child: FittedBox(
            fit: BoxFit.scaleDown,
            alignment: AlignmentDirectional.centerStart,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                Text(
                  label,
                  maxLines: 1,
                  softWrap: false,
                  style: T661.bodyStrong(context, color: fg).copyWith(fontSize: 14, height: 1.2),
                ),
                if (chevron) Icon(Icons.chevron_right_rounded, size: 20, color: fg),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Pastille d'état : point plein + libellé (« À faire », « En ligne »,
/// « Paiement confirmé »). [icon] remplace le point (horloge = j'attends).
class DotPill667 extends StatelessWidget {
  const DotPill667({super.key, required this.label, required this.accent, this.icon, this.dot = true});

  final String label;
  final Color accent;
  final IconData? icon;
  final bool dot;

  @override
  Widget build(BuildContext context) {
    final Color fg = D667.onTint(context, accent);
    return Container(
      constraints: const BoxConstraints(minHeight: D667.hPill),
      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 4),
      decoration: BoxDecoration(
        color: D667.tint(context, accent),
        borderRadius: BorderRadius.circular(D667.hPill / 2),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          if (icon != null) ...<Widget>[
            Icon(icon, size: 14, color: fg),
            const SizedBox(width: 5),
          ] else if (dot) ...<Widget>[
            Container(
              width: 8,
              height: 8,
              decoration: BoxDecoration(shape: BoxShape.circle, color: D667.of(accent).main),
            ),
            const SizedBox(width: 6),
          ],
          Flexible(
            child: Text(
              label,
              style: GoogleFonts.inter(
                fontSize: 12.5,
                fontWeight: FontWeight.w700,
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

/// Case carrée arrondie d'une icône (44 px par défaut).
class IconTile667 extends StatelessWidget {
  const IconTile667({super.key, required this.icon, required this.accent, this.size = 44});
  final IconData icon;
  final Color accent;
  final double size;

  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: D667.tint(context, accent),
          borderRadius: BorderRadius.circular(size * 0.34),
        ),
        child: Icon(icon, size: size * 0.50, color: D667.accent(context, accent)),
      );
}

/// Portrait rond à anneau de la couleur du rôle : photo, sinon initiale.
class Face667 extends StatelessWidget {
  const Face667({
    super.key,
    required this.name,
    required this.accent,
    this.url = '',
    this.size = 42,
    this.icon,
    this.ring,
    this.ringWidth = 3,
  });

  final String name;
  final String url;
  final Color accent;
  final double size;

  /// Dessin à la place de l'initiale (animal sans photo).
  final IconData? icon;

  /// Anneau (défaut : la couleur du rôle).
  final Color? ring;
  final double ringWidth;

  @override
  Widget build(BuildContext context) {
    final String t = name.trim();
    final Widget letter = icon != null
        ? Icon(icon, size: size * 0.44, color: D667.onTint(context, accent))
        : Text(
            t.isEmpty ? '•' : t.characters.first.toUpperCase(),
            style: GoogleFonts.poppins(
              fontSize: size * 0.38,
              fontWeight: FontWeight.w700,
              height: 1,
              color: D667.onTint(context, accent),
            ).copyWith(fontFamilyFallback: cjkFontFallback),
          );
    final double inner = size - 2 * ringWidth;
    return Container(
      width: size,
      height: size,
      padding: EdgeInsets.all(ringWidth),
      decoration: BoxDecoration(shape: BoxShape.circle, color: ring ?? D667.of(accent).ring),
      child: ClipOval(
        child: ColoredBox(
          color: D667.slot(context, accent),
          child: Center(
            child: url.startsWith('http')
                ? Image(
                    image: CachedNetworkImageProvider(url, maxWidth: 240),
                    width: inner,
                    height: inner,
                    fit: BoxFit.cover,
                    errorBuilder: (_, __, ___) => letter,
                  )
                : letter,
          ),
        ),
      ),
    );
  }
}

/// Portraits qui se chevauchent (celui qui agit devant).
class FaceStack667 extends StatelessWidget {
  const FaceStack667({super.key, required this.faces, this.size = 42, this.overlap = 12});
  final List<Widget> faces;
  final double size;
  final double overlap;

  @override
  Widget build(BuildContext context) {
    if (faces.isEmpty) return const SizedBox.shrink();
    final double step = size - overlap;
    return SizedBox(
      width: size + step * (faces.length - 1),
      height: size,
      child: Stack(
        children: <Widget>[
          for (int i = 0; i < faces.length; i++)
            PositionedDirectional(start: step * i, child: faces[i]),
        ],
      ),
    );
  }
}

/// Petite case « libellé / valeur » (« Poids / 12 kg »).
class InfoBox667 extends StatelessWidget {
  const InfoBox667({super.key, required this.label, required this.value, required this.accent});
  final String label;
  final String value;
  final Color accent;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
          color: infoFill667(context, accent),
          borderRadius: BorderRadius.circular(D667.rInfo),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            Text(label, style: T661.caption(context, color: D667.soft(context)).copyWith(fontSize: 11.5, height: 1.2)),
            const SizedBox(height: 2),
            Text(value, style: T661.bodyStrong(context).copyWith(fontSize: 14, height: 1.3)),
          ],
        ),
      );
}

/// Fond d'une case d'information : pêche très pâle (propriétaire), teinte du
/// rôle (gardien, promeneur).
Color infoFill667(BuildContext context, Color accent) =>
    identical(D667.of(accent), D667.owner) ? D667.quiet(context) : D667.tint(context, accent);

/// Dessins des accueils. 16/12 (pack de Daniel « Rex accueil ») : les quatre
/// Rex sont des PNG transparents (jamais recadrés ni recolorés) ; les
/// portefeuilles restent en SVG.
enum Art667 { garder, promener, chienChat, promeneur, portefeuilleGardien, portefeuillePromeneur }

const Map<Art667, String> kArt667 = <Art667, String>{
  Art667.garder: 'assets/images/accueil667_rex_garder.png',
  Art667.promener: 'assets/images/accueil667_rex_promener.png',
  Art667.chienChat: 'assets/images/accueil667_rex_gardien.png',
  Art667.promeneur: 'assets/images/accueil667_rex_promeneur.png',
  Art667.portefeuilleGardien: 'assets/images/accueil667_portefeuille_gardien.svg',
  Art667.portefeuillePromeneur: 'assets/images/accueil667_portefeuille_promeneur.svg',
};

class HomeArt667 extends StatelessWidget {
  const HomeArt667(this.art, {super.key, this.width, this.height});
  final Art667 art;
  final double? width;
  final double? height;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
        child: IgnorePointer(
          child: kArt667[art]!.endsWith('.png')
              ? Image.asset(
                  kArt667[art]!,
                  width: width,
                  height: height,
                  fit: BoxFit.contain,
                  filterQuality: FilterQuality.medium,
                  excludeFromSemantics: true,
                )
              : SvgPicture.asset(
                  kArt667[art]!,
                  width: width,
                  height: height,
                  fit: BoxFit.contain,
                  excludeFromSemantics: true,
                ),
        ),
      );
}

/// Portefeuille et pièces ; les pièces portent le signe de la devise du compte
/// (« € », « $ », « £ »…), jamais un euro pour quelqu'un payé en dollars.
class WalletArt667 extends StatelessWidget {
  const WalletArt667({super.key, required this.walker, this.symbol = '€'});
  final bool walker;
  final String symbol;

  @override
  Widget build(BuildContext context) {
    final String s = symbol.trim();
    Widget coin(double cx, double cy, double size) => Positioned(
          left: cx - 14,
          top: cy - 14,
          width: 28,
          height: 28,
          child: Center(
            child: s.isEmpty || s.length > 2
                ? Icon(Icons.pets_rounded, size: size, color: const Color(0xFF24120B))
                : FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text(
                      s,
                      maxLines: 1,
                      style: GoogleFonts.poppins(
                        fontSize: size,
                        fontWeight: FontWeight.w800,
                        height: 1,
                        color: const Color(0xFF24120B),
                      ),
                    ),
                  ),
          ),
        );
    return ExcludeSemantics(
      child: SizedBox(
        width: 150,
        height: 110,
        child: Stack(
          children: <Widget>[
            HomeArt667(
              walker ? Art667.portefeuillePromeneur : Art667.portefeuilleGardien,
              width: 150,
              height: 110,
            ),
            coin(120, 30, 18),
            coin(136, 62, 12),
          ],
        ),
      ),
    );
  }
}

/// Un confetti des écrans de fête : position en fraction de la largeur, en
/// points depuis le haut.
class Confetti667 {
  const Confetti667(this.x, this.top, this.w, this.h, this.deg, this.color);
  final double x;
  final double top;
  final double w;
  final double h;
  final double deg;
  final Color color;
}

class ConfettiField667 extends StatelessWidget {
  const ConfettiField667({super.key, required this.items});
  final List<Confetti667> items;

  @override
  Widget build(BuildContext context) => Positioned.fill(
        child: IgnorePointer(
          child: ExcludeSemantics(
            child: CustomPaint(painter: _ConfettiPainter667(items)),
          ),
        ),
      );
}

class _ConfettiPainter667 extends CustomPainter {
  const _ConfettiPainter667(this.items);
  final List<Confetti667> items;

  @override
  void paint(Canvas canvas, Size size) {
    for (final Confetti667 c in items) {
      canvas.save();
      canvas.translate(size.width * c.x + c.w / 2, c.top + c.h / 2);
      canvas.rotate(c.deg * math.pi / 180);
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromCenter(center: Offset.zero, width: c.w, height: c.h),
          const Radius.circular(3),
        ),
        Paint()..color = c.color,
      );
      canvas.restore();
    }
  }

  @override
  bool shouldRepaint(_ConfettiPainter667 old) => !identical(old.items, items);
}

/// Bouton rond (fermer, options).
class RoundButton667 extends StatelessWidget {
  const RoundButton667({
    super.key,
    required this.icon,
    required this.accent,
    required this.onTap,
    required this.label,
    this.size = 40,
    this.background,
    this.foreground,
  });
  final IconData icon;
  final Color accent;
  final VoidCallback? onTap;

  /// Lu par les lecteurs d'écran.
  final String label;
  final double size;
  final Color? background;
  final Color? foreground;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        label: label,
        excludeSemantics: true,
        child: SizedBox(
          width: math.max(size, 44),
          height: math.max(size, 44),
          child: Center(
            child: Material(
              color: background ?? D667.tint(context, accent),
              shape: const CircleBorder(),
              child: InkWell(
                customBorder: const CircleBorder(),
                onTap: onTap,
                child: SizedBox(
                  width: size,
                  height: size,
                  child: Icon(icon, size: size * 0.48, color: foreground ?? D667.onTint(context, accent)),
                ),
              ),
            ),
          ),
        ),
      );
}

/// Rappel de l'accueil : case d'icône, titre, phrase, puis un ou deux boutons
/// (« Activer » / « Plus tard »). [onClose] : croix en haut à droite.
class RemindCard667 extends StatelessWidget {
  const RemindCard667({
    super.key,
    required this.icon,
    required this.accent,
    required this.title,
    required this.body,
    required this.actions,
    this.onClose,
    this.closeKey,
    this.closeLabel = '',
    this.onTap,
  });

  final IconData icon;
  final Color accent;
  final String title;
  final String body;

  /// 1 ou 2 boutons, à parts égales.
  final List<Widget> actions;
  final VoidCallback? onClose;
  final Key? closeKey;
  final String closeLabel;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Card661u(
      onTap: onTap,
      accent: accent,
      padding: const EdgeInsets.all(D667.pad),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              IconTile667(icon: icon, accent: accent),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    Text(title, style: T661.title(context, 17)),
                    if (body.isNotEmpty) ...<Widget>[
                      const SizedBox(height: 4),
                      Text(body, style: T661.secondary(context)),
                    ],
                  ],
                ),
              ),
              if (onClose != null) ...<Widget>[
                const SizedBox(width: 4),
                RoundButton667(
                  key: closeKey,
                  icon: Icons.close_rounded,
                  accent: accent,
                  size: 36,
                  background: D667.quiet(context),
                  foreground: D667.soft(context),
                  label: closeLabel,
                  onTap: onClose,
                ),
              ],
            ],
          ),
          const SizedBox(height: 14),
          if (actions.length == 1)
            actions.first
          else
            Row(
              children: <Widget>[
                for (int i = 0; i < actions.length; i++) ...<Widget>[
                  if (i > 0) const SizedBox(width: 10),
                  Expanded(child: actions[i]),
                ],
              ],
            ),
        ],
      ),
    );
  }
}
