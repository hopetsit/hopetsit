// 04/12/2026 — analyse des paiements : webhook Airwallex.
//   A10 : un traitement qui plante est REJOUÉ (500 → relivraison → retraitement), sans jamais traiter deux fois un
//         paiement ; repli par metadata.bookingId quand aucune réservation ne porte l'intention ;
//   A9  : lignes au journal des refus (échec, abandon, paiement réussi sans réservation, abandon après N essais) ;
//   B1  : paiement ÉCHOUÉ → le propriétaire seul est prévenu, une fois par intention.
// VRAI contrôleur, VRAIE base Mongo en mémoire, vrai portefeuille. Signature Airwallex, notifications, sockets simulés.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');

const mockSent = [];
jest.mock('../src/services/airwallexService', () => {
  const actual = jest.requireActual('../src/services/airwallexService');
  return { ...actual, constructWebhookEvent: jest.fn((body) => body) };
});
jest.mock('../src/services/notificationSender', () => ({
  sendNotification: jest.fn(async (p) => { mockSent.push(p); return { notificationId: 'n', bell: true, push: 'no_token', email: 'sent' }; }),
}));
jest.mock('../src/services/emailService', () => ({ sendEmail: jest.fn(async () => ({ messageId: 'mock' })), sendTemplatedEmail: jest.fn(async () => ({})) }));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/sockets', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0) }));
jest.mock('../src/sockets/emitter', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0), isUserOnline: jest.fn(async () => false), isConversationOpenFor: jest.fn(async () => false) }));
jest.mock('../src/services/paymentAlert0410', () => new Proxy({}, { get: () => jest.fn(async () => null) }));
jest.mock('../src/services/metaCapi0611', () => ({ bookingPaid: jest.fn(async () => ({ sent: false })) }));

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
let mongo; let Owner; let Sitter; let Walker; let Booking; let Mark; let Attempt; let WalletTransaction; let hook;
let ownerId; let sitterId; let walkerId; let seq = 0;
const resMock = () => { const r = { statusCode: 200, body: null }; r.status = (c) => { r.statusCode = c; return r; }; r.json = (b) => { r.body = b; return r; }; return r; };
const deliver = async (event) => { const res = resMock(); await hook.handleAirwallexWebhook({ body: event, headers: {} }, res); return res; };
const evt = (name, pi, extra = {}, id = null) => ({ id: id || `evt_${Date.now()}_${seq += 1}`, name, data: { id: pi, amount: 12, currency: 'EUR', metadata: {}, ...extra } });
const mkBooking = (extra = {}) => Booking.create({
  ownerId, sitterId, date: inDays(30), startDate: inDays(30), timeSlot: 'morning', serviceType: 'home_visit',
  status: 'agreed', paymentStatus: 'pending', paymentProvider: 'airwallex',
  pricing: { basePrice: 10, totalPrice: 12, commission: 2, netPayout: 10, commissionRate: 0.2, currency: 'EUR' }, ...extra,
});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const journal = async (filter, n = 1) => {
  for (let i = 0; i < 40; i += 1) { const rows = await Attempt.find(filter).lean(); if (rows.length >= n) return rows; await wait(50); }
  return Attempt.find(filter).lean();
};
const sentOf = (type) => mockSent.filter((p) => p.type === type);

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  Booking = require('../src/models/Booking'); Mark = require('../src/models/ProcessedWebhook'); Attempt = require('../src/models/PaymentAttempt0412');
  WalletTransaction = require('../src/models/WalletTransaction'); require('../src/models/Pet');
  await Promise.all([Mark.init(), Booking.init(), WalletTransaction.init()]);
  hook = require('../src/controllers/airwallexWebhookController');
  ownerId = (await Owner.collection.insertOne({ name: 'Camille Durand', email: 'camille0412@example.test', city: 'Zone test', currency: 'EUR' })).insertedId;
  sitterId = (await Sitter.collection.insertOne({ name: 'Inès Petit', email: 'ines0412@example.test', city: 'Zone test', walletBalance: 0 })).insertedId;
  walkerId = (await Walker.collection.insertOne({ name: 'Paul Martin', email: 'paul0412@example.test', city: 'Zone test', walletBalance: 0 })).insertedId;
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => { mockSent.length = 0; await Attempt.deleteMany({}); });
afterEach(() => {
  jest.restoreAllMocks();
  ['WEBHOOK_REPLAY_0412', 'WEBHOOK_MAX_ATTEMPTS_0412', 'WEBHOOK_BOOKING_FALLBACK_0412', 'PAYMENT_FAILED_NOTIFY_0412'].forEach((k) => { delete process.env[k]; });
});

