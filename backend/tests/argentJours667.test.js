// 667 (17/12/2026, décision de Daniel : « 2 jours partout ») — UNE GARDE À LA JOURNÉE SE COMPTE PARTOUT PAREIL.
// Demande ou réservation directe, chez le propriétaire ou chez le gardien, euros ou dollars : le même nombre de jours, le
// même prix, de l'estimation au débit. Et une demande publiée avant la bascule ne bouge pas.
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
const { AWX } = require('./helpers667/simulations');
const bank = require('./helpers667/banc');
const rule = require('../src/utils/dayRule667');
const { wallToInstant } = require('../src/services/applicationReminder615');
const { B, api, must } = bank;

jest.setTimeout(120000);
const ROWS = [];
const ON = () => { process.env.DAY_RULE_667_FROM = '2026-01-01T00:00:00Z'; };
const OFF = () => { delete process.env.DAY_RULE_667_FROM; };
beforeAll(bank.start, 180000);
beforeEach(ON);
afterAll(async () => {
  OFF();
  if (process.env.ARGENT667_OUT) fs.writeFileSync(process.env.ARGENT667_OUT, JSON.stringify(ROWS, null, 1));
  await bank.stop();
}, 60000);

const TZ = { EUR: 'Europe/Paris', USD: 'America/Chicago' };
const DAY = 86400000;
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const at = (tz, day, h) => wallToInstant(new Date(`${day}T${String(h).padStart(2, '0')}:00:00Z`), tz).toISOString();
/** Veille du prochain changement d'heure du lieu ('ete' : l'horloge avance ; 'hiver' : elle recule), dans 15 jours au moins. */
const nextShift = (tz, kind) => {
  const off = (day) => Date.parse(`${day}T12:00:00Z`) - Date.parse(at(tz, day, 12));
  let d = bank.dayStr(15);
  for (let i = 0; i < 400; i += 1, d = addDays(d, 1)) { const gap = off(addDays(d, 1)) - off(d); if (kind === 'ete' ? gap > 0 : gap < 0) return d; }
  throw new Error('aucun changement d\'heure');
};
const J = bank.dayStr(40);
const hours = (from, h1, to, h2) => (tz) => ({ dayOnly: false, startDate: at(tz, from, h1), endDate: at(tz, to, h2), startDay: from, endDay: to });
const days = (from, to) => () => ({ dayOnly: true, startDate: `${from}T00:00:00.000Z`, endDate: `${to}T00:00:00.000Z`, startDay: from, endDay: to });
const shift = (kind) => (tz) => { const d = nextShift(tz, kind); return hours(d, 10, addDays(d, 2), 10)(tz); };

// tarif : 20 par jour, 100 par semaine. want = [jours, prestataire, total payé]
const CASES = [
  ['10 h → 10 h, deux jours plus tard (48 h)', hours(J, 10, addDays(J, 2), 10), [2, 40, 48]],
  ['18 h → 10 h, deux jours plus tard (40 h)', hours(J, 18, addDays(J, 2), 10), [2, 40, 48]],
  ['10 h → 18 h, deux jours plus tard (56 h)', hours(J, 10, addDays(J, 2), 18), [3, 60, 72]],
  ['9 h → 15 h le même jour (6 h)', hours(J, 9, J, 15), [1, 20, 24]],
  ['jours seuls, du 18 au 20', days(J, addDays(J, 2)), [2, 40, 48]],
  ['jours seuls, du 18 au 18', days(J, J), [1, 20, 24]],
  ['une semaine (tarif semaine)', hours(J, 10, addDays(J, 7), 10), [7, 100, 120]],
  // en direct, les 3 jours restants sont au prorata de la semaine (100 / 7) quand c'est moins cher que le tarif jour
  ['10 jours (une semaine + 3 jours)', hours(J, 10, addDays(J, 10), 10), [10, 160, 192], [142.86, 171.43]],
  ['passage à l\'heure d\'été, 10 h → 10 h (47 h réelles)', shift('ete'), [2, 40, 48]],
  ['passage à l\'heure d\'hiver, 10 h → 10 h (49 h réelles)', shift('hiver'), [2, 40, 48]],
];
const RATES = { dailyRate: 20, weeklyRate: 100 };

