// 21/12/2026 (FLO) — audit de l'argent en lecture seule (R1…R10) + route admin GET /admin/money-audit.
// Base Mongo en mémoire, aucun réseau, aucune écriture par l'audit lui-même.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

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

const mongoose = require('mongoose');
const { auditMoney } = require('../src/utils/moneyAudit2112');

const oid = () => new mongoose.Types.ObjectId();
const rule = (res, id) => res.rules.find((r) => r.id === id);

/** Situation saine : réservation 192/32/160, historique + vrai crédit, retrait 160 viré. */
function healthy() {
  const prov = oid(); const b = oid();
  const bookings = [{ _id: b, paymentStatus: 'paid', payoutStatus: 'completed', sitterId: prov, paidAt: new Date(),
    pricing: { totalPrice: 192, commission: 32, netPayout: 160, commissionRate: 0.2, currency: 'EUR' } }];
  const txs = [
    { _id: oid(), userId: prov, userRole: 'sitter', type: 'credit_booking', amount: 160, currency: 'EUR', status: 'completed', bookingId: b, balanceAfter: 0, meta: { withdrawable: false }, createdAt: new Date(1) },
    { _id: oid(), userId: prov, userRole: 'sitter', type: 'credit_booking', amount: 160, currency: 'EUR', status: 'completed', bookingId: b, balanceAfter: 160, meta: { withdrawable: true }, createdAt: new Date(2) },
    { _id: oid(), userId: prov, userRole: 'sitter', type: 'debit_withdrawal', amount: 160, currency: 'EUR', status: 'completed', referenceId: 'tr_1', balanceAfter: 0, createdAt: new Date(3) },
  ];
  const providers = [{ id: prov, role: 'sitter', walletBalance: 0, walletCurrency: 'EUR', bankCountry: 'FR', bankCurrency: 'EUR' }];
  return { bookings, txs, providers, prov, b };
}

describe('audit pur', () => {
  test('situation saine (cas Alex : historique + vrai crédit) → 0 anomalie', () => {
    const r = auditMoney(healthy());
    expect(r.realAnomalies).toBe(0);
    expect(r.rules.every((x) => x.ok)).toBe(true);
  });

  test('R1 : deux vrais crédits pour une réservation (versement manuel + libération auto)', () => {
    const h = healthy();
    h.txs.push({ ...h.txs[1], _id: oid(), createdAt: new Date(4) });
    const r = auditMoney(h);
    expect(rule(r, 'R1').count).toBe(1);
    expect(rule(r, 'R3').count).toBe(1); // le solde stocké (0) ne colle plus au journal (160)
  });

  test('R2 : crédit différent du net', () => {
    const h = healthy(); h.txs[1].amount = 192;
    expect(rule(auditMoney(h), 'R2').count).toBe(1);
  });

  test('R3 / R4 : solde faux, retrait au-delà du solde', () => {
    const h = healthy(); h.providers[0].walletBalance = 50; h.txs[2].balanceAfter = -5;
    const r = auditMoney(h);
    expect(rule(r, 'R3').count).toBe(1);
    expect(rule(r, 'R4').count).toBe(1);
  });

  test('R5 : retrait viré sans référence de virement', () => {
    const h = healthy(); h.txs[2].referenceId = '';
    expect(rule(auditMoney(h), 'R5').count).toBe(1);
  });

  test('R6 : commission ≠ total − net, ou ≠ net × taux', () => {
    const h = healthy(); h.bookings[0].pricing.commission = 30;
    expect(rule(auditMoney(h), 'R6').count).toBe(1);
  });

  test('R7 : cas Alex — réservation EUR pour un gardien américain, retrait EUR en cours vers un compte USD', () => {
    const h = healthy();
    h.providers[0].bankCountry = 'US'; h.providers[0].bankCurrency = 'USD'; h.providers[0].profileCurrency = 'USD';
    h.txs[2].status = 'pending'; h.txs[2].referenceId = '';
    const r = auditMoney(h);
    expect(rule(r, 'R7').count).toBe(2);
    expect(rule(r, 'R7').examples.map((e) => e.what).sort()).toEqual(['retrait converti', 'réservation ≠ devise du prestataire']);
    // Payée AVANT le correctif de devise du 16/12 (cas réel d'Alex) : connue, comptée à part, pas d'alerte quotidienne.
    h.bookings[0].paidAt = new Date('2026-12-16T21:12:28Z');
    const old = auditMoney(h);
    expect(rule(old, 'R7').count).toBe(1); // reste : le retrait converti en cours
    expect(rule(old, 'R7').countLegacy).toBe(1);
  });

  test('R7 : changement de devise légitime (EUR retirés, puis USD gagnés) → aucune anomalie', () => {
    const h = healthy();
    const b2 = oid();
    h.bookings.push({ _id: b2, paymentStatus: 'paid', payoutStatus: 'completed', sitterId: h.prov, paidAt: new Date(),
      pricing: { totalPrice: 120, commission: 20, netPayout: 100, commissionRate: 0.2, currency: 'USD' } });
    h.txs.push({ _id: oid(), userId: h.prov, userRole: 'sitter', type: 'credit_booking', amount: 100, currency: 'USD', status: 'completed', bookingId: b2, balanceAfter: 100, meta: { withdrawable: true }, createdAt: new Date(9) });
    h.bookings[0].pricing.currency = 'EUR';
    h.providers[0].walletBalance = 100; h.providers[0].walletCurrency = 'USD';
    const r = auditMoney(h);
    expect(rule(r, 'R7').count).toBe(0);
    expect(r.realAnomalies).toBe(0);
  });

  test('R8 : réservation libérée sans crédit ; R9 : crédit sans paiement ; R10 : remboursée non reprise', () => {
    const h = healthy();
    h.txs = h.txs.filter((t) => !(t.type === 'credit_booking' && t.meta.withdrawable));
    h.txs.pop(); // plus de retrait
    expect(rule(auditMoney(h), 'R8').count).toBe(1);

    const h2 = healthy(); h2.bookings[0].paymentStatus = 'pending'; h2.bookings[0].paidAt = null;
    expect(rule(auditMoney(h2), 'R9').count).toBe(1);

    const h3 = healthy(); h3.bookings[0].paymentStatus = 'refunded'; h3.bookings[0].refundedAt = new Date();
    expect(rule(auditMoney(h3), 'R10').count).toBe(1);
    h3.txs.push({ _id: oid(), userId: h3.prov, userRole: 'sitter', type: 'admin_adjustment', amount: 160, status: 'completed', bookingId: h3.b, meta: { reason: 'admin_refund_reversal' }, createdAt: new Date(5) });
    expect(rule(auditMoney(h3), 'R10').count).toBe(0);
  });

  test('comptes de test : comptés à part, jamais dans les anomalies réelles', () => {
    const h = healthy(); h.providers[0].internal = true; h.bookings[0].internal = true; h.txs[1].amount = 1;
    const r = auditMoney(h);
    expect(r.realAnomalies).toBe(0);
    expect(r.testAnomalies).toBeGreaterThan(0);
  });

  test('retrait échoué (portefeuille recrédité par le webhook) : pas d\'écart de solde', () => {
    const h = healthy(); h.txs[2].status = 'failed'; h.providers[0].walletBalance = 160;
    expect(rule(auditMoney(h), 'R3').count).toBe(0);
  });
});

