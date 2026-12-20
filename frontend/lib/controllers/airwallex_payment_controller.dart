import 'dart:async' show unawaited;
import 'dart:developer';

import 'package:flutter/foundation.dart' show visibleForTesting;
import 'package:get/get.dart';
import 'package:hopetsit/controllers/ret655_controller.dart';
import 'package:hopetsit/utils/pay_state667.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/auth/otp_verification_screen.dart';
import 'package:hopetsit/controllers/otp_verification_controller.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/services/airwallex_payment_service.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/services/meta_events_636.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/utils/pay_recap655.dart';
import 'package:hopetsit/utils/airwallex_error_translator.dart';
import 'package:hopetsit/views/payment/payment_result_screen.dart';
import 'package:hopetsit/controllers/loyalty_controller.dart';
import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/controllers/notifications_controller.dart';
import 'package:hopetsit/controllers/profile_controller.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/views/payment/money0812.dart';

/// v23.1 part 64 — Pure Airwallex payment controller.
///
/// Précédemment nommé `StripePaymentController` (conservé après la purge
/// Stripe en v21.1.1 pour ne pas casser les imports). Renommé en
/// AirwallexPaymentController puisqu'il ne fait que de l'Airwallex.
class AirwallexPaymentController extends GetxController {
  final BookingModel booking;
  final double totalAmount;
  final String currency;

  AirwallexPaymentController({
    required this.booking,
    required this.totalAmount,
    this.currency = 'EUR',
    OwnerRepository? ownerRepository,
  }) : _ownerRepository = ownerRepository ?? Get.find<OwnerRepository>();

  final OwnerRepository _ownerRepository;

  final RxBool isProcessing = false.obs;
  String? _paymentIntentId;
  String? _clientSecret;

  /// 654 (A2) — le serveur refuse le paiement tant que l'e-mail n'est pas
  /// confirmé. Tant que c'est vrai, l'écran de paiement RESTE ouvert et
  /// affiche « Confirmer mon e-mail » (avant : il se refermait, et refermait
  /// en fait l'écran du code posé par-dessus).
  final RxBool emailNeeded = false.obs;
  bool _emailFlow654 = false;

  /// 654 — vrai dès qu'un paiement a été accepté par la banque pendant cet
  /// écran (succès affiché ou « on finalise ») : sa fermeture n'est alors
  /// pas un abandon.
  bool gatewaySucceeded654 = false;

  /// ZOE 654 — un écran de résultat (succès, « on finalise » ou échec) a
  /// remplacé l'écran de paiement : celui-ci ne doit plus ni annuler
  /// l'intention ni faire `Get.back()` (il refermerait le résultat).
  bool resultShown654 = false;

  /// 661 — paiement réussi : la fiche de la réservation (Réservations) avec un
  /// court message, au lieu de l'écran « Paiement réussi · Continuer ».
  bool toBooking661 = false;

  /// 08/12 (lot B) — total que le propriétaire a explicitement validé sur le
  /// récapitulatif (« Payer 18,00 € »). Null = `totalAmount` (comportement d'avant).
  double? agreedTotal0812;

  /// 667 — moyen choisi sur le récapitulatif ('wallet' | 'card'), transmis à
  /// la page de paiement ; null = l'écran de choix d'avant.
  String? payMethod667;

  /// 08/12 (lot B) — montant réellement demandé : le total validé.
  double get chargeTotal0812 => agreedTotal0812 ?? totalAmount;

  /// 08/12 (lot B) — appelé quand le serveur crée une intention dont le montant
  /// n'est PAS le total validé (crédit fidélité, ancienne intention, prix
  /// modifié). Renvoie `true` seulement si le propriétaire accepte le nouveau
  /// total ; sans réponse, le paiement s'arrête (jamais de débit différent du
  /// montant affiché et validé).
  Future<bool> Function(IntentTotalChange0812 change)? onTotalChanged0812;

  /// 08/12 (lot B) — identifiant de la dernière intention créée par cet écran
  /// (relecture de l'état réel au retour de la page de paiement).
  String? get lastIntentId0812 => _paymentIntentId;

  /// 654 — pays envoyé à la page de paiement, déduit de la devise.
  String get countryCode654 => countryForCurrency654(currency);

  // ── Points de branchement (tests) ─────────────────────────────────────────
  /// Ouvre l'écran du code et renvoie `true` (code validé), `'check'`
  /// (« j'ai déjà validé par le lien ») ou `null` (retour sans rien faire).
  @visibleForTesting
  Future<Object?> Function(String email)? emailVerifier654;

