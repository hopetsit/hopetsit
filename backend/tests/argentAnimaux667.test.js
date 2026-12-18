// 667 (17/12/2026, Daniel : « Oui, l'appliquer ») — SUPPLÉMENT PAR ANIMAL EN RÉSERVATION DIRECTE. Affiché depuis toujours,
// jamais facturé. Une fois par animal au-delà du premier, pour toute la réservation ; même montant de l'aperçu au versement,
// à la facture, au remboursement et à l'admin. Un écran qui ne le montre pas (app ≤ 666, ancien site) ne le fait pas payer.
// Vraie application, vraie base en mémoire ; aucun argent, aucun réseau.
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
const { B, api, must } = bank;

jest.setTimeout(120000);
const ROWS = [];
beforeAll(async () => { process.env.DAY_RULE_667_FROM = '2026-01-01T00:00:00Z'; await bank.start(); }, 180000);
afterEach(() => { delete process.env.EXTRA_PET_667; });
afterAll(async () => {
  delete process.env.DAY_RULE_667_FROM;
  if (process.env.ARGENT667_OUT) fs.writeFileSync(process.env.ARGENT667_OUT, JSON.stringify(ROWS, null, 1));
  await bank.stop();
}, 60000);

const pets = async (o, n) => { const ids = [String(o.pet)]; for (let i = 1; i < n; i += 1) ids.push(String((await B.M.Pet.create({ ownerId: o._id, petName: `Rex ${i}`, petType: 'dog' }))._id)); return ids; }; // eslint-disable-line no-await-in-loop
const stay = (n) => ({ serviceType: 'house_sitting', houseSittingVenue: 'owners_home', dayOnly: true, startDate: bank.day(20), endDate: bank.day(20 + n), startDay: bank.dayStr(20), serviceDay: bank.dayStr(20), endDay: bank.dayStr(20 + n) });
const walk = (min) => ({ serviceType: 'dog_walking', duration: min, startDate: `${bank.dayStr(20)}T16:00:00.000Z`, endDate: new Date(Date.parse(`${bank.dayStr(20)}T16:00:00.000Z`) + min * 60000).toISOString() });
const ask = (o, p, body, petCount) => api.post('/pricing/estimate', o._id, 'owner', { serviceType: body.serviceType, providerId: String(p._id), providerRole: p.role, direct: true, ...(petCount === undefined ? {} : { petCount }), ...(body.duration ? { durationMinutes: body.duration } : {}), post: { serviceTypes: [body.serviceType], ...body } });
const book = (o, p, body, ids, flag = true, version) => {
  const url = `/bookings?${p.role === 'walker' ? 'walkerId' : 'sitterId'}=${p._id}`;
  const data = { petIds: ids, description: 'Directe.', timeSlot: '10:00', serviceDate: body.startDate, ...body, ...(flag ? { extraPet667: true } : {}) };
  return version ? api.as(version, 'post', url, o._id, 'owner', data) : api.post(url, o._id, 'owner', data);
};
const stored = (r) => B.M.Booking.findById(r.booking.id || r.booking._id).lean();
const textOf = async (bk, o, lang) => {
  const inv = await B.M.Invoice.findOne({ bookingId: bk._id }).lean();
  let html = '';
  const res = { status: () => res, json: (b) => { html = JSON.stringify(b); return res; }, send: (b) => { html = String(b); return res; }, end: (b) => { html = String(b || html); return res; }, set: () => res, setHeader: () => res, type: () => res };
  await require('../src/controllers/invoiceController').renderInvoiceHtml({ params: { id: String(inv._id) }, query: { lang }, headers: {}, user: { id: String(o._id), role: 'owner' } }, res);
  return { inv, html };
};

