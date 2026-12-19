// 661 (11/12/2026) — rendez-vous « dans la journée » (jour seul, minuit UTC) : la journée va de 7 h à 22 h heure
// LOCALE du lieu. Code de remise dès 7 h le jour même (jamais la veille), rien la nuit, « en retard » en fin de journée.
// Réservation AVEC heure : inchangée. + bloc meeting661 (lieu + téléphones, parties d'une réservation payée seulement).
// Vraie base Mongo en mémoire, vrais contrôleurs ; seule l'horloge `Date` est simulée.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_'.padEnd(64, 'x');
process.env.CONTACTS_FREE_UNTIL_USERS = '100000'; // sous le seuil : le verrou contacts ne joue pas ici

const mockSend = jest.fn(async () => ({}));
jest.mock('../src/services/notificationSender', () => new Proxy({}, {
  get: (_, k) => (k === 'sendNotification' ? mockSend : jest.fn(async () => ({}))),
}));

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const rdv = require('../src/utils/rdvDay661');

const DATE_ONLY = { doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask', 'hrtime', 'performance'] };
const at = (iso) => jest.setSystemTime(new Date(iso));

let mongo; let Owner; let Sitter; let Booking; let Block; let ctrl; let sched; let walkLive;
const oid = () => new mongoose.Types.ObjectId();
const O = oid(); const S = oid(); const S2 = oid(); const OD = oid(); const SD = oid();

const dayOnlyBooking = (extra = {}) => ({
  ownerId: O, sitterId: S, petIds: [], date: '2026-12-15T00:00:00.000Z',
  startDate: '2026-12-15T00:00:00.000Z', endDate: '2026-12-15T00:00:00.000Z', timeSlot: 'All Day',
  serviceDay: '2026-12-15', endDay: '2026-12-15', dayOnly: true,
  status: 'paid', paymentStatus: 'paid', paidAt: new Date('2026-12-10T10:00:00Z'), confirmationStatus: 'awaiting_start',
  serviceType: 'dog_walking', handoverCode: '1234',
  pricing: { basePrice: 10, totalPrice: 12, commission: 2, netPayout: 10, currency: 'EUR' },
  ...extra,
});

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner');
  Sitter = require('../src/models/Sitter');
  Booking = require('../src/models/Booking');
  Block = require('../src/models/Block');
  ctrl = require('../src/controllers/bookingController');
  sched = require('../src/services/handoverScheduler');
  walkLive = require('../src/services/walkLive0912');
  const now = new Date();
  await Owner.collection.insertMany([
    { _id: O, name: 'Olga Martin', email: 'olga661@example.test', mobile: '0611111111', address: '5 rue du Secret, Paris', location: { type: 'Point', coordinates: [2.35, 48.85], city: 'Paris' }, createdAt: now, updatedAt: now },
    { _id: OD, name: 'Dana Smith', email: 'dana661@example.test', mobile: '+12145550000', country: 'US', location: { type: 'Point', coordinates: [-96.8, 32.78], city: 'Dallas' }, createdAt: now, updatedAt: now },
  ]);
  await Sitter.collection.insertMany([
    { _id: S, name: 'Sam Durand', email: 'sam661@example.test', mobile: '0622222222', address: '9 rue Cachée, Paris', location: { type: 'Point', coordinates: [2.36, 48.86], city: 'Paris' }, createdAt: now, updatedAt: now },
    { _id: S2, name: 'Tiers Autre', email: 'tiers661@example.test', mobile: '0633333333', createdAt: now, updatedAt: now },
    { _id: SD, name: 'Sky Jones', email: 'sky661@example.test', mobile: '+12145551111', location: { type: 'Point', coordinates: [-96.79, 32.77], city: 'Dallas' }, createdAt: now, updatedAt: now },
  ]);
}, 60000);
afterAll(async () => { jest.useRealTimers(); await mongoose.disconnect(); if (mongo) await mongo.stop(); });
afterEach(() => { jest.useRealTimers(); mockSend.mockClear(); });

const call = (fn, user, id, body = {}) => new Promise((resolve, reject) => {
  const req = { user, params: { id: String(id) }, body, query: {}, headers: {} };
  const res = { statusCode: 200, status(c) { this.statusCode = c; return this; }, json(x) { resolve({ status: this.statusCode, body: x }); } };
  Promise.resolve(fn(req, res)).catch(reject);
});
const asSitter = (id = S) => ({ id: String(id), role: 'sitter' });
const asOwner = (id = O) => ({ id: String(id), role: 'owner' });

