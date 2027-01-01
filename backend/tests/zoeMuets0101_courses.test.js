// ZOE (01/01/2027) — contrôle INDÉPENDANT de « revenir regarder ses candidats après la question vaut Oui »
// (services/stillLooking2712, changement de BOB du 01/01). Sujet de ce fichier : les COURSES. Ce qui arrive ENTRE la
// lecture de l'ouverture par le passage et son écriture (« Non » par le lien, « Non » par l'app 676, message à un
// candidat), deux passages au même instant, et l'ouverture faite pendant le passage.
// VRAIE base Mongo en mémoire, vraie règle, vraie route de l'app (POST /posts/:id/still-looking), aucun réseau.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

const mockPush = jest.fn(async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] }));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: (m) => mockPush(m) }) }));
jest.mock('../src/sockets/emitter', () => ({ emitToUser: jest.fn(), isUserOnline: () => false }));
const MAILS = [];
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async (to, subject, text, html) => { MAILS.push({ to, subject, text, html }); return { messageId: 'capté' }; }) };
});

const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const DAY = 86400000;
jest.setTimeout(120000);
let mongo; let app; let sl; let Post; let Owner; let Sitter; let Application; let Conversation; let Message; let Notification; let CandidatesView; let No;
let ownerId; let sitterA; let sitterB;
const T0 = (() => { const d = new Date(); d.setUTCHours(11, 0, 0, 0); return d; })(); // midi à Paris
const at = (days) => new Date(T0.getTime() + days * DAY);
const mkPost = (over = {}) => Post.collection.insertOne({
  ownerId, postType: 'request', status: 'open', hidden: false, body: 'Garde de Rex', serviceTypes: ['pet_sitting'],
  startDate: new Date(Date.now() + 20 * DAY), endDate: new Date(Date.now() + 22 * DAY), location: { city: 'Zone test', lat: -35, lng: -30 },
  createdAt: new Date(), updatedAt: new Date(), ...over,
}).then((r) => r.insertedId);
const mkApp = (postId, sitterId, daysAgo, over = {}) => Application.collection.insertOne({
  postId, ownerId, sitterId, walkerId: null, status: 'pending', archivedAt: null, createdAt: at(-daysAgo), updatedAt: at(-daysAgo), ...over,
});
// Repère à la forme exacte de ce qu'écrit routes/candidatesView2610.js (identifiants en texte, origine décidée par le serveur).
const view = (postId, when, over = {}) => CandidatesView.collection.insertOne({
  postId: String(postId), ownerId: String(ownerId), at: when, channel: 'app', source: 'notification', origin: 'app', appVersion: '23.1.635+675', ...over,
});
const ownerWrites = async (sitterId, when) => {
  const conv = await Conversation.collection.insertOne({ ownerId, sitterId, walkerId: null, createdAt: when, updatedAt: when });
  await Message.collection.insertOne({ conversationId: conv.insertedId, senderRole: 'owner', senderId: ownerId, body: 'Bonjour, oui', type: 'text', deletedAt: null, createdAt: when, updatedAt: when });
};
const inFeed = (postId) => Post.countDocuments({ _id: postId, ...sl.feedFilter() });
const read = (postId) => Post.findById(postId).lean();
/** Joue `during` au moment précis où le passage vient de LIRE le repère d'ouverture (avant son écriture). */
const duringViewRead = async (during, run) => {
  const real = CandidatesView.findOne.bind(CandidatesView);
  const spy = jest.spyOn(CandidatesView, 'findOne').mockImplementationOnce((...a) => {
    const q = real(...a);
    const lean = q.lean.bind(q);
    q.lean = async (...b) => { const found = await lean(...b); const forced = await during(found); return forced === undefined ? found : forced; };
    return q;
  });
  try { return await run(); } finally { spy.mockRestore(); }
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Post = require('../src/models/Post'); Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter');
  Application = require('../src/models/Application'); Conversation = require('../src/models/Conversation'); Message = require('../src/models/Message');
  Notification = require('../src/models/Notification'); CandidatesView = require('../src/models/CandidatesView2610'); No = require('../src/models/StillLookingNo2712');
  sl = require('../src/services/stillLooking2712');
  ownerId = (await Owner.collection.insertOne({ name: 'Alix', firstName: 'Alix', email: 'alix-zoe0101@example.test', appLocale: 'fr', language: 'fr', country: 'FR', status: 'active', verified: true, fcmTokens: [] })).insertedId;
  sitterA = (await Sitter.collection.insertOne({ name: 'Ines', email: 'ines-zoe0101@example.test', status: 'active', verified: true })).insertedId;
  sitterB = (await Sitter.collection.insertOne({ name: 'Lou', email: 'lou-zoe0101@example.test', status: 'active', verified: true })).insertedId;
  app = express();
  app.use(express.json());
  app.use('/posts', require('../src/routes/postRoutes'));
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => {
  await Promise.all([Post.deleteMany({}), Application.deleteMany({}), Conversation.deleteMany({}), Message.deleteMany({}), Notification.deleteMany({}), CandidatesView.deleteMany({}), No.deleteMany({})]);
  MAILS.length = 0; mockPush.mockClear(); delete process.env.STILL_LOOKING_2712; delete process.env.STILL_LOOKING_VIEW_0101;
});

