// 655 (05/12/2026) — présentation vidéo des gardiens / promeneurs (contrat ~/hopetsit-social/CONTRAT_VIDEO_655.md)
// et « retrouver ses profils » (CONTRAT_RETROUVER_655.md). VRAIE base Mongo en mémoire, VRAIS routeurs et vrai
// contrôle des jetons ; seul Cloudinary est simulé (jamais d'appel réseau).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.CLOUDINARY_CLOUD_NAME = 'demo-test';
process.env.CLOUDINARY_API_KEY = 'k';
process.env.CLOUDINARY_API_SECRET = 's';

const mockCloud = { uploads: [], destroyed: [], nextDuration: 12.4, fail: false, seq: 0 };
jest.mock('cloudinary', () => ({
  v2: {
    config: () => {},
    url: (publicId, o = {}) => `https://res.cloudinary.com/demo-test/${o.resource_type || 'image'}/upload/v1/${publicId}.${o.format || 'mp4'}`,
    uploader: {
      upload: async (file, opts) => {
        if (mockCloud.fail) throw new Error('network down');
        mockCloud.seq += 1;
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

let mongo; let app; let db;
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => ({ Authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });
// faux mp4 : « ftyp » à l'octet 4 (les premiers octets sont contrôlés)
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(200, 1)]);
const TXT = Buffer.from('ceci nest pas une video du tout, juste du texte');

const S1 = oid(); const S2 = oid(); const W1 = oid(); const O1 = oid(); const O2 = oid(); const ADMIN = oid();
const P1 = oid(); const A1 = oid(); const A2 = oid(); const A3 = oid();

const person = (id, name, extra = {}) => ({
  _id: id, name, email: `${String(id)}@example.test`, password: 'x'.repeat(20), status: 'active',
  location: { type: 'Point', coordinates: [2.35, 48.85], city: 'Paris' }, createdAt: new Date(), ...extra,
});

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db;
  await db.collection('sitters').insertMany([
    person(S1, 'Alice Martin', { phone: '+33600000000', ibanNumber: 'FR7600000000', averageRating: 4.8, reviewsCount: 3 }),
    person(S2, 'Bruno Petit'),
  ]);
  await db.collection('walkers').insertOne(person(W1, 'Chloé Durand'));
  await db.collection('owners').insertMany([
    person(O1, 'Olivier Owner', { favoriteProviders: [{ providerId: String(S1), providerRole: 'sitter', addedAt: new Date() }, { providerId: String(oid()), providerRole: 'walker', addedAt: new Date() }] }),
    person(O2, 'Odile Autre'),
  ]);
  await db.collection('posts').insertOne({ _id: P1, ownerId: O1, postType: 'request', body: 'Garde', status: 'open', createdAt: new Date() });
  await db.collection('applications').insertMany([
    { _id: A1, ownerId: O1, sitterId: S1, walkerId: null, postId: P1, status: 'pending', archivedAt: null, pricing: { totalPrice: 48, currency: 'EUR' }, createdAt: new Date() },
    { _id: A2, ownerId: O1, sitterId: S1, walkerId: null, postId: P1, status: 'rejected', archivedAt: null, pricing: { totalPrice: 50, currency: 'EUR' }, createdAt: new Date() },
    { _id: A3, ownerId: O2, sitterId: S1, walkerId: null, postId: oid(), status: 'pending', archivedAt: null, pricing: { totalPrice: 60, currency: 'EUR' }, createdAt: new Date() },
  ]);
  app = express();
  app.use(express.json());
  app.use('/api/v1/users', require('../src/routes/userRoutes'));
  app.use('/api/v1/applications', require('../src/routes/applicationRoutes'));
  app.use('/api/v1/sitters', require('../src/routes/sitterRoutes'));
  app.use('/api/v1/walkers', require('../src/routes/walkerRoutes'));
  app.use('/api/v1/admin/presentation-videos-655', require('../src/routes/adminPresentationVideos655'));
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

beforeEach(() => {
  delete process.env.PRESENTATION_VIDEO_655;
  delete process.env.VIEWED_PROVIDERS_655;
  mockCloud.nextDuration = 12.4;
  mockCloud.fail = false;
});

const send = (id, role, buf = MP4, name = 'clip.mp4', type = 'video/mp4') => request(app)
  .post('/api/v1/users/me/presentation-video').set(tok(id, role))
  .attach('video', buf, { filename: name, contentType: type });

describe('présentation vidéo — écriture', () => {
  test('propriétaire refusé (403), sans jeton 401, sans fichier 400 VIDEO_REQUIRED', async () => {
    await request(app).post('/api/v1/users/me/presentation-video').expect(401);
    await send(O1, 'owner').expect(403);
    const r = await request(app).post('/api/v1/users/me/presentation-video').set(tok(S2, 'sitter')).field('x', '1').expect(400);
    expect(r.body.code).toBe('VIDEO_REQUIRED');
  });

  test('mauvais format : type annoncé 415, faux mp4 (contenu texte) 415 — rien n\'est envoyé au stockage', async () => {
    const before = mockCloud.uploads.length;
    expect((await send(S2, 'sitter', TXT, 'a.txt', 'text/plain').expect(415)).body.code).toBe('VIDEO_FORMAT');
    expect((await send(S2, 'sitter', TXT, 'a.mp4', 'video/mp4').expect(415)).body.code).toBe('VIDEO_FORMAT');
    expect(mockCloud.uploads.length).toBe(before);
  });

  test('envoi OK → 201, vue du prestataire, aucun chemin de stockage dans la réponse', async () => {
    const r = await send(S1, 'sitter').expect(201);
    const v = r.body.presentationVideo655;
    expect(v).toEqual(expect.objectContaining({ durationSec: 12, status: 'visible', hiddenReason: '' }));
    expect(v.url).toMatch(/^https:\/\/.+\.mp4$/);
    expect(v.thumbUrl).toMatch(/\.jpg$/);
    expect(JSON.stringify(r.body)).not.toMatch(/publicId/);
    const up = mockCloud.uploads[mockCloud.uploads.length - 1].opts;
    expect(up).toEqual(expect.objectContaining({ resource_type: 'video', folder: 'presentation_videos_655' }));
  });

  test('trop longue (40 s) → 422 VIDEO_TOO_LONG {maxSec:30} et la vidéo envoyée est effacée du stockage', async () => {
    mockCloud.nextDuration = 40;
    const r = await send(W1, 'walker').expect(422);
    expect(r.body).toEqual(expect.objectContaining({ code: 'VIDEO_TOO_LONG', maxSec: 30 }));
    const last = mockCloud.uploads[mockCloud.uploads.length - 1].opts;
    expect(mockCloud.destroyed).toContain(`${last.folder}/${last.public_id}`);
    const w = await db.collection('walkers').findOne({ _id: W1 });
    expect(w.presentationVideo655).toBeUndefined();
  });

  test('stockage en panne → 503 VIDEO_UPLOAD_FAILED', async () => {
    mockCloud.fail = true;
    expect((await send(S2, 'sitter').expect(503)).body.code).toBe('VIDEO_UPLOAD_FAILED');
  });

  test('remplacement : l\'ancienne est effacée du stockage', async () => {
    const old = (await db.collection('sitters').findOne({ _id: S1 })).presentationVideo655.publicId;
    await send(S1, 'sitter').expect(201);
    const now = (await db.collection('sitters').findOne({ _id: S1 })).presentationVideo655.publicId;
    expect(now).not.toBe(old);
    expect(mockCloud.destroyed).toContain(old);
  });

  test('limite : 5 envois / 24 h par compte → 429 VIDEO_RATE (W1 en a déjà fait 1)', async () => {
    for (let i = 0; i < 4; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await send(W1, 'walker').expect(201);
    }
    expect((await send(W1, 'walker').expect(429)).body.code).toBe('VIDEO_RATE');
  });

  test('trop lourde → 413 VIDEO_TOO_LARGE {maxMb:60}', async () => {
    const big = Buffer.concat([MP4, Buffer.alloc(60 * 1024 * 1024 + 10)]);
    const r = await send(S2, 'sitter', big).expect(413);
    expect(r.body).toEqual(expect.objectContaining({ code: 'VIDEO_TOO_LARGE', maxMb: 60 }));
  }, 60000);
});

describe('présentation vidéo — lecture', () => {
  test('propriétaire : /applications/my porte presentationVideo655 sur la carte du gardien, sans publicId', async () => {
    const r = await request(app).get('/api/v1/applications/my').set(tok(O1, 'owner')).expect(200);
    const a = r.body.applications.find((x) => x.id === String(A1));
    expect(a.sitter.presentationVideo655).toEqual({
      url: expect.stringMatching(/^https:/), thumbUrl: expect.any(String), durationSec: 12, uploadedAt: expect.any(String),
    });
    expect(JSON.stringify(r.body)).not.toMatch(/presentation_videos_655\/sitter_[^.]*"/);
    expect(a.sitter.phone).toBeUndefined();
    expect(a.sitter.ibanNumber).toBeUndefined();
  });

  test('profil public /sitters/:id : vue publique ; le gardien lui-même voit status', async () => {
    const pub = await request(app).get(`/api/v1/sitters/${S1}`).expect(200);
    expect(pub.body.sitter.presentationVideo655).toEqual(expect.objectContaining({ durationSec: 12 }));
    expect(pub.body.sitter.presentationVideo655.status).toBeUndefined();
    expect(JSON.stringify(pub.body)).not.toMatch(/"publicId":"presentation/);
    const me = await request(app).get(`/api/v1/sitters/${S1}`).set(tok(S1, 'sitter')).expect(200);
    expect(me.body.sitter.presentationVideo655.status).toBe('visible');
  });

  test('promeneur : /walkers/:id porte la vidéo', async () => {
    const r = await request(app).get(`/api/v1/walkers/${W1}`).expect(200);
    expect(r.body.walker.presentationVideo655).toEqual(expect.objectContaining({ url: expect.any(String) }));
  });

  test('interrupteur coupé : écriture 404 VIDEO_DISABLED, champ absent partout', async () => {
    process.env.PRESENTATION_VIDEO_655 = 'off';
    expect((await send(S2, 'sitter').expect(404)).body.code).toBe('VIDEO_DISABLED');
    const a = await request(app).get('/api/v1/applications/my').set(tok(O1, 'owner')).expect(200);
    expect(JSON.stringify(a.body)).not.toMatch(/presentationVideo655/);
    const p = await request(app).get(`/api/v1/sitters/${S1}`).expect(200);
    expect(p.body.sitter.presentationVideo655).toBeUndefined();
  });
});

describe('signalement et admin', () => {
  test('signalement : 201 puis 200 already, texte nettoyé et tronqué à 300, soi-même 400, inexistante 404', async () => {
    const body = { role: 'sitter', userId: String(S1), reason: `<b>bizarre</b>${'x'.repeat(400)}` };
    await request(app).post('/api/v1/users/presentation-video/report').set(tok(O1, 'owner')).send(body).expect(201);
    const again = await request(app).post('/api/v1/users/presentation-video/report').set(tok(O1, 'owner')).send(body).expect(200);
    expect(again.body.already).toBe(true);
    const saved = await db.collection('presentationvideoreport655').findOne({ reporterId: String(O1) });
    expect(saved.reason.length).toBe(300);
    expect(saved.reason).not.toMatch(/</);
    await request(app).post('/api/v1/users/presentation-video/report').set(tok(S1, 'sitter')).send(body).expect(400);
    await request(app).post('/api/v1/users/presentation-video/report').set(tok(O1, 'owner'))
      .send({ role: 'sitter', userId: String(S2) }).expect(404);
  });

  test('admin : liste avec signalement, masquer → champ absent côté propriétaire, afficher → revient', async () => {
    await request(app).get('/api/v1/admin/presentation-videos-655').set(tok(O1, 'owner')).expect(403);
    const l = await request(app).get('/api/v1/admin/presentation-videos-655').set(tok(ADMIN, 'admin')).expect(200);
    const it = l.body.items.find((i) => i.userId === String(S1));
    expect(it).toEqual(expect.objectContaining({ role: 'sitter', reports: 1, pendingReports: 1, status: 'visible' }));
    expect(l.body.summary.flagged).toBe(1);
    expect(JSON.stringify(l.body)).not.toMatch(/publicId|email|phone/);

    await request(app).post(`/api/v1/admin/presentation-videos-655/sitter/${S1}/hide`).set(tok(ADMIN, 'admin')).send({ reason: 'Hors sujet' }).expect(200);
    const a = await request(app).get('/api/v1/applications/my').set(tok(O1, 'owner')).expect(200);
    expect(a.body.applications.find((x) => x.id === String(A1)).sitter.presentationVideo655).toBeUndefined();
    const me = await request(app).get(`/api/v1/sitters/${S1}`).set(tok(S1, 'sitter')).expect(200);
    expect(me.body.sitter.presentationVideo655).toEqual(expect.objectContaining({ status: 'hidden', hiddenReason: 'Hors sujet' }));
    // une vidéo masquée ne se signale plus
    await request(app).post('/api/v1/users/presentation-video/report').set(tok(O2, 'owner')).send({ role: 'sitter', userId: String(S1) }).expect(404);
    const l2 = await request(app).get('/api/v1/admin/presentation-videos-655').set(tok(ADMIN, 'admin')).expect(200);
    expect(l2.body.summary.flagged).toBe(0);

    await request(app).post(`/api/v1/admin/presentation-videos-655/sitter/${S1}/show`).set(tok(ADMIN, 'admin')).expect(200);
    const a2 = await request(app).get('/api/v1/applications/my').set(tok(O1, 'owner')).expect(200);
    expect(a2.body.applications.find((x) => x.id === String(A1)).sitter.presentationVideo655).toBeDefined();
  });

  test('admin efface : stockage + profil + signalements ; suppression par le prestataire idempotente', async () => {
    const pid = (await db.collection('walkers').findOne({ _id: W1 })).presentationVideo655.publicId;
    await request(app).delete(`/api/v1/admin/presentation-videos-655/walker/${W1}`).set(tok(ADMIN, 'admin')).expect(200);
    expect(mockCloud.destroyed).toContain(pid);
    expect((await db.collection('walkers').findOne({ _id: W1 })).presentationVideo655).toBeUndefined();
    await request(app).delete(`/api/v1/admin/presentation-videos-655/walker/${W1}`).set(tok(ADMIN, 'admin')).expect(404);
    const pid2 = (await db.collection('sitters').findOne({ _id: S1 })).presentationVideo655.publicId;
    expect((await request(app).delete('/api/v1/users/me/presentation-video').set(tok(S1, 'sitter')).expect(200)).body).toEqual({ ok: true });
    expect(mockCloud.destroyed).toContain(pid2);
    await request(app).delete('/api/v1/users/me/presentation-video').set(tok(S1, 'sitter')).expect(200);
  });
});

describe('retrouver ses profils (favoris détaillés, vus récemment)', () => {
  test('favoris sans detail : réponse identique à avant', async () => {
    const r = await request(app).get('/api/v1/users/me/favorites').set(tok(O1, 'owner')).expect(200);
    expect(Object.keys(r.body)).toEqual(['favorites']);
    expect(r.body.favorites).toHaveLength(2);
    expect(Object.keys(r.body.favorites[0]).sort()).toEqual(['providerId', 'providerRole']);
  });

  test('favoris ?detail=1 : carte sans champ privé + candidatures en cours sur MES demandes ; prestataire disparu absent', async () => {
    await send(S1, 'sitter').expect(201);
    const r = await request(app).get('/api/v1/users/me/favorites?detail=1').set(tok(O1, 'owner')).expect(200);
    expect(r.body.favorites).toHaveLength(1);
    const f = r.body.favorites[0];
    expect(f.provider).toEqual(expect.objectContaining({ id: String(S1), role: 'sitter', name: 'Alice M.', city: 'Paris', rating: expect.any(Number), identityVerified: false }));
    expect(f.provider.presentationVideo655).toBeDefined();
    // 06/12 — + distanceKm655 (même valeur des deux côtés, utils/pairDistance655 ; null : point manquant).
    expect(f.candidacies).toEqual([{ applicationId: String(A1), postId: String(P1), total: 48, currency: 'EUR', status: 'pending', distanceKm655: f.candidacies[0].distanceKm655 }]);
    expect(f.candidacies[0].distanceKm655 === null || Number.isInteger(f.candidacies[0].distanceKm655)).toBe(true);
    const raw = JSON.stringify(r.body);
    expect(raw).not.toMatch(/example\.test|\+33600|FR7600|password|coordinates/);
  });

  test('vus récemment : 204, sans doublon, le plus récent d\'abord, 20 au plus ; invalides 400', async () => {
    const H = tok(O1, 'owner');
    await request(app).post('/api/v1/users/me/viewed-providers').set(H).send({ providerRole: 'sitter', providerId: String(S1), applicationId: String(A1) }).expect(204);
    await request(app).post('/api/v1/users/me/viewed-providers').set(H).send({ providerRole: 'walker', providerId: String(W1) }).expect(204);
    await request(app).post('/api/v1/users/me/viewed-providers').set(H).send({ providerRole: 'sitter', providerId: String(S1) }).expect(204);
    await request(app).post('/api/v1/users/me/viewed-providers').set(H).send({ providerRole: 'cat', providerId: 'x' }).expect(400);
    // inconnu : 204 sans écrire
    await request(app).post('/api/v1/users/me/viewed-providers').set(H).send({ providerRole: 'sitter', providerId: String(oid()) }).expect(204);
    const r = await request(app).get('/api/v1/users/me/viewed-providers').set(H).expect(200);
    expect(r.body.viewed.map((v) => v.providerId)).toEqual([String(S1), String(W1)]);
    expect(r.body.viewed[0].candidacies).toHaveLength(1);
    expect(r.body.viewed[1].candidacies).toEqual([]);
    expect(r.body.viewed[0].viewedAt).toEqual(expect.any(String));
    // l'autre propriétaire ne voit rien, et sa candidature A3 n'apparaît jamais chez O1
    expect((await request(app).get('/api/v1/users/me/viewed-providers').set(tok(O2, 'owner')).expect(200)).body.viewed).toEqual([]);
    expect(JSON.stringify(r.body)).not.toMatch(String(A3));
    // le profil propriétaire ne renvoie jamais la liste
    const prof = await request(app).get('/api/v1/users/me/profile').set(H);
    expect(JSON.stringify(prof.body)).not.toMatch(/viewedProviders655/);
    // 25 vues → 20 gardées
    const ids = [];
    for (let i = 0; i < 25; i += 1) ids.push(oid());
    await db.collection('sitters').insertMany(ids.map((id, i) => person(id, `Gardien ${i}`)));
    for (const id of ids) {
      // eslint-disable-next-line no-await-in-loop
      await request(app).post('/api/v1/users/me/viewed-providers').set(H).send({ providerRole: 'sitter', providerId: String(id) }).expect(204);
    }
    const r2 = await request(app).get('/api/v1/users/me/viewed-providers').set(H).expect(200);
    expect(r2.body.viewed).toHaveLength(20);
    expect(r2.body.viewed[0].providerId).toBe(String(ids[24]));
  }, 60000);

  test('masqué de la vitrine ou banni : retiré ; interrupteur coupé : POST 204 sans écrire, GET vide', async () => {
    const H = tok(O2, 'owner');
    await request(app).post('/api/v1/users/me/viewed-providers').set(H).send({ providerRole: 'sitter', providerId: String(S2) }).expect(204);
    expect((await request(app).get('/api/v1/users/me/viewed-providers').set(H)).body.viewed).toHaveLength(1);
    await db.collection('sitters').updateOne({ _id: S2 }, { $set: { hiddenFromPublic: true } });
    expect((await request(app).get('/api/v1/users/me/viewed-providers').set(H)).body.viewed).toHaveLength(0);
    await db.collection('sitters').updateOne({ _id: S2 }, { $set: { hiddenFromPublic: false } });
    process.env.VIEWED_PROVIDERS_655 = 'off';
    await request(app).post('/api/v1/users/me/viewed-providers').set(H).send({ providerRole: 'walker', providerId: String(W1) }).expect(204);
    expect((await request(app).get('/api/v1/users/me/viewed-providers').set(H)).body).toEqual({ viewed: [] });
    delete process.env.VIEWED_PROVIDERS_655;
    expect((await request(app).get('/api/v1/users/me/viewed-providers').set(H)).body.viewed.map((v) => v.providerId)).toEqual([String(S2)]);
  });

  test('prestataire sans profil propriétaire : GET vide, POST 204', async () => {
    await request(app).get('/api/v1/users/me/viewed-providers').set(tok(S2, 'sitter')).expect(200, { viewed: [] });
    await request(app).post('/api/v1/users/me/viewed-providers').set(tok(S2, 'sitter')).send({ providerRole: 'sitter', providerId: String(S1) }).expect(204);
  });
});
