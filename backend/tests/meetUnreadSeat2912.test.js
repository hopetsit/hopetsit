// 29/12/2026 (3e contrôle de ZOE, constat B1) — LA PASTILLE « NON LU » D'UNE RENCONTRE GRATUITE.
// `preMeet667.syncCard` choisissait le compteur du fil par le côté de la RENCONTRE. Entre deux personnes à plusieurs
// profils, les rôles de la rencontre peuvent être l'inverse de ceux du fil (règle du 18/12 ; demande ouverte de
// l'autre) : la pastille de la liste des conversations s'allumait alors chez celui qui PROPOSE, pas chez l'autre.
// Règle : la pastille va à la personne prévenue, à la place qu'elle occupe dans le fil.
// Ici : ce que la liste (`GET /conversations/list`) affiche à chacun, avec chacun de ses profils. Fichier à part parce
// que la liste fusionne les fils entre deux mêmes personnes ; les compteurs en base sont dans
// tests/chatContextHidden2812.test.js. VRAIE base Mongo en mémoire, VRAIES routes, vrai contrôle du jeton, zone
// fictive, aucun réseau. Chaque test repart de zéro : le fichier passe aussi avec `--randomize`.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
process.env.POSTAL_GEOCODE = 'off';
process.env.PRE_MEET_667 = 'on'; // la rencontre est allumée, comme en ligne
delete process.env.CHAT_APPLY_667;

const mockPush = jest.fn(async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] }));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: (m) => mockPush(m) }) }));
jest.mock('../src/sockets', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0) }));
jest.mock('../src/sockets/emitter', () => ({
  emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0), emitToConversation: jest.fn(), emitChatMessage: jest.fn(), touchConversationOpen: jest.fn(),
  buildPresenceIndex: jest.fn(async () => new Map()), isIdentityOnline: jest.fn(() => false), isUserOnline: jest.fn(async () => false), isConversationOpenFor: jest.fn(async () => false),
}));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async () => ({ messageId: 'capté' })), sendTemplatedEmail: jest.fn(async () => ({})) };
});
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: jest.fn(async () => ({})) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));
jest.mock('../src/services/paymentAlert0410', () => new Proxy({}, { get: () => jest.fn(async () => null) }));
jest.mock('../src/utils/geocodeCity', () => ({
  baseCityName: (c) => String(c || ''), geocodeCity: jest.fn(async () => null), peekCity: () => undefined, warmCities: () => {}, ensureAnchorsLoaded: async () => {},
}));

const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const APP = { 'user-agent': 'Dart/3.5 (dart:io)', 'x-app-version': '23.1.640+675', 'x-app-platform': 'ios' };
const D = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
jest.setTimeout(30000); // Mac chargé : le délai de 5 s par défaut donne de faux échecs

