import 'dart:async';
import 'package:hopetsit/utils/service_day650.dart';
import 'package:hopetsit/utils/ux651.dart' show dateRange651;
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/dates_notice667.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/home_controller.dart';
import 'package:hopetsit/controllers/posts_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/utils/dates620.dart';
import 'package:hopetsit/utils/services620.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/pet_model.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/repositories/pet_repository.dart';
import 'package:hopetsit/repositories/post_repository.dart';
import 'package:hopetsit/services/location_service.dart';
import 'package:hopetsit/services/meta_events_636.dart';
import 'package:hopetsit/controllers/quick_request649.dart' show Published649;
import 'package:hopetsit/utils/direct_estimate668.dart' show DirectWish668;
import 'package:hopetsit/views/guest/near668_data.dart' show Near668, NearProvider668, NearRequest668, loadNear668;
import 'package:hopetsit/services/push_notification_service.dart';
import 'package:hopetsit/views/guest/published649_screen.dart';
import 'package:hopetsit/views/profile/widgets/contact_info_gate.dart'
    show contactAfterPublishOwner661;
import 'package:hopetsit/widgets/cand_banner655.dart'
    show OwnerReach655, OwnerReachSummary655, ownerReach655, ownerReachLoaded655, ownerReachSummary655;
import 'package:hopetsit/widgets/notif_nudge654.dart' show NotifNudge654;
import 'package:hopetsit/utils/conclure1011.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/pick_image657.dart';
import 'package:hopetsit/utils/publish_draft600.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/utils/service_location587.dart';
import 'package:hopetsit/utils/slot663.dart';
import 'package:hopetsit/widgets/city_location_picker.dart'
    show cityPickedFromList610, cityPlaceIdOf610, markCityPicked610;
// v575 — audit P1-7 : bornes de durée de promenade partagées avec le serveur.
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/utils/postal_code2310.dart';
import 'package:hopetsit/utils/walk_duration.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/app_dialog_kit.dart';
import 'package:share_plus/share_plus.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import 'package:hopetsit/services/app_log655.dart';

class PublishReservationRequestController extends GetxController {
  PublishReservationRequestController({
    PetRepository? petRepository,
    LocationService? locationService,
    ImagePicker? imagePicker,
    OwnerRepository? ownerRepository,
    PostRepository? postRepository,
    PostModel? editPost,
    // 620 — demande lancée depuis la PawMap : prestataire visé (même
    // formulaire que « Publier ma demande »).
    this.initialPetId,
    this.targetProvider,
  }) : _petRepository = petRepository ?? Get.find<PetRepository>(),
       _locationService = locationService ?? LocationService(),
       _imagePicker = imagePicker ?? ImagePicker(),
       _ownerRepository = ownerRepository ?? Get.find<OwnerRepository>(),
       _postRepository = postRepository ?? Get.find<PostRepository>(),
       _editPost = editPost;

  final PetRepository _petRepository;
  final LocationService _locationService;
  final ImagePicker _imagePicker;
  final OwnerRepository _ownerRepository;
  final PostRepository _postRepository;

  // v441 — édition d'une annonce existante (owner « Modifier »). Quand non
  // null, le formulaire est pré-rempli et `submit()` PUT/PATCH le post au lieu
  // d'en créer un nouveau. L'édition n'est autorisée que tant que la
  // réservation n'est PAS payée (gardée côté backend updatePost).
  final PostModel? _editPost;

  /// True quand le formulaire édite une annonce existante (mode Modifier).
  bool get isEditMode => _editPost != null;

  /// L'id du post en cours d'édition (vide en mode création).
  String get editPostId => _editPost?.id ?? '';

  final formKey = GlobalKey<FormState>();

  // Form fields
  final notesController = TextEditingController();
  final cityController = TextEditingController();
  /// v587 (point 8) — adresse / quartier du point de rendez-vous (promenade).
  final meetingPointController = TextEditingController();
  final RxString meetingPointText = ''.obs;
  // v587 (budget, option A de Daniel) — « Mon budget », facultatif : montant
  // dans la devise du propriétaire. Vide = pas de budget (bulle = icône).
  final budgetController = TextEditingController();
  final RxString budgetText = ''.obs;

  /// Montant saisi (virgule acceptée), ou null si vide / invalide / ≤ 0.
  double? get budgetAmount {
    final v = double.tryParse(
        budgetText.value.trim().replaceAll(' ', '').replaceAll(',', '.'));
    return (v != null && v > 0) ? v : null;
  }

  /// Devise du propriétaire (profil ; sinon celle de son pays ; sinon EUR).
  String get budgetCurrency {
    try {
      final p = GetStorage().read(StorageKeys.userProfile);
      if (p is Map) {
        final c = (p['currency'] ?? '').toString().toUpperCase();
        if (c.isNotEmpty) return c;
        final country = (p['country'] ?? p['countryCode'] ?? '').toString();
        if (country.isNotEmpty) return CurrencyHelper.fromCountry(country);
      }
    } catch (_) {}
    return 'EUR';
  }

  void onBudgetChanged(String v) => budgetText.value = v;

  // ── 1011 « conclure » — précisions facultatives ─────────────────────────
  /// Horaires souhaités (« de … à … ») et « je n'ai pas de voiture ».
  final Rxn<TimeOfDay> timeFrom = Rxn<TimeOfDay>();
  final Rxn<TimeOfDay> timeTo = Rxn<TimeOfDay>();
  final RxBool ownerNoCar = false.obs;

  /// Dates précises d'une garde en journée ou d'une promenade : les heures de
  /// l'étape 3 SONT déjà les horaires, on ne les redemande pas.
  bool get hoursComeFromDates1011 {
    final s = selectedServiceType.value;
    return dateMode.value == DateMode620.exact &&
        (s == 'day_care' || s == 'dog_walking');
  }

  /// Valeur envoyée pour `timeFrom` (« HH:MM » ou '').
  String get timeFromWire {
    if (!hoursComeFromDates1011) return _hm(timeFrom.value) ?? '';
    if (selectedServiceType.value != 'day_care') return '';
    return _hm(startTime.value) ?? '';
  }

  /// Valeur envoyée pour `timeTo` (« HH:MM » ou '').
  String get timeToWire {
    if (!hoursComeFromDates1011) return _hm(timeTo.value) ?? '';
    if (selectedServiceType.value != 'day_care') return '';
    return _hm(endTime.value) ?? '';
  }

  /// « 09:00 – 18:00 » pour le récapitulatif ('' sans horaire).
  String get hoursSummary1011 => hoursLabel1011(timeFromWire, timeToWire);

  /// Le bloc « Précisions » a quelque chose de rempli.
  bool get extrasDone1011 =>
      ownerNoCar.value || timeFrom.value != null || timeTo.value != null;

  // ── 639 — « Je fournis la nourriture » (facultatif, trois états) ─────────
  /// `null` = non précisé (rien n'est envoyé, rien n'est affiché au gardien),
  /// sinon `true` / `false`. L'interrupteur est décoché tant que rien n'est dit.
  final Rxn<bool> foodProvided = Rxn<bool>();

  /// L'interrupteur a été touché sur cet écran : la valeur part au serveur.
  /// En « Modifier », une valeur seulement relue n'est pas renvoyée.
  bool foodTouched639 = false;

  void setFood639(bool v) {
    foodTouched639 = true;
    foodProvided.value = v;
  }

  /// Valeur envoyée pour `foodProvided` : `null` (= champ absent) tant que
  /// l'interrupteur n'a pas été touché.
  bool? get foodProvidedWire => foodTouched639 ? foodProvided.value : null;

  /// Le bloc « Infos pratiques » (nourriture, sans voiture) a quelque chose.
  bool get practicalDone639 => ownerNoCar.value || foodProvided.value != null;

  /// 638 (contrôle ZOE + BOB) — pose une heure souhaitée. Quand la demande
  /// tient sur UN SEUL jour (début et fin le même jour), une heure de fin qui
  /// n'est pas APRÈS l'heure de début est refusée (retour `false`, rien n'est
  /// modifié) et une heure de début posée à la fin ou après efface la fin.
  /// Sur plusieurs jours (ou sans dates), « 20:00 – 08:00 » est normal :
  /// dépôt le soir du premier jour, reprise le matin du dernier — accepté,
  /// comme sur le site et le serveur.
  bool get hoursSameDay1011 {
    final s = startDate.value, e = endDate.value;
    return s != null && e != null &&
        s.year == e.year && s.month == e.month && s.day == e.day;
  }

  bool setHour1011({required bool isFrom, required TimeOfDay picked}) {
    int minutes(TimeOfDay t) => t.hour * 60 + t.minute;
    final strict = hoursSameDay1011;
    if (isFrom) {
      timeFrom.value = picked;
      final to = timeTo.value;
      if (strict && to != null && minutes(to) <= minutes(picked)) {
        timeTo.value = null;
      }
      return true;
    }
    final from = timeFrom.value;
    if (strict && from != null && minutes(picked) <= minutes(from)) return false;
    timeTo.value = picked;
    return true;
  }
  final addressController = TextEditingController();

  // ── 661 (B, décisions de Daniel du 10/12) — demande en 4 choses ──────────
  /// « Ajouter des précisions (facultatif) » : bloc replié par défaut.
  final RxBool moreOpen661 = false.obs;
  /// « Préciser l'heure » : sans appui, la demande part « dans la journée ».
  final RxBool hoursOpen661 = false.obs;
  /// Le choix du lieu (tuiles) est déplié ; sinon une ligne « Lieu · Changer ».
  final RxBool placeOpen661 = false.obs;
  /// Le bloc ville / code postal est déplié ; sinon une ligne « Paris · Changer ».
  final RxBool cityOpen661 = false.obs;
  /// Les modes « dates flexibles / à prévoir » sont visibles.
  final RxBool flexOpen661 = false.obs;
  /// Un appui sur « Publier » a eu lieu : tous les oublis sont marqués.
  final RxBool triedSubmit661 = false.obs;

  /// Coupe-circuit : le prix de la prestation est exigé pour publier
  /// (décision de Daniel). Jamais en « Modifier » (anciennes demandes sans
  /// prix) ni pour une demande adressée à un prestataire de la PawMap (son
  /// tarif fait le prix, voir [knownRate]).
  static bool priceRequired661 =
      const bool.fromEnvironment('DEM661_PRICE_REQUIRED', defaultValue: true);

  bool get priceIsRequired661 =>
      priceRequired661 && !isEditMode && targetProvider == null;

  /// Précisions dépliées dès l'ouverture (tests des blocs facultatifs).
  static bool moreOpenDefault661 = false;

  /// Durée de promenade déjà choisie à l'ouverture (modifiable en un appui).
  static const String kDefaultWalkMinutes661 = '60';

  /// Lieu de garde par défaut quand la personne n'a encore jamais choisi.
  static const String kDefaultSittingPlace661 = 'at_sitter';

  /// Dernier lieu de garde choisi (mémorisé sur l'appareil).
  static const String kLastSittingPlaceKey661 = 'dem661_last_sitting_place';

  /// Lieu par défaut d'un service : promenade → on vient chercher l'animal
  /// (puis dehors) ; garde → le dernier choix de la personne, sinon
  /// [kDefaultSittingPlace661] ; visite → chez moi (fixé). Pure hors stockage.
  static String? defaultPlace661(String? serviceType, {String? last}) {
    switch (serviceLocationFamily(serviceType)) {
      case ServiceLocationFamily.walk:
        return 'pickup';
      case ServiceLocationFamily.visit:
        return 'at_owner';
      case ServiceLocationFamily.sitting:
        final l = (last ?? '').trim();
        return serviceLocationFits(serviceType, l) && l != 'both' ? l : kDefaultSittingPlace661;
      case null:
        return null;
    }
  }

  String? _lastSittingPlace661() {
    try {
      final v = GetStorage().read(kLastSittingPlaceKey661);
      return v is String ? v : null;
    } catch (_) {
      return null;
    }
  }

  /// La demande part « dans la journée » : aucune heure n'a été précisée.
  bool get anytime661 => startTime.value == null && endTime.value == null;

  // ── 663 (lot FORMULAIRE, essai de Daniel du 12/12) — promenade : Jour / Heure de départ / Durée ─────────
  /// Coupe-circuit de compilation : `--dart-define=WALK_SLOT_663=false` rend le bloc « Quand ? » du 661
  /// (heure facultative, « dans la journée »). Forçable en test.
  static bool walkSlot663 = const bool.fromEnvironment('WALK_SLOT_663', defaultValue: true);

  /// Coupe-circuit : `--dart-define=FRESH_GPS_663=false` = plus de position GPS du moment à l'ouverture
  /// (la ville du profil reste proposée, comme au 662).
  static bool freshGps663 = const bool.fromEnvironment('FRESH_GPS_663', defaultValue: true);

  /// Horloge (injectable en test). Heure du téléphone = heure du lieu (la demande est placée là où est le
  /// téléphone).
  static DateTime Function() clock663 = DateTime.now;

  /// Position du moment (injectable en test) : { latitude, longitude, city, postalCode } ou null.
  static Future<Map<String, dynamic>?> Function(LocationService svc)? freshFix663;

  /// Une position « dernière connue » plus vieille que ça n'est pas « la position du moment ».
  static const Duration kFreshFixMaxAge663 = Duration(minutes: 30);

  /// Départ choisi pour une promenade : '' (rien), 'asap' (dès que possible), 'in30' (dans 30 min),
  /// 'at' (heure choisie).
  final RxString walkStart663 = ''.obs;

