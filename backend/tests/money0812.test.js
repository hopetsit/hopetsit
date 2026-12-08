/**
 * 08/12 (lot B) — prix, débit et versement lisibles (LECTURE seule).
 *
 * Aucun réseau, aucune base : modèles simulés. Chaque test décrit ce qu'il
 * empêche de revenir.
 */
process.env.NODE_ENV = 'test';

const {
  buildPriceSummary0812,
  withdrawalIssue0812,
  walletTransactionView0812,
} = require('../src/utils/money0812');
const { makePriceSummaryHandler0812 } = require('../src/controllers/money0812Controller');

const OWNER = 'a'.repeat(24);
const WALKER = 'b'.repeat(24);
const STRANGER = 'c'.repeat(24);
const BOOKING = 'd'.repeat(24);
const POST = 'e'.repeat(24);

// Essai réel du 08/12 : budget 5 €, promeneur à 15 €, 20 % de frais → 18 € payés.
const essaiBooking = () => ({
  _id: BOOKING,
  ownerId: OWNER,
  walkerId: WALKER,
  sitterId: null,
  status: 'paid',
  paymentStatus: 'paid',
  paidAt: new Date('2026-12-08T18:41:00Z'),
  payoutStatus: 'scheduled',
  pricing: { basePrice: 15, totalPrice: 18, commission: 3, netPayout: 15, commissionRate: 0.2, currency: 'EUR', addOnsTotal: 0 },
});

const chain = (v) => ({ select: () => chain(v), lean: async () => v });

