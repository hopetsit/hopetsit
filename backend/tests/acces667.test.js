// 667 (BOB, Daniel 17/12 : « Paw Premium offert · encore 84 jours », jours calculés par le serveur) — accès en cours dans
// GET /users/me/benefits. Vraie base en mémoire, vraies routes (cadeau admin, essai PawSpot) ; seule l'authentification est simulée.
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
const { buildAccesses } = require('../src/services/accesses667');

const DAY = 86400000;
let mongo; let app; let Owner; let Sitter; let Walker; let UserSubscription; let n = 0;
const ADMIN = { 'x-test-user': 'admin1', 'x-test-role': 'admin' };
const as = (d, role) => ({ 'x-test-user': String(d._id), 'x-test-role': role });
const benefits = async (d, role) => (await request(app).get('/users/me/benefits').set(as(d, role))).body;
async function person(extra = {}) {
  n += 1; const base = { name: `Acces${n}`, email: `acces667_${n}@example.org`, password: 'MotDePasse667!' };
  return { o: await Owner.create({ ...base, ...extra }), s: await Sitter.create({ ...base }), w: await Walker.create({ ...base }) };
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  UserSubscription = require('../src/models/UserSubscription');
  app = express(); app.use(express.json());
  app.use('/admin', require('../src/routes/adminRoutes'));
  app.use('/pawspots', require('../src/routes/pawSpotRoutes'));
  app.use('/users', require('../src/routes/userRoutes'));
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });

describe('route', () => {
  test('rien en cours → liste vide, les anciens champs sont toujours là', async () => {
    const { o } = await person(); const b = await benefits(o, 'owner');
    expect(b.accesses).toEqual([]); expect(b).toHaveProperty('premiumExpiry', null); expect(b).toHaveProperty('pawFollowActive', false);
  });
  test('3 mois offerts par Daniel → « offert », 90 jours, le même sur les 3 profils, une seule ligne', async () => {
    const { o, s, w } = await person();
    expect((await request(app).post(`/admin/users/owner/${o._id}/premium-gift`).set(ADMIN).send({ months: 3 })).status).toBe(200);
    for (const [d, r] of [[o, 'owner'], [s, 'sitter'], [w, 'walker']]) {
      const { accesses } = await benefits(d, r);
      expect(accesses).toHaveLength(1);
      expect(accesses[0]).toMatchObject({ key: 'premium', origin: 'gift', daysLeft: 90 });
      expect(new Date(accesses[0].endsAt).getTime()).toBeGreaterThan(Date.now() + 89 * DAY);
    }
  });
  test('essai PawSpot de 7 jours → « essai »', async () => {
    const { o } = await person();
    await request(app).post('/pawspots/trial').set(as(o, 'owner'));
    expect((await benefits(o, 'owner')).accesses).toEqual([expect.objectContaining({ key: 'pawspot', origin: 'trial', daysLeft: 7 })]);
  });
  test('acheté sur le profil gardien → « acheté » aussi côté propriétaire (l’historique reste sur le gardien)', async () => {
    const { o, s } = await person(); const end = new Date(Date.now() + 30 * DAY);
    await UserSubscription.create({ userId: s._id, userModel: 'Sitter', plan: 'premium_monthly', status: 'active', currentPeriodEnd: end, pawspotExpiry: end, premiumExpiry: end,
      history: [{ plan: 'premium_monthly', paymentProvider: 'apple_iap', paymentId: 'a1', activatedAt: new Date(), expiresAt: end, intervalDays: 30 }] });
    expect((await benefits(o, 'owner')).accesses).toEqual([expect.objectContaining({ key: 'premium', origin: 'paid', daysLeft: 30 })]);
  });
  test('équipe → Premium sans date, jamais « offert » ni un nombre de jours', async () => {
    const { o } = await person({ isStaff: true });
    expect((await benefits(o, 'owner')).accesses[0]).toEqual({ key: 'premium', origin: null, daysLeft: null, endsAt: null });
  });
});

describe('origine : seulement si elle est certaine', () => {
  const now = new Date('2026-12-17T22:00:00Z'); const at = (d) => new Date(now.getTime() + d * DAY);
  const h = (paymentProvider, end, days, extra = {}) => ({ plan: 'premium_monthly', paymentProvider, activatedAt: at(end - days), expiresAt: at(end), intervalDays: days, ...extra });
  const one = (data) => buildAccesses(data, now)[0];
  test('un mois payé puis un cadeau → null', () => {
    expect(one({ premiumExpiry: at(120), subs: [{ history: [h('airwallex', 30, 30), h('admin_gift', 120, 90)] }] })).toMatchObject({ origin: null, daysLeft: 120 });
  });
  test('payé terminé, il ne reste que le cadeau → offert', () => {
    expect(one({ premiumExpiry: at(84), subs: [{ history: [h('airwallex', -2, 30), h('admin_gift', 84, 90)] }] })).toMatchObject({ origin: 'gift', daysLeft: 84 });
  });
  test('cadeau retiré, ou temps sans trace → null', () => {
    expect(one({ premiumExpiry: at(50), subs: [{ history: [h('admin_gift', 50, 90, { revokedAt: now })] }] }).origin).toBeNull();
    expect(one({ premiumExpiry: at(90), subs: [{ history: [h('airwallex', 30, 30)] }] }).origin).toBeNull();
    expect(one({ premiumExpiry: at(10), subs: [] }).origin).toBeNull();
  });
  test('membre d’une famille → origine inconnue ; titulaire → acheté', () => {
    const subs = [{ history: [{ plan: 'family', paymentProvider: 'airwallex', activatedAt: now, expiresAt: at(30), intervalDays: 30 }] }];
    expect(one({ familyExpiry: at(30), familyOwner: false, subs }).origin).toBeNull();
    expect(one({ familyExpiry: at(30), familyOwner: true, subs }).origin).toBe('paid');
  });
  test('ordre et doublons : un accès compris dans Premium n’est pas répété, sauf s’il dure plus longtemps', () => {
    const keys = (d) => buildAccesses({ subs: [], ...d }, now).map((a) => a.key);
    expect(keys({ premiumExpiry: at(30), pawFollowExpiry: at(30), pawspotExpiry: at(30), familyExpiry: at(5), boostExpiry: at(3), mapBoostExpiry: at(1) })).toEqual(['premium', 'family', 'boost', 'mapboost']);
    expect(keys({ premiumExpiry: at(30), pawFollowExpiry: at(200), pawspotExpiry: at(30) })).toEqual(['premium', 'pawfollow']);
    expect(keys({ pawFollowExpiry: at(-1), boostExpiry: at(-1) })).toEqual([]);
  });
  test('dernier jour : « 1 », jamais 0', () => { expect(one({ boostExpiry: new Date(now.getTime() + 60000), subs: [] }).daysLeft).toBe(1); });
});
