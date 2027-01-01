// 01/01/2027 (BOB, « Oui, après le 676 » de Daniel) — propriétaires muets : REVENIR REGARDER SES CANDIDATS APRÈS LA QUESTION
// « Tu cherches toujours ? » VAUT « OUI ». Mesure du jour : 17 questions, 0 réponse par les boutons, 2 propriétaires revenues
// regarder leurs candidats — et leur demande sortait quand même des listes des gardiens.
// VRAIE base Mongo en mémoire, zone fictive (lat −35 / lng −30), aucun réseau, aucun e-mail réel. La vraie route qui note
// l'ouverture (`POST /owner-signals/candidates-view`) et le vrai contrôle de connexion sont joués dans le dernier bloc.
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
let mongo; let app; let sl; let Post; let Owner; let Sitter; let Application; let Conversation; let Message; let Notification; let CandidatesView;
let ownerId; let otherOwnerId; let sitterA; let sitterB;
// T0 = aujourd'hui à midi (11 h UTC : il fait jour à Paris, été comme hiver). `at(j)` = T0 + j jours, à la minute près.
const T0 = (() => { const d = new Date(); d.setUTCHours(11, 0, 0, 0); return d; })();
const at = (days) => new Date(T0.getTime() + days * DAY);
const mkPost = (over = {}) => Post.collection.insertOne({
  ownerId, postType: 'request', status: 'open', hidden: false, body: 'Garde de Rex', serviceTypes: ['pet_sitting'],
  startDate: new Date(Date.now() + 20 * DAY), endDate: new Date(Date.now() + 22 * DAY), location: { city: 'Zone test', lat: -35, lng: -30 },
  createdAt: new Date(), updatedAt: new Date(), ...over,
}).then((r) => r.insertedId);
const mkApp = (postId, sitterId, daysAgo, over = {}) => Application.collection.insertOne({
  postId, ownerId, sitterId, walkerId: null, status: 'pending', archivedAt: null,
  createdAt: at(-daysAgo), updatedAt: at(-daysAgo), ...over,
});
// Un repère « a ouvert ses candidats », à la FORME exacte de ce qu'écrit la route (routes/candidatesView2610.js) :
// identifiants en texte, canal et origine décidés par le serveur, provenance, version de l'app.
const view = (postId, when, over = {}) => CandidatesView.collection.insertOne({
  postId: String(postId), ownerId: String(ownerId), at: when, channel: 'app', source: 'notification', origin: 'app', appVersion: '23.1.635+675', ...over,
});
const ownerWrites = async (sitterId, when) => {
  const conv = await Conversation.collection.insertOne({ ownerId, sitterId, walkerId: null, createdAt: when, updatedAt: when });
  await Message.collection.insertOne({ conversationId: conv.insertedId, senderRole: 'owner', senderId: ownerId, body: 'Bonjour, oui', type: 'text', deletedAt: null, createdAt: when, updatedAt: when });
};
const inFeed = (postId) => Post.countDocuments({ _id: postId, ...sl.feedFilter() });
const read = (postId) => Post.findById(postId).lean();

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Post = require('../src/models/Post'); Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter');
  Application = require('../src/models/Application'); Conversation = require('../src/models/Conversation'); Message = require('../src/models/Message');
  Notification = require('../src/models/Notification'); CandidatesView = require('../src/models/CandidatesView2610');
  sl = require('../src/services/stillLooking2712');
  ownerId = (await Owner.collection.insertOne({ name: 'Camille', firstName: 'Camille', email: 'camille-vue0101@example.test', appLocale: 'fr', language: 'fr', country: 'FR', status: 'active', verified: true, fcmTokens: [] })).insertedId;
  otherOwnerId = (await Owner.collection.insertOne({ name: 'Autre', firstName: 'Autre', email: 'autre-vue0101@example.test', appLocale: 'fr', language: 'fr', country: 'FR', status: 'active', verified: true, fcmTokens: [] })).insertedId;
  sitterA = (await Sitter.collection.insertOne({ name: 'Ines', email: 'ines-vue0101@example.test', status: 'active', verified: true })).insertedId;
  sitterB = (await Sitter.collection.insertOne({ name: 'Lou', email: 'lou-vue0101@example.test', status: 'active', verified: true })).insertedId;
  app = express();
  app.use(express.json());
  app.use('/owner-signals', require('../src/routes/candidatesView2610'));
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => {
  await Promise.all([Post.deleteMany({}), Application.deleteMany({}), Conversation.deleteMany({}), Message.deleteMany({}), Notification.deleteMany({}), CandidatesView.deleteMany({})]);
  MAILS.length = 0; mockPush.mockClear(); delete process.env.STILL_LOOKING_2712; delete process.env.STILL_LOOKING_VIEW_0101;
});

