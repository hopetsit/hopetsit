import 'dart:async';

import 'package:hopetsit/utils/extra_pets667.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/utils/dates620.dart' show PricingEstimate620, fetchEstimate620;
import 'package:hopetsit/utils/direct_estimate668.dart';
import 'package:hopetsit/utils/server_error_message.dart';
import 'package:hopetsit/utils/pay_state667.dart';
import 'package:hopetsit/utils/service_day650.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/sitter_model.dart';
import 'package:hopetsit/models/walker_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/repositories/pet_repository.dart';
import 'package:hopetsit/repositories/walker_repository.dart';
import 'package:hopetsit/models/pet_model.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/views/pet_owner/bottom_nav/bottom_nav_wrapper.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:intl/intl.dart';
import 'package:hopetsit/utils/time_phrase656.dart';

class SendRequestController extends GetxController {
  final String serviceProviderName;
  final String serviceProviderId;

  /// Session v15-3 — role of the provider we're sending the request to.
  /// 'walker' → only `dog_walking` service is offered (auto-selected).
  /// 'sitter' → Garderie (`day_care`) + Garde multi-jours (`pet_sitting`).
  /// Defaults to 'sitter' to preserve legacy callers that don't pass a role.
  final String serviceProviderRole;

  /// v584 — pré-remplissage depuis la PawMap (voir SendRequestScreen).
  final String? initialServiceType;
  final bool preselectFirstPet;

  /// 667 — « Réserver à nouveau » (voir SendRequestScreen).
  final List<String> initialPetIds667;
  final String initialDescription667;
  final int? initialDuration667;
  final String? initialVenue667;

  /// 668 — dates, heures, durée, animaux et service de la demande qui vient
  /// d'être publiée. Null = écran comme avant.
  final DirectWish668? wish668;

  SendRequestController({
    required this.serviceProviderName,
    required this.serviceProviderId,
    this.serviceProviderRole = 'sitter',
    this.initialServiceType,
    this.preselectFirstPet = false,
    this.initialPetIds667 = const <String>[],
    this.initialDescription667 = '',
    this.initialDuration667,
    this.initialVenue667,
    this.wish668,
    OwnerRepository? ownerRepository,
    WalkerRepository? walkerRepository,
  })  : _ownerRepository = ownerRepository ?? Get.find<OwnerRepository>(),
        _walkerRepository =
            walkerRepository ?? Get.find<WalkerRepository>();

  final OwnerRepository _ownerRepository;
  final WalkerRepository _walkerRepository;

  final formKey = GlobalKey<FormState>();
  final petNameController = TextEditingController();
  final descriptionController = TextEditingController();

  final Rxn<DateTime> selectedDate = Rxn<DateTime>();
  final Rx<DateTime> focusedDate =
      DateTime.now().obs; // UI focus for week strip

  /// Start/End date and time for Dates section (image layout)
  final Rxn<DateTime> startDate = Rxn<DateTime>();
  final Rxn<DateTime> endDate = Rxn<DateTime>();
  final Rxn<TimeOfDay> startTime = Rxn<TimeOfDay>();
  final Rxn<TimeOfDay> endTime = Rxn<TimeOfDay>();

  /// Daily Times section (start/end time for the day)
  final Rxn<TimeOfDay> dailyStartTime = Rxn<TimeOfDay>();
  final Rxn<TimeOfDay> dailyEndTime = Rxn<TimeOfDay>();

  /// If true, time slot is optional and will not be required on submit
  final RxBool isAllDay = true.obs;

  /// Validation error message for date/time validation
  final RxnString dateTimeValidationError = RxnString();

  final RxnString selectedTimeSlot = RxnString('allday');
  final RxnString selectedServiceType = RxnString();
  final RxnString selectedDuration =
      RxnString(); // For dog_walking: '30' or '60'
  final RxnString houseSittingVenue = RxnString();
  final RxBool isLoading = false.obs;
  // v20.0.14 — passé à true lors du premier clic "Envoyer" → les sections
  // incomplètes s'entourent en orange pour guider l'utilisateur.
  final RxBool attemptedSubmit = false.obs;
  final RxBool _petNameHasText = false.obs;
  final RxBool _descriptionHasText = false.obs;
  /// v613 — taux de commission RÉEL de ce prestataire, lu sur le serveur
  /// (`GET /pricing/commission-rate`, même calcul que la réservation : 15 %
  /// Top, 20 % sinon). Null tant qu'il n'est pas connu : l'estimation affiche
  /// alors « À confirmer » plutôt qu'un pourcentage figé.
  final RxnDouble commissionRate = RxnDouble();

  /// Le contrôleur est recréé à chaque build de l'écran : on garde le taux
  /// déjà lu pour ne pas refaire l'appel ni faire clignoter l'estimation.
  static final Map<String, double> _commissionRateCache = <String, double>{};

  final Rxn<SitterModel> _sitter = Rxn<SitterModel>();
  /// Session v16-owner-walker — loaded when serviceProviderRole == 'walker'
  /// so `_referenceRateForBookingPayload` can derive basePrice from walkRates
  /// instead of calling Sitter.findById on an id that doesn't exist.
  final Rxn<WalkerModel> _walker = Rxn<WalkerModel>();

  final List<String> timeSlots = const [
    '11:30 AM',
    '12:00 PM',
    '12:30 PM',
    '1:00 PM',
    '1:30 PM',
    '2:00 PM',
    '3:00 PM',
  ];

