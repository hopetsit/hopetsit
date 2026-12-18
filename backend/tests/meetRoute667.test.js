// 667 (BOB, 18/12) — l'itinéraire vers le lieu de SA rencontre gratuite est gratuit ; rien d'autre ne s'ouvre.
process.env.NODE_ENV = 'test';
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let PreMeet; let allowed;
const oid = () => new mongoose.Types.ObjectId();
const NOW = Date.parse('2026-12-18T10:00:00Z');
const H = 3600 * 1000;
const PARC = { lat: 48.8796, lng: 2.3090 };
const mk = (extra = {}) => PreMeet.create({ conversationId: oid(), ownerId: oid(), providerId: oid(), providerRole: 'sitter', proposedBy: 'owner',
  status: 'ACCEPTED', startAt: new Date(NOW + 24 * H), durationMin: 30, placeLabel: 'Parc Monceau', ...PARC, ...extra });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  PreMeet = require('../src/models/PreMeet667');
  ({ meetRouteAllowed: allowed } = require('../src/utils/meetRoute667'));
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
afterEach(() => { delete process.env.MEET_ROUTE_667; });

test('propriétaire et prestataire de la rencontre : oui ; un tiers : non', async () => {
  const m = await mk();
  expect(await allowed({ userId: m.ownerId, toLat: PARC.lat, toLng: PARC.lng, now: NOW })).toBe(true);
  expect(await allowed({ userId: m.providerId, toLat: PARC.lat, toLng: PARC.lng, now: NOW })).toBe(true);
  expect(await allowed({ userId: oid(), toLat: PARC.lat, toLng: PARC.lng, now: NOW })).toBe(false);
});
test('seulement vers le lieu de la rencontre (80 m), pas ailleurs', async () => {
  const m = await mk();
  expect(await allowed({ userId: m.ownerId, toLat: PARC.lat + 0.0005, toLng: PARC.lng, now: NOW })).toBe(true); // ~55 m
  expect(await allowed({ userId: m.ownerId, toLat: PARC.lat + 0.01, toLng: PARC.lng, now: NOW })).toBe(false); // ~1,1 km
  expect(await allowed({ userId: m.ownerId, toLat: NaN, toLng: PARC.lng, now: NOW })).toBe(false);
});
test('proposée : oui ; annulée, refusée, expirée : non', async () => {
  for (const [status, ok] of [['PENDING', true], ['RESCHEDULE_PROPOSED', true], ['CANCELLED', false], ['DECLINED', false], ['EXPIRED', false], ['COMPLETED', false]]) {
    const m = await mk({ status });
    expect([status, await allowed({ userId: m.ownerId, toLat: PARC.lat, toLng: PARC.lng, now: NOW })]).toEqual([status, ok]);
  }
});
test('jusqu’à 3 heures après la fin, plus ensuite', async () => {
  const m = await mk({ startAt: new Date(NOW - 2 * H) });
  expect(await allowed({ userId: m.ownerId, toLat: PARC.lat, toLng: PARC.lng, now: NOW })).toBe(true);
  const old = await mk({ startAt: new Date(NOW - 5 * H) });
  expect(await allowed({ userId: old.ownerId, toLat: PARC.lat, toLng: PARC.lng, now: NOW })).toBe(false);
});
test('lieu écrit à la main (sans position) : jamais ; coupe-circuit : non', async () => {
  const soon = await mk({ lat: null, lng: null, startAt: new Date(NOW + 2 * H) });
  expect(await allowed({ userId: soon.ownerId, toLat: PARC.lat, toLng: PARC.lng, now: NOW })).toBe(false);
  const n = await mk(); process.env.MEET_ROUTE_667 = 'off';
  expect(await allowed({ userId: n.ownerId, toLat: PARC.lat, toLng: PARC.lng, now: NOW })).toBe(false);
});