describe('A10 — un traitement qui plante est rejoué', () => {
  test('paiement réussi, l\'écriture plante une fois : 500, puis la relivraison traite ; payé une seule fois', async () => {
    const b = await mkBooking({ airwallexPaymentIntentId: 'int_a10_1' });
    const e = evt('payment_intent.succeeded', 'int_a10_1');
    const spy = jest.spyOn(Booking.prototype, 'save').mockImplementationOnce(async () => { throw new Error('base indisponible'); });
    const r1 = await deliver(e);
    expect(r1.statusCode).toBe(500); // Airwallex réessaiera (avant : 200, paiement jamais rejoué)
    expect(r1.body).toMatchObject({ received: false, retry: true });
    expect((await Booking.findById(b._id).lean()).paymentStatus).toBe('pending');
    expect(await Mark.findOne({ eventId: e.id }).lean()).toMatchObject({ status: 'failed', attempts: 1 });
    expect(sentOf('booking_paid')).toHaveLength(0);
    spy.mockRestore();

    const r2 = await deliver(e); // relivraison du MÊME événement
    expect(r2.statusCode).toBe(200);
    expect(r2.body.duplicate).toBeUndefined();
    const paid = await Booking.findById(b._id).lean();
    expect(paid).toMatchObject({ status: 'paid', paymentStatus: 'paid' });
    expect(await Mark.findOne({ eventId: e.id }).lean()).toMatchObject({ status: 'done', attempts: 2 });
    expect(sentOf('booking_paid')).toHaveLength(1);
    expect(sentOf('booking_paid_owner')).toHaveLength(1);
    expect(await WalletTransaction.countDocuments({ type: 'credit_booking', bookingId: String(b._id) })).toBe(1);

    const r3 = await deliver(e); // 3e livraison : ignorée
    expect(r3.statusCode).toBe(200);
    expect(r3.body.duplicate).toBe(true);
    // un AUTRE événement pour la même intention (déclencheur différent) : pas de 2e notification, pas de 2e crédit
    const r4 = await deliver(evt('payment_intent.succeeded', 'int_a10_1'));
    expect(r4.statusCode).toBe(200);
    expect(sentOf('booking_paid')).toHaveLength(1);
    expect(sentOf('booking_paid_owner')).toHaveLength(1);
    expect(await WalletTransaction.countDocuments({ type: 'credit_booking', bookingId: String(b._id) })).toBe(1);
    // l'erreur est visible dans le journal de l'admin
    expect((await journal({ code: 'WEBHOOK_PROCESSING_ERROR' }))[0]).toMatchObject({ step: 'webhook', paymentIntentId: 'int_a10_1', httpStatus: 500 });
  }, 60000);

  test('une étape tolérée échoue (crédit du portefeuille) : la réservation est payée, l\'événement est rejoué, 1 seule notification', async () => {
    const b = await mkBooking({ airwallexPaymentIntentId: 'int_a10_soft' });
    const e = evt('payment_intent.succeeded', 'int_a10_soft');
    const wallet = require('../src/services/walletService');
    const spy = jest.spyOn(wallet, 'creditWallet').mockImplementationOnce(async () => { throw new Error('portefeuille indisponible'); });
    const r1 = await deliver(e);
    expect(r1.statusCode).toBe(500);
    expect((await Booking.findById(b._id).lean()).paymentStatus).toBe('paid'); // le propriétaire n'est pas pénalisé
    expect(sentOf('booking_paid_owner')).toHaveLength(1);
    expect(await WalletTransaction.countDocuments({ type: 'credit_booking', bookingId: String(b._id) })).toBe(0);
    spy.mockRestore();
    const r2 = await deliver(e);
    expect(r2.statusCode).toBe(200);
    expect(await WalletTransaction.countDocuments({ type: 'credit_booking', bookingId: String(b._id) })).toBe(1); // rattrapé
    expect(sentOf('booking_paid_owner')).toHaveLength(1); // pas de doublon « déjà payé »
    expect(sentOf('booking_paid')).toHaveLength(1);
  }, 60000);

  test('panne durable : au plus N essais, puis 200 et une ligne WEBHOOK_GAVE_UP', async () => {
    process.env.WEBHOOK_MAX_ATTEMPTS_0412 = '2';
    const b = await mkBooking({ airwallexPaymentIntentId: 'int_a10_ko' });
    const e = evt('payment_intent.succeeded', 'int_a10_ko');
    jest.spyOn(Booking.prototype, 'save').mockImplementation(async () => { throw new Error('base indisponible'); });
    expect((await deliver(e)).statusCode).toBe(500);
    expect((await deliver(e)).statusCode).toBe(500);
    const r3 = await deliver(e);
    expect(r3.statusCode).toBe(200); // on arrête les relivraisons
    expect(r3.body.duplicate).toBe(true);
    expect(await Mark.findOne({ eventId: e.id }).lean()).toMatchObject({ status: 'failed', attempts: 2 });
    expect(await journal({ code: 'WEBHOOK_GAVE_UP' })).toHaveLength(1);
    expect((await Booking.findById(b._id).lean()).paymentStatus).toBe('pending');
  }, 60000);

  test('même événement livré deux fois EN MÊME TEMPS : la 2e reçoit 503, rien n\'est traité deux fois', async () => {
    const e = evt('payment_intent.succeeded', 'int_a10_sim');
    await Mark.create({ eventId: e.id, source: 'airwallex', eventName: e.name, status: 'processing', attempts: 1, updatedAt: new Date() });
    const r = await deliver(e);
    expect(r.statusCode).toBe(503);
    // traitement interrompu depuis plus de 2 minutes (redémarrage du serveur) : repris
    const b = await mkBooking({ airwallexPaymentIntentId: 'int_a10_sim' });
    await Mark.updateOne({ eventId: e.id }, { $set: { updatedAt: new Date(Date.now() - 3 * 60 * 1000) } });
    const r2 = await deliver(e);
    expect(r2.statusCode).toBe(200);
    expect((await Booking.findById(b._id).lean()).paymentStatus).toBe('paid');
  }, 60000);

  test('une marque d\'avant le 04/12 (sans état) reste « déjà traitée »', async () => {
    const e = evt('payment_intent.succeeded', 'int_a10_old');
    await Mark.collection.insertOne({ eventId: e.id, source: 'airwallex', eventName: e.name, createdAt: new Date() });
    const b = await mkBooking({ airwallexPaymentIntentId: 'int_a10_old' });
    const r = await deliver(e);
    expect(r.statusCode).toBe(200);
    expect(r.body.duplicate).toBe(true);
    expect((await Booking.findById(b._id).lean()).paymentStatus).toBe('pending');
  });

  test('WEBHOOK_REPLAY_0412=off : comportement d\'avant (200 sur erreur, marque définitive)', async () => {
    process.env.WEBHOOK_REPLAY_0412 = 'off';
    await mkBooking({ airwallexPaymentIntentId: 'int_a10_off' });
    const e = evt('payment_intent.succeeded', 'int_a10_off');
    jest.spyOn(Booking.prototype, 'save').mockImplementationOnce(async () => { throw new Error('base indisponible'); });
    const r1 = await deliver(e);
    expect(r1.statusCode).toBe(200);
    expect(r1.body.error).toBe('base indisponible');
    expect((await deliver(e)).body.duplicate).toBe(true);
  });
});

