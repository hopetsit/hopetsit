// 655 (05/12/2026) — VIE PRIVÉE DES DEMANDES (pendant « propriétaire » du lot 655).
// La position d'une demande (souvent le domicile du propriétaire) :
//  - un TIERS (prestataire, autre propriétaire) ne reçoit que le point FLOUTÉ (graine = id de la demande),
//    et rayon / tri / distance sont calculés sur ce point (attaques par rayon, par distance, par
//    déplacement de son propre point de recherche) ;
//  - le PROPRIÉTAIRE reçoit l'exact, et une modification sans toucher au lieu ne change RIEN en base ;
//  - le prestataire dont la réservation est PAYÉE reçoit l'exact ;
//  - le ciblage (alerte 100 km, APPLY_MAX_KM) lit toujours la base exacte.
// + fiche publique /walkers/:id et /sitters/:id : aucun champ interne pour un autre lecteur.
// VRAIE base Mongo en mémoire, VRAIS routeurs, vrai contrôle des jetons.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'p');

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));

const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { haversineKm } = require('../src/utils/searchRadius');
const { blurLngLat } = require('../src/utils/coarseLocation');

let mongo; let app; let db;
const OID = (h) => new mongoose.Types.ObjectId(h);
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => ({ Authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });

// Domicile EXACT du propriétaire (= lieu de la demande « chez moi »).
const HOME = { lat: 48.8723456, lng: 2.3312345 };
const OWNER_PROFILE = { lat: 48.8724444, lng: 2.3313333 };
// Ids FIXES : le floutage dépend de l'id ; P1 → point affiché à 0,70 km du domicile.
const P1 = OID('65b000000000000000000002'); const P2 = OID('65b000000000000000000003');
const O1 = oid(); const O2 = oid(); const S1 = oid(); const S2 = oid(); const W1 = oid();
const B1 = oid(); const B2 = oid(); const A1 = oid(); const A2 = oid();
const EXACT_NUMS = [HOME.lat, HOME.lng, OWNER_PROFILE.lat, OWNER_PROFILE.lng];

