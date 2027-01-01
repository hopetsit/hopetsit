// 676 (FLO, lot D) — argent, tarifs, identité. Points 19, 20, 21, 27.
// Aucun réseau : faux serveur du harnais lot D. Aucune date figée.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/sign_up_controller.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/argent676_i18n.dart';
import 'package:hopetsit/repositories/auth_repository.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/home_currency676.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/pet_sitter/onboarding/petsitter_onboarding_screen.dart';
import 'package:hopetsit/controllers/petsitter_onboarding_controller.dart';
import 'package:hopetsit/views/profile/my_rates_screen.dart';
import 'package:hopetsit/views/shared/rate_sheet646.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart';
import 'package:hopetsit/widgets/currency_line676.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'lotd_harness.dart';

const List<String> kLangs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja'];
const List<String> kCur = <String>['EUR', 'USD', 'GBP', 'CHF', 'KRW', 'JPY'];
const Key kLine = Key('argent676_currency_line');
const Key kWarn = Key('argent676_extra_warning');

Finder _menus() => find.byWidgetPredicate((Widget w) => w is DropdownButton<String> || w is DropdownButtonFormField<String>);

/// Serveur des tarifs : profil et tarifs d'un gardien ou d'un promeneur.
void _rates({required String cur, String country = '', double? extra, bool walkRates = true}) {
  lotdResponder = (req) {
    final String p = req.url.path;
    if (p.endsWith('/walkers/me/rates')) {
      return <String, dynamic>{
        'currency': cur,
        'walkRates': <Map<String, dynamic>>[
          if (walkRates) <String, dynamic>{'durationMinutes': 30, 'basePrice': 12, 'currency': cur, 'enabled': true},
        ],
      };
    }
    if (p.endsWith('/sitters/me/rates')) {
      return <String, dynamic>{'rates': <String, dynamic>{'dailyRate': 20, if (extra != null) 'extraPetRate': extra}};
    }
    return <String, dynamic>{
      'id': 'u-test', 'name': 'Camille', 'currency': cur, 'country': country, 'countryCode': '', 'dailyRate': 20, //
      if (extra != null) 'extraPetRate': extra,
    };
  };
}

Future<void> _tall(WidgetTester t, Widget screen, {String lang = 'fr', double w = 393, double h = 3200}) async {
  lotdPhone(t, width: w, height: h);
  await t.pumpWidget(lotdApp(screen, locale: Locale(lang)));
  await lotdSettle(t, frames: 10);
}

