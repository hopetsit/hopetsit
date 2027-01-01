// 01/01/2027 (ZOE, dernière passe du 677) — N1 ET SES BORDS : une garde n'a qu'UN lieu, écrit dans deux champs. Corps exacts de
// l'écran court (edit_post_screen.dart : `houseSittingVenue` seul) et du formulaire complet de l'app (nouveau `serviceLocation`,
// ANCIEN `houseSittingVenue`). Après paiement simulé : lieu, montant débité et adresse vont ensemble.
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

const { B, api, must, day } = bank;
jest.setTimeout(120000);
beforeAll(bank.start, 180000);
afterAll(bank.stop, 60000);

const HOME = { owner: '1 rue du Proprietaire', p: '9 rue du Gardien', q: '7 rue du Second' };
const RATES = { dailyRate: 20, hourlyRate: 5 };
const CHEZ_MOI = { serviceLocation: 'at_owner', houseSittingVenue: 'owners_home' }; const CHEZ_LUI = { serviceLocation: 'at_sitter', houseSittingVenue: 'sitters_home' };
// 3 jours : chez le propriétaire 3 x 20 + 20 % = 72 ; chez le gardien 2 nuits = 48.
const PRIX = { at_owner: 72, at_sitter: 48 };
const A = (id) => B.M.Application.findById(id).lean(); const P = (id) => B.M.Post.findById(id).lean();
const offers = () => require('../src/services/priceOffer2211');
const patch = async (o, id, body) => { const r = await api.patch(`/posts/${id}`, o._id, 'owner', body); await bank.wait(150); return r; };
const change = async (...a) => must(await patch(...a), 200);
const offer = async (o, id, amount) => { const r = await api.post(`/applications/${id}/price-offer`, o._id, 'owner', { amount }); await offers().effects(); return r; };
const answer = async (p, id, a) => { const r = await api.post(`/applications/${id}/price-offer/answer`, p._id, p.role, { answer: a }); await offers().effects(); return r; };
async function start({ place = CHEZ_MOI, second = false, role = 'sitter', post = null } = {}) {
  const o = await bank.owner('EUR', { address: HOME.owner, mobile: '0611111111' });
  const rates = role === 'walker' ? { walkRates: [{ durationMinutes: 30, basePrice: 12, currency: 'EUR', enabled: true }] } : RATES;
  const p = await bank.provider(role, 'EUR', { ...rates, address: HOME.p, mobile: '0622222222' });
  const postId = await bank.publish(o, post || { serviceTypes: ['house_sitting'], dateMode: 'exact', startDate: day(40), endDate: day(42), ...place });
  const a = await bank.applied(o, postId, p, role === 'walker' ? { duration: 30 } : {}); const w = { o, p, role, postId, a };
  if (second) { w.q = await bank.provider('sitter', 'EUR', { ...RATES, address: HOME.q, mobile: '0633333333' }); w.b = await bank.applied(o, postId, w.q); }
  return w;
}
const choose = async (w, a = w.a) => must(await bank.choose(w.o, a), 200);
const openPay = async (w, a = w.a) => { const id = String((await A(a)).bookingId); return { id, r: await api.post(`/bookings/${id}/create-payment-intent`, w.o._id, 'owner') }; };
/** Paie, puis dit tout ce que chacun voit. */
async function facts(w, a = w.a, who = w.p) {
  const { id, r } = await openPay(w, a); const pi = must(r, 200).paymentIntentId; AWX.intents[pi].status = 'SUCCEEDED'; must(await api.post(`/bookings/${id}/confirm-payment/${pi}`, w.o._id, 'owner'), 200);
  const b = await B.M.Booking.findById(id).lean(); const post = await P(w.postId);
  const see = async (x, role) => { const d = must(await api.get(`/bookings/${id}`, x._id, role), 200); const k = d.booking || d; const m = k.meeting661 || d.meeting661 || {}; return [k.serviceLocation ?? null, m.address || null]; };
  return { demande: post.serviceLocation, reservation: b.serviceLocation, debite: AWX.intents[pi].amount, total: b.pricing.totalPrice, lui: await see(w.o, 'owner'), elle: await see(who, w.role) };
}
const want = (lieu, prix = PRIX[lieu], adresse = lieu === 'at_sitter' ? HOME.p : HOME.owner) => ({ demande: lieu, reservation: lieu, debite: prix, total: prix, lui: [lieu, adresse], elle: [lieu, adresse] });