const kmTo = (a, b) => haversineKm(a.lat, a.lng, b.lat, b.lng);
const move = (p, dxKm, dyKm) => ({ lat: p.lat + dyKm / 111.32, lng: p.lng + dxKm / (111.32 * Math.cos((p.lat * Math.PI) / 180)) });
const SHOWN = (() => { const [lng, lat] = blurLngLat(HOME.lat, HOME.lng, String(P1)); return { lat, lng }; })();
function numbersIn(x, acc = []) {
  if (typeof x === 'number') acc.push(x);
  else if (Array.isArray(x)) x.forEach((v) => numbersIn(v, acc));
  else if (x && typeof x === 'object') Object.values(x).forEach((v) => numbersIn(v, acc));
  return acc;
}
function expectNoExact(body, label) {
  const nums = numbersIn(body);
  const hits = EXACT_NUMS.filter((e) => nums.some((n) => Math.abs(n - e) < 1e-7));
  expect({ label, hits }).toEqual({ label, hits: [] });
  expect(JSON.stringify(body).includes('12 rue du Domicile')).toBe(false);
}
function trilaterate(centers, radiiKm) {
  const o = centers[0];
  const toXY = (p) => [(p.lng - o.lng) * 111.32 * Math.cos((o.lat * Math.PI) / 180), (p.lat - o.lat) * 111.32];
  const [p1, p2, p3] = centers.map(toXY);
  const [r1, r2, r3] = radiiKm;
  const A = 2 * (p2[0] - p1[0]); const B = 2 * (p2[1] - p1[1]);
  const C = r1 * r1 - r2 * r2 - p1[0] ** 2 + p2[0] ** 2 - p1[1] ** 2 + p2[1] ** 2;
  const D = 2 * (p3[0] - p2[0]); const E = 2 * (p3[1] - p2[1]);
  const F = r2 * r2 - r3 * r3 - p2[0] ** 2 + p3[0] ** 2 - p2[1] ** 2 + p3[1] ** 2;
  const x = (C * E - F * B) / (E * A - B * D);
  const y = (C * D - A * F) / (B * D - A * E);
  return { lat: o.lat + y / 111.32, lng: o.lng + x / (111.32 * Math.cos((o.lat * Math.PI) / 180)) };
}
const dbPost = (id) => db.collection('posts').findOne({ _id: id });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db;
  const future = (d) => new Date(Date.now() + d * 86400000);
  const person = (id, name, p, city, extra = {}) => ({
    _id: id, name, email: `${String(id)}@example.test`, password: 'x'.repeat(20), status: 'active', createdAt: new Date(),
    location: { type: 'Point', coordinates: [p.lng, p.lat], city }, oldId: Math.floor(Math.random() * 1e9), ...extra,
  });
  await db.collection('owners').insertMany([
    person(O1, 'Olivier Owner', OWNER_PROFILE, 'Paris', { address: '12 rue du Domicile' }),
    person(O2, 'Odile Autre', { lat: 48.80, lng: 2.30 }, 'Paris'),
  ]);
  // Prestataires : ville « Lyon » au profil pour que le repli « même ville » ne court-circuite pas le rayon.
  await db.collection('sitters').insertMany([
    person(S1, 'Alice Martin', { lat: 48.85, lng: 2.35 }, 'Lyon', { isStaff: false, lastSeenAt: new Date(), hiddenFromPublic: false, kycFreeRetries: 2, billingMandateAcceptedAt: new Date(), billingMandateVersion: 'v2' }),
    person(S2, 'Bruno Petit', { lat: 48.84, lng: 2.36 }, 'Lyon'),
  ]);
  await db.collection('walkers').insertOne(person(W1, 'Chloé Durand', { lat: 48.86, lng: 2.34 }, 'Lyon', {
    isStaff: false, lastSeenAt: new Date(), hiddenFromPublic: false, kycFreeRetries: 2, billingMandateAcceptedAt: new Date(), billingMandateVersion: 'v2',
  }));
  const post = (id, extra = {}) => ({
    _id: id, ownerId: O1, postType: 'request', body: 'Garde de Rex chez moi', status: 'open', serviceTypes: ['house_sitting'],
    serviceLocation: 'at_owner', startDate: future(5), endDate: future(7), createdAt: new Date(),
    location: { lat: HOME.lat, lng: HOME.lng, city: 'Paris', postalCode: '75009', address: '12 rue du Domicile', label: 'Paris 9e' },
    ...extra,
  });
  await db.collection('posts').insertMany([
    post(P1),
    // P2 : réservée par S1 (réservation B1 PAYÉE) ; S2 a une réservation B2 NON payée sur rien d'autre.
    post(P2, { reservedBy: { bookingId: B1, providerRole: 'sitter', providerId: S1, providerName: 'Alice', reservedAt: new Date() } }),
  ]);
  await db.collection('bookings').insertMany([
    { _id: B1, ownerId: O1, sitterId: S1, postId: P2, status: 'paid', paymentStatus: 'paid', serviceType: 'house_sitting', startDate: future(5), endDate: future(7), pricing: { totalPrice: 80, currency: 'EUR' }, createdAt: new Date() },
    { _id: B2, ownerId: O1, sitterId: S2, postId: P1, status: 'accepted', paymentStatus: 'pending', serviceType: 'house_sitting', startDate: future(5), endDate: future(7), pricing: { totalPrice: 80, currency: 'EUR' }, createdAt: new Date() },
  ]);
  await db.collection('applications').insertMany([
    { _id: A1, ownerId: O1, sitterId: S1, walkerId: null, postId: P2, bookingId: B1, status: 'accepted', archivedAt: null, pricing: { totalPrice: 80, currency: 'EUR' }, createdAt: new Date() },
    { _id: A2, ownerId: O1, sitterId: S2, walkerId: null, postId: P1, bookingId: B2, status: 'accepted', archivedAt: null, pricing: { totalPrice: 80, currency: 'EUR' }, createdAt: new Date() },
  ]);
  app = express();
  app.use(express.json());
  app.use('/api/v1/posts', require('../src/routes/postRoutes'));
  app.use('/api/v1/applications', require('../src/routes/applicationRoutes'));
  app.use('/api/v1/users', require('../src/routes/userRoutes'));
  app.use('/api/v1/sitters', require('../src/routes/sitterRoutes'));
  app.use('/api/v1/walkers', require('../src/routes/walkerRoutes'));
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

