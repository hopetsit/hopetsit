// 677 (ZOE, lot R) — un seul nom par rôle, premier temps (build_677/contrat_mots.md, C2 et D7).
//   · chaque clé touchée affiche le nom gardé, plus le nom remplacé ;
//   · mêmes variables, rien de vide, langues et clés hors liste intactes ;
//   · les libellés qui s'allongent tiennent à 320 points (ROLES677_SHOTS=dossier : images).
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/translations/de.dart';
import 'package:hopetsit/localization/translations/en.dart';
import 'package:hopetsit/localization/translations/es.dart';
import 'package:hopetsit/localization/translations/fr.dart';
import 'package:hopetsit/localization/translations/it.dart';
import 'package:hopetsit/localization/translations/ja.dart';
import 'package:hopetsit/localization/translations/ko.dart';
import 'package:hopetsit/localization/translations/pl.dart';
import 'package:hopetsit/localization/translations/pt.dart';
import 'package:hopetsit/localization/v565/roles677_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/views/auth/widgets/entry667.dart';
import 'package:hopetsit/views/map/widgets/pawmap_chrome667.dart';
import 'package:hopetsit/views/map/widgets/pawmap_discreet.dart';
import 'package:hopetsit/views/map/widgets/pawmap_line667.dart';
import 'package:hopetsit/widgets/role_chip.dart';
import 'package:hopetsit/widgets/top_sitter_card.dart';
import 'package:hopetsit/widgets/top_walker_card.dart';

import 'home640_harness.dart';
import 'lotd_harness.dart';

/// (clés, nom remplacé, noms gardés : tous doivent y être).
typedef _Regle = (List<String>, String, List<String>);

const Map<String, List<_Regle>> _regles = <String, List<_Regle>>{
  'fr': <_Regle>[
    (<String>['role_pet_sitter', 'auth_role_pet_sitter'], "Garde d'animaux", <String>['Gardien']),
  ],
  'ko': <_Regle>[
    // Le gardien OU le promeneur : le nom commun déjà affiché ailleurs (facture, accord), pas « 펫시터 ».
    (<String>['owner_service_provider_section', 'notif_body_provider_sent_request'], '돌봄 ?제공자', <String>['서비스 제공자']),
    (<String>['bob617_sent_walkers', 'svc587_opt_pickup_sub'], '워커', <String>['산책 도우미']),
    (<String>['svc587_show_at_owner'], '보호자', <String>['반려인']),
    (<String>['svc587_show_both'], '보호자', <String>['반려인', '펫시터']),
  ],
  'de': <_Regle>[
    (<String>[
      'zoe613_published_no_count', 'contact_gate_body_owner', 'v565_ho_owner_confirm_pickup_desc',
      'v565_ho_pickup_confirmed_msg', 'dem661_price_sub', 'dem661_contact_todo_body',
    ], 'Betreuer', <String>['Tiersitter', 'Gassigeher']),
    (<String>['near668_title'], 'Betreuer', <String>['Tiersitter']),
    (<String>['bob617_sent_walkers'], 'Hundeausführer', <String>['Gassigeher']),
    (<String>['top_walker_achieved', 'top_walker_badge', 'top_walker_need_more'], 'Walker', <String>['Gassigeher']),
    (<String>['lists569_owner_section', 'svc587_show_at_owner', 'svc587_show_pickup'], 'Besitzer', <String>['Tierhalter']),
    (<String>['svc587_show_both'], 'Besitzer', <String>['Tierhalter', 'Tiersitter']),
  ],
  'es': <_Regle>[
    (<String>['top_sitter_badge', 'top_sitter_achieved'], 'Sitter', <String>['Cuidador']),
    (<String>['top_walker_achieved', 'top_walker_badge', 'top_walker_need_more'], 'Walker', <String>['Paseador']),
    (<String>['role_owner', 'fixes576_role_owner', 'lists569_owner_section', 'pawmap_legend_owner', 'profile_unknown_owner'],
        'Propietario', <String>['Dueño']),
  ],
  'pt': <_Regle>[
    (<String>['pawfollow_request_provider_wants_to_share'], '[Ww]alker', <String>['passeador', 'pet sitter']),
    (<String>['top_walker_achieved', 'top_walker_badge', 'top_walker_need_more'], 'Walker', <String>['Passeador']),
    (<String>['role_owner', 'fixes576_role_owner', 'lists569_owner_section', 'profile_unknown_owner', 'invoice_pdf_owner_role'],
        'Proprietário', <String>['Dono']),
  ],
  'ja': <_Regle>[
    (<String>['ui567_role_walker', 'pawmap_legend_walker', 'ps0912_role_walker', 'pm667_role_walker', 'near668_title_walk'],
        '散歩代行', <String>['ドッグウォーカー']),
    (<String>[
      'auth_choose_account_type_msg', 'shop_pf_free_body', 'pawmap586_publish_help', 'meet667_invite_body',
      'why667_pay_s', 'why667_photo_s',
    ], '(?<!ドッグ)ウォーカー', <String>['ドッグウォーカー', 'シッター']),
    (<String>['pawmap586_see_walkers', 'svc587_opt_pickup_sub', 'why667_walk_s'], '(?<!ドッグ)ウォーカー', <String>['ドッグウォーカー']),
  ],
};