  /// Service catalog — session v15-3. We now return **role-specific** services
  /// so the Owner can't pick "Séjour nocturne" when asking a walker, or
  /// "Promenade" when asking a sitter. Labels reuse the canonical keys from
  /// the Publish flow to stay in sync (one source of truth across the app).
  ///   • walker → `dog_walking` only
  ///   • sitter → `day_care` (Garderie) + `pet_sitting` (Garde multi-jours)
  List<Map<String, String>> get serviceTypes {
    if (serviceProviderRole == 'walker') {
      return [
        {
          'value': 'dog_walking',
          'label': 'publish_request_service_walking'.tr,
        },
      ];
    }
    // Default: sitter catalog
    return [
      {
        'value': 'day_care',
        'label': 'publish_request_service_daycare'.tr,
      },
      {
        'value': 'pet_sitting',
        'label': 'publish_request_service_pet_sitting'.tr,
      },
    ];
  }

  @override
  void onInit() {
    super.onInit();
    // Clear all fields when screen is opened
    _clearAllFields();
    // Listen to text changes to make button reactive
    petNameController.addListener(_onPetNameChanged);
    descriptionController.addListener(_onDescriptionChanged);
    // Session v15-3 — walker only offers 1 service, pre-select it so the
    // Owner doesn't have to tap to confirm "Promenade" each time. Also
    // flip isAllDay off: a walk is a punctual event with a specific start
    // time (not an all-day booking like sitter), so we require the hour.
    if (serviceProviderRole == 'walker') {
      selectedServiceType.value = 'dog_walking';
      isAllDay.value = false;
    }
    // v584 — service pré-coché depuis la PawMap (gardien : garde par
    // défaut). Le promeneur garde sa règle ci-dessus.
    final init = initialServiceType;
    if (init != null &&
        init.isNotEmpty &&
        serviceProviderRole != 'walker' &&
        serviceTypes.any((t) => t['value'] == init)) {
      selectServiceType(init);
    }
    // 667 — préremplissage d'une nouvelle réservation (jamais les dates).
    if (initialDescription667.trim().isNotEmpty) descriptionController.text = initialDescription667.trim();
    if (serviceProviderRole == 'walker' && const <int>[30, 60, 90, 120].contains(initialDuration667)) {
      selectedDuration.value = '$initialDuration667';
    }
    if ((initialVenue667 ?? '').isNotEmpty && selectedServiceType.value == 'house_sitting') {
      houseSittingVenue.value = initialVenue667;
    }
    _applyWish668();
    // Fetch sitter details to get hourly rate for basePrice
    _loadSitterDetails();
    loadCommissionRate();
    _watchStay667();
    if (wish668 != null) unawaited(refreshStay667());
    // Load owner's pets for dropdown
    loadMyPets();
  }

  void _applyWish668() {
    final DirectWish668? w = wish668;
    if (w == null) return;
    // `_clearAllFields` l'a vidé ; l'envoi « dans la journée » en a besoin.
    selectedTimeSlot.value = 'allday';
    if (w.notes.isNotEmpty && descriptionController.text.isEmpty) descriptionController.text = w.notes;
    if (serviceProviderRole == 'walker' && w.walkMinutes != null) selectedDuration.value = '${w.walkMinutes}';
    if (w.startDate == null) return;
    startDate.value = w.startDate;
    endDate.value = w.endDate;
    startTime.value = w.startTime;
    endTime.value = w.endTime;
    setFocusedDate(w.startDate!);
    _syncWalkerEndIfNeeded();
  }

  /// 668 — garde demandée « dans la journée » : les heures restent
  /// facultatives tant qu'AUCUNE n'est choisie (le serveur sait compter des
  /// jours seuls). Une seule heure choisie : il faut les deux.
  bool get hoursOptional668 =>
      (wish668?.dayOnlyStay ?? false) &&
      selectedServiceType.value == 'pet_sitting' &&
      startTime.value == null &&
      endTime.value == null;

  /// 668 — durées proposées : les quatre habituelles, plus celle de la demande.
  List<String> get walkDurations668 {
    const List<String> usual = <String>['30', '60', '90', '120'];
    final int? m = wish668?.walkMinutes;
    if (m == null || usual.contains('$m')) return usual;
    return <String>[...usual, '$m']..sort((String a, String b) => int.parse(a).compareTo(int.parse(b)));
  }

  /// 667 (ARGENT) — total d'une GARDE réservée en direct : celui du moteur du
  /// serveur (jours par tranches de 24 h, tarif semaine ou mois, 15 % pour un
  /// Top). L'app ne multiplie plus un tarif par un nombre de jours à elle.
  /// Null = pas encore de réponse : « À confirmer », jamais un montant supposé.
  final Rxn<PricingEstimate620> stay667 = Rxn<PricingEstimate620>();
  final RxBool stayLoading667 = false.obs;
  Timer? _stayTimer667;
  int _staySeq667 = 0;
  final List<Worker> _stayWorkers667 = <Worker>[];

  void _watchStay667() {
    void later(dynamic _) {
      // Un choix change : l'ancien montant ne vaut plus, il n'est plus montré
      // (ni facturable) en attendant la réponse.
      _staySeq667++;
      stay667.value = null;
      stayLoading667.value = true;
      _stayTimer667?.cancel();
      _stayTimer667 = Timer(const Duration(milliseconds: 250), () => unawaited(refreshStay667()));
    }

    _stayWorkers667.add(everAll(<RxInterface<dynamic>>[selectedServiceType, startDate, endDate, startTime, endTime, houseSittingVenue, selectedDuration, selectedPetIds], later));
  }

