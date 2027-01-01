// 676 (PAM, lot C, point 15 ; décision BOB du 01/01/2027) — POST /posts/:id/still-looking : « Tu cherches toujours ? »
// répondu depuis l'app. VRAIES routes (routes/postRoutes), VRAI contrôle de connexion (jetons signés, comptes en base),
// VRAIE règle (services/stillLooking2712.applyAnswer), vraie base Mongo en mémoire. Aucun réseau, aucun envoi.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x', sendEachForMulticast: async () => ({ successCount: 0, failureCount: 0, responses: [] }) }) }));
jest.mock('../src/sockets/emitter', () => ({ emitToUser: () => {}, isUserOnline: () => false }));

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const jwt = require('jsonwebtoken');

const DAY = 86400000;
let mongo; let app; let Post; let Application; let No; let feed;
const ids = {}; const tokens = {};
jest.setTimeout(120000);

const mkPost = (over = {}) => Post.collection.insertOne({
  ownerId: ids.owner, postType: 'request', status: 'open', hidden: false, body: 'Garde de Rex', serviceTypes: ['pet_sitting'],
  startDate: new Date(Date.now() + 20 * DAY), endDate: new Date(Date.now() + 22 * DAY), createdAt: new Date(), updatedAt: new Date(), ...over,
}).then((r) => String(r.insertedId));
const ask = (id, answer, who = 'owner') => {
  const r = request(app).post(`/posts/${id}/still-looking`).send(answer === undefined ? {} : { answer });
  return who ? r.set('Authorization', `Bearer ${tokens[who]}`) : r;
};
const read = (id) => Post.collection.findOne({ _id: new mongoose.Types.ObjectId(id) });
const seenBySitters = async (id) => !!(await Post.findOne({ _id: id, hidden: { $ne: true }, status: { $ne: 'closed' }, ...feed() }).lean());

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Post = require('../src/models/Post'); Application = require('../src/models/Application');
  No = require('../src/models/StillLookingNo2712'); feed = require('../src/services/stillLooking2712').feedFilter;
  for (const [key, model, role] of [['owner', 'Owner', 'owner'], ['other', 'Owner', 'owner'], ['sitter', 'Sitter', 'sitter'], ['walker', 'Walker', 'walker']]) {
    const r = await require(`../src/models/${model}`).collection.insertOne({ name: key, email: `${key}-676@example.test`, status: 'active', verified: true, createdAt: new Date() });
    ids[key] = r.insertedId;
    tokens[key] = jwt.sign({ id: String(r.insertedId), role }, process.env.JWT_SECRET, { expiresIn: '1h' });
  }
  app = express();
  app.use(express.json());
  app.use('/posts', require('../src/routes/postRoutes'));
});
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
beforeEach(async () => { await Promise.all([Post.deleteMany({}), Application.deleteMany({}), No.deleteMany({})]); });

describe('qui peut répondre', () => {
  test('sans connexion : 401, rien ne change', async () => {
    const id = await mkPost({ silentMasked2712At: new Date() });
    const before = await read(id);
    expect((await ask(id, 'yes', null)).status).toBe(401);
    expect(await read(id)).toEqual(before);
  });
  test.each(['sitter', 'walker'])('%s : 403, rien ne change', async (who) => {
    const id = await mkPost({ silentMasked2712At: new Date() });
    const before = await read(id);
    expect((await ask(id, 'no', who)).status).toBe(403);
    expect(await read(id)).toEqual(before);
  });
  test.each(['yes', 'no'])('un AUTRE propriétaire (« %s ») : refus NOT_OWNER, rien ne change', async (answer) => {
    const id = await mkPost({ silentMasked2712At: new Date() });
    const before = await read(id);
    const r = await ask(id, answer, 'other');
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('NOT_OWNER');
    expect(await read(id)).toEqual(before);
    expect(await No.countDocuments({})).toBe(0);
  });
});