const res = () => {
  const r = { code: 200, body: null };
  r.status = (c) => { r.code = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
};

const handlerWith = ({ booking = essaiBooking(), app = { postId: POST }, post = { budget: 5, budgetCurrency: 'EUR' } } = {}) =>
  makePriceSummaryHandler0812({
    Booking: { findById: () => chain(booking) },
    Application: { findOne: () => chain(app) },
    Post: { findById: () => chain(post) },
  });

describe('buildPriceSummary0812 — le cas 5 € / 18 €', () => {
  test('budget 5 € indicatif, prix convenu 15 €, frais 3 € (20 %), total 18 €', () => {
    const s = buildPriceSummary0812(essaiBooking(), { budget: 5, budgetCurrency: 'EUR' });
    expect(s.budget).toBe(5);
    expect(s.agreed).toBe(15);
    expect(s.commission).toBe(3);
    expect(s.commissionPct).toBe(20); // 20 % du prix convenu, pas du total
    expect(s.total).toBe(18);
    expect(s.netPayout).toBe(15);
    expect(s.consistent).toBe(true);
    expect(s.budgetGap).toBe(10); // 15 − 5 : l'écart vient du prix du promeneur, pas d'une erreur
  });

  test('sans budget dans la demande : aucun budget inventé', () => {
    const s = buildPriceSummary0812(essaiBooking(), null);
    expect(s.budget).toBeNull();
    expect(s.budgetGap).toBeNull();
  });

  test('budget dans une autre devise : pas d’écart calculé (aucune conversion inventée)', () => {
    const s = buildPriceSummary0812(essaiBooking(), { budget: 5, budgetCurrency: 'USD' });
    expect(s.budget).toBe(5);
    expect(s.budgetCurrency).toBe('USD');
    expect(s.budgetGap).toBeNull();
  });

  test('prestataire Top (15 %) : 10 € → 1,50 € de frais, 11,50 € au total', () => {
    const b = essaiBooking();
    b.pricing = { totalPrice: 11.5, commission: 1.5, netPayout: 10, commissionRate: 0.15, currency: 'EUR' };
    const s = buildPriceSummary0812(b, null);
    expect(s.agreed).toBe(10);
    expect(s.commissionPct).toBe(15);
    expect(s.consistent).toBe(true);
  });

  test('ancienne réservation (net = 80 % du total) : signalée non cohérente, jamais réécrite', () => {
    const b = essaiBooking();
    b.pricing = { totalPrice: 20, commission: 4, netPayout: 16, currency: 'EUR' };
    expect(buildPriceSummary0812(b, null).consistent).toBe(true);
    b.pricing = { totalPrice: 20, commission: 4, netPayout: 15, currency: 'EUR' };
    expect(buildPriceSummary0812(b, null).consistent).toBe(false);
  });

  test('remboursement refusé (paymentStatus = refund) exposé tel quel', () => {
    const b = essaiBooking();
    b.paymentStatus = 'refund';
    expect(buildPriceSummary0812(b, null).refundPending).toBe(true);
  });
});

describe('GET /bookings/:id/price-summary', () => {
  test('le propriétaire lit le résumé avec le budget de sa demande', async () => {
    const r = res();
    await handlerWith()({ user: { id: OWNER }, params: { id: BOOKING } }, r);
    expect(r.code).toBe(200);
    expect(r.body.viewer).toBe('owner');
    expect(r.body.total).toBe(18);
    expect(r.body.budget).toBe(5);
  });

  test('le promeneur de la réservation y a accès aussi', async () => {
    const r = res();
    await handlerWith()({ user: { id: WALKER }, params: { id: BOOKING } }, r);
    expect(r.code).toBe(200);
    expect(r.body.viewer).toBe('provider');
  });

  test('un compte tiers est refusé (403)', async () => {
    const r = res();
    await handlerWith()({ user: { id: STRANGER }, params: { id: BOOKING } }, r);
    expect(r.code).toBe(403);
  });

  test('réservation inconnue → 404 ; identifiant invalide → 400 ; sans session → 401', async () => {
    let r = res();
    await handlerWith({ booking: null })({ user: { id: OWNER }, params: { id: BOOKING } }, r);
    expect(r.code).toBe(404);
    r = res();
    await handlerWith()({ user: { id: OWNER }, params: { id: 'abc' } }, r);
    expect(r.code).toBe(400);
    r = res();
    await handlerWith()({ params: { id: BOOKING } }, r);
    expect(r.code).toBe(401);
  });

  test('candidature introuvable : le résumé part quand même, sans budget', async () => {
    const r = res();
    await handlerWith({ app: null })({ user: { id: OWNER }, params: { id: BOOKING } }, r);
    expect(r.code).toBe(200);
    expect(r.body.budget).toBeNull();
    expect(r.body.agreed).toBe(15);
  });

  test('lecture du budget en panne : le résumé part quand même', async () => {
    const r = res();
    const h = makePriceSummaryHandler0812({
      Booking: { findById: () => chain(essaiBooking()) },
      Application: { findOne: () => { throw new Error('db down'); } },
      Post: { findById: () => chain(null) },
    });
    await h({ user: { id: OWNER }, params: { id: BOOKING } }, r);
    expect(r.code).toBe(200);
    expect(r.body.budget).toBeNull();
  });
});

describe('retraits : cause lisible, jamais la raison interne', () => {
  test('textes réels de walletService → codes', () => {
    expect(withdrawalIssue0812('[2026-12-08 10:00] IBAN non configuré par le prestataire — retrait en attente.')).toBe('iban_missing');
    expect(withdrawalIssue0812('[x] Titulaire IBAN manquant — le prestataire doit re-sauvegarder son IBAN.')).toBe('iban_missing');
    expect(withdrawalIssue0812('[x] IBAN illisible (déchiffrement) — le prestataire doit re-sauvegarder son IBAN.')).toBe('iban_missing');
    expect(withdrawalIssue0812('[x] IBAN non vérifié — retrait en attente de vérification.')).toBe('iban_unverified');
    expect(withdrawalIssue0812('[x] Virement rejeté par la banque (Airwallex : FAILED).')).toBe('bank_rejected');
    expect(withdrawalIssue0812('[x] Création bénéficiaire Airwallex : timeout')).toBeNull();
    expect(withdrawalIssue0812('')).toBeNull();
  });

  test('vue d’une transaction : mêmes champs qu’avant + reference + issue, sans failureReason', () => {
    const v = walletTransactionView0812({
      _id: 'tx1', type: 'debit_withdrawal', amount: 20, currency: 'EUR', status: 'pending', balanceAfter: 0,
      bookingId: null, withdrawalMethod: 'iban', referenceId: 'po_123', failureReason: '[x] IBAN non configuré par le prestataire',
      createdAt: 'c', completedAt: null, meta: {},
    });
    expect(v).toMatchObject({ id: 'tx1', type: 'debit_withdrawal', amount: 20, status: 'pending', withdrawalMethod: 'iban', reference: 'po_123', issue: 'iban_missing' });
    expect(v).not.toHaveProperty('failureReason');
    const credit = walletTransactionView0812({ _id: 'tx2', type: 'credit_booking', amount: 15, status: 'completed', bookingId: { _id: BOOKING, serviceType: 'dog_walking' }, referenceId: 'x' });
    expect(credit.reference).toBe('');
    expect(credit.issue).toBeNull();
    expect(credit.serviceType).toBe('dog_walking');
  });
});