describe('A10 — repli par metadata.bookingId', () => {
  test('aucune réservation ne porte l\'intention : retrouvée par metadata.bookingId, payée, intention recopiée', async () => {
    const b = await mkBooking({ airwallexPaymentIntentId: null });
    const r = await deliver(evt('payment_intent.succeeded', 'int_fb_1', { metadata: { type: 'booking', bookingId: String(b._id) } }));
    expect(r.statusCode).toBe(200);
    expect(await Booking.findById(b._id).lean()).toMatchObject({ status: 'paid', paymentStatus: 'paid', airwallexPaymentIntentId: 'int_fb_1' });
    expect(sentOf('booking_paid_owner')).toHaveLength(1);
  });
  test('promenade : le promeneur est crédité et prévenu', async () => {
    const b = await mkBooking({ sitterId: null, walkerId, serviceType: 'dog_walking', airwallexPaymentIntentId: null });
    await deliver(evt('payment_intent.succeeded', 'int_fb_w', { metadata: { bookingId: String(b._id) } }));
    expect(sentOf('booking_paid')[0]).toMatchObject({ role: 'walker', userId: String(walkerId) });
    expect(await WalletTransaction.countDocuments({ type: 'credit_booking', bookingId: String(b._id), userRole: 'walker' })).toBe(1);
  });
  test('jamais pour un achat de la boutique, jamais avec un identifiant invalide ; coupe-circuit', async () => {
    const b = await mkBooking({ airwallexPaymentIntentId: null });
    expect(await hook.findBookingForIntent0412('int_x', { type: 'subscription_purchase', bookingId: String(b._id) })).toBeNull();
    expect(await hook.findBookingForIntent0412('int_x', { bookingId: 'pas-un-id' })).toBeNull();
    expect(await hook.findBookingForIntent0412('int_x', {})).toBeNull();
    expect(String((await hook.findBookingForIntent0412('int_x', { bookingId: String(b._id) }))._id)).toBe(String(b._id));
    process.env.WEBHOOK_BOOKING_FALLBACK_0412 = 'off';
    expect(await hook.findBookingForIntent0412('int_x', { bookingId: String(b._id) })).toBeNull();
  });
  test('réservation DÉJÀ payée par une autre intention : rien n\'est touché, ligne d\'alerte au journal', async () => {
    const b = await mkBooking({ airwallexPaymentIntentId: 'int_fb_first', status: 'paid', paymentStatus: 'paid', paidAt: new Date() });
    const r = await deliver(evt('payment_intent.succeeded', 'int_fb_second', { metadata: { bookingId: String(b._id) } }));
    expect(r.statusCode).toBe(200);
    expect((await Booking.findById(b._id).lean()).airwallexPaymentIntentId).toBe('int_fb_first');
    expect(mockSent).toHaveLength(0);
    expect((await journal({ code: 'SECOND_PAYMENT_ON_PAID_BOOKING' }))[0]).toMatchObject({ paymentIntentId: 'int_fb_second' });
  });
  test('ZOE — le repli ne réveille pas une réservation CLOSE (annulée, refusée, remboursée) : rien d\'activé, personne prévenu, alerte au journal', async () => {
    for (const closed of [{ status: 'cancelled', paymentStatus: 'cancelled' }, { status: 'rejected' }, { status: 'refunded', paymentStatus: 'refunded' }]) {
      mockSent.length = 0;
      const b = await mkBooking({ airwallexPaymentIntentId: null, ...closed });
      const pi = `int_closed_${closed.status}`;
      const r = await deliver(evt('payment_intent.succeeded', pi, { metadata: { type: 'booking', bookingId: String(b._id) } }));
      expect(r.statusCode).toBe(200);
      const after = await Booking.findById(b._id).lean();
      expect(after.status).toBe(closed.status);
      expect(after.paymentStatus).not.toBe('paid');
      expect(after.airwallexPaymentIntentId || null).toBeNull();
      expect(mockSent).toHaveLength(0);
      expect(await WalletTransaction.countDocuments({ bookingId: String(b._id) })).toBe(0);
      expect((await journal({ code: 'PAYMENT_ON_CLOSED_BOOKING', paymentIntentId: pi }))[0]).toMatchObject({ step: 'webhook' });
    }
  });
  test('ZOE — intention détachée par « annuler le paiement » (statut resté agreed, paiement « cancelled ») : le repli marque bien payée', async () => {
    const b = await mkBooking({ airwallexPaymentIntentId: null, paymentStatus: 'cancelled' });
    await deliver(evt('payment_intent.succeeded', 'int_detached_ok', { metadata: { type: 'booking', bookingId: String(b._id) } }));
    expect(await Booking.findById(b._id).lean()).toMatchObject({ status: 'paid', paymentStatus: 'paid', airwallexPaymentIntentId: 'int_detached_ok' });
  });
  test('paiement réussi sans aucune réservation : ligne NO_BOOKING_FOUND (argent reçu, rien d\'activé)', async () => {
    const r = await deliver(evt('payment_intent.succeeded', 'int_fb_none', { amount: 30, currency: 'USD' }));
    expect(r.statusCode).toBe(200);
    expect((await journal({ code: 'NO_BOOKING_FOUND' }))[0]).toMatchObject({ step: 'webhook', paymentIntentId: 'int_fb_none', amount: 30, currency: 'USD' });
  });
});

