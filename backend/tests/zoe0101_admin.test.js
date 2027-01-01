// ZOE 01/01/2027 — contrôle indépendant du lot « admin : lire, bloquer, vidéos ». Application ENTIÈRE (app.js), base en mémoire.
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(async () => 'ok'), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
const mongoose = require('mongoose'); const request = require('supertest'); const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');
const N = (x) => new mongoose.Types.ObjectId(x); const at = (m) => new Date(Date.now() - m * 60000);
let mongo; let app; let db; const ADMIN = N();
const tok = (id, role) => `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}`;
let ipN = 0; const ip = () => { ipN += 1; return `10.9.${Math.floor(ipN / 250)}.${ipN % 250}`; }; // POST /reports est limité par adresse : une adresse par envoi
const A = (r) => r.set('Authorization', tok(ADMIN, 'admin'));
const ins = async (c, d) => (await db.collection(c).insertOne({ status: 'active', createdAt: at(99999), ...d })).insertedId;
const rep = (d) => ins('reports', { reporterRole: 'sitter', reporterId: N(), reason: 'other', details: '', snapshot: '', resolution: '', status: 'open', contextIds: { conversationId: null, postId: null, photoUrl: '' }, ...d, status: 'open' });
const card = async (id) => (await A(request(app).get(`/admin/reports-0101?ids=${id}`))).body.items[String(id)];
const st = async (c, id) => (await db.collection(c).findOne({ _id: id })).status;
const settle = (ms = 700) => new Promise((r) => setTimeout(r, ms));
beforeAll(async () => { mongo = await MongoMemoryServer.create(); await mongoose.connect(mongo.getUri()); db = mongoose.connection.db; app = require('../src/app'); }, 120000);
afterAll(async () => { await mongoose.disconnect(); await mongo.stop(); });
beforeEach(async () => { for (const c of ['owners', 'sitters', 'walkers', 'reports', 'messages', 'conversations', 'posts', 'bookings', 'adminauditlogs']) await db.collection(c).deleteMany({}); });

