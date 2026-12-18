// 667 (PAM, 15/12/2026) — JETONS DU NOUVEAU DESIGN, un seul endroit.
//
// Source : ~/hopetsit-social/accueil_design_667/recu_v2/hopetsit-accueils-v2/
// design-tokens.json (maquettes « accueils v2 » validées par Daniel). Aucun
// écran n'écrit ces valeurs lui-même : il passe par le kit `ui661.dart`
// (boutons, cartes, pastilles), par `HomeTokens3110` (en-têtes) ou par ce
// fichier.
//
// Deux écarts assumés avec le fichier de jetons :
//   · carte `#FFFBF6` → `#FFFAF1` : la règle « aucun gris » de Daniel (11/12)
//     demande un écart de canaux ≥ 14 pour un fond clair (9 ici). À l'œil,
//     c'est la même crème ;
//   · le fond crème garde le papier peint de pattes, très pâle : c'est un
//     réglage de la personne (« Mon fond »), il ne disparaît pas.
//
// HABILLAGE SEULEMENT : aucune logique, aucun contrôleur ici.
import 'package:flutter/material.dart';

import 'package:hopetsit/utils/app_colors.dart';

/// Couleurs d'un rôle (ou d'un sens : PawFollow rose, danger, attention…).
class Role667 {
  const Role667({
    required this.main,
    required this.start,
    required this.end,
    required this.tint,
    required this.onTint,
    required this.tile,
    required this.slot,
    required this.ring,
    required this.line,
  });

  /// Couleur pleine (point, icône, montant).
  final Color main;

  /// Dégradé 135° (en-tête, bouton principal).
  final Color start;
  final Color end;

  /// Teinte pâle (pastille, bouton secondaire, case d'icône) et son texte.
  final Color tint;
  final Color onTint;

  /// Grande tuile « Faire garder / Faire promener ».
  final Color tile;

  /// Fond d'un portrait sans photo, et son anneau.
  final Color slot;
  final Color ring;

  /// Séparateur 1 px dans une carte.
  final Color line;

  LinearGradient get gradient => LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: <Color>[start, end],
      );
}

class D667 {
  D667._();

  // ── Couleurs communes ───────────────────────────────────────────────────
  static const Color cream = AppColors.cream; // #FDF6EE
  static const Color cardLight = Color(0xFFFFFAF1); // voir l'en-tête du fichier
  static const Color inkLight = AppColors.ink; // #210702
  static const Color softLight = Color(0xFF6B3A26);
  static const Color creamDeep = Color(0xFFFFF1E6); // cases et onglets au repos

  // Sombre : brun foncé de la marque, jamais gris.
  static const Color pageDark = Color(0xFF210702);
  static const Color cardDark = Color(0xFF38160C);
  static const Color creamDeepDark = Color(0xFF4A2012);
  static const Color inkDark = Color(0xFFFFEDE1);
  static const Color softDark = Color(0xFFE9C2AE);
  static const Color lineDark = Color(0xFF5A2B1B);

  static const Color notifDot = Color(0xFFFFD43B);
  static const Color gold = Color(0xFFFFC83D);
  static const Color walletButton = Color(0xFF000000);

  /// LE voile derrière les fenêtres : brun franc. L'ancien (#210702 à 55 %)
  /// devenait gris-vert (#767469) sur une page pâle : plus couvrant et plus
  /// teinté, il reste brun sur la crème, le bleu et le vert pâles.
  static const Color veil = Color(0xB84A1E10);
  static const Color veilDark = Color(0xB8140401);

