
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667;
import 'package:hopetsit/utils/service_day650.dart';
import 'package:hopetsit/utils/ux651.dart' show dateRange651;
import 'package:hopetsit/widgets/care_text677.dart';
import 'package:hopetsit/utils/care677.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/owner_price661.dart';
import 'package:hopetsit/utils/duration_label656.dart';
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
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/dates620.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/widgets/dates620_widgets.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/widgets/pub662_kit.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/widgets/walk_when663.dart';
import 'package:hopetsit/utils/slot663.dart';
import 'package:hopetsit/widgets/app_switch.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/city_location_picker.dart';
import 'package:hopetsit/utils/postal_code2310.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/views/profile/my_pets_screen.dart';
import 'package:hopetsit/views/profile/widgets/contact_info_gate.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/publish_draft600.dart';
import 'package:hopetsit/utils/service_location587.dart';
import 'package:hopetsit/widgets/app_dialog_kit.dart';
import 'package:hopetsit/widgets/time_sheet667.dart' show ceilToStep667;
import 'package:hopetsit/widgets/maquette676l.dart';
import 'package:hopetsit/widgets/rex667.dart';

/// 677 — une case de la paire « Du / Au » ([date] vide = rien de choisi encore).
typedef _DateCell677 = ({Key key, String label, String empty, String date, VoidCallback onTap});

/// Largeur d'une case de date hors texte : marges (2 × 10), contour (2 × 1,5), disque (30), écart (8).
const double _kDateCellFixed677 = 61;

class PublishReservationRequestScreen extends StatefulWidget {
  const PublishReservationRequestScreen({
    super.key,
    this.editPost,
    this.initialPetId,
    this.initialServiceType,
    this.targetProvider,
  });

  /// 620 — demande lancée depuis la PawMap (fiche d'un membre → « Demander à
  /// … ») : même formulaire, prestataire visé en bandeau, services
  /// limités à ceux qu'il propose, estimation avec SON tarif.
  final TargetProvider620? targetProvider;
  final String? initialPetId;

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
      case 'walkTime': // 663
      case 'walkPast': // 663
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
        initialPetId: widget.initialPetId,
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
      accent: P662.owner,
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

  // ── 662 (PAM, retour de Daniel du 11/12 : « là il y a du gris aussi ») —
  // AUCUN neutre : tons teintés du profil propriétaire (kit `pub662_kit.dart`).
  // Fond = motif de pattes habituel (Backdrop661) ; cartes crème chaud ;
  // champs crème teinté à contour orange pâle ; aide en brun chaud.
  Color get _bg => U661.bg(context, accent: _accent);
  Color get _surface => P662.surface(context);
  Color get _line => P662.line(context);
  Color get _ink => P662.ink(context);
  Color get _muted => P662.soft(context);
  Color get _field => P662.chipBg(context);
  static const Color _accent = P662.owner;
  static const Color _ok = Color(0xFF078A3C);