test('le jeu de données floute vraiment (sinon les tests ne prouveraient rien)', () => {
  expect(kmTo(SHOWN, HOME)).toBeGreaterThan(0.5);
});

describe('Un TIERS ne reçoit jamais le point exact d’une demande', () => {
  const thirds = [['gardien', () => tok(S2, 'sitter')], ['promeneur', () => tok(W1, 'walker')], ['autre propriétaire', () => tok(O2, 'owner')]];
  test.each(thirds)('GET /posts — %s', async (_l, h) => {
    const r = await request(app).get('/api/v1/posts').set(h());
    expect(r.status).toBe(200);
    const p = r.body.posts.find((x) => x.id === String(P1));
    expect(p).toBeTruthy();
    expectNoExact(r.body, 'GET /posts');
    expect(p.location).toMatchObject({ city: 'Paris', lat: SHOWN.lat, lng: SHOWN.lng, approx: true, postalCode: '75009' });
    // adresse jamais ; libellé avec chiffres (« Paris 9e », pourrait être « 12 rue … ») retiré
    expect(p.location.address).toBeUndefined();
    expect(p.location.label).toBeUndefined();
  });
  test.each(thirds)('GET /posts/by-id/:id — %s (et le propriétaire peuplé : position de profil floutée)', async (_l, h) => {
    const r = await request(app).get(`/api/v1/posts/by-id/${P1}`).set(h());
    expect(r.status).toBe(200);
    expectNoExact(r.body, 'by-id');
    expect(r.body.post.location.lat).toBe(SHOWN.lat);
  });
  test('GET /posts/requests (feed gardien)', async () => {
    const r = await request(app).get('/api/v1/posts/requests').set(tok(S2, 'sitter'));
    expect(r.status).toBe(200);
    expect(r.body.posts.find((x) => x.id === String(P1))).toBeTruthy();
    expectNoExact(r.body, 'feed');
  });
  test('GET /posts/media, like, commentaire : jamais l’exact', async () => {
    const m = await request(app).get('/api/v1/posts/media').set(tok(S2, 'sitter'));
    expect(m.status).toBe(200);
    expectNoExact(m.body, 'media');
    const l = await request(app).post(`/api/v1/posts/${P1}/like`).set(tok(S2, 'sitter'));
    expect(l.status).toBe(200);
    expectNoExact(l.body, 'like');
    const c = await request(app).post(`/api/v1/posts/${P1}/comments`).set(tok(S2, 'sitter')).send({ body: 'Disponible !' });
    expect([200, 201]).toContain(c.status);
    expectNoExact(c.body, 'comment');
  });
  test('GET /posts/requests/nearby : point affiché, aucune valeur exacte', async () => {
    const r = await request(app).get('/api/v1/posts/requests/nearby').query({ lat: 48.86, lng: 2.34, radiusInMeters: 20000 }).set(tok(S2, 'sitter'));
    expect(r.status).toBe(200);
    const p = r.body.posts.find((x) => x.id === String(P1));
    expectNoExact(r.body, 'nearby');
    expect(p.location.lat).toBe(SHOWN.lat);
    expect(Math.abs(p.distanceKm - kmTo({ lat: 48.86, lng: 2.34 }, SHOWN))).toBeLessThanOrEqual(0.051);
  });
  test('GET /posts/requests/by-owner/:id : distance depuis le point affiché', async () => {
    const at = move(SHOWN, 3.2, 0);
    const r = await request(app).get(`/api/v1/posts/requests/by-owner/${O1}`).query(at).set(tok(S2, 'sitter'));
    expect(r.status).toBe(200);
    expectNoExact(r.body, 'by-owner');
    const p = (r.body.posts || r.body.requests || []).find((x) => x.id === String(P1));
    expect(p.distanceKm).toBe(Math.max(1, Math.round(kmTo(at, SHOWN))));
  });
  test('GET /applications/my (prestataire, réservation NON payée) : position de profil du propriétaire floutée', async () => {
    const r = await request(app).get('/api/v1/applications/my').set(tok(S2, 'sitter'));
    expect(r.status).toBe(200);
    const a = r.body.applications.find((x) => x.id === String(A2));
    expect(a.owner).toBeTruthy();
    expectNoExact(r.body.applications, 'applications prestataire');
    expect(kmTo(OWNER_PROFILE, { lat: a.owner.location.lat, lng: a.owner.location.lng })).toBeLessThanOrEqual(1);
  });
});

