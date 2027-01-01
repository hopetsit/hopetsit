// 676 (Daniel, 23/12 : « quand on valide l'animal ou service fini il devrait partir ») — le suivi d'une prestation se
// termine avec elle ; entre amis, rien ne change. Vrais modèles, base en mémoire.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
jest.mock('../src/sockets/emitter', () => ({ emitToUsersAllRoles: jest.fn(), emitChatMessage: jest.fn(), emitToUser: jest.fn() }));
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const pf = require('../src/utils/pawfollowState604');
const map = require('../src/sockets/mapSocket');
const emitter = require('../src/sockets/emitter');

const H = 3600e3; const ago = (h) => new Date(Date.now() - h * H); const oid = () => new mongoose.Types.ObjectId();
let mongo; let db; let OWNER; let WALKER; let CONV;
beforeAll(async () => { mongo = await MongoMemoryServer.create(); await mongoose.connect(mongo.getUri()); db = mongoose.connection.db; }, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
beforeEach(async () => {
  delete process.env.FOLLOW_SERVICE_END_676; map._liveSessionsForTests.clear(); emitter.emitToUsersAllRoles.mockClear();
  for (const c of ['owners', 'walkers', 'sitters', 'bookings', 'messages', 'conversations', 'friendships']) await db.collection(c).deleteMany({});
  OWNER = oid(); WALKER = oid(); CONV = oid();
  await db.collection('owners').insertOne({ _id: OWNER, email: 'o@x.io', name: 'O' });
  await db.collection('walkers').insertOne({ _id: WALKER, email: 'w@x.io', name: 'W' });
  await db.collection('conversations').insertOne({ _id: CONV, ownerId: OWNER, walkerId: WALKER });
});
const follow = async (h = 3, conv = CONV, walker = WALKER) => (await db.collection('messages').insertOne({ conversationId: conv, type: 'pawfollow_request', senderId: OWNER, senderRole: 'owner', deletedAt: null, createdAt: ago(h + 0.1),
  metadata: { status: 'accepted', requesterId: String(OWNER), requesterRole: 'owner', respondedBy: String(walker), respondedAt: ago(h) } })).insertedId;
const booking = async (more = {}) => { const d = { _id: oid(), ownerId: OWNER, walkerId: WALKER, status: 'paid', paymentStatus: 'paid', confirmationStatus: 'in_progress', serviceStartedAt: ago(4), handover: { pickupProviderAt: ago(4) }, updatedAt: new Date(), ...more }; await db.collection('bookings').insertOne(d); return d; };
const returned = (h) => ({ confirmationStatus: 'awaiting_confirmation', serviceEndedAt: ago(h), handover: { pickupProviderAt: ago(4), returnProviderAt: ago(h) } });
const status = async (id) => (await db.collection('messages').findOne({ _id: id })).metadata.status;
const live = (h) => map._liveSessionsForTests.set(String(WALKER), { userId: String(WALKER), role: 'walker', lat: 48.85, lng: 2.35, at: Date.now(), lastSeenAt: Date.now(), startedAt: ago(h).getTime(), trail: [] });

test('pendant la prestation : le suivi reste', async () => {
  const id = await follow(); await booking(); live(3.9);
  const s = await pf.readConversationState(CONV, OWNER);
  expect(s.incoming).toMatchObject({ status: 'accepted', following: true, live: true }); expect(await status(id)).toBe('accepted');
});
test('rendu déclaré : suivi terminé, direct coupé, les deux prévenus', async () => {
  const id = await follow(); await booking(returned(0.1)); live(3.9);
  const s = await pf.readConversationState(CONV, OWNER);
  expect(s.incoming).toMatchObject({ status: 'ended', following: false, live: false, endReason: 'service_ended' });
  expect(await status(id)).toBe('ended'); expect(map.getLiveSession(String(WALKER))).toBeNull();
  expect(emitter.emitToUsersAllRoles.mock.calls.filter((c) => c[1] === 'pawfollow:state')).toHaveLength(2);
});
test('annulée : suivi terminé par le crochet de la réservation, sans relire la conversation', async () => {
  const id = await follow(); const b = await booking({ status: 'cancelled', cancelledAt: ago(0.01) }); live(3.9);
  expect(await pf.endPawfollowForBooking676(b)).toBe(1); expect(await status(id)).toBe('ended'); expect(map.getLiveSession(String(WALKER))).toBeNull();
});
test('entre amis : rien ne change', async () => {
  const id = await follow(); await booking(returned(0.1)); live(3.9);
  await db.collection('friendships').insertOne({ requesterId: WALKER, requesterModel: 'Walker', addresseeId: OWNER, addresseeModel: 'Owner', status: 'accepted' });
  const s = await pf.readConversationState(CONV, OWNER);
  expect(s.incoming).toMatchObject({ following: true, live: true }); expect(await status(id)).toBe('accepted'); expect(map.getLiveSession(String(WALKER))).not.toBeNull();
});
test('une autre prestation en cours entre eux : le suivi reste', async () => {
  const id = await follow(); await booking(returned(0.1)); await booking(); live(3.9);
  await pf.readConversationState(CONV, OWNER); expect(await status(id)).toBe('accepted');
});
test('le prestataire est en service chez quelqu\'un d\'autre : ce suivi-ci finit, son direct continue', async () => {
  const id = await follow(); await booking(returned(0.1)); await booking({ ownerId: oid() }); live(3.9);
  await pf.readConversationState(CONV, OWNER); expect(await status(id)).toBe('ended'); expect(map.getLiveSession(String(WALKER))).not.toBeNull();
});
test.each([['lancé avant la prestation', 6], ['relancé après le rendu', 0.05]])('direct %s : il reste au prestataire', async (_n, h) => {
  const id = await follow(); await booking(returned(0.1)); live(h);
  await pf.readConversationState(CONV, OWNER); expect(await status(id)).toBe('ended'); expect(map.getLiveSession(String(WALKER))).not.toBeNull();
});
test('accepté après la fin (abonné PawFollow) : intact, même si la réservation est touchée plus tard', async () => {
  const id = await follow(1); await booking(returned(2)); await pf.readConversationState(CONV, OWNER); expect(await status(id)).toBe('accepted');
});
test('réservation pas encore commencée, ou autre personne : intact', async () => {
  const id = await follow(); await booking({ confirmationStatus: 'awaiting_start', serviceStartedAt: null, handover: {} }); await booking({ ...returned(0.1), walkerId: oid() });
  await pf.readConversationState(CONV, OWNER); expect(await status(id)).toBe('accepted');
});
test('coupe-circuit : comme avant', async () => {
  process.env.FOLLOW_SERVICE_END_676 = 'off'; const id = await follow(); const b = await booking(returned(0.1));
  await pf.readConversationState(CONV, OWNER); expect(await pf.endPawfollowForBooking676(b)).toBe(0); expect(await status(id)).toBe('accepted');
});
