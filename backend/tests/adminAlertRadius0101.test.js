// 01/01/2027 (ADA) — rayon des alertes posé par l'admin : mêmes champs que la personne, et la VRAIE fonction qui choisit
// les destinataires d'une alerte. Base en mémoire.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
const mongoose = require('mongoose');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

const C = { lat: 49.4253, lng: 1.1185 };
const north = (km) => ({ lat: C.lat + km / ((Math.PI * 6371) / 180), lng: C.lng });
const ADMIN = String(new mongoose.Types.ObjectId());
const token = (role) => `Bearer ${jwt.sign({ id: ADMIN, role }, process.env.JWT_SECRET)}`;
let mongo; let app; let Sitter; let Walker; let alert612;
const ins = async (M, d) => String((await M.collection.insertOne({ status: 'active', location: { type: 'Point', coordinates: [C.lng, C.lat] }, ...d })).insertedId);
const post = (role, id, km, as = 'admin') => request(app).post(`/r/${role}/${id}`).set('Authorization', token(as)).send({ km });
// Une demande publiée à `km` de la personne : la reçoit-elle ?
const alerted = async (id, km, service = 'house_sitting') => (await alert612.selectRecipients({ center: north(km), city: 'Ville', services: [service], selfIds: new Set() })).recipients.some((r) => r.id === id);
const call = async (fn, id, role, body) => { const res = { status() { return this; }, json() { return this; } }; await fn({ user: { id, role }, body, params: { id }, query: {}, headers: {} }, res); };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create(); await mongoose.connect(mongo.getUri());
  Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker'); alert612 = require('../src/services/requestAlert612');
  app = express(); app.use(express.json()); app.use('/r', require('../src/routes/adminAlertRadius0101'));
}, 120000);
afterAll(async () => { await mongoose.disconnect(); await mongo.stop(); }, 60000);
beforeEach(async () => { await Sitter.deleteMany({}); await Walker.deleteMany({}); });

test('admin seulement : 401 sans connexion, 403 pour les autres', async () => {
  const id = await ins(Sitter, { email: 'a@example.com', coverageRadiusKm: 15 });
  expect((await request(app).post(`/r/sitter/${id}`).send({ km: 20 })).status).toBe(401);
  const owner = await ins(require('../src/models/Owner'), { email: 'o@example.com' });
  const as = (role, uid) => request(app).post(`/r/sitter/${id}`).set('Authorization', `Bearer ${jwt.sign({ id: uid, role }, process.env.JWT_SECRET)}`).send({ km: 20 });
  expect((await as('owner', owner)).status).toBe(403);
  expect((await as('sitter', id)).status).toBe(403);
  expect((await Sitter.findById(id).lean()).coverageRadiusKm).toBe(15);
});

test('refus : propriétaire, rôle inventé, bornes, inconnu ; rien n’est écrit', async () => {
  const id = await ins(Sitter, { email: 'a@example.com', coverageRadiusKm: 15 });
  for (const role of ['owner', 'admin', 'constructor']) expect((await post(role, id, 20)).status).toBe(400);
  for (const km of [0, -3, 101, 500, 2.5, '20', null, undefined, {}]) expect((await post('sitter', id, km)).status).toBe(400);
  expect((await post('sitter', String(new mongoose.Types.ObjectId()), 20)).status).toBe(404);
  expect((await post('walker', id, 20)).status).toBe(404); // bon identifiant, mauvais rôle
  expect((await post('sitter', 'abc', 20)).status).toBe(404);
  const d = await Sitter.findById(id).lean();
  expect([d.coverageRadiusKm, d.coverageRadiusSetAt ?? null]).toEqual([15, null]);
  for (const km of [1, 100]) expect((await post('sitter', id, km)).status).toBe(200);
});