  /// Départ déjà passé au moment de publier (app ou refus serveur START_IN_PAST) : la correction s'affiche.
  final RxBool pastError663 = false.obs;

  /// D'où vient le lieu de la demande : 'gps' (position du moment), 'profile' (ville du profil), 'manual'
  /// (choisi à la main), '' (inconnu).
  final RxString placeSource663 = ''.obs;

  /// Code postal de la position du moment (affiché sur la ligne du lieu).
  final RxString placePostal663 = ''.obs;

  /// La position du moment est en cours de recherche.
  final RxBool locating663 = false.obs;

  bool _placeTouched663 = false;
  bool _settingPlace663 = false;
  bool _initDone663 = false;
  Future<void>? _locate663;

  /// Le dernier envoi s'est perdu (délai, réseau) : au renvoi, un 409 DUPLICATE_REQUEST veut dire « déjà en ligne ».
  bool netUncertain663 = false;

  /// Le bloc promenade 663 est actif (promenade, dates précises).
  bool get isWalkSlot663 =>
      walkSlot663 && selectedServiceType.value == 'dog_walking' && dateMode.value == DateMode620.exact;

  DateTime get now663 => clock663();

  /// 'today' | 'tomorrow' | 'other' | '' : le jour choisi par rapport à aujourd'hui.
  /// (Règles pures partagées avec le parcours sans compte : utils/slot663.dart.)
  String get walkDayKind663 => walkDayKindOf663(startDate.value, now663);

  /// Instant de départ de la promenade (heure du lieu), ou null. « Dès que possible » / « Dans 30 min » sont
  /// recalculés sur l'heure présente.
  DateTime? get walkStartAt663 {
    final t = startTime.value;
    return walkStartOf663(
      mode: walkStart663.value,
      day: startDate.value,
      hour: t?.hour,
      minute: t?.minute,
      now: now663,
    );
  }

  /// Le départ choisi est déjà passé (à la minute près). Jamais en « Modifier ».
  bool get walkStartPast663 {
    if (isEditMode || !isWalkSlot663) return false;
    return walkPast663(walkStartAt663, now663);
  }

  int get walkMinutes663 => int.tryParse(selectedDuration.value ?? '') ?? 0;

  /// « Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h » ('' tant que le jour ou l'heure manque).
  String slotSummary663([String? lang]) {
    final s = walkStartAt663;
    if (s == null) return '';
    return slotText663(
      start: s,
      durationMinutes: walkMinutes663 > 0 ? walkMinutes663 : null,
      now: now663,
      lang: lang ?? Get.locale?.languageCode ?? 'fr',
    );
  }

  /// Jour : 0 = aujourd'hui, 1 = demain.
  void pickWalkDay663(int offsetDays) {
    final n = now663;
    setWalkDate663(DateTime(n.year, n.month, n.day).add(Duration(days: offsetDays)));
  }

  /// Jour choisi (calendrier ou puce). Hors aujourd'hui, « Dès que possible » / « Dans 30 min » ne veulent
  /// plus rien dire : l'heure est à choisir.
  void setWalkDate663(DateTime day) {
    startDate.value = DateTime(day.year, day.month, day.day);
    final mode = walkStart663.value;
    if ((mode == 'asap' || mode == 'in30') && walkDayKind663 != 'today') {
      walkStart663.value = '';
      startTime.value = null;
    }
    pastError663.value = false;
    onDatesChanged();
  }

  /// « Dès que possible » ou « Dans 30 min » (aujourd'hui) : jour et heure posés sur l'heure présente.
  void selectWalkStart663(String mode) {
    walkStart663.value = mode;
    pastError663.value = false;
    _applyRelative663();
  }

  /// Heure choisie dans le sélecteur.
  void setWalkTime663(TimeOfDay t) {
    walkStart663.value = 'at';
    startTime.value = t;
    pastError663.value = false;
    onDatesChanged();
  }

  /// Correction proposée après un départ passé : « Dès que possible ».
  void fixPastWithAsap663() {
    final n = now663;
    startDate.value = DateTime(n.year, n.month, n.day);
    selectWalkStart663('asap');
  }

  /// Recalcule « Dès que possible » / « Dans 30 min » sur l'heure présente (au choix et à l'envoi). Un départ
  /// qui passe minuit change de jour : le résumé dit le bon jour.
  void _applyRelative663() {
    final mode = walkStart663.value;
    if (mode != 'asap' && mode != 'in30') return;
    final s = mode == 'asap' ? asapStart663(now663) : in30Start663(now663);
    startDate.value = DateTime(s.year, s.month, s.day);
    startTime.value = TimeOfDay(hour: s.hour, minute: s.minute);
    onDatesChanged();
  }

  /// Position du moment, sans jamais ouvrir les réglages ni garder une vieille position.
  static Future<Map<String, dynamic>?> _defaultFreshFix663(LocationService svc) async {
    final pos = await svc.getCurrentLocation(openSettingsIfBlocked: false);
    if (pos == null) return null;
    final age = DateTime.now().difference(pos.timestamp);
    if (age > kFreshFixMaxAge663) return null;
    Map<String, dynamic>? addr;
    try {
      addr = await svc.getAddressFromCoordinates(pos.latitude, pos.longitude);
    } catch (_) {/* sans adresse : la ville reste celle d'avant */}
    return <String, dynamic>{
      ...?addr,
      'latitude': pos.latitude,
      'longitude': pos.longitude,
    };
  }

  /// Tests unitaires : le GPS du système ne répond jamais (même règle que LocationService._inUnitTests625) ;
  /// seuls les tests qui posent [freshFix663] cherchent une position.
  static final bool _inUnitTests663 = Platform.environment.containsKey('FLUTTER_TEST');

  void _startAutoLocate663() {
    if (!freshGps663 || isEditMode) return;
    if (_inUnitTests663 && freshFix663 == null) return;
    locating663.value = true;
    _locate663 = _autoLocate663().whenComplete(() {
      if (!isClosed) locating663.value = false;
    });
  }

  Future<void> _autoLocate663() async {
    Map<String, dynamic>? data;
    try {
      // 15 s au plus (GPS froid + adresse) : la ligne « On cherche ta position… » ne reste jamais affichée.
      data = await (freshFix663 ?? _defaultFreshFix663)(_locationService).timeout(const Duration(seconds: 15));
    } catch (_) {
      data = null; // pas de position : ville / code postal, affichés en clair
    }
    if (isClosed || data == null || _placeTouched663) return;
    final lat = (data['latitude'] as num?)?.toDouble();
    final lng = (data['longitude'] as num?)?.toDouble();
    final city = (data['city'] as String?)?.trim() ?? '';
    if (lat == null || lng == null || city.isEmpty) return;
    applyGpsPlace663(city, lat, lng, postal: (data['postalCode'] ?? '').toString());
  }

  /// Le lieu = la position du téléphone (GPS du moment ou « Utiliser ma position »).
  void applyGpsPlace663(String city, double lat, double lng, {String postal = ''}) {
    _settingPlace663 = true;
    try {
      markCityPicked610(cityController, city);
      _coordsCity = city.toLowerCase();
      detectedCity.value = city;
      cityController.text = city;
    } finally {
      _settingPlace663 = false;
    }
    userLat.value = lat;
    userLng.value = lng;
    gpsPrecise.value = true;
    placeSource663.value = 'gps';
    placePostal663.value = postal.trim();
    rememberCityPosition661(city, lat, lng);
  }

  /// Lieu choisi à la main (liste, carte) : la position du moment ne le remplace plus.
  void markPlaceChosen663() {
    _placeTouched663 = true;
    placeSource663.value = 'manual';
    placePostal663.value = '';
  }

  /// Attend la position du moment (au plus [max]) avant d'envoyer la demande.
  Future<void> awaitLocate663({Duration max = const Duration(seconds: 8)}) async {
    final f = _locate663;
    if (f == null || !locating663.value) return;
    try {
      await f.timeout(max);
    } catch (_) {/* trop long : on publie avec le lieu affiché */}
  }

  static String? serverCode663(Object? details) {
    if (details is Map) {
      final c = details['code'];
      if (c != null) return c.toString();
    }
    return null;
  }

  final Rxn<DateTime> startDate = Rxn<DateTime>();
  final Rxn<DateTime> endDate = Rxn<DateTime>();
  final Rxn<TimeOfDay> startTime = Rxn<TimeOfDay>();
  final Rxn<TimeOfDay> endTime = Rxn<TimeOfDay>();

  final RxnString selectedServiceType = RxnString();
  final RxnString selectedDuration = RxnString(); // for dog_walking

  // ── 620 — dates à prévoir, visites par jour, estimation, prestataire visé ──
  /// Mode de dates (contrat §C.1) : précises / approximatives / à prévoir.
  final Rx<DateMode620> dateMode = DateMode620.exact.obs;
  /// Visite à domicile : 1 | 2 visites par jour.
  final RxInt visitsPerDay = 1.obs;
  /// Estimation renvoyée par `POST /pricing/estimate` (null = rien à montrer).
  final Rxn<PricingEstimate620> estimate = Rxn<PricingEstimate620>();
  final RxBool estimateLoading = false.obs;
  /// Prestataire visé (PawMap → « Demander à … »), sinon null.
  final TargetProvider620? targetProvider;
  Timer? _estimateTimer;
  int _estimateSeq = 0;

  bool get isHomeVisit => selectedServiceType.value == 'home_visit';
  bool get isDatesTbd => dateMode.value == DateMode620.tbd;
  bool get isDatesApprox => dateMode.value == DateMode620.approx;

  /// Choix du mode de dates. « À prévoir » n'efface pas les dates déjà
  /// choisies (elles ne partent simplement pas) ; « approximative » pose les
  /// heures par défaut si elles manquent.
  void selectDateMode(DateMode620 m) {
    dateMode.value = m;
    // 661 — plus d'heures posées d'office : sans heure, la demande part
    // « dans la journée » (période approximative : heures par défaut à
    // l'envoi, comme avant).
  }

  void selectVisitsPerDay(int n) => visitsPerDay.value = clampVisitsPerDay620(n);

  /// Un service est proposable : sans prestataire visé, toujours ; avec, s'il
  /// a un tarif pour ce service (« un gardien sans tarif pour le service
  /// demandé n'est pas proposé pour ce service »).
  bool serviceOffered(String value) =>
      targetProvider == null || targetProvider!.offers(value);

  /// Tarif unitaire connu pour l'estimation (prestataire visé seulement).
  double? get knownRate => targetProvider?.rateFor(selectedServiceType.value);

  /// Dates envoyées au serveur : nulles en « à prévoir ».
  DateTime? get startToSend {
    if (isDatesTbd || startDate.value == null) return null;
    final t = startTime.value ?? const TimeOfDay(hour: kDefaultStartHour600, minute: 0);
    final d = startDate.value!;
    return DateTime(d.year, d.month, d.day, t.hour, t.minute);
  }

  DateTime? get endToSend {
    if (isDatesTbd || endDate.value == null) return null;
    final t = endTime.value ?? const TimeOfDay(hour: kDefaultEndHour600, minute: 0);
    final d = endDate.value!;
    return DateTime(d.year, d.month, d.day, t.hour, t.minute);
  }

  /// Relance l'estimation (débounce 400 ms). Sans service : rien.
  void _scheduleEstimate() {
    _estimateTimer?.cancel();
    _estimateTimer = Timer(const Duration(milliseconds: 400), refreshEstimate);
  }

  Future<void> refreshEstimate() async {
    final st = selectedServiceType.value;
    if (st == null || st.isEmpty) {
      estimate.value = null;
      return;
    }
    if (!isDatesTbd && (startDate.value == null || endDate.value == null)) {
      estimate.value = null;
      return;
    }
    if (!Get.isRegistered<ApiClient>()) return;
    final seq = ++_estimateSeq;
    estimateLoading.value = true;
    final body = estimateBody620(
      serviceType: st,
      dateMode: dateMode.value,
      startDate: startToSend,
      endDate: endToSend,
      visitsPerDay: visitsPerDay.value,
      visitDurationMinutes: targetProvider?.visitDurationMinutes,
      walkDurationMinutes: st == 'dog_walking'
          ? roundToWalkDuration(int.tryParse(selectedDuration.value ?? ''))
          : null,
      houseSittingVenue: serviceLocation.value == 'at_sitter' ? 'sitters_home' : null,
      rate: knownRate,
      currency: targetProvider?.currency,
      providerId: targetProvider?.id,
      providerRole: targetProvider?.role,
      dayOnly: isDatesTbd || isDatesApprox ? null : anytime661, // 667 — même règle qu'à la publication
    );
    final res = await fetchEstimate620(Get.find<ApiClient>(), body);
    if (seq != _estimateSeq) return; // une demande plus récente est partie
    estimate.value = res;
    estimateLoading.value = false;
  }

  /// Corps JSON d'estimation (exposé pour les tests).
  Map<String, dynamic> estimateBodyForTest() => estimateBody620(
        serviceType: selectedServiceType.value ?? '',
        dateMode: dateMode.value,
        startDate: startToSend,
        endDate: endToSend,
        visitsPerDay: visitsPerDay.value,
        rate: knownRate,
        currency: targetProvider?.currency,
        providerId: targetProvider?.id,
        providerRole: targetProvider?.role,
        dayOnly: isDatesTbd || isDatesApprox ? null : anytime661,
      );
  final RxnString houseSittingVenue = RxnString();
  /// Sprint 5 UI step 1 — service location ('at_owner' | 'at_sitter' | 'both').
  final RxnString serviceLocation = RxnString();

