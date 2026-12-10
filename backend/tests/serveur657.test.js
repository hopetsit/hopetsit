process.env.AVATAR_THUMB_0912 = 'off'; // 10/12 (BOB) : ce fichier teste les règles d'avant (règle 1012 testée dans minorErrors1012.test.js)
process.env.APPLOG_MINOR_1012 = 'off'; // 10/12 (BOB) : ce fichier teste les règles d'avant (règle 1012 testée dans minorErrors1012.test.js)
// 657 (07/12/2026) — lot serveur : temps de réponse par route (mémoire + lecture admin), photos de profil mortes
// (lecture admin + carte), seuil réel du verrou des contacts. Vraies routes, Mongo en mémoire, aucun appel sortant
// (fetch remplacé).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
process.env.CONTACTS_FREE_UNTIL_USERS = '3';

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('express-rate-limit', () => () => (req, res, next) => next());

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let perf; let avatars;
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
const ADMIN = tok(oid(), 'admin');
const O = oid(); const S = oid(); const W = oid(); const O2 = oid();
const now = new Date();
const GOOD = 'https://res.cloudinary.com/nouveau/image/upload/v1/a_ok.jpg';
const DEAD = 'https://res.cloudinary.com/ancien/image/upload/v1/a_mort.jpg';
const GONE = 'https://res.cloudinary.com/ancien/image/upload/v1/a_410.jpg';
const SLOW = 'https://res.cloudinary.com/nouveau/image/upload/v1/a_lent.jpg';
const realFetch = globalThis.fetch;
const calls = [];
let inFlight = 0; let maxInFlight = 0;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  perf = require('../src/services/perfStats657');
  avatars = require('../src/services/deadAvatars657');
  const db = mongoose.connection.db;
  const u = (id, name, i, url) => ({ _id: id, name, email: `u${i}@serveur657.test`, status: 'active', verified: true, city: 'Lyon',
    avatar: { url, publicId: '' }, location: { type: 'Point', coordinates: [4.83 + i / 500, 45.76], city: 'Lyon', lat: 45.76, lng: 4.83 + i / 500 }, createdAt: now, updatedAt: now });
  await db.collection('owners').insertMany([u(O, 'Olga Vivante', 1, GOOD), u(O2, 'Otto Lent', 4, SLOW),
    { _id: oid(), name: 'Sans Photo', email: 'u9@serveur657.test', status: 'active', avatar: { url: '', publicId: '' }, createdAt: now, updatedAt: now },
    { _id: oid(), name: 'Photo Interne', email: 'u8@serveur657.test', status: 'active', avatar: { url: 'http://10.0.0.5/a.jpg' }, createdAt: now, updatedAt: now }]);
  await db.collection('sitters').insertOne(u(S, 'Sam Morte', 2, DEAD));
  await db.collection('walkers').insertOne(u(W, 'Wanda Partie', 3, GONE));
  // « Autour de moi » cherche par distance : l'index géographique doit exister (créé au démarrage en production).
  await Promise.all(['Owner', 'Sitter', 'Walker'].map((m) => require(`../src/models/${m}`).createIndexes().catch(() => {})));
  globalThis.fetch = jest.fn(async (url, opts) => {
    calls.push({ url, method: opts && opts.method });
    inFlight += 1; maxInFlight = Math.max(maxInFlight, inFlight);
    await new Promise((r) => setTimeout(r, 5));
    inFlight -= 1;
    if (url === DEAD) return { status: 404 };
    if (url === GONE) return { status: 410 };
    if (url === SLOW) throw new Error('aborted');
    return { status: 200 };
  });
}, 120000);
afterAll(async () => { globalThis.fetch = realFetch; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

describe('3 — temps de réponse par route', () => {
  beforeEach(() => { perf.reset(); delete process.env.PERF_STATS_657; });
  test('chemins normalisés : ni identifiant, ni valeur, ni requête', () => {
    expect(perf.normalizePath('/api/v1/bookings/5f1d7f3e9b1c4a0012345678?x=1')).toBe('/bookings/:id');
    expect(perf.normalizePath('/api/v1/pets/5f1d7f3e9b1c4a0012345678/media/sign')).toBe('/pets/:id/media/sign');
    expect(perf.normalizePath('/bookings/my')).toBe('/bookings/my');
    expect(perf.normalizePath('/api/v1/posts/42/')).toBe('/posts/:n');
    expect(perf.normalizePath('/auth/verify-link?email=jean@example.com&code=123456')).toBe('/auth/verify-link');
    expect(perf.normalizePath('/x/jean.dupont@example.com')).toBe('/x/:v');
    expect(perf.normalizePath('/x/0612345678ab')).toBe('/x/:v');
    expect(perf.normalizePath(`/x/${'a'.repeat(40)}`)).toBe('/x/:v');
  });
  test('médiane, 95e centile, maximum et nombre d’appels', () => {
    const t = Date.now();
    for (let i = 1; i <= 100; i += 1) perf.record('GET', '/bookings/my', i * 10, 200, t);
    perf.record('GET', '/health', 2, 200, t);
    const s = perf.snapshot({ now: t });
    expect(s.items[0]).toMatchObject({ route: 'GET /bookings/my', method: 'GET', path: '/bookings/my', calls: 100, medianMs: 500, p95Ms: 950, maxMs: 1000, avgMs: 505, errors5xx: 0 });
    expect(s).toMatchObject({ routes: 2, calls: 101, windowHours: 24, enabled: true });
    expect(perf.snapshot({ now: t, minCalls: 3 }).items.map((x) => x.route)).toEqual(['GET /bookings/my']);
  });
  test('24 h glissantes : ce qui a plus de 24 h ne compte plus', () => {
    const t = Date.now();
    perf.record('GET', '/a', 900, 200, t - 25 * 3600000);
    perf.record('GET', '/a', 100, 500, t - 2 * 3600000);
    const s = perf.snapshot({ now: t });
    expect(s.items[0]).toMatchObject({ calls: 1, maxMs: 100, errors5xx: 1 });
  });
  test('mémoire plafonnée : 400 routes au plus, 240 durées gardées par heure et par route', () => {
    const t = Date.now();
    for (let i = 0; i < 5000; i += 1) perf.record('GET', '/bookings/my', 1 + (i % 100), 200, t);
    for (let i = 0; i < 1000; i += 1) perf.record('GET', `/robot/chemin${i}x`, 5, 404, t);
    const s = perf.snapshot({ now: t, limit: 500 });
    expect(s.routes).toBeLessThanOrEqual(perf.MAX_ROUTES + 1);
    expect(s.calls).toBe(6000); // rien n'est perdu : au-delà de 400 routes, tout tombe dans « autres »
    const b = s.items.find((x) => x.route === 'GET /bookings/my');
    expect(b.calls).toBe(5000);
    expect(b.medianMs).toBeGreaterThan(35); expect(b.medianMs).toBeLessThan(65); // échantillon de 240 sur 5 000
    expect(s.items.length).toBeLessThanOrEqual(200);
  });
  test('vraies requêtes : la route appelée apparaît ; une adresse inconnue ne crée pas de ligne à son nom', async () => {
    await request(app).get('/api/v1/app-version');
    await request(app).get('/api/v1/app-version');
    await request(app).get('/api/v1/nimporte/quoi/secret-0612345678');
    await new Promise((r) => setTimeout(r, 20));
    const r = await request(app).get('/api/v1/admin/perf-657').set('Authorization', ADMIN);
    expect(r.status).toBe(200);
    const row = r.body.items.find((x) => x.route === 'GET /app-version');
    expect(row).toMatchObject({ calls: 2 });
    expect(row.maxMs).toBeGreaterThanOrEqual(row.medianMs);
    expect(JSON.stringify(r.body)).not.toMatch(/secret|0612345678|nimporte/);
    expect(r.body.items.find((x) => x.route === 'GET (adresse inconnue)').calls).toBe(1);
    expect(typeof r.body.serverStartedAt).toBe('string');
  });
  test('lecture réservée à l’admin', async () => {
    expect((await request(app).get('/api/v1/admin/perf-657')).status).toBe(401);
    expect((await request(app).get('/api/v1/admin/perf-657').set('Authorization', tok(O, 'owner'))).status).toBe(403);
    expect((await request(app).get('/api/v1/admin/dead-avatars-657')).status).toBe(401);
    expect((await request(app).get('/api/v1/admin/dead-avatars-657').set('Authorization', tok(S, 'sitter'))).status).toBe(403);
    expect((await request(app).get('/api/v1/admin/dead-avatars-657/state').set('Authorization', tok(S, 'sitter'))).status).toBe(403);
  });
  test('coupe-circuit PERF_STATS_657=off : plus rien n’est mesuré', async () => {
    process.env.PERF_STATS_657 = 'off';
    await request(app).get('/api/v1/app-version');
    await new Promise((r) => setTimeout(r, 20));
    expect(perf.snapshot().calls).toBe(0);
    expect(perf.snapshot().enabled).toBe(false);
  });
});

describe('6 — photos de profil mortes', () => {
  beforeEach(() => { avatars.reset(); calls.length = 0; maxInFlight = 0; delete process.env.DEAD_AVATARS_657; });
  test('lecture admin : 404 et 410 = mortes ; délai dépassé = inconnu ; HEAD seulement ; rien n’est écrit en base', async () => {
    const before = await mongoose.connection.db.collection('sitters').findOne({ _id: S });
    const r = await request(app).get('/api/v1/admin/dead-avatars-657?limit=600').set('Authorization', ADMIN);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ checked: 4, alive: 1, deadCount: 2, unknownCount: 1, skipped: 1, hiddenOnMap: 2, mode: 'sample' });
    expect(r.body.dead.map((d) => `${d.role}:${d.id}:${d.status}`).sort()).toEqual([`sitter:${S}:404`, `walker:${W}:410`].sort());
    expect(r.body.dead.find((d) => d.role === 'sitter')).toMatchObject({ name: 'Sam Morte', url: DEAD });
    expect(r.body.unknown).toEqual([{ role: 'owner', id: String(O2), status: 0 }]);
    expect(calls.every((c) => c.method === 'HEAD')).toBe(true);
    expect(calls.map((c) => c.url)).not.toContain('http://10.0.0.5/a.jpg'); // jamais une adresse interne
    expect(await mongoose.connection.db.collection('sitters').findOne({ _id: S })).toEqual(before);
    const st = await request(app).get('/api/v1/admin/dead-avatars-657/state').set('Authorization', ADMIN);
    expect(st.body).toMatchObject({ hiddenOnMap: 2, lastScan: { checked: 4, dead: 2 } });
  });
  test('plafonds : 600 profils au plus par lecture, 10 requêtes en parallèle au plus', async () => {
    const db = mongoose.connection.db;
    const many = Array.from({ length: 90 }, (_, i) => ({ name: `Lot ${i}`, email: `lot${i}@serveur657.test`, avatar: { url: `https://res.cloudinary.com/nouveau/image/upload/v1/lot${i}.jpg` }, createdAt: now, updatedAt: now }));
    const ins = await db.collection('walkers').insertMany(many);
    const r = await avatars.scan({ limit: 100000, role: 'walker', mode: 'recent' });
    expect(r.checked).toBe(91);
    expect(maxInFlight).toBeLessThanOrEqual(10);
    expect(maxInFlight).toBeGreaterThan(1);
    expect(avatars.MAX_SCAN).toBe(600);
    const small = await avatars.scan({ limit: 5, role: 'walker' });
    expect(small.checked).toBe(5);
    await db.collection('walkers').deleteMany({ _id: { $in: Object.values(ins.insertedIds) } });
  });
  test('adresses que le serveur refuse d’interroger', () => {
    for (const u of ['http://res.cloudinary.com/a.jpg', 'https://127.0.0.1/a.jpg', 'https://localhost/a.jpg', 'https://serveur.internal/a.jpg', 'https://[::1]/a.jpg', 'file:///etc/passwd', 'pas une adresse', '']) {
      expect(avatars.checkable(u)).toBe(false);
    }
    expect(avatars.checkable(GOOD)).toBe(true);
  });
  test('carte : une photo connue morte part vide, les autres restent ; rien avant la lecture admin', async () => {
    const world = () => request(app).get('/api/v1/friends/members/world').set('Authorization', tok(O, 'owner'));
    const nearby = () => request(app).get('/api/v1/friends/members/nearby?lat=45.76&lng=4.83&radiusInMeters=50000').set('Authorization', tok(O, 'owner'));
    const pick = (body, id) => (body.members || []).find((m) => (m.personIds || [m.id]).includes(String(id)) || m.id === String(id));
    const w0 = await world();
    expect(w0.status).toBe(200);
    expect(pick(w0.body, S).avatar).toBe(DEAD);
    await avatars.scan({ limit: 600 });
    const w1 = await world(); // réponse en cache 5 min côté serveur : le vidage se fait à la sortie
    expect(pick(w1.body, S).avatar).toBe('');
    expect(pick(w1.body, W).avatar).toBe('');
    expect(pick(w1.body, O2).avatar).toBe(SLOW); // inconnu ≠ mort
    expect(w1.body.count).toBe(w0.body.count);
    const n1 = await nearby();
    expect(n1.status).toBe(200);
    const sN = pick(n1.body, S);
    if (sN) expect(sN.avatar).toBe(''); // présent dans « autour de moi » seulement s'il est jugé actif
    // Coupe-circuit : les adresses ressortent telles quelles.
    process.env.DEAD_AVATARS_657 = 'off';
    expect(pick((await world()).body, S).avatar).toBe(DEAD);
  });
  test('unité : vidage sans modifier la liste d’origine ; oubli après 24 h ; photo revenue = ressort', async () => {
    const list = [{ id: '1', avatar: DEAD }, { id: '2', avatar: GOOD }, { id: '3', avatar: '' }, { id: '4' }];
    expect(avatars.blankDeadAvatars(list)).toBe(list); // rien de connu : même liste
    avatars.markDead(DEAD);
    const out = avatars.blankDeadAvatars(list);
    expect(out.map((m) => m.avatar)).toEqual(['', GOOD, '', undefined]);
    expect(list[0].avatar).toBe(DEAD);
    avatars.markDead(GOOD, 404, Date.now() - avatars.DEAD_TTL_MS - 1000);
    expect(avatars.isDead(GOOD)).toBe(false);
    avatars.markDead(GOOD); // crue morte, puis une lecture la trouve vivante
    await avatars.scan({ limit: 600, role: 'owner' });
    expect(avatars.isDead(GOOD)).toBe(false);
  });
});

