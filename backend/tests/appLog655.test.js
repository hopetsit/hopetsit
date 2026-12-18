process.env.APPLOG_MINOR_1012 = 'off'; // 10/12 (BOB) : ce fichier teste les règles d'avant (règle 1012 testée dans minorErrors1012.test.js)
// 655 (06/12/2026, ordre de Daniel : « corrige tout, crée le journal de l'app ») — JOURNAL DE L'APP.
// Route publique POST /api/v1/app-log : 204 toujours, corps ≤ 64 ko, 20 événements, 120 / heure par compte ET par IP,
// validation stricte, nettoyage (e-mail, téléphone, jetons, identifiants, adresses signées, GPS, balises), IP jamais
// écrite, aucune écriture pour une requête refusée, interrupteur APP_LOG_655=off.
// Lecture admin : agrégats par empreinte, résumé de BOB, 50 dernières occurrences, « traité », index (pas de balayage).
// VRAIE application Express (src/app), base Mongo en mémoire, vrais jetons.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'j');

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

// 0812 — ces tests vérifient les règles d'avant le filtre « seulement le grave » (testé à part dans
// appLogMajor0812.test.js) : il est coupé ici, puis remis.
let __major0812;
beforeAll(() => { __major0812 = process.env.APP_LOG_MAJOR_0812; process.env.APP_LOG_MAJOR_0812 = 'off'; });
afterAll(() => { if (__major0812 === undefined) delete process.env.APP_LOG_MAJOR_0812; else process.env.APP_LOG_MAJOR_0812 = __major0812; });

let mongo; let app; let AppLog655; let AppLogFp655; let svc;
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
const ADMIN = tok(oid(), 'admin');
const O1 = oid(); const O2 = oid(); const S1 = oid(); const S2 = oid(); const W1 = oid();
const ev = (extra = {}) => ({
  level: 'error', code: 'LOAD_FAILED', screen: 'mes_candidatures', message: 'Impossible de charger', detail: 'GET /applications/my → 500',
  route: '/applications/my', status: 500, build: 655, version: '23.1.619', platform: 'ios', os: '18.1', locale: 'fr', role: 'owner',
  at: new Date().toISOString(), ...extra,
});
const send = (body, auth, type = 'application/json') => {
  const r = request(app).post('/api/v1/app-log').set('Content-Type', type);
  if (auth) r.set('Authorization', auth);
  return r.send(typeof body === 'string' ? body : JSON.stringify(body));
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  ({ AppLog655, AppLogFp655 } = require('../src/models/AppLog655'));
  svc = require('../src/services/appLog655');
  await AppLog655.init(); await AppLogFp655.init();
  for (const [id, coll] of [[O1, 'owners'], [O2, 'owners'], [S1, 'sitters'], [S2, 'sitters'], [W1, 'walkers']]) {
    await mongoose.connection.db.collection(coll).insertOne({ _id: id, name: 'Test', email: `${id}@example.test`, status: 'active', createdAt: new Date() });
  }
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => { svc.resetLimits(); delete process.env.APP_LOG_655; await AppLog655.deleteMany({}); await AppLogFp655.deleteMany({}); }, 30000);

describe('envoi valide', () => {
  test('204, une ligne propre, compte et rôle gardés, AUCUNE adresse IP', async () => {
    const r = await send({ events: [ev()] }, tok(O1, 'owner'));
    expect(r.status).toBe(204);
    expect(r.text).toBe('');
    const rows = await AppLog655.find({}).lean();
    expect(rows).toHaveLength(1);
    const d = rows[0];
    expect(d).toMatchObject({ level: 'error', code: 'LOAD_FAILED', screen: 'mes_candidatures', route: '/applications/my', status: 500, build: 655, platform: 'ios', who: `u:${O1}`, userId: String(O1), userRole: 'owner' });
    expect(d.fp).toMatch(/^[a-f0-9]{16}$/);
    const raw = JSON.stringify(d);
    expect(raw).not.toMatch(/127\.0\.0\.1|::1|::ffff/);
    expect(Object.keys(d).some((k) => /ip|addr|header|body/i.test(k))).toBe(false);
    const fp = await AppLogFp655.findOne({ fp: d.fp }).lean();
    expect(fp).toMatchObject({ code: 'LOAD_FAILED', screen: 'mes_candidatures', platform: 'ios' });
  });
  test('sans compte : 204, appareil anonyme (empreinte de l’identifiant d’appareil, jamais l’identifiant lui-même)', async () => {
    const r = await send({ device: 'device-abcdef-123456', events: [ev({ platform: 'web' })] });
    expect(r.status).toBe(204);
    const d = await AppLog655.findOne({}).lean();
    expect(d.who).toMatch(/^d:[a-f0-9]{16}$/);
    expect(JSON.stringify(d)).not.toContain('device-abcdef-123456');
    expect(d.userId).toBe('');
  });
  test('jeton invalide = anonyme (pas d’erreur), text/plain accepté (sendBeacon du site)', async () => {
    const r = await send(JSON.stringify({ events: [ev()] }), 'Bearer abc.def.ghi', 'text/plain');
    expect(r.status).toBe(204);
    expect(await AppLog655.countDocuments({ who: '' })).toBe(1);
  });
  test('même code + écran + route + statut + build + plate-forme = même empreinte ; un autre build = une autre', async () => {
    await send({ events: [ev(), ev({ message: 'autre texte' }), ev({ build: 656 })] }, tok(O1, 'owner'));
    const fps = await AppLog655.distinct('fp');
    expect(fps).toHaveLength(2);
    expect(await AppLogFp655.countDocuments({})).toBe(2);
  });
});

