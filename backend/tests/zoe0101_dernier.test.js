// ZOE 01/01/2027 — dernier passage : isolement d'un signalement illisible, pannes, mention « vient d'ailleurs ».
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(async () => 'ok'), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
const mongoose = require('mongoose'); const request = require('supertest'); const jwt = require('jsonwebtoken'); const express = require('express');
const { MongoMemoryServer } = require('mongodb-memory-server');
const N = (x) => new mongoose.Types.ObjectId(x); const at = (m) => new Date(Date.now() - m * 60000);
let mongo; let app; let db; const ADMIN = N(); const tok = (id, role) => `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}`;
const read = (ids) => request(app).get(`/admin/reports-0101?ids=${ids.join(',')}`).set('Authorization', tok(ADMIN, 'admin'));
const ins = async (c, d) => (await db.collection(c).insertOne({ status: 'active', createdAt: at(99999), ...d })).insertedId;
const rep = (d) => ins('reports', { reporterRole: 'sitter', reporterId: N(), reason: 'other', details: '', snapshot: '', resolution: '', contextIds: {}, ...d, status: 'open' });
const count = async (f) => { let n = 0; mongoose.set('debug', () => { n += 1; }); const t = Date.now(); const r = await f(); mongoose.set('debug', false); const it = Object.values((r.body || {}).items || {}); return { statut: r.status, cartes: it.length, reduites: it.filter((x) => x.failed).length, requetes: n, ms: Date.now() - t }; };
beforeAll(async () => { mongo = await MongoMemoryServer.create(); await mongoose.connect(mongo.getUri()); db = mongoose.connection.db; app = require('../src/app'); }, 120000);
afterAll(async () => { jest.restoreAllMocks(); await mongoose.disconnect().catch(() => {}); await mongo.stop().catch(() => {}); });
afterEach(async () => { jest.restoreAllMocks(); if (mongoose.connection.readyState === 1) for (const c of ['reports', 'owners', 'sitters', 'walkers', 'messages', 'conversations', 'pets', 'posts']) await db.collection(c).deleteMany({}); });

test('pièges par les vraies routes : aucune carte réduite, aucune panne', async () => {
  const w = await ins('walkers', { name: 'Mal', email: 'mal@x.fr' }); const s = await ins('sitters', { name: 'Syl', email: 's@x.fr' }); const sale = 'a\u0000b\uD800\u202E\u2028<'; let k = 0; const st = {};
  for (const b of [{ name: sale }, { firstName: sale, lastName: sale }, { bio: sale }, { city: sale }, { avatar: { url: sale } }, { avatar: 'x' }, { avatar: { url: { $ne: 1 } } }, { avatar: null }, { bio: { a: 1 } }, { name: ['a'] }, { location: { city: sale } }, { country: sale }]) {
    k += 1; const r = await request(app).patch('/walkers/me').set('X-Forwarded-For', `10.1.1.${k}`).set('Authorization', tok(w, 'walker')).send(b); const key = JSON.stringify(b).slice(0, 30); const id = await rep({ targetType: 'profile', targetId: w, reporterId: s }); const c = await count(() => read([id])); st[key] = [r.status, c.statut, c.reduites]; expect([key, c.statut, c.reduites]).toEqual([key, 200, 0]);
  }
  const bon = await rep({ targetType: 'profile', targetId: w });
  for (const b of [{ targetType: 'photo', photoUrl: sale }, { targetType: 'photo', photoUrl: 'https://res.cloudinary.com/a/image/upload/v1/' + sale + '.jpg' }, { targetType: 'photo', photoUrl: { $gt: '' } }, { targetType: 'photo', photoUrl: ['https://a'] }, { targetType: 'message', targetId: '123456789012' }, { targetType: 'post', targetId: String(N()), snapshot: sale }, { targetType: 'photo', postId: 'zzzzzzzzzzzz', conversationId: 'aaaaaaaaaaaa', photoUrl: 'https://x' }]) {
    k += 1; const r = await request(app).post('/reports').set('X-Forwarded-For', `10.1.2.${k}`).set('Authorization', tok(s, 'sitter')).send({ reason: 'spam', ...b }); const ids = [bon].concat(r.body.report ? [r.body.report._id] : []); const c = await count(() => read(ids)); expect([JSON.stringify(b).slice(0, 60), c.statut, c.reduites]).toEqual([JSON.stringify(b).slice(0, 60), 200, 0]);
  }
  console.log('D pièges profil', JSON.stringify(st));
}, 60000);

