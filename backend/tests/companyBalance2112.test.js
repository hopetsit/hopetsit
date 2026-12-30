// 21/12/2026 (FLO, Daniel) — « Retirer mes bénéfices société » : 3 montants justes par devise, sources séparées,
// jamais au-delà de « disponible Airwallex − dû aux prestataires ». Faux Airwallex (hôte .invalid), base en mémoire.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.AIRWALLEX_CLIENT_ID = 'fake-client-id-for-tests';
process.env.AIRWALLEX_API_KEY = 'fake-api-key-for-tests';
process.env.AIRWALLEX_BASE_URL = 'https://airwallex.test.invalid';
process.env.COMPANY_AIRWALLEX_BENEFICIARY_ID = 'ben_company_test_1';
process.env.COMPANY_SWEEP_ONLY_PROFIT_3012 = 'off'; // 30/12 — ces essais portent sur l'ANCIEN chemin (bénéficiaire), fermé par défaut depuis
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
delete process.env.AIRWALLEX_SETTLEMENT_DAYS;

jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, res, next) => {
    const id = req.headers['x-test-user'];
    if (!id) return res.status(401).json({ error: 'auth' });
    req.user = { id, role: req.headers['x-test-role'] || 'owner' };
    return next();
  },
  requireRole: (...roles) => (req, res, next) => (roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'forbidden' })),
  requireVerifiedEmail: (req, res, next) => next(),
  attachUserFromToken: (req, res, next) => next(),
  attachOwnerFromToken: (req, res, next) => next(),
  optionalAuth: (req, res, next) => next(),
}));
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => ({ ok: true })) }));

const { computeCompanyBalance, shopSourceOf } = require('../src/services/companyBalance2112');

const DAY = 86400000;
const NOW = new Date('2026-12-21T03:00:00Z');
const ago = (d) => new Date(NOW.getTime() - d * DAY);
const eur = (r) => r.currencies.find((c) => c.currency === 'EUR');

describe('calcul pur des 3 montants', () => {
  // Situation du 21/12 : 34,12 € disponibles ; Alex 160 € (payé le 16/12, pas réglé) ; bénéfices réglés anciens.
  const base = () => ({
    now: NOW,
    delayDays: 10,
    available: { EUR: 34.12 },
    earnings: [
      { source: 'commissions', amount: 32, currency: 'EUR', paidAt: new Date('2026-12-16T21:12:28Z') }, // Alex, pas réglé
      { source: 'commissions', amount: 20, currency: 'EUR', paidAt: ago(30) },
      { source: 'shop', amount: 30, currency: 'EUR', paidAt: ago(40) },
      { source: 'identity', amount: 3, currency: 'EUR', paidAt: ago(2) },
      { source: 'identity', amount: 6, currency: 'EUR', paidAt: ago(50) },
    ],
    stores: [{ amount: 19.99, currency: 'EUR' }],
    swept: [{ amount: 40, currency: 'EUR' }],
    wallets: [{ balance: 10, currency: 'EUR' }],
    pendingWithdrawals: [{ amount: 160, currency: 'EUR', settled: false, settleAt: new Date('2026-12-26T21:12:28Z') }],
    unreleased: [{ net: 15, currency: 'EUR', paidAt: new Date('2026-12-18T17:09:14Z') }],
  });

  test('retirable = bénéfice réglé − déjà retiré, plafonné à disponible − dû aux prestataires', () => {
    const e = eur(computeCompanyBalance(base()));
    expect(e.earnedSettled).toBe(56); // 20 + 30 + 6
    expect(e.owedInAvailable).toBe(10); // portefeuille réglé ; Alex et Chrystelle pas encore réglés
    expect(e.withdrawable).toBe(16); // min(56 − 40, 34,12 − 10)
    expect(e.limitedByAvailable).toBe(false);
  });

  test('déjà retiré d\'avance (cas réel du 21/12 : 55 € retirés pour 48,20 € réglés) → 0 maintenant, déduit de ce qui arrive', () => {
    const b = base(); b.swept = [{ amount: 62, currency: 'EUR' }];
    const e = eur(computeCompanyBalance(b));
    expect(e.withdrawable).toBe(0);
    expect(e.pendingForYou).toMatchObject({ total: 35, advance: 6, netToCome: 29 });
  });

  test('jamais au-delà de « disponible − dû aux prestataires »', () => {
    const b = base(); b.swept = []; b.wallets = [{ balance: 30, currency: 'EUR' }];
    const e = eur(computeCompanyBalance(b));
    expect(e.withdrawable).toBe(4.12); // 34,12 − 30 ; le bénéfice réglé (56) ne suffit pas à dépasser
    expect(e.limitedByAvailable).toBe(true);
    const z = base(); z.available = { EUR: 5 };
    expect(eur(computeCompanyBalance(z)).withdrawable).toBe(0);
  });

  test('solde Airwallex illisible → rien n\'est proposé au retrait', () => {
    const b = base(); b.available = null;
    expect(eur(computeCompanyBalance(b)).withdrawable).toBe(0);
  });

  test('sources séparées, en attente avec dates ; Apple / Google à part', () => {
    const e = eur(computeCompanyBalance(base()));
    expect(e.sources.commissions).toMatchObject({ settled: 20, pending: 32, pendingByDate: [{ date: '2026-12-26', amount: 32 }] });
    expect(e.sources.shop).toMatchObject({ settled: 30, pending: 0 });
    expect(e.sources.identity).toMatchObject({ settled: 6, pending: 3 });
    expect(e.pendingForYou.total).toBe(35);
    expect(e.stores).toBe(19.99); // jamais dans le retirable
    expect(e.providers).toMatchObject({ total: 185, settled: 10, unsettled: 175, pendingWithdrawals: 160, unreleased: 15 });
    expect(e.providers.unsettledByDate).toEqual([{ date: '2026-12-26', amount: 160 }, { date: '2026-12-28', amount: 15 }]);
  });

  test('devises séparées, jamais additionnées', () => {
    const b = base();
    b.available.USD = 100;
    b.earnings.push({ source: 'commissions', amount: 12, currency: 'USD', paidAt: ago(20) });
    b.wallets.push({ balance: 50, currency: 'USD' });
    const r = computeCompanyBalance(b);
    const usd = r.currencies.find((c) => c.currency === 'USD');
    expect(usd).toMatchObject({ withdrawable: 12, earnedSettled: 12, owedInAvailable: 50 });
    expect(eur(r).withdrawable).toBe(16);
    expect(r.currencies.map((c) => c.currency)).toEqual(['EUR', 'USD']);
  });

  test('source d\'une ligne boutique : Apple/Google hors Airwallex, KYC = identité, offerts exclus', () => {
    expect(shopSourceOf({ channel: 'apple', product: 'premium' })).toBe('stores');
    expect(shopSourceOf({ channel: 'airwallex', product: 'kyc' })).toBe('identity');
    expect(shopSourceOf({ channel: 'autre', product: 'kyc' })).toBe('identity'); // payé avec le portefeuille
    expect(shopSourceOf({ channel: 'airwallex', product: 'profile_boost' })).toBe('shop');
    expect(shopSourceOf({ channel: 'promo', product: 'premium' })).toBeNull();
    expect(shopSourceOf({ channel: 'airwallex', product: 'premium', refunded: true })).toBeNull();
  });
});

