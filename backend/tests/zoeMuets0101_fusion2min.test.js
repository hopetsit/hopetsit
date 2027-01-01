// ZOE (01/01/2027) — contrôle INDÉPENDANT de « revenir regarder ses candidats après la question vaut Oui ».
// Sujet de ce fichier : DÉFAUT D1 — la route qui note l'ouverture (routes/candidatesView2610.js) FUSIONNE deux ouvertures à
// moins de 2 minutes ; une réouverture faite juste APRÈS la question peut donc ne laisser aucun repère postérieur à la question.
// ROUGE sur le commit 1d496f22 + le fichier de BOB = le défaut reproduit. VERT avec la correction proposée
// (zoe_correctif_D1_route.patch : la fusion ne traverse jamais la question). Vraie route, vrai contrôle de connexion,
// vraie base Mongo en mémoire, aucun réseau.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] }) }) }));
jest.mock('../src/sockets/emitter', () => ({ emitToUser: jest.fn(), isUserOnline: () => false }));
const MAILS = [];
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async (to, subject) => { MAILS.push({ to, subject }); return { messageId: 'capté' }; }) };
});

const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const DAY = 86400000; const MIN = 60000;
jest.setTimeout(120000);
let mongo; let app; let sl; let Post; let Owner; let Sitter; let Walker; let Application; let CandidatesView; let Notification;
const who = {};
const PASS = 'MotDePasseZoe0101!';
const mkPost = (ownerId, over = {}) => Post.collection.insertOne({
  ownerId, postType: 'request', status: 'open', hidden: false, body: 'Garde de Rex', serviceTypes: ['pet_sitting'],
  startDate: new Date(Date.now() + 20 * DAY), endDate: new Date(Date.now() + 22 * DAY), location: { city: 'Zone test', lat: -35, lng: -30 },
  createdAt: new Date(), updatedAt: new Date(), ...over,
}).then((r) => r.insertedId);
const mkApp = (postId, ownerId, sitterId, daysAgo) => Application.collection.insertOne({
  postId, ownerId, sitterId, walkerId: null, status: 'pending', archivedAt: null, createdAt: new Date(Date.now() - daysAgo * DAY), updatedAt: new Date(Date.now() - daysAgo * DAY),
}).then((r) => r.insertedId);
const tok = (id, role) => jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' });
const APP = { 'user-agent': 'Dart/3.5 (dart:io)', 'x-app-version': '23.1.635+675', 'x-app-platform': 'ios' };
const WEB = { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', 'x-app-version': 'web' };
const open = (id, role, headers, body) => request(app).post('/owner-signals/candidates-view').set({ Authorization: `Bearer ${tok(id, role)}`, ...headers }).send(body);
const inFeed = (postId) => Post.countDocuments({ _id: postId, ...sl.feedFilter() });
const read = (postId) => Post.findById(postId).lean();
const soon = () => new Date(Date.now() + 2000); // le passage qui suit l'ouverture
const hier = () => new Date(Date.now() - DAY); // question posée hier : toute ouverture faite « maintenant » lui est postérieure

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Post = require('../src/models/Post'); Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  Application = require('../src/models/Application'); CandidatesView = require('../src/models/CandidatesView2610'); Notification = require('../src/models/Notification');
  sl = require('../src/services/stillLooking2712');
  const base = { password: PASS, city: 'Zone test', verified: true, acceptedTerms: true, appLocale: 'fr', country: 'FR' };
  // Comptes créés par les VRAIS modèles (adresse rangée comme en production).
  who.alix = (await Owner.create({ ...base, name: 'Alix', email: 'alix.zoe0101@example.org' }))._id;
  who.alixGardienne = (await Sitter.create({ ...base, name: 'Alix', email: 'alix.zoe0101@example.org' }))._id; // MÊME personne, autre profil
  who.autre = (await Owner.create({ ...base, name: 'Autre', email: 'autre.zoe0101@example.org' }))._id;
  who.ines = (await Sitter.create({ ...base, name: 'Ines', email: 'ines.zoe0101@example.org' }))._id; // une candidate
  who.promeneur = (await Walker.create({ ...base, name: 'Paul', email: 'paul.zoe0101@example.org' }))._id;
  who.equipe = (await Owner.create({ ...base, name: 'Equipe', email: 'equipe.zoe0101@example.org', isStaff: true }))._id;
  who.essai = (await Owner.create({ ...base, name: 'Essai', email: 'essai+testzoe0101@example.org' }))._id; // compte de test (+test)
  app = express();
  app.use(express.json());
  app.use('/owner-signals', require('../src/routes/candidatesView2610'));
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => {
  await Promise.all([Post.deleteMany({}), Application.deleteMany({}), CandidatesView.deleteMany({}), Notification.deleteMany({})]);
  MAILS.length = 0; delete process.env.STILL_LOOKING_2712; delete process.env.STILL_LOOKING_VIEW_0101;
});

