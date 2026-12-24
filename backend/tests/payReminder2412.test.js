// BOB (24/12/2026) — rappel « le paiement se fait dans l'app » : détection, textes, une seule bulle par conversation.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
delete process.env.PAY_REMINDER_2412;
const mockEmit = jest.fn(); const mockNotif = jest.fn().mockResolvedValue({});
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/notificationSender', () => ({ ...jest.requireActual('../src/services/notificationSender'), sendNotification: (...a) => mockNotif(...a) }));
jest.mock('../src/sockets/emitter', () => ({ ...jest.requireActual('../src/sockets/emitter'), emitChatMessage: (...a) => mockEmit(...a) }));
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { paymentTalk2412: talk, bodyFor2412, BODY } = require('../src/utils/payReminder2412');
const svc = require('../src/services/payReminder2412');
const { sendMessage } = require('../src/services/conversationService');
const Message = require('../src/models/Message');

test('demande comment payer, ou propose de payer ailleurs : reconnu dans les 9 langues', () => {
  for (const s of ['How you wanna get paid ?', 'how do I pay you', 'How does payment work?', 'Comment se passe le paiement ?', 'Comment je te paie ?', 'comment vous régler', '¿Cómo te pago?', 'Como posso pagar?',
    'Come ti pago?', 'Wie kann ich bezahlen?', 'Jak mogę zapłacić?', '결제는 어떻게 하나요?', '支払い方法は?']) expect([s, talk(s)]).toEqual([s, 'how']);
  for (const s of ['cash preferred or cashapp', 'I can pay you cash', 'Do you take Venmo?', 'Tu préfères en espèces ?', 'je paye en liquide', 'par Lydia si tu veux', 'On peut faire sans passer par l’app', 'en efectivo', 'em dinheiro',
    'in contanti', 'Kann ich bar zahlen?', 'gotówką', '현금으로 드릴게요', '現金でもいいですか']) expect([s, talk(s)]).toEqual([s, 'off']);
});
test('rien pour une conversation normale, un autre sens du mot, ou un paiement déjà fait dans l\'app', () => {
  for (const s of ['', null, 'ok', 'Bonjour, je suis disponible pour ton animal', 'My dog Cash is very friendly', 'Lydia sera là à 18 h', 'Il mange de la nourriture liquide', 'On se retrouve devant le bar', 'Quelle est la race ?',
    'I paid with another card.', 'It will pay out after my booking has been completed!', 'Do I pay through the app?', 'Comment payer dans l\'app', 'Le virement est arrivé, merci', 'How much is it per walk?', 'Comment va-t-il ?', 'Quelle espèce de chat ?',
    'Quel est ton prix pour 3 jours ?', 'How are you?', 'Wie alt ist er?']) expect([s, talk(s)]).toEqual([s, null]);
});
test('textes : 9 langues, sans tiret long, sans mot interdit ; deux langues si les deux personnes diffèrent', () => {
  expect(Object.keys(BODY).sort()).toEqual(['de', 'en', 'es', 'fr', 'it', 'ja', 'ko', 'pl', 'pt']);
  for (const b of Object.values(BODY)) { expect(b.startsWith('💳 ')).toBe(true); expect(b.length).toBeLessThan(200); expect(b).not.toMatch(/—|wallet|séquestre|escrow/i); expect(talk(b)).not.toBeUndefined(); }
  expect(bodyFor2412('fr', 'fr')).toBe(BODY.fr);
  expect(bodyFor2412('fr', 'en')).toBe(`${BODY.fr}\n\n${BODY.en}`);
  expect(bodyFor2412('xx', 'en')).toBe(BODY.en);
});

