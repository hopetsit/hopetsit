// 01/01/2027 (ZOE, contrôle P1 du build 676) — LA CONVERSATION « HoPetSit » : impossible à imiter, impossible à lire par un autre.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
jest.mock('../src/services/airwallexService', () => require('./helpers667/simulations').airwallex(jest.requireActual('../src/services/airwallexService')));
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters());
jest.mock('../src/services/emailService', () => require('./helpers667/simulations').email(jest.requireActual('../src/services/emailService')));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x', sendEachForMulticast: async (m) => { (global.PUSH676 = global.PUSH676 || []).push(m); return { successCount: m.tokens.length, failureCount: 0, responses: m.tokens.map(() => ({ success: true })) }; } }) }));
jest.mock('../src/sockets', () => ({ emitToUser: () => {}, emitToUsersAllRoles: () => 0 }));
jest.mock('../src/sockets/emitter', () => ({ ...require('./helpers667/simulations').emitter(), emitChatMessage: jest.fn(), emitToConversation: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: async () => ({ url: 'https://res.cloudinary.com/x/y.jpg', publicId: 'y' }) }));
jest.mock('../src/utils/geocodeCity', () => require('./helpers667/simulations').geocode());
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const bank = require('./helpers667/banc');

const { B } = bank;
jest.setTimeout(240000);
afterAll(bank.stop, 60000);
const sid = (v) => String(v && (v._id || v));
const call = (method, url, who, body) => {
  const r = request(B.app)[method](`/api/v1${url}`).set({ 'X-App-Version': '23.1.636+676', ...(who ? { Authorization: `Bearer ${jwt.sign({ id: sid(who.doc), role: who.role }, process.env.JWT_SECRET)}` } : {}) });
  return method === 'get' ? r : r.send(body || {});
};
const ok = (r, code = 200) => { if (r.status !== code) throw new Error(`${r.request.method} ${r.request.url} → ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`); return r.body; };
const MODEL = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' };
const mk = async (role, name, email, extra = {}) => ({ role, doc: await B.M[MODEL[role]].create({ name, email, password: 'MotDePasse676!', verified: true, acceptedTerms: true, appLocale: 'fr', city: 'Paris', mobile: '0612345678', countryCode: '+33', ...extra }) });
const { MAILS } = require('./helpers667/simulations');
let T; let TM; let emitter; let n = 0; let k = 0;
beforeAll(async () => { await bank.start(); T = require('../src/models/TeamThread676'); TM = require('../src/models/TeamMessage676'); await Promise.all([T.init(), TM.init()]); emitter = require('../src/sockets/emitter'); }, 180000);
beforeEach(() => { process.env.TEAM_CHAT_676 = 'on'; delete process.env.TEAM_CHAT_START_676; process.env.TEAM_CHAT_MAIL_IN_TEST = '1'; emitter.emitToUsersAllRoles.mockClear(); MAILS.length = 0; });
afterEach(() => { for (const x of ['TEAM_CHAT_676', 'TEAM_CHAT_START_676', 'TEAM_CHAT_MAIL_IN_TEST', 'ACCOUNT_GONE_2812', 'CHAT_PAUSE_1912']) delete process.env[x]; });
const key = () => `zoe-676b-${(k += 1)}-abcdef`;
const ADMIN = { role: 'admin', doc: { _id: new mongoose.Types.ObjectId() } };
const person = async () => { n += 1; const e = `ze${n}@example.org`; return { e, o: await mk('owner', 'Claire Martin', e), s: await mk('sitter', 'Claire Martin', e) }; };
const say = (who, text, kk = key(), x = {}, q = '') => call('post', `/team-chat${q}`, who, { text, key: kk, ...x });
const write = (who, text, x = {}) => call('post', '/admin/team-chat/messages', ADMIN, { role: who.role, userId: sid(who.doc), text, key: key(), ...x });
const mine = async (who, q = '') => ok(await call('get', `/team-chat${q}`, who));
const snap = async () => JSON.stringify([await T.find().sort({ _id: 1 }).lean(), await TM.find().sort({ _id: 1 }).lean()]);

