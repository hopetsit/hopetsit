// v584 — lot C du chantier du 24/09 : le RAIL GAUCHE PERSONNALISABLE.
//
// Daniel : « que les gens comprennent ce qu'ils font, à quoi ça sert » + rail
// « personnalisable (ordre et choix des boutons) ». Ici :
//   · [PawRailSpec]          — la fiche d'un bouton (id court, icône, couleurs
//     validées le 12/09, libellé, EXPLICATION en une phrase) ;
//   · [kPawRailSpecs]        — les 9 boutons connus, dans l'ordre d'origine ;
//   · [PawMapRail]           — la colonne, construite depuis l'ORDRE choisi par
//     l'utilisateur (enregistré sur le compte) ; appui = action, appui LONG =
//     l'explication ; un petit bouton « personnaliser » ferme la colonne ;
//   · [PawRailHelpSheet]     — la bulle d'explication d'un bouton ;
//   · [PawRailCustomizeSheet]— le menu de personnalisation : glisser pour
//     réordonner, interrupteur pour montrer / cacher, chaque ligne porte son
//     explication, bouton « Remettre l'ordre d'origine ».
// Aucune action ne vit ici : la colonne appelle `onTap(id)` et l'écran fait
// exactement ce qu'il faisait avant (mêmes fonctions, mêmes couleurs).

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/units657.dart';

import '../../../utils/pawmap_theme.dart';
import 'paw_rail_button.dart';
import 'pawmap_buttons.dart';
import 'pawmap_jewel.dart';

// v561 — handoff « Paw Buttons » (Daniel, 12/09) : icônes SVG blanches
// pleines des boutons ronds (dégradé 165°, bord blanc, aucun libellé visible).
// Déplacées ici depuis paw_map_screen.dart, à l'identique.
const String kRailSvgPlaces =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M12 22s-7.5-6.5-7.5-12A7.5 7.5 0 0 1 19.5 10c0 5.5-7.5 12-7.5 12z"/><g fill="rgba(0,0,0,.34)"><circle cx="10.2" cy="7.2" r="1.1"/><circle cx="13.8" cy="7.2" r="1.1"/><circle cx="8.4" cy="9.4" r="1"/><circle cx="15.6" cy="9.4" r="1"/><path d="M12 9.3c-1.7 0-3.3 1.6-3.3 3.1 0 .9.8 1.7 1.7 1.7.6 0 1.1-.3 1.6-.3s1 .3 1.6.3c.9 0 1.7-.8 1.7-1.7 0-1.5-1.6-3.1-3.3-3.1z"/></g></svg>';
const String kRailSvgRoute =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 18c0-5 3-6 6-6s6-1 6-6" stroke-dasharray="3 2.6"/><circle cx="6" cy="18" r="2.6" fill="#FFFFFF" stroke="none"/><path d="M18 2.5c-1.8 0-3.2 1.4-3.2 3.2 0 2.2 3.2 5.3 3.2 5.3s3.2-3.1 3.2-5.3c0-1.8-1.4-3.2-3.2-3.2z" fill="#FFFFFF" stroke="none"/></svg>';
const String kRailSvgSpot =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M12 22s-7.5-6.5-7.5-12A7.5 7.5 0 0 1 19.5 10c0 5.5-7.5 12-7.5 12z"/><path d="M12 5.4l1.4 2.9 3.1.4-2.3 2.2.6 3.1L12 12.5 9.2 14l.6-3.1-2.3-2.2 3.1-.4z" fill="rgba(0,0,0,.34)"/></svg>';
const String kRailSvgAdd =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M12 22s-7.5-6.5-7.5-12A7.5 7.5 0 0 1 19.5 10c0 5.5-7.5 12-7.5 12z"/><path d="M10.9 6h2.2v2.9H16v2.2h-2.9V14h-2.2v-2.9H8V8.9h2.9z" fill="rgba(0,0,0,.34)"/></svg>';
const String kRailSvgReport =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M12 2.8 22.6 21H1.4z"/><path d="M10.9 9h2.2v6h-2.2zM10.9 16.5h2.2v2.2h-2.2z" fill="rgba(0,0,0,.4)"/></svg>';
const String kRailSvgFeed =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M5 2.5h2.2V21.5H5z"/><path d="M7.2 3.5h11.3l-2.4 4.5 2.4 4.5H7.2z"/><circle cx="18.5" cy="5" r="3.6" fill="#F85E1B" stroke="#fff" stroke-width="1.4"/></svg>';
const String kRailSvgLiveFriends =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#FFFFFF"><circle cx="9" cy="8" r="3.2"/><path d="M2.5 18.5c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5V20h-13z"/><circle cx="16.5" cy="9" r="2.5"/><path d="M15.2 13.4c3.2.2 6.3 2.1 6.3 5.1V20h-4.6v-1.5c0-1.9-.6-3.6-1.7-5.1z"/><circle cx="19.5" cy="4.5" r="2.2" fill="#88E3AE"/></svg>';
const String kRailSvgChat =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M12 3C6.9 3 3 6.3 3 10.4c0 2 1 3.9 2.6 5.2L4.8 20l4.6-1.9c.8.2 1.7.3 2.6.3 5.1 0 9-3.3 9-7.4S17.1 3 12 3z"/><g fill="rgba(0,0,0,.34)"><circle cx="8.6" cy="10.6" r="1.1"/><circle cx="12" cy="10.6" r="1.1"/><circle cx="15.4" cy="10.6" r="1.1"/></g></svg>';
const String kRailSvgPhoto =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M9 4h6l1.4 2.2H20a1.6 1.6 0 0 1 1.6 1.6V18A1.6 1.6 0 0 1 20 19.6H4A1.6 1.6 0 0 1 2.4 18V7.8A1.6 1.6 0 0 1 4 6.2h3.6z"/><circle cx="12" cy="12.8" r="3.6" fill="rgba(0,0,0,.34)"/></svg>';

