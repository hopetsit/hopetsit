// 02/12/2026 (BOB) — POST /admin/requests0410/:postId/relocate : demande publiée à Temecula (téléphone US + 92390)
// replacée à Villeneuve-la-Garenne. Essai à blanc par défaut, compte passé en France / euros. Base Mongo en mémoire.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, res, next) => { const id = req.headers['x-test-user']; if (!id) return res.status(401).json({ error: 'auth' }); req.user = { id, role: req.headers['x-test-role'] || 'owner' }; return next(); },
  requireRole: (...roles) => (req, res, next) => (roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'forbidden' })),
  optionalAuth: (req, res, next) => next(),
}));
jest.mock('../src/middleware/auditAdmin', () => ({ auditAdmin: (req, res, next) => next() }));
jest.mock('../src/utils/geocodePostal2310', () => ({
  cleanCode: (c) => String(c || '').replace(/\s/g, ''),
  geocodePostal: async (code, { country }) => (code === '92390' && country === 'FR' ? { city: 'Villeneuve-la-Garenne', lat: 48.927, lng: 2.3268, postalCode: '92390', country: 'FR' } : null),
  postalPlaces: async (code) => ({ failed: false, places: code === '75016' ? [{ city: 'Paris', country: 'FR', lat: 48.8572, lng: 2.263 }] : code === '88888' ? [{ city: 'A', country: 'FR', lat: 1, lng: 1 }, { city: 'B', country: 'FR', lat: 2, lng: 2 }] : [] }),
}));
const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app;
const ADMIN = { 'x-test-user': String(new mongoose.Types.ObjectId()), 'x-test-role': 'admin' };
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = express(); app.use(express.json());
  app.use('/admin/requests0410', require('../src/routes/adminRequests0410'));
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });

async function seed() {
  const db = mongoose.connection.db;
  const ownerId = new mongoose.Types.ObjectId(); const postId = new mongoose.Types.ObjectId();
  await db.collection('owners').insertOne({ _id: ownerId, name: 'Maria', email: 'maria@example.com', country: 'US', currency: 'USD', countryCode: '+1', city: 'Villeneuve-la-Garenne', location: { type: 'Point', coordinates: [2.3268, 48.927] } });
  await db.collection('posts').insertOne({ _id: postId, ownerId, postType: 'request', location: { city: 'Temecula', lat: 33.49, lng: -117.15, postalCode: '92390' } });
  // 23/12 (ZOE) — metaLeadId est obligatoire et unique : sans lui, le 2e contact était refusé dès que l'index était prêt à temps.
  const leadId = String(new mongoose.Types.ObjectId());
  await db.collection(require('../src/models/AdLead2210').collection.collectionName).insertOne({ _id: leadId, metaLeadId: leadId, postId, city: 'Temecula', country: 'US', lat: 33.49, lng: -117.15, email: 'maria@example.com' });
  return { db, ownerId, postId, leadId };
}

test('essai à blanc : rien écrit ; réel : demande, contact et compte passent en France', async () => {
  const { db, ownerId, postId, leadId } = await seed();
  const leadsColl = require('../src/models/AdLead2210').collection.collectionName;
  const dry = await request(app).post(`/admin/requests0410/${postId}/relocate`).set(ADMIN).send({ postalCode: '92390', country: 'FR' }).expect(200);
  expect(dry.body.dryRun).toBe(true);
  expect(dry.body.after.post.location.city).toBe('Villeneuve-la-Garenne');
  expect(dry.body.after.owner).toEqual({ country: 'FR', currency: 'EUR', countryCode: '+33', postalCode: '92390' });
  expect((await db.collection('posts').findOne({ _id: postId })).location.city).toBe('Temecula');

  await request(app).post(`/admin/requests0410/${postId}/relocate`).set(ADMIN).send({ postalCode: '92390', country: 'FR', dryRun: false }).expect(200);
  const p = await db.collection('posts').findOne({ _id: postId });
  expect(p.location).toEqual({ city: 'Villeneuve-la-Garenne', lat: 48.927, lng: 2.3268, postalCode: '92390' });
  const o = await db.collection('owners').findOne({ _id: ownerId });
  expect([o.country, o.currency, o.countryCode]).toEqual(['FR', 'EUR', '+33']);
  const l = await db.collection(leadsColl).findOne({ _id: leadId });
  expect([l.city, l.country]).toEqual(['Villeneuve-la-Garenne', 'FR']);
});

test('refus : non-admin, pays invalide, code introuvable', async () => {
  const { postId } = await seed();
  await request(app).post(`/admin/requests0410/${postId}/relocate`).set({ 'x-test-user': 'x', 'x-test-role': 'owner' }).send({ postalCode: '92390', country: 'FR' }).expect(403);
  await request(app).post(`/admin/requests0410/${postId}/relocate`).set(ADMIN).send({ postalCode: '92390', country: 'France' }).expect(400);
  await request(app).post(`/admin/requests0410/${postId}/relocate`).set(ADMIN).send({ postalCode: '99999', country: 'FR' }).expect(404);
});

test('ownerOnly : seul le compte change (pas de géocodage), même si le code est inconnu', async () => {
  const { db, ownerId, postId } = await seed();
  const r = await request(app).post(`/admin/requests0410/${postId}/relocate`).set(ADMIN).send({ postalCode: '99999', country: 'FR', ownerOnly: true, dryRun: false }).expect(200);
  expect(r.body.after.post).toEqual({});
  expect((await db.collection('posts').findOne({ _id: postId })).location.city).toBe('Temecula');
  const o = await db.collection('owners').findOne({ _id: ownerId });
  expect([o.country, o.currency, o.countryCode]).toEqual(['FR', 'EUR', '+33']);
});

test('15/12 — Nominatim muet : repli sur les codes postaux officiels ; plusieurs communes = refus ; owner:false = compte intact', async () => {
  const { db, ownerId, postId } = await seed();
  const url = `/admin/requests0410/${postId}/relocate`;
  await request(app).post(url).set(ADMIN).send({ postalCode: '88888', country: 'FR', dryRun: false }).expect(404);
  await request(app).post(url).set(ADMIN).send({ postalCode: '75016', country: 'FR', owner: false, dryRun: false }).expect(200);
  expect((await db.collection('posts').findOne({ _id: postId })).location).toMatchObject({ city: 'Paris', lat: 48.8572, lng: 2.263, postalCode: '75016' });
  expect((await db.collection('owners').findOne({ _id: ownerId })).country).toBe('US');
});
