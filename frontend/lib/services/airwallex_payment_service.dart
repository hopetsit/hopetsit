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
import 'package:hopetsit/services/google_pay_tab665.dart';
import 'package:hopetsit/utils/app_images.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/widgets/pub662_kit.dart';
import 'package:hopetsit/widgets/ui661.dart';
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

/// 667 — montant affiché autour de la page de paiement ; '' quand le serveur ne
/// l'a pas donné (jamais « 0,00 » ni un prix écrit en dur). Pure.
String payAmountLabel667(String currency, double amount) =>
    amount > 0 && currency.trim().isNotEmpty ? CurrencyHelper.format(currency.toUpperCase(), amount) : '';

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
    // 665 — « Payer avec Google Pay » (Android). Faux quand le but est
    // d'enregistrer une carte (« Mes cartes »).
    bool googlePay = true,
    // 667 — le moyen déjà choisi sur le récapitulatif : 'wallet' (Apple Pay /
    // Google Pay) ou 'card'. Null : l'écran « Comment veux-tu payer ? »
    // d'avant. Les MÊMES gestes que les deux boutons de cet écran.
    String? method667,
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
          // 665 — la page de paiement dans la langue de l'app.
          if ((Get.locale?.languageCode ?? '').isNotEmpty) 'lang': Get.locale!.languageCode,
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
        // Validation 3D Secure d'une carte déjà choisie : pas de second moyen.
        gpayIntentId: googlePay && (directUrl == null || directUrl.isEmpty) ? intentId : '',
        method667: method667,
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
  final String gpayIntentId;

  /// 667 — 'wallet' | 'card' | null (voir [AirwallexPaymentService.confirmPaymentIntent]).
  final String? method667;

  const _AirwallexCheckoutScreen({
    required this.url,
    required this.amount,
    required this.currency,
    this.recap = '',
    this.gpayIntentId = '',
    this.method667,
  });

  @override
  State<_AirwallexCheckoutScreen> createState() => _AirwallexCheckoutScreenState();
}

class _AirwallexCheckoutScreenState extends State<_AirwallexCheckoutScreen> with WidgetsBindingObserver {
  late final WebViewController _controller;
  bool _resolved = false;
  bool _loading = true;
  Timer? _bridgeTimer655;
  late final GooglePayTab665 _gpay = GooglePayTab665(
    intentId: widget.gpayIntentId,
    checkoutUrl: _urlFor('google'),
  );

  /// 665 (Daniel, 14/12 : « mets les choix en priorité, avec un beau design ») —
  /// moyen du téléphone proposé EN PREMIER : 'google' (Android), 'apple'
  /// (iPhone), '' = aucun (page de paiement complète, comme avant).
  String _wallet = '';

  /// Choix fait : 'apple' | 'card' | 'all'. Null : l'écran de choix est affiché.
  String? _choice;
  bool _optionsReady = false;
  bool _failed665 = false;

  Uri _urlFor(String only) => widget.url.replace(
        queryParameters: <String, String>{...widget.url.queryParameters, 'only': only},
      );

  Future<void> _prepareChoice665() async {
    if (widget.gpayIntentId.isNotEmpty) {
      await _gpay.prepare();
      if (_gpay.available) {
        _wallet = 'google';
      } else if (await GooglePayTab665.applePayOn()) {
        _wallet = 'apple';
      }
    }
    if (!mounted) return;
    setState(() => _optionsReady = true);
    // Aucun moyen du téléphone : directement la page de paiement.
    if (_wallet.isEmpty) {
      _openPage665('all');
      return;
    }
    // 667 — choix déjà fait sur le récapitulatif : exactement ce que font les
    // deux boutons de l'écran de choix (qui reste en dessous : refus, annulation
    // ou retour y ramènent, même intention, rien n'est débité).
    if (widget.method667 == 'wallet') {
      _payWallet665();
    } else if (widget.method667 == 'card') {
      _openPage665('card');
    }
  }

  /// Bouton du téléphone de l'écran de choix (et choix fait sur le récapitulatif).
  void _payWallet665() {
    _failed665 = false;
    if (_wallet == 'google') {
      unawaited(_gpay.start());
    } else {
      _openPage665('apple');
    }
  }

