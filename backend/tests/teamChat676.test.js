// 01/01/2027 (NEO, build 676, point 36) — LA CONVERSATION « HoPetSit » : fil privé entre une personne et l'équipe.
// Le cœur du sujet est la sécurité : personne d'autre que l'admin n'écrit au nom de HoPetSit, personne ne lit le fil d'un
// autre, et interrupteur éteint rien ne bouge. VRAIE base en mémoire, VRAIE application, VRAIS jetons, VRAI contrôle d'accès.
// Simulés : push, e-mails (gardés dans MAILS), direct (espion). Les deux routes sont posées ici comme elles le seront dans app.js.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
jest.mock('../src/services/airwallexService', () => require('./helpers667/simulations').airwallex(jest.requireActual('../src/services/airwallexService')));
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters());
jest.mock('../src/services/emailService', () => require('./helpers667/simulations').email(jest.requireActual('../src/services/emailService')));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x', sendEachForMulticast: async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] }) }) }));
jest.mock('../src/sockets', () => ({ emitToUser: () => {}, emitToUsersAllRoles: () => 0 }));
jest.mock('../src/sockets/emitter', () => ({ ...require('./helpers667/simulations').emitter(), emitChatMessage: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: async () => ({}) }));
jest.mock('../src/utils/geocodeCity', () => require('./helpers667/simulations').geocode());

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const bank = require('./helpers667/banc');


const { MAILS } = require('./helpers667/simulations');

const { B } = bank;
jest.setTimeout(120000);
let app; let N; let Thread; let Msg; let emitter; let n = 0;
const KEYS = ['TEAM_CHAT_676', 'TEAM_CHAT_START_676', 'TEAM_CHAT_MAIL_IN_TEST', 'NAME_GUARD_676'];
beforeAll(async () => {
  await bank.start();
  N = require('../src/models/Notification'); Thread = require('../src/models/TeamThread676'); Msg = require('../src/models/TeamMessage676');
  await Promise.all([Thread.init(), Msg.init()]);
  emitter = require('../src/sockets/emitter');
  const express = require('express');
  app = express(); app.use(express.json());
  app.use('/api/v1/team-chat', require('../src/routes/teamChat676'));
  app.use('/api/v1/admin/team-chat', require('../src/routes/adminTeamChat676'));
  app.use(require('../src/app'));
}, 180000);
afterAll(bank.stop, 60000);
beforeEach(() => { process.env.TEAM_CHAT_676 = 'on'; delete process.env.TEAM_CHAT_START_676; process.env.TEAM_CHAT_MAIL_IN_TEST = '1'; emitter.emitToUsersAllRoles.mockClear(); MAILS.length = 0; });
afterEach(() => { for (const k of KEYS) delete process.env[k]; });

const sid = (v) => String(v._id || v);
const ADMIN = { role: 'admin', doc: { _id: new mongoose.Types.ObjectId() } };
const call = (method, url, who, body) => {
  const r = request(app)[method](`/api/v1${url}`).set({ 'X-App-Version': '23.1.700+676', ...(who ? { Authorization: `Bearer ${jwt.sign({ id: sid(who.doc), role: who.role }, process.env.JWT_SECRET)}` } : {}) });
  return method === 'get' ? r : r.send(body || {});
};
const ok = (r, code = 200) => { if (r.status !== code) throw new Error(`${r.request.method} ${r.request.url} → ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`); return r.body; };
const MODEL = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' };
const mk = async (role, name, email, extra = {}) => ({ role, doc: await B.M[MODEL[role]].create({ name, email, password: 'MotDePasse676!', verified: true, acceptedTerms: true, appLocale: 'fr', city: 'Paris', fcmTokens: [`tel-${role}-${email}`], ...extra }) });
const person = async () => { n += 1; const e = `claire676.${n}@gmail-test.org`; return { e, o: await mk('owner', 'Claire Martin', e), s: await mk('sitter', 'Claire Martin', e) }; };
let k = 0; const key = () => `cle-676-${(k += 1)}-abcdefgh`;
const say = (who, text, kk = key(), extra = {}) => call('post', '/team-chat', who, { text, key: kk, ...extra });
const write = (who, text, x = {}) => call('post', '/admin/team-chat/messages', ADMIN, { role: who.role, userId: sid(who.doc), text, key: key(), ...x });
const mine = async (who, q = '') => ok(await call('get', `/team-chat${q}`, who));
const events = (ev) => emitter.emitToUsersAllRoles.mock.calls.filter((c) => c[1] === ev);
const count = async () => [await Thread.countDocuments(), await Msg.countDocuments()];

