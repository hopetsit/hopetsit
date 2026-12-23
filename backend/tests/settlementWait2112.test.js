// 21/12/2026 (FLO, ordre de Daniel) — « le prestataire est payé avec l'argent du propriétaire, quand Airwallex l'a
// réglé ». Un refus « insufficient Wallet balance » n'est plus un échec : le retrait attend le règlement, avec une date
// prévue, puis part tout seul, le plus ancien d'abord, jamais au-delà du solde disponible.
//
// AUCUN appel réseau réel : `fetch` = faux Airwallex (hôte .invalid), base Mongo en mémoire, identifiants factices.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.AIRWALLEX_CLIENT_ID = 'fake-client-id-for-tests';
process.env.AIRWALLEX_API_KEY = 'fake-api-key-for-tests';
process.env.AIRWALLEX_BASE_URL = 'https://airwallex.test.invalid';
delete process.env.AIRWALLEX_SETTLEMENT_DAYS;

jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => ({ ok: true })) }));

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { sendNotification } = require('../src/services/notificationSender');

const DAY = 86400000;

// ── Faux Airwallex ──────────────────────────────────────────────────────────
const awx = {
  calls: [],
  balances: null,
  transferError: null, // { status, code, message } pour TOUS les virements tant qu'il est posé
  pending: null, // règlements en attente (financial_transactions) ; null = 401 (droits insuffisants)
  reset() { this.calls = []; this.balances = null; this.transferError = null; this.pending = null; },
  transfers() { return this.calls.filter((c) => c.path === '/api/v1/transfers/create').map((c) => c.body); },
};
function respond(status, data) {
  const text = JSON.stringify(data);
  return { ok: status >= 200 && status < 300, status, text: async () => text, json: async () => data };
}
global.fetch = jest.fn(async (url, opts = {}) => {
  const u = new URL(url);
  expect(u.hostname).toBe('airwallex.test.invalid'); // jamais le vrai Airwallex
  const body = opts.body ? JSON.parse(opts.body) : null;
  const path = u.pathname;
  awx.calls.push({ method: opts.method || 'GET', path, body, query: Object.fromEntries(u.searchParams) });
  if (path === '/api/v1/authentication/login') {
    return respond(200, { token: 'fake-token', expires_at: new Date(Date.now() + 3600e3).toISOString() });
  }
  if (path === '/api/v1/balances/current') {
    if (!awx.balances) return respond(500, { message: 'balances unavailable' });
    return respond(200, Object.entries(awx.balances).map(([currency, v]) => ({ currency, available_amount: v })));
  }
  if (path === '/api/v1/financial_transactions') {
    if (!awx.pending) return respond(401, { code: 'unauthorized', message: 'Admin permissions required' });
    return respond(200, { has_more: false, items: awx.pending });
  }
  if (path === '/api/v1/transfers/create') {
    if (awx.transferError) {
      const e = awx.transferError;
      return respond(e.status, { code: e.code, message: e.message });
    }
    return respond(201, { id: `tr_test_${awx.calls.length}`, status: 'PENDING' });
  }
  const m = /^\/api\/v1\/beneficiaries\/([^/]+)$/.exec(path);
  if (m) return respond(200, { id: m[1], beneficiary: { bank_details: { account_currency: 'EUR' } } });
  return respond(404, { message: `unexpected ${path}` });
});

const wait = require('../src/services/settlementWait2112');

