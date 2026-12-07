// ZOE 655 (06/12) — « merci ! » ne se coupe plus avant le « ! ».
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter/widgets.dart';
import 'package:get/get.dart';
import 'package:hopetsit/localization/v565/lot10_i18n.dart';
import 'package:hopetsit/utils/nbsp655.dart';

void main() {
  test('espace insécable devant ! ? : ; » et après «', () {
    expect(nbsp655('merci !'), 'merci !');
    expect(nbsp655('Tu viens ? Oui : demain ; ok'), 'Tu viens ? Oui : demain ; ok');
    expect(nbsp655('« Rex »'), '« Rex »');
    expect(nbsp655('merci  !'), 'merci !');
  });
  test('rien d\'autre ne change', () {
    expect(nbsp655('Hello! 10:30 https://x.y'), 'Hello! 10:30 https://x.y');
    expect(nbsp655(''), '');
  });
  test('discussion : [MASQUÉ] dit dans la langue, jamais entre crochets', () {
    Get.addTranslations(<String, Map<String, String>>{
      'fr_FR': lot10I18n['fr']!,
      'de_DE': lot10I18n['de']!,
    });
    Get.locale = const Locale('fr', 'FR');
    final fr = chatBodyText655('Appelle-moi au [MASQUÉ] ou [MASQUÉ], merci !');
    expect(fr, isNot(contains('[MASQUÉ]')));
    expect(fr, contains(lot10I18n['fr']!['lot10_masked']!));
    expect(fr, endsWith('merci\u00A0!'));
    Get.locale = const Locale('de', 'DE');
    expect(chatBodyText655('Tel [MASQUÉ]'), 'Tel ${lot10I18n['de']!['lot10_masked']}');
  });
  test('ZOE 655 — « Libellé : » selon la langue (fiche animal)', () {
    expect(labelColon655('Traitements en cours', 'fr'), 'Traitements en cours\u00A0: ');
    expect(labelColon655('現在の治療', 'ja'), '現在の治療：');
    expect(labelColon655('Medikamente', 'de'), 'Medikamente: ');
    expect(labelColon655('현재 치료', 'ko'), '현재 치료: ');
    expect(labelColon655('Treatments', null), 'Treatments: ');
  });
}
