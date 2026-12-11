import 'package:flutter/material.dart';
import 'package:get_storage/get_storage.dart';

class AppColors {
  // ── v578 — « aucun gris nulle part » (Daniel, 22/09) ──────────────────
  // Les neutres de l'app ne sont plus des gris purs ou froids : ce sont des
  // ENCRES CHAUDES tirées du rouge de marque (#C92A12), à clarté identique.
  // Tous les contrastes y GAGNENT (texte secondaire 4,95:1 → 7,3:1). Le
  // mode sombre suit la même teinte. Les noms restent `grey*` pour ne pas
  // casser les ~900 appels existants — seules les valeurs changent.

  static const Color primaryColor = Color(0xFFC92A12);
  static const Color blackColor = Color(0xFF000000);
  static const Color whiteColor = Color(0xFFFFFFFF);
  static const Color white38Color = Color(0x3EFFFFFF);
  static const Color greyColor = Color(0xFFBA7B6C);
  static const Color grey300Color = Color(0xFFE8C5BB);
  static const Color grey500Color = Color(0xFF875245);
  static const Color grey700Color = Color(0xFF4E302A);
  static const Color errorColor = Color(0xFFD32F2F);
  static const Color hintColor = Color(0xFF653F36);
  static const lightGreyColor = Color(0xFFEACAC1);
  static const textFieldBorder = Color(0xFFE8C5BB);
  // v449 — léger gris neutre (revert du jaune v448 ; le fond de page est
  // désormais teinté par RÔLE, cf scaffold()).
  static const lightGrey = Color(0xFFF9EAE5);
  static const greyText = Color(0xFF764A40);
  static const chatFieldColor = Color(0xFFF9EAE5);
  static const greenColor = Color(0xFF008000);
  // Role accents — used on SignUp cards and per-role profile screens.
  // v23.1.346 — audit codes couleur (Daniel) : canon = sitter 0xFF2563EB.
  // L'ancien 0xFF1A73E8 (bleu Google) fragmentait la charte : marqueurs map,
  // bande d'accueil et boutons service utilisaient déjà 2563EB.
  static const sitterAccent = Color(0xFF2563EB);

  // v18.9.8 — constantes rôle centralisées. Remplacer progressivement les
  // const Color(0xFF1A73E8) / Color(0xFF2563EB) / greenColor éparpillés
  // par ces références. Toujours passer par `roleAccent(role)` pour les
  // widgets qui s'adaptent au rôle courant.
  static const Color ownerAccent = primaryColor; // #EF4324 orange
  static const Color walkerAccent = Color(0xFF16A34A); // vert walker

  /// Retourne la couleur d'accent du rôle fourni.
  /// Valeurs acceptées : 'owner' | 'sitter' | 'walker'.
  /// Fallback : `primaryColor` (orange owner) si rôle inconnu.
  static Color roleAccent(String? role) {
    switch ((role ?? '').toLowerCase()) {
      case 'walker':
        return walkerAccent;
      case 'sitter':
        return sitterAccent;
      case 'owner':
        return ownerAccent;
      default:
        return primaryColor;
    }
  }

  /// v449 — accent du rôle COURANT (résolu via user_role / profil / override).
  static Color activeRoleAccent() => roleAccent(_activeRole());

  // Session v15-4 — Map Boost theme palette. Distinct from Boost (red) and
  // Premium (orange) so the user immediately sees Map Boost = "carte".
  // Blue for the entry tiers + gold for the premium tiers.
  // v354 — refonte PawSpot : l'identité produit passe du bleu au DORÉ.
  static const Color mapBoostBlue = Color(0xFFE8A00A);
  static const Color mapBoostGold = Color(0xFFF59E0B);
  static const Color mapBoostGoldDeep = Color(0xFFD97706);

  // Detail box color
  static const detailBoxColor = Color(0x1AFFBC11); // #FFBC11 with 0.1 opacity
  static const purpleLineNavigation = Color(0xFFBF32C1);