  /// Ouvre la page de paiement sécurisée.
  @visibleForTesting
  Future<AirwallexPaymentResult> Function({
    required String intentId,
    required String clientSecret,
    required double amount,
    required String currency,
    required String countryCode,
    String? customerId,
    String? directUrl,
  })? gateway654;

  /// Affiche l'écran de résultat.
  @visibleForTesting
  void Function(PayOutcome654 outcome, String? transactionId)? resultOpener654;

  /// Attentes entre deux lectures de l'état réel de la réservation quand la
  /// confirmation a échoué après un paiement accepté (A5).
  @visibleForTesting
  List<Duration> settleDelays654 = const <Duration>[
    Duration(seconds: 2),
    Duration(seconds: 3),
    Duration(seconds: 5),
  ];

  /// 655 — promenade (rôle du prestataire, sinon le service réservé).
  bool get _isWalker655 {
    final r = (booking.providerRole ?? '').toLowerCase();
    if (r == 'walker') return true;
    if (r == 'sitter') return false;
    return (booking.serviceType ?? '').toLowerCase().contains('walking');
  }

  Future<AirwallexPaymentResult> _openGateway654({
    required String intentId,
    required String clientSecret,
    String? customerId,
    String? directUrl,
  }) {
    final g = gateway654;
    if (g != null) {
      return g(
        intentId: intentId,
        clientSecret: clientSecret,
        amount: chargeTotal0812,
        currency: currency,
        countryCode: countryCode654,
        customerId: customerId,
        directUrl: directUrl,
      );
    }
    return AirwallexPaymentService.confirmPaymentIntent(
      // 655 (ZOE n°8) — rappel « Gardien Léa · 15 → 18 déc. · annulation gratuite 72 h ».
      recap: kPayRecap655 ? payRecap655(booking, walker: _isWalker655) : '',
      intentId: intentId,
      clientSecret: clientSecret,
      amount: chargeTotal0812,
      currency: currency,
      // 654 (A6) — avant : jamais transmis, donc « FR » même pour une
      // demande en dollars.
      countryCode: countryCode654,
      customerId: customerId,
      directUrl: directUrl,
      method667: payMethod667,
    );
  }

  void _showResult654(PayOutcome654 outcome, {String? transactionId, bool checking667 = false}) {
    gatewaySucceeded654 = outcome != PayOutcome654.failed;
    resultShown654 = true;
    if (outcome == PayOutcome654.paid) Ret655Controller.afterPayment671();
    track654(
      outcome == PayOutcome654.paid ? kEvPayOk654 : (outcome == PayOutcome654.failed ? kEvPayFail654 : 'app_pay_en_attente'),
      path: kFunnelPathPayment654,
    );
    final o = resultOpener654;
    if (o != null) {
      o(outcome, transactionId);
      return;
    }
    if (toBooking661 && outcome == PayOutcome654.paid) {
      final String first = booking.sitter.name.trim().split(RegExp(r'\s+')).first;
      unawaited(openPaidBooking661(booking.id, first));
      return;
    }
    Get.off(
      () => PaymentResultScreen(
        isSuccess: outcome == PayOutcome654.paid,
        pending654: outcome == PayOutcome654.pending,
        // « On finalise » : le bouton relit l'état réel de la réservation.
        onRecheck654: outcome == PayOutcome654.pending && transactionId != null
            ? () => checking667
                ? recheckProcessing667(paymentIntentId: transactionId)
                : recheckPaid654(paymentIntentId: transactionId)
            : null,
        checking667: checking667,
        message: outcome == PayOutcome654.paid
            ? 'payment_success_message'.tr
            : (outcome == PayOutcome654.pending
                ? (checking667 ? 'pay667_check_body' : 'pay654_pending_body').tr
                : 'payment_confirmation_failed_retry'.tr),
        transactionId: transactionId,
        amount: chargeTotal0812,
        currency: currency,
        booking: booking,
        onContinue: outcome == PayOutcome654.failed
            ? () => Get.back()
            : () => Get.until((route) => route.isFirst),
      ),
    );
  }

