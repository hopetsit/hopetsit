// 16/12/2026 (BOB, cas Nina : demande du 27/03, vraies dates 10 → 24/03, 2 chiens) — une demande DÉJÀ datée dont les
// dates changent recalcule aussi les candidatures déjà chiffrées ; l'admin peut corriger dates et nombre d'animaux
// (POST /admin/requests0410/:postId/set-dates, essai à blanc par défaut). Base Mongo en mémoire, aucun envoi réel.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

jest.mock('../src/services/airwallexService', () => {
  const actual = jest.requireActual('../src/services/airwallexService');
  return {
    ...actual,
    findOrCreateCustomer: jest.fn(async ({ userId }) => ({ id: `cus_test_${userId}` })),
    findCustomerByMerchantId: jest.fn(async () => null),
    retrieveCustomer: jest.fn(async (id) => ({ id })),
    listAllPaymentConsents: jest.fn(async () => []),
    listPaymentMethods: jest.fn(async () => []),
    createPlatformPaymentIntent: jest.fn(async (body) => ({ id: 'int_620', client_secret: 'cs', status: 'REQUIRES_PAYMENT_METHOD', amount: body.amount / 100, currency: body.currency })),
    retrievePaymentIntent: jest.fn(async (id) => ({ id })),
    cancelPaymentIntent: jest.fn(async (id) => ({ id, status: 'CANCELLED' })),
  };
});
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
jest.mock('../src/middleware/auditAdmin', () => ({ auditAdmin: (req, res, next) => next() }));
const MAILS = [];
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async (to, subject, text) => { MAILS.push({ to, subject, text: String(text || '') }); return { messageId: 'mock' }; }), sendTemplatedEmail: jest.fn(async () => ({})) };
});
const PUSHES = [];
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async (m) => { PUSHES.push(m); return { successCount: m.tokens.length, failureCount: 0, responses: [] }; }) }) }));
jest.mock('../src/sockets', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0) }));
jest.mock('../src/sockets/emitter', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0), isUserOnline: jest.fn(async () => false), isConversationOpenFor: jest.fn(async () => false) }));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: jest.fn(async () => ({})) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));
jest.mock('../src/services/paymentAlert0410', () => new Proxy({}, { get: () => jest.fn(async () => null) }));
jest.mock('../src/utils/geocodeCity', () => ({
  baseCityName: (c) => String(c || ''), geocodeCity: jest.fn(async () => null), peekCity: () => undefined, warmCities: () => {}, ensureAnchorsLoaded: async () => {},
}));

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { calme } = require('./helpers2312/calme');

