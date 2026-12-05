// 0512 (BOB) — portée d'une demande pour son propriétaire : prévenus (personnes distinctes) + candidatures. Vraie base en mémoire.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo;
const oid = () => new mongoose.Types.ObjectId();

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
}, 60000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

test('prévenus = personnes distinctes ; candidatures = en attente + choisies, jamais refusées ni archivées', async () => {
  const { reachFor } = require('../src/services/ownerReach0512');
  const db = mongoose.connection.db;
  const A = oid(); const B = oid(); const C = oid();
  const s1 = oid(); const s2 = oid(); const w1 = oid();
  await db.collection('notifications').insertMany([
    { type: 'new_request_nearby', recipientRole: 'sitter', recipientId: s1, data: { postId: String(A) } },
    { type: 'new_request_nearby', recipientRole: 'sitter', recipientId: s1, data: { postId: String(A) } }, // même personne, 2 envois
    { type: 'new_request_for_you', recipientRole: 'sitter', recipientId: s2, data: { postId: String(A) } },
    { type: 'new_request_nearby', recipientRole: 'walker', recipientId: w1, data: { postId: String(A) } },
    { type: 'application_new', recipientRole: 'owner', recipientId: oid(), data: { postId: String(A) } }, // autre type : ignoré
    { type: 'new_request_nearby', recipientRole: 'sitter', recipientId: s1, data: { postId: String(B) } },
  ]);
  await db.collection('applications').insertMany([
    { postId: A, status: 'pending', archivedAt: null },
    { postId: A, status: 'pending', archivedAt: null },
    { postId: A, status: 'accepted', archivedAt: null },
    { postId: A, status: 'rejected', archivedAt: null },
    { postId: A, status: 'pending', archivedAt: new Date() },
  ]);
  const r = await reachFor([String(A), String(B), String(C), 'pas-un-id', String(A)]);
  expect(r.get(String(A))).toEqual({ notified: 3, candidates: 3, pending: 2 });
  expect(r.get(String(B))).toEqual({ notified: 1, candidates: 0, pending: 0 });
  expect(r.get(String(C))).toEqual({ notified: 0, candidates: 0, pending: 0 });
  expect(r.has('pas-un-id')).toBe(false);
  expect((await reachFor([])).size).toBe(0);
});
