// ZOE (05/12/2026) — contrôle indépendant du lot « VIE PRIVÉE » 655 : ATTAQUES.
// Règle vérifiée : pour un lecteur qui n'est ni la personne ni son ami, tout ce que le serveur
// répond doit être une FONCTION DU POINT PUBLIC (flouté ~1 km) — jamais du domicile exact.
//  A1 — oracle du rayon : /sitters/nearby, /walkers/nearby (sans compte) et /friends/members/nearby.
//  A2 — trilatération : rayon minimal où la personne apparaît, depuis 3 centres (≈ 45 requêtes).
//  A3 — distanceKm655 : le propriétaire déplace SA demande (PATCH /posts/:id) et relit la distance.
//  A4 — ordre des résultats : jamais trié sur la distance exacte.
//  A5 — /walkers/nearby : champs internes (isStaff, lastSeenAt, billingMandate*, …).
//  A6 — réservation : coordonnées de l'autre partie avant paiement.
//  C  — compatibilité : clés lues par l'app 654 (ApplicationSitter.fromJson) toujours présentes.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'z');

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));

const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { haversineKm } = require('../src/utils/searchRadius');

let mongo; let app; let db;
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => ({ Authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });

// Domiciles EXACTS, volontairement loin d'un nœud de la grille de floutage.
const S1_EXACT = { lat: 48.8592345, lng: 2.3467891 };
const W1_EXACT = { lat: 48.8648765, lng: 2.3712345 };
const POST_EXACT = { lat: 48.8700000, lng: 2.3300000 };
// Identifiants FIXES : le décalage du floutage dépend de l'id ; ceux-ci donnent 352 m et 483 m.
const S1 = new mongoose.Types.ObjectId('65a000000000000000000047'); const W1 = new mongoose.Types.ObjectId('65a000000000000000000001'); const O1 = oid(); const O2 = oid(); const P1 = oid(); const A1 = oid(); const B1 = oid();

const provider = (id, name, p, extra = {}) => ({
  _id: id, name, firstName: name.split(' ')[0], email: `${String(id)}@example.test`, password: 'x'.repeat(20),
  location: { type: 'Point', coordinates: [p.lng, p.lat], city: 'Paris', updatedAt: new Date(Date.now() - 86400000) },
  avatar: { url: 'https://example.test/a.jpg', publicId: 'a' },
  rating: 4.7, reviewsCount: 3, hourlyRate: 12, dailyRate: 40, currency: 'EUR', kycStatus: 'verified',
  createdAt: new Date(), status: 'active', isStaff: false, lastSeenAt: new Date(), kycFreeRetries: 2,
  billingMandateAcceptedAt: new Date('2026-11-01'), billingMandateVersion: 'v2', hiddenFromPublic: false,
  mapBoostExpiry: new Date(Date.now() + 7 * 86400000), ...extra,
});

const kmTo = (a, b) => haversineKm(a.lat, a.lng, b.lat, b.lng);
const ptOf = (loc) => (Array.isArray(loc && loc.coordinates) && loc.coordinates.length >= 2
  ? { lat: Number(loc.coordinates[1]), lng: Number(loc.coordinates[0]) }
  : { lat: Number(loc.lat), lng: Number(loc.lng) });
// Déplacement de (dxKm est, dyKm nord) autour d'un point.
const move = (p, dxKm, dyKm) => ({
  lat: p.lat + dyKm / 111.32,
  lng: p.lng + dxKm / (111.32 * Math.cos((p.lat * Math.PI) / 180)),
});