  /// v21.1.1 — Flux unifié pure Airwallex.
  ///   1. POST /create-payment-intent (loyalty flag included)
  ///   2. Airwallex HPP webview confirme le paiement
  ///   3. POST /confirm-payment (server-side finalisation)
  ///   4. Navigate to PaymentResultScreen
  ///
  /// Le paramètre billingDetails est conservé pour compat API mais ignoré
  /// (Airwallex collecte les infos billing dans son propre HPP).
  /// v23.1 — `saveCard` flag attaches a payment_consent so the card is
  /// auto-saved on the user's profile after successful payment, ready to be
  /// reused via SavedCardsScreen.
  Future<void> initiateAndConfirmPayment({
    dynamic billingDetails, // ignoré, kept for API compat
    bool saveCard = false,
    // v23.1 part 40 — when user selected a saved card from the list, pass
    // the payment_consent ID so the backend attaches it to the PI directly
    // and Airwallex HPP pre-fills the card (no manual re-entry).
    String? selectedConsentId,
  }) async {
    if (isProcessing.value) return;
    // 661 (ZOE, phase 3 n°1) — page carte fermée, carte refusée, total refusé,
    // erreur serveur : la réservation reste « À payer », mais l'accueil et le
    // badge Réservations lisaient la liste d'AVANT l'accord (« Ta demande est
    // en ligne ») jusqu'à une visite de Réservations. Au retour, quel qu'il
    // soit, on relit réservations + candidatures (le succès le fait déjà dans
    // [_afterPaid654]).
    try {
      await _initiate661(
        saveCard: saveCard,
        selectedConsentId: selectedConsentId,
      );
    } finally {
      if (!_listsFresh661 && !_emailFlow654) await _refreshLists661();
    }
  }

  /// 667 — le serveur refuse d'ouvrir un NOUVEAU paiement parce que l'ancien
  /// est déjà accepté, en cours ou illisible. Vrai = traité ici.
  Future<bool> _payState667(ApiException error) async {
    final PayRefusal667 r = payRefusalOf667(error);
    final String id = payIntentOf667(error).isNotEmpty ? payIntentOf667(error) : (_paymentIntentId ?? '');
    switch (r) {
      case PayRefusal667.other:
        return false;
      case PayRefusal667.already:
        // La carte est déjà débitée : la confirmation existante finalise.
        gatewaySucceeded654 = true;
        if (id.isNotEmpty) {
          _paymentIntentId = id;
          await confirmPayment(paymentIntentId: id);
        } else {
          _showResult654(PayOutcome654.pending);
          isProcessing.value = false;
        }
        return true;
      case PayRefusal667.processing:
        _paymentIntentId = id.isEmpty ? _paymentIntentId : id;
        _showResult654(PayOutcome654.pending, transactionId: id.isEmpty ? null : id, checking667: true);
        isProcessing.value = false;
        return true;
      case PayRefusal667.unknown:
        CustomSnackbar.showInfo(title: 'pay667_check_title'.tr, message: 'pay667_unknown'.tr);
        isProcessing.value = false;
        return true;
      case PayRefusal667.busy:
        CustomSnackbar.showInfo(title: 'pay667_busy_title'.tr, message: 'pay667_busy'.tr);
        isProcessing.value = false;
        return true;
    }
  }

  /// 667 — écran d'attente d'un paiement EN COURS à la banque : payé → succès ;
  /// refusé par la banque → échec ordinaire (rien n'est débité) ; sinon on
  /// attend encore. Vrai = l'écran d'attente a été remplacé.
  Future<bool> recheckProcessing667({required String paymentIntentId}) async {
    final Settle654 s = await _settleNow654(paymentIntentId);
    switch (s) {
      case Settle654.paid:
        await _afterPaid654(paymentIntentId);
        _showResult654(PayOutcome654.paid, transactionId: paymentIntentId);
        return true;
      case Settle654.notPaid:
        _showResult654(PayOutcome654.failed, transactionId: paymentIntentId);
        return true;
      case Settle654.unknown:
        return false;
    }
  }

  /// 661 — vrai quand [_afterPaid654] vient de relire les listes.
  bool _listsFresh661 = false;

  /// 661 — relecture des listes au retour de la page de paiement (abandon,
  /// échec, « on finalise »). Jamais bloquant.
  Future<void> _refreshLists661() async {
    try {
      await refreshOwnerLists661();
    } catch (e) {
      AppLogger.logDebug('661 refresh after pay skipped: $e');
    }
  }