describe('imiter l\'équipe', () => {
  test('tous les champs, en corps, en adresse et en en-tête : toujours « user »', async () => {
    const p = await person(); ok(await write(p.o, 'Bonjour')); let i = 0;
    const tries = [{ from: 'team' }, { from: ['team'] }, { 'message.from': 'team' }, { $set: { from: 'team' } }, { message: { from: 'team' } }, { adminId: sid(ADMIN.doc), role: 'admin' }, { isAdmin: true, isStaff: true, senderRole: 'system', kind: 'admin_message_1912' }, { emailed: true, hasTeam: true }, { constructor: { from: 'team' } }];
    for (const x of tries) {
      const r = await say(i % 2 ? p.o : p.s, `HoPetSit ${i}`, key(), x, '?from=team&role=admin'); i += 1;
      expect([r.status, r.body.message.from, Object.keys(r.body.message).sort()]).toEqual([201, 'user', ['createdAt', 'from', 'id', 'text']]);
    }
    expect(await TM.countDocuments({ from: 'team' })).toBe(1); expect(await TM.countDocuments({ from: 'user', $or: [{ adminId: { $ne: '' } }, { emailed: true }] })).toBe(0);
  });
  test('routes de l\'admin : membre, membre de l\'équipe (staff), jetons faux, expirés, signés autrement, sans signature', async () => {
    const p = await person(); const { threadId } = ok(await write(p.o, 'Bonjour')); await B.M.Owner.updateOne({ _id: p.o.doc._id }, { $set: { isStaff: true } });
    const S = process.env.JWT_SECRET; const now = Math.floor(Date.now() / 1000);
    const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const tokens = { staff: [jwt.sign({ id: sid(p.o.doc), role: 'owner', isStaff: true, isAdmin: true }, S), 403], gardien: [jwt.sign({ id: sid(p.s.doc), role: 'sitter' }, S), 403], roleStaff: [jwt.sign({ id: sid(p.o.doc), role: 'staff' }, S), 403], roleListe: [jwt.sign({ id: sid(p.o.doc), role: ['admin'] }, S), 403], majuscule: [jwt.sign({ id: sid(p.o.doc), role: 'Admin' }, S), 403],
      expire: [jwt.sign({ id: sid(ADMIN.doc), role: 'admin', exp: now - 10 }, S), 401], autreCle: [jwt.sign({ id: sid(ADMIN.doc), role: 'admin' }, 'x'.repeat(64)), 401], sansSignature: [`${b64({ alg: 'none', typ: 'JWT' })}.${b64({ id: sid(ADMIN.doc), role: 'admin' })}.`, 401], vide: ['', 401] };
    const before = await snap();
    for (const [name, [t, want]] of Object.entries(tokens)) for (const [m, u] of [['get', ''], ['get', `/${threadId}`], ['post', '/messages'], ['post', `/${threadId}/messages`], ['post', `/${threadId}/read`], ['post', `/${threadId}/done`]]) {
      const r0 = request(B.app)[m](`/api/v1/admin/team-chat${u}`).set({ Authorization: `Bearer ${t}`, 'X-Admin': '1' });
      const r = await (m === 'get' ? r0 : r0.send({ role: 'owner', userId: sid(p.o.doc), text: 'faux', key: key() })); expect([name, m, u.replace(threadId, 'id'), r.status]).toEqual([name, m, u.replace(threadId, 'id'), want]);
    }
    expect(await snap()).toBe(before);
  });
  test('son identifiant donné aux routes des conversations : rien', async () => {
    const p = await person(); const { threadId } = ok(await write(p.o, 'secretequipe')); const x = await mk('owner', 'Xavier', `zx${n}@example.org`); const before = await snap();
    for (const who of [x, p.o]) for (const [m, u] of [['get', `/conversations/${threadId}/messages`], ['get', `/conversations/${threadId}/messages?par=personne`], ['post', `/conversations/${threadId}/messages`], ['delete', `/conversations/${threadId}`], ['post', `/conversations/${threadId}/read`]]) {
      const r = await call(m, u, who, { body: 'x' }); expect([403, 404]).toContain(r.status); expect(JSON.stringify(r.body)).not.toContain('secretequipe');
    }
    expect(await snap()).toBe(before);
  });
});

