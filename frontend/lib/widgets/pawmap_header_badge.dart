// v575 — Daniel : « la petite icône en haut à gauche de la PawMap : discrète et
// animée ». 666 (14/12/2026, identité officielle) : tuile au dégradé de la marque
// et le chiot officiel, qui salue trois fois à l'ouverture puis se pose. Son
// dessin n'est jamais déformé (petite rotation seulement).
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/paw_tab_bar.dart' show PawMapLogo;
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/utils/app_colors.dart';

class PawMapHeaderBadge extends StatefulWidget {
  const PawMapHeaderBadge({super.key, required this.size});

  /// Côté de la tuile, en points logiques.
  final double size;

  @override
  State<PawMapHeaderBadge> createState() => _PawMapHeaderBadgeState();
}

class _PawMapHeaderBadgeState extends State<PawMapHeaderBadge>
    with SingleTickerProviderStateMixin {
  late final AnimationController _loop = AnimationController(
    vsync: this,
    // v590 — handoff §3.5 : cycle de 3,8 s.
    duration: const Duration(milliseconds: 3800),
  );

  @override
  void initState() {
    super.initState();
    // 657 (raccord 11, ZOE) — le logo de l'en-tête de la PawMap sautait
    // SANS FIN (~60 images/s sur la carte sans aucun geste). Elle saute 3
    // fois (~11 s) à l'ouverture, puis se pose (valeur 0 = au repos).
    // PERF657=off : boucle d'avant.
    if (!Perf657.on) {
      _loop.repeat();
      return;
    }
    _loop.repeat(count: 3).whenCompleteOrCancel(() {
      if (mounted && !_loop.isAnimating) _loop.value = 0;
    });
  }

  @override
  void dispose() {
    _loop.dispose();
    super.dispose();
  }

  /// Deux balancements d'oreille à oreille (±7°) sur le premier tiers du cycle.
  static double _tilt(double t) =>
      t >= 0.36 ? 0 : 0.12 * math.sin(t / 0.36 * 4 * math.pi) * (1 - t / 0.36);

  @override
  Widget build(BuildContext context) {
    final double s = widget.size;
    final bool still = MediaQuery.maybeOf(context)?.disableAnimations ?? false;
    return Container(
      width: s,
      height: s,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(s * 0.30),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: <Color>[
            AppColors.brandLight,
            AppColors.brandMid,
            AppColors.brandDeep,
          ],
        ),
        boxShadow: <BoxShadow>[
          BoxShadow(
            color: const Color(0xFFE53715).withValues(alpha: 0.32),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: RepaintBoundary(
        child: AnimatedBuilder(
          animation: _loop,
          builder: (BuildContext context, Widget? _) {
            final double t = still ? 0 : _loop.value;
            return Center(
              child: Transform.rotate(
                angle: _tilt(t),
                alignment: const Alignment(0, 0.7),
                child: PawMapLogo(size: s * 0.78),
              ),
            );
          },
        ),
      ),
    );
  }
}
