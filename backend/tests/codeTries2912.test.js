// 29/12/2026 (BOB, ordre écrit de Daniel : « Oui, ferme-les » ; trouvé par ZOE le même jour) — LES CODES À 6 CHIFFRES
// ONT UNE LIMITE D'ESSAIS PAR BOÎTE. Avant : POST /auth/verify et POST /auth/verify-password-reset-otp acceptaient
// autant de codes faux qu'on voulait (25 d'affilée chez ZOE, puis le bon code rendait la session du compte), et
// resend-code faisait partir un code vers la boîte d'un compte déjà confirmé.
// Vraie application, vraie base en mémoire, aucun réseau. Chaque demande part d'une adresse internet différente :
// c'est bien la BOÎTE qui est comptée, pas l'appareil.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
delete process.env.CODE_TRIES_2912;
delete process.env.ACCOUNT_GONE_2812;

jest.mock('../src/config/firebaseAdmin', () => ({ auth: () => ({ verifyIdToken: async () => { throw new Error('x'); } }), messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => { const real = jest.requireActual('../src/services/emailService'); const out = {}; for (const k of Object.keys(real)) out[k] = typeof real[k] === 'function' ? jest.fn(async () => ({ ok: true })) : real[k]; return out; });
jest.setTimeout(120000);

const request = require('supertest');
const mongoose = require('mongoose');
const dayjs = require('dayjs');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let Owner; let Sitter; let Walker; let VC; let mail; let T; let hashCode; let n = 0; let ip = 0;
const newEmail = (tag = 'boite') => { n += 1; return `${tag}-${Date.now()}-${n}@example.test`; };
const nextIp = () => { ip += 1; return `198.${18 + Math.floor(ip / 60000)}.${Math.floor(ip / 250) % 250}.${(ip % 250) + 1}`; };
const call = (method, path, body) => { const q = request(app)[method](`/api/v1${path}`).set('X-Forwarded-For', nextIp()); return body === undefined ? q : q.send(body); };
const setCode = (email, purpose, code = '123456', minutes = 60) => VC.findOneAndUpdate({ email, purpose }, { email, purpose, code: hashCode(code), expiresAt: dayjs().add(minutes, 'minute').toDate(), verified: false }, { upsert: true, new: true });
const account = (email, over = {}) => Owner.create({ name: 'Titulaire', email, password: 'Mot-De-Passe-1', verified: false, status: 'active', mobile: '+33600000001', ...over });
const verify = (email, code) => call('post', `/auth/verify?email=${encodeURIComponent(email)}`, { code });
const otp = (email, code) => call('post', '/auth/verify-password-reset-otp', { email, code });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  VC = require('../src/models/VerificationCode'); mail = require('../src/services/emailService');
  T = require('../src/utils/codeTries2912'); hashCode = require('../src/utils/code').hashCode;
}, 120000);
afterAll(async () => { delete process.env.CODE_TRIES_2912; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { delete process.env.CODE_TRIES_2912; T.resetAll(); Object.values(mail).forEach((f) => { if (f && f.mockClear) f.mockClear(); }); });

describe('compteur (fonctions pures)', () => {
  test('5 essais faux par heure, puis l\'attente ; le 6e essai n\'est même pas compté', () => {
    const t0 = 1_800_000_000_000;
    for (let i = 0; i < 5; i += 1) expect(T.take('p', 'a@b.c', t0 + i).ok).toBe(true);
    const r = T.take('p', 'a@b.c', t0 + 10);
    expect(r.ok).toBe(false);
    expect(r.retryAfter).toBeGreaterThan(3590); expect(r.retryAfter).toBeLessThanOrEqual(3600);
    expect(T.left('p', 'a@b.c', t0 + 10)).toBe(0);
    expect(T.take('p', 'a@b.c', t0 + 3600 * 1000 + 10).ok).toBe(true); // une heure après, c'est rouvert
  });

  test('15 essais faux par 24 heures, même étalés', () => {
    const t0 = 1_800_000_000_000; const H = 3600 * 1000;
    for (let h = 0; h < 3; h += 1) for (let i = 0; i < 5; i += 1) expect(T.take('p', 'j@b.c', t0 + h * (H + 1000) + i).ok).toBe(true);
    const r = T.take('p', 'j@b.c', t0 + 4 * H);
    expect(r.ok).toBe(false);
    expect(r.retryAfter).toBeGreaterThan(19 * 3600);
    expect(T.take('p', 'j@b.c', t0 + 24 * H + 3 * (H + 1000)).ok).toBe(true);
  });

  test('mot de passe oublié : PAS de palier de 24 heures (un tiers ne peut pas empêcher quelqu\'un de refaire son mot de passe plus d\'une heure)', () => {
    const t0 = 1_800_000_000_000; const H = 3600 * 1000;
    for (let h = 0; h < 6; h += 1) for (let i = 0; i < 5; i += 1) expect(T.take('password_reset', 'k@b.c', t0 + h * (H + 1000) + i).ok).toBe(true);
    const r = T.take('password_reset', 'k@b.c', t0 + 5 * (H + 1000) + 10); // 6e essai de la 6e heure
    expect(r.ok).toBe(false);
    expect(r.retryAfter).toBeLessThanOrEqual(3600);
    expect(T.take('password_reset', 'k@b.c', t0 + 7 * (H + 1000)).ok).toBe(true);
    expect(T.left('password_reset', 'k@b.c', t0 + 9 * H)).toBe(5);
    // les autres usages gardent le palier : 15 par 24 heures
    for (let h = 0; h < 3; h += 1) for (let i = 0; i < 5; i += 1) T.take('email_change', 'k@b.c', t0 + h * (H + 1000) + i);
    expect(T.take('email_change', 'k@b.c', t0 + 5 * H).ok).toBe(false);
  });

  test('un essai rendu (bon code, ou rien à essayer) ne compte pas ; un bon code remet à zéro', () => {
    for (let i = 0; i < 20; i += 1) { const r = T.take('p', 'r@b.c'); expect(r.ok).toBe(true); T.giveBack('p', 'r@b.c', r.ticket); }
    expect(T.left('p', 'r@b.c')).toBe(5);
    for (let i = 0; i < 4; i += 1) T.take('p', 'r@b.c');
    expect(T.left('p', 'r@b.c')).toBe(1);
    T.clear('p', 'r@b.c');
    expect(T.left('p', 'r@b.c')).toBe(5);
  });

  test('la même boîte écrite autrement est la même boîte ; un autre usage a son compteur', () => {
    for (const e of ['Lea@Gmail.com', ' lea@gmail.com ', 'lea+promo@gmail.com', 'LEA+x@GMAIL.COM', 'lea@gmail.com']) expect(T.take('p', e).ok).toBe(true);
    expect(T.take('p', 'lea+autre@gmail.com').ok).toBe(false);
    expect(T.take('q', 'lea@gmail.com').ok).toBe(true);
    expect(T.take('p', 'lea@autre.com').ok).toBe(true);
  });

  test('dix essais dans la même milliseconde : cinq passent, pas un de plus', () => {
    const t0 = 1_800_000_000_000;
    const r = Array.from({ length: 10 }, () => T.take('p', 'm@b.c', t0));
    expect(r.filter((x) => x.ok)).toHaveLength(5);
    expect(new Set(r.filter((x) => x.ok).map((x) => x.ticket)).size).toBe(5);
  });

  test('coupe-circuit CODE_TRIES_2912=off : plus de limite', () => {
    process.env.CODE_TRIES_2912 = ' OFF ';
    for (let i = 0; i < 50; i += 1) expect(T.take('p', 'o@b.c').ok).toBe(true);
    expect(T.waitFor('p', 'o@b.c')).toBe(0);
  });
});

describe('POST /auth/verify', () => {
  test('5 codes faux depuis 5 adresses internet différentes, puis même le BON code attend ; une heure après, le même code marche', async () => {
    const email = newEmail(); await account(email); await setCode(email, 'email_verification');
    for (let i = 0; i < 5; i += 1) {
      const r = await verify(email, String(200000 + i)); // eslint-disable-line no-await-in-loop
      expect(r.status).toBe(400);
      expect(r.body.left).toBe(4 - i);
    }
    expect(await VC.countDocuments({ email, purpose: 'email_verification' })).toBe(1); // le code n'est pas effacé
    const bon = await verify(email, '123456');
    expect(bon.status).toBe(429);
    expect(bon.body.code).toBe('TOO_MANY_TRIES');
    expect(bon.body.token).toBeUndefined();
    expect(bon.body.retryAfter).toBeGreaterThan(3000);
    expect((await Owner.findOne({ email }).lean()).verified).toBe(false);
    T.resetAll(); // l'heure d'attente est passée
    expect((await verify(email, '123456')).status).toBe(200);
  });

  test('les 25 essais de ZOE : 5 refus « code faux », 20 refus « trop d\'essais », jamais de session', async () => {
    const email = newEmail(); await account(email, { verified: true }); await setCode(email, 'email_verification');
    const st = [];
    for (let i = 0; i < 25; i += 1) st.push((await verify(email, String(300000 + i))).status); // eslint-disable-line no-await-in-loop
    expect(st.filter((x) => x === 400)).toHaveLength(5);
    expect(st.filter((x) => x === 429)).toHaveLength(20);
  });

  // Relevé par ZOE : ce test rougissait une fois sur trois quand le code était effacé dès 5 essais RÉSERVÉS (les autres
  // ne trouvaient plus de code, rendaient leur essai, et le blocage ne s'enclenchait pas). Le code n'est plus effacé.
  test('rafale : 12 codes faux envoyés EN MÊME TEMPS, exactement 5 sont essayés, et la boîte est bloquée ensuite', async () => {
    for (let k = 0; k < 4; k += 1) { // plusieurs fois : l'ordre d'arrivée change à chaque passage
      const email = newEmail(); await account(email); await setCode(email, 'email_verification'); // eslint-disable-line no-await-in-loop
      const r = await Promise.all(Array.from({ length: 12 }, (_, i) => verify(email, String(400000 + i)))); // eslint-disable-line no-await-in-loop
      expect(r.filter((x) => x.status === 400)).toHaveLength(5);
      expect(r.filter((x) => x.status === 429)).toHaveLength(7);
      expect((await verify(email, '123456')).status).toBe(429); // eslint-disable-line no-await-in-loop
      expect(T.left('email_verification', email)).toBe(0);
    }
  });

  test('le bon code du premier coup : session, compte confirmé, compteur à zéro', async () => {
    const email = newEmail(); await account(email); await setCode(email, 'email_verification');
    const r = await verify(email, '123456');
    expect(r.status).toBe(200);
    expect(r.body.token).toBeTruthy();
    expect((await Owner.findOne({ email }).lean()).verified).toBe(true);
    expect(T.left('email_verification', email)).toBe(5);
  });

  test('4 codes faux puis le bon : accepté (une vraie personne qui se trompe n\'est pas bloquée)', async () => {
    const email = newEmail(); await account(email); await setCode(email, 'email_verification');
    for (let i = 0; i < 4; i += 1) expect((await verify(email, '000000')).status).toBe(400); // eslint-disable-line no-await-in-loop
    expect((await verify(email, '123456')).status).toBe(200);
    expect(T.left('email_verification', email)).toBe(5);
  });

  test('pas de code, code expiré, adresse inconnue : rien n\'est compté', async () => {
    const email = newEmail(); await account(email);
    for (let i = 0; i < 8; i += 1) expect((await verify(email, '123456')).status).toBe(400); // eslint-disable-line no-await-in-loop — aucun code
    await setCode(email, 'email_verification', '123456', -5);
    expect((await verify(email, '123456')).status).toBe(410);
    for (let i = 0; i < 8; i += 1) expect((await verify(newEmail('inconnue'), '123456')).status).toBe(404); // eslint-disable-line no-await-in-loop
    expect(T.left('email_verification', email)).toBe(5);
    await setCode(email, 'email_verification');
    expect((await verify(email, '123456')).status).toBe(200);
  });

  test('coupe-circuit : comme avant (30 codes faux, puis le bon)', async () => {
    process.env.CODE_TRIES_2912 = 'off';
    const email = newEmail(); await account(email); await setCode(email, 'email_verification');
    for (let i = 0; i < 12; i += 1) { const r = await verify(email, '000000'); expect(r.status).toBe(400); expect(r.body.left).toBeUndefined(); } // eslint-disable-line no-await-in-loop
    expect((await verify(email, '123456')).status).toBe(200);
  });
});

describe('lien « Activer mon compte » (GET /auth/verify-link)', () => {
  const link = (email, code) => call('get', `/auth/verify-link?email=${encodeURIComponent(email)}&code=${code}`);
  test('même compteur que le code tapé : 5 liens faux, puis ni le lien ni le code ne passent', async () => {
    const email = newEmail(); await account(email); await setCode(email, 'email_verification');
    for (let i = 0; i < 5; i += 1) { const r = await link(email, String(500000 + i)); expect(r.status).toBe(400); expect(r.text).toContain('Lien expiré'); } // eslint-disable-line no-await-in-loop
    const r = await link(email, '123456');
    expect(r.status).toBe(400);
    expect(r.text).toContain('Trop d\'essais');
    expect((await verify(email, '123456')).status).toBe(429);
    expect((await Owner.findOne({ email }).lean()).verified).toBe(false);
  });
  test('le bon lien active le compte ; cliqué de nouveau (déjà activé) : rien n\'est compté', async () => {
    const email = newEmail(); await account(email); await setCode(email, 'email_verification');
    const r = await link(email, '123456');
    expect(r.status).toBe(200);
    expect(r.text).toContain('Compte activé');
    for (let i = 0; i < 8; i += 1) expect((await link(email, '123456')).text).toContain('déjà activé'); // eslint-disable-line no-await-in-loop
    expect(T.left('email_verification', email)).toBe(5);
  });
  test('un lien périmé (code expiré ou absent) cliqué 8 fois ne bloque pas la boîte', async () => {
    const email = newEmail(); await account(email);
    for (let i = 0; i < 8; i += 1) expect((await link(email, '123456')).status).toBe(400); // eslint-disable-line no-await-in-loop
    await setCode(email, 'email_verification');
    expect((await link(email, '123456')).status).toBe(200);
  });
});

describe('POST /auth/resend-code', () => {
  const resend = (email) => call('post', `/auth/resend-code?email=${encodeURIComponent(email)}`);
  test('tous les profils de l\'adresse sont confirmés : aucun code créé, aucun e-mail', async () => {
    const email = newEmail(); await account(email, { verified: true }); await Sitter.create({ name: 'T', email, password: 'x'.repeat(12), verified: true });
    const r = await resend(email);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ message: 'Email already verified.', alreadyVerified: true });
    expect(mail.sendVerificationEmail).not.toHaveBeenCalled();
    expect(await VC.countDocuments({ email })).toBe(0);
  });
  test('un profil jamais confirmé : le code part, comme avant', async () => {
    const email = newEmail(); await account(email, { verified: true }); await Walker.create({ name: 'T', email, password: 'x'.repeat(12), verified: false });
    const r = await resend(email);
    expect(r.status).toBe(200);
    expect(r.body.alreadyVerified).toBeUndefined();
    expect(mail.sendVerificationEmail).toHaveBeenCalledTimes(1);
    expect(await VC.countDocuments({ email, purpose: 'email_verification' })).toBe(1);
  });
});

