// 30/11/2026 (ZOE, contrôle final du build 650, vu à l'écran) — CRÉNEAU D'UNE DEMANDE « JOUR SEUL ».
// Une demande du parcours court de l'app (ou de la pub) porte des JOURS : dates à minuit UTC, `dayOnly: true`,
// aucune heure. L'app du gardien déduisait pourtant un créneau de l'heure LOCALE de minuit UTC : « 1:00 AM » à Paris,
// « 6:00 PM » à Dallas → le propriétaire lisait « Créneau horaire 01:00 » sur sa réservation.
// Le serveur écrit « All Day » pour ces demandes, quelle que soit la version de l'app du gardien.
// Vraie route POST /api/v1/applications, base Mongo en mémoire ; push / e-mail captés.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

jest.mock('../src/config/firebaseAdmin', () => ({
  messaging: () => ({ sendEachForMulticast: jest.fn(async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] })) }),
}));
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async () => ({ messageId: 'capté' })) };
});

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let Application; let Post;
let owner; let pet; const walkers = [];
const tok = (id, role) => `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
const mkPost = async (extra) => String((await Post.collection.insertOne({
  ownerId: owner, postType: 'request', status: 'open', hidden: false, body: 'Balade',
  serviceTypes: ['dog_walking'], petIds: [pet], location: { city: 'Zone test', lat: -35, lng: -30 },
  reservedBy: { bookingId: null }, createdAt: new Date(), ...extra,
})).insertedId);
const applyTo = (postId, w, body) => request(app).post(`/api/v1/applications?ownerId=${owner}`)
  .set('Authorization', tok(w, 'walker'))
  .send({ petIds: [String(pet)], serviceType: 'dog_walking', basePrice: 10, duration: 30, postId, ...body });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  Application = require('../src/models/Application'); Post = require('../src/models/Post');
  const Owner = require('../src/models/Owner'); const Walker = require('../src/models/Walker'); const Pet = require('../src/models/Pet');
  owner = (await Owner.collection.insertOne({ name: 'Camille', email: 'camille-slot650@example.test', status: 'active', verified: true, currency: 'EUR', country: 'FR' })).insertedId;
  for (let i = 0; i < 4; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    walkers.push((await Walker.collection.insertOne({ name: `Paul ${i}`, email: `paul${i}-slot650@example.test`, status: 'active', verified: true, currency: 'EUR', country: 'FR',
      walkRates: [{ durationMinutes: 30, basePrice: 10, currency: 'EUR', enabled: true }] })).insertedId);
  }
  pet = (await Pet.collection.insertOne({ ownerId: owner, petName: 'Rex', category: 'dog' })).insertedId;
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

const jourSeul = { startDate: new Date('2026-12-15T00:00:00.000Z'), endDate: new Date('2026-12-15T00:00:00.000Z') };

test('demande jour seul : « 1:00 AM » (app du gardien à Paris) devient « All Day »', async () => {
  const post = await mkPost({ ...jourSeul, dayOnly: true });
  const r = await applyTo(post, walkers[0], { serviceDate: '2026-12-15T00:00:00.000Z', startDate: '2026-12-15T00:00:00.000Z', timeSlot: '1:00 AM' });
  expect(r.status).toBe(201);
  const row = await Application.findOne({ postId: post }).lean();
  expect(row.timeSlot).toBe('All Day');
  expect(r.body.application.timeSlot).toBe('All Day');
});

test('demande jour seul : « 6:00 PM » (app du gardien à Dallas) devient « All Day »', async () => {
  const post = await mkPost({ ...jourSeul, dayOnly: true });
  const r = await applyTo(post, walkers[1], { serviceDate: '2026-12-15T00:00:00.000Z', startDate: '2026-12-15T00:00:00.000Z', timeSlot: '6:00 PM' });
  expect(r.status).toBe(201);
  expect((await Application.findOne({ postId: post }).lean()).timeSlot).toBe('All Day');
});

test('demande avec une VRAIE heure (dayOnly false) : le créneau reçu est gardé', async () => {
  const post = await mkPost({ startDate: new Date('2026-12-15T18:30:00.000Z'), endDate: new Date('2026-12-15T19:00:00.000Z'), dayOnly: false });
  const r = await applyTo(post, walkers[2], { serviceDate: '2026-12-15T00:00:00.000Z', startDate: '2026-12-15T18:30:00.000Z', timeSlot: '7:30 PM' });
  expect(r.status).toBe(201);
  expect((await Application.findOne({ postId: post }).lean()).timeSlot).toBe('7:30 PM');
});

test('demande ANCIENNE sans marqueur (dayOnly absent) : le créneau reçu est gardé', async () => {
  const post = await mkPost({ ...jourSeul });
  const r = await applyTo(post, walkers[3], { serviceDate: '2026-12-15T00:00:00.000Z', startDate: '2026-12-15T00:00:00.000Z', timeSlot: '10:00 AM' });
  expect(r.status).toBe(201);
  expect((await Application.findOne({ postId: post }).lean()).timeSlot).toBe('10:00 AM');
});

test('double appui sur la même demande jour seul : toujours bloqué, une seule candidature', async () => {
  const post = await mkPost({ ...jourSeul, dayOnly: true });
  const body = { serviceDate: '2026-12-15T00:00:00.000Z', startDate: '2026-12-15T00:00:00.000Z', timeSlot: '1:00 AM' };
  expect((await applyTo(post, walkers[0], body)).status).toBe(201);
  const again = await applyTo(post, walkers[0], body);
  expect(again.status).toBe(200);
  expect(again.body.duplicatePrevented).toBe(true);
  expect(await Application.countDocuments({ postId: post })).toBe(1);
});
