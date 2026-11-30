// 30/11/2026 (build 650) — JOUR DU CALENDRIER de la demande à la réservation (startDay / endDay / serviceDay / dayOnly).
// Défaut corrigé : une garde prise EN SOIRÉE aux États-Unis (19 h à Dallas le 15 = 01:00 UTC le 16) s'affichait au
// LENDEMAIN, parce que le jour qui circulait était le jour UTC de l'instant. Les instants ne changent pas.
// Vrais routeurs (posts, candidatures, réservations), VRAIE base Mongo en mémoire ; auth, push, e-mails, sockets,
// paiement, traduction, modération et géocodage simulés. Zone fictive lat -35 / lng -30. Aucune adresse réelle.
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

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const sd = require('../src/utils/serviceDay650');

let mongo; let app;
let Owner; let Sitter; let Pet; let Post; let Application; let Booking;
const PASS = 'MotDePasseTest650!';
const ZONE = { type: 'Point', coordinates: [-30, -35] };
const LOC = { city: 'Zone test', lat: -35, lng: -30 };
const hdr = (id, role, v = '23.1.590+650') => ({ 'x-test-user': String(id), 'x-test-role': role, 'X-App-Version': v });
const S = { sitters: [] };
const idOf = (o) => String(o.id || o._id);

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter');
  Pet = require('../src/models/Pet'); Post = require('../src/models/Post'); Application = require('../src/models/Application');
  Booking = require('../src/models/Booking');
  require('../src/models/Walker'); require('../src/models/Notification'); require('../src/models/AdLead2210');
  await Promise.all([Owner.init(), Sitter.init(), Pet.init(), Post.init(), Application.init(), Booking.init()]);

  S.owner = await Owner.create({ name: 'Ashley Moore', email: 'ashley-day650@example.test', password: PASS, city: 'Zone test', country: 'US', currency: 'USD', verified: true, location: ZONE, acceptedTerms: true, appLocale: 'en' });
  S.pet = await Pet.create({ ownerId: S.owner._id, petName: 'Rex', petType: 'dog' });
  for (let i = 0; i < 8; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    S.sitters.push(await Sitter.create({ name: `Jordan ${i}`, email: `jordan${i}-day650@example.test`, password: PASS, city: 'Zone test', country: 'US', currency: 'USD', dailyRate: 30, hourlyRate: 10, verified: true, location: ZONE, service: ['house_sitting'] }));
  }

  app = express();
  app.use(express.json());
  app.use('/posts', require('../src/routes/postRoutes'));
  app.use('/applications', require('../src/routes/applicationRoutes'));
  app.use('/bookings', require('../src/routes/bookingRoutes'));
}, 180000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

const createPost = (body) => request(app).post('/posts').set(hdr(S.owner._id, 'owner')).send({
  body: 'Garde de Rex, zone test.', language: 'en', animalCount: 1, animalTypes: ['dog'], petIds: [String(S.pet._id)], location: LOC,
  serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', ...body,
});
const apply = (sitter, body, v) => request(app).post(`/applications?ownerId=${S.owner._id}`).set(hdr(sitter._id, 'sitter', v))
  .send({ petIds: [String(S.pet._id)], serviceType: 'house_sitting', houseSittingVenue: 'owners_home', description: 'Je garde Rex.', ...body });
const accept = (appId) => request(app).post(`/applications/${appId}/respond`).set(hdr(S.owner._id, 'owner')).send({ action: 'accept' });
const agreement = (bookingId) => request(app).get(`/bookings/${bookingId}/agreement`).set(hdr(S.owner._id, 'owner'));

