// 27/12/2026 (contrôle de ZOE) — une publication masquée par la MODÉRATION ne sort plus dans `GET /posts` ni dans
// `GET /posts/media` pour un gardien, un promeneur ou un autre propriétaire ; son propriétaire la garde dans
// « Mes annonces » (l'app lit `/posts` et `/posts/media` SANS `ownerId`, le site lit `/posts/my`).
// VRAIE base Mongo en mémoire, VRAIES routes (/posts, /posts/my, /posts/media, /admin/posts/:id/ban et /unban), vrai
// contrôle du jeton, vrai createPost, zone fictive (lat −35 / lng −30), aucun réseau, aucun e-mail réel.
// Chaque test repart du même état (beforeEach) : aucun ne compte sur celui d'avant, le fichier passe aussi avec
// `--randomize` (contrôle de ZOE du 27/12).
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

const WEB = { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1', 'x-app-version': 'web' };
const APP = { 'user-agent': 'Dart/3.5 (dart:io)', 'x-app-version': '23.1.640+675', 'x-app-platform': 'ios' };
const D = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
jest.setTimeout(30000); // Mac chargé : le délai de 5 s par défaut donne de faux échecs
const mockRes = () => { const res = {}; res.statusCode = 200; res.status = jest.fn((c) => { res.statusCode = c; return res; }); res.json = jest.fn((b) => { res.body = b; return res; }); return res; };

let mongo; let app; let Post; let Owner; let Sitter; let Walker; let postController;
let ownerId; let otherOwnerId; let sitterId; let walkerId; let sameSitterId;
const P = {}; // demandeOk, demandeMasquee, demandeTierce, photoOk, photoMasquee

const as = (id, role) => ({ ...APP, authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });
const ADMIN = { authorization: `Bearer ${jwt.sign({ id: 'admin-test-2712', role: 'admin' }, process.env.JWT_SECRET)}` };
const ids = (r) => (r.body.posts || []).map((x) => String(x.id || x._id));
const read = async (path, who) => { const r = await request(app).get(path).set(who); expect(r.status).toBe(200); return ids(r); };
const ban = (id) => request(app).post(`/admin/posts/${id}/ban`).set(ADMIN).send({ reason: 'essai de modération 2712' });
const unban = (id) => request(app).post(`/admin/posts/${id}/unban`).set(ADMIN).send({ reason: 'remise en ligne 2712' });
const others = () => [as(sitterId, 'sitter'), as(walkerId, 'walker'), as(otherOwnerId, 'owner')];
// La publication `id` : absente pour le gardien, le promeneur et l'autre propriétaire (avec ou sans `ownerId`) ;
// présente pour son propriétaire par les trois chemins de « Mes annonces ».
const expectMineOnly = async (id) => {
  for (const who of others()) {
    expect(await read('/posts', who)).not.toContain(id); // eslint-disable-line no-await-in-loop
    expect(await read(`/posts?ownerId=${ownerId}`, who)).not.toContain(id); // eslint-disable-line no-await-in-loop
  }
  for (const path of ['/posts/my', '/posts', `/posts?ownerId=${ownerId}`]) {
    expect(await read(path, as(ownerId, 'owner'))).toContain(id); // eslint-disable-line no-await-in-loop
  }
};

const publish = async (headers, over = {}) => {
  const res = mockRes();
  await postController.createPost({
    user: { id: String(ownerId), role: 'owner' }, headers: headers || {},
    body: { body: 'Garde de Rex', serviceTypes: ['pet_sitting'], startDate: `${D(20)}T09:00:00.000Z`, endDate: `${D(22)}T09:00:00.000Z`, location: { city: 'Zone test', lat: -35, lng: -30 }, ...over },
  }, res);
  await wait(300); // l'alerte et l'e-mail suivent la réponse
  return res;
};

// Le chantier « app obligatoire » + « silence » de SAM (27/12) est-il dans ce dépôt ? Le filtre de la modération est
// posé à part : il marche avec ou sans lui, et les tests qui le décrivent sont sautés s'il n'y est pas.
const SAM_2712 = (() => { try { require.resolve('../src/utils/appOnly2712'); require.resolve('../src/services/stillLooking2712'); return true; } catch (_) { return false; } })();

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Post = require('../src/models/Post'); Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  postController = require('../src/controllers/postController');
  const zone = (lng, lat) => ({ type: 'Point', coordinates: [lng, lat], city: 'Zone test' });
  const base = { status: 'active', verified: true, appLocale: 'fr', language: 'fr', country: 'FR', createdAt: new Date() };
  ownerId = (await Owner.collection.insertOne({ ...base, name: 'Nicola', firstName: 'Nicola', email: 'nicola-mod2712@example.test', location: zone(-30, -35) })).insertedId;
  otherOwnerId = (await Owner.collection.insertOne({ ...base, name: 'Brenda', firstName: 'Brenda', email: 'brenda-mod2712@example.test', location: zone(-30.02, -35.02) })).insertedId;
  sitterId = (await Sitter.collection.insertOne({ ...base, name: 'Ines', email: 'ines-mod2712@example.test', location: zone(-30.01, -35.01) })).insertedId;
  walkerId = (await Walker.collection.insertOne({ ...base, name: 'Malo', email: 'malo-mod2712@example.test', location: zone(-30.01, -35.01) })).insertedId;
  // Le profil GARDIEN de la même personne que le propriétaire (même e-mail : « un compte, trois profils »).
  sameSitterId = (await Sitter.collection.insertOne({ ...base, name: 'Nicola', email: 'nicola-mod2712@example.test', location: zone(-30, -35) })).insertedId;

  app = express();
  app.use(express.json());
  app.use('/posts', require('../src/routes/postRoutes'));
  app.use('/admin', require('../src/routes/adminRoutes'));

  // Trois demandes et deux publications photo du même propriétaire.
  const a = await publish(APP);
  const b = await publish(APP, { startDate: `${D(30)}T09:00:00.000Z`, endDate: `${D(31)}T09:00:00.000Z`, body: 'Garde de Rex, deuxième demande' });
  const c = await publish(APP, { startDate: `${D(50)}T09:00:00.000Z`, endDate: `${D(51)}T09:00:00.000Z`, body: 'Garde de Rex, troisième demande' });
  expect(a.statusCode).toBe(201); expect(b.statusCode).toBe(201); expect(c.statusCode).toBe(201);
  P.demandeOk = String(a.body.post.id); P.demandeMasquee = String(b.body.post.id); P.demandeTierce = String(c.body.post.id);
  const photo = (body) => Post.create({ ownerId, postType: 'media', body, images: [{ url: 'https://example.test/rex.jpg', publicId: 'rex-2712' }] });
  P.photoOk = String((await photo('Rex au parc'))._id); P.photoMasquee = String((await photo('Rex, photo signalée'))._id);
}, 180000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

