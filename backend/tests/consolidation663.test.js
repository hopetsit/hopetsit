// 663 (consolidation, 12/12/2026) — point 2 : au paiement, le message SYSTÈME du fil (« ✅ Paiement confirmé… »,
// « Discutons ici… ») ne déclenche plus sa propre notification « Nouveau message » : le push dédié
// booking_paid / booking_paid_owner suffit. Le message reste dans la conversation et dans les non-lus.
// VRAI contrôleur webhook, VRAIE base en mémoire ; notifications, sockets, e-mail simulés.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'c');

const mockSent = [];
jest.mock('../src/services/airwallexService', () => {
  const actual = jest.requireActual('../src/services/airwallexService');
  return { ...actual, constructWebhookEvent: jest.fn((body) => body) };
});
jest.mock('../src/services/notificationSender', () => ({
  sendNotification: jest.fn(async (p) => { mockSent.push(p); return { notificationId: 'n', bell: true, push: 'sent', email: 'sent' }; }),
}));
jest.mock('../src/services/emailService', () => ({ sendEmail: jest.fn(async () => ({ messageId: 'mock' })), sendTemplatedEmail: jest.fn(async () => ({})) }));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/sockets', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0) }));
jest.mock('../src/sockets/emitter', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0), isUserOnline: jest.fn(async () => false), isConversationOpenFor: jest.fn(async () => false) }));
jest.mock('../src/services/metaCapi0611', () => ({ bookingPaid: jest.fn(async () => ({ sent: false })) }));

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(120000);
const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
let mongo; let Booking; let Message; let Conversation; let hook; let ownerId; let walkerId; let seq = 0;
const resMock = () => { const r = { statusCode: 200, body: null }; r.status = (c) => { r.statusCode = c; return r; }; r.json = (b) => { r.body = b; return r; }; return r; };
const deliver = async (event) => { const res = resMock(); await hook.handleAirwallexWebhook({ body: event, headers: {} }, res); return res; };
const evt = (pi, amount = 12) => ({ id: `evt_663_${Date.now()}_${seq += 1}`, name: 'payment_intent.succeeded', data: { id: pi, amount, currency: 'EUR', metadata: {} } });
const mkBooking = (extra = {}) => Booking.create({
  ownerId, walkerId, date: inDays(10), startDate: inDays(10), timeSlot: '10:30', serviceType: 'dog_walking',
  status: 'agreed', paymentStatus: 'pending', paymentProvider: 'airwallex',
  pricing: { basePrice: 10, totalPrice: 12, commission: 2, netPayout: 10, commissionRate: 0.2, currency: 'EUR' }, ...extra,
});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const waitFor = async (fn) => { for (let i = 0; i < 60; i += 1) { if (await fn()) return; await wait(50); } };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  const Owner = require('../src/models/Owner'); const Walker = require('../src/models/Walker');
  Booking = require('../src/models/Booking'); Message = require('../src/models/Message'); Conversation = require('../src/models/Conversation');
  require('../src/models/Pet'); require('../src/models/Sitter');
  await Promise.all([require('../src/models/ProcessedWebhook').init(), Booking.init(), require('../src/models/WalletTransaction').init()]);
  hook = require('../src/controllers/airwallexWebhookController');
  ownerId = (await Owner.collection.insertOne({ name: 'Camille Durand', email: 'camille663c@example.test', city: 'Zone test', currency: 'EUR' })).insertedId;
  walkerId = (await Walker.collection.insertOne({ name: 'Paul Martin', email: 'paul663c@example.test', city: 'Zone test', walletBalance: 0 })).insertedId;
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { mockSent.length = 0; });
afterEach(() => { delete process.env.SYSTEM_CHAT_PUSH_663; });

