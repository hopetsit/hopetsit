// 23/12/2026 (BOB, ordre écrit de Daniel : « Oui, règle tout ») — LA MONNAIE SUIT LE PAYS, côté MISES À JOUR DE PROFIL :
// PUT /sitters/me/profile (écran de démarrage du gardien, qui envoie une devise) et PUT /users/me/profile (site, 3 rôles).
// Vraie base Mongo en mémoire, vrais contrôleurs. La règle seule et les inscriptions : homeCurrency2312.test.js.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');

jest.mock('../src/config/firebaseAdmin', () => ({}));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: jest.fn() }));

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const PARIS = { type: 'Point', coordinates: [2.3522, 48.8566], city: 'Paris' };
const BERLIN = { type: 'Point', coordinates: [13.405, 52.52], city: 'Berlin' };
const DALLAS = { type: 'Point', coordinates: [-96.797, 32.7767], city: 'Dallas' };
const NAPLES_ITALIE = { type: 'Point', coordinates: [14.2681, 40.8518], city: 'Naples' };
let mongo; let Sitter; let Walker; let Owner; let sitterC; let userC; let n = 0;
const ins = async (M, d) => String((await M.collection.insertOne({ status: 'active', name: 'Test', email: `devise-profil-${++n}@example.org`, verified: true, ...d })).insertedId);
const call = async (fn, id, role, body) => {
  const res = { code: 200, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await fn({ user: { id, role }, body, params: { id }, query: {}, headers: {} }, res);
  return res;
};
const cur = async (M, id) => (await M.findById(id).lean()).currency;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create(); await mongoose.connect(mongo.getUri());
  Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker'); Owner = require('../src/models/Owner');
  sitterC = require('../src/controllers/sitterController'); userC = require('../src/controllers/userController');
}, 120000);
afterAll(async () => { await mongoose.disconnect(); await mongo.stop(); }, 60000);
beforeEach(async () => { delete process.env.HOME_CURRENCY_2312; await Promise.all([Sitter.deleteMany({}), Walker.deleteMany({}), Owner.deleteMany({})]); });

describe('PUT /sitters/me/profile (écran de démarrage du gardien)', () => {
  test('gardienne à Paris qui choisit le dollar par erreur : son profil reste en euros, son tarif n’est pas converti', async () => {
    const id = await ins(Sitter, { currency: 'EUR', countryCode: '+33', city: 'Paris', location: PARIS });
    const r = await call(sitterC.updateSitterProfile, id, 'sitter', { bio: 'Bonjour, je garde vos animaux à Paris.', hourlyRate: 20, currency: 'USD' });
    expect(r.code).toBe(200);
    const d = await Sitter.findById(id).lean();
    expect(d.currency).toBe('EUR');
    expect(d.hourlyRate).toBe(20);
  });

  test('gardienne à Paris restée en dollars (ancien compte) qui choisit l’euro : accepté comme avant', async () => {
    const id = await ins(Sitter, { currency: 'USD', countryCode: '+33', city: 'Paris', location: PARIS, dailyRate: 10 });
    expect((await call(sitterC.updateSitterProfile, id, 'sitter', { currency: 'EUR' })).code).toBe(200);
    expect(await cur(Sitter, id)).toBe('EUR');
  });

  test('gardien à Dallas : le dollar est rangé, et l’euro choisi par erreur est refusé en silence', async () => {
    const id = await ins(Sitter, { currency: 'USD', country: 'US', countryCode: '+1', city: 'Dallas', location: DALLAS, dailyRate: 40 });
    await call(sitterC.updateSitterProfile, id, 'sitter', { currency: 'USD' });
    expect(await cur(Sitter, id)).toBe('USD');
    await call(sitterC.updateSitterProfile, id, 'sitter', { currency: 'EUR' });
    expect(await cur(Sitter, id)).toBe('USD');
  });

  test('lieu ambigu (« Naples » de Floride placée en Italie) : la devise envoyée est rangée comme avant', async () => {
    const id = await ins(Sitter, { currency: 'USD', country: 'US', countryCode: '+1', city: 'Naples', location: NAPLES_ITALIE, dailyRate: 40 });
    await call(sitterC.updateSitterProfile, id, 'sitter', { currency: 'USD' });
    expect(await cur(Sitter, id)).toBe('USD');
  });

  test('won choisi à Paris avec des tarifs rangés : on ne touche pas (rien n’est converti), comme avant', async () => {
    const id = await ins(Sitter, { currency: 'EUR', country: 'FR', countryCode: '+33', city: 'Paris', location: PARIS, dailyRate: 30 });
    await call(sitterC.updateSitterProfile, id, 'sitter', { currency: 'KRW' });
    expect(await cur(Sitter, id)).toBe('KRW');
  });

  test('devise inconnue : toujours refusée (400), rien d’écrit', async () => {
    const id = await ins(Sitter, { currency: 'EUR', country: 'FR', city: 'Paris', location: PARIS });
    expect((await call(sitterC.updateSitterProfile, id, 'sitter', { currency: 'PLN' })).code).toBe(400);
    expect(await cur(Sitter, id)).toBe('EUR');
  });

  test('sans devise dans la requête : rien ne bouge (cas de « Mes tarifs » et de « Modifier le profil »)', async () => {
    const id = await ins(Sitter, { currency: 'USD', countryCode: '+33', city: 'Paris', location: PARIS, dailyRate: 10 });
    expect((await call(sitterC.updateSitterProfile, id, 'sitter', { bio: 'Nouvelle présentation, sans devise.' })).code).toBe(200);
    expect(await cur(Sitter, id)).toBe('USD');
  });

  test('interrupteur coupé : la devise choisie est rangée comme avant', async () => {
    process.env.HOME_CURRENCY_2312 = 'off';
    const id = await ins(Sitter, { currency: 'EUR', countryCode: '+33', city: 'Paris', location: PARIS });
    await call(sitterC.updateSitterProfile, id, 'sitter', { currency: 'USD' });
    expect(await cur(Sitter, id)).toBe('USD');
  });
});

