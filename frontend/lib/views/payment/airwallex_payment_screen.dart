import 'package:hopetsit/views/booking/widgets/rdv661.dart' show hubAllDayText664;
import 'package:hopetsit/views/booking/widgets/booking_when655.dart' show bookingMultiDay655, bookingWhen655;
import 'package:hopetsit/utils/slot_display663.dart';
import 'package:hopetsit/utils/duration_label656.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/utils/service_day650.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/ui661.dart';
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
import 'dart:async';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/repositories/post_repository.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/pay661.dart' show Pay661Flags;
import 'package:hopetsit/services/google_pay_tab665.dart';
import 'package:hopetsit/views/payment/widgets/pay667_kit.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/widgets/maquette676l.dart';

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

  /// 661 — le propriétaire a déjà validé ce total sur le récapitulatif
  /// « Choisir » (bouton « Payer [total] ») : la page carte s'ouvre TOUT DE
  /// SUITE, sans second récapitulatif ni second « Payer ». Le montant réel est
  /// recontrôlé comme avant (feuille « Le total a changé »). Null = écran
  /// récapitulatif d'avant (Réservations, « Payer maintenant »…).
  final double? autoPayTotal661;

  /// 661 — demande au prix fixé par le propriétaire (null = à relire).
  final bool? fixedPrice661;

  /// 667 — moyen choisi sur le récapitulatif (« Choisir ») : 'wallet' ou
  /// 'card' ; null = l'écran « Comment veux-tu payer ? » d'avant.
  final String? payMethod667;

  const AirwallexPaymentScreen({
    super.key,
    required this.booking,
    required this.totalAmount,
    this.currency,
    this.providerType,
    this.autoPayTotal661,
    this.fixedPrice661,
    this.payMethod667,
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
      final ok = await showTotalChangedSheet0812(context, change: change, accent: AppColors.primaryColor);
      if (ok && mounted) setState(() => _shownTotalOverride0812 = change.next);
      return ok;
    };
    // v23.1 part 39 — charge les saved cards au mount.
    // 08/12 (lot B) — essai réel « 5 € tapés, 18 € payés » : PLUS de lancement
    // automatique de la page de paiement (v23.1 part 62). Le propriétaire voit
    // d'abord le récapitulatif (animal, personne, service, créneau, budget
    // indiqué, prix convenu, frais, total) relu sur le serveur, puis appuie
    // lui-même sur « Payer [total] ».
    final Future<void> cards = _loadSavedCards();
    // 667 — le moyen du téléphone, proposé directement sur ce récapitulatif
    // (mêmes conditions que l'écran de choix ; au moindre doute : la carte seule).
    GooglePayTab665.phoneWallet667().then((String w) {
      if (mounted && w != _wallet667) setState(() => _wallet667 = w);
    });
    _loadSummary0812();
    // 661 — après un paiement réussi : la fiche de la réservation, plus
    // l'écran « Continuer ».
    _controller.toBooking661 = Pay661Flags.on;
    _fixed661 = widget.fixedPrice661 ?? false;
    unawaited(_loadFixed661());
    if (widget.autoPayTotal661 != null) {
      _auto661 = true;
      unawaited(cards.then((_) {
        if (!mounted) return;
        WidgetsBinding.instance.addPostFrameCallback((_) => _autoPay661());
      }));
    }
  }

  // ── 661 — accord + paiement en un seul geste ─────────────────────────────
  /// Vrai pendant le lancement automatique : l'écran ne montre qu'un
  /// chargement (aucun récapitulatif, aucun bouton « Payer »).
  bool _auto661 = false;

  /// 667 — 'google' | 'apple' | '' (aucun moyen du téléphone).
  String _wallet667 = '';
  bool _fixed661 = false;
  String _agreedWith661 = '';

  Future<void> _autoPay661() async {
    if (!mounted) return;
    await _onPayTap(agreed661: widget.autoPayTotal661, method667: widget.payMethod667);
    if (!mounted) return;
    if (_controller.gatewaySucceeded654 || _controller.resultShown654) return;
    if (_controller.emailNeeded.value) {
      // E-mail à confirmer (sécurité inchangée) : l'écran complet reste, avec
      // « Confirmer mon e-mail » ; le paiement repart tout seul après le code.
      setState(() => _auto661 = false);
      return;
    }
    // Page carte fermée, carte refusée, nouveau total refusé : rien n'est
    // débité (intention libérée par _onPayTap), la réservation reste « À
    // payer » dans Réservations et sur l'accueil. Retour propre (sauf si le
    // propriétaire est déjà revenu en arrière lui-même).
    if (mounted && ModalRoute.of(context)?.isCurrent == true) Get.back();
  }

  /// 661 — prix fixé par le propriétaire / prix négocié accepté, lus sur la
  /// candidature et la demande d'où vient la réservation (best-effort).
  Future<void> _loadFixed661() async {
    try {
      if (!Get.isRegistered<ApplicationsController>()) return;
      final app = Get.find<ApplicationsController>()
          .applications
          .firstWhereOrNull((a) => a.bookingId == widget.booking.id);
      if (app == null) return;
      final o = app.priceOffer;
      final bool negotiated = o != null && (o.status == 'accepted' || o.negotiated);
      final String first = app.sitter.name.trim().split(RegExp(r'\s+')).first;
      bool fixed = widget.fixedPrice661 ?? false;
      final String postId = app.postId ?? '';
      if (widget.fixedPrice661 == null && postId.isNotEmpty && Get.isRegistered<PostRepository>()) {
        final post = await Get.find<PostRepository>().getPostById(postId);
        fixed = post?.ownerPriceFixed ?? false;
      }
      if (!mounted) return;
      setState(() {
        _fixed661 = fixed;
        _agreedWith661 = negotiated ? first : '';
      });
    } catch (_) {/* lignes d'avant */}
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

  // 661 — l'écran prend la couleur du payeur (propriétaire) ; gardé pour
  // l'ancien récapitulatif manuel.
  // ignore: unused_element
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
    // 665 — promenade à heure précise : le même créneau que partout
    // (« Aujourd'hui · 19 h 45–20 h 45 »), plus « Horaire flexible ».
    final walk665 = walkSlotOfBooking663(widget.booking);
    if (walk665.isNotEmpty) return walk665;
    // 668 — plusieurs jours : toute la période (« 21 – 24 déc. · 3 jours »),
    // écrite comme dans Réservations. Avant : le premier jour seul.
    if (bookingMultiDay655(widget.booking)) return bookingWhen655(widget.booking);
    final date = _formatDate(widget.booking.date.trim(), lang);
    final slot = widget.booking.timeSlot.trim();
    final time = BookingDateFormat.namedSlot(slot, 'en') == 'All day'
        ? hubAllDayText664(widget.booking)
        : _formatTime(slot, lang);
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

  /// [method667] : 'wallet' (Apple Pay / Google Pay, jamais la carte
  /// enregistrée), 'card' (la carte enregistrée si elle existe, sinon la page
  /// carte) ou null (écran de choix d'avant). Tout le reste est inchangé.
  Future<void> _onPayTap({double? agreed661, String? method667}) async {
    if (_payTapInFlight) return;
    _payTapInFlight = true;
    _controller.payMethod667 = method667;
    try {
      // v21.1.1 — Airwallex HPP collecte la carte directement dans son webview.
      // Plus besoin de billingDetails côté Flutter.
      // v23.1 — pass saveCard checkbox state for payment_consent attach.
      // v23.1 part 40 — fix Daniel : pass selectedConsentId si user a choisi
      // une carte saved → backend pre-fill la carte sur HPP.
      // 08/12 (lot B) — le montant demandé = le total affiché sur le bouton.
      // 661 — lancement direct : le total validé sur le récapitulatif « Choisir ».
      _controller.agreedTotal0812 = agreed661 ?? _shownTotal0812;
      await _controller.initiateAndConfirmPayment(
        saveCard: _saveCard.value,
        // 667 — « Payer avec Apple Pay / Google Pay » n'utilise jamais la carte
        // enregistrée (sinon le serveur la débiterait directement).
        selectedConsentId: method667 == 'wallet' ? null : _selectedCardId.value,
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
    // 661 (PAM, finition) — c'est le PROPRIÉTAIRE qui paie : une seule couleur
    // d'accent, la sienne (avant : la couleur du prestataire, vert/bleu).
    const accent = AppColors.primaryColor;
    final currency = _currency0812;
    final recap = _recap0812;
    final total = _shownTotal0812;
    final changedFrom = _changedFrom0812;
    final first = _providerName().trim().split(' ').first;

    // 661 — lancement direct de la page carte : un simple chargement (montant
    // validé + « connexion sécurisée »), jamais un second récapitulatif.
    if (_auto661) {
      return PopScope(
        canPop: false,
        onPopInvokedWithResult: (didPop, _) async {
          if (didPop) return;
          await _voidIntentIfNeeded();
          if (mounted) Get.back();
        },
        child: Scaffold(
          key: const Key('pay661_auto'),
          backgroundColor: U661.bg(context),
          appBar: PaySecureAppBar(
            accent: accent,
            refined661: true,
            title: 'pay569_title'.tr,
            onBack: () async {
              await _voidIntentIfNeeded();
              if (mounted) Get.back();
            },
          ),
          body: Backdrop661(accent: accent, child: SafeArea(
            child: Center(
              child: SingleChildScrollView(
                padding: EdgeInsets.symmetric(horizontal: 20.w, vertical: 16.h),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Hero676( // 676 (maquette) — même libellé, même montant
                      eyebrow: 'pay569_amount_label'.tr,
                      title: CurrencyHelper.format(currency, widget.autoPayTotal661 ?? total),
                      titleSize: 30,
                    ),
                    SizedBox(height: 16.h),
                    PayLoadingCard(
                      message: 'pay569_connecting'.tr,
                      hint: 'pay569_dont_close'.tr,
                      accent: accent,
                    ),
                  ],
                ),
              ),
            ),
          )),
        ),
      );
    }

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
      backgroundColor: U661.bg(context),
      appBar: PaySecureAppBar(
        accent: accent,
        refined661: true,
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
      body: Backdrop661(accent: accent, child: SafeArea(
        // 676 — la barre du bas va jusqu'au bord et se dégage elle-même (appBottomInset).
        bottom: false,
        child: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(U661.gutter, U661.s1, U661.gutter, U661.s2),
                child: Column(
                  children: [
                    // 661 — plus de gros montant en tête : le total figure une
                    // fois dans le détail et une fois sur le bouton « Payer ».
                    if (changedFrom != null && !_alreadyPaid0812) ...[
                      SizedBox(height: 4.h),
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
                      SizedBox(height: 4.h),
                      _notice0812(
                        context,
                        key: const Key('m0812_already_paid'),
                        icon: Icons.check_circle_rounded,
                        color: AppColors.walkerAccent,
                        text: 'm0812_already_paid'.tr,
                      ),
                    ],
                    SizedBox(height: (changedFrom != null || _alreadyPaid0812) ? 12.h : 4.h),
                    // 676 — petit téléphone : ni bandeau ni titre, le total reste lisible sans défiler.
                    if (!_short676(context)) ...[
                      _top676(first),
                      const SizedBox(height: 12),
                    ],
                    _facts0812(context, accent),
                    SizedBox(height: _short676(context) ? 10 : 20),
                    if (!_short676(context)) Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 4),
                        child: Text(l676('l676_pay_section'), style: T661.title(context, 18)),
                      ),
                    ),
                    if (!_short676(context)) const SizedBox(height: 10),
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
                        fixedPrice661: _fixed661,
                        agreedWith661: _agreedWith661,
                        maquette676: true,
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
                        return Reveal676(key: const ValueKey('l676_reveal_email'), child: _EmailNeededCard654(
                          accent: accent,
                          busy: busy,
                          // 667 — même moyen qu'au premier appui.
                          onConfirm: () => _onPayTap(method667: _controller.payMethod667),
                        ));
                      }
                      if (!busy) return const SizedBox.shrink();
                      return Reveal676(key: const ValueKey('l676_reveal_busy'), child: PayLoadingCard(
                        message: 'pay569_connecting'.tr,
                        hint: 'pay569_dont_close'.tr,
                        accent: accent,
                      ));
                    }),
                    // 676 (maquette) — le code de remise, annoncé avant de payer.
                    if (!_alreadyPaid0812) ...[
                      const SizedBox(height: 14),
                      Focus676(
                        key: const Key('l676_code'),
                        icon: Icons.lock_outline_rounded,
                        title: l676('l676_code_title'),
                        body: l676('l676_code_body').replaceAll('{name}', first),
                      ),
                    ],
                    SizedBox(height: 14.h),
                    // 661 — réassurance sobre : deux lignes discrètes, sans
                    // pastilles colorées.
                    for (final t in <String>['pay569_trust_encrypted'.tr, 'pay569_trust_escrow'.tr])
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 3),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Padding(
                              padding: const EdgeInsets.only(top: 1),
                              child: Icon(Icons.lock_outline_rounded, size: 15, color: U661.muted(context)),
                            ),
                            const SizedBox(width: U661.s1),
                            Expanded(child: Text(t, style: T661.caption(context))),
                          ],
                        ),
                      ),
                    const SizedBox(height: U661.s1),
                    Text(
                      'payment_secured_by_airwallex'.tr,
                      textAlign: TextAlign.center,
                      style: T661.caption(context, color: U661.muted(context)).copyWith(fontSize: 12),
                    ),
                  ],
                ),
              ),
            ),
            Container(
              // 676 (maquette) — feuille claire aux coins ronds, ombre douce.
              decoration: BoxDecoration(
                color: U661.surface(context),
                borderRadius: const BorderRadius.vertical(top: Radius.circular(28)),
                border: Border(top: BorderSide(color: U661.line(context))),
                boxShadow: D667.dark(context)
                    ? null
                    : const [BoxShadow(color: Color(0x1FE53715), blurRadius: 24, offset: Offset(0, -6))],
              ),
              padding: EdgeInsets.fromLTRB(U661.gutter, 12, U661.gutter,
                  U661.s1 + appBottomInset(context)),
              child: Obx(() {
                // Règle GetX : les `.value` sont lus DIRECTEMENT ici.
                final bool busy = _controller.isProcessing.value;
                final bool needEmail = _controller.emailNeeded.value;
                final bool canPay = !busy && !needEmail && !_summaryLoading0812 && !_alreadyPaid0812;
                return Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (!_alreadyPaid0812) ...[
                      // 667 (maquettes 08 et 09) — le moyen du téléphone en
                      // premier, la carte juste dessous : un appui de moins.
                      if (_wallet667.isNotEmpty) ...[
                        PayWalletButton667(
                          key: const Key('m0812_wallet_button'),
                          wallet: _wallet667,
                          busy: busy,
                          onTap: canPay ? () => _onPayTap(method667: 'wallet') : null,
                        ),
                        const SizedBox(height: 8),
                      ],
                      Primary661(
                        key: const Key('m0812_pay_button'),
                        label: (_wallet667.isNotEmpty ? 'pay667_card' : 'm0812_pay_cta')
                            .tr
                            .replaceAll('{amount}', CurrencyHelper.format(currency, total)),
                        icon: Icons.lock_rounded,
                        accent: accent,
                        loading: busy && _wallet667.isEmpty,
                        onTap: canPay
                            ? () => _onPayTap(method667: _wallet667.isNotEmpty ? 'card' : null)
                            : null,
                      ),
                      // 676 (maquette) — la précision sous le bouton.
                      const SizedBox(height: 10),
                      Text(
                        'm0812_pay_note'.tr,
                        textAlign: TextAlign.center,
                        style: T661.caption(context),
                      ),
                    ],
                    Link661(
                      label: _alreadyPaid0812 ? 'common_close'.tr : 'v565_pay_cancel_payment'.tr,
                      color: U661.ink(context),
                      onTap: busy ? null : () => _onCancelTap(),
                    ),
                  ],
                );
              }),
            ),
          ],
        ),
      )),
    ),
    );
  }

  /// 08/12 (lot B) — ce qu'on paie, en clair : animal, personne, service, créneau.
  Widget _facts0812(BuildContext context, Color accent) {
    final pet = widget.booking.petName.trim();
    final service = _serviceLabel();
    final slot = _dateLabel();
    final petAvatar = widget.booking.pets.isNotEmpty ? widget.booking.pets.first.avatar.url : '';
    // 676 (maquette « Paiement ») — la photo et le nom de l'animal en tête, le
    // service dessous, puis « Avec » et « Créneau » séparés par un filet.
    return Card661u(
      key: const Key('m0812_facts'),
      padding: const EdgeInsets.fromLTRB(U661.s2, 14, U661.s2, 6),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          if (pet.isNotEmpty || service.isNotEmpty) ...[
            Row(
              children: [
                PhotoSquare676(
                  size: _short676(context) ? 44 : 56,
                  url: petAvatar,
                  fallback: pet.isEmpty
                      ? Icon(Icons.pets_rounded, size: 24, color: D667.onTint(context, accent))
                      : Text(pet.characters.first.toUpperCase(),
                          style: T661.title(context, 20, color: D667.onTint(context, accent))),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (pet.isNotEmpty) Text(pet, style: T661.cardTitle(context)),
                      if (service.isNotEmpty) Text(service, style: T661.secondary(context)),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            const Line676(),
          ],
          FactRow676(label: 'm0812_with'.tr, value: _providerName()),
          if (slot.isNotEmpty) ...[
            const Line676(),
            FactRow676(label: 'm0812_slot'.tr, value: slot),
          ],
        ],
      ),
    );
  }

  /// 676 — écran court (iPhone SE, petits Android).
  static bool _short676(BuildContext context) => MediaQuery.sizeOf(context).height < 800;

  /// 676 (maquette) — « PROMENADE AVEC PAUL · 1 h pour Rex », avec Rex. Rien de
  /// calculé : les mots de la réservation, déjà écrits dans la carte dessous.
  Widget _top676(String first) {
    final pet = widget.booking.petName.trim();
    final service = _serviceLabel();
    final int minutes = _isWalker ? (widget.booking.duration ?? 0) : 0;
    final String who = pet.isEmpty ? l676('l676_your_pet') : pet;
    return Hero676(
      key: const Key('l676_pay_hero'),
      eyebrow: service.isEmpty ? '' : l676('l676_pay_with').replaceAll('{service}', service).replaceAll('{name}', first),
      title: minutes > 0
          ? l676('l676_pay_time_for').replaceAll('{time}', minutesLabel656(minutes)).replaceAll('{pet}', who)
          : l676('l676_pay_for').replaceAll('{pet}', who),
    );
  }

  Widget _notice0812(BuildContext context,
      {Key? key, required IconData icon, required Color color, required String text}) {
    return Container(
      key: key,
      width: double.infinity,
      padding: EdgeInsets.all(12.w),
      decoration: BoxDecoration(
        color: U661.surface(context),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: U661.line(context)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: U661.accentText(context, color), size: 18.sp),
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
                backgroundColor: AppColors.softTint(accent, 0.15),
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
            color: AppColors.paleTint(accent).withValues(alpha: 0.20), width: 1,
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
                ? AppColors.softTint(accent, 0.10)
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
        color: AppColors.softTint(accent, 0.08),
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
