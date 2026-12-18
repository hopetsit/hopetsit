// 667 (17/12/2026, décision de Daniel : « tu convertis 3 € dans la devise qu'il faut selon le pays ») — PRIX DE LA
// VÉRIFICATION D'IDENTITÉ : le montant affiché = le montant débité = celui du profil, de l'e-mail interne et de l'admin.
// Les apps ≤ 666 écrivent « 3 € » en dur : elles restent à 3 EUR. Aucun argent, aucun réseau.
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
const rates = require('../src/utils/eurRates667');
const { B, api, must } = bank;

jest.setTimeout(120000);
const KEYS = ['PERSONA_API_KEY', 'PERSONA_TEMPLATE_ID'];
beforeAll(async () => { KEYS.forEach((k) => { process.env[k] = 'test'; }); await bank.start(); }, 180000);
afterEach(() => { delete process.env.EUR_RATES_667; delete process.env.KYC_LOCAL_PRICE_667; });
afterAll(async () => { KEYS.forEach((k) => { delete process.env[k]; }); await bank.stop(); }, 60000);

const NEW = '23.1.667+667'; const OLD = '23.1.665+666';
const status = async (p, v = NEW) => must(await api.as(v, 'get', '/kyc/status', p._id, p.role), 200);
const start = (p, v = NEW, body = {}) => api.as(v, 'post', '/kyc/initiate-payment', p._id, p.role, body);
const doc = (p) => (p.role === 'walker' ? B.M.Walker : B.M.Sitter).findById(p._id).lean();
const norm = (s) => String(s).replace(/[  ]/g, ' ');

// 3 € aux cours de la BCE du 17/12/2026 ; texte dans la langue du compte
test.each([
  ['EUR', 3, '3 €'], ['USD', 3.21, '$3.21'], ['GBP', 2.52, '£2.52'], ['CHF', 2.79, '2,79 CHF'], ['KRW', 4321, '₩4,321'], ['JPY', 518, '¥518'],
])('%s : %s affiché, débité, enregistré, dans l\'e-mail et dans l\'admin', async (cur, amount, text) => {
  const p = await bank.provider(cur === 'GBP' ? 'walker' : 'sitter', cur, cur === 'GBP' ? {} : { dailyRate: 20 });
  const s = await status(p);
  expect([s.price, s.currency, norm(s.priceText).replace('￥', '¥')]).toEqual([amount, cur, text]);
  const r = must(await start(p), 201);
  expect([r.amount, r.currency, r.priceText]).toEqual([s.price, s.currency, s.priceText]);
  const pi = AWX.intents[r.paymentIntent.id];
  expect([pi.amount, pi.currency]).toEqual([amount, cur]);
  MAILS.length = 0;
  pi.status = 'SUCCEEDED';
  must(await api.as(NEW, 'post', '/kyc/confirm-payment', p._id, p.role), 200);
  expect(await doc(p)).toMatchObject({ kycStatus: 'pending_verification', kycPaidAmount: amount, kycPaidCurrency: cur });
  const alerts = require('../src/services/paymentAlert0410');
  await alerts.flushPaymentAlerts();
  expect(MAILS.find((m) => /💰/.test(m.subject)).subject).toContain(alerts.money(amount, cur));
  const line = must(await api.get('/admin/payments?limit=1000', 'admin'), 200).payments.find((x) => x._id === `kyc_${p._id}`);
  expect([line.totalPrice, line.currency, line.estimated]).toEqual([amount, cur, false]);
});

test('ancienne app (≤ 666) et appel sans version : 3 EUR affichés et débités, même à Dallas ; site : prix du serveur', async () => {
  for (const v of [OLD, '23.1.546', '']) {
    const p = await bank.provider('sitter', 'USD', { dailyRate: 80 }); // eslint-disable-line no-await-in-loop
    const s = await status(p, v); // eslint-disable-line no-await-in-loop
    const r = must(await start(p, v), 201); // eslint-disable-line no-await-in-loop
    expect([s.price, s.currency, r.amount, r.currency, AWX.intents[r.paymentIntent.id].amount, AWX.intents[r.paymentIntent.id].currency]).toEqual([3, 'EUR', 3, 'EUR', 3, 'EUR']);
  }
  const w = await bank.provider('walker', 'USD', {});
  expect(await status(w, 'web')).toMatchObject({ price: 3.21, currency: 'USD' });
});

test('compte Google resté en EUR par défaut à Dallas : dollars ; devise non gérée ou inconnue : 3 EUR', async () => {
  const g = await bank.provider('sitter', 'USD', { currency: 'EUR', country: '', dailyRate: 80 });
  expect(await status(g)).toMatchObject({ price: 3.21, currency: 'USD' });
  const u = await bank.provider('sitter', 'EUR', { currency: 'EUR', country: '', city: '', location: undefined, dailyRate: 20 });
  expect(await status(u)).toMatchObject({ price: 3, currency: 'EUR' });
  expect([rates.fromEur(3, 'PLN'), rates.fromEur(3, ''), rates.fromEur(3, null)]).toEqual(Array(3).fill({ amount: 3, currency: 'EUR' }));
});

