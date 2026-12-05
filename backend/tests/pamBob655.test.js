// 655 (05/12/2026) — points relevés par PAM au simulateur + point 5 de BOB, même lot que postPrivacy655 :
//  1. message TOO_FAR au format de nombres de SA langue (« 12 698 km » en français, jamais « 12,698 ») ;
//  2. « Demandes près de moi » (GET /posts/requests/nearby) ne propose plus une demande qu'on refusera à la
//     candidature (même calcul que le refus : position exacte de la demande ↔ position de profil, APPLY_MAX_KM) ;
//  3. GET /bookings/my : bloc `payLater2211View` { status, deadline } (« À payer avant le … ») ;
//  4. épingles de prestataires : `isTopSitter` / `isTopWalker` + `ownerPriceFrom655` (tarif + 20 %, 15 % Top)
//     sur TOUTES les couches qui portent un prix (sitters/walkers nearby, membres nearby, monde) ;
//  5. le propriétaire dans une demande : liste blanche pour un tiers (prénom + initiale, e-mail vide, aucun
//     téléphone / adresse / date de naissance / champ interne) ; le propriétaire lui-même reçoit tout.
// VRAIE base Mongo en mémoire, VRAIS routeurs, vrais jetons.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'q');

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));

const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const dist = require('../src/utils/applicationDistance1610');

let mongo; let app; let db;
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => ({ Authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });
const future = (d) => new Date(Date.now() + d * 86400000);