  Future<void> refreshStay667() async {
    final int seq = ++_staySeq667;
    // 668 — même corps que les cartes de « Demande publiée » : même prix.
    final Map<String, dynamic>? body = directEstimateBody668(
      service: selectedServiceType.value ?? '',
      providerId: serviceProviderId,
      providerRole: serviceProviderRole,
      startDate: startDate.value,
      endDate: endDate.value,
      startTime: startTime.value,
      endTime: endTime.value,
      walkMinutes: int.tryParse(selectedDuration.value ?? '') ?? 0,
      petCount: selectedPetIds.length,
      venue: houseSittingVenue.value,
    );
    if (body == null || !Get.isRegistered<ApiClient>()) {
      stay667.value = null;
      stayLoading667.value = false;
      return;
    }
    stayLoading667.value = true;
    final PricingEstimate620? r = await fetchEstimate620(Get.find<ApiClient>(), body);
    if (isClosed || seq != _staySeq667) return; // une question plus récente est partie
    stay667.value = r;
    stayLoading667.value = false;
  }

  /// La ligne « Animal supplémentaire » affichée EN CE MOMENT (null = aucune).
  /// L'écran la dessine et l'envoi s'en sert : les deux ne peuvent pas
  /// différer. Elle ne vaut que pour les animaux choisis maintenant.
  ExtraPets667? get extraPets667 {
    final PricingEstimate620? e = stay667.value;
    final ExtraPets667? x = e?.extraPets;
    if (e == null || x == null || stayLoading667.value || !e.hasTotal || e.commission == null) return null;
    if (x.count != selectedPetIds.length - 1) return null;
    return serviceOnly667(total: e.ownerTotal!, fee: e.commission!, base: e.unitTotal, extra: x) == null ? null : x;
  }

  Future<void> loadCommissionRate() async {
    final key = '$serviceProviderRole:$serviceProviderId';
    final cached = _commissionRateCache[key];
    if (cached != null) {
      commissionRate.value = cached;
      return;
    }
    try {
      final rate = await _ownerRepository.getProviderCommissionRate(
        providerId: serviceProviderId,
        role: serviceProviderRole,
      );
      if (rate != null) {
        _commissionRateCache[key] = rate;
        if (!isClosed) commissionRate.value = rate;
      }
    } catch (e) {
      AppLogger.logError('Failed to load commission rate', error: e);
    }
  }

  Future<void> _loadSitterDetails() async {
    try {
      if (serviceProviderRole == 'walker') {
        // Session v16-owner-walker — walkers live in a different collection
        // with a different pricing shape (walkRates array), so fetch via
        // the walker repository and keep the sitter slot empty.
        final walkerData =
            await _walkerRepository.getWalkerProfile(serviceProviderId);
        _walker.value = walkerData;
      } else {
        final sitterData =
            await _ownerRepository.getSitterDetail(serviceProviderId);
        _sitter.value = sitterData;
      }
    } catch (e) {
      // Silently fail - basePrice will use a default value
      AppLogger.logError(
        'Failed to load provider details for basePrice',
        error: e,
      );
    }
  }

  @override
  void onClose() {
    _stayTimer667?.cancel();
    for (final Worker w in _stayWorkers667) {
      w.dispose();
    }
    petNameController.removeListener(_onPetNameChanged);
    descriptionController.removeListener(_onDescriptionChanged);
    petNameController.dispose();
    descriptionController.dispose();
    super.onClose();
  }

  void _onPetNameChanged() {
    _petNameHasText.value = petNameController.text.trim().isNotEmpty;
  }

  void _onDescriptionChanged() {
    _descriptionHasText.value = descriptionController.text.trim().isNotEmpty;
  }

  void selectTimeSlot(String timeSlot) {
    selectedTimeSlot.value = timeSlot;
  }

  void selectServiceType(String serviceType) {
    selectedServiceType.value = serviceType;
    // Clear duration when service type changes
    if (serviceType != 'dog_walking') {
      selectedDuration.value = null;
    }
    if (serviceType != 'house_sitting') {
      houseSittingVenue.value = null;
    }
    // 668 — garderie = un seul jour : la fin d'une garde choisie (ou reprise)
    // avant ne doit pas rester, invisible, dans le prix.
    if (isDayCare668(serviceType) && startDate.value != null && endDate.value != null) {
      endDate.value = startDate.value;
    }
  }

  void selectDuration(String duration) {
    selectedDuration.value = duration;
    // Session v15-3 — for walker, the End row is derived from
    // Start + duration. When the user changes duration we recompute End
    // so the booking payload stays consistent without any extra taps.
    _syncWalkerEndIfNeeded();
  }

  /// Session v15-3 — called whenever startDate, startTime or duration
  /// change on a Walker request. Walker demand = 1 punctual slot, no
  /// "Fin" UI, so we mirror startDate into endDate and compute endTime
  /// from startTime + duration minutes (default 60 when not picked yet).
  void _syncWalkerEndIfNeeded() {
    if (serviceProviderRole != 'walker') {
      return;
    }
    if (startDate.value != null) {
      endDate.value = startDate.value;
    }
    final start = startTime.value;
    if (start != null) {
      final minutes = int.tryParse(selectedDuration.value ?? '') ?? 60;
      // Cap at 23:59 to avoid spilling into the next day; the walker UI
      // doesn't support multi-day slots and the backend expects End on
      // the same day as Start for dog_walking.
      endTime.value = walkEnd668(start, minutes);
    }
  }

