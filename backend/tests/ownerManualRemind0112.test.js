process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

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



jest.mock('../src/middleware/auditAdmin', () => ({ auditAdmin: (req, res, next) => next() }));

// 0112 (BOB, Daniel : « rajoute-moi un bouton relance des propriétaires ») — relance MANUELLE depuis l'admin.
const mongoose = require('mongoose');
const express = require('express');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let Owner; let Sitter; let Pet; let Post; let Application; let Reminder;
const PASS = 'MotDePasseTest0112!';
const S = {};
const T0 = new Date('2026-12-01T09:00:00.000Z'); // 10 h à Paris
const at = (h) => new Date(T0.getTime() + h * 3600000);

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Pet = require('../src/models/Pet');
  Post = require('../src/models/Post'); Application = require('../src/models/Application'); Reminder = require('../src/models/CandidatesReminder2810');
  await Promise.all([Owner.init(), Sitter.init(), Pet.init(), Post.init(), Application.init(), Reminder.init()]);
  S.sitter = await Sitter.create({ name: 'Inès Petit', email: 'ines.relance0112@example.org', password: PASS, city: 'Paris', country: 'FR', currency: 'EUR', dailyRate: 18, verified: true, location: { type: 'Point', coordinates: [-30, -35] } });
  const mk = async (email, withApp = true) => {
    const o = await Owner.create({ name: 'Camille Durand', email, password: PASS, city: 'Paris', country: 'FR', currency: 'EUR', verified: true, location: { type: 'Point', coordinates: [2.35, 48.85] }, acceptedTerms: true, appLocale: 'fr' });
    const pet = await Pet.create({ ownerId: o._id, petName: 'Rex', petType: 'dog' });
    const post = await Post.collection.insertOne({ ownerId: o._id, postType: 'request', status: 'open', dateMode: 'tbd', serviceTypes: ['house_sitting'], city: 'Paris', body: 'Garde', petIds: [pet._id], createdAt: at(-100), location: { type: 'Point', coordinates: [2.35, 48.85] } });
    if (withApp) {
      await Application.collection.insertOne({ ownerId: o._id, sitterId: S.sitter._id, postId: post.insertedId, petIds: [pet._id], serviceType: 'house_sitting', status: 'pending', createdAt: at(-50), updatedAt: at(-50), pricing: { indicative: true, appliedRate: 18, unit: 'day', currency: 'EUR', commissionRate: 0.2 } });
    }
    return { owner: o, postId: post.insertedId };
  };
  S.real = await mk('camille.relance0112@example.org');
  S.test = await mk('camille+test0112@example.org');
  S.empty = await mk('paul.relance0112@example.org', false);
}, 180000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

const svc = () => require('../src/services/ownerManualRemind0112');
const SENT = [];
const send = jest.fn(async (m) => { SENT.push(m); return { sent: true }; });
const one = (id, h, extra = {}) => svc().remindOne(String(id), { now: at(h), send, ...extra });

