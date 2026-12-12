// 10/12/2026 (FLO, build 661) — correctifs PAIEMENT après le contrôle de ZOE (banc local, scénario c).
//   1. Paiement traité DEUX FOIS quand l'app confirme et que le webhook arrive en même temps (ou double appui
//      sur la confirmation) : e-mails, push, messages de chat, ligne d'historique en double.
//   2. Double appui sur « Payer » : deux intentions créées ; payer celle du 2e appui → 400 « ne correspond pas ».
//   3. Ancienne route `DELETE /sitter/iban` (app 660) : supprimait le compte pendant un versement ; idem PUT.
//   4. Format du webhook Airwallex : intention dans `data.object` (documentation) OU dans `data` (format historique).
// VRAIE base Mongo en mémoire, VRAIS contrôleurs et routeurs. Airwallex (réseau), notifications, e-mails, sockets,
// alerte interne et Meta CAPI sont simulés et COMPTÉS. Aucun appel réseau, aucun argent.
process.env.AIRWALLEX_WEBHOOK_OBJECT_661 = 'on'; // 661 — lecture du format data.object (éteinte par défaut en production)
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

const AWX = { created: [], intents: {}, retrieveDelayMs: 0 };
jest.mock('../src/services/airwallexService', () => {
  const actual = jest.requireActual('../src/services/airwallexService');
  let n = 0;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  return {
    ...actual,
    findOrCreateCustomer: jest.fn(async ({ userId }) => ({ id: `cus_test_${userId}`, merchant_customer_id: userId })),
    findCustomerByMerchantId: jest.fn(async () => null),
    retrieveCustomer: jest.fn(async (id) => ({ id })),
    listAllPaymentConsents: jest.fn(async () => []),
    listPaymentMethods: jest.fn(async () => []),
    createPlatformPaymentIntent: jest.fn(async (body) => {
      n += 1;
      await sleep(40); // aller-retour réseau simulé : laisse le temps à un 2e appui d'arriver
      const pi = { id: `int_661_${n}`, client_secret: `cs_test_${n}`, status: 'REQUIRES_PAYMENT_METHOD',
        amount: body.amount / 100, currency: body.currency, metadata: body.metadata || {} };
      AWX.created.push(pi); AWX.intents[pi.id] = pi; return pi;
    }),
    retrievePaymentIntent: jest.fn(async (id) => {
      if (AWX.retrieveDelayMs) await sleep(AWX.retrieveDelayMs);
      const pi = AWX.intents[id]; if (!pi) throw new Error('PI not found'); return { ...pi };
    }),
    cancelPaymentIntent: jest.fn(async (id) => { if (AWX.intents[id]) AWX.intents[id].status = 'CANCELLED'; return { id, status: 'CANCELLED' }; }),
    createBeneficiary: jest.fn(async (b) => ({ id: `ben_${Date.now()}`, ...b })),
    deleteBeneficiary: jest.fn(async () => ({})),
    createPayout: jest.fn(async () => { throw new Error('réseau coupé dans le test'); }),
    createRefund: jest.fn(async () => { throw new Error('aucun remboursement dans ce test'); }),
    constructWebhookEvent: jest.fn((body) => body),
  };
});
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
const mockNotifs = [];
jest.mock('../src/services/notificationSender', () => ({
  sendNotification: jest.fn(async (p) => { mockNotifs.push(p); return { notificationId: 'n', bell: true, push: 'sent', email: 'sent' }; }),
}));
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async () => ({ messageId: 'mock' })), sendTemplatedEmail: jest.fn(async () => ({})) };
});
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
const mockEmits = [];
jest.mock('../src/sockets', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0) }));
jest.mock('../src/sockets/emitter', () => ({
  emitToUser: jest.fn((role, id, ev) => { mockEmits.push(ev); }),
  emitToUsersAllRoles: jest.fn(() => 0), isUserOnline: jest.fn(async () => false), isConversationOpenFor: jest.fn(async () => false),
}));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: jest.fn(async () => ({})) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));
const mockAlerts = [];
jest.mock('../src/services/paymentAlert0410', () => new Proxy({}, {
  get: (t, k) => (k === 'alertBookingPaid' ? jest.fn((doc) => { mockAlerts.push(String(doc._id)); return null; }) : jest.fn(async () => null)),
}));
const mockCapi = [];
jest.mock('../src/services/metaCapi0611', () => ({ bookingPaid: jest.fn(async (b) => { mockCapi.push(String(b._id)); return { sent: false }; }) }));

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let hook;
let Owner; let Sitter; let Walker; let Booking; let WalletTransaction; let Message;
let ownerId; let sitterId; let seq = 0;
const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const hdr = (id, role = 'owner') => ({ 'x-test-user': String(id), 'x-test-role': role });
const resMock = () => { const r = { statusCode: 200, body: null }; r.status = (c) => { r.statusCode = c; return r; }; r.json = (b) => { r.body = b; return r; }; return r; };
const deliver = async (event) => { const res = resMock(); await hook.handleAirwallexWebhook({ body: event, headers: {} }, res); return res; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const of = (type) => mockNotifs.filter((p) => p.type === type).length;

const mkBooking = (extra = {}) => Booking.create({
  ownerId, sitterId, date: inDays(30), startDate: inDays(30), timeSlot: 'morning', serviceType: 'home_visit',
  status: 'agreed', paymentStatus: 'pending', paymentProvider: 'airwallex',
  pricing: { basePrice: 6.67, totalPrice: 8, commission: 1.33, netPayout: 6.67, commissionRate: 0.2, currency: 'EUR' }, ...extra,
});
/** Intention simulée déjà RÉUSSIE pour une réservation (comme si la page Airwallex avait débité). */
const succeededPi = (booking, extra = {}) => {
  seq += 1;
  const pi = { id: `int_661_ok_${seq}`, client_secret: 'cs', status: 'SUCCEEDED', amount: 8, currency: 'EUR',
    metadata: { type: 'booking', bookingId: String(booking._id) }, ...extra };
  AWX.intents[pi.id] = pi; return pi;
};
const flatEvent = (pi, id = null) => ({ id: id || `evt_661_${seq += 1}`, name: 'payment_intent.succeeded', data: { ...pi } });
const docEvent = (pi, id = null) => ({ id: id || `evt_661_${seq += 1}`, name: 'payment_intent.succeeded', accountId: 'acc_test', data: { object: { ...pi } } });

/** Compte TOUS les effets d'un paiement pour une réservation. */
const effects = async (b) => {
  await wait(80); // les notifications partent en arrière-plan (.catch) : on laisse la file se vider
  return {
    bookingPaid: of('booking_paid'),
    bookingPaidOwner: of('booking_paid_owner'),
    newMessage: of('NEW_MESSAGE'),
    systemMsgs: await Message.countDocuments({ senderRole: 'system', 'metadata.kind': 'payment_confirmed', 'metadata.bookingId': String(b._id) }),
    rendezvousMsgs: await Message.countDocuments({ senderRole: 'system', 'metadata.kind': 'rendezvous_prompt', 'metadata.bookingId': String(b._id) }),
    walletLines: await WalletTransaction.countDocuments({ type: 'credit_booking', bookingId: String(b._id) }),
    internalAlert: mockAlerts.filter((x) => x === String(b._id)).length,
    capi: mockCapi.filter((x) => x === String(b._id)).length,
    socketPaid: mockEmits.filter((e) => e === 'booking:paid').length,
  };
};
const ONCE = { bookingPaid: 1, bookingPaidOwner: 1, newMessage: 0 /* 663 : le message système du paiement ne double plus le push booking_paid */, systemMsgs: 1, rendezvousMsgs: 1, walletLines: 1, internalAlert: 1, capi: 1, socketPaid: 2 };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  Booking = require('../src/models/Booking'); WalletTransaction = require('../src/models/WalletTransaction'); Message = require('../src/models/Message');
  require('../src/models/Pet'); require('../src/models/ProcessedWebhook'); require('../src/models/Conversation');
  try { require('../src/models/Invoice'); } catch (_) { /* optionnel */ }
  await Promise.all([Booking.init(), WalletTransaction.init(), require('../src/models/ProcessedWebhook').init()]);
  hook = require('../src/controllers/airwallexWebhookController');
  ownerId = (await Owner.collection.insertOne({ name: 'Camille Essai', email: 'camille661@example.test', city: 'Zone test', currency: 'EUR', verified: true })).insertedId;
  sitterId = (await Sitter.collection.insertOne({ name: 'Paul Essai', email: 'paul661@example.test', city: 'Zone test', country: 'FR', currency: 'EUR', walletBalance: 0 })).insertedId;
  app = express();
  app.use(express.json());
  app.use('/bookings', require('../src/routes/bookingRoutes'));
  app.use('/sitter', require('../src/routes/ibanRoutes'));
  app.use('/walker', require('../src/routes/ibanRoutes'));
}, 180000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { mockNotifs.length = 0; mockEmits.length = 0; mockAlerts.length = 0; mockCapi.length = 0; AWX.retrieveDelayMs = 0; });