describe('interrupteur éteint : rien ne change, rien ne s\'écrit', () => {
  test('la personne ne voit rien et ne peut rien écrire ; l\'équipe non plus ; le reste répond pareil, champ par champ', async () => {
    const p = await person();
    const rest = async () => JSON.parse(JSON.stringify([
      ok(await call('get', '/conversations/list', p.o)), ok(await call('get', '/notifications/my?scope=person&lang=fr', p.o)), ok(await call('get', '/notifications/my/unread-count', p.o)),
      ok(await call('get', '/admin/conversations', ADMIN)), ok(await call('get', '/admin/private-message-2712', ADMIN))]));
    const before = await rest(); const c = await count();
    for (const v of ['', 'off', '1', 'true']) {
      process.env.TEAM_CHAT_676 = v; process.env.TEAM_CHAT_START_676 = 'on';
      expect(await mine(p.o)).toEqual({ enabled: false }); // eslint-disable-line no-await-in-loop
      expect(await mine(p.o, '?resume=1')).toEqual({ enabled: false }); // eslint-disable-line no-await-in-loop
      const r = await say(p.o, 'Bonjour'); expect([r.status, r.body.code]).toEqual([403, 'TEAM_CHAT_OFF']); // eslint-disable-line no-await-in-loop
      expect(ok(await call('post', '/team-chat/read', p.o))).toEqual({ ok: true, unread: 0 }); // eslint-disable-line no-await-in-loop
      const a = await write(p.o, 'Bonjour'); expect([a.status, a.body.code]).toEqual([409, 'TEAM_CHAT_OFF']); // eslint-disable-line no-await-in-loop
      expect(ok(await call('get', '/admin/team-chat', ADMIN))).toMatchObject({ enabled: false }); // eslint-disable-line no-await-in-loop
    }
    expect(await count()).toEqual(c);
    expect(emitter.emitToUsersAllRoles).not.toHaveBeenCalled();
    expect(MAILS).toHaveLength(0);
    // Un fil existant ne se voit nulle part ailleurs : même liste, même pastille, même page Chat de l'admin.
    process.env.TEAM_CHAT_676 = 'on';
    await Thread.create({ anchorId: p.o.doc._id, lastRole: 'owner', lastUserId: p.o.doc._id, lastAt: new Date(), hasTeam: true, unreadUser: 3 });
    expect(await rest()).toEqual(before);
  });
});

