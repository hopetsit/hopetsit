// 01/01/2027 (ZOE, recontrôle du 677) — « LA DEMANDE FAIT FOI TANT QUE RIEN N'EST PAYÉ », attaquée par le chemin de l'argent.
// Pour chaque cas, après un paiement simulé : lieu de la réservation = lieu de la demande ; montant débité = prix du moteur pour
// CETTE demande (ou le prix convenu encore valable) ; et l'adresse montrée à chacun est celle du lieu, aucune autre.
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
const ESSAIS = [];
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

describe('candidature en attente', () => {
  test.each([['at_sitter', CHEZ_MOI, CHEZ_LUI], ['at_owner', CHEZ_LUI, CHEZ_MOI]])('le lieu devient %s : lieu, prix et adresse ensemble', async (lieu, avant, apres) => {
    const w = await start({ place: avant }); await change(w.o, w.postId, apres); await choose(w); expect(await facts(w)).toEqual(want(lieu));
  });
  test('deux changements de suite (aller, retour) : on revient exactement au départ', async () => {
    const w = await start(); await change(w.o, w.postId, CHEZ_LUI); await change(w.o, w.postId, CHEZ_MOI); await choose(w); expect(await facts(w)).toEqual(want('at_owner'));
  });
  test('deux changements LANCÉS ENSEMBLE, puis le choix : lieu et prix vont ensemble', async () => {
    const w = await start(); const r = await Promise.all([patch(w.o, w.postId, CHEZ_LUI), patch(w.o, w.postId, CHEZ_MOI)]); expect(r.map((x) => x.status)).toEqual([200, 200]);
    await choose(w); const lieu = (await P(w.postId)).serviceLocation; expect(await facts(w)).toEqual(want(lieu));
  });
  test('changement et choix LANCÉS ENSEMBLE : lieu et prix vont ensemble', async () => {
    const w = await start(); await Promise.all([bank.choose(w.o, w.a), patch(w.o, w.postId, CHEZ_LUI)]); await bank.wait(300); if ((await A(w.a)).status !== 'accepted') await choose(w);
    const f = await facts(w); expect([f.debite, f.lui]).toEqual([PRIX[f.reservation], [f.reservation, f.reservation === 'at_sitter' ? HOME.p : HOME.owner]]);
  });
  test('N1 : l\'écran court de l\'app (edit_post_screen.dart) n\'envoie que `houseSittingVenue` : le lieu suit aussi', async () => {
    const w = await start(); await change(w.o, w.postId, { body: 'Garde de test.', houseSittingVenue: 'sitters_home' }); await choose(w); expect(await facts(w)).toEqual(want('at_sitter'));
  });
  test('N1 : seul `serviceLocation` est envoyé : le prix suit aussi', async () => {
    const w = await start({ place: CHEZ_LUI }); await change(w.o, w.postId, { serviceLocation: 'at_owner' }); await choose(w); expect(await facts(w)).toEqual(want('at_owner'));
  });
});

describe('prix proposé', () => {
  test('contre-proposition EN COURS, le lieu change : elle tombe ; « oui » trop tard ne change rien', async () => {
    const w = await start(); expect((await offer(w.o, w.a, 60)).status).toBeLessThan(300); await change(w.o, w.postId, CHEZ_LUI);
    const late = await answer(w.p, w.a, 'accept'); expect(late.status).toBeGreaterThanOrEqual(400); await choose(w); expect(await facts(w)).toEqual(want('at_sitter'));
  });
  test('prix CONVENU pour « chez moi », puis « chez le gardien » : l\'accord tombe, prix du nouveau lieu', async () => {
    const w = await start(); await offer(w.o, w.a, 60); must(await answer(w.p, w.a, 'accept'), 200); expect((await A(w.a)).pricing.totalPrice).toBe(60);
    await change(w.o, w.postId, CHEZ_LUI); await choose(w); expect(await facts(w)).toEqual(want('at_sitter'));
  });
  test('prix CONVENU, candidat choisi, pas payé, puis « chez le gardien » : même chose sur la réservation', async () => {
    const w = await start(); await offer(w.o, w.a, 60); must(await answer(w.p, w.a, 'accept'), 200); await choose(w); const r = await change(w.o, w.postId, CHEZ_LUI);
    expect(r.chosenRepriced667).toMatchObject({ before: 60, after: 48, updated: true }); expect(await facts(w)).toEqual(want('at_sitter'));
  });
  test('prix CONVENU, puis seulement les notes : l\'accord tient, le lieu aussi', async () => {
    const w = await start(); await offer(w.o, w.a, 60); must(await answer(w.p, w.a, 'accept'), 200); await change(w.o, w.postId, { notes: 'Il dort', ...CHEZ_MOI }); await choose(w); expect(await facts(w)).toEqual(want('at_owner', 60));
  });
  test('le prix du PRESTATAIRE (« mon prix »), puis le lieu change : son prix tombe aussi', async () => {
    const w = await start(); const r = await api.post(`/applications/${w.a}/my-price`, w.p._id, 'sitter', { net: 55 }); expect(r.status).toBeLessThan(300); await require('../src/services/providerPrice665'); await change(w.o, w.postId, CHEZ_LUI); await choose(w); expect(await facts(w)).toEqual(want('at_sitter'));
  });
});

