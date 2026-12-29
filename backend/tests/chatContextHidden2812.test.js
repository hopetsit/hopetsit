// 28/12/2026 (relevé du contrôle de ZOE sur les fuites de modération) — LE RÉSUMÉ D'UN FIL SUR UNE DEMANDE MASQUÉE.
// `GET /conversations/:id/context0812` rendait encore au candidat d'avant le masquage le créneau, le prix et les
// animaux d'une demande masquée (par la modération, ou parce qu'elle attend l'ouverture de l'app), alors que
// GET /posts/by-id/:id lui répond 404.
// Règle : tant qu'aucune réservation n'existe, la candidature d'une demande masquée ne sort plus du résumé côté
// candidat. Le propriétaire garde son résumé, à l'identique ; une réservation existante continue de s'afficher.
// Le MÊME résumé est renvoyé par l'écran de la rencontre (GET /pre-meet667/conversation/:id, champ `context`) : même
// règle ; la rencontre elle-même (qui est le propriétaire, peut-on proposer, fuseau) marche comme avant.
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
    const INTERNAL = /hidden|masked|internal|shown|2812/i; // rien de ce que la règle lit ou pose ne sort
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

  test('même règle que la lecture : GET /posts/by-id/:id répond 404 au candidat, et le résumé ne lui rend plus la demande', async () => {
    expect((await ban(P.garde)).status).toBe(200);
    expect((await request(app).get(`/posts/by-id/${P.garde}`).set(candidate())).status).toBe(404);
    expectNothingOfGarde(await ctx(C.sitter, candidate()));
  });

  test('le propriétaire garde son résumé, à l\'identique, sur sa demande masquée par la modération', async () => {
    const before = await ctx(C.sitter, me());
    expect(before.body.context.postId).toBe(P.garde);
    expect((await ban(P.garde)).status).toBe(200);
    const after = await ctx(C.sitter, me());
    expect(after.status).toBe(200);
    expect(after.body).toEqual(before.body);
    expect(after.body.context).toMatchObject({ nextAction: 'choose', price: { amount: TOTAL }, petNames: [REX], others: 1 });
  });

  test('le propriétaire s\'entend par PERSONNE, comme tout le chat : avec son profil gardien il lit toujours le résumé de SA demande masquée', async () => {
    const other = as(nicolaSitterId, 'sitter');
    const before = await ctx(C.sitter, other);
    expect(before.status).toBe(200);
    expect(before.body.context).toEqual((await ctx(C.sitter, me())).body.context); // le même résumé qu'avec son profil propriétaire
    expect(before.body.context).toMatchObject({ applicationId: String(A.garde), viewerSide: 'owner', price: { amount: TOTAL }, petNames: [REX] });
    expect((await ban(P.garde)).status).toBe(200);
    expect((await ctx(C.sitter, other)).body).toEqual(before.body);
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
    expect((await ctx(C.sitter, me())).body).toEqual(before.body);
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
    expect((await ctx(C.walker, me())).body).toEqual(before.body); // le propriétaire : comme avant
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

describe('écran de la rencontre (GET /pre-meet667/conversation/:id) : même résumé, même règle, et la rencontre marche comme avant', () => {
  test('demande masquée : le candidat ne lit plus rien d\'elle ; côté, droit de proposer et fuseau ne bougent pas ; le propriétaire lit comme avant', async () => {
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
    expect((await meet(C.sitter, me())).body).toEqual(before.o.body);
  });

  test('fil d\'amis entre deux profils propriétaires, seule demande entre eux masquée : la rencontre reste ouverte des deux côtés (qui garde vient du calcul complet), le résumé du candidat est vide', async () => {
    await Application.deleteMany({ _id: A.autre }); // la candidature « garde » est le seul lien entre ces deux personnes
    const ines = as(inesOwnerId, 'owner'); // son profil propriétaire : c'est pourtant elle qui garde, sur cette demande
    const before = { c: await meet(C.amis, ines), o: await meet(C.amis, me()) };
    expect(before.c.body).toMatchObject({ enabled: true, side: 'provider', canPropose: true, context: { applicationId: String(A.garde), viewerSide: 'provider', petNames: [REX] } });
    expect(before.o.body).toMatchObject({ enabled: true, side: 'owner', canPropose: true, context: { applicationId: String(A.garde), viewerSide: 'owner' } });
    expect((await ban(P.garde)).status).toBe(200);
    const c = await meet(C.amis, ines);
    expectNothingOfGarde(c);
    expect(c.body).toEqual({ ...before.c.body, context: null }); // toujours « enabled », côté prestataire, même fuseau
    expect((await meet(C.amis, me())).body).toEqual(before.o.body);
    const viaChat = await ctx(C.amis, ines); // le résumé du fil, par l'autre route : vide aussi
    expectNothingOfGarde(viaChat);
    expect(viaChat.body.context).toBeNull();
  });

  // 29/12 (contrôle de ZOE) — les trois tests suivants gardent ce que la rencontre lit dans le calcul COMPLET. Sans eux,
  // une variante qui lisait le résumé filtré passait au vert : ailleurs dans ce fichier, demande et propriétaire sont
  // dans le même fuseau, aucune réservation payée ne côtoie la demande masquée, et chacun n'a qu'un côté par fil.
  test('fuseau : demande située dans un AUTRE fuseau que son propriétaire, puis masquée — la rencontre ne change de fuseau pour personne', async () => {
    await Post.collection.updateOne({ _id: oid(P.garde) }, { $set: { location: { city: 'Zone test B', lat: 35.68, lng: 139.69 } } });
    try {
      const before = { c: await meet(C.sitter, candidate()), o: await meet(C.sitter, me()) };
      expect(before.c.body.tz).toBe('Asia/Tokyo'); // le fuseau vient de la demande, pas de la ville du propriétaire
      expect(before.o.body.tz).toBe('Asia/Tokyo');
      expect((await ban(P.garde)).status).toBe(200);
      const c = await meet(C.sitter, candidate());
      expectNothingOfGarde(c);
      expect(c.body.context).toMatchObject({ applicationId: String(A.autre), postId: P.autre });
      expect(c.body.tz).toBe('Asia/Tokyo');
      expect((await meet(C.sitter, me())).body.tz).toBe('Asia/Tokyo');
    } finally {
      await Post.collection.updateOne({ _id: oid(P.garde) }, { $set: { location: { city: 'Zone test', lat: -35, lng: -30 } } });
    }
  });

  // Comportement d'AVANT la correction, conservé tel quel : proposer une rencontre sur une demande masquée est une
  // décision à part, qui revient à Daniel (notée dans APRES_PAUSE_675.md). Ce test dit seulement que le masquage du
  // RÉSUMÉ ne déplace pas ce droit sans qu'on l'ait décidé.
  test('réservation PAYÉE sur une autre demande et proposition de prix en attente sur la demande masquée : le droit de proposer une rencontre ne bouge pas avec le masquage', async () => {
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
    expect(after.body).toMatchObject({ enabled: true, side: 'provider', canPropose: true }); // … et la rencontre, elle, est jugée comme avant
    expect((await meet(C.sitter, me())).body).toMatchObject({ side: 'owner', canPropose: true, context: { applicationId: String(A.garde) } });
  });

  test('demandes CROISÉES entre deux personnes à plusieurs profils, l\'une masquée : dans la rencontre il reste un propriétaire et un prestataire', async () => {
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
      expect(c.body.context).toMatchObject({ postId: String(Y._id) }); // elle lit le résumé de SA demande, la seule qui lui reste
      expect(c.body.side).toBe('provider'); // … mais la rencontre garde les côtés d'avant : sinon les deux seraient « propriétaire »
      expect((await meet(C.sitter, me())).body).toMatchObject({ side: 'owner', context: { applicationId: String(A.garde) } });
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

describe('une réservation existe : elle continue de s\'afficher, des deux côtés', () => {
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

  test('réservation annulée sur une demande masquée : le promeneur garde l\'accès à sa réservation close', async () => {
    await Booking.collection.updateOne({ _id: B.balade }, { $set: { status: 'cancelled' } });
    expect((await ban(P.balade)).status).toBe(200);
    const w = await ctx(C.walker, as(walkerId, 'walker'));
    expect(w.body.context).toMatchObject({ bookingId: String(B.balade), state: 'booking_closed', nextAction: 'view_booking' });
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
