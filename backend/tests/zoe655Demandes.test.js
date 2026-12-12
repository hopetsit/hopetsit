// ZOE (05/12/2026, contrôle de nuit du lot « vie privée des demandes » 655) — attaques rejouées sur les VRAIS routeurs.
// Trois oracles retrouvaient le domicile d'un propriétaire sur le lot tel que livré (mesuré au banc HTTP) :
//  · le km au dixième du refus TOO_FAR (39 m en 9 requêtes) ;
//  · la liste /posts/requests/nearby filtrée par la règle des 100 km (point B2) en déplaçant SA position de profil
//    (POST /users/me/home-position, sans limite) autour de la frontière (0 m en 144 requêtes) ;
//  · le compteur public /posts/requests/public-stats, sans compte (4 m en 54 requêtes).
// Corrigé : ces trois calculs se font sur le point AFFICHÉ (+ marge de 1 km pour le refus, jamais un refus pour une
// personne à moins de 100 km du vrai point). Plus : nom de famille sur /users/owners/:id/public, prix « dès » des
// épingles égal au centime au prix payé, et la modification d'une demande ne dégrade jamais la position.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'z');

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));
jest.mock('../src/utils/geocodeCity', () => ({ ...jest.requireActual('../src/utils/geocodeCity'), geocodeCity: jest.fn(async () => null) }));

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
const HOME = { lat: 48.8723456, lng: 2.3312345 };
const P1 = OID('65b000000000000000000002'); // point affiché à ~0,7 km du domicile
const O1 = oid(); const O2 = oid(); const ATT = oid(); const PET = oid();
const SHOWN = (() => { const [lng, lat] = blurLngLat(HOME.lat, HOME.lng, String(P1)); return { lat, lng }; })();
const km = (a, b) => haversineKm(a.lat, a.lng, b.lat, b.lng);
const dest = (p, d, brgDeg) => {
  const R = 6371.0088; const t = (brgDeg * Math.PI) / 180; const la = (p.lat * Math.PI) / 180; const lo = (p.lng * Math.PI) / 180; const r = d / R;
  const la2 = Math.asin(Math.sin(la) * Math.cos(r) + Math.cos(la) * Math.sin(r) * Math.cos(t));
  const lo2 = lo + Math.atan2(Math.sin(t) * Math.sin(r) * Math.cos(la), Math.cos(r) - Math.sin(la) * Math.sin(la2));
  return { lat: (la2 * 180) / Math.PI, lng: (lo2 * 180) / Math.PI };
};
// point qui minimise Σ(dist − r)², recherche de plus en plus fine
function fit(circles, start) {
  let best = start; let span = 5;
  const cost = (p) => circles.reduce((s, c) => s + (km(p, c.c) - c.r) ** 2, 0);
  while (span > 0.001) {
    let b = best; let bc = cost(best);
    for (let i = -8; i <= 8; i += 1) for (let j = -8; j <= 8; j += 1) {
      const p = dest(dest(best, Math.abs((i * span) / 8), i >= 0 ? 0 : 180), Math.abs((j * span) / 8), j >= 0 ? 90 : 270);
      const c = cost(p); if (c < bc) { bc = c; b = p; }
    }
    best = b; span /= 3;
  }
  return best;
}
const placeAttacker = (p) => db.collection('sitters').updateOne({ _id: ATT }, { $set: { 'location.coordinates': [p.lng, p.lat] } });
const apply = () => request(app).post(`/api/v1/applications?ownerId=${O1}`).set(tok(ATT, 'sitter')).send({
  postId: String(P1), petIds: [String(PET)], serviceType: 'house_sitting', houseSittingVenue: 'owners_home', timeSlot: '10:00',
  serviceDate: new Date(Date.now() + 5 * 864e5).toISOString(), startDate: new Date(Date.now() + 5 * 864e5).toISOString(),
  endDate: new Date(Date.now() + 7 * 864e5).toISOString(), description: 'test',
});
const listed = async () => {
  const r = await request(app).get(`/api/v1/posts/requests/nearby?lat=${SHOWN.lat}&lng=${SHOWN.lng}&maxDistance=500`).set(tok(ATT, 'sitter'));
  expect(r.status).toBe(200);
  return r.body.posts.some((p) => p.id === String(P1));
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db;
  for (const c of ['sitters', 'walkers', 'owners']) await db.collection(c).createIndex({ location: '2dsphere' });
  const future = (d) => new Date(Date.now() + d * 86400000);
  await db.collection('owners').insertMany([
    { _id: O1, name: 'Olivier Dupont-Secret', email: 'olivier.reel@exemple.fr', password: 'x'.repeat(20), status: 'active', emailVerified: true, createdAt: new Date(), location: { type: 'Point', coordinates: [HOME.lng, HOME.lat], city: 'Paris' } },
    { _id: O2, name: 'Odile Autre', email: 'odile@exemple.fr', password: 'x'.repeat(20), status: 'active', createdAt: new Date(), location: { type: 'Point', coordinates: [2.30, 48.80], city: 'Paris' } },
  ]);
  await db.collection('pets').insertOne({ _id: PET, ownerId: O1, petName: 'Rex', name: 'Rex', category: 'dog', createdAt: new Date() });
  await db.collection('sitters').insertOne({ _id: ATT, name: 'Atta Kant', email: 'atta@exemple.fr', password: 'x'.repeat(20), status: 'active', createdAt: new Date(),
    hourlyRate: 10, dailyRate: 40, currency: 'EUR', appLocale: 'fr', canServiceAtOwner: true, canServiceAtSitter: true,
    location: { type: 'Point', coordinates: [2.2, 48.8], city: 'Nulle-part' } });
  await db.collection('posts').insertOne({ _id: P1, ownerId: O1, postType: 'request', body: 'Garde de Rex chez moi', status: 'open', serviceTypes: ['house_sitting'],
    serviceLocation: 'at_owner', startDate: future(5), endDate: future(7), createdAt: new Date(), petId: PET, petIds: [PET],
    location: { lat: HOME.lat, lng: HOME.lng, city: 'Paris', postalCode: '75009', address: '12 rue du Domicile' } });
  app = express();
  app.use(express.json());
  app.use('/api/v1/posts', require('../src/routes/postRoutes'));
  app.use('/api/v1/applications', require('../src/routes/applicationRoutes'));
  app.use('/api/v1/users', require('../src/routes/userRoutes'));
}, 120000);

afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });

test('le jeu de données floute vraiment', () => { expect(km(SHOWN, HOME)).toBeGreaterThan(0.5); });

// 663 (PAM, 12/12/2026) — la limite de candidature est passée de 100 à 250 km (APPLY_MAX_KM) : ces deux tests de
// confidentialité se placent désormais par rapport à la limite EN VIGUEUR (LIM), plus à « 100 » en dur.
const LIM = require('../src/utils/applicationDistance1610').maxKm();

test('refus TOO_FAR : son km depuis 3 positions ne mène qu’au point affiché, jamais au domicile', async () => {
  const circles = [];
  for (const brg of [30, 150, 270]) {
    const P = dest(SHOWN, LIM + 10, brg);
    await placeAttacker(P);
    const r = await apply();
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('TOO_FAR');
    expect(r.body.limitKm).toBe(LIM);
    expect(r.body.error).toMatch(new RegExp(`^Cette demande est à ${LIM + 10} km de toi`));
    circles.push({ c: P, r: r.body.km });
  }
  const est = fit(circles, SHOWN);
  expect(km(est, SHOWN)).toBeLessThan(0.08);
  expect(km(est, HOME)).toBeGreaterThan(0.5);
}, 60000);

test('frontière de la limite de candidature (liste B2) en déplaçant sa position de profil : on ne retrouve que le point affiché', async () => {
  const circles = [];
  for (const brg of [0, 120, 240]) {
    let lo = LIM - 5; let hi = LIM + 6;
    for (let k = 0; k < 14; k += 1) {
      const m = (lo + hi) / 2;
      await placeAttacker(dest(SHOWN, m, brg));
      if (await listed()) lo = m; else hi = m;
    }
    expect(lo).toBeGreaterThan(LIM - 5); // la frontière existe bien dans la fenêtre sondée
    expect(hi).toBeLessThan(LIM + 6);
    circles.push({ c: dest(SHOWN, (lo + hi) / 2, brg), r: LIM });
  }
  const est = fit(circles, SHOWN);
  expect(km(est, SHOWN)).toBeLessThan(0.05);
  expect(km(est, HOME)).toBeGreaterThan(0.5);
}, 120000);

test('liste et refus disent toujours la même chose, et personne à moins de 100 km du vrai point n’est refusé', async () => {
  for (let i = 0; i < 24; i += 1) {
    const brg = i * 15;
    const d = 98 + (i % 6) * 0.8; // 98 → 102 km du point affiché
    await placeAttacker(dest(SHOWN, d, brg));
    const l = await listed();
    const r = await apply();
    if (r.status === 201 || r.status === 200) await db.collection('applications').deleteMany({ sitterId: ATT });
    expect({ brg, d, listed: l, refused: r.body.code === 'TOO_FAR' }).toEqual({ brg, d, listed: l, refused: !l });
  }
  for (const brg of [0, 45, 90, 135, 180, 225, 270, 315]) {
    await placeAttacker(dest(HOME, 99.9, brg)); // prévenu par l'alerte (100 km du vrai point)
    const r = await apply();
    expect({ brg, code: r.body.code || null }).toEqual({ brg, code: null });
    await db.collection('applications').deleteMany({ sitterId: ATT });
    expect(await listed()).toBe(true);
  }
}, 120000);