class PawRailSpec {
  const PawRailSpec({
    required this.id,
    required this.icon,
    required this.svg,
    required this.color,
    required this.g1,
    required this.g2,
    required this.labelKey,
    required this.helpKey,
  });

  final String id;
  final IconData icon;
  final String svg;
  final Color color;
  final Color g1;
  final Color g2;
  final String labelKey;
  final String helpKey;

  String get label => labelKey.tr;
  // 657 (raccord 5) — « 10 km » → « 6.2 mi » pour un compte US.
  String get help => Units657.text(helpKey.tr);
}

/// Les boutons du rail, dans l'ordre d'origine (celui de la v565/v573,
/// + PawPoints en tête depuis le 607).
const List<PawRailSpec> kPawRailSpecs = <PawRailSpec>[
  // 607 (idée de Daniel, 02/10) — PawPoints : ouvre la page PawPoints (solde,
  // collection de peluches, échanges). En TÊTE, comme sur le site (LEO).
  PawRailSpec(
    id: 'pawpoints',
    icon: Icons.toys_rounded,
    svg: '',
    color: Color(0xFFE28800),
    g1: Color(0xFFFFC96A),
    g2: Color(0xFF9C5500),
    labelKey: 'ppr607_btn',
    helpKey: 'ppr607_help',
  ),
  PawRailSpec(
    id: 'around',
    icon: Icons.navigation_rounded,
    svg: kRailSvgPlaces,
    color: PawMapTheme.pawFollow,
    g1: Color(0xFFFE8AAA),
    g2: Color(0xFFF03970),
    labelKey: 'pawmap_btn_around',
    helpKey: 'pawmap_rail_help_around',
  ),
  PawRailSpec(
    id: 'directions',
    icon: Icons.directions_rounded,
    svg: kRailSvgRoute,
    color: PawMapTheme.ok,
    g1: Color(0xFF1DC05F),
    g2: Color(0xFF077A38),
    labelKey: 'pawmap_btn_directions',
    helpKey: 'pawmap_rail_help_directions',
  ),
  PawRailSpec(
    id: 'live_friends',
    icon: Icons.people_alt_rounded,
    svg: kRailSvgLiveFriends,
    color: PawMapTheme.rose,
    g1: Color(0xFFFE83A5),
    g2: PawMapTheme.roseDark,
    labelKey: 'v565_live_friends_title',
    helpKey: 'pawmap_rail_help_live_friends',
  ),
  PawRailSpec(
    id: 'chat',
    icon: Icons.forum_rounded,
    svg: kRailSvgChat,
    color: PawMapTheme.sitter,
    g1: Color(0xFF749FFF),
    g2: Color(0xFF215DEB),
    labelKey: 'pawmap_btn_circle_chat',
    helpKey: 'pawmap_rail_help_chat',
  ),
  PawRailSpec(
    id: 'photo',
    icon: Icons.photo_camera_rounded,
    svg: kRailSvgPhoto,
    color: PawMapTheme.pawSpot,
    g1: Color(0xFFFFC765),
    g2: Color(0xFFE28800),
    labelKey: 'pawmap_btn_spot_photo',
    helpKey: 'pawmap_rail_help_photo',
  ),
  PawRailSpec(
    id: 'spots',
    icon: Icons.travel_explore_rounded,
    svg: kRailSvgSpot,
    color: Color(0xFFF09300),
    g1: Color(0xFFFFB83F),
    g2: Color(0xFFF09300),
    labelKey: 'pawmap_view_spots_btn',
    helpKey: 'pawmap_rail_help_spots',
  ),
  PawRailSpec(
    id: 'tag',
    icon: Icons.add_location_alt_rounded,
    svg: kRailSvgAdd,
    color: Color(0xFF143FA6),
    g1: Color(0xFF2B6AFD),
    g2: Color(0xFF143FA6),
    labelKey: 'pawmap_tag_spot',
    helpKey: 'pawmap_rail_help_tag',
  ),
  PawRailSpec(
    id: 'report',
    icon: Icons.add_moderator_rounded,
    svg: kRailSvgReport,
    color: Color(0xFFEB4217),
    g1: Color(0xFFFF995E),
    g2: Color(0xFFEB4217),
    labelKey: 'pawmap_btn_send',
    helpKey: 'pawmap_rail_help_report',
  ),
  // v602 — « Voir signaux » (le drapeau noir au point rouge) est passé dans
  // la barre de DROITE, au-dessus du bouton Balade : [kPawFeedSpec].
];