  /// Exposed to the View so pickDate / pickTime can re-sync End after
  /// the Walker changes Start. Keeps the logic in one place.
  void syncWalkerEnd() => _syncWalkerEndIfNeeded();

  void selectHouseSittingVenue(String venue) {
    houseSittingVenue.value = venue;
  }

  // My pets (for dropdown). API expects petIds array (at least one).
  final RxList<PetModel> myPets = <PetModel>[].obs;
  final RxBool isPetsLoading = false.obs;

  /// 668 — la liste n'a pas pu être lue (réseau) : « réessayer ».
  final RxBool petsFailed668 = false.obs;
  final RxList<String> selectedPetIds = <String>[].obs;

  Future<void> loadMyPets() async {
    isPetsLoading.value = true;
    try {
      final repo = Get.find<PetRepository>();
      final response = await repo.getMyPets();
      myPets.assignAll(response);
      petsFailed668.value = false;
      // v584 — PawMap « réserver en 2 appuis » : mon premier animal est
      // déjà coché (l'utilisateur peut en changer).
      if (preselectFirstPet && selectedPetIds.isEmpty && myPets.isNotEmpty) {
        selectPet(myPets.first.id);
      }
      // 667 — les animaux de la dernière fois (ceux qui existent encore).
      if (selectedPetIds.isEmpty) {
        for (final id in initialPetIds667.isEmpty ? (wish668?.petIds ?? const <String>[]) : initialPetIds667) {
          if (myPets.any((p) => p.id == id)) togglePetSelection(id);
        }
      }
    } catch (e) {
      AppLogger.logError('Failed to load owner pets', error: e);
      // 668 — une panne n'est pas « aucun animal » : ceux déjà lus restent.
      petsFailed668.value = true;
    } finally {
      isPetsLoading.value = false;
    }
  }

  void selectPet(String? petId) {
    if (petId == null || petId == 'other') {
      selectedPetIds.clear();
      petNameController.clear();
    } else {
      selectedPetIds.assignAll([petId]);
      final matches = myPets.where((p) => p.id == petId);
      if (matches.isNotEmpty) {
        petNameController.text = matches.first.petName;
      }
    }
  }

  /// v23.1 part 44 — fix Daniel "je peux pas ajouter plusieurs animaux".
  /// The single-select dropdown only ever held one pet id at a time. The
  /// underlying selectedPetIds list + backend `petIds[]` field already
  /// supported multi-pet bookings, so the only change was exposing a
  /// real toggle in the UI : tap a pet → toggled on/off, can pick any
  /// subset of the owner's pets in one request.
  void togglePetSelection(String petId) {
    if (selectedPetIds.contains(petId)) {
      selectedPetIds.remove(petId);
    } else {
      selectedPetIds.add(petId);
    }
    // Keep petNameController synced for legacy callers that read it (e.g.
    // the "fallback to typed name when no pet selected" code path) — when
    // multiple pets are selected we join their names so it remains useful
    // for backend logging.
    final names = selectedPetIds
        .map((id) => myPets.firstWhereOrNull((p) => p.id == id)?.petName ?? '')
        .where((n) => n.isNotEmpty)
        .join(', ');
    petNameController.text = names;
  }

  void clearPetSelection() {
    selectedPetIds.clear();
    petNameController.clear();
  }

  /// Comma-joined list of selected pet names — used by the UI to summarise
  /// the multi-pet selection in the closed pet picker tile.
  String get selectedPetsLabel {
    if (selectedPetIds.isEmpty) return '';
    return selectedPetIds
        .map((id) => myPets.firstWhereOrNull((p) => p.id == id)?.petName ?? '')
        .where((n) => n.isNotEmpty)
        .join(', ');
  }

  // UI helpers: week dates and day selection/focus
  List<DateTime> weekDates() {
    final center = focusedDate.value;
    final DateTime today = DateTime.now();
    final DateTime todayDateOnly = DateTime(today.year, today.month, today.day);
    DateTime start = center.subtract(Duration(days: 3));
    if (start.isBefore(todayDateOnly)) {
      start = todayDateOnly;
    }
    return List.generate(7, (i) => start.add(Duration(days: i)));
  }

  void setFocusedDate(DateTime d) {
    focusedDate.value = DateTime(d.year, d.month, d.day);
  }

  void toggleDaySelection(DateTime d) {
    final exists =
        selectedDate.value != null &&
        selectedDate.value!.year == d.year &&
        selectedDate.value!.month == d.month &&
        selectedDate.value!.day == d.day;

    if (exists) {
      selectedDate.value = null;
    } else {
      selectedDate.value = DateTime(d.year, d.month, d.day);
    }

    // Always set focus to tapped day
    setFocusedDate(d);
  }

  void toggleAllDay() => isAllDay.value = !isAllDay.value;

  bool canSendRequest({bool requireTimeSlot = true}) {
    final dateSet = (startDate.value ?? selectedDate.value) != null;
    final timeSet =
        !requireTimeSlot ||
        (startTime.value != null) ||
        (selectedTimeSlot.value != null && selectedTimeSlot.value!.isNotEmpty);
    final hasAllRequiredFields =
        (_petNameHasText.value || selectedPetIds.isNotEmpty) &&
        // 667 (essai iPhone) — la description est FACULTATIVE : le serveur ne
        // l'exige pas (bookingController : description '' acceptée).
        dateSet &&
        timeSet &&
        selectedServiceType.value != null &&
        selectedServiceType.value!.isNotEmpty;

    // If dog_walking is selected, duration is required
    if (selectedServiceType.value == 'dog_walking') {
      return hasAllRequiredFields &&
          selectedDuration.value != null &&
          selectedDuration.value!.isNotEmpty;
    }
    if (selectedServiceType.value == 'house_sitting') {
      return hasAllRequiredFields &&
          houseSittingVenue.value != null &&
          houseSittingVenue.value!.isNotEmpty;
    }

    return hasAllRequiredFields;
  }

