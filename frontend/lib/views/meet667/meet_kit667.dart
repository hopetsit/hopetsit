// 667 — PIÈCES des cartes de Rex (chat, rencontre, réservations).
//
// Maquettes de Daniel : `chat_667_daniel/recu` (Conversations, Etapes, Actions)
// et `reservations_667_daniel/recu`. Une carte = un cadre crème, un panneau
// teinté du rôle (mot-clé en capitales, titre, ligne à icône, Rex à droite),
// une phrase d'état, UN bouton plein, des liens.
//
// HABILLAGE SEULEMENT : libellés déjà traduits, aucun appel au serveur.
import 'package:hopetsit/widgets/care_text677.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// Panneau teinté : mot-clé, titre, une ligne ou deux, Rex.
class RexPanel667 extends StatelessWidget {
  const RexPanel667({
    super.key,
    required this.accent,
    required this.eyebrow,
    required this.title,
    required this.pose,
    this.lines = const <RexLine667>[],
    this.size = 80,
    this.titleKey,
    this.compact = false,
    this.small = false,
  });

  /// Petit téléphone : Rex 48, titre complet.
  final bool small;
  final Color accent;
  final String eyebrow;
  final String title;
  final Key? titleKey;
  final List<RexLine667> lines;
  final RexPose667 pose;
  final double size;

  /// Une ligne (clavier ouvert) : Rex 48, pas de lignes.
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final Color fg = D667.onTint(context, accent);
    return Container(
      width: double.infinity,
      padding: compact ? const EdgeInsets.fromLTRB(14, 8, 10, 8) : const EdgeInsets.fromLTRB(16, 14, 12, 14),
      decoration: BoxDecoration(
        color: D667.tint(context, accent),
        borderRadius: BorderRadius.circular(22),
      ),
      child: Row(
        children: <Widget>[
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                if (eyebrow.isNotEmpty)
                  Text(
                    eyebrow.toUpperCase(),
                    style: pop667(size: 11.5, weight: FontWeight.w700, color: fg, height: 1.3, letterSpacing: 0.1),
                  ),
                if (eyebrow.isNotEmpty) const SizedBox(height: 3),
                Semantics(
                  header: true,
                  child: Text(
                    title,
                    key: titleKey,
                    maxLines: compact ? 1 : null,
                    overflow: compact ? TextOverflow.ellipsis : null,
                    style: pop667(size: compact ? 15 : (small ? 17.5 : 20), color: D667.ink(context), height: 1.25),
                  ),
                ),
                if (!compact)
                  for (final RexLine667 l in lines)
                    Padding(
                      padding: const EdgeInsets.only(top: 6),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: <Widget>[
                          if (l.icon != null) ...<Widget>[
                            Padding(
                              padding: const EdgeInsets.only(top: 1),
                              child: Icon(l.icon, size: 17, color: fg),
                            ),
                            const SizedBox(width: 7),
                          ],
                          Expanded(
                            child: CareText677(
                              l.text,
                              textKey: l.textKey,
                              style: inter667(size: 14, weight: FontWeight.w600, color: fg, height: 1.3),
                            ),
                          ),
                        ],
                      ),
                    ),
              ],
            ),
          ),
          const SizedBox(width: 10),
          Rex667(pose, size: compact || small ? 48 : size),
        ],
      ),
    );
  }
}

@immutable
class RexLine667 {
  const RexLine667(this.text, {this.icon, this.textKey});
  final String text;
  final IconData? icon;
  final Key? textKey;
}

/// Le cadre : panneau, puis ce qui suit dessous.
class RexCard667 extends StatelessWidget {
  const RexCard667({
    super.key,
    required this.accent,
    required this.panel,
    this.children = const <Widget>[],
    this.onTap,
  });

