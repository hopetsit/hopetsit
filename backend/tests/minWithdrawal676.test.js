// 676 (01/01/2027, décision de Daniel : « l'équivalent de 5 € ») — MINIMUM DE RETRAIT PAR MONNAIE.
// Avant : 5 quelle que soit la monnaie (« ₩5 », « ¥5 » : un retrait de moins d'un centime était accepté).
// Vraie base Mongo en mémoire, vraies routes ; seule l'authentification est simulée. Aucun argent réel.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');

jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, res, next) => {
    const id = req.headers['x-test-user'];
    if (!id) return res.status(401).json({ error: 'auth' });
    req.user = { id, role: req.headers['x-test-role'] || 'owner' };
    return next();
  },
  requireRole: (...roles) => (req, res, next) => (roles.includes(req.user.role)
    ? next() : res.status(403).json({ error: 'forbidden' })),
  requireVerifiedEmail: (req, res, next) => next(),
  optionalAuth: (req, res, next) => next(),
}));
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => ({ ok: true })) }));
jest.setTimeout(60000);

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { SUPPORTED_CURRENCIES, isZeroDecimal } = require('../src/utils/currency');
const { MIN_BY_CURRENCY, minWithdrawalFor } = require('../src/utils/minWithdrawal676');

// Taux BCE du 31/12/2026 (1 € = …), ceux de la table.
const ECB = { EUR: 1, USD: 1.0585, GBP: 0.8330, CHF: 0.9209, JPY: 172.11, KRW: 1406.06, CAD: 1.5278, AUD: 1.6330, PLN: 4.4463 };
const TABLE = [['EUR', 5], ['USD', 5], ['GBP', 4], ['CHF', 5], ['JPY', 900], ['KRW', 7000]];

let mongo; let app; let Sitter; let Walker; let WalletTransaction; let n = 0;
const as = (doc, role) => ({ 'x-test-user': String(doc._id), 'x-test-role': role });
const mk = (M, extra = {}) => { n += 1; return M.create({
  name: `Prestataire${n}`, email: `min676_${n}@example.org`, password: 'MotDePasse676!',
  ibanHolder: `Prestataire${n}`, ibanVerified: true, payoutMethod: 'iban', ...extra,
}); };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker'); WalletTransaction = require('../src/models/WalletTransaction');
  await Promise.all([Sitter.init(), Walker.init(), WalletTransaction.init()]);
  app = express(); app.use(express.json());
  app.use('/wallet', require('../src/routes/walletRoutes'));
}, 60000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

test('chaque monnaie gérée a son minimum, proche de 5 € (4,50 à 5,50) et entier', () => {
  expect(SUPPORTED_CURRENCIES.every((c) => MIN_BY_CURRENCY[c] > 0)).toBe(true);
  for (const [c, min] of Object.entries(MIN_BY_CURRENCY)) {
    const eur = min / ECB[c];
    expect([c, eur >= 4.49 && eur <= 5.5]).toEqual([c, true]);
    expect(Number.isInteger(min)).toBe(true);
  }
  expect(minWithdrawalFor('krw')).toBe(7000);
  for (const c of ['', null, undefined, 'XXX']) expect(minWithdrawalFor(c)).toBe(5);
});

describe.each([['sitter', () => Sitter], ['walker', () => Walker]])('%s', (role, model) => {
  test.each(TABLE)('portefeuille en %s : minimum %i affiché ET appliqué', async (currency, min) => {
    const p = await mk(model(), { walletCurrency: currency, walletBalance: min * 10, currency });
    const w = await request(app).get('/wallet').set(as(p, role));
    expect(w.status).toBe(200);
    expect(w.body).toMatchObject({ currency, minWithdrawal: min });

    const step = isZeroDecimal(currency) ? 1 : 0.01;
    for (const amount of [Math.round((min - step) * 100) / 100, 0, -min, 'abc']) {
      const r = await request(app).post('/wallet/withdraw').set(as(p, role)).send({ amount, method: 'iban' }); // eslint-disable-line no-await-in-loop
      expect(r.status).toBe(400);
      expect(r.body).toMatchObject({ code: 'MIN_WITHDRAWAL', minWithdrawal: min, currency, error: `Minimum withdrawal is ${min} ${currency}.` });
    }
    expect((await model().findById(p._id).lean()).walletBalance).toBe(min * 10); // rien débité
    expect(await WalletTransaction.countDocuments({ userId: p._id })).toBe(0);

    const ok = await request(app).post('/wallet/withdraw').set(as(p, role)).send({ amount: min, method: 'iban' });
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ ok: true, newBalance: min * 9, currency });
  });

  test('portefeuille sans monnaie réglée : comme avant, 5 €', async () => {
    const p = await mk(model(), { walletBalance: 50 });
    expect((await request(app).get('/wallet').set(as(p, role))).body).toMatchObject({ currency: 'EUR', minWithdrawal: 5 });
    expect((await request(app).post('/wallet/withdraw').set(as(p, role)).send({ amount: 5, method: 'iban' })).status).toBe(200);
  });
});