  /// Returns true if duration field should be shown (for dog_walking)
  bool get shouldShowDuration => selectedServiceType.value == 'dog_walking';
  // v20.0.16 — afficher les options "Chez toi / Chez le sitter / Les deux"
  // pour les 3 services de garde : day_care (Garderie), pet_sitting
  // (Garde multi-jours) et house_sitting (legacy). Avant seul house_sitting
  // affichait les options → l'owner ne savait pas indiquer le lieu pour
  // Garderie ou Multi-jours.
  bool get shouldShowHouseSittingVenue =>
      selectedServiceType.value == 'house_sitting' ||
      selectedServiceType.value == 'pet_sitting' ||
      selectedServiceType.value == 'day_care';

  /// Formats selected date to display format (e.g., "Thu, Apr 25, 2024")
  String get formattedDate {
    if (selectedDate.value == null) {
      return '';
    }
    return _formatDate(selectedDate.value!);
  }

  /// v23.1 part 44 — fix Daniel "calendrier mal traduit" : the date string
  /// was hardcoded with English weekday/month abbreviations ("Tue, May 19,
  /// 2026"), so even a French user saw English on the request screen. Now
  /// the abbreviations come from per-language tables keyed off Get.locale —
  /// no dependency on intl locale-data init (which would crash on locales
  /// the app didn't pre-load).
  String _formatDate(DateTime d) {
    final lang =
        ((Get.locale ?? Get.fallbackLocale)?.languageCode ?? 'fr').toLowerCase();
    const weekdays = <String, List<String>>{
      'fr': ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'],
      'en': ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      'es': ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
      'de': ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
      'it': ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'],
      'pt': ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'],
      // v559 — ko/ja/pl manquaient → ces langues retombaient sur le FRANÇAIS.
      'ko': ['월', '화', '수', '목', '금', '토', '일'],
      'ja': ['月', '火', '水', '木', '金', '土', '日'],
      'pl': ['pon.', 'wt.', 'śr.', 'czw.', 'pt.', 'sob.', 'niedz.'],
    };
    const months = <String, List<String>>{
      'fr': ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
      'en': ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      'es': ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sept.', 'oct.', 'nov.', 'dic.'],
      'de': ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'],
      'it': ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'],
      'pt': ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'],
      'ko': ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'],
      'ja': ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
      'pl': ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'],
    };
    // 667 (essai iPhone, « Lun, déc. 21, 2026 ») — l'ordre et la ponctuation
    // de la langue (« lun. 21 déc. 2026 », « Mon, Dec 21, 2026 ») par intl,
    // déjà initialisé au démarrage pour les 9 langues. Affichage seulement.
    try {
      return DateFormat.yMMMEd(lang).format(d);
    } catch (_) {/* données de la langue absentes : l'ancienne forme */}
    final wd = weekdays[lang] ?? weekdays['en']!;
    final mo = months[lang] ?? months['en']!;
    // Format mirrors the previous "Tue, May 19, 2026" shape so callers
    // and tests don't need to change.
    return '${wd[d.weekday - 1]}, ${mo[d.month - 1]} ${d.day}, ${d.year}';
  }

  String get formattedStartDate =>
      startDate.value == null ? '' : _formatDate(startDate.value!);
  String get formattedEndDate =>
      endDate.value == null ? '' : _formatDate(endDate.value!);

  /// v23.1 part 45 — fix Daniel "page demander à un sitter l'heure est en
  /// anglais au lieu de fr". The original formatter forced AM/PM English
  /// even for French/German/Spanish/etc. users. Now we use 24h format for
  /// every locale that doesn't natively use AM/PM (i.e. everything except
  /// English-speaking markets).
  String _formatTime(TimeOfDay t) {
    final lang =
        ((Get.locale ?? Get.fallbackLocale)?.languageCode ?? 'fr').toLowerCase();
    final h = t.hour.toString().padLeft(2, '0');
    final m = t.minute.toString().padLeft(2, '0');
    if (lang == 'en') {
      final h24 = t.hour;
      final h12 = h24 % 12 == 0 ? 12 : h24 % 12;
      final am = h24 < 12 ? 'AM' : 'PM';
      return '$h12:$m $am';
    }
    return '$h:$m';
  }

  // 667 (essai iPhone, « 09:00 » en français) — À L'ÉCRAN, l'heure de la
  // langue (« 9 h », « 9:00 AM », « 9:00 Uhr »). `_formatTime` reste la forme
  // ENVOYÉE au serveur (timeSlot), inchangée.
  String _displayTime667(TimeOfDay t) {
    final String s = TimePhrase656.clock(t.hour, t.minute);
    return s.isEmpty ? _formatTime(t) : s;
  }

  String get formattedStartTime =>
      startTime.value == null ? '' : _displayTime667(startTime.value!);
  String get formattedEndTime =>
      endTime.value == null ? '' : _displayTime667(endTime.value!);