const Map<String, String> _locales = <String, String>{
  'fr': 'fr_FR', 'en': 'en_US', 'es': 'es_ES', 'de': 'de_DE', 'it': 'it_IT',
  'pt': 'pt_PT', 'pl': 'pl_PL', 'ko': 'ko_KR', 'ja': 'ja_JP',
};

final Map<String, Map<String, String>> _base = <String, Map<String, String>>{
  'fr': frFRTranslations, 'en': enUSTranslations, 'es': esESTranslations, 'de': deDETranslations,
  'it': itITTranslations, 'pt': ptPTTranslations, 'pl': plPLTranslations, 'ko': koKRTranslations,
  'ja': jaJPTranslations,
};

/// Ce qui s'afficherait sans ce paquet.
Map<String, String> _avant(String l) => <String, String>{
      ..._base[l]!,
      for (final p in v565Packs)
        if (!identical(p, roles677I18n)) ...?p[l],
    };

List<String> _variables(String s) =>
    RegExp(r'\{\w+\}|@\w+|\d+%?').allMatches(s).map((m) => m[0]!).toList()..sort();

final GlobalKey _shot = GlobalKey();

Future<void> _image(WidgetTester t, String name) async {
  final String dir = Platform.environment['ROLES677_SHOTS'] ?? '';
  if (dir.isEmpty) return;
  await t.runAsync(() async {
    final b = _shot.currentContext!.findRenderObject()! as RenderRepaintBoundary;
    final ui.Image i = await b.toImage(pixelRatio: 2);
    final d = await i.toByteData(format: ui.ImageByteFormat.png);
    File('$dir/$name.png').writeAsBytesSync(d!.buffer.asUint8List());
  });
}

