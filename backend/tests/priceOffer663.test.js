// 663 (FLO, lot PRIX — essai réel de Daniel du 12/12/2026 : « Proposer un autre prix » refusé deux fois en 409).
//   A. CAUSE RACINE (fonctions pures) : une date AVEC heure est un INSTANT réel (l'app envoie `toUtc()`), plus une
//      heure « murale ». Cas de production rejoués : promenade du 12/12 à Pego (14:52Z), promenade du 08/12 à 20 h
//      vue à 19 h 41 ; demandes « jour seul » (site, pub) ; garde ; Dallas.
//   B. FENÊTRE (vraie application, charges utiles de l'app 662) : promenade dans 30 min, dans 5 min, commencée
//      depuis 2 min → proposition acceptée ; créneau terminé → refusée ; 20 h vu à 19 h 41 → acceptée ;
//      coupe-circuit PRICE_OFFER_663=off → l'ancien refus revient.
//   C. PRIX : profil à 15 € sans effet sur une base publiée à 5 € ; 6 → 8 € ; refus puis acceptation ; virgule ;
//      double envoi ; total à payer = version acceptée.
//   D. APRÈS LE CHOIX, AVANT LE PAIEMENT : proposition acceptée ; la RÉSERVATION prend le prix accepté ;
//      l'intention de paiement est créée au nouveau montant ; page de paiement ouverte → fermée ; paiement en cours
//      de vérification → refus clair, rien ne change ; réservation payée → refus, historique intact.
//   E. Vue du propriétaire (phase, paiement, qui doit agir) et demande « réservée » par un choix non payé.
//   F. Messages automatiques : un seul message par proposition, avec le repère de la demande.
// VRAIE base Mongo en mémoire, VRAIE application Express. Zone fictive lat -35 / lng -30. Aucun envoi réel,
// aucun appel à Airwallex (service simulé, état des intentions tenu dans PI).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
delete process.env.PRICE_OFFER_2211;
delete process.env.PRICE_OFFER_663;
delete process.env.SLOT_INSTANT_663;
delete process.env.OWNER_PRICE_661;
delete process.env.PRICE_OFFER_EMAIL_UNVERIFIED;
delete process.env.PUBLIC_API_URL;

