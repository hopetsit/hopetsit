// 655 (06/12/2026, ordre de Daniel « corrige tout de suite », relevé par ZOE et PAM) — UNE distance par couple
// demande / prestataire : le propriétaire lisait « ~8 km » et la gardienne « 7 km » pour le même couple.
// Règle (utils/pairDistance655) : point PUBLIC de la demande ↔ point PUBLIC du prestataire (celui de sa fiche),
// km entier ≥ 1, null si un point manque.
//  - côté propriétaire : `distanceKm655` de la carte de candidat (/applications/my, accepter / refuser) et des
//    candidatures de ?detail=1 (préférés) / « vus récemment » ;
//  - côté prestataire : `distanceKm655` sur chaque demande (/posts, /posts/requests, /posts/requests/nearby,
//    /posts/by-id/:id, /posts/requests/by-owner/:id) et sur chaque candidature de /applications/my ;
//  - 200 couples tirés au hasard : valeurs ÉGALES des deux côtés ;
//  - attaque : déplacer sa demande ou sa position de profil ne révèle que les points publics ;
//  - le filtre « on peut postuler » et le refus TOO_FAR ne changent pas.
// VRAIE base Mongo en mémoire, VRAIS routeurs, vrais jetons.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'd');

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));

const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(120000);

let mongo; let app; let db; let pd;
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => ({ Authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });
const future = (d) => new Date(Date.now() + d * 86400000);
const { haversineKm } = require('../src/utils/searchRadius');
const kmOf = (a, b) => Math.max(1, Math.round(haversineKm(a.lat, a.lng, b.lat, b.lng)));

// Générateur déterministe (mêmes 200 couples à chaque passage).
let seed = 655;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const around = (c, km) => {
  const r = km * Math.sqrt(rnd()); const t = 2 * Math.PI * rnd();
  return { lat: c.lat + (r * Math.sin(t)) / 111.32, lng: c.lng + (r * Math.cos(t)) / (111.32 * Math.cos((c.lat * Math.PI) / 180)) };
};
const CENTERS = [{ lat: 48.8566, lng: 2.3522 }, { lat: 45.764, lng: 4.8357 }, { lat: 43.2965, lng: 5.3698 }, { lat: 44.8378, lng: -0.5792 }];

