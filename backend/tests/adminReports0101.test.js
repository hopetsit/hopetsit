// 01/01/2027 (ADA) — lire un signalement dans l'admin. Base en mémoire, documents à la forme des vrais.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

const id = () => new mongoose.Types.ObjectId();
const DEMO = new mongoose.Types.ObjectId('6a87714ae11c90e1e6b6235b');
const SARAH = id(); const SARAH_S = id(); const LEO = id(); const GONE = id();
const CONV = id(); const CONV2 = id(); const MSG = id(); const PHOTO = id(); const POST = id(); const COMMENT = id(); const REVIEW = id();
const R = { tonight: id(), message: id(), photo: id(), postPhoto: id(), post: id(), comment: id(), review: id(), gone: id(), lost: id() };
const url = (x) => `https://res.cloudinary.com/demo/${x}`;
let mongo; let app; let db;
const token = (role) => `Bearer ${jwt.sign({ id: String(id()), role }, process.env.JWT_SECRET)}`;
const get = (p, role = 'admin') => request(app).get(`/admin/reports-0101${p}`).set('Authorization', token(role));
const one = async (k) => (await get(`?ids=${R[k]}`)).body.items[String(R[k])];

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db;
  const at = (min) => new Date(Date.now() - min * 60000);
  // compte de démonstration des stores : sans createdAt, comme le vrai
  await db.collection('owners').insertMany([
    { _id: DEMO, name: 'Camille Durand', email: 'camille+test@x.com', password: 'secret', city: 'Sunnyvale', country: 'FR', status: 'active' },
    { _id: LEO, name: 'Léo Martin', email: 'leo@x.com', status: 'banned', banReason: 'Arnaque', bannedAt: at(99), createdAt: at(9999) },
  ]);
  await db.collection('walkers').insertOne({ _id: SARAH, name: 'sarah bidon', email: 'sarah@x.com', city: 'Paris', createdAt: at(99999), lastSeenAt: at(5000), bio: 'Je promène.', mobile: '0600000000' });
  await db.collection('sitters').insertOne({ _id: SARAH_S, firstName: 'Sarah', email: 'sarah@x.com', createdAt: at(99999),
    presentationVideo655: { url: url('v.mp4'), thumbUrl: url('v.jpg'), durationSec: 12.4, publicId: 'secret/chemin', status: 'visible' } });
  await db.collection('conversations').insertMany([
    { _id: CONV, ownerId: DEMO, walkerId: SARAH, lastMessage: 'x' }, { _id: CONV2, ownerId: LEO, sitterId: SARAH_S, lastMessage: 'x' }]);
  await db.collection('messages').insertMany([
    { _id: id(), conversationId: CONV, senderRole: 'owner', senderId: DEMO, body: "La rencontre gratuite n'aura pas lieu.", type: 'text', createdAt: at(1), metadata: { kind: 'pre_meet_667', status: 'CANCELLED', lat: 1.5 } },
    ...Array.from({ length: 10 }, (_, i) => ({ _id: id(), conversationId: CONV2, senderRole: 'sitter', senderId: SARAH_S, body: `m${i}`, createdAt: at(50 - i) })),
    { _id: MSG, conversationId: CONV2, senderRole: 'owner', senderId: LEO, body: 'Paye-moi ailleurs', createdAt: at(5), attachments: [{ url: url('a.mov'), resourceType: 'video', thumbnailUrl: url('a.jpg'), publicId: 'p' }] },
    { _id: PHOTO, conversationId: CONV2, senderRole: 'owner', senderId: LEO, body: '', createdAt: at(4), attachments: [{ url: url('b.jpg'), resourceType: 'image', publicId: 'p' }] },
  ]);
  await db.collection('posts').insertOne({ _id: POST, ownerId: LEO, body: 'Cherche garde', createdAt: at(60), images: [{ url: url('p.jpg') }],
    comments: [{ _id: COMMENT, userId: SARAH, userRole: 'Walker', body: 'vilain mot', createdAt: at(30) }] });
  await db.collection('reviews').insertOne({ _id: REVIEW, reviewerId: LEO, reviewerModel: 'Owner', revieweeId: SARAH_S, revieweeModel: 'Sitter', rating: 1, comment: 'Nul', createdAt: at(20) });
  const rep = (k, o) => ({ _id: R[k], reporterRole: 'sitter', reporterId: SARAH_S, targetId: id(), reason: 'other', details: '', snapshot: '', status: 'open', resolution: '',
    contextIds: { conversationId: null, postId: null, photoUrl: '' }, createdAt: at(3), ...o });
  await db.collection('reports').insertMany([
    rep('tonight', { reporterRole: 'owner', reporterId: DEMO, targetType: 'profile', targetId: SARAH, reason: 'off_platform', contextIds: { conversationId: CONV, postId: null, photoUrl: '' } }),
    rep('message', { targetType: 'message', targetId: MSG }),
    rep('photo', { targetType: 'photo', targetId: PHOTO, contextIds: { photoUrl: url('b.jpg') } }),
    rep('postPhoto', { targetType: 'photo', contextIds: { photoUrl: url('p.jpg') } }),
    rep('post', { targetType: 'post', targetId: POST }),
    rep('comment', { targetType: 'comment', targetId: COMMENT }),
    rep('review', { targetType: 'review', targetId: REVIEW, status: 'resolved', resolution: 'Profil bloqué : arnaque' }),
    rep('gone', { targetType: 'profile', targetId: GONE }),
    rep('lost', { targetType: 'message' }),
  ]);
  app = express();
  app.use('/admin/reports-0101', require('../src/routes/adminReports0101'));
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });

test('réservé à l’admin', async () => {
  expect((await request(app).get('/admin/reports-0101')).status).toBe(401);
  for (const r of ['sitter', 'owner']) expect((await get('', r)).status).not.toBe(200);
});

test('le signalement du 01/01 : sans texte, instantané vide, une seule carte dans la conversation', async () => {
  const x = await one('tonight');
  expect(x.reporter).toMatchObject({ name: 'Camille', role: 'owner', city: 'Sunnyvale', testWhy: 'address', blocked: false });
  expect(new Date(x.reporter.createdAt).getUTCFullYear()).toBe(2026); // pas de createdAt : date de l'identifiant
  expect(x.target).toMatchObject({ name: 'sarah', role: 'walker', city: 'Paris', testWhy: '', blocked: false, reportsReceived: 2, pastBlocks: 0, pausedId: '' });
  expect(x.content).toMatchObject({ kind: 'profile', body: 'Je promène.', missing: false });
  expect(x.conversation).toMatchObject({ total: 1, people: [{ role: 'owner', name: 'Camille' }, { role: 'walker', name: 'sarah' }] });
  expect(x.conversation.messages).toHaveLength(1);
  expect(x.conversation.messages[0]).toMatchObject({ meet: 'CANCELLED', role: 'owner' });
});

test('message : auteur trouvé, vidéo lisible, personne bloquée, compteurs', async () => {
  const x = await one('message');
  expect(x.target).toMatchObject({ name: 'Léo', role: 'owner', blocked: true, banReason: 'Arnaque', reportsReceived: 5, pastBlocks: 1 });
  expect(x.content).toMatchObject({ body: 'Paye-moi ailleurs', missing: false, files: [{ url: url('a.mov'), type: 'video', thumbUrl: url('a.jpg') }] });
  expect(x.conversation.total).toBe(12);
  expect(x.conversation.messages).toHaveLength(8); // les derniers, dans l'ordre
  expect(x.conversation.messages[7].id).toBe(String(PHOTO));
  const all = (await get(`/conversation/${CONV2}`)).body.conversation;
  expect(all.messages).toHaveLength(12);
  expect(all.messages[0].body).toBe('m0');
});

test('photo du chat, photo d’annonce, annonce, commentaire, avis', async () => {
  expect(await one('photo')).toMatchObject({ target: { name: 'Léo' }, content: { files: [{ url: url('b.jpg') }] } });
  expect(await one('postPhoto')).toMatchObject({ target: { name: 'Léo' }, content: { missing: false } });
  expect(await one('post')).toMatchObject({ target: { name: 'Léo' }, content: { body: 'Cherche garde', files: [{ url: url('p.jpg') }] } });
  expect(await one('comment')).toMatchObject({ target: { name: 'sarah', role: 'walker' }, content: { body: 'vilain mot' } });
  expect(await one('review')).toMatchObject({ target: { name: 'Léo' }, content: { body: 'Nul', rating: 1 } });
});