// ── 1. Calcul pur de la fenêtre ─────────────────────────────────────────────
describe('fenêtre d\'un rendez-vous sans heure (pur)', () => {
  test('Paris (hiver, UTC+1) : remise dès 0 h locale = 23:00 UTC la veille, 22 h = 21:00 UTC, en retard à 21 h locale', () => {
    const w = rdv.dayWindow({ ...dayOnlyBooking(), timeZone661: 'Europe/Paris' });
    expect(w.opensAt.toISOString()).toBe('2026-12-14T23:00:00.000Z');
    expect(w.morningAt.toISOString()).toBe('2026-12-15T07:00:00.000Z');
    expect(w.overdueAt.toISOString()).toBe('2026-12-15T20:00:00.000Z');
    expect(w.closesAt.toISOString()).toBe('2026-12-15T21:00:00.000Z');
  });
  test('Dallas (hiver, UTC−6) : 0 h locale = 06:00 UTC, 22 h = 04:00 UTC le lendemain', () => {
    const w = rdv.dayWindow({ ...dayOnlyBooking(), timeZone661: 'America/Chicago' });
    expect(w.opensAt.toISOString()).toBe('2026-12-15T06:00:00.000Z');
    expect(w.closesAt.toISOString()).toBe('2026-12-16T04:00:00.000Z');
  });
  test('heure d\'été Paris (UTC+2) : 0 h locale = 22:00 UTC la veille', () => {
    const w = rdv.dayWindow({ ...dayOnlyBooking({ serviceDay: '2026-07-10', endDay: '2026-07-10', startDate: '2026-07-10T00:00:00.000Z' }), timeZone661: 'Europe/Paris' });
    expect(w.opensAt.toISOString()).toBe('2026-07-09T22:00:00.000Z');
  });
  test('sans fuseau posé : propriétaire peuplé (Dallas), sinon devise USD → Chicago, sinon Paris', () => {
    expect(rdv.bookingTimeZone({ ownerId: { _id: OD, location: { coordinates: [-96.8, 32.78] } } })).toBe('America/Chicago');
    expect(rdv.bookingTimeZone({ pricing: { currency: 'USD' } })).toBe('America/Chicago');
    expect(rdv.bookingTimeZone({})).toBe('Europe/Paris');
  });
  test('plusieurs jours : remise dès 0 h le 1er jour, ferme à 22 h le dernier', () => {
    const w = rdv.dayWindow({ ...dayOnlyBooking({ endDay: '2026-12-17', endDate: '2026-12-17T00:00:00.000Z' }), timeZone661: 'Europe/Paris' });
    expect(w.opensAt.toISOString()).toBe('2026-12-14T23:00:00.000Z');
    expect(w.closesAt.toISOString()).toBe('2026-12-17T21:00:00.000Z');
  });
  test('AVEC heure : aucune fenêtre 661, valeurs d\'avant (début − 2 h pour le code)', () => {
    const b = dayOnlyBooking({ dayOnly: false, startDate: '2026-12-15T14:00:00.000Z', timeSlot: '14:00' });
    expect(rdv.isDayOnly(b)).toBe(false);
    expect(rdv.dayWindow(b)).toBeNull();
    expect(ctrl.serviceStartAt661(b).toISOString()).toBe(ctrl.resolveBookingStartDate(b).toISOString());
    expect(ctrl.serviceEndAt661(b).toISOString()).toBe(ctrl.resolveBookingEndDate(b).toISOString());
    expect(ctrl.handoverOpensAt661(b).toISOString()).toBe('2026-12-15T12:00:00.000Z');
    // dayOnly true mais une heure dans le créneau → traité comme une réservation avec heure.
    expect(rdv.isDayOnly({ ...b, dayOnly: true })).toBe(false);
  });
  test('demande « jour seul » (rappels candidats) : 7 h – 22 h locale', () => {
    const w = rdv.postWindow({ dayOnly: true, startDate: '2026-12-15T00:00:00.000Z', endDate: '2026-12-15T00:00:00.000Z', startDay: '2026-12-15', endDay: '2026-12-15' }, 'Europe/Paris');
    expect(w.start.toISOString()).toBe('2026-12-15T06:00:00.000Z');
    expect(w.end.toISOString()).toBe('2026-12-15T21:00:00.000Z');
    expect(rdv.postWindow({ dayOnly: false, startDate: '2026-12-15T14:00:00.000Z' }, 'Europe/Paris')).toBeNull();
  });
});

