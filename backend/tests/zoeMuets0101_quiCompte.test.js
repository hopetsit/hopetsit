// ZOE (01/01/2027) — contrôle INDÉPENDANT de « revenir regarder ses candidats après la question vaut Oui ».
// Sujet de ce fichier : QUI COMPTE. Tout passe par la VRAIE route qui écrit le repère (POST /owner-signals/candidates-view,
// routes/candidatesView2610.js) et le VRAI contrôle de connexion (jetons signés, comptes créés par les vrais modèles).
// VRAIE base Mongo en mémoire, zone fictive, aucun réseau.
// (Reproductions des défauts : D1, fusion de deux ouvertures à moins de 2 minutes → zoeMuets0101_fusion2min.test.js ;
//  D2, profil jamais confirmé au même e-mail → zoeMuets0101_profilNonConfirme.test.js.)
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

describe('ne compte PAS (vraie route)', () => {
  test.each([
    ['la candidate elle-même (gardienne)', 'ines', 'sitter', APP],
    ['un promeneur', 'promeneur', 'walker', APP],
    ['un autre propriétaire', 'autre', 'owner', WEB],
  ])('%s ouvre l\'adresse avec l\'identifiant de la demande : aucun repère, masquage normal', async (_n, key, role, headers) => {
    const postId = await mkPost(who.alix, { silentAsked2712At: hier() });
    await mkApp(postId, who.alix, who.ines, 6);
    expect((await open(who[key], role, headers, { postId: String(postId) })).status).toBe(204);
    expect(await CandidatesView.countDocuments({})).toBe(0);
    expect((await sl.runOnce({ now: soon() })).viewed).toBe(0);
    expect((await sl.runOnce({ now: new Date(Date.now() + 1.1 * DAY) })).masked).toBe(1);
  });

  test.each([
    ['navigateur sans tête (nos bancs)', { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36', 'x-app-version': 'web' }],
    ['curl', { 'user-agent': 'curl/8.7.1' }],
    ['node', { 'user-agent': 'node' }],
    ['script qui s\'annonce (X-HPS-Script) avec un vrai navigateur', { ...WEB, 'x-hps-script': 'zoe' }],
    ['robot d\'indexation', { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' }],
  ])('le jeton du propriétaire utilisé par : %s → repère « script », jamais compté', async (_n, headers) => {
    const postId = await mkPost(who.alix, { silentAsked2712At: hier() });
    await mkApp(postId, who.alix, who.ines, 6);
    expect((await open(who.alix, 'owner', headers, { postId: String(postId) })).status).toBe(204);
    expect((await CandidatesView.find({}).lean()).map((d) => d.origin)).toEqual(['script']);
    expect((await sl.runOnce({ now: soon() })).viewed).toBe(0);
    expect((await sl.runOnce({ now: new Date(Date.now() + 1.1 * DAY) })).masked).toBe(1);
    expect(await inFeed(postId)).toBe(0);
  });

  test('ouverture des candidats d\'une AUTRE demande de la même personne (par son identifiant de candidature) : seule celle-là est touchée', async () => {
    const vue = await mkPost(who.alix, { silentAsked2712At: hier() });
    const pasVue = await mkPost(who.alix, { silentAsked2712At: hier() });
    const appVue = await mkApp(vue, who.alix, who.ines, 6);
    await mkApp(pasVue, who.alix, who.ines, 6);
    // Page /application/<id> du site : le repère part avec l'identifiant de la CANDIDATURE.
    expect((await open(who.alix, 'owner', WEB, { applicationId: String(appVue), source: 'email' })).status).toBe(204);
    const r = await sl.runOnce({ now: soon() });
    expect(r.viewed).toBe(1);
    expect((await read(vue)).silentAnswer2712).toBe('viewed');
    expect((await read(pasVue)).silentAsked2712At).toBeTruthy();
    expect((await sl.runOnce({ now: new Date(Date.now() + 1.1 * DAY) })).masked).toBe(1);
    expect(await inFeed(vue)).toBe(1); expect(await inFeed(pasVue)).toBe(0);
  });

  test.each([['de l\'équipe (isStaff)', 'equipe'], ['de test (+test)', 'essai']])('compte %s : la question n\'est jamais posée, donc son ouverture ne change rien', async (_n, key) => {
    const postId = await mkPost(who[key]);
    await mkApp(postId, who[key], who.ines, 6);
    const now = new Date(); now.setUTCHours(11, 0, 0, 0);
    const r = await sl.runOnce({ now });
    expect(r.asked).toBe(0); expect(r.skipped.internal).toBe(1);
    expect((await open(who[key], 'owner', APP, { postId: String(postId) })).status).toBe(204);
    const r2 = await sl.runOnce({ now: new Date(now.getTime() + 3 * DAY) });
    expect(r2.viewed).toBe(0); expect(r2.masked).toBe(0); expect(r2.asked).toBe(0);
    const p = await read(postId);
    expect(p.silentAsked2712At || null).toBeNull(); expect(p.silentAnswer2712 || '').toBe('');
    expect(MAILS).toHaveLength(0);
  });
});

describe('COMPTE (vraie route) — à connaître', () => {
  test('la même personne connectée sous son profil GARDIENNE (même e-mail) : le repère est créé au nom du profil propriétaire, et il compte', async () => {
    const postId = await mkPost(who.alix, { silentAsked2712At: hier() });
    await mkApp(postId, who.alix, who.ines, 6);
    expect((await open(who.alixGardienne, 'sitter', WEB, { postId: String(postId) })).status).toBe(204);
    const docs = await CandidatesView.find({}).lean();
    expect(docs).toHaveLength(1);
    expect(docs[0].ownerId).toBe(String(who.alix)); // rangé sous le propriétaire de la demande, pas sous le profil connecté
    expect((await sl.runOnce({ now: soon() })).viewed).toBe(1);
    expect((await read(postId)).silentAnswer2712).toBe('viewed');
  });

  test('deux ouvertures à plus de 2 minutes : c\'est la DERNIÈRE qui date la réponse (les 7 jours partent d\'elle)', async () => {
    const postId = await mkPost(who.alix, { silentAsked2712At: hier() });
    await mkApp(postId, who.alix, who.ines, 6);
    const first = new Date(Date.now() - 7 * MIN);
    await CandidatesView.collection.insertOne({ postId: String(postId), ownerId: String(who.alix), at: first, channel: 'app', source: 'notification', origin: 'app', appVersion: '23.1.635+675' });
    expect((await open(who.alix, 'owner', APP, { postId: String(postId), source: 'notification' })).status).toBe(204);
    const docs = await CandidatesView.find({}).sort({ at: 1 }).lean();
    expect(docs).toHaveLength(2);
    expect((await sl.runOnce({ now: soon() })).viewed).toBe(1);
    expect(new Date((await read(postId)).silentAnswer2712At).getTime()).toBe(new Date(docs[1].at).getTime());
  });
});
