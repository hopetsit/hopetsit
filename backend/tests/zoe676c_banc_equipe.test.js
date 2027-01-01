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
  app = require('../src/app'); // les routes sont branchées dans app.js : c'est ce branchement qu'on joue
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
const person = async () => { n += 1; const e = `claire676.${n}@gmail-test.org`; return { e, o: await mk('owner', 'Claire Martin', e), s: await mk('sitter', 'Claire Martin', e), w: await mk('walker', 'Claire Martin', e) }; };
let k = 0; const key = () => `cle-676-${(k += 1)}-abcdefgh`;
const say = (who, text, kk = key(), extra = {}) => call('post', '/team-chat', who, { text, key: kk, ...extra });
const write = (who, text, x = {}) => call('post', '/admin/team-chat/messages', ADMIN, { role: who.role, userId: sid(who.doc), text, key: key(), ...x });
const mine = async (who, q = '') => ok(await call('get', `/team-chat${q}`, who));
const events = (ev) => emitter.emitToUsersAllRoles.mock.calls.filter((c) => c[1] === ev);
const count = async () => [await Thread.countDocuments(), await Msg.countDocuments()];


// 676 (ZOE) repris du banc de PAM, promeneur ajoute. banc (lot N) : le vrai serveur écoute, l'app s'y branche. /ctl : ce que ferait l'admin ou Render, et le direct émis.
test('banc', async () => {
  const fs = require('fs'); const http = require('http'); const express = require('express'); const out = process.env.BANC_OUT; if (!out) return;
  const p = await person(); let old = false;
  const front = express();
  front.get('/ctl', async (req, res) => {
    const q = req.query;
    if (q.set) process.env[q.set] = q.to || '';
    if (q.old) old = q.old === '1';
    if (q.team) { const r = await write(p.o, q.team); return res.json({ status: r.status }); }
    res.json({ events: emitter.emitToUsersAllRoles.mock.calls.filter((c) => String(c[1]).startsWith('team:')).map((c) => ({ ev: c[1], data: c[2] })), bell: await N.countDocuments({ type: 'admin_private_2712', readAt: null }) });
  });
  front.use((req, res, next) => (old && req.path.startsWith('/api/v1/team-chat') ? res.status(404).json({ error: 'Route not found' }) : next()));
  front.use(app);
  process.env.TEAM_CHAT_676 = 'off';
  const srv = http.createServer(front); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const who = {}; for (const k2 of ['o', 's', 'w']) who[k2] = { id: sid(p[k2].doc), role: p[k2].role, token: jwt.sign({ id: sid(p[k2].doc), role: p[k2].role }, process.env.JWT_SECRET) };
  fs.writeFileSync(out, JSON.stringify({ port: srv.address().port, who }));
  const end = Date.now() + 110000; while (Date.now() < end && !fs.existsSync(`${out}.stop`)) await new Promise((r) => setTimeout(r, 200));
  const rows = await Msg.find().sort({ createdAt: 1 }).lean();
  fs.writeFileSync(`${out}.db`, JSON.stringify({ threads: await Thread.countDocuments(), rows: rows.map((m) => `${m.from} (${m.role}) : ${m.text}`) }));
  srv.closeAllConnections(); srv.close();
}, 120000);