// ── 2. Code de remise (startService / confirmService) ───────────────────────
describe('code de remise : jamais la veille, jamais refusé le jour même', () => {
  const start = async (b, iso, code = '1234') => { jest.useFakeTimers(DATE_ONLY); at(iso); const r = await call(ctrl.startService, asSitter(b.sitterId), b._id, { code }); jest.useRealTimers(); return r; };

  test('Paris : refusé la veille à 22 h 30 (ouvert avant 661) ; le jour même accepté dès la nuit (4 h), jamais bloqué', async () => {
    const b = await Booking.create(dayOnlyBooking({ timeZone661: 'Europe/Paris' }));
    let r = await start(b, '2026-12-14T21:30:00Z'); // 22 h 30 Paris la veille
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('SERVICE_NOT_STARTED_YET');
    expect(r.body.handoverOpensAt661).toBe('2026-12-14T23:00:00.000Z'); // 0 h Paris le jour même
    expect(r.body.dayOnly661).toBe(true);
    r = await start(b, '2026-12-15T03:00:00Z'); // 4 h Paris, le jour même : une remise matinale n'est jamais refusée
    expect(r.status).toBe(200);
    expect(r.body.confirmationStatus).toBe('in_progress');
  });

  test('Dallas (fuseau trouvé par le propriétaire, posé sur la réservation) : refusé la veille, accepté le jour même dès le matin', async () => {
    const b = await Booking.create(dayOnlyBooking({ ownerId: OD, sitterId: SD, pricing: { basePrice: 10, totalPrice: 12, commission: 2, netPayout: 10, currency: 'USD' } }));
    let r = await start(b, '2026-12-14T22:30:00Z'); // 16 h 30 Dallas la veille : ouvert avant 661
    expect(r.status).toBe(409);
    expect(r.body.handoverOpensAt661).toBe('2026-12-15T06:00:00.000Z'); // 0 h Dallas le jour même
    expect((await Booking.findById(b._id).lean()).timeZone661).toBe('America/Chicago');
    r = await start(b, '2026-12-15T05:30:00Z'); // 23 h 30 Dallas la veille
    expect(r.status).toBe(409);
    r = await start(b, '2026-12-15T12:30:00Z'); // 6 h 30 Dallas le jour même
    expect(r.status).toBe(200);
  });

  test('AVEC heure (14:00) : inchangé — refusé à 11 h 59 UTC, accepté à 12 h 01 UTC (début − 2 h)', async () => {
    const b = await Booking.create(dayOnlyBooking({ dayOnly: false, startDate: '2026-12-15T14:00:00.000Z', timeSlot: '14:00' }));
    let r = await start(b, '2026-12-15T11:59:00Z');
    expect(r.status).toBe(409);
    expect(r.body.dayOnly661).toBe(false);
    expect(new Date(r.body.startsAt).toISOString()).toBe('2026-12-15T14:00:00.000Z');
    r = await start(b, '2026-12-15T12:01:00Z');
    expect(r.status).toBe(200);
  });

  test('confirmService (propriétaire) : même fenêtre, refusé la veille', async () => {
    const b = await Booking.create(dayOnlyBooking({ timeZone661: 'Europe/Paris' }));
    jest.useFakeTimers(DATE_ONLY); at('2026-12-14T22:30:00Z');
    const r = await call(ctrl.confirmService, asOwner(), b._id);
    jest.useRealTimers();
    expect(r.status).toBe(409);
    expect(r.body.handoverOpensAt661).toBe('2026-12-14T23:00:00.000Z'); // 0 h Paris le jour même
  });
});

