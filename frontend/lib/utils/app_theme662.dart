// 662 — Daniel (11/12/2026) : « c'est toute l'app sans gris, la couleur gris
// est interdite sur toute l'app et site web ».
//
// `ColorScheme.fromSeed` tire ses NEUTRES (surface, surfaceContainer*,
// outline, outlineVariant, onSurfaceVariant, inverseSurface, shadow, scrim)
// d'une palette de chroma 4-8 : des gris à peine chauds. Ce sont eux qui
// ressortent dans tout ce que l'app n'habille pas elle-même (Divider, Chip,
// Slider inactif, TabBar inactive, SnackBar, feuilles, dialogues, sélecteurs
// de date et d'heure, états désactivés). Ici chaque neutre est REDÉRIVÉ de la
// couleur du profil actif (propriétaire #C92A12, gardien #2563EB, promeneur
// #16A34A) : fonds clairs à écart de canaux ≥ 14, traits et textes atténués
// ≥ 24, encres foncées teintées au lieu du noir.
//
// Habillage seul : la couleur primaire (boutons, accents) reste celle de la
// marque, comme avant.
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/paw_menu_theme.dart';
import 'package:hopetsit/widgets/paw_button_kit.dart';

class AppTheme662 {
  AppTheme662._();

  static Color? _syncedTint;

  /// Teinte du profil à appliquer au thème sombre (null = celle du lancement).
  static final ValueNotifier<Color?> nightTint = ValueNotifier<Color?>(null);

  /// Enveloppe l'app : en mode sombre, thème recalculé à la teinte du profil.
  static Widget followNight(BuildContext context, Widget child) =>
      ValueListenableBuilder<Color?>(
        valueListenable: nightTint,
        child: child,
        builder: (BuildContext c, Color? t, Widget? w) {
          final ThemeData now = Theme.of(c);
          return Theme(
            data: t == null || now.brightness != Brightness.dark ? now : dark(tint: t),
            child: w!,
          );
        },
      );

  /// Teinte du thème clair construit au lancement (main.dart).
  static Color? _launchTint;

  /// 662 — le thème Material est calculé au lancement avec la couleur du
  /// profil actif. Après un CHANGEMENT DE PROFIL sans redémarrage, on le
  /// recalcule (clair et sombre), sinon séparateurs, voiles et états par
  /// défaut garderaient la teinte de l'ancien profil. Sans effet si la teinte
  /// n'a pas changé. Appelé au montage du menu principal.
  static void syncWithRole() {
    final Color tint = AppColors.activeRoleAccent();
    // 666 — on compare à la teinte VRAIMENT posée au lancement. Avant, le premier
    // montage la supposait juste : après une connexion gardien ou promeneur dans
    // une app neuve, le thème restait orange (voile des feuilles en brique).
    if ((_syncedTint ?? _launchTint) == tint) {
      _syncedTint = tint;
      return;
    }
    _syncedTint = tint;
    try {
      // ZOE 662 (phase 5) — NE PAS appeler Get.changeTheme(dark(...)) : dans get 4.7.3,
      // GetMaterialController.setTheme met un thème SOMBRE dans `theme` (le thème clair)
      // tant que son `darkTheme` interne est null (il l'est toujours ici, le thème sombre
      // étant passé au widget). Vu au simulateur : après un changement de profil en mode
      // clair, toute l'app passait en sombre. Le thème sombre garde la teinte du lancement.
      Get.changeTheme(light(tint: tint));
    } catch (_) {/* hors GetMaterialApp (tests) : rien à recalculer */}
    // 666 — le thème SOMBRE suit aussi le profil : il est remplacé dans le
    // `builder` de l'app (main.dart), jamais par Get.changeTheme (voir plus haut).
    nightTint.value = tint;
  }

  static const Color _white = Color(0xFFFFFFFF);
  static const Color _black = Color(0xFF000000);

  /// Blanc lavé de la teinte [t] (0 = blanc, 1 = teinte pleine).
  static Color wash(Color tint, double t) => AppColors.wash(tint, t);

  /// Encre : la teinte assombrie vers le noir de [t].
  static Color ink(Color tint, double t) => Color.lerp(tint, _black, t)!;

  /// Fond foncé teinté (mode sombre) : noir relevé de [t] vers la teinte.
  static Color night(Color tint, double t) => Color.lerp(_black, tint, t)!;

  // ── Schémas ────────────────────────────────────────────────────────────

