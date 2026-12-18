// 667 (PAM, 17/12/2026) — PIÈCES DES PREMIERS ÉCRANS : première visite,
// Découvrir, choix du rôle, connexion, inscription, demande sans mot de passe.
//
// Maquettes de Daniel : « Début V5 » (16/12) pour les deux premiers écrans,
// « design complet » pour les autres. Page crème et petites pattes, titre
// centré, bandeau teinté avec Rex, champs et rangées en tuiles, un seul bouton
// plein, des liens dessous.
//
// HABILLAGE SEULEMENT : aucun appel au serveur, aucune navigation ici.
// Tailles en points fixes : rien ne rétrécit sur un téléphone normal ; un
// écran de moins de 700 de haut passe en version serrée ([entrySmall667]).
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/map/widgets/pawmap_line667.dart';
import 'package:hopetsit/views/meet667/meet_kit667.dart' show RexLine667, RexPanel667;
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show HomeBackdrop667;
import 'package:hopetsit/views/shared/widgets/status_bar_light656.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:hopetsit/widgets/paw_tab_bar.dart' show PawMapLogo;
import 'package:hopetsit/widgets/rex667.dart';
import 'package:pinput/pinput.dart';

/// Petit téléphone : version serrée. Ailleurs, la taille de la maquette.
bool entrySmall667(BuildContext c) => MediaQuery.sizeOf(c).height < 700;

/// La page : barre du haut, contenu défilant, zone fixe en bas.
class EntryPage667 extends StatelessWidget {
  const EntryPage667({
    super.key,
    required this.children,
    this.accent = AppColors.primaryColor,
    this.title,
    this.onBack,
    this.backKey,
    this.header,
    this.trailing,
    this.bottom,
    this.scrollKey,
    this.controller,
  });

  final Color accent;

  /// Titre centré de la barre ; null avec [header] (logo) ou sans barre.
  final String? title;
  final VoidCallback? onBack;
  final Key? backKey;

  /// Barre libre à la place du titre (logo + « Connexion »).
  final Widget? header;
  final Widget? trailing;
  final List<Widget> children;

  /// Toujours SOUS le contenu, jamais posé dessus.
  final Widget? bottom;
  final Key? scrollKey;
  final ScrollController? controller;