  static const Role667 owner = Role667(
    main: AppColors.brandDeep,
    start: AppColors.brandLight,
    end: AppColors.brandDeep,
    tint: Color(0xFFFFE4D4),
    onTint: Color(0xFFB92A0E),
    tile: Color(0xFFFFE4D4),
    slot: Color(0xFFFFE0CC),
    ring: AppColors.brandLight,
    line: Color(0xFFF6E3D6),
  );
  static const Role667 sitter = Role667(
    main: AppColors.sitterAccent,
    start: Color(0xFF4D86FF),
    end: Color(0xFF1F55E0),
    tint: Color(0xFFE6EDFF),
    onTint: Color(0xFF1A47C2),
    tile: Color(0xFFE1E9FF),
    slot: Color(0xFFD9E4FF),
    ring: AppColors.sitterAccent,
    line: Color(0xFFDCE6FF),
  );
  static const Role667 walker = Role667(
    main: AppColors.walkerAccent,
    start: Color(0xFF14A44E),
    end: Color(0xFF066F31),
    tint: Color(0xFFDCF5E5),
    onTint: Color(0xFF05652B),
    tile: Color(0xFFDCF2E3),
    slot: Color(0xFFD6F0DE),
    ring: AppColors.walkerAccent,
    line: Color(0xFFCFEBDA),
  );

  /// PawFollow / famille : rose.
  static const Role667 pawfollow = Role667(
    main: AppColors.raspberry,
    start: Color(0xFFFF6B95),
    end: Color(0xFFE02F68),
    tint: Color(0xFFFFE0EA),
    onTint: Color(0xFFB3134A),
    tile: Color(0xFFFFE0EA),
    slot: Color(0xFFFFE0EA),
    ring: AppColors.raspberry,
    line: Color(0xFFFFD3E0),
  );

  /// Attention / à savoir : jaune doux.
  static const Role667 amber = Role667(
    main: Color(0xFFB06300),
    start: Color(0xFFF5990A),
    end: Color(0xFFCF6A00),
    tint: Color(0xFFFFF1C7),
    onTint: Color(0xFF7A4A00),
    tile: Color(0xFFFFF1C7),
    slot: Color(0xFFFFF1C7),
    ring: gold,
    line: Color(0xFFFBE3A6),
  );

  static Role667 role(String? r) => switch ((r ?? '').toLowerCase()) {
        'walker' => walker,
        'sitter' => sitter,
        _ => owner,
      };

  /// Palette d'un accent déjà choisi par l'écran (couleur du rôle, rose
  /// PawFollow, ambre…). Une couleur inconnue garde sa teinte.
  static Role667 of(Color accent) {
    final HSLColor h = HSLColor.fromColor(accent);
    // Une encre d'un rôle (brun très foncé #210702, bleu nuit…) suit son rôle :
    // lavée de blanc elle donnerait un gris (vu le 15/12 sur « Écrire sans
    // attendre avec Paw Premium »).
    // (17/12) 0,42 au lieu de 0,5 : le brun des textes secondaires #6B3A26 posé en
    // couleur d'icône donnait une case grise (« Mes paiements »).
    if (h.saturation >= 0.42 && h.lightness < 0.75) {
      if (h.hue >= 6 && h.hue <= 25) return owner;
      if (h.hue >= 210 && h.hue <= 232) return sitter;
      if (h.hue >= 132 && h.hue <= 160) return walker;
      if (h.hue >= 330 && h.hue <= 348) return pawfollow;
      if (h.hue >= 28 && h.hue <= 50) return amber;
    }
    // Couleur sans teinte franche (gris, beige) : celle du profil actif,
    // jamais un gris.
    if (h.saturation < 0.35) {
      Color role = AppColors.primaryColor;
      try {
        role = AppColors.activeRoleAccent();
      } catch (_) {/* hors application : la marque */}
      final HSLColor r = HSLColor.fromColor(role);
      return r.saturation < 0.35 ? owner : of(role);
    }
    return Role667(
      main: accent,
      start: Color.lerp(accent, const Color(0xFFFFFFFF), 0.14)!,
      end: Color.lerp(accent, inkLight, 0.14)!,
      tint: AppColors.wash(accent, 0.14),
      onTint: Color.lerp(accent, inkLight, 0.34)!,
      tile: AppColors.wash(accent, 0.14),
      slot: AppColors.wash(accent, 0.18),
      ring: accent,
      line: AppColors.wash(accent, 0.22),
    );
  }

  // ── Selon le thème (clair / sombre) ─────────────────────────────────────
  static bool dark(BuildContext c) => Theme.of(c).brightness == Brightness.dark;

