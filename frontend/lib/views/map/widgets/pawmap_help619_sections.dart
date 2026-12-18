// 667 (PAM, 14/12/2026) — les briques de « Comprendre la PawMap ».
//
// Règle de ce fichier : l'aide NE REDESSINE RIEN. Chaque image est le vrai
// composant ou le vrai peintre de la carte et du menu, posé ici sans action :
//   · épingles, halos, bulles        → `pawmap_pins.dart` (paintPin639…) ;
//   · signalements                   → `pawBuildReportPin613` ;
//   · menu et ses ondes « en direct » → `PawTabBar` (paw_tab_bar.dart) ;
//   · bouton Balade, pilule Direct   → `PawWalkJewel`, `PawMapDirectPill` ;
//   · barres et en-tête              → `PawJewel`, `PawCapsuleButton`, …
// Un dessin qui change sur la carte change donc tout seul dans l'aide.
//
// Couleurs : celles du profil (AppColors.cardFor / softTint / gradientFor),
// fonds toujours OPAQUES, aucun gris, clair et sombre.
import 'dart:math' as math;
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:get/get.dart';

import '../../../models/map_report_model.dart';
import '../../../utils/app_colors.dart';
import '../../../utils/pawmap_theme.dart';
import '../../../utils/units657.dart';
import '../../../widgets/one_line657.dart';
import '../../../widgets/paw_card_icons.dart';
import '../../../widgets/paw_tab_bar.dart';
import 'paw_rail_button.dart' show pawSiteGlass;
import 'pawmap_alerts613.dart';
import 'pawmap_pins.dart';
import 'pawmap_plush_month618.dart';
import 'pawmap_plush607.dart' show pawPlushAsset;
import 'pawmap_rail.dart' show kPawDockSpecs;
import 'pawmap_report_pin613.dart';
import 'pawmap_sheet.dart' show PawMapDockRow;

// ── Mesures et textes ──────────────────────────────────────────────────────

/// Tailles qui suivent le téléphone mais ne doublent pas sur une tablette
/// (`.w` et `.sp` y valent ×1,95).
double helpW(num v) => math.min(v.w, v * 1.25);
double helpSp(num v) => math.min(v.sp, v * 1.25);

/// Texte prêt à lire : miles pour un compte américain, « 48 h » et « 1 km »
/// jamais coupés en bout de ligne.
String helpText(String s) =>
    Units657.text(s).replaceAllMapped(_unit, (m) => '${m[1]}\u00a0${m[2]}');
final RegExp _unit = RegExp(r'(\d) (h|km|mi|m|min)\b');

TextStyle helpTitleStyle(BuildContext c, {double size = 14, Color? color}) => PawMapTheme.fontOn(
  c,
  size: helpSp(size),
  weight: FontWeight.w700,
  height: 1.2,
  color: color ?? AppColors.textPrimary(c),
);

TextStyle helpBodyStyle(BuildContext c, {double size = 12.5}) => PawMapTheme.fontOn(
  c,
  size: helpSp(size),
  weight: FontWeight.w500,
  height: 1.4,
  color: AppColors.textSecondaryStrong(c),
);

bool _dark(BuildContext c) => PawMapTheme.isDark(c);

/// Surface d'une section : papier teinté du profil, opaque.
BoxDecoration helpCardDecoration(BuildContext c, Color accent) => BoxDecoration(
  color: _dark(c) ? AppColors.cardDarkForRole() : AppColors.cardFor(accent),
  borderRadius: BorderRadius.circular(24.r),
  border: Border.all(
    color: _dark(c) ? AppColors.dividerDarkForRole() : AppColors.wash(accent, 0.26),
  ),
);

/// Case posée DANS une section (tuile, scène, question).
BoxDecoration helpTileDecoration(BuildContext c, Color accent, {double radius = 18}) =>
    BoxDecoration(
      color: AppColors.softTint(accent, 0.12),
      borderRadius: BorderRadius.circular(radius.r),
    );

