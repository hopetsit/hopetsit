import 'package:flutter/material.dart';
import 'package:get/get.dart' show Get, GetNavigation;
import 'package:get_storage/get_storage.dart';

class AppColors {
  // ── v578 — « aucun gris nulle part » (Daniel, 22/09) ──────────────────
  // Les neutres de l'app ne sont plus des gris purs ou froids : ce sont des
  // ENCRES CHAUDES tirées du rouge de marque (#C92A12), à clarté identique.
  // Tous les contrastes y GAGNENT (texte secondaire 4,95:1 → 7,3:1). Le
  // mode sombre suit la même teinte. Les noms restent `grey*` pour ne pas
  // casser les ~900 appels existants — seules les valeurs changent.

  // ── 666 (14/12/2026) — IDENTITÉ OFFICIELLE donnée par Daniel ───────────
  // Dégradé 135° #FD6D1C → #F5551A → #E53715, encre #210702, crème #FDF6EE,
  // rose framboise #FC4076, rouge #E63131, bleu #2B6AFD, vert #09B950.
  // Aucun gris, aucun violet, aucun reflet. Mêmes valeurs que le site
  // (website/tailwind.config.ts, website/src/styles/identite1412.css).
  static const Color brandLight = Color(0xFFFD6D1C);
  static const Color brandMid = Color(0xFFF5551A);
  static const Color brandDeep = Color(0xFFE53715);
  static const Color ink = Color(0xFF210702);
  static const Color cream = Color(0xFFFDF6EE);
  static const Color raspberry = Color(0xFFFC4076);

  static const Color primaryColor = Color(0xFFE53715);
  /// Noir de l'app = le brun presque noir de la charte (jamais un noir pur).
  static const Color blackColor = ink;

  /// Les accents en TEXTE : une nuance plus foncée de la même teinte, lisible
  /// (≥ 4,5:1) sur le crème et les cartes. En fond de bouton : l'accent plein.
  static const Color ownerText = Color(0xFFCF3A0B);
  static const Color sitterText = Color(0xFF215DEB);
  /// Ambre lisible en texte (« en attente »).
  static const Color amberText = Color(0xFF9A5B00);
  static const Color walkerText = Color(0xFF077A38);
  static Color textFor(Color accent) {
    final Color t = switch (_family(accent)) {
      1 => ownerText,
      2 => sitterText,
      3 => walkerText,
      _ => accent,
    };
    // Une nuance déjà plus foncée reste telle quelle.
    return accent.computeLuminance() <= t.computeLuminance() ? accent : t;
  }

  /// Famille officielle d'une couleur : 1 orange, 2 bleu, 3 vert, 0 autre
  /// (reconnue à la teinte : des écrans portent des nuances voisines).
  static int _family(Color c) {
    final HSLColor h = HSLColor.fromColor(c);
    if (h.saturation < 0.6 || h.lightness < 0.22 || h.lightness > 0.68) return 0;
    if (h.hue >= 8 && h.hue <= 25) return 1;
    if (h.hue >= 214 && h.hue <= 230) return 2;
    if (h.hue >= 138 && h.hue <= 153) return 3;
    return 0;
  }

  /// La teinte qui sert à faire les tons PÂLES : le rouge-orangé lavé de blanc
  /// tire sur le rose ; on lave l'orange vif (et le vert vif) de la charte.
  static Color paleTint(Color accent) {
    switch (_family(accent)) {
      case 1:
        return brandLight;
      case 2:
        return sitterAccent;
      case 3:
        return const Color(0xFF09B950);
      default:
        return accent;
    }
  }

  /// Blanc lavé de l'accent (0 = blanc, 1 = teinte pleine).
  static Color wash(Color accent, double t) => Color.lerp(const Color(0xFFFFFFFF), paleTint(accent), t)!;

  /// Aplat pâle d'un accent posé sur une page ou une carte. En clair : OPAQUE
  /// (blanc lavé) — un bleu ou un vert transparent posé sur le crème donnait un
  /// gris (vu au simulateur le 14/12). En sombre : transparent, comme avant.
  static Color softTint(Color accent, double alpha) {
    bool dark = false;
    try {
      dark = Get.isDarkMode;
    } catch (_) {/* hors GetMaterialApp */}
    // Une encre (brun, bleu nuit, vert sapin) lavée de blanc donne un gris : on
    // prend la couleur franche de la même teinte (étiquette « Nouveau », 14/12).
    Color c = accent;
    if (!dark && _family(accent) == 0) {
      final HSLColor h = HSLColor.fromColor(accent);
      if (h.lightness < 0.34 || h.saturation < 0.55) {
        c = h.hue < 45
            ? brandLight
            : h.hue >= 200 && h.hue <= 240
                ? sitterAccent
                : h.hue >= 120 && h.hue <= 170
                    ? walkerAccent
                    : accent;
      }
    }
    return dark ? nightTint(c, alpha) : wash(c, alpha);
  }

