// 655 — échéance « À payer avant le … » (payLater2211View de /bookings/my et /bookings/:id).
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/localization/v565/pay655_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/widgets/pay_due655.dart';

import 'lotd_harness.dart';

void main() {
  setUpAll(() async {
    Get.testMode = true;
    await initializeDateFormatting('fr_FR');
    await initializeDateFormatting('fr');
  });

  test('9 langues, {date} gardé, paquet branché', () {
    expect(pay655I18n.keys.toSet(), {'fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja'});
    for (final l in pay655I18n.keys) {
      expect(pay655I18n[l]!['pay655_due'], contains('{date}'));
      expect(v565For(l)['pay655_due'], pay655I18n[l]!['pay655_due']);
      // 655 (lot 5) — côté gardien / promeneur.
      expect(pay655I18n[l]!['pay655_due_provider'], contains('{date}'));
      expect(v565For(l)['pay655_due_provider'], pay655I18n[l]!['pay655_due_provider']);
    }
  });

  test('BookingModel lit payLater2211View ; texte seulement « waiting » avec échéance', () {
    final b = BookingModel.fromJson(<String, dynamic>{
      'id': 'b1', 'status': 'agreed',
      'payLater2211View': {'enabled': true, 'canReserve': false, 'status': 'waiting', 'deadline': '2026-12-07T18:39:00.000Z'},
    });
    expect(b.payLater!.status, 'waiting');
    expect(b.payLater!.deadline, DateTime.parse('2026-12-07T18:39:00.000Z'));
    Get.locale = const Locale('fr', 'FR');
    expect(payDueText655(b.payLater, locale: 'fr'), isNotEmpty);
    expect(payDueText655(const PayLater2211View(status: 'paid')), '');
    expect(payDueText655(const PayLater2211View(status: 'waiting')), '');
    expect(payDueText655(null), '');
    expect(BookingModel.fromJson(<String, dynamic>{'id': 'b2'}).payLater, isNull);
  });

  group('widget', () {
    setUp(() async => lotdSetUp(role: 'owner'));
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });
  testWidgets('affiché en français : « À payer avant le lun. 7 déc. … »', (t) async {
    Get.locale = const Locale('fr', 'FR');
    final v = PayLater2211View(status: 'waiting', deadline: DateTime(2026, 12, 7, 19, 39));
    await t.pumpWidget(lotdApp(Scaffold(body: PayDue655(payLater: v))));
    await lotdSettle(t);
    expect(find.text('À payer avant le lun. 7 déc. à 19 h 39'), findsOneWidget);
  });
  testWidgets('côté gardien : « Paiement attendu avant le … », rien quand payé', (t) async {
    Get.locale = const Locale('fr', 'FR');
    final v = PayLater2211View(status: 'waiting', deadline: DateTime(2026, 12, 7, 19, 39));
    await t.pumpWidget(lotdApp(Scaffold(body: PayDue655(payLater: v, provider: true))));
    await lotdSettle(t);
    expect(find.text('Paiement attendu avant le lun. 7 déc. à 19 h 39'), findsOneWidget);
    expect(find.textContaining('À payer'), findsNothing);
    await t.pumpWidget(lotdApp(const Scaffold(
        body: PayDue655(payLater: PayLater2211View(status: 'paid'), provider: true))));
    await lotdSettle(t);
    expect(find.byKey(const Key('pay655_due')), findsNothing);
  });
  });
}
