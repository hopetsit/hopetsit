// 667 (PAM, 15/12/2026 — ordre de Daniel : « avec ce nouveau style de l'app,
// fais dans le même design la page Chat et Réservation ») — LES PIÈCES du
// nouveau design pour Réservations (page des 3 rôles, fiche, feuilles). Même
// famille que les accueils v2 : dégradé 135° du rôle, crème, cartes sans
// contour à ombre douce teintée, coins 26-32, pilules, Poppins pour les titres,
// Inter pour le texte, AUCUN gris (textes discrets en brun #6B3A26).
//
// Jetons : `utils/design667.dart` ; boutons : `widgets/ui661.dart` ; en-tête des
// pages d'onglet : `chat_shared/chat667_kit.dart` (lecture seule ici).
//
// ⚠️ `booking_ui_kit.dart` sert aussi HORS Réservations (portefeuille,
// factures, accueils…) : ses états vide / chargement / erreur et ses onglets
// gardent leur ancien rendu là-bas ; les versions 667 ci-dessous ne servent
// qu'aux pages Réservations et aux fiches.
//
// HABILLAGE SEULEMENT : aucun appel au serveur, aucun montant calculé ici ; les
// libellés arrivent déjà traduits et les clés de test sont posées par l'appelant.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';

import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/server_error_message.dart' show displayError667;
import 'package:hopetsit/utils/status_bar667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show hasPageBelow668, pop667, inter667;
import 'package:hopetsit/widgets/role_chip.dart' show roleLabelKey;
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show IconTile667, RoundButton667;
import 'package:hopetsit/widgets/status0912.dart';
import 'package:hopetsit/widgets/ui661.dart';

// ═══════════════════════════════ En-tête ═══════════════════════════════

/// « Paiements et factures » de l'en-tête clair : pilule crème à ombre douce,
/// icône au ton du profil, libellé visible (jamais coupé : deux lignes au besoin).
class ResaHeaderPill667 extends StatelessWidget {
  const ResaHeaderPill667({
    super.key,
    required this.icon,
    required this.label,
    required this.onTap,
    this.maxWidth,
    this.lines671,
  });

  /// 671 (ZOE, X25) — lignes décidées par l'en-tête (« Paiements / et factures ») : jamais coupées au milieu d'un mot.
  final String? lines671;

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  /// Largeur maximale (défaut : 46 % de l'écran).
  final double? maxWidth;

  Widget _text(BuildContext context, String s, {bool wrap = true}) => Text(
        s,
        maxLines: 2,
        softWrap: wrap,
        textWidthBasis: TextWidthBasis.longestLine,
        textScaler: MediaQuery.textScalerOf(context).clamp(maxScaleFactor: 1.2),
        style: inter667(size: 13, weight: FontWeight.w700, color: D667.ink(context), height: 1.2),
      );

  @override
  Widget build(BuildContext context) {
    final double maxW = maxWidth ?? MediaQuery.sizeOf(context).width * 0.46;
    final Color accent = AppColors.activeRoleAccent();
    return Semantics(
      button: true,
      label: label,
      excludeSemantics: true,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: maxW),
        child: DecoratedBox(
          decoration: BoxDecoration(borderRadius: BorderRadius.circular(26), boxShadow: D667.cardShadow(context, accent)),
          child: Material(
          color: D667.card(context),
          shape: const StadiumBorder(),
          child: InkWell(
            customBorder: const StadiumBorder(),
            onTap: onTap,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 44),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(12, 6, 14, 6),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    Icon(icon, size: 18, color: D667.accent(context, accent)),
                    const SizedBox(width: 7),
                    Flexible(
                      child: lines671 == null
                          ? _text(context, label)
                          : FittedBox(fit: BoxFit.scaleDown, alignment: Alignment.centerLeft, child: _text(context, lines671!, wrap: false)),
                    ),
                  ],
                ),
              ),
            ),
          ),
          ),
        ),
      ),
    );
  }
}

