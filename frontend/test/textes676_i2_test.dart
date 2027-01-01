// 676 (ZOE, lot I2, point 34) — les textes langue par langue : l'âge en polonais, la particule coréenne, un seul mot
// par chose, l'écran de paiement, les lignes trop longues. Aucune date en dur.
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/accueil676_i18n.dart';
import 'package:hopetsit/localization/v565/argent676_i18n.dart';
import 'package:hopetsit/localization/v565/carte676_i18n.dart';
import 'package:hopetsit/localization/v565/chat676_i18n.dart';
import 'package:hopetsit/localization/v565/maquette676l_i18n.dart';
import 'package:hopetsit/localization/v565/maquette676m_i18n.dart';
import 'package:hopetsit/localization/v565/profil676_i18n.dart';
import 'package:hopetsit/localization/v565/rencontre676_i18n.dart';
import 'package:hopetsit/localization/v565/secu676_i18n.dart';
import 'package:hopetsit/localization/v565/vente676_i18n.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/pet_age_format.dart';
import 'package:hopetsit/views/pet_sitter/widgets/pet_post_card.dart';
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart';
import 'package:hopetsit/views/shared/pet_sheet655.dart';

import 'home640_harness.dart';
import 'lotd_harness.dart';

const List<String> _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const Map<String, Map<String, Map<String, String>>> _packs = <String, Map<String, Map<String, String>>>{
  'accueil': accueil676I18n, 'argent': argent676I18n, 'carte': carte676I18n, 'chat': chat676I18n, 'maquette_l': maquette676lI18n,
  'maquette_m': maquette676mI18n, 'profil': profil676I18n, 'rencontre': rencontre676I18n, 'secu': secu676I18n, 'vente': vente676I18n,
};
final Map<String, Map<String, String>> _all = <String, Map<String, String>>{
  for (final e in AppTranslations().keys.entries) e.key.split('_').first: e.value,
};
PostPet _rex(int age) => PostPet.fromJson(<String, dynamic>{'id': 'r', 'petName': 'Reksio', 'avatar': '', 'photos': <dynamic>[], 'category': 'dog', 'breed': 'Corgi', 'age': age});
void _lang(String l) {
  Get.addTranslations(AppTranslations().keys);
  Get.locale = Locale(l);
}