  @override
  Widget build(BuildContext context) {
    final double inset = appBottomInsetInsideSafeArea(context);
    return StatusBarLight656(
      child: Scaffold(
        backgroundColor: D667.page(context),
        body: HomeBackdrop667(
          accent: accent,
          child: SafeArea(
            child: Column(
              children: <Widget>[
                if (header != null)
                  Padding(padding: const EdgeInsets.fromLTRB(16, 8, 16, 0), child: header)
                else if (title != null || onBack != null)
                  EntryBar667(title: title ?? '', onBack: onBack, backKey: backKey, trailing: trailing),
                Expanded(
                  child: SingleChildScrollView(
                    key: scrollKey,
                    controller: controller,
                    keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                    padding: EdgeInsets.fromLTRB(16, 10, 16, bottom == null ? 24 + inset : 16),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: children),
                  ),
                ),
                if (bottom != null)
                  Padding(padding: EdgeInsets.fromLTRB(16, 8, 16, 10 + inset), child: bottom),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Flèche à gauche, titre Poppins au centre.
class EntryBar667 extends StatelessWidget {
  const EntryBar667({super.key, required this.title, this.onBack, this.backKey, this.trailing});
  final String title;
  final VoidCallback? onBack;
  final Key? backKey;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => SizedBox(
        height: 52,
        child: Row(children: <Widget>[
          SizedBox(
            width: 56,
            child: onBack == null
                ? null
                // Un vrai `BackButton` (libellé et geste du système), avec la
                // flèche de la maquette.
                : ActionIconTheme(
                    data: ActionIconThemeData(
                        backButtonIconBuilder: (_) => const Icon(Icons.arrow_back_ios_new_rounded, size: 20)),
                    child: BackButton(key: backKey, color: D667.ink(context), onPressed: onBack),
                  ),
          ),
          Expanded(
            child: Semantics(
              header: true,
              child: OneLine657(
                alignment: Alignment.center,
                child: Text(title,
                    maxLines: 1,
                    textAlign: TextAlign.center,
                    style: pop667(size: 18, color: D667.ink(context))),
              ),
            ),
          ),
          SizedBox(width: 56, child: trailing),
        ]),
      );
}

/// Le repère de la marque et son nom.
class EntryBrand667 extends StatelessWidget {
  const EntryBrand667({super.key, this.accent = AppColors.primaryColor});
  final Color accent;

  @override
  Widget build(BuildContext context) {
    final TextStyle s = pop667(size: 21, color: D667.ink(context));
    return Semantics(
      label: 'HoPetSit',
      excludeSemantics: true,
      child: FittedBox(
        fit: BoxFit.scaleDown,
        alignment: Alignment.centerLeft,
        child: Row(mainAxisSize: MainAxisSize.min, children: <Widget>[
          const PawMapLogo(size: 38),
          const SizedBox(width: 9),
          Text.rich(
            TextSpan(children: <InlineSpan>[
              const TextSpan(text: 'Ho'),
              TextSpan(text: 'Pet', style: TextStyle(color: D667.accent(context, accent))),
              const TextSpan(text: 'Sit'),
            ]),
            style: s,
          ),
        ]),
      ),
    );
  }
}

/// Petite pilule teintée du haut de page (« Connexion »).
class EntryPill667 extends StatelessWidget {
  const EntryPill667({super.key, required this.label, required this.onTap, this.accent = AppColors.primaryColor});
  final String label;
  final VoidCallback onTap;
  final Color accent;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        child: Material(
          color: D667.tint(context, accent),
          borderRadius: BorderRadius.circular(22),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 44),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 17, vertical: 10),
                child: Center(
                  widthFactor: 1,
                  heightFactor: 1,
                  child: Text(label,
                      style: inter667(size: 14.5, weight: FontWeight.w700, color: D667.onTint(context, accent))),
                ),
              ),
            ),
          ),
        ),
      );
}

/// Une pose de Rex qui n'est pas dans `Rex667` (avec le chat, endormi, en
/// balade). En sombre : support crème, sinon son contour se perd dans le brun.
class EntryRex667 extends StatelessWidget {
  const EntryRex667(this.asset, {super.key, required this.width, required this.height, this.onCard = false});

  static const String cat = 'assets/images/accueil667_rex_gardien.png';
  static const String sleep = 'assets/images/accueil667_rex_garder.png';
  static const String walk = 'assets/images/accueil667_rex_promener.png';
  static const String house = 'assets/rex/grand/rex-house.png';
  static const String heart = 'assets/rex/grand/rex-heart.png';
  static const String leash = 'assets/images/accueil667_rex_promeneur.png';

  final String asset;
  final double width;
  final double height;

  /// Déjà sur une carte claire (pastel) : pas de support.
  final bool onCard;

  @override
  Widget build(BuildContext context) {
    final Widget img = Image.asset(asset,
        width: width, height: height, fit: BoxFit.contain, filterQuality: FilterQuality.medium, excludeFromSemantics: true);
    if (onCard || !D667.dark(context)) return img;
    return Container(
      padding: const EdgeInsets.all(5),
      decoration: BoxDecoration(color: Rex667.cream, borderRadius: BorderRadius.circular(26)),
      child: Image.asset(asset,
          width: width - 10, height: height - 10, fit: BoxFit.contain, filterQuality: FilterQuality.medium, excludeFromSemantics: true),
    );
  }
}

/// Bandeau teinté : mot-clé, titre, une ligne, Rex.
class EntryHero667 extends StatelessWidget {
  const EntryHero667({
    super.key,
    required this.title,
    this.eyebrow = 'HoPetSit',
    this.sub = '',
    this.accent = AppColors.primaryColor,
    this.pose = RexPose667.happy,
    this.titleKey,
    this.subKey,
    this.extra = '',
    this.extraKey,
  });
  final String eyebrow;
  final String title;
  final String sub;
  final Color accent;
  final RexPose667 pose;
  final Key? titleKey;
  final Key? subKey;