/// En-tête de la page Réservations (maquettes `reservations_667_daniel`) :
/// clair, titre à l'encre et profil actif dessous, heure foncée. Le titre n'est JAMAIS coupé
/// au milieu d'un mot et l'accès « Paiements et factures » passe SOUS le titre
/// quand les deux ne tiennent pas côte à côte (320 px, allemand, polonais,
/// texte agrandi).
class ResaHeader667 extends StatelessWidget {
  const ResaHeader667({
    super.key,
    required this.role,
    required this.title,
    this.titleKey,
    this.showBack = false,
    this.backLabel = '',
    this.pill,
  });

  final String role;
  final String title;
  final Key? titleKey;
  final bool showBack;
  final String backLabel;

  /// Pilule d'accès à droite (ou dessous) — [ResaHeaderPill667].
  final ResaHeaderPill667? pill;

  static TextStyle _titleStyle(BuildContext context) =>
      pop667(size: 22, color: D667.ink(context), letterSpacing: -0.4);

  double _oneLine(BuildContext context, String text, TextStyle style, {double maxScale = 99}) {
    final TextPainter tp = TextPainter(
      text: TextSpan(text: text, style: DefaultTextStyle.of(context).style.merge(style)), // 671 — même espacement que le texte posé
      maxLines: 1,
      textDirection: Directionality.of(context),
      textScaler: MediaQuery.textScalerOf(context).clamp(maxScaleFactor: maxScale),
    )..layout();
    final double w = tp.width;
    tp.dispose();
    return w;
  }

  /// Largeur de la plus longue des deux lignes, coupées à l'espace le plus
  /// central ; infinie si le libellé est d'un seul mot.
  static int _cut671(String label) {
    int cut = -1;
    for (int i = 0; i < label.length; i++) {
      if (label[i] == ' ' && (cut < 0 || (i - label.length / 2).abs() < (cut - label.length / 2).abs())) cut = i;
    }
    return cut;
  }

  double _twoLines(BuildContext context, String label) {
    final int cut = _cut671(label);
    if (cut < 0) return double.infinity;
    final TextStyle st = inter667(size: 13, weight: FontWeight.w700, height: 1.2);
    final double a = _oneLine(context, label.substring(0, cut), st, maxScale: 1.2);
    final double b = _oneLine(context, label.substring(cut + 1), st, maxScale: 1.2);
    return a > b ? a : b;
  }

