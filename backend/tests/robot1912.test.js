// 19/12/2026 (BOB, Daniel) — téléphones de test de Google : ils peuvent tout faire, mais ne dérangent aucune vraie
// personne. Vraies fonctions, base Mongo en mémoire.
process.env.NODE_ENV = 'test';
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: async () => ({ responses: [], successCount: 0, failureCount: 0 }) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: (t, k) => (k === '__esModule' ? false : (t[k] = t[k] || jest.fn(async () => ({ ok: true })))) }));
const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(120000);
let mongo; let db; let app; let R;
const oid = () => new mongoose.Types.ObjectId();
const ROBOT = { type: 'Point', coordinates: [-122.0840607, 37.4220009], city: 'Mountain View' };
const NEAR = { type: 'Point', coordinates: [-122.0853, 37.4226], city: 'Mountain View' }; // vraie personne à ~130 m
const PARIS = { type: 'Point', coordinates: [2.35, 48.85], city: 'Paris' };
const ids = {};
let viewer = null;

const insert = async (col, key, more) => {
  ids[key] = oid();
  await db.collection(col).insertOne({ _id: ids[key], name: key, email: `${key.toLowerCase()}@x.io`, status: 'active', verified: true, ...more });
};
const bells = (key) => db.collection('notifications').countDocuments({ recipientId: ids[key] });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db;
  for (const m of ['Owner', 'Sitter', 'Walker', 'Block']) await require(`../src/models/${m}`).init();
  R = require('../src/utils/robot1912');
  await insert('owners', 'RobotO', { location: ROBOT });
  await insert('sitters', 'RobotJumeau', { location: PARIS, email: 'roboto@x.io' });
  await insert('sitters', 'RobotS', { location: ROBOT });
  await insert('sitters', 'Voisin', { location: NEAR });
  await insert('owners', 'Vrai', { location: PARIS });
  await insert('owners', 'Equipe', { location: ROBOT, isStaff: true });
  await insert('owners', 'NousTest', { location: ROBOT, email: 'a+testowner@x.io' });
  await insert('owners', 'SansLieu', {});
  app = express();
  app.use((req, res, next) => { if (viewer) req.user = viewer; next(); });
  app.get('/sitters', require('../src/controllers/sitterController').findNearbySitters);
  app.get('/list', require('../src/controllers/sitterController').listSitters || ((q, r) => r.json({ sitters: [] })));
  app.get('/chat', require('../src/controllers/conversationController').getChatList);
  app.get('/requests', require('../src/controllers/postController').getNearbyRequestPosts);
  app.get('/bookings', require('../src/controllers/bookingController').getMyBookings);
  app.get('/applications', require('../src/controllers/applicationController').listApplications);
  await R.refresh();
});
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
beforeEach(() => { delete process.env.ROBOTS_1912; viewer = null; });

test('reconnus : le point exact et leurs autres profils ; jamais un voisin, l’équipe, nos +test ni un compte sans lieu', () => {
  expect(R.robotIds().sort()).toEqual([ids.RobotO, ids.RobotJumeau, ids.RobotS].map(String).sort());
});

test('comptés comme comptes de test', () => {
  const { isInternalDoc, isInternalEmail } = require('../src/utils/userCounts');
  const { isTestAccountEmail, isPlusTestEmail } = require('../src/utils/testAccount2809');
  expect(isInternalEmail('RobotO@x.io')).toBe(true);
  expect(isInternalDoc({ _id: ids.RobotS })).toBe(true);
  expect(isTestAccountEmail('robots@x.io')).toBe(true);
  expect(isPlusTestEmail('robots@x.io')).toBe(false);
  for (const e of ['vrai@x.io', 'voisin@x.io', 'sanslieu@x.io']) { expect(isInternalEmail(e)).toBe(false); expect(isTestAccountEmail(e)).toBe(false); }
});

test('une vraie personne ne les voit pas près d’elle ; un robot voit les vrais', async () => {
  const near = async () => (await request(app).get('/sitters').query({ lat: 37.422, lng: -122.084, radiusInMeters: 50000 }).expect(200))
    .body.sitters.map((s) => s.name).sort();
  viewer = { id: String(ids.Vrai), role: 'owner' };
  expect((await near()).length).toBe(1);
  viewer = { id: String(ids.RobotO), role: 'owner' };
  expect((await near()).length).toBe(1);
  process.env.ROBOTS_1912 = 'off';
  viewer = { id: String(ids.Vrai), role: 'owner' };
  expect((await near()).length).toBe(2);
});

