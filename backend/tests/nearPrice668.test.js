// 668 (18/12/2026) — « Réserver » depuis « Demande publiée » : LE PRIX DE LA CARTE EST LE PRIX ENREGISTRÉ. Les corps sont ceux que
// l'app envoie (frontend/test/near668_test.dart) : `POST /pricing/estimate` (carte et récapitulatif) puis `POST /bookings`. Vraie
// application, base en mémoire ; aucun argent, aucun réseau. NEAR668_FIXTURE=<fichier> : rejoue les corps écrits par le test de l'app.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.POSTAL_GEOCODE = 'off';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

jest.mock('../src/services/airwallexService', () => require('./helpers667/simulations').airwallex(jest.requireActual('../src/services/airwallexService')));
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters());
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
const { B, api, must, dayStr } = bank;

jest.setTimeout(120000);
beforeAll(async () => { process.env.DAY_RULE_667_FROM = '2026-01-01T00:00:00Z'; await bank.start(); }, 180000);
afterAll(async () => { delete process.env.DAY_RULE_667_FROM; await bank.stop(); }, 60000);

/** Mêmes corps que l'app ; heures écrites dans le fuseau du téléphone (UTC+1 ici). */
const build = (name, cur, role, shown, { service, sent = service, a = 10, b = a, from, to, minutes, pets = 1 }) => {
  const at = (n, h) => new Date(Date.parse(`${dayStr(n)}T00:00:00.000Z`) + (h - 1) * 3600000).toISOString();
  const hours = from !== undefined;
  const dates = { startDate: at(a, hours ? from : 0), endDate: at(b, hours ? to : 0), startDay: dayStr(a), endDay: dayStr(b), dayOnly: !hours };
  return {
    name, cur, role, shown,
    estimate: { direct: true, petCount: pets, ...(minutes ? { durationMinutes: minutes } : {}), serviceType: service, providerRole: role, post: { serviceTypes: [service], dateMode: 'exact', ...dates, ...(minutes ? { walkDurationMinutes: minutes } : {}) } },
    booking: { ...(pets > 1 ? { extraPet667: true } : {}), petIds: Array(pets).fill('x'), description: '', serviceDate: `${dates.startDay}T00:00:00.000Z`, serviceDay: dates.startDay, endDay: dates.endDay, dayOnly: !hours,
      timeSlot: hours ? '10:00' : 'allday', serviceType: sent, basePrice: 33.33, startDate: hours ? dates.startDate : `${dates.startDay}T00:00:00.000Z`, endDate: hours ? dates.endDate : `${dates.endDay}T00:00:00.000Z`, ...(minutes ? { duration: minutes } : {}) },
  };
};
const HOUSE = { service: 'house_sitting', sent: 'pet_sitting' };
const CASES = process.env.NEAR668_FIXTURE ? JSON.parse(fs.readFileSync(process.env.NEAR668_FIXTURE, 'utf8')) : ['EUR', 'USD'].flatMap((cur) => [
  build('garde, 2 jours, sans heure', cur, 'sitter', 79.99, { ...HOUSE, b: 12 }),
  build('garde, 2 jours, 2 animaux', cur, 'sitter', 85.99, { ...HOUSE, b: 12, pets: 2 }),
  build('garde avec heures, 2 jours et 9 h', cur, 'sitter', 119.99, { ...HOUSE, b: 12, from: 9, to: 18 }),
  build('garderie 9 h – 18 h', cur, 'sitter', 40, { service: 'day_care', from: 9, to: 18 }),
  build('promenade 1 h', cur, 'walker', 17.4, { service: 'dog_walking', from: 10, to: 11, minutes: 60 }),
  build('promenade 3 h, 2 animaux', cur, 'walker', 58.2, { service: 'dog_walking', from: 10, to: 13, minutes: 180, pets: 2 }),
]);

test.each(CASES.map((c) => [`${c.name}, ${c.cur}`, c]))('%s', async (_, c) => {
  const o = await bank.owner(c.cur);
  const p = await bank.provider(c.role, c.cur, c.role === 'walker'
    ? { extraPetRate: 5, walkRates: [{ durationMinutes: 60, basePrice: 14.5, currency: c.cur, enabled: true }] }
    : { extraPetRate: 5, dailyRate: 33.33 });
  const pets = [String(o.pet)];
  if (c.booking.petIds.length > 1) pets.push(String((await B.M.Pet.create({ ownerId: o._id, petName: 'Mina', petType: 'cat' }))._id));
  const card = must(await api.post('/pricing/estimate', o._id, 'owner', { ...c.estimate, providerId: String(p._id) }), 200);
  expect([card.direct, card.ownerTotal, card.currency]).toEqual([true, c.shown, c.cur]);
  must(await api.post(`/bookings?${c.role}Id=${p._id}`, o._id, 'owner', { ...c.booking, petIds: pets }), 201);
  const real = (await B.M.Booking.findOne({ ownerId: o._id }).lean()).pricing;
  expect([real.totalPrice, real.commission, real.netPayout, real.currency]).toEqual([card.ownerTotal, card.commission, card.providerTotal, c.cur]);
});

test('la demande publiée reste ouverte tant que la réservation directe n\'est pas payée', async () => {
  const o = await bank.owner('EUR');
  const p = await bank.provider('sitter', 'EUR', { dailyRate: 20 });
  const post = await bank.publish(o, { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', dateMode: 'exact', dayOnly: true, startDate: bank.day(10), endDate: bank.day(12), startDay: dayStr(10), endDay: dayStr(12) });
  const c = build('x', 'EUR', 'sitter', 0, { ...HOUSE, b: 12 });
  must(await api.post(`/bookings?sitterId=${p._id}`, o._id, 'owner', { ...c.booking, petIds: [String(o.pet)] }), 201);
  const d = await B.M.Post.findById(post).lean();
  expect([d.status === 'closed', !!(d.reservedBy && d.reservedBy.bookingId)]).toEqual([false, false]);
});

test.each([['gardien', 'sitter', 0], ['promeneur', 'walker', 4]])('renvoyée deux fois au même %s : une seule réservation', async (_n, role, i) => {
  const o = await bank.owner('EUR');
  const p = await bank.provider(role, 'EUR', role === 'walker' ? { walkRates: [{ durationMinutes: 60, basePrice: 14.5, currency: 'EUR', enabled: true }] } : { dailyRate: 33.33 });
  const body = { ...CASES[i].booking, petIds: [String(o.pet)] };
  const url = `/bookings?${role}Id=${p._id}`;
  const first = must(await api.post(url, o._id, 'owner', body), 201);
  const again = must(await api.post(url, o._id, 'owner', { ...body, description: 'retapée' }), 200);
  expect([again.duplicate, again.duplicatePrevented, String(again.booking.id || again.booking._id)]).toEqual([true, true, String(first.booking.id || first.booking._id)]);
  expect(await B.M.Booking.countDocuments({ ownerId: o._id })).toBe(1);
  // autres jours, ou autre prestataire : c'est une vraie deuxième réservation
  const later = build('x', 'EUR', role, 0, role === 'walker' ? { service: 'dog_walking', a: 20, from: 10, to: 11, minutes: 60 } : { ...HOUSE, a: 20, b: 22 }).booking;
  must(await api.post(url, o._id, 'owner', { ...later, petIds: [String(o.pet)] }), 201);
  expect(await B.M.Booking.countDocuments({ ownerId: o._id })).toBe(2);
});