const casse = (bad) => { const Pet = require('../src/models/Pet'); const vrai = Pet.find.bind(Pet); return jest.spyOn(Pet, 'find').mockImplementation((q, ...r) => { if (bad(JSON.stringify(q, (k, v) => (v instanceof RegExp ? v.source : v)))) { mongoose.connection.db && (mongoose.__n = (mongoose.__n || 0) + 1); const ko = { select: () => ko, lean: () => Promise.reject(new Error('motif refusé par la base')) }; return ko; } return vrai(q, ...r); }); };
test.each([1, 10, 20, 21, 500])('%i signalements piégés (d’un genre encore inconnu) parmi 2 000', async (nb) => {
  const docs = Array.from({ length: 2000 }, (_, i) => ({ _id: N(), reporterRole: 'sitter', reporterId: N(), targetType: 'photo', targetId: N(), status: 'open', createdAt: at(i), contextIds: { photoUrl: `https://res.cloudinary.com/a/image/upload/v1/${i % Math.floor(2000 / nb) === 1 && i / Math.floor(2000 / nb) < nb ? 'PIEGE' : 'ok'}${i}.jpg` } }));
  await db.collection('reports').insertMany(docs); casse((q) => q.includes('PIEGE')); const c = await count(() => read(docs.slice(0, 10).map((d) => d._id))); console.log('D coupe', nb, JSON.stringify(c)); expect(c.ms).toBeLessThan(15000); if (nb <= 20) expect(c).toMatchObject({ statut: 200, cartes: 10 });
}, 90000);

test('panne générale sans rapport avec un signalement : pas de tempête de requêtes', async () => {
  const docs = Array.from({ length: 2000 }, (_, i) => ({ _id: N(), reporterRole: 'sitter', reporterId: N(), targetType: 'photo', targetId: N(), status: 'open', createdAt: at(i), contextIds: { photoUrl: `https://res.cloudinary.com/a/image/upload/v1/ok${i}.jpg` } })); await db.collection('reports').insertMany(docs);
  casse(() => true); const c = await count(() => read(docs.slice(0, 10).map((d) => d._id))); const c50 = await count(() => read(docs.slice(0, 50).map((d) => d._id))); console.log('D panne générale 10 cartes', JSON.stringify(c), '50 cartes', JSON.stringify(c50)); expect(c.requetes).toBeLessThan(3000); // mesuré 1 957 : borné, mais lourd (voir z_admin.md, « Dernier passage »)
  jest.restoreAllMocks(); let k = 0; casse(() => { k += 1; return k === 1; }); const h = await count(() => read(docs.slice(0, 10).map((d) => d._id))); console.log('D erreur d’un instant', JSON.stringify(h)); expect(h).toMatchObject({ statut: 200, reduites: 0 });
}, 180000);

test('mention « vient d’ailleurs » : seulement quand il faut', async () => {
  const v = await ins('owners', { name: 'V', email: 'v@x.fr' }); const s = await ins('sitters', { name: 'S', email: 's@x.fr' }); const c = await ins('conversations', { ownerId: v, sitterId: s }); const c2 = await ins('conversations', { ownerId: v, sitterId: N() });
  const m = await ins('messages', { conversationId: c, senderRole: 'owner', senderId: v, body: 'ici' }); const a = await ins('messages', { conversationId: c2, senderRole: 'owner', senderId: v, body: 'ailleurs' }); const p = await ins('posts', { ownerId: v, body: 'x' });
  const q = async (d) => { const i = await rep({ reporterId: s, ...d }); const x = (await read([i])).body.items[String(i)]; return [!!x.conversation, x.content.elsewhere]; };
  expect(await q({ targetType: 'message', targetId: m, contextIds: { conversationId: c } })).toEqual([true, false]); expect(await q({ targetType: 'message', targetId: m })).toEqual([true, false]); expect(await q({ targetType: 'message', targetId: a, contextIds: { conversationId: c } })).toEqual([true, true]);
  expect(await q({ targetType: 'message', targetId: a })).toEqual([false, false]); expect(await q({ targetType: 'profile', targetId: v, contextIds: { conversationId: c } })).toEqual([true, false]); expect(await q({ targetType: 'post', targetId: p, contextIds: { conversationId: c } })).toEqual([true, false]);
});

test('base arrêtée pour de vrai : une erreur franche, vite', async () => { // en dernier : la base ne revient pas
  const ids = Array.from({ length: 10 }, () => N()); mongoose.set('bufferTimeoutMS', 300); await mongo.stop(); await new Promise((r) => setTimeout(r, 1500)); const t = Date.now();
  const r = await Promise.race([count(() => read(ids)), new Promise((ok) => setTimeout(() => ok('toujours rien après 60 s'), 60000))]); console.log('D base arrêtée, attente réglée à 0,3 s au lieu de 10', JSON.stringify(r), 'état', mongoose.connection.readyState, Date.now() - t, 'ms'); expect(r.statut).toBe(500); expect(r.requetes).toBeLessThan(10);
}, 90000);
