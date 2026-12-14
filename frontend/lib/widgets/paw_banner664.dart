/// 664 — bannière HoPetSit, app ouverte : petite patte, titre court, UNE ligne utile, appui = le bon écran.
/// Une seule à la fois (la nouvelle remplace l'ancienne), glisser vers le haut pour fermer, 5 secondes.
library;

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart' show snackSurface663;

class PawBanner664 {
  PawBanner664._();

  static OverlayEntry? _entry;
  static const Duration life = Duration(seconds: 5);

  /// Affiche la bannière. Faux si aucun écran n'est prêt (l'appelant garde alors la notification du système).
  static bool show({
    required String title,
    required String body,
    required Color accent,
    required VoidCallback onTap,
  }) {
    final overlay = _overlay();
    if (overlay == null || !overlay.mounted) return false;
    dismiss();
    late final OverlayEntry entry;
    entry = OverlayEntry(
      builder: (_) => _PawBannerCard664(
        title: title,
        body: body,
        accent: accent,
        onTap: onTap,
        onClosed: () {
          if (identical(_entry, entry)) {
            _entry = null;
            entry.remove();
          }
        },
      ),
    );
    _entry = entry;
    try {
      overlay.insert(entry);
      WidgetsBinding.instance.ensureVisualUpdate();
      return true;
    } catch (_) {
      _entry = null;
      return false;
    }
  }

  static void dismiss() {
    final e = _entry;
    _entry = null;
    // Pas de test `mounted` : deux événements dans la même image laissaient deux bannières (la première, insérée mais
    // pas encore dessinée, n'était pas retirée).
    try {
      e?.remove();
    } catch (_) {/* déjà retirée */}
  }

  static OverlayState? _overlay() {
    try {
      final ctx = Get.overlayContext;
      if (ctx != null) return Overlay.maybeOf(ctx, rootOverlay: true) ?? Get.key.currentState?.overlay;
      return Get.key.currentState?.overlay;
    } catch (_) {
      return null;
    }
  }
}

class _PawBannerCard664 extends StatefulWidget {
  const _PawBannerCard664({
    required this.title,
    required this.body,
    required this.accent,
    required this.onTap,
    required this.onClosed,
  });

  final String title;
  final String body;
  final Color accent;
  final VoidCallback onTap;
  final VoidCallback onClosed;

  @override
  State<_PawBannerCard664> createState() => _PawBannerCardState664();
}

class _PawBannerCardState664 extends State<_PawBannerCard664> with SingleTickerProviderStateMixin {
  late final AnimationController _in = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 240),
    reverseDuration: const Duration(milliseconds: 160),
  )..forward();
  Timer? _timer;
  double _drag = 0;
  bool _closing = false;

  @override
  void initState() {
    super.initState();
    _timer = Timer(PawBanner664.life, _close);
  }

  @override
  void dispose() {
    _timer?.cancel();
    _in.dispose();
    super.dispose();
  }

  void _close() {
    if (_closing || !mounted) return;
    _closing = true;
    _timer?.cancel();
    _in.reverse().whenComplete(widget.onClosed);
  }

  void _tap() {
    if (_closing) return;
    _closing = true;
    _timer?.cancel();
    widget.onClosed();
    widget.onTap();
  }

  @override
  Widget build(BuildContext context) {
    final bool dark = Theme.of(context).brightness == Brightness.dark;
    final curved = CurvedAnimation(parent: _in, curve: Curves.easeOutCubic, reverseCurve: Curves.easeInCubic);
    return Positioned(
      top: 0,
      left: 0,
      right: 0,
      child: SafeArea(
        bottom: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(12, 8, 12, 0),
          child: Align(
            alignment: Alignment.topCenter,
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 520),
              child: FadeTransition(
                opacity: curved,
                child: SlideTransition(
                  position: Tween<Offset>(begin: const Offset(0, -0.5), end: Offset.zero).animate(curved),
                  child: Transform.translate(
                    offset: Offset(0, _drag),
                    child: Semantics(
                      container: true,
                      liveRegion: true,
                      button: true,
                      label: '${widget.title}. ${widget.body}',
                      excludeSemantics: true,
                      onTap: _tap,
                      child: GestureDetector(
                        key: const ValueKey<String>('paw_banner664'),
                        behavior: HitTestBehavior.opaque,
                        onTap: _tap,
                        onVerticalDragUpdate: (d) =>
                            setState(() => _drag = (_drag + d.delta.dy).clamp(-120.0, 0.0)),
                        onVerticalDragEnd: (d) {
                          if (_drag < -20 || (d.primaryVelocity ?? 0) < -250) {
                            _close();
                          } else {
                            setState(() => _drag = 0);
                          }
                        },
                        child: Material(
                          color: Colors.transparent,
                          child: Container(
                            constraints: const BoxConstraints(minHeight: 60),
                            padding: const EdgeInsets.fromLTRB(10, 9, 14, 9),
                            decoration: BoxDecoration(
                              color: dark ? const Color(0xFF210702) : snackSurface663(context),
                              borderRadius: BorderRadius.circular(18),
                              border: Border.all(color: widget.accent.withValues(alpha: dark ? 0.55 : 0.30)),
                              boxShadow: <BoxShadow>[
                                BoxShadow(
                                  color: dark ? const Color(0x668E2705) : const Color(0x268E2705),
                                  blurRadius: 22,
                                  offset: const Offset(0, 8),
                                ),
                              ],
                            ),
                            child: Row(
                              children: <Widget>[
                                // 666 — l'icône officielle (le chiot), comme sur
                                // le téléphone : on reconnaît HoPetSit tout de suite.
                                ClipRRect(
                                  borderRadius: BorderRadius.circular(11),
                                  child: Image.asset(
                                    'assets/brand/png/ic_launcher.png',
                                    width: 40,
                                    height: 40,
                                    cacheWidth: 132,
                                    fit: BoxFit.cover,
                                  ),
                                ),
                                const SizedBox(width: 11),
                                Expanded(
                                  child: Column(
                                    mainAxisSize: MainAxisSize.min,
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: <Widget>[
                                      Text(
                                        widget.title,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(
                                          fontSize: 15,
                                          height: 1.2,
                                          fontWeight: FontWeight.w700,
                                          color: AppColors.textPrimary(context),
                                        ),
                                      ),
                                      if (widget.body.isNotEmpty) ...<Widget>[
                                        const SizedBox(height: 2),
                                        Text(
                                          widget.body,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(
                                            fontSize: 13.5,
                                            height: 1.25,
                                            fontWeight: FontWeight.w500,
                                            color: AppColors.textSecondaryStrong(context),
                                          ),
                                        ),
                                      ],
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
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