describe('ATTAQUES — rien ne se recoupe vers le domicile', () => {
  const nearbyHit = async (c, rM) => {
    const r = await request(app).get('/api/v1/posts/requests/nearby').query({ lat: c.lat, lng: c.lng, radiusInMeters: rM }).set(tok(S2, 'sitter'));
    expect(r.status).toBe(200);
    return r.body.posts.find((x) => x.id === String(P1)) || null;
  };
  async function minRadiusM(c) {
    let lo = 100; let hi = 8000;
    if (!(await nearbyHit(c, hi))) return null;
    while (hi - lo > 2) { const mid = Math.floor((lo + hi) / 2); if (await nearbyHit(c, mid)) hi = mid; else lo = mid; }
    return hi;
  }
  test('rayon : présence = fonction du point AFFICHÉ (12 centres, rayon 400 m)', async () => {
    const centers = [HOME, SHOWN, ...[0, 60, 120, 180, 240, 300].map((deg) => move(HOME, 0.3 * Math.cos(deg * Math.PI / 180), 0.3 * Math.sin(deg * Math.PI / 180))),
      move(SHOWN, 0.3, 0), move(SHOWN, -0.3, 0.1), move(HOME, 0.1, 0.1), move(HOME, -0.05, -0.12)];
    const wrong = [];
    for (const c of centers) {
      const d = kmTo(c, SHOWN);
      if (Math.abs(d - 0.4) < 0.005) continue;
      const shown = !!(await nearbyHit(c, 400));
      if (shown !== (d <= 0.4)) wrong.push({ c, shown, dShown: d.toFixed(3), dHome: kmTo(c, HOME).toFixed(3) });
    }
    expect(wrong).toEqual([]);
  });
  test('trilatération par le rayon minimal (3 centres) : ne retrouve que le point public', async () => {
    const centers = [move(HOME, -2, -1), move(HOME, 2.2, -0.8), move(HOME, 0.3, 2.5)];
    const radii = [];
    for (const c of centers) radii.push((await minRadiusM(c)) / 1000);
    const est = trilaterate(centers, radii);
    // eslint-disable-next-line no-console
    console.log(`[rayon] estimation à ${Math.round(kmTo(est, HOME) * 1000)} m du domicile, ${Math.round(kmTo(est, SHOWN) * 1000)} m du point public`);
    expect(kmTo(est, SHOWN) * 1000).toBeLessThanOrEqual(30);
    expect(kmTo(est, HOME) * 1000).toBeGreaterThan(500);
  }, 60000);
  test('trilatération par distanceKm (3 centres) : ne retrouve que le point public', async () => {
    const centers = [move(HOME, -3, -1), move(HOME, 3.1, -0.7), move(HOME, 0.4, 3.3)];
    const radii = [];
    for (const c of centers) radii.push((await nearbyHit(c, 20000)).distanceKm);
    const est = trilaterate(centers, radii);
    // eslint-disable-next-line no-console
    console.log(`[distance] estimation à ${Math.round(kmTo(est, HOME) * 1000)} m du domicile, ${Math.round(kmTo(est, SHOWN) * 1000)} m du point public`);
    expect(kmTo(est, SHOWN) * 1000).toBeLessThanOrEqual(150);
    expect(kmTo(est, HOME) * 1000).toBeGreaterThan(500);
  });
  test('déplacement de son point de recherche (by-owner, bascule 1 → 2 km) : ne retrouve que le point public', async () => {
    const km = async (at) => {
      const r = await request(app).get(`/api/v1/posts/requests/by-owner/${O1}`).query(at).set(tok(S2, 'sitter'));
      return (r.body.posts || r.body.requests || []).find((x) => x.id === String(P1)).distanceKm;
    };
    const edge = async (dx, dy) => {
      let lo = 0.5; let hi = 3.5;
      for (let i = 0; i < 14; i += 1) { const mid = (lo + hi) / 2; if ((await km(move(HOME, dx * mid, dy * mid))) >= 2) hi = mid; else lo = mid; }
      return move(HOME, dx * hi, dy * hi);
    };
    const pts = [await edge(1, 0), await edge(-0.5, 0.866), await edge(-0.5, -0.866)];
    const est = trilaterate(pts, [1.5, 1.5, 1.5]);
    // eslint-disable-next-line no-console
    console.log(`[by-owner] estimation à ${Math.round(kmTo(est, HOME) * 1000)} m du domicile, ${Math.round(kmTo(est, SHOWN) * 1000)} m du point public`);
    expect(kmTo(est, SHOWN) * 1000).toBeLessThanOrEqual(30);
    expect(kmTo(est, HOME) * 1000).toBeGreaterThan(500);
  }, 60000);
  test('ordre de /posts/requests/nearby : trié sur la distance affichée', async () => {
    const r = await request(app).get('/api/v1/posts/requests/nearby').query({ lat: 48.86, lng: 2.34, radiusInMeters: 20000 }).set(tok(S2, 'sitter'));
    const d = r.body.posts.map((p) => p.distanceKm);
    expect(d).toEqual([...d].sort((a, b) => a - b));
  });
});

