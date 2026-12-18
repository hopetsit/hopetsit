// v587 (25/09/2026, point 9) — Daniel : « les pop-ups de l'œil et du Direct
// sont gris et moches ». UN composant signature pour tous les messages courts
// de la PawMap (œil Tous / Amis seulement / Masqué, Direct activé / arrêté,
// pas de GPS, durée changée) : pastille flottante en verre blanc chaud, icône
// maison dans un disque à la couleur de l'état, texte court à l'encre chaude,
// fondu + léger rebond, 2 s. Et la confirmation d'arrêt du direct devient une
// petite feuille élégante (plus d'AlertDialog ni de snackbar gris).
// Même matière que la capsule (`pawSiteGlass`) et que le site
// (`website/src/components/StatusToast.tsx`). Zéro gris, mode sombre.

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/units657.dart';

import 'pawmap_direct667.dart' show PawStopDirectSheet667;
import 'pawmap_sheets.dart' show showPawMapSheet;

/// État annoncé par la pastille (fixe la couleur du disque et l'icône).
enum PawSignalKind { live, liveOff, friends, all, hidden, noGps, error, plush }

class PawSignalStyle {
  PawSignalStyle._();

  static const Color live = Color(0xFF078A3C); // vert direct
  static const Color friends = Color(0xFFFD729A); // rose amis
  static const Color all = Color(0xFF2B6AFD); // bleu tous
  static const Color ink = Color(0xFF210702); // encre « masqué »
  static const Color warn = Color(0xFFCF3A0B); // orange « pas de GPS »
  static const Color error = Color(0xFFE53715);
  static const Color plush = Color(0xFFE02F68); // 607 — framboise des peluches
  static const Color textInk = Color(0xFF42261F); // encre chaude
  static const Color textInkDark = Color(0xFFFFECDF);

  static Color colorOf(PawSignalKind k) => switch (k) {
        PawSignalKind.live => live,
        PawSignalKind.liveOff => ink,
        PawSignalKind.friends => friends,
        PawSignalKind.all => all,
        PawSignalKind.hidden => ink,
        PawSignalKind.noGps => warn,
        PawSignalKind.error => error,
        PawSignalKind.plush => plush,
      };

  /// Petit glyphe posé sur la maison (l'état se lit même sans couleur).
  static IconData badgeOf(PawSignalKind k) => switch (k) {
        PawSignalKind.live => Icons.podcasts_rounded,
        PawSignalKind.liveOff => Icons.pause_rounded,
        PawSignalKind.friends => Icons.favorite_rounded,
        PawSignalKind.all => Icons.visibility_rounded,
        PawSignalKind.hidden => Icons.visibility_off_rounded,
        PawSignalKind.noGps => Icons.gps_off_rounded,
        PawSignalKind.error => Icons.priority_high_rounded,
        PawSignalKind.plush => Icons.toys_rounded,
      };

  /// Verre blanc chaud (clair) / verre brun chaud (sombre).
  static BoxDecoration glass(bool dark) => BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: dark
              ? const [Color(0xF22D1F1B), Color(0xEB210702)]
              : const [Color(0xF5FDF6EE), Color(0xEBFFF6E4)],
        ),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(
          color: dark ? const Color(0x38FFE5D4) : const Color(0xF2FFFFFF),
        ),
        boxShadow: [
          BoxShadow(
            color: dark ? const Color(0x8C0C0604) : const Color(0x52A82E06),
            blurRadius: 22,
            spreadRadius: -6,
            offset: const Offset(0, 10),
          ),
        ],
      );
}

/// Disque à la couleur de l'état : maison blanche + petit glyphe.
class PawSignalHouse extends StatelessWidget {
  const PawSignalHouse({super.key, required this.kind, this.size = 30});

  final PawSignalKind kind;
  final double size;

