// 661 (prompt de Daniel du 09/12/2026, §5 et §9.3) — LE PROPRIÉTAIRE FIXE LE PRIX + PROPOSITION À LA HAUSSE.
//   A. RÉGRESSION « 5 € affichés, 18 € payés » : interrupteur éteint (production d'aujourd'hui), une annonce à 5 € et un
//      promeneur à 15 € la balade donnent bien 18 € au propriétaire / 15 € au promeneur (le bug, reproduit).
//   B. OWNER_PRICE_661=on : la même annonce → prestation 5 €, frais 1 €, total 6 €, net 5 € ; le tarif de profil
//      (15 €, 40 €) et le rôle (promeneur, gardien) ne changent rien ; une ancienne annonce sans marqueur garde le moteur.
//   C. « 6 € → 8 € » : refusé « doit être inférieure » interrupteur éteint (le bug, reproduit) ; accepté allumé ;
//      refus du prestataire → prix inchangé ; acceptation → 8 € ; même montant, hors limite haute et basse refusés
//      avec les bornes ; seul le prix accepté part au paiement (intention Airwallex simulée = 800 centimes).
// VRAIE base Mongo en mémoire, VRAIE application Express. Zone fictive lat -35 / lng -30. Aucun envoi réel.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
delete process.env.PRICE_OFFER_2211;
delete process.env.PRICE_OFFER_EMAIL_UNVERIFIED;
delete process.env.PUBLIC_API_URL;
process.env.OWNER_PRICE_661 = 'off';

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
  S.owner = await Owner.create({ ...fr, name: 'Karine Essai', email: 'prix661.karine@example.org', acceptedTerms: true });
  S.pet = await Pet.create({ ownerId: S.owner._id, petName: 'Rex', petType: 'dog' });
  const rate = (p) => [{ durationMinutes: 30, basePrice: p, currency: 'EUR', enabled: true }];
  S.w15 = await Walker.create({ ...fr, name: 'Imane Essai', email: 'prix661.imane@example.org', walkRates: rate(15) });
  S.w40 = await Walker.create({ ...fr, name: 'Chere Essai', email: 'prix661.chere@example.org', walkRates: rate(40) });
  S.w15b = await Walker.create({ ...fr, name: 'Autre Essai', email: 'prix661.autre@example.org', walkRates: rate(15) });
  S.sitter = await Sitter.create({ ...fr, name: 'Hanene Essai', email: 'prix661.hanene@example.org', dailyRate: 18 });
  S.noRate = await Sitter.create({ ...fr, name: 'Sans Tarif', email: 'prix661.sanstarif@example.org' });
}, 180000);
afterAll(async () => { process.env.OWNER_PRICE_661 = 'off'; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

describe('A. Interrupteur éteint = production actuelle : le bug de Daniel, reproduit', () => {
  test('annonce à 5 €, promeneur à 15 € → 18 € pour le propriétaire, 15 € pour le promeneur (le prix du propriétaire est ignoré)', async () => {
    const post = (await createPost({ ...WALK, startDate: day(20), endDate: day(20), budget: 5, ownerPriceFixed: true }).expect(201)).body.post;
    expect((await Post.findById(post.id).lean()).ownerPriceFixed661).toBe(false); // éteint : le marqueur n'est même pas posé
    S.appBug = await apply(post, S.w15, 'walker', { serviceType: 'dog_walking', duration: 30, serviceDate: day(20), startDate: day(20), endDate: day(20) });
    expect((await fresh(S.appBug)).pricing).toMatchObject({ totalPrice: 18, netPayout: 15, commission: 3 });
  }, 60000);
  test('« 6 € → 8 € » : refusé OFFER_NOT_LOWER (« doit être inférieure »)', async () => {
    const r = await offer(S.appBug, 20);
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('OFFER_NOT_LOWER');
    const mine = await request(app).get(`${API}/applications/my`).set(hdr(S.owner._id, 'owner')).expect(200);
    const row = mine.body.applications.find((x) => String(x.id) === S.appBug);
    expect(row.priceOffer2211View).toMatchObject({ canRaise: false, maxAmount: null });
  }, 60000);
});

describe('B. OWNER_PRICE_661=on : le prix de l’annonce fait foi', () => {
  beforeAll(() => { process.env.OWNER_PRICE_661 = 'on'; });
  test('annonce à 5 € : promeneur à 15 € → prestation 5, frais 1, total 6, net 5', async () => {
    S.post5 = (await createPost({ ...WALK, startDate: day(21), endDate: day(21), budget: 5, ownerPriceFixed: true }).expect(201)).body.post;
    expect((await Post.findById(S.post5.id).lean())).toMatchObject({ budget: 5, budgetCurrency: 'EUR', ownerPriceFixed661: true });
    S.app5 = await apply(S.post5, S.w15, 'walker', { serviceType: 'dog_walking', duration: 30, serviceDate: day(21), startDate: day(21), endDate: day(21) });
    expect((await fresh(S.app5)).pricing).toMatchObject({ basePrice: 5, commission: 1, totalPrice: 6, netPayout: 5, commissionRate: 0.2, currency: 'EUR', ownerPrice661: true, indicative: false });
  }, 60000);
  test('ce que voit le promeneur AVANT de postuler (/pricing/estimate) : il touche 5 €, le propriétaire paie 6 €', async () => {
    const r = await request(app).post(`${API}/pricing/estimate`).set(hdr(S.w40._id, 'walker')).send({ postId: String(S.post5.id) });
    if (r.status !== 200) console.log('estimate →', r.status, JSON.stringify(r.body)); // eslint-disable-line no-console
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ unitTotal: 5, commission: 1, ownerTotal: 6, indicative: false, rateSource: 'owner_price', ownerPriceFixed: true, currency: 'EUR' });
  }, 60000);
  test('un autre promeneur à 40 € la balade → toujours 6 € / 5 € : le tarif de profil ne remplace jamais le prix', async () => {
    const a = await apply(S.post5, S.w40, 'walker', { serviceType: 'dog_walking', duration: 30, serviceDate: day(21), startDate: day(21), endDate: day(21) });
    expect((await fresh(a)).pricing).toMatchObject({ basePrice: 5, totalPrice: 6, netPayout: 5, ownerPrice661: true });
  }, 60000);
  test('garde de 3 jours à 60 € : gardien à 18 €/jour → 60 + 12 = 72 € ; gardien SANS tarif accepté aussi', async () => {
    const post = (await createPost({ serviceTypes: ['pet_sitting'], dateMode: 'exact', startDate: day(22), endDate: day(24), budget: 60, ownerPriceFixed: true }).expect(201)).body.post;
    const a = await apply(post, S.sitter, 'sitter', { serviceType: 'pet_sitting', serviceDate: day(22), startDate: day(22), endDate: day(24) });
    expect((await fresh(a)).pricing).toMatchObject({ basePrice: 60, commission: 12, totalPrice: 72, netPayout: 60, ownerPrice661: true });
    const r = await applyRaw(post, S.noRate, 'sitter', { serviceType: 'pet_sitting', serviceDate: day(22), startDate: day(22), endDate: day(24) });
    expect(r.status).toBe(201);
    expect((await fresh(String(r.body.application.id || r.body.application._id))).pricing).toMatchObject({ totalPrice: 72, netPayout: 60, ownerPrice661: true });
  }, 60000);
  test('665 — cas de Daniel (14/12) : PROMENEUR sans aucun tarif, prix fixé à 10 € → candidature envoyée, il touche 10 €', async () => {
    const w0 = await Walker.create({ password: S.w15.password, city: 'Zone test', country: 'FR', currency: 'EUR', verified: true, location: S.w15.location, appLocale: 'fr', name: 'Sans Tarif', email: 'prix665.sans@example.org', walkRates: [] });
    const post = (await createPost({ ...WALK, startDate: day(40), endDate: day(40), budget: 10, ownerPriceFixed: true }).expect(201)).body.post;
    const a = await apply(post, w0, 'walker', { serviceType: 'dog_walking', duration: 30, serviceDate: day(40), startDate: day(40), endDate: day(40) });
    expect((await fresh(a)).pricing).toMatchObject({ basePrice: 10, netPayout: 10, commission: 2, totalPrice: 12, ownerPrice661: true });
    // … et le propriétaire peut négocier dessus, puis le choisir.
    const o = await offer(a, 9.6);
    expect(o.status).toBeLessThan(300);
  }, 60000);
  test('665 — promeneur sans tarif et demande SANS prix fixé : « tarif à venir », jamais un refus ; RATE_LATER_665=off rétablit le refus', async () => {
    const w1 = await Walker.create({ password: S.w15.password, city: 'Zone test', country: 'FR', currency: 'EUR', verified: true, location: S.w15.location, appLocale: 'fr', name: 'Sans Tarif Deux', email: 'prix665.deux@example.org', walkRates: [] });
    const post = (await createPost({ ...WALK, startDate: day(41), endDate: day(41) }).expect(201)).body.post;
    const body = { serviceType: 'dog_walking', duration: 30, serviceDate: day(41), startDate: day(41), endDate: day(41) };
    process.env.RATE_LATER_665 = 'off';
    const non = await applyRaw(post, w1, 'walker', body);
    delete process.env.RATE_LATER_665;
    expect(non.status).toBe(400); expect(non.body.code).toBe('NO_RATE');
    const a = await apply(post, w1, 'walker', body);
    expect((await fresh(a)).pricing).toMatchObject({ stale: true, indicative: true, totalPrice: null, unit: 'walk' });
  }, 60000);
  test('ancienne annonce (budget indicatif, sans marqueur) : le moteur garde la main (15 € → 18 €)', async () => {
    const post = (await createPost({ ...WALK, startDate: day(25), endDate: day(25), budget: 5 }).expect(201)).body.post;
    expect((await Post.findById(post.id).lean()).ownerPriceFixed661).toBe(false);
    const a = await apply(post, S.w15, 'walker', { serviceType: 'dog_walking', duration: 30, serviceDate: day(25), startDate: day(25), endDate: day(25) });
    const p = (await fresh(a)).pricing;
    expect(p).toMatchObject({ totalPrice: 18, netPayout: 15 });
    expect(p.ownerPrice661).not.toBe(true);
  }, 60000);
  test('le choix du candidat ne « corrige » pas le prix du propriétaire vers le tarif du promeneur (filet 2610) : réservation à 6 €', async () => {
    const post = (await createPost({ ...WALK, startDate: day(26), endDate: day(26), budget: 5, ownerPriceFixed: true }).expect(201)).body.post;
    const a = await apply(post, S.w15b, 'walker', { serviceType: 'dog_walking', duration: 30, serviceDate: day(26), startDate: day(26), endDate: day(26) });
    INTENTS.length = 0;
    const r = await request(app).post(`${API}/applications/${a}/respond`).set(hdr(S.owner._id, 'owner')).send({ action: 'accept' });
    if (r.status !== 200) console.log('accept →', r.status, JSON.stringify(r.body)); // eslint-disable-line no-console
    expect(r.status).toBe(200);
    const saved = await fresh(a);
    expect(saved.status).toBe('accepted');
    expect(saved.pricing).toMatchObject({ totalPrice: 6, netPayout: 5 });
    const booking = await Booking.findById(saved.bookingId).lean();
    expect(booking.pricing).toMatchObject({ totalPrice: 6, netPayout: 5 });
    for (const i of INTENTS) expect(i).toMatchObject({ amount: 600, currency: 'EUR' });
  }, 60000);
});