  Future<void> _initiate661({
    bool saveCard = false,
    String? selectedConsentId,
  }) async {
    // Airwallex minimum amount = 0.50 EUR cents — same as Stripe ;
    // backend already enforces this server-side.
    const minAmount = 0.50;
    if (chargeTotal0812 < minAmount) {
      CustomSnackbar.showError(
        title: 'payment_invalid_amount_title'.tr,
        message: 'payment_min_amount_message'.tr,
      );
      return;
    }

    isProcessing.value = true;

    try {
      AppLogger.logUserAction(
        'Creating Payment Intent (Airwallex)',
        data: {'bookingId': booking.id, 'amount': totalAmount},
      );

      final useLoyaltyCredit = Get.isRegistered<LoyaltyController>()
          ? Get.find<LoyaltyController>().useLoyaltyCreditForNextPayment.value
          : false;
      final paymentIntentResponse = await _ownerRepository.createPaymentIntent(
        bookingId: booking.id,
        useLoyaltyCredit: useLoyaltyCredit,
        saveCard: saveCard,
        selectedConsentId: selectedConsentId,
      );
      if (Get.isRegistered<LoyaltyController>()) {
        Get.find<LoyaltyController>().useLoyaltyCreditForNextPayment.value = false;
      }
      emailNeeded.value = false; // 654 — l'intention existe : e-mail confirmé

      _clientSecret =
          paymentIntentResponse['clientSecret'] as String? ??
          paymentIntentResponse['client_secret'] as String?;
      _paymentIntentId =
          paymentIntentResponse['paymentIntentId'] as String? ??
          paymentIntentResponse['payment_intent_id'] as String?;
      // v568 — client Airwallex : sans lui, la page de paiement n'affiche
      // AUCUNE carte enregistrée (c'est la cause de « elle ne reste pas
      // enregistrée quand je veux payer »).
      final String? customerId =
          (paymentIntentResponse['customerId'] as String?)?.trim().isEmpty ?? true
              ? null
              : paymentIntentResponse['customerId'] as String?;

      if (_clientSecret == null || _clientSecret!.isEmpty) {
        throw ApiException('payment_error_client_secret_missing'.tr);
      }

      // 08/12 (lot B) — essai réel « 5 € tapés, 18 € payés » : le montant de
      // l'intention doit être EXACTEMENT le total validé. Sinon on montre le
      // nouveau détail et on redemande l'accord AVANT d'ouvrir la page de
      // paiement (refus ou pas de réponse = rien n'est débité).
      final change0812 = IntentTotalChange0812.detect(
        paymentIntentResponse,
        shownTotal: chargeTotal0812,
        shownCurrency: currency,
      );
      if (change0812 != null) {
        AppLog655.warn('PAY_TOTAL_CHANGED', screen: 'paiement');
        final ask = onTotalChanged0812;
        final bool accepted = ask == null ? false : await ask(change0812);
        if (!accepted) {
          isProcessing.value = false;
          return;
        }
        agreedTotal0812 = change0812.next;
      }

      AppLogger.logUserAction(
        'Payment Intent Created (Airwallex)',
        data: {'bookingId': booking.id, 'paymentIntentId': _paymentIntentId},
      );
      log('[booking] AIRWALLEX flow (€$chargeTotal0812) — pi=$_paymentIntentId');

      // v23.1 part 47/49 — saved-card branching :
      //   serverConfirmed=true   → skip HPP entirely, mark paid directly
      //   nextActionUrl present  → 3DS challenge, open that URL in WebView
      //   savedCardError present → consent unusable, surface to user
      //   else                   → regular HPP (new card flow)
      final bool serverConfirmed =
          paymentIntentResponse['serverConfirmed'] == true;
      final String? nextActionUrl =
          paymentIntentResponse['nextActionUrl'] as String?;
      final String? savedCardError =
          paymentIntentResponse['savedCardError'] as String?;

      if (serverConfirmed && _paymentIntentId != null && _paymentIntentId!.isNotEmpty) {
        AppLogger.logUserAction(
          'Airwallex Payment Confirmed (saved card, no HPP)',
          data: {'bookingId': booking.id, 'paymentIntentId': _paymentIntentId},
        );
        await confirmPayment(paymentIntentId: _paymentIntentId!);
        return;
      }

      // Saved card was rejected by Airwallex (disabled / expired / declined).
      // Tell the user clearly + abort instead of silently asking them to
      // re-enter the same broken card.
      if (savedCardError != null && savedCardError.isNotEmpty) {
        AppLogger.logError('Saved card unusable', error: savedCardError);
        AppLog655.error('PAY_SAVED_CARD', screen: 'paiement');
        track654(kEvPayFail654, path: kFunnelPathPayment654);
        CustomSnackbar.showError(
          title: 'payment_failed_title'.tr,
          message: savedCardError,
        );
        isProcessing.value = false;
        return;
      }

      // 3DS challenge for the saved card — open the action URL directly so
      // the user just confirms the bank challenge (no card re-entry).
      if (nextActionUrl != null && nextActionUrl.isNotEmpty) {
        AppLogger.logUserAction(
          'Saved card 3DS challenge',
          data: {'bookingId': booking.id, 'nextActionUrl': nextActionUrl},
        );
        // We pass the 3DS URL via clientSecret slot — the WebView screen
        // handles a direct URL when clientSecret looks like a full https
        // URL (rather than the bridge query). See airwallex_payment_service
        // for the dispatch.
        final result3ds = await _openGateway654(
          intentId: _paymentIntentId ?? '',
          clientSecret: _clientSecret!,
          customerId: customerId,
          directUrl: nextActionUrl,
        );
        if (result3ds.isSuccess && _paymentIntentId != null) {
          gatewaySucceeded654 = true; // ZOE 654 — dès l'accord de la banque : plus aucune annulation d'intention
          await confirmPayment(paymentIntentId: _paymentIntentId!);
        } else if (result3ds.outcome == AirwallexPaymentOutcome.failed) {
          AppLog655.error('PAY_3DS_FAILED', screen: 'paiement');
          track654(kEvPayFail654, path: kFunnelPathPayment654);
          CustomSnackbar.showError(
            title: 'payment_failed_title'.tr,
            message: result3ds.errorMessage ?? 'common_error_message'.tr,
          );
          isProcessing.value = false;
        } else {
          isProcessing.value = false;
        }
        return;
      }

      final result = await _openGateway654(
        intentId: _paymentIntentId ?? '',
        clientSecret: _clientSecret!,
        customerId: customerId,
      );
      if (result.isSuccess) {
        gatewaySucceeded654 = true; // ZOE 654 — dès l'accord de la banque : plus aucune annulation d'intention
        AppLogger.logUserAction(
          'Airwallex Payment Confirmed',
          data: {'bookingId': booking.id, 'paymentIntentId': _paymentIntentId},
        );
        if (_paymentIntentId != null && _paymentIntentId!.isNotEmpty) {
          await confirmPayment(paymentIntentId: _paymentIntentId!);
        } else {
          // 08/12 (lot B) — retour « réussi » SANS identifiant d'intention : on
          // ne conclut jamais « payé » sur un simple retour d'écran → « on
          // finalise » (l'état réel se relit depuis la réservation).
          _showResult654(PayOutcome654.pending);
          isProcessing.value = false;
        }
      } else if (result.outcome == AirwallexPaymentOutcome.failed) {
        AppLogger.logError('Airwallex payment failed', error: result.errorMessage);
        AppLog655.error('PAY_FAILED', screen: 'paiement');
        track654(kEvPayFail654, path: kFunnelPathPayment654);
        CustomSnackbar.showError(
          title: 'payment_failed_title'.tr,
          // 655 (vu au simulateur) — page de paiement revenue en échec sans
          // détail : « Une erreur est survenue… contacte le support » faisait
          // peur ; on dit que rien n'a été débité et quoi faire.
          message: result.errorMessage ??
              (kPayRecap655 ? 'cand655_pay_failed'.tr : 'common_error_message'.tr),
        );
        isProcessing.value = false;
      } else {
        // outcome == cancelled → avant : silence. 655 (ZOE n°9) — on dit que
        // rien n'a été débité et où reprendre.
        if (kPayRecap655) {
          CustomSnackbar.showInfo(
            title: 'cand655_pay_nothing_title'.tr,
            message: payNothingCharged655(booking),
          );
        }
        isProcessing.value = false;
      }
    } on ApiException catch (error) {
      AppLogger.logError('Payment initiation failed', error: error.message);
      if (await _payState667(error)) return; // 667 — jamais un 2e débit

      // v23.1 — read the structured backend code first (PAYMENT_INTENT_FAILED,
      // PROVIDER_NOT_CONFIGURED, PAYMENT_DECLINED, …) and translate via
      // AirwallexErrorTranslator. Falls back to the legacy heuristic on
      // unstructured (older backend) responses.
      String errorMessage = error.message;
      String errorTitle = 'payment_error_title'.tr;

      final code = AirwallexErrorTranslator.extractCode(error);
      // v23.1 — when backend returns a recognised non-UNKNOWN code, use the
      // localized message. Otherwise (UNKNOWN or missing code) prefer the
      // backend's `details` field — much more diagnostic than the generic
      // "Une erreur inattendue est survenue".
      // v535 — SPEC ONBOARDING P2 : l'OTP est différé à l'inscription, la
      // vérification n'est exigée qu'ICI (payer engage de l'argent). Le
      // backend répond EMAIL_NOT_VERIFIED → on ouvre directement l'écran de
      // saisie du code (déjà re-envoyé par email) au lieu d'un message d'erreur.
      if (code == 'EMAIL_NOT_VERIFIED') {
        isProcessing.value = false;
        emailNeeded.value = true;
        // 654 (A2) — on ATTEND l'écran du code (avant : `Get.to` non attendu,
        // puis l'écran de paiement faisait `Get.back()` et refermait le code
        // à peine ouvert). Code validé → le paiement repart tout seul.
        if (_emailFlow654) return; // relance : toujours pas confirmé
        _emailFlow654 = true;
        try {
          await _verifyEmailThenRetry654(
            saveCard: saveCard,
            selectedConsentId: selectedConsentId,
          );
        } finally {
          _emailFlow654 = false;
        }
        return;
      }
      if (code != null && code != 'UNKNOWN') {
        errorMessage = AirwallexErrorTranslator.translate(code);
        if (AirwallexErrorTranslator.isUserActionable(code)) {
          errorTitle = 'payment_invalid_amount_title'.tr;
        }
      } else if (code == 'UNKNOWN') {
        // Surface the raw backend message so the cause is visible.
        final details = error.details;
        if (details is Map) {
          final d = details['details'];
          if (d is String && d.isNotEmpty) {
            errorMessage = d;
          } else {
            final m = details['message'];
            if (m is String && m.isNotEmpty) errorMessage = m;
          }
        }
      } else {
        final lowered = error.message.toLowerCase();
        if (lowered.contains('amount must be at least') ||
            lowered.contains('min_amount') ||
            lowered.contains('trop petit') ||
            (lowered.contains('amount') && lowered.contains('50'))) {
          errorTitle = 'payment_invalid_amount_title'.tr;
          errorMessage = 'payment_min_amount_message'.tr;
        } else if (lowered.contains('amount') || lowered.contains('price')) {
          errorTitle = 'payment_invalid_amount_title'.tr;
          errorMessage = 'payment_invalid_amount_message'.tr;
        }
      }

      AppLog655.error('PAY_INIT_FAILED', screen: 'paiement');
      track654(kEvPayFail654, path: kFunnelPathPayment654);
      CustomSnackbar.showError(title: errorTitle, message: errorMessage);
      isProcessing.value = false;
    } catch (e) {
      AppLogger.logError('Payment initiation failed', error: e);
      AppLog655.error('PAY_INIT_ERROR', screen: 'paiement', error: e);
      track654(kEvPayFail654, path: kFunnelPathPayment654);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'payment_initiate_error'.tr,
      );
      isProcessing.value = false;
    }
  }

  /// v21.1.1 — Saved-card flow. Avec Airwallex le paiement par carte
  /// sauvegardée passe par PaymentConsent (à venir v22). Pour l'instant on
  /// fallback sur le HPP standard où le user re-saisit la carte. Migration
  /// transparente côté API : on garde la signature de la méthode pour ne
  /// pas casser les call sites.
  Future<void> initiateAndConfirmPaymentWithSavedMethod({
    required String paymentMethodId,
  }) async {
    // Pour l'instant on délègue au flow standard. Le paymentMethodId n'est
    // pas encore exploité (TODO v22 : Airwallex PaymentConsent).
    return initiateAndConfirmPayment();
  }

  /// 654 (A2) — e-mail du compte (profil gardé sur l'appareil).
  String _accountEmail654() {
    try {
      final p = GetStorage().read(StorageKeys.userProfile);
      if (p is Map) {
        final String e = (p['email'] ?? '').toString().trim();
        if (e.isNotEmpty) return e;
      }
    } catch (_) {/* facultatif */}
    // Repli : le profil chargé en mémoire (compte ouvert par un lien).
    try {
      if (Get.isRegistered<ProfileController>()) {
        return Get.find<ProfileController>().email.value.trim();
      }
    } catch (_) {/* facultatif */}
    return '';
  }

  /// 654 (A2) — ouvre l'écran du code, attend sa réponse, puis relance le
  /// paiement UNE fois. Toujours pas confirmé (ou retour sans code) : on
  /// reste sur l'écran de paiement, avec un message clair et son bouton.
  Future<void> _verifyEmailThenRetry654({
    required bool saveCard,
    String? selectedConsentId,
  }) async {
    final String email = _accountEmail654();
    CustomSnackbar.showInfo(
      title: 'pay654_email_title'.tr,
      message: 'pay654_email_snack'.tr,
    );
    final verifier = emailVerifier654 ??
        (String e) async => await Get.to<Object>(() => OtpVerificationScreen(
              email: e,
              verificationType: VerificationType.signup,
              userType: 'pet_owner',
              returnOnVerified: true,
              sendCodeOnOpen: true,
            ));
    Object? answer;
    try {
      answer = await verifier(email);
    } catch (e) {
      AppLogger.logError('654 email check failed', error: e);
    }
    if (answer != true && answer != 'check') {
      // Retour sans code : l'écran de paiement reste là, bouton compris.
      return;
    }
    await initiateAndConfirmPayment(
      saveCard: saveCard,
      selectedConsentId: selectedConsentId,
    );
    if (emailNeeded.value) {
      CustomSnackbar.showWarning(
        title: 'pay654_email_title'.tr,
        message: 'pay654_email_still'.tr,
      );
    }
  }

  /// Après un paiement ACCEPTÉ par la banque : met à jour l'app (événement
  /// Meta, listes, bandeaux). Jamais bloquant.
  Future<void> _afterPaid654(String paymentIntentId) async {
    AppLogger.logUserAction(
      'Payment Confirmed',
      data: {'bookingId': booking.id, 'paymentIntentId': paymentIntentId},
    );
    // 636 — réservation PAYÉE côté propriétaire → Meta `fb_mobile_purchase`
    // (montant + devise, pour l'optimisation ROAS). Non bloquant.
    unawaited(
      MetaEvents636.instance.logBookingPaid(
        amount: chargeTotal0812,
        currency: currency,
        bookingId: booking.id,
        paymentIntentId: paymentIntentId,
      ),
    );
    // v23.1 part 24 — fix Daniel : après confirmPayment, recharger
    // immédiatement BookingsController + ApplicationsController + Notifs
    // pour que le bandeau home owner reflète le nouveau status (le booking
    // passe de "à payer" à "payé"). Sinon le bandeau "X a accepté ! Payer"
    // restait visible jusqu'au prochain refresh périodique 30s.
    _listsFresh661 = true;
    try {
      await refreshOwnerLists661();
    } catch (e) {
      AppLogger.logDebug('Post-payment refresh skipped: $e');
    }
  }

  /// 654 (A5) — la réservation est-elle payée côté serveur ? On retente
  /// d'abord la confirmation (c'est elle qui finalise), puis on lit l'état
  /// réel (`GET /bookings/:id/payment-status`). Ne lève jamais.
  Future<bool> _isPaidNow654(String paymentIntentId) async =>
      (await _settleNow654(paymentIntentId)) == Settle654.paid;

  /// ZOE 654 — même lecture, à trois issues : payée, NON payée de façon
  /// certaine (la banque dit que l'intention attend encore une carte, est
  /// annulée ou a échoué), ou inconnu (panne, état intermédiaire).
  Future<Settle654> _settleNow654(String paymentIntentId) async {
    try {
      await _ownerRepository.confirmPayment(
        bookingId: booking.id,
        paymentIntentId: paymentIntentId,
      );
      return Settle654.paid;
    } catch (_) {/* on lit l'état ci-dessous */}
    try {
      final st = await _ownerRepository.getPaymentStatus(bookingId: booking.id);
      return settleFromStatus654(st, paymentIntentId: paymentIntentId);
    } catch (_) {
      return Settle654.unknown;
    }
  }

  /// 654 — bouton « Voir si c'est prêt » de l'écran « on finalise » : vrai
  /// si la réservation est payée (l'écran de succès est alors affiché).
  Future<bool> recheckPaid654({required String paymentIntentId}) async {
    final bool paid = await _isPaidNow654(paymentIntentId);
    if (!paid) return false;
    await _afterPaid654(paymentIntentId);
    _showResult654(PayOutcome654.paid, transactionId: paymentIntentId);
    return true;
  }

  /// Confirms payment with backend after successful payment.
  ///
  /// 654 (A5) — cette méthode n'est appelée qu'APRÈS un paiement accepté par
  /// la banque. Si la confirmation échoue (réseau, serveur occupé), l'écran
  /// ne dit plus jamais « échec » : on relit l'état réel de la réservation,
  /// quelques essais espacés. Payée → succès. Toujours inconnu → « Paiement
  /// reçu, on finalise ta réservation ».
  Future<void> confirmPayment({required String paymentIntentId}) async {
    try {
      bool paid = false;
      Settle654 last = Settle654.unknown;
      try {
        await _ownerRepository.confirmPayment(
          bookingId: booking.id,
          paymentIntentId: paymentIntentId,
        );
        paid = true;
      } catch (error) {
        AppLogger.logError('Payment confirmation failed (654 : on relit l\'état réel)',
            error: error is ApiException ? error.message : error);
        for (final Duration wait in settleDelays654) {
          await Future<void>.delayed(wait);
          last = await _settleNow654(paymentIntentId);
          if (last == Settle654.paid) {
            paid = true;
            break;
          }
        }
      }
      if (paid) {
        await _afterPaid654(paymentIntentId);
        _showResult654(PayOutcome654.paid, transactionId: paymentIntentId);
      } else if (last == Settle654.notPaid) {
        // ZOE 654 — après tous les essais, la banque dit ELLE-MÊME que rien
        // n'a été payé : jamais « Paiement reçu » dans ce cas (rien n'est
        // débité). Écran d'échec ordinaire, avec « Réessayer ».
        _showResult654(PayOutcome654.failed, transactionId: paymentIntentId);
      } else {
        _showResult654(PayOutcome654.pending, transactionId: paymentIntentId);
      }
    } finally {
      isProcessing.value = false;
    }
  }
}