  @override
  Widget build(BuildContext context) {
    // 661 (B, décisions de Daniel du 10/12) : quatre questions sur UN écran —
    // Pour qui ? · Quel service ? · Quand ? · Ton prix — puis la ville (une
    // ligne), le facultatif replié, et la barre fixe « Il manque… / Tout est
    // prêt » + « Publier ma demande ».
    // 662 — une question par carte, numérotée, titre fort + aide d'une ligne,
    // avancement discret sous le titre, récapitulatif au-dessus du bouton.
    return Scaffold(
      backgroundColor: _bg,
      appBar: AppBar(
        backgroundColor: _bg,
        elevation: 0,
        scrolledUnderElevation: 0,
        surfaceTintColor: Colors.transparent,
        iconTheme: IconThemeData(color: _ink),
        centerTitle: true,
        toolbarHeight: 56,
        // 676 (maquette) — la même flèche, dans un rond clair.
        leading: ModalRoute.of(context)?.impliesAppBarDismissal ?? false
            ? const BackCircle676(child: BackButton())
            : null,
        title: FittedBox( // 671 (ZOE, X32) — titre entier, jamais « … »
          fit: BoxFit.scaleDown,
          child: Text(
            // v441 — titre adapté au mode (création vs « Modifier »).
            controller.isEditMode ? 'edit_post_title'.tr : 'publish_request_title'.tr,
            style: P662.question(context).copyWith(fontSize: 17),
          ),
        ),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(13),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(U661.gutter, 0, U661.gutter, 8),
            child: Obx(() => Progress662(
                  key: const Key('pub662_progress'),
                  done: <bool>[
                    controller.stepPetsDone,
                    controller.stepServiceDone,
                    controller.stepDatesDone,
                    controller.budgetText.value.isNotEmpty && controller.budgetAmount != null,
                  ],
                )),
          ),
        ),
      ),
      body: Backdrop661(accent: _accent, child: SafeArea(
        bottom: false,
        child: SingleChildScrollView(
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          padding: EdgeInsets.fromLTRB(16.w, 8, 16.w, 24),
          child: Form(
            key: controller.formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // 676 (maquette) — bandeau du haut : le service, l'animal, Rex.
                Obx(() => _hero676()),
                const SizedBox(height: 18),
                // 620 — prestataire visé depuis la PawMap.
                if (widget.targetProvider != null) ...[
                  TargetProviderBanner620(provider: widget.targetProvider!),
                  const SizedBox(height: 12),
                ],
                // ── 1 · Pour qui ? ───────────────────────────────────────
                KeyedSubtree(key: _stepKeys[0], child: Obx(() => _card661(
                      key: const Key('dem661_animal'),
                      number: 1,
                      next: _isNext676(0),
                      title: 'dem661_t_animal'.tr,
                      help: 'pub662_help_animal'.tr,
                      done: controller.stepPetsDone,
                      error: _err661(const <String>['pet', 'species']),
                      trailing: controller.usesSpeciesPills ? _countStepper661() : null,
                      child: _buildPets661(),
                    ))),
                const SizedBox(height: 22),
                // ── 2 · Quel service ? (durée et lieu par défaut) ────────
                KeyedSubtree(key: _stepKeys[1], child: Obx(() => _card661(
                      key: const Key('dem661_service'),
                      number: 2,
                      next: _isNext676(1),
                      title: 'dem661_t_service'.tr,
                      help: 'pub662_help_service'.tr,
                      done: controller.stepServiceDone,
                      error: _err661(const <String>[
                        'serviceType', 'duration', 'venue', 'serviceLocation', 'meetingPoint',
                      ]),
                      child: _buildService661(),
                    ))),
                const SizedBox(height: 22),
                // ── 3 · Quand ? (la date ; l'heure est facultative) ──────
                KeyedSubtree(key: _stepKeys[2], child: Obx(() => _card661(
                      key: const Key('dem661_when'),
                      number: 3,
                      next: _isNext676(2),
                      title: 'dem661_t_when'.tr,
                      // 663 — promenade : jour, heure de départ et durée (l'heure n'est plus facultative).
                      help: controller.isWalkSlot663 ? 'form663_help_walk'.tr : 'pub662_help_when'.tr,
                      done: controller.stepDatesDone &&
                          !(controller.isWalkSlot663 &&
                              (controller.walkStartAt663 == null || controller.walkStartPast663)),
                      error: _err661(const <String>['startDate', 'walkDate', 'endDate', 'dateMode', 'walkTime', 'walkPast']),
                      child: _buildWhen661(),
                    ))),
                const SizedBox(height: 22),
                // ── 4 · Ton prix (Prix / Frais / Total) ──────────────────
                KeyedSubtree(key: _stepKeys[3], child: Obx(() => _card661(
                      key: const Key('budget587_section'),
                      number: 4,
                      next: _isNext676(3),
                      title: 'dem661_t_price'.tr,
                      help: 'dem661_price_sub'.tr,
                      done: controller.budgetAmount != null,
                      error: _err661(const <String>['price']),
                      optional: !controller.priceIsRequired661,
                      child: _buildBudgetSection(),
                    ))),
                const SizedBox(height: 18),
                // ── Ville (préremplie depuis le profil : une ligne) ──────
                KeyedSubtree(key: _stepKeys[4], child: Obx(() => _buildCity661())),
                const SizedBox(height: 6),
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

  /// 676 (maquette) — « PROMENADE · Quand sortir Rex ? » : ne fait que redire
  /// ce qui est déjà choisi dessous.
  Widget _hero676() {
    final String? st = controller.selectedServiceType.value;
    final bool walk = st == 'dog_walking';
    final String names = controller.selectedPetNames.trim();
    return Hero676(
      key: const Key('l676_pub_hero'),
      eyebrow: _service677(), // 677 — « Garde · chez le gardien »
      title: st == null
          ? l676('l676_hero_start')
          : l676(walk ? 'l676_hero_walk' : 'l676_hero_care')
              .replaceAll('{pet}', names.isEmpty ? l676('l676_your_pet') : names),
      subtitle: st == null ? l676('l676_hero_sub') : '',
      pose: st == null ? RexPose667.heart : (walk ? RexPose667.leash : RexPose667.house),
    );
  }

  /// 677 — le service tel que le propriétaire le lit une fois choisi : « Garde · chez le gardien ». Les tuiles du choix,
  /// elles, gardent une durée (« Garde multi-jours »).
  String _service677() => careLabel677(
        serviceType: controller.selectedServiceType.value,
        location: controller.serviceLocationDone ? controller.serviceLocationToSend : null,
        chosen: true, // ce qu'il lit ici est ce qui part
        viewerIsOwner: true,
      );

  /// 677 — « Chez moi » / « Chez le gardien » / « Point de rendez-vous · … » ; '' tant que rien n'est choisi.
  String _place677() => controller.serviceLocationDone
      ? carePlaceLine677(
          serviceType: controller.selectedServiceType.value,
          location: controller.serviceLocationToSend,
          chosen: true,
          viewerIsOwner: true,
          meetingPoint: controller.meetingPointText.value,
        )
      : '';

  /// 676 (maquette) — l'étape [step] est la prochaine à remplir : contour
  /// orange. Même règle que la ligne « Il manque : … » du bas.
  bool _isNext676(int step) {
    final String? f = controller.firstMissingField;
    return f != null && _stepForMissing(f) == step;
  }

  /// 661 — le bloc a un oubli marqué (après un appui sur « Publier »).
  bool _err661(List<String> fields) {
    if (!controller.triedSubmit661.value) return false;
    final all = controller.missingAll661;
    return fields.any(all.contains);
  }

  /// 662 — carte d'une question (kit 662) : pastille numérotée (coche une
  /// fois remplie), titre fort, aide d'une ligne, filet rouge si oubliée.
  Widget _card661({
    Key? key,
    required String title,
    required Widget child,
    int number = 0,
    String? help,
    bool done = false,
    bool error = false,
    bool next = false,
    bool optional = false,
    Widget? trailing,
  }) {
    return Step662(
      key: key,
      number: number,
      title: title,
      help: help,
      done: done,
      error: error,
      next: next,
      optionalLabel: optional && !done ? 'v565_pub_optional'.tr : null,
      trailing: trailing,
      child: child,
    );
  }

  /// 662 — puce de choix du kit : orange très pâle au repos, couleur pleine
  /// une fois choisie (≥ 48 dp).
  Widget _chip661({
    required Key key,
    required String label,
    required bool selected,
    required VoidCallback? onTap,
    Widget? leading,
    Color selectedColor = _accent,
  }) {
    return Chip662(
      key: key,
      label: label,
      selected: selected,
      onTap: onTap,
      leading: leading,
      selectedColor: selectedColor,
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
          height: 44,
          child: Icon(icon, size: 20,
              color: onTap == null ? P662.paleLine(context, _accent) : P662.accentText(context)),
        ),
      ),
    );
  }

  /// 661 — « − 1 + » à droite du titre (sans fiche animal).
  Widget _countStepper661() {
    final count = controller.animalCount.value;
    return Container(
      height: 44,
      decoration: BoxDecoration(
        color: _field,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: P662.paleLine(context, _accent)),
      ),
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
                fontWeight: FontWeight.w700,
                color: P662.chipFg(context),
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
      // 676 (maquette) — une ligne par animal : photo en carré arrondi, nom, race.
      pills = <Widget>[
        for (final p in controller.myPets)
          PetRow676(
            key: Key('dem661_pet_${p.id}'),
            name: p.petName.trim().isEmpty ? animalSpeciesI18nKey600(p.category).tr : p.petName,
            detail: p.breed.trim(),
            selected: controller.selectedPetIds.contains(p.id),
            onTap: () => controller.selectPet(p.id),
            photo: PhotoSquare676(
              size: 48,
              url: p.avatar.url,
              fallback: PawIconWidget(petSpeciesPawIcon(p.category), size: 26, color: P662.accentText(context)),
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
          spacing: 8,
          runSpacing: 10,
          children: pills,
        ),
        if (controller.petSelectionError.value && !controller.stepPetsDone) ...[
          SizedBox(height: 6.h),
          InterText(
            key: const Key('neo600_species_error'),
            text: controller.myPets.isEmpty
                ? 'neo600_species_required'.tr
                : 'publish_request_select_pet_required'.tr,
            fontSize: 13,
            fontWeight: FontWeight.w600,
            color: P662.error,
          ),
        ],
      ],
    );
  }

  /// 662 — « Quel service ? » : grandes tuiles illustrées, 2 par ligne,
  /// chacune à SA couleur (garde = bleu gardien, promenade = vert promeneur,
  /// préférence validée par Daniel) : pâle au repos, pleine une fois choisie.
  /// Durée de promenade et lieu déjà choisis (modifiables).
  Widget _buildService661() {
    final types = controller.serviceTypes;
    final st = controller.selectedServiceType.value;
    Widget tile(Map<String, String> t, double w) {
      final value = t['value']!;
      final selected = st == value;
      final offered = controller.serviceOffered(value);
      return SizedBox(
        width: w,
        child: ServiceTile662(
          key: Key('dates620_service_$value'),
          label: t['label']!,
          color: P662.service(value),
          selected: selected,
          icon: (Color c) => PawIconWidget(_serviceIcon(value), size: 22, color: c),
          onTap: offered ? () => controller.selectServiceType(value) : null,
        ),
      );
    }

    final rows = <Widget>[
      LayoutBuilder(builder: (BuildContext ctx, BoxConstraints box) {
        // Deux tuiles par ligne ; une seule si l'écran est très étroit et le
        // texte très grand (jamais de libellé coupé).
        final double scale = MediaQuery.textScalerOf(ctx).scale(1);
        final bool one = box.maxWidth < 300 && scale > 1.2;
        final double w = one ? box.maxWidth : (box.maxWidth - 10) / 2;
        return Wrap(
          spacing: 10,
          runSpacing: 10,
          children: [for (final t in types) tile(t, w)],
        );
      }),
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        ...rows,
        // 663 — promenade : la durée est le 3e bloc de « Quand ? » (Jour / Heure de départ / Durée).
        if (controller.shouldShowDuration && !controller.isWalkSlot663) ...[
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
    return Wrap(
      key: const Key('dem661_duration'),
      spacing: 8,
      runSpacing: 8,
      children: [
        for (int i = 0; i < all.length; i++)
          _chip661(
            key: Key('dem661_walk_${all[i]}'),
            label: _formatMinutes(all[i]),
            selected: controller.selectedDuration.value == all[i],
            onTap: () => controller.selectDuration(all[i]),
            selectedColor: P662.walker,
          ),
      ],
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
    final label = _place677();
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

  /// Ligne « icône · texte · action » (lieu, ville, dans la journée) :
  /// encart crème teinté, icône dans un petit disque orange pâle, action en
  /// lien orange (≥ 48 dp).
  Widget _lineRow661({
    Key? key,
    required IconData icon,
    required String text,
    String? action,
    Key? actionKey,
    VoidCallback? onAction,
  }) {
    Widget actionW({required bool stacked}) => GestureDetector(
          key: actionKey,
          behavior: HitTestBehavior.opaque,
          onTap: onAction,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 48, minWidth: 48),
            child: Padding(
              padding: EdgeInsets.symmetric(horizontal: stacked ? 4 : 10),
              child: Align(
                alignment: AlignmentDirectional.centerEnd,
                widthFactor: 1,
                heightFactor: 1,
                child: Text(
                  action!,
                  textAlign: TextAlign.end,
                  // 18/12 : l'orange du texte faisait 4,45 sur la case crème ;
                  // l'orange foncé des pastilles passe la barre des 4,5.
                  style: P662.strong(context, color: P662.chipFg(context), size: 14.5),
                ),
              ),
            ),
          ),
        );
    final Widget lead = Container(
      width: 34,
      height: 34,
      alignment: Alignment.center,
      decoration: BoxDecoration(color: P662.chipBg(context), shape: BoxShape.circle),
      child: Icon(icon, size: 18, color: P662.chipFg(context)),
    );
    final Widget label = Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Text(text, maxLines: 3, style: P662.strong(context, size: 14.5).copyWith(fontWeight: FontWeight.w500)),
    );
    return Container(
      key: key,
      constraints: const BoxConstraints(minHeight: 52),
      padding: const EdgeInsetsDirectional.fromSTEB(8, 2, 4, 2),
      decoration: BoxDecoration(
        color: P662.field(context),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: _line),
      ),
      // 662 — écran étroit ou gros caractères : l'action passe SOUS le texte
      // (jamais un mot coupé en deux).
      child: LayoutBuilder(builder: (BuildContext ctx, BoxConstraints box) {
        final double scale = MediaQuery.textScalerOf(ctx).scale(1);
        final bool stacked = action != null && box.maxWidth / scale < 250;
        if (stacked) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(children: [lead, const SizedBox(width: 10), Expanded(child: label)]),
              Align(alignment: AlignmentDirectional.centerEnd, child: actionW(stacked: true)),
            ],
          );
        }
        return Row(
          children: [
            lead,
            const SizedBox(width: 10),
            Expanded(child: label),
            if (action != null) actionW(stacked: false),
          ],
        );
      }),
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
      children.add(_datePair677(
        (key: const Key('dates620_approx_start'), label: '', empty: 'dates620_approx_from'.tr,
          date: _short661(controller.startDate.value), onTap: () => _pickDate(isStart: true)),
        (key: const Key('dates620_approx_end'), label: '', empty: 'dates620_approx_to'.tr,
          date: _short661(controller.endDate.value), onTap: () => _pickDate(isStart: false)),
      ));
    } else if (controller.isWalkSlot663) {
      // 663 — promenade : trois blocs Jour / Heure de départ / Durée.
      children.add(_buildWalk663());
    } else {
      final startTxt = twoDays ? _short661(controller.startDate.value) : controller.formattedStartDate;
      final endTxt = twoDays ? _short661(controller.endDate.value) : controller.formattedEndDate;
      if (twoDays) {
        children.add(_datePair677(
          (key: const Key('dem661_day_start'), label: 'dem661_from'.tr, empty: '${'dem661_from'.tr} …',
            date: startTxt, onTap: () => _pickDate(isStart: true)),
          (key: const Key('dem661_day_end'), label: 'dem661_to'.tr, empty: '${'dem661_to'.tr} …',
            date: endTxt, onTap: () => _pickDate(isStart: false)),
        ));
      } else {
        // 662 — le jour choisi en GRAND (« jeudi 17 décembre »).
        children.add(_dateOnlyRow(
          key: const Key('dem661_day_start'),
          dateText: startTxt.isEmpty ? 'dem661_day'.tr : _long662(controller.startDate.value, startTxt),
          onTap: () => _pickDate(isStart: true),
          placeholder: startTxt.isEmpty,
          big: true,
        ));
      }
      children.add(const SizedBox(height: 8));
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
          constraints: const BoxConstraints(minHeight: 48),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.event_repeat_rounded, size: 18, color: P662.accentText(context)),
              const SizedBox(width: 8),
              Flexible(
                child: Text(
                  'dem661_flex'.tr,
                  maxLines: 2,
                  style: P662.strong(context, color: P662.accentText(context), size: 14),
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

  /// 663 — « Quand ? » d'une promenade. Appelé dans l'Obx de la carte : toutes les valeurs Rx sont lues ICI
  /// (règle d'or GetX), le widget ne reçoit que des valeurs.
  Widget _buildWalk663() {
    final lang = Get.locale?.languageCode ?? 'fr';
    final now = controller.now663;
    final kind = controller.walkDayKind663;
    final day = controller.startDate.value;
    final mode = controller.walkStart663.value;
    final t = controller.startTime.value;
    final start = controller.walkStartAt663;
    final past = controller.pastError663.value || (controller.triedSubmit661.value && controller.walkStartPast663);
    final durations = <String>[
      ...PublishReservationRequestController.promenadeMinutes,
      ...PublishReservationRequestController.longOutingMinutes,
    ];
    return WalkWhen663(
      dayKind: kind,
      dayLabel: day == null ? '' : dayText663(day, now, lang),
      startMode: mode,
      timeLabel: t == null ? '' : clockText663(DateTime(2000, 1, 1, t.hour, t.minute), lang),
      in30Label: clockText663(in30Start663(now), lang),
      asapLabel: clockText663(asapStart663(now), lang),
      leadLabel: start == null || kind != 'today' ? '' : leadText663(start, now, lang),
      durations: durations,
      selectedDuration: controller.selectedDuration.value,
      durationLabel: _formatMinutes,
      past: past,
      missingTime: controller.triedSubmit661.value && day != null && start == null,
      onToday: () => controller.pickWalkDay663(0),
      onTomorrow: () => controller.pickWalkDay663(1),
      onPickDate: _pickWalkDate663,
      onAsap: () => controller.selectWalkStart663('asap'),
      onIn30: () => controller.selectWalkStart663('in30'),
      onPickTime: _pickWalkTime663,
      onDuration: (String m) => controller.selectDuration(m),
      onFixAsap: controller.fixPastWithAsap663,
    );
  }

  /// 663 — calendrier (jour de la semaine + date complète dans l'en-tête du sélecteur).
  Future<void> _pickWalkDate663() async {
    final now = controller.now663;
    final first = DateTime(now.year, now.month, now.day);
    final cur = controller.startDate.value;
    final initial = cur != null && !cur.isBefore(first) ? cur : first;
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: first,
      lastDate: DateTime(now.year + 1, now.month, now.day),
      barrierColor: AppColors.modalBarrier(),
      builder: (context, child) => Theme(data: P662.pickerTheme(context), child: child!),
    );
    if (picked == null) return;
    controller.setWalkDate663(picked);
  }

  /// 663 — heure de départ. Aujourd'hui, le sélecteur s'ouvre sur une heure À VENIR (dans 30 min), plus
  /// jamais sur « maintenant » (cause du départ passé du 12/12) ; une heure passée est refusée avec la
  /// correction.
  Future<void> _pickWalkTime663() async {
    final now = controller.now663;
    TimeOfDay initial = controller.startTime.value ?? const TimeOfDay(hour: 10, minute: 0);
    if (controller.walkDayKind663 == 'today' &&
        (controller.startTime.value == null || controller.walkStartPast663 || controller.walkStart663.value != 'at')) {
      final s = in30Start663(now);
      initial = TimeOfDay(hour: s.hour, minute: s.minute);
    }
    final picked = await _showTimePicker24(initial);
    if (picked == null) return;
    controller.setWalkTime663(picked);
    if (controller.walkStartPast663) controller.pastError663.value = true;
  }

  /// 662 — date longue (« jeudi 17 décembre ») pour le jour choisi.
  String _long662(DateTime? d, String fallback) {
    if (d == null) return fallback;
    final lang = Get.locale?.languageCode ?? 'fr';
    try {
      final t = DateFormat.MMMMEEEEd(lang).format(d);
      return t.isEmpty ? fallback : t[0].toUpperCase() + t.substring(1);
    } catch (_) {
      return fallback;
    }
  }

  /// 661 — date courte (« sam. 19 déc. ») pour les cases « Du / Au ».
  String _short661(DateTime? d) {
    if (d == null) return '';
    final lang = Get.locale?.languageCode ?? 'fr';
    try {
      return DateFormat.MMMEd(lang).format(d);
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
          constraints: const BoxConstraints(minHeight: 52),
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          decoration: BoxDecoration(
            color: filled ? P662.pale(context, _accent) : P662.field(context),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
                color: filled ? P662.accentText(context) : P662.fieldLine(context), width: filled ? 1.5 : 1.2),
          ),
          child: Row(
            children: [
              Icon(Icons.access_time_rounded, size: 17, color: P662.accentText(context)),
              SizedBox(width: 6.w),
              Expanded(
                child: InterText(
                  text: filled ? '$label $value' : label,
                  fontSize: 14,
                  fontWeight: filled ? FontWeight.w700 : FontWeight.w600,
                  color: filled ? _ink : P662.chipFg(context),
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
            constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
            icon: Icon(Icons.close_rounded, size: 20, color: P662.accentText(context)),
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
      // 663 — le lieu retenu, en clair, avec sa source (« ta position actuelle » / « ville de ton profil »).
      final src = controller.placeSource663.value;
      final gpsPostal = src == 'gps' ? controller.placePostal663.value.trim() : '';
      final postal = controller.needsPostal ? controller.postalText.value.trim() : gpsPostal;
      final city = controller.cityText.value.trim();
      final place = postal.isEmpty ? city : '$city · $postal';
      final String srcLabel = controller.locating663.value
          ? 'form663_locating'.tr
          : switch (src) {
              'gps' => 'form663_place_gps'.tr,
              'profile' => 'form663_place_profile'.tr,
              'manual' => 'form663_place_chosen'.tr,
              _ => '',
            };
      return Padding(
        key: const Key('dem661_city_line'),
        padding: EdgeInsets.symmetric(horizontal: 4.w),
        child: _lineRow661(
          key: const Key('form663_place_line'),
          icon: src == 'gps' ? Icons.my_location_rounded : Icons.location_on_outlined,
          text: srcLabel.isEmpty ? place : '$place\n$srcLabel',
          actionKey: const Key('dem661_city_change'),
          action: 'dem661_place_change'.tr,
          onAction: () => controller.cityOpen661.value = true,
        ),
      );
    }
    return _card661(
      key: const Key('dem661_city'),
      next: _isNext676(4),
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
      color: P662.surface(context).withValues(alpha: 0.92),
      borderRadius: BorderRadius.circular(18),
      child: InkWell(
        key: const Key('dem661_more'),
        borderRadius: BorderRadius.circular(18),
        splashColor: P662.pale(context, _accent),
        onTap: () => controller.moreOpen661.toggle(),
        child: Container(
          constraints: const BoxConstraints(minHeight: 56),
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: P662.paleLine(context, _accent)),
          ),
          child: Row(
            children: [
              Container(
                width: 32,
                height: 32,
                alignment: Alignment.center,
                decoration: BoxDecoration(color: P662.chipBg(context), shape: BoxShape.circle),
                child: Icon(open ? Icons.remove_rounded : Icons.add_rounded, size: 19, color: P662.accentText(context)),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    InterText(
                      text: open ? 'dem661_less'.tr : 'dem661_more'.tr,
                      fontSize: 14.5,
                      fontWeight: FontWeight.w700,
                      color: _ink,
                      maxLines: 2,
                    ),
                    if (!open)
                      InterText(
                        text: 'dem661_more_sub'.tr,
                        fontSize: 13,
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
          child: TextField(
            controller: controller.notesController,
            maxLines: 4,
            minLines: 3,
            textCapitalization: TextCapitalization.sentences,
            style: P662.body(context),
            cursorColor: _accent,
            decoration: P662.fieldDecoration(context, hint: 'publish_request_notes_hint'.tr),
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
        color: P662.field(context),
        borderRadius: BorderRadius.circular(14.r),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.visibility_rounded,
                  size: 16.sp, color: P662.owner),
              SizedBox(width: 8.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    InterText(
                      text: 'publish_show_character'.tr,
                      fontSize: 13.sp,
                      fontWeight: FontWeight.w700,
                      color: P662.ink(context),
                    ),
                    InterText(
                      text: 'publish_show_character_hint'.tr,
                      fontSize: 11.5.sp,
                      color: P662.soft(context),
                    ),
                  ],
                ),
              ),
              SizedBox(width: 8.w),
              AppSwitch(
                value: controller.showAnimalCharacter.value,
                onChanged: (v) => controller.showAnimalCharacter.value = v,
                accent: P662.owner,
              ),
            ],
          ),
          if (controller.showAnimalCharacter.value) ...[
            SizedBox(height: 10.h),
            Container(
              width: double.infinity,
              padding: EdgeInsets.all(12.w),
              decoration: BoxDecoration(
                color: AppColors.softTint(P662.owner, 0.06),
                borderRadius: BorderRadius.circular(12.r),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  InterText(
                    text: 'publish_character_preview_label'.tr,
                    fontSize: 12.sp,
                    fontWeight: FontWeight.w700,
                    color: P662.owner,
                  ),
                  SizedBox(height: 8.h),
                  if (selectedPets.isEmpty)
                    InterText(
                      text: 'publish_character_no_pet_selected'.tr,
                      fontSize: 12.sp,
                      color: P662.muted(context),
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
      final service = careName677(controller.selectedServiceType.value); // 677 — le lieu a sa ligne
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
      final location = _place677();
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

  Widget _summaryRow(IconData icon, String label, String value, {bool last = false, Key? key}) {
    final filled = value.trim().isNotEmpty;
    final String shown = filled ? value : 'v565_pub_summary_missing'.tr;
    // 677 — taille fixe : `InterText` appliquait l'échelle une 2e fois (8 points sur un écran de 320).
    final TextStyle style = inter667(
      size: 13,
      weight: filled ? FontWeight.w600 : FontWeight.w400,
      color: filled ? P662.ink(context) : P662.soft(context),
    );
    final Widget lead = Icon(icon, size: 16.sp, color: filled ? P662.owner : P662.paleLine(context, _accent));
    final Widget name = Text(label, style: inter667(size: 12.5, color: P662.soft(context)));
    return Padding(
      key: key,
      padding: EdgeInsets.only(bottom: last ? 0 : 10.h),
      child: LayoutBuilder(builder: (BuildContext context, BoxConstraints box) {
        final double room = box.maxWidth - 16.sp - 112.w;
        // Une plage trop longue pour sa colonne (deux années) prend toute la largeur, sous son libellé.
        final bool under = CareText677.fit(context, shown, style, room).$2 < 0.9;
        return Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            lead,
            SizedBox(width: 10.w),
            if (under)
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [name, const SizedBox(height: 2), CareText677(shown, style: style)],
                ),
              )
            else ...[
              SizedBox(width: 96.w, child: name),
              SizedBox(width: 6.w),
              Expanded(child: CareText677(shown, style: style)),
            ],
          ],
        );
      }),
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
      // 662 — récapitulatif clair juste au-dessus du bouton, une fois prêt.
      controller.budgetText.value;
      controller.startDate.value;
      controller.startTime.value; // 663
      controller.walkStart663.value; // 663
      controller.selectedDuration.value; // 663
      final String recap = ready ? _recap662() : '';
      // 661 (ZOE n°3) — clavier ouvert : la barre (et « Publier ») passe
      // AU-DESSUS du clavier, plus d'appui perdu pour le fermer.
      final double kb = MediaQuery.viewInsetsOf(context).bottom;
      final bool okBar = kb > 0 &&
          _priceFocus661.hasFocus &&
          defaultTargetPlatform == TargetPlatform.iOS;
      final Color hintColor = ready
          ? (P662.dark(context) ? const Color(0xFF6CDA9A) : const Color(0xFF077A38))
          : (tried ? P662.error : P662.chipFg(context));
      return Padding(
        padding: EdgeInsets.only(bottom: kb),
        child: Container(
        padding: EdgeInsets.fromLTRB(
            U661.gutter, 12, U661.gutter, okBar ? 0 : (kb > 0 ? 10 : 10 + appBottomInset(context))),
        decoration: BoxDecoration(
          color: P662.surface(context),
          borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
          border: Border(top: BorderSide(color: P662.paleLine(context, _accent))),
          boxShadow: P662.dark(context)
              ? null
              : const <BoxShadow>[BoxShadow(color: Color(0x1FE53715), blurRadius: 24, offset: Offset(0, -6))],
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
                    ready ? Icons.check_circle_rounded : Icons.info_rounded,
                    size: 18,
                    color: ready ? _ok : hintColor,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: OneLine657(child: InterText(
                      key: const Key('dem661_hint'),
                      text: hint,
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      color: hintColor,
                      maxLines: 1,
                    )),
                  ),
                  if (!ready)
                    Icon(Icons.chevron_right_rounded, size: 20, color: hintColor),
                ],
              ),
            ),
            if (recap.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Container(
                  key: const Key('pub662_recap'),
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                    color: P662.pale(context, _accent),
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: CareText677(
                    recap,
                    maxLines: 4,
                    style: P662.strong(context, color: P662.chipFg(context), size: 13.5),
                  ),
                ),
              ),
            const SizedBox(height: 10),
            // Bouton principal : plein, couleur du profil ; désactivé = orange
            // pâle (jamais gris). « Publication… » garde le libellé.
            Primary661(
              key: const Key('dem661_publish'),
              label: submitting
                  ? 'post_button_posting'.tr
                  : !ready ? 'dem675_continue'.tr
                  : (controller.isEditMode
                      ? 'edit_post_save_button'.tr
                      : 'dem661_publish'.tr),
              accent: _accent,
              height: 56,
              icon: !ready ? Icons.arrow_forward_rounded : controller.isEditMode ? Icons.check_rounded : Icons.send_rounded,
              loading: submitting,
              onTap: submitting
                  ? null
                  : () async {
                      // 661 (B) — la demande part au premier appui ;
                      // téléphone et adresse sont proposés APRÈS
                      // (contactAfterPublishOwner661). Coupe-circuit
                      // kPublishFirst661 = false : feuille avant, comme avant.
                      if (!kPublishFirst661 &&
                          controller.firstMissingField == null &&
                          !await ensureContactInfo(context, role: 'owner')) {
                        return;
                      }
                      final before = controller.firstMissingField;
                      // 675 (ZOE) — toujours par submit() : lui seul attend la position en route avant de
                      // dire « il manque la ville ».
                      await controller.submit();
                      if (before == null || !mounted) return;
                      final after = controller.firstMissingField;
                      if (after == null) return;
                      // Après l'image : submit() vient peut-être d'ouvrir le bloc à compléter.
                      WidgetsBinding.instance.addPostFrameCallback((_) {
                        if (mounted) _goToMissing(after);
                      });
                    },
            ),
            // 661 (B) — le rappel rassurant ; 676 (maquette) : centré sous le bouton.
            if (!controller.isEditMode)
              Padding(
                padding: const EdgeInsets.only(top: 10),
                child: OneLine657(alignment: Alignment.center, child: InterText(
                  key: const Key('dem661_pay_later'),
                  text: 'price661_note'.tr,
                  fontSize: 13,
                  color: _muted,
                  maxLines: 1,
                )),
              ),
            if (okBar)
              Align(
                alignment: Alignment.centerRight,
                child: Link662(
                  key: const Key('dem661_kb_ok'),
                  label: 'common_ok'.tr,
                  onTap: () => _priceFocus661.unfocus(),
                ),
              ),
          ],
        ),
      ),
      );
    });
  }

