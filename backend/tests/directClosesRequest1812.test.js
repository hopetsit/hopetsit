// 18/12/2026 (BOB, accord de Daniel) — réservation directe payée → la demande correspondante se ferme ; annulée → rouvre.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
jest.mock('../src/services/paymentAlert0410', () => ({ alertBookingPaid: jest.fn() }));
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { matchRequest, coverage } = require('../src/services/directBookingClosesRequest1812');

let mongo; let Booking; let Post; let db; const oid = () => new mongoose.Types.ObjectId();
const OWNER = oid(); const REX = oid(); const MIA = oid();
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db; Booking = require('../src/models/Booking'); Post = require('../src/models/Post');
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
beforeEach(async () => {
  for (const c of ['posts', 'bookings', 'applications', 'owners']) await db.collection(c).deleteMany({});
  await db.collection('owners').insertOne({ _id: OWNER, email: 'o@x.io', name: 'O' });
});
const post = async (more = {}) => (await Post.collection.insertOne({ ownerId: OWNER, postType: 'request', status: 'open', hidden: false, serviceTypes: ['pet_sitting'], petIds: [REX], startDay: '2027-01-10', endDay: '2027-01-12', startDate: new Date('2027-01-10T09:00:00Z'), endDate: new Date('2027-01-12T09:00:00Z'), createdAt: new Date(), ...more })).insertedId;
const booking = async (more = {}) => {
  const b = new Booking({ ownerId: OWNER, sitterId: oid(), petIds: [REX], date: '2027-01-10', startDate: '2027-01-10T09:00:00.000Z', endDate: '2027-01-12T09:00:00.000Z', timeSlot: '09:00', serviceType: 'pet_sitting', pricing: { basePrice: 50 }, status: 'agreed', paymentStatus: 'pending', ...more });
  await b.save({ validateBeforeSave: false }); return b;
};
const pay = async (b) => { b.status = 'paid'; b.paymentStatus = 'paid'; await b.save({ validateBeforeSave: false }); };
const reserved = async (id, want) => {
  for (let i = 0; i < 40; i += 1) {
    const p = await Post.findById(id).lean(); const v = p.reservedBy && p.reservedBy.bookingId ? String(p.reservedBy.bookingId) : null;
    if (v === want) return v; await new Promise((r) => setTimeout(r, 25));
  }
  const p = await Post.findById(id).lean(); return p.reservedBy && p.reservedBy.bookingId ? String(p.reservedBy.bookingId) : null;
};

