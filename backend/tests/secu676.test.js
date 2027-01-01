// 01/01/2027 (NEO, build 676, lot A) — SÉCURITÉ DES COMPTES, trois points décidés par Daniel le 29/12 :
//   1. la preuve de la boîte est exigée à TOUTE inscription, même des apps d'avant la 643 ;
//   2. mot de passe oublié : la dernière étape porte le code ;
//   3. changer son mot de passe coupe les AUTRES appareils, pas celui qu'on a en main.
// Vraie application, vraie base en mémoire, aucun réseau.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
const FLAGS = ['SIGNUP_PROOF_ALL_676', 'RESET_CODE_676', 'CHANGE_PASSWORD_CUT_676', 'PUSH_CUT_676', 'SESSION_CUT_2912', 'SIGNUP_SIBLING_2912', 'CODE_TRIES_2912', 'EMAIL_FIRST_1711', 'SIGNUP_EMAIL_PROOF_REQUIRED', 'SIGNUP_EMAIL_PROOF_MIN_BUILD'];
for (const k of FLAGS) delete process.env[k];
const mockTokens = new Map();
jest.mock('../src/config/firebaseAdmin', () => ({
  auth: () => ({ verifyIdToken: async (t) => { if (!mockTokens.has(t)) throw new Error('bad token'); return mockTokens.get(t); } }),
  messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }),
}));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));
jest.mock('../src/services/emailService', () => { const real = jest.requireActual('../src/services/emailService'); const out = {}; for (const k of Object.keys(real)) out[k] = typeof real[k] === 'function' ? jest.fn(async () => ({ ok: true })) : real[k]; return out; });
jest.setTimeout(120000);

const request = require('supertest');
const mongoose = require('mongoose');
const dayjs = require('dayjs');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let M; let VC; let hashCode; let proofOf; let n = 0; let ip = 0;
const ROLES = ['owner', 'sitter', 'walker'];
const PWD = 'Mot-De-Passe-1'; const NEUF = 'Nouveau-Passe-2';
const B642 = '23.1.606+642'; const B675 = '23.1.635+675'; const B676 = '23.1.636+676';
const newEmail = () => { n += 1; return `secu-${Date.now()}-${n}@example.test`; };
const nextIp = () => { ip += 1; return `198.18.${Math.floor(ip / 250) % 250}.${(ip % 250) + 1}`; };
const call = (method, path, { body, token, v } = {}) => {
  let q = request(app)[method](`/api/v1${path}`).set('X-Forwarded-For', nextIp());
  if (token) q = q.set('Authorization', `Bearer ${token}`);
  if (v) q = q.set('X-App-Version', v);
  return body === undefined ? q : q.send(body);
};
const me = (token) => call('get', '/users/me/benefits', { token });
const login = (email, password, role) => call('post', '/auth/login', { body: { email, password, ...(role ? { role } : {}) } });
const signup = (role, email, { proof, v, lang } = {}) => call('post', '/auth/signup', { v, body: { role, user: { name: 'Léa', email, password: PWD, city: 'Paris', country: 'FR', ...(lang ? { appLocale: lang } : {}) }, ...(proof ? { emailProof: proof } : {}) } });
const make = (role, email, extra = {}) => M[role].create({ name: 'Léa', email, password: PWD, verified: true, ...extra });
const countOf = async (email) => (await Promise.all(ROLES.map((r) => M[r].countDocuments({ email })))).reduce((a, b) => a + b, 0);

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  M = { owner: require('../src/models/Owner'), sitter: require('../src/models/Sitter'), walker: require('../src/models/Walker') };
  VC = require('../src/models/VerificationCode'); hashCode = require('../src/utils/code').hashCode;
  proofOf = require('../src/utils/emailProof1711').signEmailProof;
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { for (const k of FLAGS) delete process.env[k]; require('../src/utils/codeTries2912').resetAll(); });

