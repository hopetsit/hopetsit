// 18/12/2026 (BOB) — un gardien ou promeneur bloqué par l'admin, ou bloqué entre les deux personnes, ne sort plus
// de « près de toi ». Vraies fonctions, base Mongo en mémoire.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let db; const oid = () => new mongoose.Types.ObjectId();
const ME = oid(); const MY_SITTER = oid();
const PARIS = { type: 'Point', coordinates: [2.35, 48.85], city: 'Paris' };
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db;
  for (const m of ['Owner', 'Sitter', 'Walker', 'Block']) await require(`../src/models/${m}`).init();
  app = express();
  app.use((req, res, next) => { if (req.headers['x-me']) req.user = { id: String(ME), role: 'owner' }; next(); });
  app.get('/sitters', require('../src/controllers/sitterController').findNearbySitters);
  app.get('/walkers', require('../src/controllers/walkerController').findNearbyWalkers || require('../src/controllers/walkerController').getNearbyWalkers);
  await db.collection('owners').insertOne({ _id: ME, name: 'Moi', email: 'moi@x.io', city: 'Paris', status: 'active' });
  for (const c of ['sitters', 'walkers']) {
    const mk = (name, more = {}) => ({ _id: oid(), name, email: `${name}@${c}.io`, status: 'active', verified: true, city: 'Paris', location: PARIS, ...more });
    const rows = [mk('Ouvert'), mk('Banni', { status: 'banned' }), mk('Suspendu', { status: 'suspended' }), mk('MaBloque'), mk('JeBloque'),
      mk('BanniSansPosition', { status: 'banned', location: undefined })];
    await db.collection(c).insertMany(rows, { ignoreUndefined: true });
    const model = c === 'sitters' ? 'Sitter' : 'Walker'; const id = (n) => rows.find((r) => r.name === n)._id;
    await db.collection('blocks').insertMany([
      { blockerId: id('MaBloque'), blockerModel: model, blockedId: ME, blockedModel: 'Owner' },
      { blockerId: ME, blockerModel: 'Owner', blockedId: id('JeBloque'), blockedModel: model },
    ]);
  }
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });

describe.each(['sitters', 'walkers'])('/%s près de moi', (c) => {
  const names = async (me) => {
    const r = await request(app).get(`/${c}`).query({ lat: 48.85, lng: 2.35, radiusInMeters: 50000 }).set(me ? { 'x-me': '1' } : {}).expect(200);
    return (r.body[c] || r.body).map((x) => x.name).sort();
  };
  test('connecté : seul le compte ouvert et non bloqué sort', async () => { expect(await names(true)).toEqual(['Ouvert']); });
  test('visiteur : jamais un compte banni ou suspendu', async () => { expect(await names(false)).toEqual(['JeBloque', 'MaBloque', 'Ouvert']); });
});