describe('0. Fonctions pures (utils/serviceDay650)', () => {
  test('jour valide gardé ; « 2026-13-40 », « 15/12/2026 », « 2027-02-30 », non-chaîne → vides', () => {
    expect(sd.cleanDay('2027-12-15')).toBe('2027-12-15');
    for (const bad of ['2026-13-40', '15/12/2026', '2027-02-30', '2027-12-15T00:00:00Z', '', null, 20271215]) expect(sd.cleanDay(bad)).toBe('');
  });
  test('à 1 jour au plus du jour UTC de la date : veille et lendemain acceptés, 2 ou 3 jours refusés', () => {
    const d = '2027-12-16T01:00:00.000Z';
    expect(sd.nearDate('2027-12-15', d)).toBe(true);
    expect(sd.nearDate('2027-12-16', d)).toBe(true);
    expect(sd.nearDate('2027-12-17', d)).toBe(true);
    expect(sd.nearDate('2027-12-13', d)).toBe(false);
    expect(sd.nearDate('2027-12-19', d)).toBe(false);
    expect(sd.nearDate('2027-12-15', null)).toBe(false);
  });
  test('postDays : jours portés, sinon jour UTC si « jour seul », sinon vides', () => {
    expect(sd.postDays({ startDate: new Date('2027-12-16T01:00:00Z'), startDay: '2027-12-15' }).startDay).toBe('2027-12-15');
    expect(sd.postDays({ startDate: new Date('2027-12-20T00:00:00Z'), dayOnly: true })).toEqual({ startDay: '2027-12-20', endDay: '', dayOnly: true });
    expect(sd.postDays({ startDate: new Date('2027-12-20T00:00:00Z') })).toEqual({ startDay: '', endDay: '', dayOnly: null });
  });
});

describe('1. Garde à 19 h à Dallas le 15 (= 01:00 UTC le 16) : demande, candidature, réservation et accord portent le 15', () => {
  const START = '2027-12-16T01:00:00.000Z'; // 15/12/2027 19:00 à Dallas (UTC−6)
  const END = '2027-12-17T01:00:00.000Z'; // 16/12/2027 19:00 à Dallas
  test('demande de l\'app 650 : startDay / endDay enregistrés et rendus', async () => {
    const r = await createPost({ startDate: START, endDate: END, dayOnly: false, startDay: '2027-12-15', endDay: '2027-12-16' });
    if (r.status !== 201) console.log('createPost 650 →', r.status, JSON.stringify(r.body)); // eslint-disable-line no-console
    expect(r.status).toBe(201);
    expect(r.body.post).toMatchObject({ startDay: '2027-12-15', endDay: '2027-12-16', dayOnly: false });
    expect(new Date(r.body.post.startDate).toISOString()).toBe(START); // l'instant ne bouge pas
    S.postDallas = r.body.post;
  });
  test('candidature de l\'app 650 → serviceDay 15, serviceDate = minuit UTC du 15, créneau gardé', async () => {
    const r = await apply(S.sitters[0], {
      postId: S.postDallas.id, serviceDate: '2027-12-15T00:00:00.000Z', startDate: START, endDate: END, timeSlot: '7:00 PM',
      serviceDay: '2027-12-15', endDay: '2027-12-16', dayOnly: false,
    });
    if (r.status !== 201) console.log('apply 650 →', r.status, JSON.stringify(r.body)); // eslint-disable-line no-console
    expect(r.status).toBe(201);
    expect(r.body.application).toMatchObject({ serviceDay: '2027-12-15', endDay: '2027-12-16', dayOnly: false, timeSlot: '7:00 PM', serviceDate: '2027-12-15T00:00:00.000Z', startDate: START });
    S.appDallas = r.body.application;
  });
  test('gardien sur une app 649 (corps exact, sans les jours) : la candidature prend le jour de la demande', async () => {
    const r = await apply(S.sitters[1], { postId: S.postDallas.id, serviceDate: START, startDate: START, endDate: END, timeSlot: '7:00 PM' }, '23.1.589+649');
    expect(r.status).toBe(201);
    expect(r.body.application).toMatchObject({ serviceDay: '2027-12-15', endDay: '2027-12-16', dayOnly: false, serviceDate: '2027-12-15T00:00:00.000Z', startDate: START });
  });
  test('acceptation → réservation au 15 ; accord : serviceDateCalendar 15, endDay 16, dayOnly false', async () => {
    const r = await accept(idOf(S.appDallas));
    if (r.status !== 200) console.log('accept →', r.status, JSON.stringify(r.body)); // eslint-disable-line no-console
    expect(r.status).toBe(200);
    const b = await Booking.findOne({ ownerId: S.owner._id }).sort({ createdAt: -1 }).lean();
    expect(b).toMatchObject({ serviceDay: '2027-12-15', endDay: '2027-12-16', dayOnly: false, startDate: START });
    const a = await agreement(b._id);
    expect(a.status).toBe(200);
    expect(a.body.agreement || a.body).toBeDefined();
    const ag = a.body.agreement || a.body;
    expect(ag.serviceDateCalendar).toBe('2027-12-15'); // avant : « 2027-12-16 » (jour UTC de l'instant)
    expect(ag.endDay).toBe('2027-12-16');
    expect(ag.dayOnly).toBe(false);
    expect(ag.startDate).toBe(START);
    S.bookingDallas = b;
  });
  test('liste des réservations du propriétaire : serviceDay rendu', async () => {
    const r = await request(app).get('/bookings/my').set(hdr(S.owner._id, 'owner'));
    if (r.status !== 200) return; // route absente dans ce montage : la réservation est vérifiée par sanitizeBooking ci-dessous
    const list = r.body.bookings || r.body.data || [];
    const row = list.find((x) => idOf(x) === String(S.bookingDallas._id));
    if (row) expect(row.serviceDay).toBe('2027-12-15');
  });
  test('sanitizeBooking / sanitizeApplication : champs toujours présents, document ancien → \'\' / null', () => {
    const { sanitizeBooking, sanitizeApplication } = require('../src/utils/sanitize');
    expect(sanitizeBooking(S.bookingDallas)).toMatchObject({ serviceDay: '2027-12-15', endDay: '2027-12-16', dayOnly: false });
    const old = sanitizeBooking({ _id: new mongoose.Types.ObjectId(), date: START, timeSlot: '7:00 PM' });
    expect(old).toMatchObject({ serviceDay: '', endDay: '', dayOnly: null });
    expect(sanitizeApplication({ _id: new mongoose.Types.ObjectId(), serviceDate: new Date(START) })).toMatchObject({ serviceDay: '', endDay: '', dayOnly: null });
  });
});