// [service, supplément, frais, total] : gardien 2 jours × 20 (ou balade), supplément 5 par animal au-delà du premier
const CASES = [
  ['gardien', 'sitter', 'EUR', { dailyRate: 20, extraPetRate: 5 }, stay(2), { 1: [40, 0, 8, 48], 2: [40, 5, 9, 54], 3: [40, 10, 10, 60] }],
  ['gardien', 'sitter', 'USD', { dailyRate: 20, extraPetRate: 5 }, stay(2), { 1: [40, 0, 8, 48], 2: [40, 5, 9, 54], 3: [40, 10, 10, 60] }],
  ['gardien Top (15 %)', 'sitter', 'EUR', { dailyRate: 20, extraPetRate: 5.35, isTopSitter: true }, stay(2), { 1: [40, 0, 6, 46], 2: [40, 5.35, 6.8, 52.15], 3: [40, 10.7, 7.61, 58.31] }],
  ['gardien', 'sitter', 'KRW', { dailyRate: 33333, extraPetRate: 5555 }, stay(2), { 1: [66666, 0, 13333, 79999], 2: [66666, 5555, 14444, 86665], 3: [66666, 11110, 15555, 93331] }],
  ['promeneur, 30 min', 'walker', 'EUR', { extraPetRate: 4, walkRates: [{ durationMinutes: 30, basePrice: 12, currency: 'EUR', enabled: true }] }, walk(30), { 1: [12, 0, 2.4, 14.4], 2: [12, 4, 3.2, 19.2], 3: [12, 8, 4, 24] }],
  ['promeneur Top (15 %), 60 min', 'walker', 'USD', { extraPetRate: 4, isTopWalker: true, walkRates: [{ durationMinutes: 60, basePrice: 22, currency: 'EUR', enabled: true }] }, walk(60), { 1: [22, 0, 3.3, 25.3], 2: [22, 4, 3.9, 29.9], 3: [22, 8, 4.5, 34.5] }],
];

test.each(CASES)('%s (%s, %s) : 1, 2 et 3 animaux, de l\'aperçu au versement et au remboursement', async (name, role, cur, rates, body, want) => {
  for (const n of [1, 2, 3]) {
    const [service, extra, fee, total] = want[n];
    const net = Math.round((service + extra) * 100) / 100;
    const x = extra ? { count: n - 1, rate: rates.extraPetRate, total: extra } : null;
    const o = await bank.owner(cur); const p = await bank.provider(role, cur, rates); // eslint-disable-line no-await-in-loop
    const ids = await pets(o, n); // eslint-disable-line no-await-in-loop
    // 1. aperçu
    const pre = must(await ask(o, p, body, n), 200); // eslint-disable-line no-await-in-loop
    expect([pre.unitTotal, pre.extraPets, pre.commission, pre.ownerTotal, pre.providerTotal, pre.currency]).toEqual([service, x, fee, total, net, cur]);
    // 2. réservation : le serveur compte lui-même les animaux (un doublon ne compte pas)
    const r = must(await book(o, p, body, [...ids, ids[0]]), 201); // eslint-disable-line no-await-in-loop
    expect(r.pricing).toMatchObject({ totalPrice: total, commission: fee, netPayout: net, extraPets: x });
    expect(r.booking.pricing.extraPets).toEqual(x);
    const bk = await stored(r); // eslint-disable-line no-await-in-loop
    expect(bk.pricing).toMatchObject({ basePrice: service, commission: fee, netPayout: net, totalPrice: total, currency: cur, extraPets: x });
    await B.M.Booking.updateOne({ _id: bk._id }, { $set: { status: 'accepted' } }); // eslint-disable-line no-await-in-loop
    // 3. récapitulatif avant de payer, accord, débit
    const sum = must(await api.get(`/bookings/${bk._id}/price-summary`, o._id, 'owner'), 200); // eslint-disable-line no-await-in-loop
    const s = sum.summary || sum;
    expect([s.total, s.commission, s.agreed, s.netPayout, s.consistent, s.extraPets]).toEqual([total, fee, net, net, true, x]);
    const ag = must(await api.get(`/bookings/${bk._id}/agreement`, o._id, 'owner'), 200).agreement.pricing; // eslint-disable-line no-await-in-loop
    expect([ag.basePrice, ag.extraPets, ag.platformFee, ag.netToSitter, ag.finalTotal]).toEqual([service, x, fee, net, total]);
    const pay = must(await api.post(`/bookings/${bk._id}/create-payment-intent`, o._id, 'owner'), 200); // eslint-disable-line no-await-in-loop
    const pi = AWX.intents[pay.paymentIntentId];
    expect([pi.amount, pi.currency]).toEqual([total, cur]);
    MAILS.length = 0;
    pi.status = 'SUCCEEDED';
    must(await api.post(`/bookings/${bk._id}/confirm-payment/${pi.id}`, o._id, 'owner'), 200); // eslint-disable-line no-await-in-loop
    // 4. e-mail interne, portefeuille, facture (9 langues), admin
    const alerts = require('../src/services/paymentAlert0410');
    await alerts.flushPaymentAlerts(); // eslint-disable-line no-await-in-loop
    const mail = MAILS.find((m) => /💰 Paiement reçu/.test(m.subject));
    expect(mail.text).toContain(`Pour le prestataire : ${alerts.money(net, cur)}`);
    expect(mail.text.includes('Dont animal supplémentaire')).toBe(!!x);
    if (x) expect(mail.text).toContain(`Dont animal supplémentaire × ${n - 1} : ${alerts.money(extra, cur)}`);
    expect(must(await api.get('/wallet', p._id, role), 200)).toMatchObject({ pendingEscrowTotal: net, currency: cur }); // eslint-disable-line no-await-in-loop
    for (let i = 0; i < 20 && !(await B.M.Invoice.findOne({ bookingId: bk._id }).lean()); i += 1) await bank.wait(100); // eslint-disable-line no-await-in-loop
    const { inv, html } = await textOf(bk, o, 'fr'); // eslint-disable-line no-await-in-loop
    expect([inv.grossAmount, inv.commission, inv.netPayout, inv.extraPets]).toEqual([total, fee, net, x]);
    const d = cur === 'KRW' ? 0 : 2;
    expect(html.includes('Animal supplémentaire ×')).toBe(!!x);
    expect(html).toContain(`<td>${service.toFixed(d)} ${cur}</td>`);
    if (x) { expect(html).toContain(`Animal supplémentaire × ${n - 1}`); expect(html).toContain(`<td>${extra.toFixed(d)} ${cur}</td>`); }
    const line = must(await api.get('/admin/payments?limit=1000', 'admin'), 200).payments.find((y) => String(y._id) === String(bk._id)); // eslint-disable-line no-await-in-loop
    expect([line.totalPrice, line.commission, line.netPayout, line.extraPets]).toEqual([total, fee, net, x]);
    // 5. versement (2 animaux) ou remboursement (1 et 3 animaux)
    if (n === 2) {
      const ago = new Date(Date.now() - 3 * 3600000).toISOString(); const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
      await B.M.Booking.updateOne({ _id: bk._id }, { $set: { date: ago, startDate: ago, serviceDay: today, endDay: today, confirmationStatus: 'awaiting_confirmation', 'handover.returnProviderAt': new Date() } }); // eslint-disable-line no-await-in-loop
      must(await api.post(`/bookings/${bk._id}/service/confirm`, o._id, 'owner'), 200); // eslint-disable-line no-await-in-loop
      expect(must(await api.get('/wallet', p._id, role), 200)).toMatchObject({ balance: net, currency: cur }); // eslint-disable-line no-await-in-loop
    } else {
      must(await api.post(`/bookings/${bk._id}/self-cancel`, o._id, 'owner', { reason: 'test' }), 200); // eslint-disable-line no-await-in-loop
      expect(AWX.refunds[AWX.refunds.length - 1]).toMatchObject({ amount: total, currency: cur });
      expect(must(await api.get('/wallet', p._id, role), 200)).toMatchObject({ balance: 0, pendingEscrowTotal: 0 }); // eslint-disable-line no-await-in-loop
    }
    ROWS.push({ cas: name, devise: cur, animaux: n, service, supplement: extra, frais: fee, total, prestataire: net, fin: n === 2 ? 'versé' : 'remboursé' });
  }
});

