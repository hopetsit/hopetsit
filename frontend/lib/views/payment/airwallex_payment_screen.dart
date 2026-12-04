import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/utils/service_day650.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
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
  bool _autoLaunchTried = false;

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
    // v23.1 part 39 — charge les saved cards au mount.
    _loadSavedCards().then((_) {
      // v23.1 part 62 — auto-launch HPP. We wait for cards to load so
      // selectedConsentId can be auto-set to the first saved card if any
      // exists ; the backend now always attaches customer_id anyway, so
      // even an empty cards list goes straight to the HPP that auto-shows
      // the user's Airwallex-side saved cards.
      if (mounted && !_autoLaunchTried) {
        _autoLaunchTried = true;
        // Tiny delay so the loader paints before the WebView opens.
        Future.delayed(const Duration(milliseconds: 250), () {
          if (mounted && !_controller.isProcessing.value) {
            _onPayTap();
          }
        });
      }
    });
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
    } catch (_) {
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
    if (raw.contains('T')) {
      try {
        final dt = DateTime.parse(raw).toLocal();
        final pattern = lang == 'en' ? 'h:mm a' : 'HH:mm';
        return DateFormat(pattern, lang).format(dt);
      } catch (_) {}
    }
    final m = RegExp(r'^(\d{1,2}):(\d{2})\s*(AM|PM)?$',
            caseSensitive: false)
        .firstMatch(raw.trim());
    if (m != null) {
      int h = int.parse(m.group(1)!);
      final mm = int.parse(m.group(2)!);
      final ampm = m.group(3)?.toUpperCase();
      if (ampm == 'PM' && h < 12) h += 12;
      if (ampm == 'AM' && h == 12) h = 0;
      final dt = DateTime(0, 1, 1, h, mm);
      final pattern = lang == 'en' ? 'h:mm a' : 'HH:mm';
      return DateFormat(pattern, lang).format(dt);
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
      buf.write('$duration min');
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
    if (mounted && !_controller.isProcessing.value) {
      await _voidIntentIfNeeded();
      if (mounted) Get.back();
    }
  }

  @override
  void dispose() {
    // 654 — mesure : écran de paiement quitté sans paiement accepté.
    if (!_controller.gatewaySucceeded654) {
      track654(kEvPayClosed654, path: kFunnelPathPayment654);
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final accent = _accent();
    final currency = widget.currency ??
        widget.booking.pricing?.currency ??
        widget.booking.sitter.currency;

    // v23.1 part 58 — PopScope ensures that a back-gesture / system back /
    // AppBar back arrow ALSO voids the pending PaymentIntent on the backend.
    // Without this, the booking stayed in paymentStatus='pending' forever
    // when the user opened the payment screen and bounced out without
    // tapping the explicit "Annuler" button — leaving "Vérifier" / pending
    // pills on candidate profiles.
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        await _voidIntentIfNeeded();
        if (mounted) Get.back();
      },
      child: Scaffold(
      backgroundColor: AppColors.scaffold(context),
      // v569 — barre du haut du kit de paiement : retour (même action), titre
      // « Paiement sécurisé » avec un petit cadenas.
      appBar: PaySecureAppBar(
        accent: accent,
        title: 'pay569_title'.tr,
        onBack: () async {
          await _voidIntentIfNeeded();
          if (mounted) Get.back();
        },
      ),
      // v23.1 part 62 — auto-launch UX : show a branded full-screen
      // loader on this screen instead of the old recap. The HPP opens
      // on top in a separate route. If the HPP succeeds, we navigate
      // away via Get.off (controller → PaymentResultScreen). If it
      // fails/cancels, we pop this screen automatically (in _onPayTap).
      // The user never sees the recap any more — Daniel asked to keep
      // only "page 11" (HPP) and "page 13" (success).
      // v565 (point 28) — en-tête clair pendant la connexion à la page
      // sécurisée : montant, prestataire / service / date, moyen de paiement,
      // état, et un bouton « Annuler le paiement » (avant : seule la flèche
      // retour permettait de sortir du loader).
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                padding: EdgeInsets.fromLTRB(20.w, 8.h, 20.w, 12.h),
                child: Column(
                  children: [
                    SizedBox(height: 8.h),
                    // Ce qu'on paie, en gros, dans la devise reçue.
                    PayAmountHero(
                      label: 'pay569_amount_label'.tr,
                      amount: CurrencyHelper.format(currency, widget.totalAmount),
                      accent: accent,
                    ),
                    SizedBox(height: 20.h),
                    // Récapitulatif compact et repliable (service, prestataire,
                    // date, animal, moyen de paiement).
                    Obx(() {
                      // Règle GetX : le `.value` est lu DIRECTEMENT ici.
                      final cardLabel = _savedCardLabel.value;
                      return PayRecapCard(
                        title: _providerName(),
                        subtitle:
                            _serviceLabel().isNotEmpty ? _serviceLabel() : null,
                        avatarUrl: widget.booking.sitter.avatar.url,
                        totalLabel: 'payment_total_label'.tr,
                        totalValue:
                            CurrencyHelper.format(currency, widget.totalAmount),
                        accent: accent,
                        expandLabel: 'pay569_details_show'.tr,
                        collapseLabel: 'pay569_details_hide'.tr,
                        lines: _recapLines(cardLabel),
                      );
                    }),
                    // v568 — quand une carte est enregistrée, on l'annonce :
                    // la page Airwallex la présentera et ne demandera que le
                    // cryptogramme. Rien n'est affiché si on ne le sait pas.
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
                                    text: 'pay569_saved_card_hint'.tr,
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
                    // Ouverture de la page sécurisée — ou, 654 (A2), l'e-mail
                    // à confirmer d'abord : message clair + bouton, jamais
                    // un rond qui tourne sans fin ni un écran qui se ferme.
                    // Règle GetX : les `.value` sont lus DIRECTEMENT ici.
                    Obx(() {
                      final bool needEmail = _controller.emailNeeded.value;
                      final bool busy = _controller.isProcessing.value;
                      if (!needEmail) {
                        return PayLoadingCard(
                          message: 'pay569_connecting'.tr,
                          hint: 'pay569_dont_close'.tr,
                          accent: accent,
                        );
                      }
                      return _EmailNeededCard654(
                        accent: accent,
                        busy: busy,
                        onConfirm: _onPayTap,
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
              // v569 — « Annuler le paiement » collé en bas : complément du
              // SafeArea (0 sur le Samsung de Daniel).
              padding: EdgeInsets.fromLTRB(20.w, 4.h, 20.w,
                  12.h + appBottomInsetInsideSafeArea(context)),
              child: Obx(() => TextButton(
                    onPressed: _controller.isProcessing.value
                        ? null
                        : () => _onCancelTap(),
                    style: TextButton.styleFrom(
                      foregroundColor: accent,
                      minimumSize: Size(double.infinity, 46.h),
                      shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16.r)),
                    ),
                    child: PoppinsText(
                      text: 'v565_pay_cancel_payment'.tr,
                      fontSize: 14.sp,
                      fontWeight: FontWeight.w700,
                      color: _controller.isProcessing.value
                          ? AppColors.textSecondary(context)
                          : accent,
                    ),
                  )),
            ),
          ],
        ),
      ),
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

  /// v569 — lignes du récapitulatif repliable. Uniquement ce que l'écran sait
  /// déjà : date/heure, animal, et le moyen de paiement (libellé de la carte
  /// enregistrée quand il y en a une, sinon « Carte bancaire »).
  List<PayRecapLine> _recapLines(String savedCard) {
    final lines = <PayRecapLine>[];
    final date = _dateLabel();
    if (date.isNotEmpty) {
      lines.add(PayRecapLine(
        icon: Icons.event_outlined,
        label: 'payment_date_label'.tr,
        value: date,
      ));
    }
    if (widget.booking.petName.isNotEmpty) {
      lines.add(PayRecapLine(
        icon: Icons.pets,
        label: 'payment_pet_label'.tr,
        value: widget.booking.petName,
      ));
    }
    lines.add(PayRecapLine(
      icon: Icons.credit_card_rounded,
      label: 'v565_pay_method_label'.tr,
      value: savedCard.isNotEmpty ? savedCard : 'v565_pay_method_card'.tr,
    ));
    return lines;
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
