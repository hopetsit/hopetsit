// 676 (lot L, PAM, 01/01/2027) — briques des maquettes de Daniel du 21/12 (« De la demande à la
// remise »), écrans « Publier une demande » et « Paiement » :
//   · [BackCircle676]  : la flèche de retour dans un rond clair ;
//   · [Hero676]        : le bandeau pêche (petites capitales, titre, phrase) avec Rex ;
//   · [PhotoSquare676] : la photo de l'animal en carré arrondi ;
//   · [FactRow676]     : « libellé gras … valeur », séparés par un filet ;
//   · [Reveal676]     : montre ce qui vient d'apparaître (l'écran défile s'il le faut) ;
//   · [Focus676]       : l'encart à contour orange (« Ton code de remise »).
// HABILLAGE SEULEMENT : aucune logique, aucun appel, aucun montant calculé ici. Couleurs : jetons
// `D667` (zéro gris, clair et sombre).
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';

import 'package:hopetsit/localization/v565/maquette676l_i18n.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/widgets/app_text.dart' show cjkFontFallback;
import 'package:hopetsit/widgets/net_image620.dart';
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// Un texte du lot. Tant que le paquet n'est pas branché dans `v565_i18n.dart`, il est lu directement :
/// jamais une clé brute à l'écran.
String l676(String key) {
  final String t = key.tr;
  if (t != key) return t;
  final String lang = Get.locale?.languageCode ?? 'fr';
  return (maquette676lI18n[lang] ?? maquette676lI18n['en']!)[key] ?? key;
}

/// Rond clair à filet fin qui porte le bouton de retour [child] (48 × 48 d'appui).
class BackCircle676 extends StatelessWidget {
  const BackCircle676({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => Center(
        child: Container(
          width: 40,
          height: 40,
          margin: const EdgeInsetsDirectional.only(start: 6),
          decoration: BoxDecoration(
            color: D667.card(context),
            shape: BoxShape.circle,
            border: Border.all(color: D667.line(context, AppColors.ownerAccent)),
          ),
          child: OverflowBox(maxWidth: 48, maxHeight: 48, child: child),
        ),
      );
}

/// Bandeau pêche du haut : [eyebrow] en petites capitales, [title], [subtitle], et Rex à droite.
class Hero676 extends StatelessWidget {
  const Hero676({super.key, this.eyebrow = '', required this.title, this.subtitle = '', this.pose = RexPose667.heart, this.titleSize = 19});
  final String eyebrow;
  final String title;
  final String subtitle;
  final RexPose667 pose;
  final double titleSize;

  @override
  Widget build(BuildContext context) {
    final double scale = MediaQuery.textScalerOf(context).scale(1);
    // Petit téléphone ou texte agrandi : Rex plus petit, la place va aux mots.
    final double rex = MediaQuery.sizeOf(context).width / scale < 330 ? 48 : 80;
    return Container(
      width: double.infinity,
      padding: const EdgeInsetsDirectional.fromSTEB(18, 10, 14, 10),
      decoration: BoxDecoration(
        color: D667.tint(context, AppColors.ownerAccent),
        borderRadius: BorderRadius.circular(D667.rCard),
      ),
      child: Row(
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
                      color: D667.onTint(context, AppColors.ownerAccent),
                    ).copyWith(fontFamilyFallback: cjkFontFallback),
                  ),
                  const SizedBox(height: 4),
                ],
                Text(title, style: T661.title(context, titleSize)),
                if (subtitle.isNotEmpty) ...<Widget>[
                  const SizedBox(height: 4),
                  Text(subtitle, style: T661.secondary(context)),
                ],
              ],
            ),
          ),
          const SizedBox(width: 10),
          Rex667(pose, size: rex),
        ],
      ),
    );
  }
}

