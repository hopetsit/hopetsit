// v569 — « Accord de réservation » : modernisation + branchement vérifié.
//
// Défauts corrigés (capture Daniel, build 568) :
//  1. « 4 Sep 2026 » en anglais alors que l'app est en français. CAUSE RACINE :
//     `_formatBookingDate()` contenait une table de mois EN CODÉE EN DUR
//     (['Jan','Feb',…]) — aucune locale n'était consultée. Remplacé par
//     `DateFormat.yMMMd(Get.locale?.toLanguageTag())` (main.dart initialise
//     déjà les symboles des 9 langues et `Intl.defaultLocale`).
//  2. « Palier tarifaire → hourly » : la valeur TECHNIQUE du backend
//     (`pricing.pricingTier` ∈ hourly | daily | weekly | monthly, cf.
//     `backend/src/utils/tierPricing.js` + `models/Booking.js`) était affichée
//     brute. Traduite via `agr569_tier_*`.
//  3. « Total heures 0.0 » : les heures s'affichaient même en facturation à la
//     journée / semaine / mois. Désormais heures SI tier = hourly, jours SINON,
//     et jamais une valeur nulle.
//  4. « Lieu du house sitting » (franglais) : clé `house_sitting_venue_label`
//     redéfinie dans `localization/v565/agreement569_i18n.dart` (les paquets
//     v565 priment sur `translations/*.dart`) → FR « Lieu de la garde ».
//
// Branchement / synchro :
//  - L'écran appelle TOUJOURS `GET /bookings/:id/agreement` (avant, passer
//    `totalPrice` court-circuitait l'appel : ni dates, ni palier, ni net).
//    `totalPrice` ne sert plus que de premier rendu instantané.
//  - Montants : on privilégie `pricing.totalPrice` / `pricing.currency`
//    renvoyés par le serveur — c'est EXACTEMENT ce que facture
//    `createBookingPaymentIntent` (`Number(booking.pricing.totalPrice)` +
//    `booking.pricing.currency`). Le calcul local base + 20 % ne reste qu'en
//    dernier recours. Aucune devise codée en dur.
//  - Le net prestataire est envoyé par la route d'accord sous le nom
//    `netToSitter` (et non `netAmount`/`netPayout`) : il n'était JAMAIS lu,
//    donc la ligne n'apparaissait jamais. Lu explicitement ici.
//  - Bouton « Payer » réservé au PROPRIÉTAIRE (le backend refuse déjà le
//    paiement à un prestataire : `canPay` exige `userId === ownerId`).
//  - Rafraîchissement : pull-to-refresh, retour au premier plan, et écoute des
//    événements socket `booking:paid` / `booking:accepted` / `booking:cancelled`
//    avec un handler NOMMÉ (un `off(event)` global casserait les listeners de
//    BookingsController / PostsController).
import 'package:hopetsit/widgets/care_text677.dart';
import 'package:hopetsit/utils/care677.dart';
import 'package:hopetsit/utils/service_location587.dart';
import 'package:hopetsit/utils/extra_pets667.dart';
import 'package:hopetsit/utils/server_error_message.dart' show displayError667;
import 'package:hopetsit/widgets/code_soon672.dart';
import 'package:hopetsit/widgets/owner_contact_todo661.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/status0912.dart';
import 'package:hopetsit/widgets/pay_due655.dart';
import 'package:hopetsit/views/shared/pet_sheet655.dart';
import 'package:hopetsit/views/booking/widgets/booking_when655.dart';
import 'package:hopetsit/utils/slot_display663.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/widgets/role_chip.dart';
import 'package:hopetsit/widgets/net_image620.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:intl/intl.dart';

import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/controllers/loyalty_controller.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/services/socket_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/app_constants.dart';
import 'package:hopetsit/utils/booking_date_format.dart';
import 'package:hopetsit/utils/service_day650.dart';
import 'package:hopetsit/utils/agreement_qty650.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/booking/widgets/booking667_kit.dart';
import 'package:hopetsit/views/booking/widgets/booking_ui_kit.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show HomeBackdrop667;
import 'package:hopetsit/views/payment/airwallex_payment_screen.dart';
import 'package:hopetsit/views/payment/paypal_payment_screen.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/promo_code_sheet.dart';
import 'package:hopetsit/utils/ios_store_rules606.dart';
import 'package:hopetsit/widgets/rounded_text_button.dart';
// 08/12 (lot A, §2/§3/§6) — progression, prochaine étape, Message, suivi et
// actions secondaires dans la fiche (sortis de la carte de la liste).
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_tiles0812.dart';
import 'package:hopetsit/widgets/service_confirmation_card.dart';
import 'package:hopetsit/views/invoices/invoices_screen.dart';
import 'package:hopetsit/views/payment/money_open0812.dart';
// 661 (Daniel 11/12) — « Mon rendez-vous » : lieu + contacts, une action par
// étape, code « dès 7 h », suivre en direct, fin du parcours.
import 'package:hopetsit/views/booking/widgets/rdv661.dart';
import 'package:hopetsit/views/pet_owner/booking/provider_sheet656.dart' show bookingProviderRole656;
import 'package:hopetsit/views/service_provider/open_profile676.dart';

class BookingAgreementScreen extends StatefulWidget {
  final BookingModel booking;
  final double? totalPrice; // Premier rendu : l'accord serveur reste la source.
  final String? viewerRole;

  const BookingAgreementScreen({
    super.key,
    required this.booking,
    this.totalPrice,
    this.viewerRole,
  });

  @override
  State<BookingAgreementScreen> createState() => _BookingAgreementScreenState();
}

