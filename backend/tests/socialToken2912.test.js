// 29/12/2026 (BOB, ordre écrit de Daniel : « Oui, corrige ») — « Continuer avec Google / Apple » : le jeton doit
// vraiment venir de Google ou d'Apple. AVANT : tout jeton valable du projet Firebase ouvrait le compte HoPetSit de
// l'adresse qu'il portait. Le projet acceptait l'entrée « e-mail + mot de passe » côté Firebase (jamais utilisée par l'app
// ni le site ; Daniel l'a désactivée le 29/12) : tant qu'elle était ouverte, n'importe qui pouvait y créer un utilisateur au nom de l'adresse d'autrui, présenter son jeton à
// POST /auth/google, et recevoir une session du vrai compte. Deux demandes, la seule adresse e-mail suffit.
// Ici Firebase est remplacé par un faux qui rend le jeton décodé voulu : on teste NOTRE contrôle, pas Firebase.
// Vraie application, vraie base en mémoire, aucun réseau. Règles de PRODUCTION.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
delete process.env.SOCIAL_TOKEN_2912;
delete process.env.ACCOUNT_GONE_2812;

const mockTokens = new Map(); // idToken → jeton décodé
jest.mock('../src/config/firebaseAdmin', () => ({
  auth: () => ({ verifyIdToken: async (t) => { if (!mockTokens.has(t)) throw new Error('bad token'); return mockTokens.get(t); } }),
  messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }),
}));
jest.mock('../src/services/emailService', () => ({
  ...jest.requireActual('../src/services/emailService'),
  sendEmail: jest.fn(async () => ({ ok: true })),
  sendVerificationEmail: jest.fn(async () => ({ ok: true })),
}));
jest.setTimeout(60000);

