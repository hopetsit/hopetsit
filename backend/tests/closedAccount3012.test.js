// 30/12/2026 (BOB, ordre écrit de Daniel : « Oui, coupe-les ») — UN COMPTE BLOQUÉ OU SUSPENDU EST HORS DU CHAT.
// Constat : un faux propriétaire banni recevait encore push, notification et e-mail « message non lu » quand une
// gardienne lui répondait ; et cet e-mail porte une adresse de réponse par laquelle il pouvait ENCORE écrire dans la
// conversation (la réponse par e-mail ne regardait pas le statut du compte).
// Mêmes simulations que tests/inboundReply2411.test.js : vrais routeurs, vraie base Mongo en mémoire, vrai service de
// notification ; seuls Firebase, l'envoi d'e-mail et le temps réel sont simulés.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, res, next) => {
    const id = req.headers['x-test-user'];
    if (!id) return res.status(401).json({ error: 'auth' });
    req.user = { id, role: req.headers['x-test-role'] || 'owner' };
    return next();
  },
  requireRole: (...roles) => (req, res, next) => (roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'forbidden' })),
  requireVerifiedEmail: (req, res, next) => next(),
  attachUserFromToken: (req, res, next) => next(),
  attachOwnerFromToken: (req, res, next) => next(),
  optionalAuth: (req, res, next) => next(),
}));
const MAILS = [];
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async (to, subject, text, html, opts) => { MAILS.push({ to, subject, text: String(text || ''), html: String(html || ''), opts: opts || {} }); return { messageId: 'mock' }; }), sendTemplatedEmail: jest.fn(async () => ({})) };
});
const PUSHES = [];
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async (m) => { PUSHES.push(m); return { successCount: m.tokens.length, failureCount: 0, responses: m.tokens.map(() => ({ success: true })) }; }) }) }));
jest.mock('../src/sockets', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0) }));
jest.mock('../src/sockets/emitter', () => ({
  emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0), emitToConversation: jest.fn(), emitChatMessage: jest.fn(),
  isUserOnline: jest.fn(async () => false), isConversationOpenFor: jest.fn(async () => false), touchConversationOpen: jest.fn(async () => {}),
  buildPresenceIndex: jest.fn(async () => new Map()), isIdentityOnline: jest.fn(() => false),
}));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: jest.fn(async () => ({})) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));
jest.mock('../src/services/paymentAlert0410', () => new Proxy({}, { get: () => jest.fn(async () => null) }));
jest.mock('../src/utils/geocodeCity', () => ({
  baseCityName: (c) => String(c || ''), geocodeCity: jest.fn(async () => null), peekCity: () => undefined, warmCities: () => {}, ensureAnchorsLoaded: async () => {},
}));

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const MIN = 60 * 1000;
process.env.IMAP_HOST = 'imap.example.test';
process.env.IMAP_USER = 'boite@example.test';
process.env.IMAP_PASS = 'x';
const ZONE = { type: 'Point', coordinates: [-30, -35] };
const hdr = (id, role) => ({ 'x-test-user': String(id), 'x-test-role': role, 'X-App-Version': 'web' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** 677 — attend que ce soit vrai (relu toutes les 50 ms, 10 s au plus) : sur un Mac chargé, un push part bien après 400 ms. C'est l'attente (`expect`) qui juge ensuite. */
const until = async (fn, { max = 10000, step = 50 } = {}) => {
  const end = Date.now() + max;
  while (!(await fn()) && Date.now() < end) await wait(step);
};
let mongo; let app; let Owner; let Sitter; let Message; let ChatUnreadEmail; let Notification; let sched; let inbound; let rule; let sender; let n = 0;
const mailsTo = (a) => MAILS.filter((m) => m.to === a);
const pushesTo = (tok) => PUSHES.filter((p) => (p.tokens || []).includes(tok));

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); require('../src/models/Walker');
  const Conversation = require('../src/models/Conversation'); Message = require('../src/models/Message');
  ChatUnreadEmail = require('../src/models/ChatUnreadEmail599'); const Inbound = require('../src/models/InboundReply2411');
  require('../src/models/Booking'); require('../src/models/Block'); Notification = require('../src/models/Notification');
  await Promise.all([Owner.init(), Sitter.init(), Conversation.init(), Message.init(), ChatUnreadEmail.init(), Inbound.init()]);
  sched = require('../src/services/chatUnreadEmailScheduler599');
  inbound = require('../src/services/inboundReply2411');
  rule = require('../src/utils/closedAccount3012');
  sender = require('../src/services/notificationSender');
  inbound._setReadyForTest(true); // boîte relevée : les e-mails portent une adresse de réponse
  app = express();
  app.use(express.json());
  app.use('/conversations', require('../src/routes/conversationRoutes'));
}, 180000);
afterAll(async () => {
  delete process.env.CLOSED_ACCOUNT_3012;
  sched.stopChatUnreadEmailScheduler();
  inbound.stop();
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
}, 60000);
beforeEach(() => { jest.restoreAllMocks(); jest.spyOn(rule, 'mutedChat'); delete process.env.CLOSED_ACCOUNT_3012; MAILS.length = 0; PUSHES.length = 0; });

