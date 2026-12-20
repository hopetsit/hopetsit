// 670 (20/12/2026, pack « Chat complet V3 » de Daniel) — LE bandeau de l'app, en haut : Rex, une couleur par sens, un titre,
// un détail, une croix. Un seul composant pour CustomSnackbar (≈ 840 appels) et la bannière des notifications reçues app
// ouverte (PawBanner664). Vert = réussi ; rouge = échec ; orange = à corriger ; bleu = information ; rose = bonne nouvelle :
// mêmes sens pour les trois rôles.
//
// Réussite 3 s, information et bonne nouvelle 5 s. Échec et « à corriger » restent jusqu'à la croix, un glissement vers le
// haut, un changement de page ou un message plus récent. Un seul bandeau visible ; les autres attendent leur tour.
import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;

enum BannerKind670 { success, error, warning, info, news }

class BannerTone670 {
  const BannerTone670(this.tone, this.pale, this.bright, this.icon, this.seconds);
  final Color tone; // filet, pastille et action, en clair
  final Color pale; // fond, en clair
  final Color bright; // filet, pastille et action, en sombre
  final IconData icon;
  final int seconds; // 0 = reste affiché
}

const Map<BannerKind670, BannerTone670> bannerTones670 = <BannerKind670, BannerTone670>{
  BannerKind670.success: BannerTone670(Color(0xFF087538), Color(0xFFEDFFEE), Color(0xFF70E797), Icons.check_rounded, 3),
  BannerKind670.error: BannerTone670(Color(0xFFBC2622), Color(0xFFFFF0EB), Color(0xFFFF9686), Icons.priority_high_rounded, 0),
  BannerKind670.warning: BannerTone670(Color(0xFFA34306), Color(0xFFFFF1D8), Color(0xFFFFB860), Icons.priority_high_rounded, 0),
  BannerKind670.info: BannerTone670(Color(0xFF194CC1), Color(0xFFECF3FF), Color(0xFF91BEFF), Icons.chat_bubble_rounded, 5),
  BannerKind670.news: BannerTone670(Color(0xFFAF1254), Color(0xFFFFEAF2), Color(0xFFFF95BD), Icons.favorite_rounded, 5),
};

class BannerEvent670 {
  BannerEvent670({
    required this.kind,
    required this.title,
    this.body = '',
    this.actionLabel = '',
    this.onAction,
    this.onTap,
    this.cardKey,
    this.actionKey,
    Object? id,
  })  : id = id ?? '$kind|$title|$body',
        at = DateTime.now();

  final BannerKind670 kind;
  final String title;
  final String body;

  /// « Annuler », « Réessayer »… : bouton souligné ; le bandeau se ferme quand on le touche.
  final String actionLabel;
  final VoidCallback? onAction;

  /// Toucher la carte (notification reçue) : ouvre le bon écran.
  final VoidCallback? onTap;
  final Key? cardKey;
  final Key? actionKey;
  final Object id;
  final DateTime at;

  bool get sticky => bannerTones670[kind]!.seconds == 0;
}

/// Ce qu'on fait d'un nouveau message : le montrer tout de suite, le faire attendre, ou l'ignorer (déjà là). Pure, testée.
enum BannerMove670 { show, wait, skip }

BannerMove670 bannerMove670(BannerEvent670? shown, List<BannerEvent670> queue, BannerEvent670 next) {
  if (shown?.id == next.id || queue.any((BannerEvent670 e) => e.id == next.id)) return BannerMove670.skip;
  if (shown == null) return BannerMove670.show;
  // Deux notifications reçues de suite : la plus récente remplace l'autre (664), les deux sont dans la cloche.
  if (next.onTap != null && shown.onTap != null) return BannerMove670.show;
  // Un échec passe devant tout. Un message qui resterait affiché ne retient jamais ce qui arrive après lui (« envoyé »
  // remplace « envoi impossible »).
  if (next.kind == BannerKind670.error || shown.sticky) return BannerMove670.show;
  return BannerMove670.wait;
}

