// 28/12/2026 (BOB, ordre de Daniel « fini tout, l'app doit être nickel ») — deux « portes encore ouvertes » relevées par
// ZOE sur une publication masquée, CONTRÔLÉES ICI ET LAISSÉES TELLES QUELLES, parce que rien n'en sort :
//   1. le signalement d'une publication masquée est accepté — mais la réponse ne porte RIEN de la publication, et elle
//      est la même que pour un identifiant qui n'existe pas. Le refuser dirait à un tiers « cette publication existe » ;
//   2. les signaux d'un AUTRE propriétaire (vue des candidats, « qu'est-ce qui te retient ? ») répondent 204 — mais
//      rien n'est écrit : seul le propriétaire de la demande laisse un repère.
// Ce fichier garde ces deux propriétés. Vraie application, vraies routes, Mongo en mémoire, zone fictive (−35 / −30).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/sockets/emitter', () => ({ emitToUser: jest.fn(), isUserOnline: () => false }));
jest.setTimeout(30000);

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let owner; let other; let sitter; let hidden; let Views; let Hesit; let seq = 0;
const BROWSER = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1';
const db = () => mongoose.connection.db;
const tok = (id, role) => `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
const post = (path, auth, body) => request(app).post(`/api/v1${path}`).set('Authorization', auth).set('User-Agent', BROWSER).send(body);
const SECRET = { body: 'Garde de Rex — texte SECRET-2812', price: 4589, petNames: ['Rex-Secret'] };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => {
  seq += 1;
  // Les VRAIES tables des repères (noms lus sur les modèles : une faute de nom rendrait « rien n'est écrit » toujours vrai).
  Views = require('../src/models/CandidatesView2610'); Hesit = require('../src/models/Hesitation2112');
  await Promise.all([db().collection('posts').deleteMany({}), db().collection('reports').deleteMany({}), Views.deleteMany({}), Hesit.deleteMany({})]);
  const mk = async (coll, name) => (await db().collection(coll).insertOne({ name, email: `${name.toLowerCase()}${seq}-portes2812@example.test`, status: 'active', verified: true })).insertedId;
  owner = await mk('owners', 'Camille'); other = await mk('owners', 'Autre'); sitter = await mk('sitters', 'Ines');
  hidden = (await db().collection('posts').insertOne({ ownerId: owner, postType: 'request', status: 'open', hidden: true, hiddenReason: 'moderation', ...SECRET,
    serviceTypes: ['pet_sitting'], startDate: new Date(Date.now() + 20 * 86400000), endDate: new Date(Date.now() + 22 * 86400000), location: { city: 'Zone test', lat: -35, lng: -30 }, createdAt: new Date(), updatedAt: new Date() })).insertedId;
});

describe('signalement d\'une publication masquée : accepté, mais rien de la publication ne sort', () => {
  test.each([['gardien tiers', () => tok(sitter, 'sitter')], ['autre propriétaire', () => tok(other, 'owner')]])('%s : réponse sans texte, sans prix, sans nom d\'animal', async (_, auth) => {
    const r = await post('/reports', auth(), { targetType: 'post', targetId: String(hidden), postId: String(hidden), reason: 'spam', details: 'vu avant le masquage' });
    expect(r.status).toBe(201);
    const all = JSON.stringify(r.body);
    for (const s of ['SECRET-2812', '4589', 'Rex-Secret', 'Zone test', 'moderation', 'hidden', String(owner)]) expect(all).not.toContain(s);
    expect(Object.keys(r.body).sort()).toEqual(['ok', 'report']);
  });
  test('même réponse, valeur pour valeur, pour un identifiant qui n\'existe pas : le signalement ne dit pas si une publication masquée existe', async () => {
    // On retire seulement ce qui change forcément d'un signalement à l'autre (son identifiant, sa date, la cible envoyée).
    const net = (b, cible) => JSON.parse(JSON.stringify({ status: b.status, body: b.body }, (k, v) => (['_id', 'id', 'createdAt', 'updatedAt'].includes(k) ? undefined : v)).split(cible).join('<cible>'));
    const ghost = String(new mongoose.Types.ObjectId());
    const a = await post('/reports', tok(sitter, 'sitter'), { targetType: 'post', targetId: String(hidden), postId: String(hidden), reason: 'spam' });
    const b = await post('/reports', tok(other, 'owner'), { targetType: 'post', targetId: ghost, postId: ghost, reason: 'spam' });
    expect(a.status).toBe(201);
    const na = net(a, String(hidden)); const nb = net(b, ghost);
    // Les deux signalements viennent de deux personnes différentes : leur propre identité est la seule différence admise.
    na.body.report.reporterId = nb.body.report.reporterId = '<moi>'; na.body.report.reporterRole = nb.body.report.reporterRole = '<mon rôle>';
    expect(na).toEqual(nb);
  });
});

describe('signaux d\'un autre propriétaire sur une demande masquée : 204, et RIEN n\'est écrit', () => {
  const counts = async () => ({ vues: await Views.countDocuments({}), hesitations: await Hesit.countDocuments({}) });
  test.each([['autre propriétaire', () => tok(other, 'owner')], ['gardien', () => tok(sitter, 'sitter')]])('%s : vue des candidats et « qu\'est-ce qui te retient ? » ne laissent aucun repère', async (_, auth) => {
    const v = await post('/owner-signals/candidates-view', auth(), { postId: String(hidden), source: 'direct' });
    const h = await post('/owner-signals/hesitation', auth(), { postId: String(hidden), reason: 'price' });
    expect(v.status).toBe(204); expect(h.status).toBe(204);
    expect(v.text || '').toBe(''); expect(h.text || '').toBe('');
    expect(await counts()).toEqual({ vues: 0, hesitations: 0 });
  });
  test('la question « qu\'est-ce qui te retient ? » (GET) répond pareil à un tiers pour une demande masquée et pour une demande inconnue', async () => {
    const get = (id) => request(app).get(`/api/v1/owner-signals/hesitation?postId=${id}`).set('Authorization', tok(other, 'owner')).set('User-Agent', BROWSER);
    const a = await get(String(hidden)); const b = await get(String(new mongoose.Types.ObjectId()));
    expect([a.status, a.body]).toEqual([200, { ask: false }]);
    expect([b.status, b.body]).toEqual([200, { ask: false }]);
  });
  test('le tiers ne peut pas distinguer une demande masquée d\'une demande qui n\'existe pas (même 204 vide)', async () => {
    const ghost = String(new mongoose.Types.ObjectId());
    for (const id of [String(hidden), ghost]) {
      const v = await post('/owner-signals/candidates-view', tok(other, 'owner'), { postId: id }); // eslint-disable-line no-await-in-loop
      const h = await post('/owner-signals/hesitation', tok(other, 'owner'), { postId: id, reason: 'trust' }); // eslint-disable-line no-await-in-loop
      expect([v.status, v.text || '', h.status, h.text || '']).toEqual([204, '', 204, '']);
    }
    expect(await counts()).toEqual({ vues: 0, hesitations: 0 });
  });
  test('témoin : le propriétaire de la demande, lui, laisse bien un repère (la route marche)', async () => {
    const v = await post('/owner-signals/candidates-view', tok(owner, 'owner'), { postId: String(hidden), source: 'direct' });
    expect(v.status).toBe(204);
    expect((await counts()).vues).toBe(1);
    expect((await Views.findOne({}).lean()).ownerId).toBe(String(owner));
  });
});
