// 665 (Daniel, 14/12/2026 : « vérifie que le sitter et walker ont l'option négocier le prix et que tout marche »)
// LE PRESTATAIRE PROPOSE SON PRIX : en postulant (proposedNet) et après (POST /applications/:id/my-price), contre-proposition,
// choix et PAIEMENT à ce prix, limites, demande modifiée, coupe-circuit. Vraie base en mémoire, vraie application.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
delete process.env.PRICE_OFFER_2211;
delete process.env.PRICE_OFFER_EMAIL_UNVERIFIED;
delete process.env.PUBLIC_API_URL;
process.env.OWNER_PRICE_661 = 'on';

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
    // 667 — Airwallex renvoie toujours un statut ; sans lui, le serveur refuse désormais d'ouvrir une 2e intention (503).
    retrievePaymentIntent: jest.fn(async (id) => ({ id, status: 'CANCELLED' })),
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
let Owner; let Sitter; let Walker; let Pet; let Post; let Application; let Booking;
const PASS = 'MotDePasseTest661!';
const ZONE = { type: 'Point', coordinates: [-30, -35] };
const LOC = { city: 'Zone test', lat: -35, lng: -30 };
const API = '/api/v1';
const hdr = (id, role) => ({ 'x-test-user': String(id), 'x-test-role': role, 'X-App-Version': '23.1.624+661' });
const S = {};
const svc = () => require('../src/services/priceOffer2211');
const settle = async () => { await svc().effects(); };
const offer = async (appId, amount, who = S.owner) => {
  const r = await request(app).post(`${API}/applications/${appId}/price-offer`).set(hdr(who._id, 'owner')).send({ amount });
  await settle();
  return r;
};
const answer = async (appId, who, role, body) => {
  const r = await request(app).post(`${API}/applications/${appId}/price-offer/answer`).set(hdr(who._id, role)).send(body);
  await settle();
  return r;
};
const fresh = (id) => Application.findById(id).lean();
const WALK = { serviceTypes: ['dog_walking'], serviceLocation: 'pickup', walkDurationMinutes: 30, dateMode: 'exact' };
const createPost = (body, who = S.owner, pet = S.pet) => request(app).post(`${API}/posts`).set(hdr(who._id, 'owner')).send({
  body: 'Demande de test 661, zone test.', language: 'fr', animalCount: 1, animalTypes: ['dog'], petIds: [String(pet._id)], location: LOC, ...body,
});
const applyRaw = (post, who, role, extra = {}, owner = S.owner) => request(app).post(`${API}/applications?ownerId=${owner._id}`).set(hdr(who._id, role)).send({
  postId: post.id || String(post._id), description: 'Je suis disponible.', timeSlot: 'morning', ...extra,
});
const apply = async (post, who, role, extra = {}, owner = S.owner) => {
  const r = await applyRaw(post, who, role, extra, owner);
  if (r.status !== 201) console.log('apply →', r.status, JSON.stringify(r.body)); // eslint-disable-line no-console
  expect(r.status).toBe(201);
  return String(r.body.application.id || r.body.application._id);
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  Pet = require('../src/models/Pet'); Post = require('../src/models/Post'); Application = require('../src/models/Application');
  Booking = require('../src/models/Booking');
  require('../src/models/Block');
  await Promise.all([Owner.init(), Sitter.init(), Walker.init(), Pet.init(), Post.init(), Application.init(), Booking.init()]);
  app = require('../src/app');
  const fr = { password: PASS, city: 'Zone test', country: 'FR', currency: 'EUR', verified: true, location: ZONE, appLocale: 'fr' };
  S.owner = await Owner.create({ ...fr, name: 'Karine Essai', email: 'prix665.karine@example.org', acceptedTerms: true });
  S.pet = await Pet.create({ ownerId: S.owner._id, petName: 'Rex', petType: 'dog' });
  const rate = (p) => [{ durationMinutes: 30, basePrice: p, currency: 'EUR', enabled: true }];
  S.w15 = await Walker.create({ ...fr, name: 'Imane Essai', email: 'prix665.imane@example.org', walkRates: rate(15) });
  S.w0 = await Walker.create({ ...fr, name: 'Paul Essai', email: 'prix665.paul@example.org', walkRates: [] });
  S.s0 = await Sitter.create({ ...fr, name: 'Lea Essai', email: 'prix665.lea@example.org', hourlyRate: 0, dailyRate: 0 });
}, 120000);
afterAll(async () => { await mongoose.disconnect(); await mongo.stop(); });