let mongo; let app; let Post; let Owner; let Sitter; let Walker; let Application; let Conversation; let PreMeet; let Notification; let Message;
let nicolaOwner; let nicolaSitter; let nicolaWalker; let inesOwner; let inesSitter; let inesWalker;
const ADMIN = { authorization: `Bearer ${jwt.sign({ id: 'admin-pastille-2912', role: 'admin' }, process.env.JWT_SECRET)}` };
const ban = (id) => request(app).post(`/admin/posts/${id}/ban`).set(ADMIN).send({ reason: 'Coordonnées dans le texte' });
const as = (id, role) => ({ ...APP, authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });
const park = { day: D(4), time: '11:00', durationMin: 30, placeLabel: 'Parc de la zone test' };
const propose = (conv, who, body = park) => request(app).post(`/pre-meet667/conversation/${conv}`).set(who).send(body);
const act = (id, action, who, body = {}) => request(app).post(`/pre-meet667/${id}/${action}`).set(who).send(body);
const read = (conv, who) => request(app).post(`/conversations/${conv}/read`).set(who).send({});
const thread = async (o, s, extra = {}) => String((await Conversation.collection.insertOne({ ownerId: o, sitterId: s, friendChat: false, ownerUnreadCount: 0, sitterUnreadCount: 0, createdAt: new Date(), updatedAt: new Date(), ...extra })).insertedId);
// Un fil avec un PROMENEUR (walkerId) à la place « prestataire », et un fil d'AMIS entre deux profils propriétaires.
const threadW = async (o, w) => String((await Conversation.collection.insertOne({ ownerId: o, walkerId: w, friendChat: false, ownerUnreadCount: 0, sitterUnreadCount: 0, createdAt: new Date(), updatedAt: new Date() })).insertedId);
const friends = async (a, b) => String((await Conversation.collection.insertOne({ friendChat: true, participants: [{ userId: a, userModel: 'Owner', unreadCount: 0 }, { userId: b, userModel: 'Owner', unreadCount: 0 }], createdAt: new Date(), updatedAt: new Date() })).insertedId);
const walkRequest = async (ownerId) => String((await Post.create({
  ownerId, postType: 'request', body: 'Balade', serviceTypes: ['dog_walking'], dateMode: 'exact', dayOnly: true,
  startDate: new Date(`${D(25)}T00:00:00.000Z`), endDate: new Date(`${D(25)}T00:00:00.000Z`), startDay: D(25), endDay: D(25), location: { city: 'Zone test', lat: -35, lng: -30 },
}))._id);
// Une candidature EN LIGNE (en attente) d'un gardien sur une demande.
const application = (ownerId, sitterId, postId) => Application.collection.insertOne({
  ownerId, sitterId, postId: new mongoose.Types.ObjectId(postId), petIds: [], serviceType: 'pet_sitting', startDate: new Date(`${D(20)}T00:00:00.000Z`), endDate: new Date(`${D(22)}T00:00:00.000Z`), status: 'pending',
  pricing: { totalPrice: 60, netPayout: 50, basePrice: 50, commission: 10, commissionRate: 0.2, currency: 'EUR' }, archivedAt: null, createdAt: new Date(Date.now() - 60000), updatedAt: new Date(Date.now() - 60000),
});
const request0 = async (ownerId, n1 = 50, n2 = 52) => String((await Post.create({
  ownerId, postType: 'request', body: 'Garde', serviceTypes: ['pet_sitting'], dateMode: 'exact', dayOnly: true,
  startDate: new Date(`${D(n1)}T00:00:00.000Z`), endDate: new Date(`${D(n2)}T00:00:00.000Z`), startDay: D(n1), endDay: D(n2),
  location: { city: 'Zone test', lat: -35, lng: -30 },
}))._id);
// Ce que la liste des conversations affiche comme « non lu » sur CE fil, pour ce profil connecté.
const badge = async (conv, who) => {
  const r = await request(app).get('/conversations/list').set(who);
  expect(r.status).toBe(200);
  const row = (r.body.conversations || []).find((c) => String(c.id || c._id) === String(conv));
  expect(row).toBeTruthy(); // le fil est bien dans sa liste
  return row.unreadCount;
};
const nicola = () => [as(nicolaOwner, 'owner'), as(nicolaSitter, 'sitter')];
const ines = () => [as(inesOwner, 'owner'), as(inesSitter, 'sitter')];
// Les compteurs du fil en base : `o` = la place « propriétaire » du fil, `p` = sa place « prestataire ».
const counters = async (conv) => { const c = await Conversation.findById(conv).lean(); return { o: c.ownerUnreadCount || 0, p: c.sitterUnreadCount || 0 }; };
const zero = (conv) => Conversation.collection.updateOne({ _id: new mongoose.Types.ObjectId(String(conv)) }, { $set: { ownerUnreadCount: 0, sitterUnreadCount: 0 } });
const O1 = { o: 1, p: 0 }; const P1 = { o: 0, p: 1 };
const move = (n, extra = {}) => ({ day: D(n), time: '09:00', ...extra });
const HOME = { placeKind: 'home', homeAddress: '99 avenue du Repere-Pastille, 75001 Paris' };
const current = async () => String((await PreMeet.findOne({ active: true }).sort({ createdAt: -1 }).lean())._id);
// Une suite de GESTES sur un fil (méthode de la sonde de ZOE, 4e contrôle) : avant chaque geste les compteurs sont remis
// à zéro ; après, UN seul compteur a monté de 1, à la place attendue dans le fil. Rend les gestes qui ne sont pas conformes.
const gestures = (conv) => {
  const rows = [];
  const step = async (label, fn, want) => {
    await zero(conv);
    const r = await fn();
    const got = await counters(conv);
    rows.push({ geste: label, http: r.status, tombe: got, attendu: want, ok: r.status === 200 && JSON.stringify(got) === JSON.stringify(want) });
    return r;
  };
  return { step, wrong: () => rows.filter((x) => !x.ok), count: () => rows.length };
};
const badges = async (conv, profiles) => { const out = []; for (const w of profiles) { /* eslint-disable-next-line no-await-in-loop */ out.push(await badge(conv, w)); } return out; };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Post = require('../src/models/Post'); Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  Application = require('../src/models/Application'); Conversation = require('../src/models/Conversation');
  PreMeet = require('../src/models/PreMeet667'); Notification = require('../src/models/Notification'); Message = require('../src/models/Message');
  const zone = (lng, lat) => ({ type: 'Point', coordinates: [lng, lat], city: 'Zone test' });
  const base = { status: 'active', verified: true, appLocale: 'fr', language: 'fr', country: 'FR', currency: 'EUR', createdAt: new Date() };
  // Deux personnes, chacune avec ses TROIS profils : propriétaire, gardien, promeneur (même e-mail = même personne).
  nicolaOwner = (await Owner.collection.insertOne({ ...base, name: 'Nicola', firstName: 'Nicola', email: 'nicola-pastille2912@example.test', location: zone(-30, -35) })).insertedId;
  nicolaSitter = (await Sitter.collection.insertOne({ ...base, name: 'Nicola', email: 'nicola-pastille2912@example.test', dailyRate: 25, location: zone(-30, -35) })).insertedId;
  inesOwner = (await Owner.collection.insertOne({ ...base, name: 'Ines', firstName: 'Ines', email: 'ines-pastille2912@example.test', location: zone(-30.01, -35.01) })).insertedId;
  inesSitter = (await Sitter.collection.insertOne({ ...base, name: 'Ines', email: 'ines-pastille2912@example.test', dailyRate: 20, location: zone(-30.01, -35.01) })).insertedId;
  nicolaWalker = (await Walker.collection.insertOne({ ...base, name: 'Nicola', email: 'nicola-pastille2912@example.test', location: zone(-30, -35) })).insertedId;
  inesWalker = (await Walker.collection.insertOne({ ...base, name: 'Ines', email: 'ines-pastille2912@example.test', location: zone(-30.01, -35.01) })).insertedId;
  app = express();
  app.use(express.json());
  app.use('/conversations', require('../src/routes/conversationRoutes'));
  app.use('/pre-meet667', require('../src/routes/preMeet667Routes'));
  app.use('/admin', require('../src/routes/adminRoutes'));
}, 180000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

