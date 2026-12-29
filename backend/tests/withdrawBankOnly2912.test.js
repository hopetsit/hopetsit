// 29/12/2026 (BOB, ordre écrit de Daniel : « fais-le de suite ») — RETRAIT PAR VIREMENT BANCAIRE SEULEMENT.
// L'ancienne option « paypal » dormait dans POST /wallet/withdraw : l'app ne la propose plus, aucun envoi PayPal
// automatique n'existe (la demande serait restée « en attente » pour toujours, le solde déjà débité), et HoPetSit a
// déclaré à sa banque le 29/12 ne verser que par virement bancaire.
// Vraie base Mongo en mémoire, vraie route ; seule l'authentification est simulée.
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

let mongo; let app; let Sitter; let Walker; let WalletTransaction; let n = 0;
const as = (doc, role) => ({ 'x-test-user': String(doc._id), 'x-test-role': role });
const mk = (M, extra = {}) => { n += 1; return M.create({
  name: `Prestataire${n}`, email: `virement2912_${n}@example.org`, password: 'MotDePasse2912!',
  ibanHolder: `Prestataire${n}`, ibanVerified: true, payoutMethod: 'iban', walletBalance: 50, ...extra,
}); };
const retrait = (p, role, method, amount = 10) => request(app).post('/wallet/withdraw').set(as(p, role)).send({ amount, method });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker'); WalletTransaction = require('../src/models/WalletTransaction');
  await Promise.all([Sitter.init(), Walker.init(), WalletTransaction.init()]);
  app = express(); app.use(express.json());
  app.use('/wallet', require('../src/routes/walletRoutes'));
}, 60000);
afterAll(async () => { delete process.env.WITHDRAW_PAYPAL_2912; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => { delete process.env.WITHDRAW_PAYPAL_2912; await Promise.all([Sitter.deleteMany({}), Walker.deleteMany({}), WalletTransaction.deleteMany({})]); });

describe.each([['sitter', () => Sitter], ['walker', () => Walker]])('%s — retrait par virement seulement', (role, model) => {
  test('« paypal » est refusé (400 INVALID_METHOD), même avec une adresse PayPal enregistrée : aucun débit, aucune demande', async () => {
    const p = await mk(model(), { paypalEmail: 'ancien@example.org' });
    const r = await retrait(p, role, 'paypal');
    expect(r.status).toBe(400);
    expect(r.body).toMatchObject({ code: 'INVALID_METHOD', error: 'method must be iban.' });
    expect((await model().findById(p._id).lean()).walletBalance).toBe(50);
    expect(await WalletTransaction.countDocuments({})).toBe(0);
  });

  test('le virement bancaire marche comme avant', async () => {
    const p = await mk(model());
    const r = await retrait(p, role, 'iban');
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ ok: true, newBalance: 40, method: 'iban' });
    expect(await WalletTransaction.countDocuments({ type: 'debit_withdrawal', status: 'pending', withdrawalMethod: 'iban' })).toBe(1);
  });

  test('un moyen inconnu ou absent reste refusé', async () => {
    const p = await mk(model());
    for (const m of ['cheque', '', undefined, 'IBAN']) {
      const r = await retrait(p, role, m); // eslint-disable-line no-await-in-loop
      expect(r.status).toBe(400); expect(r.body.code).toBe('INVALID_METHOD');
    }
    expect(await WalletTransaction.countDocuments({})).toBe(0);
  });

  test('réouverture sans republier (WITHDRAW_PAYPAL_2912=on) : « paypal » repasse le contrôle du moyen, comme avant', async () => {
    process.env.WITHDRAW_PAYPAL_2912 = 'on';
    const p = await mk(model()); // sans adresse PayPal
    const r = await retrait(p, role, 'paypal');
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('PAYPAL_NOT_CONFIGURED'); // l'ancien refus, plus loin dans la route
    expect(await WalletTransaction.countDocuments({})).toBe(0);
  });
});
