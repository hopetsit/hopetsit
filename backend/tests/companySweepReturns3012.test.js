// 30/12/2026 (BOB, ordre écrit de Daniel : « Oui, corrige », puis « vérifie bien qu'il est branché au compte HoPetSit
// Benefices pour que rien ne soit mélangé aux sous des clients »).
// 1. Les 7 retraits revenus sur le même compte ne comptent plus comme retirés ; leurs frais, si.
// 2. L'écran et le serveur donnent le MÊME montant. 3. Le retrait part vers HoPetSit Benefices, ou ne part pas.
process.env.NODE_ENV = 'test';
process.env.FINANCE_V4 = 'on';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.AIRWALLEX_CLIENT_ID = 'x'; process.env.AIRWALLEX_API_KEY = 'x';
process.env.AIRWALLEX_BASE_URL = 'https://airwallex.test.invalid';
process.env.COMPANY_AIRWALLEX_BENEFICIARY_ID = 'ben_ancien_compte_test';
process.env.FINANCE_V4_CARD_FEE_RATE = '0.046'; process.env.FINANCE_V4_CARD_FEE_FIXED_MINOR = '28';
jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, res, next) => { req.user = { id: 'a1', role: 'admin' }; next(); },
  requireRole: () => (req, res, next) => next(), requireVerifiedEmail: (q, s, n) => n(), attachUserFromToken: (q, s, n) => n(), attachOwnerFromToken: (q, s, n) => n(), optionalAuth: (q, s, n) => n(),
}));
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => ({ ok: true })) }));
const PAIEMENTS = '1111222233334444'; const BENEFICES = '5555666677778888';
process.env.COMPANY_PROFIT_TEST_NUMBER = BENEFICES;
const envois = []; const monde = { wallet: true, dispo: 186.19 };
const rep = (st, d) => ({ ok: st < 300, status: st, text: async () => JSON.stringify(d), json: async () => d });
global.fetch = jest.fn(async (url, o = {}) => { const u = new URL(url);
  if (u.pathname.endsWith('/login')) return rep(200, { token: 't', expires_at: new Date(Date.now() + 3e6).toISOString() });
  if (u.pathname === '/api/v1/balances/current') return rep(200, [{ currency: 'EUR', available_amount: monde.dispo, total_amount: monde.dispo }]);
  if (u.pathname === '/api/v1/account/wallet_info') return monde.wallet ? rep(200, { account_name: 'CARDELLI HERMANOS LIMITED', account_number: PAIEMENTS }) : rep(403, { code: 'access_denied' });
  if (u.pathname === '/api/v1/transfers/create') { if (String((o.headers || {})['x-api-version']) < '2025-04-25') return rep(400, { code: 'validation_failed', message: 'schema' }); envois.push(JSON.parse(o.body)); return rep(201, { id: `tr${envois.length}`, status: 'SCHEDULED' }); }
  return rep(404, {}); });

const mongoose = require('mongoose'); const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');
const { returnedSweep, RETURNED } = require('../src/services/companySweepReturns3012');
const { computeLedger } = require('../src/services/financeLedgerV4');
const { alignWithV4 } = require('../src/services/companyBalanceAlign3012');
const CompanySweep = require('../src/models/CompanySweep');
const DAY = 864e5;
let mongo; let app;
const nettoyer = () => { ['SWEEP_RETURNS_3012', 'COMPANY_SWEEP_ONLY_PROFIT_3012', 'COMPANY_PROFIT_ACCOUNT_ID', 'COMPANY_PROFIT_ACCOUNT_NAME', 'AIRWALLEX_PAYMENTS_WALLET_NUMBER'].forEach((k) => { delete process.env[k]; }); monde.wallet = true; envois.length = 0; require('../src/services/airwallexService')._resetOwnWalletCache(); };
const brancher = (id = BENEFICES) => { process.env.COMPANY_PROFIT_ACCOUNT_ID = id; process.env.COMPANY_PROFIT_ACCOUNT_NAME = 'CARDELLI HERMANOS LIMITED'; };
const retirer = (amount, key) => request(app).post('/admin/sweep-platform-balance').send({ amount, currency: 'EUR', idempotencyKey: key });
const solde = async () => (await request(app).get('/admin/company-balance')).body;
const eurDe = (b) => b.currencies.find((c) => c.currency === 'EUR');