  /// Combines date and time into a single DateTime object
  DateTime? _combineDateTime(DateTime? date, TimeOfDay? time) {
    if (date == null || time == null) {
      return null;
    }
    return DateTime(date.year, date.month, date.day, time.hour, time.minute);
  }

  /// Gets the combined start DateTime
  DateTime? get startDateTime =>
      _combineDateTime(startDate.value, startTime.value);

  /// Gets the combined end DateTime
  DateTime? get endDateTime => _combineDateTime(endDate.value, endTime.value);

  /// Validates that End DateTime is after Start DateTime
  bool validateDateTimeRange() {
    dateTimeValidationError.value = null;

    // If both dates/times are not set, validation passes (will be caught by required field validation)
    if (startDate.value == null ||
        startTime.value == null ||
        endDate.value == null ||
        endTime.value == null) {
      return true;
    }

    final start = startDateTime!;
    final end = endDateTime!;

    if (end.isBefore(start) || end.isAtSameMomentAs(start)) {
      dateTimeValidationError.value = 'End time must be after start time.';
      return false;
    }

    return true;
  }

  /// Gets the minimum time that can be selected for End Time
  /// Returns null if no restriction, otherwise returns the minimum allowed TimeOfDay
  TimeOfDay? get minEndTime {
    if (startDate.value == null ||
        endDate.value == null ||
        startTime.value == null) {
      return null;
    }

    // Only restrict if End Date is the same as Start Date
    if (startDate.value!.year == endDate.value!.year &&
        startDate.value!.month == endDate.value!.month &&
        startDate.value!.day == endDate.value!.day) {
      // Return time that is 1 minute after start time
      final start = startTime.value!;
      final minutes = start.minute + 1;
      final hours = start.hour + (minutes ~/ 60);
      return TimeOfDay(hour: hours % 24, minute: minutes % 60);
    }

    return null;
  }

  String get formattedDailyStartTime =>
      dailyStartTime.value == null ? '' : _displayTime667(dailyStartTime.value!);
  String get formattedDailyEndTime =>
      dailyEndTime.value == null ? '' : _displayTime667(dailyEndTime.value!);

  /// Selected pets count for Pets field display (image shows "2")
  int get selectedPetsCount => selectedPetIds.length;

