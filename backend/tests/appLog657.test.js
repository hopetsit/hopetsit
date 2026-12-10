process.env.APPLOG_MINOR_1012 = 'off'; // 10/12 (BOB) : ce fichier teste les règles d'avant (règle 1012 testée dans minorErrors1012.test.js)
// 657 (07/12/2026) — journal de l'app : clés de texte non masquées, une ligne par MESSAGE pour les bandeaux
// d'erreur (ERROR_SHOWN), champ facultatif `cause`. Vraie base Mongo en mémoire pour l'écriture et la lecture admin.
process.env.NODE_ENV = 'test';

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const log = require('../src/services/appLog655');

// 0812 — ces tests vérifient les règles d'avant le filtre « seulement le grave » (testé à part dans
// appLogMajor0812.test.js) : il est coupé ici, puis remis.
let __major0812;
beforeAll(() => { __major0812 = process.env.APP_LOG_MAJOR_0812; process.env.APP_LOG_MAJOR_0812 = 'off'; });
afterAll(() => { if (__major0812 === undefined) delete process.env.APP_LOG_MAJOR_0812; else process.env.APP_LOG_MAJOR_0812 = __major0812; });

let mongo; let AppLog655; let AppLogFp655;
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  ({ AppLog655, AppLogFp655 } = require('../src/models/AppLog655'));
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => { log.resetLimits(); await AppLog655.deleteMany({}); await AppLogFp655.deleteMany({}); delete process.env.APP_LOG_TEXT_KEYS_657; delete process.env.APP_LOG_FP_MESSAGE_657; });

const ev = (over = {}) => ({ level: 'error', platform: 'ios', code: 'ERROR_SHOWN', screen: 'connexion', build: 657, ...over });
const U = (n) => ({ id: String(n).padStart(24, 'a'), role: 'owner' });
const send = (events, user, ip = '203.0.113.9', now) => log.ingest({ body: JSON.stringify({ events }), ip, user }, now ? { now } : {});

describe('4a — clés de texte longues : plus prises pour des jetons', () => {
  test.each([
    'auth_apple_signin_failed_generic',
    'signup_failed_generic_message_with_many_words',
    'pawmap_member_request_already_sent_pending',
    'error_code_401_on_apple_signin_step_2x',
  ])('« %s » reste lisible', (k) => {
    expect(k.length).toBeGreaterThanOrEqual(32);
    expect(log.scrub(`${k} / ${k}`, 300)).toBe(`${k} / ${k}`);
    expect(log.isTextKey657(k)).toBe(true);
  });
  test.each([
    ['majuscules et chiffres mêlés', 'aB3dE5gH7jK9mN1pQ3sT5vW7yZ9bD1fH3'],
    ['clé Stripe', 'sk_' + 'live_4eC39HqLyjWDarjtT1zdp7dcAbCdEfGh'],
    ['clé en minuscules à long segment', 'pk_live_abcdefghijklmnopqrstuvwxyzabcdef'],
    ['haché hexadécimal', 'a3f5c9e1b7d2a3f5c9e1b7d2a3f5c9e1b7d2a3f5'],
    ['hexadécimal coupé par des tirets bas', 'a3f5c9e1_b7d2a3f5_c9e1b7d2_a3f5c9e1'],
    ['base64 url', 'dGhpcyBpcyBhIHNlY3JldCB0b2tlbiB2YWx1ZSE_-x'],
    ['mot avec tiret', 'refresh-token_abcdefghijklmnopqrstuvwxyz'],
    ['identifiant à tirets, sans tiret bas', 'session-abcdef-ghijkl-mnopqr-stuvwx-yzabcd'],
    ['identifiant UUID avec préfixe', 'device_3f2b8c1e-9a4d-4e7b-8c21-5d6f7a8b9c0d'],
    ['tout en minuscules sans tiret bas', 'abcdefghijklmnopqrstuvwxyzabcdefghij'],
    ['beaucoup de chiffres', 'user_12345_session_67890_abcdefghij'],
  ])('un vrai secret reste masqué : %s', (_, tok) => {
    expect(tok.length).toBeGreaterThanOrEqual(32);
    const out = log.scrub(`erreur ${tok} fin`, 300);
    expect(out).not.toContain(tok);
    expect(out).toMatch(/\[jeton\]|\[numéro\]|\[tél\]/);
  });
  test('JWT et « Bearer » : toujours masqués', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJpZCI6IjEyMyJ9.abcdefghijklmnopqrstuv';
    expect(log.scrub(`x ${jwt}`, 300)).toBe('x [jeton]');
    expect(log.scrub('Authorization: Bearer abcdef_ghijkl_mnopqr_stuvwx_yzabcd_efgh', 300)).not.toMatch(/abcdef_ghijkl/);
  });
  test('coupe-circuit APP_LOG_TEXT_KEYS_657=off : comportement de la 656', () => {
    process.env.APP_LOG_TEXT_KEYS_657 = 'off';
    expect(log.scrub('auth_apple_signin_failed_generic', 300)).toBe('[jeton]');
  });
  test('la clé reste lisible dans le message écrit en base', async () => {
    await send([ev({ message: 'auth_apple_signin_failed_title / auth_apple_signin_failed_generic' })], U(1));
    const d = await AppLog655.findOne({}).lean();
    expect(d.message).toBe('auth_apple_signin_failed_title / auth_apple_signin_failed_generic');
  });
});

