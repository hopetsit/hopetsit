// 30/11/2026 (build 650) — PRIX AUX ÉTATS-UNIS : le compte des jours (donc des visites, nuits, balades) se fait sur les
// JOURS LOCAUX de la demande quand ils sont connus (post.startDay / endDay), sinon exactement comme avant (jours UTC).
// Cas réel : visite à Dallas du 15 au 16, 2 visites/jour à 15 $, fin à 20:00 locale (= 02:00 UTC le 17) → comptée
// 3 jours / 6 visites / 108 $ au lieu de 2 jours / 4 visites / 72 $.
// Partie A : moteur pur (corps exacts des clients ≤ 649 = non-régression). Partie B : vrais routeurs + Mongo en mémoire
// (estimation, candidature, repricing après dates, acceptation → réservation). Zone fictive lat -35 / lng -30.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.POSTAL_GEOCODE = 'off';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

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
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async () => ({ messageId: 'mock' })), sendTemplatedEmail: jest.fn(async () => ({})) };
});
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/sockets', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0) }));
jest.mock('../src/sockets/emitter', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0), isUserOnline: jest.fn(async () => false), isConversationOpenFor: jest.fn(async () => false) }));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: jest.fn(async () => ({})) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));
jest.mock('../src/services/paymentAlert0410', () => new Proxy({}, { get: () => jest.fn(async () => null) }));
jest.mock('../src/utils/geocodeCity', () => ({
  baseCityName: (c) => String(c || ''), geocodeCity: jest.fn(async () => null), peekCity: () => undefined, warmCities: () => {}, ensureAnchorsLoaded: async () => {},
}));

const engine = require('../src/utils/pricingEngine620');

// Dallas (UTC−6) : 15/12/2027 09:00 → 16/12/2027 20:00 locales.
const DAL_START = '2027-12-15T15:00:00.000Z';
const DAL_END = '2027-12-17T02:00:00.000Z';
const visitPost = (extra) => ({ dateMode: 'exact', serviceTypes: ['home_visit'], visitsPerDay: 2, startDate: DAL_START, endDate: DAL_END, ...extra });