describe('mot de passe oublié', () => {
  test('5 codes faux, puis le bon attend (une heure au plus)', async () => {
    const email = newEmail(); await account(email, { verified: true }); await setCode(email, 'password_reset', '123456', 10);
    for (let i = 0; i < 5; i += 1) { const r = await otp(email, String(600000 + i)); expect(r.status).toBe(400); expect(r.body.left).toBe(4 - i); } // eslint-disable-line no-await-in-loop
    const r = await otp(email, '123456');
    expect(r.status).toBe(429);
    expect(r.body.code).toBe('TOO_MANY_TRIES');
    expect(r.body.retryAfter).toBeLessThanOrEqual(3600);
    T.resetAll();
    expect((await otp(email, '123456')).status).toBe(200);
  });
  test('le parcours normal marche, et les essais du code de vérification ne comptent pas ici', async () => {
    const email = newEmail(); await account(email, { verified: true });
    for (let i = 0; i < 5; i += 1) T.take('email_verification', email);
    expect((await call('post', '/auth/forgot-password', { email })).status).toBe(200);
    await setCode(email, 'password_reset', '123456', 10);
    expect((await otp(email, '111111')).status).toBe(400);
    expect((await otp(email, '123456')).status).toBe(200);
    expect((await call('post', '/auth/reset-password', { email, code: '123456', newPassword: 'Nouveau-Mot-De-Passe-2' })).status).toBe(200);
    expect((await call('post', '/auth/login', { email, password: 'Nouveau-Mot-De-Passe-2' })).status).toBe(200);
  });
  test('étape 3 appelée en boucle SANS code validé : 5 par heure et par adresse internet, puis 429 ; la vraie personne, ailleurs, n\'est pas gênée', async () => {
    const email = newEmail(); await account(email, { verified: true }); await setCode(email, 'password_reset', '123456', 10);
    const intrus = (pwd) => request(app).post('/api/v1/auth/reset-password').set('X-Forwarded-For', '203.0.113.77').send({ email, newPassword: pwd });
    const st = [];
    for (let i = 0; i < 8; i += 1) st.push((await intrus('Mot-De-L-Intrus-9')).status); // eslint-disable-line no-await-in-loop
    expect(st).toEqual([400, 400, 400, 400, 400, 429, 429, 429]);
    // la vraie personne tape son code puis choisit son mot de passe, depuis une autre adresse internet
    expect((await otp(email, '123456')).status).toBe(200);
    expect((await call('post', '/auth/reset-password', { email, code: '123456', newPassword: 'Le-Vrai-Nouveau-3' })).status).toBe(200);
    expect((await call('post', '/auth/login', { email, password: 'Le-Vrai-Nouveau-3' })).status).toBe(200);
    expect((await call('post', '/auth/login', { email, password: 'Mot-De-L-Intrus-9' })).status).toBe(401);
  });
});