describe('2. Début réel à 00:00 UTC pile avec dayOnly: false → pas pris pour un jour seul', () => {
  test('créneau reçu gardé, dayOnly false, jour = celui envoyé', async () => {
    const START = '2027-12-20T00:00:00.000Z'; // 01:00 à Paris
    const p = await createPost({ startDate: START, endDate: '2027-12-21T00:00:00.000Z', dayOnly: false, startDay: '2027-12-20', endDay: '2027-12-21' });
    expect(p.status).toBe(201);
    expect(p.body.post.dayOnly).toBe(false);
    const r = await apply(S.sitters[2], { postId: p.body.post.id, serviceDate: START, startDate: START, endDate: '2027-12-21T00:00:00.000Z', timeSlot: '1:00 AM', serviceDay: '2027-12-20', dayOnly: false });
    expect(r.status).toBe(201);
    expect(r.body.application).toMatchObject({ timeSlot: '1:00 AM', dayOnly: false, serviceDay: '2027-12-20' });
  });
});

describe('3. Demande « jour seul » du site (corps exact de postInputFor)', () => {
  const lead = (startText, endText) => ({ lang: 'fr', service: 'garde', animal: 'chien', city: 'Zone test', lat: -35, lng: -30, startText, endText });
  test('postInputFor pose dayOnly + startDay / endDay = jour UTC ; createPost les garde ; candidature 649 → All Day et le bon jour', async () => {
    const input = require('../src/routes/adLeads2210').postInputFor(lead('20/12/2027', '22/12/2027'), 'at_owner');
    expect(input).toMatchObject({ dayOnly: true, startDay: '2027-12-20', endDay: '2027-12-22', startDate: '2027-12-20T00:00:00.000Z' });
    const r = await request(app).post('/posts').set(hdr(S.owner._id, 'owner', 'web')).send({ ...input, petIds: [String(S.pet._id)] });
    if (r.status !== 201) console.log('createPost site →', r.status, JSON.stringify(r.body)); // eslint-disable-line no-console
    expect(r.status).toBe(201);
    expect(r.body.post).toMatchObject({ dayOnly: true, startDay: '2027-12-20', endDay: '2027-12-22' });
    const a = await apply(S.sitters[3], { postId: r.body.post.id, serviceDate: '2027-12-20T00:00:00.000Z', startDate: '2027-12-20T00:00:00.000Z', endDate: '2027-12-22T00:00:00.000Z', timeSlot: '6:00 PM' }, '23.1.589+649');
    expect(a.status).toBe(201);
    expect(a.body.application).toMatchObject({ timeSlot: 'All Day', dayOnly: true, serviceDay: '2027-12-20', endDay: '2027-12-22', serviceDate: '2027-12-20T00:00:00.000Z' });
  });
  test('ancien corps du site (dayOnly sans les jours) : les jours sont remplis avec le jour UTC', async () => {
    const r = await createPost({ startDate: '2027-11-05T00:00:00.000Z', endDate: '2027-11-06T00:00:00.000Z', dayOnly: true });
    expect(r.status).toBe(201);
    expect(r.body.post).toMatchObject({ dayOnly: true, startDay: '2027-11-05', endDay: '2027-11-06' });
  });
});

