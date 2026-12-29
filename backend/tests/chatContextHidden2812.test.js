// 28/12/2026 (relevé du contrôle de ZOE sur les fuites de modération) — LE RÉSUMÉ D'UN FIL SUR UNE DEMANDE MASQUÉE.
// `GET /conversations/:id/context0812` rendait encore au candidat d'avant le masquage le créneau, le prix et les
// animaux d'une demande masquée (par la modération, ou parce qu'elle attend l'ouverture de l'app), alors que
// GET /posts/by-id/:id lui répond 404.
// Règle : tant qu'aucune réservation QUI TIENT n'existe, la candidature d'une demande masquée ne sort plus du résumé
// côté candidat. Le propriétaire garde son résumé (sans le bouton « choisir » : le choix est refusé sur une demande
// masquée) ; une réservation en cours continue de s'afficher.
// 29/12 (contrôles de ZOE, C5 à C8) : une réservation refusée, annulée ou remboursée ne garde plus rien de la demande
// (elle reste dans le résumé par ses propres champs) ; l'écran de la rencontre (GET /pre-meet667/conversation/:id) ne
// s'appuie plus sur une demande masquée, ni pour l'un ni pour l'autre : résumé, droit de proposer, fuseau et côtés y
// sont ceux de ce qui reste en ligne entre les deux personnes. Le reste : tests/hiddenRequestRest2912.test.js.
// VRAIE base Mongo en mémoire, VRAIES routes (/conversations/:id/context0812, /pre-meet667/conversation/:id,
// /posts/by-id, /admin/posts/:id/ban et /unban), vrai contrôle du jeton, zone fictive (lat −35 / lng −30), aucun
// réseau, aucun e-mail réel. Chaque test repart du même état (beforeEach) : le fichier passe aussi avec `--randomize`.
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
const OID = () => new mongoose.Types.ObjectId();
jest.setTimeout(30000); // Mac chargé : le délai de 5 s par défaut donne de faux échecs

// Repères de la demande « garde » (celle qu'on masque) : rien d'autre ne les écrit.
const NET = 111.11; // ce que le candidat lit (son net)
const TOTAL = 137.31; // ce que le propriétaire lit (frais compris)
const REX = 'Rex REPERE-REX-2812';
const REX_PHOTO = 'https://res.cloudinary.com/x/repere-rex-2812.jpg';
const MINA = 'Mina';

let mongo; let app; let Post; let Owner; let Sitter; let Walker; let Pet; let Application; let Booking; let Conversation;
let ownerId; let otherOwnerId; let sitterId; let walkerId; let inesOwnerId; let nicolaSitterId;
const P = {}; // demandes : garde (masquée dans les tests), autre (reste en ligne), balade (réservée)
const A = { garde: OID(), autre: OID(), balade: OID() }; // candidatures
const B = { balade: OID() }; // réservation
const C = {}; // fils : sitter (propriétaire ↔ gardien candidat), walker (propriétaire ↔ promeneur réservé), amis (voir plus bas)
const PET = {};

const as = (id, role) => ({ ...APP, authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });
const ADMIN = { authorization: `Bearer ${jwt.sign({ id: 'admin-contexte-2812', role: 'admin' }, process.env.JWT_SECRET)}` };
const me = () => as(ownerId, 'owner');
const candidate = () => as(sitterId, 'sitter');
const ctx = (conv, who) => request(app).get(`/conversations/${conv}/context0812`).set(who);
const meet = (conv, who) => request(app).get(`/pre-meet667/conversation/${conv}`).set(who); // écran de la rencontre
const ban = (id) => request(app).post(`/admin/posts/${id}/ban`).set(ADMIN).send({ reason: 'Coordonnées dans le texte' });
const unban = (id) => request(app).post(`/admin/posts/${id}/unban`).set(ADMIN).send({ reason: 'Texte corrigé' });
const raw = (id) => Post.findById(id).lean();
const oid = (s) => new mongoose.Types.ObjectId(String(s));
// Rien de la demande « garde » : ni ses jours, ni ses prix, ni son animal, ni sa photo, ni son identifiant, ni celui de
// la candidature. (La demande « autre » porte d'autres jours, un autre prix et un autre animal.)
const expectNothingOfGarde = (r) => {
  expect(r.status).toBe(200);
  const text = JSON.stringify(r.body);
  for (const mark of [D(20), D(22), String(NET), String(TOTAL), 'REPERE-REX', 'repere-rex-2812', P.garde, String(A.garde)]) expect(text).not.toContain(mark);
};
const setApp = (id, $set) => Application.collection.updateOne({ _id: id }, { $set });
// Le résumé du PROPRIÉTAIRE sur sa demande masquée : le même, sans le bouton « choisir ».
const ownerOnHidden = (body) => ({ ...body, context: { ...body.context, nextAction: null } });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Post = require('../src/models/Post'); Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  Pet = require('../src/models/Pet'); Application = require('../src/models/Application'); Booking = require('../src/models/Booking'); Conversation = require('../src/models/Conversation');
  const zone = (lng, lat) => ({ type: 'Point', coordinates: [lng, lat], city: 'Zone test' });
  const base = { status: 'active', verified: true, appLocale: 'fr', language: 'fr', country: 'FR', currency: 'EUR', createdAt: new Date() };
  ownerId = (await Owner.collection.insertOne({ ...base, name: 'Nicola', firstName: 'Nicola', email: 'nicola-ctx2812@example.test', location: zone(-30, -35) })).insertedId;
  otherOwnerId = (await Owner.collection.insertOne({ ...base, name: 'Brenda', firstName: 'Brenda', email: 'brenda-ctx2812@example.test', location: zone(-30.02, -35.02) })).insertedId;
  sitterId = (await Sitter.collection.insertOne({ ...base, name: 'Ines', email: 'ines-ctx2812@example.test', dailyRate: 20, location: zone(-30.01, -35.01) })).insertedId;
  walkerId = (await Walker.collection.insertOne({ ...base, name: 'Malo', email: 'malo-ctx2812@example.test', location: zone(-30.01, -35.01) })).insertedId;
  // Le propriétaire a aussi un profil gardien (même e-mail = même personne).
  nicolaSitterId = (await Sitter.collection.insertOne({ ...base, name: 'Nicola', email: 'nicola-ctx2812@example.test', dailyRate: 25, location: zone(-30, -35) })).insertedId;
  // La gardienne a aussi un profil propriétaire (même e-mail = même personne) : c'est lui qui est dans le fil d'amis.
  inesOwnerId = (await Owner.collection.insertOne({ ...base, name: 'Ines', firstName: 'Ines', email: 'ines-ctx2812@example.test', location: zone(-30.01, -35.01) })).insertedId;
  PET.rex = (await Pet.collection.insertOne({ ownerId, petName: REX, petType: 'dog', avatar: { url: REX_PHOTO } })).insertedId;
  PET.mina = (await Pet.collection.insertOne({ ownerId, petName: MINA, petType: 'cat', avatar: { url: 'https://res.cloudinary.com/x/mina.jpg' } })).insertedId;

  app = express();
  app.use(express.json());
  app.use('/conversations', require('../src/routes/conversationRoutes'));
  app.use('/pre-meet667', require('../src/routes/preMeet667Routes'));
  app.use('/posts', require('../src/routes/postRoutes'));
  app.use('/admin', require('../src/routes/adminRoutes'));

  const demande = (n1, n2, extra) => ({
    ownerId, postType: 'request', body: 'Garde', serviceTypes: ['pet_sitting'], dateMode: 'exact', dayOnly: true,
    startDate: new Date(`${D(n1)}T00:00:00.000Z`), endDate: new Date(`${D(n2)}T00:00:00.000Z`), startDay: D(n1), endDay: D(n2),
    location: { city: 'Zone test', lat: -35, lng: -30 }, ...extra,
  });
  P.garde = String((await Post.create(demande(20, 22, { petIds: [PET.rex], body: 'Garde de Rex' })))._id);
  P.autre = String((await Post.create(demande(40, 41, { petIds: [PET.mina], body: 'Garde de Mina' })))._id);
  P.balade = String((await Post.create(demande(30, 30, { petIds: [PET.rex], body: 'Balade de Rex', serviceTypes: ['dog_walking'] })))._id);
  C.sitter = String((await Conversation.collection.insertOne({ ownerId, sitterId, friendChat: false, createdAt: new Date(), updatedAt: new Date() })).insertedId);
  C.walker = String((await Conversation.collection.insertOne({ ownerId, walkerId, friendChat: false, createdAt: new Date(), updatedAt: new Date() })).insertedId);
  // Fil « amis » entre deux profils propriétaires (cas de BOB du 18/12) : seule une candidature dit qui garde.
  C.amis = String((await Conversation.collection.insertOne({ friendChat: true, participants: [{ userId: ownerId, userModel: 'Owner', unreadCount: 0 }, { userId: inesOwnerId, userModel: 'Owner', unreadCount: 0 }], createdAt: new Date(), updatedAt: new Date() })).insertedId);
}, 180000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

