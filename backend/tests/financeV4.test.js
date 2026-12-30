// 21/12/2026 (FLO, refonte admin V4 — refonte_v4/02-FINANCES.md, 03-RECETTE.md) — règles d'argent V4.
// AUCUN appel réseau réel : `fetch` = faux Airwallex (hôte .invalid), base Mongo en mémoire, identifiants factices.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.AIRWALLEX_CLIENT_ID = 'fake-client-id-for-tests';
process.env.AIRWALLEX_API_KEY = 'fake-api-key-for-tests';
process.env.AIRWALLEX_BASE_URL = 'https://airwallex.test.invalid';
process.env.COMPANY_AIRWALLEX_BENEFICIARY_ID = 'ben_company_v4_test';
process.env.COMPANY_SWEEP_ONLY_PROFIT_3012 = 'off'; // 30/12 — ces essais portent sur l'ANCIEN chemin (bénéficiaire), fermé par défaut depuis
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
delete process.env.AIRWALLEX_SETTLEMENT_DAYS;
delete process.env.FINANCE_V4_CARD_FEE_RATE;

jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, res, next) => {
    const id = req.headers['x-test-user'];
    if (!id) return res.status(401).json({ error: 'auth' });
    req.user = { id, role: req.headers['x-test-role'] || 'owner' };
    return next();
  },
  requireRole: (...roles) => (req, res, next) => (roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'forbidden' })),
  requireVerifiedEmail: (req, res, next) => next(),
  attachUserFromToken: (req, res, next) => next(),
  attachOwnerFromToken: (req, res, next) => next(),
  optionalAuth: (req, res, next) => next(),
}));
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => ({ ok: true })) }));

const path = require('path');
const { execFileSync } = require('child_process');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const DAY = 86400000;
const MIN = 60000;

// ── Faux Airwallex : un request_id déjà vu est refusé (comme le vrai, 7 jours) ─────────────────────────────────
const awx = {
  calls: [], transfers: [], balances: { EUR: 720 }, mode: 'ok',
  reset() { this.calls = []; this.transfers = []; this.balances = { EUR: 720 }; this.mode = 'ok'; },
  creates() { return this.calls.filter((c) => c.method === 'POST' && c.path === '/api/v1/transfers/create'); },
};
const respond = (status, data) => ({ ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(data), json: async () => data });
global.fetch = jest.fn(async (url, opts = {}) => {
  const u = new URL(url);
  expect(u.hostname).toBe('airwallex.test.invalid');
  const body = opts.body ? JSON.parse(opts.body) : null;
  const method = opts.method || 'GET';
  awx.calls.push({ method, path: u.pathname, body, query: Object.fromEntries(u.searchParams) });
  if (u.pathname === '/api/v1/authentication/login') return respond(200, { token: 't', expires_at: new Date(Date.now() + 3600e3).toISOString() });
  if (u.pathname === '/api/v1/balances/current') return respond(200, Object.entries(awx.balances).map(([currency, v]) => ({ currency, available_amount: v })));
  if (u.pathname === '/api/v1/financial_transactions') return respond(401, { message: 'Admin permissions required' });
  if (u.pathname === '/api/v1/transfers/create' && method === 'POST') {
    if (awx.mode === 'refuse') return respond(400, { code: 'invalid_argument', message: 'beneficiary rejected' });
    if (awx.transfers.some((t) => t.request_id === body.request_id)) return respond(400, { code: 'duplicate_request', message: 'request_id already used' });
    const t = { id: `tr_${awx.transfers.length + 1}`, status: 'PROCESSING', ...body };
    awx.transfers.push(t);
    if (awx.mode === 'network') throw new TypeError('fetch failed (socket hang up)'); // virement créé, réponse perdue
    return respond(201, t);
  }
  if (u.pathname === '/api/v1/transfers' && method === 'GET') {
    return respond(200, { items: awx.transfers.filter((t) => t.request_id === u.searchParams.get('request_id')) });
  }
  const m = /^\/api\/v1\/transfers\/([^/]+)$/.exec(u.pathname);
  if (m) { const t = awx.transfers.find((x) => x.id === m[1]); return t ? respond(200, t) : respond(404, { message: 'nf' }); }
  const b = /^\/api\/v1\/beneficiaries\/([^/]+)$/.exec(u.pathname);
  if (b) return respond(200, { id: b[1], beneficiary: { bank_details: { account_currency: 'EUR' } } });
  return respond(404, { message: `unexpected ${u.pathname}` });
});

const { toMinor, fromMinor, storedToMinor } = require('../src/utils/minorUnits2112');
const { plafond, plafondDetail } = require('../src/services/companyCapV4');
const { computeLedger } = require('../src/services/financeLedgerV4');
const V = require('../src/services/financeViewsV4');