  void _openPage665(String choice) {
    _bridgeTimer655?.cancel();
    _bridgeTimer655 = null;
    setState(() {
      _choice = choice;
      _loading = true;
      _failed665 = false;
    });
    unawaited(_load664(choice == 'all' ? widget.url : _urlFor(choice)));
  }

  /// Flèche « retour » : de la page de paiement vers le choix ; du choix, on sort.
  void _back665() {
    if (_wallet.isNotEmpty && _choice != null && !_resolved) {
      setState(() => _choice = null);
    } else {
      _userCancel();
    }
  }

  void _onGpay665() {
    if (!mounted) return;
    if (_gpay.state == GpayState665.paid && !_resolved) {
      _resolved = true;
      AppLogger.logInfo('[airwallex] Google Pay (onglet) → payé');
      Get.back<AirwallexPaymentResult>(
        result: const AirwallexPaymentResult(AirwallexPaymentOutcome.success),
      );
      return;
    }
    setState(() {});
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      unawaited(_gpay.appVisible());
    } else if (state == AppLifecycleState.paused || state == AppLifecycleState.hidden) {
      _gpay.appHidden();
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _gpay.removeListener(_onGpay665);
    _gpay.dispose();
    _bridgeTimer655?.cancel();
    super.dispose();
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _gpay.addListener(_onGpay665);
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
    unawaited(_prepareChoice665());
  }

  /// 664 — Google Pay a besoin d'une autorisation de la fenêtre web sur Android (Apple Pay n'en demande pas sur
  /// iPhone). Sans effet tant que le serveur ne propose pas ces moyens de paiement ; un échec n'empêche jamais la
  /// page de paiement de s'ouvrir.
  Future<void> _load664(Uri url) async {
    try {
      final platform = _controller.platform;
      if (platform is AndroidWebViewController &&
          await platform.isWebViewFeatureSupported(WebViewFeatureType.paymentRequest)) {
        await platform.setPaymentRequestEnabled(true);
      }
    } catch (e) {
      AppLogger.logError('[airwallex] payment request indisponible : $e');
    }
    if (mounted) await _controller.loadRequest(url);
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
    final uri = Uri.tryParse(url);
    final status = (uri?.queryParameters['status'] ?? '').toLowerCase();
    // 665 — refusé ou annulé : on revient au CHOIX (même intention, rien n'est
    // débité), la personne réessaie ou change de moyen au lieu de tout quitter.
    if (status != 'success' && _wallet.isNotEmpty) {
      if (_choice == null || !mounted) return;
      AppLogger.logInfo('[airwallex] webview → $status, retour au choix');
      setState(() {
        _choice = null;
        _failed665 = status != 'cancel';
      });
      return;
    }
    _resolved = true;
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
        if (!didPop) _back665();
      },
      child: Scaffold(
        backgroundColor: Colors.white,
        appBar: AppBar(
          // 665 — sur l'écran de choix, montant et rappel sont dans la page.
          toolbarHeight: widget.recap.isNotEmpty && _choice != null ? 78 : null,
          backgroundColor: const Color(0xFFE53715),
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
              if (_choice != null || _wallet.isEmpty) Text(
                payAmountLabel667(widget.currency, widget.amount), // 624 — « 72,00 € »
                style: TextStyle(
                  fontWeight: FontWeight.w600,
                  fontSize: 12,
                  color: Colors.white.withValues(alpha: 0.85),
                ),
              ),
              if (widget.recap.isNotEmpty && (_choice != null || _wallet.isEmpty))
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
            icon: Icon(
              _wallet.isNotEmpty && _choice != null ? Icons.arrow_back_rounded : Icons.close,
              color: Colors.white,
            ),
            onPressed: _back665,
          ),
        ),
        // v23.1 part 48 — improved loading UX. The previous spinner appeared
        // briefly on a white background and looked like the page was frozen.
        // The new branded full-screen loader shows a paw logo + amount +
        // "Connexion sécurisée à Airwallex…" so the user understands what's
        // happening during the 1-3s bridge load.
        body: Stack(
          children: [
            if (_choice != null) WebViewWidget(controller: _controller),
            if (!_optionsReady || (_choice != null && _loading))
              _BrandedLoader(amount: widget.amount, currency: widget.currency),
            if (_optionsReady && _choice == null && _wallet.isNotEmpty)
              PayChoice665(
                amount: payAmountLabel667(widget.currency, widget.amount),
                recap: widget.recap,
                wallet: _wallet,
                notDone: _gpay.notDone || _failed665,
                onWallet: _payWallet665,
                onCard: () => _openPage665('card'),
              ),
            if (_gpay.state == GpayState665.waiting || _gpay.state == GpayState665.checking)
              GooglePayWait665(
                checking: _gpay.state == GpayState665.checking,
                onCard: () {
                  _gpay.useCard();
                  _openPage665('card');
                },
              ),
          ],
        ),
      ),
    );
  }
}