// ═══ 1. Règle de date (pure) ═════════════════════════════════════════════════
describe('règle de date du virement', () => {
  test('délai réglable, 10 jours par défaut, valeur absurde → 10', () => {
    expect(wait.settlementDelayDays({})).toBe(10);
    expect(wait.settlementDelayDays({ AIRWALLEX_SETTLEMENT_DAYS: '7' })).toBe(7);
    expect(wait.settlementDelayDays({ AIRWALLEX_SETTLEMENT_DAYS: 'abc' })).toBe(10);
    expect(wait.settlementDelayDays({ AIRWALLEX_SETTLEMENT_DAYS: '-3' })).toBe(10);
  });

  test('cas Alex : payé le 16/12 à 21 h 12, demandé le 21/12 → prévu le 26/12', () => {
    const r = wait.expectedSettlement({
      paidDates: [new Date('2026-12-16T21:12:28Z')],
      now: new Date('2026-12-21T01:30:00Z'),
      delayDays: 10,
    });
    expect(r.source).toBe('estimate');
    expect(wait.shortDayFr(r.at)).toBe('26/12');
  });

  test('jamais dans le passé : au moins demain', () => {
    const now = new Date('2026-12-21T10:00:00Z');
    const at = wait.expectedSettlementAt({ paidDates: [new Date('2026-11-01T10:00:00Z')], now, delayDays: 10 });
    expect(at.getTime()).toBe(now.getTime() + DAY);
  });

  test('la date donnée par Airwallex fait foi', () => {
    const r = wait.expectedSettlement({
      paidDates: [new Date('2026-12-16T21:12:28Z')], now: new Date('2026-12-21T01:30:00Z'),
      airwallexDate: '2026-12-24T08:00:00',
    });
    expect(r.source).toBe('airwallex');
    expect(wait.shortDayFr(r.at)).toBe('24/12');
  });

  test('crédits consommés dans l\'ordre d\'arrivée (premier arrivé, premier retiré)', () => {
    const credits = [
      { amount: 50, paidAt: '2026-11-01T10:00:00Z' },
      { amount: 160, paidAt: '2026-12-16T21:12:00Z' },
      { amount: 30, paidAt: '2026-12-19T10:00:00Z' },
    ];
    // 50 € déjà retirés : le retrait de 160 € est financé par le 2e crédit seulement.
    expect(wait.fundingPaidDates({ credits, consumedBefore: 50, amount: 160 }).map((d) => d.toISOString()))
      .toEqual(['2026-12-16T21:12:00.000Z']);
    // Rien retiré avant : 160 € = 1er crédit + une partie du 2e.
    expect(wait.fundingPaidDates({ credits, consumedBefore: 0, amount: 160 }).length).toBe(2);
  });

  test('règlements Airwallex en attente : date à laquelle le solde couvrira le montant', () => {
    const pending = [
      { currency: 'EUR', net: 100, status: 'PENDING', estimated_settled_at: '2026-12-24T00:00:00' },
      { currency: 'EUR', net: 200, status: 'PENDING', estimated_settled_at: '2026-12-26T00:00:00' },
      { currency: 'USD', net: 999, status: 'PENDING', estimated_settled_at: '2026-12-22T00:00:00' },
    ];
    const d = wait.dateFromPendingSettlements({ available: 34.12, pending, needed: 160, currency: 'EUR' });
    expect(wait.shortDayFr(d)).toBe('26/12');
    expect(wait.dateFromPendingSettlements({ available: 200, pending, needed: 160, currency: 'EUR' })).toBeNull();
  });

  test('solde connu insuffisant → on ne vire pas ; solde illisible → Airwallex tranche', () => {
    const plan = { ok: true, sourceCurrency: 'EUR', rule: 'cross_currency_source_amount' };
    expect(wait.fundsShort({ plan, balances: { EUR: 34.12 }, amount: 160 })).toBe(true);
    expect(wait.fundsShort({ plan, balances: { EUR: 160 }, amount: 160 })).toBe(false);
    expect(wait.fundsShort({ plan, balances: null, amount: 160 })).toBe(false);
  });
});

// ═══ 2. processPendingWithdrawals (faux réseau, vraie base) ═══════════════════
let mongo; let Sitter; let WT; let Booking;
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  Sitter = require('../src/models/Sitter');
  WT = require('../src/models/WalletTransaction');
  Booking = require('../src/models/Booking');
  await Promise.all([Sitter.init(), WT.init()]);
}, 60000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
beforeEach(async () => {
  awx.reset();
  require('../src/services/airwallexService')._resetPendingSettlementsCache();
  sendNotification.mockClear();
  await WT.deleteMany({});
});