/// Photo d'un animal en carré arrondi ; sans photo, [fallback] sur la teinte pâle.
class PhotoSquare676 extends StatelessWidget {
  const PhotoSquare676({super.key, required this.url, required this.fallback, this.size = 56});
  final String url;
  final Widget fallback;
  final double size;

  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: D667.slot(context, AppColors.ownerAccent),
          borderRadius: BorderRadius.circular(size * 0.32),
          image: url.isEmpty
              ? null
              : DecorationImage(
                  image: CachedNetworkImageProvider(url, maxWidth: 240),
                  fit: BoxFit.cover,
                  onError: netImageOnError620,
                ),
        ),
        child: url.isEmpty ? fallback : null,
      );
}

/// Filet fin entre deux lignes d'une carte.
class Line676 extends StatelessWidget {
  const Line676({super.key});
  @override
  Widget build(BuildContext context) =>
      Container(height: 1, color: D667.line(context, AppColors.ownerAccent));
}

/// « Libellé gras … valeur » : la valeur à droite, sur plusieurs lignes s'il le faut.
class FactRow676 extends StatelessWidget {
  const FactRow676({super.key, required this.label, required this.value, this.money = false});
  final String label;
  final String value;

  /// Ligne de prix : libellé courant, montant gras en chiffres alignés, jamais coupé.
  final bool money;

  @override
  Widget build(BuildContext context) => LayoutBuilder(builder: (BuildContext context, BoxConstraints box) {
        // Petit téléphone et grand texte : la valeur passe sous son libellé (jamais un mot coupé en deux).
        if (!money && box.maxWidth / MediaQuery.textScalerOf(context).scale(1) < 210) {
          return Padding(
            padding: const EdgeInsets.symmetric(vertical: 9),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                Text(label, style: T661.bodyStrong(context)),
                Text(value, style: T661.body(context)),
              ],
            ),
          );
        }
        return _row(context, box.maxWidth);
      });

  Widget _row(BuildContext context, double width) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 9),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.baseline,
          textBaseline: TextBaseline.alphabetic,
          children: <Widget>[
            if (money)
              Expanded(child: Text(label, style: T661.body(context)))
            else
              ConstrainedBox(
                constraints: BoxConstraints(maxWidth: width * 0.45),
                child: Text(label, style: T661.bodyStrong(context)),
              ),
            const SizedBox(width: 12),
            if (money)
              Text(value, style: T661.amount(context).copyWith(fontWeight: FontWeight.w700))
            else
              Expanded(
                child: Text(value, textAlign: TextAlign.end, style: T661.body(context)),
              ),
          ],
        ),
      );
}

/// Encart pêche à contour orange : ce qu'il ne faut pas rater.
class Focus676 extends StatelessWidget {
  const Focus676({super.key, required this.icon, required this.title, required this.body});
  final IconData icon;
  final String title;
  final String body;

  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
        decoration: BoxDecoration(
          color: D667.tint(context, AppColors.ownerAccent),
          borderRadius: BorderRadius.circular(22),
          border: Border.all(color: D667.accent(context, AppColors.ownerAccent), width: 1.6),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            Row(
              children: <Widget>[
                Icon(icon, size: 19, color: D667.ink(context)),
                const SizedBox(width: 10),
                Expanded(child: Text(title, style: T661.bodyStrong(context))),
              ],
            ),
            const SizedBox(height: 4),
            Text(body, style: T661.secondary(context)),
          ],
        ),
      );
}

/// Ce qui vient d'apparaître plus bas (« Confirme ton e-mail », « Connexion… ») se montre tout seul :
/// la page défile juste assez, et ne bouge pas s'il est déjà visible.
class Reveal676 extends StatefulWidget {
  const Reveal676({super.key, required this.child});
  final Widget child;

  @override
  State<Reveal676> createState() => _Reveal676State();
}

class _Reveal676State extends State<Reveal676> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      Scrollable.ensureVisible(
        context,
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeOutCubic,
        alignmentPolicy: ScrollPositionAlignmentPolicy.keepVisibleAtEnd,
      );
    });
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