describe('E. lecture', () => {
  test('sans connexion 401 ; les 3 rôles 403 ; sur les deux adresses', async () => {
    const o = await ins('owners', { email: 'o@x.fr' }); const s = await ins('sitters', { email: 's@x.fr' }); const w = await ins('walkers', { email: 'w@x.fr' });
    for (const p of ['/admin/reports-0101', `/admin/reports-0101/conversation/${N()}`, '/api/v1/admin/reports-0101']) {
      expect((await request(app).get(p)).status).toBe(401);
      for (const [i, r] of [[o, 'owner'], [s, 'sitter'], [w, 'walker']]) expect([p, r, (await request(app).get(p).set('Authorization', tok(i, r))).status]).toEqual([p, r, 403]);
    }
  });
  test('aucun champ de trop, et plus aucune adresse e-mail (décision de BOB)', async () => {
    const secret = { password: 'SECRET1', fcmTokens: ['SECRET2'], mobile: 'SECRET3', address: 'SECRET4', ibanEncrypted: 'SECRET5', iban: 'SECRET5b', diditSessionId: 'SECRET6', resetPasswordToken: 'SECRET7', location: { type: 'Point', coordinates: [2.123456, 48.654321], city: 'Paris', address: 'SECRET8' }, identityVerification: { doc: 'SECRET9' }, oldId: 'SECRET10' };
    const s = await ins('sitters', { ...secret, name: 'Bob', email: 'bob@x.fr' }); const o = await ins('owners', { ...secret, name: 'Ana', email: 'ana@x.fr' });
    const c = await ins('conversations', { ownerId: o, sitterId: s }); await ins('messages', { conversationId: c, senderRole: 'owner', senderId: o, body: 'x', metadata: { kind: 'pre_meet_667', status: 'ACCEPTED', address: 'SECRET11', lat: 48.654321 }, attachments: [{ url: 'https://res.cloudinary.com/a.jpg', publicId: 'SECRET12' }] });
    const txt = JSON.stringify(await card(await rep({ targetType: 'profile', targetId: s, reporterRole: 'owner', reporterId: o, contextIds: { conversationId: c } })));
    expect(txt.match(/SECRET\d+b?|48\.654321|2\.123456/g)).toBeNull(); expect(txt).not.toMatch(/@x\.fr/);
  });
  test('paramètres hostiles : jamais 500, jamais tout', async () => {
    await rep({ targetType: 'profile', targetId: N() }); const out = {};
    for (const q of ['?ids[$ne]=x', '?ids[]=a&ids[]=b', '?ids=abc', `?ids=${Array(5000).fill(String(N())).join(',').slice(0, 12000)}`, '?ids=%00']) { const r = await A(request(app).get('/admin/reports-0101' + q)); out[q.slice(0, 14)] = [r.status, Object.keys((r.body || {}).items || {}).length]; }
    for (const q of ['?status[$ne]=x', '?limit=999999', '?page=-3', '?limit=abc', '?targetType[$ne]=x']) { const r = await A(request(app).get('/admin/reports' + q)); out['liste' + q] = r.status; }
    console.log('E hostile', JSON.stringify(out));
    for (const k of Object.keys(out).filter((x) => x.startsWith('?'))) expect(out[k][0]).toBe(200);
  });
  test('texte qui ne se déchiffre pas, conversation supprimée, forme du vrai de ce soir', async () => {
    const s = await ins('sitters', { name: 'gcm:abc:def:ghi', email: 'gcm:YQ==:YQ==:YQ==', bio: 'gcm:zz' }); const o = await ins('owners', { name: 'Ana', email: 'a@x.fr' });
    const c = await ins('conversations', { ownerId: o, sitterId: s }); await ins('messages', { conversationId: c, senderRole: 'owner', senderId: o, body: 'gcm:abc:def:ghi', type: 'text', metadata: { kind: 'pre_meet_667', status: 'CANCELLED' } });
    const a = await card(await rep({ targetType: 'profile', targetId: s, reporterRole: 'owner', reporterId: o, contextIds: { conversationId: c } })); expect(a.conversation.messages[0].meet).toBe('CANCELLED'); expect(a.target).not.toBeNull();
    expect((await card(await rep({ targetType: 'profile', targetId: s, contextIds: { conversationId: N() } }))).conversation).toBeNull();
  });
  test('200 signalements : requêtes et durée', async () => {
    const ids = []; for (let i = 0; i < 200; i += 1) { const s = await ins('sitters', { name: `S${i}`, email: `s${i}@x.fr` }); const o = await ins('owners', { name: `O${i}`, email: `o${i}@x.fr` }); const c = await ins('conversations', { ownerId: o, sitterId: s }); await db.collection('messages').insertMany(Array.from({ length: 12 }, (_, k) => ({ conversationId: c, senderRole: 'owner', senderId: o, body: 'm' + k, createdAt: at(k) }))); ids.push(await rep({ targetType: 'profile', targetId: s, reporterRole: 'owner', reporterId: o, contextIds: { conversationId: c } })); }
    let n = 0; mongoose.set('debug', () => { n += 1; }); const t = Date.now(); const r = await A(request(app).get(`/admin/reports-0101?ids=${ids.slice(0, 50).join(',')}`)); const ms = Date.now() - t; mongoose.set('debug', false);
    console.log('E volume : 50 cartes =', n, 'requêtes,', ms, 'ms ; octets', JSON.stringify(r.body).length); expect(Object.keys(r.body.items)).toHaveLength(50);
    // même chose avec 90 ms par aller-retour (base à Paris, serveur en Virginie : utils/identityGroup.js) : relais TCP local
    const net = require('net'); const u = new URL(mongo.getUri()); const lag = (src, dst) => src.on('data', (d) => setTimeout(() => dst.writable && dst.write(d), 45)); const px = net.createServer((a) => { const b = net.connect(u.port, u.hostname); lag(a, b); lag(b, a); a.on('close', () => b.destroy()); b.on('close', () => a.destroy()); a.on('error', () => {}); b.on('error', () => {}); });
    await new Promise((ok) => px.listen(0, '127.0.0.1', ok)); await mongoose.disconnect(); await mongoose.connect(`mongodb://127.0.0.1:${px.address().port}/?directConnection=true`); const lent = {};
    for (const k of [1, 5, 20, 50]) { const t2 = Date.now(); const q = await A(request(app).get(`/admin/reports-0101?ids=${ids.slice(0, k).join(',')}`)); lent[k] = `${Object.keys(q.body.items || {}).length} cartes ${Date.now() - t2} ms`; }
    console.log('E lenteur à 90 ms', JSON.stringify(lent)); await mongoose.disconnect(); px.close(); await mongoose.connect(mongo.getUri()); db = mongoose.connection.db; expect(parseInt(lent[20].split('cartes ')[1], 10)).toBeLessThan(8000);
  }, 180000);
});

