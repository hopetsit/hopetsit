// 667 (PAM, 15/12/2026) — « améliore les peluches » (Daniel, pour jeudi).
//
// Les 5 peluches sont désormais des PELUCHES ENTIÈRES assises (tête, corps,
// pattes, coutures, petite étiquette, tissu doux, ombre au sol), dessinées
// par nous (~/hopetsit-social/peluches_667/dessiner.py), avec un contour
// blanc « autocollant » lisible sur la carte claire comme sombre. La dorée :
// tissu doré, contour or, halo et étincelles.
//
// Ce fichier rassemble les pièces NEUVES, sans aucune règle du jeu (rayon,
// quota, points et visibilité restent au serveur) :
//   · [PawPlushArt667]   — une peluche (ou sa silhouette « à trouver ») ;
//   · [PawPlushSheet667] — la petite carte claire ouverte en touchant une
//     peluche sur la carte : nom, distance, « approche-toi à moins de 30 m »,
//     bouton « Y aller » (l'itinéraire à pied existant de la PawMap) ;
//   · [PawPlushFaces667] — les visages du rappel « N peluches près de toi » ;
//   · [PawPlushCards667] — les grandes cartes de la collection (PawPoints).
// Rien ne s'anime en continu ; « Réduire les animations » = tout fixe.

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';

import '../../../utils/app_colors.dart';
import '../../../utils/pawmap_theme.dart';
import '../../../widgets/one_line657.dart';
import '../../../widgets/paw_button_kit.dart';
import 'pawmap_plush607.dart';
import 'pawmap_sheets.dart' show showPawMapSheet;
import 'pawmap_units657.dart';

/// Framboise des peluches (pilules, liserés) — même ton que la 607.
const Color kPawPlushRose667 = Color(0xFFE02F68);
const Color kPawPlushRoseDark667 = Color(0xFFB81E50);

/// Or de la peluche dorée (contour, pastille « Dorée »).
const Color kPawPlushGold667 = Color(0xFFF2AC24);
const Color kPawPlushGoldLight667 = Color(0xFFFFE88C);
const Color kPawPlushGoldInk667 = Color(0xFF6B4200);

/// Silhouette d'une peluche pas encore trouvée : framboise très pâle en
/// clair, prune en sombre (jamais gris).
Color pawPlushSilhouette667(bool dark) =>
    dark ? const Color(0xFF5E2438) : const Color(0xFFF4C7D6);

/// Nom traduit (« Chiot »).
String pawPlushName667(String type) =>
    'plush607_type_${kPawPlushTypes.contains(type) ? type : 'teddy'}'.tr;

/// « à 240 m » (pieds / miles selon l'unité du compte, comme la pilule).
String pawPlushDistance667(double meters) {
  final String metric = meters < 1000
      ? '${meters.round()} m'
      : '${(meters / 1000).toStringAsFixed(1).replaceAll('.', ',')} km';
  return 'plush667_dist'.trParams({'dist': pawDistance657(meters / 1000, metric)});
}

/// Une peluche dessinée. [found] faux = silhouette pleine (framboise pâle)
/// avec un « ? » : on devine l'animal à sa forme, sans le voir.
class PawPlushArt667 extends StatelessWidget {
  const PawPlushArt667({
    super.key,
    required this.type,
    required this.size,
    this.golden = false,
    this.found = true,
    this.semanticLabel,
  });