const inDays = (n) => new Date(Date.now() + n * 86400000);
const day = (n) => { const d = inDays(n); return `${d.toISOString().slice(0, 10)}T00:00:00.000Z`; };
let mongo; let app;
let Owner; let Sitter; let Walker; let Pet; let Post; let Application; let Booking; let Notification;
const PASS = 'MotDePasseTest620!';
const ZONE = { type: 'Point', coordinates: [-30, -35] };
const LOC = { city: 'Zone test', lat: -35, lng: -30 };
const hdr = (id, role) => ({ 'x-test-user': String(id), 'x-test-role': role, 'X-App-Version': '23.1.589+620' });
const ADMIN = { 'x-test-user': String(new mongoose.Types.ObjectId()), 'x-test-role': 'admin' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const bell = async (ownerId, type) => { for (let i = 0; i < 30; i += 1) { await wait(100); const n = await Notification.find({ recipientId: ownerId, type }).lean(); if (n.length) return n; } return []; }; // eslint-disable-line no-await-in-loop

const S = {};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  Pet = require('../src/models/Pet'); Post = require('../src/models/Post'); Application = require('../src/models/Application');
  Booking = require('../src/models/Booking'); Notification = require('../src/models/Notification');
  require('../src/models/AdLead2210'); require('../src/models/PostDatesReminder620');
  await Promise.all([Owner.init(), Sitter.init(), Walker.init(), Pet.init(), Post.init(), Application.init(), Booking.init(), Notification.init()]);

  S.owner = await Owner.create({ name: 'Camille Durand', email: 'zoe620+owner@example.test', password: PASS, city: 'Zone test', country: 'FR', currency: 'EUR', verified: true, location: ZONE, acceptedTerms: true, appLocale: 'fr' });
  S.pet = await Pet.create({ ownerId: S.owner._id, petName: 'Rex', petType: 'dog' });
  S.sitter = await Sitter.create({ name: 'Inès Petit', email: 'zoe620+sitter@example.test', password: PASS, city: 'Zone test', country: 'FR', currency: 'EUR', dailyRate: 18, visitRate: 12, visitDurationMinutes: 30, verified: true, location: ZONE, service: ['house_sitting', 'home_visit'] });
  S.sitterNoVisit = await Sitter.create({ name: 'Léa Noir', email: 'zoe620+sitter2@example.test', password: PASS, city: 'Zone test', country: 'FR', currency: 'EUR', hourlyRate: 10, dailyRate: 80 /* 2511 : plus de repli « heure × 8 » */, verified: true, location: ZONE });
  S.walker = await Walker.create({ name: 'Paul Promeneur', email: 'zoe620+walker@example.test', password: PASS, city: 'Zone test', country: 'FR', currency: 'EUR', verified: true, location: ZONE, walkRates: [{ durationMinutes: 30, basePrice: 10, currency: 'EUR', enabled: true }] });

  app = express();
  app.use(express.json());
  const adLeads = require('../src/routes/adLeads2210');
  app.use('/admin/ad-leads', adLeads.adminRouter); app.use('/ad-leads', adLeads);
  app.use('/posts', require('../src/routes/postRoutes'));
  app.use('/admin/requests0410', require('../src/routes/adminRequests0410'));
  app.use('/applications', require('../src/routes/applicationRoutes'));
  app.use('/app-config', require('../src/routes/appConfigRoutes'));
  app.use('/pricing', require('../src/routes/pricingRoutes'));
  app.use('/users', require('../src/routes/userRoutes'));
  app.use('/sitters', require('../src/routes/sitterRoutes'));
}, 180000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);


const newPost = async (a, b, extra = {}) => {
  const p = await Post.create({ ownerId: S.owner._id, postType: 'request', body: 'Garde, zone test.', serviceTypes: ['house_sitting'], serviceLocation: 'at_owner', location: LOC, dateMode: 'exact', startDate: new Date(day(a)), endDate: new Date(day(b)), dayOnly: true, animalCount: 1, animalTypes: ['dog'], ...extra });
  const app1 = await Application.create({ postId: p._id, ownerId: S.owner._id, sitterId: S.sitter._id, petIds: [S.pet._id], status: 'pending', serviceType: 'house_sitting', timeSlot: 'flexible', serviceDate: p.startDate, startDate: p.startDate, endDate: p.endDate, pricing: { basePrice: 18, totalPrice: 21.6, commission: 3.6, netPayout: 18, commissionRate: 0.2, appliedRate: 18, quantity: 1, unit: 'day', pricingTier: 'daily', indicative: false, currency: 'EUR' } });
  return { p, app1 };
};
const price = async (id) => (await Application.findById(id).lean()).pricing;

test('propriétaire : 1 jour → 15 jours, le prix déjà chiffré suit (18 × 15 + 20 % = 324)', async () => {
  const { p, app1 } = await newPost(40, 40);
  const r = await request(app).patch(`/posts/${p._id}`).set(hdr(S.owner._id, 'owner')).send({ dateMode: 'exact', startDate: day(40), endDate: day(54) }).expect(200);
  expect((await price(app1._id)).totalPrice).toBe(324);
  expect(r.body.repricedApplications).toBe(1);
  const a = await Application.findById(app1._id).lean();
  expect(new Date(a.endDate).toISOString()).toBe(day(54));
}, 60000);

test('propriétaire : modification sans changement de dates → aucun recalcul', async () => {
  const { p, app1 } = await newPost(41, 41);
  const r = await request(app).patch(`/posts/${p._id}`).set(hdr(S.owner._id, 'owner')).send({ notes: 'rien', startDate: day(41), endDate: day(41) }).expect(200);
  expect(r.body.repricedApplications).toBeUndefined();
  expect((await price(app1._id)).totalPrice).toBe(21.6);
}, 60000);