describe('A/B. ce que montre la carte', () => {
  test('ROUGE — photo inventée par celui qui signale, collée au message d’une autre personne', async () => {
    const v = await ins('owners', { name: 'Victoire', email: 'v@x.fr' }); const s = await ins('sitters', { name: 'Syl', email: 's@x.fr' });
    const m = await ins('messages', { conversationId: N(), senderRole: 'owner', senderId: v, body: 'Bonjour', attachments: [] });
    const r = await request(app).post('/reports').set('X-Forwarded-For', ip()).set('Authorization', tok(s, 'sitter')).send({ targetType: 'photo', targetId: String(m), photoUrl: 'https://evil.example/horrible.png', reason: 'inappropriate' });
    expect(r.status).toBe(201); const x = await card(r.body.report._id); console.log('CADRAGE', x.target.name, JSON.stringify(x.content));
    // attendu : soit la photo n'est pas donnée comme celle de Victoire, soit la réponse dit qu'elle n'est pas vérifiée
    expect(x.target && x.content.files.some((f) => f.url.includes('evil.example')) && !Object.keys(x.content).some((k) => /verif|prouv|unproven|claimed|fourni/i.test(k))).toBeFalsy();
  });
  test('ROUGE — annonce d’une autre personne désignée par postId, photo inventée', async () => {
    const v = await ins('owners', { name: 'Victoire', email: 'v@x.fr' }); const s = await ins('sitters', { name: 'Syl', email: 's@x.fr' }); const p = await ins('posts', { ownerId: v, body: 'Cherche garde', images: [] });
    const r = await request(app).post('/reports').set('X-Forwarded-For', ip()).set('Authorization', tok(s, 'sitter')).send({ targetType: 'photo', postId: String(p), photoUrl: 'https://evil.example/h.png', reason: 'inappropriate' });
    const x = await card(r.body.report._id); expect(x.target && x.content.files.some((f) => f.url.includes('evil.example')) && !Object.keys(x.content).some((k) => /verif|prouv|unproven|claimed|fourni/i.test(k))).toBeFalsy();
  });
  test('ROUGE — même identifiant chez les propriétaires et les gardiens : la carte prend le rôle de la conversation', async () => {
    const id = N(); await ins('owners', { _id: id, name: 'Denise', email: 'd@x.fr' }); await ins('sitters', { _id: id, name: 'Denise', email: 'd@x.fr' }); const o = await ins('owners', { name: 'Ana', email: 'a@x.fr' });
    const g = await ins('sitters', { name: 'Gus', email: 'g@x.fr' });
    const c = await ins('conversations', { ownerId: o, sitterId: id }); const c2 = await ins('conversations', { ownerId: id, sitterId: g }); const seen = { sitter: {}, owner: {} };
    const r1 = await rep({ targetType: 'profile', targetId: id, reporterRole: 'owner', reporterId: o, contextIds: { conversationId: c } }); const r2 = await rep({ targetType: 'profile', targetId: id, reporterRole: 'sitter', reporterId: g, contextIds: { conversationId: c2 } });
    for (let i = 0; i < 20; i += 1) { const a = (await card(r1)).target.role; const b = (await card(r2)).target.role; seen.sitter[a] = (seen.sitter[a] || 0) + 1; seen.owner[b] = (seen.owner[b] || 0) + 1; }
    console.log('DOUBLE rôle attendu → montré, 20 lectures', JSON.stringify(seen)); expect(seen).toEqual({ sitter: { sitter: 20 }, owner: { owner: 20 } });
  });
  test('mesure — compte en +test signalé : marque « test » alors que ce n’est qu’un inconnu', async () => {
    const s = await ins('owners', { name: 'Spam', email: 'prenom+test@gmail.com' }); const x = await card(await rep({ targetType: 'profile', targetId: s })); console.log('+test', JSON.stringify({ test: x.target.test, autres: Object.keys(x.target).filter((k) => /test|staff|why/i.test(k)) })); expect(x.target.test).toBe(true);
  });
});

