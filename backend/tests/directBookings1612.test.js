// 16/12/2026 (BOB) — une réservation faite depuis un profil, sans demande publiée, est visible dans l'admin
// (GET /admin/requests613/live → direct). Données fictives, base Mongo en mémoire.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, res, next) => { req.user = { id: 'a', role: req.headers['x-test-role'] || 'owner' }; return next(); },
  requireRole: (...roles) => (req, res, next) => (roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'forbidden' })),
  optionalAuth: (req, res, next) => next(),
}));
const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app;
beforeAll(async () => {
  mongo = await MongoMemoryServer.create(); await mongoose.connect(mongo.getUri());
  app = express(); app.use('/admin/requests613', require('../src/routes/adminRequestJourney613'));
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });

test('directe payée comptée ; liée à une demande, annulée, ou avec un compte interne : non', async () => {
  const ins = async (m, d) => (await require(`../src/models/${m}`).collection.insertOne(d)).insertedId;
  const o = await ins('Owner', { name: 'Carl Pierce', email: 'carl@example.org' });
  const s = await ins('Sitter', { name: 'Ann Wills', email: 'ann@example.org', city: 'Dallas' });
  const staff = await ins('Sitter', { name: 'Interne', email: 'x@example.org', isStaff: true });
  const now = new Date();
  const bk = (extra) => ins('Booking', { ownerId: o, sitterId: s, walkerId: null, petIds: [], serviceType: 'house_sitting', status: 'paid', paymentStatus: 'paid', paidAt: now, createdAt: now, pricing: { totalPrice: 192, commission: 32, currency: 'USD' }, ...extra });
  const direct = await bk({});
  const viaPost = await bk({});
  await ins('Application', { postId: new mongoose.Types.ObjectId(), bookingId: viaPost, ownerId: o, sitterId: s, status: 'accepted', createdAt: now });
  await bk({ status: 'cancelled', paymentStatus: 'cancelled' });
  await bk({ sitterId: staff });
  await bk({ status: 'agreed', paymentStatus: 'pending', paidAt: null });
  const r = await request(app).get('/admin/requests613/live').set('x-test-role', 'admin').expect(200);
  expect(r.body.direct).toMatchObject({ total: 2, paid: 1, paidToday: 1 });
  const p = r.body.direct.items.find((x) => x.paid);
  expect(p).toMatchObject({ bookingId: String(direct), owner: 'Carl', provider: 'Ann', city: 'Dallas', total: 192, commission: 32, currency: 'USD' });
  expect(JSON.stringify(r.body.direct)).not.toContain('@');
  const bd = await request(app).get('/admin/requests613/board').set('x-test-role', 'admin').expect(200);
  expect(bd.body.direct).toMatchObject({ total: 2, paid: 1 });
  await request(app).get('/admin/requests613/live').expect(403);
}, 60000);
