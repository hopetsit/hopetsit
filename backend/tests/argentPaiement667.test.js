// 667 (17/12/2026) — DEVISE, VÉRIFICATION D'IDENTITÉ, VERSEMENT, PAIEMENT : un test par écart trouvé.
// Vraie application, vraie base en mémoire ; Airwallex et e-mails simulés. Aucun argent, aucun réseau.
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
const rule = require('../src/utils/serviceCurrency667');
const { B, api, must, day } = bank;

jest.setTimeout(120000);
let hook;
beforeAll(async () => { await bank.start(); hook = require('../src/controllers/airwallexWebhookController'); }, 180000);
afterAll(bank.stop, 60000);

const HOME = { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', dateMode: 'exact', startDate: day(40), endDate: day(42) };
const deliver = async (event) => { const r = { statusCode: 200, body: null }; r.status = (c) => { r.statusCode = c; return r; }; r.json = (b) => { r.body = b; return r; }; await hook.handleAirwallexWebhook({ body: event, headers: {} }, r); return r; };
const lines = async (filter, n = 1) => { for (let i = 0; i < 40; i += 1) { const r = await B.M.PaymentAttempt0412.find(filter).lean(); if (r.length >= n) return r; await bank.wait(50); } return B.M.PaymentAttempt0412.find(filter).lean(); }; // eslint-disable-line no-await-in-loop
/** Réservation choisie, prête à payer : 60 + 12 = 72. */
async function ready(cur = 'EUR', rates = { dailyRate: 20 }) {
  const o = await bank.owner(cur); const p = await bank.provider('sitter', cur, rates);
  const app = await bank.applied(o, await bank.publish(o, HOME), p);
  must(await bank.choose(o, app), 200);
  const b = await bank.bookingOfApp(app);
  return { o, p, app, id: String(b._id), pi: b.airwallexPaymentIntentId };
}
const pay = (x) => api.post(`/bookings/${x.id}/create-payment-intent`, x.o._id, 'owner');
const confirm = (x, pi = x.pi) => api.post(`/bookings/${x.id}/confirm-payment/${pi}`, x.o._id, 'owner');
const fresh = (x) => B.M.Booking.findById(x.id).lean();

describe('1. Devise : une seule règle', () => {
  test('pays de la garde : position (table mondiale), sinon pays ; rien n\'est inventé', () => {
    const at = (lat, lng) => rule.currencyOfPlace({ lat, lng });
    expect([at(48.85, 2.35), at(32.77, -96.79), at(51.5, -0.12), at(46.2, 6.14), at(37.56, 126.97), at(35.68, 139.69)]).toEqual(['EUR', 'USD', 'GBP', 'CHF', 'KRW', 'JPY']);
    expect([at(38.72, -9.14), at(53.35, -6.26)]).toEqual(['EUR', 'EUR']); // Lisbonne et Dublin étaient en livres
    expect([at(43.65, -79.38), at(52.23, 21.01), at(-35, -30), at(0, 0)]).toEqual([null, null, null, null]); // Toronto, Varsovie, en mer
    expect(rule.currencyOfPlace({ country: 'us' })).toBe('USD');
    expect(rule.currencyOfPlace({ type: 'Point', coordinates: [-96.79, 32.77] })).toBe('USD');
  });
  test('lieu connu → sa devise, même si un compte est en euros ; tarif dans une autre devise → refus, jamais de conversion', async () => {
    const dallas = { lat: 32.77, lng: -96.79 };
    const us = { currency: 'USD', country: 'US' }; const fr = { currency: 'EUR', country: 'FR' };
    expect(await rule.decide({ place: dallas, owner: fr, provider: us })).toMatchObject({ ok: true, currency: 'USD', via: 'place' });
    expect(await rule.decide({ place: dallas, owner: us, provider: fr })).toMatchObject({ ok: false, placeCurrency: 'USD', providerCurrency: 'EUR' });
    expect(await rule.decide({ owner: fr, provider: us, side: 'provider' })).toMatchObject({ ok: true, currency: 'USD' }); // chez le gardien
    expect(await rule.decide({ owner: fr, provider: us, side: 'owner' })).toMatchObject({ ok: false }); // chez elle, à Paris
    expect(await rule.decide({ owner: { currency: 'EUR' }, provider: us, side: 'owner' })).toMatchObject({ ok: true, currency: 'USD', via: 'provider' }); // Google, rien de connu
    expect(await rule.decide({ owner: { currency: 'EUR', country: 'US' } })).toMatchObject({ currency: 'USD' });
  });
  test('garde à Dallas demandée par une Française (compte en euros) : le gardien de Dallas postule, choisi et débité en dollars', async () => {
    const o = await bank.owner('USD', { country: 'FR', countryCode: '+33', location: bank.geo(bank.PLACES.EUR), city: 'Paris' });
    const p = await bank.provider('sitter', 'USD', { dailyRate: 80 });
    const app = await bank.applied(o, await bank.publish(o, HOME), p);
    expect((await bank.freshApp(app)).pricing).toMatchObject({ currency: 'USD', totalPrice: 288 });
    const r = must(await bank.choose(o, app), 200);
    expect([r.payment.amount, r.payment.currency]).toEqual([28800, 'USD']);
  });
  test('gardien de Paris (tarif en euros) sur une garde à Dallas : refus clair, rien d\'écrit', async () => {
    const o = await bank.owner('USD'); const p = await bank.provider('sitter', 'EUR', { dailyRate: 20, location: undefined, city: '' });
    const post = await bank.publish(o, HOME);
    const r = await bank.apply(o, post, p);
    expect([r.status, r.body.code, r.body.ownerCurrency, r.body.providerCurrency]).toEqual([403, 'CURRENCY_MISMATCH', 'USD', 'EUR']);
    expect(await B.M.Application.countDocuments({ postId: post })).toBe(0);
  });
  test('réservation directe : propriétaire Google sans pays ni position → devise du gardien (avant : refusée)', async () => {
    const o = await bank.owner('USD', { location: undefined, city: '' });
    const p = await bank.provider('sitter', 'USD', { dailyRate: 80 });
    const r = must(await api.post(`/bookings?sitterId=${p._id}`, o._id, 'owner', { petIds: [String(o.pet)], serviceType: 'house_sitting', houseSittingVenue: 'owners_home', description: 'x', serviceDate: day(40), startDate: day(40), endDate: day(42), timeSlot: '10:00' }), 201);
    expect(r.pricing).toMatchObject({ currency: 'USD', totalPrice: 192 });
  });
  test('candidature DÉJÀ en attente chiffrée en euros (règle d\'avant) : jamais re-chiffrée, toujours acceptable', async () => {
    const o = await bank.owner('USD', { currency: 'EUR', country: 'FR' });
    const p = await bank.provider('sitter', 'EUR', { dailyRate: 20 });
    const post = await B.M.Post.create({ ownerId: o._id, postType: 'request', body: 'Ancienne.', ...HOME, startDate: new Date(day(40)), endDate: new Date(day(42)), location: { lat: 32.77, lng: -96.79, city: 'Dallas' }, petIds: [o.pet] });
    const a = await B.M.Application.create({ postId: post._id, ownerId: o._id, sitterId: p._id, petIds: [o.pet], status: 'pending', serviceType: 'house_sitting', timeSlot: 'flexible', serviceDate: new Date(day(40)), startDate: new Date(day(40)), endDate: new Date(day(42)), pricing: { basePrice: 60, totalPrice: 72, commission: 12, netPayout: 60, commissionRate: 0.2, appliedRate: 20, quantity: 3, unit: 'day', pricingTier: 'daily', indicative: false, currency: 'EUR' } });
    const r = must(await bank.choose(o, String(a._id)), 200);
    expect([r.payment.amount, r.payment.currency]).toEqual([7200, 'EUR']);
  });
  test('devise rangée PAR TARIF (« EUR » par défaut des modèles) : suit toujours celle du profil, à la lecture', async () => {
    const s = await B.M.Sitter.findById((await bank.provider('sitter', 'USD', { dailyRate: 80, servicePricing: { homeVisit: { basePrice: 25, currency: 'EUR' } } }))._id);
    const w = await B.M.Walker.findById((await bank.provider('walker', 'USD', { walkRates: [{ durationMinutes: 30, basePrice: 22, currency: 'EUR', enabled: true }] }))._id);
    const { sanitizeUser } = require('../src/utils/sanitize');
    expect(sanitizeUser(s)).toMatchObject({ currency: 'USD', servicePricing: { homeVisit: { basePrice: 25, currency: 'USD' }, longStay: { currency: 'USD' } } });
    expect(sanitizeUser(w)).toMatchObject({ currency: 'USD', walkRates: [{ basePrice: 22, currency: 'USD', durationMinutes: 30 }] });
    const mine = must(await api.get('/walkers/me/rates', w._id, 'walker'), 200);
    expect([mine.currency, mine.walkRates[0].currency]).toEqual(['USD', 'USD']);
    const grid = must(await api.get('/sitters/me/pricing', s._id, 'sitter').then((r) => (r.status === 404 ? api.get('/sitters/pricing', s._id, 'sitter') : r)), 200);
    expect(grid.servicePricing.homeVisit.currency).toBe('USD');
    const { toPublicProvider } = require('../src/utils/publicProvider607');
    expect(JSON.stringify(toPublicProvider(w.toObject(), 'walker'))).not.toContain('EUR');
    // rien n'a été écrit
    expect((await B.M.Walker.findById(w._id).lean()).walkRates[0].currency).toBe('EUR');
    expect((await B.M.Sitter.findById(s._id).lean()).servicePricing.homeVisit.currency).toBe('EUR');
  });
  test('gardien américain resté en EUR par défaut : son profil et la carte montrent la devise du paiement (USD)', async () => {
    const s = await B.M.Sitter.findById((await bank.provider('sitter', 'USD', { currency: 'EUR', country: '', dailyRate: 80 }))._id);
    const { sanitizeUser } = require('../src/utils/sanitize');
    expect(sanitizeUser(s).currency).toBe('USD');
    const { socialSignupCurrency } = require('../src/utils/countryCurrency');
    expect(socialSignupCurrency({ location: { lat: 32.77, lng: -96.79 } }, 'EUR')).toBe('USD'); // inscription Google sans pays
    expect(socialSignupCurrency({}, 'EUR')).toBe('EUR');
  });
  test('budget : compte Google à Dallas → dollars, prix fixé respecté ; vrai compte en euros → montant gardé, indicatif', () => {
    const { resolveBudget667 } = require('../src/utils/postBudget587');
    const place = { lat: 32.77, lng: -96.79 };
    expect(resolveBudget667({ budget: 50, budgetCurrency: 'EUR' }, { owner: { currency: 'EUR', country: 'US' }, place })).toEqual({ fields: { budget: 50, budgetCurrency: 'USD' }, fixable: true });
    expect(resolveBudget667({ budget: 50, budgetCurrency: 'EUR' }, { owner: { currency: 'EUR', country: 'FR' }, place })).toEqual({ fields: { budget: 50, budgetCurrency: 'EUR' }, fixable: false });
    expect(resolveBudget667({ budget: 50 }, { owner: { currency: 'EUR' }, place })).toEqual({ fields: { budget: 50, budgetCurrency: 'USD' }, fixable: true });
    expect(resolveBudget667({ budget: 50 }, { owner: { currency: 'EUR', country: 'FR' }, place: { lat: 48.85, lng: 2.35 } })).toEqual({ fields: { budget: 50, budgetCurrency: 'EUR' }, fixable: true });
  });
});

describe('2. Vérification d\'identité : le montant réellement encaissé', () => {
  const KEYS = ['PERSONA_API_KEY', 'PERSONA_TEMPLATE_ID'];
  beforeAll(() => KEYS.forEach((k) => { process.env[k] = 'test'; }));
  afterAll(() => KEYS.forEach((k) => { delete process.env[k]; }));
  const start = (p) => api.post('/kyc/initiate-payment', p._id, p.role);
  const doc = (p) => (p.role === 'walker' ? B.M.Walker : B.M.Sitter).findById(p._id).lean();
  const adminRow = async (p) => must(await api.get('/admin/payments?limit=1000', 'admin'), 200).payments.find((x) => x._id === `kyc_${p._id}`);

  test('Dallas, app 666 : 3 € demandés, la banque débite 3,20 $ → profil, admin, boutique et e-mail interne disent 3,20 USD', async () => {
    const p = await bank.provider('sitter', 'USD', { dailyRate: 80 });
    const r = must(await api.as('23.1.665+666', 'post', '/kyc/initiate-payment', p._id, p.role), 201);
    expect([r.amount, r.currency]).toEqual([3, 'EUR']); // l'app 666 écrit « 3 € » en dur
    expect([AWX.intents[r.paymentIntent.id].amount, AWX.intents[r.paymentIntent.id].currency]).toEqual([3, 'EUR']);
    MAILS.length = 0;
    expect((await deliver({ id: 'evt_kyc_1', name: 'payment_intent.succeeded', data: { id: r.paymentIntent.id, amount: 3.2, currency: 'USD', metadata: AWX.intents[r.paymentIntent.id].metadata } })).statusCode).toBe(200);
    expect(await doc(p)).toMatchObject({ kycStatus: 'pending_verification', kycPaidAmount: 3.2, kycPaidCurrency: 'USD' });
    await require('../src/services/paymentAlert0410').flushPaymentAlerts();
    expect(MAILS.filter((m) => /💰/.test(m.subject))).toHaveLength(1);
    expect(MAILS.find((m) => /💰/.test(m.subject)).subject).toContain('3,20 $US');
    expect(await adminRow(p)).toMatchObject({ totalPrice: 3.2, commission: 3.2, currency: 'USD', estimated: false });
    const sum = must(await api.get('/admin/payments?limit=1', 'admin'), 200).summary;
    expect(sum.kycByCurrency.USD).toEqual({ count: 1, total: 3.2 });
    expect(sum.kycTotal).toBe(0); // aucun euro encaissé : 3,20 $ ne s'additionnent pas à des euros
    const shop = must(await api.get('/admin/boosts?limit=1000', 'admin'), 200).purchases.find((x) => x.product === 'kyc' && String(x.userId) === String(p._id));
    expect([shop.amount, shop.currency, shop.estimated]).toEqual([3.2, 'USD', false]);
    const people = must(await api.get('/admin/kyc-people', 'admin'), 200);
    expect(people.people.find((x) => x.id === String(p._id))).toMatchObject({ paidAmount: 3.2, paidCurrency: 'USD', paidAmountSource: 'paid' });
    expect(people.summary.revenue.allTime).toMatchObject({ total: 0, byCurrency: { USD: 3.2 } });
  });
  test('Paris : 3 € payés par l\'app (confirm) → 3 EUR partout', async () => {
    const p = await bank.provider('walker', 'EUR', {});
    const r = must(await start(p), 201);
    AWX.intents[r.paymentIntent.id].status = 'SUCCEEDED';
    must(await api.post('/kyc/confirm-payment', p._id, 'walker'), 200);
    expect(await doc(p)).toMatchObject({ kycPaidAmount: 3, kycPaidCurrency: 'EUR' });
    expect(await adminRow(p)).toMatchObject({ totalPrice: 3, currency: 'EUR', estimated: false, paymentProvider: 'airwallex' });
  });
  test('paiement d\'avant le 17/12 : relu chez Airwallex (lecture seule) ; illisible → 3 EUR marqué « estimé »', async () => {
    const k = require('../src/utils/kycAmount667'); k._resetForTest();
    const docs = [{ kycPaidAt: new Date(), kycPaymentIntentId: 'int_old_us' }, { kycPaidAt: new Date(), kycPaymentIntentId: 'int_old_ko' }, { kycPaidAt: new Date(), kycPaymentIntentId: 'wallet_1' }];
    await k.preload(docs, { retrieve: async (id) => { if (id === 'int_old_ko') throw new Error('réseau'); return { id, status: 'SUCCEEDED', amount: 3.2, currency: 'USD' }; } });
    expect(docs.map(k.paidOf)).toEqual([{ amount: 3.2, currency: 'USD', source: 'paid' }, { amount: 3, currency: 'EUR', source: 'price' }, { amount: 3, currency: 'EUR', source: 'paid' }]);
    expect(k.totals(docs)).toEqual({ count: 3, eur: 6, byCurrency: { USD: { count: 1, total: 3.2 }, EUR: { count: 2, total: 6 } } });
  });
  test('double appui : la même page de paiement ; déjà payé (webhook en retard) : aucun 2e paiement, la vérification s\'ouvre', async () => {
    const p = await bank.provider('sitter', 'EUR', { dailyRate: 20 });
    const a = must(await start(p), 201); const b = must(await start(p), 201);
    expect(b.paymentIntent.id).toBe(a.paymentIntent.id);
    AWX.intents[a.paymentIntent.id].status = 'PENDING';
    expect((await start(p)).body.code).toBe('PAYMENT_PROCESSING');
    AWX.intents[a.paymentIntent.id].status = 'SUCCEEDED';
    const n = AWX.created.length;
    const r = await start(p);
    expect([r.status, r.body.kycStatus]).toEqual([400, 'pending_verification']);
    expect(AWX.created.length).toBe(n);
    expect(await doc(p)).toMatchObject({ kycStatus: 'pending_verification', kycPaidAmount: 3 });
  });
  test('paiement sans compte (supprimé) : 3 € au livre, plus 0,03 € ; 3,20 $ notés, jamais comptés comme des euros', async () => {
    const { onKycPaymentSucceeded } = require('../src/controllers/kycController');
    const Adj = require('../src/models/AccountingAdjustment');
    const md = { userId: '6b0000000000000000000001', role: 'sitter' };
    await onKycPaymentSucceeded({ id: 'int_orph_eur', amount: 3, currency: 'EUR', metadata: md });
    await onKycPaymentSucceeded({ id: 'int_orph_usd', amount: 3.2, currency: 'USD', metadata: md });
    expect((await Adj.findOne({ ref: 'int_orph_eur' }).lean()).amount).toBe(3);
    const usd = await Adj.findOne({ ref: 'int_orph_usd' }).lean();
    expect(usd.amount).toBe(0); expect(usd.note).toContain('3.2 USD');
  });
});

describe('3. Versement : 48 h après le « rendu », dans tous les cas', () => {
  const H48 = 48 * 3600000;
  const inProgress = async () => {
    const x = await ready();
    await B.M.Booking.updateOne({ _id: x.id }, { $set: { status: 'paid', paymentStatus: 'paid', paidAt: new Date(), confirmationStatus: 'in_progress', payoutStatus: 'scheduled', serviceStartedAt: new Date() } });
    return x;
  };
  test.each([['sans photo ni position', {}], ['avec position GPS (avant : 2 h)', { lat: 48.85, lng: 2.35 }]])('%s', async (name, body) => {
    const x = await inProgress();
    const t0 = Date.now();
    const r = must(await api.post(`/bookings/${x.id}/service/complete`, x.p._id, 'sitter', body), 200);
    const at = new Date(r.autoReleaseAt).getTime();
    expect(at).toBeGreaterThanOrEqual(t0 + H48 - 5000); expect(at).toBeLessThanOrEqual(Date.now() + H48);
    expect(new Date((await fresh(x)).scheduledPayoutAt).getTime()).toBe(at);
    let n = null;
    for (let i = 0; i < 40 && !n; i += 1) { n = await B.M.Notification.findOne({ recipientId: x.o._id, type: 'handover_returned' }).lean(); await bank.wait(50); } // eslint-disable-line no-await-in-loop
    expect(n.body).toContain('48 h');
  });
  test('échéance DÉJÀ posée : un 2e appui ne la recalcule pas', async () => {
    const x = await inProgress();
    const old = new Date(Date.now() + 2 * 3600000);
    await B.M.Booking.updateOne({ _id: x.id }, { $set: { confirmationStatus: 'awaiting_confirmation', 'handover.returnProviderAt': new Date(), autoReleaseAt: old, scheduledPayoutAt: old } });
    const r = must(await api.post(`/bookings/${x.id}/service/complete`, x.p._id, 'sitter', { lat: 1, lng: 1 }), 200);
    expect([r.alreadyCompleted, new Date(r.autoReleaseAt).getTime()]).toEqual([true, old.getTime()]);
  });
  test('textes : 48 h dans les 9 langues, plus de « photo ou position comme preuve », plus de 2 h', () => {
    for (const l of ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
      const d = require(`../src/locales/${l}/notifications.json`);
      for (const f of ['body', 'emailBody']) { expect(d.handover_return_auto[f]).toMatch(/48/); expect(d.handover_returned[f]).toContain('{{autoConfirmHours}}'); }
      expect(d.handover_return_auto.emailBody).not.toMatch(/photo|foto|Foto|사진|写真|zdjęci/);
    }
  });
});

describe('4. Paiement : jamais deux débits, jamais « payée » sans paiement', () => {
  test('retour arrière puis « Payer » : la même intention ; carte refusée : toujours à payer, la même page', async () => {
    const x = await ready(); const n = AWX.created.length;
    expect(must(await pay(x), 200).paymentIntentId).toBe(x.pi);
    const c = await confirm(x); // la personne revient sans avoir payé
    expect(c.status).toBe(400);
    expect((await fresh(x)).paymentStatus).toBe('pending');
    AWX.intents[x.pi].latest_payment_attempt = { id: 'att_refus_a', status: 'FAILED', failure_code: 'insufficient_funds', amount: 72, currency: 'EUR' };
    expect(must(await pay(x), 200).paymentIntentId).toBe(x.pi);
    expect(AWX.created.length).toBe(n);
    expect((await lines({ attemptId: 'att_refus_a' }))[0]).toMatchObject({ code: 'CARD_REFUSED:INSUFFICIENT_FUNDS', amount: 72, currency: 'EUR', paymentIntentId: x.pi });
  });
  test('paiement EN COURS à la banque : 409, aucune 2e intention (avant : une nouvelle page, donc deux débits possibles)', async () => {
    const x = await ready(); const n = AWX.created.length;
    for (const st of ['PENDING', 'PENDING_REVIEW', 'REQUIRES_CAPTURE']) {
      AWX.intents[x.pi].status = st;
      const r = await pay(x); // eslint-disable-line no-await-in-loop
      expect([r.status, r.body.code]).toEqual([409, 'PAYMENT_PROCESSING']);
    }
    expect(AWX.created.length).toBe(n);
    expect((await fresh(x)).airwallexPaymentIntentId).toBe(x.pi);
  });
  test('Airwallex ne répond pas : 503 clair, aucune 2e intention ; intention inconnue : une nouvelle', async () => {
    const x = await ready(); const n = AWX.created.length;
    AWX.reject[x.pi] = 'fetch failed';
    const r = await pay(x);
    expect([r.status, r.body.code]).toEqual([503, 'PAYMENT_STATUS_UNKNOWN']);
    expect((await fresh(x)).airwallexPaymentIntentId).toBe(x.pi);
    expect(AWX.created.length).toBe(n);
    delete AWX.reject[x.pi]; delete AWX.intents[x.pi]; // inconnue d'Airwallex (404)
    expect(must(await pay(x), 200).amount).toBe(7200);
    expect(AWX.created.length).toBe(n + 1);
  });
  test('carte débitée puis « Annuler » : l\'intention n\'est PAS détachée, rien n\'est débité une 2e fois', async () => {
    const x = await ready(); const n = AWX.created.length;
    AWX.intents[x.pi].status = 'SUCCEEDED';
    const r = await api.post(`/bookings/${x.id}/cancel-payment-intent`, x.o._id, 'owner');
    expect([r.status, r.body.code, r.body.paymentIntentId]).toEqual([409, 'PAYMENT_ALREADY_SUCCEEDED', x.pi]);
    expect((await fresh(x)).airwallexPaymentIntentId).toBe(x.pi);
    const p2 = await pay(x);
    expect([p2.status, p2.body.code]).toEqual([400, 'PAYMENT_ALREADY_SUCCEEDED']);
    expect(AWX.created.length).toBe(n);
    must(await confirm(x), 200);
    expect((await fresh(x)).paymentStatus).toBe('paid');
  });
  test('annuler la RÉSERVATION alors que la carte vient d\'être débitée : refusé ; sinon l\'intention ouverte est fermée', async () => {
    const x = await ready();
    AWX.intents[x.pi].status = 'SUCCEEDED';
    const del = (y) => require('supertest')(B.app).delete(`/api/v1/bookings/${y.id}/cancel?sitterId=${y.p._id}`).set(bank.hdr(y.o._id, 'owner'));
    const r = await del(x);
    expect([r.status, r.body.code]).toEqual([409, 'PAYMENT_ALREADY_SUCCEEDED']);
    expect((await fresh(x)).status).toBe('agreed');
    const y = await ready();
    expect((await del(y)).status).toBe(200);
    expect(AWX.intents[y.pi].status).toBe('CANCELLED');
  });
  test('app fermée pendant le paiement, webhook absent : le rattrapage marque payée, une seule fois ; jamais sans paiement', async () => {
    const sweep = require('../src/services/paymentSweep667');
    const paidX = await ready(); const open = await ready(); const other = await ready();
    AWX.intents[paidX.pi].status = 'SUCCEEDED';
    AWX.intents[other.pi].status = 'SUCCEEDED'; AWX.intents[other.pi].metadata = { bookingId: '6b0000000000000000000009' }; // le paiement d'autre chose
    AWX.intents[open.pi].latest_payment_attempt = { id: 'att_sweep', status: 'FAILED', failure_code: 'card_declined' };
    const only = { _id: { $in: [paidX.id, open.id, other.id] } };
    await B.M.Booking.collection.updateMany({ _id: { $nin: (await B.M.Booking.find(only).lean()).map((b) => b._id) } }, { $set: { updatedAt: new Date(0) } });
    await B.M.Booking.collection.updateMany({ _id: { $in: (await B.M.Booking.find(only).lean()).map((b) => b._id) } }, { $set: { updatedAt: new Date(Date.now() - 10 * 60000) } });
    const r = await sweep.run();
    expect(r.paid).toEqual([paidX.id]);
    expect(await fresh(paidX)).toMatchObject({ status: 'paid', paymentStatus: 'paid', confirmationStatus: 'awaiting_start' });
    expect((await fresh(open)).paymentStatus).toBe('pending');
    expect((await fresh(other)).paymentStatus).toBe('pending');
    expect(await lines({ attemptId: 'att_sweep' })).toHaveLength(1);
    expect((await sweep.run()).paid).toEqual([]);
    expect(await B.M.WalletTransaction.countDocuments({ bookingId: paidX.id })).toBe(1);
  });
  test('1er essai refusé, 2e accepté sur la même page : le refus apparaît dans l\'admin, une seule ligne, quel que soit le chemin', async () => {
    const x = await ready('USD', { dailyRate: 80 });
    const refused = { id: 'att_refus_1', payment_intent_id: x.pi, status: 'FAILED', failure_code: 'authorization_failed', failure: { message: 'Do not honor' }, amount: 288, currency: 'USD', created_at: '2026-12-16T21:00:00+00:00' };
    // a) l'intention redevient « à payer » (événement réel d'Airwallex pour une carte refusée)
    const e1 = { id: 'evt_refus_1', name: 'payment_intent.requires_payment_method', data: { id: x.pi, amount: 288, currency: 'USD', metadata: AWX.intents[x.pi].metadata, latest_payment_attempt: refused } };
    expect((await deliver(e1)).statusCode).toBe(200);
    // b) l'événement de l'essai lui-même, et la création de l'intention (sans essai : ignorée)
    await deliver({ id: 'evt_refus_2', name: 'payment_attempt.authorization_failed', data: refused });
    await deliver({ id: 'evt_refus_3', name: 'payment_intent.requires_payment_method', data: { id: x.pi, amount: 288, currency: 'USD', metadata: {} } });
    // c) puis la carte passe ; la liste des essais est relue
    AWX.attempts[x.pi] = [refused, { id: 'att_ok', status: 'CAPTURE_REQUESTED', amount: 288, currency: 'USD' }];
    AWX.intents[x.pi].status = 'SUCCEEDED';
    must(await confirm(x), 200);
    await bank.wait(200);
    const all = await B.M.PaymentAttempt0412.find({ bookingId: x.id }).lean();
    expect(all).toHaveLength(1);
    const adm = must(await api.get('/admin/payment-attempts-0412?days=30', 'admin'), 200);
    expect(adm.rows.find((r) => r.attemptId === 'att_refus_1')).toMatchObject({ code: 'CARD_REFUSED:AUTHORIZATION_FAILED', bookingId: x.id, ownerId: String(x.o._id), amount: 288, currency: 'USD' });
  });
  test('aucun événement reçu : le 1er refus est retrouvé au paiement réussi', async () => {
    const x = await ready();
    AWX.attempts[x.pi] = [{ id: 'att_seul', status: 'FAILED', failure_code: 'fraud_rejected', amount: 72, currency: 'EUR' }];
    AWX.intents[x.pi].status = 'SUCCEEDED';
    must(await confirm(x), 200);
    expect((await lines({ attemptId: 'att_seul' }))[0]).toMatchObject({ code: 'CARD_REFUSED:FRAUD_REJECTED', step: 'confirm' });
  });
});

describe('5. Portefeuille : une seule devise, jamais ré-étiquetée', () => {
  const wallet = require('../src/services/walletService');
  const bal = async (p) => { const d = await B.M.Sitter.findById(p._id).lean(); return [d.walletBalance, d.walletCurrency]; };
  test('3 € pris sur un solde de 160 $ : refusé (avant : il restait « 157 € », retirés en euros)', async () => {
    const p = await bank.provider('sitter', 'USD', { dailyRate: 80, walletBalance: 160, walletCurrency: 'USD' });
    await expect(wallet.payFromWallet({ userId: String(p._id), userRole: 'sitter', amount: 3, currency: 'EUR', reference: 'kyc' })).rejects.toMatchObject({ code: 'INSUFFICIENT_BALANCE' });
    expect(await bal(p)).toEqual([160, 'USD']);
    await wallet.payFromWallet({ userId: String(p._id), userRole: 'sitter', amount: 10, currency: 'USD', reference: 'x' });
    expect(await bal(p)).toEqual([150, 'USD']);
  });
  test('un versement en dollars n\'est pas mélangé à un solde en euros : il attend, puis part quand le solde est retiré', async () => {
    const x = await ready('USD', { dailyRate: 80, walletBalance: 50, walletCurrency: 'EUR' });
    AWX.intents[x.pi].status = 'SUCCEEDED';
    must(await confirm(x), 200);
    expect(await bal(x.p)).toEqual([50, 'EUR']); // la ligne d'historique ne change plus la devise du solde
    const ago = new Date(Date.now() - 3 * 3600000).toISOString(); const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
    await B.M.Booking.updateOne({ _id: x.id }, { $set: { date: ago, startDate: ago, serviceDay: today, endDay: today, confirmationStatus: 'awaiting_confirmation', 'handover.returnProviderAt': new Date() } });
    must(await api.post(`/bookings/${x.id}/service/confirm`, x.o._id, 'owner'), 200);
    expect(await fresh(x)).toMatchObject({ payoutStatus: 'held' });
    expect((await fresh(x)).payoutError).toContain('WALLET_CURRENCY_MISMATCH');
    expect(await bal(x.p)).toEqual([50, 'EUR']);
    const { processHeldPayouts } = require('../src/controllers/bookingController');
    await processHeldPayouts();
    expect((await fresh(x)).payoutStatus).toBe('held'); // toujours 50 € dessus
    await B.M.Sitter.updateOne({ _id: x.p._id }, { $set: { walletBalance: 0 } });
    await processHeldPayouts();
    expect((await fresh(x)).payoutStatus).toBe('completed');
    expect(await bal(x.p)).toEqual([240, 'USD']);
  });
});