// Chaque test repart du MÊME état : trois demandes en ligne ; le gardien a deux candidatures en attente (« garde », la
// plus récente, et « autre ») ; le promeneur a une candidature acceptée et sa réservation sur « balade ».
beforeEach(async () => {
  await Post.collection.updateMany({}, { $set: {
    hidden: false, bannedAt: null, bannedBy: '', bannedReason: '', moderationNote: '', hiddenWhy2712: '', appPending2712At: null,
  } });
  require('../src/utils/appOnly2712')._resetForTest();
  await Application.deleteMany({});
  await Booking.deleteMany({});
  await require('../src/models/PreMeet667').deleteMany({}); // aucune rencontre d'un test précédent
  const now = Date.now();
  const price = (total, net) => ({ totalPrice: total, netPayout: net, basePrice: net, commission: Math.round((total - net) * 100) / 100, commissionRate: 0.2, currency: 'EUR' });
  await Booking.collection.insertOne({
    _id: B.balade, ownerId, walkerId, petIds: [PET.rex], serviceType: 'dog_walking', startDate: new Date(`${D(30)}T00:00:00.000Z`),
    serviceDay: D(30), timeSlot: '10:00', status: 'accepted', paymentStatus: 'pending', pricing: price(24, 20), createdAt: new Date(now - 7200000), updatedAt: new Date(now - 7200000),
  });
  await Application.collection.insertMany([
    { _id: A.garde, ownerId, sitterId, postId: oid(P.garde), petIds: [PET.rex], serviceType: 'pet_sitting', startDate: new Date(`${D(20)}T00:00:00.000Z`), endDate: new Date(`${D(22)}T00:00:00.000Z`), status: 'pending', pricing: price(TOTAL, NET), archivedAt: null, createdAt: new Date(now - 60000), updatedAt: new Date(now - 60000) },
    { _id: A.autre, ownerId, sitterId, postId: oid(P.autre), petIds: [PET.mina], serviceType: 'pet_sitting', startDate: new Date(`${D(40)}T00:00:00.000Z`), endDate: new Date(`${D(41)}T00:00:00.000Z`), status: 'pending', pricing: price(66.66, 55.55), archivedAt: null, createdAt: new Date(now - 3600000), updatedAt: new Date(now - 3600000) },
    { _id: A.balade, ownerId, walkerId, postId: oid(P.balade), bookingId: B.balade, petIds: [PET.rex], serviceType: 'dog_walking', startDate: new Date(`${D(30)}T00:00:00.000Z`), status: 'accepted', pricing: price(24, 20), archivedAt: null, createdAt: new Date(now - 7200000), updatedAt: new Date(now - 7200000) },
  ]);
});

describe('demande en ligne : le résumé du fil répond comme avant', () => {
  test('le candidat lit le créneau, son net et l\'animal ; le propriétaire lit le total et peut choisir (ce que le masquage doit retirer au candidat)', async () => {
    const c = await ctx(C.sitter, candidate());
    expect(c.status).toBe(200);
    expect(c.body.context).toMatchObject({
      applicationId: String(A.garde), postId: P.garde, bookingId: null, viewerSide: 'provider', state: 'application_waiting_owner', awaiting: 'owner', nextAction: null,
      serviceType: 'pet_sitting', price: { amount: NET, currency: 'EUR', feesIncluded: false }, petNames: [REX], petPhoto: REX_PHOTO, others: 1,
    });
    expect(c.body.context.slot).toMatchObject({ startDay: D(20), endDay: D(22), tbd: false });
    const o = await ctx(C.sitter, me());
    expect(o.status).toBe(200);
    expect(o.body.context).toMatchObject({ applicationId: String(A.garde), viewerSide: 'owner', nextAction: 'choose', price: { amount: TOTAL, feesIncluded: true }, petNames: [REX], others: 1 });
  });

  test('la réponse ne porte ni `hidden` (champ lu pour la règle) ni la marque interne, pour aucun lecteur, sur les deux routes', async () => {
    const INTERNAL = /hidden|masked|internal|shown|common|gone|2812|2912/i; // rien de ce que la règle lit ou pose ne sort
    for (const [conv, who] of [[C.sitter, candidate()], [C.sitter, me()], [C.walker, as(walkerId, 'walker')], [C.walker, me()], [C.amis, as(inesOwnerId, 'owner')]]) {
      /* eslint-disable no-await-in-loop */
      const r = await ctx(conv, who);
      expect(r.status).toBe(200);
      expect(r.body.context).toBeTruthy();
      expect(Object.keys(r.body).sort()).toEqual(['context', 'conversationId', 'safeNotice669']);
      expect(Object.keys(r.body.context).filter((k) => INTERNAL.test(k))).toEqual([]);
      expect(JSON.stringify(r.body)).not.toMatch(/hidden/);
      const m = await meet(conv, who);
      expect(m.status).toBe(200);
      expect(Object.keys(m.body).sort()).toEqual(['canPropose', 'context', 'enabled', 'meet', 'side', 'tz']);
      expect(m.body.context).toEqual(r.body.context); // l'écran de la rencontre rend le même résumé, rien de plus
      expect(JSON.stringify(m.body)).not.toMatch(/hidden/);
      /* eslint-enable no-await-in-loop */
    }
  });
});

describe('demande masquée, sans réservation : pour le candidat elle n\'existe plus, son propriétaire garde son résumé', () => {
  test('masquée par la modération : le candidat ne lit plus rien d\'elle ; le résumé passe à son autre demande, sans « + 1 autre »', async () => {
    expect((await ban(P.garde)).status).toBe(200);
    expect((await raw(P.garde)).hidden).toBe(true);
    const c = await ctx(C.sitter, candidate());
    expectNothingOfGarde(c);
    expect(c.body.context).toMatchObject({ applicationId: String(A.autre), postId: P.autre, petNames: [MINA], price: { amount: 55.55 }, others: 0 });
  });

  test('aucune autre demande entre eux : le résumé est vide (`context: null`), comme pour deux personnes sans demande', async () => {
    expect((await ban(P.garde)).status).toBe(200);
    expect((await ban(P.autre)).status).toBe(200);
    const c = await ctx(C.sitter, candidate());
    expectNothingOfGarde(c);
    expect(c.body.context).toBeNull();
    expect(c.body.conversationId).toBe(C.sitter);
    expect(typeof c.body.safeNotice669).toBe('boolean');
  });

  test('pour le CANDIDAT, comme à la lecture : GET /posts/by-id/:id lui répond 404, et le résumé ne lui rend plus la demande', async () => {
    expect((await ban(P.garde)).status).toBe(200);
    expect((await request(app).get(`/posts/by-id/${P.garde}`).set(candidate())).status).toBe(404);
    expectNothingOfGarde(await ctx(C.sitter, candidate()));
  });

  test('le propriétaire garde son résumé sur sa demande masquée par la modération — seul le bouton « choisir » disparaît (le choix y est refusé)', async () => {
    const before = await ctx(C.sitter, me());
    expect(before.body.context).toMatchObject({ postId: P.garde, nextAction: 'choose' });
    expect((await ban(P.garde)).status).toBe(200);
    const after = await ctx(C.sitter, me());
    expect(after.status).toBe(200);
    expect(after.body).toEqual(ownerOnHidden(before.body));
    expect(after.body.context).toMatchObject({ state: 'application_waiting_owner', awaiting: 'owner', nextAction: null, price: { amount: TOTAL }, petNames: [REX], others: 1 });
    expect((await unban(P.garde)).status).toBe(200);
    expect((await ctx(C.sitter, me())).body).toEqual(before.body); // remise en ligne : « choisir » revient
  });

  test('le propriétaire s\'entend par PERSONNE, comme tout le chat : avec son profil gardien il lit toujours le résumé de SA demande masquée', async () => {
    const other = as(nicolaSitterId, 'sitter');
    const before = await ctx(C.sitter, other);
    expect(before.status).toBe(200);
    expect(before.body.context).toEqual((await ctx(C.sitter, me())).body.context); // le même résumé qu'avec son profil propriétaire
    expect(before.body.context).toMatchObject({ applicationId: String(A.garde), viewerSide: 'owner', price: { amount: TOTAL }, petNames: [REX] });
    expect((await ban(P.garde)).status).toBe(200);
    expect((await ctx(C.sitter, other)).body).toEqual(ownerOnHidden(before.body));
    expectNothingOfGarde(await ctx(C.sitter, candidate())); // le candidat, lui, ne lit plus rien
  });

  test('demande qui attend l\'ouverture de l\'app : rien pour le candidat, son propriétaire garde son résumé', async () => {
    const appOnly = require('../src/utils/appOnly2712');
    const before = await ctx(C.sitter, me());
    await Post.collection.updateOne({ _id: oid(P.garde) }, { $set: appOnly.holdFields() });
    expect(appOnly.isWaiting(await raw(P.garde))).toBe(true);
    const c = await ctx(C.sitter, candidate());
    expectNothingOfGarde(c);
    expect(c.body.context.postId).toBe(P.autre);
    expectNothingOfGarde(await meet(C.sitter, candidate())); // l'écran de la rencontre : même règle
    expect((await ctx(C.sitter, me())).body).toEqual(ownerOnHidden(before.body));
  });

  test('quel que soit l\'état de la candidature : en attente, non retenue, acceptée sans réservation, proposition de prix en attente', async () => {
    const offer = { priceOffer2211: { offers: [{ amount: 120, currency: 'EUR', status: 'pending', expiresAt: new Date(Date.now() + 2 * 86400000) }] } };
    const cases = [
      [{ status: 'pending' }, 'application_waiting_owner'],
      [{ status: 'rejected' }, 'application_not_chosen'],
      [{ status: 'accepted' }, 'none'],
      [{ status: 'pending', ...offer }, 'offer_waiting_provider'],
    ];
    for (const [fields, state] of cases) {
      /* eslint-disable no-await-in-loop */
      await Application.deleteMany({ _id: A.autre }); // seule la candidature « garde » relie ces deux personnes
      await Post.collection.updateOne({ _id: oid(P.autre) }, { $set: { status: 'closed' } }); // et « autre » n'est plus à pourvoir
      await setApp(A.garde, { status: fields.status, priceOffer2211: fields.priceOffer2211 || null });
      await Post.collection.updateOne({ _id: oid(P.garde) }, { $set: { hidden: false, bannedAt: null } });
      const online = await ctx(C.sitter, candidate());
      expect(online.body.context).toMatchObject({ applicationId: String(A.garde), state }); // en ligne : la candidature sort
      expect((await ban(P.garde)).status).toBe(200);
      const c = await ctx(C.sitter, candidate());
      expectNothingOfGarde(c);
      expect(c.body.context).toBeNull();
      /* eslint-enable no-await-in-loop */
    }
    await Post.collection.updateOne({ _id: oid(P.autre) }, { $set: { status: 'open' } });
  });

  test('un promeneur candidat, sans réservation : même règle que pour le gardien', async () => {
    await Booking.deleteMany({ _id: B.balade });
    await Application.collection.updateOne({ _id: A.balade }, { $set: { status: 'pending' }, $unset: { bookingId: '' } });
    const online = await ctx(C.walker, as(walkerId, 'walker'));
    expect(online.body.context).toMatchObject({ applicationId: String(A.balade), postId: P.balade, state: 'application_waiting_owner', price: { amount: 20 }, petNames: [REX] });
    const before = await ctx(C.walker, me());
    expect((await ban(P.balade)).status).toBe(200);
    const w = await ctx(C.walker, as(walkerId, 'walker'));
    expect(w.status).toBe(200);
    expect(w.body.context).toBeNull();
    expect(JSON.stringify(w.body)).not.toMatch(new RegExp(`${D(30)}|REPERE-REX|repere-rex-2812|${P.balade}|${String(A.balade)}`));
    const m = await meet(C.walker, as(walkerId, 'walker')); // l'écran de la rencontre : même règle
    expect(m.body).toMatchObject({ enabled: true, side: 'provider', context: null });
    expect(JSON.stringify(m.body)).not.toMatch(new RegExp(`${D(30)}|REPERE-REX|repere-rex-2812|${P.balade}|${String(A.balade)}`));
    expect((await ctx(C.walker, me())).body).toEqual(ownerOnHidden(before.body)); // le propriétaire : son résumé, sans « choisir »
  });

  test('remise en ligne : le candidat retrouve son résumé, à l\'identique', async () => {
    const before = await ctx(C.sitter, candidate());
    expect((await ban(P.garde)).status).toBe(200);
    expectNothingOfGarde(await ctx(C.sitter, candidate()));
    expect((await unban(P.garde)).status).toBe(200);
    const after = await ctx(C.sitter, candidate());
    expect(after.status).toBe(200);
    expect(after.body).toEqual(before.body);
    expect(after.body.context.postId).toBe(P.garde);
  });

  test('masquer une AUTRE demande ne retire rien : le résumé de « garde » reste, seul le compte des autres demandes baisse', async () => {
    expect((await ban(P.autre)).status).toBe(200);
    const c = await ctx(C.sitter, candidate());
    expect(c.body.context).toMatchObject({ applicationId: String(A.garde), postId: P.garde, petNames: [REX], price: { amount: NET }, others: 0 });
  });
});

