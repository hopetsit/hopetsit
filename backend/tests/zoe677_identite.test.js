// 01/01/2027 (ZOE, recontrôle du 677) — « CONFIRMÉ » = LA BOÎTE E-MAIL, RIEN D'AUTRE : identité par Didit, Persona, l'écran de
// l'app et la main de l'admin, acceptée puis refusée. Ce que peut faire un prestataire jamais confirmé qui a son badge. Et les
// autres réparations : points, lieu choisi, l'admin par personne.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
jest.mock('../src/services/airwallexService', () => require('./helpers667/simulations').airwallex(jest.requireActual('../src/services/airwallexService')));
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters());
jest.mock('../src/services/emailService', () => ({ ...require('./helpers667/simulations').email(jest.requireActual('../src/services/emailService')), sendVerificationEmail: async (to, code) => { (global.CODES = global.CODES || {})[to] = code; } }));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x', sendEachForMulticast: async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] }) }) }));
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


const jwt = require('jsonwebtoken');
const didit = () => require('../src/services/diditService'); const persona = () => require('../src/services/personaService'); const kyc = () => require('../src/controllers/kycController');
const res = () => ({ status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } });
const ADMIN = () => jwt.sign({ id: String(new (require('mongoose').Types.ObjectId)()), role: 'admin' }, process.env.JWT_SECRET);
const hook = { // les quatre portes par lesquelles une identité est acceptée ou refusée
  Didit: async (d, r, ok) => { jest.spyOn(didit(), 'verifyWebhookSignature').mockReturnValue(true); await kyc().diditWebhook({ headers: {}, rawBody: JSON.stringify({ webhook_type: 'status.updated', session_id: 's1', status: ok ? 'Approved' : 'Declined', vendor_data: `${r}_${sid(d)}` }) }, res()); },
  Persona: async (d, r, ok) => { jest.spyOn(persona(), 'verifyWebhookSignature').mockReturnValue(true); await kyc().personaWebhook({ headers: {}, rawBody: JSON.stringify({ data: { attributes: { name: 'inquiry.x', payload: { data: { id: 'inq_1', attributes: { status: ok ? 'approved' : 'declined', 'reference-id': `${r}_${sid(d)}` } } } } } }) }, res()); },
  'écran de l\'app (Didit)': async (d, r, ok) => { jest.spyOn(didit(), 'isConfigured').mockReturnValue(true); jest.spyOn(didit(), 'getSessionDecision').mockResolvedValue({ status: ok ? 'Approved' : 'Declined' }); await B.M[NAME[r]].collection.updateOne({ _id: d._id }, { $set: { kycStatus: 'pending_verification', kycApplicantId: 's1' } });
    const x = res(); await kyc().getStatus({ user: { id: sid(d), role: r }, headers: {}, query: {} }, x); },
  'main de l\'admin': async (d, r, ok) => { const x = await as('patch', `/admin/identity-verifications/${sid(d)}`, ADMIN(), { action: ok ? 'approve' : 'reject', reason: 'floue', confirmUnchecked: true }); expect(x.status).toBe(200); },
};
afterEach(() => jest.restoreAllMocks());
describe.each(Object.keys(hook))('identité par : %s', (way) => {
  test.each(['sitter', 'walker'])('%s jamais confirmé, accepté : son badge, mais pas « confirmé »', async (r) => { const d = await mk(r, mail(), MINE, { verified: false }); await hook[way](d, r, true); const x = await raw(r, d._id); expect([x.kycStatus, x.verified]).toEqual(['verified', false]); });
  test('personne confirmée, pièce REFUSÉE : elle reste confirmée, garde ses deux profils et ses messages', async () => {
    const e = mail(); const s = await mk('sitter', e, MINE); const o = await mk('owner', e, MINE); const conv = await secret(o, 'owner'); const t = (await login(e, MINE, 'sitter')).body.token; await hook[way](s, 'sitter', false);
    const x = await raw('sitter', s._id); expect([x.kycStatus, x.verified, await reads(t, conv), (await group(s._id)).length]).toEqual(['rejected', true, true, 2]);
  });
});
test('admin : accepter, puis REFUSER : ni posé ni retiré, pour un confirmé comme pour un jamais confirmé', async () => {
  for (const v of [true, false]) { const d = await mk('sitter', mail(), MINE, { verified: v }); await hook['main de l\'admin'](d, 'sitter', true); await hook['main de l\'admin'](d, 'sitter', false); const x = await raw('sitter', d._id); expect([x.verified, x.kycStatus]).toEqual([v, 'rejected']); }
});
test('un prestataire jamais confirmé, identité validée : il se connecte et lit son portefeuille ; RETIRER son argent lui demande d\'abord son adresse ; une fois le code tapé, ce refus disparaît', async () => {
  const e = mail(); const d = await mk('sitter', e, MINE, { verified: false, walletBalance: 50, walletCurrency: 'EUR' }); await hook.Didit(d, 'sitter', true); const t = (await login(e, MINE, 'sitter')).body.token;
  expect((await as('get', '/wallet', t)).status).toBe(200); const no = await as('post', '/wallet/withdraw', t, { amount: 20, method: 'iban' }); expect([no.status, no.body.code]).toEqual([403, 'EMAIL_NOT_VERIFIED']);
  expect((await request(B.app).post('/api/v1/auth/verify').query({ email: e }).send({ code: global.CODES[e], role: 'sitter' })).status).toBe(200);
  const yes = await as('post', '/wallet/withdraw', t, { amount: 20, method: 'iban' }); expect(yes.body.code).not.toBe('EMAIL_NOT_VERIFIED'); expect((await raw('sitter', d._id)).kycStatus).toBe('verified');
});
test('POINTS : le faux profil en dépense, la vraie personne garde les siens ; et l\'inverse ; ses propres profils reliés, eux, baissent ensemble', async () => {
  const e = mail(); const P = { pawPoints: 5000, pawPointsSpendable: 5000 }; const real = await mk('owner', e, MINE, P); const mineToo = await mk('walker', e, MINE, P); const fake = await mk('sitter', e, HIS, { verified: false, ...P });
  const left = async () => [(await raw('owner', real._id)).pawPointsSpendable, (await raw('walker', mineToo._id)).pawPointsSpendable, (await raw('sitter', fake._id)).pawPointsSpendable];
  const a = await as('post', '/pawpoints/redeem/perk_boost_24h', (await login(e, HIS, 'sitter')).body.token, {}); expect(a.status).toBe(200); expect(await left()).toEqual([5000, 5000, 4500]);
  const b = await as('post', '/pawpoints/redeem/perk_gold_frame', (await login(e, MINE, 'owner')).body.token, {}); expect(b.status).toBe(200); expect(await left()).toEqual([4000, 4000, 4500]);
});
test('LIEU CHOISI : notes seules = rien ; `placeChosen: false` respecté même si le lieu change ; `true` ou un vrai changement = choisi', async () => {
  const e = mail(); const o = await mk('owner', e, MINE); const t = (await login(e, MINE, 'owner')).body.token;
  const run = async (body, from = {}) => { const p = await B.M.Post.create({ ownerId: o._id, postType: 'request', status: 'open', body: 'x', serviceTypes: ['pet_sitting'], startDate: day(5), endDate: day(8), location: { city: 'Paris', lat: 48.85, lng: 2.35 }, serviceLocation: 'at_owner', placeChosen667: null, ...from });
    const r = await as('patch', `/posts/${sid(p)}`, t, body); expect(r.status).toBe(200); return (await B.M.Post.findById(p._id).lean()).placeChosen667 === true; };
  expect({ notes: await run({ notes: 'dort' }), memeLieu: await run({ notes: 'dort', serviceLocation: 'at_owner' }), ditNon: await run({ serviceLocation: 'at_sitter', placeChosen: false }), ditNonTexte: await run({ serviceLocation: 'at_sitter', placeChosen: 'false' }), ditOui: await run({ serviceLocation: 'at_owner', placeChosen: true }), change: await run({ serviceLocation: 'at_sitter' }), dejaChoisi: await run({ notes: 'dort', serviceLocation: 'at_owner' }, { placeChosen667: true }) })
    .toEqual({ notes: false, memeLieu: false, ditNon: false, ditNonTexte: false, ditOui: true, change: true, dejaChoisi: true });
});
test('ADMIN : il voit le faux profil AVEC la vraie personne (recherche, listes), et rien ne change de ce qu\'elle est', async () => {
  const e = mail(); await mk('owner', e, MINE); await mk('sitter', e, HIS, { verified: false }); const r = await as('get', `/admin/users/search?q=${encodeURIComponent(e)}`, ADMIN()); expect(r.status).toBe(200);
  expect(r.body.results.map((x) => [x.role, x.roles])).toEqual([['owner', ['owner', 'sitter']], ['sitter', ['owner', 'sitter']]]);
  const l = await as('get', '/admin/sitters?limit=200', ADMIN()); const row = l.body.sitters.find((x) => x.email === e); expect([row.verified, row.person.roles, row.person.profiles]).toEqual([false, ['owner', 'sitter'], 2]);
});