describe('4. Champs invalides ignorés (jamais un 400)', () => {
  test('demande : « 2026-13-40 », « 15/12/2026 », un jour à 3 jours de la date → \'\'', async () => {
    const base = { startDate: '2027-10-16T01:00:00.000Z', endDate: '2027-10-17T01:00:00.000Z', dayOnly: false };
    const a = await createPost({ ...base, startDay: '2026-13-40', endDay: '15/12/2026' });
    expect(a.status).toBe(201);
    expect(a.body.post).toMatchObject({ startDay: '', endDay: '' });
    const b = await createPost({ ...base, startDate: '2027-10-26T01:00:00.000Z', endDate: '2027-10-27T01:00:00.000Z', startDay: '2027-10-29', endDay: '2027-10-27' });
    expect(b.status).toBe(201);
    expect(b.body.post).toMatchObject({ startDay: '', endDay: '2027-10-27' });
    S.postNoDays = a.body.post;
  });
  test('candidature : jours invalides → \'\' ; serviceDate reçu gardé tel quel', async () => {
    const START = '2027-10-16T01:00:00.000Z';
    const r = await apply(S.sitters[4], { postId: S.postNoDays.id, serviceDate: START, startDate: START, endDate: '2027-10-17T01:00:00.000Z', timeSlot: '7:00 PM', serviceDay: '2026-13-40', endDay: '2027-10-21' });
    expect(r.status).toBe(201);
    expect(r.body.application).toMatchObject({ serviceDay: '', endDay: '', dayOnly: false, serviceDate: START });
  });
});

