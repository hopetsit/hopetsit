// 01/01/2027 (ZOE, contrôle du 677) — L'INVERSE : une personne EN RÈGLE ne perd rien. Plus : les effacements et les téléphones
// par de vrais parcours (pas des lignes écrites à la main).
global.PUSH = [];
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
jest.mock('../src/services/airwallexService', () => require('./helpers667/simulations').airwallex(jest.requireActual('../src/services/airwallexService')));
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters());
jest.mock('../src/services/emailService', () => ({ ...require('./helpers667/simulations').email(jest.requireActual('../src/services/emailService')), sendVerificationEmail: async (to, code) => { (global.CODES = global.CODES || {})[to] = code; } }));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x', sendEachForMulticast: async (m) => (global.PUSH.push(m), { successCount: m.tokens.length, failureCount: 0, responses: [] }) }) }));
jest.mock('../src/sockets', () => ({ emitToUser: () => {}, emitToUsersAllRoles: () => 0 }));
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


const { identityGroup } = require('../src/utils/identityGroup');
const O = () => new (require('mongoose').Types.ObjectId)();
/** Écrit les profils comme ils sont en base (champ `verified` absent compris). */
const put = async (rows) => { const e = mail(); const out = []; for (const r of rows) { const d = { _id: r.id || O(), name: 'X', email: e, password: 'x', status: 'active', createdAt: new Date(), updatedAt: new Date(), ...(r.v === undefined ? {} : { verified: r.v }), ...(r.link ? { oldId: r.link } : {}) }; await B.M[NAME[r.role]].collection.insertOne(d); out.push({ ...r, id: d._id }); } return out; };

test('les TROIS façons de regrouper une personne répondent pareil : 3 profils × confirmé / jamais / sans le champ × relié ou à part', async () => {
  const { personIndex, resetPersonCache } = require('../src/utils/personScope'); const { expandIdentityIds } = require('../src/sockets/emitter');
  const V = [true, false, undefined]; const bad = []; let seen = 0;
  for (const a of V) for (const b of V) for (const c of V) for (const links of ['aucun', 'b→a', 'c→a', 'b,c→a']) {
    const A = O(); const rows = await put([{ role: 'owner', v: a, id: A }, { role: 'sitter', v: b, link: links.includes('b') ? A : null }, { role: 'walker', v: c, link: links.includes('c→') ? A : null }]);
    resetPersonCache(); const ix = await personIndex(rows.map((r) => r.id));
    for (const r of rows) { seen += 1; const s = (x) => [...x].map(String).sort().join(); const g = s((await identityGroup(sid(r.id))).ids);
      const x = { situation: `${a}/${b}/${c} ${links} depuis ${r.role}`, groupe: g.split(',').length, lot: ix.get(sid(r.id)).ids.length, direct: [...await expandIdentityIds([sid(r.id)])].length };
      if (g !== s(ix.get(sid(r.id)).ids) || g !== s(await expandIdentityIds([sid(r.id)]))) bad.push(x);
      // Règle attendue, réécrite ici : personne de confirmé → tous ; sinon « les miens » = même lien, ou tous les deux du côté réel.
      const lk = (q) => sid(q.link || q.id); const any = rows.some((q) => q.v === true); const real = new Set(rows.filter((q) => q.v !== false).map(lk));
      const want = rows.filter((q) => !any || lk(q) === lk(r) || (real.has(lk(q)) && real.has(lk(r)))).map((q) => q.id); if (g !== s(want)) bad.push({ ...x, attendu: want.length });
    } }
  expect([seen, bad]).toEqual([324, []]);
});
test('même identifiant dans deux collections (profil propriétaire recréé par le changement de profil) : les trois regroupements sont d\'accord', async () => {
  const { personIndex, resetPersonCache } = require('../src/utils/personScope'); const bad = [];
  for (const [vo, vs, vw] of [[true, true, true], [false, true, true], [true, false, true], [false, false, true], [undefined, false, true], [false, undefined, true]]) {
    const A = O(); const rows = await put([{ role: 'owner', v: vo, id: A, link: A }, { role: 'sitter', v: vs, id: A }, { role: 'walker', v: vw }]); resetPersonCache();
    const ix = await personIndex([A, rows[2].id]); const s = (x) => [...new Set([...x].map(String))].sort().join();
    for (const id of [A, rows[2].id]) { const g = s((await identityGroup(sid(id))).ids); const l = s(ix.get(sid(id)).ids); if (g !== l) bad.push({ owner: vo, sitter: vs, walker: vw, depuis: sid(id) === sid(A) ? 'id partagé' : 'promeneur', groupe: g.split(',').length, lot: l.split(',').length }); }
  }
  expect(bad).toEqual([]);
});
test('une personne dont AUCUN profil n\'est confirmé valide son identité sur un seul : elle garde son autre profil (fils de discussion)', async () => {
  jest.spyOn(require('../src/services/diditService'), 'verifyWebhookSignature').mockReturnValue(true);
  const e = mail(); const s = await mk('sitter', e, MINE, { verified: false }); const w = await mk('walker', e, MINE, { verified: false }); const conv = await secret(w, 'walker');
  const t = (await login(e, MINE, 'sitter')).body.token; expect(await reads(t, conv)).toBe(true);
  const res = { status(c) { this.code = c; return this; }, json() { return this; } };
  await require('../src/controllers/kycController').diditWebhook({ headers: {}, rawBody: JSON.stringify({ webhook_type: 'status.updated', session_id: 's1', status: 'Approved', vendor_data: `sitter_${sid(s)}` }) }, res);
  jest.restoreAllMocks(); expect((await raw('sitter', s._id)).kycStatus).toBe('verified'); expect(await reads(t, conv)).toBe(true);
});