  /// À passer en `barrierColor` de chaque fenêtre (feuille, dialogue, date).
  static Color veilOf(BuildContext c) => dark(c) ? veilDark : veil;

  /// Fond de page : crème (les 3 rôles) / brun foncé.
  static Color page(BuildContext c) => dark(c) ? pageDark : cream;
  static Color card(BuildContext c) => dark(c) ? cardDark : cardLight;
  static Color ink(BuildContext c) => dark(c) ? inkDark : inkLight;
  static Color soft(BuildContext c) => dark(c) ? softDark : softLight;

  /// Case au repos (onglets, petites cases d'information).
  static Color quiet(BuildContext c) => dark(c) ? creamDeepDark : creamDeep;

  /// Teinte pâle d'un accent et son texte. Sombre : la même teinte, foncée et
  /// OPAQUE (un bleu translucide sur du brun virerait au gris).
  static Color tint(BuildContext c, Color accent) =>
      dark(c) ? AppColors.nightTint(of(accent).main, 0.26) : of(accent).tint;
  static Color onTint(BuildContext c, Color accent) =>
      dark(c) ? Color.lerp(of(accent).start, const Color(0xFFFFFFFF), 0.62)! : of(accent).onTint;
  static Color tile(BuildContext c, Color accent) =>
      dark(c) ? AppColors.nightTint(of(accent).main, 0.30) : of(accent).tile;
  static Color slot(BuildContext c, Color accent) =>
      dark(c) ? AppColors.nightTint(of(accent).main, 0.33) : of(accent).slot;
  static Color line(BuildContext c, Color accent) => dark(c) ? lineDark : of(accent).line;

  /// L'accent écrit sur une carte (lien, montant, icône).
  static Color accent(BuildContext c, Color accent) =>
      dark(c) ? Color.lerp(of(accent).start, const Color(0xFFFFFFFF), 0.42)! : AppColors.textFor(accent);

  // ── Rayons ──────────────────────────────────────────────────────────────
  static const double rHero = 30;
  static const double rMain = 28;
  static const double rCard = 26;
  static const double rTile = 28;
  static const double rSheet = 32;
  static const double rInfo = 16;
  static const double rIcon = 14;

  // ── Hauteurs ────────────────────────────────────────────────────────────
  static const double hPrimary = 54;
  static const double hSheet = 58;
  static const double hSecondary = 46;
  static const double hRound = 44;
  static const double hPill = 26;

  // ── Espaces ─────────────────────────────────────────────────────────────
  static const double gutter = 16;
  static const double pad = 18;
  static const double gap = 16;
  static const double beforeTitle = 30;
  static const double underTitle = 12;

  // ── Ombres (douces, teintées du rôle ; aucune en sombre) ────────────────
  static List<BoxShadow> cardShadow(BuildContext c, Color accent, {bool main = false}) {
    if (dark(c)) return const <BoxShadow>[];
    final Color m = of(accent).main;
    return <BoxShadow>[
      BoxShadow(
        color: m.withValues(alpha: main ? 0.12 : 0.08),
        blurRadius: main ? 30 : 24,
        offset: Offset(0, main ? 10 : 8),
      ),
    ];
  }

  static List<BoxShadow> buttonShadow(BuildContext c, Color accent) => dark(c)
      ? const <BoxShadow>[]
      : <BoxShadow>[
          BoxShadow(
            color: of(accent).main.withValues(alpha: 0.30),
            blurRadius: 14,
            offset: const Offset(0, 6),
          ),
        ];
}

/// Pose les surfaces du nouveau design (crème, texte brun) pour tout ce que le
/// kit `ui661.dart` dessine dessous : accueils et récapitulatif de paiement. En
/// dehors, le kit garde ses fonds teintés du profil (Réservations, Profil…).
class Scope667 extends InheritedWidget {
  const Scope667({super.key, required super.child});

  /// 667 (17/12, d'accord avec BOB) — le nouveau design est maintenant partout :
  /// plus de page au fond teinté du profil. Gardé pour ses appelants.
  static bool on(BuildContext c) => true;

  @override
  bool updateShouldNotify(Scope667 oldWidget) => false;
}
