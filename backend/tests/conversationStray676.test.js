// 01/01/2027 (NEO, build 676, lot K) — deux défauts trouvés en étudiant « une seule conversation » :
//   1. NON-LU PERDU : une carte (code de remise, paiement) écrite dans un fil déjà fusionné était ramenée dans le bon fil
//      sans son compteur ni son aperçu : aucune pastille pour « Mon code est arrivé » ;
//   2. MESSAGES ÉGARÉS : le fil gardé effacé par les deux, l'ancien fil pointait vers rien ; les messages suivants
//      partaient vers un fil inexistant, et « Écrire » était refusé au gardien.
// Vraie base Mongo en mémoire, vrais modèles et vrais services. Rien n'est réparé dans les données anciennes.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_'.padEnd(64, 'x');
jest.mock('../src/sockets/emitter', () => require('./helpers667/simulations').emitter());
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(120000);
let mongo; let M; let id599; let del;
beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  M = Object.fromEntries(['Owner', 'Sitter', 'Walker', 'Conversation', 'Message'].map((m) => [m, require(`../src/models/${m}`)]));
  await Promise.all(Object.values(M).map((m) => m.init()));
  id599 = require('../src/utils/conversationIdentity599');
  del = require('../src/services/conversationDeleteService').deleteConversationForUser;
}, 180000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });

let n = 0;
/** Anna, propriétaire ; Bruno, gardien ET promeneur : deux fils du même sens, que la liste fusionne. */
const pair = async () => {
  n += 1;
  const mk = (m, who) => M[m].create({ name: who, email: `${who}${n}@example.test`, password: 'MotDePasse676!', verified: true });
  const anna = await mk('Owner', 'anna'); const gardien = await mk('Sitter', 'bruno'); const promeneur = await mk('Walker', 'bruno');
  const at = (d) => new Date(Date.now() - d * 3600e3);
  const s = await M.Conversation.create({ ownerId: anna._id, sitterId: gardien._id, lastMessage: 'garde', lastMessageAt: at(1), sitterUnreadCount: 1 });
  const w = await M.Conversation.create({ ownerId: anna._id, walkerId: promeneur._id, lastMessage: 'balade', lastMessageAt: at(5), sitterUnreadCount: 2 });
  await M.Message.create({ conversationId: s._id, senderRole: 'owner', senderId: anna._id, body: 'garde' });
  await M.Message.create([{ conversationId: w._id, senderRole: 'owner', senderId: anna._id, body: 'b1' }, { conversationId: w._id, senderRole: 'owner', senderId: anna._id, body: 'balade' }]);
  return { anna, gardien, promeneur, s, w, annaIds: [String(anna._id)], brunoIds: [String(gardien._id), String(promeneur._id)] };
};
const conv = (c) => M.Conversation.findById(c._id || c).lean();
const bodies = async (c) => (await M.Message.find({ conversationId: c._id || c }).sort({ createdAt: 1, _id: 1 }).lean()).map((m) => m.body);
/** Ce que font le code de remise et le paiement : écrire sur la paire EXACTE, sans suivre la fusion. */
const card = async (p, { inc = { sitterUnreadCount: 1 }, role = 'owner', text = 'Mon code' } = {}) => {
  await M.Message.create({ conversationId: p.w._id, senderRole: role, senderId: p.anna._id, body: text });
  await M.Conversation.updateOne({ _id: p.w._id }, { $set: { lastMessage: text, lastMessageKind: 'handover_code', lastMessageAt: new Date(), clearedFor: [] }, $inc: inc });
};