describe('relance manuelle des propriétaires 0112', () => {
  test('simulation : rien d’écrit ni d’envoyé ; compte +test et demande sans candidat refusés avec une raison lisible', async () => {
    const sim = await one(S.real.postId, 0, { dryRun: true });
    expect(sim).toMatchObject({ wouldSend: true, slot: 'm1', candidates: 1, sent: false });
    expect(await Reminder.countDocuments({})).toBe(0);
    expect(send).not.toHaveBeenCalled();
    expect(await one(S.test.postId, 0)).toMatchObject({ sent: false, reason: 'test' });
    const e = await one(S.empty.postId, 0);
    expect(e).toMatchObject({ sent: false, reason: 'no_candidate' });
    expect(e.message).toMatch(/Aucun gardien/);
    expect(await one('pas-un-id', 0)).toMatchObject({ sent: false, reason: 'not_found' });
  });

  test('envoi : même e-mail que la relance 2810 ; pas deux fois en 48 h ; jamais la nuit ; 3 au maximum', async () => {
    const r = await one(S.real.postId, 0);
    expect(r).toMatchObject({ sent: true, slot: 'm1', manualDone: 1 });
    expect(SENT).toHaveLength(1);
    expect(SENT[0]).toMatchObject({ userId: String(S.real.owner._id), role: 'owner', templateType: 'application_new_2610' });
    expect(await one(S.real.postId, 30)).toMatchObject({ sent: false, reason: 'recent_manual' });
    expect(await one(S.real.postId, 48 + 12)).toMatchObject({ sent: false, reason: 'night' }); // 22 h à Paris
    expect(await one(S.real.postId, 48 + 1)).toMatchObject({ sent: true, slot: 'm2' });
    expect(await one(S.real.postId, 96 + 2)).toMatchObject({ sent: true, slot: 'm3', manualDone: 3 });
    expect(await one(S.real.postId, 200)).toMatchObject({ sent: false, reason: 'max_manual' });
    expect(SENT).toHaveLength(3);
  });

  test('rien si une relance automatique est partie il y a moins de 24 h ; les relances manuelles ne mangent pas le plafond automatique', async () => {
    await Reminder.deleteMany({});
    await Reminder.create({ postId: S.real.postId, slot: 'e1', ownerId: S.real.owner._id, candidates: 1, createdAt: at(-5) });
    expect(await one(S.real.postId, 0)).toMatchObject({ sent: false, reason: 'recent_any' });
    expect(await one(S.real.postId, 24)).toMatchObject({ sent: true, slot: 'm1' }); // 10 h à Paris le lendemain
    const auto = require('../src/services/candidatesReminder2810');
    await Reminder.create({ postId: S.real.postId, slot: 'm2', ownerId: S.real.owner._id, candidates: 1, createdAt: at(-200) });
    const sim = await auto.runCandidatesReminders({ now: at(24 + 50), send, dryRun: true });
    expect(sim.wouldSend).toEqual([expect.objectContaining({ postId: String(S.real.postId), slot: 'e2' })]);
  });

  test('échec d’envoi : la place est libérée (marquée failed), la relance suivante peut repartir', async () => {
    await Reminder.deleteMany({});
    const bad = jest.fn(async () => ({ sent: false, reason: 'unsubscribed' }));
    const r = await svc().remindOne(String(S.real.postId), { now: at(0), send: bad });
    expect(r.sent).toBe(false);
    expect(r.reason).toMatch(/^not_sent/);
    expect(await Reminder.countDocuments({ status: 'failed' })).toBe(1);
    expect(await one(S.real.postId, 1)).toMatchObject({ sent: true, slot: 'm1' });
  });

  test('« Relancer tous » : simulation puis envoi, seulement les vrais propriétaires avec un gardien en attente', async () => {
    await Reminder.deleteMany({});
    const sim = await svc().remindAll({ now: at(0), send, dryRun: true });
    expect(sim.wouldSend.map((x) => x.postId)).toEqual([String(S.real.postId)]);
    expect(sim.skipped).toMatchObject({ test: 1, no_candidate: 1 });
    const r = await svc().remindAll({ now: at(0), send });
    expect(r.sent).toHaveLength(1);
    const st = await svc().statusFor([String(S.real.postId), String(S.test.postId)]);
    expect(st[String(S.real.postId)]).toMatchObject({ manual: 1 });
    expect(st[String(S.test.postId)]).toBeUndefined();
  });

  test('coupée par OWNER_MANUAL_REMIND_0112=off', async () => {
    process.env.OWNER_MANUAL_REMIND_0112 = 'off';
    expect(await one(S.real.postId, 500)).toMatchObject({ sent: false, reason: 'off' });
    delete process.env.OWNER_MANUAL_REMIND_0112;
  });

  test('routes admin : réservées à l’admin ; simulation et statut', async () => {
    const app = express(); app.use(express.json());
    app.use('/admin/owner-remind-0112', require('../src/routes/adminOwnerRemind0112'));
    await request(app).get('/admin/owner-remind-0112').set('x-test-user', String(S.real.owner._id)).expect(403);
    const sim = await request(app).get('/admin/owner-remind-0112').set('x-test-user', 'a').set('x-test-role', 'admin').expect(200);
    expect(sim.body).toHaveProperty('wouldSend');
    const st = await request(app).get(`/admin/owner-remind-0112/status?ids=${S.real.postId}`).set('x-test-user', 'a').set('x-test-role', 'admin').expect(200);
    expect(st.body.status[String(S.real.postId)]).toMatchObject({ manual: 1 });
    const dry = await request(app).post(`/admin/owner-remind-0112/${S.empty.postId}`).send({ dryRun: true }).set('x-test-user', 'a').set('x-test-role', 'admin').expect(200);
    expect(dry.body).toMatchObject({ sent: false, reason: 'no_candidate' });
  });
});
