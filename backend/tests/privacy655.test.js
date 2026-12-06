// 655 (05/12/2026) — vie privée des positions + badge Top (lot P1 / P2 / P3 de BOB).
//  P1 — aucune fiche publique / liste « autour de moi » ne sert la position EXACTE d'un prestataire
//       à un tiers (visiteur, propriétaire, autre prestataire) ; la personne et ses amis gardent l'exact.
//  P2 — GET /applications/my (propriétaire) : candidat flouté comme sa fiche publique, liste blanche
//       des champs, distanceKm655 calculée sur le point affiché (ZOE 05/12).
//  P3 — /sitters/nearby, /walkers/nearby, /friends/members/nearby (+ monde) portent le badge Top.
// VRAIE base Mongo en mémoire, VRAIS routeurs, vrai contrôle des jetons.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));

const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { haversineKm } = require('../src/utils/searchRadius');
const { coarsenLocation } = require('../src/utils/coarseLocation');

let mongo; let app; let db;
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => ({ Authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });

// Positions EXACTES (domiciles) — chiffres volontairement reconnaissables.
const S1_EXACT = { lat: 48.8566123, lng: 2.3522456 };
const W1_EXACT = { lat: 48.8610987, lng: 2.3401234 };
const S2_EXACT = { lat: 48.8401111, lng: 2.3602222 };
const GPS_EXACT = { lat: 48.8577777, lng: 2.3533333 }; // lastGps (amis seulement)
const POST_EXACT = { lat: 48.8700000, lng: 2.3300000 };
const EXACT_NUMS = [S1_EXACT, W1_EXACT, S2_EXACT, GPS_EXACT].flatMap((p) => [p.lat, p.lng]);

const S1 = oid(); const S2 = oid(); const W1 = oid();
const O1 = oid(); const O2 = oid(); const O3 = oid();
const P1 = oid(); const P2 = oid(); const A1 = oid(); const A2 = oid(); const A3 = oid();

// Champs internes qu'un tiers ne doit jamais recevoir sur une carte de candidat.
const INTERNAL = {
  billingMandateAcceptedAt: new Date('2026-11-01'), billingMandateVersion: 'v2',
  kycFreeRetries: 2, hiddenFromPublic: false, isStaff: false, lastSeenAt: new Date(),
  status: 'active', preferences: { mapVisibility: 'all' },
  appLocale: 'fr', publicSlug: undefined,
};

const provider = (id, name, p, extra = {}) => ({
  _id: id, name, firstName: name.split(' ')[0], email: `${String(id)}@example.test`, password: 'x'.repeat(20),
  location: { type: 'Point', coordinates: [p.lng, p.lat], city: 'Paris', updatedAt: new Date(Date.now() - 86400000) },
  lastGps: { coordinates: [GPS_EXACT.lng, GPS_EXACT.lat], at: new Date() },
  positionFromCity: { coordinates: [2.3488, 48.8534], city: 'Paris', at: new Date(), provider: 'test' },
  address: '12 rue Exacte', postalCode: '75004', mobile: '+33600000000',
  avatar: { url: 'https://example.test/a.jpg', publicId: 'a' },
  rating: 4.7, reviewsCount: 3, hourlyRate: 12, dailyRate: 40, currency: 'EUR',
  hasVehicle: true, kycStatus: 'verified', createdAt: new Date(), ...INTERNAL,
  oldId: Math.floor(Math.random() * 1e9), ...extra,
});

