// 09/12/2026 — comptes bancaires internationaux (Daniel : « vérifie que l'ajout
// d'IBAN étranger est compatible : USA, Corée, Japon, Pologne, Suisse, etc. »).
//
// AUCUN appel réseau : `fetch` est remplacé par un faux Airwallex qui enregistre
// les corps de requête. Identifiants Airwallex factices, base Mongo en mémoire.
// IBAN = exemples publics du registre IBAN (pas de vrais comptes) ; numéros de
// compte inventés.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.AIRWALLEX_CLIENT_ID = 'fake-client-id-for-tests';
process.env.AIRWALLEX_API_KEY = 'fake-api-key-for-tests';
process.env.AIRWALLEX_BASE_URL = 'https://airwallex.test.invalid';

jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, res, next) => {
    const id = req.headers['x-test-user'];
    if (!id) return res.status(401).json({ error: 'auth' });
    req.user = { id, role: req.headers['x-test-role'] || 'owner' };
    return next();
  },
  requireRole: (...roles) => (req, res, next) => (roles.includes(req.user.role)
    ? next() : res.status(403).json({ error: 'forbidden' })),
  optionalAuth: (req, res, next) => next(),
}));
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => ({ ok: true })) }));

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const bank = require('../src/utils/bankAccount0912');
const { planTransfer } = require('../src/services/payoutPlan0912');

// ── Faux Airwallex ──────────────────────────────────────────────────────────
const awx = {
  calls: [],
  balances: null, // null = lecture du solde en échec
  transferError: null, // { status, code, message } pour le 1er virement
  beneficiaryCurrency: {}, // id → devise (GET /beneficiaries/:id)
  nextBen: 0,
  reset() {
    this.calls = []; this.balances = null; this.transferError = null; this.beneficiaryCurrency = {};
  },
  bodies(pathPart) { return this.calls.filter((c) => c.path.includes(pathPart)).map((c) => c.body); },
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
  awx.calls.push({ method: opts.method || 'GET', path, body });
  if (path === '/api/v1/authentication/login') {
    return respond(200, { token: 'fake-token', expires_at: new Date(Date.now() + 3600e3).toISOString() });
  }
  if (path === '/api/v1/beneficiaries/create') {
    awx.nextBen += 1;
    const id = `ben_test_${awx.nextBen}`;
    awx.beneficiaryCurrency[id] = body.beneficiary.bank_details.account_currency;
    return respond(201, { id, beneficiary: body.beneficiary });
  }
  if (path === '/api/v1/balances/current') {
    if (!awx.balances) return respond(500, { message: 'balances unavailable' });
    return respond(200, Object.entries(awx.balances).map(([currency, v]) => ({ currency, available_amount: v })));
  }
  if (path === '/api/v1/transfers/create') {
    if (awx.transferError) {
      const e = awx.transferError; awx.transferError = null;
      return respond(e.status, { code: e.code, message: e.message });
    }
    return respond(201, { id: `tr_test_${awx.calls.length}`, status: 'PENDING' });
  }
  const m = /^\/api\/v1\/beneficiaries\/([^/]+)$/.exec(path);
  if (m && (opts.method || 'GET') === 'DELETE') return respond(200, {});
  if (m) {
    return respond(200, { id: m[1], beneficiary: { bank_details: { account_currency: awx.beneficiaryCurrency[m[1]] || 'EUR' } } });
  }
  return respond(404, { message: `unexpected ${path}` });
});

