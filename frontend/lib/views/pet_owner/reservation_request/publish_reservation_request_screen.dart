
import 'package:hopetsit/utils/owner_price661.dart';
import 'package:hopetsit/utils/duration_label656.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:hopetsit/widgets/net_image620.dart';
import 'package:flutter/foundation.dart' show defaultTargetPlatform;
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter/services.dart';
import 'package:hopetsit/widgets/paw_icons.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:intl/intl.dart';
import 'package:hopetsit/controllers/publish_reservation_request_controller.dart';
import 'package:hopetsit/models/pet_model.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/dates620.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/widgets/dates620_widgets.dart';
import 'package:hopetsit/widgets/app_switch.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/city_location_picker.dart';
import 'package:hopetsit/utils/postal_code2310.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/custom_text_field.dart';
import 'package:hopetsit/views/profile/my_pets_screen.dart';
import 'package:hopetsit/views/profile/widgets/contact_info_gate.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/publish_draft600.dart';
import 'package:hopetsit/utils/service_location587.dart';
import 'package:hopetsit/widgets/app_dialog_kit.dart';

class PublishReservationRequestScreen extends StatefulWidget {
  const PublishReservationRequestScreen({
    super.key,
    this.editPost,
    this.initialServiceType,
    this.targetProvider,
  });

  /// 620 — demande lancée depuis la PawMap (fiche d'un membre → « Demander à
  /// … ») : même formulaire, prestataire visé en bandeau, services
  /// limités à ceux qu'il propose, estimation avec SON tarif.
  final TargetProvider620? targetProvider;

  /// v571 — type de service pré-sélectionné (grandes cartes de l'accueil).
  /// Ignoré en mode « Modifier ».
  final String? initialServiceType;

  /// v441 — quand non null, l'écran ouvre le formulaire de publication en mode
  /// « Modifier » : pré-rempli avec l'annonce existante, et l'enregistrement
  /// met à jour le post au lieu d'en créer un nouveau. Réservé à l'owner et
  /// uniquement tant que la réservation n'est pas payée (gardé côté backend).
  final PostModel? editPost;

  @override
  State<PublishReservationRequestScreen> createState() =>
      _PublishReservationRequestScreenState();
}

