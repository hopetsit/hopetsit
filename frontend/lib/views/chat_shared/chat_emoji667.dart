// 667 — bouton emoji de la saisie (maquettes du chat) : un petit panneau à la
// place du clavier. Aucun paquet, aucun envoi : l'emoji se pose dans le champ,
// à l'endroit du curseur ; la personne relit et envoie.
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667;

const String _kRecent = 'chat_emoji_recent_667';

/// Les plus utiles entre un propriétaire et un gardien, d'abord les animaux.
const List<String> kChatEmojis667 = <String>[
  '🐶', '🐱', '🐾', '🐕', '🐈', '🐩', '🐰', '🐹', '🦜', '🐢', '🦴', '🎾', //
  '❤️', '🧡', '💙', '💚', '😍', '🥰', '😊', '😂', '🤣', '😉', '😘', '🤗', //
  '👍', '👌', '🙏', '👏', '🙌', '💪', '👋', '🤝', '✅', '🎉', '🥳', '✨', //
  '🏡', '🚶', '🌳', '☀️', '🌧️', '🌙', '🚗', '🚲', '📍', '📷', '🕐', '🔑', //
  '🍖', '🥣', '💧', '☕', '😴', '😅', '🤔', '😢', '😬', '🤒', '💊', '🩹', //
];

/// Pose [emoji] à la place de la sélection. Pure.
TextEditingValue insertEmoji667(TextEditingValue v, String emoji) {
  final TextSelection s = v.selection;
  final int a = s.isValid ? s.start : v.text.length;
  final int b = s.isValid ? s.end : v.text.length;
  return TextEditingValue(
    text: v.text.replaceRange(a, b, emoji),
    selection: TextSelection.collapsed(offset: a + emoji.length),
  );
}

/// Efface le caractère (entier) avant le curseur. Pure.
TextEditingValue backspace667(TextEditingValue v) {
  final TextSelection s = v.selection;
  final int a = s.isValid ? s.start : v.text.length;
  final int b = s.isValid ? s.end : v.text.length;
  if (a != b) return TextEditingValue(text: v.text.replaceRange(a, b, ''), selection: TextSelection.collapsed(offset: a));
  if (a == 0) return v;
  final String before = v.text.substring(0, a).characters.skipLast(1).toString();
  return TextEditingValue(text: before + v.text.substring(a), selection: TextSelection.collapsed(offset: before.length));
}

class EmojiPanel667 extends StatefulWidget {
  const EmojiPanel667({super.key, required this.controller, required this.accent, required this.onKeyboard});
  final TextEditingController controller;
  final Color accent;

  /// « Clavier » : referme le panneau et rend le clavier.
  final VoidCallback onKeyboard;

  @override
  State<EmojiPanel667> createState() => _EmojiPanel667State();
}

class _EmojiPanel667State extends State<EmojiPanel667> {
  late final List<String> _recent = _read();

  static List<String> _read() {
    try {
      final dynamic v = GetStorage().read(_kRecent);
      if (v is List) return <String>[for (final dynamic x in v) if (kChatEmojis667.contains('$x')) '$x'].take(6).toList();
    } catch (_) {/* sans stockage : pas de récents */}
    return <String>[];
  }

  void _tap(String e) {
    widget.controller.value = insertEmoji667(widget.controller.value, e);
    HapticFeedback.selectionClick();
    try {
      final List<String> next = <String>[e, ..._read().where((String x) => x != e)].take(6).toList();
      GetStorage().write(_kRecent, next);
    } catch (_) {/* confort seulement */}
  }

  Widget _cell(String e) => Semantics(
        button: true,
        label: e,
        excludeSemantics: true,
        child: InkWell(
          key: ValueKey<String>('emoji667_$e'),
          borderRadius: BorderRadius.circular(14),
          onTap: () => _tap(e),
          child: Center(child: Text(e, textScaler: TextScaler.noScaling, style: const TextStyle(fontSize: 27, height: 1.1))),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final Color fg = D667.accent(context, widget.accent);
    // Petit téléphone : le panneau laisse de la place à la conversation.
    final double h = MediaQuery.sizeOf(context).height < 700 ? 168 : 224;
    Widget tool(Key key, IconData icon, String label, VoidCallback onTap, {bool text = true}) => InkWell(
          key: key,
          borderRadius: BorderRadius.circular(22),
          onTap: onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 44, minWidth: 48),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 10),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  Icon(icon, size: 20, color: fg, semanticLabel: text ? null : label),
                  if (text) ...<Widget>[
                    const SizedBox(width: 8),
                    Text(label, style: inter667(size: 14, weight: FontWeight.w600, color: fg)),
                  ],
                ],
              ),
            ),
          ),
        );
    return Container(
      key: const ValueKey<String>('emoji667_panel'),
      margin: const EdgeInsets.only(top: 8),
      padding: const EdgeInsets.fromLTRB(6, 6, 6, 0),
      decoration: BoxDecoration(color: D667.quiet(context), borderRadius: BorderRadius.circular(22)),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          SizedBox(
            height: h,
            child: GridView.extent(
              maxCrossAxisExtent: 48,
              padding: EdgeInsets.zero,
              children: <Widget>[
                for (final String e in _recent) _cell(e),
                for (final String e in kChatEmojis667)
                  if (!_recent.contains(e)) _cell(e),
              ],
            ),
          ),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: <Widget>[
              Flexible(child: tool(const ValueKey<String>('emoji667_keyboard'), Icons.keyboard_rounded, 'emoji667_kb'.tr, widget.onKeyboard)),
              tool(const ValueKey<String>('emoji667_back'), Icons.backspace_outlined, MaterialLocalizations.of(context).deleteButtonTooltip,
                  () => widget.controller.value = backspace667(widget.controller.value),
                  text: false),
            ],
          ),
        ],
      ),
    );
  }
}
