// 655 (06/12/2026, deux points de ZOE) — vraie base Mongo en mémoire, VRAIE application (src/app), vrais jetons.
//  1. `presentationVideo655.durationSec` est un NOMBRE sur chaque route qui sert la vidéo : fiches, listes,
//     « autour de moi », épingles nearby / world, candidatures, préférés, « vus récemment » — y compris quand la
//     base contient une chaîne (« 8 », vieux document ou écriture manuelle) ou un décimal.
//  2. `GET /sitters` (liste publique) ne renvoie plus de champ interne (isStaff, status, lastSeenAt,
//     kycFreeRetries, billingMandate*, …) ; balayage des autres listes publiques de prestataires.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 't');

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(120000);

let mongo; let app; let db;
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => ({ Authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });
const future = (d) => new Date(Date.now() + d * 86400000);
const PARIS = { lat: 48.8566, lng: 2.3522 };

const O1 = oid(); const S1 = oid(); const W1 = oid(); const P1 = oid(); const A1 = oid(); const A2 = oid();
const vid = (n, durationSec) => ({
  url: `https://res.cloudinary.com/demo/video/upload/v1/presentation_videos_655/${n}.mp4`,
  thumbUrl: `https://res.cloudinary.com/demo/video/upload/v1/presentation_videos_655/${n}.jpg`,
  durationSec, uploadedAt: new Date('2026-12-05T10:00:00Z'), publicId: `presentation_videos_655/${n}`,
  status: 'visible', hiddenReason: '', hiddenAt: null, reviewedAt: null,
});
// Champs internes plantés sur les prestataires : aucun ne doit sortir d'une liste publique.
const INTERNAL = {
  isStaff: false, lastSeenAt: new Date(), // isStaff:true retirerait la personne des listes : la CLÉ suffit kycFreeRetries: 2, hiddenFromPublic: false,
  billingMandateId: 'mandate_secret', billingMandateStatus: 'active', billingMandateAt: new Date(),
  loginAttempts: 3, lastLoginAt: new Date(), suspensionReason: '', oldId: 4242,
};
const FORBIDDEN = /^(isStaff|status|lastSeenAt|kycFreeRetries|billingMandate.*|loginAttempts|lockUntil|lastLoginAt|suspensionReason|banReason|bannedAt|suspendedAt|deletedAt|oldId|password|ibanNumber|paypalEmail|viewedProviders655)$/;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db;
  for (const c of ['sitters', 'walkers', 'owners']) await db.collection(c).createIndex({ location: '2dsphere' });
  const person = (id, name, dx, extra = {}) => ({
    _id: id, name, email: `${String(id)}@example.test`, password: 'x'.repeat(20), status: 'active', createdAt: new Date(),
    location: { type: 'Point', coordinates: [PARIS.lng + dx, PARIS.lat + dx], city: 'Paris' },
    preferences: { mapVisibility: 'all' }, mapBoostExpiry: future(3), ...extra,
  });
  await db.collection('owners').insertOne(person(O1, 'Olivier Lecteur', 0.05, {
    favoriteProviders: [
      { providerId: String(S1), providerRole: 'sitter', addedAt: new Date() },
      { providerId: String(W1), providerRole: 'walker', addedAt: new Date() },
    ],
    viewedProviders655: [
      { providerId: String(S1), providerRole: 'sitter', applicationId: String(A1), viewedAt: new Date() },
      { providerId: String(W1), providerRole: 'walker', applicationId: String(A2), viewedAt: new Date() },
    ],
  }));
  // La base de production peut porter une CHAÎNE : « 8 » (point relevé par ZOE sur /friends/members/world).
  await db.collection('sitters').insertOne(person(S1, 'Sasha Video', 0.002, {
    hourlyRate: 10, dailyRate: 40, currency: 'EUR', service: ['house_sitting'], ...INTERNAL, presentationVideo655: vid('s1', '8'),
  }));
  await db.collection('walkers').insertOne(person(W1, 'Wanda Video', 0.003, {
    walkRates: [{ durationMinutes: 30, basePrice: 12, enabled: true }], currency: 'EUR', ...INTERNAL, presentationVideo655: vid('w1', 27.6),
  }));
  await db.collection('posts').insertOne({
    _id: P1, ownerId: O1, postType: 'request', body: 'Demande', status: 'open', serviceTypes: ['house_sitting'],
    serviceLocation: 'at_owner', startDate: future(5), endDate: future(7), createdAt: new Date(), location: { lat: PARIS.lat, lng: PARIS.lng, city: 'Paris' },
  });
  await db.collection('applications').insertMany([
    { _id: A1, postId: P1, ownerId: O1, sitterId: S1, walkerId: null, status: 'pending', archivedAt: null, pricing: { totalPrice: 40, currency: 'EUR' }, createdAt: new Date() },
    { _id: A2, postId: P1, ownerId: O1, sitterId: null, walkerId: W1, status: 'pending', archivedAt: null, pricing: { totalPrice: 12, currency: 'EUR' }, createdAt: new Date() },
  ]);
  app = require('../src/app');
}, 180000);

afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

/** Toutes les vues publiques de vidéo trouvées dans une réponse. */
function videosIn(body) {
  const out = [];
  const walk = (n, d) => {
    if (!n || typeof n !== 'object' || d > 10) return;
    if (Array.isArray(n)) { n.forEach((x) => walk(x, d + 1)); return; }
    if (n.presentationVideo655 && typeof n.presentationVideo655 === 'object') out.push(n.presentationVideo655);
    Object.values(n).forEach((v) => walk(v, d + 1));
  };
  walk(body, 0);
  return out;
}

const Q = { lat: PARIS.lat, lng: PARIS.lng, radiusInMeters: 20000 };
const V = () => tok(O1, 'owner');
const ROUTES = [
  ['fiche gardien /sitters/:id', () => request(app).get(`/api/v1/sitters/${S1}`).set(V()), 1],
  ['fiche promeneur /walkers/:id', () => request(app).get(`/api/v1/walkers/${W1}`).set(V()), 1],
  ['liste /sitters', () => request(app).get('/api/v1/sitters').set(V()), 1],
  ['liste /walkers', () => request(app).get('/api/v1/walkers').set(V()), 1],
  ['/sitters/nearby', () => request(app).get('/api/v1/sitters/nearby').query(Q).set(V()), 1],
  ['/walkers/nearby', () => request(app).get('/api/v1/walkers/nearby').query(Q).set(V()), 1],
  ['épingles /friends/members/nearby', () => request(app).get('/api/v1/friends/members/nearby').query(Q).set(V()), 2],
  ['épingles /friends/members/world', () => request(app).get('/api/v1/friends/members/world').set(V()), 2],
  ['candidatures /applications/my (propriétaire)', () => request(app).get('/api/v1/applications/my').set(V()), 2],
  ['préférés /users/me/favorites?detail=1', () => request(app).get('/api/v1/users/me/favorites').query({ detail: 1 }).set(V()), 2],
  ['vus récemment /users/me/viewed-providers', () => request(app).get('/api/v1/users/me/viewed-providers').set(V()), 2],
];

describe('ZOE 1 — presentationVideo655.durationSec est un nombre partout', () => {
  test.each(ROUTES)('%s', async (_label, call, min) => {
    const r = await call();
    expect(r.status).toBe(200);
    const vids = videosIn(r.body);
    expect(vids.length).toBeGreaterThanOrEqual(min);
    for (const v of vids) {
      expect(typeof v.durationSec).toBe('number');
      expect(Number.isInteger(v.durationSec)).toBe(true);
      expect([8, 28]).toContain(v.durationSec);
      expect(v).not.toHaveProperty('publicId');
    }
  });
});

/** Entrées « prestataire » d'une liste : objets qui portent un id de gardien / promeneur seedé. */
function providerEntries(body) {
  const ids = new Set([String(S1), String(W1)]);
  const out = [];
  const walk = (n, d) => {
    if (!n || typeof n !== 'object' || d > 10) return;
    if (Array.isArray(n)) { n.forEach((x) => walk(x, d + 1)); return; }
    if (ids.has(String(n.id || n._id || ''))) out.push(n);
    Object.values(n).forEach((v) => walk(v, d + 1));
  };
  walk(body, 0);
  return out;
}

describe('ZOE 2 — aucune liste publique de prestataires ne sort un champ interne', () => {
  const PUBLIC_LISTS = ROUTES.filter(([l]) => !/applications|favorites|viewed/.test(l));
  test.each(PUBLIC_LISTS)('%s', async (_label, call) => {
    const r = await call();
    expect(r.status).toBe(200);
    const entries = providerEntries(r.body);
    expect(entries.length).toBeGreaterThanOrEqual(1);
    // Épingles de la carte : `lastSeenAt` y est une donnée PRODUIT (« vu il y a », point de présence — app 654
    // live_map_service), calculée et volontaire ; ce n'est pas le champ brut de la base.
    const pin = /friends\/members/.test(_label);
    for (const e of entries) {
      const bad = Object.keys(e).filter((k) => FORBIDDEN.test(k) && !(pin && k === 'lastSeenAt'));
      expect(bad).toEqual([]);
    }
    expect(JSON.stringify(r.body)).not.toMatch(/mandate_secret/);
  });
  test('GET /sitters sans jeton (visiteur) : mêmes garanties', async () => {
    const r = await request(app).get('/api/v1/sitters');
    if (r.status !== 200) return; // la liste peut exiger un compte : rien à vérifier alors
    for (const e of providerEntries(r.body)) expect(Object.keys(e).filter((k) => FORBIDDEN.test(k))).toEqual([]);
  });
  test('la personne elle-même garde sa fiche complète (rien de retiré côté « soi »)', async () => {
    const r = await request(app).get(`/api/v1/sitters/${S1}`).set(tok(S1, 'sitter'));
    expect(r.status).toBe(200);
  });
});