  @override
  Widget build(BuildContext context) {
    final c = PawSignalStyle.colorOf(kind);
    final s = size.w;
    return SizedBox(
      width: s,
      height: s,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          Container(
            width: s,
            height: s,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                // Reflet chaud (jamais un mélange au blanc qui grise l'encre).
                colors: [
                  c == PawSignalStyle.ink
                      ? const Color(0xFF42261F)
                      : Color.lerp(c, const Color(0xFFFFE5D4), 0.18)!,
                  c,
                ],
              ),
              border: Border.all(color: Colors.white, width: 1.5),
            ),
            alignment: Alignment.center,
            child: Icon(Icons.home_rounded, size: s * 0.56, color: Colors.white),
          ),
          Positioned(
            right: -s * 0.12,
            bottom: -s * 0.12,
            child: Container(
              width: s * 0.5,
              height: s * 0.5,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: Colors.white,
                border: Border.all(color: c, width: 1.2),
              ),
              alignment: Alignment.center,
              child: Icon(PawSignalStyle.badgeOf(kind), size: s * 0.32, color: c),
            ),
          ),
        ],
      ),
    );
  }
}

/// La pastille elle-même (sans animation) : réutilisable dans un écran.
class PawSignalPill extends StatelessWidget {
  const PawSignalPill({super.key, required this.kind, required this.text, this.onTap});