class _BookingAgreementScreenState extends State<BookingAgreementScreen>
    with WidgetsBindingObserver {
  final OwnerRepository _ownerRepository = Get.find<OwnerRepository>();

  late BookingModel _booking = widget.booking;

  bool _isLoading = false;
  bool _isBusy = false; // action en cours (agree avant paiement)
  bool _svcBusy0812 = false; // 08/12 — action de suivi en cours
  String _errorMessage = '';
  bool _descExpanded = false;

  double? _basePrice;
  double? _platformFee;
  double? _finalTotal;
  double? _netToProvider;
  String? _currency;
  String? _agreementStartDate;
  String? _agreementEndDate;
  // 650f (30/11/2026) — jours du calendrier au lieu de la garde rendus par le
  // serveur (« AAAA-MM-JJ », '' = inconnu) et marqueur « jour seul ».
  String _agreementStartDay = '';
  String _agreementEndDay = '';
  bool? _agreementDayOnly;
  /// 677 — le lieu rendu par l'accord (déjà trié par le serveur) ; null = l'accord n'en parle pas.
  String? _agreementPlace677;
  bool? _serverCanPay;

  /// Walk duration from agreement API (minutes: 30 or 60).
  int? _agreementDurationMinutes;

  /// Parsed from agreement GET (includes tier, applied rate, hours/days).
  BookingPricing? _agreementPricing;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _applyLocalFallback();
    // Réouverture de l'écran : on relit l'accord ET le statut (l'autre partie
    // a pu accepter / annuler pendant que la liste était en cache).
    _refreshAll();
    _bindSocket();
    // 667 (essai Android, p_77) — un geste fait AILLEURS (chat « Terminer la
    // balade », accueil) : la fiche restée dessous se relit, le retour arrière
    // ne montre plus « Promenade en cours » ni « J'ai rendu Rex ».
    BookingActions0812.changed667.addListener(_onChanged667);
  }

  void _onChanged667() {
    if (mounted) _refreshAll(silent: true);
  }

  @override
  void dispose() {
    BookingActions0812.changed667.removeListener(_onChanged667);
    _unbindSocket();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Retour au premier plan : l'autre partie a pu accepter / annuler depuis
    // un autre appareil pendant ce temps.
    if (state == AppLifecycleState.resumed && mounted) {
      _refreshAll(silent: true);
    }
  }

  // ───────────────────────────── socket ─────────────────────────────

  void _onBookingEvent(dynamic _) {
    if (!mounted) return;
    _refreshAll(silent: true);
  }

  void _bindSocket() {
    try {
      if (!Get.isRegistered<SocketService>()) return;
      final s = Get.find<SocketService>().socket;
      if (s == null) return;
      // Handler NOMMÉ → `off(event, handler)` ciblé au dispose : un
      // `off('booking:paid')` global retirerait les listeners de
      // BookingsController et PostsController qui partagent l'événement.
      for (final e in const [
        'booking:paid',
        'booking:accepted',
        'booking:cancelled',
        'booking:service-updated',
      ]) {
        s.off(e, _onBookingEvent);
        s.on(e, _onBookingEvent);
      }
    } catch (e) {
      AppLogger.logError('BookingAgreement socket bind failed', error: e);
    }
  }

  void _unbindSocket() {
    try {
      if (!Get.isRegistered<SocketService>()) return;
      final s = Get.find<SocketService>().socket;
      if (s == null) return;
      for (final e in const [
        'booking:paid',
        'booking:accepted',
        'booking:cancelled',
        'booking:service-updated',
      ]) {
        s.off(e, _onBookingEvent);
      }
    } catch (_) {
      /* best-effort */
    }
  }

  // ───────────────────────────── données ─────────────────────────────

  /// Valeurs immédiates issues de la réservation déjà en mémoire : l'écran
  /// n'est jamais vide le temps de l'appel réseau.
  void _applyLocalFallback() {
    final p = _booking.pricing;
    _agreementPricing ??= p;
    _basePrice = p?.basePrice ??
        p?.resolvedBaseAmount ??
        _booking.basePrice ??
        widget.totalPrice;
    final safeBase = _basePrice ?? 0.0;
    _platformFee = p?.platformFee ?? _calculatePlatformFee(safeBase);
    _finalTotal = p?.totalPrice ??
        _booking.totalAmount ??
        widget.totalPrice ??
        _calculateFinalTotal(safeBase, _platformFee ?? 0.0);
    _netToProvider = p?.netAmount;
    _currency = p?.currency ?? _booking.sitter.currency;
    _agreementStartDate ??= _booking.date;
    _agreementEndDate ??= _booking.endDate;
    if (_agreementStartDay.isEmpty) _agreementStartDay = _booking.serviceDay; // 650f
    if (_agreementEndDay.isEmpty) _agreementEndDay = _booking.endDay;
    _agreementDayOnly ??= _booking.dayOnly;
  }

  Future<void> _refreshAll({bool silent = false}) async {
    await Future.wait<void>([
      _loadBookingAgreement(silent: silent),
      _refreshBookingStatus(),
    ]);
  }

  /// `GET /bookings/:id` → statut / paiement à jour (l'autre partie a pu
  /// accepter, payer ou annuler ailleurs). 404 = vieux backend → on garde.
  Future<void> _refreshBookingStatus() async {
    if (_booking.id.isEmpty) return;
    try {
      final fresh = await _ownerRepository.getBookingDetail(_booking.id);
      if (fresh == null || !mounted) return;
      setState(() {
        _booking = fresh;
        // La réservation passée par le parent est partagée avec l'écran
        // appelant : on garde son statut aligné (seul champ mutable).
        widget.booking.status = fresh.status;
      });
    } catch (e) {
      AppLogger.logError('Booking detail refresh failed', error: e);
    }
  }

  Future<void> _loadBookingAgreement({bool silent = false}) async {
    if (_booking.id.isEmpty) {
      _applyLocalFallback();
      if (mounted) setState(() => _isLoading = false);
      return;
    }
    if (!silent && mounted) {
      setState(() {
        _isLoading = true;
        _errorMessage = '';
      });
    }
    try {
      final response = await _ownerRepository.getBookingAgreement(
        bookingId: _booking.id,
      );

      // API : { "agreement": { "pricing": { … } } }.
      final agreementData =
          response['agreement'] as Map<String, dynamic>? ?? response;
      final pricing =
          agreementData['pricing'] as Map<String, dynamic>? ?? agreementData;

      double? num2(Map<String, dynamic> m, List<String> keys) {
        for (final k in keys) {
          final v = m[k];
          if (v is num) return v.toDouble();
        }
        return null;
      }

      _basePrice = num2(pricing, ['basePrice', 'base_price']) ??
          num2(agreementData, ['basePrice', 'base_price']) ??
          _booking.pricing?.basePrice ??
          _booking.basePrice ??
          _booking.sitter.hourlyRate;

      _platformFee = num2(pricing, ['platformFee', 'platform_fee']) ??
          num2(agreementData, ['platformFee', 'platform_fee']) ??
          _booking.pricing?.platformFee ??
          _calculatePlatformFee(_basePrice ?? 0);

      // Le montant RÉELLEMENT débité par le backend est
      // `booking.pricing.totalPrice` : il passe en premier.
      _finalTotal = num2(pricing, ['totalPrice', 'total_price', 'finalTotal']) ??
          num2(agreementData, ['totalAmount', 'total_amount']) ??
          _booking.pricing?.totalPrice ??
          _booking.totalAmount ??
          _calculateFinalTotal(_basePrice ?? 0, _platformFee ?? 0);

      // `netToSitter` = nom réel du champ dans la réponse d'accord
      // (bookingController.getBookingAgreement). `netAmount`/`netPayout`
      // gardés pour les autres chemins.
      _netToProvider =
          num2(pricing, ['netToSitter', 'net_to_sitter', 'netAmount', 'netPayout']) ??
              _booking.pricing?.netAmount;

      _currency = pricing['currency'] as String? ??
          agreementData['currency'] as String? ??
          _booking.pricing?.currency ??
          _booking.sitter.currency;
      _agreementStartDate = agreementData['startDate'] as String? ??
          agreementData['start_date'] as String? ??
          agreementData['serviceDate'] as String? ??
          _booking.date;
      _agreementEndDate = agreementData['endDate'] as String? ??
          agreementData['end_date'] as String? ??
          _booking.endDate;
      // 650f — le jour rendu par le serveur prime (réservation, puis accord).
      // `serviceDateCalendar` n'est pas lu : sans `serviceDay` c'est le jour
      // UTC, faux le soir aux États-Unis.
      _agreementStartDay = _booking.serviceDay.isNotEmpty
          ? _booking.serviceDay
          : ServiceDay650.clean(agreementData['serviceDay']);
      _agreementEndDay = _booking.endDay.isNotEmpty
          ? _booking.endDay
          : ServiceDay650.clean(agreementData['endDay']);
      _agreementDayOnly = ServiceDay650.flag(agreementData['dayOnly']) ?? _booking.dayOnly;
      final String place677 = '${agreementData['serviceLocation'] ?? ''}'.trim();
      if (place677.isNotEmpty) {
        _agreementPlace677 = place677;
      } else if (agreementData['houseSittingVenue'] == 'sitters_home') {
        _agreementPlace677 = 'at_sitter';
      }
      _agreementDurationMinutes = (agreementData['duration'] as num?)?.toInt();
      final canPay = agreementData['canPay'];
      _serverCanPay = canPay is bool ? canPay : null;

      // 667 — un accord sans prix (réponse partielle) n'efface plus le palier,
      // le tarif et le supplément déjà connus de la réservation.
      if (agreementData['pricing'] is Map || pricing['basePrice'] is num || pricing['totalPrice'] is num) {
        _agreementPricing = BookingPricing.fromJson(<String, dynamic>{
          if (agreementData['extraPets'] is Map) 'extraPets': agreementData['extraPets'],
          ...pricing,
        });
      }

      if (_basePrice == null || _basePrice! <= 0) {
        final fb = _agreementPricing?.resolvedBaseAmount ??
            _booking.pricing?.resolvedBaseAmount ??
            _booking.sitter.hourlyRate;
        if (fb > 0) {
          _basePrice = fb;
          _platformFee = _calculatePlatformFee(_basePrice!);
          _finalTotal = _calculateFinalTotal(_basePrice!, _platformFee!);
        }
      }
      _errorMessage = '';
    } on ApiException catch (e) {
      // v18.9.1 — pas de pop-up rouge quand le repli local donne déjà le bon
      // prix. L'erreur n'est montrée que si on n'a AUCUN montant à afficher.
      AppLogger.logError(
        'Failed to refresh booking agreement — silent fallback to booking.pricing',
        error: e,
      );
      _applyLocalFallback();
      // 667 — jamais le texte technique du serveur.
      _errorMessage = _hasAnyPrice ? '' : (e.message.isNotEmpty ? displayError667(e.message) : 'agr569_error_msg'.tr);
    } catch (e) {
      AppLogger.logError('Failed to load booking agreement', error: e);
      _applyLocalFallback();
      _errorMessage = _hasAnyPrice ? '' : 'agr569_error_msg'.tr;
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  bool get _hasAnyPrice => (_finalTotal ?? 0) > 0 || (_basePrice ?? 0) > 0;

  double _calculatePlatformFee(double total) {
    // v18.9.8 — taux centralisé dans AppConstants. Source de vérité :
    // pricing.js côté backend.
    return total * AppConstants.platformCommissionRate;
  }

  double _calculateFinalTotal(double total, double platformFee) =>
      total + platformFee;

  // ───────────────────────────── rôle / statut ─────────────────────────────

  String get _viewerRole {
    final given = (widget.viewerRole ?? '').trim().toLowerCase();
    if (given.isNotEmpty) return given;
    try {
      if (Get.isRegistered<AuthController>()) {
        return (Get.find<AuthController>().userRole.value ?? 'owner')
            .toLowerCase();
      }
    } catch (_) {
      /* pas de session → owner par défaut */
    }
    return 'owner';
  }

  bool get _isOwnerView => _viewerRole != 'sitter' && _viewerRole != 'walker';

  String get _statusLower => _booking.status.toLowerCase().trim();
  String get _paymentStatusLower =>
      (_booking.paymentStatus ?? '').toLowerCase().trim();

  bool get _isPaid => _paymentStatusLower == 'paid' || _statusLower == 'paid';
  bool get _isCancelled => _statusLower == 'cancelled';
  bool get _isRejected => _statusLower == 'rejected';
  bool get _isCompleted => _statusLower == 'completed';

  /// Service commencé mais pas encore rendu / confirmé.
  bool get _isInProgress {
    if (!_isPaid || _isCompleted) return false;
    final h = _booking.handover;
    if (h != null && h.pickedUp && !h.returnConfirmed) return true;
    return _booking.serviceStartedAt != null && _booking.serviceEndedAt == null;
  }

  /// Le propriétaire peut payer : statut accepté/convenu + paiement non réglé.
  /// Le backend exige en plus `userId === ownerId` → on gate sur le rôle.
  bool get _canPay {
    if (!_isOwnerView) return false;
    if (_serverCanPay == false) return false;
    final okStatus = _statusLower == 'agreed' ||
        _statusLower == 'accepted' ||
        _statusLower == 'confirmed';
    // 650c (ZOE, vu à l'écran) — 'cancelled' : la page de paiement ouverte
    // puis quittée sans payer (le serveur annule alors l'intention). Sans ce
    // cas, l'accord disait « Aucune action à faire » alors qu'il reste à payer.
    final okPayment = _paymentStatusLower.isEmpty ||
        _paymentStatusLower == 'pending' ||
        _paymentStatusLower == 'failed' ||
        _paymentStatusLower == 'cancelled' ||
        _paymentStatusLower == 'canceled';
    return okStatus && okPayment && !_isPaid;
  }

  BookingStatusStyle get _statusStyle {
    final base = BookingStatusStyle.resolve(
      _booking.status,
      paymentStatus: _booking.paymentStatus,
      accent: AppColors.roleAccent(_viewerRole),
      // 655 (audit 31) — un seul statut : « À payer » / « Paiement attendu ».
      viewer: _isOwnerView ? 'owner' : 'provider',
    );
    // `booking_ui_kit` fusionne « refusée » avec « annulée » : ici l'écran de
    // détail doit les distinguer (une demande refusée n'est pas une
    // réservation annulée).
    if (_isRejected) {
      return BookingStatusStyle(
        base.color,
        'agr569_status_rejected'.tr,
        Icons.do_not_disturb_on_rounded,
      );
    }
    if (_isInProgress) {
      return BookingStatusStyle(
        const Color(0xFF2B6AFD),
        'agr569_status_in_progress'.tr,
        Icons.pets_rounded,
      );
    }
    return base;
  }

  String? get _statusBanner {
    if (_isCancelled) return 'agr569_banner_cancelled'.tr;
    if (_isRejected) return 'agr569_banner_rejected'.tr;
    // 661 (ZOE, simulateur : « Paiement effectué » trois fois) — la pastille
    // d'état le dit déjà : plus de bandeau « payé » en double.
    if (_isPaid && !_isInProgress && !_isCompleted) return null;
    // 655 (audit P3-31) — un seul statut : la pastille dit déjà « À payer »
    // (« Paiement attendu » côté prestataire) ; plus de bandeau en double.
    // L'échéance (« avant le … ») attend que le serveur expose
    // payLater2211.deadline dans /bookings/my.
    if (_canPay) return null;
    if (_statusLower == 'pending') return 'agr569_banner_pending'.tr;
    return null;
  }

  // ───────────────────────────── formatage ─────────────────────────────

  static String? _localeTag() {
    try {
      return Get.locale?.toLanguageTag();
    } catch (_) {
      return null;
    }
  }

  /// Jour de la garde (« 2027-01-04 »), '' si la date ne se lit pas.
  String _bookingDay676(String rawDate, {String day = ''}) {
    final value = rawDate.trim();
    // 650f — jour au lieu de la garde rendu par le serveur : il prime.
    final known = ServiceDay650.parse(day);
    if (known != null) return known.toIso8601String().substring(0, 10);
    if (value.isEmpty) return '';
    try {
      // 650c — jour « nu » (minuit UTC) lu tel quel, sinon heure locale ;
      // 650f — le marqueur `dayOnly` du serveur tranche quand il existe.
      final inst = DateTime.parse(value);
      final date = _agreementDayOnly == null
          ? BookingDateFormat.dayOrLocal650(inst)
          : ServiceDay650.dayOf(inst, bare: _agreementDayOnly!)!;
      return date.toIso8601String().substring(0, 10);
    } catch (_) {
      return '';
    }
  }

  String _formatDateTime(String dateTimeString) {
    final value = dateTimeString.trim();
    if (value.isEmpty) return '';
    try {
      final dateTime = DateTime.parse(value).toLocal();
      final tag = _localeTag();
      final time = TimePhrase656.ofDate(dateTime); // 657
      final diff = DateTime.now().difference(dateTime);
      if (diff.inDays == 0) {
        return 'booking_agreement_today_at'.trParams({'time': time});
      }
      if (diff.inDays == 1) {
        return 'booking_agreement_yesterday_at'.trParams({'time': time});
      }
      return '${DateFormat.yMMMd(tag).format(dateTime)} '
          '${'booking_agreement_at'.tr} $time';
    } catch (_) {
      return dateTimeString;
    }
  }

  String _formatPrice(double price) => CurrencyHelper.format(
        _currency ?? _booking.pricing?.currency ?? _booking.sitter.currency,
        price,
      );

  /// v18.9.1 — 'dog_walking' → libellé traduit ; repli lisible sinon.
  /// 677 — icône de la ligne « Type de service » (la patte est à l'animal) :
  /// mêmes dessins que le choix du service.
  IconData _serviceTypeIcon677(String raw) {
    final String s = raw.trim().toLowerCase();
    if (s.contains('walking')) return Icons.directions_walk_rounded;
    if (s.contains('day_care')) return Icons.wb_sunny_rounded;
    if (s.contains('sitting') || s.contains('boarding')) return Icons.nights_stay_rounded;
    return Icons.event_note_rounded;
  }

  String _localizedServiceType(String raw) {
    final normalized = raw.trim().toLowerCase();
    if (normalized.isEmpty) return raw;
    // 655 (audit P3-25) — un seul nom par service, comme partout ailleurs.
    final one = serviceLabel651(normalized);
    if (one.isNotEmpty) return one;
    final key = 'send_request_service_$normalized';
    final translated = key.tr;
    if (translated != key) return translated;
    return normalized
        .split('_')
        .where((w) => w.isNotEmpty)
        .map((w) => w[0].toUpperCase() + w.substring(1))
        .join(' ');
  }

  String? _formattedRate(BookingPricing? p, {double? overrideRate}) {
    final rate = overrideRate ?? p?.appliedRate;
    if (rate == null || rate <= 0) return null;
    final value = _formatPrice(rate);
    switch ((p?.pricingTier ?? '').toLowerCase()) {
      case 'daily':
        // 650f — garde chez le gardien facturée à la nuit.
        if (AgreementQty650.of(p)?.unit == 'night') {
          return '$value / ${'dates620_unit_night'.tr}';
        }
        return 'agr569_per_day'.trParams({'rate': value});
      case 'weekly':
        return 'agr569_per_week'.trParams({'rate': value});
      case 'monthly':
        return 'agr569_per_month'.trParams({'rate': value});
      case 'hourly':
        return 'agr569_per_hour'.trParams({'rate': value});
      // 650f — « 12 € / visite », « 15 € / balade » (unités déjà traduites).
      case 'visit':
        return '$value / ${'dates620_unit_visit'.tr}';
      case 'walk':
        return '$value / ${'dates620_unit_walk'.tr}';
      default:
        return value;
    }
  }

  int? get _durationMinutesForDisplay {
    final v = _agreementDurationMinutes ?? _booking.duration;
    if (v == null || v <= 0) return null;
    return v;
  }

  /// Durée lisible : d'abord la durée explicite (promenade 30/60 min), sinon
  /// calculée depuis début/fin, sinon depuis les heures/jours du serveur.
  String? get _durationLabel {
    final minutes = _durationMinutesForDisplay;
    if (minutes != null && minutes < 60 * 12) {
      if (minutes < 60) {
        return 'agr569_minutes_count'.trParams({'n': '$minutes'});
      }
      final h = minutes ~/ 60;
      final m = minutes % 60;
      if (m == 0) return 'agr569_hours_count'.trParams({'n': '$h'});
      return 'agr569_hours_minutes'.trParams({'h': '$h', 'm': '$m'});
    }

    final start = _parse(_agreementStartDate);
    final end = _parse(_agreementEndDate);
    if (start != null && end != null && end.isAfter(start)) {
      final d = end.difference(start);
      if (d.inHours < 24) {
        final h = d.inHours;
        final m = d.inMinutes % 60;
        if (h == 0) return 'agr569_minutes_count'.trParams({'n': '$m'});
        if (m == 0) return 'agr569_hours_count'.trParams({'n': '$h'});
        return 'agr569_hours_minutes'.trParams({'h': '$h', 'm': '$m'});
      }
      // 650c (ZOE, vu à l'écran) — « Durée 3 jours » au-dessus de « Total
      // jours 4 » sur le même écran : pour une réservation facturée au jour
      // ou à la visite, la durée affichée est celle qui est FACTURÉE.
      final p0 = _agreementPricing ?? _booking.pricing;
      final billed = (p0?.pricingTier ?? '').toLowerCase() == 'hourly' ? null : p0?.totalDays;
      final days = (billed != null && billed > 0) ? billed.round() : (d.inHours / 24).ceil();
      return days <= 1
          ? 'agr569_one_day'.tr
          : 'agr569_days_count'.trParams({'n': '$days'});
    }

    final p = _agreementPricing ?? _booking.pricing;
    final tier = (p?.pricingTier ?? '').toLowerCase();
    if (tier == 'hourly') {
      final hours = p?.totalHours;
      if (hours != null && hours > 0) {
        return 'agr569_hours_count'
            .trParams({'n': _trimNumber(hours)});
      }
      return null;
    }
    final days = p?.totalDays;
    if (days != null && days > 0) {
      return days <= 1
          ? 'agr569_one_day'.tr
          : 'agr569_days_count'.trParams({'n': days.toStringAsFixed(0)});
    }
    return null;
  }

  static DateTime? _parse(String? raw) {
    if (raw == null || raw.trim().isEmpty) return null;
    final inst = DateTime.tryParse(raw.trim());
    return inst == null ? null : BookingDateFormat.dayOrLocal650(inst); // 650c
  }

  static String _trimNumber(double v) {
    final s = v.toStringAsFixed(1);
    return s.endsWith('.0') ? s.substring(0, s.length - 2) : s;
  }

  // ───────────────────────────── actions ─────────────────────────────

  /// Session v16.3b — le propriétaire passe la réservation en `agreed` si
  /// besoin (le backend refuse un payment intent sinon) puis ouvre la page de
  /// paiement. Montant et devise = ceux affichés = ceux facturés.
  Future<void> _agreeAndPayWithStripe(double finalTotal) async {
    if (_statusLower == 'accepted') {
      final ok = await _ensureAgreed();
      if (!ok) return;
    }
    if (!mounted) return;
    await Get.to(
      () => AirwallexPaymentScreen(
        booking: _booking,
        totalAmount: finalTotal,
        currency: _currency ??
            _booking.pricing?.currency ??
            _booking.sitter.currency,
      ),
    );
    if (mounted) await _refreshAll(silent: true);
  }

  Future<void> _agreeAndPayWithPaypal(double finalTotal) async {
    if (_statusLower == 'accepted') {
      final ok = await _ensureAgreed();
      if (!ok) return;
    }
    if (!mounted) return;
    await Get.to(
      () => PayPalPaymentScreen(
        booking: _booking,
        totalAmount: finalTotal,
        currency: _currency ??
            _booking.pricing?.currency ??
            _booking.sitter.currency,
      ),
    );
    if (mounted) await _refreshAll(silent: true);
  }

  /// `PUT /bookings/:id/agree`. Met le statut local à jour immédiatement.
  Future<bool> _ensureAgreed() async {
    try {
      setState(() => _isBusy = true);
      await _ownerRepository.agreeToBooking(bookingId: _booking.id);
      _booking.status = 'agreed';
      widget.booking.status = 'agreed';
      return true;
    } on ApiException catch (e) {
      AppLogger.logError('Failed to agree before payment', error: e.message);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: e.message.isNotEmpty ? displayError667(e.message) : 'common_error_generic'.tr,
      );
      return false;
    } catch (e) {
      AppLogger.logError('Failed to agree before payment', error: e);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'common_error_generic'.tr,
      );
      return false;
    } finally {
      if (mounted) setState(() => _isBusy = false);
    }
  }

  // ───────────────────────────── build ─────────────────────────────

  @override
  Widget build(BuildContext context) {
    final accent = AppColors.roleAccent(_viewerRole);
    final showSkeleton = _isLoading && !_hasAnyPrice;
    final showError = !_isLoading && _errorMessage.isNotEmpty && !_hasAnyPrice;

    // 667 (Daniel 15/12 : « dans le même design » que les accueils v2) — toute
    // la fiche sous Scope667 : page crème à pattes, cartes crème sans contour à
    // ombre douce teintée, barre du haut crème avec bouton rond de retour, barre
    // d'action du bas crème. Même contenu, mêmes boutons, mêmes appels.
    return Scope667(
      child: Scaffold(
      backgroundColor: D667.page(context),
      // 661 — « Mon rendez-vous » (plus « Accord de réservation ») ; plus
      // d'icône « Actualiser » : tirer la page suffit, et la fiche se relit
      // seule (retour au premier plan, événements du serveur).
      appBar: ResaDetailBar667(title: 'rdv661_title'.tr, accent: accent),
      body: HomeBackdrop667(
          accent: accent,
          child: showSkeleton
          ? _AgreementSkeleton(accent: accent)
          : showError
              ? ResaError667(
                  message: _errorMessage,
                  accent: accent,
                  onRetry: () => _refreshAll(),
                )
              : RefreshIndicator(
                  color: accent,
                  onRefresh: () => _refreshAll(),
                  child: ListView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: EdgeInsets.fromLTRB(D667.gutter, 8.h, D667.gutter, 32.h),
                    children: [
                      // 672 (Daniel, 21/12 : « un design plus joli et qui soit au-dessus ») — QUAND le code de
                      // remise s'ouvre, en tête de la fiche, au dégradé du rôle. Même phrase qu'avant.
                      if (_codeOpens672.isNotEmpty)
                        CodeSoon672(
                          key: const ValueKey<String>('rdv661_code_opens'),
                          text: _codeOpens672,
                          accent: accent,
                          margin: EdgeInsets.only(bottom: 12.h),
                        ),
                      // Lot 10 — l'animal d'abord : vignette + nom en tête de l'accord.
                      BookingPetHeader655(
                        pets: _booking.pets,
                        size: 54.w,
                        color: _viewerRole == 'walker'
                            ? const Color(0xFF078A3C)
                            : _viewerRole == 'sitter'
                                ? const Color(0xFF2B6AFD)
                                : kPetOwnerRed655,
                      ),
                      // 661 — LE RENDEZ-VOUS d'abord (réservation payée) : où,
                      // quand, avec qui, Appeler / Écrire / Itinéraire.
                      if (_showRdv661) ...[
                        RdvBlock661(
                          booking: _booking,
                          isOwner: _isOwnerView,
                          accent: accent,
                          durationLabel: _durationLabel,
                          onWrite: () => BookingActions0812.openChat(context, _booking,
                              role: _isOwnerView ? 'owner' : _viewerRole),
                        ),
                        SizedBox(height: 12.h),
                      ],
                      // 08/12 — « Demande → Réservation → Promenade → Terminée »
                      // + ce qui se passe maintenant, pour la personne connectée.
                      _buildProgress0812(accent),
                      // 661 (PAM, 2e passe) — rappel téléphone + adresse DANS
                      // la page, juste sous l'état (avant : collé en bas, il
                      // mangeait un quart de l'écran). Rien quand ils sont là.
                      if (_isOwnerView) OwnerContactTodo661(booking: _booking),
                      SizedBox(height: 4.h),
                      if (_statusBanner != null) ...[
                        _buildStatusBanner(_statusBanner!),
                        SizedBox(height: 12.h),
                      ],
                      // 661 — le bloc « Le rendez-vous » dit déjà qui et comment
                      // le joindre : l'en-tête (nom + « Message ») ne se répète pas.
                      if (!_showRdv661) ...[
                        _buildHeaderCard(accent),
                        SizedBox(height: 12.h),
                      ],
                      _buildDatesCard(accent),
                      SizedBox(height: 12.h),
                      _buildServiceCard(accent),
                      SizedBox(height: 12.h),
                      _buildPriceCard(accent),
                      ..._buildFollowUp0812(accent),
                      ..._buildMoreActions0812(accent),
                    ],
                  ),
                ),
        ),
      bottomNavigationBar: showSkeleton ? null : _buildActionBar(accent),
    ),
    );
  }

  // ── 08/12 (lot A) — progression, suivi, actions secondaires ─────────
  Hub0812State get _hub0812 => classifyHub0812(_booking, isOwner: _isOwnerView);

  String get _role0812 => _isOwnerView ? 'owner' : _viewerRole;

  bool get _isWalk0812 {
    final st = (_booking.serviceType ?? '').toLowerCase();
    return st.contains('walk') || _viewerRole == 'walker';
  }

  bool get _hasOtherParty0812 => _isOwnerView
      ? _booking.sitter.id.trim().isNotEmpty
      : _booking.owner.id.trim().isNotEmpty;

  Widget _buildProgress0812(Color accent) {
    final hub = _hub0812;
    final closed = hub.section == Hub0812Section.history &&
        hub.situation != Hub0812Situation.done;
    // 09/12 (lot E) — grammaire de statut commune (couleur + icône + libellé).
    final st0912 = hubStatusLabels0912(hub.situation, isOwner: _isOwnerView).first;
    final c0912 = statusColors0912(context, st0912.kind);
    // 661 (PAM, 2e passe) — encart d'état du kit : confirmé = rose très doux,
    // à faire = jaune doux, le reste neutre ; texte anthracite.
    final StatusTone0912 tone661 = statusTone0912(st0912.kind);
    final bool d661 = U661.dark(context);
    final Color bg661 = switch (tone661) {
      // 662 — « Réservation confirmée » : la couleur du profil (plus le rose).
      StatusTone0912.pink => G662.quiet(context, accent: accent),
      StatusTone0912.yellow => d661 ? U661.todoBgDark : U661.todoBgLight,
      StatusTone0912.red => c0912.bg,
      StatusTone0912.neutral => G662.quiet(context, accent: accent),
    };
    final Color fg661 = switch (tone661) {
      StatusTone0912.pink => G662.deep(context, accent: accent),
      StatusTone0912.yellow => d661 ? U661.todoFgDark : U661.todoFgLight,
      StatusTone0912.red => c0912.fg,
      StatusTone0912.neutral => G662.deep(context, accent: accent),
    };
    return BookingCard(
      key: const ValueKey<String>('bh0812_fiche_progress'),
      accent: accent,
      margin: EdgeInsets.only(bottom: 12.h),
      padding: EdgeInsets.fromLTRB(16.w, 18.h, 16.w, 16.h),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          BookingProgress0812(
            stage: hub.stage,
            walk: _isWalk0812,
            closed: closed,
            accent: accent,
          ),
          SizedBox(height: 14.h),
          Container(
            padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 12.h),
            decoration: BoxDecoration(
              color: bg661,
              borderRadius: BorderRadius.circular(U661.rButton),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Padding(
                  padding: EdgeInsets.only(top: 1.h),
                  child: Icon(statusIcon0912(st0912.kind), size: 18.sp, color: fg661),
                ),
                SizedBox(width: 10.w),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        hubStatusText0812(_booking, hub, isOwner: _isOwnerView),
                        style: T661.bodyStrong(context, color: fg661),
                      ),
                      SizedBox(height: 3.h),
                      Text(
                        _nextText661(hub),
                        key: const ValueKey<String>('bh0812_fiche_next'),
                        style: T661.caption(context, color: G662.soft(context)),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          if (!_showRdv661) ...[
          SizedBox(height: 12.h),
          Row(
            children: [
              Icon(Icons.calendar_today_rounded,
                  size: 16.sp, color: G662.muted(context)),
              SizedBox(width: 10.w),
              Expanded(
                child: CareText677(
                  hubWhenLabel0812(_booking),
                  textKey: const ValueKey<String>('bh0812_fiche_when'),
                  style: T661.bodyStrong(context).copyWith(fontSize: 14),
                ),
              ),
            ],
          ),
          ],
        ],
      ),
    );
  }

  /// 661 — le bloc « Le rendez-vous » s'affiche (réservation payée, bloc
  /// `meeting661` reçu du serveur). Sinon : l'écran d'avant.
  bool get _showRdv661 =>
      _booking.meeting661 != null && rdvPaidLive661(_booking) &&
      _hub0812.section != Hub0812Section.history;

  /// 672 — « Code disponible demain dès 9 h » pour le bandeau du haut ; '' hors fenêtre (règles de 661,
  /// inchangées) et sur une réservation passée.
  String get _codeOpens672 =>
      _hub0812.section == Hub0812Section.history ? '' : rdvCodeOpensText661(_booking);

  /// Phrase sous l'état. Le moment du code (« Code disponible jeudi dès
  /// 7 h ») est déjà dans le bloc du rendez-vous quand il s'affiche.
  String _nextText661(Hub0812State hub) {
    final String full = hubNextText0812(_booking, hub, isOwner: _isOwnerView);
    // 672 — la phrase vit maintenant dans le bandeau en tête de la fiche (avec ou sans le bloc 661).
    final String opens = _codeOpens672;
    if (opens.isEmpty) return full;
    return full.replaceAll(' $opens.', '').trim();
  }

  Future<void> _svc0812(Future<dynamic> Function() run) async {
    if (_svcBusy0812) return;
    setState(() => _svcBusy0812 = true);
    try {
      await run();
    } finally {
      if (mounted) {
        setState(() => _svcBusy0812 = false);
        await _refreshAll(silent: true);
      }
    }
  }

  /// Suivi d'une réservation payée : chronologie + remise/rendu (carte
  /// existante), code du propriétaire, puis l'avis une fois terminé.
  List<Widget> _buildFollowUp0812(Color accent) {
    final hub = _hub0812;
    final b = _booking;
    final paid = _isPaid;
    final dead = _isCancelled || _statusLower == 'refunded';
    final out = <Widget>[];
    // 661 — le code s'affiche quand il sert (fenêtre de remise ouverte) ;
    // avant, la fiche dit QUAND il sera disponible.
    if (_isOwnerView &&
        (b.handoverCode ?? '').isNotEmpty &&
        paid &&
        !dead &&
        hub.situation == Hub0812Situation.handoverDue &&
        (b.confirmationStatus == 'none' ||
            b.confirmationStatus == 'awaiting_start')) {
      out.add(SizedBox(height: 12.h));
      out.add(HandoverCodeTile0812(code: b.handoverCode!, booking: b)); // 672 — « Envoyer mon code »
    }
    // 667 — pendant la garde : le même code, à donner au RETOUR seulement.
    if (_isOwnerView && (b.handoverCode ?? '').isNotEmpty && paid && !dead && hub.situation == Hub0812Situation.inProgress) {
      out.add(SizedBox(height: 12.h));
      out.add(HandoverCodeTile0812(code: b.handoverCode!, isReturn: true, booking: b));
    }
    if (paid && !dead) {
      final role = _role0812;
      out.add(SizedBox(height: 12.h));
      out.add(ServiceConfirmationCard(
        key: const ValueKey<String>('bh0812_fiche_service'),
        confirmationStatus: b.confirmationStatus,
        role: role,
        isPaid: true,
        busy: _svcBusy0812,
        booking: b,
        accent: accent,
        // 661 (Daniel 11/12) — UNE action par étape : le bouton de l'étape est
        // dans la barre du bas (toujours visible) ; la carte n'est plus
        // qu'une frise d'état, avec « Signaler un problème » en lien discret.
        actionsInFooter: true,
        style667: true, // 667 — même design que la fiche (accueil inchangé)
        onDispute: role == 'owner'
            ? () => _svc0812(() => BookingActions0812.ownerDispute(b))
            : null,
      ));
    }
    if (_isOwnerView &&
        (b.confirmationStatus == 'confirmed' || _isCompleted ||
            hub.situation == Hub0812Situation.done)) {
      out.add(SizedBox(height: 12.h));
      out.add(ReviewPromptTile0812(booking: b));
    }
    // 676 — terminée : plus de bloc « Le rendez-vous », la même sortie en un appui.
    if (!_showRdv661 && hub.situation == Hub0812Situation.done) out.addAll(<Widget>[SizedBox(height: 12.h), BackToBookings676(accent: accent)]);
    return out;
  }

  /// Actions secondaires : annulation (règle des 72 h dite AVANT), reçus /
  /// gains. Jamais au premier plan.
  List<Widget> _buildMoreActions0812(Color accent) {
    final b = _booking;
    final role = _role0812;
    final st = _statusLower;
    final pay = _paymentStatusLower;
    // ZOE 658 : une fois l'animal remis (service commencé, retour, litige),
    // « Annuler (72h) » n'est plus qu'une impasse (« moins de 72 h avant le
    // début » alors que le service a déjà commencé) : on ne le montre plus.
    const started = <Hub0812Situation>{
      Hub0812Situation.pickupToConfirm,
      Hub0812Situation.inProgress,
      Hub0812Situation.returnToConfirm,
      Hub0812Situation.disputed,
      Hub0812Situation.done,
    };
    final selfCancel = pay == 'paid' &&
        st != 'cancelled' &&
        st != 'completed' &&
        st != 'refunded' &&
        _hub0812.section != Hub0812Section.history &&
        !started.contains(_hub0812.situation);
    final requestCancel = !_isPaid &&
        (st == 'pending' || st == 'agreed') &&
        _hub0812.situation != Hub0812Situation.expired;
    final rows = <Widget>[];
    if (selfCancel) {
      final free = b.isSelfCancelEligible;
      rows.add(Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(free ? Icons.event_available_rounded : Icons.lock_clock_rounded,
              size: 16.sp, color: G662.muted(context)),
          SizedBox(width: 10.w),
          Expanded(
            child: Text(
              free ? 'bh0812_cancel_free'.tr : 'bh0812_cancel_closed'.tr,
              key: const ValueKey<String>('bh0812_cancel_rule'),
              style: G662.caption(context),
            ),
          ),
        ],
      ));
      rows.add(SizedBox(height: 10.h));
      rows.add(ResaAction667(
        key: const ValueKey<String>('bh0812_cancel'),
        label: 'rdv661_cancel_button'.tr,
        icon: Icons.event_busy_rounded,
        accent: accent,
        danger: true,
        onPressed: () async {
          final done = await BookingActions0812.selfCancel(b, role: role);
          if (done && mounted) await _refreshAll(silent: true);
        },
      ));
    } else if (requestCancel) {
      rows.add(ResaAction667(
        key: const ValueKey<String>('bh0812_cancel_request'),
        label: 'sitter_bookings_cancel_button'.tr,
        icon: Icons.close_rounded,
        accent: accent,
        danger: true,
        onPressed: () =>
            BookingActions0812.providerRequestCancellation(context, b, role: role),
      ));
    }
    if (rows.isNotEmpty) rows.add(SizedBox(height: 10.h));
    rows.add(Wrap(
      spacing: 8.w,
      runSpacing: 8.h,
      children: [
        // 08/12 — accès financier du lot B : « Paiements et reçus » /
        // « Mes gains » selon le rôle de la personne connectée.
        _quietLink0812(
            accent,
            moneyEntryLabel0812(role),
            _isOwnerView
                ? Icons.receipt_long_rounded
                : Icons.account_balance_wallet_rounded,
            () => openMoneyForRole(role),
            key: const ValueKey<String>('bh0812_fiche_money')),
        if (!_isOwnerView)
          _quietLink0812(accent, 'bh0812_link_invoices'.tr,
              Icons.receipt_long_rounded, () => Get.to(() => const InvoicesScreen())),
      ],
    ));
    // 661 — la référence n'est plus dans la vue principale : rangée ici,
    // pour un échange avec l'assistance.
    final ref = _booking.id.length > 6
        ? _booking.id.substring(_booking.id.length - 6).toUpperCase()
        : _booking.id.toUpperCase();
    if (ref.isNotEmpty) {
      rows.add(SizedBox(height: 12.h));
      rows.add(Text(
        '${'agr569_booking_ref'.tr} · $ref',
        key: const ValueKey<String>('rdv661_ref'),
        style: T661.caption(context, color: G662.muted(context)),
      ));
    }
    return [
      SizedBox(height: 12.h),
      _section(accent, 'bh0812_more_title'.tr, rows),
    ];
  }

  Widget _quietLink0812(
      Color accent, String label, IconData icon, VoidCallback onTap,
      {Key? key}) {
    // 667 — pilule pâle du rôle, sans contour (accueils v2).
    final fg = D667.onTint(context, accent);
    return Material(
      key: key,
      color: D667.tint(context, accent),
      shape: const StadiumBorder(),
      child: InkWell(
        customBorder: const StadiumBorder(),
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 44),
          child: Padding(
            padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 8.h),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(icon, size: 16.sp, color: fg),
                SizedBox(width: 8.w),
                Flexible(
                  child: Text(label,
                      style: T661.caption(context, color: fg)
                          .copyWith(fontWeight: FontWeight.w700)),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  // ── bandeau d'état ────────────────────────────────────────────────
  Widget _buildStatusBanner(String text) {
    final s = _statusStyle;
    return Container(
      // 661 (PAM, 2e passe) — bandeau du kit : surface + filet, icône de la
      // couleur d'état, texte anthracite.
      // 667 — carte crème sans contour, ombre douce du rôle.
      padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 12.h),
      decoration: resaCardDecoration667(
          context, AppColors.roleAccent(_viewerRole), radius: U661.rButton),
      child: Row(
        children: [
          Icon(s.icon, size: 18.sp, color: s.color),
          SizedBox(width: 10.w),
          Expanded(
            child: Text(text, maxLines: 3, style: T661.body(context).copyWith(fontSize: 14)),
          ),
        ],
      ),
    );
  }

  Widget _profileTap676(String key, Widget child) => ProfileTap676(
        key: ValueKey<String>(key),
        id: _isOwnerView ? _booking.sitter.id : _booking.owner.id,
        role: _isOwnerView ? bookingProviderRole656(_booking) : 'owner',
        name: _isOwnerView ? _booking.sitter.name : _booking.owner.name,
        avatar: _isOwnerView ? _booking.sitter.avatar.url : _booking.owner.avatar.url,
        child: child,
      );

  // ── en-tête : avatar + nom de l'autre partie + pastille de statut ──
  Widget _buildHeaderCard(Color accent) {
    final other = _isOwnerView ? _booking.sitter.name : _booking.owner.name;
    final avatarUrl =
        _isOwnerView ? _booking.sitter.avatar.url : _booking.owner.avatar.url;
    // 655 (audit 31) — « Gardien » / « Promeneur », plus « Prestataire ».
    final roleLabel = _isOwnerView
        ? roleLabelKey((_booking.serviceType ?? '').toLowerCase().contains('walk') ? 'walker' : 'sitter').tr
        // v576 — libellé de rôle unifié (clé unique pour toute l'app).
        : roleLabelKey('owner').tr;
    return BookingCard(
      accent: accent,
      margin: EdgeInsets.zero,
      padding: EdgeInsets.all(16.w),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              // 661 (PAM, 2e passe) — avatar du kit : photo, sinon initiale
              // sur une teinte légère de l'accent.
              // 676 (point 8) — la photo et le nom ouvrent la fiche.
              _profileTap676('agreement676_face', Avatar662(
                initial: other.trim().isNotEmpty ? other.trim().characters.first.toUpperCase() : '·',
                accent: accent,
                size: 52,
                image: avatarUrl.isNotEmpty
                    ? CachedNetworkImageProvider(avatarUrl, maxWidth: 200)
                    : null,
                onImageError: netImageOnError620,
              )),
              SizedBox(width: 12.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    OneLine657(child: Text(roleLabel, maxLines: 1, style: G662.caption(context))),
                    SizedBox(height: 2.h),
                    _profileTap676('agreement676_name', Text(other.trim().isNotEmpty ? other : '—', style: T661.title(context, 18))),
                  ],
                ),
              ),
            ],
          ),
          SizedBox(height: 12.h),
          Wrap(
            spacing: 8.w,
            runSpacing: 6.h,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              _statusPill(),
            ],
          ),
          // 08/12 (§3) — « Message » : le fil existant avec l'autre personne.
          if (_hasOtherParty0812) ...[
            SizedBox(height: 12.h),
            ResaAction667(
              key: const ValueKey<String>('bh0812_message'),
              label: 'bh0812_a_message'.tr,
              icon: Icons.chat_bubble_outline_rounded,
              accent: accent,
              primary: false,
              onPressed: () => BookingActions0812.openChat(context, _booking,
                  role: _isOwnerView ? 'owner' : _viewerRole),
            ),
          ],
        ],
      ),
    );
  }

  Widget _statusPill() {
    final s = _statusStyle;
    // 661 (PAM, 2e passe) — pastille neutre du kit, le point garde la
    // couleur de l'état.
    return Container(
      padding: EdgeInsets.symmetric(horizontal: 10.w, vertical: 5.h),
      decoration: BoxDecoration(
        color: G662.quiet(context),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 7.w,
            height: 7.w,
            decoration: BoxDecoration(color: s.color, shape: BoxShape.circle),
          ),
          SizedBox(width: 6.w),
          OneLine657(child: Text(
            // 661 — les MÊMES mots que Réservations et l'Accueil (grammaire
            // de statut commune), plus le vocabulaire propre à cette fiche.
            hubStatusLabels0912(_hub0812.situation, isOwner: _isOwnerView).first.label,
            maxLines: 1,
            style: T661.caption(context, color: U661.ink(context))
                .copyWith(fontSize: 12.5, fontWeight: FontWeight.w600),
          )),
        ],
      ),
    );
  }

  // ── bloc Dates ────────────────────────────────────────────────────
  Widget _buildDatesCard(Color accent) {
    final startDay = _bookingDay676(_agreementStartDate ?? '', day: _agreementStartDay);
    final endDay = _bookingDay676(_agreementEndDate ?? '', day: _agreementEndDay);
    // 676 — la même écriture que le haut de la page (« 1 → 4 janv. ») ; date illisible : telle quelle, comme avant.
    String short(String day, String? raw) => day.isEmpty ? (raw ?? '').trim() : dateRange651(serviceDay: day);
    final start = short(startDay, _agreementStartDate);
    final end = short(endDay, _agreementEndDate);
    // 655 (audit 13) — pas de créneau horaire sur une garde de plusieurs jours.
    // P3 (ZOE 06/12) — « Toute la journée » + « 1 h » : la durée seule.
    // 663 (G2 + D2 du contrôle de ZOE) — promenade à heure précise : UNE ligne, le créneau écrit comme partout
    // (« Aujourd'hui · 23 h–0 h (dim. 13 déc.) »), jamais « Du 12 déc. au 13 déc. » pour une balade d'une heure.
    final walk663 = walkSlotOfBooking663(_booking);
    final slot = walk663.isEmpty && bookingShowsSlot655(_booking, durationMinutes: _durationMinutesForDisplay)
        ? BookingDateFormat.localizedTime(_booking.timeSlot)
        : '';
    final duration = _durationLabel;

    String? range;
    if (walk663.isNotEmpty) {
      range = walk663;
    } else if (startDay.isNotEmpty && endDay.compareTo(startDay) > 0) {
      range = dateRange651(serviceDay: startDay, endDay: endDay);
    } else if (start.isNotEmpty && end.isNotEmpty && start != end) {
      range = 'agr569_from_to'.trParams({'start': start, 'end': end});
    } else if (start.isNotEmpty) {
      range = 'agr569_on_day'.trParams({'date': start});
    } else if (end.isNotEmpty) {
      range = 'agr569_on_day'.trParams({'date': end});
    }

    final rows = <Widget>[
      if (range != null)
        BookingInfoRow(
          icon: Icons.event_rounded,
          label: 'agr569_section_dates'.tr,
          value: range,
          accent: accent,
        ),
      if (slot.isNotEmpty)
        BookingInfoRow(
          icon: Icons.schedule_rounded,
          label: 'agr569_slot'.tr,
          value: slot,
          accent: accent,
        ),
      if (duration != null)
        BookingInfoRow(
          icon: Icons.timelapse_rounded,
          label: 'agr569_duration'.tr,
          value: duration,
          accent: accent,
        ),
      if (_booking.cancelledAt != null && _booking.cancelledAt!.isNotEmpty)
        BookingInfoRow(
          icon: Icons.event_busy_rounded,
          label: 'booking_agreement_cancelled_at_label'.tr,
          value: _formatDateTime(_booking.cancelledAt!),
          accent: accent,
        ),
    ];
    if (rows.isEmpty) return const SizedBox.shrink();

    return _section(accent, 'agr569_section_dates'.tr, rows);
  }

  // ── bloc Service ──────────────────────────────────────────────────
  Widget _buildServiceCard(Color accent) {
    // 677 — selon QUI LIT : « Chez moi » pour le propriétaire, « Chez le propriétaire » pour le prestataire ; rien
    // quand personne n'a choisi.
    final String venueLabel = serviceLocationFamily(_booking.serviceType) != ServiceLocationFamily.sitting
        ? '' // « Lieu de la garde » : une garde seulement, comme avant
        : carePlaceLine677(
            serviceType: _booking.serviceType,
            location: _agreementPlace677 ?? bookingPlace677(_booking),
            chosen: true,
            viewerIsOwner: _isOwnerView,
          );

    final petNames = _booking.pets.isNotEmpty
        ? _booking.pets
            .map((p) => p.petName.trim())
            .where((n) => n.isNotEmpty)
            .join(' · ')
        : _booking.petName.trim();

    final rows = <Widget>[
      if ((_booking.serviceType ?? '').isNotEmpty)
        BookingInfoRow(
          icon: _serviceTypeIcon677(_booking.serviceType!),
          label: 'booking_agreement_service_type_label'.tr,
          value: _localizedServiceType(_booking.serviceType!),
          accent: accent,
        ),
      if (venueLabel.isNotEmpty)
        BookingInfoRow(
          icon: Icons.home_rounded,
          label: 'house_sitting_venue_label'.tr,
          value: venueLabel,
          accent: accent,
        ),
      if (petNames.isNotEmpty)
        BookingInfoRow(
          icon: Icons.pets_rounded, // 677 — la patte (avant : un lapin, même pour un chien)
          label: _booking.pets.length > 1
              ? 'agr569_pets'.tr
              : 'bookings_detail_pet_label'.tr,
          value: petNames,
          accent: accent,
        ),
      if ((_booking.sitter.city ?? '').trim().isNotEmpty)
        BookingInfoRow(
          icon: Icons.location_on_rounded,
          label: 'booking_agreement_city_label'.tr,
          value: _booking.sitter.city!,
          accent: accent,
        ),
      if (_booking.specialInstructions != null &&
          _booking.specialInstructions!.trim().isNotEmpty)
        BookingInfoRow(
          icon: Icons.sticky_note_2_rounded,
          label: 'booking_agreement_special_instructions_label'.tr,
          value: _booking.specialInstructions!,
          accent: accent,
        ),
      if (_booking.cancellationReason != null &&
          _booking.cancellationReason!.trim().isNotEmpty)
        BookingInfoRow(
          icon: Icons.info_outline_rounded,
          label: 'booking_agreement_cancellation_reason_label'.tr,
          value: _booking.cancellationReason!,
          accent: accent,
        ),
    ];

    final desc = _booking.description.trim();
    if (desc.isNotEmpty) rows.add(_buildDescription(desc, accent));

    if (rows.isEmpty) return const SizedBox.shrink();
    return _section(accent, 'agr569_section_service'.tr, rows);
  }

  Widget _buildDescription(String desc, Color accent) {
    const threshold = 150;
    final isLong = desc.length > threshold;
    final shown = (!isLong || _descExpanded)
        ? desc
        : '${desc.substring(0, threshold).trimRight()}…';
    return Padding(
      padding: EdgeInsets.only(top: 4.h),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          InterText(
            text: 'bookings_detail_description_label'.tr,
            fontSize: 12.sp,
            color: G662.soft(context),
          ),
          SizedBox(height: 4.h),
          InterText(
            text: shown,
            fontSize: 12.5.sp,
            fontWeight: FontWeight.w500,
            color: AppColors.textPrimary(context),
          ),
          if (isLong)
            GestureDetector(
              onTap: () => setState(() => _descExpanded = !_descExpanded),
              behavior: HitTestBehavior.opaque,
              child: Padding(
                padding: EdgeInsets.only(top: 6.h, bottom: 2.h),
                child: InterText(
                  text: _descExpanded
                      ? 'agr569_see_less'.tr
                      : 'agr569_see_more'.tr,
                  fontSize: 12.sp,
                  fontWeight: FontWeight.w700,
                  color: accent,
                ),
              ),
            ),
        ],
      ),
    );
  }

  // ── bloc Prix (façon reçu) ────────────────────────────────────────
  Widget _buildPriceCard(Color accent) {
    final p = _agreementPricing ?? _booking.pricing;
    final tier = (p?.pricingTier ?? '').toLowerCase();
    final base = _basePrice ?? p?.resolvedBaseAmount ?? 0.0;
    final fee = _platformFee ?? _calculatePlatformFee(base);
    final total = _finalTotal ?? _calculateFinalTotal(base, fee);
    // 667 — « animal en plus » : lu du serveur, pour le propriétaire comme pour
    // le prestataire. Incohérent avec le total : aucune ligne.
    final ExtraPets667? extraAsked = p?.extraPets ?? _booking.pricing?.extraPets;
    final double? service667 =
        extraAsked == null ? null : serviceOnly667(total: total, fee: fee, base: base, extra: extraAsked);
    final ExtraPets667? extra = service667 == null ? null : extraAsked;

    // 655 (audit 31) — plus de « Palier tarifaire » (jargon) : l'unité est
    // déjà dans le tarif (« 39,60 € / jour »).
    const String? tierLabel = null;
    String? rateLabel = _formattedRate(p);
    final hours = p?.totalHours;
    // Une ligne n'a de sens que si elle correspond au palier facturé :
    // heures pour « à l'heure », jours pour journée / semaine / mois.
    final showHours = tier == 'hourly' && hours != null && hours > 0;
    // 650f (ZOE, vu à l'écran : visite affichée « Total jours 4 ») — la
    // quantité facturée dans SA vraie unité : visites, balades, nuits, jours.
    final qty = tier == 'hourly' ? null : AgreementQty650.of(p);
    // 667 (BOB) — « tarif » puis « jours » ne s'écrivent que si le tarif fois le
    // nombre RETOMBE sur le prix du service ([agreementRate667]). Une semaine ou
    // un mois : le tarif annoncé, jamais un tarif recalculé (« 14,29 € /
    // semaine »). Sinon, le prix du service et le total suffisent.
    final double service = service667 ?? base;
    if (tier != 'hourly') {
      final double? r = agreementRate667(tier: tier, applied: p?.appliedRate, count: qty?.count ?? 0, service: service, fee: fee);
      rateLabel = r == null ? null : _formattedRate(p, overrideRate: r);
    }
    final bool showDays = qty != null && rateLabel != null;
    final qtyLabel = switch (qty?.unit) {
      'visit' => 'agr650_total_visits'.tr,
      'walk' => 'agr650_total_walks'.tr,
      'night' => 'agr650_total_nights'.tr,
      _ => 'booking_agreement_total_days_label'.tr,
    };

    final totalLabel =
        _isOwnerView ? 'agr569_you_pay'.tr : 'agr569_owner_pays'.tr;
    final netLabel = _isOwnerView
        ? 'agr569_provider_receives'.tr
        : 'agr569_you_receive'.tr;

    return BookingCard(
      accent: accent,
      margin: EdgeInsets.zero,
      padding: EdgeInsets.all(16.w),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('agr569_section_price'.tr, style: T661.title(context, 18)),
          SizedBox(height: 12.h),
          // 655 (lot 5) — gardien / promeneur : l'échéance du « payer plus tard ».
          if (!_isOwnerView)
            PayDue655(
              key: const Key('pay655_due_agreement_provider'),
              payLater: _booking.payLater,
              provider: true,
              color: accent,
              padding: EdgeInsets.only(bottom: 12.h),
            ),
          if (tierLabel != null)
            _receiptRow('booking_agreement_pricing_tier_label'.tr, tierLabel,
                muted: true),
          if (rateLabel != null)
            _receiptRow('agr569_rate_label'.tr, rateLabel, muted: true),
          if (showHours)
            _receiptRow('booking_agreement_total_hours_label'.tr,
                _trimNumber(hours), muted: true),
          if (showDays)
            _receiptRow(qtyLabel, '${qty.count}', muted: true),
          if (tierLabel != null || rateLabel != null || showHours || showDays)
            const Divider662(),
          _receiptRow('booking_agreement_base_price_label'.tr,
              _formatPrice(service667 ?? base)),
          if (extra != null)
            KeyedSubtree(
              key: const ValueKey<String>('xpet667_row'),
              child: _receiptRow(extra.label, '+ ${_formatPrice(extra.total)}'),
            ),
          _receiptRow('booking_agreement_platform_fee_label'.tr,
              _formatPrice(fee),
              muted: true),
          if (_netToProvider != null && _netToProvider! > 0)
            _receiptRow(netLabel, _formatPrice(_netToProvider!), muted: true),
          // 661 (PAM, 2e passe) — total du kit : filet, libellé et montant
          // anthracite gras (jamais rouge : le rouge se lit « erreur »).
          const Divider662(vertical: 6),
          AmountRow662(label: totalLabel, value: _formatPrice(total), total: true),
        ],
      ),
    );
  }

  // 661 (PAM, 2e passe) — ligne de montant du kit (chiffres alignés).
  Widget _receiptRow(String label, String value, {bool muted = false}) {
    return AmountRow662(label: label, value: value);
  }

  Widget _section(Color accent, String title, List<Widget> rows) {
    return BookingCard(
      accent: accent,
      margin: EdgeInsets.zero,
      padding: EdgeInsets.fromLTRB(16.w, 16.h, 16.w, 8.h),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: T661.title(context, 18)),
          SizedBox(height: 14.h),
          ...rows,
        ],
      ),
    );
  }

  // ── barre d'action collante ───────────────────────────────────────
  Widget _buildActionBar(Color accent) {
    final total = _finalTotal ??
        _calculateFinalTotal(
          _basePrice ?? 0,
          _platformFee ?? _calculatePlatformFee(_basePrice ?? 0),
        );
    final currency =
        _currency ?? _booking.pricing?.currency ?? _booking.sitter.currency;

    final children = <Widget>[];
    // 661 (B) — téléphone + adresse du propriétaire : plus demandés avant
    // « Publier », donc rappelés ici tant qu'ils manquent (le gardien en a
    // besoin le jour J). Rien quand ils sont là.
    // 661 (PAM, 2e passe) — la carte est désormais DANS la page (sous
    // l'état) : la barre du bas ne garde que l'action du moment.

    if (_canPay) {
      // 655 — « réserver, payer plus tard » : l'échéance au-dessus du bouton.
      children.add(PayDue655(
        payLater: _booking.payLater,
        padding: EdgeInsets.only(bottom: 6.h),
      ));
      // Sprint 7 step 1 — remise fidélité.
      children.add(
        Builder(
          builder: (context) {
            final ctrl = Get.isRegistered<LoyaltyController>()
                ? Get.find<LoyaltyController>()
                : Get.put(LoyaltyController());
            return Obx(() {
              if (!ctrl.hasDiscountAvailable.value) {
                return const SizedBox.shrink();
              }
              return CheckboxListTile(
                dense: true,
                contentPadding: EdgeInsets.zero,
                activeColor: accent,
                value: ctrl.useLoyaltyCreditForNextPayment.value,
                onChanged: (v) =>
                    ctrl.useLoyaltyCreditForNextPayment.value = v ?? false,
                title: InterText(
                  text: 'loyalty_use_credit'.tr,
                  fontSize: 12.5.sp,
                  fontWeight: FontWeight.w600,
                  color: AppColors.textPrimary(context),
                ),
                controlAffinity: ListTileControlAffinity.leading,
              );
            });
          },
        ),
      );
      // v565 (point 27) — entrée claire « J'ai un code ».
      // 606 — jamais sur iOS (refus Apple 3.1.1 : codes maison).
      if (houseCodesAllowed()) {
      children.add(
        Align(
          alignment: Alignment.centerRight,
          child: Link662(
            icon: Icons.confirmation_number_outlined,
            label: 'v565_promo_have_code'.tr,
            color: U661.accentText(context, accent),
            onTap: () async {
              // 606 — double garde au point d'appel (refus Apple 3.1.1).
              if (!houseCodesAllowed()) return;
              final ok = await showPromoCodeSheet(context, accent: accent);
              if (ok && mounted) {
                try {
                  if (Get.isRegistered<LoyaltyController>()) {
                    await Get.find<LoyaltyController>().load();
                  }
                } catch (_) {/* best-effort */}
                if (mounted) setState(() {});
              }
            },
          ),
        ),
      );
      }
      children.add(
        // 661 (PAM, 2e passe) — bouton principal à plat du kit.
        Primary661(
          label: 'payment_pay_with_card'.tr.replaceAll(
                '@amount',
                CurrencyHelper.format(currency, total),
              ),
          accent: accent,
          loading: _isBusy,
          onTap: _isBusy ? null : () => _agreeAndPayWithStripe(total),
        ),
      );
      if (AppConstants.showPayPalOption) {
        children.add(SizedBox(height: 10.h));
        children.add(
          CustomButton(
            title: 'payment_pay_with_paypal'.tr.replaceAll(
                  '@amount',
                  CurrencyHelper.format(currency, total),
                ),
            onTap: _isBusy ? null : () => _agreeAndPayWithPaypal(total),
            bgColor: G662.surface(context),
            textColor: G662.deep(context),
            borderColor: G662.outline(context),
            height: 48.h,
            radius: 48.r,
          ),
        );
      }
    } else {
      // 08/12 (§3) — l'action principale de la personne connectée, si elle a
      // quelque chose à faire (montrer le code, saisir le code, répondre…).
      final hub = _hub0812;
      // Le paiement garde son propre chemin (`_canPay`, accord serveur).
      final payStep = hub.situation == Hub0812Situation.toPay ||
          hub.situation == Hub0812Situation.paymentFailed;
      // 661 (Daniel 11/12) — UNE action par étape, ici, toujours visible :
      // propriétaire « Montrer mon code » → « Confirmer la récupération » →
      // « Suivre Rex en direct » → « Confirmer le retour » ; prestataire
      // « Répondre » → « Saisir le code » → « J'ai rendu Rex » (même avant la
      // fin prévue : une promenade peut finir plus tôt). Terminée : l'avis et
      // les reçus sont dans la page, pas de bouton ici.
      if (!payStep && hub.situation != Hub0812Situation.done) {
        final act = hubPrimaryAction0812(context, _booking, hub,
            role: _isOwnerView ? 'owner' : _viewerRole,
            accent: accent,
            openDetail: (_) {});
        if (act.primary) {
          children.add(Padding(
            padding: EdgeInsets.only(bottom: 10.h),
            child: ResaAction667(
              key: const ValueKey<String>('bh0812_fiche_primary'),
              label: act.label,
              icon: act.icon,
              accent: accent,
              onPressed: () async {
                await act.run();
                if (mounted) await _refreshAll(silent: true);
              },
            ),
          ));
        }
      }
      // 661 (PAM, 2e passe — ZOE r27/r28) — plus de ligne « Aucune action à
      // faire » ni de bouton « Actualiser » dans la barre : l'état est déjà en
      // tête de page et « Actualiser » reste dans l'en-tête (et en tirant la
      // liste). Sans action, la barre disparaît.
    }
    if (children.isEmpty) return const SizedBox.shrink();

    // 667 — barre crème, coins hauts 26, ombre douce du rôle vers le haut.
    return Container(
      decoration: resaBottomBarDecoration667(context, accent),
      // ⚠️ dégagement bas UNIQUE de l'app (utils/bottom_inset.dart) : la barre
      // n'est pas dans un SafeArea → appBottomInset, jamais doublé (le scroll
      // ne l'applique plus).
      padding: EdgeInsets.fromLTRB(
        16.w,
        12.h,
        16.w,
        12.h + appBottomInset(context),
      ),
      child: Column(mainAxisSize: MainAxisSize.min, children: children),
    );
  }
}