test('vidéo de présentation de la personne signalée, sans son chemin de stockage', async () => {
  await db.collection('reports').insertOne({ _id: R.lost = id(), reporterRole: 'owner', reporterId: LEO, targetType: 'profile', targetId: SARAH_S, reason: 'fraud', status: 'open', createdAt: new Date() });
  const x = await one('lost'); // et un signalement sans `contextIds`
  expect(x.content.video).toEqual({ url: url('v.mp4'), thumbUrl: url('v.jpg'), durationSec: 12, hidden: false });
  expect(x.conversation).toBeNull();
  expect(JSON.stringify(x)).not.toMatch(/secret|0600000000/);
  await db.collection('reports').deleteOne({ _id: R.lost });
});

test('messages en pause : la clé de la pause sort, pour « Rendre la parole »', async () => {
  await db.collection(require('../src/models/ChatPause1912').collection.name).insertOne({ senderId: LEO, profileIds: [String(LEO)], conversationId: CONV2, state: 'pause' });
  expect((await one('post')).target.pausedId).toBe(String(LEO));
});

test('pourquoi un compte est marqué « test », sans jamais rendre son adresse', async () => {
  const robots = require('../src/utils/robot1912');
  const spammer = id(); const staff = id(); const phone = id(); const both = id();
  await db.collection('owners').insertMany([
    { _id: spammer, name: 'Spam Fictif', email: 'escroc+test@gmail.com' },
    { _id: staff, name: 'Equipe', email: 'quelquun@x.com', isStaff: true },
    { _id: both, name: 'Equipe Deux', email: 'autre+test@x.com', isStaff: true },
    { _id: phone, name: 'Robot', email: 'robot@gmail.com', location: { type: 'Point', coordinates: [-122.0840607, 37.4220009] } },
  ]);
  await robots.refresh();
  const why = {};
  for (const [k, who] of Object.entries({ spammer, staff, both, phone })) {
    const rid = id();
    await db.collection('reports').insertOne({ _id: rid, reporterRole: 'walker', reporterId: SARAH, targetType: 'profile', targetId: who, reason: 'spam', status: 'open', createdAt: new Date() });
    const res = await get(`?ids=${rid}`);
    why[k] = res.body.items[String(rid)].target.testWhy;
    expect(res.text).not.toMatch(/@|escroc|quelquun|email/);
    await db.collection('reports').deleteOne({ _id: rid });
  }
  expect(why).toEqual({ spammer: 'address', staff: 'staff', both: 'staff', phone: 'robot' });
});

