// 655 (PAM, audits 13 et 31 de ZOE) — Réservations : toute la garde
// (« 25 → 28 déc. · 4 jours »), pas de créneau pour plusieurs jours, un seul
// statut (« À payer » / « Paiement attendu ») au lieu de « Acceptée ».
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:hopetsit/localization/v565/agreement569_i18n.dart';
import 'package:hopetsit/localization/v565/cand655_i18n.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/views/booking/widgets/booking_ui_kit.dart';
import 'package:hopetsit/views/booking/widgets/booking_when655.dart';
import 'zoe676i_dates.dart';
import 'plain_dates677.dart';

/// 676 (lot I) — garde du 25 au 28 décembre de l'année EN COURS : « 25 → 28 déc. », sans année.
BookingModel _b({bool oneDay = false,
        String status = 'agreed', String pay = 'pending', String slot = '15:00', int? days}) =>
    BookingModel.fromJson(<String, dynamic>{
      'id': 'b1',
      'status': status,
      'paymentStatus': pay,
      'serviceType': 'pet_sitting',
      'petName': 'Rex',
      'date': '${cetteAnnee676i('12-25')}T10:00:00Z',
      if (!oneDay) 'endDate': '${cetteAnnee676i('12-28')}T10:00:00Z',
      'timeSlot': slot,
      if (days != null) 'pricing': <String, dynamic>{'totalDays': days, 'totalPrice': 84, 'currency': 'EUR'},
      'owner': <String, dynamic>{},
      'sitter': <String, dynamic>{'id': 's1', 'name': 'Nora Lambert'},
      'createdAt': '2026-12-05T10:00:00Z',
      'updatedAt': '2026-12-05T10:00:00Z',
    });

void main() {
  setUpAll(() async {
    await initializeDateFormatting('fr');
    Get.testMode = true;
    Get.addTranslations(<String, Map<String, String>>{
      'fr_FR': <String, String>{...agreement569I18n['fr']!, ...cand655I18n['fr']!},
    });
    Get.locale = const Locale('fr', 'FR');
  });

  test('garde de plusieurs jours : toute la garde, pas de créneau', () {
    final b = _b(days: 3);
    expect(bookingMultiDay655(b), isTrue);
    // 667 (Daniel, « 2 jours partout ») — le nombre du SERVEUR, jamais recompté.
    expect(bookingDays655(b), 3);
    expect(slotPlain663(bookingWhen655(b)), '25 → 28 déc. · 3 jours');
    expect(bookingShowsSlot655(b), isFalse);
    expect(bookingDays655(_b()), isNull);
    expect(slotPlain663(bookingWhen655(_b())), '25 → 28 déc.', reason: 'serveur muet : les dates, aucun nombre');
  });

  test('un seul jour : date et créneau comme avant', () {
    final b = _b(oneDay: true);
    expect(bookingMultiDay655(b), isFalse);
    expect(bookingShowsSlot655(b), isTrue);
    expect(slotPlain663(bookingWhen655(b)), isNot(contains('→')));
  });

  test('acceptée non payée : « À payer » (propriétaire) / « Paiement attendu » (prestataire)', () {
    expect(BookingStatusStyle.resolve('agreed', paymentStatus: 'pending', viewer: 'owner').label, 'À payer');
    expect(BookingStatusStyle.resolve('agreed', paymentStatus: 'pending', viewer: 'provider').label, 'Paiement attendu');
    // payée : « Payée », quel que soit le spectateur
    expect(BookingStatusStyle.resolve('agreed', paymentStatus: 'paid', viewer: 'owner').label,
        isNot('À payer'));
    // sans spectateur : comme avant
    expect(BookingStatusStyle.resolve('agreed', paymentStatus: 'pending').label, 'status_agreed_label'.tr);
  });

  test('9 langues : clés de statut présentes', () {
    for (final l in cand655I18n.keys) {
      expect(cand655I18n[l]!['bk655_to_pay'], isNotEmpty, reason: l);
      expect(cand655I18n[l]!['bk655_awaiting_pay'], isNotEmpty, reason: l);
    }
  });
}