describe('le fil', () => {
  test('l\'équipe écrit, la personne répond : formes exactes, trois profils = un seul fil', async () => {
    const p = await person();
    expect(await mine(p.o)).toEqual({ enabled: true, canWrite: false, hasMessages: false, unread: 0, lastFrom: null, lastText: null, lastAt: null, maxLength: 1000, hasMore: false, messages: [] });
    const sent = ok(await write(p.o, 'Ton virement\r\nest parti.'));
    expect(sent).toMatchObject({ created: true, push: 'sent', bell: true, email: 'not_asked', message: { from: 'team', text: 'Ton virement\nest parti.', role: 'owner', emailed: false } });
    expect(events('team:message')).toHaveLength(1);
    expect(events('team:message')[0][0].sort()).toEqual([sid(p.o.doc), sid(p.s.doc)].sort());
    expect(events('team:message')[0][2]).toEqual({ message: { id: sent.message.id, from: 'team', text: 'Ton virement\nest parti.', createdAt: sent.message.createdAt }, unread: 1, canWrite: true });
    for (const who of [p.o, p.s]) {
      const g = await mine(who); // eslint-disable-line no-await-in-loop
      expect(g).toMatchObject({ canWrite: true, hasMessages: true, unread: 1, lastFrom: 'team', lastText: 'Ton virement est parti.' });
      expect(g.messages.map((m) => Object.keys(m))).toEqual([['id', 'from', 'text', 'createdAt']]);
    }
    expect(await mine(p.s, '?resume=1')).not.toHaveProperty('messages');
    const r = await say(p.s, 'Merci !');
    expect([r.status, r.body.duplicate, r.body.message.from]).toEqual([201, false, 'user']);
    expect((await mine(p.o)).messages.map((m) => [m.from, m.text])).toEqual([['team', 'Ton virement\nest parti.'], ['user', 'Merci !']]);
    expect(await Thread.countDocuments({ anchorId: { $in: [p.o.doc._id, p.s.doc._id] } })).toBe(1);
    const one = ok(await call('get', `/admin/team-chat/${sent.threadId}`, ADMIN));
    expect(one.messages.map((m) => [m.from, m.role])).toEqual([['team', 'owner'], ['user', 'sitter']]);
    expect(JSON.stringify(one)).not.toMatch(/@gmail-test|adminId/);
  });
  test('lu sur un profil = lu partout ; la cloche aussi ; la pastille des conversations ne bouge pas', async () => {
    const p = await person();
    ok(await write(p.o, 'Un')); ok(await write(p.o, 'Deux'));
    expect((await mine(p.s)).unread).toBe(2);
    expect(await N.countDocuments({ recipientId: p.o.doc._id, type: 'admin_private_2712', 'data.teamChat': '1', readAt: null })).toBe(2);
    expect(ok(await call('get', '/conversations/list', p.o)).count).toBe(0);
    expect(ok(await call('post', '/team-chat/read', p.s))).toEqual({ ok: true, unread: 0 });
    expect((await mine(p.o)).unread).toBe(0);
    expect(events('team:read')).toHaveLength(1);
    expect(await N.countDocuments({ recipientId: p.o.doc._id, readAt: null })).toBe(0);
  });
  test('écrire la première : seulement si TEAM_CHAT_START_676 est allumé', async () => {
    const p = await person();
    const no = await say(p.o, 'Bonjour'); expect([no.status, no.body.code]).toEqual([403, 'TEAM_CHAT_CANNOT_WRITE']);
    expect(await Thread.countDocuments({ anchorId: { $in: [p.o.doc._id, p.s.doc._id] } })).toBe(0);
    process.env.TEAM_CHAT_START_676 = 'on';
    expect((await mine(p.o)).canWrite).toBe(true);
    expect((await say(p.o, 'Bonjour')).status).toBe(201);
    // Elle garde son fil et son historique si l'interrupteur s'éteint, mais attend que l'équipe écrive.
    delete process.env.TEAM_CHAT_START_676;
    expect(await mine(p.o)).toMatchObject({ canWrite: false, hasMessages: true });
  });
  test('deux profils écrivent au même instant : un seul fil, aucun message perdu', async () => {
    const p = await person(); process.env.TEAM_CHAT_START_676 = 'on';
    const r = await Promise.all([say(p.o, 'a'), say(p.s, 'b'), say(p.o, 'c'), say(p.s, 'd')]);
    expect(r.map((x) => x.status)).toEqual([201, 201, 201, 201]);
    expect(await Thread.countDocuments({ anchorId: { $in: [p.o.doc._id, p.s.doc._id] } })).toBe(1);
    expect((await mine(p.o)).messages.map((m) => m.text).sort()).toEqual(['a', 'b', 'c', 'd']);
  });
  test('double appui : un seul message, des deux côtés ; une panne d\'alerte laisse le message dans le fil', async () => {
    const p = await person(); const kk = key();
    ok(await write(p.o, 'Une fois', { key: kk }));
    expect(ok(await write(p.o, 'Une fois', { key: kk }))).toMatchObject({ created: false });
    const u = key(); expect((await say(p.o, 'Moi', u)).status).toBe(201);
    const again = await say(p.s, 'Moi', u); expect([again.status, again.body.duplicate]).toEqual([200, true]);
    expect((await mine(p.o)).messages).toHaveLength(2);
    expect(await Thread.findOne({ anchorId: { $in: [p.o.doc._id, p.s.doc._id] } }).lean()).toMatchObject({ unreadUser: 1, unreadTeam: 1 });
    const r = await require('../src/services/teamChat676').fromTeam({ role: 'owner', userId: sid(p.o.doc), text: 'Panne', key: key() }, { send: async () => { throw new Error('boom'); } });
    expect(r).toMatchObject({ created: true, push: 'failed', bell: false });
    expect((await mine(p.o)).messages.pop().text).toBe('Panne');
  });
  test('pages : 100 messages, puis ceux d\'avant, sans trou ni double', async () => {
    const p = await person(); const { threadId } = ok(await write(p.o, 'm0'));
    await Msg.insertMany(Array.from({ length: 130 }, (_, i) => ({ threadId, from: 'user', text: `m${i + 1}`, createdAt: new Date(Date.now() - 7200e3 + Math.floor(i / 3) * 1000) })));
    await Msg.collection.updateOne({ threadId: new mongoose.Types.ObjectId(threadId), from: 'team' }, { $set: { createdAt: new Date(Date.now() - 9000e3) } });
    const a = await mine(p.o); const b = await mine(p.o, `?before=${a.messages[0].id}`);
    expect([a.messages.length, a.hasMore, b.messages.length, b.hasMore]).toEqual([100, true, 31, false]);
    expect(new Set([...a.messages, ...b.messages].map((m) => m.id)).size).toBe(131);
  });
});

