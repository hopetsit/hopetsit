// 655e (06/12/2026, BOB — restes P3 de ZOE). VRAIE application, base Mongo en mémoire, vrais jetons.
//  1. Textes libres de la demande (body, notes) et de la candidature / réservation (description) : nettoyés pour
//     tout lecteur autre que l'auteur, le staff et l'autre partie d'une réservation payée ; POST_BODY_655=off.
//  2. /posts et /posts/requests : UNE lecture des animaux pour 5 comme pour 50 demandes.
//  4. `otherChosen655` sur les candidatures du prestataire.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'e');

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(240000);

let mongo; let app; let db;
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => ({ Authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });
const future = (d) => new Date(Date.now() + d * 86400000);
const PARIS = { lat: 48.8566, lng: 2.3522 };

const O = oid(); const W = oid(); const WP = oid(); const ST = oid(); const W1 = oid(); const W2 = oid();
const REX = oid(); const P = oid(); const PP = oid();
const A = oid(); const AP = oid(); const BA = oid(); const BAP = oid(); const BD = oid();
const Q1 = oid(); const Q2 = oid(); const Q3 = oid();

const BODY = 'Promenade de Rex. Appelez-moi au 06 12 34 56 78 ou olga.rex@mail.fr, insta @olga_rex, digicode 4589, 12 rue Lepic';
const NOTES = 'Clé chez Mme Durand, www.monsite.fr';
const DESC = 'Bonjour, je suis dispo ! Mon WhatsApp : 07 11 22 33 44, wally@mail.fr';
const OWNER_DESC = 'Réservation directe, mon fixe 01 43 00 00 00';
const SECRET = /06 12 34|olga\.rex@|olga_rex|4589|Lepic|Durand|monsite|07 11 22|wally@mail|01 43 00/;

let findsOnPets = 0;
beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db;
  for (const c of ['sitters', 'walkers', 'owners']) await db.collection(c).createIndex({ location: '2dsphere' });
  const person = (id, name, email, dx, extra = {}) => ({ _id: id, name, email, password: 'x'.repeat(20), status: 'active', isStaff: false,
    createdAt: new Date(), location: { type: 'Point', coordinates: [PARIS.lng + dx, PARIS.lat + dx], city: 'Paris' }, ...extra });
  await db.collection('owners').insertOne(person(O, 'Olga Rex', 'olga655e@example.test', 0.01));
  const walker = (id, name, email, extra) => person(id, name, email, 0.02, { walkRates: [{ durationMinutes: 30, basePrice: 12, enabled: true }], currency: 'EUR', ...extra });
  await db.collection('walkers').insertMany([
    walker(W, 'Wally Walk', 'wally655e@example.test'),
    walker(WP, 'Paula Paid', 'paula655e@example.test'),
    walker(ST, 'Stan Staff', 'stan655e@example.test', { isStaff: true }),
    walker(W1, 'Una Chosen', 'una655e@example.test'),
    walker(W2, 'Deux Other', 'deux655e@example.test'),
  ]);
  await db.collection('pets').insertOne({ _id: REX, ownerId: O, petName: 'Rex', category: 'dog', breed: 'Labrador', age: 4, createdAt: new Date() });
  const post = (id, extra = {}) => ({
    _id: id, ownerId: O, postType: 'request', body: BODY, notes: NOTES, status: 'open', serviceTypes: ['dog_walking'],
    serviceLocation: 'pickup', petIds: [REX], startDate: future(4), endDate: future(4), createdAt: new Date(),
    location: { lat: PARIS.lat, lng: PARIS.lng, city: 'Paris' }, ...extra,
  });
  await db.collection('posts').insertMany([
    post(P),
    post(PP, { reservedBy: { bookingId: BAP, providerId: WP, providerRole: 'walker' } }),
    post(Q1, { body: 'q1' }), post(Q2, { body: 'q2' }), post(Q3, { body: 'q3' }),
  ]);
  const application = (id, postId, walkerId, extra = {}) => ({
    _id: id, postId, ownerId: O, sitterId: null, walkerId, status: 'pending', archivedAt: null, description: DESC, postBody: DESC,
    serviceType: 'dog_walking', petIds: [REX], pricing: { totalPrice: 12, currency: 'EUR' }, createdAt: new Date(), ...extra,
  });
  await db.collection('applications').insertMany([
    application(A, P, W, { status: 'accepted', bookingId: BA }),
    application(AP, PP, WP, { status: 'accepted', bookingId: BAP }),
    // otherChosen655 : W1 retenu sur Q1 (non payé), Q2 (payé), Q3 (choix annulé) ; W2 candidat partout.
    application(oid(), Q1, W1, { status: 'accepted', bookingId: oid() }),
    application(oid(), Q1, W2),
    application(oid(), Q2, W2),
    application(oid(), Q3, W2),
  ]);
  const q1Booking = (await db.collection('applications').findOne({ postId: Q1, walkerId: W1 })).bookingId;
  const Q2B = oid(); const Q3B = oid();
  await db.collection('applications').insertMany([
    application(oid(), Q2, W1, { status: 'accepted', bookingId: Q2B }),
    application(oid(), Q3, W1, { status: 'rejected', bookingId: Q3B }),
  ]);
  const booking = (id, walkerId, extra) => ({
    _id: id, ownerId: O, walkerId, sitterId: null, petIds: [REX], serviceType: 'dog_walking', description: DESC,
    date: future(4), startDate: future(4), createdAt: new Date(), ...extra,
  });
  await db.collection('bookings').insertMany([
    booking(BA, W, { status: 'agreed', paymentStatus: 'pending' }),
    booking(BAP, WP, { status: 'paid', paymentStatus: 'paid', paidAt: new Date() }),
    booking(BD, W, { status: 'pending', paymentStatus: 'pending', description: OWNER_DESC }), // réservation directe (propriétaire)
    booking(q1Booking, W1, { status: 'agreed', paymentStatus: 'pending', description: '' }),
    booking(Q2B, W1, { status: 'paid', paymentStatus: 'paid', paidAt: new Date(), description: '' }),
    booking(Q3B, W1, { status: 'cancelled', paymentStatus: 'cancelled', description: '' }),
  ]);
  mongoose.set('debug', (coll, method) => { if (coll === 'pets' && /^find/.test(method)) findsOnPets += 1; });
  app = require('../src/app');
}, 240000);

