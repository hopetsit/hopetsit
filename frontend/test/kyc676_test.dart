// 676 (FLO, lot D, point 18) — vérification d'identité : après le paiement,
// elle s'ouvre TOUTE SEULE ; et sa page ne se ferme que sur une vraie adresse
// de fin, une seule fois. Aucun réseau, aucun paiement : page web factice.
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/services/airwallex_payment_service.dart';
import 'package:hopetsit/services/google_pay_tab665.dart';
import 'package:hopetsit/views/kyc/kyc_verification_screen.dart';
// ignore: depend_on_referenced_packages
import 'package:webview_flutter_platform_interface/webview_flutter_platform_interface.dart';

import 'lotd_harness.dart';

/// La dernière page web ouverte : son adresse et ce qu'elle répond à une navigation.
class _Page {
  String url = '';
  NavigationRequestCallback? onNav;
}

final List<_Page> _pages = <_Page>[];

class _FakePlatform extends WebViewPlatform {
  @override
  PlatformWebViewController createPlatformWebViewController(PlatformWebViewControllerCreationParams params) => _FakeController(params);
  @override
  PlatformNavigationDelegate createPlatformNavigationDelegate(PlatformNavigationDelegateCreationParams params) => _FakeDelegate(params);
  @override
  PlatformWebViewWidget createPlatformWebViewWidget(PlatformWebViewWidgetCreationParams params) => _FakeWidget(params);
}

class _FakeController extends PlatformWebViewController {
  _FakeController(super.params) : super.implementation() {
    _pages.add(page);
  }
  final _Page page = _Page();
  @override
  Future<void> loadRequest(LoadRequestParams params) async => page.url = '${params.uri}';
  @override
  Future<void> setPlatformNavigationDelegate(PlatformNavigationDelegate handler) async => page.onNav = (handler as _FakeDelegate).nav;
  @override
  dynamic noSuchMethod(Invocation i) => Future<void>.value();
  @override
  Future<void> setJavaScriptMode(JavaScriptMode m) async {}
  @override
  Future<void> setBackgroundColor(Color c) async {}
  @override
  Future<void> addJavaScriptChannel(JavaScriptChannelParams p) async {}
  @override
  Future<void> runJavaScript(String s) async {}
  @override
  Future<void> setUserAgent(String? u) async {}
  @override
  Future<void> enableZoom(bool e) async {}
}

class _FakeDelegate extends PlatformNavigationDelegate {
  _FakeDelegate(super.params) : super.implementation();
  NavigationRequestCallback? nav;
  @override
  Future<void> setOnNavigationRequest(NavigationRequestCallback cb) async => nav = cb;
  @override
  Future<void> setOnPageStarted(PageEventCallback cb) async {}
  @override
  Future<void> setOnPageFinished(PageEventCallback cb) async {}
  @override
  Future<void> setOnProgress(ProgressCallback cb) async {}
  @override
  Future<void> setOnWebResourceError(WebResourceErrorCallback cb) async {}
  @override
  Future<void> setOnHttpError(HttpResponseErrorCallback cb) async {}
  @override
  Future<void> setOnUrlChange(UrlChangeCallback cb) async {}
}

class _FakeWidget extends PlatformWebViewWidget {
  _FakeWidget(super.params) : super.implementation();
  @override
  Widget build(BuildContext context) => const SizedBox.expand();
}

const String _session = 'https://verify.didit.me/session/abcFailed123';

Future<void> _open(WidgetTester t) async {
  _pages.clear();
  WebViewPlatform.instance = _FakePlatform();
  GooglePayTab665.walletForTests667 = '';
  addTearDown(() => GooglePayTab665.walletForTests667 = null);
  TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(
    const MethodChannel('flutter.baseflow.com/permissions/methods'),
    (MethodCall c) async => c.method == 'requestPermissions' ? <int, int>{for (final Object? p in c.arguments as List<Object?>) p as int: 1} : 1,
  );
  bool paid = false;
  lotdResponder = (req) {
    final String p = req.url.path;
    if (p.endsWith('/kyc/status')) return <String, dynamic>{'kycStatus': paid ? 'pending_verification' : 'none', 'price': 3, 'currency': 'EUR'};
    if (p.endsWith('/kyc/initiate-payment')) {
      return <String, dynamic>{'paymentIntent': <String, dynamic>{'id': 'int_test', 'clientSecret': 'cs_test'}, 'price': 3, 'currency': 'EUR'};
    }
    if (p.endsWith('/kyc/confirm-payment')) paid = true;
    if (p.endsWith('/kyc/start')) return <String, dynamic>{'oneTimeLink': _session};
    return <String, dynamic>{};
  };
  lotdPhone(t);
  // Un écran dessous : si la page se fermait deux fois, on le verrait.
  await t.pumpWidget(lotdApp(Builder(builder: (BuildContext c) => TextButton(onPressed: () => Get.to<void>(() => const KycVerificationScreen()), child: const Text('accueil')))));
  await t.tap(find.text('accueil'));
  await lotdSettle(t, frames: 6);
}

