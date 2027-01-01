// 01/01/2027 (ZOE, contrôle du 677) — ce que le profil jamais confirmé créé à part PARTAGE encore avec la vraie personne, et ce
// que vaut son accès après une preuve de la boîte donnée par elle (essais « CONSTAT » : défaut ancien, noté « après le 677 »).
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

// ─── Recopies entre profils faites par l'ADRESSE seule (services/boostSync2910), à chaque lecture des avantages et toutes les 10 min ───
test('IDENTITÉ : le faux profil fait valider SA pièce ; la vraie personne ne reçoit pas un badge « identité vérifiée » qu\'elle n\'a pas gagné', async () => {
  const e = mail(); const real = await mk('walker', e, MINE); const fake = await mk('sitter', e, HIS, { verified: false, kycStatus: 'verified', kycVerifiedAt: new Date(), kycApplicantId: 'session-du-faux' });
  const t = (await login(e, HIS, 'sitter')).body.token; expect((await as('get', '/users/me/benefits', t)).status).toBe(200);
  const d = await raw('walker', real._id); expect([d.kycStatus, d.kycApplicantId || null, sid(fake) !== sid(real)]).toEqual(['none', null, true]);
});
test('IDENTITÉ : la vraie personne est vérifiée ; le faux profil ne reçoit pas son badge', async () => {
  const e = mail(); await mk('walker', e, MINE, { kycStatus: 'verified', kycVerifiedAt: new Date(), kycApplicantId: 'session-de-claire' }); const fake = await mk('sitter', e, HIS, { verified: false });
  const t = (await login(e, HIS, 'sitter')).body.token; await as('get', '/users/me/benefits', t);
  const d = await raw('sitter', fake._id); expect([d.kycStatus, d.kycApplicantId || null, (d.identityVerification || {}).status]).toEqual(['none', null, 'none']);
});
test('IDENTITÉ : même recopie par la passe automatique des 10 minutes', async () => {
  const e = mail(); await mk('walker', e, MINE, { kycStatus: 'verified', kycVerifiedAt: new Date() }); const fake = await mk('sitter', e, HIS, { verified: false });
  await require('../src/services/boostSync2910').syncAllActiveBoosts(); expect((await raw('sitter', fake._id)).kycStatus).toBe('none');
});
test('ACHATS : le faux profil ne reçoit pas le boost payé par la vraie personne', async () => {
  const e = mail(); await mk('walker', e, MINE, { boostExpiry: day(20), boostTier: 'gold', mapBoostExpiry: day(20), mapBoostTier: 'gold', mapBoostLocation: { type: 'Point', coordinates: [2.35, 48.85] } });
  const fake = await mk('sitter', e, HIS, { verified: false }); const t = (await login(e, HIS, 'sitter')).body.token; await as('get', '/users/me/benefits', t);
  const d = await raw('sitter', fake._id); expect([d.boostExpiry || null, d.mapBoostExpiry || null, (d.mapBoostLocation || {}).coordinates || null]).toEqual([null, null, null]);
});
test('INVERSE : deux profils reliés ou tous deux confirmés gardent la recopie (boost et identité)', async () => {
  const e = mail(); const w = await mk('walker', e, MINE, { kycStatus: 'verified', kycVerifiedAt: new Date(), boostExpiry: day(20), boostTier: 'gold' });
  const s = await mk('sitter', e, MINE, { verified: false, oldId: w._id }); const o = await mk('owner', e, MINE);
  await as('get', '/users/me/benefits', (await login(e, MINE, 'sitter')).body.token);
  for (const [r, d] of [['sitter', s], ['owner', o]]) { const x = await raw(r, d._id); expect([x.kycStatus, !!x.boostExpiry]).toEqual(['verified', true]); }
});

// ─── La vraie personne tape le code / appuie sur le lien reçu pour un profil qu'elle n'a pas créé (noté « après le 677 ») ───
const state = async (w) => ({ confirme: (await raw('sitter', w.fake._id)).verified, ancienJeton: (await as('get', '/users/me/roles', w.t)).status, ancienMotDePasse: (await login(w.e, HIS, 'sitter')).status, litLaVraiePersonne: await reads(w.t, w.conv), groupe: (await group(w.fake._id)).includes(sid(w.real)) });
const closed = { ancienJeton: 401, ancienMotDePasse: 401, litLaVraiePersonne: false };
const trap = async () => { const e = mail(); const real = await mk('owner', e, MINE); const conv = await secret(real, 'owner'); const fake = await mk('sitter', e, HIS, { verified: false });
  const t = (await login(e, HIS, 'sitter')).body.token; /* cette connexion ENVOIE un code à la vraie boîte */ const w = { e, real, conv, fake, t };
  expect(global.CODES[e]).toMatch(/^\d{6}$/); expect(await reads(t, conv)).toBe(false); return w; };
test.failing('CONSTAT, après le 677 : le LIEN d\'activation ouvert par la vraie personne', async () => {
  const w = await trap(); expect((await request(B.app).get('/api/v1/auth/verify-link').query({ email: w.e, code: global.CODES[w.e] })).status).toBe(200);
  expect(await state(w)).toMatchObject(closed);
});
test.failing('CONSTAT, après le 677 : le CODE tapé par la vraie personne', async () => {
  const w = await trap(); expect((await request(B.app).post('/api/v1/auth/verify').query({ email: w.e }).send({ code: global.CODES[w.e], role: 'owner' })).status).toBe(200);
  expect(await state(w)).toMatchObject(closed);
});
test.failing('CONSTAT, après le 677 : le faux est propriétaire et publie ; la vraie gardienne ouvre l\'e-mail « tes candidats »', async () => {
  const e = mail(); const real = await mk('sitter', e, MINE); const conv = await secret(real, 'sitter'); const fake = await mk('owner', e, HIS, { verified: false }); const t = (await login(e, HIS, 'owner')).body.token;
  const post = await B.M.Post.create({ ownerId: fake._id, postType: 'request', status: 'open', body: 'x', serviceTypes: ['house_sitting'], startDate: day(5), endDate: day(6), location: { city: 'Paris', lat: 48.85, lng: 2.35 } });
  const j = await mk('sitter', `zoecand${n}@example.org`, MINE);
  const a = (await B.M.Application.collection.insertOne({ ownerId: fake._id, sitterId: j._id, walkerId: null, postId: post._id, petIds: [], status: 'pending', serviceType: 'house_sitting', startDate: day(5), endDate: day(6), archivedAt: null, pricing: { totalPrice: 60, currency: 'EUR' }, createdAt: new Date(), updatedAt: new Date() })).insertedId;
  const k = require('../src/utils/applicationLink3110').signApplicationLink(sid(fake), sid(a), { postId: sid(post) });
  const r = await request(B.app).post('/api/v1/auth/application-link').set({ Origin: 'https://www.hopetsit.com', 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' }).send({ token: k, applicationId: sid(a) });
  expect(r.status).toBe(200);
  expect({ ancienJeton: (await as('get', '/users/me/roles', t)).status, litLaVraiePersonne: await reads(t, conv) }).toEqual({ ancienJeton: 401, litLaVraiePersonne: false });
});