describe('écran de la rencontre (GET /pre-meet667/conversation/:id) : il ne s\'appuie plus sur une demande masquée, pour aucun des deux', () => {
  test('demande masquée : ni le candidat ni le propriétaire n\'y lisent plus rien d\'elle ; le résumé passe à l\'autre demande, côtés et droit de proposer restent', async () => {
    const before = { c: await meet(C.sitter, candidate()), o: await meet(C.sitter, me()) };
    expect(before.c.body).toMatchObject({ enabled: true, side: 'provider', canPropose: true, meet: null });
    expect(before.c.body.context).toEqual((await ctx(C.sitter, candidate())).body.context); // le même résumé que l'autre route
    expect(before.c.body.context).toMatchObject({ applicationId: String(A.garde), postId: P.garde, price: { amount: NET }, petNames: [REX], others: 1 });
    expect(before.o.body).toMatchObject({ enabled: true, side: 'owner', context: { applicationId: String(A.garde), price: { amount: TOTAL } } });
    expect((await ban(P.garde)).status).toBe(200);
    const c = await meet(C.sitter, candidate());
    expectNothingOfGarde(c);
    expect(c.body.context).toMatchObject({ applicationId: String(A.autre), postId: P.autre, petNames: [MINA], others: 0 });
    expect(c.body).toEqual({ ...before.c.body, context: (await ctx(C.sitter, candidate())).body.context }); // seul le résumé change
    // Le propriétaire : dans son FIL il garde le résumé de sa demande masquée ; sur l'écran de la rencontre, qui se joue à
    // deux, il lit ce que l'autre lit aussi — l'autre demande.
    const o = await meet(C.sitter, me());
    expectNothingOfGarde(o);
    expect(o.body).toMatchObject({ enabled: true, side: 'owner', canPropose: true, tz: before.o.body.tz, context: { applicationId: String(A.autre), postId: P.autre, viewerSide: 'owner', price: { amount: 66.66 }, others: 0 } });
    expect((await ctx(C.sitter, me())).body.context).toMatchObject({ applicationId: String(A.garde), postId: P.garde });
    expect((await unban(P.garde)).status).toBe(200);
    expect((await meet(C.sitter, me())).body).toEqual(before.o.body); // remise en ligne : tout revient
    expect((await meet(C.sitter, candidate())).body).toEqual(before.c.body);
  });

  test('fil d\'amis entre deux profils propriétaires, seule demande entre eux masquée : la rencontre reste ouverte des deux côtés (qui garde vient du calcul complet), le résumé y est vide pour les deux', async () => {
    await Application.deleteMany({ _id: A.autre }); // la candidature « garde » est le seul lien entre ces deux personnes
    const ines = as(inesOwnerId, 'owner'); // son profil propriétaire : c'est pourtant elle qui garde, sur cette demande
    const before = { c: await meet(C.amis, ines), o: await meet(C.amis, me()) };
    expect(before.c.body).toMatchObject({ enabled: true, side: 'provider', canPropose: true, context: { applicationId: String(A.garde), viewerSide: 'provider', petNames: [REX] } });
    expect(before.o.body).toMatchObject({ enabled: true, side: 'owner', canPropose: true, context: { applicationId: String(A.garde), viewerSide: 'owner' } });
    expect((await ban(P.garde)).status).toBe(200);
    const c = await meet(C.amis, ines);
    expectNothingOfGarde(c);
    expect(c.body).toEqual({ ...before.c.body, context: null }); // toujours « enabled », côté prestataire, même fuseau
    expect((await meet(C.amis, me())).body).toEqual({ ...before.o.body, context: null }); // le propriétaire : côté gardé, résumé vide aussi
    const viaChat = await ctx(C.amis, ines); // le résumé du fil, par l'autre route : vide aussi
    expectNothingOfGarde(viaChat);
    expect(viaChat.body.context).toBeNull();
  });

  // 29/12 (contrôles de ZOE, C6 et C7) — les trois tests suivants fixent ce que la rencontre lit : le calcul SANS la
  // demande masquée, le même pour les deux. Ailleurs dans ce fichier, demande et propriétaire sont dans le même fuseau,
  // aucune réservation payée ne côtoie la demande masquée, et chacun n'a qu'un côté par fil : rien ne le verrait.
  test('fuseau : demande située dans un AUTRE fuseau, puis masquée — la rencontre prend le fuseau de ce qui reste en ligne, le même pour les deux (celui de la demande masquée ne sort plus)', async () => {
    const base = (await meet(C.sitter, candidate())).body.tz; // fuseau de la zone de test (les trois demandes y sont)
    expect(base).toBeTruthy();
    expect(base).not.toBe('Asia/Tokyo');
    await Post.collection.updateOne({ _id: oid(P.garde) }, { $set: { location: { city: 'Zone test B', lat: 35.68, lng: 139.69 } } });
    try {
      const before = { c: await meet(C.sitter, candidate()), o: await meet(C.sitter, me()) };
      expect(before.c.body.tz).toBe('Asia/Tokyo'); // le fuseau vient de la demande, pas de la ville du propriétaire
      expect(before.o.body.tz).toBe('Asia/Tokyo');
      expect((await ban(P.garde)).status).toBe(200);
      const c = await meet(C.sitter, candidate());
      expectNothingOfGarde(c);
      expect(c.body.context).toMatchObject({ applicationId: String(A.autre), postId: P.autre });
      expect(c.body.tz).toBe(base);
      expect((await meet(C.sitter, me())).body.tz).toBe(base);
      expect(JSON.stringify(c.body)).not.toContain('Tokyo');
      expect((await unban(P.garde)).status).toBe(200);
      expect((await meet(C.sitter, candidate())).body.tz).toBe('Asia/Tokyo'); // remise en ligne : le fuseau de la demande revient
    } finally {
      await Post.collection.updateOne({ _id: oid(P.garde) }, { $set: { location: { city: 'Zone test', lat: -35, lng: -30 } } });
    }
  });

  // C7 (ZOE) — avant, le candidat lisait « réservation payée » et pouvait quand même proposer une rencontre, rattachée
  // à la demande masquée. La rencontre se juge maintenant sur ce que les deux lisent : payé → plus de rencontre à proposer.
  test('réservation PAYÉE sur une autre demande et proposition de prix en attente sur la demande masquée : la rencontre se juge sur ce qui reste (payé → rien à proposer), pour les deux, et le refus est le même à l\'envoi', async () => {
    const now = Date.now(); const bid = OID();
    await Booking.collection.insertOne({
      _id: bid, ownerId, sitterId, petIds: [PET.mina], serviceType: 'pet_sitting', startDate: new Date(`${D(40)}T00:00:00.000Z`), serviceDay: D(40), endDay: D(41),
      status: 'paid', paymentStatus: 'paid', pricing: { totalPrice: 66.66, netPayout: 55.55, currency: 'EUR' }, createdAt: new Date(now - 100000), updatedAt: new Date(now - 100000),
    });
    await setApp(A.autre, { status: 'accepted', bookingId: bid });
    await setApp(A.garde, { priceOffer2211: { offers: [{ amount: 120, currency: 'EUR', status: 'pending', expiresAt: new Date(now + 2 * 86400000) }] } });
    const before = await meet(C.sitter, candidate());
    expect(before.body).toMatchObject({ enabled: true, side: 'provider', canPropose: true, context: { applicationId: String(A.garde), state: 'offer_waiting_provider' } });
    expect((await ban(P.garde)).status).toBe(200);
    const after = await meet(C.sitter, candidate());
    expectNothingOfGarde(after);
    expect(after.body.context).toMatchObject({ applicationId: String(A.autre), state: 'booking_paid' }); // le résumé lu est celui de l'autre demande
    expect(after.body).toMatchObject({ enabled: true, side: 'provider', canPropose: false }); // … et la rencontre est jugée sur lui
    const o = await meet(C.sitter, me());
    expectNothingOfGarde(o);
    expect(o.body).toMatchObject({ side: 'owner', canPropose: false, context: { applicationId: String(A.autre), state: 'booking_paid' } });
    for (const who of [candidate(), me()]) {
      /* eslint-disable no-await-in-loop */
      const sent = await request(app).post(`/pre-meet667/conversation/${C.sitter}`).set(who).send({ day: D(3), time: '10:00', durationMin: 30, placeLabel: 'Parc de la zone test' });
      expect(sent.status).toBe(409);
      expect(sent.body.code).toBe('MEET_ALREADY_BOOKED');
      /* eslint-enable no-await-in-loop */
    }
    expect(await require('../src/models/PreMeet667').countDocuments({})).toBe(0);
    expect((await unban(P.garde)).status).toBe(200);
    expect((await meet(C.sitter, candidate())).body).toEqual(before.body); // remise en ligne : comme avant
  });

  test('demandes CROISÉES entre deux personnes à plusieurs profils, l\'une masquée : la rencontre suit la demande qui reste — un propriétaire et un prestataire, et chacun lit le côté de SON résumé', async () => {
    const now = Date.now();
    await Application.deleteMany({ _id: A.autre });
    // Ines (profil propriétaire) a sa propre demande, et Nicola (profil gardien) y a répondu : chacun est candidat chez l'autre.
    const Y = await Post.create({
      ownerId: inesOwnerId, postType: 'request', body: 'Garde chez Ines', serviceTypes: ['pet_sitting'], dateMode: 'exact', dayOnly: true,
      startDate: new Date(`${D(50)}T00:00:00.000Z`), endDate: new Date(`${D(51)}T00:00:00.000Z`), startDay: D(50), endDay: D(51), location: { city: 'Zone test', lat: -35, lng: -30 },
    });
    try {
      await Application.collection.insertOne({
        _id: OID(), ownerId: inesOwnerId, sitterId: nicolaSitterId, postId: Y._id, petIds: [], serviceType: 'pet_sitting', startDate: new Date(`${D(50)}T00:00:00.000Z`), endDate: new Date(`${D(51)}T00:00:00.000Z`),
        status: 'pending', pricing: { totalPrice: 50, netPayout: 40, currency: 'EUR' }, archivedAt: null, createdAt: new Date(now - 1800000), updatedAt: new Date(now - 1800000),
      });
      const before = { c: await meet(C.sitter, candidate()), o: await meet(C.sitter, me()) };
      expect(before.c.body).toMatchObject({ side: 'provider', context: { applicationId: String(A.garde) } }); // « garde » est la plus récente : elle dit qui garde
      expect(before.o.body).toMatchObject({ side: 'owner', context: { applicationId: String(A.garde) } });
      expect((await ban(P.garde)).status).toBe(200);
      const c = await meet(C.sitter, candidate());
      expectNothingOfGarde(c);
      // C7 (ZOE) : avant, elle lisait « side: provider » avec un résumé où elle est propriétaire. Les deux disent pareil.
      expect(c.body).toMatchObject({ side: 'owner', context: { postId: String(Y._id), viewerSide: 'owner' } }); // SA demande, la seule en ligne entre eux
      const o = await meet(C.sitter, me());
      expectNothingOfGarde(o);
      expect(o.body).toMatchObject({ side: 'provider', context: { postId: String(Y._id), viewerSide: 'provider' } }); // lui y est le gardien
      expect(o.body.tz).toBe(c.body.tz);
      expect((await unban(P.garde)).status).toBe(200);
      expect((await meet(C.sitter, candidate())).body).toEqual(before.c.body); // remise en ligne : les côtés d'avant
      expect((await meet(C.sitter, me())).body).toEqual(before.o.body);
    } finally {
      await Post.deleteMany({ _id: Y._id });
    }
  });

  test('rencontre éteinte (PRE_MEET_667 ≠ on) : 404 comme avant', async () => {
    process.env.PRE_MEET_667 = '';
    try {
      const r = await meet(C.sitter, candidate());
      expect(r.status).toBe(404);
      expect(r.body.code).toBe('PRE_MEET_OFF');
    } finally { process.env.PRE_MEET_667 = 'on'; }
  });
});

