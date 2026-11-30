// 30/11/2026 (ZOE, test de bout en bout en production) — CANDIDATURE D'UN PROMENEUR DEPUIS LE SITE.
// « Proposer mes services » (fil Annonces) n'envoyait pas `duration` : le serveur répondait 400
// « duration is required for dog_walking… » (en anglais, à l'écran) pour TOUTE demande de balade datée.
// Sans durée envoyée, le serveur prend celle de la demande ; une durée envoyée reste prioritaire ;
// sans durée nulle part, le 400 reste (aucune durée inventée).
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
  .send({ petIds: [String(pet)], serviceType: 'dog_walking', basePrice: 10, postId, ...body });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  Application = require('../src/models/Application'); Post = require('../src/models/Post');
  const Owner = require('../src/models/Owner'); const Walker = require('../src/models/Walker'); const Pet = require('../src/models/Pet');
  owner = (await Owner.collection.insertOne({ name: 'Camille', email: 'camille-dur3011@example.test', status: 'active', verified: true, currency: 'EUR', country: 'FR' })).insertedId;
  for (let i = 0; i < 4; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    walkers.push((await Walker.collection.insertOne({ name: `Paul ${i}`, email: `paul${i}-dur3011@example.test`, status: 'active', verified: true, currency: 'EUR', country: 'FR',
      walkRates: [{ durationMinutes: 30, basePrice: 10, currency: 'EUR', enabled: true }] })).insertedId);
  }
  pet = (await Pet.collection.insertOne({ ownerId: owner, petName: 'Rex', category: 'dog' })).insertedId;
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

const dated = { startDate: new Date('2026-12-16T09:00:00.000Z'), endDate: new Date('2026-12-16T10:00:00.000Z') };
const when = { serviceDate: '2026-12-16T09:00:00.000Z', startDate: '2026-12-16T09:00:00.000Z', timeSlot: '10:00 AM' };

test('balade datée de 60 min, candidature sans durée (site) → 201 avec la durée de la demande', async () => {
  const post = await mkPost({ ...dated, walkDurationMinutes: 60 });
  const r = await applyTo(post, walkers[0], when);
  expect(r.status).toBe(201);
  const row = await Application.findOne({ postId: post }).lean();
  expect(row.duration).toBe(60);
});

test('balade datée de 30 min, candidature sans durée → 30', async () => {
  const post = await mkPost({ ...dated, walkDurationMinutes: 30 });
  const r = await applyTo(post, walkers[1], when);
  expect(r.status).toBe(201);
  expect((await Application.findOne({ postId: post }).lean()).duration).toBe(30);
});

test('une durée envoyée par l\'app reste prioritaire sur celle de la demande', async () => {
  const post = await mkPost({ ...dated, walkDurationMinutes: 60 });
  const r = await applyTo(post, walkers[2], { ...when, duration: 30 });
  expect(r.status).toBe(201);
  expect((await Application.findOne({ postId: post }).lean()).duration).toBe(30);
});

test('aucune durée nulle part (demande sans walkDurationMinutes) → toujours 400, rien d\'inventé', async () => {
  const post = await mkPost({ ...dated });
  const r = await applyTo(post, walkers[3], when);
  expect(r.status).toBe(400);
  expect(await Application.countDocuments({ postId: post })).toBe(0);
});

test('durée invalide sur la demande (7 min) → 400, pas de reprise', async () => {
  const post = await mkPost({ ...dated, walkDurationMinutes: 7 });
  const r = await applyTo(post, walkers[3], when);
  expect(r.status).toBe(400);
});