/** Tous les nombres d'une réponse JSON. */
function numbersIn(x, acc = []) {
  if (typeof x === 'number') acc.push(x);
  else if (Array.isArray(x)) x.forEach((v) => numbersIn(v, acc));
  else if (x && typeof x === 'object') Object.values(x).forEach((v) => numbersIn(v, acc));
  return acc;
}
/** Aucune coordonnée exacte (ni lastGps) nulle part dans la réponse, ni en nombre ni en texte. */
function expectNoExact(body, label) {
  const nums = numbersIn(body);
  for (const e of EXACT_NUMS) {
    expect({ label, exact: e, found: nums.some((n) => Math.abs(n - e) < 1e-7) }).toEqual({ label, exact: e, found: false });
  }
  const txt = JSON.stringify(body);
  for (const e of EXACT_NUMS) expect(txt.includes(String(e))).toBe(false);
  expect(txt.includes('lastGps')).toBe(false);
  expect(txt.includes('positionFromCity')).toBe(false);
  expect(txt.includes('12 rue Exacte')).toBe(false);
  expect(txt.includes('75004')).toBe(false);
}
const kmBetween = (a, b) => haversineKm(a.lat, a.lng, b.lat, b.lng);
const pointOfLoc = (loc) => ({ lat: loc.coordinates[1], lng: loc.coordinates[0] });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db;
  for (const c of ['sitters', 'walkers', 'owners']) {
    await db.collection(c).createIndex({ location: '2dsphere' });
    await db.collection(c).createIndex({ mapBoostLocation: '2dsphere' }, { sparse: true });
  }
  const soon = new Date(Date.now() + 7 * 86400000);
  await db.collection('sitters').insertMany([
    // mapBoostExpiry actif SANS mapBoostLocation : « membre actif » de la couche nearby, point = domicile.
    provider(S1, 'Alice Martin', S1_EXACT, { isTopSitter: true, mapBoostExpiry: soon }),
    provider(S2, 'Bruno Petit', S2_EXACT, { isTopSitter: false, mapBoostExpiry: soon }),
  ]);
  await db.collection('walkers').insertOne(provider(W1, 'Chloé Durand', W1_EXACT, {
    isTopWalker: true, mapBoostExpiry: soon,
    walkRates: [{ durationMinutes: 30, basePrice: 10, enabled: true }],
  }));
  const owner = (id, name, extra = {}) => ({
    _id: id, name, email: `${String(id)}@example.test`, password: 'x'.repeat(20), status: 'active',
    location: { type: 'Point', coordinates: [2.33, 48.87], city: 'Paris' }, createdAt: new Date(), ...extra,
  });
  await db.collection('owners').insertMany([owner(O1, 'Olivier Owner'), owner(O2, 'Odile Autre'), owner(O3, 'Oscar Ami')]);
  // O3 est ami ACCEPTÉ d'Alice (S1).
  await db.collection('friendships').insertOne({
    requesterId: O3, requesterModel: 'Owner', addresseeId: S1, addresseeModel: 'Sitter',
    status: 'accepted', createdAt: new Date(), updatedAt: new Date(),
  });
  await db.collection('posts').insertMany([
    { _id: P1, ownerId: O1, postType: 'request', body: 'Garde', status: 'open', createdAt: new Date(),
      location: { lat: POST_EXACT.lat, lng: POST_EXACT.lng, city: 'Paris' } },
    { _id: P2, ownerId: O1, postType: 'request', body: 'Balade', status: 'open', createdAt: new Date() },
  ]);
  await db.collection('applications').insertMany([
    { _id: A1, ownerId: O1, sitterId: S1, walkerId: null, postId: P1, status: 'pending', archivedAt: null, pricing: { totalPrice: 48, currency: 'EUR' }, createdAt: new Date() },
    { _id: A2, ownerId: O1, sitterId: null, walkerId: W1, postId: P1, status: 'pending', archivedAt: null, pricing: { totalPrice: 30, currency: 'EUR' }, createdAt: new Date() },
    { _id: A3, ownerId: O1, sitterId: S2, walkerId: null, postId: P2, status: 'pending', archivedAt: null, pricing: { totalPrice: 50, currency: 'EUR' }, createdAt: new Date() },
  ]);
  app = express();
  app.use(express.json());
  app.use('/api/v1/applications', require('../src/routes/applicationRoutes'));
  app.use('/api/v1/sitters', require('../src/routes/sitterRoutes'));
  app.use('/api/v1/walkers', require('../src/routes/walkerRoutes'));
  app.use('/api/v1/friends', require('../src/routes/friendRoutes'));
}, 120000);