/// v602 — Daniel (29/09) : « le drapeau noir de la barre de gauche n'est pas
/// à droite ». Ce bouton = « Voir signaux » (la liste des signalements
/// autour de moi, `AlertsScreen`), pas la Balade. Il vit désormais dans la
/// barre de droite, juste au-dessus du bouton Balade, personnalisable comme
/// les autres boutons de cette barre. Même icône, même point rouge, même
/// action, même explication.
const PawRailSpec kPawFeedSpec = PawRailSpec(
  id: 'feed',
  icon: Icons.notifications_active_rounded,
  svg: kRailSvgFeed,
  color: Color(0xFF210702),
  g1: Color(0xFF5F2D1B),
  g2: Color(0xFF210702),
  labelKey: 'pawmap_view_reports_btn',
  helpKey: 'pawmap_rail_help_feed',
);

/// v590 — handoff design : palette « bijou » (§3.2) et icône Material
/// Symbols de chaque bouton du rail. Mêmes actions, mêmes ids.
const Map<String, (PawJewelPalette, IconData)> kPawRailJewels =
    <String, (PawJewelPalette, IconData)>{
  'around': (kJewelAround, PawSymbols.around),
  'directions': (kJewelRoute, PawSymbols.route),
  'live_friends': (kJewelFriends, PawSymbols.friends),
  'chat': (kJewelChat, PawSymbols.chat),
  'photo': (kJewelPhoto, PawSymbols.photo),
  'spots': (kJewelSpots, PawSymbols.spots),
  'tag': (kJewelTag, PawSymbols.tag),
  'report': (kJewelReport, PawSymbols.report),
  'feed': (kJewelFeed, PawSymbols.feed),
  'pawpoints': (kJewelPawPoints, PawSymbols.spots),
};

/// Ordre par défaut (tous les boutons, dans l'ordre d'origine).
List<String> get kPawRailDefaultOrder =>
    kPawRailSpecs.map((s) => s.id).toList(growable: false);

PawRailSpec? pawRailSpecOf(String id) {
  for (final s in kPawRailSpecs) {
    if (s.id == id) return s;
  }
  return null;
}

/// 607 — marqueur enregistré avec la barre de gauche quand la personne a
/// MASQUÉ « PawPoints » (même logique que `no_feed`, mêmes ids que le site).
const String kRailPawPointsHiddenMarker = 'no_pawpoints';

/// Nettoie un ordre venu du compte : ids connus, sans doublon ; vide → défaut.
/// 607 — un réglage enregistré AVANT le bouton PawPoints (ni `pawpoints` ni
/// `no_pawpoints`) le montre en tête — affichage seulement, rien n'est
/// réécrit sur le compte (comme le site).
List<String> normalizeRailOrder(List<String>? order) {
  if (order == null) return kPawRailDefaultOrder;
  final out = <String>[];
  for (final id in order) {
    if (pawRailSpecOf(id) != null && !out.contains(id)) out.add(id);
  }
  if (out.isEmpty) return kPawRailDefaultOrder;
  if (!order.contains('pawpoints') && !order.contains(kRailPawPointsHiddenMarker)) {
    out.insert(0, 'pawpoints');
  }
  return out;
}

/// 607 — ce qu'on ENREGISTRE pour la barre de gauche : l'ordre choisi, plus
/// le marqueur si PawPoints a été masqué.
List<String> railOrderToSave(List<String> order) => <String>[
      ...order.where((id) => id != kRailPawPointsHiddenMarker),
      if (!order.contains('pawpoints')) kRailPawPointsHiddenMarker,
    ];

// ─── v601 — BARRE DE DROITE personnalisable comme la gauche ─────────────
//
// Fixes et toujours présents (jamais dans cette liste) : ma position, +, −.
// Personnalisables (choisir, ordonner, masquer ; réglage retenu sur le
// compte, clé `capsule`) : satellite, voir tout le monde, Balade, l'œil —
// et tout bouton qu'on ajoutera (une ligne ici + son action dans l'écran).