describe('envoi piégé : rien de dangereux ni de personnel n’est écrit', () => {
  test('injection HTML / script : stockée en texte inerte', async () => {
    const payload = '<img src=x onerror=alert(1)><script>alert(document.cookie)</script>"><svg/onload=alert(2)>';
    await send({ events: [ev({ message: payload, detail: payload, os: '<b>18</b>' })] }, tok(O1, 'owner'));
    const d = await AppLog655.findOne({}).lean();
    for (const f of ['message', 'detail', 'os']) {
      expect(d[f]).not.toMatch(/[<>]/);
    }
    expect(d.message).toContain('‹script›');
  });
  test('e-mail, téléphone, JWT, Bearer, mot de passe, identifiant Mongo, adresse d’image signée, GPS : retirés', async () => {
    const jwtLike = jwt.sign({ id: 'x' }, 'autre');
    const msg = `Échec pour jean.dupont@mail.fr (+33 6 12 34 56 78) jeton ${jwtLike} Authorization: Bearer abcDEF123456789 password=hunter22`;
    const det = 'GET https://res.cloudinary.com/hps/image/upload/s--Ab12--/v1/u/65b0000000000000000000aa.jpg?sig=zz → 403 at 48.8566123, 2.3522456 user 65b0000000000000000000aa';
    await send({ events: [ev({ message: msg, detail: det, route: '/applications/65b0000000000000000000aa/respond?token=abc&email=a@b.fr' })] }, tok(O1, 'owner'));
    const d = await AppLog655.findOne({}).lean();
    const all = `${d.message} ${d.detail} ${d.route}`;
    for (const bad of ['jean.dupont', '12 34 56 78', jwtLike, 'abcDEF123456789', 'hunter22', '65b0000000000000000000aa', 's--Ab12--', 'sig=zz', '48.8566123', '2.3522456', 'a@b.fr', 'token=abc']) {
      expect({ bad, found: all.includes(bad) }).toEqual({ bad, found: false });
    }
    expect(d.message).toContain('[e-mail]');
    expect(d.message).toContain('[tél]');
    expect(d.detail).toContain('res.cloudinary.com/…');
    expect(d.detail).toContain('[gps]');
    expect(d.route).toBe('/applications/:id/respond');
  });
  test('la version « 23.1.619 », une date et une pile Dart restent lisibles', () => {
    expect(svc.scrub('build 23.1.619 le 2026-12-06 12:30 #0 Foo.bar (package:x/y.dart:1463:5)', 800))
      .toBe('build 23.1.619 le 2026-12-06 12:30 #0 Foo.bar (package:x/y.dart:1463:5)');
  });
  test('level / platform hors liste, code invalide, événement non-objet : ignorés ; champs facultatifs faux → vides', async () => {
    await send({ events: [
      ev({ level: 'fatal' }), ev({ platform: 'windows' }), ev({ code: 'DROP TABLE;' }), 'texte', 42, null, [ev()],
      ev({ code: 'ok_code', status: '500', build: 'abc', screen: '../../etc', locale: 'fr-FR-xx', role: 'admin', at: 'hier', version: 'v<1>' }),
    ] }, tok(O1, 'owner'));
    const rows = await AppLog655.find({}).lean();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ code: 'OK_CODE', status: null, build: null, screen: '', locale: '', role: null, at: null, version: '' });
  });
  test('champs inconnus jamais écrits (corps de requête, mot de passe…) ; textes tronqués (300 / 800)', async () => {
    await send({ events: [ev({ requestBody: { password: 'x' }, responseBody: 'secret', message: 'a'.repeat(5000), detail: 'b '.repeat(3000) })] }, tok(O1, 'owner'));
    const d = await AppLog655.findOne({}).lean();
    expect(d).not.toHaveProperty('requestBody');
    expect(d).not.toHaveProperty('responseBody');
    expect(d.message.length).toBeLessThanOrEqual(300);
    expect(d.detail.length).toBeLessThanOrEqual(800);
  });
  test('plus de 20 événements : les 20 premiers seulement', async () => {
    await send({ events: Array.from({ length: 35 }, (_, i) => ev({ message: `n${i}` })) }, tok(O1, 'owner'));
    expect(await AppLog655.countDocuments({})).toBe(20);
  });
  test('corps > 64 ko, JSON illisible, forme inattendue : 204 et rien d’écrit', async () => {
    const big = { events: [ev({ detail: 'x'.repeat(70 * 1024) })] };
    expect((await send(big, tok(O1, 'owner'))).status).toBe(204);
    expect((await send('{"events":[', tok(O1, 'owner'))).status).toBe(204);
    expect((await send({ events: 'nope' }, tok(O1, 'owner'))).status).toBe(204);
    expect((await send([ev()], tok(O1, 'owner'))).status).toBe(204);
    expect((await request(app).post('/api/v1/app-log')).status).toBe(204);
    expect(await AppLog655.countDocuments({})).toBe(0);
  });
});

describe('rafale : 120 événements / heure par compte ET par adresse IP', () => {
  test('un compte : 7 envois de 20 → 120 écrits, le reste refusé SANS toucher la base', async () => {
    const spy = jest.spyOn(AppLog655, 'insertMany');
    for (let i = 0; i < 7; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const r = await send({ events: Array.from({ length: 20 }, () => ev()) }, tok(S1, 'sitter'));
      expect(r.status).toBe(204);
    }
    expect(await AppLog655.countDocuments({})).toBe(120);
    expect(spy).toHaveBeenCalledTimes(6); // le 7e envoi n'a rien écrit (ni lu le corps)
    spy.mockRestore();
  });
  test('changer de compte ne contourne pas la limite de l’adresse IP', async () => {
    for (const [id, role] of [[S1, 'sitter'], [S2, 'sitter'], [W1, 'walker'], [O2, 'owner']]) {
      for (let i = 0; i < 2; i += 1) {
        // eslint-disable-next-line no-await-in-loop
        await send({ events: Array.from({ length: 20 }, () => ev()) }, tok(id, role));
      }
    }
    expect(await AppLog655.countDocuments({})).toBe(120);
    expect((await send({ events: [ev()] })).status).toBe(204); // anonyme, même IP
    expect(await AppLog655.countDocuments({})).toBe(120);
  });
});

describe('interrupteur APP_LOG_655=off', () => {
  test('204, rien d’écrit', async () => {
    process.env.APP_LOG_655 = 'off';
    expect((await send({ events: [ev()] }, tok(O1, 'owner'))).status).toBe(204);
    expect(await AppLog655.countDocuments({})).toBe(0);
    expect((await request(app).get('/api/v1/admin/app-log-655?days=1&summary=1').set('Authorization', ADMIN)).body.enabled).toBe(false);
  });
});