/// 665 (Daniel, 14/12 : « mets les choix en priorité, avec un beau design :
/// Google Pay et carte, Apple Pay et carte ») — écran de choix, le même pour
/// tous les paiements. Le moyen du téléphone d'abord, la carte juste dessous ;
/// un appui suffit, pas de bouton « valider » en plus.
class PayChoice665 extends StatelessWidget {
  const PayChoice665({
    super.key,
    required this.amount,
    required this.wallet,
    required this.onWallet,
    required this.onCard,
    this.recap = '',
    this.notDone = false,
  });

  /// Montant déjà formaté (« 12,00 € »).
  final String amount;

  /// 'google' | 'apple'.
  final String wallet;
  final String recap;
  final bool notDone;
  final VoidCallback onWallet;
  final VoidCallback onCard;

  /// « Promeneur Paul · 14 déc. » puis « annulation gratuite 72 h » : jamais
  /// un « h » seul sur sa ligne.
  String get _recapLines {
    final parts = recap.split(' · ');
    if (parts.length < 3 || parts.last.isEmpty) return recap;
    // 671 — nouvelle ligne = majuscule (« Annulation gratuite 72 h »).
    return '${parts.take(parts.length - 1).join(' · ')}\n${parts.last[0].toUpperCase()}${parts.last.substring(1)}';
  }