// ═══ 1. Validation pure ═════════════════════════════════════════════════════
describe('validation par pays', () => {
  test('ABA américain : clé de contrôle', () => {
    expect(bank.isValidAba('021000021')).toBe(true);
    expect(bank.isValidAba('011000015')).toBe(true);
    expect(bank.isValidAba('021000022')).toBe(false); // un chiffre changé
    expect(bank.isValidAba('12345678')).toBe(false); // 8 chiffres
    expect(bank.isValidAba('000000000')).toBe(false);
  });

  const usAddr = { street: '1 Main St', city: 'Dallas', state: 'TX', postcode: '75205' };
  test('US : ABA + compte + adresse avec État', () => {
    const ok = bank.validateBankAccount({ bankCountry: 'US', accountHolder: 'Jane Doe', routingNumber: '021000021', accountNumber: '000123456789', address: usAddr });
    expect(ok.ok).toBe(true);
    expect(ok.account).toMatchObject({ type: 'us_aba', currency: 'USD', routing1Type: 'aba', routing1: '021000021' });
    const bad = bank.validateBankAccount({ bankCountry: 'US', accountHolder: 'Jane Doe', routingNumber: '021000022', accountNumber: '12', address: { ...usAddr, state: 'XX', postcode: '7520' } });
    expect(bad.ok).toBe(false);
    expect(bad.errors).toMatchObject({ routingNumber: 'aba_checksum', accountNumber: 'length', 'address.state': 'state_invalid', 'address.postcode': 'postcode_format' });
    const noState = bank.validateBankAccount({ bankCountry: 'US', accountHolder: 'Jane Doe', routingNumber: '021000021', accountNumber: '000123456789', address: { ...usAddr, state: '' } });
    expect(noState.errors['address.state']).toBe('required');
  });

  test('JP : banque 4 chiffres, agence 3, compte complété à 7, catégorie, nom en katakana ou latin', () => {
    const addr = { street: '1-1 Chiyoda', city: 'Tokyo', postcode: '100-0001' };
    const ok = bank.validateBankAccount({ bankCountry: 'JP', accountHolder: 'ヤマダ タロウ', bankCode: '0001', branchCode: '001', accountNumber: '12345', accountCategory: 'savings', address: addr });
    expect(ok.ok).toBe(true);
    expect(ok.account).toMatchObject({ currency: 'JPY', accountNumber: '0012345', routing1: '0001', routing2: '001', routing2Type: 'branch_code', category: 'Savings' });
    const bad = bank.validateBankAccount({ bankCountry: 'JP', accountHolder: '山田太郎', bankCode: '001', branchCode: '0001', accountNumber: '12345678', address: addr });
    expect(bad.errors).toMatchObject({ accountHolder: 'holder_script_jp', bankCode: 'length', branchCode: 'length', accountNumber: 'length', accountCategory: 'required' });
  });

  test('KR : code banque 3 chiffres + compte 7-16 (tirets retirés), nom en hangeul accepté', () => {
    const ok = bank.validateBankAccount({ bankCountry: 'KR', accountHolder: '김민수', bankCode: '004', accountNumber: '123-45-6789012', address: { street: '1 Sejong-daero', city: 'Seoul', postcode: '04524' } });
    expect(ok.ok).toBe(true);
    expect(ok.account).toMatchObject({ currency: 'KRW', accountNumber: '123456789012', routing1Type: 'bank_code', routing1: '004' });
    const bad = bank.validateBankAccount({ bankCountry: 'KR', accountHolder: '김민수', bankCode: '4', accountNumber: '123', address: {} });
    expect(bad.errors).toMatchObject({ bankCode: 'length', accountNumber: 'length', 'address.city': 'required' });
  });

  test('IBAN CH / PL / DE / GB : clé mod 97, pays cohérent, devise locale proposée', () => {
    const ch = bank.validateBankAccount({ bankCountry: 'CH', accountHolder: 'Hans Muster', iban: 'CH93 0076 2011 6238 5295 7' }, { walletCurrency: 'CHF' });
    expect(ch.ok).toBe(true);
    expect(ch.account).toMatchObject({ type: 'iban', currency: 'CHF', iban: 'CH9300762011623852957' });
    const pl = bank.validateBankAccount({ bankCountry: 'PL', accountHolder: 'Jan Kowalski', iban: 'PL61109010140000071219812874' }, { walletCurrency: 'EUR' });
    expect(pl.ok).toBe(true);
    expect(pl.account.currency).toBe('EUR'); // SEPA en euros si le portefeuille est en euros
    const plPln = bank.validateBankAccount({ bankCountry: 'PL', accountHolder: 'Jan Kowalski', iban: 'PL61109010140000071219812874', accountCurrency: 'PLN' });
    expect(plPln.account.currency).toBe('PLN');
    const de = bank.validateBankAccount({ bankCountry: 'DE', accountHolder: 'Max Muster', iban: 'DE89370400440532013000', bic: 'COBADEFFXXX' });
    expect(de.ok).toBe(true);
    const deBad = bank.validateBankAccount({ bankCountry: 'DE', accountHolder: 'Max Muster', iban: 'DE89370400440532013001' });
    expect(deBad.errors.iban).toBe('iban_checksum');
    const mismatch = bank.validateBankAccount({ bankCountry: 'FR', accountHolder: 'Max Muster', iban: 'DE89370400440532013000' });
    expect(mismatch.errors.iban).toBe('iban_country_mismatch');
    const gbIban = bank.validateBankAccount({ bankCountry: 'GB', accountHolder: 'John Smith', iban: 'GB29NWBK60161331926819' }, { walletCurrency: 'GBP' });
    expect(gbIban.ok).toBe(true);
    expect(gbIban.account).toMatchObject({ type: 'iban', currency: 'GBP' });
    const gbLocal = bank.validateBankAccount({ bankCountry: 'GB', accountHolder: 'John Smith', sortCode: '60-16-13', accountNumber: '31926819' });
    expect(gbLocal.ok).toBe(true);
    expect(gbLocal.account).toMatchObject({ type: 'gb_local', currency: 'GBP', routing1Type: 'sort_code', routing1: '601613' });
    const chUsd = bank.validateBankAccount({ bankCountry: 'CH', accountHolder: 'Hans Muster', iban: 'CH9300762011623852957', accountCurrency: 'USD' });
    expect(chUsd.errors.accountCurrency).toBe('currency_unsupported');
  });

  test('ancienne app (ibanHolder / ibanNumber seulement) : le pays se déduit de l\'IBAN', () => {
    const r = bank.validateBankAccount({ ibanHolder: 'Marie Martin', ibanNumber: 'FR1420041010050500013M02606' });
    expect(r.ok).toBe(true);
    expect(r.account).toMatchObject({ country: 'FR', type: 'iban', currency: 'EUR' });
  });

  test('descripteur client : champs du pays, repli IBAN pour un pays inconnu', () => {
    expect(bank.bankFieldsFor('US').fields.map((f) => f.key)).toEqual(['routingNumber', 'accountNumber']);
    expect(bank.bankFieldsFor('JP').fields.map((f) => f.key)).toEqual(['bankCode', 'branchCode', 'accountNumber', 'accountCategory']);
    expect(bank.bankFieldsFor('KR').fields.map((f) => f.key)).toEqual(['bankCode', 'accountNumber']);
    expect(bank.bankFieldsFor('FR')).toMatchObject({ usesIban: true, scheme: 'iban', currencies: ['EUR'] });
    expect(bank.bankFieldsFor('GB')).toMatchObject({ usesIban: false, ibanAlternative: true, ibanCurrencies: ['GBP', 'EUR'] });
    expect(bank.bankFieldsFor('ZZ')).toMatchObject({ supported: false, scheme: 'iban' });
  });
});

