// 21/12/2026 (FLO, Daniel) — POST /admin/sweep-platform-balance, FINANCE_V4 ÉTEINT, compte « HoPetSit Bénéfices »
// configuré : plafond actuel (« Tu peux retirer maintenant », companyBalance2112) + chemin sûr (verrou, réservation,
// idempotence) + virement interne Airwallex Pay. Faux Airwallex, base en mémoire.
process.env.NODE_ENV = 'test';
delete process.env.FINANCE_V4;
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.AIRWALLEX_CLIENT_ID = 'x'; process.env.AIRWALLEX_API_KEY = 'x';
process.env.AIRWALLEX_BASE_URL = 'https://airwallex.test.invalid';
process.env.COMPANY_AIRWALLEX_BENEFICIARY_ID = 'ben_company_test_1';
process.env.COMPANY_PROFIT_ACCOUNT_ID = '5555666677778888';
process.env.COMPANY_PROFIT_ACCOUNT_NAME = 'HoPetSit Benefices';
process.env.COMPANY_PROFIT_TEST_NUMBER = '5555666677778888'; // 30/12 — numéro factice reconnu comme « Benefices »
jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, res, next) => { req.user = { id: 'a1', role: 'admin' }; next(); },
  requireRole: () => (req, res, next) => next(), requireVerifiedEmail: (q, s, n) => n(), attachUserFromToken: (q, s, n) => n(), attachOwnerFromToken: (q, s, n) => n(), optionalAuth: (q, s, n) => n(),
}));
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => ({ ok: true })) }));
const creates = [];
const respond = (st, d) => ({ ok: st < 300, status: st, text: async () => JSON.stringify(d), json: async () => d });
const PROFIT = { readable: true };
global.fetch = jest.fn(async (url, o = {}) => { const u = new URL(url);
  const h = o.headers || {};
  if (u.pathname.endsWith('/login')) return respond(200, { token: h['x-client-id'] === 'profit-read-id' ? 'tp' : 't', expires_at: new Date(Date.now() + 3e6).toISOString() });
  const isProfit = String(h.Authorization || '') === 'Bearer tp';
  if (isProfit) {
    if (o.method && o.method !== 'GET') throw new Error('écriture interdite avec la clé de lecture');
    if (!PROFIT.readable) return respond(403, { code: 'access_denied' });
    if (u.pathname === '/api/v1/balances/current') return respond(200, [{ currency: 'EUR', available_amount: 28, total_amount: 28 }, { currency: 'HKD', available_amount: 0, total_amount: 0 }]);
    if (u.pathname === '/api/v1/account/wallet_info') return respond(200, { account_name: 'HoPetSit Benefices', account_number: '5555666677778888' });
    return respond(404, {});
  }
  if (u.pathname === '/api/v1/beneficiaries/ben_company_test_1') return respond(200, { id: 'ben_company_test_1', beneficiary: { bank_details: { iban: 'DK0000000000003745' } } });
  if (u.pathname === '/api/v1/global_accounts') return respond(200, { items: [{ id: 'ga1', iban: 'DK0000000000003745' }] });
  if (u.pathname === '/api/v1/balances/current') return respond(200, [{ currency: 'EUR', available_amount: 720, total_amount: 720 }]);
  if (u.pathname === '/api/v1/account/wallet_info') return respond(200, { account_name: 'CARDELLI HERMANOS LIMITED', account_number: '1111222233334444' });
  if (u.pathname === '/api/v1/transfers/create') { if (String((o.headers || {})['x-api-version']) < '2025-04-25') return respond(400, { code: 'validation_failed', message: 'schema' }); await new Promise((r) => setTimeout(r, 50)); creates.push(JSON.parse(o.body)); return respond(201, { id: 'tr' + creates.length, status: 'SCHEDULED' }); }
  return respond(404, {}); });
const mongoose = require('mongoose'); const { MongoMemoryServer } = require('mongodb-memory-server');
let mongo; let app;
beforeAll(async () => { mongo = await MongoMemoryServer.create(); await mongoose.connect(mongo.getUri());
  const express = require('express'); app = express(); app.use(express.json()); app.use('/admin', require('../src/routes/adminRoutes'));
  await require('../src/models/Booking').collection.insertOne({ paymentStatus: 'paid', paymentProvider: 'airwallex', payoutStatus: 'completed', paidAt: new Date(Date.now() - 40 * 864e5), ownerId: new mongoose.Types.ObjectId(), sitterId: new mongoose.Types.ObjectId(), pricing: { totalPrice: 438, commission: 73, netPayout: 365, currency: 'EUR' } });
}, 60000);
afterAll(async () => { await mongoose.disconnect(); await mongo.stop(); });

