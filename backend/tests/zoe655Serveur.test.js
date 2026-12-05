// ZOE (05/12/2026) — contrôle indépendant du LOT SERVEUR 655 : attaques sur la présentation vidéo, « retrouver ses
// profils » et reach0512. VRAIE base Mongo en mémoire, vrais routeurs, vrais jetons ; Cloudinary simulé.
const fs = require('fs');
const os = require('os');
const path = require('path');
// dossier temporaire propre à ce test (les fichiers reçus par multer y passent) → on peut compter les restes
const TMP_ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'zoe655-'));
process.env.TMPDIR = TMP_ROOT;
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.CLOUDINARY_CLOUD_NAME = 'demo-test';
process.env.CLOUDINARY_API_KEY = 'k';
process.env.CLOUDINARY_API_SECRET = 's';

const mockCloud = { uploads: [], destroyed: [], nextDuration: 12.4, fail: false, delayMs: 0 };
jest.mock('cloudinary', () => ({
  v2: {
    config: () => {},
    url: (publicId, o = {}) => `https://res.cloudinary.com/demo-test/${o.resource_type || 'image'}/upload/v1/${publicId}.${o.format || 'mp4'}`,
    uploader: {
      upload: async (file, opts) => {
        if (mockCloud.delayMs) await new Promise((r) => setTimeout(r, mockCloud.delayMs));
        if (mockCloud.fail) throw new Error('network down');
        mockCloud.uploads.push({ file, opts });
        return { public_id: `${opts.folder}/${opts.public_id}`, version: 1, duration: mockCloud.nextDuration, resource_type: 'video' };
      },
      destroy: async (publicId) => { mockCloud.destroyed.push(publicId); return { result: 'ok' }; },
    },
  },
}));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));

const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(120000);
let mongo; let app; let db;
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => ({ Authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(200, 1)]);
const S1 = oid(); const S2 = oid(); const S3 = oid(); const S4 = oid(); const W1 = oid();
const O1 = oid(); const O2 = oid(); const ADMIN = oid();
const P1 = oid(); const P2 = oid(); const A1 = oid(); const A2 = oid();
const person = (id, name, extra = {}) => ({
  _id: id, name, email: `${String(id)}@example.test`, password: 'x'.repeat(20), status: 'active', phone: '+33612345678',
  location: { type: 'Point', coordinates: [2.3522, 48.8566], city: 'Paris' }, createdAt: new Date(), ...extra,
});
const tmpLeft = () => {
  const d = path.join(TMP_ROOT, 'hopetsit-video655');
  return fs.existsSync(d) ? fs.readdirSync(d) : [];
};
const send = (id, role, buf = MP4, name = 'clip.mp4', type = 'video/mp4') => request(app)
  .post('/api/v1/users/me/presentation-video').set(tok(id, role))
  .attach('video', buf, { filename: name, contentType: type });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db;
  await db.collection('sitters').insertMany([person(S1, 'Alice Martin', { hourlyRate: 15 }), person(S2, 'Bruno Petit'), person(S3, 'Cyril Rafale'), person(S4, 'Denise Efface')]);
  await db.collection('walkers').insertOne(person(W1, 'Chloé Durand'));
  await db.collection('owners').insertMany([person(O1, 'Olivier Owner'), person(O2, 'Odile Autre')]);
  await db.collection('posts').insertMany([
    { _id: P1, ownerId: O1, postType: 'request', body: 'Garde de Rex', status: 'open', serviceTypes: ['house_sitting'], createdAt: new Date() },
    { _id: P2, ownerId: O2, postType: 'request', body: 'Balade', status: 'open', serviceTypes: ['dog_walking'], createdAt: new Date() },
  ]);
  await db.collection('applications').insertMany([
    { _id: A1, ownerId: O1, sitterId: S1, walkerId: null, postId: P1, status: 'pending', archivedAt: null, pricing: { totalPrice: 48, currency: 'EUR' }, createdAt: new Date() },
    { _id: A2, ownerId: O2, sitterId: S1, walkerId: null, postId: P2, status: 'pending', archivedAt: null, pricing: { totalPrice: 60, currency: 'EUR' }, createdAt: new Date() },
  ]);
  await db.collection('notifications').insertMany([
    { type: 'new_request_nearby', recipientRole: 'sitter', recipientId: S1, data: { postId: String(P1) }, createdAt: new Date() },
    { type: 'new_request_nearby', recipientRole: 'sitter', recipientId: S2, data: { postId: String(P1) }, createdAt: new Date() },
  ]);
  app = express();
  app.use(express.json());
  app.use('/api/v1/users', require('../src/routes/userRoutes'));
  app.use('/api/v1/applications', require('../src/routes/applicationRoutes'));
  app.use('/api/v1/sitters', require('../src/routes/sitterRoutes'));
  app.use('/api/v1/walkers', require('../src/routes/walkerRoutes'));
  app.use('/api/v1/posts', require('../src/routes/postRoutes'));
  app.use('/api/v1/admin/presentation-videos-655', require('../src/routes/adminPresentationVideos655'));
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
  fs.rmSync(TMP_ROOT, { recursive: true, force: true });
});

