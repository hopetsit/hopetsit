// 664 (tâche de Daniel, 13/12/2026) — « change le bouton Balade en direct » : design « Premium »
// (docs/design_handoff_bouton_balade_premium/), rond vert émeraude façon chronographe.
//
// CONSIGNE DE LA MAQUETTE : changer UNIQUEMENT l'apparence. Taille, place, zone de toucher, marges et logique
// (départ, arrêt, chrono) sont celles d'avant ; le cadran est peint en surimpression. La maquette est dessinée
// pour D = 76 : tout est multiplié par D / 76.
//
// Adaptations, et pourquoi :
//   · le flou du verre (BackdropFilter) n'est pas posé : au-dessus d'une carte qui bouge il coûte une relecture de
//     l'écran à chaque image (règle « carte fluide »). Le verre est déjà opaque à 75 %, la différence ne se voit pas ;
//   · couleurs : celles de la maquette, à l'identique. Daniel l'a renvoyée le 13/12 (« c'est lui ») : ses deux
//     gris-verts (secondes #A9B8AE, point hors ligne #7E8F86) sont donc une exception voulue à « aucun gris » ;
//   · dans la barre de la carte (rond de 38), les textes de la maquette feraient 4 points : le rond garde la patte et
//     le chronomètre (agrandis), et « En direct » se lit juste dessous.
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Coupe-circuit : `false` = dessin de la 639 / 640 (pastille violette et chien), intact.
class WalkPremium664 {
  WalkPremium664._();
  static const String _sw = String.fromEnvironment('WALK_PREMIUM_664', defaultValue: 'on');
  static bool enabled = _sw != 'off';

  /// Boucle de l'horloge : multiple de 1 · 1,2 · 1,6 · 3,4 · 6 s, elle reprend sans à-coup.
  static const int loopSeconds = 1224;

  static const Color gold = Color(0xFFE3C27E);
  static const Color goldLight = Color(0xFFF6E3B4);
  static const Color goldDeep = Color(0xFFC9A45C);
  static const Color goldNow = Color(0xFFFFF3D6);
  static const Color ivory = Color(0xFFF7F3EA);
  static const Color live = Color(0xFF6EE7A8);

  /// Maquette de Daniel, à l'identique (exception nommée dans zero_gris662_test).
  static const Color seconds = Color(0xFFA9B8AE);
  static const Color offline = Color(0xFF7E8F86);

  /// Plus Jakarta Sans 700 / 800, chiffres de même largeur (police embarquée : assets/fonts).
  static TextStyle jakarta(double size, FontWeight w, Color c, double spacing) => GoogleFonts.plusJakartaSans(
        fontSize: size,
        fontWeight: w,
        color: c,
        height: 1,
        letterSpacing: spacing,
        fontFeatures: const <ui.FontFeature>[ui.FontFeature.tabularFigures()],
      );
}

/// Le cadran et le rond (tout sauf les textes). Centré dans sa toile.
class WalkPremiumPainter664 extends CustomPainter {
  WalkPremiumPainter664({
    required this.diameter,
    required this.live,
    required this.moving,
    required this.second,
    required this.press,
    required this.life,
    required this.tick,
    this.compact = false,
    this.paw = true,
  }) : super(repaint: Listenable.merge(<Listenable>[press, life, tick]));

  /// Diamètre du ROND (76 dans la maquette), jamais du cadran.
  final double diameter;
  final bool live;
  final bool moving;

  /// Seconde en cours (0-59) ; null = pas encore de chrono (connexion).
  final int? second;
  final Animation<double> press;
  final Animation<double> life;

  /// 0 → 1 en 0,35 s à chaque nouvelle seconde (passage du trait à l'or).
  final Animation<double> tick;

  /// Barre de la carte : patte et chrono agrandis, le statut est écrit sous le rond.
  final bool compact;

  final bool paw;

  static const double _deg = math.pi / 180;

