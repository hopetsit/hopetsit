/**
 * 0912 (lot H) — DIRECT D'UNE PROMENADE : arrêt automatique après 3 h sans
 * activité, décidé par le serveur. Vraie base Mongo en mémoire, vrais modèles,
 * vrais contrôleurs ; HORLOGE CONTRÔLÉE (`walkLive0912.clock.now`).
 *
 * Ce que ces tests empêchent de revenir :
 *   · un direct fermé avant 3 h, ou jamais fermé (app fermée / hors ligne) ;
 *   · le bruit GPS, des coordonnées identiques, une lecture ou une reconnexion
 *     qui prolongent le direct indéfiniment ;
 *   · un arrêt du direct qui touche à la réservation (statut, restitution,
 *     versement) ;
 *   · deux promenades qui partagent le même délai.
 */
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');

const mockSend = jest.fn(async () => ({}));
jest.mock('../src/services/notificationSender', () => ({
  sendNotification: (...a) => mockSend(...a),
}));
const mockEmitToWalk = jest.fn();
const mockEmitToUser = jest.fn();
jest.mock('../src/sockets/emitter', () => ({
  emitToWalk: (...a) => mockEmitToWalk(...a),
  emitToUser: (...a) => mockEmitToUser(...a),
}));

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo;
let Booking;
let WalkSession;
let live;
let ctrl;

const H = 60 * 60 * 1000;
const MIN = 60 * 1000;
const T0 = new Date('2026-12-09T09:00:00.000Z');
let nowMs = T0.getTime();
const at = (ms) => { nowMs = T0.getTime() + ms; };

// Paris, puis des points à ~80 m, ~160 m… vers le nord (1e-3° de latitude ≈ 111 m).
const BASE = { lat: 48.8566, lng: 2.3522 };
const north = (m) => ({ lat: BASE.lat + m / 111195, lng: BASE.lng });

const ownerId = new mongoose.Types.ObjectId();
const walkerId = new mongoose.Types.ObjectId();
const sitterId = new mongoose.Types.ObjectId();

const mockRes = () => {
  const r = { statusCode: 200, body: null };
  r.status = (c) => { r.statusCode = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
};
const call = async (fn, { user, params = {}, body = {}, query = {} }) => {
  const res = mockRes();
  await fn({ user, params, body, query }, res);
  return res;
};
const WALKER = { id: String(walkerId), role: 'walker' };
const SITTER = { id: String(sitterId), role: 'sitter' };
const OWNER = { id: String(ownerId), role: 'owner' };

async function makeBooking(extra = {}) {
  const petId = new mongoose.Types.ObjectId();
  await mongoose.connection.collection('pets').insertOne({ _id: petId, petName: extra.petName || 'Rex' });
  const doc = {
    ownerId,
    walkerId: extra.sitter ? null : walkerId,
    sitterId: extra.sitter ? sitterId : null,
    petIds: [petId],
    date: '2026-12-09',
    startDate: '2026-12-09T09:00:00.000Z',
    endDate: '2026-12-09T10:00:00.000Z',
    timeSlot: '10:00 - 11:00',
    status: 'paid',
    paymentStatus: 'paid',
    payoutStatus: 'scheduled',
    confirmationStatus: 'in_progress',
    paidAt: new Date(T0.getTime() - H),
    autoReleaseAt: null,
    scheduledPayoutAt: new Date(T0.getTime() + 2 * H),
    handover: { pickupProviderAt: T0, returnProviderAt: null, returnOwnerConfirmedAt: null },
    pricing: { basePrice: 5, totalPrice: 6, commission: 1, netPayout: 5 },
    createdAt: T0,
    updatedAt: T0,
  };
  delete extra.petName;
  delete extra.sitter;
  Object.assign(doc, extra);
  const { insertedId } = await mongoose.connection.collection('bookings').insertOne(doc);
  return String(insertedId);
}

const bookingSnapshot = async (id) => {
  const b = await mongoose.connection.collection('bookings').findOne({ _id: new mongoose.Types.ObjectId(id) });
  return JSON.parse(JSON.stringify(b));
};

async function start(bookingId, user = WALKER) {
  const r = await call(ctrl.startWalk, { user, body: { bookingId } });
  expect(r.statusCode).toBe(201);
  return r.body.walk.id;
}
const push = (walkId, p, user = WALKER, accuracy) => call(ctrl.pushPosition, {
  user, params: { id: walkId }, body: { lat: p.lat, lng: p.lng, ...(accuracy != null ? { accuracy } : {}) },
});
const ownerActive = (bookingId) => call(ctrl.getActiveWalk, { user: OWNER, query: { bookingId } });
const providerActive = (bookingId, user = WALKER) => call(ctrl.getActiveWalk, { user, query: { bookingId } });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  Booking = require('../src/models/Booking');
  WalkSession = require('../src/models/WalkSession');
  require('../src/models/Pet');
  live = require('../src/services/walkLive0912');
  ctrl = require('../src/controllers/walkController');
  live.clock.now = () => new Date(nowMs);
}, 60000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