beforeEach(() => {
  delete process.env.PRESENTATION_VIDEO_655;
  delete process.env.VIEWED_PROVIDERS_655;
  mockCloud.nextDuration = 12.4; mockCloud.fail = false; mockCloud.delayMs = 0;
});

describe('ZOE — envoi : attaques', () => {
  test('rafale de 9 envois simultanés d\'un même compte : jamais plus de 5 au stockage (limite 5 / 24 h)', async () => {
    mockCloud.delayMs = 150; // envoi au stockage lent, comme en vrai
    const before = mockCloud.uploads.filter((u) => u.opts.public_id.includes(String(S3))).length;
    const rs = await Promise.all(Array.from({ length: 9 }, () => send(S3, 'sitter')));
    const codes = rs.map((r) => r.status).sort();
    const stored = mockCloud.uploads.filter((u) => u.opts.public_id.includes(String(S3))).length - before;
    expect(stored).toBeLessThanOrEqual(5);
    expect(codes.filter((c) => c === 201).length).toBeLessThanOrEqual(5);
    expect(codes.filter((c) => c === 429).length).toBeGreaterThanOrEqual(4);
    // une seule vidéo reste stockée pour ce compte (les autres effacées)
    const ups = mockCloud.uploads.filter((u) => u.opts.public_id.includes(String(S3))).map((u) => `${u.opts.folder}/${u.opts.public_id}`);
    const alive = ups.filter((id) => !mockCloud.destroyed.includes(id));
    expect(alive.length).toBe(1);
  });

  test('limite : un envoi refusé AVANT le stockage (format, sans fichier) ne compte pas ; 5 réussis puis 429', async () => {
    const S5 = oid();
    await db.collection('sitters').insertOne(person(S5, 'Eve Limite'));
    for (let i = 0; i < 4; i += 1) await send(S5, 'sitter', Buffer.from('pas une video'.padEnd(64, '.')), 'a.mp4').expect(415);
    await request(app).post('/api/v1/users/me/presentation-video').set(tok(S5, 'sitter')).field('x', '1').expect(400);
    for (let i = 0; i < 5; i += 1) await send(S5, 'sitter').expect(201);
    expect((await send(S5, 'sitter').expect(429)).body.code).toBe('VIDEO_RATE');
    expect(await db.collection('presentationvideoupload655').countDocuments({ userId: String(S5) })).toBe(5);
  });

  test('aucun fichier temporaire laissé sur le disque (format, faux contenu, stockage en panne, trop longue, trop lourde)', async () => {
    await send(S2, 'sitter', Buffer.from('<?php echo 1; ?>'.padEnd(300, ' ')), 'shell.php.mp4', 'video/mp4').expect(415);
    await send(S2, 'sitter', MP4, '../../etc/passwd', 'video/mp4').expect(201); // nom piégé : jamais utilisé comme chemin
    mockCloud.fail = true; await send(S2, 'sitter').expect(503); mockCloud.fail = false;
    mockCloud.nextDuration = 33; await send(S2, 'sitter').expect(422);
    expect(tmpLeft()).toEqual([]);
    expect(fs.existsSync('/etc/passwd.mp4')).toBe(false);
  });

  test('fichier de 61 Mo → 413 VIDEO_TOO_LARGE, rien au stockage, rien sur le disque', async () => {
    const before = mockCloud.uploads.length;
    const big = Buffer.concat([MP4, Buffer.alloc(61 * 1024 * 1024, 7)]);
    const r = await send(S4, 'sitter', big).expect(413);
    expect(r.body).toEqual(expect.objectContaining({ code: 'VIDEO_TOO_LARGE', maxMb: 60 }));
    expect(mockCloud.uploads.length).toBe(before);
    await new Promise((res) => setTimeout(res, 300));
    expect(tmpLeft()).toEqual([]);
  });

  test('durée : 32,4 s refusée (arrondi pas de faveur), 31,5 s acceptée et affichée 30', async () => {
    mockCloud.nextDuration = 32.4; await send(S4, 'sitter').expect(422);
    mockCloud.nextDuration = 31.5; const r = await send(S4, 'sitter').expect(201);
    expect(r.body.presentationVideo655.durationSec).toBe(30);
  });

  test('un champ « durationSec » envoyé par le téléphone est ignoré (seule la durée du stockage compte)', async () => {
    mockCloud.nextDuration = 45;
    const r = await request(app).post('/api/v1/users/me/presentation-video').set(tok(S2, 'sitter'))
      .field('durationSec', '10').attach('video', MP4, { filename: 'a.mp4', contentType: 'video/mp4' });
    expect(r.status).toBe(422);
  });
});