// ── 3. Automatismes ────────────────────────────────────────────────────────
describe('automatismes : rien la veille ni la nuit, « en retard » en fin de journée', () => {
  beforeEach(async () => { await Booking.deleteMany({}); });
  const typesSent = () => mockSend.mock.calls.map((c) => c[0].type);
  const tickAt = async (iso) => { jest.useFakeTimers(DATE_ONLY); at(iso); await sched.processHandoverMilestones(); jest.useRealTimers(); };

  test('planificateur de remise (Paris) : rien la veille, rien à 9 h, « remise non validée » à 21 h locale', async () => {
    const b = await Booking.create(dayOnlyBooking({ timeZone661: 'Europe/Paris' }));
    await tickAt('2026-12-14T22:45:00Z'); // 23 h 45 la veille (avant 661 : « dans 30 min » partait à 23 h 30)
    expect(mockSend).not.toHaveBeenCalled();
    await tickAt('2026-12-15T08:00:00Z'); // 9 h (avant 661 : « en retard » dès 1 h du matin)
    expect(mockSend).not.toHaveBeenCalled();
    const mid = await Booking.findById(b._id).lean();
    expect(mid.handover.pickupReminderAt).toBeTruthy(); // jalon posé sans notification
    expect(mid.handover.pickupOverdueAt || null).toBeNull();
    await tickAt('2026-12-15T20:01:00Z'); // 21 h 01 Paris
    expect(typesSent()).toEqual(['handover_pickup_overdue', 'handover_pickup_overdue']); // les deux parties
  });

  test('planificateur de remise AVEC heure : inchangé (« dans 30 min » puis « en retard » à début + 1 h)', async () => {
    await Booking.create(dayOnlyBooking({ dayOnly: false, startDate: '2026-12-15T14:00:00.000Z', timeSlot: '14:00' }));
    await tickAt('2026-12-15T13:40:00Z');
    expect(typesSent()).toEqual(['handover_pickup_soon', 'handover_pickup_soon']);
    mockSend.mockClear();
    await tickAt('2026-12-15T15:01:00Z');
    expect(typesSent()).toEqual(['handover_pickup_overdue', 'handover_pickup_overdue']);
  });

  test('« c\'est l\'heure » (service_start_due) : pas à 7 h 30, envoyé à 8 h locale (Dallas)', async () => {
    await Booking.create(dayOnlyBooking({ ownerId: OD, sitterId: SD, timeZone661: 'America/Chicago' }));
    jest.useFakeTimers(DATE_ONLY);
    at('2026-12-15T06:00:00Z'); // minuit Dallas (avant 661 : envoyé dès 18 h la veille)
    await ctrl.processServiceStartReminders();
    at('2026-12-15T13:30:00Z'); // 7 h 30 Dallas
    await ctrl.processServiceStartReminders();
    expect(mockSend).not.toHaveBeenCalled();
    at('2026-12-15T14:01:00Z'); // 8 h 01 Dallas
    await ctrl.processServiceStartReminders();
    jest.useRealTimers();
    expect(typesSent()).toEqual(['service_start_due', 'handover_code_669']); // 669 — et le propriétaire reçoit son code
  });

  test('rappel T-72 h : repère 8 h locale, jamais la nuit', async () => {
    await Booking.create(dayOnlyBooking({ timeZone661: 'Europe/Paris' }));
    jest.useFakeTimers(DATE_ONLY);
    at('2026-12-12T01:00:00Z'); // 2 h du matin, 3 jours avant (avant 661 : envoyé ici)
    await ctrl.processServiceStartT72hReminders();
    expect(mockSend).not.toHaveBeenCalled();
    at('2026-12-12T07:01:00Z'); // 8 h 01 Paris
    await ctrl.processServiceStartT72hReminders();
    jest.useRealTimers();
    expect(typesSent()).toEqual(['service_start_t72h']);
  });

  test('« fin de service » : pas en journée, envoyé à 21 h 55 locale', async () => {
    await Booking.create(dayOnlyBooking({ timeZone661: 'Europe/Paris', confirmationStatus: 'in_progress', serviceStartedAt: new Date('2026-12-15T09:00:00Z') }));
    jest.useFakeTimers(DATE_ONLY);
    at('2026-12-15T12:00:00Z'); // 13 h (avant 661 : la fin était minuit UTC, déjà passée → envoyé dès le démarrage)
    await ctrl.processServiceEndReminders();
    expect(mockSend).not.toHaveBeenCalled();
    at('2026-12-15T20:56:00Z'); // 21 h 56 Paris
    await ctrl.processServiceEndReminders();
    jest.useRealTimers();
    expect(typesSent()).toEqual(['service_end_soon']);
  });

  test('promenade en direct possible toute la journée (avant 661 : seulement autour de minuit UTC)', () => {
    const b = { ...dayOnlyBooking({ timeZone661: 'Europe/Paris' }), status: 'paid' };
    expect(walkLive.isBookingInProgress(b, new Date('2026-12-15T12:00:00Z'))).toBe(true);
    expect(walkLive.isBookingInProgress(b, new Date('2026-12-17T12:00:00Z'))).toBe(false);
  });
});

