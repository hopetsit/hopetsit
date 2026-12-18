// 667 — « Paiement confirmé » : une seule fois, même si webhook et confirmation écrivent au même instant, et dans la langue du propriétaire.
process.env.NODE_ENV = 'test';
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
jest.setTimeout(120000);
let mongo; let Message; let Owner; let svc;
const oid = () => new mongoose.Types.ObjectId();
beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Message = require('../src/models/Message'); Owner = require('../src/models/Owner');
  svc = require('../src/services/paymentChatMessages667');
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
const setup = async (owner = {}, currency = 'USD') => {
  const ownerId = (await Owner.collection.insertOne({ name: 'X', ...owner })).insertedId;
  return { ownerId, conversation: { _id: oid() }, booking: { _id: oid(), pricing: { currency } }, intentId: `int_${oid()}` };
};

test('cinq écritures simultanées : deux messages, un seul gagnant', async () => {
  const a = await setup({ appLocale: 'en' });
  const r = await Promise.all([1, 2, 3, 4, 5].map(() => svc.postPaymentMessages667(a)));
  expect(r.filter((x) => x.created)).toHaveLength(1);
  const m = await Message.find({ conversationId: a.conversation._id }).lean();
  expect(m.map((x) => x.metadata.kind).sort()).toEqual(['payment_confirmed', 'rendezvous_prompt']);
  expect((await svc.postPaymentMessages667(a)).created).toBe(false);
});
test('propriétaire américain sans langue enregistrée : anglais, aucun mot français', async () => {
  const a = await setup({ country: 'US' });
  const r = await svc.postPaymentMessages667(a);
  expect(r.messages.map((m) => m.body).join(' ')).toMatch(/Payment confirmed.*Hello!/s);
  expect(r.messages.map((m) => m.body).join(' ')).not.toMatch(/Paiement|Bonjour/);
});
test('langue : app, puis profil, puis pays, puis devise', () => {
  expect(svc.langOf({ appLocale: 'pl', language: 'French' })).toBe('pl');
  expect(svc.langOf({ language: 'English, Español', country: 'US' })).toBe('en');
  expect(svc.langOf({ country: 'KR' })).toBe('ko');
  expect(svc.langOf({}, 'USD')).toBe('en');
  expect(svc.langOf(null, 'EUR')).toBe('fr');
});
test('une autre réservation de la même conversation garde ses propres messages', async () => {
  const a = await setup({ appLocale: 'fr' }, 'EUR');
  await svc.postPaymentMessages667(a);
  const r = await svc.postPaymentMessages667({ ...a, booking: { _id: oid(), pricing: { currency: 'EUR' } }, intentId: 'int_b' });
  expect(r.created).toBe(true);
  expect(await Message.countDocuments({ conversationId: a.conversation._id })).toBe(4);
});
test('neuf langues complètes', () => { for (const k of svc.KINDS) expect(Object.keys(svc.BODY[k]).sort()).toEqual(['de', 'en', 'es', 'fr', 'it', 'ja', 'ko', 'pl', 'pt']); });
