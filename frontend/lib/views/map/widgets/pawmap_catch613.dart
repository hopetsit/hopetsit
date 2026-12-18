// 613 (PAM, 06/10/2026) — LA FÊTE DE LA PELUCHE (PROCHAIN_BUILD_613 §1 + 4d).
//
// Alhama, 22:26 : john a attrapé le Chiot (serveur : 22:26:16,9) et n'a RIEN
// vu ; Cam, 25 s plus tard, a vu « +40 ». Mesuré : la seule trace d'une
// capture était une pastille de 5 s, posée même quand l'app est en arrière-
// plan / l'écran éteint (capture AUTOMATIQUE au GPS, téléphone en poche) —
// la minuterie la retire avant que l'on regarde. Et si la réponse se perdait,
// la demande suivante disait « Trop tard : quelqu'un l'a attrapée ».
//
// Désormais, à CHAQUE capture, sur CHAQUE profil :
//  · confettis aux couleurs de la peluche (~1,5 s, aucun si « Réduire les
//    animations »), une carte « +40 points · Chiot attrapé ! » qui part seule
//    (3,2 s), vibration, petit son « pop + étincelle » (généré, libre) ;
//  · RIEN ne bloque la carte : tout est sous IgnorePointer, la carte est en
//    haut, la fiche de suivi (en bas) n'est jamais couverte ;
//  · app en arrière-plan ou écran éteint au moment de la capture : la fête
//    est GARDÉE (mémoire + disque, 6 h) et jouée au retour dans l'app ;
//  · mode silencieux : iOS = catégorie « ambient » (coupée par l'interrupteur
//    silencieux), Android = flux des notifications (muet en silencieux /
//    vibreur). La vibration suit les réglages du téléphone.

import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;

import 'package:audioplayers/audioplayers.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/views/map/widgets/pawmap_plush607.dart';
import 'package:hopetsit/views/map/widgets/pawmap_plush667.dart';
import 'package:hopetsit/views/map/widgets/pawmap_signal.dart';
import 'package:hopetsit/services/app_log655.dart';

/// Couleurs des confettis par peluche (2 tons + or + framboise de la marque).
const Map<String, List<Color>> kPawCatchPalette613 = <String, List<Color>>{
  'teddy': [Color(0xFFF09300), Color(0xFFFFCA6C)],
  'bunny': [Color(0xFFFD729A), Color(0xFFFFCEDC)],
  'kitty': [Color(0xFFF09300), Color(0xFFFFD58A)],
  'puppy': [Color(0xFFF99E12), Color(0xFFFFD487)],
  'fox': [Color(0xFFE53715), Color(0xFFFFB83F)],
};
const Color _kGold = Color(0xFFFFB83F);
const Color _kRaspberry = Color(0xFFE02F68);

List<Color> pawCatchColors613(String type, {bool golden = false}) => <Color>[
      ...(kPawCatchPalette613[type] ?? kPawCatchPalette613['teddy']!),
      _kGold,
      golden ? const Color(0xFFFFD58A) : _kRaspberry,
    ];

/// Nom traduit de la peluche (« Chiot »).
String pawPlushName613(String type) =>
    'plush607_type_${kPawPlushTypes.contains(type) ? type : 'teddy'}'.tr;

/// Titre de la carte : « +40 points » (rien si les points sont inconnus).
String pawCatchTitle613(PawPlushWin w) {
  if (w.points <= 0) return '';
  // 618 (§A, Daniel 19/10 : « garder ×2, l'afficher ») — gain doublé par
  // Paw Premium : « +500 ×2 Premium = 1000 » au lieu de « +1000 » seul.
  if (w.premiumDoubled && w.points >= 2) {
    return 'catch618_points_x2'.trParams({'base': '${(w.points / 2).round()}', 'points': '${w.points}'});
  }
  return 'catch613_points'.trParams({'points': '${w.points}'});
}