  @override
  Widget build(BuildContext context) {
    final Role667 r = D667.role(role);
    final double top = (MediaQuery.paddingOf(context).top < 20 ? 20 : MediaQuery.paddingOf(context).top) + 6;
    // 668 — jamais de flèche sans page à fermer (voir `hasPageBelow668`).
    final bool canGoBack = showBack && hasPageBelow668(context);
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: StatusBar667.page(context),
      child: Container(
        key: const ValueKey<String>('tab_header667'),
        width: double.infinity,
        padding: EdgeInsets.fromLTRB(16, top, 16, 2),
        child: LayoutBuilder(
          builder: (BuildContext context, BoxConstraints c) {
            final double backW = canGoBack ? 48 : 0;
            final double room = c.maxWidth - backW;
            final Widget titleText = Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                Semantics(
                  header: true,
                  child: OneLine657(
                    child: Text(title, key: titleKey, maxLines: 1, softWrap: false, style: _titleStyle(context)),
                  ),
                ),
                // Maquettes : le profil actif, dans sa couleur.
                Text(
                  roleLabelKey(role).tr,
                  key: const ValueKey<String>('resa667_role'),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: inter667(size: 13.5, weight: FontWeight.w700, color: D667.accent(context, r.main), height: 1.25),
                ),
              ],
            );
            final Widget? back = canGoBack
                ? Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: RoundButton667(
                      key: const ValueKey<String>('tab_header667_back'),
                      icon: Icons.arrow_back_ios_new_rounded,
                      accent: r.main,
                      size: 40,
                      label: backLabel,
                      onTap: () => Navigator.of(context).maybePop(),
                    ),
                  )
                : null;
            if (pill == null) {
              return Row(children: <Widget>[if (back != null) back, Expanded(child: titleText)]);
            }
            // Côte à côte seulement si le titre tient sur UNE ligne à sa taille
            // à côté de la pilule (à sa largeur naturelle, plafonnée à 46 %).
            final double titleW = _oneLine(context, title, _titleStyle(context));
            final double oneW = _oneLine(
                  context,
                  pill!.label,
                  inter667(size: 13, weight: FontWeight.w700, height: 1.2),
                  maxScale: 1.2,
                ) +
                54;
            final double capW = MediaQuery.sizeOf(context).width * 0.46;
            final double pillW = oneW > capW ? capW : oneW;
            final int cut = _cut671(pill!.label);
            final String two = cut < 0 ? pill!.label : '${pill!.label.substring(0, cut)}\n${pill!.label.substring(cut + 1)}';
            // Maquettes : « Paiements / et factures » sur deux lignes à côté du
            // titre quand une seule ligne ne tient pas.
            final double twoW = _twoLines(context, pill!.label) + 56;
            for (final (double w, String lines) in <(double, String)>[(pillW, oneW > capW ? two : pill!.label), (twoW, two)]) {
              if (titleW + 10 + w > room) continue;
              return Row(
                children: <Widget>[
                  if (back != null) back,
                  Expanded(child: titleText),
                  const SizedBox(width: 10),
                  ResaHeaderPill667(
                    key: pill!.key,
                    icon: pill!.icon,
                    label: pill!.label,
                    onTap: pill!.onTap,
                    lines671: lines,
                    maxWidth: w,
                  ),
                ],
              );
            }
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                Row(children: <Widget>[if (back != null) back, Expanded(child: titleText)]),
                const SizedBox(height: 10),
                ResaHeaderPill667(
                  key: pill!.key,
                  icon: pill!.icon,
                  label: pill!.label,
                  onTap: pill!.onTap,
                  maxWidth: c.maxWidth,
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

/// Barre du haut d'une fiche (page empilée) : crème, bouton rond teinté de
/// retour, titre Poppins centré, heure du téléphone foncée (brune en sombre).
class ResaDetailBar667 extends StatelessWidget implements PreferredSizeWidget {
  const ResaDetailBar667({
    super.key,
    required this.title,
    required this.accent,
    this.actions = const <Widget>[],
  });

  final String title;
  final Color accent;
  final List<Widget> actions;

  @override
  Size get preferredSize => const Size.fromHeight(64);

  @override
  Widget build(BuildContext context) {
    final bool canPop = ModalRoute.of(context)?.canPop ?? false;
    return AppBar(
      backgroundColor: D667.page(context),
      elevation: 0,
      scrolledUnderElevation: 0,
      surfaceTintColor: Colors.transparent,
      shadowColor: Colors.transparent,
      toolbarHeight: 64,
      automaticallyImplyLeading: false,
      systemOverlayStyle: StatusBar667.page(context),
      leadingWidth: canPop ? 64 : 0,
      leading: canPop
          ? Padding(
              padding: const EdgeInsets.only(left: 12),
              child: RoundButton667(
                key: const ValueKey<String>('resa667_back'),
                icon: Icons.arrow_back_ios_new_rounded,
                accent: accent,
                size: 42,
                label: MaterialLocalizations.of(context).backButtonTooltip,
                onTap: () => Navigator.of(context).maybePop(),
              ),
            )
          : null,
      centerTitle: true,
      title: Text(
        title,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: pop667(size: 18, color: D667.ink(context)),
      ),
      actions: <Widget>[...actions, const SizedBox(width: 12)],
    );
  }
}

// ═══════════════════════════════ Onglets ═══════════════════════════════

/// Onglets FIXES à parts égales (Daniel : jamais de défilement) : conteneur
/// pilule pâle, onglet choisi = pilule en dégradé du rôle + ombre douce, texte
/// blanc ; les autres en brun. Mêmes clés `booking_tab_<valeur>`, mêmes
/// compteurs que `BookingSegmentedTabs` (gardé tel quel pour la fiche animal).
class ResaTabs667 extends StatelessWidget {
  const ResaTabs667({
    super.key,
    required this.values,
    required this.selected,
    required this.label,
    required this.onSelected,
    required this.accent,
    this.icon,
    this.counts,
    this.margin = const EdgeInsets.fromLTRB(16, 14, 16, 8),
  });

  final List<String> values;
  final String selected;
  final String Function(String) label;
  final IconData Function(String)? icon;
  final ValueChanged<String> onSelected;
  final Color accent;
  final Map<String, int>? counts;
  final EdgeInsetsGeometry margin;

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const ValueKey<String>('resa667_tabs'),
      margin: margin,
      padding: const EdgeInsets.all(5),
      decoration: BoxDecoration(
        color: D667.card(context),
        borderRadius: BorderRadius.circular(29),
        boxShadow: D667.cardShadow(context, accent),
      ),
      // Texte agrandi : +35 % au plus ici, sinon chaque libellé se réduit à sa
      // façon et les onglets n'ont plus la même taille (règle 664).
      child: MediaQuery.withClampedTextScaling(
        maxScaleFactor: 1.35,
        child: Row(
          children: <Widget>[
            for (int i = 0; i < values.length; i++) ...<Widget>[
              if (i > 0) const SizedBox(width: 4),
              Expanded(child: _tab(context, values[i])),
            ],
          ],
        ),
      ),
    );
  }

  Widget _tab(BuildContext context, String v) {
    final bool on = v == selected;
    final int count = counts?[v] ?? 0;
    final Role667 r = D667.of(accent);
    final Color fg = on ? Colors.white : D667.soft(context);
    return Semantics(
      button: true,
      selected: on,
      label: count > 0 ? '${label(v)} · $count' : label(v),
      excludeSemantics: true,
      child: GestureDetector(
        key: ValueKey<String>('booking_tab_$v'),
        behavior: HitTestBehavior.opaque,
        onTap: () {
          try {
            HapticFeedback.selectionClick();
          } catch (_) {/* pas de moteur haptique */}
          onSelected(v);
        },
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          curve: Curves.easeOutCubic,
          constraints: const BoxConstraints(minHeight: 50),
          padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 7),
          decoration: BoxDecoration(
            gradient: on ? r.gradient : null,
            borderRadius: BorderRadius.circular(24),
            boxShadow: on ? D667.buttonShadow(context, accent) : null,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: <Widget>[
              Row(
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  if (icon != null) Icon(icon!(v), size: 17, color: fg),
                  if (count > 0) ...<Widget>[
                    const SizedBox(width: 4),
                    Container(
                      constraints: const BoxConstraints(minWidth: 18),
                      padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                      decoration: BoxDecoration(
                        color: on ? Colors.white : D667.tint(context, accent),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        '$count',
                        textAlign: TextAlign.center,
                        style: inter667(
                          size: 11,
                          weight: FontWeight.w800,
                          height: 1.25,
                          color: on ? r.main : D667.onTint(context, accent),
                        ),
                      ),
                    ),
                  ],
                ],
              ),
              const SizedBox(height: 3),
              FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  label(v),
                  maxLines: 1,
                  softWrap: false,
                  style: inter667(size: 13, weight: on ? FontWeight.w700 : FontWeight.w600, color: fg, height: 1.2),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ═══════════════════════════════ Pastilles ═══════════════════════════════

/// Pastille d'état d'une réservation (façon `DotPill667`) : fond pâle du sens
/// (confirmé, à faire, problème, neutre), petite icône, libellé gras.
class ResaStatusPill667 extends StatelessWidget {
  const ResaStatusPill667({super.key, required this.status});
  final StatusLabel0912 status;

  @override
  Widget build(BuildContext context) {
    final StatusColors0912 c = statusColors0912(context, status.kind);
    return Container(
      constraints: const BoxConstraints(minHeight: D667.hPill),
      padding: const EdgeInsets.fromLTRB(9, 4, 11, 4),
      decoration: BoxDecoration(color: c.bg, borderRadius: BorderRadius.circular(D667.hPill / 2)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Icon(statusIcon0912(status.kind), size: 14, color: c.fg),
          const SizedBox(width: 6),
          Flexible(
            child: Text(
              status.label,
              style: inter667(size: 12.5, weight: FontWeight.w700, color: c.fg, height: 1.25),
            ),
          ),
        ],
      ),
    );
  }
}

// ═══════════════════════════════ Cartes ═══════════════════════════════

/// Décoration d'une carte 667 : crème, coins 26, SANS contour, ombre douce
/// teintée du rôle (aucune en sombre).
BoxDecoration resaCardDecoration667(BuildContext context, Color accent, {double radius = D667.rCard}) =>
    BoxDecoration(
      color: D667.card(context),
      borderRadius: BorderRadius.circular(radius),
      boxShadow: D667.cardShadow(context, accent),
    );

/// Ligne d'information d'une carte : case d'icône teintée + titre + précision.
class ResaLine667 extends StatelessWidget {
  const ResaLine667({
    super.key,
    required this.icon,
    required this.title,
    required this.accent,
    this.sub = '',
    this.padding = const EdgeInsets.only(bottom: 12),
  });

  final IconData icon;
  final String title;
  final String sub;
  final Color accent;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) => Padding(
        padding: padding,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            IconTile667(icon: icon, accent: accent, size: 36),
            const SizedBox(width: 12),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.only(top: 1),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    Text(title, style: T661.bodyStrong(context).copyWith(fontSize: 15, height: 1.3)),
                    if (sub.trim().isNotEmpty) ...<Widget>[
                      const SizedBox(height: 2),
                      Text(sub.trim(), style: inter667(size: 13.5, color: D667.soft(context))),
                    ],
                  ],
                ),
              ),
            ),
          ],
        ),
      );
}