  static ColorScheme lightScheme(Color tint) {
    final base = ColorScheme.fromSeed(
      seedColor: AppColors.primaryColor,
      brightness: Brightness.light,
    );
    return base.copyWith(
      primary: AppColors.primaryColor,
      onPrimary: _white,
      secondary: ink(tint, 0.25),
      onSecondary: _white,
      secondaryContainer: wash(tint, 0.22),
      onSecondaryContainer: ink(tint, 0.65),
      tertiary: ink(tint, 0.10),
      onTertiary: _white,
      tertiaryContainer: wash(tint, 0.18),
      onTertiaryContainer: ink(tint, 0.65),
      surface: _white,
      onSurface: ink(tint, 0.80),
      onSurfaceVariant: ink(tint, 0.45),
      surfaceDim: wash(tint, 0.24),
      surfaceBright: _white,
      surfaceContainerLowest: _white,
      surfaceContainerLow: wash(tint, 0.11),
      surfaceContainer: wash(tint, 0.13),
      surfaceContainerHigh: wash(tint, 0.16),
      surfaceContainerHighest: wash(tint, 0.20),
      outline: wash(tint, 0.55),
      outlineVariant: wash(tint, 0.28),
      inverseSurface: ink(tint, 0.72),
      onInverseSurface: wash(tint, 0.10),
      inversePrimary: wash(AppColors.primaryColor, 0.55),
      shadow: ink(tint, 0.55),
      scrim: ink(tint, 0.78),
      surfaceTint: Colors.transparent,
    );
  }

  static ColorScheme darkScheme(Color tint) {
    final base = ColorScheme.fromSeed(
      seedColor: AppColors.primaryColor,
      brightness: Brightness.dark,
    );
    return base.copyWith(
      secondary: wash(tint, 0.45),
      onSecondary: night(tint, 0.20),
      secondaryContainer: night(tint, 0.45),
      onSecondaryContainer: wash(tint, 0.15),
      tertiary: wash(tint, 0.35),
      onTertiary: night(tint, 0.20),
      tertiaryContainer: night(tint, 0.40),
      onTertiaryContainer: wash(tint, 0.15),
      surface: night(tint, 0.14),
      onSurface: wash(tint, 0.12),
      onSurfaceVariant: wash(tint, 0.35),
      surfaceDim: night(tint, 0.12),
      surfaceBright: night(tint, 0.34),
      surfaceContainerLowest: night(tint, 0.09),
      surfaceContainerLow: night(tint, 0.17),
      surfaceContainer: night(tint, 0.20),
      surfaceContainerHigh: night(tint, 0.24),
      surfaceContainerHighest: night(tint, 0.28),
      outline: Color.lerp(night(tint, 0.30), wash(tint, 0.35), 0.45),
      outlineVariant: night(tint, 0.40),
      inverseSurface: wash(tint, 0.10),
      onInverseSurface: ink(tint, 0.80),
      inversePrimary: AppColors.primaryColor,
      shadow: ink(tint, 0.78),
      scrim: ink(tint, 0.80),
      surfaceTint: Colors.transparent,
    );
  }

  /// Couleur d'un jour ou d'une année : choisi, indisponible, ordinaire.
  static WidgetStateProperty<Color?> _days668(ColorScheme cs, Color off) =>
      WidgetStateProperty.resolveWith((Set<WidgetState> s) {
        if (s.contains(WidgetState.selected)) return cs.onPrimary;
        if (s.contains(WidgetState.disabled)) return off;
        return cs.onSurface;
      });

  // ── Thèmes complets ────────────────────────────────────────────────────

