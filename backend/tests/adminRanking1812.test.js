// 18/12/2026 (BOB) — « Avis et classement » : les bons noms, les bons comptes, les comptes de test à part. Base en mémoire.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, res, next) => { const role = req.headers['x-test-role']; if (!role) return res.status(401).json({ error: 'auth' }); req.user = { id: 'a', role }; return next(); },
  requireRole: (...roles) => (req, res, next) => (roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'forbidden' })),
  optionalAuth: (req, res, next) => next(),
}));
jest.mock('../src/middleware/auditAdmin', () => ({ auditAdmin: (req, res, next) => next() }));
const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const URL = '/admin/ranking-1812';
const id = () => new mongoose.Types.ObjectId();
const O = { craig: id(), zoe: id(), test: id(), curieux: id() };
const S = { alex: id(), lea: id(), equipe: id() };
const W = { tom: id() };
let mongo; let app;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  const db = mongoose.connection.db;
  app = express(); app.use(express.json());
  app.use(URL, require('../src/routes/adminRanking1812'));
  await db.collection('owners').insertMany([
    { _id: O.craig, name: 'Craig', email: 'craig@x.com', password: 'secret', mobile: '0612345678' }, { _id: O.zoe, name: 'Zoé', email: 'zoe@x.com' },
    { _id: O.test, name: 'Faux', email: 'a+test@x.com' }, { _id: O.curieux, name: 'Curieux', email: 'c@x.com' },
  ]);
  await db.collection('sitters').insertMany([
    { _id: S.alex, name: 'Alex', email: 'alex@x.com' }, { _id: S.lea, name: 'Léa', email: 'lea@x.com' },
    { _id: S.equipe, name: 'Équipe', email: 'juan@x.com', isStaff: true },
  ]);
  await db.collection('walkers').insertOne({ _id: W.tom, name: 'Tom', email: 'tom@x.com', status: 'banned' });
  const b = (ownerId, p, total, net, x = {}) => ({ ownerId, ...p, status: 'paid', paymentStatus: 'paid', pricing: { totalPrice: total, netPayout: net, currency: 'EUR' }, ...x });
  await db.collection('bookings').insertMany([
    b(O.craig, { sitterId: S.alex }, 192, 160),
    b(O.craig, { walkerId: W.tom }, 24, 20, { status: 'completed', pricing: { totalPrice: 24, netPayout: 20, currency: 'USD' } }),
    b(O.zoe, { sitterId: S.lea }, 60, 50, { status: 'refunded' }), // remboursée : ne compte pas
    b(O.zoe, { sitterId: S.lea }, 60, 50, { status: 'agreed', paymentStatus: 'pending' }), // pas payée : ne compte pas
    b(O.test, { sitterId: S.alex }, 500, 400), // test : à part
    b(O.craig, { sitterId: S.equipe }, 700, 600), // équipe : à part
  ]);
  await db.collection('posts').insertMany([
    { ownerId: O.zoe, postType: 'request' }, { ownerId: O.zoe, postType: 'request' }, { ownerId: O.zoe, postType: 'media' },
  ]);
  await db.collection('applications').insertMany([{ ownerId: O.zoe, sitterId: S.lea }, { ownerId: O.craig, sitterId: S.lea, walkerId: null }]);
  const r = (from, to, model, rating, x = {}) => ({ reviewerId: from, reviewerModel: 'Owner', revieweeId: to, revieweeModel: model, rating, comment: 'ok', hidden: false, reportedCount: 0, createdAt: new Date(), ...x });
  await db.collection('reviews').insertMany([
    r(O.craig, S.alex, 'Sitter', 5), r(O.zoe, S.alex, 'Sitter', 4), r(O.zoe, S.lea, 'Sitter', 5),
    r(O.craig, S.alex, 'Sitter', 1, { hidden: true, reportedCount: 2 }), // masqué : hors moyenne
    r(O.test, W.tom, 'Walker', 5), // test : à part
    r(id(), W.tom, 'Walker', 3), // auteur supprimé
  ]);
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
const get = async (q = '') => (await request(app).get(URL + q).set({ 'x-test-role': 'admin' }).expect(200)).body;
const by = (l, name) => l.find((u) => u.name === name);

test('réservé à l\'admin', async () => {
  await request(app).get(URL).expect(401);
  await request(app).get(URL).set({ 'x-test-role': 'owner' }).expect(403);
});

test('qui commande, qui garde : payées seulement, devises séparées, sans les tests', async () => {
  const d = await get();
  expect(d.owners.map((u) => u.name)).toEqual(['Craig', 'Zoé']); // Curieux n'a rien fait
  expect(d.owners[0]).toMatchObject({ paid: 2, completed: 1, amounts: { EUR: 192, USD: 24 } });
  expect(by(d.owners, 'Zoé')).toMatchObject({ paid: 0, requests: 2 });
  expect(by(d.sitters, 'Alex')).toMatchObject({ paid: 1, amounts: { EUR: 160 } });
  expect(by(d.sitters, 'Léa')).toMatchObject({ paid: 0, applications: 2 });
  expect(by(d.sitters, 'Équipe')).toBeUndefined();
  expect(by(d.walkers, 'Tom')).toMatchObject({ paid: 1, completed: 1, blocked: true });
});

test('notes : avis masqué et avis de test hors moyenne ; noms des deux côtés', async () => {
  const d = await get();
  expect(by(d.sitters, 'Alex')).toMatchObject({ reviews: 2, average: 4.5 });
  expect(by(d.walkers, 'Tom')).toMatchObject({ reviews: 1, average: 3 });
  expect(d.totals).toEqual({ reviews: 5, average: 4.25, reported: 1, hidden: 1 });
  expect(d.reviews.find((r) => r.hidden)).toMatchObject({ from: { name: 'Craig' }, to: { name: 'Alex' } });
  expect(d.reviews.find((r) => r.from.gone)).toMatchObject({ rating: 3, to: { name: 'Tom' } });
});

test('tests=1 les montre, avec leur étiquette', async () => {
  const d = await get('?tests=1');
  expect(by(d.owners, 'Faux')).toMatchObject({ test: true, paid: 1 });
  expect(by(d.sitters, 'Équipe').test).toBe(true);
  expect(d.reviews).toHaveLength(6);
});

test('aucun mot de passe ni téléphone dans la réponse', async () => {
  const txt = JSON.stringify(await get('?tests=1'));
  expect(txt).not.toMatch(/secret|password|0612345678|mobile/);
});
