// 21/12/2026 (FLO, refonte admin V4) — POST /admin/sweep-platform-balance avec FINANCE_V4=on : deux retraits société
// simultanés de 50 € sur un plafond de 73 € → UN seul virement, le second refusé (« au maximum 23 »).
// Mesuré le 21/12 sur l'ancien chemin (interrupteur éteint) : les DEUX partaient (100 € envoyés pour 73 € de plafond).
process.env.NODE_ENV = 'test';
process.env.FINANCE_V4 = 'on';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.AIRWALLEX_CLIENT_ID = 'x'; process.env.AIRWALLEX_API_KEY = 'x';
process.env.AIRWALLEX_BASE_URL = 'https://airwallex.test.invalid';
process.env.COMPANY_AIRWALLEX_BENEFICIARY_ID = 'ben_company_test_1';
process.env.COMPANY_SWEEP_ONLY_PROFIT_3012 = 'off'; // 30/12 — ces essais portent sur l'ANCIEN chemin (bénéficiaire), fermé par défaut depuis
process.env.FINANCE_V4_CARD_FEE_RATE = '0';
jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, res, next) => { req.user = { id: 'a1', role: 'admin' }; next(); },
  requireRole: () => (req, res, next) => next(), requireVerifiedEmail: (q, s, n) => n(), attachUserFromToken: (q, s, n) => n(), attachOwnerFromToken: (q, s, n) => n(), optionalAuth: (q, s, n) => n(),
}));
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => ({ ok: true })) }));
const creates = [];
const respond = (st, d) => ({ ok: st < 300, status: st, text: async () => JSON.stringify(d), json: async () => d });
global.fetch = jest.fn(async (url, o = {}) => { const u = new URL(url);
  if (u.pathname.endsWith('/login')) return respond(200, { token: 't', expires_at: new Date(Date.now() + 3e6).toISOString() });
  if (u.pathname === '/api/v1/balances/current') return respond(200, [{ currency: 'EUR', available_amount: 720, total_amount: 720 }]);
  if (u.pathname === '/api/v1/transfers/create') { await new Promise((r) => setTimeout(r, 50)); creates.push(1); return respond(201, { id: 'tr' + creates.length }); }
  return respond(404, {}); });
const mongoose = require('mongoose'); const { MongoMemoryServer } = require('mongodb-memory-server');
let mongo; let app;
beforeAll(async () => { mongo = await MongoMemoryServer.create(); await mongoose.connect(mongo.getUri());
  const express = require('express'); app = express(); app.use(express.json()); app.use('/admin', require('../src/routes/adminRoutes'));
  await require('../src/models/Booking').collection.insertOne({ paymentStatus: 'paid', paymentProvider: 'airwallex', payoutStatus: 'completed', paidAt: new Date(Date.now() - 40 * 864e5), ownerId: new mongoose.Types.ObjectId(), sitterId: new mongoose.Types.ObjectId(), pricing: { totalPrice: 438, commission: 73, netPayout: 365, currency: 'EUR' } });
}, 60000);
afterAll(async () => { await mongoose.disconnect(); await mongo.stop(); });
test('deux retraits simultanés de 50 € (FINANCE_V4=on) → un seul virement', async () => {
  const request = require('supertest');
  const [a, b] = await Promise.all([1, 2].map((i) => request(app).post('/admin/sweep-platform-balance').send({ amount: 50, currency: 'EUR', idempotencyKey: `race-key-000${i}` })));
  expect([a.status, b.status].sort()).toEqual([200, 400]);
  expect([a.body.code, b.body.code]).toContain('OVER_WITHDRAWABLE');
  expect(creates.length).toBe(1);
  const again = await request(app).post('/admin/sweep-platform-balance').send({ amount: 50, currency: 'EUR', idempotencyKey: 'race-key-0001' });
  const refusedFirst = a.status === 400 ? 'race-key-0001' : null;
  if (!refusedFirst) expect(again.body.replay).toBe(true);
  expect(creates.length).toBe(1);
  const other = await request(app).post('/admin/sweep-platform-balance').send({ amount: 10, currency: 'EUR', beneficiaryId: 'ben_autre_compte', idempotencyKey: 'race-key-0009' });
  expect(other.body.code).toBe('DESTINATION_NOT_ALLOWED');
});
