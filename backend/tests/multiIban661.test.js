// 10/12/2026 (build 661) — PLUSIEURS comptes bancaires par prestataire.
// Daniel : « ajouter / supprimer », un compte par défaut, l'IBAN actuel devient
// le 1er compte sans perte, pas de suppression pendant un versement en cours,
// remplaçant obligatoire si on supprime le compte par défaut.
//
// Vraie base Mongo EN MÉMOIRE. AUCUN réseau : `fetch` est un faux Airwallex sur
// un domaine inexistant (.invalid) qui échoue le test s'il est appelé ailleurs.
// IBAN = exemples publics du registre IBAN (pas de vrais comptes) ; numéros de
// compte US inventés (ABA public d'exemple).
process.env.NODE_ENV = 'test';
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
const { encrypt, decrypt } = require('../src/utils/encryption');

// ── Faux Airwallex (seulement pour l'ancienne route PUT /iban et le retrait) ──
const awx = {
  calls: [],
  nextBen: 0,
  currency: {},
  bodies(p) { return this.calls.filter((c) => c.path.includes(p)).map((c) => c.body); },
};
const respond = (status, data) => ({
  ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(data), json: async () => data,
});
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
    awx.currency[id] = body.beneficiary.bank_details.account_currency;
    return respond(201, { id, beneficiary: body.beneficiary });
  }
  if (path === '/api/v1/balances/current') return respond(200, [{ currency: 'EUR', available_amount: 1000 }, { currency: 'USD', available_amount: 1000 }]);
  if (path === '/api/v1/transfers/create') return respond(201, { id: `tr_test_${awx.calls.length}`, status: 'PENDING' });
  const m = /^\/api\/v1\/beneficiaries\/([^/]+)$/.exec(path);
  if (m && (opts.method || 'GET') === 'DELETE') return respond(200, {});
  if (m) return respond(200, { id: m[1], beneficiary: { bank_details: { account_currency: awx.currency[m[1]] || 'EUR' } } });
  return respond(404, { message: `unexpected ${path}` });
});

const FR_IBAN = 'FR1420041010050500013M02606';
const DE_IBAN = 'DE89370400440532013000';
const CH_IBAN = 'CH9300762011623852957';
const PL_IBAN = 'PL61109010140000071219812874';
const US_ADD = {
  bankCountry: 'US', accountHolder: 'Jane Doe', routingNumber: '021000021', accountNumber: '000123456789',
  address: { street: '1 Main St', city: 'Dallas', state: 'TX', postcode: '75205' },
};

let mongo; let app; let Sitter; let Walker; let WT;
const as = (u, role = 'sitter') => ({ 'x-test-user': String(u._id), 'x-test-role': role });
let seq = 0;

/** Prestataire « app 660 » : un seul IBAN, dans les anciens champs, liste absente. */
async function legacyProvider({ Model, email, extra = {} } = {}) {
  seq += 1;
  const M = Model || Sitter;
  const u = await M.create({
    name: `Test ${seq}`, email: email || `multi661_${seq}@example.test`, password: 'MotDePasse0661!',
    ibanHolder: 'Marie Martin', ibanNumber: encrypt(FR_IBAN), ibanBic: '', ibanVerified: true,
    payoutMethod: 'iban', airwallexBeneficiaryId: 'ben_old', airwallexBeneficiaryCurrency: 'EUR',
    walletCurrency: 'EUR', ...extra,
  });
  return u;
}
const rawDoc = (M, id) => M.findById(id).select('+bankAccounts').lean();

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
  app.use('/bank-accounts', require('../src/routes/bankAccounts661'));
}, 60000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
beforeEach(() => { delete process.env.MULTI_IBAN_661; awx.calls = []; }); // 662 : allumé par défaut
afterEach(async () => { await WT.deleteMany({}); });

