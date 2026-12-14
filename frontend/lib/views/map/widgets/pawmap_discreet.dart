// v586 (25/09/2026) — la PawMap « très discrète et dégagée, en gardant toutes
// les options » (plan validé par Daniel). Widgets PURS, l'écran fournit les
// rappels :
//
//   · [PawMapOptionsHandle]   — la POIGNÉE « Options » : seule chose posée en
//     bas de la carte au repos (la feuille est rangée). Pilule blanc chaud,
//     empreinte de patte à la couleur du rôle + chevron vers le haut ; appui
//     ou glissement vers le haut = la feuille COMPLÈTE.
//   · [PawCapsuleEyeButton]   — l'ŒIL de la capsule droite : Tous (œil) ·
//     Amis seulement (œil + cœur) · Masqué (œil barré).
//   · [PawCapsuleRoleAction]  — l'action du rôle sous la capsule : Publier
//     (propriétaire, mégaphone rouge) ou Direct (gardien / promeneur : noir =
//     arrêté, vert qui respire = en direct).
//   · [PawMapSeeSection]      — point 7 : « Ce que je veux voir », une
//     pastille INDÉPENDANTE par famille (couper les lieux ne cache plus
//     jamais les personnes ni les amis).
//   · [kPawCapsuleSpecs]      — les textes de ces boutons, UNE source pour
//     l'appui long et « Comprendre la PawMap ».
//   · [pawMap586LaunchCount]  — compteur des ouvertures (libellés montrés aux
//     3 premières seulement).
import 'package:hopetsit/utils/app_colors.dart';
import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:get_storage/get_storage.dart';

import '../../../utils/pawmap_theme.dart';
import 'pawmap_walk_badge.dart' show pawFollowersLabel;
import '../../../widgets/paw_button_kit.dart' show pawRoleGradient;
import '../../../widgets/paw_icons.dart';
import '../../../widgets/paw_tab_bar.dart' show PawNavRole, PawTabBarPalette, kPawTabBarPalettes;
import 'pawmap_pins.dart';

/// Nombre d'ouvertures de la PawMap mémorisé sur l'appareil ; `bump` à
/// l'ouverture de l'écran. Les petits libellés (« Options », « Publier »,
/// « Direct ») s'affichent tant que ce nombre est ≤ 3.
const String kPawMap586LaunchKey = 'pawmap586_launches';

int pawMap586LaunchCount({bool bump = false}) {
  try {
    final box = GetStorage();
    var n = (box.read(kPawMap586LaunchKey) as num?)?.toInt() ?? 0;
    if (bump) {
      n += 1;
      box.write(kPawMap586LaunchKey, n);
    }
    return n;
  } catch (_) {
    return 1;
  }
}

/// Libellés visibles aux 3 premières ouvertures (fonction pure, testée).
bool pawMap586ShowLabels(int launches) => launches <= 3;

/// v587 (Daniel, 25/09 : « mets le bouton en haut à gauche pour les 3
/// profils ») — la pilule « ● Direct » est affichée pour le propriétaire, le
/// gardien et le promeneur (un propriétaire promène aussi son chien) ; pas
/// sans compte.
/// v590 — handoff §1 : chaque rôle ne voit que les prix de l'AUTRE côté du
/// marché. Propriétaire (ou visiteur) → tarifs des gardiens / promeneurs ;
/// gardien / promeneur → budgets des demandes des propriétaires, jamais les
/// tarifs des autres prestataires. Les marqueurs restent visibles pour tous.
bool pawMapShowsPriceBubble(String viewerRole, String targetRole) {
  final v = viewerRole.toLowerCase();
  final t = targetRole.toLowerCase();
  final bool viewerProvider = v == 'sitter' || v == 'walker';
  if (t == 'owner') return viewerProvider;
  if (t == 'sitter' || t == 'walker') return !viewerProvider;
  return false;
}

bool pawMapShowsDirectPill(String role) =>
    const <String>{'owner', 'sitter', 'walker'}.contains(role.trim().toLowerCase());

/// v587 — la capsule de droite est la MÊME pour les 3 profils (position, +,
/// −, satellite, membres, œil, flèche de repli) ; seul le propriétaire a en
/// plus le rond « Publier » en bas.
bool pawMapCapsuleHasPublish(String role) {
  final r = role.trim().toLowerCase();
  return r != 'sitter' && r != 'walker';
}

/// Une entrée d'explication (appui long, « Comprendre la PawMap »).
class PawCapsuleSpec {
  const PawCapsuleSpec({
    required this.id,
    required this.icon,
    required this.color,
    required this.labelKey,
    required this.helpKey,
  });

  final String id;
  final IconData icon;
  final Color color;
  final String labelKey;
  final String helpKey;

  String get label => labelKey.tr;
  String get help => helpKey.tr;
}

const List<PawCapsuleSpec> kPawCapsuleSpecs = <PawCapsuleSpec>[
  PawCapsuleSpec(
    id: 'handle',
    // v589 — la roue orange de l'en-tête remplace la languette du bas.
    icon: Icons.settings_rounded,
    color: PawMapLegend.owner,
    labelKey: 'pawmap586_handle_label',
    helpKey: 'pawmap589_help_options',
  ),
  // v589 — gardien / promeneur : les demandes autour.
  PawCapsuleSpec(
    id: 'requests',
    icon: Icons.assignment_rounded,
    color: PawMapLegend.walker,
    labelKey: 'pawmap589_requests',
    helpKey: 'pawmap589_requests_help',
  ),
  PawCapsuleSpec(
    id: 'publish',
    icon: Icons.campaign_rounded,
    color: PawMapLegend.owner,
    labelKey: 'pawmap586_publish_short',
    helpKey: 'pawmap586_publish_help',
  ),
  PawCapsuleSpec(
    id: 'direct',
    icon: Icons.podcasts_rounded,
    color: PawMapLegend.walker,
    labelKey: 'pawmap586_direct_short',
    helpKey: 'pawmap586_direct_help',
  ),
  PawCapsuleSpec(
    id: 'eye',
    icon: Icons.visibility_rounded,
    color: PawMapLegend.ink,
    labelKey: 'pawmap586_vis_btn',
    helpKey: 'pawmap586_vis_help',
  ),
  PawCapsuleSpec(
    id: 'see',
    icon: Icons.tune_rounded,
    color: PawMapLegend.friend,
    labelKey: 'pawmap586_see_title',
    helpKey: 'pawmap586_see_hint',
  ),
  PawCapsuleSpec(
    id: 'fade',
    icon: Icons.touch_app_rounded,
    color: PawMapLegend.sitter,
    labelKey: 'pawmap586_help_capsule',
    helpKey: 'pawmap586_help_fade',
  ),
];