const PARIS = { lat: 48.8723456, lng: 2.3312345 };
const LYON = { lat: 45.7640, lng: 4.8357 }; // ≈ 390 km de Paris
const O1 = oid(); const O2 = oid(); const SNEAR = oid(); const SFAR = oid(); const STOP = oid(); const WNEAR = oid(); const WFAR = oid();
const PS = oid(); const PW = oid();
const APP1 = oid(); const BWAIT = oid(); const BPAID = oid(); const BPLAIN = oid();
const DEADLINE = new Date(Date.now() + 20 * 3600000);
const OWNER_SECRETS = ['olivier.secret@example.test', '+33612345678', '12 rue du Domicile', 'Dupont-Secret', '1980-04-02'];

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db;
  for (const c of ['sitters', 'walkers', 'owners']) await db.collection(c).createIndex({ location: '2dsphere' });
  const person = (id, name, p, city, extra = {}) => ({
    _id: id, name, email: `${String(id)}@example.test`, password: 'x'.repeat(20), status: 'active', createdAt: new Date(),
    location: { type: 'Point', coordinates: [p.lng, p.lat], city }, oldId: Math.floor(Math.random() * 1e9), ...extra,
  });
  await db.collection('owners').insertMany([
    person(O1, 'Olivier Dupont-Secret', PARIS, 'Paris', {
      email: OWNER_SECRETS[0], mobile: OWNER_SECRETS[1], phone: OWNER_SECRETS[1], address: OWNER_SECRETS[2], postalCode: '75009',
      firstName: 'Olivier', lastName: 'Dupont-Secret', dateOfBirth: OWNER_SECRETS[4], bio: 'J’aime les chiens', avatar: { url: 'https://example.test/o1.jpg', publicId: 'o1' },
      isStaff: false, lastSeenAt: new Date(), kycStatus: 'verified', appLocale: 'fr', fcmTokens: ['tok-secret'],
    }),
    person(O2, 'Odile Autre', { lat: 48.80, lng: 2.30 }, 'Paris'),
  ]);
  const rates = { hourlyRate: 10, dailyRate: 40, currency: 'EUR', service: ['house_sitting'], canServiceAtOwner: true, canServiceAtSitter: true };
  await db.collection('sitters').insertMany([
    // mapBoostExpiry actif : « membre actif » de la couche /friends/members/nearby.
    person(SNEAR, 'Alice Martin', { lat: 48.86, lng: 2.34 }, 'Paris', { ...rates, mapBoostExpiry: future(3) }),
    person(SFAR, 'Bruno Loin', LYON, 'Lyon', { ...rates }),
    person(STOP, 'Tina Top', { lat: 48.865, lng: 2.345 }, 'Paris', { ...rates, isTopSitter: true, mapBoostExpiry: future(3) }),
  ]);
  const walk = { walkRates: [{ durationMinutes: 30, basePrice: 12, enabled: true }], currency: 'EUR' };
  await db.collection('walkers').insertMany([
    person(WNEAR, 'Chloé Durand', { lat: 48.861, lng: 2.341 }, 'Paris', { ...walk, isTopWalker: true }),
    person(WFAR, 'Denis Loin', LYON, 'Lyon', { ...walk }),
  ]);
  const post = (id, types, extra = {}) => ({
    _id: id, ownerId: O1, postType: 'request', body: 'Demande de test', status: 'open', serviceTypes: types,
    serviceLocation: 'at_owner', startDate: future(5), endDate: future(7), createdAt: new Date(),
    location: { lat: PARIS.lat, lng: PARIS.lng, city: 'Paris' }, ...extra,
  });
  await db.collection('posts').insertMany([post(PS, ['house_sitting']), post(PW, ['dog_walking'])]);
  const bk = (id, extra) => ({ _id: id, ownerId: O1, sitterId: SNEAR, postId: PS, serviceType: 'house_sitting', startDate: future(5), endDate: future(7),
    pricing: { totalPrice: 80, currency: 'EUR' }, createdAt: new Date(), updatedAt: new Date(), ...extra });
  await db.collection('bookings').insertMany([
    bk(BWAIT, { status: 'accepted', paymentStatus: 'pending', payLater2211: { at: new Date(), deadline: DEADLINE, applicationId: oid() } }),
    bk(BPAID, { status: 'paid', paymentStatus: 'paid', paidAt: new Date(), payLater2211: { at: new Date(), deadline: DEADLINE, applicationId: oid() } }),
    bk(BPLAIN, { status: 'accepted', paymentStatus: 'pending' }),
  ]);
  await db.collection('applications').insertOne({ _id: APP1, ownerId: O1, sitterId: SNEAR, walkerId: null, postId: PS, bookingId: BPLAIN, status: 'accepted', archivedAt: null, pricing: { totalPrice: 80, currency: 'EUR' }, createdAt: new Date() });
  app = express();
  app.use(express.json());
  app.use('/api/v1/posts', require('../src/routes/postRoutes'));
  app.use('/api/v1/bookings', require('../src/routes/bookingRoutes'));
  app.use('/api/v1/sitters', require('../src/routes/sitterRoutes'));
  app.use('/api/v1/walkers', require('../src/routes/walkerRoutes'));
  app.use('/api/v1/friends', require('../src/routes/friendRoutes'));
  app.use('/api/v1/applications', require('../src/routes/applicationRoutes'));
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

describe('1 — TOO_FAR : nombres au format de la langue du message', () => {
  const want = { fr: '12 698 km', pl: '12 698 km', de: '12.698 km', es: '12.698 km', it: '12.698 km', pt: '12.698 km', en: '12,698 km', ko: '12,698 km', ja: '12,698 km' };
  test.each(Object.keys(want))('%s', (l) => {
    const m = dist.tooFarMessage(l, 12698.2, 100);
    expect(m).toContain(want[l]);
    expect(m).toContain('100 km');
    expect(m).not.toMatch(/\{km\}|\{max\}/);
  });
  test('le français n’écrit jamais « 12,698 » et garde la virgule décimale sous 100 km', () => {
    expect(dist.tooFarMessage('fr', 12698.2, 100)).not.toContain('12,698');
    expect(dist.tooFarMessage('fr', 12.34, 10)).toContain('12,3 km');
    expect(dist.tooFarMessage('en', 12.34, 10)).toContain('12.3 km');
  });
});

