import 'dart:async';
// v20.1 — Airwallex payment via Hosted Payment Page in a webview.
//
// Pourquoi pas le SDK Flutter natif ?
//   La 0.0.2 publiée sur pub.dev avait un bug (lib/ vide, package
//   incompilable) et la 0.1.13 (sortie le 24 avril 2026) n'a pas encore de
//   doc publique. La Hosted Payment Page d'Airwallex est aussi robuste,
//   supporte Apple Pay / Google Pay / Klarna automatiquement, et ne dépend
//   d'aucun SDK natif → un seul code path, plus simple à maintenir.
//
// Flow :
//   1. Backend crée un PaymentIntent → renvoie {intentId, clientSecret, ...}
//   2. App ouvre `https://hopetsit.com/pay?intent=...&secret=...&currency=EUR&country=FR`
//      dans une WebView plein écran
//   3. La page sur hopetsit.com charge airwallex.js et appelle
//      Airwallex.redirectToCheckout() → user atterrit sur la vraie page
//      sécurisée Airwallex
//   4. Une fois le paiement validé, Airwallex redirige vers
//      `https://hopetsit.com/pay/done?status=success`
//   5. La WebView détecte cette URL et se ferme avec le bon outcome.
//
// Toute l'UI Airwallex est servie par leur infra (PCI-DSS) — on ne touche
// jamais aux données carte de l'utilisateur.

import 'package:hopetsit/utils/currency_helper.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_config.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

enum AirwallexPaymentOutcome { success, cancelled, failed }

/// 654 (A6) — pays envoyé à la page de paiement, déduit de la devise de la
/// réservation : une demande en dollars n'ouvre plus une page « France ».
/// Devise inconnue ou euro → FR (comportement d'avant). Pure, testée.
String countryForCurrency654(String? currency) {
  switch ((currency ?? '').trim().toUpperCase()) {
    case 'USD':
      return 'US';
    case 'GBP':
      return 'GB';
    case 'CHF':
      return 'CH';
    case 'KRW':
      return 'KR';
    case 'JPY':
      return 'JP';
    default:
      return 'FR';
  }
}

class AirwallexPaymentResult {
  final AirwallexPaymentOutcome outcome;
  final String? errorMessage;

  const AirwallexPaymentResult(this.outcome, {this.errorMessage});

  bool get isSuccess => outcome == AirwallexPaymentOutcome.success;
}

class AirwallexPaymentService {
  AirwallexPaymentService._();

  /// v23.1 part 57 — switched from external `hopetsit.com/pay` (opaque,
  /// can't be debugged from our side) to our own Render-hosted bridge at
  /// `/api/v1/airwallex/checkout`. Same Airwallex.js call internally,
  /// but we control the page so we can guarantee saved cards display
  /// correctly via the customer_id attached to the PaymentIntent.
  static String get _bridgeBase => ApiConfig.baseUrl;

  /// Init du service. No-op : pas de SDK natif à initialiser, juste un log
  /// pour confirmer au boot que la couche Airwallex est branchée.
  static Future<void> init({bool live = true}) async {
    AppLogger.logInfo(
      '[airwallex] webview HPP service ready (live=$live, bridge=$_bridgeBase)',
    );
  }

  /// Ouvre la WebView Airwallex et attend le résultat du paiement.
  ///
  /// [intentId] / [clientSecret] proviennent de la réponse backend create-intent.
  /// [amount] est en unités majeures (EUR pas cents). [currency] en ISO upper.
  ///
  /// [customerId] — identifiant du client Airwallex renvoyé par le backend.
  /// Indispensable pour que la page affiche les cartes enregistrées : on le
  /// passe au pont, qui le transmet à `redirectToCheckout`.
  ///
  /// Retourne [AirwallexPaymentOutcome.success] si le paiement est confirmé,
  /// `cancelled` si l'user ferme la WebView, `failed` sinon.
  static Future<AirwallexPaymentResult> confirmPaymentIntent({
    required String intentId,
    required String clientSecret,
    required double amount,
    required String currency,
    String countryCode = 'FR',
    String? customerId,
    bool live = true,
    // v23.1 part 49 — optional 3DS challenge URL. When provided we open
    // it directly in the WebView instead of the bridge URL ; the user
    // doesn't need to re-enter the saved card, just confirm the 3DS
    // challenge from their bank. After 3DS Airwallex redirects to a
    // success URL the WebView detects (same /pay/done convention).
    String? directUrl,
    // 655 (ZOE n°8) — rappel de la réservation sous le montant (bandeau rouge).
    String recap = '',
  }) async {
    if (intentId.isEmpty || clientSecret.isEmpty) {
      return const AirwallexPaymentResult(
        AirwallexPaymentOutcome.failed,
        errorMessage: 'Missing intentId or clientSecret',
      );
    }

    final Uri uri;
    if (directUrl != null && directUrl.isNotEmpty) {
      uri = Uri.parse(directUrl);
      AppLogger.logInfo('[airwallex] opening 3DS webview → ${uri.toString()}');
    } else {
      final env = live ? 'prod' : 'demo';
      // v23.1 part 57 — call our self-hosted bridge at
      // /api/v1/airwallex/checkout (Render). We append query params; the
      // backend renders an HTML page that loads Airwallex.js and calls
      // payments.redirectToCheckout(intent_id, client_secret, …) — at
      // which point Airwallex auto-discovers the customer's saved cards
      // via the customer_id attached on the PaymentIntent and shows
      // them on the HPP.
      final base = Uri.parse(_bridgeBase);
      uri = base.replace(
        path: '${base.path}/airwallex/checkout',
        queryParameters: {
          'intent':   intentId,
          'secret':   clientSecret,
          'currency': currency.toUpperCase(),
          'country':  countryCode.toUpperCase(),
          'env':      env,
          // v568 — CAUSE RACINE de « ma carte n'est pas proposée au
          // paiement » : sans `customer`, la page Airwallex ouvre un
          // formulaire vierge. Avec lui, elle liste les cartes déjà
          // enregistrées (CVC seulement) et pré-coche « enregistrer ma
          // carte ». Chaque flux (réservation, abonnement, boutique, don,
          // KYC) renvoie désormais `customerId` à la création de
          // l'intention — on le relaie ici.
          if (customerId != null && customerId.isNotEmpty) 'customer': customerId,
        },
      );
      AppLogger.logInfo('[airwallex] opening HPP webview → ${uri.toString()}');
    }

    final result = await Get.to<AirwallexPaymentResult>(
      () => _AirwallexCheckoutScreen(
        url: uri,
        amount: amount,
        currency: currency,
        recap: recap,
      ),
      fullscreenDialog: true,
    );

    return result ??
        const AirwallexPaymentResult(AirwallexPaymentOutcome.cancelled);
  }
}