describe('Le PROPRIÉTAIRE garde l’exact, et sa modification ne réécrit jamais un point flouté', () => {
  test('GET /posts/my, /posts/by-id, /users/me/profile : position exacte', async () => {
    const my = await request(app).get('/api/v1/posts/my').set(tok(O1, 'owner'));
    expect(my.status).toBe(200);
    const p = my.body.posts.find((x) => x.id === String(P1));
    expect(p.location).toMatchObject({ lat: HOME.lat, lng: HOME.lng, address: '12 rue du Domicile' });
    const one = await request(app).get(`/api/v1/posts/by-id/${P1}`).set(tok(O1, 'owner'));
    expect(one.body.post.location.lat).toBe(HOME.lat);
    const prof = await request(app).get('/api/v1/users/me/profile').set(tok(O1, 'owner'));
    expect(prof.status).toBe(200);
    expect(prof.body.profile.posts.find((x) => x.id === String(P1)).location.lng).toBe(HOME.lng);
  });
  test('je modifie ma demande SANS toucher au lieu (le formulaire renvoie ce qu’il a lu) → position en base inchangée, au mètre', async () => {
    const before = (await dbPost(P1)).location;
    const my = await request(app).get('/api/v1/posts/my').set(tok(O1, 'owner'));
    const read = my.body.posts.find((x) => x.id === String(P1));
    const r = await request(app).patch(`/api/v1/posts/${P1}`).set(tok(O1, 'owner'))
      .send({ body: 'Garde de Rex (texte modifié)', location: read.location });
    expect(r.status).toBe(200);
    const after = (await dbPost(P1)).location;
    expect(after.lat).toBe(before.lat);
    expect(after.lng).toBe(before.lng);
    expect(kmTo(after, HOME) * 1000).toBe(0);
    expect(r.body.post.location.lat).toBe(HOME.lat);
  });
  test('même chose si le formulaire renvoie le point FLOUTÉ lu ailleurs (+ approx) → base inchangée, marqueurs jamais enregistrés', async () => {
    const pub = await request(app).get(`/api/v1/posts/by-id/${P1}`).set(tok(S2, 'sitter'));
    const r = await request(app).patch(`/api/v1/posts/${P1}`).set(tok(O1, 'owner'))
      .send({ body: 'Garde de Rex (2)', location: pub.body.post.location });
    expect(r.status).toBe(200);
    const after = (await dbPost(P1)).location;
    expect(after.lat).toBe(HOME.lat);
    expect(after.lng).toBe(HOME.lng);
    expect(after.approx).toBeUndefined();
    expect(after.approxKm).toBeUndefined();
  });
  test('modification sans champ location : base inchangée', async () => {
    await request(app).patch(`/api/v1/posts/${P1}`).set(tok(O1, 'owner')).send({ body: 'Garde de Rex (3)' });
    const after = (await dbPost(P1)).location;
    expect([after.lat, after.lng]).toEqual([HOME.lat, HOME.lng]);
  });
  test('un VRAI nouveau lieu est bien enregistré (pas de fausse restauration), puis on remet le domicile', async () => {
    const elsewhere = move(HOME, 4, 1);
    await request(app).patch(`/api/v1/posts/${P1}`).set(tok(O1, 'owner')).send({ location: { lat: elsewhere.lat, lng: elsewhere.lng, city: 'Paris' } });
    expect((await dbPost(P1)).location.lat).toBeCloseTo(elsewhere.lat, 9);
    await request(app).patch(`/api/v1/posts/${P1}`).set(tok(O1, 'owner')).send({ location: { lat: HOME.lat, lng: HOME.lng, city: 'Paris', postalCode: '75009', address: '12 rue du Domicile', label: 'Paris 9e' } });
    expect((await dbPost(P1)).location.lat).toBe(HOME.lat);
  });
});

