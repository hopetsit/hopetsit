// 27/12/2026 (contrôle de ZOE, deux fuites voisines du filtre des listes) :
//   1. ce que la modération écrit pour elle-même (`moderationNote`, `bannedBy`) sortait chez tout lecteur d'une
//      publication, y compris après sa remise en ligne (l'historique reste sur la publication) ;
//   2. une publication masquée restait atteignable par « j'aime », commentaire et retrait de commentaire : 200 / 201
//      et la publication entière dans la réponse, alors que GET /posts/by-id/:id répond 404.
// VRAIE base Mongo en mémoire, VRAIES routes (/posts…, /admin/posts/:id/ban et /unban), vrai contrôle du jeton, zone
// fictive (lat −35 / lng −30), aucun réseau, aucun e-mail réel. Chaque test repart du même état (beforeEach) : le
// fichier passe aussi avec `--randomize`.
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

// Trois repères que rien d'autre n'écrit : le motif donné au propriétaire, la note interne, l'identité de l'admin.
const MOTIF = 'Coordonnées dans le texte REPERE-MOTIF-2712';
const NOTE = 'Signalée deux fois, à surveiller REPERE-NOTE-2712';
const ADMIN_ID = 'admin-repere-2712';

let mongo; let app; let Post; let Owner; let Sitter; let Walker; let Notification; let sanitizePost;
let ownerId; let otherOwnerId; let sitterId; let walkerId; let sameSitterId;
const P = {}; // demande, photo

const as = (id, role) => ({ ...APP, authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });
const ADMIN = { authorization: `Bearer ${jwt.sign({ id: ADMIN_ID, role: 'admin' }, process.env.JWT_SECRET)}` };
const me = () => as(ownerId, 'owner');
// Les inconnus : gardien, promeneur, autre propriétaire. `others` y ajoute le profil GARDIEN de la même personne que le
// propriétaire : pour agir (j'aime, commentaire) c'est un tiers comme un autre ; pour lire, le serveur le reconnaît
// comme la même personne (identityGroup) et lui laisse donc le champ `bannedReason`.
const strangers = () => [as(sitterId, 'sitter'), as(walkerId, 'walker'), as(otherOwnerId, 'owner')];
const others = () => [...strangers(), as(sameSitterId, 'sitter')];
const ban = (id, body = { reason: MOTIF }) => request(app).post(`/admin/posts/${id}/ban`).set(ADMIN).send(body);
const unban = (id) => request(app).post(`/admin/posts/${id}/unban`).set(ADMIN).send({ reason: 'Texte corrigé REPERE-RETOUR-2712' });
const like = (id, who) => request(app).post(`/posts/${id}/like`).set(who).send({});
const comment = (id, who, body = 'Bonjour, Rex a l\'air adorable') => request(app).post(`/posts/${id}/comments`).set(who).send({ body });
const uncomment = (id, cid, who) => request(app).delete(`/posts/${id}/comments/${cid}`).set(who);
const raw = (id) => Post.findById(id).lean();
const find = (r, id) => (r.body.posts || []).find((x) => String(x.id || x._id) === String(id));
// Rien de ce que la modération écrit pour elle-même dans le texte d'une réponse (ni la valeur, ni le nom du champ).
const expectNoInternal = (body) => {
  const text = JSON.stringify(body);
  expect(text).not.toMatch(/REPERE-NOTE-2712|REPERE-RETOUR-2712|admin-repere-2712|moderationNote|bannedBy/);
  expect(text).not.toMatch(/masquée : |remise en ligne : /); // les lignes de l'historique
};
// Un tiers : rien du tout, pas même le motif.
const expectNothing = (body) => { expectNoInternal(body); expect(JSON.stringify(body)).not.toMatch(/REPERE-MOTIF-2712|bannedReason/); };
const expectGone = (r) => { expect(r.status).toBe(404); expect(r.body).not.toHaveProperty('post'); expectNothing(r.body); };

