// 655 (06/12/2026, Daniel : « l'animal est essentiel dans l'annonce ») — fiche complète de l'animal dans chaque
// demande. VRAIE application (src/app), base Mongo en mémoire, vrais jetons.
// Vérifie : présence et forme (AJOUTS seulement, clés 654 intactes), trois états stérilisé / pucé, nettoyage des
// textes libres pour tout autre lecteur que le propriétaire, rien de plus pour un visiteur sans compte, et UNE seule
// lecture des animaux quel que soit le nombre de demandes (5 ou 50).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'p');

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(180000);

let mongo; let app; let db; let card;
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => ({ Authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });
const future = (d) => new Date(Date.now() + d * 86400000);
const PARIS = { lat: 48.8566, lng: 2.3522 };

const O = oid(); const O2 = oid(); const W = oid(); const REX = oid(); const MIA = oid(); const OLD = oid();
const P = oid(); const P0 = oid(); const A = oid();
const SECRET = /0612345678|rex\.owner@mail\.fr|Lepic|4589|Durand|monsite|FR-PASS-1|250269999|Dr Vet|0143000000/;
const BASE_654 = ['id', 'petName', 'avatar', 'photos', 'category', 'characterTraits', 'breed', 'bio', 'weight', 'height', 'age', 'sex',
  'compatibilities', 'vaccinationStatus', 'sterilized', 'microchipped'];
const ADDED = ['dob', 'gender', 'color', 'vaccinations', 'sterilizedState655', 'microchippedState655', 'currentTreatments',
  'medicationAllergies', 'foodRestrictions', 'behavior', 'history', 'notes', 'particularities', 'habits', 'gallery655'];
const NEVER = ['passportNumber', 'chipNumber', 'regularVet', 'emergencyVet', 'healthInsurance', 'bloodGroup', 'passportImage'];

const rex = {
  _id: REX, ownerId: O, petName: 'Rex', category: 'dog', breed: 'Labrador', dob: '2020-03-01', weight: '28 kg', height: '60 cm',
  gender: 'male', colour: 'sable', bio: 'Très doux, appelez le 06 12 34 56 78',
  avatar: { url: 'https://cdn.example/rex.jpg', publicId: 'pets/rex-avatar' },
  photos: [{ url: 'https://cdn.example/rex2.jpg', publicId: 'pets/rex-2', uploadedAt: new Date() }],
  vaccinations: [{ name: 'Rage', date: new Date('2025-05-01') }, { name: 'CHPPiL', date: null }],
  sterilized: true, microchipped: false, microchippedState655: 'no',
  passportNumber: 'FR-PASS-1', chipNumber: '250269999', bloodGroup: 'DEA1', healthInsurance: { name: 'X', number: 'N1' },
  regularVet: { name: 'Dr Vet', phone: '0143000000', address: '1 rue du Véto' },
  currentTreatments: 'Apoquel matin, ordonnance chez rex.owner@mail.fr', medicationAllergies: 'pénicilline',
  foodRestrictions: 'sans céréales', behavior: 'tire en laisse', history: 'adopté à la SPA',
  notes: 'Digicode 4589, clé chez Mme Durand, 12 rue Lepic', particularities: ['peur de l’orage', 'voir www.monsite.fr'],
  habits: { energyLevel: 'high', sleep: 'indoor', housetrained: 'yes', leashBehaviour: 'on_leash', fears: 'vélos', likes: 'balle', dislikes: 'chats', food: '2 repas', tags: ['early_bird'] },
  characterTraits: ['playful'], compatibilities: { withDogs: 'yes', withCats: 'no', withChildren: 'yes' }, createdAt: new Date(),
};

