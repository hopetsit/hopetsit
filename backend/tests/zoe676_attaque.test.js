// ZOE (01/01/2027, contrôle du build 676) — inscription par le VRAI parcours (code reçu, code tapé, compte), en-têtes
// étranges ; téléphone coupé : à qui part VRAIMENT une notification ; « Tu cherches toujours ? » attaqué par l'application
// entière. Base en mémoire, aucun réseau.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.POSTAL_GEOCODE = 'off';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
const mockPushed = []; const mockMails = []; const mockTok = new Map();
jest.mock('../src/config/firebaseAdmin', () => ({
  auth: () => ({ verifyIdToken: async (t) => { if (!mockTok.has(t)) throw new Error('bad'); return mockTok.get(t); } }),
  messaging: () => ({ send: async (m) => { mockPushed.push(m.token); return 'x'; }, sendEachForMulticast: async (m) => { mockPushed.push(...m.tokens); return { successCount: m.tokens.length, failureCount: 0, responses: m.tokens.map(() => ({ success: true })) }; } }),
}));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));
jest.mock('../src/services/emailService', () => { const real = jest.requireActual('../src/services/emailService'); const out = {}; for (const k of Object.keys(real)) out[k] = typeof real[k] === 'function' ? jest.fn(async (...a) => { mockMails.push(a); return { ok: true }; }) : real[k]; return out; });
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters());
const request = require('supertest'); const mongoose = require('mongoose'); const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');
jest.setTimeout(120000);
let mongo; let app; const M = {}; let n = 0;
const ROLES = ['owner', 'sitter', 'walker']; const PWD = 'Mot-De-Passe-1'; const NEUF = 'Nouveau-Passe-2';
const call = (method, path, { body, token, v } = {}) => { let q = request(app)[method](`/api/v1${path}`); if (token) q = q.set('Authorization', `Bearer ${token}`); if (v !== undefined) q = q.set('X-App-Version', v); return body === undefined ? q : q.send(body); };
const mail = () => { n += 1; return `zoe676.${n}@example.org`; };
beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } }); await mongoose.connect(mongo.getUri());
  app = await new Promise((ok) => { const s = require('http').createServer(require('../src/app')).listen(0, '127.0.0.1', () => ok(s)); });
  for (const [k, f] of [['owner', 'Owner'], ['sitter', 'Sitter'], ['walker', 'Walker'], ['Post', 'Post'], ['App', 'Application']]) M[k] = require(`../src/models/${f}`);
}, 120000);
afterAll(async () => { await new Promise((r) => { app.close(r); app.closeAllConnections(); }); await mongoose.disconnect(); await mongo.stop(); }, 60000);

