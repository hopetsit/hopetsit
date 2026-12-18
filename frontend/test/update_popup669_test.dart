// 669 — Daniel, 18/12 : « le message qui pop up et qui envoie à la boutique ».
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/localization/app_translations.dart';

void main() {
  test('Android : la fenêtre de l\'app, jamais la mise à jour souple de Google', () {
    final String s = File('lib/services/app_update_service.dart').readAsStringSync();
    expect(s, isNot(contains('startFlexibleUpdate(')));
    expect(s, contains('performImmediateUpdate(')); // version trop vieille : toujours obligatoire
    final String after = s.substring(s.indexOf('case AndroidUpdateStep657.startFlexible:'));
    expect(after.substring(0, after.indexOf('case AndroidUpdateStep657.storeSheet:')), contains('break;'));
    expect(after, contains('await _showSheet('));
    expect(s, contains('launchUrl(u, mode: LaunchMode.externalApplication)'));
  });

  test('titre, texte et bouton présents dans les 9 langues', () {
    final Map<String, Map<String, String>> k = AppTranslations().keys;
    expect(k.length, greaterThanOrEqualTo(9));
    for (final MapEntry<String, Map<String, String>> l in k.entries) {
      for (final String key in <String>['update_available_title', 'update_available_body', 'update_btn_store']) {
        expect(l.value[key] ?? '', isNotEmpty, reason: '${l.key} $key');
      }
    }
  });
}