let seq = 0;
/** Gardien avec un bénéficiaire Airwallex déjà créé (compte en USD comme Alex, ou en EUR). */
async function sitter({ benCur = 'USD', email, ben, Model } = {}) {
  seq += 1;
  return (Model || Sitter).create({
    name: `Gardien${seq}`, email: email || `wait2112_${seq}@example.org`, password: 'MotDePasse2112!',
    walletCurrency: 'EUR', walletBalance: 0, ibanHolder: `Gardien ${seq}`, ibanVerified: true,
    payoutMethod: 'iban', airwallexBeneficiaryId: ben || `ben_wait_${seq}`, airwallexBeneficiaryCurrency: benCur,
  });
}
const OWNER = new mongoose.Types.ObjectId();
/** Réservation payée par un propriétaire (insérée telle quelle) + crédit du net au portefeuille. */
async function paidBooking(u, { net, paidAt, role = 'sitter', at = new Date(Date.now() - 120000), provider }) {
  const bookingId = new mongoose.Types.ObjectId();
  const commission = Math.round(net * 0.2 * 100) / 100;
  await Booking.collection.insertOne({
    _id: bookingId, paidAt, [role === 'walker' ? 'walkerId' : 'sitterId']: (provider || u)._id, ownerId: OWNER,
    paymentStatus: 'paid', pricing: { totalPrice: net + commission, commission, netPayout: net, currency: 'EUR' },
  });
  await WT.create({
    userId: u._id, userRole: role, type: 'credit_booking', amount: net, currency: 'EUR', balanceAfter: net,
    status: 'completed', bookingId, meta: { withdrawable: true }, createdAt: at,
  });
  return bookingId;
}
async function withdraw(u, { amount, createdAt = new Date(), role = 'sitter' }) {
  return WT.create({
    userId: u._id, userRole: role, type: 'debit_withdrawal', amount, currency: 'EUR', balanceAfter: 0,
    status: 'pending', withdrawalMethod: 'iban', createdAt,
  });
}
async function paidThenWithdraw(u, { amount, paidAt, createdAt = new Date() }) {
  await paidBooking(u, { net: amount, paidAt, at: new Date(createdAt.getTime() - 60000) });
  return withdraw(u, { amount, createdAt });
}
const SETTLED = () => new Date(Date.now() - 12 * DAY); // payé il y a 12 jours : réglé (délai 10 j)