// Le parcours exact de l'app 675 et du site : envoyer, lire le code dans l'e-mail, le taper, créer.
async function realSignup(role, v, { typed, userMail } = {}) {
  const email = mail(); mockMails.length = 0;
  const s = await call('post', '/auth/email-first/send', { v, body: { email: typed ? typed(email) : email, lang: 'fr' } });
  expect({ v, s: s.status, b: s.body.ok }).toEqual({ v, s: 200, b: true });
  const code = String(mockMails.find((m) => m[0] === email)[1]).slice(0, 6);
  const c = await call('post', '/auth/email-first/check', { v, body: { email, code } }); expect(c.status).toBe(200);
  const r = await call('post', '/auth/signup', { v, body: { role, emailProof: c.body.emailProof, user: { name: 'Léa', email: userMail ? userMail(email) : email, password: PWD, city: 'Paris', country: 'FR', appLocale: 'fr' } } });
  return { r, email };
}
const HEADERS = ['23.1.635+675', '23.1.636+676', 'web', undefined, '', 'WEB', ' 23.1.635+675 ', '23.1.635', '23.1.635 (675)', '23.1.635+', 'null', '23.1.607+643', '23.1.635+675-beta'];
test.each(ROLES)('%s : le vrai parcours crée un compte confirmé, quel que soit l\'en-tête', async (role) => {
  for (const v of HEADERS) {
    const { r, email } = await realSignup(role, v);
    expect({ v, st: r.status, tok: !!r.body.token, code: r.body.code }).toEqual({ v, st: 201, tok: true, code: undefined });
    expect((await M[role].findOne({ email }).lean()).verified).toBe(true);
    expect((await call('post', '/auth/login', { v, body: { email, password: PWD, role } })).status).toBe(200);
  }
});
test('adresse tapée avec majuscules et espaces : la preuve vaut toujours', async () => {
  for (const v of ['23.1.635+675', 'web']) { const { r } = await realSignup('owner', v, { typed: (e) => ` ${e.toUpperCase()} `, userMail: (e) => ` ${e.toUpperCase()} ` }); expect([v, r.status]).toEqual([v, 201]); }
});
test.each(ROLES)('compte jamais confirmé, puis vrai parcours en 675 (%s) : repris, connecté', async (role) => {
  const email = mail(); await M[role].create({ name: 'Vieux', email, password: 'autre-passe-9', verified: false }); mockMails.length = 0;
  await call('post', '/auth/email-first/send', { v: '23.1.635+675', body: { email, lang: 'fr' } });
  const code = String(mockMails.find((m) => m[0] === email)[1]).slice(0, 6);
  const c = await call('post', '/auth/email-first/check', { v: '23.1.635+675', body: { email, code } });
  const r = await call('post', '/auth/signup', { v: '23.1.635+675', body: { role, emailProof: c.body.emailProof, user: { name: 'Léa', email, password: PWD, city: 'Paris', country: 'FR' } } });
  expect(r.status).toBe(200); expect(r.body.token).toBeTruthy();
});
test('adresse déjà confirmée sous un autre rôle : l\'app 675 est envoyée vers la connexion (aucun refus sec)', async () => {
  const email = mail(); await M.owner.create({ name: 'Léa', email, password: PWD, verified: true });
  expect((await call('post', '/auth/email-first/send', { v: '23.1.635+675', body: { email } })).body).toEqual({ exists: true });
  const t = (await call('post', '/auth/login', { body: { email, password: PWD } })).body.token; expect(t).toBeTruthy();
  const sw = await call('post', '/users/me/switch-role', { v: '23.1.635+675', token: t, body: { role: 'sitter' } }); mockSwitch(sw);
});
function mockSwitch(sw) { if (sw.status !== 404) expect([200, 201]).toContain(sw.status); }
test.each(['google', 'apple'])('%s : 3 rôles, en-têtes étranges : jamais refusé', async (way) => {
  for (const role of ROLES) for (const v of ['23.1.635+675', undefined, 'web', '23.1.606+642']) {
    const email = mail(); const t = `t-${email}`; mockTok.set(t, { uid: t, sub: t, email, email_verified: true, name: 'Léa', firebase: { sign_in_provider: `${way}.com` } });
    const r = await call('post', `/auth/${way}`, { v, body: { idToken: t, role, user: { city: 'Paris', country: 'FR' } } });
    expect([way, role, v, [200, 201].includes(r.status), !!r.body.token]).toEqual([way, role, v, true, true]);
  }
});
test('mot de passe oublié : 4 mauvais codes puis le bon → les deux étapes passent', async () => {
  const email = mail(); await M.owner.create({ name: 'Léa', email, password: PWD, verified: true });
  const VC = require('../src/models/VerificationCode'); const { hashCode } = require('../src/utils/code');
  await call('post', '/auth/forgot-password', { body: { email } });
  await VC.updateOne({ email, purpose: 'password_reset' }, { $set: { code: hashCode('123456') } });
  for (let i = 0; i < 4; i += 1) expect((await call('post', '/auth/verify-password-reset-otp', { body: { email, code: '999999' } })).status).toBe(400);
  expect((await call('post', '/auth/verify-password-reset-otp', { body: { email, code: '123456' } })).status).toBe(200);
  const r = await call('post', '/auth/reset-password', { body: { email, code: '123456', newPassword: NEUF } });
  expect(r.status).toBe(200);
});
test.each(ROLES)('téléphone coupé (%s) : la notification ne part plus que vers le téléphone en main, sous les 3 profils', async (role) => {
  const email = mail(); const id = {};
  for (const r of ROLES) id[r] = (await M[r].create({ name: 'Léa', email, password: PWD, verified: true }))._id;
  const s = {}; for (const r of ROLES) { s[r] = (await call('post', '/auth/login', { body: { email, password: PWD, role: r } })).body.token; }
  const reg = (token, t, v) => call('post', '/users/fcm-token', { token, v, body: { token: t, platform: 'ios', permission: 'authorized' } });
  await reg(s[role], 'MAIN', '23.1.636+676');
  for (const r of ROLES) expect((await reg((await call('post', '/auth/login', { body: { email, password: PWD, role: r } })).body.token, `VOLE-${r}`, '23.1.635+675')).status).toBe(200);
  const { sendNotification } = require('../src/services/notificationSender');
  const to = async () => { const out = {}; for (const r of ROLES) { mockPushed.length = 0; await sendNotification({ userId: String(id[r]), role: r, type: 'NEW_MESSAGE', data: { conversationId: String(new mongoose.Types.ObjectId()), senderName: 'Paul', preview: 'Salut' }, actor: { role: 'owner', id: String(new mongoose.Types.ObjectId()) } }); await new Promise((x) => { setTimeout(x, 200); }); out[r] = [...new Set(mockPushed)].sort(); } return out; };
  expect((await to())[role]).toContain('VOLE-owner'); // avant : les deux reçoivent
  const ch = await call('put', '/auth/change-password', { token: s[role], v: '23.1.636+676', body: { newPassword: NEUF, confirmPassword: NEUF } });
  expect(ch.status).toBe(200);
  expect(await to()).toEqual({ owner: [], sitter: [], walker: [] }); // entre la coupure et le ré-enregistrement
  for (const r of ROLES) expect((await reg(s[r], 'VOLE-owner', '23.1.635+675')).status).toBe(401);
  expect((await reg(ch.body.token, 'MAIN', '23.1.636+676')).status).toBe(200);
  expect(await to()).toEqual({ owner: ['MAIN'], sitter: ['MAIN'], walker: ['MAIN'] });
});
test('« Tu cherches toujours ? » : autre propriétaire, autre profil de la même personne, compte banni, corps tordus', async () => {
  const mk = async (r, x = {}) => { const d = await M[r].create({ name: 'Léa', email: mail(), password: PWD, verified: true, ...x }); return { id: d._id, t: jwt.sign({ id: String(d._id), role: r }, process.env.JWT_SECRET, { expiresIn: '1h' }) }; };
  const a = await mk('owner'); const b = await mk('owner'); const ban = await mk('owner', { status: 'banned' });
  const ins = async (o, x = {}) => String((await M.Post.collection.insertOne({ ownerId: o.id, postType: 'request', status: 'open', hidden: false, serviceTypes: ['pet_sitting'], silentMasked2712At: new Date(), createdAt: new Date(), ...x })).insertedId);
  const ask = (p, t, body) => call('post', `/posts/${p}/still-looking`, { token: t, v: '23.1.636+676', body });
  const row = (p) => M.Post.collection.findOne({ _id: new mongoose.Types.ObjectId(p) });
  const pa = await ins(a); const before = await row(pa);
  for (const body of [{ answer: 'no' }, { answer: 'no', ownerId: String(a.id) }, { answer: 'no', userId: String(a.id), id: pa }]) { const r = await ask(pa, b.t, body); expect(r.status).toBe(403); expect(JSON.stringify(r.body)).not.toContain(String(a.id)); }
  const sib = jwt.sign({ id: String(a.id), role: 'sitter' }, process.env.JWT_SECRET); expect([401, 403]).toContain((await ask(pa, sib, { answer: 'no' })).status);
  const pb = await ins(ban); expect((await ask(pb, ban.t, { answer: 'yes' })).status).toBe(401);
  for (const answer of [['no'], { a: 'no' }, 'no ', 1, null]) expect((await ask(pa, a.t, { answer })).status).toBe(400);
  expect((await call('post', `/posts/${pa}/still-looking?answer=no`, { token: a.t, body: {} })).status).toBe(400);
  expect([400, 404]).toContain((await ask(encodeURIComponent('{"$ne":1}'), a.t, { answer: 'no' })).status);
  expect(await row(pa)).toEqual(before);
  for (const postType of ['media', null, undefined]) { const p = await ins(a, { postType }); const r = await ask(p, a.t, { answer: 'no' }); expect([postType, r.status, (await row(p)).status]).toEqual([postType, 400, 'open']); }
  const pr = await ins(a, { reservedBy: { bookingId: new mongoose.Types.ObjectId() } }); expect((await ask(pr, a.t, { answer: 'no' })).body).toEqual({ ok: true, why: 'booked' }); expect((await row(pr)).status).toBe('open');
  expect((await ask(pa, a.t, { answer: 'yes' })).body).toEqual({ ok: true, why: '' });
});