const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let Owner; let Sitter; let n = 0; let IP = '198.51.100.1';
const newEmail = (tag = 'victime') => { n += 1; return `${tag}-${Date.now()}-${n}@example.test`; };
const token = (decoded) => { n += 1; const t = `jeton-${n}`; mockTokens.set(t, { uid: `uid-${n}`, name: 'Quelqu’un', ...decoded }); return t; };
const fb = (provider, email, verified) => ({ email, ...(verified === undefined ? {} : { email_verified: verified }), ...(provider === null ? {} : { firebase: { sign_in_provider: provider } }) });
const post = (path, body) => request(app).post(`/api/v1/auth/${path}`).set('X-Forwarded-For', IP).send(body);
const victim = (email, extra = {}) => Owner.create({ name: 'Victime Vraie', email, password: 'MotDePasse-De-La-Victime-1', verified: true, status: 'active', mobile: '+33600000001', address: '1 rue Secrète', city: 'Paris', country: 'FR', ...extra });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter');
}, 120000);
afterAll(async () => { delete process.env.SOCIAL_TOKEN_2912; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { n += 1; IP = `198.51.${100 + Math.floor(n / 250)}.${(n % 250) + 1}`; delete process.env.SOCIAL_TOKEN_2912; });

describe('la prise de compte par un faux jeton « Google » est fermée', () => {
  test.each(['google', 'apple'])('POST /auth/%s avec un jeton « e-mail + mot de passe » au nom de la victime : 401, aucune session, compte intact', async (route) => {
    const email = newEmail();
    const v = await victim(email);
    const before = await Owner.findById(v._id).lean();
    const r = await post(route, { idToken: token(fb('password', email, false)) });
    expect(r.status).toBe(401);
    expect(r.body.code).toBe('SOCIAL_TOKEN_REFUSED');
    expect(r.body.token).toBeUndefined();
    expect(r.body.user).toBeUndefined();
    expect(JSON.stringify(r.body)).not.toMatch(/\+33600000001|rue Secrète|Victime/);
    const after = await Owner.findById(v._id).lean();
    expect(after.firebaseUid || null).toBe(before.firebaseUid || null); // le compte n'est PAS rattaché à l'intrus
    expect(after.authProvider).toBe(before.authProvider);
    expect(after.updatedAt.getTime()).toBe(before.updatedAt.getTime());
  });

  test.each([
    ['e-mail + mot de passe, adresse « confirmée »', fb('password', 'x', true)],
    ['lien magique (même fournisseur « password »)', fb('password', 'x', true)],
    ['anonyme', fb('anonymous', 'x', true)],
    ['téléphone', fb('phone', 'x', true)],
    ['jeton sur mesure', fb('custom', 'x', true)],
    ['autre fournisseur (facebook.com)', fb('facebook.com', 'x', true)],
    ['fournisseur absent', fb(null, 'x', true)],
    ['Google, adresse NON confirmée', fb('google.com', 'x', false)],
    ['Google, champ « confirmée » absent', fb('google.com', 'x', undefined)],
    ['Google, « confirmée » en texte', fb('google.com', 'x', 'true')],
    ['Apple, adresse explicitement non confirmée', fb('apple.com', 'x', false)],
    ['Apple, « non confirmée » en texte', fb('apple.com', 'x', 'false')],
    ['Apple, zéro', fb('apple.com', 'x', 0)],
    ['Apple, valeur nulle', fb('apple.com', 'x', null)],
    ['Apple, « confirmée » en texte', fb('apple.com', 'x', 'true')],
  ])('refusé sur les deux routes — %s', async (nom, decoded) => {
    const email = newEmail();
    await victim(email);
    for (const route of ['google', 'apple']) {
      const r = await post(route, { idToken: token({ ...decoded, email }), role: 'owner' }); // eslint-disable-line no-await-in-loop
      expect(r.status).toBe(401);
      expect(r.body.token).toBeUndefined();
    }
  });

  test('adresse INCONNUE + faux jeton : aucun compte n\'est créé non plus', async () => {
    const email = newEmail('inconnu');
    const r = await post('google', { idToken: token(fb('password', email, false)), role: 'sitter', user: { city: 'Paris', country: 'FR' } });
    expect(r.status).toBe(401);
    expect(await Sitter.countDocuments({ email })).toBe(0);
    expect(await Owner.countDocuments({ email })).toBe(0);
  });

  test('jeton invalide : 401 comme avant ; jeton absent : 400 comme avant', async () => {
    expect((await post('google', { idToken: 'nimporte-quoi' })).status).toBe(401);
    expect((await post('google', {})).status).toBe(400);
    expect((await post('apple', { idToken: 'nimporte-quoi' })).status).toBe(401);
  });
});

describe('les vraies connexions Google et Apple marchent comme avant', () => {
  test('Google, adresse confirmée, compte existant : connecté sur SON compte', async () => {
    const email = newEmail('vraie');
    const v = await victim(email);
    const r = await post('google', { idToken: token(fb('google.com', email, true)) });
    expect(r.status).toBe(200);
    expect(r.body.existingUser).toBe(true);
    expect(r.body.token).toBeTruthy();
    expect(String(r.body.user.id || r.body.user._id)).toBe(String(v._id));
    expect(r.body.provider).toBe('google.com');
  });

  test.each([['confirmée', true], ['champ absent', undefined]])('Apple (adresse %s), compte existant : connecté', async (nom, verified) => {
    const email = newEmail('vraie');
    const v = await victim(email);
    const r = await post('apple', { idToken: token(fb('apple.com', email, verified)) });
    expect(r.status).toBe(200);
    expect(String(r.body.user.id || r.body.user._id)).toBe(String(v._id));
  });

  test('un jeton Apple présenté à /auth/google (et l\'inverse) reste accepté : les deux fournisseurs sont de confiance', async () => {
    const email = newEmail('vraie');
    await victim(email);
    expect((await post('google', { idToken: token(fb('apple.com', email, true)) })).status).toBe(200);
    expect((await post('apple', { idToken: token(fb('google.com', email, true)) })).status).toBe(200);
  });

  test('Google, nouvelle personne : sans rôle 400 ROLE_REQUIRED (inchangé), avec rôle le compte est créé', async () => {
    const email = newEmail('neuf');
    const t1 = token(fb('google.com', email, true));
    const a = await post('google', { idToken: t1 });
    expect(a.status).toBe(400);
    expect(a.body.code).toBe('ROLE_REQUIRED');
    const b = await post('google', { idToken: t1, role: 'owner', user: { city: 'Paris', country: 'FR' } });
    expect([200, 201]).toContain(b.status);
    expect(await Owner.countDocuments({ email })).toBe(1);
  });
});

describe('coupe-circuit et fonction pure', () => {
  test('SOCIAL_TOKEN_2912=off : retour au comportement d\'avant (le trou est rouvert : retour arrière, PAS un mode sûr)', async () => {
    process.env.SOCIAL_TOKEN_2912 = 'off';
    const email = newEmail();
    const v = await victim(email);
    const r = await post('google', { idToken: token(fb('password', email, false)) });
    expect(r.status).toBe(200);
    expect(String(r.body.user.id || r.body.user._id)).toBe(String(v._id)); // c'était la prise de compte
  });

  test('check : table de vérité', () => {
    const { check, on } = require('../src/utils/socialToken2912');
    expect(on()).toBe(true);
    const ok = (d) => check(d).ok;
    expect(ok(fb('google.com', 'a@b.c', true))).toBe(true);
    expect(ok(fb('apple.com', 'a@b.c', true))).toBe(true);
    expect(ok(fb('apple.com', 'a@b.c', undefined))).toBe(true);
    for (const d of [fb('google.com', 'a@b.c', false), fb('google.com', 'a@b.c', undefined), fb('google.com', 'a@b.c', 1), fb('apple.com', 'a@b.c', false), fb('apple.com', 'a@b.c', 'false'), fb('apple.com', 'a@b.c', 0), fb('apple.com', 'a@b.c', null), fb('apple.com', 'a@b.c', 'true'),
      fb('password', 'a@b.c', true), fb('GOOGLE.COM', 'a@b.c', true), fb(' google.com', 'a@b.c', true), fb(null, 'a@b.c', true), {}, null, undefined]) {
      const r = check(d);
      expect(r.ok).toBe(false);
      expect(r.status).toBe(401);
      expect(r.body.code).toBe('SOCIAL_TOKEN_REFUSED');
      expect(JSON.stringify(r.body)).not.toContain('a@b.c'); // la réponse ne répète jamais l'adresse
    }
    for (const v of [' OFF ', 'off']) { process.env.SOCIAL_TOKEN_2912 = v; expect(check(fb('password', 'a@b.c', false)).ok).toBe(true); }
    for (const v of ['on', '0', '']) { process.env.SOCIAL_TOKEN_2912 = v; expect(check(fb('password', 'a@b.c', false)).ok).toBe(false); }
  });
});
