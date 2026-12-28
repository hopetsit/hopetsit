// 28/12/2026 (BOB, ordre de Daniel « fais le mieux ») — le jeton d'un compte EFFACÉ ne vaut plus rien.
// Vu par SAM le 27/12 en production (demande d'essai en pleine mer) : après DELETE /users/me, l'ancien jeton répondait
// encore 200 sur GET /posts/my. Vraie application, vraies routes, Mongo en mémoire, aucun réseau.
// tests/setup-env.js éteint la règle pour les anciennes suites : ici elle est rallumée avant chaque test.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/sockets/emitter', () => ({ emitToUser: jest.fn(), isUserOnline: () => false }));
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async () => ({ messageId: 'capté' })) };
});

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let seq = 0;
const COLL = { owner: 'owners', sitter: 'sitters', walker: 'walkers' };
const tok = (id, role) => `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
const mk = async (role, over = {}) => { seq += 1; return (await mongoose.connection.db.collection(COLL[role]).insertOne({ name: `Compte ${seq}`, email: `compte${seq}-gone2812@example.test`, status: 'active', verified: true, createdAt: new Date(), ...over })).insertedId; };
const get = (path, auth) => { const r = request(app).get(`/api/v1${path}`); return auth ? r.set('Authorization', auth) : r; };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
}, 120000);
afterAll(async () => { delete process.env.ACCOUNT_GONE_2812; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { delete process.env.ACCOUNT_GONE_2812; });

describe('compte effacé : son jeton est refusé', () => {
  test('le cas vu en production : DELETE /users/me, puis l\'ancien jeton sur GET /posts/my → 401 ACCOUNT_DELETED (avant : 200)', async () => {
    const id = await mk('owner'); const auth = tok(id, 'owner');
    expect((await get('/posts/my', auth)).status).toBe(200);
    const del = await request(app).delete('/api/v1/users/me').set('Authorization', auth);
    expect(del.status).toBe(200);
    expect(await mongoose.connection.db.collection('owners').countDocuments({ _id: id })).toBe(0);
    const r = await get('/posts/my', auth);
    expect(r.status).toBe(401);
    expect(r.body).toEqual({ error: 'This account no longer exists.', code: 'ACCOUNT_DELETED' }); // rien d'autre ne sort
  }, 30000);
  test.each(['owner', 'sitter', 'walker'])('%s effacé (par lui ou par l\'admin) : lecture ET écriture refusées', async (role) => {
    const id = await mk(role); const auth = tok(id, role);
    expect((await get('/users/me/profile', auth)).status).not.toBe(401);
    await mongoose.connection.db.collection(COLL[role]).deleteOne({ _id: id });
    for (const r of [await get('/users/me/profile', auth), await get('/bookings/my', auth), await request(app).post('/api/v1/posts').set('Authorization', auth).send({ body: 'x' }), await request(app).delete('/api/v1/users/me').set('Authorization', auth)]) {
      expect(r.status).toBe(401);
      expect(r.body.code).toBe('ACCOUNT_DELETED');
    }
  }, 30000);
  test('un profil effacé ne coupe pas l\'autre profil de la même personne (même identifiant après un changement de rôle)', async () => {
    const id = await mk('owner');
    await mongoose.connection.db.collection('sitters').insertOne({ _id: id, name: 'Même personne', email: 'meme-gone2812@example.test', status: 'active', verified: true });
    await mongoose.connection.db.collection('sitters').deleteOne({ _id: id });
    expect((await get('/users/me/profile', tok(id, 'sitter'))).body.code).toBe('ACCOUNT_DELETED');
    expect((await get('/posts/my', tok(id, 'owner'))).status).toBe(200);
  });
  test('identifiant qui n\'a jamais existé : refusé pareil', async () => {
    const r = await get('/posts/my', tok(new mongoose.Types.ObjectId(), 'owner'));
    expect(r.status).toBe(401);
    expect(r.body.code).toBe('ACCOUNT_DELETED');
  });
});

describe('ce qui ne change pas', () => {
  test('compte existant : tout passe comme avant', async () => {
    const id = await mk('owner');
    expect((await get('/posts/my', tok(id, 'owner'))).status).toBe(200);
  });
  test('compte suspendu ou banni : même refus et même message qu\'avant', async () => {
    const s = await mk('sitter', { status: 'suspended' }); const b = await mk('walker', { status: 'banned' });
    const rs = await get('/users/me/profile', tok(s, 'sitter')); const rb = await get('/users/me/profile', tok(b, 'walker'));
    expect(rs.status).toBe(401); expect(rs.body).toMatchObject({ error: 'Account suspended. Please contact support.', status: 'suspended' }); expect(rs.body.code).toBeUndefined();
    expect(rb.status).toBe(401); expect(rb.body).toMatchObject({ error: 'Account banned.', status: 'banned' });
  });
  test('sans jeton, jeton faux, jeton périmé : 401 comme avant, sans le code ACCOUNT_DELETED', async () => {
    const id = await mk('owner');
    const expired = `Bearer ${jwt.sign({ id: String(id), role: 'owner' }, process.env.JWT_SECRET, { expiresIn: -10 })}`;
    for (const auth of [null, 'Bearer pas-un-jeton', expired, `Bearer ${jwt.sign({ id: String(id), role: 'owner' }, 'autre_secret')}`]) {
      const r = await get('/posts/my', auth); // eslint-disable-line no-await-in-loop
      expect(r.status).toBe(401);
      expect(r.body.code).toBeUndefined();
    }
  });
  test('jeton de l\'admin : pas concerné (il n\'a pas de fiche propriétaire, gardien ou promeneur)', async () => {
    const r = await get('/admin/client-ip-2712', tok(new mongoose.Types.ObjectId(), 'admin'));
    expect(r.status).toBe(200);
  });
  test('routes publiques à jeton facultatif : un jeton de compte effacé ne les ferme pas', async () => {
    const r = await get('/sitters/nearby?lat=-35&lng=-30', tok(new mongoose.Types.ObjectId(), 'owner'));
    expect(r.status).not.toBe(401);
  });
});

describe('coupe-circuit', () => {
  test('ACCOUNT_GONE_2812=off : comportement d\'avant (le jeton d\'un compte effacé passe encore)', async () => {
    process.env.ACCOUNT_GONE_2812 = 'off';
    const r = await get('/posts/my', tok(new mongoose.Types.ObjectId(), 'owner'));
    expect(r.status).not.toBe(401);
  });
  test('la règle est allumée quand la variable est absente (production) ; setup-env.js l\'éteint seulement pour les anciennes suites', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, 'setup-env.js'), 'utf8');
    expect(src).toContain("if (process.env.ACCOUNT_GONE_2812 === undefined) process.env.ACCOUNT_GONE_2812 = 'off';");
    const auth = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'middleware', 'auth.js'), 'utf8');
    expect(auth).toContain("String(process.env.ACCOUNT_GONE_2812 || '').trim().toLowerCase() !== 'off'");
  });
});
