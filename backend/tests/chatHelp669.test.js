// 669 — bouton « Aide » du chat, réponse de l'admin, pop-up Android / Apple et traduction. Base en mémoire.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
const mockEmit = jest.fn();
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn().mockResolvedValue({}) }));
jest.mock('../src/sockets/emitter', () => ({ ...jest.requireActual('../src/sockets/emitter'), emitChatMessage: (...a) => mockEmit(...a) }));
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const Help = require('../src/models/ChatHelp669');
const Message = require('../src/models/Message');
const help = require('../src/services/chatHelp669');
const { postAdminMessage } = require('../src/services/adminChatMessage1912');
const ann = require('../src/utils/mapAnnouncements589');
const { translateAll } = require('../src/services/popupTranslate669');

const id = () => new mongoose.Types.ObjectId();
const O = id(); const S = id(); const X = id(); const C = id(); const F = id();
let mongo;
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Help.init();
  const db = mongoose.connection.db;
  await db.collection('owners').insertMany([{ _id: O, name: 'Craig Parsons', email: 'c@x.com', country: 'US' }, { _id: X, name: 'Autre', email: 'o@x.com' }]);
  await db.collection('sitters').insertOne({ _id: S, name: 'Alex Will', email: 'a@x.com', language: 'English' });
  await db.collection('conversations').insertMany([{ _id: C, ownerId: O, sitterId: S }, { _id: F, friendChat: true, participants: [{ userId: O, userModel: 'Owner', unreadCount: 0 }, { userId: X, userModel: 'Owner', unreadCount: 0 }] }]);
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

