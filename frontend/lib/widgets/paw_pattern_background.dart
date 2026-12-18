// v571 — fond à motif de pattes, réutilisable dans toute l'app.
// v585 (lot D du chantier du 24/09) — devient le FOND « À MON ANIMAL »
// (NORME_DESIGN.md, validé par Daniel le 23/09) : un papier peint illustré,
// plus rempli et personnel, qui s'efface derrière le texte et les cartes.
//
//   · couleur du RÔLE ACTIF : propriétaire fond pâle orange, gardien fond
//     pâle bleu, PROMENEUR FOND PÂLE VERT ; motifs dans une teinte plus
//     soutenue du même rôle, jamais gris ;
//   · les objets de MON animal (espèce lue dans « Mes animaux », mémorisée par
//     `MyPetsController`) : chien = os, balle, laisse ; chat = poisson, pelote,
//     lune ; lapin = carotte ; oiseau = plume ; plusieurs espèces = mélange ;
//     aucun animal (gardien, promeneur, invité) = pattes + maison / arbre /
//     cœur selon le rôle ; toujours quelques pattes et cœurs ;
//   · réglage « Mon fond » (Préférences) : auto / pattes seules / aucun,
//     enregistré sur le compte (`preferences.wallpaper`) et copié ici ;
//   · mode sombre : fond brun sombre de la marque teinté du rôle, motifs plus
//     clairs.
//
// Contraintes de rendu (inchangées depuis la v571) : disposition en quinconce
// DÉTERMINISTE (hachage de la cellule, aucun scintillement), `RepaintBoundary`,
// `shouldRepaint` faux tant que rien ne change, `IgnorePointer` (aucun tap
// capté). Les 70 écrans qui posent `PawPatternBackground(color:, child:)`
// n'ont rien à changer : même API.
import 'dart:math' as math;

import 'package:hopetsit/utils/app_colors.dart';
import 'package:flutter/material.dart';
import 'package:get_storage/get_storage.dart';

/// Les motifs du papier peint.
enum PawMotif { paw, heart, bone, ball, leash, fish, yarn, moon, carrot, feather, house, tree }

/// Réglage « Mon fond » + espèces mémorisées (copie locale de ce qui est sur
/// le compte, pour que le fond soit juste dès la première image).
class PawWallpaperPrefs {
  static const String modeKey = 'wallpaper_mode_v585';
  static const String speciesKey = 'wallpaper_species_v585';

  /// Tests seulement : force le mode / les espèces sans GetStorage.
  static String? debugMode;
  static List<String>? debugSpecies;
  static String? debugRole;

  /// v586 — CAUSE du « Mon fond ne marche pas » (reproduit sur l'émulateur,
  /// compte de test, 25/09) : le fond lisait le réglage UNE fois, à la
  /// construction de l'écran. Les écrans déjà construits (onglets gardés
  /// vivants comme l'Accueil, et la page Préférences elle-même) n'étaient
  /// jamais redessinés : le choix était bien enregistré, mais rien ne
  /// changeait à l'écran avant un redémarrage. Chaque changement (mode ou
  /// espèces) incrémente désormais ce compteur, que TOUS les fonds écoutent.
  static final ValueNotifier<int> revision = ValueNotifier<int>(0);

  static GetStorage? _box() {
    try {
      return GetStorage();
    } catch (_) {
      return null;
    }
  }

  /// 'auto' | 'paws' | 'none'.
  static String mode() {
    if (debugMode != null) return debugMode!;
    final v = _box()?.read<String>(modeKey);
    return (v == 'paws' || v == 'none') ? v! : 'auto';
  }

  static void setMode(String mode) {
    final m = (mode == 'paws' || mode == 'none') ? mode : 'auto';
    final before = _safeMode();
    if (debugMode != null) {
      debugMode = m; // tests : pas de stockage
    } else {
      _box()?.write(modeKey, m);
    }
    if (before != m) revision.value++;
  }

  static String _safeMode() {
    try {
      return mode();
    } catch (_) {
      return 'auto';
    }
  }