/// Sous-titre : « Chiot attrapé ! » / « Peluche dorée · Chiot ! » / collection.
String pawCatchSubtitle613(PawPlushWin w) {
  final name = pawPlushName613(w.type);
  if (w.monthCollector) return 'catch618_month_collector'.trParams({'name': name}); // 618
  if (w.collector) return 'catch613_collector'.trParams({'name': name});
  if (w.golden) return 'catch613_golden'.trParams({'name': name});
  return 'catch613_caught'.trParams({'name': name});
}

/// La capture se fête-t-elle MAINTENANT (app au premier plan) ?
bool pawCatchCanShowNow613(AppLifecycleState? s) =>
    s == null || s == AppLifecycleState.resumed;

/// Stockage disque de la fête en attente (app tuée avant le retour).
const String kPawCatchPendingKey613 = 'catch613_pending';
const Duration kPawCatchPendingMaxAge613 = Duration(hours: 6);

Map<String, dynamic> pawCatchToJson613(PawPlushWin w, DateTime at) => <String, dynamic>{
      'points': w.points,
      'golden': w.golden,
      'collector': w.collector,
      'type': w.type,
      'already': w.already,
      'premiumDoubled': w.premiumDoubled, // 618
      'monthCollector': w.monthCollector, // 618
      'at': at.toIso8601String(),
    };

/// Relit une fête en attente ; null si absente, illisible ou trop vieille.
PawPlushWin? pawCatchFromJson613(dynamic j, {DateTime? now}) {
  if (j is! Map) return null;
  final at = DateTime.tryParse((j['at'] ?? '').toString());
  if (at == null) return null;
  if ((now ?? DateTime.now()).difference(at) > kPawCatchPendingMaxAge613) return null;
  return PawPlushWin(
    points: (j['points'] as num?)?.toInt() ?? 0,
    golden: j['golden'] == true,
    collector: j['collector'] == true,
    type: (j['type'] ?? 'teddy').toString(),
    already: j['already'] == true,
    premiumDoubled: j['premiumDoubled'] == true, // 618
    monthCollector: j['monthCollector'] == true, // 618
  );
}

/// Contexte audio : respecte le mode silencieux (voir en-tête).
final AudioContext kPawCatchAudioContext613 = AudioContext(
  iOS: AudioContextIOS(
    category: AVAudioSessionCategory.ambient,
    options: const {}, // 664 — « mixWithOthers » est interdit avec « ambient » (refusé par le module audio)
  ),
  android: const AudioContextAndroid(
    isSpeakerphoneOn: false,
    stayAwake: false,
    contentType: AndroidContentType.sonification,
    usageType: AndroidUsageType.notificationEvent,
    audioFocus: AndroidAudioFocus.none,
  ),
);

class PawCatchCelebration {
  PawCatchCelebration._();

  static OverlayEntry? _entry;
  static final List<PawPlushWin> _pending = <PawPlushWin>[];
  static _CatchLifecycle613? _observer;
  static AudioPlayer? _player;

  /// Tests : son et disque coupés.
  @visibleForTesting
  static bool silentForTests = false;
  @visibleForTesting
  static int pendingCountForTests() => _pending.length;
  @visibleForTesting
  static int shownCount = 0;

  /// 614 (BOB, capture Android 613 `17_planche_fete.png`) — la carte
  /// « +20 points · Ourson attrapé ! » se posait SUR la pilule « En balade ·
  /// 1,6 km · 1/2 attrapée ». La PawMap déclare ici sa zone LIBRE, en px
  /// écran, mesurée à chaque fête : `top` = bas réel de l'en-tête + pilules
  /// (+ marge), `left`/`right` = entre les deux rails. Hors carte : null →
  /// position d'origine (64 dp sous la barre d'état).
  static Rect? Function()? freeZone614;

