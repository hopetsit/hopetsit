// 29/12/2026 (BOB, ordre écrit de Daniel : « Oui, ferme-les » ; trouvé par ZOE le même jour) — ANNULER UN ACCÈS DÉJÀ
// DONNÉ. Avant : un jeton de session valait 365 jours et rien ne l'annulait.
//   · COMPTE CRÉÉ D'AVANCE : quelqu'un inscrit l'adresse d'une personne avant elle ; quand elle arrive et prouve sa
//     boîte, il gardait sa session et son mot de passe, et pouvait « changer de profil » vers le sien ;
//   · MOT DE PASSE OUBLIÉ : un jeton d'avant répondait encore, et seul le premier profil prenait le nouveau mot de passe.
// Vraie application, vraie base en mémoire, aucun réseau. Firebase est remplacé par un faux qui rend le jeton décodé voulu.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
// 01/01/2027 (676) — ces essais inscrivent sans preuve pour fabriquer les comptes d'AVANT ; la règle « preuve à toute
// inscription » a ses propres essais (secu676.test.js).
process.env.SIGNUP_PROOF_ALL_676 = 'off';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
for (const k of ['SESSION_CUT_2912', 'SWITCH_GUARD_2912', 'SIGNUP_SIBLING_2912', 'SOCIAL_TOKEN_2912', 'CODE_TRIES_2912', 'ACCOUNT_GONE_2812']) delete process.env[k];

