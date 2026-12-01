// 651 (PAM, 01/12/2026, ordre de Daniel « build 651 ») — défaut vu par ZOE le 30/11 : le PROMENEUR (et le
// gardien) ne pouvait répondre à la proposition de prix du propriétaire QUE par le lien signé de l'e-mail.
// Route ajoutée : POST /applications/:id/price-offer/answer { answer } (sitter / walker, SA candidature).
// Même préparation que tests/priceOffer2211.test.js (vraie base Mongo en mémoire, vraie app Express,
// zone fictive -35 / -30, aucun envoi réel).
// VRAIE base Mongo en mémoire, VRAIE application Express. Zone fictive lat -35 / lng -30. Aucun envoi réel.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
delete process.env.PRICE_OFFER_2211;
delete process.env.PRICE_OFFER_EMAIL_UNVERIFIED;
delete process.env.PUBLIC_API_URL;

const INTENTS = [];
jest.mock('../src/services/airwallexService', () => {
  const actual = jest.requireActual('../src/services/airwallexService');
  return {
    ...actual,
    findOrCreateCustomer: jest.fn(async ({ userId }) => ({ id: `cus_test_${userId}` })),
    findCustomerByMerchantId: jest.fn(async () => null),
    retrieveCustomer: jest.fn(async (id) => ({ id })),
    listAllPaymentConsents: jest.fn(async () => []),
    listPaymentMethods: jest.fn(async () => []),
    createPlatformPaymentIntent: jest.fn(async (body) => { INTENTS.push(body); return { id: `int_2211_${INTENTS.length}`, client_secret: 'cs', status: 'REQUIRES_PAYMENT_METHOD', amount: body.amount / 100, currency: body.currency }; }),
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
  return {
    ...actual,
    sendEmail: jest.fn(async (to, subject, text, html) => { MAILS.push({ to: String(to || '').toLowerCase(), subject: String(subject || ''), text: String(text || ''), html: String(html || '') }); return { messageId: 'mock' }; }),
    sendTemplatedEmail: jest.fn(async () => ({})),
  };
});
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/sockets', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0) }));
jest.mock('../src/sockets/emitter', () => ({
  emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0), emitToConversation: jest.fn(), emitChatMessage: jest.fn(), touchConversationOpen: jest.fn(),
  buildPresenceIndex: jest.fn(async () => new Map()), isIdentityOnline: jest.fn(() => false), isUserOnline: jest.fn(async () => false), isConversationOpenFor: jest.fn(async () => false),
}));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: jest.fn(async () => ({})) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));
jest.mock('../src/services/paymentAlert0410', () => new Proxy({}, { get: () => jest.fn(async () => null) }));
jest.mock('../src/utils/geocodeCity', () => ({
  baseCityName: (c) => String(c || ''), geocodeCity: jest.fn(async () => null), peekCity: () => undefined, warmCities: () => {}, ensureAnchorsLoaded: async () => {},
}));

const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const inDays = (n) => new Date(Date.now() + n * 86400000);
const day = (n) => `${inDays(n).toISOString().slice(0, 10)}T00:00:00.000Z`;
let mongo; let app;
let Owner; let Sitter; let Walker; let Pet; let Post; let Application; let Booking; let Message;
const PASS = 'MotDePasseTest2211!';
const ZONE = { type: 'Point', coordinates: [-30, -35] };
const LOC = { city: 'Zone test', lat: -35, lng: -30 };
const API = '/api/v1';
const hdr = (id, role) => ({ 'x-test-user': String(id), 'x-test-role': role, 'X-App-Version': '23.1.590+621' });
const ADMIN = { 'x-test-user': String(new mongoose.Types.ObjectId()), 'x-test-role': 'admin' };
const S = {};