/// Titre de section d'une liste (Poppins, comme les accueils).
class ResaSectionTitle667 extends StatelessWidget {
  const ResaSectionTitle667({super.key, required this.text, this.first = false});
  final String text;
  final bool first;

  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.only(top: first ? 4 : 18, bottom: 12, left: 4, right: 4),
        child: Semantics(
          header: true,
          child: Text(text, style: T661.title(context, 20)),
        ),
      );
}

// ═══════════════════════ États vide / chargement / erreur ═══════════════════════

/// État vide 667 : grande case d'icône, titre Poppins, phrase brune, bouton.
class ResaEmpty667 extends StatelessWidget {
  const ResaEmpty667({
    super.key,
    required this.icon,
    required this.title,
    required this.accent,
    this.subtitle,
    this.ctaLabel,
    this.onCta,
    this.embedded = false,
    this.rex,
  });

  /// 667 — la pose de Rex (120) à la place de l'icône.
  final RexPose667? rex;
  final IconData icon;
  final String title;
  final String? subtitle;
  final String? ctaLabel;
  final VoidCallback? onCta;
  final Color accent;

  /// true = logé dans une liste (pas de défilement propre).
  final bool embedded;

  @override
  Widget build(BuildContext context) {
    final Widget card = Container(
      padding: const EdgeInsets.fromLTRB(22, 26, 22, 24),
      decoration: resaCardDecoration667(context, accent, radius: D667.rMain),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          if (rex != null) Rex667(rex!, size: 120) else IconTile667(icon: icon, accent: accent, size: 68),
          const SizedBox(height: 16),
          Text(title, textAlign: TextAlign.center, style: T661.title(context, 19)),
          if ((subtitle ?? '').isNotEmpty) ...<Widget>[
            const SizedBox(height: 6),
            Text(subtitle!, textAlign: TextAlign.center, style: inter667(size: 14.5, color: D667.soft(context))),
          ],
          if (ctaLabel != null && onCta != null) ...<Widget>[
            const SizedBox(height: 18),
            Secondary661(
              key: const ValueKey<String>('booking_empty_cta'),
              label: ctaLabel!,
              accent: accent,
              onTap: onCta,
            ),
          ],
        ],
      ),
    );
    if (embedded) {
      return Padding(padding: const EdgeInsets.only(top: 6, bottom: 14), child: card);
    }
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(20, 24, 20, 120),
      children: <Widget>[card],
    );
  }
}