  /// Aplat sombre d'un accent : même teinte, foncé, OPAQUE. Un ambre ou un rose
  /// transparent posé sur une carte bleue ou verte donnait un gris (ZOE, 14/12).
  static Color nightTint(Color accent, double alpha) {
    final HSLColor h = HSLColor.fromColor(accent);
    return HSLColor.fromAHSL(1, h.hue, h.saturation.clamp(0.50, 0.72).toDouble(),
            (0.10 + alpha * 0.42).clamp(0.10, 0.24).toDouble())
        .toColor();
  }

  /// Texte posé sur un aplat : encre brune sur le doré, blanc ailleurs (blanc
  /// sur doré = contraste 2, illisible — ZOE, 14/12).
  static Color onFill(Color fill) =>
      fill.computeLuminance() > 0.325 ? ink : whiteColor;

  /// Fond de page sombre de la couleur donnée (même encre que les onglets).
  static Color nightPageFor(Color accent) {
    final double hue = HSLColor.fromColor(accent).hue;
    if (hue >= 200 && hue <= 245) return backgroundDarkSitter;
    if (hue >= 120 && hue <= 170) return backgroundDarkWalker;
    return backgroundDark;
  }

  /// Fond de page et surface de carte d'un accent (mêmes couples que le site).
  static Color pageFor(Color accent) {
    switch (_family(accent)) {
      case 1:
        return scaffoldOwnerLight;
      case 2:
        return scaffoldSitterLight;
      case 3:
        return scaffoldWalkerLight;
      default:
        return wash(accent, 0.11);
    }
  }

  static Color cardFor(Color accent) {
    switch (_family(accent)) {
      case 1:
        return const Color(0xFFFFFAF1);
      case 2:
        return const Color(0xFFEFF5FF);
      case 3:
        return const Color(0xFFF1FFF7);
      default:
        return wash(accent, 0.05);
    }
  }

  /// Dégradé de bouton / de bandeau d'un accent (135°, à plat).
  static LinearGradient gradientFor(Color accent) {
    final List<Color> c = switch (_family(accent)) {
      1 => const <Color>[brandMid, brandDeep],
      2 => const <Color>[sitterAccent, sitterText],
      3 => const <Color>[Color(0xFF0A9A45), walkerAccent],
      _ => <Color>[accent, Color.lerp(accent, ink, 0.12)!],
    };
    return LinearGradient(colors: c, begin: Alignment.topLeft, end: Alignment.bottomRight);
  }
  static const Color whiteColor = Color(0xFFFFFFFF);
  static const Color white38Color = Color(0x3EFFFFFF);
  static const Color greyColor = Color(0xFFAD7A64);
  static const Color grey300Color = Color(0xFFF0CDBB);
  static const Color grey500Color = Color(0xFF77442F);
  static const Color grey700Color = Color(0xFF4E302A);
  static const Color errorColor = Color(0xFFE63131);
  static const Color hintColor = Color(0xFF5C2B19);
  static const lightGreyColor = Color(0xFFF4D2C0);
  static const textFieldBorder = Color(0xFFF0CDBB);
  // v449 — léger gris neutre (revert du jaune v448 ; le fond de page est
  // désormais teinté par RÔLE, cf scaffold()).
  static const lightGrey = Color(0xFFFFEADC);
  static const greyText = Color(0xFF6A3825);
  static const chatFieldColor = Color(0xFFFFEADC);
  static const greenColor = Color(0xFF078A3C);
  // Role accents — used on SignUp cards and per-role profile screens.
  // v23.1.346 — audit codes couleur (Daniel) : canon = sitter 0xFF2563EB.
  // L'ancien 0xFF1A73E8 (bleu Google) fragmentait la charte : marqueurs map,
  // bande d'accueil et boutons service utilisaient déjà 2563EB.
  static const sitterAccent = Color(0xFF2B6AFD);

  // v18.9.8 — constantes rôle centralisées. Remplacer progressivement les
  // const Color(0xFF1A73E8) / Color(0xFF2563EB) / greenColor éparpillés
  // par ces références. Toujours passer par `roleAccent(role)` pour les
  // widgets qui s'adaptent au rôle courant.
  static const Color ownerAccent = primaryColor; // #EF4324 orange
  static const Color walkerAccent = Color(0xFF078A3C); // vert walker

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
  static const Color mapBoostBlue = Color(0xFFE28800);
  static const Color mapBoostGold = Color(0xFFF09300);
  static const Color mapBoostGoldDeep = Color(0xFFCE7900);