// Chaque test repart de zéro : aucun fil, aucune demande, aucune candidature, aucune rencontre (un seul fil par test,
// donc la liste n'a rien à fusionner).
beforeEach(async () => {
  await Promise.all([Conversation.deleteMany({}), Post.deleteMany({}), Application.deleteMany({}), PreMeet.deleteMany({}), Notification.deleteMany({}), Message.deleteMany({})]);
  await PreMeet.createIndexes();
});

describe('rencontre gratuite : la pastille « non lu » de la liste s\'allume chez la PERSONNE prévenue, quel que soit le sens du fil', () => {
  test('fil ouvert dans l\'AUTRE sens (Nicola propriétaire ↔ Ines gardienne), demande ouverte d\'Ines : Nicola, en gardien, propose → 1 non-lu chez Ines (ses deux profils), 0 chez Nicola ; Ines ouvre le fil → sa pastille s\'éteint ; elle accepte → 1 non-lu chez Nicola', async () => {
    const conv = await thread(nicolaOwner, inesSitter);
    const p = await request0(inesOwner);
    const r = await propose(conv, as(nicolaSitter, 'sitter'));
    expect(r.status).toBe(200);
    const doc = await PreMeet.findById(r.body.meet.id).lean();
    // Les rôles de la rencontre sont l'inverse de ceux du fil.
    expect({ o: String(doc.ownerId), p: String(doc.providerId), post: String(doc.postId) }).toEqual({ o: String(inesOwner), p: String(nicolaSitter), post: p });
    expect(await badges(conv, ines())).toEqual([1, 1]);
    expect(await badges(conv, nicola())).toEqual([0, 0]);
    // L'avis part bien à Ines, et à elle seule (inchangé).
    const notes = await Notification.find({ type: 'pre_meet_proposed' }).select('recipientId').lean();
    expect(notes.map((n) => String(n.recipientId))).toEqual([String(inesOwner)]);
    // Nicola (qui propose) ouvre le fil : rien à éteindre chez lui, et la pastille d'Ines reste allumée.
    expect((await read(conv, as(nicolaSitter, 'sitter'))).status).toBe(200);
    expect(await badges(conv, ines())).toEqual([1, 1]);
    // Ines ouvre le fil, avec son profil gardienne : SA pastille s'éteint, pour ses deux profils.
    expect((await read(conv, as(inesSitter, 'sitter'))).status).toBe(200);
    expect(await badges(conv, ines())).toEqual([0, 0]);
    // Ines accepte : c'est Nicola qui est prévenu, et lui seul.
    expect((await act(r.body.meet.id, 'accept', as(inesOwner, 'owner'))).status).toBe(200);
    expect(await badges(conv, nicola())).toEqual([1, 1]);
    expect(await badges(conv, ines())).toEqual([0, 0]);
  });

  test('règle du 18/12 — candidature EN LIGNE d\'Ines chez Nicola, fil ouvert dans l\'autre sens (Ines propriétaire ↔ Nicola gardien) : Nicola, en propriétaire, propose → 1 non-lu chez Ines, 0 chez Nicola', async () => {
    const p = await request0(nicolaOwner, 20, 22);
    await application(nicolaOwner, inesSitter, p);
    const conv = await thread(inesOwner, nicolaSitter);
    const r = await propose(conv, as(nicolaOwner, 'owner'));
    expect(r.status).toBe(200);
    const doc = await PreMeet.findById(r.body.meet.id).lean();
    expect({ o: String(doc.ownerId), p: String(doc.providerId), by: doc.proposedBy }).toEqual({ o: String(nicolaOwner), p: String(inesSitter), by: 'owner' });
    expect(await badges(conv, ines())).toEqual([1, 1]);
    expect(await badges(conv, nicola())).toEqual([0, 0]);
  });

  test('témoin — fil dans le sens de la demande (Ines propriétaire ↔ Nicola gardien) : Nicola propose → 1 non-lu chez Ines, 0 chez lui (comme avant)', async () => {
    const conv = await thread(inesOwner, nicolaSitter);
    await request0(inesOwner);
    const r = await propose(conv, as(nicolaSitter, 'sitter'));
    expect(r.status).toBe(200);
    expect(await badges(conv, ines())).toEqual([1, 1]);
    expect(await badges(conv, nicola())).toEqual([0, 0]);
  });
});

