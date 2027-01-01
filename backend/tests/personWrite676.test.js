// 01/01/2027 (NEO, build 676, réparations A1, A2 et N7 du contrôle de ZOE) — UNE ÉCRITURE QUI TOUCHE TOUTE LA PERSONNE :
// son compte bancaire, son adresse e-mail. C'EST DE L'ARGENT : l'essai le plus important est « une personne en règle ne voit
// AUCUNE différence », lecture et écriture, champ par champ, compte par défaut compris. Ensuite seulement : un profil jamais
// confirmé, créé à part avec l'adresse de quelqu'un d'autre, ne touche que le sien.
// VRAIE base en mémoire, VRAIE application, VRAIS jetons. Airwallex simulé, aucun réseau. IBAN publics d'exemple.
// PERSON_WRITE_OUT=<fichier> écrit tout le déroulé (comparaison avec un autre état du code).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
const mockAwx = { n: 0, log: [] };
jest.mock('../src/services/airwallexService', () => ({
  ...require('./helpers667/simulations').airwallex(jest.requireActual('../src/services/airwallexService')),
  createBeneficiary: async (b) => { mockAwx.n += 1; mockAwx.log.push(['créé', b.currency]); return { id: `ben_${mockAwx.n}` }; },
  deleteBeneficiary: async (id) => { mockAwx.log.push(['oublié', id]); return {}; },
}));
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters());
jest.mock('../src/services/emailService', () => ({ ...require('./helpers667/simulations').email(jest.requireActual('../src/services/emailService')), sendVerificationEmail: async () => ({}) }));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x', sendEachForMulticast: async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] }) }) }));
jest.mock('../src/sockets', () => ({ emitToUser: () => {}, emitToUsersAllRoles: () => 0 }));
jest.mock('../src/sockets/emitter', () => require('./helpers667/simulations').emitter());
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: async () => ({}) }));
jest.mock('../src/utils/geocodeCity', () => require('./helpers667/simulations').geocode());
const request = require('supertest');
const jwt = require('jsonwebtoken');
const bank = require('./helpers667/banc');
const { decrypt, encrypt } = require('../src/utils/encryption');

const { B } = bank;
jest.setTimeout(120000);
beforeAll(bank.start, 180000);
afterAll(bank.stop, 60000);
afterEach(() => { delete process.env.CHAT_VERIFIED_676; });
const sid = (v) => String(v._id || v);
const MODEL = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' };
const call = (method, url, who, body) => {
  const r = request(B.app)[method](`/api/v1${url}`).set({ Authorization: `Bearer ${jwt.sign({ id: sid(who.doc), role: who.role }, process.env.JWT_SECRET)}`, 'X-App-Version': '23.1.700+676' });
  return method === 'get' ? r : r.send(body || {});
};
let n = 0;
const mk = async (role, email, extra = {}) => ({ role, doc: await B.M[MODEL[role]].create({ name: `Nom ${role}`, email, password: 'MotDePasse676!', verified: true, acceptedTerms: true, appLocale: 'fr', city: 'Paris', country: 'FR', currency: 'EUR', ...extra }) });
const IBAN = { a: 'FR1420041010050500013M02606', b: 'DE89370400440532013000', c: 'FR7630006000011234567890189' };
const account = (iban, x = {}) => ({ bankCountry: iban.slice(0, 2), accountHolder: 'Jeanne Test', iban, bic: 'AGRIFRPP', address: { street: '1 rue X', city: 'Paris', postcode: '75001' }, ...x });
const US = { bankCountry: 'US', accountHolder: 'Jeanne Test', routingNumber: '021000021', accountNumber: '000123456789', address: { street: '1 Main St', city: 'Dallas', state: 'TX', postcode: '75205' } };
const FIELDS = '+bankAccounts name email verified ibanHolder ibanNumber ibanBic ibanVerified payoutMethod bankAccount airwallexBeneficiaryId airwallexBeneficiaryCurrency pendingEmail';