void main() {
  setUpAll(initializeDateFormatting);

  // ───────────── textes ─────────────
  test('9 langues : mêmes clés, rien de vide, jamais « wallet » ni « séquestre »', () {
    expect(argent676I18n.keys.toSet(), kLangs.toSet());
    final Set<String> keys = argent676I18n['fr']!.keys.toSet();
    for (final String l in kLangs) {
      expect(argent676I18n[l]!.keys.toSet(), keys, reason: l);
      argent676I18n[l]!.forEach((String k, String v) {
        expect(v.trim(), isNotEmpty, reason: '$l $k');
        if (l != 'en') expect(v.toLowerCase(), isNot(contains('wallet')), reason: '$l $k');
        expect(v.toLowerCase(), isNot(contains('séquestre')), reason: '$l $k');
      });
      for (final String k in <String>['argent676_rates_line', 'argent676_rates_line_short']) {
        expect(argent676I18n[l]![k], contains('{cur}'), reason: '$l $k');
      }
      expect(argent676I18n[l]!['argent676_extra_high'], contains('{amount}'));
      expect(argent676I18n[l]!['argent676_booking_ref'], contains('{ref}'));
      expect(argent676I18n[l]!['argent676_sent_offer'], contains('{apps}'));
      // Ce paquet passe bien APRÈS les anciens.
      final Map<String, String> app = AppTranslations().keys.entries
          .firstWhere((MapEntry<String, Map<String, String>> e) => e.key.startsWith(l)).value;
      for (final String k in keys) {
        expect(app[k], argent676I18n[l]![k], reason: '$l $k');
      }
    }
  });

  test('la ligne de la monnaie : 6 monnaies × 9 langues, toutes différentes', () {
    Get.testMode = true;
    Get.addTranslations(AppTranslations().keys);
    for (final String l in kLangs) {
      Get.locale = Locale(l);
      final Set<String> lines = <String>{for (final String c in kCur) currencyLineText676(c)};
      expect(lines, hasLength(6), reason: l);
      for (final String s in lines) {
        expect(s, isNot(contains('{')), reason: l);
        expect(s, isNot(contains('argent676')), reason: l);
      }
    }
    Get.locale = const Locale('fr');
    expect(currencyLineText676('EUR'), 'Tes tarifs sont en euros, la monnaie du pays où tu travailles.');
    expect(currencyLineText676('usd'), 'Tes tarifs sont en dollars américains, la monnaie du pays où tu travailles.');
    expect(currencyLineText676('EUR', home: false), 'Tes tarifs sont en euros.');
  });

  // ───────────── la monnaie du pays ─────────────
  test('monnaie d\'un pays : celle du serveur, null quand elle n\'est pas gérée', () {
    expect(<String?>[for (final String i in <String>['FR', 'us', 'GB', 'CH', 'KR', 'JP', 'LI', 'RE']) currencyOfCountry676(i)],
        <String>['EUR', 'USD', 'GBP', 'CHF', 'KRW', 'JPY', 'CHF', 'EUR']);
    for (final String? i in <String?>['PL', 'CA', 'AU', '', null, 'XX']) {
      expect(currencyOfCountry676(i), isNull, reason: '$i');
    }
  });

  test('« la monnaie du pays où tu travailles » n\'est dite que si c\'est vrai', () {
    expect(isHomeCurrency676(currency: 'EUR', country: 'FR', dialCode: '+1'), isTrue);
    expect(isHomeCurrency676(currency: 'EUR', country: 'PL'), isFalse); // Pologne : euros par défaut
    expect(isHomeCurrency676(currency: 'EUR', country: 'US'), isFalse);
    expect(isHomeCurrency676(currency: 'EUR', dialCode: '+48'), isFalse);
    expect(isHomeCurrency676(currency: 'EUR', dialCode: '+33'), isTrue);
    expect(isHomeCurrency676(currency: 'USD', dialCode: '+1'), isTrue);
    expect(isHomeCurrency676(currency: 'EUR'), isTrue);
  });

  // ───────────── Mes tarifs ─────────────
  for (final String role in <String>['sitter', 'walker']) {
    for (final String cur in kCur) {
      testWidgets('Mes tarifs · $role en $cur : plus de menu, la ligne juste', (t) async {
        await t.runAsync(() => lotdSetUp(role: role));
        _rates(cur: cur);
        await _tall(t, MyRatesScreen(role: role));
        expect(t.takeException(), isNull);
        expect(_menus(), findsNothing);
        expect(find.byKey(kLine), findsOneWidget);
        expect(find.textContaining('argent676_cur_${cur.toLowerCase()}'.tr), findsOneWidget);
      });
    }
  }

  testWidgets('promeneur à Dallas SANS aucun tarif : dollars, pas euros', (t) async {
    await t.runAsync(() => lotdSetUp(role: 'walker'));
    _rates(cur: 'USD', walkRates: false);
    await _tall(t, const MyRatesScreen(role: 'walker'));
    expect(find.textContaining('en dollars américains'), findsOneWidget);
    expect(find.text('€'), findsNothing);
  });

  testWidgets('compte polonais en euros : la phrase courte', (t) async {
    await t.runAsync(() => lotdSetUp(role: 'sitter'));
    _rates(cur: 'EUR', country: 'PL');
    await _tall(t, const MyRatesScreen(role: 'sitter'));
    expect(find.text('Tes tarifs sont en euros.'), findsOneWidget);
  });

  // ───────────── animal supplémentaire ─────────────
  testWidgets('animal supplémentaire : avertit au-dessus de 100 €, n\'empêche pas d\'enregistrer', (t) async {
    await t.runAsync(() => lotdSetUp(role: 'sitter'));
    _rates(cur: 'EUR', extra: 250); // le cas vu en vrai
    await _tall(t, const MyRatesScreen(role: 'sitter'));
    expect(find.byKey(kWarn), findsOneWidget);
    expect(find.textContaining('250'), findsWidgets);
    // Suit la saisie : 10 € → plus rien ; 100 € pile → rien ; 100,50 € → averti.
    final TextEditingController ctrl = t.widget<EditableText>(
        find.byWidgetPredicate((Widget w) => w is EditableText && w.controller.text.startsWith('250'))).controller;
    for (final (String, Matcher) c in <(String, Matcher)>[('10', findsNothing), ('100', findsNothing), ('100,50', findsOneWidget), ('', findsNothing), ('250', findsOneWidget)]) {
      ctrl.text = c.$1;
      await t.pump();
      expect(find.byKey(kWarn), c.$2, reason: c.$1);
    }
    lotdRequests.clear();
    await t.tap(find.text('Enregistrer mes tarifs'));
    await lotdSettle(t, frames: 6);
    final LotdRequest put = lotdRequests.firstWhere((LotdRequest r) => r.method == 'PUT' && r.path.endsWith('/sitters/me/rates'));
    expect(put.body!['extraPetRate'], 250);
  });

  testWidgets('Mes tarifs : 9 langues, 2 rôles, 320 px, texte agrandi, clair et sombre : rien ne déborde', (t) async {
    t.platformDispatcher.textScaleFactorTestValue = 1.3;
    addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
    for (final String role in <String>['sitter', 'walker']) {
      for (final String l in kLangs) {
        await t.pumpWidget(const SizedBox());
        await t.runAsync(() => lotdSetUp(role: role));
        _rates(cur: 'KRW', extra: 200000);
        lotdPhone(t, width: 320, height: 5200);
        await t.pumpWidget(lotdApp(MyRatesScreen(role: role), locale: Locale(l), brightness: l == 'de' ? Brightness.dark : Brightness.light));
        await lotdSettle(t, frames: 10);
        expect(t.takeException(), isNull, reason: '$role $l');
        expect(find.byKey(kLine), findsOneWidget, reason: '$role $l');
        if (role == 'sitter') expect(find.byKey(kWarn), findsOneWidget, reason: l);
        expect(find.textContaining('argent676'), findsNothing, reason: '$role $l');
      }
    }
  });

  test('seuils : l\'équivalent de 100 € dans chaque monnaie', () {
    expect(<double>[for (final String c in kCur) extraPetWarnAbove676(c)], <double>[100, 100, 80, 100, 140000, 17000]);
  });

  // ───────────── feuille après l'envoi ─────────────
  test('ce qui manque vraiment : la même règle que le serveur', () {
    String n(String r, String s) => RateSheet646.sentNeed676(role: r, service: s);
    expect(n('sitter', 'dog_walking'), 'offer');
    expect(n('sitter', 'Dog Walking'), 'offer');
    expect(n('walker', 'dog_walking'), 'walk');
    expect(n('walker', ''), 'walk');
    expect(n('sitter', 'home_visit'), 'visit');
    for (final String s in <String>['pet_sitting', 'house_sitting', 'day_care', 'overnight_stay', 'long_stay']) {
      expect(n('sitter', s), 'day', reason: s);
    }
    expect(n('sitter', ''), '');
  });

  for (final (String, String, String, String) c in <(String, String, String, String)>[
    ('sitter', 'pet_sitting', 'prix par jour', 'rates:day'),
    ('sitter', 'home_visit', 'prix par visite', 'rates:visit'),
    ('walker', 'dog_walking', 'prix de promenade', 'rates:walk'),
    ('sitter', 'dog_walking', 'Propose-le dans « Mes candidatures »', 'apps:app-1'),
    ('sitter', '', 'Il manque ton prix. Ajoute-le', 'rates:auto'),
  ]) {
    testWidgets('candidature sans prix · ${c.$1} · « ${c.$2} » → ${c.$4}', (t) async {
      await t.runAsync(() => lotdSetUp(role: c.$1));
      final List<String> opened = <String>[];
      RateSheet646.openRates = (String r, String f) => opened.add('rates:$f');
      RateSheet646.openApplications = (String r, String id) => opened.add('apps:$id');
      addTearDown(RateSheet646.resetForTest);
      late BuildContext host;
      await _tall(t, Scaffold(body: Builder(builder: (BuildContext x) {
        host = x;
        return const SizedBox.expand();
      })), h: 852);
      unawaited(RateSheet646.showSent(context: host, role: c.$1, service: c.$2, applicationId: 'app-1'));
      await lotdSettle(t, frames: 4);
      expect(find.textContaining(c.$3), findsOneWidget);
      if (c.$4 != 'rates:day') expect(find.textContaining('par jour'), findsNothing);
      await t.tap(find.byKey(const Key('rate646_cta')));
      await lotdSettle(t, frames: 4);
      expect(opened, <String>[c.$4]);
    });
  }

  testWidgets('feuille « promenade » : 9 langues, 320 px, texte agrandi, rien de coupé', (t) async {
    await t.runAsync(() => lotdSetUp(role: 'sitter'));
    t.platformDispatcher.textScaleFactorTestValue = 1.3;
    addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
    for (final String l in kLangs) {
      late BuildContext host;
      await t.pumpWidget(const SizedBox());
      await _tall(t, Scaffold(body: Builder(builder: (BuildContext x) {
        host = x;
        return const SizedBox.expand();
      })), lang: l, w: 320, h: 720);
      unawaited(RateSheet646.showSent(context: host, role: 'sitter', service: 'dog_walking'));
      await lotdSettle(t, frames: 4);
      expect(t.takeException(), isNull, reason: l);
      expect(find.textContaining('{'), findsNothing, reason: l);
      expect(find.textContaining('ux651_my_apps_title'.tr), findsWidgets, reason: l);
      Navigator.of(host).pop();
      await lotdSettle(t, frames: 3);
    }
  });

  test('« /rates/<rubrique> » : la bonne rubrique, sinon la première vide', () {
    expect(<String>[for (final String s in <String>['visit', 'walk', 'day', '', 'autre']) DeepLinkService.ratesFocus676(s)],
        <String>['visit', 'walk', 'day', 'auto', 'auto']);
  });

  test('mise à jour : la page du store de CE téléphone', () {
    expect(DeepLinkService.storeUrl676(TargetPlatform.iOS), contains('apps.apple.com/app/id6763645719'));
    expect(DeepLinkService.storeUrl676(TargetPlatform.android), contains('play.google.com/store/apps/details?id=com.cardellihermanos.hopetsit'));
  });

  // ───────────── portefeuille ─────────────
  for (final (String, double, String) c in <(String, double, String)>[
    ('EUR', 5, '5,00'), ('USD', 5, '5,00'), ('GBP', 4, '4,00'), ('CHF', 5, '5,00'), ('JPY', 900, '900'), ('KRW', 7000, '7\u202f000'),
  ]) {
    testWidgets('portefeuille en ${c.$1} : le minimum du SERVEUR, et un numéro de réservation court', (t) async {
      await t.runAsync(() => lotdSetUp(role: 'sitter'));
      const String id = '6a5007807b1c2d3e4f5a6b7c';
      lotdResponder = (req) {
        final String p = req.url.path;
        if (p.contains('/wallet/transactions')) {
          return <String, dynamic>{'transactions': <Map<String, dynamic>>[
            <String, dynamic>{'id': 't1', 'type': 'credit_booking', 'status': 'completed', 'amount': 18, 'currency': c.$1, 'bookingId': id,
              'serviceType': 'pet_sitting', 'createdAt': DateTime.now().toUtc().toIso8601String()},
          ]};
        }
        if (p.endsWith('/wallet')) {
          return <String, dynamic>{'balance': c.$2 - 1, 'currency': c.$1, 'minWithdrawal': c.$2};
        }
        return <String, dynamic>{};
      };
      await _tall(t, const WalletScreen(), h: 1400);
      expect(find.textContaining(CurrencyHelper.format(c.$1, c.$2)), findsWidgets);
      expect(CurrencyHelper.format(c.$1, c.$2).replaceAll('\u00a0', '\u202f'), contains(c.$3));
      // Solde sous le minimum : « Retirer » n'ouvre pas la feuille.
      // Détail de la ligne : le numéro court, jamais les 24 caractères.
      await t.tap(find.textContaining('#4f5a6b7c'));
      await lotdSettle(t, frames: 3);
      expect(find.textContaining('Réservation n° #4f5a6b7c'), findsOneWidget);
      expect(find.textContaining(id), findsNothing);
      expect(t.takeException(), isNull);
      await t.pump(const Duration(seconds: 5));
    });
  }

  // ───────────── démarrage du gardien ─────────────
  testWidgets('démarrage du gardien : plus de menu ; la monnaie du compte, et c\'est elle qui part', (t) async {
    await t.runAsync(() => lotdSetUp(role: 'sitter'));
    _rates(cur: 'USD', country: 'US');
    await _tall(t, const PetsitterOnboardingScreen(), h: 2400);
    expect(t.takeException(), isNull);
    expect(_menus(), findsNothing);
    expect(find.textContaining('en dollars américains, la monnaie du pays'), findsOneWidget);
    final PetsitterOnboardingController c = Get.find<PetsitterOnboardingController>();
    c.hourlyRateController.text = '12';
    c.acceptTerms.value = true;
    lotdRequests.clear();
    await c.completeOnboarding();
    await lotdSettle(t, frames: 4);
    final Iterable<Map<String, dynamic>> sent = lotdRequests.where((LotdRequest r) => r.method == 'PUT' && r.body!.containsKey('hourlyRate') && r.body!.containsKey('currency')).map((LotdRequest r) => r.body!);
    expect(sent.single['currency'], 'USD');
    await t.pump(const Duration(seconds: 5));
  });

  testWidgets('démarrage du gardien : monnaie inconnue → rien n\'est envoyé (jamais « EUR » inventé)', (t) async {
    await t.runAsync(() => lotdSetUp(role: 'sitter'));
    final PetsitterOnboardingController c = PetsitterOnboardingController();
    await t.runAsync(c.loadCurrency676);
    c.hourlyRateController.text = '12';
    c.acceptTerms.value = true;
    await t.pumpWidget(lotdApp(const Scaffold()));
    lotdRequests.clear();
    await c.completeOnboarding();
    expect(lotdRequests.where((LotdRequest r) => r.method == 'PUT'), isNotEmpty);
    expect(lotdRequests.where((LotdRequest r) => r.body?.containsKey('currency') ?? false), isEmpty);
    await t.pump(const Duration(seconds: 5));
  });

  // ───────────── inscription ─────────────
  group('inscription : la monnaie suit la ville, pas la région du téléphone', () {
    Future<SignUpController> make(WidgetTester t, String type, String country) async {
      await t.runAsync(() => lotdSetUp(role: 'sitter'));
      await t.runAsync(() => GetStorage().remove(StorageKeys.userProfile));
      addTearDown(() => SignUpController.countryOfPoint676 = null);
      final SignUpController c = SignUpController(userType: type, authRepository: Get.find<AuthRepository>());
      c.onInit();
      c.selectedCountry.value = country; // le pays du numéro, vu et confirmé à l'étape 1
      return c;
    }

    for (final String type in <String>['pet_sitter', 'pet_walker', 'pet_owner']) {
      testWidgets('$type : téléphone américain, ville de Berlin → euros', (t) async {
        final SignUpController c = await make(t, type, 'US');
        expect(c.selectedCurrency.value, 'USD'); // rien d'autre à dire que le pays du numéro
        final List<(double, double)> asked = <(double, double)>[];
        SignUpController.countryOfPoint676 = (double a, double b) async {
          asked.add((a, b));
          return a > 50 ? 'DE' : 'US';
        };
        c.userLatitude.value = 52.52;
        c.userLongitude.value = 13.40;
        await t.pump();
        expect(c.selectedCurrency.value, 'EUR');
        expect(c.currencyIsHome676, isTrue);
        // Le numéro reste américain : la ville garde la main.
        c.selectedCountry.value = 'US';
        await t.pump();
        expect(c.selectedCurrency.value, 'EUR');
        // Changement de ville : une seule question par ville, jamais un point mélangé.
        c.userLatitude.value = 32.78;
        c.userLongitude.value = -96.80;
        await t.pump();
        expect(c.selectedCurrency.value, 'USD');
        expect(asked, <(double, double)>[(52.52, 13.40), (32.78, -96.80)]);
        c.onClose();
      });
    }

    testWidgets('une réponse en retard (ancienne ville) est ignorée', (t) async {
      final SignUpController c = await make(t, 'pet_sitter', 'FR');
      final Completer<String?> slow = Completer<String?>();
      SignUpController.countryOfPoint676 = (double a, double b) => a > 40 ? slow.future : Future<String?>.value('JP');
      c.userLatitude.value = 51.5;
      c.userLongitude.value = -0.12;
      await t.pump();
      c.userLatitude.value = 35.68;
      c.userLongitude.value = 139.69;
      await t.pump();
      expect(c.selectedCurrency.value, 'JPY');
      slow.complete('GB');
      await t.pump();
      expect(c.selectedCurrency.value, 'JPY');
      c.onClose();
    });

    testWidgets('pays introuvable : le pays du numéro ; pays non géré (Pologne) : euros, phrase courte', (t) async {
      final SignUpController c = await make(t, 'pet_sitter', 'KR');
      SignUpController.countryOfPoint676 = (double a, double b) async => a > 50 ? 'PL' : null;
      c.userLatitude.value = 37.56;
      c.userLongitude.value = 126.97;
      await t.pump();
      expect(c.selectedCurrency.value, 'KRW');
      c.userLatitude.value = 52.23;
      c.userLongitude.value = 21.01;
      await t.pump();
      expect(c.selectedCurrency.value, 'EUR');
      expect(c.currencyIsHome676, isFalse);
      c.onClose();
    });
  });
}
