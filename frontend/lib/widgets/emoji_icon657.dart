// 657 (07/12/2026 — NORME_DESIGN : pas d'émoji dans l'interface).
//
// [EmojiIcon657] affiche une ICÔNE du kit (Material arrondie) à la place d'un
// émoji. Deux usages :
//  - un pictogramme fixe de l'app : `EmojiIcon657.icon(Icons.…)` ;
//  - un pictogramme envoyé par le serveur (récompenses PawPoints, niveaux) :
//    `EmojiIcon657(code, fallback: Icons.…)` — les émojis connus sont
//    remplacés par leur icône, un émoji inconnu reste affiché tel quel (on ne
//    réécrit pas un contenu du serveur qu'on ne connaît pas).
//
// Les émojis ne sont écrits ici que par leur code (« \u{…} ») : aucun glyphe
// d'émoji dans le source.
import 'package:flutter/material.dart';

class EmojiSpec657 {
  const EmojiSpec657(this.icon, [this.tint]);
  final IconData icon;

  /// Teinte propre au pictogramme (médailles, pastilles de niveau) ; null =
  /// la couleur demandée par l'écran.
  final Color? tint;
}

const Color _bronze657 = Color(0xFFB87333);
const Color _silver657 = Color(0xFF7C93B8); // argent bleuté
const Color _gold657 = Color(0xFFE0A100);

/// Émoji (sans sélecteur de variante) → icône du kit.
const Map<String, EmojiSpec657> kEmojiIcons657 = <String, EmojiSpec657>{
  '\u{1F381}': EmojiSpec657(Icons.card_giftcard_rounded), // cadeau
  '\u{1F43E}': EmojiSpec657(Icons.pets_rounded), // pattes
  '\u{1F415}': EmojiSpec657(Icons.pets_rounded),
  '\u{1F436}': EmojiSpec657(Icons.pets_rounded),
  '\u{1F949}': EmojiSpec657(Icons.military_tech_rounded, _bronze657),
  '\u{1F948}': EmojiSpec657(Icons.military_tech_rounded, _silver657),
  '\u{1F947}': EmojiSpec657(Icons.military_tech_rounded, _gold657),
  '\u{1F3C5}': EmojiSpec657(Icons.military_tech_rounded),
  '\u{1F3C6}': EmojiSpec657(Icons.emoji_events_rounded, _gold657),
  '\u{1F7E3}': EmojiSpec657(Icons.circle, Color(0xFF7C3AED)),
  '\u{1F7E1}': EmojiSpec657(Icons.circle, _gold657),
  '\u{1F7E2}': EmojiSpec657(Icons.circle, Color(0xFF16A34A)),
  '\u{1F338}': EmojiSpec657(Icons.local_florist_rounded, Color(0xFFE0568B)),
  '\u{1F6A9}': EmojiSpec657(Icons.flag_rounded),
  '\u{2764}': EmojiSpec657(Icons.favorite_rounded, Color(0xFFE0361F)),
  '\u{1FA99}': EmojiSpec657(Icons.paid_rounded, _gold657),
  '\u{1F48E}': EmojiSpec657(Icons.diamond_rounded),
  '\u{1F525}': EmojiSpec657(Icons.local_fire_department_rounded, Color(0xFFE0361F)),
  '\u{1F451}': EmojiSpec657(Icons.workspace_premium_rounded, _gold657),
  '\u{1F511}': EmojiSpec657(Icons.key_rounded),
  '\u{1F4CD}': EmojiSpec657(Icons.place_rounded),
  '\u{1F4C5}': EmojiSpec657(Icons.calendar_month_rounded),
  '\u{1F4BC}': EmojiSpec657(Icons.account_balance_wallet_rounded),
  '\u{2795}': EmojiSpec657(Icons.add_rounded),
  '\u{2705}': EmojiSpec657(Icons.check_circle_rounded, Color(0xFF16A34A)),
  '\u{26A0}': EmojiSpec657(Icons.warning_amber_rounded, Color(0xFFB45309)),
  '\u{2B50}': EmojiSpec657(Icons.star_rounded, _gold657),
  '\u{1F31F}': EmojiSpec657(Icons.star_rounded, _gold657),
  '\u{1F4F8}': EmojiSpec657(Icons.photo_camera_rounded),
  '\u{1F4F7}': EmojiSpec657(Icons.photo_camera_rounded),
  '\u{1F4AC}': EmojiSpec657(Icons.chat_bubble_rounded),
  '\u{1F465}': EmojiSpec657(Icons.group_rounded),
  '\u{1F91D}': EmojiSpec657(Icons.handshake_rounded),
  '\u{1F680}': EmojiSpec657(Icons.rocket_launch_rounded),
  '\u{1F9F8}': EmojiSpec657(Icons.toys_rounded),
  '\u{1F3E0}': EmojiSpec657(Icons.home_rounded),
  '\u{1F6B6}': EmojiSpec657(Icons.directions_walk_rounded),
  '\u{1F4DD}': EmojiSpec657(Icons.edit_note_rounded),
  '\u{2728}': EmojiSpec657(Icons.auto_awesome_rounded, _gold657),
  '\u{1F389}': EmojiSpec657(Icons.celebration_rounded),
};

/// Icône du kit pour [emoji], ou null si on ne le connaît pas.
EmojiSpec657? emojiSpec657(String? emoji) {
  if (emoji == null) return null;
  // Sans le sélecteur de variante (U+FE0F) ni les espaces.
  final String e = emoji.replaceAll('\u{FE0F}', '').trim();
  if (e.isEmpty) return null;
  return kEmojiIcons657[e];
}

class EmojiIcon657 extends StatelessWidget {
  /// Pictogramme venu du serveur : icône du kit si l'émoji est connu, sinon
  /// [fallback] quand le serveur n'a rien envoyé, sinon le texte tel quel.
  const EmojiIcon657(
    this.emoji, {
    super.key,
    required this.size,
    this.color,
    this.fallback = Icons.pets_rounded,
  }) : _icon = null;

  /// Pictogramme fixe de l'app.
  const EmojiIcon657.icon(
    IconData icon, {
    super.key,
    required this.size,
    this.color,
  })  : _icon = icon,
        emoji = null,
        fallback = icon;

  final String? emoji;
  final IconData? _icon;
  final double size;
  final Color? color;
  final IconData fallback;

  @override
  Widget build(BuildContext context) {
    if (_icon != null) return Icon(_icon, size: size, color: color);
    final String raw = (emoji ?? '').trim();
    if (raw.isEmpty) return Icon(fallback, size: size, color: color);
    final EmojiSpec657? spec = emojiSpec657(raw);
    if (spec != null) {
      return Icon(spec.icon, size: size, color: spec.tint ?? color);
    }
    // Contenu du serveur inconnu de l'app : affiché tel quel.
    return Text(raw, style: TextStyle(fontSize: size * 0.86, height: 1.0));
  }
}