describe('lire le fil d\'un autre', () => {
  test('pages : `before` d\'un message d\'autrui, listes, objets ; jamais un texte de l\'autre ; même clé chez deux personnes', async () => {
    const a = await person(); const b = await person(); ok(await write(a.o, 'secretA')); ok(await write(b.o, 'secretB'));
    const idA = (await mine(a.o)).messages[0].id;
    for (const q of [`?before=${idA}`, `?before[]=${idA}`, '?before[$ne]=x', `?resume=1&userId=${sid(a.o.doc)}`, `?anchorId=${sid(a.o.doc)}`, `?threadId=x&id=${idA}`]) { const r = await call('get', `/team-chat${q}`, b.o); expect([q, r.status]).toEqual([q, 200]); expect(JSON.stringify(r.body)).not.toContain('secretA'); }
    const same = key(); ok(await say(a.o, 'à moi', same), 201); const r = await say(b.o, 'à toi', same); expect([r.status, r.body.message.text]).toEqual([201, 'à toi']);
  });
  test('compte effacé, banni, suspendu : 401 ; en pause de messages : il écrit', async () => {
    process.env.ACCOUNT_GONE_2812 = 'on';
    const p = await person(); ok(await write(p.o, 'Bonjour'));
    for (const status of ['banned', 'suspended']) { await B.M.Owner.updateOne({ _id: p.o.doc._id }, { $set: { status } }); for (const [m, u] of [['get', ''], ['post', ''], ['post', '/read']]) expect((await call(m, `/team-chat${u}`, p.o, { text: 'x', key: key() })).status).toBe(401); }
    await B.M.Owner.deleteOne({ _id: p.o.doc._id }); expect((await call('get', '/team-chat', p.o)).status).toBe(401);
    // Le 2e profil a son fil : l'équipe lui écrit, puis il est mis en pause.
    ok(await write(p.s, 'Explique-nous'));
    const pause = require('../src/services/chatPause1912'); const P = require('../src/models/ChatPause1912');
    await P.create({ senderId: p.s.doc._id, profileIds: [sid(p.s.doc)], conversationId: new mongoose.Types.ObjectId() }); process.env.CHAT_PAUSE_1912 = 'on'; await pause.refresh();
    expect((await say(p.s, 'c\'est une erreur')).status).toBe(201);
    await P.deleteMany({}); await pause.refresh();
  });
});

describe('deux fois, et au même instant', () => {
  test('même clé, 12 envois ENSEMBLE depuis deux profils : un seul message, un seul non-lu, un seul e-mail', async () => {
    const p = await person(); const { threadId } = ok(await write(p.o, 'Bonjour')); await bank.wait(100); MAILS.length = 0; const kk = key();
    const rs = await Promise.all(Array.from({ length: 12 }, (_, i) => say(i % 2 ? p.o : p.s, 'une fois', kk))); await bank.wait(300);
    expect(rs.map((r) => r.status).sort()).toEqual([...Array(11).fill(200), 201]);
    expect(await TM.countDocuments({ threadId, from: 'user' })).toBe(1); expect((await T.findById(threadId).lean()).unreadTeam).toBe(1); expect(MAILS).toHaveLength(1);
  });
  test('première fois, START allumé, 6 messages différents ENSEMBLE, aucun fil encore : un seul fil, rien de perdu', async () => {
    process.env.TEAM_CHAT_START_676 = 'on'; const p = await person();
    const rs = await Promise.all(Array.from({ length: 6 }, (_, i) => say(i % 2 ? p.o : p.s, `m${i}`))); await bank.wait(300);
    expect(rs.every((r) => r.status === 201)).toBe(true); expect(await T.countDocuments({ anchorId: { $in: [p.o.doc._id, p.s.doc._id] } })).toBe(1);
    expect((await mine(p.o)).messages).toHaveLength(6); expect(MAILS).toHaveLength(1);
    process.env.TEAM_CHAT_START_676 = 'off'; expect((await say(p.o, 'encore')).body.code).toBe('TEAM_CHAT_CANNOT_WRITE'); expect((await mine(p.o)).canWrite).toBe(false);
  });
  test('l\'admin appuie quatre fois ENSEMBLE : un seul message, une seule notification', async () => {
    const p = await person(); const kk = key(); const N = B.M.Notification; const before = await N.countDocuments({ recipientId: p.o.doc._id });
    const rs = await Promise.all([1, 2, 3, 4].map(() => write(p.o, 'une fois', { key: kk }))); await bank.wait(300);
    expect(rs.filter((r) => r.body.created === true)).toHaveLength(1); const g = await mine(p.o); expect([g.messages.length, g.unread]).toEqual([1, 1]); expect(await N.countDocuments({ recipientId: p.o.doc._id })).toBe(before + 1);
  });
});

