// 655e (06/12/2026, BOB — contrôle de production du 655d). VRAIE application, base Mongo en mémoire, vrais jetons.
// Défaut 1 : côté propriétaire, `applications[].sitter.name` sortait complet (« Test Sitter », firstName seul, pas de
// lastName) sans rien de payé. Règle : « Prénom X. » dans les deux sens tant qu'aucune réservation n'est PAYÉE entre
// les deux personnes (staff excepté), y compris sous le seuil CONTACTS_FREE_UNTIL_USERS. Recherche du nom de
// famille en TEXTE BRUT dans le JSON complet de chaque route.
// Défaut 2 : `meetingPointHidden655` vrai seulement si un point de rendez-vous existe et est masqué.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'm');
process.env.CONTACTS_FREE_UNTIL_USERS = '100000'; // sous le seuil : avant, nom complet pour tout le monde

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
const future = (d) => new Date(Date.now() + d * 86400000);
const PARIS = { lat: 48.8566, lng: 2.3522 };

const O = oid(); const S = oid(); const SP = oid(); const ST = oid();
const P = oid(); const PH = oid(); const PP = oid(); const A = oid(); const AP = oid(); const B = oid(); const BP = oid();
const C = oid(); const CP = oid();
// Le nom de famille n'existe QUE dans `name` (firstName seul) — le cas de production.
const OWNER_LAST = 'Zarkovski'; const SITTER_LAST = 'Kowalczyk'; const PAID_LAST = 'Bernardini';

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db;
  for (const c of ['sitters', 'walkers', 'owners']) await db.collection(c).createIndex({ location: '2dsphere' });
  const person = (id, name, firstName, email, dx, extra = {}) => ({
    _id: id, name, firstName, email, password: 'x'.repeat(20), status: 'active', isStaff: false, createdAt: new Date(), updatedAt: new Date(),
    location: { type: 'Point', coordinates: [PARIS.lng + dx, PARIS.lat + dx], city: 'Paris' }, ...extra,
  });
  const rates = { hourlyRate: 10, dailyRate: 40, currency: 'EUR', service: ['house_sitting', 'dog_walking'] };
  await db.collection('owners').insertOne(person(O, `Olivia ${OWNER_LAST}`, 'Olivia', 'olivia655e@example.test', 0.01, {
    favoriteProviders: [{ providerId: S, providerRole: 'sitter', addedAt: new Date() }],
  }));
  await db.collection('sitters').insertMany([
    person(S, `Testo ${SITTER_LAST}`, 'Testo', 'testo655e@example.test', 0.02, rates),
    person(SP, `Paula ${PAID_LAST}`, 'Paula', 'paula655e@example.test', 0.03, rates),
    person(ST, 'Stella Staffordson', 'Stella', 'stella655e@example.test', 0.04, { ...rates, isStaff: true }),
  ]);
  const post = (id, extra) => ({
    _id: id, ownerId: O, postType: 'request', body: 'Garde', status: 'open', serviceTypes: ['house_sitting'], serviceLocation: 'at_owner',
    meetingPoint: '', startDate: future(5), endDate: future(6), createdAt: new Date(), location: { lat: PARIS.lat, lng: PARIS.lng, city: 'Paris' }, ...extra,
  });
  await db.collection('posts').insertMany([
    post(P), // garde à domicile : AUCUN point de rendez-vous
    post(PH, { serviceTypes: ['dog_walking'], serviceLocation: 'meeting_point', meetingPoint: 'Square du Temple, entrée nord' }),
    post(PP),
  ]);
  const app655 = (id, postId, sitterId, bookingId) => ({
    _id: id, postId, ownerId: O, sitterId, walkerId: null, status: 'accepted', bookingId, archivedAt: null, description: '', postBody: '',
    serviceType: 'house_sitting', pricing: { totalPrice: 40, currency: 'EUR' }, createdAt: new Date(),
  });
  await db.collection('applications').insertMany([app655(A, P, S, B), app655(AP, PP, SP, BP)]);
  const booking = (id, sitterId, extra) => ({
    _id: id, ownerId: O, sitterId, walkerId: null, status: 'agreed', paymentStatus: 'pending', serviceType: 'house_sitting',
    startDate: future(5), endDate: future(6), pricing: { totalPrice: 40, currency: 'EUR' }, createdAt: new Date(), updatedAt: new Date(), ...extra,
  });
  await db.collection('bookings').insertMany([booking(B, S), booking(BP, SP, { status: 'paid', paymentStatus: 'paid', paidAt: new Date() })]);
  const conv = (id, sitterId, bookingId) => ({
    _id: id, ownerId: O, sitterId, walkerId: null, bookingId, friendChat: false, lastMessage: 'Bonjour', lastMessageAt: new Date(),
    participants: [{ userId: O, userModel: 'Owner', unreadCount: 0 }, { userId: sitterId, userModel: 'Sitter', unreadCount: 0 }],
    createdAt: new Date(), updatedAt: new Date(),
  });
  await db.collection('conversations').insertMany([conv(C, S, B), conv(CP, SP, BP)]);
  app = require('../src/app');
}, 180000);

afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

const asO = () => tok(O, 'owner');
const asS = () => tok(S, 'sitter');
const asSP = () => tok(SP, 'sitter');

describe('défaut 1 — « Prénom X. » dans les deux sens, rien de payé (sous le seuil compris)', () => {
  test.each([
    ['/applications'], ['/applications/my'], ['/bookings'], ['/conversations/list'], ['/users/me/favorites?detail=1'],
  ])('propriétaire, GET %s : jamais le nom de famille du gardien non payé', async (path) => {
    const r = await request(app).get(`/api/v1${path}`).set(asO());
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.body)).not.toContain(SITTER_LAST);
  });
  test('propriétaire, carte du candidat : « Testo K. »', async () => {
    const r = await request(app).get('/api/v1/applications/my').set(asO());
    const a = (r.body.applications || []).find((x) => String(x.id) === String(A));
    expect(a).toBeTruthy();
    expect(a.sitter.name).toBe('Testo K.');
  });
  test('propriétaire, vus récemment : « Testo K. »', async () => {
    const w = await request(app).post('/api/v1/users/me/viewed-providers').set(asO()).send({ providerRole: 'sitter', providerId: String(S) });
    expect([204, 200]).toContain(w.status);
    const r = await request(app).get('/api/v1/users/me/viewed-providers').set(asO());
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.body)).not.toContain(SITTER_LAST);
  });
  test.each([
    ['/applications/my'], ['/bookings'], ['/conversations/list'], [`/posts/by-id/${P}`],
  ])('gardien non payé, GET %s : jamais le nom de famille du propriétaire', async (path) => {
    const r = await request(app).get(`/api/v1${path}`).set(asS());
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.body)).not.toContain(OWNER_LAST);
  });
  test('réservation payée : noms complets des deux côtés', async () => {
    const ro = await request(app).get('/api/v1/bookings').set(asO());
    expect(JSON.stringify(ro.body)).toContain(PAID_LAST);
    const rs = await request(app).get('/api/v1/bookings').set(asSP());
    expect(JSON.stringify(rs.body)).toContain(OWNER_LAST);
  });
  test('staff : nom complet', async () => {
    const r = await request(app).get(`/api/v1/posts/by-id/${P}`).set(tok(ST, 'sitter'));
    expect(r.status).toBe(200);
    // la carte propriétaire d'une demande reste en liste blanche pour tout tiers (point 5) : on vérifie les réservations
    const names = require('../src/services/bookingNames655');
    const body = { booking: { owner: { id: String(O), name: `Olivia ${OWNER_LAST}`, firstName: 'Olivia' } } };
    await names.maskBody655(body, String(ST), undefined, 'sitter');
    expect(body.booking.owner.name).toBe(`Olivia ${OWNER_LAST}`);
  });
  test('noms « à plat » (sitterName / providerName / ownerName) : masqués, sauf le sien', async () => {
    const names = require('../src/services/bookingNames655');
    const body = { item: { ownerId: String(O), sitterId: String(S), ownerName: `Olivia ${OWNER_LAST}`, sitterName: `Testo ${SITTER_LAST}`, providerName: `Testo ${SITTER_LAST}` } };
    await names.maskBody655(body, String(O), undefined, 'owner');
    expect(body.item.ownerName).toBe(`Olivia ${OWNER_LAST}`);
    expect(body.item.sitterName).toBe('Testo K.');
    expect(body.item.providerName).toBe('Testo K.');
  });
  test('publicNameFields : prénom seul + `name` complet → initiale', () => {
    const { publicNameFields } = require('../src/utils/publicName2809');
    expect(publicNameFields({ name: 'Test Sitter', firstName: 'Test', lastName: '' }).name).toBe('Test S.');
    expect(publicNameFields({ name: 'Camille', firstName: 'Camille' }).name).toBe('Camille');
  });
});

describe('défaut 2 — meetingPointHidden655', () => {
  test('garde à domicile (aucun point) : false', async () => {
    const r = await request(app).get(`/api/v1/posts/by-id/${P}`).set(asS());
    expect(r.status).toBe(200);
    expect(r.body.post.meetingPoint).toBe('');
    expect(r.body.post.meetingPointHidden655).toBe(false);
  });
  test('point de rendez-vous réel, lecteur non autorisé : vide + true', async () => {
    const r = await request(app).get(`/api/v1/posts/by-id/${PH}`).set(asS());
    expect(r.body.post.meetingPoint).toBe('');
    expect(r.body.post.meetingPointHidden655).toBe(true);
  });
  test('nearby : false sans point, true avec', async () => {
    const r = await request(app).get('/api/v1/posts/requests/nearby').query({ lat: PARIS.lat, lng: PARIS.lng, radiusInMeters: 20000 }).set(tok(ST, 'sitter'));
    expect(r.status).toBe(200);
    const get = (id) => (r.body.posts || []).find((x) => String(x.id) === String(id));
    if (get(P)) expect(get(P).meetingPointHidden655).toBe(false);
    if (get(PH)) expect(get(PH).meetingPointHidden655).toBe(true);
  });
});
