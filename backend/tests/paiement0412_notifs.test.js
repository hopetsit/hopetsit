// 04/12/2026 — analyse des paiements : notifications qui ne partaient pas.
//   B2 : annulations silencieuses (réservation non payée, demande retirée, commun accord + remboursement,
//        remboursement automatique échoué) ;
//   B3 : demande d'avis jamais envoyée (le parcours réel pose confirmationStatus='confirmed', pas status='completed') ;
//   B4 : promeneur oublié (« réservation terminée », « balade commencée / finie »).
// VRAIS contrôleurs, VRAIE base Mongo en mémoire. Airwallex, envoi des notifications, sockets simulés.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');

const mockSent = [];
const mockMails = [];
const mockRefund = { fail: false, amount: 12, calls: 0 };
jest.mock('../src/services/airwallexService', () => {
  const actual = jest.requireActual('../src/services/airwallexService');
  return {
    ...actual,
    retrievePaymentIntent: jest.fn(async (id) => ({ id, status: 'SUCCEEDED', amount: 12, captured_amount: 12, currency: 'EUR', metadata: {} })),
    createRefund: jest.fn(async () => {
      mockRefund.calls += 1;
      if (mockRefund.fail) throw new Error('refund refused');
      return { id: 'ref_0412', ...(mockRefund.amount != null ? { amount: mockRefund.amount, currency: 'EUR' } : {}) };
    }),
  };
});
jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, res, next) => {
    const id = req.headers['x-test-user'];
    if (!id) return res.status(401).json({ error: 'auth' });
    req.user = { id, role: req.headers['x-test-role'] || 'owner' };
    return next();
  },
  requireRole: (...roles) => (req, res, next) => (roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'forbidden', code: 'FORBIDDEN_ROLE' })),
  requireVerifiedEmail: (req, res, next) => next(),
  optionalAuth: (req, res, next) => next(),
}));
jest.mock('../src/services/notificationSender', () => ({
  sendNotification: jest.fn(async (p) => { mockSent.push(p); return { notificationId: 'n', bell: true, push: 'no_token', email: 'sent' }; }),
  sendEmailOnly: jest.fn(async () => ({ sent: true })),
}));
jest.mock('../src/services/emailService', () => ({
  sendEmail: jest.fn(async (to, subject) => { mockMails.push({ to, subject }); return { messageId: 'mock' }; }),
  sendTemplatedEmail: jest.fn(async () => ({})),
}));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/sockets', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0) }));
jest.mock('../src/sockets/emitter', () => ({ emitToUser: jest.fn(), emitToWalk: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0), isUserOnline: jest.fn(async () => false), isConversationOpenFor: jest.fn(async () => false) }));
jest.mock('../src/services/paymentAlert0410', () => new Proxy({}, { get: () => jest.fn(async () => null) }));

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
let mongo; let Owner; let Sitter; let Walker; let Booking; let Registry; let LifecycleEmail; let ctl; let walkApp;
let ownerId; let sitterId; let walkerId;
const resMock = () => { const r = { statusCode: 200, body: null }; r.status = (c) => { r.statusCode = c; return r; }; r.json = (b) => { r.body = b; return r; }; return r; };
const call = async (fn, req) => { const res = resMock(); await fn({ query: {}, body: {}, headers: {}, ...req }, res); return res; };
const mkBooking = (extra = {}) => Booking.create({
  ownerId, sitterId, date: inDays(30), startDate: inDays(30), timeSlot: 'morning', serviceType: 'home_visit',
  status: 'agreed', paymentStatus: 'pending', paymentProvider: 'airwallex',
  pricing: { basePrice: 10, totalPrice: 12, commission: 2, netPayout: 10, commissionRate: 0.2, currency: 'EUR' }, ...extra,
});
const paid = (extra = {}) => mkBooking({ status: 'paid', paymentStatus: 'paid', paidAt: new Date(), airwallexPaymentIntentId: `int_${Math.random().toString(36).slice(2)}`, ...extra });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Les notifications partent en arrière-plan : on attend qu'il y en ait `n` (2 s au plus). */
const sent = async (n) => { for (let i = 0; i < 40 && mockSent.length < n; i += 1) await wait(50); await wait(60); return mockSent; };
const of = (type) => mockSent.filter((p) => p.type === type);

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  Booking = require('../src/models/Booking'); Registry = require('../src/models/ReviewRequest617'); LifecycleEmail = require('../src/models/LifecycleEmail');
  require('../src/models/Pet'); require('../src/models/WalletTransaction');
  await Promise.all([Booking.init(), Registry.init(), LifecycleEmail.init()]);
  ctl = require('../src/controllers/bookingController');
  ownerId = (await Owner.collection.insertOne({ name: 'Camille Durand', email: 'camille0412n@example.test', city: 'Zone test', currency: 'EUR', status: 'active', appLocale: 'fr', createdAt: new Date() })).insertedId;
  sitterId = (await Sitter.collection.insertOne({ name: 'Inès Petit', email: 'ines0412n@example.test', city: 'Zone test', walletBalance: 0, status: 'active', appLocale: 'fr', createdAt: new Date() })).insertedId;
  walkerId = (await Walker.collection.insertOne({ name: 'Paul Martin', email: 'paul0412n@example.test', city: 'Zone test', walletBalance: 0, status: 'active', appLocale: 'fr', createdAt: new Date() })).insertedId;
  walkApp = express(); walkApp.use(express.json());
  walkApp.use('/walks', require('../src/routes/walkRoutes'));
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { mockSent.length = 0; mockMails.length = 0; mockRefund.fail = false; mockRefund.amount = 12; mockRefund.calls = 0; });
afterEach(() => { ['CANCEL_NOTIFY_0412', 'REVIEW_ON_CONFIRMED_0412', 'WALKER_COMPLETED_NOTIFY_0412', 'WALK_WALKER_ROLE_0412'].forEach((k) => { delete process.env[k]; }); });