  // Detail box color
  static const detailBoxColor = Color(0x1AF79C0F); // #FFBC11 with 0.1 opacity
  static const purpleLineNavigation = Color(0xFFE02F68);

  // Sprint 6 step 1 — dark mode palette.
  static const Color backgroundDark = Color(0xFF210702);
  static const Color surfaceDark = Color(0xFF2A1712);
  static const Color cardDark = Color(0xFF33201A);
  static const Color textPrimaryDark = Color(0xFFFFEDE1);
  static const Color textSecondaryDark = Color(0xFFCB9E8A);
  static const Color dividerDark = Color(0xFF452A24);

  // ── Modern light palette ──
  // v449 — Daniel : « au lieu du jaune, couleur PAR RÔLE depuis l'inscription
  // jusqu'aux pages de l'app : owner orange pâle, sitter bleu pâle, walker vert
  // pâle ». Le fond de PAGE (scaffold) + le FILL des champs sont teintés selon
  // le rôle courant. Cartes restent BLANCHES. Mode SOMBRE inchangé.
  static const Color cardLight = Color(0xFFFFFFFF);

  // Fonds de page pâles par rôle.
  static const Color scaffoldOwnerLight = cream; // crème officiel
  static const Color scaffoldSitterLight = Color(0xFFE3ECFF); // bleu pâle
  static const Color scaffoldWalkerLight = Color(0xFFDDF8E7); // vert pâle
  // Fill des inputs : un cran plus soutenu que le scaffold (par rôle).
  static const Color inputFillOwnerLight = Color(0xFFFFEBDD);
  static const Color inputFillSitterLight = Color(0xFFF1F6FF);
  static const Color inputFillWalkerLight = Color(0xFFEBFCF2);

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
    colors: [brandMid, brandDeep], // 666 — dégradé officiel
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
  static Color cardLightForRole() => cardFor(_roleNow());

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
      _darkFor(greyText, const Color(0xFF123997), const Color(0xFF1C5A33));
  static Color textStrongLightForRole() =>
      _darkFor(grey700Color, const Color(0xFF16305F), const Color(0xFF144526));
  static Color textTertiaryLightForRole() =>
      _darkFor(grey500Color, const Color(0xFF194BC2), const Color(0xFF077A38));
  static Color textSecondaryDarkForRole() =>
      _darkFor(textSecondaryDark, const Color(0xFFA5C1FF), const Color(0xFF87E2AD));
  static Color dividerLightForRole() =>
      _darkFor(grey300Color, const Color(0xFFC5D7FF), const Color(0xFFA9ECC6));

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
  static const Color shadowInk = Color(0xFF8E2705);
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
  static Color paleForRole() => wash(_roleNow(), 0.11);

  /// Fond pâle un cran plus soutenu (cases, pistes, rails).
  static Color softForRole() => wash(_roleNow(), 0.17);

  /// Trait / bordure / séparateur clair teinté du profil.
  static Color lineLightForRole() => wash(_roleNow(), 0.28);

  /// LE voile unique des modales (feuilles, dialogues, sélecteurs de date et
  /// d'heure, GetX) : encre foncée du profil à 50 %, même teinte et même
  /// opacité partout, clair comme sombre. Posé dans le thème (AppTheme662) et
  /// passé à chaque `Get.dialog` / `Get.bottomSheet` / `barrierColor:`.
  static const double modalBarrierAlpha = 0.50;
  static Color modalBarrierFor(Color tint) =>
      _veil(tint).withValues(alpha: modalBarrierAlpha);
  static Color modalBarrier() => scrim(modalBarrierAlpha);

  /// Voile de modale ou de photo : encre foncée du profil (jamais noir pur).
  static Color scrim(double alpha) {
    final role = _lastKnownRole ?? _normalizeRole(activeRoleOverride);
    final base = roleAccent(role.isEmpty ? 'owner' : role);
    return _veil(base).withValues(alpha: alpha);
  }

  /// 666 — encre du voile : la teinte du profil, foncée mais franche. Mêlée à
  /// l'encre brune, elle virait au mauve sur le bleu du gardien.
  static Color _veil(Color tint) {
    final HSLColor h = HSLColor.fromColor(tint);
    return HSLColor.fromAHSL(1, h.hue, h.saturation.clamp(0.0, 0.85).toDouble(), 0.21).toColor();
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