/** Tout ce que portent ces profils, numéros déchiffrés, dates et identifiants rendus comparables. */
const state = async (list) => Promise.all(list.map(async (w) => {
  const d = await B.M[MODEL[w.role]].findById(w.doc._id).select(FIELDS).lean();
  return [w.role, JSON.parse(JSON.stringify(d, (k, v) => (/^(ibanNumber|numberEnc)$/.test(k) && v ? decrypt(v) : v)))];
}));
const normal = (v) => {
  const ids = new Map();
  return JSON.parse(JSON.stringify(v).replace(/"\d{4}-\d\d-\d\dT[\d:.]+Z"/g, '"DATE"').replace(/\b[0-9a-f]{24}\b/g, (i) => { if (!ids.has(i)) ids.set(i, `ID${ids.size}`); return ids.get(i); }).replace(/@p\d+\./g, '@pN.'));
};

/** Le déroulé complet : lire, ajouter, choisir, remplacer par l'ancienne app, versement en cours, supprimer. */
const bankStory = async (list) => {
  mockAwx.n = 0; mockAwx.log = [];
  const providers = list.filter((w) => w.role !== 'owner'); const [me] = providers; const other = providers[providers.length - 1];
  const out = [];
  const step = async (label, method, url, who, body) => { const r = await call(method, url, who, body); out.push([label, r.status, r.body, await state(list)]); return r.body; };
  for (const w of providers) { await step(`lire ${w.role}`, 'get', '/bank-accounts', w); await step(`lire ancien ${w.role}`, 'get', '/sitter/iban', w); }
  await step('1er compte', 'post', '/bank-accounts', me, account(IBAN.a));
  const us = await step('2e compte, pas par défaut', 'post', '/bank-accounts', me, US);
  const usId = us.account && us.account.id;
  await step('choisir depuis l\'autre profil', 'patch', `/bank-accounts/${usId}/default`, other);
  await step('supprimer le défaut sans dire lequel le remplace', 'delete', `/bank-accounts/${usId}`, me);
  await step('ajouter par défaut depuis l\'autre profil', 'post', '/bank-accounts', other, account(IBAN.b, { makeDefault: true }));
  await step('ancienne app : remplacer', 'put', '/sitter/iban', me, { ibanHolder: 'Jeanne Test', ibanNumber: IBAN.c, ibanBic: 'AGRIFRPP' });
  for (const w of providers) await step(`relire ${w.role}`, 'get', '/bank-accounts', w);
  await step('supprimer un compte qui n\'est pas le défaut', 'delete', `/bank-accounts/${usId}`, other);
  // Un versement en cours sur l'AUTRE profil bloque les deux.
  const tx = await B.M.WalletTransaction.collection.insertOne({ userId: other.doc._id, userRole: other.role, type: 'debit_withdrawal', withdrawalMethod: 'iban', status: 'pending', amount: 10, currency: 'EUR', createdAt: new Date() });
  await step('versement en cours : remplacer', 'put', '/sitter/iban', me, { ibanHolder: 'Jeanne Test', ibanNumber: IBAN.a, ibanBic: 'AGRIFRPP' });
  await step('versement en cours : ajouter par défaut', 'post', '/bank-accounts', me, { ...US, accountNumber: '000987654321', makeDefault: true });
  await step('versement en cours : supprimer', 'delete', '/sitter/iban', me);
  await B.M.WalletTransaction.collection.deleteOne({ _id: tx.insertedId });
  await step('ancienne app : supprimer', 'delete', '/sitter/iban', other);
  for (const w of providers) await step(`à la fin ${w.role}`, 'get', '/bank-accounts', w);
  return normal([...out, mockAwx.log]);
};
/** Changer d'adresse : demande, renvoi trop tôt, code faux, bon code ; puis l'état de tous les profils. */
const emailStory = async (list) => {
  const code = jest.spyOn(require('../src/utils/code'), 'generateVerificationCode').mockReturnValue('123456');
  const me = list[list.length - 1]; const target = `nouvelle@p${n}.example.org`; const out = [];
  const step = async (label, url, body) => { const r = await call('post', url, me, body); out.push([label, r.status, { ...r.body, retryAfterSeconds: undefined }, await state(list)]); };
  try {
    await step('mot de passe faux', '/users/me/email-change', { newEmail: target, password: 'non' });
    await step('demande', '/users/me/email-change', { newEmail: target, password: 'MotDePasse676!' });
    await step('renvoi trop tôt', '/users/me/email-change/resend', {});
    await step('code faux', '/users/me/email-change/confirm', { code: '000000' });
    await step('confirmé', '/users/me/email-change/confirm', { code: '123456' });
  } finally { code.mockRestore(); }
  return normal(out);
};

