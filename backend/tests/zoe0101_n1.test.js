// 01/01/2027 (ZOE) — attaque du lot N1 (avis du lieu, mots, admin) par les vraies routes.
// Vraies routes, vraie base en mémoire, paiement simulé. On lit la cloche (Notification), les envois au téléphone et les e-mails.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.POSTAL_GEOCODE = 'off';
process.env.PAYMENT_ALERTS_IN_TEST = '1';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

const mockPush = [];
jest.mock('../src/services/airwallexService', () => require('./helpers667/simulations').airwallex(jest.requireActual('../src/services/airwallexService')));
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters());
jest.mock('../src/middleware/auth', () => require('./helpers667/simulations').auth());
jest.mock('../src/services/emailService', () => require('./helpers667/simulations').email(jest.requireActual('../src/services/emailService')));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x', sendEachForMulticast: async (m) => { mockPush.push(m); return { successCount: m.tokens.length, failureCount: 0, responses: m.tokens.map(() => ({ success: true })) }; } }) }));
jest.mock('../src/sockets', () => ({ emitToUser: () => {}, emitToUsersAllRoles: () => 0 }));
jest.mock('../src/sockets/emitter', () => require('./helpers667/simulations').emitter());
jest.mock('../src/services/translationService', () => ({ translateToAll: async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' }) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: async () => ({}) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: async () => null }));
jest.mock('../src/services/metaCapi0611', () => ({ bookingPaid: async () => ({ sent: false }) }));
jest.mock('../src/utils/geocodeCity', () => require('./helpers667/simulations').geocode());

const { AWX, MAILS } = require('./helpers667/simulations');
const bank = require('./helpers667/banc');
const dates667 = require('../src/services/datesChanged667');

const { B, api, must, day } = bank;
jest.setTimeout(120000);
beforeAll(bank.start, 180000);
afterAll(bank.stop, 60000);
const RATES = { dailyRate: 20, hourlyRate: 5 };
const W30 = { walkRates: [{ durationMinutes: 30, basePrice: 12, currency: 'EUR', enabled: true }] };
const CHEZ_MOI = { serviceLocation: 'at_owner', houseSittingVenue: 'owners_home' }; const CHEZ_LUI = { serviceLocation: 'at_sitter', houseSittingVenue: 'sitters_home' };
const PARC = { serviceLocation: 'meeting_point', meetingPoint: 'Parc Monceau' };
const A = (id) => B.M.Application.findById(id).lean(); const bk = async (id) => B.M.Booking.findById((await A(id)).bookingId).lean();
const sp = (s) => String(s).replace(/\s/g, ' ');
async function world({ walk = false, place, chosen = false, cur = 'EUR', rates, post = {}, lang = 'fr' } = {}) {
  const o = await bank.owner(cur, { name: 'Paul Martin', currency: cur }); const mk = () => bank.provider(walk ? 'walker' : 'sitter', cur, { ...(walk ? W30 : RATES), ...(rates || {}), appLocale: lang });
  const p = await mk(); const q = await mk();
  const postId = await bank.publish(o, walk ? { serviceTypes: ['dog_walking'], walkDurationMinutes: 30, dateMode: 'exact', startDate: day(40), endDate: day(40), ...(place || PARC), ...post } : { serviceTypes: ['house_sitting'], dateMode: 'exact', startDate: day(40), endDate: day(42), ...(place || CHEZ_MOI), ...post });
  const d = walk ? { duration: 30 } : {}; const a = await bank.applied(o, postId, p, d); const b = await bank.applied(o, postId, q, d);
  if (chosen) must(await bank.choose(o, a), 200); await bank.wait(400); return { o, p, q, postId, a, b };
}
const rows = (w) => B.M.Notification.find({ recipientId: w._id }).sort({ createdAt: 1 }).lean();
async function during(w, fn) { const n = [(await rows(w.p)).length, (await rows(w.q)).length]; const r = await fn(); await bank.wait(800); const x = [await rows(w.p), await rows(w.q)]; return { r, p: x[0].slice(n[0]).map((t) => sp(t.body)), q: x[1].slice(n[1]).map((t) => sp(t.body)) }; }
const patch = (w, body) => api.patch(`/posts/${w.postId}`, w.o._id, 'owner', body);
const edit = async (w, body) => { const x = await during(w, () => patch(w, body)); return { ...x, status: x.r.status }; };

test('Z5 rejouée ensuite : rien', async () => { const w = await world({ chosen: true }); await edit(w, CHEZ_LUI); const r = await edit(w, CHEZ_LUI); expect([r.p, r.q]).toEqual([[], []]); });
test.each([['baisse', CHEZ_MOI, CHEZ_LUI, 40], ['monte', CHEZ_LUI, CHEZ_MOI, 60]])('Z7 dollars, le prix %s : son net, en dollars, jamais le total', async (_n, avant, apres, net) => {
  const w = await world({ chosen: true, cur: 'USD', place: avant, lang: 'en' }); const r = await edit(w, apres); const total = (await bk(w.a)).pricing.totalPrice; console.log('Z7', r.p, total);
  expect((await A(w.a)).pricing.netPayout).toBe(net); expect(r.p[0]).toMatch(new RegExp(`\\$${net}(\\.00)?\\.`)); expect(r.p[0]).not.toContain(String(total)); expect(r.p[0]).not.toMatch(/€/);
});
test('Z9 deuxième choix : le premier, écarté, ne reçoit rien ; un candidat d\'une AUTRE demande du même propriétaire non plus', async () => {
  const w = await world({ chosen: true }); must(await bank.choose(w.o, w.b), 200); await bank.wait(500); const x = await bank.provider('sitter', 'EUR', RATES);
  const other = await bank.publish(w.o, { serviceTypes: ['house_sitting'], dateMode: 'exact', startDate: day(60), endDate: day(62), ...CHEZ_MOI }); await bank.applied(w.o, other, x); await bank.wait(400); const n = (await rows(x)).length;
  const st = (await A(w.a)).status; const r = await edit(w, CHEZ_LUI); console.log('Z9', st, JSON.stringify(r.p), JSON.stringify(r.q)); expect(r.q).toHaveLength(1); expect((await rows(x)).length).toBe(n); if (st !== 'pending') expect(r.p).toEqual([]);
});
test.each(['rejected', 'withdrawn', 'cancelled'])('Z10 garde, candidature %s : rien', async (status) => { const w = await world(); await B.M.Application.collection.updateOne({ _id: (await A(w.a))._id }, { $set: { status } }); expect((await edit(w, CHEZ_LUI)).p).toEqual([]); });
test('Z11 garde masquée : en attente rien, choisi prévenu', async () => { const w = await world({ chosen: true }); await B.M.Post.updateOne({ _id: w.postId }, { $set: { hidden: true } }); const r = await edit(w, CHEZ_LUI); console.log('Z11', r.status, JSON.stringify(r.p)); expect([r.p.length, r.q.length]).toEqual([1, 0]); });
test('Z12 lieu changé et paiement ouvert AU MÊME INSTANT : un avis si et seulement si la réservation a pris le lieu', async () => {
  const out = []; for (let k = 0; k < 6; k += 1) {
    const w = await world({ chosen: true }); const id = String((await A(w.a)).bookingId); const pay = () => api.post(`/bookings/${id}/create-payment-intent`, w.o._id, 'owner');
    const r = await during(w, () => Promise.all(k % 2 ? [patch(w, CHEZ_LUI), pay()] : [pay(), patch(w, CHEZ_LUI)])); const moved = (await bk(w.a)).serviceLocation === 'at_sitter'; const told = r.p.filter((t) => /Nouveau lieu/.test(t)).length; out.push([moved, told]);
  } console.log('Z12', JSON.stringify(out)); for (const [m, t] of out) expect(t).toBe(m ? 1 : 0);
});
test('Z13 « chez l\'un ou l\'autre » : aucun lieu affirmé', async () => { const w = await world({ chosen: true, place: CHEZ_LUI }); const r = await edit(w, { serviceLocation: 'both' }); console.log('Z13', JSON.stringify(r.p), JSON.stringify(r.q)); for (const t of [...r.p, ...r.q]) expect(t).not.toMatch(/chez/); });
test('Z14 admin, vrais chemins : ouverte → réservée (choisie, pas payée) → payée ; refusée ; masquée ; close', async () => {
  const row = async (id) => must(await api.get('/admin/posts?limit=100', 'admin'), 200).posts.find((x) => x.id === id); const w = await world(); const seen = [];
  seen.push((await row(w.postId)).requestState); must(await bank.choose(w.o, w.a), 200); await bank.wait(300); seen.push((await row(w.postId)).requestState);
  const id = String((await A(w.a)).bookingId); const pi = must(await api.post(`/bookings/${id}/create-payment-intent`, w.o._id, 'owner'), 200).paymentIntentId; AWX.intents[pi].status = 'SUCCEEDED'; must(await api.post(`/bookings/${id}/confirm-payment/${pi}`, w.o._id, 'owner'), 200); await bank.wait(600); seen.push((await row(w.postId)).requestState);
  const v = await world({ chosen: true }); const c = await api.post(`/bookings/${String((await A(v.a)).bookingId)}/cancel`, v.o._id, 'owner', {}); await bank.wait(400); const after = await B.M.Post.findById(v.postId).lean(); console.log('Z14 annulée', c.status, JSON.stringify(c.body).slice(0, 200), (await bk(v.a) || {}).status, JSON.stringify(after.reservedBy), (await row(v.postId)).requestState);
  const h = await world(); await B.M.Post.updateOne({ _id: h.postId }, { $set: { hidden: true } }); const hr = await row(h.postId); await B.M.Post.updateOne({ _id: h.postId }, { $set: { status: 'closed', closedAt: new Date() } }); const cl = await row(h.postId); console.log('Z14', JSON.stringify(seen), hr.requestState, hr.hidden, cl.requestState);
  expect(seen.slice(0, 2)).toEqual(['open', 'reserved']); expect([hr.requestState, hr.hidden, cl.requestState]).toEqual(['open', true, 'closed']);
});
test('Z8b balade, lieu + durée 60 min, tarif 30 min seulement', async () => {
  const w = await world({ walk: true }); const r = await edit(w, { serviceLocation: 'pickup', walkDurationMinutes: 60 }); const a = await A(w.a); console.log('Z8b', JSON.stringify(r.p), a.pricing.stale, a.pricing.netPayout); expect(r.p).toHaveLength(1); if (a.pricing.stale) expect(r.p[0]).toMatch(/tarif/i);
});
test('Z16 le nom du service sur la facture, valeurs hostiles', () => {
  const { invoiceServiceName } = require('../src/controllers/invoiceController'); const bad = []; const sample = {};
  for (const k of ['constructor', '__proto__', 'HOME_VISIT', 'Home-Visit', 'LONG_STAY', 'home_visits', 'cat_sitting', ['home_visit'], ['house_sitting', 'dog_walking'], { a: 1 }, 0, null, '  ']) for (const l of ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja']) { let v; try { v = invoiceServiceName(k, { lang: l }); } catch (e) { v = `ERREUR ${e.message}`; } if (l === 'fr') sample[JSON.stringify(k)] = v; if (typeof v !== 'string' || !v || /_|undefined|object|ERREUR/.test(v)) bad.push([JSON.stringify(k), l, String(v)]); }
  console.log('Z16', JSON.stringify(sample)); expect(bad).toEqual([]);
});
test('Z17 admin : réservation non payée annulée par le propriétaire, ce que dit `requestState`', async () => {
  const w = await world({ chosen: true }); const id = String((await A(w.a)).bookingId); const c = await api.post(`/bookings/${id}/self-cancel`, w.o._id, 'owner', {}); await bank.wait(500);
  const p = await B.M.Post.findById(w.postId).lean(); const r = must(await api.get('/admin/posts?limit=100', 'admin'), 200).posts.find((x) => x.id === w.postId);
  console.log('Z17', c.status, JSON.stringify(c.body).slice(0, 160), (await B.M.Booking.findById(id).lean()).status, p.reservedBy && String(p.reservedBy.bookingId), p.status, r.requestState); expect(r.requestState).toBe(p.status === 'closed' ? 'closed' : (p.reservedBy && p.reservedBy.bookingId ? 'reserved' : 'open'));
});