/// État d'erreur 667 : message lisible (jamais technique) + « Réessayer ».
class ResaError667 extends StatelessWidget {
  const ResaError667({
    super.key,
    required this.message,
    required this.onRetry,
    required this.accent,
  });

  final String message;
  final VoidCallback onRetry;
  final Color accent;

  @override
  Widget build(BuildContext context) {
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(20, 24, 20, 120),
      children: <Widget>[
        Container(
          padding: const EdgeInsets.fromLTRB(22, 26, 22, 24),
          decoration: resaCardDecoration667(context, accent, radius: D667.rMain),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              IconTile667(icon: Icons.cloud_off_rounded, accent: accent, size: 68),
              const SizedBox(height: 16),
              Text('v565_bk_error_title'.tr, textAlign: TextAlign.center, style: T661.title(context, 19)),
              const SizedBox(height: 6),
              Text(
                // 667 — jamais un texte technique (« Request failed (500) »).
                displayError667(message),
                textAlign: TextAlign.center,
                style: inter667(size: 14, color: D667.soft(context)),
              ),
              const SizedBox(height: 18),
              Primary661(
                key: const ValueKey<String>('resa667_retry'),
                label: 'common_retry'.tr,
                icon: Icons.refresh_rounded,
                accent: accent,
                onTap: onRetry,
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// Squelette de chargement 667 : 3 cartes crème qui respirent (os teintés du
/// rôle, opaques — jamais un gris translucide).
class ResaLoading667 extends StatefulWidget {
  const ResaLoading667({super.key, required this.accent});
  final Color accent;

  @override
  State<ResaLoading667> createState() => _ResaLoading667State();
}

class _ResaLoading667State extends State<ResaLoading667> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1100),
  )..repeat(reverse: true);

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  Widget _bone(BuildContext context, double w, double h, {double r = 9}) => Container(
        width: w,
        height: h,
        decoration: BoxDecoration(color: D667.tint(context, widget.accent), borderRadius: BorderRadius.circular(r)),
      );

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _c,
      builder: (BuildContext context, _) => Opacity(
        opacity: 0.55 + 0.45 * _c.value,
        child: ListView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(20, 14, 20, 20),
          itemCount: 3,
          itemBuilder: (BuildContext context, int i) => Container(
            margin: const EdgeInsets.only(bottom: 16),
            padding: const EdgeInsets.all(D667.pad),
            decoration: resaCardDecoration667(context, widget.accent),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                _bone(context, 170, 20),
                const SizedBox(height: 12),
                _bone(context, 96, 26, r: 13),
                const SizedBox(height: 16),
                Row(
                  children: <Widget>[
                    _bone(context, 44, 44, r: 22),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: <Widget>[
                          _bone(context, 150, 14),
                          const SizedBox(height: 8),
                          _bone(context, 110, 12),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                _bone(context, double.infinity, D667.hPrimary, r: D667.hPrimary / 2),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// ═══════════════════════════════ Feuilles ═══════════════════════════════

/// Décor d'une feuille du bas 667 (dans un `showModalBottomSheet` à fond
/// transparent) : crème, coins hauts 32.
BoxDecoration resaSheetDecoration667(BuildContext context) => BoxDecoration(
      color: D667.card(context),
      borderRadius: const BorderRadius.vertical(top: Radius.circular(D667.rSheet)),
    );

/// Poignée d'une feuille : pilule pâle de la couleur du rôle.
class ResaSheetHandle667 extends StatelessWidget {
  const ResaSheetHandle667({super.key, required this.accent});
  final Color accent;

  @override
  Widget build(BuildContext context) => Center(
        child: Container(
          width: 44,
          height: 5,
          decoration: BoxDecoration(
            color: D667.tint(context, accent),
            borderRadius: BorderRadius.circular(3),
          ),
        ),
      );
}

/// Barre d'action collée en bas d'une fiche : crème, coins hauts 26, ombre
/// douce du rôle vers le haut.
BoxDecoration resaBottomBarDecoration667(BuildContext context, Color accent) => BoxDecoration(
      color: D667.card(context),
      borderRadius: const BorderRadius.vertical(top: Radius.circular(D667.rCard)),
      boxShadow: D667.dark(context)
          ? const <BoxShadow>[]
          : <BoxShadow>[
              BoxShadow(
                color: D667.of(accent).main.withValues(alpha: 0.10),
                blurRadius: 24,
                offset: const Offset(0, -6),
              ),
            ],
    );

// ═══════════════════════════════ Boutons ═══════════════════════════════

/// Bouton d'action des cartes et des fiches de Réservations : MÊME
/// comportement qu'`ActionPillButton` (callback inchangé ; s'il renvoie un
/// `Future`, le bouton se met « en cours » et ignore les appuis suivants ;
/// retour haptique facultatif), habillé en pilule 667 : [primary] = dégradé du
/// rôle (`Primary661`), sinon teinte pâle (`Secondary661`) ; [danger] = rouge.
class ResaAction667 extends StatefulWidget {
  const ResaAction667({
    super.key,
    required this.label,
    required this.accent,
    required this.onPressed,
    this.icon,
    this.primary = true,
    this.danger = false,
    this.busy = false,
    this.haptic = false,
    this.compact = false,
  });

  final String label;
  final Color accent;
  final FutureOr<void> Function()? onPressed;
  final IconData? icon;
  final bool primary;
  final bool danger;

  /// Forcé par l'écran quand c'est lui qui connaît l'état « en cours ».
  final bool busy;
  final bool haptic;

  /// Version basse (bandeau, rangée de deux) : 46 au lieu de 54.
  final bool compact;

  @override
  State<ResaAction667> createState() => _ResaAction667State();
}

class _ResaAction667State extends State<ResaAction667> {
  bool _localBusy = false;

  bool get _busy => widget.busy || _localBusy;
  bool get _enabled => widget.onPressed != null && !_busy;

  Future<void> _handleTap() async {
    if (!_enabled) return;
    if (widget.haptic) {
      try {
        await HapticFeedback.mediumImpact();
      } catch (_) {/* pas de moteur haptique */}
    }
    final result = widget.onPressed!();
    if (result is Future) {
      setState(() => _localBusy = true);
      try {
        await result;
      } finally {
        if (mounted) setState(() => _localBusy = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final VoidCallback? tap = widget.onPressed == null ? null : () => unawaited(_handleTap());
    if (widget.danger) {
      final bool d = D667.dark(context);
      return Secondary661(
        label: widget.label,
        icon: widget.icon,
        accent: const Color(0xFFD92D20),
        background: d ? const Color(0xFF4A1A14) : const Color(0xFFFFE6E1),
        color: d ? const Color(0xFFFFB4A8) : const Color(0xFFB42318),
        loading: _busy,
        height: widget.compact ? 44 : D667.hSecondary,
        onTap: _busy ? null : tap,
      );
    }
    if (widget.primary) {
      return Primary661(
        label: widget.label,
        icon: widget.icon,
        accent: widget.accent,
        loading: _busy,
        height: widget.compact ? D667.hSecondary : D667.hPrimary,
        onTap: tap,
      );
    }
    return Secondary661(
      label: widget.label,
      icon: widget.icon,
      accent: widget.accent,
      loading: _busy,
      height: widget.compact ? 44 : D667.hSecondary,
      onTap: _busy ? null : tap,
    );
  }
}
