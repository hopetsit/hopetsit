// 676 (lot M, PAM) — images des écrans « Amis et famille » et « Mon portefeuille » (point 35), et pour chacune :
// aucune exception (rien ne déborde), aucun aplat gris RENDU, textes lisibles (4,5), aucun mot coupé en deux.
//   M676=<dossier> flutter test test/maquette676m_images_test.dart   enregistre les images ;  ONLY=<regex> limite.
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/friends/friends_screen.dart';
import 'package:hopetsit/views/wallet/my_earnings_screen.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart';

import 'design667_harness.dart';
import 'design667_regles.dart';
import 'gris667_rendu.dart';
import 'maquette676m_harness.dart';

String get _out => Platform.environment['M676'] ?? '';
String get _only => Platform.environment['ONLY'] ?? '';

typedef _Screen = (String, Widget Function(), Map<String, dynamic>? Function(http.Request), Future<void> Function(WidgetTester)?);

Future<void> _bas(WidgetTester t) async {
  for (final ScrollableState s in t.stateList<ScrollableState>(find.byType(Scrollable))) {
    if (s.position.axis == Axis.vertical && s.position.hasContentDimensions && s.position.maxScrollExtent > 0) {
      s.position.jumpTo(s.position.maxScrollExtent);
    }
  }
  await Banc667.settle(t, rounds: 4);
}

Future<void> _retirer(WidgetTester t) async {
  await t.tap(find.text('Retirer').first);
  await Banc667.settle(t, rounds: 5);
}

final List<_Screen> _screens = <_Screen>[
  ('amis_1_mes_amis', () => const FriendsScreen(), friends676, null),
  ('amis_1_mes_amis_bas', () => const FriendsScreen(), friends676, _bas),
  ('amis_1_vide', () => const FriendsScreen(), (r) => friends676(r, none: true), null),
  ('amis_2_demandes', () => const FriendsScreen(initialIndex: 1), friends676, null),
  ('amis_3_ajouter', () => const FriendsScreen(initialIndex: 2), friends676, null),
  ('amis_4_famille', () => const FriendsScreen(initialIndex: 3), friends676, null),
  ('amis_4_famille_bas', () => const FriendsScreen(initialIndex: 3), friends676, _bas),
  ('amis_4_sans_formule', () => const FriendsScreen(initialIndex: 3), (r) => friends676(r, plan: false), null),
  ('amis_4_membre', () => const FriendsScreen(initialIndex: 3), (r) => friends676(r, holder: false), null),
  ('amis_4_complete', () => const FriendsScreen(initialIndex: 3), (r) => friends676(r, full: true), null),
  ('portefeuille_1', () => const WalletScreen(), wallet676, null),
  ('portefeuille_1_bas', () => const WalletScreen(), wallet676, _bas),
  ('portefeuille_2_sans_compte', () => const WalletScreen(), (r) => wallet676(r, iban: false, pending: 1, balance: 0), null),
  ('portefeuille_3_vide', () => const WalletScreen(), (r) => wallet676(r, empty: true, balance: 0, escrow: 0), null),
  ('portefeuille_4_gains', () => const MyEarningsScreen(), wallet676, null),
  ('portefeuille_4_gains_bas', () => const MyEarningsScreen(), wallet676, _bas),
  ('portefeuille_5_retirer', () => const WalletScreen(), wallet676, _retirer),
];

typedef _Mode = (String, Size, bool, String, double, List<String>, String);

final List<_Mode> _modes = <_Mode>[
  ('375_clair', Size(375, 812), false, 'fr', 1, <String>['owner', 'sitter', 'walker'], ''),
  ('375_sombre', Size(375, 812), true, 'fr', 1, <String>['owner', 'walker'], ''),
  ('320_clair', Size(320, 568), false, 'fr', 1, <String>['owner', 'walker'], ''),
  ('320_sombre', Size(320, 568), true, 'fr', 1, <String>['sitter'], ''),
  ('320_gros', Size(320, 568), false, 'fr', 1.5, <String>['owner', 'sitter'], ''),
  ('375_gros', Size(375, 812), true, 'fr', 1.5, <String>['walker'], ''),
  for (final String l in <String>['en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'])
    ('320_$l', Size(320, 568), false, l, 1, <String>['owner', 'sitter'], r'^(amis_1_mes_amis|amis_2_demandes|amis_4_famille|portefeuille_1|portefeuille_4_gains)$'),
  ('320_gros_de', Size(320, 568), false, 'de', 1.5, <String>['owner', 'sitter'], r'^(amis_1_mes_amis|amis_4_famille|portefeuille_1)$'),
];

const Map<String, Locale> kLocales676 = <String, Locale>{
  'fr': Locale('fr', 'FR'), 'en': Locale('en', 'US'), 'es': Locale('es', 'ES'), 'de': Locale('de', 'DE'), 'it': Locale('it', 'IT'),
  'pt': Locale('pt', 'PT'), 'ko': Locale('ko', 'KR'), 'ja': Locale('ja', 'JP'), 'pl': Locale('pl', 'PL'),
};

void main() {
  for (final (String mode, Size size, bool dark, String lang, double scale, List<String> roles, String only) in _modes) {
    for (final (String name, Widget Function() w, Map<String, dynamic>? Function(http.Request) srv, Future<void> Function(WidgetTester)? after) in _screens) {
      if (only.isNotEmpty && !RegExp(only).hasMatch(name)) continue;
      for (final String role in roles) {
        // Le portefeuille n'existe que pour le gardien et le promeneur.
        if (role == 'owner' && name.startsWith('portefeuille')) continue;
        final String id = '${name}_${mode}_$role';
        if (_only.isNotEmpty && !RegExp(_only).hasMatch(id)) continue;
        testWidgets(id, (WidgetTester t) async {
          await Banc667(
            role: role, dark: dark, size: size, locale: kLocales676[lang]!, textScale: scale,
            top: size.height < 700 ? 20 : 47, bottom: size.height < 700 ? 0 : 34, respond: srv,
          ).pump(t, () => Pushed676(w), rounds: 12);
          if (after != null) await after(t);
          final Object? e = t.takeException();
          final Color base = dark ? D667.pageDark : D667.cream;
          final Set<String> gris = aplatsTernes667(t, base: base).map((AplatTerne667 g) => '$g').toSet();
          final List<String> lis = textesPeuLisibles667(t, base: base);
          final List<String> coupes = motsCoupes667(t);
          if (_out.isNotEmpty) await Banc667.shot(t, '$_out/$id.png');
          await Banc667.close(t);
          expect(e, isNull);
          expect(gris, isEmpty, reason: 'aplats gris');
          expect(lis, isEmpty, reason: 'textes peu lisibles');
          // Le coréen et le japonais passent à la ligne entre deux caractères : c'est leur règle, pas un défaut.
          if (lang != 'ko' && lang != 'ja') expect(coupes, isEmpty, reason: 'mots coupés au milieu');
        });
      }
    }
  }
}