describe('B. la phrase de la fenêtre, avec la vraie route de blocage', () => {
  const block = (id, role, verb = 'block') => A(request(app).post(`/admin/users/${id}/${verb}`)).send({ role, reason: 'arnaque claire' });
  test('profils fermés, annonces masquées, personnes prévenues, exception payée ; puis déblocage', async () => {
    const e = { email: 'mauvais@x.fr', name: 'Max' }; const o = await ins('owners', e); const s = await ins('sitters', e); const w = await ins('walkers', e); const other = await ins('owners', { name: 'Lea', email: 'lea@x.fr' });
    const g = async (k) => ins('sitters', { name: k, email: `${k}@x.fr` }); const g1 = await g('recent'); const g2 = await g('vieux'); const g3 = await g('paye');
    const conv = async (x, m) => { const c = await ins('conversations', { ownerId: o, sitterId: x }); await ins('messages', { conversationId: c, senderRole: 'owner', senderId: o, body: 'Salut', type: 'text', createdAt: at(m) }); return c; };
    const c1 = await conv(g1, 60); const c2 = await conv(g2, 60 * 24 * 31); const c3 = await conv(g3, 60); const bk = await ins('bookings', { ownerId: o, sitterId: g3, paymentStatus: 'paid' }); await db.collection('bookings').updateOne({ _id: bk }, { $set: { status: 'agreed' } });
    const p1 = await ins('posts', { ownerId: o, body: 'a', hidden: false }); const p2 = await ins('posts', { ownerId: o, body: 'b', hidden: false, reservedBy: { bookingId: bk } });
    expect((await block(o, 'owner')).status).toBe(200); await settle(1500);
    expect([await st('owners', o), await st('sitters', s), await st('walkers', w), await st('owners', other)]).toEqual(['banned', 'banned', 'banned', 'active']);
    const hid = async (p) => !!(await db.collection('posts').findOne({ _id: p })).hidden; const told = async (c) => db.collection('messages').countDocuments({ conversationId: c, 'metadata.notice3012': true });
    const res = { annonce: await hid(p1), annoncePayee: await hid(p2), recent: await told(c1), vieux: await told(c2), paye: await told(c3) }; console.log('B phrase', JSON.stringify(res));
    expect(res).toEqual({ annonce: true, annoncePayee: false, recent: 1, vieux: 0, paye: 0 });
    expect((await block(o, 'owner', 'unblock')).status).toBe(200); await settle();
    console.log('B déblocage', JSON.stringify({ o: await st('owners', o), s: await st('sitters', s), w: await st('walkers', w), annonce: await hid(p1), avisEncoreLa: await told(c1) }));
  });
  test('même identifiant, deux adresses différentes : qui est fermé ?', async () => {
    const id = N(); await ins('owners', { _id: id, name: 'Anna', email: 'anna@x.fr' }); await ins('sitters', { _id: id, name: 'Zoran', email: 'zoran@x.fr' }); await block(id, 'sitter'); console.log('B deux adresses : propriétaire', await st('owners', id), 'gardien', await st('sitters', id));
  });
});

test('« Rendre la parole » : la clé donnée par la carte ouvre bien la pause', async () => {
  const s = await ins('sitters', { name: 'P', email: 'p@x.fr' }); await db.collection('chatpause1912').deleteMany({}); const Pa = require('../src/models/ChatPause1912'); await Pa.create({ senderId: s, profileIds: [String(s)], conversationId: N() });
  const x = await card(await rep({ targetType: 'profile', targetId: s })); expect(x.target.pausedId).toBe(String(s)); expect((await A(request(app).post(`/admin/chat-pause-1912/${x.target.pausedId}/release`)).send({ reason: 'ok ok' })).status).toBe(200); expect((await Pa.findOne({ senderId: s }).lean()).state).toBe('libre');
});