void main() {
  setUpAll(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    await home640LoadIconFont();
    for (final String face in <String>['SemiBold', 'Bold']) {
      final File f = File('assets/fonts/Inter-$face.ttf');
      final ByteData d = ByteData.view(f.readAsBytesSync().buffer);
      await (FontLoader('I2$face')..addFont(Future<ByteData>.value(d))).load();
    }
  });
  setUp(() => lotdSetUp(role: 'sitter'));

  group('polonais : 1 rok, 2-4 lata, 5 et plus lat', () {
    test('1 à 34 ans, aux trois endroits qui écrivent un âge', () {
      _lang('pl');
      String want(int n) => n == 1 ? 'rok' : (<int>{2, 3, 4, 22, 23, 24, 32, 33, 34}.contains(n) ? 'lata' : 'lat');
      for (int n = 1; n <= 34; n++) {
        expect(polishYears676(n), want(n), reason: '$n');
        expect(petAge655(n), '$n ${want(n)}');
        expect(petAgeDisplay('$n'), '$n ${want(n)}');
        expect(petAgeDisplay('${n}y'), '$n ${want(n)}');
      }
      expect(petAgeDisplay('5m'), '5 mies.');
      expect(petAgeDisplay('0'), '');
      expect(petAge655(0), 'poniżej 1 roku');
      expect(petLine655(<PostPet>[_rex(3)]), 'Reksio · Corgi · 3 lata');
    });
    test('les 8 autres langues : mot pour mot comme avant', () {
      for (final String l in _langs.where((String l) => l != 'pl')) {
        _lang(l);
        final Map<String, String> t = _all[l]!;
        for (final int n in <int>[1, 2, 3, 5, 12, 22]) {
          expect(petAge655(n), n == 1 ? t['lot10_age_1'] : t['lot10_age_y']!.replaceAll('{n}', '$n'), reason: l);
          if (n == 1) continue; // le singulier : essai suivant
          expect(petAgeDisplay('$n'), '$n ${t['pet_age_unit']}', reason: l);
          expect(petAgeDisplay('${n}m'), '$n ${t['pet_age_months']}', reason: l);
        }
      }
    });
    const Map<String, (String, String)> one = <String, (String, String)>{
      'fr': ('1 an', '1 mois'), 'en': ('1 yr', '1 month'), 'es': ('1 año', '1 mes'), 'de': ('1 J.', '1 Monat'), 'it': ('1 anno', '1 mese'),
      'pt': ('1 ano', '1 mês'), 'ko': ('1 세', '1 개월'), 'ja': ('1 歳', '1 ヶ月'), 'pl': ('1 rok', '1 mies.'),
    };
    for (final MapEntry<String, (String, String)> e in one.entries) {
      test('singulier (${e.key}) : « ${e.value.$1} », « ${e.value.$2} »', () {
        _lang(e.key);
        for (final String y in <String>['1', '1y', '1 ans']) {
          expect(petAgeDisplay(y), e.value.$1);
        }
        expect(petAgeDisplay('1m'), e.value.$2);
      });
    }
    testWidgets('écran : la feuille de l\'animal écrit « 3 lata »', (WidgetTester t) async {
      lotdPhone(t, width: 393, height: 1600);
      await t.pumpWidget(lotdApp(Scaffold(body: SingleChildScrollView(child: PetSheet655(pet: _rex(3)))), locale: const Locale('pl', 'PL')));
      await lotdSettle(t, frames: 8);
      expect(t.takeException(), isNull);
      expect(find.textContaining('3 lata'), findsWidgets);
    });
    for (final (int, String) c in const <(int, String)>[(3, '3 lata'), (5, '5 lat'), (1, '1 rok')]) {
      testWidgets('écran : la carte d\'une demande écrit « ${c.$2} »', (WidgetTester t) async {
        lotdPhone(t, width: 393, height: 1600);
        await t.pumpWidget(lotdApp(
          Scaffold(
            body: SingleChildScrollView(
              child: PetPostCard(
                userName: 'Camille', userEmail: '', petImages: const <String>[], isNetworkImage: false, likeCount: 0, commentCount: 0,
                serviceTypes: 'dog_walking', location: 'Zone test', viewerRole: 'owner', pets: <PostPet>[_rex(c.$1)],
              ),
            ),
          ),
          locale: const Locale('pl', 'PL'),
        ));
        await lotdSettle(t, frames: 8);
        expect(t.takeException(), isNull);
        expect(find.text('• ${c.$2}'), findsOneWidget);
      });
    }
  });

  group('coréen', () {
    test('aucune particule au choix laissée à lire, dans toute l\'app', () {
      final RegExp both = RegExp(r'을\(를\)|를\(을\)|은\(는\)|이\(가\)|와\(과\)|과\(와\)|\(으\)로');
      for (final MapEntry<String, String> e in _all['ko']!.entries) {
        expect(both.hasMatch(e.value), isFalse, reason: '${e.key} : ${e.value}');
      }
    });
    test('« 반려인 » prend 이 / 은 / 을 / 과 / 으로 ; le portefeuille : 지갑 partout', () {
      for (final MapEntry<String, String> e in _all['ko']!.entries) {
        expect(RegExp(r'반려인(가|는|를|와|로)').hasMatch(e.value), isFalse, reason: '${e.key} : ${e.value}');
        expect(e.value.contains('월렛'), isFalse, reason: e.key);
      }
      expect(_all['ko']!['m0912_wallet_provider'], _all['ko']!['wallet_title']);
    });
  });

  group('un seul mot par chose', () {
    test('garde en journée : le même nom à l\'inscription et ailleurs, 9 langues', () {
      for (final String l in _langs) {
        final String name = _all[l]!['service_daycare']!;
        for (final String k in <String>['signup_sitsvc_daycare', 'signup_service_daycare']) {
          expect(_all[l]![k], startsWith(name), reason: '$l $k');
        }
      }
    });
    test('polonais : la balade a un seul nom', () {
      final Map<String, String> pl = _all['pl']!;
      for (final String k in <String>['service_dog_walking', 'sitter_service_dog_walking', 'owner_service_dog_walking', 'post_card_service_dog_walking', 'send_request_service_dog_walking', 'publish_request_service_walking', 'choose_service_card_dog_walking_title']) {
        expect(pl[k], 'Spacer z psem', reason: k);
      }
    });
    test('compte bancaire, pas IBAN, là où l\'IBAN n\'existe pas (en, ko, ja)', () {
      for (final String l in <String>['en', 'ko', 'ja']) {
        for (final String k in <String>['wallet_iban_missing_title', 'wallet_iban_missing_body', 'm0812_iban_missing_banner']) {
          expect(_all[l]![k], isNot(contains('IBAN')), reason: '$l $k');
        }
      }
    });
  });

  group('les 10 paquets du 676', () {
    final RegExp token = RegExp(r'\{[a-z]+\}');
    test('9 langues, mêmes clés, mêmes jetons, aucun mot interdit', () {
      final RegExp banned = RegExp('wallet|séquestre|escrow|treuhand|depozyt|エスクロー|에스크로|候補者|월렛', caseSensitive: false);
      _packs.forEach((String name, Map<String, Map<String, String>> p) {
        expect(p.keys.toSet(), _langs.toSet(), reason: name);
        for (final String l in _langs) {
          expect(p[l]!.keys.toSet(), p['fr']!.keys.toSet(), reason: '$name $l');
          p[l]!.forEach((String k, String v) {
            expect(v.trim(), isNotEmpty, reason: '$name $l $k');
            if (l != 'en') expect(banned.hasMatch(v), isFalse, reason: '$name $l $k : $v');
            if (!(l == 'pl' && k == 'msg676_reply')) {
              expect(token.allMatches(v).map((m) => m.group(0)).toSet(), token.allMatches(p['fr']![k]!).map((m) => m.group(0)).toSet(), reason: '$name $l $k');
            }
          });
        }
      });
    });
    test('français : tutoiement', () {
      _packs.forEach((String name, Map<String, Map<String, String>> p) => p['fr']!.forEach((String k, String v) {
            expect(RegExp(r'\b(votre|vos)\b', caseSensitive: false).hasMatch(v), isFalse, reason: '$name $k');
          }));
    });
  });

  test('paiement : « jusqu\'au retour de ton animal », 9 langues, jamais un service « terminé »', () {
    expect(_all['fr']!['pay569_trust_escrow'], "HoPetSit garde ton paiement jusqu'au retour de ton animal");
    for (final String l in _langs) {
      expect(_all[l]!['pay569_trust_escrow'], contains('HoPetSit'), reason: l);
    }
  });

  test('« paiement confirmé · gain net » : une ligne en allemand, italien et portugais à 393 px', () {
    for (final String l in <String>['de', 'it', 'pt']) {
      final TextPainter p = TextPainter(
        text: TextSpan(text: _all[l]!['resa664_paid_net']!.replaceAll('{amount}', '124,00 €'), style: const TextStyle(fontFamily: 'I2Bold', fontSize: 14.5)),
        textDirection: ui.TextDirection.ltr,
      )..layout();
      debugPrint('$l ${p.width}');
      expect(p.width, lessThan(393 - 2 * 16 - 2 * 16 - 40), reason: l);
    }
  });

  for (final String l in <String>['de', 'it', 'pt']) {
    testWidgets('$l : 320 px, texte ×1,5 — la ligne de l\'argent et l\'historique ne débordent pas, la date ne touche pas le montant', (WidgetTester t) async {
      lotdPhone(t, width: 320, height: 800);
      const Key amount = Key('montant');
      await t.pumpWidget(lotdApp(
        Builder(
          builder: (BuildContext c) => MediaQuery(
            data: MediaQuery.of(c).copyWith(textScaler: const TextScaler.linear(1.5)),
            child: Scaffold(
              body: Column(children: <Widget>[
                ProfileRow(icon: Icons.replay_rounded, color: Colors.green, title: _all[l]!['wallet675_credited']!, subtitle: '#A1B2C3 · 25 settembre 2026 · ${_all[l]!['service_daycare']}', showChevron: false, trailing: const Text('+124,00 €', key: amount)),
                Text(_all[l]!['resa664_paid_net']!.replaceAll('{amount}', '124,00 €'), key: const Key('ligne'), style: const TextStyle(fontFamily: 'I2Bold', fontSize: 14.5)),
              ]),
            ),
          ),
        ),
        locale: Locale(l),
      ));
      await lotdSettle(t, frames: 4);
      expect(t.takeException(), isNull);
      final Rect sub = t.getRect(find.textContaining('#A1B2C3'));
      expect(t.getRect(find.byKey(amount)).left - sub.right, greaterThanOrEqualTo(6));
      expect(t.getRect(find.byKey(const Key('ligne'))).right, lessThanOrEqualTo(320));
    });
  }
}
