// 21/12/2026 (FLO, décision de Daniel) — retrait société vers le 2e compte Airwallex « HoPetSit Bénéfices ».
// AUCUN appel réseau réel : `fetch` = faux Airwallex (hôte .invalid), base Mongo en mémoire, identifiants factices.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.AIRWALLEX_CLIENT_ID = 'fake-client-id-for-tests';
process.env.AIRWALLEX_API_KEY = 'fake-api-key-for-tests';
process.env.AIRWALLEX_BASE_URL = 'https://airwallex.test.invalid';
process.env.COMPANY_AIRWALLEX_BENEFICIARY_ID = 'ben_company_legacy_test';
process.env.COMPANY_SWEEP_ONLY_PROFIT_3012 = 'off'; // 30/12 — ces essais portent sur l'ANCIEN chemin (bénéficiaire), fermé par défaut depuis
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => ({ ok: true })) }));

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const PAYMENTS_WALLET = '1111222233334444'; // numéro Airwallex Pay (factice) du compte des paiements
const PROFIT_WALLET = '5555666677778888'; // numéro Airwallex Pay (factice) du compte Bénéfices
process.env.COMPANY_PROFIT_TEST_NUMBER = PROFIT_WALLET;
const MIN = 60000;

const awx = {
  calls: [], transfers: [], walletInfo: 'ok',
  reset() { this.calls = []; this.transfers = []; this.walletInfo = 'ok'; this.refuse = false; require('../src/services/airwallexService')._resetOwnWalletCache(); },
  creates() { return this.calls.filter((c) => c.method === 'POST' && c.path === '/api/v1/transfers/create'); },
};
const respond = (status, data) => ({ ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(data), json: async () => data });
global.fetch = jest.fn(async (url, opts = {}) => {
  const u = new URL(url);
  expect(u.hostname).toBe('airwallex.test.invalid');
  const body = opts.body ? JSON.parse(opts.body) : null;
  const method = opts.method || 'GET';
  const version = String((opts.headers || {})['x-api-version'] || '');
  awx.calls.push({ method, path: u.pathname, body, version });
  if (u.pathname === '/api/v1/authentication/login') return respond(200, { token: 't', expires_at: new Date(Date.now() + 3600e3).toISOString() });
  if (u.pathname === '/api/v1/account/wallet_info') {
    if (awx.walletInfo === 'denied') return respond(403, { code: 'access_denied', message: 'missing permission' });
    return respond(200, { account_name: 'CARDELLI HERMANOS LIMITED', account_number: PAYMENTS_WALLET });
  }
  // 30/12 — comme le vrai : DIGITAL_WALLET n'existe pas avant la version 2025-04-25 (1er retrait réel refusé ce jour-là).
  if (/^\/api\/v1\/transfers\/(create|validate)$/.test(u.pathname) && method === 'POST' && body.beneficiary && (version < '2025-04-25' || awx.refuse)) {
    return respond(400, { code: 'validation_failed', message: 'The request failed our schema validation. Refer to the errors object for erroneous fields, codes and parameters.', details: { errors: [{ source: 'beneficiary.digital_wallet.id_value', code: 'invalid_argument', params: { v: body.beneficiary.digital_wallet.id_value } }] } });
  }
  if (u.pathname === '/api/v1/transfers/validate' && method === 'POST') return respond(200, 'OK');
  if (u.pathname === '/api/v1/transfers/create' && method === 'POST') {
    if (awx.transfers.some((t) => t.request_id === body.request_id)) return respond(400, { code: 'duplicate_request', message: 'request_id already used' });
    await new Promise((r) => setTimeout(r, 30));
    const t = { id: `tr_${awx.transfers.length + 1}`, status: 'SCHEDULED', ...body };
    awx.transfers.push(t);
    return respond(201, t);
  }
  if (u.pathname === '/api/v1/transfers' && method === 'GET') {
    return respond(200, { items: awx.transfers.filter((t) => t.request_id === u.searchParams.get('request_id')) });
  }
  return respond(404, { message: `unexpected ${u.pathname}` });
});

// Plafond de test : 73 € moins tout ce qui est réservé / en cours / envoyé (comme financeLedgerV4 et companyBalance2112).
let CompanySweep;
const loadLedger = async () => {
  const used = (await CompanySweep.find({ status: { $in: ['reserved', 'sending', 'initiated', 'completed'] } }).lean())
    .reduce((s, x) => s + (x.amountMinor != null ? x.amountMinor : Math.round(x.amount * 100)), 0);
  return { currencies: [{ currency: 'EUR', capMinor: Math.max(0, 7300 - used) }] };
};