describe('une fausse preuve ne se mélange jamais au vrai contenu (D1 de ZOE)', () => {
  const evil = 'https://evil.example/h.png';
  const report = async (o) => { const _id = id(); await db.collection('reports').insertOne({ _id, reporterRole: 'sitter', reporterId: SARAH_S, reason: 'fraud', details: '', snapshot: '', status: 'open', createdAt: new Date(), ...o, contextIds: { conversationId: null, postId: null, photoUrl: '', ...o.contextIds } });
    try { return (await get(`?ids=${_id}`)).body.items[String(_id)]; } finally { await db.collection('reports').deleteOne({ _id }); } };

  test('photo ou annonce vraie + fichier de l’attaquant : le vrai d’un côté, le fichier dans « claimed »', async () => {
    for (const o of [{ targetType: 'photo', targetId: PHOTO, contextIds: { photoUrl: evil } }, { targetType: 'photo', targetId: id(), contextIds: { postId: POST, photoUrl: evil } },
      { targetType: 'post', targetId: POST, contextIds: { photoUrl: evil } }, { targetType: 'message', targetId: MSG, contextIds: { photoUrl: evil } }, { targetType: 'profile', targetId: LEO, contextIds: { photoUrl: evil } }]) {
      const x = await report(o);
      expect(x.target.name).toBe('Léo');
      expect(x.content.verified).toBe(true);
      expect(JSON.stringify(x.content.files)).not.toContain('evil');
      expect(x.content.claimed.files).toEqual([{ url: evil, type: 'image', thumbUrl: '', duration: null }]);
    }
    const t = await report({ targetType: 'photo', targetId: id(), contextIds: { photoUrl: evil } }); // rien en base : personne n'est accusé
    expect(t).toMatchObject({ target: null, content: { verified: false, missing: true, files: [], claimed: { files: [{ url: evil }] } } });
    for (const bad of ['javascript:alert(1)', 'http://x.y/z.png', 'data:image/png;base64,AAAA']) expect((await report({ targetType: 'post', targetId: POST, contextIds: { photoUrl: bad } })).content.claimed).toMatchObject({ files: [], badUrl: true });
  });
  test('la vraie photo est reconnue dans une autre taille, et c’est NOTRE exemplaire qui est montré', async () => {
    const mine = 'https://res.cloudinary.com/demo/image/upload/v17/pets/rex.jpg';
    const pet = id(); await db.collection('pets').insertOne({ _id: pet, ownerId: LEO, petName: 'Rex', photos: [{ url: mine }], createdAt: new Date() });
    const x = await report({ targetType: 'photo', targetId: id(), contextIds: { photoUrl: 'https://res.cloudinary.com/demo/image/upload/w_400,l_text:Arial_80:ARNAQUE/v17/pets/rex.jpg' } });
    expect(x).toMatchObject({ target: { name: 'Léo' }, content: { verified: true, what: 'photo', claimed: null } });
    expect(x.content.files.map((f) => f.url)).toEqual([mine]);
    const other = await report({ targetType: 'photo', targetId: id(), contextIds: { photoUrl: 'https://res.cloudinary.com/autre/image/upload/v17/pets/rex.jpg' } }); // autre compte de stockage
    expect(other).toMatchObject({ target: null, content: { verified: false } });
    await db.collection('pets').deleteOne({ _id: pet });
  });
  test('copie de texte : montrée seulement si elle diffère ou si l’original a disparu, avec la raison', async () => {
    expect((await report({ targetType: 'message', targetId: MSG, snapshot: ' Paye-moi   ailleurs ' })).content.claimed).toBeNull();
    expect((await report({ targetType: 'message', targetId: MSG, snapshot: 'Je vais te tuer' })).content).toMatchObject({ body: 'Paye-moi ailleurs', claimed: { text: 'Je vais te tuer', textWhy: 'differs' } });
    expect((await report({ targetType: 'message', targetId: id(), snapshot: 'vieux texte' })).content).toMatchObject({ missing: true, claimed: { text: 'vieux texte', textWhy: 'missing' } });
    for (const n of ['Léo Martin', 'Léo M.', 'léo']) expect((await report({ targetType: 'profile', targetId: LEO, snapshot: n })).content.claimed).toBeNull(); // l'app envoie le nom
  });
  test('conversation : seulement si les deux personnes y sont, par n’importe lequel de leurs profils', async () => {
    const C = (o) => report({ targetType: 'profile', targetId: LEO, ...o });
    expect(await C({ contextIds: { conversationId: CONV2 } })).toMatchObject({ conversationState: 'ok', conversation: { total: 12 } });
    expect(await C({ reporterRole: 'walker', reporterId: SARAH, contextIds: { conversationId: CONV2 } })).toMatchObject({ conversationState: 'ok' }); // même personne, autre profil
    expect(await C({ contextIds: { conversationId: CONV } })).toMatchObject({ conversationState: 'unrelated', conversation: null }); // Léo n'y est pas
    expect(await C({ reporterRole: 'owner', reporterId: DEMO, contextIds: { conversationId: CONV2 } })).toMatchObject({ conversationState: 'unrelated', conversation: null }); // celui qui signale n'y est pas
    expect(await C({ contextIds: { conversationId: id() } })).toMatchObject({ conversationState: 'gone', conversation: null });
    expect(await C({})).toMatchObject({ conversationState: '', conversation: null });
  });
});

test('deux profils sous le même identifiant : rôle de la conversation, les deux dits, texte du bon profil', async () => {
  const same = id(); const conv = id(); const rid = id(); const rid2 = id();
  await db.collection('owners').insertOne({ _id: same, name: 'Denise', email: 'd@x.com', bio: 'texte propriétaire' });
  await db.collection('sitters').insertOne({ _id: same, name: 'Denise', email: 'd@x.com', bio: 'texte gardien' });
  await db.collection('conversations').insertOne({ _id: conv, ownerId: same, sitterId: SARAH_S });
  await db.collection('reports').insertMany([{ _id: rid, contextIds: { conversationId: conv } }, { _id: rid2 }].map((x) => ({ reporterRole: 'sitter', reporterId: SARAH_S, targetType: 'profile', targetId: same, reason: 'spam', status: 'open', createdAt: new Date(), ...x })));
  for (let i = 0; i < 20; i += 1) {
    const { items } = (await get(`?ids=${rid},${rid2}`)).body;
    for (const r of [rid, rid2]) expect(items[String(r)]).toMatchObject({ target: { role: 'owner', roles: ['owner', 'sitter'] }, content: { body: 'texte propriétaire' } });
  }
  await db.collection('reports').deleteMany({ _id: { $in: [rid, rid2] } });
});

