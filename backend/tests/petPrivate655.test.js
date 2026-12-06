// 655 (06/12/2026, BOB, règle de Daniel « rien n'est remis à plus tard ») — fermeture de GET /pets/:id,
// GET /pets?ownerId= et des animaux peuplés des réservations. VRAIE application, base Mongo en mémoire, vrais jetons.
//  - propriétaire et staff : tout, comme avant ;
//  - prestataire avec réservation PAYÉE avec ce propriétaire : fiche + vétérinaires + assurance, jamais passeport ni puce ;
//  - tout autre lecteur connecté : la vue petCard655 (textes nettoyés), rien de plus ;
//  - PET_PRIVATE_655=off : comportement d'avant.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'q');

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(180000);

let mongo; let app;
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => ({ Authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });

const O = oid(); const WP = oid(); const WU = oid(); const T = oid(); const ST = oid(); const REX = oid();
const BP = oid(); const BU = oid();

const rex = {
  _id: REX, ownerId: O, petName: 'Rex', category: 'dog', breed: 'Labrador', dob: '2020-03-01', weight: '28 kg', gender: 'male',
  colour: 'sable', bio: 'Très doux, appelez le 06 12 34 56 78',
  avatar: { url: 'https://cdn.example/rex.jpg', publicId: 'pets/rex' },
  videos: [{ url: 'https://cdn.example/rex.mp4', publicId: 'pets/rex-v' }],
  passportImage: { url: 'https://cdn.example/passport.jpg', publicId: 'pets/pass' },
  passportNumber: 'FR-PASS-1', chipNumber: '250269999', bloodGroup: 'DEA1', healthInsurance: { name: 'Assur', number: 'N1' },
  regularVet: { name: 'Dr Vet', phone: '0143000000', address: '1 rue du Véto' },
  emergencyVet: { name: 'Urgences', phone: '0144000000', address: '2 rue des Urgences' },
  emergencyInterventionAuthorization: true, emergencyAuthorizationText: 'J’autorise, joindre le 06 98 76 54 32',
  medicationAllergies: 'pénicilline', notes: 'Digicode 4589, clé chez Mme Durand, 12 rue Lepic',
  habits: { likes: 'balle', remarks: 'voisine au 06 11 22 33 44', tags: ['early_bird'] }, documentTypes: ['passport'],
  createdAt: new Date(),
};
const NEVER_PROVIDER = /FR-PASS-1|250269999|passport\.jpg/;
const CARD_SECRET = /FR-PASS-1|250269999|passport\.jpg|0143000000|0144000000|N1|DEA1|4589|Durand|Lepic|06 12 34|06 98 76|06 11 22|rex\.mp4|Olga Rex/;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(mongo.getUri());
  const db = mongoose.connection.db;
  const person = (id, name, email, extra = {}) => ({ _id: id, name, email, password: 'x'.repeat(20), status: 'active', isStaff: false, createdAt: new Date(), ...extra });
  await db.collection('owners').insertOne(person(O, 'Olga Rex', 'olga655pp@example.test'));
  await db.collection('walkers').insertMany([
    person(WP, 'Paul Paid', 'paul655pp@example.test'),
    person(WU, 'Ugo Unpaid', 'ugo655pp@example.test'),
    person(ST, 'Stan Staff', 'stan655pp@example.test', { isStaff: true }),
  ]);
  await db.collection('sitters').insertOne(person(T, 'Tina Tiers', 'tina655pp@example.test'));
  await db.collection('pets').insertOne(rex);
  const booking = (id, walkerId, extra) => ({
    _id: id, ownerId: O, walkerId, sitterId: null, petIds: [REX], serviceType: 'dog_walking', date: new Date(Date.now() + 3 * 86400000),
    startDate: new Date(Date.now() + 3 * 86400000), createdAt: new Date(), ...extra,
  });
  await db.collection('bookings').insertMany([
    booking(BP, WP, { status: 'paid', paymentStatus: 'paid', paidAt: new Date() }),
    booking(BU, WU, { status: 'accepted', paymentStatus: 'pending' }),
  ]);
  app = require('../src/app');
}, 180000);