describe('point 2 — paiement : une seule notification par partie', () => {
  test('booking_paid + booking_paid_owner, AUCUN « Nouveau message » ; message système dans le fil et non lu', async () => {
    const b = await mkBooking({ airwallexPaymentIntentId: 'int_663_one' });
    const r = await deliver(evt('int_663_one'));
    expect(r.statusCode).toBe(200);
    await waitFor(async () => mockSent.some((p) => p.type === 'booking_paid'));
    await wait(300);
    const types = mockSent.map((p) => `${p.type}:${p.role}`).sort();
    expect(types).toContain('booking_paid:walker');
    expect(types).toContain('booking_paid_owner:owner');
    expect(mockSent.filter((p) => p.type === 'NEW_MESSAGE')).toHaveLength(0);
    const sys = await Message.find({ 'metadata.bookingId': String(b._id), senderRole: 'system' }).lean();
    expect(sys.map((m) => m.metadata.kind).sort()).toEqual(['payment_confirmed', 'rendezvous_prompt']);
    // point 8 — chaque bulle porte la réservation ET son créneau (deux réservations entre les mêmes comptes se distinguent)
    for (const m of sys) {
      expect(m.metadata).toMatchObject({ bookingId: String(b._id), timeSlot: '10:30', serviceType: 'dog_walking' });
      expect(m.metadata.startDate).toBe(new Date(b.startDate).toISOString());
    }
    const conv = await Conversation.findById(sys[0].conversationId).lean();
    expect(conv.sitterUnreadCount).toBeGreaterThanOrEqual(1); // toujours compté dans les non-lus
    expect(conv.ownerUnreadCount).toBeGreaterThanOrEqual(1);
  });

  test('coupe-circuit SYSTEM_CHAT_PUSH_663=off : la notification « Nouveau message » repart comme avant', async () => {
    process.env.SYSTEM_CHAT_PUSH_663 = 'off';
    const walker2 = (await require('../src/models/Walker').collection.insertOne({ name: 'Léa', email: 'lea663c@example.test', city: 'Zone test', walletBalance: 0 })).insertedId;
    await mkBooking({ airwallexPaymentIntentId: 'int_663_two', walkerId: walker2 });
    await deliver(evt('int_663_two'));
    await waitFor(async () => mockSent.some((p) => p.type === 'NEW_MESSAGE'));
    expect(mockSent.filter((p) => p.type === 'NEW_MESSAGE').length).toBeGreaterThanOrEqual(1);
  });
});

describe('point 6 — messages automatiques plafonnés au rayon d’alerte (100 km)', () => {
  const DIST = require('../src/utils/applicationDistance1610');
  afterEach(() => { delete process.env.APPLY_MAX_KM; delete process.env.AUTO_MSG_RADIUS_663; });
  test('limite de candidature 250 km → relances à 100 km ; limite 80 → 80 ; pas de limite (0) → 100', () => {
    expect(DIST.maxKm()).toBe(250);
    expect(DIST.autoMessageMaxKm()).toBe(100);
    process.env.APPLY_MAX_KM = '80';
    expect(DIST.autoMessageMaxKm()).toBe(80);
    process.env.APPLY_MAX_KM = '0';
    expect(DIST.autoMessageMaxKm()).toBe(100);
  });
  test('coupe-circuit AUTO_MSG_RADIUS_663=off : la limite de candidature, comme avant', () => {
    process.env.AUTO_MSG_RADIUS_663 = 'off';
    expect(DIST.autoMessageMaxKm()).toBe(250);
  });
  test('les deux relances lisent bien ce plafond (code)', () => {
    const fs = require('fs');
    for (const f of ['sitterFree1011', 'ownerViewedNudge2411']) {
      const src = fs.readFileSync(require.resolve(`../src/services/${f}`), 'utf8');
      expect(src).toMatch(/autoMessageMaxKm\(\)/);
      expect(src).not.toMatch(/\b(DIST|dist)\.maxKm\(\)/);
    }
  });
});

