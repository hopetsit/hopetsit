// 19/12/2026 (BOB) — message de HoPetSit écrit depuis l'admin dans une conversation. Base en mémoire, aucune vraie notification.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
const mockNotif = jest.fn().mockResolvedValue({});
const mockEmit = jest.fn();
jest.mock('../src/services/notificationSender', () => ({ sendNotification: (...a) => mockNotif(...a) }));
jest.mock('../src/sockets/emitter', () => ({ emitChatMessage: (...a) => mockEmit(...a) }));
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const Message = require('../src/models/Message');
const { postAdminMessage } = require('../src/services/adminChatMessage1912');

const id = () => new mongoose.Types.ObjectId();
const O = id(); const S = id(); const W = id(); const ADMIN = id(); const C = { sit: id(), walk: id(), friend: id() };
let mongo;
const convs = () => mongoose.connection.db.collection('conversations');
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await convs().insertMany([
    { _id: C.sit, ownerId: O, sitterId: S, ownerUnreadCount: 2, sitterUnreadCount: 0 },
    { _id: C.walk, ownerId: O, walkerId: W },
    { _id: C.friend, friendChat: true, participants: [] },
  ]);
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
beforeEach(() => { mockNotif.mockClear(); mockEmit.mockClear(); });

test('un message, les deux prévenus, non lus +1 ; même clé = pas de double', async () => {
  const p = { conversationId: String(C.sit), text: ' Hello Alex ', key: 'cle-12345', adminId: String(ADMIN) };
  const r = await Promise.all([postAdminMessage(p), postAdminMessage(p)]);
  expect(r.filter((x) => x.created)).toHaveLength(1);
  const m = await Message.find({ conversationId: C.sit }).lean();
  expect(m).toHaveLength(1);
  expect(m[0]).toMatchObject({ senderRole: 'system', body: 'HoPetSit : Hello Alex', metadata: { kind: 'admin_message_1912' } });
  expect(await convs().findOne({ _id: C.sit })).toMatchObject({ lastMessage: 'HoPetSit : Hello Alex', ownerUnreadCount: 3, sitterUnreadCount: 1 });
  expect(mockEmit).toHaveBeenCalledTimes(1);
  expect(mockNotif.mock.calls.map(([x]) => [x.role, x.userId, x.data.senderName])).toEqual([['owner', String(O), 'HoPetSit'], ['sitter', String(S), 'HoPetSit']]);
});
test('promeneur prévenu dans son rôle, notification en panne sans effet sur le message', async () => {
  mockNotif.mockRejectedValueOnce(new Error('x'));
  expect((await postAdminMessage({ conversationId: String(C.walk), text: 'ok', key: 'cle-67890' })).created).toBe(true);
  expect(mockNotif.mock.calls[1][0]).toMatchObject({ role: 'walker', userId: String(W) });
});
test('refus : vide, trop long, sans clé, inconnue, conversation sans personne', async () => {
  const t = (x) => postAdminMessage({ conversationId: String(C.sit), text: 'a', key: 'cle-abcdef', ...x });
  await expect(t({ text: '  ' })).rejects.toMatchObject({ status: 400 });
  await expect(t({ text: 'a'.repeat(2001) })).rejects.toMatchObject({ status: 400 });
  await expect(t({ key: '' })).rejects.toMatchObject({ status: 400 });
  await expect(t({ conversationId: String(id()) })).rejects.toMatchObject({ status: 404 });
  await expect(t({ conversationId: String(C.friend) })).rejects.toMatchObject({ status: 409 });
  expect(mockNotif).not.toHaveBeenCalled();
});
test('19/12 (Craig) : e-mail déjà parti pour un autre message → un nouveau est posé ; attente en cours gardée', async () => {
  const M = require('../src/models/ChatUnreadEmail599');
  const { scheduleUnreadEmail } = require('../src/services/chatUnreadEmailScheduler599');
  const w = (recipientId, recipientRole) => scheduleUnreadEmail({ conversationId: String(C.sit), recipientId: String(recipientId), recipientRole });
  await M.init();
  await w(O, 'owner'); await w(S, 'sitter');
  await M.updateOne({ recipientId: String(O) }, { $set: { claimedAt: new Date(), sentAt: new Date() } });
  const waiting = await M.findOne({ recipientId: String(S) }).lean();
  mockNotif.mockImplementation((n) => w(n.userId, n.role));
  expect((await postAdminMessage({ conversationId: String(C.sit), text: 'Please confirm', key: 'cle-craig-1' })).created).toBe(true);
  mockNotif.mockReset().mockResolvedValue({});
  const owner = await M.find({ recipientId: String(O) }).lean();
  expect(owner).toHaveLength(1);
  expect(owner[0].sentAt).toBeNull();
  expect(owner[0].unreadEmailDueAt.getTime()).toBeGreaterThan(Date.now() + 14 * 60000);
  expect(String((await M.findOne({ recipientId: String(S) }).lean())._id)).toBe(String(waiting._id));
});