beforeAll(async () => {
  mongo = await MongoMemoryServer.create(); await mongoose.connect(mongo.getUri());
  const express = require('express'); app = express(); app.use(express.json()); app.use('/admin', require('../src/routes/adminRoutes'));
  // 60 € de commission réglée sur 300 € payés → frais de carte 0,28 + 4,6 % de 300 = 14,08 €.
  await require('../src/models/Booking').collection.insertOne({ paymentStatus: 'paid', paymentProvider: 'airwallex', payoutStatus: 'completed', paidAt: new Date(Date.now() - 40 * DAY), ownerId: new mongoose.Types.ObjectId(), sitterId: new mongoose.Types.ObjectId(), pricing: { totalPrice: 300, commission: 60, netPayout: 240, currency: 'EUR' } });
  for (const [payoutId, v] of RETURNED) await CompanySweep.create({ beneficiaryId: 'ben_ancien_compte_test', currency: 'EUR', amount: v.amountMinor / 100, status: 'completed', payoutId });
  await CompanySweep.create({ beneficiaryId: 'ben_ancien_compte_test', currency: 'EUR', amount: 34, status: 'failed' });
}, 60000);
beforeEach(nettoyer);
afterAll(async () => { nettoyer(); await mongoose.disconnect(); await mongo.stop(); });

describe('la liste des retraits revenus', () => {
  test('7 retraits, 55,00 €, 18,76 € de frais', () => {
    const v = [...RETURNED.values()];
    expect([v.length, v.reduce((s, x) => s + x.amountMinor, 0), v.reduce((s, x) => s + x.feeMinor, 0)]).toEqual([7, 5500, 1876]);
  });
  test('rien d\'autre n\'y entre : autre identifiant, montant, devise ou statut', () => {
    const [id, v] = [...RETURNED][0]; const bon = { payoutId: id, status: 'completed', currency: 'EUR', amount: v.amountMinor / 100 };
    expect(returnedSweep(bon)).toEqual(v);
    for (const faux of [{ payoutId: 'autre' }, { payoutId: '' }, { amount: 11 }, { currency: 'USD' }, { status: 'initiated' }, { status: 'failed' }]) expect(returnedSweep({ ...bon, ...faux })).toBeNull();
    expect(returnedSweep(null)).toBeNull();
    expect(returnedSweep(bon, { SWEEP_RETURNS_3012: 'off' })).toBeNull();
  });
});

describe('le calcul', () => {
  const FEES = { rate: 0.046, fixedMinor: 28, fixedCurrency: 'EUR', fixedMinorByCurrency: { EUR: 28 } };
  const NOW = new Date('2026-12-30T16:00:00Z');
  const base = (sweeps) => ({ available: { EUR: 186.19 }, availableReadAt: NOW, now: NOW, fees: FEES, sweeps, wallets: [{ balance: 60, currency: 'EUR' }],
    bookings: [{ id: 'b', paymentStatus: 'paid', paymentProvider: 'airwallex', payoutStatus: 'completed', paidAt: new Date(NOW - 40 * DAY), pricing: { totalPrice: 300, commission: 60, netPayout: 240, currency: 'EUR' } }] });
  const vus = [...RETURNED].map(([payoutId, v]) => ({ payoutId, status: 'completed', currency: 'EUR', amount: v.amountMinor / 100 }));
  const eur = (sweeps) => computeLedger(base(sweeps)).currencies.find((c) => c.currency === 'EUR');

  test('avant : négatif, donc 0 ; après : 60 − 14,08 − 18,76 = 27,16 €', () => {
    expect(eur(vus)).toMatchObject({ gainsMinor: -908, capMinor: 0, limitedBy: 'gains' });
    const apres = eur(vus.map((s) => ({ ...s, returned: returnedSweep(s) })));
    expect(apres).toMatchObject({ gainsMinor: 2716, capMinor: 2716, inputsMinor: { retire: 0 }, detailMinor: { sweepsReturned: 5500, sweepReturnFees: 1876, fees: 1408 } });
  });
  test('un vrai retrait compte toujours, et l\'argent des prestataires limite toujours', () => {
    const rs = vus.map((s) => ({ ...s, returned: returnedSweep(s) }));
    expect(eur([...rs, { status: 'completed', currency: 'EUR', amount: 20, payoutId: 'vrai' }]).capMinor).toBe(716);
    expect(eur([...rs, { status: 'sending', currency: 'EUR', amountMinor: 1000 }]).capMinor).toBe(1716);
    const serre = computeLedger({ ...base(rs), wallets: [{ balance: 180, currency: 'EUR' }] }).currencies.find((c) => c.currency === 'EUR');
    expect(serre).toMatchObject({ capMinor: 619, limitedBy: 'tresorerie' });
  });
});