describe('décision (pure)', () => {
  const app1 = (daysAgo, over = {}) => ({ status: 'pending', createdAt: at(-daysAgo), updatedAt: at(-daysAgo), ...over });
  test('« candidats regardés » pèse comme « Oui » : même question 7 jours plus tard, pas avant', () => {
    const viewed = (d) => ({ silentAnswer2712: 'viewed', silentAnswer2712At: at(-d) });
    expect(sl.decide(viewed(3), [app1(12)], null, T0).state).toBe('wait');
    expect(sl.decide(viewed(6.9), [app1(12)], null, T0).state).toBe('wait');
    expect(sl.decide(viewed(7.1), [app1(12)], null, T0).state).toBe('ask');
  });
  test('une autre valeur de réponse (« replied », « booked », vide) ne donne toujours pas ce délai', () => {
    for (const a of ['replied', 'booked', 'no', '', 'cleared']) {
      expect(sl.decide({ silentAnswer2712: a, silentAnswer2712At: at(-3) }, [app1(12)], null, T0).state).toBe('ask');
    }
  });
});

test('parcours : question → le propriétaire revient regarder ses candidats → question retirée, JAMAIS masquée à 48 h, aucun message de plus, même question 7 jours après', async () => {
  const postId = await mkPost();
  await mkApp(postId, sitterA, 5);
  await mkApp(postId, sitterB, 4);
  expect((await sl.runOnce({ now: at(0) })).asked).toBe(1);
  expect(MAILS).toHaveLength(1);
  const asked = (await read(postId)).silentAsked2712At;
  expect(asked).toBeTruthy();
  // 1 h 12 puis 2 h 24 après la question, elle ouvre la page de ses candidats dans l'app (notification) : deux repères,
  // c'est le DERNIER qui date la réponse (les 7 jours partent de lui).
  await view(postId, at(0.05));
  await view(postId, at(0.1));
  const r = await sl.runOnce({ now: at(0.2) });
  let p = await read(postId);
  expect(p.silentAsked2712At).toBeNull(); // la question est retirée
  expect(p.silentMasked2712At).toBeNull();
  expect(p.silentAnswer2712).toBe('viewed');
  expect(new Date(p.silentAnswer2712At).getTime()).toBe(at(0.1).getTime()); // daté de l'ouverture, pas du passage
  expect(p.status).toBe('open');
  expect(await inFeed(postId)).toBe(1);
  expect(r.masked).toBe(0);
  expect(r.viewed).toBe(1);
  // 48 h après la question, puis 5 jours après : toujours dans les listes, rien d'envoyé, rien de compté deux fois.
  for (const d of [2.2, 5]) {
    const rr = await sl.runOnce({ now: at(d) }); // eslint-disable-line no-await-in-loop
    expect(await inFeed(postId)).toBe(1); // eslint-disable-line no-await-in-loop
    expect(rr.masked).toBe(0); expect(rr.asked).toBe(0); expect(rr.viewed).toBe(0);
  }
  expect(MAILS).toHaveLength(1);
  expect(await Notification.countDocuments({ recipientId: ownerId, type: sl.TYPE })).toBe(1);
  // Elle n'a toujours répondu à personne : 7 jours après son ouverture (pas avant), la même question repart.
  expect((await sl.runOnce({ now: at(6.9) })).asked).toBe(0);
  expect((await sl.runOnce({ now: at(7.15) })).asked).toBe(1);
  expect(MAILS).toHaveLength(2);
  // … et sans nouvelle ouverture cette fois, la règle d'origine tient : masquée 48 h plus tard.
  p = await read(postId);
  expect(p.silentAsked2712At).toBeTruthy();
  expect((await sl.runOnce({ now: at(9.2) })).masked).toBe(1);
  expect(await inFeed(postId)).toBe(0);
}, 30000);

