// 649 (PAM, ordre de Daniel du 29/11/2026) — « PUBLIER D'ABORD ».
//
// Premier écran d'une personne sans compte : « De quoi as-tu besoin ? ».
// Un appui sur un service ouvre le formulaire court (animal, dates, code
// postal) ; le compte n'est demandé qu'au moment de publier (e-mail + code,
// ou Google / Apple). État et appels : `controllers/quick_request649.dart`.
//
// Règles GetX du projet : chaque Obx lit ses `.value` directement, aucun
// `CrossAxisAlignment.stretch` dans un défilement.
import 'dart:io' show Platform;

import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/widgets/paw_icons.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/controllers/email_first1711.dart';
import 'package:hopetsit/controllers/publish_reservation_request_controller.dart';
import 'package:hopetsit/controllers/quick_request649.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/views/guest/dates650_sheet.dart';
import 'package:hopetsit/services/firebase_analytics_service.dart';
import 'package:hopetsit/services/meta_events_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/app_images.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/duration_label656.dart';
import 'package:hopetsit/utils/postal_code2310.dart';
import 'package:hopetsit/utils/slot663.dart';
import 'package:hopetsit/views/auth/email_first1711.dart';
import 'package:hopetsit/views/auth/login_screen.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show HomeBackdrop667;
import 'package:hopetsit/views/shared/widgets/status_bar_light656.dart';
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/views/auth/widgets/entry667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/map/widgets/pawmap_line667.dart';
import 'package:hopetsit/views/guest/guest_landing_screen.dart';
import 'package:hopetsit/views/guest/published649_screen.dart';
import 'package:hopetsit/views/guest/signup_wall_sheet.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/widgets/pub662_kit.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/widgets/walk_when663.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/micro_anims.dart' show FadeSlideIn;
import 'package:hopetsit/widgets/paw_button_kit.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// Écran d'ouverture d'une personne sans session : le nouvel écran, ou
/// l'atterrissage d'avant si le coupe-circuit est posé.
Widget guestHome649() =>
    Flags649.needFirst ? const Need649Screen() : const GuestLandingScreen();

// ZOE P3 / NORME_DESIGN (06/12) — plus d'émojis (🏡🌞🦮🚪) : la famille
// d'icônes maison PawIcon.
const Map<String, PawIcon> _kServiceIcon = <String, PawIcon>{
  'garde': PawIcon.house,
  'journee': PawIcon.clock,
  'promenade': PawIcon.walker,
  'visites': PawIcon.calendar,
};

/// Exemple de code postal par pays.
const Map<String, String> _kPostalHint649 = <String, String>{
  'FR': '75011', 'US': '10001', 'ES': '28001', 'DE': '10115', 'IT': '20121',
  'PT': '1000-001', 'KR': '04524', 'JP': '1000001', 'PL': '00-001',
  'GB': 'SW1A 1AA', 'BE': '1000', 'CH': '8001', 'CA': 'M5V 2T6', 'NL': '1012 AB',
};

const Map<String, PawIcon> _kAnimalIcon = <String, PawIcon>{
  'chien': PawIcon.dog,
  'chat': PawIcon.cat,
  'autre': PawIcon.paw,
};

/// Couleur du prestataire attendu : promenade = vert promeneur, le reste =
/// bleu gardien (couleurs de rôle de l'app).
Color _serviceColor(String s) =>
    s == 'promenade' ? AppColors.greenColor : AppColors.sitterAccent;

// ─────────────────────────────────────────────────────────────────────────
// 1. « De quoi as-tu besoin ? »
// ─────────────────────────────────────────────────────────────────────────

class Need649Screen extends StatefulWidget {
  const Need649Screen({super.key});

  @override
  State<Need649Screen> createState() => _Need649ScreenState();
}

class _Need649ScreenState extends State<Need649Screen> {
  /// 650 — brouillon gardé d'un passage précédent (null si aucun).
  Map<String, dynamic>? _draft;

  @override
  void initState() {
    super.initState();
    FirebaseAnalyticsService.instance.logFunnel('need649_shown');
    _draft = QuickRequest649Controller.storedDraft650();
    // Partie lire son code puis app fermée par le téléphone : on la ramène
    // tout de suite au formulaire (qui rouvre l'écran du code).
    if (_draft != null && QuickRequest649Controller.hasPendingCode650()) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _resume();
      });
    }
  }

  Future<void> _go(String? service) async {
    await Get.to(() => QuickRequest649Screen(initialService: service));
    if (mounted) {
      setState(() => _draft = QuickRequest649Controller.storedDraft650());
    }
  }

  void _open(String service) {
    FirebaseAnalyticsService.instance
        .logFunnel('need649_service', params: {'service': service});
    _go(service);
  }

  void _resume() {
    FirebaseAnalyticsService.instance.logFunnel('need650_resume');
    _go(null);
  }

  String _draftLine(BuildContext context, Map<String, dynamic> d) {
    final loc = MaterialLocalizations.of(context);
    final parts = <String>[
      if (d['service'] is String) 'need649_svc_${d['service']}'.tr,
      if (d['animal'] is String) 'need649_animal_${d['animal']}'.tr,
      if (d['start'] is DateTime) loc.formatShortMonthDay(d['start'] as DateTime),
      if (d['postal'] is String) d['postal'] as String,
    ];
    return parts.join(' · ');
  }

  /// 667 (maquette « Début V5 ») — carte d'un service : teinte, dessin.
  static const Map<String, (EntryTone667, String)> _look667 = <String, (EntryTone667, String)>{
    'garde': (EntryTone667.blue, PawLine667.moon),
    'journee': (EntryTone667.yellow, PawLine667.sun),
    'promenade': (EntryTone667.green, PawLine667.footprints),
    'visites': (EntryTone667.pink, PawLine667.house),
  };

  Widget _service667(String s) {
    final (EntryTone667 tone, String icon) = _look667[s] ?? (EntryTone667.orange, PawLine667.paw);
    return EntryServiceCard667(
      key: Key('need649_svc_$s'),
      tone: tone,
      icon: icon,
      title: dz667('s_$s'),
      body: dz667('s_${s}_b'),
      semantics: 'need649_svc_$s'.tr,
      onTap: () => _open(s),
    );
  }

  @override
  Widget build(BuildContext context) {
    final draft = _draft;
    final money = moneySymbol650(
        country649(Get.deviceLocale, LocalizationService.getCurrentLanguageCode()));
    final bool small = entrySmall667(context);
    final bool narrow = MediaQuery.sizeOf(context).width < 350;
    final double rex = small || narrow ? 96 : 132;
    return EntryPage667(
      header: Row(children: <Widget>[
        const Expanded(child: Align(alignment: Alignment.centerLeft, child: EntryBrand667())),
        const SizedBox(width: 8),
        EntryPill667(
          key: const Key('need649_login'),
          label: dz667('login'),
          onTap: () {
            MetaEventsService.instance.releaseGuestHold650();
            Get.to(() => const LoginScreen());
          },
        ),
      ]),
      children: <Widget>[
        // Titre à gauche, Rex et son ami à droite.
        FadeSlideIn(
          child: Row(children: <Widget>[
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Semantics(
                    key: const Key('need649_title'),
                    header: true,
                    label: 'need649_title'.tr,
                    excludeSemantics: true,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: <Widget>[
                        for (final (String k, Color c) in <(String, Color)>[
                          ('w_t1', D667.ink(context)),
                          ('w_t2', D667.accent(context, AppColors.primaryColor)),
                        ])
                          OneLine657(
                            child: Text(dz667(k),
                                maxLines: 1,
                                style: pop667(
                                    size: small || narrow ? 24 : 30, color: c, height: 1.2, letterSpacing: -0.6)),
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(dz667('w_sub'),
                      style: inter667(size: 15, weight: FontWeight.w600, color: D667.soft(context))),
                ],
              ),
            ),
            const SizedBox(width: 6),
            EntryRex667(EntryRex667.cat, key: const Key('need651_hero'), width: rex, height: rex),
          ]),
        ),
        SizedBox(height: small ? 10 : 18),
        if (draft != null) ...<Widget>[
          _ResumeCard650(
            key: const Key('need650_resume'),
            line: _draftLine(context, draft),
            onTap: _resume,
          ),
          const SizedBox(height: 12),
        ],
        // 651b (ZOE) — deux cartes d'une ligne à la même hauteur, sans hauteur
        // intrinsèque (règle du projet dans un défilement).
        for (int i = 0; i < kServices649.length; i += 2) ...<Widget>[
          _EqualRow651(
            gap: 12,
            children: <Widget>[
              for (int j = i; j < i + 2; j++)
                j < kServices649.length ? _service667(kServices649[j]) : const SizedBox.shrink(),
            ],
          ),
          const SizedBox(height: 12),
        ],
        SizedBox(height: small ? 0 : 4),
        Primary661(
          key: const Key('need667_publish'),
          label: dz667('w_publish'),
          accent: AppColors.primaryColor,
          trailing: Icons.arrow_forward_rounded,
          onTap: () {
            FirebaseAnalyticsService.instance.logFunnel('need667_publish');
            _go(null);
          },
        ),
        const SizedBox(height: 10),
        // « Publier est gratuit… » : la question que tout le monde se pose.
        Row(children: <Widget>[
          Container(
            width: 26,
            height: 26,
            alignment: Alignment.center,
            decoration: BoxDecoration(
                color: D667.tint(context, AppColors.walkerAccent), shape: BoxShape.circle),
            child: FittedBox(
              fit: BoxFit.scaleDown,
              child: Text(money,
                  key: const Key('need650_money'),
                  style: inter667(
                      size: 13.5,
                      weight: FontWeight.w800,
                      color: D667.onTint(context, AppColors.walkerAccent))),
            ),
          ),
          const SizedBox(width: 9),
          Expanded(
            child: Text('need649_free'.tr,
                style: inter667(size: 13, weight: FontWeight.w500, color: D667.soft(context), height: 1.35)),
          ),
        ]),
        const SizedBox(height: 12),
        Container(height: 1, color: D667.line(context, AppColors.primaryColor)),
        const SizedBox(height: 12),
        Text(dz667('w_pro'),
            textAlign: TextAlign.center,
            style: inter667(size: 13.5, weight: FontWeight.w500, color: D667.soft(context))),
        Center(
          child: Link661(
            key: const Key('need649_pro'),
            label: '${'need649_pro_link'.tr}  ›',
            color: D667.accent(context, AppColors.primaryColor),
            onTap: () {
              // 650 — elle quitte le parcours court : la fenêtre « suivi »
              // d'Apple n'attend plus.
              MetaEventsService.instance.releaseGuestHold650();
              SignupWallSheet.show(
                trigger: 'provider',
                recommendedRole: 'pet_sitter',
              );
            },
          ),
        ),
        Center(
          child: Link661(
            key: const Key('need649_explore'),
            label: 'need649_explore_link'.tr,
            color: D667.ink(context),
            onTap: () {
              MetaEventsService.instance.releaseGuestHold650();
              Get.to(() => const GuestLandingScreen());
            },
          ),
        ),
      ],
    );
  }
}