  final String type;
  final double size;
  final bool golden;
  final bool found;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    final bool dark = Theme.of(context).brightness == Brightness.dark;
    final Widget img = Image.asset(
      pawPlushAsset(type, golden: golden && found),
      width: size,
      height: size,
      fit: BoxFit.contain,
      filterQuality: FilterQuality.medium,
      gaplessPlayback: true,
      errorBuilder: (_, __, ___) =>
          Icon(Icons.toys_rounded, color: kPawPlushRose667, size: size * 0.6),
    );
    final Widget art = found
        ? img
        : Stack(
            alignment: Alignment.center,
            children: [
              ColorFiltered(
                colorFilter: ColorFilter.mode(pawPlushSilhouette667(dark), BlendMode.srcIn),
                child: img,
              ),
              Align(
                alignment: const Alignment(0, 0.18),
                child: Text(
                  '?',
                  style: GoogleFonts.poppins(
                    fontSize: size * 0.3,
                    height: 1,
                    fontWeight: FontWeight.w800, // Poppins 800 = la plus grasse embarquée
                    color: dark ? const Color(0xFFFFC2D4) : kPawPlushRose667,
                  ),
                ),
              ),
            ],
          );
    return Semantics(
      image: true,
      label: semanticLabel ?? (found ? pawPlushName667(type) : 'plush667_to_find'.tr),
      child: ExcludeSemantics(child: SizedBox(width: size, height: size, child: art)),
    );
  }
}

/// Pastille « Dorée » (or plein, encre brune).
class PawPlushGoldTag667 extends StatelessWidget {
  const PawPlushGoldTag667({super.key, this.small = false});
  final bool small;

  @override
  Widget build(BuildContext context) => Container(
        padding: EdgeInsets.symmetric(horizontal: small ? 6 : 9, vertical: small ? 2 : 3),
        decoration: BoxDecoration(
          gradient: const LinearGradient(
              colors: [kPawPlushGoldLight667, kPawPlushGold667],
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter),
          borderRadius: BorderRadius.circular(999),
          border: Border.all(color: const Color(0xFFC98A17), width: 1),
        ),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(Icons.auto_awesome_rounded, size: small ? 10 : 12, color: kPawPlushGoldInk667),
          SizedBox(width: small ? 2 : 3),
          Text('plush667_golden_tag'.tr,
              style: GoogleFonts.poppins(
                fontSize: small ? 9.5 : 11,
                height: 1.15,
                fontWeight: FontWeight.w800,
                color: kPawPlushGoldInk667,
              )),
        ]),
      );
}

// ─── carte « toucher une peluche » ──────────────────────────────────────

/// Ouvre la petite carte d'une peluche. [onGo] = l'itinéraire à pied
/// existant de la PawMap (la carte se ferme d'abord).
Future<void> showPawPlushSheet667(
  BuildContext context, {
  required PawPlush plush,
  required double? meters,
  required Color accent,
  required VoidCallback onGo,
}) {
  return showPawMapSheet<void>(
    context,
    Builder(
      builder: (ctx) => PawPlushSheet667(
        plush: plush,
        meters: meters,
        accent: accent,
        onGo: () {
          Navigator.of(ctx).maybePop();
          onGo();
        },
      ),
    ),
    maxHeightFactor: 0.7,
  );
}

class PawPlushSheet667 extends StatelessWidget {
  const PawPlushSheet667({
    super.key,
    required this.plush,
    required this.meters,
    required this.accent,
    required this.onGo,
  });