test('position de profil : déplacements répétés acceptés (c’est pourquoi aucun calcul ne doit lire le domicile)', async () => {
  const a = await request(app).post('/api/v1/users/me/home-position').set(tok(ATT, 'sitter')).send({ lat: 40, lng: -3.7, city: 'X' });
  const b = await request(app).post('/api/v1/users/me/home-position').set(tok(ATT, 'sitter')).send({ lat: 49.8, lng: 2.3, city: 'X' });
  expect([a.body.updated > 0, b.body.updated > 0]).toEqual([true, true]);
});

describe('compteur public /posts/requests/public-stats (sans compte)', () => {
  beforeEach(() => require('../src/utils/publicRequestStats1617')._resetForTest());
  test('le cercle est jugé sur le point affiché, pas sur le domicile', async () => {
    const d = km(SHOWN, HOME); // ~0,7 km
    // cercle qui contient le domicile mais pas le point affiché
    const C1 = dest(HOME, 2, ((Math.atan2(HOME.lng - SHOWN.lng, HOME.lat - SHOWN.lat) * 180) / Math.PI + 360) % 360);
    const r1 = Math.min(km(C1, SHOWN) - 0.05, km(C1, HOME) + (km(C1, SHOWN) - km(C1, HOME)) / 2);
    expect(km(C1, HOME)).toBeLessThan(r1);
    expect(km(C1, SHOWN)).toBeGreaterThan(r1);
    const a = await request(app).get(`/api/v1/posts/requests/public-stats?lat=${C1.lat}&lng=${C1.lng}&radius=${r1}`);
    expect(a.status).toBe(200);
    expect(a.body.count).toBe(0);
    // cercle qui contient le point affiché : compté, bulle = point affiché
    const b = await request(app).get(`/api/v1/posts/requests/public-stats?lat=${SHOWN.lat}&lng=${SHOWN.lng}&radius=1`);
    expect(b.body.count).toBe(1);
    expect(b.body.bubbles[0]).toMatchObject({ lat: SHOWN.lat, lng: SHOWN.lng });
    expect(d).toBeGreaterThan(0.5);
  });
});

describe('profil public d’un propriétaire', () => {
  test('un tiers lit « Olivier D. », jamais le nom de famille', async () => {
    for (const h of [tok(ATT, 'sitter'), tok(O2, 'owner')]) {
      const r = await request(app).get(`/api/v1/users/owners/${O1}/public`).set(h);
      expect(r.status).toBe(200);
      expect(r.body.owner.name).toBe('Olivier D.');
      expect(JSON.stringify(r.body)).not.toMatch(/Dupont-Secret|olivier\.reel/);
    }
  });
  test('le propriétaire lui-même garde son nom complet', async () => {
    const r = await request(app).get(`/api/v1/users/owners/${O1}/public`).set(tok(O1, 'owner'));
    expect(r.body.owner.name).toBe('Olivier Dupont-Secret');
  });
});

describe('modification d’une demande', () => {
  const dbLoc = async () => (await db.collection('posts').findOne({ _id: P1 })).location;
  test('point flouté renvoyé deux fois : la base garde l’exact ; vrai lieu à 800 m : enregistré', async () => {
    for (let i = 0; i < 2; i += 1) {
      const r = await request(app).put(`/api/v1/posts/${P1}`).set(tok(O1, 'owner')).send({ location: { city: 'Paris', lat: SHOWN.lat, lng: SHOWN.lng, approx: true, approxKm: 1 } });
      expect(r.status).toBe(200);
      const l = await dbLoc();
      expect([l.lat, l.lng, l.approx]).toEqual([HOME.lat, HOME.lng, undefined]);
    }
    const NEW = dest(HOME, 0.8, 10);
    await request(app).put(`/api/v1/posts/${P1}`).set(tok(O1, 'owner')).send({ location: { city: 'Paris', lat: NEW.lat, lng: NEW.lng } });
    expect(await dbLoc()).toMatchObject({ lat: NEW.lat, lng: NEW.lng });
    await request(app).put(`/api/v1/posts/${P1}`).set(tok(O1, 'owner')).send({ location: { city: 'Paris', lat: HOME.lat, lng: HOME.lng } });
    expect(await dbLoc()).toMatchObject({ lat: HOME.lat, lng: HOME.lng });
  });
});

test('prix « dès » des épingles = prix payé, au centime (0,01 → 1 000 €, Top et non-Top)', () => {
  const P = require('../src/utils/pricing');
  const bad = [];
  for (let c = 1; c <= 100000; c += 1) {
    const b = c / 100;
    for (const top of [false, true]) {
      const paid = P.calculateTotalWithAddOns(b, [], 'EUR', P.commissionRateForProvider(top)).totalPrice;
      if (P.ownerPriceFrom655(b, top) !== paid) bad.push([b, top]);
    }
  }
  expect(bad.slice(0, 5)).toEqual([]);
  expect([P.ownerPriceFrom655(0, false), P.ownerPriceFrom655('x', true), P.ownerPriceFrom655(1.5, true), P.ownerPriceFrom655(40, false)]).toEqual([0, 0, 1.73, 48]);
});