describe('candidat choisi', () => {
  test('pas payé, une page de paiement ouverte à l\'ancien prix : elle est fermée, un seul paiement, au bon prix', async () => {
    const w = await start({ second: true }); await choose(w); const old = must((await openPay(w)).r, 200).paymentIntentId; await change(w.o, w.postId, CHEZ_LUI);
    expect(AWX.intents[old].status).toBe('CANCELLED'); expect((await A(w.b)).pricing.totalPrice).toBe(48); expect(await facts(w)).toEqual(want('at_sitter'));
  });
  test('un premier choix puis un autre, puis le lieu change : le second paie le bon prix, le premier ne montre plus rien', async () => {
    const w = await start({ second: true }); await choose(w); const first = String((await A(w.a)).bookingId); await choose(w, w.b); await change(w.o, w.postId, CHEZ_LUI);
    expect((await B.M.Booking.findById(first).lean()).status).toBe('cancelled'); expect((await api.post(`/bookings/${first}/create-payment-intent`, w.o._id, 'owner')).status).toBeGreaterThanOrEqual(400);
    expect(await facts(w, w.b, w.q)).toEqual(want('at_sitter', 48, HOME.q));
    const d = (await api.get(`/bookings/${first}`, w.p._id, 'sitter')).body; expect(JSON.stringify((d.booking || d).meeting661 || null)).not.toMatch(/rue/);
  });
  test.each([['PENDING', 409, 'PAYMENT_IN_PROGRESS'], ['SUCCEEDED', 409, 'POST_PAID_LOCKED']])('paiement %s chez Airwallex, pas encore noté chez nous : changement refusé, rien ne bouge', async (st, code, why) => {
    const w = await start(); await choose(w); const { id, r } = await openPay(w); AWX.intents[must(r, 200).paymentIntentId].status = st; const x = await patch(w.o, w.postId, CHEZ_LUI);
    const b = await B.M.Booking.findById(id).lean(); expect([x.status, [why, 'PAYMENT_IN_PROGRESS'].includes(x.body.code), b.serviceLocation, b.pricing.totalPrice, (await P(w.postId)).serviceLocation, (await A(w.a)).serviceLocation]).toEqual([code, true, 'at_owner', 72, 'at_owner', 'at_owner']);
  });
  test('payé : refusé, chacun garde la bonne adresse', async () => {
    const w = await start(); await choose(w); expect(await facts(w)).toEqual(want('at_owner')); const x = await patch(w.o, w.postId, CHEZ_LUI); expect([x.status, x.body.code, (await P(w.postId)).serviceLocation]).toEqual([409, 'POST_PAID_LOCKED', 'at_owner']);
  });
  test('N1 : l\'écran court (`houseSittingVenue` seul), candidat déjà choisi : le lieu suit le prix', async () => {
    const w = await start(); await choose(w); await change(w.o, w.postId, { body: 'Garde de test.', houseSittingVenue: 'sitters_home' }); expect(await facts(w)).toEqual(want('at_sitter'));
  });
});

describe('changer le lieu et ouvrir le paiement AU MÊME INSTANT', () => {
  test.each([1, 2, 3, 4])('essai %s : ce qui est débité est le prix de la réservation, le lieu et l\'adresse vont avec', async (k) => {
    const w = await start(); await choose(w); const [x, y] = await Promise.all(k % 2 ? [patch(w.o, w.postId, CHEZ_LUI), openPay(w)] : [openPay(w), patch(w.o, w.postId, CHEZ_LUI)]); const [ch, pay] = k % 2 ? [x, y] : [y, x];
    expect([200, 409]).toContain(ch.status); expect([200, 409, 423, 503]).toContain(pay.r.status); await bank.wait(300); const f = await facts(w); ESSAIS.push([ch.status, pay.r.status, f.demande, f.reservation, f.debite].join(' '));
    expect({ prix: f.debite, lui: f.lui, elle: f.elle, demande: f.demande }).toEqual({ prix: PRIX[f.reservation], lui: want(f.reservation).lui, elle: want(f.reservation).elle, demande: f.reservation });
  });
});
test.failing('CONSTAT, après le 677 : le candidat DÉJÀ CHOISI n\'est prévenu ni du nouveau lieu ni de son nouveau prix (60 € → 40 €)', async () => {
  const w = await start(); await choose(w); await bank.wait(300); const n = () => B.M.Notification.countDocuments({ recipientId: w.p._id }); const before = await n(); await change(w.o, w.postId, CHEZ_LUI); await bank.wait(600);
  expect((await A(w.a)).pricing.netPayout).toBe(40); expect(await n()).toBeGreaterThan(before);
});

