// 671 (ZOE, 20/12/2026) — bloquer quelqu'un arrête TOUT entre les deux personnes : fil entre amis, vocal et photo, demande
// d'ami, position en direct, et vaut pour leurs 3 profils. VRAIE application, base en mémoire, vrais jetons.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'b');
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(180000);
let mongo; let app; let db;
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => ({ Authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });
const A = { owner: oid(), sitter: oid() }; const B = { owner: oid(), walker: oid() }; const C = { owner: oid() };
const FRIEND = oid(); const THREAD = oid(); const BOOKED = oid(); const F2 = oid(); const T2 = oid();
const API = '/api/v1';
const say = (thread, id, role) => request(app).post(`${API}/conversations/${thread}/messages`).set(tok(id, role)).send({ body: 'Coucou' });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db;
  for (const c of ['sitters', 'walkers', 'owners']) await db.collection(c).createIndex({ location: '2dsphere' });
  const person = (id, name, email) => ({
    _id: id, name, email, password: 'x'.repeat(20), status: 'active', isStaff: false, verified: true, createdAt: new Date(), updatedAt: new Date(),
    location: { type: 'Point', coordinates: [2.35, 48.85], city: 'Paris' },
  });
  await db.collection('owners').insertMany([person(A.owner, 'Manon', 'manon671@example.test'), person(B.owner, 'Camille', 'camille671@example.test'), person(C.owner, 'Zoé', 'zoe671@example.test')]);
  await db.collection('sitters').insertOne(person(A.sitter, 'Manon', 'manon671@example.test'));
  await db.collection('walkers').insertOne(person(B.walker, 'Camille', 'camille671@example.test'));
  const now = new Date();
  const fr = (_id, x, y) => ({ _id, requesterId: x, requesterModel: 'Owner', addresseeId: y, addresseeModel: 'Owner', status: 'accepted', requesterSharesPosition: true, addresseeSharesPosition: true, createdAt: now });
  await db.collection('friendships').insertMany([fr(FRIEND, A.owner, B.owner), fr(F2, A.owner, C.owner)]);
  const th = (_id, x, y) => ({ _id, friendChat: true, participants: [{ userId: x, userModel: 'Owner', unreadCount: 0 }, { userId: y, userModel: 'Owner', unreadCount: 0 }], lastMessageAt: now, createdAt: now });
  await db.collection('conversations').insertMany([th(THREAD, A.owner, B.owner), th(T2, A.owner, C.owner),
    { _id: BOOKED, friendChat: false, ownerId: A.owner, walkerId: B.walker, lastMessageAt: now, createdAt: now }]);
  app = require('../src/app');
  if (app.default) app = app.default;
});
afterAll(async () => { await mongoose.disconnect(); await mongo.stop(); });

test('avant : amis, ils s’écrivent', async () => {
  expect((await say(THREAD, B.owner, 'owner')).status).toBe(201);
});

test('blocage depuis un AUTRE profil : plus de message dans aucun sens, plus d’amitié, plus de position', async () => {
  const r = await request(app).post(`${API}/blocks`).set(tok(A.sitter, 'sitter')).send({ targetUserId: String(B.owner), targetRole: 'owner' });
  expect(r.status).toBe(201);
  for (const [id, role] of [[B.owner, 'owner'], [B.walker, 'walker'], [A.owner, 'owner']]) {
    const m = await say(THREAD, id, role);
    expect([m.status, /blocked/i.test(m.body.error || '')]).toEqual([403, true]);
  }
  // Fil de réservation entre d'autres profils des mêmes personnes.
  expect((await say(BOOKED, B.walker, 'walker')).status).toBe(403);
  expect(await db.collection('friendships').countDocuments({ _id: FRIEND })).toBe(0);
  expect(await db.collection('messages').countDocuments({ conversationId: THREAD })).toBe(1);
  const pos = await request(app).get(`${API}/friends/${A.owner}/last-position`).set(tok(B.owner, 'owner'));
  expect(pos.status).toBe(403);
});

test('demande d’ami refusée tant que le blocage tient ; possible après déblocage', async () => {
  const ask = () => request(app).post(`${API}/friends/request`).set(tok(B.owner, 'owner')).send({ targetId: String(A.owner), targetRole: 'owner' });
  const no = await ask();
  expect([no.status, no.body.code]).toEqual([403, 'BLOCKED']);
  const un = await request(app).delete(`${API}/blocks/${B.owner}`).set(tok(A.owner, 'owner')).send({ targetUserId: String(B.owner), targetRole: 'owner' });
  expect(un.status).toBe(200);
  expect((await ask()).status).toBeLessThan(300);
});