test('FINANCE_V4 éteint + compte Bénéfices : plafond actuel, double clic = un effet, virement interne', async () => {
  const request = require('supertest');
  const cb = await request(app).get('/admin/company-balance');
  expect(cb.status).toBe(200);
  expect(cb.body.destination).toMatchObject({ mode: 'internal', text: 'Vers : compte HoPetSit Benefices (Airwallex)' });
  const eur = cb.body.currencies.find((c) => c.currency === 'EUR');
  const cap = eur.withdrawable;
  expect(cap).toBeGreaterThan(20);
  // Au-delà du plafond : refus, rien envoyé.
  const over = await request(app).post('/admin/sweep-platform-balance').send({ amount: cap + 1, currency: 'EUR', idempotencyKey: 'route-over-001' });
  expect(over.body.code).toBe('OVER_WITHDRAWABLE');
  expect(creates.length).toBe(0);
  // Double clic (même clé, en parallèle) : un seul virement.
  const [a, b] = await Promise.all([1, 2].map(() => request(app).post('/admin/sweep-platform-balance').send({ amount: 20, currency: 'EUR', idempotencyKey: 'route-dbl-0001' })));
  expect([a.status, b.status]).toEqual([200, 200]);
  expect([!!a.body.replay, !!b.body.replay].sort()).toEqual([false, true]);
  expect(creates.length).toBe(1);
  expect(creates[0].beneficiary).toMatchObject({ type: 'DIGITAL_WALLET', digital_wallet: { provider: 'AIRWALLEX', id_value: '5555666677778888' } });
  expect(creates[0].beneficiary_id).toBeUndefined();
  // Le plafond a bien baissé de 20 €.
  const cb2 = await request(app).get('/admin/company-balance');
  expect(cb2.body.currencies.find((c) => c.currency === 'EUR').withdrawable).toBeCloseTo(cap - 20, 2);
});

test('admin : solde du compte Bénéfices (lecture seule, « illisible » jamais 0) et destination de chaque retrait', async () => {
  const request = require('supertest');
  const reader = require('../src/services/profitAccountReader');
  // Clé de lecture absente → configured:false, balances null (l'admin écrit « Inconnu »).
  reader._reset();
  let cb = await request(app).get('/admin/company-balance');
  expect(cb.body.profitAccount).toMatchObject({ configured: false, ok: false, balances: null });
  // Clé de lecture posée → solde lu, numéro concordant avec la destination.
  process.env.AIRWALLEX_PROFIT_CLIENT_ID = 'profit-read-id'; process.env.AIRWALLEX_PROFIT_API_KEY = 'profit-read-key';
  reader._reset();
  cb = await request(app).get('/admin/company-balance');
  expect(cb.body.profitAccount).toMatchObject({ configured: true, ok: true, walletNumberMasked: '****8888', matchesDestination: true, walletNumberToCopy: null });
  expect(cb.body.profitAccount.balances).toEqual([{ currency: 'EUR', available: 28, total: 28 }, { currency: 'HKD', available: 0, total: 0 }]);
  // Lecture refusée → ok:false, balances null (jamais 0).
  PROFIT.readable = false; reader._reset();
  cb = await request(app).get('/admin/company-balance');
  expect(cb.body.profitAccount).toMatchObject({ configured: true, ok: false, balances: null });
  PROFIT.readable = true; reader._reset();
  // Destination non posée → le numéro complet est proposé à copier.
  const keep = process.env.COMPANY_PROFIT_ACCOUNT_ID; delete process.env.COMPANY_PROFIT_ACCOUNT_ID; reader._reset();
  cb = await request(app).get('/admin/company-balance');
  expect(cb.body.profitAccount.walletNumberToCopy).toBe('5555666677778888');
  expect(cb.body.destination).toMatchObject({ mode: 'todo', ready: false }); // 30/12 : plus jamais l'ancien bénéficiaire
  process.env.COMPANY_PROFIT_ACCOUNT_ID = keep;
  // Historique : l'ancien retrait vers le bénéficiaire dont l'IBAN est celui du compte des paiements = aller-retour.
  const CompanySweep = require('../src/models/CompanySweep');
  await CompanySweep.create({ beneficiaryId: 'ben_company_test_1', currency: 'EUR', amount: 14, status: 'completed', payoutId: 'old1' });
  require('../src/services/companyProfitAccount')._resetSelfCache();
  const hs = await request(app).get('/admin/company-sweeps');
  const byPay = Object.fromEntries(hs.body.sweeps.map((x) => [x.payoutId || x.id, x.destination]));
  expect(byPay.old1).toMatchObject({ kind: 'roundtrip' });
  expect(Object.values(byPay).some((d) => d.kind === 'profit' && d.label === 'HoPetSit Benefices')).toBe(true);
  const sh = await request(app).get('/admin/sweep-history');
  expect(sh.body.items.find((x) => x.payoutId === 'old1').destination.kind).toBe('roundtrip');
});
