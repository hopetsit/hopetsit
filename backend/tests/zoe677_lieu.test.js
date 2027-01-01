// 01/01/2027 (ZOE, contrôle du 677) — LE PROPRIÉTAIRE CHANGE LE LIEU APRÈS UNE CANDIDATURE, puis choisit ce candidat et paie.
// Que dit la réservation, et quelle adresse est montrée à qui ? Vraies routes, vraie base en mémoire, paiement simulé.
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
const HOME = { owner: '1 rue du Proprietaire', provider: '9 rue du Gardien' };
const listOf = (b) => b.bookings || b.data || b;

async function run({ role = 'sitter', service = 'house_sitting', first, then, rates }) {
  const o = await bank.owner('EUR', { address: HOME.owner, mobile: '0611111111' });
  const p = await bank.provider(role, 'EUR', { address: HOME.provider, mobile: '0622222222', ...rates });
  const base = role === 'walker' ? { serviceTypes: ['dog_walking'], walkDurationMinutes: 30 } : { serviceTypes: [service] };
  const postId = await bank.publish(o, { ...base, dateMode: 'exact', startDate: day(40), endDate: day(role === 'walker' ? 40 : 42), ...first });
  const appId = await bank.applied(o, postId, p, role === 'walker' ? { duration: 30 } : {});
  MAILS.length = 0; const notes0 = await B.M.Notification.countDocuments({ recipientId: p._id });
  if (then) must(await api.patch(`/posts/${postId}`, o._id, 'owner', then), 200);
  await bank.wait(400);
  const told = (await B.M.Notification.countDocuments({ recipientId: p._id })) - notes0;
  const status = (await bank.freshApp(appId)).status;
  must(await bank.choose(o, appId), 200);
  const id = String((await bank.freshApp(appId)).bookingId);
  const pay = must(await api.post(`/bookings/${id}/create-payment-intent`, o._id, 'owner'), 200);
  AWX.intents[pay.paymentIntentId].status = 'SUCCEEDED';
  must(await api.post(`/bookings/${id}/confirm-payment/${pay.paymentIntentId}`, o._id, 'owner'), 200);
  const see = async (who, r) => {
    const d = must(await api.get(`/bookings/${id}`, who._id, r), 200); const b = d.booking || d; const m = b.meeting661 || d.meeting661 || {};
    const l = listOf(must(await api.get('/bookings/my', who._id, r), 200)).find((x) => String(x.id || x._id) === id);
    const a = must(await api.get(`/bookings/${id}/agreement`, who._id, r), 200);
    return { lieu: b.serviceLocation ?? null, liste: l.serviceLocation ?? null, accord: (a.agreement || a).serviceLocation ?? null, adresse: m.address || null, chez: m.whose || null };
  };
  const post = await B.M.Post.findById(postId).lean();
  return { demande: post.serviceLocation, previentCandidat: told, candidature: status, reservation: (await B.M.Booking.findById(id).lean()).serviceLocation, proprietaire: await see(o, 'owner'), prestataire: await see(p, role) };
}
const both = (lieu, adresse, chez) => ({ proprietaire: { lieu, liste: lieu, accord: lieu, adresse, chez }, prestataire: { lieu, liste: lieu, accord: lieu, adresse, chez } });
const SIT = { rates: { dailyRate: 20 } };

test('témoin : lieu jamais changé, chez le gardien', async () => {
  const r = await run({ ...SIT, first: { serviceLocation: 'at_sitter', houseSittingVenue: 'sitters_home' } });
  expect(r).toMatchObject({ demande: 'at_sitter', reservation: 'at_sitter', ...both('at_sitter', HOME.provider, 'provider') });
});
test('« chez moi » puis « chez le gardien » après la candidature', async () => {
  const r = await run({ ...SIT, first: { serviceLocation: 'at_owner', houseSittingVenue: 'owners_home' }, then: { serviceLocation: 'at_sitter', houseSittingVenue: 'sitters_home' } });
  expect(r).toMatchObject({ demande: 'at_sitter', reservation: 'at_sitter', ...both('at_sitter', HOME.provider, 'provider') });
});
test('« chez le gardien » puis « chez moi » après la candidature', async () => {
  const r = await run({ ...SIT, first: { serviceLocation: 'at_sitter', houseSittingVenue: 'sitters_home' }, then: { serviceLocation: 'at_owner', houseSittingVenue: 'owners_home' } });
  expect(r).toMatchObject({ demande: 'at_owner', reservation: 'at_owner', ...both('at_owner', HOME.owner, 'owner') });
});
test('formulaire rapide (aucun lieu choisi) puis « chez le gardien » après la candidature', async () => {
  const r = await run({ ...SIT, service: 'pet_sitting', first: {}, then: { serviceLocation: 'at_sitter' } });
  expect(r).toMatchObject({ demande: 'at_sitter', reservation: 'at_sitter', ...both('at_sitter', HOME.provider, 'provider') });
});
test('promenade : « chez moi » puis un point de rendez-vous après la candidature', async () => {
  const r = await run({ role: 'walker', rates: { walkRates: [{ durationMinutes: 30, basePrice: 12, currency: 'EUR', enabled: true }] }, first: { serviceLocation: 'pickup' }, then: { serviceLocation: 'meeting_point', meetingPoint: 'Parc Monceau, grille nord' } });
  expect(r).toMatchObject({ demande: 'meeting_point', reservation: 'meeting_point', ...both('meeting_point', 'Parc Monceau, grille nord', 'owner') });
});

test('JAMAIS UN FAUX LIEU : demande née de la pub, lieu jamais demandé ; le propriétaire corrige seulement ses notes dans l\'app, qui renvoie le lieu enregistré', async () => {
  const o = await bank.owner('EUR'); const postId = await bank.publish(o, { serviceTypes: ['pet_sitting'], dateMode: 'exact', startDate: day(40), endDate: day(42), serviceLocation: 'at_owner', placeChosen: false }); // routes/adLeads2210
  const chosen = async () => (await B.M.Post.findById(postId).lean()).placeChosen667 === true; expect(await chosen()).toBe(false);
  must(await api.patch(`/posts/${postId}`, o._id, 'owner', { notes: 'Il dort beaucoup', serviceTypes: ['pet_sitting'], serviceLocation: 'at_owner' }), 200); // post_repository.dart, updatePost
  expect(await chosen()).toBe(false);
});
test.failing('CONSTAT, après le 677 : un prestataire qui n\'a jamais confirmé son adresse peut être choisi et payé', async () => {
  const o = await bank.owner('EUR'); const p = await bank.provider('sitter', 'EUR', { ...SIT.rates, verified: false });
  const postId = await bank.publish(o, { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', dateMode: 'exact', startDate: day(40), endDate: day(42) });
  const appId = await bank.applied(o, postId, p); must(await bank.choose(o, appId), 200); const id = String((await bank.freshApp(appId)).bookingId);
  const pay = must(await api.post(`/bookings/${id}/create-payment-intent`, o._id, 'owner'), 200); AWX.intents[pay.paymentIntentId].status = 'SUCCEEDED';
  must(await api.post(`/bookings/${id}/confirm-payment/${pay.paymentIntentId}`, o._id, 'owner'), 200);
  const w = must(await api.get('/wallet', p._id, 'sitter'), 200); expect(w.pendingEscrowTotal).toBe(0);
});
