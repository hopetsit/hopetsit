// CGU 2.5 (18/12/2026, « Payer sur HoPetSit ») — passer la version courante de
// 2.4 à 2.5 ne doit RIEN bloquer ni rien redemander à ceux qui ont accepté la 2.4 :
//   · mandat de facturation accepté en 2.4 : le retrait passe (app ≥ 616, 667,
//     site, sans en-tête), l'ancien numéro est conservé, aucun nouvel accord ;
//   · aucun code serveur ne compare la version acceptée à la version courante
//     (inscription, connexion, retrait).
// Vraie base Mongo en mémoire, vraies routes ; seule l'authentification est simulée.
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

const fs = require('fs');
const path = require('path');
const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { BILLING_MANDATE_VERSION } = require('../src/utils/billingMandate');

let mongo; let app; let Sitter; let Walker; let WalletTransaction;
const as = (doc, role) => ({ 'x-test-user': String(doc._id), 'x-test-role': role });
let n = 0;
const accepted24 = new Date('2026-11-02T10:00:00Z');
const mkProvider = (M) => { n += 1; return M.create({
  name: `Prestataire${n}`, email: `terms25_${n}@example.org`, password: 'MotDePasse25!',
  ibanHolder: `Prestataire${n}`, ibanVerified: true, payoutMethod: 'iban', walletBalance: 50,
  billingMandateAcceptedAt: accepted24, billingMandateVersion: '2.4',
  acceptedTerms: true, termsAcceptedAt: accepted24, termsVersion: '2.4',
}); };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Sitter = require('../src/models/Sitter');
  Walker = require('../src/models/Walker');
  WalletTransaction = require('../src/models/WalletTransaction');
  await Promise.all([Sitter.init(), Walker.init(), WalletTransaction.init()]);
  app = express();
  app.use(express.json());
  app.use('/wallet', require('../src/routes/walletRoutes'));
}, 90000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => {
  await Promise.all([Sitter.deleteMany({}), Walker.deleteMany({}), WalletTransaction.deleteMany({})]);
});

test('la version courante lue dans le code de l’app est 2.5', () => {
  expect(BILLING_MANDATE_VERSION).toBe('2.5');
});

describe.each([['sitter', () => Sitter], ['walker', () => Walker]])('%s — mandat accepté en 2.4', (role, model) => {
  test.each([['app 667', '23.1.600+667'], ['app 616', '23.1.586+616'], ['site', 'web'], ['sans en-tête', null]])(
    'retrait %s : PASSE, aucun nouvel accord demandé', async (_label, header) => {
      const p = await mkProvider(model());
      let req = request(app).post('/wallet/withdraw').set(as(p, role));
      if (header) req = req.set('X-App-Version', header);
      const w = await req.send({ amount: 10, method: 'iban' });
      expect(w.status).toBe(200);
      expect(w.body.ok).toBe(true);
      expect(w.body.code).not.toBe('BILLING_MANDATE_REQUIRED');
      expect(await WalletTransaction.countDocuments({ type: 'debit_withdrawal', status: 'pending' })).toBe(1);
      const fresh = await model().findById(p._id).lean();
      expect(fresh.billingMandateVersion).toBe('2.4');
      expect(new Date(fresh.billingMandateAcceptedAt).getTime()).toBe(accepted24.getTime());
      expect(fresh.termsVersion).toBe('2.4');
    });

  test('GET /wallet : ancien numéro gardé (2.4), version courante annoncée 2.5, mandat vu comme accepté', async () => {
    const p = await mkProvider(model());
    const g = await request(app).get('/wallet').set(as(p, role));
    expect(g.status).toBe(200);
    expect(g.body.billingMandateVersion).toBe('2.4');
    expect(g.body.billingMandateCurrentVersion).toBe('2.5');
    expect(new Date(g.body.billingMandateAcceptedAt).getTime()).toBe(accepted24.getTime());
  });

  test('POST /wallet/billing-mandate : « déjà accepté », rien n’est réécrit', async () => {
    const p = await mkProvider(model());
    const a = await request(app).post('/wallet/billing-mandate').set(as(p, role)).send({ version: '2.5' });
    expect(a.status).toBe(200);
    expect(a.body.alreadyAccepted).toBe(true);
    expect(a.body.billingMandateVersion).toBe('2.4');
  });
});

test('aucun code serveur ne compare la version acceptée à la version courante (inscription, connexion, retrait)', () => {
  const files = [];
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
    const f = path.join(d, e.name);
    if (e.isDirectory()) walk(f); else if (f.endsWith('.js')) files.push(f);
  });
  walk(path.resolve(__dirname, '../src'));
  const cmp = /(termsVersion|billingMandateVersion|BILLING_MANDATE_VERSION|TERMS_VERSION)\s*(!==|===|!=|==|<|>)|(!==|===|!=|==|<|>)\s*(termsVersion|billingMandateVersion|BILLING_MANDATE_VERSION|TERMS_VERSION)\b/;
  const hits = files.filter((f) => cmp.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(__dirname, f));
  expect(hits).toEqual([]);
});
