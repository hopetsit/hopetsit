// 667 (17/12/2026) — LES CAS QUI CHANGENT APRÈS LA CANDIDATURE (liste du point 1 bis de la mission), en euros ET en dollars.
// Chaque cas : montant avant → ce qui change → montant après, lu par le propriétaire, par le prestataire, sur la réservation
// et chez Airwallex. Vraie application, vraie base en mémoire ; aucun argent, aucun réseau.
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

const fs = require('fs');
const { AWX } = require('./helpers667/simulations');
const bank = require('./helpers667/banc');
const { B, api, must, day } = bank;

jest.setTimeout(120000);
const ROWS = [];
beforeAll(bank.start, 180000);
afterAll(async () => {
  if (process.env.ARGENT667_OUT) fs.writeFileSync(process.env.ARGENT667_OUT, JSON.stringify(ROWS, null, 1));
  await bank.stop();
}, 60000);

const RATES = { dailyRate: 20, weeklyRate: 100, visitRate: 12, visitDurationMinutes: 30 };
const WALKS = { walkRates: [{ durationMinutes: 30, basePrice: 12, currency: 'EUR', enabled: true }, { durationMinutes: 60, basePrice: 20, currency: 'EUR', enabled: true }] };
const HOME = { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', dateMode: 'exact', startDate: day(40), endDate: day(42) };
const DATES = (a, b) => ({ dateMode: 'exact', startDate: day(a), endDate: day(b) });

/** Le même montant lu par les deux personnes et en base. want = [net, frais, total] ; null = pas encore de prix. */
async function same(o, p, appId, want, cur) {
  const a = await bank.freshApp(appId);
  const ro = await bank.rowOf(o._id, 'owner', appId);
  const rp = await bank.rowOf(p._id, p.role, appId);
  const got = [a.pricing.netPayout, a.pricing.commission, a.pricing.totalPrice];
  expect(got).toEqual(want);
  expect([ro.pricing.totalPrice, ro.pricing.currency]).toEqual([want[2], cur]);
  expect([rp.pricing.netPayout, rp.pricing.currency]).toEqual([want[0], cur]);
  return got;
}
/** Choisir puis payer : réservation et débit au montant attendu. */
async function paid(o, p, appId, want, cur) {
  const r = must(await bank.choose(o, appId), 200);
  expect([r.payment.amount / 100, r.payment.currency]).toEqual([want[2], cur]);
  const b = await bank.bookingOfApp(appId);
  expect(b.pricing).toMatchObject({ netPayout: want[0], commission: want[1], totalPrice: want[2], currency: cur });
  const pay = must(await api.post(`/bookings/${b._id}/create-payment-intent`, o._id, 'owner'), 200);
  const pi = AWX.intents[pay.paymentIntentId];
  expect([pi.amount, pi.currency]).toEqual([want[2], cur]);
  return b;
}
const patch = async (o, postId, body) => must(await api.patch(`/posts/${postId}`, o._id, 'owner', body), 200);
const offer = async (o, appId, amount) => { const r = await api.post(`/applications/${appId}/price-offer`, o._id, 'owner', { amount }); await require('../src/services/priceOffer2211').effects(); return r; };
const reply = async (p, appId, answer) => { const r = await api.post(`/applications/${appId}/price-offer/answer`, p._id, p.role, { answer }); await require('../src/services/priceOffer2211').effects(); return r; };
const setRates = (p, set) => (p.role === 'walker' ? B.M.Walker : B.M.Sitter).updateOne({ _id: p._id }, { $set: set });

const A3 = [60, 12, 72];
const CASES = [
  { cas: 'dates allongées (3 → 5 jours)', post: HOME, before: A3, change: (x) => patch(x.o, x.post, DATES(40, 44)), after: [100, 20, 120] },
  { cas: 'dates raccourcies (3 → 1 jour)', post: HOME, before: A3, change: (x) => patch(x.o, x.post, DATES(40, 40)), after: [20, 4, 24] },
  { cas: 'dates décalées, même durée', post: HOME, before: A3, change: (x) => patch(x.o, x.post, DATES(50, 52)), after: A3,
    also: async (x) => expect(new Date((await bank.freshApp(x.app)).startDate).toISOString()).toBe(day(50)) },
  { cas: 'sans dates puis datée, après une hausse du tarif (20 → 50) : le tarif annoncé reste', post: { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', dateMode: 'tbd' }, before: null,
    change: async (x) => { await setRates(x.p, { dailyRate: 50 }); await patch(x.o, x.post, DATES(40, 42)); }, after: A3 },
  { cas: 'service changé (garde → visites)', post: HOME, before: A3, change: (x) => patch(x.o, x.post, { serviceTypes: ['home_visit'] }), after: [36, 7.2, 43.2] },
  { cas: 'visites par jour (1 → 2)', post: { serviceTypes: ['home_visit'], visitsPerDay: 1, ...DATES(40, 42) }, before: [36, 7.2, 43.2], change: (x) => patch(x.o, x.post, { visitsPerDay: 2 }), after: [72, 14.4, 86.4] },
  { cas: 'chez le propriétaire (3 jours) → chez le gardien (2 nuits)', post: HOME, before: A3, change: (x) => patch(x.o, x.post, { houseSittingVenue: 'sitters_home', serviceLocation: 'at_sitter' }), after: [40, 8, 48] },
  { cas: 'promenade 30 min', role: 'walker', post: { serviceTypes: ['dog_walking'], serviceLocation: 'pickup', walkDurationMinutes: 30, ...DATES(40, 40) }, body: { duration: 30 }, before: [12, 2.4, 14.4], change: null, after: [12, 2.4, 14.4] },
  { cas: 'promenade 60 min', role: 'walker', post: { serviceTypes: ['dog_walking'], serviceLocation: 'pickup', walkDurationMinutes: 60, ...DATES(40, 40) }, body: { duration: 60 }, before: [20, 4, 24], change: null, after: [20, 4, 24] },
  { cas: 'promenades : 1 → 3 jours', role: 'walker', post: { serviceTypes: ['dog_walking'], serviceLocation: 'pickup', walkDurationMinutes: 30, ...DATES(40, 40) }, body: { duration: 30 }, before: [12, 2.4, 14.4], change: (x) => patch(x.o, x.post, DATES(40, 42)), after: [36, 7.2, 43.2] },
  { cas: 'tarif semaine (3 → 7 jours)', post: HOME, before: A3, change: (x) => patch(x.o, x.post, DATES(40, 46)), after: [100, 20, 120] },
  { cas: 'tarif semaine (7 → 9 jours), tarif semaine du profil changé après la candidature', post: { ...HOME, ...DATES(40, 46) }, before: [100, 20, 120],
    change: async (x) => { await setRates(x.p, { weeklyRate: 130 }); await patch(x.o, x.post, DATES(40, 48)); }, after: [140, 28, 168] },
  { cas: 'suppléments (5) gardés quand les dates changent', post: HOME, body: { addOns: [{ type: 'médicament', amount: 5 }] }, before: [65, 13, 78], change: (x) => patch(x.o, x.post, DATES(40, 44)), after: [105, 21, 126] },
  { cas: 'prix fixé par le propriétaire (50), dates allongées', post: { ...HOME, budget: 50, ownerPriceFixed: true }, before: [50, 10, 60], change: (x) => patch(x.o, x.post, DATES(40, 44)), after: [50, 10, 60] },
  { cas: 'proposition à la hausse acceptée (72 → 90)', post: HOME, before: A3, change: async (x) => { must(await offer(x.o, x.app, 90), 201); must(await reply(x.p, x.app, 'accept'), 200); }, after: [75, 15, 90] },
  { cas: 'proposition à la baisse acceptée (72 → 60)', post: HOME, before: A3, change: async (x) => { must(await offer(x.o, x.app, 60), 201); must(await reply(x.p, x.app, 'accept'), 200); }, after: [50, 10, 60] },
  { cas: 'proposition refusée', post: HOME, before: A3, change: async (x) => { must(await offer(x.o, x.app, 60), 201); must(await reply(x.p, x.app, 'decline'), 200); }, after: A3 },
  { cas: 'proposition expirée : l\'accord tardif ne change rien', post: HOME, before: A3,
    change: async (x) => {
      must(await offer(x.o, x.app, 60), 201);
      await B.M.Application.updateOne({ _id: x.app }, { $set: { 'priceOffer2211.offers.0.expiresAt': new Date(Date.now() - 1000) } });
      expect((await reply(x.p, x.app, 'accept')).status).toBe(410);
    }, after: A3 },
  { cas: 'dates changées APRÈS un prix accepté : le prix négocié tombe', post: HOME, before: A3,
    change: async (x) => {
      must(await offer(x.o, x.app, 60), 201); must(await reply(x.p, x.app, 'accept'), 200);
      expect((await bank.freshApp(x.app)).pricing.totalPrice).toBe(60);
      const r = await patch(x.o, x.post, DATES(40, 44));
      expect(r.negotiationsCancelled667).toBe(1); // dit au propriétaire
    }, after: [100, 20, 120],
    also: async (x) => { // dit au prestataire : cloche, dans sa langue, avec ce qu'il touche
      const n = await bell(x.p._id, 'application_pricing_updated');
      const t = { EUR: ['Les dates ont changé', 'Le prix convenu valait pour les anciennes dates', '100'], USD: ['The dates have changed', 'The agreed price was for the previous dates', '$100'] }[x.cur];
      expect(n.title).toBe(t[0]); expect(n.body).toContain(t[1]); expect(n.body).toContain(t[2]);
    } },
  { cas: 'tarif du gardien modifié après sa candidature (20 → 50)', post: HOME, before: A3, change: (x) => setRates(x.p, { dailyRate: 50 }), after: A3 },
];
const bell = async (id, type) => {
  for (let i = 0; i < 40; i += 1) {
    const n = await B.M.Notification.findOne({ recipientId: id, type }).sort({ createdAt: -1 }).lean(); // eslint-disable-line no-await-in-loop
    if (n) return n;
    await bank.wait(100); // eslint-disable-line no-await-in-loop
  }
  return {};
};

describe.each(['EUR', 'USD'])('%s', (cur) => {
  test.each(CASES.map((c) => [c.cas, c]))('%s', async (name, c) => {
    const role = c.role || 'sitter';
    const o = await bank.owner(cur);
    const p = await bank.provider(role, cur, role === 'walker' ? WALKS : RATES);
    const post = await bank.publish(o, c.post);
    const app = await bank.applied(o, post, p, c.body || {});
    const x = { o, p, post, app, cur };
    if (c.before) await same(o, p, app, c.before, cur);
    else expect((await bank.freshApp(app)).pricing).toMatchObject({ indicative: true, appliedRate: 20, totalPrice: null });
    if (c.change) await c.change(x);
    await same(o, p, app, c.after, cur);
    if (c.also) await c.also(x);
    await paid(o, p, app, c.after, cur);
    ROWS.push({ cas: c.cas, role, devise: cur, avant: c.before, apres: c.after });
  });

  test('candidat déjà CHOISI, pas payé, dates changées : candidature, réservation et paiement suivent ; l\'ancienne page de paiement est fermée', async () => {
    const o = await bank.owner(cur); const p = await bank.provider('sitter', cur, RATES);
    const post = await bank.publish(o, HOME);
    const app = await bank.applied(o, post, p);
    const b0 = await paid(o, p, app, A3, cur);
    const old = (await B.M.Booking.findById(b0._id).lean()).airwallexPaymentIntentId;
    const r = await patch(o, post, DATES(40, 44));
    expect(r.chosenRepriced667).toMatchObject({ bookingId: String(b0._id), before: 72, after: 120, released: false, updated: true });
    const b = await B.M.Booking.findById(b0._id).lean();
    expect(b.pricing).toMatchObject({ netPayout: 100, commission: 20, totalPrice: 120, currency: cur });
    expect([new Date(b.startDate).toISOString(), new Date(b.endDate).toISOString(), b.status]).toEqual([day(40), day(44), 'agreed']);
    expect((await bank.freshApp(app)).pricing.totalPrice).toBe(120);
    expect(AWX.intents[old].status).toBe('CANCELLED'); // plus personne ne peut payer 72
    const pay = must(await api.post(`/bookings/${b0._id}/create-payment-intent`, o._id, 'owner'), 200);
    expect(pay.paymentIntentId).not.toBe(old);
    expect([AWX.intents[pay.paymentIntentId].amount, AWX.intents[pay.paymentIntentId].currency]).toEqual([120, cur]);
    ROWS.push({ cas: 'candidat choisi (non payé), dates allongées 3 → 5 jours', role: 'sitter', devise: cur, avant: A3, apres: [100, 20, 120] });
  });

  test('candidat choisi, service changé, plus AUCUN tarif pour ce service : le choix est rendu, rien à payer à l\'ancien prix', async () => {
    const o = await bank.owner(cur); const p = await bank.provider('sitter', cur, { visitRate: 12, visitDurationMinutes: 30, dailyRate: 0, hourlyRate: 0, weeklyRate: 0, monthlyRate: 0 });
    const post = await bank.publish(o, { serviceTypes: ['home_visit'], visitsPerDay: 1, ...DATES(40, 42) });
    const app = await bank.applied(o, post, p);
    const b0 = await paid(o, p, app, [36, 7.2, 43.2], cur);
    const old = (await B.M.Booking.findById(b0._id).lean()).airwallexPaymentIntentId;
    const r = await patch(o, post, { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home' });
    expect(r.chosenRepriced667).toMatchObject({ before: 43.2, after: null, released: true, updated: true });
    const b = await B.M.Booking.findById(b0._id).lean();
    expect([b.status, b.paymentStatus]).toEqual(['cancelled', 'cancelled']);
    expect(AWX.intents[old].status).toBe('CANCELLED');
    const a = await bank.freshApp(app);
    expect([a.status, a.bookingId, a.serviceType, a.pricing.stale, a.pricing.totalPrice]).toEqual(['pending', null, 'house_sitting', true, null]);
    expect((await B.M.Post.findById(post).lean()).reservedBy?.bookingId || null).toBeNull();
    expect((await api.post(`/bookings/${b0._id}/create-payment-intent`, o._id, 'owner')).status).toBeGreaterThanOrEqual(400);
    // il ajoute son tarif : il redevient choisissable, au bon prix
    must(await api.get('/applications/my', o._id, 'owner'), 200);
    await setRates(p, { dailyRate: 20 });
    await require('../src/services/applicationRepricing620').repriceAfterRateChange({ providerId: String(p._id), providerRole: 'sitter' });
    await same(o, p, app, A3, cur);
    await paid(o, p, app, A3, cur);
    ROWS.push({ cas: 'candidat choisi, nouveau service sans tarif : choix rendu, puis tarif ajouté et re-choisi', role: 'sitter', devise: cur, avant: [36, 7.2, 43.2], apres: A3 });
  });

  test('paiement EN COURS sur le candidat choisi : la modification des dates est refusée, rien ne bouge', async () => {
    const o = await bank.owner(cur); const p = await bank.provider('sitter', cur, RATES);
    const post = await bank.publish(o, HOME);
    const app = await bank.applied(o, post, p);
    const b0 = await paid(o, p, app, A3, cur);
    const pi = (await B.M.Booking.findById(b0._id).lean()).airwallexPaymentIntentId;
    AWX.intents[pi].status = 'PENDING';
    const r = await api.patch(`/posts/${post}`, o._id, 'owner', DATES(40, 44));
    expect([r.status, r.body.code]).toEqual([409, 'PAYMENT_IN_PROGRESS']);
    expect(new Date((await B.M.Post.findById(post).lean()).endDate).toISOString()).toBe(day(42));
    expect((await B.M.Booking.findById(b0._id).lean()).pricing.totalPrice).toBe(72);
  });

  test('double appui sur « Choisir » : une seule réservation, une seule intention, le même montant dans les deux réponses', async () => {
    const o = await bank.owner(cur); const p = await bank.provider('sitter', cur, RATES);
    const app = await bank.applied(o, await bank.publish(o, HOME), p);
    const n = AWX.created.length;
    const rs = await Promise.all([bank.choose(o, app), bank.choose(o, app)]);
    expect(rs.map((r) => r.status)).toEqual([200, 200]);
    const live = (await B.M.Booking.find({ ownerId: o._id }).lean()).filter((b) => b.status === 'agreed');
    expect(live).toHaveLength(1);
    expect(AWX.created.length - n).toBe(1);
    expect(new Set(rs.map((r) => r.body.payment.paymentIntentId)).size).toBe(1);
    expect(new Set(rs.map((r) => String(r.body.booking.id))).size).toBe(1);
    expect(live[0].pricing).toMatchObject({ totalPrice: 72, currency: cur });
    ROWS.push({ cas: 'double appui sur « Choisir »', role: 'sitter', devise: cur, avant: A3, apres: A3 });
  });

  test('double appui : deux candidats choisis coup sur coup → un seul reste réservé ; postuler et réserver en direct → une seule ligne', async () => {
    const o = await bank.owner(cur); const p1 = await bank.provider('sitter', cur, RATES); const p2 = await bank.provider('sitter', cur, { ...RATES, dailyRate: 30 });
    const post = await bank.publish(o, HOME);
    const twice = await Promise.all([bank.apply(o, post, p1), bank.apply(o, post, p1)]);
    expect(twice.every((r) => [200, 201].includes(r.status))).toBe(true);
    expect(await B.M.Application.countDocuments({ postId: post, sitterId: p1._id })).toBe(1);
    const a1 = String((await B.M.Application.findOne({ postId: post, sitterId: p1._id }).lean())._id);
    const a2 = await bank.applied(o, post, p2);
    await Promise.all([bank.choose(o, a1), bank.choose(o, a2)]);
    expect((await B.M.Booking.find({ ownerId: o._id, status: 'agreed' }).lean())).toHaveLength(1);
    const o2 = await bank.owner(cur);
    const direct = () => api.post(`/bookings?sitterId=${p1._id}`, o2._id, 'owner', { petIds: [String(o2.pet)], serviceType: 'house_sitting', houseSittingVenue: 'owners_home', description: 'x', serviceDate: day(40), startDate: day(40), endDate: day(42), timeSlot: '10:00' });
    const rs = await Promise.all([direct(), direct()]);
    expect(rs.map((r) => r.status).sort()).toEqual([200, 201]);
    expect(await B.M.Booking.countDocuments({ ownerId: o2._id })).toBe(1);
  });

  test('annulation à plus de 72 h : remboursé du montant débité, même devise ; plus rien à verser', async () => {
    const o = await bank.owner(cur); const p = await bank.provider('sitter', cur, RATES);
    const app = await bank.applied(o, await bank.publish(o, HOME), p);
    const b = await paid(o, p, app, A3, cur);
    const pi = (await B.M.Booking.findById(b._id).lean()).airwallexPaymentIntentId;
    AWX.intents[pi].status = 'SUCCEEDED';
    must(await api.post(`/bookings/${b._id}/confirm-payment/${pi}`, o._id, 'owner'), 200);
    const r = must(await api.post(`/bookings/${b._id}/self-cancel`, o._id, 'owner', { reason: 'test' }), 200);
    expect(r.refundPending).toBe(false);
    expect(AWX.refunds[AWX.refunds.length - 1]).toMatchObject({ amount: 72, currency: cur });
    const after = await B.M.Booking.findById(b._id).lean();
    expect([after.status, after.paymentStatus, after.payoutStatus]).toEqual(['cancelled', 'refunded', 'cancelled']);
    const w = must(await api.get('/wallet', p._id, 'sitter'), 200);
    expect([w.balance, w.pendingEscrowTotal]).toEqual([0, 0]);
    ROWS.push({ cas: 'annulation et remboursement (plus de 72 h avant)', role: 'sitter', devise: cur, avant: A3, apres: [0, 0, 0], rembourse: 72 });
  });
});