// Le chantier « app obligatoire » de SAM (27/12) est-il dans ce dépôt ? Les deux corrections marchent avec ou sans lui.
const SAM_2712 = (() => { try { require.resolve('../src/utils/appOnly2712'); return true; } catch (_) { return false; } })();

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Post = require('../src/models/Post'); Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  Notification = require('../src/models/Notification');
  sanitizePost = require('../src/utils/sanitize').sanitizePost;
  const zone = (lng, lat) => ({ type: 'Point', coordinates: [lng, lat], city: 'Zone test' });
  const base = { status: 'active', verified: true, appLocale: 'fr', language: 'fr', country: 'FR', createdAt: new Date() };
  ownerId = (await Owner.collection.insertOne({ ...base, name: 'Nicola', firstName: 'Nicola', email: 'nicola-fuite2712@example.test', location: zone(-30, -35) })).insertedId;
  otherOwnerId = (await Owner.collection.insertOne({ ...base, name: 'Brenda', firstName: 'Brenda', email: 'brenda-fuite2712@example.test', location: zone(-30.02, -35.02) })).insertedId;
  sitterId = (await Sitter.collection.insertOne({ ...base, name: 'Ines', email: 'ines-fuite2712@example.test', location: zone(-30.01, -35.01) })).insertedId;
  walkerId = (await Walker.collection.insertOne({ ...base, name: 'Malo', email: 'malo-fuite2712@example.test', location: zone(-30.01, -35.01) })).insertedId;
  sameSitterId = (await Sitter.collection.insertOne({ ...base, name: 'Nicola', email: 'nicola-fuite2712@example.test', location: zone(-30, -35) })).insertedId;

  app = express();
  app.use(express.json());
  app.use('/posts', require('../src/routes/postRoutes'));
  app.use('/admin', require('../src/routes/adminRoutes'));

  P.demande = String((await Post.create({
    ownerId, postType: 'request', body: 'Garde de Rex', serviceTypes: ['pet_sitting'],
    startDate: new Date(`${D(20)}T09:00:00.000Z`), endDate: new Date(`${D(22)}T09:00:00.000Z`), location: { city: 'Zone test', lat: -35, lng: -30 },
  }))._id);
  P.photo = String((await Post.create({ ownerId, postType: 'media', body: 'Rex au parc', images: [{ url: 'https://example.test/rex.jpg', publicId: 'rex-fuite2712' }] }))._id);
}, 180000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

// Chaque test repart du MÊME état : les deux publications du montage, en ligne, sans j'aime, sans commentaire, sans
// trace de modération, et aucune notification.
beforeEach(async () => {
  await Post.deleteMany({ _id: { $nin: Object.values(P) } });
  await Post.collection.updateMany({}, { $set: {
    hidden: false, bannedAt: null, bannedBy: '', bannedReason: '', moderationNote: '', hiddenWhy2712: '', likes: [], comments: [],
  } });
  await Notification.deleteMany({});
  if (SAM_2712) require('../src/utils/appOnly2712')._resetForTest();
});

