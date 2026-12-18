// 667 — page Rendez-vous de l'admin : étapes, réservation ensuite, fuite possible, comptes de test exclus, pas de message privé.
process.env.NODE_ENV = 'test'; process.env.JWT_SECRET = 'x'.repeat(64);
jest.mock('../src/middleware/auth', () => ({ requireAuth: (q, r, n) => n(), requireRole: () => (q, r, n) => n() }));
const express = require('express'); const request = require('supertest'); const mongoose = require('mongoose'); const { MongoMemoryServer } = require('mongodb-memory-server');
jest.setTimeout(120000); let mongo; let app; const H = 3600000; const D = 24 * H; const C = (n) => require(`../src/models/${n}`);
beforeAll(async () => { mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } }); await mongoose.connect(mongo.getUri()); app = express(); app.use('/a', require('../src/routes/adminPreMeet667')); }, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
test('tout est rangé une seule fois et bien compté', async () => {
  const ins = async (n, d) => (await C(n).collection.insertOne(d)).insertedId; let k = 0;
  const pair = async (o = {}) => { k += 1; return { ownerId: await ins('Owner', { name: `O${k}`, email: o.email || `o${k}@gmail.com`, city: 'Dallas' }), providerId: await ins('Sitter', { name: `S${k}`, email: `s${k}@gmail.com` }) }; };
  const meet = async (p, o) => ins('PreMeet667', { ...p, providerRole: 'sitter', proposedBy: 'owner', turn: '', conversationId: new mongoose.Types.ObjectId(), durationMin: 30, tz: 'America/Chicago', placeLabel: 'Klyde Warren Park', note: 'SECRET', createdAt: new Date(Date.now() - 20 * D), outcome: '', active: false, ...o });
  const now = Date.now(); const paid = await pair();
  await meet(paid, { status: 'ACCEPTED', startAt: new Date(now - 10 * D) });
  await ins('Booking', { ownerId: paid.ownerId, sitterId: paid.providerId, paymentStatus: 'paid', paidAt: new Date(now - 9 * D), createdAt: new Date(now - 9 * D), pricing: { totalPrice: 192, currency: 'USD' } });
  await meet(await pair(), { status: 'ACCEPTED', startAt: new Date(now - 10 * D) });                        // fuite possible
  await meet(await pair(), { status: 'NO_SHOW', outcome: 'postponed', startAt: new Date(now - 10 * D) });    // reportée : pas une fuite
  await meet(await pair(), { status: 'ACCEPTED', startAt: new Date(now + 2 * D) });
  await meet(await pair(), { status: 'PENDING', turn: 'provider', startAt: new Date(now + 2 * D), createdAt: new Date() });
  await meet(await pair(), { status: 'DECLINED', startAt: new Date(now + 2 * D) });
  await meet(await pair({ email: 'x+test@gmail.com' }), { status: 'ACCEPTED', startAt: new Date(now + D) });
  const r = await request(app).get('/a'); expect(r.status).toBe(200);
  expect(r.body.counters).toMatchObject({ upcoming: 1, waiting: 1, past: 3, cancelled: 1, accepted: 4, bookedAfter: 1, leak7: 1, proposedToday: 1, offAppReports: 0 });
  expect(r.body.excludedTest).toBe(1); expect(r.body.items).toHaveLength(6); expect(JSON.stringify(r.body)).not.toMatch(/SECRET|@gmail/);
  expect(r.body.items.find((x) => x.booking)).toMatchObject({ booking: { total: 192, currency: 'USD' }, leak: false });
});