test('notifications : robot → vrai coupée, avec ou sans auteur ; tout le reste part', async () => {
  const { sendNotification } = require('../src/services/notificationSender');
  const conv = oid();
  await db.collection('conversations').insertOne({ _id: conv, ownerId: ids.RobotO, sitterId: ids.Voisin });
  const send = (from, to, role, data = {}) => sendNotification({
    userId: String(ids[to]), role, type: 'NEW_MESSAGE', data: { senderName: 'X', preview: 'hello', ...data },
    actor: from ? { role: 'owner', id: String(ids[from]) } : null,
  });
  await send('RobotO', 'Voisin', 'sitter');
  await send(null, 'Voisin', 'sitter', { conversationId: String(conv) });
  expect(await bells('Voisin')).toBe(0);
  await send('Vrai', 'Voisin', 'sitter');
  expect(await bells('Voisin')).toBe(1);
  await send('RobotO', 'RobotS', 'sitter');
  expect(await bells('RobotS')).toBe(1);
  await send('Voisin', 'RobotO', 'owner');
  expect(await bells('RobotO')).toBe(1);
  process.env.ROBOTS_1912 = 'off';
  await send('RobotO', 'Voisin', 'sitter');
  expect(await bells('Voisin')).toBe(2);
});

test('un robot qui écrit dans la minute de son inscription est reconnu quand même', async () => {
  await insert('owners', 'Nouveau', { location: ROBOT });
  expect(R.isRobotId(ids.Nouveau)).toBe(false);
  expect(await R.mutedForReal({ recipientId: ids.Voisin, actorId: ids.Nouveau })).toBe(true);
  expect(R.isRobotId(ids.Nouveau)).toBe(true);
});

test('fils de discussion : caché si je n’ai jamais répondu, gardé sinon ; le robot voit toujours le sien', async () => {
  const c1 = oid(); const c2 = oid();
  const t = (id) => ({ id: String(id), other: String(ids.RobotO) });
  await db.collection('messages').insertMany([
    { conversationId: c1, senderId: ids.RobotO, senderRole: 'owner', body: 'hello' },
    { conversationId: c2, senderId: ids.RobotO, senderRole: 'owner', body: 'hello' },
    { conversationId: c2, senderId: ids.Voisin, senderRole: 'sitter', body: 'bonjour' },
  ]);
  const run = async (me) => (await R.hideRobotThreads([t(c1), t(c2)], [String(me)], (x) => x.other, (x) => x.id)).map((x) => x.id);
  expect(await run(ids.Voisin)).toEqual([String(c2)]);
  expect(await run(ids.RobotO)).toEqual([String(c1), String(c2)]);
});

test('vraies routes : demandes, réservations, candidatures, chat', async () => {
  const day = new Date(Date.now() + 5 * 864e5);
  const post = (ownerId) => ({ _id: oid(), ownerId, postType: 'request', status: 'open', hidden: false, serviceTypes: ['pet_sitting'],
    startDate: day, endDate: day, location: { city: 'Mountain View', lat: 37.4226, lng: -122.0853 }, createdAt: new Date() });
  const mine = post(ids.RobotO); const real = post(ids.Vrai);
  await db.collection('posts').insertMany([mine, real]);
  await db.collection('bookings').insertMany([
    { _id: oid(), ownerId: ids.RobotO, sitterId: ids.Voisin, status: 'pending', createdAt: new Date(), updatedAt: new Date() },
    { _id: oid(), ownerId: ids.Vrai, sitterId: ids.Voisin, status: 'pending', createdAt: new Date(), updatedAt: new Date() },
  ]);
  await db.collection('applications').insertMany([ids.RobotS, ids.Voisin].map((s) => ({
    _id: oid(), ownerId: ids.Vrai, sitterId: s, postId: real._id, status: 'pending', createdAt: new Date(), updatedAt: new Date() })));
  const count = async (path, key, me, role) => {
    viewer = { id: String(ids[me]), role };
    const r = await request(app).get(path).query({ lat: 37.4226, lng: -122.0853, radiusInMeters: 50000 });
    if (r.status !== 200) throw new Error(`${path} ${r.status} ${JSON.stringify(r.body)}`);
    return (r.body[key] || r.body).length;
  };
  expect(await count('/requests', 'posts', 'Voisin', 'sitter')).toBe(1);
  expect(await count('/requests', 'posts', 'RobotS', 'sitter')).toBe(2);
  expect(await count('/bookings', 'bookings', 'Voisin', 'sitter')).toBe(1);
  expect(await count('/bookings', 'bookings', 'RobotO', 'owner')).toBe(1);
  expect(await count('/applications', 'applications', 'Vrai', 'owner')).toBe(1);
  expect(await count('/applications', 'applications', 'RobotS', 'sitter')).toBe(1);
});