describe('2 — « Demandes près de moi » = demandes auxquelles on PEUT postuler', () => {
  const ids = (r) => (r.body.posts || []).map((p) => p.id);
  const q = { lat: PARIS.lat, lng: PARIS.lng, radiusInMeters: 500000 };
  test('gardien à Paris : la demande est listée', async () => {
    const r = await request(app).get('/api/v1/posts/requests/nearby').query(q).set(tok(SNEAR, 'sitter'));
    expect(r.status).toBe(200);
    expect(ids(r)).toContain(String(PS));
  });
  test('gardien de Lyon (≈ 390 km > 100 km) qui cherche AUTOUR DE PARIS : plus listée (elle serait refusée)', async () => {
    const r = await request(app).get('/api/v1/posts/requests/nearby').query(q).set(tok(SFAR, 'sitter'));
    expect(r.status).toBe(200);
    expect(ids(r)).not.toContain(String(PS));
    // preuve que c'est bien la règle du refus : le calcul de candidature dit « trop loin » pour lui
    const chk = await dist.checkApplicantDistance({ post: await db.collection('posts').findOne({ _id: PS }), provider: await db.collection('sitters').findOne({ _id: SFAR }) });
    expect(chk.ok).toBe(false);
  });
  test('promeneurs : même règle (Paris listé, Lyon non)', async () => {
    const near = await request(app).get('/api/v1/posts/requests/nearby').query(q).set(tok(WNEAR, 'walker'));
    const far = await request(app).get('/api/v1/posts/requests/nearby').query(q).set(tok(WFAR, 'walker'));
    expect(ids(near)).toContain(String(PW));
    expect(ids(far)).not.toContain(String(PW));
  });
  test('APPLY_MAX_KM=0 (refus coupé) : la liste suit, la demande revient pour le gardien de Lyon', async () => {
    process.env.APPLY_MAX_KM = '0';
    try {
      const r = await request(app).get('/api/v1/posts/requests/nearby').query(q).set(tok(SFAR, 'sitter'));
      expect(ids(r)).toContain(String(PS));
    } finally { delete process.env.APPLY_MAX_KM; }
  });
  test('APPLY_MAX_KM=500 : la demande revient aussi (même limite que le refus)', async () => {
    process.env.APPLY_MAX_KM = '500';
    try {
      const r = await request(app).get('/api/v1/posts/requests/nearby').query(q).set(tok(SFAR, 'sitter'));
      expect(ids(r)).toContain(String(PS));
    } finally { delete process.env.APPLY_MAX_KM; }
  });
});

describe('3 — GET /bookings/my : échéance « réserver, payer plus tard »', () => {
  test.each([['propriétaire', () => tok(O1, 'owner')], ['gardien', () => tok(SNEAR, 'sitter')]])('%s', async (_l, h) => {
    const r = await request(app).get('/api/v1/bookings/my').set(h());
    expect(r.status).toBe(200);
    const by = (id) => r.body.bookings.find((b) => String(b.id || b._id) === String(id));
    expect(by(BWAIT).payLater2211View).toMatchObject({ status: 'waiting', deadline: DEADLINE.toISOString() });
    expect(by(BPAID).payLater2211View).toMatchObject({ status: 'paid', deadline: DEADLINE.toISOString() });
    expect(by(BPLAIN).payLater2211View).toMatchObject({ status: null, deadline: null });
    // ajout seulement : les champs déjà lus par l'app 654 sont toujours là
    expect(by(BWAIT)).toHaveProperty('status', 'accepted');
    expect(by(BWAIT)).toHaveProperty('canPay', _l === 'propriétaire');
  });
  test('réservation libérée (releasedAt) → status « released »', () => {
    const v = require('../src/services/payLater2211').bookingView({ status: 'cancelled', payLater2211: { at: new Date(), deadline: DEADLINE, releasedAt: new Date() } });
    expect(v.status).toBe('released');
  });
});

