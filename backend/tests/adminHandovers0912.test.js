// 09/12/2026 — onglet admin « Remises de l'animal » : GET /admin/handovers (historique remise / rendu).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, res, next) => {
    const id = req.headers['x-test-user'];
    if (!id) return res.status(401).json({ error: 'auth' });
    req.user = { id, role: req.headers['x-test-role'] || 'owner' };
    return next();
  },
  requireRole: (...roles) => (req, res, next) => (roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'forbidden' })),
  requireVerifiedEmail: (req, res, next) => next(),
  attachUserFromToken: (req, res, next) => next(),
  attachOwnerFromToken: (req, res, next) => next(),
  optionalAuth: (req, res, next) => next(),
}));
const MAILS = [];
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async (to, subject) => { MAILS.push({ to, subject }); return { messageId: 'mock' }; }), sendTemplateEmail: jest.fn(async () => ({})) };
});
const PUSHES = [];
jest.mock('../src/config/firebaseAdmin', () => ({
  messaging: () => ({
    send: jest.fn(),
    sendEachForMulticast: jest.fn(async (m) => { PUSHES.push(m); return { successCount: m.tokens.length, failureCount: 0, responses: m.tokens.map(() => ({ success: true })) }; }),
  }),
}));
jest.mock('../src/sockets', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0) }));
jest.mock('../src/sockets/emitter', () => ({
  emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0), emitToConversation: jest.fn(), emitChatMessage: jest.fn(),
  isUserOnline: jest.fn(async () => false), isConversationOpenFor: jest.fn(async () => false), touchConversationOpen: jest.fn(async () => {}),
  buildPresenceIndex: jest.fn(async () => new Map()), isIdentityOnline: jest.fn(() => false),
}));

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const ADMIN = { 'x-test-user': 'admin1', 'x-test-role': 'admin' };
const PASS = 'MotDePasseTest2711!';
const NOW = Date.now(); // les routes admin lisent l'heure réelle
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let mongo; let app; let Owner; let Sitter; let Walker;
const S = {};
const dev = (token, platform = 'ios', appBuild = 657) => ({ fcmTokens: [token], fcmDevices: [{ token, platform, appBuild, at: new Date(NOW - 3600000) }] });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  const Booking = require('../src/models/Booking');
  const base = { password: PASS, city: 'Zone test', country: 'FR', currency: 'EUR', verified: true, appLocale: 'fr', acceptedTerms: true };
  S.o = await Owner.create({ ...base, name: 'Claire Proprio', email: 'ho0912-claire@example.test' });
  S.s = await Sitter.create({ ...base, name: 'Paul Gardien', email: 'ho0912-paul@example.test' });
  S.t = await Owner.create({ ...base, name: 'Test', email: 'dadaciao84+testowner@gmail.com' });
  const now = Date.now();
  const mk = (extra) => new Booking({ ownerId: S.o._id, sitterId: S.s._id, timeSlot: '09:00-18:00', startDate: '2026-12-10', endDate: '2026-12-12', status: 'paid', paymentStatus: 'paid', paidAt: new Date(now - 3600e3), ...extra }).save({ validateBeforeSave: false });
  S.b1 = await mk({ handover: { pickupProviderAt: new Date(now - 1800e3), pickupLat: 48.85, pickupLng: 2.35 } });
  S.b2 = await mk({ handover: { pickupProviderAt: new Date(now - 7200e3), returnProviderAt: new Date(now - 600e3) } });
  S.b3 = await mk({ ownerId: S.t._id });
  S.old = await mk({ paidAt: new Date(now - 400 * 86400e3) });
  app = express(); app.use(express.json());
  app.use('/admin', require('../src/routes/adminRoutes'));
}, 120000);

afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });

test('historique : états, personnes, chronologie, test signalé, période respectée', async () => {
  const r = await request(app).get('/admin/handovers?days=180').set(ADMIN);
  expect(r.status).toBe(200);
  expect(r.body.total).toBe(3);
  expect(r.body.real).toBe(2);
  const byId = new Map(r.body.items.map((x) => [String(x._id), x]));
  const a = byId.get(String(S.b1._id));
  expect(a.state).toBe('with_provider');
  expect(a.owner.email).toBe('ho0912-claire@example.test');
  expect(a.provider.name).toBe('Paul Gardien');
  expect(a.timeline.map((x) => x.step)).toEqual(['planned', 'picked_up']);
  expect(a.handover.pickupLat).toBe(48.85);
  expect(byId.get(String(S.b2._id)).state).toBe('returned_waiting_owner');
  expect(byId.get(String(S.b3._id)).test).toBe(true);
  expect(byId.has(String(S.old._id))).toBe(false);
  expect(r.body.counts).toEqual({ with_provider: 1, returned_waiting_owner: 1 });
});

test('réservé à l\'admin', async () => {
  const r = await request(app).get('/admin/handovers').set({ 'x-test-user': 'u1', 'x-test-role': 'owner' });
  expect(r.status).toBe(403);
});