/// Une image de la carte : jamais touchable, jamais lue deux fois.
class HelpStill extends StatelessWidget {
  const HelpStill({super.key, required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) => ExcludeSemantics(child: IgnorePointer(child: child));
}

// ── Les épingles, par les vrais peintres ───────────────────────────────────

/// Une épingle dessinée directement sur la toile (nette à toute échelle).
class HelpPin extends StatefulWidget {
  const HelpPin({
    super.key,
    required this.width,
    required this.height,
    required this.paint,
    this.scale = 1,
  });

  /// Pastille d'un membre, exactement celle de la carte.
  factory HelpPin.member(PawPinSpec639 spec, {Key? key, double scale = 1}) {
    final s = pawPinBitmap639(spec);
    return HelpPin(
      key: key,
      width: s.width,
      height: s.height,
      scale: scale,
      paint: (c) => paintPin639(c, spec),
    );
  }

  final double width;
  final double height;
  final double scale;
  final void Function(Canvas canvas) paint;

  @override
  State<HelpPin> createState() => _HelpPinState();
}

class _HelpPinState extends State<HelpPin> {
  bool _fonts = false;

  @override
  void initState() {
    super.initState();
    // Les chiffres et « Moi » attendent la police des épingles.
    ensurePawPinFonts().then((_) {
      if (mounted) setState(() => _fonts = true);
    });
  }

  @override
  Widget build(BuildContext context) => HelpStill(
    child: CustomPaint(
      size: Size(widget.width * widget.scale, widget.height * widget.scale),
      painter: _PinPainter(widget.paint, widget.scale, _fonts),
    ),
  );
}

class _PinPainter extends CustomPainter {
  const _PinPainter(this.draw, this.scale, this.fonts);
  final void Function(Canvas) draw;
  final double scale;
  final bool fonts;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(scale);
    draw(canvas);
  }

  @override
  bool shouldRepaint(covariant _PinPainter old) => true;
}

/// Mon rond : ma couleur, l'étiquette « Moi ».
Widget helpMePin(String role, {double scale = 1}) {
  final Color c = PawMapLegend.roleColor(role);
  return HelpPin(
    scale: scale,
    width: PawMapPinPainter.photoBitmapSize(kPawMeSize642),
    height: PawMapPinPainter.photoBitmapSize(kPawMeSize642, withLabel: true),
    paint: (cv) => PawMapPinPainter.paintPhotoDot(
      cv,
      avatar: null,
      ringColor: c,
      fallbackTint: c,
      size: kPawMeSize642,
      me: true,
      label: 'pawmap_me_label'.tr,
      crownSize: kPawMeCrown642,
    ),
  );
}

/// Un ami : anneau rose, cœur, point vert. [followed] = halo framboise de la
/// personne que je suis ; [lost] = signal perdu (rond pâli).
Widget helpFriendPin({bool followed = false, bool lost = false, double scale = 1}) {
  final double m = followed
      ? PawMapPinPainter.photoMarginGlow
      : (kPawFriendPhoto640 ? PawMapPinPainter.photoMarginFriend640 : PawMapPinPainter.photoMargin);
  final double s = PawMapPinPainter.photoBitmapSize(kPawFriendSize640, margin: m);
  return HelpPin(
    scale: scale,
    width: s,
    height: s,
    paint: (cv) => PawMapPinPainter.paintPhotoDot(
      cv,
      avatar: null,
      ringColor: PawMapLegend.friend,
      fallbackTint: PawMapLegend.sitter,
      // Comme la carte : l'icône du rôle hors direct, la patte en direct.
      fallbackIcon: followed || lost ? Icons.pets_rounded : PawMapLegend.roleIcon('sitter'),
      size: kPawFriendSize640,
      online: !lost,
      dimmed: lost,
      followPhase: followed ? 1 / kBoostPhases : null,
      margin: m,
    ),
  );
}

// ── Le héros ───────────────────────────────────────────────────────────────

/// Le chiot officiel sur son dégradé orange (le même que l'icône de l'app),
/// puis les 3 gestes pour commencer.
class PawHelpHero619 extends StatefulWidget {
  const PawHelpHero619({super.key, required this.steps});

