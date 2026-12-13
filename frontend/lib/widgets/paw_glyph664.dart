import 'package:flutter/material.dart';

/// 664 — LA patte des notifications : même dessin que la petite icône Android
/// (`res/drawable/ic_stat_notify.xml`), pour que la bannière de l'app, la liste des notifications et la barre
/// d'état d'Android montrent la même patte.
class PawGlyph664 extends StatelessWidget {
  const PawGlyph664({super.key, required this.color, this.size = 20});

  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) =>
      SizedBox(width: size, height: size, child: CustomPaint(painter: _PawPainter664(color)));
}

class _PawPainter664 extends CustomPainter {
  const _PawPainter664(this.color);
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 24, size.height / 24);
    final p = Paint()
      ..color = color
      ..isAntiAlias = true;
    // Coussinet (mêmes courbes que le pathData Android).
    final pad = Path()
      ..moveTo(12, 11.2)
      ..relativeCubicTo(-2.9, 0, -6.1, 3.3, -6.1, 6.2)
      ..relativeCubicTo(0, 1.7, 1.2, 2.6, 2.7, 2.6)
      ..relativeCubicTo(1.3, 0, 2.2, -0.7, 3.4, -0.7)
      ..relativeCubicTo(1.2, 0, 2.1, 0.7, 3.4, 0.7)
      ..relativeCubicTo(1.5, 0, 2.7, -0.9, 2.7, -2.6)
      ..cubicTo(18.1, 14.5, 14.9, 11.2, 12, 11.2)
      ..close();
    canvas.drawPath(pad, p);
    for (final (double cx, double cy, double rx, double ry) in const <(double, double, double, double)>[
      (5.2, 10.2, 1.8, 2.3),
      (9.3, 6.0, 1.9, 2.5),
      (14.7, 6.0, 1.9, 2.5),
      (18.8, 10.2, 1.8, 2.3),
    ]) {
      canvas.drawOval(Rect.fromCenter(center: Offset(cx, cy), width: rx * 2, height: ry * 2), p);
    }
  }

  @override
  bool shouldRepaint(_PawPainter664 old) => old.color != color;
}