  /// Deuxième ligne (une adresse e-mail), seule dans son texte.
  final String extra;
  final Key? extraKey;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 14),
        child: RexPanel667(
          accent: accent,
          eyebrow: eyebrow,
          title: title,
          titleKey: titleKey,
          pose: pose,
          small: MediaQuery.sizeOf(context).width < 350,
          lines: <RexLine667>[
            if (sub.isNotEmpty) RexLine667(sub, textKey: subKey),
            if (extra.isNotEmpty) RexLine667(extra, textKey: extraKey),
          ],
        ),
      );
}

/// Les trois pastels de rôle et les quatre de service : fonds clairs dans les
/// deux thèmes (maquette sombre), textes foncés de la même teinte.
class EntryTone667 {
  const EntryTone667(this.fill, this.fg, this.text);
  final Color fill;
  final Color fg;
  final Color text;

  static const Color _ink = Color(0xFF3B2016);
  static const EntryTone667 orange = EntryTone667(Color(0xFFFFE4D4), Color(0xFFB92D0D), _ink);
  static const EntryTone667 blue = EntryTone667(Color(0xFFE2EAFF), Color(0xFF1E4BC6), Color(0xFF1F2C55));
  static const EntryTone667 green = EntryTone667(Color(0xFFDAF5E4), Color(0xFF05662F), Color(0xFF123D25));
  static const EntryTone667 yellow = EntryTone667(Color(0xFFFFEABB), Color(0xFF854700), _ink);
  static const EntryTone667 pink = EntryTone667(Color(0xFFFFDFEA), Color(0xFF97184A), Color(0xFF4A1529));
}

/// Grande carte de rôle : Rex à gauche, titre à la couleur du rôle, chevron.
class EntryRoleCard667 extends StatelessWidget {
  const EntryRoleCard667({
    super.key,
    required this.tone,
    required this.asset,
    required this.title,
    required this.body,
    required this.onTap,
    this.picture = 84,
    this.badge = '',
  });

  /// Pastille « Recommandé » : sous le titre dès qu'elle ne tient plus à côté.
  final String badge;
  final EntryTone667 tone;
  final String asset;
  final String title;
  final String body;
  final VoidCallback onTap;
  final double picture;