  final RxList<PetModel> myPets = <PetModel>[].obs;
  final RxBool isPetsLoading = false.obs;

  // ── v600 NEO — publier SANS animal enregistré ─────────────────────────────
  // 17 propriétaires sur 20 n'ont jamais créé de fiche animal : le mur
  // « ajoute d'abord un animal » est tombé. Sans fiche, le bloc 1 propose
  // l'ESPÈCE (mêmes clés que le site) et le NOMBRE, envoyés au serveur en
  // `animalTypes` / `animalCount` (déjà acceptés par POST /posts et
  // /posts/with-media). Avec des fiches, on coche ses animaux comme avant.
  final RxList<String> animalTypes = <String>[].obs;
  final RxInt animalCount = 1.obs;
  static const int maxAnimalCount = 20;

  /// Vrai quand le formulaire passe par les puces d'espèce (aucune fiche
  /// animal chargée).
  bool get usesSpeciesPills => !isPetsLoading.value && myPets.isEmpty;

  void toggleSpecies(String species) {
    if (animalTypes.contains(species)) {
      animalTypes.remove(species);
    } else {
      animalTypes.add(species);
    }
    if (animalTypes.isNotEmpty) petSelectionError.value = false;
  }

  void setAnimalCount(int n) {
    animalCount.value = n.clamp(1, maxAnimalCount);
  }

  /// Résumé des animaux : noms des fiches cochées, sinon « 2 · Chien, Chat ».
  String get animalSummary {
    final names = selectedPetNames;
    if (names.isNotEmpty) return names;
    if (animalTypes.isEmpty) return '';
    final labels = animalTypes.map((s) => animalSpeciesI18nKey600(s).tr).join(', ');
    return '${animalCount.value} · $labels';
  }
  // v23.1 — multi-pet selection. selectedPetId kept for backwards compat
  // (returns the first selected) but the UI now toggles selectedPetIds.
  final RxList<String> selectedPetIds = <String>[].obs;
  RxnString get selectedPetId =>
      RxnString(selectedPetIds.isNotEmpty ? selectedPetIds.first : null);
  // v21 — Visual highlight flag : when the user taps "Publish" without
  // having picked a pet, we set this true so the pet selector frames in
  // red. Reset to false the moment they pick one.
  final RxBool petSelectionError = false.obs;

  final RxBool isGettingLocation = false.obs;
  final RxString detectedCity = ''.obs;
  final RxnDouble userLat = RxnDouble();
  final RxnDouble userLng = RxnDouble();
  /// 619 (PAM, ordre de Daniel 23/10 « code postal = position ») — GPS
  /// précis obtenu par « Ma position » dans CETTE saisie. Sinon (ville
  /// choisie dans la liste / sur la carte, brouillon, modification), la
  /// demande est placée au code postal, plus jamais au centre-ville.
  final RxBool gpsPrecise = false.obs;
  final postalCodeController = TextEditingController();
  /// Miroir réactif du code postal (barre collante, section « Lieu »).
  final RxString postalText = ''.obs;
  /// Le code postal est demandé dès que la ville est choisie sans GPS précis.
  bool get needsPostal => stepCityDone && !gpsPrecise.value;
  bool get postalDone =>
      !needsPostal || isPostalCodeValid2310(postalText.value);
  /// Pays ISO-2 du propriétaire (profil local) — envoyé avec le code postal.
  String get ownerCountry {
    try {
      final p = GetStorage().read(StorageKeys.userProfile);
      if (p is Map) return (p['country'] ?? '').toString().trim().toUpperCase();
    } catch (_) {}
    return '';
  }

  final RxBool isSubmitting = false.obs;

  // v411 — toggle maquette « Afficher le caractère des animaux » (défaut ON).
  final RxBool showAnimalCharacter = true.obs;

  final RxList<File> imageFiles = <File>[].obs;

  /// Service catalog — session avril 2026 simplification from 5 to 3 services.
  ///   • Promenade (dog_walking) — walker-exclusive, green accent
  ///   • Garderie (day_care)     — daytime care at sitter or owner, blue
  ///   • Garde multi-jours (pet_sitting) — overnight stays, blue
  ///
  /// "Boarding" and "house_sitting" are folded into `pet_sitting`; the
  /// previous "Lieu du house sitting" binary choice is replaced by the more
  /// general `serviceLocation` radio (Chez moi / Chez le sitter / Les deux)
  /// which is shown for daycare + pet_sitting but hidden for promenades
  /// (always outdoors).
  /// 620 — la liste vient du CATALOGUE serveur (4 services dont la visite à
  /// domicile) ; sans serveur, les 3 services d'aujourd'hui. Les libellés du
  /// serveur priment, sinon les clés de l'app. Lecture réactive
  /// (`ServiceCatalog620.services`) : l'écran se met à jour quand le
  /// catalogue arrive.
  List<Map<String, String>> get serviceTypes => <Map<String, String>>[
    for (final def in ServiceCatalog620.services)
      <String, String>{
        'value': def.appValue,
        'label': ServiceCatalog620.label(def.key),
        'description': ServiceCatalog620.description(def.key),
        'unit': serviceUnit620Wire(def.unit),
        // 657 — nom d'icône du kit (plus d'émoji) ; l'écran dessine sa
        // propre icône (`_serviceIcon`), cette valeur n'est qu'indicative.
        'icon': def.key == 'dog_walking'
            ? 'pets_rounded'
            : def.key == 'day_care'
                ? 'wb_sunny_rounded'
                : def.key == 'home_visit'
                    ? 'home_rounded'
                    : 'cottage_rounded',
      },
  ];

  /// Duration presets for Promenade — short walks, 30-min steps up to 2h.
  /// Pricing and chip layout in the UI assume 4 items here.
  static const List<String> promenadeMinutes = <String>['30', '60', '90', '120'];

  /// Duration presets for Sortie longue — half-day outings, hour granularity.
  /// Displayed as a second group under Promenade so owners understand
  /// this is a different product (and walkers can price it differently).
  static const List<String> longOutingMinutes = <String>['180', '240', '300'];

  bool get shouldShowDuration => selectedServiceType.value == 'dog_walking';

  /// The service-location radio (at_owner / at_sitter / both) shows for
  /// sitter services only. Promenade is implicitly outdoor.
  ///
  /// v587 (point 8 de Daniel) — le lieu se choisit pour TOUS les services :
  /// garde (chez moi / chez le gardien), promenade (récupérer chez moi / point
  /// de rendez-vous), visites (chez moi, fixé). Avant, la promenade n'avait
  /// aucun choix et la valeur n'était jamais obligatoire.
  bool get shouldShowServiceLocation =>
      serviceLocationFamily(selectedServiceType.value) != null;

  /// Le lieu est-il choisi et complet (adresse du RDV comprise) ?
  bool get serviceLocationDone {
    final st = selectedServiceType.value;
    if (serviceLocationFamily(st) == ServiceLocationFamily.visit) return true;
    if (!serviceLocationFits(st, serviceLocation.value)) return false;
    if (serviceLocation.value == 'meeting_point') {
      return meetingPointText.value.trim().isNotEmpty;
    }
    return true;
  }

  /// Valeur envoyée au serveur (null si rien de valable).
  String? get serviceLocationToSend {
    final st = selectedServiceType.value;
    if (serviceLocationFamily(st) == ServiceLocationFamily.visit) {
      return 'at_owner';
    }
    final v = serviceLocation.value?.trim();
    return serviceLocationFits(st, v) ? v : null;
  }

  void selectServiceLocation(String value) {
    serviceLocation.value = value;
    // 661 — le choix d'une garde est retenu pour la prochaine demande.
    if (serviceLocationFamily(selectedServiceType.value) == ServiceLocationFamily.sitting &&
        value != 'both') {
      try {
        GetStorage().write(kLastSittingPlaceKey661, value);
      } catch (_) {/* mémoire locale indisponible : le défaut s'appliquera */}
    }
  }

  void setMeetingPoint(String value) {
    meetingPointText.value = value;
  }

  // Legacy flag kept for backward-compat callers; house_sitting is no longer
  // a selectable type post-simplification, so this now always returns false.
  bool get shouldShowHouseSittingVenue => false;

  // v18.8 — dates + heures localisées via DateFormat (intl) au lieu des
  // tableaux statiques anglais. L'owner FR voit "ven. 24 avr. 2026" et
  // "23:24" au lieu de "Fri, Apr 24, 2026" et "11:24 PM".
  // v600 NEO — les heures par défaut s'affichent dès le premier rendu : si
  // les données de locale d'intl ne sont pas chargées (langue imprévue,
  // tests), on retombe sur un format simple plutôt que de planter l'écran.
  String _formatDate(DateTime d) {
    final lang = Get.locale?.languageCode ?? 'fr';
    try {
      return DateFormat('EEE, d MMM y', lang).format(d);
    } catch (_) {
      return '${d.day.toString().padLeft(2, '0')}/${d.month.toString().padLeft(2, '0')}/${d.year}';
    }
  }

  /// 657 (raccord 3) — heure AFFICHÉE dans la forme naturelle de la langue
  /// (« 8 h 30 », « 8:30 AM », « 8:30 Uhr »…), comme partout ailleurs
  /// (TimePhrase656). Affichage seulement : l'heure envoyée au serveur passe
  /// par `_hm` / les champs ISO, jamais par ici.
  String _formatTime(TimeOfDay t) => TimePhrase656.clock(t.hour, t.minute);

  String get formattedStartDate =>
      startDate.value == null ? '' : _formatDate(startDate.value!);
  String get formattedEndDate =>
      endDate.value == null ? '' : _formatDate(endDate.value!);
  String get formattedStartTime =>
      startTime.value == null ? '' : _formatTime(startTime.value!);
  String get formattedEndTime =>
      endTime.value == null ? '' : _formatTime(endTime.value!);

  /// Minimum allowed end time when start/end are same day.
  TimeOfDay? get minEndTime {
    if (startDate.value == null ||
        endDate.value == null ||
        startTime.value == null) {
      return null;
    }
    final sd = startDate.value!;
    final ed = endDate.value!;
    if (sd.year == ed.year && sd.month == ed.month && sd.day == ed.day) {
      final st = startTime.value!;
      final minutes = st.minute + 1;
      final hours = st.hour + (minutes ~/ 60);
      return TimeOfDay(hour: hours % 24, minute: minutes % 60);
    }
    return null;
  }

  /// v591 — ville à laquelle se rapportent userLat/userLng (en minuscules).
  String _coordsCity = '';

  @override
  void onInit() {
    super.onInit();
    // 619 — code postal : miroir réactif + préremplissage depuis le profil.
    postalCodeController.addListener(() {
      if (postalText.value != postalCodeController.text) {
        postalText.value = postalCodeController.text;
      }
    });
    try {
      final p = GetStorage().read(StorageKeys.userProfile);
      final pc = p is Map ? (p['postalCode'] ?? '').toString().trim() : '';
      if (pc.isNotEmpty) postalCodeController.text = pc;
    } catch (_) {/* 655 : profil en mémoire illisible : champ laissé vide (voulu) */}
    // v565 — le résumé / la barre collante observent la ville.
    cityController.addListener(() {
      if (cityText.value != cityController.text) {
        cityText.value = cityController.text;
      }
      // v591 — audit du 26/09 : GPS puis autre ville tapée à la main → les
      // anciennes coordonnées partaient avec l'annonce (mauvais endroit sur la
      // carte). Ville changée = coordonnées oubliées ; le serveur géocode la
      // nouvelle ville.
      final typed = cityController.text.trim().toLowerCase();
      // 663 — ville changée par la personne (saisie, liste, carte) : la position du moment ne la remplace plus.
      if (_initDone663 && !_settingPlace663 && typed != _coordsCity) {
        _placeTouched663 = true;
        if (placeSource663.value == 'gps' || placeSource663.value == 'profile') placeSource663.value = 'manual';
      }
      if (_coordsCity.isNotEmpty && typed != _coordsCity &&
          (userLat.value != null || userLng.value != null)) {
        userLat.value = null;
        userLng.value = null;
        _coordsCity = '';
        gpsPrecise.value = false; // 619
      }
    });
    // v441 — en mode édition, on pré-remplit les champs scalaires AVANT le
    // chargement des animaux (pas besoin d'attendre le réseau pour les dates /
    // service / localisation). La sélection des animaux est rétablie une fois
    // myPets chargé (cf loadMyPets).
    if (moreOpenDefault661) moreOpen661.value = true;
    if (isEditMode) {
      _prefillFromEditPost();
      // 661 — en « Modifier », les précisions déjà saisies restent visibles.
      moreOpen661.value = true;
      hoursOpen661.value = !anytime661;
    } else {
      // v600 NEO — la ville du profil est pré-remplie (elle était vide alors
      // que le profil la connaît : une friction mesurée le 29/09). Le
      // propriétaire peut la changer ; sans coordonnées, le serveur géocode.
      final c = profileCity600();
      if (c.isNotEmpty && cityController.text.trim().isEmpty) {
        // 663 — ville du profil = proposition, affichée « ville de ton profil » ; la position du moment
        // (ci-dessous) la remplace dès qu'elle arrive.
        placeSource663.value = 'profile';
        cityController.text = c;
        // v610 — ville du profil = ville déjà validée.
        markCityPicked610(cityController, c);
        // 661 (ZOE, phase 3 n°2) — la ville du profil était « validée » mais
        // SANS position : `needsPostal` (sans GPS précis) exigeait alors le
        // code postal à chaque demande, et la barre disait « Il manque : la
        // ville ». Position déjà connue pour CETTE ville (profil, ou « Utiliser
        // ma position » d'une demande précédente) → acceptée sans geste.
        final pos = knownCityPosition661(c);
        if (pos != null) {
          userLat.value = pos.lat;
          userLng.value = pos.lng;
          _coordsCity = c.trim().toLowerCase();
          gpsPrecise.value = true;
        }
      }
      // v600 NEO — brouillon d'une demande interrompue (retour arrière,
      // fermeture de l'app) : proposé par l'écran (« Reprendre ma demande ? »).
      final d = readPublishDraft600();
      if (publishDraftIsMeaningful600(d)) {
        pendingDraft = d;
      } else {
        _draftReady = true;
      }
    }
    _initDone663 = true;
    // 663 (Daniel, 12/12 : « j'étais à Pego il me met Murcia ») — la demande se place là où est le
    // TÉLÉPHONE : position du moment demandée dès l'ouverture, jamais une vieille position de profil en silence.
    if (!isEditMode) _startAutoLocate663();
    _watchDraft();
    loadMyPets();
    // 620 — catalogue des services (repli sur les 3 d'aujourd'hui) et
    // estimation recalculée à chaque changement utile.
    unawaited(ServiceCatalog620.load());
    _draftWorkers.add(everAll(<RxInterface>[
      startDate, endDate, startTime, endTime, selectedServiceType,
      selectedDuration, serviceLocation, dateMode, visitsPerDay,
    ], (_) => _scheduleEstimate()));
  }