/// 650 — « Reprendre ma demande » : les réponses gardées d'un passage précédent.
class _ResumeCard650 extends StatelessWidget {
  const _ResumeCard650({super.key, required this.line, required this.onTap});
  final String line;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = D667.accent(context, AppColors.primaryColor);
    final br = BorderRadius.circular(20.r);
    return Semantics(
      button: true,
      label: 'need650_resume_title'.tr,
      child: Material(
        color: AppColors.softTint(c, 0.10),
        borderRadius: br,
        child: InkWell(
          borderRadius: br,
          onTap: onTap,
          child: Container(
            padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 12.h),
            decoration: BoxDecoration(
              borderRadius: br,
              border: Border.all(color: c, width: 1.6),
            ),
            child: Row(
              children: [
                PawIconWidget(PawIcon.pencil, size: 24.sp, color: D667.accent(context, AppColors.primaryColor)),
                SizedBox(width: 12.w),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      PoppinsText(
                        text: 'need650_resume_title'.tr,
                        fontSize: 15.sp,
                        fontWeight: FontWeight.w700,
                        color: c,
                        maxLines: 2,
                      ),
                      SizedBox(height: 2.h),
                      InterText(
                        text: line.isEmpty ? 'need650_resume_sub'.tr : line,
                        fontSize: 12.sp,
                        fontWeight: FontWeight.w600,
                        color: AppColors.textPrimary(context),
                        maxLines: 2,
                      ),
                      InterText(
                        text: 'need650_resume_sub'.tr,
                        fontSize: 11.5.sp,
                        color: AppColors.textSecondary(context),
                        maxLines: 2,
                      ),
                    ],
                  ),
                ),
                Icon(Icons.chevron_right_rounded, color: c, size: 24.sp),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// 651b — rangée de tuiles de largeur égale et de MÊME hauteur, sans mesure
/// intrinsèque : 1re passe, chaque tuile à sa hauteur naturelle (largeur
/// fixe) ; 2e passe, toutes à la hauteur de la plus haute. Remplace
/// la hauteur intrinsèque + Row(stretch) + Expanded, interdit dans un défilement.
class _EqualRow651 extends MultiChildRenderObjectWidget {
  const _EqualRow651({required this.gap, required super.children});
  final double gap;

  @override
  RenderObject createRenderObject(BuildContext context) =>
      _RenderEqualRow651(gap);

  @override
  void updateRenderObject(BuildContext context, _RenderEqualRow651 renderObject) {
    renderObject.gap = gap;
  }
}

class _EqualRowData651 extends ContainerBoxParentData<RenderBox> {}

class _RenderEqualRow651 extends RenderBox
    with
        ContainerRenderObjectMixin<RenderBox, _EqualRowData651>,
        RenderBoxContainerDefaultsMixin<RenderBox, _EqualRowData651> {
  _RenderEqualRow651(this._gap);

  double _gap;
  set gap(double v) {
    if (v == _gap) return;
    _gap = v;
    markNeedsLayout();
  }

  @override
  void setupParentData(RenderBox child) {
    if (child.parentData is! _EqualRowData651) {
      child.parentData = _EqualRowData651();
    }
  }

  double _cellWidth(double maxWidth) {
    final n = childCount;
    if (n == 0 || !maxWidth.isFinite) return 0;
    return ((maxWidth - _gap * (n - 1)) / n).clamp(0.0, double.infinity);
  }

  Size _measure(BoxConstraints constraints, {required bool dry}) {
    final w = _cellWidth(constraints.maxWidth);
    double h = 0;
    var child = firstChild;
    while (child != null) {
      final c = BoxConstraints(minWidth: w, maxWidth: w);
      final ch = dry
          ? child.getDryLayout(c).height
          : (child..layout(c, parentUsesSize: true)).size.height;
      if (ch > h) h = ch;
      child = childAfter(child);
    }
    return constraints.constrain(Size(constraints.maxWidth, h));
  }

  @override
  Size computeDryLayout(BoxConstraints constraints) =>
      _measure(constraints, dry: true);

  @override
  void performLayout() {
    final c = constraints;
    final natural = _measure(c, dry: false);
    final w = _cellWidth(c.maxWidth);
    final h = natural.height;
    var x = 0.0;
    var child = firstChild;
    while (child != null) {
      // 668 (BOB, 18/12) — jamais une contrainte serrée ici : une tuile sous
      // contrainte serrée n'avertit plus sa rangée quand son texte grandit
      // APRÈS la première mise en page (police Inter chargée un instant plus
      // tard, taille de texte du téléphone) → la rangée gardait l'ancienne
      // hauteur et la 2e ligne de « Promenade » était coupée (vu sur iPhone
      // 17 Pro Max). Hauteur minimale = la plus haute tuile, la rangée écoute.
      child.layout(BoxConstraints(minWidth: w, maxWidth: w, minHeight: h), parentUsesSize: true);
      (child.parentData! as _EqualRowData651).offset = Offset(x, 0);
      x += w + _gap;
      child = childAfter(child);
    }
    size = natural;
  }

  @override
  double computeMinIntrinsicHeight(double width) => _maxChildHeight(width, min: true);

  @override
  double computeMaxIntrinsicHeight(double width) => _maxChildHeight(width, min: false);

  double _maxChildHeight(double width, {required bool min}) {
    final w = _cellWidth(width);
    double h = 0;
    var child = firstChild;
    while (child != null) {
      final ch = min ? child.getMinIntrinsicHeight(w) : child.getMaxIntrinsicHeight(w);
      if (ch > h) h = ch;
      child = childAfter(child);
    }
    return h;
  }

  @override
  void paint(PaintingContext context, Offset offset) =>
      defaultPaint(context, offset);

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) =>
      defaultHitTestChildren(result, position: position);
}

// ─────────────────────────────────────────────────────────────────────────
// 2. Le formulaire court, puis le compte
// ─────────────────────────────────────────────────────────────────────────

class QuickRequest649Screen extends StatefulWidget {
  const QuickRequest649Screen({super.key, this.initialService, this.controller});
  final String? initialService;

  /// Tests : contrôleur fourni (dépôts simulés).
  final QuickRequest649Controller? controller;

  @override
  State<QuickRequest649Screen> createState() => _QuickRequest649ScreenState();
}

class _QuickRequest649ScreenState extends State<QuickRequest649Screen> {
  late final QuickRequest649Controller c;

  static const Color _accent = AppColors.primaryColor;

  final FocusNode _postalFocus = FocusNode();
  Worker? _focusWorker;
  Worker? _placeWorker;
  Worker? _walkWorker663;

  /// 653 — repère posé sous le bloc lieu (défilement automatique).
  final GlobalKey _placeEndKey = GlobalKey(debugLabel: 'need653_place_end');


  @override
  void initState() {
    super.initState();
    c = widget.controller ??
        QuickRequest649Controller(initialService: widget.initialService);
    c.onInit();
    c.onPublished ??= _onPublished;
    // 650 — formulaire ouvert : la fenêtre « suivi » ne coupe pas la saisie.
    MetaEventsService.instance.shortPathOpened650();
    // « Corriger le code postal » : le champ reprend la main.
    _focusWorker = ever<int>(c.focusPostal, (_) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _postalFocus.requestFocus();
      });
    });
    // 663 — départ passé pendant l'inscription (ou refusé par le serveur) : retour au formulaire, l'écran
    // défile jusqu'au bloc « Quand ? » où la correction en un appui est affichée.
    _walkWorker663 = ever<int>(c.focusWalk663, (_) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        final ctx = _fieldKeys['dates']?.currentContext;
        if (!mounted || ctx == null) return;
        HapticFeedback.mediumImpact();
        Scrollable.ensureVisible(
          ctx,
          duration: const Duration(milliseconds: 320),
          curve: Curves.easeOutCubic,
          alignment: 0.08,
        );
      });
    });
    // 653 — la réponse arrive clavier ouvert : l'écran défile pour montrer
    // TOUT le bloc lieu (ville, « Pas ça ? », « Ou plutôt ici ? », sorties),
    // sinon la correction reste cachée sous le bouton.
    _placeWorker = everAll(<RxInterface>[c.postalLookup, c.chosenPlace, c.needCodeFor], (_) {
      final st = c.postalLookup.value;
      if (st != PostalLookup652.found && st != PostalLookup652.unknown && c.needCodeFor.value == null) {
        return;
      }
      WidgetsBinding.instance.addPostFrameCallback((_) {
        final ctx = _placeEndKey.currentContext;
        if (!mounted || ctx == null) return;
        Scrollable.ensureVisible(
          ctx,
          alignment: 1.0,
          duration: const Duration(milliseconds: 220),
          alignmentPolicy: ScrollPositionAlignmentPolicy.keepVisibleAtEnd,
        );
      });
    });
  }

  @override
  void dispose() {
    MetaEventsService.instance.shortPathClosed650();
    _focusWorker?.dispose();
    _placeWorker?.dispose();
    _walkWorker663?.dispose();
    _postalFocus.dispose();
    _bodyScroll.dispose();
    c.onClose();
    super.dispose();
  }

  Future<void> _onPublished(Published649 done) async {
    // La session vient d'être posée : l'accueil propriétaire remplace la
    // pile ; l'écran « Demande publiée » se pose dessus.
    await Future<void>.delayed(const Duration(milliseconds: 350));
    Get.to(() => Published649Screen(done: done));
  }

  Future<void> _pickDates() async {
    FocusScope.of(context).unfocus();
    // Promenade et garde à la journée : UN jour. Garde et visites : un appui
    // = un jour, un 2e appui plus tard = la fin (un seul jour reste possible
    // en UN appui, puis « OK »).
    final single = c.service.value == 'promenade' || c.service.value == 'journee';
    final picked = await showDates650(
      context,
      single: single,
      accent: _accent,
      start: c.start.value,
      end: c.end.value,
    );
    if (picked != null) c.setDates(picked.start, picked.end);
  }

  // ── 663 (G5) — promenade : Jour / Heure de départ / Durée, comme le formulaire connecté ──────────────

  /// « Quand ? » d'une promenade. Appelé dans l'Obx de l'écran : toutes les valeurs Rx sont lues ICI (règle
  /// d'or GetX), le widget — le même que celui du formulaire connecté — ne reçoit que des valeurs.
  Widget _walk663(BuildContext context) {
    final lang = Get.locale?.languageCode ?? c.lang;
    final now = c.now663;
    final kind = c.walkDayKind663;
    final day = c.start.value;
    final mode = c.walkStart663.value;
    final hm = c.walkHm663.value;
    final start = c.walkStartAt663;
    final tried = c.triedSubmit.value;
    final past = c.pastError663.value || (tried && c.walkStartPast663);
    return WalkWhen663(
      dayKind: kind,
      dayLabel: day == null ? '' : dayText663(day, now, lang),
      startMode: mode,
      timeLabel: hm == null ? '' : clockText663(DateTime(2000, 1, 1, hm ~/ 60, hm % 60), lang),
      in30Label: clockText663(in30Start663(now), lang),
      asapLabel: clockText663(asapStart663(now), lang),
      leadLabel: start == null || kind != 'today' ? '' : leadText663(start, now, lang),
      durations: const <String>[
        ...PublishReservationRequestController.promenadeMinutes,
        ...PublishReservationRequestController.longOutingMinutes,
      ],
      selectedDuration: '${c.walkMinutes663.value}',
      durationLabel: (String m) => minutesLabel656(m),
      past: past,
      missingTime: tried && day != null && start == null,
      onToday: () => c.pickWalkDay663(0),
      onTomorrow: () => c.pickWalkDay663(1),
      onPickDate: _pickWalkDate663,
      onAsap: () => c.selectWalkStart663('asap'),
      onIn30: () => c.selectWalkStart663('in30'),
      onPickTime: _pickWalkTime663,
      onDuration: (String m) => c.setWalkMinutes663(int.tryParse(m) ?? 0),
      onFixAsap: c.fixPastWithAsap663,
    );
  }

  /// « Choisir une date » : la feuille maison du formulaire court, un seul jour.
  Future<void> _pickWalkDate663() async {
    FocusScope.of(context).unfocus();
    final picked = await showDates650(
      context,
      single: true,
      accent: _accent,
      start: c.start.value,
      end: c.start.value,
      today: c.now663,
    );
    if (picked != null) c.setWalkDate663(picked.start);
  }

  /// « Choisir une heure ». Aujourd'hui, le sélecteur s'ouvre sur une heure À VENIR (dans 30 min), jamais sur
  /// « maintenant » ; une heure passée est refusée avec la correction (même règle que le formulaire connecté).
  Future<void> _pickWalkTime663() async {
    FocusScope.of(context).unfocus();
    final hm = c.walkHm663.value;
    TimeOfDay initial =
        hm == null ? const TimeOfDay(hour: 10, minute: 0) : TimeOfDay(hour: hm ~/ 60, minute: hm % 60);
    if (c.walkDayKind663 == 'today' &&
        (hm == null || c.walkStartPast663 || c.walkStart663.value != 'at')) {
      final s = in30Start663(c.now663);
      initial = TimeOfDay(hour: s.hour, minute: s.minute);
    }
    final picked = await showWalkTimePicker663(context, initial);
    if (picked == null) return;
    c.setWalkTime663(picked.hour, picked.minute);
  }

  String _datesLabel(DateTime s, DateTime e) {
    final loc = MaterialLocalizations.of(context);
    final a = loc.formatMediumDate(s);
    if (s == e) return a;
    return noBreak663('$a → ${loc.formatMediumDate(e)}'); // 677
  }

  /// 652 — un repère par champ : l'écran défile jusqu'au 1er oubli.
  final Map<String, GlobalKey> _fieldKeys = () {
    final dates = GlobalKey(debugLabel: 'need652_dates');
    return <String, GlobalKey>{
      'animal': GlobalKey(debugLabel: 'need652_animal'),
      'dates': dates,
      // 663 — promenade : l'heure de départ (oubliée ou passée) est dans le même bloc « Quand ? ».
      'walkTime': dates,
      'walkPast': dates,
      'postal': GlobalKey(debugLabel: 'need652_postal'),
    };
  }();

  void _onPublishTap() {
    FocusScope.of(context).unfocus();
    final first = c.submitForm();
    if (first == null) return;
    // 652 — le bouton reste appuyable : à l'appui, une petite vibration, tous
    // les oublis en rouge, et l'écran descend (ou remonte) jusqu'au premier.
    HapticFeedback.mediumImpact();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final ctx = _fieldKeys[first]?.currentContext;
      if (!mounted || ctx == null) return;
      Scrollable.ensureVisible(
        ctx,
        duration: const Duration(milliseconds: 320),
        curve: Curves.easeOutCubic,
        alignment: 0.08,
      );
    });
  }

  /// 650d — « Non, ailleurs » : la liste s'ouvre et l'écran descend jusqu'à
  /// elle (petit téléphone : elle est sous le pli).
  final ScrollController _bodyScroll = ScrollController();

  void _askElsewhere() {
    c.askElsewhere();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_bodyScroll.hasClients) return;
      _bodyScroll.animateTo(
        _bodyScroll.position.maxScrollExtent,
        duration: const Duration(milliseconds: 280),
        curve: Curves.easeOut,
      );
    });
  }

  Future<void> _social(String provider) async {
    if (c.socialProver == null && !Get.isRegistered<AuthController>()) return;
    FocusScope.of(context).unfocus();
    // 650 — Google / Apple PROUVE la boîte, puis la demande part comme par
    // e-mail (plus de détour par le choix du rôle et de la ville).
    await c.continueWithSocial(provider);
  }

  @override
  Widget build(BuildContext context) {
    return Obx(() {
      final phase = c.phase.value;
      final efPhase = c.emailFirst.phase.value;
      return PopScope(
        canPop: phase == QuickPhase649.form,
        onPopInvokedWithResult: (didPop, _) {
          if (didPop) return;
          c.stepBack();
        },
        child: StatusBarLight656(
          child: Scaffold(
            backgroundColor: D667.page(context),
            body: HomeBackdrop667(
              accent: _accent,
              child: SafeArea(
                child: Column(
                  children: [
                    EntryBar667(
                      title: 'need649_form_title'.tr,
                      backKey: const Key('need649_back'),
                      onBack: () {
                        if (!c.stepBack()) Get.back();
                      },
                    ),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 4, 16, 2),
                      child: EntrySteps667(
                          step: phase == QuickPhase649.form ? 1 : 2, total: 2, accent: _accent),
                    ),
                    Expanded(
                      child: SingleChildScrollView(
                        controller: _bodyScroll,
                        padding: const EdgeInsets.fromLTRB(16, 4, 16, 18),
                        child: phase == QuickPhase649.form
                            ? _form(context)
                            : (phase == QuickPhase649.confirmPlace
                                ? _confirmPlace(context)
                                : _account(context, phase, efPhase)),
                      ),
                    ),
                    _bottom(context, phase, efPhase),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
    });
  }

  // ── formulaire ────────────────────────────────────────────────────────

  Widget _label(BuildContext context, String key, {bool error = false}) => Padding(
        padding: const EdgeInsets.fromLTRB(2, 18, 2, 8),
        child: Text(key.tr,
            style: pop667(size: 15.5, color: error ? entryDanger667(context) : D667.ink(context))),
      );

  Widget _chip(
    BuildContext context, {
    required Key key,
    required String label,
    PawIcon icon = PawIcon.pin,
    String? country,
    required bool selected,
    required Color color,
    required VoidCallback onTap,
  }) {
    final Color fg = selected ? Colors.white : D667.ink(context);
    final Color fill = chipFill667(color);
    return Semantics(
      selected: selected,
      child: Material(
        color: selected ? fill : D667.card(context),
        borderRadius: BorderRadius.circular(21),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          key: key,
          onTap: onTap,
          child: Container(
            constraints: const BoxConstraints(minHeight: 42),
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(21),
              border: Border.all(color: selected ? fill : D667.line(context, color)),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if ((country ?? '').trim().length == 2)
                  // Pays : son code (« FR ») dans une pastille, jamais un drapeau émoji.
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
                    decoration: BoxDecoration(
                      color: D667.tint(context, color),
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: Text(country!.trim().toUpperCase(),
                        style: inter667(size: 11, weight: FontWeight.w800, color: D667.onTint(context, color))),
                  )
                else
                  PawIconWidget(icon, size: 18, color: selected ? Colors.white : D667.accent(context, color)),
                const SizedBox(width: 7),
                // 653 — un nom de ville long passe à la ligne au lieu de déborder.
                Flexible(
                  child: Text(label,
                      maxLines: 2, style: inter667(size: 14, weight: FontWeight.w700, color: fg)),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _form(BuildContext context) {
    final service = c.service.value;
    final animal = c.animal.value;
    final s = c.start.value;
    final e = c.end.value;
    final miss = c.missing.value;
    // 652 — TOUS les oublis du dernier appui, pas seulement le premier.
    final missAll = c.missingAll.toList();
    bool bad(String f) => miss == f || missAll.contains(f);
    // Lu ici pour que l'Obx de l'écran suive la saisie du code postal.
    c.postalText.value;
    final postalUnknown = c.postalUnknown.value;
    final lookup = c.postalLookup.value;
    final places = c.postalPlaces.toList();
    final chosen = c.chosenPlace.value;
    final ink = AppColors.textPrimary(context);
    final muted = AppColors.textSecondary(context);
    final nativeLetters =
        postalKeyboardFor2310(c.country) == TextInputType.text ||
            postalNeedsLetters650(c.country);
    // 653 — suivis par l'Obx : pays choisi, clavier « ville », code attendu,
    // mêmes codes ailleurs.
    c.pickedCountry.value;
    final lettersKb = nativeLetters || c.cityMode.value;
    final needCode = c.needCodeFor.value;
    final others = c.elsewhere.toList();
    // « Ou plutôt ici ? » : le même code existe dans le pays de la LANGUE de
    // l'app (téléphone en français réglé sur un autre pays).
    final home = langHome653(Get.locale?.languageCode ?? c.lang);
    // Seulement tant que le pays n'a PAS été choisi par la personne : un pays
    // choisi à la main fait foi (Monaco + 98000 ne propose pas « Nouméa »).
    final homeAlt = c.pickedCountry.value.isNotEmpty
        ? const <Place652>[]
        : others.where((p) => p.country == home).toList();
    // 663 — promenade : trois blocs (le service est déjà lu plus haut par l'Obx).
    final walk663 = QuickRequest649Controller.walkSlot663 && service == 'promenade';
    return Column(
      key: const Key('need649_form'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _label(context, 'need649_q_service'),
        Wrap(
          spacing: 8.w,
          runSpacing: 8.h,
          children: [
            for (final v in kServices649)
              _chip(
                context,
                key: Key('need649_chip_$v'),
                label: 'need649_svc_$v'.tr,
                icon: _kServiceIcon[v] ?? PawIcon.paw,
                selected: service == v,
                color: _serviceColor(v),
                onTap: () => c.selectService(v),
              ),
          ],
        ),
        KeyedSubtree(
          key: _fieldKeys['animal'],
          child: _label(context, 'need649_q_animal', error: bad('animal')),
        ),
        _missFrame(
          context,
          on: bad('animal'),
          child: Wrap(
            spacing: 8.w,
            runSpacing: 8.h,
            children: [
              for (final v in kAnimals649)
                _chip(
                  context,
                  key: Key('need649_animal_$v'),
                  label: 'need649_animal_$v'.tr,
                  icon: _kAnimalIcon[v] ?? PawIcon.paw,
                  selected: animal == v,
                  color: _accent,
                  onTap: () => c.selectAnimal(v),
                ),
            ],
          ),
        ),
        if (bad('animal')) _err('need652_miss_animal'),
        KeyedSubtree(
          key: _fieldKeys['dates'],
          child: _label(context, 'need649_q_dates',
              error: bad('dates') || bad('walkTime') || bad('walkPast')),
        ),
        // 663 (G5) — PROMENADE : les trois blocs du formulaire connecté (Jour / Heure de départ / Durée), le même
        // widget. Les gardes gardent leur choix de jours.
        if (walk663) ...[
          _walk663(context),
          if (bad('dates'))
            _err('need652_miss_dates')
          else if (bad('walkTime'))
            _err('form663_time_required'),
        ] else
        EntryField667(
          key: const Key('need649_dates'),
          icon: Icons.calendar_month_rounded,
          error: bad('dates'),
          onTap: _pickDates,
          trailing: Icon(Icons.chevron_right_rounded, color: muted, size: 22),
          child: Text(
            (s != null && e != null) ? _datesLabel(s, e) : 'need649_dates_pick'.tr,
            maxLines: 2,
            style: inter667(
                size: 15,
                weight: s != null ? FontWeight.w700 : FontWeight.w500,
                color: s != null ? ink : muted),
          ),
        ),
        if (!walk663 && bad('dates')) _err('need652_miss_dates'),
        // ── 653 : « Où es-tu ? » — pays visible, code postal OU ville ──────
        KeyedSubtree(
          key: _fieldKeys['postal'],
          child: _label(context, 'need653_q_place', error: bad('postal') || postalUnknown),
        ),
        _countryPill(context),
        SizedBox(height: 8.h),
        TextField(
          key: const Key('need649_postal'),
          controller: c.postalController,
          focusNode: _postalFocus,
          // Chiffres par défaut (code postal) ; « Taper ma ville plutôt » ou
          // un pays à codes à lettres (GB, CA, NL, IE…) → clavier texte.
          keyboardType: lettersKb ? TextInputType.text : TextInputType.number,
          textCapitalization:
              lettersKb ? TextCapitalization.words : TextCapitalization.none,
          textInputAction: TextInputAction.done,
          autocorrect: false,
          enableSuggestions: false,
          autofillHints: lettersKb
              ? const [AutofillHints.addressCity]
              : const [AutofillHints.postalCode],
          inputFormatters: [LengthLimitingTextInputFormatter(lettersKb ? 60 : 10)],
          onSubmitted: (_) => _onPublishTap(),
          style: entryText667(context),
          decoration: InputDecoration(
            hintStyle: inter667(size: 14.5, color: muted),
            hintText: needCode != null
                ? (_kPostalHint649[c.country] ?? 'need649_postal_hint'.tr)
                : 'need653_place_hint'.tr,
            isDense: true,
            filled: true,
            fillColor: AppColors.card(context),
            prefixIcon: Padding(
              padding: EdgeInsets.only(left: 12.w, right: 6.w),
              child: PawIconWidget(PawIcon.pin, size: 18.sp, color: D667.accent(context, AppColors.primaryColor)),
            ),
            prefixIconConstraints: const BoxConstraints(minWidth: 0, minHeight: 0),
            // La coche verte ne s'affiche QUE pour un lieu retenu (ville +
            // pays vus à l'écran) : plus jamais sur la seule forme du code.
            suffixIcon: lookup == PostalLookup652.loading
                ? Padding(
                    padding: EdgeInsets.all(13.w),
                    child: SizedBox(
                      width: 16.w,
                      height: 16.w,
                      child: CircularProgressIndicator(
                          strokeWidth: 2, color: D667.accent(context, _accent)),
                    ),
                  )
                : (chosen != null && !bad('postal') && !postalUnknown
                    ? Icon(Icons.check_circle_rounded,
                        key: const Key('need653_ok'),
                        color: entryOk667(context), size: 20.sp)
                    : null),
            contentPadding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 14.h),
            enabledBorder: (bad('postal') || postalUnknown)
                ? _border(entryDanger667(context), 1.8)
                : _border(AppColors.divider(context), 1),
            border: _border(AppColors.divider(context), 1),
            focusedBorder: _border(D667.accent(context, _accent), 1.8),
          ),
        ),
        SizedBox(height: 6.h),
        // Sous le champ, dans cet ordre : introuvable dans ce pays (avec les
        // sorties : « C'est peut-être ici ? », changer de pays, taper sa
        // ville), oubli, grande ville qui attend son code, plusieurs villes,
        // ville trouvée (« 📍 Ville, Pays » + « Pas ça ? »), recherche en cours.
        if (postalUnknown)
          _unknownBlock(context, others)
        else if (bad('postal') && chosen == null && places.length < 2)
          _err('need653_miss_place')
        else if (needCode != null && chosen == null && lookup != PostalLookup652.found)
          InterText(
            key: const Key('need653_need_code'),
            text: 'need653_need_code'.tr.replaceAll('{city}', needCode.city),
            fontSize: 12.5.sp,
            fontWeight: FontWeight.w600,
            color: ink,
            maxLines: 3,
          )
        else if (lookup == PostalLookup652.found && (places.length > 1 || chosen == null))
          _placeChoice(context, places, chosen)
        else if (lookup == PostalLookup652.found && chosen != null)
          _placeLine(context, chosen, homeAlt)
        else if (lookup == PostalLookup652.loading)
          InterText(
            key: const Key('need652_city_looking'),
            text: 'need653_looking'.tr,
            fontSize: 12.sp,
            color: muted,
            maxLines: 2,
          )
        else
          InterText(
            text: 'need649_postal_why'.tr,
            fontSize: 12.sp,
            color: muted,
            maxLines: 3,
          ),
        if (!nativeLetters && !postalUnknown)
          Align(
            alignment: Alignment.centerLeft,
            child: PawButton(
              pill667: true,
              key: const Key('need650_postal_letters'),
              label: (c.cityMode.value ? 'need653_type_code' : 'need653_type_city').tr,
              kind: PawButtonKind.link,
              color: D667.accent(context, _accent),
              compact: true,
              expand: false,
              onTap: () => _switchCityMode(!c.cityMode.value),
            ),
          ),
        SizedBox(key: _placeEndKey, height: 4.h),
      ],
    );
  }

  // ── 653 : pays, « Pas ça ? », introuvable ─────────────────────────────

  /// Le clavier ne change de type qu'après avoir quitté le champ.
  void _switchCityMode(bool on) {
    _postalFocus.unfocus();
    c.setCityMode(on);
  }

  /// « 🇫🇷 France ▾ » : le pays où l'on cherche, toujours visible, un geste
  /// pour le changer.
  Widget _countryPill(BuildContext context) {
    final iso = c.country.toUpperCase();
    final br = BorderRadius.circular(18);
    return Align(
      alignment: Alignment.centerLeft,
      child: Material(
        color: AppColors.card(context),
        borderRadius: br,
        child: InkWell(
          key: const Key('need653_country'),
          borderRadius: br,
          onTap: () => _openCountrySheet(context),
          child: Container(
            padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 9.h),
            decoration: BoxDecoration(
              borderRadius: br,
              border: Border.all(color: AppColors.divider(context)),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                CountryCode655(iso),
                SizedBox(width: 8.w),
                Flexible(
                  child: InterText(
                    key: const Key('need653_country_name'),
                    text: countryName650(iso),
                    fontSize: 14.sp,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textPrimary(context),
                    maxLines: 1,
                  ),
                ),
                SizedBox(width: 4.w),
                Icon(Icons.expand_more_rounded,
                    size: 20.sp, color: AppColors.textSecondary(context)),
              ],
            ),
          ),
        ),
      ),
    );
  }

  /// Feuille « Dans quel pays ? » : les 18 pays, drapeau + nom.
  Future<void> _openCountrySheet(BuildContext context) async {
    _postalFocus.unfocus();
    final current = c.country.toUpperCase();
    final picked = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.card(context),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24.r)),
      ),
      builder: (ctx) => SafeArea(
        child: ConstrainedBox(
          constraints: BoxConstraints(maxHeight: MediaQuery.of(ctx).size.height * 0.78),
          child: Column(
            key: const Key('need653_country_sheet'),
            mainAxisSize: MainAxisSize.min,
            children: [
              SizedBox(height: 10.h),
              Container(
                width: 42.w,
                height: 4.h,
                decoration: BoxDecoration(
                  color: AppColors.divider(ctx),
                  borderRadius: BorderRadius.circular(2.r),
                ),
              ),
              Padding(
                padding: EdgeInsets.fromLTRB(20.w, 14.h, 20.w, 6.h),
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: PoppinsText(
                    text: 'need653_country_title'.tr,
                    fontSize: 18.sp,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textPrimary(ctx),
                  ),
                ),
              ),
              Flexible(
                child: SingleChildScrollView(
                  padding: EdgeInsets.only(bottom: 12.h),
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    for (final iso in kCountries653)
                      ListTile(
                        key: Key('need653_country_$iso'),
                        dense: true,
                        leading: CountryCode655(iso),
                        title: InterText(
                          text: countryName650(iso),
                          fontSize: 15.sp,
                          fontWeight: iso == current ? FontWeight.w800 : FontWeight.w600,
                          color: AppColors.textPrimary(ctx),
                        ),
                        trailing: iso == current
                            ? Icon(Icons.check_circle_rounded,
                                color: entryOk667(context), size: 20.sp)
                            : null,
                        onTap: () => Navigator.of(ctx).pop(iso),
                      ),
                  ]),
                ),
              ),
            ],
          ),
        ),
      ),
    );
    if (picked != null && mounted) c.setCountry(picked);
  }

  /// Feuille « Pas le bon endroit ? » : de vraies sorties, jamais un cul-de-sac.
  Future<void> _openNotThisSheet(BuildContext context) async {
    _postalFocus.unfocus();
    c.notThisPlace();
    final others = c.elsewhere.toList();
    final action = await showModalBottomSheet<Object>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.card(context),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24.r)),
      ),
      builder: (ctx) => SafeArea(
        child: SingleChildScrollView(
          child: Padding(
            key: const Key('need653_not_sheet'),
            padding: EdgeInsets.fromLTRB(20.w, 10.h, 20.w, 16.h),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Center(
                  child: Container(
                    width: 42.w,
                    height: 4.h,
                    decoration: BoxDecoration(
                      color: AppColors.divider(ctx),
                      borderRadius: BorderRadius.circular(2.r),
                    ),
                  ),
                ),
                SizedBox(height: 14.h),
                PoppinsText(
                  text: 'need653_not_title'.tr,
                  fontSize: 18.sp,
                  fontWeight: FontWeight.w800,
                  color: AppColors.textPrimary(ctx),
                ),
                SizedBox(height: 4.h),
                InterText(
                  text: 'need653_not_sub'.tr,
                  fontSize: 13.sp,
                  color: AppColors.textSecondary(ctx),
                  maxLines: 2,
                ),
                SizedBox(height: 12.h),
                for (var i = 0; i < others.length; i++)
                  _sheetRow(ctx,
                      key: Key('need653_not_else_$i'),
                      country: others[i].country,
                      label: _placeLabel(others[i]),
                      onTap: () => Navigator.of(ctx).pop(others[i])),
                _sheetRow(ctx,
                    key: const Key('need653_not_country'),
                    icon: PawIcon.locate,
                    label: 'need653_change_country'.tr,
                    onTap: () => Navigator.of(ctx).pop('country')),
                _sheetRow(ctx,
                    key: const Key('need653_not_city'),
                    icon: PawIcon.pencil,
                    label: 'need653_type_city'.tr,
                    onTap: () => Navigator.of(ctx).pop('city')),
                _sheetRow(ctx,
                    key: const Key('need653_not_retype'),
                    icon: PawIcon.search,
                    label: 'need653_retype'.tr,
                    onTap: () => Navigator.of(ctx).pop('retype')),
              ],
            ),
          ),
        ),
      ),
    );
    if (!mounted || action == null) return;
    if (action is Place652) {
      c.choosePlace(action);
    } else if (action == 'country') {
      if (context.mounted) await _openCountrySheet(context);
    } else if (action == 'city') {
      c.cityMode.value = false; // force le passage (champ vidé, clavier texte)
      c.setCityMode(true);
    } else if (action == 'retype') {
      if (c.cityMode.value) {
        c.setCityMode(false);
      } else {
        c.postalController.clear();
        c.focusPostal.value++;
      }
    }
  }

  Widget _sheetRow(BuildContext context,
      {required Key key,
      PawIcon icon = PawIcon.pin,
      String? country,
      required String label,
      required VoidCallback onTap}) {
    final Color brand = D667.accent(context, AppColors.primaryColor);
    final br = BorderRadius.circular(18);
    return Padding(
      padding: EdgeInsets.only(bottom: 8.h),
      child: Material(
        color: AppColors.scaffold(context),
        borderRadius: br,
        child: InkWell(
          key: key,
          borderRadius: br,
          onTap: onTap,
          child: Padding(
            padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 13.h),
            child: Row(
              children: [
                // ZOE P3 / NORME_DESIGN — icône maison ou code pays, jamais d'émoji.
                if ((country ?? '').trim().length == 2)
                  Container(
                    width: 26.w,
                    alignment: Alignment.center,
                    padding: EdgeInsets.symmetric(vertical: 3.h),
                    decoration: BoxDecoration(
                      color: D667.tint(context, AppColors.primaryColor),
                      borderRadius: BorderRadius.circular(6.r),
                    ),
                    child: InterText(
                      text: country!.trim().toUpperCase(),
                      fontSize: 10.5.sp,
                      fontWeight: FontWeight.w800,
                      color: brand,
                    ),
                  )
                else
                  SizedBox(width: 26.w, child: PawIconWidget(icon, size: 20.sp, color: brand)),
                SizedBox(width: 12.w),
                Expanded(
                  child: InterText(
                    text: label,
                    fontSize: 14.5.sp,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textPrimary(context),
                    maxLines: 2,
                  ),
                ),
                Icon(Icons.chevron_right_rounded,
                    size: 20.sp, color: AppColors.textSecondary(context)),
              ],
            ),
          ),
        ),
      ),
    );
  }

  /// Rien dans le pays affiché : on le dit avec le pays, et on donne les
  /// sorties (le même code ailleurs, changer de pays, taper sa ville).
  Widget _unknownBlock(BuildContext context, List<Place652> others) {
    final q = c.postalController.text.trim();
    return Column(
      key: const Key('need653_unknown'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: EdgeInsets.only(top: 6.h),
          child: InterText(
            key: const Key('need652_postal_unknown_msg'),
            text: 'need653_unknown'
                .tr
                .replaceAll('{q}', q)
                .replaceAll('{country}', countryName650(c.country)),
            fontSize: 12.5.sp,
            fontWeight: FontWeight.w600,
            color: entryDanger667(context),
            maxLines: 3,
          ),
        ),
        if (others.isNotEmpty) ...[
          SizedBox(height: 8.h),
          InterText(
            text: 'need653_elsewhere'.tr,
            fontSize: 12.5.sp,
            fontWeight: FontWeight.w600,
            color: AppColors.textSecondary(context),
          ),
          SizedBox(height: 6.h),
          Wrap(
            spacing: 8.w,
            runSpacing: 8.h,
            children: [
              for (var i = 0; i < others.length; i++)
                _chip(
                  context,
                  key: Key('need653_else_$i'),
                  label: _placeLabel(others[i]),
                  country: others[i].country,
                  selected: false,
                  color: _accent,
                  onTap: () => c.choosePlace(others[i]),
                ),
            ],
          ),
        ],
        Wrap(
          spacing: 14.w,
          children: [
            PawButton(
              pill667: true,
              key: const Key('need653_unknown_country'),
              label: 'need653_change_country'.tr,
              kind: PawButtonKind.link,
              color: D667.accent(context, _accent),
              compact: true,
              expand: false,
              onTap: () => _openCountrySheet(context),
            ),
            PawButton(
              pill667: true,
              key: const Key('need653_unknown_city'),
              label: (c.cityMode.value ? 'need653_type_code' : 'need653_type_city').tr,
              kind: PawButtonKind.link,
              color: D667.accent(context, _accent),
              compact: true,
              expand: false,
              onTap: () => _switchCityMode(!c.cityMode.value),
            ),
          ],
        ),
      ],
    );
  }

  // ── 652 : oublis et ville du code postal ──────────────────────────────

  /// Cadre rouge autour d'un groupe oublié (les puces de l'animal).
  Widget _missFrame(BuildContext context, {required bool on, required Widget child}) =>
      AnimatedContainer(
        key: const Key('need652_animal_frame'),
        duration: const Duration(milliseconds: 220),
        padding: on ? EdgeInsets.all(8.w) : EdgeInsets.zero,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(18),
          border: on ? Border.all(color: entryDanger667(context), width: 1.8) : null,
        ),
        child: child,
      );

  String _cityLabel(Place652 p) =>
      p.region.isNotEmpty && p.region != p.city ? '${p.city} (${p.region})' : p.city;

  // 653 — ville-État (Monaco, Luxembourg) : « Monaco », pas « Monaco, Monaco ».
  String _placeLabel(Place652 p) {
    final String country = countryName650(p.country);
    if (p.city.trim().toLowerCase() == country.trim().toLowerCase()) return p.city;
    return p.region.isNotEmpty && p.region != p.city
        ? '${p.city} (${p.region}), $country'
        : '${p.city}, $country';
  }

  /// « 📍 Saint-Laurent-du-Var, France  ·  Pas ça ? » — et, si le même code
  /// existe dans le pays de la langue de l'app, « Ou plutôt ici ? ».
  Widget _placeLine(BuildContext context, Place652 p, [List<Place652> homeAlt = const []]) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          key: const Key('need652_place_line'),
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: 6.w,
          children: [
            InterText(
              key: const Key('need652_place_text'),
              text: _placeLabel(p), // ZOE P3 — sans drapeau émoji
              fontSize: 13.5.sp,
              fontWeight: FontWeight.w700,
              color: AppColors.textPrimary(context),
              maxLines: 2,
            ),
            PawButton(
              pill667: true,
              key: const Key('need652_not_this'),
              label: 'need652_not_this'.tr,
              kind: PawButtonKind.link,
              color: D667.accent(context, _accent),
              compact: true,
              expand: false,
              onTap: () => _openNotThisSheet(context),
            ),
          ],
        ),
        if (homeAlt.isNotEmpty) ...[
          InterText(
            text: 'need653_or_rather'.tr,
            fontSize: 12.5.sp,
            fontWeight: FontWeight.w600,
            color: AppColors.textSecondary(context),
          ),
          SizedBox(height: 6.h),
          Wrap(
            spacing: 8.w,
            runSpacing: 8.h,
            children: [
              for (var i = 0; i < homeAlt.length; i++)
                _chip(
                  context,
                  key: Key('need653_home_alt_$i'),
                  label: _placeLabel(homeAlt[i]),
                  country: homeAlt[i].country,
                  selected: false,
                  color: _accent,
                  onTap: () => c.choosePlace(homeAlt[i]),
                ),
            ],
          ),
        ],
      ],
    );
  }

  /// Plusieurs villes (ou une grande ville à toucher) : une petite liste.
  Widget _placeChoice(BuildContext context, List<Place652> places, Place652? chosen) {
    return Column(
      key: const Key('need652_place_choice'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        InterText(
          text: (c.cityQuery ? 'need653_tap_city' : 'need652_city_pick').tr,
          fontSize: 12.5.sp,
          fontWeight: FontWeight.w600,
          color: AppColors.textSecondary(context),
          maxLines: 2,
        ),
        SizedBox(height: 8.h),
        Wrap(
          spacing: 8.w,
          runSpacing: 8.h,
          children: [
            for (var i = 0; i < places.length; i++)
              _chip(
                context,
                key: Key('need652_place_$i'),
                // Le pays est déjà affiché au-dessus : on ne le répète pas
                // sur chaque ville (sauf ville d'un autre pays, ancien serveur).
                label: places[i].country == c.country.toUpperCase()
                    ? _cityLabel(places[i])
                    : _placeLabel(places[i]),
                icon: PawIcon.pin,
                selected: chosen == places[i],
                color: _accent,
                onTap: () {
                  if (places[i].postalCode.isEmpty && places[i].postalCodes.length > 1) {
                    _postalFocus.unfocus(); // le clavier repasse aux chiffres
                  }
                  c.choosePlace(places[i]);
                },
              ),
          ],
        ),
        Align(
          alignment: Alignment.centerLeft,
          child: PawButton(
            pill667: true,
            key: const Key('need652_not_this'),
            label: 'need652_not_this'.tr,
            kind: PawButtonKind.link,
            color: D667.accent(context, _accent),
            compact: true,
            expand: false,
            onTap: () => _openNotThisSheet(context),
          ),
        ),
      ],
    );
  }

  // ── « C'est bien là ? » (650) ─────────────────────────────────────────

  Widget _confirmPlace(BuildContext context) {
    final sug = c.placeSuggestion.value;
    final ink = AppColors.textPrimary(context);
    final muted = AppColors.textSecondary(context);
    final accent = D667.accent(context, _accent);
    final city = sug?.city ?? '';
    final iso = sug?.country ?? '';
    final code = (sug?.postalCode ?? '').isNotEmpty
        ? sug!.postalCode
        : c.postalController.text.trim();
    return Column(
      key: const Key('need650_place'),
      children: [
        SizedBox(height: 24.h),
        Container(
          width: 84.w,
          height: 84.w,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: AppColors.softTint(accent, 0.14),
            shape: BoxShape.circle,
          ),
          child: PawIconWidget(PawIcon.pin, size: 42.sp, color: D667.accent(context, AppColors.primaryColor)),
        ),
        SizedBox(height: 18.h),
        PoppinsText(
          key: const Key('need650_place_title'),
          text: 'need650_place_title'.tr,
          fontSize: 24.sp,
          fontWeight: FontWeight.w800,
          color: ink,
          textAlign: TextAlign.center,
          maxLines: 2,
        ),
        SizedBox(height: 10.h),
        InterText(
          key: const Key('need650_place_line'),
          text: 'need650_place_line'
              .tr
              .replaceAll('{city}', city)
              .replaceAll('{country}', countryName650(iso)),
          fontSize: 15.sp,
          fontWeight: FontWeight.w600,
          color: ink,
          textAlign: TextAlign.center,
          maxLines: 5,
        ),
        SizedBox(height: 16.h),
        Container(
          width: double.infinity,
          padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 12.h),
          decoration: BoxDecoration(
            color: AppColors.card(context),
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: AppColors.divider(context)),
          ),
          child: Column(
            children: [
              PoppinsText(
                key: const Key('need650_place_code'),
                text: code,
                fontSize: 20.sp,
                fontWeight: FontWeight.w800,
                color: accent,
                textAlign: TextAlign.center,
              ),
              SizedBox(height: 2.h),
              InterText(
                text: '$city · ${countryName650(iso)}',
                fontSize: 13.5.sp,
                fontWeight: FontWeight.w600,
                color: ink,
                textAlign: TextAlign.center,
                maxLines: 3,
              ),
            ],
          ),
        ),
        SizedBox(height: 12.h),
        InterText(
          text: 'need650_place_note'.tr,
          fontSize: 12.5.sp,
          color: muted,
          textAlign: TextAlign.center,
          maxLines: 3,
        ),
        // 650d — « Non, ailleurs » : les autres lieux où ce code existe. Un
        // appui = la même demande, placée là.
        if (c.showAlternatives.value && (sug?.alternatives.isNotEmpty ?? false)) ...[
          SizedBox(height: 20.h),
          PoppinsText(
            key: const Key('need650_place_alt_title'),
            text: 'need650_place_alt_title'.tr,
            fontSize: 16.sp,
            fontWeight: FontWeight.w800,
            color: ink,
            textAlign: TextAlign.center,
            maxLines: 3,
          ),
          SizedBox(height: 4.h),
          InterText(
            text: 'need650_place_alt_hint'.tr,
            fontSize: 12.5.sp,
            color: muted,
            textAlign: TextAlign.center,
            maxLines: 4,
          ),
          SizedBox(height: 10.h),
          for (final alt in sug!.alternatives)
            Padding(
              padding: EdgeInsets.only(bottom: 8.h),
              child: Material(
                color: AppColors.card(context),
                borderRadius: BorderRadius.circular(18),
                child: InkWell(
                  key: Key('need650_place_alt_${alt.country}'),
                  borderRadius: BorderRadius.circular(18),
                  onTap: () {
                    HapticFeedback.selectionClick();
                    c.confirmAlternative(alt);
                  },
                  child: Container(
                    constraints: BoxConstraints(minHeight: 56.h),
                    padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 10.h),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(18),
                      border: Border.all(color: accent.withValues(alpha: 0.55), width: 1.3),
                    ),
                    child: Row(
                      children: [
                        PawIconWidget(PawIcon.pin, size: 19.sp, color: D667.accent(context, AppColors.primaryColor)),
                        SizedBox(width: 10.w),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              PoppinsText(
                                text: alt.city,
                                fontSize: 15.sp,
                                fontWeight: FontWeight.w700,
                                color: ink,
                                maxLines: 3,
                              ),
                              InterText(
                                text: countryName650(alt.country),
                                fontSize: 13.sp,
                                fontWeight: FontWeight.w600,
                                color: muted,
                                maxLines: 2,
                              ),
                            ],
                          ),
                        ),
                        Icon(Icons.chevron_right_rounded, color: accent, size: 22.sp),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ],
      ],
    );
  }

  OutlineInputBorder _border(Color color, double w) => OutlineInputBorder(
        borderRadius: BorderRadius.circular(18),
        borderSide: BorderSide(color: color, width: w),
      );

  Widget _err(String key) => Padding(
        padding: EdgeInsets.only(top: 6.h),
        child: InterText(
          key: Key('${key}_msg'),
          text: key.tr,
          fontSize: 12.5.sp,
          fontWeight: FontWeight.w600,
          color: entryDanger667(context),
        ),
      );

  // ── compte ────────────────────────────────────────────────────────────

  Widget _account(BuildContext context, QuickPhase649 phase, EmailGatePhase efPhase) {
    final ink = AppColors.textPrimary(context);
    final muted = AppColors.textSecondary(context);
    final err = c.publishError.value;
    final accent = D667.accent(context, _accent);
    if (phase == QuickPhase649.publishing) {
      return Padding(
        key: const Key('need649_publishing'),
        padding: EdgeInsets.only(top: 80.h),
        child: Center(
          child: Column(
            children: [
              SizedBox(
                width: 34.w,
                height: 34.w,
                child: CircularProgressIndicator(color: accent, strokeWidth: 3),
              ),
              SizedBox(height: 18.h),
              PoppinsText(
                text: 'need649_publishing'.tr,
                fontSize: 16.sp,
                fontWeight: FontWeight.w700,
                color: ink,
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      );
    }
    final isCode = efPhase == EmailGatePhase.code;
    final nameErr = c.firstNameError.value;
    // Boîte déjà confirmée (Google / Apple sans nom, retour sur le code) : le
    // message dit qu'il ne manque QUE le prénom.
    final nameAsked = efPhase == EmailGatePhase.done;
    final social = c.socialBusy.value;
    return Column(
      key: const Key('need649_account'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (!isCode)
          EntryHero667(
            title: 'need649_acc_title'.tr,
            // 650 — boîte déjà confirmée (Google / Apple, retour après le
            // code) : on ne promet plus « on t'envoie un code ».
            sub: (efPhase == EmailGatePhase.done &&
                        c.emailFirst.hasProofFor(c.emailController.text)
                    ? 'need650_acc_sub_confirmed'
                    : 'need649_acc_sub')
                .tr,
            pose: RexPose667.heart,
          ),
        if (!isCode) ...[
          EntryField667(
            label: 'need650_first_name_label'.tr,
            error: nameErr,
            child: TextField(
              key: const Key('need650_first_name'),
              controller: c.firstNameController,
              keyboardType: TextInputType.name,
              textCapitalization: TextCapitalization.words,
              textInputAction: TextInputAction.next,
              autocorrect: false,
              autofillHints: const [AutofillHints.givenName],
              inputFormatters: [LengthLimitingTextInputFormatter(40)],
              cursorColor: _accent,
              style: entryText667(context),
              decoration: entryInput667(context, hint: 'need650_first_name_hint'.tr),
            ),
          ),
          SizedBox(height: 6.h),
          nameErr
              ? _err(nameAsked ? 'need650_name_needed' : 'need650_first_name_err')
              : InterText(
                  text: 'need650_first_name_why'.tr,
                  fontSize: 12.sp,
                  color: muted,
                  maxLines: 2,
                ),
          SizedBox(height: 16.h),
        ],
        isCode
            ? EmailFirstCodeStep(ef: c.emailFirst, accent: accent)
            : EmailFirstEmailStep(
                ef: c.emailFirst,
                accent: accent,
                onLogin: () => Get.to(() => const LoginScreen()),
                showHeader: false,
              ),
        if (err.isNotEmpty)
          Padding(
            padding: EdgeInsets.only(top: 12.h),
            child: InterText(
              key: const Key('need649_publish_error'),
              text: err,
              fontSize: 13.sp,
              fontWeight: FontWeight.w600,
              color: entryDanger667(context),
              maxLines: 4,
            ),
          ),
        if (!isCode) ...[
          SizedBox(height: 22.h),
          Row(
            children: [
              Expanded(child: Divider(color: AppColors.divider(context))),
              Padding(
                padding: EdgeInsets.symmetric(horizontal: 10.w),
                child: InterText(text: 'need649_or'.tr, fontSize: 12.sp, color: muted),
              ),
              Expanded(child: Divider(color: AppColors.divider(context))),
            ],
          ),
          SizedBox(height: 12.h),
          if (Platform.isIOS) ...[
            EntrySocial667(
              key: const Key('need649_apple'),
              label: 'auth569_apple_continue'.tr,
              icon: Icons.apple,
              loading: social == 'apple',
              onTap: () => _social('apple'),
            ),
            SizedBox(height: 10.h),
          ],
          EntrySocial667(
            key: const Key('need649_google'),
            label: 'auth569_google_continue'.tr,
            image: AppImages.googleIcon,
            loading: social == 'google',
            onTap: () => _social('google'),
          ),
          SizedBox(height: 8.h),
          InterText(
            text: 'need650_social_note'.tr,
            fontSize: 11.5.sp,
            color: muted,
            maxLines: 3,
          ),
        ],
      ],
    );
  }

  // ── bouton du bas ─────────────────────────────────────────────────────

  Widget _bottom(BuildContext context, QuickPhase649 phase, EmailGatePhase efPhase) {
    if (phase == QuickPhase649.publishing) return const SizedBox.shrink();
    if (phase == QuickPhase649.confirmPlace) {
      return Container(
        padding: EdgeInsets.fromLTRB(
            16, 8, 16, 12 + appBottomInsetInsideSafeArea(context)),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            PawButton(
              pill667: true,
              key: const Key('need650_place_yes'),
              label: 'need650_place_yes'.tr,
              color: _accent,
              action: PawButtonAction.send,
              onTap: c.confirmPlace,
            ),
            // 650d — d'autres lieux existent pour ce code : « Non, ailleurs ».
            if ((c.placeSuggestion.value?.alternatives.isNotEmpty ?? false) &&
                !c.showAlternatives.value) ...[
              SizedBox(height: 8.h),
              PawButton(
                pill667: true,
                key: const Key('need650_place_no'),
                label: 'need650_place_no'.tr,
                kind: PawButtonKind.secondary,
                color: _accent,
                onTap: _askElsewhere,
              ),
            ],
            SizedBox(height: 8.h),
            PawButton(
              pill667: true,
              key: const Key('need650_place_fix'),
              label: 'need650_place_fix'.tr,
              kind: PawButtonKind.secondary,
              color: _accent,
              onTap: c.fixPostal,
            ),
          ],
        ),
      );
    }
    final busy = c.emailFirst.busy.value || c.socialBusy.value.isNotEmpty;
    final hasError = c.publishError.value.isNotEmpty;
    final String label;
    if (phase == QuickPhase649.form) {
      label = 'need649_publish'.tr;
    } else if (efPhase == EmailGatePhase.code) {
      label = 'ef_code_cta'.tr;
    } else if (efPhase == EmailGatePhase.done) {
      label = hasError ? 'need649_retry'.tr : 'need649_publish'.tr;
    } else {
      label = 'ef_email_cta'.tr;
    }
    // 652 — « Encore 1 chose : les dates » : dès qu'il ne reste qu'une ou
    // deux choses, ou après un premier appui.
    String hint = '';
    if (phase == QuickPhase649.form) {
      c.postalText.value; // l'Obx suit aussi la saisie du code postal
      final left = c.missingNow;
      if (left.isNotEmpty && (c.triedSubmit.value || left.length <= 2)) {
        hint = leftHint652(left);
      }
    }
    final tried = c.triedSubmit.value;
    // 663 (G5) — promenade : le créneau EXACT juste au-dessus du bouton qui publie (formulaire prêt, puis
    // dernière étape quand la boîte est déjà confirmée), comme le formulaire connecté. Le parcours sans compte
    // ne demande pas de prix (chaque promeneur propose le sien) : le résumé n'en porte pas. Clavier ouvert, il
    // s'efface pour laisser la place à la saisie.
    c.start.value;
    c.walkStart663.value;
    c.walkHm663.value;
    c.walkMinutes663.value;
    final bool ready663 =
        phase == QuickPhase649.form ? c.missingNow.isEmpty : efPhase == EmailGatePhase.done;
    // Le jour sur sa ligne, puis « heures · durée » (même présentation que le formulaire connecté).
    final String recap663 = ready663 && MediaQuery.viewInsetsOf(context).bottom == 0
        ? slotOnTwoLines663(c.slotSummary663(Get.locale?.languageCode))
        : '';
    return Container(
      padding: EdgeInsets.fromLTRB(
          16, 8, 16, 12 + appBottomInsetInsideSafeArea(context)),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (recap663.isNotEmpty)
            Padding(
              padding: EdgeInsets.only(bottom: 8.h),
              child: Container(
                key: const Key('need663_recap'),
                width: double.infinity,
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                decoration: BoxDecoration(
                  color: P662.pale(context, _accent),
                  borderRadius: BorderRadius.circular(18),
                ),
                child: Text(
                  recap663,
                  maxLines: 4,
                  style: P662.strong(context, color: P662.chipFg(context), size: 13.5),
                ),
              ),
            ),
          if (hint.isNotEmpty)
            Padding(
              padding: EdgeInsets.only(bottom: 8.h),
              child: InterText(
                key: const Key('need652_left_hint'),
                text: hint,
                fontSize: 12.5.sp,
                fontWeight: FontWeight.w700,
                color: tried ? entryDanger667(context) : AppColors.textSecondary(context),
                textAlign: TextAlign.center,
                maxLines: 2,
              ),
            ),
          Primary661(
            key: const Key('need649_primary'),
            label: label,
            accent: _accent,
            loading: busy,
            onTap: busy ? null : (phase == QuickPhase649.form ? _onPublishTap : c.submitAccount),
          ),
        ],
      ),
    );
  }
}