describe('candidature refusée, retirée, demande effacée', () => {
  test('refusée puis le lieu change : elle ne bouge pas, et ne peut pas être payée', async () => {
    const w = await start(); must(await api.post(`/applications/${w.a}/respond`, w.o._id, 'owner', { action: 'reject' }), 200); await change(w.o, w.postId, CHEZ_LUI);
    const a = await A(w.a); expect([a.status, a.serviceLocation, a.bookingId ?? null]).toEqual(['rejected', 'at_owner', null]);
    const again = await bank.choose(w.o, w.a); if (again.status === 200) expect(await facts(w)).toEqual(want('at_sitter')); else expect(again.status).toBeGreaterThanOrEqual(400);
  });
  test('un premier choix lâché (donc refusé), le lieu change, puis on y revient : soit refusé, soit tout est au nouveau lieu', async () => {
    const w = await start({ second: true }); await choose(w); await choose(w, w.b); await change(w.o, w.postId, CHEZ_LUI); const r = await bank.choose(w.o, w.a);
    if (r.status === 200) expect(await facts(w)).toEqual(want('at_sitter')); else expect([r.status >= 400, (await A(w.a)).status]).toEqual([true, 'rejected']);
  });
  test('retirée par le prestataire, puis il postule de nouveau après le changement : tout est au nouveau lieu', async () => {
    const w = await start(); must(await api.post(`/applications/${w.a}/cancel-request`, w.p._id, 'sitter'), 200); await change(w.o, w.postId, CHEZ_LUI);
    const r = await bank.apply(w.o, w.postId, w.p, { houseSittingVenue: 'sitters_home' }); expect([200, 201, 409]).toContain(r.status); if (r.status === 409) return; w.a = String(r.body.application.id || r.body.application._id); await choose(w); expect(await facts(w)).toEqual(want('at_sitter'));
  });
  test('demande effacée par la vraie route : aucun paiement possible ensuite', async () => {
    const w = await start(); await change(w.o, w.postId, CHEZ_LUI); const d = await require('supertest')(B.app).delete(`${bank.API}/posts/${w.postId}`).set(bank.hdr(w.o._id, 'owner')); expect(d.status).toBe(200);
    expect((await bank.choose(w.o, w.a)).status).toBeGreaterThanOrEqual(400); expect(await B.M.Booking.countDocuments({ ownerId: w.o._id })).toBe(0);
  });
});

describe('balade', () => {
  const walk = (extra) => ({ serviceTypes: ['dog_walking'], walkDurationMinutes: 30, dateMode: 'exact', startDate: day(40), endDate: day(40), ...extra }); const PARC = { serviceLocation: 'meeting_point', meetingPoint: 'Parc Monceau' };
  const cost = 14.4;
  test.each([['en attente', false], ['choisi, pas payé', true]])('%s : chez moi → point de rendez-vous : l\'adresse privée ne sort plus', async (_n, chosen) => {
    const w = await start({ role: 'walker', post: walk({ serviceLocation: 'pickup' }) }); if (chosen) await choose(w); await change(w.o, w.postId, PARC); if (!chosen) await choose(w); expect(await facts(w)).toEqual(want('meeting_point', cost, 'Parc Monceau'));
  });
  test.each([['en attente', false], ['choisi, pas payé', true]])('%s : point de rendez-vous → chez moi : l\'ancien point a disparu', async (_n, chosen) => {
    const w = await start({ role: 'walker', post: walk(PARC) }); if (chosen) await choose(w); await change(w.o, w.postId, { serviceLocation: 'pickup' }); if (!chosen) await choose(w); expect(await facts(w)).toEqual(want('pickup', cost)); expect((await B.M.Booking.findById((await A(w.a)).bookingId).lean()).meetingPoint || '').toBe('');
  });
  test('prix convenu + point de rendez-vous corrigé, candidat choisi : le prix convenu tient, le point suit', async () => {
    const w = await start({ role: 'walker', post: walk(PARC) }); await offer(w.o, w.a, 12); must(await answer(w.p, w.a, 'accept'), 200); await choose(w); await change(w.o, w.postId, { serviceLocation: 'meeting_point', meetingPoint: 'Parc Monceau, grille nord' }); expect(await facts(w)).toEqual(want('meeting_point', 12, 'Parc Monceau, grille nord'));
  });
});
afterAll(() => { if (process.env.ZOE_LISTE) console.log('ESSAIS', JSON.stringify(ESSAIS)); });