test('client qui ne montre pas le supplément (app 666, ancien site, champ absent ou faux) : jamais facturé', async () => {
  const p = await bank.provider('sitter', 'EUR', { dailyRate: 20, extraPetRate: 5 });
  for (const [flag, version, extra] of [[false, '23.1.665+666'], [false, 'web'], [false, undefined], [false, undefined, { extraPet667: false }], [false, undefined, { extraPet667: 'true' }]]) {
    const o = await bank.owner('EUR'); const ids = await pets(o, 3); // eslint-disable-line no-await-in-loop
    const bk = await stored(must(await book(o, p, { ...stay(2), ...(extra || {}) }, ids, flag, version), 201)); // eslint-disable-line no-await-in-loop
    expect([bk.pricing.totalPrice, bk.pricing.netPayout, bk.pricing.extraPets]).toEqual([48, 40, null]);
  }
});

test('tarif à 0 ou absent, interrupteur coupé, petCount absent ou faux : pas de supplément', async () => {
  const o = await bank.owner('EUR'); const ids = await pets(o, 2);
  for (const rates of [{ dailyRate: 20, extraPetRate: 0 }, { dailyRate: 20 }]) {
    const p = await bank.provider('sitter', 'EUR', rates); // eslint-disable-line no-await-in-loop
    expect(must(await ask(o, p, stay(2), 2), 200)).toMatchObject({ extraPets: null, ownerTotal: 48, providerTotal: 40 }); // eslint-disable-line no-await-in-loop
    expect((await stored(must(await book(o, p, stay(2), ids), 201))).pricing).toMatchObject({ totalPrice: 48, extraPets: null }); // eslint-disable-line no-await-in-loop
  }
  const p = await bank.provider('sitter', 'EUR', { dailyRate: 20, extraPetRate: 5 });
  for (const n of [undefined, 1, 0, -3, 'x', null]) expect(must(await ask(o, p, stay(2), n), 200)).toMatchObject({ extraPets: null, ownerTotal: 48 }); // eslint-disable-line no-await-in-loop
  process.env.EXTRA_PET_667 = 'off';
  expect(must(await ask(o, p, stay(2), 2), 200)).toMatchObject({ extraPets: null, ownerTotal: 48 });
  expect((await stored(must(await book(o, p, stay(2), ids), 201))).pricing).toMatchObject({ totalPrice: 48, extraPets: null });
});