let findsOnPets = 0;
beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db;
  for (const c of ['sitters', 'walkers', 'owners']) await db.collection(c).createIndex({ location: '2dsphere' });
  const person = (id, name, email, dx, extra = {}) => ({ _id: id, name, email, password: 'x'.repeat(20), status: 'active', createdAt: new Date(),
    location: { type: 'Point', coordinates: [PARIS.lng + dx, PARIS.lat + dx], city: 'Paris' }, ...extra });
  await db.collection('owners').insertMany([person(O, 'Olga Rex', 'olga655p@example.test', 0.01), person(O2, 'Otto Old', 'otto655p@example.test', 0.02)]);
  await db.collection('walkers').insertOne(person(W, 'Wally Walk', 'wally655p@example.test', 0.03, { walkRates: [{ durationMinutes: 30, basePrice: 12, enabled: true }], currency: 'EUR' }));
  await db.collection('pets').insertMany([
    rex,
    { _id: MIA, ownerId: O, petName: 'Mia', category: 'cat', breed: 'Européen', age: 3, sterilized: false, microchipped: false, createdAt: new Date() },
    { _id: OLD, ownerId: O2, petName: 'Vieux', category: 'dog', breed: 'Beagle', age: 9, sterilized: false, microchipped: false, createdAt: new Date() },
  ]);
  const post = (id, owner, extra = {}) => ({
    _id: id, ownerId: owner, postType: 'request', body: 'Promenade', status: 'open', serviceTypes: ['dog_walking'], serviceLocation: 'pickup',
    startDate: future(4), endDate: future(4), createdAt: new Date(), location: { lat: PARIS.lat, lng: PARIS.lng, city: 'Paris' }, ...extra,
  });
  await db.collection('posts').insertMany([
    post(P, O, { petIds: [REX], animalTypes: [], animalCount: 0 }),
    post(P0, O2), // ancienne demande : aucun animal choisi → tous ceux du propriétaire
  ]);
  await db.collection('applications').insertOne({ _id: A, postId: P, ownerId: O, sitterId: null, walkerId: W, status: 'pending', archivedAt: null, pricing: { totalPrice: 12, currency: 'EUR' }, createdAt: new Date() });
  mongoose.set('debug', (coll, method) => { if (coll === 'pets' && /^find/.test(method)) findsOnPets += 1; });
  app = require('../src/app');
  card = require('../src/utils/petCard655');
}, 180000);