// ─── Internal: webview screen ────────────────────────────────────────────────

class _AirwallexCheckoutScreen extends StatefulWidget {
  final Uri url;
  final double amount;
  final String currency;
  final String recap;

  const _AirwallexCheckoutScreen({
    required this.url,
    required this.amount,
    required this.currency,
    this.recap = '',
  });

  @override
  State<_AirwallexCheckoutScreen> createState() => _AirwallexCheckoutScreenState();
}

class _AirwallexCheckoutScreenState extends State<_AirwallexCheckoutScreen> {
  late final WebViewController _controller;
  bool _resolved = false;
  bool _loading = true;
  Timer? _bridgeTimer655;

  @override
  void dispose() {
    _bridgeTimer655?.cancel();
    super.dispose();
  }

  @override
  void initState() {
    super.initState();
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(Colors.white)
      ..setNavigationDelegate(NavigationDelegate(
        onPageStarted: (url) {
          if (!_resolved) _maybeResolveFromUrl(url);
        },
        onPageFinished: (url) {
          // 655 (ZOE n°8, page blanche vue une fois) — la 1re page est notre
          // PONT, qui redirige aussitôt vers Airwallex : le rond « Connexion
          // sécurisée… » reste jusqu'à la vraie page (ou 6 s au plus).
          final bool bridge = url.contains('/airwallex/checkout');
          if (!bridge) {
            if (mounted) setState(() => _loading = false);
          } else {
            _bridgeTimer655 ??= Timer(const Duration(seconds: 6), () {
              if (mounted && _loading) setState(() => _loading = false);
            });
          }
          if (!_resolved) _maybeResolveFromUrl(url);
        },
        onUrlChange: (change) {
          final url = change.url;
          if (url != null && !_resolved) _maybeResolveFromUrl(url);
        },
        onNavigationRequest: (request) {
          if (!_resolved && _looksLikeDoneUrl(request.url)) {
            _resolveFromUrl(request.url);
            return NavigationDecision.prevent;
          }
          return NavigationDecision.navigate;
        },
        onWebResourceError: (err) {
          AppLogger.logError(
            '[airwallex] webview error: ${err.errorCode} ${err.description}',
          );
        },
      ));
    unawaited(_load664());
  }

  /// 664 — Google Pay a besoin d'une autorisation de la fenêtre web sur Android (Apple Pay n'en demande pas sur
  /// iPhone). Sans effet tant que le serveur ne propose pas ces moyens de paiement ; un échec n'empêche jamais la
  /// page de paiement de s'ouvrir.
  Future<void> _load664() async {
    try {
      final platform = _controller.platform;
      if (platform is AndroidWebViewController &&
          await platform.isWebViewFeatureSupported(WebViewFeatureType.paymentRequest)) {
        await platform.setPaymentRequestEnabled(true);
      }
    } catch (e) {
      AppLogger.logError('[airwallex] payment request indisponible : $e');
    }
    if (mounted) await _controller.loadRequest(widget.url);
  }

  bool _looksLikeDoneUrl(String url) =>
      // v23.1 part 57 — accept both old `/pay/done` (legacy hopetsit.com
      // bridge) and new `/checkout/done` (our self-hosted Render bridge).
      url.contains('/pay/done') || url.contains('/checkout/done');

