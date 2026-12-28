// 28/12/2026 (relevé du contrôle de ZOE sur les fuites de modération) — L'ESTIMATION DE PRIX D'UNE DEMANDE MASQUÉE.
// `POST /pricing/estimate { postId }` ne regardait pas `hidden` : un gardien, un promeneur ou un autre propriétaire qui
// connaissait l'identifiant d'une demande masquée (par la modération, ou parce qu'elle attend l'ouverture de l'app)
// recevait encore le prix fixé par le propriétaire et la durée de la demande, alors que GET /posts/by-id/:id répond 404.
// Règle : pour un tiers, cette demande n'existe pas (404, même réponse que la lecture) ; son propriétaire garde son
// estimation, à l'identique.
// VRAIE base Mongo en mémoire, VRAIES routes (/pricing/estimate, /posts/by-id, /admin/posts/:id/ban et /unban), vrai
// contrôle du jeton, zone fictive (lat −35 / lng −30), aucun réseau, aucun e-mail réel. Chaque test repart du même état
// (beforeEach) : le fichier passe aussi avec `--randomize`.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
process.env.POSTAL_GEOCODE = 'off';

const mockPush = jest.fn(async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] }));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: (m) => mockPush(m) }) }));
jest.mock('../src/sockets/emitter', () => ({ emitToUser: jest.fn(), isUserOnline: () => false }));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async () => ({ messageId: 'capté' })), sendTemplatedEmail: jest.fn(async () => ({})) };
});
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));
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

// Deux repères que rien d'autre n'écrit : le prix fixé par le propriétaire, et une durée (9 jours) qu'aucun autre
// calcul de ce fichier ne donne.
const PRIX = 137.31;
const JOURS = 9;
// Une réservation directe compte les tranches de 24 h entre le début et la fin de la demande : 8 pour ces dates.
const JOURS_DIRECT = JOURS - 1;
const GONE = { error: 'Post is no longer available.' };

let mongo; let app; let Post; let Owner; let Sitter; let Walker;
let ownerId; let otherOwnerId; let sitterId; let walkerId; let sameSitterId;
const P = {}; // fixe (prix fixé par le propriétaire), ouverte (sans prix : le tarif du gardien s'applique)