  @override
  void paint(Canvas canvas, Size size) {
    final double k = diameter / 76;
    final double t = moving ? life.value * WalkPremium664.loopSeconds : 0;
    canvas.save();
    canvas.translate(size.width / 2, size.height / 2);
    canvas.save();
    canvas.scale(k);
    if (live) _halo(canvas, t);
    _glass(canvas);
    _ticks(canvas);
    canvas.restore();
    canvas.scale(k * ui.lerpDouble(1, 0.96, Curves.easeOut.transform(press.value.clamp(0.0, 1.0)))!);
    _button(canvas, t, press.value.clamp(0.0, 1.0));
    canvas.restore();
  }

  /// 0 → 1 → 0 sur une période, en douceur (images clés 0 % / 50 % / 100 %).
  static double _wave(double periods) {
    final double f = periods - periods.floorToDouble();
    return Curves.easeInOut.transform(f < 0.5 ? f * 2 : 2 - f * 2);
  }

  void _halo(Canvas canvas, double t) {
    final double w = moving ? _wave(t / 3.4) : 0.5;
    final double r = 58 * ui.lerpDouble(0.96, 1.06, w)!;
    final double o = ui.lerpDouble(0.45, 0.9, w)!;
    canvas.drawCircle(
      Offset.zero,
      r,
      Paint()
        ..shader = ui.Gradient.radial(Offset.zero, r, <Color>[
          WalkPremium664.live.withValues(alpha: 0.45 * o),
          WalkPremium664.live.withValues(alpha: 0.20 * o),
          WalkPremium664.live.withValues(alpha: 0),
        ], const <double>[0, 0.78, 1]),
    );
  }

  static final Paint _glassPaint = Paint()
    ..shader = ui.Gradient.radial(const Offset(0, -15.6), 85.3, const <Color>[
      Color.fromRGBO(22, 48, 36, 0.78),
      Color.fromRGBO(8, 22, 15, 0.72),
    ]);

  static final Path _outside = Path()
    ..fillType = PathFillType.evenOdd
    ..addRect(Rect.fromCircle(center: Offset.zero, radius: 90))
    ..addOval(Rect.fromCircle(center: Offset.zero, radius: 52));