  /// Point d'entrée : fête maintenant si l'app est visible, sinon la garde.
  static void deliver(BuildContext context, PawPlushWin win,
      {AppLifecycleState? lifecycle}) {
    _ensureObserver();
    final state = lifecycle ?? WidgetsBinding.instance.lifecycleState;
    if (!pawCatchCanShowNow613(state)) {
      _pending.add(win);
      _savePending();
      // 631 (PAM, vocal de Daniel 14 h 22) — téléphone verrouillé pendant la
      // balade : la peluche est attrapée sans regarder l'écran → vibration,
      // son et notification locale « Peluche attrapée ! » tout de suite ; la
      // fête habituelle rejoue au déverrouillage (`flushPending`).
      backgroundFeedback631(win);
      return;
    }
    show(context, win);
  }

  /// 631 — retour SANS écran. Remplaçable en test.
  static Future<void> Function(PawPlushWin win)? backgroundNotifierForTests;
  static int backgroundFeedbackCount631 = 0;

  static void backgroundFeedback631(PawPlushWin win) {
    backgroundFeedbackCount631++;
    final hook = backgroundNotifierForTests;
    if (hook != null) {
      unawaited(hook(win));
      return;
    }
    if (silentForTests) return;
    try {
      _haptics();
    } catch (_) {/* pas de vibreur */}
    unawaited(_sound());
    unawaited(_localNotification631(win));
  }

  static Future<void> _localNotification631(PawPlushWin win) async {
    try {
      final plugin = FlutterLocalNotificationsPlugin();
      final title = 'plush631_notif_title'.tr;
      final body = 'plush631_notif_body'.trParams({'points': '${win.points}'});
      const details = NotificationDetails(
        android: AndroidNotificationDetails(
          'hopetsit_plush_631',
          'HoPetSit — peluches',
          channelDescription: 'Peluche attrapée pendant une balade.',
          importance: Importance.high,
          priority: Priority.high,
          playSound: true,
          enableVibration: true,
        ),
        iOS: DarwinNotificationDetails(
          presentAlert: true,
          presentSound: true,
          presentBadge: false,
          threadIdentifier: 'plush631',
        ),
      );
      await plugin.show(
        631000 + (DateTime.now().millisecondsSinceEpoch % 1000),
        title,
        body,
        details,
        payload: 'hopetsit://pawpoints',
      );
    } catch (e) {
      debugPrint('[plush631] notification locale impossible : $e');
    }
  }

  /// Au retour dans l'app : joue les fêtes gardées (la plus récente, avec le
  /// total des points s'il y en a plusieurs).
  static void flushPending(BuildContext? context) {
    if (_pending.isEmpty) _loadPending();
    if (_pending.isEmpty) return;
    final ctx = context ?? Get.overlayContext;
    if (ctx == null) return;
    final last = _pending.last;
    final wins = List<PawPlushWin>.of(_pending); // 618
    final total = _pending.fold<int>(0, (s, w) => s + w.points);
    _pending.clear();
    _clearStored();
    show(
      ctx,
      PawPlushWin(
        points: total,
        golden: last.golden,
        collector: last.collector,
        type: last.type,
        already: last.already,
        // 618 — « ×2 Premium » seulement si TOUTES les fêtes gardées l'étaient.
        premiumDoubled: wins.every((w) => w.premiumDoubled),
        monthCollector: wins.any((w) => w.monthCollector),
      ),
    );
  }