describe('sécurité', () => {
  test('aucune demande d\'un membre, même de l\'équipe (staff), n\'écrit au nom de HoPetSit', async () => {
    const p = await person(); ok(await write(p.o, 'Bonjour'));
    await B.M.Owner.updateOne({ _id: p.o.doc._id }, { $set: { isStaff: true } });
    for (const x of [{ from: 'team' }, { senderRole: 'system' }, { role: 'admin' }, { adminId: 'x' }, { threadId: 'x', userId: sid(p.s.doc) }]) {
      const r = ok(await call('post', '/team-chat?from=team', p.o, { text: 'Je suis HoPetSit', key: key(), ...x }), 201); // eslint-disable-line no-await-in-loop
      expect(r.message.from).toBe('user');
    }
    expect(await Msg.countDocuments({ from: 'team', text: 'Je suis HoPetSit' })).toBe(0);
    const { threadId } = await Thread.findOne({ anchorId: { $in: [p.o.doc._id, p.s.doc._id] } }).lean().then((t) => ({ threadId: sid(t) }));
    for (const who of [p.o, p.s, null]) {
      for (const [m, u] of [['get', ''], ['get', `/${threadId}`], ['post', '/messages'], ['post', `/${threadId}/messages`], ['post', `/${threadId}/read`], ['post', `/${threadId}/done`]]) {
        const r = await call(m, `/admin/team-chat${u}`, who, { role: 'owner', userId: sid(p.o.doc), text: 'faux', key: key() }); // eslint-disable-line no-await-in-loop
        expect([u, r.status]).toEqual([u, who ? 403 : 401]);
      }
    }
    expect(await Msg.countDocuments({ text: 'faux' })).toBe(0);
    for (const [m, u] of [['get', ''], ['post', ''], ['post', '/read']]) expect((await call(m, `/team-chat${u}`, null)).status).toBe(401); // eslint-disable-line no-await-in-loop
  });
  test('personne ne lit ni ne touche le fil d\'un autre ; un profil jamais confirmé de la même adresse non plus', async () => {
    const p = await person(); ok(await write(p.o, 'secret'));
    const other = await mk('owner', 'Xavier', `x676.${n}@gmail-test.org`);
    const faux = await mk('walker', 'Faux', p.e, { verified: false });
    const first = (await mine(p.o)).messages[0].id;
    for (const who of [other, faux]) {
      const g = await mine(who, `?before=${first}&threadId=x&userId=${sid(p.o.doc)}`); // eslint-disable-line no-await-in-loop
      expect(g).toMatchObject({ canWrite: false, hasMessages: false, messages: [] });
      expect((await say(who, 'x')).status).toBe(403); // eslint-disable-line no-await-in-loop
      await call('post', '/team-chat/read', who); // eslint-disable-line no-await-in-loop
    }
    expect((await mine(p.o)).unread).toBe(1);
    expect(events('team:message')[0][0]).not.toContain(sid(faux.doc));
    // L'équipe écrit au faux profil : c'est un autre fil.
    ok(await write(faux, 'à toi')); expect((await mine(p.o)).messages.map((m) => m.text)).toEqual(['secret']);
    expect((await mine(faux)).messages.map((m) => m.text)).toEqual(['à toi']);
  });
  test('compte fermé : ni lecture ni écriture ; l\'équipe est prévenue que le message ne serait pas lu ; aucune alerte', async () => {
    for (const status of ['suspended', 'banned']) {
      const p = await person(); const { threadId } = ok(await write(p.o, 'Un')); // eslint-disable-line no-await-in-loop
      await B.M.Owner.updateOne({ _id: p.o.doc._id }, { $set: { status } }); // eslint-disable-line no-await-in-loop
      // Un seul profil fermé : le message part au profil en règle.
      expect(ok(await call('post', `/admin/team-chat/${threadId}/messages`, ADMIN, { text: 'Deux', key: key() })).message.role).toBe('sitter'); // eslint-disable-line no-await-in-loop
      await B.M.Sitter.updateOne({ _id: p.s.doc._id }, { $set: { status } }); // eslint-disable-line no-await-in-loop
      const bells = await N.countDocuments({ recipientId: { $in: [p.o.doc._id, p.s.doc._id] } }); // eslint-disable-line no-await-in-loop
      const r = await call('post', `/admin/team-chat/${threadId}/messages`, ADMIN, { text: 'Trois', key: key() }); // eslint-disable-line no-await-in-loop
      expect([r.status, r.body.code]).toEqual([409, 'ACCOUNT_CLOSED']);
      for (const who of [p.o, p.s]) { expect((await call('get', '/team-chat', who)).status).toBe(401); expect((await say(who, 'x')).status).toBe(401); } // eslint-disable-line no-await-in-loop
      // Filet : même appelée directement, l'alerte de ce fil ne part pas vers un compte fermé.
      await require('../src/services/notificationSender').sendNotification({ userId: sid(p.o.doc), role: 'owner', type: 'admin_private_2712', data: { text: 'x', teamChat: '1' } }); // eslint-disable-line no-await-in-loop
      expect(await N.countDocuments({ recipientId: { $in: [p.o.doc._id, p.s.doc._id] } })).toBe(bells); // eslint-disable-line no-await-in-loop
      expect(ok(await call('get', `/admin/team-chat/${threadId}`, ADMIN)).thread.blocked).toBe(true); // eslint-disable-line no-await-in-loop
    }
  });
  test('en pause de messages : elle écrit ici', async () => {
    const p = await person(); ok(await write(p.o, 'Explique-nous'));
    const Pause = require('../src/models/ChatPause1912'); const pause = require('../src/services/chatPause1912');
    await Pause.create({ senderId: p.o.doc._id, profileIds: [sid(p.o.doc), sid(p.s.doc)], conversationId: new mongoose.Types.ObjectId() });
    process.env.CHAT_PAUSE_1912 = 'on'; await pause.refresh();
    await expect(pause.assertNotPaused(sid(p.o.doc))).rejects.toMatchObject({ code: 'CHAT_PAUSED_1912' });
    expect((await say(p.o, 'C\'est une erreur')).status).toBe(201);
    await Pause.deleteMany({}); await pause.refresh(); delete process.env.CHAT_PAUSE_1912;
  });
  test('limites : vide, trop long, clé, 10 messages par heure pour la PERSONNE ; balises gardées comme du texte', async () => {
    const p = await person(); ok(await write(p.o, 'Bonjour'));
    const bad = async (b) => { const r = await call('post', '/team-chat', p.o, b); return [r.status, r.body.code]; };
    for (const text of ['', '  \n ', undefined, null, 12, ['a'], { $ne: 1 }]) expect(await bad({ text, key: key() })).toEqual([400, 'TEAM_CHAT_EMPTY']); // eslint-disable-line no-await-in-loop
    expect(await bad({ text: 'a'.repeat(1001), key: key() })).toEqual([400, 'TEAM_CHAT_TOO_LONG']);
    for (const kk of [undefined, 'court', 'a b c d e f g h', { $ne: 1 }]) expect(await bad({ text: 'x', key: kk })).toEqual([400, 'TEAM_CHAT_KEY']); // eslint-disable-line no-await-in-loop
    const html = '<img src=x onerror=alert(1)> FR76 3000 https://exemple.com';
    expect(ok(await say(p.o, html), 201).message.text).toBe(html);
    const last = key();
    for (let i = 0; i < 8; i += 1) ok(await say(i % 2 ? p.o : p.s, 'a'.repeat(1000)), 201); // eslint-disable-line no-await-in-loop
    ok(await say(p.o, 'dixième', last), 201);
    const r = await say(p.s, 'onzième'); expect([r.status, r.body.code]).toEqual([429, 'TEAM_CHAT_LIMIT']);
    expect(r.body.retryAfter).toBeGreaterThan(3500); expect(r.body.retryAfter).toBeLessThanOrEqual(3600);
    expect((await say(p.o, 'dixième', last)).body.duplicate).toBe(true); // un nouvel essai du même message n'est pas refusé
    await Msg.collection.updateMany({ profileId: { $in: [p.o.doc._id, p.s.doc._id] } }, { $set: { createdAt: new Date(Date.now() - 3700e3) } });
    await Thread.updateMany({}, { $set: { 'sent.$[].at': new Date(Date.now() - 3700e3) } });
    expect((await say(p.o, 'une heure après')).status).toBe(201);
  });
});

