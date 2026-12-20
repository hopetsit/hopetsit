// 661 (Daniel, 09/12/2026) — « Vus récemment » : retirer un profil, tout effacer, annuler.
// VRAIE application, base Mongo en mémoire, vrais jetons. Règles vérifiées :
//  - un profil retiré disparaît du GET et ne revient que s'il est consulté à nouveau (POST) ou par « Annuler » ;
//  - « Mes préférés », candidatures et conversations ne sont jamais touchés ;
//  - « Tout effacer » exige ?all=1 ; « Annuler » remet chaque profil à SA place (pas en tête) ;
//  - un propriétaire ne peut ni retirer ni restaurer chez un autre ; l'app 660 (POST/GET) marche comme avant.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'v');

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(180000);

let mongo; let app; let db;
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => ({ Authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });
const PARIS = { lat: 48.8566, lng: 2.3522 };
const BASE = '/api/v1/users/me/viewed-providers';

const O1 = oid(); const O2 = oid();
const S1 = oid(); const S2 = oid(); const S3 = oid(); const W1 = oid();
const P1 = oid(); const A1 = oid(); const C1 = oid();

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db;
  for (const c of ['sitters', 'walkers', 'owners']) await db.collection(c).createIndex({ location: '2dsphere' });
  const person = (id, name, email, dx, extra = {}) => ({
    _id: id, name, firstName: name.split(' ')[0], email, password: 'x'.repeat(20), status: 'active', isStaff: false,
    createdAt: new Date(), updatedAt: new Date(),
    location: { type: 'Point', coordinates: [PARIS.lng + dx, PARIS.lat + dx], city: 'Paris' }, ...extra,
  });
  const rates = { hourlyRate: 10, dailyRate: 40, currency: 'EUR', service: ['house_sitting', 'dog_walking'] };
  await db.collection('owners').insertMany([
    person(O1, 'Olga Viewed', 'olga661@example.test', 0.01, { favoriteProviders: [{ providerId: S1, providerRole: 'sitter', addedAt: new Date() }] }),
    person(O2, 'Oscar Other', 'oscar661@example.test', 0.02),
  ]);
  await db.collection('sitters').insertMany([
    person(S1, 'Sara Un', 'sara661@example.test', 0.03, rates),
    person(S2, 'Sam Deux', 'sam661@example.test', 0.04, rates),
    person(S3, 'Sia Trois', 'sia661@example.test', 0.05, rates),
  ]);
  await db.collection('walkers').insertOne(person(W1, 'Willy Walk', 'willy661@example.test', 0.06, rates));
  await db.collection('posts').insertOne({
    _id: P1, ownerId: O1, postType: 'request', body: 'Garde', status: 'open', serviceTypes: ['house_sitting'], serviceLocation: 'at_owner',
    startDate: new Date(Date.now() + 5 * 86400000), endDate: new Date(Date.now() + 6 * 86400000), createdAt: new Date(),
    location: { lat: PARIS.lat, lng: PARIS.lng, city: 'Paris' },
  });
  await db.collection('applications').insertOne({
    _id: A1, postId: P1, ownerId: O1, sitterId: S1, walkerId: null, status: 'pending', archivedAt: null, description: '', postBody: '',
    serviceType: 'house_sitting', pricing: { totalPrice: 40, currency: 'EUR' }, createdAt: new Date(),
  });
  await db.collection('conversations').insertOne({
    _id: C1, ownerId: O1, sitterId: S1, walkerId: null, friendChat: false, lastMessage: 'Bonjour', lastMessageAt: new Date(),
    participants: [{ userId: O1, userModel: 'Owner', unreadCount: 0 }, { userId: S1, userModel: 'Sitter', unreadCount: 0 }],
    createdAt: new Date(), updatedAt: new Date(),
  });
  app = require('../src/app');
}, 180000);

afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

const asO1 = () => tok(O1, 'owner');
const view = async (role, id, h = asO1(), extra = {}) => request(app).post(BASE).set(h).send({ providerRole: role, providerId: String(id), ...extra }).expect(204);
const list = async (h = asO1()) => (await request(app).get(BASE).set(h).expect(200)).body.viewed.map((v) => `${v.providerRole}:${v.providerId}`);
const pause = () => new Promise((r) => setTimeout(r, 15));

