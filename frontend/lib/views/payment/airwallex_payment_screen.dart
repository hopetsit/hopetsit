import 'package:hopetsit/utils/duration_label656.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/utils/service_day650.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/controllers/airwallex_payment_controller.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/currency_helper.dart';
// v568 — libellé partagé « VISA •••• 4242 » (écran Mes cartes).
import 'package:hopetsit/views/pet_owner/payments/saved_cards_screen.dart'
    show savedCardLabel;
// v569 — kit d'habillage des écrans de paiement (design uniquement).
import 'package:hopetsit/views/payment/widgets/payment_ui_kit.dart';
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/rounded_text_button.dart';
import 'package:intl/intl.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/booking_date_format.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/views/payment/money0812.dart';
import 'package:hopetsit/views/payment/widgets/price_recap0812.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';

/// v23.1 part 64 — Écran de paiement de réservation, pure Airwallex.
///
/// Précédemment nommé `StripePaymentScreen` (conservé pour la transition
/// post-purge en v21.1.1). Renommé en `AirwallexPaymentScreen` puisque
/// Stripe est totalement supprimé du projet et qu'on ne fait que de
/// l'Airwallex HPP via WebView.
///
/// L'écran affiche un loader brandé et auto-lance la HPP Airwallex en
/// arrière-plan (depuis v23.1 part 62) — l'utilisateur va direct du
/// booking au formulaire sécurisé Airwallex.
class AirwallexPaymentScreen extends StatefulWidget {
  final BookingModel booking;
  final double totalAmount;
  final String? currency;

  /// Optional explicit provider type ('walker' or 'sitter'). When null, the
  /// type is inferred from `booking.serviceType`.
  final String? providerType;

  const AirwallexPaymentScreen({
    super.key,
    required this.booking,
    required this.totalAmount,
    this.currency,
    this.providerType,
  });

  @override
  State<AirwallexPaymentScreen> createState() => _AirwallexPaymentScreenState();
}

class _AirwallexPaymentScreenState extends State<AirwallexPaymentScreen> {
  late final AirwallexPaymentController _controller;
  // v23.1 — "Save my card" checkbox state.
  final RxBool _saveCard = false.obs;
  // v23.1 part 39 — saved cards loaded from /owner/payments/methods
  final RxList<Map<String, dynamic>> _savedCards = <Map<String, dynamic>>[].obs;
  final RxnString _selectedCardId = RxnString();
  final RxBool _loadingCards = false.obs;
  // v568 — libellé de la carte présélectionnée (« VISA •••• 4242 »), affiché
  // avant l'ouverture de la page sécurisée pour que l'utilisateur voie que
  // sa carte est bien connue.
  final RxString _savedCardLabel = ''.obs;

  // v23.1 part 62 — Auto-launch the Airwallex HPP as soon as the screen
  // mounts so the user goes : tap "Payer" → branded loader → HPP →
  // success page. The manual recap screen with "Payer" button is hidden.
  // Daniel asked for this : "je peux avoir que la page 11 et 13 c plus
  // propre tu peux le faire ?". Old recap screen kept as fallback if
  // auto-launch fails.

  @override
  void initState() {
    super.initState();
    final tag = 'airwallex_payment_${widget.booking.id}';
    if (Get.isRegistered<AirwallexPaymentController>(tag: tag)) {
      Get.delete<AirwallexPaymentController>(tag: tag);
    }
    _controller = Get.put(
      AirwallexPaymentController(
        booking: widget.booking,
        totalAmount: widget.totalAmount,
        currency: widget.currency ??
            widget.booking.pricing?.currency ??
            widget.booking.sitter.currency,
      ),
      tag: tag,
    );
    track654(kEvPayOpen654, path: kFunnelPathPayment654); // 654 — mesure
    // 08/12 (lot B) — le total changé côté serveur au moment de payer est
    // montré AVANT la page sécurisée, avec un nouvel accord explicite.
    _controller.onTotalChanged0812 = (change) async {
      if (!mounted) return false;
      final ok = await showTotalChangedSheet0812(context, change: change, accent: _accent());
      if (ok && mounted) setState(() => _shownTotalOverride0812 = change.next);
      return ok;
    };
    // v23.1 part 39 — charge les saved cards au mount.
    // 08/12 (lot B) — essai réel « 5 € tapés, 18 € payés » : PLUS de lancement
    // automatique de la page de paiement (v23.1 part 62). Le propriétaire voit
    // d'abord le récapitulatif (animal, personne, service, créneau, budget
    // indiqué, prix convenu, frais, total) relu sur le serveur, puis appuie
    // lui-même sur « Payer [total] ».
    _loadSavedCards();
    _loadSummary0812();
  }

  // ── 08/12 (lot B) — prix relu sur le serveur ─────────────────────────────
  Map<String, dynamic>? _summary0812;
  bool _summaryLoading0812 = true;

  /// Total accepté dans la feuille « Le total a changé » (sinon null).
  double? _shownTotalOverride0812;

  String get _currency0812 => (widget.currency ??
          widget.booking.pricing?.currency ??
          widget.booking.sitter.currency)
      .toUpperCase();