// ═══ 1. Interrupteur ═════════════════════════════════════════════════════════
test('coupe-circuit MULTI_IBAN_661=off : routes 404 MULTI_IBAN_OFF, rien n\'est écrit', async () => {
  process.env.MULTI_IBAN_661 = 'off';
  const u = await legacyProvider();
  for (const call of [
    request(app).get('/bank-accounts').set(as(u)),
    request(app).post('/bank-accounts').set(as(u)).send(US_ADD),
    request(app).patch('/bank-accounts/legacy/default').set(as(u)),
    request(app).delete('/bank-accounts/legacy').set(as(u)),
  ]) {
    const r = await call;
    expect(r.status).toBe(404);
    expect(r.body.code).toBe('MULTI_IBAN_OFF');
  }
  const doc = await rawDoc(Sitter, u._id);
  expect(doc.bankAccounts).toBeUndefined();
  expect(decrypt(doc.ibanNumber)).toBe(FR_IBAN);
});

test('la liste n\'apparaît dans aucune requête existante (select:false)', async () => {
  const u = await legacyProvider();
  await request(app).post('/bank-accounts').set(as(u)).send(US_ADD).expect(201);
  const plain = await Sitter.findById(u._id).lean();
  expect(plain.bankAccounts).toBeUndefined();
  const excl = await Sitter.findById(u._id).select('-password -ibanNumber -bankAccount').lean();
  expect(excl.bankAccounts).toBeUndefined();
});

// ═══ 2. Reprise de l'IBAN unique ═════════════════════════════════════════════
test('reprise : l\'IBAN actuel est le 1er compte, par défaut, sans rien écrire en base', async () => {
  const u = await legacyProvider();
  const r = await request(app).get('/bank-accounts').set(as(u));
  expect(r.status).toBe(200);
  expect(r.body.accounts).toHaveLength(1);
  expect(r.body.accounts[0]).toMatchObject({
    id: 'legacy', country: 'FR', type: 'iban', currency: 'EUR', holder: 'Marie Martin',
    last4: '2606', masked: '•••• 2606', isDefault: true, source: 'legacy', deletedAt: null,
  });
  expect(r.body).toMatchObject({ defaultMissing: false, payoutInProgress: false, maxAccounts: 10 });
  expect(JSON.stringify(r.body)).not.toContain(FR_IBAN); // jamais le numéro complet
  expect(JSON.stringify(r.body)).not.toContain('gcm:'); // ni le chiffré
  const doc = await rawDoc(Sitter, u._id);
  expect(doc.bankAccounts).toBeUndefined(); // lecture paresseuse
});

test('prestataire sans compte : liste vide', async () => {
  seq += 1;
  const u = await Sitter.create({ name: 'Vide', email: `vide661_${seq}@example.test`, password: 'MotDePasse0661!' });
  const r = await request(app).get('/bank-accounts').set(as(u));
  expect(r.body.accounts).toEqual([]);
});

// ═══ 3. Ajout, défaut, suppression ═══════════════════════════════════════════
test('ajouter un 2e compte (US) : non défaut, l\'IBAN par défaut ne bouge pas', async () => {
  const u = await legacyProvider();
  const r = await request(app).post('/bank-accounts').set(as(u)).send(US_ADD);
  expect(r.status).toBe(201);
  expect(r.body.account).toMatchObject({ country: 'US', type: 'us_aba', currency: 'USD', last4: '6789', isDefault: false });
  expect(r.body.accounts).toHaveLength(2);
  expect(JSON.stringify(r.body)).not.toContain('000123456789');
  const doc = await rawDoc(Sitter, u._id);
  expect(doc.bankAccounts).toHaveLength(2);
  expect(doc.bankAccounts[0]).toMatchObject({ source: 'legacy', isDefault: true, last4: '2606' });
  for (const e of doc.bankAccounts) expect(e.numberEnc.startsWith('gcm:')).toBe(true); // chiffré
  expect(decrypt(doc.bankAccounts[1].numberEnc)).toBe('000123456789');
  // Les anciens champs = toujours le compte par défaut (FR), bénéficiaire gardé.
  expect(decrypt(doc.ibanNumber)).toBe(FR_IBAN);
  expect(doc.airwallexBeneficiaryId).toBe('ben_old');
  // L'ancienne route (app 660) voit toujours le même compte.
  const old = await request(app).get('/sitter/iban').set(as(u));
  expect(old.body).toMatchObject({ ibanNumberMasked: 'FR14****2606', bankAccountType: 'iban', ibanHolder: 'Marie Martin' });
});