test('demande DÉJÀ retirée des listes : une ouverture postérieure à la question (avant ou après le masquage) la remet en ligne', async () => {
  const avant = await mkPost({ silentAsked2712At: at(-5), silentMasked2712At: at(-3) });
  const apres = await mkPost({ silentAsked2712At: at(-5), silentMasked2712At: at(-3) });
  await mkApp(avant, sitterA, 9); await mkApp(apres, sitterB, 9);
  await view(avant, at(-4)); // après la question, AVANT le masquage (cas réel relevé le 01/01 : vue le 29/12, masquée le 30/12)
  await view(apres, at(-1), { channel: 'web', origin: 'web', source: 'email', appVersion: 'web' }); // après le masquage, par le site
  expect(await inFeed(avant)).toBe(0); expect(await inFeed(apres)).toBe(0);
  const r = await sl.runOnce({ now: at(0) });
  for (const [id, when] of [[avant, at(-4)], [apres, at(-1)]]) {
    expect(await inFeed(id)).toBe(1); // eslint-disable-line no-await-in-loop
    const p = await read(id); // eslint-disable-line no-await-in-loop
    expect(p.silentMasked2712At).toBeNull(); expect(p.silentAsked2712At).toBeNull();
    expect(p.silentAnswer2712).toBe('viewed');
    expect(new Date(p.silentAnswer2712At).getTime()).toBe(when.getTime());
  }
  expect(r.viewed).toBe(2);
  expect(MAILS).toHaveLength(0); // aucune question relancée dans la foulée, aucun message
  expect((await sl.runOnce({ now: at(0.02) })).asked).toBe(0);
}, 30000);

test('ne compte PAS : ouverture d\'avant la question, script ou origine inconnue, autre demande, autre propriétaire → masquage normal à 48 h', async () => {
  const postId = await mkPost({ silentAsked2712At: at(-1) });
  const autre = await mkPost({ silentAsked2712At: at(-1) });
  await mkApp(postId, sitterA, 6); await mkApp(autre, sitterB, 6);
  await view(postId, at(-1.5)); // vraie ouverture, mais AVANT la question
  await view(postId, at(-1)); // à l'instant exact de la question : pas « après »
  await view(postId, at(-0.5), { origin: 'script', channel: '' }); // nos scripts, un banc sans tête
  await view(postId, at(-0.5), { origin: '', channel: '' }); // origine non classée
  await view(postId, at(-0.4), { ownerId: String(otherOwnerId) }); // repère d'une autre personne
  const ailleurs = await mkPost(); // une AUTRE demande du même propriétaire, sans question
  await view(ailleurs, at(-0.3));
  const r = await sl.runOnce({ now: at(0) });
  expect(r.viewed || 0).toBe(0);
  expect(r.skipped.asked).toBe(2);
  expect((await read(postId)).silentAsked2712At).toBeTruthy();
  const r2 = await sl.runOnce({ now: at(1.1) });
  expect(r2.viewed || 0).toBe(0);
  expect(r2.masked).toBe(2);
  expect(await inFeed(postId)).toBe(0);
  expect((await read(postId)).silentAnswer2712 || '').toBe('');
}, 30000);

test('les 48 h sont passées mais le passage n\'a pas encore masqué : l\'ouverture faite entre-temps est lue AVANT le masquage', async () => {
  const vue = await mkPost({ silentAsked2712At: at(-2.1) });
  const muette = await mkPost({ silentAsked2712At: at(-2.1) });
  await mkApp(vue, sitterA, 7); await mkApp(muette, sitterB, 7);
  await view(vue, at(-1), { channel: 'web', origin: 'web', source: 'direct', appVersion: 'web' });
  const r = await sl.runOnce({ now: at(0) });
  expect(await inFeed(vue)).toBe(1);
  expect(await inFeed(muette)).toBe(0); // celle qui n'a rien regardé suit la règle d'origine
  expect((await read(vue)).silentAnswer2712).toBe('viewed');
  expect((await read(muette)).silentMasked2712At).toBeTruthy();
  expect(r.masked).toBe(1);
  expect(r.viewed).toBe(1);
}, 30000);

test('passage à blanc (celui que lit l\'admin) : compte, ne change rien ; compteurs de l\'admin', async () => {
  const postId = await mkPost({ silentAsked2712At: at(-1) });
  await mkApp(postId, sitterA, 6);
  await view(postId, at(-0.5));
  const dry = await sl.runOnce({ now: at(0), dryRun: true });
  expect(dry.wouldView).toBe(1); expect(dry.viewed).toBe(0); expect(dry.wouldMask).toBe(0);
  let p = await read(postId);
  expect(p.silentAsked2712At).toBeTruthy(); expect(p.silentAnswer2712 || '').toBe('');
  const s0 = await sl.stats();
  expect(s0.viewEnabled).toBe(true);
  expect(s0.answers).toEqual({ yes: 0, replied: 0, no: 0, viewed: 0 });
  expect((await read(postId)).silentAsked2712At).toBeTruthy(); // lire les compteurs ne change rien non plus
  expect((await sl.runOnce({ now: at(0) })).viewed).toBe(1);
  p = await read(postId);
  expect(p.silentAnswer2712).toBe('viewed');
  const s1 = await sl.stats();
  expect(s1.answers).toEqual({ yes: 0, replied: 0, no: 0, viewed: 1 });
  expect(s1.waitingAnswer).toBe(0); expect(s1.masked).toBe(0);
}, 30000);