describe('ZOE — vie privée', () => {
  let url;
  beforeAll(async () => {
    mockCloud.nextDuration = 12;
    url = (await send(S1, 'sitter').expect(201)).body.presentationVideo655.url;
  });

  test('vidéo visible : vue publique partout, sans publicId / status / e-mail / téléphone', async () => {
    const r = await request(app).get(`/api/v1/sitters/${S1}`).expect(200);
    expect(r.body.sitter.presentationVideo655).toEqual({ url, thumbUrl: expect.any(String), durationSec: 12, uploadedAt: expect.any(String) });
    const s = JSON.stringify(r.body);
    expect(s).not.toMatch(/"publicId":"presentation|hiddenReason|example\.test|\+3361/);
  });

  test('vidéo MASQUÉE : aucune trace de son adresse pour un propriétaire, un autre gardien, un visiteur', async () => {
    await request(app).post(`/api/v1/admin/presentation-videos-655/sitter/${S1}/hide`).set(tok(ADMIN, 'admin')).send({ reason: 'test' }).expect(200);
    await request(app).post('/api/v1/users/me/favorites').set(tok(O1, 'owner')).send({ providerId: String(S1), providerRole: 'sitter' });
    await request(app).post('/api/v1/users/me/viewed-providers').set(tok(O1, 'owner')).send({ providerId: String(S1), providerRole: 'sitter' }).expect(204);
    const key = url.split('/').pop().replace('.mp4', '');
    const calls = [
      ['/api/v1/applications/my', tok(O1, 'owner')],
      [`/api/v1/sitters/${S1}`, tok(O1, 'owner')],
      [`/api/v1/sitters/${S1}`, tok(S2, 'sitter')],
      [`/api/v1/sitters/${S1}`, {}],
      ['/api/v1/sitters/nearby?lat=48.8566&lng=2.3522&radius=50', tok(O1, 'owner')],
      ['/api/v1/sitters', {}],
      ['/api/v1/users/me/favorites?detail=1', tok(O1, 'owner')],
      ['/api/v1/users/me/viewed-providers', tok(O1, 'owner')],
    ];
    for (const [p, h] of calls) {
      const r = await request(app).get(p).set(h);
      expect([p, JSON.stringify(r.body).includes(key)]).toEqual([p, false]);
    }
    // le gardien lui-même voit sa vidéo masquée et le motif
    const me = await request(app).get(`/api/v1/sitters/${S1}`).set(tok(S1, 'sitter')).expect(200);
    expect(me.body.sitter.presentationVideo655).toEqual(expect.objectContaining({ status: 'hidden', hiddenReason: 'test' }));
    await request(app).post(`/api/v1/admin/presentation-videos-655/sitter/${S1}/show`).set(tok(ADMIN, 'admin')).expect(200);
  });

  test('vus récemment / préférés : un propriétaire ne lit ni n\'écrit la liste d\'un autre', async () => {
    // tentative d'écrire chez O2 en passant son id dans le corps et la requête
    await request(app).post(`/api/v1/users/me/viewed-providers?ownerId=${O2}`).set(tok(O1, 'owner'))
      .send({ providerId: String(S2), providerRole: 'sitter', ownerId: String(O2), userId: String(O2) }).expect(204);
    const o2 = await db.collection('owners').findOne({ _id: O2 });
    expect(o2.viewedProviders655 || []).toEqual([]);
    // candidature d'un AUTRE propriétaire glissée dans applicationId → non retenue, et jamais affichée
    await request(app).post('/api/v1/users/me/viewed-providers').set(tok(O1, 'owner'))
      .send({ providerId: String(S1), providerRole: 'sitter', applicationId: String(A2) }).expect(204);
    const o1 = await db.collection('owners').findOne({ _id: O1 });
    expect(o1.viewedProviders655[0]).toEqual(expect.objectContaining({ providerId: String(S1), applicationId: null }));
    const g = await request(app).get('/api/v1/users/me/viewed-providers').set(tok(O1, 'owner')).expect(200);
    const s1 = g.body.viewed.find((v) => v.providerId === String(S1));
    expect(s1.candidacies.map((c) => c.applicationId)).toEqual([String(A1)]); // jamais A2 (demande de O2)
    const g2 = await request(app).get('/api/v1/users/me/viewed-providers').set(tok(O2, 'owner')).expect(200);
    expect(g2.body.viewed).toEqual([]);
    // les listes ne sortent jamais avec le profil du propriétaire
    const prof = await request(app).get('/api/v1/users/me/profile').set(tok(O1, 'owner'));
    expect(JSON.stringify(prof.body)).not.toMatch(/viewedProviders655/);
  });

  test('favoris SANS detail : format d\'avant (detail=0, detail=true, rien) ; detail=1 réservé au propriétaire', async () => {
    const base = await request(app).get('/api/v1/users/me/favorites').set(tok(O1, 'owner')).expect(200);
    expect(Object.keys(base.body)).toEqual(['favorites']);
    for (const f of base.body.favorites) expect(Object.keys(f).sort()).toEqual(['providerId', 'providerRole']);
    for (const q of ['?detail=0', '?detail=true', '?detail=']) {
      const r = await request(app).get(`/api/v1/users/me/favorites${q}`).set(tok(O1, 'owner')).expect(200);
      expect(r.body).toEqual(base.body);
    }
    // un gardien sans profil propriétaire : même réponse qu'avant (asOwnerProfile inchangé)
    const s = await request(app).get('/api/v1/users/me/favorites?detail=1').set(tok(S2, 'sitter'));
    const s0 = await request(app).get('/api/v1/users/me/favorites').set(tok(S2, 'sitter'));
    expect(s.status).toBe(s0.status);
  });

  test('signalement : motif piégé nettoyé, vidéo masquée = 404, mauvais rôle = 404, rafale du même compte = 1 seul', async () => {
    const r = await request(app).post('/api/v1/users/presentation-video/report').set(tok(O2, 'owner'))
      .send({ role: 'sitter', userId: String(S1), reason: '"><img src=x onerror=alert(1)//<script>alert(2)</script>' });
    expect(r.status).toBe(201);
    const rs = await Promise.all(Array.from({ length: 6 }, () => request(app).post('/api/v1/users/presentation-video/report').set(tok(O2, 'owner')).send({ role: 'sitter', userId: String(S1), reason: 'x' })));
    expect(rs.every((x) => x.status === 200)).toBe(true);
    const n = await db.collection('presentationvideoreport655').countDocuments({ reporterId: String(O2), providerId: String(S1) });
    expect(n).toBe(1);
    await request(app).post('/api/v1/users/presentation-video/report').set(tok(O1, 'owner')).send({ role: 'walker', userId: String(S1) }).expect(404);
    await request(app).post('/api/v1/users/presentation-video/report').set(tok(O1, 'owner')).send({ role: 'sitter', userId: { $ne: null } }).expect(400);
    await request(app).post('/api/v1/users/presentation-video/report').send({ role: 'sitter', userId: String(S1) }).expect(401);
    const adm = await request(app).get('/api/v1/admin/presentation-videos-655').set(tok(ADMIN, 'admin')).expect(200);
    const it = adm.body.items.find((i) => i.userId === String(S1));
    expect(JSON.stringify(adm.body)).not.toMatch(/example\.test|\+3361|publicId|presentation_videos_655\/sitter_[^"]*"\s*,\s*"videoKey/);
    // ce qui reste du motif est du TEXTE ; l'admin l'affiche par escapeHtml (vérifié dans la page)
    expect(it.reasons[0].reason).not.toMatch(/<script|<img/i);
  });
});

describe('ZOE — reach0512 et charge', () => {
  test('reach0512 : présent sur GET /posts/my du propriétaire, absent de GET /posts (gardien, propriétaire, visiteur)', async () => {
    const my = await request(app).get('/api/v1/posts/my').set(tok(O1, 'owner')).expect(200);
    const list = my.body.posts || my.body.data || my.body;
    const p = (Array.isArray(list) ? list : []).find((x) => String(x.id || x._id) === String(P1));
    expect(p && p.reach0512).toEqual({ notified: 2, candidates: 1, pending: 1 });
    for (const h of [tok(S2, 'sitter'), tok(O2, 'owner'), tok(W1, 'walker')]) {
      const r = await request(app).get('/api/v1/posts').set(h);
      expect(JSON.stringify(r.body)).not.toMatch(/reach0512/);
    }
    await request(app).get('/api/v1/posts/my').set(tok(S2, 'sitter')).expect(403);
  });

  test('nombre de requêtes en base CONSTANT : 60 préférés détaillés, 20 vus, 80 demandes avec reach0512', async () => {
    const many = Array.from({ length: 60 }, (_, i) => person(oid(), `Gardien ${i} Test`));
    await db.collection('sitters').insertMany(many);
    const O3 = oid();
    await db.collection('owners').insertOne(person(O3, 'Gros Owner', {
      favoriteProviders: many.map((m) => ({ providerId: String(m._id), providerRole: 'sitter', addedAt: new Date() })),
      viewedProviders655: many.slice(0, 20).map((m) => ({ providerId: String(m._id), providerRole: 'sitter', viewedAt: new Date() })),
    }));
    const posts = Array.from({ length: 80 }, () => ({ _id: oid(), ownerId: O3, postType: 'request', body: 'x', status: 'open', createdAt: new Date() }));
    await db.collection('posts').insertMany(posts);
    await db.collection('applications').insertMany(many.slice(0, 40).map((m, i) => ({ ownerId: O3, sitterId: m._id, walkerId: null, postId: posts[i]._id, status: 'pending', archivedAt: null, pricing: { totalPrice: 20 }, createdAt: new Date() })));
    let q = 0;
    mongoose.set('debug', () => { q += 1; });
    q = 0; const f = await request(app).get('/api/v1/users/me/favorites?detail=1').set(tok(O3, 'owner')).expect(200); const qFav = q;
    q = 0; const v = await request(app).get('/api/v1/users/me/viewed-providers').set(tok(O3, 'owner')).expect(200); const qView = q;
    mongoose.set('debug', false);
    expect(f.body.favorites.length).toBe(60);
    expect(v.body.viewed.length).toBe(20);
    expect(qFav).toBeLessThan(12);
    expect(qView).toBeLessThan(12);
    // reach0512 : 2 requêtes (notifications + candidatures) quel que soit le nombre de demandes
    const { reachFor } = require('../src/services/ownerReach0512');
    const seen = []; q = 0; mongoose.set('debug', (c, m) => { q += 1; seen.push(`${c}.${m}`); });
    const m = await reachFor(posts.map((p) => String(p._id)));
    mongoose.set('debug', false);
    expect(m.size).toBe(80);
    expect(seen.filter((x) => /\.find$/.test(x))).toEqual(expect.arrayContaining(['notifications.find', 'applications.find']));
    expect(seen.filter((x) => /\.find$/.test(x)).length).toBe(2);
  });

  test('index : la requête des « prévenus » (notifications par demande) utilise un index, pas un parcours complet', async () => {
    const Notification = require('../src/models/Notification');
    await Notification.syncIndexes();
    const ex = await Notification.find({ 'data.postId': { $in: [String(P1)] }, type: { $in: ['new_request_nearby', 'new_request_for_you'] } }).explain('queryPlanner');
    const plan = JSON.stringify(ex.queryPlanner ? ex.queryPlanner.winningPlan : ex[0].queryPlanner.winningPlan);
    expect(plan).not.toMatch(/COLLSCAN/);
    // l'index doit porter data.postId (un index sur « type » seul parcourt toutes les alertes envoyées)
    expect(plan).toMatch(/"keyPattern":\{"data\.postId"/);
  });
});

describe('ZOE — interrupteur et suppression de compte', () => {
  test('PRESENTATION_VIDEO_655=off : envoi, suppression, signalement 404 ; aucune trace dans les profils', async () => {
    process.env.PRESENTATION_VIDEO_655 = 'OFF ';
    expect((await send(S2, 'sitter').expect(404)).body.code).toBe('VIDEO_DISABLED');
    expect((await request(app).delete('/api/v1/users/me/presentation-video').set(tok(S2, 'sitter')).expect(404)).body.code).toBe('VIDEO_DISABLED');
    await request(app).post('/api/v1/users/presentation-video/report').set(tok(O1, 'owner')).send({ role: 'sitter', userId: String(S1) }).expect(404);
    for (const [p, h] of [[`/api/v1/sitters/${S1}`, {}], [`/api/v1/sitters/${S1}`, tok(S1, 'sitter')], ['/api/v1/applications/my', tok(O1, 'owner')], ['/api/v1/users/me/favorites?detail=1', tok(O1, 'owner')], ['/api/v1/sitters/nearby?lat=48.8566&lng=2.3522&radius=50', {}]]) {
      const r = await request(app).get(p).set(h);
      expect([p, JSON.stringify(r.body).includes('presentationVideo655')]).toEqual([p, false]);
    }
  });

  test('suppression de compte d\'un gardien avec vidéo : compte supprimé, vidéo effacée du stockage, signalements retirés', async () => {
    mockCloud.nextDuration = 10;
    const D = oid();
    await db.collection('sitters').insertOne(person(D, 'Zoé Supprime'));
    await send(D, 'sitter').expect(201);
    const pid = (await db.collection('sitters').findOne({ _id: D })).presentationVideo655.publicId;
    await request(app).post('/api/v1/users/presentation-video/report').set(tok(O1, 'owner')).send({ role: 'sitter', userId: String(D), reason: 'x' }).expect(201);
    const r = await request(app).delete('/api/v1/users/me').set(tok(D, 'sitter'));
    expect(r.status).toBe(200);
    expect(await db.collection('sitters').findOne({ _id: D })).toBeNull();
    expect(mockCloud.destroyed).toContain(pid);
    expect(await db.collection('presentationvideoreport655').countDocuments({ providerId: String(D) })).toBe(0);
  });
});
