// 30/12/2026 (BOB, ordre écrit de Daniel : « Oui, corrige ») — rappel de paiement quand la PAGE DE CARTE a été REFERMÉE.
// Quand le propriétaire referme la page de carte, l'app appelle POST /bookings/:id/cancel-payment-intent : le paiement
// passe à `cancelled`, la réservation reste `agreed` / `accepted` et se paie toujours. La règle (paymentReminder2910)
// ne lisait que `pending` : ce cas — celui pour lequel elle existe — n'était jamais relancé (vu sur un vrai compte le
// 30/12). La page de suivi de l'admin rangeait aussi ces réservations dans « closes / annulée ».
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

const SENT = [];
jest.mock('../src/services/notificationSender', () => ({
  sendNotification: jest.fn(async (p) => { SENT.push(p); return { ok: true }; }),
  sendEmailOnly: jest.fn(async () => ({ sent: true })),
}));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
const mockCancelIntent = jest.fn(async () => ({ status: 'CANCELLED' }));
jest.mock('../src/services/airwallexService', () => ({ cancelPaymentIntent: (...a) => mockCancelIntent(...a), retrievePaymentIntent: jest.fn(async () => ({ status: 'CANCELLED' })) }));
jest.setTimeout(30000);

const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let Owner; let Sitter; let Booking; let svc; let suivi;
const H = 3600000;
const PASS = 'MotDePasse3012!';
// 12 h UTC = 13 h à Paris : en journée.
const NOON = new Date('2026-11-03T12:00:00Z');
let n = 0;
/** Une réservation choisie il y a 2 h dont la page de carte a été refermée (paiement `cancelled`), garde dans 6 semaines. */
async function booking(extra = {}, ownerExtra = {}) {
  n += 1;
  const o = await Owner.create({ name: 'O', email: `prc3012_${n}@example.org`, password: PASS, ...ownerExtra });
  const s = await Sitter.create({ name: 'S', email: `prcs3012_${n}@example.org`, password: PASS });
  return Booking.create({
    ownerId: o._id, sitterId: s._id, status: 'agreed', paymentStatus: 'cancelled',
    date: new Date('2026-12-20'), timeSlot: '09:00', startDate: '2026-12-20', serviceDate: new Date('2026-12-20'), agreedAt: new Date(NOON.getTime() - 2 * H),
    pricing: { basePrice: 50, totalPrice: 60, commission: 10, netPayout: 50, currency: 'EUR' }, ...extra,
  });
}
const run = (now = NOON, opts = {}) => svc.runPaymentReminders({ now, ...opts });
const sentOf = async (b) => ((await Booking.findById(b._id).lean()).paymentReminder2910 || {}).sent || [];

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Booking = require('../src/models/Booking');
  await Promise.all([Owner.init(), Sitter.init(), Booking.init()]);
  svc = require('../src/services/paymentReminder2910');
  suivi = require('../src/services/suivi1712');
}, 120000);
afterAll(async () => { delete process.env.PAYMENT_REMINDER_CLOSED_3012; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => { SENT.length = 0; mockCancelIntent.mockClear(); delete process.env.PAYMENT_REMINDER_CLOSED_3012; await Booking.deleteMany({}); });

describe('page de carte refermée : la réservation est relancée', () => {
  test('choisie (agreed), paiement refermé, 2 h après le choix → r1, puis r2 24 h après, jamais une 3e', async () => {
    const b = await booking();
    let r = await run();
    expect(r.sent).toEqual([{ bookingId: String(b._id), slot: 'r1', amount: 60, currency: 'EUR', payClosed3012: true, result: 'sent' }]);
    expect(SENT).toHaveLength(1);
    expect(SENT[0]).toMatchObject({ userId: String(b.ownerId), role: 'owner', type: 'booking_accepted', data: { bookingId: String(b._id), amount: 60, currency: 'EUR', reminder: 'r1' } });
    r = await run(new Date(NOON.getTime() + 2 * H));
    expect(r.sent).toHaveLength(0);
    r = await run(new Date(NOON.getTime() + 25 * H));
    expect(r.sent.map((x) => x.slot)).toEqual(['r2']);
    r = await run(new Date(NOON.getTime() + 60 * H));
    expect(r.sent).toHaveLength(0);
    expect((await sentOf(b)).map((x) => x.slot)).toEqual(['r1', 'r2']);
    expect(SENT).toHaveLength(2);
  });

  test('réservation au statut « accepted » : relancée aussi', async () => {
    const b = await booking({ status: 'accepted', agreedAt: null, acceptedAt: new Date(NOON.getTime() - 3 * H) });
    const r = await run();
    expect(r.sent.map((x) => [x.bookingId, x.slot])).toEqual([[String(b._id), 'r1']]);
  });

  test('la simulation la montre et n\'écrit ni n\'envoie rien', async () => {
    const b = await booking();
    const r = await run(NOON, { dryRun: true });
    expect(r.wouldSend).toEqual([{ bookingId: String(b._id), slot: 'r1', amount: 60, currency: 'EUR', payClosed3012: true }]);
    expect(r.sent).toHaveLength(0); expect(SENT).toHaveLength(0);
    expect(await sentOf(b)).toHaveLength(0);
  });

  test('une réservation au paiement en attente garde sa relance, sans la marque « page refermée »', async () => {
    const b = await booking({ paymentStatus: 'pending' });
    const r = await run();
    expect(r.sent).toEqual([{ bookingId: String(b._id), slot: 'r1', amount: 60, currency: 'EUR', result: 'sent' }]);
  });
});

describe('ce qui ne change pas', () => {
  test('réservation annulée, paiement échoué, réservation payée après coup, refusée : aucune relance', async () => {
    await booking({ status: 'cancelled', paymentStatus: 'cancelled' });      // vraie annulation
    await booking({ paymentStatus: 'failed' });                               // carte refusée : pas ce chantier
    await booking({ status: 'payment_failed', paymentStatus: 'cancelled' });
    await booking({ status: 'paid', paymentStatus: 'paid', paidAt: new Date(NOON.getTime() - H) });
    await booking({ status: 'rejected', paymentStatus: 'cancelled' });
    const r = await run();
    expect(r.sent).toHaveLength(0); expect(SENT).toHaveLength(0);
    expect(r.examined).toBe(0);
  });

  test('demande directe pas encore acceptée (statut « pending ») : jamais relancée, paiement en attente ou refermé', async () => {
    await booking({ status: 'pending', paymentStatus: 'pending' });
    await booking({ status: 'pending', paymentStatus: 'cancelled' });
    const r = await run();
    expect(r.examined).toBe(0); expect(r.sent).toHaveLength(0);
  });

  test('garde d\'un seul jour (pas de « startDate », le jour est dans « date ») : jour passé = aucune relance ; jour à venir = relancée (retouche de ZOE)', async () => {
    const passeeFermee = await booking({ startDate: null, date: '2026-11-01' });
    const passeeAttente = await booking({ startDate: null, date: '2026-11-01', paymentStatus: 'pending' });
    const aVenir = await booking({ startDate: null, date: '2026-12-20' });
    const r = await run();
    expect(r.skipped).toEqual({ service_started: 2 });
    expect(r.sent.map((x) => x.bookingId)).toEqual([String(aVenir._id)]);
    expect(await sentOf(passeeFermee)).toHaveLength(0); expect(await sentOf(passeeAttente)).toHaveLength(0);
  });

  test('mêmes garde-fous que les autres relances : trop tôt, garde commencée, compte de test, nuit', async () => {
    await booking({ agreedAt: new Date(NOON.getTime() - 10 * 60000) });                                              // 10 min après le choix
    await booking({ date: new Date('2026-11-01'), startDate: '2026-11-01', serviceDate: new Date('2026-11-01') });    // garde commencée
    await booking({}, { email: 'dadaciao84+testowner@gmail.com' });                                                    // compte de test
    let r = await run();
    expect(r.sent).toHaveLength(0);
    expect(r.examined).toBe(3);
    expect(r.skipped).toEqual({ not_due: 1, service_started: 1, test: 1 });
    await Booking.deleteMany({});
    const b = await booking();
    r = await run(new Date('2026-11-03T23:00:00Z'));   // minuit à Paris
    expect(r.sent).toHaveLength(0); expect(r.skipped).toEqual({ night: 1 });
    r = await run(new Date('2026-11-04T09:30:00Z'));   // 10 h 30 le lendemain : elle part
    expect(r.sent.map((x) => x.bookingId)).toEqual([String(b._id)]);
  });

  test('PAYMENT_REMINDER_CLOSED_3012=off : la page refermée n\'est plus relancée, le paiement en attente l\'est toujours', async () => {
    process.env.PAYMENT_REMINDER_CLOSED_3012 = 'off';
    expect(svc.closedPayOn3012()).toBe(false);
    await booking();
    const pending = await booking({ paymentStatus: 'pending' });
    const r = await run();
    expect(r.examined).toBe(1);
    expect(r.sent.map((x) => x.bookingId)).toEqual([String(pending._id)]);
    delete process.env.PAYMENT_REMINDER_CLOSED_3012;
    expect(svc.closedPayOn3012()).toBe(true);
  });
});

describe('par la vraie route de l\'app', () => {
  test('le propriétaire referme la page de carte (cancel-payment-intent) → paiement « cancelled », réservation toujours choisie → relancée une heure après', async () => {
    const app = require('../src/app');
    const t0 = new Date(Date.now() + 60 * 86400000);   // garde dans 2 mois
    const b = await booking({ paymentStatus: 'pending', airwallexPaymentIntentId: 'int_test_3012', agreedAt: new Date(), date: t0, startDate: t0.toISOString().slice(0, 10), serviceDate: t0 });
    const token = jwt.sign({ id: String(b.ownerId), role: 'owner', iatMs: Date.now() }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const res = await request(app).post(`/api/v1/bookings/${b._id}/cancel-payment-intent`).set('Authorization', `Bearer ${token}`).send({});
    expect(res.status).toBe(200);
    expect(mockCancelIntent).toHaveBeenCalledTimes(1);
    const after = await Booking.findById(b._id).lean();
    expect([after.status, after.paymentStatus, after.airwallexPaymentIntentId]).toEqual(['agreed', 'cancelled', null]);
    // 20 min après : trop tôt. Le lendemain à midi (heure de Paris, en journée) : la relance part.
    let r = await run(new Date(Date.now() + 20 * 60000));
    expect(r.sent).toHaveLength(0);
    const tomorrowNoon = new Date(Date.now() + 24 * H); tomorrowNoon.setUTCHours(11, 0, 0, 0);
    r = await run(tomorrowNoon);
    expect(r.sent.map((x) => [x.bookingId, x.slot, x.payClosed3012])).toEqual([[String(b._id), 'r1', true]]);
    expect(SENT[0]).toMatchObject({ role: 'owner', type: 'booking_accepted', data: { bookingId: String(b._id) } });
  });
});

describe('page de suivi de l\'admin', () => {
  const NOW = NOON.getTime();
  const bk = (o) => ({ _id: 'b1', status: 'agreed', paymentStatus: 'cancelled', agreedAt: new Date(NOW - 2 * H), startDate: '2026-12-20', pricing: { totalPrice: 60, commission: 10, netPayout: 50, currency: 'EUR' }, ...o });

  test('choisie + page de carte refermée = « à payer », avec ses relances prévues (plus « close / annulée »)', () => {
    expect(suivi.phaseOf(bk({}), NOW)).toBe('to_pay');
    expect(suivi.phaseOf(bk({ status: 'accepted' }), NOW)).toBe('to_pay');
    const r = suivi.buildSuivi([bk({})], { now: NOW });
    expect(r.to_pay).toHaveLength(1); expect(r.closed).toHaveLength(0);
    expect(r.to_pay[0].reminders.planned.map((x) => x.slot)).toEqual(['r1', 'r2']);
  });

  test('page refermée mais garde DÉJÀ commencée : reste « close » (elle ne sera plus relancée), avec « startDate » ou le seul « date »', () => {
    expect(suivi.phaseOf(bk({ startDate: '2026-06-17' }), NOW)).toBe('closed');
    expect(suivi.phaseOf(bk({ startDate: null, date: '2026-06-24' }), NOW)).toBe('closed');
    expect(suivi.phaseOf(bk({ startDate: null, date: '2026-12-20' }), NOW)).toBe('to_pay');
    const r = suivi.buildSuivi([bk({ startDate: '2026-06-17', updatedAt: new Date(NOW - 86400000) })], { now: NOW });
    expect(r.to_pay).toHaveLength(0); expect(r.closed).toHaveLength(1);
  });

  test('annulée, échouée ou refusée : toujours « close » ; coupe-circuit : retour à l\'ancien rangement', () => {
    expect(suivi.phaseOf(bk({ status: 'cancelled' }), NOW)).toBe('closed');
    expect(suivi.phaseOf(bk({ status: 'rejected' }), NOW)).toBe('closed');
    expect(suivi.phaseOf(bk({ status: 'payment_failed' }), NOW)).toBe('closed');
    expect(suivi.phaseOf(bk({ paymentStatus: 'failed' }), NOW)).toBe('closed');
    expect(suivi.phaseOf(bk({ status: 'pending' }), NOW)).toBe('closed');     // demande pas encore acceptée, paiement annulé
    process.env.PAYMENT_REMINDER_CLOSED_3012 = 'off';
    expect(suivi.phaseOf(bk({}), NOW)).toBe('closed');
  });
});
