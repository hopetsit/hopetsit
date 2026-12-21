// COPIE du harnais de notifPerson610.test.js — 610 (ZOE, 04/10/2026) — bug de Daniel (iPhone 609) : « quand j'ai lu les
// notifications, elles restent dans la cloche, et sur l'icône de l'app il y a
// toujours le numéro de notifications ».
// VRAIE base Mongo en mémoire, vrais modèles, vrai contrôleur, vrai
// sendNotification ; seuls Firebase (push), le SMTP et les sockets sont simulés
// (on capture ce qui partirait : salles, compteurs, valeur `aps.badge`).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');

const mockEmits = [];
const mockPushes = [];
jest.mock('../src/sockets/emitter', () => ({
  emitToUser: jest.fn((role, id, event, payload) => { mockEmits.push({ room: `${role}:${id}`, event, payload }); }),
  emitToUsersAllRoles: jest.fn(() => 0),
  isUserOnline: jest.fn(async () => false),
  isConversationOpenFor: jest.fn(async () => false),
}));
jest.mock('../src/config/firebaseAdmin', () => ({
  messaging: () => ({
    sendEachForMulticast: jest.fn(async (m) => {
      mockPushes.push(m);
      return { successCount: m.tokens.length, failureCount: 0, responses: [] };
    }),
  }),
}));
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async () => ({ messageId: 'mock' })) };
});
jest.mock('../src/services/chatUnreadEmailScheduler599', () => ({
  scheduleUnreadEmail: jest.fn(async () => ({ created: false })),
  cancelUnreadEmail: jest.fn(async () => ({ cancelled: 0 })),
  isTestEmail: () => true,
}));

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let Owner; let Sitter; let Walker; let Notification;
let ctrl; let sender; let chatRead;
let P; let X; // P = une personne aux 3 profils ; X = une autre personne

const mkRes = () => {
  const res = { code: 200, body: null };
  res.status = (c) => { res.code = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
};
const call = async (fn, user, { params = {}, query = {}, body = {} } = {}) => {
  const res = mkRes();
  await ctrl[fn]({ user, params, query, body, headers: {} }, res);
  return res;
};
const notif = (role, id, type = 'booking_new', extra = {}) => Notification.create({
  recipientRole: role, recipientId: id, type, title: type, body: 'b', data: extra,
});
const unread = (role, id) => Notification.countDocuments({ recipientRole: role, recipientId: id, readAt: null });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner');
  Sitter = require('../src/models/Sitter');
  Walker = require('../src/models/Walker');
  Notification = require('../src/models/Notification');
  await Promise.all([Owner.init(), Sitter.init(), Walker.init(), Notification.init()]);
  ctrl = require('../src/controllers/notificationController');
  sender = require('../src/services/notificationSender');
  chatRead = require('../src/utils/chatReadSync599');
}, 60000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

beforeEach(async () => {
  mockEmits.length = 0;
  mockPushes.length = 0;
  await Promise.all([Owner.deleteMany({}), Sitter.deleteMany({}), Walker.deleteMany({}), Notification.deleteMany({})]);
  require('../src/utils/identityGroup').invalidateIdentityGroup();
  const email = 'daniel610@example.test';
  const o = await Owner.create({ name: 'Daniel', email, password: 'MotDePasse610!' });
  const s = await Sitter.create({ name: 'Daniel', email, password: 'MotDePasse610!' });
  const w = await Walker.create({ name: 'Daniel', email, password: 'MotDePasse610!' });
  const x = await Owner.create({ name: 'Autre', email: 'autre610@example.test', password: 'MotDePasse610!' });
  P = {
    owner: { id: String(o._id), role: 'owner' },
    sitter: { id: String(s._id), role: 'sitter' },
    walker: { id: String(w._id), role: 'walker' },
  };
  X = { id: String(x._id), role: 'owner' };
});