describe('F. rayon', () => {
  const C = { lat: 49.4253, lng: 1.1185 }; const north = (km) => ({ lat: C.lat + km / 111.195, lng: C.lng });
  const gets = async (id, km) => (await require('../src/services/requestAlert612').selectRecipients({ center: north(km), city: 'V', services: ['house_sitting'], selfIds: new Set() })).recipients.some((r) => r.id === String(id));
  const set = (role, id, km) => A(request(app).post(`/admin/alert-radius-0101/${role}/${id}`)).send({ km });
  const sit = (o) => ins('sitters', { name: 'S', email: 'so@x.fr', coverageRadiusKm: 20, location: { type: 'Point', coordinates: [C.lng, C.lat] }, ...o });
  test('droits, bornes, inconnu', async () => {
    const s = await sit(); const w = await ins('walkers', { email: 'w@x.fr' }); expect((await request(app).post(`/admin/alert-radius-0101/sitter/${s}`).send({ km: 9 })).status).toBe(401);
    for (const [i, r] of [[s, 'sitter'], [w, 'walker']]) expect((await request(app).post(`/admin/alert-radius-0101/sitter/${s}`).set('Authorization', tok(i, r)).send({ km: 9 })).status).toBe(403);
    expect((await set('owner', s, 9)).status).toBe(400); expect((await set('sitter', N(), 9)).status).toBe(404); for (const k of [0, -1, 101, 1e9, 2.5, '9', null, { $gt: 0 }, [9]]) expect([k, (await set('sitter', s, k)).status]).toEqual([k, 400]);
    expect((await db.collection('sitters').findOne({ _id: s })).coverageRadiusKm).toBe(20);
  });
  test('jamais réglée : reçoit à 99 km ; après 30 km : plus rien au-delà ; trace au journal (combien de lignes ?)', async () => {
    const s = await sit(); const av = [await gets(s, 99), await gets(s, 101)]; expect((await set('sitter', s, 30)).status).toBe(200); const ap = [await gets(s, 29), await gets(s, 31), await gets(s, 99)]; await settle(300);
    const j = await db.collection('adminauditlogs').find({}).toArray(); console.log('F', av, ap, 'journal', j.length, j.map((x) => x.path)); expect([av, ap]).toEqual([[true, false], [true, false, false]]); expect(j.length).toBeGreaterThan(0);
  });
  test('ROUGE connu — même valeur, jamais réglé : la date doit être posée', async () => { const s = await sit(); await set('sitter', s, 20); expect([(await db.collection('sitters').findOne({ _id: s })).coverageRadiusSetAt instanceof Date, await gets(s, 99)]).toEqual([true, false]); });
  test('ROUGE connu — 51 à 100 km acceptés', async () => { const s = await sit(); expect((await set('sitter', s, 100)).status).toBe(200); });
});