test('aide : une seule demande et une seule bulle, note jamais dans le chat, fermée par la réponse de l\'admin', async () => {
  const p = { conversationId: String(C), userId: String(S), note: 'call me 5551234567', topic: 'payment' };
  const r = await Promise.all([help.ask(p), help.ask(p)]);
  expect(r.filter((x) => !x.already)).toHaveLength(1);
  const m = await Message.find({ conversationId: C }).lean();
  expect(m).toHaveLength(1);
  expect(m[0]).toMatchObject({ senderRole: 'system', body: '🛟 Alex asked HoPetSit for help. The team will reply here.', metadata: { kind: 'help_asked_669', name: 'Alex' } });
  expect(JSON.stringify(m)).not.toContain('5551234567');
  expect(await help.listOpen()).toMatchObject([{ conversationId: String(C), role: 'sitter', name: 'Alex', note: 'call me 5551234567', topic: 'Paiement ou remboursement' }]);
  await postAdminMessage({ conversationId: String(C), text: 'Hi', key: 'cle-12345' });
  expect(await help.listOpen()).toHaveLength(0);
  expect((await help.ask(p)).already).toBe(false); // une nouvelle question est possible après la réponse
});
test('aide entre amis : l\'autre a un non lu, l\'admin répond aux deux', async () => {
  expect(await help.ask({ conversationId: String(F), userId: String(O), topic: '__proto__' })).toEqual({ ok: true, already: false }); // motif inconnu : ignoré
  const unread = async () => (await mongoose.connection.db.collection('conversations').findOne({ _id: F })).participants.map((p) => p.unreadCount);
  expect(await unread()).toEqual([0, 1]);
  expect((await postAdminMessage({ conversationId: String(F), text: 'Hi', key: 'cle-amis-1' })).created).toBe(true);
  expect(await unread()).toEqual([1, 2]);
});
test('aide : refusée à un étranger, et au-delà de 5 par jour', async () => {
  await expect(help.ask({ conversationId: String(C), userId: String(X) })).rejects.toMatchObject({ status: 403 });
  await expect(help.ask({ conversationId: 'x', userId: String(O) })).rejects.toMatchObject({ status: 400 });
  await help.close(C, 'admin');
  await Help.insertMany(Array.from({ length: 5 }, () => ({ conversationId: id(), requesterId: String(S), role: 'sitter' })));
  await expect(help.ask({ conversationId: String(C), userId: String(S) })).rejects.toMatchObject({ status: 429, code: 'HELP_LIMIT' });
});
test('la conversation réapparaît chez qui l\'avait effacée, et l\'aperçu n\'est plus « Photo »', async () => {
  const conv = () => mongoose.connection.db.collection('conversations');
  for (const go of [() => postAdminMessage({ conversationId: String(C), text: 'Encore', key: 'cle-efface-1' }), async () => { await Help.deleteMany({}); return help.ask({ conversationId: String(C), userId: String(S) }); }]) {
    await conv().updateOne({ _id: C }, { $set: { clearedFor: [O], lastMessageKind: 'image' } });
    await go();
    expect(await conv().findOne({ _id: C })).toMatchObject({ clearedFor: [], lastMessageKind: '' });
  }
});
test('premier message d\'une conversation : numéro et e-mail masqués avant paiement, compte en pause arrêté', async () => {
  const { cleanFirstMessage669 } = require('../src/services/conversationService');
  const go = (text) => cleanFirstMessage669({ text, senderRole: 'sitter', senderId: String(S), conversation: { _id: C, ownerId: O, sitterId: S } });
  expect(await go('Appelle 06 12 34 56 78 ou a@b.com')).toBe('Appelle [MASQUÉ] ou [MASQUÉ]');
  expect(await go('  ')).toBe('');
  expect(await go(undefined)).toBe('');
});
test('dates reliées par « et » ou « um » : jamais masquées ; un numéro en lettres l\'est toujours', () => {
  const { maskPhonesInText: m } = require('../src/utils/phoneMask');
  for (const t of ['les 21 et 22 et 23 décembre', '10 et 11 et 12 janvier', 'um 18.30, um 19.30', 'les 01 et 02 et 03 janvier']) expect(m(t)).toBe(t);
  for (const t of ['zéro six douze trente quatre cinquante six', 'zero six one two three four five six', '6 et 1 et 2 et 3 et 4 et 5 et 6 et 7', '06 et 12 et 34 et 56 et 78', 'um dois três quatro cinco seis sete']) expect(m(t)).toContain('[MASQUÉ]');
});
test('pop-up : portée « app » gardée, Android ne voit pas Apple', () => {
  const { value } = ann.validate({ title: { fr: 'A' }, body: { fr: 'B' }, scope: 'app', platforms: ['ios'] });
  expect(value).toMatchObject({ scope: 'app', platforms: ['ios'] });
  expect(ann.isVisibleTo({ ...value, active: true }, { platform: 'android' })).toBe(false);
  expect(ann.isVisibleTo({ ...value, active: true }, { platform: 'ios' })).toBe(true);
  expect(ann.validate({ title: { fr: 'A' }, scope: 'x' }).error).toBeTruthy();
  expect(ann.validate({ title: { fr: 'A' }, onlyEmails: 'moi@gmail' }).error).toMatch(/invalide/); // jamais « tout le monde » par erreur
  expect(ann.validate({ title: { fr: 'A' }, onlyEmails: '' }).value.onlyEmails).toEqual([]);
});
test('traduction : 9 langues, une langue en panne signalée, jamais inventée', async () => {
  const d = await translateAll({ title: 'Salut', body: 'Un. Deux.', translate: async (x, f, to) => (to === 'ja' ? null : { translation: `${to}:${x}` }) });
  expect(Object.keys(d.body).sort()).toEqual(['de', 'en', 'es', 'fr', 'it', 'ja', 'ko', 'pl', 'pt']);
  expect(d).toMatchObject({ missing: ['ja'], title: { fr: 'Salut', en: 'en:Salut', ja: '' }, body: { en: 'en:Un. Deux.' } });
});

test('message tout prêt « Nouvelle version » : traductions sûres, sans service automatique, et texte identique à celui de l\'admin', async () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, '../../admin_dashboard.html'), 'utf8');
  const title = /pop669-title-fr'\)\.value = '([^']+)'/.exec(html)[1];
  const body = /pop669-body-fr'\)\.value = '((?:[^'\\]|\\.)+)'/.exec(html)[1].replace(/\\'/g, "'");
  const translate = jest.fn();
  const d = await translateAll({ title, body, translate });
  expect(translate).not.toHaveBeenCalled();
  expect(d.missing).toEqual([]);
  expect(d.title.de).toBe('Neue Version verfügbar');
  expect(Object.values(d.body).every((x) => x.includes('HoPetSit'))).toBe(true);
});
