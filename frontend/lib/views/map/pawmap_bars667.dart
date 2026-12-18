// 667 (PAM, 17/12/2026) — LES DEUX BARRES : outils, ordre, réglage par profil.
//
// Pack « PawMap, trois rôles » : chaque barre montre ses quatre premiers
// raccourcis, le reste vit dans « ••• » ; on choisit l'ordre et les cases ; le
// réglage est retenu PAR BARRE et PAR PROFIL.
//
// Où c'est enregistré :
//   · sur le COMPTE, comme avant (`pawMap.rail`, `pawMap.capsule`, repli) : les
//     autres téléphones et le site le relisent ;
//   · sur le TÉLÉPHONE, par profil : le serveur n'a qu'une valeur pour les trois
//     profils (il les synchronise). [PawBarPrefs667.pick] tranche : mon réglage
//     de CE profil gagne, sauf si le compte a été changé depuis AILLEURS après.
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';

import 'package:hopetsit/utils/pawmap_theme.dart';

import 'widgets/pawmap_chrome667.dart' show PawTone667;
import 'widgets/pawmap_line667.dart';
import 'widgets/pawmap_rail.dart';

/// Dessin d'un outil : icône au trait, teinte, ligne courte.
class PawToolLook667 {
  const PawToolLook667(this.icon, this.tone, this.subKey);
  final String icon;
  final PawTone667 tone;
  final String subKey;
  String get sub => subKey.isEmpty ? '' : subKey.tr;
}

const Map<String, PawToolLook667> kPawToolLooks667 = <String, PawToolLook667>{
  // gauche
  'pawpoints': PawToolLook667(PawLine667.medal, PawTone667.gold, 'pm667_sub_pawpoints'),
  'around': PawToolLook667(PawLine667.mapPin, PawTone667.pink, 'pm667_sub_around'),
  'directions': PawToolLook667(PawLine667.route, PawTone667.green, 'pm667_sub_directions'),
  'live_friends': PawToolLook667(PawLine667.users, PawTone667.pink, 'pm667_sub_live_friends'),
  'chat': PawToolLook667(PawLine667.chat, PawTone667.blue, 'pm667_sub_chat'),
  'photo': PawToolLook667(PawLine667.camera, PawTone667.orange, 'pm667_sub_photo'),
  'spots': PawToolLook667(PawLine667.paw, PawTone667.gold, 'pm667_sub_spots'),
  'tag': PawToolLook667(PawLine667.mapPinPlus, PawTone667.blue, 'pm667_sub_tag'),
  'report': PawToolLook667(PawLine667.alert, PawTone667.orange, 'pm667_sub_report'),
  // droite
  'layers': PawToolLook667(PawLine667.layers, PawTone667.pink, 'pm667_sub_layers'),
  'satellite': PawToolLook667(PawLine667.globe, PawTone667.blue, 'pm667_sub_satellite'),
  'zoom_in': PawToolLook667(PawLine667.plus, PawTone667.blue, ''),
  'zoom_out': PawToolLook667(PawLine667.minus, PawTone667.blue, ''),
  'feed': PawToolLook667(PawLine667.flag, PawTone667.orange, 'pm667_sub_feed'),
  'locate': PawToolLook667(PawLine667.locate, PawTone667.orange, 'pm667_sub_locate'),
  'balade': PawToolLook667(PawLine667.footprints, PawTone667.green, 'pm667_sub_balade'),
  'eye': PawToolLook667(PawLine667.eye, PawTone667.pink, 'pm667_sub_eye'),
  'everyone': PawToolLook667(PawLine667.users, PawTone667.green, 'pm667_sub_everyone'),
  'action': PawToolLook667(PawLine667.megaphone, PawTone667.orange, ''),
};

/// Raccourcis de la barre de DROITE, ordre d'origine (celui du pack).
final List<PawRailSpec> kPawRightSpecs667 = <PawRailSpec>[
  const PawRailSpec(
      id: 'layers',
      icon: Icons.layers_rounded,
      svg: '',
      color: PawMapTheme.rose,
      g1: PawMapTheme.rose,
      g2: PawMapTheme.roseDark,
      labelKey: 'pm667_tool_layers',
      helpKey: 'pawmap_rail_help_layers'),
  pawCapsuleSlotOf('satellite')!,
  const PawRailSpec(
      id: 'zoom_in',
      icon: Icons.add_rounded,
      svg: '',
      color: PawMapTheme.sitter,
      g1: PawMapTheme.sitter,
      g2: PawMapTheme.sitter,
      labelKey: 'pm667_tool_zoom_in',
      helpKey: 'h667_zoom_b'),
  const PawRailSpec(
      id: 'zoom_out',
      icon: Icons.remove_rounded,
      svg: '',
      color: PawMapTheme.sitter,
      g1: PawMapTheme.sitter,
      g2: PawMapTheme.sitter,
      labelKey: 'pm667_tool_zoom_out',
      helpKey: 'h667_zoom_b'),
  kPawFeedSpec,
  const PawRailSpec(
      id: 'locate',
      icon: Icons.my_location_rounded,
      svg: '',
      color: PawMapTheme.accent,
      g1: PawMapTheme.accent,
      g2: PawMapTheme.accent,
      labelKey: 'pm667_my_position',
      helpKey: 'h667_locate_b'),
  pawCapsuleSlotOf('balade')!,
  pawCapsuleSlotOf('eye')!,
  pawCapsuleSlotOf('everyone')!,
];

