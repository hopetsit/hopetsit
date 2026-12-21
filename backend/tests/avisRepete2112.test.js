// 21/12 (ZOE, Daniel : « un propriétaire qui refait une garde avec le même gardien, que ça ne bugge pas ») —
// un avis par garde terminée : pas bloqué par l'avis de la garde précédente, jamais deux avis sur la même.
process.env.NODE_ENV = 'test'; process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'y');
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => ({})) }));
jest.mock('../src/services/loyaltyService', () => ({ recomputeSitterStatus: jest.fn(async () => ({})), recomputeWalkerStatus: jest.fn(async () => ({})) }));
let mockUser = null;
jest.mock('../src/middleware/auth', () => ({ requireAuth: (q, r, n) => { q.user = mockUser; n(); }, requireRole: () => (q, r, n) => n() }));
const express = require('express'); const request = require('supertest'); const mongoose = require('mongoose'); const { MongoMemoryServer } = require('mongodb-memory-server');
jest.setTimeout(120000);
let mongo; let app; let owner; let sitter; let walker; let Booking; let Review;
const day = (n) => new Date(Date.now() + n * 86400000);
beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } }); await mongoose.connect(mongo.getUri());
  const b = { password: 'MotDePasse2112!', verified: true };
  owner = await require('../src/models/Owner').create({ ...b, name: 'O', email: 'o2112@example.test' });
  sitter = await require('../src/models/Sitter').create({ ...b, name: 'S', email: 's2112@example.test' });
  walker = await require('../src/models/Walker').create({ ...b, name: 'W', email: 'w2112@example.test' });
  Booking = require('../src/models/Booking'); Review = require('../src/models/Review');
  app = express(); app.use(express.json()); app.use('/reviews', require('../src/routes/reviewRoutes'));
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => { await Booking.deleteMany({}); await Review.deleteMany({}); mockUser = { id: String(owner._id), role: 'owner' }; });
const booking = (o) => Booking.collection.insertOne({ ownerId: owner._id, sitterId: sitter._id, status: 'paid', paymentStatus: 'paid', ...o }).then((r) => String(r.insertedId));
const review = (extra = {}, who = sitter, role = 'sitter') => request(app).post('/reviews').send({ revieweeId: String(who._id), revieweeRole: role, rating: 5, comment: 'Parfait', ...extra });

test('garde 1 notée, garde 2 en cours : refusé (trop tôt ou déjà noté), garde 2 finie : 2e avis accepté', async () => {
  const b1 = await booking({ createdAt: day(-10), startDate: day(-9), endDate: day(-8), status: 'completed' });
  expect((await review({ bookingId: b1 })).status).toBe(201);
  const b2 = await booking({ createdAt: day(-1), startDate: day(-0.5), endDate: day(1), confirmationStatus: 'in_progress' });
  expect((await review({ bookingId: b2 })).body.code).toBe('REVIEW_TOO_EARLY');
  await Booking.collection.updateOne({ _id: new mongoose.Types.ObjectId(b2) }, { $set: { confirmationStatus: 'confirmed', handover: { returnOwnerConfirmedAt: new Date() } } });
  expect((await review({ bookingId: b2 })).status).toBe(201);
  expect((await review({ bookingId: b2 })).status).toBe(409); // jamais deux avis sur la même garde
  expect(await Review.countDocuments({ reviewerId: owner._id })).toBe(2);
});

test('sans réservation précisée : la garde finie pas encore notée est retenue (avant : « déjà noté »)', async () => {
  const b1 = await booking({ createdAt: day(-10), endDate: day(-8), status: 'completed' });
  const b2 = await booking({ createdAt: day(-3), endDate: day(-2), status: 'completed' });
  expect((await review({ bookingId: b2 })).status).toBe(201);
  const r = await review();
  expect(r.status).toBe(201);
  expect(String(r.body.review ? r.body.review.bookingId : (await Review.findOne({ bookingId: b1 }).lean() || {}).bookingId)).toBe(b1);
  expect((await review()).status).toBe(409); // tout est noté
});

test('même propriétaire : l\'avis du gardien ne bloque pas celui du promeneur, et inversement', async () => {
  await booking({ createdAt: day(-5), endDate: day(-4), status: 'completed' });
  await booking({ sitterId: null, walkerId: walker._id, createdAt: day(-3), endDate: day(-2), status: 'completed' });
  expect((await review()).status).toBe(201);
  expect((await review({}, walker, 'walker')).status).toBe(201);
});
