// 671 (20/12/2026, pack « Chat Sitter Walker » de Daniel) — habillage de la carte de la prestation : pastel du métier (bleu
// gardien, vert promeneur, pêche propriétaire), vraie photo de l'animal, créneau avec calendrier, état, boutons dans la carte.
// Rien que du dessin : les actions, leurs conditions et leurs appels restent dans chat_context0812 et chat_thread667.
import 'package:hopetsit/utils/slot663.dart' show noBreak663, slotPlain663;
import 'package:hopetsit/widgets/care_text677.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;

class ChatTone671 {
  const ChatTone671(this.top, this.low, this.night, this.ink, this.inkNight, this.start, this.end);
  final Color top, low, night; // fond de la carte
  final Color ink, inkNight; // état, icônes, contour
  final Color start, end; // bouton principal

  static const ChatTone671 sitter =
      ChatTone671(Color(0xFFDCE8FF), Color(0xFFECF3FF), Color(0xFF162F63), Color(0xFF1848BE), Color(0xFFA6CAFF), Color(0xFF2E6BFF), Color(0xFF1746C8));
  static const ChatTone671 walker =
      ChatTone671(Color(0xFFD5F5E1), Color(0xFFE9FBF0), Color(0xFF124331), Color(0xFF076032), Color(0xFF81F1AC), Color(0xFF0E9A50), Color(0xFF04693A));
  static const ChatTone671 owner =
      ChatTone671(Color(0xFFFFE0CE), Color(0xFFFFEFE4), Color(0xFF542412), Color(0xFFB23A0E), Color(0xFFFFBD88), Color(0xFFFF6A1A), Color(0xFFE33C12));

  static ChatTone671 of(String role) => role == 'sitter' ? sitter : role == 'walker' ? walker : owner;
  Color text(BuildContext c) => D667.dark(c) ? inkNight : ink;
}

/// Boîte de la carte.
class ChatCardBox671 extends StatelessWidget {
  const ChatCardBox671({super.key, required this.tone, required this.child});
  final ChatTone671 tone;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final bool dark = D667.dark(context);
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(22),
        color: dark ? tone.night : null,
        gradient: dark ? null : LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: <Color>[tone.top, tone.low]),
      ),
      child: child,
    );
  }
}

/// Photo de l'animal, cerclée de la couleur du métier ; sans photo : la patte.
class ChatPet671 extends StatelessWidget {
  const ChatPet671({super.key, required this.url, required this.tone, required this.size});
  final String url;
  final ChatTone671 tone;
  final double size;

  @override
  Widget build(BuildContext context) {
    final Widget none = Container(
      color: D667.dark(context) ? Color.lerp(tone.night, Colors.white, 0.10) : Colors.white,
      alignment: Alignment.center,
      child: Icon(Icons.pets_rounded, size: size * 0.42, color: tone.text(context)),
    );
    return ExcludeSemantics(
      child: Container(
        width: size,
        height: size,
        padding: const EdgeInsets.all(2.5),
        decoration: BoxDecoration(shape: BoxShape.circle, color: tone.start),
        child: ClipOval(child: url.startsWith('http') ? Image.network(url, fit: BoxFit.cover, errorBuilder: (_, __, ___) => none) : none),
      ),
    );
  }
}

/// Bouton de la carte, 50 de haut : plein (dégradé du métier) ou clair à contour. Une ligne, réduite au besoin, jamais coupée.
class ChatBtn671 extends StatelessWidget {
  const ChatBtn671({super.key, required this.label, required this.tone, required this.onTap, this.icon, this.primary = false, this.busy = false});
  final String label;
  final ChatTone671 tone;
  final VoidCallback? onTap;
  final IconData? icon;
  final bool primary;
  final bool busy;

  /// Largeur du libellé entier, icône et marges comprises (bornée : un bouton court garde une vraie zone d'appui).
  double naturalWidth(BuildContext context) {
    final TextPainter p = TextPainter(
      text: TextSpan(text: label, style: pop667(size: 16, height: 1.2).copyWith(fontWeight: FontWeight.w600)),
      textDirection: TextDirection.ltr,
      textScaler: MediaQuery.textScalerOf(context),
      maxLines: 1,
    )..layout();
    final double w = p.width + 24 + (icon != null ? 31 : 0) + 3;
    p.dispose();
    return w.clamp(110, 260);
  }

  @override
  Widget build(BuildContext context) {
    final bool dark = D667.dark(context);
    final Color fg = primary ? Colors.white : D667.ink(context);
    final Color glyph = primary ? Colors.white : tone.text(context);
    final BorderRadius r = BorderRadius.circular(18);
    return Semantics(
      button: true,
      enabled: onTap != null && !busy,
      label: label,
      excludeSemantics: true,
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: r,
          color: primary ? null : (dark ? const Color(0xFF301810) : const Color(0xFFFFFCF8)),
          gradient: primary ? LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: <Color>[tone.start, tone.end]) : null,
          border: primary ? null : Border.all(color: dark ? tone.inkNight.withValues(alpha: 0.75) : tone.start, width: 1.5),
        ),
        child: Material(
          color: Colors.transparent,
          borderRadius: r,
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: busy ? null : onTap,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 50),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                child: Row(mainAxisAlignment: MainAxisAlignment.center, children: <Widget>[
                  if (busy)
                    SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2.2, color: glyph))
                  else if (icon != null)
                    Icon(icon, size: 22, color: glyph),
                  if (busy || icon != null) const SizedBox(width: 9),
                  Flexible(
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Text(label, maxLines: 1, softWrap: false, style: pop667(size: 16, color: fg, height: 1.2).copyWith(fontWeight: FontWeight.w600)),
                    ),
                  ),
                ]),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Ligne « icône + texte » (créneau, état, rencontre).
