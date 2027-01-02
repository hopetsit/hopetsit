// 01/01/2027 (ZOE) — défauts du lot N1 trouvés au premier contrôle, corrigés depuis ; Z3, Z4 et Z4b restent des constats, pour le lot « écritures » (avis du lieu, mots, admin) par les vraies routes.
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

test('Z1 prix CONVENU, choisi, lieu changé : le texte dit que l\'accord tombe', async () => {
  const w = await world(); const fx = require('../src/services/priceOffer2211');
  must(await api.post(`/applications/${w.a}/price-offer`, w.o._id, 'owner', { amount: 60 }), [200, 201]); await fx.effects(); must(await api.post(`/applications/${w.a}/price-offer/answer`, w.p._id, 'sitter', { answer: 'accept' }), 200); await fx.effects(); must(await bank.choose(w.o, w.a), 200); await bank.wait(400);
  const r = await edit(w, CHEZ_LUI); console.log('Z1', JSON.stringify(r.p), r.r.body.negotiationsCancelled667); expect(r.p).toHaveLength(1); expect(r.p[0]).toMatch(/40(,00)? €/); expect(r.p[0]).toMatch(/prix convenu/i);
});
test('Z2 garde → balade, le choisi n\'a pas de tarif : son choix est RENDU ; que lit-il ?', async () => {
  const w = await world({ chosen: true }); const r = await edit(w, { serviceTypes: ['dog_walking'], walkDurationMinutes: 30, serviceLocation: 'pickup' });
  const a = await A(w.a); console.log('Z2', r.status, JSON.stringify(r.p), JSON.stringify(r.q), a.status, a.bookingId, JSON.stringify(r.r.body.chosenRepriced667)); expect(a.status).toBe('pending');
  expect(r.p).toHaveLength(1); expect(r.p[0]).toMatch(/Promenade|tarif|plus choisi/i);
});
test.failing('Z3 CONSTAT, lot écritures : garde → visite (tarif connu), choisi : le texte dit le nouveau service', async () => {
  const w = await world({ chosen: true, place: CHEZ_LUI, rates: { visitRate: 15, visitDurationMinutes: 30 } }); const r = await edit(w, { serviceTypes: ['home_visit'], visitsPerDay: 1 });
  console.log('Z3', r.status, JSON.stringify(r.p), JSON.stringify(r.q), (await A(w.a)).status); expect(r.p).toHaveLength(1); expect(r.p[0]).toMatch(/Visite/i);
});
test.failing('Z4 CONSTAT, lot écritures : la même modification lancée DEUX FOIS au même instant : un avis par personne', async () => {
  const out = []; for (let k = 0; k < 4; k += 1) { const w = await world({ walk: true, chosen: true }); const r = await during(w, () => Promise.all([patch(w, { serviceLocation: 'pickup' }), patch(w, { serviceLocation: 'pickup' })])); out.push([r.p.length, r.q.length]); }
  console.log('Z4', JSON.stringify(out)); expect(out).toEqual(out.map(() => [1, 1]));
});
test.failing('Z4b CONSTAT, lot écritures : garde : la même modification deux fois ensemble, choisi et en attente', async () => {
  const out = []; for (let k = 0; k < 4; k += 1) { const w = await world({ chosen: true }); const r = await during(w, () => Promise.all([patch(w, CHEZ_LUI), patch(w, CHEZ_LUI)])); out.push([r.p.length, r.q.length]); }
  console.log('Z4b', JSON.stringify(out)); expect(out).toEqual(out.map(() => [1, 1]));
});
test('Z6 animaux + lieu : un seul avis au candidat EN ATTENTE aussi', async () => {
  const w = await world({ chosen: true }); const r = await edit(w, { ...CHEZ_LUI, animalCount: 2, animalTypes: ['dog', 'dog'] }); console.log('Z6', JSON.stringify(r.p), JSON.stringify(r.q)); expect([r.p.length, r.q.length]).toEqual([1, 1]);
});
test('Z8 balade, lieu + durée, plus aucun tarif : le candidat en attente apprend qu\'il doit ajouter son tarif', async () => {
  const w = await world({ walk: true }); await B.M.Walker.updateMany({ _id: w.p._id }, { $set: { walkRates: [], hourlyRate: 0 } });
  const r = await edit(w, { serviceLocation: 'pickup', walkDurationMinutes: 60 }); const a = await A(w.a); console.log('Z8', JSON.stringify(r.p), JSON.stringify(a.pricing)); expect(r.p).toHaveLength(1); if (a.pricing.stale) expect(r.p[0]).toMatch(/tarif/i);
});
test('Z3b garde → visite, le lieu « chez toi » envoyé avec, choisi : le texte dit le nouveau service', async () => {
  const w = await world({ chosen: true, place: CHEZ_LUI, rates: { visitRate: 15, visitDurationMinutes: 30 } }); const r = await edit(w, { serviceTypes: ['home_visit'], visitsPerDay: 1, serviceLocation: 'at_owner' });
  console.log('Z3b', r.status, JSON.stringify(r.p), JSON.stringify(r.q), (await A(w.a)).status); expect(r.p).toHaveLength(1); expect(r.p[0]).toMatch(/Visite/i);
});
test('Z3c garde → balade, un gardien AVEC tarif de garde seulement ; garde en journée', async () => {
  const w = await world({ chosen: true }); const r = await edit(w, { serviceTypes: ['day_care'], ...CHEZ_LUI }); console.log('Z3c', r.status, JSON.stringify(r.p), JSON.stringify(r.q), (await A(w.a)).status); expect(r.p).toHaveLength(1); expect(r.p[0]).toMatch(/journée/i);
});
test('Z8c balade, UNIQUEMENT le lieu, candidat déjà sans tarif', async () => {
  const w = await world({ walk: true }); await B.M.Walker.updateMany({ _id: w.p._id }, { $set: { walkRates: [], hourlyRate: 0 } }); const r = await edit(w, { serviceLocation: 'pickup' }); const a = await A(w.a); console.log('Z8c', JSON.stringify(r.p), a.pricing.stale); expect(r.p).toHaveLength(1); if (a.pricing.stale) expect(r.p[0]).toMatch(/tarif/i);
});
test('Z15 un service quelconque écrit par la route : jamais une clé ni un trou dans les avis', async () => {
  const { serviceLabel } = require('../src/services/applicationRepricing620'); const bad = [];
  for (const k of ['constructor', 'toString', '__proto__', 'PET_SITTING', 'Day-Care', 'OVERNIGHT_STAY', 'Dog_Walking', 'home-visit', 'cat_sitting', 'garde', ['dog_walking'], ['house_sitting', 'dog_walking'], { type: 'x' }, 0, undefined, '   ']) for (const l of ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja', 'FR', 'fr-FR', 'xx', '', null]) {
    let v; try { v = serviceLabel(k, l); } catch (e) { v = `ERREUR ${e.message}`; } if (typeof v !== 'string' || !v || /_|undefined|object|ERREUR/.test(v)) bad.push([JSON.stringify(k), l, String(v)]);
  } console.log('Z15', bad.length, JSON.stringify(bad.slice(0, 12))); expect(bad).toEqual([]);
});