describe('B2 — annulations silencieuses', () => {
  const svc = require('../src/services/cancelNotify0412');

  test('cancelBooking (non payée, gardien choisi) : le gardien est prévenu, texte « avant de payer », une seule fois', async () => {
    const b = await mkBooking();
    const r = await call(ctl.cancelBooking, { user: { id: String(ownerId), role: 'owner' }, params: { id: String(b._id) }, query: { sitterId: String(sitterId) } });
    expect(r.statusCode).toBe(200);
    await sent(1);
    expect(mockSent).toHaveLength(1);
    expect(mockSent[0]).toMatchObject({
      userId: String(sitterId), role: 'sitter', type: 'booking_cancelled_by_owner', templateType: 'booking_cancelled_unpaid_0412',
      data: { bookingId: String(b._id), cancelledBy: 'owner', paid: false }, actor: { role: 'owner', id: String(ownerId) },
    });
    // rappel direct du service : déjà prévenu → rien
    expect(await svc.notifyOwnerCancelledUnpaid(await Booking.findById(b._id))).toMatchObject({ sent: false, why: 'already' });
    expect(mockSent).toHaveLength(1);
  });

  test('cancelBooking d\'une PROMENADE : c\'est le promeneur qui est prévenu', async () => {
    const b = await mkBooking({ sitterId: null, walkerId, serviceType: 'dog_walking', status: 'accepted' });
    const r = await call(ctl.cancelBooking, { user: { id: String(ownerId), role: 'owner' }, params: { id: String(b._id) }, query: { walkerId: String(walkerId) } });
    expect(r.statusCode).toBe(200);
    await sent(1);
    expect(mockSent[0]).toMatchObject({ userId: String(walkerId), role: 'walker', templateType: 'booking_cancelled_unpaid_0412' });
  });

  test('ZOE — cancelBooking d\'une demande que le gardien avait REFUSÉE : il ne reçoit pas « le propriétaire a annulé »', async () => {
    const b = await mkBooking({ status: 'rejected' });
    const r = await call(ctl.cancelBooking, { user: { id: String(ownerId), role: 'owner' }, params: { id: String(b._id) }, query: { sitterId: String(sitterId) } });
    expect(r.statusCode).toBe(200);
    await wait(250);
    expect(mockSent).toHaveLength(0);
  });

  test('ZOE — commun accord sur une réservation PAYÉE sans référence de paiement : jamais « rien n\'avait été débité » ; le propriétaire reçoit « traité à la main »', async () => {
    const b = await paid({ airwallexPaymentIntentId: null });
    await call(ctl.requestCancellation, { user: { id: String(ownerId), role: 'owner' }, params: { id: String(b._id) } });
    const r = await call(ctl.requestCancellation, { user: { id: String(sitterId), role: 'sitter' }, params: { id: String(b._id) } });
    expect(r.statusCode).toBe(200);
    expect(r.body.booking.status).toBe('cancelled');
    await sent(1);
    await wait(150);
    expect(mockSent.filter((p) => p.templateType === 'booking_cancelled_mutual_norefund_0412')).toHaveLength(0);
    expect(mockSent.filter((p) => p.templateType === 'booking_cancelled_mutual_provider_0412')).toHaveLength(0);
    expect(mockSent).toHaveLength(1);
    expect(mockSent[0]).toMatchObject({ userId: String(ownerId), role: 'owner', templateType: 'refund_manual_0412' });
  });

  test('cancelOwnerSentBookingRequest : demande jamais acceptée → gabarit « demande annulée », au promeneur aussi', async () => {
    const b = await mkBooking({ sitterId: null, walkerId, serviceType: 'dog_walking', status: 'pending' });
    const r = await call(ctl.cancelOwnerSentBookingRequest, { user: { id: String(ownerId), role: 'owner' }, params: { id: String(b._id) } });
    expect(r.statusCode).toBe(200);
    await sent(1);
    expect(mockSent).toHaveLength(1);
    expect(mockSent[0]).toMatchObject({ userId: String(walkerId), role: 'walker', type: 'booking_cancelled_by_owner', templateType: 'booking_request_cancelled_0412' });
  });

  test('annulation d\'un commun accord : rien tant qu\'un seul a demandé ; les DEUX sont prévenus à la confirmation, avec le montant remboursé', async () => {
    const b = await paid();
    let r = await call(ctl.requestCancellation, { user: { id: String(ownerId), role: 'owner' }, params: { id: String(b._id) } });
    expect(r.statusCode).toBe(200);
    await wait(150);
    expect(mockSent).toHaveLength(0);
    r = await call(ctl.requestCancellation, { user: { id: String(sitterId), role: 'sitter' }, params: { id: String(b._id) } });
    expect(r.statusCode).toBe(200);
    expect(r.body.booking.status).toBe('refunded');
    await sent(2);
    expect(mockSent).toHaveLength(2);
    expect(mockSent.find((p) => p.role === 'owner')).toMatchObject({
      userId: String(ownerId), type: 'booking_refunded', templateType: 'booking_cancelled_mutual_owner_0412',
      data: { bookingId: String(b._id), refunded: true, refundAmount: '12.00 EUR' },
    });
    expect(mockSent.find((p) => p.role === 'sitter')).toMatchObject({
      userId: String(sitterId), type: 'booking_cancelled_by_owner', templateType: 'booking_cancelled_mutual_provider_0412',
    });
    expect(mockSent.find((p) => p.role === 'sitter').data.refundAmount).toBeUndefined(); // le montant ne regarde que le propriétaire
  });

  test('commun accord, montant du remboursement inconnu : texte sans montant (on n\'invente rien)', async () => {
    mockRefund.amount = null;
    const b = await paid({ sitterId: null, walkerId, serviceType: 'dog_walking' });
    await call(ctl.requestCancellation, { user: { id: String(walkerId), role: 'walker' }, params: { id: String(b._id) } });
    await call(ctl.requestCancellation, { user: { id: String(ownerId), role: 'owner' }, params: { id: String(b._id) } });
    await sent(2);
    expect(mockSent.find((p) => p.role === 'owner')).toMatchObject({ templateType: 'booking_cancelled_mutual_owner_noamount_0412' });
    expect(mockSent.find((p) => p.role === 'walker')).toMatchObject({ userId: String(walkerId), templateType: 'booking_cancelled_mutual_provider_0412' });
  });

  test('remboursement automatique ÉCHOUÉ, le gardien a annulé : le propriétaire reçoit « traité à la main », pas « remboursement en cours »', async () => {
    mockRefund.fail = true;
    const b = await paid();
    const r = await call(ctl.selfCancelWithRefund, { user: { id: String(sitterId), role: 'sitter' }, params: { id: String(b._id) } });
    expect(r.statusCode).toBe(200);
    expect(r.body.refundPending).toBe(true);
    await sent(1);
    expect(mockSent).toHaveLength(1);
    expect(mockSent[0]).toMatchObject({ userId: String(ownerId), role: 'owner', type: 'booking_cancelled_by_provider', templateType: 'refund_manual_0412', data: { refundPending: true } });
    expect((await Booking.findById(b._id).lean()).paymentStatus).toBe('refund'); // inchangé : à rembourser
  });

  test('remboursement automatique ÉCHOUÉ, le propriétaire a annulé : le gardien est prévenu comme avant, le propriétaire reçoit « traité à la main »', async () => {
    mockRefund.fail = true;
    const b = await paid();
    await call(ctl.selfCancelWithRefund, { user: { id: String(ownerId), role: 'owner' }, params: { id: String(b._id) } });
    await sent(2);
    expect(mockSent).toHaveLength(2);
    expect(mockSent.find((p) => p.role === 'sitter')).toMatchObject({ type: 'booking_cancelled_by_owner' });
    expect(mockSent.find((p) => p.role === 'sitter').templateType).toBeUndefined();
    expect(mockSent.find((p) => p.role === 'owner')).toMatchObject({ type: 'booking_refunded', templateType: 'refund_manual_0412' });
  });

  test('remboursement réussi : comportement d\'avant, aucun message « traité à la main »', async () => {
    const b = await paid();
    await call(ctl.selfCancelWithRefund, { user: { id: String(sitterId), role: 'sitter' }, params: { id: String(b._id) } });
    await sent(1);
    expect(mockSent).toHaveLength(1);
    expect(mockSent[0]).toMatchObject({ role: 'owner', type: 'booking_cancelled_by_provider' });
    expect(mockSent[0].templateType).toBeUndefined();
  });

  test('CANCEL_NOTIFY_0412=off : les annulations fonctionnent, personne n\'est prévenu en plus', async () => {
    process.env.CANCEL_NOTIFY_0412 = 'off';
    const b = await mkBooking();
    const r = await call(ctl.cancelBooking, { user: { id: String(ownerId), role: 'owner' }, params: { id: String(b._id) }, query: { sitterId: String(sitterId) } });
    expect(r.statusCode).toBe(200);
    await wait(200);
    expect(mockSent).toHaveLength(0);
  });

  test('rien n\'est parti (destinataire introuvable) : la marque est retirée', async () => {
    const b = await mkBooking();
    const r = await svc.notifyOwnerCancelledUnpaid(b, 'unpaid', { send: async () => undefined });
    expect(r).toMatchObject({ sent: false, why: 'not_sent' });
    expect((await Booking.findById(b._id).lean()).notified0412 || []).toEqual([]);
  });

  test('les 7 textes existent dans les 9 langues ; le montant s\'insère ; tutoiement en français', () => {
    const { render } = require('../src/utils/i18nTemplate');
    for (const l of ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
      const cat = require(`../src/locales/${l}/notifications.json`);
      for (const key of Object.values(svc.TEMPLATES)) {
        const t = cat[key];
        expect(t).toBeTruthy();
        for (const k of ['title', 'body', 'emailSubject', 'emailBody']) expect(String(t[k]).length).toBeGreaterThan(5);
        expect(t.emailBody).toContain('{{emailLink}}');
        expect(/\{\{refundAmount\}\}/.test(t.body)).toBe(key === svc.TEMPLATES.mutualOwner);
      }
      expect(render(cat[svc.TEMPLATES.mutualOwner].body, { refundAmount: '12.00 EUR' })).toContain('12.00 EUR');
    }
    const fr = require('../src/locales/fr/notifications.json');
    for (const key of Object.values(svc.TEMPLATES)) expect(`${fr[key].title} ${fr[key].body}`).not.toMatch(/\b(vous avez|votre|vos)\b/i);
    expect(svc.formatAmount(null, 'EUR')).toBe('');
    expect(svc.formatAmount(45, 'usd')).toBe('45.00 USD');
  });
});