  Future<void> sendRequest({
    bool isAllDay = true,
    DateTime? fallbackDate,
  }) async {
    if (isLoading.value) return; // 668 — un envoi à la fois
    bool sent668 = false;
    // 667 — ce que la personne voit à l'instant de l'appui.
    final bool extraShown667 = extraPets667 != null;
    // Prefer startDate/startTime from Dates section; fallback to selectedDate/selectedTimeSlot
    final effectiveDate = startDate.value ?? selectedDate.value;
    if (effectiveDate == null && fallbackDate != null) {
      selectedDate.value = DateTime(
        fallbackDate.year,
        fallbackDate.month,
        fallbackDate.day,
      );
    } else if (effectiveDate != null) {
      selectedDate.value = effectiveDate;
    }
    if (startTime.value != null) {
      selectedTimeSlot.value = _formatTime(startTime.value!);
    }

    // v20.0.19 — CRITICAL FIX : pour day_care (Garderie), le UI demande
    // uniquement l'heure de fin (même jour). Le picker ne met à jour que
    // `endTime.value` et laisse `endDate.value = null`. Résultat avant ce
    // fix : endDateIso était null, le backend fallback à 1h, et avec
    // dailyRate=40€ (hEffective=5€/h) ça facturait 0.5×5 = 2.5€ au lieu
    // de la journée complète. On recopie donc startDate→endDate pour que
    // la plage soit cohérente (ex 10:00 → 18:00 même jour = 8h → tier
    // daily → 1 × dailyRate).
    final svc = (selectedServiceType.value ?? '').toLowerCase();
    final isDayCare = svc == 'day_care' || svc == 'garderie';
    if (isDayCare && startDate.value != null && endDate.value == null) {
      endDate.value = startDate.value;
    }

    // Validate date/time range first
    if (!validateDateTimeRange()) {
      CustomSnackbar.showError(
        title: 'request_validation_error'.tr,
        message:
            dateTimeValidationError.value ??
            'send_request_invalid_time_message'.tr,
      );
      return;
    }

    if (!canSendRequest(requireTimeSlot: !isAllDay)) {
      final missing = _missingFields(requireTimeSlot: !isAllDay);
      final message = missing.isEmpty
          ? 'send_request_missing_fields_generic'.tr
          : 'send_request_missing_fields_prefix'.trParams({
              'fields': missing.join(', '),
            });

      CustomSnackbar.showWarning(title: 'request_validation_error'.tr, message: message);

      // Log validation state for debugging
      AppLogger.logUserAction(
        'SendRequest validation failed',
        data: {
          'petName': petNameController.text.trim(),
          'description': descriptionController.text.trim(),
          'selectedDate': selectedDate.value?.toIso8601String(),
          'selectedTimeSlot': selectedTimeSlot.value,
          'selectedServiceType': selectedServiceType.value,
          'selectedDuration': selectedDuration.value,
          'requireTimeSlot': !isAllDay,
          'fallbackDate': fallbackDate?.toIso8601String(),
        },
      );

      return;
    }

    isLoading.value = true;

    try {
      // Format the selected date to ISO 8601 format
      final serviceDate = _formatDateToISO(selectedDate.value!);

      // Full start/end instants for backend (matches sitter application + agreement API).
      final String startDateIso = startDateTime != null
          ? startDateTime!.toUtc().toIso8601String()
          : _formatDateToISO(startDate.value ?? selectedDate.value!);
      final String? endDateIso = endDateTime != null
          ? endDateTime!.toUtc().toIso8601String()
          : (endDate.value != null ? _formatDateToISO(endDate.value!) : null);

      // Legacy request field: backend may ignore this when computing tiered pricing.
      // Session v16-owner-walker — walker vs sitter pricing is resolved on
      // the new _resolveBasePrice() helper; the retry below only applies to
      // sitters (walker walkRates don't change between two calls in a row).
      double basePrice = _resolveBasePrice();
      if (basePrice <= 0 && serviceProviderRole != 'walker') {
        try {
          final sitterData = await _ownerRepository.getSitterDetail(
            serviceProviderId,
          );
          _sitter.value = sitterData;
          basePrice = _referenceRateForBookingPayload(sitterData);
          if (basePrice <= 0 && sitterData.rate != null) {
            basePrice = double.tryParse(sitterData.rate!) ?? basePrice;
          }
        } catch (e) {
          AppLogger.logError(
            'Failed to refresh sitter details before sending request',
            error: e,
          );
        }
      } else if (basePrice <= 0 && serviceProviderRole == 'walker') {
        // Refresh the walker once in case the first onInit call failed
        // (e.g. airplane mode during the navigation transition).
        try {
          final walkerData =
              await _walkerRepository.getWalkerProfile(serviceProviderId);
          _walker.value = walkerData;
          basePrice = _resolveBasePrice();
        } catch (e) {
          AppLogger.logError(
            'Failed to refresh walker details before sending request',
            error: e,
          );
        }
      }

      if (basePrice <= 0) {
        CustomSnackbar.showError(
          title: 'common_error'.tr,
          // 646 — ici c'est le PROPRIÉTAIRE qui lit : ce n'est pas son tarif.
          message: 'pam646_owner_no_rate'.tr,
        );
        return;
      }

      // Validate duration for dog_walking
      if (selectedServiceType.value == 'dog_walking') {
        if (selectedDuration.value == null || selectedDuration.value!.isEmpty) {
          CustomSnackbar.showError(
            title: 'request_validation_error'.tr,
            message: 'request_duration_required'.tr,
          );
          return;
        }
      }

      final petIds = selectedPetIds.toList();
      if (petIds.isEmpty) {
        CustomSnackbar.showError(
          title: 'request_validation_error'.tr,
          message: 'request_pet_required'.tr,
        );
        return;
      }

      // Log the booking creation
      final logData = <String, dynamic>{
        'sitterId': serviceProviderId,
        'petIds': petIds,
        'description': descriptionController.text.trim(),
        'serviceDate': serviceDate,
        'startDate': startDateIso,
        if (endDateIso != null) 'endDate': endDateIso,
        'timeSlot': selectedTimeSlot.value ?? '',
        'serviceType': selectedServiceType.value ?? '',
        'basePrice': basePrice,
        if (shouldShowHouseSittingVenue)
          'houseSittingVenue': houseSittingVenue.value ?? '',
      };
      if (selectedServiceType.value == 'dog_walking' &&
          selectedDuration.value != null) {
        logData['duration'] = selectedDuration.value!;
      }
      AppLogger.logUserAction('Creating Booking', data: logData);

      await _ownerRepository.createBooking(
        sitterId: serviceProviderId,
        // Session v16-owner-walker — tells the repository which query param
        // name the backend expects (?walkerId vs ?sitterId) and which
        // collection to look up server-side.
        providerRole: serviceProviderRole,
        petIds: petIds,
        description: descriptionController.text.trim(),
        serviceDate: serviceDate,
        timeSlot: selectedTimeSlot.value!,
        serviceType: selectedServiceType.value!,
        basePrice: basePrice,
        duration: selectedServiceType.value == 'dog_walking'
            ? selectedDuration.value
            : null,
        startDate: startDateIso,
        endDate: endDateIso,
        // 668 — le lieu choisi part pour les 3 gardes qui le proposent : le
        // total affiché en tient compte, la réservation doit faire pareil.
        houseSittingVenue:
            shouldShowHouseSittingVenue ? houseSittingVenue.value : null,
        // 650f — jours choisis sur place (« AAAA-MM-JJ ») ; sans heure = jour
        // seul. Un serveur plus ancien les ignore.
        serviceDay: ServiceDay650.dayOfPicked(
            startDateTime ?? startDate.value ?? selectedDate.value!),
        endDay: (endDateTime ?? endDate.value) == null
            ? null
            : ServiceDay650.dayOfPicked((endDateTime ?? endDate.value)!),
        dayOnly: startDateTime == null,
        // 667 — autorise le serveur à facturer l'animal en plus : seulement si
        // la ligne était affichée au moment de l'appui.
        extraPet667: extraShown667,
      );

      // 668 — la réservation EXISTE (créée, ou déjà là : `duplicate: true`) :
      // plus rien de ce qui suit ne peut dire le contraire. Le bouton reste
      // occupé jusqu'au départ de l'écran (pas de 2e envoi).
      sent668 = true;
      try {
        CustomSnackbar.showSuccess(
          title: 'common_success'.tr,
          message: 'request_send_success'.tr,
        );
      } catch (e) {
        AppLogger.logError('success message failed', error: e);
      }
      // Navigate to home screen after a short delay to ensure snackbar is visible
      await Future.delayed(const Duration(milliseconds: 500));
      if (isClosed) return; // écran déjà quitté : on ne déplace pas la personne
      BottomNavWrapper.returnHome668();
    } on ApiException catch (error) {
      // 667 — double appui : on attend, jamais d'erreur rouge ; devise : la
      // phrase du serveur est déjà dans la langue du propriétaire ; un code
      // connu se dit dans la langue de l'app.
      if (payRefusalOf667(error) == PayRefusal667.busy) {
        CustomSnackbar.showInfo(title: 'pay667_busy_title'.tr, message: 'pay667_busy'.tr);
      } else {
        CustomSnackbar.showError(
          title: 'common_error'.tr,
          message: localizedServerText667(error) ??
              (serverErrorCodeOf(error) == null ? error.message : errorKeyFor(error).tr),
        );
      }
    } catch (e) {
      AppLogger.logError('Failed to send request', error: e);
      if (sent668) return;
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'request_send_failed'.tr,
      );
    } finally {
      if (!sent668) isLoading.value = false;
    }
  }

  /// Formats DateTime to ISO 8601 format (e.g., "2025-11-22T00:00:00.000Z")
  String _formatDateToISO(DateTime date) {
    // 650f (30/11/2026) — minuit UTC du JOUR CHOISI (champs locaux), comme
    // une demande « jour seul ». Avant : `toUtc()` puis minuit, et un 15
    // décembre choisi à Paris (minuit local = 14, 23 h UTC) partait le 14.
    return ServiceDay650.isoMidnightUtc(
        ServiceDay650.parse(ServiceDay650.dayOfPicked(date))!);
  }

  /// Returns list of missing required fields for validation.
  /// Session v15-3 — strings are translated on return so the error snackbar
  /// stays in the user's language (was hardcoded English before).
  List<String> _missingFields({bool requireTimeSlot = true}) {
    final missing = <String>[];
    if (!_petNameHasText.value && selectedPetIds.isEmpty) {
      missing.add('send_request_missing_pets'.tr);
    }
    if (startDate.value == null && selectedDate.value == null) {
      missing.add('send_request_missing_start_date'.tr);
    }
    if (requireTimeSlot &&
        startTime.value == null &&
        (selectedTimeSlot.value == null || selectedTimeSlot.value!.isEmpty)) {
      missing.add('send_request_missing_time'.tr);
    }
    if (selectedServiceType.value == null || selectedServiceType.value!.isEmpty) {
      missing.add('send_request_missing_service'.tr);
    }
    if (selectedServiceType.value == 'dog_walking' &&
        (selectedDuration.value == null || selectedDuration.value!.isEmpty)) {
      missing.add('send_request_missing_duration'.tr);
    }
    if (selectedServiceType.value == 'house_sitting' &&
        (houseSittingVenue.value == null || houseSittingVenue.value!.isEmpty)) {
      missing.add('send_request_missing_venue'.tr);
    }
    return missing;
  }

  /// Value for legacy `basePrice` on create-booking; tiered totals come from the API response.
  ///
  /// Session v15-3 — Session v15 retired the hourly rate from the Sitter
  /// edit UI, which means most sitters now only have `dailyRate` set. We
  /// therefore fall back to dailyRate (and walker rates) before reporting
  /// "no price" to the Owner, otherwise the send request is blocked even
  /// though the sitter is clearly configured.
  double _referenceRateForBookingPayload(SitterModel? s) {
    if (s == null) {
      return 0;
    }
    if (s.hourlyRate > 0) {
      return s.hourlyRate;
    }
    if (s.dailyRate > 0) {
      return s.dailyRate;
    }
    if (s.weeklyRate > 0) {
      return s.weeklyRate;
    }
    if (s.monthlyRate > 0) {
      return s.monthlyRate;
    }
    return 0;
  }

  /// Session v16-owner-walker — unified basePrice resolver covering both
  /// provider types. Sitter → hourly/daily/weekly/monthly cascade. Walker
  /// → convert walkRates into an hourly equivalent so the backend's legacy
  /// "basePrice" field keeps a numeric value the tierPricing math expects.
  double _resolveBasePrice() {
    if (serviceProviderRole == 'walker') {
      final walker = _walker.value;
      if (walker == null) return 0;
      // Try the natural 60-min rate first, then derive from 30/90/120 by
      // normalising to per-hour. We never return a 30-min-as-is value —
      // tierPricing would multiply it by the booking duration assuming it
      // was already a full hour.
      double? findRate(int minutes) {
        for (final r in walker.walkRates) {
          if (r.durationMinutes == minutes &&
              r.enabled &&
              r.basePrice > 0) {
            return r.basePrice;
          }
        }
        return null;
      }

      final hour = findRate(60);
      if (hour != null) return hour;
      final half = findRate(30);
      if (half != null) return half * 2;
      final ninety = findRate(90);
      if (ninety != null) return ninety * (60 / 90);
      final twoHours = findRate(120);
      if (twoHours != null) return twoHours / 2;
      return 0;
    }
    return _referenceRateForBookingPayload(_sitter.value);
  }

  /// Clears all form fields
  void _clearAllFields() {
    petNameController.clear();
    descriptionController.clear();
    selectedDate.value = null;
    startDate.value = null;
    endDate.value = null;
    startTime.value = null;
    endTime.value = null;
    dailyStartTime.value = null;
    dailyEndTime.value = null;
    selectedTimeSlot.value = null;
    selectedServiceType.value = null;
    selectedDuration.value = null;
    houseSittingVenue.value = null;
    selectedPetIds.clear();
  }
}