describe('route GET /admin/money-audit (base en mémoire)', () => {
  const express = require('express');
  const request = require('supertest');
  const { MongoMemoryServer } = require('mongodb-memory-server');
  let mongo; let app;
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    app = express(); app.use(express.json());
    app.use('/admin', require('../src/routes/adminRoutes'));
  }, 60000);
  afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });

  test('admin seulement, lecture seule, anomalie détectée', async () => {
    const Sitter = require('../src/models/Sitter');
    const WT = require('../src/models/WalletTransaction');
    const Booking = require('../src/models/Booking');
    const s = await Sitter.create({ name: 'Audit', email: 'audit2112@example.org', password: 'MotDePasse2112!', walletBalance: 320, walletCurrency: 'EUR' });
    const b = oid();
    await Booking.collection.insertOne({ _id: b, paymentStatus: 'paid', payoutStatus: 'completed', sitterId: s._id, paidAt: new Date(),
      pricing: { totalPrice: 192, commission: 32, netPayout: 160, commissionRate: 0.2, currency: 'EUR' } });
    for (const w of [true, true]) {
      await WT.create({ userId: s._id, userRole: 'sitter', type: 'credit_booking', amount: 160, currency: 'EUR', status: 'completed', bookingId: b, balanceAfter: 160, meta: { withdrawable: w } });
    }
    const before = await WT.countDocuments();
    expect((await request(app).get('/admin/money-audit').set({ 'x-test-user': 'u1', 'x-test-role': 'sitter' })).status).toBe(403);
    const r = await request(app).get('/admin/money-audit').set({ 'x-test-user': 'a1', 'x-test-role': 'admin' });
    expect(r.status).toBe(200);
    expect(r.body.rules.find((x) => x.id === 'R1').count).toBe(1);
    expect(r.body.counts).toMatchObject({ bookings: 1, txs: 2 });
    expect(await WT.countDocuments()).toBe(before); // rien écrit
    expect((await Sitter.findById(s._id).lean()).walletBalance).toBe(320);
  });

  test('R11 (675) : index unique du journal présent → rien ; absent → une alerte ; base illisible → non vérifié, sans alerte', async () => {
    const WT = require('../src/models/WalletTransaction');
    const { ledgerKeyIndexRule675 } = require('../src/utils/moneyAudit2112');
    await WT.createIndexes();
    const get = async () => (await request(app).get('/admin/money-audit').set({ 'x-test-user': 'a1', 'x-test-role': 'admin' })).body;
    const ok = await get();
    expect(ok.rules.find((x) => x.id === 'R11')).toMatchObject({ count: 0, ok: true, checked: true });
    const before = ok.realAnomalies;
    await WT.collection.dropIndex({ userId: 1, idempotencyKey: 1 });
    const ko = await get();
    expect(ko.rules.find((x) => x.id === 'R11')).toMatchObject({ count: 1, ok: false, checked: true });
    expect(ko.realAnomalies).toBe(before + 1);
    await WT.createIndexes();
    expect((await get()).rules.find((x) => x.id === 'R11').count).toBe(0);
    const blind = await ledgerKeyIndexRule675({ collection: { indexes: async () => { throw new Error('hors ligne'); } } });
    expect(blind).toMatchObject({ count: 0, ok: false, checked: false });
  }, 30000); // 24/12 (BOB) — retire puis repose un index : plus de 5 s quand le Mac est chargé (rouge vu dans un passage complet)
});