describe('4 — épingles des prestataires : badge Top + prix « dès » frais compris', () => {
  const at = { lat: 48.86, lng: 2.34, radiusInMeters: 20000 };
  test('/sitters/nearby (vu par un propriétaire) : 20 % normal, 15 % Top', async () => {
    const r = await request(app).get('/api/v1/sitters/nearby').query(at).set(tok(O2, 'owner'));
    expect(r.status).toBe(200);
    const a = r.body.sitters.find((s) => s.id === String(SNEAR));
    const t = r.body.sitters.find((s) => s.id === String(STOP));
    expect(a.isTopSitter).toBe(false);
    expect(a.ownerPriceFrom655).toBe(Math.round(a.priceFrom * 1.2 * 100) / 100);
    expect(t.isTopSitter).toBe(true);
    expect(t.ownerPriceFrom655).toBe(Math.round(t.priceFrom * 1.15 * 100) / 100);
    expect(a.priceFrom).toBe(10); // inchangé (lu par l'app 654)
  });
  test('/walkers/nearby : promeneur Top → +15 %', async () => {
    const r = await request(app).get('/api/v1/walkers/nearby').query(at).set(tok(O2, 'owner'));
    expect(r.status).toBe(200);
    const w = r.body.walkers.find((x) => x.id === String(WNEAR));
    expect(w.isTopWalker).toBe(true);
    expect(w.ownerPriceFrom655).toBe(Math.round(w.priceFrom * 1.15 * 100) / 100);
  });
  test('/friends/members/nearby et /friends/members/world : épingle ET rôles', async () => {
    for (const path of ['/api/v1/friends/members/nearby', '/api/v1/friends/members/world']) {
      // eslint-disable-next-line no-await-in-loop
      const r = await request(app).get(path).query(at).set(tok(O2, 'owner'));
      expect(r.status).toBe(200);
      const t = r.body.members.find((m) => (m.personIds || []).includes(String(STOP)));
      expect({ path, found: !!t }).toEqual({ path, found: true });
      expect(t.isTopSitter).toBe(true);
      expect(t.ownerPriceFrom655).toBe(Math.round(t.priceFrom * 1.15 * 100) / 100);
      const role = t.roles.find((x) => x.role === 'sitter');
      expect(role.ownerPriceFrom655).toBe(Math.round(role.priceFrom * 1.15 * 100) / 100);
      const a = r.body.members.find((m) => (m.personIds || []).includes(String(SNEAR)));
      expect(a.ownerPriceFrom655).toBe(Math.round(a.priceFrom * 1.2 * 100) / 100);
    }
  });
  test('calcul = moteur de prix (commission arrondie au centime puis total)', () => {
    const { ownerPriceFrom655 } = require('../src/utils/pricing');
    const engine = require('../src/utils/pricingEngine620');
    for (const [base, top] of [[10, false], [12, true], [13.33, false], [7.77, true], [0, false]]) {
      const e = engine.estimate({ serviceType: 'house_sitting', unit: 'day', rate: base, post: { startDate: future(1), endDate: future(2), dateMode: 'exact' }, commissionRate: top ? 0.15 : 0.2 });
      const perUnit = base > 0 && e.quantity === 1 ? e.ownerTotal : (base > 0 ? Math.round((base + Math.round(base * (top ? 0.15 : 0.2) * 100) / 100) * 100) / 100 : 0);
      expect(ownerPriceFrom655(base, top)).toBe(perUnit);
    }
  });
});