/// Les boutons personnalisables de la barre de droite, ordre d'origine.
const List<PawRailSpec> kPawCapsuleSlotSpecs = <PawRailSpec>[
  PawRailSpec(
    id: 'satellite',
    icon: Icons.satellite_alt_rounded,
    svg: '',
    color: PawMapTheme.accent,
    g1: Color(0xFFEF4918),
    g2: PawMapTheme.accent,
    labelKey: 'pawmap601_satellite',
    helpKey: 'pawmap601_satellite_help',
  ),
  PawRailSpec(
    id: 'everyone',
    icon: Icons.groups_rounded,
    svg: '',
    color: PawMapTheme.rose,
    g1: Color(0xFFFE83A5),
    g2: PawMapTheme.roseDark,
    // v607 (décision 4.4) — afficher / masquer tous les membres (site).
    labelKey: 'map_members_show',
    helpKey: 'h587_b_members',
  ),
  kPawFeedSpec,
  PawRailSpec(
    id: 'balade',
    icon: Icons.directions_walk_rounded,
    svg: '',
    color: Color(0xFF078A3C),
    g1: Color(0xFF76DDA1),
    g2: Color(0xFF077A38),
    labelKey: 'pawmap590_walk',
    helpKey: 'pawmap586_direct_help',
  ),
  PawRailSpec(
    id: 'eye',
    icon: Icons.visibility_rounded,
    svg: '',
    // Terre cuite (encre chaude saturée, #8B4A32 comme l'Aide du 600) : une
    // encre brune à 8 % donnait une ligne grise à l'œil (vu au simulateur).
    color: Color(0xFF6E3C28),
    g1: Color(0xFF97624C),
    g2: Color(0xFF562616),
    labelKey: 'pawmap586_vis_btn',
    helpKey: 'pawmap586_vis_help',
  ),
];

List<String> get kPawCapsuleDefaultOrder =>
    kPawCapsuleSlotSpecs.map((s) => s.id).toList(growable: false);

PawRailSpec? pawCapsuleSlotOf(String id) {
  for (final s in kPawCapsuleSlotSpecs) {
    if (s.id == id) return s;
  }
  return null;
}

/// Ordre de la barre de droite venu du compte : ids connus, sans doublon.
/// Null (jamais réglé) → ordre d'origine ; liste vide = tout masqué
/// (autorisé : les boutons fixes restent).
List<String> normalizeCapsuleOrder(List<String>? order) {
  if (order == null) return kPawCapsuleDefaultOrder;
  final out = <String>[];
  for (final id in order) {
    if (pawCapsuleSlotOf(id) != null && !out.contains(id)) out.add(id);
  }
  return out;
}

/// v602 — marqueur enregistré avec la barre de droite quand la personne a
/// MASQUÉ « Voir signaux » : sans lui, une liste venue du 601 (qui ne
/// connaissait pas ce bouton) ne se distinguerait pas d'un choix de masquer.
/// Ignoré par les anciennes apps (id inconnu), accepté par le serveur.
const String kCapsuleFeedHiddenMarker = 'no_feed';

/// v602 — ce qu'on ENREGISTRE pour la barre de droite : l'ordre choisi, plus
/// le marqueur si « Voir signaux » a été masqué.
List<String> capsuleOrderToSave(List<String> order) => <String>[
      ...order,
      if (!order.contains('feed')) kCapsuleFeedHiddenMarker,
    ];

/// v602 — « Voir signaux » quitte la barre de GAUCHE pour la barre de DROITE
/// (au-dessus de Balade). Migration propre des réglages déjà enregistrés :
///   · la barre de droite connaît déjà ce bouton (présent, ou masqué par le
///     marqueur) → on respecte le choix ;
///   · sinon (jamais réglée, ou réglée au 601) : le bouton arrive à droite,
///     juste au-dessus de Balade (en fin s'il n'y a pas de Balade) — SAUF si
///     la personne l'avait masqué à gauche (réglage de gauche enregistré sans
///     « feed ») : il reste masqué, à droite aussi.
/// La barre de gauche, elle, n'a plus ce bouton : `normalizeRailOrder` le
/// retire (aucun bouton fantôme).
/// Renvoie l'ordre à afficher et s'il faut enregistrer le résultat (pour que
/// la migration ne se rejoue jamais).
({List<String> order, bool changed}) migrateCapsuleFeed602({
  required List<String>? capsule,
  required List<String>? rail,
}) {
  final bool knows = capsule != null &&
      (capsule.contains('feed') || capsule.contains(kCapsuleFeedHiddenMarker));
  if (knows) return (order: normalizeCapsuleOrder(capsule), changed: false);
  final bool hadFeedLeft = rail == null || rail.contains('feed');
  final base = capsule == null
      ? kPawCapsuleDefaultOrder.where((id) => id != 'feed').toList()
      : normalizeCapsuleOrder(capsule);
  if (!hadFeedLeft) return (order: base, changed: true);
  final out = List<String>.from(base);
  final at = out.indexOf('balade');
  if (at >= 0) {
    out.insert(at, 'feed');
  } else {
    out.add('feed');
  }
  return (order: out, changed: true);
}

/// Explications des boutons du dock et de la capsule (appui long).
/// Raccourcis du dock (feuille glissante / carte agrandie) : UNE seule source
/// pour le libellé, l'icône, la couleur et l'explication — utilisée par
/// l'appui long, par le menu de personnalisation et par l'écran d'aide
/// (`PawMapHelpScreen`, Profil › Aide).
class PawDockSpec {
  const PawDockSpec({
    required this.id,
    required this.icon,
    required this.color,
    required this.labelKey,
    required this.helpKey,
  });