const svc = () => require('../src/services/priceOffer2211');
const settle = async () => { await svc().effects(); };
const offer = async (appId, amount, who = S.ownerUs) => {
  const r = await request(app).post(`${API}/applications/${appId}/price-offer`).set(hdr(who._id, 'owner')).send({ amount });
  await settle();
  return r;
};
// D'autres e-mails (candidature reçue, candidature acceptée…) partent en arrière-plan, sans être attendus :
// on cherche toujours NOS e-mails par destinataire ET par objet, jamais « le dernier reçu ».
const mailsTo = (email, subject = /./) => MAILS.filter((m) => m.to === email && subject.test(m.subject));
const OFFER_MAIL = /^(Price offer|Proposition de prix)/;
const ANSWER_MAIL = /(accepted your price|prefers to keep their price|a accepté ton prix|préfère garder son prix)/;
const ours = () => MAILS.filter((m) => OFFER_MAIL.test(m.subject) || ANSWER_MAIL.test(m.subject)).length;
const tokenIn = (html) => { const m = String(html).match(/\/price-offer\/([A-Za-z0-9_.%-]+)/); return m ? decodeURIComponent(m[1]) : ''; };
const page = (token) => `${API}/price-offer/${token}`;
const formActions = (html) => [...String(html).matchAll(/action="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'));
const fresh = (id) => Application.findById(id).lean();

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  Pet = require('../src/models/Pet'); Post = require('../src/models/Post'); Application = require('../src/models/Application');
  Booking = require('../src/models/Booking'); Message = require('../src/models/Message');
  require('../src/models/Block');
  await Promise.all([Owner.init(), Sitter.init(), Walker.init(), Pet.init(), Post.init(), Application.init(), Booking.init()]);
  app = require('../src/app');
  const fr = { password: PASS, city: 'Zone test', country: 'FR', currency: 'EUR', verified: true, location: ZONE, appLocale: 'fr' };
  const us = { password: PASS, city: 'Zone test', country: 'US', currency: 'USD', verified: true, location: ZONE, appLocale: 'en' };
  S.owner = await Owner.create({ ...fr, name: 'Karine Essai', email: 'prix2211.karine@example.org', acceptedTerms: true });
  S.ownerUs = await Owner.create({ ...us, name: 'Lillian Essai', email: 'prix2211.lillian@example.org', acceptedTerms: true });
  S.other = await Owner.create({ ...fr, name: 'Autre Essai', email: 'prix2211.autre@example.org', acceptedTerms: true });
  S.pet = await Pet.create({ ownerId: S.owner._id, petName: 'Rex', petType: 'dog' });
  S.petUs = await Pet.create({ ownerId: S.ownerUs._id, petName: 'Max', petType: 'dog' });
  S.hanene = await Sitter.create({ ...fr, name: 'Hanene Essai', email: 'prix2211.hanene@example.org', dailyRate: 18 });
  S.sohane = await Sitter.create({ ...fr, name: 'Sohane Essai', email: 'prix2211.sohane@example.org', dailyRate: 50 });
  S.imane = await Walker.create({ ...fr, name: 'Imane Essai', email: 'prix2211.imane@example.org', walkRates: [{ durationMinutes: 30, basePrice: 12, currency: 'EUR', enabled: true }] });
  S.nieheem = await Sitter.create({ ...us, name: 'Nieheem Essai', email: 'prix2211.nieheem@example.org', dailyRate: 35 });
}, 180000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

const createPost = (body, who = S.owner, pet = S.pet) => request(app).post(`${API}/posts`).set(hdr(who._id, 'owner')).send({
  body: 'Demande de test 2211, zone test.', language: 'fr', animalCount: 1, animalTypes: ['dog'], petIds: [String(pet._id)], location: LOC, ...body,
});
const apply = async (post, who, role, extra = {}, owner = S.owner) => {
  const r = await request(app).post(`${API}/applications?ownerId=${owner._id}`).set(hdr(who._id, role)).send({
    postId: post.id || String(post._id), description: 'Je suis disponible.', timeSlot: 'morning', ...extra,
  });
  if (r.status !== 201) console.log('apply →', r.status, JSON.stringify(r.body)); // eslint-disable-line no-console
  expect(r.status).toBe(201);
  return String(r.body.application.id || r.body.application._id);
};


const answer = (appId, who, role, body) => request(app).post(`${API}/applications/${appId}/price-offer/answer`).set(hdr(who._id, role)).send(body);

describe('651 — réponse du prestataire dans l’app', () => {
  test('promeneur : voit la proposition dans /applications/my, l’accepte → prix négocié ; 2e réponse idempotente', async () => {
    const post = (await createPost({ body: 'Balades 651.', serviceTypes: ['dog_walking'], serviceLocation: 'pickup', walkDurationMinutes: 30, dateMode: 'exact', startDate: day(30), endDate: day(32) }).expect(201)).body.post;
    const a = await apply(post, S.imane, 'walker', { serviceType: 'dog_walking', duration: 30, serviceDate: day(30), startDate: day(30), endDate: day(32) });
    const before = (await fresh(a)).pricing.totalPrice;
    expect(before).toBeGreaterThan(0);
    const amount = Math.round(before * 0.8 * 100) / 100;
    expect((await offer(a, amount, S.owner)).status).toBe(201);
    // Ce que lit l'app du promeneur : les propositions brutes de SA candidature.
    const mine = await request(app).get(`${API}/applications/my`).set(hdr(S.imane._id, 'walker')).expect(200);
    const row = mine.body.applications.find((x) => String(x.id) === a);
    expect(row.priceOffer2211.offers).toHaveLength(1);
    expect(row.priceOffer2211.offers[0]).toMatchObject({ status: 'pending', amount });
    // Le propriétaire et un autre prestataire ne peuvent pas répondre.
    expect((await answer(a, S.owner, 'owner', { answer: 'accept' })).status).toBe(403);
    const other = await answer(a, S.hanene, 'sitter', { answer: 'accept' });
    expect(other.status).toBe(403);
    expect(other.body.code).toBe('NOT_YOURS');
    expect((await answer(a, S.imane, 'walker', { answer: 'oui' })).status).toBe(400);
    const r = await answer(a, S.imane, 'walker', { answer: 'accept' });
    await settle();
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ ok: true, answer: 'accepted', already: false });
    const after = await fresh(a);
    expect(after.pricing.totalPrice).toBe(amount);
    expect(after.pricing.negotiated2211).toBe(true);
    expect(after.priceOffer2211.offers[0].status).toBe('accepted');
    const again = await answer(a, S.imane, 'walker', { answer: 'accept' });
    expect(again.status).toBe(200);
    expect(again.body.already).toBe(true);
    const contra = await answer(a, S.imane, 'walker', { answer: 'decline' });
    expect(contra.status).toBe(409);
    expect(contra.body.code).toBe('OFFER_ANSWERED');
  }, 60000);

  test('gardien : refuse → prix inchangé ; sans proposition → 404 NO_OFFER', async () => {
    const post = (await createPost({ serviceTypes: ['pet_sitting'], dateMode: 'exact', startDate: day(40), endDate: day(41) }).expect(201)).body.post;
    const a = await apply(post, S.sohane, 'sitter', { serviceType: 'pet_sitting', serviceDate: day(40), startDate: day(40), endDate: day(41) });
    const none = await answer(a, S.sohane, 'sitter', { answer: 'decline' });
    expect(none.status).toBe(404);
    expect(none.body.code).toBe('NO_OFFER');
    const before = (await fresh(a)).pricing.totalPrice;
    expect((await offer(a, Math.round(before * 0.7 * 100) / 100, S.owner)).status).toBe(201);
    const r = await answer(a, S.sohane, 'sitter', { answer: 'decline' });
    await settle();
    expect(r.status).toBe(200);
    expect(r.body.answer).toBe('declined');
    const after = await fresh(a);
    expect(after.pricing.totalPrice).toBe(before);
    expect(after.priceOffer2211.offers[0].status).toBe('declined');
  }, 60000);

  test('proposition échue → 410 OFFER_EXPIRED, rien n’est écrit sur le prix', async () => {
    const post = (await createPost({ serviceTypes: ['pet_sitting'], dateMode: 'exact', startDate: day(50), endDate: day(51) }).expect(201)).body.post;
    const a = await apply(post, S.hanene, 'sitter', { serviceType: 'pet_sitting', serviceDate: day(50), startDate: day(50), endDate: day(51) });
    const before = (await fresh(a)).pricing.totalPrice;
    expect((await offer(a, Math.round(before * 0.9 * 100) / 100, S.owner)).status).toBe(201);
    await Application.updateOne({ _id: a }, { $set: { 'priceOffer2211.offers.0.expiresAt': new Date(Date.now() - 1000) } });
    const r = await answer(a, S.hanene, 'sitter', { answer: 'accept' });
    expect(r.status).toBe(410);
    expect(r.body.code).toBe('OFFER_EXPIRED');
    expect((await fresh(a)).pricing.totalPrice).toBe(before);
  }, 60000);
});