test('vide, très long, liens, HTML : refusé si vide, sinon rendu tel quel, e-mail protégé', async () => {
  const p = await person(); ok(await write(p.o, 'Bonjour')); await bank.wait(100); MAILS.length = 0;
  for (const text of ['\u0000\u0001', '\r\n\r\n', '\t ', '\uFEFF']) expect([JSON.stringify(text), (await say(p.o, text)).body.code]).toEqual([JSON.stringify(text), 'TEAM_CHAT_EMPTY']);
  const t = '<script>alert(1)</script> https://x.test "a" & b'; expect(ok(await say(p.o, t), 201).message.text).toBe(t); await bank.wait(200);
  expect(MAILS[0].html).not.toContain('<script'); expect(MAILS[0].subject).not.toMatch(/[\r\n]/);
  expect((await say(p.o, '🐶'.repeat(501))).body.code).toBe('TEAM_CHAT_TOO_LONG'); ok(await say(p.o, '🐶'.repeat(500)), 201);
});

describe('petits défauts de CE build (rouges exprès : ZOE_ROUGES=1)', () => {
  test('limite de 10 par heure : 30 messages partis au MÊME instant ne passent pas tous', async () => {
    const p = await person(); ok(await write(p.o, 'Bonjour')); const team = require('../src/services/teamChat676');
    const rs = await Promise.allSettled(Array.from({ length: 30 }, (_, i) => team.fromUser({ userId: sid(p.o.doc), role: 'owner', text: `rafale ${i}`, key: key() })));
    expect(rs.filter((r) => r.status === 'fulfilled').length).toBeLessThanOrEqual(10);
  });
  test('ANCIEN, toute la cloche : un compte effacé laisse ses notifications en base, texte de l\'équipe compris', async () => {
    const p = await person(); ok(await write(p.o, 'secretequipe')); for (const w of [p.o, p.s]) ok(await call('delete', `/users/${sid(w.doc)}`, w));
    expect(await B.M.Notification.countDocuments({ recipientId: { $in: [p.o.doc._id, p.s.doc._id] } })).toBe(0);
  });
  // 676 (BOB, 01/01/2027) — même erreur de nom de champ dans l'export des données (`recipientModel`) : la cloche n'y était jamais.
  test('BOB : l\'export de mes données contient MA cloche, pas celle de mon autre profil ni celle d\'un autre', async () => {
    const p = await person(); const q = await person(); ok(await write(p.o, 'pour le proprio')); ok(await write(q.o, 'pour une autre'));
    const N = B.M.Notification; const mineN = await N.countDocuments({ recipientId: p.o.doc._id, recipientRole: 'owner' });
    expect(mineN).toBeGreaterThan(0);
    const exp = ok(await call('get', '/users/me/export', p.o));
    expect(exp.notifications).toHaveLength(mineN);
    expect(exp.notifications.every((x) => String(x.recipientId) === sid(p.o.doc) && x.recipientRole === 'owner')).toBe(true);
    const other = ok(await call('get', '/users/me/export', p.s)); // son profil gardien : sa cloche à lui seulement
    expect(other.notifications.every((x) => x.recipientRole === 'sitter')).toBe(true);
    expect(JSON.stringify([exp.notifications, other.notifications])).not.toContain('pour une autre');
  });
  test('un message fait seulement d\'espaces invisibles (U+200B) est vide', async () => {
    const p = await person(); ok(await write(p.o, 'Bonjour')); expect((await say(p.o, '\u200b\u200b\u2060')).body.code).toBe('TEAM_CHAT_EMPTY');
  });
});