  // ── v600 NEO — brouillon local ────────────────────────────────────────────
  /// Brouillon trouvé à l'ouverture, en attente de la décision du
  /// propriétaire (« Reprendre » / « Recommencer »). Null sinon.
  Map<String, dynamic>? pendingDraft;
  bool _draftReady = false;
  Timer? _draftTimer;
  final String? initialPetId;
  bool _presetHandled = false;
  List<String> _draftPetIds = const <String>[];
  final List<Worker> _draftWorkers = <Worker>[];

  void _watchDraft() {
    if (isEditMode) return;
    _draftWorkers.add(everAll(<RxInterface>[
      startDate, endDate, startTime, endTime, selectedServiceType,
      selectedDuration, serviceLocation, animalTypes, animalCount,
      selectedPetIds, showAnimalCharacter, meetingPointText, budgetText,
      cityText, dateMode, visitsPerDay, timeFrom, timeTo, ownerNoCar,
      foodProvided, // 639
    ], (_) => _scheduleDraftSave()));
    notesController.addListener(_scheduleDraftSave);
  }

  void _scheduleDraftSave() {
    if (isEditMode || !_draftReady) return;
    _draftTimer?.cancel();
    _draftTimer = Timer(const Duration(milliseconds: 350), saveDraftNow);
  }

  /// Écrit le brouillon tout de suite (utile aux tests). Un formulaire qui ne
  /// porte rien de plus que le service pré-réglé n'est pas gardé.
  void saveDraftNow() {
    if (isEditMode || !_draftReady) return;
    final d = toDraft();
    if (publishDraftIsMeaningful600(d)) {
      writePublishDraft600(d);
    } else {
      clearPublishDraft600();
    }
  }

  String? _hm(TimeOfDay? t) => t == null
      ? null
      : '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}';

  TimeOfDay? _parseHm(Object? v) {
    if (v is! String || !v.contains(':')) return null;
    final p = v.split(':');
    final h = int.tryParse(p[0]);
    final m = int.tryParse(p[1]);
    if (h == null || m == null) return null;
    return TimeOfDay(hour: h.clamp(0, 23), minute: m.clamp(0, 59));
  }

  DateTime? _parseDay(Object? v) {
    if (v is! String || v.isEmpty) return null;
    final d = DateTime.tryParse(v);
    return d == null ? null : DateTime(d.year, d.month, d.day);
  }

  /// Le formulaire tel qu'il est (sans les photos : un chemin de fichier
  /// temporaire ne survit pas à la fermeture de l'app).
  Map<String, dynamic> toDraft() => <String, dynamic>{
        'serviceType': selectedServiceType.value,
        'dateMode': dateMode620Wire(dateMode.value), // 620
        'visitsPerDay': visitsPerDay.value, // 620
        'duration': selectedDuration.value,
        'serviceLocation': serviceLocation.value,
        'meetingPoint': meetingPointText.value.trim(),
        'startDate': startDate.value?.toIso8601String(),
        'endDate': endDate.value?.toIso8601String(),
        'startTime': _hm(startTime.value),
        'endTime': _hm(endTime.value),
        'walkStart663': walkStart663.value, // 663
        'city': cityController.text.trim(),
        'lat': userLat.value,
        'lng': userLng.value,
        'postalCode': postalCodeController.text.trim(), // 619
        'notes': notesController.text.trim(),
        'budget': budgetText.value.trim(),
        'timeFrom': _hm(timeFrom.value), // 1011
        'timeTo': _hm(timeTo.value), // 1011
        'ownerNoCar': ownerNoCar.value, // 1011
        'foodProvided': foodProvidedWire, // 639 — null tant que pas touché
        'animalTypes': animalTypes.toList(),
        'animalCount': animalCount.value,
        'petIds': selectedPetIds.toList(),
        'showAnimalCharacter': showAnimalCharacter.value,
      };

  /// « Reprendre » : remet le formulaire dans l'état du brouillon.
  void restoreDraft() {
    final d = pendingDraft;
    pendingDraft = null;
    if (d != null) {
      _presetHandled = true;
      if (initialPetId != null) selectedPetIds.clear();
      applyDraft(d);
    }
    _draftReady = true;
  }

  /// « Recommencer » : le brouillon est effacé, le formulaire reste tel quel.
  void discardDraft() {
    pendingDraft = null;
    clearPublishDraft600();
    _draftReady = true;
  }

  void applyDraft(Map<String, dynamic> d) {
    final st = (d['serviceType'] ?? '').toString();
    if (st.isNotEmpty) selectedServiceType.value = st;
    // 620 — mode de dates et visites par jour du brouillon.
    final dm = d['dateMode'];
    if (dm != null) dateMode.value = dateMode620Parse(dm, start: DateTime.now(), end: DateTime.now());
    final vpd = d['visitsPerDay'];
    if (vpd is num) visitsPerDay.value = clampVisitsPerDay620(vpd.toInt());
    final du = (d['duration'] ?? '').toString();
    selectedDuration.value = du.isNotEmpty ? du : null;
    final sl = (d['serviceLocation'] ?? '').toString();
    serviceLocation.value =
        sl.isNotEmpty && serviceLocationFits(selectedServiceType.value, sl) ? sl : null;
    final mp = (d['meetingPoint'] ?? '').toString();
    meetingPointController.text = mp;
    meetingPointText.value = mp;
    startDate.value = _parseDay(d['startDate']);
    endDate.value = _parseDay(d['endDate']);
    startTime.value = _parseHm(d['startTime']);
    endTime.value = _parseHm(d['endTime']);
    // 663 — « Dès que possible » / « Dans 30 min » repartent de l'heure présente ; une heure choisie reste.
    final ws663 = (d['walkStart663'] ?? '').toString();
    walkStart663.value = const <String>['asap', 'in30', 'at'].contains(ws663)
        ? ws663
        : (startTime.value != null ? 'at' : '');
    if (ws663 == 'asap' || ws663 == 'in30') {
      final dd = startDate.value;
      if (dd == null || dayDiff663(now663, dd) != 0) {
        walkStart663.value = '';
        startTime.value = null;
      } else {
        _applyRelative663();
      }
    }
    final city = (d['city'] ?? '').toString();
    // 663 — la position du moment (déjà trouvée) l'emporte sur le lieu d'un ancien brouillon.
    final keepGps663 = placeSource663.value == 'gps';
    if (city.isNotEmpty && !keepGps663) {
      _settingPlace663 = true;
      cityController.text = city;
      _settingPlace663 = false;
      placeSource663.value = 'manual';
      final lat = d['lat'], lng = d['lng'];
      if (lat is num && lng is num) {
        userLat.value = lat.toDouble();
        userLng.value = lng.toDouble();
        _coordsCity = city.toLowerCase();
      }
    }
    // 619 — un brouillon n'a jamais de GPS « précis » : code postal demandé.
    final pc619 = (d['postalCode'] ?? '').toString().trim();
    if (pc619.isNotEmpty && !keepGps663) postalCodeController.text = pc619;
    notesController.text = (d['notes'] ?? '').toString();
    final b = (d['budget'] ?? '').toString();
    budgetController.text = b;
    budgetText.value = b;
    // 1011 — horaires souhaités et « sans voiture ».
    timeFrom.value = _parseHm(d['timeFrom']);
    timeTo.value = _parseHm(d['timeTo']);
    ownerNoCar.value = d['ownerNoCar'] == true;
    // 639 — « Je fournis la nourriture » : repris seulement s'il avait été dit.
    final food639 = d['foodProvided'];
    if (food639 is bool) setFood639(food639);
    final at = d['animalTypes'];
    if (at is List) {
      animalTypes.assignAll(at.map((e) => e.toString()).where(kAnimalSpecies600.contains));
    }
    final ac = d['animalCount'];
    if (ac is num) setAnimalCount(ac.toInt());
    final ids = d['petIds'];
    if (ids is List) {
      _draftPetIds = ids.map((e) => e.toString()).where((s) => s.isNotEmpty).toList();
      // Les fiches sont peut-être déjà chargées (sinon : loadMyPets).
      final existing = myPets.map((p) => p.id).toSet();
      final keep = _draftPetIds.where(existing.contains).toList();
      if (keep.isNotEmpty) selectedPetIds.assignAll(keep);
    }
    final sac = d['showAnimalCharacter'];
    if (sac is bool) showAnimalCharacter.value = sac;
    // 661 — un brouillon qui portait des précisions les montre dépliées.
    if (notesController.text.trim().isNotEmpty || practicalDone639 || extrasDone1011) {
      moreOpen661.value = true;
    }
  }

  /// v441 — pré-remplit tous les champs du formulaire à partir de l'annonce en
  /// cours d'édition (mode « Modifier »). Couvre dates+heures, type de service,
  /// durée (promenade), lieu de garde (serviceLocation), ville/GPS, notes et le
  /// toggle « Afficher le caractère des animaux ». La sélection des animaux est
  /// rétablie séparément une fois la liste myPets chargée.
  void _prefillFromEditPost() {
    final p = _editPost!;

    // Notes / détails : l'annonce stocke le texte libre dans `notes` (et le
    // recopie dans `body`). On pré-remplit avec notes en priorité, sinon body.
    final preset = p.notes.trim().isNotEmpty ? p.notes.trim() : p.body.trim();
    notesController.text = preset;

    // Type de service (premier élément de serviceTypes).
    if (p.serviceTypes.isNotEmpty) {
      selectedServiceType.value = p.serviceTypes.first.trim();
    }
    // 620 — mode de dates et visites par jour de l'annonce.
    dateMode.value = dateMode620Parse(p.dateMode, start: p.startDate, end: p.endDate);
    if (p.visitsPerDay != null) visitsPerDay.value = clampVisitsPerDay620(p.visitsPerDay);

    // 661 — demande « dans la journée » (jour seul, minuit UTC) : les jours,
    // sans heure (sinon « 00:00 » ou la veille au soir s'affichaient).
    if (p.dayOnly == true && p.startDate != null) {
      final s = p.startDate!.toUtc();
      final e = (p.endDate ?? p.startDate!).toUtc();
      startDate.value = DateTime(s.year, s.month, s.day);
      endDate.value = DateTime(e.year, e.month, e.day);
    } else
    // Dates + heures (start/end). On extrait le TimeOfDay de chaque DateTime.
    if (p.startDate != null) {
      final s = p.startDate!;
      startDate.value = DateTime(s.year, s.month, s.day);
      startTime.value = TimeOfDay(hour: s.hour, minute: s.minute);
    }
    if (p.endDate != null) {
      final e = p.endDate!;
      endDate.value = DateTime(e.year, e.month, e.day);
      endTime.value = TimeOfDay(hour: e.hour, minute: e.minute);
    }

    // Promenade : recalcule la durée sélectionnée depuis l'écart start→end pour
    // que la puce de durée soit correctement mise en surbrillance.
    // v575 — audit P1-7 : la durée choisie par le propriétaire est désormais
    // stockée sur l'annonce ; on la relit en priorité.
    if (selectedServiceType.value == 'dog_walking') {
      if (startTime.value != null) walkStart663.value = 'at'; // 663
      final stored = p.walkDurationMinutes;
      if (stored != null && stored > 0) {
        selectedDuration.value = stored.toString();
      } else if (p.startDate != null && p.endDate != null) {
        final diffMin = p.endDate!.difference(p.startDate!).inMinutes;
        if (diffMin > 0) selectedDuration.value = diffMin.toString();
      }
    }

    // Lieu de garde (at_owner / at_sitter / both) ou de promenade
    // (pickup / meeting_point) — v587 : seulement s'il va avec le service.
    final svcLoc = p.serviceLocation?.trim();
    if (svcLoc != null &&
        svcLoc.isNotEmpty &&
        serviceLocationFits(selectedServiceType.value, svcLoc)) {
      serviceLocation.value = svcLoc;
    }
    final mp = p.meetingPoint?.trim() ?? '';
    if (mp.isNotEmpty) {
      meetingPointController.text = mp;
      meetingPointText.value = mp;
    }
    // v587 — budget déjà saisi.
    if (p.budget > 0) {
      final txt = p.budget == p.budget.roundToDouble()
          ? p.budget.toStringAsFixed(0)
          : p.budget.toStringAsFixed(2);
      budgetController.text = txt;
      budgetText.value = txt;
    }
    // 1011 — horaires souhaités et « sans voiture » déjà enregistrés.
    timeFrom.value = _parseHm(p.timeFrom);
    timeTo.value = _parseHm(p.timeTo);
    ownerNoCar.value = p.ownerNoCar;
    // 639 — nourriture : valeur enregistrée relue (null = jamais précisé).
    foodProvided.value = p.foodProvided;

    // Lieu de house-sitting legacy (owners_home / sitters_home).
    final venue = p.houseSittingVenue?.trim();
    if (venue != null && venue.isNotEmpty) {
      houseSittingVenue.value = venue;
    }

    // Ville + coordonnées GPS.
    final city = p.location?.city.trim() ?? '';
    if (city.isNotEmpty) {
      cityController.text = city;
      detectedCity.value = city;
    }
    if (p.location?.lat != null) userLat.value = p.location!.lat;
    if (p.location?.lng != null) userLng.value = p.location!.lng;
    if (userLat.value != null) _coordsCity = city.toLowerCase();

    // Toggle « Afficher le caractère des animaux ».
    showAnimalCharacter.value = p.showAnimalCharacter;

    // v600 NEO — demande publiée sans fiche animal : espèces + nombre.
    if (p.animalTypes.isNotEmpty) {
      animalTypes.assignAll(p.animalTypes.where(kAnimalSpecies600.contains));
    }
    if (p.animalCount > 0) setAnimalCount(p.animalCount);
  }