// Chaque test repart du MÊME état : les cinq publications du montage, en ligne, et rien d'autre.
beforeEach(async () => {
  await Post.deleteMany({ _id: { $nin: Object.values(P) } }); // une demande publiée par un autre test
  await Post.updateMany({}, { $set: {
    hidden: false, bannedAt: null, bannedBy: '', bannedReason: '', hiddenWhy2712: '', silentMasked2712At: null,
    'reservedBy.providerId': null, 'reservedBy.providerRole': null, 'reservedBy.reservedAt': null,
  } });
  if (SAM_2712) require('../src/utils/appOnly2712')._resetForTest();
});

test('règle pure : un lecteur ne reçoit jamais une publication masquée, sauf le propriétaire pour les siennes', () => {
  const readerFilter = postController.moderationReaderFilter2712;
  const visible = { hidden: { $ne: true } };
  expect(readerFilter({})).toEqual(visible); // sans compte
  expect(readerFilter({ user: { id: String(sitterId), role: 'sitter' } })).toEqual(visible);
  expect(readerFilter({ user: { id: String(walkerId), role: 'walker' } })).toEqual(visible);
  expect(readerFilter({ user: { id: 'admin-test-2712', role: 'admin' } })).toEqual(visible);
  expect(readerFilter({ user: { id: String(ownerId), role: 'owner' } })).toEqual({ $or: [visible, { ownerId: String(ownerId) }] });
  expect(readerFilter({ user: { id: String(ownerId), role: 'Owner' } })).toEqual(visible); // rôle écrit autrement : pas d'exception
  expect(readerFilter({ user: { id: 'pas-un-identifiant', role: 'owner' } })).toEqual(visible); // jamais une lecture que Mongo refuserait
  expect(readerFilter({ user: { role: 'owner' } })).toEqual(visible);
  expect(readerFilter(undefined)).toEqual(visible);
});

