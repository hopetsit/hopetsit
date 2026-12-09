// 09/12/2026 — « Mon compte bancaire » : le formulaire suit le PAYS DE LA BANQUE
// (Daniel : « vérifie que l'ajout d'IBAN étranger est compatible : USA, Corée,
// Japon, Pologne, Suisse, etc. »).
//
// Vrai écran (IbanSetupScreen), faux réseau (harnais lot D) : on vérifie les
// champs affichés par pays, la validation immédiate et le corps envoyé au
// serveur. Valeurs d'exemple uniquement (IBAN du registre public, numéros
// inventés).
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;

import 'package:hopetsit/localization/v565/bank0912_i18n.dart';
import 'package:hopetsit/utils/bank_account0912.dart';
import 'package:hopetsit/views/pet_sitter/profile/iban_setup_screen.dart';

import 'lotd_harness.dart';

/// Réponses du faux serveur : compte vide, pays par défaut au choix.
void _server({
  required String defaultCountry,
  String walletCurrency = 'EUR',
  Map<String, dynamic>? putResponse,
}) {
  lotdResponder = (http.Request req) {
    final p = req.url.path;
    if (p.endsWith('/iban/bank-fields')) {
      return <String, dynamic>{
        'defaultCountry': defaultCountry,
        'walletCurrency': walletCurrency,
        'prefill': <String, dynamic>{'street': '', 'city': '', 'state': '', 'postcode': ''},
      };
    }
    if (p.endsWith('/iban') && req.method == 'PUT') {
      return putResponse ??
          <String, dynamic>{
            'beneficiarySynced': true,
            'bankAccountMasked': '•••• 6789',
            'bankCountry': defaultCountry,
            'ibanVerified': true,
          };
    }
    return <String, dynamic>{};
  };
}

Finder _field(String key) => find.descendant(
      of: find.byKey(Key('bank0912_field_$key')),
      matching: find.byType(TextFormField),
    );

Future<void> _open(WidgetTester tester, {Locale locale = const Locale('fr', 'FR')}) async {
  lotdPhone(tester, height: 2400); // tout le formulaire visible, sans défilement
  await tester.pumpWidget(lotdApp(const IbanSetupScreen(), locale: locale));
  await lotdSettle(tester, frames: 6);
}

Future<void> _tap(WidgetTester tester, Finder f) async {
  await tester.ensureVisible(f);
  await lotdSettle(tester, frames: 2);
  await tester.tap(f);
  await lotdSettle(tester);
}

Future<void> _tapSave(WidgetTester tester) async {
  await tester.tap(find.descendant(of: find.byKey(const Key('bank0912_save')), matching: find.byType(GestureDetector)).first);
  await lotdSettle(tester, frames: 6);
}

Map<String, dynamic>? _lastPut() {
  final puts = lotdRequests.where((r) => r.method == 'PUT' && r.path.endsWith('/iban')).toList();
  return puts.isEmpty ? null : puts.last.body;
}