describe('« e-mail d\'abord » (POST /auth/email-first/check) : la rafale ne contourne plus les 5 essais', () => {
  const check = (email, code) => call('post', '/auth/email-first/check', { email, code });
  test('10 codes faux envoyés en même temps : pas plus de 5 essayés, et le bon code est refusé ensuite', async () => {
    const email = newEmail('neuf'); await setCode(email, 'email_first');
    const r = await Promise.all(Array.from({ length: 10 }, (_, i) => check(email, String(700000 + i))));
    expect(r.filter((x) => x.status === 400).length).toBeLessThanOrEqual(5);
    expect(r.filter((x) => x.status === 429).length).toBeGreaterThanOrEqual(5);
    const bon = await check(email, '123456');
    expect(bon.status).toBe(429);
    expect(bon.body.emailProof).toBeUndefined();
  });
  test('le parcours normal : 2 codes faux (il reste 4 puis 3), puis le bon → preuve', async () => {
    const email = newEmail('neuf'); await setCode(email, 'email_first');
    const a = await check(email, '000000'); const b = await check(email, '000001');
    expect([a.status, a.body.left, b.status, b.body.left]).toEqual([400, 4, 400, 3]);
    const ok = await check(email, '123456');
    expect(ok.status).toBe(200);
    expect(ok.body.emailProof).toBeTruthy();
  });
  test('pas de code pour cette adresse : 410, et rien n\'est compté', async () => {
    const email = newEmail('neuf');
    for (let i = 0; i < 8; i += 1) expect((await check(email, '123456')).status).toBe(410); // eslint-disable-line no-await-in-loop
    await setCode(email, 'email_first');
    expect((await check(email, '123456')).status).toBe(200);
  });
});