describe('7 — seuil réel du verrou des contacts', () => {
  test('402 CONTACTS_LOCKED : `contactsFreeUntil` ajouté, `threshold` gardé', async () => {
    const { checkContactsLock } = require('../src/middleware/chatAccess');
    const chat = require('../src/services/chatAccessService');
    expect(chat.CONTACTS_FREE_UNTIL_USERS).toBe(3);
    const spy = jest.spyOn(chat, 'evaluateContactsAccess').mockResolvedValue({ locked: true, reason: 'locked', threshold: 3 });
    const denied = await checkContactsLock({ user: { id: String(O), role: 'owner' } }, { _id: oid(), ownerId: O, sitterId: S });
    spy.mockRestore();
    expect(denied.status).toBe(402);
    expect(denied.body).toMatchObject({ code: 'CONTACTS_LOCKED', threshold: 3, contactsFreeUntil: 3, offeredSubscription: false });
    expect(typeof denied.body.error).toBe('string');
  });
  test('route publique GET /app-version et GET /users/me/benefits : le seuil y est', async () => {
    const v = await request(app).get('/api/v1/app-version');
    expect(v.status).toBe(200);
    expect(v.body.contactsFreeUntil).toBe(3);
    expect(v.body).toMatchObject({ android: expect.any(Object), ios: expect.any(Object) }); // forme d'avant intacte
    const b = await request(app).get('/api/v1/users/me/benefits').set('Authorization', tok(O, 'owner'));
    expect(b.status).toBe(200);
    expect(b.body.contactsFreeUntil).toBe(3);
    expect(typeof b.body.contactsLocked).toBe('boolean');
  });
});