  /// v586 — le compte fait foi : à chaque lecture du profil (connexion, autre
  /// téléphone, changement de rôle), la copie locale suit la valeur du compte
  /// quand il l'a renvoyée.
  static void syncFromAccount(String? mode, {DateTime? now}) {
    if (mode == null) return;
    if (mode != 'auto' && mode != 'paws' && mode != 'none') return;
    // v587 (25/09) — Daniel : « les 3 choix sautent d'un à l'autre ». Après
    // chaque appui, l'app enregistre puis RELIT le profil ; avec 2-3 appuis
    // rapides, la relecture du 1er enregistrement revenait avec l'ANCIEN
    // choix et le remettait à l'écran, puis la suivante le corrigeait
    // (auto → pattes → auto → aucun…). Un choix fait ici ne recule plus :
    // tant que le compte n'a pas renvoyé la valeur choisie (ou 30 s au
    // plus), une valeur différente venue du compte est une réponse PÉRIMÉE.
    final pending = _pendingChoice;
    if (pending != null) {
      if (mode == pending) {
        _pendingChoice = null; // le compte a rattrapé le choix
        _pendingAt = null;
        return;
      }
      final at = _pendingAt;
      final t = now ?? DateTime.now();
      if (at != null && t.difference(at) < pendingWindow) return;
      _pendingChoice = null;
      _pendingAt = null;
    }
    if (_safeMode() != mode) setMode(mode);
  }

  /// v587 — dernier choix fait sur CE téléphone, pas encore relu du compte.
  static String? _pendingChoice;
  static DateTime? _pendingAt;
  static const Duration pendingWindow = Duration(seconds: 30);

  /// v587 — appui de l'utilisateur : affiché tout de suite, et protégé des
  /// relectures du compte plus anciennes (voir [syncFromAccount]).
  static void choose(String mode, {DateTime? now}) {
    final m = (mode == 'paws' || mode == 'none') ? mode : 'auto';
    _pendingChoice = m;
    _pendingAt = now ?? DateTime.now();
    setMode(m);
  }

  /// Tests seulement.
  static void debugResetPending() {
    _pendingChoice = null;
    _pendingAt = null;
  }

  static List<String> species() {
    if (debugSpecies != null) return debugSpecies!;
    final v = _box()?.read(speciesKey);
    if (v is List) return v.map((e) => e.toString()).toList();
    return const <String>[];
  }

  static void rememberSpecies(List<String?> categories) {
    final list = categories.map(normalizeSpecies).where((s) => s.isNotEmpty).toSet().toList();
    final before = species().toSet();
    _box()?.write(speciesKey, list);
    if (before.length != list.length || !before.containsAll(list)) revision.value++;
  }

  /// « Dog », « chat », « pájaro »… → dog / cat / bird / rabbit / ''.
  static String normalizeSpecies(String? category) {
    final c = (category ?? '').trim().toLowerCase();
    if (c.isEmpty) return '';
    const dog = ['dog', 'chien', 'perro', 'hund', 'cane', 'cão', 'pies', '개', '犬'];
    const cat = ['cat', 'chat', 'gato', 'katze', 'gatto', 'kot', '고양이', '猫'];
    const bird = ['bird', 'oiseau', 'pájaro', 'vogel', 'uccello', 'pássaro', 'ptak', '새', '鳥'];
    const rabbit = ['rabbit', 'lapin', 'conejo', 'kaninchen', 'coniglio', 'coelho', 'królik', '토끼', 'ウサギ', 'small', 'rongeur'];
    if (dog.any(c.contains)) return 'dog';
    if (cat.any(c.contains)) return 'cat';
    if (bird.any(c.contains)) return 'bird';
    if (rabbit.any(c.contains)) return 'rabbit';
    return '';
  }

  static String _role() {
    if (debugRole != null) return debugRole!;
    try {
      final r = (_box()?.read<String>('user_role') ?? '').toLowerCase();
      if (r.contains('sitter')) return 'sitter';
      if (r.contains('walker')) return 'walker';
      if (r.contains('owner')) return 'owner';
    } catch (_) {}
    return '';
  }