describe('B3 — demande d\'avis', () => {
  const review = require('../src/services/reviewRequest617');

  test('décision : « confirmée » (statut resté paid) vaut « terminée » ; annulée / remboursée / non confirmée : non', () => {
    const base = { sitterId: 'x', ownerId: 'o' };
    const ask = (b) => review.decideReviewRequest({ booking: { ...base, ...b }, ownerEmail: 'a@b.fr', providerEmail: 'c@d.fr', reviewExists: false, alreadyAsked: false }).ok;
    expect(ask({ status: 'completed' })).toBe(true);
    expect(ask({ status: 'paid', confirmationStatus: 'confirmed' })).toBe(true);
    expect(ask({ status: 'paid', confirmationStatus: 'awaiting_confirmation' })).toBe(false);
    expect(ask({ status: 'refunded', confirmationStatus: 'confirmed' })).toBe(false);
    expect(ask({ status: 'cancelled', confirmationStatus: 'confirmed' })).toBe(false);
    process.env.REVIEW_ON_CONFIRMED_0412 = 'off';
    expect(ask({ status: 'paid', confirmationStatus: 'confirmed' })).toBe(false);
    expect(ask({ status: 'completed' })).toBe(true);
  });

  test('confirmService : la demande d\'avis part au propriétaire, une fois ; le statut reste « paid » (versement intact)', async () => {
    const b = await paid({ confirmationStatus: 'in_progress', payoutStatus: 'scheduled' });
    const r = await call(ctl.confirmService, { user: { id: String(ownerId), role: 'owner' }, params: { id: String(b._id) } });
    expect(r.statusCode).toBe(200);
    for (let i = 0; i < 40 && of('review_request_617').length < 1; i += 1) await wait(50);
    expect(of('review_request_617')).toHaveLength(1);
    expect(of('review_request_617')[0]).toMatchObject({
      userId: String(ownerId), role: 'owner', channels: { email: false },
      data: { bookingId: String(b._id), revieweeRole: 'sitter', revieweeId: String(sitterId), providerName: 'Inès' },
    });
    const after = await Booking.findById(b._id).lean();
    expect(after.status).toBe('paid'); // on ne pose PAS « completed » : le versement exige « paid »
    expect(after.confirmationStatus).toBe('confirmed');
    expect(after.payoutStatus).not.toBe('scheduled'); // le versement a bien été traité (held / completed selon le prestataire)
    expect(await Registry.countDocuments({ bookingId: b._id })).toBe(1);
    // le prestataire reçoit toujours « rendu confirmé » et « réservation terminée »
    expect(of('handover_return_confirmed')).toHaveLength(1);
    expect(of('BOOKING_COMPLETED').map((p) => p.role).sort()).toEqual(['owner', 'sitter']);
    // 667 — dans l'ordre de l'histoire : rendu confirmé AVANT « réservation terminée ».
    expect(of('handover_return_confirmed')[0]).toBe(mockSent.find((p) => ['handover_return_confirmed', 'wallet_credited', 'BOOKING_COMPLETED'].includes(p.type)));
    // 2e appel (déjà confirmé) puis rappel direct : pas de 2e demande
    await call(ctl.confirmService, { user: { id: String(ownerId), role: 'owner' }, params: { id: String(b._id) } });
    expect(await review.requestReviewForBooking(await Booking.findById(b._id))).toMatchObject({ sent: false, why: 'already' });
    expect(of('review_request_617')).toHaveLength(1);
  });

  test('confirmation automatique (réservation PEUPLÉE, promenade) : la demande vise le promeneur', async () => {
    const b = await paid({ sitterId: null, walkerId, serviceType: 'dog_walking', confirmationStatus: 'confirmed', ownerConfirmedAt: new Date() });
    const populated = await Booking.findById(b._id).populate('ownerId').populate('sitterId').populate('walkerId');
    expect(await review.requestReviewForBooking(populated)).toMatchObject({ sent: true });
    expect(of('review_request_617')[0]).toMatchObject({ userId: String(ownerId), data: { revieweeRole: 'walker', revieweeId: String(walkerId), providerName: 'Paul' } });
    const src = require('fs').readFileSync(require('path').join(__dirname, '../src/controllers/bookingController.js'), 'utf8');
    const auto = src.slice(src.indexOf('const processScheduledSitterPayouts'), src.indexOf('const processHeldPayouts'));
    expect(auto).toContain("require('../services/reviewRequest617').requestReviewForBooking(booking)");
  });

  test('REVIEW_ON_CONFIRMED_0412=off : confirmService n\'envoie pas la demande (comportement d\'avant)', async () => {
    process.env.REVIEW_ON_CONFIRMED_0412 = 'off';
    const b = await paid({ confirmationStatus: 'in_progress', payoutStatus: 'scheduled' });
    await call(ctl.confirmService, { user: { id: String(ownerId), role: 'owner' }, params: { id: String(b._id) } });
    await wait(250);
    expect(of('review_request_617')).toHaveLength(0);
  });

  test('e-mail « avis » du cycle de vie : une réservation CONFIRMÉE il y a 3 jours est prise ; 1 jour ou remboursée : non', async () => {
    await Booking.deleteMany({});
    const day = 86400000;
    const ok = await paid({ confirmationStatus: 'confirmed', ownerConfirmedAt: new Date(Date.now() - 3 * day) });
    const tooSoon = await paid({ confirmationStatus: 'confirmed', ownerConfirmedAt: new Date(Date.now() - 1 * day) });
    const refunded = await paid({ status: 'refunded', paymentStatus: 'refunded', confirmationStatus: 'confirmed', ownerConfirmedAt: new Date(Date.now() - 3 * day) });
    const life = require('../src/services/lifecycleEmailScheduler');
    const out = await life.runLifecycleOnce({ max: 10 });
    const rows = await LifecycleEmail.find({ step: 'review_after_booking' }).lean();
    expect(rows.map((x) => x.refId)).toContain(String(ok._id));
    expect(rows.map((x) => x.refId)).not.toContain(String(tooSoon._id));
    expect(rows.map((x) => x.refId)).not.toContain(String(refunded._id));
    expect(out.sent).toBeGreaterThanOrEqual(1);
    expect(mockMails.length).toBeGreaterThanOrEqual(1);
    // coupe-circuit : retour au seul statut « completed »
    await LifecycleEmail.deleteMany({});
    process.env.REVIEW_ON_CONFIRMED_0412 = 'off';
    await life.runLifecycleOnce({ max: 10 });
    expect(await LifecycleEmail.countDocuments({ step: 'review_after_booking' })).toBe(0);
  }, 60000);
});

