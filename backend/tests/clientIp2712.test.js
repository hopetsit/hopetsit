// 27/12/2026 (BOB, ordre de Daniel « corrige que tout soit nickel ») — l'adresse du client vue par le serveur.
// Vraie application, Mongo en mémoire. La connexion de supertest vient de 127.0.0.1 (privée), comme le relais interne
// de l'hébergeur ; l'en-tête X-Forwarded-For joue la chaîne « client, relais ».
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const ipx = require('../src/utils/clientIp2712');

let mongo; let app;
const tok = (role) => `Bearer ${jwt.sign({ id: String(new mongoose.Types.ObjectId()), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
const CLIENT = '203.0.113.50'; const RELAIS = '172.71.10.5'; const RELAIS6 = '2606:4700:10::6814:1';
const diag = (headers = {}, auth = tok('admin')) => { let r = request(app).get('/api/v1/admin/client-ip-2712'); if (auth) r = r.set('Authorization', auth); Object.entries(headers).forEach(([k, v]) => { r = r.set(k, v); }); return r; };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
}, 120000);
afterAll(async () => { delete process.env.CLIENT_IP_2712; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { delete process.env.CLIENT_IP_2712; });

describe('classer une adresse', () => {
  test.each([
    ['10.1.2.3', 'privée'], ['192.168.1.20', 'privée'], ['127.0.0.1', 'privée'], ['100.64.3.4', 'privée'], ['::1', 'privée'], ['fd00::1', 'privée'],
    ['172.71.10.5', 'relais'], ['162.158.90.1', 'relais'], ['104.27.255.255', 'relais'], ['::ffff:172.68.1.1', 'relais'], ['2606:4700::1', 'relais'], ['2a06:98c7::1', 'relais'],
    ['203.0.113.9', 'publique'], ['2001:db8::1', 'publique'], ['172.32.0.1', 'publique'], ['172.63.255.255', 'publique'], ['172.72.0.1', 'publique'], ['104.28.1.1', 'publique'],
    ['abc', 'illisible'], ['', 'illisible'], [null, 'illisible'], ['1.2.3.4, 5.6.7.8', 'illisible'], ['1.2.3.999', 'illisible'], ['x'.repeat(200), 'illisible'],
  ])('%s → %s', (ip, kind) => { expect(ipx.classify(ip)).toBe(kind); });
  test('les plages du relais sont celles publiées par Cloudflare (15 en IPv4, 7 en IPv6)', () => {
    expect(ipx.CLOUDFLARE_V4).toHaveLength(15); expect(ipx.CLOUDFLARE_V6).toHaveLength(7);
    expect(ipx.CLOUDFLARE_V4).toEqual(expect.arrayContaining(['172.64.0.0/13', '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14']));
  });
});

describe('route de contrôle /admin/client-ip-2712', () => {
  test('réservée à l\'admin : 401 sans jeton, 403 pour un propriétaire, un gardien ou un promeneur', async () => {
    expect((await diag({}, null)).status).toBe(401);
    for (const role of ['owner', 'sitter', 'walker']) expect((await diag({}, tok(role))).status).toBe(403); // eslint-disable-line no-await-in-loop
  });
  test('décrit la demande : connexion, chaîne, en-têtes du relais — sans cache', async () => {
    const r = await diag({ 'X-Forwarded-For': `${CLIENT}, ${RELAIS}`, 'CF-Connecting-IP': CLIENT, 'CF-Ray': 'abc-LIS' });
    expect(r.status).toBe(200);
    expect(r.headers['cache-control']).toBe('no-store');
    expect(r.body.socket.kind).toBe('privée');
    expect(r.body.forwardedFor).toEqual([{ ip: CLIENT, kind: 'publique' }, { ip: RELAIS, kind: 'relais' }]);
    expect(r.body.cfConnectingIp).toEqual({ ip: CLIENT, kind: 'publique' });
    expect(r.body.trueClientIp).toBeNull();
    expect(r.body.cfRay).toBe(true);
    // L'adresse RETENUE est celle du client ; avant la correction, c'était celle du relais.
    expect(r.body.retained).toEqual({ ip: CLIENT, kind: 'publique' });
    expect(r.body.before).toEqual({ ip: RELAIS, kind: 'relais' });
    expect(r.body.source).toBe('relais');
    expect(r.body.agrees).toBe(true);
  });
  test('une chaîne démesurée ou illisible ne casse rien (12 entrées au plus, adresses tronquées)', async () => {
    const r = await diag({ 'X-Forwarded-For': Array.from({ length: 40 }, (_, i) => `198.51.100.${i}`).concat(['n\'importe quoi', RELAIS6]).join(', ') });
    expect(r.status).toBe(200);
    expect(r.body.forwardedFor).toHaveLength(12);
    expect(r.body.forwardedFor[11]).toEqual({ ip: RELAIS6, kind: 'relais' });
    expect(r.body.forwardedFor[10].kind).toBe('illisible');
  });
});

// ───────────────────────── la règle : resolveClientIp ─────────────────────────
const fake = ({ socket = '10.20.0.7', xff = '', cf = '' } = {}) => ({ socket: { remoteAddress: socket }, headers: { ...(xff ? { 'x-forwarded-for': xff } : {}), ...(cf ? { 'cf-connecting-ip': cf } : {}) } });
const FAUX = '198.51.100.78';
describe('retrouver l\'adresse de la personne (mesuré en ligne le 27/12 : connexion privée, chaîne « client, relais », CF-Connecting-IP = client)', () => {
  test.each([
    ['cas mesuré en ligne', { xff: `${CLIENT}, ${RELAIS}`, cf: CLIENT }, CLIENT, 'relais'],
    ['client en IPv6, relais en IPv6', { xff: `2001:db8:7::9, ${RELAIS6}`, cf: '2001:db8:7::9' }, '2001:db8:7::9', 'relais'],
    ['le client ajoute un faux X-Forwarded-For : il arrive À GAUCHE, on ne le croit pas', { xff: `${FAUX}, ${CLIENT}, ${RELAIS}`, cf: CLIENT }, CLIENT, 'relais'],
    ['deux relais internes privés après Cloudflare', { xff: `${CLIENT}, ${RELAIS}, 10.9.8.7`, cf: CLIENT }, CLIENT, 'relais'],
    ['connexion notée « ::ffff:10.x » (IPv4 dans IPv6)', { socket: '::ffff:10.20.0.7', xff: `${CLIENT}, ${RELAIS}`, cf: CLIENT }, CLIENT, 'relais'],
    ['le client est lui-même chez Cloudflare (Worker) et ajoute un faux X-Forwarded-For : on garde l\'adresse dite par le relais', { xff: `${FAUX}, 172.68.9.9, ${RELAIS}`, cf: '172.68.9.9' }, '172.68.9.9', 'relais'],
    ['relais sans CF-Connecting-IP : on garde le relais (comme avant)', { xff: `${CLIENT}, ${RELAIS}` }, RELAIS, 'chaîne'],
    ['CF-Connecting-IP illisible : on garde le relais', { xff: `${CLIENT}, ${RELAIS}`, cf: 'pas une adresse' }, RELAIS, 'chaîne'],
    ['CF-Connecting-IP à deux adresses : on garde le relais', { xff: `${CLIENT}, ${RELAIS}`, cf: `${FAUX}, ${CLIENT}` }, RELAIS, 'chaîne'],
    ['la demande n\'arrive PAS par Cloudflare : un CF-Connecting-IP n\'est jamais cru', { xff: `${FAUX}, ${CLIENT}`, cf: FAUX }, CLIENT, 'chaîne'],
    ['connexion directe depuis une adresse publique : ni X-Forwarded-For ni CF-Connecting-IP ne sont crus', { socket: CLIENT, xff: `${FAUX}, ${RELAIS}`, cf: FAUX }, CLIENT, 'chaîne'],
    ['connexion directe depuis un relais Cloudflare sans relais interne : CF-Connecting-IP cru', { socket: RELAIS, cf: CLIENT }, CLIENT, 'relais'],
    ['aucun en-tête : l\'adresse de la connexion', { socket: '10.20.0.7' }, '10.20.0.7', 'chaîne'],
    ['chaîne entièrement privée (banc local) : la plus lointaine', { xff: '192.168.1.5, 10.0.0.2' }, '192.168.1.5', 'chaîne'],
    ['entrée illisible dans la chaîne : on s\'arrête avant', { xff: `${CLIENT}, n'importe quoi, 10.0.0.2` }, '10.0.0.2', 'chaîne'],
    ['une seule adresse dans X-Forwarded-For (tests, relais simple) : inchangé', { xff: '203.0.113.77' }, '203.0.113.77', 'chaîne'],
  ])('%s', (_, input, ip, source) => { expect(ipx.resolveClientIp(fake(input))).toEqual({ ip, source }); });
  test('ne plante jamais : demande vide, sans connexion, en-têtes en tableau', () => {
    expect(ipx.resolveClientIp({})).toEqual({ ip: '', source: 'chaîne' });
    expect(ipx.resolveClientIp({ headers: { 'x-forwarded-for': [CLIENT, RELAIS], 'cf-connecting-ip': [CLIENT] }, socket: { remoteAddress: '10.0.0.1' } })).toEqual({ ip: CLIENT, source: 'relais' });
    const next = jest.fn(); ipx.clientIpMiddleware2712({}, {}, next); expect(next).toHaveBeenCalledTimes(1);
  });
});