  /// Les motifs à dessiner pour l'état courant (mode, espèces, rôle).
  static Set<PawMotif> motifs() {
    final m = mode();
    if (m == 'none') return const <PawMotif>{};
    if (m == 'paws') return const <PawMotif>{PawMotif.paw, PawMotif.heart};
    final Set<PawMotif> out = <PawMotif>{PawMotif.paw, PawMotif.heart};
    final sp = species();
    if (sp.isEmpty) {
      switch (_role()) {
        case 'sitter':
          out.add(PawMotif.house);
          break;
        case 'walker':
          out.add(PawMotif.tree);
          break;
        default:
          break;
      }
      return out;
    }
    for (final s in sp) {
      switch (s) {
        case 'dog':
          out.addAll(const [PawMotif.bone, PawMotif.ball, PawMotif.leash]);
          break;
        case 'cat':
          out.addAll(const [PawMotif.fish, PawMotif.yarn, PawMotif.moon]);
          break;
        case 'rabbit':
          out.add(PawMotif.carrot);
          break;
        case 'bird':
          out.add(PawMotif.feather);
          break;
      }
    }
    return out;
  }
}

/// Empile le papier peint « à mon animal » derrière [child].
///
/// ```dart
/// PawPatternBackground(
///   color: AppColors.activeRoleAccent(),
///   child: Column(children: [...]),
/// )
/// ```
class PawPatternBackground extends StatelessWidget {
  /// Couleur d'accent du rôle (motifs) ; le fond pâle en est dérivé.
  final Color color;

  /// Contenu affiché PAR-DESSUS le motif (les cartes restent opaques).
  final Widget child;

  /// Opacité forcée des motifs. Par défaut 0.09 en clair et 0.10 en sombre.
  final double? opacity;

  /// Motifs forcés (tests, aperçu du réglage) ; sinon `PawWallpaperPrefs`.
  final Set<PawMotif>? motifs;

  /// Peindre aussi le fond pâle du rôle sous les motifs (défaut oui).
  final bool paintBase;

  const PawPatternBackground({
    super.key,
    required this.color,
    required this.child,
    this.opacity,
    this.motifs,
    this.paintBase = true,
  });

  @override
  Widget build(BuildContext context) {
    // v586 — se redessine dès que « Mon fond » ou les espèces changent.
    if (motifs != null) return _build(context, motifs!);
    return ValueListenableBuilder<int>(
      valueListenable: PawWallpaperPrefs.revision,
      builder: (ctx, _, __) => _build(ctx, PawWallpaperPrefs.motifs()),
    );
  }

  Widget _build(BuildContext context, Set<PawMotif> set) {
    final bool dark = Theme.of(context).brightness == Brightness.dark;
    // 667 — même motif que les accueils (`HomeBackdrop667`) : pêche sur la
    // crème (un motif bleu ou vert translucide y virerait au gris), très pâle.
    final double alpha = (opacity ?? (dark ? 0.07 : 0.05)).clamp(0.0, 1.0);
    // Fond pâle du rôle (clair) / brun de la marque teinté du rôle (sombre).
    final Color? base = !paintBase
        ? null
        : dark
            // 666 — la même encre que les autres pages du profil (mélangée au brun,
            // elle virait au violet chez le gardien).
            ? AppColors.nightPageFor(color)
            : AppColors.pageFor(color); // 666 (couleurs de page officielles) ; 662 — écart des canaux ≥ 14 (3 profils)
    // Motifs : teinte plus soutenue du rôle (clair) / plus claire (sombre).
    final Color ink = dark ? Color.lerp(color, Colors.white, 0.35)! : AppColors.motifOnCream(color);
    return Stack(
      children: <Widget>[
        Positioned.fill(
          child: IgnorePointer(
            child: RepaintBoundary(
              child: CustomPaint(
                painter: PawPatternPainter(
                  color: ink,
                  opacity: alpha,
                  motifs: set,
                  base: base,
                ),
                isComplex: true,
                willChange: false,
              ),
            ),
          ),
        ),
        child,
      ],
    );
  }
}

/// Peintre du papier peint. Public pour pouvoir être réutilisé seul.
class PawPatternPainter extends CustomPainter {
  final Color color;
  final double opacity;

  /// Côté d'une cellule du semis, en pixels logiques.
  final double cell;