test('amitié d’avant le blocage (ancienne donnée) : la position n’est plus relayée ; un autre ami la reçoit toujours', async () => {
  await db.collection('friendships').deleteMany({ requesterId: { $in: [A.owner, B.owner] }, addresseeId: { $in: [A.owner, B.owner] } });
  await db.collection('friendships').insertOne({ _id: oid(), requesterId: A.owner, requesterModel: 'Owner', addresseeId: B.owner, addresseeModel: 'Owner', status: 'accepted', requesterSharesPosition: true, addresseeSharesPosition: true, createdAt: new Date() });
  const { listPositionListeners } = require('../src/sockets/mapSocket');
  const who = async () => (await listPositionListeners(String(A.owner), 'owner')).map((l) => String(l.userId));
  expect(await who()).toEqual(expect.arrayContaining([String(B.owner), String(C.owner)]));
  await db.collection('blocks').insertOne({ blockerId: B.walker, blockerModel: 'Walker', blockedId: A.sitter, blockedModel: 'Sitter', createdAt: new Date() });
  const left = await who();
  expect(left).not.toContain(String(B.owner));
  expect(left).toContain(String(C.owner));
  expect((await say(T2, C.owner, 'owner')).status).toBe(201); // les autres amis ne sont pas touchés
});

test('X4 : amis ou plus amis → numéro et e-mail masqués, règle affichée ; réservation payée → ils passent', async () => {
  const D = oid(); const G = oid(); const FR = oid(); const T = oid(); const now = new Date();
  const person = (id, name) => ({ _id: id, name, email: `${name}671x@example.test`, password: 'x'.repeat(20), status: 'active', isStaff: false, verified: true, createdAt: now, updatedAt: now, location: { type: 'Point', coordinates: [2.35, 48.85], city: 'Paris' } });
  await db.collection('owners').insertMany([person(D, 'dora'), person(G, 'gil')]);
  const GW = oid(); await db.collection('walkers').insertOne(person(GW, 'gil')); // Gil a aussi un profil promeneur
  await db.collection('friendships').insertOne({ _id: FR, requesterId: D, requesterModel: 'Owner', addresseeId: G, addresseeModel: 'Owner', status: 'accepted', createdAt: now });
  await db.collection('conversations').insertOne({ _id: T, friendChat: true, participants: [{ userId: D, userModel: 'Owner', unreadCount: 0 }, { userId: G, userModel: 'Owner', unreadCount: 0 }], lastMessageAt: now, createdAt: now });
  const send = (body) => request(app).post(`${API}/conversations/${T}/messages`).set(tok(D, 'owner')).send({ body });
  const last = async () => (await db.collection('messages').find({ conversationId: T }).sort({ _id: -1 }).limit(1).toArray())[0].body;
  const rule = async () => (await request(app).get(`${API}/conversations/${T}/context0812`).set(tok(G, 'owner'))).body.safeNotice669;
  const TXT = 'mon tel 06 12 34 56 78, ecris a moi@exemple.fr';
  const masked = async () => { expect((await send(TXT)).status).toBe(201); expect(await last()).not.toMatch(/34 56 78|moi@exemple\.fr/); expect(await rule()).toBe(true); };
  await masked(); // amis
  await db.collection('friendships').deleteOne({ _id: FR });
  await masked(); // plus amis
  const BK = oid();
  await db.collection('bookings').insertOne({ _id: BK, ownerId: D, walkerId: GW, status: 'accepted', paymentStatus: 'pending', createdAt: now });
  await masked(); // acceptée, pas payée
  await db.collection('bookings').updateOne({ _id: BK }, { $set: { paymentStatus: 'paid', status: 'paid' } });
  expect((await send(TXT)).status).toBe(201);
  expect(await last()).toContain('06 12 34 56 78');
  expect(await rule()).toBe(false);
  await db.collection('bookings').updateOne({ _id: BK }, { $set: { status: 'cancelled' } });
  await masked(); // annulée
  // Une phrase normale, avec une heure et un prix, n'est pas touchée.
  await send('On se voit a 18 h 30 au parc, 25 euros ?');
  expect(await last()).toBe('On se voit a 18 h 30 au parc, 25 euros ?');
});
