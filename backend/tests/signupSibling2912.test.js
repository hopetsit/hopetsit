// 29/12/2026 (BOB, ordre écrit de Daniel : « Oui, corrige ») — PRISE DE COMPTE PAR L'INSCRIPTION, fermée.
// Trouvée par ZOE le 28/12, rejouée sur la version publiée (4107f4d2) : avec la SEULE adresse e-mail de quelqu'un,
// POST /auth/signup sous un autre rôle rendait un jeton, puis POST /users/switch-role rendait le jeton du vrai profil.
// Règle (utils/signupSibling2912) : sous une adresse qui a déjà un profil, un autre profil ne naît qu'avec la preuve
// de la boîte ; une adresse suspendue ou bannie ne crée plus rien.
// Vraie application, vraie base en mémoire, aucun réseau. Règles de PRODUCTION (interrupteurs à leur valeur par défaut).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
// 01/01/2027 (676) — ces essais inscrivent sans preuve pour fabriquer les comptes d'AVANT ; la règle « preuve à toute
// inscription » a ses propres essais (secu676.test.js).
process.env.SIGNUP_PROOF_ALL_676 = 'off';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
delete process.env.SIGNUP_SIBLING_2912;
delete process.env.ACCOUNT_GONE_2812;
delete process.env.SIGNUP_EMAIL_PROOF_REQUIRED;

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => ({
  ...jest.requireActual('../src/services/emailService'),
  sendEmail: jest.fn(async () => ({ ok: true })),
  sendVerificationEmail: jest.fn(async () => ({ ok: true })),
}));
jest.setTimeout(60000);

const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let Owner; let Sitter; let Walker; let VerificationCode; let mail; let proofOf;
let n = 0;
// Chaque test prend sa propre adresse internet (X-Forwarded-For, lu par « trust proxy ») : compteurs de limite neufs.
let IP = '198.51.100.1'; let ipN = 1;
const M = () => ({ owner: Owner, sitter: Sitter, walker: Walker });
const newEmail = (tag = 'victime') => { n += 1; return `${tag}-${Date.now()}-${n}@example.test`; };
const PASS_VICTIME = 'MotDePasse-De-La-Victime-1';
const PASS_INTRUS = 'MotDePasse-De-L-Intrus-9';
const HEADERS = [
  ['site (X-App-Version: web)', { 'X-App-Version': 'web' }],
  ['sans en-tête', {}],
  ['app 675', { 'X-App-Version': '23.1.635+675' }],
  ['vieille app 560', { 'X-App-Version': '23.1.560+563' }],
];

