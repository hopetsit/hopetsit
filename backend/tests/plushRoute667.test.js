// 667 (Daniel, 15/12/2026 : « Oui, gratuit ») — « Y aller » vers une peluche : gratuit, sans abonnement, comme
// vers un ami. Seulement vers une vraie peluche du jour (pas une copie, pas une d'hier) et si le chemin mène à elle ;
// sinon la règle d'abonnement reste. Vraie base en mémoire, réseau coupé (le tracé retombe sur la ligne droite).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, res, next) => {
    const id = req.headers['x-test-user'];
    if (!id) return res.status(401).json({ error: 'auth' });
    req.user = { id, role: req.headers['x-test-role'] || 'owner' };
    return next();
  },
  requireRole: () => (req, res, next) => next(),
  optionalAuth: (req, res, next) => next(),
}));
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => ({ ok: true })) }));

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let Owner; let PawPlush; let me;
const Z = { lat: -35.2, lng: -30.4 }; // zone de test, loin de tout
const P = { lat: Z.lat + 0.004, lng: Z.lng + 0.003 };
const realFetch = global.fetch;

beforeAll(async () => {
  global.fetch = jest.fn(async () => { throw new Error('réseau coupé (test)'); });
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner');
  PawPlush = require('../src/models/PawPlush');
  await Owner.init(); await PawPlush.init();
  app = express();
  app.use(express.json());
  app.use('/pawspots', require('../src/routes/pawSpotRoutes'));
  me = await Owner.create({ name: 'Peluche 667', email: 'plushroute667@example.test', password: 'MotDePasse667!',
    location: { type: 'Point', coordinates: [Z.lng, Z.lat], city: 'Zone test', updatedAt: new Date() } });
}, 60000);
afterAll(async () => { global.fetch = realFetch; await mongoose.disconnect(); if (mongo) await mongo.stop(); });

const { dayKeyFor } = require('../src/services/plushService607');
let slot = 0;
const plush = (extra = {}) => PawPlush.create({
  cityKey: 'zone-test-667', day: dayKeyFor(P.lng, Date.now(), P.lat), slot: (slot++) % 5, type: 'puppy',
  location: { type: 'Point', coordinates: [P.lng, P.lat] }, ...extra,
});
const as = { 'x-test-user': '', 'x-test-role': 'owner' };
const go = (to, plushId) => request(app)
  .get(`/pawspots/directions?fromLat=${Z.lat}&fromLng=${Z.lng}&toLat=${to.lat}&toLng=${to.lng}&mode=walk${plushId ? `&plushId=${plushId}` : ''}`)
  .set({ ...as, 'x-test-user': String(me._id) });

beforeEach(async () => { await PawPlush.deleteMany({}); slot = 0; });

test('vers une peluche du jour, sans abonnement : 200 avec un tracé', async () => {
  const p = await plush();
  const r = await go(P, p._id);
  expect(r.status).toBe(200);
  expect(r.body.points.length).toBeGreaterThanOrEqual(2);
});

test('à quelques mètres de la peluche (GPS) : toujours gratuit', async () => {
  const p = await plush();
  const r = await go({ lat: P.lat + 0.0003, lng: P.lng }, p._id); // ~33 m
  expect(r.status).toBe(200);
});

test('sans peluche : la règle d’abonnement reste (402)', async () => {
  const r = await go(P);
  expect(r.status).toBe(402);
  expect(r.body.code).toBe('PAWFOLLOW_REQUIRED');
});

test('une peluche comme prétexte pour aller ailleurs : refusé', async () => {
  const p = await plush();
  const r = await go({ lat: P.lat + 0.01, lng: P.lng }, p._id); // ~1,1 km plus loin
  expect(r.status).toBe(403);
  expect(r.body.code).toBe('PLUSH_TOO_FAR');
});

test('peluche d’un autre jour, copie ou identifiant faux : refusé', async () => {
  const old = await plush({ day: '2020-01-01' });
  expect((await go(P, old._id)).body.code).toBe('PLUSH_EXPIRED');
  const orig = await plush();
  const copy = await plush({ copyOf: orig._id });
  expect((await go(P, copy._id)).body.code).toBe('PLUSH_NOT_FOUND');
  expect((await go(P, 'abc')).body.code).toBe('PLUSH_NOT_FOUND');
  expect((await go(P, new mongoose.Types.ObjectId())).status).toBe(403);
});