describe('retrait sans fonds réglés → attend le règlement (pas un échec)', () => {
  const { processPendingWithdrawals } = require('../src/services/walletService');

  test('cas Alex : payé il y a 5 jours → aucun virement, attente, date = paiement + 10 j', async () => {
    const u = await sitter();
    const paidAt = new Date(Date.now() - 5 * DAY);
    const tx = await paidThenWithdraw(u, { amount: 160, paidAt });
    awx.balances = { EUR: 34.12 };
    await processPendingWithdrawals('test');
    expect(awx.transfers().length).toBe(0);
    const t = await WT.findById(tx._id).lean();
    expect(t.status).toBe('pending');
    expect(t.awaitingSettlement).toBe(true);
    expect(Math.abs(new Date(t.expectedSettlementAt) - (paidAt.getTime() + 10 * DAY))).toBeLessThan(1000);
    expect(t.failureReason).toContain('Attend le règlement Airwallex');
    expect(t.failureReason).toContain('virement prévu vers le');
    expect(sendNotification).not.toHaveBeenCalled(); // aucun message d'échec au prestataire
  });

  test('argent d\'un autre propriétaire jamais utilisé : même avec 5 000 € disponibles, Alex attend SON règlement', async () => {
    const u = await sitter();
    const tx = await paidThenWithdraw(u, { amount: 160, paidAt: new Date(Date.now() - 5 * DAY) });
    awx.balances = { EUR: 5000 };
    await processPendingWithdrawals('test');
    expect(awx.transfers().length).toBe(0);
    expect((await WT.findById(tx._id).lean()).awaitingSettlement).toBe(true);
  });

  test('retrait financé par deux réservations : attend la plus récente', async () => {
    const u = await sitter({ benCur: 'EUR' });
    await paidBooking(u, { net: 100, paidAt: SETTLED(), at: new Date(Date.now() - 3 * 60000) });
    const late = new Date(Date.now() - 3 * DAY);
    await paidBooking(u, { net: 60, paidAt: late, at: new Date(Date.now() - 2 * 60000) });
    const tx = await withdraw(u, { amount: 160 });
    awx.balances = { EUR: 5000 };
    await processPendingWithdrawals('test');
    expect(awx.transfers().length).toBe(0);
    const t = await WT.findById(tx._id).lean();
    expect(Math.abs(new Date(t.expectedSettlementAt) - (late.getTime() + 10 * DAY))).toBeLessThan(1000);
  });

  test('refus « insufficient Wallet balance » d\'Airwallex (solde illisible) → attente, pas d\'échec', async () => {
    const u = await sitter({ benCur: 'EUR' });
    const tx = await paidThenWithdraw(u, { amount: 160, paidAt: SETTLED() });
    awx.balances = null;
    awx.transferError = { status: 400, code: 'validation_error', message: 'There is insufficient Wallet balance to fund this transfer. Top up your Wallet balance or provide a lower amount.' };
    await processPendingWithdrawals('test');
    expect(awx.transfers().length).toBe(1);
    const t = await WT.findById(tx._id).lean();
    expect(t.status).toBe('pending');
    expect(t.awaitingSettlement).toBe(true);
    expect(t.failureReason).toContain('Cause Airwallex : ');
    expect(t.failureReason).toContain('insufficient Wallet balance');
    expect(new Date(t.expectedSettlementAt).getTime()).toBeGreaterThan(Date.now());
    expect(sendNotification).not.toHaveBeenCalled();
  });

  test('date lue chez Airwallex (règlements en attente) quand la clé le permet', async () => {
    const u = await sitter();
    const tx = await paidThenWithdraw(u, { amount: 160, paidAt: SETTLED() });
    awx.balances = { EUR: 34.12 };
    const settle = new Date(Date.now() + 3 * DAY);
    awx.pending = [{ currency: 'EUR', net: 300, status: 'PENDING', estimated_settled_at: settle.toISOString().slice(0, 19) }];
    await processPendingWithdrawals('test');
    const t = await WT.findById(tx._id).lean();
    expect(t.awaitingSettlement).toBe(true);
    expect(Math.abs(new Date(t.expectedSettlementAt) - settle)).toBeLessThan(DAY);
    expect(t.failureReason).toContain('date de règlement donnée par Airwallex');
    expect(awx.calls.filter((c) => c.path === '/api/v1/financial_transactions').every((c) => c.method === 'GET')).toBe(true);
  });

  test('premier arrivé, premier payé entre retraits réglés', async () => {
    const a = await sitter();
    const b = await sitter();
    const old = await paidThenWithdraw(a, { amount: 160, paidAt: SETTLED(), createdAt: new Date(Date.now() - 3600e3) });
    const young = await paidThenWithdraw(b, { amount: 20, paidAt: SETTLED(), createdAt: new Date() });
    awx.balances = { EUR: 34.12 }; // 20 € passeraient, mais le retrait réglé de 160 € est arrivé avant
    await processPendingWithdrawals('test');
    expect(awx.transfers().length).toBe(0);
    expect((await WT.findById(young._id).lean()).awaitingSettlement).toBe(true);
    awx.calls = [];
    awx.balances = { EUR: 500 };
    await processPendingWithdrawals('test');
    const ts = awx.transfers();
    expect(ts.map((t) => [t.beneficiary_id, t.source_amount])).toEqual([[a.airwallexBeneficiaryId, 160], [b.airwallexBeneficiaryId, 20]]);
    expect((await WT.findById(old._id).lean()).status).toBe('processing');
  });

  test('un retrait pas encore réglé ne bloque pas un retrait réglé arrivé après', async () => {
    const a = await sitter();
    const b = await sitter();
    const old = await paidThenWithdraw(a, { amount: 160, paidAt: new Date(Date.now() - 2 * DAY), createdAt: new Date(Date.now() - 3600e3) });
    await paidThenWithdraw(b, { amount: 20, paidAt: SETTLED(), createdAt: new Date() });
    awx.balances = { EUR: 34.12 };
    await processPendingWithdrawals('test');
    expect(awx.transfers().map((t) => [t.beneficiary_id, t.source_amount])).toEqual([[b.airwallexBeneficiaryId, 20]]);
    expect((await WT.findById(old._id).lean()).awaitingSettlement).toBe(true);
  });

  test('jamais au-delà du solde : 3 × 20 € avec 50 € disponibles → 2 partent, le 3e attend', async () => {
    const u = await sitter({ benCur: 'EUR' });
    const t0 = Date.now() - 3 * 3600e3;
    const txs = [];
    for (let i = 0; i < 3; i += 1) {
      txs.push(await paidThenWithdraw(u, { amount: 20, paidAt: SETTLED(), createdAt: new Date(t0 + i * 60000) }));
    }
    awx.balances = { EUR: 50 };
    await processPendingWithdrawals('test');
    expect(awx.transfers().length).toBe(2);
    const last = await WT.findById(txs[2]._id).lean();
    expect(last.status).toBe('pending');
    expect(last.awaitingSettlement).toBe(true);
  });

  test('versement réussi ensuite : montant exact (la part nette), attente levée, raison effacée', async () => {
    const u = await sitter();
    await paidBooking(u, { net: 200, paidAt: SETTLED() }); // 200 € nets crédités, 160 € retirés
    const tx = await withdraw(u, { amount: 160 });
    awx.balances = { EUR: 34.12 };
    await processPendingWithdrawals('test');
    expect((await WT.findById(tx._id).lean()).awaitingSettlement).toBe(true);
    awx.calls = [];
    awx.balances = { EUR: 353.77 };
    await processPendingWithdrawals('test');
    expect(awx.transfers()).toEqual([expect.objectContaining({
      beneficiary_id: u.airwallexBeneficiaryId, source_currency: 'EUR', source_amount: 160, transfer_currency: 'USD',
    })]);
    const t = await WT.findById(tx._id).lean();
    expect(t.status).toBe('processing');
    expect(t.awaitingSettlement).toBe(false);
    expect(t.failureReason).toBe('');
    expect(sendNotification).toHaveBeenCalledWith(expect.objectContaining({ type: 'withdrawal_initiated' }));
  });
});