const signup = (role, user, { headers = {}, proof, proofInUser } = {}) => {
  let q = request(app).post('/api/v1/auth/signup').set('X-Forwarded-For', IP);
  for (const [k, v] of Object.entries(headers)) q = q.set(k, v);
  return q.send({ role, user: { name: 'Intrus', password: PASS_INTRUS, city: 'Paris', country: 'FR', ...user, ...(proofInUser ? { emailProof: proofInUser } : {}) }, ...(proof ? { emailProof: proof } : {}) });
};
const login = (email, password, role) => request(app).post('/api/v1/auth/login').set('X-Forwarded-For', IP).send({ email, password, ...(role ? { role } : {}) });
const counts = async (email) => ({
  owner: await Owner.countDocuments({ email }), sitter: await Sitter.countDocuments({ email }), walker: await Walker.countDocuments({ email }),
});
const victim = (role, email, extra = {}) => M()[role].create({
  name: 'Victime Vraie', email, password: PASS_VICTIME, verified: true, status: 'active',
  mobile: '+33600000001', countryCode: '+33', address: '1 rue Secrète', city: 'Paris', country: 'FR', ...extra,
});

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  VerificationCode = require('../src/models/VerificationCode');
  mail = require('../src/services/emailService');
  proofOf = require('../src/utils/emailProof1711').signEmailProof;
}, 120000);
afterAll(async () => { delete process.env.SIGNUP_SIBLING_2912; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { ipN += 1; IP = `198.51.${100 + Math.floor(ipN / 250)}.${(ipN % 250) + 1}`; delete process.env.SIGNUP_SIBLING_2912; mail.sendEmail.mockClear(); mail.sendVerificationEmail.mockClear(); });

describe('la prise de compte par l\'inscription est fermée', () => {
  test.each(HEADERS)('profil propriétaire VÉRIFIÉ, inscription « gardien » avec son adresse et sans preuve — %s : 409, rien créé, rien envoyé', async (nom, headers) => {
    const email = newEmail();
    const v = await victim('owner', email);
    const avant = (await Owner.findById(v._id).lean());
    const r = await signup('sitter', { email }, { headers });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('ACCOUNT_EXISTS_OTHER_ROLE');
    expect(r.body.token).toBeUndefined();
    expect(r.body.user).toBeUndefined();
    expect(JSON.stringify(r.body)).not.toContain('+33600000001');
    expect(await counts(email)).toEqual({ owner: 1, sitter: 0, walker: 0 });
    expect(mail.sendVerificationEmail).not.toHaveBeenCalled();
    expect(mail.sendEmail).not.toHaveBeenCalled();
    expect(await VerificationCode.countDocuments({ email })).toBe(0);
    // le vrai profil n'a pas bougé : même mot de passe, mêmes données
    const apres = await Owner.findById(v._id).lean();
    expect(apres.password).toBe(avant.password);
    expect(apres.updatedAt.getTime()).toBe(avant.updatedAt.getTime());
    expect((await login(email, PASS_VICTIME)).status).toBe(200);
    expect((await login(email, PASS_INTRUS)).status).toBe(401);
    expect((await login(email, PASS_INTRUS, 'sitter')).status).toBe(401);
  });

  test.each(HEADERS)('profil propriétaire JAMAIS confirmé : même refus — %s', async (nom, headers) => {
    const email = newEmail();
    await victim('owner', email, { verified: false });
    const r = await signup('sitter', { email }, { headers });
    expect(r.status).toBe(409);
    expect(r.body.token).toBeUndefined();
    expect(await counts(email)).toEqual({ owner: 1, sitter: 0, walker: 0 });
    expect(mail.sendVerificationEmail).not.toHaveBeenCalled();
  });

  test.each([['sitter', 'owner'], ['sitter', 'walker'], ['walker', 'owner'], ['walker', 'sitter'], ['owner', 'walker']])('la victime est « %s », l\'intrus demande « %s » : refusé, et ni carte ni compte bancaire ne sont recopiés', async (a, b) => {
    const email = newEmail();
    await victim(a, email, a === 'owner' ? { card: { holderName: 'Victime Vraie', last4: '4242', brand: 'visa' } }
      : { ibanHolder: 'Victime Vraie', ibanNumber: 'FR7630006000011234567890189', card: { holderName: 'Victime Vraie', last4: '4242', brand: 'visa' } });
    const r = await signup(b, { email });
    expect(r.status).toBe(409);
    const c = await counts(email);
    expect(c[a]).toBe(1); expect(c[b]).toBe(0);
    expect(JSON.stringify(r.body)).not.toMatch(/4242|FR76|Victime/);
  });

  test('la personne a déjà DEUX profils : le troisième est refusé aussi', async () => {
    const email = newEmail();
    await victim('owner', email); await victim('sitter', email);
    expect((await signup('walker', { email })).status).toBe(409);
    expect(await counts(email)).toEqual({ owner: 1, sitter: 1, walker: 0 });
  });

  test.each([['espace devant', (e) => ` ${e}`], ['espace derrière', (e) => `${e} `], ['MAJUSCULES', (e) => e.toUpperCase()], ['majuscules et espaces', (e) => `  ${e.toUpperCase()}\t`]])('adresse déguisée (%s) : c\'est la même adresse, donc le même refus', async (nom, f) => {
    const email = newEmail();
    await victim('owner', email);
    const r = await signup('sitter', { email: f(email) });
    expect(r.status).toBe(409);
    expect(r.body.token).toBeUndefined();
    expect(await counts(email)).toEqual({ owner: 1, sitter: 0, walker: 0 });
    expect(await Sitter.countDocuments({})).toBe(await Sitter.countDocuments({ email: { $ne: email } }));
  });

  test.each([['tableau', ['a@example.test']], ['objet', { $ne: null }], ['nombre', 12345], ['vide après nettoyage', '   ']])('adresse qui n\'est pas un texte (%s) : 400, aucun plantage, rien créé', async (nom, bad) => {
    const before = await Sitter.countDocuments({});
    const r = await signup('sitter', { email: bad });
    expect(r.status).toBe(400);
    expect(await Sitter.countDocuments({})).toBe(before);
  });

  test('une preuve faite pour UNE AUTRE adresse ne sert à rien : 400, rien créé', async () => {
    const email = newEmail();
    await victim('owner', email);
    const r = await signup('sitter', { email }, { proof: proofOf(newEmail('intrus')) });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('EMAIL_PROOF_INVALID');
    expect(await counts(email)).toEqual({ owner: 1, sitter: 0, walker: 0 });
  });

  test('un jeton de session ne vaut pas preuve de la boîte', async () => {
    const email = newEmail();
    await victim('owner', email);
    const intrus = newEmail('intrus');
    const s = await signup('sitter', { email: intrus });
    expect(s.status).toBe(201);
    const r = await signup('sitter', { email }, { proof: s.body.token });
    expect(r.status).toBe(400);
    expect(await counts(email)).toEqual({ owner: 1, sitter: 0, walker: 0 });
  });

  test('bout en bout : l\'intrus n\'obtient plus aucun jeton, donc plus de changement de profil vers la victime', async () => {
    const email = newEmail();
    const v = await victim('owner', email);
    for (const role of ['sitter', 'walker']) {
      const r = await signup(role, { email }); // eslint-disable-line no-await-in-loop
      expect(r.body.token).toBeUndefined();
    }
    // avec son PROPRE compte, l'intrus ne peut pas viser le profil de la victime
    const intrus = newEmail('intrus');
    const s = await signup('sitter', { email: intrus });
    const sw = await request(app).post('/api/v1/users/switch-role').set('X-Forwarded-For', IP).set('Authorization', `Bearer ${s.body.token}`).send({ targetRole: 'owner' });
    expect(sw.status).toBe(200);
    expect(String(sw.body.user.id || sw.body.user._id)).not.toBe(String(v._id));
    expect(sw.body.user.email).toBe(intrus);
    expect(await Owner.countDocuments({ email })).toBe(1);
  });
});

describe('avec la preuve de la boîte, « un compte, trois profils » marche comme avant', () => {
  test.each([['au niveau racine', false], ['dans user', true]])('preuve %s : le 2e profil est créé, hérite du premier, et la personne est connectée', async (nom, inUser) => {
    const email = newEmail('vraie');
    const v = await victim('owner', email);
    const proof = proofOf(email);
    const r = await signup('sitter', { email, name: 'Victime Vraie', password: 'Un-Nouveau-Mot-De-Passe-3' }, { headers: { 'X-App-Version': 'web' }, ...(inUser ? { proofInUser: proof } : { proof }) });
    expect(r.status).toBe(201);
    expect(r.body.token).toBeTruthy();
    expect(r.body.emailVerified).toBe(true);
    expect(r.body.user.mobile).toBe('+33600000001'); // hérité du profil propriétaire
    expect(r.body.availableRoles.map((x) => x.role).sort()).toEqual(['owner', 'sitter']);
    expect(await counts(email)).toEqual({ owner: 1, sitter: 1, walker: 0 });
    expect(mail.sendVerificationEmail).not.toHaveBeenCalled();
    const sw = await request(app).post('/api/v1/users/switch-role').set('X-Forwarded-For', IP).set('Authorization', `Bearer ${r.body.token}`).send({ targetRole: 'owner' });
    expect(sw.status).toBe(200);
    expect(String(sw.body.user.id || sw.body.user._id)).toBe(String(v._id));
  });

  test('profil jamais confirmé + preuve : le 2e profil naît vérifié, et le premier le devient', async () => {
    const email = newEmail('vraie');
    const v = await victim('owner', email, { verified: false });
    const r = await signup('walker', { email }, { proof: proofOf(email) });
    expect(r.status).toBe(201);
    expect(r.body.emailVerified).toBe(true);
    expect((await Owner.findById(v._id).lean()).verified).toBe(true);
  });

  test('preuve périmée ou trafiquée : 400 EMAIL_PROOF_INVALID, rien créé', async () => {
    const email = newEmail('vraie');
    await victim('owner', email);
    const r = await signup('sitter', { email }, { proof: `${proofOf(email)}x` });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('EMAIL_PROOF_INVALID');
    expect(await counts(email)).toEqual({ owner: 1, sitter: 0, walker: 0 });
  });
});

describe('une personne suspendue ou bannie ne se réinscrit plus', () => {
  test.each([['banned', 'Account banned.'], ['suspended', 'Account suspended. Please contact support.']])('profil propriétaire « %s » : inscription sous un autre rôle refusée, MÊME avec la preuve de la boîte', async (status, msg) => {
    const email = newEmail('bannie');
    await victim('owner', email, { status });
    for (const role of ['sitter', 'walker']) {
      for (const opt of [{ proof: proofOf(email) }, { headers: { 'X-App-Version': 'web' }, proof: proofOf(email) }]) {
        const r = await signup(role, { email }, opt); // eslint-disable-line no-await-in-loop
        expect(r.status).toBe(403);
        expect(r.body).toMatchObject({ code: 'ACCOUNT_BLOCKED', status, error: msg });
        expect(r.body.token).toBeUndefined();
      }
    }
    expect(await counts(email)).toEqual({ owner: 1, sitter: 0, walker: 0 });
    expect(mail.sendVerificationEmail).not.toHaveBeenCalled();
  });

  // Contrôle de ZOE (29/12, D8) : sans preuve de la boîte, le refus ne doit pas dire à n'importe qui qu'une adresse
  // est bannie. La connexion ne le dit qu'avec le bon mot de passe.
  test.each(['banned', 'suspended'])('profil « %s », demande SANS preuve : exactement la réponse d\'une adresse déjà prise, rien qui dise « banni »', async (status) => {
    const banni = newEmail('bannie'); const normal = newEmail('normale');
    await victim('owner', banni, { status }); await victim('owner', normal);
    for (const headers of [{}, { 'X-App-Version': 'web' }, { 'X-App-Version': '23.1.635+675' }]) {
      const a = await signup('sitter', { email: banni }, { headers }); // eslint-disable-line no-await-in-loop
      const b = await signup('sitter', { email: normal }, { headers }); // eslint-disable-line no-await-in-loop
      expect(a.status).toBe(409);
      expect(a.body).toEqual(b.body); // impossible de distinguer une adresse bannie d'une adresse en règle
      expect(JSON.stringify(a.body)).not.toMatch(/ban|suspend|block/i);
    }
    // même rôle, compte vérifié : le 409 d'avant, identique aussi
    const c = await signup('owner', { email: banni }); const d = await signup('owner', { email: normal });
    expect(c.status).toBe(409); expect(c.body).toEqual(d.body);
    expect(await counts(banni)).toEqual({ owner: 1, sitter: 0, walker: 0 });
    expect(mail.sendVerificationEmail).not.toHaveBeenCalled();
  });

  test('un seul profil banni sur deux suffit : le troisième rôle est refusé', async () => {
    const email = newEmail('bannie');
    await victim('owner', email); await victim('sitter', email, { status: 'banned' });
    const r = await signup('walker', { email }, { proof: proofOf(email) });
    expect(r.status).toBe(403);
    expect(await counts(email)).toEqual({ owner: 1, sitter: 1, walker: 0 });
  });

  test('compte banni jamais confirmé, MÊME rôle, avec la preuve : il n\'est pas réclamé (mot de passe inchangé, aucun jeton)', async () => {
    const email = newEmail('bannie');
    const v = await victim('owner', email, { verified: false, status: 'banned' });
    const avant = (await Owner.findById(v._id).lean()).password;
    const r = await signup('owner', { email }, { proof: proofOf(email) });
    expect(r.status).toBe(403);
    expect(r.body.token).toBeUndefined();
    const apres = await Owner.findById(v._id).lean();
    expect(apres.password).toBe(avant);
    expect(apres.verified).toBe(false);
    expect(apres.status).toBe('banned');
  });

  test('compte banni jamais confirmé, même rôle, SANS preuve : 409 « déjà pris », aucun code envoyé, rien du profil dans la réponse', async () => {
    const email = newEmail('bannie');
    await victim('sitter', email, { verified: false, status: 'banned' });
    const r = await signup('sitter', { email });
    expect(r.status).toBe(409);
    expect(r.body).toEqual({ error: 'User with this email already exists.' });
    expect(mail.sendVerificationEmail).not.toHaveBeenCalled();
  });

  test('l\'admin a rendu l\'accès (statut « active ») : avec la preuve, le 2e profil se crée de nouveau', async () => {
    const email = newEmail('rendue');
    const v = await victim('owner', email, { status: 'banned' });
    expect((await signup('sitter', { email }, { proof: proofOf(email) })).status).toBe(403);
    await Owner.updateOne({ _id: v._id }, { $set: { status: 'active' } });
    expect((await signup('sitter', { email }, { proof: proofOf(email) })).status).toBe(201);
  });
});

describe('compte du même rôle jamais confirmé, demande sans preuve : la réponse ne livre plus le profil', () => {
  test.each(HEADERS.filter(([, h]) => h['X-App-Version'] !== 'web'))('%s : 200 needsVerification, code renvoyé à la boîte, mais ni téléphone ni adresse dans la réponse', async (nom, headers) => {
    const email = newEmail();
    const v = await victim('owner', email, { verified: false, bio: 'Bio privée de la victime' });
    const avant = (await Owner.findById(v._id).lean()).password;
    const r = await signup('owner', { email, name: 'Intrus' }, { headers });
    expect(r.status).toBe(200);
    expect(r.body.needsVerification).toBe(true);
    expect(r.body.token).toBeUndefined();
    expect(r.body.user).toEqual({ email, name: 'Intrus', verified: false });
    const all = JSON.stringify(r.body);
    for (const secret of ['+33600000001', '1 rue Secrète', 'Bio privée', 'Victime Vraie', String(v._id)]) expect(all).not.toContain(secret);
    expect(mail.sendVerificationEmail).toHaveBeenCalledTimes(1); // le code part à la VRAIE boîte, comme avant
    expect((await Owner.findById(v._id).lean()).password).toBe(avant);
  });

  test('avec la preuve, la personne récupère bien son compte (comportement du 17/11, inchangé)', async () => {
    const email = newEmail('vraie');
    const v = await victim('owner', email, { verified: false });
    const r = await signup('owner', { email, password: 'Mon-Vrai-Mot-De-Passe-7' }, { proof: proofOf(email) });
    expect(r.status).toBe(200);
    expect(r.body.token).toBeTruthy();
    expect(r.body.emailVerified).toBe(true);
    expect(String(r.body.user.id || r.body.user._id)).toBe(String(v._id));
    expect((await login(email, 'Mon-Vrai-Mot-De-Passe-7')).status).toBe(200);
  });
});

describe('ce qui ne change pas', () => {
  test.each(HEADERS.filter(([, h]) => h['X-App-Version'] !== 'web'))('adresse neuve, sans preuve — %s : le compte est créé comme avant', async (nom, headers) => {
    const email = newEmail('neuf');
    const r = await signup('owner', { email }, { headers });
    expect(r.status).toBe(201);
    expect(r.body.token).toBeTruthy();
    expect(r.body.emailVerified).toBe(false);
    expect(mail.sendVerificationEmail).toHaveBeenCalledTimes(1);
  });

  test('adresse neuve depuis le site, sans preuve : 400 EMAIL_PROOF_REQUIRED (règle du 17/11)', async () => {
    const r = await signup('owner', { email: newEmail('neuf') }, { headers: { 'X-App-Version': 'web' } });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('EMAIL_PROOF_REQUIRED');
  });

  test('même rôle déjà pris et vérifié : 409 « already exists », comme avant', async () => {
    const email = newEmail();
    await victim('sitter', email);
    const r = await signup('sitter', { email });
    expect(r.status).toBe(409);
    expect(r.body.error).toBe('User with this email already exists.');
    expect(r.body.code).toBeUndefined();
  });

  test('« Mes profils » (connecté) : le changement de profil crée toujours le 2e profil de la personne', async () => {
    const email = newEmail('vraie');
    const v = await victim('owner', email);
    const l = await login(email, PASS_VICTIME);
    const sw = await request(app).post('/api/v1/users/switch-role').set('X-Forwarded-For', IP).set('Authorization', `Bearer ${l.body.token}`).send({ targetRole: 'sitter' });
    expect(sw.status).toBe(200);
    expect(sw.body.role).toBe('sitter');
    expect(await counts(email)).toEqual({ owner: 1, sitter: 1, walker: 0 });
    expect(String((await Sitter.findOne({ email }).lean()).oldId)).toBe(String(v._id));
  });
});

describe('coupe-circuit et fonctions pures', () => {
  test('SIGNUP_SIBLING_2912=off : retour au comportement d\'avant (c\'est le retour arrière, PAS un mode sûr)', async () => {
    process.env.SIGNUP_SIBLING_2912 = 'off';
    const email = newEmail();
    await victim('owner', email);
    const r = await signup('sitter', { email });
    expect(r.status).toBe(201);
    expect(r.body.token).toBeTruthy();
  });

  test.each([[' OFF ', false], ['off', false], ['on', true], ['', true], ['0', true], [undefined, true]])('interrupteur %p → allumé : %p', (v, expected) => {
    if (v === undefined) delete process.env.SIGNUP_SIBLING_2912; else process.env.SIGNUP_SIBLING_2912 = v;
    expect(require('../src/utils/signupSibling2912').on()).toBe(expected);
  });

  test('check : table de vérité', () => {
    const { check } = require('../src/utils/signupSibling2912');
    const a = { status: 'active' }; const b = { status: 'banned' }; const s = { status: 'suspended' }; const old = {}; // vieux compte sans statut
    expect(check({ role: 'sitter', accounts: {}, proofOk: false })).toBeNull();
    expect(check({ role: 'sitter', accounts: { owner: null, sitter: null, walker: null }, proofOk: false })).toBeNull();
    expect(check({ role: 'sitter', accounts: { owner: a }, proofOk: false }).status).toBe(409);
    expect(check({ role: 'sitter', accounts: { owner: old }, proofOk: false }).status).toBe(409);
    expect(check({ role: 'sitter', accounts: { owner: a }, proofOk: true })).toBeNull();
    expect(check({ role: 'sitter', accounts: { owner: a }, proofOk: 'oui' }).status).toBe(409); // seule la valeur true compte
    expect(check({ role: 'sitter', accounts: { owner: a }, proofOk: 1 }).status).toBe(409);
    expect(check({ role: 'sitter', accounts: { sitter: a }, proofOk: false })).toBeNull(); // même rôle : traité par la suite du contrôleur
    expect(check({ role: 'sitter', accounts: { sitter: a, owner: a }, proofOk: false })).toBeNull();
    expect(check({ role: 'walker', accounts: { sitter: a, owner: a }, proofOk: false }).status).toBe(409);
    for (const x of [b, s, { status: 'deleted' }]) {
      expect(check({ role: 'sitter', accounts: { owner: x }, proofOk: true }).status).toBe(403);
      expect(check({ role: 'sitter', accounts: { sitter: x }, proofOk: true }).status).toBe(403);
      expect(check({ role: 'owner', accounts: { walker: x, owner: a }, proofOk: true }).status).toBe(403);
    }
    // sans preuve : le 409 d'une adresse déjà prise (avec le code « autre rôle » seulement si le rôle demandé est libre)
    for (const x of [b, s]) {
      expect(check({ role: 'sitter', accounts: { owner: x }, proofOk: false })).toEqual({ status: 409, body: { error: 'User with this email already exists.', code: 'ACCOUNT_EXISTS_OTHER_ROLE' } });
      expect(check({ role: 'sitter', accounts: { sitter: x }, proofOk: false })).toEqual({ status: 409, body: { error: 'User with this email already exists.' } });
      expect(check({ role: 'sitter', accounts: { sitter: x }, proofOk: 'oui' }).status).toBe(409);
    }
    expect(check({ role: 'sitter', accounts: { owner: s }, proofOk: true }).body.error).toMatch(/suspended/);
    expect(check({ role: 'sitter', accounts: { owner: b }, proofOk: true }).body.error).toBe('Account banned.');
    expect(check()).toBeNull();
  });

  test('normalizeEmail et echoUser', () => {
    const { normalizeEmail, echoUser } = require('../src/utils/signupSibling2912');
    expect(normalizeEmail('  LEA@Example.Test \n')).toBe('lea@example.test');
    for (const bad of [undefined, null, 12, ['a@b.c'], { $ne: null }, '   ']) expect(normalizeEmail(bad)).toBe('');
    expect(echoUser(' LEA@Example.Test', { name: 'Léa', mobile: '+336', address: 'x' })).toEqual({ email: 'lea@example.test', name: 'Léa', verified: false });
    expect(echoUser('a@b.c', null)).toEqual({ email: 'a@b.c', name: '', verified: false });
    expect(echoUser('a@b.c', { name: 'x'.repeat(500) }).name).toHaveLength(120);
  });
});