afterAll(async () => { mongoose.set('debug', false); await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

const asW = () => tok(W, 'walker');
const asO = () => tok(O, 'owner');
const rexIn = (pets) => (pets || []).find((x) => String(x.id) === String(REX));

describe('unités', () => {
  test('nettoyage des textes libres', () => {
    expect(card.cleanPetText655('Appeler le 06 12 34 56 78 ou jean@mail.fr')).toBe('Appeler le [MASQUÉ] ou [MASQUÉ]');
    expect(card.cleanPetText655('Digicode 4589B, 3e étage')).not.toMatch(/4589/);
    expect(card.cleanPetText655('habite 12 rue de la Paix 75002 Paris')).not.toMatch(/Paix|75002/);
    expect(card.cleanPetText655('clé chez Mme Durand, rue Lepic')).not.toMatch(/Durand|Lepic/);
    expect(card.cleanPetText655('voir www.monsite.fr')).toBe('voir [MASQUÉ]');
    expect(card.cleanPetText655('mange 2 fois par jour, 12 kg, aime la place du marché')).toBe('mange 2 fois par jour, 12 kg, aime la place du marché');
  });
  test('trois états', () => {
    expect(card.triState655({ sterilized: true }, 'sterilized')).toBe('yes');
    expect(card.triState655({ sterilized: false }, 'sterilized')).toBe('unknown'); // 654 : false = pas dit
    expect(card.triState655({ sterilized: false, sterilizedState655: 'no' }, 'sterilized')).toBe('no');
    expect(card.triState655({ sterilized: true, sterilizedState655: 'no' }, 'sterilized')).toBe('yes'); // le booléen l'emporte
    expect(card.triState655({}, 'microchipped')).toBe('unknown');
  });
});

describe('présence et forme sur chaque route', () => {
  test('GET /posts/by-id — prestataire : clés 654 intactes + fiche complète, textes nettoyés, jamais passeport / puce / véto', async () => {
    const r = await request(app).get(`/api/v1/posts/by-id/${P}`).set(asW());
    expect(r.status).toBe(200);
    const p = rexIn(r.body.post.pets);
    for (const k of [...BASE_654, ...ADDED]) expect(p).toHaveProperty(k);
    for (const k of NEVER) expect(p).not.toHaveProperty(k);
    expect(typeof p.sterilized).toBe('boolean');
    expect(p.sterilizedState655).toBe('yes');
    expect(p.microchippedState655).toBe('no');
    expect(p.vaccinations).toEqual([{ name: 'Rage', date: '2025-05-01T00:00:00.000Z' }, { name: 'CHPPiL', date: null }]);
    expect(p.habits).toMatchObject({ energyLevel: 'high', sleep: 'indoor', leashBehaviour: 'on_leash', fears: 'vélos', tags: ['early_bird'] });
    expect(p.gallery655).toEqual([{ url: 'https://cdn.example/rex.jpg' }, { url: 'https://cdn.example/rex2.jpg' }]);
    expect(p.medicationAllergies).toBe('pénicilline');
    expect(JSON.stringify(r.body.post.pets)).not.toMatch(SECRET);
  });
  test('GET /posts/by-id — propriétaire : tout, intact', async () => {
    const r = await request(app).get(`/api/v1/posts/by-id/${P}`).set(asO());
    const p = rexIn(r.body.post.pets);
    expect(p.notes).toBe(rex.notes);
    expect(p.bio).toBe(rex.bio);
    expect(p.currentTreatments).toBe(rex.currentTreatments);
    expect(p.particularities).toEqual(rex.particularities);
  });
  test('GET /posts/my — propriétaire : textes intacts', async () => {
    const r = await request(app).get('/api/v1/posts/my').set(asO());
    const post = (r.body.posts || []).find((x) => String(x.id) === String(P));
    expect(rexIn(post.pets).notes).toBe(rex.notes);
  });
  test.each([
    ['/posts', (b) => (b.posts || []).find((x) => String(x.id) === String(P))],
    ['/posts/requests', (b) => (b.posts || []).find((x) => String(x.id) === String(P))],
  ])('GET %s — prestataire : fiche complète, nettoyée', async (path, pick) => {
    const r = await request(app).get(`/api/v1${path}`).set(asW());
    expect(r.status).toBe(200);
    const post = pick(r.body);
    expect(post).toBeTruthy();
    const p = rexIn(post.pets);
    for (const k of [...BASE_654, ...ADDED]) expect(p).toHaveProperty(k);
    expect(JSON.stringify(post.pets)).not.toMatch(SECRET);
  });
  test('GET /posts/requests/nearby — pets[], animalTypes, animalCount (avant : seulement petIds)', async () => {
    const r = await request(app).get('/api/v1/posts/requests/nearby').query({ lat: PARIS.lat, lng: PARIS.lng, radiusInMeters: 20000 }).set(asW());
    expect(r.status).toBe(200);
    const post = r.body.posts.find((x) => x.id === String(P));
    expect(post.petIds).toEqual([String(REX)]);
    const p = rexIn(post.pets);
    for (const k of [...BASE_654, ...ADDED]) expect(p).toHaveProperty(k);
    for (const k of NEVER) expect(p).not.toHaveProperty(k);
    expect(p.photos.every((x) => !('publicId' in x))).toBe(true); // aucun identifiant de stockage en plus
    expect(post.animalTypes).toEqual(['dog']);
    expect(post.animalCount).toBe(1);
    const legacy = r.body.posts.find((x) => x.id === String(P0));
    expect(legacy.pets.map((x) => x.petName)).toEqual(['Vieux']); // ancienne demande : animaux du propriétaire
    expect(JSON.stringify(r.body)).not.toMatch(SECRET);
  });
  test('GET /posts/requests/by-owner — `id`, `name`, `category` inchangés + fiche', async () => {
    const r = await request(app).get(`/api/v1/posts/requests/by-owner/${O}`).set(asW());
    expect(r.status).toBe(200);
    const post = r.body.posts.find((x) => x.id === String(P));
    const p = rexIn(post.pets);
    expect(p).toMatchObject({ id: String(REX), name: 'Rex', category: 'dog', petName: 'Rex', sterilizedState655: 'yes' });
    expect(post).toMatchObject({ animalTypes: ['dog'], animalCount: 1 });
    expect(JSON.stringify(r.body)).not.toMatch(SECRET);
  });
  test('GET /applications/my — prestataire : pets[] + animalTypes + animalCount sur la candidature', async () => {
    const r = await request(app).get('/api/v1/applications/my').set(asW());
    expect(r.status).toBe(200);
    const a = r.body.applications.find((x) => String(x.id) === String(A));
    expect(rexIn(a.pets)).toMatchObject({ petName: 'Rex', microchippedState655: 'no' });
    expect(a).toMatchObject({ animalTypes: ['dog'], animalCount: 1 });
    expect(JSON.stringify(a.pets)).not.toMatch(SECRET);
  });
});

describe('visiteur sans compte', () => {
  test('/posts/requests/public — espèce, prénom, race, âge, UNE photo ; rien d’autre', async () => {
    const r = await request(app).get('/api/v1/posts/requests/public');
    expect(r.status).toBe(200);
    const post = r.body.requests.find((x) => String(x.id) === String(P));
    expect(post.pets).toEqual([{ category: 'dog', petName: 'Rex', breed: 'Labrador', age: expect.any(Number), photo: 'https://cdn.example/rex.jpg' }]);
    expect(JSON.stringify(r.body)).not.toMatch(SECRET);
    expect(JSON.stringify(r.body)).not.toMatch(/pénicilline|Apoquel|publicId|vaccinations|notes/);
  });
  test('/posts/requests/public-stats — bulles : seulement animalTypes et animalCount en plus', async () => {
    require('../src/utils/publicRequestStats1617')._resetForTest();
    const r = await request(app).get('/api/v1/posts/requests/public-stats').query({ lat: PARIS.lat, lng: PARIS.lng, radius: 20 });
    expect(r.status).toBe(200);
    expect(r.body.bubbles.length).toBeGreaterThanOrEqual(2);
    for (const b of r.body.bubbles) {
      expect(Object.keys(b).sort()).toEqual(['animalCount', 'animalTypes', 'days', 'lat', 'lng', 'service']);
    }
    expect(JSON.stringify(r.body)).not.toMatch(/Rex|Labrador|Vieux|_post655/);
  });
});

describe('vie privée et compatibilité', () => {
  test('trois états : enregistré par une app à venir, préservé par une sauvegarde 654 (booléen false)', async () => {
    const put1 = await request(app).put(`/api/v1/pets/${MIA}`).set(asO()).send({ sterilizedState655: 'no' });
    expect(put1.status).toBe(200);
    const put2 = await request(app).put(`/api/v1/pets/${MIA}`).set(asO()).send({ sterilized: false, microchipped: true });
    expect(put2.status).toBe(200);
    const doc = await db.collection('pets').findOne({ _id: MIA });
    expect(doc).toMatchObject({ sterilized: false, sterilizedState655: 'no', microchipped: true, microchippedState655: 'yes' });
    const bad = await request(app).put(`/api/v1/pets/${MIA}`).set(asO()).send({ sterilizedState655: 'peut-être' });
    expect(bad.status).toBe(200);
    expect((await db.collection('pets').findOne({ _id: MIA })).sterilizedState655).toBe('no'); // valeur invalide ignorée
  });
  test('coupe-circuit PET_CARD_655=off : forme d’avant', async () => {
    process.env.PET_CARD_655 = 'off';
    try {
      const r = await request(app).get(`/api/v1/posts/by-id/${P}`).set(asW());
      expect(Object.keys(rexIn(r.body.post.pets)).sort()).toEqual([...BASE_654].sort());
    } finally { delete process.env.PET_CARD_655; }
  });
});

describe('lectures en base constantes', () => {
  test('nearby : UNE lecture des animaux pour 5 demandes comme pour 50', async () => {
    const many = Array.from({ length: 48 }, (_, i) => ({
      _id: oid(), ownerId: i % 2 ? O : O2, postType: 'request', body: 'x', status: 'open', serviceTypes: ['dog_walking'], serviceLocation: 'pickup',
      startDate: future(5), endDate: future(5), createdAt: new Date(), location: { lat: PARIS.lat + i * 1e-4, lng: PARIS.lng, city: 'Paris' },
      ...(i % 3 ? { petIds: [i % 2 ? REX : OLD] } : {}),
    }));
    const measure = async () => {
      findsOnPets = 0;
      const r = await request(app).get('/api/v1/posts/requests/nearby').query({ lat: PARIS.lat, lng: PARIS.lng, radiusInMeters: 20000 }).set(asW());
      expect(r.status).toBe(200);
      return { reads: findsOnPets, n: r.body.posts.length };
    };
    const small = await measure();
    await db.collection('posts').insertMany(many);
    const big = await measure();
    expect(big.n).toBe(50);
    expect(small.reads).toBe(1);
    expect(big.reads).toBe(small.reads);
  });
});
