// 667 — REX, le chiot de HoPetSit (pack de Daniel du 16/12, `recu_net`).
//
// Trois tailles seulement : 48 (chat, une ligne), 80 (carte), 120 (grande
// fenêtre, page vide). Jamais recadré ni recoloré. 48 = fichiers nets à la
// densité de l'écran ; 80 et 120 = les fichiers maîtres 512.
// En sombre, une pastille ronde crème derrière lui : sans elle son contour noir
// se perd dans le brun. Image décorative : cachée aux lecteurs d'écran (le
// texte à côté dit déjà l'action).
import 'package:flutter/material.dart';
import 'package:hopetsit/utils/design667.dart';

enum RexPose667 {
  /// Propriétaire, rencontre gratuite.
  heart,

  /// Gardien, garde à domicile, offre.
  house,

  /// Promeneur, balade.
  leash,

  /// Suivi en direct, lieu d'un rendez-vous.
  gps,

  /// « Ouvrir la PawMap ».
  map,

  /// Terminé, réussi, confirmé.
  happy,
}

/// La pose d'un rôle.
RexPose667 rexOf667(String role) => switch (role) {
      'walker' => RexPose667.leash,
      'sitter' => RexPose667.house,
      _ => RexPose667.heart,
    };

class Rex667 extends StatelessWidget {
  const Rex667(this.pose, {super.key, this.size = 80}) : assert(size == 48 || size == 80 || size == 120);

  final RexPose667 pose;
  final double size;

  static const Color cream = Color(0xFFFFF7F0);

  /// Place prise à l'écran (pastille comprise en sombre).
  static double boxOf(BuildContext c, double size) => D667.dark(c) ? size + 12 : size;

  @override
  Widget build(BuildContext context) {
    final bool dark = D667.dark(context);
    final String name = 'rex-${pose.name}.png';
    final Widget img = Image.asset(
      size <= 48 ? 'assets/rex/$name' : 'assets/rex/grand/$name',
      key: ValueKey<String>('rex667_${pose.name}'),
      width: dark && size > 48 ? size - 6 : size,
      height: dark && size > 48 ? size - 6 : size,
      fit: BoxFit.contain,
      filterQuality: size <= 48 ? FilterQuality.low : FilterQuality.medium,
      excludeFromSemantics: true,
    );
    return ExcludeSemantics(
      child: dark
          ? Container(
              width: size + 12,
              height: size + 12,
              alignment: Alignment.center,
              decoration: const BoxDecoration(shape: BoxShape.circle, color: cream),
              child: img,
            )
          : img,
    );
  }
}
