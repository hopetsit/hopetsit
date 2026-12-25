// 25/12/2026 — corriger le texte d'une rencontre déjà envoyée : à blanc par défaut, seulement les désignées, sans notification.
process.env.NODE_ENV = 'test'; process.env.JWT_SECRET = 'x'.repeat(64);
let mockAdmin = true; const mockNotify = jest.fn(); const mockLive = jest.fn();
jest.mock('../src/middleware/auth', () => ({ requireAuth: (q, r, n) => n(), requireRole: () => (q, r, n) => (mockAdmin ? n() : r.status(403).json({ error: 'no' })) }));
jest.mock('../src/services/notificationSender', () => ({ sendNotification: mockNotify, resolveRecipientLocale: jest.fn(async (role) => (role === 'owner' ? 'fr' : 'en')) }));
jest.mock('../src/sockets/emitter', () => ({ emitChatMessage: mockLive, emitToUser: jest.fn() }));
const express = require('express'); const request = require('supertest'); const mongoose = require('mongoose'); const { MongoMemoryServer } = require('mongodb-memory-server');
jest.setTimeout(120000); let mongo; let app; const C = (n) => require(`../src/models/${n}`); const oid = () => new mongoose.Types.ObjectId();
const OLD = 'Ancien texte. Mets HoPetSit à jour pour répondre ici.';
beforeAll(async () => { mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } }); await mongoose.connect(mongo.getUri()); app = express(); app.use('/a', require('../src/routes/adminPreMeet667')); }, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { mockAdmin = true; mockNotify.mockClear(); mockLive.mockClear(); });
const AT = new Date('2026-12-25T14:20:12Z');
async function make(o = {}, last = OLD) {
  const conversationId = oid(); const messageId = oid(); const _id = oid();
  await C('Conversation').collection.insertOne({ _id: conversationId, ownerId: oid(), sitterId: oid(), lastMessage: last, lastMessageAt: AT, ownerUnreadCount: 2, updatedAt: AT });
  await C('Message').collection.insertOne({ _id: messageId, conversationId, senderRole: 'sitter', body: OLD, type: 'text', metadata: { kind: 'pre_meet_667' }, createdAt: AT, updatedAt: AT });
  await C('PreMeet667').collection.insertOne({ _id, conversationId, messageId, ownerId: oid(), providerId: oid(), providerRole: 'sitter', proposedBy: 'provider', turn: 'owner', status: 'PENDING', startAt: new Date(Date.now() + 86400000), durationMin: 30, tz: 'Europe/Paris', placeLabel: 'Parc', ...o });
  const read = async () => ({ msg: await C('Message').collection.findOne({ _id: messageId }), conv: await C('Conversation').collection.findOne({ _id: conversationId }) });
  return { id: String(_id), read };
}
const post = (b) => request(app).post('/a/text-2512').send(b);

test('à blanc : montre avant et après, ne change rien', async () => {
  const x = await make(); const before = await x.read();
  const r = await post({ ids: [x.id] }); expect(r.status).toBe(200);
  expect(r.body).toMatchObject({ applied: false, items: [{ before: OLD, changed: true, applied: false }] });
  expect(r.body.items[0].after).toContain('Pour répondre : hopetsit.com/chat');
  expect(await x.read()).toEqual(before);
  await post({ ids: [x.id], apply: 'true' }); expect(await x.read()).toEqual(before);
});
test('appliqué : seul le texte change ; les autres rencontres, dates et « non lu » restent ; personne n\'est prévenu', async () => {
  const x = await make(); const y = await make(); const yb = await y.read(); const xb = await x.read();
  const r = await post({ ids: [x.id], apply: true }); expect(r.body.items[0].applied).toBe(true);
  const after = r.body.items[0].after; const xa = await x.read();
  expect(xa).toEqual({ msg: { ...xb.msg, body: after }, conv: { ...xb.conv, lastMessage: after } });
  expect(await y.read()).toEqual(yb); expect(mockNotify).not.toHaveBeenCalled(); expect(mockLive).not.toHaveBeenCalled();
  expect((await post({ ids: [x.id], apply: true })).body.items[0]).toMatchObject({ changed: false, applied: false });
});
test('un message plus récent garde sa place dans l\'aperçu', async () => {
  const x = await make({}, 'Bonjour'); await post({ ids: [x.id], apply: true });
  const a = await x.read(); expect(a.msg.body).toContain('hopetsit.com/chat'); expect(a.conv.lastMessage).toBe('Bonjour');
});
test('répondue, passée ou inconnue : laissée telle quelle', async () => {
  const done = await make({ status: 'ACCEPTED', turn: '' }); const past = await make({ startAt: new Date(Date.now() - 1000) });
  const r = await post({ ids: [done.id, past.id, String(oid())], apply: true });
  expect(r.body.items.map((i) => i.skipped)).toEqual([true, true, true]); expect((await done.read()).msg.body).toBe(OLD); expect((await past.read()).msg.body).toBe(OLD);
});
test('admin seulement, 1 à 5 identifiants valides', async () => {
  for (const ids of [undefined, [], ['x'], [{ $ne: 1 }], Array(6).fill(String(oid()))]) expect((await post({ ids })).status).toBe(400);
  mockAdmin = false; expect((await post({ ids: [String(oid())] })).status).toBe(403);
});