let mongo;
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  CompanySweep = require('../src/models/CompanySweep');
  await Promise.all([CompanySweep.init(), require('../src/models/FinanceLock2112').init()]);
}, 60000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });

const svc = require('../src/services/companyWithdrawalV4');
const ask = (o) => svc.requestCompanyWithdrawal({ actor: 'admin:test', currency: 'EUR', loadLedger, ...o });
const setProfit = (id = PROFIT_WALLET, name = 'HoPetSit Benefices') => {
  process.env.COMPANY_PROFIT_ACCOUNT_ID = id;
  process.env.COMPANY_PROFIT_ACCOUNT_NAME = name;
};

beforeEach(async () => {
  awx.reset();
  await CompanySweep.deleteMany({});
  delete process.env.AIRWALLEX_PAYMENTS_WALLET_NUMBER;
  setProfit();
});
afterEach(() => { delete process.env.COMPANY_PROFIT_ACCOUNT_ID; delete process.env.COMPANY_PROFIT_ACCOUNT_NAME; });

describe('retrait société → compte HoPetSit Bénéfices (COMPANY_PROFIT_ACCOUNT_ID posée)', () => {
  test('virement INTERNE Airwallex Pay appelé (pas de payout vers le bénéficiaire IBAN)', async () => {
    const r = await ask({ amount: 30, idempotencyKey: 'profit-cmd-0001' });
    expect(r.outcome).toBe('sent');
    const c = awx.creates();
    expect(c.length).toBe(1);
    const b = c[0].body;
    expect(b.beneficiary_id).toBeUndefined();
    expect(b.beneficiary).toMatchObject({ type: 'DIGITAL_WALLET', digital_wallet: { provider: 'AIRWALLEX', id_type: 'account_number', id_value: PROFIT_WALLET, account_name: 'HoPetSit Benefices' } });
    expect(c[0].version).toBe('2025-04-25'); // version où Airwallex Pay existe
    expect(Object.keys(b.beneficiary).sort()).toEqual(['digital_wallet', 'type']); // comme l'exemple officiel
    expect(b).toMatchObject({ transfer_method: 'LOCAL', source_currency: 'EUR', transfer_currency: 'EUR', transfer_amount: 30, reason: 'transfer_to_own_account' });
    const doc = await CompanySweep.findOne({ idempotencyKey: 'company:profit-cmd-0001' }).lean();
    expect(b.request_id).toBe(doc.requestId); // request_id persisté AVANT l'appel
    expect(doc).toMatchObject({ status: 'initiated', payoutId: 'tr_1', beneficiaryId: 'awxpay:****8888', amountMinor: 3000 });
    expect(r.body.destination).toMatchObject({ mode: 'internal', text: 'Vers : compte HoPetSit Benefices (Airwallex)' });
    expect(JSON.stringify(r.body)).not.toContain(PROFIT_WALLET); // numéro complet jamais renvoyé à l'admin
  });

  test('plafond respecté : 80 € demandés sur 73 € → refus, rien envoyé ; puis 73 € → envoyé, plafond à 0', async () => {
    const over = await ask({ amount: 80, idempotencyKey: 'profit-over-01' });
    expect(over.body.code).toBe('OVER_WITHDRAWABLE');
    expect(awx.creates().length).toBe(0);
    expect((await ask({ amount: 73, idempotencyKey: 'profit-all-001' })).outcome).toBe('sent');
    expect((await ask({ amount: 0.01, idempotencyKey: 'profit-more-01' })).body.code).toBe('OVER_WITHDRAWABLE');
    expect(awx.creates().length).toBe(1);
  });

  test('double clic (même commande, en parallèle puis rejouée) → UN seul virement', async () => {
    const [a, b] = await Promise.all([ask({ amount: 20, idempotencyKey: 'profit-dbl-001' }), ask({ amount: 20, idempotencyKey: 'profit-dbl-001' })]);
    expect([a.outcome, b.outcome].sort()).toEqual(['replay', 'sent']);
    expect((await ask({ amount: 20, idempotencyKey: 'profit-dbl-001' })).outcome).toBe('replay');
    expect(awx.creates().length).toBe(1);
    expect(await CompanySweep.countDocuments({})).toBe(1);
  });

  test('deux retraits simultanés de 50 € sur 73 € → un seul part', async () => {
    const [a, b] = await Promise.all([ask({ amount: 50, idempotencyKey: 'profit-race-01' }), ask({ amount: 50, idempotencyKey: 'profit-race-02' })]);
    expect([a.outcome, b.outcome].sort()).toEqual(['refused', 'sent']);
    expect(awx.creates().length).toBe(1);
  });

  test('destination = compte des paiements (lu par wallet_info) → refus AVANT toute réservation', async () => {
    setProfit(PAYMENTS_WALLET);
    const r = await ask({ amount: 10, idempotencyKey: 'profit-src-001' });
    expect(r).toMatchObject({ outcome: 'refused', httpStatus: 400 });
    expect(r.body.code).toBe('DESTINATION_IS_SOURCE');
    expect(awx.creates().length).toBe(0);
    expect(await CompanySweep.countDocuments({})).toBe(0);
  });

  test('destination = compte des paiements, wallet_info refusé mais AIRWALLEX_PAYMENTS_WALLET_NUMBER posé → refus', async () => {
    awx.walletInfo = 'denied';
    process.env.AIRWALLEX_PAYMENTS_WALLET_NUMBER = PAYMENTS_WALLET;
    setProfit(PAYMENTS_WALLET);
    expect((await ask({ amount: 10, idempotencyKey: 'profit-src-002' })).body.code).toBe('DESTINATION_IS_SOURCE');
    setProfit(PROFIT_WALLET);
    expect((await ask({ amount: 10, idempotencyKey: 'profit-src-003' })).outcome).toBe('sent');
    expect(awx.creates().length).toBe(1);
  });

  // 30/12 — avant : refus « source invérifiable ». Le numéro est maintenant reconnu comme celui de HoPetSit Benefices.
  test('wallet_info refusé : un numéro inconnu est refusé, le bon numéro part', async () => {
    awx.walletInfo = 'denied';
    for (const faux of ['9999000011112222', PAYMENTS_WALLET, '5555666677778880']) {
      setProfit(faux);
      expect((await ask({ amount: 10, idempotencyKey: `profit-unv-${faux.slice(-4)}` })).body.code).toBe('DESTINATION_NOT_PROFIT');
    }
    expect(awx.creates().length).toBe(0);
    expect(await CompanySweep.countDocuments({})).toBe(0);
    setProfit(PROFIT_WALLET);
    expect((await ask({ amount: 10, idempotencyKey: 'profit-unv-bon' })).outcome).toBe('sent');
  });

  test('identifiant du tableau de bord (UUID) au lieu du numéro Airwallex Pay → refus explicite', async () => {
    setProfit('80b673d5-d315-497b-9020-4441717eece0');
    expect((await ask({ amount: 10, idempotencyKey: 'profit-uuid-01' })).body.code).toBe('DESTINATION_WRONG_ID');
    setProfit(PROFIT_WALLET, '');
    expect((await ask({ amount: 10, idempotencyKey: 'profit-name-01' })).body.code).toBe('DESTINATION_NOT_CONFIGURED');
    setProfit('ben_company_legacy_test');
    expect((await ask({ amount: 10, idempotencyKey: 'profit-ben-001' })).body.code).toBe('DESTINATION_IS_SOURCE');
    expect(awx.creates().length).toBe(0);
  });

  test('une autre destination envoyée dans la requête est refusée', async () => {
    expect((await ask({ amount: 10, beneficiaryId: 'ben_pirate', idempotencyKey: 'profit-pir-01' })).body.code).toBe('DESTINATION_NOT_ALLOWED');
    expect(awx.creates().length).toBe(0);
  });

  test('réponse perdue puis rejeu après redémarrage → retrouvé par request_id, jamais renvoyé', async () => {
    const dead = await CompanySweep.create({ beneficiaryId: 'awxpay:****8888', currency: 'EUR', amount: 15, amountMinor: 1500, status: 'sending', idempotencyKey: 'company:lost-01', requestId: 'hps-sweep-lost-01', sendingAt: new Date(Date.now() - 5 * MIN) });
    awx.transfers.push({ id: 'tr_lost', status: 'SCHEDULED', request_id: 'hps-sweep-lost-01' });
    const r = await ask({ amount: 10, idempotencyKey: 'profit-after-1' });
    expect(r.outcome).toBe('sent');
    expect((await CompanySweep.findById(dead._id).lean())).toMatchObject({ status: 'initiated', payoutId: 'tr_lost' });
    expect(awx.creates().length).toBe(1); // seulement le nouveau
    expect(awx.calls.find((c) => c.method === 'GET' && c.path === '/api/v1/transfers').version).toBe('2025-04-25');
  });

  test('30/12 — refus d\'Airwallex : le champ est nommé, sans numéro de compte, et l\'argent redevient disponible', async () => {
    awx.refuse = true;
    const r = await ask({ amount: 1, idempotencyKey: 'profit-schema-1' });
    expect(r).toMatchObject({ outcome: 'failed', httpStatus: 502 });
    expect(r.body.error).toContain('Champs refusés : beneficiary.digital_wallet.id_value (invalid_argument). Rien n\'est parti.');
    const d = await CompanySweep.findOne({ idempotencyKey: 'company:profit-schema-1' }).lean();
    expect(d.status).toBe('failed'); expect(d.failureReason).toContain('beneficiary.digital_wallet.id_value');
    expect(JSON.stringify([r.body, d])).not.toContain(PROFIT_WALLET);
    awx.refuse = false;
    expect((await ask({ amount: 73, idempotencyKey: 'profit-schema-2' })).outcome).toBe('sent');
  });

  test('30/12 — essai à blanc : contrôlé par Airwallex, aucun virement, rien en base ; mêmes refus de destination', async () => {
    const { dryRunCompanyWithdrawal } = require('../src/services/companyWithdrawalV4');
    expect(await dryRunCompanyWithdrawal({ amount: 1 })).toEqual({ ok: true, step: 'airwallex' });
    const v = awx.calls.find((c) => c.path === '/api/v1/transfers/validate');
    expect(v).toMatchObject({ version: '2025-04-25', body: { transfer_amount: 1, beneficiary: { digital_wallet: { id_value: PROFIT_WALLET } } } });
    awx.refuse = true;
    const ko = await dryRunCompanyWithdrawal({ amount: 1 });
    expect(ko).toMatchObject({ ok: false, step: 'airwallex', fields: ['beneficiary.digital_wallet.id_value (invalid_argument)'] });
    expect(JSON.stringify(ko)).not.toContain(PROFIT_WALLET);
    setProfit('9999000011112222');
    expect(await dryRunCompanyWithdrawal({ amount: 1 })).toMatchObject({ ok: false, step: 'destination', code: 'DESTINATION_NOT_PROFIT' });
    expect(await dryRunCompanyWithdrawal({ amount: 0 })).toMatchObject({ ok: false, step: 'montant' });
    expect(awx.creates().length).toBe(0);
    expect(await CompanySweep.countDocuments({})).toBe(0);
  });
});

