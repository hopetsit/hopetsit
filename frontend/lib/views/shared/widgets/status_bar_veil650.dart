import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:hopetsit/utils/status_bar667.dart';

/// 650f (PAM, 30/11/2026 — ZOE, vu à l'écran sur l'accueil gardien) — voile
/// de la zone de la barre d'état (heure, batterie) : invisible en haut de la
/// page (le hero coloré y est dessiné), il apparaît dès que le contenu
/// défile, pour que rien ne passe plus sous l'heure du téléphone. Jamais
/// tactile. [scroll] = décalage vertical du défilement principal.
class StatusBarVeil650 extends StatelessWidget {
  const StatusBarVeil650({super.key, required this.scroll, required this.color});

  final ValueListenable<double> scroll;
  final Color color;

  /// Opacité du voile pour un décalage [pixels] et une barre de [top] pt.
  /// Pure.
  static double opacityFor(double pixels, double top) {
    if (top <= 0 || pixels <= 0) return 0;
    return (pixels / top).clamp(0.0, 1.0).toDouble();
  }

  /// Icônes de la barre d'état lisibles sur [veil] (sombres sur clair). Pure.
  /// 667 — règle unique de l'app (utils/status_bar667.dart), iOS et Android.
  static SystemUiOverlayStyle overlayFor(Color veil) =>
      StatusBar667.forBackground(veil);

  @override
  Widget build(BuildContext context) {
    final top = MediaQuery.paddingOf(context).top;
    // Raccord 657 — sans barre d'état (marge du haut nulle : plein écran,
    // fenêtre partagée, paysage), rien à voiler. Toujours POSITIONNÉ : un
    // `SizedBox.shrink()` non positionné devenait le seul enfant qui donne sa
    // taille au `Stack` de `ScrollVeil656` → pile 0 × 0 → le profil entier
    // mis en page sur 0 px de large (écran vide).
    if (top <= 0) {
      return const Positioned(
        top: 0,
        left: 0,
        width: 0,
        height: 0,
        child: SizedBox.shrink(),
      );
    }
    return Positioned(
      top: 0,
      left: 0,
      right: 0,
      height: top,
      child: IgnorePointer(
        child: ValueListenableBuilder<double>(
          valueListenable: scroll,
          builder: (context, px, _) {
            final a = opacityFor(px, top);
            final box = ColoredBox(
              key: const ValueKey('status_bar_veil650'),
              color: color.withValues(alpha: a),
            );
            // Voile posé : l'heure et la batterie prennent la couleur lisible
            // sur le voile (sombres sur un voile clair) ; sinon le hero décide.
            if (a < 0.5) return box;
            return AnnotatedRegion<SystemUiOverlayStyle>(
              value: overlayFor(color),
              child: box,
            );
          },
        ),
      ),
    );
  }
}