  final String id;
  final IconData icon;
  final Color color;
  final String labelKey;
  final String helpKey;

  String get label => labelKey.tr;
  // 657 (raccord 5) — « 10 km » → « 6.2 mi » pour un compte US.
  String get help => Units657.text(helpKey.tr);
}

const List<PawDockSpec> kPawDockSpecs = <PawDockSpec>[
  PawDockSpec(
    id: 'sos',
    icon: Icons.sos_rounded,
    color: PawMapTheme.danger,
    labelKey: 'pawmap_dock_sos',
    helpKey: 'pawmap_rail_help_sos',
  ),
  PawDockSpec(
    id: 'share',
    icon: Icons.ios_share_rounded,
    color: PawMapTheme.sitter,
    labelKey: 'pawmap_dock_share_map',
    helpKey: 'pawmap_rail_help_share',
  ),
  PawDockSpec(
    id: 'layers',
    icon: Icons.layers_rounded,
    color: PawMapTheme.pawFollow,
    labelKey: 'pawmap_dock_layers',
    helpKey: 'pawmap_rail_help_layers',
  ),
  PawDockSpec(
    id: 'night',
    icon: Icons.dark_mode_rounded,
    color: PawMapTheme.ink,
    labelKey: 'pawmap_dock_night',
    helpKey: 'pawmap_rail_help_night',
  ),
  PawDockSpec(
    id: 'history',
    icon: Icons.timeline_rounded,
    color: PawMapTheme.walker,
    labelKey: 'pawmap_dock_history',
    helpKey: 'pawmap_rail_help_history',
  ),
];

PawDockSpec? pawDockSpecOf(String id) {
  for (final d in kPawDockSpecs) {
    if (d.id == id) return d;
  }
  return null;
}

/// id → clé d'explication (dérivé de [kPawDockSpecs]).
final Map<String, String> kPawDockHelpKeys = <String, String>{
  for (final d in kPawDockSpecs) d.id: d.helpKey,
};

class PawMapRail extends StatelessWidget {
  const PawMapRail({
    super.key,
    required this.order,
    required this.onTap,
    required this.onLongPress,
    required this.onCustomize,
    this.active = const <String>{},
    this.gap,
    this.badges = const <String, Widget>{},
  });

  /// 607 — pastilles par bouton (ex. peluches attrapées aujourd'hui).
  final Map<String, Widget> badges;

  /// v589 — écart entre les boutons (resserré quand la barre est complète,
  /// pour qu'elle tienne entière sous la pilule Direct). Null = standard.
  final double? gap;

  /// Ids des boutons à afficher, dans l'ordre.
  final List<String> order;
  final ValueChanged<String> onTap;
  final ValueChanged<String> onLongPress;
  final VoidCallback onCustomize;
  final Set<String> active;

  @override
  Widget build(BuildContext context) {
    // v585 (bug 8, Daniel : « ces deux barres, ça peut être plus joli ? ») —
    // une seule capsule verticale en verre TEINTÉ (blanc chaud translucide,
    // liseré blanc fin, ombre à l'encre chaude — jamais de gris), boutons
    // espacés de 10 dp. Même verre que la capsule de droite.
    return PawRailGlass(
      child: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (final id in order)
          if (pawRailSpecOf(id) case final PawRailSpec spec)
            Padding(
              // v590 — bijoux de 38 dans une zone tactile de 44 : l'écart
              // visuel reste ~10 dp comme la maquette.
              padding: EdgeInsets.only(top: gap ?? 4.h),
              // v590 — bouton « bijou » (handoff design §3.1/§3.2).
              child: PawJewel(
                key: ValueKey<String>('rail_$id'),
                palette: kPawRailJewels[id]?.$1 ??
                    PawJewelPalette(spec.g1, spec.color, spec.g2),
                icon: kPawRailJewels[id]?.$2 ?? spec.icon,
                label: spec.label,
                size: 38,
                active: active.contains(id),
                badge: id == 'feed' ? const PawJewelDot() : badges[id],
                child: id == 'pawpoints'
                    ? Image.asset('assets/images/plush607_teddy.png',
                        width: 27.w, height: 27.w)
                    : null,
                onTap: () => onTap(id),
                onLongPress: () => onLongPress(id),
              ),
            ),
        // v589 — Daniel : « le bouton en bas est noir, faire un design mieux
        // pour comprendre qu'on peut régler les boutons et les déplacer ».
        // Plus de rond noir : une pastille blanche au liseré orange, flèches
        // haut/bas + crayon = « modifier et déplacer mes boutons ».
        Padding(
          padding: EdgeInsets.only(top: gap ?? PawMapTheme.railGap.h),
          child: PawRailEditButton(onTap: onCustomize),
        ),
      ],
      ),
    );
  }
}