test('saisie invalide → 400 avec les erreurs par champ ; doublon → 409', async () => {
  const u = await legacyProvider();
  const bad = await request(app).post('/bank-accounts').set(as(u)).send({ ...US_ADD, routingNumber: '021000022' });
  expect(bad.status).toBe(400);
  expect(bad.body).toMatchObject({ code: 'BANK_ACCOUNT_INVALID', errors: { routingNumber: 'aba_checksum' } });
  const dupLegacy = await request(app).post('/bank-accounts').set(as(u)).send({ bankCountry: 'FR', accountHolder: 'Marie Martin', iban: 'FR14 2004 1010 0505 0001 3M02 606' });
  expect(dupLegacy.status).toBe(409);
  expect(dupLegacy.body.code).toBe('ACCOUNT_ALREADY_EXISTS');
});

test('pays étrangers gardés : Suisse (CHF), Pologne (PLN), Japon, Corée', async () => {
  const u = await legacyProvider();
  const add = (b) => request(app).post('/bank-accounts').set(as(u)).send(b);
  expect((await add({ bankCountry: 'CH', accountHolder: 'Hans Muster', iban: CH_IBAN, accountCurrency: 'CHF' })).body.account)
    .toMatchObject({ country: 'CH', type: 'iban', currency: 'CHF' });
  expect((await add({ bankCountry: 'PL', accountHolder: 'Jan Kowalski', iban: PL_IBAN, accountCurrency: 'PLN' })).body.account)
    .toMatchObject({ country: 'PL', currency: 'PLN' });
  expect((await add({ bankCountry: 'JP', accountHolder: 'ヤマダ タロウ', bankCode: '0001', branchCode: '001', accountNumber: '12345', accountCategory: 'savings', address: { street: '1-1 Chiyoda', city: 'Tokyo', postcode: '100-0001' } })).body.account)
    .toMatchObject({ country: 'JP', type: 'jp_zengin', currency: 'JPY', accountCategory: 'Savings', last4: '2345' });
  expect((await add({ bankCountry: 'KR', accountHolder: '김민수', bankCode: '004', accountNumber: '123-45-6789012', address: { street: '1 Sejong-daero', city: 'Seoul', postcode: '04524' } })).body.account)
    .toMatchObject({ country: 'KR', type: 'kr_bank', currency: 'KRW' });
  const list = await request(app).get('/bank-accounts').set(as(u));
  expect(list.body.accounts.map((a) => a.country)).toEqual(['FR', 'CH', 'PL', 'JP', 'KR']);
});

test('choisir le compte par défaut : miroir dans les anciens champs, ancien bénéficiaire oublié', async () => {
  const u = await legacyProvider();
  const add = await request(app).post('/bank-accounts').set(as(u)).send(US_ADD);
  const usId = add.body.account.id;
  const r = await request(app).patch(`/bank-accounts/${usId}/default`).set(as(u));
  expect(r.status).toBe(200);
  expect(r.body.accounts.find((a) => a.isDefault).id).toBe(usId);
  const doc = await rawDoc(Sitter, u._id);
  expect(doc.ibanNumber).toBe(''); // compte local : plus d'IBAN
  expect(doc.bankAccount).toMatchObject({ country: 'US', type: 'us_aba', currency: 'USD', last4: '6789', routing1: '021000021', state: 'TX' });
  expect(decrypt(doc.bankAccount.numberEnc)).toBe('000123456789');
  expect(doc.ibanHolder).toBe('Jane Doe');
  expect(doc.airwallexBeneficiaryId).toBe(''); // recréé au prochain retrait
  expect(doc.payoutMethod).toBe('iban');
  const old = await request(app).get('/sitter/iban').set(as(u));
  expect(old.body).toMatchObject({ bankAccountType: 'us_aba', bankAccountMasked: '•••• 6789', usesIban: false });
  // Retour sur l'IBAN d'origine : il redevient le compte de versement.
  const frId = r.body.accounts.find((a) => a.country === 'FR').id;
  await request(app).patch(`/bank-accounts/${frId}/default`).set(as(u)).expect(200);
  const back = await rawDoc(Sitter, u._id);
  expect(decrypt(back.ibanNumber)).toBe(FR_IBAN);
  expect(back.bankAccount.type).toBe('iban');
});