void main() {
  setUp(() async {
    await lotdSetUp(role: 'sitter');
  });

  testWidgets('États-Unis : ABA + compte + adresse avec État, ABA faux refusé tout de suite, corps envoyé', (tester) async {
    _server(defaultCountry: 'US', walletCurrency: 'USD');
    await _open(tester);

    expect(find.text('Numéro ABA (routing number)'), findsOneWidget);
    expect(find.textContaining('chéquier'), findsWidgets); // aide « le numéro ABA est sur ton chéquier »
    expect(_field('iban'), findsNothing); // pas d'IBAN aux États-Unis
    expect(find.text('ADRESSE DU TITULAIRE'), findsOneWidget);

    await tester.enterText(_field('holder'), 'Jane Doe');
    await tester.enterText(_field('routingNumber'), '021000022'); // clé de contrôle fausse
    await lotdSettle(tester);
    expect(find.text("Ce numéro ABA n'existe pas : vérifie les 9 chiffres."), findsOneWidget);

    await tester.enterText(_field('routingNumber'), '021000021');
    await tester.enterText(_field('accountNumber'), '000123456789');
    await tester.enterText(_field('street'), '1 Main St');
    await tester.enterText(_field('city'), 'Dallas');
    await tester.enterText(_field('postcode'), '75205');
    await _tap(tester, _field('state'));
    await tester.enterText(find.byKey(const Key('bank0912_sheet_search')), 'TX');
    await lotdSettle(tester);
    await tester.tap(find.byKey(const Key('bank0912_pick_TX')));
    await lotdSettle(tester);
    expect(find.text("Ce numéro ABA n'existe pas : vérifie les 9 chiffres."), findsNothing);

    await _tapSave(tester);
    final body = _lastPut();
    expect(body, isNotNull);
    expect(body, containsPair('bankCountry', 'US'));
    expect(body, containsPair('accountCurrency', 'USD'));
    expect(body, containsPair('routingNumber', '021000021'));
    expect(body, containsPair('accountNumber', '000123456789'));
    expect((body!['address'] as Map)['state'], 'TX');
    expect(find.byKey(const Key('bank0912_saved_masked')), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Japon choisi dans la liste : banque + agence + compte + type, compte complété à 7 chiffres', (tester) async {
    _server(defaultCountry: 'FR');
    await _open(tester);
    expect(_field('iban'), findsOneWidget); // France = IBAN

    await _tap(tester, find.byKey(const Key('bank0912_country_row')));
    await tester.enterText(find.byKey(const Key('bank0912_sheet_search')), 'Jap');
    await lotdSettle(tester);
    await tester.tap(find.byKey(const Key('bank0912_pick_JP')));
    await lotdSettle(tester);

    expect(_field('iban'), findsNothing);
    expect(_field('bankCode'), findsOneWidget);
    expect(_field('branchCode'), findsOneWidget);
    expect(find.text('Type de compte'), findsOneWidget); // libellé des pastilles (pas un titre de carte)

    await tester.enterText(_field('holder'), 'ヤマダ タロウ');
    await tester.enterText(_field('bankCode'), '0001');
    await tester.enterText(_field('branchCode'), '01'); // trop court
    await lotdSettle(tester);
    expect(find.text('3 chiffres attendus'), findsOneWidget);
    await tester.enterText(_field('branchCode'), '001');
    await tester.enterText(_field('accountNumber'), '12345');
    await _tap(tester, find.byKey(const Key('bank0912_pill_Savings')));
    await tester.enterText(_field('street'), '1-1 Chiyoda');
    await tester.enterText(_field('city'), 'Tokyo');
    await tester.enterText(_field('postcode'), '100-0001');
    await lotdSettle(tester);

    await _tapSave(tester);
    final body = _lastPut()!;
    expect(body['bankCountry'], 'JP');
    expect(body['accountCurrency'], 'JPY');
    expect(body['accountNumber'], '0012345');
    expect(body['branchCode'], '001');
    expect(body['accountCategory'], 'Savings');
    expect(tester.takeException(), isNull);
  });

  testWidgets('Corée : code banque + compte ; erreur renvoyée par le serveur affichée sous le champ', (tester) async {
    _server(defaultCountry: 'KR', walletCurrency: 'KRW', putResponse: <String, dynamic>{
      '__status': 400,
      'error': 'Invalid bank account.',
      'code': 'BANK_ACCOUNT_INVALID',
      'errors': <String, String>{'accountNumber': 'alnum_only'},
    });
    await _open(tester);
    expect(_field('bankCode'), findsOneWidget);
    expect(find.text('3 chiffres, indiqués dans l\'appli de ta banque.'), findsOneWidget);

    await tester.enterText(_field('holder'), '김민수');
    await tester.enterText(_field('bankCode'), '004');
    await tester.enterText(_field('accountNumber'), '123-45-6789012');
    await tester.enterText(_field('street'), '1 Sejong-daero');
    await tester.enterText(_field('city'), 'Seoul');
    await tester.enterText(_field('postcode'), '04524');
    await lotdSettle(tester);
    await _tapSave(tester);

    final body = _lastPut()!;
    expect(body['bankCountry'], 'KR');
    expect(body['accountNumber'], '123456789012'); // tirets retirés
    expect(body['accountCurrency'], 'KRW');
    expect(find.text('Lettres et chiffres uniquement'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Suisse : IBAN + choix de devise CHF / EUR (CHF par défaut pour un portefeuille CHF)', (tester) async {
    _server(defaultCountry: 'CH', walletCurrency: 'CHF');
    await _open(tester);
    expect(_field('iban'), findsOneWidget);
    expect(find.byKey(const Key('bank0912_pill_CHF')), findsOneWidget);
    expect(find.byKey(const Key('bank0912_pill_EUR')), findsOneWidget);
    expect(find.text('ADRESSE DU TITULAIRE'), findsNothing);

    await tester.enterText(_field('holder'), 'Hans Muster');
    await tester.enterText(_field('iban'), 'DE89370400440532013000'); // IBAN d'un autre pays
    await lotdSettle(tester);
    expect(find.textContaining('CH'), findsWidgets);
    expect(find.text("Cet IBAN n'est pas de ce pays (il doit commencer par CH)."), findsOneWidget);
    await tester.enterText(_field('iban'), 'CH93 0076 2011 6238 5295 7');
    await lotdSettle(tester);
    await _tapSave(tester);
    final body = _lastPut()!;
    expect(body['bankCountry'], 'CH');
    expect(body['accountCurrency'], 'CHF');
    expect(body['iban'], 'CH9300762011623852957');
    // Anciens noms aussi (un serveur d'avant le 09/12 comprend la requête).
    expect(body['ibanNumber'], 'CH9300762011623852957');
    expect(tester.takeException(), isNull);
  });

  testWidgets('en anglais : titre et libellés traduits (aucune clé brute)', (tester) async {
    _server(defaultCountry: 'GB', walletCurrency: 'GBP');
    await _open(tester, locale: const Locale('en', 'US'));
    expect(find.text('My bank account'), findsWidgets);
    expect(find.text('Sort code'), findsOneWidget);
    expect(find.textContaining('bank0912_'), findsNothing);
    // Royaume-Uni : on peut passer au mode IBAN.
    await _tap(tester, find.byKey(const Key('bank0912_pill_true')));
    expect(_field('iban'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  test('paquet bank0912 : 9 langues, mêmes clés partout, aucune valeur vide', () {
    const langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
    final ref = bank0912I18n['fr']!.keys.toSet();
    for (final l in langs) {
      final m = bank0912I18n[l]!;
      expect(m.keys.toSet(), ref, reason: l);
      expect(m.values.where((v) => v.trim().isEmpty), isEmpty, reason: l);
    }
    // Chaque pays proposé a un nom (paquet need650 ou bank0912).
    for (final c in BankAccount0912.supportedCountries) {
      final own = bank0912I18n['fr']!.containsKey('bank0912_country_$c');
      const need650 = <String>{'BE', 'CA', 'CH', 'DE', 'ES', 'FR', 'GB', 'IT', 'JP', 'KR', 'NL', 'PL', 'PT', 'US'};
      expect(own || need650.contains(c), isTrue, reason: c);
    }
    // Clés d'aide par pays utilisées par l'écran.
    for (final c in <String>['US', 'KR', 'JP', 'CA', 'AU', 'GB']) {
      expect(ref.contains('bank0912_accountNumber_help_$c'), isTrue, reason: c);
    }
    expect(jsonEncode(bank0912I18n['fr']).toLowerCase().contains('vous '), isFalse); // tutoiement
  });

  test('validation locale = miroir du serveur', () {
    expect(BankAccount0912.isValidAba('021000021'), isTrue);
    expect(BankAccount0912.isValidAba('021000022'), isFalse);
    final us = BankAccount0912.schemeFor('US');
    expect(us.fields.map((f) => f.key), <String>['routingNumber', 'accountNumber']);
    expect(BankAccount0912.schemeFor('PL').currencies, <String>['PLN', 'EUR']);
    expect(BankAccount0912.schemeFor('DE').usesIban, isTrue);
    expect(BankAccount0912.schemeFor('GB').usesIban, isFalse);
    expect(BankAccount0912.schemeFor('GB', preferIban: true).usesIban, isTrue);
    final jp = BankAccount0912.schemeFor('JP');
    expect(BankAccount0912.validateHolder('山田太郎', jp), 'holder_script_jp');
    expect(BankAccount0912.validateHolder('ヤマダ タロウ', jp), isNull);
    expect(BankAccount0912.validatePostcode('US', '7520', required: true), 'postcode_format');
  });
}