// Point 7 — promenade à 20 h heure de Paris (= 19:00 UTC en décembre) : l'instant réel n'est plus relu comme une heure
// « murale » (avant : décalé d'1 h ; 6 h à Dallas).
describe('point 7 — promenade à 20 h à Paris : rappels, texte du fil, heure du code', () => {
  const START = '2026-12-20T19:00:00.000Z'; // 20 h à Paris
  const post = { postType: 'request', serviceTypes: ['dog_walking'], dayOnly: false, startDate: new Date(START), endDate: new Date('2026-12-20T20:00:00.000Z'), walkDurationMinutes: 60, location: { lat: 48.8566, lng: 2.3522, city: 'Paris' }, status: 'open' };
  afterEach(() => { delete process.env.WALL_FIX_663; });

  test('rappel 617 : la demande expire à 21 h Paris (fin réelle), plus à 20 h « murale » = 19 h', () => {
    const r617 = require('../src/services/applicationReminder617');
    expect(r617.expiryInstant(post, 'Europe/Paris').toISOString()).toBe('2026-12-20T20:00:00.000Z');
    // 20 h 30 à Paris : encore ouverte (avant : close depuis 19 h)
    expect(r617.postClosedReason(post, new Date('2026-12-20T19:30:00Z'), 'Europe/Paris')).toBeNull();
    process.env.WALL_FIX_663 = 'off';
    expect(r617.expiryInstant(post, 'Europe/Paris').toISOString()).toBe('2026-12-20T19:00:00.000Z'); // l'ancien décalage
  });

  test('rappel 615 : le début est l’instant réel (même règle utils/slotWindow663)', () => {
    const sw = require('../src/utils/slotWindow663').slotWindow(post, 'Europe/Paris');
    expect(sw.start.toISOString()).toBe(START);
    const src = require('fs').readFileSync(require.resolve('../src/services/applicationReminder615'), 'utf8');
    expect(src).toMatch(/slotWindow663'\)\.slotWindow\(post, tz\)/);
  });

  test('texte du fil : « 20:00 » (heure du lieu), plus « 19:00 » (UTC)', () => {
    const { slotOf } = require('../src/services/chatContext0812');
    const s = slotOf({ post });
    expect(s).toMatchObject({ startDay: '2026-12-20', timeFrom: '20:00', timeTo: '21:00' });
    // Dallas : 20 h locale = 02:00 UTC le LENDEMAIN → bon jour et bonne heure
    const dallas = { ...post, startDate: new Date('2026-12-21T02:00:00Z'), endDate: new Date('2026-12-21T03:00:00Z'), location: { lat: 32.7767, lng: -96.797 } };
    expect(slotOf({ post: dallas })).toMatchObject({ startDay: '2026-12-20', timeFrom: '20:00' });
    process.env.WALL_FIX_663 = 'off';
    expect(slotOf({ post }).timeFrom).toBe('19:00');
  });

  test('réservation (code de remise, rappels 30 min, « en retard ») : début 19:00 UTC, fin 20:00 UTC', () => {
    const bc = require('../src/controllers/bookingController');
    const b = { startDate: new Date('2026-12-20T19:00:00Z'), serviceDay: '2026-12-20', timeSlot: '20:00 - 21:00', pricing: { currency: 'EUR' }, serviceType: 'dog_walking' };
    expect(bc.resolveBookingStartDate(b).toISOString()).toBe('2026-12-20T19:00:00.000Z');
    expect(bc.resolveBookingEndDate(b).toISOString()).toBe('2026-12-20T20:00:00.000Z');
    // jour seul à minuit UTC + « 20:00 » → 20 h à Paris le jour choisi
    const d = { startDate: new Date('2026-12-20T00:00:00Z'), timeSlot: '20:00', pricing: { currency: 'EUR' } };
    expect(bc.resolveBookingStartDate(d).toISOString()).toBe('2026-12-20T19:00:00.000Z');
    process.env.WALL_FIX_663 = 'off';
    expect(bc.resolveBookingStartDate(b).getUTCHours()).toBe(new Date(new Date(b.startDate).setHours(20, 0, 0, 0)).getUTCHours());
  });
});

describe('point 9 — garde-fou montant (alerte admin, réservation laissée payée)', () => {
  const { verdict663 } = require('../src/services/amountGuard663');
  const bk = { _id: 'x', pricing: { totalPrice: 12, commission: 2, currency: 'EUR' } };
  test('règle : total exact ou remise fidélité ≤ commission = normal ; trop, trop peu, autre devise = alerte', () => {
    expect(verdict663(bk, 12, 'EUR')).toBeNull();
    expect(verdict663(bk, 10, 'eur')).toBeNull(); // remise plafonnée à la commission
    expect(verdict663(bk, 18, 'EUR')).toMatchObject({ reason: 'amount_high', chargedCents: 1800, expectedCents: 1200 });
    expect(verdict663(bk, 5, 'EUR')).toMatchObject({ reason: 'amount_low', minExpectedCents: 1000 });
    expect(verdict663(bk, 12, 'USD')).toMatchObject({ reason: 'currency' });
    expect(verdict663({ _id: 'y', pricing: {} }, 18, 'EUR')).toBeNull(); // sans total : rien à comparer
  });
  test('webhook : 18 € débités pour une réservation à 12 € → payée quand même + UNE alerte admin', async () => {
    const Alert = require('../src/models/PaymentAmountAlert663');
    const walker3 = (await require('../src/models/Walker').collection.insertOne({ name: 'Zoé', email: 'zoe663c@example.test', city: 'Zone test', walletBalance: 0 })).insertedId;
    const b = await mkBooking({ airwallexPaymentIntentId: 'int_663_amount', walkerId: walker3 });
    const r = await deliver(evt('int_663_amount', 18));
    expect(r.statusCode).toBe(200);
    expect((await Booking.findById(b._id).lean()).paymentStatus).toBe('paid'); // rien ne change pour le client
    await waitFor(async () => (await Alert.countDocuments({ bookingId: String(b._id) })) > 0);
    const rows = await Alert.find({ bookingId: String(b._id) }).lean();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ source: 'webhook', reason: 'amount_high', chargedCents: 1800, expectedCents: 1200, intentId: 'int_663_amount' });
  });
  test('coupe-circuit AMOUNT_GUARD_663=off : aucune alerte', async () => {
    process.env.AMOUNT_GUARD_663 = 'off';
    try {
      const { checkCharged663 } = require('../src/services/amountGuard663');
      expect(await checkCharged663({ _id: 'z', pricing: { totalPrice: 12, commission: 2, currency: 'EUR' } }, { amount: 99, currency: 'EUR' })).toBeNull();
    } finally { delete process.env.AMOUNT_GUARD_663; }
  });
});