const ALLER = ['at_owner', 'at_sitter']; const V = { at_owner: 'owners_home', at_sitter: 'sitters_home' };
const FULL = (l) => ({ serviceLocation: l, houseSittingVenue: V[l] });
const COURT = (to) => ({ body: 'Garde de test.', houseSittingVenue: V[to] }); const COMPLET = (to, from) => ({ body: 'Garde de test.', serviceTypes: ['house_sitting'], houseSittingVenue: V[from], serviceLocation: to });
const SENS = [ALLER, [...ALLER].reverse()].flatMap(([a, b]) => [['écran court', a, b, COURT(b)], ['formulaire complet', a, b, COMPLET(b, a)]]);
const two = async (w) => { const p = await P(w.postId); return [p.serviceLocation, p.houseSittingVenue || null, p.placeChosen667 === true]; };
/** Une demande telle qu'elle est en base (anciennes, contradictoires), avec un candidat au prix du moteur pour CETTE demande. */
const inBase = async (fields, services = ['house_sitting']) => { const w = await start({ post: { serviceTypes: services, dateMode: 'exact', startDate: day(40), endDate: day(42), ...(services[0] === 'house_sitting' ? CHEZ_MOI : { serviceLocation: 'at_owner', placeChosen: false }) } });
  await B.M.Post.collection.updateOne({ _id: (await P(w.postId))._id }, { $set: fields }); const p = await P(w.postId); await B.M.Application.collection.updateOne({ _id: (await A(w.a))._id }, { $set: { serviceLocation: p.serviceLocation, houseSittingVenue: p.houseSittingVenue || null } });
  await require('../src/services/applicationRepricing620').repriceAfterServiceChange(p, { notify: false }); return w; };

describe.each(SENS)('%s : %s → %s', (_n, from, to, body) => {
  test('en attente', async () => { const w = await start({ place: FULL(from) }); await change(w.o, w.postId, body); expect(await two(w)).toEqual([to, V[to], true]); await choose(w); expect(await facts(w)).toEqual(want(to)); });
  test('choisi, pas payé', async () => { const w = await start({ place: FULL(from) }); await choose(w); await change(w.o, w.postId, body); expect(await facts(w)).toEqual(want(to)); });
  test('payé : refusé, rien ne bouge', async () => { const w = await start({ place: FULL(from) }); await choose(w); expect(await facts(w)).toEqual(want(from)); const r = await patch(w.o, w.postId, body); expect([r.status, r.body.code, ...(await two(w))]).toEqual([409, 'POST_PAID_LOCKED', from, V[from], true]); });
});

describe('ancien champ vide (demande publiée par l\'app : `pet_sitting`, `serviceLocation` seul)', () => {
  test.each(SENS.map(([n, a, b]) => [n, a, b]))('%s : %s → %s', async (n, from, to) => {
    const w = await start({ post: { serviceTypes: ['pet_sitting'], dateMode: 'exact', startDate: day(40), endDate: day(42), serviceLocation: from } }); expect(await two(w)).toEqual([from, null, true]);
    await change(w.o, w.postId, n === 'écran court' ? COURT(to) : { serviceTypes: ['pet_sitting'], serviceLocation: to }); expect((await two(w))[0]).toBe(to); await choose(w); expect(await facts(w)).toEqual(want(to));
  });
});

describe('« chez l\'un ou l\'autre » (`both`)', () => {
  const court = async (service, to) => {
    const w = await inBase({ serviceLocation: 'both', houseSittingVenue: to === 'at_sitter' ? 'owners_home' : 'sitters_home', placeChosen667: null }, [service]); await change(w.o, w.postId, COURT(to)); await choose(w); const f = await facts(w);
    expect({ debite: f.debite, adresseLui: f.lui[1], adresseElle: f.elle[1] }).toEqual({ debite: PRIX[to], adresseLui: want(to).lui[1], adresseElle: want(to).elle[1] });
  };
  test.each(ALLER)('both → %s : lieu précis, prix et adresse ensemble, choisi', async (to) => { const w = await inBase({ serviceLocation: 'both', houseSittingVenue: 'owners_home', placeChosen667: null }); await change(w.o, w.postId, COMPLET(to, 'at_owner')); expect(await two(w)).toEqual([to, V[to], true]); await choose(w); expect(await facts(w)).toEqual(want(to)); });
  test.each([['house_sitting', 'at_owner'], ['house_sitting', 'at_sitter'], ['pet_sitting', 'at_owner']])('both, %s, écran court → %s : le prix et l\'adresse disent la même maison', court);
  test.failing('CONSTAT : both, pet_sitting, écran court → chez le gardien : 48 € débités, adresse du propriétaire', () => court('pet_sitting', 'at_sitter'));
  test.each(ALLER)('%s → both : le prix et l\'adresse disent la même maison', async (from) => { const w = await start({ place: FULL(from) }); await change(w.o, w.postId, { serviceLocation: 'both', houseSittingVenue: V[from] }); expect((await two(w))[0]).toBe('both'); await choose(w); const f = await facts(w); expect([f.debite, f.lui[1], f.elle[1]]).toEqual([PRIX[from], want(from).lui[1], want(from).elle[1]]); });
});

