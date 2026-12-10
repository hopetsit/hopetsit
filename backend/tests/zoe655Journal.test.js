process.env.APPLOG_MINOR_1012 = 'off'; // 10/12 (BOB) : ce fichier teste les règles d'avant (règle 1012 testée dans minorErrors1012.test.js)
// ZOE (06/12/2026) — contrôle indépendant du JOURNAL DE L'APP (build 655) : attaques sur la route PUBLIQUE
// POST /api/v1/app-log et sur la lecture admin. Vraie application Express, Mongo en mémoire, vrais jetons.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'j');

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));

const http = require('http');
const zlib = require('zlib');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

// 0812 — ces tests vérifient les règles d'avant le filtre « seulement le grave » (testé à part dans
// appLogMajor0812.test.js) : il est coupé ici, puis remis.
let __major0812;
beforeAll(() => { __major0812 = process.env.APP_LOG_MAJOR_0812; process.env.APP_LOG_MAJOR_0812 = 'off'; });
afterAll(() => { if (__major0812 === undefined) delete process.env.APP_LOG_MAJOR_0812; else process.env.APP_LOG_MAJOR_0812 = __major0812; });

let mongo; let app; let server; let port; let AppLog655; let AppLogFp655; let svc;
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
const ADMIN = tok(oid(), 'admin');
const ev = (extra = {}) => ({
  level: 'error', code: 'LOAD_FAILED', screen: 'mes_candidatures', message: 'Impossible de charger', detail: 'GET /applications/my → 500',
  route: '/applications/my', status: 500, build: 655, version: '23.1.619', platform: 'ios', os: '18.1', locale: 'fr', role: 'owner',
  at: new Date().toISOString(), ...extra,
});
const send = (body, { auth, ip, type = 'application/json' } = {}) => {
  const r = request(app).post('/api/v1/app-log').set('Content-Type', type);
  if (auth) r.set('Authorization', auth);
  if (ip) r.set('X-Forwarded-For', ip);
  return r.send(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
// Requête HTTP brute (chunked, gzip…) sur un vrai port.
const raw = (headers, chunks) => new Promise((resolve) => {
  const req = http.request({ host: '127.0.0.1', port, agent: false, method: 'POST', path: '/api/v1/app-log', headers }, (res) => {
    res.resume(); res.on('end', () => resolve(res.statusCode));
  });
  req.on('error', () => resolve('reset'));
  for (const c of chunks) req.write(c);
  req.end();
});
const dump = async () => JSON.stringify(await AppLog655.find({}).lean()) + JSON.stringify(await AppLogFp655.find({}).lean());

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  ({ AppLog655, AppLogFp655 } = require('../src/models/AppLog655'));
  svc = require('../src/services/appLog655');
  await AppLog655.init(); await AppLogFp655.init();
  server = http.createServer(app); await new Promise((r) => server.listen(0, '127.0.0.1', r)); port = server.address().port;
}, 120000);
afterAll(async () => { if (server) server.close(); await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => {
  svc.resetLimits(); delete process.env.APP_LOG_655; delete process.env.APP_LOG_655_GLOBAL_HOURLY; delete process.env.APP_LOG_655_GLOBAL_DAILY;
  await AppLog655.deleteMany({}); await AppLogFp655.deleteMany({});
}, 30000);

describe('1. déni de service et coût', () => {
  test('corps chunked SANS Content-Length au-delà de 64 ko : 204, rien d’écrit', async () => {
    const big = JSON.stringify({ events: [ev({ message: 'x'.repeat(70000) })] });
    const st = await raw({ 'Content-Type': 'application/json', 'Transfer-Encoding': 'chunked' }, [big.slice(0, 40000), big.slice(40000)]);
    expect([204, 'reset']).toContain(st);
    expect(await AppLog655.countDocuments()).toBe(0);
  });
  test('Content-Length annoncé > 64 ko : 204 sans lire', async () => {
    const st = await raw({ 'Content-Type': 'application/json', 'Content-Length': String(70 * 1024) }, ['{"events":[']);
    expect([204, 'reset']).toContain(st);
    expect(await AppLog655.countDocuments()).toBe(0);
  });
  test('bombe gzip (1 Mo décompressé, ~1 ko envoyé) : 204, rien d’écrit ; un petit gzip valide passe', async () => {
    const bomb = zlib.gzipSync(Buffer.from(JSON.stringify({ events: [ev({ detail: 'A'.repeat(1024 * 1024) })] })));
    expect(bomb.length).toBeLessThan(64 * 1024);
    const st = await raw({ 'Content-Type': 'application/json', 'Content-Encoding': 'gzip', 'Content-Length': String(bomb.length) }, [bomb]);
    expect([204, 'reset']).toContain(st);
    expect(await AppLog655.countDocuments()).toBe(0);
    const ok = zlib.gzipSync(Buffer.from(JSON.stringify({ events: [ev()] })));
    const st2 = await raw({ 'Content-Type': 'application/json', 'Content-Encoding': 'gzip', 'Content-Length': String(ok.length) }, [ok]);
    expect(st2).toBe(204);
    expect(await AppLog655.countDocuments()).toBe(1);
  });
  test('multipart et formulaire : 204, rien d’écrit', async () => {
    const r1 = await request(app).post('/api/v1/app-log').field('events', JSON.stringify([ev()]));
    expect(r1.status).toBe(204);
    const r2 = await send('events=1', { type: 'application/x-www-form-urlencoded' });
    expect(r2.status).toBe(204);
    expect(await AppLog655.countDocuments()).toBe(0);
  });
  test('20 événements aux champs maximum : chaque ligne reste bornée (≤ 300 / 800 / 120 caractères)', async () => {
    const big = (n) => '\u{1F436}'.repeat(n); // 2 unités UTF-16, 4 octets chacun
    const events = Array.from({ length: 20 }, (_, i) => ev({ code: `C${i}`, message: big(400), detail: big(1000), route: `/a/${'b'.repeat(300)}`, os: big(50) }));
    const body = JSON.stringify({ events });
    expect(Buffer.byteLength(body)).toBeLessThan(400 * 1024);
    await send(body, { ip: '198.51.100.1' }); // > 64 ko → refusé en bloc
    expect(await AppLog655.countDocuments()).toBe(0);
    const small = Array.from({ length: 20 }, (_, i) => ev({ code: `C${i}`, message: 'm'.repeat(400), detail: 'd'.repeat(900), route: `/a/${'b'.repeat(300)}` }));
    await send({ events: small }, { ip: '198.51.100.2' });
    const rows = await AppLog655.find({}).lean();
    expect(rows).toHaveLength(20);
    for (const d of rows) { expect(d.message.length).toBeLessThanOrEqual(300); expect(d.detail.length).toBeLessThanOrEqual(800); expect(d.route.length).toBeLessThanOrEqual(120); }
  });
  test('lot PLEIN au pire cas permis par l’app (20 × 300 « é » + 800 unités d’émojis, échappements) : accepté en entier', async () => {
    const events = Array.from({ length: 20 }, (_, i) => ev({ code: `FULL_${i}`, message: 'é'.repeat(299) + '"', detail: '\u{1F436}'.repeat(400), route: `/a/${'b'.repeat(115)}`, os: 'Android 15 (API 35)' }));
    const body = JSON.stringify({ device: 'device-full-0001', events });
    expect(Buffer.byteLength(body)).toBeGreaterThan(32 * 1024); // l’ancien plafond le perdait en entier
    await send(body, { ip: '198.51.100.3' });
    expect(await AppLog655.countDocuments()).toBe(20);
  });
  test('rafale depuis 30 adresses différentes (X-Forwarded-For) : le PLAFOND GLOBAL tient, l’admin le voit', async () => {
    process.env.APP_LOG_655_GLOBAL_HOURLY = '100';
    for (let i = 0; i < 30; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await send({ events: Array.from({ length: 20 }, (_, k) => ev({ code: `R${i}_${k}`.replace(/\d{5,}/g, '') })) }, { ip: `203.0.113.${i + 1}` });
    }
    expect(await AppLog655.countDocuments()).toBe(100);
    const a = await request(app).get('/api/v1/admin/app-log-655?days=1').set('Authorization', ADMIN);
    expect(a.status).toBe(200);
    expect(a.body.saturatedAt).toBeTruthy();
    // Aucune adresse IP écrite.
    expect(await dump()).not.toMatch(/203\.0\.113/);
  });
  test('plafond global du jour', async () => {
    process.env.APP_LOG_655_GLOBAL_DAILY = '30';
    for (let i = 0; i < 3; i += 1) await send({ events: Array.from({ length: 20 }, () => ev()) }, { ip: `192.0.2.${i + 1}` }); // eslint-disable-line no-await-in-loop
    expect(await AppLog655.countDocuments()).toBe(30);
  });
  test('10 000 codes différents : la lecture admin tient (≤ 300 lignes, réponse < 5 s)', async () => {
    const docs = Array.from({ length: 10000 }, (_, i) => ({ fp: (`f${i}`).padEnd(16, '0').slice(0, 16), level: 'error', code: `X${i}`, platform: 'ios', who: `d:${i}`, createdAt: new Date() }));
    await AppLog655.insertMany(docs);
    const t0 = Date.now();
    const a = await request(app).get('/api/v1/admin/app-log-655?days=30').set('Authorization', ADMIN);
    expect(a.status).toBe(200);
    expect(a.body.items.length).toBeLessThanOrEqual(300);
    expect(Date.now() - t0).toBeLessThan(5000);
  }, 30000);
  test('le montage avant le lecteur JSON ne casse pas les voisines : /app-version et /app-config répondent, GET /app-log = 404', async () => {
    const v = await request(app).get('/api/v1/app-version');
    expect(v.status).not.toBe(500);
    const c = await request(app).get('/api/v1/app-config');
    expect(c.status).not.toBe(500);
    const g = await request(app).get('/api/v1/app-log');
    expect(g.status).toBe(404);
    // Une route JSON ordinaire lit toujours son corps (le lecteur global n’a pas été court-circuité).
    const login = await request(app).post('/api/v1/auth/login').send({ email: 'nobody@example.test', password: 'x' });
    expect(login.status).not.toBe(500);
  });
  test('CORS : le site (hopetsit.com) peut envoyer, une origine inconnue n’écrit rien', async () => {
    const r = await request(app).post('/api/v1/app-log').set('Origin', 'https://hopetsit.com').set('Content-Type', 'text/plain').send(JSON.stringify({ events: [ev({ platform: 'web' })] }));
    expect(r.status).toBe(204);
    expect(r.headers['access-control-allow-origin']).toBe('https://hopetsit.com');
    await request(app).post('/api/v1/app-log').set('Origin', 'https://evil.example').set('Content-Type', 'text/plain').send(JSON.stringify({ events: [ev({ code: 'EVIL' })] }));
    expect(await AppLog655.countDocuments({ code: 'EVIL' })).toBe(0);
  });
});

describe('2. injection jusqu’à l’admin', () => {
  test('HTML, script, javascript:, entités, contrôle, RTL, chaînes sans espace : rien d’exécutable, rien d’invisible', async () => {
    const evil = '<img src=x onerror=alert(1)>"\'&lt;b&gt; javascript:alert(1) ‮gnp.exe​﻿\u0000\u0007' + 'A'.repeat(500);
    await send({ events: [ev({ message: evil, detail: evil, os: evil, route: `/x/<script>/${evil}` })] });
    const d = await AppLog655.findOne({}).lean();
    for (const f of ['message', 'detail', 'os', 'route']) {
      expect(d[f]).not.toMatch(/[<>‮​﻿\u0000\u0007]/);
    }
  });
  test('NoSQL par les filtres de l’URL admin : ignorés, jamais d’erreur', async () => {
    await send({ events: [ev()] });
    for (const q of ['build[$gt]=0', 'platform[$ne]=x', 'screen[$regex]=.*', 'days[$gt]=1', 'summary[$ne]=1', 'screen=a%27%22%3C']) {
      // eslint-disable-next-line no-await-in-loop
      const r = await request(app).get(`/api/v1/admin/app-log-655?${q}`).set('Authorization', ADMIN);
      expect(r.status).toBe(200);
      expect(r.body.fingerprints).toBe(1);
    }
    for (const fp of ['%24gt', '{"$gt":""}', 'aaaaaaaaaaaaaaaa%00', '..%2F..%2Fx']) {
      // eslint-disable-next-line no-await-in-loop
      const r = await request(app).get(`/api/v1/admin/app-log-655/${fp}`).set('Authorization', ADMIN);
      expect([400, 404]).toContain(r.status);
    }
    const r2 = await request(app).post('/api/v1/admin/app-log-655/%24gt/ack').set('Authorization', ADMIN).send({ note: 'x' });
    expect(r2.status).toBe(400);
  });
  test('note « traité » piégée : texte inerte, bornée à 200, sans donnée personnelle', async () => {
    await send({ events: [ev()] });
    const fp = (await AppLogFp655.findOne({}).lean()).fp;
    const r = await request(app).post(`/api/v1/admin/app-log-655/${fp}/ack`).set('Authorization', ADMIN)
      .send({ note: `<script>alert(1)</script> appelé jean.dupont@gmail.com au 06 12 34 56 78 ${'z'.repeat(500)}` });
    expect(r.status).toBe(200);
    expect(r.body.ackNote).not.toMatch(/<|>|@gmail|06 12/);
    expect(r.body.ackNote.length).toBeLessThanOrEqual(200);
    const r3 = await request(app).post(`/api/v1/admin/app-log-655/${fp}/ack`).set('Authorization', ADMIN).send({ note: { $set: { fp: 'x' } } });
    expect(r3.status).toBe(200);
    expect((await AppLogFp655.findOne({}).lean()).fp).toBe(fp);
  });
  test('__proto__ / constructor dans le corps : aucune pollution, aucun champ inconnu écrit', async () => {
    const body = `{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"p2":"yes"}},"events":[{"__proto__":{"isAdmin":true},"level":"error","code":"P","platform":"ios","userId":"507f1f77bcf86cd799439011","who":"u:x","fp":"0000000000000000"}]}`;
    const r = await send(body);
    expect(r.status).toBe(204);
    expect(({}).polluted).toBeUndefined();
    expect(({}).p2).toBeUndefined();
    const d = await AppLog655.findOne({}).lean();
    expect(d.userId).toBe('');
    expect(d.who).toBe('');
    expect(d.fp).not.toBe('0000000000000000');
    expect(d.isAdmin).toBeUndefined();
  });
});

describe('3. vie privée : rien de personnel n’entre, dans AUCUN champ', () => {
  const PII = {
    email: 'jean.dupont+x@gmail.com', emailEnc: 'jean.dupont%40gmail.com', telFr: '06 12 34 56 78', telFrPt: '06.12.34.56.78',
    telIntl: '+33 6 12 34 56 78', telPlus: '+33612345678', telUs: '(415) 555-2671', telUs2: '415.555.2671',
    jwt: 'eyJhbGciOiJIUzI1NiJ9.eyJpZCI6IjEyMyJ9.abcdefghijk', mongo: '507f1f77bcf86cd799439011',
    gps: '48.856613,2.352222', iban: 'FR76 3000 6000 0112 3456 7890 189', carte: '4242 4242 4242 4242',
  };
  const NEEDLES = [/jean\.dupont/i, /dupont%40/i, /12 34 56 78/, /12\.34\.56\.78/, /612345678/, /555-2671/, /555\.2671/, /eyJhbGci/, /507f1f77bcf86cd799439011/i,
    /48\.856613/, /2\.352222/, /3000 6000/, /4242 4242/];
  test.each(Object.entries(PII))('%s, mis dans message / detail / route / os / screen / code / version / locale', async (name, v) => {
    await send({ events: [ev({ message: `x ${v} y`, detail: `x ${v} y`, route: `/u/${v}/p`, os: `iOS ${v}`, screen: v, code: v, version: v, locale: v })] });
    const all = await dump();
    for (const n of NEEDLES) expect(all).not.toMatch(n);
  });
  test('l’IP n’est écrite nulle part, ni en clair ni dans une clé lisible', async () => {
    await send({ events: [ev()] }, { ip: '198.51.100.250' });
    const all = await dump();
    expect(all).not.toMatch(/198\.51\.100/);
    const d = await AppLog655.findOne({}).lean();
    expect(Object.keys(d).sort()).toEqual(['_id', 'at', 'build', 'code', 'createdAt', 'detail', 'fp', 'level', 'locale', 'message', 'os', 'platform', 'role', 'route', 'screen', 'status', 'userId', 'userRole', 'version', 'who'].sort());
  });
  test('identifiant d’appareil : jamais écrit en clair, empreinte seulement', async () => {
    await send({ device: 'A1B2C3D4-E5F6-7788-99AA-BBCCDDEEFF00', events: [ev()] });
    const all = await dump();
    expect(all).not.toMatch(/A1B2C3D4/i);
  });
});

describe('4. justesse', () => {
  test('comptes touchés : un même compte 3 fois = 1 ; 2 appareils sans compte = 2 ; sans rien = 0 (+)', async () => {
    const A = oid();
    await send({ events: [ev(), ev(), ev()] }, { auth: tok(A, 'owner'), ip: '10.0.0.1' });
    await send({ device: 'device-one-1111', events: [ev()] }, { ip: '10.0.0.2' });
    await send({ device: 'device-two-2222', events: [ev()] }, { ip: '10.0.0.3' });
    await send({ events: [ev()] }, { ip: '10.0.0.4' });
    const a = await request(app).get('/api/v1/admin/app-log-655?days=1').set('Authorization', ADMIN);
    expect(a.body.items[0]).toMatchObject({ count: 6, accounts: 3, anonymousEvents: true });
  });
  test('à traiter : ancienne empreinte touchant 3 comptes en 24 h → oui ; « traité » → non ; revient avec une nouvelle occurrence', async () => {
    const yesterday = new Date(Date.now() - 3 * 86400000);
    await send({ events: [ev()] }, { auth: tok(oid(), 'owner'), ip: '10.1.0.1' });
    const fp = (await AppLogFp655.findOne({}).lean()).fp;
    await AppLogFp655.updateOne({ fp }, { $set: { firstSeenAt: yesterday } });
    let a = await request(app).get('/api/v1/admin/app-log-655?days=1&summary=1').set('Authorization', ADMIN);
    expect(a.body.toTreat).toBe(0);
    await send({ events: [ev()] }, { auth: tok(oid(), 'sitter'), ip: '10.1.0.2' });
    await send({ events: [ev()] }, { auth: tok(oid(), 'walker'), ip: '10.1.0.3' });
    a = await request(app).get('/api/v1/admin/app-log-655?days=1&summary=1').set('Authorization', ADMIN);
    expect(a.body.toTreat).toBe(1);
    expect(a.body.top[0].accounts).toBe(3);
    await new Promise((r) => setTimeout(r, 5));
    await request(app).post(`/api/v1/admin/app-log-655/${fp}/ack`).set('Authorization', ADMIN).send({ note: 'corrigé 656' });
    a = await request(app).get('/api/v1/admin/app-log-655?days=1&summary=1').set('Authorization', ADMIN);
    expect(a.body.toTreat).toBe(0);
    await new Promise((r) => setTimeout(r, 5));
    await send({ events: [ev()] }, { auth: tok(oid(), 'owner'), ip: '10.1.0.4' });
    a = await request(app).get('/api/v1/admin/app-log-655?days=1').set('Authorization', ADMIN);
    expect(a.body.items[0].acked).toBe(false);
    expect(a.body.items[0].toTreat).toBe(true);
  });
  test('ZOE 06/12 — connexion : nouvelle = pas à traiter ; 3 comptes au même endroit = à traiter ; étape normale = jamais ; comptes distincts comptés', async () => {
    await AppLog655.deleteMany({}); await AppLogFp655.deleteMany({});
    const net = (route) => ev({ code: 'TIMEOUT', route, status: null, message: `GET ${route} → TIMEOUT`, detail: '' });
    const U1 = tok(oid(), 'owner'); const U2 = tok(oid(), 'owner'); const U3 = tok(oid(), 'sitter');
    await send({ events: [net('/posts'), net('/bookings/my')] }, { auth: U1, ip: '10.2.0.1' });
    await send({ events: [ev({ code: 'API_400', route: '/auth/google', status: 400, message: 'POST /auth/google → 400 (ROLE_REQUIRED)' })] }, { ip: '10.2.0.9', auth: U1 });
    let a = await request(app).get('/api/v1/admin/app-log-655?days=1').set('Authorization', ADMIN);
    expect(a.body.toTreat).toBe(0); // nouvelles aujourd'hui, mais connexion / étape normale
    expect(a.body.networkAccounts24h).toBe(1); // un seul compte, deux routes
    expect(a.body.items.map((r) => r.kind).sort()).toEqual(['expected', 'network', 'network']);
    expect(JSON.stringify(a.body)).not.toMatch(/whoSet0612/);
    await send({ events: [net('/posts')] }, { auth: U2, ip: '10.2.0.2' });
    a = await request(app).get('/api/v1/admin/app-log-655?days=1').set('Authorization', ADMIN);
    expect(a.body.toTreat).toBe(0);
    await send({ events: [net('/posts')] }, { auth: U3, ip: '10.2.0.3' });
    a = await request(app).get('/api/v1/admin/app-log-655?days=1').set('Authorization', ADMIN);
    expect(a.body.toTreat).toBe(1); // 3 comptes sans réponse sur la même route : le serveur peut être en cause
    expect(a.body.items.find((r) => r.toTreat)).toMatchObject({ code: 'TIMEOUT', route: '/posts', kind: 'network', accounts24h: 3 });
    expect(a.body.networkAccounts24h).toBe(3);
    // une seule personne sans réponse au paiement : défaut, tout de suite
    await send({ events: [net('/bookings/:id/create-payment-intent')] }, { auth: U1, ip: '10.2.0.1' });
    a = await request(app).get('/api/v1/admin/app-log-655?days=1').set('Authorization', ADMIN);
    expect(a.body.toTreat).toBe(2);
  });
  test('début du jour à Paris juste, y compris les jours de changement d’heure', () => {
    expect(svc.parisDayStart(new Date('2026-03-29T01:30:00Z')).toISOString()).toBe('2026-03-28T23:00:00.000Z');
    expect(svc.parisDayStart(new Date('2026-10-25T10:00:00Z')).toISOString()).toBe('2026-10-24T22:00:00.000Z');
    expect(svc.parisDayStart(new Date('2026-12-05T23:30:00Z')).toISOString()).toBe('2026-12-05T23:00:00.000Z');
    expect(svc.parisDayStart(new Date('2026-07-01T21:59:00Z')).toISOString()).toBe('2026-06-30T22:00:00.000Z');
  });
  test('index TTL de 30 jours réellement créés sur les deux collections', async () => {
    const i1 = await mongoose.connection.db.collection('applogs655').indexes();
    const i2 = await mongoose.connection.db.collection('applogfps655').indexes();
    expect(i1.find((i) => i.key.createdAt === 1 && i.expireAfterSeconds === 2592000)).toBeTruthy();
    expect(i2.find((i) => i.key.lastSeenAt === 1 && i.expireAfterSeconds === 2592000)).toBeTruthy();
    expect(i2.find((i) => i.key.fp === 1 && i.unique)).toBeTruthy();
  });
  test('interrupteur off : 204, rien d’écrit ; l’admin dit « coupé »', async () => {
    process.env.APP_LOG_655 = 'OFF';
    await send({ events: [ev()] });
    expect(await AppLog655.countDocuments()).toBe(0);
    const a = await request(app).get('/api/v1/admin/app-log-655').set('Authorization', ADMIN);
    expect(a.body.enabled).toBe(false);
  });
  test('route publique : un jeton d’admin ne donne rien de plus, un jeton expiré = anonyme', async () => {
    const expired = `Bearer ${jwt.sign({ id: String(oid()), role: 'owner' }, process.env.JWT_SECRET, { expiresIn: -10 })}`;
    await send({ events: [ev()] }, { auth: expired });
    expect((await AppLog655.findOne({}).lean()).userId).toBe('');
    const r = await request(app).get('/api/v1/admin/app-log-655').set('Authorization', tok(oid(), 'owner'));
    expect(r.status).toBe(403);
  });
});

describe('5. publicName2809 — cas limites', () => {
  const { publicNameFields } = require('../src/utils/publicName2809');
  test.each([
    [{ firstName: 'Camille Durand', lastName: '' }, 'Camille D.'],
    [{ firstName: 'Jean Pierre', lastName: '' }, 'Jean P.'],
    [{ firstName: 'Jean-Pierre', lastName: '' }, 'Jean-Pierre'],
    [{ firstName: 'Camille D.', lastName: '' }, 'Camille D.'],
    [{ firstName: 'Camille', lastName: 'D.' }, 'Camille D.'],
    [{ firstName: '  Camille   Durand  ', lastName: '' }, 'Camille D.'],
    [{ firstName: 'Marie de la Tour', lastName: '' }, 'Marie D.'],
    [{ firstName: 'C', lastName: '' }, 'C'],
    [{ firstName: 'Élodie', lastName: 'Ébrard' }, 'Élodie É.'],
    [{ firstName: '', lastName: '', name: 'Sasha Bernard' }, 'Sasha B.'],
    // 655e (BOB, contrôle de production « Test Sitter » → attendu « Test S. ») : l'initiale vient du reste de `name`.
    [{ firstName: 'Camille', lastName: '', name: 'Camille Durand' }, 'Camille D.'],
    [{}, ''],
  ])('%j → %s', (input, out) => {
    const r = publicNameFields(input);
    expect(r.name).toBe(out);
    expect(r.name).not.toMatch(/\.\./);
  });
  test('émoji en tête : aucun nom de famille complet ne sort, pas d’erreur', () => {
    const r = publicNameFields({ firstName: '🐶 Camille Durand', lastName: '' });
    expect(r.name).not.toMatch(/Durand/);
  });
});