describe('1. Paiement traité une seule fois', () => {
  test('témoin : une seule confirmation → 1 de chaque effet', async () => {
    const b = await mkBooking();
    const pi = succeededPi(b);
    await Booking.updateOne({ _id: b._id }, { $set: { airwallexPaymentIntentId: pi.id } });
    const r = await request(app).post(`/bookings/${b._id}/confirm-payment/${pi.id}`).set(hdr(ownerId)).send({});
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ success: true, paymentStatus: 'paid' });
    expect(await effects(b)).toEqual(ONCE);
  }, 30000);

  test('l\'app confirme ET le webhook arrive EN MÊME TEMPS (Promise.all) → exactement 1 de chaque effet', async () => {
    const b = await mkBooking();
    const pi = succeededPi(b);
    await Booking.updateOne({ _id: b._id }, { $set: { airwallexPaymentIntentId: pi.id } });
    AWX.retrieveDelayMs = 15; // les deux lisent « pas encore payée » avant que l'un écrive
    const [rc, rw] = await Promise.all([
      request(app).post(`/bookings/${b._id}/confirm-payment/${pi.id}`).set(hdr(ownerId)).send({}),
      deliver(flatEvent(pi)),
    ]);
    expect(rc.status).toBe(200);
    expect(rc.body).toMatchObject({ success: true, paymentStatus: 'paid' });
    expect(rw.statusCode).toBe(200);
    const after = await Booking.findById(b._id).lean();
    expect(after).toMatchObject({ status: 'paid', paymentStatus: 'paid' });
    expect(after.pricing).toMatchObject({ totalPrice: 8, commission: 1.33, netPayout: 6.67 }); // montant inchangé
    expect(['confirm', 'webhook']).toContain(after.paidClaim661.source);
    expect(await effects(b)).toEqual(ONCE);
  }, 30000);

  test('double appui sur la confirmation (2 confirmations simultanées) → 1 de chaque effet, les deux répondent succès', async () => {
    const b = await mkBooking();
    const pi = succeededPi(b);
    await Booking.updateOne({ _id: b._id }, { $set: { airwallexPaymentIntentId: pi.id } });
    AWX.retrieveDelayMs = 15;
    const rs = await Promise.all([1, 2].map(() => request(app).post(`/bookings/${b._id}/confirm-payment/${pi.id}`).set(hdr(ownerId)).send({})));
    rs.forEach((r) => { expect(r.status).toBe(200); expect(r.body.success).toBe(true); });
    expect(await effects(b)).toEqual(ONCE);
  }, 30000);

  test('webhook d\'abord, confirmation de l\'app ensuite → rien n\'est renvoyé une 2e fois', async () => {
    const b = await mkBooking();
    const pi = succeededPi(b);
    await Booking.updateOne({ _id: b._id }, { $set: { airwallexPaymentIntentId: pi.id } });
    expect((await deliver(flatEvent(pi))).statusCode).toBe(200);
    const r = await request(app).post(`/bookings/${b._id}/confirm-payment/${pi.id}`).set(hdr(ownerId)).send({});
    expect(r.status).toBe(200);
    expect(await effects(b)).toEqual(ONCE);
  }, 30000);

  test('deux événements webhook DIFFÉRENTS pour la même intention, simultanés → 1 de chaque effet', async () => {
    const b = await mkBooking();
    const pi = succeededPi(b);
    await Booking.updateOne({ _id: b._id }, { $set: { airwallexPaymentIntentId: pi.id } });
    const [r1, r2] = await Promise.all([deliver(flatEvent(pi)), deliver(docEvent(pi))]);
    expect(r1.statusCode).toBe(200); expect(r2.statusCode).toBe(200);
    expect(await effects(b)).toEqual(ONCE);
  }, 30000);
});