  final PawPlush plush;
  final double? meters;
  final Color accent;
  final VoidCallback onGo;

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    final Color ink = PawMapTheme.inkOn(context);
    final Color sub = PawMapTheme.subOn(context);
    final bool g = plush.golden;
    final double art = 104.w.clamp(90.0, 120.0); // le rond ; la peluche en déborde un peu
    final String name = pawPlushName667(plush.type);
    final String? dist = meters == null ? null : pawPlushDistance667(meters!);
    return SingleChildScrollView(
      key: const ValueKey<String>('plush667_sheet'),
      padding: EdgeInsets.fromLTRB(18.w, 12.h, 18.w, 16.h),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              Container(
                width: art + 8,
                height: art + 8,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(colors: [
                    g
                        ? (dark ? const Color(0xFF5A3A0A) : const Color(0xFFFFF1C4))
                        : (dark ? const Color(0xFF4A1A2C) : const Color(0xFFFFE3EC)),
                    g
                        ? (dark ? const Color(0xFF3A2406) : const Color(0xFFFFF8E3))
                        : (dark ? const Color(0xFF341420) : const Color(0xFFFFF4F7)),
                  ]),
                ),
                alignment: Alignment.center,
                child: OverflowBox(
                  maxWidth: art * 1.4,
                  maxHeight: art * 1.4,
                  child: PawPlushArt667(type: plush.type, golden: g, size: art * 1.4),
                ),
              ),
              SizedBox(width: 14.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Wrap(
                      spacing: 8,
                      runSpacing: 4,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        Text(name,
                            key: const ValueKey<String>('plush667_sheet_name'),
                            style: GoogleFonts.poppins(
                              fontSize: 20.sp,
                              height: 1.15,
                              fontWeight: FontWeight.w800,
                              color: ink,
                            )),
                        if (g) const PawPlushGoldTag667(),
                      ],
                    ),
                    if (dist != null) ...[
                      SizedBox(height: 4.h),
                      Row(children: [
                        Icon(Icons.near_me_rounded, size: 16.sp,
                            color: dark ? const Color(0xFFFF8DB0) : kPawPlushRose667),
                        SizedBox(width: 4.w),
                        Flexible(
                          child: Text(dist,
                              key: const ValueKey<String>('plush667_sheet_dist'),
                              style: GoogleFonts.poppins(
                                fontSize: 15.sp,
                                height: 1.2,
                                fontWeight: FontWeight.w700,
                                color: dark ? const Color(0xFFFF8DB0) : kPawPlushRoseDark667,
                              )),
                        ),
                      ]),
                    ],
                    SizedBox(height: 6.h),
                    Text(
                      pawUnitsText657('plush607_marker_hint'.tr),
                      key: const ValueKey<String>('plush667_sheet_rule'),
                      style: GoogleFonts.inter(fontSize: 13.sp, height: 1.3, color: sub),
                    ),
                  ],
                ),
              ),
            ],
          ),
          SizedBox(height: 16.h),
          KeyedSubtree(
            key: const ValueKey<String>('plush667_sheet_go'),
            child: PawButton(
              label: 'plush667_go'.tr, // à pied (« Hinfahren » = en voiture en allemand)
              icon: Icons.directions_walk_rounded,
              color: accent,
              onTap: onGo,
            ),
          ),
        ],
      ),
    );
  }
}

// ─── rappel hors balade : les visages ───────────────────────────────────

/// 1 à 3 peluches côte à côte, un peu chevauchées (les vraies peluches du
/// quartier ne sont pas connues hors balade : visages d'ambiance).
class PawPlushFaces667 extends StatelessWidget {
  const PawPlushFaces667({super.key, required this.count, this.size = 38});
  final int count;
  final double size;

  static const List<String> _order = <String>['bunny', 'teddy', 'fox'];

  @override
  Widget build(BuildContext context) {
    final int n = count.clamp(1, 3);
    final double step = size * 0.5;
    return SizedBox(
      key: const ValueKey<String>('plush667_hint_faces'),
      width: size + step * (n - 1),
      height: size,
      child: Stack(
        children: [
          for (var i = 0; i < n; i++)
            Positioned(
              left: step * i,
              top: 0,
              child: PawPlushArt667(type: _order[i], size: size),
            ),
        ],
      ),
    );
  }
}

// ─── collection : grandes cartes ────────────────────────────────────────

/// Les 5 peluches en grandes cartes : attrapée = en couleur avec « ×N » ;
/// pas encore = silhouette « À trouver » ; une dorée attrapée = la carte
/// passe en or. Grille FIXE (3 puis 2 ; 5 d'une rangée sur grand écran),
/// jamais de défilement horizontal.
class PawPlushCards667 extends StatelessWidget {
  const PawPlushCards667({
    super.key,
    required this.counts,
    this.goldenTypes = const <String>{},
  });

  final Map<String, int> counts;
  final Set<String> goldenTypes;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(builder: (context, c) {
      final double maxW = c.maxWidth.isFinite ? c.maxWidth : 360;
      final int cols = maxW >= 520 ? 5 : 3;
      const double gap = 8;
      final double w = ((maxW - gap * (cols - 1)) / cols).floorToDouble();
      return Wrap(
        key: const ValueKey<String>('plush667_cards'),
        alignment: WrapAlignment.center,
        spacing: gap,
        runSpacing: gap,
        children: [
          for (final t in kPawPlushTypes)
            SizedBox(
              width: w,
              child: _PlushCard667(
                type: t,
                count: counts[t] ?? 0,
                golden: goldenTypes.contains(t),
              ),
            ),
        ],
      );
    });
  }
}

