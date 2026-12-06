// 06/12/2026 (BOB) — journal de l'app : DELETE /users/fcm-token → 403 FORBIDDEN_NOT_SELF à chaque déconnexion.
// Cause : la route était déclarée APRÈS `DELETE /users/:id` (Express prenait « fcm-token » pour un identifiant).
// VRAIE application, base Mongo en mémoire, vrais jetons.
process.env.NODE_ENV = 'test';
process.env.IDENTITY_CACHE_IN_TESTS = '1'; // ZOE — cache d'identité de 60 s allumé, comme en production
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'q');

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(180000);
let mongo; let app;
const O = new mongoose.Types.ObjectId();
const S = new mongoose.Types.ObjectId();
const X = new mongoose.Types.ObjectId();
const bearer = (id, role) => ({ Authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });
const col = (n) => mongoose.connection.db.collection(n);
const TOK = 'jeton-telephone-A';

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(mongo.getUri());
  const base = { password: 'x'.repeat(20), status: 'active', createdAt: new Date() };
  // La même personne, deux profils (même e-mail) ; le téléphone A est enregistré sur les deux.
  await col('owners').insertOne({ _id: O, name: 'Olga', email: 'olga0612b@example.test', fcmTokens: [TOK, 'autre-telephone'], fcmDevices: [{ token: TOK, platform: 'android' }, { token: 'autre-telephone', platform: 'ios' }], ...base });
  await col('sitters').insertOne({ _id: S, name: 'Olga', email: 'olga0612b@example.test', fcmTokens: [TOK], fcmDevices: [{ token: TOK, platform: 'android' }], ...base });
  // Une AUTRE personne qui a le même jeton (téléphone partagé) : jamais touchée par la déconnexion d'Olga.
  await col('owners').insertOne({ _id: X, name: 'Xavier', email: 'xavier0612b@example.test', fcmTokens: [TOK], fcmDevices: [{ token: TOK, platform: 'android' }], ...base });
  app = require('../src/app');
}, 180000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

test('déconnexion : 200 (avant : 403 FORBIDDEN_NOT_SELF), téléphone retiré des profils de la personne seulement', async () => {
  const r = await request(app).delete('/api/v1/users/fcm-token').set(bearer(O, 'owner')).send({ token: TOK });
  expect(r.status).toBe(200);
  expect(r.body.ok).toBe(true);
  const o = await col('owners').findOne({ _id: O });
  expect(o.fcmTokens).toEqual(['autre-telephone']);
  expect(o.fcmDevices.map((d) => d.token)).toEqual(['autre-telephone']);
  const s = await col('sitters').findOne({ _id: S });
  expect(s.fcmTokens).toEqual([]);
  expect(s.fcmDevices).toEqual([]);
  const x = await col('owners').findOne({ _id: X });
  expect(x.fcmTokens).toEqual([TOK]);
});

test('sans jeton de téléphone → 400 ; sans connexion → 401 ; le compte n\'est jamais supprimé', async () => {
  expect((await request(app).delete('/api/v1/users/fcm-token').set(bearer(O, 'owner')).send({})).status).toBe(400);
  expect((await request(app).delete('/api/v1/users/fcm-token').send({ token: TOK })).status).toBe(401);
  expect(await col('owners').findOne({ _id: O })).toBeTruthy();
});

test('DELETE /users/:id reste fermé au compte d\'autrui', async () => {
  const r = await request(app).delete(`/api/v1/users/${X}`).set(bearer(O, 'owner'));
  expect(r.status).toBe(403);
  expect(await col('owners').findOne({ _id: X })).toBeTruthy();
});

// ZOE 0612b — cache d'identité de 60 s : un profil créé juste avant la déconnexion doit être nettoyé aussi.
test('profil créé moins d\'une minute avant la déconnexion : son jeton part aussi', async () => {
  const { identityGroup } = require('../src/utils/identityGroup');
  await identityGroup(String(O)); // le groupe (2 profils) est maintenant en mémoire
  const W = new mongoose.Types.ObjectId();
  await col('walkers').insertOne({ _id: W, name: 'Olga', email: 'olga0612b@example.test', password: 'x'.repeat(20), status: 'active', createdAt: new Date(), fcmTokens: [TOK], fcmDevices: [{ token: TOK, platform: 'android' }] });
  await col('owners').updateOne({ _id: O }, { $addToSet: { fcmTokens: TOK } });
  const r = await request(app).delete('/api/v1/users/fcm-token').set(bearer(O, 'owner')).send({ token: TOK });
  expect(r.status).toBe(200);
  expect((await col('walkers').findOne({ _id: W })).fcmTokens).toEqual([]);
  expect((await col('owners').findOne({ _id: X })).fcmTokens).toEqual([TOK]);
});

// ZOE 0612b — après la déconnexion, l'envoi réel (gatherFcmTokens) ne vise plus ce téléphone pour cette personne.
test('après déconnexion : plus aucun profil de la personne ne garde le jeton', async () => {
  const left = await Promise.all(['owners', 'sitters', 'walkers'].map((c) => col(c).countDocuments({ email: 'olga0612b@example.test', $or: [{ fcmTokens: TOK }, { 'fcmDevices.token': TOK }] })));
  expect(left).toEqual([0, 0, 0]);
});