  final Color accent;
  final Widget panel;
  final List<Widget> children;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final BorderRadius r = BorderRadius.circular(D667.rCard);
    return DecoratedBox(
      decoration: BoxDecoration(borderRadius: r, boxShadow: D667.cardShadow(context, accent)),
      child: Material(
        color: D667.card(context),
        borderRadius: r,
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(4),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                panel,
                if (children.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(12, 10, 12, 4),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: children,
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Phrase d'état sous le panneau.
class RexStatus667 extends StatelessWidget {
  const RexStatus667(this.text, {super.key, this.padding = const EdgeInsets.only(bottom: 10, left: 4, right: 4)});
  final String text;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) => Padding(
        padding: padding,
        child: Text(text, style: inter667(size: 14, weight: FontWeight.w500, color: D667.soft(context), height: 1.35)),
      );
}

@immutable
class RexLink667 {
  const RexLink667(this.label, this.onTap, {this.key});
  final String label;
  final VoidCallback? onTap;
  final Key? key;
}

/// Liens centrés séparés par « · » ; ils passent à la ligne s'il le faut,
/// jamais coupés, zone d'appui de 44.
class RexLinks667 extends StatelessWidget {
  const RexLinks667({super.key, required this.accent, required this.links});
  final Color accent;
  final List<RexLink667> links;

  @override
  Widget build(BuildContext context) {
    final Color fg = D667.accent(context, accent);
    Widget link(RexLink667 l) => Link661(key: l.key, label: l.label, color: fg, onTap: l.onTap);
    return LayoutBuilder(
      builder: (BuildContext c, BoxConstraints box) {
        // Une seule ligne si tout tient, sinon un lien par ligne (sans point
        // orphelin en début de ligne).
        final TextPainter p = TextPainter(
          text: TextSpan(text: links.map((RexLink667 l) => l.label).join(), style: inter667(size: 14, weight: FontWeight.w600)),
          textDirection: TextDirection.ltr,
          textScaler: MediaQuery.textScalerOf(c),
        )..layout();
        final double need = p.width * 1.03 + links.length * 24 + (links.length - 1) * 4;
        p.dispose();
        if (links.length > 1 && need > box.maxWidth) {
          return Column(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[for (final RexLink667 l in links) Center(child: link(l))],
          );
        }
        return Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: <Widget>[
            for (int i = 0; i < links.length; i++) ...<Widget>[
              if (i > 0)
                Container(width: 4, height: 4, decoration: BoxDecoration(color: fg, shape: BoxShape.circle)),
              Flexible(child: link(links[i])),
            ],
          ],
        );
      },
    );
  }
}

/// Rappel discret (bouclier) : payer dans l'app, lieu public…
class RexNote667 extends StatelessWidget {
  const RexNote667({super.key, required this.text, required this.accent, this.icon = Icons.verified_user_outlined, this.onTap});
  final String text;
  final Color accent;
  final IconData icon;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final Widget row = Padding(
      padding: const EdgeInsets.fromLTRB(4, 6, 4, 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Icon(icon, size: 17, color: D667.accent(context, accent)),
          const SizedBox(width: 8),
          Expanded(
            child: Text(text, style: inter667(size: 12.5, color: D667.soft(context), height: 1.4)),
          ),
          if (onTap != null) Icon(Icons.chevron_right_rounded, size: 18, color: D667.accent(context, accent)),
        ],
      ),
    );
    if (onTap == null) return row;
    return InkWell(borderRadius: BorderRadius.circular(14), onTap: onTap, child: row);
  }
}

/// Ligne d'action des grandes fenêtres (maquette « Actions ») : icône au trait,
/// libellé, chevron, dans une petite carte.
class RexRow667 extends StatelessWidget {
  const RexRow667({
    super.key,
    required this.icon,
    required this.label,
    required this.accent,
    required this.onTap,
    this.sub = '',
    this.danger = false,
  });
  final IconData icon;
  final String label;
  final String sub;
  final Color accent;
  final VoidCallback? onTap;
  final bool danger;