test('F, par de vrais parcours : Paul (gardien) écrit à Anne et la demande en ami, puis efface son compte : plus aucune ligne née de lui, celle de Luc reste', async () => {
  const anne = await mk('owner', mail(), MINE); const mkP = async (role) => { const d = await mk(role, mail(), MINE); return { d, role, t: (await login(d.email, MINE, role)).body.token }; };
  const paul = await mkP('sitter'); const luc = await mkP('walker'); const C = require('../src/models/Conversation');
  for (const p of [paul, luc]) { const c = await C.create({ ownerId: anne._id, [`${p.role}Id`]: p.d._id, lastMessage: '', lastMessageAt: new Date() }); const r = await as('post', `/conversations/${sid(c)}/messages`, p.t, { body: `bonjour de ${p.role}` }); expect([200, 201]).toContain(r.status);
    await as('post', '/friends/request', p.t, { addresseeId: sid(anne), addresseeRole: 'owner', targetId: sid(anne), targetRole: 'owner', userId: sid(anne), role: 'owner' }); }
  await bank.wait(800); const who = (x) => { const id = String(x.actorId || (x.data || {}).fromUserId); return id === sid(paul.d) ? 'paul' : id === sid(luc.d) ? 'luc' : id; }; // une demande d'ami n'a pas d'auteur, seulement `data`
  const rows = async () => (await B.M.Notification.find({ recipientId: anne._id }).lean()).map((x) => `${x.type}|${x.actorRole}|${who(x)}`).sort();
  const before = await rows(); expect(before.map((x) => x.split('|').pop())).toEqual(expect.arrayContaining(['luc', 'luc', 'paul', 'paul'])); expect(before).toHaveLength(4);
  expect((await as('delete', '/users/me', paul.t, {})).status).toBe(200); expect(await rows()).toEqual(before.filter((x) => !x.endsWith('|paul')));
});
test('D, par un vrai message : la personne a un profil gardien banni ; son téléphone rangé là ne sonne pas, celui du profil propriétaire sonne', async () => {
  const e = mail(); const o = await mk('owner', e, MINE, { fcmTokens: ['tel-ouvert'] }); await mk('sitter', e, MINE, { oldId: o._id, status: 'banned', fcmTokens: ['tel-banni'] });
  const j = await mk('sitter', mail(), MINE); const c = await require('../src/models/Conversation').create({ ownerId: o._id, sitterId: j._id, lastMessage: '', lastMessageAt: new Date() });
  global.PUSH.length = 0; expect([200, 201]).toContain((await as('post', `/conversations/${sid(c)}/messages`, (await login(j.email, MINE, 'sitter')).body.token, { body: 'bonjour' })).status);
  for (let i = 0; i < 30 && !global.PUSH.length; i += 1) await bank.wait(100); await bank.wait(300); expect([...new Set(global.PUSH.flatMap((m) => m.tokens))]).toEqual(['tel-ouvert']);
});
test('E, heures précises (pas « jour seul ») : commencée depuis 3 jours avec un candidat = en ligne ; finie = plus en ligne ; sans candidat = plus en ligne', async () => {
  const look = async (from, to, cand) => { const o = await mk('owner', mail(), MINE); const j = await mk('sitter', mail(), MINE);
    const p = await B.M.Post.create({ ownerId: o._id, postType: 'request', status: 'open', body: 'x', serviceTypes: ['house_sitting'], startDate: day(from), endDate: day(to), location: { city: 'Paris', lat: 48.85, lng: 2.35 } });
    if (cand) await B.M.Application.collection.insertOne({ ownerId: o._id, sitterId: j._id, walkerId: null, postId: p._id, petIds: [], status: cand, serviceType: 'house_sitting', startDate: day(from), endDate: day(to), archivedAt: null, pricing: { totalPrice: 60, currency: 'EUR' }, createdAt: new Date(), updatedAt: new Date() });
    return (await as('get', '/posts/my', (await login(o.email, MINE, 'owner')).body.token)).body.reachSummary655.requests; };
  expect({ attend: await look(-3, 4, 'pending'), refuse: await look(-3, 4, 'rejected'), personne: await look(-3, 4), finie: await look(-6, -2, 'pending'), future: await look(3, 5) }).toEqual({ attend: 1, refuse: 0, personne: 0, finie: 0, future: 1 });
});

test('F, suite : la demande d\'ami de Paul dans la cloche d\'Anne part aussi quand il efface son compte', async () => {
  const anne = await mk('owner', mail(), MINE); const paul = await mk('sitter', mail(), MINE); const t = (await login(paul.email, MINE, 'sitter')).body.token;
  const r = await as('post', '/friends/request', t, { addresseeId: sid(anne), addresseeRole: 'owner', targetId: sid(anne), targetRole: 'owner', userId: sid(anne), role: 'owner' }); expect([200, 201]).toContain(r.status); await bank.wait(600);
  const rows = () => B.M.Notification.find({ recipientId: anne._id }).lean(); const before = await rows(); expect(before).toHaveLength(1);
  expect((await as('delete', '/users/me', t, {})).status).toBe(200); expect(await rows()).toHaveLength(0);
});