  PriceRecap0812? get _recap0812 =>
      PriceRecap0812.fromSummary(_summary0812) ??
      PriceRecap0812.fromPricing(widget.booking.pricing, widget.totalAmount, _currency0812);

  /// Total affiché sur le bouton « Payer » : celui du serveur quand il est
  /// connu, sinon celui reçu par l'écran (ancien serveur, réseau coupé).
  double get _shownTotal0812 {
    final o = _shownTotalOverride0812;
    if (o != null) return o;
    final r = PriceRecap0812.fromSummary(_summary0812);
    return r?.total ?? widget.totalAmount;
  }

  /// Le serveur annonce un total différent de celui de l'écran précédent.
  double? get _changedFrom0812 {
    final r = PriceRecap0812.fromSummary(_summary0812);
    if (r == null || !totalsDiffer0812(r.total, widget.totalAmount)) return null;
    return widget.totalAmount;
  }

  bool get _alreadyPaid0812 =>
      (_summary0812?['paymentStatus'] ?? '').toString().toLowerCase() == 'paid';

  Future<void> _loadSummary0812() async {
    setState(() => _summaryLoading0812 = true);
    try {
      final api = Get.isRegistered<ApiClient>() ? Get.find<ApiClient>() : ApiClient();
      final r = await api.get('/bookings/${widget.booking.id}/price-summary', requiresAuth: true);
      if (r is Map) _summary0812 = Map<String, dynamic>.from(r);
    } catch (e, st) {
      // Ancien serveur (404) ou réseau : repli sur le prix porté par la
      // réservation ; le montant réel est de toute façon recontrôlé à la
      // création du paiement (feuille « Le total a changé »).
      AppLog655.warn('LOAD_FAILED', screen: 'paiement_recap0812', error: e, stack: st);
    } finally {
      if (mounted) setState(() => _summaryLoading0812 = false);
    }
  }