describe('4b — une ligne par MESSAGE pour ERROR_SHOWN', () => {
  const base = { code: 'ERROR_SHOWN', screen: 'home', route: '', status: null, build: 657, platform: 'ios' };
  test('deux messages du même écran → deux empreintes ; le même message → la même', () => {
    const a = log.fingerprintOf({ ...base, message: 'common_error / posts_load_failed' });
    const b = log.fingerprintOf({ ...base, message: 'common_error / bookings_load_failed' });
    const a2 = log.fingerprintOf({ ...base, message: 'common_error / posts_load_failed' });
    expect(a).not.toBe(b);
    expect(a).toBe(a2);
  });
  test('seules les clés de texte comptent : le texte libre autour ne change pas la ligne', () => {
    const a = log.fingerprintOf({ ...base, message: 'common_error / posts_load_failed (essai 1)' });
    const b = log.fingerprintOf({ ...base, message: 'common_error / posts_load_failed (essai 2, plus tard)' });
    expect(a).toBe(b);
    expect(log.messageKey657('common_error / posts_load_failed (essai 2)')).toBe('common_error+posts_load_failed');
  });
  test('message sans clé de texte, ou autre code : empreinte d’avant (anciennes lignes lisibles)', () => {
    const crypto = require('crypto');
    const old = (e) => crypto.createHash('sha1').update([e.code, e.screen, e.route, e.status == null ? '' : e.status, e.build == null ? '' : e.build, e.platform].join('|')).digest('hex').slice(0, 16);
    expect(log.fingerprintOf({ ...base, message: 'texte / texte' })).toBe(old(base));
    expect(log.fingerprintOf({ ...base, message: '' })).toBe(old(base));
    const api = { ...base, code: 'API_500', route: '/bookings/my', status: 500, message: 'posts_load_failed' };
    expect(log.fingerprintOf(api)).toBe(old(api));
  });
  test('jamais de donnée personnelle dans la clé : e-mail, téléphone, identifiant et jeton n’y entrent pas', () => {
    const e = log.cleanEvent(ev({ message: 'login_failed_title / jean.dupont@example.com 0612345678 5f1d7f3e9b1c4a0012345678 user_name_jean_dupont_0612345678' }));
    const k = log.messageKey657(e.message);
    expect(k).toBe('login_failed_title');
    expect(e.message).not.toMatch(/jean\.dupont|0612345678|5f1d7f3e/);
  });
  test('coupe-circuit APP_LOG_FP_MESSAGE_657=off : une ligne par écran, comme en 656', () => {
    process.env.APP_LOG_FP_MESSAGE_657 = 'off';
    expect(log.fingerprintOf({ ...base, message: 'a_b / c_d' })).toBe(log.fingerprintOf({ ...base, message: 'e_f / g_h' }));
  });
  test('bout en bout : « Traité » sur un bandeau ne redevient pas « à traiter » quand un AUTRE bandeau du même écran apparaît', async () => {
    // 0812 — l'heure était écrite en dur (07/12 10:00) : le test cassait dès le lendemain (fenêtre de 24 h).
    const t0 = new Date(Date.now() - 10 * 60000);
    await send([ev({ screen: 'home', message: 'common_error / posts_load_failed' })], U(1), '203.0.113.1', t0);
    let list = await log.adminList({ days: 1 }, { now: new Date(t0.getTime() + 60000) });
    expect(list.items).toHaveLength(1);
    const first = list.items[0];
    expect(first.toTreat).toBe(true);
    await log.adminAck(first.fingerprint, { note: 'vu', by: 'test' });
    // Un autre bandeau, même écran, 10 minutes plus tard.
    await send([ev({ screen: 'home', message: 'common_error / bookings_load_failed' })], U(2), '203.0.113.2', new Date(Date.now() + 1000));
    list = await log.adminList({ days: 1 }, { now: new Date(Date.now() + 5000) });
    expect(list.items).toHaveLength(2);
    const a = list.items.find((r) => r.fingerprint === first.fingerprint);
    const b = list.items.find((r) => r.fingerprint !== first.fingerprint);
    expect(a.acked).toBe(true);
    expect(a.toTreat).toBe(false);
    expect(a.message).toMatch(/posts_load_failed/);
    expect(b.toTreat).toBe(true);
    expect(b.message).toMatch(/bookings_load_failed/);
    expect(list.toTreat).toBe(1);
    // La fiche de la ligne dit de quel message elle est faite.
    const occ = await log.adminOccurrences(b.fingerprint);
    expect(occ.meta.messageKey).toBe('common_error+bookings_load_failed');
  });
  test('règles existantes : erreur de saisie à la connexion toujours rangée « user », par message', async () => {
    const now = new Date();
    for (let i = 0; i < 3; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await send([ev({ message: 'login_failed_title / signup_failed_generic_message' })], U(10 + i), `203.0.113.${20 + i}`, now);
    }
    await send([ev({ message: 'auth_apple_signin_failed_title / auth_apple_signin_failed_generic', cause: 'apple_1001' })], U(20), '203.0.113.40', now);
    const list = await log.adminList({ days: 1 }, { now: new Date(now.getTime() + 1000) });
    expect(list.items).toHaveLength(2);
    const login = list.items.find((r) => /login_failed_title/.test(r.message));
    const apple = list.items.find((r) => /apple/.test(r.message));
    expect(login).toMatchObject({ kind: 'user', accounts24h: 3, toTreat: false });
    expect(apple).toMatchObject({ kind: 'bug', toTreat: true, cause: 'apple_1001' });
    expect(log.kindOf0612(login)).toBe('user');
    // Résumé (carte du tableau de bord) : la ligne à traiter d'abord, avec son message.
    const sum = await log.adminList({ days: 1, summary: 1 }, { now: new Date(now.getTime() + 1000) });
    expect(sum.toTreat).toBe(1);
    expect(sum.top[0].message).toMatch(/auth_apple_signin_failed_generic/);
  });
  test('bandeau pendant une coupure complète (offlineBanner0712) : jugé par message', () => {
    const at = (m) => new Date(Date.UTC(2026, 11, 7, 10, m));
    const net = ['/bookings/my', '/conversations/list', '/notifications'].map((route) => ({ who: 'u:a', code: 'TIMEOUT', route, at: at(1), createdAt: at(2) }));
    expect(log.offlineBanner0712([{ who: 'u:a', code: 'ERROR_SHOWN', at: at(1), createdAt: at(2) }], net)).toBe(true);
    expect(log.offlineBanner0712([{ who: 'u:a', code: 'ERROR_SHOWN', at: at(40), createdAt: at(41) }], net)).toBe(false);
  });
});