  void _maybeResolveFromUrl(String url) {
    if (_looksLikeDoneUrl(url)) _resolveFromUrl(url);
  }

  void _resolveFromUrl(String url) {
    if (_resolved) return;
    _resolved = true;
    final uri = Uri.tryParse(url);
    final status = (uri?.queryParameters['status'] ?? '').toLowerCase();
    AirwallexPaymentOutcome outcome;
    if (status == 'success') {
      outcome = AirwallexPaymentOutcome.success;
    } else if (status == 'cancel') {
      outcome = AirwallexPaymentOutcome.cancelled;
    } else {
      outcome = AirwallexPaymentOutcome.failed;
    }
    AppLogger.logInfo('[airwallex] webview resolved → $status');
    Get.back<AirwallexPaymentResult>(result: AirwallexPaymentResult(outcome));
  }

  void _userCancel() {
    if (_resolved) return;
    _resolved = true;
    AppLogger.logInfo('[airwallex] webview closed by user');
    Get.back<AirwallexPaymentResult>(
      result: const AirwallexPaymentResult(AirwallexPaymentOutcome.cancelled),
    );
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _userCancel();
      },
      child: Scaffold(
        backgroundColor: Colors.white,
        appBar: AppBar(
          toolbarHeight: widget.recap.isNotEmpty ? 78 : null,
          backgroundColor: const Color(0xFFC92A12),
          foregroundColor: Colors.white,
          elevation: 0,
          centerTitle: true,
          title: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                'payment_secure_title'.tr,
                style: TextStyle(
                  fontWeight: FontWeight.w700,
                  fontSize: 14,
                  color: Colors.white,
                ),
              ),
              Text(
                CurrencyHelper.format(widget.currency.toUpperCase(), widget.amount), // 624 — « 72,00 € »
                style: TextStyle(
                  fontWeight: FontWeight.w600,
                  fontSize: 12,
                  color: Colors.white.withValues(alpha: 0.85),
                ),
              ),
              if (widget.recap.isNotEmpty)
                Text(
                  widget.recap,
                  key: const ValueKey<String>('pay655_recap'),
                  maxLines: 2,
                  textAlign: TextAlign.center,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontWeight: FontWeight.w500,
                    fontSize: 11,
                    height: 1.25,
                    color: Colors.white.withValues(alpha: 0.92),
                  ),
                ),
            ],
          ),
          leading: IconButton(
            icon: const Icon(Icons.close, color: Colors.white),
            onPressed: _userCancel,
          ),
        ),
        // v23.1 part 48 — improved loading UX. The previous spinner appeared
        // briefly on a white background and looked like the page was frozen.
        // The new branded full-screen loader shows a paw logo + amount +
        // "Connexion sécurisée à Airwallex…" so the user understands what's
        // happening during the 1-3s bridge load.
        body: Stack(
          children: [
            WebViewWidget(controller: _controller),
            if (_loading) _BrandedLoader(amount: widget.amount, currency: widget.currency),
          ],
        ),
      ),
    );
  }
}

/// v23.1 part 48 — branded full-screen loader for the Airwallex HPP webview.
/// Shows while the bridge page (hopetsit.com/pay) is fetching airwallex.js
/// and redirecting to the actual checkout. Prevents the "blank white screen
/// for 2 seconds" effect and gives the user confidence the payment is
/// actually loading securely.
class _BrandedLoader extends StatelessWidget {
  final double amount;
  final String currency;

  const _BrandedLoader({required this.amount, required this.currency});

  @override
  Widget build(BuildContext context) {
    return Container(
      color: Colors.white,
      child: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 80,
              height: 80,
              decoration: BoxDecoration(
                color: const Color(0xFFC92A12).withValues(alpha: 0.1),
                shape: BoxShape.circle,
              ),
              alignment: Alignment.center,
              child: const Icon(
                Icons.lock_rounded,
                size: 36,
                color: Color(0xFFC92A12),
              ),
            ),
            const SizedBox(height: 24),
            const SizedBox(
              width: 32,
              height: 32,
              child: CircularProgressIndicator(
                color: Color(0xFFC92A12),
                strokeWidth: 3,
              ),
            ),
            const SizedBox(height: 24),
            // ZOE 23/09 — était « Connexion sécurisée… » en dur : du
            // français affiché dans les 9 langues. La clé existait déjà.
            Text(
              'payment_connecting'.tr,
              style: const TextStyle(
                fontWeight: FontWeight.w700,
                fontSize: 16,
                color: Color(0xFF261B18),
              ),
            ),
            const SizedBox(height: 8),
            Text(
              CurrencyHelper.format(currency.toUpperCase(), amount), // 624
              style: const TextStyle(
                fontWeight: FontWeight.w600,
                fontSize: 22,
                color: Color(0xFFC92A12),
              ),
            ),
            const SizedBox(height: 16),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 32),
              child: Text(
                'payment_airwallex_pci'.tr,
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 12,
                  color: Color(0xFF8A6C64),
                  height: 1.4,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