describe('1 — carte écrite dans un fil déjà fusionné', () => {
  test('elle arrive dans le bon fil AVEC son non-lu et son aperçu ; une 2e lecture ne recompte rien', async () => {
    const p = await pair();
    await id599.mergeDuplicatesFor(p.brunoIds);
    expect(await conv(p.s)).toMatchObject({ sitterUnreadCount: 3, ownerUnreadCount: 0 });
    await M.Conversation.updateOne({ _id: p.s._id }, { $set: { sitterUnreadCount: 0 } }); // Bruno a tout lu
    await card(p);
    await id599.mergeDuplicatesFor(p.brunoIds);
    expect(await conv(p.s)).toMatchObject({ sitterUnreadCount: 1, ownerUnreadCount: 0, lastMessage: 'Mon code', lastMessageKind: 'handover_code' });
    expect(await bodies(p.s)).toEqual(['garde', 'b1', 'balade', 'Mon code']);
    await id599.mergeDuplicatesFor(p.brunoIds);
    await id599.mergeDuplicatesFor(p.annaIds);
    expect((await conv(p.s)).sitterUnreadCount).toBe(1);
  });
  test('paiement (deux bulles système, +2 des deux côtés) : chacun garde les siennes, même si c\'est l\'autre qui lit sa liste', async () => {
    const p = await pair();
    await id599.mergeDuplicatesFor(p.annaIds);
    await M.Conversation.updateOne({ _id: p.s._id }, { $set: { sitterUnreadCount: 0 } });
    await M.Message.create({ conversationId: p.w._id, senderRole: 'system', senderId: p.anna._id, body: 'Payé' });
    await card(p, { role: 'system', text: 'Rendez-vous', inc: { sitterUnreadCount: 2, ownerUnreadCount: 2 } });
    await id599.mergeDuplicatesFor(p.annaIds);
    expect(await conv(p.s)).toMatchObject({ sitterUnreadCount: 2, ownerUnreadCount: 2, lastMessage: 'Rendez-vous' });
  });
  test('ancienne fusion (compteurs d\'époque restés sur l\'ancien fil) : seule la carte est comptée', async () => {
    const p = await pair();
    await M.Message.updateMany({ conversationId: p.w._id }, { $set: { conversationId: p.s._id } });
    await M.Conversation.updateOne({ _id: p.w._id }, { $set: { mergedInto: p.s._id, sitterUnreadCount: 2 } });
    await M.Conversation.updateOne({ _id: p.s._id }, { $set: { sitterUnreadCount: 0 } });
    await card(p);
    await id599.mergeDuplicatesFor(p.brunoIds);
    expect((await conv(p.s)).sitterUnreadCount).toBe(1);
  });
  test('le fil avait été effacé par le gardien : la carte le fait revenir', async () => {
    const p = await pair();
    await id599.mergeDuplicatesFor(p.brunoIds);
    await del({ conversationId: String(p.s._id), userId: String(p.gardien._id) });
    await card(p);
    await id599.mergeDuplicatesFor(p.brunoIds);
    expect((await conv(p.s)).clearedFor).toEqual([]);
  });
});

describe('2 — le fil gardé effacé par les deux personnes', () => {
  const both = async (p) => {
    await id599.mergeDuplicatesFor(p.brunoIds);
    await del({ conversationId: String(p.s._id), userId: String(p.anna._id) });
    await del({ conversationId: String(p.s._id), userId: String(p.gardien._id) });
    expect(await conv(p.s)).toBeNull();
  };
  test('ils se réécrivent avec les profils de l\'ancien fil : rien n\'est perdu, la conversation est visible', async () => {
    const p = await pair();
    await both(p);
    // findOne ou création sur la paire exacte, comme le paiement et le code de remise.
    const again = await M.Conversation.findOne({ ownerId: p.anna._id, walkerId: p.promeneur._id })
      || await M.Conversation.create({ ownerId: p.anna._id, walkerId: p.promeneur._id });
    await M.Message.create({ conversationId: again._id, senderRole: 'owner', senderId: p.anna._id, body: 'de retour' });
    await id599.mergeDuplicatesFor(p.brunoIds);
    const live = await M.Conversation.find({ ownerId: p.anna._id, mergedInto: null }).lean();
    expect(live).toHaveLength(1);
    expect(await bodies(live[0])).toEqual(['de retour']);
  });
  test('ancien fil resté pointé vers rien (effacement d\'avant ce build) : on peut le rouvrir et y écrire', async () => {
    const p = await pair();
    await M.Conversation.updateOne({ _id: p.w._id }, { $set: { mergedInto: new mongoose.Types.ObjectId() } });
    await M.Message.deleteMany({ conversationId: p.w._id });
    expect(String((await id599.resolveConversation(p.w._id))._id)).toBe(String(p.w._id));
    await id599.mergeDuplicatesFor(p.brunoIds);
    expect((await conv(p.w)).mergedInto).not.toBeNull(); // rien de neuf : on ne répare rien
    await M.Message.create({ conversationId: p.w._id, senderRole: 'owner', senderId: p.anna._id, body: 'encore là' });
    await id599.mergeDuplicatesFor(p.brunoIds);
    const live = await M.Conversation.find({ ownerId: p.anna._id, mergedInto: null }).lean();
    expect(live).toHaveLength(1);
    expect(await bodies(live[0])).toContain('encore là');
  });
  test('un message pas encore rapatrié au moment du 2e effacement n\'est pas détruit', async () => {
    const p = await pair();
    await id599.mergeDuplicatesFor(p.brunoIds);
    await del({ conversationId: String(p.s._id), userId: String(p.anna._id) });
    await card(p);
    await del({ conversationId: String(p.s._id), userId: String(p.gardien._id) });
    await id599.mergeDuplicatesFor(p.brunoIds);
    const live = await M.Conversation.find({ ownerId: p.anna._id, mergedInto: null }).lean();
    expect(live).toHaveLength(1);
    expect(await bodies(live[0])).toEqual(['Mon code']);
  });
});
