// 664 (tâche de Daniel, 13/12/2026) — ligne « E-mail » oui / non : VRAIE route, base en mémoire, 3 profils de la personne.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn() }) }));
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let Owner; let Walker; let ctl; let o; let w;
const call = async (fn, user, body) => {
  const res = { statusCode: 200 };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  await fn({ user, body }, res);
  return res;
};
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Walker = require('../src/models/Walker');
  ctl = require('../src/controllers/userController');
  const base = { password: 'MotDePasse664!', name: 'Essai', email: 'pref664@example.test', verified: true, acceptedTerms: true, city: 'Zone test', country: 'FR' };
  o = await Owner.create(base); w = await Walker.create(base);
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

test('jamais réglé = oui ; coupé sur un profil = coupé sur tous ; le son et les catégories ne bougent pas', async () => {
  const owner = { id: String(o._id), role: 'owner' }; const walker = { id: String(w._id), role: 'walker' };
  expect((await call(ctl.getNotificationPrefs, owner)).body.email).toBe(true);
  await call(ctl.updateNotificationPrefs, owner, { sound: 'meow', categories: { friends: false } });
  const r = await call(ctl.updateNotificationPrefs, owner, { email: false });
  expect(r.statusCode).toBe(200);
  expect(r.body).toMatchObject({ email: false, sound: 'meow' });
  expect(r.body.categories.friends).toBe(false);
  const other = (await call(ctl.getNotificationPrefs, walker)).body;
  expect(other).toMatchObject({ email: false, sound: 'meow' });
  // changer le son ensuite ne rallume pas l'e-mail
  expect((await call(ctl.updateNotificationPrefs, walker, { sound: 'bark' })).body).toMatchObject({ email: false, sound: 'bark' });
  expect((await call(ctl.updateNotificationPrefs, walker, { email: true })).body.email).toBe(true);
  expect((await call(ctl.getNotificationPrefs, owner)).body.email).toBe(true);
});

test('valeur illisible refusée, rien de changé', async () => {
  const owner = { id: String(o._id), role: 'owner' };
  expect((await call(ctl.updateNotificationPrefs, owner, { email: 'peut-être' })).statusCode).toBe(400);
  expect((await call(ctl.getNotificationPrefs, owner)).body.email).toBe(true);
});
