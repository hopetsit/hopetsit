// 663 (PAM, lot ACCUEIL, 12/12/2026) — « N gardiens t'ont écrit » : GET /api/v1/home663/unread.
// Vraie app Express, vraie base Mongo en mémoire, comptes FICTIFS (aucune vraie ville, aucun appel réseau).
//   1. un gardien et un promeneur ont écrit, non lus → 2 personnes côté propriétaire ;
//   2. un fil où seul un message AUTOMATIQUE attend (« Paiement confirmé ») → personne ne « m'a écrit » ;
//   3. fil lu (compteur à zéro) → absent ; message plus ancien que ma dernière lecture → absent ;
//   4. vu par personne : le profil promeneur de la même personne voit « un propriétaire m'a écrit » ;
//   5. fil entre amis, fil avec moi-même, message supprimé → absents ;
//   6. jamais d'e-mail ni de nom de famille complet ; coupe-circuit HOME_UNREAD_663=off ; 401 sans session.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
delete process.env.HOME_UNREAD_663;

jest.mock('../src/config/firebaseAdmin', () => ({
  messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async (m) => ({ successCount: (m.tokens || []).length, failureCount: 0, responses: [] })) }),
}));
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async () => ({ messageId: 'capté' })) };
});

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app;
let Owner; let Sitter; let Walker; let Conversation; let Message;
const MIN = 60000;
const tok = (id, role) => ({ Authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}` });
const mk = async (Model, name, email) => (await Model.collection.insertOne({
  name, email, status: 'active', verified: true, currency: 'EUR', country: 'FR', createdAt: new Date(), updatedAt: new Date(),
})).insertedId;
const mkConv = async (fields) => (await Conversation.collection.insertOne({
  friendChat: false, mergedInto: null, clearedFor: [], ownerUnreadCount: 0, sitterUnreadCount: 0,
  ownerLastReadAt: null, sitterLastReadAt: null, lastMessage: '', lastMessageAt: new Date(), createdAt: new Date(), updatedAt: new Date(),
  ...fields,
})).insertedId;
const mkMsg = async (conversationId, senderRole, senderId, agoMin, extra = {}) => (await Message.collection.insertOne({
  conversationId, senderRole, senderId, body: 'Bonjour', attachments: [], type: 'text', deliveredAt: null, readAt: null, deletedAt: null,
  createdAt: new Date(Date.now() - agoMin * MIN), updatedAt: new Date(Date.now() - agoMin * MIN), ...extra,
})).insertedId;
const get = (id, role) => request(app).get('/api/v1/home663/unread').set(tok(id, role));

let owner; let paul; let lea; let marc; let nina; let otherOwner; let meWalker;
let cPaul; let cLea; let cMarc; let cNina; let cOld; let cAsWalker;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  Conversation = require('../src/models/Conversation'); Message = require('../src/models/Message');
  // La même personne : profil propriétaire + profil promeneur (même e-mail).
  owner = await mk(Owner, 'Camille Fictive', 'camille-663@example.test');
  meWalker = await mk(Walker, 'Camille Fictive', 'camille-663@example.test');
  paul = await mk(Sitter, 'Paul Durand', 'paul-663@example.test');
  lea = await mk(Walker, 'Léa Martin', 'lea-663@example.test');
  marc = await mk(Sitter, 'Marc Petit', 'marc-663@example.test');
  nina = await mk(Sitter, 'Nina Roux', 'nina-663@example.test');
  otherOwner = await mk(Owner, 'Olivier Blanc', 'olivier-663@example.test');

  // 1. Paul (gardien) : 2 messages non lus. Léa (promeneuse) : 1 message non lu, plus récent.
  cPaul = await mkConv({ ownerId: owner, sitterId: paul, ownerUnreadCount: 2 });
  await mkMsg(cPaul, 'sitter', paul, 30);
  await mkMsg(cPaul, 'sitter', paul, 20);
  cLea = await mkConv({ ownerId: owner, walkerId: lea, ownerUnreadCount: 1 });
  await mkMsg(cLea, 'walker', lea, 5);
  // 2. Marc : seul un message automatique attend.
  cMarc = await mkConv({ ownerId: owner, sitterId: marc, ownerUnreadCount: 2 });
  await mkMsg(cMarc, 'system', owner, 10, { body: 'Paiement confirmé' });
  await mkMsg(cMarc, 'system', owner, 9, { body: 'Paiement confirmé' });
  // 3. Nina : fil déjà lu (compteur à zéro), ses messages n'ont pas de readAt (anciens messages).
  cNina = await mkConv({ ownerId: owner, sitterId: nina, ownerUnreadCount: 0, ownerLastReadAt: new Date(Date.now() - 2 * MIN) });
  await mkMsg(cNina, 'sitter', nina, 60);
  // 4. La même personne, côté promeneur : un propriétaire lui a écrit.
  cAsWalker = await mkConv({ ownerId: otherOwner, walkerId: meWalker, sitterUnreadCount: 1 });
  await mkMsg(cAsWalker, 'owner', otherOwner, 3);
}, 180000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 120000);
afterEach(() => { delete process.env.HOME_UNREAD_663; });

describe('GET /home663/unread — qui m’a écrit sans être lu', () => {
  test('401 sans session', async () => {
    const r = await request(app).get('/api/v1/home663/unread');
    expect(r.status).toBe(401);
  });

  test('propriétaire : Léa (promeneuse) puis Paul (gardien) ; ni Marc (message automatique seul) ni Nina (lu)', async () => {
    const r = await get(owner, 'owner');
    expect(r.status).toBe(200);
    expect(r.body.on).toBe(true);
    const mineAsOwner = r.body.items.filter((x) => x.mySide === 'owner');
    expect(mineAsOwner.map((x) => x.otherId)).toEqual([String(lea), String(paul)]); // le plus récent d'abord
    const p = mineAsOwner.find((x) => x.otherId === String(paul));
    expect(p).toMatchObject({ conversationId: String(cPaul), otherRole: 'sitter', unread: 2, name: 'Paul D.' });
    const l = mineAsOwner.find((x) => x.otherId === String(lea));
    expect(l).toMatchObject({ conversationId: String(cLea), otherRole: 'walker', unread: 1, name: 'Léa M.' });
    const all = JSON.stringify(r.body);
    expect(all).not.toContain(String(marc));
    expect(all).not.toContain(String(nina));
    expect(all).not.toContain('@'); // jamais d'e-mail
    expect(all).not.toContain('Durand'); // jamais le nom de famille complet
  });

  test('vu par personne : la même réponse depuis le profil promeneur, avec le propriétaire qui lui a écrit', async () => {
    const r = await get(meWalker, 'walker');
    expect(r.status).toBe(200);
    const asProvider = r.body.items.filter((x) => x.mySide === 'provider');
    expect(asProvider).toHaveLength(1);
    expect(asProvider[0]).toMatchObject({ conversationId: String(cAsWalker), otherRole: 'owner', otherId: String(otherOwner), unread: 1, name: 'Olivier B.' });
    expect(r.body.items.filter((x) => x.mySide === 'owner')).toHaveLength(2);
  });

  test('un message plus ancien que ma dernière lecture ne compte pas, même si un message automatique a relancé le compteur', async () => {
    cOld = await mkConv({ ownerId: owner, sitterId: nina, ownerUnreadCount: 1, ownerLastReadAt: new Date(Date.now() - 10 * MIN) });
    await mkMsg(cOld, 'sitter', nina, 45); // écrit AVANT ma dernière lecture (ancien message sans readAt)
    await mkMsg(cOld, 'system', owner, 1, { body: 'Proposition envoyée' });
    const r = await get(owner, 'owner');
    expect(r.body.items.map((x) => x.conversationId)).not.toContain(String(cOld));
    // … puis Nina écrit vraiment : elle apparaît.
    await mkMsg(cOld, 'sitter', nina, 0.5);
    await Conversation.collection.updateOne({ _id: cOld }, { $set: { ownerUnreadCount: 2 } });
    const r2 = await get(owner, 'owner');
    const n = r2.body.items.find((x) => x.conversationId === String(cOld));
    expect(n).toMatchObject({ otherId: String(nina), otherRole: 'sitter', unread: 1 });
    expect(r2.body.items[0].conversationId).toBe(String(cOld)); // la plus récente en tête
  });

  test('dès que le fil est lu (compteur à zéro), la personne disparaît', async () => {
    await Conversation.collection.updateOne({ _id: cPaul }, { $set: { ownerUnreadCount: 0, ownerLastReadAt: new Date() } });
    const r = await get(owner, 'owner');
    expect(r.body.items.map((x) => x.otherId)).not.toContain(String(paul));
  });

  test('fil entre amis, fil avec moi-même, message supprimé, fil masqué : absents', async () => {
    const friend = await mkConv({
      friendChat: true,
      participants: [{ userId: owner, userModel: 'Owner', unreadCount: 3 }, { userId: marc, userModel: 'Sitter', unreadCount: 0 }],
    });
    await mkMsg(friend, 'sitter', marc, 1);
    const self = await mkConv({ ownerId: owner, walkerId: meWalker, ownerUnreadCount: 1 });
    await mkMsg(self, 'walker', meWalker, 1);
    const deleted = await mkConv({ ownerId: owner, sitterId: marc, ownerUnreadCount: 1 });
    await mkMsg(deleted, 'sitter', marc, 1, { deletedAt: new Date() });
    const hidden = await mkConv({ ownerId: owner, walkerId: lea, ownerUnreadCount: 1, clearedFor: [owner] });
    await mkMsg(hidden, 'walker', lea, 1);
    const r = await get(owner, 'owner');
    const convs = r.body.items.map((x) => x.conversationId);
    for (const c of [friend, self, deleted, hidden]) expect(convs).not.toContain(String(c));
    // Léa reste là par son premier fil (une personne = une ligne).
    expect(r.body.items.filter((x) => x.otherId === String(lea))).toHaveLength(1);
  });

  test('coupe-circuit HOME_UNREAD_663=off : rien, et l’app le sait', async () => {
    process.env.HOME_UNREAD_663 = 'off';
    const r = await get(owner, 'owner');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ on: false, items: [] });
  });

  test('un compte sans aucun fil : liste vide', async () => {
    const lonely = await mk(Owner, 'Seul Personne', 'seul-663@example.test');
    const r = await get(lonely, 'owner');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ on: true, items: [] });
  });
});

describe('sideOfThread663 — règle pure', () => {
  const route = require('../src/routes/homeUnread663');
  const A = '6a0000000000000000000001'; const B = '6a0000000000000000000002';
  test('côté propriétaire, côté prestataire, rien à lire, fil ami', () => {
    expect(route.sideOfThread663({ ownerId: A, sitterId: B, ownerUnreadCount: 1 }, new Set([A]))).toMatchObject({ mySide: 'owner', otherRole: 'sitter', otherId: B });
    expect(route.sideOfThread663({ ownerId: A, walkerId: B, sitterUnreadCount: 4 }, new Set([B]))).toMatchObject({ mySide: 'provider', otherRole: 'owner', otherId: A, unread: 4 });
    expect(route.sideOfThread663({ ownerId: A, sitterId: B, ownerUnreadCount: 0 }, new Set([A]))).toBeNull();
    expect(route.sideOfThread663({ ownerId: A, sitterId: B, ownerUnreadCount: 1, friendChat: true }, new Set([A]))).toBeNull();
    expect(route.sideOfThread663({ ownerId: A, sitterId: B, ownerUnreadCount: 1 }, new Set([A, B]))).toBeNull();
    expect(route.sideOfThread663({ ownerId: A, sitterId: B, ownerUnreadCount: 1 }, new Set(['x']))).toBeNull();
  });
});