const N = 200;
const OWNERS = []; const POSTS = []; const PROVIDERS = []; const COUPLES = [];
const point = (p) => ({ type: 'Point', coordinates: [p.lng, p.lat] });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db;
  for (const c of ['sitters', 'walkers', 'owners']) await db.collection(c).createIndex({ location: '2dsphere' });
  const owners = []; const posts = []; const sitters = []; const walkers = []; const apps = [];
  for (let i = 0; i < 40; i += 1) {
    const c = CENTERS[i % CENTERS.length]; const home = around(c, 15); const id = oid();
    OWNERS.push({ id, center: c });
    owners.push({ _id: id, name: `Owner ${i} Test`, email: `owner${i}@example.test`, password: 'x'.repeat(20), status: 'active', createdAt: new Date(), location: { ...point(home), city: 'Ville' } });
  }
  for (let i = 0; i < N; i += 1) {
    const role = i % 2 ? 'walker' : 'sitter';
    const owner = OWNERS[i % OWNERS.length];
    const postId = oid(); const provId = oid();
    const exact = around(owner.center, 25);
    posts.push({
      _id: postId, ownerId: owner.id, postType: 'request', body: 'Demande de test', status: 'open',
      serviceTypes: role === 'walker' ? ['dog_walking'] : ['house_sitting'], serviceLocation: 'at_owner',
      startDate: future(5), endDate: future(7), createdAt: new Date(), location: { lat: exact.lat, lng: exact.lng, city: 'Ville' },
    });
    // Trois formes de position de prestataire : profil seul (ancien compte), profil + ancien partage en direct
    // (location ailleurs, homeLocation = profil), partage en direct ACTIF.
    const prof = around(owner.center, 30); const kind = i % 3;
    const doc = { _id: provId, name: `Presta ${i} Test`, email: `p${i}@example.test`, password: 'x'.repeat(20), status: 'active', createdAt: new Date(Date.now() - 86400000), updatedAt: new Date() };
    if (kind === 0) doc.location = { ...point(prof), city: 'Autre' };
    if (kind === 1) {
      const old = around(owner.center, 40);
      doc.location = { ...point(old), city: 'Autre', liveShareActive: false, updatedAt: new Date(Date.now() - 3 * 86400000) };
      doc.homeLocation = { ...point(prof), city: 'Autre', at: new Date(Date.now() - 5 * 86400000) };
    }
    if (kind === 2) {
      const live = around(owner.center, 20);
      doc.location = { ...point(live), city: 'Autre', liveShareActive: true, updatedAt: new Date() };
      doc.homeLocation = { ...point(prof), city: 'Autre', at: new Date(Date.now() - 5 * 86400000) };
    }
    if (role === 'sitter') Object.assign(doc, { hourlyRate: 10, dailyRate: 40, currency: 'EUR', service: ['house_sitting'] });
    else Object.assign(doc, { walkRates: [{ durationMinutes: 30, basePrice: 12, enabled: true }], currency: 'EUR' });
    (role === 'sitter' ? sitters : walkers).push(doc);
    const appId = oid();
    apps.push({ _id: appId, ownerId: owner.id, sitterId: role === 'sitter' ? provId : null, walkerId: role === 'walker' ? provId : null, postId, status: 'pending', archivedAt: null, pricing: { totalPrice: 80, currency: 'EUR' }, createdAt: new Date() });
    POSTS.push({ id: postId, exact });
    PROVIDERS.push({ id: provId, role, kind });
    COUPLES.push({ owner: owner.id, postId, provId, role, appId });
  }
  await db.collection('owners').insertMany(owners);
  await db.collection('posts').insertMany(posts);
  await db.collection('sitters').insertMany(sitters);
  await db.collection('walkers').insertMany(walkers);
  await db.collection('applications').insertMany(apps);
  // Préférés + « vus récemment » du premier propriétaire : tous ses candidats.
  const o0 = OWNERS[0].id; const mine = COUPLES.filter((c) => String(c.owner) === String(o0));
  await db.collection('owners').updateOne({ _id: o0 }, { $set: {
    favoriteProviders: mine.map((c) => ({ providerId: String(c.provId), providerRole: c.role, addedAt: new Date() })),
    viewedProviders655: mine.map((c) => ({ providerId: String(c.provId), providerRole: c.role, applicationId: String(c.appId), viewedAt: new Date() })),
  } });

  pd = require('../src/utils/pairDistance655');
  const api = express();
  api.use(express.json());
  api.use('/api/v1/posts', require('../src/routes/postRoutes'));
  api.use('/api/v1/applications', require('../src/routes/applicationRoutes'));
  api.use('/api/v1/users', require('../src/routes/userRoutes'));
  api.use('/api/v1/sitters', require('../src/routes/sitterRoutes'));
  api.use('/api/v1/walkers', require('../src/routes/walkerRoutes'));
  // Stabilité (06/12/2026) : UN seul serveur, lié à 127.0.0.1. Avec `request(app)`, supertest rouvre à chaque
  // requête un serveur sur un port éphémère en adresse générique (::) ; macOS peut alors donner un port déjà
  // écouté en 127.0.0.1 par un autre processus (le mongod en mémoire, une app locale) et la requête partait
  // chez lui (réponse non JSON, parfois 403) : ~1 requête sur 1 600, soit 1 passage sur 4 en échec.
  app = await new Promise((resolve, reject) => {
    const srv = require('http').createServer(api);
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}, 180000);

