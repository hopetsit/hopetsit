// 01/01/2027 (NEO, demande de BOB) — LE NOM DU SERVICE SUR LA FACTURE, dans la langue de la facture, pour tous les services.
// Une vraie réservation payée par les vraies routes (paiement simulé), sa vraie facture, la vraie page /invoices/:id/html.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.POSTAL_GEOCODE = 'off';
process.env.PAYMENT_ALERTS_IN_TEST = '1';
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

const { AWX } = require('./helpers667/simulations');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const bank = require('./helpers667/banc');

const { B, api, must, day } = bank;
jest.setTimeout(120000);
beforeAll(bank.start, 180000);
afterAll(bank.stop, 60000);

const LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja'];
const T = Object.fromEntries(LANGS.map((l) => [l, require(`../src/locales/${l}/invoice.json`)]));
const VISIT = { fr: 'Visite à domicile', en: 'Home visit', es: 'Visita a domicilio', de: 'Hausbesuch', it: 'Visita a domicilio', pt: 'Visita ao domicílio', pl: 'Wizyta domowa', ko: '방문 돌봄', ja: '訪問ケア' };
// clé reçue → mot attendu (clé de locales/<langue>/invoice.json, ou 'visit')
const SERVICES = {
  house_sitting: 'serviceSitting', pet_sitting: 'serviceSitting', long_stay: 'serviceSitting', sitting: 'serviceSitting', 'pet sitting': 'serviceSitting', 'House Sitting': 'serviceSitting', housesitting: 'serviceSitting',
  day_care: 'serviceDaycare', daycare: 'serviceDaycare', 'day care': 'serviceDaycare', garderie: 'serviceDaycare',
  dog_walking: 'serviceWalk', walking: 'serviceWalk', walk: 'serviceWalk', 'dog walking': 'serviceWalk', dog_walk: 'serviceWalk',
  overnight_stay: 'serviceBoarding', overnight: 'serviceBoarding', boarding: 'serviceBoarding', overnight_boarding: 'serviceBoarding',
  home_visit: 'visit', 'home visit': 'visit', drop_in: 'visit', drop_in_visit: 'visit', pet_visit: 'visit', visit: 'visit', visits: 'visit',
  truc_bidule: 'serviceSitting', '': 'serviceGeneric',
};
const ENGLISH = /home visit|long stay|overnight|day ?care|house sitting|pet sitting|dog walk/i;
const word = (l, k) => (k === 'visit' ? VISIT[l] : T[l][k]);

/** Une réservation réellement payée, puis des copies de CE document, une par service : même forme que le vrai. */
async function paid(walk = false) {
  const o = await bank.owner('EUR'); const p = await bank.provider(walk ? 'walker' : 'sitter', 'EUR', walk ? { walkRates: [{ durationMinutes: 30, basePrice: 12, currency: 'EUR', enabled: true }] } : { dailyRate: 20, hourlyRate: 5 });
  const postId = await bank.publish(o, walk ? { serviceTypes: ['dog_walking'], walkDurationMinutes: 30, dateMode: 'exact', startDate: day(40), endDate: day(40), serviceLocation: 'pickup' } : { serviceTypes: ['house_sitting'], dateMode: 'exact', startDate: day(40), endDate: day(42), serviceLocation: 'at_owner', houseSittingVenue: 'owners_home' });
  const a = await bank.applied(o, postId, p, walk ? { duration: 30 } : {}); must(await bank.choose(o, a), 200); const id = String((await B.M.Application.findById(a).lean()).bookingId);
  const pi = must(await api.post(`/bookings/${id}/create-payment-intent`, o._id, 'owner'), 200).paymentIntentId; AWX.intents[pi].status = 'SUCCEEDED'; must(await api.post(`/bookings/${id}/confirm-payment/${pi}`, o._id, 'owner'), 200); await bank.wait(800);
  return { o, booking: await B.M.Booking.findById(id).populate('ownerId sitterId walkerId').lean() };
}
const invoiceFor = async (booking, serviceType) => {
  const _id = new (require('mongoose').Types.ObjectId)(); const doc = { ...booking, _id, serviceType, airwallexPaymentIntentId: `pi_${_id}` };
  const inv = await require('../src/controllers/invoiceController').createInvoiceForBooking(doc); expect(inv).toBeTruthy(); expect(inv.ownerName).toMatch(/^Proprio/); return B.M.Invoice.findById(inv._id).lean();
};
const html = async (o, inv, l) => { const tok = jwt.sign({ id: String(o._id), role: 'owner' }, process.env.JWT_SECRET); const r = await request(B.app).get(`${bank.API}/invoices/${inv._id}/html?lang=${l}&token=${tok}`).set(bank.hdr(o._id, 'owner')).set('Authorization', `Bearer ${tok}`); expect(r.status).toBe(200); return r.text; };
const text = (h) => h.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/\s+/g, ' ');
const cell = (h) => /<tbody>\s*<tr>\s*<td>([^<]*)<\/td>/.exec(h)[1];

test('la facture de la vraie réservation payée dit « Garde »', async () => {
  const w = await paid(); const inv = await B.M.Invoice.findOne({ bookingId: w.booking._id }).lean(); expect(inv.serviceType).toBe('house_sitting'); console.log('VRAIE', JSON.stringify([inv.ownerName, inv.providerName, inv.grossAmount, inv.netPayout])); expect(cell(await html(w.o, inv, 'fr'))).toBe('Garde');
});
test('chaque service, 9 langues : le bon mot, ni clé ni anglais ; tout le reste de la facture est identique', async () => {
  const w = await paid(); const base = {}; const seen = {};
  for (const [k, want] of Object.entries(SERVICES)) {
    const inv = await invoiceFor(w.booking, k);
    for (const l of LANGS) {
      const h = await html(w.o, inv, l); const t = text(h); expect([k, l, cell(h)]).toEqual([k, l, word(l, want)]); (seen[l] = seen[l] || new Set()).add(cell(h));
      expect(t).not.toMatch(/[a-z]+_[a-z]+/); if (l !== 'en') expect(t).not.toMatch(ENGLISH);
      const rest = text(h.replace(`<td>${/<tbody>\s*<tr>\s*<td>([^<]*)<\/td>/.exec(h)[1]}</td>`, '<td>X</td>')).split(inv.invoiceNumber).join('N').split(String(inv._id)).join('I').split(String(inv.bookingId)).join('B').split(String(inv.bookingId).slice(-8).toUpperCase()).join('B').split(inv.airwallexPaymentIntentId).join('P');
      if (base[l]) expect(rest).toBe(base[l]); else base[l] = rest;
    }
  }
  console.log('MOTS', JSON.stringify(Object.fromEntries(Object.entries(seen).map(([l, s]) => [l, [...s]]))));
});
test('clé inconnue : la balade si c\'est un promeneur, la garde sinon, et un avertissement au journal', async () => {
  const w = await paid(true); const warn = jest.spyOn(require('../src/utils/logger'), 'warn').mockImplementation(() => {});
  const inv = await invoiceFor(w.booking, 'truc_bidule'); for (const l of LANGS) expect(cell(await html(w.o, inv, l))).toBe(T[l].serviceWalk);
  expect(warn.mock.calls.filter((c) => /clé de service inconnue/.test(c[0]))).toHaveLength(9); warn.mockRestore();
});
