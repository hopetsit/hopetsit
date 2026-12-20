// 667 (ZOE, 15/12/2026 — défaut relevé par PAM sur les captures) — l'heure et
// la batterie du téléphone : UNE seule règle pour toute l'app.
//
//   fond CLAIR (pâle)           → heure FONCÉE ;
//   fond COLORÉ ou SOMBRE       → heure BLANCHE.
//
// Piège corrigé : iOS ne lit QUE `statusBarBrightness` (luminosité du FOND) et
// Android ne lit QUE `statusBarIconBrightness` (couleur des ICÔNES). Un style
// qui ne pose que l'un des deux laisse l'autre système sur la valeur
// précédente : après une feuille ou un écran à en-tête foncé, l'heure restait
// blanche sur la PawMap claire (iPhone), et noire sur un en-tête orange.
// Tous les styles de barre d'état passent donc par ici, qui pose TOUJOURS les
// deux, dans le même sens.
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';

class StatusBar667 {
  StatusBar667._();

  /// Au-dessus de cette luminance relative, un fond est « clair » (pâle) :
  /// fonds de page teintés (#FFF7F3 ≈ 0,95), crème de la carte (≈ 0,97).
  /// Les couleurs de profil (orange #E53715 ≈ 0,22, bleu #2B6AFD ≈ 0,18,
  /// vert #078A3C ≈ 0,19, orange clair #FD6D1C ≈ 0,33) restent « colorées ».
  static const double kPaleLuminance = 0.5;

  /// Le fond [bg] est-il clair (heure foncée) ? Pure.
  static bool isPale(Color bg) =>
      bg.withValues(alpha: 1).computeLuminance() >= kPaleLuminance;

  /// Style complet de la barre d'état pour un fond clair ([paleBackground])
  /// ou coloré / sombre. La barre de navigation Android garde le style de
  /// l'app (teinte pâle du profil, icônes foncées, fond opaque) sauf si
  /// l'appelant la change (PawMap : transparente).
  static SystemUiOverlayStyle style({
    required bool paleBackground,
    Color? navigationBarColor,
    Brightness? navigationBarIconBrightness,
    bool navigationBarContrastEnforced = true,
  }) {
    final bool night = navigationBarColor == null && _night670();
    final Color nav = navigationBarColor ?? (night ? D667.pageDark : AppColors.scaffoldLightForRole());
    return SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      // Android : couleur des ICÔNES.
      statusBarIconBrightness:
          paleBackground ? Brightness.dark : Brightness.light,
      // iOS : luminosité du FOND (le système en déduit la couleur de l'heure).
      statusBarBrightness: paleBackground ? Brightness.light : Brightness.dark,
      systemStatusBarContrastEnforced: false,
      systemNavigationBarColor: nav,
      systemNavigationBarDividerColor: nav,
      systemNavigationBarIconBrightness: navigationBarIconBrightness ?? (night ? Brightness.light : Brightness.dark),
      systemNavigationBarContrastEnforced: navigationBarContrastEnforced,
    );
  }

  /// 670 — l'app est-elle en thème sombre ? La barre du bas suit, quel que soit l'écran (avant : claire, icônes invisibles).
  static bool _night670() {
    try {
      final BuildContext? c = Get.context;
      return c != null && Theme.of(c).brightness == Brightness.dark;
    } catch (_) {
      return false;
    }
  }

  /// Style pour un fond de couleur [background] (en-tête, voile…).
  static SystemUiOverlayStyle forBackground(
    Color background, {
    Color? navigationBarColor,
    Brightness? navigationBarIconBrightness,
    bool navigationBarContrastEnforced = true,
  }) =>
      style(
        paleBackground: isPale(background),
        navigationBarColor: navigationBarColor,
        navigationBarIconBrightness: navigationBarIconBrightness,
        navigationBarContrastEnforced: navigationBarContrastEnforced,
      );

  /// Style d'une page ordinaire (fond de l'app, sans en-tête coloré) : clair
  /// en thème clair, sombre en thème sombre.
  /// 670 — en sombre, la barre du téléphone est sombre aussi (avant : une bande claire sous le chat, Android).
  static SystemUiOverlayStyle page(BuildContext context) {
    final bool dark = Theme.of(context).brightness == Brightness.dark;
    return style(
      paleBackground: !dark,
      navigationBarColor: dark ? D667.page(context) : null,
      navigationBarIconBrightness: dark ? Brightness.light : Brightness.dark,
    );
  }

  /// Style posé sur un en-tête de couleur (dégradé du profil, bandeau héro) :
  /// heure blanche, en clair comme en sombre.
  static SystemUiOverlayStyle colored() => style(paleBackground: false);

  /// Pose [style] sur [child] (la zone de l'écran qu'il occupe décide de la
  /// couleur de l'heure quand elle passe sous la barre d'état).
  static Widget region({required SystemUiOverlayStyle style, required Widget child}) =>
      AnnotatedRegion<SystemUiOverlayStyle>(value: style, child: child);
}