  @override
  Widget build(BuildContext context) {
    final bool small = entrySmall667(context);
    final double pic = small ? picture * 0.8 : picture;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Semantics(
        button: true,
        label: badge.isEmpty ? '$title. $body' : '$title, $badge. $body',
        excludeSemantics: true,
        child: Material(
          color: tone.fill,
          borderRadius: BorderRadius.circular(24),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: ConstrainedBox(
              constraints: BoxConstraints(minHeight: picture < 70 ? 76 : small ? 86 : 108),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(12, 12, 10, 12),
                child: Row(children: <Widget>[
                  EntryRex667(asset, width: pic, height: pic, onCard: true),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: <Widget>[
                        Wrap(
                          spacing: 8,
                          runSpacing: 3,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: <Widget>[
                            Text(title, style: pop667(size: picture < 70 ? 16 : 17.5, color: tone.fg)),
                            if (badge.isNotEmpty)
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                                decoration: BoxDecoration(
                                    color: tone.fg, borderRadius: BorderRadius.circular(20)),
                                child: Text(badge,
                                    style: inter667(
                                        size: 11, weight: FontWeight.w800, color: Colors.white, height: 1.2)),
                              ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text(body, style: inter667(size: 13.5, weight: FontWeight.w600, color: tone.text, height: 1.35)),
                      ],
                    ),
                  ),
                  const SizedBox(width: 6),
                  Icon(Icons.chevron_right_rounded, size: 24, color: tone.fg),
                ]),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Carte d'un service (première visite) : icône au trait, flèche, deux lignes.
class EntryServiceCard667 extends StatelessWidget {
  const EntryServiceCard667({
    super.key,
    required this.tone,
    required this.icon,
    required this.title,
    required this.body,
    required this.semantics,
    required this.onTap,
  });
  final EntryTone667 tone;

  /// Tracé de [PawLine667].
  final String icon;
  final String title;
  final String body;
  final String semantics;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final bool small = entrySmall667(context);
    return Semantics(
      button: true,
      label: semantics,
      child: Material(
        color: tone.fill,
        borderRadius: BorderRadius.circular(24),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: EdgeInsets.fromLTRB(14, small ? 10 : 14, 12, small ? 10 : 14),
            child: ExcludeSemantics(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Container(
                        width: small ? 32 : 38,
                        height: small ? 32 : 38,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(color: D667.cardLight, borderRadius: BorderRadius.circular(13)),
                        child: PawLineIcon667(icon, color: tone.fg, size: small ? 19 : 22),
                      ),
                      const Spacer(),
                      PawLineIcon667(PawLine667.arrowUpRight, color: tone.fg, size: 19),
                    ],
                  ),
                  SizedBox(height: small ? 7 : 11),
                  OneLine657(
                    child: Text(title, maxLines: 1, style: pop667(size: small ? 14.5 : 16.5, color: tone.fg)),
                  ),
                  const SizedBox(height: 3),
                  Text(body,
                      style: inter667(size: small ? 12 : 13, weight: FontWeight.w600, color: tone.text, height: 1.35)),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Rangée en tuile : case d'icône teintée (ou logo), libellé, chevron.
class EntryRow667 extends StatelessWidget {
  const EntryRow667({
    super.key,
    required this.label,
    required this.onTap,
    this.icon,
    this.image,
    this.sub = '',
    this.accent = AppColors.primaryColor,
    this.loading = false,
    this.trailing,
  });
  final IconData? icon;

  /// Logo officiel (Google) : jamais recoloré.
  final String? image;
  final String label;
  final String sub;
  final Color accent;
  final VoidCallback? onTap;
  final bool loading;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Semantics(
          button: true,
          enabled: onTap != null,
          child: Material(
            color: D667.card(context),
            borderRadius: BorderRadius.circular(18),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: onTap,
              child: ConstrainedBox(
                constraints: const BoxConstraints(minHeight: 56),
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(11, 9, 12, 9),
                  child: Row(children: <Widget>[
                    Container(
                      width: 38,
                      height: 38,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                          color: D667.tint(context, accent), borderRadius: BorderRadius.circular(13)),
                      child: loading
                          ? SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(strokeWidth: 2.2, color: D667.onTint(context, accent)))
                          : image != null
                              ? Image.asset(image!, width: 20, height: 20, fit: BoxFit.contain)
                              : Icon(icon, size: 20, color: D667.onTint(context, accent)),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: <Widget>[
                          Text(label,
                              style: inter667(size: 15, weight: FontWeight.w700, color: D667.ink(context), height: 1.25)),
                          if (sub.isNotEmpty)
                            Padding(
                              padding: const EdgeInsets.only(top: 2),
                              child: Text(sub, style: inter667(size: 12.5, color: D667.soft(context))),
                            ),
                        ],
                      ),
                    ),
                    trailing ?? Icon(Icons.chevron_right_rounded, size: 22, color: D667.soft(context)),
                  ]),
                ),
              ),
            ),
          ),
        ),
      );
}

/// Bouton « Continuer avec Google / Apple » : pilule crème ou noire (Apple).
class EntrySocial667 extends StatelessWidget {
  const EntrySocial667({
    super.key,
    required this.label,
    required this.onTap,
    this.image,
    this.icon,
    this.loading = false,
  });
  final String label;
  final VoidCallback? onTap;
  final String? image;
  final IconData? icon;
  final bool loading;