// 4e contrôle de ZOE (29/12) : 4 de ses versions fausses restaient vertes — la règle neuve seulement pour proposer et
// accepter (Z1), la place « promeneur » du fil ignorée (Z3), la place lue dans le fil d'origine et pas dans celui où il a
// été versé (Z4), la règle seulement quand la rencontre est rattachée à une demande (Z11). Ses sondes, reprises ici.
describe('rencontre gratuite : à CHAQUE geste qui repose la carte, un seul « non lu », à la place de celui qui n\'a pas agi', () => {
  const N = () => as(nicolaOwner, 'owner'); const NS = () => as(nicolaSitter, 'sitter'); const NW = () => as(nicolaWalker, 'walker');
  const IO = () => as(inesOwner, 'owner'); const I = () => as(inesSitter, 'sitter'); const IW = () => as(inesWalker, 'walker');

  test('fil à l\'envers (Nicola propriétaire ↔ Ines gardienne), demande ouverte d\'Ines : proposer, déplacer, « chez moi », accepter, annuler, reproposer, refuser — et les mêmes gestes faits avec l\'autre profil', async () => {
    const conv = await thread(nicolaOwner, inesSitter); await request0(inesOwner);
    const g = gestures(conv);
    await g.step('1 Nicola (gardien) propose', () => propose(conv, NS()), P1);
    await g.step('2 Ines (propriétaire) déplace', async () => act(await current(), 'reschedule', IO(), move(5)), O1);
    await g.step('3 Nicola (gardien) déplace', async () => act(await current(), 'reschedule', NS(), move(6)), P1);
    await g.step('4 Ines (propriétaire) déplace « chez moi »', async () => act(await current(), 'reschedule', IO(), move(7, HOME)), O1);
    await g.step('5 Nicola (gardien) accepte', async () => act(await current(), 'accept', NS()), P1);
    await g.step('6 Nicola, connecté en PROPRIÉTAIRE, déplace', async () => act(await current(), 'reschedule', N(), move(8)), P1);
    await g.step('7 Ines, connectée en GARDIENNE, accepte', async () => act(await current(), 'accept', I()), O1);
    await g.step('8 Ines (propriétaire) annule', async () => act(await current(), 'cancel', IO()), O1);
    await g.step('9 Nicola (gardien) repropose', () => propose(conv, NS(), { ...park, day: D(6) }), P1);
    await g.step('10 Ines (propriétaire) refuse', async () => act(await current(), 'decline', IO()), O1);
    await g.step('11 Ines (propriétaire) propose à son tour', () => propose(conv, IO(), { ...park, day: D(7) }), O1);
    await g.step('12 Nicola (propriétaire) annule', async () => act(await current(), 'cancel', N()), P1);
    expect(g.wrong()).toEqual([]);
    expect(g.count()).toBe(12);
  });

  test('règle du 18/12 (candidature en ligne d\'Ines chez Nicola, fil Ines propriétaire ↔ Nicola gardien) : proposer « chez moi », déplacer, accepter, annuler, reproposer, refuser', async () => {
    const conv = await thread(inesOwner, nicolaSitter); const p = await request0(nicolaOwner, 20, 22); await application(nicolaOwner, inesSitter, p);
    const g = gestures(conv);
    await g.step('1 Nicola (propriétaire) propose « chez moi »', () => propose(conv, N(), { day: D(3), time: '10:00', durationMin: 30, ...HOME }), O1);
    await g.step('2 Ines (gardienne) déplace', async () => act(await current(), 'reschedule', I(), move(5)), P1);
    await g.step('3 Nicola (propriétaire) accepte', async () => act(await current(), 'accept', N()), O1);
    await g.step('4 Ines (gardienne) annule', async () => act(await current(), 'cancel', I()), P1);
    await g.step('5 Ines (gardienne) propose', () => propose(conv, I(), { ...park, day: D(6) }), P1);
    await g.step('6 Nicola, connecté en GARDIEN, refuse', async () => act(await current(), 'decline', NS()), O1);
    expect(g.wrong()).toEqual([]);
    expect(g.count()).toBe(6);
  });

  test('PROMENEUR — fil à l\'envers avec un promeneur à la place « prestataire » (Nicola propriétaire ↔ Ines promeneuse), balade ouverte d\'Ines : la liste donne 1 à Ines avec ses TROIS profils, 0 à Nicola ; Ines l\'éteint en promeneuse ; puis déplacer, accepter, annuler', async () => {
    const conv = await threadW(nicolaOwner, inesWalker); await walkRequest(inesOwner);
    const g = gestures(conv);
    await g.step('1 Nicola (promeneur) propose', () => propose(conv, NW()), P1);
    const doc = await PreMeet.findOne({}).lean();
    expect({ o: String(doc.ownerId), p: String(doc.providerId), role: doc.providerRole }).toEqual({ o: String(inesOwner), p: String(nicolaWalker), role: 'walker' });
    expect(await badges(conv, [IO(), I(), IW()])).toEqual([1, 1, 1]);
    expect(await badges(conv, [N(), NS(), NW()])).toEqual([0, 0, 0]);
    expect((await read(conv, IW())).status).toBe(200);
    expect(await counters(conv)).toEqual({ o: 0, p: 0 });
    await g.step('2 Ines (propriétaire) déplace « chez moi »', async () => act(await current(), 'reschedule', IO(), move(6, HOME)), O1);
    await g.step('3 Nicola (promeneur) accepte', async () => act(await current(), 'accept', NW()), P1);
    await g.step('4 Ines (promeneuse) annule', async () => act(await current(), 'cancel', IW()), O1);
    expect(g.wrong()).toEqual([]);
    expect(g.count()).toBe(4);
  });

  test('PROMENEUR, témoin — fil dans le sens de la balade (Ines propriétaire ↔ Nicola promeneur) : comme avant', async () => {
    const conv = await threadW(inesOwner, nicolaWalker); await walkRequest(inesOwner);
    const g = gestures(conv);
    await g.step('1 Nicola (promeneur) propose', () => propose(conv, NW()), O1);
    await g.step('2 Ines (propriétaire) accepte', async () => act(await current(), 'accept', IO()), P1);
    await g.step('3 Nicola (promeneur) annule', async () => act(await current(), 'cancel', NW()), O1);
    expect(g.wrong()).toEqual([]);
  });

  test('PROMENEUR dans un fil « gardien » (Ines propriétaire ↔ Nicola gardien : son identifiant de promeneur n\'est pas dans le fil) : la pastille suit quand même la personne', async () => {
    const conv = await thread(inesOwner, nicolaSitter); await walkRequest(inesOwner);
    const g = gestures(conv);
    await g.step('1 Nicola (promeneur) propose', () => propose(conv, NW()), O1);
    await g.step('2 Ines (propriétaire) accepte', async () => act(await current(), 'accept', IO()), P1);
    await g.step('3 Ines (propriétaire) déplace', async () => act(await current(), 'reschedule', IO(), move(9)), P1);
    await g.step('4 Nicola (gardien) refuse', async () => act(await current(), 'decline', NS()), O1);
    expect(g.wrong()).toEqual([]);
  });

  test('fil FUSIONNÉ — rencontre née dans un fil d\'amis, versé ensuite dans un fil « réservation » de sens inverse : le « non lu » suit Ines à la fusion, puis chaque geste tombe à la bonne place du fil qui RESTE', async () => {
    const p = await request0(nicolaOwner, 20, 22); await application(nicolaOwner, inesSitter, p);
    const amis = await friends(nicolaOwner, inesOwner);
    const made = await propose(amis, N());
    expect(made.status).toBe(200);
    const before = await Conversation.findById(amis).lean();
    expect(Object.fromEntries(before.participants.map((x) => [String(x.userId), x.unreadCount || 0]))).toEqual({ [String(nicolaOwner)]: 0, [String(inesOwner)]: 1 });
    // Un fil « réservation » plus ancien entre eux, dans l'autre sens ; la liste verse le fil d'amis dedans.
    const kept = await thread(inesOwner, nicolaSitter, { lastMessageAt: new Date(Date.now() - 86400000), lastMessage: 'ancien' });
    expect((await request(app).get('/conversations/list').set(N())).status).toBe(200);
    expect(String((await Conversation.findById(amis).lean()).mergedInto || '')).toBe(kept);
    expect(await counters(kept)).toEqual(O1); // la pastille d'Ines l'a suivie, à SA place dans le fil qui reste
    const id = await current();
    const g = gestures(kept);
    await g.step('1 Ines (gardienne) déplace', () => act(id, 'reschedule', I(), move(5)), P1);
    await g.step('2 Nicola (propriétaire) accepte', () => act(id, 'accept', N()), O1);
    await g.step('3 Ines (propriétaire, autre profil) annule', () => act(id, 'cancel', IO()), P1);
    expect(g.wrong()).toEqual([]);
  });

  test('demande MASQUÉE après la candidature (la rencontre n\'est rattachée à aucune demande), fil de sens inverse : proposer, déplacer, accepter, annuler', async () => {
    const conv = await thread(inesOwner, nicolaSitter); const p = await request0(nicolaOwner, 20, 22); await application(nicolaOwner, inesSitter, p);
    expect((await ban(p)).status).toBe(200);
    const g = gestures(conv);
    await g.step('1 Nicola (propriétaire) propose', () => propose(conv, N()), O1);
    const doc = await PreMeet.findOne({}).lean();
    expect({ o: String(doc.ownerId), p: String(doc.providerId), post: doc.postId || null, app: doc.applicationId || null }).toEqual({ o: String(nicolaOwner), p: String(inesSitter), post: null, app: null });
    await g.step('2 Ines (gardienne) déplace', async () => act(await current(), 'reschedule', I(), move(5)), P1);
    await g.step('3 Nicola (propriétaire) accepte', async () => act(await current(), 'accept', N()), O1);
    await g.step('4 Ines (gardienne) annule', async () => act(await current(), 'cancel', I()), P1);
    expect(g.wrong()).toEqual([]);
  });
});
