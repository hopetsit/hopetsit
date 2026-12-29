// 29/12/2026 (BOB, contrôle de ZOE du même jour — D4) — une personne SUSPENDUE ou BANNIE sous l'un de ses trois profils
// ne se recrée pas un profil propriétaire par la demande du site. Avant : seul le profil propriétaire était regardé ;
// bannie comme gardienne, sans profil propriétaire, avec la preuve de sa boîte, elle recevait une session et un profil
// propriétaire « active » et « vérifié ». Vraie application, vraie base en mémoire, aucun réseau.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
delete process.env.SIGNUP_SIBLING_2912;
delete process.env.ACCOUNT_GONE_2812;

jest.mock('../src/config/firebaseAdmin', () => ({ auth: () => ({ verifyIdToken: async () => { throw new Error('x'); } }), messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));
jest.mock('../src/services/emailService', () => { const real = jest.requireActual('../src/services/emailService'); const out = {}; for (const k of Object.keys(real)) out[k] = typeof real[k] === 'function' ? jest.fn(async () => ({ ok: true })) : real[k]; return out; });
jest.setTimeout(120000);

const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let M; let ip = 10; let n = 0;
const BROWSER = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1';
const D = (k) => new Date(Date.now() + k * 86400000).toISOString().slice(0, 10);
const site = (body) => { ip += 1; return request(app).post('/api/v1/ad-leads/site').set('User-Agent', BROWSER).set('X-Forwarded-For', `203.0.113.${ip % 250}`).set('Origin', 'https://www.hopetsit.com').set('X-App-Version', 'web').send(body); };
const base = (email) => ({ email, firstName: 'Camille', service: 'garde', animal: 'chien', city: 'Zone test', postalCode: '75015', lat: -35, lng: -30, country: 'FR', lang: 'fr', startDate: D(14), endDate: D(17), campaign: 'paris_owners', page: '/garde-animaux/paris' });
const proofFor = (email) => require('../src/utils/emailProof1711').signEmailProof(email);
const mail = (tag) => { n += 1; return `${tag}-${Date.now()}-${n}@example.test`; };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  M = { owner: require('../src/models/Owner'), sitter: require('../src/models/Sitter'), walker: require('../src/models/Walker') };
}, 120000);
afterAll(async () => { delete process.env.SIGNUP_SIBLING_2912; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { delete process.env.SIGNUP_SIBLING_2912; });

test.each([['sitter', 'banned'], ['walker', 'banned'], ['sitter', 'suspended'], ['walker', 'suspended']])('profil « %s » %s, pas de profil propriétaire, AVEC la preuve de sa boîte : 403, aucun profil propriétaire, aucune session, aucune demande', async (role, status) => {
  const email = mail('ferme');
  await M[role].create({ name: 'Fermé', email, password: 'x'.repeat(12), status, banReason: 'arnaque', verified: true });
  const r = await site({ ...base(email), emailProof: proofFor(email) });
  expect(r.status).toBe(403);
  expect(r.body.code).toBe('ACCOUNT_BLOCKED');
  expect(r.body.token).toBeUndefined();
  expect(await M.owner.countDocuments({ email })).toBe(0);
  expect(await require('../src/models/Post').countDocuments({})).toBe(0);
});

test('fonction de lecture : le profil fermé est trouvé quel que soit son rôle ; personne en règle ou adresse inconnue : null', async () => {
  const { blockedForEmail } = require('../src/utils/signupSibling2912');
  const a = mail('a'); await M.owner.create({ name: 'A', email: a, password: 'x'.repeat(12), status: 'active' }); await M.walker.create({ name: 'A', email: a, password: 'x'.repeat(12), status: 'suspended' });
  expect((await blockedForEmail(`  ${a.toUpperCase()} `)).status).toBe('suspended');
  const b = mail('b'); await M.sitter.create({ name: 'B', email: b, password: 'x'.repeat(12), status: 'active' });
  expect(await blockedForEmail(b)).toBeNull();
  expect(await blockedForEmail(mail('inconnu'))).toBeNull();
  for (const bad of [undefined, null, '', 12, ['x'], { $ne: null }]) expect(await blockedForEmail(bad)).toBeNull();
  process.env.SIGNUP_SIBLING_2912 = 'off';
  expect(await blockedForEmail(a)).toBeNull();
});

test('une personne en règle (profil gardien actif) publie toujours sa demande avec la preuve : 200, profil propriétaire créé', async () => {
  const email = mail('ok');
  await M.sitter.create({ name: 'En règle', email, password: 'x'.repeat(12), status: 'active', verified: true });
  const r = await site({ ...base(email), emailProof: proofFor(email) });
  expect(r.status).toBe(200);
  expect(r.body.token).toBeTruthy();
  expect(await M.owner.countDocuments({ email })).toBe(1);
});

test('adresse neuve avec la preuve : 200 comme avant', async () => {
  const email = mail('neuf');
  const r = await site({ ...base(email), emailProof: proofFor(email) });
  expect(r.status).toBe(200);
  expect(await M.owner.countDocuments({ email })).toBe(1);
});