  @override
  Widget build(BuildContext context) {
    // Apple impose son bouton foncé et son logo blanc : il ne suit pas le rôle.
    final bool apple = icon == Icons.apple;
    final bool dark = D667.dark(context);
    final Color bg = apple ? (dark ? const Color(0xFFFFF7F0) : AppColors.ink) : D667.card(context);
    final Color fg = apple ? (dark ? AppColors.ink : Colors.white) : D667.ink(context);
    return Semantics(
      button: true,
      enabled: onTap != null,
      child: Material(
        color: bg,
        borderRadius: BorderRadius.circular(27),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 52, minWidth: double.infinity),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
              child: Row(mainAxisAlignment: MainAxisAlignment.center, children: <Widget>[
                if (loading)
                  SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2.2, color: fg))
                else if (image != null)
                  Image.asset(image!, width: 20, height: 20, fit: BoxFit.contain)
                else if (icon != null)
                  Icon(icon, size: 22, color: fg),
                const SizedBox(width: 10),
                Flexible(
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text(label,
                        maxLines: 1, style: inter667(size: 15, weight: FontWeight.w700, color: fg)),
                  ),
                ),
              ]),
            ),
          ),
        ),
      ),
    );
  }
}

/// Bordure arrondie sans encoche : avec `filled`, Flutter pose alors le libellé
/// DANS la tuile (comme la maquette) au lieu de le couper sur le trait.
class TileBorder667 extends OutlineInputBorder {
  const TileBorder667({super.borderSide, super.borderRadius});

  @override
  bool get isOutline => false;

  @override
  TileBorder667 copyWith({BorderSide? borderSide, BorderRadius? borderRadius, double? gapPadding}) =>
      TileBorder667(
          borderSide: borderSide ?? this.borderSide, borderRadius: borderRadius ?? this.borderRadius);

  @override
  ShapeBorder? lerpFrom(ShapeBorder? a, double t) => a is TileBorder667
      ? TileBorder667(
          borderRadius: BorderRadius.lerp(a.borderRadius, borderRadius, t)!,
          borderSide: BorderSide.lerp(a.borderSide, borderSide, t))
      : super.lerpFrom(a, t);

  @override
  ShapeBorder? lerpTo(ShapeBorder? b, double t) => b is TileBorder667
      ? TileBorder667(
          borderRadius: BorderRadius.lerp(borderRadius, b.borderRadius, t)!,
          borderSide: BorderSide.lerp(borderSide, b.borderSide, t))
      : super.lerpTo(b, t);

  @override
  void paint(Canvas canvas, Rect rect,
          {double? gapStart, double gapExtent = 0.0, double gapPercentage = 0.0, TextDirection? textDirection}) =>
      super.paint(canvas, rect, textDirection: textDirection);
}