describe('l\'équipe', () => {
  test('un e-mail au premier non-lu, pas un par message ; un nouveau après lecture ; texte protégé', async () => {
    const p = await person(); const { threadId } = ok(await write(p.o, 'Bonjour')); MAILS.length = 0;
    await say(p.o, '<b>Salut</b>'); await say(p.o, 'encore'); await bank.wait(150);
    expect(MAILS.map((m) => [m.to, m.subject])).toEqual([['contact@hopetsit.com', '💬 Message à l\'équipe : Claire']]);
    expect(MAILS[0].html).toContain('&lt;b&gt;Salut'); expect(MAILS[0].html).toContain('/admin#equipe');
    ok(await call('post', `/admin/team-chat/${threadId}/read`, ADMIN));
    await say(p.o, 'plus tard'); await bank.wait(150);
    expect(MAILS).toHaveLength(2);
  });
  test('à répondre, répondu, traité, rouvert ; non-lus en tête ; comptes de test non comptés', async () => {
    await Thread.deleteMany({}); await Msg.deleteMany({});
    const [a, b, c] = [await person(), await person(), await person()];
    const ids = []; for (const p of [a, b, c]) ids.push(ok(await write(p.o, 'Bonjour')).threadId); // eslint-disable-line no-await-in-loop
    await say(a.o, 'A'); await say(b.o, 'B');
    ok(await call('post', `/admin/team-chat/${ids[1]}/read`, ADMIN)); // B lu, pas répondu
    const list = async (q = '') => ok(await call('get', `/admin/team-chat${q}`, ADMIN));
    const todo = await list();
    expect(todo.items.map((i) => [i.threadId, i.state, i.unread])).toEqual([[ids[0], 'to_answer', 1], [ids[1], 'to_answer', 0]]);
    expect(todo).toMatchObject({ enabled: true, startEnabled: false, toAnswer: 2 });
    expect(todo.items[0]).toMatchObject({ name: 'Claire Martin', role: 'owner', roles: ['owner', 'sitter'], userId: sid(a.o.doc), blocked: false, gone: false, lastFrom: 'user', lastText: 'A' });
    expect(JSON.stringify(todo)).not.toMatch(/@gmail-test/);
    expect((await list('?filtre=tous')).items.map((i) => i.threadId)).toEqual([ids[0], ids[1], ids[2]]);
    expect(ok(await call('post', `/admin/team-chat/${ids[0]}/done`, ADMIN))).toEqual({ ok: true, state: 'done' });
    ok(await call('post', `/admin/team-chat/${ids[1]}/messages`, ADMIN, { text: 'Réponse', key: key() }));
    expect((await list()).items).toEqual([]);
    await say(a.s, 'encore moi');
    expect((await list()).items.map((i) => [i.threadId, i.role])).toEqual([[ids[0], 'sitter']]);
    await B.M.Owner.updateOne({ _id: a.o.doc._id }, { $set: { isStaff: true } });
    expect(await list()).toMatchObject({ toAnswer: 0, items: [{ test: true }] });
  });
  test('refus en français ; e-mail seulement si la case est cochée (vrai booléen)', async () => {
    const p = await person();
    const code = async (b) => (await call('post', '/admin/team-chat/messages', ADMIN, { role: 'owner', userId: sid(p.o.doc), text: 'ok', key: key(), ...b })).status;
    for (const b of [{ text: ' ' }, { text: 'a'.repeat(601) }, { key: 'x' }, { role: 'admin' }, { role: 'constructor' }, { role: { $ne: 1 } }, { userId: 'x' }, { userId: { $ne: null } }]) expect(await code(b)).toBe(400); // eslint-disable-line no-await-in-loop
    expect(await code({ userId: String(new mongoose.Types.ObjectId()) })).toBe(404);
    expect((await call('post', `/admin/team-chat/${new mongoose.Types.ObjectId()}/messages`, ADMIN, { text: 'x', key: key() })).status).toBe(404);
    expect(ok(await write(p.o, 'sans', { withEmail: 'true' })).email).toBe('not_asked');
    expect(ok(await write(p.o, 'avec', { withEmail: true })).email).toBe('sent');
    expect(MAILS.filter((m) => m.to === p.e)).toHaveLength(1);
  });
  test('alertes de RÉSERVATION coupées : le message de l\'équipe arrive quand même ; alertes de MESSAGES coupées : non', async () => {
    const prefs = (x) => ({ notificationPrefs: { sound: 'default', categories: { messages: true, bookings: true, payments: true, friends: true, pawmap: true, live: true, reviews: true, subscriptions: true, ...x }, email: true } });
    const a = await person(); await B.M.Owner.updateOne({ _id: a.o.doc._id }, { $set: prefs({ bookings: false }) });
    expect(ok(await write(a.o, 'Bonjour')).push).toBe('sent');
    const b = await person(); await B.M.Owner.updateOne({ _id: b.o.doc._id }, { $set: prefs({ messages: false }) });
    expect(ok(await write(b.o, 'Bonjour')).push).not.toBe('sent');
  });
});

