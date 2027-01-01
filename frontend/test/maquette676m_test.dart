// 676 (lot M, PAM) — point 35, « Amis et famille » et « Mon portefeuille » : l'habillage a changé, PAS ce que
// les écrans font. Gestes, appels au serveur, montants, barre du téléphone, langues.
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/localization/v565/maquette676m_i18n.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/boost/coin_shop_screen.dart';
import 'package:hopetsit/views/friends/blocked_users_screen.dart';
import 'package:hopetsit/views/friends/friends_screen.dart';
import 'package:hopetsit/views/friends/tabs/friends_ui.dart';
import 'package:hopetsit/views/wallet/my_earnings_screen.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart';
import 'package:hopetsit/widgets/maquette676m.dart';

import 'design667_harness.dart';
import 'design667_regles.dart' show contraste667;
import 'lotd_harness.dart';
import 'maquette676m_harness.dart';

Finder _k(String k) => find.byKey(ValueKey<String>(k));

TabController _tabs(WidgetTester t) => t.widget<TabBar>(find.byType(TabBar)).controller!;

Future<void> _tap(WidgetTester t, Finder f) async {
  await t.ensureVisible(f);
  await Banc667.settle(t, rounds: 2);
  await t.tap(f);
  await Banc667.settle(t, rounds: 5);
}