/// Décoration complète d'un champ « tuile » (pour un `TextField` ou une liste
/// qui porte lui-même sa décoration).
InputDecoration tileInput667(BuildContext c,
    {String? label, String? hint, String? suffixText, Widget? suffixIcon, Widget? prefixIcon, Color accent = AppColors.primaryColor}) {
  TileBorder667 b(Color col, double w) =>
      TileBorder667(borderRadius: BorderRadius.circular(18), borderSide: BorderSide(color: col, width: w));
  final bool has = label != null && label.isNotEmpty;
  return InputDecoration(
    labelText: has ? label : null,
    floatingLabelBehavior: FloatingLabelBehavior.always,
    floatingLabelStyle: inter667(size: 15.5, weight: FontWeight.w600, color: D667.soft(c)),
    labelStyle: inter667(size: 15.5, weight: FontWeight.w600, color: D667.soft(c)),
    hintText: hint,
    hintMaxLines: 3,
    hintStyle: inter667(size: 14.5, weight: FontWeight.w500, color: D667.soft(c)),
    suffixText: suffixText,
    suffixStyle: inter667(size: 14.5, weight: FontWeight.w700, color: D667.onTint(c, accent)),
    suffixIcon: suffixIcon,
    prefixIcon: prefixIcon,
    isDense: true,
    filled: true,
    fillColor: D667.card(c),
    contentPadding: EdgeInsets.fromLTRB(16, has ? 10 : 17, 14, has ? 11 : 17),
    errorMaxLines: 4,
    errorStyle: inter667(size: 12.5, weight: FontWeight.w600, color: entryDanger667(c)),
    enabledBorder: b(D667.line(c, accent), 1),
    disabledBorder: b(D667.line(c, accent), 1),
    border: b(D667.line(c, accent), 1),
    focusedBorder: b(D667.accent(c, accent), 1.6),
    errorBorder: b(entryDanger667(c), 1.6),
    focusedErrorBorder: b(entryDanger667(c), 1.6),
  );
}

/// Fond plein d'un choix pris : assez foncé pour un texte blanc (4,5).
Color chipFill667(Color accent) => AppColors.textFor(accent);

/// Pastille de choix : pâle au repos, pleine du rôle quand elle est prise.
class EntryChip667 extends StatelessWidget {
  const EntryChip667({super.key, required this.label, required this.selected, required this.onTap, required this.accent, this.icon});
  final String label;
  final bool selected;
  final VoidCallback onTap;
  final Color accent;
  final Widget? icon;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        selected: selected,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: onTap,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 140),
            constraints: const BoxConstraints(minHeight: 42),
            padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 9),
            decoration: BoxDecoration(
              color: selected ? chipFill667(accent) : D667.card(context),
              borderRadius: BorderRadius.circular(21),
              border: Border.all(color: selected ? chipFill667(accent) : D667.line(context, accent)),
            ),
            child: Row(mainAxisSize: MainAxisSize.min, children: <Widget>[
              if (icon != null) ...<Widget>[icon!, const SizedBox(width: 7)],
              Flexible(
                child: Text(label,
                    style: inter667(
                        size: 14,
                        weight: FontWeight.w700,
                        color: selected ? Colors.white : D667.ink(context))),
              ),
            ]),
          ),
        ),
      );
}

/// Rangée à cocher : tuile, case ronde à droite, teinte du rôle quand c'est pris.
class EntryCheck667 extends StatelessWidget {
  const EntryCheck667({
    super.key,
    required this.title,
    required this.selected,
    required this.onTap,
    required this.accent,
    this.sub = '',
    this.icon,
  });
  final String title;
  final String sub;
  final IconData? icon;
  final bool selected;
  final VoidCallback onTap;
  final Color accent;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Semantics(
          button: true,
          checked: selected,
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: onTap,
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 140),
              constraints: const BoxConstraints(minHeight: 54),
              padding: const EdgeInsets.fromLTRB(11, 9, 14, 9),
              decoration: BoxDecoration(
                color: selected ? D667.tint(context, accent) : D667.card(context),
                borderRadius: BorderRadius.circular(18),
                border: Border.all(
                    color: selected ? D667.accent(context, accent) : D667.line(context, accent),
                    width: selected ? 1.6 : 1),
              ),
              child: Row(children: <Widget>[
                if (icon != null) ...<Widget>[
                  Container(
                    width: 36,
                    height: 36,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                        color: selected ? D667.card(context) : D667.tint(context, accent),
                        borderRadius: BorderRadius.circular(12)),
                    child: Icon(icon, size: 19, color: D667.onTint(context, accent)),
                  ),
                  const SizedBox(width: 11),
                ] else
                  const SizedBox(width: 4),
                Expanded(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Text(title, style: inter667(size: 15, weight: FontWeight.w700, color: D667.ink(context), height: 1.25)),
                      if (sub.isNotEmpty)
                        Padding(
                          padding: const EdgeInsets.only(top: 2),
                          child: Text(sub, style: inter667(size: 12.5, color: D667.soft(context))),
                        ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                Container(
                  width: 24,
                  height: 24,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: selected ? D667.of(accent).main : null,
                    shape: BoxShape.circle,
                    border: selected ? null : Border.all(color: D667.soft(context), width: 1.6),
                  ),
                  child: selected ? const Icon(Icons.check_rounded, size: 17, color: Colors.white) : null,
                ),
              ]),
            ),
          ),
        ),
      );
}