describe('4c — champ facultatif `cause`', () => {
  test('nettoyé, coupé à 80 caractères, absent si non envoyé', () => {
    expect(log.cleanEvent(ev({ cause: 'apple_1001' })).cause).toBe('apple_1001');
    expect(log.cleanEvent(ev({})).cause).toBeUndefined();
    expect(log.cleanEvent(ev({ cause: 42 })).cause).toBe('42');
    expect(log.cleanEvent(ev({ cause: { a: 1 } })).cause).toBeUndefined();
    const long = log.cleanEvent(ev({ cause: 'x'.repeat(31) + ' ' + 'mot '.repeat(60) })).cause;
    expect(long.length).toBeLessThanOrEqual(80);
    const dirty = log.cleanEvent(ev({ cause: 'server_401 jean@example.com 0612345678 <b>' })).cause;
    expect(dirty).not.toMatch(/jean@|0612345678|</);
    expect(dirty).toMatch(/^server_401/);
  });
  test('écrit en base seulement s’il est renseigné, et renvoyé dans le détail admin', async () => {
    await send([ev({ message: 'auth_apple_signin_failed_generic', cause: 'empty_token' }), ev({ screen: 'profil', message: 'profile_save_failed' })], U(3));
    const withCause = await AppLog655.findOne({ screen: 'connexion' }).lean();
    const without = await AppLog655.findOne({ screen: 'profil' }).lean();
    expect(withCause.cause).toBe('empty_token');
    expect('cause' in without).toBe(false);
    const occ = await log.adminOccurrences(withCause.fp);
    expect(occ.items[0].cause).toBe('empty_token');
    const occ2 = await log.adminOccurrences(without.fp);
    expect(occ2.items[0].cause).toBe('');
    // La cause ne change pas la ligne : deux causes du même message = une ligne.
    await send([ev({ message: 'auth_apple_signin_failed_generic', cause: 'server_500' })], U(4), '203.0.113.77');
    expect(await AppLog655.countDocuments({ fp: withCause.fp })).toBe(2);
  });
});