test('supprimer le compte par défaut : remplaçant obligatoire, puis numéro effacé', async () => {
  const u = await legacyProvider();
  const usId = (await request(app).post('/bank-accounts').set(as(u)).send(US_ADD)).body.account.id;
  const refused = await request(app).delete('/bank-accounts/legacy').set(as(u));
  expect(refused.status).toBe(409);
  expect(refused.body.code).toBe('REPLACEMENT_REQUIRED');
  expect(refused.body.candidates.map((c) => c.id)).toEqual([usId]);
  const wrong = await request(app).delete('/bank-accounts/legacy').set(as(u)).send({ replacementId: 'legacy' });
  expect(wrong.status).toBe(409);
  const ok = await request(app).delete('/bank-accounts/legacy').set(as(u)).send({ replacementId: usId });
  expect(ok.status).toBe(200);
  expect(ok.body.accounts).toHaveLength(1);
  expect(ok.body.accounts[0]).toMatchObject({ id: usId, isDefault: true });
  const doc = await rawDoc(Sitter, u._id);
  const gone = doc.bankAccounts.find((e) => e.country === 'FR');
  expect(gone.deletedAt).toBeTruthy();
  expect(gone).toMatchObject({ numberEnc: '', isDefault: false, last4: '2606' }); // historique seul
  expect(doc.bankAccount.type).toBe('us_aba');
  const hist = await request(app).get('/bank-accounts?includeDeleted=1').set(as(u));
  expect(hist.body.accounts).toHaveLength(2);
});

test('supprimer un compte qui n\'est pas le défaut : immédiat ; le dernier compte : anciens champs vidés', async () => {
  const u = await legacyProvider();
  const usId = (await request(app).post('/bank-accounts').set(as(u)).send(US_ADD)).body.account.id;
  await request(app).delete(`/bank-accounts/${usId}`).set(as(u)).expect(200);
  let doc = await rawDoc(Sitter, u._id);
  expect(decrypt(doc.ibanNumber)).toBe(FR_IBAN); // défaut intact
  const last = await request(app).delete('/bank-accounts/legacy').set(as(u));
  expect(last.status).toBe(200);
  expect(last.body.accounts).toEqual([]);
  doc = await rawDoc(Sitter, u._id);
  expect(doc).toMatchObject({ ibanNumber: '', ibanHolder: '', ibanVerified: false, airwallexBeneficiaryId: '', payoutMethod: 'paypal' });
  expect(doc.bankAccount).toBeNull();
  expect((await request(app).delete(`/bank-accounts/${usId}`).set(as(u))).status).toBe(404);
});

// ═══ 4. Versement en cours ═══════════════════════════════════════════════════
test('versement en cours : le compte par défaut ne peut être ni supprimé ni remplacé', async () => {
  const u = await legacyProvider();
  const usId = (await request(app).post('/bank-accounts').set(as(u)).send(US_ADD)).body.account.id;
  await WT.create({ userId: u._id, userRole: 'sitter', type: 'debit_withdrawal', amount: 20, currency: 'EUR', balanceAfter: 0, status: 'processing', withdrawalMethod: 'iban' });
  const list = await request(app).get('/bank-accounts').set(as(u));
  expect(list.body.payoutInProgress).toBe(true);
  const del = await request(app).delete('/bank-accounts/legacy').set(as(u)).send({ replacementId: usId });
  expect(del.status).toBe(409);
  expect(del.body.code).toBe('PAYOUT_IN_PROGRESS');
  const def = await request(app).patch(`/bank-accounts/${usId}/default`).set(as(u));
  expect(def.body.code).toBe('PAYOUT_IN_PROGRESS');
  const addDef = await request(app).post('/bank-accounts').set(as(u)).send({ bankCountry: 'DE', accountHolder: 'Max Muster', iban: DE_IBAN, makeDefault: true });
  expect(addDef.body.code).toBe('PAYOUT_IN_PROGRESS');
  // Sans toucher au compte du versement : permis.
  expect((await request(app).post('/bank-accounts').set(as(u)).send({ bankCountry: 'DE', accountHolder: 'Max Muster', iban: DE_IBAN })).status).toBe(201);
  expect((await request(app).delete(`/bank-accounts/${usId}`).set(as(u))).status).toBe(200);
  const doc = await rawDoc(Sitter, u._id);
  expect(decrypt(doc.ibanNumber)).toBe(FR_IBAN);
  expect(doc.airwallexBeneficiaryId).toBe('ben_old');
  // Versement terminé → plus de blocage.
  await WT.updateMany({}, { $set: { status: 'completed' } });
  expect((await request(app).get('/bank-accounts').set(as(u))).body.payoutInProgress).toBe(false);
});

