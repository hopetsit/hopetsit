import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/utils/owner_price661.dart';

void main() {
  test('5 € → frais 1 €, total 6 € (cas de Daniel : plus jamais 18 €)', () {
    final p = OwnerPrice661.of(5, 'EUR')!;
    expect(p.price, 5);
    expect(p.fee, 1);
    expect(p.total, 6);
  });
  test('60 € → 12 € + 72 € ; 6,67 € → 1,33 € + 8,00 €', () {
    expect(OwnerPrice661.of(60, 'USD')!.total, 72);
    final p = OwnerPrice661.of(6.67, 'EUR')!;
    expect(p.fee, 1.33);
    expect(p.total, 8);
  });
  test('won et yen sans centimes', () {
    final p = OwnerPrice661.of(10005, 'KRW')!;
    expect(p.fee, 2001);
    expect(p.total, 12006);
  });
  test('vide, zéro, négatif → null', () {
    expect(OwnerPrice661.of(null, 'EUR'), isNull);
    expect(OwnerPrice661.of(0, 'EUR'), isNull);
    expect(OwnerPrice661.of(-3, 'EUR'), isNull);
  });
}
