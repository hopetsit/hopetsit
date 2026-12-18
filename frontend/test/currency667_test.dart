// 667 — F. DEVISE À L'INSCRIPTION : un compte en dollars, livres, won ou yen
// voyait « EUR (Euro) » à l'étape « Mes tarifs ». Et « Publier une demande sans
// compte » retiré.
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/sign_up_controller.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/repositories/auth_repository.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/views/auth/login_screen.dart';
import 'package:hopetsit/views/guest/guest_landing_screen.dart';

import 'meet667_bench.dart';

void main() {
  setUpAll(bSetUpAll);
  tearDown(bTearDown);

  const List<String> codes = <String>['EUR', 'USD', 'GBP', 'CHF', 'KRW', 'JPY'];

  test('un libellé distinct par devise dans les 9 langues ; il revient au bon code', () {
    Get.testMode = true;
    Get.addTranslations(AppTranslations().keys);
    for (final (String, String) l in <(String, String)>[('fr', 'FR'), ('en', 'US'), ('es', 'ES'), ('de', 'DE'), ('it', 'IT'), ('pt', 'PT'), ('ko', 'KR'), ('ja', 'JP'), ('pl', 'PL')]) {
      Get.locale = Locale(l.$1, l.$2);
      final List<String> labels = <String>[for (final String c in codes) CurrencyHelper.label(c)];
      expect(labels.toSet().length, codes.length, reason: l.$1);
      for (int i = 0; i < codes.length; i++) {
        expect(labels[i], startsWith('${codes[i]} ('), reason: l.$1);
        expect(labels[i], isNot(contains('cur667')), reason: l.$1);
      }
    }
    Get.locale = const Locale('en', 'US');
    expect(CurrencyHelper.label('GBP'), 'GBP (British pound)');
    Get.locale = const Locale('fr', 'FR');
    expect(CurrencyHelper.label('usd'), 'USD (Dollar américain)');
    expect(CurrencyHelper.label('XXX'), 'XXX');
  });

  for (final String code in <String>['USD', 'GBP', 'KRW', 'JPY']) {
    testWidgets('inscription en $code : la liste montre $code, puis suit un changement', (t) async {
      await t.runAsync(() => bSetUp('sitter'));
      final SignUpController c = SignUpController(userType: 'pet_sitter', authRepository: Get.find<AuthRepository>());
      c.selectedCurrency.value = code;
      // Même construction que l'étape « Mes tarifs » de l'assistant.
      await bPump(
        t,
        Scaffold(
          body: Obx(() {
            final String label = CurrencyHelper.label(c.selectedCurrency.value);
            return KeyedSubtree(
              key: ValueKey<String>('signup667_currency_$label'),
              child: DropdownButtonFormField<String>(
                initialValue: c.currencyOptions.contains(label) ? label : c.currencyOptions.first,
                items: <DropdownMenuItem<String>>[for (final String x in c.currencyOptions) DropdownMenuItem<String>(value: x, child: Text(x))],
                onChanged: c.updateCurrency,
              ),
            );
          }),
        ),
        kClair,
      );
      expect(find.text(CurrencyHelper.label(code)), findsWidgets);
      c.selectedCurrency.value = 'CHF'; // le pays arrive après l'ouverture
      await bSettle(t, frames: 2);
      expect(find.text(CurrencyHelper.label('CHF')), findsWidgets);
      c.updateCurrency(CurrencyHelper.label(code));
      expect(c.selectedCurrency.value, code);
      c.updateCurrency('EUR');
      expect(c.selectedCurrency.value, 'EUR');
    });
  }

  test('l\'assistant passe bien un LIBELLÉ à la liste (régression)', () {
    final String s = File('lib/views/auth/signup_wizard_screen.dart').readAsStringSync();
    expect(s, isNot(contains('value: c.selectedCurrency.value,')));
    expect(s, contains('CurrencyHelper.label(c.selectedCurrency.value)'));
    expect(s, contains("'signup667_currency_"));
  });

  testWidgets('connexion et « Découvrir HoPetSit » : plus de « sans compte »', (t) async {
    await t.runAsync(() => bSetUp('owner'));
    await bPump(t, const LoginScreen(), kClair, frames: 6);
    expect(find.byKey(const Key('need650_login_publish')), findsNothing);
    expect(find.textContaining('demande sans compte'), findsNothing);
    await bPump(t, const GuestLandingScreen(), kClair, frames: 8);
    expect(find.text('Publier ma demande'), findsNothing);
    expect(find.textContaining('Sans compte, en 1 minute'), findsNothing);
  });
}