/** Un propriétaire (avec un téléphone) et une gardienne, dans une conversation neuve. */
const scene = async () => {
  n += 1;
  const fr = { password: 'MotDePasseTest3012!', city: 'Zone test', country: 'FR', currency: 'EUR', verified: true, location: ZONE, appLocale: 'fr' };
  const owner = await Owner.create({ ...fr, name: `Proprio ${n}`, email: `ferme3012-o${n}@example.test`, acceptedTerms: true, fcmTokens: [`tok-o${n}`] });
  const sitter = await Sitter.create({ ...fr, name: `Gardienne ${n}`, email: `ferme3012-s${n}@example.test`, dailyRate: 15, fcmTokens: [`tok-s${n}`] });
  const start = await request(app).post(`/conversations/start?sitterId=${sitter._id}`).set(hdr(owner._id, 'owner')).send({});
  expect(start.status).toBe(201);
  const conv = String(start.body.conversation.id || start.body.conversation._id);
  const say = async (who, role, text) => {
    const r = await request(app).post(`/conversations/${conv}/messages`).set(hdr(who._id, role)).send({ body: text });
    expect(r.status).toBe(201);
  };
  /** Le message est arrivé en face : notification, e-mail « non lu » en attente et push. */
  const arrived = (who, tok) => until(async () => (await notifs(who._id)) > 0 && (await pending(conv, who._id)) > 0 && pushesTo(tok).length > 0);
  /** Rien ne doit partir : on attend d'abord que l'envoi soit arrivé au contrôle « compte fermé » de cette personne et l'ait passé, PUIS un délai fixe. */
  const handled = async (who) => {
    await until(() => rule.mutedChat.mock.calls.some(([a]) => String(a.userId) === String(who._id)));
    const i = rule.mutedChat.mock.calls.findIndex(([a]) => String(a.userId) === String(who._id));
    expect(i).toBeGreaterThanOrEqual(0); // le traitement est bien passé par là
    expect(await rule.mutedChat.mock.results[i].value).toBe(true);
    await wait(400);
  };
  return { arrived, handled, owner, sitter, conv, say, tokO: `tok-o${n}`, tokS: `tok-s${n}`, mailO: `ferme3012-o${n}@example.test`, mailS: `ferme3012-s${n}@example.test` };
};
const due = async () => (await sched.runOnce({ now: Date.now() + 16 * MIN })).sent;
const notifs = (id) => Notification.countDocuments({ recipientId: id });
const pending = (conv, id) => ChatUnreadEmail.countDocuments({ conversationId: conv, recipientId: String(id), sentAt: null });
const setStatus = (owner, status) => Owner.updateOne({ _id: owner._id }, { $set: { status } });