// ═══ 2. Règle de devise (pure) ═══════════════════════════════════════════════
describe('règle de devise du virement', () => {
  test('même devise, solde suffisant → aucune conversion', () => {
    expect(planTransfer({ walletCurrency: 'USD', beneficiaryCurrency: 'USD', amount: 40, balances: { USD: 100, EUR: 0 } }))
      .toMatchObject({ ok: true, sourceCurrency: 'USD', transferCurrency: 'USD', transferAmount: 40, conversion: false });
  });
  test('même devise, solde USD vide → pris sur les EUR, montant USD exact livré', () => {
    expect(planTransfer({ walletCurrency: 'USD', beneficiaryCurrency: 'USD', amount: 40, balances: { EUR: 500 } }))
      .toMatchObject({ ok: true, sourceCurrency: 'EUR', transferCurrency: 'USD', transferAmount: 40, conversion: true });
  });
  test('solde illisible → devise du retrait, avec 2e essai depuis EUR prévu', () => {
    expect(planTransfer({ walletCurrency: 'KRW', beneficiaryCurrency: 'KRW', amount: 50000, balances: null }))
      .toMatchObject({ ok: true, sourceCurrency: 'KRW', transferAmount: 50000, retryFromEurOnInsufficient: true });
  });
  test('devises différentes → le montant EXACT est débité dans la devise du portefeuille', () => {
    expect(planTransfer({ walletCurrency: 'EUR', beneficiaryCurrency: 'PLN', amount: 25.5, balances: { EUR: 100 } }))
      .toMatchObject({ ok: true, sourceCurrency: 'EUR', sourceAmount: 25.5, transferCurrency: 'PLN', conversion: true });
    expect(planTransfer({ walletCurrency: 'CHF', beneficiaryCurrency: 'EUR', amount: 30, balances: { CHF: 0, EUR: 999 } }))
      .toMatchObject({ ok: false, reason: 'insufficient_CHF_for_EUR' });
  });
  test('KRW / JPY : jamais de montant à virgule (pas d\'arrondi silencieux)', () => {
    expect(planTransfer({ walletCurrency: 'JPY', beneficiaryCurrency: 'JPY', amount: 1000.5, balances: null }))
      .toMatchObject({ ok: false, reason: 'amount_decimals_JPY' });
  });
  test('ancien compte EUR → EUR : exactement le comportement d\'avant', () => {
    for (const balances of [null, { EUR: 1000 }, { EUR: 0 }]) {
      expect(planTransfer({ walletCurrency: 'EUR', beneficiaryCurrency: 'EUR', amount: 15, balances }))
        .toMatchObject({ ok: true, sourceCurrency: 'EUR', transferCurrency: 'EUR', transferAmount: 15 });
    }
  });
});