describe('lecture admin', () => {
  const admin = (path) => request(app).get(`/api/v1/admin/app-log-655${path}`).set('Authorization', ADMIN);
  test('réservée à l’admin', async () => {
    expect((await request(app).get('/api/v1/admin/app-log-655').set('Authorization', tok(O1, 'owner'))).status).toBe(403);
    expect((await request(app).get('/api/v1/admin/app-log-655')).status).toBe(401);
  });
  test('par empreinte : occurrences, comptes touchés, builds, plates-formes, exemple, jours ; tri par comptes', async () => {
    await send({ events: [ev(), ev()] }, tok(O1, 'owner'));
    await send({ events: [ev({ platform: 'ios' })] }, tok(O2, 'owner'));
    await send({ device: 'device-zzzzzz-0001', events: [ev()] });
    await send({ events: Array.from({ length: 5 }, () => ev({ code: 'TIMEOUT', screen: 'accueil', route: '/posts', status: null, platform: 'android' })) }, tok(S1, 'sitter'));
    const r = await admin('?days=7');
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ enabled: true, days: 7, total: 9, fingerprints: 2, newToday: 2 });
    const [first, second] = r.body.items;
    expect(first).toMatchObject({ code: 'LOAD_FAILED', count: 4, accounts: 3, builds: [655], platforms: ['ios'], message: 'Impossible de charger', newToday: true });
    expect(first.byDay).toHaveLength(1);
    expect(first.byDay[0].count).toBe(4);
    expect(second).toMatchObject({ code: 'TIMEOUT', count: 5, accounts: 1 });
    const f = await admin('?days=7&platform=android');
    expect(f.body.items.map((x) => x.code)).toEqual(['TIMEOUT']);
    const s = await admin('?days=7&screen=accueil');
    expect(s.body.items.map((x) => x.code)).toEqual(['TIMEOUT']);
  });
  test('résumé de BOB : { total, fingerprints, newToday, top[≤5] }', async () => {
    for (let i = 0; i < 7; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await send({ events: [ev({ code: `C${i}` })] }, tok(O1, 'owner'));
    }
    const r = await admin('?days=1&summary=1');
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ total: 7, fingerprints: 7, newToday: 7 });
    expect(r.body.top).toHaveLength(5);
    expect(r.body).not.toHaveProperty('items');
    expect(Object.keys(r.body.top[0])).toEqual(expect.arrayContaining(['fingerprint', 'code', 'screen', 'route', 'status', 'count', 'accounts']));
  });
  test('50 dernières occurrences : compte par identifiant et rôle, pas d’IP', async () => {
    await send({ events: Array.from({ length: 20 }, () => ev()) }, tok(O1, 'owner'));
    for (const id of [O2]) {
      for (let i = 0; i < 3; i += 1) {
        // eslint-disable-next-line no-await-in-loop
        await send({ events: Array.from({ length: 20 }, () => ev()) }, tok(id, 'owner'));
      }
    }
    const fp = (await AppLog655.findOne({}).lean()).fp;
    const r = await admin(`/${fp}`);
    expect(r.status).toBe(200);
    expect(r.body.items).toHaveLength(50);
    expect(r.body.items[0].account).toEqual({ id: String(O2), role: 'owner' });
    expect(JSON.stringify(r.body)).not.toMatch(/127\.0\.0\.1|::ffff|"ip"/);
    expect((await admin('/zzzz')).status).toBe(400);
    expect((await admin('/0123456789abcdef')).status).toBe(404);
  });
  test('« traité » : sort de la liste à traiter, y revient si l’erreur réapparaît', async () => {
    await send({ events: [ev()] }, tok(O1, 'owner'));
    const fp = (await AppLog655.findOne({}).lean()).fp;
    let s = await admin('?days=1&summary=1');
    expect(s.body.toTreat).toBe(1);
    const a = await request(app).post(`/api/v1/admin/app-log-655/${fp}/ack`).set('Authorization', ADMIN).send({ note: 'corrigé dans 656 <b>ok</b>' });
    expect(a.status).toBe(200);
    expect(a.body.ackNote).not.toMatch(/[<>]/);
    s = await admin('?days=1&summary=1');
    expect(s.body.toTreat).toBe(0);
    const l = await admin('?days=1');
    expect(l.body.items[0]).toMatchObject({ acked: true, toTreat: false });
    await new Promise((res) => setTimeout(res, 15));
    await send({ events: [ev()] }, tok(O2, 'owner'));
    s = await admin('?days=1&summary=1');
    expect(s.body.toTreat).toBe(1);
    expect((await request(app).post('/api/v1/admin/app-log-655/0123456789abcdef/ack').set('Authorization', ADMIN).send({})).status).toBe(404);
  });
  test('ancienne empreinte (vue avant aujourd’hui) : à traiter seulement si ≥ 3 comptes en 24 h', async () => {
    await send({ events: [ev()] }, tok(O1, 'owner'));
    const fp = (await AppLog655.findOne({}).lean()).fp;
    await AppLogFp655.updateOne({ fp }, { $set: { firstSeenAt: new Date(Date.now() - 5 * 86400000) } });
    let s = await admin('?days=7&summary=1');
    expect(s.body).toMatchObject({ newToday: 0, toTreat: 0 });
    await send({ events: [ev()] }, tok(O2, 'owner'));
    await send({ events: [ev()] }, tok(S1, 'sitter'));
    s = await admin('?days=7&summary=1');
    expect(s.body.toTreat).toBe(1);
  });
  // ZOE 0612b — bout en bout : seuils des erreurs de saisie et du refus « sans tarif », et résumé cohérent.
  test('0612b : erreur de saisie et refus « sans tarif » à traiter à 10 comptes en 24 h, pas à 9 ; résumé = une erreur à traiter d’abord', async () => {
    const login = { code: 'ERROR_SHOWN', screen: 'connexion', route: undefined, status: undefined, message: 'login_failed_title / signup_failed_generic_message' };
    const rate = { code: 'API_400', screen: 'demande', route: '/applications', status: 400, message: 'POST /applications → 400 (RATE_REQUIRED)' };
    for (let i = 0; i < 9; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await send({ events: [ev(login), ev(rate)] }, tok(oid(), 'sitter'));
    }
    await send({ events: [ev({ code: 'API_500', route: '/pets', status: 500, message: 'GET /pets → 500' })] }, tok(O1, 'owner'));
    let l = await admin('?days=1');
    const by = (code) => l.body.items.find((r) => r.code === code);
    expect(by('ERROR_SHOWN')).toMatchObject({ kind: 'user', accounts24h: 9, toTreat: false });
    expect(by('API_400')).toMatchObject({ kind: 'expected', accounts24h: 9, toTreat: false });
    let s = await admin('?days=1&summary=1');
    expect(s.body.toTreat).toBe(1);
    expect(s.body.top[0].code).toBe('API_500'); // 1 compte, mais c'est LA ligne à traiter
    await send({ events: [ev(login), ev(rate)] }, tok(oid(), 'sitter'));
    l = await admin('?days=1');
    expect(by('ERROR_SHOWN')).toMatchObject({ kind: 'user', accounts24h: 10, toTreat: true });
    expect(by('API_400')).toMatchObject({ kind: 'expected', accounts24h: 10, toTreat: true });
    s = await admin('?days=1&summary=1');
    expect(s.body.toTreat).toBe(3);
  });
  test('index : la lecture admin ne balaie pas toute la collection', async () => {
    await send({ events: [ev()] }, tok(O1, 'owner'));
    const since = new Date(Date.now() - 86400000);
    const ex = await AppLog655.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: '$fp', n: { $sum: 1 } } }]).explain();
    const txt = JSON.stringify(ex);
    expect(txt).toContain('IXSCAN');
    expect(txt).not.toContain('COLLSCAN');
    const fp = (await AppLog655.findOne({}).lean()).fp;
    const ex2 = JSON.stringify(await AppLog655.find({ fp }).sort({ createdAt: -1 }).limit(50).explain());
    expect(ex2).toContain('IXSCAN');
    expect(ex2).not.toContain('COLLSCAN');
    const idx = await AppLog655.collection.indexes();
    expect(idx.find((i) => i.key.createdAt === 1 && !i.key.fp).expireAfterSeconds).toBe(30 * 24 * 3600);
    expect(idx.some((i) => i.key.fp === 1 && i.key.createdAt === -1)).toBe(true);
  });
});