void main() {
  tearDown(() => debugBottomInsetForceAndroid = null);

  test('9 langues : mêmes clés, rien de vide, ni « wallet » ni « séquestre », pas de vouvoiement', () {
    final Set<String> keys = maquette676mI18n['fr']!.keys.toSet();
    expect(maquette676mI18n.keys.toSet(), <String>{'fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'});
    maquette676mI18n.forEach((String l, Map<String, String> m) {
      expect(m.keys.toSet(), keys, reason: l);
      m.forEach((String k, String v) {
        expect(v.trim(), isNotEmpty, reason: '$l $k');
        expect(v.toLowerCase(), isNot(matches(RegExp('wallet|séquestre|\\bvous\\b|\\bvotre\\b'))), reason: '$l $k');
      });
    });
  });

  test('dégradé foncé : le blanc est lisible (4,5) aux deux bouts, 3 rôles, famille, rouge', () {
    for (final Color c in <Color>[AppColors.ownerAccent, AppColors.sitterAccent, AppColors.walkerAccent, kFamilyViolet, AppColors.errorColor]) {
      for (final Color g in deepGradient676(c).colors) {
        expect(contraste667(Colors.white, g), greaterThanOrEqualTo(4.5), reason: '$c $g');
      }
    }
  });

  group('Amis et famille', () {
    for (final String role in <String>['owner', 'sitter', 'walker']) {
      testWidgets('$role : titre, 4 onglets dans le même ordre, « Ajouter un ami » = l\'onglet Ajouter', (WidgetTester t) async {
        await Banc667(role: role, size: const Size(375, 812), respond: friends676).pump(t, () => Pushed676(() => const FriendsScreen()), rounds: 12);
        expect(find.text('Amis et famille'), findsOneWidget);
        expect(_tabs(t).length, 4);
        final List<double> x = <double>[
          for (final String s in <String>['Amis', 'Demandes', 'Ajouter', 'Famille'])
            t.getCenter(find.descendant(of: find.byType(TabBar), matching: find.text(s))).dx,
        ];
        expect(x, orderedEquals(<double>[...x]..sort()));
        await t.tap(_k('m676_add_friend'));
        await Banc667.settle(t, rounds: 5);
        expect(_tabs(t).index, FriendsScreen.tabAdd);
        await t.tap(_k('m676_back'));
        await Banc667.settle(t, rounds: 5);
        expect(find.byType(FriendsScreen), findsNothing);
        await Banc667.close(t);
      });
    }

    testWidgets('bloqués et partage restent en haut ; la flèche a 48 d\'appui', (WidgetTester t) async {
      await Banc667(size: const Size(320, 568), respond: friends676).pump(t, () => Pushed676(() => const FriendsScreen()), rounds: 12);
      expect(find.byIcon(Icons.ios_share_rounded), findsOneWidget);
      expect(t.getSize(_k('m676_back')).shortestSide, greaterThanOrEqualTo(48));
      await t.tap(find.byIcon(Icons.block_rounded));
      await Banc667.settle(t, rounds: 5);
      expect(find.byType(BlockedUsersScreen), findsOneWidget);
      await Banc667.close(t);
    });

    testWidgets('le bouton du bas est au-dessus de la barre Android (48) même annoncée à 0', (WidgetTester t) async {
      debugBottomInsetForceAndroid = true;
      await Banc667(size: const Size(320, 640), bottom: 0, respond: friends676).pump(t, () => Pushed676(() => const FriendsScreen()), rounds: 12);
      expect(t.getRect(_k('m676_add_friend')).bottom, lessThanOrEqualTo(640 - 48));
      debugBottomInsetForceAndroid = null;
      await Banc667.close(t);
    });

    testWidgets('clavier ouvert : la recherche garde la place, le bouton du bas s\'efface', (WidgetTester t) async {
      await Banc667(size: const Size(375, 812), respond: friends676).pump(t, () => Pushed676(() => const FriendsScreen()), rounds: 12);
      expect(_k('m676_add_friend'), findsOneWidget);
      t.view.viewInsets = const FakeViewPadding(bottom: 600);
      await Banc667.settle(t, rounds: 3);
      expect(_k('m676_add_friend'), findsNothing);
      await Banc667.close(t);
    });

    testWidgets('Accepter, Refuser, Annuler, interrupteur : les mêmes appels au serveur', (WidgetTester t) async {
      await Banc667(size: const Size(375, 812), respond: friends676).pump(t, () => Pushed676(() => const FriendsScreen(initialIndex: 1)), rounds: 12);
      Future<String> call(Finder f) async {
        lotdRequests.clear();
        await _tap(t, f);
        return lotdRequests.where((LotdRequest r) => r.method != 'GET').map((LotdRequest r) => '${r.method} ${r.path}').join(' | ');
      }

      expect(await call(find.descendant(of: find.byKey(const ValueKey<String>('in_f9')), matching: find.text('Refuser'))), contains('/friends/f9/decline'));
      expect(await call(find.descendant(of: find.byKey(const ValueKey<String>('fam_i1')), matching: find.text('Accepter'))),
          contains('/friends/family/invitation/i1/accept'));
      expect(await call(find.descendant(of: find.byKey(const ValueKey<String>('out_f8')), matching: find.text('Annuler'))), contains('DELETE'));
      await Banc667.settle(t, rounds: 20);
      _tabs(t).index = 0;
      await Banc667.settle(t, rounds: 5);
      expect(find.text('Message'), findsWidgets);
      expect(find.text('Suivre'), findsWidgets);
      expect(find.text('Profil'), findsWidgets);
      await Banc667.close(t);
    });

    testWidgets('famille : « jusqu\'à 5 proches » pour le titulaire seulement ; jauge et formule gardées', (WidgetTester t) async {
      await Banc667(size: const Size(375, 812), respond: friends676).pump(t, () => Pushed676(() => const FriendsScreen(initialIndex: 3)), rounds: 12);
      expect(find.text('Toi et jusqu\'à 5 proches'), findsOneWidget);
      expect(find.textContaining('2 / 5'), findsOneWidget);
      expect(find.text('PawFollow Famille actif'), findsOneWidget);
      await Banc667.close(t);
      await Banc667(size: const Size(375, 812), respond: (r) => friends676(r, holder: false))
          .pump(t, () => Pushed676(() => const FriendsScreen(initialIndex: 3)), rounds: 12);
      expect(find.text('Toi et jusqu\'à 5 proches'), findsNothing);
      await Banc667.close(t);
    });

    testWidgets('boutons d\'au moins 44 de haut à 320 × 568 (avant : 24)', (WidgetTester t) async {
      await Banc667(size: const Size(320, 568), top: 20, bottom: 0, respond: friends676).pump(t, () => Pushed676(() => const FriendsScreen()), rounds: 12);
      for (final Element e in find.byType(FriendsPillButton).evaluate()) {
        expect(e.size!.height, greaterThanOrEqualTo(44));
      }
      await Banc667.close(t);
    });
  });

  group('Mon portefeuille', () {
    for (final (String cur, double solde, double attente, double mini) in <(String, double, double, double)>[
      ('EUR', 1234.56, 24.4, 5), ('USD', 31.2, 18.75, 5), ('KRW', 1234567, 48000, 7000),
    ]) {
      testWidgets('$cur : solde, minimum, attente et lignes au centime près', (WidgetTester t) async {
        await Banc667(role: 'walker', size: const Size(320, 1600), respond: (r) => wallet676(r, cur: cur, balance: solde, escrow: attente, min: mini))
            .pump(t, () => Pushed676(() => const WalletScreen()), rounds: 12);
        expect(find.text(CurrencyHelper.format(cur, solde)), findsOneWidget);
        expect(find.textContaining('Retrait minimum : ${CurrencyHelper.format(cur, mini)}'), findsOneWidget);
        expect(find.textContaining('${CurrencyHelper.format(cur, attente)} en attente'), findsOneWidget);
        expect(find.text(CurrencyHelper.format(cur, 24)), findsWidgets);
        expect(find.text('+${CurrencyHelper.format(cur, 24)}'), findsOneWidget);
        expect(find.text('-${CurrencyHelper.format(cur, 36.5)}'), findsOneWidget);
        expect(t.takeException(), isNull);
        await Banc667.close(t);
      });
    }

    testWidgets('« Retirer » à gauche ouvre la feuille avec le solde ; « Dépenser » ouvre la boutique', (WidgetTester t) async {
      await Banc667(role: 'sitter', size: const Size(375, 812), respond: wallet676).pump(t, () => Pushed676(() => const WalletScreen()), rounds: 12);
      expect(t.getCenter(find.text('Retirer')).dx, lessThan(t.getCenter(find.text('Dépenser')).dx));
      await t.tap(find.text('Retirer'));
      await Banc667.settle(t, rounds: 5);
      expect(find.text('Retirer de l\'argent'), findsOneWidget);
      expect(t.widget<TextField>(find.byType(TextField)).controller!.text, CurrencyHelper.number(24));
      Get.back<void>();
      await Banc667.settle(t, rounds: 5);
      await t.tap(find.text('Dépenser'));
      await Banc667.settle(t, rounds: 5);
      expect(find.byType(CoinShopScreen), findsOneWidget);
      await Banc667.close(t);
    });

    testWidgets('solde sous le minimum : « Retirer » n\'ouvre toujours pas la feuille', (WidgetTester t) async {
      await Banc667(role: 'sitter', size: const Size(375, 812), respond: (r) => wallet676(r, balance: 4.99))
          .pump(t, () => Pushed676(() => const WalletScreen()), rounds: 12);
      await t.tap(find.text('Retirer'));
      await Banc667.settle(t, rounds: 5);
      expect(find.text('Retirer de l\'argent'), findsNothing);
      await t.pump(const Duration(seconds: 5));
      await Banc667.close(t);
    });

    testWidgets('les deux lignes du bas mènent au même endroit ; « Mes gains » garde paiement, frais et gain net', (WidgetTester t) async {
      await Banc667(role: 'walker', size: const Size(375, 1500), respond: wallet676).pump(t, () => Pushed676(() => const WalletScreen()), rounds: 12);
      expect(_k('wallet662_bank_accounts_link'), findsOneWidget);
      await _tap(t, _k('wallet662_earnings_link'));
      expect(find.byType(MyEarningsScreen), findsOneWidget);
      expect(find.textContaining('a payé 30,00'), findsWidgets);
      expect(find.textContaining('dont 6,00'), findsWidgets);
      expect(find.text(CurrencyHelper.format('EUR', 24)), findsWidgets);
      await Banc667.close(t);
    });
  });

  test('portefeuille : aucun calcul ni appel n\'a bougé (les lignes d\'argent, mot pour mot)', () {
    final String src = File('lib/views/wallet/wallet_screen.dart').readAsStringSync();
    for (final String line in <String>[
      "_balance = (w['balance'] as num?)?.toDouble() ?? 0;",
      "_minWithdrawal = (w['minWithdrawal'] as num?)?.toDouble() ?? 5.0;",
      'onTap: _balance >= _minWithdrawal',
      'return CurrencyHelper.number((v * 100 + 1e-6).floor() / 100);',
      'if (amount < widget.minWithdrawal) {',
      'if (amount > widget.balance) {',
      "body: {'amount': amount, 'method': _method});",
    ]) {
      expect(src.contains(line), isTrue, reason: line);
    }
    expect(D667.hPrimary, greaterThanOrEqualTo(48));
  });
}