afterAll(async () => { mongoose.set('debug', false); delete process.env.POST_BODY_655; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

const byId = (who, role, id = P) => request(app).get(`/api/v1/posts/by-id/${id}`).set(tok(who, role));
const findPost = (b, id = P) => (b.posts || b.requests || []).find((x) => String(x.id) === String(id));

describe('1. texte de la demande', () => {
  test('propriétaire : intact', async () => {
    const r = await byId(O, 'owner');
    expect(r.status).toBe(200);
    expect(r.body.post.body).toBe(BODY);
    expect(r.body.post.notes).toBe(NOTES);
  });
  test('prestataire non payé : nettoyé (by-id)', async () => {
    const r = await byId(W, 'walker');
    expect(r.status).toBe(200);
    expect(r.body.post.body).toMatch(/Promenade de Rex/);
    expect(JSON.stringify(r.body.post)).not.toMatch(SECRET);
  });
  test('prestataire payé : intact (by-id)', async () => {
    const r = await byId(WP, 'walker', PP);
    expect(r.status).toBe(200);
    expect(r.body.post.body).toBe(BODY);
  });
  test('staff : intact', async () => {
    const r = await byId(ST, 'walker');
    expect(r.body.post.body).toBe(BODY);
  });
  test.each([['/posts'], ['/posts/requests']])('GET %s : nettoyé pour un prestataire', async (path) => {
    const r = await request(app).get(`/api/v1${path}`).set(tok(W, 'walker'));
    expect(r.status).toBe(200);
    const p = findPost(r.body);
    expect(p).toBeTruthy();
    expect(JSON.stringify(p)).not.toMatch(SECRET);
  });
  test('nearby : nettoyé', async () => {
    const r = await request(app).get('/api/v1/posts/requests/nearby').query({ lat: PARIS.lat, lng: PARIS.lng, radiusInMeters: 20000 }).set(tok(W, 'walker'));
    expect(r.status).toBe(200);
    const p = findPost(r.body);
    expect(p).toBeTruthy();
    expect(p.body).toMatch(/Promenade de Rex/);
    expect(JSON.stringify(p)).not.toMatch(SECRET);
  });
  test('/requests/public (sans compte) : nettoyé avant la coupe à 280', async () => {
    const r = await request(app).get('/api/v1/posts/requests/public');
    expect(r.status).toBe(200);
    const p = findPost(r.body);
    expect(p).toBeTruthy();
    expect(p.body).toMatch(/Promenade de Rex/);
    expect(JSON.stringify(r.body)).not.toMatch(SECRET);
  });
  test('e-mail « gardien libre » (noteLine1111) : nettoyé', () => {
    const { noteLine1111 } = require('../src/utils/sitterFreeText1011');
    const line = noteLine1111({ body: BODY });
    expect(line).toMatch(/Promenade/);
    expect(line).not.toMatch(SECRET);
  });
  test('POST_BODY_655=off : comportement d’avant', async () => {
    process.env.POST_BODY_655 = 'off';
    try {
      const r = await byId(W, 'walker');
      expect(r.body.post.body).toBe(BODY);
    } finally { delete process.env.POST_BODY_655; }
  });
});

describe('1b. description de la candidature et de la réservation', () => {
  test('propriétaire, candidature non payée : nettoyée ; le prestataire lit la sienne intacte', async () => {
    const ro = await request(app).get('/api/v1/applications').set(tok(O, 'owner'));
    expect(ro.status).toBe(200);
    const a = (ro.body.applications || []).find((x) => String(x.id) === String(A));
    expect(a).toBeTruthy();
    expect(a.description).toMatch(/je suis dispo/);
    expect(JSON.stringify(a.description) + JSON.stringify(a.postBody)).not.toMatch(SECRET);
    const rw = await request(app).get('/api/v1/applications/my').set(tok(W, 'walker'));
    const mine = (rw.body.applications || []).find((x) => String(x.id) === String(A));
    expect(mine.description).toBe(DESC);
  });
  test('propriétaire, candidature payée : intacte', async () => {
    const ro = await request(app).get('/api/v1/applications').set(tok(O, 'owner'));
    const a = (ro.body.applications || []).find((x) => String(x.id) === String(AP));
    expect(a).toBeTruthy();
    expect(a.description).toBe(DESC);
  });
  test('réservations : texte de l’autre partie nettoyé avant paiement, le sien intact, payée intacte', async () => {
    const ro = await request(app).get('/api/v1/bookings').set(tok(O, 'owner'));
    expect(ro.status).toBe(200);
    const get = (r, id) => (r.body.bookings || []).find((b) => String(b.id || b._id) === String(id));
    expect(get(ro, BA).description).not.toMatch(SECRET);   // écrite par le prestataire (candidature)
    expect(get(ro, BAP).description).toBe(DESC);           // payée
    expect(get(ro, BD).description).toBe(OWNER_DESC);      // la sienne (réservation directe)
    const rw = await request(app).get('/api/v1/bookings').set(tok(W, 'walker'));
    expect(get(rw, BA).description).toBe(DESC);            // la sienne
    expect(get(rw, BD).description).not.toMatch(SECRET);   // écrite par le propriétaire, non payée
  });
});

describe('2. lectures des animaux constantes', () => {
  test('GET /posts et /posts/requests : même nombre de lectures pour 5 et 50 demandes', async () => {
    const measure = async (path) => {
      findsOnPets = 0;
      const r = await request(app).get(`/api/v1${path}`).query({ limit: 100 }).set(tok(W, 'walker'));
      expect(r.status).toBe(200);
      return { reads: findsOnPets, n: (r.body.posts || []).length };
    };
    const small = { a: await measure('/posts'), b: await measure('/posts/requests') };
    expect(small.a.n).toBeLessThanOrEqual(6);
    await db.collection('posts').insertMany(Array.from({ length: 45 }, (_, i) => ({
      _id: oid(), ownerId: O, postType: 'request', body: 'many', status: 'open', serviceTypes: ['dog_walking'], serviceLocation: 'pickup',
      startDate: future(5), endDate: future(5), createdAt: new Date(), location: { lat: PARIS.lat + i * 1e-4, lng: PARIS.lng, city: 'Paris' },
      ...(i % 3 ? { petIds: [REX] } : {}),
    })));
    const big = { a: await measure('/posts'), b: await measure('/posts/requests') };
    expect(big.a.n).toBeGreaterThanOrEqual(small.a.n + 40);
    expect(big.b.n).toBeGreaterThanOrEqual(small.b.n + 40);
    expect(big.a.reads).toBe(small.a.reads);
    expect(big.b.reads).toBe(small.b.reads);
    expect(big.a.reads).toBe(1);
    expect(big.b.reads).toBe(1);
  });
});

describe('4. otherChosen655', () => {
  const mineOn = async (who, postId) => {
    const r = await request(app).get('/api/v1/applications/my').set(tok(who, 'walker'));
    expect(r.status).toBe(200);
    return (r.body.applications || []).find((x) => String(x.postId) === String(postId));
  };
  test('choisi sans payer : les autres voient true, le retenu voit false ; aucun nom ni prix de l’autre', async () => {
    const other = await mineOn(W2, Q1);
    expect(other).toBeTruthy();
    expect(other.otherChosen655).toBe(true);
    expect(other.status).toBe('pending');
    expect(JSON.stringify(other)).not.toMatch(/Una|una655e/);
    const chosen = await mineOn(W1, Q1);
    expect(chosen.otherChosen655).toBe(false);
  });
  test('payé : comportement actuel (false)', async () => {
    expect((await mineOn(W2, Q2)).otherChosen655).toBe(false);
  });
  test('choix annulé : false', async () => {
    expect((await mineOn(W2, Q3)).otherChosen655).toBe(false);
  });
  test('OTHER_CHOSEN_655=off : champ absent', async () => {
    process.env.OTHER_CHOSEN_655 = 'off';
    try {
      expect((await mineOn(W2, Q1)).otherChosen655).toBeUndefined();
    } finally { delete process.env.OTHER_CHOSEN_655; }
  });
});