List<String> get kPawRightDefault667 =>
    kPawRightSpecs667.map((s) => s.id).toList(growable: false);

const Set<String> _kNewRight667 = <String>{'layers', 'zoom_in', 'zoom_out', 'locate'};

PawRailSpec? pawRightSpecOf667(String id) {
  for (final s in kPawRightSpecs667) {
    if (s.id == id) return s;
  }
  return null;
}

/// Le réglage vient-il d'une version qui connaît ces raccourcis ?
bool pawRightIsNew667(List<String>? saved) =>
    saved != null && saved.any(_kNewRight667.contains);

/// Ordre de la barre de droite à partir de ce qui est enregistré.
///   · jamais réglé → l'ordre du pack (couches, satellite, +, −, …) ;
///   · réglé avant le 667 (ma position, + et − étaient fixes en tête, hors
///     liste) → le premier choix de la personne garde sa place sur la carte,
///     entre les couches et le zoom ; ses autres choix suivent ; ce qu'elle
///     avait masqué le reste ;
///   · réglé au 667 → tel quel, ids connus, sans doublon.
List<String> pawRightOrder667(List<String>? saved) {
  if (saved == null) return kPawRightDefault667;
  final List<String> known = <String>[];
  for (final id in saved) {
    if (pawRightSpecOf667(id) != null && !known.contains(id)) known.add(id);
  }
  if (pawRightIsNew667(saved)) return known;
  return <String>[
    'layers',
    if (known.isNotEmpty) known.first,
    'zoom_in',
    'zoom_out',
    ...known.skip(1),
    'locate',
  ];
}

// ─── réglage par profil ───────────────────────────────────────────────────

/// Une valeur retenue sur ce téléphone pour un profil, et son heure.
typedef PawBarSaved667 = ({Object? value, String at});

class PawBarPrefs667 {
  PawBarPrefs667({GetStorage? box}) : _box = box;

  static const String storageKey = 'pawmap667_bars';
  final GetStorage? _box;
  GetStorage get _b => _box ?? GetStorage();

  Map<String, dynamic> _read() {
    try {
      final raw = _b.read(storageKey);
      return raw is Map ? Map<String, dynamic>.from(raw) : <String, dynamic>{};
    } catch (_) {
      return <String, dynamic>{};
    }
  }

  /// Retient [value] pour [role] ; [at] = l'heure posée par le compte au même
  /// moment (MapPrefsService.localAt), pour reconnaître plus tard un changement
  /// fait ailleurs.
  void save(String role, String field, Object value, String at) {
    final Map<String, dynamic> all = _read();
    all['$role.$field'] = <String, dynamic>{'v': value, 'at': at};
    all['mine.$field'] = at;
    try {
      _b.write(storageKey, all);
    } catch (_) {/* stockage indisponible : le compte suffit */}
  }

  PawBarSaved667? of(String role, String field) {
    final raw = _read()['$role.$field'];
    if (raw is! Map) return null;
    return (value: raw['v'], at: (raw['at'] ?? '').toString());
  }

  String? lastMine(String field) => _read()['mine.$field'] as String?;

  /// La valeur à montrer pour [role].
  Object? resolve(String role, String field, Object? account, String? accountAt) =>
      pick(
          mine: of(role, field),
          account: account,
          accountAt: accountAt,
          lastMineAt: lastMine(field));

  /// Pure : mon réglage de ce profil, sauf si le compte a changé AILLEURS après
  /// (heure du compte différente de la dernière que ce téléphone a posée, et
  /// plus récente que mon réglage).
  static Object? pick({
    required PawBarSaved667? mine,
    required Object? account,
    required String? accountAt,
    required String? lastMineAt,
  }) {
    if (mine == null) return account;
    if (accountAt != null && accountAt != lastMineAt) {
      final DateTime? a = DateTime.tryParse(accountAt);
      final DateTime? m = DateTime.tryParse(mine.at);
      if (a != null && (m == null || a.isAfter(m))) return account;
    }
    return mine.value;
  }
}