test('lectures groupées : mêmes profils que personProfiles, et un nombre de requêtes qui ne grandit pas', async () => {
  const { personProfiles } = require('../src/utils/userBlock590');
  const { peopleIds, loadPeople } = require('../src/routes/adminReports0101')._test;
  const e = { real: 'vrai@x.com', old: 'ancien@x.com' };
  const P = { a: id(), b: id(), c: id(), d: id(), f: id(), g: id() };
  await db.collection('owners').insertMany([{ _id: P.a, email: e.real, verified: true, oldId: String(P.a) }, { _id: P.d, email: e.old }]);
  await db.collection('sitters').insertMany([{ _id: P.b, email: e.real, verified: false, oldId: String(P.a) }, { _id: P.f, email: e.old, verified: false }]);
  await db.collection('walkers').insertMany([{ _id: P.c, email: e.real, verified: false, oldId: 'seul' }, { _id: P.g }]); // c : créé à part, jamais confirmé
  const groups = await peopleIds(await loadPeople(Object.values(P).concat([DEMO, SARAH, SARAH_S, LEO]).map(String)));
  for (const [role, i] of [['owner', P.a], ['sitter', P.b], ['walker', P.c], ['owner', P.d], ['sitter', P.f], ['walker', P.g], ['owner', DEMO], ['walker', SARAH], ['sitter', SARAH_S], ['owner', LEO]]) {
    expect([...groups.get(String(i))].sort()).toEqual([...new Set((await personProfiles(role, i)).map((x) => x.id))].sort());
  }
  const ids = []; const docs = [];
  for (let i = 0; i < 50; i += 1) { const _id = id(); const o = id(); const c = id(); ids.push(String(_id)); docs.push([_id, o, c]); }
  await db.collection('owners').insertMany(docs.map(([, o], i) => ({ _id: o, name: `O${i}`, email: `vol${i}@x.com` })));
  await db.collection('conversations').insertMany(docs.map(([, o, c]) => ({ _id: c, ownerId: o, sitterId: SARAH_S })));
  await db.collection('messages').insertMany(docs.map(([, o, c]) => ({ conversationId: c, senderRole: 'owner', senderId: o, body: 'x', createdAt: new Date() })));
  await db.collection('reports').insertMany(docs.map(([_id, o, c]) => ({ _id, reporterRole: 'sitter', reporterId: SARAH_S, targetType: 'profile', targetId: o, reason: 'spam', status: 'open', contextIds: { conversationId: c }, createdAt: new Date() })));
  const count = {};
  for (const k of [1, 10, 50]) { let n = 0; mongoose.set('debug', () => { n += 1; }); const r = await get(`?ids=${ids.slice(0, k).join(',')}`); mongoose.set('debug', false); expect(Object.values(r.body.items).every((x) => x.conversation.total === 1)).toBe(true); count[k] = n; }
  console.log('REQUÊTES', JSON.stringify(count));
  for (const k of [1, 10, 50]) expect(count[k]).toBeLessThanOrEqual(25);
  await db.collection('reports').deleteMany({ reason: 'spam' });
});