// ═══ 3. Routes + corps Airwallex (faux réseau, vraie base) ═══════════════════
let mongo; let app;
let Sitter; let Walker; let WT;
const as = (u, role = 'sitter') => ({ 'x-test-user': String(u._id), 'x-test-role': role });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  WT = require('../src/models/WalletTransaction');
  await Promise.all([Sitter.init(), Walker.init(), WT.init()]);
  const ibanRoutes = require('../src/routes/ibanRoutes');
  app = express(); app.use(express.json());
  app.use('/sitter', ibanRoutes);
  app.use('/walker', ibanRoutes);
}, 60000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
beforeEach(() => awx.reset());

let seq = 0;
async function provider(extra = {}, Model) {
  seq += 1;
  return (Model || Sitter).create({
    name: `Test${seq}`, email: `bank0912_${seq}@example.org`, password: 'MotDePasse0912!', ...extra,
  });
}

describe('PUT /iban — bénéficiaire Airwallex par pays', () => {
  const cases = [
    {
      label: 'US (ABA, USD, État)',
      body: { bankCountry: 'US', accountHolder: 'Jane Doe', routingNumber: '021000021', accountNumber: '000123456789', address: { street: '1 Main St', city: 'Dallas', state: 'TX', postcode: '75205' } },
      bank_details: { account_currency: 'USD', bank_country_code: 'US', account_number: '000123456789', account_routing_type1: 'aba', account_routing_value1: '021000021' },
      address: { country_code: 'US', state: 'TX', postcode: '75205', city: 'Dallas' },
    },
    {
      label: 'KR (code banque, KRW)',
      body: { bankCountry: 'KR', accountHolder: '김민수', bankCode: '004', accountNumber: '123456789012', address: { street: '1 Sejong-daero', city: 'Seoul', postcode: '04524' } },
      bank_details: { account_currency: 'KRW', bank_country_code: 'KR', account_number: '123456789012', account_routing_type1: 'bank_code', account_routing_value1: '004' },
      address: { country_code: 'KR', postcode: '04524' },
    },
    {
      label: 'JP (banque + agence + catégorie, JPY)',
      body: { bankCountry: 'JP', accountHolder: 'YAMADA TARO', bankCode: '0001', branchCode: '001', accountNumber: '1234567', accountCategory: 'Savings', address: { street: '1-1 Chiyoda', city: 'Tokyo', postcode: '100-0001' } },
      bank_details: { account_currency: 'JPY', bank_country_code: 'JP', account_number: '1234567', account_routing_type1: 'bank_code', account_routing_value1: '0001', account_routing_type2: 'branch_code', account_routing_value2: '001', bank_account_category: 'Savings' },
      address: { country_code: 'JP', postcode: '100-0001' },
    },
    {
      label: 'CH (IBAN, CHF)',
      body: { bankCountry: 'CH', accountHolder: 'Hans Muster', iban: 'CH9300762011623852957', accountCurrency: 'CHF' },
      bank_details: { account_currency: 'CHF', bank_country_code: 'CH', iban: 'CH9300762011623852957' },
    },
    {
      label: 'PL (IBAN, EUR SEPA)',
      body: { bankCountry: 'PL', accountHolder: 'Jan Kowalski', iban: 'PL61109010140000071219812874', accountCurrency: 'EUR' },
      bank_details: { account_currency: 'EUR', bank_country_code: 'PL', iban: 'PL61109010140000071219812874' },
    },
    {
      label: 'FR (ancienne app : ibanHolder / ibanNumber / ibanBic)',
      body: { ibanHolder: 'Marie Martin', ibanNumber: 'FR1420041010050500013M02606', ibanBic: 'PSSTFRPPXXX' },
      bank_details: { account_currency: 'EUR', bank_country_code: 'FR', iban: 'FR1420041010050500013M02606', swift_code: 'PSSTFRPPXXX' },
    },
  ];
  for (const c of cases) {
    test(c.label, async () => {
      const u = await provider();
      const r = await request(app).put('/sitter/iban').set(as(u)).send(c.body);
      expect(r.status).toBe(200);
      expect(r.body.beneficiarySynced).toBe(true);
      const [b] = awx.bodies('/beneficiaries/create');
      expect(b.beneficiary.bank_details).toMatchObject(c.bank_details);
      expect(b.beneficiary.entity_type).toBe('PERSONAL');
      expect(b.transfer_methods).toEqual(['LOCAL']);
      if (c.address) expect(b.beneficiary.address).toMatchObject(c.address);
      // Réponse : jamais le numéro complet.
      const json = JSON.stringify(r.body);
      const full = c.body.iban || c.body.ibanNumber || c.body.accountNumber;
      expect(json.includes(full)).toBe(false);
      expect(r.body.bankAccountMasked).toBe(`•••• ${full.slice(-4)}`);
      // Base : numéro chiffré, devise du bénéficiaire mémorisée.
      const saved = await Sitter.findById(u._id).lean();
      expect(saved.airwallexBeneficiaryCurrency).toBe(c.bank_details.account_currency);
      expect(saved.bankAccount.last4).toBe(full.slice(-4));
      expect(JSON.stringify(saved).includes(full)).toBe(false);
    });
  }

  test('saisie invalide → 400 lisible, aucun appel Airwallex', async () => {
    const u = await provider();
    const r = await request(app).put('/sitter/iban').set(as(u))
      .send({ bankCountry: 'US', accountHolder: 'Jane Doe', routingNumber: '123456789', accountNumber: '000123456789', address: { street: 'x', city: 'y', state: 'TX', postcode: '75205' } });
    expect(r.status).toBe(400);
    expect(r.body).toMatchObject({ code: 'BANK_ACCOUNT_INVALID', errors: { routingNumber: 'aba_checksum' } });
    expect(awx.calls.length).toBe(0);
  });

  test('ancienne app, IBAN faux → même réponse qu\'avant (error + reason)', async () => {
    const u = await provider();
    const r = await request(app).put('/sitter/iban').set(as(u)).send({ ibanHolder: 'Marie Martin', ibanNumber: 'FR1420041010050500013M02607' });
    expect(r.status).toBe(400);
    expect(r.body).toMatchObject({ error: 'Invalid IBAN.', reason: 'checksum' });
  });

  test('GET /iban/bank-fields : champs du pays demandé, pays par défaut du profil', async () => {
    const u = await provider({ country: 'US', address: '5 Elm St', postalCode: '75225' });
    const r = await request(app).get('/sitter/iban/bank-fields?country=JP').set(as(u));
    expect(r.status).toBe(200);
    expect(r.body.fields.map((f) => f.key)).toContain('branchCode');
    expect(r.body.countries).toEqual(expect.arrayContaining(['US', 'KR', 'JP', 'PL', 'CH', 'GB', 'FR', 'DE']));
    const d = await request(app).get('/sitter/iban/bank-fields').set(as(u));
    expect(d.body).toMatchObject({ country: 'US', defaultCountry: 'US', scheme: 'us_aba' });
    expect(d.body.prefill).toMatchObject({ street: '5 Elm St', postcode: '75225' });
  });

  test('GET /iban : compte local masqué, même profil frère synchronisé, DELETE efface partout', async () => {
    const email = `bank0912_sync_${Date.now()}@example.org`;
    const s = await Sitter.create({ name: 'SyncS', email, password: 'MotDePasse0912!' });
    const w = await Walker.create({ name: 'SyncW', email, password: 'MotDePasse0912!' });
    const put = await request(app).put('/sitter/iban').set(as(s))
      .send({ bankCountry: 'KR', accountHolder: '김민수', bankCode: '004', accountNumber: '123456789012', address: { street: 'a', city: 'Seoul', postcode: '04524' } });
    expect(put.status).toBe(200);
    const g = await request(app).get('/walker/iban').set(as(w, 'walker'));
    expect(g.body).toMatchObject({ bankCountry: 'KR', bankAccountType: 'kr_bank', bankAccountCurrency: 'KRW', bankAccountMasked: '•••• 9012', usesIban: false, ibanVerified: true });
    const wDoc = await Walker.findById(w._id).lean();
    expect(wDoc.airwallexBeneficiaryId).toBe(put.body.beneficiarySynced ? (await Sitter.findById(s._id).lean()).airwallexBeneficiaryId : '');
    const del = await request(app).delete('/sitter/iban').set(as(s));
    expect(del.status).toBe(200);
    for (const doc of [await Sitter.findById(s._id).lean(), await Walker.findById(w._id).lean()]) {
      expect(doc.bankAccount == null).toBe(true);
      expect(doc.ibanHolder).toBe('');
      expect(doc.airwallexBeneficiaryId).toBe('');
      expect(doc.airwallexBeneficiaryCurrency).toBe('');
    }
  });
});