describe('661 — « Vus récemment » : retirer, tout effacer, annuler', () => {
  test('retirer UN profil : il disparaît, le reste garde son ordre ; préférés, candidature, conversation intacts', async () => {
    await view('sitter', S1, asO1(), { applicationId: String(A1) }); await pause();
    await view('sitter', S2); await pause();
    await view('walker', W1); await pause();
    await view('sitter', S3);
    expect(await list()).toEqual([`sitter:${S3}`, `walker:${W1}`, `sitter:${S2}`, `sitter:${S1}`]);

    const r = await request(app).delete(`${BASE}/${S1}?providerRole=sitter`).set(asO1()).expect(200);
    expect(r.body.removed).toEqual([expect.objectContaining({ providerId: String(S1), providerRole: 'sitter', applicationId: String(A1) })]);
    expect(await list()).toEqual([`sitter:${S3}`, `walker:${W1}`, `sitter:${S2}`]);

    const o1 = await db.collection('owners').findOne({ _id: O1 });
    expect(o1.favoriteProviders.map((f) => String(f.providerId))).toEqual([String(S1)]);
    expect(await db.collection('applications').countDocuments({ _id: A1, status: 'pending' })).toBe(1);
    expect(await db.collection('conversations').countDocuments({ _id: C1 })).toBe(1);
    const fav = await request(app).get('/api/v1/users/me/favorites').set(asO1()).expect(200);
    expect(fav.body.favorites.map((f) => f.providerId)).toEqual([String(S1)]);
  });

  test('« Annuler » remet le profil à SA place (pas en tête), avec sa candidature', async () => {
    const r = await request(app).delete(`${BASE}/${S2}`).set(asO1()).expect(200); // sans providerRole : accepté
    expect(r.body.removed.map((x) => x.providerId)).toEqual([String(S2)]);
    expect(await list()).toEqual([`sitter:${S3}`, `walker:${W1}`]);
    const back = await request(app).post(`${BASE}/restore`).set(asO1()).send({ entries: r.body.removed }).expect(200);
    expect(back.body.restored).toBe(1);
    expect(await list()).toEqual([`sitter:${S3}`, `walker:${W1}`, `sitter:${S2}`]);
  });

  test('un profil retiré revient SEULEMENT s\'il est consulté à nouveau (et alors en tête)', async () => {
    expect(await list()).not.toContain(`sitter:${S1}`);
    await view('sitter', S1);
    expect((await list())[0]).toBe(`sitter:${S1}`);
  });

  test('« Tout effacer » exige ?all=1, vide la liste, et « Annuler » rend tout dans le même ordre', async () => {
    const before = await list();
    await request(app).delete(BASE).set(asO1()).expect(400);
    expect(await list()).toEqual(before);
    const r = await request(app).delete(`${BASE}?all=1`).set(asO1()).expect(200);
    expect(r.body.removed.length).toBe(before.length);
    expect(await list()).toEqual([]);
    const o1 = await db.collection('owners').findOne({ _id: O1 });
    expect(o1.favoriteProviders.length).toBe(1); // préférés intacts
    const back = await request(app).post(`${BASE}/restore`).set(asO1()).send({ entries: r.body.removed }).expect(200);
    expect(back.body.restored).toBe(before.length);
    expect(await list()).toEqual(before);
  });

  test('« Annuler » après une nouvelle consultation : pas de doublon, la consultation récente gagne', async () => {
    const r = await request(app).delete(`${BASE}/${S3}?providerRole=sitter`).set(asO1()).expect(200);
    await view('sitter', S3);
    const back = await request(app).post(`${BASE}/restore`).set(asO1()).send({ entries: r.body.removed }).expect(200);
    expect(back.body.restored).toBe(0);
    const l = await list();
    expect(l.filter((k) => k === `sitter:${S3}`).length).toBe(1);
    expect(l[0]).toBe(`sitter:${S3}`);
  });

  test('cloisonnement : O1 ne retire ni ne restaure rien chez O2 ; entrées piégées ignorées', async () => {
    await view('sitter', S2, tok(O2, 'owner'));
    await request(app).delete(`${BASE}/${S2}?ownerId=${O2}`).set(asO1()).send({ ownerId: String(O2) }).expect(200);
    expect(await list(tok(O2, 'owner'))).toEqual([`sitter:${S2}`]);
    // restaurer chez O1 une candidature qui n'est pas la sienne / un prestataire inexistant / une date future
    const fake = oid();
    const r = await request(app).post(`${BASE}/restore`).set(tok(O2, 'owner')).send({
      entries: [
        { providerId: String(S1), providerRole: 'sitter', applicationId: String(A1), viewedAt: new Date(Date.now() + 9e9).toISOString() },
        { providerId: String(fake), providerRole: 'sitter' },
        { providerId: { $ne: null }, providerRole: 'sitter' },
        { providerId: String(S1), providerRole: 'admin' },
      ],
    }).expect(200);
    expect(r.body.restored).toBe(1);
    const o2 = await db.collection('owners').findOne({ _id: O2 });
    const s1 = o2.viewedProviders655.find((v) => v.providerId === String(S1));
    expect(s1.applicationId).toBeNull(); // A1 appartient à O1
    expect(new Date(s1.viewedAt).getTime()).toBeLessThanOrEqual(Date.now());
  });

  test('requêtes mal formées → 400 ; sans jeton → 401 ; prestataire sans profil propriétaire → 204', async () => {
    await request(app).delete(`${BASE}/pas-un-id`).set(asO1()).expect(400);
    await request(app).delete(`${BASE}/${S1}?providerRole=admin`).set(asO1()).expect(400);
    await request(app).post(`${BASE}/restore`).set(asO1()).send({ entries: 'x' }).expect(400);
    const noTok = await request(app).delete(`${BASE}/${S1}`);
    expect(noTok.status).toBe(401);
    await request(app).delete(`${BASE}/${S1}`).set(tok(S3, 'sitter')).expect(204);
  });

  test('app 660 inchangée : POST 204 + GET { viewed } au même format', async () => {
    await view('walker', W1);
    const g = await request(app).get(BASE).set(asO1()).expect(200);
    expect(Object.keys(g.body)).toEqual(['viewed']);
    expect(Object.keys(g.body.viewed[0]).sort()).toEqual(['candidacies', 'provider', 'providerId', 'providerRole', 'viewedAt']);
  });
});