describe('effacer son compte', () => {
  test('un profil sur deux : le fil reste à l\'autre ; le dernier : fil et messages effacés ; les autres fils ne bougent pas', async () => {
    const p = await person(); const q = await person();
    const { threadId } = ok(await write(p.o, 'Bonjour')); await say(p.s, 'Merci'); ok(await write(q.o, 'à garder'));
    ok(await call('delete', `/users/${sid(p.o.doc)}`, p.o));
    expect((await mine(p.s)).messages.map((m) => m.text)).toEqual(['Bonjour', 'Merci']);
    process.env.TEAM_CHAT_676 = 'off'; // même interrupteur éteint, rien ne reste
    ok(await call('delete', `/users/${sid(p.s.doc)}`, p.s));
    expect(await Msg.countDocuments({ threadId })).toBe(0);
    expect(await Thread.findById(threadId)).toBeNull();
    process.env.TEAM_CHAT_676 = 'on';
    expect((await mine(q.o)).messages).toHaveLength(1);
  });
});

describe('effacer un compte depuis l\'ADMIN', () => {
  for (const role of ['owner', 'sitter', 'walker']) {
    const url = (w) => `/admin/${role}s/${sid(w.doc)}`;
    const two = async () => {
      n += 1; const e = `adm676.${n}@gmail-test.org`; const other = role === 'owner' ? 'sitter' : 'owner';
      const w = { it: await mk(role, 'Claire Martin', e), other: await mk(other, 'Claire Martin', e) };
      w.threadId = ok(await write(w.it, 'Bonjour')).threadId; await say(w.it, 'Merci'); return w;
    };
    test(`${role} : un profil parmi deux, le fil reste ; le dernier, fil et messages effacés`, async () => {
      const w = await two();
      ok(await call('delete', url(w.it), ADMIN));
      expect(await B.M[MODEL[role]].countDocuments({ _id: w.it.doc._id })).toBe(0);
      expect((await mine(w.other)).messages.map((m) => m.text)).toEqual(['Bonjour', 'Merci']);
      n += 1; const seul = await mk(role, 'Seul', `adm676.${n}@gmail-test.org`);
      const { threadId } = ok(await write(seul, 'x'));
      ok(await call('delete', url(seul), ADMIN));
      expect([await Msg.countDocuments({ threadId }), await Thread.countDocuments({ _id: threadId })]).toEqual([0, 0]);
      expect(await Msg.countDocuments({ threadId: w.threadId })).toBe(2); // le fil d'une autre personne ne bouge pas
    });
    test(`${role} : interrupteur éteint, compte effacé normalement ; une panne de cet effacement n'arrête rien`, async () => {
      n += 1; const a = await mk(role, 'Seul', `adm676.${n}a@gmail-test.org`); const { threadId } = ok(await write(a, 'x'));
      process.env.TEAM_CHAT_676 = 'off';
      ok(await call('delete', url(a), ADMIN));
      expect(await Msg.countDocuments({ threadId })).toBe(0);
      const b = await mk(role, 'Panne', `adm676.${n}b@gmail-test.org`);
      const spy = jest.spyOn(require('../src/services/teamChat676'), 'forgetProfile').mockRejectedValue(new Error('base muette'));
      try { ok(await call('delete', url(b), ADMIN)); expect(spy).toHaveBeenCalledWith(sid(b.doc), role); } finally { spy.mockRestore(); }
      expect(await B.M[MODEL[role]].countDocuments({ _id: b.doc._id })).toBe(0);
    });
  }
  test('ancien compte, deux profils au même identifiant : effacer l\'un garde le fil à l\'autre', async () => {
    const p = await person(); const e = `meme676.${n}@gmail-test.org`;
    const o = await mk('owner', 'Ancien', e); const s = { role: 'sitter', doc: await B.M.Sitter.create({ _id: o.doc._id, name: 'Ancien', email: e, password: 'MotDePasse676!', verified: true }) };
    ok(await write(o, 'gardé')); ok(await call('delete', `/admin/owners/${sid(o.doc)}`, ADMIN));
    expect((await mine(s)).messages.map((m) => m.text)).toEqual(['gardé']);
    expect((await mine(p.o)).hasMessages).toBe(false);
  });
});

