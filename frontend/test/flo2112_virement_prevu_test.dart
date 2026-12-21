// 21/12/2026 (FLO) — retrait qui attend le règlement Airwallex : « Virement prévu vers le 26 déc. » au lieu d'un échec.
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/localization/v565/money0812_i18n.dart';
import 'package:hopetsit/views/payment/money0812.dart';

void main() {
  Map<String, dynamic> tx(Map<String, dynamic> extra) => {
        'id': 'x',
        'type': 'debit_withdrawal',
        'status': 'pending',
        'amount': 160,
        'currency': 'EUR',
        ...extra,
      };

  test('attend le règlement → date prévue', () {
    final d = plannedTransferAt2112(tx({'issue': 'awaiting_settlement', 'expectedAt': '2026-12-26T21:12:28.000Z'}));
    expect(d, isNotNull);
    expect(d!.toUtc(), DateTime.utc(2026, 12, 26, 21, 12, 28));
  });

  test('pas de date pour un retrait viré, une cause IBAN ou sans date', () {
    expect(plannedTransferAt2112(tx({'status': 'completed', 'issue': 'awaiting_settlement', 'expectedAt': '2026-12-26T00:00:00Z'})), isNull);
    expect(plannedTransferAt2112(tx({'issue': 'iban_missing', 'expectedAt': '2026-12-26T00:00:00Z'})), isNull);
    expect(plannedTransferAt2112(tx({'issue': 'awaiting_settlement'})), isNull);
    expect(plannedTransferAt2112(tx({'type': 'credit_booking', 'issue': 'awaiting_settlement', 'expectedAt': '2026-12-26T00:00:00Z'})), isNull);
  });

  test('libellés présents dans les 9 langues, avec {date}', () {
    for (final lang in const ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
      final m = money0812I18n[lang]!;
      expect(m['m2112_w_planned'], contains('{date}'), reason: lang);
      expect((m['m2112_w_planned_why'] ?? '').isNotEmpty, isTrue, reason: lang);
    }
  });
}
