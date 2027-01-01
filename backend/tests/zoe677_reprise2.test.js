// 01/01/2027 (ZOE, recontrôle du 677) — LA VRAIE PERSONNE OUVRE LE PROFIL CRÉÉ À PART AVEC SON ADRESSE : temps réel (vrai serveur,
// vraie prise web), amis de l'autre, identité de l'autre, profil banni, et « à l'envers ».
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
jest.mock('../src/services/airwallexService', () => require('./helpers667/simulations').airwallex(jest.requireActual('../src/services/airwallexService')));
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters());
jest.mock('../src/services/emailService', () => ({ ...require('./helpers667/simulations').email(jest.requireActual('../src/services/emailService')), sendVerificationEmail: async (to, code) => { (global.CODES = global.CODES || {})[to] = code; } }));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x', sendEachForMulticast: async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] }) }) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: async () => ({}) }));
jest.mock('../src/utils/geocodeCity', () => require('./helpers667/simulations').geocode());
const request = require('supertest');
const bank = require('./helpers667/banc');

const { B } = bank;
jest.setTimeout(120000);
beforeAll(bank.start, 180000);
afterAll(bank.stop, 60000);
const sid = (v) => String(v._id || v.id || v);
const MINE = 'MotDePasseVrai677!'; const HIS = 'MotDePasseFaux677!';
const NAME = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' };
let n = 0;
const mk = (role, email, password, extra = {}) => B.M[NAME[role]].create({ name: `Nom ${role}`, email, password, verified: true, acceptedTerms: true, appLocale: 'fr', city: 'Paris', ...extra });
const login = (email, password, role) => request(B.app).post('/api/v1/auth/login').send({ email, password, role });
const as = (method, url, token, body) => { const r = request(B.app)[method](`/api/v1${url}`).set({ Authorization: `Bearer ${token}`, 'X-App-Version': '23.1.700+677' }); return method === 'get' ? r : r.send(body); };
const sw = (token, targetRole) => as('post', '/users/switch-role', token, { targetRole });
const group = async (id) => (await require('../src/utils/identityGroup').identityGroup(sid(id))).ids.sort();
const raw = (role, id) => B.M[NAME[role]].collection.findOne({ _id: new (require('mongoose').Types.ObjectId)(String(id)) });


const secret = async (real, role) => { // une conversation secrète de la vraie personne
  const C = require('../src/models/Conversation'); const j = await mk(role === 'owner' ? 'sitter' : 'owner', `zoej${n}.${Math.random().toString(36).slice(2, 7)}@example.org`, MINE);
  const conv = await C.create(role === 'owner' ? { ownerId: real._id, sitterId: j._id, lastMessage: 'secretmessage', lastMessageAt: new Date() } : { ownerId: j._id, [`${role}Id`]: real._id, lastMessage: 'secretmessage', lastMessageAt: new Date() });
  await require('../src/models/Message').collection.insertOne({ conversationId: conv._id, senderRole: role === 'owner' ? 'sitter' : 'owner', senderId: j._id, body: 'secretmessage', attachments: [], type: 'text', readAt: null, deletedAt: null, createdAt: new Date(), updatedAt: new Date() });
  return conv;
};
const reads = async (token, conv) => { const r = await as('get', `/conversations/${sid(conv)}/messages`, token); return r.status === 200 && JSON.stringify(r.body).includes('secretmessage'); };
const mail = () => { n += 1; return `zoepart${n}@example.org`; };
const day = (k) => new Date(Date.now() + k * 86400000);


const approve = async (doc, role, session, status = 'Approved') => { const spy = jest.spyOn(require('../src/services/diditService'), 'verifyWebhookSignature').mockReturnValue(true); const res = { status(c) { this.code = c; return this; }, json() { return this; } };
  await require('../src/controllers/kycController').diditWebhook({ headers: {}, rawBody: JSON.stringify({ webhook_type: 'status.updated', session_id: session, status, vendor_data: `${role}_${sid(doc)}` }) }, res); spy.mockRestore(); return res.code; };
const pair = async (me, his, extraMe = {}, extraHis = {}) => { const e = mail(); const real = await mk(me, e, MINE, extraMe); const fake = await mk(his, e, HIS, { verified: false, ...extraHis });
  return { e, real, fake, mine: (await login(e, MINE, me)).body.token, t: (await login(e, HIS, his)).body.token }; };