test('versement en attente sur le profil FRÈRE (promeneur, même personne) : bloque aussi', async () => {
  seq += 1;
  const email = `frere661_${seq}@example.test`;
  const s = await legacyProvider({ email });
  const w = await legacyProvider({ Model: Walker, email });
  await WT.create({ userId: w._id, userRole: 'walker', type: 'debit_withdrawal', amount: 10, currency: 'EUR', balanceAfter: 0, status: 'pending', withdrawalMethod: 'iban' });
  const r = await request(app).delete('/bank-accounts/legacy').set(as(s));
  expect(r.body.code).toBe('PAYOUT_IN_PROGRESS');
});

// ═══ 5. Profil frère synchronisé ═════════════════════════════════════════════
test('gardien + promeneur (même e-mail) : la liste et le défaut suivent sur les deux profils', async () => {
  seq += 1;
  const email = `sync661_${seq}@example.test`;
  const s = await legacyProvider({ email });
  const w = await legacyProvider({ Model: Walker, email });
  const usId = (await request(app).post('/bank-accounts').set(as(s)).send(US_ADD)).body.account.id;
  await request(app).patch(`/bank-accounts/${usId}/default`).set(as(s)).expect(200);
  const wl = await request(app).get('/bank-accounts').set(as(w, 'walker'));
  expect(wl.body.accounts.map((a) => [a.id, a.isDefault])).toEqual([[expect.any(String), false], [usId, true]]);
  const wdoc = await rawDoc(Walker, w._id);
  expect(wdoc.bankAccount.type).toBe('us_aba');
  expect(wdoc.airwallexBeneficiaryId).toBe('');
});

// ═══ 6. Compatibilité avec l'app 660 (anciennes routes /iban) ════════════════
test('app 660 remplace l\'IBAN (PUT /iban) : le nouveau devient le défaut, l\'ancien reste dans la liste', async () => {
  const u = await legacyProvider();
  const usId = (await request(app).post('/bank-accounts').set(as(u)).send(US_ADD)).body.account.id;
  const put = await request(app).put('/sitter/iban').set(as(u)).send({ ibanHolder: 'Max Muster', ibanNumber: DE_IBAN });
  expect(put.status).toBe(200);
  const r = await request(app).get('/bank-accounts').set(as(u));
  expect(r.body.accounts.map((a) => [a.country, a.isDefault])).toEqual([['FR', false], ['US', false], ['DE', true]]);
  expect(r.body.accounts[2]).toMatchObject({ source: 'legacy_put', holder: 'Max Muster', last4: '3000' });
  // La 1re action sur la liste enregistre cette réconciliation.
  await request(app).patch(`/bank-accounts/${usId}/default`).set(as(u)).expect(200);
  const doc = await rawDoc(Sitter, u._id);
  expect(doc.bankAccounts.map((e) => e.country)).toEqual(['FR', 'US', 'DE']);
  expect(doc.bankAccount.type).toBe('us_aba');
});

test('app 660 change le titulaire du même IBAN : la liste suit, pas de doublon', async () => {
  const u = await legacyProvider();
  await request(app).post('/bank-accounts').set(as(u)).send(US_ADD).expect(201);
  await request(app).put('/sitter/iban').set(as(u)).send({ ibanHolder: 'Marie Martin-Durand', ibanNumber: FR_IBAN }).expect(200);
  const r = await request(app).get('/bank-accounts').set(as(u));
  expect(r.body.accounts).toHaveLength(2);
  expect(r.body.accounts[0]).toMatchObject({ country: 'FR', holder: 'Marie Martin-Durand', isDefault: true });
});

