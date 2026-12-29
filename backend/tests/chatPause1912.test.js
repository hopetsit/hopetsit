// 19/12/2026 (BOB, Daniel) — comptes suspects mis en pause tout seuls. Textes réels de gabby white et vraies phrases normales.
process.env.NODE_ENV = 'test';
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: async () => ({ responses: [], successCount: 0, failureCount: 0 }) }) }));
const mockMail = jest.fn(async () => ({}));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: (t, k) => (k === '__esModule' ? false : mockMail) }));
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { riskOf, signalsOf } = require('../src/utils/chatRisk1912');

jest.setTimeout(120000);
const C = (conversationId, body) => ({ conversationId, body });

describe('règle', () => {
  test.each(['Send your your number in words', 'write your number in letters', 'Envoie ton numéro en toutes lettres', 'mándame tu número en letras', 'spell out your number'])('contournement : %s', (t) => expect(signalsOf(t).dodge).toBe(true));
  test.each(['You have a # we can talk on ?', 'What’s your number?', 'Do you have a # we can talk on ?', 'can I get your phone number', 'Tu peux me donner ton numéro ?', 'C’est quoi ton num'])('numéro réclamé : %s', (t) => expect(signalsOf(t).asksNumber).toBe(true));
  test.each(['What is the number of walks?', 'A number of dogs', 'In other words, he is calm', 'I will send you pictures', 'Quel est le nombre de visites ?', 'My number one dog', 'Can you pay attention to her food?', 'Do you have any experience about pet sitting?'])('normal : %s', (t) => expect(signalsOf(t)).toEqual({ dodge: false, asksNumber: false, offApp: false }));
  test('gabby white : pause AVANT que le gardien écrive son numéro', () => {
    const hello = 'Hello,do you have any experience about pet sitting?';
    const list = [C(1, hello), C(2, hello), C(3, 'I’m out for work and won’t be back'), C(2, 'You have a # we can talk on ?'), C(3, 'Do you have a # we can talk on ?')];
    expect(riskOf(list).pause).toBe(false);
    expect(riskOf([...list, C(3, 'Send your your number in words')]).pause).toBe(true);
  });
  // 29/12/2026 (BOB, ordre de Daniel « Oui, durcis ») — le seuil de l'envoi en masse passe de 10 à 5 personnes (détail :
  // tests/chatMass2912.test.js). AVANT, ce test posait « 5 personnes, pas de pause » ; Daniel a accepté la contrepartie.
  test('un vrai client n’est pas gêné', () => {
    const ask = 'Bonjour, êtes-vous disponible du 24 au 27 décembre pour mon chat ?';
    expect(riskOf([C(1, ask), C(2, ask), C(3, ask), C(4, ask), C(4, 'Quel est ton numéro ?')]).pause).toBe(false);
    expect(riskOf(Array.from({ length: 20 }, (_, i) => C(i, ask)), true).pause).toBe(false);
    expect(riskOf([C(1, 'Tu es sur WhatsApp ?'), C(1, 'ton numéro ?')], true).pause).toBe(false);
  });
  test('arnaques connues', () => {
    expect(riskOf([C(1, 'Text me on Telegram, what is your number? send your number')]).pause).toBe(true);
    expect(riskOf(Array.from({ length: 10 }, (_, i) => C(i, 'Hi do you have any experience about pet sitting?'))).pause).toBe(true);
  });
});