/// Squelette de chargement simple (aucune dépendance) — même esprit que
/// `BookingLoadingList` du kit Réservations, adapté au détail.
class _AgreementSkeleton extends StatefulWidget {
  final Color accent;
  const _AgreementSkeleton({required this.accent});

  @override
  State<_AgreementSkeleton> createState() => _AgreementSkeletonState();
}

class _AgreementSkeletonState extends State<_AgreementSkeleton>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1100),
  )..repeat(reverse: true);

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  Widget _bone(double w, double h) => Container(
        width: w,
        height: h,
        decoration: BoxDecoration(
          color: G662.quiet(context),
          borderRadius: BorderRadius.circular(8.r),
        ),
      );

  Widget _card(List<Widget> children) => BookingCard(
        accent: widget.accent,
        padding: EdgeInsets.all(16.w),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: children,
        ),
      );

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _c,
      builder: (context, _) {
        return Opacity(
          opacity: 0.55 + 0.45 * _c.value,
          child: ListView(
            padding: EdgeInsets.fromLTRB(16.w, 14.h, 16.w, 24.h),
            children: [
              _card([
                Row(
                  children: [
                    Container(
                      width: 52.w,
                      height: 52.w,
                      decoration: BoxDecoration(
                        color: G662.soft(context)
                            .withValues(alpha: 0.14),
                        shape: BoxShape.circle,
                      ),
                    ),
                    SizedBox(width: 12.w),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _bone(70.w, 12.h),
                        SizedBox(height: 8.h),
                        _bone(140.w, 16.h),
                      ],
                    ),
                  ],
                ),
                SizedBox(height: 14.h),
                _bone(110.w, 20.h),
              ]),
              SizedBox(height: 12.h),
              _card([
                _bone(90.w, 14.h),
                SizedBox(height: 14.h),
                _bone(double.infinity, 12.h),
                SizedBox(height: 10.h),
                _bone(200.w, 12.h),
              ]),
              SizedBox(height: 12.h),
              _card([
                _bone(120.w, 14.h),
                SizedBox(height: 14.h),
                _bone(double.infinity, 12.h),
                SizedBox(height: 10.h),
                _bone(180.w, 12.h),
                SizedBox(height: 16.h),
                _bone(double.infinity, 44.h),
              ]),
            ],
          ),
        );
      },
    );
  }
}