describe('1. preuve de la boîte à toute inscription', () => {
  test.each(ROLES)('%s, app d\'avant la 643 ou sans en-tête : rien n\'est créé, aucun jeton, « mets à jour » dans sa langue', async (role) => {
    for (const v of [B642, '23.1.500', undefined]) {
      const email = newEmail();
      const r = await signup(role, email, { v, lang: 'fr' });
      expect(r.status).toBe(400); expect(r.body.code).toBe('APP_UPDATE_REQUIRED');
      expect(r.body.error).toMatch(/Mets HoPetSit à jour/); expect(r.body.token).toBeUndefined();
      expect(await countOf(email)).toBe(0);
    }
  });
  test('la phrase existe dans les 9 langues, toutes différentes', async () => {
    const seen = new Set();
    for (const lang of ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja']) { const r = await signup('owner', newEmail(), { v: B642, lang }); expect(r.body.error).toContain('HoPetSit'); seen.add(r.body.error); }
    expect(seen.size).toBe(9);
  });
  test.each([B675, B676, '23.1.607+643', 'web'])('%s sans preuve : code que ces clients connaissent (EMAIL_PROOF_REQUIRED), rien créé', async (v) => {
    const email = newEmail(); const r = await signup('owner', email, { v });
    expect(r.status).toBe(400); expect(r.body.code).toBe('EMAIL_PROOF_REQUIRED'); expect(await countOf(email)).toBe(0);
  });
  test('nom de version SEUL (sans « +build ») : 23.1.607 et plus jamais « trop ancienne » et s\'inscrit avec la preuve ; en dessous, « mets à jour »', async () => {
    for (const v of ['23.1.607', '23.1.635', '23.1.636', '23.2.0', '24.0.1']) {
      const email = newEmail();
      expect((await signup('owner', email, { v })).body.code).toBe('EMAIL_PROOF_REQUIRED');
      expect((await signup('owner', email, { v, proof: proofOf(email) })).status).toBe(201);
    }
    for (const v of ['23.1.606', '23.1.500', '22.9.999', '1.0.0', 'nimporte']) expect((await signup('owner', newEmail(), { v })).body.code).toBe('APP_UPDATE_REQUIRED');
  });
  test.each(ROLES)('%s avec la preuve : compte créé et confirmé, 675, 676 et site', async (role) => {
    for (const v of [B675, B676, 'web']) { const email = newEmail(); const r = await signup(role, email, { v, proof: proofOf(email) }); expect(r.status).toBe(201); expect(r.body.token).toBeTruthy(); expect((await M[role].findOne({ email })).verified).toBe(true); }
  });
  test.each([['google', 'google.com'], ['apple', 'apple.com']])('%s : la 1re inscription marche toujours, même d\'une vieille app', async (way, provider) => {
    const email = newEmail(); const t = `jeton-${way}`;
    mockTokens.set(t, { uid: `u-${way}`, sub: `u-${way}`, email, email_verified: true, name: 'Léa', firebase: { sign_in_provider: provider } });
    const r = await call('post', `/auth/${way}`, { v: B642, body: { idToken: t, role: 'sitter', user: { city: 'Paris', country: 'FR' } } });
    expect([200, 201]).toContain(r.status); expect(r.body.token).toBeTruthy(); expect(await countOf(email)).toBe(1);
  });
  test('coupe-circuits : SIGNUP_PROOF_ALL_676=off, ou plus aucun code envoyé (EMAIL_FIRST_1711=off) → parcours d\'avant', async () => {
    for (const k of ['SIGNUP_PROOF_ALL_676', 'EMAIL_FIRST_1711', 'SIGNUP_EMAIL_PROOF_REQUIRED']) { process.env[k] = 'off'; const r = await signup('owner', newEmail(), { v: B642 }); expect(r.status).toBe(201); delete process.env[k]; }
  });
});

describe('2. mot de passe oublié : le code à la dernière étape', () => {
  const withCode = async (verified = true) => { const email = newEmail(); await make('owner', email); await VC.create({ email, code: hashCode('123456'), purpose: 'password_reset', verified, expiresAt: dayjs().add(10, 'minute').toDate() }); return email; };
  const reset = (email, code) => call('post', '/auth/reset-password', { body: { email, newPassword: NEUF, ...(code === undefined ? {} : { code }) } });
  const same = async (email, pwd) => (await login(email, pwd)).status;

  test('code validé par la vraie personne, un tiers appelle sans code : refusé, mot de passe inchangé', async () => {
    const email = await withCode();
    for (const c of [undefined, '', '  ', null]) { const r = await reset(email, c); expect(r.status).toBe(400); expect(r.body.code).toBe('RESET_CODE_REQUIRED'); }
    expect(await same(email, PWD)).toBe(200); expect(await same(email, NEUF)).toBe(401);
  });
  test('mauvais code : refusé et compté (5 par heure), puis même le bon attend', async () => {
    const email = await withCode();
    for (let i = 0; i < 5; i += 1) expect((await reset(email, '999999')).body.code).toBe('RESET_CODE_INVALID');
    expect((await reset(email, '999999')).status).toBe(429); expect((await reset(email, '123456')).status).toBe(429);
    expect(await same(email, PWD)).toBe(200);
  });
  test('code transformé en objet : refusé sans erreur du serveur', async () => { const email = await withCode(); expect((await reset(email, { $ne: 1 })).status).toBe(400); });
  test('parcours entier (app et site) : bon code aux deux étapes → nouveau mot de passe', async () => {
    const email = await withCode(false);
    expect((await call('post', '/auth/verify-password-reset-otp', { body: { email, code: '123456' } })).status).toBe(200);
    expect((await reset(email, '123456')).status).toBe(200);
    expect(await same(email, NEUF)).toBe(200); expect(await same(email, PWD)).toBe(401);
  });
  test('bon code mais étape 2 sautée : toujours refusé', async () => { const email = await withCode(false); expect((await reset(email, '123456')).status).toBe(400); expect(await same(email, PWD)).toBe(200); });
  test('coupe-circuit RESET_CODE_676=off : comme avant', async () => { process.env.RESET_CODE_676 = 'off'; const email = await withCode(); expect((await reset(email)).status).toBe(200); });
});

describe('3. changer son mot de passe', () => {
  const change = (token, v) => call('put', '/auth/change-password', { token, v, body: { newPassword: NEUF, confirmPassword: NEUF } });
  test.each(ROLES)('%s, app 676 : l\'autre téléphone est coupé, celui en main reçoit un accès neuf qui marche', async (role) => {
    const email = newEmail(); await make(role, email);
    const a = (await login(email, PWD, role)).body.token; const b = (await login(email, PWD, role)).body.token;
    const r = await change(a, B676);
    expect(r.status).toBe(200); expect(r.body).toMatchObject({ role, otherSessionsClosed: true });
    const other = await me(b); expect(other.status).toBe(401); expect(other.body.code).toBe('SESSION_REVOKED');
    expect((await me(a)).status).toBe(401);
    expect((await me(r.body.token)).status).toBe(200);
    expect((await call('post', '/auth/refresh', { token: r.body.token })).status).toBe(200);
    expect((await login(email, NEUF, role)).status).toBe(200); expect((await login(email, PWD, role)).status).toBe(401);
  });
  test('trois profils : l\'autre téléphone connecté sous un AUTRE profil est coupé aussi, même mot de passe partout', async () => {
    const email = newEmail(); for (const role of ROLES) await make(role, email);
    const a = (await login(email, PWD, 'owner')).body.token; const b = (await login(email, PWD, 'walker')).body.token;
    const r = await change(a, B676);
    expect((await me(b)).body.code).toBe('SESSION_REVOKED'); expect((await me(r.body.token)).status).toBe(200);
    for (const role of ROLES) expect((await login(email, NEUF, role)).status).toBe(200);
  });
  test('compte entré par Google ou Apple : le 2e téléphone est coupé, l\'entrée Google / Apple marche toujours après', async () => {
    for (const [way, provider] of [['google', 'google.com'], ['apple', 'apple.com']]) {
      const email = newEmail(); const t = `chg-${way}`;
      mockTokens.set(t, { uid: t, sub: t, email, email_verified: true, name: 'Léa', firebase: { sign_in_provider: provider } });
      const enter = () => call('post', `/auth/${way}`, { v: B676, body: { idToken: t, role: 'owner', user: { city: 'Paris', country: 'FR' } } });
      const a = (await enter()).body.token; const b = (await enter()).body.token;
      const r = await change(a, B676);
      expect((await me(b)).body.code).toBe('SESSION_REVOKED'); expect((await me(r.body.token)).status).toBe(200);
      const again = await enter(); expect(again.status).toBe(200); expect((await me(again.body.token)).status).toBe(200);
    }
  });
  test('profil jamais confirmé : ne touche PAS aux autres profils de l\'adresse (adresse d\'autrui inscrite d\'avance)', async () => {
    const email = newEmail(); await make('owner', email, { verified: false }); await make('sitter', email);
    const intrus = require('../src/controllers/authController').signAuthToken({ id: String((await M.owner.findOne({ email }))._id), role: 'owner' });
    const vraie = (await login(email, PWD, 'sitter')).body.token;
    expect((await change(intrus, B676)).status).toBe(200);
    expect((await me(vraie)).status).toBe(200); expect((await login(email, PWD, 'sitter')).status).toBe(200);
  });
  test.each([B675, B642, '23.1.636', undefined])('app déjà installée (%s) : rien ne change, aucune coupure, aucun accès neuf', async (v) => {
    const email = newEmail(); await make('owner', email);
    const a = (await login(email, PWD)).body.token; const b = (await login(email, PWD)).body.token;
    const r = await change(a, v);
    expect(r.status).toBe(200); expect(r.body).toEqual({ message: 'Password updated successfully.' });
    expect((await me(a)).status).toBe(200); expect((await me(b)).status).toBe(200); expect((await login(email, NEUF)).status).toBe(200);
  });
  test('un téléphone déjà coupé ne peut pas changer le mot de passe ; coupe-circuit : comme avant', async () => {
    const email = newEmail(); await make('owner', email);
    const a = (await login(email, PWD)).body.token; const b = (await login(email, PWD)).body.token;
    await change(a, B676); expect((await change(b, B676)).body.code).toBe('SESSION_REVOKED');
    process.env.CHANGE_PASSWORD_CUT_676 = 'off';
    const c = (await login(email, NEUF)).body.token; const d = (await login(email, NEUF)).body.token;
    expect((await change(c, B676)).body.token).toBeUndefined(); expect((await me(d)).status).toBe(200);
  });
});

describe('5. un téléphone coupé ne reçoit plus les notifications', () => {
  const reg = (token, fcm, v) => call('post', '/users/fcm-token', { token, v, body: { token: fcm, platform: 'ios', permission: 'authorized' } });
  const tokens = async (email) => { const out = []; for (const r of ROLES) { const d = await M[r].findOne({ email }).lean(); if (d) { out.push(...(d.fcmTokens || [])); expect((d.fcmDevices || []).map((x) => x.token).sort()).toEqual([...(d.fcmTokens || [])].sort()); } } return out.sort(); };
  const person = async () => { const email = newEmail(); for (const r of ROLES) await make(r, email); const s = {}; for (const r of ROLES) { s[r] = (await login(email, PWD, r)).body.token; expect((await reg(s[r], `tel-${r}-${email}`, B675)).status).toBe(200); } expect(await tokens(email)).toHaveLength(3); return { email, s }; };
  const forgot = async (email) => {
    await call('post', '/auth/forgot-password', { body: { email } });
    await VC.updateOne({ email, purpose: 'password_reset' }, { $set: { code: hashCode('123456') } });
    await call('post', '/auth/verify-password-reset-otp', { body: { email, code: '123456' } });
    return call('post', '/auth/reset-password', { body: { email, code: '123456', newPassword: NEUF } });
  };

  test('mot de passe oublié : plus aucun jeton sur les 3 profils ; le téléphone coupé ne peut pas se ré-enregistrer ; une app 675 qui se reconnecte retrouve ses notifications', async () => {
    const { email, s } = await person();
    expect((await forgot(email)).status).toBe(200);
    expect(await tokens(email)).toEqual([]);
    expect((await reg(s.sitter, 'tel-vieux', B675)).status).toBe(401); expect(await tokens(email)).toEqual([]);
    const back = (await login(email, NEUF, 'owner')).body.token; // ce que fait la 675 : login() puis reRegisterAfterLogin()
    expect((await reg(back, 'tel-revenu', B675)).status).toBe(200); expect(await tokens(email)).toEqual(['tel-revenu']);
  });
  test('mot de passe changé en 676 : seuls les jetons des autres partent, celui en main revient avec l\'accès neuf', async () => {
    const { email, s } = await person();
    const r = await call('put', '/auth/change-password', { token: s.walker, v: B676, body: { newPassword: NEUF, confirmPassword: NEUF } });
    expect(await tokens(email)).toEqual([]);
    expect((await reg(r.body.token, 'tel-en-main', B676)).status).toBe(200); expect(await tokens(email)).toEqual(['tel-en-main']);
  });
  test('rien n\'est coupé → rien ne change : changement depuis une 675, mauvais code, autre personne', async () => {
    const { email, s } = await person(); const autre = await person(); const avant = await tokens(email);
    await call('put', '/auth/change-password', { token: s.owner, v: B675, body: { newPassword: NEUF, confirmPassword: NEUF } });
    await call('post', '/auth/reset-password', { body: { email, code: '000000', newPassword: NEUF } });
    await forgot(autre.email);
    expect(await tokens(email)).toEqual(avant); expect(await tokens(autre.email)).toEqual([]);
  });
  test.each(['PUSH_CUT_676', 'SESSION_CUT_2912'])('coupe-circuit %s=off : les jetons restent', async (k) => {
    const { email } = await person(); process.env[k] = 'off';
    expect((await forgot(email)).status).toBe(200); expect(await tokens(email)).toHaveLength(3);
  });
});