beforeEach(async () => {
  at(0);
  mockSend.mockClear();
  mockEmitToWalk.mockClear();
  mockEmitToUser.mockClear();
  await mongoose.connection.collection('bookings').deleteMany({});
  await mongoose.connection.collection('walksessions').deleteMany({});
  await mongoose.connection.collection('pets').deleteMany({});
});

test('2 h 59 sans activité : le direct reste ouvert ; à 3 h il se ferme pour les DEUX comptes', async () => {
  const b = await makeBooking();
  const w = await start(b);
  await push(w, BASE); // 1re position = ancre (le démarrage a lancé le délai)

  at(2 * H + 59 * MIN);
  const o = await ownerActive(b);
  expect(o.body.walk).toBeTruthy();
  expect(o.body.walk.status).toBe('active');
  expect(o.body.walk.remainingMs).toBe(MIN);
  const p = await providerActive(b);
  expect(p.body.walk.status).toBe('active');

  at(3 * H);
  const o2 = await ownerActive(b);
  expect(o2.body.walk).toBeNull();
  expect(o2.body.lastEnded.endReason).toBe('inactivity');
  const p2 = await call(ctrl.pawmapWalks, { user: WALKER });
  expect(p2.body.items).toHaveLength(1);
  expect(p2.body.items[0].walk).toBeNull();
  expect(p2.body.items[0].lastEnded.endReason).toBe('inactivity');
  const ow = await call(ctrl.pawmapWalks, { user: OWNER });
  expect(ow.body.items[0].walk).toBeNull();
  expect(ow.body.items[0].lastEnded.endReason).toBe('inactivity');

  // Le téléphone qui revient en ligne : 410 → le client coupe sa collecte.
  const late = await push(w, north(500));
  expect(late.statusCode).toBe(410);
  expect(late.body.code).toBe('WALK_LIVE_ENDED');
  expect(late.body.endReason).toBe('inactivity');
  // Annoncé à la salle de la promenade et aux deux comptes.
  expect(mockEmitToWalk).toHaveBeenCalledWith(w, 'walk.ended', expect.objectContaining({ reason: 'inactivity' }));
  expect(mockEmitToUser).toHaveBeenCalledWith('owner', String(ownerId), 'walk.ended', expect.anything());
  expect(mockEmitToUser).toHaveBeenCalledWith('walker', String(walkerId), 'walk.ended', expect.anything());
});

test('sans AUCUNE lecture (app fermée, hors ligne) : le passage périodique ferme le direct à 3 h', async () => {
  const b = await makeBooking();
  const w = await start(b);
  at(2 * H + 59 * MIN);
  expect(await live.expireInactiveWalks()).toBe(0);
  expect((await WalkSession.findById(w).lean()).status).toBe('active');
  at(3 * H);
  expect(await live.expireInactiveWalks()).toBe(1);
  const doc = await WalkSession.findById(w).lean();
  expect(doc.status).toBe('ended');
  expect(doc.endReason).toBe('inactivity');
  expect(await live.expireInactiveWalks()).toBe(0); // idempotent
});

test('un déplacement significatif CONFIRMÉ relance le délai de 3 h', async () => {
  const b = await makeBooking();
  const w = await start(b);
  await push(w, BASE);
  at(2 * H);
  const r1 = await push(w, north(80), WALKER, 12);
  expect(r1.body.counted).toBe(false); // 1er point loin : en attente de confirmation
  at(2 * H + 30 * 1000);
  const r2 = await push(w, north(95), WALKER, 12);
  expect(r2.body.counted).toBe(true);
  expect(new Date(r2.body.walk.lastActivityAt).getTime()).toBe(T0.getTime() + 2 * H + 30 * 1000);

  at(3 * H + 10 * MIN); // l'ancien délai est dépassé : toujours ouvert
  expect((await ownerActive(b)).body.walk.status).toBe('active');
  at(5 * H + 29 * 1000); // 2 h 59 min 59 s après l'activité : ouvert
  expect((await ownerActive(b)).body.walk.status).toBe('active');
  at(5 * H + 30 * 1000); // 3 h pile après l'activité : fermé
  expect((await ownerActive(b)).body.walk).toBeNull();
});

