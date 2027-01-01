// ZOE (01/01/2027) — deux gestes au même instant : « Non, j'ai trouvé » et le choix d'un candidat. Une demande close est
// EFFACÉE 48 h après : elle ne doit jamais rester close avec une réservation vivante. Rouge sans la fermeture conditionnelle + la revérification
// (services/stillLooking2712), sans le contrôle « close » du choix (applicationController), sans l'exclusion du ménage.
process.env.NODE_ENV = 'test'; process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x'); process.env.PAYMENT_PROVIDER = 'airwallex'; process.env.POSTAL_GEOCODE = 'off';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
jest.mock('../src/services/airwallexService', () => require('./helpers667/simulations').airwallex(jest.requireActual('../src/services/airwallexService')));
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters());
jest.mock('../src/middleware/auth', () => require('./helpers667/simulations').auth());
jest.mock('../src/services/emailService', () => require('./helpers667/simulations').email(jest.requireActual('../src/services/emailService')));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x', sendEachForMulticast: async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] }) }) }));
jest.mock('../src/sockets/emitter', () => require('./helpers667/simulations').emitter());
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: async () => null }));
jest.mock('../src/utils/geocodeCity', () => require('./helpers667/simulations').geocode());
const bank = require('./helpers667/banc'); const { B, api, day } = bank;
jest.setTimeout(170000);
beforeAll(bank.start, 180000); afterAll(bank.stop, 60000);

const svc = require('../src/services/stillLooking2712'); const siblings = require('../src/services/siblings1011');
const { purgeFinishedPosts } = require('../src/services/postCleanupScheduler');
const oid = (x) => new (require('mongoose').Types.ObjectId)(x);
const world = async () => {
  const o = await bank.owner('EUR'); const p = await bank.provider('sitter', 'EUR', { dailyRate: 20 });
  const postId = await bank.publish(o, { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', dateMode: 'exact', startDate: day(40), endDate: day(42) });
  return { o, p, postId, appId: await bank.applied(o, postId, p), no: () => api.post(`/posts/${postId}/still-looking`, o._id, 'owner', { answer: 'no' }) };
};
const state = async (w) => { const post = await B.M.Post.findById(w.postId).lean(); const a = await bank.freshApp(w.appId); return { post: post && post.status, app: a && a.status, reserved: !!(post && post.reservedBy && post.reservedBy.bookingId), trace: await require('../src/models/StillLookingNo2712').countDocuments({ postId: w.postId }) }; };
const bad = (s) => s.post === 'closed' && (s.reserved || s.app === 'accepted');
/** L'état une fois les revérifications de 1 s et 5 s passées (s'arrête dès qu'il est bon, 1,2 s au moins). */
const settled = async (w) => { await bank.wait(1200); let s = await state(w); for (let i = 0; i < 30 && bad(s); i += 1) { await bank.wait(200); s = await state(w); } return s; }; // eslint-disable-line no-await-in-loop

test.each([0, 2, 5, 10, 15, 40, 80])('« Choisir » puis « Non » à %i ms, et l\'inverse : jamais close et réservée', async (ms) => {
  const ws = [];
  for (const noFirst of [false, true]) for (let i = 0; i < 3; i += 1) { // eslint-disable-line no-await-in-loop
    const w = await world(); ws.push(w); const late = (f) => bank.wait(ms).then(f);
    await Promise.all(noFirst ? [w.no(), late(() => bank.choose(w.o, w.appId))] : [bank.choose(w.o, w.appId), late(w.no)]);
  }
  for (const w of ws) {
    const s = await settled(w);
    // deux fins possibles seulement : réservée et ouverte, ou retirée sans aucune réservation.
    expect([{ post: 'open', app: 'accepted', reserved: true, trace: 0 }, { post: 'closed', app: 'pending', reserved: false, trace: 1 }]).toContainEqual(s);
    expect(await B.M.Booking.countDocuments({ ownerId: w.o._id })).toBe(s.reserved ? 1 : 0);
  }
});
test('le « Non » tombe APRÈS le contrôle du choix et AVANT son écriture : rouverte', async () => {
  const w = await world(); let answer;
  const spy = jest.spyOn(siblings, 'hasPaidChoice').mockImplementationOnce(async () => { answer = await w.no(); return false; });
  const c = await bank.choose(w.o, w.appId); spy.mockRestore();
  expect(answer.body).toEqual({ ok: true, why: '' }); expect(c.status).toBe(200);
  expect(await settled(w)).toEqual({ post: 'open', app: 'accepted', reserved: true, trace: 0 });
});
test('« Non » puis « Choisir » : 409 REQUEST_OFFLINE, ni réservation ni candidature acceptée', async () => {
  const w = await world(); expect((await w.no()).body).toEqual({ ok: true, why: '' });
  const c = await bank.choose(w.o, w.appId);
  expect([c.status, c.body.code]).toEqual([409, 'REQUEST_OFFLINE']);
  expect(await state(w)).toEqual({ post: 'closed', app: 'pending', reserved: false, trace: 1 });
  expect(await B.M.Booking.countDocuments({ ownerId: w.o._id })).toBe(0);
  // refuser reste permis
  expect((await api.post(`/applications/${w.appId}/respond`, w.o._id, 'owner', { action: 'reject' })).status).toBe(200);
});
test('ménage et réparation : l\'état incohérent n\'est jamais effacé, il est rouvert ; une demande terminée ou un vrai « Non » partent', async () => {
  const old = new Date(Date.now() - 3 * 86400000);
  const ins = async (x) => (await B.M.Post.collection.insertOne({ ownerId: oid(), postType: 'request', status: 'closed', closedAt: old, serviceTypes: ['pet_sitting'], createdAt: old, ...x })).insertedId;
  const wrong = await ins({ closedReason: 'owner_found_2712', reservedBy: { bookingId: oid() } });
  const wrongPast = await ins({ closedReason: 'owner_found_2712', reservedBy: { bookingId: oid() }, endDate: old });
  const done = await ins({ closedReason: 'booking_completed', reservedBy: { bookingId: oid() } });
  const no = await ins({ closedReason: 'owner_found_2712', reservedBy: { bookingId: null } }); const noBare = await ins({ closedReason: 'owner_found_2712' });
  const there = async (id) => !!(await B.M.Post.exists({ _id: id }));
  await purgeFinishedPosts();
  expect([await there(wrong), await there(wrongPast), await there(done), await there(no), await there(noBare)]).toEqual([true, true, false, false, false]);
  const accepted = await ins({ closedReason: 'owner_found_2712', closedAt: new Date() }); await B.M.Application.collection.insertOne({ postId: accepted, status: 'accepted', archivedAt: null, createdAt: old });
  const keep = await ins({ closedReason: 'owner_found_2712', closedAt: new Date() });
  expect(await svc.repairClosedBooked()).toBe(3);
  const st = async (id) => (await B.M.Post.findById(id).lean()).status;
  expect([await st(wrong), await st(wrongPast), await st(accepted), await st(keep)]).toEqual(['open', 'open', 'open', 'closed']);
  expect(await svc.repairClosedBooked()).toBe(0);
});
