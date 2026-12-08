// 08/12 (essai réel de Daniel : « Portefeuille / Retrait n'affiche pas que le promeneur a retiré ses sous »).
// L'admin ne montrait que les retraits « pending » et perdait le prestataire retombé à 0 €.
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
  optionalAuth: (req, res, next) => next(),
}));
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => ({ ok: true })) }));

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let john; let other;
const ADMIN = { 'x-test-user': 'admin1', 'x-test-role': 'admin' };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  const Walker = require('../src/models/Walker'); const Sitter = require('../src/models/Sitter');
  const WT = require('../src/models/WalletTransaction');
  await Promise.all([Walker.init(), Sitter.init(), WT.init()]);
  app = express(); app.use(express.json());
  app.use('/admin', require('../src/routes/adminRoutes'));
  // John : promeneur, crédité de 15 € puis a tout retiré → solde 0, pas d'IBAN en clair.
  john = await Walker.create({ name: 'John0812', email: 'john0812@example.org', password: 'MotDePasse0812!', walletBalance: 0 });
  other = await Sitter.create({ name: 'Rita0812', email: 'rita0812@example.org', password: 'MotDePasse0812!', walletBalance: 4 });
  await WT.create([
    { userId: john._id, userRole: 'walker', type: 'credit_booking', amount: 15, balanceAfter: 15, status: 'completed' },
    { userId: john._id, userRole: 'walker', type: 'debit_withdrawal', amount: -15, balanceAfter: 0, status: 'processing', withdrawalMethod: 'iban', referenceId: 'po_1' },
    { userId: other._id, userRole: 'sitter', type: 'debit_withdrawal', amount: -6, balanceAfter: 4, status: 'failed', withdrawalMethod: 'iban', failureReason: 'IBAN refusé' },
  ]);
}, 60000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });

test('GET /admin/wallet/withdrawals : tous les statuts, avec le nom et les totaux', async () => {
  const r = await request(app).get('/admin/wallet/withdrawals?days=30').set(ADMIN);
  expect(r.status).toBe(200);
  expect(r.body.count).toBe(2);
  const j = r.body.items.find((x) => x.userName === 'John0812');
  expect(j).toMatchObject({ amount: 15, status: 'processing', userRole: 'walker', method: 'iban', currentBalance: 0 });
  expect(r.body.totals).toMatchObject({ processing: 15, failed: 6, pending: 0, completed: 0 });
});

test('GET /admin/wallet/withdrawals : refusé sans droit admin', async () => {
  const r = await request(app).get('/admin/wallet/withdrawals').set({ 'x-test-user': 'u1', 'x-test-role': 'owner' });
  expect([401, 403]).toContain(r.status);
});

test('GET /admin/wallets : le promeneur à 0 € qui a tout retiré reste listé, avec gagné / retiré', async () => {
  const r = await request(app).get('/admin/wallets').set(ADMIN);
  expect(r.status).toBe(200);
  const j = r.body.wallets.find((w) => w.name === 'John0812');
  expect(j).toBeTruthy();
  expect(j).toMatchObject({ role: 'walker', balance: 0, credited: 15, withdrawn: 15 });
  expect(j.lastWithdrawalAt).toBeTruthy();
  const rita = r.body.wallets.find((w) => w.name === 'Rita0812');
  expect(rita.withdrawn).toBe(0); // un retrait échoué ne compte pas comme retiré
  expect(j.internal).toBe(false); // 08/12 nuit — drapeau « compte de test » toujours présent
});

test('GET /admin/provider-payouts : détail lisible (total, commission, net, dates, test interne, montant de retrait)', async () => {
  const Owner = require('../src/models/Owner');
  const Booking = require('../src/models/Booking');
  const owner = await Owner.create({ name: 'Dan0812', email: 'dan0812@example.org', password: 'MotDePasse0812!' });
  const paidAt = new Date('2026-12-08T18:44:10Z');
  await Booking.collection.insertOne({
    ownerId: owner._id, walkerId: john._id, sitterId: null, serviceType: 'dog_walking',
    date: '2026-12-08T19:00:00.000Z', serviceDay: '2026-12-08', timeSlot: '8:00 PM',
    paymentStatus: 'paid', payoutStatus: 'completed', paidAt, payoutAt: new Date('2026-12-08T18:50:10Z'),
    pricing: { totalPrice: 18, commission: 3, netPayout: 15, currency: 'EUR' },
    createdAt: paidAt, updatedAt: paidAt,
  });
  const r = await request(app).get('/admin/provider-payouts?role=all').set(ADMIN);
  expect(r.status).toBe(200);
  const p = r.body.bookingPayouts.find((x) => x.providerName === 'John0812');
  expect(p).toMatchObject({ role: 'walker', ownerName: 'Dan0812', total: 18, commission: 3, net: 15,
    payoutStatus: 'completed', serviceType: 'dog_walking', serviceDate: '2026-12-08', timeSlot: '8:00 PM' });
  expect(typeof p.ownerInternal).toBe('boolean');
  expect(p.paidAt).toBeTruthy(); expect(p.payoutAt).toBeTruthy();
  const w = r.body.withdrawals.find((x) => x.userName === 'John0812');
  expect(w).toMatchObject({ status: 'processing', role: 'walker' });
  expect('completedAt' in w).toBe(true);
});
