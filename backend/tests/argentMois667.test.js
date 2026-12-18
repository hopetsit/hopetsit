// 667 (17/12/2026, BOB : « Daniel a changé le compte des jours, pas les réductions ») — LE TARIF AU MOIS AFFICHÉ SUR LA FICHE
// vaut toujours en réservation directe, TOUTE semaine affichée aussi, et une visite se paie au tarif par visite ; l'aperçu (POST /pricing/estimate, `direct: true`) = la réservation enregistrée,
// au centime. Vraie application, vraie base en mémoire ; aucun argent, aucun réseau.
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
const bank = require('./helpers667/banc');
const { calculateTierBasePrice } = require('../src/utils/tierPricing');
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
const at = (tz, n, h) => wallToInstant(new Date(`${bank.dayStr(n)}T${String(h).padStart(2, '0')}:00:00Z`), tz).toISOString();
const span = (cur, n, h1 = 10, h2 = 10) => ({ startDate: at(TZ[cur], 20, h1), endDate: at(TZ[cur], 20 + n, h2) });

/** Aperçu puis réservation, mêmes données ; renvoie les deux. */
async function both(o, p, body) {
  const { serviceType, houseSittingVenue, durationMinutes, ...dates } = body;
  const pre = must(await api.post('/pricing/estimate', o._id, 'owner', { serviceType, providerId: String(p._id), providerRole: 'sitter', direct: true, ...(durationMinutes ? { durationMinutes } : {}), post: { serviceTypes: [serviceType], houseSittingVenue, dateMode: 'exact', ...dates } }), 200);
  const r = must(await api.post(`/bookings?sitterId=${p._id}`, o._id, 'owner', { petIds: [String(o.pet)], description: 'Directe.', timeSlot: '10:00', serviceType, houseSittingVenue, serviceDate: dates.startDate, ...(durationMinutes ? { duration: durationMinutes } : {}), ...dates }), 201);
  const bk = await B.M.Booking.findById(r.booking.id || r.booking._id).lean();
  return { pre, bk };
}
const sameCents = ({ pre, bk }) => {
  expect([pre.unitTotal, pre.commission, pre.ownerTotal, pre.currency, pre.commissionRate]).toEqual([bk.pricing.netPayout, bk.pricing.commission, bk.pricing.totalPrice, bk.pricing.currency, bk.pricing.commissionRate]);
  expect([pre.pricingTier, pre.unitRate, pre.days]).toEqual([bk.pricing.pricingTier, bk.pricing.appliedRate, bk.pricing.totalDays]);
};

// [prix du gardien, palier, tarif du palier] à 29, 30, 31, 45 et 60 jours
const DAYS = [29, 30, 31, 45, 60];
const PROFILES = [
  ['jour 20, mois 400', { dailyRate: 20, monthlyRate: 400 }, [[580, 'daily', 20], [400, 'monthly', 400], [413.33, 'monthly', 400], [600, 'monthly', 400], [800, 'monthly', 400]]],
  // 29 jours = 4 semaines + 1 jour au prorata de la semaine (17,14), moins cher que le tarif jour (20)
  ['jour 20, semaine 120, mois 400', { dailyRate: 20, weeklyRate: 120, monthlyRate: 400 }, [[497.14, 'weekly', 120], [400, 'monthly', 400], [413.33, 'monthly', 400], [600, 'monthly', 400], [800, 'monthly', 400]]],
  ['mois 400 seul', { monthlyRate: 400 }, [[386.57, 'daily', 13.33], [400, 'monthly', 400], [413.33, 'monthly', 400], [600, 'monthly', 400], [800, 'monthly', 400]]],
  ['jour 20, semaine 80, mois 400 : la semaine gagne', { dailyRate: 20, weeklyRate: 80, monthlyRate: 400 }, [[331.43, 'weekly', 80], [342.86, 'weekly', 80], [354.29, 'weekly', 80], [514.29, 'weekly', 80], [685.71, 'weekly', 80]]],
];