describe('un compte bloqué ou suspendu ne reçoit plus rien du chat', () => {
  test('témoin, compte en règle : la réponse de la gardienne donne un push, une notification et l\'e-mail « non lu » au propriétaire', async () => {
    const s = await scene();
    await s.say(s.sitter, 'sitter', 'Bonjour, je suis disponible pour votre chat.');
    await s.arrived(s.owner, s.tokO);
    expect(pushesTo(s.tokO).length).toBeGreaterThan(0);
    expect(await notifs(s.owner._id)).toBe(1);
    expect(await pending(s.conv, s.owner._id)).toBe(1);
    await due(); // (le relevé envoie aussi les attentes des autres scènes : on ne compte que les e-mails de CELLE-CI)
    await until(() => mailsTo(s.mailO).length > 0);
    expect(mailsTo(s.mailO)).toHaveLength(1);
    expect(mailsTo(s.mailO)[0].opts.replyTo).toMatch(/^boite\+r/);
  }, 60000);

  test.each(['banned', 'suspended'])('propriétaire « %s » : la gardienne peut toujours écrire, mais rien ne part vers lui (ni push, ni notification, ni e-mail)', async (status) => {
    const s = await scene();
    await setStatus(s.owner, status);
    await s.say(s.sitter, 'sitter', 'Bonjour, je suis disponible pour votre chat.');
    await s.handled(s.owner);
    expect(await Message.countDocuments({ conversationId: s.conv, senderRole: 'sitter' })).toBe(1); // son message est bien enregistré
    expect(pushesTo(s.tokO)).toHaveLength(0);
    expect(await notifs(s.owner._id)).toBe(0);
    expect(await pending(s.conv, s.owner._id)).toBe(0);
    await due(); // (le relevé envoie aussi les attentes des autres scènes : on ne compte que les e-mails de CELLE-CI)
    expect(mailsTo(s.mailO)).toHaveLength(0);
  }, 60000);

  test.each(['banned', 'suspended'])('trou relevé par ZOE — GARDIENNE « %s » : le propriétaire peut lui écrire, rien ne part vers elle', async (status) => {
    const s = await scene();
    await Sitter.updateOne({ _id: s.sitter._id }, { $set: { status } });
    await s.say(s.owner, 'owner', 'Bonjour, êtes-vous disponible samedi ?');
    await s.handled(s.sitter);
    expect(await Message.countDocuments({ conversationId: s.conv, senderRole: 'owner' })).toBe(1);
    expect(pushesTo(s.tokS)).toHaveLength(0);
    expect(await notifs(s.sitter._id)).toBe(0);
    expect(await pending(s.conv, s.sitter._id)).toBe(0);
    await due();
    expect(mailsTo(s.mailS)).toHaveLength(0);
    expect(await rule.isClosed('sitter', String(s.sitter._id))).toBe(true);
  }, 60000);

  test('l\'e-mail « non lu » qui attendait déjà au moment du blocage ne part pas', async () => {
    const s = await scene();
    await s.say(s.sitter, 'sitter', 'Bonjour, je suis disponible pour votre chat.');
    await s.arrived(s.owner, s.tokO);
    expect(await pending(s.conv, s.owner._id)).toBe(1);
    await setStatus(s.owner, 'banned'); // bloqué dans le quart d'heure
    await sched.runOnce({ now: Date.now() + 16 * MIN });
    expect(mailsTo(s.mailO)).toHaveLength(0);
    expect(await sender.sendDeferredChatEmail({ userId: String(s.owner._id), role: 'owner', type: 'NEW_MESSAGE', data: { conversationId: s.conv } })).toEqual({ skipped: true, reason: 'account_closed' });
  }, 60000);

  test('dans l\'autre sens rien ne change : le compte en règle en face reçoit toujours tout', async () => {
    const s = await scene();
    await s.say(s.owner, 'owner', 'Bonjour, êtes-vous disponible samedi ?');
    await s.arrived(s.sitter, s.tokS);
    expect(pushesTo(s.tokS).length).toBeGreaterThan(0);
    expect(await notifs(s.sitter._id)).toBe(1);
    await due(); // (le relevé envoie aussi les attentes des autres scènes : on ne compte que les e-mails de CELLE-CI)
    await until(() => mailsTo(s.mailS).length > 0);
    expect(mailsTo(s.mailS)).toHaveLength(1);
  }, 60000);

  test('les autres notifications ne sont PAS coupées : un compte banni est encore prévenu d\'un avis ou d\'un paiement', async () => {
    const s = await scene();
    await setStatus(s.owner, 'banned');
    await sender.sendNotification({ userId: String(s.owner._id), role: 'owner', type: 'NEW_REVIEW', data: { bookingId: 'b3012', rating: 5 } });
    await until(async () => (await notifs(s.owner._id)) > 0);
    expect(await notifs(s.owner._id)).toBe(1);
    expect(await rule.mutedChat({ role: 'owner', userId: String(s.owner._id), type: 'NEW_REVIEW' })).toBe(false);
    expect(await rule.mutedChat({ role: 'owner', userId: String(s.owner._id), type: 'booking_paid' })).toBe(false);
    expect(await rule.mutedChat({ role: 'owner', userId: String(s.owner._id), type: 'NEW_MESSAGE' })).toBe(true);
  }, 60000);
});