  void _glass(Canvas canvas) {
    // Comme en CSS : l'ombre portée ne passe jamais SOUS le verre (il est translucide, elle le noircirait).
    canvas.save();
    canvas.clipPath(_outside);
    canvas.drawCircle(const Offset(0, 8), 49,
        Paint()
          ..color = const Color.fromRGBO(8, 30, 20, 0.28)
          ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 8));
    canvas.drawCircle(const Offset(0, 2), 52,
        Paint()
          ..color = const Color.fromRGBO(8, 30, 20, 0.22)
          ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 2.5));
    canvas.restore();
    canvas.drawCircle(Offset.zero, 52, _glassPaint);
    canvas.drawCircle(Offset.zero, 52.5,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1
          ..color = WalkPremium664.gold.withValues(alpha: 0.35));
  }

  /// Couleur d'un trait du cadran. Pure, testée : 0 → seconde en cours = or, la seconde en cours = ivoire.
  @visibleForTesting
  static Color tickColor(int i, {required bool live, required int? second}) {
    if (live && second != null && i <= second) return i == second ? WalkPremium664.goldNow : WalkPremium664.gold;
    return i % 5 == 0 ? WalkPremium664.gold.withValues(alpha: 0.40) : Colors.white.withValues(alpha: 0.16);
  }

  void _ticks(Canvas canvas) {
    final int? s = second;
    final double f = Curves.ease.transform(tick.value.clamp(0.0, 1.0));
    final Paint p = Paint()
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;
    for (int i = 0; i < 60; i++) {
      final double a = (i * 6 - 90) * _deg;
      final bool major = i % 5 == 0;
      final bool now = live && i == s;
      Color c = tickColor(i, live: live, second: s);
      if (live && s != null && f < 1) {
        final int before = (s + 59) % 60;
        c = Color.lerp(tickColor(i, live: true, second: before), c, f)!;
      }
      final Offset from = Offset(math.cos(a), math.sin(a)) * (major ? 41.5 : 44);
      final Offset to = Offset(math.cos(a), math.sin(a)) * 48.5;
      if (now) {
        canvas.drawLine(from, to,
            Paint()
              ..strokeCap = StrokeCap.round
              ..strokeWidth = 4
              ..color = const Color.fromRGBO(255, 220, 150, 0.95).withValues(alpha: 0.8 * f)
              ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 2.5));
      }
      canvas.drawLine(from, to, p
        ..color = c
        ..strokeWidth = now ? 1.9 : (major ? 1.4 : 0.9));
    }
  }

  static final Path _disc = Path()..addOval(Rect.fromCircle(center: Offset.zero, radius: 38));
  static final Paint _facePaint = Paint()
    ..shader = ui.Gradient.radial(const Offset(-15.2, -28.88), 91.2, const <Color>[
      Color(0xFF2C6E4D),
      Color(0xFF133F2C),
      Color(0xFF081A12),
    ], const <double>[0, 0.42, 1]);

  void _button(Canvas canvas, double t, double pressed) {
    canvas.drawCircle(Offset(0, ui.lerpDouble(6, 3, pressed)!), ui.lerpDouble(34, 35, pressed)!,
        Paint()
          ..color = Color.fromRGBO(4, 14, 9, ui.lerpDouble(0.65, 0.6, pressed)!)
          ..maskFilter = MaskFilter.blur(BlurStyle.normal, ui.lerpDouble(7, 4, pressed)!));
    canvas.drawPath(_disc, _facePaint);
    canvas.save();
    canvas.clipPath(_disc);
    // Ombre intérieure du bas (0 −6 12), reflet d'un pixel en haut.
    canvas.drawPath(
      Path()
        ..fillType = PathFillType.evenOdd
        ..addRect(Rect.fromCircle(center: Offset.zero, radius: 70))
        ..addOval(Rect.fromCircle(center: Offset(0, ui.lerpDouble(-6, -4, pressed)!), radius: 38)),
      Paint()
        ..color = Color.fromRGBO(3, 10, 6, ui.lerpDouble(0.45, 0.5, pressed)!)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, ui.lerpDouble(6, 4, pressed)!),
    );
    canvas.drawPath(
      Path()
        ..fillType = PathFillType.evenOdd
        ..addRect(Rect.fromCircle(center: Offset.zero, radius: 40))
        ..addOval(Rect.fromCircle(center: const Offset(0, 1), radius: 38)),
      Paint()..color = Colors.white.withValues(alpha: ui.lerpDouble(0.22, 0.14, pressed)!),
    );
    // Reflet de verre.
    final Rect shine = Rect.fromLTWH(-25.08, -36, 50.16, 33.44);
    canvas.drawOval(
      shine,
      Paint()
        ..shader = ui.Gradient.linear(shine.topCenter, shine.bottomCenter,
            <Color>[Colors.white.withValues(alpha: 0.16), Colors.white.withValues(alpha: 0)]),
    );
    if (live && moving) _sweep(canvas, t);
    canvas.restore();
    canvas.drawCircle(Offset.zero, 38.5,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1
          ..color = WalkPremium664.gold.withValues(alpha: ui.lerpDouble(0.5, 0.6, pressed)!));
    if (paw) _medal(canvas, t);
  }

  /// Bande de lumière qui traverse le rond toutes les 6 s (elle passe pendant les 55 premiers %).
  void _sweep(Canvas canvas, double t) {
    final double f = (t / 6) - (t / 6).floorToDouble();
    if (f >= 0.55) return;
    const double w = 25.84;
    final double x = -38 + w / 2 + w * ui.lerpDouble(-1.6, 3.2, Curves.easeInOut.transform(f / 0.55))!;
    canvas.save();
    canvas.translate(x, 0);
    canvas.rotate(22 * _deg);
    canvas.drawRect(
      const Rect.fromLTWH(-w / 2, -57, w, 114),
      Paint()
        ..shader = ui.Gradient.linear(const Offset(-w / 2, 0), const Offset(w / 2, 0), <Color>[
          Colors.white.withValues(alpha: 0),
          Colors.white.withValues(alpha: 0.10),
          Colors.white.withValues(alpha: 0),
        ], const <double>[0, 0.5, 1]),
    );
    canvas.restore();
  }

  /// Patte de la maquette (viewBox 24), en un seul tracé.
  static final Path pawPath = _buildPaw();
  static Path _buildPaw() {
    final Path p = Path()
      ..fillType = PathFillType.nonZero
      ..moveTo(12, 11.2)
      ..relativeCubicTo(-3, 0, -5.6, 2.8, -5.6, 5.4)
      ..relativeCubicTo(0, 1.9, 1.4, 2.9, 3, 2.9)
      ..relativeCubicTo(1, 0, 1.7, -0.5, 2.6, -0.5)
      ..relativeCubicTo(0.9, 0, 1.6, 0.5, 2.6, 0.5)
      ..relativeCubicTo(1.6, 0, 3, -1, 3, -2.9)
      ..relativeCubicTo(0, -2.6, -2.6, -5.4, -5.6, -5.4)
      ..close();
    for (final (double x, double y, double ry, double a) in const <(double, double, double, double)>[
      (5.2, 9.6, 2.3, -18),
      (18.8, 9.6, 2.3, 18),
      (9, 5.4, 2.4, -8),
      (15, 5.4, 2.4, 8),
    ]) {
      final Matrix4 m = Matrix4.identity()
        ..translateByDouble(x, y, 0, 1)
        ..rotateZ(a * _deg);
      p.addPath(Path()..addOval(Rect.fromCenter(center: Offset.zero, width: 3.8, height: ry * 2)), Offset.zero,
          matrix4: m.storage);
    }
    return p;
  }

  void _medal(Canvas canvas, double t) {
    final double r = compact ? 13 : 10;
    canvas.save();
    canvas.translate(0, -16);
    canvas.drawCircle(const Offset(0, 3), r,
        Paint()
          ..color = const Color.fromRGBO(3, 10, 6, 0.35)
          ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 3));
    canvas.drawCircle(
      Offset.zero,
      r,
      Paint()
        ..shader = ui.Gradient.radial(Offset(-0.2 * r, -0.4 * r), r * 1.84, <Color>[
          WalkPremium664.goldLight.withValues(alpha: 0.18),
          WalkPremium664.gold.withValues(alpha: 0.05),
        ]),
    );
    canvas.drawCircle(Offset.zero, r - 0.5,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = compact ? 1.4 : 1
          ..color = WalkPremium664.gold.withValues(alpha: 0.55));
    // Petit rebond d'un point, 1,2 s.
    if (live && moving) canvas.translate(0, -_wave(t / 1.2) * (compact ? 1.6 : 1));
    canvas.scale(r * 1.2 / 24);
    canvas.translate(-12, -12.2);
    canvas.drawPath(
      pawPath,
      live
          ? (Paint()
            ..shader = ui.Gradient.linear(const Offset(12, 3), const Offset(12, 19.5),
                const <Color>[WalkPremium664.goldLight, WalkPremium664.goldDeep]))
          : (Paint()..color = WalkPremium664.gold.withValues(alpha: 0.55)),
    );
    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant WalkPremiumPainter664 old) =>
      old.diameter != diameter ||
      old.live != live ||
      old.moving != moving ||
      old.second != second ||
      old.compact != compact ||
      old.paw != paw ||
      old.press != press ||
      old.life != life ||
      old.tick != tick;
}

