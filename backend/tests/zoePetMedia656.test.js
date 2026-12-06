// 06/12/2026 (ZOE) — galerie de l'animal : suppression d'un média (PUT /pets/:id/media, action delete).
// VRAIE application, base Mongo en mémoire, Cloudinary simulé (destroy espionné).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'q');

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const cloudinary = require('cloudinary').v2;
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(180000);
let mongo; let app; let destroy;
const O = new mongoose.Types.ObjectId(); const O2 = new mongoose.Types.ObjectId();
const P = new mongoose.Types.ObjectId(); const P2 = new mongoose.Types.ObjectId();
const tok = (id) => ({ Authorization: `Bearer ${jwt.sign({ id: String(id), role: 'owner' }, process.env.JWT_SECRET)}` });
const del = (pet, body, who = O) => request(app).put(`/api/v1/pets/${pet}/media`).set(tok(who)).send({ action: 'delete', ...body });
const raw = (id) => mongoose.connection.db.collection('pets').findOne({ _id: id });
const ph = (n, id = `petsinsta/pets/x/p${n}`) => ({ url: `https://img.test/p${n}.jpg`, publicId: id, uploadedAt: new Date() });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  const db = mongoose.connection.db;
  const owner = (id, n) => ({ _id: id, name: n, email: `${id}@zoe.test`, password: 'x'.repeat(20), status: 'active', verified: true, createdAt: new Date(), updatedAt: new Date() });
  await db.collection('owners').insertMany([owner(O, 'Camille'), owner(O2, 'Autre')]);
});
beforeEach(async () => {
  destroy = jest.spyOn(cloudinary.uploader, 'destroy').mockImplementation(async () => ({ result: 'ok' }));
  const db = mongoose.connection.db;
  await db.collection('pets').deleteMany({});
  await db.collection('pets').insertMany([
    { _id: P, ownerId: O, petName: 'Rex', category: 'dog', avatar: { url: 'https://img.test/a.jpg', publicId: 'av1' },
      photos: [ph(1), ph(2), { url: 'https://img.test/vieille.jpg', publicId: '', uploadedAt: new Date() }],
      videos: [{ url: 'https://img.test/v1.mp4', publicId: 'vid1', uploadedAt: new Date() }], createdAt: new Date(), updatedAt: new Date() },
    { _id: P2, ownerId: O2, petName: 'Mia', category: 'cat', photos: [ph(9, 'autre/p9')], videos: [], createdAt: new Date(), updatedAt: new Date() },
  ]);
});
afterEach(() => destroy.mockRestore());
afterAll(async () => { await mongoose.disconnect(); await mongo.stop(); });

test('photo supprimée par son identifiant : retirée de la fiche et du service d\'images', async () => {
  const r = await del(P, { mediaType: 'photo', publicId: 'petsinsta/pets/x/p1' });
  expect(r.status).toBe(200);
  expect(r.body.deletedCount).toBe(1);
  expect((await raw(P)).photos.map((p) => p.publicId)).toEqual(['petsinsta/pets/x/p2', '']);
  expect(destroy).toHaveBeenCalledWith('petsinsta/pets/x/p1', {});
});

test('le service d\'images échoue : la photo quitte QUAND MÊME la fiche (avant : « supprimé » affiché, photo restée)', async () => {
  destroy.mockImplementation(async () => { throw new Error('Cloudinary indisponible'); });
  const r = await del(P, { mediaType: 'photo', publicId: 'petsinsta/pets/x/p2' });
  expect(r.status).toBe(200);
  expect(r.body.deletedCount).toBe(1);
  expect((await raw(P)).photos.map((p) => p.publicId)).toEqual(['petsinsta/pets/x/p1', '']);
});

test('ancienne photo sans identifiant : supprimée par son adresse, une seule entrée, rien demandé au service d\'images', async () => {
  const r = await del(P, { mediaType: 'photo', url: 'https://img.test/vieille.jpg' });
  expect(r.status).toBe(200);
  expect(r.body.deletedCount).toBe(1);
  expect((await raw(P)).photos).toHaveLength(2);
  expect(destroy).not.toHaveBeenCalled();
});

test('l\'app 656 envoie identifiant ET adresse : l\'identifiant fait foi', async () => {
  const r = await del(P, { mediaType: 'photo', publicId: 'petsinsta/pets/x/p1', url: 'https://img.test/p1.jpg' });
  expect(r.body.deletedCount).toBe(1);
  expect((await raw(P)).photos).toHaveLength(2);
});

test('identifiant inconnu de CET animal : rien ne bouge et le fichier d\'un autre n\'est pas détruit', async () => {
  const r = await del(P, { mediaType: 'photo', publicId: 'autre/p9' });
  expect(r.status).toBe(200);
  expect(r.body.deletedCount).toBe(0);
  expect(r.body.message).toBe('Media not found.');
  expect((await raw(P)).photos).toHaveLength(3);
  expect((await raw(P2)).photos).toHaveLength(1);
  expect(destroy).not.toHaveBeenCalled();
});

test('l\'animal d\'un autre propriétaire : refus', async () => {
  const r = await del(P2, { mediaType: 'photo', publicId: 'autre/p9' });
  expect(r.status).toBe(404);
  expect((await raw(P2)).photos).toHaveLength(1);
});

test('vidéo : retirée, et détruite comme une vidéo', async () => {
  const r = await del(P, { mediaType: 'video', publicId: 'vid1' });
  expect(r.body.deletedCount).toBe(1);
  expect((await raw(P)).videos).toHaveLength(0);
  expect(destroy).toHaveBeenCalledWith('vid1', { resource_type: 'video' });
});

test('avatar : vidé seulement si l\'identifiant est bien le sien', async () => {
  expect((await del(P, { mediaType: 'avatar', publicId: 'pas-le-bon' })).body.deletedCount).toBe(0);
  expect((await raw(P)).avatar.publicId).toBe('av1');
  expect((await del(P, { mediaType: 'avatar', publicId: 'av1' })).body.deletedCount).toBe(1);
  expect((await raw(P)).avatar.url).toBe('');
});

test('apps 654/655 : « supprimer l\'avatar » sans identifiant retire bien l\'avatar en place', async () => {
  const r = await del(P, { mediaType: 'avatar' });
  expect(r.status).toBe(200);
  expect(r.body.deletedCount).toBe(1);
  expect((await raw(P)).avatar.url).toBe('');
  expect(destroy).toHaveBeenCalledWith('av1', {});
});

test('photo sans identifiant ni adresse : rien ne bouge', async () => {
  const r = await del(P, { mediaType: 'photo' });
  expect(r.body.deletedCount).toBe(0);
  expect((await raw(P)).photos).toHaveLength(3);
});