afterAll(async () => { if (app && app.close) await new Promise((r) => app.close(r)); await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

/** Valeurs lues par chaque propriétaire : Map appId → distanceKm655. */
async function ownerSide() {
  const out = new Map();
  for (const o of OWNERS) {
    // eslint-disable-next-line no-await-in-loop
    const r = await request(app).get('/api/v1/applications/my').set(tok(o.id, 'owner'));
    expect(r.status).toBe(200);
    for (const a of r.body.applications) out.set(String(a.id || a._id), (a.sitter || a.walker || {}).distanceKm655);
  }
  return out;
}

describe('la fonction', () => {
  test('null si un point manque, au moins 1 km, entier', () => {
    const post = { _id: oid(), location: { lat: 48.85, lng: 2.35 } };
    const prov = { _id: oid(), location: { type: 'Point', coordinates: [2.3501, 48.8501] } };
    expect(pd.pairDistanceKm655(post, prov)).toBe(1);
    expect(pd.pairDistanceKm655({ _id: oid(), location: { city: 'Paris' } }, prov)).toBeNull();
    expect(pd.pairDistanceKm655(post, { _id: oid(), location: { city: 'Paris' } })).toBeNull();
    expect(pd.pairDistanceKm655(null, prov)).toBeNull();
    const far = { _id: oid(), location: { type: 'Point', coordinates: [4.8357, 45.764] } };
    expect(Number.isInteger(pd.pairDistanceKm655(post, far))).toBe(true);
  });
});

describe(`${N} couples tirés au hasard : la même valeur des deux côtés`, () => {
  let owner;
  beforeAll(async () => { owner = await ownerSide(); });

  test('/applications/my (propriétaire) = /applications/my (prestataire) = /posts/by-id (prestataire)', async () => {
    let compared = 0;
    for (const c of COUPLES) {
      const P = tok(c.provId, c.role);
      // eslint-disable-next-line no-await-in-loop
      const [mine, byId] = await Promise.all([
        request(app).get('/api/v1/applications/my').set(P),
        request(app).get(`/api/v1/posts/by-id/${c.postId}`).set(P),
      ]);
      const ownerVal = owner.get(String(c.appId));
      const provApp = mine.body.applications.find((a) => String(a.id || a._id) === String(c.appId));
      expect(typeof ownerVal).toBe('number');
      expect(provApp.distanceKm655).toBe(ownerVal);
      expect(byId.body.post.distanceKm655).toBe(ownerVal);
      compared += 1;
    }
    expect(compared).toBe(N);
  });

  test('les autres listes du prestataire donnent la même valeur (/posts, /posts/requests, nearby, by-owner)', async () => {
    for (const c of COUPLES.slice(0, 24)) {
      const P = tok(c.provId, c.role);
      const post = POSTS.find((p) => String(p.id) === String(c.postId));
      const want = owner.get(String(c.appId));
      // eslint-disable-next-line no-await-in-loop
      const [all, reqs, near, byOwner] = await Promise.all([
        request(app).get('/api/v1/posts').set(P),
        request(app).get('/api/v1/posts/requests').set(P),
        request(app).get('/api/v1/posts/requests/nearby').query({ lat: post.exact.lat, lng: post.exact.lng, radiusInMeters: 100000 }).set(P),
        request(app).get(`/api/v1/posts/requests/by-owner/${c.owner}`).set(P),
      ]);
      const find = (r) => (r.body.posts || []).find((p) => String(p.id || p._id) === String(c.postId));
      expect(find(all).distanceKm655).toBe(want);
      expect(find(reqs).distanceKm655).toBe(want);
      expect(find(byOwner).distanceKm655).toBe(want);
      const n = find(near);
      if (n) {
        expect(n.distanceKm655).toBe(want);
        expect(typeof n.distanceKm).toBe('number'); // distance au centre de la recherche : toujours là
      }
    }
  });

  test('préférés ?detail=1 et « vus récemment » du propriétaire : même valeur', async () => {
    const o0 = OWNERS[0].id;
    const fav = await request(app).get('/api/v1/users/me/favorites').query({ detail: 1 }).set(tok(o0, 'owner'));
    const seen = await request(app).get('/api/v1/users/me/viewed-providers').set(tok(o0, 'owner'));
    expect(fav.status).toBe(200);
    expect(seen.status).toBe(200);
    const mine = COUPLES.filter((c) => String(c.owner) === String(o0));
    expect(mine.length).toBeGreaterThan(2);
    for (const list of [fav.body.favorites, seen.body.viewed]) {
      for (const c of mine) {
        const e = list.find((x) => String(x.providerId) === String(c.provId));
        const cand = e.candidacies.find((x) => x.applicationId === String(c.appId));
        expect(cand.distanceKm655).toBe(owner.get(String(c.appId)));
      }
    }
  });

  test('un propriétaire (ou un visiteur) ne reçoit pas de distanceKm655 sur les demandes', async () => {
    const r = await request(app).get('/api/v1/posts/requests').set(tok(OWNERS[1].id, 'owner'));
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.body)).not.toContain('distanceKm655');
  });
});