describe('l\'écran et le serveur disent la même chose', () => {
  test('GET /company-balance rend le plafond appliqué, et le calcul ligne par ligne', async () => {
    const b = await solde(); const c = eurDe(b);
    expect(c.withdrawable).toBe(27.16);
    expect(c.withdrawable).toBe(b.v4.currencies.find((x) => x.currency === 'EUR').cap);
    expect(c.swept).toBe(0);
    expect(c.why).toMatchObject({ earned: 60, cardFees: 14.08, returned: 55, returnedFees: 18.76, withdrawn: 0, left: 27.16 });
  });
  test('GET /payouts : 0 € déjà retiré, 55 € revenus à part, ancien calcul inchangé', async () => {
    const s = (await request(app).get('/admin/payouts')).body.summary;
    expect(s).toMatchObject({ cumulativeSwept: 0, cumulativeSweepsCount: 0, sweptReturned: 55, sweptReturnedCount: 7, sweptReturnedFees: 18.76 });
    expect(s.hopetsitNetAvailable).toBe(5); // 60 − 55, comme avant
  });
  test('historique : chaque retrait revenu est marqué « aller-retour »', async () => {
    const it = (await request(app).get('/admin/sweep-history')).body.items;
    expect(it.filter((x) => x.destination.kind === 'roundtrip')).toHaveLength(7);
    expect(it.find((x) => x.status === 'failed').destination.kind).not.toBe('roundtrip');
  });
  test('plafond « À vérifier » ou illisible → 0, jamais un montant que le serveur refuserait', () => {
    const cas = (v4) => alignWithV4({ currencies: [{ currency: 'EUR', withdrawable: 49.6 }], v4 }).currencies[0];
    expect(cas({ active: true, currencies: [{ currency: 'EUR', capMinor: null, cap: null }] })).toMatchObject({ withdrawable: 0, toVerify: true, withdrawableOld: 49.6 });
    expect(cas({ active: true, currencies: [] })).toMatchObject({ withdrawable: 0, toVerify: true });
    expect(cas({ active: false, currencies: [] })).toEqual({ currency: 'EUR', withdrawable: 49.6 });
    expect(cas({ active: true, error: 'calcul impossible' })).toMatchObject({ withdrawable: 0, toVerify: true });
    expect(cas(undefined)).toEqual({ currency: 'EUR', withdrawable: 49.6 });
  });
});