describe('bonne personne, bon compte', () => {
  const { processPendingWithdrawals, withdrawalFunding } = require('../src/services/walletService');
  const Walker = require('../src/models/Walker');

  test('bénéficiaire aussi enregistré chez une AUTRE personne → refusé, rien n\'est envoyé', async () => {
    const victim = await sitter({ ben: 'ben_shared_x' });
    const thief = await sitter({ ben: 'ben_shared_x' });
    const tx = await paidThenWithdraw(thief, { amount: 30, paidAt: SETTLED() });
    awx.balances = { EUR: 1000 };
    await processPendingWithdrawals('test');
    expect(awx.transfers().length).toBe(0);
    const t = await WT.findById(tx._id).lean();
    expect(t.status).toBe('pending');
    expect(t.failureReason).toContain('autre personne');
    expect(t.failureReason).toContain(String(victim._id));
  });

  test('même personne, profils gardien + promeneur (même e-mail) : son propre compte, accepté', async () => {
    const mail = `trois_profils_${Date.now()}@example.org`;
    const s = await sitter({ email: mail, ben: 'ben_same_person' });
    const w = await sitter({ email: mail, ben: 'ben_same_person', Model: Walker });
    await paidBooking(w, { net: 25, paidAt: SETTLED(), role: 'walker' });
    await withdraw(w, { amount: 25, role: 'walker' });
    awx.balances = { EUR: 1000 };
    await processPendingWithdrawals('test');
    expect(awx.transfers()).toEqual([expect.objectContaining({ beneficiary_id: 'ben_same_person', source_amount: 25 })]);
    expect(String(s.email)).toBe(String(w.email));
  });

  test('compte changé pendant l\'attente : le virement part vers le compte en vigueur au moment du virement', async () => {
    const u = await sitter({ ben: 'ben_old_account' });
    await paidThenWithdraw(u, { amount: 40, paidAt: SETTLED() });
    awx.balances = { EUR: 10 };
    await processPendingWithdrawals('test');
    expect(awx.transfers().length).toBe(0);
    await Sitter.updateOne({ _id: u._id }, { $set: { airwallexBeneficiaryId: 'ben_new_account' } });
    awx.calls = [];
    awx.balances = { EUR: 1000 };
    await processPendingWithdrawals('test');
    expect(awx.transfers().map((t) => t.beneficiary_id)).toEqual(['ben_new_account']);
  });

  test('réservation source d\'un autre prestataire → refusé', async () => {
    const me = await sitter();
    const other = await sitter();
    await paidBooking(me, { net: 50, paidAt: SETTLED(), provider: other }); // crédit à moi d'une réservation d'un autre
    const tx = await withdraw(me, { amount: 50 });
    awx.balances = { EUR: 1000 };
    await processPendingWithdrawals('test');
    expect(awx.transfers().length).toBe(0);
    expect((await WT.findById(tx._id).lean()).failureReason).toContain('autre prestataire');
  });

  test('rapprochement : réservations sources avec propriétaire, payé, commission, net, dates', async () => {
    const u = await sitter();
    const paidAt = new Date('2026-12-16T21:12:28Z');
    const bid = await paidBooking(u, { net: 160, paidAt });
    const tx = await withdraw(u, { amount: 160 });
    const f = await withdrawalFunding(tx.toObject());
    expect(f.sources).toEqual([expect.objectContaining({
      bookingId: String(bid), part: 160, total: 192, commission: 32, net: 160, ownBooking: true,
    })]);
    expect(wait.shortDayFr(f.sources[0].settleAt)).toBe('26/12');
    expect(f.uncovered).toBe(0);
  });
});