// ─── Temps réel : protocole socket.io parlé à la main (aucune simulation) ───
let io;
const live = (token) => new Promise((ok) => {
  const ws = new WebSocket(`ws://127.0.0.1:${B.app.address().port}/socket.io/?EIO=4&transport=websocket`); const c = { ws, state: 'attente', closed: false, all: [] };
  ws.onmessage = (m) => { const d = String(m.data); c.all.push(d); if (d[0] === '0') ws.send(`40${JSON.stringify({ token })}`); else if (d.startsWith('40')) { c.state = 'ouverte'; ok(c); } else if (d.startsWith('44')) { c.state = 'refusée'; ok(c); } else if (d === '2') ws.send('3'); else if (d.startsWith('41')) c.closed = true; };
  ws.onclose = () => { c.closed = true; if (c.state === 'attente') { c.state = 'refusée'; ok(c); } };
});
const heard = (c) => c.all.filter((d) => d.includes('secretdirect')).length;
afterAll(async () => { if (io) await new Promise((ok) => { io.close(() => ok()); setTimeout(ok, 1500).unref(); }); });
test('temps réel : un message pour la vraie personne arrive chez elle, jamais chez l\'autre, avant et après qu\'elle a ouvert son profil', async () => {
  io = io || require('../src/sockets')(B.app); const w = await pair('owner', 'sitter'); const conv = await secret(w.real, 'owner');
  const j = await B.M.Sitter.findById(conv.sitterId); const tj = (await login(j.email, MINE, 'sitter')).body.token; const his = await live(w.t); const mine = await live(w.mine);
  const say = async () => { expect([200, 201]).toContain((await as('post', `/conversations/${sid(conv)}/messages`, tj, { body: 'secretdirect' })).status); await bank.wait(600); };
  await say(); const r = await sw(w.mine, 'sitter'); expect(r.status).toBe(200); await say();
  expect({ elle: heard(mine) >= 2, lui: heard(his), prises: [mine.closed, his.closed] }).toEqual({ elle: true, lui: 0, prises: [false, false] });
  for (const c of [his, mine]) c.ws.close(); await bank.wait(100);
});

test('les AMIS de l\'autre : un complice, ami du faux profil, ne voit pas la position en direct de la vraie personne', async () => {
  const w = await pair('owner', 'sitter'); const ami = await mk('owner', mail(), MINE); const ta = (await login(ami.email, MINE, 'owner')).body.token;
  await require('../src/models/Friendship').create({ requesterId: ami._id, requesterModel: 'Owner', addresseeId: w.fake._id, addresseeModel: 'Sitter', status: 'accepted', acceptedAt: new Date() });
  const sees = async () => JSON.stringify((await as('get', '/friends/live-positions', ta)).body).includes('48.8712');
  const share = () => B.M.Owner.collection.updateOne({ _id: w.real._id }, { $set: { location: { type: 'Point', coordinates: [2.3312, 48.8712], city: 'Paris', updatedAt: new Date(), liveShareActive: true } } });
  await share(); expect(await sees()).toBe(false); // avant : deux personnes différentes
  expect((await sw(w.mine, 'sitter')).status).toBe(200); await share();
  expect(await sees()).toBe(false);
});

test.failing('CONSTAT, après le 677 (Didit) : une session qui n\'est pas celle du profil le valide quand même', async () => {
  const s2 = await mk('sitter', mail(), MINE, { kycApplicantId: 'session-en-cours', kycStatus: 'pending_verification' }); await approve(s2, 'sitter', 'une-autre-session');
  expect((await raw('sitter', s2._id)).kycStatus).toBe('pending_verification');
});

test('À L\'ENVERS : personne n\'a confirmé la boîte ; l\'autre valide SA pièce, puis « change de profil » : il n\'entre pas chez la vraie personne, qui garde tous ses accès', async () => {
  const w = await pair('owner', 'sitter', { verified: false }); const conv = await secret(w.real, 'owner');
  await approve(w.fake, 'sitter', 's-faux'); const r = await sw(w.t, 'owner'); expect([(await raw('sitter', w.fake._id)).kycStatus, (await raw('sitter', w.fake._id)).verified]).toEqual(['verified', false]);
  expect({ refus: [r.status, r.body.code, r.body.token], sonJeton: (await as('get', '/users/me/roles', w.mine)).status, sonMotDePasse: (await login(w.e, MINE, 'owner')).status, elleLit: await reads(w.mine, conv) })
    .toEqual({ refus: [403, 'EMAIL_NOT_VERIFIED', undefined], sonJeton: 200, sonMotDePasse: 200, elleLit: true });
});

test('le profil de l\'autre est BANNI : la personne qui l\'ouvre n\'est pas touchée par ce bannissement (ses accès, ses messages, ses demandes)', async () => {
  const w = await pair('owner', 'sitter'); const conv = await secret(w.real, 'owner'); await B.M.Sitter.collection.updateOne({ _id: w.fake._id }, { $set: { status: 'banned' } });
  const r = await sw(w.mine, 'sitter'); const mute = await require('../src/utils/closedAccount3012').mutedChat({ role: 'owner', userId: sid(w.real), type: 'NEW_MESSAGE', data: {} });
  const write = await as('post', `/conversations/${sid(conv)}/messages`, w.mine, { body: 'bonjour' });
  console.log('BANNI', r.status, 'jeton gardien →', (await as('get', '/users/me/roles', r.body.token)).status, 'statut', (await raw('sitter', w.fake._id)).status);
  expect({ lit: await reads(w.mine, conv), ecrit: [200, 201].includes(write.status), muette: mute }).toEqual({ lit: true, ecrit: true, muette: false });
});