class HpsBanner670 {
  HpsBanner670._();

  static const int maxWaiting = 3;
  static const Duration stale = Duration(seconds: 12);
  static OverlayEntry? _entry;
  static BannerEvent670? _shown;
  static DateTime? _shownAt;
  static final List<BannerEvent670> _queue = <BannerEvent670>[];
  static final List<BannerEvent670> _pending = <BannerEvent670>[];

  /// 671 (ZOE) — le bandeau affiché est en train de se fermer : le même message a le droit de revenir.
  static bool _leaving = false;

  /// 671 — un message est-il visible, ou sur le point de l'être ? (un doublon n'est refusé que dans ce cas)
  static bool get busy671 => _pending.isNotEmpty || _queue.isNotEmpty || (_shown != null && !_leaving);

  static BannerEvent670? get shown => _shown;
  static int get waiting => _queue.length;

  /// Faux si aucun écran n'est prêt. Posé après la frame : appelable depuis un contrôleur, un `initState`, un `build`.
  static OverlayState? _from;
  static OverlayState? _host;

  static bool push(BannerEvent670 e, {BuildContext? context}) {
    if (context != null) _from = Overlay.maybeOf(context, rootOverlay: true);
    if (_overlay() == null && WidgetsBinding.instance.rootElement == null) return false;
    _pending.add(e);
    WidgetsBinding.instance.addPostFrameCallback((_) => _flush()); // rien en attente : sans effet
    try {
      WidgetsBinding.instance.ensureVisualUpdate();
    } catch (_) {/* pas d'image à demander */}
    return true;
  }

  static void _flush() {
    // Écran racine reconstruit depuis : ce qui était affiché n'existe plus, on ne l'attend pas.
    if (_host != null && !identical(_host, _overlay())) {
      _queue.clear();
      _detach();
    }
    final List<BannerEvent670> all = List<BannerEvent670>.of(_pending);
    _pending.clear();
    for (final BannerEvent670 e in all) {
      switch (bannerMove670(_leaving ? null : _shown, _queue, e)) {
        case BannerMove670.skip:
          break;
        case BannerMove670.wait:
          _queue.add(e);
          // Rafale : les plus anciens en attente cèdent la place.
          while (_queue.length > maxWaiting) {
            _queue.removeAt(0);
          }
        case BannerMove670.show:
          _show(e);
      }
    }
  }

  static void _show(BannerEvent670 e) {
    try {
      if (Get.isSnackbarOpen) Get.closeCurrentSnackbar();
    } catch (_) {/* jamais d'exception depuis un bandeau */}
    final OverlayState? overlay = _overlay();
    if (overlay == null || !overlay.mounted) return;
    _detach();
    late final OverlayEntry entry;
    entry = OverlayEntry(builder: (_) => BannerCard670(key: ObjectKey(e), event: e, onClosed: () => _closed(entry)));
    try {
      overlay.insert(entry);
    } catch (_) {
      return;
    }
    _leaving = false;
    _entry = entry;
    _host = overlay;
    _shown = e;
    _shownAt = DateTime.now();
    try {
      (e.kind == BannerKind670.error || e.kind == BannerKind670.warning) ? HapticFeedback.mediumImpact() : HapticFeedback.lightImpact();
    } catch (_) {/* pas de moteur haptique */}
  }

  static void _closed(OverlayEntry entry) {
    if (!identical(entry, _entry)) return;
    _detach();
    final DateTime now = DateTime.now();
    _queue.removeWhere((BannerEvent670 e) => now.difference(e.at) > stale);
    if (_queue.isNotEmpty) _show(_queue.removeAt(0));
  }

  static void _detach() {
    final OverlayEntry? e = _entry;
    _entry = null;
    _host = null;
    _shown = null;
    _shownAt = null;
    try {
      e?.remove();
    } catch (_) {/* déjà retiré */}
  }