int _starts() => lotdRequests.where((LotdRequest r) => r.path.endsWith('/kyc/start')).length;

Future<void> _pay(WidgetTester t, AirwallexPaymentResult result) async {
  await t.tap(find.byKey(const Key('kyc667_card')));
  await lotdSettle(t, frames: 6);
  Get.back<AirwallexPaymentResult>(result: result); // la page de paiement rend son résultat
  for (int i = 0; i < 24; i++) {
    await t.pump(const Duration(milliseconds: 250));
  }
}

void main() {
  for (final String role in <String>['sitter', 'walker']) {
    testWidgets('$role : payé → la vérification s\'ouvre toute seule, une seule fois', (t) async {
      await t.runAsync(() => lotdSetUp(role: role));
      await _open(t);
      await _pay(t, const AirwallexPaymentResult(AirwallexPaymentOutcome.success));
      expect(_starts(), 1);
      expect(_pages.last.url, _session);
      expect(lotdRequests.where((LotdRequest r) => r.path.endsWith('/kyc/initiate-payment')), hasLength(1));
    });
  }

  testWidgets('paiement abandonné ou refusé : rien ne s\'ouvre', (t) async {
    await t.runAsync(() => lotdSetUp(role: 'sitter'));
    await _open(t);
    await _pay(t, const AirwallexPaymentResult(AirwallexPaymentOutcome.cancelled));
    await _pay(t, const AirwallexPaymentResult(AirwallexPaymentOutcome.failed));
    expect(_starts(), 0);
    expect(find.byKey(const Key('kyc667_card')), findsOneWidget);
    await t.pump(const Duration(seconds: 5));
  });

  testWidgets('écran quitté pendant la confirmation : aucune erreur, rien ne s\'ouvre', (t) async {
    await t.runAsync(() => lotdSetUp(role: 'sitter'));
    await _open(t);
    await t.tap(find.byKey(const Key('kyc667_card')));
    await lotdSettle(t, frames: 6);
    Get.back<AirwallexPaymentResult>(result: const AirwallexPaymentResult(AirwallexPaymentOutcome.success));
    await t.pump(const Duration(milliseconds: 500));
    Navigator.of(t.element(find.byType(KycVerificationScreen))).pop();
    for (int i = 0; i < 30; i++) {
      await t.pump(const Duration(milliseconds: 250));
    }
    expect(t.takeException(), isNull);
    expect(_starts(), 0);
    expect(find.text('accueil'), findsOneWidget);
  });

  testWidgets('la page ne se ferme qu\'à la vraie fin, et une seule fois', (t) async {
    await t.runAsync(() => lotdSetUp(role: 'sitter'));
    await _open(t);
    await _pay(t, const AirwallexPaymentResult(AirwallexPaymentOutcome.success));
    final NavigationRequestCallback nav = _pages.last.onNav!;
    Future<NavigationDecision> go(String u, {bool main = true}) async => nav(NavigationRequest(url: u, isMainFrame: main));
    expect(await go(_session), NavigationDecision.navigate);
    expect(await go('https://verify.didit.me/incomplete?next=failed'), NavigationDecision.navigate);
    expect(await go('https://hopetsit.com/kyc-complete', main: false), NavigationDecision.navigate);
    await lotdSettle(t, frames: 2);
    expect(find.byIcon(Icons.close_rounded), findsOneWidget);
    // Deux adresses de fin à la suite (redirection).
    expect(await go('https://hopetsit.com/kyc-complete?status=Approved'), NavigationDecision.prevent);
    expect(await go('https://hopetsit.com/kyc-complete?status=Approved'), NavigationDecision.prevent);
    await lotdSettle(t, frames: 6);
    expect(find.byType(KycVerificationScreen), findsOneWidget); // l'écran d'identité est resté
    await t.pump(const Duration(seconds: 5));
  });

  test('adresses de fin', () {
    for (final String u in <String>[
      'https://hopetsit.com/kyc-complete', 'https://hopetsit.com/kyc-complete?verificationSessionId=x&status=Declined', 'https://www.hopetsit.com/fr/kyc-complete', //
      'persona-callback://complete', 'persona-callback://cancelled', 'hopetsit://identity', 'https://inquiry.withpersona.com/verify/complete', 'https://x.example/kyc/failed/',
    ]) {
      expect(kyc676IsEnd(u), isTrue, reason: u);
    }
    for (final String u in <String>[
      _session, 'https://verify.didit.me/incomplete', 'https://verify.didit.me/step?previous=failed', 'https://verify.didit.me/completed-steps/2', //
      'https://hopetsit.com/legal/privacy', 'about:blank', 'blob:https://verify.didit.me/complete', '', 'pas une adresse',
    ]) {
      expect(kyc676IsEnd(u), isFalse, reason: u);
    }
  });
}