test('avant le paiement : ouverte ; au paiement : réservée ; annulée : rouverte', async () => {
  const id = await post(); const b = await booking();
  await new Promise((r) => setTimeout(r, 150)); expect(await reserved(id, null)).toBeNull();
  await pay(b); expect(await reserved(id, String(b._id))).toBe(String(b._id));
  expect((await Post.findById(id).lean()).status).toBe('open');
  b.status = 'cancelled'; b.paymentStatus = 'refunded'; await b.save({ validateBeforeSave: false });
  expect(await reserved(id, null)).toBeNull();
});
test('réservation chargée en entier (propriétaire, gardien, animaux), comme au vrai paiement', async () => {
  const id = await post(); const sitterId = oid();
  await db.collection('sitters').insertOne({ _id: sitterId, name: 'S', email: 's@x.io' });
  await db.collection('pets').insertOne({ _id: REX, petName: 'Rex', ownerId: OWNER });
  require('../src/models/Owner'); require('../src/models/Sitter'); require('../src/models/Pet');
  const { _id } = await booking({ sitterId });
  const b = await Booking.findById(_id).populate('ownerId').populate('sitterId').populate('petIds');
  expect(b.ownerId.name).toBe('O');
  await pay(b); expect(await reserved(id, String(_id))).toBe(String(_id));
  expect(String((await Post.findById(id).lean()).reservedBy.providerId)).toBe(String(sitterId));
});
test('payée puis service terminé : la demande reste réservée', async () => {
  const id = await post(); const b = await booking(); await pay(b); await reserved(id, String(b._id));
  b.status = 'completed'; await b.save({ validateBeforeSave: false }); await new Promise((r) => setTimeout(r, 150));
  expect(await reserved(id, String(b._id))).toBe(String(b._id));
});
test.each([
  ['autre propriétaire', { ownerId: oid() }], ['autres dates', { startDay: '2027-02-10', endDay: '2027-02-12' }],
  ['réservation trop courte', { endDay: '2027-01-20' }], ['autre service', { serviceTypes: ['dog_walking'] }],
  ['autre animal', { petIds: [MIA] }], ['dates à prévoir', { startDay: '', endDay: '', startDate: null, endDate: null }],
])('%s : la demande reste ouverte', async (_n, more) => {
  const id = await post(more); const b = await booking(); await pay(b);
  await new Promise((r) => setTimeout(r, 200)); expect(await reserved(id, null)).toBeNull();
});
test('réservation venue d\'une candidature : ce chemin ne touche à rien', async () => {
  const id = await post(); const b = await booking();
  await db.collection('applications').insertOne({ bookingId: b._id, postId: oid() }); await pay(b);
  await new Promise((r) => setTimeout(r, 200)); expect(await reserved(id, null)).toBeNull();
});
test('deux demandes possibles : une seule se ferme, la mieux couverte', async () => {
  const large = await post({ startDay: '2027-01-09' }); const exacte = await post();
  const b = await booking(); await pay(b);
  expect(await reserved(exacte, String(b._id))).toBe(String(b._id)); expect(await reserved(large, null)).toBeNull();
});
test('promenade du jour, sans type écrit sur la réservation', () => {
  const p = { serviceTypes: ['dog_walking'], startDay: '2027-01-10', endDay: '2027-01-10' };
  expect(matchRequest({ walkerId: oid(), startDate: '2027-01-10T17:00:00Z' }, [p])).toBe(p);
  expect(coverage({ startDate: 'x' }, p)).toBe(0); expect(matchRequest({}, null)).toBeNull();
});