  /// 662 — « Rex · Garde · sam. 19 déc. · 40 € (48 € au total) ».
  String _recap662() {
    // 663 — promenade : le créneau exact et le prix, juste au-dessus du bouton.
    if (controller.isWalkSlot663) {
      final slot = controller.slotSummary663(Get.locale?.languageCode ?? 'fr');
      final cur663 = controller.budgetCurrency;
      final p663 = OwnerPrice661.of(controller.budgetAmount, cur663);
      // 663 (D11) — le jour sur sa ligne, puis « heures · durée · prix » : la plage d'heures reste entière, et le
      // prix ne se sépare pas de sa monnaie.
      return <String>[
        if (slot.isNotEmpty) slotOnTwoLines663(slot),
        if (p663 != null) noBreak663(CurrencyHelper.formatCompact(cur663, p663.price)),
      ].join(' · ');
    }
    final parts = <String>[];
    final pets = controller.animalSummary.trim();
    if (pets.isNotEmpty) parts.add(pets);
    final svc = _service677();
    if (svc.isNotEmpty) parts.add(svc);
    final d = controller.startDate.value;
    if (d != null) {
      final e = controller.endDate.value;
      // 677 — « 3 → 5 janv. » (un seul jour : « sam. 19 déc. »), jamais coupé.
      parts.add(dateRange651(
        serviceDay: ServiceDay650.format(d),
        endDay: e == null ? null : ServiceDay650.format(e),
        weekday: e == null || _sameDay(d, e),
      ));
    }
    final cur = controller.budgetCurrency;
    final p = OwnerPrice661.of(controller.budgetAmount, cur);
    if (p != null) {
      parts.add(CurrencyHelper.formatCompact(cur, p.price));
    }
    return parts.join(' · ');
  }