test('propriétaire : dates changées puis candidat choisi → réservation au prix des nouvelles dates', async () => {
  const { p, app1 } = await newPost(60, 60);
  await request(app).patch(`/posts/${p._id}`).set(hdr(S.owner._id, 'owner')).send({ dateMode: 'exact', startDate: day(60), endDate: day(74) }).expect(200);
  const r = await request(app).post(`/applications/${app1._id}/respond`).set(hdr(S.owner._id, 'owner')).send({ action: 'accept' });
  expect(r.status).toBe(200);
  const b = await Booking.findById((await Application.findById(app1._id).lean()).bookingId).lean();
  expect(b.pricing.totalPrice).toBe(324);
  expect(new Date(b.endDate).toISOString()).toBe(day(74));
}, 60000);

test('admin set-dates : essai à blanc, puis réel — dates, animaux, prix ; personne prévenu', async () => {
  const { p, app1 } = await newPost(80, 80);
  const before = await calme(() => Notification.countDocuments({}));
  const url = `/admin/requests0410/${p._id}/set-dates`;
  const b = { startDate: day(62).slice(0, 10), endDate: day(76).slice(0, 10), animalCount: 2 };
  const dry = await request(app).post(url).set(ADMIN).send(b).expect(200);
  expect(dry.body.dryRun).toBe(true);
  expect((await Post.findById(p._id).lean()).animalCount).toBe(1);
  expect((await price(app1._id)).totalPrice).toBe(21.6);
  MAILS.length = 0;
  const r = await request(app).post(url).set(ADMIN).send({ ...b, dryRun: false }).expect(200);
  expect(r.body.after).toMatchObject({ startDate: day(62), endDate: day(76), animalCount: 2 });
  expect(r.body.after.applications[0]).toMatchObject({ total: 324, quantity: 15 });
  await wait(500);
  expect(await Notification.countDocuments({})).toBe(before);
  expect(MAILS.length).toBe(0);
}, 60000);

test('admin set-dates : refus (non-admin, dates fausses, passées, promenade, déjà payé)', async () => {
  const { p } = await newPost(90, 90);
  const url = `/admin/requests0410/${p._id}/set-dates`;
  const ok = { startDate: day(91).slice(0, 10), endDate: day(92).slice(0, 10), dryRun: false };
  await request(app).post(url).set(hdr(S.owner._id, 'owner')).send(ok).expect(403);
  await request(app).post(url).set(ADMIN).send({ ...ok, endDate: '2027-02-31' }).expect(400);
  await request(app).post(url).set(ADMIN).send({ ...ok, startDate: '2020-01-01' }).expect(400);
  await request(app).post(url).set(ADMIN).send({ ...ok, animalCount: 0 }).expect(400);
  await Post.updateOne({ _id: p._id }, { $set: { serviceTypes: ['dog_walking'] } });
  await request(app).post(url).set(ADMIN).send(ok).expect(400);
  const bk = new mongoose.Types.ObjectId();
  await mongoose.connection.db.collection('bookings').insertOne({ _id: bk, status: 'paid', paymentStatus: 'paid' });
  await Post.updateOne({ _id: p._id }, { $set: { serviceTypes: ['house_sitting'], reservedBy: { bookingId: bk } } });
  await request(app).post(url).set(ADMIN).send(ok).expect(409);
}, 60000);