  // Sprint 6 step 1 — dark mode palette.
  static const Color backgroundDark = Color(0xFF1A0E0A);
  static const Color surfaceDark = Color(0xFF2A1712);
  static const Color cardDark = Color(0xFF33201A);
  static const Color textPrimaryDark = Color(0xFFFAECE9);
  static const Color textSecondaryDark = Color(0xFFCA9C92);
  static const Color dividerDark = Color(0xFF452A24);

  // ── Modern light palette ──
  // v449 — Daniel : « au lieu du jaune, couleur PAR RÔLE depuis l'inscription
  // jusqu'aux pages de l'app : owner orange pâle, sitter bleu pâle, walker vert
  // pâle ». Le fond de PAGE (scaffold) + le FILL des champs sont teintés selon
  // le rôle courant. Cartes restent BLANCHES. Mode SOMBRE inchangé.
  static const Color cardLight = Color(0xFFFFFFFF);

  // Fonds de page pâles par rôle.
  static const Color scaffoldOwnerLight = Color(0xFFFFF1EC); // orange pâle
  static const Color scaffoldSitterLight = Color(0xFFEAF2FD); // bleu pâle
  static const Color scaffoldWalkerLight = Color(0xFFE4F5E9); // vert pâle
  // Fill des inputs : un cran plus soutenu que le scaffold (par rôle).
  static const Color inputFillOwnerLight = Color(0xFFFCE4DC);
  static const Color inputFillSitterLight = Color(0xFFDDEAFB);
  static const Color inputFillWalkerLight = Color(0xFFDCEFE3);

  /// v449 — override de rôle posé par le wizard d'inscription (qui connaît le
  /// rôle AVANT toute auth). Sert UNIQUEMENT de fallback : une fois connecté,
  /// le rôle réel (user_role / user_profile.role) gagne, donc pas de fuite.
  /// Effacé au boot, au login (OTP) et au logout.
  static String? activeRoleOverride;

  static String _normalizeRole(String? raw) {
    final r = (raw ?? '').toLowerCase();
    if (r.contains('sitter')) return 'sitter';
    if (r.contains('walker')) return 'walker';
    if (r.contains('owner')) return 'owner';
    return '';
  }

  /// Dernier rôle lu par [_activeRole] : sert aux ombres, qui ne doivent pas
  /// toucher au stockage (un `GetStorage()` non initialisé laisse un minuteur
  /// en suspens dans les tests de widgets).
  static String? _lastKnownRole;

  static String _activeRole() {
    final r = _activeRoleRead();
    _lastKnownRole = r;
    return r;
  }

  static String _activeRoleRead() {
    try {
      final box = GetStorage();
      // 1) Rôle canonique mutable (mis à jour à chaque bascule de profil).
      final byRole = _normalizeRole(box.read<String>('user_role'));
      if (byRole.isNotEmpty) return byRole;
      // 2) Rôle embarqué dans le profil stocké.
      final p = box.read<Map>('user_profile');
      final byProfile = _normalizeRole((p?['role'] ?? '').toString());
      if (byProfile.isNotEmpty) return byProfile;
    } catch (_) {/* défensif */}
    // 3) Override d'inscription (avant auth), sinon owner.
    final ov = _normalizeRole(activeRoleOverride);
    if (ov.isNotEmpty) return ov;
    return 'owner';
  }

  // Gradient
  static const LinearGradient linearGradient = LinearGradient(
    colors: [Color(0xFFC92A12), Color(0xFF9E1F0B)], // v592 — orange foncé
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );

  // ── Theme-aware helpers ──────────────────────────────────────────
  static bool _isDark(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark;

  /// Fond de page pâle pour le rôle courant (mode clair). Public : sert aussi
  /// de fallback global dans le thème (main.dart).
  static Color scaffoldLightForRole() {
    switch (_activeRole()) {
      case 'sitter':
        return scaffoldSitterLight;
      case 'walker':
        return scaffoldWalkerLight;
      default:
        return scaffoldOwnerLight;
    }
  }

  /// Fill des inputs pâle pour le rôle courant (mode clair).
  static Color inputFillLightForRole() {
    switch (_activeRole()) {
      case 'sitter':
        return inputFillSitterLight;
      case 'walker':
        return inputFillWalkerLight;
      default:
        return inputFillOwnerLight;
    }
  }

  /// Scaffold / page background — teinté par RÔLE en mode clair (v449).
  static Color scaffold(BuildContext context) =>
      _isDark(context) ? scaffoldDarkForRole() : scaffoldLightForRole();

  // ── 662 — mode sombre teinté du PROFIL (Daniel 11/12 : « aucun gris ») ──
  // Avant : un seul brun pour les 3 profils ; le gardien et le promeneur
  // avaient donc des fonds sombres brun-gris. Encres foncées par rôle.
  static const Color backgroundDarkSitter = Color(0xFF0B1222);
  static const Color backgroundDarkWalker = Color(0xFF0A1810);
  static const Color surfaceDarkSitter = Color(0xFF13203A);
  static const Color surfaceDarkWalker = Color(0xFF12281A);
  static const Color cardDarkSitter = Color(0xFF182844);
  static const Color cardDarkWalker = Color(0xFF17301F);
  static const Color dividerDarkSitter = Color(0xFF2A3D63);
  static const Color dividerDarkWalker = Color(0xFF27482F);
  static const Color inputFillDarkOwner = Color(0xFF3A2720);
  static const Color inputFillDarkSitter = Color(0xFF1D2E4D);
  static const Color inputFillDarkWalker = Color(0xFF1B3825);

  /// 662 — rôle courant SANS relire le stockage : le dernier rôle lu par
  /// [_activeRole] (le thème et chaque fond de page le relisent), sinon
  /// l'override d'inscription, sinon propriétaire. Évite un `GetStorage()`
  /// par texte / filet (minuteur en suspens dans les tests de widgets).
  static String _roleSoft() {
    final r = _lastKnownRole ?? _normalizeRole(activeRoleOverride);
    return r.isEmpty ? 'owner' : r;
  }

  static Color _darkFor(Color owner, Color sitter, Color walker) {
    switch (_roleSoft()) {
      case 'sitter':
        return sitter;
      case 'walker':
        return walker;
      default:
        return owner;
    }
  }

  static Color scaffoldDarkForRole() =>
      _darkFor(backgroundDark, backgroundDarkSitter, backgroundDarkWalker);
  static Color surfaceDarkForRole() =>
      _darkFor(surfaceDark, surfaceDarkSitter, surfaceDarkWalker);
  static Color cardDarkForRole() =>
      _darkFor(cardDark, cardDarkSitter, cardDarkWalker);
  static Color dividerDarkForRole() =>
      _darkFor(dividerDark, dividerDarkSitter, dividerDarkWalker);
  static Color inputFillDarkForRole() =>
      _darkFor(inputFillDarkOwner, inputFillDarkSitter, inputFillDarkWalker);

  /// AppBar background
  static Color appBar(BuildContext context) =>
      _isDark(context) ? surfaceDarkForRole() : _darkFor(scaffoldOwnerLight, scaffoldSitterLight, scaffoldWalkerLight); // 662 — plus de barre blanche à plat

  /// Card / container surface
  static Color card(BuildContext context) =>
      _isDark(context) ? cardDarkForRole() : cardLightForRole();

  /// 662 (ZOE, phase 5 — mesuré au simulateur) : plus de carte en BLANC PUR à
  /// plat (Profil, wallet « Historique », dialogues). Blanc teinté du profil :
  /// rosé chez le propriétaire, bleuté chez le gardien, vert d'eau chez le
  /// promeneur — plus clair que le fond de page (11 %), jamais gris.
  static Color cardLightForRole() => Color.lerp(whiteColor, _roleNow(), 0.05)!;

  /// Primary text (titles, body)
  static Color textPrimary(BuildContext context) =>
      _isDark(context) ? textPrimaryDark : blackColor;

  /// Secondary text (subtitles, hints)
  static Color textSecondary(BuildContext context) =>
      _isDark(context) ? textSecondaryDarkForRole() : textSecondaryLightForRole();

  // 662 — textes atténués teintés du PROFIL (Daniel 11/12 : « aucun gris ») :
  // le brun du propriétaire ressortait « beige » chez le gardien (bleu) et le
  // promeneur (vert). Propriétaire : valeurs d'avant ; gardien / promeneur :
  // encres bleu nuit / vert sapin (contraste ≥ 7:1 sur leur fond pâle).
  static Color textSecondaryLightForRole() =>
      _darkFor(greyText, const Color(0xFF1F3F7A), const Color(0xFF1C5A33));
  static Color textStrongLightForRole() =>
      _darkFor(grey700Color, const Color(0xFF16305F), const Color(0xFF144526));
  static Color textTertiaryLightForRole() =>
      _darkFor(grey500Color, const Color(0xFF2F5597), const Color(0xFF2A6B41));
  static Color textSecondaryDarkForRole() =>
      _darkFor(textSecondaryDark, const Color(0xFFA9BEEB), const Color(0xFFA6D3B4));
  static Color dividerLightForRole() =>
      _darkFor(grey300Color, const Color(0xFFC6D6F6), const Color(0xFFC4E3CD));

  /// Texte secondaire APPUYÉ — même rôle que [textSecondary] mais plus
  /// contrasté en thème CLAIR (`grey700Color` #414651, la valeur qui était
  /// écrite en dur dans les libellés de formulaire). En thème sombre ce gris
  /// est quasi invisible sur #121212/#242424 : on retombe sur
  /// `textSecondaryDark`. Audit mode sombre.
  static Color textSecondaryStrong(BuildContext context) =>
      _isDark(context) ? textSecondaryDarkForRole() : textStrongLightForRole();

  /// Gris neutre d'icône / de texte tertiaire. `greyColor` (#A1A1A1) reste
  /// lisible en sombre ; ce helper existe pour `grey500Color` (#717680), qui
  /// ne l'est pas. Audit mode sombre.
  static Color textTertiary(BuildContext context) =>
      _isDark(context) ? textSecondaryDarkForRole() : textTertiaryLightForRole();

  /// Variante LISIBLE d'une couleur de marque quand elle sert de texte ou
  /// d'icône sur une surface sombre. Les couleurs de statut foncées
  /// (`#DC2626`, `#15803D`, `#C92A12`, `#B45309`…) tombent à 2-3:1 sur
  /// `#121212`/`#242424` ; on les éclaircit de 35 % vers le blanc. En thème
  /// clair la couleur est renvoyée TELLE QUELLE (aucune régression).
  /// Audit mode sombre.
  static Color accentOn(BuildContext context, Color c) =>
      _isDark(context) ? Color.lerp(c, whiteColor, 0.35)! : c;

  /// Aplat neutre derrière un média (photo en cours de chargement, vignette
  /// en erreur). `lightGrey` #F1F2F4 en clair — inchangé ; en sombre un pavé
  /// clair de 300 px éblouit, on prend `surfaceDark`. Audit mode sombre.
  /// [light] permet de conserver EXACTEMENT le gris d'origine en thème clair
  /// quand l'appelant n'utilisait pas `lightGrey` (#D9D9D9, #D5D7DA…).
  static Color mediaPlaceholder(BuildContext context, [Color? light]) =>
      _isDark(context) ? surfaceDarkForRole() : (light ?? lightGrey);

  /// Divider / border
  static Color divider(BuildContext context) =>
      _isDark(context) ? dividerDarkForRole() : dividerLightForRole();

  /// Chat field / input background — teinté par RÔLE en mode clair (v449).
  static Color inputFill(BuildContext context) =>
      _isDark(context) ? inputFillDarkForRole() : inputFillLightForRole();

  /// Subtle shadow that works in dark mode (invisible) and light mode.
  ///
  /// v23.1 part 232 — Daniel : "sa surrame le scroll est au ralenti".
  /// blurRadius reduit de 10 → 3 : un shadow blur de 10 est tres
  /// couteux GPU-side (chaque pixel doit echantilloner 10x10 voisins).
  /// 3 reste visuellement subtle mais 11x moins de samples = scroll
  /// fluide sur Oppo / low-end GPU. Aussi on retourne const list pour
  /// permettre Flutter d'identifier les cards qui partagent ce shadow.
  /// Lot D (25/09/2026) — OMBRES TEINTÉES : une ombre noire translucide sur un
  /// fond pâle donne un gris (Daniel : « aucun gris, même dans les ombres »).
  /// Toutes les ombres claires de l'app passent par cette encre chaude
  /// (rouge-brun #7A2A16) à l'alpha d'origine : même profondeur, teinte chaude.
  /// Encre des ombres = la couleur du RÔLE actif assombrie (rouge-brun chez le
  /// propriétaire, bleu nuit chez le gardien, vert sombre chez le promeneur) :
  /// une ombre chaude sur le fond bleu pâle du gardien redonnait un gris
  /// (mesure sur les captures du 25/09) ; de la même teinte que le fond, elle
  /// reste colorée.
  static const Color shadowInk = Color(0xFF7A2A16);
  static Color shadowInkForRole() {
    final role = _lastKnownRole ?? _normalizeRole(activeRoleOverride);
    if (role.isEmpty) return shadowInk;
    return Color.lerp(roleAccent(role), const Color(0xFF000000), 0.45)!;
  }
  static Color shadow(double alpha) => shadowInkForRole().withValues(alpha: alpha);

  // ── 662 — « aucun gris » (Daniel 11/12) : tons pâles du PROFIL actif ──
  // Remplacent les sables / beiges peu saturés (#F6F1EF, #EEE4E2, #ECE2DF…)
  // que Daniel voit comme du gris. Écart des canaux ≥ 14 (fonds) / ≥ 24
  // (traits), pour les 3 profils.
  static Color _roleNow() => roleAccent(_roleSoft());

  /// Fond très pâle (pastilles, encarts) : « orange / bleu / vert très pâle ».
  static Color paleForRole() => Color.lerp(whiteColor, _roleNow(), 0.11)!;

  /// Fond pâle un cran plus soutenu (cases, pistes, rails).
  static Color softForRole() => Color.lerp(whiteColor, _roleNow(), 0.17)!;

  /// Trait / bordure / séparateur clair teinté du profil.
  static Color lineLightForRole() => Color.lerp(whiteColor, _roleNow(), 0.28)!;

  /// LE voile unique des modales (feuilles, dialogues, sélecteurs de date et
  /// d'heure, GetX) : encre foncée du profil à 50 %, même teinte et même
  /// opacité partout, clair comme sombre. Posé dans le thème (AppTheme662) et
  /// passé à chaque `Get.dialog` / `Get.bottomSheet` / `barrierColor:`.
  static const double modalBarrierAlpha = 0.50;
  static Color modalBarrierFor(Color tint) =>
      Color.lerp(tint, blackColor, 0.40)!.withValues(alpha: modalBarrierAlpha);
  static Color modalBarrier() => scrim(modalBarrierAlpha);

  /// Voile de modale ou de photo : encre foncée du profil (jamais noir pur).
  static Color scrim(double alpha) {
    final role = _lastKnownRole ?? _normalizeRole(activeRoleOverride);
    final base = roleAccent(role.isEmpty ? 'owner' : role);
    return Color.lerp(base, blackColor, 0.40)!.withValues(alpha: alpha);
  }

  static const List<BoxShadow> _emptyCardShadow = [];
  static List<BoxShadow> cardShadow(BuildContext context) => _isDark(context)
      ? _emptyCardShadow
      : <BoxShadow>[
          BoxShadow(
            color: shadow(0.04), // alpha 0.04, encre du rôle (lot D)
            blurRadius: 3,
            offset: const Offset(0, 1),
          ),
        ];
}