  /// Motifs dessinés (pattes seules par défaut, comme en v571).
  final Set<PawMotif> motifs;

  /// Fond peint sous les motifs (null = transparent).
  final Color? base;

  const PawPatternPainter({
    required this.color,
    required this.opacity,
    this.cell = 96,
    this.motifs = const <PawMotif>{PawMotif.paw},
    this.base,
  });

  /// Hachage déterministe d'une cellule : mêmes motifs / tailles / rotations
  /// à chaque frame, donc aucun scintillement.
  static int _hash(int c, int r) {
    int h = (c * 73856093) ^ (r * 19349663) ^ 0x5BEB4D4A;
    h ^= h >> 13;
    h *= 1274126177;
    h ^= h >> 16;
    return h & 0x7fffffff;
  }

  /// Une patte centrée sur l'origine : le dessin de la patte des notifications (paw_glyph664), doigts DÉTACHÉS.
  ///
  /// 664 — LES causes des « petits arcs ou traits blanc-gris » vus par Daniel sur tous les écrans des 3 profils :
  ///   1. les doigts se touchaient entre eux et touchaient le coussinet → une petite fente claire restait enfermée
  ///      au milieu de chaque patte et se lisait comme un trait (vu sur capture agrandie, 13/12) ;
  ///   2. là où deux formes translucides se croisaient, la teinte était posée deux fois → un croissant.
  /// Ici aucune forme n'en touche une autre : rien n'est enfermé, rien n'est peint deux fois.
  static Path get pawPath => _pawPath;
  static final Path _pawPath = _buildPaw();
  static Path _buildPaw() {
    const double k = 1.42; // dessin de 24 → même encombrement que l'ancienne patte
    final Path p = Path()
      ..moveTo(12, 11.2)
      ..relativeCubicTo(-2.9, 0, -6.1, 3.3, -6.1, 6.2)
      ..relativeCubicTo(0, 1.7, 1.2, 2.6, 2.7, 2.6)
      ..relativeCubicTo(1.3, 0, 2.2, -0.7, 3.4, -0.7)
      ..relativeCubicTo(1.2, 0, 2.1, 0.7, 3.4, 0.7)
      ..relativeCubicTo(1.5, 0, 2.7, -0.9, 2.7, -2.6)
      ..cubicTo(18.1, 14.5, 14.9, 11.2, 12, 11.2)
      ..close();
    for (final (double x, double y, double rx, double ry) in const <(double, double, double, double)>[
      (4.9, 10.2, 1.8, 2.3),
      (9.2, 5.9, 1.9, 2.5),
      (14.8, 5.9, 1.9, 2.5),
      (19.1, 10.2, 1.8, 2.3),
    ]) {
      p.addOval(Rect.fromCenter(center: Offset(x, y), width: rx * 2, height: ry * 2));
    }
    final Matrix4 m = Matrix4.identity()
      ..scaleByDouble(k, k, 1, 1)
      ..translateByDouble(-12, -12, 0, 1);
    return p.transform(m.storage);
  }

  static void _paw(Canvas canvas, Paint paint) => canvas.drawPath(_pawPath, paint);

  static void _heart(Canvas canvas, Paint paint) {
    final Path p = Path()
      ..moveTo(0, 9)
      ..cubicTo(-13, 0, -8, -11, 0, -5)
      ..cubicTo(8, -11, 13, 0, 0, 9)
      ..close();
    canvas.drawPath(p, paint);
  }

  /// 664 — un motif = UN seul tracé : des formes posées l'une sur l'autre se fonçaient là où elles se croisent.
  static void _bone(Canvas canvas, Paint paint) {
    final Path p = Path()..fillType = PathFillType.nonZero;
    for (final Offset o in const [Offset(-11, -4), Offset(-11, 4), Offset(11, -4), Offset(11, 4)]) {
      p.addOval(Rect.fromCircle(center: o, radius: 4.2));
    }
    p.addRRect(RRect.fromRectAndRadius(
        Rect.fromCenter(center: Offset.zero, width: 22, height: 7), const Radius.circular(3.5)));
    canvas.drawPath(p, paint);
  }