test('coupe-circuit STILL_LOOKING_VIEW_0101=off : l\'ouverture ne compte plus, la règle d\'origine tient ; une réponse déjà notée garde ses 7 jours', async () => {
  const postId = await mkPost({ silentAsked2712At: at(-1) });
  await mkApp(postId, sitterA, 6);
  await view(postId, at(-0.5));
  process.env.STILL_LOOKING_VIEW_0101 = 'off';
  expect(sl.viewEnabled()).toBe(false); expect(sl.enabled()).toBe(true);
  expect((await sl.stats()).viewEnabled).toBe(false);
  const r = await sl.runOnce({ now: at(0) });
  expect(r.viewed).toBe(0); expect(r.skipped.asked).toBe(1);
  expect((await sl.runOnce({ now: at(0), dryRun: true })).wouldView).toBe(0);
  expect((await sl.runOnce({ now: at(1.1) })).masked).toBe(1);
  expect(await inFeed(postId)).toBe(0);
  // Rallumé : la même ouverture, toujours postérieure à la question, remet la demande en ligne.
  delete process.env.STILL_LOOKING_VIEW_0101;
  expect((await sl.runOnce({ now: at(1.2) })).viewed).toBe(1);
  expect(await inFeed(postId)).toBe(1);
  // Recoupé : la réponse déjà notée reste une réponse (pas de nouvelle question avant ses 7 jours).
  process.env.STILL_LOOKING_VIEW_0101 = 'off';
  expect((await sl.runOnce({ now: at(2) })).asked).toBe(0);
  // Coupe-circuit général : tout s'arrête, comme avant.
  process.env.STILL_LOOKING_2712 = 'off';
  expect(sl.viewEnabled()).toBe(false);
  expect((await sl.runOnce({ now: at(2) })).off).toBe(true);
}, 30000);

test('priorités : une vraie réponse à un candidat reste « replied » ; demande close par « Non », réservée ou passée : jamais touchée', async () => {
  // 1) elle a regardé PUIS écrit à un candidat : c'est la vraie réponse qui est notée.
  const repondu = await mkPost({ silentAsked2712At: at(-1) });
  await mkApp(repondu, sitterA, 6);
  await view(repondu, at(-0.6));
  await ownerWrites(sitterA, at(-0.5));
  // 2) close par « Non, j'ai trouvé » après la question, avec une ouverture entre les deux.
  const close = await mkPost({ silentAsked2712At: at(-1) });
  await mkApp(close, sitterB, 6);
  await view(close, at(-0.8));
  expect((await sl.applyAnswer(String(close), String(ownerId), 'no', at(-0.7))).ok).toBe(true);
  // 3) réservée, 4) passée : hors de la règle.
  const reservee = await mkPost({ silentAsked2712At: at(-1), silentMasked2712At: at(-0.1), reservedBy: { bookingId: new mongoose.Types.ObjectId() } });
  const passee = await mkPost({ silentAsked2712At: at(-1), silentMasked2712At: at(-0.1), startDate: new Date(Date.now() - 5 * DAY), endDate: new Date(Date.now() - 3 * DAY) });
  await view(reservee, at(-0.5)); await view(passee, at(-0.5));
  const r = await sl.runOnce({ now: at(0) });
  expect(r.viewed || 0).toBe(0);
  expect(r.cleared).toBe(1);
  expect((await read(repondu)).silentAnswer2712).toBe('replied');
  const c = await read(close);
  expect(c.status).toBe('closed'); expect(c.silentAnswer2712).toBe('no'); expect(c.closedReason).toBe('owner_found_2712');
  for (const id of [reservee, passee]) {
    const p = await read(id); // eslint-disable-line no-await-in-loop
    expect(p.silentMasked2712At).toBeTruthy(); expect(p.silentAnswer2712 || '').toBe('');
  }
}, 30000);