describe('demande DÉJÀ contradictoire en base', () => {
  const BAD = [['at_owner', 'sitters_home'], ['at_sitter', 'owners_home']];
  test.each(BAD)('%s / %s : une modification qui ne parle pas du lieu n\'y touche pas et n\'invente aucun choix', async (serviceLocation, houseSittingVenue) => {
    const w = await inBase({ serviceLocation, houseSittingVenue, placeChosen667: null }); await change(w.o, w.postId, { notes: 'Il dort' }); expect(await two(w)).toEqual([serviceLocation, houseSittingVenue, false]);
  });
  test.each(BAD)('%s / %s : le formulaire complet renvoie les deux tels quels (notes corrigées) : d\'accord, prix compris, et pas « choisi »', async (serviceLocation, houseSittingVenue) => {
    const w = await inBase({ serviceLocation, houseSittingVenue, placeChosen667: null }); await change(w.o, w.postId, { notes: 'Il dort', serviceLocation, houseSittingVenue }); expect(await two(w)).toEqual([serviceLocation, V[serviceLocation], false]); await choose(w);
    const f = await facts(w); expect([f.debite, f.reservation]).toEqual([PRIX[serviceLocation], serviceLocation]);
  });
  test.each(BAD)('%s / %s : l\'écran court, texte corrigé seulement (il renvoie l\'ancien champ) : d\'accord, prix compris', async (serviceLocation, houseSittingVenue) => {
    const w = await inBase({ serviceLocation, houseSittingVenue, placeChosen667: null }); await change(w.o, w.postId, { body: 'Texte corrigé.', houseSittingVenue }); const [l, v] = await two(w); expect(V[l]).toBe(v); await choose(w); expect(await facts(w)).toEqual(want(l));
  });
  const intact = async (serviceLocation, houseSittingVenue) => { const w = await inBase({ serviceLocation, houseSittingVenue, placeChosen667: true }); await choose(w); const f = await facts(w); expect([f.debite, f.lui[1], f.elle[1]]).toEqual([PRIX[f.reservation], want(f.reservation).lui[1], want(f.reservation).elle[1]]); };
  test('at_sitter / owners_home, personne n\'y touche : prix et adresse disent la même maison', () => intact('at_sitter', 'owners_home'));
  test.failing('CONSTAT : at_owner / sitters_home, personne n\'y touche : 48 € débités, adresse du propriétaire', () => intact('at_owner', 'sitters_home'));
});

test('valeurs inconnues : ignorées, lieu, prix et choix ne bougent pas', async () => {
  for (const body of [{ serviceLocation: 'sur_la_lune' }, { serviceLocation: 'pickup' }, { serviceLocation: '' }, { serviceLocation: null }, { serviceLocation: { $gt: '' } }]) {
    const w = await inBase({ placeChosen667: null }); await change(w.o, w.postId, body); expect([body, await two(w)]).toEqual([body, ['at_owner', 'owners_home', false]]);
  }
  for (const houseSittingVenue of ['sur_la_lune', '', null, { $gt: '' }]) { const w = await start({ place: FULL('at_sitter') }); await change(w.o, w.postId, { houseSittingVenue }); const [l] = await two(w); expect(l).toBe('at_sitter'); await choose(w); expect(await facts(w)).toEqual(want('at_sitter')); }
  const w = await start(); await change(w.o, w.postId, { serviceLocation: 'sur_la_lune', houseSittingVenue: 'sitters_home' }); await choose(w); expect(await facts(w)).toEqual(want('at_sitter'));
});

describe('CRÉATION', () => {
  const create = async (services, place, extra = {}) => { const w = await start({ post: { serviceTypes: services, dateMode: 'exact', startDate: day(40), endDate: day(42), ...place, ...extra } }); return two(w); };
  test('un seul champ, ou les deux corps que nos écrans envoient : jamais contradictoires', async () => {
    expect({ app: [await create(['pet_sitting'], { serviceLocation: 'at_owner' }), await create(['pet_sitting'], { serviceLocation: 'at_sitter' })], site: [await create(['house_sitting'], FULL('at_owner')), await create(['house_sitting'], FULL('at_sitter')), await create(['house_sitting'], { serviceLocation: 'both', houseSittingVenue: 'owners_home' })], pub: await create(['house_sitting'], FULL('at_owner'), { placeChosen: false }), ancien: [await create(['house_sitting'], { houseSittingVenue: 'sitters_home' }), await create(['pet_sitting'], { houseSittingVenue: 'sitters_home' })] })
      .toEqual({ app: [['at_owner', null, true], ['at_sitter', null, true]], site: [['at_owner', 'owners_home', true], ['at_sitter', 'sitters_home', true], ['both', 'owners_home', true]], pub: ['at_owner', 'owners_home', false], ancien: [['at_sitter', 'sitters_home', true], ['at_sitter', 'sitters_home', true]] });
  });
  test.failing.each([['at_owner', 'sitters_home'], ['at_sitter', 'owners_home']])('CONSTAT : deux champs contraires envoyés à la création (%s / %s, aucun écran ne le fait) sont enregistrés tels quels', async (serviceLocation, houseSittingVenue) => {
    const [l, v] = await create(['house_sitting'], { serviceLocation, houseSittingVenue }); expect(V[l]).toBe(v);
  });
});