const mockTokens = new Map();
jest.mock('../src/config/firebaseAdmin', () => ({
  auth: () => ({ verifyIdToken: async (t) => { if (!mockTokens.has(t)) throw new Error('bad token'); return mockTokens.get(t); } }),
  messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }),
}));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));
jest.mock('../src/services/emailService', () => { const real = jest.requireActual('../src/services/emailService'); const out = {}; for (const k of Object.keys(real)) out[k] = typeof real[k] === 'function' ? jest.fn(async () => ({ ok: true })) : real[k]; return out; });
jest.setTimeout(120000);

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const dayjs = require('dayjs');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let M; let VC; let SC; let hashCode; let proofOf; let n = 0; let ip = 0;
const BROWSER = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1';
const newEmail = (tag = 'vraie') => { n += 1; return `${tag}-${Date.now()}-${n}@example.test`; };
const nextIp = () => { ip += 1; return `198.19.${Math.floor(ip / 250) % 250}.${(ip % 250) + 1}`; };
const call = (method, path, { body, token, headers = {} } = {}) => {
  let q = request(app)[method](`/api/v1${path}`).set('X-Forwarded-For', nextIp());
  if (token) q = q.set('Authorization', `Bearer ${token}`);
  for (const [k, v] of Object.entries(headers)) q = q.set(k, v);
  return body === undefined ? q : q.send(body);
};
const me = (token) => call('get', '/users/me/benefits', { token });
const login = (email, password, role) => call('post', '/auth/login', { body: { email, password, ...(role ? { role } : {}) } });
const signup = (role, email, password, { proof, headers } = {}) => call('post', '/auth/signup', { headers, body: { role, user: { name: 'Quelqu’un', email, password, city: 'Paris', country: 'FR' }, ...(proof ? { emailProof: proof } : {}) } });
const idOf = (t) => { const d = t ? jwt.decode(t) : null; return d ? `${d.role}:${d.id}` : null; };
const doc = (role, id) => M[role].findById(id).lean();
const INTRUS = 'Mot-De-Passe-De-L-Intrus-9';
const VRAIE = 'Mot-De-Passe-De-La-Vraie-1';
/** L'intrus inscrit d'avance l'adresse de quelqu'un (sans en-tête : aucune preuve demandée). Rend son jeton et son profil. */
const preRegister = async (role, email) => { const r = await signup(role, email, INTRUS); expect(r.status).toBe(201); return { token: r.body.token, id: String(r.body.user.id || r.body.user._id) }; };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  M = { owner: require('../src/models/Owner'), sitter: require('../src/models/Sitter'), walker: require('../src/models/Walker') };
  VC = require('../src/models/VerificationCode'); SC = require('../src/utils/sessionCut2912');
  hashCode = require('../src/utils/code').hashCode; proofOf = require('../src/utils/emailProof1711').signEmailProof;
}, 120000);
afterAll(async () => { for (const k of ['SESSION_CUT_2912', 'SWITCH_GUARD_2912']) delete process.env[k]; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { for (const k of ['SESSION_CUT_2912', 'SWITCH_GUARD_2912']) delete process.env[k]; require('../src/utils/codeTries2912').resetAll(); });

describe('un jeton d\'avant la coupure ne vaut plus rien', () => {
  test('fonction pure : avant → coupé ; après → bon ; à la milliseconde ; vieux jeton sans milliseconde → lu à la seconde', () => {
    const at = new Date('2026-12-29T10:00:00.500Z'); const d = { sessionsValidAfter: at }; const ms = at.getTime();
    expect(SC.isRevoked({ iat: 1, iatMs: ms - 1 }, d)).toBe(true);
    expect(SC.isRevoked({ iat: 1, iatMs: ms }, d)).toBe(false);
    expect(SC.isRevoked({ iat: 1, iatMs: ms + 1 }, d)).toBe(false);
    // vieux jeton (avant le 29/12) : seconde seulement, prise à son début → celui de la seconde de la coupure est coupé
    expect(SC.isRevoked({ iat: Math.floor(ms / 1000) }, d)).toBe(true);
    expect(SC.isRevoked({ iat: Math.floor(ms / 1000) + 1 }, d)).toBe(false);
    expect(SC.isRevoked({ iat: Math.floor(ms / 1000) - 3600 }, d)).toBe(true);
    for (const p of [{}, null, undefined, { iat: 'x' }]) expect(SC.isRevoked(p, d)).toBe(true); // sans date : coupé
    for (const none of [null, undefined, {}, { sessionsValidAfter: null }, { sessionsValidAfter: 'pas une date' }]) expect(SC.isRevoked({ iat: 1 }, none)).toBe(false);
    process.env.SESSION_CUT_2912 = 'off';
    expect(SC.isRevoked({ iat: 1 }, d)).toBe(false);
  });

  test('routes : le jeton d\'avant répond 401 SESSION_REVOKED, celui d\'après 200 ; les autres comptes ne sont pas touchés', async () => {
    const a = await M.owner.create({ name: 'A', email: newEmail(), password: VRAIE, verified: true });
    const b = await M.owner.create({ name: 'B', email: newEmail(), password: VRAIE, verified: true });
    const la = await login(a.email, VRAIE); const lb = await login(b.email, VRAIE);
    expect((await me(la.body.token)).status).toBe(200);
    const r = await SC.cut([{ role: 'owner', id: a._id }], { why: 'test' });
    expect(r.cut).toEqual([{ role: 'owner', id: String(a._id) }]);
    const refuse = await me(la.body.token);
    expect(refuse.status).toBe(401);
    expect(refuse.body).toEqual({ error: 'Invalid or expired authorization token.', code: 'SESSION_REVOKED' });
    expect((await me(lb.body.token)).status).toBe(200);
    const apres = await login(a.email, VRAIE); // le mot de passe n'a pas été touché ici
    expect((await me(apres.body.token)).status).toBe(200);
    // /auth/refresh avec un jeton coupé : refusé, aucun jeton neuf
    const rf = await call('post', '/auth/refresh', { token: la.body.token });
    expect(rf.status).toBe(401); expect(rf.body.token).toBeUndefined();
  });

  test('un jeton se rafraîchit, puis une coupure : le jeton rafraîchi AVANT est coupé lui aussi', async () => {
    const a = await M.owner.create({ name: 'A', email: newEmail(), password: VRAIE, verified: true });
    const l = await login(a.email, VRAIE);
    const rf = await call('post', '/auth/refresh', { token: l.body.token });
    expect(rf.status).toBe(200);
    await SC.cut([{ role: 'owner', id: a._id }], { why: 'test' });
    expect((await me(rf.body.token)).status).toBe(401);
    expect((await me(l.body.token)).status).toBe(401);
  });

  test('temps réel : à l\'entrée, un jeton d\'avant est « revoked », un jeton d\'après « ok »', async () => {
    const S = require('../src/sockets');
    const a = await M.sitter.create({ name: 'A', email: newEmail(), password: VRAIE, verified: true });
    const old = jwt.decode((await login(a.email, VRAIE)).body.token);
    await SC.cut([{ role: 'sitter', id: a._id }], { why: 'test' });
    const fresh = jwt.decode((await login(a.email, VRAIE)).body.token);
    const user = { id: String(a._id), role: 'sitter' };
    expect(await S.socketAccountState2812(user, old)).toBe('revoked');
    expect(await S.socketAccountState2812(user, fresh)).toBe('ok');
    expect(await S.socketAccountState2812(user)).toBe('ok'); // balayage périodique : sans jeton, seul le statut est lu
  });

  test('jeton à usage unique demandé AVANT la coupure, échangé APRÈS : refusé (avant : il rouvrait la porte toutes les minutes)', async () => {
    const a = await M.owner.create({ name: 'A', email: newEmail(), password: VRAIE, verified: true });
    const l = await login(a.email, VRAIE);
    const ott = await call('post', '/auth/one-time-token', { token: l.body.token });
    expect(ott.status).toBe(200);
    const brut = ott.body.token || ott.body.oneTimeToken || ott.body.ott;
    expect(brut).toBeTruthy();
    await SC.cut([{ role: 'owner', id: a._id }], { why: 'test' });
    const ex = await call('post', '/auth/exchange', { body: { token: brut } });
    expect(ex.status).toBe(401);
    expect(ex.body.code).toBe('SESSION_REVOKED');
    expect(ex.body.token).toBeUndefined();
  });

  test('jeton à usage unique, parcours normal : l\'échange rend une session qui marche, avant comme après une ancienne coupure', async () => {
    const a = await M.owner.create({ name: 'A', email: newEmail(), password: VRAIE, verified: true });
    await SC.cut([{ role: 'owner', id: a._id }], { why: 'ancienne coupure' });
    await new Promise((r) => setTimeout(r, 1200)); // le jeton à usage unique est daté une seconde avant sa création
    const l = await login(a.email, VRAIE);
    const ott = await call('post', '/auth/one-time-token', { token: l.body.token });
    const brut = ott.body.token || ott.body.oneTimeToken || ott.body.ott;
    const ex = await call('post', '/auth/exchange', { body: { token: brut } });
    expect(ex.status).toBe(200);
    expect((await me(ex.body.token)).status).toBe(200);
  });

  test('la coupure ferme tout de suite les connexions en temps réel de chaque profil coupé', async () => {
    const emitter = require('../src/sockets/emitter');
    const spy = jest.spyOn(emitter, 'disconnectUser2812').mockImplementation(() => {});
    const a = await M.owner.create({ name: 'A', email: newEmail(), password: VRAIE, verified: true });
    const b = await M.walker.create({ name: 'B', email: newEmail(), password: VRAIE, verified: true });
    await SC.cut([{ role: 'owner', id: a._id }, { role: 'walker', id: b._id }, { role: 'sitter', id: new mongoose.Types.ObjectId() }], { why: 'test' });
    expect(spy.mock.calls).toEqual([['owner', String(a._id)], ['walker', String(b._id)]]); // le profil introuvable n'est pas compté
    spy.mockRestore();
  });

  test('mot de passe « au hasard » : différent à chaque coupure, et personne ne peut le deviner', async () => {
    const bcrypt = require('bcryptjs');
    const a = await M.owner.create({ name: 'A', email: newEmail(), password: VRAIE, verified: true });
    const b = await M.owner.create({ name: 'B', email: newEmail(), password: VRAIE, verified: true });
    await SC.cut([{ role: 'owner', id: a._id }], { random: true, why: 'test' });
    await SC.cut([{ role: 'owner', id: b._id }], { random: true, why: 'test' });
    const ha = (await M.owner.findById(a._id)).password; const hb = (await M.owner.findById(b._id)).password;
    expect(ha).not.toBe(hb);
    for (const guess of [VRAIE, '', 'coupe_', 'coupe_toujours_le_meme']) { expect(await bcrypt.compare(guess, ha)).toBe(false); expect(await bcrypt.compare(guess, hb)).toBe(false); }
    expect((await login(a.email, VRAIE)).status).toBe(401);
    // un même mot de passe posé sur deux profils donne le MÊME accès aux deux (une seule personne)
    await SC.cut([{ role: 'owner', id: a._id }, { role: 'owner', id: b._id }], { password: 'Choisi-4', why: 'test' });
    expect((await login(a.email, 'Choisi-4')).status).toBe(200);
    expect((await login(b.email, 'Choisi-4')).status).toBe(200);
  });

  test('le jeton d\'une connexion est daté du DÉBUT du contrôle (avant la lecture du compte), pas de la signature', async () => {
    const a = await M.owner.create({ name: 'A', email: newEmail(), password: VRAIE, verified: true });
    const t0 = Date.now();
    const l = await login(a.email, VRAIE);
    const t1 = Date.now();
    const { iatMs } = jwt.decode(l.body.token);
    expect(iatMs).toBeGreaterThanOrEqual(t0);
    expect(iatMs).toBeLessThanOrEqual(t1);
    // la comparaison du mot de passe (bcrypt, coût 12) prend l'essentiel du temps : le jeton est daté d'avant elle
    expect(iatMs - t0).toBeLessThan(t1 - iatMs);
    // même chose pour un compte jamais confirmé (l'autre branche de la connexion)
    const b = await M.owner.create({ name: 'B', email: newEmail(), password: VRAIE, verified: false });
    const u0 = Date.now(); const lb = await login(b.email, VRAIE); const u1 = Date.now();
    const ib = jwt.decode(lb.body.token).iatMs;
    expect(ib - u0).toBeLessThan(u1 - ib);
  });

  test('le champ ne sort pas dans une fiche publique', async () => {
    const { sanitizeUser } = require('../src/utils/sanitize');
    const a = await M.sitter.create({ name: 'A', email: newEmail(), password: VRAIE, verified: true, sessionsValidAfter: new Date() });
    expect(Object.keys(sanitizeUser(await M.sitter.findById(a._id)))).not.toContain('sessionsValidAfter');
  });

  test('coupe-circuit SESSION_CUT_2912=off : rien n\'est coupé, rien n\'est écrit', async () => {
    process.env.SESSION_CUT_2912 = 'off';
    const a = await M.owner.create({ name: 'A', email: newEmail(), password: VRAIE, verified: true });
    const l = await login(a.email, VRAIE);
    const r = await SC.cut([{ role: 'owner', id: a._id }], { password: 'autre', why: 'test' });
    expect(r.skipped).toBe('off');
    expect((await doc('owner', a._id)).sessionsValidAfter || null).toBeNull();
    expect((await me(l.body.token)).status).toBe(200);
    expect((await login(a.email, VRAIE)).status).toBe(200);
  });
});

describe('compte créé d\'avance : la vraie personne arrive, l\'intrus perd tout', () => {
  test('MÊME profil, repris avec la preuve de la boîte : l\'ancien jeton et l\'ancien mot de passe de l\'intrus sont morts', async () => {
    const email = newEmail();
    const intrus = await preRegister('owner', email);
    expect((await me(intrus.token)).status).toBe(200);
    const vraie = await signup('owner', email, VRAIE, { proof: proofOf(email), headers: { 'X-App-Version': 'web' } });
    expect(vraie.status).toBe(200);
    expect(idOf(vraie.body.token)).toBe(`owner:${intrus.id}`); // c'est le même profil, repris
    expect((await me(vraie.body.token)).status).toBe(200);
    expect((await me(intrus.token)).status).toBe(401);
    expect((await login(email, INTRUS)).status).toBe(401);
    expect((await login(email, VRAIE)).status).toBe(200);
    expect((await call('post', '/auth/refresh', { token: intrus.token })).status).toBe(401);
  });

  test('AUTRE profil créé avec la preuve : le profil de l\'intrus prend le mot de passe de la vraie personne, son jeton est mort, il ne peut plus « changer de profil »', async () => {
    const email = newEmail();
    const intrus = await preRegister('owner', email);
    const vraie = await signup('sitter', email, VRAIE, { proof: proofOf(email), headers: { 'X-App-Version': 'web' } });
    expect(vraie.status).toBe(201);
    const sitterId = String(vraie.body.user.id || vraie.body.user._id);
    expect((await me(intrus.token)).status).toBe(401);
    expect((await login(email, INTRUS, 'owner')).status).toBe(401);
    const sw = await call('post', '/users/switch-role', { token: intrus.token, body: { targetRole: 'sitter' } });
    expect(sw.status).toBe(401);
    expect(sw.body.token).toBeUndefined();
    // la vraie personne, elle, a tout : son profil gardien, et l'ancien profil avec SON mot de passe
    expect((await me(vraie.body.token)).status).toBe(200);
    const lo = await login(email, VRAIE, 'owner');
    expect(lo.status).toBe(200);
    expect(idOf(lo.body.token)).toBe(`owner:${intrus.id}`);
    const back = await call('post', '/users/switch-role', { token: lo.body.token, body: { targetRole: 'sitter' } });
    expect(back.status).toBe(200);
    expect(idOf(back.body.token)).toBe(`sitter:${sitterId}`);
  });

  test('l\'intrus se reconnecte EN BOUCLE pendant que la vraie personne arrive : aucun de ses jetons ne survit', async () => {
    const email = newEmail();
    await preRegister('owner', email);
    const boucle = Array.from({ length: 6 }, () => login(email, INTRUS));
    const vraie = signup('owner', email, VRAIE, { proof: proofOf(email), headers: { 'X-App-Version': 'web' } });
    const [v, ...ls] = await Promise.all([vraie, ...boucle, ...Array.from({ length: 6 }, () => login(email, INTRUS))]);
    expect(v.status).toBe(200);
    const jetons = ls.filter((l) => l.status === 200).map((l) => l.body.token);
    for (const t of jetons) expect((await me(t)).status).toBe(401); // eslint-disable-line no-await-in-loop
    expect((await login(email, INTRUS)).status).toBe(401);
    expect((await me(v.body.token)).status).toBe(200);
  });

  // Contrôle de ZOE (29/12) : un profil « confirmé » a pu l'être sans que son créateur lise la boîte (la vraie personne
  // a cliqué le lien d'activation d'un compte qu'elle n'avait pas créé). À une inscription AVEC la preuve, TOUS les
  // profils que l'adresse avait déjà prennent le mot de passe choisi et leurs accès d'avant sont coupés.
  test('profil de l\'intrus devenu « confirmé » par un clic de la vraie personne, puis elle crée un AUTRE profil avec la preuve : l\'intrus perd tout quand même', async () => {
    const email = newEmail();
    const intrus = await preRegister('owner', email);
    await M.owner.updateOne({ _id: intrus.id }, { $set: { verified: true } }); // le clic du lien d'activation
    const vraie = await signup('sitter', email, VRAIE, { proof: proofOf(email), headers: { 'X-App-Version': 'web' } });
    expect(vraie.status).toBe(201);
    expect((await me(intrus.token)).status).toBe(401);
    expect((await login(email, INTRUS, 'owner')).status).toBe(401);
    expect((await call('post', '/users/switch-role', { token: intrus.token, body: { targetRole: 'sitter' } })).status).toBe(401);
    expect((await me(vraie.body.token)).status).toBe(200);
  });

  test('deux autres profils sous l\'adresse (un confirmé, un jamais confirmé) : les DEUX sont coupés et prennent le mot de passe choisi', async () => {
    const email = newEmail();
    await M.owner.create({ name: 'A', email, password: 'Ancien-Owner-1', verified: true });
    await M.walker.create({ name: 'A', email, password: 'Ancien-Walker-3', verified: false });
    const to = (await login(email, 'Ancien-Owner-1', 'owner')).body.token; const tw = (await login(email, 'Ancien-Walker-3', 'walker')).body.token;
    const r = await signup('sitter', email, VRAIE, { proof: proofOf(email), headers: { 'X-App-Version': 'web' } });
    expect(r.status).toBe(201);
    expect((await me(to)).status).toBe(401);
    expect((await me(tw)).status).toBe(401);
    for (const [role, old] of [['owner', 'Ancien-Owner-1'], ['walker', 'Ancien-Walker-3']]) {
      expect((await login(email, old, role)).status).toBe(401); // eslint-disable-line no-await-in-loop
      expect((await login(email, VRAIE, role)).status).toBe(200); // eslint-disable-line no-await-in-loop
    }
    expect((await me(r.body.token)).status).toBe(200);
  });

  test('sans la preuve, rien de tout cela n\'arrive (l\'inscription est refusée, personne n\'est déconnecté)', async () => {
    const email = newEmail();
    await M.owner.create({ name: 'Elle', email, password: 'Son-Premier-Mot-De-Passe-5', verified: true });
    const l = await login(email, 'Son-Premier-Mot-De-Passe-5');
    expect((await signup('sitter', email, INTRUS)).status).toBe(409);
    expect((await me(l.body.token)).status).toBe(200);
    expect((await login(email, 'Son-Premier-Mot-De-Passe-5', 'owner')).status).toBe(200);
    expect((await M.owner.findOne({ email }).lean()).sessionsValidAfter || null).toBeNull();
  });

  test('« Continuer avec Google » sur un compte créé d\'avance : l\'intrus perd jeton et mot de passe ; une 2e connexion Google ne recoupe rien', async () => {
    const email = newEmail();
    const intrus = await preRegister('owner', email);
    mockTokens.set('g1', { uid: 'uid-g1', email, email_verified: true, name: 'Vraie', firebase: { sign_in_provider: 'google.com' } });
    const g = await call('post', '/auth/google', { body: { idToken: 'g1' } });
    expect(g.status).toBe(200);
    expect(idOf(g.body.token)).toBe(`owner:${intrus.id}`);
    expect((await me(g.body.token)).status).toBe(200);
    expect((await me(intrus.token)).status).toBe(401);
    expect((await login(email, INTRUS)).status).toBe(401);
    const d1 = await doc('owner', intrus.id);
    expect(d1.verified).toBe(true);
    const g2 = await call('post', '/auth/google', { body: { idToken: 'g1' } });
    expect(g2.status).toBe(200);
    expect(String((await doc('owner', intrus.id)).sessionsValidAfter)).toBe(String(d1.sessionsValidAfter));
    expect((await me(g.body.token)).status).toBe(200); // la 1re session Google de la vraie personne tient toujours
  });

  test('« Continuer avec Apple » : même chose, y compris pour un AUTRE profil jamais confirmé de la même adresse', async () => {
    const email = newEmail();
    const a = await preRegister('owner', email);
    // un 2e profil jamais confirmé sous la même adresse (posé en base : l'inscription ne le permet plus)
    const w = await M.walker.create({ name: 'Intrus', email, password: INTRUS, verified: false });
    const wl = await login(email, INTRUS, 'walker');
    mockTokens.set('a1', { uid: 'uid-a1', email, email_verified: true, firebase: { sign_in_provider: 'apple.com' } });
    const r = await call('post', '/auth/apple', { body: { idToken: 'a1', role: 'owner' } });
    expect(r.status).toBe(200);
    expect((await me(a.token)).status).toBe(401);
    expect((await me(wl.body.token)).status).toBe(401);
    expect((await login(email, INTRUS, 'walker')).status).toBe(401);
    expect((await doc('walker', w._id)).verified).toBe(true);
  });

  test('demande publiée par le site avec la preuve, sur un compte créé d\'avance : l\'intrus perd jeton et mot de passe', async () => {
    const email = newEmail();
    const intrus = await preRegister('owner', email);
    const D = (k) => new Date(Date.now() + k * 86400000).toISOString().slice(0, 10);
    const r = await request(app).post('/api/v1/ad-leads/site').set('User-Agent', BROWSER).set('X-Forwarded-For', nextIp()).set('Origin', 'https://www.hopetsit.com').set('X-App-Version', 'web')
      .send({ email, firstName: 'Camille', service: 'garde', animal: 'chien', city: 'Zone test', postalCode: '75015', lat: -35, lng: -30, country: 'FR', lang: 'fr', startDate: D(14), endDate: D(17), campaign: 'paris_owners', page: '/garde-animaux/paris', emailProof: proofOf(email) });
    expect(r.status).toBe(200);
    expect(idOf(r.body.token)).toBe(`owner:${intrus.id}`);
    expect((await me(r.body.token)).status).toBe(200);
    expect((await me(intrus.token)).status).toBe(401);
    expect((await login(email, INTRUS)).status).toBe(401);
  });

  test('demande du site sur un compte DÉJÀ confirmé : rien n\'est coupé, son mot de passe reste le sien', async () => {
    const email = newEmail();
    await M.owner.create({ name: 'Elle', email, password: VRAIE, verified: true });
    const l = await login(email, VRAIE);
    const D = (k) => new Date(Date.now() + k * 86400000).toISOString().slice(0, 10);
    const r = await request(app).post('/api/v1/ad-leads/site').set('User-Agent', BROWSER).set('X-Forwarded-For', nextIp()).set('Origin', 'https://www.hopetsit.com').set('X-App-Version', 'web')
      .send({ email, firstName: 'Camille', service: 'garde', animal: 'chien', city: 'Zone test', postalCode: '75015', lat: -35, lng: -30, country: 'FR', lang: 'fr', startDate: D(14), endDate: D(17), campaign: 'paris_owners', page: '/garde-animaux/paris', emailProof: proofOf(email) });
    expect(r.status).toBe(200);
    expect((await me(l.body.token)).status).toBe(200);
    expect((await login(email, VRAIE)).status).toBe(200);
    expect((await M.owner.findOne({ email }).lean()).sessionsValidAfter || null).toBeNull();
  });
});

describe('mot de passe refait : pour toute la personne, et les accès d\'avant sont coupés', () => {
  const reset = async (email, newPassword) => {
    expect((await call('post', '/auth/forgot-password', { body: { email } })).status).toBe(200);
    await VC.findOneAndUpdate({ email, purpose: 'password_reset' }, { email, purpose: 'password_reset', code: hashCode('123456'), expiresAt: dayjs().add(10, 'minute').toDate(), verified: false }, { upsert: true });
    expect((await call('post', '/auth/verify-password-reset-otp', { body: { email, code: '123456' } })).status).toBe(200);
    return call('post', '/auth/reset-password', { body: { email, code: '123456', newPassword } });
  };
  test('trois profils aux mots de passe différents : après « mot de passe oublié », les trois prennent le nouveau, et leurs trois jetons d\'avant sont morts', async () => {
    const email = newEmail();
    await M.owner.create({ name: 'P', email, password: 'Ancien-Owner-1', verified: true });
    await M.sitter.create({ name: 'P', email, password: 'Ancien-Sitter-2', verified: true });
    await M.walker.create({ name: 'P', email, password: 'Ancien-Walker-3', verified: false });
    const avant = { owner: (await login(email, 'Ancien-Owner-1', 'owner')).body.token, sitter: (await login(email, 'Ancien-Sitter-2', 'sitter')).body.token, walker: (await login(email, 'Ancien-Walker-3', 'walker')).body.token };
    for (const t of Object.values(avant)) expect((await me(t)).status).toBe(200); // eslint-disable-line no-await-in-loop
    expect((await reset(email, 'Tout-Nouveau-Mot-De-Passe-7')).status).toBe(200);
    for (const t of Object.values(avant)) expect((await me(t)).status).toBe(401); // eslint-disable-line no-await-in-loop
    for (const [role, old] of [['owner', 'Ancien-Owner-1'], ['sitter', 'Ancien-Sitter-2'], ['walker', 'Ancien-Walker-3']]) {
      expect((await login(email, old, role)).status).toBe(401); // eslint-disable-line no-await-in-loop
      const l = await login(email, 'Tout-Nouveau-Mot-De-Passe-7', role); // eslint-disable-line no-await-in-loop
      expect(l.status).toBe(200);
      expect((await me(l.body.token)).status).toBe(200); // eslint-disable-line no-await-in-loop
    }
  });
  test('compte créé d\'avance, puis la vraie personne refait le mot de passe : l\'intrus est dehors', async () => {
    const email = newEmail();
    const intrus = await preRegister('sitter', email);
    expect((await reset(email, VRAIE)).status).toBe(200);
    expect((await me(intrus.token)).status).toBe(401);
    expect((await login(email, INTRUS)).status).toBe(401);
    expect((await login(email, VRAIE)).status).toBe(200);
  });
  test('coupe-circuit : comme avant (seul le premier profil change, les jetons d\'avant tiennent)', async () => {
    process.env.SESSION_CUT_2912 = 'off';
    const email = newEmail();
    await M.owner.create({ name: 'P', email, password: 'Ancien-Owner-1', verified: true });
    await M.sitter.create({ name: 'P', email, password: 'Ancien-Sitter-2', verified: true });
    const t = (await login(email, 'Ancien-Sitter-2', 'sitter')).body.token;
    expect((await reset(email, 'Nouveau-8')).status).toBe(200);
    expect((await me(t)).status).toBe(200);
    expect((await login(email, 'Ancien-Sitter-2', 'sitter')).status).toBe(200);
    expect((await login(email, 'Nouveau-8', 'owner')).status).toBe(200);
  });
});

describe('changement de profil : une adresse commune ne suffit plus quand le profil courant n\'a jamais été confirmé', () => {
  const tok = (id, role) => jwt.sign({ id: String(id), role, iatMs: Date.now() }, process.env.JWT_SECRET, { expiresIn: '1h' });
  const sw = (id, role, target) => call('post', '/users/switch-role', { token: tok(id, role), body: { targetRole: target } });
  test('profil jamais confirmé + profil d\'une autre origine sous la même adresse : 403 EMAIL_NOT_VERIFIED, aucun jeton', async () => {
    const email = newEmail();
    const victime = await M.owner.create({ name: 'Victime', email, password: VRAIE, verified: true, mobile: '+33600000001' });
    const intrus = await M.sitter.create({ name: 'Intrus', email, password: INTRUS, verified: false });
    const r = await sw(intrus._id, 'sitter', 'owner');
    expect(r.status).toBe(403);
    expect(r.body).toEqual({ error: 'Please verify your email to continue.', code: 'EMAIL_NOT_VERIFIED' });
    expect(JSON.stringify(r.body)).not.toContain('+33600000001');
    // même refus vers un profil lui aussi jamais confirmé : ce n'est pas le sien
    const autre = await M.walker.create({ name: 'Autre', email, password: 'x'.repeat(12), verified: false });
    expect((await sw(intrus._id, 'sitter', 'walker')).status).toBe(403);
    expect(String((await doc('owner', victime._id)).updatedAt)).toBe(String(victime.updatedAt));
    expect(autre).toBeTruthy();
  });
  test('profils RELIÉS (créés par « Mes profils », lien oldId) : le changement marche même si le courant n\'est pas confirmé', async () => {
    const email = newEmail();
    const o = await M.owner.create({ name: 'Elle', email, password: VRAIE, verified: false });
    const cree = await sw(o._id, 'owner', 'sitter'); // crée son profil gardien, relié
    expect(cree.status).toBe(200);
    const sitterId = jwt.decode(cree.body.token).id;
    const retour = await sw(sitterId, 'sitter', 'owner');
    expect(retour.status).toBe(200);
    expect(idOf(retour.body.token)).toBe(`owner:${String(o._id)}`);
    const encore = await sw(o._id, 'owner', 'sitter');
    expect(encore.status).toBe(200);
    expect(idOf(encore.body.token)).toBe(`sitter:${sitterId}`);
  });
  test('vieux compte : le profil d\'origine n\'a PAS de champ oldId, l\'autre pointe vers lui → relié quand même', async () => {
    const email = newEmail();
    const oid = new mongoose.Types.ObjectId();
    await M.owner.collection.insertOne({ _id: oid, name: 'Ancienne', email, password: 'x', verified: false, status: 'active', createdAt: new Date(), updatedAt: new Date() });
    const sid = new mongoose.Types.ObjectId();
    await M.sitter.collection.insertOne({ _id: sid, name: 'Ancienne', email, password: 'x', verified: false, status: 'active', oldId: oid, createdAt: new Date(), updatedAt: new Date() });
    expect((await M.owner.findById(oid).lean()).oldId).toBeUndefined();
    const r = await sw(sid, 'sitter', 'owner');
    expect(r.status).toBe(200);
    expect(idOf(r.body.token)).toBe(`owner:${String(oid)}`);
  });

  test('profil courant CONFIRMÉ : le changement vers un profil de la même adresse marche comme avant', async () => {
    const email = newEmail();
    const o = await M.owner.create({ name: 'Elle', email, password: VRAIE, verified: true });
    const s = await M.sitter.create({ name: 'Elle', email, password: VRAIE, verified: true });
    const r = await sw(o._id, 'owner', 'sitter');
    expect(r.status).toBe(200);
    expect(idOf(r.body.token)).toBe(`sitter:${String(s._id)}`);
  });
  test('pas de profil cible : un profil jamais confirmé crée toujours son 2e profil (lui aussi non confirmé)', async () => {
    const email = newEmail();
    const o = await M.owner.create({ name: 'Elle', email, password: VRAIE, verified: false });
    const r = await sw(o._id, 'owner', 'walker');
    expect(r.status).toBe(200);
    expect((await M.walker.findOne({ email }).lean()).verified).toBe(false);
  });
  test('coupe-circuit SWITCH_GUARD_2912=off : comme avant', async () => {
    process.env.SWITCH_GUARD_2912 = 'off';
    const email = newEmail();
    const v = await M.owner.create({ name: 'Victime', email, password: VRAIE, verified: true });
    const i = await M.sitter.create({ name: 'Intrus', email, password: INTRUS, verified: false });
    const r = await sw(i._id, 'sitter', 'owner');
    expect(r.status).toBe(200);
    expect(idOf(r.body.token)).toBe(`owner:${String(v._id)}`);
  });
});

describe('page de remerciement de la pub (POST /ad-leads/thanks/confirm) : aucune session pour un compte qui existait déjà', () => {
  const thanks = (email) => request(app).post('/api/v1/ad-leads/thanks/confirm').set('User-Agent', BROWSER).set('X-Forwarded-For', nextIp()).set('Origin', 'https://www.hopetsit.com').send({ email });
  const lead = (email) => require('../src/models/AdLead2210').create({ metaLeadId: `meta-${Date.now()}-${Math.random()}`, email, city: 'Zone test', firstName: 'Intrus', lat: -35, lng: -30, country: 'FR', lang: 'fr', service: 'garde', animal: 'chien', quand: 'plus_tard' });
  beforeEach(() => { delete process.env.THANKS_GUARD_2912; try { require('../src/routes/adLeadsThanks0511')._resetForTest(); } catch (_) { /* rien */ } });
  afterAll(() => { delete process.env.THANKS_GUARD_2912; });

  test('propriétaire existant et confirmé : quelqu\'un remplit le formulaire Meta avec SON adresse → « en attente », aucune session, rien publié', async () => {
    const email = newEmail('victime');
    const v = await M.owner.create({ name: 'Victime', email, password: VRAIE, verified: true, mobile: '+33600000001', address: '1 rue Secrète' });
    await new Promise((r) => setTimeout(r, 15));
    await lead(email);
    const r = await thanks(email);
    expect(r.status).toBe(202);
    expect(r.body).toEqual({ pending: true });
    expect(JSON.stringify(r.body)).not.toMatch(/token|leadId|rue Secrète/);
    expect(await require('../src/models/Post').countDocuments({ ownerId: v._id })).toBe(0);
    expect(String((await M.owner.findById(v._id).lean()).updatedAt)).toBe(String(v.updatedAt));
  });

  test('personne qui n\'a qu\'un profil gardien (ou promeneur) : aucun profil propriétaire « confirmé » n\'est créé à son adresse', async () => {
    for (const role of ['sitter', 'walker']) {
      const email = newEmail('victime');
      await M[role].create({ name: 'Victime', email, password: VRAIE, verified: true });
      await lead(email); // eslint-disable-line no-await-in-loop
      const r = await thanks(email); // eslint-disable-line no-await-in-loop
      expect(r.status).toBe(202);
      expect(r.body.token).toBeUndefined();
      expect(await M.owner.countDocuments({ email })).toBe(0); // eslint-disable-line no-await-in-loop
    }
  });

  test('compte propriétaire jamais confirmé mais créé AVANT le contact (inscrit par mot de passe) : pas de session non plus', async () => {
    const email = newEmail('ancien');
    await M.owner.create({ name: 'Ancien', email, password: VRAIE, verified: false });
    await new Promise((r) => setTimeout(r, 15));
    await lead(email);
    const r = await thanks(email);
    expect(r.status).toBe(202);
    expect((await M.owner.findOne({ email }).lean()).verified).toBe(false); // l'appui ne « confirme » pas ce compte
  });

  test('contact tout neuf (aucun compte) : comme avant — demande publiée, session du compte né de ce contact ; 2e appui : la même', async () => {
    const email = newEmail('neuf');
    await lead(email);
    const r = await thanks(email);
    expect(r.status).toBe(200);
    expect(r.body.token).toBeTruthy();
    expect(r.body.existing).toBe(false);
    const owner = await M.owner.findOne({ email }).lean();
    expect(idOf(r.body.token)).toBe(`owner:${String(owner._id)}`);
    const r2 = await thanks(email);
    expect(r2.status).toBe(200);
    expect(r2.body.existing).toBe(true);
    expect(idOf(r2.body.token)).toBe(`owner:${String(owner._id)}`);
  });

  test('coupe-circuit THANKS_GUARD_2912=off : comme avant (la session du compte existant est rendue : retour arrière, PAS un mode sûr)', async () => {
    process.env.THANKS_GUARD_2912 = 'off';
    const email = newEmail('victime');
    const v = await M.owner.create({ name: 'Victime', email, password: VRAIE, verified: true });
    await new Promise((r) => setTimeout(r, 15));
    await lead(email);
    const r = await thanks(email);
    expect(r.status).toBe(200);
    expect(idOf(r.body.token)).toBe(`owner:${String(v._id)}`);
  });
});