  /// Les 3 gestes : (dessin, phrase).
  final List<(Widget, String)> steps;

  @override
  State<PawHelpHero619> createState() => _PawHelpHero619State();
}

class _PawHelpHero619State extends State<PawHelpHero619> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2800),
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final bool still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    if (still) {
      _c
        ..stop()
        ..value = 1;
    } else if (!_c.isAnimating) {
      _c.repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final List<(Widget, String)> steps = widget.steps;
    return Container(
      key: const ValueKey<String>('help619_hero'),
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(helpW(16), 18.h, helpW(16), 16.h),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [AppColors.brandLight, AppColors.brandMid, AppColors.brandDeep],
        ),
        borderRadius: BorderRadius.circular(28.r),
      ),
      child: Column(
        children: [
          Row(
            children: [
              ExcludeSemantics(
                child: AnimatedBuilder(
                  animation: _c,
                  builder: (_, child) => Transform.translate(
                    offset: Offset(0, -4 * Curves.easeInOut.transform(_c.value)),
                    child: child,
                  ),
                  child: PawMapLogo(size: helpW(92)),
                ),
              ),
              SizedBox(width: helpW(12)),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'h667_title'.tr,
                      style: PawMapTheme.fontOn(
                        context,
                        size: helpSp(20),
                        weight: FontWeight.w800,
                        height: 1.15,
                        letterSpacing: -0.3,
                        color: Colors.white,
                      ),
                    ),
                    SizedBox(height: 6.h),
                    Text(
                      'h667_sub'.tr,
                      style: PawMapTheme.fontOn(
                        context,
                        size: helpSp(13),
                        weight: FontWeight.w600,
                        height: 1.35,
                        color: Colors.white,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          SizedBox(height: 14.h),
          Container(
            key: const ValueKey<String>('help667_steps'),
            width: double.infinity,
            padding: EdgeInsets.symmetric(horizontal: helpW(12), vertical: 6.h),
            decoration: BoxDecoration(
              color: AppColors.cream,
              borderRadius: BorderRadius.circular(20.r),
            ),
            child: Column(
              children: [
                for (final s in steps)
                  Padding(
                    padding: EdgeInsets.symmetric(vertical: 5.h),
                    child: Row(
                      children: [
                        SizedBox(
                          width: helpW(44),
                          height: helpW(44),
                          child: FittedBox(fit: BoxFit.scaleDown, child: s.$1),
                        ),
                        SizedBox(width: helpW(12)),
                        Expanded(
                          child: Text(
                            s.$2,
                            style: PawMapTheme.fontOn(
                              context,
                              size: helpSp(13.5),
                              weight: FontWeight.w700,
                              height: 1.25,
                              color: AppColors.ink,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// ── Le menu et ses ondes ───────────────────────────────────────────────────

/// Le VRAI menu du bas, deux fois : moi en direct (ondes vertes), puis un ami
/// en direct (ondes blanches). Couleur du menu = celle du profil.
/// 667 (Daniel, 14/12) : la couleur dit QUI est en direct.
class PawHelpMenuWaves667 extends StatelessWidget {
  const PawHelpMenuWaves667({super.key, required this.role});
  final String role;

  @override
  Widget build(BuildContext context) {
    final PawNavRole nav = switch (role) {
      'sitter' => PawNavRole.sitter,
      'walker' => PawNavRole.walker,
      _ => PawNavRole.owner,
    };
    Widget bar({required bool me}) {
      const double w = 390;
      final MediaQueryData mq = MediaQuery.of(context);
      return HelpStill(
        child: SizedBox(
          width: math.min(MediaQuery.sizeOf(context).width, 440),
          child: FittedBox(
            fit: BoxFit.fitWidth,
            child: MediaQuery(
              data: mq.copyWith(size: const Size(w, 844), textScaler: TextScaler.noScaling),
              child: SizedBox(
                width: w,
                height: kPawTabBarPillHeight + kPawTabBarBottomMargin,
                child: PawTabBar(
                  key: ValueKey<String>('help667_menu_${me ? 'me' : 'friend'}'),
                  currentIndex: 0,
                  onTap: (_) {},
                  role: nav,
                  liveFriends: me ? 0 : 1,
                  myLive: me,
                  systemInset: 0,
                  labels: <String>[
                    'nav_home'.tr,
                    'nav_chat'.tr,
                    'nav_pawmap'.tr,
                    'nav_bookings'.tr,
                    'nav_profile'.tr,
                  ],
                ),
              ),
            ),
          ),
        ),
      );
    }

    Widget caption(String key) => Padding(
      padding: EdgeInsets.only(top: 2.h, bottom: 6.h),
      child: Text(key.tr, textAlign: TextAlign.center, style: helpTitleStyle(context, size: 12.5)),
    );
    return Center(
      child: Column(
        children: [
          bar(me: true),
          caption('h667_wave_me'),
          SizedBox(height: 6.h),
          bar(me: false),
          caption('h667_wave_friend'),
        ],
      ),
    );
  }
}

// ── Un bout de carte ───────────────────────────────────────────────────────

/// Fond de plan (rues, parc) sur lequel on pose les vrais boutons et ronds.
/// Toujours clair : dans l'app aussi, le plan reste clair en thème sombre (le
/// mode nuit de la carte est un réglage à part).
class PawHelpMapStrip667 extends StatelessWidget {
  const PawHelpMapStrip667({super.key, required this.children, this.minHeight = 92});
  final List<Widget> children;
  final double minHeight;

  @override
  Widget build(BuildContext context) => ClipRRect(
    borderRadius: BorderRadius.circular(18.r),
    child: CustomPaint(
      painter: const _StreetsPainter(),
      child: ConstrainedBox(
        constraints: BoxConstraints(minHeight: minHeight.h, minWidth: double.infinity),
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: helpW(10), vertical: 12.h),
          child: HelpStill(
            child: Wrap(
              alignment: WrapAlignment.spaceEvenly,
              crossAxisAlignment: WrapCrossAlignment.center,
              runAlignment: WrapAlignment.center,
              spacing: helpW(14),
              runSpacing: 10.h,
              children: [
                // À sa taille, réduit s'il est trop large : jamais coupé.
                for (final w in children) FittedBox(fit: BoxFit.scaleDown, child: w),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}

class _StreetsPainter extends CustomPainter {
  const _StreetsPainter();

  @override
  void paint(Canvas canvas, Size s) {
    canvas.drawRect(Offset.zero & s, Paint()..color = PawMapTheme.mapBg);
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(s.width * 0.62, -10, s.width * 0.26, s.height * 0.62),
        const Radius.circular(14),
      ),
      Paint()..color = const Color(0xFFC6F3D9),
    );
    final Paint street = Paint()
      ..color = Colors.white
      ..strokeWidth = 9
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(Offset(-6, s.height * 0.78), Offset(s.width + 6, s.height * 0.5), street);
    canvas.drawLine(Offset(s.width * 0.26, -6), Offset(s.width * 0.36, s.height + 6), street);
    canvas.drawLine(Offset(s.width * 0.93, -6), Offset(s.width * 0.86, s.height + 6), street);
  }

  @override
  bool shouldRepaint(covariant _StreetsPainter old) => false;
}

/// Le verre de la barre de droite : ses boutons sont dessinés pour lui.
class HelpBarGlass667 extends StatelessWidget {
  const HelpBarGlass667({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 4),
    decoration: pawSiteGlass(context, radius: 22),
    child: child,
  );
}

/// Une action de « Raccourcis » (options de la carte) : la case [index] de la
/// VRAIE rangée `PawMapDockRow`, cadrée sur son icône (ordre de
/// [kPawDockSpecs], vérifié par test/aide667_test.dart).
class HelpDockIcon667 extends StatelessWidget {
  const HelpDockIcon667({super.key, required this.index});
  final int index;

  @override
  Widget build(BuildContext context) {
    final double cell = 44.w; // icône 40 + 2 de marge de chaque côté
    void none() {}
    return ClipRect(
      child: SizedBox(
        width: 40.w,
        height: 40.w,
        child: OverflowBox(
          alignment: Alignment.topLeft,
          minWidth: cell * kPawDockSpecs.length,
          maxWidth: cell * kPawDockSpecs.length,
          minHeight: 0,
          maxHeight: double.infinity,
          child: Transform.translate(
            offset: Offset(-cell * index - 2.w, -6.h),
            child: PawMapDockRow(
              grid: true,
              nightMode: false,
              onSos: none,
              onShare: none,
              onLayers: none,
              onNight: none,
              onHistory: none,
            ),
          ),
        ),
      ),
    );
  }
}

/// Disque des deux grandes tuiles « Amis » et « Mes abonnements ».
class HelpQuickDisc667 extends StatelessWidget {
  const HelpQuickDisc667({super.key, required this.icon, required this.color});
  final IconData icon;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
    width: helpW(40),
    height: helpW(40),
    decoration: BoxDecoration(shape: BoxShape.circle, color: color),
    child: Icon(icon, size: helpW(21), color: Colors.white),
  );
}

/// Petit téléphone : où se trouve ce groupe de boutons à l'écran.
enum HelpWhere { left, right, top, options }

class PawHelpWhere667 extends StatelessWidget {
  const PawHelpWhere667(this.where, {super.key, required this.accent});
  final HelpWhere where;
  final Color accent;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: CustomPaint(
      size: Size(helpW(22), helpW(34)),
      painter: _WherePainter(
        where,
        AppColors.accentOn(context, accent),
        AppColors.softTint(accent, _dark(context) ? 0.34 : 0.20),
      ),
    ),
  );
}

class _WherePainter extends CustomPainter {
  const _WherePainter(this.where, this.accent, this.fill);
  final HelpWhere where;
  final Color accent;
  final Color fill;

  @override
  void paint(Canvas canvas, Size s) {
    final double w = s.width, h = s.height;
    final RRect phone = RRect.fromRectAndRadius(
      Rect.fromLTWH(1, 1, w - 2, h - 2),
      Radius.circular(w * 0.24),
    );
    canvas.drawRRect(phone, Paint()..color = fill);
    canvas.drawRRect(
      phone,
      Paint()
        ..color = accent
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.6,
    );
    final Rect zone = switch (where) {
      HelpWhere.left => Rect.fromLTWH(w * 0.17, h * 0.30, w * 0.20, h * 0.46),
      HelpWhere.right => Rect.fromLTWH(w * 0.63, h * 0.30, w * 0.20, h * 0.46),
      HelpWhere.top => Rect.fromLTWH(w * 0.34, h * 0.12, w * 0.49, h * 0.12),
      HelpWhere.options => Rect.fromLTWH(w * 0.17, h * 0.52, w * 0.66, h * 0.34),
    };
    canvas.drawRRect(
      RRect.fromRectAndRadius(zone, Radius.circular(w * 0.1)),
      Paint()..color = accent,
    );
  }

  @override
  bool shouldRepaint(covariant _WherePainter old) =>
      old.where != where || old.accent != accent || old.fill != fill;
}

// ── Signalements ───────────────────────────────────────────────────────────

/// L'épingle d'un signalement, fabriquée par la fonction de la carte (emoji du
/// type, anneau à la couleur de la gravité, lueur si [fresh]).
class PawHelpReportPin667 extends StatefulWidget {
  const PawHelpReportPin667({super.key, required this.type, this.fresh = false, this.size = 44});
  final String type;
  final bool fresh;
  final double size;

  @override
  State<PawHelpReportPin667> createState() => _PawHelpReportPin667State();
}

class _PawHelpReportPin667State extends State<PawHelpReportPin667> {
  Uint8List? _png;

  @override
  void initState() {
    super.initState();
    pawBuildReportPin613(
      widget.type,
      ReportTypes.emoji(widget.type),
      ringColor: pawAlertColor613(pawAlertLevel613(widget.type)),
      fresh: widget.fresh,
    ).then((p) {
      if (mounted) setState(() => _png = p.png);
    });
  }

  @override
  Widget build(BuildContext context) {
    final double s = helpW(widget.size);
    return HelpStill(
      child: SizedBox(
        width: s,
        height: s,
        child: _png == null
            ? null
            : Image.memory(_png!, filterQuality: FilterQuality.medium, gaplessPlayback: true),
      ),
    );
  }
}

// ── Lieux ──────────────────────────────────────────────────────────────────

/// Les catégories de la carte, chacune avec SA goutte.
const List<String> kPawHelpCategories619 = <String>[
  'vet',
  'shop',
  'groomer',
  'park',
  'beach',
  'water',
  'trainer',
  'hotel',
  'restaurant',
];

class PawHelpCategories619 extends StatelessWidget {
  const PawHelpCategories619({super.key, required this.accent});
  final Color accent;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final double gap = helpW(8);
      // 3 colonnes sur tablette, 2 sur téléphone.
      final int n = box.maxWidth > 520 ? 3 : 2;
      final double w = ((box.maxWidth - gap * (n - 1)) / n).floorToDouble();
      return Wrap(
        spacing: gap,
        runSpacing: gap,
        children: [
          for (final cat in kPawHelpCategories619)
            Container(
              key: ValueKey<String>('help619_cat_$cat'),
              width: w,
              constraints: BoxConstraints(minHeight: 56.h),
              padding: EdgeInsets.symmetric(horizontal: helpW(6), vertical: 4.h),
              decoration: helpTileDecoration(context, accent, radius: 16),
              child: Row(
                children: [
                  SizedBox(
                    width: helpW(40),
                    height: helpW(48),
                    child: FittedBox(
                      child: HelpPin(
                        width: PawMapPinPainter.dropBitmapWidth(PawMapLegend.placeSize),
                        height: PawMapPinPainter.dropHeight(PawMapLegend.placeSize),
                        paint: (c) => PawMapPinPainter.paintPlaceDrop(c, category: cat),
                      ),
                    ),
                  ),
                  SizedBox(width: helpW(4)),
                  Expanded(
                    child: _WordFit(
                      'help619_cat_$cat'.tr,
                      style: helpTitleStyle(context, size: 12.5),
                    ),
                  ),
                ],
              ),
            ),
        ],
      );
    },
  );
}

/// Réduction à appliquer à [style] pour que le plus long mot de [texts] tienne
/// entier dans [width] (« Haustierfreundliche », « Wyprowadzacz » à 320 px).
double helpWordFit(BuildContext context, List<String> texts, TextStyle style, double width) {
  double k = 1;
  for (final text in texts) {
    final painter = TextPainter(
      text: TextSpan(text: text, style: style),
      textDirection: TextDirection.ltr,
      textScaler: MediaQuery.textScalerOf(context),
    )..layout();
    k = math.min(k, width / (painter.minIntrinsicWidth + 1));
    painter.dispose();
  }
  return k;
}

class _WordFit extends StatelessWidget {
  const _WordFit(this.text, {required this.style});
  final String text;
  final TextStyle style;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) => Text(
      text,
      style: style.copyWith(
        fontSize: style.fontSize! * helpWordFit(context, [text], style, box.maxWidth),
      ),
    ),
  );
}

/// Trois cases égales : un dessin et un mot (profils, gravités). Même taille de
/// texte dans les trois, aucun mot coupé.
class PawHelpTrio667 extends StatelessWidget {
  const PawHelpTrio667({super.key, required this.items});
  final List<({String id, Color tone, Color? ink, Widget visual, String label})> items;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final double gap = helpW(8), pad = helpW(5);
      final double w = (box.maxWidth - 2 * gap) / 3;
      final TextStyle base = helpTitleStyle(context, size: 13);
      final double k = helpWordFit(context, [for (final i in items) i.label], base, w - 2 * pad);
      return IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (var n = 0; n < items.length; n++) ...[
              if (n > 0) SizedBox(width: gap),
              Expanded(
                child: Container(
                  key: ValueKey<String>(items[n].id),
                  padding: EdgeInsets.symmetric(horizontal: pad, vertical: 12.h),
                  decoration: helpTileDecoration(context, items[n].tone),
                  child: Column(
                    children: [
                      items[n].visual,
                      SizedBox(height: 6.h),
                      Text(
                        items[n].label,
                        textAlign: TextAlign.center,
                        style: base.copyWith(fontSize: base.fontSize! * k, color: items[n].ink),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ],
        ),
      );
    },
  );
}

// ── Peluches ───────────────────────────────────────────────────────────────

/// Les 5 peluches et la dorée, nom dessous.
class PawHelpPlushGallery667 extends StatelessWidget {
  const PawHelpPlushGallery667({super.key});

  static const List<String> types = <String>['teddy', 'bunny', 'kitty', 'puppy', 'fox'];

  @override
  Widget build(BuildContext context) {
    Widget item(String asset, String label, Key key) => SizedBox(
      key: key,
      width: helpW(84),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Image.asset(
            asset,
            width: helpW(56),
            height: helpW(56),
            fit: BoxFit.contain,
            errorBuilder: (_, __, ___) => SizedBox(width: helpW(56), height: helpW(56)),
          ),
          SizedBox(height: 4.h),
          // 657 (raccord 8) — nom entier, jamais « … ».
          OneLine657(
            alignment: Alignment.center,
            child: Text(
              label,
              textAlign: TextAlign.center,
              maxLines: 1,
              style: helpTitleStyle(context, size: 11.5),
            ),
          ),
        ],
      ),
    );
    return Center(
      child: Wrap(
        alignment: WrapAlignment.center,
        spacing: helpW(10),
        runSpacing: 10.h,
        children: [
          for (var i = 0; i < types.length; i++)
            item(
              pawPlushAsset(types[i]), // 667 — la peluche entière, comme sur la carte
              'help607_plush_names_${i + 1}'.tr,
              ValueKey<String>('help607_plush_${types[i]}'),
            ),
          item(
            pawPlushAsset('teddy', golden: true),
            'help607_plush_gold'.tr,
            const ValueKey<String>('help607_plush_golden'),
          ),
        ],
      ),
    );
  }
}

/// Thème de la collection d'un mois (mêmes 12 thèmes, dans l'ordre des mois,
/// que le serveur : `MONTH_THEMES`).
String pawHelpMonthTheme667(int month) =>
    kPawMonthThemeColors618.keys.elementAt(month.clamp(1, 12) - 1);

/// Les 5 peluches dans la tenue du mois EN COURS.
class PawHelpMonthPlush667 extends StatelessWidget {
  const PawHelpMonthPlush667({super.key, this.month});

  /// Tests ; sinon le mois du téléphone.
  final int? month;

  @override
  Widget build(BuildContext context) {
    final String theme = pawHelpMonthTheme667(month ?? DateTime.now().month);
    return Wrap(
      alignment: WrapAlignment.center,
      spacing: helpW(8),
      runSpacing: 6.h,
      children: [
        for (final ty in PawHelpPlushGallery667.types)
          PawThemedPlush618(
            type: ty,
            theme: theme,
            color: kPawMonthThemeColors618[theme]!,
            size: helpW(48),
          ),
      ],
    );
  }
}

/// « +20  chaque peluche » : un gain et sa raison, en or.
class PawHelpGain667 extends StatelessWidget {
  const PawHelpGain667({super.key, required this.points, required this.text});
  final String points;
  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.symmetric(vertical: 4.h),
    child: Row(
      children: [
        Container(
          width: helpW(58),
          padding: EdgeInsets.symmetric(vertical: 5.h),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: PawMapLegend.gold,
            borderRadius: BorderRadius.circular(999),
          ),
          child: Text(
            points,
            maxLines: 1,
            style: helpTitleStyle(context, size: 13.5, color: AppColors.ink),
          ),
        ),
        SizedBox(width: helpW(10)),
        Expanded(child: Text(helpText(text), style: helpBodyStyle(context, size: 13))),
      ],
    ),
  );
}

// ── Abonnements ────────────────────────────────────────────────────────────

/// [tab] = onglet de la boutique (`CoinShopScreen.initialTab`).
class PawHelpPlan619 {
  const PawHelpPlan619(this.id, this.name, this.accent, this.tab, this.svg);
  final String id;
  final String name;
  final Color accent;
  final int tab;
  final String svg;
}

const List<PawHelpPlan619> kPawHelpPlans619 = <PawHelpPlan619>[
  PawHelpPlan619('pf', 'PawFollow', Color(0xFFEE386F), 1, PawCardIcons.follow),
  PawHelpPlan619('ps', 'PawSpot', Color(0xFFE28800), 2, PawCardIcons.spot),
  PawHelpPlan619('pp', 'PawPremium', Color(0xFFB06300), 3, PawCardIcons.premium),
];

/// Ce qui est gratuit, puis une carte par abonnement (toute la carte ouvre la
/// boutique au bon onglet).
class PawHelpSubscriptions619 extends StatelessWidget {
  const PawHelpSubscriptions619({super.key, required this.onOpenShop});
  final ValueChanged<int> onOpenShop;

  @override
  Widget build(BuildContext context) {
    final Color green = _dark(context) ? const Color(0xFF76DDA1) : AppColors.walkerText;
    return Column(
      children: [
        Container(
          key: const ValueKey<String>('help667_free'),
          width: double.infinity,
          padding: EdgeInsets.all(helpW(14)),
          decoration: helpTileDecoration(context, AppColors.walkerAccent),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Icon(Icons.check_circle_rounded, size: helpSp(20), color: green),
                  SizedBox(width: helpW(8)),
                  Expanded(
                    child: Text(
                      'help619_sub_free_label'.tr,
                      style: helpTitleStyle(context, size: 15, color: green),
                    ),
                  ),
                ],
              ),
              SizedBox(height: 4.h),
              Text(
                helpText('h667_free_b'.tr),
                style: helpBodyStyle(
                  context,
                  size: 13,
                ).copyWith(color: AppColors.textPrimary(context)),
              ),
            ],
          ),
        ),
        for (final p in kPawHelpPlans619) _plan(context, p),
      ],
    );
  }

  Widget _plan(BuildContext context, PawHelpPlan619 p) {
    // PawPremium = noir et or, son identité ; les deux autres à leur teinte.
    final bool premium = p.id == 'pp';
    final Color tone = premium
        ? PawMapLegend.gold
        : _dark(context)
        ? Color.lerp(p.accent, Colors.white, 0.45)!
        : Color.lerp(p.accent, AppColors.ink, 0.28)!;
    final Color text = premium ? AppColors.cream : AppColors.textPrimary(context);
    return Padding(
      padding: EdgeInsets.only(top: 8.h),
      child: Semantics(
        button: true,
        child: Material(
          key: ValueKey<String>('help619_plan_${p.id}'),
          color: premium ? AppColors.ink : AppColors.softTint(p.accent, 0.13),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(18.r),
            side: premium
                ? const BorderSide(color: PawMapLegend.gold, width: 1.4)
                : BorderSide.none,
          ),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            key: ValueKey<String>('help619_plan_cta_${p.id}'),
            onTap: () => onOpenShop(p.tab),
            child: Padding(
              padding: EdgeInsets.all(helpW(12)),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: helpW(46),
                    height: helpW(46),
                    alignment: Alignment.center,
                    decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle),
                    child: SvgPicture.string(p.svg, width: helpW(27), height: helpW(27)),
                  ),
                  SizedBox(width: helpW(12)),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          p.name,
                          style: helpTitleStyle(
                            context,
                            size: 15,
                            color: premium ? PawMapLegend.gold : null,
                          ),
                        ),
                        SizedBox(height: 2.h),
                        Text(
                          'h667_${p.id}_b'.tr,
                          style: helpBodyStyle(context).copyWith(color: text),
                        ),
                        SizedBox(height: 6.h),
                        Text(
                          '${'help619_sub_cta'.tr} ›',
                          style: helpTitleStyle(context, size: 13, color: tone),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