const PP = () => require('../src/services/providerPrice665');
const my = async (id, who, role, net) => { const r = await request(app).post(`${API}/applications/${id}/my-price`).set(hdr(who._id, role)).send({ net }); await PP().effects(); return r; };
const list = async (who, role) => (await request(app).get(`${API}/applications/my`).set(hdr(who._id, role))).body.applications;
const rowOf = async (who, role, id) => (await list(who, role)).find((a) => String(a.id || a._id) === String(id));
const choose = (id) => request(app).post(`${API}/applications/${id}/respond`).set(hdr(S.owner._id, 'owner')).send({ action: 'accept' });
const walk = (n, extra = {}) => ({ ...WALK, startDate: day(n), endDate: day(n), budget: 10, ownerPriceFixed: true, ...extra });
const w = (n) => ({ serviceType: 'dog_walking', duration: 30, serviceDate: day(n), startDate: day(n), endDate: day(n) });
const publish = async (b) => (await createPost(b).expect(201)).body.post;
const bookingOf = async (id) => Booking.findById((await fresh(id)).bookingId).lean();

describe('665 — le prestataire négocie', () => {
  test('promeneur SANS tarif, prix fixé 10 € : il postule à 15 € → 15 + 3 = 18 € ; le propriétaire le voit, le choisit, paie 18 €', async () => {
    const post = await publish(walk(10));
    const a = await apply(post, S.w0, 'walker', { ...w(10), proposedNet: 15 });
    const d = await fresh(a);
    expect(d.pricing).toMatchObject({ basePrice: 15, netPayout: 15, commission: 3, totalPrice: 18, negotiated2211: true });
    expect(d.providerPrice665).toMatchObject({ net: 15, total: 18, count: 1 });
    const o = await rowOf(S.owner, 'owner', a);
    expect(o.priceOffer2211View).toMatchObject({ canOffer: true, negotiated: false, currentTotal: 18, providerPrice: { net: 15, total: 18 } });
    const p = await rowOf(S.w0, 'walker', a);
    expect(p.providerPrice665View).toMatchObject({ canPropose: true, mine: true, currentNet: 15, left: 2, currency: 'EUR' });
    expect((await choose(a)).status).toBeLessThan(300);
    const b = await bookingOf(a);
    expect(b.pricing).toMatchObject({ basePrice: 15, commission: 3, totalPrice: 18, netPayout: 15 });
    const n = INTENTS.length;
    const pay = await request(app).post(`${API}/bookings/${b._id}/create-payment-intent`).set(hdr(S.owner._id, 'owner')).send({});
    expect(pay.status).toBeLessThan(300);
    expect(INTENTS[n].amount).toBe(1800);
    // Choisi : plus de changement de prix par le prestataire.
    expect((await my(a, S.w0, 'walker', 20)).body.code).toBe('PRICE_CLOSED');
  }, 90000);

  test('après avoir postulé : 10 € → 14 € ; le propriétaire répond 15 € ; le promeneur accepte → 15 € payés, 12,50 € pour lui', async () => {
    const post = await publish(walk(11));
    const a = await apply(post, S.w15, 'walker', w(11));
    expect((await fresh(a)).pricing).toMatchObject({ totalPrice: 12, netPayout: 10 });
    const r = await my(a, S.w15, 'walker', 14);
    expect(r.status).toBe(200);
    expect((await fresh(a)).pricing).toMatchObject({ netPayout: 14, commission: 2.8, totalPrice: 16.8 });
    const Notif = require('../src/models/Notification');
    const bell = await Notif.find({ recipientId: S.owner._id }).sort({ createdAt: -1 }).limit(3).lean();
    expect(JSON.stringify(bell)).toMatch(/Imane propose 14/);
    expect((await offer(a, 15)).status).toBe(201);
    expect((await answer(a, S.w15, 'walker', { answer: 'accept' })).status).toBe(200);
    expect((await fresh(a)).pricing).toMatchObject({ totalPrice: 15, netPayout: 12.5, commission: 2.5 });
    // Convenu par les deux : plus de renégociation, d'aucun côté.
    expect((await my(a, S.w15, 'walker', 16)).body.code).toBe('PRICE_AGREED');
    expect((await offer(a, 13)).body.code).toBe('OFFER_LIMIT');
    expect((await rowOf(S.owner, 'owner', a)).priceOffer2211View).toMatchObject({ negotiated: true, canOffer: false });
    expect((await choose(a)).status).toBeLessThan(300);
    expect((await bookingOf(a)).pricing.totalPrice).toBe(15);
  }, 90000);

  test('contre-proposition : le propriétaire propose 9 €, le promeneur répond 11 € → la sienne tombe, 13,20 € au total', async () => {
    const post = await publish(walk(12));
    const a = await apply(post, S.w15, 'walker', w(12));
    expect((await offer(a, 9)).status).toBe(201);
    expect((await my(a, S.w15, 'walker', 11)).status).toBe(200);
    const d = await fresh(a);
    expect(d.priceOffer2211.offers[0]).toMatchObject({ status: 'declined', reason: 'counter' });
    expect(d.pricing.totalPrice).toBe(13.2);
    expect((await answer(a, S.w15, 'walker', { answer: 'accept' })).body.code).toBe('OFFER_ANSWERED');
    expect((await fresh(a)).pricing.totalPrice).toBe(13.2);
    expect((await rowOf(S.owner, 'owner', a)).priceOffer2211View).toMatchObject({ canOffer: true, status: null });
  }, 90000);

  test('gardien SANS tarif, garde sans prix fixé : son prix remplace « tarif à venir », il devient choisissable', async () => {
    const post = await publish({ serviceTypes: ['pet_sitting'], dateMode: 'exact', startDate: day(13), endDate: day(15) });
    const a = await apply(post, S.s0, 'sitter', { serviceType: 'pet_sitting', startDate: day(13), endDate: day(15), serviceDate: day(13) });
    expect((await fresh(a)).pricing).toMatchObject({ stale: true, totalPrice: null });
    expect((await rowOf(S.s0, 'sitter', a)).providerPrice665View).toMatchObject({ canPropose: true, currentNet: null });
    expect((await my(a, S.s0, 'sitter', 60)).status).toBe(200);
    expect((await fresh(a)).pricing).toMatchObject({ stale: false, indicative: false, netPayout: 60, commission: 12, totalPrice: 72 });
    expect((await choose(a)).status).toBeLessThan(300);
    expect((await bookingOf(a)).pricing).toMatchObject({ totalPrice: 72, pricingTier: 'daily', appliedRate: 20 });
  }, 90000);

  test('un changement de tarif de profil ne remplace pas son prix ; une demande modifiée, si', async () => {
    const post = await publish({ ...WALK, startDate: day(16), endDate: day(16) });
    const a = await apply(post, S.w15, 'walker', { ...w(16), proposedNet: 13 });
    expect((await fresh(a)).pricing.totalPrice).toBe(15.6);
    const postDoc = await Post.findById(post.id || post._id).lean();
    const st = () => fresh(a).then((d) => svc().negotiatedState(d, postDoc));
    expect(await st()).toMatchObject({ valid: true });
    postDoc.startDate = new Date(day(18)); postDoc.endDate = new Date(day(18));
    await Post.updateOne({ _id: postDoc._id }, { $set: { startDate: postDoc.startDate, endDate: postDoc.endDate } });
    const out = await svc().onRequestChanged(postDoc);
    expect(out.repriced).toContain(a);
    const d = await fresh(a);
    expect(d.pricing).toMatchObject({ totalPrice: 18, netPayout: 15, negotiated2211: false });
    expect((d.providerPrice665 || {}).total).toBeUndefined();
  }, 90000);

  test('garde-fous : bornes, trois changements au plus, pas la candidature d\'un autre, même prix = rien, coupe-circuit', async () => {
    const post = await publish(walk(19));
    for (const [net, code] of [[0, 'PRICE_INVALID'], ['abc', 'PRICE_INVALID'], [0.5, 'PRICE_TOO_LOW'], [500, 'PRICE_TOO_HIGH']]) {
      const r = await applyRaw(post, S.w15, 'walker', { ...w(19), proposedNet: net });
      expect([r.status, r.body.code]).toEqual([400, code]);
    }
    expect(await Application.countDocuments({ postId: post.id || post._id })).toBe(0); // rien créé sur un prix refusé
    const a = await apply(post, S.w15, 'walker', { ...w(19), proposedNet: '12,5' });
    expect((await fresh(a)).pricing).toMatchObject({ netPayout: 12.5, totalPrice: 15 });
    expect((await my(a, S.w0, 'walker', 13)).status).toBe(403);
    expect((await request(app).post(`${API}/applications/${a}/my-price`).set(hdr(S.owner._id, 'owner')).send({ net: 13 })).status).toBe(403);
    expect((await my(a, S.w15, 'walker', 12.5)).body.already).toBe(true);
    expect((await my(a, S.w15, 'walker', 13)).status).toBe(200);
    expect((await my(a, S.w15, 'walker', 14)).status).toBe(200);
    expect((await my(a, S.w15, 'walker', 15)).body.code).toBe('PRICE_LIMIT');
    process.env.PROVIDER_PRICE_665 = 'off';
    try {
      expect((await my(a, S.w15, 'walker', 15)).status).toBe(404);
      const post2 = await publish(walk(20));
      const b = await apply(post2, S.w15, 'walker', { ...w(20), proposedNet: 15 });
      expect((await fresh(b)).pricing.totalPrice).toBe(12);
    } finally { delete process.env.PROVIDER_PRICE_665; }
  }, 90000);

  test('admin : les prix des deux côtés, dans l\'ordre, sans nom ni adresse', async () => {
    const post = await publish(walk(21));
    const a = await apply(post, S.w15, 'walker', w(21));
    await offer(a, 9); await my(a, S.w15, 'walker', 11); await my(a, S.w15, 'walker', 12);
    const rows = (await svc().adminSummary()).rows.filter((r) => r.applicationId === a);
    const pro = rows.filter((r) => r.by === 'provider').sort((x, y) => x.index - y.index);
    expect(pro.map((r) => [r.net, r.amount, r.originalTotal, r.status])).toEqual([[11, 13.2, 12, 'cancelled'], [12, 14.4, 13.2, 'pending']]);
    expect(rows.find((r) => r.by === 'owner')).toMatchObject({ amount: 9, status: 'declined', reason: 'counter' });
    expect(JSON.stringify(rows)).not.toMatch(/Imane|@/);
    expect((await choose(a)).status).toBeLessThan(300);
    expect((await svc().adminSummary()).rows.filter((r) => r.applicationId === a && r.by === 'provider').map((r) => r.status).sort()).toEqual(['accepted', 'cancelled']);
  }, 90000);

  test('alerte au propriétaire : 9 langues, jamais vide', () => {
    for (const lang of ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl', 'xx']) {
      const t = PP().ownerText({ lang, name: 'Paul', net: 15, total: 18, currency: 'EUR' });
      expect(t.title).toContain('Paul'); expect(t.title).toContain('15'); expect(t.body).toContain('18');
    }
  });
});