describe('5 — le propriétaire dans une demande : liste blanche pour un tiers', () => {
  const thirds = [['gardien', () => tok(SNEAR, 'sitter')], ['promeneur', () => tok(WNEAR, 'walker')], ['autre propriétaire', () => tok(O2, 'owner')]];
  const noSecret = (body, label) => {
    const t = JSON.stringify(body);
    const hits = OWNER_SECRETS.filter((s) => t.includes(s)).concat(['tok-secret', 'lastSeenAt', 'isStaff', 'kycStatus', 'appLocale', 'dateOfBirth'].filter((k) => t.includes(`"${k}"`)));
    expect({ label, hits }).toEqual({ label, hits: [] });
  };
  test.each(thirds)('/posts, /posts/requests, /posts/by-id, /posts/media, like — %s', async (label, h) => {
    const paths = ['/api/v1/posts', `/api/v1/posts/by-id/${PS}`, '/api/v1/posts/media'];
    if (label !== 'autre propriétaire') paths.push('/api/v1/posts/requests');
    for (const p of paths) {
      // eslint-disable-next-line no-await-in-loop
      const r = await request(app).get(p).set(h());
      expect({ p, s: r.status }).toEqual({ p, s: 200 });
      noSecret(r.body, `${label} ${p}`);
    }
    const one = await request(app).get(`/api/v1/posts/by-id/${PS}`).set(h());
    const o = one.body.post.owner;
    expect(o).toMatchObject({ id: String(O1), name: 'Olivier D.', email: '', avatar: 'https://example.test/o1.jpg', bio: 'J’aime les chiens' });
    const like = await request(app).post(`/api/v1/posts/${PS}/like`).set(h());
    noSecret(like.body, `${label} like`);
    if (like.body.post && like.body.post.owner) expect(like.body.post.owner.name).toBe('Olivier D.');
  });
  test('GET /posts/requests/nearby et /posts/requests/public : prénom + initiale', async () => {
    const r = await request(app).get('/api/v1/posts/requests/nearby').query({ lat: PARIS.lat, lng: PARIS.lng }).set(tok(SNEAR, 'sitter'));
    const p = r.body.posts.find((x) => x.id === String(PS));
    expect(p.ownerName).toBe('Olivier D.');
    noSecret(r.body, 'nearby');
    const pub = await request(app).get('/api/v1/posts/requests/public');
    expect(pub.status).toBe(200);
    noSecret(pub.body, 'public');
  });
  test('visiteur sans compte : /posts et /posts/by-id restent fermés (401)', async () => {
    expect((await request(app).get('/api/v1/posts')).status).toBe(401);
    expect((await request(app).get(`/api/v1/posts/by-id/${PS}`)).status).toBe(401);
  });
  test('le propriétaire LUI-MÊME reçoit tout (nom complet, e-mail)', async () => {
    const my = await request(app).get('/api/v1/posts/my').set(tok(O1, 'owner'));
    const p = my.body.posts.find((x) => x.id === String(PS));
    expect(p.owner).toMatchObject({ name: 'Olivier Dupont-Secret', email: OWNER_SECRETS[0] });
    const one = await request(app).get(`/api/v1/posts/by-id/${PS}`).set(tok(O1, 'owner'));
    expect(one.body.post.owner).toMatchObject({ name: 'Olivier Dupont-Secret', email: OWNER_SECRETS[0] });
  });
  test('GET /applications/my (prestataire) : le propriétaire en liste blanche, champs lus par l’app 654 présents', async () => {
    const r = await request(app).get('/api/v1/applications/my').set(tok(SNEAR, 'sitter'));
    expect(r.status).toBe(200);
    const a = r.body.applications.find((x) => String(x.id) === String(APP1));
    noSecret(a.owner, 'applications prestataire (propriétaire)'); // la fiche du gardien lui-même peut garder ses champs
    expect(a.owner).toMatchObject({ id: String(O1), name: 'Olivier D.', email: '', mobile: '', address: '' });
    expect(typeof a.owner.avatar).toBe('object'); // ApplicationUser lit avatar comme un objet
    for (const k of ['lastSeenAt', 'isStaff', 'status', 'emailProvenAt', 'boostExpiry']) expect(a.owner).not.toHaveProperty(k);
  });
  test('côté propriétaire, sa liste de candidatures est inchangée (fiche du gardien)', async () => {
    const r = await request(app).get('/api/v1/applications/my').set(tok(O1, 'owner'));
    expect(r.status).toBe(200);
    const a = r.body.applications.find((x) => String(x.id) === String(APP1));
    expect(a).toBeTruthy();
  });
});