describe('un compte bloqué ou suspendu ne peut plus écrire en répondant à un e-mail', () => {
  const reply = (s, replyTo, id, text = 'Merci, je vous envoie mon numéro tout de suite.') => inbound.processParsed({
    messageId: `<${id}@mail.example.test>`, to: `"HoPetSit" <${replyTo}>`, from: `Proprio <${s.mailO}>`, text,
  });
  /** Scène où le propriétaire a reçu un e-mail avec son adresse de réponse. */
  const withReplyAddress = async () => {
    const s = await scene();
    await s.say(s.sitter, 'sitter', 'Bonjour, je suis disponible pour votre chat.');
    await s.arrived(s.owner, s.tokO);
    await due();
    await until(() => mailsTo(s.mailO).length > 0);
    expect(mailsTo(s.mailO)).toHaveLength(1);
    return { s, replyTo: mailsTo(s.mailO)[0].opts.replyTo };
  };

  test('témoin, compte en règle : sa réponse par e-mail est postée dans la conversation', async () => {
    const { s, replyTo } = await withReplyAddress();
    expect((await reply(s, replyTo, 'temoin-1')).status).toBe('posted');
    expect(await Message.countDocuments({ conversationId: s.conv, senderRole: 'owner' })).toBe(1);
  }, 60000);

  test.each(['banned', 'suspended'])('compte « %s » : sa réponse par e-mail est refusée, rien n\'est posté, la gardienne n\'est pas prévenue', async (status) => {
    const { s, replyTo } = await withReplyAddress();
    await setStatus(s.owner, status);
    PUSHES.length = 0;
    const r = await reply(s, replyTo, `ferme-${status}`);
    expect(r).toMatchObject({ status: 'rejected', reason: 'account_closed' });
    await wait(300); // la réponse est déjà traitée et refusée (ligne du dessus) : délai fixe, puis rien ne doit être parti
    expect(await Message.countDocuments({ conversationId: s.conv, senderRole: 'owner' })).toBe(0);
    expect(pushesTo(s.tokS)).toHaveLength(0);
    // débloqué : il peut de nouveau répondre (un autre e-mail, donc un autre identifiant)
    await setStatus(s.owner, 'active');
    expect((await reply(s, replyTo, `rouvert-${status}`)).status).toBe('posted');
  }, 60000);
});

describe('coupe-circuit et solidité', () => {
  test('CLOSED_ACCOUNT_3012=off : comportement d\'avant (le compte banni reçoit et peut répondre par e-mail)', async () => {
    process.env.CLOSED_ACCOUNT_3012 = 'off';
    const s = await scene();
    await setStatus(s.owner, 'banned');
    await s.say(s.sitter, 'sitter', 'Bonjour, je suis disponible pour votre chat.');
    await s.arrived(s.owner, s.tokO);
    expect(pushesTo(s.tokO).length).toBeGreaterThan(0);
    await due(); // (le relevé envoie aussi les attentes des autres scènes : on ne compte que les e-mails de CELLE-CI)
    await until(() => mailsTo(s.mailO).length > 0);
    expect(mailsTo(s.mailO)).toHaveLength(1);
    const replyTo = mailsTo(s.mailO)[0].opts.replyTo;
    const r = await inbound.processParsed({ messageId: '<coupe-circuit@mail.example.test>', to: `"HoPetSit" <${replyTo}>`, from: `Proprio <${s.mailO}>`, text: 'Merci beaucoup.' });
    expect(r.status).toBe('posted');
  }, 60000);

  test('la question « ce profil est-il fermé ? » ne lève jamais d\'exception et répond « non » dans le doute', async () => {
    const s = await scene();
    expect(await rule.isClosed('owner', String(s.owner._id))).toBe(false);
    await setStatus(s.owner, 'banned');
    expect(await rule.isClosed('owner', String(s.owner._id))).toBe(true);
    expect(await rule.isClosed('sitter', String(s.owner._id))).toBe(false); // mauvais rôle : profil introuvable
    expect(await rule.isClosed('admin', String(s.owner._id))).toBe(false);
    expect(await rule.isClosed('owner', 'pas-un-identifiant')).toBe(false);
    expect(await rule.isClosed('owner', '')).toBe(false);
    const spy = jest.spyOn(Owner, 'findById').mockImplementation(() => { throw new Error('panne'); });
    expect(await rule.isClosed('owner', String(s.owner._id))).toBe(false); // base en panne : on ne coupe pas
    spy.mockRestore();
    expect(rule.CHAT_TYPES).toEqual(['NEW_MESSAGE']); expect(rule.CLOSED).toEqual(['banned', 'suspended']);
  }, 60000);
});
