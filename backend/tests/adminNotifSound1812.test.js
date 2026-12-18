// 18/12/2026 (BOB) — grenouille → son HoPetSit pour les profils existants, avec sauvegarde et retour. Base en mémoire.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, res, next) => { const role = req.headers['x-test-role']; if (!role) return res.status(401).json({ error: 'auth' }); req.user = { id: 'a', role }; return next(); },
  requireRole: (...roles) => (req, res, next) => (roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'forbidden' })),
  optionalAuth: (req, res, next) => next(),
}));
jest.mock('../src/middleware/auditAdmin', () => ({ auditAdmin: (req, res, next) => next() }));
const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let db;
const ADMIN = { 'x-test-role': 'admin' };
const URL = '/admin/notif-sound-1812';
const CONFIRM = { confirm: 'grenouille-vers-hopetsit' };
const COLLS = ['owners', 'sitters', 'walkers'];
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db;
  app = express(); app.use(express.json());
  app.use(URL, require('../src/routes/adminNotifSound1812'));
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
beforeEach(async () => {
  for (const c of COLLS) {
    await db.collection(c).deleteMany({});
    await db.collection(c).insertMany([
      { name: 'grenouille', email: `g@${c}.test`, notificationPrefs: { sound: 'frog', categories: { friends: false } }, updatedAt: new Date(0) },
      { name: 'chat', email: `m@${c}.test`, notificationPrefs: { sound: 'meow' } },
      { name: 'silence', email: `s@${c}.test`, notificationPrefs: { sound: 'silent' } },
      { name: 'rien', email: `r@${c}.test` },
    ]);
  }
});
const sound = async (c, name) => (await db.collection(c).findOne({ name })).notificationPrefs?.sound;

test('réservé à l\'admin, et confirmation obligatoire', async () => {
  await request(app).get(URL).expect(401);
  await request(app).post(`${URL}/switch`).set({ 'x-test-role': 'owner' }).send(CONFIRM).expect(403);
  await request(app).post(`${URL}/switch`).set(ADMIN).send({}).expect(400);
  expect(await sound('owners', 'grenouille')).toBe('frog');
});

test('seules les grenouilles changent ; les autres réglages et la date restent', async () => {
  const before = await request(app).get(URL).set(ADMIN).expect(200);
  expect(before.body.counts.owner).toEqual({ frog: 1, meow: 1, silent: 1, aucun: 1 });
  const r = await request(app).post(`${URL}/switch`).set(ADMIN).send(CONFIRM).expect(200);
  expect(r.body).toMatchObject({ changed: 3, failed: [] });
  for (const c of COLLS) {
    expect(await sound(c, 'grenouille')).toBe('default');
    expect(await sound(c, 'chat')).toBe('meow');
    expect(await sound(c, 'silence')).toBe('silent');
    expect(await sound(c, 'rien')).toBeUndefined();
    const d = await db.collection(c).findOne({ name: 'grenouille' });
    expect(d.notificationPrefs.categories.friends).toBe(false);
    expect(d.updatedAt).toEqual(new Date(0));
  }
  expect((await request(app).post(`${URL}/switch`).set(ADMIN).send(CONFIRM)).body.changed).toBe(0);
});

test('retour arrière : la sauvegarde remet la grenouille, sauf si un autre son a été choisi depuis', async () => {
  const { body } = await request(app).post(`${URL}/switch`).set(ADMIN).send(CONFIRM).expect(200);
  await db.collection('walkers').updateOne({ name: 'grenouille' }, { $set: { 'notificationPrefs.sound': 'bark' } });
  const r = await request(app).post(`${URL}/restore`).set(ADMIN).send({ ids: body.ids }).expect(200);
  expect(r.body.restored).toBe(2);
  expect(await sound('owners', 'grenouille')).toBe('frog');
  expect(await sound('walkers', 'grenouille')).toBe('bark');
});