describe('dans le chat', () => {
  let mongo; let db; let svc; let send; const oid = () => new mongoose.Types.ObjectId(); const id = {}; const conv = {};
  const env = process.env;
  beforeAll(async () => {
    env.CHAT_PAUSE_MAIL_IN_TEST = '1';
    mongo = await MongoMemoryServer.create(); await mongoose.connect(mongo.getUri()); db = mongoose.connection.db;
    for (const m of ['Owner', 'Sitter', 'Walker', 'Message', 'Conversation', 'ChatPause1912']) await require(`../src/models/${m}`).init();
    svc = require('../src/services/chatPause1912'); send = require('../src/services/conversationService').sendMessage;
    for (const [k, more] of [['bad', {}], ['alert', {}], ['good', {}], ['staff', { isStaff: true }]]) { id[k] = oid(); await db.collection('owners').insertOne({ _id: id[k], name: k, email: `${k}@x.io`, status: 'active', appLocale: 'fr', ...more }); }
    for (const s of ['s1', 's2', 's3']) { id[s] = oid(); await db.collection('sitters').insertOne({ _id: id[s], name: s, email: `${s}@x.io`, status: 'active' }); }
    for (const o of ['bad', 'alert', 'good', 'staff']) for (const s of ['s1', 's2', 's3']) { conv[o + s] = oid(); await db.collection('conversations').insertOne({ _id: conv[o + s], ownerId: id[o], sitterId: id[s], ownerUnreadCount: 0, sitterUnreadCount: 0 }); }
    await db.collection('applications').insertMany(['bad', 'alert', 'good', 'staff'].flatMap((o) => ['s1', 's2', 's3'].map((s) => ({ _id: oid(), ownerId: oid(), sitterId: id[s] }))));
  });
  afterAll(async () => { await mongoose.disconnect(); await mongo.stop(); });
  beforeEach(() => { env.CHAT_PAUSE_1912 = 'on'; mockMail.mockClear(); });
  const say = (o, s, body, role = 'owner') => send({ conversationId: String(conv[o + s]), senderRole: role, senderId: String(id[role === 'owner' ? o : s]), body, notify: false });
  const n = (o) => db.collection('messages').countDocuments({ senderId: id[o] });

  test('le message de contournement n’arrive pas, les suivants non plus, le gardien peut toujours écrire, Daniel est prévenu', async () => {
    await say('bad', 's1', 'Hello there');
    await expect(say('bad', 's1', 'Send your number in words')).rejects.toMatchObject({ status: 403, code: 'CHAT_PAUSED_1912', message: svc.TEXTS.fr });
    await expect(say('bad', 's2', 'Bonjour')).rejects.toMatchObject({ code: 'CHAT_PAUSED_1912' });
    expect(await n('bad')).toBe(1);
    await say('bad', 's1', 'Nine one seven two zero two nine three four three', 'sitter');
    expect((await db.collection('messages').findOne({ senderId: id.s1 })).body).toBe('[MASQUÉ]');
    expect(mockMail).toHaveBeenCalledTimes(1);
    expect((await db.collection('owners').findOne({ _id: id.bad })).status).toBe('active');
  });
  test('débloqué : il reparle et n’est plus jamais repris', async () => {
    await svc.release(String(id.bad));
    await say('bad', 's1', 'Send your number in words');
    expect(await n('bad')).toBe(2);
  });
  test('un vrai client et l’équipe écrivent librement', async () => {
    for (const s of ['s1', 's2', 's3']) { await say('good', s, 'Êtes-vous libre du 24 au 27 décembre ?'); await say('staff', s, 'Send your number in words'); }
    await say('good', 's1', 'Quel est ton numéro ?');
    await new Promise((r) => setTimeout(r, 300));
    expect(await n('good')).toBe(4); expect(await n('staff')).toBe(3); expect(mockMail).not.toHaveBeenCalled();
  });
  test('mode alerte : e-mail sans rien arrêter ; off : rien', async () => {
    env.CHAT_PAUSE_1912 = 'off'; await say('alert', 's1', 'Send your number in words'); expect(mockMail).not.toHaveBeenCalled();
    env.CHAT_PAUSE_1912 = 'alerte'; await say('alert', 's1', 'Send your number in words');
    await new Promise((r) => setTimeout(r, 100));
    expect(await n('alert')).toBe(2); expect(mockMail).toHaveBeenCalledTimes(1);
  });
  test('textes affichés par l’app : assez courts', () => Object.values(svc.TEXTS).forEach((t) => { expect(t.length).toBeLessThan(190); expect(t).not.toMatch(/blocked|payment/i); }));
  // 29/12/2026 (BOB) — ce test comptait une collection « chatpause1912s » qui n'existe pas (0 avant, 0 après : il ne
  // prouvait rien). Le vrai nom vient du modèle ; le compte doit être supérieur à zéro pour que « inchangé » ait un sens.
  test('rejeu sur le passé : lecture seule', async () => {
    const before = await require('../src/models/ChatPause1912').collection.countDocuments();
    const r = await svc.replay(30);
    expect(r.items.map((x) => x.name).sort()).toEqual(['alert', 'bad']);
    expect(await require('../src/models/ChatPause1912').collection.countDocuments()).toBe(before);
    expect(before).toBeGreaterThan(0);
  });
});
