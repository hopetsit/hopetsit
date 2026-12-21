// 672 (PAM, 21/12/2026 — Daniel après son essai réel avec son frère : « quand il dit "ton code disponible
// demain", fais un design plus joli et qui soit au-dessus »).
//
// LE bloc « Code de remise » : bandeau au dégradé du rôle (propriétaire orange, gardien bleu, promeneur
// vert), case de clé en verre, petit titre « CODE DE REMISE », puis la phrase de toujours
// (`rdvCodeOpensText661` : « Code disponible demain dès 9 h »), en blanc. Une grande clé très pâle en
// filigrane à droite. Posé EN HAUT de la fiche du rendez-vous, des cartes de Réservations, de la carte de
// l'accueil et de la fenêtre « Réservation confirmée ».
//
// HABILLAGE SEULEMENT : la phrase et ses règles de date ne changent pas (même fonction, même texte : les
// tests qui cherchent « Code disponible … » la trouvent toujours dans UN seul Text). Aucun gris : texte
// blanc sur le dégradé du rôle, en clair comme en sombre.
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';

import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/widgets/app_text.dart' show cjkFontFallback;

class CodeSoon672 extends StatelessWidget {
  const CodeSoon672({
    super.key,
    required this.text,
    required this.accent,
    this.compact = false,
    this.margin = EdgeInsets.zero,
  });

  /// La phrase déjà calculée (« Code disponible demain dès 9 h »). Vide = rien.
  final String text;

  /// Couleur du rôle de la personne qui regarde.
  final Color accent;

  /// Version des cartes (Réservations, accueil) : un peu plus basse.
  final bool compact;
  final EdgeInsetsGeometry margin;

  @override
  Widget build(BuildContext context) {
    if (text.trim().isEmpty) return const SizedBox.shrink();
    final Role667 r = D667.of(accent);
    final double tile = compact ? 38 : 46;
    final double radius = compact ? 20 : 24;
    return Semantics(
      container: true,
      label: '${'code672_eyebrow'.tr}. $text',
      excludeSemantics: true,
      child: Container(
        width: double.infinity,
        margin: margin,
        decoration: BoxDecoration(
          gradient: r.gradient,
          borderRadius: BorderRadius.circular(radius),
          boxShadow: D667.buttonShadow(context, accent),
        ),
        clipBehavior: Clip.antiAlias,
        child: Stack(
          children: <Widget>[
            // Filigrane : une grande clé très pâle, à moitié sortie du bandeau.
            Positioned(
              right: 0, // dans le cadre (le texte des cartes ne déborde jamais à droite)
              bottom: compact ? -26 : -30,
              child: Transform.rotate(
                angle: -0.5,
                child: Icon(
                  Icons.key_rounded,
                  size: compact ? 84 : 104,
                  color: Colors.white.withValues(alpha: 0.14),
                ),
              ),
            ),
            Padding(
              padding: EdgeInsets.fromLTRB(compact ? 12 : 14, compact ? 11 : 14, 16, compact ? 11 : 14),
              child: Row(
                children: <Widget>[
                  Container(
                    width: tile,
                    height: tile,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.22),
                      borderRadius: BorderRadius.circular(compact ? 13 : 15),
                      border: Border.all(color: Colors.white.withValues(alpha: 0.40)),
                    ),
                    child: Icon(Icons.key_rounded, size: compact ? 20 : 24, color: Colors.white),
                  ),
                  SizedBox(width: compact ? 11 : 13),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: <Widget>[
                        Text(
                          'code672_eyebrow'.tr.toUpperCase(),
                          style: GoogleFonts.inter(
                            fontSize: compact ? 10.5 : 11.5,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 0.7,
                            height: 1.2,
                            color: Colors.white.withValues(alpha: 0.88),
                          ).copyWith(fontFamilyFallback: cjkFontFallback),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          text,
                          style: GoogleFonts.poppins(
                            fontSize: compact ? 15 : 17,
                            fontWeight: FontWeight.w700,
                            height: 1.25,
                            letterSpacing: -0.2,
                            color: Colors.white,
                          ).copyWith(fontFamilyFallback: cjkFontFallback),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