// Les trois sondes « est-elle dans le rayon ? »
const probes = {
  sitters: async (c, rM, h = {}) => {
    const r = await request(app).get('/api/v1/sitters/nearby').query({ lat: c.lat, lng: c.lng, radiusInMeters: rM }).set(h);
    return (r.body.sitters || []).find((s) => s.id === String(S1)) || null;
  },
  walkers: async (c, rM, h = {}) => {
    const r = await request(app).get('/api/v1/walkers/nearby').query({ lat: c.lat, lng: c.lng, radiusInMeters: rM }).set(h);
    return (r.body.walkers || []).find((w) => String(w.id || w._id) === String(W1)) || null;
  },
  members: async (c, rM, h = tok(O2, 'owner')) => {
    const r = await request(app).get('/api/v1/friends/members/nearby').query({ lat: c.lat, lng: c.lng, radiusInMeters: rM }).set(h);
    return (r.body.members || []).find((m) => (m.personIds || []).includes(String(S1))) || null;
  },
};
const targetOf = { sitters: S1_EXACT, walkers: W1_EXACT, members: S1_EXACT };

async function publicPoint(kind) {
  const hit = await probes[kind](targetOf[kind], 20000);
  return ptOf(hit.location);
}

// Trilatération : rayon minimal (au mètre) où la cible apparaît, depuis 3 centres.
async function minRadiusM(kind, c) {
  let lo = 100; let hi = 6000;
  if (!(await probes[kind](c, hi))) return null;
  while (hi - lo > 2) {
    const mid = Math.floor((lo + hi) / 2);
    if (await probes[kind](c, mid)) hi = mid; else lo = mid;
  }
  return hi;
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

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db;
  for (const c of ['sitters', 'walkers', 'owners']) {
    await db.collection(c).createIndex({ location: '2dsphere' });
    await db.collection(c).createIndex({ mapBoostLocation: '2dsphere' }, { sparse: true });
  }
  await db.collection('sitters').insertOne(provider(S1, 'Alice Martin', S1_EXACT, { isTopSitter: true }));
  await db.collection('walkers').insertOne(provider(W1, 'Chloé Durand', W1_EXACT, {
    isTopWalker: true, walkRates: [{ durationMinutes: 30, basePrice: 10, enabled: true }],
  }));
  const owner = (id, name) => ({
    _id: id, name, email: `${String(id)}@example.test`, password: 'x'.repeat(20), status: 'active',
    location: { type: 'Point', coordinates: [2.33, 48.87], city: 'Paris' }, createdAt: new Date(),
  });
  await db.collection('owners').insertMany([owner(O1, 'Olivier Owner'), owner(O2, 'Odile Autre')]);
  await db.collection('posts').insertOne({ _id: P1, ownerId: O1, postType: 'request', body: 'Garde', status: 'open',
    createdAt: new Date(), startDate: new Date(Date.now() + 5 * 86400000), endDate: new Date(Date.now() + 6 * 86400000),
    serviceTypes: ['pet_sitting'], location: { lat: POST_EXACT.lat, lng: POST_EXACT.lng, city: 'Paris' } });
  await db.collection('applications').insertOne({ _id: A1, ownerId: O1, sitterId: S1, walkerId: null, postId: P1,
    status: 'pending', archivedAt: null, pricing: { totalPrice: 48, currency: 'EUR' }, createdAt: new Date() });
  await db.collection('bookings').insertOne({ _id: B1, ownerId: O1, sitterId: S1, status: 'accepted', paymentStatus: 'pending',
    serviceType: 'pet_sitting', startDate: new Date(Date.now() + 5 * 86400000), endDate: new Date(Date.now() + 6 * 86400000),
    pricing: { totalPrice: 48, currency: 'EUR' }, createdAt: new Date() });
  app = express();
  app.use(express.json());
  app.use('/api/v1/applications', require('../src/routes/applicationRoutes'));
  app.use('/api/v1/sitters', require('../src/routes/sitterRoutes'));
  app.use('/api/v1/walkers', require('../src/routes/walkerRoutes'));
  app.use('/api/v1/friends', require('../src/routes/friendRoutes'));
  app.use('/api/v1/posts', require('../src/routes/postRoutes'));
  app.use('/api/v1/bookings', require('../src/routes/bookingRoutes'));
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

describe('A1 — oracle du rayon : présence = fonction du point PUBLIC seulement', () => {
  test.each(['sitters', 'walkers', 'members'])('%s : 12 centres × rayon 300 m', async (kind) => {
    const pub = await publicPoint(kind);
    const exact = targetOf[kind];
    // le floutage existe bien sur ce jeu de données (sinon le test ne prouverait rien)
    expect(kmTo(pub, exact)).toBeGreaterThan(0.3);
    const centers = [exact, pub, ...[0, 60, 120, 180, 240, 300].map((deg) => move(exact,
      0.25 * Math.cos((deg * Math.PI) / 180), 0.25 * Math.sin((deg * Math.PI) / 180))),
    move(pub, 0.2, 0), move(pub, -0.2, 0.1), move(exact, 0.1, 0.1), move(exact, -0.05, -0.12)];
    const wrong = [];
    for (const c of centers) {
      const shown = !!(await probes[kind](c, 300));
      const expected = kmTo(c, pub) <= 0.3 + 0.001;
      if (Math.abs(kmTo(c, pub) - 0.3) < 0.005) continue; // à ±5 m de la borne : arrondi du point affiché
      if (shown !== expected) wrong.push({ c, shown, expected, dExact: kmTo(c, exact).toFixed(3), dPub: kmTo(c, pub).toFixed(3) });
    }
    expect(wrong).toEqual([]);
  });
});

describe('A2 — trilatération par le rayon minimal (3 centres, ~40 requêtes)', () => {
  test.each(['sitters', 'walkers', 'members'])('%s : l’attaquant ne retrouve que le point public', async (kind) => {
    const exact = targetOf[kind];
    const pub = await publicPoint(kind);
    const centers = [move(exact, -2, -1), move(exact, 2.2, -0.8), move(exact, 0.3, 2.5)];
    const radii = [];
    for (const c of centers) radii.push((await minRadiusM(kind, c)) / 1000);
    const est = trilaterate(centers, radii);
    const errExactM = Math.round(kmTo(est, exact) * 1000);
    const errPubM = Math.round(kmTo(est, pub) * 1000);
    // trace lisible dans le rapport
    // eslint-disable-next-line no-console
    console.log(`[A2 ${kind}] estimation à ${errExactM} m du domicile, ${errPubM} m du point public`);
    expect(errPubM).toBeLessThanOrEqual(30);
    expect(errExactM).toBeGreaterThan(300); // floutage de 352 / 483 m sur ce jeu
  }, 60000);
});

describe('A3 — distanceKm655 : le propriétaire déplace sa demande et relit la distance', () => {
  const shown655 = (at) => require('../src/utils/postPrivacy655').shownPointOf(at, String(P1));
  async function dist(at) {
    const p = await request(app).patch(`/api/v1/posts/${P1}`).set(tok(O1, 'owner'))
      .send({ location: { lat: at.lat, lng: at.lng, city: 'Paris' } });
    expect(p.status).toBe(200);
    const r = await request(app).get('/api/v1/applications/my').set(tok(O1, 'owner'));
    const a = r.body.applications.find((x) => x.id === String(A1));
    return { km: a.sitter.distanceKm655, shown: ptOf(a.sitter.location) };
  }
  test('la valeur ne dépend que du point affiché (pas du domicile)', async () => {
    const pub = (await dist(POST_EXACT)).shown;
    const wrong = [];
    for (const at of [POST_EXACT, move(S1_EXACT, 1.5, 0), move(S1_EXACT, 0, -2.5), move(pub, 1.49, 0), move(pub, 0, 3.51), move(S1_EXACT, -4.5, 0.2)]) {
      const { km } = await dist(at);
      // 06/12 (ordre de Daniel « même distance des deux côtés », utils/pairDistance655) : point PUBLIC de la
      // demande ↔ point public du candidat. Avant : point exact de la demande ↔ point public du candidat.
      const expected = Math.max(1, Math.round(kmTo(shown655(at), pub)));
      if (km !== expected) wrong.push({ at, km, expected, exact: Math.max(1, Math.round(kmTo(at, S1_EXACT))) });
    }
    expect(wrong).toEqual([]);
  });
  test('attaque par bascule d’arrondi (1,5 km) sur 3 axes : ne retrouve que le point public', async () => {
    const pub = (await dist(POST_EXACT)).shown;
    const unexplained = [];
    // sur chaque axe partant du point public, chercher l'endroit où la valeur passe de 1 à 2 (d = 1,5 km)
    const edge = async (dx, dy) => {
      let lo = 0.5; let hi = 3.5;
      for (let i = 0; i < 14; i += 1) {
        const mid = (lo + hi) / 2;
        const at = move(pub, dx * mid, dy * mid);
        const { km } = await dist(at);
        if (km !== Math.max(1, Math.round(kmTo(shown655(at), pub)))) unexplained.push({ at, km });
        if (km >= 2) hi = mid; else lo = mid;
      }
      return move(pub, dx * hi, dy * hi);
    };
    const pts = [await edge(1, 0), await edge(-0.5, 0.866), await edge(-0.5, -0.866)];
    const est = trilaterate(pts, [1.5, 1.5, 1.5]);
    // eslint-disable-next-line no-console
    console.log(`[A3] estimation à ${Math.round(kmTo(est, S1_EXACT) * 1000)} m du domicile, ${Math.round(kmTo(est, pub) * 1000)} m du point public`);
    // 06/12 (pairDistance655) : la demande est elle-même ramenée à son point public (grille ~1 km), la bascule
    // ne se lit plus au mètre ; ce que l'attaque prouve désormais : CHAQUE valeur lue s'explique par les deux
    // points publics (aucun écart enregistré), donc rien du domicile.
    expect(unexplained).toEqual([]);
  }, 60000);
});

describe('A4 — ordre : jamais trié sur la distance exacte', () => {
  test('/sitters/nearby et /walkers/nearby triés sur la distance publique (rang égal)', async () => {
    for (const [url, key] of [['/api/v1/sitters/nearby', 'sitters'], ['/api/v1/walkers/nearby', 'walkers']]) {
      const r = await request(app).get(url).query({ lat: 48.86, lng: 2.35, radiusInMeters: 20000 });
      const ds = r.body[key].map((x) => x.distanceInMeters).filter((x) => typeof x === 'number');
      expect(ds).toEqual([...ds].sort((a, b) => a - b));
    }
  });
});

describe('A5 — /walkers/nearby sans compte : aucun champ interne', () => {
  test('liste blanche respectée', async () => {
    const r = await request(app).get('/api/v1/walkers/nearby').query({ lat: W1_EXACT.lat, lng: W1_EXACT.lng, radiusInMeters: 20000 });
    const w = r.body.walkers.find((x) => String(x.id || x._id) === String(W1));
    expect(w).toBeTruthy();
    const leaked = ['isStaff', 'lastSeenAt', 'billingMandateAcceptedAt', 'billingMandateVersion', 'kycFreeRetries',
      'hiddenFromPublic', 'status', 'email', 'password', 'oldId', 'kycStatus']
      .filter((k) => Object.prototype.hasOwnProperty.call(w, k));
    expect(leaked).toEqual([]);
    // champs que WalkerModel.fromJson (app 654) lit : toujours là
    for (const k of ['id', 'name', 'avatar', 'location', 'rating', 'reviewsCount', 'walkRates', 'isTopWalker',
      'identityVerified', 'isBoosted', 'distance', 'distanceInMeters', 'currency']) {
      expect({ k, present: w[k] !== undefined }).toEqual({ k, present: true });
    }
  });
});

describe('C — compatibilité app 654 : ApplicationSitter.fromJson', () => {
  test('types attendus par la 654 (as String? / as int? / as num?)', async () => {
    const r = await request(app).get('/api/v1/applications/my').set(tok(O1, 'owner'));
    const s = r.body.applications.find((x) => x.id === String(A1)).sitter;
    expect(typeof s.id).toBe('string');
    expect(typeof s.name).toBe('string');
    expect(Number.isInteger(s.reviewsCount)).toBe(true); // `as int?` : un double ferait planter
    expect(typeof s.rating).toBe('number');
    expect(typeof s.hourlyRate).toBe('number');
    expect(typeof s.createdAt).toBe('string');
    expect(s.location && typeof s.location === 'object').toBe(true);
    expect(typeof s.location.city).toBe('string');
    expect(typeof s.location.lat).toBe('number');
    expect(typeof s.avatar).toBe('object');
    expect(Array.isArray(s.service) || s.service === undefined).toBe(true);
    for (const k of ['email', 'mobile', 'address', 'acceptedTerms']) expect(s[k]).toBeUndefined(); // déjà absents avant le lot
  });
});

describe('A6 — réservation / conversation : position de l’autre partie', () => {
  const { sanitizeBooking, sanitizeConversation } = require('../src/utils/sanitize');
  const party = (id, p) => ({ _id: id, name: 'X Y', email: 'x@example.test',
    location: { type: 'Point', coordinates: [p.lng, p.lat], city: 'Paris' } });
  const doc = (paymentStatus) => ({ _id: B1, status: 'accepted', paymentStatus,
    ownerId: party(O1, POST_EXACT), sitterId: party(S1, S1_EXACT), pricing: { totalPrice: 48 } });
  test('avant paiement : floutée (même point que la fiche publique), forme inchangée', async () => {
    const b = sanitizeBooking(doc('pending'));
    expect(kmTo(ptOf(b.sitter.location), S1_EXACT)).toBeGreaterThan(0.3);
    expect(kmTo(ptOf(b.sitter.location), S1_EXACT)).toBeLessThanOrEqual(1);
    expect(b.sitter.location.lat).toBe(b.sitter.location.coordinates[1]);
    expect(b.sitter.location.city).toBe('Paris');
    expect(b.owner.location.lat).not.toBe(POST_EXACT.lat);
    const pub = await request(app).get(`/api/v1/sitters/${S1}`);
    expect(b.sitter.location.coordinates).toEqual((pub.body.sitter || pub.body).location.coordinates);
  });
  test('après paiement : exacte (contrat conclu)', () => {
    const b = sanitizeBooking(doc('paid'));
    expect(b.sitter.location.lat).toBe(S1_EXACT.lat);
    expect(b.owner.location.lat).toBe(POST_EXACT.lat);
  });
  test('conversation : toujours floutée', () => {
    const c = sanitizeConversation({ _id: oid(), ownerId: party(O1, POST_EXACT), sitterId: party(S1, S1_EXACT) });
    expect(kmTo(ptOf(c.sitter.location), S1_EXACT)).toBeGreaterThan(0.3);
    expect(c.owner.location.lat).not.toBe(POST_EXACT.lat);
    expect(c.sitter.location.city).toBe('Paris');
  });
});

describe('Marqueurs internes du correctif jamais envoyés', () => {
  test('_keep655 / _sortM655 absents des trois listes', async () => {
    const a = await request(app).get('/api/v1/sitters/nearby').query({ lat: 48.86, lng: 2.35, radiusInMeters: 20000 });
    const b = await request(app).get('/api/v1/walkers/nearby').query({ lat: 48.86, lng: 2.35, radiusInMeters: 20000 });
    const c = await request(app).get('/api/v1/friends/members/nearby').query({ lat: 48.86, lng: 2.35, radiusInMeters: 20000 }).set(tok(O2, 'owner'));
    const txt = JSON.stringify([a.body, b.body, c.body]);
    expect(a.body.sitters.length + b.body.walkers.length + c.body.members.length).toBeGreaterThanOrEqual(3);
    expect(txt.includes('_keep655')).toBe(false);
    expect(txt.includes('_sortM655')).toBe(false);
  });
});
