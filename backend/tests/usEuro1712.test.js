// 17/12 — 7 profils américains restés en euros : corrigés une seule fois, sans toucher aux montants ni aux autres comptes.
process.env.NODE_ENV = 'test';
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
jest.setTimeout(120000);
const { runFixUsEuro1712, US_EURO_1712 } = require('../src/scripts/fixCountryCurrency618');
const log = { info: () => {}, error: (m, e) => { throw e || new Error(m); } };
let mongo; let db; const O = (s) => new mongoose.Types.ObjectId(s);
beforeAll(async () => { mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } }); await mongoose.connect(mongo.getUri()); db = mongoose.connection.db; }, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
test('corrige la liste, garde les montants, épargne les autres et ne repasse jamais', async () => {
  const [o1, o2] = US_EURO_1712.owner; const [s1, s2, s3] = US_EURO_1712.sitter; const [w1, w2] = US_EURO_1712.walker;
  const us = { country: 'US', currency: 'EUR' };
  await db.collection('owners').insertMany([{ _id: O(o1), ...us, language: 'fr' }, { _id: O(o2), country: 'FR', currency: 'EUR' }, { _id: O(), ...us, name: 'hors liste' }]);
  await db.collection('sitters').insertMany([
    { _id: O(s1), ...us, walletBalance: 0, walletCurrency: 'EUR', servicePricing: { homeVisit: { basePrice: 20, currency: 'EUR' }, longStay: { basePrice: null, currency: 'EUR' } } },
    { _id: O(s2), ...us, walletBalance: 12, walletCurrency: 'EUR' }, { _id: O(s3), ...us }]);
  await db.collection('walkers').insertMany([{ _id: O(w1), ...us, walkRates: [{ durationMinutes: 30, basePrice: 15, currency: 'EUR' }] }, { _id: O(w2), ...us }]);
  await db.collection('bookings').insertOne({ sitterId: O(s3), pricing: { currency: 'EUR', totalPrice: 50 } });
  await runFixUsEuro1712(db, log);
  const get = (c, id) => db.collection(c).findOne({ _id: O(id) });
  expect(await get('owners', o1)).toMatchObject({ currency: 'USD', language: 'fr' });
  expect((await get('owners', o2)).currency).toBe('EUR');
  expect((await db.collection('owners').findOne({ name: 'hors liste' })).currency).toBe('EUR');
  expect(await get('sitters', s1)).toMatchObject({ currency: 'USD', walletCurrency: 'USD', servicePricing: { homeVisit: { basePrice: 20, currency: 'USD' }, longStay: { basePrice: null, currency: 'USD' } } });
  expect((await get('sitters', s2)).currency).toBe('EUR'); // solde en euros : à traiter à la main
  expect((await get('sitters', s3)).currency).toBe('EUR'); // a une réservation
  expect(await get('walkers', w1)).toMatchObject({ currency: 'USD', walkRates: [{ durationMinutes: 30, basePrice: 15, currency: 'USD' }] });
  expect((await db.collection('bookings').findOne({})).pricing).toEqual({ currency: 'EUR', totalPrice: 50 });
  const m = await db.collection('migrations').findOne({ _id: 'v1712_us_euro_fix' });
  expect(m.stats.corrected).toHaveLength(4); expect(m.stats.skipped).toHaveLength(3);
  await db.collection('owners').updateOne({ _id: O(o1) }, { $set: { currency: 'EUR' } });
  await runFixUsEuro1712(db, log);
  expect((await get('owners', o1)).currency).toBe('EUR'); // une seule fois
});
