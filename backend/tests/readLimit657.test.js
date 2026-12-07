// 657 (07/12/2026, complément A de BOB) — les LECTURES ne mangent plus le quota « sensible » (20 / minute / adresse IP,
// un seul compteur partagé par /bookings, /subscriptions, /map-boost, /chat-addon, /owner/payments…).
// Vrai limiteur (express-rate-limit n'est PAS remplacé), vraies routes, Mongo en mémoire. Chaque test prend sa propre
// adresse (X-Forwarded-For, lu par « trust proxy ») pour repartir d'un compteur neuf.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app;
const oid = () => new mongoose.Types.ObjectId();
let A = oid(); let B = oid();
const NOBOOKING = '0'.repeat(24);
const tok = (id, role) => `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
let ipN = 10;
const newIp = () => { ipN += 1; return `203.0.113.${ipN}`; };
const get = (path, ip, auth) => { const r = request(app).get(`/api/v1${path}`).set('X-Forwarded-For', ip); return auth ? r.set('Authorization', auth) : r; };
const post = (path, ip, auth, body = {}) => { const r = request(app).post(`/api/v1${path}`).set('X-Forwarded-For', ip); return (auth ? r.set('Authorization', auth) : r).send(body); };
const burst = async (n, fn) => { const out = []; for (let i = 0; i < n; i += 1) out.push((await fn(i)).status); return out; }; // eslint-disable-line no-await-in-loop
const count = (list, st) => list.filter((x) => x === st).length;
// Une écriture sans effet : annuler l'intention de paiement d'une réservation qui n'existe pas (404 tant que le quota tient).
const write = (ip, auth) => post(`/bookings/${NOBOOKING}/cancel-payment-intent`, ip, auth);

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
}, 120000);
afterAll(async () => { delete process.env.READ_LIMIT_657; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
// Le compteur des lectures suit le COMPTE : chaque test prend deux comptes neufs (et une adresse neuve).
let seq = 0;
beforeEach(async () => {
  delete process.env.READ_LIMIT_657;
  A = oid(); B = oid(); seq += 1;
  await mongoose.connection.db.collection('owners').insertMany([
    { _id: A, name: 'Alice Famille', email: `a${seq}@limite657.test`, status: 'active' },
    { _id: B, name: 'Bob Famille', email: `b${seq}@limite657.test`, status: 'active' },
  ]);
});

describe('lectures de liste : limite propre, par compte', () => {
  test('une rafale de 60 lectures de /bookings/my passe (avant : 429 à la 21e)', async () => {
    const ip = newIp();
    const st = await burst(60, () => get('/bookings/my', ip, tok(A, 'owner')));
    expect(count(st, 200)).toBe(60);
    // … et le quota des écritures est intact : 20 écritures passent encore depuis la même adresse.
    const w = await burst(20, () => write(ip, tok(A, 'owner')));
    expect(count(w, 429)).toBe(0);
  }, 60000);
  test('deux comptes derrière la même adresse ne se gênent pas ; au-delà de 90 par minute, 429 pour ce compte seul', async () => {
    const ip = newIp();
    const a = await burst(92, () => get('/bookings/my', ip, tok(A, 'owner')));
    expect(count(a.slice(0, 90), 200)).toBe(90);
    expect(a.slice(90)).toEqual([429, 429]);
    const b = await burst(30, () => get('/bookings/my', ip, tok(B, 'owner')));
    expect(count(b, 200)).toBe(30);
    // Le même compte depuis une AUTRE adresse reste bloqué : le compteur suit le compte, pas l'adresse.
    expect((await get('/bookings/my', newIp(), tok(A, 'owner'))).status).toBe(429);
  }, 60000);
  test('toutes les lectures de ces routeurs partagent CE compteur-là, pas le sensible', async () => {
    const ip = newIp();
    const C = oid();
    const paths = ['/bookings/my', `/bookings/${NOBOOKING}`, `/bookings/${NOBOOKING}/agreement`, `/bookings/${NOBOOKING}/visit-report`,
      '/subscriptions/status', '/subscriptions/plans', '/map-boost/status', '/map-boost/packages', '/chat-addon/status', '/chat-addon/plans'];
    const st = await burst(60, (i) => get(paths[i % paths.length], ip, tok(C, 'owner')));
    expect(count(st, 429)).toBe(0);
    const w = await burst(20, () => write(ip, tok(C, 'owner')));
    expect(count(w, 429)).toBe(0);
    expect((await write(ip, tok(C, 'owner'))).status).toBe(429); // la 21e écriture, elle, est refusée
  }, 60000);
  test('sans jeton, ou avec un jeton faux ou expiré : compté par adresse (un faux jeton ne donne pas un quota neuf)', async () => {
    const ip = newIp();
    const fake = (i) => `Bearer ${jwt.sign({ id: String(oid()), role: 'owner' }, 'mauvais_secret_'.padEnd(64, 'y'))}.${i}`;
    const expired = `Bearer ${jwt.sign({ id: String(A), role: 'owner' }, process.env.JWT_SECRET, { expiresIn: -10 })}`;
    const st = await burst(90, (i) => get('/bookings/my', ip, i % 3 === 0 ? undefined : (i % 3 === 1 ? fake(i) : expired)));
    expect(count(st, 401)).toBe(90);
    expect((await get('/bookings/my', ip, fake(999))).status).toBe(429);
    expect((await get('/bookings/my', ip)).status).toBe(429);
    // Un vrai compte derrière cette adresse n'est pas touché.
    expect((await get('/bookings/my', ip, tok(B, 'owner'))).status).toBe(200);
  }, 60000);
});

describe('écritures et paiement : limite sensible INCHANGÉE (20 / minute / adresse)', () => {
  test('la 21e écriture est refusée, quel que soit le compte derrière l’adresse', async () => {
    const ip = newIp();
    const w = await burst(20, (i) => write(ip, tok(i % 2 ? A : B, 'owner')));
    expect(count(w, 429)).toBe(0);
    expect((await write(ip, tok(A, 'owner'))).status).toBe(429);
    expect((await write(ip, tok(B, 'owner'))).status).toBe(429);
    // Les lectures de liste, elles, passent toujours.
    expect((await get('/bookings/my', ip, tok(A, 'owner'))).status).toBe(200);
  }, 60000);
  test('GET /bookings/:id/payment-status (interroge le prestataire de paiement) reste dans le quota sensible', async () => {
    const ip = newIp();
    const st = await burst(20, () => get(`/bookings/${NOBOOKING}/payment-status`, ip, tok(A, 'owner')));
    expect(count(st, 429)).toBe(0);
    expect((await get(`/bookings/${NOBOOKING}/payment-status`, ip, tok(A, 'owner'))).status).toBe(429);
    expect((await write(ip, tok(A, 'owner'))).status).toBe(429); // même compteur que les écritures
  }, 60000);
  test('PUT, DELETE, et les routeurs de paiement non touchés (/owner/payments, /donations) : toujours sensibles', async () => {
    const ip = newIp();
    const calls = [
      () => request(app).put(`/api/v1/bookings/${NOBOOKING}/agree`).set('X-Forwarded-For', ip).set('Authorization', tok(A, 'owner')).send({}),
      () => request(app).delete(`/api/v1/bookings/${NOBOOKING}/cancel`).set('X-Forwarded-For', ip).set('Authorization', tok(A, 'owner')),
      () => get('/owner/payments/history', ip, tok(A, 'owner')),
      () => post('/subscriptions/cancel', ip, tok(A, 'owner')),
      () => post('/donations/create-intent', ip, tok(A, 'owner'), { amount: 0 }),
    ];
    const st = await burst(20, (i) => calls[i % calls.length]());
    expect(count(st, 429)).toBe(0);
    for (const c of calls) expect((await c()).status).toBe(429); // eslint-disable-line no-await-in-loop
  }, 60000);
});

describe('forme du 429 et coupe-circuit', () => {
  test('429 d’une lecture : même forme et même texte que le 429 sensible', async () => {
    const ip = newIp(); const C = oid();
    await burst(90, () => get('/subscriptions/plans', ip, tok(C, 'owner')));
    const r = await get('/bookings/my', ip, tok(C, 'owner'));
    await burst(20, () => write(ip, tok(C, 'owner')));
    const w = await write(ip, tok(C, 'owner'));
    expect(r.status).toBe(429); expect(w.status).toBe(429);
    expect(Object.keys(r.body).sort()).toEqual(['error', 'message', 'retryAfter']);
    expect(Object.keys(r.body).sort()).toEqual(Object.keys(w.body).sort());
    expect(r.body.error).toBe('Too many requests');
    expect(r.body.message).toBe(w.body.message);
    expect(Number(r.body.retryAfter)).toBeGreaterThan(0);
    expect(r.headers['retry-after']).toBeDefined();
  }, 60000);
  test('READ_LIMIT_657=off : retour à l’existant, les lectures comptent dans les 20 par adresse', async () => {
    process.env.READ_LIMIT_657 = 'off';
    const ip = newIp();
    const st = await burst(20, (i) => get(i % 2 ? '/bookings/my' : '/subscriptions/plans', ip, tok(A, 'owner')));
    expect(count(st, 429)).toBe(0);
    expect((await get('/bookings/my', ip, tok(B, 'owner'))).status).toBe(429); // un autre compte, même adresse : bloqué, comme avant
    expect((await write(ip, tok(B, 'owner'))).status).toBe(429);
  }, 60000);
});

describe('clé de comptage', () => {
  const { readKey657, READ_MAX_657 } = require('../src/middleware/rateLimiters');
  test('compte quand le jeton est valable, adresse sinon ; jamais le jeton lui-même', () => {
    expect(READ_MAX_657).toBe(90);
    expect(readKey657({ headers: { authorization: tok(A, 'owner') }, ip: '203.0.113.1' })).toBe(`u:${A}`);
    expect(readKey657({ headers: { authorization: tok(A, 'sitter') }, ip: '198.51.100.7' })).toBe(`u:${A}`);
    expect(readKey657({ headers: {}, ip: '203.0.113.1' })).toBe('ip:203.0.113.1');
    expect(readKey657({ headers: { authorization: 'Bearer nimporte.quoi.ici' }, ip: '203.0.113.2' })).toBe('ip:203.0.113.2');
    expect(readKey657({ headers: { authorization: 'Basic abc' }, ip: '203.0.113.3' })).toBe('ip:203.0.113.3');
    // Adresse IPv6 : regroupée par sous-réseau (un téléphone change de suffixe sans cesse).
    const k6 = readKey657({ headers: {}, ip: '2001:db8:abcd:12:1111:2222:3333:4444' });
    expect(k6).toBe(readKey657({ headers: {}, ip: '2001:db8:abcd:12:aaaa:bbbb:cccc:dddd' }));
    expect(k6.startsWith('ip:')).toBe(true);
  });
});
