'use strict';
/** 666 — moyen de paiement réellement utilisé (Google Pay, Apple Pay, carte), lu sur l'intention Airwallex. */
const { payMethod666, claimPaidSave661 } = require('../src/utils/paymentClaim661');
const Booking = require('../src/models/Booking');

describe('666 — moyen de paiement', () => {
  test.each([
    [{ latest_payment_attempt: { payment_method: { type: 'googlepay' } } }, 'googlepay'],
    [{ latest_payment_attempt: { payment_method: { type: 'applepay' } } }, 'applepay'],
    [{ latest_payment_attempt: { payment_method: { type: 'card', card: { last4: '4242' } } } }, 'card'],
    [{ latest_payment_attempt: {} }, ''],
    [{}, ''],
    [null, ''],
  ])('%j → %s', (pi, want) => expect(payMethod666(pi)).toBe(want));

  test('la prise de paiement garde le moyen, et aucune donnée de carte', async () => {
    const b = new Booking({});
    b.save = jest.fn().mockResolvedValue(b);
    await claimPaidSave661(b, { source: 'confirm', intentId: 'int_1', pi: { latest_payment_attempt: { payment_method: { type: 'googlepay', card: { last4: '4242' } } } } });
    const t = b.toObject().paidClaim661;
    expect(t).toMatchObject({ source: 'confirm', intentId: 'int_1', method: 'googlepay' });
    expect(JSON.stringify(t)).not.toContain('4242');
  });
});