describe('ce que la modération écrit pour elle-même ne sort plus', () => {
  test('règle pure : `moderationNote` et `bannedBy` pour personne ; `bannedReason` pour le propriétaire seul', async () => {
    expect((await ban(P.demande, { reason: MOTIF, note: NOTE })).status).toBe(200);
    const doc = await Post.findById(P.demande);
    expect(doc.moderationNote).toBe(NOTE); expect(doc.bannedBy).toBe(ADMIN_ID); expect(doc.bannedReason).toBe(MOTIF); // bien en base
    const mine = sanitizePost(doc, { exact: true, self: true });
    expect(mine.bannedReason).toBe(MOTIF);
    expect(mine.hidden).toBe(true); // le propriétaire sait toujours que sa publication est masquée
    expectNoInternal(mine);
    for (const opts of [undefined, {}, { exact: true }, { staff: true }, { exact: true, staff: true }]) expectNothing(sanitizePost(doc, opts));
    expect(sanitizePost(null)).toBeNull();
  });

  test('masquée puis remise en ligne : l\'historique reste en base et dans l\'admin, et ne sort chez aucun lecteur', async () => {
    for (const id of [P.demande, P.photo]) {
      expect((await ban(id)).status).toBe(200); // eslint-disable-line no-await-in-loop
      expect((await unban(id)).status).toBe(200); // eslint-disable-line no-await-in-loop
    }
    // L'historique existe bien : la suite ne prouve pas l'absence d'un texte qui n'aurait jamais été écrit.
    expect((await raw(P.demande)).moderationNote).toMatch(/masquée : .*REPERE-MOTIF-2712[\s\S]*remise en ligne : .*REPERE-RETOUR-2712/);
    const admin = await request(app).get('/admin/posts').set(ADMIN);
    expect(admin.status).toBe(200);
    expect(find(admin, P.demande).moderationNote).toMatch(/remise en ligne/);

    const paths = ['/posts', `/posts?ownerId=${ownerId}`, '/posts/media', '/posts/requests', `/posts/by-id/${P.demande}`, `/posts/by-id/${P.photo}`];
    for (const who of strangers()) {
      for (const path of paths) {
        const r = await request(app).get(path).set(who); // eslint-disable-line no-await-in-loop
        expect(r.status).toBe(200);
        expectNothing(r.body);
      }
    }
    // Le propriétaire (et son profil gardien, la même personne) : le champ `bannedReason` lui revient, vide puisque la
    // publication est de nouveau en ligne ; rien d'interne, et le motif d'hier ne ressort pas par l'historique.
    for (const [who, mine] of [[me(), ['/posts/my']], [as(sameSitterId, 'sitter'), []]]) { // /posts/my : route du propriétaire
      for (const path of [...paths, ...mine]) {
        const r = await request(app).get(path).set(who); // eslint-disable-line no-await-in-loop
        expect(r.status).toBe(200);
        expectNoInternal(r.body);
        expect(JSON.stringify(r.body)).not.toMatch(/REPERE-MOTIF-2712/);
      }
    }
    expect(find(await request(app).get('/posts/my').set(me()), P.demande).bannedReason).toBe('');
    // Les publications sont bien dans ces réponses (sinon l'absence du texte ne prouverait rien).
    for (const who of strangers()) {
      expect(find(await request(app).get('/posts').set(who), P.demande)).toBeTruthy(); // eslint-disable-line no-await-in-loop
      expect(find(await request(app).get(`/posts?ownerId=${ownerId}`).set(who), P.demande)).toBeTruthy(); // eslint-disable-line no-await-in-loop
      expect(find(await request(app).get('/posts/media').set(who), P.photo)).toBeTruthy(); // eslint-disable-line no-await-in-loop
      expect((await request(app).get(`/posts/by-id/${P.demande}`).set(who)).body.post.id).toBe(P.demande); // eslint-disable-line no-await-in-loop
    }
    // La liste des demandes : le gardien et l'autre propriétaire la reçoivent (c'est une garde : la liste du promeneur ne
    // la porte pas, c'est le tri par service, relevé le 28/12).
    for (const who of [as(sitterId, 'sitter'), as(otherOwnerId, 'owner')]) {
      expect(find(await request(app).get('/posts/requests').set(who), P.demande)).toBeTruthy(); // eslint-disable-line no-await-in-loop
    }
    // …et dans la réponse d'un j'aime et d'un commentaire, qui portent la publication entière.
    const liked = await like(P.demande, as(sitterId, 'sitter'));
    expect(liked.status).toBe(200); expect(liked.body.post.id).toBe(P.demande); expectNothing(liked.body);
    const said = await comment(P.photo, as(walkerId, 'walker'));
    expect(said.status).toBe(201); expect(said.body.post.id).toBe(P.photo); expectNothing(said.body);
  });

  test('pendant le masquage : le propriétaire lit le motif dans « Mes annonces », jamais la note ni l\'identité de l\'admin', async () => {
    expect((await ban(P.demande, { reason: MOTIF, note: NOTE })).status).toBe(200);
    for (const path of ['/posts/my', '/posts', `/posts?ownerId=${ownerId}`]) {
      const r = await request(app).get(path).set(me()); // eslint-disable-line no-await-in-loop
      expect(r.status).toBe(200);
      const mine = find(r, P.demande);
      expect(mine).toBeTruthy();
      expect(mine.hidden).toBe(true);
      expect(mine.bannedReason).toBe(MOTIF);
      expectNoInternal(r.body);
    }
  });

  test('publication jamais modérée : aucun de ces trois champs dans la réponse, le reste inchangé', async () => {
    const r = await request(app).get('/posts').set(as(sitterId, 'sitter'));
    const p = find(r, P.demande);
    expect(p.body).toBe('Garde de Rex'); expect(p.postType).toBe('request'); expect(p.serviceTypes).toEqual(['pet_sitting']);
    expect(p).not.toHaveProperty('moderationNote'); expect(p).not.toHaveProperty('bannedBy'); expect(p).not.toHaveProperty('bannedReason');
  });
});

