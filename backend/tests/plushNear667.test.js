// 667 (14/12/2026) — Daniel, en direct près de Pego (Espagne) : « les peluches ont disparu de la PawMap ».
// Mesuré en prod : 5 peluches posées pour Pego, aucune à moins de 5 km de lui (la carte ne montre que 5 km), alors que
// 4 fontaines publiques étaient tout près ; et une réponse de 3,4 s (Paris) à 12,3 s (Dallas).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const plush = require('../src/services/plushService607');

const CENTRE = { lat: 38.8428, lng: -0.1186 }; // Pego
const DANIEL = { lat: 38.8429, lng: -0.0584 }; // à 5,2 km du centre
let mongo; let MapPOI; let PawPlush; let Owner;
const poi = (id, category, lat, lng) => MapPOI.create({ title: category, category, status: 'active', source: 'seed', osmId: id, location: { type: 'Point', coordinates: [lng, lat] } });
const km = (a, b) => plush.metersBetween(a.lat, a.lng, b.lat, b.lng) / 1000;
const at = (p) => ({ lat: p.location.coordinates[1], lng: p.location.coordinates[0] });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  MapPOI = require('../src/models/MapPOI'); PawPlush = require('../src/models/PawPlush').PawPlush || require('../src/models/PawPlush'); Owner = require('../src/models/Owner');
  await Promise.all([MapPOI.init(), PawPlush.init(), require('../src/models/PawSpot').init()]);
}, 60000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
beforeEach(async () => {
  plush._resetDraws667();
  await Promise.all([MapPOI.deleteMany({}), PawPlush.deleteMany({}), Owner.collection.deleteMany({})]);
});

test('le proche d\'abord : trois fontaines à 1 km passent avant cinq parcs à 8 km', async () => {
  for (let i = 0; i < 5; i += 1) await poi(`way/${i}`, 'park', CENTRE.lat + 0.07, CENTRE.lng + i * 0.004);
  for (let i = 0; i < 3; i += 1) await poi(`node/${i}`, 'water', CENTRE.lat + 0.005 + i * 0.003, CENTRE.lng);
  for (let j = 0; j < 12; j += 1) {
    const key = `z:388:-${j + 1}`; // autant de villes : autant de tirages différents
    await PawPlush.deleteMany({});
    await plush.ensureDraw({ key, label: 'Pego', ...CENTRE });
    const list = await PawPlush.find({ cityKey: key }).lean();
    expect(list.length).toBeGreaterThanOrEqual(3);
    expect(list.filter((p) => km(CENTRE, at(p)) <= 5)).toHaveLength(3);
  }
});

test('trois parcs proches ou plus : rien que des parcs à chiens, comme avant', async () => {
  for (let i = 0; i < 4; i += 1) await poi(`way/${i}`, 'park', CENTRE.lat, CENTRE.lng + i * 0.004);
  await poi('node/1', 'water', CENTRE.lat + 0.002, CENTRE.lng);
  await plush.ensureDraw({ key: 'z:388:-1', label: 'Pego', ...CENTRE });
  const fountain = await MapPOI.findOne({ category: 'water' }).lean();
  expect((await PawPlush.find({}).lean()).some((p) => String(p.poiId) === String(fountain._id))).toBe(false);
});

describe('une personne loin du centre de sa ville', () => {
  const person = async (email) => {
    const r = await Owner.collection.insertOne({ name: 'Camille', email, updatedAt: new Date(), createdAt: new Date(), location: { type: 'Point', city: 'Pego', coordinates: [CENTRE.lng, CENTRE.lat], updatedAt: new Date() } });
    return String(r.insertedId);
  };
  const places = async () => {
    for (let i = 0; i < 4; i += 1) await poi(`way/${i}`, 'park', CENTRE.lat + i * 0.003, CENTRE.lng - 0.02); // près du centre, à plus de 5 km d'elle
    for (let i = 0; i < 4; i += 1) await poi(`node/${i}`, 'water', DANIEL.lat + 0.004 + i * 0.004, DANIEL.lng + 0.01); // près d'elle
  };
  test('elle a des peluches près d\'elle, une seule fois par jour, jamais dorées', async () => {
    const userId = await person('camille@exemple.fr'); await places();
    const a = await plush.listActive({ userId, ...DANIEL });
    expect(a.nearbyCount).toBeGreaterThanOrEqual(3);
    const near = await PawPlush.find({ cityKey: plush.nearKey667(DANIEL.lat, DANIEL.lng) }).lean();
    expect(near.length).toBe(a.nearbyCount);
    for (const p of near) { expect(km(DANIEL, at(p))).toBeLessThanOrEqual(5); expect(p.golden).toBe(false); }
    const total = await PawPlush.countDocuments({});
    plush._resetDraws667(); // serveur redémarré
    expect((await plush.listActive({ userId, ...DANIEL })).nearbyCount).toBe(a.nearbyCount);
    expect(await PawPlush.countDocuments({})).toBe(total);
  });
  test('une ville sans aucun membre (Nice) : des peluches quand même', async () => {
    const userId = await person('camille@exemple.fr');
    const NICE = { lat: 43.7102, lng: 7.262 };
    for (let i = 0; i < 5; i += 1) await poi(`way/n${i}`, 'park', NICE.lat + i * 0.004, NICE.lng);
    expect((await plush.listActive({ userId, ...NICE })).nearbyCount).toBeGreaterThanOrEqual(3);
  });
  test('village inconnu de la carte : parcs publics d\'OpenStreetMap, jamais un lieu privé, 3 au total, une fois', async () => {
    const userId = await person('camille@exemple.fr');
    const V = { lat: 44.05, lng: 5.05 };
    const asked = [];
    plush._setGreenFetch667(async (q) => { asked.push(q); return [0, 1, 2, 3, 4].map((i) => ({ type: 'way', center: { lat: V.lat + i * 0.004, lon: V.lng }, tags: { leisure: 'park' } })); });
    expect((await plush.listActive({ userId, ...V })).nearbyCount).toBe(0); // la réponse n'attend pas OpenStreetMap
    for (let i = 0; i < 60 && (await PawPlush.countDocuments({})) < 3; i += 1) await new Promise((r) => setTimeout(r, 20));
    await new Promise((r) => setTimeout(r, 60));
    expect((await plush.listActive({ userId, ...V })).nearbyCount).toBe(3);
    expect(asked).toHaveLength(1);
    expect(asked[0]).toContain('"access"!~"^(private|no|customers|permit)$"');
    expect(asked[0]).not.toMatch(/exemple|Camille/);
    plush._setGreenFetch667(null);
  });
  test('OpenStreetMap en panne : rien ne casse, pas de rafale', async () => {
    const userId = await person('camille@exemple.fr'); let n = 0;
    plush._setGreenFetch667(async () => { n += 1; throw new Error('504'); });
    for (let i = 0; i < 4; i += 1) { expect((await plush.listActive({ userId, lat: 44.05, lng: 5.05 })).nearbyCount).toBe(0); await new Promise((r) => setTimeout(r, 30)); }
    expect(n).toBe(1);
    plush._setGreenFetch667(null);
  });
  test('rapide : un tirage fait n\'est plus relu à chaque appel', async () => {
    const userId = await person('camille@exemple.fr'); await places();
    await plush.listActive({ userId, ...DANIEL });
    const spy = jest.spyOn(MapPOI, 'find');
    await plush.listActive({ userId, ...DANIEL });
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
