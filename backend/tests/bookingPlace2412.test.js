// BOB (24/12/2026) — le LIEU DE LA GARDE sort des trois lectures d'une réservation, par les vraies routes.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'z');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
process.env.READ_LIMIT_657_MAX = '100000';
delete process.env.BOOKING_PLACE_2412; delete process.env.MEETING_POINT_655;
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { placeOf2412 } = require('../src/utils/bookingPlace2412');
jest.setTimeout(120000);

let mongo; let app; let n = 0;
const db = () => mongoose.connection.db;
const RDV = '8 rue Secrete, Paris';
beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  app = await new Promise((yes, ko) => { const s = require('http').createServer(require('../src/app')).listen(0, '127.0.0.1', () => yes(s)); s.once('error', ko); });
}, 120000);
afterAll(async () => { if (app) await new Promise((r) => { app.close(r); app.closeAllConnections(); }); await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
afterEach(() => { delete process.env.BOOKING_PLACE_2412; });

const as = (id, role) => (p) => request(app).get(`/api/v1/bookings${p}`)
  .set('Authorization', `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`);

/** booking : champs de la réservation ; post : null = réservation directe, sinon champs de la demande d'origine. */
async function world(booking, post = null, role = 'sitter') {
  n += 1;
  const ins = async (c, d) => (await db().collection(c).insertOne({ createdAt: new Date(), updatedAt: new Date(), ...d })).insertedId;
  const loc = { type: 'Point', coordinates: [2.34, 48.89], city: 'Paris', lat: 48.89, lng: 2.34 };
  const person = (name, k) => ({ name, email: `${k}${n}@place.test`, status: 'active', verified: true, country: 'FR', currency: 'EUR', location: loc });
  const ownerId = await ins('owners', person('Camille Durand', 'o'));
  const provId = await ins(role === 'walker' ? 'walkers' : 'sitters', person('Paul Martin', 'p'));
  const petId = await ins('pets', { petName: 'Rex', category: 'dog', ownerId });
  const start = new Date(Date.now() + 20 * 86400000); const end = new Date(+start + 2 * 86400000);
  const pricing = { totalPrice: 48, netPayout: 40, basePrice: 40, commission: 8, commissionRate: 0.2, currency: 'EUR' };
  const base = { ownerId, sitterId: role === 'walker' ? null : provId, walkerId: role === 'walker' ? provId : null, petIds: [petId], pricing };
  const id = await ins('bookings', { ...base, status: 'pending', paymentStatus: 'pending', serviceType: 'pet_sitting', date: start.toISOString(), startDate: start.toISOString(), endDate: end.toISOString(), ...booking });
  if (post) {
    const postId = await ins('posts', { ownerId, postType: 'request', status: 'open', petIds: [petId], serviceTypes: [booking.serviceType || 'pet_sitting'], startDate: start, endDate: end, location: loc, ...post });
    await ins('applications', { ...base, postId, bookingId: id, status: 'accepted', archivedAt: null });
  }
  return { id: String(id), prov: as(provId, role), owner: as(ownerId, 'owner') };
}
/** Les trois lectures, pour un lecteur. */
async function reads(w, who = 'prov') {
  const l = await w[who]('/my'); const d = await w[who](`/${w.id}`); const a = await w[who](`/${w.id}/agreement`);
  expect([l.status, d.status, a.status]).toEqual([200, 200, 200]);
  expect(l.body.bookings).toHaveLength(1);
  return { list: [l.body.bookings[0], d.body, d.body.booking, a.body.agreement], text: l.text + d.text + a.text };
}
const places = async (w, who) => (await reads(w, who)).list.map((x) => x.serviceLocation);
const four = (v) => [v, v, v, v];

test('réservation directe chez le gardien : at_sitter pour le gardien et pour le propriétaire', async () => {
  const w = await world({ serviceLocation: 'at_sitter' });
  expect(await places(w)).toEqual(four('at_sitter'));
  expect(await places(w, 'owner')).toEqual(four('at_sitter'));
});
test('réservation directe chez le propriétaire : at_owner', async () => {
  expect(await places(await world({ serviceLocation: 'at_owner' }))).toEqual(four('at_owner'));
});
test('demande : at_owner seulement si le propriétaire a vraiment choisi, jamais la valeur par défaut', async () => {
  expect(await places(await world({ serviceLocation: 'at_owner' }, { serviceLocation: 'at_owner', placeChosen667: true }))).toEqual(four('at_owner'));
  expect(await places(await world({ serviceLocation: 'at_owner' }, { serviceLocation: 'at_owner', placeChosen667: null }))).toEqual(four(null));
});
test('demande chez le gardien ou « les deux » : ce ne sont pas des valeurs par défaut', async () => {
  expect(await places(await world({ serviceLocation: 'at_sitter' }, { serviceLocation: 'at_sitter' }))).toEqual(four('at_sitter'));
  expect(await places(await world({ serviceLocation: 'both' }, { serviceLocation: 'both' }))).toEqual(four('both'));
});
test('point de rendez-vous : le texte reste masqué au promeneur avant paiement, lisible après et par le propriétaire', async () => {
  const f = { serviceType: 'dog_walking', serviceLocation: 'meeting_point', meetingPoint: RDV };
  const w = await world(f, { serviceLocation: 'meeting_point', meetingPoint: RDV }, 'walker');
  const r = await reads(w);
  expect(r.text).not.toContain('Secrete');
  expect(r.list.map((x) => [x.serviceLocation, x.meetingPoint, x.meetingPointHidden655])).toEqual(four(['meeting_point', '', true]));
  expect((await reads(w, 'owner')).list.map((x) => x.meetingPoint)).toEqual(four(RDV));
  const paid = await world({ ...f, status: 'paid', paymentStatus: 'paid' }, { serviceLocation: 'meeting_point', meetingPoint: RDV }, 'walker');
  expect((await reads(paid)).list.map((x) => x.meetingPoint)).toEqual(four(RDV));
});
test('ancienne réservation sans lieu : null ; coupe-circuit : champ absent, comme avant', async () => {
  const w = await world({});
  expect(await places(w)).toEqual(four(null));
  process.env.BOOKING_PLACE_2412 = 'off';
  expect(await places(await world({ serviceLocation: 'at_sitter' }))).toEqual(four(undefined));
});
test('fonction pure : visite toujours chez le propriétaire, lieu du site en repli, promenade par défaut non affirmée', () => {
  expect(placeOf2412({ serviceType: 'home_visit' }, false)).toEqual({ serviceLocation: 'at_owner' });
  expect(placeOf2412({ serviceType: 'house_sitting', houseSittingVenue: 'sitters_home' }, false)).toEqual({ serviceLocation: 'at_sitter' });
  expect(placeOf2412({ serviceType: 'dog_walking', serviceLocation: 'pickup' }, false)).toEqual({ serviceLocation: null });
  expect(placeOf2412({ serviceType: 'dog_walking', serviceLocation: 'pickup' }, true)).toEqual({ serviceLocation: 'pickup' });
});