// ═══ 4. Retraits envoyés (processPendingWithdrawals, faux réseau) ════════════
describe('retrait → virement Airwallex', () => {
  const { processPendingWithdrawals } = require('../src/services/walletService');

  async function setupWithdrawal({ put, walletCurrency, amount, role = 'sitter' }) {
    const Model = role === 'walker' ? Walker : Sitter;
    const u = await provider({ walletCurrency, walletBalance: 0 }, Model);
    const r = await request(app).put(`/${role}/iban`).set(as(u, role)).send(put);
    expect(r.status).toBe(200);
    await WT.create({ userId: u._id, userRole: role, type: 'debit_withdrawal', amount, currency: walletCurrency, balanceAfter: 0, status: 'pending', withdrawalMethod: 'iban' });
    awx.calls = [];
    return u;
  }
  const usPut = { bankCountry: 'US', accountHolder: 'Jane Doe', routingNumber: '021000021', accountNumber: '000123456789', address: { street: '1 Main St', city: 'Dallas', state: 'TX', postcode: '75205' } };

  afterEach(async () => { await WT.deleteMany({}); });

  test('US, portefeuille USD, solde USD vide → depuis EUR, 40 USD exacts livrés', async () => {
    await setupWithdrawal({ put: usPut, walletCurrency: 'USD', amount: 40 });
    awx.balances = { EUR: 900, USD: 0 };
    await processPendingWithdrawals('test');
    const [t] = awx.bodies('/transfers/create');
    expect(t).toMatchObject({ source_currency: 'EUR', transfer_currency: 'USD', transfer_amount: 40, transfer_method: 'LOCAL' });
    expect(t.source_amount).toBeUndefined();
    expect(t.beneficiary_id).toMatch(/^ben_test_/);
  });

  test('US, solde USD suffisant → aucune conversion', async () => {
    await setupWithdrawal({ put: usPut, walletCurrency: 'USD', amount: 40 });
    awx.balances = { EUR: 900, USD: 100 };
    await processPendingWithdrawals('test');
    expect(awx.bodies('/transfers/create')[0]).toMatchObject({ source_currency: 'USD', transfer_currency: 'USD', transfer_amount: 40 });
  });

  test('KR, solde illisible, « solde insuffisant » → 2e essai depuis EUR', async () => {
    await setupWithdrawal({
      put: { bankCountry: 'KR', accountHolder: '김민수', bankCode: '004', accountNumber: '123456789012', address: { street: 'a', city: 'Seoul', postcode: '04524' } },
      walletCurrency: 'KRW', amount: 50000,
    });
    awx.balances = null;
    awx.transferError = { status: 400, code: 'insufficient_fund', message: 'Insufficient balance' };
    await processPendingWithdrawals('test');
    const ts = awx.bodies('/transfers/create');
    expect(ts.length).toBe(2);
    expect(ts[0]).toMatchObject({ source_currency: 'KRW', transfer_currency: 'KRW', transfer_amount: 50000 });
    expect(ts[1]).toMatchObject({ source_currency: 'EUR', transfer_currency: 'KRW', transfer_amount: 50000 });
    const tx = await WT.findOne({}).lean();
    expect(tx.status).toBe('processing');
  });

  test('JP, montant à virgule → bloqué en attente, rien d\'envoyé', async () => {
    await setupWithdrawal({
      put: { bankCountry: 'JP', accountHolder: 'YAMADA TARO', bankCode: '0001', branchCode: '001', accountNumber: '1234567', accountCategory: 'Savings', address: { street: '1-1', city: 'Tokyo', postcode: '100-0001' } },
      walletCurrency: 'JPY', amount: 1000.5,
    });
    await processPendingWithdrawals('test');
    expect(awx.bodies('/transfers/create').length).toBe(0);
    const tx = await WT.findOne({}).lean();
    expect(tx.status).toBe('pending');
    expect(tx.failureReason).toMatch(/JPY/);
  });

  test('PL en PLN avec un portefeuille EUR → 25,50 € débités exactement, convertis en PLN', async () => {
    await setupWithdrawal({ put: { bankCountry: 'PL', accountHolder: 'Jan Kowalski', iban: 'PL61109010140000071219812874', accountCurrency: 'PLN' }, walletCurrency: 'EUR', amount: 25.5 });
    awx.balances = { EUR: 100 };
    await processPendingWithdrawals('test');
    const [t] = awx.bodies('/transfers/create');
    expect(t).toMatchObject({ source_currency: 'EUR', source_amount: 25.5, transfer_currency: 'PLN' });
    expect(t.transfer_amount).toBeUndefined();
  });

  test('CH en CHF, portefeuille CHF → CHF', async () => {
    await setupWithdrawal({ put: { bankCountry: 'CH', accountHolder: 'Hans Muster', iban: 'CH9300762011623852957', accountCurrency: 'CHF' }, walletCurrency: 'CHF', amount: 60 });
    awx.balances = { CHF: 500, EUR: 0 };
    await processPendingWithdrawals('test');
    expect(awx.bodies('/transfers/create')[0]).toMatchObject({ source_currency: 'CHF', transfer_currency: 'CHF', transfer_amount: 60 });
  });

  test('ANCIEN compte (IBAN FR enregistré avant le 09/12, sans devise mémorisée) → corps identique à avant', async () => {
    const { encrypt } = require('../src/utils/encryption');
    const u = await provider({
      walletCurrency: 'EUR', ibanHolder: 'Marie Martin', ibanVerified: true, payoutMethod: 'iban',
      airwallexBeneficiaryId: 'ben_legacy_1',
    });
    await Sitter.updateOne({ _id: u._id }, { $set: { ibanNumber: encrypt('FR1420041010050500013M02606') } });
    awx.beneficiaryCurrency.ben_legacy_1 = 'EUR';
    await WT.create({ userId: u._id, userRole: 'sitter', type: 'debit_withdrawal', amount: 15, currency: 'EUR', balanceAfter: 0, status: 'pending', withdrawalMethod: 'iban' });
    for (const balances of [null, { EUR: 1000 }]) {
      awx.balances = balances;
      awx.calls = [];
      await WT.updateMany({}, { $set: { status: 'pending' } });
      await Sitter.updateOne({ _id: u._id }, { $set: { airwallexBeneficiaryCurrency: '' } });
      await processPendingWithdrawals('test');
      const [t] = awx.bodies('/transfers/create');
      expect(t).toMatchObject({
        beneficiary_id: 'ben_legacy_1', transfer_method: 'LOCAL',
        source_currency: 'EUR', transfer_currency: 'EUR', transfer_amount: 15,
      });
      expect(t.source_amount).toBeUndefined();
      expect(awx.bodies('/beneficiaries/create').length).toBe(0); // aucun nouveau bénéficiaire
    }
    expect((await Sitter.findById(u._id).lean()).airwallexBeneficiaryCurrency).toBe('EUR');
  });
});

// ═══ 5. Schéma officiel (route admin, lecture seule) ═════════════════════════
test('GET /admin/bank-schema-0912 : interroge le schéma, ne crée rien', async () => {
  const a = express(); a.use(express.json());
  a.use('/admin/bank-schema-0912', require('../src/routes/adminBankSchema0912'));
  const r = await request(a).get('/admin/bank-schema-0912?country=US&currency=USD').set({ 'x-test-user': 'admin1', 'x-test-role': 'admin' });
  expect(r.status).toBe(200);
  const call = awx.calls.find((c) => c.path === '/api/v1/beneficiary_api_schemas/generate');
  expect(call.body).toMatchObject({ bank_country_code: 'US', account_currency: 'USD', entity_type: 'PERSONAL', transfer_method: 'LOCAL' });
  expect(awx.calls.some((c) => /beneficiaries\/create|transfers\/create/.test(c.path))).toBe(false);
  const denied = await request(a).get('/admin/bank-schema-0912?country=US').set({ 'x-test-user': 'u', 'x-test-role': 'sitter' });
  expect(denied.status).toBe(403);
});
