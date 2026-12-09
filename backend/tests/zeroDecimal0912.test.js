'use strict';
// 09/12 — Daniel : « vérifie que les cartes des owners US, Corée, Japon, UK sont acceptées ».
// KRW et JPY n'ont pas de centimes : Airwallex refuse 1798.8 JPY. Tout montant y est entier.
const { roundMajor, isZeroDecimal } = require('../src/utils/currency');
const { calculateTotalWithAddOns } = require('../src/utils/pricing');
const { bookingChargeCents0912, intentMatchesCharge0912 } = require('../src/utils/intentReuse0912');

describe('devises sans centimes (KRW, JPY)', () => {
  test('roundMajor', () => {
    expect(roundMajor(1798.8, 'JPY')).toBe(1799);
    expect(roundMajor(39999.6, 'krw')).toBe(40000);
    expect(roundMajor(14.375, 'GBP')).toBe(14.38);
    expect(roundMajor(30, 'USD')).toBe(30);
    expect(isZeroDecimal('JPY')).toBe(true);
    expect(isZeroDecimal('EUR')).toBe(false);
  });

  test.each([
    [1499, 'JPY', 0.2], [2999, 'JPY', 0.15], [33333, 'KRW', 0.2], [80000, 'KRW', 0.15],
  ])('total entier pour %p %s (taux %p)', (base, cur, rate) => {
    const p = calculateTotalWithAddOns(base, [], cur, rate);
    expect(Number.isInteger(p.totalPrice)).toBe(true);
    expect(Number.isInteger(p.commission)).toBe(true);
    expect(p.totalPrice).toBe(p.netPayout + p.commission);
    expect(p.netPayout).toBe(base);
  });

  test.each([[25, 'USD'], [12.5, 'GBP'], [20, 'CHF'], [5, 'EUR']])('%p %s : centimes inchangés', (base, cur) => {
    const p = calculateTotalWithAddOns(base, [], cur, 0.2);
    expect(p.totalPrice).toBeCloseTo(base * 1.2, 2);
  });

  test('ancienne réservation à 1798.8 JPY : débit 1799 et intention Airwallex reconnue', () => {
    const b = { pricing: { totalPrice: 1798.8, currency: 'JPY' } };
    const cents = bookingChargeCents0912(b);
    expect(cents).toBe(179900);
    expect(intentMatchesCharge0912({ amount: 1799, currency: 'JPY' }, { amountInCents: cents, currency: 'JPY' }).ok).toBe(true);
  });
});
