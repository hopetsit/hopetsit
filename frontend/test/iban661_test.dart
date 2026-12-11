// 10/12/2026 (build 661) — « Mes comptes bancaires » (plusieurs comptes, un
// compte par défaut). Vrai écran IbanSetupScreen, faux serveur (harnais lot D).
//
// Vérifie : repli sur l'écran à un seul IBAN quand le serveur répond 404
// (interrupteur MULTI_IBAN_661 éteint) ; la liste dans les 9 langues à 320 px
// et texte ×1,5 sans débordement ; « Définir par défaut » ; « Supprimer » avec
// confirmation ; feuille « Quel compte le remplace ? » ; versement en cours ;
// bandeau « aucun compte par défaut » ; ajout d'un compte en POST.
// Numéros d'exemple uniquement (IBAN du registre public, numéros inventés) ;
// le faux serveur ne renvoie jamais que les 4 derniers chiffres.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;

import 'package:hopetsit/localization/v565/iban661_i18n.dart';
import 'package:hopetsit/views/pet_sitter/profile/iban_setup_screen.dart';

import 'lotd_harness.dart';
import 'raffine661_harness.dart';

Map<String, dynamic> _acc(String id, String country, String last4,
        {bool isDefault = false, String type = 'iban', String currency = 'EUR'}) =>
    <String, dynamic>{
      'id': id,
      'country': country,
      'type': type,
      'typeLabel': type == 'iban' ? 'IBAN' : 'ABA + compte (US)',
      'usesIban': type == 'iban',
      'currency': currency,
      'holder': 'Camille Durand',
      'last4': last4,
      'masked': '•••• $last4',
      'isDefault': isDefault,
      'addedAt': '2026-12-01T10:00:00.000Z',
      'updatedAt': '2026-12-01T10:00:00.000Z',
      'deletedAt': null,
    };

List<Map<String, dynamic>> _accounts = <Map<String, dynamic>>[];
bool _defaultMissing = false;
bool _payoutInProgress = false;
Map<String, dynamic>? _patchReply; // réponse imposée à PATCH …/default

void _server({bool multiOn = true}) {
  lotdResponder = (http.Request req) {
    final p = req.url.path;
    if (p.endsWith('/bank-accounts') && req.method == 'GET') {
      if (!multiOn) {
        return <String, dynamic>{'__status': 404, 'error': 'Multiple bank accounts are not enabled yet.', 'code': 'MULTI_IBAN_OFF'};
      }
      return <String, dynamic>{
        'accounts': _accounts,
        'defaultMissing': _defaultMissing,
        'payoutInProgress': _payoutInProgress,
        'maxAccounts': 10,
        'walletCurrency': 'EUR',
      };
    }
    if (p.contains('/bank-accounts/') && p.endsWith('/default') && req.method == 'PATCH') {
      if (_patchReply != null) return _patchReply!;
      final id = p.split('/')[p.split('/').length - 2];
      _accounts = _accounts.map((a) => <String, dynamic>{...a, 'isDefault': a['id'] == id}).toList();
      return <String, dynamic>{'accounts': _accounts};
    }
    if (p.contains('/bank-accounts/') && req.method == 'DELETE') {
      final id = p.split('/').last;
      final rep = req.url.queryParameters['replacementId'];
      final target = _accounts.firstWhere((a) => a['id'] == id);
      if (target['isDefault'] == true && _accounts.length > 1 && (rep == null || rep.isEmpty)) {
        return <String, dynamic>{
          '__status': 409,
          'code': 'REPLACEMENT_REQUIRED',
          'candidates': _accounts.where((a) => a['id'] != id).toList(),
        };
      }
      _accounts = _accounts
          .where((a) => a['id'] != id)
          .map((a) => <String, dynamic>{...a, if (rep != null && a['id'] == rep) 'isDefault': true})
          .toList();
      return <String, dynamic>{'accounts': _accounts};
    }
    if (p.endsWith('/bank-accounts') && req.method == 'POST') {
      final added = _acc('n1', 'DE', '3000');
      _accounts = <Map<String, dynamic>>[..._accounts, added];
      return <String, dynamic>{'__status': 201, 'account': added, 'accounts': _accounts};
    }
    if (p.endsWith('/iban/bank-fields')) {
      return <String, dynamic>{
        'defaultCountry': 'FR',
        'walletCurrency': 'EUR',
        'prefill': <String, dynamic>{'street': '', 'city': '', 'state': '', 'postcode': ''},
      };
    }
    if (p.endsWith('/iban') && req.method == 'GET') {
      return <String, dynamic>{
        'ibanHolder': 'Camille Durand',
        'ibanNumberMasked': '•••• 0189',
        'bankAccountMasked': '•••• 0189',
        'bankCountry': 'FR',
        'ibanVerified': true,
      };
    }
    return <String, dynamic>{};
  };
}