describe('une publication masquée n\'existe plus pour un tiers : ni j\'aime, ni commentaire', () => {
  test('en ligne : gardien, promeneur et autre propriétaire aiment et commentent comme avant, le propriétaire est prévenu', async () => {
    for (const id of [P.demande, P.photo]) {
      for (const who of strangers()) {
        const l = await like(id, who); // eslint-disable-line no-await-in-loop
        expect(l.status).toBe(200); expect(l.body.action).toBe('liked'); expect(l.body.post.id).toBe(id);
        expect((await comment(id, who)).status).toBe(201); // eslint-disable-line no-await-in-loop
      }
      const doc = await raw(id); // eslint-disable-line no-await-in-loop
      expect(doc.likes).toHaveLength(3); expect(doc.comments).toHaveLength(3);
    }
    expect(await Notification.countDocuments({ type: 'post_like' })).toBe(6);
    expect(await Notification.countDocuments({ type: 'post_comment' })).toBe(6);
  });

  test('masquée par la modération : j\'aime, je n\'aime plus et commentaire → 404 pour tout tiers, rien d\'écrit, personne de prévenu', async () => {
    for (const id of [P.demande, P.photo]) {
      expect((await ban(id, { reason: MOTIF, note: NOTE })).status).toBe(200); // eslint-disable-line no-await-in-loop
      for (const who of others()) {
        expectGone(await like(id, who)); // eslint-disable-line no-await-in-loop
        // Relu TOUT DE SUITE (contrôle ZOE 28/12) : le « je n'aime plus » d'après effacerait un j'aime enregistré avant
        // le 404, et le compte de fin resterait à zéro.
        expect((await raw(id)).likes).toHaveLength(0); // eslint-disable-line no-await-in-loop
        expectGone(await request(app).post(`/posts/${id}/dislike`).set(who).send({})); // eslint-disable-line no-await-in-loop
        expectGone(await comment(id, who)); // eslint-disable-line no-await-in-loop
      }
      const doc = await raw(id); // eslint-disable-line no-await-in-loop
      expect(doc.likes).toHaveLength(0); expect(doc.comments).toHaveLength(0);
    }
    expect(await Notification.countDocuments({})).toBe(0);
  });

  test('même réponse que la lecture : GET /posts/by-id/:id et le j\'aime d\'un tiers disent tous deux 404', async () => {
    expect((await ban(P.demande)).status).toBe(200);
    const readIt = await request(app).get(`/posts/by-id/${P.demande}`).set(as(sitterId, 'sitter'));
    const likeIt = await like(P.demande, as(sitterId, 'sitter'));
    expect(readIt.status).toBe(404); expect(likeIt.status).toBe(404);
    expect(likeIt.body).toEqual(readIt.body);
  });

  test('retrait de commentaire : le tiers qui avait commenté avant le masquage ne récupère plus la publication', async () => {
    const said = await comment(P.demande, as(sitterId, 'sitter'));
    expect(said.status).toBe(201);
    const cid = said.body.post.comments[0].id;
    expect((await ban(P.demande, { reason: MOTIF, note: NOTE })).status).toBe(200);
    expectGone(await uncomment(P.demande, cid, as(sitterId, 'sitter')));
    expect((await raw(P.demande)).comments).toHaveLength(1); // rien de retiré, rien de cassé
    // Remise en ligne : il retire son commentaire comme avant.
    expect((await unban(P.demande)).status).toBe(200);
    const gone = await uncomment(P.demande, cid, as(sitterId, 'sitter'));
    expect(gone.status).toBe(200); expect(gone.body.post.comments).toHaveLength(0);
  });

  test('le propriétaire garde la main sur SA publication masquée : j\'aime, commentaire, retrait du commentaire d\'un autre', async () => {
    const said = await comment(P.demande, as(sitterId, 'sitter'));
    const cid = said.body.post.comments[0].id;
    expect((await ban(P.demande, { reason: MOTIF, note: NOTE })).status).toBe(200);
    const l = await like(P.demande, me());
    expect(l.status).toBe(200); expect(l.body.action).toBe('liked'); expect(l.body.post.bannedReason).toBe(MOTIF); expectNoInternal(l.body);
    const c = await comment(P.demande, me(), 'Je corrige mon texte');
    expect(c.status).toBe(201); expect(c.body.post.comments).toHaveLength(2); expectNoInternal(c.body);
    const d = await uncomment(P.demande, cid, me());
    expect(d.status).toBe(200); expect(d.body.post.comments).toHaveLength(1); expectNoInternal(d.body);
  });

  test('remise en ligne : tout redevient possible pour tout le monde', async () => {
    expect((await ban(P.photo)).status).toBe(200);
    expectGone(await like(P.photo, as(walkerId, 'walker')));
    expect((await unban(P.photo)).status).toBe(200);
    expect((await like(P.photo, as(walkerId, 'walker'))).status).toBe(200);
    expect((await comment(P.photo, as(otherOwnerId, 'owner'))).status).toBe(201);
  });

  test('ce qui ne change pas : publication inconnue 404, identifiant mal formé 400, sans jeton 401, commentaire vide 400', async () => {
    const unknown = new mongoose.Types.ObjectId().toString();
    const l = await like(unknown, as(sitterId, 'sitter'));
    expect(l.status).toBe(404); expect(l.body.error).toBe('Post not found.');
    expect((await comment(unknown, as(sitterId, 'sitter'))).status).toBe(404);
    expect((await like('pas-un-identifiant', as(sitterId, 'sitter'))).status).toBe(400);
    expect((await request(app).post(`/posts/${P.demande}/like`).set(APP).send({})).status).toBe(401);
    expect((await request(app).post(`/posts/${P.demande}/comments`).set(as(sitterId, 'sitter')).send({ body: '   ' })).status).toBe(400);
  });
});

(SAM_2712 ? describe : describe.skip)('avec le chantier « app obligatoire » de SAM (27/12)', () => {
  test('demande qui attend l\'app : un tiers ne peut ni l\'aimer ni la commenter ; son propriétaire la lit sans la note interne', async () => {
    const appOnly = require('../src/utils/appOnly2712');
    await Post.collection.updateOne({ _id: new mongoose.Types.ObjectId(P.demande) }, { $set: appOnly.holdFields() });
    expect(appOnly.isWaiting(await raw(P.demande))).toBe(true);
    for (const who of others()) {
      expect((await like(P.demande, who)).status).toBe(404); // eslint-disable-line no-await-in-loop
      expect((await comment(P.demande, who)).status).toBe(404); // eslint-disable-line no-await-in-loop
    }
    const r = await request(app).get('/posts/my').set(me());
    const mine = find(r, P.demande);
    expect(mine).toBeTruthy();
    expect(mine.appPending2712).toBe(true); // ce que le site lit pour écrire « Dernière étape : ouvre l'app »
    expect(JSON.stringify(r.body)).not.toMatch(/moderationNote|Attend l'ouverture de l'app/);
    expect((await like(P.demande, me())).status).toBe(200);
  });
});