  Future<void> _loadSavedCards() async {
    _loadingCards.value = true;
    try {
      final repo = Get.find<OwnerRepository>();
      final cards = await repo.getOwnerPaymentMethods();
      _savedCards.assignAll(cards);
      // v23.1 part 55 — fix Daniel "saved card list visible mais HPP
      // s'ouvre quand même". Root cause : the UI defaulted to "Payer
      // avec une nouvelle carte" being checked (`_selectedCardId.value
      // == null`), which meant tapping "Payer" without explicitly
      // selecting a saved card sent no consent_id to the backend → no
      // server-side confirm → HPP opened. Now we auto-select the first
      // saved card as soon as the list loads, so the user just taps
      // "Payer" and gets the fast path. They can still switch to "new
      // card" by tapping that radio.
      // v568 — la liste arrive déjà triée par le serveur, carte PAR DÉFAUT en
      // tête (choix de l'utilisateur dans « Mes cartes »), ce qui remplace
      // l'ancien « première de la liste » arbitraire.
      if (cards.isNotEmpty) {
        final preferred = cards.firstWhere(
          (c) => c['isDefault'] == true,
          orElse: () => cards.first,
        );
        final firstId = (preferred['id'] ?? '').toString();
        if (firstId.isNotEmpty) {
          _selectedCardId.value = firstId;
          _savedCardLabel.value = savedCardLabel(preferred);
        }
      }
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'airwallex_payment_screen', error: e, stack: st);
      _savedCards.clear();
    } finally {
      _loadingCards.value = false;
    }
  }

  bool get _isWalker {
    final explicit = widget.providerType?.toLowerCase();
    if (explicit == 'walker') return true;
    if (explicit == 'sitter') return false;
    final s = (widget.booking.serviceType ?? '').toLowerCase();
    return s.contains('dog_walking') || s.contains('walking');
  }

  bool get _isSitter {
    final explicit = widget.providerType?.toLowerCase();
    if (explicit == 'sitter') return true;
    if (explicit == 'walker') return false;
    if (_isWalker) return false;
    final s = (widget.booking.serviceType ?? '').toLowerCase();
    return s.contains('sitting') ||
        s.contains('day_care') ||
        s.contains('boarding');
  }

  Color _accent() {
    if (_isWalker) return AppColors.walkerAccent;
    if (_isSitter) return AppColors.sitterAccent;
    return AppColors.primaryColor;
  }

  String _providerName() {
    final n = widget.booking.sitter.name;
    return n.isNotEmpty ? n : 'provider_unknown'.tr;
  }

  String _serviceLabel() {
    final raw = (widget.booking.serviceType ?? '').trim();
    if (raw.isEmpty) return '';
    final key = 'service_${raw.toLowerCase().replaceAll(' ', '_')}';
    final translated = key.tr;
    if (translated != key) return translated;
    return raw
        .replaceAll('_', ' ')
        .replaceAll('-', ' ')
        .trim()
        .split(' ')
        .where((w) => w.isNotEmpty)
        .map((w) => w[0].toUpperCase() + w.substring(1))
        .join(' ');
  }

  String _formatDate(String raw, String lang) {
    // 650f — jour rendu par le serveur (au lieu de la garde) : il prime.
    final known = ServiceDay650.shown(
      day: widget.booking.serviceDay,
      inst: widget.booking.dayOnly == null ? null : DateTime.tryParse(raw),
      dayOnly: widget.booking.dayOnly,
    );
    if (known != null) return DateFormat.yMMMEd(lang).format(known);
    if (raw.isEmpty) return '';
    if (raw.contains('T') || raw.contains('-')) {
      try {
        // 650c — jour « nu » (minuit UTC) lu tel quel : voir BookingDateFormat.
        final dt = BookingDateFormat.dayOrLocal650(DateTime.parse(raw));
        return DateFormat.yMMMEd(lang).format(dt); // 650e — ordre de la langue
      } catch (_) {}
    }
    return raw;
  }

  String _formatTime(String raw, String lang) {
    if (raw.isEmpty) return '';
    // 657 — une seule mise en forme de l'heure (TimePhrase656) : « 8 h »,
    // « 8:00 AM », « 8:00 Uhr »…
    final t = TimePhrase656.parse(raw);
    if (t != null) {
      return TimePhrase656.clock(t.h, t.m, lang.split(RegExp('[-_]')).first);
    }
    // 607 (ZOE) — créneau nommé (« morning », « All Day »…) traduit.
    return BookingDateFormat.namedSlot(raw, lang) ?? raw;
  }

  String _dateLabel() {
    final lang = Get.locale?.languageCode ?? 'fr';
    final date = _formatDate(widget.booking.date.trim(), lang);
    final time = _formatTime(widget.booking.timeSlot.trim(), lang);
    final duration = widget.booking.duration;
    final buf = StringBuffer();
    if (date.isNotEmpty) buf.write(date);
    if (time.isNotEmpty) {
      if (buf.isNotEmpty) buf.write(' · ');
      buf.write(time);
    }
    if (duration != null && duration > 0) {
      if (buf.isNotEmpty) buf.write(' · ');
      buf.write(minutesLabel656(duration)); // 656 — « 1 h », plus « 60 min »
    }
    return buf.toString();
  }

  // v23.1 part 58 — track whether the payment succeeded so we know if a
  // pop = user-cancel (→ void the PI) vs payment-screen replaced by
  // PaymentResultScreen on success (→ no cleanup needed, controller did
  // the work).
  final bool _paymentSucceeded = false;

  Future<void> _voidIntentIfNeeded() async {
    if (_paymentSucceeded) return;
    // ZOE 654 — la banque a accepté le paiement (confirmation en cours ou
    // faite) : retour arrière, flèche ou « Annuler » ne touchent JAMAIS à
    // l'intention (avant : le serveur la détachait d'une réservation payée).
    if (_controller.gatewaySucceeded654) return;
    // 08/12 (lot B) — on relit d'abord l'état RÉEL : un paiement payé ou en
    // cours de finalisation chez Airwallex n'est jamais annulé sur un simple
    // retour d'écran. Lecture impossible → on n'annule pas (l'intention
    // expire seule chez Airwallex).
    final st = await _serverPayState0812();
    if (st == null || st == _PayState0812.paid || st == _PayState0812.settling) return;
    try {
      final repo = Get.find<OwnerRepository>();
      await repo.cancelPaymentIntent(bookingId: widget.booking.id);
    } catch (_) {
      // Soft-fail — even if the cancel call errors, we still pop the screen.
      // The PI will expire on Airwallex side anyway.
    }
  }

  Future<void> _onCancelTap() async {
    await _voidIntentIfNeeded();
    if (mounted) Get.back();
  }

  // v23.1 part 131 — Phase 6 audit P6-9 : guard explicite contre le
  // double-tap. AVANT le seul rempart était `_controller.isProcessing`
  // côté UI, mais entre le 1er tap et le moment où isProcessing passe à
  // true (qui requiert une frame Obx), un 2e tap rapide pouvait lancer
  // un 2e createPaymentIntent → 2 PI Airwallex pour la même booking.
  // Le flag local est SYNCHRONE → bloque immédiatement.
  bool _payTapInFlight = false;

  Future<void> _onPayTap() async {
    if (_payTapInFlight) return;
    _payTapInFlight = true;
    try {
      // v21.1.1 — Airwallex HPP collecte la carte directement dans son webview.
      // Plus besoin de billingDetails côté Flutter.
      // v23.1 — pass saveCard checkbox state for payment_consent attach.
      // v23.1 part 40 — fix Daniel : pass selectedConsentId si user a choisi
      // une carte saved → backend pre-fill la carte sur HPP.
      // 08/12 (lot B) — le montant demandé = le total affiché sur le bouton.
      _controller.agreedTotal0812 = _shownTotal0812;
      await _controller.initiateAndConfirmPayment(
        saveCard: _saveCard.value,
        selectedConsentId: _selectedCardId.value,
      );
    } finally {
      _payTapInFlight = false;
    }
    // v23.1 part 62 — when control returns here, either the HPP was
    // cancelled by the user or it failed (success path replaces the
    // screen via Get.off → PaymentResultScreen so we don't reach here).
    // Pop the screen so the user goes straight back instead of seeing
    // a stuck loader.
    // 654 — paiement accepté par la banque : l'écran de résultat remplace
    // celui-ci (`Get.off`). Pendant sa transition cet écran est encore monté :
    // sans cette garde, on annulait l'intention d'une réservation payée et le
    // `Get.back()` pouvait refermer l'écran de résultat.
    if (_controller.gatewaySucceeded654 || _controller.resultShown654) return;
    // 654 (A2) — e-mail à confirmer : on RESTE ici, avec le message et son
    // bouton (avant : `Get.back()` refermait l'écran du code).
    if (_controller.emailNeeded.value) return;
    if (!mounted || _controller.isProcessing.value) return;
    // 08/12 (lot B) — retour de la page sécurisée sans succès annoncé : on ne
    // conclut rien sur le retour d'écran, on relit l'état du serveur.
    final st = await _serverPayState0812();
    final id = _controller.lastIntentId0812;
    if ((st == _PayState0812.paid || st == _PayState0812.settling) && id != null && id.isNotEmpty) {
      final shown = await _controller.recheckPaid654(paymentIntentId: id);
      if (shown || !mounted) return;
      CustomSnackbar.showInfo(title: 'pay569_title'.tr, message: 'pay654_pending_body'.tr);
      return;
    }
    // Rien n'a été payé : l'intention est libérée et on RESTE sur le
    // récapitulatif (le bouton « Payer » permet de réessayer).
    await _voidIntentIfNeeded();
  }

  /// 08/12 (lot B) — état réel du paiement de la réservation (serveur +
  /// Airwallex), null si illisible.
  Future<_PayState0812?> _serverPayState0812() async {
    try {
      final repo = Get.find<OwnerRepository>();
      final st = await repo
          .getPaymentStatus(bookingId: widget.booking.id)
          .timeout(const Duration(seconds: 8));
      if (paidFromStatus654(st)) return _PayState0812.paid;
      if (st['settling'] == true) return _PayState0812.settling;
      return _PayState0812.notPaid;
    } catch (_) {
      return null;
    }
  }

  @override
  void dispose() {
    // 654 — mesure : écran de paiement quitté sans paiement accepté.
    if (!_controller.gatewaySucceeded654) {
      track654(kEvPayClosed654, path: kFunnelPathPayment654);
      AppLog655.warn('PAY_CLOSED', screen: 'paiement');
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final accent = _accent();
    final currency = _currency0812;
    final recap = _recap0812;
    final total = _shownTotal0812;
    final changedFrom = _changedFrom0812;
    final first = _providerName().trim().split(' ').first;

    // v23.1 part 58 — PopScope ensures that a back-gesture / system back /
    // AppBar back arrow ALSO voids the pending PaymentIntent on the backend
    // (08/12 : seulement après relecture de l'état réel, cf. _voidIntentIfNeeded).
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        await _voidIntentIfNeeded();
        if (mounted) Get.back();
      },
      child: Scaffold(
      backgroundColor: AppColors.scaffold(context),
      appBar: PaySecureAppBar(
        accent: accent,
        title: 'pay569_title'.tr,
        onBack: () async {
          await _voidIntentIfNeeded();
          if (mounted) Get.back();
        },
      ),
      // 08/12 (lot B) — RÉCAPITULATIF AVANT PAIEMENT (cahier « Opetit » §4) :
      // animal, personne choisie, service, créneau, budget indiqué / prix
      // convenu, frais, total, puis « Payer [total] » appuyé par le
      // propriétaire lui-même. Le total vient du serveur.
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                padding: EdgeInsets.fromLTRB(20.w, 8.h, 20.w, 12.h),
                child: Column(
                  children: [
                    SizedBox(height: 8.h),
                    PayAmountHero(
                      label: 'pay569_amount_label'.tr,
                      amount: CurrencyHelper.format(currency, total),
                      accent: accent,
                    ),
                    if (changedFrom != null && !_alreadyPaid0812) ...[
                      SizedBox(height: 12.h),
                      _notice0812(
                        context,
                        key: const Key('m0812_total_updated'),
                        icon: Icons.update_rounded,
                        color: accent,
                        text: 'm0812_updated_banner'
                            .tr
                            .replaceAll('{old}', CurrencyHelper.format(currency, changedFrom))
                            .replaceAll('{new}', CurrencyHelper.format(currency, total)),
                      ),
                    ],
                    if (_alreadyPaid0812) ...[
                      SizedBox(height: 12.h),
                      _notice0812(
                        context,
                        key: const Key('m0812_already_paid'),
                        icon: Icons.check_circle_rounded,
                        color: AppColors.walkerAccent,
                        text: 'm0812_already_paid'.tr,
                      ),
                    ],
                    SizedBox(height: 14.h),
                    _facts0812(context, accent),
                    SizedBox(height: 12.h),
                    if (_summaryLoading0812 && recap == null)
                      Padding(
                        padding: EdgeInsets.symmetric(vertical: 10.h),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            SizedBox(
                              width: 16.w,
                              height: 16.w,
                              child: CircularProgressIndicator(strokeWidth: 2, color: accent),
                            ),
                            SizedBox(width: 10.w),
                            InterText(
                              text: 'm0812_checking_price'.tr,
                              fontSize: 12.5.sp,
                              color: AppColors.textSecondary(context),
                            ),
                          ],
                        ),
                      )
                    else if (recap != null)
                      PriceRecapCard0812(
                        recap: recap,
                        accent: accent,
                        providerFirstName: first,
                      ),
                    // v568 — quand une carte est enregistrée, on l'annonce.
                    Obx(() => _savedCardLabel.value.isEmpty
                        ? const SizedBox.shrink()
                        : Padding(
                            padding: EdgeInsets.only(top: 10.h),
                            child: Row(
                              children: [
                                Icon(Icons.check_circle_rounded,
                                    size: 15.sp, color: accent),
                                SizedBox(width: 8.w),
                                Expanded(
                                  child: InterText(
                                    text: '${'pay569_saved_card_hint'.tr} (${_savedCardLabel.value})',
                                    fontSize: 11.5.sp,
                                    fontWeight: FontWeight.w600,
                                    color: AppColors.textSecondary(context),
                                    height: 1.35,
                                    maxLines: 3,
                                  ),
                                ),
                              ],
                            ),
                          )),
                    SizedBox(height: 14.h),
                    // Pendant l'ouverture de la page sécurisée — ou, 654 (A2),
                    // l'e-mail à confirmer d'abord. Règle GetX : `.value` lus ici.
                    Obx(() {
                      final bool needEmail = _controller.emailNeeded.value;
                      final bool busy = _controller.isProcessing.value;
                      if (needEmail) {
                        return _EmailNeededCard654(
                          accent: accent,
                          busy: busy,
                          onConfirm: _onPayTap,
                        );
                      }
                      if (!busy) return const SizedBox.shrink();
                      return PayLoadingCard(
                        message: 'pay569_connecting'.tr,
                        hint: 'pay569_dont_close'.tr,
                        accent: accent,
                      );
                    }),
                    SizedBox(height: 14.h),
                    PayTrustRow(
                      accent: accent,
                      assurances: [
                        'pay569_trust_encrypted'.tr,
                        'pay569_trust_escrow'.tr,
                      ],
                    ),
                    SizedBox(height: 12.h),
                    InterText(
                      text: 'payment_secured_by_airwallex'.tr,
                      fontSize: 11.sp,
                      color: AppColors.textSecondary(context),
                      textAlign: TextAlign.center,
                      height: 1.4,
                      maxLines: 4,
                    ),
                  ],
                ),
              ),
            ),
            Padding(
              // Boutons du bas : complément du SafeArea (0 sur le Samsung de Daniel).
              padding: EdgeInsets.fromLTRB(20.w, 6.h, 20.w,
                  10.h + appBottomInsetInsideSafeArea(context)),
              child: Obx(() {
                // Règle GetX : les `.value` sont lus DIRECTEMENT ici.
                final bool busy = _controller.isProcessing.value;
                final bool needEmail = _controller.emailNeeded.value;
                final bool canPay = !busy && !needEmail && !_summaryLoading0812 && !_alreadyPaid0812;
                return Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (!_alreadyPaid0812)
                      ProfilePrimaryButton(
                        key: const Key('m0812_pay_button'),
                        label: 'm0812_pay_cta'.tr.replaceAll('{amount}', CurrencyHelper.format(currency, total)),
                        accent: accent,
                        icon: Icons.lock_rounded,
                        loading: busy,
                        onTap: canPay ? _onPayTap : null,
                      ),
                    if (!_alreadyPaid0812) ...[
                      SizedBox(height: 6.h),
                      InterText(
                        text: 'm0812_pay_note'.tr,
                        fontSize: 11.sp,
                        color: AppColors.textSecondary(context),
                        textAlign: TextAlign.center,
                        maxLines: 3,
                      ),
                    ],
                    TextButton(
                      onPressed: busy ? null : () => _onCancelTap(),
                      style: TextButton.styleFrom(
                        foregroundColor: accent,
                        minimumSize: Size(double.infinity, 44.h),
                        shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(16.r)),
                      ),
                      child: PoppinsText(
                        text: _alreadyPaid0812 ? 'common_close'.tr : 'v565_pay_cancel_payment'.tr,
                        fontSize: 14.sp,
                        fontWeight: FontWeight.w700,
                        color: busy ? AppColors.textSecondary(context) : accent,
                      ),
                    ),
                  ],
                );
              }),
            ),
          ],
        ),
      ),
    ),
    );
  }

  /// 08/12 (lot B) — ce qu'on paie, en clair : animal, personne, service, créneau.
  Widget _facts0812(BuildContext context, Color accent) {
    final rows = <(IconData, String, String)>[];
    final pet = widget.booking.petName.trim();
    if (pet.isNotEmpty) rows.add((Icons.pets, 'payment_pet_label'.tr, pet));
    rows.add((Icons.person_rounded, 'm0812_with'.tr, _providerName()));
    final service = _serviceLabel();
    if (service.isNotEmpty) rows.add((Icons.work_outline_rounded, 'm0812_service'.tr, service));
    final slot = _dateLabel();
    if (slot.isNotEmpty) rows.add((Icons.event_outlined, 'm0812_slot'.tr, slot));
    final petAvatar = widget.booking.pets.isNotEmpty ? widget.booking.pets.first.avatar.url : '';
    return Container(
      key: const Key('m0812_facts'),
      width: double.infinity,
      padding: EdgeInsets.all(14.w),
      decoration: BoxDecoration(
        color: AppColors.card(context),
        borderRadius: BorderRadius.circular(16.r),
        boxShadow: AppColors.cardShadow(context),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CircleAvatar(
            radius: 24.r,
            backgroundColor: accent.withValues(alpha: 0.12),
            backgroundImage: petAvatar.isNotEmpty ? NetworkImage(petAvatar) : null,
            child: petAvatar.isNotEmpty ? null : Icon(Icons.pets, color: accent, size: 22.sp),
          ),
          SizedBox(width: 12.w),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                for (final r in rows)
                  Padding(
                    padding: EdgeInsets.symmetric(vertical: 3.h),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(r.$1, size: 15.sp, color: AppColors.textSecondary(context)),
                        SizedBox(width: 8.w),
                        SizedBox(
                          width: 78.w,
                          child: InterText(
                            text: r.$2,
                            fontSize: 12.sp,
                            color: AppColors.textSecondary(context),
                            maxLines: 2,
                          ),
                        ),
                        Expanded(
                          child: InterText(
                            text: r.$3,
                            fontSize: 13.sp,
                            fontWeight: FontWeight.w600,
                            color: AppColors.textPrimary(context),
                            maxLines: 3,
                          ),
                        ),
                      ],
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _notice0812(BuildContext context,
      {Key? key, required IconData icon, required Color color, required String text}) {
    return Container(
      key: key,
      width: double.infinity,
      padding: EdgeInsets.all(12.w),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.10),
        borderRadius: BorderRadius.circular(14.r),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: color, size: 18.sp),
          SizedBox(width: 10.w),
          Expanded(
            child: InterText(
              text: text,
              fontSize: 12.5.sp,
              fontWeight: FontWeight.w600,
              color: AppColors.textPrimary(context),
              height: 1.4,
              maxLines: 5,
            ),
          ),
        ],
      ),
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // v23.1 part 62 — old recap UI kept as private helper in case we need to
  // expose a manual mode again. Currently unused (auto-launch shortcuts
  // straight to the HPP). Left as code reference — not wired up.
  // ─────────────────────────────────────────────────────────────────────────
  // ignore: unused_element
  Widget _legacyRecapBody(BuildContext context, Color accent, String currency) {
    return SafeArea(
        child: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                padding: EdgeInsets.all(20.w),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _buildSummaryCard(context, accent, currency),
                    SizedBox(height: 20.h),
                    // v23.1 part 39 — Section "Mes cartes enregistrées" si > 0.
                    _buildSavedCardsSection(context, accent),
                    _buildInfoBanner(context, accent),
                  ],
                ),
              ),
            ),
            // Sticky pay + cancel buttons at the bottom.
            Padding(
              padding: EdgeInsets.fromLTRB(20.w, 8.h, 20.w, 20.h),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  // v23.1 — "Save my card" checkbox above the pay button.
                  Obx(() => InkWell(
                        onTap: _controller.isProcessing.value
                            ? null
                            : () => _saveCard.value = !_saveCard.value,
                        borderRadius: BorderRadius.circular(8.r),
                        child: Padding(
                          padding: EdgeInsets.symmetric(
                              horizontal: 4.w, vertical: 6.h),
                          child: Row(
                            children: [
                              SizedBox(
                                width: 22.w,
                                height: 22.w,
                                child: Checkbox(
                                  value: _saveCard.value,
                                  onChanged: _controller.isProcessing.value
                                      ? null
                                      : (v) =>
                                          _saveCard.value = v ?? false,
                                  activeColor: accent,
                                  shape: RoundedRectangleBorder(
                                    borderRadius:
                                        BorderRadius.circular(4.r),
                                  ),
                                ),
                              ),
                              SizedBox(width: 10.w),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment:
                                      CrossAxisAlignment.start,
                                  children: [
                                    InterText(
                                      text: 'payment_save_card_label'.tr,
                                      fontSize: 13.sp,
                                      fontWeight: FontWeight.w600,
                                      color: AppColors.textPrimary(context),
                                    ),
                                    SizedBox(height: 2.h),
                                    InterText(
                                      text:
                                          'payment_save_card_subtitle'.tr,
                                      fontSize: 11.sp,
                                      color: AppColors.textSecondary(context),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                      )),
                  SizedBox(height: 8.h),
                  Obx(() => CustomButton(
                        title: _controller.isProcessing.value
                            ? 'payment_processing'.tr
                            : '${'button_pay'.tr} ${CurrencyHelper.format(
                                currency,
                                widget.totalAmount,
                              )}',
                        onTap: _controller.isProcessing.value ? () {} : _onPayTap,
                        bgColor: accent,
                      )),
                  SizedBox(height: 10.h),
                  // v23.1 — explicit Cancel button.
                  // Calls cancel-payment-intent backend so Airwallex PI is
                  // properly voided + booking marked cancelled_by_user.
                  Obx(() => TextButton(
                        onPressed: _controller.isProcessing.value
                            ? null
                            : () => _onCancelTap(),
                        child: Text(
                          'common_cancel'.tr,
                          style: TextStyle(
                            fontSize: 14.sp,
                            color: _controller.isProcessing.value
                                ? AppColors.greyColor
                                : accent,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      )),
                ],
              ),
            ),
          ],
        ),
      );
  }

  Widget _buildSummaryCard(BuildContext context, Color accent, String currency) {
    return Container(
      padding: EdgeInsets.all(16.w),
      decoration: BoxDecoration(
        color: AppColors.card(context),
        borderRadius: BorderRadius.circular(16.r),
        boxShadow: AppColors.cardShadow(context),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CircleAvatar(
                radius: 22.r,
                backgroundColor: accent.withValues(alpha: 0.15),
                child: Icon(Icons.person, color: accent, size: 22.sp),
              ),
              SizedBox(width: 12.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    PoppinsText(
                      text: _providerName(),
                      fontSize: 15.sp,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary(context),
                    ),
                    if (_serviceLabel().isNotEmpty) ...[
                      SizedBox(height: 2.h),
                      InterText(
                        text: _serviceLabel(),
                        fontSize: 12.sp,
                        fontWeight: FontWeight.w400,
                        color: AppColors.textSecondary(context),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
          SizedBox(height: 14.h),
          Divider(color: AppColors.divider(context), height: 1),
          SizedBox(height: 14.h),
          if (_dateLabel().isNotEmpty) ...[
            _summaryRow(
              context,
              icon: Icons.event_outlined,
              label: 'payment_date_label'.tr,
              value: _dateLabel(),
            ),
            SizedBox(height: 10.h),
          ],
          if (widget.booking.petName.isNotEmpty) ...[
            _summaryRow(
              context,
              icon: Icons.pets,
              label: 'payment_pet_label'.tr,
              value: widget.booking.petName,
            ),
            SizedBox(height: 10.h),
          ],
          SizedBox(height: 4.h),
          Divider(color: AppColors.divider(context), height: 1),
          SizedBox(height: 14.h),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              PoppinsText(
                text: 'payment_total_label'.tr,
                fontSize: 14.sp,
                fontWeight: FontWeight.w600,
                color: AppColors.textPrimary(context),
              ),
              PoppinsText(
                text: CurrencyHelper.format(currency, widget.totalAmount),
                fontSize: 18.sp,
                fontWeight: FontWeight.w800,
                color: accent,
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _summaryRow(
    BuildContext context, {
    required IconData icon,
    required String label,
    required String value,
  }) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 18.sp, color: AppColors.textSecondary(context)),
        SizedBox(width: 10.w),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              InterText(
                text: label,
                fontSize: 11.sp,
                fontWeight: FontWeight.w400,
                color: AppColors.textSecondary(context),
              ),
              SizedBox(height: 1.h),
              PoppinsText(
                text: value,
                fontSize: 13.sp,
                fontWeight: FontWeight.w500,
                color: AppColors.textPrimary(context),
              ),
            ],
          ),
        ),
      ],
    );
  }

  /// v23.1 part 39 — Liste les cartes sauvegardées du user. Si vide, retourne
  /// SizedBox. Si présente, permet de tap sur une carte pour la pré-sélectionner
  /// (elle sera utilisée par défaut sur l'HPP Airwallex).
  Widget _buildSavedCardsSection(BuildContext context, Color accent) {
    return Obx(() {
      if (_loadingCards.value) {
        return Padding(
          padding: EdgeInsets.symmetric(vertical: 8.h),
          child: const Center(child: CircularProgressIndicator()),
        );
      }
      if (_savedCards.isEmpty) {
        return const SizedBox.shrink();
      }
      return Container(
        margin: EdgeInsets.only(bottom: 20.h),
        padding: EdgeInsets.all(14.w),
        decoration: BoxDecoration(
          color: AppColors.appBar(context),
          borderRadius: BorderRadius.circular(12.r),
          border: Border.all(
            color: accent.withValues(alpha: 0.20), width: 1,
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(Icons.credit_card_rounded, color: accent, size: 20.sp),
                SizedBox(width: 8.w),
                PoppinsText(
                  text: '${'saved_cards_title'.tr} (${_savedCards.length})',
                  fontSize: 13.sp,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textPrimary(context),
                ),
              ],
            ),
            SizedBox(height: 10.h),
            ..._savedCards.map((card) => _buildSavedCardTile(card, accent)),
            SizedBox(height: 8.h),
            InkWell(
              onTap: () => _selectedCardId.value = null,
              child: Padding(
                padding: EdgeInsets.symmetric(vertical: 6.h, horizontal: 4.w),
                child: Row(
                  children: [
                    Obx(() => Icon(
                          _selectedCardId.value == null
                              ? Icons.radio_button_checked
                              : Icons.radio_button_unchecked,
                          color: accent, size: 20.sp,
                        )),
                    SizedBox(width: 10.w),
                    InterText(
                      text: 'pay_with_new_card'.tr,
                      fontSize: 12.sp,
                      fontWeight: FontWeight.w600,
                      color: AppColors.textPrimary(context),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      );
    });
  }

  Widget _buildSavedCardTile(Map<String, dynamic> card, Color accent) {
    final brand = (card['brand'] ?? '').toString().toUpperCase();
    final last4 = (card['last4'] ?? '').toString();
    final expM = card['expiryMonth'];
    final expY = card['expiryYear'];
    final id = (card['id'] ?? '').toString();
    return Obx(() {
      final isSelected = _selectedCardId.value == id;
      return InkWell(
        onTap: () => _selectedCardId.value = id,
        child: Container(
          margin: EdgeInsets.only(bottom: 6.h),
          padding: EdgeInsets.all(10.w),
          decoration: BoxDecoration(
            color: isSelected
                ? accent.withValues(alpha: 0.10)
                : AppColors.scaffold(context),
            borderRadius: BorderRadius.circular(8.r),
            border: Border.all(
              color: isSelected
                  ? accent
                  : AppColors.divider(context),
              width: isSelected ? 1.5 : 1,
            ),
          ),
          child: Row(
            children: [
              Icon(
                isSelected
                    ? Icons.radio_button_checked
                    : Icons.radio_button_unchecked,
                color: accent,
                size: 20.sp,
              ),
              SizedBox(width: 10.w),
              Container(
                padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 4.h),
                decoration: BoxDecoration(
                  color: AppColors.scaffold(context),
                  borderRadius: BorderRadius.circular(4.r),
                ),
                child: Text(
                  brand.isNotEmpty ? brand : 'CARD',
                  style: TextStyle(
                    fontSize: 10.sp,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textPrimary(context),
                  ),
                ),
              ),
              SizedBox(width: 10.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    InterText(
                      text: '•••• •••• •••• $last4',
                      fontSize: 13.sp,
                      fontWeight: FontWeight.w600,
                    ),
                    if (expM != null && expY != null)
                      InterText(
                        text: 'v565_pay_expires'.trParams({
                          'mm': expM.toString().padLeft(2, '0'),
                          'yy': expY.toString(),
                        }),
                        fontSize: 10.sp,
                        color: AppColors.textSecondary(context),
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
      );
    });
  }

  Widget _buildInfoBanner(BuildContext context, Color accent) {
    return Container(
      padding: EdgeInsets.all(12.w),
      decoration: BoxDecoration(
        color: accent.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(12.r),
        border: Border.all(color: accent.withValues(alpha: 0.25)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(Icons.lock_outline, color: accent, size: 18.sp),
          SizedBox(width: 10.w),
          Expanded(
            child: InterText(
              text: 'payment_secure_info'.tr,
              fontSize: 12.sp,
              fontWeight: FontWeight.w400,
              color: AppColors.textPrimary(context),
            ),
          ),
        ],
      ),
    );
  }
}

/// 654 (A2) — « Un dernier petit pas » : l'e-mail du compte doit être confirmé
/// avant de payer. Le bouton rouvre l'écran du code (un code est renvoyé) ;
/// une fois le code validé, le paiement repart tout seul.
class _EmailNeededCard654 extends StatelessWidget {
  const _EmailNeededCard654({
    required this.accent,
    required this.busy,
    required this.onConfirm,
  });

  final Color accent;
  final bool busy;
  final VoidCallback onConfirm;

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const Key('pay654_email_card'),
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(16.w, 16.h, 16.w, 16.h),
      decoration: BoxDecoration(
        color: AppColors.card(context),
        borderRadius: BorderRadius.circular(20.r),
        border: Border.all(color: accent, width: 1.4),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              Icon(Icons.mark_email_unread_rounded, color: accent, size: 22.sp),
              SizedBox(width: 10.w),
              Expanded(
                child: PoppinsText(
                  text: 'pay654_email_title'.tr,
                  fontSize: 15.sp,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textPrimary(context),
                ),
              ),
            ],
          ),
          SizedBox(height: 8.h),
          InterText(
            text: 'pay654_email_body'.tr,
            fontSize: 13.sp,
            fontWeight: FontWeight.w500,
            color: AppColors.textSecondary(context),
            height: 1.4,
            maxLines: 5,
          ),
          SizedBox(height: 14.h),
          // Bouton du kit (norme boutons : rectangle arrondi, couleur du rôle).
          ProfilePrimaryButton(
            key: const Key('pay654_email_cta'),
            label: 'pay654_email_cta'.tr,
            accent: accent,
            icon: Icons.verified_rounded,
            loading: busy,
            onTap: busy ? null : onConfirm,
          ),
        ],
      ),
    );
  }
}


/// 08/12 — détail du prix (pure, testée) : prix convenu + frais = total.
/// Null si un montant manque ou si la somme ne retombe pas sur le total
/// réellement demandé (on n'affiche jamais un détail faux).
({double base, double fee, double total, int? pct})? priceBreakdown0812(
    BookingPricing? p, double total) {
  if (p == null || !(total > 0)) return null;
  final base = p.basePrice;
  final fee = p.platformFee;
  if (base == null || fee == null || !(base > 0) || fee < 0) return null;
  if ((base + fee - total).abs() > 0.011) return null;
  final pct = fee > 0 ? (fee / base * 100).round() : null;
  return (base: base, fee: fee, total: total, pct: pct);
}

/// 08/12 (lot B) — état réel du paiement relu sur le serveur.
enum _PayState0812 { paid, settling, notPaid }