  @override
  void onClose() {
    // v600 NEO — retour arrière ou fermeture : le brouillon est écrit une
    // dernière fois (le débounce n'a peut-être pas encore tiré).
    _draftTimer?.cancel();
    _estimateTimer?.cancel();
    if (_draftReady && !isEditMode) saveDraftNow();
    for (final w in _draftWorkers) {
      w.dispose();
    }
    notesController.removeListener(_scheduleDraftSave);
    notesController.dispose();
    cityController.dispose();
    postalCodeController.dispose();
    meetingPointController.dispose();
    budgetController.dispose();
    addressController.dispose();
    super.onClose();
  }

  Future<void> loadMyPets() async {
    isPetsLoading.value = true;
    try {
      final response = await _petRepository.getMyPets();
      myPets.assignAll(response);
      // v441 — mode édition : rétablir la sélection des animaux de l'annonce
      // une fois la liste chargée. On matche par id ; on ne garde que les ids
      // qui existent encore dans myPets (un animal supprimé entre-temps est
      // simplement omis).
      if (isEditMode) {
        final existing = myPets.map((p) => p.id).toSet();
        final preselected = _editPost!.pets
            .map((p) => p.id)
            .where((id) => id.isNotEmpty && existing.contains(id))
            .toList();
        if (preselected.isNotEmpty) {
          selectedPetIds.assignAll(preselected);
        }
      } else if (_draftPetIds.isNotEmpty) {
        // v600 NEO — fiches cochées dans le brouillon, rétablies une fois la
        // liste connue (un animal supprimé entre-temps est simplement omis).
        final existing = myPets.map((p) => p.id).toSet();
        final keep = _draftPetIds.where(existing.contains).toList();
        if (keep.isNotEmpty) selectedPetIds.assignAll(keep);
      }
      if (!_presetHandled && !isEditMode && _draftPetIds.isEmpty &&
          initialPetId != null && myPets.isNotEmpty) {
        _presetHandled = true;
        if (selectedPetIds.isEmpty && myPets.any((p) => p.id == initialPetId)) {
          selectedPetIds.add(initialPetId!);
        }
      }
      // 661 (B) — un seul animal enregistré : déjà coché.
      if (!isEditMode && initialPetId == null && myPets.length == 1 && selectedPetIds.isEmpty) {
        selectedPetIds.add(myPets.first.id);
      }
    } catch (e) {
      AppLogger.logError('Failed to load owner pets', error: e);
      myPets.clear();
    } finally {
      isPetsLoading.value = false;
    }
  }

  void selectPet(String petId) {
    // v23.1 — toggle pet in/out of selectedPetIds. Tap a selected pet again
    // to deselect it (consistent with the existing send-request-direct flow).
    if (selectedPetIds.contains(petId)) {
      selectedPetIds.remove(petId);
    } else {
      selectedPetIds.add(petId);
    }
    if (selectedPetIds.isNotEmpty) petSelectionError.value = false;
  }

  void selectServiceType(String? value) {
    selectedServiceType.value = value;
    // Duration only applies to promenades.
    if (value != 'dog_walking') {
      selectedDuration.value = null;
    }
    // v587 — le lieu dépend du service : on garde le choix s'il va encore
    // (garderie ↔ garde multi-jours), sinon on le vide.
    if (!serviceLocationFits(value, serviceLocation.value)) {
      serviceLocation.value = null;
    }
    // house_sitting was merged into pet_sitting in the 2026 simplification;
    // always clear the legacy venue field when the type changes.
    houseSittingVenue.value = null;

    // 661 (B, décision de Daniel du 10/12) — l'heure est FACULTATIVE pour
    // tous les services : « dans la journée » par défaut, précisable en un
    // appui. Plus d'heures 8 h – 20 h posées d'office (v600). Promenade : une
    // durée déjà choisie ; lieu : une valeur par défaut selon le service.
    if (!isEditMode) {
      if (hasDefaultHours) {
        startTime.value = null;
        endTime.value = null;
      }
      if (value == 'dog_walking') {
        selectedDuration.value ??= kDefaultWalkMinutes661;
      }
      if (serviceLocation.value == null) {
        final d = defaultPlace661(value, last: _lastSittingPlace661());
        if (d != null && serviceLocationFamily(value) != ServiceLocationFamily.visit) {
          serviceLocation.value = d;
        }
      }
    }

    // Session v3.3 — auto-tuning of the end fields based on the service:
    //   * dog_walking: end = start + selected duration (computed below on
    //     start / duration change). UI hides the end fields entirely.
    //   * day_care: single-day event → copy start date to end date, let the
    //     user only pick the end hour.
    //   * pet_sitting (multi-day): keep existing behaviour (both dates).
    _recomputeEndForService();
  }

  void selectDuration(String? minutes) {
    selectedDuration.value = minutes;
    _recomputeEndForService();
  }

  /// v600 NEO — les heures affichées sont-elles encore celles par défaut ?
  bool get hasDefaultHours {
    final s = startTime.value, e = endTime.value;
    return s != null &&
        e != null &&
        s.hour == kDefaultStartHour600 &&
        s.minute == 0 &&
        e.hour == kDefaultEndHour600 &&
        e.minute == 0;
  }

  /// Public hook called by the view after the user picked a start date/time.
  /// Triggers the same service-aware tuning as selectServiceType/selectDuration.
  void onDatesChanged() {
    // v600 NEO — garde multi-jours : la date de fin suit la date de début
    // (le lendemain) tant que le propriétaire ne l'a pas choisie.
    if (!isEditMode &&
        selectedServiceType.value == 'pet_sitting' &&
        startDate.value != null &&
        endDate.value == null) {
      endDate.value = startDate.value!.add(const Duration(days: 1));
    }
    // 620 — visite à domicile : souvent un seul jour ; la fin suit le début
    // tant qu'elle n'est pas choisie.
    if (!isEditMode &&
        selectedServiceType.value == 'home_visit' &&
        startDate.value != null &&
        endDate.value == null) {
      endDate.value = startDate.value;
    }
    _recomputeEndForService();
  }

  /// Keeps end-date/time consistent with the service semantics so the owner
  /// doesn't have to input redundant fields. Called whenever service type,
  /// duration, start date or start time changes.
  void _recomputeEndForService() {
    final svc = selectedServiceType.value;
    if (svc == 'dog_walking') {
      // End computed from start + duration. No user input required.
      final s = startDate.value;
      final st = startTime.value;
      final d = selectedDuration.value;
      if (s != null && st != null && d != null && int.tryParse(d) != null) {
        final startDt = DateTime(s.year, s.month, s.day, st.hour, st.minute);
        final endDt = startDt.add(Duration(minutes: int.parse(d)));
        endDate.value = DateTime(endDt.year, endDt.month, endDt.day);
        endTime.value = TimeOfDay(hour: endDt.hour, minute: endDt.minute);
      } else {
        // 661 — promenade « dans la journée » : un seul jour, sans heure.
        endDate.value = s;
        endTime.value = null;
      }
      return;
    }
    if (svc == 'day_care') {
      // Same-day event — align end date with start so the user only picks
      // the end hour. If no start date yet, leave both null.
      if (startDate.value != null) {
        endDate.value = startDate.value;
      }
      return;
    }
    // pet_sitting / unknown → no auto-tuning, user picks both.
  }

  void selectHouseSittingVenue(String? venue) {
    houseSittingVenue.value = venue;
  }

  Future<void> detectLocation() async {
    if (isGettingLocation.value) return;
    isGettingLocation.value = true;
    try {
      final data = await _locationService.getUserLocationWithCity();
      final city = (data?['city'] as String?)?.trim() ?? '';
      final street = (data?['street'] as String?)?.trim() ?? '';
      if (data != null) {
        // Les coordonnées servent au filtre distance même sans nom de ville.
        userLat.value = data['latitude'] as double?;
        userLng.value = data['longitude'] as double?;
      }
      // 619 — « Ma position » = GPS précis : le code postal n'est pas demandé.
      gpsPrecise.value = userLat.value != null && userLng.value != null;
      // 661 — gardée pour la prochaine demande (même ville : aucun geste).
      if (city.isNotEmpty && gpsPrecise.value) {
        rememberCityPosition661(city, userLat.value!, userLng.value!);
        // 663 — « Utiliser ma position » = lieu choisi : affiché « ta position actuelle ».
        _placeTouched663 = true;
        placeSource663.value = 'gps';
        placePostal663.value = ((data?['postalCode'] as String?) ?? '').trim();
      }
      if (city.isNotEmpty) {
        // v610 — « Ma position » = ville validée (posée AVANT le texte, pour
        // que la barre « Il manque » se mette à jour dans la même image).
        markCityPicked610(cityController, city);
        detectedCity.value = city;
        _coordsCity = city.toLowerCase();
        cityController.text = city;
        if (street.isNotEmpty) addressController.text = street;
        CustomSnackbar.showSuccess(
          title: 'location573_title'.tr,
          message: 'location573_found'.tr.replaceAll('{city}', city),
        );
      } else {
        // v573 — Daniel : « la localisation auto marche pas ». Avant, tout
        // échec (GPS coupé, permission, délai, ville introuvable) était muet.
        _showLocationFailure();
      }
    } catch (e) {
      AppLogger.logError('Failed to detect location', error: e);
      _showLocationFailure();
    } finally {
      isGettingLocation.value = false;
    }
  }

  void _showLocationFailure() {
    final String key = switch (_locationService.lastFailure) {
      'service_off' => 'location573_service_off',
      'denied' => 'location573_denied',
      'denied_forever' => 'location573_denied_forever',
      _ => 'location573_not_found',
    };
    CustomSnackbar.showWarning(
      title: 'location573_title'.tr,
      message: key.tr,
    );
  }

  Future<void> pickImages() async {
    try {
      // 657 — même sélecteur ; hors release, le banc peut fournir les images.
      final picked = await pickMultiImageOrBench657(
        BenchPick657.request,
        () => _imagePicker.pickMultiImage(),
      );
      if (picked.isEmpty) return;
      for (final x in picked) {
        if (x.path.isNotEmpty) {
          imageFiles.add(File(x.path));
        }
      }
    } catch (e) {
      AppLogger.logError('Failed to pick images', error: e);
    }
  }

  void removeImageAt(int index) {
    if (index < 0 || index >= imageFiles.length) return;
    imageFiles.removeAt(index);
  }

  bool get isFormComplete {
    return _firstMissingField() == null;
  }

  // ── v565 — aides pour l'écran en étapes (résumé + barre collante) ──────
  /// Premier champ manquant (null = formulaire complet), même règle que
  /// [submit]. Exposé pour la barre collante « Il manque : … ».
  String? get firstMissingField => _firstMissingField();

  /// Libellé lisible du champ manquant (9 langues).
  String missingFieldLabel(String field) => _missingFieldLabel(field);

  /// Étapes complétées : animaux / service / dates / ville. Les détails et
  /// les photos sont facultatifs.
  bool get stepPetsDone =>
      selectedPetIds.isNotEmpty || (usesSpeciesPills && animalTypes.isNotEmpty);
  bool get stepServiceDone {
    final st = selectedServiceType.value;
    if (st == null || st.trim().isEmpty) return false;
    if (st == 'dog_walking') {
      final d = selectedDuration.value;
      if (d == null || d.trim().isEmpty) return false;
    }
    if (st == 'house_sitting') {
      final v = houseSittingVenue.value;
      if (v == null || v.trim().isEmpty) return false;
    }
    if (!serviceLocationDone) return false;
    return true;
  }
  bool get stepDatesDone {
    // 620 — « à prévoir » : l'étape est faite sans date ; « approximative » :
    // les deux dates suffisent.
    // 661 — dates précises : le JOUR suffit (la fin suit le début, l'heure
    // est facultative : « dans la journée »).
    if (isDatesTbd) return true;
    return startDate.value != null && endDate.value != null;
  }
  /// Miroir réactif du champ ville (TextEditingController n'est pas Rx).
  final RxString cityText = ''.obs;
  // v610 — la ville doit être CHOISIE (liste, position, carte), pas tapée.
  bool get stepCityDone =>
      cityText.value.trim().isNotEmpty && cityPickedFromList610(cityController);
  int get requiredStepsDone =>
      (stepPetsDone ? 1 : 0) +
      (stepServiceDone ? 1 : 0) +
      (stepDatesDone ? 1 : 0) +
      (stepCityDone ? 1 : 0);
  static const int requiredStepsTotal = 4;