void main() {
  final Map<String, Map<String, String>> affiche = AppTranslations().keys;

  test('le paquet est inscrit une seule fois et ne contient que les clés de la liste', () {
    expect(v565Packs.where((p) => identical(p, roles677I18n)).length, 1);
    expect(roles677I18n.keys.toSet(), _locales.keys.toSet());
    for (final l in <String>['en', 'it', 'pl']) {
      expect(roles677I18n[l], isEmpty, reason: l);
    }
    _regles.forEach((l, regles) {
      final List<String> attendues = <String>[for (final r in regles) ...r.$1];
      expect(attendues.toSet().length, attendues.length, reason: '$l : clé en double');
      expect(roles677I18n[l]!.keys.toSet(), attendues.toSet(), reason: l);
    });
  });

  test('chaque clé affiche le nom gardé, plus le nom remplacé, avec les mêmes variables', () {
    _regles.forEach((l, regles) {
      final Map<String, String> avant = _avant(l);
      for (final (cles, ancien, gardes) in regles) {
        for (final k in cles) {
          final String v = affiche[_locales[l]]![k]!;
          expect(v, roles677I18n[l]![k], reason: '$l $k : un autre paquet passe après');
          expect(v.trim(), isNotEmpty, reason: '$l $k');
          expect(avant[k], matches(RegExp(ancien)), reason: '$l $k : rien à remplacer ?');
          expect(v, isNot(matches(RegExp(ancien))), reason: '$l $k');
          for (final g in gardes) {
            expect(v, contains(g), reason: '$l $k');
          }
          expect(_variables(v), _variables(avant[k]!), reason: '$l $k');
        }
      }
    });
  });

  test('rien d\'autre ne bouge, dans les 9 langues', () {
    _locales.forEach((l, loc) {
      final Map<String, String> avant = _avant(l);
      final Map<String, String> apres = affiche[loc]!;
      expect(apres.keys.toSet(), avant.keys.toSet(), reason: l);
      final Set<String> change = <String>{
        for (final k in apres.keys)
          if (apres[k] != avant[k]) k,
      };
      expect(change, roles677I18n[l]!.keys.toSet(), reason: l);
    });
  });

  test('les deux clés du rôle gardien portent le nom du rôle dans les 9 langues, pas celui du service', () {
    const Map<String, String> nom = <String, String>{
      'fr': 'Gardien', 'en': 'Sitter', 'es': 'Cuidador', 'de': 'Tiersitter', 'it': 'Pet sitter',
      'pt': 'Pet sitter', 'pl': 'Opiekun zwierząt', 'ko': '펫시터', 'ja': 'シッター',
    };
    _locales.forEach((l, loc) {
      final Map<String, String> m = affiche[loc]!;
      expect(<String?>[m['role_pet_sitter'], m['auth_role_pet_sitter']], <String?>[nom[l], nom[l]], reason: l);
    });
    final Map<String, String> fr = affiche['fr_FR']!;
    expect(<String?>[fr['role_pet_owner'], fr['auth_role_pet_owner'], fr['role_pet_walker'], fr['auth_role_pet_walker']],
        <String>['Propriétaire', 'Propriétaire', 'Promeneur', 'Promeneur']);
  });

  test('coréen : « 돌봄이 » = « la garde » + particule, pas un nom de rôle', () {
    for (final k in <String>['prov656_rate_later_sit', 'c0812_gate_send_request', 'home661_publish_title', 'rev667_early']) {
      expect(affiche['ko_KR']![k], contains('돌봄이'), reason: k);
    }
  });

  group('à 320 points, les libellés allongés tiennent', () {
    setUp(() => lotdSetUp(role: 'walker'));

    for (final (l, c) in <(String, String)>[('ja', 'JP'), ('de', 'DE'), ('es', 'ES'), ('pt', 'PT'), ('ko', 'KR')]) {
      testWidgets(l, (t) async {
        if (Platform.environment.containsKey('ROLES677_SHOTS')) {
          await t.runAsync(home640LoadIconFont);
          await t.runAsync(_polices);
        }
        lotdPhone(t, width: 320, height: 1500);
        await t.pumpWidget(lotdApp(
          Scaffold(
            body: RepaintBoundary(
              key: _shot,
              child: ColoredBox(
                color: Colors.white,
                child: SingleChildScrollView(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
                    const TopWalkerCard(),
                    const TopSitterCard(),
                    const RoleChip(role: 'owner', compact: true),
                    const SizedBox(height: 8),
                    Builder(
                      builder: (_) => EntryRoleCard667(
                          tone: EntryTone667.green, asset: EntryRex667.leash,
                          title: 'pm667_role_walker'.tr, body: 'guest_role_walker_sub'.tr, onTap: () {}),
                    ),
                    Builder(
                      builder: (_) => PawMapDirectBar667(
                        view: PawDirectView667(
                            id: 'off', title: 'pm667_role_walker'.tr,
                            sub: 'pawmap590_direct_off'.tr, action: 'pm667_bar_walk'.tr),
                        dark: false, height: 60, onBody: () {}, onAction: () {},
                      ),
                    ),
                    Builder(
                      builder: (_) => PawSwitchRow667(
                          icon: PawLine667.footprints, tone: PawTone667.green,
                          title: 'pawmap586_see_walkers'.tr, on: true, onTap: () {}),
                    ),
                    PawMapSeeSection(
                        on: const <String>{'walkers', 'owners'}, onToggle: (_) {}, onAll: () {}, onNone: () {}),
                  ]),
                ),
              ),
            ),
          ),
          locale: Locale(l, c),
        ));
        await lotdSettle(t);
        expect(t.takeException(), isNull);
        final Map<String, String> m = affiche[_locales[l]]!;
        expect(find.text(m['top_walker_badge']!), findsOneWidget);
        expect(find.text(m['top_sitter_badge']!), findsOneWidget);
        // Même rôle, même nom partout sur la page.
        expect(find.text(m['pm667_role_walker']!), findsAtLeastNWidgets(2));
        // Aucun libellé coupé par « … ».
        for (final RenderParagraph p in t.renderObjectList<RenderParagraph>(find.byType(RichText))) {
          expect(p.didExceedMaxLines, isFalse, reason: p.text.toPlainText());
        }
        await _image(t, l);
      });
    }
  });
}

/// Images seulement : vraies polices coréenne et japonaise du Mac.
Future<void> _polices() async {
  for (final (famille, fichier) in <(String, String)>[
    ('Hiragino Sans', '/System/Library/Fonts/ヒラギノ角ゴシック W6.ttc'),
    ('Apple SD Gothic Neo', '/System/Library/Fonts/AppleSDGothicNeo.ttc'),
  ]) {
    final File f = File(fichier);
    if (!f.existsSync()) continue;
    await (FontLoader(famille)..addFont(Future<ByteData>.value(ByteData.view(f.readAsBytesSync().buffer)))).load();
  }
}