const mail = () => { n += 1; return `jeanne@p${n}.example.org`; };
const OLD_BANK = { ibanHolder: 'Jeanne Test', ibanNumber: encrypt(IBAN.b), ibanBic: 'COBADEFF', ibanVerified: true, payoutMethod: 'iban', airwallexBeneficiaryId: 'ben_ancien', airwallexBeneficiaryCurrency: 'EUR' };
const CASES = {
  'gardien + promeneur confirmés qui partagent leur banque': async () => { const e = mail(); return [await mk('sitter', e, OLD_BANK), await mk('walker', e, OLD_BANK)]; },
  'trois profils confirmés, sans banque': async () => { const e = mail(); return [await mk('owner', e), await mk('sitter', e), await mk('walker', e)]; },
  'reliés par « Mes profils », dont un jamais confirmé': async () => { const e = mail(); const s = await mk('sitter', e, OLD_BANK); return [s, await mk('walker', e, { verified: false, oldId: s.doc._id, ...OLD_BANK })]; },
  'reliés par « Mes profils » au propriétaire, prestataires jamais confirmés': async () => { const e = mail(); const o = await mk('owner', e); return [o, await mk('sitter', e, { verified: false, oldId: o.doc._id }), await mk('walker', e, { verified: false, oldId: o.doc._id })]; },
  'adresse jamais confirmée nulle part': async () => { const e = mail(); return [await mk('owner', e, { verified: false }), await mk('sitter', e, { verified: false }), await mk('walker', e, { verified: false })]; },
  'ancien compte sans le champ « confirmé »': async () => { const e = mail(); const l = [await mk('sitter', e), await mk('walker', e)]; await B.M.Sitter.collection.updateOne({ _id: l[0].doc._id }, { $unset: { verified: '' } }); return l; },
  'profil seul, confirmé': async () => [await mk('sitter', mail(), OLD_BANK)],
  'profil seul, jamais confirmé': async () => [await mk('walker', mail(), { verified: false })],
};
const dump = {};
describe('une personne en règle : aucune différence', () => {
  for (const [name, make] of Object.entries(CASES)) {
    for (const [what, story] of [['banque', bankStory], ['adresse e-mail', emailStory]]) {
      test(`${what} · ${name}`, async () => {
        process.env.CHAT_VERIFIED_676 = 'off'; const before = await story(await make());
        delete process.env.CHAT_VERIFIED_676; const list = await make(); const now = await story(list);
        expect(now).toEqual(before);
        dump[`${what} · ${name}`] = now;
        // L'essai voit bien quelque chose : les écritures ont eu lieu, sur TOUS les profils concernés.
        const docs = await state(list);
        if (what === 'banque') {
          const added = now.find((x) => x[0] === '1er compte'); expect(added[1]).toBeLessThan(300);
          const lists = added[3].filter(([r]) => r !== 'owner').map(([, d]) => d.bankAccounts.length); expect(new Set(lists).size).toBe(1); expect(lists[0]).toBeGreaterThan(0);
          expect(now.find((x) => x[0] === 'versement en cours : supprimer')[1]).toBe(409);
        } else expect(docs.map(([, d]) => [d.email, d.verified])).toEqual(list.map(() => [`nouvelle@p${n}.example.org`, true]));
      });
    }
  }
  afterAll(() => { if (process.env.PERSON_WRITE_OUT) require('fs').writeFileSync(process.env.PERSON_WRITE_OUT, JSON.stringify(dump, null, 1)); });
});