/// v589 — bouton « Modifier ma barre » en bas du rail gauche : pastille
/// blanche (encre chaude en sombre), liseré orange PawMap, flèches haut/bas
/// et crayon orange — on comprend qu'on règle ET qu'on déplace. Jamais noir,
/// jamais gris.
class PawRailEditButton extends StatelessWidget {
  const PawRailEditButton({
    super.key,
    required this.onTap,
    this.pressKey = 'rail_customize',
    this.labelKey = 'pawmap_rail_customize',
  });
  final VoidCallback onTap;

  /// v601 — la barre de droite a le même bouton (clé `capsule_customize`).
  final String pressKey;
  final String labelKey;

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    const Color accent = PawMapTheme.accent;
    return PawPressable(
      key: ValueKey<String>(pressKey),
      label: labelKey.tr,
      onTap: onTap,
      onLongPress: onTap,
      child: Container(
        // v590 — handoff §3.3 : 38×28, rayon 14, liseré 1,5 #d8352a.
        width: 38.w,
        height: 28.w,
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: dark
                ? const [Color(0xFF3A2620), Color(0xFF2A1B17)]
                : const [Colors.white, Color(0xFFFFEFE3)],
          ),
          borderRadius: BorderRadius.circular(14.r),
          border: Border.all(color: const Color(0xFFE53715), width: 1.5),
          boxShadow: [
            BoxShadow(
              color: accent.withValues(alpha: 0.28),
              blurRadius: 8,
              offset: const Offset(0, 3),
            ),
          ],
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.swap_vert_rounded, size: 17.sp, color: accent),
            Icon(Icons.edit_rounded, size: 12.sp, color: accent),
          ],
        ),
      ),
    );
  }
}

/// v585 (bug 8) — le « verre » commun des deux rails : blanc chaud translucide
/// (encre chaude en sombre), liseré blanc fin, coins 28, ombre teintée à
/// l'encre, DEHORS de la découpe (avant, la capsule droite coupait sa propre
/// ombre). Aucun flou (fluidité au-dessus de la carte native, v566).
class PawRailGlass extends StatelessWidget {
  const PawRailGlass({super.key, required this.child, this.padding});
  final Widget child;
  final EdgeInsetsGeometry? padding;

  @override
  Widget build(BuildContext context) {
    // v587 (point 7) — même matière que la capsule droite (celle du site).
    return Container(
      // v590 — barre de 50 dp : zone tactile 44 + 3 dp de chaque côté.
      padding: padding ??
          EdgeInsets.fromLTRB(3, 4.h, 3, 8.h),
      decoration: pawSiteGlass(context),
      child: child,
    );
  }
}

/// Bulle d'explication d'un bouton (appui long) : icône, nom, une phrase,
/// et le chemin vers la personnalisation.
class PawRailHelpSheet extends StatelessWidget {
  const PawRailHelpSheet({
    super.key,
    required this.title,
    required this.help,
    required this.color,
    required this.icon,
    this.onCustomize,
    this.onDo,
  });

  final String title;
  final String help;
  final Color color;
  final IconData icon;
  final VoidCallback? onCustomize;