  // 664 (Daniel, 13/12 : « des petits arcs ou traits blanc-gris dans le fond ») — CAUSE : la couture de la balle,
  // les fils de la pelote, l'œil du poisson et la nervure de la plume étaient REPEINTS dans la couleur du fond
  // par-dessus le motif (« creux »), et la laisse, la lune et les fanes étaient des traits courbes. À 9 %
  // d'opacité le motif s'efface et il ne restait que ces traits clairs. Règle : un motif = des formes PLEINES
  // d'une seule teinte, jamais un trait, jamais une couleur claire posée dessus.
  static void _ball(Canvas canvas, Paint paint) {
    canvas.drawCircle(Offset.zero, 8.5, paint);
  }

  /// La gamelle (remplace la laisse dessinée en arc).
  static void _leash(Canvas canvas, Paint paint) {
    final Path bowl = Path()
      ..moveTo(-8.5, -4)
      ..quadraticBezierTo(0, -9.5, 8.5, -4) // les croquettes qui dépassent
      ..lineTo(9.5, -4)
      ..quadraticBezierTo(10.6, -4, 10.8, -2.8)
      ..lineTo(13, 5.2)
      ..quadraticBezierTo(13.4, 7.5, 11, 7.5)
      ..lineTo(-11, 7.5)
      ..quadraticBezierTo(-13.4, 7.5, -13, 5.2)
      ..lineTo(-10.8, -2.8)
      ..quadraticBezierTo(-10.6, -4, -9.5, -4)
      ..close();
    canvas.drawPath(bowl, paint);
  }

  static void _fish(Canvas canvas, Paint paint) {
    final Path fish = Path()
      ..moveTo(-12, 0)
      ..quadraticBezierTo(-4, -9, 6, -6)
      ..quadraticBezierTo(9, -4, 10, -1.5)
      ..lineTo(16, -6)
      ..lineTo(16, 6)
      ..lineTo(10, 1.5)
      ..quadraticBezierTo(9, 4, 6, 6)
      ..quadraticBezierTo(-4, 9, -12, 0)
      ..close();
    canvas.drawPath(fish, paint);
  }

  static void _yarn(Canvas canvas, Paint paint) {
    canvas.drawCircle(Offset.zero, 9, paint);
  }

  /// Étoile pleine (remplace le croissant de lune, lu comme un petit arc).
  static void _moon(Canvas canvas, Paint paint) {
    final Path star = Path();
    for (int i = 0; i < 10; i++) {
      final double r = i.isEven ? 10 : 4.6;
      final double a = -math.pi / 2 + i * math.pi / 5;
      final Offset o = Offset(r * math.cos(a), r * math.sin(a));
      i == 0 ? star.moveTo(o.dx, o.dy) : star.lineTo(o.dx, o.dy);
    }
    canvas.drawPath(star..close(), paint);
  }

  static void _carrot(Canvas canvas, Paint paint) {
    canvas.drawPath(
      Path()
        ..moveTo(0, 12)
        ..lineTo(-5, -8)
        ..lineTo(-7, -15)
        ..lineTo(-1.5, -11.5)
        ..lineTo(0, -17)
        ..lineTo(1.5, -11.5)
        ..lineTo(7, -15)
        ..lineTo(5, -8)
        ..close(),
      paint,
    );
  }

  static void _feather(Canvas canvas, Paint paint) {
    final Path p = Path()
      ..moveTo(0, -13)
      ..quadraticBezierTo(9, -4, 7, 6)
      ..quadraticBezierTo(4, 12, 0, 14)
      ..quadraticBezierTo(-4, 12, -7, 6)
      ..quadraticBezierTo(-9, -4, 0, -13)
      ..close();
    canvas.drawPath(p, paint);
  }

  static void _house(Canvas canvas, Paint paint) {
    final Path p = Path()
      ..moveTo(-11, 1)
      ..lineTo(0, -10)
      ..lineTo(11, 1)
      ..lineTo(8, 1)
      ..lineTo(8, 11)
      ..lineTo(-8, 11)
      ..lineTo(-8, 1)
      ..close();
    canvas.drawPath(p, paint);
  }