test('une seule fois par réservation, quelle que soit la durée ; avec la semaine, une visite et la bascule des jours éteinte', async () => {
  const o = await bank.owner('EUR'); const ids = await pets(o, 2);
  const p = await bank.provider('sitter', 'EUR', { hourlyRate: 6, dailyRate: 20, weeklyRate: 100, visitRate: 12, visitDurationMinutes: 30, extraPetRate: 5 });
  const visit = { serviceType: 'home_visit', duration: 30, startDate: `${bank.dayStr(20)}T10:00:00.000Z`, endDate: `${bank.dayStr(20)}T10:30:00.000Z` };
  for (const [body, service] of [[stay(7), 100], [visit, 12]]) {
    const pre = must(await ask(o, p, body, 2), 200); // eslint-disable-line no-await-in-loop
    const bk = await stored(must(await book(o, p, body, ids), 201)); // eslint-disable-line no-await-in-loop
    expect([pre.unitTotal, pre.extraPets.total, pre.ownerTotal]).toEqual([service, 5, bk.pricing.totalPrice]);
    expect(bk.pricing).toMatchObject({ basePrice: service, netPayout: service + 5 });
  }
  delete process.env.DAY_RULE_667_FROM;
  const off = must(await ask(o, p, stay(2), 2), 200);
  process.env.DAY_RULE_667_FROM = '2026-01-01T00:00:00Z';
  expect([off.unitTotal, off.extraPets.total, off.ownerTotal]).toEqual([40, 5, 54]);
});

test('demande publiée (pas directe) : le supplément n\'y entre pas, le prestataire donne son prix', async () => {
  const o = await bank.owner('EUR'); const ids = await pets(o, 2);
  const p = await bank.provider('sitter', 'EUR', { dailyRate: 20, extraPetRate: 5 });
  const app = await bank.applied(o, await bank.publish(o, { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', dateMode: 'exact', petIds: ids, animalCount: 2, dayOnly: true, startDate: bank.day(20), endDate: bank.day(22) }), p);
  expect((await bank.freshApp(app)).pricing).toMatchObject({ netPayout: 40, totalPrice: 48 });
  must(await bank.choose(o, app), 200);
  expect((await bank.bookingOfApp(app)).pricing).toMatchObject({ totalPrice: 48, extraPets: null });
});

test('réservation déjà créée : intouchable (tarif changé ensuite, animaux changés dans la base)', async () => {
  const o = await bank.owner('EUR'); const ids = await pets(o, 3);
  const p = await bank.provider('sitter', 'EUR', { dailyRate: 20, extraPetRate: 5 });
  const old = await stored(must(await book(o, p, stay(2), ids, false), 201));
  await B.M.Booking.collection.updateOne({ _id: old._id }, { $unset: { 'pricing.extraPets': '' }, $set: { status: 'accepted' } }); // comme avant le 17/12
  await B.M.Sitter.updateOne({ _id: p._id }, { $set: { extraPetRate: 50 } });
  const s = must(await api.get(`/bookings/${old._id}/price-summary`, o._id, 'owner'), 200);
  expect([(s.summary || s).total, (s.summary || s).extraPets]).toEqual([48, null]);
  expect(must(await api.post(`/bookings/${old._id}/create-payment-intent`, o._id, 'owner'), 200).amount).toBe(4800);
  expect((await stored({ booking: { id: old._id } })).pricing.totalPrice).toBe(48);
});

test('facture : « Animal supplémentaire × 1 » dans les 9 langues', () => {
  const all = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'].map((l) => require(`../src/locales/${l}/invoice.json`).extraPet);
  expect(all.every((t) => /\{count\}/.test(t))).toBe(true);
  expect(all[0]).toBe('Animal supplémentaire × {count}');
  expect(new Set(all).size).toBe(9);
});