  /// Libellé du service sélectionné (ou vide).
  String get selectedServiceLabel {
    final st = selectedServiceType.value;
    if (st == null) return '';
    for (final t in serviceTypes) {
      if (t['value'] == st) return t['label'] ?? st;
    }
    return st;
  }

  /// 620 — ligne « Dates » du récapitulatif selon le mode.
  String get datesSummaryLabel {
    if (isDatesTbd) return 'dates620_summary_tbd'.tr;
    if (!stepDatesDone) return '';
    // 663 — promenade : le créneau exact (« Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h »).
    if (isWalkSlot663) return slotSummary663();
    if (isDatesApprox) {
      return 'dates620_summary_approx'.tr
          .replaceAll('@a', formattedStartDate)
          .replaceAll('@b', formattedEndDate);
    }
    // 677 — comme le reste de l'app : « dim. 3 janv. → mar. 5 janv. », l'année seulement si ce n'est pas celle en cours ;
    // les heures, si elles sont précisées, après : « … · 8 h → 18 h ».
    final DateTime s = startDate.value!;
    final DateTime e = endDate.value ?? s;
    String days;
    try {
      days = dateRange651(serviceDay: ServiceDay650.format(s), endDay: ServiceDay650.format(e), weekday: true);
    } catch (_) {
      // Mois de la langue pas encore chargés : l'écriture chiffrée de [_formatDate].
      days = noBreak663(s == e ? formattedStartDate : '$formattedStartDate → $formattedEndDate');
    }
    final String from = formattedStartTime, to = formattedEndTime;
    final String hours = from.isEmpty || to.isEmpty || from == to ? '$from${from == to ? '' : to}' : '$from → $to';
    return <String>[days, noBreak663(hours)].where((String x) => x.isNotEmpty).join(' · ');
  }

  /// Noms des animaux sélectionnés (résumé).
  String get selectedPetNames => myPets
      .where((p) => selectedPetIds.contains(p.id))
      .map((p) => p.petName)
      .where((n) => n.trim().isNotEmpty)
      .join(', ');

  /// v22.1 — Bug 13c : retourne le NOM du premier champ manquant pour
  /// pouvoir afficher un message clair au user au lieu du générique
  /// "Veuillez remplir les champs requis". Returns null si tout est OK.
  String? _firstMissingField() {
    final all = missingAll661;
    return all.isEmpty ? null : all.first;
  }

  /// 661 (B) — TOUS les oublis, dans l'ordre de l'écran (animal, service,
  /// jour, prix, ville) : un appui sur « Publier » les marque d'un coup, la
  /// barre du bas les annonce (« Encore 2 choses : le jour, le prix »).
  /// Codes inchangés depuis v22.1 (les écrans et les tests les lisent).
  List<String> get missingAll661 {
    final out = <String>[];
    // Lectures réactives (barre collante, Obx).
    cityText.value;
    postalText.value;
    budgetText.value;
    if (selectedPetIds.isEmpty) {
      // v600 NEO — sans fiche animal, l'espèce suffit ; avec des fiches, on
      // en coche au moins une.
      if (!usesSpeciesPills) {
        out.add('pet');
      } else if (animalTypes.isEmpty) {
        out.add('species');
      }
    }
    final st = selectedServiceType.value;
    if (st == null || st.trim().isEmpty) {
      out.add('serviceType');
    } else {
      if (st == 'dog_walking') {
        final d = selectedDuration.value;
        if (d == null || d.trim().isEmpty) out.add('duration');
      }
      if (st == 'house_sitting') {
        final venue = houseSittingVenue.value;
        if (venue == null || venue.trim().isEmpty) out.add('venue');
      }
      if (!serviceLocationDone) {
        out.add(serviceLocation.value == 'meeting_point' ? 'meetingPoint' : 'serviceLocation');
      }
    }
    // 620 — « dates à prévoir » : aucune date exigée ; « approximative » :
    // les deux dates. 661 — dates précises : le jour seul (heure facultative).
    if (!isDatesTbd) {
      if (startDate.value == null) {
        // 613 §9 (ZOE) — « la date de la promenade » pour une promenade.
        out.add(st == 'dog_walking' ? 'walkDate' : 'startDate');
      } else if (endDate.value == null) {
        out.add('endDate');
      }
    }
    // 663 — promenade : l'heure de départ est demandée (Daniel, 12/12 : « fais sélectionner une heure »),
    // et un départ déjà passé ne part pas.
    if (isWalkSlot663 && startDate.value != null) {
      walkStart663.value;
      if (walkStartAt663 == null) {
        out.add('walkTime');
      } else if (walkStartPast663) {
        out.add('walkPast');
      }
    }
    if (priceIsRequired661 && budgetAmount == null) out.add('price');
    final city = cityController.text.trim();
    if (city.isEmpty) {
      out.add('city');
    } else if (!cityPickedFromList610(cityController)) {
      // v610 (Daniel, 04/10 : « on peut écrire n'importe quoi ») — texte tapé
      // sans choisir une ville de la liste : refusé.
      out.add('cityPick');
    } else if (needsPostal && !isPostalCodeValid2310(postalCodeController.text)) {
      // 619 — sans GPS précis, le code postal place la demande dans le quartier.
      out.add('postal');
    }
    return out;
  }

  /// 661 — mot court d'un oubli (« le jour », « le prix »…), pour la barre.
  String missingWhat661(String field) {
    switch (field) {
      case 'pet':
      case 'species':
        return 'dem661_what_animal'.tr;
      case 'serviceType':
      case 'duration':
      case 'venue':
      case 'serviceLocation':
        return 'dem661_what_service'.tr;
      case 'meetingPoint':
        return 'dem661_what_meeting'.tr;
      case 'startDate':
      case 'walkDate':
      case 'startTime':
      case 'endTime':
      case 'dateMode':
        return 'dem661_what_day'.tr;
      case 'endDate':
        return 'dem661_what_end'.tr;
      case 'walkTime':
        return 'form663_what_time'.tr; // 663
      case 'walkPast':
        return 'form663_what_past'.tr; // 663
      case 'price':
        return 'dem661_what_price'.tr;
      case 'postal':
        // 661 — ville connue mais sans position : on dit QUOI faire (un appui
        // sur « Utiliser ma position »), plus « la ville » (déjà remplie).
        return 'fix661_what_position'.tr;
      default:
        return 'dem661_what_place'.tr;
    }
  }

  /// 661 — « Encore 1 chose : le jour » / « Encore 2 choses : le jour, le
  /// prix » ; '' si rien ne manque. Les doublons de mot sont fusionnés.
  String get missingHint661 {
    final words = <String>[];
    for (final f in missingAll661) {
      final w = missingWhat661(f);
      if (!words.contains(w)) words.add(w);
    }
    if (words.isEmpty) return '';
    if (words.length == 1) return 'dem661_left_one'.tr.replaceAll('{what}', words.first);
    return 'dem661_left_n'
        .tr
        .replaceAll('{n}', '${words.length}')
        .replaceAll('{what}', words.join(', '));
  }

  String _missingFieldLabel(String field) {
    switch (field) {
      case 'pet':
        return 'publish_request_pet_required'.tr;
      case 'species':
        return 'neo600_species_required'.tr;
      case 'startDate':
        return 'publish_request_start_date_required'.tr;
      case 'walkDate':
        return 'zoe613_walk_date_required'.tr;
      case 'endDate':
        return 'publish_request_end_date_required'.tr;
      case 'startTime':
        return 'publish_request_start_time_required'.tr;
      case 'endTime':
        return 'publish_request_end_time_required'.tr;
      case 'serviceType':
        return 'publish_request_service_required'.tr;
      case 'duration':
        return 'publish_request_duration_required'.tr;
      case 'venue':
        return 'publish_request_venue_required'.tr;
      case 'serviceLocation':
        return 'svc587_required'.tr;
      case 'meetingPoint':
        return 'svc587_meeting_required'.tr;
      case 'city':
        return 'publish_request_city_required'.tr;
      case 'cityPick':
        return 'city610_missing_label'.tr;
      case 'postal':
        return 'fix661_position_required'.tr; // 619 → 661 : quoi faire, en un appui
      case 'dateMode':
        return 'dates620_mode_required'.tr; // 620
      case 'price':
        return 'dem661_price_required'.tr; // 661
      case 'walkTime':
        return 'form663_time_required'.tr; // 663
      case 'walkPast':
        return 'form663_past_title'.tr; // 663
      default:
        return 'publish_request_fill_required'.tr;
    }
  }

  void markMissing675() {
    final missing = firstMissingField;
    // v21 — flag the pet selector specifically if it's the missing field,
    // so the user sees a red border instead of just a generic snackbar.
    if (missing == 'pet' || missing == 'species') petSelectionError.value = true;
    // 663 — départ passé : la correction s'affiche dans le bloc « Heure de départ ».
    if (missingAll661.contains('walkPast')) pastError663.value = true;
    // 661 (B) — TOUS les oublis d'un coup (comme le 652) : chaque bloc
    // concerné se marque, les blocs repliés qui en cachent un s'ouvrent, et
    // le message les nomme tous (« Encore 2 choses : le jour, le prix »).
    triedSubmit661.value = true;
    final all = missingAll661;
    if (all.contains('meetingPoint')) placeOpen661.value = true;
    if (all.any((f) => f == 'city' || f == 'cityPick' || f == 'postal')) {
      cityOpen661.value = true;
    }
  }