// ═══ 3. Ce que voit le prestataire ════════════════════════════════════════════
describe('vue du retrait (app / site)', () => {
  const { walletTransactionView0812 } = require('../src/utils/money0812');
  test('« awaiting_settlement » + date prévue ; une cause IBAN reste prioritaire', () => {
    const at = new Date('2026-12-26T21:12:28Z');
    const v = walletTransactionView0812({
      _id: 'x', type: 'debit_withdrawal', status: 'pending', amount: 160, currency: 'EUR',
      awaitingSettlement: true, expectedSettlementAt: at, failureReason: '[21/12 02:29] Attend le règlement Airwallex — …',
    });
    expect(v.issue).toBe('awaiting_settlement');
    expect(v.expectedAt).toBe(at.toISOString());
    const iban = walletTransactionView0812({
      _id: 'y', type: 'debit_withdrawal', status: 'pending', amount: 10, awaitingSettlement: true,
      expectedSettlementAt: at, failureReason: '[x] IBAN non configuré par le prestataire — retrait en attente.',
    });
    expect(iban.issue).toBe('iban_missing');
    expect(iban.expectedAt).toBeNull();
  });

  test('GET /wallet : date du prochain virement prévu', async () => {
    const { getWallet } = require('../src/controllers/walletController');
    const u = await sitter();
    const at = new Date(Date.now() + 5 * DAY);
    await WT.create({
      userId: u._id, userRole: 'sitter', type: 'debit_withdrawal', amount: 160, currency: 'EUR', balanceAfter: 0,
      status: 'pending', withdrawalMethod: 'iban', awaitingSettlement: true, expectedSettlementAt: at,
    });
    let body;
    const res = { status() { return this; }, json(b) { body = b; return this; } };
    await getWallet({ user: { id: String(u._id), _id: u._id, role: 'sitter' } }, res);
    expect(body.nextTransferAt).toBe(at.toISOString());
    expect(body.pendingWithdrawals).toBe(1);
  });
});

// ═══ 4. Admin : « crédité » sans la ligne d'historique (cas Alex : 320 affiché pour 160 gagnés) ═══════════════
test('GET /admin/wallets : une réservation de 160 € nets = 160 crédités, pas 320', async () => {
  const { walletMovesPipeline } = require('../src/utils/walletMoves2112');
  const u = await sitter();
  const bookingId = new mongoose.Types.ObjectId();
  const base = { userId: u._id, userRole: 'sitter', type: 'credit_booking', amount: 160, currency: 'EUR', bookingId, status: 'completed' };
  await WT.create({ ...base, balanceAfter: 0, meta: { withdrawable: false } }); // historique au paiement
  await WT.create({ ...base, balanceAfter: 160, meta: { withdrawable: true } }); // vrai crédit au rendu
  await WT.create({ userId: u._id, userRole: 'sitter', type: 'debit_withdrawal', amount: 160, currency: 'EUR', balanceAfter: 0, status: 'pending', withdrawalMethod: 'iban' });
  const [m] = await WT.aggregate([{ $match: { userId: u._id } }, ...walletMovesPipeline()]);
  expect(m.credited).toBe(160);
  expect(m.withdrawn).toBe(160);
});