describe('un signalement piégé ne fait jamais tomber les autres (R1 de ZOE)', () => {
  const put = async (o = {}) => { const _id = id(); await db.collection('reports').insertOne({ _id, reporterRole: 'sitter', reporterId: SARAH_S, targetType: 'message', targetId: MSG, reason: 'harassment', details: '', snapshot: '', status: 'open', createdAt: new Date(), contextIds: {}, ...o }); return String(_id); };
  afterEach(async () => { jest.restoreAllMocks(); await db.collection('reports').deleteMany({ reason: 'harassment' }); });
  const items = async (ids) => { const r = await get(`?ids=${ids.join(',')}`); expect(r.status).toBe(200); expect(Object.keys(r.body.items).sort()).toEqual([...ids].sort()); return r.body.items; };

  test('adresses hostiles et champs qui ne sont pas des chaînes : tout se lit, rien ne sort comme fichier', async () => {
    const big = `https://res.cloudinary.com/a/image/upload/v1/${'a'.repeat(100000)}.jpg`;
    const bad = ['https://res.cloudinary.com/a/image/upload/v1/x\u0000y.jpg', big, { $gt: '' }, ['https://x.y/z.png'], 42, true, 'https://x.y/a b.png', '\nhttps://x.y/a.png'];
    for (const photoUrl of bad) {
      for (const targetType of ['photo', 'message', 'post', 'profile']) {
        const good = await put(); const trap = await put({ targetType, targetId: targetType === 'post' ? POST : MSG, contextIds: { photoUrl } });
        const x = await items([good, trap]);
        expect(x[good]).toMatchObject({ target: { name: 'Léo' }, content: { body: 'Paye-moi ailleurs' } });
        expect(x[trap].failed).toBeUndefined();
        expect(x[trap].content.claimed).toMatchObject({ files: [], badUrl: true });
        expect((await get(`?ids=${good}`)).body.items[good].target.name).toBe('Léo'); // le piège n'est pas demandé, seulement parmi les 2 000 derniers
        await db.collection('reports').deleteMany({ reason: 'harassment' });
      }
    }
  });
  test('identifiants, copie et pièces jointes de forme inattendue', async () => {
    const good = await put(); const weird = [];
    for (const v of [{ $ne: null }, ['x'], 42, 'a\u0000b', null]) weird.push(await put({ targetId: v }), await put({ targetType: 'post', targetId: v }), await put({ snapshot: v, details: v }), await put({ contextIds: { conversationId: v, postId: v } }), await put({ targetType: 'photo', contextIds: { postId: v } }), await put({ reporterId: v }), await put({ contextIds: v }));
    const x = await items([good, ...weird]);
    expect(x[good].target.name).toBe('Léo');
  });
  test('panne sur UNE carte au milieu de 10 : les 9 autres sortent, celle-là en carte réduite, une ligne au journal', async () => {
    const ids = []; for (let i = 0; i < 10; i += 1) ids.push(await put());
    const Message = require('../src/models/Message'); const Report = require('../src/models/Report');
    const warn = jest.spyOn(require('../src/utils/logger'), 'warn').mockImplementation(() => {});
    // La carte n° 5 contient une valeur que la base ne sait pas rendre : toute lecture groupée qui la demande échoue.
    const find = Report.find.bind(Report);
    jest.spyOn(Report, 'find').mockImplementation((q) => { if (q && q._id && q._id.$in.map(String).includes(ids[5])) return { lean: async () => { throw new Error('valeur illisible'); } }; return find(q); });
    const x = await items(ids);
    expect(x[ids[5]]).toEqual({ failed: true, reporter: null, target: null, content: null, conversation: null, conversationState: '' });
    ids.filter((_, i) => i !== 5).forEach((i) => expect(x[i].target.name).toBe('Léo'));
    expect(warn.mock.calls.filter((c) => String(c[0]).includes(ids[5]))).toHaveLength(1);
    // Même chose quand c'est la recherche du contenu qui échoue pour un seul signalement.
    jest.restoreAllMocks(); const other = id(); const trap = await put({ targetId: other }); const mfind = Message.find.bind(Message);
    jest.spyOn(Message, 'find').mockImplementation((q) => { if (JSON.stringify(q).includes(String(other))) return { lean: async () => { throw new Error('motif refusé'); } }; return mfind(q); });
    const y = await items([...ids, trap]); ids.forEach((i) => expect(y[i].target.name).toBe('Léo')); expect(y[trap].content.missing).toBe(true);
  });
  test('base injoignable : une erreur franche, pas 2 000 nouveaux essais', async () => {
    const one = await put(); let n = 0; const Report = require('../src/models/Report');
    jest.spyOn(Report, 'find').mockImplementation(() => { n += 1; const p = Promise.reject(Object.assign(new Error('down'), { name: 'MongoNetworkError' })); p.catch(() => {}); const q = { select: () => q, sort: () => q, limit: () => q, lean: () => p }; return q; });
    expect((await get(`?ids=${one},${id()},${id()}`)).status).toBe(500); expect(n).toBeLessThanOrEqual(2);
  });
  test('message venu d’une autre conversation que celle montrée : la route le dit', async () => {
    const c3 = id(); await db.collection('conversations').insertOne({ _id: c3, ownerId: LEO, walkerId: SARAH });
    const [a, b] = [await put({ contextIds: { conversationId: c3 } }), await put({ contextIds: { conversationId: CONV2 } })];
    const x = await items([a, b]); expect([x[a].content.elsewhere, x[a].conversation.id, x[b].content.elsewhere]).toEqual([true, String(c3), false]);
    await db.collection('conversations').deleteOne({ _id: c3 });
  });
});

