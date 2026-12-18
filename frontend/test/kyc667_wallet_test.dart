// 667 (Daniel, 15/12/2026) — Apple Pay / Google Pay directement sur l'écran « Vérifier mon identité ».
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/services/google_pay_tab665.dart';
import 'package:hopetsit/views/kyc/kyc_verification_screen.dart';

import 'package:hopetsit/views/payment/widgets/pay667_kit.dart';
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart';

import 'lotd_harness.dart';

const _wallet = Key('kyc667_wallet');
const _card = Key('kyc667_card');

Future<void> _open(WidgetTester t, {required String wallet, String lang = 'fr', double w = 393, double scale = 1, Map<String, dynamic>? status}) async {
  GooglePayTab665.walletForTests667 = wallet;
  addTearDown(() => GooglePayTab665.walletForTests667 = null);
  lotdResponder = (req) => req.url.path.endsWith('/kyc/status')
      ? (status ?? <String, dynamic>{'kycStatus': 'none', 'price': 3, 'currency': 'EUR'})
      : const <String, dynamic>{};
  t.view.physicalSize = Size(w * 2, 852 * 2);
  t.view.devicePixelRatio = 2;
  t.platformDispatcher.textScaleFactorTestValue = scale;
  addTearDown(t.view.reset);
  addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
  await t.pumpWidget(lotdApp(const KycVerificationScreen(), locale: Locale(lang)));
  for (var i = 0; i < 8; i++) {
    await t.pump(const Duration(milliseconds: 100));
  }
}

void main() {
  setUp(() async => lotdSetUp(role: 'sitter'));

  testWidgets('iPhone et Android : bouton officiel au-dessus de la carte', (t) async {
    for (final w in <String>['apple', 'google']) {
      await t.pumpWidget(const SizedBox());
      await _open(t, wallet: w);
      expect(find.byKey(_wallet), findsOneWidget, reason: w);
      expect(t.getTopLeft(find.byKey(_wallet)).dy, lessThan(t.getTopLeft(find.byKey(_card)).dy));
      expect(find.textContaining('par carte bancaire'), findsOneWidget);
    }
  });

  testWidgets('aucun moyen du téléphone : écran d’avant, un seul bouton', (t) async {
    await _open(t, wallet: '');
    expect(find.byKey(_wallet), findsNothing);
    expect(find.byKey(_card), findsOneWidget);
    expect(find.textContaining('par carte bancaire'), findsNothing);
  });

  testWidgets('déjà payé, vérifié ou gratuit : jamais de bouton de paiement du téléphone', (t) async {
    for (final s in <Map<String, dynamic>>[
      {'kycStatus': 'pending_verification', 'kycPaidAt': '2026-12-15', 'price': 3},
      {'kycStatus': 'verified', 'kycPaidAt': '2026-12-15', 'price': 3},
      {'kycStatus': 'none', 'price': 0},
    ]) {
      await t.pumpWidget(const SizedBox());
      await _open(t, wallet: 'apple', status: s);
      expect(find.byKey(_wallet), findsNothing, reason: '$s');
    }
  });

  testWidgets('un appui = UNE seule intention de paiement', (t) async {
    for (final k in <Key>[_wallet, _card]) {
      await t.pumpWidget(const SizedBox());
      await _open(t, wallet: 'apple');
      lotdRequests.clear();
      await t.ensureVisible(find.byKey(k));
      // Deux appuis pendant le MÊME instant (avant toute réponse du serveur).
      final Widget b = t.widget(find.byKey(k));
      final VoidCallback tap = b is PayWalletButton667 ? b.onTap! : (b as ProfilePrimaryButton).onTap!;
      tap();
      tap();
      for (var i = 0; i < 6; i++) {
        await t.pump(const Duration(milliseconds: 100));
      }
      expect(lotdRequests.where((r) => r.path.endsWith('/kyc/initiate-payment')), hasLength(1), reason: '$k');
      for (var i = 0; i < 40; i++) {
        await t.pump(const Duration(milliseconds: 150));
      }
    }
  });

  for (final l in <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
    testWidgets('320 px, texte agrandi, $l : sans débordement', (t) async {
      await _open(t, wallet: 'apple', lang: l, w: 320, scale: 1.3);
      expect(find.byKey(_wallet), findsOneWidget);
      expect(t.takeException(), isNull);
    });
  }

  testWidgets('image', (t) async {
    await _open(t, wallet: 'apple');
    await expectLater(find.byType(KycVerificationScreen), matchesGoldenFile('/Users/rocky/hopetsit-social/preuves/kyc_667/identite_apple.png'));
  }, skip: !const bool.fromEnvironment('KYC667_IMG'));
}