// ═══ 1. Unités mineures ═══════════════════════════════════════════════════════════════════════════════════════
describe('unités mineures entières', () => {
  test('conversion exacte, refus des sous-unités, devises sans centimes', () => {
    expect(toMinor(12.34, 'EUR')).toBe(1234);
    expect(toMinor('0,1', 'EUR')).toBe(10);
    expect(toMinor(0.1 + 0.2, 'EUR')).toBe(30);
    expect(toMinor(12.345, 'EUR')).toBeNull();
    expect(toMinor(1500, 'JPY')).toBe(1500);
    expect(toMinor(1500.5, 'JPY')).toBeNull();
    expect(toMinor('abc', 'EUR')).toBeNull();
    expect(fromMinor(1234, 'EUR')).toBe(12.34);
    expect(storedToMinor(34.12, 'EUR')).toBe(3412);
  });
});

// ═══ 2. Plafond : même formule que refonte_v4/tests/disponible.cjs ════════════════════════════════════════════
describe('plafond du retrait société (formule de 02-FINANCES.md)', () => {
  const dispo = path.join(__dirname, '..', '..', 'refonte_v4', 'tests', 'disponible.cjs');
  test('node refonte_v4/tests/disponible.cjs passe (référence ET fonction du serveur)', () => {
    const out = execFileSync(process.execPath, [dispo], { encoding: 'utf8' });
    expect(out).toMatch(/14 contrôles du plafond réussis \(référence et serveur identiques/);
  });
  test('rejoue les 14 cas du kit avec la fonction du serveur', () => {
    const { cas, exemple } = require(dispo);
    expect(cas.length).toBe(14);
    for (const [delta, val] of cas) expect(plafond({ ...exemple, ...delta })).toBe(val);
  });
  test('exemple de l\'énoncé : 73 € retirables, 11 € excédentaires hors retrait', () => {
    const { exemple } = require(dispo);
    const d = plafondDetail(exemple);
    expect(d).toMatchObject({ cap: 7300, state: 'ok', gainsMinor: 7300, freeMinor: 8400, limitedBy: 'gains', excessMinor: 1100 });
    expect(plafondDetail({ ...exemple, fraisConnus: false })).toMatchObject({ cap: null, state: 'a_verifier', why: ['frais_inconnus'] });
  });
});

// ═══ 3. Registre « à qui appartient chaque euro » (pur) ═══════════════════════════════════════════════════════
const NOW = new Date('2026-12-21T12:00:00Z');
const ago = (d) => new Date(NOW.getTime() - d * DAY);
function baseInput() {
  return {
    now: NOW, delayDays: 10, available: { EUR: 720 }, availableReadAt: NOW, fees: { rate: 0, fixedMinor: 0 },
    bookings: [
      { id: 'A', paymentStatus: 'paid', paymentProvider: 'airwallex', paidAt: ago(30), payoutStatus: 'completed', pricing: { totalPrice: 180, commission: 30, netPayout: 150, currency: 'EUR' } },
      { id: 'B', paymentStatus: 'paid', paymentProvider: 'airwallex', paidAt: ago(1), payoutStatus: 'scheduled', pricing: { totalPrice: 144, commission: 24, netPayout: 120, currency: 'EUR' } },
      { id: 'C', paymentStatus: 'paid', paymentProvider: 'airwallex', paidAt: ago(2), payoutStatus: 'held', pricing: { totalPrice: 115.2, commission: 19.2, netPayout: 96, currency: 'EUR' } },
    ],
    shopLines: [
      { channel: 'airwallex', product: 'kyc', amount: 8, currency: 'EUR', purchasedAt: ago(40), amountBasis: 'recorded' },
      { channel: 'airwallex', product: 'profile_boost', amount: 55, currency: 'EUR', purchasedAt: ago(40), amountBasis: 'recorded' },
    ],
    sweeps: [{ id: 's0', status: 'completed', currency: 'EUR', amount: 20 }],
    wallets: [{ balance: 130, currency: 'EUR' }],
    withdrawals: [{ id: 'w1', status: 'pending', amount: 160, currency: 'EUR' }],
    ownerCredits: [{ amount: 130, currency: 'EUR' }],
  };
}
const eurOf = (l) => l.currencies.find((c) => c.currency === 'EUR');

describe('registre par devise (pur)', () => {
  test('énoncé : gains 93 − 20, trésorerie 720 − 290 − 216 − 130 → plafond 73 €', () => {
    const e = eurOf(computeLedger(baseInput()));
    expect(e.inputsMinor).toMatchObject({ commissions: 3000, identites: 800, boutique: 5500, retire: 2000, banque: 72000, pros: 29000, bloque: 21600, reserves: 13000, engage: 0 });
    expect(e.capMinor).toBe(7300);
    expect(e.cap).toBe(73);
  });
  test('frais inconnus → « À vérifier » ; solde illisible → « À vérifier »', () => {
    expect(eurOf(computeLedger({ ...baseInput(), fees: null })).capMinor).toBeNull();
    const x = eurOf(computeLedger({ ...baseInput(), available: null }));
    expect(x.capMinor).toBeNull();
    expect(x.why).toEqual(expect.arrayContaining(['solde_pas_recent']));
  });
  test('tests, cadeaux, PayPal, Apple, montants estimés et dons : jamais dans les gains', () => {
    const i = baseInput();
    i.bookings.push({ id: 'T', isTest: true, paymentStatus: 'paid', paymentProvider: 'airwallex', paidAt: ago(30), payoutStatus: 'completed', pricing: { totalPrice: 600, commission: 100, netPayout: 500, currency: 'EUR' } });
    i.bookings.push({ id: 'P', paymentStatus: 'paid', paymentProvider: 'paypal', paidAt: ago(30), payoutStatus: 'completed', pricing: { totalPrice: 600, commission: 100, netPayout: 500, currency: 'EUR' } });
    i.shopLines.push({ channel: 'promo', product: 'premium', amount: 0, currency: 'EUR', purchasedAt: ago(30) });
    i.shopLines.push({ channel: 'apple', product: 'premium', amount: 9.99, currency: 'EUR', purchasedAt: ago(30), amountBasis: 'recorded' });
    i.shopLines.push({ channel: 'airwallex', product: 'premium', amount: 9.99, currency: 'EUR', purchasedAt: ago(30), amountBasis: 'catalog', estimated: true });
    i.shopLines.push({ channel: 'airwallex', product: 'donation', amount: 5, currency: 'EUR', purchasedAt: ago(30), amountBasis: 'recorded' });
    const e = eurOf(computeLedger(i));
    expect(e.capMinor).toBe(7300);
    expect(e.unattributed.map((u) => u.kind).sort()).toEqual(['donation', 'shop_estimated', 'test_commission']);
  });
  test('devises séparées : un dollar ne s\'ajoute jamais à un euro', () => {
    const i = baseInput();
    i.available.USD = 50;
    i.bookings.push({ id: 'U', paymentStatus: 'paid', paymentProvider: 'airwallex', paidAt: ago(30), payoutStatus: 'completed', pricing: { totalPrice: 60, commission: 10, netPayout: 50, currency: 'USD' } });
    const l = computeLedger(i);
    expect(eurOf(l).capMinor).toBe(7300);
    expect(l.currencies.find((c) => c.currency === 'USD')).toMatchObject({ capMinor: 1000, account: 'airwallex' });
  });
  test('retrait société engagé : déduit des gains ET de la trésorerie (encore dans le solde)', () => {
    const i = baseInput();
    i.sweeps.push({ id: 's1', status: 'reserved', currency: 'EUR', amountMinor: 5000 });
    expect(eurOf(computeLedger(i)).capMinor).toBe(2300);
  });
  test('retrait incertain ou rejeté sans recrédit : l\'argent reste dû au prestataire', () => {
    const i = baseInput();
    i.withdrawals.push({ id: 'w2', status: 'processing', referenceId: '', amount: 10, currency: 'EUR' });
    i.withdrawals.push({ id: 'w3', status: 'failed', failureReason: '[x] Virement rejeté par la banque (Airwallex : FAILED).', amount: 5, currency: 'EUR' });
    const e = eurOf(computeLedger(i));
    expect(e.inputsMinor.pros).toBe(29000 + 1000 + 500);
    expect(e.uncertain.map((u) => u.kind)).toEqual(['provider_withdrawal_without_reference', 'provider_withdrawal_failed_not_recredited']);
  });
  test('réservation sans montants exploitables → devise « À vérifier »', () => {
    const i = baseInput();
    i.bookings.push({ id: 'Z', paymentStatus: 'paid', paymentProvider: 'airwallex', paidAt: ago(30), pricing: { currency: 'EUR' } });
    expect(eurOf(computeLedger(i)).capMinor).toBeNull();
  });
});

// ═══ 4. Vues (pures) ══════════════════════════════════════════════════════════════════════════════════════════
describe('vues Finances (pures)', () => {
  const oid = () => new mongoose.Types.ObjectId();
  test('affectation dans l\'ordre du portefeuille, retrait non couvert « à rapprocher »', () => {
    const c1 = { _id: oid(), type: 'credit_booking', amount: 100, currency: 'EUR', status: 'completed', bookingId: 'b1', meta: { withdrawable: true }, createdAt: ago(10) };
    const h = { _id: oid(), type: 'credit_booking', amount: 100, currency: 'EUR', status: 'completed', bookingId: 'b1', meta: { withdrawable: false }, createdAt: ago(11) };
    const c2 = { _id: oid(), type: 'credit_booking', amount: 60, currency: 'EUR', status: 'completed', bookingId: 'b2', meta: { withdrawable: true }, createdAt: ago(9) };
    const w1 = { _id: oid(), type: 'debit_withdrawal', amount: 130, currency: 'EUR', status: 'completed', createdAt: ago(5) };
    const w2 = { _id: oid(), type: 'debit_withdrawal', amount: 50, currency: 'EUR', status: 'pending', createdAt: ago(4) };
    const r = V.allocateWallet([w2, c2, w1, h, c1]);
    expect(r.allocations.map((a) => [a.bookingId, a.amountMinor])).toEqual([['b1', 10000], ['b2', 3000], ['b2', 3000]]);
    expect(r.unallocatedDebits).toEqual([expect.objectContaining({ amountMinor: 2000, state: 'to_reconcile' })]);
  });
  test('paiement : parts séparées, frais inconnus = null (jamais 0), plusieurs paiements du même couple', () => {
    const owner = oid(); const prov = oid();
    const mk = (total, com, net) => ({ _id: oid(), ownerId: owner, sitterId: prov, paymentStatus: 'paid', paymentProvider: 'airwallex', paidAt: ago(3), payoutStatus: 'scheduled', confirmationStatus: 'awaiting_confirmation', pricing: { totalPrice: total, commission: com, netPayout: net, currency: 'EUR' }, airwallexPaymentIntentId: `int_${total}` });
    const rows = V.markPairs([V.paymentRow(mk(192, 32, 160), { now: NOW }), V.paymentRow(mk(36, 6, 30), { now: NOW })]);
    expect(rows[0]).toMatchObject({ collectedMinor: 19200, providerShareMinor: 16000, commissionMinor: 3200, feesMinor: null, netHoPetSitMinor: null, providerShareState: 'blocked', pairCount: 2, paymentId: 'int_192' });
    expect(rows[0].whoMustAct.actor).toBe('owner');
    const withFees = V.paymentRow(mk(192, 32, 160), { now: NOW, fees: { rate: 0, fixedMinor: 200 } });
    expect(withFees).toMatchObject({ feesMinor: 200, netHoPetSitMinor: 3000 });
    const t = V.totalsByCurrency(rows, ['collectedMinor', 'feesMinor']);
    expect(t.EUR).toEqual({ count: 2, collectedMinor: 22800, feesMinor: null });
  });
  test('boutique : cadeaux / essais / payés / remboursés séparés, une vente relevée deux fois = une seule', () => {
    const lines = [
      { channel: 'airwallex', product: 'premium', amount: 9.99, currency: 'EUR', paymentId: 'int_1', amountBasis: 'recorded' },
      { channel: 'airwallex', product: 'premium', amount: 9.99, currency: 'EUR', paymentId: 'int_1', amountBasis: 'recorded' },
      { channel: 'promo', product: 'premium', amount: 0, currency: 'EUR', paymentId: 'gift_admin_1' },
      { channel: 'promo', product: 'premium', amount: 0, currency: 'EUR', paymentId: 'promo_HOPDALIOS' },
      { channel: 'airwallex', product: 'boost', amount: 4.99, currency: 'EUR', paymentId: 'int_2', refunded: true },
    ];
    const r = V.shopRows(lines, { fees: null });
    expect(r.rows.map((x) => x.category)).toEqual(['paid', 'duplicate', 'gift', 'trial', 'refunded']);
    expect(r.feesByChannel).toEqual([{ channel: 'airwallex', currency: 'EUR', count: 1, grossMinor: 999, feeMinor: null }]);
  });
  test('boutique : identifiant stable et UNIQUE, même pour les vérifications d\'identité sans paiement', () => {
    const d = new Date('2026-12-20T10:00:00Z');
    const kyc = (uid) => ({ channel: 'autre', product: 'kyc', amount: 0, currency: 'EUR', paymentId: '-', userId: uid, purchasedAt: d });
    const a = oid(); const b = oid();
    const lines = [kyc(a), kyc(b), kyc(oid()), { ...kyc(a), product: 'profile_boost' }, kyc(a)];
    const ids = V.shopRows(lines).rows.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length); // avant : « B-rd Time) » pour toutes
    for (const id of ids) expect(id).toMatch(/^B-[0-9a-f]{10}(-\d+)?$/);
    expect(V.shopRows([kyc(a), kyc(b)]).rows.map((r) => r.id)).toEqual(ids.slice(0, 2)); // stable d'une lecture à l'autre
  });
  test('frais carte relevés (4,6 % + 0,28 €) : 30 € → 1,66 €, 3 € → 0,42 € ; fixe converti dans la devise du paiement', () => {
    const { feeConfig, cardFeeMinor } = require('../src/services/financeLedgerV4');
    const f = feeConfig({ FINANCE_V4_CARD_FEE_RATE: '0.046', FINANCE_V4_CARD_FEE_FIXED_MINOR: '28' });
    expect(cardFeeMinor(3000, 'EUR', f)).toBe(166);
    expect(cardFeeMinor(300, 'EUR', f)).toBe(42);
    expect(f.fixedMinorByCurrency.USD).toBeGreaterThanOrEqual(30); // 0,28 € en cents de dollar, arrondi au-dessus
    expect(f.fixedMinorByCurrency.JPY).toBeGreaterThanOrEqual(48); // en yens, pas « 28 »
    expect(cardFeeMinor(1000, 'XYZ', f)).toBeNull(); // devise sans conversion : frais inconnus
    const i = baseInput(); i.fees = f;
    i.bookings.push({ id: 'X', paymentStatus: 'paid', paymentProvider: 'airwallex', paidAt: ago(30), payoutStatus: 'completed', pricing: { totalPrice: 12, commission: 2, netPayout: 10, currency: 'XYZ' } });
    const l = computeLedger(i);
    expect(l.currencies.find((c) => c.currency === 'XYZ').capMinor).toBeNull();
    expect(eurOf(l).inputsMinor.corrections).toBe(cardFeeMinor(18000, 'EUR', f) + cardFeeMinor(800, 'EUR', f) + cardFeeMinor(5500, 'EUR', f));
  });
  test('états d\'un retrait : un accusé de réception n\'est pas une arrivée', () => {
    expect(V.withdrawalState({ status: 'processing', referenceId: 'tr_1' })).toBe('sent');
    expect(V.withdrawalState({ status: 'processing', referenceId: '' })).toBe('uncertain');
    expect(V.withdrawalState({ status: 'pending', awaitingSettlement: true })).toBe('awaiting_settlement');
    expect(V.withdrawalRow({ _id: oid(), status: 'processing', referenceId: 'tr_1', amount: 50, currency: 'EUR', createdAt: NOW })).toMatchObject({ receiptIsNotArrival: true, amountMinor: 5000 });
    expect(V.maskBank({ country: 'FR', type: 'iban', plainNumber: 'FR7630006000011234567890189', currency: 'EUR' })).toBe('FR · IBAN · ••••0189 · EUR');
  });
});

