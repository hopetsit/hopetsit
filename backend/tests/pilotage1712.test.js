// 17/12/2026 (BOB) — chiffres du tableau de bord V6 (services/pilotage1712.js).
const P = require('../src/services/pilotage1712');

describe('bornes à l\'heure de Paris', () => {
  test('aujourd\'hui = minuit Paris → minuit Paris (hiver, UTC+1)', () => {
    const b = P.periodBounds('today', new Date('2026-12-17T10:53:00Z'));
    expect(b.from.toISOString()).toBe('2026-12-16T23:00:00.000Z');
    expect(b.to.toISOString()).toBe('2026-12-17T23:00:00.000Z');
  });
  test('à 23 h 30 UTC on est déjà le lendemain à Paris', () => {
    const b = P.periodBounds('today', new Date('2026-12-17T23:30:00Z'));
    expect(b.fromDay).toBe('2026-12-18');
  });
  test('hier = la journée entière', () => {
    const b = P.periodBounds('yesterday', new Date('2026-12-17T10:53:00Z'));
    expect(b.fromDay).toBe('2026-12-16'); expect(b.toDay).toBe('2026-12-16');
    expect(b.to.getTime() - b.from.getTime()).toBe(24 * 3600e3);
  });
  test('changement d\'heure : le 29/03/2026 dure 23 h, le 25/10/2026 dure 25 h', () => {
    const m = P.periodBounds('custom', new Date(), '2026-03-29', '2026-03-29');
    expect(m.to - m.from).toBe(23 * 3600e3);
    const o = P.periodBounds('custom', new Date(), '2026-10-25', '2026-10-25');
    expect(o.to - o.from).toBe(25 * 3600e3);
  });
  test('7 jours et mois', () => {
    const now = new Date('2026-12-17T10:00:00Z');
    expect(P.periodBounds('7d', now).fromDay).toBe('2026-12-11');
    expect(P.periodBounds('month', now).fromDay).toBe('2026-12-01');
  });
  test('période libre invalide → aujourd\'hui', () => {
    expect(P.periodBounds('custom', new Date('2026-12-17T10:00:00Z'), 'x', 'y').key).toBe('today');
  });
});

describe('revenus de la période', () => {
  const b = P.periodBounds('today', new Date('2026-12-17T10:53:00Z'));
  const shop = (o) => ({ purchasedAt: '2026-12-17T02:32:00Z', channel: 'apple', gross: 59.99, storeFee: 9, currency: 'EUR', product: 'pawpremium', shopProduct: 'pawpremium', paymentId: 'tx1', userEmail: 'a@b.fr', ...o });
  test('cas du 17/12 : 59,99 boutique + 3 vérification = 62,99, 2 paiements', () => {
    const r = P.buildPilotage({
      from: b.from, to: b.to,
      purchases: [shop(), shop({ paymentId: 'int_k', channel: 'airwallex', product: 'kyc', shopProduct: 'kyc', gross: 3, storeFee: 0, purchasedAt: '2026-12-17T03:26:00Z' })],
      bookings: [{ _id: 'b1', paidAt: '2026-12-16T21:12:00Z', paymentStatus: 'paid', pricing: { commission: 32, totalPrice: 192, currency: 'EUR' } }],
    });
    expect(r.total.byCurrency.EUR).toMatchObject({ gross: 62.99, count: 2 });
    expect(r.shop.byCurrency.EUR).toMatchObject({ gross: 59.99, fee: 9, feeUnknown: 0 });
    expect(r.kyc.byCurrency.EUR).toMatchObject({ gross: 3, feeUnknown: 1 });   // frais carte inconnus
    expect(r.commissions.lines).toHaveLength(0);                                // la vente du 16 reste au 16
  });
  test('la commission enregistrée est lue telle quelle, jamais un % du total', () => {
    const r = P.buildPilotage({ from: b.from, to: b.to, purchases: [],
      bookings: [{ _id: 'b', paidAt: '2026-12-17T09:00:00Z', paymentStatus: 'paid', pricing: { commission: 32, totalPrice: 192, currency: 'EUR' } }] });
    expect(r.commissions.byCurrency.EUR.gross).toBe(32);
    expect(r.commissions.byCurrency.EUR.feeUnknown).toBe(1);
  });
  test('exclus : test, cadeau, Sandbox, remboursé ; doublon compté une fois', () => {
    const r = P.buildPilotage({
      from: b.from, to: b.to, isInternal: (e) => /\+test/.test(e),
      purchases: [shop(), shop(), shop({ paymentId: 't', userEmail: 'x+test@y.fr' }), shop({ paymentId: 'g', channel: 'promo' }),
        shop({ paymentId: 's', excluded: true }), shop({ paymentId: 'r', refunded: true })],
      bookings: [
        { _id: 'i', paidAt: '2026-12-17T09:00:00Z', paymentStatus: 'paid', internal: true, pricing: { commission: 5, currency: 'EUR' } },
        { _id: 'r', paidAt: '2026-12-17T09:00:00Z', paymentStatus: 'refunded', pricing: { commission: 5, currency: 'EUR' } },
      ],
    });
    expect(r.shop.byCurrency.EUR.count).toBe(1);
    expect(r.shop.excluded).toEqual({ test: 1, gift: 1, refunded: 1, sandbox: 1 });
    expect(r.commissions.excluded).toEqual({ test: 1, refunded: 1 });
  });
  test('devises séparées, sans conversion', () => {
    const r = P.buildPilotage({ from: b.from, to: b.to, purchases: [],
      bookings: [
        { _id: '1', paidAt: '2026-12-17T09:00:00Z', paymentStatus: 'paid', pricing: { commission: 32, currency: 'EUR' } },
        { _id: '2', paidAt: '2026-12-17T09:30:00Z', paymentStatus: 'paid', pricing: { commission: 10, currency: 'USD' } },
      ] });
    expect(Object.keys(r.total.byCurrency).sort()).toEqual(['EUR', 'USD']);
    expect(r.total.byCurrency.USD.gross).toBe(10);
  });
  test('période vide = zéro ligne (et pas d\'erreur)', () => {
    const r = P.buildPilotage({ from: b.from, to: b.to });
    expect(r.total.byCurrency).toEqual({});
  });
});