/// 661 — ouverture de la réservation payée (Réservations › fiche). Remplaçable en test.
Future<void> Function(String bookingId, String firstName) openPaidBooking661 =
    (bookingId, firstName) => DeepLinkService.instance.openPaidBooking661(bookingId, firstName: firstName);

/// 661 — relit réservations + candidatures (+ pastilles) du propriétaire :
/// carte principale de l'accueil et badge Réservations à jour tout de suite.
/// Appelée au retour de la page de paiement, payé ou non. Remplaçable en test.
Future<void> Function() refreshOwnerLists661 = () async {
  if (Get.isRegistered<BookingsController>()) {
    // `force` : la garde anti-rafale (refresh657) ne doit pas sauter CE
    // rechargement-là ; `silent` : pas de chargement plein écran.
    await Get.find<BookingsController>().loadBookings(silent: true, force: true);
  }
  if (Get.isRegistered<ApplicationsController>()) {
    await Get.find<ApplicationsController>().loadApplications();
  }
  if (Get.isRegistered<NotificationsController>()) {
    Get.find<NotificationsController>().refreshUnreadCount();
  }
};

/// 654 — issue affichée après la page de paiement.
enum PayOutcome654 { paid, pending, failed }

/// ZOE 654 — issue de la lecture de l'état réel après un paiement accepté.
enum Settle654 { paid, notPaid, unknown }