describe('changement d\'e-mail (POST /users/me/email-change/confirm) : le code a enfin une limite d\'essais', () => {
  const jwt = require('jsonwebtoken');
  const as = (id) => `Bearer ${jwt.sign({ id: String(id), role: 'owner' }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
  const ask = (id, newEmail) => request(app).post('/api/v1/users/me/email-change').set('X-Forwarded-For', nextIp()).set('Authorization', as(id)).send({ newEmail, password: 'Mot-De-Passe-1' });
  const confirm = (id, code) => request(app).post('/api/v1/users/me/email-change/confirm').set('X-Forwarded-For', nextIp()).set('Authorization', as(id)).send({ code });
  const pose = (id, code = '123456') => Owner.updateOne({ _id: id }, { $set: { pendingEmailCodeHash: hashCode(code) } });
  test('les 60 essais de ZOE : 5 refus « code faux », puis 429 — et le bon code attend lui aussi ; le profil garde SON adresse', async () => {
    const moi = await account(newEmail('intrus'), { verified: true }); const cible = newEmail('autrui');
    expect((await ask(moi._id, cible)).status).toBe(200);
    await pose(moi._id);
    const st = [];
    for (let i = 0; i < 12; i += 1) st.push((await confirm(moi._id, String(800000 + i))).status); // eslint-disable-line no-await-in-loop
    expect(st).toEqual([400, 400, 400, 400, 400, 429, 429, 429, 429, 429, 429, 429]);
    const bon = await confirm(moi._id, '123456');
    expect(bon.status).toBe(429);
    expect(bon.body.code).toBe('TOO_MANY_TRIES');
    expect((await Owner.findById(moi._id).lean()).email).toBe(moi.email);
  });
  test('un AUTRE compte qui vise la même adresse partage le compteur (c\'est la boîte qui est comptée)', async () => {
    const a = await account(newEmail('intrus'), { verified: true }); const b = await account(newEmail('intrus'), { verified: true }); const cible = newEmail('autrui');
    await ask(a._id, cible); await pose(a._id);
    for (let i = 0; i < 5; i += 1) expect((await confirm(a._id, '000000')).status).toBe(400); // eslint-disable-line no-await-in-loop
    await ask(b._id, cible); await pose(b._id);
    expect((await confirm(b._id, '123456')).status).toBe(429);
  });
  test('le parcours normal : 2 codes faux puis le bon → l\'adresse change', async () => {
    const moi = await account(newEmail('moi'), { verified: true }); const neuve = newEmail('neuve');
    expect((await ask(moi._id, neuve)).status).toBe(200);
    await pose(moi._id);
    const a = await confirm(moi._id, '000000');
    expect([a.status, a.body.left]).toEqual([400, 4]);
    expect((await confirm(moi._id, '000001')).status).toBe(400);
    expect((await confirm(moi._id, '123456')).status).toBe(200);
    expect((await Owner.findById(moi._id).lean()).email).toBe(neuve);
    expect(T.left('email_change', neuve)).toBe(5);
  });
});