afterAll(async () => { delete process.env.PET_PRIVATE_655; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

const getPet = (who, role) => request(app).get(`/api/v1/pets/${REX}`).set(tok(who, role));
let ownerKeys = [];

describe('GET /pets/:id', () => {
  test('propriétaire : tout, comme avant', async () => {
    const r = await getPet(O, 'owner');
    expect(r.status).toBe(200);
    const p = r.body.pet;
    expect(p.passportNumber).toBe('FR-PASS-1');
    expect(p.chipNumber).toBe('250269999');
    expect(p.passportImage.url).toMatch(/passport\.jpg/);
    expect(p.regularVet.phone).toBe('0143000000');
    expect(p.notes).toMatch(/4589/);
    expect(p.owner.email).toBe('olga655pp@example.test');
    expect(p.owner.name).toBe('Olga Rex');
    ownerKeys = Object.keys(p).sort();
  });

  test('prestataire payé : vétérinaires + assurance, jamais passeport ni puce', async () => {
    const r = await getPet(WP, 'walker');
    expect(r.status).toBe(200);
    const p = r.body.pet;
    expect(Object.keys(p).sort()).toEqual(ownerKeys); // aucune clé retirée
    expect(JSON.stringify(p)).not.toMatch(NEVER_PROVIDER);
    expect(p.passportNumber).toBe('');
    expect(p.chipNumber).toBe('');
    expect(p.passportImage).toBeNull();
    expect(p.regularVet).toEqual({ name: 'Dr Vet', phone: '0143000000', address: '1 rue du Véto' });
    expect(p.emergencyVet.phone).toBe('0144000000');
    expect(p.healthInsurance).toEqual({ name: 'Assur', number: 'N1' });
    expect(p.owner.name).toBe('Olga Rex');
    expect(p.owner.email).toBe('');
  });

  test('prestataire NON payé : vue petCard655, textes nettoyés, clés gardées vides', async () => {
    const r = await getPet(WU, 'walker');
    expect(r.status).toBe(200);
    const p = r.body.pet;
    expect(Object.keys(p).sort()).toEqual(ownerKeys);
    expect(JSON.stringify(p)).not.toMatch(CARD_SECRET);
    expect(p.regularVet).toEqual({ name: '', phone: '', address: '' });
    expect(p.emergencyVet).toEqual({ name: '', phone: '', address: '' });
    expect(p.healthInsurance).toEqual({ name: '', number: '' });
    expect(p.passportImage).toBeNull();
    expect(p.videos).toEqual([]);
    expect(p.emergencyInterventionAuthorization).toBe(false);
    // ce que la fiche montre toujours
    expect(p.petName).toBe('Rex');
    expect(p.breed).toBe('Labrador');
    expect(p.medicationAllergies).toBe('pénicilline');
    expect(p.habits.likes).toBe('balle');
    expect(p.habits.tags).toEqual(['early_bird']);
    expect(p.avatar.url).toMatch(/rex\.jpg/);
    expect(p.owner.name).toBe('Olga R.');
  });

  test('tiers sans aucune réservation : même vue que le non payé', async () => {
    const r = await getPet(T, 'sitter');
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.body.pet)).not.toMatch(CARD_SECRET);
    expect(r.body.pet.regularVet.phone).toBe('');
  });

  test('staff : tout', async () => {
    const r = await getPet(ST, 'walker');
    expect(r.status).toBe(200);
    expect(r.body.pet.passportNumber).toBe('FR-PASS-1');
    expect(r.body.pet.regularVet.phone).toBe('0143000000');
  });

  test('PET_PRIVATE_655=off : comportement d’avant (sans republier)', async () => {
    process.env.PET_PRIVATE_655 = 'off';
    try {
      const r = await getPet(WU, 'walker');
      expect(r.body.pet.passportNumber).toBe('FR-PASS-1');
      expect(r.body.pet.regularVet.phone).toBe('0143000000');
    } finally { delete process.env.PET_PRIVATE_655; }
  });
});

describe('GET /pets?ownerId=', () => {
  const list = (who, role) => request(app).get(`/api/v1/pets?ownerId=${O}`).set(tok(who, role));
  test('propriétaire (ses animaux) : tout', async () => {
    const r = await request(app).get('/api/v1/pets').set(tok(O, 'owner'));
    expect(r.status).toBe(200);
    expect(r.body.pets[0].passportNumber).toBe('FR-PASS-1');
  });
  test('prestataire payé : sans passeport ni puce, vétérinaires gardés', async () => {
    const r = await list(WP, 'walker');
    expect(r.status).toBe(200);
    const p = r.body.pets[0];
    expect(JSON.stringify(p)).not.toMatch(NEVER_PROVIDER);
    expect(p.regularVet.phone).toBe('0143000000');
  });
  test('prestataire non payé / tiers : vue fiche', async () => {
    for (const [who, role] of [[WU, 'walker'], [T, 'sitter']]) {
      const r = await list(who, role);
      expect(r.status).toBe(200);
      const p = r.body.pets[0];
      expect(JSON.stringify(p)).not.toMatch(CARD_SECRET);
      expect(p.petName).toBe('Rex');
      expect(p).toHaveProperty('regularVet');
    }
  });
  test('staff : tout ; interrupteur coupé : tout', async () => {
    expect((await list(ST, 'walker')).body.pets[0].passportNumber).toBe('FR-PASS-1');
    process.env.PET_PRIVATE_655 = 'off';
    try {
      expect((await list(WU, 'walker')).body.pets[0].passportNumber).toBe('FR-PASS-1');
    } finally { delete process.env.PET_PRIVATE_655; }
  });
});

describe('animaux peuplés des réservations (GET /bookings)', () => {
  const petOf = (r) => {
    const b = (r.body.bookings || [])[0];
    return b && (b.pets || [])[0];
  };
  test('propriétaire : tout', async () => {
    const r = await request(app).get('/api/v1/bookings').set(tok(O, 'owner'));
    expect(r.status).toBe(200);
    const all = JSON.stringify(r.body.bookings);
    expect(all).toMatch(/FR-PASS-1/);
  });
  test('prestataire payé : vétérinaires, jamais passeport ni puce', async () => {
    const r = await request(app).get('/api/v1/bookings').set(tok(WP, 'walker'));
    expect(r.status).toBe(200);
    const p = petOf(r);
    expect(p).toBeTruthy();
    expect(JSON.stringify(r.body)).not.toMatch(NEVER_PROVIDER);
    expect(p.regularVet.phone).toBe('0143000000');
  });
  test('prestataire non payé : vue fiche', async () => {
    const r = await request(app).get('/api/v1/bookings').set(tok(WU, 'walker'));
    expect(r.status).toBe(200);
    const p = petOf(r);
    expect(p).toBeTruthy();
    expect(JSON.stringify(r.body)).not.toMatch(/FR-PASS-1|250269999|0143000000|N1|4589/);
    expect(p.petName).toBe('Rex');
  });
});