// ═══ 5–8. Avec base en mémoire ════════════════════════════════════════════════════════════════════════════════
let mongo; let CompanySweep; let Sitter; let WT; let Booking;
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  CompanySweep = require('../src/models/CompanySweep');
  Sitter = require('../src/models/Sitter');
  WT = require('../src/models/WalletTransaction');
  Booking = require('../src/models/Booking');
  await Promise.all([CompanySweep.init(), Sitter.init(), WT.init(), require('../src/models/FinanceLock2112').init()]);
}, 60000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });

describe('retrait société V4 (verrou, réservation, idempotence, redémarrage)', () => {
  const svc = require('../src/services/companyWithdrawalV4');
  const loadLedger = async () => {
    const sweeps = (await CompanySweep.find({}).lean()).map((s) => ({ ...s, id: String(s._id) }));
    // 29/12/2026 (BOB) — l'horloge de ce registre est celle des données (NOW, 21/12), pas l'heure réelle : avec
    // « now: new Date() », la réservation C (payée le 19/12, réglée 10 jours après) passait « réglée » le 29/12 à
    // 13 h, le plafond montait de 73 € à 84 € et deux tests échouaient à partir de cette heure-là. Le calcul du
    // serveur est juste ; c'est le test qui dépendait du jour où on le lance.
    return computeLedger({ ...baseInput(), sweeps });
  };
  beforeEach(async () => {
    awx.reset();
    await CompanySweep.deleteMany({});
    await CompanySweep.create({ beneficiaryId: 'ben_company_v4_test', currency: 'EUR', amount: 20, status: 'completed' });
  });
  const ask = (o) => svc.requestCompanyWithdrawal({ actor: 'admin:test', currency: 'EUR', loadLedger, ...o });

  test('deux retraits simultanés de 50 € sur un plafond de 73 € → un seul réservé, plafond résiduel ≤ 23 €', async () => {
    const [a, b] = await Promise.all([ask({ amount: 50, idempotencyKey: 'cmd-aaaa-1' }), ask({ amount: 50, idempotencyKey: 'cmd-bbbb-2' })]);
    const outcomes = [a.outcome, b.outcome].sort();
    expect(outcomes).toEqual(['refused', 'sent']);
    const refused = a.outcome === 'refused' ? a : b;
    expect(refused.body.code).toBe('OVER_WITHDRAWABLE');
    expect(awx.creates().length).toBe(1);
    const cap = eurOf(await loadLedger()).capMinor;
    expect(cap).toBeLessThanOrEqual(2300);
    expect(cap).toBe(2300);
  });

  test('rejeu de la même commande (en série et en parallèle) → un seul effet', async () => {
    const first = await ask({ amount: 30, idempotencyKey: 'same-cmd-0001' });
    expect(first.outcome).toBe('sent');
    const again = await ask({ amount: 30, idempotencyKey: 'same-cmd-0001' });
    expect(again).toMatchObject({ outcome: 'replay', httpStatus: 200 });
    const par = await Promise.all([ask({ amount: 10, idempotencyKey: 'same-cmd-0002' }), ask({ amount: 10, idempotencyKey: 'same-cmd-0002' })]);
    expect(par.map((x) => x.outcome).sort()).toEqual(['replay', 'sent']);
    expect(awx.creates().length).toBe(2);
    expect(await CompanySweep.countDocuments({ status: 'initiated' })).toBe(2);
  });

  test('réponse perdue (redémarrage entre l\'appel et la réponse) → aucun second virement', async () => {
    awx.mode = 'network';
    const lost = await ask({ amount: 40, idempotencyKey: 'lost-reply-01' });
    expect(lost.outcome).toBe('uncertain');
    expect(awx.transfers.length).toBe(1); // le virement EST parti chez Airwallex
    awx.mode = 'ok';
    // Même commande rejouée : rien de nouveau.
    expect((await ask({ amount: 40, idempotencyKey: 'lost-reply-01' })).outcome).toBe('replay');
    // Nouvelle commande tout de suite : l'envoi incertain compte comme engagé (73 − 40 = 33 → 40 refusés).
    expect((await ask({ amount: 40, idempotencyKey: 'lost-reply-02' })).body.code).toBe('OVER_WITHDRAWABLE');
    // 3 min plus tard : Airwallex est interrogé par request_id, le virement est retrouvé, jamais renvoyé.
    const later = () => new Date(Date.now() + 3 * MIN);
    const r = await svc.requestCompanyWithdrawal({ actor: 'admin:test', currency: 'EUR', loadLedger, amount: 33, idempotencyKey: 'lost-reply-03', now: later });
    expect(r.outcome).toBe('sent');
    const lostDoc = await CompanySweep.findOne({ idempotencyKey: 'company:lost-reply-01' }).lean();
    expect(lostDoc).toMatchObject({ status: 'initiated', payoutId: 'tr_1' });
    expect(awx.transfers.filter((t) => t.request_id === lostDoc.requestId).length).toBe(1);
    expect(eurOf(await loadLedger()).capMinor).toBe(0);
  });

  test('processus mort pendant l\'envoi, virement absent chez Airwallex → bloqué tant que pas éclairci, puis libéré', async () => {
    const dead = await CompanySweep.create({ beneficiaryId: 'ben_company_v4_test', currency: 'EUR', amount: 50, amountMinor: 5000, status: 'sending', idempotencyKey: 'company:dead-01', requestId: 'hps-sweep-dead', sendingAt: new Date(Date.now() - 5 * MIN) });
    const blocked = await ask({ amount: 10, idempotencyKey: 'after-dead-1' });
    expect(blocked.body.code).toBe('UNCERTAIN_WITHDRAWAL');
    expect(awx.creates().length).toBe(0);
    const r = await svc.requestCompanyWithdrawal({ actor: 'admin:test', currency: 'EUR', loadLedger, amount: 10, idempotencyKey: 'after-dead-2', now: () => new Date(Date.now() + 11 * MIN) });
    expect(r.outcome).toBe('sent');
    expect((await CompanySweep.findById(dead._id).lean()).status).toBe('failed');
  });

  test('destination, montant, devise et données incertaines contrôlés AVANT toute réservation', async () => {
    expect((await ask({ amount: 10, beneficiaryId: 'ben_pirate', idempotencyKey: 'x-dest-0001' })).body.code).toBe('DESTINATION_NOT_ALLOWED');
    expect((await ask({ amount: 10.005, idempotencyKey: 'x-amt-00001' })).body.code).toBe('INVALID_AMOUNT');
    expect((await ask({ amount: -5, idempotencyKey: 'x-amt-00002' })).body.code).toBe('INVALID_AMOUNT');
    expect((await ask({ amount: 10, currency: 'EU', idempotencyKey: 'x-cur-00001' })).body.code).toBe('INVALID_CURRENCY');
    const unsure = await svc.requestCompanyWithdrawal({ actor: 'admin:test', currency: 'EUR', amount: 10, idempotencyKey: 'x-ver-00001', loadLedger: async () => computeLedger({ ...baseInput(), fees: null }) });
    expect(unsure.body.code).toBe('TO_VERIFY');
    expect(awx.creates().length).toBe(0);
    expect(await CompanySweep.countDocuments({ status: { $in: ['reserved', 'sending'] } })).toBe(0);
    const J = require('../src/models/FinanceJournal2112');
    expect(await J.countDocuments({ scope: 'company', action: 'refuse' })).toBeGreaterThanOrEqual(5);
  });
});