// 676 — fin de la garde : la demande d'une réservation DIRECTE se ferme (avant : jamais, effacée 48 h après sa fin).
describe('676 : réservation directe terminée', () => {
  const svc = require('../src/services/directBookingClosesRequest1812');
  const wait = () => new Promise((r) => setTimeout(r, 150));
  const reservedOne = async (more = {}) => {
    const id = await post(); const b = await booking(more); await pay(b);
    expect(await reserved(id, String(b._id))).toBe(String(b._id)); return { id, b };
  };
  test('retour confirmé : fermée, toujours reliée à sa réservation ; rappelée : rien de plus', async () => {
    const { id, b } = await reservedOne(); const autre = await post({ startDay: '2027-03-01', endDay: '2027-03-02' });
    b.confirmationStatus = 'confirmed'; await b.save({ validateBeforeSave: false }); await wait();
    await svc.onDirectBookingFinished(b);
    const p = await Post.findById(id).lean();
    expect(p.status).toBe('closed'); expect(p.closedAt).toBeInstanceOf(Date); expect(p.closedReason).toBe('booking_completed');
    expect(String(p.reservedBy.bookingId)).toBe(String(b._id));
    expect((await Post.findById(autre).lean()).status).toBe('open');
    expect(await svc.onDirectBookingFinished(b)).toBe(0);
  });
  test('garde en cours, en attente ou en litige : rien ne se ferme', async () => {
    const { id, b } = await reservedOne();
    for (const cs of ['awaiting_start', 'in_progress', 'awaiting_confirmation', 'disputed']) {
      b.confirmationStatus = cs; expect(await svc.onDirectBookingFinished(b)).toBe(0);
    }
    expect((await Post.findById(id).lean()).status).toBe('open');
  });
  test('annulée : jamais fermée, même si un retour était confirmé', () => {
    expect(svc.isFinished({ status: 'refunded', paymentStatus: 'refunded', confirmationStatus: 'confirmed' })).toBe(false);
    expect(svc.isFinished({ status: 'paid', paymentStatus: 'paid', confirmationStatus: 'confirmed' })).toBe(true);
    expect(svc.isFinished(null)).toBe(false);
  });
  test('venue d\'une candidature : ce chemin ne touche à rien', async () => {
    const b = await booking({ status: 'paid', paymentStatus: 'paid', confirmationStatus: 'confirmed' });
    const id = await post({ reservedBy: { bookingId: b._id, providerRole: 'sitter' } });
    await db.collection('applications').insertOne({ bookingId: b._id, postId: id });
    expect(await svc.onDirectBookingFinished(b)).toBe(0); expect((await Post.findById(id).lean()).status).toBe('open');
  });

  // Par le VRAI modèle : rien n'est appelé à la main, seule une sauvegarde déclenche.
  describe('par une vraie sauvegarde', () => {
    const closed = async (id) => {
      for (let i = 0; i < 40; i += 1) { if ((await Post.findById(id).lean()).status === 'closed') return true; await new Promise((r) => setTimeout(r, 25)); }
      return false;
    };
    const save = async (b, more) => { Object.assign(b, more); await b.save({ validateBeforeSave: false }); };
    afterEach(() => { jest.restoreAllMocks(); delete process.env.DIRECT_CLOSES_REQUEST_1812; });
    test.each([['retour confirmé', { confirmationStatus: 'confirmed' }], ['ancien statut « terminée »', { status: 'completed' }]])('directe, %s : sa demande se ferme', async (_n, end) => {
      const { id, b } = await reservedOne();
      await save(b, end); expect(await closed(id)).toBe(true);
    });
    test('remise, garde, rendu : toujours ouverte avant la confirmation', async () => {
      const { id, b } = await reservedOne(); const fin = jest.spyOn(svc, 'onDirectBookingFinished');
      for (const cs of ['awaiting_start', 'in_progress', 'awaiting_confirmation']) await save(b, { confirmationStatus: cs });
      await wait(); expect(fin).not.toHaveBeenCalled(); expect((await Post.findById(id).lean()).status).toBe('open');
    });
    test('née d\'une candidature, terminée : sa demande ne change en rien', async () => {
      const id = await post(); const b = await booking();
      await Post.collection.updateOne({ _id: id }, { $set: { reservedBy: { bookingId: b._id, providerRole: 'sitter' } } });
      await db.collection('applications').insertOne({ bookingId: b._id, postId: id }); await pay(b); await wait();
      const before = await Post.collection.findOne({ _id: id });
      await save(b, { confirmationStatus: 'confirmed' }); await save(b, { status: 'completed' }); await wait();
      expect(await Post.collection.findOne({ _id: id })).toEqual(before);
    });
    test.each([['annulée', { status: 'cancelled' }], ['remboursée', { status: 'refunded', paymentStatus: 'refunded' }]])('directe %s : la demande rouvre comme avant', async (_n, end) => {
      const { id, b } = await reservedOne(); const fin = jest.spyOn(svc, 'onDirectBookingFinished');
      await save(b, end); expect(await reserved(id, null)).toBeNull();
      expect((await Post.findById(id).lean()).status).toBe('open'); expect(fin).not.toHaveBeenCalled();
    });
    test('sauvegarde sans changement de statut ni de confirmation : aucun appel', async () => {
      const { b } = await reservedOne(); await save(b, { confirmationStatus: 'confirmed' }); await wait();
      const calls = ['onDirectBookingPaid', 'onDirectBookingFinished', 'onDirectBookingCancelled'].map((k) => jest.spyOn(svc, k));
      await save(b, { timeSlot: '10:00' }); await save(b, { confirmationStatus: 'confirmed' }); await wait();
      for (const c of calls) expect(c).not.toHaveBeenCalled();
    });
    test('DIRECT_CLOSES_REQUEST_1812=off : rien ne se ferme', async () => {
      const { id, b } = await reservedOne(); process.env.DIRECT_CLOSES_REQUEST_1812 = 'off';
      await save(b, { confirmationStatus: 'confirmed' }); await wait();
      expect((await Post.findById(id).lean()).status).toBe('open');
    });
  });
});