PawCapsuleSpec? pawCapsuleSpecOf(String id) {
  for (final s in kPawCapsuleSpecs) {
    if (s.id == id) return s;
  }
  return null;
}

// ─── Point 5 : la carte s'efface quand on la manipule ────────────────────

/// Logique PURE de l'effacement au geste (testée) : un vrai déplacement du
/// doigt (> 12 px) ou un pincement sur la carte → `faded` ; 1 s après le
/// dernier doigt levé → retour. [restore] = le premier appui ailleurs.
/// `allowed` faux (placement au viseur, suivi en direct) → jamais effacé.
class PawChromeFade {
  PawChromeFade({this.returnAfter = const Duration(seconds: 1)});

  final Duration returnAfter;
  final RxBool faded = false.obs;
  Timer? _timer;
  int _pointers = 0;
  Offset? _downAt;

  void down(Offset at, {required bool allowed}) {
    _pointers++;
    _downAt ??= at;
    _timer?.cancel();
    if (_pointers > 1 && allowed) faded.value = true;
  }

  void move(Offset at, {required bool allowed}) {
    if (faded.value || !allowed) return;
    final start = _downAt;
    if (start != null && (at - start).distance > 12) faded.value = true;
  }

  void end() {
    _pointers = _pointers > 0 ? _pointers - 1 : 0;
    if (_pointers > 0) return;
    _downAt = null;
    if (!faded.value) return;
    _timer?.cancel();
    _timer = Timer(returnAfter, () {
      if (_pointers == 0) faded.value = false;
    });
  }

  /// v590 — handoff §7 : zoom par bouton → l'UI s'efface puis revient
  /// [hold] plus tard (650 ms).
  void pulse({Duration hold = const Duration(milliseconds: 650)}) {
    if (_pointers > 0) return;
    faded.value = true;
    _timer?.cancel();
    _timer = Timer(hold, () {
      if (_pointers == 0) faded.value = false;
    });
  }

  void restore() {
    if (!faded.value || _pointers > 0) return;
    _timer?.cancel();
    faded.value = false;
  }

  void dispose() => _timer?.cancel();
}

/// v587 (25/09) — « le direct ne marche pas, je vois suspendu » : le suivi
/// d'un ami se mettait EN PAUSE sur `onCameraMoveStarted`, que Google Maps
/// déclenche aussi pour des mouvements qui ne sont PAS un geste (appui sur un
/// rond : la carte se recentre dessus ; changement de marge ; animation plus
/// longue que la fenêtre de 800 ms). Seul un VRAI geste compte désormais :
/// un doigt qui glisse de plus de 12 px, ou deux doigts (pincer).
class PawMapDragWatch {
  int _pointers = 0;
  Offset? _downAt;
  bool _fired = false;
  bool _pinch = false;

  /// 610 (03/10) — Daniel : « En direct se met en pause quand je zoome ou
  /// dézoome ». Pincer = ZOOMER : le suivi continue (la caméra garde le
  /// nouveau zoom et recolle au point suivi). Seul un doigt qui fait glisser
  /// la carte la met en pause. Vrai pendant un pincement en cours.
  bool get pinching => _pinch;

  /// 610 — au moins un doigt est posé sur la carte.
  bool get active => _pointers > 0;

  /// 610 — un doigt a fait glisser la carte (> 12 px) pendant ce geste.
  bool get moved => _fired;

  /// Jamais vrai : poser un doigt n'est pas un geste ; un 2e doigt = pincer.
  bool down(Offset at) {
    _pointers++;
    _downAt ??= at;
    if (_pointers > 1) _pinch = true;
    return false;
  }

  /// Vrai la 1re fois qu'UN SEUL doigt glisse de plus de 12 px.
  bool move(Offset at) {
    if (_pinch) return false;
    final start = _downAt;
    return _fire(start != null && (at - start).distance > 12);
  }

  void end() {
    _pointers = _pointers > 0 ? _pointers - 1 : 0;
    if (_pointers == 0) {
      _downAt = null;
      _fired = false;
      _pinch = false;
    }
  }

  bool _fire(bool cond) {
    if (!cond || _fired) return false;
    _fired = true;
    return true;
  }
}

// ─── Poignée « Options » ──────────────────────────────────────────────────

class PawMapOptionsHandle extends StatefulWidget {
  const PawMapOptionsHandle({
    super.key,
    required this.roleColor,
    required this.showLabel,
    required this.onOpen,
  });

  final Color roleColor;

  /// Libellé « Options » visible (3 premières ouvertures) ; sinon icône
  /// seule, et un appui long l'affiche 2 s.
  final bool showLabel;
  final VoidCallback onOpen;

  @override
  State<PawMapOptionsHandle> createState() => _PawMapOptionsHandleState();
}

class _PawMapOptionsHandleState extends State<PawMapOptionsHandle> {
  bool _peekLabel = false;
  double _drag = 0;
  bool _pressed = false;

