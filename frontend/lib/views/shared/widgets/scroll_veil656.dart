import 'package:flutter/material.dart';
import 'package:hopetsit/views/shared/widgets/status_bar_veil650.dart';

/// 656 (PAM, vu au simulateur le 06/12) — onglet Profil : en défilant, le
/// contenu passait sous l'heure du téléphone, sans fond. Même remède que sur
/// les accueils (650f) : le voile [StatusBarVeil650], invisible en haut de
/// page (l'en-tête coloré y est dessiné) et qui se pose dès que ça défile.
///
/// Ce widget écoute le défilement VERTICAL principal de [child] (les listes
/// horizontales et les défilements imbriqués sont ignorés) : l'écran n'a pas
/// besoin d'un ScrollController à lui.
class ScrollVeil656 extends StatefulWidget {
  const ScrollVeil656({super.key, required this.color, required this.child});

  /// Couleur du voile : le fond de la page.
  final Color color;
  final Widget child;

  @override
  State<ScrollVeil656> createState() => _ScrollVeil656State();
}

class _ScrollVeil656State extends State<ScrollVeil656> {
  final ValueNotifier<double> _scroll = ValueNotifier<double>(0);

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  bool _onScroll(ScrollNotification n) {
    if (n.depth == 0 && n.metrics.axis == Axis.vertical) {
      _scroll.value = n.metrics.pixels;
    }
    return false; // on ne bloque rien
  }

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: <Widget>[
        Positioned.fill(
          child: NotificationListener<ScrollNotification>(
            onNotification: _onScroll,
            child: widget.child,
          ),
        ),
        StatusBarVeil650(scroll: _scroll, color: widget.color),
      ],
    );
  }
}