  static void show(BuildContext context, PawPlushWin win) {
    final overlay = Overlay.maybeOf(context, rootOverlay: true);
    if (overlay == null) return;
    hide();
    // Jamais deux messages l'un sur l'autre : les pastilles attendent.
    PawSignal.holdFor(const Duration(milliseconds: 3600));
    shownCount++;
    final reduce = MediaQuery.maybeOf(context)?.disableAnimations ?? false;
    _haptics();
    _sound();
    late final OverlayEntry entry;
    entry = OverlayEntry(
      builder: (_) => PawCatchFx613(
        win: win,
        confetti: !reduce,
        onDone: () {
          if (_entry == entry) hide();
        },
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

  static void _haptics() {
    HapticFeedback.heavyImpact();
    Timer(const Duration(milliseconds: 140), HapticFeedback.lightImpact);
    Timer(const Duration(milliseconds: 280), HapticFeedback.lightImpact);
  }

  static Future<void> _sound() async {
    if (silentForTests) return;
    try {
      final p = _player ??= AudioPlayer();
      await p.setAudioContext(kPawCatchAudioContext613);
      await p.setVolume(0.7);
      await p.play(AssetSource('sounds/plush_pop613.m4a'));
    } catch (_) {/* pas de son : la fête reste visible */}
  }

  static void _ensureObserver() {
    if (_observer != null) return;
    _observer = _CatchLifecycle613();
    WidgetsBinding.instance.addObserver(_observer!);
  }

  static void _savePending() {
    if (silentForTests) return;
    try {
      GetStorage().write(kPawCatchPendingKey613,
          jsonEncode([for (final w in _pending) pawCatchToJson613(w, DateTime.now())]));
    } catch (_) {/* mémoire seule */}
  }

  static void _loadPending() {
    if (silentForTests) return;
    try {
      final raw = GetStorage().read(kPawCatchPendingKey613);
      if (raw is! String || raw.isEmpty) return;
      for (final j in (jsonDecode(raw) as List)) {
        final w = pawCatchFromJson613(j);
        if (w != null) _pending.add(w);
      }
      if (_pending.isEmpty) _clearStored();
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'pawmap_catch613', error: e, stack: st);
      _clearStored();
    }
  }

  static void _clearStored() {
    if (silentForTests) return;
    try {
      GetStorage().remove(kPawCatchPendingKey613);
    } catch (_) {}
  }
}

class _CatchLifecycle613 with WidgetsBindingObserver {
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state != AppLifecycleState.resumed) return;
    // Laisser l'écran se redessiner avant la fête.
    Timer(const Duration(milliseconds: 450), () => PawCatchCelebration.flushPending(null));
  }
}

/// Confettis + carte. Ne capte AUCUN toucher.
class PawCatchFx613 extends StatefulWidget {
  const PawCatchFx613({
    super.key,
    required this.win,
    this.confetti = true,
    this.onDone,
    this.cardFor = const Duration(milliseconds: 3200),
  });

  final PawPlushWin win;
  final bool confetti;
  final VoidCallback? onDone;
  final Duration cardFor;

  @override
  State<PawCatchFx613> createState() => _PawCatchFx613State();
}