describe.each(['EUR', 'USD'])('%s', (cur) => {
  test.each(PROFILES)('%s : le moins cher, aperçu = réservation', async (name, rates, want) => {
    const o = await bank.owner(cur); const p = await bank.provider('sitter', cur, rates);
    for (const [i, n] of DAYS.entries()) {
      const venue = i % 2 ? 'sitters_home' : 'owners_home';
      const r = await both(o, p, { serviceType: 'house_sitting', houseSittingVenue: venue, dayOnly: false, ...span(cur, n) }); // eslint-disable-line no-await-in-loop
      sameCents(r);
      const [net, tier, rate] = want[i];
      expect({ n, net: r.bk.pricing.netPayout, tier: r.bk.pricing.pricingTier, rate: r.bk.pricing.appliedRate, days: r.bk.pricing.totalDays }).toEqual({ n, net, tier, rate, days: n });
      expect([r.pre.quantity, r.pre.unit, r.pre.monthlyApplied, r.pre.months]).toEqual([n, venue === 'sitters_home' ? 'night' : 'day', tier === 'monthly', tier === 'monthly' ? Math.floor(n / 30) : null]);
      ROWS.push({ cas: name, devise: cur, jours: n, palier: tier, prestataire: net, total: r.bk.pricing.totalPrice, apercu: r.pre.ownerTotal });
    }
  });

  test('bascule éteinte : réservation ET aperçu identiques au calcul d\'avant, pour chaque profil et chaque durée', async () => {
    OFF();
    const o = await bank.owner(cur);
    for (const rates of [...PROFILES.map((x) => x[1]), { hourlyRate: 5, dailyRate: 20 }, { hourlyRate: 5 }, { weeklyRate: 120 }]) {
      const p = await bank.provider('sitter', cur, rates); // eslint-disable-line no-await-in-loop
      for (const [n, h1, h2] of [...DAYS.map((d) => [d, 10, 10]), [0, 9, 15], [2, 10, 18], [9, 10, 10]]) {
        const when = span(cur, n, h1, h2);
        // ce que createBooking passait au calcul d'avant (heure déduite de la semaine ou du mois si rien d'autre)
        const hourly = rates.hourlyRate || (rates.dailyRate ? 0 : rates.weeklyRate ? rates.weeklyRate / 56 : rates.monthlyRate / 240);
        const old = calculateTierBasePrice({ ...rates, hourlyRate: hourly, ...when, serviceDate: when.startDate });
        const r = await both(o, p, { serviceType: 'house_sitting', houseSittingVenue: 'owners_home', dayOnly: false, ...when }); // eslint-disable-line no-await-in-loop
        sameCents(r);
        expect({ rates, n, base: r.bk.pricing.basePrice, tier: r.bk.pricing.pricingTier, rate: r.bk.pricing.appliedRate, days: r.bk.pricing.totalDays, hours: r.bk.pricing.totalHours })
          .toEqual({ rates, n, base: old.basePrice, tier: old.pricingTier, rate: old.appliedRate, days: old.totalDays, hours: old.totalHours });
      }
    }
  });

  test('Top 15 %, jours courts, garderie, visite, jours seuls : l\'aperçu dit aussi le prix enregistré', async () => {
    const o = await bank.owner(cur);
    const p = await bank.provider('sitter', cur, { hourlyRate: 5, dailyRate: 33.33, weeklyRate: 199.99, monthlyRate: 650, visitRate: 12, isTopSitter: true });
    const stay = (n, h1, h2) => ({ serviceType: 'pet_sitting', houseSittingVenue: 'owners_home', dayOnly: false, ...span(cur, n, h1, h2) });
    for (const body of [
      stay(2), stay(2, 18, 10), stay(2, 10, 18), stay(9), stay(37), stay(0, 9, 15),
      { serviceType: 'long_stay', houseSittingVenue: 'sitters_home', dayOnly: true, startDate: bank.day(20), endDate: bank.day(52), startDay: bank.dayStr(20), serviceDay: bank.dayStr(20), endDay: bank.dayStr(52) },
      { serviceType: 'day_care', ...span(cur, 0, 9, 15) }, { serviceType: 'day_care', ...span(cur, 0, 8, 18) },
      { serviceType: 'home_visit', durationMinutes: 30, startDate: at(TZ[cur], 20, 10), endDate: new Date(Date.parse(at(TZ[cur], 20, 10)) + 30 * 60000).toISOString() },
    ]) { const r = await both(o, p, body); sameCents(r); expect(r.pre.commissionRate).toBe(0.15); } // eslint-disable-line no-await-in-loop
  });

  test('semaine affichée, même sous 3 jours de tarif : appliquée en direct dès 7 jours ; une candidature garde le garde-fou du 26/10', async () => {
    const o = await bank.owner(cur); const p = await bank.provider('sitter', cur, { dailyRate: 50, weeklyRate: 100 });
    // [jours, part du gardien, palier]
    for (const [n, net, tier] of [[6, 300, 'daily'], [7, 100, 'weekly'], [9, 128.57, 'weekly'], [14, 200, 'weekly']]) {
      const r = await both(o, p, { serviceType: 'house_sitting', houseSittingVenue: 'owners_home', dayOnly: false, ...span(cur, n) }); // eslint-disable-line no-await-in-loop
      sameCents(r);
      expect([r.bk.pricing.netPayout, r.bk.pricing.pricingTier, r.pre.weeks]).toEqual([net, tier, n >= 7 ? Math.floor(n / 7) : null]);
      ROWS.push({ cas: 'jour 50, semaine 100', devise: cur, jours: n, palier: tier, prestataire: net, total: r.bk.pricing.totalPrice, apercu: r.pre.ownerTotal });
    }
    const only = await bank.provider('sitter', cur, { weeklyRate: 120 });
    const r = await both(o, only, { serviceType: 'house_sitting', houseSittingVenue: 'owners_home', dayOnly: false, ...span(cur, 7) });
    sameCents(r); expect(r.bk.pricing.netPayout).toBe(120); // pas 7 × 17,14 = 119,98
    const cheap = await bank.provider('sitter', cur, { dailyRate: 10, weeklyRate: 100 }); // semaine plus chère que 7 jours
    expect((await both(o, cheap, { serviceType: 'house_sitting', houseSittingVenue: 'owners_home', dayOnly: false, ...span(cur, 7) })).bk.pricing.netPayout).toBe(70);
    const who = await bank.owner(cur);
    const app = await bank.applied(who, await bank.publish(who, { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', dateMode: 'exact', dayOnly: false, ...span(cur, 7) }), p);
    expect((await bank.freshApp(app)).pricing).toMatchObject({ quantity: 7, netPayout: 350, pricingTier: 'daily' });
  });

  test('visite réservée en direct : le tarif par visite de la fiche, aperçu = réservation', async () => {
    const o = await bank.owner(cur);
    const p = await bank.provider('sitter', cur, { hourlyRate: 6, dailyRate: 20, visitRate: 12, visitDurationMinutes: 30 });
    const h1 = await bank.provider('sitter', cur, { visitRate: 20, visitDurationMinutes: 60 }); // ne fait QUE des visites : avant, réservation refusée
    const t0 = at(TZ[cur], 20, 19); // le soir : à Dallas, déjà le lendemain en UTC
    const plus = (d, min) => new Date(Date.parse(at(TZ[cur], 20 + d, 19)) + min * 60000).toISOString();
    const visit = (extra) => ({ serviceType: 'home_visit', startDate: t0, ...extra });
    for (const [label, who, body, want] of [
      ['30 min (site)', p, visit({ endDate: plus(0, 30), durationMinutes: 30 }), [1, 12, 12]],
      ['60 min (site)', p, visit({ endDate: plus(0, 60), durationMinutes: 60 }), [1, 24, 24]],
      ['45 min, sans durée envoyée', p, visit({ endDate: plus(0, 45) }), [1, 18, 18]],
      ['tarif pour 60 min, visite de 30', h1, visit({ endDate: plus(0, 30), durationMinutes: 30 }), [1, 20, 20]],
      ['3 jours, une visite de 30 min par jour', p, visit({ endDate: plus(2, 30) }), [3, 12, 36]],
      ['3 jours, sans heure', p, { serviceType: 'home_visit', dayOnly: true, startDate: bank.day(20), endDate: bank.day(22), startDay: bank.dayStr(20), serviceDay: bank.dayStr(20), endDay: bank.dayStr(22) }, [3, 12, 36]],
      ['plage de 8 h le même jour', p, visit({ startDate: at(TZ[cur], 20, 9), endDate: at(TZ[cur], 20, 17) }), [1, 12, 12]],
    ]) {
      const r = await both(o, who, body); // eslint-disable-line no-await-in-loop
      sameCents(r);
      expect({ label, got: [r.pre.quantity, r.bk.pricing.appliedRate, r.bk.pricing.netPayout], tier: r.bk.pricing.pricingTier, unit: r.pre.unit }).toEqual({ label, got: want, tier: 'visit', unit: 'visit' });
      ROWS.push({ visite: label, devise: cur, visites: want[0], prestataire: want[2], total: r.bk.pricing.totalPrice, apercu: r.pre.ownerTotal });
    }
    const none = await bank.provider('sitter', cur, { hourlyRate: 6, dailyRate: 20 }); // sans tarif par visite : calcul d'avant
    expect((await both(o, none, visit({ endDate: plus(0, 30), durationMinutes: 30 }))).bk.pricing).toMatchObject({ netPayout: 3, pricingTier: 'hourly' });
  });

  test('bascule éteinte : visite et semaine comme avant ; réservation déjà créée : intouchable à l\'allumage', async () => {
    OFF();
    const o = await bank.owner(cur); const p = await bank.provider('sitter', cur, { hourlyRate: 6, dailyRate: 50, weeklyRate: 100, visitRate: 12, visitDurationMinutes: 30 });
    const v = await both(o, p, { serviceType: 'home_visit', startDate: at(TZ[cur], 20, 10), endDate: new Date(Date.parse(at(TZ[cur], 20, 10)) + 30 * 60000).toISOString(), durationMinutes: 30 });
    const w = await both(o, p, { serviceType: 'house_sitting', houseSittingVenue: 'owners_home', dayOnly: false, ...span(cur, 9) });
    sameCents(v); sameCents(w);
    expect([v.bk.pricing.netPayout, v.bk.pricing.pricingTier, w.bk.pricing.netPayout, w.bk.pricing.pricingTier]).toEqual([3, 'hourly', 128.57, 'weekly']);
    const only = await bank.provider('sitter', cur, { visitRate: 12 });
    expect((await api.post(`/bookings?sitterId=${only._id}`, o._id, 'owner', { petIds: [String(o.pet)], description: 'x', timeSlot: '10:00', serviceType: 'home_visit', serviceDate: at(TZ[cur], 20, 10), startDate: at(TZ[cur], 20, 10), duration: 30 })).status).toBe(400);
    ON();
    await B.M.Booking.updateOne({ _id: v.bk._id }, { $set: { status: 'accepted' } });
    const pay = must(await api.post(`/bookings/${v.bk._id}/create-payment-intent`, o._id, 'owner'), 200);
    expect(pay.amount / 100).toBe(v.bk.pricing.totalPrice);
    expect((await B.M.Booking.findById(v.bk._id).lean()).pricing).toEqual(v.bk.pricing);
  });

  test('demande (pas directe) de 30 jours : le tarif au mois n\'y sert pas, inchangé ; sans `direct`, l\'estimation est celle de la demande', async () => {
    const o = await bank.owner(cur); const p = await bank.provider('sitter', cur, { dailyRate: 20, monthlyRate: 400 });
    const when = { dateMode: 'exact', dayOnly: false, ...span(cur, 30) };
    const app = await bank.applied(o, await bank.publish(o, { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', ...when }), p);
    expect((await bank.freshApp(app)).pricing).toMatchObject({ quantity: 30, netPayout: 600, totalPrice: 720, pricingTier: 'daily' });
    const est = must(await api.post('/pricing/estimate', o._id, 'owner', { serviceType: 'house_sitting', providerId: String(p._id), providerRole: 'sitter', post: { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', ...when } }), 200);
    expect([est.unitTotal, est.ownerTotal, est.direct]).toEqual([600, 720, undefined]);
  });
});

test('won : visite et mois à l\'unité ; gardien sans tarif ou dates absentes : aperçu sans prix, jamais une erreur', async () => {
  const o = await bank.owner('KRW'); const p = await bank.provider('sitter', 'KRW', { dailyRate: 30000, monthlyRate: 500000 });
  const r = await both(o, p, { serviceType: 'house_sitting', houseSittingVenue: 'owners_home', dayOnly: false, startDate: '2027-04-01T01:00:00Z', endDate: '2027-05-08T01:00:00Z' });
  sameCents(r);
  expect([r.bk.pricing.netPayout, r.bk.pricing.totalPrice]).toEqual([616667, 740000]); // 500 000 + 7 × 500 000 / 30
  const vk = await bank.provider('sitter', 'KRW', { visitRate: 12345, visitDurationMinutes: 30 });
  const v = await both(o, vk, { serviceType: 'home_visit', startDate: '2027-04-01T01:00:00Z', endDate: '2027-04-01T01:45:00Z', durationMinutes: 45 });
  sameCents(v);
  expect([v.bk.pricing.netPayout, v.bk.pricing.commission, v.bk.pricing.totalPrice]).toEqual([18518, 3704, 22222]); // 12 345 × 45 / 30 = 18 517,5
  const none = await bank.provider('sitter', 'EUR', {});
  const ask = (who, post) => api.post('/pricing/estimate', o._id, 'owner', { serviceType: 'house_sitting', providerId: String(who._id), providerRole: 'sitter', direct: true, post });
  for (const q of [ask(none, { houseSittingVenue: 'owners_home', ...span('EUR', 2) }), ask(p, { houseSittingVenue: 'owners_home' })]) {
    expect(must(await q, 200)).toMatchObject({ direct: true, indicative: true, ownerTotal: null }); // eslint-disable-line no-await-in-loop
  }
});
