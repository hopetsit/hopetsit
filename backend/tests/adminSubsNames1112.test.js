// 11/12/2026 (ADA, build 661) — onglets admin PawFollow et PawSpot : nom + e-mail des abonnés lus en
// UNE requête par type de compte (avant : un findById par abonnement → ~70 s en production).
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
  optionalAuth: (req, res, next) => next(),
}));
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => ({ ok: true })) }));

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app;
const ADMIN = { 'x-test-user': 'admin1', 'x-test-role': 'admin' };
const DAY = 86400000;
const oid = () => new mongoose.Types.ObjectId();
const ids = { o1: oid(), o2: oid(), s1: oid(), w1: oid(), ghost: oid() };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  const Owner = require('../src/models/Owner');
  const Sitter = require('../src/models/Sitter');
  const Walker = require('../src/models/Walker');
  const UserSubscription = require('../src/models/UserSubscription');
  const { encrypt } = require('../src/utils/encryption');
  const now = Date.now();
  await Owner.collection.insertMany([
    { _id: ids.o1, name: 'Lea', email: encrypt('lea1112@example.org') },
    { _id: ids.o2, name: 'Max', email: 'max1112@example.org' }, // texte clair historique
  ]);
  await Sitter.collection.insertOne({ _id: ids.s1, name: 'Sam', email: encrypt('sam1112@example.org'), pawPoints: 40 });
  await Walker.collection.insertOne({ _id: ids.w1, name: 'Wen', email: encrypt('wen1112@example.org') });
  await UserSubscription.collection.insertMany([
    { userId: ids.o1, userModel: 'Owner', plan: 'monthly', currentPeriodEnd: new Date(now + 10 * DAY), pawspotExpiry: new Date(now + 20 * DAY), pawspotHistory: [{ days: 30 }] },
    { userId: ids.s1, userModel: 'Sitter', plan: 'yearly', currentPeriodEnd: new Date(now + 300 * DAY), pawspotExpiry: new Date(now + 5 * DAY), pawspotHistory: [{ days: 365 }] },
    { userId: ids.w1, userModel: 'Walker', plan: 'premium_monthly', premiumExpiry: new Date(now + 30 * DAY) },
    { userId: ids.o2, userModel: 'Inconnu', plan: 'monthly', currentPeriodEnd: new Date(now + 3 * DAY) }, // repli Owner
    { userId: ids.ghost, userModel: 'Sitter', plan: 'monthly', currentPeriodEnd: new Date(now + 2 * DAY), pawspotExpiry: new Date(now + 2 * DAY) }, // compte effacé
    { userId: ids.o1, userModel: 'Owner', plan: 'monthly', currentPeriodEnd: new Date(now - DAY) }, // expiré : absent
  ]);
  app = express();
  app.use(express.json());
  app.use('/admin', require('../src/routes/adminRoutes'));
}, 60000);
afterAll(async () => { await mongoose.disconnect(); await mongo.stop(); });

test('réservé à l\'admin', async () => {
  expect((await request(app).get('/admin/pawfollow-subscriptions')).status).toBe(401);
  expect((await request(app).get('/admin/pawspot-subscriptions').set({ 'x-test-user': 'u', 'x-test-role': 'sitter' })).status).toBe(403);
});

test('PawFollow : noms et e-mails retrouvés, repli Owner, compte effacé sans nom, compteurs inchangés', async () => {
  const r = await request(app).get('/admin/pawfollow-subscriptions').set(ADMIN);
  expect(r.status).toBe(200);
  const by = Object.fromEntries(r.body.rows.map((x) => [x.name + '|' + x.plan, x]));
  expect(by['Lea|monthly'].email).toBe('lea1112@example.org');
  expect(by['Sam|yearly'].email).toBe('sam1112@example.org');
  expect(by['Wen|premium_monthly']).toMatchObject({ role: 'walker', email: 'wen1112@example.org' });
  expect(by['Max|monthly']).toMatchObject({ role: 'inconnu', email: 'max1112@example.org' }); // rôle tel qu'avant
  expect(by['|monthly']).toMatchObject({ name: '', email: '', role: 'sitter' });
  expect(r.body.rows).toHaveLength(5);
  expect(r.body.counts.owner.monthly).toBe(1);
  expect(r.body.counts.sitter).toMatchObject({ yearly: 1, monthly: 1 });
  expect(r.body.counts.walker.premium).toBe(1);
  // tri par échéance décroissante, comme avant
  const exp = r.body.rows.map((x) => new Date(x.expiry).getTime());
  expect([...exp].sort((a, b) => b - a)).toEqual(exp);
});

test('PawSpot : noms et e-mails retrouvés, plans et classement inchangés', async () => {
  const r = await request(app).get('/admin/pawspot-subscriptions').set(ADMIN);
  expect(r.status).toBe(200);
  expect(r.body.rows.map((x) => [x.name, x.email, x.plan])).toEqual([
    ['Lea', 'lea1112@example.org', 'monthly'],
    ['Sam', 'sam1112@example.org', 'yearly'],
    ['', '', 'trial'],
  ]);
  expect(r.body.counts.owner.monthly).toBe(1);
  expect(r.body.counts.sitter).toMatchObject({ yearly: 1, trial: 1 });
  expect(r.body.leaderboard.map((x) => [x.name, x.points])).toEqual([['Sam', 40]]);
});

test('une seule requête par type de compte (plus de findById par abonnement)', async () => {
  const Owner = require('../src/models/Owner');
  const Sitter = require('../src/models/Sitter');
  const Walker = require('../src/models/Walker');
  const spies = [Owner, Sitter, Walker].map((M) => jest.spyOn(M, 'findById'));
  const r = await request(app).get('/admin/pawfollow-subscriptions').set(ADMIN);
  expect(r.status).toBe(200);
  for (const s of spies) { expect(s).not.toHaveBeenCalled(); s.mockRestore(); }
});