  void _revealLabel() {
    HapticFeedback.selectionClick();
    setState(() => _peekLabel = true);
    Future<void>.delayed(const Duration(seconds: 2), () {
      if (mounted) setState(() => _peekLabel = false);
    });
  }

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    final bool label = widget.showLabel || _peekLabel;
    final Color role = widget.roleColor;
    final Color surface =
        dark ? const Color(0xFF2D1F1B) : const Color(0xFFFFFAF1);
    return Semantics(
      button: true,
      label: 'pawmap586_handle_hint'.tr,
      child: Tooltip(
        message: 'pawmap586_handle_hint'.tr,
        child: GestureDetector(
          key: const ValueKey<String>('pawmap_options_handle'),
          behavior: HitTestBehavior.opaque,
          onTapDown: (_) => setState(() => _pressed = true),
          onTapCancel: () => setState(() => _pressed = false),
          onTap: () {
            setState(() => _pressed = false);
            HapticFeedback.selectionClick();
            widget.onOpen();
          },
          onLongPress: _revealLabel,
          onVerticalDragStart: (_) => _drag = 0,
          onVerticalDragUpdate: (d) => _drag += d.delta.dy,
          onVerticalDragEnd: (d) {
            // Vers le haut (un peu, ou avec de l'élan) = ouvrir.
            if (_drag < -8 || (d.primaryVelocity ?? 0) < -200) {
              HapticFeedback.selectionClick();
              widget.onOpen();
            }
            _drag = 0;
          },
          // Zone tactile ≥ 48 de haut, la pilule visible en fait 32.
          child: Padding(
            padding: EdgeInsets.symmetric(vertical: 8.h, horizontal: 10.w),
            child: AnimatedScale(
              scale: _pressed ? 0.96 : 1,
              duration: const Duration(milliseconds: 120),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 220),
                curve: Curves.easeOutCubic,
                height: 32.h,
                constraints: BoxConstraints(minWidth: label ? 120.w : 76.w),
                padding: EdgeInsets.symmetric(horizontal: 12.w),
                decoration: BoxDecoration(
                  color: surface,
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(
                      color: role.withValues(alpha: dark ? 0.55 : 0.35),
                      width: 1.2),
                  boxShadow: [
                    BoxShadow(
                      color: role.withValues(alpha: dark ? 0.40 : 0.22),
                      blurRadius: 14,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    PawIconWidget(
                      PawIcon.paw,
                      key: const ValueKey<String>('pawmap_handle_paw'),
                      size: 18.w,
                      color: role,
                      fill: role.withValues(alpha: 0.25),
                    ),
                    if (label) ...[
                      SizedBox(width: 6.w),
                      Flexible(
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Text(
                            'pawmap586_handle_label'.tr,
                            key: const ValueKey<String>('pawmap_handle_label'),
                            maxLines: 1,
                            style: PawMapTheme.font(
                              size: 13.sp,
                              weight: FontWeight.w800,
                              color: dark
                                  ? Color.lerp(role, Colors.white, 0.45)!
                                  : Color.lerp(role, Colors.black, 0.2)!,
                            ),
                          ),
                        ),
                      ),
                    ],
                    SizedBox(width: 4.w),
                    Icon(Icons.keyboard_arrow_up_rounded,
                        size: 20.sp, color: role),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

// ─── Œil (visibilité) ─────────────────────────────────────────────────────

class PawCapsuleEyeButton extends StatelessWidget {
  const PawCapsuleEyeButton({
    super.key,
    required this.state,
    required this.onTap,
    this.onLongPress,
    this.size = 42,
  });

  /// 'all' | 'friends' | 'hidden'.
  final String state;
  final VoidCallback onTap;
  final VoidCallback? onLongPress;
  final double size;

  // v587 — Daniel : « ces options doivent être claires » : titre + phrase.
  String get _label => switch (state) {
        'friends' => 'vis587_friends_t'.tr,
        'hidden' => 'vis587_hidden_t'.tr,
        _ => 'vis587_all_t'.tr,
      };
  String get _desc => switch (state) {
        'friends' => 'vis587_friends_d'.tr,
        'hidden' => 'vis587_hidden_d'.tr,
        _ => Units657.text('vis587_all_d'.tr),
      };

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    final Color ink = dark ? const Color(0xFFFFEDE1) : PawMapLegend.ink;
    final bool on = state != 'all';
    return Tooltip(
      message: '$_label — $_desc',
      child: Semantics(
        button: true,
        label: '${'pawmap586_vis_btn'.tr} : $_label. $_desc',
        child: GestureDetector(
          key: const ValueKey<String>('pawmap_eye'),
          behavior: HitTestBehavior.opaque,
          onTap: () {
            HapticFeedback.selectionClick();
            onTap();
          },
          onLongPress: onLongPress,
          child: SizedBox(
            width: size.w,
            height: size.w,
            child: Center(
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 180),
                width: (size - 10).w,
                height: (size - 10).w,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: state == 'hidden'
                      ? PawMapLegend.ink
                      : (state == 'friends'
                          ? PawMapLegend.friend.withValues(alpha: dark ? 0.24 : 0.14)
                          : Colors.transparent),
                  border: on
                      ? Border.all(
                          color: state == 'hidden'
                              ? PawMapLegend.gold.withValues(alpha: 0.8)
                              : PawMapLegend.friend.withValues(alpha: 0.6),
                          width: 1.2)
                      : null,
                ),
                child: Stack(
                  clipBehavior: Clip.none,
                  alignment: Alignment.center,
                  children: [
                    Icon(
                      state == 'hidden'
                          ? Icons.visibility_off_rounded
                          : Icons.visibility_rounded,
                      key: ValueKey<String>('pawmap_eye_$state'),
                      size: 20.sp,
                      color: state == 'hidden' ? Colors.white : ink,
                    ),
                    if (state == 'friends')
                      Positioned(
                        right: -3.w,
                        bottom: -3.w,
                        child: Container(
                          padding: EdgeInsets.all(1.5.w),
                          decoration: BoxDecoration(
                            color: dark ? const Color(0xFF2D1F1B) : Colors.white,
                            shape: BoxShape.circle,
                          ),
                          child: Icon(Icons.favorite_rounded,
                              size: 11.sp, color: PawMapLegend.friend),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

// ─── Action du rôle : Publier / Direct ────────────────────────────────────

/// v589 — `requests` : gardien / promeneur, « Demandes » autour (nombre).
enum PawRoleActionKind { publish, direct, requests }

class PawCapsuleRoleAction extends StatefulWidget {
  const PawCapsuleRoleAction({
    super.key,
    required this.kind,
    required this.live,
    required this.showLabel,
    required this.onTap,
    this.onLongPress,
    this.count = 0,
    this.color,
  });

  /// v589 — « Demandes » : nombre de demandes autour (pastille) et couleur du
  /// rôle du prestataire.
  final int count;
  final Color? color;

  final PawRoleActionKind kind;

  /// Direct seulement : vrai = partage en cours (vert qui respire).
  final bool live;
  final bool showLabel;
  final VoidCallback onTap;
  final VoidCallback? onLongPress;

  static const Color green = Color(0xFF078A3C);
  static const Color ink = Color(0xFF210702);

  @override
  State<PawCapsuleRoleAction> createState() => _PawCapsuleRoleActionState();
}

class _PawCapsuleRoleActionState extends State<PawCapsuleRoleAction>
    with SingleTickerProviderStateMixin {
  late final AnimationController _breath = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1600),
  );

  bool get _breathing =>
      widget.kind == PawRoleActionKind.direct && widget.live;

  @override
  void initState() {
    super.initState();
    _sync();
  }

  @override
  void didUpdateWidget(covariant PawCapsuleRoleAction old) {
    super.didUpdateWidget(old);
    _sync();
  }

  void _sync() {
    if (_breathing) {
      if (!_breath.isAnimating) _breath.repeat(reverse: true);
    } else if (_breath.isAnimating) {
      _breath.stop();
      _breath.value = 0;
    }
  }

  @override
  void dispose() {
    _breath.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final bool publish = widget.kind == PawRoleActionKind.publish;
    final bool requests = widget.kind == PawRoleActionKind.requests;
    final Color reqColor = widget.color ?? PawMapLegend.walker;
    final bool reduce = MediaQuery.maybeOf(context)?.disableAnimations ?? false;
    final String label = publish
        ? 'pawmap586_publish_short'.tr
        : (requests ? 'pawmap589_requests'.tr : 'pawmap586_direct_short'.tr);
    final Gradient gradient = publish
        ? pawRoleGradient(PawMapLegend.owner)
        : requests
            ? pawRoleGradient(reqColor)
            : (widget.live
            ? const LinearGradient(
                colors: [Color(0xFF09B950), PawCapsuleRoleAction.green],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              )
            : const LinearGradient(
                colors: [Color(0xFF40180B), PawCapsuleRoleAction.ink],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ));
    final Color glow = publish
        ? PawMapLegend.owner
        : requests
            ? reqColor
            : (widget.live ? PawCapsuleRoleAction.green : PawCapsuleRoleAction.ink);
    // L'état (arrêté / en direct) passe par `toggled` ; en direct, le
    // libellé le dit aussi.
    final String semantic = publish || !widget.live
        ? label
        : '$label · ${'pawmap_status_live'.tr}';
    return Semantics(
      button: true,
      toggled: publish ? null : widget.live,
      label: semantic,
      child: GestureDetector(
        key: ValueKey<String>(publish
            ? 'pawmap_action_publish'
            : requests
                ? 'pawmap_action_requests'
                : (widget.live ? 'pawmap_action_direct_on' : 'pawmap_action_direct_off')),
        behavior: HitTestBehavior.opaque,
        onTap: () {
          HapticFeedback.selectionClick();
          widget.onTap();
        },
        onLongPress: widget.onLongPress,
        child: Padding(
          padding: EdgeInsets.symmetric(vertical: 6.h),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              AnimatedBuilder(
                animation: _breath,
                builder: (ctx, child) {
                  final t = reduce ? 0.5 : _breath.value;
                  final bool lit = _breathing;
                  return Container(
                    width: 44.w,
                    height: 44.w,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: gradient,
                      border: Border.all(color: Colors.white, width: 2),
                      boxShadow: [
                        BoxShadow(
                          color: glow.withValues(
                              alpha: lit ? 0.35 + 0.35 * t : 0.28),
                          blurRadius: lit ? 10 + 10 * t : 10,
                          spreadRadius: lit ? 1 + 3 * t : 0,
                          offset: lit ? Offset.zero : const Offset(0, 4),
                        ),
                      ],
                    ),
                    child: child,
                  );
                },
                // v589 — Daniel : « améliorer ce mini haut-parleur qu'on
                // comprenne publier ». Le mégaphone porte un « + » (créer une
                // annonce), et « Publier » est TOUJOURS écrit dessous.
                child: publish
                    ? Stack(
                        clipBehavior: Clip.none,
                        alignment: Alignment.center,
                        children: [
                          Icon(Icons.campaign_rounded,
                              color: Colors.white, size: 22.sp),
                          Positioned(
                            right: -9.w,
                            top: -9.w,
                            child: Container(
                              width: 17.w,
                              height: 17.w,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                color: Colors.white,
                                border: Border.all(
                                    color: PawMapLegend.owner, width: 1.4),
                              ),
                              child: Icon(Icons.add_rounded,
                                  size: 13.sp, color: PawMapLegend.owner),
                            ),
                          ),
                        ],
                      )
                    : requests
                        ? Stack(
                            clipBehavior: Clip.none,
                            alignment: Alignment.center,
                            children: [
                              Icon(Icons.assignment_rounded,
                                  color: Colors.white, size: 21.sp),
                              if (widget.count > 0)
                                Positioned(
                                  right: -10.w,
                                  top: -10.w,
                                  child: Container(
                                    constraints: BoxConstraints(minWidth: 18.w),
                                    height: 18.w,
                                    padding: EdgeInsets.symmetric(horizontal: 4.w),
                                    alignment: Alignment.center,
                                    decoration: BoxDecoration(
                                      color: Colors.white,
                                      borderRadius: BorderRadius.circular(999),
                                      border: Border.all(color: reqColor, width: 1.4),
                                    ),
                                    child: Text(
                                      widget.count > 99 ? '99+' : '${widget.count}',
                                      style: TextStyle(
                                        color: reqColor,
                                        fontSize: 10.sp,
                                        fontWeight: FontWeight.w900,
                                      ),
                                    ),
                                  ),
                                ),
                            ],
                          )
                        : Icon(
                            Icons.podcasts_rounded,
                            color: Colors.white,
                            size: 22.sp,
                          ),
              ),
              if (widget.showLabel || publish || requests) ...[
                SizedBox(height: 3.h),
                SizedBox(
                  // v590 — barre de 50 dp : le libellé tient à l'intérieur.
                  width: 42,
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text(
                      label,
                      maxLines: 1,
                      style: PawMapTheme.font(
                        size: 9.5,
                        weight: FontWeight.w800,
                        color: PawMapTheme.toneOn(context, glow),
                      ),
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

// ─── Point 7 : « Ce que je veux voir » ────────────────────────────────────

/// Une famille de la carte : son id, sa couleur de légende, son icône.
class PawSeeFamily {
  const PawSeeFamily(this.id, this.labelKey, this.icon, this.color,
      {this.dark = false});

  final String id;
  final String labelKey;
  final IconData icon;
  final Color color;

  /// Pastille noire (PawSpots : noir et or).
  final bool dark;
}

const List<PawSeeFamily> kPawSeeFamilies = <PawSeeFamily>[
  PawSeeFamily('friends', 'pawmap586_see_friends', Icons.favorite_rounded, PawMapLegend.friend),
  PawSeeFamily('owners', 'pawmap586_see_owners', Icons.pets_rounded, PawMapLegend.owner),
  PawSeeFamily('sitters', 'pawmap586_see_sitters', Icons.home_rounded, PawMapLegend.sitter),
  PawSeeFamily('walkers', 'pawmap586_see_walkers', Icons.directions_walk_rounded, PawMapLegend.walker),
  PawSeeFamily('places', 'pawmap586_see_places', Icons.place_rounded, Color(0xFF123B9C)),
  PawSeeFamily('pawspots', 'pawmap586_see_pawspots', Icons.stars_rounded, PawMapLegend.gold, dark: true),
  PawSeeFamily('reports', 'pawmap586_see_reports', Icons.warning_amber_rounded, Color(0xFFE63131)),
  PawSeeFamily('requests', 'pawmap586_see_requests', Icons.campaign_rounded, PawMapLegend.owner),
];

class PawMapSeeSection extends StatelessWidget {
  const PawMapSeeSection({
    super.key,
    required this.on,
    required this.onToggle,
    required this.onAll,
    required this.onNone,
    this.counter,
    this.footer,
  });

  /// Familles affichées (ids de [kPawSeeFamilies]).
  final Set<String> on;
  final ValueChanged<String> onToggle;
  final VoidCallback onAll;
  final VoidCallback onNone;

  /// « N membres autour de toi » (cliquable), sous le titre.
  final Widget? counter;

  /// Réglages fins sous les pastilles (disponible aujourd'hui, types de
  /// lieux…).
  final Widget? footer;

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    final bool all = kPawSeeFamilies.every((f) => on.contains(f.id));
    final bool none = on.isEmpty;
    Widget shortcut(String key, String label, bool active, VoidCallback tap) =>
        Semantics(
          button: true,
          selected: active,
          label: label,
          child: GestureDetector(
            key: ValueKey<String>(key),
            behavior: HitTestBehavior.opaque,
            onTap: () {
              HapticFeedback.selectionClick();
              tap();
            },
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 180),
              constraints: BoxConstraints(minHeight: 34.h, minWidth: 44.w),
              padding: EdgeInsets.symmetric(horizontal: 12.w),
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: active
                    ? PawMapTheme.accent.withValues(alpha: dark ? 0.28 : 0.12)
                    : Colors.transparent,
                borderRadius: BorderRadius.circular(12.r),
                border: Border.all(
                    color: PawMapTheme.accent.withValues(alpha: active ? 0.7 : 0.3),
                    width: 1.2),
              ),
              child: Text(label,
                  style: PawMapTheme.font(
                      size: 12.sp,
                      weight: FontWeight.w800,
                      color: PawMapTheme.toneOn(context, PawMapTheme.accent))),
            ),
          ),
        );
    return Column(
      key: const ValueKey<String>('pawmap_see_section'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                'pawmap586_see_title'.tr,
                style: PawMapTheme.fontOn(context,
                    size: 15.sp, weight: FontWeight.w800),
              ),
            ),
            shortcut('see_all', 'pawmap586_see_all'.tr, all, onAll),
            SizedBox(width: 6.w),
            shortcut('see_none', 'pawmap586_see_none'.tr, none, onNone),
          ],
        ),
        if (counter != null) ...[SizedBox(height: 4.h), counter!],
        SizedBox(height: 10.h),
        // v589 — Daniel : « le menu paramètre, plus beau, réorganisé ».
        // Grille régulière de 2 colonnes, pastilles de même largeur et plus
        // basses (avant : des pastilles de largeurs inégales sur 4 lignes).
        LayoutBuilder(builder: (ctx, box) {
          final double w = (box.maxWidth - 8.w) / 2;
          return Wrap(
            spacing: 8.w,
            runSpacing: 8.h,
            children: [
              for (final f in kPawSeeFamilies)
                SizedBox(
                  width: w,
                  child: _SeePill(
                    family: f,
                    on: on.contains(f.id),
                    onTap: () => onToggle(f.id),
                  ),
                ),
            ],
          );
        }),
        SizedBox(height: 6.h),
        Text(
          'pawmap586_see_hint'.tr,
          style: PawMapTheme.fontOn(context,
              size: 11.sp,
              weight: FontWeight.w500,
              color: PawMapTheme.subOn(context)),
        ),
        if (footer != null) ...[SizedBox(height: 8.h), footer!],
      ],
    );
  }
}

class _SeePill extends StatelessWidget {
  const _SeePill({required this.family, required this.on, required this.onTap});

  final PawSeeFamily family;
  final bool on;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    final Color c = family.color;
    // Pastille allumée : dégradé de la famille (PawSpots : noir, icône or) ;
    // éteinte : contour à la couleur, fond teinté très pâle — jamais grise.
    final Gradient? g = !on
        ? null
        : (family.dark
            ? const LinearGradient(colors: [Color(0xFF40180B), PawMapLegend.ink])
            : pawRoleGradient(c));
    final Color fg = on
        ? (family.dark ? PawMapLegend.gold : Colors.white)
        : PawMapTheme.toneOn(context, family.dark ? PawMapLegend.ink : c);
    return Semantics(
      button: true,
      toggled: on,
      label: family.labelKey.tr,
      child: GestureDetector(
        key: ValueKey<String>('see_${family.id}'),
        behavior: HitTestBehavior.opaque,
        onTap: () {
          HapticFeedback.selectionClick();
          onTap();
        },
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          curve: Curves.easeOut,
          constraints: BoxConstraints(minHeight: 40.h),
          padding: EdgeInsets.fromLTRB(5.w, 4.h, 10.w, 4.h),
          decoration: BoxDecoration(
            gradient: g,
            color: on ? null : AppColors.softTint(c, dark ? 0.14 : 0.07),
            borderRadius: BorderRadius.circular(14.r),
            border: Border.all(
              color: on
                  ? Colors.white.withValues(alpha: 0.6)
                  : (family.dark ? PawMapLegend.ink : c).withValues(alpha: 0.4),
              width: 1.2,
            ),
            boxShadow: on
                ? [
                    BoxShadow(
                      color: (family.dark ? PawMapLegend.ink : c)
                          .withValues(alpha: 0.28),
                      blurRadius: 10,
                      offset: const Offset(0, 3),
                    ),
                  ]
                : null,
          ),
          child: Row(
            children: [
              Container(
                width: 28.w,
                height: 28.w,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: on
                      ? Colors.white.withValues(alpha: family.dark ? 0.12 : 0.22)
                      : AppColors.paleTint(c).withValues(alpha: 0.14),
                ),
                child: Icon(family.icon, size: 16.sp, color: fg),
              ),
              SizedBox(width: 6.w),
              Expanded(
                child: Text(
                  family.labelKey.tr,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: PawMapTheme.font(
                      size: 12.5.sp, weight: FontWeight.w800, color: fg),
                ),
              ),
              SizedBox(width: 4.w),
              AnimatedSwitcher(
                duration: const Duration(milliseconds: 160),
                child: Icon(
                  on ? Icons.check_rounded : Icons.add_rounded,
                  key: ValueKey<bool>(on),
                  size: 14.sp,
                  color: fg,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ─── v587 (point 1a) — pilule « ● Direct » en haut à gauche ──────────────

/// Libellé de la pilule : « Direct » (arrêté), « En direct » (< 1 min),
/// « En direct · 12 min », « Direct · pas de GPS » (partage lancé mais aucune
/// position réelle ne part). Pure, testée.
String pawDirectPillLabel({
  required bool live,
  required DateTime? startedAt,
  required DateTime now,
  bool noGps = false,
  bool elsewhere = false,
}) {
  // v589 — le direct tourne sur mon AUTRE téléphone.
  if (!live && elsewhere) return 'live589_pill_elsewhere'.tr;
  if (!live) return 'pawmap587_direct_off'.tr;
  if (noGps) return 'pawmap587_direct_no_gps'.tr;
  final min = startedAt == null ? 0 : now.difference(startedAt).inMinutes;
  if (min < 1) return 'pawmap587_direct_on_now'.tr;
  return 'pawmap587_direct_on'.trParams({'min': '$min'});
}

/// Gardien / promeneur : UN appui démarre ou arrête le direct. Noire (encre)
/// quand arrêté ; verte lumineuse qui respire en direct (fixe si « réduire
/// les animations ») ; orange si le partage tourne sans GPS.
class PawMapDirectPill extends StatefulWidget {
  const PawMapDirectPill({
    super.key,
    required this.live,
    required this.startedAt,
    required this.onTap,
    this.noGps = false,
    this.elsewhere = false,
    this.followers = 0,
    this.onFollowersTap,
    this.onLongPress,
    this.now,
    this.following = false,
    this.connecting = false,
  });

  /// 607 — Balade lancée mais PAS ENCORE confirmée par le serveur : on
  /// n'affiche pas « En balade » (il ne voit rien), on dit « connexion… ».
  final bool connecting;

  /// v589 — personnes qui suivent mon direct (œil + nombre sur la pilule).
  final int followers;

  /// 610 — appui sur « 👥 1 te suit » : QUI me suit (feuille « En direct »).
  final VoidCallback? onFollowersTap;

  /// v605 — je suis quelqu'un en direct : même état que le bouton Balade
  /// (violet seul ; pastille violette quand je partage aussi).
  final bool following;

  final bool live;
  final DateTime? startedAt;
  final bool noGps;
  /// v589 — en direct sur un autre de mes téléphones (vert, sans respiration).
  final bool elsewhere;
  final VoidCallback onTap;
  final VoidCallback? onLongPress;

  /// Tests : heure figée.
  final DateTime Function()? now;

  static const Color green = Color(0xFF078A3C);
  static const Color amber = Color(0xFFE28800);
  static const Color ink = Color(0xFF210702);

  @override
  State<PawMapDirectPill> createState() => _PawMapDirectPillState();
}

class _PawMapDirectPillState extends State<PawMapDirectPill>
    with SingleTickerProviderStateMixin {
  late final AnimationController _breath = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1600),
  );
  Timer? _minute;

  @override
  void initState() {
    super.initState();
    _sync();
  }

  @override
  void didUpdateWidget(covariant PawMapDirectPill old) {
    super.didUpdateWidget(old);
    _sync();
  }

  void _sync() {
    if (widget.live && !widget.noGps && !widget.connecting) {
      if (!_breath.isAnimating) _breath.repeat(reverse: true);
    } else if (_breath.isAnimating) {
      _breath.stop();
      _breath.value = 0;
    }
    // La durée affichée avance toute seule (une fois par minute suffit).
    if (widget.live) {
      _minute ??= Timer.periodic(const Duration(seconds: 20), (_) {
        if (mounted) setState(() {});
      });
    } else {
      _minute?.cancel();
      _minute = null;
    }
  }

  @override
  void dispose() {
    _minute?.cancel();
    _breath.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final bool reduce = MediaQuery.maybeOf(context)?.disableAnimations ?? false;
    final DateTime now = (widget.now ?? DateTime.now)();
    final String baseLabel = pawDirectPillLabel(
      live: widget.live,
      startedAt: widget.startedAt,
      now: now,
      noGps: widget.noGps,
      elsewhere: widget.elsewhere,
    );
    // v590 — handoff §3.4 : « Direct off » à l'arrêt, « En balade » en
    // direct (les cas « sans GPS » et « autre téléphone » gardent leur texte).
    final bool greenLook = widget.live || widget.elsewhere;
    final bool lit = widget.live && !widget.noGps && !widget.connecting;
    // La durée reste affichée : « En balade · 12 min ».
    final int dot = baseLabel.indexOf(' · ');
    final String label = widget.live && widget.connecting
        ? 'live607_connecting'.tr
        : lit
        ? 'pawmap590_on_walk'.tr +
            (dot > 0 ? baseLabel.substring(dot) : '')
        : (!greenLook
            ? (widget.following ? 'pm605_live_title'.tr : 'pawmap590_direct_off'.tr)
            : baseLabel);
    final Gradient gradient = !greenLook && widget.following
        ? const LinearGradient(
            colors: [Color(0xFFFE80A3), Color(0xFFC52259)],
            begin: Alignment(-0.17, -1),
            end: Alignment(0.17, 1),
          )
        : !greenLook
        ? const LinearGradient(
            colors: [Color(0xFF3C1609), Color(0xFF210702)],
            begin: Alignment(-0.17, -1),
            end: Alignment(0.17, 1),
          )
        : LinearGradient(
            colors: widget.noGps
                ? const [Color(0xFFFBA117), PawMapDirectPill.amber]
                : const [Color(0xFF1CBF5E), Color(0xFF077A38)],
            begin: const Alignment(-0.17, -1),
            end: const Alignment(0.17, 1),
          );
    return Semantics(
      button: true,
      toggled: widget.live,
      label: label,
      child: GestureDetector(
        key: ValueKey<String>(
            widget.live ? 'pawmap_direct_pill_on' : 'pawmap_direct_pill_off'),
        behavior: HitTestBehavior.opaque,
        onTap: () {
          HapticFeedback.selectionClick();
          widget.onTap();
        },
        onLongPress: widget.onLongPress,
        child: Container(
          height: 34,
          padding: const EdgeInsets.fromLTRB(11, 0, 5, 0),
          decoration: BoxDecoration(
            gradient: gradient,
            borderRadius: BorderRadius.circular(17),
            boxShadow: [
              // Contour blanc 2 px (box-shadow 0 0 0 2px #fff).
              const BoxShadow(color: Colors.white, spreadRadius: 2),
              BoxShadow(
                color: AppColors.shadow(0.28),
                blurRadius: 12,
                spreadRadius: -4,
                offset: const Offset(0, 6),
              ),
            ],
          ),
          foregroundDecoration: BoxDecoration(
            // Reflet intérieur en haut.
            borderRadius: BorderRadius.circular(17),
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.center,
              colors: [
                Colors.white.withValues(alpha: 0),
                Colors.white.withValues(alpha: 0),
              ],
            ),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              // Point : rouge à l'arrêt, blanc qui pulse (1,6 s) en direct.
              AnimatedBuilder(
                animation: _breath,
                builder: (ctx, _) {
                  final double t = reduce ? 0.5 : _breath.value;
                  return Container(
                    width: 9,
                    height: 9,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: greenLook || widget.following
                          ? Colors.white
                          : const Color(0xFFF5551A),
                      boxShadow: lit
                          ? [
                              BoxShadow(
                                color: Colors.white.withValues(alpha: 0.55 * (1 - t)),
                                spreadRadius: 1 + 5 * t,
                              ),
                            ]
                          : null,
                    ),
                  );
                },
              ),
              const SizedBox(width: 7),
              Flexible(
                child: Padding(
                  padding: EdgeInsets.only(
                      right: widget.live && widget.followers > 0 ? 6 : 7),
                  child: Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: GoogleFonts.poppins(
                      color: Colors.white,
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 0.1,
                    ),
                  ),
                ),
              ),
              // v605 — je suis quelqu'un ET je partage : pastille violette.
              if (greenLook && widget.following)
                Padding(
                  padding: const EdgeInsets.only(right: 6),
                  child: Container(
                    key: const ValueKey<String>('pawmap_direct_following_dot'),
                    width: 12,
                    height: 12,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: PawMapLegend.pawFollow,
                      border: Border.all(color: Colors.white, width: 2),
                    ),
                  ),
                ),
              // v590 — « 👥 3 te suivent » dans une puce blanche.
              if (widget.live && widget.followers > 0)
                GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: widget.onFollowersTap == null
                      ? null
                      : () {
                          HapticFeedback.selectionClick();
                          widget.onFollowersTap!();
                        },
                  child: Container(
                  key: const ValueKey<String>('pawmap_direct_followers'),
                  height: 24,
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  // 657 — icône du kit à la place de l'émoji.
                  child: Row(mainAxisSize: MainAxisSize.min, children: [
                    const Icon(Icons.group_rounded, size: 13, color: Color(0xFF077A38)),
                    const SizedBox(width: 3),
                    Text(
                      pawFollowersLabel(widget.followers),
                      style: GoogleFonts.poppins(
                        color: Color(0xFF077A38),
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ]),
                ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

// ─── v587 (point 3) — barres repliables ──────────────────────────────────

/// 607 (Daniel, 02/10) — couleurs du MENU (pilule du bas) pour un rôle :
/// orange-rouge propriétaire, bleu gardien, vert promeneur. Source unique :
/// `kPawTabBarPalettes`. Utilisé par les flèches des barres et les 4 boutons
/// ronds du haut de la PawMap.
PawTabBarPalette pawMenuPaletteFor(String role) {
  final r = role.toLowerCase();
  final nav = r == 'sitter'
      ? PawNavRole.sitter
      : r == 'walker'
          ? PawNavRole.walker
          : PawNavRole.owner;
  return kPawTabBarPalettes[nav] ?? kPawTabBarPalettes[PawNavRole.owner]!;
}

/// Petite flèche en verre teinté posée au bord INTÉRIEUR d'une barre (rail
/// gauche : bord droit ; capsule droite : bord gauche). Barre rangée : la
/// même pastille devient la LANGUETTE collée au bord de l'écran, flèche
/// inversée.
///
/// 643 (Daniel, 17/11 : « la flèche de la barre de droite doit s'ouvrir plus
/// facilement ») — la cible tactile passe de 30 × 48 à 48 × 56 au moins
/// ([hitWidth] × [hitHeight]), SANS déplacer la pastille : la cellule s'élargit
/// vers la carte (jamais vers la barre), la pastille reste dans sa case de
/// 30 × 48 collée à la barre. Un petit glissé horizontal sur la flèche bascule
/// aussi la barre (un doigt qui dérape n'est plus un appui perdu).
class PawBarCollapseTab extends StatelessWidget {
  const PawBarCollapseTab({
    super.key,
    required this.left,
    required this.collapsed,
    required this.tint,
    required this.onTap,
    this.role = 'owner',
  });

  /// Barre de GAUCHE (rail) ; sinon capsule de droite.
  final bool left;
  final bool collapsed;
  final Color tint;
  final VoidCallback onTap;

  /// 607 — rôle actif : la languette prend la couleur de SON menu.
  final String role;

  /// Case VISIBLE de la pastille (inchangée depuis la v587) : 30 × 48.
  static double get slotWidth => 30.w;
  static double get slotHeight => 48.h;

  /// 643 — cible tactile : 48 × 56 au moins, quel que soit l'écran.
  static double get hitWidth => math.max(48.0, 48.w);
  static double get hitHeight => math.max(56.0, 56.h);

  /// 643 — ce que la cible dépasse de la case visible, côté carte.
  static double get hitSlop => hitWidth - slotWidth;

  @override
  Widget build(BuildContext context) {
    // Flèche : vers le bord qui range la barre ; inversée une fois rangée.
    final bool pointsLeft = left ? !collapsed : collapsed;
    // 607 (Daniel, 02/10) — intérieur PLEIN à la couleur du menu du rôle
    // (même dégradé que la pilule du bas), contour blanc, flèche blanche ;
    // identique en clair et en sombre (le menu ne change pas non plus).
    final PawTabBarPalette menu = pawMenuPaletteFor(role);
    final BorderRadius radius = collapsed
        ? (left
            ? const BorderRadius.horizontal(right: Radius.circular(14))
            : const BorderRadius.horizontal(left: Radius.circular(14)))
        : BorderRadius.circular(14);
    return Semantics(
      button: true,
      label: collapsed ? 'pawmap587_bar_show'.tr : 'pawmap587_bar_hide'.tr,
      child: GestureDetector(
        key: ValueKey<String>(
            '${left ? 'pawmap_rail' : 'pawmap_capsule'}_${collapsed ? 'show' : 'hide'}'),
        behavior: HitTestBehavior.opaque,
        onTap: () {
          HapticFeedback.selectionClick();
          onTap();
        },
        // 643 — un doigt qui glisse un peu sur la flèche annulait l'appui :
        // un glissé horizontal bascule la barre lui aussi (une seule fois).
        onHorizontalDragEnd: (_) {
          HapticFeedback.selectionClick();
          onTap();
        },
        child: SizedBox(
          // 643 — cellule tactile 48 × 56 ; la case visible (30 × 48) reste
          // collée à la barre et centrée en hauteur : rien ne bouge à l'œil.
          width: hitWidth,
          height: hitHeight,
          child: Align(
           alignment: left ? Alignment.centerLeft : Alignment.centerRight,
           child: SizedBox(
          width: slotWidth,
          height: slotHeight,
          child: Align(
            alignment: collapsed
                ? (left ? Alignment.centerLeft : Alignment.centerRight)
                : Alignment.center,
            child: Container(
              width: collapsed ? 24.w : 22.w,
              height: collapsed ? 44.h : 36.h,
              key: const ValueKey<String>('pawmap_bar_tab_fill'),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [menu.top, menu.bottom],
                ),
                borderRadius: radius,
                border: Border.all(color: Colors.white, width: 1.6),
                boxShadow: [
                  BoxShadow(
                    color: menu.shadow,
                    blurRadius: 8,
                    offset: const Offset(0, 2),
                  ),
                ],
              ),
              child: Icon(
                pointsLeft
                    ? Icons.chevron_left_rounded
                    : Icons.chevron_right_rounded,
                size: 20.sp,
                color: Colors.white,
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

/// v587 (point 3) — une barre (rail gauche ou capsule droite) qui glisse hors
/// écran en 200 ms en laissant sa languette collée au bord. Seule une
/// translation est animée (ni mise en page ni redessin de la barre : elle
/// est isolée dans un `RepaintBoundary`) : fluide sur un Android d'entrée de
/// gamme.
class PawCollapsibleBar extends StatefulWidget {
  const PawCollapsibleBar({
    super.key,
    required this.left,
    required this.collapsed,
    required this.tint,
    required this.onToggle,
    required this.child,
    this.edgeGap = 12,
    this.tabBottom = 18,
    this.role = 'owner',
  });

  /// 607 — rôle actif (couleur du menu sur la languette).
  final String role;

  /// v589 — distance fixe entre le bas de la barre et sa flèche.
  final double tabBottom;

  final bool left;
  final bool collapsed;
  final Color tint;
  final VoidCallback onToggle;
  final Widget child;

  /// Distance entre la barre et le bord de l'écran (marge du parent).
  final double edgeGap;

  static const Duration duration = Duration(milliseconds: 200);

  /// 643 — la boîte de ce widget contient désormais la marge du bord
  /// ([edgeGap], côté écran) et le dépassement tactile de la flèche (côté
  /// carte). Rend le rectangle VISIBLE (barre + case de la flèche), celui que
  /// mesuraient les versions précédentes (obstacle des bulles, rond Balade).
  static Rect visualRect(Rect box, {required bool left, required double edgeGap}) {
    if (box.width <= edgeGap + PawBarCollapseTab.hitSlop) return box;
    return left
        ? Rect.fromLTRB(box.left + edgeGap, box.top,
            box.right - PawBarCollapseTab.hitSlop, box.bottom)
        : Rect.fromLTRB(box.left + PawBarCollapseTab.hitSlop, box.top,
            box.right - edgeGap, box.bottom);
  }

  @override
  State<PawCollapsibleBar> createState() => _PawCollapsibleBarState();
}

class _PawCollapsibleBarState extends State<PawCollapsibleBar> {
  final GlobalKey _barKey = GlobalKey();
  double _barWidth = 0;

  void _measure() {
    final box = _barKey.currentContext?.findRenderObject() as RenderBox?;
    final w = box != null && box.hasSize ? box.size.width : 0.0;
    if (w > 0 && (w - _barWidth).abs() > 0.5 && mounted) {
      setState(() => _barWidth = w);
    }
  }

  @override
  Widget build(BuildContext context) {
    WidgetsBinding.instance.addPostFrameCallback((_) => _measure());
    final Widget bar = RepaintBoundary(
      child: KeyedSubtree(key: _barKey, child: widget.child),
    );
    final Widget tab = PawBarCollapseTab(
      left: widget.left,
      collapsed: widget.collapsed,
      tint: widget.tint,
      onTap: widget.onToggle,
      role: widget.role,
    );
    final double shift = _barWidth + widget.edgeGap;
    // 643 — la flèche garde sa hauteur (centre à tabBottom + 24) : la cellule
    // tactile, plus haute que la case visible, descend d'autant.
    final double tabPad = math.max(
        0.0,
        widget.tabBottom -
            (PawBarCollapseTab.hitHeight - PawBarCollapseTab.slotHeight) / 2);
    // 643 — la marge du bord est DANS la boîte (hors translation) : rangée, la
    // languette glisse jusqu'au bord de l'écran et y reste touchable. Avant,
    // elle sortait de la boîte du parent (marge de 12) : seuls 18 px sur 30
    // répondaient, la moitié visible de la languette donnait sur la carte.
    return Padding(
      padding: EdgeInsets.only(
          left: widget.left ? widget.edgeGap : 0,
          right: widget.left ? 0 : widget.edgeGap),
      child: TweenAnimationBuilder<double>(
      tween: Tween<double>(end: widget.collapsed ? 1 : 0),
      duration: PawCollapsibleBar.duration,
      curve: Curves.easeOutCubic,
      builder: (ctx, t, child) => Transform.translate(
        offset: Offset((widget.left ? -shift : shift) * t, 0),
        child: child,
      ),
      // v589 — Daniel : « les deux flèches qui masquent les barres à droite
      // et à gauche : alignées même si j'enlève des icônes de la barre de
      // gauche ». Centrées, elles suivaient la hauteur de CHAQUE barre ; les
      // deux barres partagent la même ligne de base (bas), donc une flèche
      // posée à une distance FIXE du bas est toujours à la même hauteur.
      child: Row(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: widget.left
            ? [bar, Padding(padding: EdgeInsets.only(bottom: tabPad), child: tab)]
            : [Padding(padding: EdgeInsets.only(bottom: tabPad), child: tab), bar],
      ),
    ));
  }
}

/// v587 (point 2) — regroupement des membres SANS jamais absorber un ami :
/// chaque ami reste seul (son rond photo + anneau rose), seuls les autres
/// passent par [cluster]. Pure, testée.
List<List<T>> pawGroupKeepingFriends<T>(
  List<T> items,
  bool Function(T) isFriend,
  List<List<T>> Function(List<T> others) cluster,
) =>
    <List<T>>[
      for (final p in items)
        if (isFriend(p)) <T>[p],
      ...cluster(items.where((p) => !isFriend(p)).toList()),
    ];
