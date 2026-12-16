// 16/12/2026 (BOB, 1er vrai paiement) — réservation DIRECTE : la devise est celle du gardien et du propriétaire, jamais
// l'EUR par défaut d'un compte Google américain (tarif 80 $ débité 80 €). Base Mongo en mémoire, aucun envoi.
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


const DALLAS = { type: 'Point', coordinates: [-96.796856, 32.776272], city: 'Dallas' };
const PARIS = { type: 'Point', coordinates: [2.35, 48.85], city: 'Paris' };
let n = 0;
const person = (M, o) => { n += 1; return M.create({ name: `P ${n}`, email: `cur${n}@example.test`, password: PASS, verified: true, acceptedTerms: true, ...o }); };
const book = async (owner, q) => {
  const pet = await Pet.create({ ownerId: owner._id, petName: 'Rex', petType: 'dog' });
  return request(app).post(`/bookings?${q}`).set(hdr(owner._id, 'owner')).send({ petIds: [String(pet._id)], serviceType: 'house_sitting', houseSittingVenue: 'owners_home', description: 'Garde.', serviceDate: '2027-05-18', startDate: '2027-05-18T16:00:00.000Z', endDate: '2027-05-20T16:00:00.000Z', timeSlot: '10:00' });
};
const saved = async (r) => { if (r.status !== 201) console.log(r.status, JSON.stringify(r.body)); expect(r.status).toBe(201); return (await Booking.find({}).sort({ _id: -1 }).limit(1).lean())[0].pricing; }; // eslint-disable-line no-console

test('Dallas : propriétaire Google en EUR par défaut, gardien en dollars → 192 USD', async () => {
  const o = await person(Owner, { city: 'Dallas', currency: 'EUR', location: DALLAS });
  const s = await person(Sitter, { city: 'Dallas', country: 'US', currency: 'USD', dailyRate: 80, location: DALLAS });
  expect(await saved(await book(o, `sitterId=${s._id}`))).toMatchObject({ currency: 'USD', totalPrice: 192, commission: 32, netPayout: 160 });
}, 60000);

test('Paris : euros des deux côtés, inchangé', async () => {
  const o = await person(Owner, { city: 'Paris', country: 'FR', currency: 'EUR', location: PARIS });
  const s = await person(Sitter, { city: 'Paris', country: 'FR', currency: 'EUR', dailyRate: 80, location: PARIS });
  expect(await saved(await book(o, `sitterId=${s._id}`))).toMatchObject({ currency: 'EUR', totalPrice: 192 });
}, 60000);

test('Paris → gardien en dollars : refus clair, aucune réservation', async () => {
  const o = await person(Owner, { city: 'Paris', country: 'FR', currency: 'EUR', location: PARIS, appLocale: 'fr' });
  const s = await person(Sitter, { city: 'Dallas', country: 'US', currency: 'USD', dailyRate: 80, location: DALLAS });
  const before = await Booking.countDocuments({});
  const r = await book(o, `sitterId=${s._id}`);
  expect(r.status).toBe(409); expect(r.body.code).toBe('CURRENCY_MISMATCH');
  expect(await Booking.countDocuments({})).toBe(before);
}, 60000);