describe('une offre faite reste une offre (Daniel, 16/12)', () => {
  const setRate = (o) => Sitter.updateOne({ _id: S.sitter._id }, { $set: o });
  afterEach(() => Sitter.updateOne({ _id: S.sitter._id }, { $set: { dailyRate: 18 }, $unset: { weeklyRate: 1 } }));

  test('tarif monté 18 → 50 puis dates changées : 18 × 15 + 20 % = 324', async () => {
    const { p, app1 } = await newPost(100, 100);
    await setRate({ dailyRate: 50 });
    await request(app).patch(`/posts/${p._id}`).set(hdr(S.owner._id, 'owner')).send({ dateMode: 'exact', startDate: day(100), endDate: day(114) }).expect(200);
    expect(await price(app1._id)).toMatchObject({ appliedRate: 18, quantity: 15, totalPrice: 324, commission: 54, netPayout: 270 });
  }, 60000);

  test('tarif monté puis candidat choisi, sans changer les dates : le prix vu est le prix réservé', async () => {
    const { app1 } = await newPost(120, 120);
    await setRate({ dailyRate: 50 });
    const r = await request(app).post(`/applications/${app1._id}/respond`).set(hdr(S.owner._id, 'owner')).send({ action: 'accept' });
    expect(r.status).toBe(200);
    const b = await Booking.findById((await Application.findById(app1._id).lean()).bookingId).lean();
    expect(b.pricing).toMatchObject({ totalPrice: 21.6, commission: 3.6, netPayout: 18 });
  }, 60000);

  test('ancien prix incohérent (2,70 € pour 18 €/jour) : toujours corrigé au choix', async () => {
    const { app1 } = await newPost(140, 140);
    await Application.updateOne({ _id: app1._id }, { $set: { 'pricing.appliedRate': 2.25, 'pricing.basePrice': 2.25, 'pricing.totalPrice': 2.7, 'pricing.unit': '', 'pricing.quantity': null } });
    await request(app).post(`/applications/${app1._id}/respond`).set(hdr(S.owner._id, 'owner')).send({ action: 'accept' }).expect(200);
    expect((await price(app1._id)).totalPrice).toBe(21.6);
  }, 60000);

  test('règle du tarif annoncé : unité, durée de balade, tarif semaine, heure × 8', () => {
    const { priceApplication } = require('../src/services/applicationRepricing620');
    const post = { serviceTypes: ['house_sitting'], serviceLocation: 'at_owner', dateMode: 'exact', startDate: new Date(day(10)), endDate: new Date(day(24)) };
    const run = (pricing, provider, o = {}) => priceApplication({ application: { serviceType: 'house_sitting', pricing: { currency: 'EUR', commissionRate: 0.2, ...pricing }, duration: o.duration }, post: o.post || post, provider: { currency: 'EUR', ...provider }, providerRole: o.role || 'sitter' }).basePrice;
    const one = (rate, unit = 'day') => ({ appliedRate: rate, unit, quantity: 1, basePrice: rate });
    expect(run(one(35), { dailyRate: 50, weeklyRate: 400 })).toBe(525);
    expect(run({ appliedRate: 50, unit: 'day', quantity: 7, basePrice: 300, weeklyApplied: true, weeklyRate: 300 }, { dailyRate: 60, weeklyRate: 400 })).toBe(650);
    expect(run(one(80), { dailyRate: 50, hourlyRate: 10 })).toBe(750);
    expect(run(one(12, 'visit'), { dailyRate: 50 })).toBe(750);
    const walk = { ...post, serviceTypes: ['dog_walking'], walkDurationMinutes: 60, endDate: post.startDate };
    const w = { walkRates: [{ durationMinutes: 30, basePrice: 14, currency: 'EUR', enabled: true }, { durationMinutes: 60, basePrice: 22, currency: 'EUR', enabled: true }] };
    expect(run(one(20, 'walk'), w, { post: walk, role: 'walker', duration: 60 })).toBe(20);
    expect(run(one(10, 'walk'), w, { post: walk, role: 'walker', duration: 30 })).toBe(22);
  });

  test('admin restoreRates : 50 → 18, jamais à la hausse', async () => {
    const { p, app1 } = await newPost(160, 174);
    await Application.updateOne({ _id: app1._id }, { $set: { 'pricing.appliedRate': 50, 'pricing.quantity': 15, 'pricing.basePrice': 750, 'pricing.totalPrice': 900 } });
    const url = `/admin/requests0410/${p._id}/set-dates`;
    const b = { startDate: day(160).slice(0, 10), endDate: day(174).slice(0, 10), dryRun: false };
    const up = await request(app).post(url).set(ADMIN).send({ ...b, restoreRates: [{ applicationId: String(app1._id), rate: 70 }] }).expect(200);
    expect(up.body.restored).toEqual([]);
    const r = await request(app).post(url).set(ADMIN).send({ ...b, restoreRates: [{ applicationId: String(app1._id), rate: 18 }] }).expect(200);
    expect(r.body.after.applications[0].total).toBe(324);
    expect(await price(app1._id)).toMatchObject({ appliedRate: 18, commission: 54, netPayout: 270 });
  }, 60000);
});
