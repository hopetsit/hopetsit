// ZOE (01/01/2027) — contrôle INDÉPENDANT de « revenir regarder ses candidats après la question vaut Oui ».
// Sujet de ce fichier : LE PARCOURS PAR LES VRAIES ROUTES, sur le banc (vraie application Express entière, vraie base
// Mongo en mémoire ; paiement, e-mails, notifications simulés). La demande est publiée par POST /posts, la candidature
// par POST /applications, la question est posée par le vrai passage, l'ouverture est notée par
// POST /owner-signals/candidates-view, et on lit ce que voient VRAIMENT :
//   · le gardien : GET /posts, GET /posts/requests, GET /posts/requests/public ;
//   · le propriétaire (carte « Tu cherches toujours ? » de l'app 676 et du site) : GET /posts/my.
// Puis la course « choix d'un candidat entre la lecture et l'écriture », avec la vraie route du choix.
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
const request = require('supertest');
const bank = require('./helpers667/banc'); const { B, api, day, hdr, API } = bank;
const { MAILS } = require('./helpers667/simulations');
jest.setTimeout(170000);
beforeAll(bank.start, 180000); afterAll(bank.stop, 60000);

const svc = require('../src/services/stillLooking2712');
const DAY = 86400000;
// Instant de la question : aujourd'hui 11 h UTC (midi à Paris) s'il est passé, sinon hier 11 h UTC — toujours de jour,
// toujours AVANT « maintenant » (l'ouverture notée par la vraie route porte l'heure réelle).
const ASK = (() => { const d = new Date(); d.setUTCHours(11, 0, 0, 0); return d.getTime() <= Date.now() - 60000 ? d : new Date(d.getTime() - DAY); })();
const APPUA = { 'User-Agent': 'Dart/3.5 (dart:io)', 'X-App-Version': '23.1.636+676' };
const WEBUA = { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15', 'X-App-Version': 'web' };
const openCandidates = (o, postId, ua, source) => request(B.app).post(`${API}/owner-signals/candidates-view`).set({ ...hdr(o._id, 'owner'), ...ua }).send({ postId, source });
const world = async () => {
  const o = await bank.owner('EUR'); const p = await bank.provider('sitter', 'EUR', { dailyRate: 20 });
  const postId = await bank.publish(o, { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', dateMode: 'exact', startDate: day(40), endDate: day(42) });
  const appId = await bank.applied(o, postId, p);
  // La candidature attend depuis 4 jours au moment de la question (écriture directe : la date de création ne se change pas par le modèle).
  const old = new Date(ASK.getTime() - 4 * DAY);
  await B.M.Application.collection.updateOne({ _id: (await bank.freshApp(appId))._id }, { $set: { createdAt: old, updatedAt: old } });
  return { o, p, postId, appId };
};
const has = (r, postId) => JSON.stringify(r.body).includes(postId);
/** Ce que voit un gardien : les trois listes. */
const sitterSees = async (w, viewer) => {
  const [a, b, c] = await Promise.all([api.get('/posts', viewer._id, 'sitter'), api.get('/posts/requests', viewer._id, 'sitter'), request(B.app).get(`${API}/posts/requests/public`)]);
  expect([a.status, b.status, c.status]).toEqual([200, 200, 200]);
  return [has(a, w.postId), has(b, w.postId), has(c, w.postId)];
};
/** Ce que reçoit le propriétaire pour SA demande (les deux champs que lisent l'app 676 et le site). */
const ownerCard = async (w) => {
  const r = await api.get('/posts/my', w.o._id, 'owner');
  expect(r.status).toBe(200);
  const list = Array.isArray(r.body) ? r.body : (r.body.posts || r.body.data || []);
  const p = list.find((x) => String(x.id || x._id) === w.postId);
  expect(p).toBeTruthy();
  return { asked: !!p.silentAsked2712At, paused: !!p.silentMasked2712At };
};
const questions = () => MAILS.filter((m) => /cherches toujours/i.test(m.subject)).length;
// Chaque test repart sans demande ni candidature (les comptes restent).
beforeEach(async () => {
  await Promise.all([B.M.Post.deleteMany({}), B.M.Application.deleteMany({}), B.M.Booking.deleteMany({}), B.M.Notification.deleteMany({}), require('../src/models/CandidatesView2610').deleteMany({})]);
});

test('parcours complet par les vraies routes : question → ouverture dans l\'app → la carte disparaît, la demande reste dans les 3 listes des gardiens ; la jumelle muette sort des 3 listes à 48 h, et y revient dès que sa propriétaire ouvre ses candidats sur le site', async () => {
  const vue = await world(); const muette = await world();
  const viewer = await bank.provider('sitter', 'EUR', { dailyRate: 20 }); // un AUTRE gardien, qui n'a pas postulé
  const q0 = questions();
  const r0 = await svc.runOnce({ now: ASK });
  expect(r0.asked).toBe(2); expect(questions() - q0).toBe(2);
  expect(await ownerCard(vue)).toEqual({ asked: true, paused: false }); // la carte « Tu cherches toujours ? » est servie
  expect(await sitterSees(vue, viewer)).toEqual([true, true, true]);
  // Elle ouvre ses candidats dans l'app (vraie route, vraie heure : après la question).
  expect((await openCandidates(vue.o, vue.postId, APPUA, 'notification')).status).toBe(204);
  const views = await require('../src/models/CandidatesView2610').find({ postId: vue.postId }).lean();
  expect(views.map((v) => [v.origin, v.channel, v.source, v.ownerId])).toEqual([['app', 'app', 'notification', String(vue.o._id)]]);
  const r1 = await svc.runOnce({ now: new Date(Date.now() + 1000) });
  expect([r1.viewed, r1.masked, r1.asked]).toEqual([1, 0, 0]);
  expect(await ownerCard(vue)).toEqual({ asked: false, paused: false }); // plus de carte, sans avoir touché « Oui »
  expect(await ownerCard(muette)).toEqual({ asked: true, paused: false });
  // 48 h après la question.
  const r2 = await svc.runOnce({ now: new Date(ASK.getTime() + 2 * DAY + 60000) });
  expect([r2.viewed, r2.masked, r2.asked]).toEqual([0, 1, 0]);
  expect(await sitterSees(vue, viewer)).toEqual([true, true, true]);
  expect(await sitterSees(muette, viewer)).toEqual([false, false, false]);
  expect(await ownerCard(muette)).toEqual({ asked: true, paused: true }); // « En pause » (la pause prime à l'écran)
  // La muette ouvre « Mes annonces » sur le site : le repère part, et au passage suivant elle revient dans les listes.
  expect((await openCandidates(muette.o, muette.postId, WEBUA, 'direct')).status).toBe(204);
  const r3 = await svc.runOnce({ now: new Date(ASK.getTime() + 2 * DAY + 31 * 60000) });
  expect([r3.viewed, r3.masked, r3.asked]).toEqual([1, 0, 0]);
  expect(await sitterSees(muette, viewer)).toEqual([true, true, true]);
  expect(await ownerCard(muette)).toEqual({ asked: false, paused: false });
  expect(questions() - q0).toBe(2); // aucune question de plus
  // Les candidatures sont intactes.
  expect((await bank.freshApp(vue.appId)).status).toBe('pending'); expect((await bank.freshApp(muette.appId)).status).toBe('pending');
});

test('le propriétaire CHOISIT un candidat (vraie route) entre la lecture de l\'ouverture et l\'écriture : la réservation est intacte, la demande reste réservée, rien n\'est cassé', async () => {
  const w = await world();
  expect((await svc.runOnce({ now: ASK })).asked).toBe(1);
  expect((await openCandidates(w.o, w.postId, APPUA, 'direct')).status).toBe(204);
  const CandidatesView = require('../src/models/CandidatesView2610');
  const real = CandidatesView.findOne.bind(CandidatesView);
  let chosen;
  const spy = jest.spyOn(CandidatesView, 'findOne').mockImplementationOnce((...a) => {
    const q = real(...a); const lean = q.lean.bind(q);
    q.lean = async (...b) => { const found = await lean(...b); chosen = await bank.choose(w.o, w.appId); return found; };
    return q;
  });
  let r;
  try { r = await svc.runOnce({ now: new Date(Date.now() + 1000) }); } finally { spy.mockRestore(); }
  expect(chosen.status).toBe(200);
  const post = await B.M.Post.findById(w.postId).lean(); const a = await bank.freshApp(w.appId);
  expect(a.status).toBe('accepted');
  expect(!!(post.reservedBy && post.reservedBy.bookingId)).toBe(true);
  expect(post.status).not.toBe('closed');
  expect(await B.M.Booking.countDocuments({ ownerId: w.o._id })).toBe(1);
  expect(String((await bank.bookingOfApp(w.appId))._id)).toBe(String(post.reservedBy.bookingId));
  // La question et le masque sont retirés (sans effet sur une demande réservée) ; seule l'étiquette de la réponse dépend de l'ordre.
  expect([post.silentAsked2712At || null, post.silentMasked2712At || null]).toEqual([null, null]);
  expect(['viewed', 'accepted', 'booked']).toContain(post.silentAnswer2712);
  expect(r.masked).toBe(0);
  // Passages suivants : une demande réservée n'est plus examinée ; le propriétaire ne reçoit plus la carte.
  const r2 = await svc.runOnce({ now: new Date(ASK.getTime() + 3 * DAY) });
  expect([r2.examined, r2.asked, r2.masked, r2.viewed]).toEqual([0, 0, 0, 0]);
  expect(await ownerCard(w)).toEqual({ asked: false, paused: false });
});

test('le candidat est choisi AVANT le passage (demande réservée avec la question encore posée) : le passage ne la touche pas, même si le propriétaire a regardé ses candidats', async () => {
  const w = await world();
  expect((await svc.runOnce({ now: ASK })).asked).toBe(1);
  expect((await openCandidates(w.o, w.postId, APPUA, 'direct')).status).toBe(204);
  expect((await bank.choose(w.o, w.appId)).status).toBe(200);
  const before = await B.M.Post.findById(w.postId).lean();
  const r = await svc.runOnce({ now: new Date(Date.now() + 1000) });
  expect([r.examined, r.viewed, r.masked]).toEqual([0, 0, 0]);
  const after = await B.M.Post.findById(w.postId).lean();
  expect([after.silentAnswer2712 || '', String(after.silentAsked2712At), !!after.reservedBy.bookingId]).toEqual([before.silentAnswer2712 || '', String(before.silentAsked2712At), true]);
});