describe('B1 + A9 — paiement échoué', () => {
  test('payment_intent.failed : le PROPRIÉTAIRE seul est prévenu (type payment_failed, lien de paiement), ligne au journal', async () => {
    const b = await mkBooking({ airwallexPaymentIntentId: 'int_b1_1' });
    const r = await deliver(evt('payment_intent.failed', 'int_b1_1', { latest_payment_attempt: { failure_code: 'card_declined', failure_message: 'Do not honor' }, metadata: { platform: 'web' } }));
    expect(r.statusCode).toBe(200);
    expect((await Booking.findById(b._id).lean()).paymentStatus).toBe('failed');
    expect(mockSent).toHaveLength(1);
    expect(mockSent[0]).toMatchObject({ userId: String(ownerId), role: 'owner', type: 'payment_failed', data: { bookingId: String(b._id), paymentIntentId: 'int_b1_1' } });
    expect(mockSent.some((p) => p.role !== 'owner')).toBe(false); // jamais le prestataire
    const { buildAppRoute } = require('../src/utils/emailLinkBuilder');
    expect(buildAppRoute('payment_failed', mockSent[0].data)).toBe(`/pay?bookingId=${b._id}`);
    const rows = await journal({ step: 'webhook' });
    expect(rows[0]).toMatchObject({ code: 'INTENT_FAILED:CARD_DECLINED', amount: 12, currency: 'EUR', channel: 'web' });
    expect(String(rows[0].bookingId)).toBe(String(b._id));
    expect(String(rows[0].ownerId)).toBe(String(ownerId));
  });

  test('anti-répétition : une fois par intention ; une NOUVELLE intention qui échoue prévient de nouveau', async () => {
    const b = await mkBooking({ airwallexPaymentIntentId: 'int_b1_2' });
    await deliver(evt('payment_intent.failed', 'int_b1_2'));
    await deliver(evt('payment_intent.failed', 'int_b1_2')); // 2e événement « failed » de la même intention
    expect(sentOf('payment_failed')).toHaveLength(1);
    await Booking.updateOne({ _id: b._id }, { $set: { airwallexPaymentIntentId: 'int_b1_2bis', paymentStatus: 'pending' } });
    await deliver(evt('payment_intent.failed', 'int_b1_2bis'));
    expect(sentOf('payment_failed')).toHaveLength(2);
    expect((await Booking.findById(b._id).lean()).paymentFailedNotifiedIntents0412).toEqual(['int_b1_2', 'int_b1_2bis']);
  });

  test('abandon (cancelled) : personne n\'est prévenu, ligne INTENT_CANCELLED', async () => {
    const b = await mkBooking({ airwallexPaymentIntentId: 'int_b1_3' });
    await deliver(evt('payment_intent.cancelled', 'int_b1_3'));
    expect((await Booking.findById(b._id).lean()).paymentStatus).toBe('cancelled');
    expect(mockSent).toHaveLength(0);
    expect((await journal({ code: 'INTENT_CANCELLED' }))).toHaveLength(1);
  });

  test('échec TARDIF sur une réservation déjà payée : ni changement d\'état ni notification', async () => {
    const b = await mkBooking({ airwallexPaymentIntentId: 'int_b1_4', status: 'paid', paymentStatus: 'paid', paidAt: new Date() });
    await deliver(evt('payment_intent.failed', 'int_b1_4'));
    expect((await Booking.findById(b._id).lean()).paymentStatus).toBe('paid');
    expect(mockSent).toHaveLength(0);
  });

  test('échec d\'une ANCIENNE intention (remplacée) : le paiement en cours n\'est pas touché, pas de notification', async () => {
    const b = await mkBooking({ airwallexPaymentIntentId: 'int_b1_new' });
    await deliver(evt('payment_intent.failed', 'int_b1_old', { metadata: { bookingId: String(b._id) } }));
    expect((await Booking.findById(b._id).lean()).paymentStatus).toBe('pending');
    expect(mockSent).toHaveLength(0);
    expect(await journal({ code: 'INTENT_FAILED' })).toHaveLength(1); // mais l'essai raté est visible dans l'admin
  });

  test('rien n\'est parti (propriétaire ou gabarit introuvable) : la marque est retirée, un nouvel essai reste possible', async () => {
    const b = await mkBooking({ airwallexPaymentIntentId: 'int_b1_5' });
    const ns = require('../src/services/notificationSender');
    ns.sendNotification.mockImplementationOnce(async () => undefined);
    expect(await hook.notifyPaymentFailed0412(b, 'int_b1_5')).toMatchObject({ sent: false, reason: 'not_sent' });
    expect((await Booking.findById(b._id).lean()).paymentFailedNotifiedIntents0412 || []).toEqual([]);
    expect(await hook.notifyPaymentFailed0412(b, 'int_b1_5')).toMatchObject({ sent: true });
  });

  test('PAYMENT_FAILED_NOTIFY_0412=off : l\'état change, personne n\'est prévenu', async () => {
    process.env.PAYMENT_FAILED_NOTIFY_0412 = 'off';
    const b = await mkBooking({ airwallexPaymentIntentId: 'int_b1_6' });
    await deliver(evt('payment_intent.failed', 'int_b1_6'));
    expect((await Booking.findById(b._id).lean()).paymentStatus).toBe('failed');
    expect(mockSent).toHaveLength(0);
  });

  test('le texte existe dans les 9 langues, sans promesse, avec le lien', () => {
    for (const l of ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
      const t = require(`../src/locales/${l}/notifications.json`).payment_failed;
      expect(t).toBeTruthy();
      for (const k of ['title', 'body', 'emailSubject', 'emailBody']) expect(String(t[k]).length).toBeGreaterThan(5);
      expect(t.emailBody).toContain('{{emailLink}}');
    }
    expect(require('../src/locales/fr/notifications.json').payment_failed.body).toBe('Le paiement n\'est pas passé. Rien n\'a été débité. Tu peux réessayer.');
  });
});