  /// L'écran racine a été reconstruit (langue, session) : le bandeau a disparu avec lui, on ne l'attend plus.
  static void _gone(BannerEvent670 e) {
    if (!identical(_shown, e)) return;
    _entry = null;
    _host = null;
    _shown = null;
    _shownAt = null;
    _queue.clear();
  }

  /// Changement de page : un échec ne suit pas la personne sur l'écran suivant. Un message qui vient d'apparaître (affiché
  /// juste avant de fermer une page) reste.
  static void pageChanged() {
    final DateTime? at = _shownAt;
    if (_shown?.sticky == true && at != null && DateTime.now().difference(at) > const Duration(milliseconds: 1200)) {
      final OverlayEntry? e = _entry;
      if (e != null) _closed(e);
    }
  }

  /// 670 (ZOE) — l'action a fini par réussir : l'échec affiché n'est plus vrai.
  static void resolved() {
    final OverlayEntry? e = _entry;
    if (_shown?.kind == BannerKind670.error && e != null) _closed(e);
  }

  /// Déconnexion, changement de compte ou de rôle : plus aucun message de l'ancienne session.
  static void clear() {
    _pending.clear();
    _queue.clear();
    _detach();
  }

  static OverlayState? _overlay() {
    try {
      final BuildContext? ctx = Get.overlayContext;
      final OverlayState? o = ctx == null ? null : Overlay.maybeOf(ctx, rootOverlay: true);
      // Le premier ENCORE À L'ÉCRAN : l'écran racine a pu être reconstruit.
      for (final OverlayState? x in <OverlayState?>[o, Get.key.currentState?.overlay, _from]) {
        if (x != null && x.mounted) return x;
      }
      return null;
    } catch (_) {
      return null;
    }
  }
}

/// Posé sur le navigateur racine (main.dart).
class BannerObserver670 extends NavigatorObserver {
  @override
  void didPush(Route<dynamic> route, Route<dynamic>? previousRoute) {
    if (route is PageRoute) HpsBanner670.pageChanged();
  }

  @override
  void didPop(Route<dynamic> route, Route<dynamic>? previousRoute) {
    if (route is PageRoute) HpsBanner670.pageChanged();
  }
}

class BannerCard670 extends StatefulWidget {
  const BannerCard670({super.key, required this.event, required this.onClosed});
  final BannerEvent670 event;
  final VoidCallback onClosed;

  @override
  State<BannerCard670> createState() => _BannerCard670State();
}

class _BannerCard670State extends State<BannerCard670> with TickerProviderStateMixin, WidgetsBindingObserver {
  late final BannerTone670 _tone = bannerTones670[widget.event.kind]!;
  late final CurvedAnimation _curve = CurvedAnimation(parent: _in, curve: Curves.easeOutCubic, reverseCurve: Curves.easeInCubic);
  late final AnimationController _in = AnimationController(
      vsync: this, duration: const Duration(milliseconds: 200), reverseDuration: const Duration(milliseconds: 150));
  // Un bandeau avec un bouton (« Annuler ») laisse le temps de lire et de le toucher.
  late final AnimationController _life = AnimationController(
      vsync: this, duration: Duration(seconds: widget.event.onAction != null ? math.max(_tone.seconds, 6) : math.max(_tone.seconds, 1)));
  double _drag = 0;
  bool _closing = false;
  bool _ready = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    if (widget.event.sticky) GestureBinding.instance.pointerRouter.addGlobalRoute(_outside);
    _life.addStatusListener((AnimationStatus s) {
      if (s == AnimationStatus.completed) _close();
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_ready) return;
    _ready = true;
    if (MediaQuery.maybeDisableAnimationsOf(context) ?? false) {
      _in.value = 1;
    } else {
      _in.forward();
    }
    _run();
    // iOS ne lit pas une « zone vivante » : on annonce nous-mêmes, une fois.
    if (defaultTargetPlatform == TargetPlatform.iOS && (MediaQuery.maybeAccessibleNavigationOf(context) ?? false)) {
      unawaited(SemanticsService.sendAnnouncement(View.of(context), _spoken, Directionality.of(context),
          assertiveness: widget.event.kind == BannerKind670.error ? Assertiveness.assertive : Assertiveness.polite));
    }
  }

