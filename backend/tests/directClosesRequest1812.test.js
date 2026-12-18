// 18/12/2026 (BOB, accord de Daniel) — réservation directe payée → la demande correspondante se ferme ; annulée → rouvre.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
jest.mock('../src/services/paymentAlert0410', () => ({ alertBookingPaid: jest.fn() }));
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { matchRequest, coverage } = require('../src/services/directBookingClosesRequest1812');

let mongo; let Booking; let Post; let db; const oid = () => new mongoose.Types.ObjectId();
const OWNER = oid(); const REX = oid(); const MIA = oid();
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db; Booking = require('../src/models/Booking'); Post = require('../src/models/Post');
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
beforeEach(async () => {
  for (const c of ['posts', 'bookings', 'applications', 'owners']) await db.collection(c).deleteMany({});
  await db.collection('owners').insertOne({ _id: OWNER, email: 'o@x.io', name: 'O' });
});
const post = async (more = {}) => (await Post.collection.insertOne({ ownerId: OWNER, postType: 'request', status: 'open', hidden: false, serviceTypes: ['pet_sitting'], petIds: [REX], startDay: '2027-01-10', endDay: '2027-01-12', startDate: new Date('2027-01-10T09:00:00Z'), endDate: new Date('2027-01-12T09:00:00Z'), createdAt: new Date(), ...more })).insertedId;
const booking = async (more = {}) => {
  const b = new Booking({ ownerId: OWNER, sitterId: oid(), petIds: [REX], date: '2027-01-10', startDate: '2027-01-10T09:00:00.000Z', endDate: '2027-01-12T09:00:00.000Z', timeSlot: '09:00', serviceType: 'pet_sitting', pricing: { basePrice: 50 }, status: 'agreed', paymentStatus: 'pending', ...more });
  await b.save({ validateBeforeSave: false }); return b;
};
const pay = async (b) => { b.status = 'paid'; b.paymentStatus = 'paid'; await b.save({ validateBeforeSave: false }); };
const reserved = async (id, want) => {
  for (let i = 0; i < 40; i += 1) {
    const p = await Post.findById(id).lean(); const v = p.reservedBy && p.reservedBy.bookingId ? String(p.reservedBy.bookingId) : null;
    if (v === want) return v; await new Promise((r) => setTimeout(r, 25));
  }
  const p = await Post.findById(id).lean(); return p.reservedBy && p.reservedBy.bookingId ? String(p.reservedBy.bookingId) : null;
};

test('avant le paiement : ouverte ; au paiement : réservée ; annulée : rouverte', async () => {
  const id = await post(); const b = await booking();
  await new Promise((r) => setTimeout(r, 150)); expect(await reserved(id, null)).toBeNull();
  await pay(b); expect(await reserved(id, String(b._id))).toBe(String(b._id));
  expect((await Post.findById(id).lean()).status).toBe('open');
  b.status = 'cancelled'; b.paymentStatus = 'refunded'; await b.save({ validateBeforeSave: false });
  expect(await reserved(id, null)).toBeNull();
});
test('réservation chargée en entier (propriétaire, gardien, animaux), comme au vrai paiement', async () => {
  const id = await post(); const sitterId = oid();
  await db.collection('sitters').insertOne({ _id: sitterId, name: 'S', email: 's@x.io' });
  await db.collection('pets').insertOne({ _id: REX, petName: 'Rex', ownerId: OWNER });
  require('../src/models/Owner'); require('../src/models/Sitter'); require('../src/models/Pet');
  const { _id } = await booking({ sitterId });
  const b = await Booking.findById(_id).populate('ownerId').populate('sitterId').populate('petIds');
  expect(b.ownerId.name).toBe('O');
  await pay(b); expect(await reserved(id, String(_id))).toBe(String(_id));
  expect(String((await Post.findById(id).lean()).reservedBy.providerId)).toBe(String(sitterId));
});
test('payée puis service terminé : la demande reste réservée', async () => {
  const id = await post(); const b = await booking(); await pay(b); await reserved(id, String(b._id));
  b.status = 'completed'; await b.save({ validateBeforeSave: false }); await new Promise((r) => setTimeout(r, 150));
  expect(await reserved(id, String(b._id))).toBe(String(b._id));
});
test.each([
  ['autre propriétaire', { ownerId: oid() }], ['autres dates', { startDay: '2027-02-10', endDay: '2027-02-12' }],
  ['réservation trop courte', { endDay: '2027-01-20' }], ['autre service', { serviceTypes: ['dog_walking'] }],
  ['autre animal', { petIds: [MIA] }], ['dates à prévoir', { startDay: '', endDay: '', startDate: null, endDate: null }],
])('%s : la demande reste ouverte', async (_n, more) => {
  const id = await post(more); const b = await booking(); await pay(b);
  await new Promise((r) => setTimeout(r, 200)); expect(await reserved(id, null)).toBeNull();
});
test('réservation venue d\'une candidature : ce chemin ne touche à rien', async () => {
  const id = await post(); const b = await booking();
  await db.collection('applications').insertOne({ bookingId: b._id, postId: oid() }); await pay(b);
  await new Promise((r) => setTimeout(r, 200)); expect(await reserved(id, null)).toBeNull();
});
test('deux demandes possibles : une seule se ferme, la mieux couverte', async () => {
  const large = await post({ startDay: '2027-01-09' }); const exacte = await post();
  const b = await booking(); await pay(b);
  expect(await reserved(exacte, String(b._id))).toBe(String(b._id)); expect(await reserved(large, null)).toBeNull();
});
test('promenade du jour, sans type écrit sur la réservation', () => {
  const p = { serviceTypes: ['dog_walking'], startDay: '2027-01-10', endDay: '2027-01-10' };
  expect(matchRequest({ walkerId: oid(), startDate: '2027-01-10T17:00:00Z' }, [p])).toBe(p);
  expect(coverage({ startDate: 'x' }, p)).toBe(0); expect(matchRequest({}, null)).toBeNull();
});