const as = (id, role) => ({ ...APP, authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });
const ADMIN = { authorization: `Bearer ${jwt.sign({ id: 'admin-prix-2812', role: 'admin' }, process.env.JWT_SECRET)}` };
const me = () => as(ownerId, 'owner');
// Les tiers : gardien, promeneur, autre propriétaire, et le profil GARDIEN de la même personne que le propriétaire
// (un tiers pour une demande masquée, comme pour le j'aime et le commentaire).
const others = () => [as(sitterId, 'sitter'), as(walkerId, 'walker'), as(otherOwnerId, 'owner'), as(sameSitterId, 'sitter')];
const estimate = (who, body) => request(app).post('/pricing/estimate').set(who).send(body);
// Toutes les formes d'appel de la route (contrôle de ZOE du 28/12 : une garde qui ne couvrirait qu'un chemin, ou qui
// sauterait dès que l'appel précise autre chose, doit faire rougir ce fichier). `direct: true` = aperçu d'une
// réservation directe : ce chemin répond AVANT le prix fixé et rendrait la durée de la demande.
const shapes = (id) => [
  { postId: id },
  { postId: id, serviceType: 'pet_sitting' },
  { postId: id, serviceType: 'dog_walking' },
  { postId: id, rate: 20 },
  { postId: id, rate: 55 },
  { postId: id, unit: 'day' },
  { postId: id, currency: 'USD' },
  { postId: id, durationMinutes: 30 },
  { postId: id, providerId: String(sitterId), providerRole: 'sitter' },
  { postId: id, providerId: String(walkerId), providerRole: 'walker' },
  { postId: id, direct: true, providerId: String(sitterId), providerRole: 'sitter' },
  { postId: id, direct: true, providerId: String(walkerId), providerRole: 'walker', petCount: 2 },
];
const ban = (id) => request(app).post(`/admin/posts/${id}/ban`).set(ADMIN).send({ reason: 'Coordonnées dans le texte' });
const unban = (id) => request(app).post(`/admin/posts/${id}/unban`).set(ADMIN).send({ reason: 'Texte corrigé' });
const raw = (id) => Post.findById(id).lean();
// Refus : 404, la réponse de la lecture, et rien de la demande (ni le prix, ni la durée, ni un champ de l'estimation).
const expectGone = (r) => {
  expect(r.status).toBe(404);
  expect(r.body).toEqual(GONE);
  expect(JSON.stringify(r.body)).not.toMatch(/137\.31|unitRate|ownerTotal|quantity|"days"|rateSource/);
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Post = require('../src/models/Post'); Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  const zone = (lng, lat) => ({ type: 'Point', coordinates: [lng, lat], city: 'Zone test' });
  const base = { status: 'active', verified: true, appLocale: 'fr', language: 'fr', country: 'FR', currency: 'EUR', createdAt: new Date() };
  ownerId = (await Owner.collection.insertOne({ ...base, name: 'Nicola', firstName: 'Nicola', email: 'nicola-prix2812@example.test', location: zone(-30, -35) })).insertedId;
  otherOwnerId = (await Owner.collection.insertOne({ ...base, name: 'Brenda', firstName: 'Brenda', email: 'brenda-prix2812@example.test', location: zone(-30.02, -35.02) })).insertedId;
  sitterId = (await Sitter.collection.insertOne({ ...base, name: 'Ines', email: 'ines-prix2812@example.test', dailyRate: 20, location: zone(-30.01, -35.01) })).insertedId;
  walkerId = (await Walker.collection.insertOne({ ...base, name: 'Malo', email: 'malo-prix2812@example.test', location: zone(-30.01, -35.01) })).insertedId;
  sameSitterId = (await Sitter.collection.insertOne({ ...base, name: 'Nicola', email: 'nicola-prix2812@example.test', dailyRate: 25, location: zone(-30, -35) })).insertedId;

  app = express();
  app.use(express.json());
  app.use('/pricing', require('../src/routes/pricingRoutes'));
  app.use('/posts', require('../src/routes/postRoutes'));
  app.use('/admin', require('../src/routes/adminRoutes'));

  const demande = {
    ownerId, postType: 'request', body: 'Garde de Rex', serviceTypes: ['pet_sitting'], dateMode: 'exact',
    startDate: new Date(`${D(20)}T09:00:00.000Z`), endDate: new Date(`${D(20 + JOURS - 1)}T09:00:00.000Z`),
    location: { city: 'Zone test', lat: -35, lng: -30 },
  };
  P.fixe = String((await Post.create({ ...demande, budget: PRIX, budgetCurrency: 'EUR', ownerPriceFixed661: true }))._id);
  P.ouverte = String((await Post.create({ ...demande, body: 'Garde de Mina' }))._id);
  // Demande sans service lisible (écrite telle quelle en base) : en ligne, la route répond « service requis ».
  P.sansService = String((await Post.collection.insertOne({ ...demande, body: 'Demande sans service', serviceTypes: [], hidden: false, createdAt: new Date(), updatedAt: new Date() })).insertedId);
}, 180000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

// Chaque test repart du MÊME état : les deux demandes du montage, en ligne, sans trace de modération ni d'attente.
beforeEach(async () => {
  await Post.deleteMany({ _id: { $nin: Object.values(P) } });
  await Post.collection.updateMany({}, { $set: {
    hidden: false, bannedAt: null, bannedBy: '', bannedReason: '', moderationNote: '', hiddenWhy2712: '', appPending2712At: null,
  } });
  require('../src/utils/appOnly2712')._resetForTest();
});

describe('demande en ligne : l\'estimation répond comme avant', () => {
  test('prix fixé par le propriétaire : chaque lecteur reçoit ce prix et la durée (ce que le masquage doit retirer)', async () => {
    for (const who of [...others(), me()]) {
      const r = await estimate(who, { postId: P.fixe }); // eslint-disable-line no-await-in-loop
      expect(r.status).toBe(200);
      expect(r.body).toMatchObject({ rateSource: 'owner_price', ownerPriceFixed: true, unitRate: PRIX, quantity: JOURS, currency: 'EUR', indicative: false });
      expect(r.body.ownerTotal).toBeGreaterThan(PRIX); // le prix + les frais
    }
  });

  test('demande sans prix fixé : le gardien voit SON tarif appliqué à la durée de la demande', async () => {
    const r = await estimate(as(sitterId, 'sitter'), { postId: P.ouverte });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ serviceType: 'pet_sitting', unitRate: 20, quantity: JOURS, unitTotal: 20 * JOURS, indicative: false });
    expect(r.body).not.toHaveProperty('ownerPriceFixed');
  });
});