describe('sans COMPANY_PROFIT_ACCOUNT_ID : comportement d\'avant inchangé', () => {
  test('payout vers le bénéficiaire société configuré', async () => {
    delete process.env.COMPANY_PROFIT_ACCOUNT_ID; delete process.env.COMPANY_PROFIT_ACCOUNT_NAME;
    const r = await ask({ amount: 12, idempotencyKey: 'legacy-cmd-01' });
    expect(r.outcome).toBe('sent');
    const b = awx.creates()[0].body;
    expect(b.beneficiary_id).toBe('ben_company_legacy_test');
    expect(b.beneficiary).toBeUndefined();
    expect(awx.calls.some((c) => c.path === '/api/v1/account/wallet_info')).toBe(false);
    expect(awx.creates()[0].version).toBe('2024-09-27'); // les virements vers une banque ne changent pas de version
    expect(r.body.destination).toMatchObject({ mode: 'beneficiary' });
  });
});

describe('plafond actuel (companyBalance2112) au format V4', () => {
  const { capFromCompanyBalance } = require('../src/services/companyProfitAccount2112Cap');
  test('arrondi vers le bas, devises sans centimes, valeurs illisibles = 0', () => {
    const l = capFromCompanyBalance({ currencies: [{ currency: 'EUR', withdrawable: 62.6 }, { currency: 'usd', withdrawable: 3.209 }, { currency: 'JPY', withdrawable: 120.9 }, { currency: 'KRW', withdrawable: null }, { currency: 'GBP', withdrawable: -4 }] });
    expect(l.currencies).toEqual([
      { currency: 'EUR', capMinor: 6260, why: [] }, { currency: 'USD', capMinor: 320, why: [] },
      { currency: 'JPY', capMinor: 120, why: [] }, { currency: 'KRW', capMinor: 0, why: [] }, { currency: 'GBP', capMinor: 0, why: [] },
    ]);
  });
});