test('671 — demande payée : plus aucun autre candidat « A postulé » tant que le balayage n’est pas passé', async () => {
  const P = oid(); const B = oid(); const CHOSEN = oid(); const OTHER = oid();
  await db.collection('posts').insertOne({ _id: P, ownerId: O2, postType: 'request', body: 'Garde', status: 'open', serviceTypes: ['house_sitting'], createdAt: new Date(), startDate: new Date(Date.now() + 5 * 86400000), endDate: new Date(Date.now() + 6 * 86400000), location: { lat: PARIS.lat, lng: PARIS.lng, city: 'Paris' } });
  await db.collection('bookings').insertOne({ _id: B, ownerId: O2, sitterId: S1, status: 'agreed', paymentStatus: 'pending', createdAt: new Date() });
  const base = { postId: P, ownerId: O2, walkerId: null, archivedAt: null, createdAt: new Date(), updatedAt: new Date() };
  await db.collection('applications').insertMany([
    { ...base, _id: CHOSEN, sitterId: S1, status: 'accepted', bookingId: B }, { ...base, _id: OTHER, sitterId: S2, status: 'pending' },
  ]);
  for (const id of [S1, S2]) await request(app).post(BASE).set(tok(O2, 'owner')).send({ providerId: String(id), providerRole: 'sitter' });
  const open = async () => {
    const r = await request(app).get(BASE).set(tok(O2, 'owner'));
    return r.body.viewed.flatMap((v) => v.candidacies.map((c) => c.applicationId));
  };
  expect(await open()).toContain(String(OTHER)); // pas encore payé : on peut toujours changer d'avis
  await db.collection('bookings').updateOne({ _id: B }, { $set: { paymentStatus: 'paid', paidAt: new Date() } });
  expect(await open()).toEqual([]);
});