describe('vie privée : rien de plus que les deux fiches publiques', () => {
  test('la valeur se recalcule avec les SEULS points publics (fiche du prestataire + demande vue par un tiers)', async () => {
    const stranger = tok(oid(), 'sitter');
    const owner = await ownerSide();
    for (const c of COUPLES.slice(0, 60)) {
      // eslint-disable-next-line no-await-in-loop
      const [fiche, post] = await Promise.all([
        request(app).get(`/api/v1/${c.role}s/${c.provId}`).set(stranger),
        request(app).get(`/api/v1/posts/by-id/${c.postId}`).set(stranger),
      ]);
      const f = (fiche.body.sitter || fiche.body.walker || fiche.body).location;
      const p = post.body.post.location;
      expect(f.approxKm).toBeTruthy();
      expect(p.approx).toBe(true);
      expect(kmOf({ lat: p.lat, lng: p.lng }, { lat: f.coordinates[1], lng: f.coordinates[0] })).toBe(owner.get(String(c.appId)));
    }
  });

  test('attaque du propriétaire : 120 déplacements de SA demande (PATCH) → valeurs toutes expliquées par la fiche publique', async () => {
    const c = COUPLES.find((x) => x.role === 'sitter' && PROVIDERS.find((p) => String(p.id) === String(x.provId)).kind === 1);
    const O = tok(c.owner, 'owner');
    const stranger = tok(oid(), 'sitter');
    const fiche = (await request(app).get(`/api/v1/sitters/${c.provId}`).set(stranger)).body.sitter.location;
    const pub = { lat: fiche.coordinates[1], lng: fiche.coordinates[0] };
    const doc = await db.collection('sitters').findOne({ _id: c.provId });
    const home = { lat: doc.homeLocation.coordinates[1], lng: doc.homeLocation.coordinates[0] };
    const start = POSTS.find((p) => String(p.id) === String(c.postId)).exact;
    let explainedByPublic = 0; let explainedByHome = 0;
    for (let i = 0; i < 120; i += 1) {
      const to = { lat: home.lat + (i % 12 - 6) * 0.0047, lng: home.lng + (Math.floor(i / 12) - 5) * 0.0069 }; // pas de ~0,5 km, ±3 km
      // eslint-disable-next-line no-await-in-loop
      const r = await request(app).patch(`/api/v1/posts/${c.postId}`).set(O).send({ location: { lat: to.lat, lng: to.lng, city: 'Ville' } });
      expect(r.status).toBe(200);
      // eslint-disable-next-line no-await-in-loop
      const mine = await request(app).get('/api/v1/applications/my').set(O);
      const got = mine.body.applications.find((a) => String(a.id || a._id) === String(c.appId)).sitter.distanceKm655;
      const postPub = pd.postPublicPoint({ _id: c.postId, location: to });
      if (got === kmOf(postPub, pub)) explainedByPublic += 1;
      if (got === kmOf(to, home)) explainedByHome += 1;
    }
    // 120 sur 120 : chaque valeur est la distance entre deux points PUBLICS (celui de la demande, connu du
    // propriétaire, et celui de la fiche) — elle ne porte aucune information sur le domicile du prestataire.
    expect(explainedByPublic).toBe(120);
    // la règle d'avant (domicile exact) aurait donné d'autres valeurs : la bascule d'arrondi ne suit plus le domicile.
    expect(explainedByHome).toBeLessThan(120);
    await db.collection('posts').updateOne({ _id: c.postId }, { $set: { location: { lat: start.lat, lng: start.lng, city: 'Ville' } } });
  });

  test('attaque du prestataire : déplacer sa position de profil DANS la même case de ~1 km ne change rien', async () => {
    const c = COUPLES.find((x) => x.role === 'walker' && PROVIDERS.find((p) => String(p.id) === String(x.provId)).kind === 0);
    const P = tok(c.provId, 'walker');
    const read = async () => (await request(app).get(`/api/v1/posts/by-id/${c.postId}`).set(P)).body.post.distanceKm655;
    const doc = await db.collection('walkers').findOne({ _id: c.provId });
    const [lng0, lat0] = doc.location.coordinates;
    // ramène le point au centre de sa case de grille, puis le promène de ±0,3 km : la case ne change pas.
    const stepLat = 1 / 111.32; const stepLng = 1 / (111.32 * Math.cos((lat0 * Math.PI) / 180));
    const cLat = Math.round(lat0 / stepLat) * stepLat; const cLng = Math.round(lng0 / stepLng) * stepLng;
    const values = new Set(); const demandPoint = POSTS.find((p) => String(p.id) === String(c.postId)).exact;
    const exactValues = new Set();
    for (let i = 0; i < 25; i += 1) {
      const lat = cLat + ((i % 5) - 2) * 0.12 * stepLat; const lng = cLng + (Math.floor(i / 5) - 2) * 0.12 * stepLng;
      // eslint-disable-next-line no-await-in-loop
      await db.collection('walkers').updateOne({ _id: c.provId }, { $set: { 'location.coordinates': [lng, lat] } });
      // eslint-disable-next-line no-await-in-loop
      values.add(await read());
      exactValues.add(Math.round(haversineKm(lat, lng, demandPoint.lat, demandPoint.lng) * 100));
    }
    expect(values.size).toBe(1); // une seule valeur publique…
    expect(exactValues.size).toBeGreaterThan(1); // …alors que la vraie distance a bougé
    await db.collection('walkers').updateOne({ _id: c.provId }, { $set: { 'location.coordinates': [lng0, lat0] } });
  });
});

describe('ce qui ne change pas', () => {
  test('refus TOO_FAR et filtre « on peut postuler » : toujours sur les positions EXACTES', () => {
    const dist = require('../src/utils/applicationDistance1610');
    const src = require('fs').readFileSync(require.resolve('../src/utils/applicationDistance1610'), 'utf8');
    expect(src).not.toMatch(/pairDistance655/);
    expect(typeof dist.checkApplicantDistance).toBe('function');
  });
  test('ancien appel de la carte de candidat (sans demande) : règle du 05/12 inchangée', () => {
    const v = require('../src/services/ownerCandidateView655');
    const card = v.ownerCandidateCard({ _id: oid(), location: { type: 'Point', coordinates: [2.35, 48.85], city: 'Paris' } }, { id: 'x', name: 'A' }, { lat: 48.9, lng: 2.4 });
    expect(typeof card.distanceKm655).toBe('number');
  });
});