  Future<void> submit() async {
    if (isSubmitting.value) return;
    // 663 — la position du moment est peut-être encore en route : on l'attend (8 s au plus) pour ne pas
    // publier sur la ville du profil quand le téléphone est ailleurs.
    if (!isEditMode && locating663.value) {
      isSubmitting.value = true;
      try {
        await awaitLocate663();
      } finally {
        isSubmitting.value = false;
      }
    }
    // 663 — « Dès que possible » / « Dans 30 min » : recalculés à l'heure de l'envoi.
    if (isWalkSlot663) _applyRelative663();
    final isValid = formKey.currentState?.validate() ?? false;
    final missing = _firstMissingField();
    if (!isValid || missing != null) {
      markMissing675();
      // Pas de bandeau par-dessus l'écran (il cachait le bloc de l'animal) :
      // la barre du bas passe en rouge et nomme tous les oublis, chaque bloc
      // oublié est encadré en rouge, l'écran défile jusqu'au premier.
      // Seul un champ du formulaire refusé (sans oubli nommé) garde le
      // message d'avant.
      if (missing == null) {
        CustomSnackbar.showWarning(
          title: 'dem661_missing_title'.tr,
          message: 'publish_request_fill_required'.tr,
        );
      }
      return;
    }

    final notes = notesController.text.trim();
    // Localized default body — was 'Reservation request' in English only.
    final body = notes.isEmpty ? 'post_card_reservation_request'.tr : notes;
    final city = cityController.text.trim();
    final petIdsList = selectedPetIds.toList();

    // Combine selected date + time into full DateTime values
    DateTime combine(DateTime date, TimeOfDay time) {
      return DateTime(date.year, date.month, date.day, time.hour, time.minute);
    }

    // 620 — « à prévoir » : aucune date ne part ; « approximative » : les deux
    // dates avec les heures par défaut si elles manquent.
    // 661 (B) — dates précises SANS heure : « dans la journée ». La demande
    // part en « jour seul » (minuit UTC + jours locaux + dayOnly), la forme
    // que le serveur et toutes les apps savent déjà lire depuis le 650 : le
    // blocage « demande passée » lit alors la fin du jour, jamais minuit.
    final bool dayOnly661 = !isDatesTbd && !isDatesApprox && anytime661;
    DateTime? start;
    DateTime? end;
    if (isDatesTbd) {
      start = null;
      end = null;
    } else if (dayOnly661) {
      final s0 = startDate.value!;
      final e0 = endDate.value ?? s0;
      start = DateTime.utc(s0.year, s0.month, s0.day);
      end = DateTime.utc(e0.year, e0.month, e0.day);
      if (end.isBefore(start)) end = start;
    } else {
      start = combine(startDate.value!,
          startTime.value ?? const TimeOfDay(hour: kDefaultStartHour600, minute: 0));
      end = combine(endDate.value ?? startDate.value!,
          endTime.value ?? const TimeOfDay(hour: kDefaultEndHour600, minute: 0));
      // Heure de début seule, après 20 h le même jour : la fin ne passe
      // jamais avant le début (le serveur refuserait la demande).
      if (!end.isAfter(start)) end = start;
    }
    final String dateModeWire = dateMode620Wire(dateMode.value);
    final int? visitsToSend = isHomeVisit ? visitsPerDay.value : null;
    final int? visitMinutesToSend = isHomeVisit ? targetProvider?.visitDurationMinutes : null;

    final services = <String>[
      if (selectedServiceType.value != null &&
          selectedServiceType.value!.isNotEmpty)
        selectedServiceType.value!,
    ];
    final venue = selectedServiceType.value == 'house_sitting'
        ? houseSittingVenue.value
        : null;

    // v435 — Daniel : "Lieu de garde" choisi par l'owner pour garderie /
    // pet-sitting (at_owner / at_sitter / both). Avant, la valeur était
    // sélectionnée dans le formulaire mais JAMAIS envoyée → l'annonce
    // n'affichait jamais le lieu de garde. On le transmet désormais.
    final svcLocation = serviceLocationToSend;
    // v587 (point 8) — adresse du point de rendez-vous (promenade seulement).
    final meetingPoint = svcLocation == 'meeting_point'
        ? meetingPointText.value.trim()
        : null;

    // v575 — audit P1-7 : la durée de promenade choisie ici n'était JAMAIS
    // envoyée — l'annonce ne portait que start/end, et le prestataire la
    // devinait (mal). On la transmet, normalisée aux bornes du serveur.
    final walkMinutes = selectedServiceType.value == 'dog_walking'
        ? roundToWalkDuration(int.tryParse(selectedDuration.value ?? ''))
        : null;

    // v600 NEO — sans fiche animal : espèce(s) + nombre partent avec la
    // demande (mêmes champs que le site). Avec des fiches cochées, le serveur
    // lit les animaux dans petIds comme avant.
    final List<String> speciesToSend =
        petIdsList.isEmpty ? animalTypes.toList() : const <String>[];
    final int? countToSend = petIdsList.isEmpty ? animalCount.value : null;

    isSubmitting.value = true;
    try {
      if (isEditMode) {
        // v441 — mode « Modifier » : on met à jour l'annonce existante via
        // PUT /posts/:id (le backend refuse si la réservation est déjà payée).
        // Les photos ne sont pas ré-uploadées ici (l'UI masque la section
        // photos en édition) ; tous les autres champs du formulaire sont
        // persistés. Le lieu de garde city/lat/lng est ré-envoyé en bloc.
        final location = <String, dynamic>{
          'city': city,
          if (userLat.value != null) 'lat': userLat.value,
          if (userLng.value != null) 'lng': userLng.value,
        };
        final Map<String, dynamic> res667 = await _postRepository.updatePost(
          editPostId,
          body: body,
          startDate: start,
          endDate: end,
          dateMode: dateModeWire,
          visitsPerDay: visitsToSend,
          visitDurationMinutes: visitMinutesToSend,
          serviceTypes: services,
          petIds: petIdsList,
          location: location,
          notes: notes,
          houseSittingVenue: venue,
          serviceLocation: svcLocation,
          meetingPoint: meetingPoint,
          showAnimalCharacter: showAnimalCharacter.value,
          walkDurationMinutes: walkMinutes,
          dayOnly: isDatesTbd ? null : dayOnly661, // 661 — « dans la journée »
          // v587 — 0 = budget effacé.
          budget: budgetAmount ?? 0,
          budgetCurrency: budgetCurrency,
          // 1011 — en modification tout part : '' efface un horaire.
          timeFrom: timeFromWire,
          timeTo: timeToWire,
          ownerNoCar: ownerNoCar.value,
          foodProvided: foodProvidedWire, // 639 — seulement si touché
          animalTypes: speciesToSend,
          // 667 — le nombre suit les fiches cochées (une demande née « 2 chiens »
          // sans fiche gardait 2 après le choix d'un seul animal).
          animalCount: countToSend ?? petIdsList.length,
        );

        // v449 — Daniel : « modifier l'annonce MÊME les photos ». Si l'owner a
        // ajouté de nouvelles photos en édition, on les envoie (elles s'ajoutent
        // aux existantes). Best-effort : un échec photo ne casse pas la MAJ des
        // autres champs déjà enregistrés.
        if (imageFiles.isNotEmpty) {
          try {
            await _postRepository.addPostMedia(editPostId, imageFiles.toList());
          } catch (e) {
            AppLogger.logError('addPostMedia (edit) failed', error: e);
          }
        }

        unawaited(_refreshFeedsAfterPublish()); // 668 — jamais attendu : une liste muette retenait l'écran ~35 s
        await acknowledgeDates667(res667); // 667 — nouveau compte, nouveau prix : lus avant de continuer

        CustomSnackbar.showSuccess(
          title: 'common_success'.tr,
          message: <String>['edit_post_saved'.tr, datesNotice667(res667)].where((String x) => x.isNotEmpty).join(' '),
        );
        Get.back();
        return;
      }

      // 613 §9 (ZOE) — « Envoyée à N promeneurs / gardiens » : N = nombre
      // RÉEL de prestataires prévenus, renvoyé par le serveur (`notified`).
      // Plus jamais l'offre de la ville (/supply/city) : une demande déjà
      // envoyée le même jour ne prévient personne (anti-doublon), le texte le
      // dit honnêtement. Promenade → promeneurs, garde → gardiens.
      final String sentRole613 =
          selectedServiceType.value == 'dog_walking' ? 'walker' : 'sitter';
      Map<String, dynamic> created;
      if (imageFiles.isEmpty) {
        // v565 — lat/lng (détection GPS ou carte) envoyés avec la ville :
        // le serveur en a besoin pour prévenir les prestataires PROCHES
        // (repli sur la ville seule sinon).
        created = await _ownerRepository.createReservationRequest(
          body: body,
          startDate: start,
          endDate: end,
          dateMode: dateModeWire,
          visitsPerDay: visitsToSend,
          visitDurationMinutes: visitMinutesToSend,
          targetProvider: targetProvider?.wire,
          serviceTypes: services,
          petIds: petIdsList,
          city: city,
          lat: userLat.value,
          lng: userLng.value,
          placeId: cityPlaceIdOf610(cityController),
          // 619 — sans GPS précis : code postal + pays → position du quartier.
          postalCode: needsPostal ? cleanPostalCode2310(postalCodeController.text) : null,
          country: needsPostal ? ownerCountry : null,
          notes: notes,
          houseSittingVenue: venue,
          serviceLocation: svcLocation,
          meetingPoint: meetingPoint,
          showAnimalCharacter: showAnimalCharacter.value,
          walkDurationMinutes: walkMinutes,
          budget: budgetAmount,
          budgetCurrency: budgetCurrency,
          timeFrom: timeFromWire, // 1011
          timeTo: timeToWire, // 1011
          ownerNoCar: ownerNoCar.value, // 1011
          foodProvided: foodProvidedWire, // 639 — seulement si touché
          dayOnly: dayOnly661, // 661
          animalTypes: speciesToSend,
          animalCount: countToSend,
        );
      } else {
        created = await _ownerRepository.createReservationRequestWithMedia(
          body: body,
          startDate: start,
          endDate: end,
          dateMode: dateModeWire,
          visitsPerDay: visitsToSend,
          visitDurationMinutes: visitMinutesToSend,
          targetProvider: targetProvider?.wire,
          serviceTypes: services,
          petIds: petIdsList,
          city: city,
          lat: userLat.value,
          lng: userLng.value,
          placeId: cityPlaceIdOf610(cityController),
          // 619 — sans GPS précis : code postal + pays → position du quartier.
          postalCode: needsPostal ? cleanPostalCode2310(postalCodeController.text) : null,
          country: needsPostal ? ownerCountry : null,
          notes: notes,
          houseSittingVenue: venue,
          serviceLocation: svcLocation,
          meetingPoint: meetingPoint,
          showAnimalCharacter: showAnimalCharacter.value,
          walkDurationMinutes: walkMinutes,
          budget: budgetAmount,
          budgetCurrency: budgetCurrency,
          timeFrom: timeFromWire, // 1011
          timeTo: timeToWire, // 1011
          ownerNoCar: ownerNoCar.value, // 1011
          foodProvided: foodProvidedWire, // 639 — seulement si touché
          dayOnly: dayOnly661, // 661
          imageFiles: imageFiles.toList(),
          animalTypes: speciesToSend,
          animalCount: countToSend,
        );
      }

      // v600 NEO — la demande est partie : plus de brouillon.
      _draftReady = false;
      clearPublishDraft600();
      // 636 — événement Meta personnalisé `demande_publiee` (pub optimisée sur
      // les propriétaires qui publient). Non bloquant, sans donnée personnelle.
      unawaited(
        MetaEvents636.instance.logDemandePubliee(
          requestId: createdPostId617(created),
          serviceType: selectedServiceType.value,
          city: city,
          country: ownerCountry,
          budget: budgetAmount,
          currency: budgetCurrency,
          notified: notifiedCount636(created),
        ),
      );

      // Session v15 — refresh the feeds BEFORE popping the screen so the user
      // lands back on "Mes publications" with the freshly-published request
      // already visible. Used to require a full logout/login to show up.
      unawaited(_refreshFeedsAfterPublish()); // 668 — jamais attendu : une liste muette retenait l'écran ~35 s

      // 661 (B, décision de Daniel du 10/12) — plus d'écran « Demande
      // publiée » : retour DIRECT à l'accueil, dont la carte principale
      // (« Ta demande est en ligne · N gardiens prévenus ») est mise à jour
      // tout de suite avec le chiffre RÉEL du serveur ; un court message
      // « Demande publiée » ; la question des notifications est reposée par
      // le rappel de l'accueil ; téléphone et adresse sont proposés APRÈS,
      // sans bloquer.
      final bool nobody617 = nobodyNotified617(created);
      if (direct661) {
        markPublishedForHome661(created,
            walking: selectedServiceType.value == 'dog_walking');
        NotifNudge654.forceNextOwner661 = true;
        // 668 (accord de Daniel du 18/12) — les gardiens ou promeneurs les
        // plus proches, réservables tout de suite. SEULEMENT s'il y a quelqu'un
        // (4 s au plus) : sinon retour direct à l'accueil (661, Daniel 10/12).
        // L'accueil est déjà à jour dessous ; téléphone et adresse sont
        // proposés APRÈS cet écran.
        final NearRequest668? near668 =
            Near668.connected && publishedScreenEnabled649() ? _near668(created) : null;
        final List<NearProvider668> found668 = near668 == null
            ? const <NearProvider668>[]
            : await loadNear668(near668)
                .timeout(const Duration(seconds: 4), onTimeout: () => const <NearProvider668>[]);
        if (near668 != null && found668.isNotEmpty) {
          final Published649 done668 = Published649(
            postId: createdPostId617(created),
            notified: notifiedCount636(created),
            service: selectedServiceType.value ?? '',
            accountCreated: false,
            priceFixed: budgetAmount != null,
            near: near668.withFound(found668),
          );
          Get.back(result: kPublishedResult600);
          unawaited(() async {
            await Get.to<void>(() => Published649Screen(done: done668));
            await contactAfterPublish661();
          }());
          return;
        }
        CustomSnackbar.showSuccess(
          title: 'dem661_done_title'.tr,
          message: notifiedLine649(notifiedCount636(created), selectedServiceType.value ?? ''),
        );
        Get.back(result: kPublishedResult600);
        unawaited(contactAfterPublish661());
        return;
      }
      // Avant 661 (coupe-circuit DEM661_DIRECT=false) : écran « Demande
      // publiée » (649) ou message + partage (617).
      final bool doneScreen649 = publishedScreenEnabled649() &&
          (!nobody617 || doneScreenWhenNobody652);
      if (!doneScreen649) {
        CustomSnackbar.showSuccess(
          title: 'common_success'.tr,
          message: publishedMessage613(created, sentRole613),
        );
      }
      // v600 NEO — l'accueil lit ce résultat pour rester sur « Mes demandes ».
      Get.back(result: kPublishedResult600);
      // 617 (§D.2) — personne prévenu : on le dit et on propose de partager.
      if (nobody617 && !doneScreen649) {
        unawaited(showNobodyNearby617(createdPostId617(created)));
      } else if (doneScreen649) {
        unawaited(Get.to<void>(() => Published649Screen(
              done: Published649(
                postId: createdPostId617(created),
                notified: notifiedCount636(created),
                service: selectedServiceType.value ?? '',
                accountCreated: false,
                priceFixed: budgetAmount != null,
                near: _near668(created),
              ),
            )));
      }
    } on ApiException catch (error) {
      final code663 = serverCode663(error.details);
      // 663 — renvoi après une coupure : le serveur dit « déjà publiée » (anti-doublon 1617) → elle est en
      // ligne, pas de deuxième annonce, retour à l'accueil.
      if (!isEditMode && netUncertain663 && error.statusCode == 409 && code663 == 'DUPLICATE_REQUEST') {
        netUncertain663 = false;
        _draftReady = false;
        clearPublishDraft600();
        CustomSnackbar.showSuccess(title: 'dem661_done_title'.tr, message: 'form663_already_online'.tr);
        Get.back(result: kPublishedResult600);
        return;
      }
      // 663 — départ refusé par le serveur (déjà passé) : saisie gardée, correction proposée.
      if (code663 == 'START_IN_PAST') pastError663.value = true;
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        // 667 — déjà payée : la phrase simple, jamais l'anglais du serveur.
        message: postLockedText667(error).isNotEmpty
            ? postLockedText667(error)
            : (error.message.isNotEmpty ? error.message : 'publish_request_error'.tr),
      );
    } on ApiTimeoutException {
      // 663 — la demande est peut-être arrivée : au renvoi, le serveur le dira (409) au lieu d'en créer une 2e.
      if (!isEditMode) netUncertain663 = true;
      CustomSnackbar.showError(title: 'common_error'.tr, message: 'form663_net_uncertain'.tr);
    } on NetworkUnreachableException {
      if (!isEditMode) netUncertain663 = true;
      CustomSnackbar.showError(title: 'common_error'.tr, message: 'form663_net_uncertain'.tr);
    } catch (error) {
      AppLogger.logError('publish request failed', error: error);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'publish_request_error'.tr,
      );
    } finally {
      isSubmitting.value = false;
    }
  }

  /// 668 — la demande publiée, prête pour « Réserver » : son lieu (réponse du
  /// serveur, sinon celui du formulaire), ses dates, ses animaux. Null sans
  /// aucun lieu : l'écran d'avant.
  NearRequest668? _near668(Map<String, dynamic> created) {
    final Object? post = created['post'];
    final Object? loc = post is Map ? post['location'] : null;
    double? n(Object? v) => v is num ? v.toDouble() : null;
    final double? lat = loc is Map ? n(loc['lat']) : null;
    final double? lng = loc is Map ? n(loc['lng']) : null;
    final bool server = lat != null && lng != null;
    final double? useLat = server ? lat : userLat.value;
    final double? useLng = server ? lng : userLng.value;
    if (useLat == null || useLng == null) return null;
    return NearRequest668(
      postId: createdPostId617(created),
      lat: useLat,
      lng: useLng,
      wish: DirectWish668(
        service: selectedServiceType.value ?? '',
        startDate: isDatesTbd ? null : startDate.value,
        endDate: isDatesTbd ? null : endDate.value,
        startTime: isDatesTbd ? null : startTime.value,
        endTime: isDatesTbd ? null : endTime.value,
        walkMinutes: int.tryParse(selectedDuration.value ?? ''),
        petIds: selectedPetIds.toList(),
        notes: notesController.text,
      ),
    );
  }

  /// 652 — coupe-circuit de compilation : `--dart-define=DONE_ZERO_652=false`
  /// rend le comportement d'avant (0 prévenu → feuille « partager »).
  static const bool doneScreenWhenNobody652 =
      bool.fromEnvironment('DONE_ZERO_652', defaultValue: true);

  /// 661 (B) — coupe-circuit de compilation : `--dart-define=DEM661_DIRECT=false`
  /// rend l'écran « Demande publiée » d'avant. Forçable en test.
  static bool direct661 = const bool.fromEnvironment('DEM661_DIRECT', defaultValue: true);

  /// 661 (B) — l'accueil montre la demande tout juste publiée SANS attendre
  /// GET /posts/my : elle entre dans la liste des demandes connues avec le
  /// nombre de prévenus renvoyé par le serveur (jamais un chiffre inventé ;
  /// absent = rien d'affiché), puis la vraie liste est relue par l'accueil.
  static void markPublishedForHome661(Map<String, dynamic> created, {required bool walking}) {
    final id = createdPostId617(created);
    if (id.isEmpty) return;
    final n = notifiedCount636(created);
    ownerReach655[id] = OwnerReach655(
      postId: id,
      notified: n,
      candidates: 0,
      pending: 0,
      walking: walking,
    );
    final prev = ownerReachSummary655.value;
    if (prev != null) {
      // Résumé du serveur déjà là : une demande ouverte de plus ; les
      // prévenus ne sont pas additionnés (le serveur les compte sans double),
      // on garde le plus grand des deux chiffres réels.
      ownerReachSummary655.value = OwnerReachSummary655(
        requests: prev.requests + 1,
        notified: (n != null && n > prev.notified) ? n : prev.notified,
        candidates: prev.candidates,
        pending: prev.pending,
        latestPostId: id,
      );
    } else if (n != null) {
      ownerReachSummary655.value = OwnerReachSummary655(
        requests: 1,
        notified: n,
        candidates: 0,
        pending: 0,
        latestPostId: id,
      );
    }
    ownerReachLoaded655.value = true;
  }

  /// 661 (B) — remplaçable en test : propose téléphone + adresse après la
  /// publication (jamais bloquant).
  static Future<void> Function() contactAfterPublish661 = () async {
    await Future<void>.delayed(const Duration(milliseconds: 900));
    final ctx = Get.context;
    if (ctx == null || !ctx.mounted) return;
    await contactAfterPublishOwner661(ctx);
  };

  /// v600 NEO — valeur rendue par `Get.back` après une publication réussie.
  static const String kPublishedResult600 = 'published600';

  /// 649 — l'écran « Demande publiée » suit la publication dans l'app réelle
  /// (service de notifications présent). Forçable en test.
  static bool? publishedScreenOverride649;
  static bool publishedScreenEnabled649() =>
      publishedScreenOverride649 ?? Get.isRegistered<PushNotificationService>();

  /// v600 NEO — nombre de prestataires prévenus si le serveur le renvoie
  /// (`notified`, `notifiedCount`, ou dans `post`) ; null sinon.
  /// 613 §9 (ZOE) — texte de confirmation après « Publier » :
  ///   · N > 0 prévenus → « Envoyée à N promeneurs » / « … gardiens » ;
  ///   · 0 (déjà prévenus pour la même demande) ou serveur muet → « Ta
  ///     demande est publiée : les prestataires proches la verront. »
  /// Jamais un chiffre que le serveur n'a pas donné.
  static String publishedMessage613(Map<String, dynamic> res, String role) {
    final n = notifiedCountFromResponse(res);
    if (n != null && n > 0) {
      // 617 (BOB, §D.1) — « N gardiens à moins de X km ont été prévenus ; en
      // général ils répondent dans la journée ». X = rayon RÉEL d'alerte
      // renvoyé par le serveur (`alertRadiusKm`, 100 km), jamais écrit en dur.
      // 657 (raccord 5) — « 100 km » → « 62 mi » pour un compte US
      // (affichage seul : le rayon du serveur n'est pas modifié).
      return Units657.text((role == 'walker' ? 'bob617_sent_walkers' : 'bob617_sent_sitters')
          .tr
          .replaceAll('{n}', '$n')
          .replaceAll('{km}', '${alertRadiusKmFromResponse(res)}'));
    }
    return 'zoe613_published_no_count'.tr;
  }

  /// 617 — rayon d'alerte renvoyé par le serveur (`alertRadiusKm`), 100 sinon
  /// (valeur du serveur `requestAlert612.ALERT_RADIUS_KM` au 16/10/2026).
  static int alertRadiusKmFromResponse(Map<String, dynamic> res) {
    final v = res['alertRadiusKm'];
    if (v is num && v > 0) return v.round();
    return 100;
  }

  /// 617 (§D.2) — vrai quand le serveur a RÉPONDU « 0 prévenu » (clé
  /// présente, valeur 0) : personne près de chez le propriétaire. Un serveur
  /// muet (clé absente) ne vaut pas zéro.
  /// 636 — nombre de prestataires prévenus renvoyé par le serveur (`null` si
  /// absent), même lecture que [nobodyNotified617].
  static int? notifiedCount636(Map<String, dynamic> res) {
    Object? v = res['notified'] ?? res['notifiedCount'];
    if (v == null && res['post'] is Map) {
      final post = res['post'] as Map;
      v = post['notified'] ?? post['notifiedCount'];
    }
    return v is num ? v.toInt() : null;
  }

  static bool nobodyNotified617(Map<String, dynamic> res) {
    Object? v = res['notified'] ?? res['notifiedCount'];
    if (v == null && res['post'] is Map) {
      final post = res['post'] as Map;
      v = post['notified'] ?? post['notifiedCount'];
    }
    return v is num && v <= 0;
  }

  /// 617 — id de la demande créée, pour le lien public à partager.
  static String createdPostId617(Map<String, dynamic> res) {
    final post = res['post'];
    if (post is Map) {
      final id = (post['id'] ?? post['_id'] ?? '').toString();
      if (id.isNotEmpty) return id;
    }
    return (res['id'] ?? res['_id'] ?? '').toString();
  }

  /// 617 (§D.2) — N = 0 : on le dit tout de suite et on propose de partager
  /// l'annonce (feuille de partage du téléphone, lien public hopetsit.com).
  Future<void> showNobodyNearby617(String postId) async {
    final link = postId.isEmpty
        ? 'https://hopetsit.com'
        : 'https://hopetsit.com/post/$postId';
    await Get.dialog<void>(
      AppDialogCard(
        title: 'bob617_sent_none_title'.tr,
        message: 'bob617_sent_none'.tr,
        icon: Icons.campaign_rounded,
        actions: <Widget>[
          AppDialogPrimaryButton(
            key: const ValueKey<String>('bob617_share'),
            label: 'bob617_share'.tr,
            onTap: () async {
              Get.back<void>();
              try {
                await SharePlus.instance.share(ShareParams(
                  text: 'bob617_share_text'.tr.replaceAll('{link}', link),
                ));
              } catch (e) {
                AppLogger.logError('share request failed', error: e);
              }
            },
          ),
          AppDialogSecondaryButton(
            label: 'bob617_later'.tr,
            onTap: () => Get.back<void>(),
          ),
        ],
      ),
      barrierDismissible: true,
    );
  }

  static int? notifiedCountFromResponse(Map<String, dynamic> res) {
    int? pick(Object? v) => v is num && v > 0 ? v.toInt() : null;
    final direct = pick(res['notified']) ?? pick(res['notifiedCount']);
    if (direct != null) return direct;
    final post = res['post'];
    if (post is Map) {
      return pick(post['notified']) ?? pick(post['notifiedCount']);
    }
    return null;
  }

  /// Re-fetches the feeds that depend on the list of reservation posts so a
  /// freshly-published request appears without requiring a logout/login.
  ///   • PostsController — drives "Mes publications" on the owner home.
  ///   • HomeController  — sitters/walkers listing (some UIs surface the
  ///     user's own post count in a header).
  Future<void> _refreshFeedsAfterPublish() async {
    try {
      if (Get.isRegistered<PostsController>()) {
        final pc = Get.find<PostsController>();
        // Use whichever "refresh" API the controller exposes.
        try {
          await pc.refreshPosts();
        } catch (e, st) {
          AppLog655.warn('LOAD_FAILED', screen: 'publish_reservation_request_controller', error: e, stack: st);
          await pc.loadPostsWithoutMedia();
          await pc.loadMediaPosts();
        }
      }
      if (Get.isRegistered<HomeController>()) {
        final hc = Get.find<HomeController>();
        try {
          await hc.reloadNearby664(); // 664 — avant : la liste de TOUS les gardiens (Paris vu depuis l'Espagne)
        } catch (e, st) {
          AppLog655.warn('LOAD_FAILED', screen: 'publish_reservation_request_controller', error: e, stack: st);
          /* ignore — best effort */
        }
      }
    } catch (e) {
      AppLogger.logError('refresh feeds after publish failed', error: e);
    }
  }
}

