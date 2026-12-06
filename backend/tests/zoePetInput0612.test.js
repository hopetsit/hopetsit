// 06/12/2026 (ZOE) — contrôle du lot « animal 0612 » : VRAIE application, base Mongo en mémoire, vrais jetons.
// Charge utile = celle de l'app 655 (edit_pet_controller + enriched_pet_form_state.toPayload) et celle du site (pets/page.tsx).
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
const O = new mongoose.Types.ObjectId();
const auth = { Authorization: `Bearer ${jwt.sign({ id: String(O), role: 'owner' }, process.env.JWT_SECRET)}` };

// Exactement ce que l'app 655 envoie (champs vides compris).
const app655 = (over = {}) => ({
  petName: 'Rex', breed: 'Labrador', dob: '2020-03-01', weight: '28', height: '', passportNumber: '', chipNumber: '',
  medicationAllergies: '', category: 'dog', bio: '', colour: '', behavior: '', vaccinations: [],
  regularVet: { name: '', phone: '', address: '' }, emergencyVet: { name: '', phone: '', address: '' },
  emergencyInterventionAuthorization: false, emergencyAuthorizationText: '',
  characterTraits: ['playful'], compatibilities: { withDogs: '', withCats: '', withChildren: '', withNac: '' },
  history: '', particularities: [], notes: '', vaccinationStatus: '', sterilized: false, microchipped: false, foodRestrictions: '',
  deworming: { lastDate: '15/10/2026', frequency: '3 mois' }, currentTreatments: '', bloodGroup: '',
  healthInsurance: { name: '', number: '' },
  habits: { energyLevel: 'high', preferredActivity: '', education: '', aloneTolerance: '', barking: '', likes: 'balle', dislikes: '',
    transport: '', brushing: '', food: '', allowedTreats: '', favoriteObjects: '', favoritePlaces: '', remarks: '', sleep: 'indoor',
    housetrained: '', leashBehaviour: '', fears: '', tags: ['calm', 'cuddly'] },
  documentTypes: [],
  ...over,
});
const create = (pet) => request(app).post('/api/v1/pets/create-pet-profile').set(auth).send({ pet });
const put = (id, body) => request(app).put(`/api/v1/pets/${id}`).set(auth).send(body);
const mine = async () => (await request(app).get('/api/v1/pets/me').set(auth)).body.pets;
const raw = (id) => mongoose.connection.db.collection('pets').findOne({ _id: new mongoose.Types.ObjectId(String(id)) });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(mongo.getUri());
  await mongoose.connection.db.collection('owners').insertOne({ _id: O, name: 'Olga Zoe', email: 'olga0612@example.test', password: 'x'.repeat(20), status: 'active', createdAt: new Date() });
  app = require('../src/app');
}, 180000);
afterAll(async () => { delete process.env.PET_INPUT_0612; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

let id;
describe('création depuis l\'app 655', () => {
  test('le cas du journal : vermifuge « 15/10/2026 » → 201, date enregistrée', async () => {
    const r = await create(app655());
    expect(r.status).toBe(201);
    id = r.body.pet._id;
    const d = await raw(id);
    expect(d.deworming.lastDate.toISOString()).toBe('2026-10-15T00:00:00.000Z');
    expect(d.deworming.frequency).toBe('3 mois');
  });
  test('relecture : l\'app coupe à 10 caractères → 2026-10-15, et le renvoyer tel quel garde la date', async () => {
    const p = (await mine()).find((x) => String(x.id || x._id) === String(id));
    expect(String(p.deworming.lastDate).substring(0, 10)).toBe('2026-10-15');
    const r = await put(id, app655({ deworming: { lastDate: String(p.deworming.lastDate).substring(0, 10), frequency: '3 mois' } }));
    expect(r.status).toBe(200);
    expect((await raw(id)).deworming.lastDate.toISOString()).toBe('2026-10-15T00:00:00.000Z');
  });
  test.each([
    ['âge 72', { age: 72 }], ['comportement de 800 caractères', { behavior: 'a'.repeat(800) }], ['sexe vide', { gender: '' }],
    ['sexe inconnu', { gender: 'Mâle' }], ['date illisible', { deworming: { lastDate: 'cet été', frequency: '' } }],
    ['vaccin daté à la française', { vaccinations: [{ name: 'Rage', date: '01/02/2025' }, { name: 'Typhus', date: 'bof' }] }],
    ['histoire de 5000 caractères', { history: 'h'.repeat(5000) }], ['remarques de 5000 caractères', { habits: { remarks: 'r'.repeat(5000) } }],
  ])('création « %s » → 201', async (_n, over) => {
    const r = await create(app655(over));
    expect(r.status).toBe(201);
  });
});

describe('modification (PUT) depuis l\'app 655', () => {
  test('âge hors bornes : pas de 500/400, l\'âge déjà enregistré est GARDÉ', async () => {
    expect((await put(id, app655({ age: 4 }))).status).toBe(200);
    expect((await raw(id)).age).toBe(4);
    const r = await put(id, app655({ age: 72 }));
    expect(r.status).toBe(200);
    expect((await raw(id)).age).toBe(4);
  });
  test('âge absent (champ vide dans l\'app) : âge gardé', async () => {
    expect((await put(id, app655())).status).toBe(200);
    expect((await raw(id)).age).toBe(4);
  });
  test('date du vermifuge en français à la modification → 200', async () => {
    const r = await put(id, app655({ deworming: { lastDate: '01/11/2026', frequency: 'x' } }));
    expect(r.status).toBe(200);
    expect((await raw(id)).deworming.lastDate.toISOString()).toBe('2026-11-01T00:00:00.000Z');
  });
  test('date effacée dans l\'app (clé absente) → date vidée, pas d\'erreur', async () => {
    expect((await put(id, app655({ deworming: { frequency: 'x' } }))).status).toBe(200);
    const p = (await mine()).find((x) => String(x.id || x._id) === String(id));
    expect(p.deworming.lastDate == null || p.deworming.lastDate === '').toBe(true);
  });
  test('catégorie null (liste non choisie) → jamais 500', async () => {
    const r = await put(id, app655({ category: null }));
    expect(r.status).toBeLessThan(500);
  });
  test('texte reçu en nombre (poids 28) → jamais 500', async () => {
    const r = await put(id, app655({ weight: 28 }));
    expect(r.status).toBeLessThan(500);
  });
});

describe('modification depuis le SITE (charge partielle)', () => {
  test('habits = { remarks } ne doit pas effacer les habitudes saisies dans l\'app', async () => {
    expect((await put(id, app655())).status).toBe(200);
    const r = await put(id, { petName: 'Rex', category: 'Dog', vaccination: 'Up to date', habits: { remarks: 'aime la pluie' } });
    expect(r.status).toBe(200);
    const d = await raw(id);
    expect(d.habits.remarks).toBe('aime la pluie');
    expect(d.habits.tags).toEqual(['calm', 'cuddly']);
    expect(d.habits.energyLevel).toBe('high');
    expect(d.habits.likes).toBe('balle');
  });
  test('le site ne touche ni au vermifuge ni à l\'âge', async () => {
    await put(id, app655({ deworming: { lastDate: '2026-10-15', frequency: '3 mois' } }));
    await put(id, { petName: 'Rex', category: 'Dog', gender: 'female' });
    const d = await raw(id);
    expect(d.deworming.lastDate.toISOString()).toBe('2026-10-15T00:00:00.000Z');
    expect(d.age).toBe(4);
    expect(d.gender).toBe('female');
  });
});

describe('cas tordus', () => {
  test('habits = null en base : la modification du site passe quand même', async () => {
    await mongoose.connection.db.collection('pets').updateOne({ _id: new mongoose.Types.ObjectId(String(id)) }, { $set: { habits: null } });
    const r = await put(id, { petName: 'Rex', category: 'Dog', habits: { remarks: 'ok' } });
    expect(r.status).toBe(200);
    expect((await raw(id)).habits.remarks).toBe('ok');
  });
  test('habitude trop longue depuis le site : coupée à 2000, pas d\'erreur', async () => {
    const r = await put(id, { petName: 'Rex', category: 'Dog', habits: { remarks: 'r'.repeat(5000) } });
    expect(r.status).toBe(200);
    expect((await raw(id)).habits.remarks).toHaveLength(2000);
  });
  test('clé d\'habitude piégée ($, point) ignorée, jamais 500', async () => {
    const r = await put(id, { petName: 'Rex', category: 'Dog', habits: { 'a.b': 'x', $set: 'y', likes: 'os' } });
    expect(r.status).toBe(200);
    expect((await raw(id)).habits.likes).toBe('os');
  });
});

describe('coupe-circuit PET_INPUT_0612=off', () => {
  test('la date française est de nouveau refusée, mais en 400 lisible — plus jamais 500', async () => {
    process.env.PET_INPUT_0612 = 'off';
    const r = await create(app655());
    delete process.env.PET_INPUT_0612;
    expect(r.status).toBe(400);
    expect(typeof r.body.error).toBe('string');
  });
});
