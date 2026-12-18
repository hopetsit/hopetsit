// 18/12/2026 (BOB) — page « Chat et messages » de l'admin : vrais noms, qui doit répondre, réservation payée. Base en mémoire.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { listConversations } = require('../src/services/adminConversations1812');

const id = () => new mongoose.Types.ObjectId();
const O = id(); const OT = id(); const S = id(); const W = id(); const GONE = id();
const C = { paid: id(), walk: id(), empty: id(), test: id(), gone: id() };
let mongo;
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  const db = mongoose.connection.db;
  await db.collection('owners').insertMany([
    { _id: O, name: 'Céline Martin', firstName: '', email: 'bidon77@x.com', password: 'secret', avatar: { url: 'https://img/x.jpg' }, city: 'Meaux' },
    { _id: OT, name: 'Essai', email: 'a+test@x.com' },
  ]);
  await db.collection('sitters').insertOne({ _id: S, firstName: 'Léa', lastName: 'Petit', email: 'lea@x.com', status: 'banned' });
  await db.collection('walkers').insertOne({ _id: W, name: 'Tom', email: 'tom@x.com' });
  const at = (h) => new Date(Date.now() - h * 3600000);
  await db.collection('conversations').insertMany([
    { _id: C.paid, ownerId: O, sitterId: S, lastMessage: 'Merci', lastMessageAt: at(1) },
    { _id: C.walk, ownerId: O, walkerId: W, lastMessage: 'Dispo ?', lastMessageAt: at(2) },
    { _id: C.empty, ownerId: O, sitterId: S, lastMessageAt: at(3) },
    { _id: C.test, ownerId: OT, sitterId: S, lastMessageAt: at(4) },
    { _id: C.gone, ownerId: GONE, sitterId: S, lastMessageAt: at(5) },
  ]);
  const m = (conversationId, senderRole, h) => ({ conversationId, senderRole, body: 'x', createdAt: at(h) });
  await db.collection('messages').insertMany([
    m(C.paid, 'sitter', 5), m(C.paid, 'owner', 2), m(C.paid, 'system', 1), // bulle automatique après : c'est bien au gardien de répondre
    m(C.walk, 'owner', 9), m(C.walk, 'walker', 3),
  ]);
  await db.collection('bookings').insertMany([
    { ownerId: O, sitterId: S, status: 'paid', paymentStatus: 'paid' },
    { ownerId: O, walkerId: W, status: 'refunded', paymentStatus: 'paid' },
  ]);
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });

test('noms réels, dernier à avoir écrit, payé, test, compte supprimé', async () => {
  const list = await listConversations(100);
  const by = (k) => list.find((c) => c.id === String(C[k]));
  expect(list.map((c) => c.id)).toEqual([C.paid, C.walk, C.empty, C.test, C.gone].map(String));
  expect(by('paid')).toMatchObject({ ownerName: 'Céline Martin', providerName: 'Léa Petit', providerRole: 'sitter', count: 3, lastFrom: 'owner', paid: true, test: false });
  expect(by('paid').owner).toMatchObject({ city: 'Meaux', avatar: 'https://img/x.jpg' });
  expect(by('paid').provider.blocked).toBe(true);
  expect(by('walk')).toMatchObject({ providerName: 'Tom', providerRole: 'walker', lastFrom: 'provider', paid: false });
  expect(by('empty')).toMatchObject({ hasMessages: false, count: 0, lastFrom: null });
  expect(by('test').test).toBe(true);
  expect(by('gone')).toMatchObject({ owner: null, ownerName: null });
  expect(JSON.stringify(list)).not.toMatch(/secret|password/);
});