// Les fiches publiques recalculent le badge Top à la lecture (loyalty, 0 service terminé ici) :
// on le repose avant chaque test pour vérifier qu'il est bien TRANSMIS par les listes.
beforeEach(async () => {
  await db.collection('sitters').updateOne({ _id: S1 }, { $set: { isTopSitter: true } });
  await db.collection('walkers').updateOne({ _id: W1 }, { $set: { isTopWalker: true } });
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

describe('P1 — coarsenLocation (source unique du floutage)', () => {
  test('lat / lng prennent la valeur floutée, aucun champ exact recopié', () => {
    const exact = { lat: S1_EXACT.lat, lng: S1_EXACT.lng, coordinates: [S1_EXACT.lng, S1_EXACT.lat], city: 'Paris',
      locationType: 'standard', address: '12 rue Exacte', postalCode: '75004', geo: { lat: S1_EXACT.lat },
      updatedAt: new Date(), liveShareStartedAt: new Date(), liveShareActive: false, type: 'Point' };
    const b = coarsenLocation(exact, String(S1), false);
    expect(Object.keys(b).sort()).toEqual(['approxKm', 'city', 'coordinates', 'lat', 'liveShareActive', 'lng', 'locationType', 'type']);
    expect(b.lat).toBe(b.coordinates[1]);
    expect(b.lng).toBe(b.coordinates[0]);
    expectNoExact(b, 'coarsenLocation');
    expect(kmBetween(S1_EXACT, b)).toBeLessThanOrEqual(1);
  });
  test('un bloc { lat, lng } sans coordinates est flouté aussi', () => {
    const b = coarsenLocation({ lat: S1_EXACT.lat, lng: S1_EXACT.lng, city: 'Paris' }, String(S1), false);
    expectNoExact(b, 'lat/lng seuls');
    expect(kmBetween(S1_EXACT, b)).toBeLessThanOrEqual(1);
  });
  test('soi-même : rien ne change ; sans point : rien à protéger', () => {
    const exact = { lat: 1.5, lng: 2.5, coordinates: [2.5, 1.5] };
    expect(coarsenLocation(exact, 'x', true)).toBe(exact);
    const none = { lat: null, lng: null, city: 'Paris', coordinates: [] };
    expect(coarsenLocation(none, 'x', false)).toBe(none);
  });
  test('même graine = même point (fiche publique et carte de candidat identiques)', () => {
    const a = coarsenLocation({ coordinates: [S1_EXACT.lng, S1_EXACT.lat] }, String(S1), false);
    const b = coarsenLocation({ lat: S1_EXACT.lat, lng: S1_EXACT.lng, city: 'x' }, String(S1), false);
    expect(a.coordinates).toEqual(b.coordinates);
  });
});

describe('P1 — fiches publiques et listes, vues par un tiers', () => {
  const viewers = [
    ['visiteur sans compte', {}],
    ['propriétaire', tok(O2, 'owner')],
    ['autre prestataire', tok(S2, 'sitter')],
  ];
  test.each(viewers)('GET /sitters/:id — %s : position floutée ≤ 1 km, jamais exacte', async (_l, h) => {
    const r = await request(app).get(`/api/v1/sitters/${S1}`).set(h);
    expect(r.status).toBe(200);
    expectNoExact(r.body, 'sitter profile');
    const loc = (r.body.sitter || r.body).location;
    expect(kmBetween(S1_EXACT, pointOfLoc(loc))).toBeLessThanOrEqual(1);
  });
  test.each(viewers)('GET /walkers/:id — %s : lat / lng floutés (c’était le défaut P1)', async (_l, h) => {
    const r = await request(app).get(`/api/v1/walkers/${W1}`).set(h);
    expect(r.status).toBe(200);
    expectNoExact(r.body, 'walker profile');
    const loc = (r.body.walker || r.body).location;
    expect(loc.lat).toBe(loc.coordinates[1]);
    expect(loc.lng).toBe(loc.coordinates[0]);
    expect(kmBetween(W1_EXACT, pointOfLoc(loc))).toBeLessThanOrEqual(1);
  });
  test.each(viewers)('GET /sitters/nearby — %s : aucun point exact, distance sur le point affiché, badge Top', async (_l, h) => {
    const r = await request(app).get('/api/v1/sitters/nearby').query({ lat: 48.85, lng: 2.35, radiusInMeters: 20000 }).set(h);
    expect(r.status).toBe(200);
    const s1 = r.body.sitters.find((s) => s.id === String(S1));
    expect(s1).toBeTruthy();
    expectNoExact(r.body.sitters, 'sitters nearby');
    expect(s1.isTopSitter).toBe(true);
    const shown = pointOfLoc(s1.location);
    expect(kmBetween(S1_EXACT, shown)).toBeLessThanOrEqual(1);
    // la distance publique est celle du point AFFICHÉ (pas une distance au mètre vers le domicile)
    expect(Math.abs(s1.distanceInMeters - Math.round(haversineKm(48.85, 2.35, shown.lat, shown.lng) * 1000))).toBeLessThanOrEqual(1);
    expect(s1.distanceInMeters).not.toBe(Math.round(haversineKm(48.85, 2.35, S1_EXACT.lat, S1_EXACT.lng) * 1000));
    const s2 = r.body.sitters.find((s) => s.id === String(S2));
    if (s2) expect(s2.isTopSitter).toBe(false);
  });
  test.each(viewers)('GET /walkers/nearby — %s : aucun point exact ni lastGps, badge Top', async (_l, h) => {
    const r = await request(app).get('/api/v1/walkers/nearby').query({ lat: 48.85, lng: 2.35, radiusInMeters: 20000 }).set(h);
    expect(r.status).toBe(200);
    const w1 = r.body.walkers.find((w) => w.id === String(W1));
    expect(w1).toBeTruthy();
    expectNoExact(r.body.walkers, 'walkers nearby');
    expect(w1.isTopWalker).toBe(true);
    expect(w1.location.lat).toBe(w1.location.coordinates[1]);
    expect(kmBetween(W1_EXACT, pointOfLoc(w1.location))).toBeLessThanOrEqual(1);
  });
  test.each([
    ['propriétaire', tok(O2, 'owner')],
    ['autre prestataire', tok(S2, 'sitter')],
  ])('GET /friends/members/nearby — %s : point flouté, badge Top par personne et par rôle', async (_l, h) => {
    const r = await request(app).get('/api/v1/friends/members/nearby').query({ lat: 48.85, lng: 2.35, radiusInMeters: 20000 }).set(h);
    expect(r.status).toBe(200);
    const m = r.body.members.find((x) => x.personIds.includes(String(S1)));
    expect(m).toBeTruthy();
    expectNoExact(r.body.members, 'members nearby');
    expect(kmBetween(S1_EXACT, pointOfLoc(m.location))).toBeLessThanOrEqual(1);
    expect(m.isTopSitter).toBe(true);
    expect(m.roles.find((x) => x.role === 'sitter').isTopSitter).toBe(true);
    const w = r.body.members.find((x) => x.personIds.includes(String(W1)));
    expect(w.isTopWalker).toBe(true);
    expect(w.roles.find((x) => x.role === 'walker').isTopWalker).toBe(true);
    // pas de bascule d'affichage dans l'app : `approx` reste réservé aux positions « centre-ville »
    expect(m.approx).toBeUndefined();
    expect(m.positionApproxKm655).toBe(1);
  });
  test('GET /friends/members/world — badge Top présent, position floutée', async () => {
    const r = await request(app).get('/api/v1/friends/members/world').set(tok(O2, 'owner'));
    expect(r.status).toBe(200);
    expectNoExact(r.body.members, 'world');
    const m = r.body.members.find((x) => x.personIds.includes(String(S1)));
    if (m) expect(m.isTopSitter).toBe(true);
  });
});

describe('P1 — la personne elle-même et ses amis gardent l’exact', () => {
  test('gardien sur sa propre fiche : position exacte', async () => {
    const r = await request(app).get(`/api/v1/sitters/${S1}`).set(tok(S1, 'sitter'));
    expect(r.status).toBe(200);
    const loc = (r.body.sitter || r.body).location;
    expect(loc.coordinates).toEqual([S1_EXACT.lng, S1_EXACT.lat]);
  });
  test('promeneur sur sa propre fiche : position exacte', async () => {
    const r = await request(app).get(`/api/v1/walkers/${W1}`).set(tok(W1, 'walker'));
    expect(r.status).toBe(200);
    const loc = (r.body.walker || r.body).location;
    expect(loc.lat).toBe(W1_EXACT.lat);
    expect(loc.lng).toBe(W1_EXACT.lng);
  });
  test('ami accepté sur /friends/members/nearby : position exacte (règle 610 inchangée)', async () => {
    const r = await request(app).get('/api/v1/friends/members/nearby').query({ lat: 48.85, lng: 2.35, radiusInMeters: 20000 }).set(tok(O3, 'owner'));
    expect(r.status).toBe(200);
    const m = r.body.members.find((x) => x.personIds.includes(String(S1)));
    expect(m).toBeTruthy();
    expect(m.isFriend).toBe(true);
    expect(m.location.coordinates).toEqual([S1_EXACT.lng, S1_EXACT.lat]);
    expect(m.positionApproxKm655).toBeUndefined();
  });
  test('ami accepté sur /sitters/nearby : position exacte (règle 584 inchangée)', async () => {
    const r = await request(app).get('/api/v1/sitters/nearby').query({ lat: 48.85, lng: 2.35, radiusInMeters: 20000 }).set(tok(O3, 'owner'));
    const s1 = r.body.sitters.find((s) => s.id === String(S1));
    expect(s1.location.coordinates).toEqual([S1_EXACT.lng, S1_EXACT.lat]);
  });
});

describe('P2 — GET /applications/my côté propriétaire', () => {
  let apps;
  beforeAll(async () => {
    const r = await request(app).get('/api/v1/applications/my').set(tok(O1, 'owner'));
    expect(r.status).toBe(200);
    apps = r.body.applications;
  });
  const appOf = (id) => apps.find((a) => a.id === String(id));

  test('aucune coordonnée exacte, aucun champ interne', () => {
    expectNoExact(apps.map((a) => a.sitter || a.walker), 'applications/my');
    for (const a of apps) {
      const p = a.sitter || a.walker;
      for (const k of ['billingMandateAcceptedAt', 'billingMandateVersion', 'kycFreeRetries', 'hiddenFromPublic',
        'isStaff', 'lastSeenAt', 'status', 'preferences', 'oldId', 'appLocale', 'lastGps', 'positionFromCity',
        'homeLocation', 'mapBoostExpiry', 'mapBoostLocation', 'boostExpiry', 'pawPoints', 'email', 'mobile',
        'address', 'postalCode', 'kycStatus', 'ibanNumber', 'country', 'coverageRadiusKm', 'canServiceAtOwner']) {
        expect({ k, present: Object.prototype.hasOwnProperty.call(p, k) }).toEqual({ k, present: false });
      }
    }
  });
  test('champs lus par l’app 654 et le site : toujours là', () => {
    const s = appOf(A1).sitter;
    for (const k of ['id', 'name', 'avatar', 'rating', 'reviewsCount', 'identityVerified', 'hasVehicle',
      'isBoosted', 'hourlyRate', 'dailyRate', 'currency', 'isTopSitter', 'rank', 'createdAt', 'updatedAt']) {
      expect({ k, present: s[k] !== undefined }).toEqual({ k, present: true });
    }
    expect(s.avatar.url).toBe('https://example.test/a.jpg');
    expect(s.identityVerified).toBe(true);
    expect(s.hasVehicle).toBe(true);
    expect(s.location.city).toBe('Paris');
    expect(typeof s.location.lat).toBe('number');
    expect(s.location.coordinates).toEqual([s.location.lng, s.location.lat]);
    expect(appOf(A2).walker.isTopWalker).toBe(true);
  });
  test('position = celle de la fiche publique du candidat (mêmes valeurs)', async () => {
    const pubS = await request(app).get(`/api/v1/sitters/${S1}`);
    const pubW = await request(app).get(`/api/v1/walkers/${W1}`);
    expect(appOf(A1).sitter.location.coordinates).toEqual((pubS.body.sitter || pubS.body).location.coordinates);
    expect(appOf(A2).walker.location.coordinates).toEqual((pubW.body.walker || pubW.body).location.coordinates);
  });
  // ZOE 05/12 — distanceKm655 calculée sur le point AFFICHÉ (sur l'exact, déplacer sa demande
  // retrouvait le domicile à 0 m : tests/zoe655ViePrivee.test.js, A3).
  // 655 (06/12, ordre de Daniel « même distance des deux côtés ») — distanceKm655 = point PUBLIC de la
  // demande ↔ point PUBLIC du candidat (utils/pairDistance655), la valeur que le prestataire lit aussi.
  test('distance avec la position floutée : à ±1 km de la vraie ; distanceKm655 entre les deux points publics', () => {
    const shownPost = require('../src/utils/postPrivacy655').shownPointOf(POST_EXACT, String(P1));
    for (const [id, exact, key] of [[A1, S1_EXACT, 'sitter'], [A2, W1_EXACT, 'walker']]) {
      const p = appOf(id)[key];
      const real = kmBetween(POST_EXACT, exact);
      const viaBlur = kmBetween(POST_EXACT, p.location);
      expect(Math.abs(viaBlur - real)).toBeLessThanOrEqual(1);
      expect(p.distanceKm655).toBe(Math.max(1, Math.round(kmBetween(shownPost, p.location))));
    }
  });
  test('distanceKm655 : null quand la demande n’a pas de position', () => {
    expect(appOf(A3).sitter.distanceKm655).toBeNull();
  });
  test('le prestataire sur SES candidatures : rien ne change (position exacte, c’est lui)', async () => {
    const r = await request(app).get('/api/v1/applications/my').set(tok(S1, 'sitter'));
    expect(r.status).toBe(200);
    const mine = r.body.applications.find((a) => a.id === String(A1));
    expect(mine.sitter.location.lat).toBe(S1_EXACT.lat);
  });
  test('refus d’une candidature : la réponse porte la même carte floutée', async () => {
    const r = await request(app).post(`/api/v1/applications/${A3}/respond`).set(tok(O1, 'owner')).send({ action: 'reject' });
    expect(r.status).toBe(200);
    expect(r.body.application.status).toBe('rejected');
    expectNoExact(r.body.application.sitter, 'respond reject');
    expect(r.body.application.sitter.lastSeenAt).toBeUndefined();
    expect(kmBetween(S2_EXACT, r.body.application.sitter.location)).toBeLessThanOrEqual(1);
  });
});

describe('P2 — distanceKm655 (unitaire)', () => {
  const { distanceKm655 } = require('../src/services/ownerCandidateView655');
  test('au moins 1 km, arrondi, null si un point manque', () => {
    expect(distanceKm655({ lat: 48.85, lng: 2.35 }, { coordinates: [2.35, 48.85] })).toBe(1);
    expect(distanceKm655({ lat: 48.85, lng: 2.35 }, { coordinates: [2.35, 48.95] })).toBe(11);
    expect(distanceKm655(null, { coordinates: [2.35, 48.95] })).toBeNull();
    expect(distanceKm655({ lat: 0, lng: 0 }, { coordinates: [2.35, 48.95] })).toBeNull();
  });
});