// 29/12 (2e contrôle de ZOE) — une rencontre EXISTANTE garde son propriétaire et son prestataire. Le fil, lui, peut
// changer de sens quand la demande est masquée (fil ouvert à l'origine dans l'autre sens, demandes croisées). Lue du côté
// du fil, la rencontre « chez moi » donnait à la candidate l'adresse du domicile avant son accord, l'identifiant de la
// demande masquée et les boutons de l'autre ; le propriétaire, lui, se voyait proposer d'accepter sa propre proposition.
describe('rencontre « chez moi » prévue AVANT le masquage : elle garde son propriétaire et son prestataire', () => {
  const home = (address = '12 rue du Repere-Meet, 75018 Paris') => ({ day: D(3), time: '10:00', durationMin: 30, placeKind: 'home', homeAddress: address });
  const park = { day: D(4), time: '11:00', durationMin: 30, placeLabel: 'Parc de la zone test' };
  const proposeMeet = (conv, who, body) => request(app).post(`/pre-meet667/conversation/${conv}`).set(who).send(body);
  const actMeet = (id, action, who, body = {}) => request(app).post(`/pre-meet667/${id}/${action}`).set(who).send(body);
  const myMeets = async (who) => (await request(app).get('/pre-meet667/mine').set(who)).body.items;
  const PreMeet = () => require('../src/models/PreMeet667');
  const start = async (conv) => {
    const made = await proposeMeet(conv, me(), home());
    expect(made.status).toBe(200);
    expect(made.body.meet).toMatchObject({ side: 'owner', proposedBy: 'owner', placeKind: 'home', postId: P.garde });
    expect(made.body.meet.homeAddress).toContain('Repere-Meet'); // le propriétaire lit toujours SON adresse
    const doc = await PreMeet().findById(made.body.meet.id).lean();
    expect([String(doc.ownerId), String(doc.providerId)]).toEqual([String(ownerId), String(sitterId)]); // la demande dit qui garde
    return { id: made.body.meet.id, address: made.body.meet.homeAddress };
  };
  // La candidate, avant son accord : son côté, les boutons de celle qui répond, rien du domicile.
  const expectCandidate = (r, { postId }) => {
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ enabled: true, side: 'provider', canPropose: false });
    expect(r.body.meet).toMatchObject({
      side: 'provider', proposedBy: 'owner', turn: 'provider', placeKind: 'home', homeAddress: '', postId,
      can: { accept: true, decline: true, reschedule: true, cancel: true, outcome: false },
    });
    expect(JSON.stringify(r.body)).not.toContain('Repere-Meet');
  };
  // Le propriétaire : son côté, son adresse, le lien avec SA demande, et pas de bouton « accepter » sur sa propre proposition.
  const expectOwner = (r, { address }) => {
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ enabled: true, side: 'owner', canPropose: false });
    expect(r.body.meet).toMatchObject({
      side: 'owner', proposedBy: 'owner', turn: 'provider', placeKind: 'home', homeAddress: address, postId: P.garde,
      can: { accept: false, decline: false, reschedule: true, cancel: true, outcome: false },
    });
  };

  test('témoin, fil dans le sens de la demande : avant comme après le masquage, la candidate lit son côté sans l\'adresse et le propriétaire garde la sienne ; l\'adresse ne sort pour elle qu\'à SON accord', async () => {
    const { id, address } = await start(C.sitter);
    expectCandidate(await meet(C.sitter, candidate()), { postId: P.garde });
    expectOwner(await meet(C.sitter, me()), { address });
    expect((await ban(P.garde)).status).toBe(200);
    expectCandidate(await meet(C.sitter, candidate()), { postId: null }); // plus d'identifiant de la demande masquée
    expectOwner(await meet(C.sitter, me()), { address });
    const yes = await actMeet(id, 'accept', candidate());
    expect(yes.status).toBe(200);
    expect(yes.body.meet).toMatchObject({ status: 'ACCEPTED', side: 'provider', homeAddress: address, postId: null }); // l'accord des deux : l'adresse sort
    expect((await meet(C.sitter, candidate())).body).toMatchObject({ side: 'provider', meet: { side: 'provider', homeAddress: address, postId: null } });
  });

  test('fil ouvert à l\'origine dans l\'AUTRE sens (Ines propriétaire ↔ Nicola gardien), seule demande entre eux masquée : la rencontre ne se retourne pas — écran, « mes rencontres », gestes et double appui', async () => {
    await Application.deleteMany({ _id: A.autre }); // « garde » est le seul lien entre ces deux personnes
    const conv = String((await Conversation.collection.insertOne({ ownerId: inesOwnerId, sitterId: nicolaSitterId, friendChat: false, createdAt: new Date(), updatedAt: new Date() })).insertedId);
    try {
      const { id, address } = await start(conv);
      expectCandidate(await meet(conv, candidate()), { postId: P.garde });
      expectOwner(await meet(conv, me()), { address });
      expect((await ban(P.garde)).status).toBe(200);
      // Avant la correction, elle lisait ici « side: owner », l'adresse et l'identifiant de la demande ; lui, « accepter ».
      const c = await meet(conv, candidate());
      expectCandidate(c, { postId: null });
      expectNothingOfGarde(c);
      // Plus aucun lien entre eux dans son résumé : il ne lui reste que « Postuler » sur une AUTRE demande en ligne.
      expect(c.body.context).toMatchObject({ applicationId: null, bookingId: null, nextAction: 'apply', viewerSide: 'provider' });
      expect((await meet(conv, me())).body.context).toBeNull();
      expectOwner(await meet(conv, me()), { address });
      expect(await myMeets(candidate())).toMatchObject([{ id, side: 'provider', homeAddress: '', postId: null }]);
      expect(await myMeets(me())).toMatchObject([{ id, side: 'owner', homeAddress: address, postId: P.garde }]);
      // Les gestes suivent la rencontre : il ne peut pas accepter sa propre proposition…
      const own = await actMeet(id, 'accept', me());
      expect([own.status, own.body.code]).toEqual([409, 'MEET_NOT_ALLOWED']);
      // … son double appui sur « proposer » lui rend la MÊME rencontre, de son côté…
      const again = await proposeMeet(conv, me(), home());
      expect(again.status).toBe(200);
      expect(again.body).toMatchObject({ already: true, meet: { id, side: 'owner', homeAddress: address } });
      // … et si ELLE propose à son tour, une rencontre est déjà en cours : rien de celle-ci ne lui est rendu.
      const hers = await proposeMeet(conv, candidate(), park);
      expect([hers.status, hers.body.code]).toEqual([409, 'MEET_ALREADY_ACTIVE']);
      expect(JSON.stringify(hers.body)).not.toContain('Repere-Meet');
      const no = await actMeet(id, 'decline', candidate());
      expect(no.status).toBe(200);
      expect(no.body.meet).toMatchObject({ status: 'DECLINED', side: 'provider', homeAddress: '', postId: null });
      // Plus de rencontre en cours : chacun garde son côté pour en proposer une autre (masquer ne retourne pas les rôles).
      expect((await meet(conv, candidate())).body).toMatchObject({ side: 'provider', canPropose: true, context: { applicationId: null, bookingId: null } });
      expect((await meet(conv, me())).body).toMatchObject({ side: 'owner', canPropose: true, context: null });
      const refused = await proposeMeet(conv, candidate(), home('3 rue du Repere-Autre, 75011 Paris')); // « chez moi » reste réservé au propriétaire
      expect([refused.status, refused.body.code]).toEqual([400, 'MEET_PLACE_REQUIRED']);
      const next = await proposeMeet(conv, me(), home());
      expect(next.status).toBe(200);
      const doc = await PreMeet().findById(next.body.meet.id).lean();
      expect([String(doc.ownerId), String(doc.providerId), doc.proposedBy]).toEqual([String(ownerId), String(sitterId), 'owner']);
      expect([doc.postId, doc.applicationId]).toEqual([null, null]); // créée après le masquage : rattachée à rien
    } finally {
      await Conversation.collection.deleteOne({ _id: oid(conv) });
    }
  });

  test('demandes CROISÉES, celle de la rencontre masquée : la rencontre garde ses rôles alors que le fil suit l\'autre demande ; une NOUVELLE rencontre, elle, suit la demande qui reste (en base aussi)', async () => {
    const now = Date.now();
    await Application.deleteMany({ _id: A.autre });
    const Y = await Post.create({
      ownerId: inesOwnerId, postType: 'request', body: 'Garde chez Ines', serviceTypes: ['pet_sitting'], dateMode: 'exact', dayOnly: true,
      startDate: new Date(`${D(50)}T00:00:00.000Z`), endDate: new Date(`${D(51)}T00:00:00.000Z`), startDay: D(50), endDay: D(51), location: { city: 'Zone test', lat: -35, lng: -30 },
    });
    try {
      const appY = OID();
      await Application.collection.insertOne({
        _id: appY, ownerId: inesOwnerId, sitterId: nicolaSitterId, postId: Y._id, petIds: [], serviceType: 'pet_sitting', startDate: new Date(`${D(50)}T00:00:00.000Z`), endDate: new Date(`${D(51)}T00:00:00.000Z`),
        status: 'pending', pricing: { totalPrice: 50, netPayout: 40, currency: 'EUR' }, archivedAt: null, createdAt: new Date(now - 1800000), updatedAt: new Date(now - 1800000),
      });
      const { id, address } = await start(C.sitter); // « garde » est la plus récente : Nicola propriétaire, Ines gardienne
      expect((await ban(P.garde)).status).toBe(200);
      const c = await meet(C.sitter, candidate());
      expectCandidate(c, { postId: null });
      expectNothingOfGarde(c);
      expect(c.body.context).toMatchObject({ postId: String(Y._id), viewerSide: 'owner' }); // le résumé du fil, lui, suit SA demande
      expectOwner(await meet(C.sitter, me()), { address });
      // Le double appui du propriétaire lui rend SA rencontre ; elle, si elle propose, apprend seulement qu'une rencontre est en cours.
      const again = await proposeMeet(C.sitter, me(), home());
      expect(again.status).toBe(200);
      expect(again.body).toMatchObject({ already: true, meet: { id, side: 'owner', homeAddress: address } });
      const hers = await proposeMeet(C.sitter, candidate(), park);
      expect([hers.status, hers.body.code]).toEqual([409, 'MEET_ALREADY_ACTIVE']);
      expect(JSON.stringify(hers.body)).not.toContain('Repere-Meet');
      // Deux propositions au même instant (la sienne arrive juste après) : elle reçoit la rencontre déjà posée, lue de SON côté.
      // C'est l'index « une seule rencontre en cours par fil » qui départage : on attend qu'il soit posé (Mongoose le
      // construit en tâche de fond ; dans un ordre de tests aléatoire, ce test peut passer avant la fin de sa construction).
      await PreMeet().createIndexes();
      const spy = jest.spyOn(PreMeet(), 'findOne').mockImplementationOnce(async () => null); // « aucune rencontre en cours », lu un instant trop tôt
      let late;
      try { late = await proposeMeet(C.sitter, candidate(), park); } finally { spy.mockRestore(); }
      expect(late.status).toBe(200);
      expect(late.body).toMatchObject({ already: true, meet: { id, side: 'provider', homeAddress: '', postId: null } });
      expect(JSON.stringify(late.body)).not.toContain('Repere-Meet');
      expect(await PreMeet().countDocuments({})).toBe(1);
      // La rencontre annulée, le fil n'a plus que la demande d'Ines : c'est ELLE la propriétaire de la rencontre suivante.
      expect((await actMeet(id, 'cancel', me())).status).toBe(200);
      expect((await meet(C.sitter, candidate())).body).toMatchObject({ side: 'owner', canPropose: true });
      expect((await meet(C.sitter, me())).body).toMatchObject({ side: 'provider', canPropose: true });
      const next = await proposeMeet(C.sitter, candidate(), home('7 rue du Repere-Ines, 75011 Paris'));
      expect(next.status).toBe(200);
      expect(next.body.meet).toMatchObject({ side: 'owner', proposedBy: 'owner', postId: String(Y._id) });
      const doc = await PreMeet().findById(next.body.meet.id).lean();
      expect([String(doc.ownerId), String(doc.providerId), String(doc.postId), String(doc.applicationId)]).toEqual([String(inesOwnerId), String(nicolaSitterId), String(Y._id), String(appY)]);
      const o = await meet(C.sitter, me()); // lui y est le gardien : pas d'adresse avant son accord
      expect(o.body).toMatchObject({ side: 'provider', meet: { side: 'provider', turn: 'provider', homeAddress: '', postId: String(Y._id), can: { accept: true } } });
      expect(JSON.stringify(o.body)).not.toContain('Repere-Ines');
    } finally {
      await Post.deleteMany({ _id: Y._id });
    }
  });
});