// ───────────────────────── l'effet sur les limites : une personne = un compteur ─────────────────────────
let n = 0;
const client = () => { n += 1; return `203.0.113.${100 + n}`; };
const relay = (k) => `172.71.${20 + k}.9`;
const login = (c, r, extra = '') => request(app).post('/api/v1/auth/admin/login').set('X-Forwarded-For', `${extra}${c}, ${r}`).set('CF-Connecting-IP', c).send({ email: 'personne@adresse2712.test', password: 'faux-mot-de-passe' });
const MAX_LOGIN = require('../src/middleware/rateLimiters').ADMIN_LOGIN_MAX_2912; // 10 refus par 15 minutes
const remaining = async (c, r) => Number((await request(app).get('/api/v1/admin/stats').set('X-Forwarded-For', `${c}, ${r}`).set('CF-Connecting-IP', c)).headers['ratelimit-remaining']);

describe('limites par adresse : elles suivent la PERSONNE, plus le relais', () => {
  test('la même personne par 3 relais différents : UN seul compteur (avant : trois, 596 / 599 / 492 relevés en ligne)', async () => {
    const c = client();
    expect(await remaining(c, relay(1))).toBe(599);
    expect(await remaining(c, relay(2))).toBe(598);
    expect(await remaining(c, relay(3))).toBe(597);
  });
  // 29/12/2026 (BOB, ordre de Daniel) — la limite de connexion admin compte désormais les mots de passe REFUSÉS :
  // MAX_LOGIN (10) par 15 minutes et par adresse, au lieu de 3 connexions (tests/adminLogin2912.test.js). Les quatre
  // tests ci-dessous prouvent toujours la même chose : le compteur suit la personne, pas le relais.
  test('connexion admin (10 refus par 15 minutes) : changer de relais ne redonne pas d\'essais', async () => {
    const c = client();
    const st = [];
    for (let i = 0; i <= MAX_LOGIN; i += 1) st.push((await login(c, relay(1 + (i % 4)))).status); // eslint-disable-line no-await-in-loop
    expect(st.slice(0, MAX_LOGIN)).not.toContain(429);
    expect(st[MAX_LOGIN]).toBe(429);
  });
  test('deux personnes derrière le MÊME relais ne se bloquent plus : l\'une épuise ses essais, l\'autre garde les siens', async () => {
    const a = client(); const b = client(); const r = relay(5);
    for (let i = 0; i <= MAX_LOGIN; i += 1) await login(a, r); // eslint-disable-line no-await-in-loop
    expect((await login(a, r)).status).toBe(429);
    expect((await login(b, r)).status).not.toBe(429);
  });
  test('un faux X-Forwarded-For ajouté par le client ne donne pas un compteur neuf', async () => {
    const c = client(); const r = relay(6);
    const st = [];
    for (let i = 0; i <= MAX_LOGIN; i += 1) st.push((await login(c, r, `198.51.100.${i + 1}, `)).status); // eslint-disable-line no-await-in-loop
    expect(st.slice(0, MAX_LOGIN)).not.toContain(429);
    expect(st[MAX_LOGIN]).toBe(429);
  });
  test('sans relais Cloudflare devant, un CF-Connecting-IP inventé ne donne pas un compteur neuf', async () => {
    const c = client();
    const st = [];
    for (let i = 0; i <= MAX_LOGIN; i += 1) st.push((await request(app).post('/api/v1/auth/admin/login').set('X-Forwarded-For', c).set('CF-Connecting-IP', `198.51.100.${50 + i}`).send({ email: 'x@adresse2712.test', password: 'faux' })).status); // eslint-disable-line no-await-in-loop
    expect(st.slice(0, MAX_LOGIN)).not.toContain(429);
    expect(st[MAX_LOGIN]).toBe(429);
  });
});

describe('coupe-circuit', () => {
  test('CLIENT_IP_2712=off : l\'adresse retenue redevient celle du relais, comme avant', async () => {
    process.env.CLIENT_IP_2712 = 'off';
    const r = await diag({ 'X-Forwarded-For': `${CLIENT}, ${RELAIS}`, 'CF-Connecting-IP': CLIENT });
    expect(r.body.retained).toEqual({ ip: RELAIS, kind: 'relais' });
    expect(r.body.source).toBeNull();
  });
});

describe('plus aucune lecture directe de X-Forwarded-For dans le serveur', () => {
  test('seul utils/clientIp2712 lit l\'en-tête ; le reste passe par req.ip', () => {
    const fs = require('fs'); const path = require('path');
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : (e.name.endsWith('.js') ? [path.join(d, e.name)] : [])));
    const src = path.join(__dirname, '..', 'src');
    const hits = walk(src).filter((f) => /headers\[['"](x-forwarded-for|cf-connecting-ip|true-client-ip|x-real-ip)['"]\]/i.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(src, f));
    expect(hits).toEqual([]);
  });
});