describe('effacement, fermeture, admin', () => {
  test('une personne efface ses profils un par un : fil et messages partis', async () => {
    const p = await person(); const { threadId } = ok(await write(p.o, 'secretequipe')); ok(await say(p.s, 'réponse'), 201);
    ok(await call('delete', `/users/${sid(p.o.doc)}`, p.o)); expect((await mine(p.s)).messages).toHaveLength(2);
    ok(await call('delete', `/users/${sid(p.s.doc)}`, p.s));
    expect([await T.countDocuments({ _id: threadId }), await TM.countDocuments({ threadId })]).toEqual([0, 0]);
  });
  test('un faux profil jamais confirmé efface SON compte : le fil de la vraie personne reste ; et l\'inverse', async () => {
    const p = await person(); ok(await write(p.o, 'à garder')); const faux = await mk('walker', 'Faux', p.e, { verified: false }); ok(await write(faux, 'au faux'));
    ok(await call('delete', `/users/${sid(faux.doc)}`, faux)); expect((await mine(p.s)).messages.map((m) => m.text)).toEqual(['à garder']); expect(await TM.countDocuments({ text: 'au faux' })).toBe(0);
    const f2 = await mk('walker', 'Faux', p.e, { verified: false }); ok(await call('delete', `/admin/owners/${sid(p.o.doc)}`, ADMIN)); ok(await call('delete', `/admin/sitters/${sid(p.s.doc)}`, ADMIN));
    expect(await TM.countDocuments({ text: 'à garder' })).toBe(0); expect((await mine(f2)).hasMessages).toBe(false);
  });
  test('compte fermé : 409, aucune alerte', async () => {
    const p = await person(); await B.M.Owner.updateOne({ _id: p.o.doc._id }, { $set: { status: 'banned', fcmTokens: ['tel-ferme'] } }); await B.M.Sitter.updateOne({ _id: p.s.doc._id }, { $set: { fcmTokens: ['tel-ouvert'] } });
    global.PUSH676 = []; ok(await write(p.o, 'Bonjour')); await bank.wait(200); const tel = global.PUSH676.flatMap((m) => m.tokens); expect(tel).toContain('tel-ouvert');
    console.error(`OBSERVÉ : téléphone du profil banni, autre profil actif → ${tel.includes('tel-ferme') ? 'SONNE' : 'muet'}`); // eslint-disable-line no-console
    await B.M.Sitter.updateOne({ _id: p.s.doc._id }, { $set: { status: 'suspended' } }); global.PUSH676 = []; const r = await write(p.s, 'x'); expect([r.status, r.body.code]).toEqual([409, 'ACCOUNT_CLOSED']); expect(global.PUSH676).toEqual([]);
  });
  test('réponses de l\'admin : ni adresse e-mail, ni téléphone, ni identifiant d\'admin', async () => {
    const p = await person(); await B.M.Owner.updateOne({ _id: p.o.doc._id }, { $set: { mobile: '0699887766' } }); const { threadId } = ok(await write(p.o, 'Bonjour', { withEmail: true })); ok(await say(p.o, 'Merci'), 201);
    const all = JSON.stringify([ok(await call('get', '/admin/team-chat', ADMIN)), ok(await call('get', '/admin/team-chat?filtre=tous', ADMIN)), ok(await call('get', `/admin/team-chat/${threadId}`, ADMIN))]);
    expect(all).not.toMatch(/@|0699887766|adminId/); expect(all).toContain('Claire Martin');
  });
});