describe('2. Double appui sur « Payer »', () => {
  test('deux créations simultanées → UNE seule intention, la même renvoyée aux deux appuis', async () => {
    const b = await mkBooking();
    const before = AWX.created.length;
    const rs = await Promise.all([1, 2].map(() => request(app).post(`/bookings/${b._id}/create-payment-intent`).set(hdr(ownerId)).send({})));
    rs.forEach((r) => expect(r.status).toBe(200));
    expect(AWX.created.length - before).toBe(1);
    const ids = rs.map((r) => r.body.paymentIntentId || r.body.paymentIntent?.id || r.body.id);
    expect(ids[0]).toBeTruthy();
    expect(ids[0]).toBe(ids[1]);
    const stored = await Booking.findById(b._id).lean();
    expect(stored.airwallexPaymentIntentId).toBe(ids[0]);
    expect(AWX.intents[ids[0]].amount).toBe(8); // 800 centimes = le prix accepté
    expect(stored.paymentIntentLock661.token).toBeNull(); // verrou libéré
  }, 30000);

  test('l\'app a payé une AUTRE intention de la même réservation, au bon montant → acceptée, réservation payée, une seule fois', async () => {
    const b = await mkBooking();
    const r1 = await request(app).post(`/bookings/${b._id}/create-payment-intent`).set(hdr(ownerId)).send({});
    expect(r1.status).toBe(200);
    const other = succeededPi(b); // intention du « 2e appui » d'avant le correctif, payée
    const r = await request(app).post(`/bookings/${b._id}/confirm-payment/${other.id}`).set(hdr(ownerId)).send({});
    expect(r.status).toBe(200); // avant : 400 « Payment intent ID does not match »
    expect(r.body).toMatchObject({ success: true, paymentStatus: 'paid' });
    const after = await Booking.findById(b._id).lean();
    expect(after).toMatchObject({ status: 'paid', paymentStatus: 'paid', airwallexPaymentIntentId: other.id });
    expect(await effects(b)).toEqual(ONCE);
  }, 30000);

  test('autre intention au MAUVAIS montant, ou d\'une autre réservation → 400, rien n\'est marqué payé', async () => {
    const b = await mkBooking();
    await request(app).post(`/bookings/${b._id}/create-payment-intent`).set(hdr(ownerId)).send({}).expect(200);
    const wrongAmount = succeededPi(b, { amount: 6 });
    const r1 = await request(app).post(`/bookings/${b._id}/confirm-payment/${wrongAmount.id}`).set(hdr(ownerId)).send({});
    expect(r1.status).toBe(400);
    expect(r1.body.code).toBe('PAYMENT_INTENT_AMOUNT_MISMATCH');
    const b2 = await mkBooking();
    const foreign = succeededPi(b2);
    const r2 = await request(app).post(`/bookings/${b._id}/confirm-payment/${foreign.id}`).set(hdr(ownerId)).send({});
    expect(r2.status).toBe(400);
    expect(r2.body.code).toBe('PAYMENT_INTENT_MISMATCH');
    expect((await Booking.findById(b._id).lean()).paymentStatus).toBe('pending');
    expect(mockNotifs).toHaveLength(0);
  }, 30000);

  test('prix changé entre deux appuis (prix négocié) → nouvelle intention au NOUVEAU montant, jamais l\'ancien', async () => {
    const b = await mkBooking();
    const r1 = await request(app).post(`/bookings/${b._id}/create-payment-intent`).set(hdr(ownerId)).send({});
    const first = r1.body.paymentIntentId;
    expect(AWX.intents[first].amount).toBe(8);
    await Booking.updateOne({ _id: b._id }, { $set: { 'pricing.totalPrice': 9.6, 'pricing.commission': 1.6, 'pricing.netPayout': 8, 'pricing.basePrice': 8 } });
    const r2 = await request(app).post(`/bookings/${b._id}/create-payment-intent`).set(hdr(ownerId)).send({});
    expect(r2.status).toBe(200);
    expect(r2.body.paymentIntentId).not.toBe(first);
    expect(AWX.intents[r2.body.paymentIntentId].amount).toBe(9.6);
    expect(AWX.intents[first].status).toBe('CANCELLED');
    expect((await Booking.findById(b._id).lean()).airwallexPaymentIntentId).toBe(r2.body.paymentIntentId);
    // l'ancienne intention (8 €), même si elle avait abouti, ne correspond plus au prix accepté
    AWX.intents[first].status = 'SUCCEEDED';
    const r3 = await request(app).post(`/bookings/${b._id}/confirm-payment/${first}`).set(hdr(ownerId)).send({});
    expect(r3.status).toBe(400);
    expect(r3.body.code).toBe('PAYMENT_INTENT_AMOUNT_MISMATCH');
  }, 30000);

  test('appui pendant qu\'une création est déjà en cours depuis longtemps (verrou tenu) → 409, puis le verrou périmé est repris', async () => {
    const b = await mkBooking();
    await Booking.updateOne({ _id: b._id }, { $set: { paymentIntentLock661: { token: 'autre', at: new Date() } } });
    const { acquireIntentLock661 } = require('../src/utils/paymentClaim661');
    expect(await acquireIntentLock661(b._id, { waitMs: 300 })).toBeNull();
    await Booking.updateOne({ _id: b._id }, { $set: { 'paymentIntentLock661.at': new Date(Date.now() - 2 * 60 * 1000) } });
    const r = await request(app).post(`/bookings/${b._id}/create-payment-intent`).set(hdr(ownerId)).send({});
    expect(r.status).toBe(200);
  }, 30000);
});