test('page : seule une adresse https propre devient un lien ou un fichier (R2 de ZOE)', () => {
  const html = fs.readFileSync(path.join(__dirname, '../../admin_dashboard.html'), 'utf8');
  const src = html.slice(html.indexOf('function vid0101Src(url)'), html.indexOf('function vid0101Fail(source)'));
  const fn = require('vm').runInNewContext(`${src}; ({ file0101Ext, img0101, audio0101, vid0101 })`, { URL, escapeHtml: (z) => String(z).replace(/"/g, '&quot;').replace(/</g, '&lt;'), a11D: (z) => String(z) });
  const ok = 'https://res.cloudinary.com/demo/video/upload/v1/a.mp4';
  for (const u of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,x', 'vbscript:x', '//evil.example/a', 'http://evil.example/a', ' https://x.y/a', '\nhttps://x.y/a', '\tjavascript:alert(1)', 'https://x.y/a\njavascript:alert(1)', '', null, undefined, 42, { a: 1 }]) {
    expect([u, fn.file0101Ext(u)]).toEqual([u, '']);
    for (const k of ['img0101', 'audio0101', 'vid0101']) expect([u, k, fn[k](u)]).toEqual([u, k, '<div class="gone0101"><span>Fichier indisponible pour le moment.</span></div>']);
    expect((fn.vid0101(ok, u).match(/(?:src|href|poster)="[^"]*"/g) || []).every((x) => x.includes('="https://res.cloudinary.com/'))).toBe(true); // image d'attente hostile
  }
  expect(fn.file0101Ext('https://evil.example/a.png')).toContain('href="https://evil.example/a.png"');
  expect(fn.img0101('https://res.cloudinary.com/demo/image/upload/v1/a.jpg')).toContain('<img src="https://res.cloudinary.com/');
});

test('compte supprimé, contenu disparu, identifiants invalides : pas de panne', async () => {
  const g = await one('gone');
  expect(g).toMatchObject({ target: null, content: { missing: true }, conversation: null });
  expect((await get('?ids=abc,,')).body).toEqual({ items: {} });
  expect((await get('/conversation/abc')).status).toBe(400);
  expect((await get(`/conversation/${id()}`)).status).toBe(404);
});

test('aucune écriture : les signalements et les comptes ressortent inchangés', async () => {
  const snap = async () => JSON.stringify(await Promise.all(['reports', 'owners', 'sitters', 'walkers', 'messages'].map((c) => db.collection(c).find({}).toArray())));
  const before = await snap();
  await get(`?ids=${Object.values(R).join(',')}`);
  expect(await snap()).toBe(before);
  const src = fs.readFileSync(path.join(__dirname, '../src/routes/adminReports0101.js'), 'utf8');
  expect(src).not.toMatch(/updateOne|updateMany|findOneAndUpdate|findByIdAndUpdate|deleteOne|deleteMany|\.save\(|\.create\(|insertMany/);
});

test('application entière : la page a le droit de lire les vidéos du stockage, et rien de plus large ; route fermée', async () => {
  const full = require('../src/app');
  const page = await request(full).get('/admin');
  expect(page.status).toBe(200);
  const csp = page.headers['content-security-policy'];
  expect(csp.match(/media-src[^;]*/)[0]).toBe("media-src 'self' https://res.cloudinary.com");
  expect(csp).toContain("default-src 'self'");
  expect((await request(full).get('/api/v1/admin/reports-0101')).status).toBe(401);
  const ok = await request(full).get(`/api/v1/admin/reports-0101?ids=${R.tonight}`).set('Authorization', token('admin'));
  expect(ok.body.items[String(R.tonight)].target.name).toBe('sarah');
}, 60000);