describe('B4 — le promeneur n\'est plus oublié', () => {
  test('« réservation terminée » part aussi au promeneur ; une garde ne change pas', async () => {
    const { onBookingCompleted } = require('../src/services/loyaltyService');
    const walk = await paid({ sitterId: null, walkerId, serviceType: 'dog_walking', confirmationStatus: 'confirmed' });
    await onBookingCompleted({ _id: walk._id, ownerId, sitterId: null, walkerId, pricing: walk.pricing });
    await wait(100);
    expect(of('BOOKING_COMPLETED').map((p) => `${p.role}:${p.userId}`).sort()).toEqual([`owner:${ownerId}`, `walker:${walkerId}`].sort());
    mockSent.length = 0;
    const sit = await paid({ confirmationStatus: 'confirmed' });
    await onBookingCompleted({ _id: sit._id, ownerId, sitterId, walkerId: null, pricing: sit.pricing });
    await wait(100);
    expect(of('BOOKING_COMPLETED').map((p) => p.role).sort()).toEqual(['owner', 'sitter']);
    mockSent.length = 0;
    process.env.WALKER_COMPLETED_NOTIFY_0412 = 'off';
    await onBookingCompleted({ _id: walk._id, ownerId, sitterId: null, walkerId, pricing: walk.pricing });
    await wait(100);
    expect(of('BOOKING_COMPLETED').map((p) => p.role)).toEqual(['owner']);
  });

  test('un vrai promeneur démarre et termine SA promenade : le propriétaire reçoit « commencée » puis « terminée »', async () => {
    const b = await paid({ sitterId: null, walkerId, serviceType: 'dog_walking' });
    const W = { 'x-test-user': String(walkerId), 'x-test-role': 'walker' };
    const start = await request(walkApp).post('/walks/start').set(W).send({ bookingId: String(b._id) });
    expect(start.status).toBe(201); // avant : 403 (rôle « sitter » exigé)
    expect(of('walk_started')[0]).toMatchObject({ userId: ownerId, role: 'owner', data: { bookingId: String(b._id) }, actor: { role: 'walker', id: String(walkerId) } });
    const walkId = start.body.walk._id;
    expect((await request(walkApp).post(`/walks/${walkId}/position`).set(W).send({ lat: 48.85, lng: 2.35 })).status).toBe(200);
    const end = await request(walkApp).post(`/walks/${walkId}/end`).set(W).send({});
    expect(end.status).toBe(200);
    expect(of('walk_finished')[0]).toMatchObject({ role: 'owner', data: { bookingId: String(b._id), walkId: String(walkId) }, actor: { role: 'walker' } });
  });

  test('sécurité : un autre promeneur, un gardien étranger ou un propriétaire ne peuvent pas démarrer cette promenade', async () => {
    const b = await paid({ sitterId: null, walkerId, serviceType: 'dog_walking' });
    const other = new mongoose.Types.ObjectId();
    expect((await request(walkApp).post('/walks/start').set({ 'x-test-user': String(other), 'x-test-role': 'walker' }).send({ bookingId: String(b._id) })).status).toBe(403);
    expect((await request(walkApp).post('/walks/start').set({ 'x-test-user': String(sitterId), 'x-test-role': 'sitter' }).send({ bookingId: String(b._id) })).status).toBe(403);
    expect((await request(walkApp).post('/walks/start').set({ 'x-test-user': String(ownerId), 'x-test-role': 'owner' }).send({ bookingId: String(b._id) })).status).toBe(403);
    expect(of('walk_started')).toHaveLength(0);
  });

  test('un gardien démarre toujours la promenade de SA garde ; coupe-circuit : le rôle promeneur est de nouveau refusé', async () => {
    const b = await paid();
    const start = await request(walkApp).post('/walks/start').set({ 'x-test-user': String(sitterId), 'x-test-role': 'sitter' }).send({ bookingId: String(b._id) });
    expect(start.status).toBe(201);
    expect(of('walk_started')[0]).toMatchObject({ actor: { role: 'sitter' } });
    process.env.WALK_WALKER_ROLE_0412 = 'off';
    const w = await paid({ sitterId: null, walkerId, serviceType: 'dog_walking' });
    expect((await request(walkApp).post('/walks/start').set({ 'x-test-user': String(walkerId), 'x-test-role': 'walker' }).send({ bookingId: String(w._id) })).status).toBe(403);
  });
});