class ChatFact671 extends StatelessWidget {
  const ChatFact671({super.key, required this.icon, required this.text, required this.color, this.iconColor, this.size = 14, this.bold = false, this.lines = 2, this.textKey});
  final IconData? icon;
  final String text;
  final Color color;
  final Color? iconColor;
  final double size;
  final bool bold;
  final int lines;
  final Key? textKey;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 4),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
          if (icon != null) ...<Widget>[
            Padding(padding: const EdgeInsets.only(top: 1), child: Icon(icon, size: size + 3, color: iconColor ?? color)),
            const SizedBox(width: 6),
          ],
          Expanded(
            child: Text(text,
                key: textKey, maxLines: lines, overflow: TextOverflow.ellipsis, style: inter667(size: size, weight: bold ? FontWeight.w700 : FontWeight.w600, color: color, height: 1.28)),
          ),
        ]),
      );
}

/// 676 (ZOE) — le créneau : « 25 déc. 2026 · 9 h–20 h ». Tout sur une ligne si la place le permet ; sinon les heures passent
/// ENTIÈRES à la ligne suivante, jamais coupées (« 9 h » / « –20 h »). Une plage plus large que la ligne (très grand texte)
/// se réduit juste ce qu'il faut.
class ChatSlot676 extends StatelessWidget {
  const ChatSlot676({super.key, required this.days, required this.hours, required this.color, this.size = 14, this.textKey});
  final String days;
  final String hours;
  final Color color;
  final double size;
  final Key? textKey;

  @override
  Widget build(BuildContext context) {
    final TextStyle style = inter667(size: size, weight: FontWeight.w600, color: color, height: 1.28);
    final String full = <String>[days, hours].where((String x) => x.isNotEmpty).join(' · ');
    return Padding(
      padding: const EdgeInsets.only(top: 4),
      child: LayoutBuilder(builder: (BuildContext context, BoxConstraints outer) => Row(crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
        // 677 — petit téléphone, deux années écrites : le calendrier laisse sa place à la date, qui reste lisible.
        if (CareText677.fit(context, days, style, outer.maxWidth - size - 9).$2 > 0.9) ...<Widget>[
          Padding(padding: const EdgeInsets.only(top: 1), child: Icon(Icons.calendar_today_rounded, size: size + 3, color: color)),
          const SizedBox(width: 6),
        ],
        Expanded(
          child: LayoutBuilder(builder: (BuildContext context, BoxConstraints box) {
            bool fits(String text) {
              final TextPainter p = TextPainter(
                text: TextSpan(text: text, style: DefaultTextStyle.of(context).style.merge(style)),
                maxLines: 1,
                textDirection: Directionality.of(context),
                textScaler: MediaQuery.textScalerOf(context),
              )..layout(maxWidth: box.maxWidth);
              final bool ok = !p.didExceedMaxLines;
              p.dispose();
              return ok;
            }

            if (days.isEmpty || hours.isEmpty || fits(full)) {
              if (hours.isEmpty) return CareText677(full, textKey: textKey, maxLines: 3, style: style); // 677
              final Text one = Text(full, key: textKey, maxLines: 1, softWrap: false, style: style);
              return days.isNotEmpty ? one : FittedBox(fit: BoxFit.scaleDown, alignment: AlignmentDirectional.centerStart, child: one);
            }
            return Column(key: textKey, crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
              CareText677(days, textKey: const Key('chat676_slot_days'), maxLines: 3, style: style),
              FittedBox(
                fit: BoxFit.scaleDown,
                alignment: AlignmentDirectional.centerStart,
                child: Text(hours, key: const Key('chat676_slot_hours'), maxLines: 1, softWrap: false, style: style),
              ),
            ]);
          }),
        ),
      ])),
    );
  }
}

/// « 2 janv. 2027 → 5 janv. 2027 » → « 2 → 5 janv. 2027 » quand seul le jour change. Autres écritures : inchangées. Pure.
String shortRange671(String s) {
  final String plain = slotPlain663(s);
  final List<String> p = plain.split(' → ');
  if (p.length != 2) return s;
  final RegExp day = RegExp(r'^(\d{1,2}\.?) (.+)$');
  final RegExpMatch? a = day.firstMatch(p[0].trim()), b = day.firstMatch(p[1].trim());
  if (a == null || b == null || a.group(2) != b.group(2)) return s;
  final String out = '${a.group(1)} → ${b.group(0)}';
  return plain == s ? out : noBreak663(out); // 677 — insécable comme son entrée
}