describe('demande mal formée ou disparue', () => {
  test.each([undefined, '', 'oui', 'YES', true, { $ne: 1 }, ['yes']])('réponse %p : 400, rien ne change', async (answer) => {
    const id = await mkPost();
    const before = await read(id);
    expect((await ask(id, answer)).status).toBe(400);
    expect(await read(id)).toEqual(before);
  });
  // BOB, relecture du 01/01/2027 — le ménage du serveur efface toute publication close, quel que soit son type :
  // la route ne doit JAMAIS fermer une photo (postType 'media'), même celle du propriétaire lui-même.
  test.each(['no', 'yes'])('une photo du propriétaire (pas une demande), réponse « %s » : 400, rien ne change', async (answer) => {
    const id = await mkPost({ postType: 'media', body: 'Rex au parc', serviceTypes: [] });
    const before = await read(id);
    const r = await ask(id, answer);
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('NOT_A_REQUEST');
    const after = await read(id);
    expect(after).toEqual(before);
    expect(after.status).toBe('open');
    expect(await No.countDocuments({})).toBe(0);
  });
  test('identifiant invalide : 400 ; demande effacée : 404 « gone »', async () => {
    expect((await ask('abc', 'yes')).status).toBe(400);
    const r = await ask(String(new mongoose.Types.ObjectId()), 'yes');
    expect(r.status).toBe(404);
    expect(r.body).toMatchObject({ ok: false, why: 'gone' });
  });
});

describe('« oui »', () => {
  test('demande retirée pour silence : de nouveau visible des gardiens ; deux appels = même résultat', async () => {
    const id = await mkPost({ silentAsked2712At: new Date(Date.now() - 3 * DAY), silentMasked2712At: new Date(Date.now() - DAY) });
    expect(await seenBySitters(id)).toBe(false);
    for (let i = 0; i < 2; i += 1) {
      const r = await ask(id, 'yes');
      expect(r.status).toBe(200);
      expect(r.body).toEqual({ ok: true, why: '' });
      const p = await read(id);
      expect(p.silentMasked2712At).toBeNull();
      expect(p.silentAsked2712At).toBeNull();
      expect(p.status).toBe('open');
      expect(await seenBySitters(id)).toBe(true);
    }
  });
  test('demande déjà close : rien n\'est rouvert', async () => {
    const id = await mkPost({ status: 'closed', closedAt: new Date() });
    const r = await ask(id, 'yes');
    expect(r.body).toEqual({ ok: false, why: 'closed' });
    expect((await read(id)).status).toBe('closed');
  });
  test('demande masquée par la modération : elle RESTE masquée', async () => {
    const id = await mkPost({ hidden: true, bannedAt: new Date(), bannedReason: 'x', silentMasked2712At: new Date() });
    await ask(id, 'yes');
    expect((await read(id)).hidden).toBe(true);
    expect(await seenBySitters(id)).toBe(false);
  });
});

describe('« non »', () => {
  test('demande close + une seule trace StillLookingNo2712, même en deux appels', async () => {
    const id = await mkPost({ silentAsked2712At: new Date() });
    for (let i = 0; i < 2; i += 1) {
      const r = await ask(id, 'no');
      expect(r.status).toBe(200);
      expect(r.body.ok).toBe(true);
      const p = await read(id);
      expect(p.status).toBe('closed');
      expect(p.closedReason).toBe('owner_found_2712');
      expect(await No.countDocuments({ postId: id })).toBe(1);
    }
  });
  test.each(['reservedBy', 'accepted'])('demande réservée (%s) : rien n\'est fermé', async (kind) => {
    const id = await mkPost(kind === 'reservedBy' ? { reservedBy: { bookingId: new mongoose.Types.ObjectId(), providerRole: 'sitter' } } : {});
    if (kind === 'accepted') {
      await Application.collection.insertOne({ postId: new mongoose.Types.ObjectId(id), ownerId: ids.owner, sitterId: ids.sitter, status: 'accepted', archivedAt: null, createdAt: new Date() });
    }
    const r = await ask(id, 'no');
    expect(r.body).toEqual({ ok: true, why: 'booked' });
    expect((await read(id)).status).toBe('open');
    expect(await No.countDocuments({})).toBe(0);
  });
});