test('app 660 supprime son IBAN (DELETE /iban) : défaut supprimé, il faut en choisir un autre', async () => {
  const u = await legacyProvider();
  const usId = (await request(app).post('/bank-accounts').set(as(u)).send(US_ADD)).body.account.id;
  await request(app).delete('/sitter/iban').set(as(u)).expect(200);
  const r = await request(app).get('/bank-accounts').set(as(u));
  expect(r.body.accounts.map((a) => a.id)).toEqual([usId]);
  expect(r.body).toMatchObject({ defaultMissing: true });
  expect(r.body.accounts[0].isDefault).toBe(false);
  await request(app).patch(`/bank-accounts/${usId}/default`).set(as(u)).expect(200);
  const doc = await rawDoc(Sitter, u._id);
  expect(doc.bankAccount).toMatchObject({ type: 'us_aba' });
  expect(doc.payoutMethod).toBe('iban');
  expect(doc.bankAccounts.find((e) => e.country === 'FR')).toMatchObject({ numberEnc: '' });
});

test('le compte PAR DÉFAUT est celui du versement (vrai walletService, faux Airwallex)', async () => {
  const { processPendingWithdrawals } = require('../src/services/walletService');
  const u = await legacyProvider({ extra: { airwallexBeneficiaryId: '', airwallexBeneficiaryCurrency: '' } });
  const usId = (await request(app).post('/bank-accounts').set(as(u)).send(US_ADD)).body.account.id;
  await request(app).patch(`/bank-accounts/${usId}/default`).set(as(u)).expect(200);
  await Sitter.updateOne({ _id: u._id }, { $set: { walletCurrency: 'USD' } });
  await WT.create({ userId: u._id, userRole: 'sitter', type: 'debit_withdrawal', amount: 40, currency: 'USD', balanceAfter: 0, status: 'pending', withdrawalMethod: 'iban' });
  awx.calls = [];
  await processPendingWithdrawals('test');
  const [ben] = awx.bodies('/beneficiaries/create');
  expect(ben.beneficiary.bank_details).toMatchObject({ bank_country_code: 'US', account_currency: 'USD', account_routing_value1: '021000021' });
  const [t] = awx.bodies('/transfers/create');
  expect(t).toMatchObject({ transfer_currency: 'USD', transfer_amount: 40 });
});

// ═══ 7. Admin : tous les comptes, compte par compte ══════════════════════════
test('admin : tous les comptes de tous les prestataires, sans aucun numéro', async () => {
  const u = await legacyProvider();
  const usId = (await request(app).post('/bank-accounts').set(as(u)).send(US_ADD)).body.account.id;
  await request(app).delete(`/bank-accounts/${usId}`).set(as(u)).expect(200);
  expect((await request(app).get('/bank-accounts/admin/all').set(as(u))).status).toBe(403);
  const r = await request(app).get('/bank-accounts/admin/all').set({ 'x-test-user': String(new mongoose.Types.ObjectId()), 'x-test-role': 'admin' });
  expect(r.status).toBe(200);
  const row = r.body.providers.find((p) => p.id === String(u._id));
  expect(row.accounts.map((a) => [a.country, a.isDefault, !!a.deletedAt])).toEqual([['FR', true, false], ['US', false, true]]);
  expect(r.body.providers[0].id).toBe(String(u._id)); // trié par dernière modification
  expect(r.body.totals.providers).toBe(r.body.providers.length);
  expect(r.body.totals.accounts).toBe(r.body.totals.active + r.body.totals.deleted);
  const json = JSON.stringify(r.body);
  for (const secret of [FR_IBAN, DE_IBAN, '000123456789', 'gcm:']) expect(json).not.toContain(secret);
  // Les comptes jamais passés par la liste (app 660) apparaissent aussi.
  expect(r.body.providers.some((p) => p.listStored === false && p.accounts[0].id === 'legacy')).toBe(true);
});
