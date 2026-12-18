import 'package:hopetsit/utils/status_bar667.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// 656 (PAM, vu au simulateur le 06/12) — sur les écrans à fond CLAIR sans
/// en-tête (page d'ouverture sans compte, connexion), l'heure et les icônes
/// de la barre d'état restaient BLANCHES, donc presque invisibles.
/// Ce widget impose des icônes sombres sur fond clair (et claires en thème
/// sombre) tant que l'écran est affiché. La barre de navigation Android garde
/// exactement le style posé dans main.dart. À ne pas mettre sur un écran à
/// en-tête coloré : c'est l'en-tête qui décide.
class StatusBarLight656 extends StatelessWidget {
  const StatusBarLight656({super.key, required this.child});

  final Widget child;

  /// Style pour un écran dont le fond est clair ([dark] = false) ou sombre.
  /// Pure.
  /// 667 — même règle que toute l'app (utils/status_bar667.dart).
  static SystemUiOverlayStyle styleFor({required bool dark}) =>
      StatusBar667.style(paleBackground: !dark);

  @override
  Widget build(BuildContext context) {
    final bool dark = Theme.of(context).brightness == Brightness.dark;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: styleFor(dark: dark),
      child: child,
    );
  }
}
