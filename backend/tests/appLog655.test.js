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

describe('appLog655 — nature des erreurs (06/12)', () => {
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