// ZOE 0712b — bout en bout : « connexion » à traiter seulement si les comptes l'ont eue ENSEMBLE, si la route est
// lente pour 3 comptes (elle seule), ou à 10 comptes. Heure du téléphone, pas heure de réception.
describe('0712b — connexion : ensemble, route lente ou 10 comptes', () => {
  const admin = (path) => request(app).get(`/api/v1/admin/app-log-655${path}`).set('Authorization', ADMIN);
  const MIN = 60000;
  const BOOK = { code: 'LOAD_FAILED', screen: 'reservations', route: '/bookings/my', status: null, message: 'ApiTimeoutException', detail: 'TIMEOUT | ApiTimeoutException', role: 'sitter' };
  const CONV = { code: 'TIMEOUT', screen: 'accueil_gardien', route: '/conversations/list', status: null, message: 'GET /conversations/list → TIMEOUT', detail: '', role: 'sitter' };
  // Une occurrence écrite telle que le serveur l'aurait écrite : heure du téléphone il y a `ago` minutes, reçue `late` minutes après.
  const put = async (extra, id, ago, late = 0, role = 'sitter') => {
    const now = Date.now();
    const e = svc.cleanEvent(ev({ ...extra, at: new Date(now - ago * MIN).toISOString() }), new Date(now));
    const fp = svc.fingerprintOf(e);
    await AppLog655.create({ ...e, fp, who: `u:${id}`, userId: String(id), userRole: role, createdAt: new Date(now - (ago - late) * MIN) });
    await AppLogFp655.updateOne({ fp }, { $setOnInsert: { fp, code: e.code, screen: e.screen, route: e.route, firstSeenAt: new Date(now - 3 * 86400000) }, $set: { lastSeenAt: new Date() } }, { upsert: true });
    return fp;
  };
  const line = async (fp, q = '?days=7') => (await admin(q)).body.items.find((r) => r.fingerprint === fp);
  const summary = async () => (await admin('?days=7&summary=1')).body;

  test('le cas de Daniel : 3 comptes étalés sur la journée, tout le téléphone coupé à chaque fois → pas à traiter', async () => {
    let fp;
    for (const [i, ago] of [[0, 600], [1, 150], [2, 100]]) {
      const id = oid();
      fp = await put(BOOK, id, ago, i * 3); // eslint-disable-line no-await-in-loop
      await put(CONV, id, ago, i * 3); // eslint-disable-line no-await-in-loop
    }
    const r = await line(fp);
    expect(r).toMatchObject({ kind: 'network', accounts24h: 3, burst24h: 1, alone24h: 0, toTreat: false, spread0712: true });
    const s = await summary();
    expect(s.toTreat).toBe(0);
    expect(s.networkBurst24h).toMatchObject({ accounts: 1, need: 3 });
    // même verdict sur 1 jour (rows24 === rows) et avec un filtre d'écran (le reste du téléphone est lu sans le filtre)
    expect(await line(fp, '?days=1')).toMatchObject({ toTreat: false, spread0712: true });
    expect(await line(fp, '?days=7&screen=reservations')).toMatchObject({ toTreat: false, spread0712: true, alone24h: 0 });
  });
  test('3 comptes en 20 minutes sur la même ligne → à traiter', async () => {
    let fp;
    for (const ago of [60, 50, 41]) fp = await put(BOOK, oid(), ago); // eslint-disable-line no-await-in-loop
    expect(await line(fp)).toMatchObject({ accounts24h: 3, burst24h: 3, toTreat: true });
    expect((await line(fp)).spread0712).toBeUndefined();
    expect((await summary()).toTreat).toBe(1);
  });
  test('2 comptes ensemble + 1 autre des heures plus tard → pas à traiter ; 9 comptes étalés non plus ; le 10e → à traiter', async () => {
    let fp;
    const phone = async (ago) => { const id = oid(); fp = await put(BOOK, id, ago); await put(CONV, id, ago); };
    await phone(600); await phone(595); await phone(100);
    expect(await line(fp)).toMatchObject({ accounts24h: 3, burst24h: 2, toTreat: false, spread0712: true });
    for (let i = 0; i < 6; i += 1) await phone(1300 - i * 120); // eslint-disable-line no-await-in-loop
    expect(await line(fp)).toMatchObject({ accounts24h: 9, toTreat: false, spread0712: true });
    await phone(20);
    const r = await line(fp);
    expect(r).toMatchObject({ accounts24h: 10, toTreat: true });
    expect(r.spread0712).toBeUndefined();
  });
  test('heure du TÉLÉPHONE : 3 comptes coupés dans les mêmes 10 min mais reçus à des heures différentes → à traiter', async () => {
    let fp;
    for (const [ago, late] of [[600, 5], [596, 240], [592, 560]]) fp = await put(BOOK, oid(), ago, late); // eslint-disable-line no-await-in-loop
    expect(await line(fp)).toMatchObject({ accounts24h: 3, burst24h: 3, toTreat: true });
    expect(svc.maxBurst0712((await AppLog655.find({ fp }).lean()).map((o) => ({ who: o.who, createdAt: o.createdAt })))).toBe(1); // à l'heure de réception : « étalé »
  });
  test('… et l’inverse : coupés à des heures différentes, journaux reçus ensemble → pas à traiter', async () => {
    let fp;
    for (const ago of [600, 400, 200]) { const id = oid(); fp = await put(BOOK, id, ago, ago - 2); await put(CONV, id, ago, ago - 2); } // eslint-disable-line no-await-in-loop
    expect(await line(fp)).toMatchObject({ accounts24h: 3, burst24h: 1, toTreat: false, spread0712: true });
  });
  test('route lente : 3 comptes étalés qui attendent CETTE route seule (le reste répond) → à traiter ; « pas d’internet » seul → non', async () => {
    let fp;
    for (const ago of [600, 400, 200]) fp = await put(BOOK, oid(), ago); // eslint-disable-line no-await-in-loop
    expect(await line(fp)).toMatchObject({ accounts24h: 3, burst24h: 1, alone24h: 3, toTreat: true });
    const OFF = { ...BOOK, platform: 'android', message: 'NetworkUnreachableException(No internet connection)', detail: 'NO_NETWORK | NetworkUnreachableException' };
    let fp2;
    for (const ago of [610, 410, 210]) fp2 = await put(OFF, oid(), ago); // eslint-disable-line no-await-in-loop
    expect(fp2).not.toBe(fp);
    expect(await line(fp2)).toMatchObject({ accounts24h: 3, burst24h: 1, alone24h: 0, toTreat: false, spread0712: true });
  });
  test('panne courte du serveur : 3 comptes sans réponse dans le même quart d’heure sur 3 lignes différentes → UNE ligne à traiter ; « traité » ne désigne pas la suivante', async () => {
    const a = await put({ ...BOOK, build: 655 }, oid(), 300);
    await put({ ...CONV, platform: 'android', build: 656 }, oid(), 296);
    await put({ code: 'NO_NETWORK', screen: 'accueil_proprietaire', route: '/pets', status: null, message: 'GET /pets → NO_NETWORK', role: 'owner' }, oid(), 291, 0, 'owner');
    // un fichier de la PawMap (photo, fond de carte tiers) ne compte pas comme « serveur »
    await put({ code: 'LOAD_FAILED', screen: 'pawmap', route: undefined, status: null, message: 'TimeoutException after 0:00:08' }, oid(), 293);
    let l = (await admin('?days=7')).body;
    expect(l.networkBurst24h).toMatchObject({ accounts: 3, need: 3, minutes: 15 });
    const tt = l.items.filter((r) => r.toTreat);
    expect(tt).toHaveLength(1);
    expect(tt[0].kind).toBe('network');
    expect(tt[0].together0712).toMatchObject({ accounts: 3 });
    expect(l.toTreat).toBe(1);
    let s = await summary();
    expect(s.toTreat).toBe(1);
    expect(s.top[0].fingerprint).toBe(tt[0].fingerprint);
    expect((await request(app).post(`/api/v1/admin/app-log-655/${tt[0].fingerprint}/ack`).set('Authorization', ADMIN).send({ note: 'vu' })).status).toBe(200);
    l = (await admin('?days=7')).body;
    expect(l.items.filter((r) => r.toTreat)).toHaveLength(0);
    expect(l.toTreat).toBe(0);
    expect(a).toBeTruthy();
    // 2 comptes seulement, ou 3 comptes sur 40 minutes : rien
    await AppLog655.deleteMany({}); await AppLogFp655.deleteMany({});
    await put(BOOK, oid(), 300); await put({ ...CONV, platform: 'android' }, oid(), 290); await put({ ...CONV, build: 656 }, oid(), 260);
    s = await summary();
    expect(s).toMatchObject({ toTreat: 0, networkBurst24h: { accounts: 2 } });
  });
  test('une même personne sur ses 3 profils ne fait pas 3 comptes « ensemble »', async () => {
    const [o, si, w] = [oid(), oid(), oid()];
    const mail = 'meme.personne@exemple.test';
    await require('../src/models/Owner').collection.insertOne({ _id: o, email: mail });
    await require('../src/models/Sitter').collection.insertOne({ _id: si, email: mail });
    await require('../src/models/Walker').collection.insertOne({ _id: w, email: mail });
    try {
      let fp;
      fp = await put(BOOK, o, 60, 0, 'owner'); await put(BOOK, si, 55, 0, 'sitter'); fp = await put(BOOK, w, 50, 0, 'walker');
      const r = await line(fp);
      expect(r).toMatchObject({ accounts24h: 3, burst24h: 1, toTreat: false, spread0712: true });
      expect((await summary()).networkBurst24h.accounts).toBe(1);
    } finally {
      await require('../src/models/Owner').collection.deleteOne({ _id: o });
      await require('../src/models/Sitter').collection.deleteOne({ _id: si });
      await require('../src/models/Walker').collection.deleteOne({ _id: w });
    }
  });
  test('téléphone sans compte (d:…) compté ; route d’argent sans réponse = défaut dès 1 compte, jamais déclassé ; lecture en échec → reste à traiter', async () => {
    const now = Date.now();
    let fp;
    for (const [i, ago] of [[0, 30], [1, 25], [2, 21]]) {
      const e = svc.cleanEvent(ev({ ...BOOK, at: new Date(now - ago * MIN).toISOString() }), new Date(now));
      fp = svc.fingerprintOf(e);
      await AppLog655.create({ ...e, fp, who: `d:${'abcdef012345678'}${i}`, userId: '', userRole: '', createdAt: new Date(now - ago * MIN) }); // eslint-disable-line no-await-in-loop
    }
    await AppLogFp655.create({ fp, firstSeenAt: new Date(now - 3 * 86400000) });
    expect(await line(fp)).toMatchObject({ accounts24h: 3, burst24h: 3, toTreat: true });
    const pay = await put({ code: 'TIMEOUT', screen: 'paiement', route: '/bookings/:id/create-payment-intent', status: null, message: 'POST → TIMEOUT' }, oid(), 500);
    await AppLogFp655.updateOne({ fp: pay }, { $set: { firstSeenAt: new Date() } });
    const p = await line(pay);
    expect(p).toMatchObject({ kind: 'bug', toTreat: true });
    expect(p.spread0712).toBeUndefined();
    // lecture des occurrences en échec : la ligne étalée RESTE à traiter
    await AppLog655.deleteMany({}); await AppLogFp655.deleteMany({});
    for (const ago of [600, 400, 200]) { const id = oid(); fp = await put(BOOK, id, ago); await put(CONV, id, ago); } // eslint-disable-line no-await-in-loop
    expect(await line(fp)).toMatchObject({ toTreat: false, spread0712: true });
    const spy = jest.spyOn(AppLog655, 'find').mockImplementationOnce(() => { throw new Error('lecture impossible'); });
    try { expect(await line(fp)).toMatchObject({ accounts24h: 3, toTreat: true }); } finally { spy.mockRestore(); }
  });
  // ZOE 0712c — bout en bout : bandeau d'erreur (ERROR_SHOWN sans route) pendant une coupure complète du téléphone.
  describe('0712c — bandeau affiché pendant une coupure du téléphone', () => {
    // 18/12 — horloge `Date` seule fixée à midi (heure de Paris) de la VEILLE : les événements datés de 10 à 300 min
    // plus tôt restent dans la même journée de Paris. Avant, entre minuit et 0 h 40 (Paris) ils tombaient la veille,
    // « nouvelle aujourd'hui » devenait faux et le test échouait selon l'heure. Midi de la veille (jamais dans le
    // futur) : le jeton admin, signé à l'heure réelle, reste valable. Mongo et les minuteries restent réels.
    const DATE_ONLY = { doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask', 'hrtime', 'performance'] };
    beforeEach(() => {
      const parisDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(Date.now() - 86400000));
      jest.useFakeTimers(DATE_ONLY);
      jest.setSystemTime(new Date(`${parisDay}T11:00:00Z`)); // 12 h (hiver) ou 13 h (été) à Paris
    });
    afterEach(() => { jest.useRealTimers(); });
    const SHOWN = { code: 'ERROR_SHOWN', screen: 'published649', route: undefined, status: null, message: 'texte / texte', detail: '', role: 'owner' };
    const cut = (route) => ({ code: 'TIMEOUT', screen: 'published649', route, status: null, message: `GET ${route} → TIMEOUT`, detail: '', role: 'owner' });
    // « nouvelle aujourd'hui » : première réception = la plus ancienne occurrence de la ligne (comme le fait l'écriture réelle)
    const fresh = async (fp) => {
      const o = await AppLog655.find({ fp }).sort({ createdAt: 1 }).limit(1).lean();
      await AppLogFp655.updateOne({ fp }, { $set: { firstSeenAt: o[0].createdAt } });
    };
    const offline = async (id, ago, late = 0) => {
      const fp = await put(SHOWN, id, ago, late, 'owner');
      for (const r of ['/posts', '/friends', '/bookings/my']) await put(cut(r), id, ago, late, 'owner'); // eslint-disable-line no-await-in-loop
      return fp;
    };
    test('bandeau + 3 routes coupées = pas à traiter ; bandeau seul = à traiter ; 2 routes = à traiter', async () => {
      const id = oid();
      // reçu 22 minutes après (le téléphone envoie son journal au retour de la connexion) : jugé à l'heure du téléphone
      const fp = await offline(id, 30, 22); await fresh(fp);
      let r = await line(fp);
      expect(r).toMatchObject({ newToday: true, accounts24h: 1, toTreat: false, kind: 'network', offline0712: true });
      let s = await summary();
      expect(s.toTreat).toBe(0);
      expect(s.networkAccounts24h).toBe(1);
      expect(s.networkBurst24h).toBeNull(); // 1 seul téléphone coupé : la lecture « ensemble » n'est pas lancée (comme avant)
      // même verdict sur 1 jour et avec un filtre d'écran ou de build (le reste du téléphone est lu sans le filtre)
      expect(await line(fp, '?days=1')).toMatchObject({ toTreat: false, offline0712: true });
      expect(await line(fp, '?days=7&screen=published649&build=655&platform=ios')).toMatchObject({ toTreat: false, offline0712: true });
      // lecture en échec : la ligne RESTE à traiter
      const spy = jest.spyOn(AppLog655, 'find').mockImplementation(() => { throw new Error('lecture impossible'); });
      try { expect(await line(fp)).toMatchObject({ toTreat: true, kind: 'bug' }); } finally { spy.mockRestore(); }
      // bandeau seul
      await AppLog655.deleteMany({}); await AppLogFp655.deleteMany({});
      const solo = await put(SHOWN, oid(), 30, 0, 'owner'); await fresh(solo);
      r = await line(solo);
      expect(r).toMatchObject({ toTreat: true, kind: 'bug' });
      expect(r.offline0712).toBeUndefined();
      expect((await summary()).toTreat).toBe(1);
      // 2 routes coupées seulement, puis une 3e mais 20 minutes plus tard
      const id2 = oid();
      await AppLog655.deleteMany({}); await AppLogFp655.deleteMany({});
      const two = await put(SHOWN, id2, 30, 0, 'owner'); await fresh(two);
      await put(cut('/posts'), id2, 30, 0, 'owner'); await put(cut('/friends'), id2, 30, 0, 'owner'); await put(cut('/bookings/my'), id2, 10, 0, 'owner');
      expect(await line(two)).toMatchObject({ toTreat: true, kind: 'bug' });
      // les 3 routes coupées sont celles d'un AUTRE téléphone
      await AppLog655.deleteMany({}); await AppLogFp655.deleteMany({});
      const other = await put(SHOWN, oid(), 30, 0, 'owner'); await fresh(other);
      const id3 = oid();
      for (const x of ['/posts', '/friends', '/bookings/my']) await put(cut(x), id3, 30, 0, 'owner'); // eslint-disable-line no-await-in-loop
      expect(await line(other)).toMatchObject({ toTreat: true, kind: 'bug' });
    });
    test('3 comptes = à traiter ; le serveur a répondu (500) dans les 5 minutes = à traiter ; écran d’argent = à traiter ; « Traité » respecté', async () => {
      let fp;
      for (const ago of [300, 200, 100]) fp = await offline(oid(), ago); // eslint-disable-line no-await-in-loop
      await fresh(fp);
      let r = await line(fp);
      expect(r).toMatchObject({ accounts24h: 3, toTreat: true, kind: 'bug' });
      expect(r.offline0712).toBeUndefined();
      // une occurrence sur deux hors coupure → à traiter
      await AppLog655.deleteMany({}); await AppLogFp655.deleteMany({});
      const id = oid();
      fp = await offline(id, 40); await put(SHOWN, id, 20, 0, 'owner'); await fresh(fp);
      expect(await line(fp)).toMatchObject({ count: 2, toTreat: true, kind: 'bug' });
      // le serveur répondait (erreur 500) pendant la « coupure » : ce n'est pas le téléphone
      await AppLog655.deleteMany({}); await AppLogFp655.deleteMany({});
      const id2 = oid();
      fp = await offline(id2, 60); await fresh(fp);
      await put({ code: 'API_500', screen: 'published649', route: '/posts/requests', status: 500, message: 'GET /posts/requests → 500', detail: '', role: 'owner' }, id2, 61, 0, 'owner');
      expect(await line(fp)).toMatchObject({ toTreat: true, kind: 'bug' });
      // écran d'argent : jamais excusé
      await AppLog655.deleteMany({}); await AppLogFp655.deleteMany({});
      const id3 = oid();
      const pay = await put({ ...SHOWN, screen: 'paiement_checkout' }, id3, 60, 0, 'owner'); await fresh(pay);
      for (const x of ['/posts', '/friends', '/bookings/my']) await put(cut(x), id3, 60, 0, 'owner'); // eslint-disable-line no-await-in-loop
      expect(await line(pay)).toMatchObject({ toTreat: true, kind: 'bug' });
      // route d'argent sans réponse : ne compte pas parmi les « routes coupées »
      await AppLog655.deleteMany({}); await AppLogFp655.deleteMany({});
      const id4 = oid();
      fp = await put(SHOWN, id4, 60, 0, 'owner'); await fresh(fp);
      await put(cut('/posts'), id4, 60, 0, 'owner'); await put(cut('/friends'), id4, 60, 0, 'owner'); await put(cut('/bookings/:id/create-payment-intent'), id4, 60, 0, 'owner');
      expect(await line(fp)).toMatchObject({ toTreat: true, kind: 'bug' });
    });
    test('excusée hier, bandeau HORS coupure aujourd’hui → à traiter (sinon la ligne, plus « nouvelle », ne sonnerait jamais)', async () => {
      const id = oid();
      const fp = await offline(id, 26 * 60); // hier : coupure complète
      await AppLogFp655.updateOne({ fp }, { $set: { firstSeenAt: new Date(Date.now() - 26 * 3600000) } });
      let r = await line(fp);
      expect(r).toMatchObject({ newToday: false, toTreat: false });
      // aujourd'hui (il y a 1 minute, donc après minuit à Paris sauf dans la 1re minute du jour) : le même écran affiche une erreur, connexion bonne
      const now = new Date();
      const justAfterMidnight = now.getTime() - svc.parisDayStart(now).getTime() < 2 * MIN;
      await put(SHOWN, oid(), 1, 0, 'owner');
      r = await line(fp);
      if (!justAfterMidnight) {
        expect(r).toMatchObject({ newToday: false, count: 2, toTreat: true, kind: 'bug', afterOffline0712: true });
        expect((await summary()).toTreat).toBe(1);
        // « Traité » : plus à traiter
        expect((await request(app).post(`/api/v1/admin/app-log-655/${fp}/ack`).set('Authorization', ADMIN).send({ note: 'vu' })).status).toBe(200);
        expect(await line(fp)).toMatchObject({ toTreat: false });
      }
      // ligne ancienne dont TOUTES les occurrences sont hors coupure : inchangée (règle d'avant : nouvelle ou 3 comptes)
      await AppLog655.deleteMany({}); await AppLogFp655.deleteMany({});
      const old = await put(SHOWN, oid(), 26 * 60, 0, 'owner'); await put(SHOWN, oid(), 1, 0, 'owner');
      await AppLogFp655.updateOne({ fp: old }, { $set: { firstSeenAt: new Date(Date.now() - 26 * 3600000) } });
      r = await line(old);
      expect(r).toMatchObject({ toTreat: false, kind: 'bug' });
      expect(r.afterOffline0712).toBeUndefined();
    });
    test('lectures ciblées : par index, jamais de parcours complet', async () => {
      const id = oid();
      const fp = await offline(id, 30);
      const ex1 = JSON.stringify(await AppLog655.find({ fp: { $in: [fp] }, createdAt: { $gte: new Date(Date.now() - 7 * 86400000) } }).select('fp who at createdAt').explain());
      const ex2 = JSON.stringify(await AppLog655.find({ who: { $in: [`u:${id}`] }, createdAt: { $gte: new Date(Date.now() - 3600000) } }).select('who at createdAt code').explain());
      for (const ex of [ex1, ex2]) { expect(ex).toContain('IXSCAN'); expect(ex).not.toContain('COLLSCAN'); }
    });
  });
  test('fonctions pures : heure retenue, seuil relevé avec le trafic, lecture par index', async () => {
    const { occTime0712, networkVerdict0712 } = svc;
    const c = Date.UTC(2026, 11, 7, 12, 0);
    expect(occTime0712({ at: new Date(c - 3600000), createdAt: new Date(c) })).toBe(c - 3600000);
    expect(occTime0712({ at: new Date(c + 3600000), createdAt: new Date(c) })).toBe(c); // horloge du téléphone en avance : réception
    expect(occTime0712({ at: new Date(c - 9 * 86400000), createdAt: new Date(c) })).toBe(c);
    expect(occTime0712({ at: null, createdAt: new Date(c) })).toBe(c);
    expect(Number.isNaN(occTime0712({}))).toBe(true);
    // 16 comptes coupés dans la journée : il en faut 4 dans le même quart d'heure, 3 ne suffisent plus
    const doc = (who, min, route = '/posts') => ({ fp: `f${route}`, who, at: new Date(c - min * MIN), createdAt: new Date(c - min * MIN), code: 'TIMEOUT', screen: 'accueil', route, message: 'x' });
    const spread = Array.from({ length: 13 }, (_, i) => doc(`s${i}`, 1400 - i * 100, `/r${i}`));
    let v = networkVerdict0712(spread.concat([doc('a', 10), doc('b', 8), doc('c', 5)]));
    expect(v.together).toMatchObject({ accounts: 3, need: 4, hit: false });
    v = networkVerdict0712(spread.concat([doc('a', 10), doc('b', 8), doc('c', 5), doc('d', 2)]));
    expect(v.together).toMatchObject({ accounts: 4, need: 5, hit: false });
    v = networkVerdict0712([doc('a', 10), doc('b', 8), doc('c', 5)]);
    expect(v.together).toMatchObject({ accounts: 3, need: 3, hit: true });
    expect(networkVerdict0712(null).together.accounts).toBe(0);
    await send({ events: [ev()] }, tok(O1, 'owner'));
    const ex = JSON.stringify(await AppLog655.find({ createdAt: { $gte: new Date(Date.now() - 86400000) }, code: { $in: ['NO_NETWORK', 'TIMEOUT', 'LOAD_FAILED'] } }).select('fp who at createdAt').explain());
    expect(ex).toContain('IXSCAN');
    expect(ex).not.toContain('COLLSCAN');
  });
});