describe.each(['EUR', 'USD'])('%s', (cur) => {
  let o; let p;
  beforeAll(async () => { o = await bank.owner(cur); p = await bank.provider('sitter', cur, RATES); });
  const place = () => ({ city: bank.PLACES[cur].city, lat: bank.PLACES[cur].lat, lng: bank.PLACES[cur].lng });

  test.each(CASES)('%s : demande et réservation directe, des deux côtés', async (name, dates, [n, net, total], [dNet, dTotal] = [net, total]) => {
    const when = dates(TZ[cur]);
    const seen = {};
    for (const venue of ['owners_home', 'sitters_home']) {
      const who = await bank.owner(cur); // une demande par propriétaire : pas d'anti-doublon
      // estimation avant de publier, en visant ce gardien
      const pre = must(await api.post('/pricing/estimate', who._id, 'owner', { serviceType: 'house_sitting', providerId: String(p._id), providerRole: 'sitter', post: { serviceTypes: ['house_sitting'], houseSittingVenue: venue, dateMode: 'exact', location: place(), ...when } }), 200);
      const postId = await bank.publish(who, { serviceTypes: ['house_sitting'], houseSittingVenue: venue, dateMode: 'exact', ...when });
      const est = must(await api.post('/pricing/estimate', p._id, 'sitter', { postId }), 200);
      const app = await bank.applied(who, postId, p);
      const row = await bank.rowOf(who._id, 'owner', app);
      expect([pre.quantity, pre.unitTotal, pre.ownerTotal]).toEqual([n, net, total]);
      expect([est.quantity, est.unitTotal, est.ownerTotal, est.currency]).toEqual([n, net, total, cur]);
      expect([row.pricing.quantity, row.pricing.totalDays, row.pricing.netPayout, row.pricing.totalPrice]).toEqual([n, n, net, total]);
      expect(row.pricing.unit).toBe(venue === 'sitters_home' ? 'night' : 'day');
      const mine = must(await api.get('/posts/my', who._id, 'owner'), 200);
      const post = (mine.posts || mine).find((x) => String(x.id || x._id) === postId);
      expect(post.billing667).toEqual({ quantity: n, unit: row.pricing.unit, rule: 'slices24' });
      const ch = must(await bank.choose(who, app), 200);
      expect([ch.payment.amount / 100, ch.payment.currency]).toEqual([total, cur]);
      seen[`demande ${venue}`] = total;

      const direct = must(await api.post(`/bookings?sitterId=${p._id}`, who._id, 'owner', {
        petIds: [String(who.pet)], description: 'Directe.', serviceType: 'house_sitting', houseSittingVenue: venue, timeSlot: '10:00',
        serviceDate: when.startDate, startDate: when.startDate, endDate: when.endDate, serviceDay: when.startDay, endDay: when.endDay, dayOnly: when.dayOnly,
      }), 201);
      expect([direct.pricing.netPayout, direct.pricing.totalPrice, direct.pricing.currency]).toEqual([dNet, dTotal, cur]);
      const bk = await B.M.Booking.findById(direct.booking.id || direct.booking._id).lean();
      expect([bk.pricing.totalDays, bk.pricing.appliedRate]).toEqual([n, n >= 7 ? 100 : 20]); // tarif du palier : semaine ou jour
      await B.M.Booking.updateOne({ _id: bk._id }, { $set: { status: 'accepted' } });
      const pay = must(await api.post(`/bookings/${bk._id}/create-payment-intent`, who._id, 'owner'), 200);
      expect(AWX.intents[pay.paymentIntentId]).toMatchObject({ amount: dTotal, currency: cur });
      seen[`directe ${venue}`] = dTotal;
    }
    ROWS.push({ cas: name, devise: cur, jours: n, prestataire: net, total, vu: seen });
  });

  test('demande publiée AVANT la bascule : compte, candidatures, filets et réservation inchangés ; dates changées après : nouvelle règle, dite aux deux', async () => {
    OFF();
    const who = await bank.owner(cur);
    const when = hours(J, 10, addDays(J, 2), 10)(TZ[cur]);
    const postId = await bank.publish(who, { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', dateMode: 'exact', ...when });
    const other = await bank.owner(cur);
    const paidPost = await bank.publish(other, { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', dateMode: 'exact', ...when });
    const before = await bank.applied(who, postId, p);
    const chosen = await bank.applied(other, paidPost, p);
    must(await bank.choose(other, chosen), 200);
    const bk0 = await bank.bookingOfApp(chosen);
    const a0 = await bank.freshApp(before);
    expect(a0.pricing).toMatchObject({ quantity: 3, totalPrice: 72 });
    expect(bk0.pricing).toMatchObject({ totalDays: 3, totalPrice: 72 });
    await bank.wait(30);
    process.env.DAY_RULE_667_FROM = new Date().toISOString(); // mise en ligne

    // rien ne marque ni ne recalcule : recalcul de l'admin, changement de tarif, contrôle « prix à confirmer », liste
    const svc = require('../src/services/applicationRepricing620');
    const full = await B.M.Post.findById(postId);
    expect(await svc.repriceAfterServiceChange(full, { notify: false })).toMatchObject({ repriced: [], stale: [] });
    await svc.repriceAfterRateChange({ providerId: String(p._id), providerRole: 'sitter' });
    const prov = await B.M.Sitter.findById(p._id).lean();
    expect(svc.priceApplication({ application: a0, post: full.toObject(), provider: prov, providerRole: 'sitter' })).toMatchObject({ quantity: 3, totalPrice: 72 });
    expect(require('../src/utils/priceSanity3110').checkApplication(a0, full.toObject(), prov, 'sitter').toVerify).toBe(false);
    expect((await bank.rowOf(who._id, 'owner', before)).pricing).toMatchObject({ quantity: 3, totalPrice: 72, stale: false });
    expect((await bank.freshApp(before)).pricing).toEqual(a0.pricing);
    expect((await B.M.Booking.findById(bk0._id).lean()).pricing).toEqual(bk0.pricing);
    expect(must(await api.post('/pricing/estimate', p._id, 'sitter', { postId }), 200)).toMatchObject({ quantity: 3, unitTotal: 60 });
    // une candidature posée APRÈS la bascule sur cette ancienne demande : l'ancien compte aussi
    const late = await bank.provider('sitter', cur, RATES);
    expect((await bank.freshApp(await bank.applied(who, postId, late))).pricing).toMatchObject({ quantity: 3, totalPrice: 72 });
    // une modification qui ne touche pas aux dates ne change rien
    const same = must(await api.patch(`/posts/${postId}`, who._id, 'owner', { body: 'Texte changé.' }), 200);
    expect(same.dayRuleChanged667).toBeUndefined();
    expect((await bank.freshApp(before)).pricing.totalPrice).toBe(72);

    // le propriétaire repousse la fin d'un jour : 3 tranches de 24 h (l'ancienne règle aurait dit 4)
    const longer = hours(J, 10, addDays(J, 3), 10)(TZ[cur]);
    const r = must(await api.patch(`/posts/${postId}`, who._id, 'owner', { dateMode: 'exact', ...longer }), 200);
    expect(r.dayRuleChanged667).toEqual({ days: 3, message: cur === 'EUR' ? 'Nouveau calcul : une garde se paie par tranche de 24 h commencée. Ici : 3 jours.' : 'New calculation: a stay is paid per started 24 hours. Here: 3 days.' });
    expect(r.post.billing667).toEqual({ quantity: 3, unit: 'day', rule: 'slices24' });
    expect((await bank.freshApp(before)).pricing).toMatchObject({ quantity: 3, netPayout: 60, totalPrice: 72 });
    const said = async (id) => { for (let i = 0; i < 60; i += 1) { const n = await B.M.Notification.findOne({ recipientId: id, type: 'application_pricing_updated', 'data.datesChanged667': '1' }).sort({ createdAt: -1 }).lean(); if (n) return n.body; await bank.wait(50); } return ''; }; // eslint-disable-line no-await-in-loop
    const phrase = cur === 'EUR' ? 'par tranche de 24 h' : 'per started 24 hours';
    expect(await said(who._id)).toContain(phrase);
    expect(await said(p._id)).toContain(phrase);
    ROWS.push({ cas: 'demande publiée avant la bascule, 10 h → 10 h : inchangée (3 jours)', devise: cur, jours: 3, prestataire: 60, total: 72, vu: {} });
    ROWS.push({ cas: 'la même, dates repoussées d\'un jour par le propriétaire : nouvelle règle (l\'ancienne aurait dit 4 jours, 96)', devise: cur, jours: 3, prestataire: 60, total: 72, vu: {} });
    const choice = must(await bank.choose(who, before), 200);
    expect(choice.payment.amount).toBe(7200);
  });

  test('candidat choisi non payé d\'une ancienne demande, dates changées : réservation et débit au nouveau compte', async () => {
    OFF();
    const who = await bank.owner(cur);
    const postId = await bank.publish(who, { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', dateMode: 'exact', ...hours(J, 10, addDays(J, 2), 10)(TZ[cur]) });
    const app = await bank.applied(who, postId, p);
    must(await bank.choose(who, app), 200);
    await bank.wait(30);
    process.env.DAY_RULE_667_FROM = new Date().toISOString();
    const r = must(await api.patch(`/posts/${postId}`, who._id, 'owner', { dateMode: 'exact', ...hours(J, 10, addDays(J, 1), 10)(TZ[cur]) }), 200);
    expect(r.chosenRepriced667).toMatchObject({ before: 72, after: 24, updated: true });
    expect((await bank.bookingOfApp(app)).pricing).toMatchObject({ totalDays: 1, totalPrice: 24, currency: cur });
  });

  test('correction de dates par l\'ADMIN sur une ancienne demande : l\'ancien compte reste', async () => {
    OFF();
    const who = await bank.owner(cur);
    const postId = await bank.publish(who, { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', dateMode: 'exact', ...days(J, addDays(J, 2))() });
    const app = await bank.applied(who, postId, p);
    await bank.wait(30);
    process.env.DAY_RULE_667_FROM = new Date().toISOString();
    const fake = { code: 200, status(c) { this.code = c; return this; }, json(x) { this.out = x; return this; } };
    await require('../src/controllers/postController').updatePost({ params: { id: postId }, body: { dateMode: 'exact', ...days(J, addDays(J, 3))() }, query: {}, headers: {}, get: () => undefined, user: { id: String(who._id), role: 'owner' }, adminFix1612: true }, fake);
    expect(fake.code).toBe(200);
    expect(fake.out.dayRuleChanged667).toBeUndefined();
    expect((await bank.freshApp(app)).pricing).toMatchObject({ quantity: 4, totalPrice: 96 });
  });

  test('ne changent pas : promenades (une par jour), visites (par jour), garderie, prix fixé par le propriétaire, Top 15 %', async () => {
    const three = days(J, addDays(J, 2))();
    const price = async (provider, body, extra = {}) => { const who = await bank.owner(cur); return (await bank.freshApp(await bank.applied(who, await bank.publish(who, { dateMode: 'exact', ...three, ...body }), provider, extra))).pricing; };
    const walker = await bank.provider('walker', cur, { walkRates: [{ durationMinutes: 30, basePrice: 12, currency: 'EUR', enabled: true }] });
    const visitor = await bank.provider('sitter', cur, { ...RATES, visitRate: 12, visitDurationMinutes: 30 });
    const top = await bank.provider('sitter', cur, { ...RATES, isTopSitter: true });
    expect(await price(walker, { serviceTypes: ['dog_walking'], serviceLocation: 'pickup', walkDurationMinutes: 30 }, { duration: 30 })).toMatchObject({ quantity: 3, unit: 'walk', netPayout: 36 });
    expect(await price(visitor, { serviceTypes: ['home_visit'], visitsPerDay: 2 })).toMatchObject({ quantity: 6, unit: 'visit', netPayout: 72 });
    expect(await price(p, { serviceTypes: ['day_care'] })).toMatchObject({ quantity: 3, unit: 'day', netPayout: 60 });
    expect(await price(p, { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', budget: 50, ownerPriceFixed: true })).toMatchObject({ quantity: 2, netPayout: 50, totalPrice: 60 });
    expect(await price(top, { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home' })).toMatchObject({ quantity: 2, netPayout: 40, commission: 6, totalPrice: 46 });
    const who = await bank.owner(cur);
    const direct = async (body) => must(await api.post(`/bookings?sitterId=${p._id}`, who._id, 'owner', { petIds: [String(who.pet)], description: 'x', timeSlot: '9:00', ...body }), 201).pricing;
    const tz = TZ[cur];
    expect(await direct({ serviceType: 'day_care', serviceDate: at(tz, J, 9), startDate: at(tz, J, 9), endDate: at(tz, J, 15) })).toMatchObject({ netPayout: 15, totalPrice: 18 }); // 6 h, comme avant
    expect(await direct({ serviceType: 'day_care', serviceDate: at(tz, J, 8), startDate: at(tz, J, 8), endDate: at(tz, J, 18) })).toMatchObject({ netPayout: 20, totalPrice: 24 });
  });

  test('estimation de l\'app sans heure choisie (8 h → 20 h remplis d\'office) = prix de la demande « dans la journée »', async () => {
    const tz = TZ[cur]; const to = addDays(J, 2);
    const app666 = { serviceTypes: ['house_sitting'], dateMode: 'exact', startDate: at(tz, J, 8), endDate: at(tz, to, 20), startDay: J, endDay: to }; // dayOnly jamais envoyé ici
    const ask = async (post) => must(await api.post('/pricing/estimate', o._id, 'owner', { serviceType: 'house_sitting', providerId: String(p._id), providerRole: 'sitter', post }), 200).quantity;
    expect(await ask(app666)).toBe(2);
    expect(await ask({ ...app666, dateMode: 'approx', dayOnly: false })).toBe(2); // période approximative
    expect(await ask({ ...app666, dayOnly: false })).toBe(3); // 8 h et 20 h vraiment choisies : 60 h
  });
});

describe('la règle seule', () => {
  const D = bank.PLACES.USD; const P = bank.PLACES.EUR;
  const n = (startDate, endDate, o = {}) => rule.billedDays({ dayOnly: false, location: D, startDate, endDate, ...o });
  test('les exemples de Daniel, à l\'heure de Dallas', () => {
    expect(n('2026-12-18T16:00:00Z', '2026-12-20T16:00:00Z')).toBe(2);
    expect(n('2026-12-19T00:00:00Z', '2026-12-20T16:00:00Z')).toBe(2);
    expect(n('2026-12-18T16:00:00Z', '2026-12-21T00:00:00Z')).toBe(3);
    expect(n('2026-12-18T16:00:00Z', '2026-12-21T00:00:00Z', { dayOnly: undefined })).toBe(3); // la fin tombe à minuit UTC : c'est quand même une heure
    expect(n('2026-12-18T00:00:00Z', '2026-12-20T00:00:00Z', { dayOnly: true })).toBe(2);
    expect(n('2026-12-18T00:00:00Z', '2026-12-18T00:00:00Z', { dayOnly: true })).toBe(1);
  });
  test('changements d\'heure 2027, Paris et Dallas ; lieu inconnu : jamais un jour de plus', () => {
    expect(n('2027-03-27T09:00:00Z', '2027-03-29T08:00:00Z', { location: P })).toBe(2);
    expect(n('2027-10-30T08:00:00Z', '2027-11-01T09:00:00Z', { location: P })).toBe(2);
    expect(n('2027-11-06T15:00:00Z', '2027-11-08T16:00:00Z')).toBe(2);
    expect(n('2027-10-30T08:00:00Z', '2027-11-01T09:00:00Z', { location: null })).toBe(2);
    expect(n('2027-10-30T08:00:00Z', '2027-11-01T09:00:00Z', { location: { city: 'Lyon', country: 'FR' } })).toBe(2);
  });
  test('corps fabriqué : des jours qui ne collent pas aux dates ne raccourcissent pas la garde ; secondes ignorées', () => {
    expect(n('2026-12-18T00:00:00Z', '2026-12-24T00:00:00Z', { dayOnly: true, startDay: '2026-12-19', endDay: '2026-12-23' })).toBe(6);
    expect(n('2026-12-18T16:00:00Z', '2026-12-20T16:00:40Z')).toBe(2);
    expect(n('2026-12-20T16:00:00Z', '2026-12-18T16:00:00Z')).toBe(1);
  });
  test('bascule : absente ou illisible → ancienne règle ; date de la demande, sinon celle de son identifiant', () => {
    const old = { _id: '690000000000000000000000' }; // 2025
    process.env.DAY_RULE_667_FROM = '2026-12-18T12:00:00Z';
    expect(rule.ruleOf({ createdAt: '2026-12-18T11:59:00Z' })).toBe('calendar');
    expect(rule.ruleOf({ createdAt: '2026-12-18T12:00:00Z' })).toBe('slices24');
    expect(rule.ruleOf(old)).toBe('calendar');
    expect(rule.ruleOf({ ...old, dayRuleAt667: '2026-12-19T00:00:00Z' })).toBe('slices24');
    for (const v of ['', 'demain']) { process.env.DAY_RULE_667_FROM = v; expect([rule.active(), rule.ruleOf({ createdAt: new Date() })]).toEqual([false, 'calendar']); }
    OFF();
    expect(rule.active()).toBe(false);
  });
  test('phrase de la nouvelle règle : 9 langues, au singulier et au pluriel', () => {
    const { ruleSentence } = require('../src/services/datesChanged667');
    const all = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'].map((l) => [ruleSentence(l, 1), ruleSentence(l, 3)]);
    expect(new Set(all.flat()).size).toBe(18);
    expect(all.every(([a, b]) => a.includes('1') && b.includes('3'))).toBe(true);
  });
});