// 21/12/2026 (ZOE) — Daniel, iPhone 671 APP OUVERTE sur son profil propriétaire : l'avis laissé à son profil
// GARDIEN (NEW_REVIEW) n'a affiché aucune bannière, seulement la cloche. La prise temps réel n'allait qu'à la salle
// du profil destinataire ; un téléphone n'est que dans la salle de son profil actif.
const flush = () => new Promise((r) => setTimeout(r, 30));
const rooms = (type) => mockEmits.filter((e) => e.event === 'notification.new' && e.payload.type === type).map((e) => e.room).sort();

describe('21/12 — notification.new atteint les AUTRES profils de la personne', () => {
  test('NEW_REVIEW au gardien → salles gardien, propriétaire ET promeneur de la même personne, même id', async () => {
    await sender.sendNotification({ userId: P.sitter.id, role: 'sitter', type: 'NEW_REVIEW', data: { bookingId: 'b21', rating: 5 } });
    await flush();
    expect(rooms('NEW_REVIEW')).toEqual([`owner:${P.owner.id}`, `sitter:${P.sitter.id}`, `walker:${P.walker.id}`].sort());
    const ids = new Set(mockEmits.filter((e) => e.event === 'notification.new').map((e) => e.payload.id));
    expect(ids.size).toBe(1); // une seule notification : l'app la dédoublonne avec le push
    for (const e of mockEmits.filter((x) => x.event === 'notification.new')) {
      expect(e.payload).toMatchObject({ recipientRole: 'sitter', recipientId: P.sitter.id });
    }
  });

  test('booking_paid au gardien et NEW_MESSAGE au propriétaire : idem pour les 3 profils', async () => {
    await sender.sendNotification({ userId: P.sitter.id, role: 'sitter', type: 'booking_paid', data: { bookingId: 'b22' } });
    await sender.sendNotification({ userId: P.owner.id, role: 'owner', type: 'NEW_MESSAGE', data: { conversationId: 'c22', messageId: 'm22', senderName: 'Frère' } });
    await flush();
    expect(rooms('booking_paid')).toHaveLength(3);
    expect(rooms('NEW_MESSAGE')).toEqual([`owner:${P.owner.id}`, `sitter:${P.sitter.id}`, `walker:${P.walker.id}`].sort());
  });

  test('jamais à une autre personne', async () => {
    await sender.sendNotification({ userId: P.sitter.id, role: 'sitter', type: 'NEW_REVIEW', data: { bookingId: 'b23' } });
    await flush();
    expect(mockEmits.some((e) => e.room === `owner:${X.id}`)).toBe(false);
  });

  test('personne à un seul profil : une seule salle', async () => {
    await sender.sendNotification({ userId: X.id, role: 'owner', type: 'NEW_REVIEW', data: { bookingId: 'b24' } });
    await flush();
    expect(rooms('NEW_REVIEW')).toEqual([`owner:${X.id}`]);
  });

  test('coupe-circuit NOTIF_SIBLING_2112=off → comportement d\'avant', async () => {
    process.env.NOTIF_SIBLING_2112 = 'off';
    try {
      await sender.sendNotification({ userId: P.sitter.id, role: 'sitter', type: 'NEW_REVIEW', data: { bookingId: 'b25' } });
      await flush();
      expect(rooms('NEW_REVIEW')).toEqual([`sitter:${P.sitter.id}`]);
    } finally {
      delete process.env.NOTIF_SIBLING_2112;
    }
  });

  test('siblingProfiles2112 (pure) : retire le destinataire et les doublons', () => {
    const { siblingProfiles2112 } = require('../src/utils/notifSibling2112');
    expect(siblingProfiles2112([
      { role: 'sitter', id: 'a' }, { role: 'owner', id: 'b' }, { role: 'owner', id: 'b' }, { role: 'walker', id: 'c' }, null,
    ], 'sitter', 'a')).toEqual([{ role: 'owner', id: 'b' }, { role: 'walker', id: 'c' }]);
  });
});