  /// Thème clair. [tint] = couleur du profil actif ; [fonts] = false dans les
  /// tests qui ne chargent pas les polices Google.
  static ThemeData light({Color? tint, bool fonts = true}) {
    final t = tint ?? AppColors.activeRoleAccent();
    if (tint == null) _launchTint = t;
    final cs = lightScheme(t);
    return ThemeData(
      brightness: Brightness.light,
      // v23.1 part 20 — pas de vague Material autour des onglets du menu.
      splashFactory: NoSplash.splashFactory,
      splashColor: Colors.transparent,
      highlightColor: Colors.transparent,
      colorScheme: cs,
      // v585 (bug 9) — menus déroulants et contextuels sur un blanc chaud.
      canvasColor: PawMenuColors.paperLight,
      focusColor: Colors.transparent,
      hoverColor: AppColors.primaryColor.withValues(alpha: 0.06),
      popupMenuTheme: PawMenuThemes(dark: false).popup,
      menuTheme: PawMenuThemes(dark: false).menu,
      dropdownMenuTheme: PawMenuThemes(dark: false).dropdownMenu,
      primaryColor: AppColors.primaryColor,
      // v449 — fond de repli teinté par rôle (les pages posent le leur).
      scaffoldBackgroundColor: AppColors.scaffoldLightForRole(),
      // 662 — valeurs « héritées » de ThemeData (noir / blanc translucides
      // par défaut = gris) remplacées par des tons du profil.
      disabledColor: wash(t, 0.45),
      hintColor: Color.lerp(cs.onSurfaceVariant, _white, 0.25),
      unselectedWidgetColor: cs.onSurfaceVariant,
      dividerColor: cs.outlineVariant,
      shadowColor: cs.shadow,
      secondaryHeaderColor: wash(t, 0.11),
      appBarTheme: AppBarTheme(
        // 662 — barre du haut au pâle du profil (jamais un blanc à plat).
        backgroundColor: AppColors.scaffoldLightForRole(),
        elevation: 0,
        scrolledUnderElevation: 0.5,
        surfaceTintColor: Colors.transparent,
        shadowColor: cs.shadow.withValues(alpha: 0.25),
        iconTheme: const IconThemeData(color: AppColors.primaryColor),
        titleTextStyle: fonts
            ? GoogleFonts.poppins(
                fontWeight: FontWeight.w700,
                fontSize: 18,
                color: AppColors.blackColor,
              )
            : const TextStyle(
                fontWeight: FontWeight.w700,
                fontSize: 18,
                color: AppColors.blackColor,
              ),
      ),
      cardColor: AppColors.cardFor(t), // 662 — plus de carte en blanc pur à plat
      useMaterial3: true,
      // v571 — Inter partout.
      textTheme: fonts
          ? GoogleFonts.interTextTheme(
              Typography.blackMountainView.apply(
                bodyColor: AppColors.blackColor,
                displayColor: AppColors.blackColor,
              ),
            )
          : Typography.blackMountainView.apply(
              bodyColor: AppColors.blackColor,
              displayColor: AppColors.blackColor,
            ),
      listTileTheme: const ListTileThemeData(
        textColor: AppColors.blackColor,
        iconColor: AppColors.grey700Color,
      ),
      radioTheme: RadioThemeData(
        fillColor: WidgetStateProperty.resolveWith((states) {
          if (states.contains(WidgetState.disabled)) return wash(t, 0.35);
          if (states.contains(WidgetState.selected)) {
            return AppColors.primaryColor;
          }
          return ink(t, 0.45);
        }),
      ),
      checkboxTheme: CheckboxThemeData(
        fillColor: WidgetStateProperty.resolveWith((states) {
          if (states.contains(WidgetState.disabled)) return wash(t, 0.20);
          if (states.contains(WidgetState.selected)) {
            return AppColors.primaryColor;
          }
          return AppColors.whiteColor;
        }),
        checkColor: WidgetStateProperty.all(AppColors.whiteColor),
        side: BorderSide(color: ink(t, 0.45), width: 1.5),
      ),
      switchTheme: SwitchThemeData(
        thumbColor: WidgetStateProperty.resolveWith((states) =>
            states.contains(WidgetState.selected)
                ? AppColors.primaryColor
                : wash(t, 0.60)),
        // v578 — piste ÉTEINTE en teinte pleine (jamais 30 % sur blanc).
        trackColor: WidgetStateProperty.resolveWith((states) =>
            states.contains(WidgetState.selected)
                ? AppColors.primaryColor.withValues(alpha: 0.4)
                : wash(t, 0.22)),
        trackOutlineColor: WidgetStateProperty.resolveWith((states) =>
            states.contains(WidgetState.selected)
                ? Colors.transparent
                : wash(t, 0.45)),
      ),
      inputDecorationTheme: InputDecorationTheme(
        labelStyle: const TextStyle(color: AppColors.grey700Color),
        hintStyle: TextStyle(color: Color.lerp(cs.onSurfaceVariant, _white, 0.25)),
      ),
      dividerTheme: DividerThemeData(color: cs.outlineVariant),
      sliderTheme: SliderThemeData(
        activeTrackColor: AppColors.primaryColor,
        inactiveTrackColor: wash(t, 0.25),
        thumbColor: AppColors.primaryColor,
        disabledActiveTrackColor: wash(t, 0.40),
        disabledInactiveTrackColor: wash(t, 0.16),
        disabledThumbColor: wash(t, 0.45),
        inactiveTickMarkColor: wash(t, 0.45),
        overlayColor: AppColors.primaryColor.withValues(alpha: 0.12),
      ),
      tabBarTheme: TabBarThemeData(
        labelColor: AppColors.primaryColor,
        unselectedLabelColor: cs.onSurfaceVariant,
        indicatorColor: AppColors.primaryColor,
        dividerColor: cs.outlineVariant,
        overlayColor: WidgetStateProperty.all(Colors.transparent),
      ),
      progressIndicatorTheme: ProgressIndicatorThemeData(
        color: AppColors.primaryColor,
        linearTrackColor: wash(t, 0.20),
        circularTrackColor: Colors.transparent,
      ),
      chipTheme: ChipThemeData(
        backgroundColor: wash(t, 0.11),
        selectedColor: wash(t, 0.24),
        disabledColor: wash(t, 0.08),
        secondarySelectedColor: wash(t, 0.24),
        side: BorderSide(color: cs.outlineVariant),
        checkmarkColor: AppColors.primaryColor,
        labelStyle: TextStyle(color: cs.onSurface),
        secondaryLabelStyle: TextStyle(color: cs.onSurface),
        shadowColor: cs.shadow,
        surfaceTintColor: Colors.transparent,
      ),
      snackBarTheme: SnackBarThemeData(
        backgroundColor: cs.inverseSurface,
        contentTextStyle: const TextStyle(color: AppColors.whiteColor),
        actionTextColor: cs.inversePrimary,
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: AppColors.cream, // 667 — feuilles sur la crème
        modalBackgroundColor: AppColors.cream,
        surfaceTintColor: Colors.transparent,
        dragHandleColor: cs.outlineVariant,
        modalBarrierColor: AppColors.modalBarrierFor(t),
        shadowColor: cs.shadow,
      ),
      // 668 — flèche de mois éteinte : teintée, jamais l'encre délavée (grise).
      iconButtonTheme: IconButtonThemeData(style: IconButton.styleFrom(disabledForegroundColor: wash(t, 0.50))),
      datePickerTheme: DatePickerThemeData(
        backgroundColor: D667.cardLight,
        // 668 — mois, années et jours passés : Material les grisait.
        subHeaderForegroundColor: cs.onSurfaceVariant,
        dayForegroundColor: _days668(cs, wash(t, 0.50)),
        yearForegroundColor: _days668(cs, wash(t, 0.50)),
        surfaceTintColor: Colors.transparent,
        headerForegroundColor: cs.onSurface,
        dividerColor: cs.outlineVariant,
        weekdayStyle: TextStyle(color: cs.onSurfaceVariant),
        shadowColor: cs.shadow,
      ),
      timePickerTheme: TimePickerThemeData(
        backgroundColor: D667.cardLight,
        dialBackgroundColor: wash(t, 0.14),
        hourMinuteColor: wash(t, 0.14),
        dayPeriodBorderSide: BorderSide(color: cs.outlineVariant),
      ),
      // v569 / v585 (lot D) — boutons sans gris (`PawMaterialButtonThemes`).
      elevatedButtonTheme: PawMaterialButtonThemes(accent: AppColors.primaryColor, dark: false).elevated,
      filledButtonTheme: PawMaterialButtonThemes(accent: AppColors.primaryColor, dark: false).filled,
      outlinedButtonTheme: PawMaterialButtonThemes(accent: AppColors.primaryColor, dark: false).outlined,
      textButtonTheme: PawMaterialButtonThemes(accent: AppColors.primaryColor, dark: false).text,
      dialogTheme: DialogThemeData(
        backgroundColor: D667.cardLight,
        surfaceTintColor: Colors.transparent,
        barrierColor: AppColors.modalBarrierFor(t),
        shadowColor: cs.shadow,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.all(Radius.circular(22)),
        ),
        titleTextStyle: const TextStyle(
          color: AppColors.blackColor,
          fontSize: 18,
          fontWeight: FontWeight.w600,
        ),
        contentTextStyle: const TextStyle(
          color: AppColors.blackColor,
          fontSize: 14,
          fontWeight: FontWeight.w400,
        ),
      ),
    );
  }

  /// Thème sombre : fonds foncés teintés du profil, jamais de blanc translucide.
  static ThemeData dark({Color? tint, bool fonts = true}) {
    final t = tint ?? AppColors.activeRoleAccent();
    final cs = darkScheme(t);
    return ThemeData(
      brightness: Brightness.dark,
      colorScheme: cs,
      primaryColor: AppColors.primaryColor,
      scaffoldBackgroundColor: AppColors.scaffoldDarkForRole(),
      splashColor: AppColors.primaryColor.withValues(alpha: 0.12),
      highlightColor: Colors.transparent,
      // v585 (bug 9) — menus en encre foncée chaude.
      popupMenuTheme: PawMenuThemes(dark: true).popup,
      menuTheme: PawMenuThemes(dark: true).menu,
      dropdownMenuTheme: PawMenuThemes(dark: true).dropdownMenu,
      canvasColor: PawMenuColors.paperDark,
      focusColor: Colors.transparent,
      hoverColor: AppColors.primaryColor.withValues(alpha: 0.10),
      cardColor: AppColors.cardDarkForRole(),
      dividerColor: AppColors.dividerDarkForRole(),
      disabledColor: night(t, 0.55),
      hintColor: cs.onSurfaceVariant,
      unselectedWidgetColor: cs.onSurfaceVariant,
      shadowColor: cs.shadow,
      secondaryHeaderColor: night(t, 0.20),
      appBarTheme: AppBarTheme(
        backgroundColor: AppColors.surfaceDarkForRole(),
        elevation: 0,
        scrolledUnderElevation: 0.5,
        surfaceTintColor: Colors.transparent,
        shadowColor: cs.shadow,
        iconTheme: const IconThemeData(color: AppColors.primaryColor),
        titleTextStyle: fonts
            ? GoogleFonts.poppins(
                fontWeight: FontWeight.w700,
                fontSize: 18,
                color: AppColors.textPrimaryDark,
              )
            : const TextStyle(
                fontWeight: FontWeight.w700,
                fontSize: 18,
                color: AppColors.textPrimaryDark,
              ),
      ),
      textTheme: fonts
          ? GoogleFonts.interTextTheme(
              Typography.whiteMountainView.apply(
                bodyColor: AppColors.textPrimaryDark,
                displayColor: AppColors.textPrimaryDark,
              ),
            )
          : Typography.whiteMountainView.apply(
              bodyColor: AppColors.textPrimaryDark,
              displayColor: AppColors.textPrimaryDark,
            ),
      listTileTheme: const ListTileThemeData(
        textColor: AppColors.textPrimaryDark,
        iconColor: AppColors.textPrimaryDark,
      ),
      radioTheme: RadioThemeData(
        fillColor: WidgetStateProperty.resolveWith((states) {
          if (states.contains(WidgetState.disabled)) return night(t, 0.55);
          if (states.contains(WidgetState.selected)) {
            return Color.lerp(AppColors.primaryColor, _white, 0.25);
          }
          return cs.onSurfaceVariant;
        }),
      ),
      checkboxTheme: CheckboxThemeData(
        fillColor: WidgetStateProperty.resolveWith((states) {
          if (states.contains(WidgetState.disabled)) return night(t, 0.40);
          if (states.contains(WidgetState.selected)) {
            return AppColors.primaryColor;
          }
          return Colors.transparent;
        }),
        checkColor: WidgetStateProperty.all(AppColors.whiteColor),
        side: BorderSide(color: cs.onSurfaceVariant, width: 1.5),
      ),
      switchTheme: SwitchThemeData(
        thumbColor: WidgetStateProperty.resolveWith((states) =>
            states.contains(WidgetState.selected)
                ? AppColors.primaryColor
                : cs.onSurfaceVariant),
        trackColor: WidgetStateProperty.resolveWith((states) =>
            states.contains(WidgetState.selected)
                ? AppColors.primaryColor.withValues(alpha: 0.45)
                : night(t, 0.40)),
        trackOutlineColor: WidgetStateProperty.resolveWith((states) =>
            states.contains(WidgetState.selected)
                ? Colors.transparent
                : cs.outline),
      ),
      inputDecorationTheme: InputDecorationTheme(
        labelStyle: const TextStyle(color: AppColors.textSecondaryDark),
        hintStyle: const TextStyle(color: AppColors.textSecondaryDark),
        filled: true,
        fillColor: AppColors.cardDarkForRole(),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: AppColors.dividerDarkForRole()),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: AppColors.dividerDarkForRole()),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: AppColors.primaryColor, width: 1.5),
        ),
      ),
      dividerTheme: DividerThemeData(color: AppColors.dividerDarkForRole()),
      sliderTheme: SliderThemeData(
        activeTrackColor: AppColors.primaryColor,
        inactiveTrackColor: night(t, 0.45),
        thumbColor: AppColors.primaryColor,
        disabledActiveTrackColor: night(t, 0.50),
        disabledInactiveTrackColor: night(t, 0.30),
        disabledThumbColor: night(t, 0.55),
        inactiveTickMarkColor: cs.onSurfaceVariant,
        overlayColor: AppColors.primaryColor.withValues(alpha: 0.16),
      ),
      tabBarTheme: TabBarThemeData(
        labelColor: Color.lerp(AppColors.primaryColor, _white, 0.35),
        unselectedLabelColor: cs.onSurfaceVariant,
        indicatorColor: Color.lerp(AppColors.primaryColor, _white, 0.35),
        dividerColor: AppColors.dividerDarkForRole(),
        overlayColor: WidgetStateProperty.all(Colors.transparent),
      ),
      progressIndicatorTheme: ProgressIndicatorThemeData(
        color: AppColors.primaryColor,
        linearTrackColor: night(t, 0.40),
        circularTrackColor: Colors.transparent,
      ),
      chipTheme: ChipThemeData(
        backgroundColor: night(t, 0.24),
        selectedColor: night(t, 0.45),
        disabledColor: night(t, 0.17),
        secondarySelectedColor: night(t, 0.45),
        side: BorderSide(color: cs.outlineVariant),
        checkmarkColor: Color.lerp(AppColors.primaryColor, _white, 0.35),
        labelStyle: TextStyle(color: cs.onSurface),
        secondaryLabelStyle: TextStyle(color: cs.onSurface),
        shadowColor: cs.shadow,
        surfaceTintColor: Colors.transparent,
      ),
      snackBarTheme: SnackBarThemeData(
        backgroundColor: cs.inverseSurface,
        contentTextStyle: TextStyle(color: cs.onInverseSurface),
        actionTextColor: AppColors.primaryColor,
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: AppColors.cardDarkForRole(),
        modalBackgroundColor: AppColors.cardDarkForRole(),
        surfaceTintColor: Colors.transparent,
        dragHandleColor: cs.outline,
        modalBarrierColor: AppColors.modalBarrierFor(t),
        shadowColor: cs.shadow,
      ),
      // 668 — flèche de mois éteinte : teintée, jamais l'encre délavée (grise).
      iconButtonTheme: IconButtonThemeData(style: IconButton.styleFrom(disabledForegroundColor: cs.outline)),
      datePickerTheme: DatePickerThemeData(
        backgroundColor: AppColors.cardDarkForRole(),
        // 668 — mois, années et jours passés : Material les grisait.
        subHeaderForegroundColor: cs.onSurfaceVariant,
        dayForegroundColor: _days668(cs, cs.outline),
        yearForegroundColor: _days668(cs, cs.outline),
        surfaceTintColor: Colors.transparent,
        headerForegroundColor: cs.onSurface,
        dividerColor: AppColors.dividerDarkForRole(),
        weekdayStyle: TextStyle(color: cs.onSurfaceVariant),
        shadowColor: cs.shadow,
      ),
      timePickerTheme: TimePickerThemeData(
        backgroundColor: AppColors.cardDarkForRole(),
        dialBackgroundColor: night(t, 0.30),
        hourMinuteColor: night(t, 0.30),
        dayPeriodBorderSide: BorderSide(color: cs.outlineVariant),
      ),
      // v569 / v585 (lot D) — mêmes thèmes de boutons qu'en clair.
      elevatedButtonTheme: PawMaterialButtonThemes(accent: AppColors.primaryColor, dark: true).elevated,
      filledButtonTheme: PawMaterialButtonThemes(accent: AppColors.primaryColor, dark: true).filled,
      outlinedButtonTheme: PawMaterialButtonThemes(accent: AppColors.primaryColor, dark: true).outlined,
      textButtonTheme: PawMaterialButtonThemes(accent: AppColors.primaryColor, dark: true).text,
      dialogTheme: DialogThemeData(
        backgroundColor: AppColors.cardDarkForRole(),
        surfaceTintColor: AppColors.cardDarkForRole(),
        barrierColor: AppColors.modalBarrierFor(t),
        shadowColor: cs.shadow,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.all(Radius.circular(22)),
        ),
        titleTextStyle: const TextStyle(
          color: AppColors.textPrimaryDark,
          fontSize: 18,
          fontWeight: FontWeight.w600,
        ),
        contentTextStyle: const TextStyle(
          color: AppColors.textPrimaryDark,
          fontSize: 14,
          fontWeight: FontWeight.w400,
        ),
      ),
      useMaterial3: true,
    );
  }
}