// ── 4. Champs renvoyés à l'app + meeting661 ─────────────────────────────────
describe('détail de réservation : dayOnly661, handoverOpensAt661, meeting661', () => {
  const detail = (user, id) => call(ctrl.getBookingDetail, user, id);

  test('jour seul payé, propriétaire : champs 661 + lieu chez le propriétaire, téléphones, prénoms', async () => {
    const b = await Booking.create(dayOnlyBooking({ timeZone661: 'Europe/Paris', serviceLocation: 'at_owner' }));
    const r = await detail(asOwner(), b._id);
    expect(r.status).toBe(200);
    expect(r.body.dayOnly661).toBe(true);
    expect(r.body.handoverOpensAt661).toBe('2026-12-14T23:00:00.000Z'); // 0 h Paris le jour même
    expect(r.body.meeting661).toEqual({
      placeLabel: 'owner_home', whose: 'owner', address: '5 rue du Secret, Paris', lat: 48.85, lng: 2.35,
      ownerPhone: '0611111111', providerPhone: '0622222222', ownerFirstName: 'Olga', providerFirstName: 'Sam',
    });
    expect(r.body.booking.meeting661).toEqual(r.body.meeting661);
  });

  test('garde chez le gardien, vue du gardien : adresse et position du gardien', async () => {
    const b = await Booking.create(dayOnlyBooking({ serviceLocation: 'at_sitter', serviceType: 'pet_sitting' }));
    const r = await detail(asSitter(), b._id);
    expect(r.body.meeting661.placeLabel).toBe('provider_home');
    expect(r.body.meeting661.whose).toBe('provider');
    expect(r.body.meeting661.address).toBe('9 rue Cachée, Paris');
    expect(r.body.meeting661.lat).toBe(48.86);
  });

  test('point de rendez-vous : le texte choisi, sans position inventée', async () => {
    const b = await Booking.create(dayOnlyBooking({ serviceLocation: 'meeting_point', meetingPoint: 'Entrée du parc Monceau' }));
    const m = (await detail(asOwner(), b._id)).body.meeting661;
    expect(m).toMatchObject({ placeLabel: 'meeting_point', whose: 'owner', address: 'Entrée du parc Monceau' });
    expect(m).not.toHaveProperty('lat');
  });

  test('donnée absente = champ absent (propriétaire de Dallas sans adresse)', async () => {
    const b = await Booking.create(dayOnlyBooking({ ownerId: OD, sitterId: SD }));
    const m = (await detail(asOwner(OD), b._id)).body.meeting661;
    expect(m).not.toHaveProperty('address');
    expect(m.lat).toBe(32.78);
    expect(m.ownerPhone).toBe('+12145550000');
  });

  test.each([
    ['non payée (agreed)', { status: 'agreed', paymentStatus: 'pending', paidAt: null }],
    ['annulée', { status: 'cancelled', paymentStatus: 'paid' }],
    ['remboursée', { status: 'refunded', paymentStatus: 'refunded' }],
    ['payée puis remboursement posé', { refundedAt: new Date() }],
  ])('%s : meeting661 null des deux côtés', async (_, extra) => {
    const b = await Booking.create(dayOnlyBooking(extra));
    const a = await detail(asOwner(), b._id);
    const s = await detail(asSitter(), b._id);
    expect(a.body.meeting661).toBeNull();
    expect(s.body.meeting661).toBeNull();
  });

  test('un tiers : 403 sur le détail, et le constructeur ne renvoie rien', async () => {
    const b = await Booking.create(dayOnlyBooking());
    const r = await detail(asSitter(S2), b._id);
    expect(r.status).toBe(403);
    expect(JSON.stringify(r.body)).not.toMatch(/0611111111|rue du Secret/);
    const { buildMeeting661 } = require('../src/utils/meeting661');
    expect(await buildMeeting661(b, asSitter(S2))).toBeNull();
    expect(await buildMeeting661(b, { id: String(S), role: 'walker' })).toBeNull(); // bon id, mauvais rôle
  });

  test('blocage entre les deux : meeting661 null', async () => {
    const b = await Booking.create(dayOnlyBooking());
    const blk = await Block.collection.insertOne({ blockerId: O, blockedId: S, blockerModel: 'Owner', blockedModel: 'Sitter', createdAt: new Date(), updatedAt: new Date() });
    const r = await detail(asOwner(), b._id);
    await Block.collection.deleteOne({ _id: blk.insertedId });
    expect(r.body.meeting661).toBeNull();
  });

  test('AVEC heure : dayOnly661 false, code ouvert 2 h avant le début (inchangé)', async () => {
    const b = await Booking.create(dayOnlyBooking({ dayOnly: false, startDate: '2026-12-15T14:00:00.000Z', timeSlot: '14:00' }));
    const r = await detail(asOwner(), b._id);
    expect(r.body.dayOnly661).toBe(false);
    expect(r.body.handoverOpensAt661).toBe('2026-12-15T12:00:00.000Z');
  });
});
