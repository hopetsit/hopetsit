// 01/01/2027 (NEO, build 677, point 9 : D7 de ZOE) — LA DEMANDE FAIT FOI : ce que devient le lieu des candidatures et des réservations
// quand le propriétaire le change. Suite de tests/zoe677_lieu.test.js (même banc). Vraies routes, paiement simulé.
// Que dit la réservation, et quelle adresse est montrée à qui ? Vraies routes, vraie base en mémoire, paiement simulé.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.POSTAL_GEOCODE = 'off';
process.env.PAYMENT_ALERTS_IN_TEST = '1';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

jest.mock('../src/services/airwallexService', () => require('./helpers667/simulations').airwallex(jest.requireActual('../src/services/airwallexService')));
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters()); // banc : des dizaines d'appels
jest.mock('../src/middleware/auth', () => require('./helpers667/simulations').auth());
jest.mock('../src/services/emailService', () => require('./helpers667/simulations').email(jest.requireActual('../src/services/emailService')));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x', sendEachForMulticast: async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] }) }) }));
jest.mock('../src/sockets', () => ({ emitToUser: () => {}, emitToUsersAllRoles: () => 0 }));
jest.mock('../src/sockets/emitter', () => require('./helpers667/simulations').emitter());
jest.mock('../src/services/translationService', () => ({ translateToAll: async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' }) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: async () => ({}) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: async () => null }));
jest.mock('../src/services/metaCapi0611', () => ({ bookingPaid: async () => ({ sent: false }) }));
jest.mock('../src/utils/geocodeCity', () => require('./helpers667/simulations').geocode());

const { AWX, MAILS } = require('./helpers667/simulations');
const bank = require('./helpers667/banc');

const { B, api, must, day } = bank;
jest.setTimeout(120000);
beforeAll(bank.start, 180000);
afterAll(bank.stop, 60000);
const HOME = { owner: '1 rue du Proprietaire', provider: '9 rue du Gardien' };
const listOf = (b) => b.bookings || b.data || b;

const SIT = { dailyRate: 20 };
const A = (id) => B.M.Application.findById(id).lean();
const pair = (x) => [x.serviceLocation ?? null, x.meetingPoint || ''];
const sitting = { serviceTypes: ['house_sitting'], dateMode: 'exact', houseSittingVenue: 'owners_home', serviceLocation: 'at_owner' };
const toSitter = { serviceLocation: 'at_sitter', houseSittingVenue: 'sitters_home' };
const post2 = (o) => bank.publish(o, { ...sitting, startDate: day(40), endDate: day(42) });
const change = async (o, id, body) => { must(await api.patch(`/posts/${id}`, o._id, 'owner', body), 200); await bank.wait(200); };

test('deux candidats en attente changent tous les deux ; une candidature refusée ou archivée ne change pas', async () => {
  const o = await bank.owner('EUR'); const postId = await post2(o); const ids = [];
  for (let i = 0; i < 4; i += 1) ids.push(await bank.applied(o, postId, await bank.provider('sitter', 'EUR', SIT)));
  await B.M.Application.updateOne({ _id: ids[2] }, { $set: { status: 'rejected' } }); await B.M.Application.updateOne({ _id: ids[3] }, { $set: { archivedAt: new Date() } });
  await change(o, postId, toSitter);
  expect((await Promise.all(ids.map(A))).map((a) => pair(a)[0])).toEqual(['at_sitter', 'at_sitter', 'at_owner', 'at_owner']);
  expect((await A(ids[0])).houseSittingVenue).toBe('sitters_home');
});
const RATES = { dailyRate: 20, hourlyRate: 5 };
const chosenWorld = async () => { const o = await bank.owner('EUR', { address: HOME.owner, mobile: '0611111111' }); const p = await bank.provider('sitter', 'EUR', { ...RATES, address: HOME.provider, mobile: '0622222222' }); const postId = await post2(o); const a = await bank.applied(o, postId, p); const b = await bank.applied(o, postId, await bank.provider('sitter', 'EUR', RATES)); must(await bank.choose(o, a), 200); return { o, p, postId, a, b, id: String((await A(a)).bookingId) }; };
const bookingRow = async (w) => { const b = await B.M.Booking.findById(w.id).lean(); return { lieu: b.serviceLocation, maison: b.houseSittingVenue, total: b.pricing.totalPrice, du: String(b.startDate).slice(0, 10), au: String(b.endDate).slice(0, 10), paye: b.paymentStatus === 'paid' }; };
const open = async (w) => must(await api.post(`/bookings/${w.id}/create-payment-intent`, w.o._id, 'owner'), 200).paymentIntentId;
const payNow = async (w) => { const pi = await open(w); AWX.intents[pi].status = 'SUCCEEDED'; must(await api.post(`/bookings/${w.id}/confirm-payment/${pi}`, w.o._id, 'owner'), 200); return pi; };
const shown = async (w, who, role) => { const d = must(await api.get(`/bookings/${w.id}`, who._id, role), 200); const b = d.booking || d; const m = b.meeting661 || d.meeting661 || {}; return [b.serviceLocation, m.address || null, m.whose || null]; };

test('candidat choisi, pas payé : le lieu ET le prix d\'après, ensemble ; l\'autre candidat suit ; une fois payé, chacun voit la bonne adresse', async () => {
  const w = await chosenWorld(); const before = await bookingRow(w); expect([before.lieu, before.maison]).toEqual(['at_owner', 'owners_home']);
  const page = await open(w); // une page de paiement est restée ouverte, à l'ancien prix
  await change(w.o, w.postId, toSitter); const after = await bookingRow(w); console.log('CHOISI', JSON.stringify([before, after]));
  expect([after.lieu, after.maison, after.du, after.au]).toEqual(['at_sitter', 'sitters_home', before.du, before.au]); expect(after.total).toBeLessThan(before.total);
  const apps = await Promise.all([w.a, w.b].map(A)); expect(apps.map((x) => [x.serviceLocation, x.pricing.totalPrice])).toEqual([['at_sitter', after.total], ['at_sitter', after.total]]); expect(AWX.intents[page].status).toBe('CANCELLED');
  const pi = await payNow(w); expect(AWX.intents[pi].amount).toBe(after.total);
  for (const [who, role] of [[w.o, 'owner'], [w.p, 'sitter']]) expect(await shown(w, who, role)).toEqual(['at_sitter', HOME.provider, 'provider']);
});
test('APRÈS le paiement : changement refusé, ni le prix ni le lieu ne bougent, ni la demande', async () => {
  const w = await chosenWorld(); await payNow(w); const before = await bookingRow(w); expect(before.paye).toBe(true);
  const r = await api.patch(`/posts/${w.postId}`, w.o._id, 'owner', toSitter); expect([r.status, r.body.code]).toEqual([409, 'POST_PAID_LOCKED']);
  expect([await bookingRow(w), (await A(w.a)).serviceLocation, (await B.M.Post.findById(w.postId).lean()).serviceLocation]).toEqual([before, 'at_owner', 'at_owner']);
});
test('un paiement EN COURS : rien ne bouge, même pour un lieu seul', async () => {
  const w = await chosenWorld(); const pi = await open(w); AWX.intents[pi].status = 'PENDING'; const before = await bookingRow(w);
  const r = await api.patch(`/posts/${w.postId}`, w.o._id, 'owner', toSitter); expect([r.status, r.body.code]).toEqual([409, 'PAYMENT_IN_PROGRESS']);
  expect([await bookingRow(w), (await A(w.a)).serviceLocation, (await B.M.Post.findById(w.postId).lean()).serviceLocation]).toEqual([before, 'at_owner', 'at_owner']);
});
test('dates seules : le prix suit comme depuis le 17/12, le lieu n\'est pas réécrit', async () => {
  const w = await chosenWorld(); await B.M.Booking.updateOne({ _id: w.id }, { $set: { serviceLocation: 'both' } }); const before = await bookingRow(w); // valeur témoin : elle serait écrasée si le lieu était réécrit
  await change(w.o, w.postId, { dateMode: 'exact', startDate: day(40), endDate: day(44) }); const after = await bookingRow(w);
  expect([after.lieu, after.du, after.au]).toEqual(['both', before.du, bank.dayStr(44)]); expect(after.total).toBeGreaterThan(before.total);
});
test('balade choisie, pas payée : point de rendez-vous corrigé = la réservation le dit, le prix ne bouge pas', async () => {
  const o = await bank.owner('EUR'); const p = await bank.provider('walker', 'EUR', { walkRates: [{ durationMinutes: 30, basePrice: 12, currency: 'EUR', enabled: true }] });
  const postId = await bank.publish(o, { serviceTypes: ['dog_walking'], walkDurationMinutes: 30, dateMode: 'exact', startDate: day(40), endDate: day(40), serviceLocation: 'meeting_point', meetingPoint: 'Parc Monceau' });
  const a = await bank.applied(o, postId, p, { duration: 30 }); must(await bank.choose(o, a), 200); const read = async () => { const x = await B.M.Booking.findById((await A(a)).bookingId).lean(); return [...pair(x), x.pricing.totalPrice]; };
  const before = await read(); await change(o, postId, { serviceLocation: 'meeting_point', meetingPoint: 'Parc Monceau, grille nord' }); expect(await read()).toEqual(['meeting_point', 'Parc Monceau, grille nord', before[2]]);
});
test('sans changement de lieu, rien n\'est écrit sur les candidatures', async () => {
  const o = await bank.owner('EUR'); const postId = await post2(o); const a = await bank.applied(o, postId, await bank.provider('sitter', 'EUR', SIT)); const before = JSON.stringify(await A(a));
  await change(o, postId, { notes: 'Il dort beaucoup', serviceLocation: 'at_owner', houseSittingVenue: 'owners_home' }); expect(JSON.stringify(await A(a))).toBe(before);
});
test('une candidature a échappé à la recopie : au choix, la réservation dit le lieu de la demande ; demande effacée entre-temps : choix refusé (409, comme avant), rien n\'est créé ; candidature sans demande : son propre lieu', async () => {
  const run = async (how) => {
    const o = await bank.owner('EUR'); const postId = await post2(o); const a = await bank.applied(o, postId, await bank.provider('sitter', 'EUR', SIT));
    if (how === 'effacée') await B.M.Post.collection.deleteOne({ _id: (await A(a)).postId }); else if (how === 'sans demande') await B.M.Application.updateOne({ _id: a }, { $set: { postId: null } }); else await B.M.Post.updateOne({ _id: postId }, { $set: { serviceLocation: 'at_sitter', houseSittingVenue: 'sitters_home' } });
    const r = await bank.choose(o, a); const app = await A(a); const bk = app.bookingId ? await B.M.Booking.findById(app.bookingId).lean() : null; return [r.status, bk && bk.serviceLocation, app.serviceLocation];
  };
  expect(await run('changée')).toEqual([200, 'at_sitter', 'at_sitter']); expect(await run('effacée')).toEqual([409, null, 'at_owner']); expect(await run('sans demande')).toEqual([200, 'at_owner', 'at_owner']);
});
test('balade : le nouveau point de rendez-vous arrive sur la candidature, et un simple changement d\'adresse de rendez-vous aussi', async () => {
  const o = await bank.owner('EUR'); const p = await bank.provider('walker', 'EUR', { walkRates: [{ durationMinutes: 30, basePrice: 12, currency: 'EUR', enabled: true }] });
  const postId = await bank.publish(o, { serviceTypes: ['dog_walking'], walkDurationMinutes: 30, dateMode: 'exact', startDate: day(40), endDate: day(40), serviceLocation: 'meeting_point', meetingPoint: 'Parc Monceau' });
  const a = await bank.applied(o, postId, p, { duration: 30 }); expect(pair(await A(a))).toEqual(['meeting_point', 'Parc Monceau']);
  await change(o, postId, { serviceLocation: 'meeting_point', meetingPoint: 'Parc Monceau, grille nord' }); expect(pair(await A(a))).toEqual(['meeting_point', 'Parc Monceau, grille nord']);
});
test('l\'avis « la demande a changé de service » dit le lieu, lu par le candidat, seulement s\'il est sûr', async () => {
  const { placeForProvider677: w } = require('../src/services/applicationRepricing620'); const sit = { serviceTypes: ['house_sitting'] };
  for (const l of ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja']) { const x = [w({ ...sit, serviceLocation: 'at_sitter' }, l), w({ ...sit, serviceLocation: 'at_owner', placeChosen667: true }, l)]; expect(x.every(Boolean) && x[0] !== x[1]).toBe(true); }
  expect([w({ ...sit, serviceLocation: 'at_owner' }, 'fr'), w({ ...sit, serviceLocation: 'both' }, 'fr'), w({ serviceTypes: ['dog_walking'], serviceLocation: 'pickup' }, 'fr')]).toEqual(['', '', '']);
  const o = await bank.owner('EUR'); const postId = await post2(o); const p = await bank.provider('sitter', 'EUR', SIT); await bank.applied(o, postId, p); await change(o, postId, toSitter); await bank.wait(600);
  const rows = await B.M.Notification.find({ recipientId: p._id, type: 'application_pricing_updated' }).lean(); console.log('AVIS', JSON.stringify(rows.map((x) => x.body))); expect(rows.map((x) => x.body).join()).toMatch(/Garde multi-jours · chez toi/);
});

// ─── N1 de ZOE : un seul des deux champs du lieu est envoyé ───
const SHORT = (v) => ({ body: 'Garde de test.', houseSittingVenue: v }); // edit_post_screen.dart, le crayon de l'accueil
const OWNER_HOME = { serviceLocation: 'at_owner', houseSittingVenue: 'owners_home' };
const SIDES = { at_sitter: ['sitters_home', 48, HOME.provider], at_owner: ['owners_home', 72, HOME.owner] };
describe.each([['`houseSittingVenue` seul (écran court de l\'app)', (to) => SHORT(SIDES[to][0])], ['`serviceLocation` seul', (to) => ({ serviceLocation: to })]])('%s', (_, body) => {
  test.each([['at_sitter', false], ['at_sitter', true], ['at_owner', false], ['at_owner', true]])('vers %s, candidat déjà choisi : %s : lieu, prix et adresse ensemble, sur la demande, la candidature et la réservation', async (to, chosen) => {
    const o = await bank.owner('EUR', { address: HOME.owner, mobile: '0611111111' }); const p = await bank.provider('sitter', 'EUR', { ...RATES, address: HOME.provider, mobile: '0622222222' });
    const postId = await bank.publish(o, { ...sitting, ...(to === 'at_sitter' ? OWNER_HOME : toSitter), startDate: day(40), endDate: day(42) }); const a = await bank.applied(o, postId, p);
    if (chosen) must(await bank.choose(o, a), 200); await change(o, postId, body(to)); if (!chosen) must(await bank.choose(o, a), 200);
    const [venue, price, address] = SIDES[to]; const post = await B.M.Post.findById(postId).lean(); const app = await A(a); const w = { o, p, id: String(app.bookingId) }; const b = await bookingRow(w);
    expect([post, app].map((x) => [x.serviceLocation, x.houseSittingVenue])).toEqual([[to, venue], [to, venue]]); expect([b.lieu, b.maison, b.total, post.placeChosen667]).toEqual([to, venue, price, true]);
    const pi = await payNow(w); expect(AWX.intents[pi].amount).toBe(price); for (const [who, role] of [[o, 'owner'], [p, 'sitter']]) expect((await shown(w, who, role)).slice(0, 2)).toEqual([to, address]);
  });
});
test('le même corps SANS changement de valeur : rien n\'est écrit sur la candidature, le lieu « jamais choisi » le reste', async () => {
  const o = await bank.owner('EUR'); const postId = await bank.publish(o, { ...sitting, placeChosen: false, startDate: day(40), endDate: day(42) }); const a = await bank.applied(o, postId, await bank.provider('sitter', 'EUR', RATES));
  const look = async () => { const x = await B.M.Post.findById(postId).lean(); return [x.serviceLocation, x.houseSittingVenue, x.placeChosen667 === true, JSON.stringify(await A(a))]; }; const before = await look(); expect(before.slice(0, 3)).toEqual(['at_owner', 'owners_home', false]);
  await change(o, postId, SHORT('owners_home')); expect(await look()).toEqual(before); await change(o, postId, { serviceLocation: 'at_owner' }); expect(await look()).toEqual(before);
});
test('les deux envoyés et contraires : `serviceLocation` fait foi ; « both » : rien n\'est aligné ; balade et visite : inchangées', async () => {
  const run = async (first, then) => { const o = await bank.owner('EUR'); const id = await bank.publish(o, { dateMode: 'exact', startDate: day(40), endDate: day(42), ...first }); await change(o, id, then); const x = await B.M.Post.findById(id).lean(); return [x.serviceLocation, x.houseSittingVenue ?? null]; };
  const home = { serviceTypes: ['house_sitting'], ...OWNER_HOME };
  expect(await run(home, { serviceLocation: 'at_sitter', houseSittingVenue: 'owners_home' })).toEqual(['at_sitter', 'sitters_home']);
  expect(await run({ ...home, ...toSitter }, { serviceLocation: 'at_owner', houseSittingVenue: 'sitters_home' })).toEqual(['at_owner', 'owners_home']);
  expect(await run(home, { serviceLocation: 'both' })).toEqual(['both', 'owners_home']); expect(await run({ ...home, serviceLocation: 'both' }, SHORT('sitters_home'))).toEqual(['both', 'sitters_home']);
  const walk = { serviceTypes: ['dog_walking'], walkDurationMinutes: 30, serviceLocation: 'pickup', endDate: day(40) }; expect(await run(walk, SHORT('sitters_home'))).toEqual(['pickup', 'sitters_home']);
  const visit = { serviceTypes: ['home_visit'], visitsPerDay: 1, serviceLocation: 'at_owner' }; expect(await run(visit, SHORT('sitters_home'))).toEqual(['at_owner', 'sitters_home']);
  expect(await run({ serviceTypes: ['pet_sitting'], serviceLocation: 'at_owner' }, { serviceLocation: 'at_sitter' })).toEqual(['at_sitter', null]); // ancien champ vide : il ne contredit rien
});
test('création avec un seul des deux champs : jamais de contradiction', async () => {
  const run = async (body) => { const o = await bank.owner('EUR'); const x = await B.M.Post.findById(await bank.publish(o, { dateMode: 'exact', startDate: day(40), endDate: day(42), ...body })).lean(); return [x.serviceLocation, x.houseSittingVenue ?? null]; };
  expect([await run({ serviceTypes: ['house_sitting'], houseSittingVenue: 'sitters_home' }), await run({ serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home' }), await run({ serviceTypes: ['pet_sitting'], serviceLocation: 'at_sitter' })]).toEqual([['at_sitter', 'sitters_home'], ['at_owner', 'owners_home'], ['at_sitter', null]]);
});