class _PublishReservationRequestScreenState
    extends State<PublishReservationRequestScreen> {
  late final PublishReservationRequestController controller;

  /// v610 NEO — ancres des 4 étapes obligatoires : un appui sur « Il manque :
  /// … » fait défiler jusqu'à l'étape concernée.
  final List<GlobalKey> _stepKeys =
      List<GlobalKey>.generate(5, (int i) => GlobalKey(debugLabel: 'step${i + 1}'));

  int? _stepForMissing(String field) {
    switch (field) {
      case 'pet':
      case 'species':
        return 0;
      case 'serviceType':
      case 'duration':
      case 'venue':
      case 'serviceLocation':
      case 'meetingPoint':
        return 1;
      case 'startDate':
      case 'walkDate': // 613 — jour d'une promenade
      case 'endDate':
      case 'startTime':
      case 'endTime':
      case 'dateMode': // 620
        return 2;
      case 'price': // 661
        return 3;
      case 'city':
      case 'cityPick':
      case 'postal':
        return 4;
      default:
        return null;
    }
  }

  void _goToMissing(String field) {
    final i = _stepForMissing(field);
    final ctx = i == null ? null : _stepKeys[i].currentContext;
    if (ctx == null) return;
    Scrollable.ensureVisible(ctx,
        duration: const Duration(milliseconds: 380),
        curve: Curves.easeOutCubic,
        alignment: 0.08);
  }

  @override
  void initState() {
    super.initState();
    controller = Get.put(
      PublishReservationRequestController(
        editPost: widget.editPost,
        targetProvider: widget.targetProvider,
      ),
    );
    _priceFocus661.addListener(() {
      if (mounted) setState(() {});
    });
    final preset = widget.initialServiceType;
    if (preset != null && widget.editPost == null) {
      controller.selectServiceType(preset);
    }
    // v600 NEO — une demande interrompue (retour arrière, app fermée) est
    // proposée : « Reprendre ma demande ? ». Avant, tout était perdu.
    if (controller.pendingDraft != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _offerDraft());
    }
  }

  Future<void> _offerDraft() async {
    if (!mounted || controller.pendingDraft == null) return;
    final bool? resume = await showAppConfirmDialog(
      context,
      title: 'neo600_draft_title'.tr,
      message: 'neo600_draft_message'.tr,
      confirmLabel: 'neo600_draft_resume'.tr,
      cancelLabel: 'neo600_draft_restart'.tr,
      icon: Icons.history_rounded,
      accent: AppColors.primaryColor,
      barrierDismissible: false,
    );
    if (!mounted) return;
    if (resume == true) {
      controller.restoreDraft();
    } else {
      controller.discardDraft();
    }
  }

  /// 661 (ZOE, phase 3 n°3) — champ du prix : « OK » au-dessus du clavier
  /// (iOS : le pavé numérique n'a pas de touche Entrée), fermeture au toucher
  /// hors du champ, et barre « Publier » remontée au-dessus du clavier.
  final FocusNode _priceFocus661 = FocusNode();

  @override
  void dispose() {
    _priceFocus661.dispose();
    if (Get.isRegistered<PublishReservationRequestController>()) {
      Get.delete<PublishReservationRequestController>();
    }
    super.dispose();
  }

  // ── 661 (B) — palette sobre : ivoire, blanc, anthracite, UNE couleur
  // d'accent (l'orange de la marque) pour ce qui est choisi ; le vert ne sert
  // qu'à dire « c'est rempli ». Mode sombre : couleurs du thème.
  // 661 (PAM, finition) — mêmes jetons que le kit commun `ui661.dart`
  // (Payer, candidats, accueil, Mes candidatures, comptes bancaires).
  Color get _bg => U661.bg(context);
  Color get _surface => U661.surface(context);
  Color get _line => U661.line(context);
  Color get _ink => U661.ink(context);
  Color get _muted => U661.soft(context);
  Color get _field => U661.quiet(context);
  static const Color _accent = Color(0xFFC92A12);
  static const Color _ok = Color(0xFF16A34A);

  @override
  Widget build(BuildContext context) {
    // 661 (B, décisions de Daniel du 10/12, refonte « repensée » de 22 h 40) :
    // quatre questions courtes sur UN écran — Pour qui ? · Quel service ? ·
    // Quand ? · Ton prix — puis la ville (une ligne), le facultatif replié
    // sous « Ajouter des précisions », et la barre fixe « Il manque… / Tout
    // est prêt » + « Publier ma demande ». Fond ivoire, sans motif.
    return Scaffold(
      backgroundColor: _bg,
      appBar: AppBar(
        backgroundColor: _bg,
        elevation: 0,
        scrolledUnderElevation: 0,
        surfaceTintColor: Colors.transparent,
        iconTheme: IconThemeData(color: _ink),
        centerTitle: true,
        toolbarHeight: 48,
        title: PoppinsText(
          // v441 — titre adapté au mode (création vs « Modifier »).
          text: controller.isEditMode
              ? 'edit_post_title'.tr
              : 'publish_request_title'.tr,
          fontSize: 16.sp,
          fontWeight: FontWeight.w700,
          color: _ink,
        ),
      ),
      body: Backdrop661(accent: _accent, child: SafeArea(
        bottom: false,
        child: SingleChildScrollView(
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          padding: EdgeInsets.fromLTRB(16.w, 4.h, 16.w, 20.h),
          child: Form(
            key: controller.formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // 620 — prestataire visé depuis la PawMap.
                if (widget.targetProvider != null) ...[
                  TargetProviderBanner620(provider: widget.targetProvider!),
                  SizedBox(height: 8.h),
                ],
                // ── Pour qui ? ───────────────────────────────────────────
                KeyedSubtree(key: _stepKeys[0], child: Obx(() => _card661(
                      key: const Key('dem661_animal'),
                      title: 'dem661_t_animal'.tr,
                      done: controller.stepPetsDone,
                      error: _err661(const <String>['pet', 'species']),
                      trailing: controller.usesSpeciesPills ? _countStepper661() : null,
                      child: _buildPets661(),
                    ))),
                SizedBox(height: 8.h),
                // ── Quel service ? (durée et lieu par défaut) ────────────
                KeyedSubtree(key: _stepKeys[1], child: Obx(() => _card661(
                      key: const Key('dem661_service'),
                      title: 'dem661_t_service'.tr,
                      done: controller.stepServiceDone,
                      error: _err661(const <String>[
                        'serviceType', 'duration', 'venue', 'serviceLocation', 'meetingPoint',
                      ]),
                      child: _buildService661(),
                    ))),
                SizedBox(height: 8.h),
                // ── Quand ? (la date ; l'heure est facultative) ──────────
                KeyedSubtree(key: _stepKeys[2], child: Obx(() => _card661(
                      key: const Key('dem661_when'),
                      title: 'dem661_t_when'.tr,
                      done: controller.stepDatesDone,
                      error: _err661(const <String>['startDate', 'walkDate', 'endDate', 'dateMode']),
                      child: _buildWhen661(),
                    ))),
                SizedBox(height: 8.h),
                // ── Ton prix (bloc 661 : Prix / Frais / Total) ───────────
                KeyedSubtree(key: _stepKeys[3], child: Obx(() => _card661(
                      key: const Key('budget587_section'),
                      title: 'dem661_t_price'.tr,
                      done: controller.budgetAmount != null,
                      error: _err661(const <String>['price']),
                      optional: !controller.priceIsRequired661,
                      child: _buildBudgetSection(),
                    ))),
                SizedBox(height: 8.h),
                // ── Ville (préremplie depuis le profil : une ligne) ──────
                KeyedSubtree(key: _stepKeys[4], child: Obx(() => _buildCity661())),
                SizedBox(height: 6.h),
                // ── Facultatif, replié ───────────────────────────────────
                Obx(() => _buildMore661()),
              ],
            ),
          ),
        ),
      )),
      bottomNavigationBar: _buildStickyBar(),
    );
  }

  /// 661 — le bloc a un oubli marqué (après un appui sur « Publier »).
  bool _err661(List<String> fields) {
    if (!controller.triedSubmit661.value) return false;
    final all = controller.missingAll661;
    return fields.any(all.contains);
  }

  /// 661 — carte blanche, filet fin, pas d'ombre : la question en titre, une
  /// coche verte quand c'est rempli, un filet rouge quand c'est oublié.
  Widget _card661({
    Key? key,
    required String title,
    required Widget child,
    bool done = false,
    bool error = false,
    bool optional = false,
    Widget? trailing,
  }) {
    return Container(
      key: key,
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 14),
      decoration: BoxDecoration(
        color: _surface,
        borderRadius: BorderRadius.circular(U661.rCard),
        border: Border.all(
          color: error ? AppColors.errorColor : _line,
          width: error ? 1.5 : 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(title, style: T661.cardTitle(context).copyWith(fontSize: 16)),
              ),
              if (optional)
                Padding(
                  padding: EdgeInsets.only(left: 6.w),
                  child: InterText(
                    text: 'v565_pub_optional'.tr,
                    fontSize: 11.sp,
                    fontWeight: FontWeight.w600,
                    color: _muted,
                  ),
                ),
              if (done)
                Padding(
                  padding: EdgeInsets.only(left: 6.w, right: trailing == null ? 0 : 8.w),
                  child: Icon(Icons.check_circle_rounded, size: 18.sp, color: _ok),
                ),
              if (trailing != null) trailing,
            ],
          ),
          const SizedBox(height: 10),
          child,
        ],
      ),
    );
  }

  /// 661 — puce de choix sobre : blanche à filet fin, accent quand choisie.
  Widget _chip661({
    required Key key,
    required String label,
    required bool selected,
    required VoidCallback? onTap,
    Widget? leading,
  }) {
    return Semantics(
      button: true,
      selected: selected,
      label: label,
      excludeSemantics: true,
      child: GestureDetector(
        key: key,
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 140),
          // 661 (PAM, finition) — puce du kit : rayon 12, ≥ 44, neutre au
          // repos ; choisie = teinte légère + filet + texte de l'accent.
          constraints: const BoxConstraints(minHeight: U661.hTap),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          decoration: BoxDecoration(
            color: selected ? U661.accentTint(context, _accent) : _surface,
            borderRadius: BorderRadius.circular(U661.rChip),
            border: Border.all(color: selected ? U661.accentLine(context, _accent) : _line),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (leading != null) ...[leading, const SizedBox(width: 6)],
              Text(
                label,
                maxLines: 1,
                style: T661.bodyStrong(context,
                        color: selected ? U661.accentText(context, _accent) : _ink)
                    .copyWith(fontSize: 14, fontWeight: selected ? FontWeight.w600 : FontWeight.w500),
              ),
            ],
          ),
        ),
      ),
    );
  }

  /// 661 — « − » / « + » sans cercle (zone d'appui 44 × 40), dans une
  /// capsule crème discrète (PAM, finition : le compteur était lourd).
  Widget _roundBtn661({required Key key, required IconData icon, required VoidCallback? onTap, required String tip}) {
    return Semantics(
      button: true,
      label: tip,
      child: GestureDetector(
        key: key,
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: SizedBox(
          width: 44,
          height: 40,
          child: Icon(icon, size: 18, color: onTap == null ? _line : _muted),
        ),
      ),
    );
  }

  /// 661 — « − 1 + » à droite du titre (sans fiche animal).
  Widget _countStepper661() {
    final count = controller.animalCount.value;
    return Container(
      height: 40,
      decoration: BoxDecoration(color: _field, borderRadius: BorderRadius.circular(999)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          _roundBtn661(
            key: const Key('neo600_count_minus'),
            icon: Icons.remove_rounded,
            tip: '-',
            onTap: count > 1 ? () => controller.setAnimalCount(count - 1) : null,
          ),
          SizedBox(
            width: 18,
            child: Center(
              child: PoppinsText(
                key: const Key('neo600_count_value'),
                text: '$count',
                fontSize: 15,
                fontWeight: FontWeight.w600,
                color: _ink,
              ),
            ),
          ),
          _roundBtn661(
            key: const Key('neo600_count_plus'),
            icon: Icons.add_rounded,
            tip: '+',
            onTap: count < PublishReservationRequestController.maxAnimalCount
                ? () => controller.setAnimalCount(count + 1)
                : null,
          ),
        ],
      ),
    );
  }

  /// 661 — « Pour qui ? » : ses animaux (photo + prénom, déjà coché s'il n'y
  /// en a qu'un), sinon l'espèce, sur une ligne qui défile.
  Widget _buildPets661() {
    if (controller.isPetsLoading.value) {
      return SizedBox(
        height: 40.h,
        child: const Center(child: CircularProgressIndicator(strokeWidth: 2)),
      );
    }
    final List<Widget> pills;
    if (controller.myPets.isEmpty) {
      final selected = controller.animalTypes;
      pills = <Widget>[
        for (final s in kAnimalSpecies600)
          _chip661(
            key: Key('neo600_species_$s'),
            label: animalSpeciesI18nKey600(s).tr,
            selected: selected.contains(s),
            onTap: () => controller.toggleSpecies(s),
          ),
      ];
    } else {
      pills = <Widget>[
        for (final p in controller.myPets)
          _chip661(
            key: Key('dem661_pet_${p.id}'),
            label: p.petName.trim().isEmpty ? animalSpeciesI18nKey600(p.category).tr : p.petName,
            selected: controller.selectedPetIds.contains(p.id),
            onTap: () => controller.selectPet(p.id),
            leading: CircleAvatar(
              radius: 13.r,
              backgroundColor: _field,
              backgroundImage: p.avatar.url.isNotEmpty
                  ? CachedNetworkImageProvider(p.avatar.url, maxWidth: 120) as ImageProvider
                  : null,
              onBackgroundImageError: p.avatar.url.isNotEmpty ? netImageOnError620 : null,
              child: p.avatar.url.isEmpty
                  ? PawIconWidget(petSpeciesPawIcon(p.category), size: 14.sp, color: _muted)
                  : null,
            ),
          ),
      ];
    }
    return Column(
      key: controller.myPets.isEmpty ? const Key('neo600_species_section') : null,
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        // 661 (PAM, finition) — toutes les espèces visibles, sur deux lignes
        // si besoin (plus de « Reptil… » coupé au bord).
        Wrap(
          spacing: U661.s1,
          runSpacing: U661.s1,
          children: pills,
        ),
        if (controller.petSelectionError.value && !controller.stepPetsDone) ...[
          SizedBox(height: 6.h),
          InterText(
            key: const Key('neo600_species_error'),
            text: controller.myPets.isEmpty
                ? 'neo600_species_required'.tr
                : 'publish_request_select_pet_required'.tr,
            fontSize: 11.5.sp,
            fontWeight: FontWeight.w600,
            color: AppColors.errorColor,
          ),
        ],
      ],
    );
  }

  /// 661 — « Quel service ? » : tuiles basses, 2 par ligne, une seule couleur
  /// de sélection ; durée de promenade et lieu déjà choisis (modifiables).
  Widget _buildService661() {
    final types = controller.serviceTypes;
    final st = controller.selectedServiceType.value;
    Widget tile(Map<String, String> t) {
      final value = t['value']!;
      final selected = st == value;
      final offered = controller.serviceOffered(value);
      return Opacity(
        opacity: offered ? 1 : 0.45,
        child: Semantics(
          button: true,
          selected: selected,
          label: t['label'],
          excludeSemantics: true,
          child: GestureDetector(
            key: Key('dates620_service_$value'),
            behavior: HitTestBehavior.opaque,
            onTap: offered ? () => controller.selectServiceType(value) : null,
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 140),
              // 661 (PAM, finition) — même hauteur pour toutes les tuiles,
              // libellé sur UNE ligne (réduit au besoin, jamais coupé), même
              // graisse choisie ou non (sinon « multi-jours » passait à la ligne).
              height: 48,
              padding: const EdgeInsets.symmetric(horizontal: 14),
              decoration: BoxDecoration(
                color: selected ? U661.accentTint(context, _accent) : _surface,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: selected ? U661.accentLine(context, _accent) : _line),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  PawIconWidget(_serviceIcon(value), size: 19,
                      color: selected ? U661.accentText(context, _accent) : U661.muted(context)),
                  const SizedBox(width: 10),
                  Flexible(
                    child: OneLine657(
                      child: Text(
                        t['label']!,
                        maxLines: 1,
                        style: T661.bodyStrong(context,
                                color: selected ? U661.accentText(context, _accent) : _ink)
                            .copyWith(fontSize: 14),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    }

    // 661 (PAM, finition) — tuiles à leur largeur naturelle, même hauteur,
    // libellé sur une ligne ; elles passent à la ligne entières.
    final rows = <Widget>[
      Wrap(
        spacing: U661.s1,
        runSpacing: U661.s1,
        children: [for (final t in types) tile(t)],
      ),
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        ...rows,
        if (controller.shouldShowDuration) ...[
          SizedBox(height: 8.h),
          _buildDuration661(),
        ],
        // 620 — visite à domicile : 1 | 2 visites par jour.
        if (controller.isHomeVisit) ...[
          SizedBox(height: 8.h),
          VisitsPerDayPicker620(
            value: controller.visitsPerDay.value,
            accent: _accent,
            onChanged: controller.selectVisitsPerDay,
          ),
        ],
        if (controller.shouldShowServiceLocation) ...[
          SizedBox(height: 4.h),
          _buildPlace661(),
        ],
      ],
    );
  }

  /// 661 — durée de la promenade en une rangée de puces (une déjà choisie).
  Widget _buildDuration661() {
    final all = <String>[
      ...PublishReservationRequestController.promenadeMinutes,
      ...PublishReservationRequestController.longOutingMinutes,
    ];
    return SingleChildScrollView(
      key: const Key('dem661_duration'),
      scrollDirection: Axis.horizontal,
      child: Row(
        children: [
          for (int i = 0; i < all.length; i++) ...[
            if (i > 0) const SizedBox(width: U661.s1),
            _chip661(
              key: Key('dem661_walk_${all[i]}'),
              label: _formatMinutes(all[i]),
              selected: controller.selectedDuration.value == all[i],
              onTap: () => controller.selectDuration(all[i]),
            ),
          ],
        ],
      ),
    );
  }

  /// 661 — « Chez le gardien · Changer » ; le choix complet (tuiles v587)
  /// s'ouvre en un appui, ou tout seul s'il manque quelque chose.
  Widget _buildPlace661() {
    final st = controller.selectedServiceType.value;
    final open = controller.placeOpen661.value ||
        (controller.serviceLocation.value == 'meeting_point' &&
            controller.meetingPointText.value.trim().isEmpty) ||
        (!controller.serviceLocationDone && controller.triedSubmit661.value);
    if (open && serviceLocationFamily(st) != ServiceLocationFamily.visit) {
      return Padding(
        padding: EdgeInsets.only(top: 6.h),
        child: _buildServiceLocationSection(),
      );
    }
    final label = controller.serviceLocationDone
        ? serviceLocationDisplay(controller.serviceLocationToSend,
            meetingPoint: controller.meetingPointText.value)
        : '';
    final canChange = serviceLocationFamily(st) != ServiceLocationFamily.visit;
    return _lineRow661(
      key: const Key('dem661_place_line'),
      icon: Icons.home_outlined,
      text: label.isEmpty ? serviceLocationTitleKey(st).tr : label,
      actionKey: const Key('dem661_place_change'),
      action: canChange ? 'dem661_place_change'.tr : null,
      onAction: canChange ? () => controller.placeOpen661.value = true : null,
    );
  }

  /// Ligne discrète « icône · texte · action » (lieu, ville, dans la journée).
  Widget _lineRow661({
    Key? key,
    required IconData icon,
    required String text,
    String? action,
    Key? actionKey,
    VoidCallback? onAction,
  }) {
    return Row(
      key: key,
      children: [
        Icon(icon, size: 17, color: U661.muted(context)),
        const SizedBox(width: 10),
        Expanded(
          child: Text(text, maxLines: 3, style: T661.body(context).copyWith(fontSize: 14)),
        ),
        // 661 (PAM, finition) — « Changer », « Préciser l'heure » : lien
        // discret du kit (gris chaud, souligné fin), plus de rouge vif.
        if (action != null)
          GestureDetector(
            key: actionKey,
            behavior: HitTestBehavior.opaque,
            onTap: onAction,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: U661.hTap, minWidth: U661.hTap),
              child: Padding(
                padding: const EdgeInsets.only(left: 10),
                child: Align(
                  alignment: AlignmentDirectional.centerEnd,
                  widthFactor: 1,
                  heightFactor: 1,
                  child: Text(
                    action,
                    style: T661.bodyStrong(context, color: _muted).copyWith(
                      fontSize: 14,
                      decoration: TextDecoration.underline,
                      decorationColor: U661.line(context),
                    ),
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }

  /// 661 — « Quand ? » : la date (ou Du / Au pour plusieurs jours), « Dans la
  /// journée · Préciser l'heure », les dates flexibles en un appui.
  Widget _buildWhen661() {
    final svc = controller.selectedServiceType.value;
    final mode = controller.dateMode.value;
    controller.startDate.value;
    controller.endDate.value;
    controller.startTime.value;
    controller.endTime.value;
    controller.estimate.value;
    controller.estimateLoading.value;
    final flex = controller.flexOpen661.value || mode != DateMode620.exact;
    final twoDays = svc == 'pet_sitting' || svc == 'home_visit';
    final children = <Widget>[];
    if (flex) {
      children.add(DateModeCards620(
        value: mode,
        accent: _accent,
        onChanged: controller.selectDateMode,
      ));
      children.add(SizedBox(height: 8.h));
    }
    if (mode == DateMode620.tbd) {
      children.add(TbdHint620(accent: _accent));
    } else if (mode == DateMode620.approx) {
      children.add(Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: _dateOnlyRow(
              key: const Key('dates620_approx_start'),
              dateText: controller.formattedStartDate.isEmpty
                  ? 'dates620_approx_from'.tr
                  : _short661(controller.startDate.value),
              onTap: () => _pickDate(isStart: true),
              placeholder: controller.formattedStartDate.isEmpty,
            ),
          ),
          SizedBox(width: 6.w),
          Expanded(
            child: _dateOnlyRow(
              key: const Key('dates620_approx_end'),
              dateText: controller.formattedEndDate.isEmpty
                  ? 'dates620_approx_to'.tr
                  : _short661(controller.endDate.value),
              onTap: () => _pickDate(isStart: false),
              placeholder: controller.formattedEndDate.isEmpty,
            ),
          ),
        ],
      ));
    } else {
      final startTxt = twoDays ? _short661(controller.startDate.value) : controller.formattedStartDate;
      final endTxt = twoDays ? _short661(controller.endDate.value) : controller.formattedEndDate;
      if (twoDays) {
        children.add(Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: _dateOnlyRow(
                key: const Key('dem661_day_start'),
                dateText: startTxt.isEmpty ? '${'dem661_from'.tr} …' : '${'dem661_from'.tr} $startTxt',
                onTap: () => _pickDate(isStart: true),
                placeholder: startTxt.isEmpty,
              ),
            ),
            SizedBox(width: 6.w),
            Expanded(
              child: _dateOnlyRow(
                key: const Key('dem661_day_end'),
                dateText: endTxt.isEmpty ? '${'dem661_to'.tr} …' : '${'dem661_to'.tr} $endTxt',
                onTap: () => _pickDate(isStart: false),
                placeholder: endTxt.isEmpty,
              ),
            ),
          ],
        ));
      } else {
        children.add(_dateOnlyRow(
          key: const Key('dem661_day_start'),
          dateText: startTxt.isEmpty ? 'dem661_day'.tr : startTxt,
          onTap: () => _pickDate(isStart: true),
          placeholder: startTxt.isEmpty,
        ));
      }
      children.add(SizedBox(height: 2.h));
      children.add(_buildHours661(svc));
    }
    // Estimation avec le tarif d'un prestataire visé (PawMap) ; sans lui,
    // l'indication de prix est sous « Ton prix ».
    if (widget.targetProvider != null &&
        (controller.estimate.value != null || controller.estimateLoading.value)) {
      children.add(SizedBox(height: 6.h));
      children.add(EstimateLine620(
        estimate: controller.estimate.value,
        loading: controller.estimateLoading.value,
        tbd: controller.isDatesTbd,
        accent: _accent,
      ));
    }
    if (!flex) {
      children.add(GestureDetector(
        key: const Key('dem661_flex'),
        behavior: HitTestBehavior.opaque,
        onTap: () => controller.flexOpen661.value = true,
        child: ConstrainedBox(
          constraints: BoxConstraints(minHeight: 30.h),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.event_repeat_rounded, size: 15.sp, color: _muted),
              SizedBox(width: 8.w),
              Flexible(
                child: InterText(
                  text: 'dem661_flex'.tr,
                  fontSize: 12.5.sp,
                  fontWeight: FontWeight.w500,
                  color: _muted,
                  maxLines: 2,
                ),
              ),
            ],
          ),
        ),
      ));
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: children,
    );
  }

  /// 661 — date courte (« sam. 19 déc. ») pour les cases « Du / Au ».
  String _short661(DateTime? d) {
    if (d == null) return '';
    final lang = Get.locale?.languageCode ?? 'fr';
    try {
      return DateFormat('EEE d MMM', lang).format(d);
    } catch (_) {
      return '${d.day.toString().padLeft(2, '0')}/${d.month.toString().padLeft(2, '0')}';
    }
  }

  /// 661 — heure FACULTATIVE : « Dans la journée · Préciser l'heure » ;
  /// une fois précisée, la (les) case(s) d'heure et une croix pour revenir à
  /// « dans la journée ».
  Widget _buildHours661(String? svc) {
    final open = controller.hoursOpen661.value || !controller.anytime661;
    if (!open) {
      return _lineRow661(
        key: const Key('dem661_anytime'),
        icon: Icons.schedule_rounded,
        text: 'dem661_anytime'.tr,
        actionKey: const Key('dem661_set_hour'),
        action: 'dem661_set_hour'.tr,
        onAction: () => controller.hoursOpen661.value = true,
      );
    }
    final walk = svc == 'dog_walking';
    Widget cell({required Key key, required String label, required String value, required VoidCallback onTap}) {
      final filled = value.isNotEmpty;
      return GestureDetector(
        key: key,
        onTap: onTap,
        behavior: HitTestBehavior.opaque,
        child: Container(
          constraints: const BoxConstraints(minHeight: U661.hTap + 4),
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          decoration: BoxDecoration(
            color: _surface,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: filled ? U661.accentLine(context, _accent) : _line),
          ),
          child: Row(
            children: [
              Icon(Icons.access_time_rounded, size: 16, color: U661.muted(context)),
              SizedBox(width: 6.w),
              Expanded(
                child: InterText(
                  text: filled ? '$label $value' : label,
                  fontSize: 13.sp,
                  fontWeight: filled ? FontWeight.w700 : FontWeight.w500,
                  color: filled ? _ink : _muted,
                  maxLines: 2,
                ),
              ),
            ],
          ),
        ),
      );
    }

    return Padding(
      padding: EdgeInsets.only(top: 6.h),
      child: Row(
        key: const Key('dem661_hours'),
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Expanded(
            child: cell(
              key: const Key('neo610_start_time'),
              label: walk ? 'dem661_hour_walk'.tr : 'dem661_hour_start'.tr,
              value: controller.formattedStartTime,
              onTap: () => _pickTime(isStart: true),
            ),
          ),
          if (!walk) ...[
            SizedBox(width: 6.w),
            Expanded(
              child: cell(
                key: const Key('neo610_end_time'),
                label: 'dem661_hour_end'.tr,
                value: controller.formattedEndTime,
                onTap: () => _pickTime(isStart: false),
              ),
            ),
          ],
          IconButton(
            key: const Key('dem661_hours_clear'),
            tooltip: 'dem661_anytime'.tr,
            constraints: BoxConstraints(minWidth: 44.w, minHeight: 44.w),
            icon: Icon(Icons.close_rounded, size: 18.sp, color: _muted),
            onPressed: () {
              controller.startTime.value = null;
              controller.endTime.value = null;
              controller.hoursOpen661.value = false;
              controller.onDatesChanged();
            },
          ),
        ],
      ),
    );
  }

  /// 661 — ville : une ligne « Paris · 75011 · Changer » quand elle est
  /// connue ; le bloc complet (inchangé : liste, position, code postal)
  /// quand elle manque ou sur « Changer ». Les règles 610 / 619 ne changent
  /// pas.
  Widget _buildCity661() {
    final cityOk = controller.stepCityDone && controller.postalDone;
    final open = controller.cityOpen661.value || !cityOk;
    final err = _err661(const <String>['city', 'cityPick', 'postal']);
    if (!open) {
      final postal = controller.needsPostal ? controller.postalText.value.trim() : '';
      final city = controller.cityText.value.trim();
      return Padding(
        key: const Key('dem661_city_line'),
        padding: EdgeInsets.symmetric(horizontal: 4.w),
        child: _lineRow661(
          icon: Icons.location_on_outlined,
          text: postal.isEmpty ? city : '$city · $postal',
          actionKey: const Key('dem661_city_change'),
          action: 'dem661_place_change'.tr,
          onAction: () => controller.cityOpen661.value = true,
        ),
      );
    }
    return _card661(
      key: const Key('dem661_city'),
      title: 'publish_request_city_label'.tr,
      done: cityOk,
      error: err,
      child: _buildLocationSection(),
    );
  }

  /// 661 — « Ajouter des précisions (facultatif) » : lieu précis (dans le
  /// service), infos pratiques, horaires de chaque jour, détails, photos,
  /// caractère des animaux, récapitulatif. Replié par défaut (ouvert en
  /// « Modifier »).
  Widget _buildMore661() {
    final open = controller.moreOpen661.value;
    final toggle = Material(
      color: Colors.transparent,
      child: InkWell(
        key: const Key('dem661_more'),
        borderRadius: BorderRadius.circular(14.r),
        onTap: () => controller.moreOpen661.toggle(),
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: 4.w, vertical: 8.h),
          child: Row(
            children: [
              Icon(open ? Icons.remove_rounded : Icons.add_rounded, size: 18, color: U661.muted(context)),
              SizedBox(width: 8.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    InterText(
                      text: open ? 'dem661_less'.tr : 'dem661_more'.tr,
                      fontSize: 13.5.sp,
                      fontWeight: FontWeight.w700,
                      color: _ink,
                      maxLines: 2,
                    ),
                    if (!open)
                      InterText(
                        text: 'dem661_more_sub'.tr,
                        fontSize: 12.sp,
                        color: _muted,
                        maxLines: 2,
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
    if (!open) return toggle;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        toggle,
        SizedBox(height: 4.h),
        if (controller.myPets.isNotEmpty) ...[
          _buildSectionCard(
            optional: true,
            icon: Icons.visibility_outlined,
            title: 'label_pets'.tr,
            child: _buildCharacterBlock(),
          ),
          SizedBox(height: 8.h),
        ],
        _buildSectionCard(
          key: const Key('c1011_section'),
          optional: true,
          done: controller.practicalDone639,
          icon: Icons.tune_rounded,
          title: 'f639_practical_title'.tr,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _buildPractical639(),
              if (!controller.hoursComeFromDates1011) ...[
                SizedBox(height: 16.h),
                _buildHours639(),
              ],
            ],
          ),
        ),
        SizedBox(height: 8.h),
        _buildSectionCard(
          optional: true,
          icon: Icons.edit_note_rounded,
          title: 'post_field_details'.tr,
          child: CustomTextField(
            labelText: '',
            hintText: 'publish_request_notes_hint'.tr,
            controller: controller.notesController,
            maxLines: 4,
            radius: 14,
          ),
        ),
        SizedBox(height: 8.h),
        _buildSectionCard(
          optional: true,
          done: controller.imageFiles.isNotEmpty,
          icon: Icons.photo_library_outlined,
          title: 'publish_request_images_label'.tr,
          child: _buildImagesSection(),
        ),
        SizedBox(height: 8.h),
        _addAnimalButton(),
        SizedBox(height: 8.h),
        _buildSummaryCard(),
      ],
    );
  }

  /// Bloc « Afficher le caractère des animaux » (v411 / v420), désormais
  /// logé dans l'étape Animaux.
  Widget _buildCharacterBlock() {
    final selectedPets = controller.myPets
        .where((p) => controller.selectedPetIds.contains(p.id))
        .toList();
    return Container(
      padding: EdgeInsets.all(12.w),
      decoration: BoxDecoration(
        color: AppColors.textSecondary(context).withValues(alpha: 0.06),
        borderRadius: BorderRadius.circular(14.r),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.visibility_rounded,
                  size: 16.sp, color: AppColors.primaryColor),
              SizedBox(width: 8.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    InterText(
                      text: 'publish_show_character'.tr,
                      fontSize: 13.sp,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary(context),
                    ),
                    InterText(
                      text: 'publish_show_character_hint'.tr,
                      fontSize: 11.5.sp,
                      color: AppColors.textSecondary(context),
                    ),
                  ],
                ),
              ),
              SizedBox(width: 8.w),
              AppSwitch(
                value: controller.showAnimalCharacter.value,
                onChanged: (v) => controller.showAnimalCharacter.value = v,
                accent: AppColors.primaryColor,
              ),
            ],
          ),
          if (controller.showAnimalCharacter.value) ...[
            SizedBox(height: 10.h),
            Container(
              width: double.infinity,
              padding: EdgeInsets.all(12.w),
              decoration: BoxDecoration(
                color: AppColors.primaryColor.withValues(alpha: 0.06),
                borderRadius: BorderRadius.circular(12.r),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  InterText(
                    text: 'publish_character_preview_label'.tr,
                    fontSize: 12.sp,
                    fontWeight: FontWeight.w700,
                    color: AppColors.primaryColor,
                  ),
                  SizedBox(height: 8.h),
                  if (selectedPets.isEmpty)
                    InterText(
                      text: 'publish_character_no_pet_selected'.tr,
                      fontSize: 12.sp,
                      color: AppColors.greyColor,
                    )
                  else
                    // Caractère groupé PAR animal (maquette 222).
                    ...selectedPets.map((p) => _characterPreviewForPet(p)),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  /// Résumé avant publication : ce que verront les prestataires.
  Widget _buildSummaryCard() {
    return Obx(() {
      // v600 NEO — noms des fiches cochées, sinon « 2 · Chien, Chat ».
      final pets = controller.animalSummary;
      final service = controller.selectedServiceLabel;
      controller.dateMode.value; // 620 — lecture réactive
      final dates = controller.datesSummaryLabel; // 620
      final est620 = controller.estimate.value;
      final estText620 = est620 == null
          ? ''
          : estimateText620(est620, tbd: controller.isDatesTbd);
      final city = controller.cityText.value.trim();
      final photos = controller.imageFiles.length;
      // 1011 — lectures réactives des précisions.
      controller.timeFrom.value;
      controller.timeTo.value;
      controller.startTime.value;
      controller.endTime.value;
      final hours1011 = controller.hoursSummary1011;
      final food639 = controller.foodProvided.value; // 639 — null = non précisé
      final location = controller.serviceLocationDone
          ? serviceLocationDisplay(controller.serviceLocationToSend,
              meetingPoint: controller.meetingPointText.value)
          : '';
      final duration = controller.shouldShowDuration
          ? (controller.selectedDuration.value ?? '')
          : '';
      return _buildSectionCard(
        step: 0,
        icon: Icons.receipt_long_rounded,
        title: 'v565_pub_summary_title'.tr,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _summaryRow(Icons.pets, 'label_pets'.tr, pets),
            _summaryRow(Icons.room_service_rounded,
                'send_request_service_type_label'.tr,
                duration.isNotEmpty ? '$service · ${minutesLabel656(duration)}' : service), // 656
            // v587 (point 8) — lieu du service dans le récapitulatif
            // (639 : rangé avec le service, comme dans le formulaire).
            _summaryRow(Icons.home_rounded, 'svc587_field'.tr, location),
            _summaryRow(Icons.calendar_today_rounded,
                'send_request_dates_label'.tr, dates),
            // 1011 / 639 — horaires juste sous les dates, s'ils sont remplis.
            if (hours1011.isNotEmpty)
              _summaryRow(Icons.schedule_rounded, 'c1011_hours'.tr, hours1011),
            if (estText620.isNotEmpty)
              _summaryRow(Icons.calculate_rounded, 'dates620_estimate_title'.tr,
                  estText620),
            _summaryRow(Icons.location_on_rounded,
                'publish_request_city_label'.tr, city),
            // v587 — budget (facultatif) : « 35 € » ou « Aucun ».
            _summaryRow(
                Icons.payments_rounded,
                'price661_title'.tr,
                controller.budgetAmount != null
                    ? CurrencyHelper.formatCompact(
                        controller.budgetCurrency, controller.budgetAmount!)
                    : 'budget587_none'.tr),
            // 661 — total à payer (prix + frais), visible avant de publier.
            if (OwnerPrice661.of(controller.budgetAmount, controller.budgetCurrency) != null)
              _summaryRow(
                  Icons.receipt_long_rounded,
                  'price661_row_total'.tr,
                  CurrencyHelper.formatCompact(
                      controller.budgetCurrency,
                      OwnerPrice661.of(controller.budgetAmount, controller.budgetCurrency)!.total)),
            // 639 — infos pratiques : nourriture (si précisée) puis
            // « sans voiture » (1011), seulement si remplis.
            if (food639 != null)
              _summaryRow(
                  Icons.restaurant_rounded,
                  'f639_food_label'.tr,
                  (food639 ? 'f639_food_short_yes' : 'f639_food_short_no').tr,
                  key: const Key('f639_food_summary')),
            if (controller.ownerNoCar.value)
              _summaryRow(Icons.directions_car_rounded, 'c1011_transport'.tr,
                  'c1011_no_car_short'.tr),
            _summaryRow(
                Icons.photo_library_rounded,
                'publish_request_images_label'.tr,
                photos > 0 ? '$photos' : '',
                last: true),
          ],
        ),
      );
    });
  }

  Widget _summaryRow(IconData icon, String label, String value,
      {bool last = false, Key? key}) {
    final filled = value.trim().isNotEmpty;
    return Padding(
      key: key,
      padding: EdgeInsets.only(bottom: last ? 0 : 10.h),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon,
              size: 16.sp,
              color: filled
                  ? AppColors.primaryColor
                  : AppColors.textSecondary(context).withValues(alpha: 0.5)),
          SizedBox(width: 10.w),
          SizedBox(
            width: 96.w,
            child: InterText(
              text: label,
              fontSize: 12.sp,
              color: AppColors.textSecondary(context),
            ),
          ),
          SizedBox(width: 6.w),
          Expanded(
            child: InterText(
              text: filled ? value : 'v565_pub_summary_missing'.tr,
              fontSize: 12.5.sp,
              fontWeight: filled ? FontWeight.w600 : FontWeight.w400,
              color: filled
                  ? AppColors.textPrimary(context)
                  : AppColors.textSecondary(context),
            ),
          ),
        ],
      ),
    );
  }

  /// Barre collante : ce qui manque encore (« Encore 2 choses : le jour, le
  /// prix ») ou « Tout est prêt », puis LE bouton « Publier ma demande »,
  /// toujours visible (iPhone SE, texte ×1,5).
  Widget _buildStickyBar() {
    return Obx(() {
      final missing = controller.firstMissingField;
      final ready = missing == null;
      final hint = ready ? 'dem661_ready'.tr : controller.missingHint661;
      final submitting = controller.isSubmitting.value;
      final bool tried = controller.triedSubmit661.value;
      // 661 (ZOE n°3) — clavier ouvert : la barre (et « Publier ») passe
      // AU-DESSUS du clavier, plus d'appui perdu pour le fermer.
      final double kb = MediaQuery.viewInsetsOf(context).bottom;
      final bool okBar = kb > 0 &&
          _priceFocus661.hasFocus &&
          defaultTargetPlatform == TargetPlatform.iOS;
      return Padding(
        padding: EdgeInsets.only(bottom: kb),
        child: Container(
        padding: EdgeInsets.fromLTRB(
            U661.gutter, 10, U661.gutter, okBar ? 0 : (kb > 0 ? 8 : 8 + appBottomInset(context))),
        decoration: BoxDecoration(
          color: _bg,
          border: Border(top: BorderSide(color: _line)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            GestureDetector(
              key: const Key('neo610_missing_tap'),
              behavior: HitTestBehavior.opaque,
              onTap: missing == null ? null : () => _goToMissing(missing),
              child: Row(
                children: [
                  Icon(
                    ready ? Icons.check_circle_rounded : Icons.info_outline_rounded,
                    size: 15.sp,
                    color: ready
                        ? _ok
                        : (tried ? AppColors.errorColor : _ink),
                  ),
                  SizedBox(width: 6.w),
                  Expanded(
                    child: OneLine657(child: InterText(
                      key: const Key('dem661_hint'),
                      text: hint,
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: tried && !ready ? AppColors.errorColor : _ink,
                      maxLines: 1,
                    )),
                  ),
                  if (!ready)
                    Icon(Icons.chevron_right_rounded, size: 18.sp, color: _muted),
                ],
              ),
            ),
            // 661 (B) — le rappel rassurant, au plus près du bouton.
            if (!controller.isEditMode)
              Padding(
                padding: EdgeInsets.only(top: 2.h),
                child: Row(
                  children: [
                    Icon(Icons.lock_outline_rounded, size: 13.sp, color: _muted),
                    SizedBox(width: 6.w),
                    Expanded(
                      child: OneLine657(child: InterText(
                        key: const Key('dem661_pay_later'),
                        text: 'price661_note'.tr,
                        fontSize: 12.5,
                        color: _muted,
                        maxLines: 1,
                      )),
                    ),
                  ],
                ),
              ),
            const SizedBox(height: 10),
            // 661 (PAM, finition) — bouton principal du kit : plein, à plat,
            // sans dégradé ni ombre ; « Publication… » garde le libellé.
            Primary661(
              key: const Key('dem661_publish'),
              label: submitting
                  ? 'post_button_posting'.tr
                  : (controller.isEditMode
                      ? 'edit_post_save_button'.tr
                      : 'dem661_publish'.tr),
              accent: _accent,
              loading: submitting,
              onTap: submitting
                  ? null
                  : () async {
                      // 661 (B) — la demande part au premier appui ;
                      // téléphone et adresse sont proposés APRÈS
                      // (contactAfterPublishOwner661). Coupe-circuit
                      // kPublishFirst661 = false : feuille avant, comme avant.
                      if (!kPublishFirst661 &&
                          !await ensureContactInfo(context, role: 'owner')) {
                        return;
                      }
                      final before = controller.firstMissingField;
                      await controller.submit();
                      if (before != null && mounted) _goToMissing(before);
                    },
            ),
            if (okBar)
              Align(
                alignment: Alignment.centerRight,
                // 661 (PAM) — lien discret du kit (même clé, même action) : le
                // garde-fou des boutons Material bruts reste vert.
                child: Link661(
                  key: const Key('dem661_kb_ok'),
                  label: 'common_ok'.tr,
                  color: U661.accentText(context, _accent),
                  onTap: () => _priceFocus661.unfocus(),
                ),
              ),
          ],
        ),
      ),
      );
    });
  }

  /// Carte d'étape : numéro (ou icône), titre, état « fait » / « facultatif ».
  /// v587 (budget, option A de Daniel) — « Mon budget », facultatif : un
  /// montant dans la devise du propriétaire. Il s'affiche dans la bulle orange
  /// de la PawMap (« 35 € »), sur la carte d'annonce et la fiche. Vide = rien
  /// (la bulle montre l'icône du service, jamais « 0 € »).
  Widget _buildBudgetSection() {
    final cur = controller.budgetCurrency;
    final hint = _priceHint661(cur);
    OutlineInputBorder b(Color c, [double w = 1]) => OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: c, width: w),
        );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        TextField(
          key: const Key('budget587_field'),
          controller: controller.budgetController,
          onChanged: controller.onBudgetChanged,
          focusNode: _priceFocus661,
          // 661 — touche « OK » (Android) ; iOS : barre « OK » de la barre du bas.
          textInputAction: TextInputAction.done,
          onSubmitted: (_) => _priceFocus661.unfocus(),
          onTapOutside: (_) => _priceFocus661.unfocus(),
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          inputFormatters: <TextInputFormatter>[
            FilteringTextInputFormatter.allow(RegExp(r'[0-9.,]')),
            LengthLimitingTextInputFormatter(8),
          ],
          // 661 (PAM, finition) — au focus, la page remonte assez pour
          // montrer la phrase d'aide ET le bloc Prix / Frais / Total au-dessus
          // de la barre du bas (avant : il fallait défiler à la main).
          scrollPadding: const EdgeInsets.only(bottom: 240),
          style: T661.amount(context, total: true).copyWith(fontSize: 18),
          cursorColor: _accent,
          decoration: InputDecoration(
            isDense: true,
            hintText: 'price661_hint'.tr,
            hintStyle: T661.body(context, color: U661.muted(context)).copyWith(fontSize: 14),
            suffixIcon: Padding(
              padding: EdgeInsets.symmetric(horizontal: 14.w),
              child: Center(
                widthFactor: 1,
                child: InterText(
                  text: CurrencyHelper.symbol(cur),
                  fontSize: 15.sp,
                  fontWeight: FontWeight.w700,
                  color: _muted,
                ),
              ),
            ),
            filled: true,
            fillColor: _surface,
            contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
            border: b(_line),
            enabledBorder: b(_line),
            focusedBorder: b(U661.accentLine(context, _accent), 1.5),
          ),
        ),
        // 661 (B) — avant saisie : une phrase courte ; après : Prix / Frais /
        // Total. L'indication « près de chez toi » vient des tarifs RÉELS
        // des prestataires du rayon (POST /pricing/estimate) ; sans donnée,
        // rien.
        // 661 (PAM, finition) — la phrase reste visible après la saisie.
        const SizedBox(height: 4),
        Text('dem661_price_sub'.tr, maxLines: 3, style: T661.caption(context)),
        if (hint.isNotEmpty) ...[
          SizedBox(height: 4.h),
          Row(
            key: const Key('dem661_price_hint'),
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: EdgeInsets.only(top: 1.h),
                child: Icon(Icons.insights_rounded, size: 14.sp, color: _muted),
              ),
              SizedBox(width: 6.w),
              Expanded(
                child: InterText(text: hint, fontSize: 12.sp, color: _muted, maxLines: 3),
              ),
            ],
          ),
        ],
        ..._priceRecap661(cur),
      ],
    );
  }

  /// 661 — indication de prix, seulement si le serveur a des tarifs réels de
  /// prestataires proches pour ce service et ces dates (même devise) :
  /// « Près de chez toi : souvent autour de 36 € (dès 24 €). » Montants hors
  /// frais (ce que touche le prestataire), pour toute la demande. '' sinon.
  String _priceHint661(String cur) {
    if (widget.targetProvider != null) return '';
    final e = controller.estimate.value;
    if (e == null || !e.hasFromRate || !e.hasQuantity) return '';
    if (e.currency.isNotEmpty && e.currency.toUpperCase() != cur.toUpperCase()) return '';
    final q = e.quantity!;
    String money(double v) => CurrencyHelper.format(cur, v.ceilToDouble(), decimals: 0);
    final from = money(e.fromRate! * q);
    final med = e.median;
    if (med != null && med > e.fromRate! && e.basedOn >= 3) {
      return 'dem661_price_hint_median'.tr.replaceAll('{median}', money(med * q)).replaceAll('{price}', from);
    }
    return 'dem661_price_hint_from'.tr.replaceAll('{price}', from);
  }

  /// 661 — « Prix de la prestation · Frais de service · Total à payer », visibles dès la saisie
  /// (même calcul que le serveur : utils/owner_price661.dart). Rien tant que le prix est vide.
  /// « Tu ne paies qu'après avoir choisi quelqu'un » est dans la barre du bas.
  List<Widget> _priceRecap661(String cur) {
    final p = OwnerPrice661.of(controller.budgetAmount, cur);
    if (p == null) return const <Widget>[];
    String money(double amount) => CurrencyHelper.format(cur, amount,
        decimals: amount == amount.roundToDouble() && (cur == 'KRW' || cur == 'JPY') ? 0 : 2);
    // 661 (PAM, finition) — même ligne de montant que le récapitulatif
    // « Payer » : chiffres alignés, total anthracite gras.
    return <Widget>[
      const SizedBox(height: 8),
      Container(
        key: const Key('price661_recap'),
        padding: const EdgeInsets.fromLTRB(14, 2, 14, 4),
        decoration: BoxDecoration(
          color: _field,
          borderRadius: BorderRadius.circular(14),
        ),
        child: Column(
          children: [
            AmountRow661(label: 'price661_title'.tr, value: money(p.price)),
            AmountRow661(label: 'price661_row_fee'.tr, value: money(p.fee)),
            const Divider661(vertical: 4),
            AmountRow661(label: 'price661_row_total'.tr, value: money(p.total), total: true),
          ],
        ),
      ),
    ];
  }

  /// 639 — horaires souhaités CHAQUE JOUR, FACULTATIFS, juste sous les dates.
  /// (Les lignes « Début » / « Fin » portent déjà l'heure du 1er et du dernier
  /// jour : le titre dit « chaque jour » pour ne pas faire double saisie.)
  /// (bloc 1011 remonté tel quel : mêmes clés, mêmes champs `timeFrom` /
  /// `timeTo`). Absent quand l'étape 3 demande déjà des heures (garde en
  /// journée / promenade à dates précises) : pas de double saisie.
  Widget _buildHours639() {
    return Column(
      key: const Key('f639_hours_block'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        InterText(
          text: 'f639_hours_title'.tr,
          fontSize: 13.sp,
          fontWeight: FontWeight.w600,
          color: AppColors.textSecondaryStrong(context),
          maxLines: 2,
        ),
        SizedBox(height: 4.h),
        InterText(
          text: 'c1011_hours_sub'.tr,
          fontSize: 12.sp,
          color: AppColors.textSecondary(context),
          maxLines: 3,
        ),
        SizedBox(height: 8.h),
        Row(
          children: [
            Expanded(
              child: _hourCell1011(
                key: const Key('c1011_time_from'),
                clearKey: const Key('c1011_time_from_clear'),
                label: 'c1011_from'.tr,
                value: controller.timeFrom.value,
                onTap: () => _pickHour1011(isFrom: true),
                onClear: () => controller.timeFrom.value = null,
              ),
            ),
            SizedBox(width: 10.w),
            Expanded(
              child: _hourCell1011(
                key: const Key('c1011_time_to'),
                clearKey: const Key('c1011_time_to_clear'),
                label: 'c1011_to'.tr,
                value: controller.timeTo.value,
                onTap: () => _pickHour1011(isFrom: false),
                onClear: () => controller.timeTo.value = null,
              ),
            ),
          ],
        ),
      ],
    );
  }

  /// 639 — « Infos pratiques » (facultatif) : « Je fournis la nourriture »
  /// puis « Je n'ai pas de voiture » (1011, inchangé). Pas d'écran en plus.
  Widget _buildPractical639() {
    final accent = AppColors.primaryColor;
    final food = controller.foodProvided.value == true;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _switchRow639(
          title: 'f639_food'.tr,
          sub: 'f639_food_sub'.tr,
          onTapText: () => controller.setFood639(!food),
          toggle: AppSwitch(
            key: const Key('f639_food_switch'),
            value: food,
            onChanged: controller.setFood639,
            accent: accent,
          ),
        ),
        SizedBox(height: 14.h),
        _switchRow639(
          title: 'c1011_no_car'.tr,
          sub: 'c1011_no_car_sub'.tr,
          onTapText: () => controller.ownerNoCar.toggle(),
          toggle: AppSwitch(
            key: const Key('c1011_no_car_switch'),
            value: controller.ownerNoCar.value,
            onChanged: (v) => controller.ownerNoCar.value = v,
            accent: accent,
          ),
        ),
      ],
    );
  }

  /// Une ligne « texte + interrupteur » des infos pratiques.
  Widget _switchRow639({
    required String title,
    required String sub,
    required VoidCallback onTapText,
    required Widget toggle,
  }) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Expanded(
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: onTapText,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                InterText(
                  text: title,
                  fontSize: 14.sp,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textPrimary(context),
                  maxLines: 2,
                ),
                SizedBox(height: 2.h),
                InterText(
                  text: sub,
                  fontSize: 12.sp,
                  color: AppColors.textSecondary(context),
                  maxLines: 3,
                ),
              ],
            ),
          ),
        ),
        SizedBox(width: 10.w),
        toggle,
      ],
    );
  }

  /// Une case d'heure (« De 09:00 ») ; la croix l'efface.
  Widget _hourCell1011({
    required Key key,
    required Key clearKey,
    required String label,
    required TimeOfDay? value,
    required VoidCallback onTap,
    required VoidCallback onClear,
  }) {
    final filled = value != null;
    final accent = AppColors.primaryColor;
    final text = filled
        ? '$label ${value.hour.toString().padLeft(2, '0')}:${value.minute.toString().padLeft(2, '0')}'
        : label;
    return GestureDetector(
      key: key,
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: Container(
        height: 48.h,
        padding: EdgeInsets.only(left: 14.w, right: filled ? 4.w : 14.w),
        decoration: BoxDecoration(
          color: AppColors.inputFill(context),
          borderRadius: BorderRadius.circular(12.r),
          border: Border.all(
            color: filled
                ? accent.withValues(alpha: 0.3)
                : AppColors.divider(context),
          ),
        ),
        child: Row(
          children: [
            Icon(Icons.access_time_rounded,
                size: 16.sp,
                color: filled ? accent : AppColors.textSecondary(context)),
            SizedBox(width: 8.w),
            Expanded(
              // Petit écran (320 px) : le texte rétrécit, il n'est jamais coupé.
              child: FittedBox(
                fit: BoxFit.scaleDown,
                alignment: AlignmentDirectional.centerStart,
                child: InterText(
                  text: text,
                  fontSize: 13.sp,
                  fontWeight: filled ? FontWeight.w700 : FontWeight.w500,
                  color: filled
                      ? AppColors.textPrimary(context)
                      : AppColors.textSecondary(context),
                  maxLines: 1,
                ),
              ),
            ),
            if (filled)
              IconButton(
                key: clearKey,
                tooltip: 'c1011_clear'.tr,
                visualDensity: VisualDensity.compact,
                constraints: BoxConstraints(minWidth: 40.w, minHeight: 40.w),
                icon: Icon(Icons.close_rounded, size: 18.sp, color: accent),
                onPressed: onClear,
              ),
          ],
        ),
      ),
    );
  }

  Future<void> _pickHour1011({required bool isFrom}) async {
    final current = isFrom ? controller.timeFrom.value : controller.timeTo.value;
    final picked = await _showTimePicker24(
      current ?? TimeOfDay(hour: isFrom ? 9 : 18, minute: 0),
    );
    if (picked == null) return;
    // 638 (contrôle ZOE) — une heure de fin avant l'heure de début est
    // refusée avec le même message que les heures de l'étape 3.
    if (!controller.setHour1011(isFrom: isFrom, picked: picked)) {
      CustomSnackbar.showError(
        title: 'send_request_invalid_time_title'.tr,
        message: 'send_request_invalid_time_message'.tr,
      );
    }
  }

  Widget _buildSectionCard({
    Key? key,
    required IconData icon,
    required String title,
    required Widget child,
    int step = 0,
    bool done = false,
    bool optional = false,
  }) {
    // 661 (B) — même habit sobre que les 4 questions : blanc, filet fin,
    // icône anthracite, coche verte seulement quand c'est rempli.
    return Container(
      key: key,
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(14.w, 12.h, 14.w, 14.h),
      decoration: BoxDecoration(
        color: _surface,
        borderRadius: BorderRadius.circular(16.r),
        border: Border.all(color: _line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, size: 18.sp, color: _muted),
              SizedBox(width: 8.w),
              Expanded(
                child: PoppinsText(
                  text: title,
                  fontSize: 14.5.sp,
                  fontWeight: FontWeight.w700,
                  color: _ink,
                ),
              ),
              if (done)
                Icon(Icons.check_circle_rounded, size: 18.sp, color: _ok)
              else if (optional)
                InterText(
                  text: 'v565_pub_optional'.tr,
                  fontSize: 11.sp,
                  fontWeight: FontWeight.w600,
                  color: _muted,
                ),
            ],
          ),
          SizedBox(height: 10.h),
          child,
        ],
      ),
    );
  }

  /// v425 — bouton "Ajouter un animal" (maquette 222).
  Widget _addAnimalButton() {
    return GestureDetector(
      onTap: () => Get.to(() => const MyPetsScreen()),
      child: Container(
        width: double.infinity,
        padding: EdgeInsets.symmetric(vertical: 14.h),
        decoration: BoxDecoration(
          color: AppColors.primaryColor.withValues(alpha: 0.05),
          borderRadius: BorderRadius.circular(14.r),
          border: Border.all(
            color: AppColors.primaryColor.withValues(alpha: 0.4),
          ),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.add_rounded, size: 18.sp, color: AppColors.primaryColor),
            SizedBox(width: 8.w),
            InterText(
              text: 'publish_request_add_pet'.tr,
              fontSize: 13.sp,
              fontWeight: FontWeight.w700,
              color: AppColors.primaryColor,
            ),
          ],
        ),
      ),
    );
  }

  /// v585 (lot D) — icône maison du type de service (plus d'emoji).
  PawIcon _serviceIcon(String value) {
    switch (value) {
      case 'dog_walking':
        return PawIcon.walker;
      case 'day_care':
        return PawIcon.sun;
      default:
        return PawIcon.house;
    }
  }

  /// v425 — aperçu du caractère d'UN animal (nom + chips de traits),
  /// récupéré automatiquement depuis son profil (maquette 222).
  Widget _characterPreviewForPet(PetModel p) {
    final traits =
        p.characterTraits.where((t) => t.trim().isNotEmpty).toList();
    return Padding(
      padding: EdgeInsets.only(bottom: 10.h),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              PawIconWidget(petSpeciesPawIcon(p.category),
                  size: 16.sp, color: AppColors.primaryColor),
              SizedBox(width: 6.w),
              InterText(
                text: p.petName,
                fontSize: 13.sp,
                fontWeight: FontWeight.w700,
                color: AppColors.textPrimary(context),
              ),
            ],
          ),
          SizedBox(height: 6.h),
          if (traits.isEmpty)
            InterText(
              text: 'publish_character_preview_empty'.tr,
              fontSize: 11.sp,
              color: AppColors.greyColor,
            )
          else
            Wrap(
              spacing: 6.w,
              runSpacing: 6.h,
              children: traits
                  .map((t) => Container(
                        padding: EdgeInsets.symmetric(
                            horizontal: 10.w, vertical: 5.h),
                        decoration: BoxDecoration(
                          color: AppColors.primaryColor
                              .withValues(alpha: 0.10),
                          borderRadius: BorderRadius.circular(14.r),
                          border: Border.all(
                            color:
                                AppColors.primaryColor.withValues(alpha: 0.3),
                          ),
                        ),
                        child: InterText(
                          text: 'pet_trait_$t'.tr,
                          fontSize: 11.sp,
                          fontWeight: FontWeight.w600,
                          color: AppColors.primaryColor,
                        ),
                      ))
                  .toList(),
            ),
        ],
      ),
    );
  }

  /// 620 — ligne « date seule » (période approximative : pas d'heure).
  Widget _dateOnlyRow({
    Key? key,
    required String dateText,
    required VoidCallback onTap,
    required bool placeholder,
  }) {
    return GestureDetector(
      key: key,
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: Container(
        // 661 (PAM, finition) — case blanche à filet fin ; remplie = filet de
        // l'accent, texte anthracite (plus d'aplat crème + bord rouge).
        constraints: const BoxConstraints(minHeight: U661.hTap + 4),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        decoration: BoxDecoration(
          color: _surface,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: placeholder ? _line : U661.accentLine(context, _accent)),
        ),
        child: Row(
          children: [
            Icon(Icons.calendar_today_outlined, size: 16, color: U661.muted(context)),
            const SizedBox(width: 8),
            Expanded(
              child: OneLine657(child: Text(
                dateText,
                maxLines: 1,
                style: T661.bodyStrong(context, color: placeholder ? _muted : _ink)
                    .copyWith(fontSize: 14, fontWeight: placeholder ? FontWeight.w500 : FontWeight.w600),
              )),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _pickDate({required bool isStart}) async {
    final now = DateTime.now();
    // v600 NEO — la fin s'ouvre sur la date de début (ou le lendemain pour
    // une garde) : un seul appui pour une garde d'une nuit.
    final DateTime? startForEnd = controller.startDate.value == null
        ? null
        : (controller.selectedServiceType.value == 'pet_sitting'
            ? controller.startDate.value!.add(const Duration(days: 1))
            : controller.startDate.value);
    final initial =
        (isStart ? controller.startDate.value : (controller.endDate.value ?? startForEnd)) ??
        now;
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: now,
      lastDate: DateTime(now.year + 1, now.month, now.day),
      builder: (context, child) {
        // Audit mode sombre — le TimePicker était déjà thémé (v442) mais le
        // DatePicker restait figé en ColorScheme.light : calendrier blanc
        // aveuglant en thème sombre.
        // 661 (PAM, 2e passe) — calendrier du kit : surface claire, plus de
        // voile rose, l'accent seulement sur le jour choisi.
        return Theme(
          data: U661.pickerTheme(context, _accent),
          child: child!,
        );
      },
    );
    if (picked == null) return;
    if (isStart) {
      controller.startDate.value = picked;
      if (controller.endDate.value != null &&
          controller.endDate.value!.isBefore(picked)) {
        controller.endDate.value = picked;
      }
    } else {
      controller.endDate.value = picked;
      if (controller.startDate.value != null &&
          picked.isBefore(controller.startDate.value!)) {
        controller.endDate.value = controller.startDate.value;
      }
    }
    // Session v3.3 — recompute end for dog_walking (based on duration) and
    // force same-day for day_care whenever the start date changes.
    controller.onDatesChanged();
  }

  /// Sélecteur d'heure 24 h aux couleurs de l'app (étape 3 et précisions 1011).
  Future<TimeOfDay?> _showTimePicker24(TimeOfDay initial) {
    return showTimePicker(
      context: context,
      initialTime: initial,
      initialEntryMode: TimePickerEntryMode.input,
      builder: (context, child) {
        return MediaQuery(
          data: MediaQuery.of(context).copyWith(alwaysUse24HourFormat: true),
          child: Theme(
            data: Theme.of(context).copyWith(
              // v442 — TimePicker theme-aware (suit clair/sombre, plus de fond
              // blanc forcé en dark mode).
              timePickerTheme: TimePickerThemeData(
                backgroundColor: AppColors.card(context),
                hourMinuteShape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
                hourMinuteColor: WidgetStateColor.resolveWith((states) =>
                    states.contains(WidgetState.selected)
                        ? AppColors.primaryColor
                        : AppColors.inputFill(context)),
                hourMinuteTextColor: WidgetStateColor.resolveWith((states) =>
                    states.contains(WidgetState.selected)
                        ? AppColors.whiteColor
                        : AppColors.textPrimary(context)),
                dialHandColor: AppColors.primaryColor,
                dialBackgroundColor: AppColors.inputFill(context),
                entryModeIconColor: AppColors.primaryColor,
                helpTextStyle: TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: AppColors.textSecondary(context),
                ),
              ),
              colorScheme: Theme.of(context).colorScheme.copyWith(
                primary: AppColors.primaryColor,
                onPrimary: AppColors.whiteColor,
                surface: AppColors.card(context),
                onSurface: AppColors.textPrimary(context),
              ),
            ),
            child: child!,
          ),
        );
      },
    );
  }

  Future<void> _pickTime({required bool isStart}) async {
    final now = TimeOfDay.now();
    TimeOfDay initial =
        (isStart ? controller.startTime.value : controller.endTime.value) ??
        now;
    final minEnd = controller.minEndTime;
    if (!isStart && minEnd != null) {
      final initialMinutes = initial.hour * 60 + initial.minute;
      final minMinutes = minEnd.hour * 60 + minEnd.minute;
      if (initialMinutes < minMinutes) initial = minEnd;
    }

    final picked = await _showTimePicker24(initial);
    if (picked == null) return;
    if (isStart) {
      controller.startTime.value = picked;
      // if end time exists and same-day is now invalid, clear end time
      if (controller.endTime.value != null && controller.minEndTime != null) {
        final min = controller.minEndTime!;
        final end = controller.endTime.value!;
        final endMinutes = end.hour * 60 + end.minute;
        final minMinutes = min.hour * 60 + min.minute;
        if (endMinutes < minMinutes) {
          controller.endTime.value = null;
        }
      }
    } else {
      // Validate end time not before min if same day
      if (minEnd != null) {
        final pickedMinutes = picked.hour * 60 + picked.minute;
        final minMinutes = minEnd.hour * 60 + minEnd.minute;
        if (pickedMinutes < minMinutes) {
          CustomSnackbar.showError(
            title: 'send_request_invalid_time_title'.tr,
            message: 'send_request_invalid_time_message'.tr,
          );
          return;
        }
      }
      controller.endTime.value = picked;
    }
    // Session v3.3 — service-aware auto-tuning of the end fields.
    controller.onDatesChanged();
  }

  // Session avril 2026 — service-type palette. Promenade is walker-exclusive
  // and gets the walker green accent; the two sitter services share the
  // blue accent so owners visually group them as "sitter services".

  // 661 (B) — UNE couleur de sélection pour tous les services (avant :
  // vert promenade, bleu garde, rouge ailleurs sur le même écran).
  Color _accentForService(String value) => _accent;

  /// "30" → "30 min", "90" → "1 h 30", "180" → "3 h".
  String _formatMinutes(String m) {
    // 656 — même écriture partout (utils/duration_label656.dart).
    final n = int.tryParse(m) ?? 0;
    return n <= 0 ? '0 min' : minutesLabel656(n);
  }

  /// v587 (point 8 de Daniel) — LIEU DU SERVICE, selon le service choisi :
  ///   · garde multi-jours / garderie : Chez moi / Chez le gardien ;
  ///   · promenade : Récupérer chez moi / Point de rendez-vous (+ adresse) ;
  ///   · visites : chez moi, affiché et non modifiable.
  /// Avant, la promenade n'avait aucun choix de lieu et la valeur choisie
  /// n'était pas obligatoire (donc souvent absente de l'annonce).
  Widget _buildServiceLocationSection() {
    return Obx(() {
      final st = controller.selectedServiceType.value;
      final current = controller.serviceLocation.value;
      final meeting = controller.meetingPointText.value;
      final accent = _accentForService(st ?? '');
      final family = serviceLocationFamily(st);
      final options = serviceLocationOptions(st, current: current);

      Widget title() => InterText(
            key: const Key('svc587_title'),
            text: serviceLocationTitleKey(st).tr,
            fontSize: 14.sp,
            fontWeight: FontWeight.w600,
            color: AppColors.textSecondaryStrong(context),
          );

      if (family == ServiceLocationFamily.visit) {
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            title(),
            SizedBox(height: 8.h),
            _locationTile(
              key: const Key('svc587_visit_fixed'),
              icon: PawIcon.home,
              label: 'svc587_visit_fixed'.tr,
              sub: '',
              selected: true,
              accent: accent,
              onTap: null,
            ),
          ],
        );
      }

      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          title(),
          SizedBox(height: 8.h),
          for (final o in options)
            _locationTile(
              key: Key('svc587_opt_${o.value}'),
              icon: o.icon,
              label: o.labelKey.tr,
              sub: o.subKey.isEmpty ? '' : o.subKey.tr,
              selected: current == o.value,
              accent: accent,
              onTap: () => controller.selectServiceLocation(o.value),
            ),
          if (current == 'meeting_point') ...[
            SizedBox(height: 2.h),
            TextField(
              key: const Key('svc587_meeting_field'),
              controller: controller.meetingPointController,
              onChanged: controller.setMeetingPoint,
              maxLength: 200,
              textCapitalization: TextCapitalization.sentences,
              style: TextStyle(
                fontSize: 14.sp,
                color: AppColors.textPrimary(context),
              ),
              decoration: InputDecoration(
                counterText: '',
                hintText: 'svc587_meeting_hint'.tr,
                hintStyle: TextStyle(
                  fontSize: 13.sp,
                  color: AppColors.textSecondary(context),
                ),
                prefixIcon: Padding(
                  padding: EdgeInsets.all(12.w),
                  child: PawIconWidget(PawIcon.pin, size: 18.sp, color: accent),
                ),
                filled: true,
                fillColor: AppColors.inputFill(context),
                contentPadding:
                    EdgeInsets.symmetric(horizontal: 14.w, vertical: 12.h),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14.r),
                  borderSide: BorderSide(color: AppColors.divider(context)),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14.r),
                  borderSide: BorderSide(
                    color: meeting.trim().isEmpty
                        ? accent.withValues(alpha: 0.55)
                        : AppColors.divider(context),
                  ),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14.r),
                  borderSide: BorderSide(color: accent, width: 1.5),
                ),
              ),
            ),
          ],
        ],
      );
    });
  }

  /// Tuile de choix du lieu : icône maison dans une pastille teintée, libellé,
  /// sous-titre, coche à la couleur du service quand elle est choisie.
  Widget _locationTile({
    required Key key,
    required PawIcon icon,
    required String label,
    required String sub,
    required bool selected,
    required Color accent,
    required VoidCallback? onTap,
  }) {
    return Semantics(
      button: onTap != null,
      selected: selected,
      label: label,
      child: GestureDetector(
        key: key,
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          margin: EdgeInsets.only(bottom: 10.h),
          padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 11.h),
          decoration: BoxDecoration(
            color: selected
                ? accent.withValues(alpha: 0.08)
                : AppColors.inputFill(context),
            borderRadius: BorderRadius.circular(14.r),
            border: Border.all(
              color: selected ? accent : AppColors.divider(context),
              width: selected ? 1.6 : 1,
            ),
          ),
          child: Row(
            children: [
              Container(
                width: 38.w,
                height: 38.w,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: selected ? accent : accent.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(11.r),
                ),
                child: PawIconWidget(icon,
                    size: 20.sp, color: selected ? Colors.white : accent),
              ),
              SizedBox(width: 12.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    InterText(
                      text: label,
                      fontSize: 14.sp,
                      fontWeight: selected ? FontWeight.w700 : FontWeight.w600,
                      color: selected ? accent : AppColors.textPrimary(context),
                    ),
                    if (sub.isNotEmpty) ...[
                      SizedBox(height: 2.h),
                      InterText(
                        text: sub,
                        fontSize: 11.sp,
                        color: AppColors.textSecondary(context),
                        maxLines: 2,
                      ),
                    ],
                  ],
                ),
              ),
              AnimatedOpacity(
                duration: const Duration(milliseconds: 180),
                opacity: selected ? 1 : 0,
                child: Container(
                  width: 22.w,
                  height: 22.w,
                  alignment: Alignment.center,
                  decoration:
                      BoxDecoration(color: accent, shape: BoxShape.circle),
                  child: Icon(Icons.check_rounded,
                      size: 14.sp, color: Colors.white),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  // ignore: unused_element
  Widget _buildHouseSittingVenueSection() {
    const options = <Map<String, String>>[
      {'value': 'owners_home', 'label': 'house_sitting_venue_owners_home'},
      {'value': 'sitters_home', 'label': 'house_sitting_venue_sitters_home'},
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        InterText(
          text: 'house_sitting_venue_label'.tr,
          fontSize: 14.sp,
          fontWeight: FontWeight.w500,
          color: AppColors.textSecondary(context),
        ),
        SizedBox(height: 12.h),
        Obx(
          () => Wrap(
            spacing: 8.w,
            runSpacing: 8.h,
            children: options.map((opt) {
              final value = opt['value']!;
              final selected = controller.houseSittingVenue.value == value;
              return GestureDetector(
                onTap: () => controller.selectHouseSittingVenue(value),
                child: Container(
                  padding: EdgeInsets.symmetric(
                    horizontal: 16.w,
                    vertical: 10.h,
                  ),
                  decoration: BoxDecoration(
                    color: selected
                        ? AppColors.primaryColor
                        : AppColors.inputFill(context),
                    borderRadius: BorderRadius.circular(20.r),
                    border: Border.all(
                      color: selected
                          ? AppColors.primaryColor
                          : AppColors.greyColor.withValues(alpha: 0.3),
                      width: 1,
                    ),
                  ),
                  child: InterText(
                    text: opt['label']!.tr,
                    fontSize: 12.sp,
                    fontWeight: FontWeight.w500,
                    color: selected
                        ? AppColors.whiteColor
                        : AppColors.greyColor,
                  ),
                ),
              );
            }).toList(),
          ),
        ),
        SizedBox(height: 16.h),
        // Sprint 5 UI step 1 — service location radio.
        InterText(
          text: 'service_location_label'.tr,
          fontSize: 14.sp,
          fontWeight: FontWeight.w500,
          color: AppColors.textSecondaryStrong(context),
        ),
        SizedBox(height: 8.h),
        Obx(() {
          final current = controller.serviceLocation.value;
          Widget buildOption(String value, String labelKey) {
            final selected = current == value;
            return GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: () => controller.serviceLocation.value = value,
              child: Container(
                margin: EdgeInsets.only(bottom: 10.h),
                padding: EdgeInsets.symmetric(
                  horizontal: 14.w,
                  vertical: 12.h,
                ),
                decoration: BoxDecoration(
                  color: selected
                      ? AppColors.primaryColor.withValues(alpha: 0.08)
                      : AppColors.inputFill(context),
                  borderRadius: BorderRadius.circular(14.r),
                  border: Border.all(
                    color: selected
                        ? AppColors.primaryColor
                        : AppColors.divider(context),
                    width: selected ? 1.5 : 1,
                  ),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 20.w,
                      height: 20.w,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: selected
                              ? AppColors.primaryColor
                              : AppColors.textSecondary(context),
                          width: 2,
                        ),
                      ),
                      child: selected
                          ? Center(
                              child: Container(
                                width: 10.w,
                                height: 10.w,
                                decoration: const BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: AppColors.primaryColor,
                                ),
                              ),
                            )
                          : null,
                    ),
                    SizedBox(width: 12.w),
                    Expanded(
                      child: InterText(
                        text: labelKey.tr,
                        fontSize: 14.sp,
                        fontWeight: selected
                            ? FontWeight.w600
                            : FontWeight.w500,
                        color: AppColors.textPrimary(context),
                      ),
                    ),
                  ],
                ),
              ),
            );
          }

          return Column(
            children: [
              buildOption('at_owner', 'service_location_at_owner'),
              buildOption('at_sitter', 'service_location_at_sitter'),
              buildOption('both', 'service_location_both'),
            ],
          );
        }),
      ],
    );
  }

  Widget _buildLocationSection() {
    // Reuses the same CityLocationPicker widget as the edit-profile screens
    // (Auto button for GPS + Carte button for map picker). The controller
    // already exposes detectLocation() / isGettingLocation / detectedCity,
    // they were just never wired to the UI until now.
    return Obx(() {
      // 619 — lu dans la closure de l'Obx (règle d'or GetX).
      final needsPostal = controller.needsPostal;
      final postalMissing =
          needsPostal && !isPostalCodeValid2310(controller.postalText.value);
      final accent = AppColors.primaryColor;
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CityLocationPicker(
            cityController: controller.cityController,
            onGetLocation: () => controller.detectLocation(),
            isGettingLocation: controller.isGettingLocation.value,
            detectedCity: controller.detectedCity.value,
            // v610 NEO — « Utiliser ma position » en grand : un appui remplit la
            // ville (Daniel, 04/10).
            prominentAuto: true,
            // 661 (PAM, 2e passe) — habillage du kit (logique inchangée).
            kit661: true,
            onLocationSelected: (city, lat, lng) {
              controller.cityController.text = city;
              controller.detectedCity.value = city;
              controller.userLat.value = lat;
              controller.userLng.value = lng;
              // 619 — ville choisie (liste / carte) ≠ GPS précis.
              controller.gpsPrecise.value = false;
            },
          ),
          // 619 (PAM, ordre de Daniel) — sans GPS précis, le code postal place
          // la demande dans le quartier, plus jamais au centre-ville.
          if (needsPostal) ...[
            SizedBox(height: 10.h),
            TextField(
              key: const Key('postal2310_request_field'),
              controller: controller.postalCodeController,
              keyboardType: postalKeyboardFor2310(controller.ownerCountry),
              maxLength: 12,
              inputFormatters: [
                FilteringTextInputFormatter.allow(RegExp(r'[0-9A-Za-z \-]')),
              ],
              // 661 (PAM, 2e passe) — champ du kit : surface claire, filet
              // fin, icône discrète (plus de fond rose ni d'épingle rouge).
              style: T661.body(context),
              decoration: InputDecoration(
                counterText: '',
                labelText: 'postal2310_label'.tr,
                labelStyle: T661.body(context, color: U661.soft(context)),
                hintText: 'postal2310_hint'.tr,
                hintStyle: T661.body(context, color: U661.muted(context)),
                prefixIcon: Padding(
                  padding: EdgeInsets.all(12.w),
                  child: PawIconWidget(PawIcon.pin, size: 18.sp, color: U661.muted(context)),
                ),
                filled: true,
                fillColor: U661.surface(context),
                contentPadding:
                    EdgeInsets.symmetric(horizontal: 14.w, vertical: 12.h),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(U661.rChip),
                  borderSide: BorderSide(color: U661.line(context)),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(U661.rChip),
                  borderSide: BorderSide(
                    color: postalMissing
                        ? U661.accentLine(context, accent)
                        : U661.line(context),
                  ),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(U661.rChip),
                  borderSide: BorderSide(color: accent, width: 1.4),
                ),
              ),
            ),
            SizedBox(height: 6.h),
            Text('postal2310_help_request'.tr, style: T661.caption(context)),
          ],
        ],
      );
    });
  }

  Widget _buildImagesSection() {
    return Obx(
      () => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          InterText(
            text: 'publish_request_images_label'.tr,
            fontSize: 13.sp,
            fontWeight: FontWeight.w600,
            color: AppColors.textPrimary(context),
          ),
          SizedBox(height: 8.h),
          // v22.5 — POLISH 1 : chaque vignette a un bouton X rouge en haut
          // à droite (Stack + Positioned, hitbox 28×28, padding interne pour
          // que la croix soit cliquable même très près du bord). Tap →
          // controller.removeImageAt(index). La méthode existait déjà mais
          // n'était pas câblée à l'UI.
          Wrap(
            spacing: 8.w,
            runSpacing: 8.h,
            children: [
              for (int i = 0; i < controller.imageFiles.length; i++)
                SizedBox(
                  width: 80.w,
                  height: 80.w,
                  child: Stack(
                    clipBehavior: Clip.none,
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(10.r),
                        child: Image.file(
                          controller.imageFiles[i],
                          width: 80.w,
                          height: 80.w,
                          fit: BoxFit.cover,
                        ),
                      ),
                      Positioned(
                        top: -6,
                        right: -6,
                        child: GestureDetector(
                          // 657 — clé stable pour le banc.
                          key: ValueKey<String>('publish657_photo_remove_$i'),
                          behavior: HitTestBehavior.opaque,
                          onTap: () => controller.removeImageAt(i),
                          child: Container(
                            width: 28.w,
                            height: 28.w,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: Colors.red,
                              border: Border.all(
                                color: Colors.white,
                                width: 2.w,
                              ),
                              boxShadow: [
                                BoxShadow(
                                  color: AppColors.greyColor.withValues(alpha: 0.10),
                                  blurRadius: 4,
                                  offset: const Offset(0, 2),
                                ),
                              ],
                            ),
                            child: Icon(
                              Icons.close_rounded,
                              size: 16.sp,
                              color: Colors.white,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              GestureDetector(
                // 657 — clé stable pour le banc.
                key: const ValueKey<String>('publish657_photo_add'),
                onTap: controller.pickImages,
                child: Container(
                  width: 80.w,
                  height: 80.w,
                  decoration: BoxDecoration(
                    color: AppColors.inputFill(context),
                    borderRadius: BorderRadius.circular(10.r),
                    border: Border.all(color: AppColors.divider(context)),
                  ),
                  child: Icon(
                    Icons.add_photo_alternate_outlined,
                    size: 28.sp,
                    color: AppColors.textSecondary(context),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