/// 650 — nom du pays en toutes lettres, dans la langue de l'app (les 14 pays
/// où le serveur sait placer un code postal) ; à défaut le code ISO.
String countryName650(String iso) {
  final c = iso.trim().toUpperCase();
  if (!kPlaceCountries650.contains(c) && !kCountries653.contains(c)) return c;
  return 'need650_country_$c'.tr;
}

/// Deux points : « ta demande » puis « ton e-mail ».
/// ZOE P3 / NORME_DESIGN (06/12) — le pays par son code (« FR ») dans une
/// pastille à la couleur de la marque, à la place du drapeau émoji.
class CountryCode655 extends StatelessWidget {
  const CountryCode655(this.iso, {super.key});
  final String iso;

  @override
  Widget build(BuildContext context) {
    final String code = iso.trim().toUpperCase();
    return Container(
      width: 30.w,
      alignment: Alignment.center,
      padding: EdgeInsets.symmetric(vertical: 3.h),
      decoration: BoxDecoration(
        color: D667.tint(context, AppColors.primaryColor),
        borderRadius: BorderRadius.circular(6.r),
      ),
      child: InterText(
        text: code.length == 2 ? code : '?',
        fontSize: 11.sp,
        fontWeight: FontWeight.w800,
        color: D667.onTint(context, AppColors.primaryColor),
      ),
    );
  }
}