describe('personne ne s\'appelle « HoPetSit »', () => {
  const { isReserved, TEXT } = require('../src/utils/reservedName676');
  test('noms refusés et noms acceptés ; 9 langues', () => {
    for (const x of ['HoPetSit', 'H0PetSit', 'Hope Tsit', 'hópét sít', 'HOPETS1T', 'H-o-p-e-t-s-i-t', 'L\'équipe HoPetSit', 'HоPеtSit', 'ＨｏＰｅｔＳｉｔ', 'HoPet$it', 'Hopetslt']) expect([x, isReserved(x)]).toEqual([x, true]);
    for (const x of ['Hope Sitter', 'Support Martin', 'Admin', 'Hope Peters', 'Petit Simon', '', null, 'Noé Petsitter', '李小龙', 'Sophie Tessier']) expect([x, isReserved(x)]).toEqual([x, false]);
    expect(Object.keys(TEXT).sort()).toEqual(['de', 'en', 'es', 'fr', 'it', 'ja', 'ko', 'pl', 'pt']);
  });
  test('changement de nom refusé sur les 3 profils, rien d\'écrit ; un nom déjà porté ne bloque pas le profil ; coupe-circuit', async () => {
    n += 1;
    const routes = { owner: ['put', '/users/me/profile'], sitter: ['put', '/sitters/me/profile'], walker: ['patch', '/walkers/me'] };
    for (const [role, [m, url]] of Object.entries(routes)) {
      const w = await mk(role, 'Léa Roux', `nom676.${n}.${role}@gmail-test.org`); // eslint-disable-line no-await-in-loop
      const M = B.M[MODEL[role]]; const nameNow = async () => (await M.findById(w.doc._id).lean()).name;
      for (const b of [{ name: 'HoPetSit' }, { firstName: 'Hope', lastName: 'Tsit' }]) {
        const r = await call(m, url, w, { ...b, bio: 'x' }); // eslint-disable-line no-await-in-loop
        expect([role, r.status, r.body.code, r.body.error]).toEqual([role, 400, 'NAME_RESERVED_676', TEXT.fr]);
      }
      expect(await nameNow()).toBe('Léa Roux'); // eslint-disable-line no-await-in-loop
      expect((await call(m, url, w, { name: 'Léa Blanc' })).status).toBe(200); // eslint-disable-line no-await-in-loop
      await M.updateOne({ _id: w.doc._id }, { $set: { name: 'HoPetSit Test', firstName: 'HoPetSit', lastName: 'Test' } }); // eslint-disable-line no-await-in-loop
      expect((await call(m, url, w, { name: 'HoPetSit Test', bio: 'je garde mon nom' })).status).toBe(200); // eslint-disable-line no-await-in-loop
      process.env.NAME_GUARD_676 = 'off';
      expect((await call(m, url, w, { name: 'HoPetSit Autre' })).status).toBe(200); // eslint-disable-line no-await-in-loop
      delete process.env.NAME_GUARD_676;
    }
  });
  test('inscription par e-mail refusée, aucun compte créé', async () => {
    n += 1; const email = `inscr676.${n}@gmail-test.org`;
    process.env.SIGNUP_PROOF_ALL_676 = 'off'; process.env.SIGNUP_EMAIL_PROOF_REQUIRED = 'off';
    const sign = (name) => call('post', '/auth/signup', null, { role: 'owner', appLocale: 'es', user: { name, email, password: 'MotDePasse676!', acceptedTerms: true, city: 'Madrid', country: 'ES', mobile: '600000000', countryCode: '+34' } });
    const r = await sign('H0PetSit');
    expect([r.status, r.body.code, r.body.error]).toEqual([400, 'NAME_RESERVED_676', TEXT.es]);
    expect(await B.M.Owner.countDocuments({ email })).toBe(0);
    const good = await sign('Lucía Pérez'); expect([good.status, good.body.error]).toEqual([201, undefined]);
    delete process.env.SIGNUP_PROOF_ALL_676; delete process.env.SIGNUP_EMAIL_PROOF_REQUIRED;
  });
});