const mockIntents = [];
const mockPI = new Map(); // id → { status, amount, currency, created_at, metadata }
const mockCancelled = [];
const INTENTS = mockIntents; const PI = mockPI; const CANCELLED = mockCancelled;
jest.mock('../src/services/airwallexService', () => {
  const actual = jest.requireActual('../src/services/airwallexService');
  return {
    ...actual,
    findOrCreateCustomer: jest.fn(async ({ userId }) => ({ id: `cus_test_${userId}` })),
    findCustomerByMerchantId: jest.fn(async () => null),
    retrieveCustomer: jest.fn(async (id) => ({ id })),
    listAllPaymentConsents: jest.fn(async () => []),
    listPaymentMethods: jest.fn(async () => []),
    createPlatformPaymentIntent: jest.fn(async (body) => {
      mockIntents.push(body);
      const id = `int_663_${mockIntents.length}`;
      mockPI.set(id, { id, client_secret: 'cs', status: 'REQUIRES_PAYMENT_METHOD', amount: body.amount / 100, currency: body.currency, created_at: new Date().toISOString(), metadata: body.metadata || {} });
      return { ...mockPI.get(id) };
    }),
    retrievePaymentIntent: jest.fn(async (id) => {
      const x = mockPI.get(id);
      if (!x) throw new Error('intent not found');
      if (x.fail) throw new Error('network');
      return { ...x };
    }),
    cancelPaymentIntent: jest.fn(async (id) => {
      const x = mockPI.get(id);
      if (!x) throw new Error('intent not found');
      if (['SUCCEEDED', 'REQUIRES_CAPTURE'].includes(x.status)) { const e = new Error('invalid_status_for_operation'); e.status = 400; throw e; }
      x.status = 'CANCELLED';
      mockCancelled.push(id);
      return { ...x };
    }),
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
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async () => ({ messageId: 'mock' })), sendTemplatedEmail: jest.fn(async () => ({})) };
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

const MIN = 60000;
let mongo; let app;
let Owner; let Walker; let Sitter; let Pet; let Post; let Application; let Booking; let Message; let Conversation;
const PASS = 'MotDePasseTest663!';
const ZONE = { type: 'Point', coordinates: [-30, -35] };
const LOC = { city: 'Zone test', lat: -35, lng: -30 };
const API = '/api/v1';
// En-têtes de l'app 662 (celle des téléphones de Daniel le 12/12).
const hdr = (id, role) => ({ 'x-test-user': String(id), 'x-test-role': role, 'X-App-Version': '23.1.624+662' });
const S = {};
const svc = () => require('../src/services/priceOffer2211');
const slot = () => require('../src/utils/slotWindow663');
const blocker = (...a) => require('../src/services/sitterFree1011').postBlocker(...a);
const settle = async () => { await svc().effects(); };
const ownerOf = {}; // candidature → son propriétaire (un propriétaire par cas : deux demandes identiques du même compte sont refusées)
const offer = async (appId, amount, who = ownerOf[appId]) => {
  const r = await request(app).post(`${API}/applications/${appId}/price-offer`).set(hdr(who._id, 'owner')).send({ amount });
  await settle();
  return r;
};
const answer = async (appId, who, body, role = 'walker') => {
  const r = await request(app).post(`${API}/applications/${appId}/price-offer/answer`).set(hdr(who._id, role)).send(body);
  await settle();
  return r;
};
const choose = (appId, who = ownerOf[appId]) => request(app).post(`${API}/applications/${appId}/respond`).set(hdr(who._id, 'owner')).send({ action: 'accept' });
const payIntent = async (bookingId) => {
  const b = await Booking.findById(bookingId).select('ownerId').lean();
  return request(app).post(`${API}/bookings/${bookingId}/create-payment-intent`).set(hdr(b.ownerId, 'owner')).send({});
};
const mine = (appId) => request(app).get(`${API}/applications/my`).set(hdr(ownerOf[appId]._id, 'owner')).expect(200);
const fresh = (id) => Application.findById(id).lean();
const iso = (d) => new Date(d).toISOString();
const localDay = (d) => new Date(d).toISOString().slice(0, 10);

/** Ce que l'app 662 envoie pour une promenade AVEC heure : instants UTC réels, `dayOnly: false`, jours locaux, durée, prix fixé. */
const walkBody662 = (start, { minutes = 60, budget = 10, pet } = {}) => ({
  body: 'Promenade de test 663, zone test.', language: 'fr', animalCount: 1, animalTypes: ['dog'], petIds: [String(pet._id)], location: LOC,
  serviceTypes: ['dog_walking'], serviceLocation: 'pickup', walkDurationMinutes: minutes, dateMode: 'exact',
  startDate: iso(start), endDate: iso(new Date(start).getTime() + minutes * MIN), dayOnly: false, startDay: localDay(start), endDay: localDay(new Date(start).getTime() + minutes * MIN),
  budget, budgetCurrency: 'EUR', ownerPriceFixed: true,
});
let seq = 0;
/**
 * Publie une promenade avec la charge utile de l'app 662 et fait postuler un promeneur.
 *  · départ À VENIR (dans 30 min, dans 5 min…) : publié TEL QUEL par la vraie route, rien n'est retouché en base ;
 *  · départ déjà PASSÉ (promenade commencée) : la publication d'un départ passé étant refusée ou recalée par le
 *    lot FORMULAIRE, la demande est publiée pour dans 3 h puis son début est placé à `startAt` en base — c'est le
 *    temps qui passe entre la publication et la proposition.
 */
const walkCase = async (startAt, { minutes = 60, budget = 10, walker = null } = {}) => {
  seq += 1;
  const owner = await Owner.create({ ...S.fr, name: `John ${seq} Essai`, email: `prix663.o${seq}@example.org`, acceptedTerms: true });
  const pet = await Pet.create({ ownerId: owner._id, petName: 'Helios', petType: 'dog' });
  const direct = !!startAt && new Date(startAt).getTime() > Date.now() + 2 * MIN;
  const future = direct ? new Date(startAt) : new Date(Date.now() + 3 * 60 * MIN + seq * 7 * MIN);
  const body = walkBody662(future, { minutes, budget, pet });
  const r = await request(app).post(`${API}/posts`).set(hdr(owner._id, 'owner')).send({ ...body, body: `Promenade de test 663 n° ${seq}, zone test.` });
  if (r.status !== 201) console.log('post →', r.status, JSON.stringify(r.body)); // eslint-disable-line no-console
  expect(r.status).toBe(201);
  const postId = String(r.body.post.id || r.body.post._id);
  const w = walker || await Walker.create({ ...S.fr, name: `Promeneur ${seq} Essai`, email: `prix663.w${seq}@example.org`, walkRates: [{ durationMinutes: 30, basePrice: 15, currency: 'EUR', enabled: true }, { durationMinutes: 60, basePrice: 15, currency: 'EUR', enabled: true }] });
  const a = await request(app).post(`${API}/applications?ownerId=${owner._id}`).set(hdr(w._id, 'walker')).send({
    postId, description: 'Je suis disponible.', timeSlot: 'morning', serviceType: 'dog_walking', duration: minutes,
    serviceDate: body.startDate, startDate: body.startDate, endDate: body.endDate, serviceDay: body.startDay, endDay: body.endDay, dayOnly: false,
  });
  if (a.status !== 201) console.log('apply →', a.status, JSON.stringify(a.body)); // eslint-disable-line no-console
  expect(a.status).toBe(201);
  const appId = String(a.body.application.id || a.body.application._id);
  if (startAt && !direct) {
    const s = new Date(startAt);
    const e = new Date(s.getTime() + minutes * MIN);
    await Post.updateOne({ _id: postId }, { $set: { startDate: s, endDate: e, startDay: localDay(s), endDay: localDay(e), dayOnly: false } });
    await Application.updateOne({ _id: appId }, { $set: { startDate: s, endDate: e } });
    // La proposition compare la demande à celle de la candidature (requestKey) : relue à chaque appel, rien à refaire.
  }
  ownerOf[appId] = owner;
  return { postId, appId, walker: w, owner };
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Walker = require('../src/models/Walker'); Sitter = require('../src/models/Sitter');
  Pet = require('../src/models/Pet'); Post = require('../src/models/Post'); Application = require('../src/models/Application');
  Booking = require('../src/models/Booking'); Message = require('../src/models/Message'); Conversation = require('../src/models/Conversation');
  require('../src/models/Block');
  await Promise.all([Owner.init(), Walker.init(), Sitter.init(), Pet.init(), Post.init(), Application.init(), Booking.init()]);
  app = require('../src/app');
  S.fr = { password: PASS, city: 'Zone test', country: 'FR', currency: 'EUR', verified: true, location: ZONE, appLocale: 'fr' };
}, 180000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('A. Cause racine : instant réel ou heure murale (fonctions pures)', () => {
  const walk = (o) => ({ postType: 'request', serviceTypes: ['dog_walking'], dateMode: 'exact', walkDurationMinutes: 60, ...o });
  const sit = (o) => ({ postType: 'request', serviceTypes: ['house_sitting'], dateMode: 'exact', ...o });

  test('12/12, production : promenade 14:52Z à Pego, vue à 14:54:56Z — commencée depuis 3 min, créneau jusqu’à 15:52Z', () => {
    const post = walk({ startDate: new Date('2026-12-12T14:52:00.000Z'), endDate: new Date('2026-12-12T15:52:00.000Z'), dayOnly: false, startDay: '2026-12-12', endDay: '2026-12-12' });
    const w = slot().slotWindow(post, 'Europe/Madrid');
    expect(iso(w.start)).toBe('2026-12-12T14:52:00.000Z'); // jamais décalé
    expect(iso(w.end)).toBe('2026-12-12T15:52:00.000Z');
    const now = new Date('2026-12-12T14:54:56.000Z');
    expect(blocker(post, now, 'Europe/Madrid', { legacyWall663: true })).toBe('past'); // le refus de production
    expect(blocker(post, now, 'Europe/Madrid', { untilEnd663: true })).toBeNull(); // 663 : encore négociable
    expect(blocker(post, new Date('2026-12-12T15:51:59.000Z'), 'Europe/Madrid', { untilEnd663: true })).toBeNull();
    expect(blocker(post, new Date('2026-12-12T15:52:00.000Z'), 'Europe/Madrid', { untilEnd663: true })).toBe('past');
  });

  test('08/12 : promenade à 20 h à Paris (19:00Z) vue à 19 h 41 — l’ancienne lecture la croyait commencée à 19 h', () => {
    const post = walk({ startDate: new Date('2026-12-08T19:00:00.000Z'), dayOnly: false, startDay: '2026-12-08' });
    const now = new Date('2026-12-08T18:41:00.000Z');
    expect(blocker(post, now, 'Europe/Paris', { legacyWall663: true })).toBe('past'); // la cause racine, reproduite
    expect(blocker(post, now, 'Europe/Paris')).toBeNull(); // lecture corrigée, même sur le DÉBUT
    expect(blocker(post, now, 'Europe/Paris', { untilEnd663: true })).toBeNull();
    // dans 30 min, dans 5 min : jamais « passée »
    for (const m of [30, 5]) expect(blocker(post, new Date(post.startDate.getTime() - m * MIN), 'Europe/Paris')).toBeNull();
  });

  test('été (UTC+2) : l’ancienne lecture se trompait de DEUX heures', () => {
    const post = walk({ startDate: new Date('2026-07-10T16:00:00.000Z'), dayOnly: false, startDay: '2026-07-10' }); // 18 h à Paris
    const now = new Date('2026-07-10T14:10:00.000Z'); // 16 h 10 à Paris : 1 h 50 avant
    expect(blocker(post, now, 'Europe/Paris', { legacyWall663: true })).toBe('past');
    expect(blocker(post, now, 'Europe/Paris')).toBeNull();
  });

  test('Dallas (UTC−6) : l’ancienne lecture gardait la demande ouverte six heures APRÈS le vrai début', () => {
    const post = walk({ startDate: new Date('2026-12-12T16:00:00.000Z'), dayOnly: false, startDay: '2026-12-12' }); // 10 h à Dallas
    const now = new Date('2026-12-12T18:00:00.000Z'); // midi à Dallas : la promenade d'une heure est finie
    expect(blocker(post, now, 'America/Chicago', { legacyWall663: true })).toBeNull(); // ancienne erreur
    expect(blocker(post, now, 'America/Chicago')).toBe('past');
    expect(blocker(post, now, 'America/Chicago', { untilEnd663: true })).toBe('past');
    expect(iso(slot().slotWindow(post, 'America/Chicago').end)).toBe('2026-12-12T17:00:00.000Z');
  });

  test('18/12 — promenade qui passe minuit (UTC ou heure du lieu) : fin = fin du créneau, jamais fin du lendemain', () => {
    const s = new Date('2026-12-17T23:30:00.000Z'); const e = new Date('2026-12-18T00:30:00.000Z');
    // Dallas 17 h 30 – 18 h 30, jours locaux (app), jours UTC (comme les tests), ou sans jours
    for (const days of [{ startDay: '2026-12-17', endDay: '2026-12-17' }, { startDay: '2026-12-17', endDay: '2026-12-18' }, {}]) {
      expect(iso(slot().slotWindow(walk({ startDate: s, endDate: e, dayOnly: false, ...days }), 'America/Chicago').end)).toBe(iso(e));
    }
    // Paris 0 h 30 – 1 h 30 (jours UTC 17 → 18) et 23 h 30 – 0 h 30 heure de Paris (jours locaux 17 → 18)
    expect(iso(slot().slotWindow(walk({ startDate: s, endDate: e, dayOnly: false, startDay: '2026-12-17', endDay: '2026-12-18' }), 'Europe/Paris').end)).toBe(iso(e));
    const s2 = new Date('2026-12-17T22:30:00.000Z'); const e2 = new Date('2026-12-17T23:30:00.000Z');
    expect(iso(slot().slotWindow(walk({ startDate: s2, endDate: e2, dayOnly: false, startDay: '2026-12-17', endDay: '2026-12-18' }), 'Europe/Paris').end)).toBe(iso(e2));
    // midi : inchangé ; garde de plusieurs jours : toujours la fin du dernier jour
    const s3 = new Date('2026-12-17T12:00:00.000Z');
    expect(iso(slot().slotWindow(walk({ startDate: s3, endDate: new Date('2026-12-17T13:00:00.000Z'), dayOnly: false, startDay: '2026-12-17', endDay: '2026-12-17' }), 'Europe/Paris').end)).toBe('2026-12-17T13:00:00.000Z');
    expect(iso(slot().slotWindow(walk({ startDate: s3, endDate: new Date('2026-12-19T12:00:00.000Z'), dayOnly: false, startDay: '2026-12-17', endDay: '2026-12-19' }), 'Europe/Paris').end)).toBe('2026-12-19T22:59:59.000Z');
  });

  test('site, promenade (`dayOnly` absent, heure ≠ minuit UTC) : instant réel aussi', () => {
    const post = walk({ startDate: new Date('2026-12-15T09:30:00.000Z'), endDate: new Date('2026-12-15T10:30:00.000Z'), walkDurationMinutes: null });
    const w = slot().slotWindow(post, 'Europe/Paris');
    expect(w.realHour).toBe(true);
    expect(iso(w.start)).toBe('2026-12-15T09:30:00.000Z');
    expect(iso(w.end)).toBe('2026-12-15T10:30:00.000Z'); // durée lue sur la fin envoyée
  });

  test('« jour seul » + heure (site garde, pub) : minuit UTC + timeFrom = heure MURALE du lieu', () => {
    const post = walk({ startDate: new Date('2026-12-15T00:00:00.000Z'), dayOnly: true, startDay: '2026-12-15', timeFrom: '20:00' });
    const w = slot().slotWindow(post, 'Europe/Paris');
    expect(iso(w.start)).toBe('2026-12-15T19:00:00.000Z'); // 20 h à Paris
    expect(iso(w.end)).toBe('2026-12-15T20:00:00.000Z');
    expect(blocker(post, new Date('2026-12-15T18:41:00.000Z'), 'Europe/Paris')).toBeNull();
    expect(blocker(post, new Date('2026-12-15T19:30:00.000Z'), 'Europe/Paris', { untilEnd663: true })).toBeNull(); // en cours
    expect(blocker(post, new Date('2026-12-15T20:00:01.000Z'), 'Europe/Paris', { untilEnd663: true })).toBe('past');
  });

  test('« jour seul » sans heure : négociable jusqu’à la fin du jour (23 h 59, heure du lieu)', () => {
    const post = walk({ startDate: new Date('2026-12-15T00:00:00.000Z'), dayOnly: true, startDay: '2026-12-15' });
    const w = slot().slotWindow(post, 'Europe/Paris');
    expect(w.start).toBeNull();
    expect(iso(w.end)).toBe('2026-12-15T22:59:59.000Z');
    expect(blocker(post, new Date('2026-12-15T21:00:00.000Z'), 'Europe/Paris', { untilEnd663: true })).toBeNull();
    expect(blocker(post, new Date('2026-12-15T23:00:00.000Z'), 'Europe/Paris', { untilEnd663: true })).toBe('past');
  });

  test('garde de 3 jours : fin du DERNIER jour, jour seul comme avec heures', () => {
    const days = sit({ startDate: new Date('2026-12-20T00:00:00.000Z'), endDate: new Date('2026-12-22T00:00:00.000Z'), dayOnly: true, startDay: '2026-12-20', endDay: '2026-12-22' });
    expect(iso(slot().slotWindow(days, 'Europe/Paris').end)).toBe('2026-12-22T22:59:59.000Z');
    const hours = sit({ startDate: new Date('2026-12-20T17:00:00.000Z'), endDate: new Date('2026-12-22T17:00:00.000Z'), dayOnly: false, startDay: '2026-12-20', endDay: '2026-12-22' });
    const w = slot().slotWindow(hours, 'Europe/Paris');
    expect(iso(w.start)).toBe('2026-12-20T17:00:00.000Z');
    expect(iso(w.end)).toBe('2026-12-22T22:59:59.000Z');
    expect(blocker(hours, new Date('2026-12-21T12:00:00.000Z'), 'Europe/Paris', { untilEnd663: true })).toBeNull(); // garde en cours
    expect(blocker(hours, new Date('2026-12-21T12:00:00.000Z'), 'Europe/Paris')).toBe('past'); // sur le début : commencée
  });

  test('demande fermée, masquée, sans dates : jamais négociable ; « réservée » seulement si le choix est payé', () => {
    const base = walk({ startDate: new Date('2026-12-15T10:00:00.000Z'), dayOnly: false });
    const now = new Date('2026-12-15T09:00:00.000Z');
    const o = { untilEnd663: true };
    expect(blocker({ ...base, hidden: true }, now, 'Europe/Paris', o)).toBe('hidden');
    expect(blocker({ ...base, status: 'closed' }, now, 'Europe/Paris', o)).toBe('closed');
    expect(blocker({ ...base, closedAt: new Date() }, now, 'Europe/Paris', o)).toBe('closed');
    expect(blocker({ ...base, dateMode: 'tbd' }, now, 'Europe/Paris', o)).toBe('no_dates');
    const reserved = { ...base, reservedBy: { bookingId: new mongoose.Types.ObjectId() } };
    expect(blocker(reserved, now, 'Europe/Paris', o)).toBe('reserved');
    expect(blocker(reserved, now, 'Europe/Paris', { ...o, reservedOk663: true })).toBeNull();
  });

  test('coupe-circuit SLOT_INSTANT_663=off : la lecture d’avant revient', () => {
    const post = walk({ startDate: new Date('2026-12-08T19:00:00.000Z'), dayOnly: false });
    const now = new Date('2026-12-08T18:41:00.000Z');
    process.env.SLOT_INSTANT_663 = 'off';
    try { expect(blocker(post, now, 'Europe/Paris')).toBe('past'); } finally { delete process.env.SLOT_INSTANT_663; }
    expect(blocker(post, now, 'Europe/Paris')).toBeNull();
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('B. Fenêtre de négociation — charges utiles de l’app 662, vraie route', () => {
  test('la candidature porte le prix PUBLIÉ : 10 € la promenade, 2 € de frais, 12 € au total (profil du promeneur à 15 € ignoré)', async () => {
    S.b30 = await walkCase(new Date(Date.now() + 30 * MIN));
    const a = await fresh(S.b30.appId);
    expect(a.pricing).toMatchObject({ basePrice: 10, commission: 2, totalPrice: 12, netPayout: 10, currency: 'EUR' });
  }, 60000);

  test('promenade qui commence dans 30 min → 201', async () => {
    const r = await offer(S.b30.appId, 9.6);
    if (r.status !== 201) console.log('offer 30 →', r.status, JSON.stringify(r.body)); // eslint-disable-line no-console
    expect(r.status).toBe(201);
    expect(r.body.offer).toMatchObject({ amount: 9.6, status: 'pending', originalTotal: 12 });
    expect(r.body.priceOffer2211View).toMatchObject({ v663: true, phase: 'candidate', status: 'pending', whoActs: 'provider', canOffer: false, blocked: 'pending', offerBase: 8, offerFee: 1.6, currentBase: 10, currentFee: 2, rate: 0.2 });
  }, 60000);

  test('promenade qui commence dans 5 min → 201', async () => {
    const c = await walkCase(new Date(Date.now() + 5 * MIN));
    expect((await offer(c.appId, 9.6)).status).toBe(201);
  }, 60000);

  test('ESSAI DE DANIEL : promenade commencée depuis 2 min → 201 (était 409 OFFER_REQUEST_CLOSED)', async () => {
    S.b2 = await walkCase(new Date(Date.now() - 2 * MIN));
    const r = await offer(S.b2.appId, 9.6);
    if (r.status !== 201) console.log('offer -2 →', r.status, JSON.stringify(r.body)); // eslint-disable-line no-console
    expect(r.status).toBe(201);
    // Valable jusqu'à la FIN du créneau (début + 60 min), pas au-delà.
    const end = (await Post.findById(S.b2.postId).lean()).startDate.getTime() + 60 * MIN;
    expect(new Date(r.body.offer.expiresAt).getTime()).toBe(end);
    expect(r.body.priceOffer2211View.negotiableUntil).toBe(iso(end));
    // Le promeneur l'accepte pendant la promenade : 9,60 € au total, 8 € pour lui.
    const a = await answer(S.b2.appId, S.b2.walker, { answer: 'accept' });
    expect(a.status).toBe(200);
    expect((await fresh(S.b2.appId)).pricing).toMatchObject({ totalPrice: 9.6, basePrice: 8, netPayout: 8, commission: 1.6, commissionRate: 0.2, negotiated2211: true });
  }, 60000);

  test('créneau terminé (commencée depuis 61 min, durée 60 min) → 409 OFFER_REQUEST_CLOSED, raison slot_over ; rien n’est écrit', async () => {
    const c = await walkCase(new Date(Date.now() - 61 * MIN));
    const r = await offer(c.appId, 9.6);
    expect(r.status).toBe(409);
    expect(r.body).toMatchObject({ code: 'OFFER_REQUEST_CLOSED', reason: 'slot_over' });
    expect(((await fresh(c.appId)).priceOffer2211 || {}).offers || []).toHaveLength(0);
  }, 60000);

  test('promenade de 30 min commencée depuis 31 min → refusée ; commencée depuis 29 min → acceptée', async () => {
    const over = await walkCase(new Date(Date.now() - 31 * MIN), { minutes: 30 });
    expect((await offer(over.appId, 9.6)).body).toMatchObject({ code: 'OFFER_REQUEST_CLOSED', reason: 'slot_over' });
    const live = await walkCase(new Date(Date.now() - 29 * MIN), { minutes: 30 });
    expect((await offer(live.appId, 9.6)).status).toBe(201);
  }, 60000);

  test('promenade à 20 h, il est 19 h 41 (Paris) → acceptée (service appelé avec l’heure du 08/12)', async () => {
    const c = await walkCase(null);
    // Demain à 20 h, heure de Paris (fuseau de la zone de test), en instant réel comme l'envoie l'app.
    const tomorrow = new Date(Date.now() + 24 * 60 * MIN).toISOString().slice(0, 10);
    const start = require('../src/services/applicationReminder615').wallToInstant(new Date(`${tomorrow}T20:00:00.000Z`), 'Europe/Paris');
    await Post.updateOne({ _id: c.postId }, { $set: { startDate: start, endDate: new Date(start.getTime() + 60 * MIN), startDay: tomorrow, endDay: tomorrow, dayOnly: false } });
    const now = new Date(start.getTime() - 19 * MIN); // 19 h 41
    const out = await svc().createOffer({ applicationId: c.appId, ownerId: String(c.owner._id), amount: 9.6, now, awaitEffects: true });
    expect(out.status).toBe(201);
  }, 60000);

  test('coupe-circuit PRICE_OFFER_663=off : l’ancien refus revient (dans 30 min → « past » : la cause racine, reproduite sur la route)', async () => {
    const c = await walkCase(new Date(Date.now() + 30 * MIN));
    process.env.PRICE_OFFER_663 = 'off';
    try {
      const r = await offer(c.appId, 9.6);
      expect(r.status).toBe(409);
      expect(r.body).toMatchObject({ code: 'OFFER_REQUEST_CLOSED', reason: 'past' });
    } finally { delete process.env.PRICE_OFFER_663; }
    expect((await offer(c.appId, 9.6)).status).toBe(201); // rallumé : acceptée
  }, 60000);
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('C. Prix : base publiée, hausse et baisse, refus puis acceptation, double envoi', () => {
  test('profil à 15 € sans effet sur une base publiée à 5 € : 5 + 1 = 6 € ; bornes 2,40 € – 18 €', async () => {
    S.c5 = await walkCase(new Date(Date.now() + 40 * MIN), { budget: 5 });
    const a = await fresh(S.c5.appId);
    expect(a.pricing).toMatchObject({ basePrice: 5, commission: 1, totalPrice: 6, netPayout: 5 });
    const list = await mine(S.c5.appId);
    const row = list.body.applications.find((x) => String(x.id) === S.c5.appId);
    expect(row.priceOffer2211View).toMatchObject({ v663: true, phase: 'candidate', payment: 'none', canOffer: true, blocked: null, whoActs: 'owner', currentTotal: 6, currentBase: 5, currentFee: 1, minAmount: 2.4, maxAmount: 18, canRaise: true });
    expect(row.priceOffer2211View.negotiableUntil).toBeTruthy();
  }, 60000);

  test('mêmes limites qu’annoncées : même montant, trop haut, trop bas refusés avec les bornes', async () => {
    expect((await offer(S.c5.appId, 6)).body).toMatchObject({ code: 'OFFER_SAME', minAmount: 2.4, maxAmount: 18, currentTotal: 6 });
    expect((await offer(S.c5.appId, 18.01)).body).toMatchObject({ code: 'OFFER_TOO_HIGH', maxAmount: 18 });
    expect((await offer(S.c5.appId, 2.39)).body).toMatchObject({ code: 'OFFER_TOO_LOW', minAmount: 2.4 });
    expect((await offer(S.c5.appId, 'abc')).body).toMatchObject({ code: 'OFFER_INVALID' });
    expect(((await fresh(S.c5.appId)).priceOffer2211 || {}).offers || []).toHaveLength(0);
  }, 60000);

  test('6 € → 8 € : envoyée ; le promeneur REFUSE → le prix reste 6 € (base 5 €)', async () => {
    const r = await offer(S.c5.appId, 8);
    expect(r.status).toBe(201);
    expect(r.body.priceOffer2211View).toMatchObject({ offerBase: 6.67, offerFee: 1.33, whoActs: 'provider' });
    expect((await answer(S.c5.appId, S.c5.walker, { answer: 'decline' })).status).toBe(200);
    const a = await fresh(S.c5.appId);
    expect(a.pricing).toMatchObject({ totalPrice: 6, basePrice: 5, netPayout: 5 });
    expect(a.priceOffer2211.offers.map((o) => o.status)).toEqual(['declined']);
  }, 60000);

  test('virgule décimale « 7,50 » acceptée ; DOUBLE ENVOI : la 2e fois répond 200 already, une seule proposition, un seul message', async () => {
    const before = await Message.countDocuments({});
    const r1 = await offer(S.c5.appId, '7,50');
    expect(r1.status).toBe(201);
    expect(r1.body.offer.amount).toBe(7.5);
    const r2 = await offer(S.c5.appId, 7.5);
    expect(r2.status).toBe(200);
    expect(r2.body).toMatchObject({ already: true, offer: { amount: 7.5, status: 'pending' }, priceOffer2211View: { status: 'pending', whoActs: 'provider' } });
    // un AUTRE montant pendant qu'une proposition attend : refus clair, rien de plus
    expect((await offer(S.c5.appId, 7)).body).toMatchObject({ code: 'OFFER_LIMIT', reason: 'pending' });
    const a = await fresh(S.c5.appId);
    expect(a.priceOffer2211.offers.map((o) => o.status)).toEqual(['declined', 'pending']);
    expect(await Message.countDocuments({})).toBe(before + 1);
  }, 60000);

  test('acceptation → 7,50 € au total (6,25 € + 1,25 €) ; répondre deux fois ne change rien ; le profil à 15 € n’a toujours aucun effet', async () => {
    expect((await answer(S.c5.appId, S.c5.walker, { answer: 'accept' })).status).toBe(200);
    const again = await answer(S.c5.appId, S.c5.walker, { answer: 'accept' });
    expect(again.status).toBe(200);
    expect(again.body.already).toBe(true);
    expect((await fresh(S.c5.appId)).pricing).toMatchObject({ totalPrice: 7.5, basePrice: 6.25, netPayout: 6.25, commission: 1.25, commissionRate: 0.2, negotiated2211: true });
  }, 60000);

  test('TOTAL À PAYER = version acceptée : le choix PRÉPARE le paiement à 750 centimes sans rien débiter ; « Payer » rouvre la même intention', async () => {
    INTENTS.length = 0;
    const aw = require('../src/services/airwallexService');
    const r = await choose(S.c5.appId);
    expect(r.status).toBe(200);
    const a = await fresh(S.c5.appId);
    const b = await Booking.findById(a.bookingId).lean();
    expect(b).toMatchObject({ status: 'agreed', paymentStatus: 'pending' });
    expect(b.pricing).toMatchObject({ totalPrice: 7.5, basePrice: 6.25, netPayout: 6.25, commission: 1.25 });
    // Constat (code du 11/12, inchangé) : le choix crée une intention OUVERTE, au total accepté — aucune carte, aucun débit.
    expect(INTENTS).toHaveLength(1);
    expect(INTENTS[0]).toMatchObject({ amount: 750, currency: 'EUR' });
    expect(PI.get(b.airwallexPaymentIntentId)).toMatchObject({ status: 'REQUIRES_PAYMENT_METHOD', amount: 7.5 });
    expect(aw.confirmPaymentIntent ? jest.isMockFunction(aw.confirmPaymentIntent) && aw.confirmPaymentIntent.mock.calls.length > 0 : false).toBe(false);
    const p = await payIntent(a.bookingId);
    if (p.status !== 200) console.log('pay →', p.status, JSON.stringify(p.body)); // eslint-disable-line no-console
    expect(p.status).toBe(200);
    expect(INTENTS).toHaveLength(1); // même intention, même montant : jamais une 2e
    expect(p.body.paymentIntentId).toBe(b.airwallexPaymentIntentId);
  }, 60000);

  test('double envoi SIMULTANÉ (double appui) : une seule proposition enregistrée, les deux réponses disent « envoyée »', async () => {
    const c = await walkCase(new Date(Date.now() + 45 * MIN));
    const send = () => request(app).post(`${API}/applications/${c.appId}/price-offer`).set(hdr(c.owner._id, 'owner')).send({ amount: 9.6 });
    const [x, y] = await Promise.all([send(), send()]);
    await settle();
    expect([x.status, y.status].sort()).toEqual([200, 201]);
    expect((await fresh(c.appId)).priceOffer2211.offers).toHaveLength(1);
  }, 60000);
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('D. Après le choix, avant le paiement', () => {
  const bookingOf = async (appId) => Booking.findById((await fresh(appId)).bookingId).lean();

  test('candidat choisi, rien de payé → la proposition est ACCEPTÉE (était 409 OFFER_NOT_PENDING) ; la vue dit « chosen »', async () => {
    S.d = await walkCase(new Date(Date.now() + 50 * MIN));
    expect((await choose(S.d.appId)).status).toBe(200);
    const b0 = await bookingOf(S.d.appId);
    expect(b0).toMatchObject({ status: 'agreed' });
    expect(b0.pricing).toMatchObject({ totalPrice: 12, basePrice: 10, commission: 2, netPayout: 10 });
    const list = await mine(S.d.appId);
    const row = list.body.applications.find((x) => String(x.id) === S.d.appId);
    // Le choix a préparé le paiement (intention ouverte à 12 €, aucune carte soumise) : la proposition reste possible.
    expect(PI.get(b0.airwallexPaymentIntentId)).toMatchObject({ status: 'REQUIRES_PAYMENT_METHOD', amount: 12 });
    expect(row.priceOffer2211View).toMatchObject({ v663: true, phase: 'chosen', payment: 'started', canOffer: true, blocked: null, whoActs: 'owner', bookingId: String(b0._id), currentTotal: 12 });
    CANCELLED.length = 0;
    const r = await offer(S.d.appId, 9.6);
    if (r.status !== 201) console.log('offer chosen →', r.status, JSON.stringify(r.body)); // eslint-disable-line no-console
    expect(r.status).toBe(201);
    expect(r.body.priceOffer2211View).toMatchObject({ phase: 'chosen', payment: 'none', status: 'pending', whoActs: 'provider', bookingId: String(b0._id) });
    // La page de paiement à 12 € est fermée : l'ancien montant ne peut plus être débité.
    expect(CANCELLED).toEqual([b0.airwallexPaymentIntentId]);
    expect((await bookingOf(S.d.appId)).airwallexPaymentIntentId || null).toBeNull();
    // Tant que le promeneur n'a pas répondu : la réservation garde 12 €.
    expect((await bookingOf(S.d.appId)).pricing.totalPrice).toBe(12);
  }, 60000);

  test('interrupteur éteint : après le choix → 409 OFFER_NOT_PENDING (comportement du 11/12)', async () => {
    const c = await walkCase(new Date(Date.now() + 55 * MIN));
    expect((await choose(c.appId)).status).toBe(200);
    process.env.PRICE_OFFER_663 = 'off';
    try { expect((await offer(c.appId, 9.6)).body).toMatchObject({ code: 'OFFER_NOT_PENDING' }); } finally { delete process.env.PRICE_OFFER_663; }
  }, 60000);

  test('le promeneur REFUSE après le choix → candidature et réservation restent à 12 €', async () => {
    expect((await answer(S.d.appId, S.d.walker, { answer: 'decline' })).status).toBe(200);
    expect((await fresh(S.d.appId)).pricing.totalPrice).toBe(12);
    expect((await bookingOf(S.d.appId)).pricing).toMatchObject({ totalPrice: 12, basePrice: 10, commission: 2, netPayout: 10 });
  }, 60000);

  test('2e proposition, le promeneur ACCEPTE → candidature ET réservation à 9,60 € (8 € + 1,60 €) ; aucun paiement lancé', async () => {
    INTENTS.length = 0;
    expect((await offer(S.d.appId, 9.6)).status).toBe(201);
    const a = await answer(S.d.appId, S.d.walker, { answer: 'accept' });
    if (a.status !== 200) console.log('answer chosen →', a.status, JSON.stringify(a.body)); // eslint-disable-line no-console
    expect(a.status).toBe(200);
    const saved = await fresh(S.d.appId);
    expect(saved.status).toBe('accepted');
    expect(saved.pricing).toMatchObject({ totalPrice: 9.6, basePrice: 8, netPayout: 8, commission: 1.6, commissionRate: 0.2, negotiated2211: true });
    expect(saved.priceOffer2211.previousPricing).toMatchObject({ totalPrice: 12 }); // l'ancien prix est gardé
    const b = await bookingOf(S.d.appId);
    expect(b).toMatchObject({ status: 'agreed', paymentStatus: 'pending' });
    expect(b.pricing).toMatchObject({ totalPrice: 9.6, basePrice: 8, netPayout: 8, commission: 1.6, commissionRate: 0.2, currency: 'EUR' });
    expect(b.paymentIntentLock661 && b.paymentIntentLock661.token ? b.paymentIntentLock661.token : null).toBeNull(); // verrou rendu
    expect(INTENTS).toHaveLength(0); // accepter un prix ne lance AUCUN paiement
    // répondre une 2e fois : même résultat, rien de réécrit
    expect((await answer(S.d.appId, S.d.walker, { answer: 'accept' })).body).toMatchObject({ ok: true, already: true });
  }, 60000);

  test('« Payer » après l’accord : l’intention est créée à 960 centimes — le montant de la version acceptée', async () => {
    const b = await bookingOf(S.d.appId);
    const p = await payIntent(b._id);
    expect(p.status).toBe(200);
    expect(INTENTS).toHaveLength(1);
    expect(INTENTS[0]).toMatchObject({ amount: 960, currency: 'EUR' });
    expect(p.body.amount === 960 || p.body.amount === 9.6 || p.body.amountInCents === 960).toBe(true);
  }, 60000);

  test('un prix déjà convenu ne se renégocie pas (limite du projet) → 409 OFFER_LIMIT « negotiated »', async () => {
    // La page de paiement vient d'être ouverte (intention sans carte) : le refus vient bien de la limite, rien n'est annulé.
    CANCELLED.length = 0;
    const r = await offer(S.d.appId, 9);
    expect(r.status).toBe(409);
    expect(r.body).toMatchObject({ code: 'OFFER_LIMIT' });
    expect(CANCELLED).toHaveLength(0);
    expect(PI.get((await bookingOf(S.d.appId)).airwallexPaymentIntentId).status).toBe('REQUIRES_PAYMENT_METHOD');
  }, 60000);

  test('PAGE DE PAIEMENT OUVERTE sans carte soumise : proposer un autre prix la FERME (ancien montant impossible à débiter)', async () => {
    S.o = await walkCase(new Date(Date.now() + 52 * MIN));
    expect((await choose(S.o.appId)).status).toBe(200);
    const b0 = await bookingOf(S.o.appId);
    CANCELLED.length = 0;
    expect((await payIntent(b0._id)).status).toBe(200); // « Payer 12 € » puis retour arrière sans annuler
    const first = (await bookingOf(S.o.appId)).airwallexPaymentIntentId;
    expect(first).toBeTruthy();
    expect(PI.get(first)).toMatchObject({ status: 'REQUIRES_PAYMENT_METHOD', amount: 12 });
    const r = await offer(S.o.appId, 9.6);
    expect(r.status).toBe(201);
    expect(CANCELLED).toEqual([first]); // l'intention à 12 € est annulée chez le prestataire de paiement
    expect(PI.get(first).status).toBe('CANCELLED');
    const b1 = await bookingOf(S.o.appId);
    expect(b1.airwallexPaymentIntentId || null).toBeNull();
    expect(b1.pricing.totalPrice).toBe(12); // le prix ne change qu'à l'acceptation
  }, 60000);

  test('le propriétaire REPAIE au prix actuel pendant que sa proposition attend : page ouverte depuis < 15 min → l’acceptation est refusée, rien ne change', async () => {
    const b0 = await bookingOf(S.o.appId);
    expect((await payIntent(b0._id)).status).toBe(200);
    const live = (await bookingOf(S.o.appId)).airwallexPaymentIntentId;
    expect(PI.get(live)).toMatchObject({ status: 'REQUIRES_PAYMENT_METHOD', amount: 12 });
    const a = await answer(S.o.appId, S.o.walker, { answer: 'accept' });
    expect(a.status).toBe(409);
    expect(a.body).toMatchObject({ code: 'OFFER_PAYMENT_IN_PROGRESS' });
    expect(PI.get(live).status).toBe('REQUIRES_PAYMENT_METHOD'); // la page du propriétaire n'est pas touchée
    const saved = await fresh(S.o.appId);
    expect(saved.pricing.totalPrice).toBe(12);
    expect(saved.priceOffer2211.offers.map((o) => o.status)).toEqual(['pending']); // la proposition attend toujours
    expect((await bookingOf(S.o.appId)).pricing.totalPrice).toBe(12);
  }, 60000);

  test('page de paiement abandonnée depuis plus de 15 min → l’acceptation passe : ancienne intention annulée, réservation à 9,60 €, nouvelle intention à 960', async () => {
    const live = (await bookingOf(S.o.appId)).airwallexPaymentIntentId;
    PI.get(live).created_at = new Date(Date.now() - 16 * MIN).toISOString();
    CANCELLED.length = 0; INTENTS.length = 0;
    const a = await answer(S.o.appId, S.o.walker, { answer: 'accept' });
    if (a.status !== 200) console.log('answer stale →', a.status, JSON.stringify(a.body)); // eslint-disable-line no-console
    expect(a.status).toBe(200);
    expect(CANCELLED).toEqual([live]);
    const b = await bookingOf(S.o.appId);
    expect(b.airwallexPaymentIntentId || null).toBeNull();
    expect(b.pricing).toMatchObject({ totalPrice: 9.6, basePrice: 8, netPayout: 8, commission: 1.6 });
    expect((await fresh(S.o.appId)).pricing.totalPrice).toBe(9.6);
    expect((await payIntent(b._id)).status).toBe(200);
    expect(INTENTS).toHaveLength(1);
    expect(INTENTS[0]).toMatchObject({ amount: 960 });
  }, 60000);

  test('PAIEMENT EN COURS DE VÉRIFICATION (carte soumise, 3-D Secure) : proposition refusée, message clair, rien ne change', async () => {
    S.v = await walkCase(new Date(Date.now() + 53 * MIN));
    expect((await choose(S.v.appId)).status).toBe(200);
    const b0 = await bookingOf(S.v.appId);
    expect((await payIntent(b0._id)).status).toBe(200);
    const live = (await bookingOf(S.v.appId)).airwallexPaymentIntentId;
    PI.get(live).status = 'REQUIRES_CUSTOMER_ACTION';
    CANCELLED.length = 0;
    const r = await offer(S.v.appId, 9.6);
    expect(r.status).toBe(409);
    expect(r.body).toMatchObject({ code: 'OFFER_PAYMENT_IN_PROGRESS', reason: 'verifying', bookingId: String(b0._id) });
    expect(r.body.error).toMatch(/payment is being verified/i);
    expect(CANCELLED).toHaveLength(0);
    expect(((await fresh(S.v.appId)).priceOffer2211 || {}).offers || []).toHaveLength(0);
    expect((await bookingOf(S.v.appId)).pricing.totalPrice).toBe(12);
    // état illisible (réseau) : même prudence
    PI.get(live).fail = true;
    expect((await offer(S.v.appId, 9.6)).body).toMatchObject({ code: 'OFFER_PAYMENT_IN_PROGRESS', reason: 'unknown' });
    PI.get(live).fail = false;
    // la vue du propriétaire dit qu'un paiement a commencé
    const list = await mine(S.v.appId);
    expect(list.body.applications.find((x) => String(x.id) === S.v.appId).priceOffer2211View).toMatchObject({ phase: 'chosen', payment: 'started' });
  }, 60000);

  test('proposition en attente PUIS carte soumise : l’acceptation du promeneur est refusée ; l’intention n’est pas annulée ; tout reste à 12 €', async () => {
    S.w = await walkCase(new Date(Date.now() + 54 * MIN));
    expect((await choose(S.w.appId)).status).toBe(200);
    expect((await offer(S.w.appId, 9.6)).status).toBe(201);
    const b0 = await bookingOf(S.w.appId);
    expect((await payIntent(b0._id)).status).toBe(200);
    const live = (await bookingOf(S.w.appId)).airwallexPaymentIntentId;
    PI.get(live).status = 'REQUIRES_CUSTOMER_ACTION';
    CANCELLED.length = 0;
    const a = await answer(S.w.appId, S.w.walker, { answer: 'accept' });
    expect(a.status).toBe(409);
    expect(a.body).toMatchObject({ code: 'OFFER_PAYMENT_IN_PROGRESS' });
    expect(CANCELLED).toHaveLength(0);
    expect((await fresh(S.w.appId)).pricing.totalPrice).toBe(12);
    expect((await bookingOf(S.w.appId)).pricing.totalPrice).toBe(12);
    expect((await bookingOf(S.w.appId)).airwallexPaymentIntentId).toBe(live);
    S.wLive = live;
  }, 60000);

  test('le paiement aboutit (12 € payés) : la proposition devient caduque ; ni accepter ni proposer ne change le prix payé', async () => {
    const b0 = await bookingOf(S.w.appId);
    PI.get(S.wLive).status = 'SUCCEEDED';
    await Booking.updateOne({ _id: b0._id }, { $set: { status: 'paid', paymentStatus: 'paid', paidAt: new Date() } }); // ce que fait la confirmation
    const a = await answer(S.w.appId, S.w.walker, { answer: 'accept' });
    expect(a.status).toBe(409);
    expect(a.body).toMatchObject({ code: 'OFFER_ALREADY_PAID' });
    const r = await offer(S.w.appId, 9.6);
    expect(r.status).toBe(409);
    expect(r.body).toMatchObject({ code: 'OFFER_ALREADY_PAID', bookingId: String(b0._id) });
    const saved = await fresh(S.w.appId);
    expect(saved.pricing).toMatchObject({ totalPrice: 12, basePrice: 10, commission: 2, netPayout: 10 });
    expect(saved.priceOffer2211.offers.map((o) => [o.status, o.reason])).toEqual([['cancelled', 'paid']]);
    const b = await bookingOf(S.w.appId);
    expect(b.pricing).toMatchObject({ totalPrice: 12, basePrice: 10, commission: 2, netPayout: 10 }); // historique payé intact
    const list = await mine(S.w.appId);
    expect(list.body.applications.find((x) => String(x.id) === S.w.appId).priceOffer2211View).toMatchObject({ phase: 'paid', payment: 'paid', canOffer: false, blocked: 'paid', whoActs: null });
  }, 60000);

  test('PRIX RELU SOUS VERROU : un prix accepté pendant que « Payer » attend le verrou → l’intention est créée au NOUVEAU montant', async () => {
    const c = await walkCase(new Date(Date.now() + 56 * MIN));
    expect((await choose(c.appId)).status).toBe(200);
    expect((await offer(c.appId, 9.6)).status).toBe(201);
    const b0 = await bookingOf(c.appId);
    // Un autre appel tient le verrou d'intention ; « Payer » charge la réservation à 12 € et attend.
    const { acquireIntentLock661, releaseIntentLock661 } = require('../src/utils/paymentClaim661');
    const token = await acquireIntentLock661(b0._id);
    expect(token).toBeTruthy();
    INTENTS.length = 0;
    const paying = payIntent(b0._id).then((r) => r);
    await new Promise((r) => setTimeout(r, 400));
    // Pendant l'attente, le prix accepté est écrit sur la réservation (ce que fait l'acceptation, sous ce même verrou).
    await Booking.updateOne({ _id: b0._id }, { $set: { 'pricing.totalPrice': 9.6, 'pricing.basePrice': 8, 'pricing.netPayout': 8, 'pricing.commission': 1.6 } });
    await releaseIntentLock661(b0._id, token);
    const p = await paying;
    expect(p.status).toBe(200);
    expect(INTENTS).toHaveLength(1);
    expect(INTENTS[0]).toMatchObject({ amount: 960 }); // jamais 1200
  }, 60000);
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('E. Demande « réservée » par un autre choix', () => {
  test('un AUTRE candidat est choisi mais pas payé → on peut encore proposer un prix à celui-ci ; payé → 409 « reserved »', async () => {
    const c = await walkCase(new Date(Date.now() + 57 * MIN));
    const other = await Walker.create({ ...S.fr, name: 'Second Essai', email: 'prix663.second@example.org', walkRates: [{ durationMinutes: 60, basePrice: 15, currency: 'EUR', enabled: true }] });
    const a2 = await request(app).post(`${API}/applications?ownerId=${c.owner._id}`).set(hdr(other._id, 'walker')).send({ postId: c.postId, description: 'Disponible aussi.', timeSlot: 'morning', serviceType: 'dog_walking', duration: 60, serviceDate: iso(Date.now() + 57 * MIN), startDate: iso(Date.now() + 57 * MIN), endDate: iso(Date.now() + 117 * MIN) });
    expect(a2.status).toBe(201);
    const app2 = String(a2.body.application.id || a2.body.application._id);
    expect((await choose(app2, c.owner)).status).toBe(200); // l'autre est choisi, rien de payé
    expect((await Post.findById(c.postId).lean()).reservedBy.bookingId).toBeTruthy();
    const r = await offer(c.appId, 9.6);
    if (r.status !== 201) console.log('offer reserved →', r.status, JSON.stringify(r.body)); // eslint-disable-line no-console
    expect(r.status).toBe(201);
    // l'autre est PAYÉ : la demande est fermée pour tout le monde
    const b2 = (await fresh(app2)).bookingId;
    await Booking.updateOne({ _id: b2 }, { $set: { status: 'paid', paymentStatus: 'paid', paidAt: new Date() } });
    const acc = await answer(c.appId, c.walker, { answer: 'accept' });
    expect(acc.status).toBe(409);
    expect((await fresh(c.appId)).pricing.totalPrice).toBe(12);
    const c2 = await Application.findById(c.appId).lean();
    expect(c2.priceOffer2211.offers.map((o) => [o.status, o.reason])).toEqual([['cancelled', 'request_closed']]);
    const again = await offer(c.appId, 9);
    expect(again.status).toBe(409);
    expect(again.body).toMatchObject({ code: 'OFFER_REQUEST_CLOSED', reason: 'reserved' });
  }, 60000);
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('F. Messages automatiques dans la conversation', () => {
  test('UN message par proposition, écrit par le propriétaire, avec le repère de la demande (service · date)', async () => {
    const c = await walkCase(new Date(Date.now() + 58 * MIN));
    const conv = () => Conversation.findOne({ ownerId: c.owner._id, walkerId: c.walker._id }).lean();
    expect((await offer(c.appId, 9.6)).status).toBe(201);
    expect((await offer(c.appId, 9.6)).status).toBe(200); // double envoi
    const cv = await conv();
    expect(cv).toBeTruthy();
    const msgs = await Message.find({ conversationId: cv._id }).sort({ createdAt: 1 }).lean();
    expect(msgs).toHaveLength(1);
    expect(msgs[0].senderRole).toBe('owner');
    expect(msgs[0].body).toMatch(/^Je te propose 8\s€ pour cette demande \(9,60\s€ frais de service compris\)\. \(Promenade · /); // 663 — net d'abord
    // refus puis 2e proposition : un 2e message, pas plus
    expect((await answer(c.appId, c.walker, { answer: 'decline' })).status).toBe(200);
    expect((await offer(c.appId, 10.8)).status).toBe(201);
    expect(await Message.countDocuments({ conversationId: cv._id })).toBe(2);
    // la réponse du prestataire n'écrit AUCUN message dans le fil (push + e-mail seulement)
    expect((await answer(c.appId, c.walker, { answer: 'accept' })).status).toBe(200);
    expect(await Message.countDocuments({ conversationId: cv._id })).toBe(2);
  }, 60000);

  test('push 663 : « Nouveau prix proposé · Voir la proposition », « Ton prix est accepté / refusé » — 9 langues', () => {
    const t = require('../src/utils/priceOfferText2211');
    expect(t.providerPushData({ lang: 'fr', view: { amount: 9.6, currency: 'EUR' }, v663: true })).toEqual({ reminderTitle: 'Nouveau prix proposé', reminderBody: expect.stringMatching(/^9,60\s€ · Voir la proposition$/) });
    expect(t.ownerPushData({ lang: 'fr', accepted: true, providerName: 'Daniel', amount: 9.6, currency: 'EUR', v663: true }).reminderTitle).toBe('Ton prix est accepté');
    expect(t.ownerPushData({ lang: 'fr', accepted: false, providerName: 'Daniel', amount: 9.6, currency: 'EUR', v663: true }).reminderTitle).toBe('Ton prix est refusé');
    for (const l of ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
      const x = t.L(l);
      for (const k of ['push663', 'see663', 'accepted663', 'declined663']) expect(typeof x[k] === 'string' && x[k].length > 2).toBe(true);
      expect(t.payBusy663(l).length).toBeGreaterThan(10);
    }
    // interrupteur éteint : anciens textes
    expect(t.providerPushData({ lang: 'fr', view: { amount: 9.6, currency: 'EUR' } }).reminderTitle).toBe('Proposition de prix');
  });
});