describe('complément de BOB (07/12) — SIGNIN_APPLE_FAILED / SIGNIN_GOOGLE_FAILED : une ligne par cause, rangée par famille', () => {
  const CAUSES = [
    // [cause, code, famille, genre, à traiter dès la première fois]
    ['apple_token_empty', 'SIGNIN_APPLE_FAILED', 'empty_token', 'bug', true],
    ['apple_auth_canceled', 'SIGNIN_APPLE_FAILED', 'cancel', 'expected', false],
    ['apple_auth_1001', 'SIGNIN_APPLE_FAILED', 'cancel', 'expected', false],
    ['apple_auth_unknown', 'SIGNIN_APPLE_FAILED', 'cancel', 'expected', false],
    ['apple_auth_1000', 'SIGNIN_APPLE_FAILED', 'cancel', 'expected', false],
    ['apple_auth_notHandled', 'SIGNIN_APPLE_FAILED', 'provider', 'bug', true],
    ['apple_auth_notInteractive', 'SIGNIN_APPLE_FAILED', 'provider', 'bug', true],
    ['apple_auth_failed', 'SIGNIN_APPLE_FAILED', 'provider', 'bug', true],
    ['apple_auth_invalidResponse', 'SIGNIN_APPLE_FAILED', 'provider', 'bug', true],
    ['apple_auth_1004', 'SIGNIN_APPLE_FAILED', 'provider', 'bug', true],
    ['firebase_invalid-credential', 'SIGNIN_APPLE_FAILED', 'provider', 'bug', true],
    ['firebase_account-exists-with-different-credential', 'SIGNIN_GOOGLE_FAILED', 'provider', 'bug', true],
    ['firebase_network-request-failed', 'SIGNIN_GOOGLE_FAILED', 'network', 'network', false],
    ['firebase_token_empty', 'SIGNIN_GOOGLE_FAILED', 'empty_token', 'bug', true],
    ['server_401', 'SIGNIN_APPLE_FAILED', 'server', 'bug', true],
    ['server_500', 'SIGNIN_GOOGLE_FAILED', 'server', 'bug', true],
    ['server_no_token', 'SIGNIN_GOOGLE_FAILED', 'server', 'bug', true],
    ['api_timeout', 'SIGNIN_APPLE_FAILED', 'network', 'network', false],
    ['api_no_network', 'SIGNIN_GOOGLE_FAILED', 'network', 'network', false],
    ['api_error', 'SIGNIN_APPLE_FAILED', 'app', 'bug', true],
    ['google_no_account', 'SIGNIN_GOOGLE_FAILED', 'cancel', 'expected', false],
    ['google_token_empty', 'SIGNIN_GOOGLE_FAILED', 'empty_token', 'bug', true],
    ['google_auth_sign_in_failed', 'SIGNIN_GOOGLE_FAILED', 'provider', 'bug', true],
    ['google_auth_10', 'SIGNIN_GOOGLE_FAILED', 'provider', 'bug', true],
    ['google_auth_sign_in_canceled', 'SIGNIN_GOOGLE_FAILED', 'cancel', 'expected', false],
    ['google_auth_network_error', 'SIGNIN_GOOGLE_FAILED', 'network', 'network', false],
  ];
  const sig = (cause, code, over = {}) => ev({ code, screen: 'connexion', message: cause, detail: cause, cause, ...over });

  test.each(CAUSES)('« %s » (%s) : accepté tel quel, ni masqué ni rejeté ; famille %s, genre %s', (cause, code, family, kind) => {
    const e = log.cleanEvent(sig(cause, code));
    expect(e).not.toBeNull();
    expect(e.code).toBe(code);
    expect(e.cause).toBe(cause);
    expect(e.message).toBe(cause);
    expect(e.detail).toBe(cause);
    expect(JSON.stringify(e)).not.toMatch(/\[jeton\]|\[masqué\]|\[numéro\]|\[tél\]|CODE_MASQUE/);
    expect(log.signinCause657(e)).toBe(cause);
    expect(log.signinFamily657(cause)).toBe(family);
    expect(log.kindOf0612(e)).toBe(kind);
  });
  test('une ligne par cause ; la même cause = la même ligne ; sans `cause`, le message suffit', () => {
    const fps = CAUSES.map(([cause, code]) => log.fingerprintOf(log.cleanEvent(sig(cause, code))));
    expect(new Set(fps).size).toBe(CAUSES.length);
    const a = log.cleanEvent(sig('server_401', 'SIGNIN_APPLE_FAILED'));
    const b = log.cleanEvent(sig('server_401', 'SIGNIN_APPLE_FAILED', { detail: 'server_401 (2e essai)', at: new Date().toISOString() }));
    expect(log.fingerprintOf(a)).toBe(log.fingerprintOf(b));
    const noField = log.cleanEvent(ev({ code: 'SIGNIN_APPLE_FAILED', screen: 'connexion', message: 'server_401' }));
    expect(noField.cause).toBeUndefined();
    expect(log.fingerprintOf(noField)).toBe(log.fingerprintOf(a));
    // Même cause, Apple ou Google : deux lignes (le code diffère).
    expect(log.fingerprintOf(log.cleanEvent(sig('api_timeout', 'SIGNIN_GOOGLE_FAILED')))).not.toBe(log.fingerprintOf(log.cleanEvent(sig('api_timeout', 'SIGNIN_APPLE_FAILED'))));
  });
  test('une cause sale ne passe pas : e-mail, numéro et jeton retirés, et rangée « défaut »', () => {
    const e = log.cleanEvent(sig('server_401', 'SIGNIN_APPLE_FAILED', { cause: 'jean.dupont@example.com', message: 'eyJhbGciOiJIUzI1NiJ9.eyJpZCI6IjEyMyJ9.abcdefghijklmnopqrstuv', detail: '0612345678' }));
    expect(JSON.stringify(e)).not.toMatch(/jean\.dupont|eyJhbGci|0612345678/);
    expect(log.kindOf0612(e)).toBe('bug');
    expect(log.signinFamily657('')).toBe('app');
    expect(log.signinFamily657('nimporte_quoi')).toBe('app');
  });
  test('bout en bout : défaut à traiter dès la première fois ; annulation seulement à 10 téléphones ; réseau non', async () => {
    const now = new Date();
    const dev = (i) => `APPAREIL-${String(i).padStart(4, '0')}-ABCDEF`;
    const sendAs = (i, events) => log.ingest({ body: JSON.stringify({ device: dev(i), events }), ip: `198.51.100.${i}` }, { now });
    await sendAs(1, [sig('server_500', 'SIGNIN_APPLE_FAILED')]);
    await sendAs(2, [sig('apple_auth_notHandled', 'SIGNIN_APPLE_FAILED')]);
    for (let i = 10; i < 19; i += 1) await sendAs(i, [sig('apple_auth_canceled', 'SIGNIN_APPLE_FAILED')]); // eslint-disable-line no-await-in-loop
    await sendAs(30, [sig('google_no_account', 'SIGNIN_GOOGLE_FAILED')]);
    await sendAs(40, [sig('api_no_network', 'SIGNIN_GOOGLE_FAILED')]);
    let list = await log.adminList({ days: 1 }, { now: new Date(now.getTime() + 1000) });
    const by = (cause) => list.items.find((r) => r.signin657 && r.signin657.cause === cause);
    expect(list.items).toHaveLength(5);
    expect(by('server_500')).toMatchObject({ kind: 'bug', toTreat: true, cause: 'server_500', signin657: { provider: 'apple', family: 'server' } });
    expect(by('apple_auth_notHandled')).toMatchObject({ kind: 'bug', toTreat: true, signin657: { family: 'provider' } });
    expect(by('apple_auth_canceled')).toMatchObject({ kind: 'expected', toTreat: false, accounts24h: 9, signin657: { family: 'cancel' } });
    expect(by('google_no_account')).toMatchObject({ kind: 'expected', toTreat: false, signin657: { provider: 'google', family: 'cancel' } });
    expect(by('api_no_network')).toMatchObject({ kind: 'network', toTreat: false, signin657: { family: 'network' } });
    expect(list.toTreat).toBe(2);
    // 10e téléphone qui « annule » dans la journée : la connexion Apple elle-même est peut-être en panne.
    await sendAs(19, [sig('apple_auth_canceled', 'SIGNIN_APPLE_FAILED')]);
    list = await log.adminList({ days: 1 }, { now: new Date(now.getTime() + 2000) });
    expect(by('apple_auth_canceled')).toMatchObject({ kind: 'expected', accounts24h: 10, toTreat: true });
    // « Traité » sur une cause ne touche pas les autres.
    await log.adminAck(by('server_500').fingerprint, { note: 'corrigé', by: 'test' });
    list = await log.adminList({ days: 1 }, { now: new Date(Date.now() + 3000) });
    expect(by('server_500')).toMatchObject({ acked: true, toTreat: false });
    expect(by('apple_auth_notHandled').toTreat).toBe(true);
    const occ = await log.adminOccurrences(by('server_500').fingerprint);
    expect(occ.meta.messageKey).toBe('server_500');
    expect(occ.items[0]).toMatchObject({ cause: 'server_500', code: 'SIGNIN_APPLE_FAILED' });
  });
  test('réseau : 3 téléphones sans réponse à la connexion dans la même demi-heure → à traiter (comme toute route)', async () => {
    const now = new Date();
    for (let i = 0; i < 3; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await log.ingest({ body: JSON.stringify({ device: `RESEAU-${i}-ABCDEFGH`, events: [sig('api_timeout', 'SIGNIN_APPLE_FAILED', { at: new Date(now.getTime() - i * 60000).toISOString() })] }), ip: `198.51.100.${60 + i}` }, { now });
    }
    const list = await log.adminList({ days: 1 }, { now: new Date(now.getTime() + 1000) });
    expect(list.items[0]).toMatchObject({ kind: 'network', accounts24h: 3, toTreat: true });
  });
});