class _PlushCard667 extends StatelessWidget {
  const _PlushCard667({required this.type, required this.count, required this.golden});
  final String type;
  final int count;
  final bool golden;

  @override
  Widget build(BuildContext context) {
    final bool dark = Theme.of(context).brightness == Brightness.dark;
    final bool found = count > 0;
    final bool gold = found && golden;
    final Color ink = AppColors.textPrimary(context);
    final Color fill = gold
        ? (dark ? const Color(0xFF3E2A08) : const Color(0xFFFFF6D8))
        : found
            ? (dark ? const Color(0xFF3A1626) : const Color(0xFFFFF0F4))
            : (dark ? const Color(0xFF2C1420) : const Color(0xFFFFF7F9));
    final Color border = gold
        ? kPawPlushGold667
        : found
            ? kPawPlushRose667.withValues(alpha: dark ? 0.7 : 0.45)
            : (dark ? const Color(0xFF6A2A40) : const Color(0xFFF6C9D8));
    return LayoutBuilder(builder: (context, c) {
      // L'image est carrée et la peluche, assise, en occupe ~55 % de large :
      // la boîte déborde sur les marges transparentes pour la montrer grande.
      final double art = (c.maxWidth * 1.12).clamp(64.0, 170.0);
      return Container(
        key: ValueKey<String>('plush667_card_$type'),
        padding: EdgeInsets.fromLTRB(4, 6, 4, 8.h),
        decoration: BoxDecoration(
          color: fill,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: border, width: gold ? 2 : 1.2),
          boxShadow: gold
              ? [BoxShadow(color: kPawPlushGold667.withValues(alpha: dark ? 0.35 : 0.45), blurRadius: 12, offset: const Offset(0, 3))]
              : null,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Stack(
              clipBehavior: Clip.none,
              children: [
                SizedBox(
                  width: c.maxWidth,
                  height: art * 0.86,
                  child: OverflowBox(
                    maxWidth: art,
                    maxHeight: art,
                    child: PawPlushArt667(type: type, golden: gold, found: found, size: art),
                  ),
                ),
                if (gold)
                  const Positioned(top: 0, right: 0, child: PawPlushGoldTag667(small: true)),
              ],
            ),
            SizedBox(height: 2.h),
            OneLine657(
              alignment: Alignment.center,
              child: Text(pawPlushName667(type),
                  maxLines: 1,
                  textAlign: TextAlign.center,
                  style: GoogleFonts.poppins(
                    fontSize: 12.5.sp,
                    height: 1.2,
                    fontWeight: FontWeight.w700,
                    color: found ? ink : AppColors.textSecondary(context),
                  )),
            ),
            SizedBox(height: 3.h),
            Container(
              padding: EdgeInsets.symmetric(horizontal: 6, vertical: 2.h),
              decoration: BoxDecoration(
                color: found
                    ? (gold ? kPawPlushGold667 : kPawPlushRose667)
                    : (dark ? const Color(0xFF4A1C30) : const Color(0xFFFFE1EA)),
                borderRadius: BorderRadius.circular(12),
              ),
              // Jamais coupé : sur 2 lignes si la carte est étroite (320 pt).
              child: OneLine657(
                alignment: Alignment.center,
                child: Text(
                  found ? '×$count' : 'plush667_to_find'.tr,
                  key: ValueKey<String>('plush607_count_$type'),
                  maxLines: 1,
                  style: GoogleFonts.poppins(
                    fontSize: found ? 13.sp : 10.5.sp,
                    height: 1.2,
                    fontWeight: FontWeight.w800,
                    color: found
                        ? (gold ? kPawPlushGoldInk667 : Colors.white)
                        : (dark ? const Color(0xFFFFC2D4) : kPawPlushRoseDark667),
                  ),
                ),
              ),
            ),
          ],
        ),
      );
    });
  }
}