test('sans modération : tout le monde lit les demandes dans /posts et les photos dans /posts/media', async () => {
  for (const who of [...others(), as(ownerId, 'owner')]) {
    expect(await read('/posts', who)).toEqual(expect.arrayContaining([P.demandeOk, P.demandeMasquee, P.demandeTierce])); // eslint-disable-line no-await-in-loop
    expect(await read('/posts/media', who)).toEqual(expect.arrayContaining([P.photoOk, P.photoMasquee])); // eslint-disable-line no-await-in-loop
  }
});

describe('après POST /admin/posts/:id/ban (la vraie route de modération)', () => {
  beforeEach(async () => {
    expect((await ban(P.demandeMasquee)).status).toBe(200);
    expect((await ban(P.photoMasquee)).status).toBe(200);
  });

  test('la route pose `hidden` et `bannedAt` sur la publication visée, et sur elle seule', async () => {
    const d = await Post.findById(P.demandeMasquee).lean();
    expect(d.hidden).toBe(true); expect(d.bannedAt).toBeTruthy();
    expect((await Post.findById(P.demandeOk).lean()).hidden).not.toBe(true);
  });

  test('GET /posts lu par un gardien ou un promeneur (ce que fait l\'app 675) : jamais la demande masquée, l\'autre reste', async () => {
    for (const who of [as(sitterId, 'sitter'), as(walkerId, 'walker')]) {
      const all = await read('/posts', who); // eslint-disable-line no-await-in-loop
      expect(all).toContain(P.demandeOk);
      expect(all).not.toContain(P.demandeMasquee);
      expect(all).not.toContain(P.photoMasquee); // /posts renvoie aussi les publications photo
      const byOwner = await read(`/posts?ownerId=${ownerId}`, who); // eslint-disable-line no-await-in-loop
      expect(byOwner).toContain(P.demandeOk);
      expect(byOwner).not.toContain(P.demandeMasquee);
    }
  });

  test('GET /posts lu par un AUTRE propriétaire : jamais la demande masquée, avec ou sans ownerId', async () => {
    const other = as(otherOwnerId, 'owner');
    expect(await read('/posts', other)).not.toContain(P.demandeMasquee);
    expect(await read('/posts', other)).toContain(P.demandeOk);
    expect(await read(`/posts?ownerId=${ownerId}`, other)).not.toContain(P.demandeMasquee);
  });

  test('le propriétaire garde SA demande masquée : /posts/my (site), /posts sans ownerId (« Mes annonces » de l\'app), /posts?ownerId=lui', async () => {
    const me = as(ownerId, 'owner');
    for (const path of ['/posts/my', '/posts', `/posts?ownerId=${ownerId}`]) {
      const mine = await read(path, me); // eslint-disable-line no-await-in-loop
      expect(mine).toContain(P.demandeMasquee);
      expect(mine).toContain(P.demandeOk);
    }
  });

  test('GET /posts/media : gardien, promeneur et autre propriétaire ne reçoivent plus la photo masquée ; son propriétaire la garde', async () => {
    for (const who of others()) {
      for (const path of ['/posts/media', `/posts/media?ownerId=${ownerId}`]) {
        const media = await read(path, who); // eslint-disable-line no-await-in-loop
        expect(media).toContain(P.photoOk);
        expect(media).not.toContain(P.photoMasquee);
      }
    }
    for (const path of ['/posts/media', `/posts/media?ownerId=${ownerId}`]) {
      const mine = await read(path, as(ownerId, 'owner')); // eslint-disable-line no-await-in-loop
      expect(mine).toEqual(expect.arrayContaining([P.photoOk, P.photoMasquee]));
    }
  });

  test('sans jeton : 401, rien ne sort', async () => {
    expect((await request(app).get('/posts').set(APP)).status).toBe(401);
    expect((await request(app).get('/posts/media').set(APP)).status).toBe(401);
  });

  test('lecteur sans compte appelant le contrôleur (aucun req.user) : jamais une publication masquée', async () => {
    const guest = mockRes();
    await postController.listPosts({ query: { ownerId: String(ownerId) }, headers: WEB }, guest);
    const got = (guest.body.posts || []).map((x) => String(x.id || x._id));
    expect(got).toContain(P.demandeOk);
    expect(got).not.toContain(P.demandeMasquee);
    const media = mockRes();
    await postController.getMediaPosts({ query: {}, headers: WEB }, media);
    const gotMedia = (media.body.posts || []).map((x) => String(x.id || x._id));
    expect(gotMedia).toContain(P.photoOk);
    expect(gotMedia).not.toContain(P.photoMasquee);
  });

  test('profil gardien de la MÊME personne que le propriétaire : aucune de ses propres publications, masquée ou non (règle v573 inchangée)', async () => {
    const me = as(sameSitterId, 'sitter'); // l'exception « les siennes » ne vaut que pour le rôle propriétaire
    const posts = await read('/posts', me);
    const media = await read('/posts/media', me);
    for (const id of Object.values(P)) { expect(posts).not.toContain(id); expect(media).not.toContain(id); }
  });

  test('remise en ligne par l\'admin (/unban) : le gardien revoit la demande et la photo', async () => {
    expect((await unban(P.demandeMasquee)).status).toBe(200);
    expect((await unban(P.photoMasquee)).status).toBe(200);
    expect(await read('/posts', as(sitterId, 'sitter'))).toContain(P.demandeMasquee);
    expect(await read('/posts/media', as(sitterId, 'sitter'))).toContain(P.photoMasquee);
  });
});

