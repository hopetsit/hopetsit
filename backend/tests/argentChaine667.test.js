// 667 (17/12/2026, ordre de Daniel : « le prix affiché avant de payer = le montant débité = celui des e-mails = celui de l'admin
// = la base du versement, même montant et même devise, pour les 3 rôles ; un seul écart bloque la publication »).
// UNE chaîne complète par ligne : estimation → candidature (3 vues) → réservation → accord → paiement → e-mail interne →
// portefeuille → facture → admin → rendu → versement. Gardien ET promeneur, demande ET réservation directe, EUR / USD /
// won / yen, Top 15 %. Vraie application, vraie base en mémoire ; Airwallex et e-mails simulés (aucun argent, aucun réseau).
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
const { AWX, MAILS } = require('./helpers667/simulations');
const bank = require('./helpers667/banc');
const { B, api, must, day } = bank;

jest.setTimeout(120000);
const ROWS = [];
beforeAll(bank.start, 180000);
afterAll(async () => {
  if (process.env.ARGENT667_OUT) fs.writeFileSync(process.env.ARGENT667_OUT, JSON.stringify(ROWS, null, 1));
  await bank.stop();
}, 60000);

const walk = (p) => [{ durationMinutes: 30, basePrice: p, currency: 'EUR' /* valeur par défaut du modèle */, enabled: true }];
// attendu : net = tarif × quantité ; frais = arrondi(net × taux) ; total = net + frais. Won et yen : à l'unité.
const CASES = [
  { id: 'gardien · demande · 3 jours', role: 'sitter', via: 'demande', cur: 'EUR', rates: { dailyRate: 20 }, post: { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', dateMode: 'exact', startDate: day(40), endDate: day(42) }, want: [60, 12, 72] },
  { id: 'gardien · demande · 3 jours', role: 'sitter', via: 'demande', cur: 'USD', rates: { dailyRate: 80 }, post: { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', dateMode: 'exact', startDate: day(40), endDate: day(42) }, want: [240, 48, 288] },
  { id: 'gardien Top (15 %) · demande · 3 jours', role: 'sitter', via: 'demande', cur: 'EUR', rates: { dailyRate: 8.5, isTopSitter: true }, post: { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', dateMode: 'exact', startDate: day(40), endDate: day(42) }, want: [25.5, 3.83, 29.33] },
  { id: 'gardien · demande · 3 jours', role: 'sitter', via: 'demande', cur: 'KRW', rates: { dailyRate: 33333 }, post: { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', dateMode: 'exact', startDate: day(40), endDate: day(42) }, want: [99999, 20000, 119999] },
  { id: 'gardien · demande · 3 jours', role: 'sitter', via: 'demande', cur: 'JPY', rates: { dailyRate: 1499 }, post: { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', dateMode: 'exact', startDate: day(40), endDate: day(42) }, want: [4497, 899, 5396] },
  { id: 'promeneur · demande · balade 30 min', role: 'walker', via: 'demande', cur: 'EUR', rates: { walkRates: walk(12) }, post: { serviceTypes: ['dog_walking'], serviceLocation: 'pickup', walkDurationMinutes: 30, dateMode: 'exact', startDate: day(40), endDate: day(40) }, want: [12, 2.4, 14.4] },
  { id: 'promeneur · demande · balade 30 min', role: 'walker', via: 'demande', cur: 'USD', rates: { walkRates: walk(22) }, post: { serviceTypes: ['dog_walking'], serviceLocation: 'pickup', walkDurationMinutes: 30, dateMode: 'exact', startDate: day(40), endDate: day(40) }, want: [22, 4.4, 26.4] },
  { id: 'gardien · réservation directe · 2 jours (cas Craig et Alex)', role: 'sitter', via: 'directe', cur: 'USD', rates: { dailyRate: 80 }, body: { serviceType: 'house_sitting', houseSittingVenue: 'owners_home', startDate: `${bank.dayStr(40)}T16:00:00.000Z`, endDate: `${bank.dayStr(42)}T16:00:00.000Z` }, want: [160, 32, 192] },
  { id: 'gardien · réservation directe · 2 jours', role: 'sitter', via: 'directe', cur: 'EUR', rates: { dailyRate: 20 }, body: { serviceType: 'house_sitting', houseSittingVenue: 'owners_home', startDate: `${bank.dayStr(40)}T09:00:00.000Z`, endDate: `${bank.dayStr(42)}T09:00:00.000Z` }, want: [40, 8, 48] },
  { id: 'promeneur · réservation directe · balade 30 min', role: 'walker', via: 'directe', cur: 'USD', rates: { walkRates: walk(22) }, body: { serviceType: 'dog_walking', duration: 30, startDate: `${bank.dayStr(40)}T16:00:00.000Z`, endDate: `${bank.dayStr(40)}T16:30:00.000Z` }, want: [22, 4.4, 26.4] },
  { id: 'promeneur · réservation directe · balade 30 min', role: 'walker', via: 'directe', cur: 'EUR', rates: { walkRates: walk(12) }, body: { serviceType: 'dog_walking', duration: 30, startDate: `${bank.dayStr(40)}T09:00:00.000Z`, endDate: `${bank.dayStr(40)}T09:30:00.000Z` }, want: [12, 2.4, 14.4] },
];

const listOf = (b) => b.bookings || b.data || b;

test.each(CASES.map((c) => [`${c.id} · ${c.cur}`, c]))('%s : le même montant partout', async (name, c) => {
  const [net, fee, total] = c.want;
  const { cur } = c;
  const seen = {};
  const note = (where, amount, currency, want) => { seen[where] = `${amount} ${currency}`; expect({ where, amount, currency }).toEqual({ where, amount: want, currency: cur }); };

  const o = await bank.owner(cur); // compte Google : EUR par défaut, ni pays ni téléphone
  const p = await bank.provider(c.role, cur, c.rates);
  let bookingId;
  if (c.via === 'demande') {
    const postId = await bank.publish(o, c.post);
    // 1. Avant de postuler : estimation vue par le prestataire et par le propriétaire.
    const est = must(await api.post('/pricing/estimate', p._id, c.role, { postId }), 200);
    note('estimation (propriétaire)', est.ownerTotal, est.currency, total);
    note('estimation (prestataire touche)', est.unitTotal, est.currency, net);
    const appId = await bank.applied(o, postId, p, c.role === 'walker' ? { duration: 30 } : {});
    // 2. Carte du candidat, des deux côtés.
    const ro = await bank.rowOf(o._id, 'owner', appId);
    note('carte du candidat (propriétaire)', ro.pricing.totalPrice, ro.pricing.currency, total);
    const rp = await bank.rowOf(p._id, c.role, appId);
    note('ma candidature (prestataire touche)', rp.pricing.netPayout, rp.pricing.currency, net);
    // 3. Choisir : la réponse porte déjà le montant à payer.
    const ch = must(await bank.choose(o, appId), 200);
    expect(ch.payment.error).toBeUndefined();
    note('choisir → à payer', ch.payment.amount / 100, ch.payment.currency, total);
    bookingId = String((await bank.freshApp(appId)).bookingId);
  } else {
    const q = c.role === 'walker' ? `walkerId=${p._id}` : `sitterId=${p._id}`;
    const r = must(await api.post(`/bookings?${q}`, o._id, 'owner', { petIds: [String(o.pet)], description: 'Directe.', serviceDate: c.body.startDate, timeSlot: '10:00', ...c.body }), 201);
    note('réservation directe → prix annoncé', r.pricing.totalPrice, r.pricing.currency, total);
    bookingId = String(r.booking.id || r.booking._id);
    must(await api.post(`/bookings/${bookingId}/respond`, p._id, c.role, { action: 'accept' }).then((x) => (x.status === 404 ? B.M.Booking.updateOne({ _id: bookingId }, { $set: { status: 'accepted' } }).then(() => ({ status: 200, body: {} })) : x)), 200);
  }

  // 4. Réservation : base, vues des deux personnes, résumé avant paiement, accord.
  const bk = await B.M.Booking.findById(bookingId).lean();
  expect(bk.pricing).toMatchObject({ totalPrice: total, commission: fee, netPayout: net, currency: cur });
  const mineO = listOf(must(await api.get('/bookings/my', o._id, 'owner'), 200)).find((b) => String(b.id || b._id) === bookingId);
  note('réservation (propriétaire)', mineO.pricing.totalPrice, mineO.pricing.currency, total);
  const mineP = listOf(must(await api.get('/bookings/my', p._id, c.role), 200)).find((b) => String(b.id || b._id) === bookingId);
  note('réservation (prestataire touche)', mineP.pricing.netPayout, mineP.pricing.currency, net);
  const sum = must(await api.get(`/bookings/${bookingId}/price-summary`, o._id, 'owner'), 200);
  const s0 = sum.summary || sum.priceSummary || sum;
  note('récapitulatif avant de payer', s0.total, s0.currency, total);
  expect([s0.agreed, s0.commission, s0.netPayout, s0.consistent]).toEqual([net, fee, net, true]);

  // 5. Paiement : ce que l'app reçoit, ce qu'Airwallex débite.
  const pay = must(await api.post(`/bookings/${bookingId}/create-payment-intent`, o._id, 'owner'), 200);
  note('bouton Payer', pay.amount / 100, pay.currency, total);
  expect([pay.commissionAmount / 100, pay.netSitterAmount / 100]).toEqual([fee, net]);
  const pi = AWX.intents[pay.paymentIntentId];
  note('débité (Airwallex)', pi.amount, pi.currency, total);
  MAILS.length = 0;
  pi.status = 'SUCCEEDED';
  const conf = must(await api.post(`/bookings/${bookingId}/confirm-payment/${pi.id}`, o._id, 'owner'), 200);
  expect(conf.success).toBe(true);
  await require('../src/services/paymentAlert0410').flushPaymentAlerts();

  // 6. E-mail interne « Paiement reçu » : montant, frais, part du prestataire.
  const { money } = require('../src/services/paymentAlert0410');
  const alert = MAILS.find((m) => /💰 Paiement reçu/.test(m.subject));
  expect(alert).toBeTruthy();
  expect(alert.subject).toContain(money(total, cur));
  expect(alert.text).toContain(`Montant payé : ${money(total, cur)}`);
  expect(alert.text).toContain(`Commission HoPetSit : ${money(fee, cur)}`);
  expect(alert.text).toContain(`Pour le prestataire : ${money(net, cur)}`);
  seen['e-mail « Paiement reçu »'] = money(total, cur);

  // 7. Portefeuille (argent bloqué), facture, historique des paiements.
  const w1 = must(await api.get('/wallet', p._id, c.role), 200);
  note('portefeuille : bloqué', w1.pendingEscrowTotal, w1.currency, net);
  expect(w1.balance).toBe(0);
  for (let i = 0; i < 20 && !(await B.M.Invoice.findOne({ bookingId }).lean()); i += 1) await bank.wait(100); // eslint-disable-line no-await-in-loop
  const inv = await B.M.Invoice.findOne({ bookingId }).lean();
  note('facture', inv.grossAmount, inv.currency, total);
  expect([inv.commission, inv.netPayout]).toEqual([fee, net]);
  if (cur === 'KRW' || cur === 'JPY') { // page de la facture et e-mail d'annulation : pas de « 119999.00 KRW »
    let html = '';
    const res = { status: () => res, json: (b) => { html = JSON.stringify(b); return res; }, send: (b) => { html = String(b); return res; }, end: (b) => { html = String(b || html); return res; }, set: () => res, setHeader: () => res, type: () => res };
    await require('../src/controllers/invoiceController').renderInvoiceHtml({ params: { id: String(inv._id) }, query: { lang: 'fr' }, headers: {}, user: { id: String(o._id), role: 'owner' } }, res);
    expect(html).toContain(`${total} ${cur}`);
    expect(html).not.toMatch(/\d\.00 (KRW|JPY)/);
    expect(require('../src/services/cancelNotify0412').formatAmount(total, cur)).toBe(`${total} ${cur}`);
  }
  const ho = must(await api.get('/owner/payments/history', o._id, 'owner'), 200).history[0];
  note('Mes paiements (propriétaire)', ho.amount, ho.currency, total);
  const hp = must(await api.get('/owner/payments/history', p._id, c.role), 200).history[0];
  note('Mes paiements (prestataire)', hp.amount, hp.currency, net);

  // 8. Admin › Paiements.
  const adm = must(await api.get('/admin/payments?limit=1000', 'admin'), 200);
  const line = adm.payments.find((x) => String(x._id) === bookingId);
  note('admin › Paiements', line.totalPrice, line.currency, total);
  expect([line.commission, line.netPayout]).toEqual([fee, net]);
  expect(adm.summary.byCurrency[cur].count).toBeGreaterThanOrEqual(1);

  // 9. Versement : rendu, confirmé par le propriétaire → solde retirable.
  const tz = 'Europe/Paris';
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
  const ago = new Date(Date.now() - 3 * 3600000).toISOString();
  await B.M.Booking.updateOne({ _id: bookingId }, { $set: { date: ago, startDate: ago, serviceDay: today, endDay: today } });
  await B.M.Booking.updateOne({ _id: bookingId }, { $set: { confirmationStatus: 'awaiting_confirmation', 'handover.returnProviderAt': new Date() } });
  must(await api.post(`/bookings/${bookingId}/service/confirm`, o._id, 'owner'), 200);
  const w2 = must(await api.get('/wallet', p._id, c.role), 200);
  note('versement (solde retirable)', w2.balance, w2.currency, net);
  expect(w2.pendingEscrowTotal).toBe(0);
  expect(await B.M.WalletTransaction.countDocuments({ bookingId, type: 'credit_booking', 'meta.withdrawable': true })).toBe(1);
  ROWS.push({ cas: c.id, role: c.role, via: c.via, devise: cur, attendu: { prestataire: net, frais: fee, total }, vu: seen });
});

test('commission comptée une seule fois : le compte Google du propriétaire (EUR, sans pays) n\'a pas été modifié', async () => {
  const owners = await B.M.Owner.find({}).select('currency country').lean();
  expect(owners.length).toBeGreaterThanOrEqual(CASES.length);
  expect(owners.every((x) => x.currency === 'EUR' && !x.country)).toBe(true);
});
