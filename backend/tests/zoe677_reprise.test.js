// 01/01/2027 (ZOE, recontrôle du 677) — LE 2e PROFIL DE L'AUTRE. Quelqu'un a créé un profil à part avec l'adresse de la vraie
// personne, jamais confirmé, puis s'est fait un 2e profil par « Mes profils ». Même quand la vraie personne ouvre ces profils,
// il ne lit RIEN d'elle. (La « reprise » du profil, essayée puis retirée du 677, rouvrait tout : voir build_677/rapports/z.md.)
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

/** La vraie personne (rôle `me`, confirmée, une conversation secrète) ; le faux profil (`his`) et son 2e profil, créé par la vraie route. */
async function world(me, his, second) {
  n += 1; const email = `zoerep${n}@example.org`;
  const real = await mk(me, email, MINE, { mobile: '0611112222', countryCode: '+33', fcmTokens: ['tel-claire'] });
  const fake = await mk(his, email, HIS, { verified: false, fcmTokens: ['tel-faux'] });
  const mine = (await login(email, MINE, me)).body.token; const t1 = (await login(email, HIS, his)).body.token;
  const s = await sw(t1, second); expect([s.status, s.body.reused]).toEqual([200, false]); // il se crée le 2e : permis, c'est le sien
  const jean = await mk('owner', `zoejean${n}@example.org`, MINE); const jeanS = await mk('sitter', `zoejeans${n}@example.org`, MINE);
  const C = require('../src/models/Conversation');
  const conv = await C.create(me === 'owner' ? { ownerId: real._id, sitterId: jeanS._id, lastMessage: 'secretmessage', lastMessageAt: new Date() } : { ownerId: jean._id, [`${me}Id`]: real._id, lastMessage: 'secretmessage', lastMessageAt: new Date() });
  const from = me === 'owner' ? { senderRole: 'sitter', senderId: jeanS._id } : { senderRole: 'owner', senderId: jean._id };
  await require('../src/models/Message').collection.insertOne({ conversationId: conv._id, ...from, body: 'secretmessage', attachments: [], type: 'text', readAt: null, deletedAt: null, createdAt: new Date(), updatedAt: new Date() });
  return { email, real, fake, mine, t1, t2: s.body.token, second: { role: second, id: sid(s.body.user) }, conv, me, his };
}
const reads = async (token, w) => { const r = await as('get', `/conversations/${sid(w.conv)}/messages`, token); return r.status === 200 && JSON.stringify(r.body).includes('secretmessage'); };
const lists = async (token, w) => { const r = await as('get', '/conversations?scope=person', token); return JSON.stringify(r.body).includes(sid(w.conv)); };
const CASES = [['owner', 'sitter', 'walker'], ['owner', 'walker', 'sitter'], ['sitter', 'owner', 'walker'], ['walker', 'sitter', 'owner'], ['walker', 'owner', 'sitter'], ['sitter', 'walker', 'owner']];

describe.each(CASES)('la vraie personne = %s, le faux = %s, son 2e profil = %s', (me, his, second) => {
  let w; let after;
  beforeAll(async () => {
    w = await world(me, his, second);
    expect([await reads(w.mine, w), await reads(w.t1, w), await reads(w.t2, w)]).toEqual([true, false, false]); // avant : rien ne fuit
    after = await sw(w.mine, his); expect(after.status).toBe(200);
  });
  const nothing = async (token) => ({ lit: await reads(token, w), liste: await lists(token, w) });
  test('l\'ancien jeton du 2e profil ne lit rien de la vraie personne, et n\'est pas dans son groupe', async () => {
    expect({ ...(await nothing(w.t2)), groupe: (await group(w.second.id)).includes(sid(w.real)) }).toEqual({ lit: false, liste: false, groupe: false });
  });
  test('depuis son 2e profil, il « change de profil » : il retrouve SON profil, et n\'y lit rien d\'elle', async () => {
    const r = await sw(w.t2, his); expect([r.status, sid(r.body.user)]).toEqual([200, sid(w.fake)]);
    expect({ ...(await nothing(r.body.token)), groupe: (await group(w.fake._id)).includes(sid(w.real)) }).toEqual({ lit: false, liste: false, groupe: false });
  });
  test('vers le rôle de la vraie personne : refusé, aucun jeton', async () => {
    for (const t of [w.t1, w.t2]) { const r = await sw(t, me); expect([r.status, r.body.code, r.body.token]).toEqual([403, 'EMAIL_NOT_VERIFIED', undefined]); }
  });
  test('elle ouvre aussi le 2e profil : elle garde tous ses accès, et il ne lit toujours rien', async () => {
    expect((await sw(w.mine, second)).status).toBe(200);
    expect({ jeton: (await as('get', '/users/me/roles', w.mine)).status, motDePasse: (await login(w.email, MINE, me)).status, lit: await reads(w.mine, w) }).toEqual({ jeton: 200, motDePasse: 200, lit: true });
    for (const t of [w.t1, w.t2]) expect(await nothing(t)).toEqual({ lit: false, liste: false });
  });
  test.failing('CONSTAT, après le 677 : en ouvrant ce profil, son téléphone y est rangé, alors que l\'autre y entre encore', async () => {
    expect((await raw(his, w.fake._id)).fcmTokens).not.toContain('tel-claire');
  });
});

// Un profil de l'autre RELIÉ à la vraie personne : aucun parcours ne le fait aujourd'hui (état écrit en base). C'est ce que la
// reprise faisait, et ce que ces deux défauts rouvriraient.
describe('si un jour un profil de l\'autre est relié à la vraie personne', () => {
  const tied = async (second) => { const w = await world(second === 'owner' ? 'walker' : 'owner', 'sitter', second); await B.M.Sitter.collection.updateOne({ _id: w.fake._id }, { $set: { verified: true, oldId: w.real._id } }); return w; };
  test.failing('CONSTAT, après le 677 (`linked2912`) : son 2e profil reçoit un jeton du profil relié à elle', async () => {
    const w = await tied('walker'); expect((await sw(w.t2, 'sitter')).status).toBe(403);
  });
  test.failing('CONSTAT, après le 677 (identifiants comparés sans la collection) : son profil propriétaire, au même identifiant, lit ses messages', async () => {
    const w = await tied('owner'); expect(await reads(w.t2, w)).toBe(false);
  });
});