/// Point d'état (6 px maquette) : vert qui ondule en direct, fixe hors ligne.
class WalkDotPainter664 extends CustomPainter {
  WalkDotPainter664({required this.on, required this.moving, required this.life}) : super(repaint: life);
  final bool on;
  final bool moving;
  final Animation<double> life;

  @override
  void paint(Canvas canvas, Size size) {
    final Offset c = size.center(Offset.zero);
    final double r = size.width / 2;
    if (!on) {
      canvas.drawCircle(c, r, Paint()..color = WalkPremium664.offline);
      return;
    }
    canvas.drawCircle(c, r * 1.35,
        Paint()
          ..color = WalkPremium664.live.withValues(alpha: 0.85)
          ..maskFilter = MaskFilter.blur(BlurStyle.normal, r * 0.8));
    if (moving) {
      final double t = life.value * WalkPremium664.loopSeconds / 1.6;
      final double f = Curves.easeOutCubic.transform(t - t.floorToDouble());
      canvas.drawCircle(c, r * (1 + 1.6 * f), Paint()..color = WalkPremium664.live.withValues(alpha: 0.75 * (1 - f)));
    }
    canvas.drawCircle(c, r, Paint()..color = WalkPremium664.live);
  }

  @override
  bool shouldRepaint(covariant WalkDotPainter664 old) => old.on != on || old.moving != moving || old.life != life;
}

