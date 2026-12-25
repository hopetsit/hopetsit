// BOB (25/12/2026) — liens extérieurs masqués et faux « HoPetSit Support » refusés dans le chat.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
delete process.env.CHAT_LINKS_2512; delete process.env.CHAT_FAKE_2512;
const mockMail = jest.fn().mockResolvedValue({});
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/notificationSender', () => ({ ...jest.requireActual('../src/services/notificationSender'), sendNotification: jest.fn().mockResolvedValue({}) }));
jest.mock('../src/services/emailService', () => ({ ...jest.requireActual('../src/services/emailService'), sendEmail: (...a) => mockMail(...a) }));
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { maskLinks2512: k, fakeHoPetSit2512: fake } = require('../src/utils/chatLinks2512');
const { TEXTS } = require('../src/services/chatGuard2512');
const M = '[MASQUÉ]';
const ARNAQUE = 'Hello! It’s Official HoPetSit Support!\n\n🎉Great news – a booking for pet sitting has been received!';
const LIEN = 'https://hopetsit.smzskj.com/a/3ZPRXiZzZycs4wZn';

test('lien extérieur masqué, le reste du message intact', () => {
  for (const [a, b] of [[LIEN, M], [`Regarde ${LIEN}.`, `Regarde ${M}.`], ['va sur bit.ly/abc3 stp', `va sur ${M} stp`], ['www.arnaque.xyz', M], ['monsite.com', M], ['voir evil.co.uk !', `voir ${M} !`], ['(https://a.ru/x)', `(${M})`],
    ['https://hopetsit.com@evil.com/a', M], ['https://hopetsit.com.evil.com', M], ['https://nothopetsit.com', M], ['hxxps://evil.com', M], ['https : evil', 'https : evil'], ['evil (dot) com', M], ['evil dot com', M],
    ['ht\u200btps://evil.com/a', M], ['https://apps.apple.com/app/id999', M], ['https://google.com/url?q=evil', M], ['wa.me/33612345678', M], ['HTTPS://EVIL.COM', M]]) expect([a, k(a)]).toEqual([a, b]);
});
test('liens utiles gardés, phrases normales rendues au caractère près', () => {
  for (const s of ['https://hopetsit.com/fr/app', 'www.hopetsit.com', 'hopetsit.com', 'https://maps.app.goo.gl/AbC12', 'https://www.google.com/maps/place/Paris', 'https://maps.apple.com/?q=1', 'https://apps.apple.com/fr/app/hopetsit/id6763645719',
    'https://play.google.com/store/apps/details?id=com.cardellihermanos.hopetsit', 'Je suis libre demain.Je peux venir', 'ok.merci', 'à 18.30 ou 19.00', 'Il pèse 3.5 kg', 'Mr.Smith', 'chien.Il est gentil', 'et/ou', '25/12/2026', 'Super...merci',
    'at this point come over', 'a\u200bb', '', 'カフェ。駅で', 'le jeudi (matin) com d’hab']) expect(k(s)).toBe(s);
  expect(k(null)).toBeNull();
  expect(k(`https://hopetsit.com puis ${LIEN}`)).toBe(`https://hopetsit.com puis ${M}`);
});
test('faux HoPetSit : reconnu quand on se présente comme lui, jamais quand on en parle', () => {
  for (const s of [ARNAQUE, 'After success... Sincerely, Official HoPetSit Support', 'I am from HoPetSit support'.replace('from ', ''), 'This is the HoPetSit team', 'Bonjour, ici le support HoPetSit', 'Nous sommes l’équipe HoPetSit',
    'Cordialement, Service client HoPetSit', 'Somos el equipo de HoPetSit', 'Wir sind das HoPetSit Team', 'It’s 0fficial H0PetSit support'.replace('0fficial', 'Official'), 'official message from HoPetSit', 'We are Ho Pet Sit customer service']) expect([s, fake(s)]).toEqual([s, true]);
  for (const s of ['I contacted HoPetSit support yesterday', 'L’équipe HoPetSit m’a dit d’attendre', 'You can ask the HoPetSit team', 'Je suis sur HoPetSit depuis un mois', 'I am a HoPetSit sitter', 'Merci à l’équipe HoPetSit !', 'C’est HoPetSit qui paie',
    'Le support HoPetSit est gentil', 'Mets HoPetSit à jour', 'I need support', 'Je suis ton gardien', 'It is my first HoPetSit booking']) expect([s, fake(s)]).toEqual([s, false]);
  for (const t of Object.values(TEXTS)) { expect(t.length).toBeLessThanOrEqual(190); expect(fake(t)).toBe(false); }
});
test('photo : QR code vers un autre site retenu pour tous, jamais de compte bloqué ; les règles du 18/12 ne changent pas', () => {
  const { decide } = require('../src/utils/imageContact1812');
  for (const senderRole of ['owner', 'sitter', 'walker']) expect(decide({ qr: LIEN, senderRole })).toEqual({ action: 'retenir', contacts: ['lien_qr'] });
  expect(decide({ qr: 'https://hopetsit.com/fr', senderRole: 'owner' }).action).toBe('ok');
  expect(decide({ qr: 'https://instagram.com/abc', senderRole: 'sitter' }).action).toBe('bloquer');
  expect(decide({ text: 'Rex adore courir', senderRole: 'sitter' }).action).toBe('ok');
  process.env.CHAT_LINKS_2512 = 'off'; expect(decide({ qr: LIEN, senderRole: 'owner' }).action).toBe('ok'); delete process.env.CHAT_LINKS_2512;
});
test('un très long texte ne bloque pas le serveur', () => {
  for (const s of ['a'.repeat(20000), 'a.'.repeat(10000), 'a-'.repeat(10000), 'www.'.repeat(5000), 'https:/'.repeat(3000), 'official hopetsit '.repeat(1200), 'x dot '.repeat(4000)]) {
    const t0 = Date.now(); k(s); fake(s); expect(Date.now() - t0).toBeLessThan(1000);
  }
});