test('gardien DÉJÀ RETENU sur une demande ensuite masquée : il ne la reçoit plus (effet voulu ; sa réservation reste dans ses réservations)', async () => {
  await Post.updateOne({ _id: P.demandeMasquee }, { $set: { 'reservedBy.providerId': sitterId, 'reservedBy.providerRole': 'sitter', 'reservedBy.reservedAt': new Date() } });
  expect(await read('/posts', as(sitterId, 'sitter'))).toContain(P.demandeMasquee); // la carte « a retenu ta candidature » de l'app 675
  expect((await ban(P.demandeMasquee)).status).toBe(200);
  expect(await read('/posts', as(sitterId, 'sitter'))).not.toContain(P.demandeMasquee);
  expect(await read('/posts', as(ownerId, 'owner'))).toContain(P.demandeMasquee);
});

// Règle de SAM (ses propres tests : appOnly2712, stillLooking2712) : comme pour la modération, le propriétaire garde les
// SIENNES avec ou sans `ownerId`, tout autre lecteur ne les reçoit pas. Ici on vérifie seulement que les filtres tiennent
// ENSEMBLE dans le même `$and` : aucun n'écrase l'autre, quel que soit l'ordre des lignes dans listPosts.
(SAM_2712 ? describe : describe.skip)('à côté des deux cas de SAM : les filtres tiennent ensemble, aucun n\'écrase l\'autre', () => {
  // La règle « app obligatoire » allumée, comme en production, le temps d'un test.
  const withAppRule = async (fn) => {
    const before = process.env.APP_ONLY_PUBLISH_2712;
    delete process.env.APP_ONLY_PUBLISH_2712;
    try { return await fn(); } finally {
      if (before === undefined) delete process.env.APP_ONLY_PUBLISH_2712; else process.env.APP_ONLY_PUBLISH_2712 = before;
      require('../src/utils/appOnly2712')._resetForTest();
    }
  };
  const publishFromSite = async () => {
    const w = await publish(WEB, { startDate: `${D(40)}T09:00:00.000Z`, endDate: `${D(41)}T09:00:00.000Z`, body: 'Garde de Rex, depuis le site' });
    expect(w.statusCode).toBe(201);
    expect(w.body.appRequired).toBe(true);
    return String(w.body.post.id);
  };
  const silence = (id) => Post.updateOne({ _id: id }, { $set: { silentMasked2712At: new Date() } });

  test('demande qui attend l\'app : absente pour gardien, promeneur et autre propriétaire ; son propriétaire la garde, avec ou sans ownerId', () => withAppRule(async () => {
    await expectMineOnly(await publishFromSite());
  }));

  test('demande retirée des listes pour silence : absente pour gardien, promeneur et autre propriétaire ; son propriétaire la garde', async () => {
    await silence(P.demandeTierce);
    await expectMineOnly(P.demandeTierce);
  });

  test('les trois filtres ensemble : chaque demande écartée le reste pour les autres, son propriétaire les garde toutes, celle en ligne sort toujours', () => withAppRule(async () => {
    const enAttente = await publishFromSite();
    expect((await ban(P.demandeMasquee)).status).toBe(200);
    await silence(P.demandeTierce);
    for (const id of [P.demandeMasquee, enAttente, P.demandeTierce]) await expectMineOnly(id); // eslint-disable-line no-await-in-loop
    for (const who of others()) expect(await read('/posts', who)).toContain(P.demandeOk); // eslint-disable-line no-await-in-loop
    expect(await read('/posts', as(ownerId, 'owner'))).toEqual(expect.arrayContaining([P.demandeOk, P.demandeMasquee, enAttente, P.demandeTierce]));
  }));
});
