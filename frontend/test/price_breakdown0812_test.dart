import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/views/payment/airwallex_payment_screen.dart';

void main() {
  BookingPricing p(Map<String, dynamic> j) => BookingPricing.fromJson(j);

  test('essai du 08/12 : 15 € + 3 € = 18 €, 20 %', () {
    final b = priceBreakdown0812(
        p({'basePrice': 15, 'commission': 3, 'totalPrice': 18, 'currency': 'EUR'}), 18);
    expect(b, isNotNull);
    expect(b!.base, 15);
    expect(b.fee, 3);
    expect(b.pct, 20);
  });
  test('somme incohérente avec le total demandé → aucun détail affiché', () {
    expect(priceBreakdown0812(p({'basePrice': 15, 'commission': 3}), 5), isNull);
  });
  test('montant manquant → aucun détail', () {
    expect(priceBreakdown0812(p({'totalPrice': 18}), 18), isNull);
    expect(priceBreakdown0812(null, 18), isNull);
  });
}