test.each([['sitter', 'sitterController', 'updateSitterProfile'], ['walker', 'walkerController', 'updateMyWalkerProfile']])('%s : mêmes champs que la personne elle-même, rien de plus', async (role, file, fn) => {
  const M = role === 'sitter' ? Sitter : Walker;
  const a = await ins(M, { name: 'A', email: 'a@example.com', coverageRadiusKm: 15, bio: 'Bonjour' });
  const b = await ins(M, { name: 'B', email: 'b@example.com', coverageRadiusKm: 15, bio: 'Bonjour' });
  const was = await M.collection.findOne({ _id: new mongoose.Types.ObjectId(a) });
  const r = await post(role, a, 20);
  expect(r.body).toMatchObject({ ok: true, changed: true, before: 15, coverageRadiusKm: 20 });
  await call(require(`../src/controllers/${file}`)[fn], b, role, { coverageRadiusKm: 20 });
  const [x, y] = [await M.findById(a).lean(), await M.findById(b).lean()];
  expect([x.coverageRadiusKm, x.coverageRadiusSetAt instanceof Date]).toEqual([y.coverageRadiusKm, y.coverageRadiusSetAt instanceof Date]);
  const now = await M.collection.findOne({ _id: new mongoose.Types.ObjectId(a) });
  const diff = Object.keys(now).filter((k) => JSON.stringify(now[k]) !== JSON.stringify(was[k])).sort();
  expect(diff).toEqual(['coverageRadiusKm', 'coverageRadiusSetAt', 'updatedAt']);
  // Même valeur, déjà réglée : rien ne change.
  expect((await post(role, a, 20)).body).toMatchObject({ changed: false, coverageRadiusKm: 20 });
  expect((await M.findById(a).lean()).coverageRadiusSetAt).toEqual(x.coverageRadiusSetAt);
});

test('LE BUG DE SOPHIE : 15 km « jamais réglé » reçoit à 99 km ; 20 km posé par l’admin, plus rien au-delà', async () => {
  const s = await ins(Sitter, { name: 'S', email: 's@example.com', coverageRadiusKm: 15 });
  const w = await ins(Walker, { name: 'S', email: 's@example.com', coverageRadiusKm: 3 });
  const avant = { a10: await alerted(s, 10), a99: await alerted(s, 99), a100: await alerted(s, 100), a101: await alerted(s, 101), promenade99: await alerted(w, 99, 'dog_walking') };
  expect((await post('sitter', s, 20)).status).toBe(200);
  const apres = { a10: await alerted(s, 10), a19: await alerted(s, 19), a21: await alerted(s, 21), a99: await alerted(s, 99), a100: await alerted(s, 100), promenade99: await alerted(w, 99, 'dog_walking'), promenade10: await alerted(w, 10, 'dog_walking') };
  console.log('AVANT', JSON.stringify(avant), 'APRÈS', JSON.stringify(apres));
  expect(avant).toMatchObject({ a10: true, a99: true, a101: false, promenade99: true });
  expect(apres).toEqual({ a10: true, a19: true, a21: false, a99: false, a100: false, promenade99: false, promenade10: true });
});

test('même valeur, jamais réglé : la date est posée et le rayon devient effectif', async () => {
  const s = await ins(Sitter, { name: 'S', email: 's@example.com', coverageRadiusKm: 20 });
  expect(await alerted(s, 60)).toBe(true); // 20 km écrits, mais jamais réglés : rien n'est limité
  const r = await post('sitter', s, 20);
  expect(r.body).toMatchObject({ changed: true, before: 20, coverageRadiusKm: 20 });
  expect(r.body.coverageRadiusSetAt).toBeTruthy();
  expect([await alerted(s, 60), await alerted(s, 15)]).toEqual([false, true]);
  const again = await post('sitter', s, 20);
  expect(again.body).toMatchObject({ changed: false, coverageRadiusSetAt: r.body.coverageRadiusSetAt });
});

test('trace au journal technique : qui, pour qui, ancien et nouveau rayon', async () => {
  const logger = require('../src/utils/logger');
  const spy = jest.spyOn(logger, 'info').mockImplementation(() => {});
  const id = await ins(Sitter, { email: 'a@example.com', coverageRadiusKm: 15 });
  await post('sitter', id, 20);
  const line = spy.mock.calls.map((c) => String(c[0])).find((x) => x.includes('rayon des alertes'));
  spy.mockRestore();
  expect(line).toContain(`sitter ${id} : 15 → 20 km, par ${ADMIN}, le 20`);
});