/// Tuile d'un champ : petit libellé dedans, le champ dessous. Le champ garde
/// sa clé et son câblage ; [entryInput667] lui retire tout autre cadre.
class EntryField667 extends StatefulWidget {
  const EntryField667({
    super.key,
    required this.child,
    this.label = '',
    this.icon,
    this.trailing,
    this.accent = AppColors.primaryColor,
    this.error = false,
    this.onTap,
  });
  final String label;
  final IconData? icon;
  final Widget child;
  final Widget? trailing;
  final Color accent;
  final bool error;

  /// Tuile qui ouvre une feuille (dates, pays…) au lieu d'écrire.
  final VoidCallback? onTap;

  @override
  State<EntryField667> createState() => _EntryField667State();
}

class _EntryField667State extends State<EntryField667> {
  bool _focus = false;

  @override
  Widget build(BuildContext context) {
    final BorderRadius r = BorderRadius.circular(18);
    final Widget tile = Focus(
      canRequestFocus: false,
      skipTraversal: true,
      onFocusChange: (f) {
        if (mounted && f != _focus) setState(() => _focus = f);
      },
      child: Container(
        constraints: const BoxConstraints(minHeight: 56),
        padding: EdgeInsets.fromLTRB(widget.icon == null ? 16 : 11, 9, widget.trailing == null ? 12 : 6, 9),
        decoration: BoxDecoration(
          color: D667.card(context),
          borderRadius: r,
          border: Border.all(
            color: widget.error
                ? entryDanger667(context)
                : _focus
                    ? D667.accent(context, widget.accent)
                    : D667.line(context, widget.accent),
            width: _focus || widget.error ? 1.6 : 1,
          ),
        ),
        child: Row(children: <Widget>[
          if (widget.icon != null) ...<Widget>[
            Container(
              width: 36,
              height: 36,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                  color: D667.tint(context, widget.accent), borderRadius: BorderRadius.circular(12)),
              child: Icon(widget.icon, size: 19, color: D667.onTint(context, widget.accent)),
            ),
            const SizedBox(width: 11),
          ],
          Expanded(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                if (widget.label.isNotEmpty)
                  Text(widget.label,
                      style: inter667(size: 12.5, weight: FontWeight.w600, color: D667.soft(context), height: 1.25)),
                widget.child,
              ],
            ),
          ),
          if (widget.trailing != null) widget.trailing!,
        ]),
      ),
    );
    if (widget.onTap == null) return tile;
    return Semantics(
      button: true,
      child: GestureDetector(behavior: HitTestBehavior.opaque, onTap: widget.onTap, child: tile),
    );
  }
}

/// Rouge d'erreur lisible dans les deux thèmes.
Color entryDanger667(BuildContext c) =>
    D667.dark(c) ? const Color(0xFFFFB4A8) : const Color(0xFFB42318);

/// Vert « c'est bon » lisible dans les deux thèmes.
Color entryOk667(BuildContext c) => D667.accent(c, AppColors.walkerAccent);

TextStyle entryText667(BuildContext c) => inter667(size: 15.5, weight: FontWeight.w600, color: D667.ink(c));