describe('3. Anciennes routes IBAN de l\'app 660 pendant un versement', () => {
  const IBAN1 = 'FR7630006000011234567890189';
  const IBAN2 = 'DE89370400440532013000';
  test('DELETE et PUT /sitter/iban refusés (409 PAYOUT_IN_PROGRESS) pendant un retrait IBAN ; acceptés après', async () => {
    const s = (await Sitter.collection.insertOne({ name: 'Inès Essai', email: 'ines661@example.test', city: 'Zone test', country: 'FR', currency: 'EUR', walletBalance: 0 })).insertedId;
    const put1 = await request(app).put('/sitter/iban').set(hdr(s, 'sitter')).send({ ibanHolder: 'Inès Essai', ibanNumber: IBAN1, ibanBic: 'AGRIFRPP' });
    expect(put1.status).toBe(200);
    const tx = await WalletTransaction.create({ userId: s, userRole: 'sitter', type: 'debit_withdrawal', amount: 5, currency: 'EUR', withdrawalMethod: 'iban', status: 'processing', balanceAfter: 0 });

    const del = await request(app).delete('/sitter/iban').set(hdr(s, 'sitter'));
    expect(del.status).toBe(409);
    expect(del.body.code).toBe('PAYOUT_IN_PROGRESS');
    const put2 = await request(app).put('/sitter/iban').set(hdr(s, 'sitter')).send({ ibanHolder: 'Inès Essai', ibanNumber: IBAN2 });
    expect(put2.status).toBe(409);
    expect(put2.body.code).toBe('PAYOUT_IN_PROGRESS');
    const still = await Sitter.findById(s).select('ibanNumber ibanVerified bankAccount').lean();
    expect(still.ibanVerified).toBe(true);
    expect(String(still.ibanNumber || '')).not.toBe(''); // compte du versement intact
    expect(still.bankAccount.country).toBe('FR');

    await WalletTransaction.updateOne({ _id: tx._id }, { $set: { status: 'completed' } });
    expect((await request(app).put('/sitter/iban').set(hdr(s, 'sitter')).send({ ibanHolder: 'Inès Essai', ibanNumber: IBAN2 })).status).toBe(200);
    expect((await request(app).delete('/sitter/iban').set(hdr(s, 'sitter'))).status).toBe(200);
  }, 30000);

  test('le retrait en cours est sur le profil PROMENEUR de la même personne → le profil gardien est protégé aussi', async () => {
    const email = 'lea661@example.test';
    const s = (await Sitter.collection.insertOne({ name: 'Léa Essai', email, city: 'Zone test', country: 'FR', currency: 'EUR', walletBalance: 0 })).insertedId;
    const w = (await Walker.collection.insertOne({ name: 'Léa Essai', email, city: 'Zone test', country: 'FR', currency: 'EUR', walletBalance: 0 })).insertedId;
    expect((await request(app).put('/sitter/iban').set(hdr(s, 'sitter')).send({ ibanHolder: 'Léa Essai', ibanNumber: IBAN1 })).status).toBe(200);
    await WalletTransaction.create({ userId: w, userRole: 'walker', type: 'debit_withdrawal', amount: 5, currency: 'EUR', withdrawalMethod: 'iban', status: 'pending', balanceAfter: 0 });
    const del = await request(app).delete('/sitter/iban').set(hdr(s, 'sitter'));
    expect(del.status).toBe(409);
    expect(del.body.code).toBe('PAYOUT_IN_PROGRESS');
  }, 30000);

  test('premier IBAN posé pendant qu\'aucun compte n\'existe : jamais bloqué', async () => {
    const s = (await Sitter.collection.insertOne({ name: 'Zoé Essai', email: 'zoe661@example.test', city: 'Zone test', country: 'FR', currency: 'EUR', walletBalance: 0 })).insertedId;
    expect((await request(app).put('/sitter/iban').set(hdr(s, 'sitter')).send({ ibanHolder: 'Zoé Essai', ibanNumber: IBAN1 })).status).toBe(200);
  }, 30000);
});