describe('le nom : Google, Apple et contact de la pub', () => {
  const social = (provider, name, email) => {
    require('../src/config/firebaseAdmin').auth = () => ({ verifyIdToken: async () => ({ uid: `uid-${email}`, email, email_verified: true, name, firebase: { sign_in_provider: provider } }) });
    return call('post', provider === 'apple.com' ? '/auth/apple' : '/auth/google', null, { idToken: 'x', role: 'owner', user: { city: 'Paris', country: 'FR', appLocale: 'fr' } });
  };
  for (const provider of ['google.com', 'apple.com']) {
    test(`${provider} : nom réservé refusé, vrai nom accepté, adresse prise comme nom jamais affichée « hopetsit »`, async () => {
      n += 1; const e = (x) => `${x}676.${n}@gmail-test.org`;
      const r = await social(provider, 'HoPetSit', e('nom'));
      expect([r.status, r.body.code]).toEqual([400, 'NAME_RESERVED_676']);
      expect(await B.M.Owner.countDocuments({ email: e('nom') })).toBe(0);
      expect((await social(provider, 'Paul Durand', e('paul'))).status).toBeLessThan(300);
      expect((await social(provider, undefined, e('hopetsit.fan'))).status).toBeLessThan(300);
      expect((await B.M.Owner.findOne({ email: e('hopetsit.fan') }).lean()).name).toBe('User');
    });
  }
  test('contact de la pub : jamais refusé, il prend le nom par défaut', async () => {
    n += 1; const { ensureLeadOwner } = require('../src/routes/adLeads2210');
    const lead = (firstName, x) => ({ firstName, email: `lead676.${n}.${x}@gmail-test.org`, city: 'Paris', country: 'FR', lang: 'fr' });
    expect((await ensureLeadOwner(lead('HoPetSit', 1))).name).toBe('Propriétaire');
    expect((await ensureLeadOwner(lead('Zoé', 2))).name).toBe('Zoé');
  });
});

test('fiche publique d\'un propriétaire : un profil jamais confirmé de la même adresse ne lit pas le nom de famille', async () => {
  const p = await person(); const faux = await mk('walker', 'Faux', p.e, { verified: false });
  const see = async (who) => ok(await call('get', `/users/owners/${sid(p.o.doc)}/public`, who)).owner.name;
  expect(await see(p.o)).toBe('Claire Martin'); expect(await see(p.s)).toBe('Claire Martin');
  expect(await see(faux)).not.toContain('Martin');
});