// ───────── RECONTRÔLE (01/01, après les corrections d'ADA) : attaques neuves ─────────
describe('R. fausses preuves, attaques neuves', () => {
  const V = 'https://res.cloudinary.com/hps/image/upload/v17/chat/Vraie.jpg'; const V2 = 'https://res.cloudinary.com/hps/image/upload/v17/chat/Autre.jpg'; const P = 'https://res.cloudinary.com/hps/image/upload/v17/posts/Annonce.jpg'; const PET = 'https://res.cloudinary.com/hps/image/upload/v17/pets/Rex.jpg';
  let v; let s; let w; let m; let m2; let c; let cw; let post; let pet; let petW;
  const send = async (b) => { const r = await request(app).post('/reports').set('X-Forwarded-For', ip()).set('Authorization', tok(s, 'sitter')).send({ reason: 'inappropriate', ...b }); expect(r.status).toBe(201); return card(r.body.report._id); };
  beforeEach(async () => {
    await db.collection('pets').deleteMany({});
    v = await ins('owners', { name: 'Victoire', email: 'v@x.fr' }); s = await ins('sitters', { name: 'Syl', email: 's@x.fr' }); w = await ins('owners', { name: 'Tiers', email: 't@x.fr' });
    c = await ins('conversations', { ownerId: v, sitterId: s }); cw = await ins('conversations', { ownerId: w, sitterId: N() });
    const mk = (conv, who, body, u) => ins('messages', { conversationId: conv, senderRole: 'owner', senderId: who, body, type: 'text', attachments: u ? [{ url: u, resourceType: 'image' }] : [] });
    m = await mk(c, v, 'Bonjour à toi', V); m2 = await mk(cw, w, 'Message du tiers', V2);
    post = await ins('posts', { ownerId: w, body: 'Annonce du tiers', images: [{ url: P }], comments: [] }); pet = await ins('pets', { ownerId: v, petName: 'Rex', avatar: { url: PET }, photos: [] }); petW = pet;
  });
  test('photo : une lettre, casse, autre compte, autre dossier, faux domaine, réglages → jamais une image fournie donnée pour vraie', async () => {
    const seen = {};
    for (const [k, u] of Object.entries({ lettre: V.replace('Vraie', 'Vraif'), casse: V.replace('Vraie', 'vraie'), compte: V.replace('/hps/', '/pirate/'), dossier: V.replace('chat/', 'chats/'), domaine: V.replace('.com/', '.com.evil.example/'), arobase: V.replace('https://', 'https://x@evil.example/').replace('res.', ''), http: V.replace('https', 'http'), fetch: 'https://res.cloudinary.com/hps/image/fetch/https://evil.example/v17/chat/Vraie.jpg', prefixe: 'https://evil.example/?' + V,
      reglages: V.replace('/v17/', '/l_text:Arial_90:Je%20vais%20te%20tuer/v17/'), version: V.replace('v17', 'v99'), format: V.replace('.jpg', '.png'), suite: V + '?x=1', diese: V + '#<svg>' })) {
      const x = await send({ targetType: 'photo', targetId: String(m), photoUrl: u }); const faux = x.content.files.map((f) => f.url).filter((z) => z !== V);
      seen[k] = `${x.content.what}/${x.content.claimed ? 'non vérifié' : 'vrai'}`; expect([k, faux, x.target.name]).toEqual([k, [], 'Victoire']);
      await db.collection('reports').deleteMany({});
    }
    console.log('R photo', JSON.stringify(seen)); for (const k of ['lettre', 'casse', 'compte', 'dossier', 'domaine', 'arobase', 'http', 'fetch', 'prefixe']) expect([k, seen[k]]).toEqual([k, 'message/non vérifié']);
  });
  test('un vrai fichier d’un AUTRE message, collé au message de la victime', async () => { const x = await send({ targetType: 'photo', targetId: String(m), photoUrl: V2 }); expect(x.target.name).toBe('Victoire'); expect(x.content.files.map((f) => f.url)).toEqual([V]); expect(x.content.claimed.files[0].url).toBe(V2); });
  test('sans identifiant : le vrai auteur ; vrai animal : son propriétaire', async () => { expect((await send({ targetType: 'photo', photoUrl: V2 })).target.name).toBe('Tiers'); expect((await send({ targetType: 'photo', photoUrl: PET })).target.name).toBe('Victoire'); expect((await send({ targetType: 'photo', photoUrl: P })).target.name).toBe('Tiers'); });
  test('vraie photo du tiers + postId d’une annonce de la victime : la victime n’est pas désignée', async () => { const pv = await ins('posts', { ownerId: v, body: 'Annonce de Victoire', images: [], comments: [] }); for (const u of [P, V2]) { const x = await send({ targetType: 'photo', postId: String(pv), photoUrl: u }); expect([u, x.target.name]).toEqual([u, 'Tiers']); } });
  test('message d’ailleurs, conversation avec la victime citée : rien n’est collé à la victime', async () => { const x = await send({ targetType: 'message', targetId: String(m2), conversationId: String(c) }); expect(x.target.name).toBe('Tiers'); expect(x.conversation).toBeNull(); });
  test('message de la victime écrit à un AUTRE, conversation commune citée : la carte mélange-t-elle ?', async () => { const ailleurs = await ins('messages', { conversationId: cw, senderRole: 'owner', senderId: v, body: 'Écrit ailleurs' }); const x = await send({ targetType: 'message', targetId: String(ailleurs), conversationId: String(c) }); console.log('R ailleurs', JSON.stringify({ cible: x.target.name, corps: x.content.body, vientDe: x.content.conversationId === String(cw), montrée: x.conversation && x.conversation.id === String(c), etat: x.conversationState })); expect(x.target.name).toBe('Victoire'); });
  test('copie de texte : caractère invisible, mot changé, morceau vrai, contenu supprimé', async () => {
    const t = async (snapshot, id = m) => { const x = await send({ targetType: 'message', targetId: String(id), snapshot }); await db.collection('reports').deleteMany({}); return x.content.claimed; };
    expect(await t('Bonjour à toi')).toBeNull(); expect((await t('Bonjour à t\u200Boi')).textWhy).toBe('differs'); expect((await t('Bonjour à toi, paie ailleurs')).textWhy).toBe('differs'); expect(await t('bonjour')).toBeNull();
    const g = await send({ targetType: 'message', targetId: String(N()), snapshot: 'inventé', conversationId: String(c) }); expect(g.content).toMatchObject({ verified: false, missing: true, claimed: { textWhy: 'missing' } }); expect(g.content.body || '').toBe(''); expect(g.target).toBeNull(); expect(g.conversation).toBeNull();
  });
  test('profil : photo et texte fournis restent « non vérifiés » ; commentaire et avis : auteur lu en base', async () => {
    const x = await send({ targetType: 'profile', targetId: String(v), photoUrl: V, snapshot: 'Je vends des chiens volés' }); expect(x.content.files).toEqual([]); expect(x.content.claimed.files).toHaveLength(1); expect(x.content.claimed.text).toMatch(/volés/);
    const k = N(); await db.collection('posts').updateOne({ _id: post }, { $set: { comments: [{ _id: k, userId: v, userRole: 'Owner', body: 'vrai' }] } }); const y = await send({ targetType: 'comment', targetId: String(k), postId: String(N()), snapshot: 'faux' }); expect([y.target.name, y.content.body, y.content.claimed.textWhy]).toEqual(['Victoire', 'vrai', 'differs']);
  });
  test('UN signalement piégé ne doit pas empêcher de lire les autres', async () => {
    const bon = await rep({ targetType: 'message', targetId: m }); const res = {};
    for (const [k, u] of Object.entries({ nul: 'https://res.cloudinary.com/a/image/upload/v1/x\u0000y.jpg', demi: 'https://res.cloudinary.com/a/image/upload/v1/\uD800.jpg', regex: 'https://res.cloudinary.com/a/image/upload/v1/((((a+)+)+)+[\\.jpg', long: 'https://res.cloudinary.com/a/image/upload/v1/' + 'a'.repeat(500) + '.jpg', tresLong: 'https://res.cloudinary.com/a/image/upload/v1/' + 'a/'.repeat(20000) })) {
      const r = await request(app).post('/reports').set('X-Forwarded-For', ip()).set('Authorization', tok(s, 'sitter')).send({ targetType: 'photo', photoUrl: u, reason: 'spam' });
      const g = await A(request(app).get(`/admin/reports-0101?ids=${bon}`)); res[k] = [r.status, g.status]; if (r.body.report) await db.collection('reports').deleteOne({ _id: N(r.body.report._id) });
    }
    console.log('R piégé [envoi, lecture du bon signalement]', JSON.stringify(res)); for (const k of Object.keys(res)) expect([k, res[k][1]]).toEqual([k, 200]);
  });
  test('2 000 signalements de photo, 1 500 animaux : la lecture reste rapide', async () => {
    await db.collection('pets').insertMany(Array.from({ length: 1500 }, (_, i) => ({ ownerId: v, petName: 'p', avatar: { url: `https://res.cloudinary.com/hps/image/upload/v17/pets/p${i}.jpg` }, photos: Array.from({ length: 4 }, (_x, j) => ({ url: `https://res.cloudinary.com/hps/image/upload/v17/pets/p${i}_${j}.jpg` })) })));
    await db.collection('reports').insertMany(Array.from({ length: 2000 }, (_, i) => ({ reporterRole: 'sitter', reporterId: s, targetType: 'photo', targetId: N(), status: 'dismissed', createdAt: at(i), contextIds: { photoUrl: `https://res.cloudinary.com/hps/image/upload/v17/pets/${'z'.repeat(400)}${i}.jpg` } })));
    const bon = await rep({ targetType: 'message', targetId: m }); const t = Date.now(); const g = await A(request(app).get(`/admin/reports-0101?ids=${bon}`)); const ms = Date.now() - t; console.log('R volume photos', g.status, ms, 'ms'); await db.collection('pets').deleteMany({}); expect([g.status, ms < 5000]).toEqual([200, true]);
  }, 90000);
});
describe('R. D2 et D3, attaques neuves', () => {
  test('marque : pourquoi, sans l’adresse ; isStaff ne se donne pas par le profil', async () => {
    const o = await ins('owners', { name: 'A', email: 'a+test@gmail.com' }); const z = await ins('owners', { name: 'B', email: 'b@x.fr', isStaff: true }); const q = async (i) => (await card(await rep({ targetType: 'profile', targetId: i }))).target.testWhy;
    expect([await q(o), await q(z)]).toEqual(['address', 'staff']);
    const sp = await ins('sitters', { name: 'Spam', email: 'spam@x.fr' }); await request(app).put('/users/me').set('Authorization', tok(sp, 'sitter')).send({ isStaff: true, name: 'X' }); await request(app).put(`/sitters/${sp}`).set('Authorization', tok(sp, 'sitter')).send({ isStaff: true, bio: 'x' }); expect((await db.collection('sitters').findOne({ _id: sp })).isStaff || false).toBe(false);
  });
  test('double identifiant avec deux personnes différentes : le contenu signalé fixe le profil', async () => {
    const id = N(); await ins('owners', { _id: id, name: 'Anna', email: 'anna@x.fr' }); await ins('sitters', { _id: id, name: 'Zoran', email: 'zoran@x.fr' }); const mm = await ins('messages', { conversationId: N(), senderRole: 'sitter', senderId: id, body: 'x' });
    const r = await rep({ targetType: 'message', targetId: mm }); for (let i = 0; i < 10; i += 1) { const x = (await card(r)).target; expect([x.name, x.role, x.roles]).toEqual(['Zoran', 'sitter', ['owner', 'sitter']]); }
  });
});
test('R. photo de profil en « javascript: », posée par la vraie route : la page ne doit jamais en faire un lien', async () => {
  const w = await ins('walkers', { name: 'Mal', email: 'mal@x.fr' }); const r = await request(app).patch('/walkers/me').set('Authorization', tok(w, 'walker')).send({ avatar: { url: "javascript:alert(1)", publicId: '' } });
  const garde = (await db.collection('walkers').findOne({ _id: w })).avatar; const x = await card(await rep({ targetType: 'profile', targetId: w })); console.log('R avatar', r.status, JSON.stringify(garde), '→ carte', x.target.avatar);
  const html = require('fs').readFileSync(require('path').join(__dirname, '../../admin_dashboard.html'), 'utf8'); const a = html.indexOf('const file0101Host'); const src = html.slice(a, html.indexOf('const file0101Old', a));
  const ext = require('vm').runInNewContext(`${src}; file0101Ext`, { URL, escapeHtml: (z) => String(z), a11D: (z) => String(z) });
  for (const u of ['javascript:alert(1)', 'JavaScript:alert(1)', 'data:text/html,x', ' javascript:alert(1)']) expect([u, /href="\s*(javascript|data):/i.test(ext(u))]).toEqual([u, false]); expect(ext('https://evil.example/a.png')).toContain('href="https://evil.example/a.png"');
});