describe('PUT /users/me/profile (site, 3 rôles)', () => {
  test('propriétaire à Paris qui envoie le dollar : euros', async () => {
    const id = await ins(Owner, { currency: 'EUR', country: 'FR', countryCode: '+33', city: 'Paris', location: PARIS });
    const r = await call(userC.updateProfile, id, 'owner', { currency: 'USD' });
    expect(r.code).toBe(200);
    expect(await cur(Owner, id)).toBe('EUR');
  });

  test('promeneur à Berlin qui envoie la livre : euros, tarifs de balade non touchés', async () => {
    const id = await ins(Walker, { currency: 'EUR', country: 'DE', countryCode: '+49', city: 'Berlin', location: BERLIN, walkRates: [{ durationMinutes: 30, basePrice: 12, currency: 'EUR', enabled: true }] });
    expect((await call(userC.updateProfile, id, 'walker', { currency: 'GBP' })).code).toBe(200);
    const d = await Walker.findById(id).lean();
    expect(d.currency).toBe('EUR');
    expect(d.walkRates[0].basePrice).toBe(12);
  });

  test('la position change dans la même requête : c’est le NOUVEAU lieu qui compte', async () => {
    const id = await ins(Owner, { currency: 'EUR', countryCode: '', city: 'Paris', location: PARIS });
    await call(userC.updateProfile, id, 'owner', { currency: 'EUR', city: 'Dallas', country: 'US', location: { lat: 32.7767, lng: -96.797, city: 'Dallas' } });
    expect(await cur(Owner, id)).toBe('USD');
  });

  test('compte sans lieu connu : la devise envoyée est rangée comme avant', async () => {
    const id = await ins(Owner, { currency: 'EUR', city: '' });
    await call(userC.updateProfile, id, 'owner', { currency: 'USD' });
    expect(await cur(Owner, id)).toBe('USD');
  });

  test('sans devise dans la requête : rien ne bouge', async () => {
    const id = await ins(Owner, { currency: 'USD', country: 'FR', city: 'Paris', location: PARIS });
    expect((await call(userC.updateProfile, id, 'owner', { bio: 'Bonjour' })).code).toBe(200);
    expect(await cur(Owner, id)).toBe('USD');
  });
});