test('la reprise explicite du prestataire relance le délai ; après 3 h elle ne rouvre rien', async () => {
  const b = await makeBooking();
  const w = await start(b);
  at(2 * H + 50 * MIN);
  const r = await call(ctrl.resumeWalk, { user: WALKER, params: { id: w } });
  expect(r.statusCode).toBe(200);
  at(5 * H + 49 * MIN);
  expect((await ownerActive(b)).body.walk.status).toBe('active');
  at(5 * H + 50 * MIN);
  const late = await call(ctrl.resumeWalk, { user: WALKER, params: { id: w } });
  expect(late.statusCode).toBe(410);
  expect(late.body.endReason).toBe('inactivity');
  // Le propriétaire ne peut pas « reprendre » à la place du prestataire.
  const b2 = await makeBooking({ petName: 'Luna' });
  const w2 = await start(b2);
  const forbidden = await call(ctrl.resumeWalk, { user: OWNER, params: { id: w2 } });
  expect(forbidden.statusCode).toBe(403);
});

test('bruit GPS, coordonnées identiques, saut isolé, point imprécis : ne prolongent PAS', async () => {
  const b = await makeBooking();
  const w = await start(b);
  await push(w, BASE);
  // Jusqu'à 2 h 55 : un point toutes les 5 min, sans jamais un vrai déplacement.
  for (let m = 5; m <= 175; m += 5) {
    at(m * MIN);
    const k = m % 4;
    let r;
    if (k === 0) r = await push(w, north(20)); // bruit < 50 m
    else if (k === 1) r = await push(w, north(20)); // coordonnées identiques
    else if (k === 2) {
      r = await push(w, north(400)); // saut isolé…
      expect(r.body.counted).toBe(false);
      at(m * MIN + 20 * 1000);
      r = await push(w, north(10)); // …puis retour près de l'ancre
    } else r = await push(w, north(600), WALKER, 450); // très imprécis
    expect(r.statusCode).toBe(200);
    expect(r.body.counted).toBe(false);
  }
  const doc = await WalkSession.findById(w).lean();
  expect(doc.lastActivityAt.getTime()).toBe(T0.getTime());
  expect(doc.lastSignalAt.getTime()).toBeGreaterThan(T0.getTime()); // le signal, lui, est vivant
  at(3 * H);
  expect((await ownerActive(b)).body.walk).toBeNull();
});

test('reconnexion seule (renvoi du dernier point, lectures répétées) : ne prolonge PAS', async () => {
  const b = await makeBooking();
  const w = await start(b);
  await push(w, BASE);
  at(1 * H);
  await push(w, north(120)); // un point loin, jamais confirmé…
  for (let m = 70; m < 180; m += 10) {
    at(m * MIN);
    // …la reconnexion renvoie EXACTEMENT le même point : jamais une confirmation.
    const r = await push(w, north(120));
    expect(r.body.counted).toBe(false);
    await ownerActive(b);
    await providerActive(b);
    await call(ctrl.pawmapWalks, { user: WALKER });
    await call(ctrl.pawmapWalks, { user: OWNER });
  }
  at(3 * H);
  const o = await ownerActive(b);
  expect(o.body.walk).toBeNull();
  expect(o.body.lastEnded.endReason).toBe('inactivity');
});

test('« Position indisponible » : signal absent depuis 5 min tant que le direct est actif', async () => {
  const b = await makeBooking();
  const w = await start(b);
  expect((await ownerActive(b)).body.walk.signalStale).toBe(true); // aucune position encore
  await push(w, BASE);
  at(4 * MIN);
  expect((await ownerActive(b)).body.walk.signalStale).toBe(false);
  at(6 * MIN);
  const o = await ownerActive(b);
  expect(o.body.walk.status).toBe('active');
  expect(o.body.walk.signalStale).toBe(true);
});