describe('Prestataire dont la réservation est PAYÉE : exact', () => {
  test('GET /posts/by-id (S1, réservation payée) → exact ; S2 (pas la sienne) → flouté', async () => {
    const r1 = await request(app).get(`/api/v1/posts/by-id/${P2}`).set(tok(S1, 'sitter'));
    expect(r1.body.post.location.lat).toBe(HOME.lat);
    const r2 = await request(app).get(`/api/v1/posts/by-id/${P2}`).set(tok(S2, 'sitter'));
    expectNoExact(r2.body.post.location, 'P2 vu par S2');
  });
  test('réservation repassée NON payée → flouté pour S1 aussi', async () => {
    await db.collection('bookings').updateOne({ _id: B1 }, { $set: { paymentStatus: 'pending' } });
    const r = await request(app).get(`/api/v1/posts/by-id/${P2}`).set(tok(S1, 'sitter'));
    expectNoExact(r.body.post.location, 'P2 non payée');
    await db.collection('bookings').updateOne({ _id: B1 }, { $set: { paymentStatus: 'paid' } });
  });
  test('GET /applications/my (S1, payée) : position de profil du propriétaire exacte', async () => {
    const r = await request(app).get('/api/v1/applications/my').set(tok(S1, 'sitter'));
    const a = r.body.applications.find((x) => x.id === String(A1));
    expect(a.owner.location.lat).toBe(OWNER_PROFILE.lat);
  });
});