  bool _sameDay(DateTime a, DateTime b) => a.year == b.year && a.month == b.month && a.day == b.day;

  /// Carte d'étape : numéro (ou icône), titre, état « fait » / « facultatif ».
  /// v587 (budget, option A de Daniel) — « Mon budget », facultatif : un
  /// montant dans la devise du propriétaire. Il s'affiche dans la bulle orange
  /// de la PawMap (« 35 € »), sur la carte d'annonce et la fiche. Vide = rien
  /// (la bulle montre l'icône du service, jamais « 0 € »).
  Widget _buildBudgetSection() {
    final cur = controller.budgetCurrency;
    final hint = _priceHint661(cur);
    final focused = _priceFocus661.hasFocus;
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
          // 661 — au focus, la page remonte assez pour montrer le bloc
          // Prix / Frais / Total au-dessus de la barre du bas.
          scrollPadding: const EdgeInsets.only(bottom: 240),
          style: P662.amount(context, total: true).copyWith(fontSize: 22),
          cursorColor: _accent,
          decoration: P662.fieldDecoration(
            context,
            hint: 'price661_hint'.tr,
            radius: 16,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
            attention: focused,
            prefix: Padding(
              padding: const EdgeInsetsDirectional.only(start: 10, end: 6),
              child: Container(
                width: 34,
                height: 34,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: controller.budgetAmount != null ? _accent : P662.chipBg(context),
                  shape: BoxShape.circle,
                ),
                child: Icon(Icons.payments_rounded, size: 18,
                    color: controller.budgetAmount != null ? Colors.white : P662.accentText(context)),
              ),
            ),
            suffix: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14),
              child: Center(
                widthFactor: 1,
                child: Text(
                  CurrencyHelper.symbol(cur),
                  style: P662.strong(context, color: P662.accentText(context), size: 17),
                ),
              ),
            ),
          ),
        ),
        // 662 — exemples à toucher (dans la devise du compte) : même effet
        // que taper le montant au clavier, aucune règle de prix changée.
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final v in _priceExamples662(cur))
              _chip661(
                key: Key('pub662_price_$v'),
                label: CurrencyHelper.formatCompact(cur, v.toDouble()),
                selected: controller.budgetAmount == v.toDouble(),
                onTap: () {
                  controller.budgetController.text = '$v';
                  controller.onBudgetChanged('$v');
                  _priceFocus661.unfocus();
                },
              ),
          ],
        ),
        if (hint.isNotEmpty) ...[
          const SizedBox(height: 10),
          Row(
            key: const Key('dem661_price_hint'),
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsets.only(top: 1),
                child: Icon(Icons.insights_rounded, size: 16, color: P662.accentText(context)),
              ),
              const SizedBox(width: 6),
              Expanded(child: Text(hint, maxLines: 3, style: P662.caption(context))),
            ],
          ),
        ],
        ..._priceRecap661(cur),
      ],
    );
  }

  /// 662 — montants d'exemple selon la devise du compte (affichage
  /// 668 — Daniel, 18/12 : « rajoute 100 ou 1000, 10 20 ce n'est pas suffisant » ;
  /// seulement : le prix reste celui que la personne choisit).
  List<int> _priceExamples662(String cur) {
    switch (cur.toUpperCase()) {
      case 'JPY':
        return const <int>[1500, 2000, 3000, 15000, 150000];
      case 'KRW':
        return const <int>[15000, 20000, 30000, 150000, 1500000];
      case 'PLN':
        return const <int>[40, 60, 80, 400, 4000];
      default:
        return const <int>[10, 15, 20, 100, 1000];
    }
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
    // 667 — « dès » ne dépasse jamais le vrai prix le plus bas : arrondi à
    // l'unité INFÉRIEURE (la médiane « autour de » garde son arrondi).
    final from = CurrencyHelper.format(cur, (e.fromRate! * q + 1e-9).floorToDouble(), decimals: 0);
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
      const SizedBox(height: 12),
      Container(
        key: const Key('price661_recap'),
        padding: const EdgeInsets.fromLTRB(14, 6, 14, 6),
        decoration: BoxDecoration(
          color: P662.pale(context, _accent),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: P662.paleLine(context, _accent)),
        ),
        child: Column(
          children: [
            Amount662(label: 'price661_title'.tr, value: money(p.price)),
            Amount662(label: 'price661_row_fee'.tr, value: money(p.fee)),
            const Rule662(vertical: 4),
            Amount662(label: 'price661_row_total'.tr, value: money(p.total), total: true),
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
          color: P662.soft(context),
          maxLines: 2,
        ),
        SizedBox(height: 4.h),
        InterText(
          text: 'c1011_hours_sub'.tr,
          fontSize: 12.sp,
          color: P662.soft(context),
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
    final accent = P662.owner;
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
                  color: P662.ink(context),
                  maxLines: 2,
                ),
                SizedBox(height: 2.h),
                InterText(
                  text: sub,
                  fontSize: 12.sp,
                  color: P662.soft(context),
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
    final accent = P662.owner;
    final text = filled
        ? '$label ${TimePhrase656.clock(value.hour, value.minute)}' // 671 — « De 9 h »
        : label;
    return GestureDetector(
      key: key,
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: Container(
        height: 48.h,
        padding: EdgeInsets.only(left: 14.w, right: filled ? 4.w : 14.w),
        decoration: BoxDecoration(
          color: P662.field(context),
          borderRadius: BorderRadius.circular(12.r),
          border: Border.all(
            color: filled
                ? accent.withValues(alpha: 0.3)
                : P662.fieldLine(context),
          ),
        ),
        child: Row(
          children: [
            Icon(Icons.access_time_rounded,
                size: 16.sp,
                color: filled ? accent : P662.soft(context)),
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
                      ? P662.ink(context)
                      : P662.soft(context),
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
          color: AppColors.softTint(P662.owner, 0.05),
          borderRadius: BorderRadius.circular(14.r),
          border: Border.all(
            color: P662.owner.withValues(alpha: 0.4),
          ),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.add_rounded, size: 18.sp, color: P662.owner),
            SizedBox(width: 8.w),
            InterText(
              text: 'publish_request_add_pet'.tr,
              fontSize: 13.sp,
              fontWeight: FontWeight.w700,
              color: P662.owner,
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
                  size: 16.sp, color: P662.owner),
              SizedBox(width: 6.w),
              InterText(
                text: p.petName,
                fontSize: 13.sp,
                fontWeight: FontWeight.w700,
                color: P662.ink(context),
              ),
            ],
          ),
          SizedBox(height: 6.h),
          if (traits.isEmpty)
            InterText(
              text: 'publish_character_preview_empty'.tr,
              fontSize: 11.sp,
              color: P662.muted(context),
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
                          color: P662.owner
                              .withValues(alpha: 0.10),
                          borderRadius: BorderRadius.circular(14.r),
                          border: Border.all(
                            color:
                                P662.owner.withValues(alpha: 0.3),
                          ),
                        ),
                        child: InterText(
                          text: 'pet_trait_$t'.tr,
                          fontSize: 11.sp,
                          fontWeight: FontWeight.w600,
                          color: P662.owner,
                        ),
                      ))
                  .toList(),
            ),
        ],
      ),
    );
  }

  /// 677 — les deux dates d'une garde : « Du » / « Au » en petit AU-DESSUS de la
  /// date. Côte à côte quand les deux dates tiennent chacune sur UNE ligne, sinon
  /// l'une sous l'autre (petit écran, gros caractères, langue longue) : une date
  /// n'est jamais coupée ni renvoyée à la ligne. On MESURE, on ne devine pas.
  Widget _datePair677(_DateCell677 a, _DateCell677 b) {
    const double gap = 8;
    return LayoutBuilder(builder: (BuildContext ctx, BoxConstraints box) {
      final double room = (box.maxWidth - gap) / 2 - _kDateCellFixed677;
      double widthOf(String text, TextStyle style) {
        final TextPainter p = TextPainter(
          text: TextSpan(text: text, style: style),
          textDirection: Directionality.of(ctx),
          textScaler: MediaQuery.textScalerOf(ctx),
          locale: Localizations.maybeLocaleOf(ctx),
          maxLines: 1,
        )..layout();
        final double w = p.width;
        p.dispose();
        return w;
      }

      bool fits(_DateCell677 c) =>
          widthOf(c.date.isEmpty ? c.empty : c.date, P662.strong(ctx, size: 14.5)) + 1 <= room;
      Widget cell(_DateCell677 c) => _dateOnlyRow(
            key: c.key,
            label: c.date.isEmpty ? '' : c.label,
            dateText: c.date.isEmpty ? c.empty : c.date,
            onTap: c.onTap,
            placeholder: c.date.isEmpty,
            oneLine: true,
          );
      if (fits(a) && fits(b)) {
        // Même hauteur pour les deux, même si une seule est remplie.
        return IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [Expanded(child: cell(a)), const SizedBox(width: gap), Expanded(child: cell(b))],
          ),
        );
      }
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [cell(a), const SizedBox(height: gap), cell(b)],
      );
    });
  }

  /// 620 — case de date. 662 : crème teinté à contour orange pâle ; une
  /// fois remplie, contour orange plein, disque orange + jour en grand.
  Widget _dateOnlyRow({
    Key? key,
    required String dateText,
    required VoidCallback onTap,
    required bool placeholder,
    bool big = false,
    String label = '',
    bool oneLine = false,
  }) {
    final filled = !placeholder;
    final TextStyle small = P662.strong(context, color: filled ? _ink : P662.chipFg(context), size: 14.5);
    return Semantics(
      button: true,
      label: label.isEmpty ? dateText : '$label $dateText',
      child: GestureDetector(
        key: key,
        onTap: onTap,
        behavior: HitTestBehavior.opaque,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          constraints: BoxConstraints(minHeight: big ? 60 : 52),
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
          decoration: BoxDecoration(
            color: filled ? P662.pale(context, _accent) : P662.field(context),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: filled ? P662.accentText(context) : P662.fieldLine(context),
              width: filled ? 1.5 : 1.2,
            ),
          ),
          child: Row(
            children: [
              Container(
                width: big ? 38 : 30,
                height: big ? 38 : 30,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: filled ? _accent : P662.chipBg(context),
                  shape: BoxShape.circle,
                ),
                child: Icon(Icons.calendar_month_rounded,
                    size: big ? 20 : 16, color: filled ? Colors.white : P662.accentText(context)),
              ),
              SizedBox(width: big ? 12 : 8),
              Expanded(
                child: big
                    ? Text(
                        dateText,
                        maxLines: 2,
                        style: filled
                            ? P662.big(context)
                            : P662.strong(context, color: P662.chipFg(context), size: 16),
                      )
                    : Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.center,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          if (label.isNotEmpty)
                            Text(label, maxLines: 1, style: P662.caption(context).copyWith(fontSize: 12, height: 1.2)),
                          // La paire a déjà mesuré la place ; OneLine657 = filet pour un texte encore plus grand.
                          if (oneLine)
                            OneLine657(child: Text(dateText, maxLines: 1, softWrap: false, style: small))
                          else
                            Text(dateText, maxLines: 2, style: small),
                        ],
                      ),
              ),
              if (big)
                Icon(Icons.chevron_right_rounded, size: 22, color: P662.accentText(context)),
            ],
          ),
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
      barrierColor: AppColors.modalBarrier(),
      builder: (context, child) {
        // Audit mode sombre — le TimePicker était déjà thémé (v442) mais le
        // DatePicker restait figé en ColorScheme.light : calendrier blanc
        // aveuglant en thème sombre.
        // 661 (PAM, 2e passe) — calendrier du kit : surface claire, plus de
        // voile rose, l'accent seulement sur le jour choisi.
        return Theme(
          data: P662.pickerTheme(context),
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

  /// Sélecteur d'heure 24 h aux couleurs de l'app (étape 3 et précisions 1011). 663 — une seule source, partagée
  /// avec le parcours sans compte : widgets/walk_when663.dart.
  Future<TimeOfDay?> _showTimePicker24(TimeOfDay initial) => showWalkTimePicker663(context, initial);

  Future<void> _pickTime({required bool isStart}) async {
    final now = ceilToStep667(TimeOfDay.now()); // 667 — « maintenant » arrondi au pas de 5 min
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
            color: P662.soft(context),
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
                color: P662.ink(context),
              ),
              decoration: InputDecoration(
                counterText: '',
                hintText: 'svc587_meeting_hint'.tr,
                hintStyle: TextStyle(
                  fontSize: 13.sp,
                  color: P662.soft(context),
                ),
                prefixIcon: Padding(
                  padding: EdgeInsets.all(12.w),
                  child: PawIconWidget(PawIcon.pin, size: 18.sp, color: accent),
                ),
                filled: true,
                fillColor: P662.field(context),
                contentPadding:
                    EdgeInsets.symmetric(horizontal: 14.w, vertical: 12.h),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14.r),
                  borderSide: BorderSide(color: P662.fieldLine(context)),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14.r),
                  borderSide: BorderSide(
                    color: meeting.trim().isEmpty
                        ? accent.withValues(alpha: 0.55)
                        : P662.fieldLine(context),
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
                ? AppColors.softTint(accent, 0.08)
                : P662.field(context),
            borderRadius: BorderRadius.circular(14.r),
            border: Border.all(
              color: selected ? accent : P662.fieldLine(context),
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
                  color: selected ? accent : AppColors.softTint(accent, 0.14),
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
                      color: selected ? accent : P662.ink(context),
                    ),
                    if (sub.isNotEmpty) ...[
                      SizedBox(height: 2.h),
                      InterText(
                        text: sub,
                        fontSize: 11.sp,
                        color: P662.soft(context),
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
      {'value': 'owners_home', 'label': 'svc587_opt_at_owner'},
      {'value': 'sitters_home', 'label': 'svc587_opt_at_sitter'},
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        InterText(
          text: 'house_sitting_venue_label'.tr,
          fontSize: 14.sp,
          fontWeight: FontWeight.w500,
          color: P662.soft(context),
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
                        ? P662.owner
                        : P662.field(context),
                    borderRadius: BorderRadius.circular(20.r),
                    border: Border.all(
                      color: selected
                          ? P662.owner
                          : P662.fieldLine(context),
                      width: 1,
                    ),
                  ),
                  child: InterText(
                    text: opt['label']!.tr,
                    fontSize: 12.sp,
                    fontWeight: FontWeight.w500,
                    color: selected
                        ? Colors.white
                        : P662.muted(context),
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
          color: P662.soft(context),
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
                      ? P662.owner.withValues(alpha: 0.08)
                      : P662.field(context),
                  borderRadius: BorderRadius.circular(14.r),
                  border: Border.all(
                    color: selected
                        ? P662.owner
                        : P662.fieldLine(context),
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
                              ? P662.owner
                              : P662.soft(context),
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
                                  color: P662.owner,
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
                        color: P662.ink(context),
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
      final accent = P662.owner;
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
              controller.markPlaceChosen663(); // 663 — choisi à la main : la position du moment ne le remplace plus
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
              style: P662.body(context),
              decoration: InputDecoration(
                counterText: '',
                labelText: 'postal2310_label'.tr,
                labelStyle: P662.body(context, color: P662.soft(context)),
                hintText: 'postal2310_hint'.tr,
                hintStyle: P662.body(context, color: P662.muted(context)),
                prefixIcon: Padding(
                  padding: EdgeInsets.all(12.w),
                  child: PawIconWidget(PawIcon.pin, size: 18.sp, color: P662.muted(context)),
                ),
                filled: true,
                fillColor: P662.field(context),
                contentPadding:
                    EdgeInsets.symmetric(horizontal: 14.w, vertical: 12.h),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(U661.rChip),
                  borderSide: BorderSide(color: P662.fieldLine(context)),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(U661.rChip),
                  borderSide: BorderSide(
                    color: postalMissing
                        ? P662.accentText(context)
                        : P662.fieldLine(context),
                  ),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(U661.rChip),
                  borderSide: BorderSide(color: accent, width: 1.4),
                ),
              ),
            ),
            SizedBox(height: 6.h),
            Text('postal2310_help_request'.tr, style: P662.caption(context)),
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
            color: P662.ink(context),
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
                              color: P662.error,
                              border: Border.all(
                                color: Colors.white,
                                width: 2.w,
                              ),
                              boxShadow: [
                                BoxShadow(
                                  color: const Color(0x33E53715),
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
                    color: P662.field(context),
                    borderRadius: BorderRadius.circular(10.r),
                    border: Border.all(color: P662.fieldLine(context)),
                  ),
                  child: Icon(
                    Icons.add_photo_alternate_outlined,
                    size: 28.sp,
                    color: P662.soft(context),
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
