// 20/12/2026 (Sophie, 20 km maximum) — vraie base en mémoire : le rayon CHANGÉ par la personne limite ses alertes ;
// le rayon posé d'office à l'inscription ne limite rien (100 km, ordre de Daniel du 05/10).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const C = { lat: 49.4253, lng: 1.1185 };
const north = (km) => ({ type: 'Point', coordinates: [C.lng, C.lat + km / ((Math.PI * 6371) / 180)] });
let mongo; let Sitter; let Walker; let alert612; let sitterC; let walkerC;
const ins = async (M, d) => String((await M.collection.insertOne({ status: 'active', ...d })).insertedId);
const call = async (fn, id, role, body) => {
  const res = { code: 200, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await fn({ user: { id, role }, body, params: { id }, query: {}, headers: {} }, res);
  return res;
};
const pick = async (services, extra = {}) => {
  const r = await alert612.selectRecipients({ center: C, city: 'Bonsecours', services, selfIds: new Set(), ...extra });
  return { ids: r.recipients.map((x) => x.id), out: r.excluded.ownRadius };
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create(); await mongoose.connect(mongo.getUri());
  Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  alert612 = require('../src/services/requestAlert612');
  sitterC = require('../src/controllers/sitterController'); walkerC = require('../src/controllers/walkerController');
}, 120000);
afterAll(async () => { await mongoose.disconnect(); await mongo.stop(); }, 60000);
beforeEach(async () => { delete process.env.ALERT_OWN_RADIUS_2012; await Sitter.deleteMany({}); await Walker.deleteMany({}); });

test.each([['sitter', 'house_sitting'], ['walker', 'dog_walking']])('%s : rayon changé dans le profil = alertes limitées', async (role, service) => {
  const M = role === 'sitter' ? Sitter : Walker;
  const save = role === 'sitter' ? sitterC.updateSitterProfile : walkerC.updateMyWalkerProfile;
  const far = await ins(M, { name: 'Loin', email: `loin-${role}@example.com`, location: north(40), coverageRadiusKm: 15 });
  const near = await ins(M, { name: 'Pres', email: `pres-${role}@example.com`, location: north(12), coverageRadiusKm: 15 });

  // Rayon d'inscription : rien ne change, 100 km.
  expect((await pick([service])).ids.sort()).toEqual([far, near].sort());

  // L'app renvoie le même rayon à chaque enregistrement : ce n'est pas un choix.
  expect((await call(save, far, role, { coverageRadiusKm: 15, bio: 'Bonjour, je garde vos animaux.' })).code).toBe(200);
  expect((await M.findById(far).lean()).coverageRadiusSetAt || null).toBeNull();
  expect((await pick([service])).ids).toContain(far);

  // Elles choisissent 20 km : 40 km n'est plus alerté, 12 km l'est toujours.
  for (const id of [far, near]) expect((await call(save, id, role, { coverageRadiusKm: 20 })).code).toBe(200);
  const doc = await M.findById(far).lean();
  expect(doc.coverageRadiusKm).toBe(20); expect(doc.coverageRadiusSetAt).toBeInstanceOf(Date);
  expect(await pick([service])).toEqual({ ids: [near], out: 1 });

  // Un enregistrement suivant sans changement garde le choix.
  await call(save, far, role, { coverageRadiusKm: 20 });
  expect((await pick([service])).ids).toEqual([near]);

  // Les prix « à partir de » ne bougent pas ; coupe-circuit ; retour à 100 km.
  expect((await pick([service], { excludeStaff: true })).ids).toContain(far);
  process.env.ALERT_OWN_RADIUS_2012 = 'off';
  expect((await pick([service])).ids).toContain(far);
  delete process.env.ALERT_OWN_RADIUS_2012;
  await call(save, far, role, { coverageRadiusKm: 100 });
  expect((await pick([service])).ids).toContain(far);
});

test('deux profils : le choix fait comme gardien vaut aussi pour les promenades, sauf choix propre du promeneur', async () => {
  const email = 'deux@example.com';
  const s = await ins(Sitter, { name: 'Deux', email, location: north(40), coverageRadiusKm: 15 });
  const w = await ins(Walker, { name: 'Deux', email, location: north(40), coverageRadiusKm: 3 });
  const other = await ins(Walker, { name: 'Autre', email: 'autre@example.com', location: north(40), coverageRadiusKm: 3 });
  expect((await pick(['dog_walking'])).ids.sort()).toEqual([w, other].sort());
  await call(sitterC.updateSitterProfile, s, 'sitter', { coverageRadiusKm: 20 });
  expect(await pick(['dog_walking'])).toEqual({ ids: [other], out: 1 });
  expect((await pick(['house_sitting'])).ids).toEqual([]);
  await call(walkerC.updateMyWalkerProfile, w, 'walker', { coverageRadiusKm: 50 });
  expect((await pick(['dog_walking'])).ids.sort()).toEqual([w, other].sort());
});