/// Décoration d'un champ posé dans [EntryField667].
InputDecoration entryInput667(BuildContext c, {String? hint, double vertical = 4}) => InputDecoration(
      isDense: true,
      filled: false,
      hintText: hint,
      hintMaxLines: 2,
      hintStyle: inter667(size: 14.5, weight: FontWeight.w500, color: D667.soft(c)),
      contentPadding: EdgeInsets.symmetric(vertical: vertical),
      counterText: '',
      border: InputBorder.none,
      enabledBorder: InputBorder.none,
      focusedBorder: InputBorder.none,
      errorBorder: InputBorder.none,
      focusedErrorBorder: InputBorder.none,
      disabledBorder: InputBorder.none,
    );

/// Cases d'un code reçu par e-mail : toujours dans la largeur (320 compris),
/// liseré de la couleur du rôle sur la case active.
class EntryPin667 extends StatelessWidget {
  const EntryPin667({
    super.key,
    required this.accent,
    required this.controller,
    required this.onCompleted,
    this.length = 6,
    this.pinKey,
    this.autofocus = false,
    this.onChanged,
    this.formatters = const <TextInputFormatter>[],
  });
  final Color accent;
  final TextEditingController controller;
  final ValueChanged<String> onCompleted;
  final int length;
  final Key? pinKey;
  final bool autofocus;
  final ValueChanged<String>? onChanged;
  final List<TextInputFormatter> formatters;

  @override
  Widget build(BuildContext context) => LayoutBuilder(builder: (context, box) {
        final double w = ((box.maxWidth - (length - 1) * 8) / length).clamp(34.0, 52.0);
        final BorderRadius r = BorderRadius.circular(15);
        final PinTheme base = PinTheme(
          width: w,
          height: 56,
          textStyle: pop667(size: 22, color: D667.ink(context)),
          decoration: BoxDecoration(
            color: D667.card(context),
            borderRadius: r,
            border: Border.all(color: D667.line(context, accent)),
          ),
        );
        BoxDecoration deco(double width, Color fill) => BoxDecoration(
              color: fill,
              borderRadius: r,
              border: Border.all(color: D667.accent(context, accent), width: width),
            );
        return Center(
          child: Pinput(
            key: pinKey,
            length: length,
            controller: controller,
            autofocus: autofocus,
            showCursor: true,
            separatorBuilder: (_) => const SizedBox(width: 8),
            keyboardType: TextInputType.number,
            autofillHints: const <String>[AutofillHints.oneTimeCode],
            inputFormatters: formatters,
            defaultPinTheme: base,
            focusedPinTheme: base.copyWith(decoration: deco(1.8, D667.card(context))),
            submittedPinTheme: base.copyWith(decoration: deco(1, D667.tint(context, accent))),
            onChanged: onChanged,
            onCompleted: onCompleted,
          ),
        );
      });
}

/// Trait de progression d'une étape (inscription, publication).
class EntrySteps667 extends StatelessWidget {
  const EntrySteps667({super.key, required this.step, required this.total, required this.accent});
  final int step;
  final int total;
  final Color accent;

  @override
  Widget build(BuildContext context) => Semantics(
        label: '$step / $total',
        child: Row(children: <Widget>[
          for (int i = 0; i < total; i++) ...<Widget>[
            if (i > 0) const SizedBox(width: 5),
            Expanded(
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 220),
                height: 4,
                decoration: BoxDecoration(
                  color: i < step ? D667.of(accent).main : D667.slot(context, accent),
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
          ],
        ]),
      );
}

/// Note centrée sous un champ ou un bouton.
class EntryNote667 extends StatelessWidget {
  const EntryNote667(this.text, {super.key, this.align = TextAlign.center});
  final String text;
  final TextAlign align;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 6),
        child: Text(text,
            textAlign: align, style: inter667(size: 13, weight: FontWeight.w500, color: D667.soft(context), height: 1.4)),
      );
}

/// Raccourci de traduction.
String dz667(String k) => 'dz667_$k'.tr;