describe('A. Moteur pur', () => {
  test('Dallas, jours locaux connus : 2 jours / 4 visites / 72 $ (avant : 3 / 6 / 108)', () => {
    const before = engine.estimate({ serviceType: 'home_visit', rate: 15, post: visitPost(), currency: 'USD' });
    expect(before).toMatchObject({ quantity: 6, unitTotal: 90, ownerTotal: 108 }); // demande sans jours = calcul d'avant
    const after = engine.estimate({ serviceType: 'home_visit', rate: 15, post: visitPost({ startDay: '2027-12-15', endDay: '2027-12-16' }), currency: 'USD' });
    expect(engine.dayCount(visitPost({ startDay: '2027-12-15', endDay: '2027-12-16' }))).toBe(2);
    expect(after).toMatchObject({ quantity: 4, unit: 'visit', unitTotal: 60, commission: 12, ownerTotal: 72 });
  });

  test('candidature / réservation : serviceDay + endDay lus de la même façon', () => {
    expect(engine.dayCount({ startDate: DAL_START, endDate: DAL_END, serviceDay: '2027-12-15', endDay: '2027-12-16' })).toBe(2);
    expect(engine.dayCount({ startDate: DAL_START, endDate: DAL_END, serviceDay: '2027-12-15' })).toBe(3); // fin inconnue → UTC
  });

  test('garde chez le gardien (nuits), balades, garde au jour : même correction', () => {
    const base = { dateMode: 'exact', startDate: '2027-12-15T15:00:00.000Z', endDate: '2027-12-18T02:00:00.000Z' }; // 15 → 17 local
    const days = { startDay: '2027-12-15', endDay: '2027-12-17' };
    const sitters = { ...base, serviceTypes: ['house_sitting'], houseSittingVenue: 'sitters_home' };
    expect(engine.quantityFor(sitters, 'house_sitting')).toMatchObject({ quantity: 3, unit: 'night' }); // avant
    expect(engine.quantityFor({ ...sitters, ...days }, 'house_sitting')).toMatchObject({ quantity: 2, unit: 'night' });
    expect(engine.quantityFor({ ...base, serviceTypes: ['dog_walking'], ...days }, 'dog_walking')).toMatchObject({ quantity: 3, unit: 'walk' });
    expect(engine.quantityFor({ ...base, serviceTypes: ['house_sitting'], ...days }, 'house_sitting')).toMatchObject({ quantity: 3, unit: 'day' });
  });

  test('jours invalides, incohérents ou trop loin de leurs dates → calcul d\'avant', () => {
    for (const bad of [
      { startDay: '2027-13-40', endDay: '2027-12-16' },
      { startDay: '15/12/2027', endDay: '2027-12-16' },
      { startDay: '2027-12-15', endDay: '2027-12-20' }, // à 3 jours de endDate
      { startDay: '2027-12-15', endDay: '' },
      { startDay: '', endDay: '2027-12-16' },
    ]) expect(engine.dayCount(visitPost(bad))).toBe(3);
    // fin locale avant le début (ne peut venir que d'un client cassé) → 1, comme le calcul UTC
    expect(engine.dayCount({ startDate: '2027-12-16T12:00:00Z', endDate: '2027-12-16T12:00:00Z', startDay: '2027-12-17', endDay: '2027-12-15' })).toBe(1);
  });

  test('NON-RÉGRESSION — corps exacts des clients ≤ 649 (aucun jour) : prix identiques', () => {
    // App ≤ 649, estimateBody620 : startDate/endDate = minuit LOCAL de Paris en UTC (toUtc().toIso8601String()).
    const paris649 = { serviceTypes: ['house_sitting'], dateMode: 'exact', startDate: '2027-12-14T23:00:00.000Z', endDate: '2027-12-16T23:00:00.000Z', houseSittingVenue: 'owners_home' };
    expect(engine.estimate({ serviceType: 'house_sitting', rate: 20, post: paris649 })).toMatchObject({ quantity: 3, unitTotal: 60, ownerTotal: 72 });
    const visits649 = { serviceTypes: ['home_visit'], dateMode: 'exact', startDate: '2027-12-14T23:00:00.000Z', endDate: '2027-12-16T23:00:00.000Z', visitsPerDay: 2 };
    expect(engine.estimate({ serviceType: 'home_visit', rate: 15, post: visits649 })).toMatchObject({ quantity: 6, ownerTotal: 108 });
    // Site (postInputFor) : demande « jour seul » à minuit UTC, sans jours.
    const site = { serviceTypes: ['dog_walking'], dateMode: 'exact', startDate: '2027-12-20T00:00:00.000Z', endDate: '2027-12-22T00:00:00.000Z', dayOnly: true };
    expect(engine.quantityFor(site, 'dog_walking')).toMatchObject({ quantity: 3, unit: 'walk' });
    // Demande ancienne : une seule date, pas de dateMode.
    expect(engine.quantityFor({ serviceTypes: ['dog_walking'], startDate: '2026-10-20T08:00:00Z' }, 'dog_walking')).toMatchObject({ quantity: 1 });
    // « dates à prévoir » inchangé.
    expect(engine.estimate({ serviceType: 'home_visit', rate: 15, post: { dateMode: 'tbd', serviceTypes: ['home_visit'] } })).toMatchObject({ indicative: true, quantity: null });
  });

  test('Paris avec les jours de l\'app 650 : même prix que sans (les jours locaux et UTC tombent pareil)', () => {
    const p = { serviceTypes: ['house_sitting'], dateMode: 'exact', startDate: '2027-12-14T23:00:00.000Z', endDate: '2027-12-16T23:00:00.000Z', houseSittingVenue: 'owners_home' };
    const withDays = { ...p, startDay: '2027-12-15', endDay: '2027-12-17' };
    expect(engine.estimate({ serviceType: 'house_sitting', rate: 20, post: withDays })).toEqual(engine.estimate({ serviceType: 'house_sitting', rate: 20, post: p }));
    const evening = { serviceTypes: ['home_visit'], dateMode: 'exact', visitsPerDay: 1, startDate: '2027-12-15T08:00:00.000Z', endDate: '2027-12-16T19:00:00.000Z', startDay: '2027-12-15', endDay: '2027-12-16' };
    expect(engine.estimate({ serviceType: 'home_visit', rate: 15, post: evening })).toMatchObject({ quantity: 2, ownerTotal: 36 });
  });
});