test('double appui : la même page, le même montant ; passage d\'une ancienne app à la 667 : l\'ancienne page est fermée', async () => {
  const p = await bank.provider('sitter', 'USD', { dailyRate: 80 });
  const [a, b] = [must(await start(p), 201), must(await start(p), 201)];
  expect(b.paymentIntent.id).toBe(a.paymentIntent.id);
  expect([b.amount, b.currency]).toEqual([3.21, 'USD']);
  const q = await bank.provider('sitter', 'USD', { dailyRate: 80 });
  const old = must(await start(q, OLD), 201);
  const now = must(await start(q), 201);
  expect(now.paymentIntent.id).not.toBe(old.paymentIntent.id);
  expect([AWX.intents[old.paymentIntent.id].status, AWX.intents[now.paymentIntent.id].currency]).toEqual(['CANCELLED', 'USD']);
});

test('le taux change entre l\'écran et le paiement : le montant affiché est honoré ; le lendemain, nouveau prix', async () => {
  const p = await bank.provider('sitter', 'USD', { dailyRate: 80 });
  expect((await status(p)).price).toBe(3.21);
  process.env.EUR_RATES_667 = '{"USD":1.2}';
  expect((await status(p)).price).toBe(3.21); // moins de 6 h : l'écran ne bouge pas
  const r = must(await start(p), 201);
  expect([r.amount, AWX.intents[r.paymentIntent.id].amount]).toEqual([3.21, 3.21]);
  await B.M.Sitter.updateOne({ _id: p._id }, { $set: { 'kycQuote667.at': new Date(Date.now() - 12 * 3600000) } });
  const { quoteFor } = require('../src/utils/kycAmount667');
  const req = { headers: { 'x-app-version': NEW } };
  expect(quoteFor(await doc(p), req, { paying: true }).amount).toBe(3.21); // affiché il y a 12 h : honoré au paiement
  expect(quoteFor(await doc(p), req).amount).toBe(3.6); // nouvel affichage : nouveau taux
  await B.M.Sitter.updateOne({ _id: p._id }, { $set: { 'kycQuote667.at': new Date(Date.now() - 25 * 3600000) } });
  expect(quoteFor(await doc(p), req, { paying: true }).amount).toBe(3.6);
});

test('taux absent, illisible ou absurde : la table datée ; coupe-circuit : 3 EUR pour tous', async () => {
  for (const v of ['', 'pas du json', '{"USD":0}', '{"USD":-1}', '{"USD":"x"}', '{"USD":107.11}', '{"GBP":0.8}', 'null']) {
    process.env.EUR_RATES_667 = v;
    expect(rates.fromEur(3, 'USD')).toEqual({ amount: 3.21, currency: 'USD' });
  }
  expect(rates.DATE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  delete process.env.EUR_RATES_667;
  process.env.KYC_LOCAL_PRICE_667 = 'off';
  const p = await bank.provider('sitter', 'USD', { dailyRate: 80 });
  expect(await status(p)).toMatchObject({ price: 3, currency: 'EUR' });
});

test('portefeuille : 160 USD paient 3,21 USD, il reste 156,79 USD ; un solde dans une autre devise n\'est jamais touché', async () => {
  const p = await bank.provider('sitter', 'USD', { dailyRate: 80, walletBalance: 160, walletCurrency: 'USD' });
  const r = must(await start(p, NEW, { payWithWallet: true }), 201);
  expect(r).toMatchObject({ paidFromWallet: true, amount: 3.21, currency: 'USD', kycStatus: 'pending_verification' });
  expect(await doc(p)).toMatchObject({ walletBalance: 156.79, walletCurrency: 'USD', kycPaidAmount: 3.21, kycPaidCurrency: 'USD' });
  const line = must(await api.get('/admin/payments?limit=1000', 'admin'), 200).payments.find((x) => x._id === `kyc_${p._id}`);
  expect([line.totalPrice, line.currency, line.paymentProvider]).toEqual([3.21, 'USD', 'wallet']);
  const e = await bank.provider('sitter', 'USD', { dailyRate: 80, walletBalance: 50, walletCurrency: 'EUR' });
  const no = await start(e, NEW, { payWithWallet: true });
  expect([no.status, no.body.code]).toEqual([402, 'INSUFFICIENT_BALANCE']);
  expect(await doc(e)).toMatchObject({ walletBalance: 50, walletCurrency: 'EUR' });
});
