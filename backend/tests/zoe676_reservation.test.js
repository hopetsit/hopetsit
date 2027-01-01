// ZOE (01/01/2027, contrôle du build 676) — une réservation ENTIÈRE par candidature et une DIRECTE, par les vraies routes,
// gardien et promeneur : publier, choisir, payer, récupérer (code), rendre, confirmer, versement. Le même fichier est
// joué sur le serveur d'avant (1d05f545) et sur l'assemblé ; ZOE676_OUT écrit l'état complet, comparé ensuite ligne à ligne.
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
const { AWX } = require('./helpers667/simulations');
const bank = require('./helpers667/banc');
const { B, api, must, day } = bank;
jest.setTimeout(120000);
const OUT = [];
beforeAll(bank.start, 180000);
afterAll(async () => { if (process.env.ZOE676_OUT) fs.writeFileSync(process.env.ZOE676_OUT, JSON.stringify(OUT, null, 1)); await bank.stop(); }, 60000);

// identifiants, dates et codes changent à chaque passage : gardés par présence, pas par valeur.
const norm = (v, k = '') => {
  if (v === null || v === undefined) return v;
  if (v instanceof Date || (typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v))) return '<date>';
  if (typeof v === 'object' && v.constructor && v.constructor.name === 'ObjectId') return '<id>';
  if (typeof v === 'string' && (/^[a-f0-9]{24}$/.test(v) || /^(int|pi|rfd|tr|po)_/.test(v))) return '<id>';
  if (/code|hash|secret|number|email|name/i.test(k) && ['string', 'number'].includes(typeof v)) return '<x>';
  if (Array.isArray(v)) return v.map((x) => norm(x));
  if (typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((x) => [x, norm(v[x], x)]));
  return v;
};
const HOUSE = { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', dateMode: 'exact', startDate: day(40), endDate: day(42) };
const WALK = { serviceTypes: ['dog_walking'], serviceLocation: 'pickup', walkDurationMinutes: 30, dateMode: 'exact', startDate: day(40), endDate: day(40) };
const walkRates = [{ durationMinutes: 30, basePrice: 12, currency: 'EUR', enabled: true }];

test.each([['sitter', 'candidature'], ['sitter', 'directe'], ['walker', 'candidature'], ['walker', 'directe']])('%s · %s : de la demande au versement', async (role, via) => {
  const steps = [];
  const o = await bank.owner('EUR');
  const p = await bank.provider(role, 'EUR', role === 'sitter' ? { dailyRate: 20 } : { walkRates });
  const want = role === 'sitter' ? HOUSE : WALK;
  const postId = await bank.publish(o, want);
  // une AUTRE demande du même propriétaire, à d'autres dates : elle ne doit jamais bouger.
  const otherId = await bank.publish(o, { ...want, startDate: day(90), endDate: day(role === 'sitter' ? 92 : 90) });
  let id;
  const snap = async (label) => {
    await bank.wait(350);
    const [b, post, other, apps, tx, inv, prov] = await Promise.all([
      B.M.Booking.findById(id).lean(), B.M.Post.findById(postId).lean(), B.M.Post.findById(otherId).lean(), B.M.Application.find({ ownerId: o._id }).lean(),
      B.M.WalletTransaction.find({ bookingId: id }).lean(), B.M.Invoice.find({ bookingId: id }).lean(), (role === 'walker' ? B.M.Walker : B.M.Sitter).findById(p._id).select('walletBalance walletCurrency').lean()]);
    expect(other.status).toBe('open'); expect((other.reservedBy || {}).bookingId || null).toBeNull();
    steps.push({ label, booking: norm(b), post: { status: post.status, closedReason: post.closedReason || null, reserved: !!(post.reservedBy && post.reservedBy.bookingId) }, apps: norm(apps), tx: norm(tx), inv: norm(inv), wallet: [prov.walletBalance, prov.walletCurrency] });
    return { b, post };
  };
  if (via === 'candidature') {
    const appId = await bank.applied(o, postId, p, role === 'walker' ? { duration: 30 } : {});
    must(await bank.choose(o, appId), 200);
    id = String((await bank.freshApp(appId)).bookingId);
  } else {
    const body = role === 'sitter'
      ? { serviceType: 'house_sitting', houseSittingVenue: 'owners_home', startDate: `${bank.dayStr(40)}T09:00:00.000Z`, endDate: `${bank.dayStr(42)}T09:00:00.000Z` }
      : { serviceType: 'dog_walking', duration: 30, startDate: `${bank.dayStr(40)}T09:00:00.000Z`, endDate: `${bank.dayStr(40)}T09:30:00.000Z` };
    const r = must(await api.post(`/bookings?${role}Id=${p._id}`, o._id, 'owner', { petIds: [String(o.pet)], description: 'Directe.', serviceDate: body.startDate, timeSlot: '10:00', ...body }), 201);
    id = String(r.booking.id || r.booking._id);
    const acc = await api.post(`/bookings/${id}/respond`, p._id, role, { action: 'accept' });
    if (acc.status === 404) await B.M.Booking.updateOne({ _id: id }, { $set: { status: 'accepted' } }); else must(acc, 200);
  }
  await snap('à payer');
  const pay = must(await api.post(`/bookings/${id}/create-payment-intent`, o._id, 'owner'), 200);
  steps.push({ label: 'intention', amount: pay.amount, commission: pay.commissionAmount, net: pay.netSitterAmount, currency: pay.currency });
  AWX.intents[pay.paymentIntentId].status = 'SUCCEEDED';
  must(await api.post(`/bookings/${id}/confirm-payment/${pay.paymentIntentId}`, o._id, 'owner'), 200);
  for (let i = 0; i < 30 && !(await B.M.Invoice.findOne({ bookingId: id }).lean()); i += 1) await bank.wait(100); // eslint-disable-line no-await-in-loop
  const paid = await snap('payée');
  expect(paid.b.paymentStatus).toBe('paid'); expect(paid.post.status).toBe('open'); expect(!!paid.post.reservedBy.bookingId).toBe(true);
  // le jour arrive
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  const ago = new Date(Date.now() - 3 * 3600000).toISOString();
  await B.M.Booking.updateOne({ _id: id }, { $set: { date: ago, startDate: ago, serviceDay: today, endDay: today } });
  const code = (await B.M.Booking.findById(id).select('+handoverCode').lean()).handoverCode;
  expect(String(code)).toMatch(/^\d{4,6}$/);
  const wrong = await api.post(`/bookings/${id}/service/start`, p._id, role, { code: String(code) === '0000' ? '1111' : '0000', lat: 48.85, lng: 2.35 });
  steps.push({ label: 'mauvais code', status: wrong.status, code: wrong.body.code });
  expect(wrong.status).toBeGreaterThanOrEqual(400);
  const st = await api.post(`/bookings/${id}/service/start`, p._id, role, { code: String(code), lat: 48.85, lng: 2.35 });
  steps.push({ label: 'récupération', status: st.status, code: st.body.code || null }); must(st, 200);
  expect((await snap('en garde')).post.status).toBe('open'); // en cours : jamais fermée
  must(await api.post(`/bookings/${id}/service/complete`, p._id, role, { code: String(code), lat: 48.85, lng: 2.35 }), 200);
  expect((await snap('rendue')).post.status).toBe('open'); // pas encore confirmée : jamais fermée
  must(await api.post(`/bookings/${id}/service/confirm`, o._id, 'owner'), 200);
  const end = await snap('confirmée');
  expect(end.b.confirmationStatus).toBe('confirmed');
  OUT.push({ role, via, steps, fin: { demande: end.post.status, portefeuille: steps[steps.length - 1].wallet } });
});