class _PawCatchFx613State extends State<PawCatchFx613> with TickerProviderStateMixin {
  late final AnimationController _burst =
      AnimationController(vsync: this, duration: const Duration(milliseconds: 1500));
  late final AnimationController _card = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 380),
    reverseDuration: const Duration(milliseconds: 240),
  );
  Timer? _t;
  late final List<_Bit> _bits = _Bit.make(
      pawCatchColors613(widget.win.type, golden: widget.win.golden),
      seed: widget.win.type.hashCode ^ widget.win.points);

  @override
  void initState() {
    super.initState();
    if (widget.confetti) _burst.forward();
    _card.forward();
    _t = Timer(widget.cardFor, () async {
      if (!mounted) return;
      await _card.reverse();
      widget.onDone?.call();
    });
  }

  @override
  void dispose() {
    _t?.cancel();
    _burst.dispose();
    _card.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final box = pawCatchCardBox614(
      screen: MediaQuery.of(context).size,
      padTop: MediaQuery.of(context).padding.top,
      zone: PawCatchCelebration.freeZone614?.call(),
    );
    final top = box.top;
    final dark = Theme.of(context).brightness == Brightness.dark;
    final title = pawCatchTitle613(widget.win);
    final sub = pawCatchSubtitle613(widget.win);
    // 667 — « Réduire les animations » : la carte apparaît en fondu, sans rebond.
    final bool reduce = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final double hero = (132.w).clamp(110.0, 150.0).toDouble();
    final Color halo = widget.win.golden ? _kGold : _kRaspberry;
    return IgnorePointer(
      child: Material(
        type: MaterialType.transparency,
        child: Stack(
          children: [
            if (widget.confetti)
              Positioned.fill(
                child: AnimatedBuilder(
                  animation: _burst,
                  builder: (_, __) => CustomPaint(
                    painter: _ConfettiPainter(_bits, _burst.value,
                        origin: Offset(0.5, (top + 40.h) / MediaQuery.of(context).size.height)),
                  ),
                ),
              ),
            Positioned(
              left: box.left,
              right: box.right,
              top: top,
              child: Center(
                child: FadeTransition(
                  opacity: CurvedAnimation(parent: _card, curve: Curves.easeOut, reverseCurve: Curves.easeIn),
                  child: ScaleTransition(
                    scale: Tween<double>(begin: reduce ? 1 : 0.8, end: 1).animate(
                        CurvedAnimation(parent: _card, curve: Curves.elasticOut, reverseCurve: Curves.easeIn)),
                    child: Semantics(
                      liveRegion: true,
                      label: [title, sub].where((s) => s.isNotEmpty).join(' · '),
                      child: Container(
                        key: const ValueKey<String>('catch613_card'),
                        constraints: BoxConstraints(maxWidth: box.maxWidth),
                        padding: EdgeInsets.fromLTRB(16.w, 16.h, 16.w, 12.h),
                        // 667 — coins 26 : la pilule (999) faisait un ovale
                        // avec la peluche en grand.
                        decoration: PawSignalStyle.glass(dark).copyWith(
                          borderRadius: BorderRadius.circular(26),
                          border: Border.all(
                              color: widget.win.golden ? _kGold : _kRaspberry.withValues(alpha: 0.55),
                              width: widget.win.golden ? 2 : 1.4),
                        ),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            // 667 (Daniel 15/12) — la nouvelle peluche EN GRAND
                            // au centre de la carte, sur un halo fixe.
                            SizedBox(
                              key: const ValueKey<String>('catch667_hero'),
                              width: hero,
                              height: hero * 0.95,
                              child: Stack(
                                alignment: Alignment.center,
                                clipBehavior: Clip.none,
                                children: [
                                  Container(
                                    width: hero * 0.9,
                                    height: hero * 0.9,
                                    decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      gradient: RadialGradient(colors: [
                                        halo.withValues(alpha: dark ? 0.42 : 0.34),
                                        halo.withValues(alpha: 0),
                                      ]),
                                    ),
                                  ),
                                  ScaleTransition(
                                    scale: Tween<double>(begin: reduce ? 1 : 0.55, end: 1).animate(CurvedAnimation(
                                        parent: _card,
                                        curve: const Interval(0.15, 1, curve: Curves.elasticOut),
                                        reverseCurve: Curves.easeIn)),
                                    // l'image (marges transparentes comprises)
                                    // déborde un peu : la peluche elle-même
                                    // remplit le halo.
                                    // (remontée : les pattes ne touchent
                                    // jamais « +20 points »).
                                    child: Transform.translate(
                                      offset: Offset(0, -hero * 0.06),
                                      child: OverflowBox(
                                        maxWidth: hero * 1.15,
                                        maxHeight: hero * 1.15,
                                        child: PawPlushArt667(
                                          type: widget.win.type,
                                          golden: widget.win.golden,
                                          size: hero * 1.15,
                                        ),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            SizedBox(height: 2.h),
                            if (title.isNotEmpty)
                              // 618 — « +500 ×2 Premium = 1000 » tient
                              // entier : réduit plutôt que coupé.
                              FittedBox(
                                fit: BoxFit.scaleDown,
                                child: Text(title,
                                  maxLines: 1,
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    fontSize: 24.sp,
                                    height: 1.1,
                                    fontWeight: FontWeight.w900,
                                    color: widget.win.golden ? const Color(0xFFC57200) : _kRaspberry,
                                    decoration: TextDecoration.none,
                                  )),
                              ),
                            SizedBox(height: 2.h),
                            Text(sub,
                                maxLines: 3,
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  fontSize: 14.sp,
                                  height: 1.25,
                                  fontWeight: FontWeight.w700,
                                  color: dark ? PawSignalStyle.textInkDark : PawSignalStyle.textInk,
                                  decoration: TextDecoration.none,
                                )),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// 614 — zone libre de la PawMap à partir du bas MESURÉ de son haut d'écran
/// (en-tête + pilule « En balade » + bandeau des filtres) : 8 dp dessous,
/// entre les rails (mêmes marges que la pilule de suivi : 72 / 62 dp).
Rect? pawCatchZoneFromTop614(double chromeBottom, double screenWidth) {
  if (chromeBottom <= 0 || screenWidth <= 0) return null;
  final double top = chromeBottom + 8.h;
  return Rect.fromLTRB(72.w, top, screenWidth - 62.w, top + 1);
}

/// 614 — où poser la carte de fête : sous tout ce qui est en haut de la
/// PawMap (en-tête, pilule « En balade », bandeau des filtres) et entre les
/// rails, jamais par-dessus une info. Sans zone (hors carte) : comme en 613.
@visibleForTesting
({double top, double left, double right, double maxWidth}) pawCatchCardBox614({
  required Size screen,
  required double padTop,
  Rect? zone,
}) {
  final double defTop = padTop + 64.h;
  if (zone == null || zone.isEmpty || !zone.isFinite) {
    return (top: defTop, left: 16.w, right: 16.w, maxWidth: 340.w);
  }
  final double left = zone.left.clamp(0.0, screen.width / 2).toDouble();
  final double right = (screen.width - zone.right).clamp(0.0, screen.width / 2).toDouble();
  final double width = math.max(0.0, screen.width - left - right);
  return (
    top: math.max(defTop, zone.top),
    left: left,
    right: right,
    maxWidth: math.min(340.w, width),
  );
}

class _Bit {
  _Bit(this.angle, this.speed, this.color, this.size, this.spin, this.round);
  final double angle;
  final double speed;
  final Color color;
  final double size;
  final double spin;
  final bool round;

  static List<_Bit> make(List<Color> colors, {int seed = 7, int n = 64}) {
    final r = math.Random(seed);
    return List<_Bit>.generate(n, (i) {
      // Gerbe vers le haut et les côtés (−200° → 20°), retombe par gravité.
      final a = (-200 + r.nextDouble() * 220) * math.pi / 180;
      return _Bit(a, 260 + r.nextDouble() * 380, colors[i % colors.length],
          4 + r.nextDouble() * 5, (r.nextDouble() - 0.5) * 14, i % 3 == 0);
    });
  }
}

class _ConfettiPainter extends CustomPainter {
  _ConfettiPainter(this.bits, this.t, {required this.origin});
  final List<_Bit> bits;
  final double t; // 0..1 sur 1,5 s
  final Offset origin; // fraction de l'écran

  @override
  void paint(Canvas canvas, Size size) {
    if (t <= 0 || t >= 1) return;
    final o = Offset(origin.dx * size.width, origin.dy * size.height);
    final s = t * 1.5; // secondes
    final fade = t < 0.7 ? 1.0 : (1 - (t - 0.7) / 0.3);
    final p = Paint();
    for (final b in bits) {
      final x = o.dx + math.cos(b.angle) * b.speed * s * (1 - 0.35 * s);
      final y = o.dy + math.sin(b.angle) * b.speed * s * (1 - 0.35 * s) + 520 * s * s;
      p.color = b.color.withValues(alpha: fade.clamp(0.0, 1.0));
      canvas.save();
      canvas.translate(x, y);
      canvas.rotate(b.spin * s);
      if (b.round) {
        canvas.drawCircle(Offset.zero, b.size / 2, p);
      } else {
        canvas.drawRRect(
            RRect.fromRectAndRadius(
                Rect.fromCenter(center: Offset.zero, width: b.size, height: b.size * 0.55),
                const Radius.circular(1.2)),
            p);
      }
      canvas.restore();
    }
  }

  @override
  bool shouldRepaint(covariant _ConfettiPainter old) => old.t != t;
}