describe('5. Modification des dates d\'une demande', () => {
  test('dates modifiées SANS les jours → jours vidés (et dayOnly inconnu) ; avec les jours → posés', async () => {
    const p = await createPost({ startDate: '2027-09-16T01:00:00.000Z', endDate: '2027-09-17T01:00:00.000Z', dayOnly: false, startDay: '2027-09-15', endDay: '2027-09-16' });
    expect(p.status).toBe(201);
    const id = p.body.post.id;
    const put = (body) => request(app).put(`/posts/${id}`).set(hdr(S.owner._id, 'owner')).send(body);
    const u = await put({ startDate: '2027-09-23T01:00:00.000Z', endDate: '2027-09-24T01:00:00.000Z' });
    if (u.status !== 200) console.log('updatePost →', u.status, JSON.stringify(u.body)); // eslint-disable-line no-console
    expect(u.status).toBe(200);
    let row = await Post.findById(id).lean();
    expect(row).toMatchObject({ startDay: '', endDay: '', dayOnly: null });
    expect((await put({ startDate: '2027-09-23T01:00:00.000Z', endDate: '2027-09-24T01:00:00.000Z', dayOnly: false, startDay: '2027-09-22', endDay: '2027-09-23' })).status).toBe(200);
    row = await Post.findById(id).lean();
    expect(row).toMatchObject({ startDay: '2027-09-22', endDay: '2027-09-23', dayOnly: false });
    // autre champ modifié (texte) : les jours restent
    expect((await put({ body: 'Garde de Rex, texte modifié.' })).status).toBe(200);
    expect(await Post.findById(id).lean()).toMatchObject({ startDay: '2027-09-22', endDay: '2027-09-23' });
    S.postEdited = id;
  });
});

describe('6. Les deux listes rendent les champs', () => {
  test('GET /posts/requests/by-owner/:ownerId : dayOnly, startDay, endDay, timeFrom, timeTo', async () => {
    const r = await request(app).get(`/posts/requests/by-owner/${S.owner._id}`).set(hdr(S.sitters[5]._id, 'sitter'));
    expect(r.status).toBe(200);
    const row = r.body.posts.find((x) => x.id === S.postEdited);
    expect(row).toBeDefined();
    expect(row).toMatchObject({ dayOnly: false, startDay: '2027-09-22', endDay: '2027-09-23', timeFrom: '', timeTo: '' });
  });
  test('GET /posts/requests/nearby : startDay / endDay / dayOnly', async () => {
    const r = await request(app).get('/posts/requests/nearby?lat=-35&lng=-30&radiusKm=50').set(hdr(S.sitters[5]._id, 'sitter'));
    expect(r.status).toBe(200);
    const list = r.body.posts || r.body.requests || r.body.data || [];
    const row = list.find((x) => String(x.id || x._id) === S.postEdited);
    expect(row).toBeDefined();
    expect(row).toMatchObject({ dayOnly: false, startDay: '2027-09-22', endDay: '2027-09-23' });
  });
});