describe('demande masquée : pour un tiers elle n\'existe plus, son propriétaire garde son estimation', () => {
  test('masquée par la modération : gardien, promeneur, autre propriétaire et profil gardien de la même personne → 404, ni prix ni durée', async () => {
    for (const id of [P.fixe, P.ouverte]) {
      expect((await ban(id)).status).toBe(200); // eslint-disable-line no-await-in-loop
      expect((await raw(id)).hidden).toBe(true); // eslint-disable-line no-await-in-loop
      for (const who of others()) {
        // Préciser le service, un tarif, une unité, une devise, un prestataire ou une réservation directe n'ouvre
        // rien : la demande est refusée avant tout calcul.
        for (const body of shapes(id)) expectGone(await estimate(who, body)); // eslint-disable-line no-await-in-loop
      }
    }
  });

  test('réservation directe (`direct: true`) : en ligne elle rend la durée de la demande ; masquée, 404 pour un tiers', async () => {
    const direct = { postId: P.ouverte, direct: true, providerId: String(sitterId), providerRole: 'sitter' };
    const online = await estimate(as(otherOwnerId, 'owner'), direct);
    expect(online.status).toBe(200);
    expect(online.body).toMatchObject({ direct: true, indicative: false, days: JOURS_DIRECT, unitRate: 20 }); // ce que le masquage doit retirer
    expect((await ban(P.ouverte)).status).toBe(200);
    for (const who of others()) expectGone(await estimate(who, direct)); // eslint-disable-line no-await-in-loop
    const mine = await estimate(me(), direct);
    expect(mine.status).toBe(200);
    expect(mine.body).toEqual(online.body); // son propriétaire : comme en ligne (ici, comme l'autre propriétaire en ligne)
    expect(mine.body.days).toBe(JOURS_DIRECT);
  });

  test('un jeton admin n\'est pas le propriétaire : 404 aussi (l\'admin ne lit pas les demandes par cette route)', async () => {
    expect((await ban(P.fixe)).status).toBe(200);
    for (const body of shapes(P.fixe)) expectGone(await estimate(ADMIN, body)); // eslint-disable-line no-await-in-loop
  });

  test('demande sans service : masquée, un tiers reçoit 404 et non « service requis » (la demande est refusée d\'abord)', async () => {
    const online = await estimate(as(sitterId, 'sitter'), { postId: P.sansService });
    expect(online.status).toBe(400); expect(online.body.code).toBe('SERVICE_REQUIRED');
    expect((await ban(P.sansService)).status).toBe(200);
    for (const who of others()) expectGone(await estimate(who, { postId: P.sansService })); // eslint-disable-line no-await-in-loop
    const mine = await estimate(me(), { postId: P.sansService });
    expect(mine.status).toBe(400); expect(mine.body.code).toBe('SERVICE_REQUIRED'); // son propriétaire : comme en ligne
  });

  test('même réponse que la lecture : GET /posts/by-id/:id et l\'estimation d\'un tiers disent tous deux 404, mot pour mot', async () => {
    expect((await ban(P.fixe)).status).toBe(200);
    const readIt = await request(app).get(`/posts/by-id/${P.fixe}`).set(as(sitterId, 'sitter'));
    const priceIt = await estimate(as(sitterId, 'sitter'), { postId: P.fixe });
    expect(readIt.status).toBe(404); expect(priceIt.status).toBe(404);
    expect(priceIt.body).toEqual(readIt.body);
  });

  test('le propriétaire garde son estimation, à l\'identique, sur sa demande masquée par la modération', async () => {
    for (const id of [P.fixe, P.ouverte]) {
      const before = await estimate(me(), { postId: id, serviceType: 'pet_sitting' }); // eslint-disable-line no-await-in-loop
      expect(before.status).toBe(200);
      expect((await ban(id)).status).toBe(200); // eslint-disable-line no-await-in-loop
      const after = await estimate(me(), { postId: id, serviceType: 'pet_sitting' }); // eslint-disable-line no-await-in-loop
      expect(after.status).toBe(200);
      expect(after.body).toEqual(before.body);
    }
    expect((await estimate(me(), { postId: P.fixe })).body).toMatchObject({ rateSource: 'owner_price', unitRate: PRIX, quantity: JOURS });
  });

  test('demande qui attend l\'ouverture de l\'app : 404 pour tout tiers, son propriétaire garde son estimation', async () => {
    const appOnly = require('../src/utils/appOnly2712');
    const before = await estimate(me(), { postId: P.fixe });
    await Post.collection.updateOne({ _id: new mongoose.Types.ObjectId(P.fixe) }, { $set: appOnly.holdFields() });
    expect(appOnly.isWaiting(await raw(P.fixe))).toBe(true);
    for (const who of others()) {
      for (const body of shapes(P.fixe)) expectGone(await estimate(who, body)); // eslint-disable-line no-await-in-loop
    }
    const mine = await estimate(me(), { postId: P.fixe });
    expect(mine.status).toBe(200);
    expect(mine.body).toEqual(before.body);
    expect(mine.body.unitRate).toBe(PRIX);
  });

  test('remise en ligne : l\'estimation revient pour tout le monde, à l\'identique', async () => {
    const before = await estimate(as(sitterId, 'sitter'), { postId: P.fixe });
    expect((await ban(P.fixe)).status).toBe(200);
    expectGone(await estimate(as(sitterId, 'sitter'), { postId: P.fixe }));
    expect((await unban(P.fixe)).status).toBe(200);
    const after = await estimate(as(sitterId, 'sitter'), { postId: P.fixe });
    expect(after.status).toBe(200);
    expect(after.body).toEqual(before.body);
    expect((await estimate(as(walkerId, 'walker'), { postId: P.fixe })).status).toBe(200);
  });

  test('une demande masquée n\'en masque pas une autre', async () => {
    expect((await ban(P.fixe)).status).toBe(200);
    const r = await estimate(as(sitterId, 'sitter'), { postId: P.ouverte });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ unitRate: 20, quantity: JOURS });
  });
});

