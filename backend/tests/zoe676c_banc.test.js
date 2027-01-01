// 676 (ZOE, contrôle) — BANC : le vrai serveur écoute, l'app 675 puis 676 s'y branche. Repris du banc de PAM.
// 01/01/2027 (NEO, build 676, lot K) — UNE SEULE CONVERSATION ENTRE DEUX PERSONNES, côté serveur (`par=personne`).
// VRAIE base Mongo en mémoire, VRAIE application Express, VRAIS jetons et vrai contrôle d'accès (requireAuth).
// Simulés : les envois (push, e-mail), les limites d'appels, le direct (voir personThreadsSocket676.test.js).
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
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: async () => ({ url: 'https://res.cloudinary.com/x/v.m4a', publicId: 'v', resourceType: 'video', duration: 3 }) }));
jest.mock('../src/utils/geocodeCity', () => require('./helpers667/simulations').geocode());

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const bank = require('./helpers667/banc');

const { B } = bank;
jest.setTimeout(120000);
let Conversation; let Message; let pause; let emitter;
const ENV = { ...process.env };
beforeAll(async () => {
  await bank.start();
  Conversation = require('../src/models/Conversation'); Message = require('../src/models/Message');
  await Conversation.init();
  pause = require('../src/services/chatPause1912');
  emitter = require('../src/sockets/emitter');
}, 180000);
afterAll(bank.stop, 60000);
beforeEach(() => { process.env.CHAT_PERSONNE_676 = 'on'; emitter.emitChatMessage.mockClear(); });
afterEach(() => {
  for (const k of ['CHAT_PERSONNE_676', 'CHAT_FREE_UNTIL_USERS', 'CHAT_VERIFIED_676', 'CHAT_PAUSE_1912']) { if (ENV[k] === undefined) delete process.env[k]; else process.env[k] = ENV[k]; }
});

let n = 0;
const sid = (v) => String(v._id || v);
const tokenOf = (who) => jwt.sign({ id: sid(who.doc), role: who.role }, process.env.JWT_SECRET);
const call = (method, url, who, body) => {
  const r = request(B.app)[method](`/api/v1${url}`).set({ Authorization: `Bearer ${tokenOf(who)}`, 'X-App-Version': '23.1.700+676' });
  return method === 'get' ? r : r.send(body || {});
};
const PAR = '?par=personne';
const ok = (r, code = 200) => { if (r.status !== code) throw new Error(`${r.request.method} ${r.request.url} → ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`); return r.body; };
const mk = async (role, name, email, extra = {}) => {
  const M = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' }[role];
  return { role, doc: await B.M[M].create({ name, email, password: 'MotDePasse676!', verified: true, acceptedTerms: true, appLocale: 'fr', city: 'Paris', mobile: '0612345678', countryCode: '+33', ...extra }) };
};
/** Daniel (propriétaire, gardien, promeneur) et John (propriétaire, gardien), chacun son adresse. */
const people = async () => {
  n += 1;
  const d = `daniel676.${n}@example.org`; const j = `john676.${n}@example.org`;
  return {
    dO: await mk('owner', 'Daniel', d), dS: await mk('sitter', 'Daniel', d), dW: await mk('walker', 'Daniel', d),
    jO: await mk('owner', 'John', j), jS: await mk('sitter', 'John', j), d, j,
  };
};
const T0 = Date.now() - 10 * 86400000;
const at = (h) => new Date(T0 + h * 3600e3);
const thread = async (fields, msgs) => {
  const last = msgs[msgs.length - 1];
  const c = await Conversation.create({ lastMessage: last.body, lastMessageAt: last.at, ...fields });
  await Message.collection.insertMany(msgs.map((m) => ({ conversationId: c._id, senderRole: m.from.role, senderId: m.from.doc._id, body: m.body, attachments: [], type: 'text', deliveredAt: null, readAt: null, deletedAt: null, createdAt: m.at, updatedAt: m.at })));
  return c;
};
/** A : John propriétaire ↔ Daniel gardien (le plus récent). B : Daniel propriétaire ↔ John gardien. Messages croisés. */
const world = async () => {
  const p = await people();
  p.A = await thread({ ownerId: p.jO.doc._id, sitterId: p.dS.doc._id, sitterUnreadCount: 2, ownerUnreadCount: 1 }, [
    { from: p.jO, body: 'a1', at: at(2) }, { from: p.dS, body: 'a2', at: at(4) }, { from: p.jO, body: 'a3', at: at(6) }]);
  p.B = await thread({ ownerId: p.dO.doc._id, sitterId: p.jS.doc._id, ownerUnreadCount: 1, sitterUnreadCount: 0 }, [
    { from: p.dO, body: 'b1', at: at(1) }, { from: p.jS, body: 'b2', at: at(3) }, { from: p.dO, body: 'b3', at: at(5) }]);
  return p;
};
const clean = (v) => JSON.parse(JSON.stringify(v, (k, x) => (['updatedAt', 'isOnline', 'readAt', 'deliveredAt', 'lastReadAt', 'ownerLastReadAt', 'sitterLastReadAt'].includes(k) ? undefined : x)));
const snapshot = async () => clean(await Promise.all([Conversation.find().sort({ _id: 1 }).lean(), Message.find().sort({ _id: 1 }).lean()]));
const rowWith = (body, c) => body.conversations.find((r) => (r.threadIds || [r.id]).includes(sid(c)));


test('banc', async () => {
  const fs = require('fs'); const out = process.env.BANC_OUT;
  if (!out) return; // ne fait rien dans la série complète
  process.env.CHAT_PERSONNE_676 = process.env.BANC_SWITCH || 'off';
  process.env.CHAT_FREE_UNTIL_USERS = '100000';
  const p = await world();
  p.C = await thread({ ownerId: p.jO.doc._id, walkerId: p.dW.doc._id, sitterUnreadCount: 1 }, [{ from: p.dW, body: 'c1', at: at(7) }, { from: p.jO, body: 'c2', at: at(8) }]);
  p.F = await Conversation.create({ friendChat: true, participants: [{ userId: p.dO.doc._id, userModel: 'Owner', unreadCount: 3 }, { userId: p.jS.doc._id, userModel: 'Sitter', unreadCount: 0 }], lastMessage: 'f1', lastMessageAt: at(9) });
  await Message.collection.insertMany([{ conversationId: p.F._id, senderRole: 'sitter', senderId: p.jS.doc._id, body: 'f1', attachments: [], type: 'text', deliveredAt: null, readAt: null, deletedAt: null, createdAt: at(9), updatedAt: at(9) }]);
  const srv = B.app;
  const who = {}; for (const k of ['dO', 'dS', 'dW', 'jO', 'jS']) who[k] = { id: sid(p[k].doc), role: p[k].role, token: tokenOf(p[k]) };
  fs.writeFileSync(out, JSON.stringify({ port: srv.address().port, threads: { A: sid(p.A), B: sid(p.B), C: sid(p.C), F: sid(p.F) }, who }));
  const end = Date.now() + 110000; while (Date.now() < end && !fs.existsSync(`${out}.stop`)) await new Promise((r) => setTimeout(r, 200));
  const rows = await Message.find().sort({ createdAt: 1 }).lean();
  fs.writeFileSync(`${out}.db`, JSON.stringify(rows.map((m) => ({ t: sid(m.conversationId), role: m.senderRole, by: sid(m.senderId), body: m.body, deleted: !!m.deletedAt }))));
  srv.closeAllConnections && srv.closeAllConnections();
}, 120000);