describe('par les vraies routes', () => {
  let mongo; let app; const id = () => new mongoose.Types.ObjectId(); const db = () => mongoose.connection.db;
  const O = id(); const S = id(); const O2 = id(); const STAFF = id(); const C = id(); const F = id(); const CS = id();
  beforeAll(async () => {
    process.env.CHAT_GUARD_MAIL_IN_TEST = '1';
    mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
    await mongoose.connect(mongo.getUri());
    app = await new Promise((yes, ko) => { const s = require('http').createServer(require('../src/app')).listen(0, '127.0.0.1', () => yes(s)); s.once('error', ko); });
    const now = new Date(); const p = (x, name, o = {}) => ({ _id: x, name, email: `${x}@x.test`, status: 'active', verified: true, createdAt: now, ...o });
    await db().collection('owners').insertMany([p(O, 'Max D', { appLocale: 'fr', city: 'Paris' }), p(O2, 'Ami B'), p(STAFF, 'Daniel C', { isStaff: true })]);
    await db().collection('sitters').insertOne(p(S, 'Alex W', { appLocale: 'en' }));
    await db().collection('applications').insertMany([O, STAFF].map((ownerId) => ({ ownerId, sitterId: S, postId: id(), status: 'pending', createdAt: now })));
    await db().collection('conversations').insertMany([
      ...[[C, O], [CS, STAFF]].map(([_id, ownerId]) => ({ _id, ownerId, sitterId: S, walkerId: null, ownerUnreadCount: 0, sitterUnreadCount: 0, clearedFor: [], createdAt: now, updatedAt: now })),
      { _id: F, friendChat: true, participants: [{ userId: O, userModel: 'Owner', unreadCount: 0 }, { userId: O2, userModel: 'Owner', unreadCount: 0 }], createdAt: now, updatedAt: now },
    ]);
  }, 120000);
  afterAll(async () => { if (app) await new Promise((r) => { app.close(r); app.closeAllConnections(); }); await mongoose.disconnect(); if (mongo) await mongo.stop(); });
  beforeEach(() => mockMail.mockClear());
  afterEach(() => { delete process.env.CHAT_LINKS_2512; delete process.env.CHAT_FAKE_2512; });
  const say = (who, role, conv, body, extra = {}) => request(app).post(`/api/v1/conversations/${conv}/messages`)
    .set('Authorization', `Bearer ${jwt.sign({ id: String(who), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`).send({ body, ...extra });
  const bodies = async (c) => (await db().collection('messages').find({ conversationId: c }).sort({ createdAt: 1 }).toArray()).map((m) => m.body);

  test('candidature : lien masqué en base, dans la réponse et dans l\'aperçu ; faux support refusé, rien d\'enregistré', async () => {
    const r = await say(O, 'owner', C, `Regarde ${LIEN}`);
    expect(r.status).toBe(201); expect(r.text).not.toContain('smzskj');
    expect((await db().collection('conversations').findOne({ _id: C })).lastMessage).toBe(`Regarde ${M}`);
    const f = await say(O, 'owner', C, ARNAQUE);
    expect(f.status).toBe(403); expect(JSON.stringify(f.body)).toContain('seule l’équipe HoPetSit');
    expect(await bodies(C)).toEqual([`Regarde ${M}`]);
    await say(O, 'owner', C, ARNAQUE);
    expect(mockMail.mock.calls.filter((c) => c[1].includes('Faux HoPetSit'))).toHaveLength(1); // un e-mail par personne et par jour
    expect(mockMail.mock.calls[0][2]).toContain('Max D (propriétaire, Paris)');
  });
  test('réponse à un message et chat entre amis : mêmes règles', async () => {
    const first = await db().collection('messages').findOne({ conversationId: C });
    const q = await say(S, 'sitter', C, `Ok ${LIEN}`, { replyToMessageId: String(first._id), replyTo: String(first._id) });
    expect(q.status).toBe(201);
    expect((await say(O, 'owner', F, `Vois ${LIEN}`)).status).toBe(201);
    expect((await say(O, 'owner', F, ARNAQUE)).status).toBe(403);
    expect(await bodies(F)).toEqual([`Vois ${M}`]);
    expect((await bodies(C)).join()).not.toContain('smzskj');
  });
  test('l\'équipe n\'est pas refusée ; coupe-circuits : comme avant', async () => {
    expect((await say(STAFF, 'owner', CS, 'Bonjour, ici le support HoPetSit')).status).toBe(201);
    process.env.CHAT_LINKS_2512 = 'off'; process.env.CHAT_FAKE_2512 = 'off';
    expect((await say(O, 'owner', C, `Test ${LIEN}`)).status).toBe(201);
    expect((await bodies(C)).pop()).toContain('smzskj');
  });
  test('premier message d\'une conversation : mêmes règles', async () => {
    const { cleanFirstMessage669 } = require('../src/services/conversationService');
    const go = (text) => cleanFirstMessage669({ text, senderRole: 'sitter', senderId: String(S), conversation: { _id: C, ownerId: O, sitterId: S } });
    expect(await go(`Salut ${LIEN}`)).toBe(`Salut ${M}`);
    await expect(go(ARNAQUE)).rejects.toMatchObject({ status: 403, code: 'CHAT_FAKE_HOPETSIT_2512' });
  });
});