describe('« Non » arrivé entre la lecture de l\'ouverture et l\'écriture', () => {
  const expectNoWins = async (postId, r) => {
    expect(r.viewed).toBe(0);
    expect(r.skipped.raced).toBe(1);
    const p = await read(postId);
    expect(p.status).toBe('closed');
    expect(p.closedReason).toBe('owner_found_2712');
    expect(p.silentAnswer2712).toBe('no'); // jamais réécrit en « viewed »
    expect(await No.countDocuments({ postId })).toBe(1); // la trace durable du « Non » est là
    // Les passages suivants ne la rouvrent pas et ne la touchent plus.
    const r2 = await sl.runOnce({ now: at(0.1) });
    expect(r2.viewed).toBe(0); expect(r2.examined).toBe(0);
    expect((await read(postId)).status).toBe('closed');
  };
  test('« Non, j\'ai trouvé » par le lien de l\'e-mail', async () => {
    const postId = await mkPost({ silentAsked2712At: at(-1) });
    await mkApp(postId, sitterA, 6);
    await view(postId, at(-0.5));
    const r = await duringViewRead(async () => { expect((await sl.applyAnswer(String(postId), String(ownerId), 'no', at(-0.01))).ok).toBe(true); }, () => sl.runOnce({ now: at(0) }));
    await expectNoWins(postId, r);
  });
  test('« Non » par l\'app 676 (vraie route POST /posts/:id/still-looking), demande déjà retirée des listes', async () => {
    const postId = await mkPost({ silentAsked2712At: at(-3), silentMasked2712At: at(-1) });
    await mkApp(postId, sitterA, 8);
    await view(postId, at(-0.5));
    const tok = jwt.sign({ id: String(ownerId), role: 'owner' }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const r = await duringViewRead(async () => {
      const a = await request(app).post(`/posts/${postId}/still-looking`).set('Authorization', `Bearer ${tok}`).send({ answer: 'no' });
      expect(a.status).toBe(200); expect(a.body).toEqual({ ok: true, why: '' });
    }, () => sl.runOnce({ now: at(0) }));
    await expectNoWins(postId, r);
    expect(await inFeed(postId)).toBe(0); // close ET toujours hors des listes : rien n'a été « remis en ligne »
  });
});

test('un message à un candidat arrivé entre la lecture et l\'écriture : la demande reste en ligne, et c\'est « viewed » qui est noté, pas « replied » (seuls « Oui » et « Non » priment)', async () => {
  const postId = await mkPost({ silentAsked2712At: at(-1) });
  await mkApp(postId, sitterA, 6);
  await view(postId, at(-0.5));
  const r = await duringViewRead(async () => { await ownerWrites(sitterA, at(-0.001)); }, () => sl.runOnce({ now: at(0) }));
  expect(r.viewed).toBe(1);
  let p = await read(postId);
  expect(p.silentAnswer2712).toBe('viewed');
  expect(p.silentAsked2712At).toBeNull();
  // Sans conséquence pour la personne : en ligne, aucune question, et le passage suivant ne renote rien (plus de repère).
  const r2 = await sl.runOnce({ now: at(0.03) });
  expect(r2.cleared).toBe(0); expect(r2.asked).toBe(0);
  p = await read(postId);
  expect(p.silentAnswer2712).toBe('viewed');
  expect(await inFeed(postId)).toBe(1);
  // Un nouveau candidat 1 jour plus tard : question 3 jours après LUI (pas 7 jours après l'ouverture).
  await mkApp(postId, sitterB, -1);
  expect((await sl.runOnce({ now: at(3.9) })).asked).toBe(0);
  expect((await sl.runOnce({ now: at(4.1) })).asked).toBe(1);
});

test('deux passages au même instant, 5 fois : chaque demande regardée est notée UNE fois, aucune n\'est masquée, une seule question par demande due, les muettes sont masquées une fois', async () => {
  for (let round = 0; round < 5; round += 1) {
    // eslint-disable-next-line no-await-in-loop
    await Promise.all([Post.deleteMany({}), Application.deleteMany({}), CandidatesView.deleteMany({}), Notification.deleteMany({})]);
    MAILS.length = 0;
    const vueAsked = await mkPost({ silentAsked2712At: at(-1) }); // eslint-disable-line no-await-in-loop
    const vueDue = await mkPost({ silentAsked2712At: at(-2.1) }); // eslint-disable-line no-await-in-loop
    const vueMasked = await mkPost({ silentAsked2712At: at(-5), silentMasked2712At: at(-3) }); // eslint-disable-line no-await-in-loop
    const muette1 = await mkPost({ silentAsked2712At: at(-2.1) }); // eslint-disable-line no-await-in-loop
    const muette2 = await mkPost({ silentAsked2712At: at(-2.2) }); // eslint-disable-line no-await-in-loop
    const aPoser = await mkPost(); // eslint-disable-line no-await-in-loop
    // eslint-disable-next-line no-await-in-loop
    await Promise.all([mkApp(vueAsked, sitterA, 6), mkApp(vueDue, sitterA, 7), mkApp(vueMasked, sitterA, 9), mkApp(muette1, sitterB, 7), mkApp(muette2, sitterB, 7), mkApp(aPoser, sitterB, 4)]);
    // eslint-disable-next-line no-await-in-loop
    await Promise.all([view(vueAsked, at(-0.5)), view(vueDue, at(-1)), view(vueMasked, at(-4))]);
    const [a, b] = await Promise.all([sl.runOnce({ now: at(0) }), sl.runOnce({ now: at(0) })]); // eslint-disable-line no-await-in-loop
    expect(a.viewed + b.viewed).toBe(3);
    expect(a.masked + b.masked).toBe(2);
    expect(a.asked + b.asked).toBe(1);
    expect(MAILS).toHaveLength(1);
    expect(await Notification.countDocuments({ type: sl.TYPE })).toBe(1); // eslint-disable-line no-await-in-loop
    for (const id of [vueAsked, vueDue, vueMasked]) {
      const p = await read(id); // eslint-disable-line no-await-in-loop
      expect(p.silentAnswer2712).toBe('viewed'); expect(p.silentAsked2712At).toBeNull(); expect(p.silentMasked2712At).toBeNull();
      expect(await inFeed(id)).toBe(1); // eslint-disable-line no-await-in-loop
    }
    for (const id of [muette1, muette2]) {
      const p = await read(id); // eslint-disable-line no-await-in-loop
      expect(p.silentMasked2712At).toBeTruthy(); expect(p.silentAnswer2712 || '').toBe('');
    }
    expect((await read(aPoser)).silentAsked2712At).toBeTruthy(); // eslint-disable-line no-await-in-loop
  }
});

test('un passage qui a lu AVANT l\'ouverture masque-t-il APRÈS qu\'un autre passage a noté l\'ouverture ? Non : la demande reste en ligne', async () => {
  const postId = await mkPost({ silentAsked2712At: at(-2.1) }); // 48 h passées : ce passage veut masquer
  await mkApp(postId, sitterA, 7);
  // Passage X : il lit « aucune ouverture ». Juste après, la personne ouvre ses candidats et un passage Y complet la note.
  const r = await duringViewRead(async (found) => {
    expect(found).toBeNull();
    await view(postId, at(-0.001));
    const y = await sl.runOnce({ now: at(0) });
    expect(y.viewed).toBe(1);
    return null; // X garde ce qu'il avait lu : rien
  }, () => sl.runOnce({ now: at(0) }));
  expect(r.masked).toBe(0); // l'écriture du masque est conditionnée à la question encore posée
  const p = await read(postId);
  expect(p.silentMasked2712At).toBeNull(); expect(p.silentAnswer2712).toBe('viewed');
  expect(await inFeed(postId)).toBe(1);
});

test('ouverture faite PENDANT le passage, juste après sa lecture : masquée à ce passage, remise en ligne au suivant (30 min au plus hors des listes)', async () => {
  const postId = await mkPost({ silentAsked2712At: at(-2.1) });
  await mkApp(postId, sitterA, 7);
  const r = await duringViewRead(async (found) => { expect(found).toBeNull(); await view(postId, at(-0.0001)); return null; }, () => sl.runOnce({ now: at(0) }));
  expect(r.masked).toBe(1);
  expect(await inFeed(postId)).toBe(0);
  const r2 = await sl.runOnce({ now: at(0.021) }); // 30 min plus tard
  expect(r2.viewed).toBe(1);
  expect(await inFeed(postId)).toBe(1);
  expect(MAILS).toHaveLength(0);
});

test('après « viewed », les boutons de l\'e-mail et de l\'app marchent toujours : « Oui » redate la réponse, « Non » ferme', async () => {
  const oui = await mkPost({ silentAsked2712At: at(-1) });
  const non = await mkPost({ silentAsked2712At: at(-1) });
  await mkApp(oui, sitterA, 6); await mkApp(non, sitterB, 6);
  await view(oui, at(-0.5)); await view(non, at(-0.5));
  expect((await sl.runOnce({ now: at(0) })).viewed).toBe(2);
  expect(await sl.applyAnswer(String(oui), String(ownerId), 'yes', at(0.1))).toEqual({ ok: true });
  let p = await read(oui);
  expect(p.silentAnswer2712).toBe('yes'); expect(new Date(p.silentAnswer2712At).getTime()).toBe(at(0.1).getTime());
  const tok = jwt.sign({ id: String(ownerId), role: 'owner' }, process.env.JWT_SECRET, { expiresIn: '1h' });
  const a = await request(app).post(`/posts/${non}/still-looking`).set('Authorization', `Bearer ${tok}`).send({ answer: 'no' });
  expect(a.body).toEqual({ ok: true, why: '' });
  p = await read(non);
  expect(p.status).toBe('closed'); expect(p.silentAnswer2712).toBe('no');
  // 7 jours après le « Oui » (et non après l'ouverture) : la question repart. at(7) = midi à Paris, 7,5 jours après
  // l'ouverture (délai de l'ouverture dépassé) mais 6,9 jours après le « Oui » : pas encore.
  expect((await sl.runOnce({ now: at(7) })).asked).toBe(0);
  expect((await sl.runOnce({ now: at(7.2) })).asked).toBe(1);
  expect((await read(oui)).silentAsked2712At).toBeTruthy();
});