describe('4. Format du webhook Airwallex', () => {
  test('format de la DOCUMENTATION (data.object) → réservation trouvée et payée, effets une fois', async () => {
    const b = await mkBooking();
    const pi = succeededPi(b);
    await Booking.updateOne({ _id: b._id }, { $set: { airwallexPaymentIntentId: pi.id } });
    const r = await deliver(docEvent(pi));
    expect(r.statusCode).toBe(200);
    expect(await Booking.findById(b._id).lean()).toMatchObject({ status: 'paid', paymentStatus: 'paid' });
    expect(await effects(b)).toEqual(ONCE);
  }, 30000);

  test('format HISTORIQUE (data plat) → toujours accepté, réservation payée', async () => {
    const b = await mkBooking();
    const pi = succeededPi(b);
    await Booking.updateOne({ _id: b._id }, { $set: { airwallexPaymentIntentId: pi.id } });
    expect((await deliver(flatEvent(pi))).statusCode).toBe(200);
    expect(await Booking.findById(b._id).lean()).toMatchObject({ status: 'paid', paymentStatus: 'paid' });
  }, 30000);

  test('format documentation : repli par metadata.bookingId quand l\'intention n\'est pas enregistrée', async () => {
    const b = await mkBooking();
    const pi = succeededPi(b);
    expect((await deliver(docEvent(pi))).statusCode).toBe(200);
    expect(await Booking.findById(b._id).lean()).toMatchObject({ paymentStatus: 'paid', airwallexPaymentIntentId: pi.id });
  }, 30000);

  test('format documentation : échec de paiement lu aussi (payment_intent.failed)', async () => {
    const b = await mkBooking();
    const pi = succeededPi(b, { status: 'FAILED' });
    await Booking.updateOne({ _id: b._id }, { $set: { airwallexPaymentIntentId: pi.id } });
    const r = await deliver({ id: `evt_661_f_${seq += 1}`, name: 'payment_intent.failed', data: { object: { ...pi } } });
    expect(r.statusCode).toBe(200);
    expect((await Booking.findById(b._id).lean()).paymentStatus).toBe('failed');
  }, 30000);

  test('webhookObject661 : les deux formes, et un événement sans data', () => {
    const { webhookObject661 } = require('../src/utils/paymentClaim661');
    expect(webhookObject661({ data: { object: { id: 'int_a' } } })).toEqual({ id: 'int_a' });
    expect(webhookObject661({ data: { id: 'int_b' } })).toEqual({ id: 'int_b' });
    expect(webhookObject661({ id: 'evt', name: 'x' })).toEqual({ id: 'evt', name: 'x' }); // comportement d'avant
    // interrupteur éteint (défaut en production) : le format data.object n'est PAS lu, comme avant le 661
    delete process.env.AIRWALLEX_WEBHOOK_OBJECT_661;
    expect(webhookObject661({ name: 'payment_intent.succeeded', data: { object: { id: 'int_c' } } })).toEqual({ object: { id: 'int_c' } });
    process.env.AIRWALLEX_WEBHOOK_OBJECT_661 = 'on';
  });
});
