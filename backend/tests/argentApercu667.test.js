// 667 (17/12/2026) — L'APERÇU DU NOUVEAU TOTAL AVANT UN CHANGEMENT DE DATES EST EXACT, et LE NOMBRE D'ANIMAUX d'une demande se
// modifie tant que rien n'est payé, sans toucher au prix. Vraie application, base en mémoire ; aucun argent, aucun réseau.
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

const { AWX } = require('./helpers667/simulations');
const bank = require('./helpers667/banc');
const { B, api, must, day } = bank;

jest.setTimeout(120000);
beforeAll(async () => { process.env.DAY_RULE_667_FROM = '2026-01-01T00:00:00Z'; await bank.start(); }, 180000);
afterAll(async () => { delete process.env.DAY_RULE_667_FROM; await bank.stop(); }, 60000);
const stay = (a, b) => ({ dateMode: 'exact', dayOnly: true, startDate: day(a), endDate: day(b), startDay: bank.dayStr(a), endDay: bank.dayStr(b) });
const HOME = { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home' };

describe.each(['EUR', 'USD'])('%s — aperçu avant un changement de dates', (cur) => {
  // gardien à 33,33 (et 200 par semaine) ; son profil passe à 40 après la candidature : le tarif ANNONCÉ reste
  test.each([
    ['Top 15 %, 2 → 5 jours', { isTopSitter: true }, 5, 0.15],
    ['Top 15 %, 2 → 9 jours (tarif semaine)', { isTopSitter: true }, 9, 0.15],
    ['20 %, 2 → 5 jours', {}, 5, 0.2],
  ])('%s : même total au centime que la candidature enregistrée', async (name, extra, n, fee) => {
    const o = await bank.owner(cur);
    const p = await bank.provider('sitter', cur, { dailyRate: 33.33, weeklyRate: 200, ...extra });
    const post = await bank.publish(o, { ...HOME, ...stay(40, 42) });
    const app = await bank.applied(o, post, p);
    await B.M.Sitter.updateOne({ _id: p._id }, { $set: { dailyRate: 40 } });
    const next = stay(40, 40 + n);
    const ask = { serviceType: 'house_sitting', rate: 33.33, providerId: String(p._id), providerRole: 'sitter', post: { ...HOME, ...next } };
    const preview = must(await api.post('/pricing/estimate', o._id, 'owner', ask), 200);
    expect([preview.commissionRate, preview.currency, preview.quantity]).toEqual([fee, cur, n]);
    must(await api.patch(`/posts/${post}`, o._id, 'owner', next), 200);
    const real = (await bank.freshApp(app)).pricing;
    expect([preview.unitTotal, preview.commission, preview.ownerTotal]).toEqual([real.netPayout, real.commission, real.totalPrice]);
    expect(real.commissionRate).toBe(fee);
  });
  test('sans prestataire précisé : 20 %, comme avant', async () => {
    const o = await bank.owner(cur);
    expect(must(await api.post('/pricing/estimate', o._id, 'owner', { serviceType: 'house_sitting', rate: 20, currency: cur, post: { ...HOME, ...stay(40, 42) } }), 200)).toMatchObject({ commissionRate: 0.2, ownerTotal: 48, currency: cur });
  });
});

test('promeneur Top : 15 % aussi quand le tarif annoncé est donné', async () => {
  const o = await bank.owner('EUR');
  const w = await bank.provider('walker', 'EUR', { isTopWalker: true, walkRates: [{ durationMinutes: 30, basePrice: 12, currency: 'EUR', enabled: true }] });
  const r = must(await api.post('/pricing/estimate', o._id, 'owner', { serviceType: 'dog_walking', rate: 12, providerId: String(w._id), providerRole: 'walker', post: { serviceTypes: ['dog_walking'], walkDurationMinutes: 30, ...stay(40, 42) } }), 200);
  expect([r.quantity, r.unitTotal, r.commission, r.ownerTotal]).toEqual([3, 36, 5.4, 41.4]);
});

describe('nombre d\'animaux', () => {
  const seen = async (o, p, post, app, conv) => {
    const mine = must(await api.get('/posts/my', o._id, 'owner'), 200);
    const ctx = (who, role) => api.get(`/conversations/${conv}/context0812`, who, role).then((r) => must(r, 200).context);
    return {
      annonce: (mine.posts || mine).find((x) => String(x.id || x._id) === post).animalCount,
      candidat: (await bank.rowOf(p._id, 'sitter', app)).animalCount,
      proprietaire: (await bank.rowOf(o._id, 'owner', app)).animalCount,
      chatProprietaire: (await ctx(o._id, 'owner')).animalCount,
      chatGardien: (await ctx(p._id, 'sitter')).animalCount,
    };
  };
  const all = (n) => ({ annonce: n, candidat: n, proprietaire: n, chatProprietaire: n, chatGardien: n });

  test.each(['put', 'patch'])('%s /posts/:id : visible partout, prix inchangé, y compris candidat choisi ; payé = refusé', async (method) => {
    const o = await bank.owner('EUR'); const p = await bank.provider('sitter', 'EUR', { dailyRate: 20 });
    const post = await bank.publish(o, { ...HOME, ...stay(40, 42) });
    const app = await bank.applied(o, post, p);
    const conv = String((await require('../src/models/Conversation').create({ ownerId: o._id, sitterId: p._id }))._id);
    const edit = (n, who = o) => api.as('23.1.667+667', method, `/posts/${post}`, who._id, 'owner', { animalCount: n });
    expect(await seen(o, p, post, app, conv)).toEqual(all(1));
    const before = (await bank.freshApp(app)).pricing;
    const r = must(await edit(3), 200);
    expect(r.post.animalCount).toBe(3);
    expect([r.repricedApplications, r.dayRuleChanged667, r.chosenRepriced667]).toEqual([undefined, undefined, undefined]);
    expect(await seen(o, p, post, app, conv)).toEqual(all(3));
    expect((await bank.freshApp(app)).pricing).toEqual(before);

    must(await bank.choose(o, app), 200); // choisi, pas payé : encore modifiable
    const bk = await bank.bookingOfApp(app);
    must(await edit(2), 200);
    expect(await seen(o, p, post, app, conv)).toEqual(all(2));
    const after = await B.M.Booking.findById(bk._id).lean();
    expect([after.pricing, after.airwallexPaymentIntentId, after.status]).toEqual([bk.pricing, bk.airwallexPaymentIntentId, 'agreed']);

    expect((await edit(5, await bank.owner('EUR'))).status).toBe(403); // la demande d'un autre
    AWX.intents[bk.airwallexPaymentIntentId].status = 'SUCCEEDED';
    must(await api.post(`/bookings/${bk._id}/confirm-payment/${bk.airwallexPaymentIntentId}`, o._id, 'owner'), 200);
    const no = await edit(4);
    expect([no.status, no.body.code]).toEqual([409, 'POST_PAID_LOCKED']);
    expect((await B.M.Post.findById(post).lean()).animalCount).toBe(2);
  });
});
