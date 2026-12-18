// 18/12/2026 (BOB) — « Qui a mis à jour l'app » : une personne = un e-mail, son dernier téléphone. Base en mémoire.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { build } = require('../src/routes/adminAppUpdates1812');

let mongo;
const id = () => new mongoose.Types.ObjectId();
const H = 3600000;
const dev = (platform, appBuild, h) => ({ token: `secret-token-${platform}-${appBuild}-${h}`, platform, appBuild, at: new Date(Date.now() - h * H) });
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  const db = mongoose.connection.db;
  const ann = id(); const bob = id(); const gone = id();
  await db.collection('owners').insertMany([
    { _id: ann, name: 'Ann', email: 'ann@x.com', fcmDevices: [dev('android', 660, 100)] }, // ancien téléphone…
    { _id: bob, name: 'Bob', email: 'bob@x.com', fcmDevices: [dev('android', 667, 5)] },
    { name: 'Iris', email: 'iris@x.com', fcmDevices: [dev('ios', 666, 2)] },
    { name: 'Sans app', email: 'no@x.com' },
    { name: 'Test', email: 'a+test@x.com', fcmDevices: [dev('android', 668, 1)] },
    { name: 'Bloqué', email: 'ban@x.com', status: 'banned', fcmDevices: [dev('android', 668, 1)] },
  ]);
  await db.collection('sitters').insertMany([
    { name: 'Ann', email: 'ann@x.com', fcmDevices: [dev('android', 668, 1)] }, // …puis le nouveau, sur son autre profil
    { name: 'Vieux', email: 'old@x.com', fcmDevices: [dev('android', 0, 900)] },
  ]);
  await db.collection('lifecycleemails').insertMany([ann, bob, gone].map((userId) => ({ userId, role: 'owner', step: 'app_update_668_android', refId: '', sentAt: new Date() })));
  const Cfg = require('../src/models/AppVersionConfig');
  await db.collection(Cfg.collection.name).insertOne({ key: 'singleton', android: { latest: 668 }, ios: { latest: 666 } });
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });

test('compte les personnes, leur dernier téléphone, et l\'effet du message', async () => {
  const d = await build();
  expect(d.platforms.android).toEqual({ latest: 668, total: 3, upToDate: 1, unknown: 1, builds: [{ build: 668, n: 1 }, { build: 667, n: 1 }, { build: 0, n: 1 }] });
  expect(d.platforms.ios).toMatchObject({ latest: 666, total: 1, upToDate: 1 });
  expect(d.people.map((p) => [p.name, p.build, p.ok])).toEqual([['Ann', 668, true], ['Iris', 666, true], ['Bob', 667, false], ['Vieux', 0, false]]);
  expect(d.messages).toHaveLength(1);
  expect(d.messages[0]).toMatchObject({ target: 668, platform: 'android', told: 3, updated: 1 });
  expect(JSON.stringify(d)).not.toMatch(/secret-token/);
});