  String get _spoken => <String>[widget.event.title, widget.event.body].where((String s) => s.trim().isNotEmpty).join('. ');

  /// Le temps ne court pas : message qui reste, lecteur d'écran actif, app en arrière-plan.
  void _run() {
    if (!mounted || widget.event.sticky || _closing) return;
    if (MediaQuery.maybeAccessibleNavigationOf(context) ?? false) return;
    _life.forward();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (!mounted) return;
    state == AppLifecycleState.resumed ? _run() : _life.stop();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    if (widget.event.sticky) GestureBinding.instance.pointerRouter.removeGlobalRoute(_outside);
    HpsBanner670._gone(widget.event);
    _curve.dispose();
    _in.dispose();
    _life.dispose();
    super.dispose();
  }

  void _close() {
    if (_closing) return;
    _closing = true;
    if (identical(HpsBanner670.shown, widget.event)) HpsBanner670._leaving = true;
    _life.stop();
    _in.reverse().whenComplete(widget.onClosed);
  }

  /// 670 (ZOE) — un échec qui reste couvrait le bouton retour : un appui ailleurs, une fois le message lisible, le ferme.
  /// L'appui fait quand même ce qu'il devait faire.
  void _outside(PointerEvent e) {
    if (e is! PointerDownEvent || _closing || !mounted) return;
    if (DateTime.now().difference(widget.event.at) < const Duration(milliseconds: 1200)) return;
    final RenderObject? box = _cardKey.currentContext?.findRenderObject();
    if (box is! RenderBox || !box.hasSize) return;
    if (!(box.localToGlobal(Offset.zero) & box.size).contains(e.position)) _close();
  }

  final GlobalKey _cardKey = GlobalKey();

  void _act(VoidCallback f) {
    if (_closing) return;
    _closing = true;
    _life.stop();
    widget.onClosed();
    f();
  }

