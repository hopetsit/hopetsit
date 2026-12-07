// 655 (audit ZOE n°8 et n°9) — rappel de la réservation sous le montant de la
// page sécurisée, et « Rien n'a été débité » au retour sans payer. 9 langues.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:hopetsit/localization/v565/cand655_i18n.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/pay_recap655.dart';

BookingModel _b({String name = 'Léa Martin', String? end = '2026-12-18'}) => BookingModel.fromJson(<String, dynamic>{
      'id': 'b1',
      'status': 'agreed',
      'paymentStatus': 'pending',
      'serviceType': 'pet_sitting',
      'petName': 'Rex',
      'date': '2026-12-15',
      if (end != null) 'endDate': end,
      'timeSlot': '',
      'totalAmount': 120,
      'owner': <String, dynamic>{},
      'sitter': <String, dynamic>{'id': 's1', 'name': name},
      'createdAt': '2026-12-05T10:00:00Z',
      'updatedAt': '2026-12-05T10:00:00Z',
    });

void main() {
  setUpAll(() async {
    for (final l in cand655I18n.keys) {
      await initializeDateFormatting(l);
    }
    Get.testMode = true;
  });

  test('français : qui · quand · annulation gratuite ; rien débité', () {
    Get.locale = const Locale('fr', 'FR');
    Get.addTranslations(<String, Map<String, String>>{'fr_FR': cand655I18n['fr']!});
    final r = payRecap655(_b(), walker: false);
    expect(r, startsWith('Gardien Léa · 15'));
    expect(r, contains('18'));
    expect(r, endsWith('annulation gratuite 72 h'));
    expect(payRecap655(_b(), walker: true), startsWith('Promeneur Léa'));
    expect(payNothingCharged655(_b()), "Rien n'a été débité. Ta réservation avec Léa t'attend : tu peux payer depuis l'accueil.");
    expect(payNothingCharged655(_b(name: '')), "Rien n'a été débité. Tu peux payer depuis l'accueil.");
    expect(payRecap655(_b(name: ''), walker: false), isNot(startsWith('Gardien')));
  });

  test('9 langues : prénom gardé, jamais une clé brute', () {
    for (final l in cand655I18n.keys) {
      Get.locale = Locale(l);
      Get.addTranslations(<String, Map<String, String>>{l: cand655I18n[l]!});
      final r = payRecap655(_b(), walker: false);
      expect(r, contains('Léa'), reason: l);
      expect(r, isNot(contains('cand655_')), reason: l);
      expect(payNothingCharged655(_b()), allOf(contains('Léa'), isNot(contains('cand655_'))), reason: l);
    }
  });

  test('échec de la page de paiement : « rien n\'a été débité » dans les 9 langues', () {
    for (final l in cand655I18n.keys) {
      expect(cand655I18n[l]!['cand655_pay_failed'], isNotNull, reason: l);
      expect(cand655I18n[l]!['cand655_pay_failed']!.length, greaterThan(20), reason: l);
    }
    expect(cand655I18n['fr']!['cand655_pay_failed'], contains("rien n'a été débité"));
  });
}