describe('Le CIBLAGE lit toujours la base exacte (rien ne change)', () => {
  // Le point affiché est au SUD du domicile : un point plein nord, à d km du domicile (méridien,
  // distance exacte), est à plus de d km du point affiché.
  const away = (d) => {
    expect(SHOWN.lat).toBeLessThan(HOME.lat);
    return { lat: HOME.lat + d / ((Math.PI * 6371) / 180), lng: HOME.lng };
  };
  // ZOE (contrôle de nuit) — le refus est désormais jugé sur le point AFFICHÉ + 1 km de marge (le km du refus et la liste
  // B2 retrouvaient le domicile, tests/zoe655Demandes.test.js). Garantie gardée : jamais refusé à moins de la limite du
  // VRAI point (donc jamais refusé après avoir été prévenu) ; au-delà de limite + 2 km du vrai point : toujours refusé.
  test('APPLY_MAX_KM (100 km par défaut) : 0,3 km en deçà du domicile → accepté ; limite + 2 km → refusé', async () => {
    const dist = require('../src/utils/applicationDistance1610');
    const lim = dist.maxKm();
    expect(lim).toBeGreaterThan(0);
    const post = await dbPost(P1);
    const inside = away(lim - 0.3); const outside = away(lim + 2);
    expect(kmTo(inside, SHOWN)).toBeGreaterThan(lim); // au-delà du point affiché, mais dans la marge
    const okIn = await dist.checkApplicantDistance({ post, provider: { location: { type: 'Point', coordinates: [inside.lng, inside.lat] } } });
    const okOut = await dist.checkApplicantDistance({ post, provider: { location: { type: 'Point', coordinates: [outside.lng, outside.lat] } } });
    expect(okIn.ok).toBe(true);
    expect(okOut.ok).toBe(false);
    // le km rendu est celui du point affiché (jamais un oracle du domicile)
    expect(okOut.km).toBe(Math.round(kmTo(outside, SHOWN) * 10) / 10);
  });
  test('alerte « nouvelle demande » (100 km) : un promeneur à 99,7 km du domicile (≈ 100,4 km du point affiché) est prévenu', async () => {
    const at = away(99.7);
    expect(kmTo(at, SHOWN)).toBeGreaterThan(100);
    const WX = oid();
    await db.collection('walkers').insertOne({ _id: WX, name: 'Loin', email: `${WX}@example.test`, status: 'active', appLocale: 'fr',
      location: { type: 'Point', coordinates: [at.lng, at.lat], city: 'Ailleurs' }, createdAt: new Date() });
    const post = await mongoose.model('Post').findById(P1).lean();
    const postController = require('../src/controllers/postController');
    const owner = await db.collection('owners').findOne({ _id: O1 });
    const bilan = await new Promise((resolve) => postController.notifyNearbyProviders({
      newPost: { ...post, serviceTypes: ['dog_walking'] }, postPayload: { location: post.location, targetProvider: null },
      normalizedServices: ['dog_walking'], owner, ownerId: String(O1), opts: { dryRun: true, onDone: resolve },
    }));
    const ids = (bilan.candidates || []).map((c) => String(c.id || c));
    expect(ids).toContain(String(WX));
  });
});

describe('Fiches publiques : aucun champ interne pour un autre lecteur', () => {
  const INTERNAL = ['isStaff', 'lastSeenAt', 'hiddenFromPublic', 'status', 'kycFreeRetries', 'billingMandateAcceptedAt', 'billingMandateVersion', 'oldId', '__v'];
  test.each([['visiteur', {}], ['propriétaire', null], ['autre gardien', null]])('/walkers/:id et /sitters/:id — %s', async (label) => {
    const h = label === 'visiteur' ? {} : label === 'propriétaire' ? tok(O2, 'owner') : tok(S2, 'sitter');
    const w = await request(app).get(`/api/v1/walkers/${W1}`).set(h);
    const s = await request(app).get(`/api/v1/sitters/${S1}`).set(h);
    expect(w.status).toBe(200);
    expect(s.status).toBe(200);
    const wp = w.body.walker; const sp = s.body.sitter;
    expect(INTERNAL.filter((k) => k in wp)).toEqual([]);
    expect(INTERNAL.filter((k) => k in sp)).toEqual([]);
  });
  test('la personne elle-même garde ses champs (ex. status) sur sa propre fiche promeneur', async () => {
    const w = await request(app).get(`/api/v1/walkers/${W1}`).set(tok(W1, 'walker'));
    expect(w.body.walker.status).toBe('active');
  });
});