// ═══ Route : le bouton Retirer ne peut plus dépasser « ce que tu peux retirer » ═══════════════════════════════
describe('POST /admin/sweep-platform-balance + GET /admin/company-balance', () => {
  const express = require('express');
  const request = require('supertest');
  const mongoose = require('mongoose');
  const { MongoMemoryServer } = require('mongodb-memory-server');
  const calls = [];
  let balances = { EUR: 34.12 };
  const respond = (status, data) => ({ ok: status < 300, status, text: async () => JSON.stringify(data), json: async () => data });
  global.fetch = jest.fn(async (url, opts = {}) => {
    const u = new URL(url);
    expect(u.hostname).toBe('airwallex.test.invalid');
    calls.push({ method: opts.method || 'GET', path: u.pathname });
    if (u.pathname === '/api/v1/authentication/login') return respond(200, { token: 't', expires_at: new Date(Date.now() + 3600e3).toISOString() });
    if (u.pathname === '/api/v1/balances/current') return respond(200, Object.entries(balances).map(([currency, v]) => ({ currency, available_amount: v, total_amount: v })));
    if (u.pathname === '/api/v1/transfers/create') return respond(201, { id: 'tr_company_1', status: 'PENDING' });
    return respond(404, { message: 'unexpected' });
  });
  let mongo; let app;
  const ADMIN = { 'x-test-user': 'a1', 'x-test-role': 'admin' };
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    app = express(); app.use(express.json());
    app.use('/admin', require('../src/routes/adminRoutes'));
    const Booking = require('../src/models/Booking');
    // Une commission réglée (30 j) de 20 € et celle d'Alex (32 €, pas réglée).
    await Booking.collection.insertMany([
      { paymentStatus: 'paid', paymentProvider: 'airwallex', payoutStatus: 'completed', paidAt: new Date(Date.now() - 30 * DAY), pricing: { totalPrice: 120, commission: 20, netPayout: 100, currency: 'EUR' } },
      { paymentStatus: 'paid', paymentProvider: 'airwallex', payoutStatus: 'completed', paidAt: new Date(Date.now() - 4 * DAY), pricing: { totalPrice: 192, commission: 32, netPayout: 160, currency: 'EUR' } },
    ]);
  }, 60000);
  afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });

  test('GET : 20 € retirables, 32 € en attente pour toi', async () => {
    const r = await request(app).get('/admin/company-balance').set(ADMIN);
    expect(r.status).toBe(200);
    const e = r.body.currencies.find((c) => c.currency === 'EUR');
    expect(e.withdrawable).toBe(20);
    expect(e.sources.commissions.pending).toBe(32);
  });

  test('POST 52 € (ancien « retirable ») → refusé, rien envoyé ; 20 € → virement', async () => {
    calls.length = 0;
    const over = await request(app).post('/admin/sweep-platform-balance').set(ADMIN).send({ amount: 52, currency: 'EUR' });
    expect(over.status).toBe(400);
    expect(over.body.code).toBe('OVER_WITHDRAWABLE');
    expect(over.body.error).toContain('20.00 EUR');
    expect(calls.some((c) => c.path === '/api/v1/transfers/create')).toBe(false);
    const ok = await request(app).post('/admin/sweep-platform-balance').set(ADMIN).send({ amount: 20, currency: 'EUR' });
    expect(ok.status).toBe(200);
    expect(ok.body.swept[0]).toMatchObject({ currency: 'EUR', amount: 20 });
    // Après le retrait : plus rien de retirable.
    const after = await request(app).get('/admin/company-balance').set(ADMIN);
    expect(after.body.currencies.find((c) => c.currency === 'EUR').withdrawable).toBe(0);
  });

  test('une autre devise sans bénéfice → refusée', async () => {
    balances = { EUR: 34.12, USD: 500 };
    const r = await request(app).post('/admin/sweep-platform-balance').set(ADMIN).send({ amount: 10, currency: 'USD' });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('OVER_WITHDRAWABLE');
  });
});