Future<void> _open(WidgetTester tester,
    {Locale locale = const Locale('fr', 'FR'), double width = 393, double height = 1400}) async {
  lotdPhone(tester, width: width, height: height);
  await tester.pumpWidget(lotdApp(const IbanSetupScreen(), locale: locale));
  await lotdSettle(tester, frames: 6);
}

Future<void> _tapKey(WidgetTester tester, String key) async {
  final f = find.byKey(Key(key));
  await tester.ensureVisible(f);
  await lotdSettle(tester, frames: 2);
  await tester.tap(f);
  await lotdSettle(tester, frames: 6);
}

const Map<String, Locale> _locales = <String, Locale>{
  'fr': Locale('fr', 'FR'),
  'en': Locale('en', 'US'),
  'es': Locale('es', 'ES'),
  'de': Locale('de', 'DE'),
  'it': Locale('it', 'IT'),
  'pt': Locale('pt', 'PT'),
  'ko': Locale('ko', 'KR'),
  'ja': Locale('ja', 'JP'),
  'pl': Locale('pl', 'PL'),
};

void main() {
  // 661 (PAM) — vraies polices pour les captures (RAFFINE661_SHOT).
  setUpAll(() async {
    if (raffine661Dir.isNotEmpty) await raffine661LoadFonts();
  });
  setUp(() async {
    await lotdSetUp(role: 'sitter');
    _accounts = <Map<String, dynamic>>[
      _acc('legacy', 'FR', '0189', isDefault: true),
      _acc('a2', 'US', '6789', type: 'us_aba', currency: 'USD'),
    ];
    _defaultMissing = false;
    _payoutInProgress = false;
    _patchReply = null;
  });

  test('les 9 langues ont exactement les mêmes clés iban661_', () {
    final ref = iban661I18n['fr']!.keys.toSet();
    expect(iban661I18n.keys.toSet(), _locales.keys.toSet());
    for (final lang in _locales.keys) {
      expect(iban661I18n[lang]!.keys.toSet(), ref, reason: lang);
      for (final v in iban661I18n[lang]!.values) {
        expect(v.trim(), isNotEmpty, reason: lang);
      }
    }
  });

  testWidgets('serveur éteint (404 MULTI_IBAN_OFF) : écran à un seul IBAN, exactement comme avant', (tester) async {
    _server(multiOn: false);
    await _open(tester);
    expect(find.byKey(const Key('iban661_list')), findsNothing);
    expect(find.text('Mon compte bancaire'), findsOneWidget);
    expect(find.byKey(const Key('bank0912_save')), findsOneWidget);
    // L'IBAN actuel est bien montré (jamais perdu).
    expect(find.textContaining('0189'), findsWidgets);
    expect(lotdRequests.any((r) => r.method == 'GET' && r.path.endsWith('/sitter/iban')), isTrue);
    expect(tester.takeException(), isNull);
  });

  for (final e in _locales.entries) {
    testWidgets('liste en ${e.key} : 320 px, texte ×1,5, sans débordement', (tester) async {
      tester.platformDispatcher.textScaleFactorTestValue = 1.5;
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      _defaultMissing = false;
      _payoutInProgress = true; // le bandeau le plus long est affiché aussi
      _server();
      await _open(tester, locale: e.value, width: 320, height: 1800);
      expect(tester.takeException(), isNull);
      final t = iban661I18n[e.key]!;
      expect(find.byKey(const Key('iban661_list')), findsOneWidget);
      expect(find.text(t['iban661_title']!), findsOneWidget);
      expect(find.text(t['iban661_default_badge']!), findsOneWidget);
      expect(find.byKey(const Key('iban661_default_legacy')), findsOneWidget);
      expect(find.text('•••• 0189'), findsOneWidget);
      expect(find.text('•••• 6789'), findsOneWidget);
      expect(find.byKey(const Key('iban661_make_default_a2')), findsOneWidget);
      expect(find.byKey(const Key('iban661_make_default_legacy')), findsNothing);
      expect(find.text(t['iban661_payout_in_progress']!), findsOneWidget);
      expect(find.text(t['iban661_add']!), findsOneWidget);
      // Aucune clé brute affichée.
      expect(find.textContaining('iban661_'), findsNothing);
    });
  }

  testWidgets('Définir par défaut : PATCH envoyé, le badge change de compte', (tester) async {
    _server();
    await _open(tester);
    await _tapKey(tester, 'iban661_make_default_a2');
    expect(lotdRequests.any((r) => r.method == 'PATCH' && r.path.endsWith('/bank-accounts/a2/default')), isTrue);
    expect(find.byKey(const Key('iban661_default_a2')), findsOneWidget);
    expect(find.byKey(const Key('iban661_default_legacy')), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('versement en cours : message clair, rien ne change', (tester) async {
    _patchReply = <String, dynamic>{'__status': 409, 'error': 'PAYOUT_IN_PROGRESS', 'code': 'PAYOUT_IN_PROGRESS'};
    _server();
    await _open(tester);
    await _tapKey(tester, 'iban661_make_default_a2');
    expect(find.text(iban661I18n['fr']!['iban661_payout_in_progress']!), findsWidgets);
    expect(find.byKey(const Key('iban661_default_legacy')), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('supprimer un compte secondaire : confirmation, puis DELETE', (tester) async {
    _server();
    await _open(tester);
    await _tapKey(tester, 'iban661_delete_a2');
    expect(find.byKey(const Key('iban661_confirm_dialog')), findsOneWidget);
    await tester.tap(find.byKey(const Key('iban661_confirm_delete')));
    await lotdSettle(tester, frames: 6);
    expect(lotdRequests.any((r) => r.method == 'DELETE' && r.path.endsWith('/bank-accounts/a2')), isTrue);
    expect(find.byKey(const Key('iban661_account_a2')), findsNothing);
    expect(find.byKey(const Key('iban661_account_legacy')), findsOneWidget);
  });

  testWidgets('annuler la confirmation : aucune requête DELETE', (tester) async {
    _server();
    await _open(tester);
    await _tapKey(tester, 'iban661_delete_a2');
    await tester.tap(find.text('Annuler').last);
    await lotdSettle(tester, frames: 4);
    expect(lotdRequests.any((r) => r.method == 'DELETE'), isFalse);
    expect(find.byKey(const Key('iban661_account_a2')), findsOneWidget);
  });

  testWidgets('supprimer le compte par défaut : « Quel compte le remplace ? », puis DELETE avec replacementId', (tester) async {
    _server();
    await _open(tester);
    await _tapKey(tester, 'iban661_delete_legacy');
    expect(find.text(iban661I18n['fr']!['iban661_replace_title']!), findsOneWidget);
    await tester.tap(find.byKey(const Key('iban661_replace_a2')));
    await lotdSettle(tester, frames: 2);
    await tester.tap(find.byKey(const Key('iban661_replace_confirm')));
    await lotdSettle(tester, frames: 6);
    final del = lotdRequests.where((r) => r.method == 'DELETE').toList();
    expect(del, hasLength(1));
    expect(del.single.path, endsWith('/bank-accounts/legacy'));
    expect(del.single.query['replacementId'], 'a2');
    expect(find.byKey(const Key('iban661_default_a2')), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('aucun compte par défaut : bandeau d\'alerte', (tester) async {
    _accounts = <Map<String, dynamic>>[_acc('a2', 'US', '6789', type: 'us_aba', currency: 'USD')];
    _defaultMissing = true;
    _server();
    await _open(tester);
    expect(find.byKey(const Key('iban661_default_missing')), findsOneWidget);
  });

  testWidgets('ajouter un compte : le formulaire part en POST /bank-accounts, l\'IBAN actuel reste', (tester) async {
    _server();
    await _open(tester, height: 2400);
    await _tapKey(tester, 'iban661_add');
    // Formulaire d'ajout (pas d'ancien compte affiché, pas de « Supprimer »).
    expect(find.text(iban661I18n['fr']!['iban661_add_title']!), findsOneWidget);
    expect(find.byKey(const Key('bank0912_saved_masked')), findsNothing);
    await tester.tap(find.byKey(const Key('bank0912_country_row')));
    await lotdSettle(tester);
    await tester.enterText(find.byKey(const Key('bank0912_sheet_search')), 'Allem');
    await lotdSettle(tester);
    await tester.tap(find.byKey(const Key('bank0912_pick_DE')));
    await lotdSettle(tester);
    Finder field(String k) =>
        find.descendant(of: find.byKey(Key('bank0912_field_$k')), matching: find.byType(TextFormField));
    await tester.enterText(field('holder'), 'Camille Durand');
    await tester.enterText(field('iban'), 'DE89370400440532013000');
    await lotdSettle(tester);
    await tester.tap(find.byKey(const Key('iban661_make_default_switch')));
    await lotdSettle(tester);
    await tester.tap(find.descendant(of: find.byKey(const Key('bank0912_save')), matching: find.byType(GestureDetector)).first);
    await lotdSettle(tester, frames: 8);
    final posts = lotdRequests.where((r) => r.method == 'POST' && r.path.endsWith('/bank-accounts')).toList();
    expect(posts, hasLength(1));
    expect(posts.single.body, containsPair('bankCountry', 'DE'));
    expect(posts.single.body, containsPair('makeDefault', true));
    // Jamais l'ancienne route qui remplace le compte.
    expect(lotdRequests.any((r) => r.method == 'PUT' && r.path.endsWith('/iban')), isFalse);
    // Retour à la liste, rechargée : 3 comptes, l'IBAN d'origine est toujours là.
    expect(find.byKey(const Key('iban661_list')), findsOneWidget);
    expect(find.byKey(const Key('iban661_account_n1')), findsOneWidget);
    expect(find.byKey(const Key('iban661_account_legacy')), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  // 661 (PAM, finition) — captures « Mes comptes bancaires » (clair, sombre).
  for (final b in Brightness.values) {
    testWidgets('capture Mes comptes bancaires (${b.name})', (tester) async {
      _payoutInProgress = false;
      _server();
      const k = Key('iban661_shot');
      lotdPhone(tester, width: 393, height: 852);
      await tester.pumpWidget(RepaintBoundary(
        key: k,
        child: lotdApp(const IbanSetupScreen(), brightness: b),
      ));
      await lotdSettle(tester, frames: 6);
      expect(tester.takeException(), isNull);
      expect(find.byKey(const Key('iban661_list')), findsOneWidget);
      await raffine661Shot(tester, find.byKey(k), 'p72_comptes_${b == Brightness.dark ? 'sombre' : 'clair'}');
      await tester.pumpWidget(const SizedBox.shrink());
    });
  }
}