  static void _tree(Canvas canvas, Paint paint) {
    canvas.drawPath(
      Path()
        ..fillType = PathFillType.nonZero
        ..addOval(Rect.fromCircle(center: const Offset(0, -4), radius: 9))
        ..addRRect(RRect.fromRectAndRadius(
            Rect.fromCenter(center: const Offset(0, 9), width: 4, height: 9), const Radius.circular(2))),
      paint,
    );
  }

  @override
  void paint(Canvas canvas, Size size) {
    if (size.width <= 0 || size.height <= 0) return;
    if (base != null) {
      canvas.drawRect(Offset.zero & size, Paint()..color = base!);
    }
    if (opacity <= 0 || motifs.isEmpty) return;
    final Paint paint = Paint()
      ..color = color.withValues(alpha: opacity)
      ..style = PaintingStyle.fill
      ..isAntiAlias = true;
    final List<PawMotif> extras = motifs.where((m) => m != PawMotif.paw && m != PawMotif.heart).toList();
    final bool hearts = motifs.contains(PawMotif.heart);

    final int cols = (size.width / cell).ceil() + 1;
    final int rows = (size.height / cell).ceil() + 1;

    for (int r = -1; r <= rows; r++) {
      for (int c = -1; c <= cols; c++) {
        final int h = _hash(c, r);
        // Quinconce : une ligne sur deux décalée d'une demi-cellule.
        final double baseX = c * cell + (r.isEven ? 0.0 : cell / 2);
        final double dx = baseX + (((h & 0x0F) - 7.5) * 1.6);
        final double dy = r * cell + ((((h >> 4) & 0x0F) - 7.5) * 1.6);
        if (dx < -cell || dy < -cell || dx > size.width + cell) continue;
        final double scale = 0.68 + ((h >> 8) & 0x07) * 0.08; // 0,68 → 1,24
        final double angle = (((h >> 11) & 0x1F) / 32.0) * 2 * math.pi;
        // Choix du motif : ~50 % pattes, ~15 % cœurs, le reste = objets de
        // mon animal (à parts égales), sinon pattes.
        final int pick = (h >> 16) % 100;
        PawMotif m = PawMotif.paw;
        if (hearts && pick >= 50 && pick < 65) {
          m = PawMotif.heart;
        } else if (extras.isNotEmpty && pick >= 65) {
          m = extras[((h >> 20) & 0xFF) % extras.length];
        }
        canvas.save();
        canvas.translate(dx, dy);
        canvas.rotate(m == PawMotif.house || m == PawMotif.tree || m == PawMotif.carrot || m == PawMotif.leash
            ? (angle - math.pi) * 0.12
            : angle);
        canvas.scale(scale);
        switch (m) {
          case PawMotif.paw:
            _paw(canvas, paint);
            break;
          case PawMotif.heart:
            _heart(canvas, paint);
            break;
          case PawMotif.bone:
            _bone(canvas, paint);
            break;
          case PawMotif.ball:
            _ball(canvas, paint);
            break;
          case PawMotif.leash:
            _leash(canvas, paint);
            break;
          case PawMotif.fish:
            _fish(canvas, paint);
            break;
          case PawMotif.yarn:
            _yarn(canvas, paint);
            break;
          case PawMotif.moon:
            _moon(canvas, paint);
            break;
          case PawMotif.carrot:
            _carrot(canvas, paint);
            break;
          case PawMotif.feather:
            _feather(canvas, paint);
            break;
          case PawMotif.house:
            _house(canvas, paint);
            break;
          case PawMotif.tree:
            _tree(canvas, paint);
            break;
        }
        canvas.restore();
      }
    }
  }

  @override
  bool shouldRepaint(covariant PawPatternPainter oldDelegate) =>
      oldDelegate.color != color ||
      oldDelegate.opacity != opacity ||
      oldDelegate.cell != cell ||
      oldDelegate.base != base ||
      !_sameSet(oldDelegate.motifs, motifs);

  static bool _sameSet(Set<PawMotif> a, Set<PawMotif> b) =>
      a.length == b.length && a.containsAll(b);

  @override
  bool shouldRebuildSemantics(covariant PawPatternPainter oldDelegate) => false;
}