describe('ce qui ne change pas', () => {
  test('demande inconnue 404 « not found », sans jeton 401, sans service 400', async () => {
    const unknown = new mongoose.Types.ObjectId().toString();
    const r = await estimate(as(sitterId, 'sitter'), { postId: unknown });
    expect(r.status).toBe(404); expect(r.body).toEqual({ error: 'Post not found.' });
    expect((await request(app).post('/pricing/estimate').set(APP).send({ postId: P.fixe })).status).toBe(401);
    const none = await estimate(as(sitterId, 'sitter'), {});
    expect(none.status).toBe(400); expect(none.body.code).toBe('SERVICE_REQUIRED');
  });

  test('brouillon envoyé par le formulaire (`post`, sans `postId`) : estimé comme avant, même quand une demande est masquée', async () => {
    const draft = { serviceTypes: ['pet_sitting'], dateMode: 'exact', startDate: `${D(20)}T09:00:00.000Z`, endDate: `${D(22)}T09:00:00.000Z`, location: { city: 'Zone test', lat: -35, lng: -30 } };
    const before = await estimate(as(sitterId, 'sitter'), { post: draft, serviceType: 'pet_sitting' });
    expect(before.status).toBe(200);
    expect(before.body).toMatchObject({ unitRate: 20, quantity: 3 });
    expect((await ban(P.fixe)).status).toBe(200);
    const after = await estimate(as(sitterId, 'sitter'), { post: draft, serviceType: 'pet_sitting' });
    expect(after.status).toBe(200);
    expect(after.body).toEqual(before.body);
  });

  test('la réponse d\'une demande en ligne ne porte ni `hidden` ni l\'identifiant du propriétaire (champs lus pour la règle)', async () => {
    // Chaque lecteur et chaque forme d'appel : toutes les branches de réponse de la route (prix fixé, tarif du
    // prestataire, « à partir de », réservation directe).
    const leak = new RegExp(`hidden|ownerId|${String(ownerId)}`);
    for (const id of [P.fixe, P.ouverte]) {
      for (const who of [...others(), me()]) {
        for (const body of shapes(id)) {
          const r = await estimate(who, body); // eslint-disable-line no-await-in-loop
          expect(r.status).toBe(200);
          expect(JSON.stringify(r.body)).not.toMatch(leak);
        }
      }
    }
  });
});
