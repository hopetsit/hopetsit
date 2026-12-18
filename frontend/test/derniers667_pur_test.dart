// 667 (essai iPhone) — petits défauts : heure « maintenant » arrondie au pas
// de 5 min, « déc.. », accords « sélectionnée(s) », pas de « wallet » en clair.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/views/chat_shared/chat_change667.dart' show oneDot667;
import 'package:hopetsit/widgets/time_sheet667.dart' show ceilToStep667;

void main() {
  test('ceilToStep667 : 3 h 02 → 3 h 05, déjà rond inchangé, jamais le lendemain', () {
    expect(ceilToStep667(const TimeOfDay(hour: 3, minute: 2)), const TimeOfDay(hour: 3, minute: 5));
    expect(ceilToStep667(const TimeOfDay(hour: 9, minute: 58)), const TimeOfDay(hour: 10, minute: 0));
    expect(ceilToStep667(const TimeOfDay(hour: 9, minute: 15)), const TimeOfDay(hour: 9, minute: 15));
    expect(ceilToStep667(const TimeOfDay(hour: 23, minute: 58)), const TimeOfDay(hour: 23, minute: 55));
  });

  test('oneDot667 : « 26 → 28 déc.. » → un seul point, « ... » intact', () {
    expect(oneDot667("J'ai changé mes dates : 26 → 28 déc.. Ça te convient ?"),
        "J'ai changé mes dates : 26 → 28 déc. Ça te convient ?");
    expect(oneDot667('26 → 28 déc.. Nouveau total : 126 €.'), '26 → 28 déc. Nouveau total : 126 €.');
    expect(oneDot667('Attends...'), 'Attends...');
  });

  test('accords et mots : 9 langues', () {
    final k = AppTranslations().keys;
    expect(k['fr_FR']!['notif599_selected_one']!.replaceAll('@n', '1'), '1 sélectionnée');
    expect(k['fr_FR']!['notif599_selected_n']!.replaceAll('@n', '2'), '2 sélectionnées');
    expect(k['fr_FR']!['publish_request_selected_pets_one']!.replaceAll('@count', '1'), '1 sélectionné');
    for (final l in k.keys) {
      expect(k[l]!['notif599_selected_one'], isNotNull, reason: l);
      expect(k[l]!['publish_request_selected_pets_one'], isNotNull, reason: l);
      expect(k[l]!['wallet_held_funds_info'], contains('48'), reason: l);
    }
    expect(k['en_US']!['wallet_held_funds_info'], contains('48 hours'));
    expect(k['es_ES']!['m0912_wallet_provider'], 'Mi monedero');
    for (final l in <String>['es_ES', 'it_IT', 'pt_PT', 'de_DE', 'pl_PL']) {
      for (final e in k[l]!.entries) {
        expect(RegExp(r'\bwallet', caseSensitive: false).hasMatch(e.value), isFalse, reason: '$l ${e.key}');
      }
    }
    // Ligne du total : symbole de la devise, « frais de service », espace avant %.
    expect(k['fr_FR']!['send_request_breakdown_days_many'], '@days jours × @rate/j + @commission de frais de service (@percent %)');
    expect(k['fr_FR']!['send_request_breakdown_days_many'], isNot(contains('@currency')));
  });
}