describe('profil jamais confirmé, créé à part avec l\'adresse d\'une vraie personne', () => {
  const world = async () => { const e = mail(); return { e, o: await mk('owner', e), s: await mk('sitter', e, OLD_BANK), faux: await mk('walker', e, { verified: false, name: 'Faux' }) }; };
  test('sa banque reste la sienne : ajouter, remplacer, supprimer ne touchent jamais la vraie gardienne ; et l\'inverse', async () => {
    const w = await world(); const real = [w.o, w.s]; const before = await state(real);
    expect((await call('post', '/bank-accounts', w.faux, account(IBAN.c, { makeDefault: true }))).status).toBeLessThan(300);
    expect((await call('put', '/sitter/iban', w.faux, { ibanHolder: 'Faux', ibanNumber: IBAN.a, ibanBic: 'AGRIFRPP' })).status).toBe(200);
    expect(await state(real)).toEqual(before);
    // Un versement de la vraie personne ne se voit pas chez lui et ne le bloque pas ; le sien ne la bloque pas.
    await B.M.WalletTransaction.collection.insertOne({ userId: w.faux.doc._id, userRole: 'walker', type: 'debit_withdrawal', withdrawalMethod: 'iban', status: 'pending', amount: 1, currency: 'EUR' });
    expect((await call('get', '/bank-accounts', w.s)).body.payoutInProgress).toBe(false);
    const his = await state([w.faux]);
    expect((await call('put', '/sitter/iban', w.s, { ibanHolder: 'Jeanne Test', ibanNumber: IBAN.c, ibanBic: 'AGRIFRPP' })).status).toBe(200);
    expect(await state([w.faux])).toEqual(his);
    await B.M.WalletTransaction.deleteMany({ userId: w.faux.doc._id });
    const mine = await state(real);
    expect((await call('delete', '/sitter/iban', w.faux)).status).toBe(200);
    expect(await state(real)).toEqual(mine);
  });
  test('il change SON adresse : celles de la vraie personne ne bougent pas, aucun code posé chez elle ; et l\'inverse', async () => {
    const w = await world(); const before = await state([w.o, w.s]);
    const r = await emailStory([w.faux]); expect(r[4].slice(0, 2)).toEqual(['confirmé', 200]);
    expect(await state([w.o, w.s])).toEqual(before);
    const v = await world(); const his = await state([v.faux]);
    expect((await emailStory([v.o, v.s]))[4][1]).toBe(200);
    expect((await state([v.o, v.s])).map(([, d]) => d.email)).toEqual([`nouvelle@p${n}.example.org`, `nouvelle@p${n}.example.org`]);
    expect(await state([v.faux])).toEqual(his);
  });
  test('lecture de contrôle impossible : refus, rien d\'écrit, jamais une moitié de personne', async () => {
    const e = mail(); const list = [await mk('sitter', e, OLD_BANK), await mk('walker', e, OLD_BANK)]; const before = await state(list);
    const id599 = require('../src/utils/conversationIdentity599');
    const spies = ['allowedByEmail676', 'personForWrite676'].map((k) => jest.spyOn(id599, k).mockRejectedValue(new Error('base muette')));
    try {
      expect((await call('post', '/bank-accounts', list[0], US)).status).toBe(500);
      expect((await call('post', '/users/me/email-change', list[0], { newEmail: 'x@y.example.org', password: 'MotDePasse676!' })).status).toBe(500);
    } finally { spies.forEach((x) => x.mockRestore()); }
    expect(await state(list)).toEqual(before);
  });
});

test('journal des requêtes : plus aucune position de départ ni d\'arrivée ; le reste de l\'adresse ne change pas', () => {
  const { maskRequest, maskUrl } = require('../src/utils/logRedact2312');
  const url = '/api/v1/pawspots/directions?fromLat=48.8566&fromLng=2.3522&toLat=48.8849&toLng=2.2685&mode=walk';
  const line = JSON.stringify(maskRequest({ id: 1, method: 'GET', url, query: { fromLat: '48.8566', fromLng: '2.3522', toLat: '48.8849', toLng: '2.2685', mode: 'walk' }, headers: { referer: `https://hopetsit.com${url}` } }));
  expect(line).not.toMatch(/48\.8|2\.35|2\.26/);
  expect(maskUrl(url)).toBe('/api/v1/pawspots/directions?fromLat=[Redacted]&fromLng=[Redacted]&toLat=[Redacted]&toLng=[Redacted]&mode=walk');
  expect(maskUrl('/api/v1/sitters/nearby?lat=48.85&lng=2.35&radius=10')).toBe('/api/v1/sitters/nearby?lat=48.85&lng=2.35&radius=10');
});