  /// « Essayer » : fait l'action tout de suite.
  final VoidCallback? onDo;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(18.w, 12.h, 18.w, 16.h),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 46.w,
                height: 46.w,
                decoration: BoxDecoration(
                  gradient: PawMapTheme.railGradient(color),
                  shape: BoxShape.circle,
                  border: Border.all(color: Colors.white, width: 1.4),
                  boxShadow: PawMapTheme.railShadow(color),
                ),
                child: Icon(icon, color: Colors.white, size: 22.sp),
              ),
              SizedBox(width: 12.w),
              Expanded(
                child: Text(
                  title,
                  maxLines: 2,
                  style: PawMapTheme.fontOn(context,
                      size: 17.sp, weight: FontWeight.w800),
                ),
              ),
            ],
          ),
          SizedBox(height: 10.h),
          Text(
            help,
            style: PawMapTheme.fontOn(context,
                size: 13.5.sp, weight: FontWeight.w500, height: 1.35),
          ),
          SizedBox(height: 14.h),
          if (onDo != null)
            PawSignatureButton(
              key: const ValueKey<String>('rail_help_do'),
              label: title,
              icon: icon,
              color: color,
              onTap: onDo,
            ),
          if (onCustomize != null) ...[
            SizedBox(height: 6.h),
            Center(
              child: PawSignatureButton(
                key: const ValueKey<String>('rail_help_customize'),
                kind: PawButtonKind.link,
                label: 'pawmap_rail_customize'.tr,
                icon: Icons.swap_vert_rounded,
                color: PawMapTheme.accent,
                expand: false,
                onTap: onCustomize,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// Menu de personnalisation : glisser pour réordonner, interrupteur pour
/// montrer / cacher, explication sous chaque nom, « Remettre l'ordre
/// d'origine ». [onChanged] reçoit la liste des ids AFFICHÉS, dans l'ordre.
class PawRailCustomizeSheet extends StatefulWidget {
  const PawRailCustomizeSheet({
    super.key,
    required this.order,
    required this.onChanged,
    this.specs = kPawRailSpecs,
    this.titleKey = 'pawmap_rail_customize',
    this.fixedNoteKey,
    this.allowEmpty = false,
  });

  final List<String> order;
  final ValueChanged<List<String>> onChanged;

  /// v601 — la même feuille règle la barre de GAUCHE (défaut) ou celle de
  /// DROITE ([kPawCapsuleSlotSpecs]) : mêmes gestes, même dessin.
  final List<PawRailSpec> specs;
  final String titleKey;

  /// Phrase « toujours présents : … » (barre de droite).
  final String? fixedNoteKey;

  /// Barre de droite : tout masquer est permis (les boutons fixes restent).
  final bool allowEmpty;

  @override
  State<PawRailCustomizeSheet> createState() => _PawRailCustomizeSheetState();
}

class _PawRailCustomizeSheetState extends State<PawRailCustomizeSheet> {
  late List<String> _shown;
  late List<String> _hidden;

  List<String> get _defaultOrder =>
      widget.specs.map((s) => s.id).toList(growable: false);

  PawRailSpec? _specOf(String id) {
    for (final s in widget.specs) {
      if (s.id == id) return s;
    }
    return null;
  }

  @override
  void initState() {
    super.initState();
    final known = <String>[
      for (final id in widget.order)
        if (_specOf(id) != null) id,
    ];
    _shown = <String>[];
    for (final id in known) {
      if (!_shown.contains(id)) _shown.add(id);
    }
    if (_shown.isEmpty && !widget.allowEmpty) _shown = List<String>.from(_defaultOrder);
    _hidden = _defaultOrder.where((id) => !_shown.contains(id)).toList();
  }

  void _emit() => widget.onChanged(List<String>.unmodifiable(_shown));

  @override
  Widget build(BuildContext context) {
    final all = [..._shown, ..._hidden];
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: EdgeInsets.fromLTRB(18.w, 12.h, 18.w, 4.h),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(widget.titleKey.tr,
                  style: PawMapTheme.fontOn(context,
                      size: 18.sp, weight: FontWeight.w800)),
              SizedBox(height: 4.h),
              Text('pawmap_rail_customize_sub'.tr,
                  style: PawMapTheme.fontOn(context,
                      size: 12.sp,
                      weight: FontWeight.w500,
                      color: PawMapTheme.subOn(context))),
              // v601 — barre de droite : ce qui ne bouge jamais.
              if (widget.fixedNoteKey != null) ...[
                SizedBox(height: 6.h),
                Row(
                  children: [
                    Icon(Icons.push_pin_rounded,
                        size: 15.sp, color: PawMapTheme.accent),
                    SizedBox(width: 4.w),
                    Expanded(
                      child: Text(widget.fixedNoteKey!.tr,
                          key: const ValueKey<String>('capsule_fixed_note'),
                          style: PawMapTheme.fontOn(context,
                              size: 12.sp,
                              weight: FontWeight.w600,
                              color: PawMapTheme.subOn(context))),
                    ),
                  ],
                ),
              ],
              // v589 — le geste pour déplacer, dit clairement.
              SizedBox(height: 6.h),
              Row(
                children: [
                  Icon(Icons.swap_vert_rounded,
                      size: 16.sp, color: PawMapTheme.accent),
                  SizedBox(width: 4.w),
                  Expanded(
                    child: Text('rail589_drag_hint'.tr,
                        style: PawMapTheme.fontOn(context,
                            size: 12.sp,
                            weight: FontWeight.w700,
                            color: PawMapTheme.accent)),
                  ),
                ],
              ),
            ],
          ),
        ),
        Flexible(
          child: ReorderableListView.builder(
            shrinkWrap: true,
            buildDefaultDragHandles: false,
            padding: EdgeInsets.fromLTRB(10.w, 6.h, 10.w, 6.h),
            itemCount: all.length,
            // v587 (point 5) — prise et lâcher sentis au doigt ; la ligne
            // soulevée est un simple agrandissement ombré (pas l'élévation
            // Material animée par défaut, coûteuse sur Android d'entrée de
            // gamme).
            onReorderStart: (_) => HapticFeedback.mediumImpact(),
            onReorderEnd: (_) => HapticFeedback.lightImpact(),
            proxyDecorator: (child, index, animation) => AnimatedBuilder(
              animation: animation,
              child: child,
              builder: (ctx, c) {
                final t = Curves.easeOut.transform(animation.value);
                return Transform.scale(
                  scale: 1 + 0.03 * t,
                  // v593 — Daniel : « les barres qu'on déplace buguent ». Vu
                  // au banc d'essai : le fond des lignes est translucide, la
                  // ligne tirée laissait voir celle du dessous (textes
                  // superposés) et l'ombre orange la teintait de brun. Fond
                  // PLEIN de la feuille + ombre neutre.
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      color: PawMapTheme.bgOn(ctx),
                      borderRadius: BorderRadius.circular(16.r),
                      boxShadow: [
                        BoxShadow(
                          color: const Color(0xFF210702).withValues(alpha: 0.16 * t),
                          blurRadius: 16 * t,
                          offset: Offset(0, 6 * t),
                        ),
                      ],
                    ),
                    child: Material(type: MaterialType.transparency, child: c),
                  ),
                );
              },
            ),
            onReorder: (oldIndex, newIndex) {
              // Seuls les boutons AFFICHÉS se réordonnent entre eux.
              if (oldIndex >= _shown.length) return;
              var target = newIndex.clamp(0, _shown.length);
              if (target > oldIndex) target -= 1;
              setState(() {
                final id = _shown.removeAt(oldIndex);
                _shown.insert(target.clamp(0, _shown.length), id);
              });
              _emit();
            },
            itemBuilder: (_, i) {
              final id = all[i];
              final spec = _specOf(id)!;
              final shown = i < _shown.length;
              // v587 — chaque ligne isolée : le glisser ne redessine que la
              // ligne déplacée, jamais toute la liste.
              // v589 — Daniel : « au lieu de rester appuyé tout à gauche,
              // juste en restant appuyé sur la barre entière ça déplace le
              // bouton ». Toute la ligne d'un bouton affiché se prend par un
              // appui long (la poignée reste en repère visuel).
              final Widget row = Container(
                margin: EdgeInsets.only(bottom: 6.h),
                padding: EdgeInsets.fromLTRB(8.w, 8.h, 6.w, 8.h),
                decoration: BoxDecoration(
                  color: shown
                      ? spec.color.withValues(
                          alpha: PawMapTheme.isDark(context) ? 0.18 : 0.08)
                      : AppColors.softTint(AppColors.activeRoleAccent(), 0.08), // PAM 14/12 : zéro gris
                  borderRadius: BorderRadius.circular(16.r),
                  border: Border.all(
                      color: spec.color.withValues(alpha: shown ? 0.35 : 0.12)),
                ),
                child: Row(
                  children: [
                    if (shown)
                      ReorderableDragStartListener(
                        index: i,
                        child: Padding(
                          padding: EdgeInsets.symmetric(horizontal: 4.w),
                          child: Icon(Icons.drag_indicator_rounded,
                              size: 22.sp, color: spec.color),
                        ),
                      )
                    else
                      SizedBox(width: 30.w),
                    Container(
                      width: 36.w,
                      height: 36.w,
                      decoration: BoxDecoration(
                        gradient: PawMapTheme.railGradient(spec.color,
                            top: spec.g1, bottom: spec.g2),
                        shape: BoxShape.circle,
                        border: Border.all(color: Colors.white, width: 1.2),
                      ),
                      child: spec.id == 'pawpoints'
                          ? Padding(
                              padding: EdgeInsets.all(5.w),
                              child: Image.asset('assets/images/plush607_teddy.png'),
                            )
                          : Icon(spec.icon, color: Colors.white, size: 18.sp),
                    ),
                    SizedBox(width: 10.w),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(spec.label,
                              maxLines: 2,
                              style: PawMapTheme.fontOn(context,
                                  size: 13.5.sp, weight: FontWeight.w800)),
                          // v601 — l'explication entière, jamais coupée
                          // (« Un appui démarre » s'arrêtait net à 3 lignes).
                          Text(spec.help,
                              style: PawMapTheme.fontOn(context,
                                  size: 11.sp,
                                  weight: FontWeight.w500,
                                  color: PawMapTheme.subOn(context))),
                        ],
                      ),
                    ),
                    Switch.adaptive(
                      key: ValueKey<String>('rail_switch_$id'),
                      value: shown,
                      activeThumbColor: Colors.white,
                      activeTrackColor: spec.color,
                      inactiveThumbColor: Colors.white,
                      inactiveTrackColor:
                          PawMapTheme.accent.withValues(alpha: 0.35),
                      onChanged: (v) {
                        setState(() {
                          if (v) {
                            _hidden.remove(id);
                            _shown.add(id);
                          } else {
                            _shown.remove(id);
                            _hidden.insert(0, id);
                          }
                        });
                        _emit();
                      },
                    ),
                  ],
                ),
              );
              return RepaintBoundary(
                key: ValueKey<String>('rail_row_$id'),
                child: shown
                    ? ReorderableDelayedDragStartListener(
                        index: i,
                        child: row,
                      )
                    : row,
              );
            },
          ),
        ),
        Padding(
          padding: EdgeInsets.fromLTRB(18.w, 4.h, 18.w, 14.h),
          child: PawSignatureButton(
            key: const ValueKey<String>('rail_reset'),
            kind: PawButtonKind.secondary,
            label: 'pawmap_rail_reset'.tr,
            icon: Icons.restart_alt_rounded,
            color: PawMapTheme.accent,
            onTap: () {
              setState(() {
                _shown = List<String>.from(_defaultOrder);
                _hidden = <String>[];
              });
              _emit();
            },
          ),
        ),
      ],
    );
  }
}
