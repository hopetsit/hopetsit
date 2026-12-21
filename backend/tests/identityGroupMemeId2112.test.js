// 21/12 (ZOE, parcours croisés réels) — une personne dont le profil propriétaire et le profil gardien ont le MÊME _id
// (anciens comptes) et un promeneur à un autre _id : depuis le promeneur, le profil gardien était oublié
// (compteur des 3 profils = 1 au lieu de 17 sur le compte de test).
process.env.NODE_ENV = 'test';
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
jest.setTimeout(120000);
let mongo; let Owner; let Sitter; let Walker;
beforeAll(async () => {
  mongo = await MongoMemoryServer.create(); await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
test('depuis chacun des 3 profils : les 3 documents de la personne, et rien d\'autre', async () => {
  const shared = new mongoose.Types.ObjectId(); const email = 'meme.id2112@example.test';
  const now = new Date();
  await Owner.collection.insertOne({ _id: shared, name: 'B', email, createdAt: now });
  await Sitter.collection.insertOne({ _id: shared, name: 'B', email, createdAt: now });
  const w = (await Walker.collection.insertOne({ name: 'B', email, oldId: String(shared), createdAt: now })).insertedId;
  await Sitter.collection.insertOne({ name: 'Autre', email: 'autre2112@example.test', createdAt: now });
  const { identityGroup } = require('../src/utils/identityGroup');
  const { personProfiles } = require('../src/utils/notifPerson610');
  for (const [start, role] of [[shared, 'owner'], [shared, 'sitter'], [w, 'walker']]) {
    const g = await identityGroup(String(start));
    expect(g.docs.map((d) => `${d.model}:${d.id}`).sort()).toEqual([`Owner:${shared}`, `Sitter:${shared}`, `Walker:${w}`].sort());
    expect(g.ids.sort()).toEqual([String(shared), String(w)].sort());
    const roles = (await personProfiles(String(start), role)).map((p) => `${p.role}:${p.id}`).sort();
    expect(roles).toEqual([`owner:${shared}`, `sitter:${shared}`, `walker:${w}`].sort());
  }
});