  @override
  Widget build(BuildContext context) {
    final Color ic = danger
        ? (D667.dark(context) ? const Color(0xFFFFB4A8) : const Color(0xFFB42318))
        : D667.accent(context, accent);
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Semantics(
        button: true,
        child: Material(
          color: D667.card(context),
          borderRadius: BorderRadius.circular(18),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 56),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 10, 12, 10),
                child: Row(
                  children: <Widget>[
                    Icon(icon, size: 22, color: ic),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: <Widget>[
                          Text(label, style: inter667(size: 15.5, weight: FontWeight.w600, color: danger ? ic : D667.ink(context), height: 1.25)),
                          if (sub.isNotEmpty) ...<Widget>[
                            const SizedBox(height: 2),
                            Text(sub, style: inter667(size: 12.5, color: D667.soft(context), height: 1.35)),
                          ],
                        ],
                      ),
                    ),
                    Icon(Icons.chevron_right_rounded, size: 22, color: D667.soft(context)),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Grande fenêtre du bas (maquette « Actions ») : fond crème, poignée, titre,
/// croix, contenu défilant, zone fixe en bas. Voile brun teinté, jamais gris.
Future<T?> showRexSheet667<T>(
  BuildContext context, {
  required Color accent,
  required String title,
  required Widget Function(BuildContext) body,
  Widget Function(BuildContext)? bottom,
  Key? sheetKey,
  double maxFraction = 0.94,
}) {
  return showModalBottomSheet<T>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    barrierColor: D667.veilOf(context),
    builder: (BuildContext ctx) => RexSheet667(
      key: sheetKey,
      accent: accent,
      title: title,
      body: body(ctx),
      bottom: bottom?.call(ctx),
      maxFraction: maxFraction,
    ),
  );
}

class RexSheet667 extends StatelessWidget {
  const RexSheet667({
    super.key,
    required this.accent,
    required this.title,
    required this.body,
    this.bottom,
    this.maxFraction = 0.94,
  });
  final Color accent;
  final String title;
  final Widget body;
  final Widget? bottom;
  final double maxFraction;

  @override
  Widget build(BuildContext context) {
    final MediaQueryData mq = MediaQuery.of(context);
    final double kb = mq.viewInsets.bottom;
    final double safe = kb > 0 ? 0 : appBottomInset(context);
    return Padding(
      padding: EdgeInsets.only(bottom: kb),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: (mq.size.height - kb) * maxFraction),
        child: Material(
          color: D667.page(context),
          // Sombre : un filet brun détache la fenêtre du voile.
          shape: RoundedRectangleBorder(
            borderRadius: const BorderRadius.vertical(top: Radius.circular(D667.rSheet)),
            side: D667.dark(context) ? const BorderSide(color: D667.lineDark) : BorderSide.none,
          ),
          clipBehavior: Clip.antiAlias,
          child: Scope667(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                const SizedBox(height: 10),
                Center(
                  child: Container(
                    width: 46,
                    height: 5,
                    decoration: BoxDecoration(
                      color: D667.slot(context, accent),
                      borderRadius: BorderRadius.circular(3),
                    ),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 12, 8, 4),
                  child: Row(
                    children: <Widget>[
                      Expanded(
                        child: Semantics(
                          header: true,
                          child: Text(title, style: pop667(size: 21, color: D667.ink(context))),
                        ),
                      ),
                      IconButton(
                        key: const ValueKey<String>('rex667_close'),
                        tooltip: MaterialLocalizations.of(context).closeButtonTooltip,
                        constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                        onPressed: () => Navigator.of(context).maybePop(),
                        icon: Icon(Icons.close_rounded, size: 24, color: D667.ink(context)),
                      ),
                    ],
                  ),
                ),
                Flexible(
                  child: SingleChildScrollView(
                    keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                    padding: EdgeInsets.fromLTRB(16, 8, 16, bottom == null ? 16 + safe : 12),
                    child: body,
                  ),
                ),
                if (bottom != null) Padding(padding: EdgeInsets.fromLTRB(16, 4, 16, 12 + safe), child: bottom),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
