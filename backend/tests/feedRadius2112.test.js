// 21/12/2026 (Daniel : « fais le mieux, HD et simple ») — la LISTE des demandes vue par un gardien / promeneur suit la
// distance qu'il a choisie dans son profil (comme ses alertes, utils/ownAlertRadius2012). Sans choix : 500 km.
// Vraie route GET /api/v1/posts/requests, base Mongo en mémoire.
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

const C = { lat: -35, lng: -30 };
const KM = (Math.PI * 6371) / 180;
let mongo; let app; let Post; let Sitter; let Walker; let owner;
const tok = (id, role) => `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
const mk = async (body, km, services = ['pet_sitting']) => Post.collection.insertOne({
  ownerId: owner, postType: 'request', status: 'open', hidden: false, body, serviceTypes: services,
  location: { city: 'Zone fictive', lat: C.lat + km / KM, lng: C.lng }, reservedBy: { bookingId: null },
  startDate: new Date(Date.now() + 48 * 3600000), endDate: new Date(Date.now() + 72 * 3600000), createdAt: new Date(),
});
const feed = async (id, role) => {
  const r = await request(app).get('/api/v1/posts/requests').set('Authorization', tok(id, role));
  expect(r.status).toBe(200);
  return { bodies: (r.body.posts || []).map((p) => p.body).sort(), radius: r.body.feedRadiusKm };
};
const provider = (M, email, extra = {}) => M.collection.insertOne({
  name: 'P', email, status: 'active', verified: true, location: { type: 'Point', coordinates: [C.lng, C.lat], city: 'Zone fictive' }, ...extra,
}).then((r) => r.insertedId);

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  Post = require('../src/models/Post'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  owner = (await require('../src/models/Owner').collection.insertOne({ name: 'O', email: 'o-feed2112@example.test', status: 'active', verified: true })).insertedId;
  await mk('a 10 km', 10); await mk('a 40 km', 40); await mk('a 300 km', 300);
  await mk('balade 10 km', 10, ['dog_walking']); await mk('balade 40 km', 40, ['dog_walking']);
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { delete process.env.ALERT_OWN_RADIUS_2012; });

test('sans choix : 500 km comme avant', async () => {
  const s = await provider(Sitter, 'sans-choix@example.test', { coverageRadiusKm: 20 });
  expect(await feed(s, 'sitter')).toEqual({ bodies: ['a 10 km', 'a 300 km', 'a 40 km'], radius: undefined });
});

test('20 km choisis : seulement ce qui est à 20 km, et la distance est renvoyée', async () => {
  const s = await provider(Sitter, 'choix20@example.test', { coverageRadiusKm: 20, coverageRadiusSetAt: new Date() });
  expect(await feed(s, 'sitter')).toEqual({ bodies: ['a 10 km'], radius: 20 });
});

test('choix fait comme gardien : vaut aussi pour la liste promeneur ; coupe-circuit', async () => {
  await provider(Sitter, 'deux2112@example.test', { coverageRadiusKm: 20, coverageRadiusSetAt: new Date() });
  const w = await provider(Walker, 'deux2112@example.test', { coverageRadiusKm: 3 });
  expect(await feed(w, 'walker')).toEqual({ bodies: ['balade 10 km'], radius: 20 });
  process.env.ALERT_OWN_RADIUS_2012 = 'off';
  expect((await feed(w, 'walker')).bodies).toEqual(['balade 10 km', 'balade 40 km']);
});