  @override
  Widget build(BuildContext context) {
    final BannerEvent670 e = widget.event;
    final bool dark = D667.dark(context);
    final Color line = dark ? _tone.bright : _tone.tone;
    final bool hasBody = e.body.trim().isNotEmpty && e.body.trim() != e.title.trim();
    const BorderRadius radius = BorderRadius.all(Radius.circular(20));
    Widget card = Material(
      key: e.cardKey ?? const ValueKey<String>('banner670'),
      type: MaterialType.transparency,
      child: Container(
        decoration: BoxDecoration(
          borderRadius: radius,
          color: dark ? const Color(0xFF401F17) : _tone.pale,
          boxShadow: <BoxShadow>[BoxShadow(color: dark ? const Color(0x668E2705) : const Color(0x33783502), blurRadius: 22, offset: const Offset(0, 8))],
        ),
        foregroundDecoration: dark ? BoxDecoration(borderRadius: radius, border: Border.all(color: line.withValues(alpha: 0.55))) : null,
        clipBehavior: Clip.antiAlias,
        child: Stack(children: <Widget>[
          PositionedDirectional(start: 0, top: 0, bottom: 0, width: 5, child: ColoredBox(color: line)),
          Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(14, 10, 2, 10),
            child: Row(crossAxisAlignment: CrossAxisAlignment.center, children: <Widget>[
              ExcludeSemantics(child: RexBadge670(kind: e.kind)),
              const SizedBox(width: 12),
              Expanded(
                child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
                  Text(e.title, style: pop667(size: 16, color: D667.ink(context), height: 1.2)),
                  if (hasBody)
                    Padding(
                      padding: const EdgeInsets.only(top: 3),
                      child: Text(e.body, style: inter667(size: 14.5, weight: FontWeight.w500, color: D667.ink(context), height: 1.32)),
                    ),
                  if (e.onAction != null && e.actionLabel.isNotEmpty)
                    Semantics(
                      button: true,
                      child: InkWell(
                        key: e.actionKey ?? const ValueKey<String>('banner670_action'),
                        onTap: () => _act(e.onAction!),
                        child: Container(
                          constraints: const BoxConstraints(minHeight: 44, minWidth: 48),
                          alignment: AlignmentDirectional.centerStart,
                          child: Text(e.actionLabel,
                              style: inter667(size: 15.5, weight: FontWeight.w700, color: line, height: 1.2)
                                  .copyWith(decoration: TextDecoration.underline, decorationColor: line)),
                        ),
                      ),
                    ),
                ]),
              ),
              IconButton(
                key: const ValueKey<String>('banner670_close'),
                tooltip: MaterialLocalizations.of(context).closeButtonTooltip,
                constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                onPressed: _close,
                icon: Icon(Icons.close_rounded, size: 22, color: D667.ink(context)),
              ),
            ]),
          ),
        ]),
      ),
    );
    if (e.onTap != null) {
      card = Semantics(button: true, child: GestureDetector(behavior: HitTestBehavior.opaque, onTap: () => _act(e.onTap!), child: card));
    }
    return Positioned(
      top: 0,
      left: 0,
      right: 0,
      child: SafeArea(
        bottom: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 8, 14, 0),
          child: Align(
            alignment: Alignment.topCenter,
            child: ConstrainedBox(
              constraints: BoxConstraints(maxWidth: 520, maxHeight: MediaQuery.sizeOf(context).height * 0.6),
              child: SlideTransition(
                position: Tween<Offset>(begin: const Offset(0, -1.4), end: Offset.zero).animate(_curve),
                child: Transform.translate(
                  offset: Offset(0, _drag),
                  child: Semantics(
                    container: true,
                    liveRegion: true,
                    // Un doigt posé dessus arrête le temps.
                    child: Listener(
                      onPointerDown: (_) => _life.stop(),
                      onPointerUp: (_) => _run(),
                      onPointerCancel: (_) => _run(),
                      child: GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onVerticalDragUpdate: (DragUpdateDetails d) => setState(() => _drag = math.min(0, _drag + d.delta.dy)),
                        onVerticalDragEnd: (DragEndDetails d) =>
                            _drag < -24 || (d.primaryVelocity ?? 0) < -260 ? _close() : setState(() => _drag = 0),
                        child: SingleChildScrollView(key: _cardKey, physics: const NeverScrollableScrollPhysics(), child: card),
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

/// Rex et sa pastille (✓, !, bulle, cœur) : le sens se lit aussi sans la couleur.
class RexBadge670 extends StatelessWidget {
  const RexBadge670({super.key, required this.kind, this.size = 54, this.badge = true});
  final BannerKind670 kind;
  final double size;
  final bool badge;

  @override
  Widget build(BuildContext context) {
    final bool dark = D667.dark(context);
    final BannerTone670 t = bannerTones670[kind]!;
    return SizedBox(
      width: size + (badge ? 5 : 0),
      height: size + (badge ? 2 : 0),
      child: Stack(children: <Widget>[
        Container(
          width: size,
          height: size,
          padding: dark ? const EdgeInsets.all(3) : EdgeInsets.zero,
          decoration: dark ? const BoxDecoration(color: Color(0xFFFFF5EE), shape: BoxShape.circle) : null,
          child: Image.asset('assets/rex/notif/${kind.name}.png', fit: BoxFit.contain),
        ),
        if (badge)
          Positioned(
            right: 0,
            bottom: 0,
            child: Container(
              width: 22,
              height: 22,
              decoration: BoxDecoration(color: t.tone, shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 2)),
              child: Icon(t.icon, size: kind == BannerKind670.info || kind == BannerKind670.news ? 11 : 14, color: Colors.white),
            ),
          ),
      ]),
    );
  }
}