// ═══ Retraits des prestataires ════════════════════════════════════════════════════════════════════════════════
let seq = 0;
async function provider({ balance = 73 } = {}) {
  seq += 1;
  return Sitter.create({
    name: `GardienV4_${seq}`, email: `v4_${seq}@example.org`, password: 'MotDePasse2112!',
    walletCurrency: 'EUR', walletBalance: balance, ibanHolder: `Gardien ${seq}`, ibanVerified: true,
    payoutMethod: 'iban', airwallexBeneficiaryId: `ben_v4_${seq}`, airwallexBeneficiaryCurrency: 'EUR',
  });
}
function call(handler, { user, body = {}, headers = {} }) {
  return new Promise((resolve) => {
    const res = { statusCode: 200, status(c) { this.statusCode = c; return this; }, json(b) { resolve({ status: this.statusCode, body: b }); return this; } };
    const h = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
    handler({ user, body, headers: h, get: (k) => h[String(k).toLowerCase()] }, res);
  });
}

describe('demande de retrait d\'un prestataire (FINANCE_V4=on)', () => {
  const ctl = require('../src/controllers/walletController');
  beforeAll(() => { process.env.FINANCE_V4 = 'on'; });
  afterAll(() => { delete process.env.FINANCE_V4; });

  test('deux retraits simultanés de 50 € sur 73 € → un seul, solde 23 €', async () => {
    const u = await provider({ balance: 73 });
    const user = { id: String(u._id), role: 'sitter' };
    const [a, b] = await Promise.all([
      call(ctl.requestWithdrawal, { user, body: { amount: 50, method: 'iban' }, headers: { 'Idempotency-Key': 'wd-key-a-001' } }),
      call(ctl.requestWithdrawal, { user, body: { amount: 50, method: 'iban' }, headers: { 'Idempotency-Key': 'wd-key-b-002' } }),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 400]);
    expect([a.body.code, b.body.code]).toContain('INSUFFICIENT_BALANCE');
    expect((await Sitter.findById(u._id).lean()).walletBalance).toBe(23);
    expect(await WT.countDocuments({ userId: u._id, type: 'debit_withdrawal' })).toBe(1);
  });

  test('même demande rejouée (même clé) → un seul débit', async () => {
    const u = await provider({ balance: 100 });
    const user = { id: String(u._id), role: 'sitter' };
    const req = { user, body: { amount: 40, method: 'iban', idempotencyKey: 'tap-twice-0001' } };
    const [a, b] = await Promise.all([call(ctl.requestWithdrawal, req), call(ctl.requestWithdrawal, req)]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect([a.body.replay, b.body.replay].filter(Boolean).length).toBe(1);
    expect(a.body.transactionId).toBe(b.body.transactionId);
    expect((await Sitter.findById(u._id).lean()).walletBalance).toBe(60);
    const tx = await WT.findOne({ userId: u._id, type: 'debit_withdrawal' }).lean();
    expect(tx).toMatchObject({ amountMinor: 4000, idempotencyKey: 'wd:tap-twice-0001' });
  });

  test('montant non exact, devise différente → refusés, rien débité', async () => {
    const u = await provider({ balance: 100 });
    const user = { id: String(u._id), role: 'sitter' };
    expect((await call(ctl.requestWithdrawal, { user, body: { amount: 10.005, method: 'iban' } })).body.code).toBe('INVALID_AMOUNT');
    expect((await call(ctl.requestWithdrawal, { user, body: { amount: 10, method: 'iban', currency: 'USD' } })).body.code).toBe('CURRENCY_MISMATCH');
    expect((await Sitter.findById(u._id).lean()).walletBalance).toBe(100);
  });
});

describe('virement d\'un retrait prestataire (FINANCE_V4=on) : request_id persisté, statut incertain', () => {
  const { processPendingWithdrawals } = require('../src/services/walletService');
  beforeAll(() => { process.env.FINANCE_V4 = 'on'; });
  afterAll(() => { delete process.env.FINANCE_V4; });
  beforeEach(async () => { awx.reset(); awx.balances = { EUR: 1000 }; await WT.deleteMany({ type: 'debit_withdrawal' }); });

  async function readyWithdrawal(amount = 50) {
    const u = await provider({ balance: 0 });
    const bookingId = new mongoose.Types.ObjectId();
    await Booking.collection.insertOne({ _id: bookingId, paidAt: new Date(Date.now() - 12 * DAY), sitterId: u._id, ownerId: new mongoose.Types.ObjectId(), paymentStatus: 'paid', pricing: { totalPrice: 120, commission: 20, netPayout: 100, currency: 'EUR' } });
    await WT.create({ userId: u._id, userRole: 'sitter', type: 'credit_booking', amount: 100, currency: 'EUR', balanceAfter: 100, status: 'completed', bookingId, meta: { withdrawable: true }, createdAt: new Date(Date.now() - 2 * MIN) });
    return WT.create({ userId: u._id, userRole: 'sitter', type: 'debit_withdrawal', amount, currency: 'EUR', balanceAfter: 50, status: 'pending', withdrawalMethod: 'iban' });
  }

  test('réponse perdue → reste « en cours », jamais renvoyé ; retrouvé par request_id', async () => {
    const tx = await readyWithdrawal(50);
    awx.mode = 'network';
    await processPendingWithdrawals('test');
    let t = await WT.findById(tx._id).lean();
    expect(t).toMatchObject({ status: 'processing', referenceId: '', payoutRequestId: `hps-wd-${tx._id}-0` });
    expect(awx.transfers.length).toBe(1);
    awx.mode = 'ok';
    await processPendingWithdrawals('test'); // redémarrage / tick suivant
    expect(awx.creates().length).toBe(1); // aucun second envoi
    await WT.updateOne({ _id: tx._id }, { $set: { processingStartedAt: new Date(Date.now() - 3 * MIN) } });
    await processPendingWithdrawals('test');
    t = await WT.findById(tx._id).lean();
    expect(t.referenceId).toBe('tr_1');
    expect(awx.creates().length).toBe(1);
  });

  test('refus certain (4xx) → remis en file avec un nouveau request_id', async () => {
    const tx = await readyWithdrawal(50);
    awx.mode = 'refuse';
    await processPendingWithdrawals('test');
    const t = await WT.findById(tx._id).lean();
    expect(t).toMatchObject({ status: 'pending', payoutAttempt: 1 });
    awx.mode = 'ok';
    await processPendingWithdrawals('test');
    expect(awx.transfers.map((x) => x.request_id)).toEqual([`hps-wd-${tx._id}-1`]);
  });

  test('notifications rejouées et hors ordre : un seul recrédit, jamais « viré » après un rejet', async () => {
    const T = require('../src/services/withdrawalTransitionsV4');
    const u = await provider({ balance: 0 });
    const tx = await WT.create({ userId: u._id, userRole: 'sitter', type: 'debit_withdrawal', amount: 50, currency: 'EUR', balanceAfter: 0, status: 'processing', referenceId: 'tr_x', withdrawalMethod: 'iban' });
    const f1 = await T.markFailed({ referenceId: 'tr_x' }, { source: 'webhook', reason: 'rejected' });
    const f2 = await T.markFailed({ referenceId: 'tr_x' }, { source: 'webhook', reason: 'rejected' });
    expect([f1.changed, f2.changed]).toEqual([true, false]);
    expect((await Sitter.findById(u._id).lean()).walletBalance).toBe(50);
    const late = await T.markCompleted({ referenceId: 'tr_x' }, { source: 'webhook' });
    expect(late).toMatchObject({ changed: false, anomaly: 'failed_then_completed' });
    expect((await WT.findById(tx._id).lean()).status).toBe('failed');
    const tx2 = await WT.create({ userId: u._id, userRole: 'sitter', type: 'debit_withdrawal', amount: 10, currency: 'EUR', balanceAfter: 0, status: 'processing', referenceId: 'tr_y', withdrawalMethod: 'iban' });
    expect((await T.markCompleted({ referenceId: 'tr_y' })).changed).toBe(true);
    expect((await T.markCompleted({ referenceId: 'tr_y' })).changed).toBe(false);
    expect((await WT.findById(tx2._id).lean()).status).toBe('completed');
  });
});

// ═══ Routes de lecture ════════════════════════════════════════════════════════════════════════════════════════
describe('routes /admin/finance-v4 (lecture)', () => {
  const express = require('express');
  const request = require('supertest');
  let app;
  const ADMIN = { 'x-test-user': 'a1', 'x-test-role': 'admin' };
  beforeAll(() => {
    app = express(); app.use(express.json());
    app.use('/admin', require('../src/routes/adminRoutes'));
    app.use('/admin/finance-v4', require('../src/routes/adminFinanceV4'));
  });
  beforeEach(() => { awx.reset(); });

  test('refus côté serveur sans le rôle admin', async () => {
    expect((await request(app).get('/admin/finance-v4/payments')).status).toBe(401);
    expect((await request(app).get('/admin/finance-v4/payments').set({ 'x-test-user': 'u', 'x-test-role': 'sitter' })).status).toBe(403);
  });

  test('paiements, portefeuilles, retraits, boutique, comptabilité, plafond : 200 et formes attendues', async () => {
    const u = await provider({ balance: 0 });
    const owner = new mongoose.Types.ObjectId();
    const id = new mongoose.Types.ObjectId();
    await Booking.collection.insertOne({ _id: id, ownerId: owner, sitterId: u._id, paidAt: new Date(Date.now() - 2 * DAY), paymentStatus: 'paid', paymentProvider: 'airwallex', payoutStatus: 'scheduled', confirmationStatus: 'awaiting_start', airwallexPaymentIntentId: 'int_route_1', pricing: { totalPrice: 192, commission: 32, netPayout: 160, currency: 'EUR' } });
    const p = await request(app).get('/admin/finance-v4/payments?period=30d').set(ADMIN);
    expect(p.status).toBe(200);
    const row = p.body.items.find((x) => x.id === String(id));
    expect(row).toMatchObject({ ref: `P-${String(id).slice(-6)}`, paymentId: 'int_route_1', collectedMinor: 19200, providerShareMinor: 16000, commissionMinor: 3200, feesMinor: null, providerShareState: 'blocked_before_start' });
    expect(p.body.feesKnown).toBe(false);
    const d = await request(app).get(`/admin/finance-v4/payments/${id}`).set(ADMIN);
    expect(d.status).toBe(200);
    expect(d.body.timeline.map((x) => x.what)).toEqual(expect.arrayContaining(['payment_collected']));
    for (const r of ['wallets?period=2y', 'withdrawals?period=6m', 'shop', 'books', 'company-cap', 'journal', `allocations?providerId=${u._id}`]) {
      // eslint-disable-next-line no-await-in-loop
      const x = await request(app).get(`/admin/finance-v4/${r}`).set(ADMIN);
      expect([r, x.status]).toEqual([r, 200]);
    }
    const csv = await request(app).get('/admin/finance-v4/books?format=csv').set(ADMIN);
    expect(csv.status).toBe(200);
    expect(csv.text).toMatch(/date;currency;collectedMinor/);
    const cap = await request(app).get('/admin/finance-v4/company-cap').set(ADMIN);
    expect(cap.body).toMatchObject({ active: false, scope: 'all_history' });
    expect(cap.body.currencies.find((c) => c.currency === 'EUR').capMinor).toBeNull(); // frais inconnus → À vérifier
  });

  test('/admin/payouts : l\'euro et le dollar ne sont plus additionnés', async () => {
    await Booking.collection.insertOne({ ownerId: new mongoose.Types.ObjectId(), sitterId: new mongoose.Types.ObjectId(), paidAt: new Date(), paymentStatus: 'paid', paymentProvider: 'airwallex', pricing: { totalPrice: 60, commission: 10, netPayout: 50, currency: 'USD' } });
    const r = await request(app).get('/admin/payouts').set(ADMIN);
    expect(r.status).toBe(200);
    expect(r.body.byCurrency.USD).toMatchObject({ commission: 10, bookingCount: 1 });
    expect(r.body.summary.commissionAllTime).toBe(r.body.byCurrency.EUR.commission); // euros seulement
  });
});