  @override
  Widget build(BuildContext context) {
    final bool apple = wallet == 'apple';
    final bool dark = P662.dark(context);
    final Color owner = P662.on(context, P662.owner);
    return Container(
      key: const Key('pay665_choice'),
      color: P662.surface(context),
      width: double.infinity,
      height: double.infinity,
      child: SingleChildScrollView(
        padding: EdgeInsets.fromLTRB(20, 22, 20, 24 + MediaQuery.paddingOf(context).bottom),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              padding: const EdgeInsets.fromLTRB(20, 20, 20, 20),
              decoration: BoxDecoration(
                color: P662.field(context),
                borderRadius: BorderRadius.circular(24),
                border: Border.all(color: P662.line(context)),
              ),
              child: Column(
                children: [
                  Text('pay665_amount'.tr, style: P662.help(context)),
                  const SizedBox(height: 2),
                  if (amount.isNotEmpty) FittedBox(
                    child: Text(
                      amount,
                      key: const Key('pay665_amount'),
                      style: P662.title(context).copyWith(fontSize: 40, height: 1.15),
                    ),
                  ),
                  if (recap.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Text(_recapLines, textAlign: TextAlign.center, style: P662.help(context)),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 26),
            Text('pay665_title'.tr, style: P662.title(context).copyWith(fontSize: 21)),
            if (notDone) ...[
              const SizedBox(height: 8),
              Text(
                'gpay665_not_done'.tr,
                key: const Key('gpay665_note'),
                style: P662.strong(context, color: dark ? P662.ownerOnDark : P662.error, size: 14.5),
              ),
            ],
            const SizedBox(height: 14),
            _PayOption665(
              key: const Key('pay665_wallet'),
              title: apple ? 'Apple Pay' : 'Google Pay',
              subtitle: 'pay665_fast'.tr,
              badge: 'pay665_best'.tr,
              background: Colors.black,
              border: dark ? P662.fieldLineD : Colors.black,
              titleColor: Colors.white,
              subtitleColor: P662.inkD,
              tileColor: Colors.white,
              tile: apple
                  ? const Icon(Icons.apple, size: 34, color: Colors.black)
                  : Image.asset(AppImages.googleIcon, width: 28, height: 28),
              onTap: onWallet,
            ),
            const SizedBox(height: 12),
            _PayOption665(
              key: const Key('pay665_card'),
              title: 'pay665_card'.tr,
              subtitle: 'pay665_card_sub'.tr,
              background: P662.field(context),
              border: owner,
              titleColor: P662.ink(context),
              subtitleColor: P662.soft(context),
              tileColor: P662.owner,
              tile: const Icon(Icons.credit_card_rounded, size: 28, color: Colors.white),
              onTap: onCard,
            ),
            const SizedBox(height: 20),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Padding(
                  padding: const EdgeInsets.only(top: 1),
                  child: Icon(Icons.lock_rounded, size: 17, color: P662.muted(context)),
                ),
                const SizedBox(width: 8),
                Expanded(child: Text('pay665_secure'.tr, style: P662.caption(context))),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _PayOption665 extends StatelessWidget {
  const _PayOption665({
    super.key,
    required this.title,
    required this.subtitle,
    required this.background,
    required this.border,
    required this.titleColor,
    required this.subtitleColor,
    required this.tileColor,
    required this.tile,
    required this.onTap,
    this.badge,
  });
  final String title;
  final String subtitle;
  final String? badge;
  final Color background;
  final Color border;
  final Color titleColor;
  final Color subtitleColor;
  final Color tileColor;
  final Widget tile;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final BorderRadius radius = BorderRadius.circular(20);
    return Semantics(
      button: true,
      label: '$title. $subtitle',
      excludeSemantics: true,
      child: Material(
        color: background,
        shape: RoundedRectangleBorder(borderRadius: radius, side: BorderSide(color: border, width: 1.6)),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 88),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 14, 12, 14),
              child: Row(
                children: [
                  Container(
                    width: 52,
                    height: 52,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(color: tileColor, borderRadius: BorderRadius.circular(16)),
                    child: tile,
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Wrap(
                          spacing: 8,
                          runSpacing: 4,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            Text(title, style: P662.title(context).copyWith(fontSize: 19, color: titleColor)),
                            if (badge != null)
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFFFC664),
                                  borderRadius: BorderRadius.circular(99),
                                ),
                                child: Text(
                                  badge!,
                                  style: const TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w800,
                                    color: P662.inkL,
                                  ),
                                ),
                              ),
                          ],
                        ),
                        const SizedBox(height: 2),
                        Text(subtitle, style: P662.help(context).copyWith(color: subtitleColor)),
                      ],
                    ),
                  ),
                  const SizedBox(width: 6),
                  Icon(Icons.chevron_right_rounded, size: 28, color: titleColor),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// 665 — pendant que l'onglet Chrome est ouvert, puis pendant la vérification.
class GooglePayWait665 extends StatelessWidget {
  const GooglePayWait665({super.key, required this.checking, required this.onCard});
  final bool checking;
  final VoidCallback onCard;

  @override
  Widget build(BuildContext context) {
    return Container(
      color: P662.surfaceL,
      alignment: Alignment.center,
      padding: const EdgeInsets.all(28),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const SizedBox(
            width: 44,
            height: 44,
            child: CircularProgressIndicator(color: P662.owner, strokeWidth: 4),
          ),
          const SizedBox(height: 22),
          Text(
            checking ? 'gpay665_checking'.tr : 'gpay665_wait_title'.tr,
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: P662.inkL),
          ),
          if (!checking) ...[
            const SizedBox(height: 8),
            Text(
              'gpay665_wait_body'.tr,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 15, height: 1.4, color: P662.softL),
            ),
          ],
          const SizedBox(height: 26),
          Secondary661(
            key: const Key('gpay665_by_card'),
            label: 'gpay665_by_card'.tr,
            icon: Icons.credit_card_rounded,
            accent: P662.owner,
            onTap: onCard,
          ),
        ],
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
                color: const Color(0xFFE53715).withValues(alpha: 0.1),
                shape: BoxShape.circle,
              ),
              alignment: Alignment.center,
              child: const Icon(
                Icons.lock_rounded,
                size: 36,
                color: Color(0xFFE53715),
              ),
            ),
            const SizedBox(height: 24),
            const SizedBox(
              width: 32,
              height: 32,
              child: CircularProgressIndicator(
                color: Color(0xFFE53715),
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
                color: Color(0xFF210702),
              ),
            ),
            const SizedBox(height: 8),
            Text(
              payAmountLabel667(currency, amount), // 624
              style: const TextStyle(
                fontWeight: FontWeight.w600,
                fontSize: 22,
                color: Color(0xFFCF3A0B),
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
                  color: Color(0xFF8B553F),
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
