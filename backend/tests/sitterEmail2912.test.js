// 29/12/2026 (BOB, ordre écrit de Daniel : « Oui, corrige » ; trouvé par ZOE pendant le contrôle du même jour) —
// PRISE DE COMPTE PAR LE PROFIL GARDIEN. PUT /sitters/me/profile écrivait l'e-mail sans aucune preuve, en ne cherchant
// l'unicité que chez les propriétaires et les gardiens : un gardien quelconque prenait l'adresse d'un compte qui
// n'avait qu'un profil PROMENEUR, puis « changeait de profil » et recevait la session du promeneur de la victime.
// Désormais cette route ne change plus l'e-mail : le changement passe par /users/me/email-change (mot de passe, puis
// code envoyé à la nouvelle adresse). Vraie application, vraie base en mémoire, aucun réseau.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
delete process.env.SITTER_EMAIL_2912;
delete process.env.ACCOUNT_GONE_2812;

jest.mock('../src/config/firebaseAdmin', () => ({ auth: () => ({ verifyIdToken: async () => { throw new Error('x'); } }), messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => ({ ...jest.requireActual('../src/services/emailService'), sendEmail: jest.fn(async () => ({ ok: true })), sendVerificationEmail: jest.fn(async () => ({ ok: true })) }));
jest.setTimeout(60000);

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let M; let n = 0; let IP = '198.51.100.1';
const tok = (id, role) => `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
const idOf = (t) => { const d = t ? jwt.decode(t) : null; return d ? `${d.role}:${d.id}` : null; };
const mail = (tag) => { n += 1; return `${tag}-${Date.now()}-${n}@example.test`; };
const mk = async (role, email, over = {}) => String((await M[role].create({ name: 'Compte', email, password: 'Mot-de-passe-1', status: 'active', verified: true, mobile: '0611223344', address: '12 rue de la Victime', ...over }))._id);
const put = (me, body) => request(app).put('/api/v1/sitters/me/profile').set('X-Forwarded-For', IP).set('Authorization', tok(me, 'sitter')).send(body);
const switchTo = (me, role) => request(app).post('/api/v1/users/switch-role').set('X-Forwarded-For', IP).set('Authorization', tok(me, 'sitter')).send({ targetRole: role });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  M = { owner: require('../src/models/Owner'), sitter: require('../src/models/Sitter'), walker: require('../src/models/Walker') };
}, 120000);
afterAll(async () => { delete process.env.SITTER_EMAIL_2912; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { n += 1; IP = `198.51.${100 + Math.floor(n / 250)}.${(n % 250) + 1}`; delete process.env.SITTER_EMAIL_2912; });

describe('le profil gardien ne change plus l\'e-mail', () => {
  test('la prise de compte de ZOE (victime : promeneur seul) : 409, mon adresse ne bouge pas, « changer de profil » ne mène plus chez la victime', async () => {
    const vEmail = mail('promeneur-victime'); const v = await mk('walker', vEmail);
    const moiEmail = mail('intrus'); const moi = await mk('sitter', moiEmail, { verified: false, mobile: '', address: '' });
    const r = await put(moi, { email: vEmail });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('EMAIL_CHANGE_NEEDS_CODE');
    expect((await M.sitter.findById(moi).lean()).email).toBe(moiEmail);
    const sw = await switchTo(moi, 'walker');
    expect(sw.status).toBe(200);
    expect(idOf(sw.body.token)).not.toBe(`walker:${v}`);
    expect(sw.body.user.email).toBe(moiEmail); // c'est MON profil promeneur qui est créé
    expect(await M.walker.countDocuments({ email: vEmail })).toBe(1);
    expect(JSON.stringify(sw.body)).not.toContain('12 rue de la Victime');
  });

  test.each(['owner', 'sitter', 'walker'])('vers l\'adresse d\'un compte « %s » : 409, rien ne change', async (role) => {
    const vEmail = mail('victime'); await mk(role, vEmail);
    const moiEmail = mail('intrus'); const moi = await mk('sitter', moiEmail);
    expect((await put(moi, { email: vEmail })).status).toBe(409);
    expect((await put(moi, { email: `  ${vEmail.toUpperCase()} ` })).status).toBe(409);
    expect((await M.sitter.findById(moi).lean()).email).toBe(moiEmail);
  });

  test('vers une adresse LIBRE aussi (avant : prise sans preuve, le profil restait « vérifié », et la vraie personne arrivait ensuite)', async () => {
    const libre = mail('future');
    const moiEmail = mail('intrus'); const moi = await mk('sitter', moiEmail);
    const r = await put(moi, { email: libre });
    expect(r.status).toBe(409);
    expect((await M.sitter.findById(moi).lean()).email).toBe(moiEmail);
    // la vraie personne s'inscrit ensuite : l'intrus n'a aucun lien avec elle
    const proof = require('../src/utils/emailProof1711').signEmailProof(libre);
    const vraie = await request(app).post('/api/v1/auth/signup').set('X-Forwarded-For', IP).set('X-App-Version', 'web').send({ role: 'owner', user: { name: 'Vraie Personne', email: libre, password: 'Vraie-2912!x', city: 'Paris', country: 'FR' }, emailProof: proof });
    expect(vraie.status).toBe(201);
    const sw = await switchTo(moi, 'owner');
    const ownerDoc = await M.owner.findOne({ email: libre }).lean();
    expect(idOf(sw.body && sw.body.token)).not.toBe(`owner:${String(ownerDoc._id)}`);
  });

  test('le refus ne laisse rien passer du reste de la demande (rien n\'est enregistré à moitié)', async () => {
    const moiEmail = mail('moi'); const moi = await mk('sitter', moiEmail, { bio: 'Ma bio d\'avant' });
    const r = await put(moi, { email: mail('autre'), bio: 'Une nouvelle bio qui ne doit pas passer' });
    expect(r.status).toBe(409);
    expect((await M.sitter.findById(moi).lean()).bio).toBe('Ma bio d\'avant');
  });
});

describe('ce que l\'app envoie vraiment continue de marcher', () => {
  test.each([['son adresse inchangée', (e) => e], ['son adresse en majuscules, avec des espaces', (e) => `  ${e.toUpperCase()} `], ['une adresse vide', () => ''], ['pas d\'adresse du tout', () => undefined]])('%s : 200, le reste du profil est enregistré', async (nom, f) => {
    const moiEmail = mail('moi'); const moi = await mk('sitter', moiEmail);
    const email = f(moiEmail);
    const r = await put(moi, { ...(email === undefined ? {} : { email }), bio: 'Je garde des chiens depuis dix ans.' });
    expect(r.status).toBe(200);
    const doc = await M.sitter.findById(moi).lean();
    expect(doc.email).toBe(moiEmail);
    expect(doc.bio).toBe('Je garde des chiens depuis dix ans.');
  });

  test('retour arrière SITTER_EMAIL_2912=off : l\'ancien comportement (ce n\'est PAS un mode sûr)', async () => {
    process.env.SITTER_EMAIL_2912 = 'off';
    const libre = mail('libre'); const moi = await mk('sitter', mail('moi'));
    expect((await put(moi, { email: libre })).status).toBe(200);
    expect((await M.sitter.findById(moi).lean()).email).toBe(libre);
  });
});