test('AUCUN état financier ne change : ni à l\'arrêt automatique, ni à l\'arrêt manuel', async () => {
  const b = await makeBooking();
  const before = await bookingSnapshot(b);
  const w = await start(b);
  await push(w, BASE);
  at(3 * H);
  await live.expireInactiveWalks();
  expect((await WalkSession.findById(w).lean()).endReason).toBe('inactivity');
  expect(await bookingSnapshot(b)).toEqual(before);

  // Relance (promenade toujours éligible) puis arrêt manuel.
  const w2 = await start(b);
  expect(w2).not.toBe(w);
  const stop = await call(ctrl.endWalk, { user: WALKER, params: { id: w2 } });
  expect(stop.statusCode).toBe(200);
  expect(stop.body.walk.endReason).toBe('manual');
  const after = await bookingSnapshot(b);
  expect(after).toEqual(before);
  expect(after.status).toBe('paid');
  expect(after.paymentStatus).toBe('paid');
  expect(after.payoutStatus).toBe('scheduled');
  expect(after.confirmationStatus).toBe('in_progress');
  expect(after.handover.returnProviderAt).toBeNull();
  expect(after.handover.returnOwnerConfirmedAt).toBeNull();
  // Aucune écriture de portefeuille, aucun e-mail/push de versement.
  expect(await mongoose.connection.collection('wallettransactions').countDocuments()).toBe(0);
  const types = mockSend.mock.calls.map((c) => c[0].type);
  expect(types.every((t) => t === 'walk_started' || t === 'walk_finished')).toBe(true);
  expect(types.filter((t) => t === 'walk_finished')).toHaveLength(1); // seulement l'arrêt MANUEL
});

test('deux promenades restent séparées : l\'activité de l\'une ne prolonge pas l\'autre', async () => {
  const bA = await makeBooking({ petName: 'Rex' });
  const bB = await makeBooking({ petName: 'Luna', sitter: true });
  const wA = await start(bA, WALKER);
  const wB = await start(bB, SITTER);
  await push(wA, BASE);
  await push(wB, BASE, SITTER);
  at(2 * H);
  await push(wA, north(80));
  at(2 * H + MIN);
  expect((await push(wA, north(100))).body.counted).toBe(true);
  // Le gardien ne peut pas envoyer de position dans la promenade du promeneur.
  expect((await push(wA, north(300), SITTER)).statusCode).toBe(403);

  at(3 * H);
  expect((await ownerActive(bA)).body.walk.status).toBe('active');
  const ob = await ownerActive(bB);
  expect(ob.body.walk).toBeNull();
  expect(ob.body.lastEnded.endReason).toBe('inactivity');
  const ow = await call(ctrl.pawmapWalks, { user: OWNER });
  const byBooking = Object.fromEntries(ow.body.items.map((i) => [i.bookingId, i]));
  expect(byBooking[bA].walk.status).toBe('active');
  expect(byBooking[bA].petNames).toEqual(['Rex']);
  expect(byBooking[bB].walk).toBeNull();
  expect(byBooking[bB].petNames).toEqual(['Luna']);
});

test('relance : nouvelle session, l\'ancienne est fermée « restarted » ; service fini = plus de relance', async () => {
  const b = await makeBooking();
  const w1 = await start(b);
  const w2 = await start(b);
  expect((await WalkSession.findById(w1).lean()).endReason).toBe('restarted');
  expect((await WalkSession.findById(w2).lean()).status).toBe('active');

  const done = await makeBooking({ confirmationStatus: 'awaiting_confirmation' });
  const r = await call(ctrl.startWalk, { user: WALKER, body: { bookingId: done } });
  expect(r.statusCode).toBe(409);
  expect(r.body.code).toBe('WALK_NOT_ELIGIBLE');
  // Et la PawMap ne propose pas « Lancer le direct » sur un service fini.
  const pm = await call(ctrl.pawmapWalks, { user: WALKER });
  expect(pm.body.items.map((i) => i.bookingId)).toEqual([b]);
});

test('PawMap prestataire : la promenade apparaît dans son créneau, pas des heures avant', async () => {
  const later = await makeBooking({
    confirmationStatus: 'awaiting_start',
    startDate: '2026-12-09T15:00:00.000Z',
    endDate: '2026-12-09T16:00:00.000Z',
  });
  let pm = await call(ctrl.pawmapWalks, { user: WALKER });
  expect(pm.body.items).toHaveLength(0);
  at(6 * H - 20 * MIN); // 14 h 40 UTC : 20 min avant le début
  pm = await call(ctrl.pawmapWalks, { user: WALKER });
  expect(pm.body.items.map((i) => i.bookingId)).toEqual([later]);
  expect(pm.body.items[0].walk).toBeNull();
});