describe('B. Vrais routeurs (estimation, candidature, repricing, réservation)', () => {
  const express = require('express');
  const request = require('supertest');
  const mongoose = require('mongoose');
  const { MongoMemoryServer } = require('mongodb-memory-server');

  let mongo; let app;
  let Owner; let Sitter; let Pet; let Post; let Application; let Booking;
  const PASS = 'MotDePasseTest650!';
  const ZONE = { type: 'Point', coordinates: [-30, -35] };
  const LOC = { city: 'Zone test', lat: -35, lng: -30 };
  const hdr = (id, role, v = '23.1.590+650') => ({ 'x-test-user': String(id), 'x-test-role': role, 'X-App-Version': v });
  const S = { sitters: [] };

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
    await mongoose.connect(mongo.getUri());
    Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter');
    Pet = require('../src/models/Pet'); Post = require('../src/models/Post'); Application = require('../src/models/Application');
    Booking = require('../src/models/Booking');
    require('../src/models/Walker'); require('../src/models/Notification'); require('../src/models/AdLead2210');
    await Promise.all([Owner.init(), Sitter.init(), Pet.init(), Post.init(), Application.init(), Booking.init()]);
    S.owner = await Owner.create({ name: 'Ashley Moore', email: 'ashley-price650@example.test', password: PASS, city: 'Zone test', country: 'US', currency: 'USD', verified: true, location: ZONE, acceptedTerms: true, appLocale: 'en' });
    S.pet = await Pet.create({ ownerId: S.owner._id, petName: 'Milo', petType: 'cat' });
    for (let i = 0; i < 4; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      S.sitters.push(await Sitter.create({ name: `Jordan ${i}`, email: `jordan${i}-price650@example.test`, password: PASS, city: 'Zone test', country: 'US', currency: 'USD', dailyRate: 30, visitRate: 15, verified: true, location: ZONE, service: ['home_visit'] }));
    }
    app = express();
    app.use(express.json());
    app.use('/posts', require('../src/routes/postRoutes'));
    app.use('/applications', require('../src/routes/applicationRoutes'));
    app.use('/bookings', require('../src/routes/bookingRoutes'));
    app.use('/pricing', require('../src/routes/pricingRoutes'));
  }, 180000);
  afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

  const createPost = (body) => request(app).post('/posts').set(hdr(S.owner._id, 'owner')).send({
    body: 'Visites pour Milo, zone test.', language: 'en', animalCount: 1, animalTypes: ['cat'], petIds: [String(S.pet._id)], location: LOC,
    serviceTypes: ['home_visit'], dateMode: 'exact', visitsPerDay: 2, ...body,
  });
  const apply = (sitter, body, v) => request(app).post(`/applications?ownerId=${S.owner._id}`).set(hdr(sitter._id, 'sitter', v))
    .send({ petIds: [String(S.pet._id)], serviceType: 'home_visit', description: 'Je passe voir Milo.', ...body });

  test('estimation (postId) et candidature sur une demande de l\'app 650 à Dallas : 4 visites, 72 $', async () => {
    const r = await createPost({ startDate: DAL_START, endDate: DAL_END, dayOnly: false, startDay: '2027-12-15', endDay: '2027-12-16' });
    if (r.status !== 201) console.log('createPost →', r.status, JSON.stringify(r.body)); // eslint-disable-line no-console
    expect(r.status).toBe(201);
    S.post650 = r.body.post;
    const est = await request(app).post('/pricing/estimate').set(hdr(S.sitters[0]._id, 'sitter'))
      .send({ postId: S.post650.id || S.post650._id, serviceType: 'home_visit', rate: 15, currency: 'USD' });
    expect(est.status).toBe(200);
    expect(est.body).toMatchObject({ quantity: 4, unitTotal: 60, ownerTotal: 72 });
    // Gardien sur une app 649 (corps exact, sans les jours) : c'est la DEMANDE qui fixe la quantité.
    const a = await apply(S.sitters[0], { postId: S.post650.id || S.post650._id, serviceDate: DAL_START, startDate: DAL_START, endDate: DAL_END, timeSlot: '9:00 AM' }, '23.1.589+649');
    if (a.status !== 201) console.log('apply →', a.status, JSON.stringify(a.body)); // eslint-disable-line no-console
    expect(a.status).toBe(201);
    expect(a.body.application.pricing).toMatchObject({ basePrice: 60, totalPrice: 72 });
    S.app650 = a.body.application;
  });

  test('estimation avec une demande envoyée dans le corps (post.startDay / endDay) : 72 $ ; sans jours : 108 $ (inchangé)', async () => {
    const send = (post) => request(app).post('/pricing/estimate').set(hdr(S.owner._id, 'owner')).send({ serviceType: 'home_visit', rate: 15, post });
    const withDays = await send(visitPost({ startDay: '2027-12-15', endDay: '2027-12-16' }));
    expect(withDays.body).toMatchObject({ quantity: 4, ownerTotal: 72 });
    const without = await send(visitPost());
    expect(without.body).toMatchObject({ quantity: 6, ownerTotal: 108 });
  });

  test('demande créée par une app 649 (sans jours) : candidature au prix d\'avant, 108 $', async () => {
    // Une semaine plus tard (même forme : 22 → 23 local, fin 02:00 UTC le 24) — l'anti-doublon refuse une 2e demande identique.
    const S2 = '2027-12-22T15:00:00.000Z'; const E2 = '2027-12-24T02:00:00.000Z';
    const r = await createPost({ startDate: S2, endDate: E2 });
    if (r.status !== 201) console.log('createPost 649 →', r.status, JSON.stringify(r.body)); // eslint-disable-line no-console
    expect(r.status).toBe(201);
    expect(r.body.post.startDay || '').toBe('');
    const a = await apply(S.sitters[1], { postId: r.body.post.id || r.body.post._id, serviceDate: S2, startDate: S2, endDate: E2, timeSlot: '9:00 AM' }, '23.1.589+649');
    expect(a.status).toBe(201);
    expect(a.body.application.pricing).toMatchObject({ basePrice: 90, totalPrice: 108 });
  });

  test('« dates à prévoir » puis dates posées avec les jours (PATCH) : candidature recalculée à 72 $', async () => {
    const r = await createPost({ dateMode: 'tbd' });
    expect(r.status).toBe(201);
    const pid = r.body.post.id || r.body.post._id;
    const a = await apply(S.sitters[2], { postId: pid, timeSlot: 'flexible' });
    expect(a.status).toBe(201);
    expect(a.body.application.pricing.indicative).toBe(true);
    const u = await request(app).put(`/posts/${pid}`).set(hdr(S.owner._id, 'owner'))
      .send({ dateMode: 'exact', startDate: DAL_START, endDate: DAL_END, startDay: '2027-12-15', endDay: '2027-12-16' });
    if (![200, 201].includes(u.status)) console.log('updatePost →', u.status, JSON.stringify(u.body)); // eslint-disable-line no-console
    expect([200, 201]).toContain(u.status);
    const fresh = await Application.findById(a.body.application.id || a.body.application._id).lean();
    expect(fresh.pricing).toMatchObject({ basePrice: 60, totalPrice: 72 });
    expect(fresh).toMatchObject({ serviceDay: '2027-12-15', endDay: '2027-12-16' });
  });

  test('acceptation → réservation au même prix (72 $), accord : jours locaux', async () => {
    const id = S.app650.id || S.app650._id;
    const r = await request(app).post(`/applications/${id}/respond`).set(hdr(S.owner._id, 'owner')).send({ action: 'accept' });
    if (r.status !== 200) console.log('accept →', r.status, JSON.stringify(r.body)); // eslint-disable-line no-console
    expect(r.status).toBe(200);
    const b = await Booking.findOne({ ownerId: S.owner._id }).sort({ createdAt: -1 }).lean();
    expect(b.pricing).toMatchObject({ basePrice: 60, totalPrice: 72 });
    expect(b).toMatchObject({ serviceDay: '2027-12-15', endDay: '2027-12-16' });
    const ag = await request(app).get(`/bookings/${b._id}/agreement`).set(hdr(S.owner._id, 'owner'));
    expect(ag.status).toBe(200);
    const body = ag.body.agreement || ag.body;
    expect(body.serviceDateCalendar).toBe('2027-12-15');
  });
});
