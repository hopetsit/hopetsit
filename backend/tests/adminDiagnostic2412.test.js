// 24/12/2026 (BOB, accord de Daniel) — l'adresse publique « /auth/admin/diagnostic » est retirée : elle donnait sans connexion
// l'e-mail et le nom du compte admin. Vraie application, base en mémoire.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'd');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
process.env.ADMIN_SEED_EMAIL = 'chef-de-test@example.test';
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn(async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] })) }) }));

const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
jest.setTimeout(120000);
let mongo; let app;
beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  await mongoose.connection.db.collection('admins').insertOne({ email: 'chef-de-test@example.test', name: 'Chef De Test', password: 'x', createdAt: new Date(), updatedAt: new Date() });
  app = require('../src/app');
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

test('sans connexion : plus de réponse, et rien du compte admin ne sort', async () => {
  for (const chemin of ['/api/v1/auth/admin/diagnostic', '/auth/admin/diagnostic']) {
    const r = await request(app).get(chemin); // eslint-disable-line no-await-in-loop
    expect(r.status).toBe(404);
    expect(r.text).not.toMatch(/chef-de-test|Chef De Test|ADMIN_SEED/);
  }
});
test('la connexion admin existe toujours (mauvais mot de passe = refus propre, pas une erreur)', async () => {
  const r = await request(app).post('/api/v1/auth/admin/login').send({ email: 'chef-de-test@example.test', password: 'mauvais-mot-de-passe' });
  expect([400, 401, 403, 429]).toContain(r.status);
});
