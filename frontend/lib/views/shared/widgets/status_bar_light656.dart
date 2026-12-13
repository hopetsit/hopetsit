import 'package:hopetsit/utils/app_colors.dart';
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
  static SystemUiOverlayStyle styleFor({required bool dark}) =>
      SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        // Android : couleur des icônes ; iOS : luminosité du FOND.
        statusBarIconBrightness: dark ? Brightness.light : Brightness.dark,
        statusBarBrightness: dark ? Brightness.dark : Brightness.light,
        systemNavigationBarColor: AppColors.scaffoldLightForRole(),
        systemNavigationBarIconBrightness: Brightness.dark,
        systemNavigationBarDividerColor: AppColors.scaffoldLightForRole(),
        systemNavigationBarContrastEnforced: true,
      );

  @override
  Widget build(BuildContext context) {
    final bool dark = Theme.of(context).brightness == Brightness.dark;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: styleFor(dark: dark),
      child: child,
    );
  }
}