/// ZOE 654 — `notPaid` seulement quand la banque le dit sans ambiguïté POUR
/// CETTE intention : elle attend encore un moyen de paiement, est annulée, a
/// échoué ou a expiré. Tout le reste (panne, capture en cours, intention
/// détachée, autre intention) reste `unknown` → « on finalise ». Pure, testée.
Settle654 settleFromStatus654(Map<String, dynamic> status, {String? paymentIntentId}) {
  if (paidFromStatus654(status)) return Settle654.paid;
  final String attached = (status['paymentIntentId'] ?? '').toString().trim();
  if (paymentIntentId != null && paymentIntentId.isNotEmpty && attached != paymentIntentId) {
    return Settle654.unknown;
  }
  final String i = (status['paymentIntentStatus'] ?? '').toString().toLowerCase().trim();
  const Set<String> dead = <String>{'requires_payment_method', 'cancelled', 'canceled', 'failed', 'expired'};
  return dead.contains(i) ? Settle654.notPaid : Settle654.unknown;
}

/// 654 (A5) — lecture de `GET /bookings/:id/payment-status` : payée si la
/// réservation est marquée payée OU si la banque déclare l'intention réussie.
/// Pure, testée.
bool paidFromStatus654(Map<String, dynamic> status) {
  final String p = (status['paymentStatus'] ?? '').toString().toLowerCase().trim();
  if (p == 'paid') return true;
  final String i = (status['paymentIntentStatus'] ?? '').toString().toLowerCase().trim();
  return i == 'succeeded';
}
