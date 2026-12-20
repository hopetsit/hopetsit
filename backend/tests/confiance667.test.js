// 667 — avis seulement après une garde payée et terminée ; signalement « paiement hors de l'app » sans copie du message.
process.env.NODE_ENV = 'test'; process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'y');
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => ({})) }));
jest.mock('../src/services/loyaltyService', () => ({ recomputeSitterStatus: jest.fn(async () => ({})), recomputeWalkerStatus: jest.fn(async () => ({})) }));
let mockUser = null;
jest.mock('../src/middleware/auth', () => ({ requireAuth: (q, r, n) => { q.user = mockUser; n(); }, requireRole: () => (q, r, n) => n() }));
const express = require('express'); const request = require('supertest'); const mongoose = require('mongoose'); const { MongoMemoryServer } = require('mongodb-memory-server');
jest.setTimeout(120000);
let mongo; let app; let owner; let sitter; let Booking; let Review; let Report; const day = (n) => new Date(Date.now() + n * 86400000);
beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } }); await mongoose.connect(mongo.getUri());
  const b = { password: 'MotDePasse667!', verified: true };
  owner = await require('../src/models/Owner').create({ ...b, name: 'O', email: 'o667@example.test' });
  sitter = await require('../src/models/Sitter').create({ ...b, name: 'S', email: 's667@example.test' });
  require('../src/models/Walker'); Booking = require('../src/models/Booking'); Review = require('../src/models/Review'); Report = require('../src/models/Report');
  app = express(); app.use(express.json()); app.use('/reviews', require('../src/routes/reviewRoutes')); app.use('/reports', require('../src/routes/reportRoutes'));
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => { await Booking.deleteMany({}); await Review.deleteMany({}); mockUser = { id: String(owner._id), role: 'owner' }; });
const booking = (o) => Booking.collection.insertOne({ ownerId: owner._id, sitterId: sitter._id, status: 'paid', paymentStatus: 'paid', createdAt: new Date(), ...o });
const review = () => request(app).post('/reviews').send({ revieweeId: String(sitter._id), revieweeRole: 'sitter', rating: 5, comment: 'Parfait' });
test('aucune réservation ; pas payée ; remboursée : refusé', async () => {
  expect((await review()).status).toBe(400);
  await booking({ status: 'agreed', paymentStatus: 'pending', endDate: day(-2) }); expect((await review()).status).toBe(400);
  await booking({ status: 'completed', paymentStatus: 'refunded', endDate: day(-2) }); expect((await review()).status).toBe(400);
});
test('21/12 — retour confirmé avant l’heure de fin prévue : avis accepté (essai de Daniel)', async () => {
  await booking({ startDate: day(-0.01), endDate: day(0.05), confirmationStatus: 'confirmed', serviceEndedAt: new Date(), ownerConfirmedAt: new Date(), payoutStatus: 'completed', handover: { returnOwnerConfirmedAt: new Date() } });
  expect((await review()).status).toBe(201);
});
test('21/12 — garde commencée, pas rendue, avant la fin : toujours refusé', async () => {
  await booking({ startDate: day(-0.01), endDate: day(0.05), confirmationStatus: 'in_progress', serviceStartedAt: new Date() });
  expect((await review()).body.code).toBe('REVIEW_TOO_EARLY');
});
test('payée mais pas terminée : refusé ; terminée : accepté, « vérifié », une seule fois', async () => {
  await booking({ startDate: day(1), endDate: day(3) }); const early = await review();
  expect(early.status).toBe(400); expect(early.body.code).toBe('REVIEW_TOO_EARLY');
  await booking({ startDate: day(-4), endDate: day(-2) }); expect((await review()).status).toBe(201);
  const l = await request(app).get(`/reviews?revieweeId=${sitter._id}&revieweeRole=sitter`); expect(l.body.reviews[0].verifiedBooking).toBe(true);
  expect((await review()).status).toBe(409);
});
test('signalement hors app : reçu, sans copie du message, bon rôle', async () => {
  mockUser = { id: String(new mongoose.Types.ObjectId()), role: 'walker' };
  const r = await request(app).post('/reports').send({ targetType: 'message', targetId: String(new mongoose.Types.ObjectId()), reason: 'off_platform', snapshot: 'on se paie en liquide ?' });
  expect(r.status).toBe(201); expect(await Report.findById(r.body.report._id).lean()).toMatchObject({ reason: 'off_platform', reporterRole: 'walker', snapshot: '' });
});