describe('dans une vraie conversation', () => {
  let mongo; const id = () => new mongoose.Types.ObjectId(); const db = () => mongoose.connection.db;
  beforeAll(async () => { mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } }); await mongoose.connect(mongo.getUri()); }, 120000);
  afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
  beforeEach(() => { mockEmit.mockClear(); mockNotif.mockClear(); });
  afterEach(() => { delete process.env.PAY_REMINDER_2412; });
  /** Une demande, une candidature (chat libre), un fil ; `lang` = langues du propriétaire et du promeneur. */
  async function world({ paid = false, lang = ['en', 'en'] } = {}) {
    const O = id(); const W = id(); const C = id(); const now = new Date();
    await db().collection('owners').insertOne({ _id: O, name: 'Jacori T', email: `${O}@x.test`, appLocale: lang[0], status: 'active' });
    await db().collection('walkers').insertOne({ _id: W, name: 'Ray L', email: `${W}@x.test`, appLocale: lang[1], status: 'active' });
    await db().collection('applications').insertOne({ ownerId: O, walkerId: W, postId: id(), status: 'pending', createdAt: now, updatedAt: now });
    if (paid) await db().collection('bookings').insertOne({ ownerId: O, walkerId: W, status: 'paid', paymentStatus: 'paid', createdAt: now });
    await db().collection('conversations').insertOne({ _id: C, ownerId: O, walkerId: W, sitterId: null, ownerUnreadCount: 0, sitterUnreadCount: 0, clearedFor: [], createdAt: now, updatedAt: now });
    const say = (role, body) => sendMessage({ conversationId: String(C), senderRole: role, senderId: String(role === 'owner' ? O : W), body });
    return { C, say, all: () => Message.find({ conversationId: C }).sort({ createdAt: 1, _id: 1 }).lean(), conv: () => db().collection('conversations').findOne({ _id: C }) };
  }
  const calme = () => new Promise((r) => { setTimeout(r, 400); });
  const until = async (f) => { for (let i = 0; i < 100; i += 1) { if (await f()) return; await new Promise((r) => { setTimeout(r, 50); }); } };
  const bulles = (l) => l.filter((m) => m.senderRole === 'system');

  test('le cas de Dallas : une bulle après la question, en direct, sans notification, non-lu ni aperçu changés', async () => {
    const w = await world();
    await w.say('owner', 'How you wanna get paid ?');
    await until(async () => bulles(await w.all()).length);
    const l = await w.all();
    expect(l.map((m) => m.senderRole)).toEqual(['owner', 'system']);
    expect(l[1]).toMatchObject({ body: BODY.en, type: 'text', metadata: { kind: 'pay_reminder_2412' } });
    expect(mockEmit).toHaveBeenCalledTimes(1);
    expect(await w.conv()).toMatchObject({ lastMessage: 'How you wanna get paid ?', sitterUnreadCount: 1, ownerUnreadCount: 0 });
    expect(mockNotif.mock.calls.map((c) => c[0].type)).toEqual(['NEW_MESSAGE']); // celle du message de la personne
    await w.say('walker', 'cash preferred or cashapp');
    await calme();
    expect(bulles(await w.all())).toHaveLength(1); // une seule fois par conversation
  });
  test('deux messages au même instant : une seule bulle ; deux langues : les deux textes', async () => {
    const w = await world({ lang: ['fr', 'en'] });
    await Promise.all([w.say('owner', 'Je te paie en espèces ?'), w.say('walker', 'cash or venmo')]);
    await until(async () => bulles(await w.all()).length); await calme();
    expect(bulles(await w.all()).map((m) => m.body)).toEqual([`${BODY.fr}\n\n${BODY.en}`]);
  });
  test('rien après un paiement, rien pour un message normal, rien entre amis, rien si coupé', async () => {
    const p = await world({ paid: true }); await p.say('owner', 'Can I tip you in cash?');
    const n = await world(); await n.say('owner', 'Hello, are you free tomorrow?');
    svc.lookAfter2412({ conversation: { _id: id(), friendChat: true, ownerId: id() }, body: 'cash or venmo' });
    process.env.PAY_REMINDER_2412 = 'off';
    const o = await world(); await o.say('owner', 'How do I pay you?');
    await calme();
    for (const w of [p, n, o]) expect(bulles(await w.all())).toHaveLength(0);
    expect(mockEmit).not.toHaveBeenCalled();
  });
  test('premier message d\'une conversation : une réservation déjà payée est vérifiée au moment d\'écrire', async () => {
    const p = await world({ paid: true });
    expect(await svc.post2412(await p.conv())).toBeNull();
    const n = await world();
    expect((await svc.post2412(await n.conv())).body).toBe(BODY.en);
    expect(await svc.post2412(await n.conv())).toBeNull();
  });
});