describe('appLog655 — nature des erreurs (06/12)', () => {
  test('0712c — offlineBanner0712 : bandeau affiché pendant une coupure complète', () => {
    const { offlineBanner0712 } = require('../src/services/appLog655');
    const at = (m, sec = 0) => new Date(Date.UTC(2026, 11, 7, 8, m, sec));
    const net = (who, route, m) => ({ who, code: 'TIMEOUT', route, at: at(m), createdAt: at(m) });
    const shown = [{ who: 'a', code: 'ERROR_SHOWN', at: at(24), createdAt: at(24) }];
    expect(offlineBanner0712(shown, [net('a', '/posts', 24), net('a', '/friends', 24), net('a', '/bookings/my', 25)])).toBe(true);
    expect(offlineBanner0712(shown, [net('a', '/posts', 24), net('a', '/friends', 24)])).toBe(false); // 2 routes seulement
    expect(offlineBanner0712(shown, [net('a', '/posts', 24), net('a', '/posts', 24), net('a', '/posts', 25)])).toBe(false); // la même route
    expect(offlineBanner0712(shown, [net('b', '/posts', 24), net('b', '/friends', 24), net('b', '/x', 24)])).toBe(false); // un autre téléphone
    expect(offlineBanner0712(shown, [net('a', '/posts', 40), net('a', '/friends', 40), net('a', '/x', 40)])).toBe(false); // 16 min plus tard
    const two = shown.concat([{ who: 'a', code: 'ERROR_SHOWN', at: at(50), createdAt: at(50) }]);
    expect(offlineBanner0712(two, [net('a', '/posts', 24), net('a', '/friends', 24), net('a', '/x', 24)])).toBe(false); // une occurrence hors coupure
    expect(offlineBanner0712([], [])).toBe(false);
    expect(offlineBanner0712([{ who: '', at: at(24) }], [])).toBe(false);
  });
  test('0712b — maxBurst0712 : comptes distincts dans la même demi-heure', () => {
    const { maxBurst0712 } = require('../src/services/appLog655');
    const at = (h, m) => new Date(Date.UTC(2026, 11, 7, h, m));
    expect(maxBurst0712([])).toBe(0);
    expect(maxBurst0712([{ who: 'a', createdAt: at(1, 0) }, { who: 'b', createdAt: at(7, 17) }, { who: 'c', createdAt: at(7, 51) }])).toBe(1);
    expect(maxBurst0712([{ who: 'a', createdAt: at(7, 0) }, { who: 'b', createdAt: at(7, 10) }, { who: 'c', createdAt: at(7, 29) }])).toBe(3);
    expect(maxBurst0712([{ who: 'a', createdAt: at(7, 0) }, { who: 'a', createdAt: at(7, 5) }, { who: 'a', createdAt: at(7, 9) }])).toBe(1);
    expect(maxBurst0712([{ who: 'a', createdAt: at(7, 0) }, { who: 'b', createdAt: at(7, 20) }, { who: 'c', createdAt: at(7, 45) }])).toBe(2);
    expect(maxBurst0712([{ who: '', createdAt: at(7, 0) }, { who: 'b', createdAt: 'x' }])).toBe(0);
  });
  const { kindOf0612 } = require('../src/services/appLog655');
  test('connexion du téléphone', () => {
    expect(kindOf0612({ code: 'NO_NETWORK', route: '/bookings/my' })).toBe('network');
    expect(kindOf0612({ code: 'TIMEOUT', route: '/posts' })).toBe('network');
    expect(kindOf0612({ code: 'LOAD_FAILED', message: 'TimeoutException' })).toBe('network');
    expect(kindOf0612({ code: 'LOAD_FAILED', message: 'NetworkUnreachableException(No internet connection)' })).toBe('network');
  });
  test('étape normale : nouveau compte Google', () => {
    expect(kindOf0612({ code: 'API_400', route: '/auth/google', message: 'POST /auth/google → 400 (ROLE_REQUIRED)' })).toBe('expected');
    expect(kindOf0612({ code: 'API_400', route: '/auth/google', message: 'POST /auth/google → 400 (AUTRE)' })).toBe('bug');
  });
  test('le reste est un défaut', () => {
    expect(kindOf0612({ code: 'API_500', route: '/pets/create-pet-profile', message: 'POST … → 500' })).toBe('bug');
    expect(kindOf0612({ code: 'LOAD_FAILED', message: 'ApiException(-) jeton manquant' })).toBe('bug');
    expect(kindOf0612({ code: 'ERROR_SHOWN', message: 'texte / texte' })).toBe('bug');
    // 0612b — cas connus qui revenaient « à traiter » toutes les heures
    expect(kindOf0612({ code: 'LOAD_FAILED', screen: 'notifications', message: 'ApiException(-) jeton manquant' })).toBe('expected');
    expect(kindOf0612({ code: 'LOAD_FAILED', screen: 'reservations', message: 'ApiException(-) jeton manquant' })).toBe('bug');
    expect(kindOf0612({ code: 'API_400', route: '/applications', message: 'POST /applications → 400 (VISIT_RATE_REQUIRED)' })).toBe('expected');
    expect(kindOf0612({ code: 'API_400', route: '/applications', message: 'POST /applications → 400 (OWN_POST)' })).toBe('bug');
    expect(kindOf0612({ code: 'ERROR_SHOWN', screen: 'connexion', message: 'login_failed_title / signup_failed_generic_message' })).toBe('user');
    expect(kindOf0612({ code: 'ERROR_SHOWN', screen: 'edit_pet', message: 'login_failed_title / x' })).toBe('bug');
    // 0712 — refus connus (liste fermée) ; un refus inconnu reste un défaut
    expect(kindOf0612({ code: 'API_429', route: '/auth/email-first/send', message: 'POST /auth/email-first/send → 429 (RESEND_TOO_SOON)' })).toBe('expected');
    expect(kindOf0612({ code: 'API_429', route: '/auth/email-first/send', message: 'POST … → 429 (TOO_MANY)' })).toBe('expected');
    expect(kindOf0612({ code: 'API_400', route: '/applications', message: 'POST /applications → 400 (NO_RATE)' })).toBe('expected');
    expect(kindOf0612({ code: 'API_400', route: '/applications', message: 'POST /applications → 400' })).toBe('bug');
    expect(kindOf0612({ code: 'API_500', route: '/x', message: 'POST /x → 500 (NO_RATE)' })).toBe('bug');
    // ZOE 0712 — même code, autre route = autre chose : un propriétaire refusé à la PUBLICATION reste un défaut
    expect(kindOf0612({ code: 'API_429', route: '/ad-leads/site', message: 'POST /ad-leads/site → 429 (TOO_MANY)' })).toBe('bug');
    expect(kindOf0612({ code: 'API_429', route: '/auth/email-first/social', message: 'POST /auth/email-first/social → 429 (TOO_MANY)' })).toBe('expected');
    expect(kindOf0612({ code: 'API_429', route: '/auth/email-first/check', message: 'POST /auth/email-first/check → 429 (TOO_MANY_TRIES)' })).toBe('bug');
    expect(kindOf0612({ code: 'API_400', route: '/uploads', message: 'POST /uploads → 400 (TOO_MANY_FILES)' })).toBe('bug');
    expect(kindOf0612({ code: 'API_400', route: '/pricing/quote', message: 'POST /pricing/quote → 400 (NO_RATE)' })).toBe('bug');
    expect(kindOf0612({ code: 'API_400', route: '/x', message: 'POST /x → 400 (RESEND_TOO_SOON)' })).toBe('bug');
    expect(kindOf0612({ code: 'API_429', route: '/users/me/email/resend', message: 'POST … → 429 (RESEND_TOO_SOON)' })).toBe('expected');
    // ZOE 0712 — seuil « connexion » : 10 seulement pour un fichier de la PawMap (sans route) ; ailleurs 3
    const { networkThreshold0712 } = require('../src/services/appLog655');
    expect(networkThreshold0712({ code: 'LOAD_FAILED', screen: 'pawmap', route: '', message: 'TimeoutException after 0:00:08' })).toBe(10);
    expect(networkThreshold0712({ code: 'LOAD_FAILED', screen: 'pawmap', route: '/posts/requests/nearby' })).toBe(3);
    expect(networkThreshold0712({ code: 'LOAD_FAILED', screen: 'dates620', route: '' })).toBe(3); // api.get().timeout(8 s) : c'est le serveur
    expect(networkThreshold0712({ code: 'LOAD_FAILED', screen: 'paiement', route: '' })).toBe(3);
    expect(networkThreshold0712({ code: 'TIMEOUT', screen: 'pawmap', route: '' })).toBe(3);
    expect(networkThreshold0712({ code: 'NO_NETWORK', screen: 'accueil', route: '/posts' })).toBe(3);
    expect(kindOf0612({ code: 'API_403', route: '/users/fcm-token', message: 'DELETE /users/fcm-token → 403 (FORBIDDEN_NOT_SELF)' })).toBe('bug');
  });
  test('ZOE — pas de réponse sur une route d\'argent : reste un défaut', () => {
    expect(kindOf0612({ code: 'TIMEOUT', route: '/bookings/:id/create-payment-intent' })).toBe('bug');
    expect(kindOf0612({ code: 'TIMEOUT', route: '/stripe-connect/onboarding' })).toBe('bug');
    expect(kindOf0612({ code: 'NO_NETWORK', route: '/bookings/:id/create-payment-intent' })).toBe('network');
  });
  test('coupe-circuit', () => {
    process.env.APP_LOG_KIND_0612 = 'off';
    expect(kindOf0612({ code: 'NO_NETWORK' })).toBe('bug');
    delete process.env.APP_LOG_KIND_0612;
  });
});