  final PawSignalKind kind;
  final String text;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Semantics(
      liveRegion: true,
      label: text,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: Container(
          constraints: BoxConstraints(maxWidth: 340.w, minHeight: 44.h),
          padding: EdgeInsets.fromLTRB(7.w, 6.h, 16.w, 6.h),
          decoration: PawSignalStyle.glass(dark),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              PawSignalHouse(kind: kind),
              SizedBox(width: 10.w),
              Flexible(
                child: Text(
                  text,
                  // v587 — les phrases de visibilité tiennent sur 3 lignes à 320 px.
                  maxLines: 3,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 13.sp,
                    height: 1.25,
                    fontWeight: FontWeight.w700,
                    color: dark ? PawSignalStyle.textInkDark : PawSignalStyle.textInk,
                    decoration: TextDecoration.none,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Pastille animée : fondu + léger rebond à l'entrée, fondu à la sortie.
class PawSignalToast extends StatefulWidget {
  const PawSignalToast({
    super.key,
    required this.kind,
    required this.text,
    this.visibleFor = const Duration(seconds: 2),
    this.onDone,
    this.onTap,
  });

  final PawSignalKind kind;
  final String text;
  final Duration visibleFor;
  final VoidCallback? onDone;
  final VoidCallback? onTap;

  @override
  State<PawSignalToast> createState() => _PawSignalToastState();
}

class _PawSignalToastState extends State<PawSignalToast> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 320),
    reverseDuration: const Duration(milliseconds: 200),
  );
  Timer? _t;

  @override
  void initState() {
    super.initState();
    _c.forward();
    _t = Timer(widget.visibleFor, () async {
      if (!mounted) return;
      await _c.reverse();
      widget.onDone?.call();
    });
  }

  @override
  void dispose() {
    _t?.cancel();
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final fade = CurvedAnimation(parent: _c, curve: Curves.easeOut, reverseCurve: Curves.easeIn);
    final pop = Tween<double>(begin: 0.88, end: 1).animate(
      CurvedAnimation(parent: _c, curve: Curves.easeOutBack, reverseCurve: Curves.easeIn),
    );
    return FadeTransition(
      opacity: fade,
      child: ScaleTransition(
        scale: pop,
        child: PawSignalPill(kind: widget.kind, text: widget.text, onTap: widget.onTap),
      ),
    );
  }
}

/// Affiche la pastille au-dessus de tout (haut de l'écran, sous l'encoche).
/// Une nouvelle pastille remplace la précédente : jamais d'empilement.
class PawSignal {
  PawSignal._();

  static OverlayEntry? _entry;

  /// 607 (BOB : « aucune bannière +20 vue ») — une capture de peluche reste
  /// affichée 5 s et n'est jamais remplacée par une autre pastille pendant
  /// ce temps (l'autre attend son tour).
  static DateTime? _lockUntil;
  static const Duration plushVisibleFor = Duration(seconds: 5);

  /// 613 — la fête d'une peluche occupe le haut de l'écran : les autres
  /// pastilles attendent la fin (même règle que la pastille peluche).
  static void holdFor(Duration d) {
    hide();
    _lockUntil = DateTime.now().add(d);
  }

  static void show(BuildContext context, PawSignalKind kind, String text,
      {VoidCallback? onTap, Duration? visibleFor, bool afterLock = false}) {
    final overlay = Overlay.maybeOf(context, rootOverlay: true);
    if (overlay == null) return;
    final now = DateTime.now();
    final lock = _lockUntil;
    if (!afterLock && kind != PawSignalKind.plush && lock != null && now.isBefore(lock)) {
      Timer(lock.difference(now) + const Duration(milliseconds: 250), () {
        if (context.mounted) {
          show(context, kind, text, onTap: onTap, visibleFor: visibleFor, afterLock: true);
        }
      });
      return;
    }
    if (afterLock) _lockUntil = null;
    hide();
    final Duration shownFor =
        visibleFor ?? (kind == PawSignalKind.plush ? plushVisibleFor : const Duration(seconds: 2));
    if (kind == PawSignalKind.plush) {
      _lockUntil = now.add(shownFor);
      HapticFeedback.heavyImpact();
      Timer(const Duration(milliseconds: 180), HapticFeedback.mediumImpact);
    } else {
      HapticFeedback.selectionClick();
    }
    late final OverlayEntry entry;
    entry = OverlayEntry(
      builder: (ctx) => Positioned(
        left: 16.w,
        right: 16.w,
        top: MediaQuery.of(ctx).padding.top + 64.h,
        child: IgnorePointer(
          ignoring: onTap == null,
          child: Material(
            type: MaterialType.transparency,
            child: Center(
              child: PawSignalToast(
                key: const ValueKey<String>('pawmap_signal_toast'),
                kind: kind,
                text: text,
                onTap: onTap,
                visibleFor: shownFor,
                onDone: () {
                  if (_entry == entry) hide();
                },
              ),
            ),
          ),
        ),
      ),
    );
    _entry = entry;
    overlay.insert(entry);
  }

  static void hide() {
    final e = _entry;
    _entry = null;
    if (e != null && e.mounted) e.remove();
  }

  /// Pastille de l'œil (Tous / Amis seulement / Masqué).
  static void visibility(BuildContext context, String v, {VoidCallback? onTap}) {
    final kind = switch (v) {
      'friends' => PawSignalKind.friends,
      'hidden' => PawSignalKind.hidden,
      _ => PawSignalKind.all,
    };
    // v587 — la même phrase que le réglage (vis587_i18n) : ce que ça veut dire.
    final key = switch (v) {
      'friends' => 'vis587_friends_d',
      'hidden' => 'vis587_hidden_d',
      _ => 'vis587_all_d',
    };
    show(context, kind, Units657.text(key.tr), onTap: onTap);
  }
}

/// « Arrêter le direct ? » (MA balade). Renvoie true si la personne confirme.
/// 667 — même feuille que l'arrêt du direct d'une prestation.
Future<bool> showPawStopLiveSheet(BuildContext context) async {
  final r = await showPawMapSheet<bool>(context, const PawStopLiveSheet());
  return r == true;
}

class PawStopLiveSheet extends StatelessWidget {
  const PawStopLiveSheet({super.key});

  @override
  Widget build(BuildContext context) => KeyedSubtree(
        key: const ValueKey<String>('pawmap_stop_live_sheet'),
        child: PawStopDirectSheet667(name: 'pm605_live_my_walk'.tr),
      );
}