// ═══ 24/12/2026 (BOB, accord de Daniel : « fais-le », « il faut qu'Alex soit payé vers le 26 ») ═══════════════════
describe('24/12 — la date prévue ne glisse plus le dernier jour', () => {
  test('cas Alex, le matin du 26/12 : le virement est prévu ce soir, on lit toujours « 26/12 »', () => {
    const now = new Date('2026-12-26T09:00:00Z');
    const r = wait.expectedSettlement({ paidDates: [new Date('2026-12-16T21:12:28Z')], now, delayDays: 10 });
    expect(r.at.toISOString()).toBe('2026-12-26T21:12:28.000Z');
    expect(wait.shortDayFr(r.at)).toBe('26/12');
  });
  test('une heure avant : toujours le jour dit ; une heure APRÈS (solde encore court) : demain', () => {
    const paid = [new Date('2026-12-16T21:12:28Z')];
    expect(wait.expectedSettlement({ paidDates: paid, now: new Date('2026-12-26T20:12:28Z'), delayDays: 10 }).at.toISOString()).toBe('2026-12-26T21:12:28.000Z');
    const apres = new Date('2026-12-26T22:12:28Z');
    expect(wait.expectedSettlement({ paidDates: paid, now: apres, delayDays: 10 }).at.getTime()).toBe(apres.getTime() + DAY);
  });
  test('la date donnée par Airwallex reste prioritaire, même dans la journée', () => {
    const now = new Date('2026-12-26T09:00:00Z');
    const r = wait.expectedSettlement({ paidDates: [new Date('2026-12-16T21:12:28Z')], now, delayDays: 10, airwallexDate: '2026-12-26T15:00:00Z' });
    expect(r).toMatchObject({ source: 'airwallex' });
    expect(r.at.toISOString()).toBe('2026-12-26T15:00:00.000Z');
  });
});

describe('24/12 — virements : le jour prévu et le refus certain', () => {
  const { processPendingWithdrawals } = require('../src/services/walletService');

  test('le jour prévu, quelques heures avant : aucun virement, et la date écrite reste celle du jour', async () => {
    const u = await sitter();
    const paidAt = new Date(Date.now() - 10 * DAY + 4 * 3600000); // réglé dans 4 heures
    const tx = await paidThenWithdraw(u, { amount: 160, paidAt });
    awx.balances = { EUR: 79.68 };
    await processPendingWithdrawals('test');
    expect(awx.transfers().length).toBe(0);
    const t = await WT.findById(tx._id).lean();
    expect(t).toMatchObject({ status: 'pending', awaitingSettlement: true });
    expect(Math.abs(new Date(t.expectedSettlementAt) - (paidAt.getTime() + 10 * DAY))).toBeLessThan(1000); // pas « demain »
    expect(t.failureReason).toContain(`prévu vers le ${wait.shortDayFr(new Date(paidAt.getTime() + 10 * DAY))}`);
  });

  test('refus CERTAIN d\'Airwallex (400) : le retrait reste à retenter, mais n\'est plus rangé « attend le règlement »', async () => {
    const u = await sitter();
    const tx = await paidThenWithdraw(u, { amount: 160, paidAt: SETTLED() });
    await WT.updateOne({ _id: tx._id }, { $set: { awaitingSettlement: true, expectedSettlementAt: new Date(Date.now() - DAY), failureReason: '[x] Attend le règlement Airwallex — …' } });
    awx.balances = { EUR: 500 };
    awx.transferError = { status: 400, code: 'invalid_argument', message: 'beneficiary bank details are invalid' };
    await processPendingWithdrawals('test');
    expect(awx.transfers().length).toBe(1); // tenté une fois, refusé
    const t = await WT.findById(tx._id).lean();
    expect(t.status).toBe('pending');
    expect(t.awaitingSettlement).toBe(false);
    expect(t.expectedSettlementAt == null).toBe(true);
    expect(t.failureReason).toMatch(/Virement Airwallex : .*beneficiary bank details are invalid/);
    expect(t.failureReason).not.toContain('Attend le règlement');
  });

  test('« solde insuffisant » reste une ATTENTE, pas un refus (règle du 21/12 inchangée)', async () => {
    const u = await sitter();
    const tx = await paidThenWithdraw(u, { amount: 160, paidAt: SETTLED() });
    awx.transferError = { status: 400, code: 'insufficient_fund', message: 'insufficient Wallet balance' };
    await processPendingWithdrawals('test');
    const t = await WT.findById(tx._id).lean();
    expect(t).toMatchObject({ status: 'pending', awaitingSettlement: true });
    expect(t.failureReason).toContain('Attend le règlement Airwallex');
  });
});