test('un « Oui » (ou un « Non ») arrivé entre la lecture et l\'écriture prime : rien n\'est écrasé', async () => {
  const postId = await mkPost({ silentAsked2712At: at(-1) });
  await mkApp(postId, sitterA, 6);
  await view(postId, at(-0.5));
  // Au moment précis où le passage lit l'ouverture, la personne touche « Oui » dans l'e-mail.
  const real = CandidatesView.findOne.bind(CandidatesView);
  const spy = jest.spyOn(CandidatesView, 'findOne').mockImplementationOnce((...a) => {
    const q = real(...a);
    const lean = q.lean.bind(q);
    q.lean = async (...b) => { await sl.applyAnswer(String(postId), String(ownerId), 'yes', at(-0.01)); return lean(...b); };
    return q;
  });
  let r;
  try { r = await sl.runOnce({ now: at(0) }); } finally { spy.mockRestore(); }
  expect(r.viewed).toBe(0);
  expect(r.skipped.raced).toBe(1);
  const p = await read(postId);
  expect(p.silentAnswer2712).toBe('yes');
  expect(new Date(p.silentAnswer2712At).getTime()).toBe(at(-0.01).getTime());
  expect(p.silentAsked2712At).toBeNull();
}, 30000);

describe('avec la VRAIE route qui note l\'ouverture et le vrai contrôle de connexion', () => {
  const tok = (id) => jwt.sign({ id: String(id), role: 'owner' }, process.env.JWT_SECRET);
  const APP = { 'user-agent': 'Dart/3.5 (dart:io)', 'x-app-version': '23.1.635+675', 'x-app-platform': 'ios' };
  const WEB = { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1', 'x-app-version': 'web' };
  const PY = { 'user-agent': 'Python-urllib/3.12' };
  const open = (who, headers, body) => request(app).post('/owner-signals/candidates-view').set({ Authorization: `Bearer ${tok(who)}`, ...headers }).send(body);
  // La question a été posée hier midi : toute ouverture faite « maintenant » par la route lui est postérieure, et il
  // reste moins de 48 h écoulées (37 h au plus).
  const hier = at(-1);

  test('le propriétaire ouvre ses candidats dans l\'app, ou sur le site : au passage suivant la question est retirée', async () => {
    const parApp = await mkPost({ silentAsked2712At: hier });
    const parSite = await mkPost({ silentAsked2712At: hier });
    await mkApp(parApp, sitterA, 6); await mkApp(parSite, sitterB, 6);
    expect((await open(ownerId, APP, { postId: String(parApp), source: 'notification' })).status).toBe(204);
    expect((await open(ownerId, WEB, { postId: String(parSite), source: 'email' })).status).toBe(204);
    const docs = await CandidatesView.find({}).lean();
    expect(docs.map((d) => d.origin).sort()).toEqual(['app', 'web']);
    expect(docs.every((d) => typeof d.postId === 'string' && typeof d.ownerId === 'string' && d.ownerId === String(ownerId))).toBe(true);
    const r = await sl.runOnce({ now: new Date(Date.now() + 1000) });
    // Trois jours après la question : toujours dans les listes (sans la règle, les deux seraient masquées).
    expect((await sl.runOnce({ now: at(2.1) })).masked).toBe(0);
    expect(await inFeed(parApp)).toBe(1); expect(await inFeed(parSite)).toBe(1);
    for (const id of [parApp, parSite]) {
      const p = await read(id); // eslint-disable-line no-await-in-loop
      expect(p.silentAnswer2712).toBe('viewed'); expect(p.silentAsked2712At).toBeNull();
    }
    expect(r.viewed).toBe(2);
  }, 30000);

  test('un de nos scripts avec le jeton du propriétaire, ou une AUTRE personne connectée : rien ne compte, masquage normal', async () => {
    const postId = await mkPost({ silentAsked2712At: hier });
    await mkApp(postId, sitterA, 6);
    expect((await open(ownerId, PY, { postId: String(postId) })).status).toBe(204); // noté « script »
    expect((await open(otherOwnerId, APP, { postId: String(postId) })).status).toBe(204); // pas sa demande : aucun repère
    const docs = await CandidatesView.find({ postId: String(postId) }).lean();
    expect(docs.map((d) => d.origin)).toEqual(['script']);
    expect((await sl.runOnce({ now: new Date(Date.now() + 1000) })).viewed || 0).toBe(0);
    expect((await sl.runOnce({ now: at(1.1) })).masked).toBe(1);
    expect(await inFeed(postId)).toBe(0);
  }, 30000);
});