// 29/12 (2e contrôle de ZOE, R1 et R1b) — deux personnes à plusieurs profils. Le résumé de Nicola, connecté en GARDIEN,
// est la demande OUVERTE d'Ines (« Postuler », aucune candidature). Avant, la rencontre prenait son CÔTÉ dans cette
// demande et ses deux IDENTIFIANTS dans le fil (ou dans une demande masquée) : Nicola y était « propriétaire » tout en
// proposant « en prestataire » — l'avis lui revenait, la carte était signée d'Ines et il acceptait sa propre proposition.
describe('demande OUVERTE de l\'autre, sans candidature : son auteur est le propriétaire de la rencontre, celui qui lit « Postuler » le prestataire', () => {
  const park = { day: D(4), time: '11:00', durationMin: 30, placeLabel: 'Parc de la zone test' };
  const home = { day: D(3), time: '10:00', durationMin: 30, placeKind: 'home', homeAddress: '12 rue du Repere-Meet, 75018 Paris' };
  const proposeMeet = (conv, who, body) => request(app).post(`/pre-meet667/conversation/${conv}`).set(who).send(body);
  const actMeet = (id, action, who, body = {}) => request(app).post(`/pre-meet667/${id}/${action}`).set(who).send(body);
  const PreMeet = () => require('../src/models/PreMeet667');
  const Notification = () => require('../src/models/Notification');
  const Message = () => require('../src/models/Message');
  const nicolaAsSitter = () => as(nicolaSitterId, 'sitter');
  const inesAsOwner = () => as(inesOwnerId, 'owner');
  const made = { convs: [], posts: [] };
  const thread = async (o, s) => { const id = String((await Conversation.collection.insertOne({ ownerId: o, sitterId: s, friendChat: false, createdAt: new Date(), updatedAt: new Date() })).insertedId); made.convs.push(id); return id; };
  // La demande d'Ines, en ligne, à laquelle Nicola n'a pas répondu.
  const inesRequest = async (extra = {}) => {
    const id = String((await Post.create({
      ownerId: inesOwnerId, postType: 'request', body: 'Garde chez Ines', serviceTypes: ['pet_sitting'], dateMode: 'exact', dayOnly: true,
      startDate: new Date(`${D(50)}T00:00:00.000Z`), endDate: new Date(`${D(52)}T00:00:00.000Z`), startDay: D(50), endDay: D(52),
      location: { city: 'Zone test', lat: -35.01, lng: -30.01 }, ...extra,
    }))._id);
    made.posts.push(id);
    return id;
  };
  beforeEach(async () => { await Promise.all([Notification().deleteMany({}), Message().deleteMany({})]); await PreMeet().createIndexes(); });
  afterEach(async () => {
    await Conversation.collection.deleteMany({ _id: { $in: made.convs.map(oid) } });
    await Post.deleteMany({ _id: { $in: made.posts.map(oid) } });
    made.convs = []; made.posts = [];
  });

  const CASES = [
    ['la demande de Nicola où Ines a postulé est MASQUÉE, fil ouvert Ines propriétaire ↔ Nicola gardien', async () => {
      await Application.deleteMany({ _id: A.autre });
      expect((await ban(P.garde)).status).toBe(200);
      return thread(inesOwnerId, nicolaSitterId);
    }],
    ['aucune demande masquée, fil ouvert dans l\'AUTRE sens (Nicola propriétaire ↔ Ines gardienne), plus aucune candidature entre eux', async () => {
      await Application.deleteMany({ _id: { $in: [A.garde, A.autre] } });
      return C.sitter;
    }],
    ['témoin : aucune candidature, fil ouvert dans le sens de la demande d\'Ines', async () => {
      await Application.deleteMany({ _id: { $in: [A.garde, A.autre] } });
      return thread(inesOwnerId, nicolaSitterId);
    }],
    ['fil d\'AMIS entre leurs deux profils propriétaires, la demande de Nicola où Ines a postulé est MASQUÉE', async () => {
      await Application.deleteMany({ _id: A.autre });
      expect((await ban(P.garde)).status).toBe(200);
      return C.amis;
    }],
  ];
  test.each(CASES)('%s — Nicola, connecté en gardien, propose : Ines est la propriétaire, elle seule est prévenue et peut accepter', async (_nom, prepare) => {
    const conv = await prepare();
    const p2 = await inesRequest();
    const before = await meet(conv, nicolaAsSitter());
    expect(before.status).toBe(200);
    expect(before.body).toMatchObject({ enabled: true, side: 'provider', canPropose: true, meet: null });
    expect(before.body.context).toMatchObject({ postId: p2, applicationId: null, bookingId: null, nextAction: 'apply', viewerSide: 'provider' });
    // Il n'est pas le propriétaire de cette rencontre : « chez moi » lui est refusé.
    const atHome = await proposeMeet(conv, nicolaAsSitter(), home);
    expect([atHome.status, atHome.body.code]).toEqual([400, 'MEET_PLACE_REQUIRED']);

    const r = await proposeMeet(conv, nicolaAsSitter(), park);
    expect(r.status).toBe(200);
    expect(r.body.meet).toMatchObject({ side: 'provider', proposedBy: 'provider', turn: 'owner', postId: p2, can: { accept: false, decline: false, reschedule: true, cancel: true } });
    const doc = await PreMeet().findById(r.body.meet.id).lean();
    expect({ o: String(doc.ownerId), p: String(doc.providerId), role: doc.providerRole, by: doc.proposedBy, turn: doc.turn, post: String(doc.postId), app: doc.applicationId })
      .toEqual({ o: String(inesOwnerId), p: String(nicolaSitterId), role: 'sitter', by: 'provider', turn: 'owner', post: p2, app: null });
    // L'avis va à Ines, pas à celui qui propose ; la carte du fil est signée de Nicola.
    const notes = await Notification().find({ type: 'pre_meet_proposed' }).select('recipientId recipientRole').lean();
    expect(notes.map((n) => [String(n.recipientId), n.recipientRole])).toEqual([[String(inesOwnerId), 'owner']]);
    const card = await Message().findOne({ conversationId: oid(conv) }).lean();
    expect(String(card.senderId)).toBe(String(nicolaSitterId));

    // Chacun lit SON côté, quel que soit le profil avec lequel il est connecté ; seule Ines peut accepter.
    for (const who of [nicolaAsSitter(), me()]) {
      // eslint-disable-next-line no-await-in-loop
      const mineView = await meet(conv, who);
      expect(mineView.body).toMatchObject({ side: 'provider', canPropose: false, meet: { side: 'provider', can: { accept: false } } });
    }
    for (const who of [inesAsOwner(), candidate()]) {
      // eslint-disable-next-line no-await-in-loop
      const hers = await meet(conv, who);
      expect(hers.body).toMatchObject({ side: 'owner', canPropose: false, meet: { side: 'owner', proposedBy: 'provider', turn: 'owner', postId: p2, can: { accept: true, decline: true } } });
    }
    const refused = await actMeet(r.body.meet.id, 'accept', nicolaAsSitter());
    expect([refused.status, refused.body.code]).toEqual([409, 'MEET_NOT_ALLOWED']);
    const ok = await actMeet(r.body.meet.id, 'accept', inesAsOwner());
    expect(ok.status).toBe(200);
    expect(ok.body.meet).toMatchObject({ side: 'owner', status: 'ACCEPTED' });

    // Sa demande masquée ensuite : Nicola n'en lit plus l'identifiant, Ines garde le lien vers SA demande.
    expect((await ban(p2)).status).toBe(200);
    const after = await meet(conv, nicolaAsSitter());
    expect(after.body.meet).toMatchObject({ side: 'provider', status: 'ACCEPTED', postId: null });
    expect(JSON.stringify(after.body)).not.toContain(p2);
    expect((await meet(conv, inesAsOwner())).body.meet).toMatchObject({ side: 'owner', status: 'ACCEPTED', postId: p2 });
  });

  test('fil d\'amis entre deux profils propriétaires, AUCUNE candidature ni réservation entre eux : la demande ouverte de l\'autre n\'y ouvre pas de rencontre (comme avant : « pas de rencontre ici », proposer = 409)', async () => {
    await Application.deleteMany({ _id: { $in: [A.garde, A.autre] } });
    const p2 = await inesRequest();
    // Le résumé du fil montre bien sa demande à Nicola connecté en gardien (« Postuler »).
    expect((await ctx(C.amis, nicolaAsSitter())).body.context).toMatchObject({ postId: p2, nextAction: 'apply', viewerSide: 'provider' });
    for (const who of [nicolaAsSitter(), me(), inesAsOwner(), candidate()]) {
      // eslint-disable-next-line no-await-in-loop
      const screen = await meet(C.amis, who);
      expect(screen.status).toBe(200);
      expect(screen.body).toEqual({ enabled: false, reason: 'MEET_NOT_AVAILABLE' });
    }
    const r = await proposeMeet(C.amis, nicolaAsSitter(), park);
    expect([r.status, r.body.code]).toEqual([409, 'MEET_NOT_AVAILABLE']);
    expect(await PreMeet().countDocuments({ conversationId: oid(C.amis) })).toBe(0);
    expect(await Notification().countDocuments({ type: 'pre_meet_proposed' })).toBe(0);
  });

  test('une candidature EN LIGNE dit déjà qui est qui : une autre demande ouverte n\'y change rien, même quand la candidate lit le fil avec un autre de ses profils (promeneuse)', async () => {
    // Ines a postulé en GARDIENNE à la garde de Rex (en ligne). Elle a aussi un profil promeneuse, et la balade de Rex
    // lui est ouverte (« Postuler ») : c'est la candidature qui fait foi, pas le profil connecté ni la demande ouverte.
    const inesWalkerId = (await Walker.collection.insertOne({ status: 'active', verified: true, appLocale: 'fr', language: 'fr', country: 'FR', currency: 'EUR', createdAt: new Date(), name: 'Ines', email: 'ines-ctx2812@example.test', location: { type: 'Point', coordinates: [-30.01, -35.01], city: 'Zone test' } })).insertedId;
    try {
      const inesAsWalker = as(inesWalkerId, 'walker');
      const screen = await meet(C.sitter, inesAsWalker);
      expect(screen.body).toMatchObject({ enabled: true, side: 'provider', canPropose: true, meet: null, context: { applicationId: String(A.garde), postId: P.garde, viewerSide: 'provider' } });
      const r = await proposeMeet(C.sitter, inesAsWalker, park);
      expect(r.status).toBe(200);
      expect(r.body.meet).toMatchObject({ side: 'provider', proposedBy: 'provider', turn: 'owner' });
      const doc = await PreMeet().findById(r.body.meet.id).lean();
      expect({ o: String(doc.ownerId), p: String(doc.providerId), role: doc.providerRole, by: doc.proposedBy, app: String(doc.applicationId) })
        .toEqual({ o: String(ownerId), p: String(sitterId), role: 'sitter', by: 'provider', app: String(A.garde) });
      const notes = await Notification().find({ type: 'pre_meet_proposed' }).select('recipientId recipientRole').lean();
      expect(notes.map((n) => [String(n.recipientId), n.recipientRole])).toEqual([[String(ownerId), 'owner']]);
    } finally {
      await Walker.collection.deleteOne({ _id: inesWalkerId });
    }
  });

  // 3e contrôle de ZOE (B1) — la pastille « non lu » du fil va à la PERSONNE, à la place qu'elle occupe dans le FIL, pas au
  // côté de la rencontre. `o` = la place « propriétaire » du fil (ownerUnreadCount), `p` = sa place « prestataire ».
  const counters = async (conv) => {
    const c = await Conversation.findById(conv).lean();
    if (c.friendChat === true) return Object.fromEntries((c.participants || []).map((x) => [String(x.userId), x.unreadCount || 0]));
    return { o: c.ownerUnreadCount || 0, p: c.sitterUnreadCount || 0 };
  };
  const zero = async (conv) => {
    await Conversation.collection.updateOne({ _id: oid(conv), friendChat: { $ne: true } }, { $set: { ownerUnreadCount: 0, sitterUnreadCount: 0 } });
    await Conversation.collection.updateOne({ _id: oid(conv), friendChat: true }, { $set: { 'participants.$[].unreadCount': 0 } });
  };
  // La liste des conversations elle-même (ce que chacun voit, avec chacun de ses profils) est lue dans
  // tests/meetUnreadSeat2912.test.js : elle fusionne les fils entre deux mêmes personnes, donc jamais ici.

  test('PASTILLE « non lu » — fil ouvert dans l\'AUTRE sens (Nicola propriétaire ↔ Ines gardienne) : Nicola, en gardien, propose pour la demande ouverte d\'Ines → la pastille s\'allume chez Ines, pas chez lui ; quand Ines accepte, elle s\'allume chez Nicola', async () => {
    await Application.deleteMany({ _id: { $in: [A.garde, A.autre] } });
    const conv = C.sitter; // place « propriétaire » du fil : Nicola ; place « prestataire » : Ines
    await zero(conv);
    await inesRequest();
    const r = await proposeMeet(conv, nicolaAsSitter(), park);
    expect(r.status).toBe(200);
    const doc = await PreMeet().findById(r.body.meet.id).lean();
    // Les rôles de la rencontre sont l'inverse de ceux du fil.
    expect({ o: String(doc.ownerId), p: String(doc.providerId) }).toEqual({ o: String(inesOwnerId), p: String(nicolaSitterId) });
    expect(await counters(conv)).toEqual({ o: 0, p: 1 });
    // Ines accepte : c'est Nicola qui est prévenu, à SA place dans le fil.
    expect((await actMeet(r.body.meet.id, 'accept', inesAsOwner())).status).toBe(200);
    expect(await counters(conv)).toEqual({ o: 1, p: 1 });
  });

  test('PASTILLE « non lu » — règle du 18/12 : candidature EN LIGNE d\'Ines chez Nicola, fil ouvert dans l\'autre sens (Ines propriétaire ↔ Nicola gardien) : Nicola, en propriétaire, propose → la pastille s\'allume chez Ines', async () => {
    const conv = await thread(inesOwnerId, nicolaSitterId); // place « propriétaire » du fil : Ines ; place « prestataire » : Nicola
    const r = await proposeMeet(conv, me(), park);
    expect(r.status).toBe(200);
    const doc = await PreMeet().findById(r.body.meet.id).lean();
    expect({ o: String(doc.ownerId), p: String(doc.providerId), by: doc.proposedBy }).toEqual({ o: String(ownerId), p: String(sitterId), by: 'owner' });
    expect(await counters(conv)).toEqual({ o: 1, p: 0 });
  });

  // Témoins : là où les rôles de la rencontre sont ceux du fil, et dans un fil d'amis, rien ne change.
  test.each([
    ['fil dans le sens de la demande ouverte d\'Ines (Ines propriétaire ↔ Nicola gardien), Nicola gardien propose', async () => {
      await Application.deleteMany({ _id: { $in: [A.garde, A.autre] } });
      await inesRequest();
      const conv = await thread(inesOwnerId, nicolaSitterId);
      return { conv, who: nicolaAsSitter(), after: { o: 1, p: 0 } };
    }],
    ['candidature d\'Ines chez Nicola, fil dans le même sens (Nicola propriétaire ↔ Ines gardienne), Ines gardienne propose', async () => (
      { conv: C.sitter, who: candidate(), after: { o: 1, p: 0 } }
    )],
    ['la même, Nicola propriétaire propose', async () => (
      { conv: C.sitter, who: me(), after: { o: 0, p: 1 } }
    )],
    ['fil d\'AMIS entre leurs deux profils propriétaires, Nicola gardien propose pour la demande ouverte d\'Ines', async () => {
      await Application.deleteMany({ _id: A.autre });
      expect((await ban(P.garde)).status).toBe(200);
      await inesRequest();
      return { conv: C.amis, who: nicolaAsSitter(), after: { [String(ownerId)]: 0, [String(inesOwnerId)]: 1 } };
    }],
  ])('PASTILLE « non lu », témoin — %s : comme avant', async (_nom, prepare) => {
    const { conv, who, after } = await prepare();
    await zero(conv);
    const r = await proposeMeet(conv, who, park);
    expect(r.status).toBe(200);
    expect(await counters(conv)).toEqual(after);
  });

  test('PASTILLE « non lu », garde — la place de l\'autre dans le fil ne se lit pas à l\'instant : la proposition passe quand même, et la pastille suit le côté de la rencontre (comme avant)', async () => {
    await Application.deleteMany({ _id: { $in: [A.garde, A.autre] } });
    await inesRequest();
    const conv = await thread(inesOwnerId, nicolaSitterId);
    const identity = require('../src/utils/conversationIdentity599');
    const real = identity.sideOf;
    const spy = jest.spyOn(identity, 'sideOf').mockImplementation((c, ids) => {
      if ([...(ids || [])].map(String).includes(String(inesOwnerId))) throw new Error('place illisible');
      return real(c, ids);
    });
    let r;
    try { r = await proposeMeet(conv, nicolaAsSitter(), park); } finally { spy.mockRestore(); }
    expect(r.status).toBe(200);
    expect(r.body.meet).toMatchObject({ side: 'provider', proposedBy: 'provider', turn: 'owner' });
    expect(await counters(conv)).toEqual({ o: 1, p: 0 });
    const notes = await Notification().find({ type: 'pre_meet_proposed' }).select('recipientId').lean();
    expect(notes.map((n) => String(n.recipientId))).toEqual([String(inesOwnerId)]);
  });

  // 3e contrôle de ZOE (ses versions E1 et E2, restées vertes) : la règle vaut aussi pour un promeneur, et aussi quand
  // le lecteur est DÉJÀ le prestataire du fil sous un autre de ses profils.
  test('lecteur connecté en PROMENEUR dans un fil ouvert avec son profil GARDIEN, balade ouverte de l\'autre : le prestataire de la rencontre est son profil connecté (promeneur), pas celui du fil', async () => {
    await Application.deleteMany({ _id: { $in: [A.garde, A.autre] } });
    const nicolaWalkerId = (await Walker.collection.insertOne({ status: 'active', verified: true, appLocale: 'fr', language: 'fr', country: 'FR', currency: 'EUR', createdAt: new Date(), name: 'Nicola', email: 'nicola-ctx2812@example.test', location: { type: 'Point', coordinates: [-30, -35], city: 'Zone test' } })).insertedId;
    try {
      const nicolaAsWalker = as(nicolaWalkerId, 'walker');
      const conv = await thread(inesOwnerId, nicolaSitterId);
      const pb = await inesRequest({ serviceTypes: ['dog_walking'], body: 'Balade chez Ines', startDate: new Date(`${D(50)}T00:00:00.000Z`), endDate: new Date(`${D(50)}T00:00:00.000Z`), endDay: D(50) });
      const before = await meet(conv, nicolaAsWalker);
      expect(before.body).toMatchObject({ enabled: true, side: 'provider', canPropose: true, meet: null, context: { postId: pb, nextAction: 'apply', viewerSide: 'provider' } });
      const r = await proposeMeet(conv, nicolaAsWalker, park);
      expect(r.status).toBe(200);
      expect(r.body.meet).toMatchObject({ side: 'provider', proposedBy: 'provider', turn: 'owner', postId: pb });
      const doc = await PreMeet().findById(r.body.meet.id).lean();
      expect({ o: String(doc.ownerId), p: String(doc.providerId), role: doc.providerRole, by: doc.proposedBy, post: String(doc.postId) })
        .toEqual({ o: String(inesOwnerId), p: String(nicolaWalkerId), role: 'walker', by: 'provider', post: pb });
      const notes = await Notification().find({ type: 'pre_meet_proposed' }).select('recipientId recipientRole').lean();
      expect(notes.map((n) => [String(n.recipientId), n.recipientRole])).toEqual([[String(inesOwnerId), 'owner']]);
      // Aucun de ses trois profils n'accepte sa propre proposition ; Ines, oui.
      for (const who of [nicolaAsWalker, nicolaAsSitter(), me()]) {
        // eslint-disable-next-line no-await-in-loop
        const refused = await actMeet(r.body.meet.id, 'accept', who);
        expect([refused.status, refused.body.code]).toEqual([409, 'MEET_NOT_ALLOWED']);
      }
      expect((await actMeet(r.body.meet.id, 'accept', inesAsOwner())).status).toBe(200);
    } finally {
      await Walker.collection.deleteOne({ _id: nicolaWalkerId });
    }
  });

  test('PROMENEUR devant une balade ouverte, plus aucune candidature entre eux : il propose en promeneur, le propriétaire de la balade est prévenu et peut seul accepter', async () => {
    await Application.deleteMany({ _id: A.balade });
    await Booking.deleteMany({ _id: B.balade });
    const malo = () => as(walkerId, 'walker');
    const before = await meet(C.walker, malo());
    expect(before.body).toMatchObject({ enabled: true, side: 'provider', canPropose: true, meet: null });
    expect(before.body.context).toMatchObject({ postId: P.balade, applicationId: null, bookingId: null, nextAction: 'apply', viewerSide: 'provider' });
    const r = await proposeMeet(C.walker, malo(), park);
    expect(r.status).toBe(200);
    expect(r.body.meet).toMatchObject({ side: 'provider', proposedBy: 'provider', turn: 'owner', postId: P.balade });
    const doc = await PreMeet().findById(r.body.meet.id).lean();
    expect({ o: String(doc.ownerId), p: String(doc.providerId), role: doc.providerRole, by: doc.proposedBy, post: String(doc.postId) })
      .toEqual({ o: String(ownerId), p: String(walkerId), role: 'walker', by: 'provider', post: P.balade });
    const notes = await Notification().find({ type: 'pre_meet_proposed' }).select('recipientId recipientRole').lean();
    expect(notes.map((n) => [String(n.recipientId), n.recipientRole])).toEqual([[String(ownerId), 'owner']]);
    expect((await meet(C.walker, me())).body).toMatchObject({ side: 'owner', meet: { side: 'owner', can: { accept: true } } });
    expect((await meet(C.walker, malo())).body).toMatchObject({ side: 'provider', meet: { side: 'provider', can: { accept: false } } });
  });

  test('garde : la demande ouverte ne se lit pas à l\'instant — le côté suit les deux identifiants du fil et la rencontre n\'est rattachée à aucune demande (jamais un côté d\'un calcul avec les identifiants d\'un autre)', async () => {
    await Application.deleteMany({ _id: { $in: [A.garde, A.autre] } });
    const p2 = await inesRequest();
    const unreadable = () => jest.spyOn(Post, 'findById').mockImplementationOnce(() => ({ select: () => ({ lean: async () => null }) }));
    let spy = unreadable();
    let screen;
    try { screen = await meet(C.sitter, nicolaAsSitter()); } finally { spy.mockRestore(); }
    expect(screen.status).toBe(200);
    expect(screen.body).toMatchObject({ enabled: true, side: 'owner', canPropose: true, meet: null, context: null });
    expect(JSON.stringify(screen.body)).not.toContain(p2);
    spy = unreadable();
    let r;
    try { r = await proposeMeet(C.sitter, nicolaAsSitter(), park); } finally { spy.mockRestore(); }
    expect(r.status).toBe(200);
    expect(r.body.meet).toMatchObject({ side: 'owner', proposedBy: 'owner', turn: 'provider', postId: null });
    const doc = await PreMeet().findById(r.body.meet.id).lean();
    expect({ o: String(doc.ownerId), p: String(doc.providerId), by: doc.proposedBy, post: doc.postId }).toEqual({ o: String(ownerId), p: String(sitterId), by: 'owner', post: null });
    const notes = await Notification().find({ type: 'pre_meet_proposed' }).select('recipientId recipientRole').lean();
    expect(notes.map((n) => [String(n.recipientId), n.recipientRole])).toEqual([[String(sitterId), 'sitter']]);
    expect(JSON.stringify(r.body)).not.toContain(p2);
  });
});

