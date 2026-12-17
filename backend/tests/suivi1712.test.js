// 17/12/2026 (BOB) — suivi des réservations du paiement à la fin de la garde (services/suivi1712.js).
const { phaseOf, buildSuivi } = require('../src/services/suivi1712');
const NOW = new Date('2026-12-17T14:00:00Z').getTime();
const H = 3600e3;
const bk = (o) => ({ _id: Math.random().toString(36).slice(2), createdAt: new Date(NOW - 2 * H), pricing: { totalPrice: 192, commission: 32, netPayout: 160, currency: 'EUR' }, ...o });

describe('étape actuelle', () => {
  test('choisi, pas payé → à payer', () => expect(phaseOf(bk({ status: 'accepted', paymentStatus: 'pending' }), NOW)).toBe('to_pay'));
  test('demande pas encore acceptée → hors suivi', () => expect(phaseOf(bk({ status: 'pending', paymentStatus: 'pending' }), NOW)).toBeNull());
  test('payée, garde demain → à venir (cas de Craig)', () => expect(phaseOf(bk({ status: 'paid', paymentStatus: 'paid', startDate: '2026-12-18T16:00:00Z', endDate: '2026-12-20T16:00:00Z' }), NOW)).toBe('upcoming'));
  test('payée, entre le début et la fin → en cours', () => expect(phaseOf(bk({ status: 'paid', paymentStatus: 'paid', startDate: new Date(NOW - H), endDate: new Date(NOW + H) }), NOW)).toBe('in_progress'));
  test('remise confirmée par le code → en cours même avant l\'heure', () => expect(phaseOf(bk({ status: 'paid', paymentStatus: 'paid', startDate: new Date(NOW + H), endDate: new Date(NOW + 9 * H), serviceStartedAt: new Date(NOW - 60000) }), NOW)).toBe('in_progress'));
  test('date de fin passée → terminée', () => expect(phaseOf(bk({ status: 'paid', paymentStatus: 'paid', startDate: new Date(NOW - 9 * H), endDate: new Date(NOW - H) }), NOW)).toBe('done'));
  test('terminée par l\'app → terminée', () => expect(phaseOf(bk({ status: 'completed', paymentStatus: 'paid', startDate: new Date(NOW + H) }), NOW)).toBe('done'));
  test('remboursée / annulée / échec avéré → close', () => {
    expect(phaseOf(bk({ status: 'paid', paymentStatus: 'refunded' }), NOW)).toBe('closed');
    expect(phaseOf(bk({ status: 'cancelled', paymentStatus: 'pending' }), NOW)).toBe('closed');
    expect(phaseOf(bk({ status: 'accepted', paymentStatus: 'failed' }), NOW)).toBe('closed');
  });
});

describe('liste', () => {
  test('source : annonce ou profil ; tests à part ; une réservation = une ligne', () => {
    const r = buildSuivi([
      bk({ status: 'paid', paymentStatus: 'paid', startDate: '2026-12-18T16:00:00Z', endDate: '2026-12-20T16:00:00Z', owner: 'Craig', provider: 'Alex' }),
      bk({ status: 'accepted', paymentStatus: 'pending', postId: 'p1', owner: 'Céline' }),
      bk({ status: 'paid', paymentStatus: 'paid', startDate: new Date(NOW - 9 * H), endDate: new Date(NOW - H), internal: true }),
    ], { now: NOW });
    expect(r.counts).toEqual({ to_pay: 1, upcoming: 1, in_progress: 0, done: 0, closed: 0 });
    expect(r.upcoming[0]).toMatchObject({ source: 'profil', owner: 'Craig', commission: 32, net: 160 });
    expect(r.to_pay[0]).toMatchObject({ source: 'annonce', postId: 'p1' });
    expect(r.excludedTest).toBe(1);
  });
  test('terminées depuis plus de 30 jours : plus affichées', () => {
    const r = buildSuivi([bk({ status: 'completed', paymentStatus: 'paid', startDate: new Date(NOW - 40 * 24 * H), endDate: new Date(NOW - 39 * 24 * H) })], { now: NOW });
    expect(r.counts.done).toBe(0);
  });
});