describe('C. « 6 € → 8 € » : la proposition du propriétaire, hausse et baisse', () => {
  beforeAll(() => { process.env.OWNER_PRICE_661 = 'on'; });
  test('le propriétaire voit les bornes : de 2,40 € à 18 €, hausse permise', async () => {
    const mine = await request(app).get(`${API}/applications/my`).set(hdr(S.owner._id, 'owner')).expect(200);
    const row = mine.body.applications.find((x) => String(x.id) === S.app5);
    expect(row.priceOffer2211View).toMatchObject({ canOffer: true, currentTotal: 6, minAmount: 2.4, maxAmount: 18, canRaise: true, currency: 'EUR' });
  }, 60000);
  test('même montant, trop haut, trop bas : refusés avec les bornes ; rien n’est enregistré', async () => {
    const same = await offer(S.app5, 6);
    expect(same.status).toBe(400); expect(same.body).toMatchObject({ code: 'OFFER_SAME', minAmount: 2.4, maxAmount: 18, currentTotal: 6 });
    const high = await offer(S.app5, 18.01);
    expect(high.status).toBe(400); expect(high.body).toMatchObject({ code: 'OFFER_TOO_HIGH', maxAmount: 18 });
    const low = await offer(S.app5, 2.39);
    expect(low.status).toBe(400); expect(low.body).toMatchObject({ code: 'OFFER_TOO_LOW', minAmount: 2.4, maxAmount: 18 });
    expect(((await fresh(S.app5)).priceOffer2211 || {}).offers || []).toHaveLength(0);
  }, 60000);
  test('6 € → 8 € : envoyée (201) ; le promeneur REFUSE → le prix reste 6 €', async () => {
    const r = await offer(S.app5, 8);
    if (r.status !== 201) console.log('offer →', r.status, JSON.stringify(r.body)); // eslint-disable-line no-console
    expect(r.status).toBe(201);
    expect(r.body.offer).toMatchObject({ amount: 8, status: 'pending', originalTotal: 6 });
    const d = await answer(S.app5, S.w15, 'walker', { answer: 'decline' });
    expect(d.status).toBe(200);
    const saved = await fresh(S.app5);
    expect(saved.pricing).toMatchObject({ totalPrice: 6, netPayout: 5 });
    expect(saved.priceOffer2211.offers.map((o) => o.status)).toEqual(['declined']);
  }, 60000);
  test('2e proposition à 8 € : le promeneur ACCEPTE → total 8 €, net 6,67 €, frais 1,33 € ; double appui sans effet', async () => {
    expect((await offer(S.app5, 8)).status).toBe(201);
    const a = await answer(S.app5, S.w15, 'walker', { answer: 'accept' });
    expect(a.status).toBe(200);
    const again = await answer(S.app5, S.w15, 'walker', { answer: 'accept' });
    expect(again.status).toBe(200);
    const saved = await fresh(S.app5);
    expect(saved.pricing).toMatchObject({ totalPrice: 8, netPayout: 6.67, commission: 1.33, commissionRate: 0.2, negotiated2211: true });
    expect(saved.priceOffer2211.offers.map((o) => o.status)).toEqual(['declined', 'accepted']);
  }, 60000);
  test('paiement (mode test) : la réservation et l’intention de paiement portent le prix ACCEPTÉ, 8 € = 800 centimes', async () => {
    INTENTS.length = 0;
    const r = await request(app).post(`${API}/applications/${S.app5}/respond`).set(hdr(S.owner._id, 'owner')).send({ action: 'accept' });
    if (r.status !== 200) console.log('accept →', r.status, JSON.stringify(r.body)); // eslint-disable-line no-console
    expect(r.status).toBe(200);
    const saved = await fresh(S.app5);
    expect(saved.status).toBe('accepted');
    expect(saved.pricing.totalPrice).toBe(8);
    const booking = await Booking.findById(saved.bookingId).lean();
    expect(booking.pricing).toMatchObject({ totalPrice: 8, netPayout: 6.67, commission: 1.33 });
    S.booking = booking;
    for (const i of INTENTS) expect(i).toMatchObject({ amount: 800, currency: 'EUR' });
  }, 60000);
});