/// Le chronomètre MM:SS : minutes ivoire, deux-points dorés qui clignotent (1 s), secondes vert pâle.
/// [k] = diamètre du rond / 76. `seconds` null = « --:-- ».
class WalkChrono664 extends StatelessWidget {
  const WalkChrono664({
    super.key,
    required this.k,
    required this.elapsed,
    required this.moving,
    required this.life,
    this.fontSize = 17,
    this.minutesKey,
    this.secondsKey,
  });
  final double k;
  final Duration? elapsed;
  final bool moving;
  final Animation<double> life;
  final double fontSize;
  final Key? minutesKey;
  final Key? secondsKey;

  @override
  Widget build(BuildContext context) {
    final TextStyle st = WalkPremium664.jakarta(fontSize * k, FontWeight.w700, WalkPremium664.ivory, -0.6 * k).copyWith(
        shadows: <Shadow>[Shadow(color: const Color.fromRGBO(3, 10, 6, 0.4), offset: Offset(0, k), blurRadius: 4 * k)]);
    String two(int v) => v.toString().padLeft(2, '0');
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        Text(elapsed == null ? '--' : two(elapsed!.inMinutes), key: minutesKey, style: st),
        Padding(
          padding: EdgeInsets.symmetric(horizontal: 0.5 * k),
          child: RepaintBoundary(
            child: FadeTransition(
              opacity: _Blink664(life, moving),
              child: Text(':', style: st.copyWith(color: WalkPremium664.gold)),
            ),
          ),
        ),
        Text(elapsed == null ? '--' : two(elapsed!.inSeconds % 60),
            key: secondsKey, style: st.copyWith(color: WalkPremium664.seconds)),
      ],
    );
  }
}

/// 1 pendant une demi-seconde, 0,25 l'autre (maquette : `blink 1s steps(1)`).
class _Blink664 extends Animation<double> with AnimationWithParentMixin<double> {
  _Blink664(this.parent, this.moving);
  @override
  final Animation<double> parent;
  final bool moving;

  @override
  double get value {
    if (!moving) return 1;
    final double t = parent.value * WalkPremium664.loopSeconds;
    return (t - t.floorToDouble()) < 0.5 ? 1 : 0.25;
  }
}

/// Sous le rond de la barre de la carte : point d'état + texte, or sur vert nuit (mêmes couleurs que le rond).
class WalkStatusPill664 extends StatelessWidget {
  const WalkStatusPill664({super.key, required this.text, required this.on});
  final String text;
  final bool on;

  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: BoxDecoration(
          color: const Color(0xFF0B2318),
          borderRadius: BorderRadius.circular(7),
          border: Border.all(color: WalkPremium664.gold.withValues(alpha: 0.45), width: 0.8),
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 4.5, vertical: 2.2),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              CustomPaint(
                  size: const Size(4.5, 4.5),
                  painter: WalkDotPainter664(on: on, moving: false, life: const AlwaysStoppedAnimation<double>(0))),
              const SizedBox(width: 3),
              Text(text,
                  maxLines: 1,
                  softWrap: false,
                  style: WalkPremium664.jakarta(8.5, FontWeight.w800, WalkPremium664.gold, 0.1)),
            ],
          ),
        ),
      );
}