describe('ZOE — retrait refusé par la banque : le portefeuille n\'est recrédité qu\'UNE fois, même si l\'événement est retraité', () => {
  test('payment.failed traité, puis le MÊME retrait retraité (traitement interrompu, autre événement) : un seul crédit, une seule notification', async () => {
    await Sitter.collection.updateOne({ _id: sitterId }, { $set: { walletBalance: 0 } });
    const wd = await WalletTransaction.collection.insertOne({
      userId: sitterId, userRole: 'sitter', type: 'debit_withdrawal', amount: -40, currency: 'EUR', status: 'pending', referenceId: 'pay_out_zoe_1', createdAt: new Date(),
    });
    const r1 = await deliver({ id: 'evt_wd_zoe_1', name: 'payment.failed', data: { id: 'pay_out_zoe_1', failure_reason: 'bank_rejected' } });
    expect(r1.statusCode).toBe(200);
    expect((await Sitter.collection.findOne({ _id: sitterId })).walletBalance).toBe(40);
    expect(sentOf('withdrawal_failed')).toHaveLength(1);
    // Traitement interrompu juste après le crédit : la marque reste « processing », périmée → la relivraison retraite.
    await Mark.updateOne({ eventId: 'evt_wd_zoe_1' }, { $set: { status: 'processing', updatedAt: new Date(Date.now() - 10 * 60 * 1000) } });
    const r2 = await deliver({ id: 'evt_wd_zoe_1', name: 'payment.failed', data: { id: 'pay_out_zoe_1', failure_reason: 'bank_rejected' } });
    expect(r2.statusCode).toBe(200);
    // … et un second événement pour le même retrait (payment.recalled après payment.failed).
    await deliver({ id: 'evt_wd_zoe_2', name: 'payment.recalled', data: { id: 'pay_out_zoe_1' } });
    expect((await Sitter.collection.findOne({ _id: sitterId })).walletBalance).toBe(40);
    expect(sentOf('withdrawal_failed')).toHaveLength(1);
    expect(await WalletTransaction.collection.findOne({ _id: wd.insertedId })).toMatchObject({ status: 'failed', failureReason: 'bank_rejected' });
  });
});