describe('une réservation existe : en cours, elle continue de s\'afficher des deux côtés ; close, elle ne garde plus rien de la demande', () => {
  test('demande masquée par la modération après la réservation : promeneur et propriétaire lisent le même résumé qu\'avant', async () => {
    const before = { w: await ctx(C.walker, as(walkerId, 'walker')), o: await ctx(C.walker, me()) };
    expect(before.w.body.context).toMatchObject({ bookingId: String(B.balade), postId: P.balade, state: 'booking_waiting_payment', nextAction: 'view_booking', price: { amount: 20 } });
    expect(before.o.body.context).toMatchObject({ bookingId: String(B.balade), nextAction: 'pay', price: { amount: 24 } });
    const meetBefore = { w: await meet(C.walker, as(walkerId, 'walker')), o: await meet(C.walker, me()) };
    expect(meetBefore.w.body.context).toEqual(before.w.body.context); // l'écran de la rencontre rend le même résumé
    expect((await ban(P.balade)).status).toBe(200);
    expect((await ctx(C.walker, as(walkerId, 'walker'))).body).toEqual(before.w.body);
    expect((await ctx(C.walker, me())).body).toEqual(before.o.body);
    expect((await meet(C.walker, as(walkerId, 'walker'))).body).toEqual(meetBefore.w.body);
    expect((await meet(C.walker, me())).body).toEqual(meetBefore.o.body);
  });

  // C8 (ZOE) — avant, une réservation close gardait au promeneur l'identifiant de la demande, son lieu, le nombre et le
  // type de ses animaux, ses heures. Elle reste dans son résumé par ses PROPRES champs (jour, prix, animal, « voir »).
  test('réservation ANNULÉE, REFUSÉE ou REMBOURSÉE sur une demande masquée : le promeneur garde sa réservation close, sans plus rien de la demande ; le propriétaire lit comme avant', async () => {
    await Post.collection.updateOne({ _id: oid(P.balade) }, { $set: { animalCount: 3, animalTypes: ['dog', 'cat'], serviceLocation: 'meeting_point', placeChosen667: true, timeFrom: '07:15', timeTo: '08:45' } });
    try {
      for (const status of ['cancelled', 'rejected', 'refunded']) {
        /* eslint-disable no-await-in-loop */
        await Post.collection.updateOne({ _id: oid(P.balade) }, { $set: { hidden: false, bannedAt: null } });
        await Booking.collection.updateOne({ _id: B.balade }, { $set: { status } });
        const online = await ctx(C.walker, as(walkerId, 'walker')); // témoin, demande en ligne : la demande est dans le résumé
        expect(online.body.context).toMatchObject({ bookingId: String(B.balade), postId: P.balade, applicationId: String(A.balade), state: 'booking_closed', animalCount: 3, animalTypes: ['dog', 'cat'], serviceLocation: 'meeting_point', placeChosen667: true });
        const owner = await ctx(C.walker, me());
        expect((await ban(P.balade)).status).toBe(200);
        const w = await ctx(C.walker, as(walkerId, 'walker'));
        expect(w.status).toBe(200);
        expect(w.body.context).toMatchObject({ bookingId: String(B.balade), postId: null, applicationId: null, state: 'booking_closed', nextAction: 'view_booking', viewerSide: 'provider', price: { amount: 20 }, petNames: [REX], animalCount: 1, animalTypes: [], others: 0 });
        expect(w.body.context.serviceLocation).toBeUndefined();
        expect(w.body.context.placeChosen667).toBeUndefined();
        expect(JSON.stringify(w.body)).not.toMatch(new RegExp(`${P.balade}|${String(A.balade)}|07:15|08:45|meeting_point`));
        expect((await meet(C.walker, as(walkerId, 'walker'))).body.context).toEqual(w.body.context); // l'écran de la rencontre : pareil
        expect((await ctx(C.walker, me())).body).toEqual(owner.body); // le propriétaire : son résumé, inchangé (réservation close, rien à choisir)
        expect((await meet(C.walker, me())).body.context).toMatchObject({ bookingId: String(B.balade), postId: null, viewerSide: 'owner' }); // … et sur la rencontre, ce que l'autre lit aussi
        /* eslint-enable no-await-in-loop */
      }
    } finally {
      await Post.collection.updateOne({ _id: oid(P.balade) }, { $set: { animalCount: 0, animalTypes: [], serviceLocation: 'at_owner', placeChosen667: null, timeFrom: '', timeTo: '' } });
    }
  });
});

describe('ce qui ne change pas', () => {
  test('une personne étrangère au fil 403, fil inconnu 404, sans jeton 401', async () => {
    expect((await ctx(C.sitter, as(otherOwnerId, 'owner'))).status).toBe(403);
    expect((await ctx(C.sitter, as(walkerId, 'walker'))).status).toBe(403);
    expect((await ctx(new mongoose.Types.ObjectId().toString(), candidate())).status).toBe(404);
    expect((await request(app).get(`/conversations/${C.sitter}/context0812`).set(APP)).status).toBe(401);
  });

  test('demande en ligne à laquelle le promeneur n\'a pas répondu : le bouton « Postuler » sort toujours, jamais sur une demande masquée', async () => {
    await Application.deleteMany({ _id: A.balade });
    await Booking.deleteMany({ _id: B.balade });
    const open = await ctx(C.walker, as(walkerId, 'walker'));
    expect(open.body.context).toMatchObject({ postId: P.balade, state: 'request_open', nextAction: 'apply' });
    expect((await ban(P.balade)).status).toBe(200);
    expect((await ctx(C.walker, as(walkerId, 'walker'))).body.context).toBeNull();
  });
});