describe('vers HoPetSit Benefices, et vers aucun autre compte', () => {
  test('pas branché : l\'écran le dit, le retrait est refusé, rien ne part', async () => {
    expect((await solde()).destination).toMatchObject({ mode: 'todo', ready: false, code: 'PROFIT_ACCOUNT_NOT_CONNECTED' });
    const r = await retirer(10, 'pas-branche-0001');
    expect([r.status, r.body.code]).toEqual([409, 'PROFIT_ACCOUNT_NOT_CONNECTED']);
    process.env.FINANCE_V4 = 'off'; // ancien chemin : fermé lui aussi
    const vieux = await retirer(10, 'pas-branche-0002'); process.env.FINANCE_V4 = 'on';
    expect([vieux.status, vieux.body.code]).toEqual([409, 'PROFIT_ACCOUNT_NOT_CONNECTED']);
    expect(envois).toHaveLength(0);
  });
  test('branché par erreur sur le compte des paiements : refusé', async () => {
    brancher(PAIEMENTS);
    expect((await solde()).destination).toMatchObject({ ready: false, code: 'DESTINATION_IS_SOURCE' });
    expect((await retirer(10, 'mauvais-compte-01')).body.code).toBe('DESTINATION_IS_SOURCE');
    expect(envois).toHaveLength(0);
  });
  // Les deux cas trouvés par FLO le 30/12 : l'écran disait « prêt » et l'argent partait.
  test('numéro d\'un compte inconnu, ou un chiffre faux : refusé, l\'écran le dit, rien ne part', async () => {
    for (const lisible of [true, false]) for (const faux of ['9999000011112222', '5555666677778889']) {
      nettoyer(); monde.wallet = lisible; brancher(faux);
      expect((await solde()).destination).toMatchObject({ mode: 'internal', ready: false, code: 'DESTINATION_NOT_PROFIT' });
      const r = await retirer(10, `inconnu-${lisible}-${faux.slice(-4)}`);
      expect([r.status, r.body.code]).toEqual([409, 'DESTINATION_NOT_PROFIT']);
      expect(envois).toHaveLength(0);
    }
  });
  test('les deux numéros inversés, wallet_info illisible : refusé', async () => {
    monde.wallet = false; brancher(PAIEMENTS); process.env.AIRWALLEX_PAYMENTS_WALLET_NUMBER = BENEFICES;
    expect((await solde()).destination).toMatchObject({ ready: false, code: 'DESTINATION_NOT_PROFIT' });
    expect((await retirer(10, 'inverses-000001')).body.code).toBe('DESTINATION_NOT_PROFIT');
    expect(envois).toHaveLength(0);
  });
  test('le bon numéro est reconnu même si wallet_info est illisible, espaces compris', async () => {
    monde.wallet = false; brancher('5555 6666 7777 8888');
    expect((await solde()).destination).toMatchObject({ mode: 'internal', ready: true, masked: '****8888' });
  });
  test('hors essais, le numéro factice n\'ouvre rien : seule l\'empreinte du vrai compte compte', () => {
    const PA = require('../src/services/companyProfitAccount'); const env = process.env.NODE_ENV;
    try { for (const e of ['production', 'development', 'TEST', '']) { process.env.NODE_ENV = e; for (const n of [BENEFICES, PAIEMENTS, '', undefined, PA.PROFIT_FINGERPRINT]) expect(PA.isProfitAccount(n)).toBe(false); } } finally { process.env.NODE_ENV = env; }
    expect(PA.PROFIT_FINGERPRINT).toMatch(/^[0-9a-f]{64}$/);
  });
  test('un autre compte glissé dans la demande : refusé', async () => {
    brancher();
    const r = await request(app).post('/admin/sweep-platform-balance').send({ amount: 5, currency: 'EUR', beneficiaryId: 'ben_autre', idempotencyKey: 'autre-compte-01' });
    expect(r.body.code).toBe('DESTINATION_NOT_ALLOWED'); expect(envois).toHaveLength(0);
  });
  test('branché : au-delà du plafond refusé ; en dessous, un seul virement, vers Benefices ; l\'écran baisse d\'autant', async () => {
    brancher();
    expect((await solde()).destination).toMatchObject({ mode: 'internal', label: 'HoPetSit Benefices', ready: true });
    expect((await retirer(27.17, 'trop-000000001')).body.code).toBe('OVER_WITHDRAWABLE');
    const r = await retirer(20, 'bon-0000000001'); const encore = await retirer(20, 'bon-0000000001');
    expect([r.status, encore.body.replay]).toEqual([200, true]);
    expect(envois).toHaveLength(1);
    expect(envois[0]).toMatchObject({ transfer_amount: 20, transfer_currency: 'EUR', beneficiary: { type: 'DIGITAL_WALLET', digital_wallet: { provider: 'AIRWALLEX', id_value: BENEFICES } } });
    expect(envois[0].beneficiary_id).toBeUndefined();
    const c = eurDe(await solde());
    expect([c.withdrawable, c.swept]).toEqual([7.16, 20]);
  });
});