describe('DÉFAUT — une ouverture faite APRÈS la question peut ne laisser AUCUN repère', () => {
  // La route fusionne deux ouvertures de la même demande à moins de 2 minutes (même origine) : elle ne crée pas de
  // 2e repère et ne redate pas le 1er. Si la 1re ouverture précède la question de quelques secondes et que la 2e la
  // suit (la personne regardait ses candidats quand la notification « Tu cherches toujours ? » est arrivée, elle la
  // touche et rouvre ses candidats), le seul repère gardé est daté d'AVANT la question : la règle du 01/01 ne la voit pas.
  test('ouverture 60 s avant la question, question, réouverture 30 s après la question : elle a regardé APRÈS la question, la demande doit rester en ligne', async () => {
    const postId = await mkPost(who.alix);
    await mkApp(postId, who.alix, who.ines, 6);
    const now = Date.now();
    // 1) elle regarde ses candidats dans l'app (repère à la forme exacte de la route), 60 s avant la question.
    await CandidatesView.collection.insertOne({ postId: String(postId), ownerId: String(who.alix), at: new Date(now - 60000), channel: 'app', source: 'direct', origin: 'app', appVersion: '23.1.635+675' });
    // 2) le passage pose la question 30 s plus tard.
    await Post.updateOne({ _id: postId }, { $set: { silentAsked2712At: new Date(now - 30000) } });
    // 3) la notification arrive, elle rouvre ses candidats (vraie route, maintenant : 30 s APRÈS la question).
    expect((await open(who.alix, 'owner', APP, { postId: String(postId), source: 'notification' })).status).toBe(204);
    // Ce que la règle devrait voir : une ouverture postérieure à la question.
    const after = await CandidatesView.countDocuments({ postId: String(postId), at: { $gt: new Date(now - 30000) } });
    const r = await sl.runOnce({ now: soon() });
    const r48 = await sl.runOnce({ now: new Date(now + 2.1 * DAY) });
    expect({ reperesApresLaQuestion: after, viewed: r.viewed, masqueeA48h: r48.masked, dansLesListes: await inFeed(postId) })
      .toEqual({ reperesApresLaQuestion: 1, viewed: 1, masqueeA48h: 0, dansLesListes: 1 });
  });

  test('garde-fou : sans question entre les deux, deux ouvertures à moins de 2 minutes restent UNE seule (la fusion d\'origine tient)', async () => {
    const postId = await mkPost(who.alix);
    await mkApp(postId, who.alix, who.ines, 1);
    expect((await open(who.alix, 'owner', APP, { postId: String(postId) })).status).toBe(204);
    expect((await open(who.alix, 'owner', APP, { postId: String(postId), source: 'notification' })).status).toBe(204);
    const docs = await CandidatesView.find({ postId: String(postId) }).lean();
    expect(docs).toHaveLength(1);
    expect(docs[0].source).toBe('notification'); // la provenance la plus parlante est gardée
  });

  test('garde-fou : deux ouvertures APRÈS la question, à moins de 2 minutes : une seule aussi, et elle compte', async () => {
    const postId = await mkPost(who.alix, { silentAsked2712At: hier() });
    await mkApp(postId, who.alix, who.ines, 6);
    expect((await open(who.alix, 'owner', WEB, { postId: String(postId) })).status).toBe(204);
    expect((await open(who.alix, 'owner', WEB, { postId: String(postId) })).status).toBe(204);
    expect(await CandidatesView.countDocuments({ postId: String(postId) })).toBe(1);
    expect((await sl.runOnce({ now: soon() })).viewed).toBe(1);
  });
});