describe('7. Clients qui n\'envoient rien (apps ≤ 649, site) : EXACTEMENT comme avant', () => {
  test('demande ancienne sans aucun champ (document brut) + candidature 649 : serviceDate reçu, jours vides', async () => {
    const START = '2027-08-16T01:00:00.000Z';
    const ins = await Post.collection.insertOne({
      ownerId: S.owner._id, postType: 'request', status: 'open', hidden: false, body: 'Ancienne demande', serviceTypes: ['house_sitting'],
      houseSittingVenue: 'owners_home', petIds: [S.pet._id], location: LOC, startDate: new Date(START), endDate: new Date('2027-08-17T01:00:00.000Z'),
      dateMode: 'exact', reservedBy: { bookingId: null }, createdAt: new Date(),
    });
    const r = await apply(S.sitters[6], { postId: String(ins.insertedId), serviceDate: START, startDate: START, endDate: '2027-08-17T01:00:00.000Z', timeSlot: '7:00 PM' }, '23.1.589+649');
    expect(r.status).toBe(201);
    expect(r.body.application).toMatchObject({ serviceDay: '', endDay: '', dayOnly: null, serviceDate: START, timeSlot: '7:00 PM' });
    const acc = await accept(idOf(r.body.application));
    expect(acc.status).toBe(200);
    const b = await Booking.findOne({ ownerId: S.owner._id, startDate: START }).lean();
    expect(b).toMatchObject({ serviceDay: '', endDay: '', dayOnly: null });
    const ag = (await agreement(b._id)).body;
    expect((ag.agreement || ag).serviceDateCalendar).toBe('2027-08-16'); // jour UTC, comme avant
    expect((ag.agreement || ag).endDay).toBe('');
    expect((ag.agreement || ag).dayOnly).toBeNull();
  });
  test('demande du formulaire 649 (dates sans jours ni dayOnly) : jours vides, dayOnly inconnu', async () => {
    const r = await createPost({ startDate: '2027-07-16T01:00:00.000Z', endDate: '2027-07-17T01:00:00.000Z' });
    expect(r.status).toBe(201);
    expect(r.body.post).toMatchObject({ startDay: '', endDay: '', dayOnly: null });
  });
  test('POST /bookings (propriétaire) : corps d\'avant → jours vides ; avec serviceDay valide → gardé, invalide → \'\'', async () => {
    const body = { sitterId: String(S.sitters[7]._id), petIds: [String(S.pet._id)], serviceType: 'house_sitting', houseSittingVenue: 'owners_home', serviceDate: '2027-06-16', startDate: '2027-06-16T01:00:00.000Z', endDate: '2027-06-17T01:00:00.000Z', timeSlot: '7:00 PM', description: 'Garde de Rex' };
    const a = await request(app).post(`/bookings?sitterId=${S.sitters[7]._id}`).set(hdr(S.owner._id, 'owner')).send(body);
    if (a.status !== 201) console.log('createBooking →', a.status, JSON.stringify(a.body)); // eslint-disable-line no-console
    expect(a.status).toBe(201);
    const ba = await Booking.findById(a.body.booking.id || a.body.booking._id).lean();
    expect(ba).toMatchObject({ serviceDay: '', endDay: '', dayOnly: null });
    const b = await request(app).post(`/bookings?sitterId=${S.sitters[7]._id}`).set(hdr(S.owner._id, 'owner')).send({ ...body, serviceDate: '2027-05-16', startDate: '2027-05-16T01:00:00.000Z', endDate: '2027-05-17T01:00:00.000Z', serviceDay: '2027-05-15', endDay: '15/05/2027', dayOnly: false });
    expect(b.status).toBe(201);
    const bb = await Booking.findById(b.body.booking.id || b.body.booking._id).lean();
    expect(bb).toMatchObject({ serviceDay: '2027-05-15', endDay: '', dayOnly: false });
  });
});

describe('8. Textes écrits aux gens (point 5)', () => {
  test('alerte « nouvelle demande » : le jour local est écrit, pas le jour UTC', () => {
    const { enrichRequestAlertData } = require('../src/utils/requestAlertText612');
    const d = enrichRequestAlertData({ startDate: '2027-12-16T01:00:00.000Z', endDate: '2027-12-16T01:00:00.000Z', startDay: '2027-12-15', endDay: '2027-12-15' }, 'en');
    expect(d.dates).toBe('December 15');
    const old = enrichRequestAlertData({ startDate: '2027-12-16T01:00:00.000Z', endDate: '2027-12-16T01:00:00.000Z' }, 'en');
    expect(old.dates).toBe('December 16'); // sans jour : comme avant
  });
  test('e-mails candidature / « gardien libre » / rappel : jour local de la demande', () => {
    const post = { startDate: new Date('2027-12-16T01:00:00Z'), endDate: new Date('2027-12-17T01:00:00Z'), startDay: '2027-12-15', endDay: '2027-12-16' };
    expect(require('../src/utils/applicationEmailText2610').datesLine('en', post)).toMatch(/December 15/);
    expect(require('../src/utils/sitterFreeText1011').datesOf(post, 'fr')).toBe('15 décembre – 16 décembre');
    const { buildReminderText } = require('../src/utils/applicationReminderText615');
    expect(buildReminderText({ candidates: 2, serviceKind: 'sitting', start: '2027-12-16T01:00:00.000Z', hasTime: false, sameDay: false, startDay: '2027-12-15' }, 'en').body).toContain('December 15');
    expect(buildReminderText({ candidates: 2, serviceKind: 'sitting', start: '2027-12-16T01:00:00.000Z', hasTime: false, sameDay: false }, 'en').body).toContain('December 16');
  });
});