// ── 661 (ZOE, phase 3 n°2) — position déjà connue d'une ville ───────────────
/// Clé du stockage local : dernière position « Utiliser ma position » de la
/// page de publication, avec sa ville.
const String kPublishPosKey661 = 'dem661_last_position';

String _normCity661(String s) => s.trim().toLowerCase();

double? _num661(Object? v) => v is num ? v.toDouble() : double.tryParse('${v ?? ''}');

({double lat, double lng})? _valid661(double? lat, double? lng) {
  if (lat == null || lng == null) return null;
  if (lat == 0 && lng == 0) return null; // « 0,0 » = pas de position
  if (lat.abs() > 90 || lng.abs() > 180) return null;
  return (lat: lat, lng: lng);
}

/// Position déjà connue pour [city], sinon null. Lue, dans l'ordre :
/// 1. le profil local (`location.lat/lng`, `location.coordinates` = [lng, lat]
///    ou `latitude/longitude`), seulement si la ville du profil est [city] ;
/// 2. le dernier « Utiliser ma position » de la publication, pour [city].
/// Jamais la position d'une AUTRE ville. Pure (stockage injectable), testée.
({double lat, double lng})? knownCityPosition661(String city, {GetStorage? storage}) {
  final want = _normCity661(city);
  if (want.isEmpty) return null;
  try {
    final box = storage ?? GetStorage();
    final p = box.read(StorageKeys.userProfile);
    if (p is Map) {
      final loc = p['location'];
      final locCity = loc is Map ? _normCity661('${loc['city'] ?? ''}') : '';
      final flatCity = _normCity661('${p['city'] ?? ''}');
      final sameCity = locCity.isNotEmpty ? locCity == want : flatCity == want;
      if (sameCity) {
        ({double lat, double lng})? pos;
        if (loc is Map) {
          pos = _valid661(_num661(loc['lat']), _num661(loc['lng']));
          final c = loc['coordinates'];
          if (pos == null && c is List && c.length >= 2) {
            pos = _valid661(_num661(c[1]), _num661(c[0]));
          }
        }
        pos ??= _valid661(_num661(p['latitude']), _num661(p['longitude']));
        if (pos != null) return pos;
      }
    }
    final last = box.read(kPublishPosKey661);
    if (last is Map && _normCity661('${last['city'] ?? ''}') == want) {
      return _valid661(_num661(last['lat']), _num661(last['lng']));
    }
  } catch (_) {/* stockage illisible : la personne choisit sa position */}
  return null;
}

/// Garde la position « Utiliser ma position » de [city] pour la prochaine
/// demande. Jamais bloquant.
void rememberCityPosition661(String city, double lat, double lng, {GetStorage? storage}) {
  if (_normCity661(city).isEmpty || _valid661(lat, lng) == null) return;
  try {
    (storage ?? GetStorage()).write(kPublishPosKey661, <String, dynamic>{
      'city': city.trim(),
      'lat': lat,
      'lng': lng,
    });
  } catch (_) {/* stockage indisponible : on redemandera */}
}