describe('D. Interrupteur éteint APRÈS coup : une demande déjà au prix fixé garde son prix (contrôle ZOE 10/12)', () => {
  test('annonce marquée à 5 € quand c’était allumé, puis interrupteur éteint → nouvelle candidature toujours 5 + 1 = 6 €', async () => {
    process.env.OWNER_PRICE_661 = 'on';
    const post = (await createPost({ ...WALK, startDate: day(26), endDate: day(26), budget: 5, ownerPriceFixed: true }).expect(201)).body.post;
    expect((await Post.findById(post.id).lean()).ownerPriceFixed661).toBe(true);
    process.env.OWNER_PRICE_661 = 'off';
    const id = await apply(post, S.w40, 'walker', { serviceType: 'dog_walking', duration: 30, serviceDate: day(26), startDate: day(26), endDate: day(26) });
    expect((await fresh(id)).pricing).toMatchObject({ totalPrice: 6, netPayout: 5, commission: 1 });
    // et une nouvelle demande publiée interrupteur éteint n'a pas le marqueur
    const post2 = (await createPost({ ...WALK, startDate: day(27), endDate: day(27), budget: 5, ownerPriceFixed: true }).expect(201)).body.post;
    expect((await Post.findById(post2.id).lean()).ownerPriceFixed661).toBe(false);
  }, 60000);
});

describe('E. Le marqueur « prix fixé » sort de TOUTES les listes de demandes (contrôle ZOE sur simulateur, 10/12)', () => {
  test('sanitizePost : demande marquée → ownerPriceFixed true ; budget indicatif → champ absent', async () => {
    const { sanitizePost } = require('../src/utils/sanitize');
    process.env.OWNER_PRICE_661 = 'on';
    const post = (await createPost({ ...WALK, startDate: day(28), endDate: day(28), budget: 5, ownerPriceFixed: true }).expect(201)).body.post;
    const fixed = sanitizePost(await Post.findById(post.id).lean());
    expect(fixed.budget).toBe(5);
    expect(fixed.ownerPriceFixed).toBe(true);
    const post2 = (await createPost({ ...WALK, startDate: day(29), endDate: day(29), budget: 5 }).expect(201)).body.post;
    const indic = sanitizePost(await Post.findById(post2.id).lean());
    expect(indic.budget).toBe(5);
    expect(indic.ownerPriceFixed).toBeUndefined();
    process.env.OWNER_PRICE_661 = 'off';
  }, 60000);
});
