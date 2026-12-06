// 655 (06/12/2026, demandes de PAM pour l'app 655) — deux AJOUTS, aucune réponse lue par l'app 654 ne change :
//  1. `presentationVideo655` (vue publique : url, thumbUrl, durationSec, uploadedAt) sur les épingles des couches
//     /friends/members/nearby et /friends/members/world — sur la personne ET sur chaque rôle prestataire de `roles[]` —
//     absent si pas de vidéo, vidéo masquée ou interrupteur PRESENTATION_VIDEO_655=off ; jamais une requête par
//     épingle ; la couche monde (cache partagé de 5 min) ne garde pas une vidéo masquée ou effacée.
//     Contrôle aussi /sitters/nearby et /walkers/nearby.
//  2. GET /posts/my : `reachSummary655` à la racine { requests, notified, candidates, pending, latestPostId }.
// VRAIE base Mongo en mémoire, VRAIS routeurs, vrais jetons.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'v');

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));

const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let db; let pv;
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => ({ Authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });
const future = (d) => new Date(Date.now() + d * 86400000);
const PARIS = { lat: 48.8566, lng: 2.3522 };

// Personnes : P = gardien SV (vidéo visible) + promeneur WV (vidéo MASQUÉE), même e-mail ;
//             Q = propriétaire OQ + promeneur WQ (vidéo visible) ; N = gardien SN sans vidéo. Viewer = O1.
const O1 = oid(); const SV = oid(); const WV = oid(); const OQ = oid(); const WQ = oid(); const SN = oid();
const SECRET_PUBLIC_ID = 'presentation_videos_655/secret-storage-path';
const vid = (n, extra = {}) => ({
  url: `https://res.cloudinary.com/demo/video/upload/v1/presentation_videos_655/${n}.mp4`,
  thumbUrl: `https://res.cloudinary.com/demo/video/upload/v1/presentation_videos_655/${n}.jpg`,
  durationSec: 27.6, uploadedAt: new Date('2026-12-05T10:00:00Z'), publicId: `${SECRET_PUBLIC_ID}-${n}`,
  status: 'visible', hiddenReason: '', hiddenAt: null, reviewedAt: null, ...extra,
});

// Demandes du propriétaire O1 (résumé « sur tes N demandes »).
const PA = oid(); const PB = oid(); const PC = oid(); const PD = oid(); const PE = oid(); const PF = oid(); const PH = oid();
const S1 = oid(); const S2 = oid(); const S3 = oid(); const W1 = oid();

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db;
  for (const c of ['sitters', 'walkers', 'owners']) await db.collection(c).createIndex({ location: '2dsphere' });
  const person = (id, name, dx, extra = {}) => ({
    _id: id, name, email: `${String(id)}@example.test`, password: 'x'.repeat(20), status: 'active', createdAt: new Date(),
    location: { type: 'Point', coordinates: [PARIS.lng + dx, PARIS.lat + dx], city: 'Paris' }, oldId: Math.floor(Math.random() * 1e9),
    preferences: { mapVisibility: 'all' }, mapBoostExpiry: future(3), ...extra,
  });
  const rates = { hourlyRate: 10, dailyRate: 40, currency: 'EUR', service: ['house_sitting'] };
  await db.collection('owners').insertMany([
    person(O1, 'Olivier Viewer', 0.05, { mapBoostExpiry: null }),
    person(OQ, 'Quentin Duo', 0.01, { email: 'q@example.test', oldId: 7001 }),
  ]);
  await db.collection('sitters').insertMany([
    person(SV, 'Paula Video', 0.002, { ...rates, email: 'p@example.test', oldId: 7000, presentationVideo655: vid('sv') }),
    person(SN, 'Nina Sans', 0.003, { ...rates }),
  ]);
  const walk = { walkRates: [{ durationMinutes: 30, basePrice: 12, enabled: true }], currency: 'EUR' };
  await db.collection('walkers').insertMany([
    person(WV, 'Paula Video', 0.002, { ...walk, email: 'p@example.test', oldId: 7000, presentationVideo655: vid('wv', { status: 'hidden', hiddenReason: 'flou' }) }),
    person(WQ, 'Quentin Duo', 0.01, { ...walk, email: 'q@example.test', oldId: 7001, presentationVideo655: vid('wq') }),
  ]);

  const post = (id, extra = {}) => ({
    _id: id, ownerId: O1, postType: 'request', body: 'Demande de test', status: 'open', serviceTypes: ['house_sitting'],
    serviceLocation: 'at_owner', startDate: future(5), endDate: future(7), createdAt: new Date(Date.now() - 3600000),
    location: { lat: PARIS.lat, lng: PARIS.lng, city: 'Paris' }, ...extra,
  });
  await db.collection('posts').insertMany([
    post(PA, { createdAt: new Date(Date.now() - 1000) }), // la plus récente des ouvertes
    post(PB, { createdAt: new Date(Date.now() - 5 * 3600000) }), // ouverte, candidature la plus récente
    post(PC, { status: 'closed', closedAt: new Date() }), // fermée
    post(PD, { reservedBy: { bookingId: oid(), providerRole: 'sitter', providerId: S1 } }), // réservée
    post(PE, { startDate: new Date(Date.now() - 5 * 86400000), endDate: new Date(Date.now() - 3 * 86400000) }), // début passé
    post(PF, { postType: 'media' }), // photo
    post(PH, { hidden: true }), // masquée par la modération
  ]);
  const n = (postId, recipientId, type = 'new_request_nearby') => ({ type, recipientRole: 'sitter', recipientId, data: { postId: String(postId) }, createdAt: new Date() });
  await db.collection('notifications').insertMany([
    n(PA, S1), n(PA, S2), n(PA, S1), // S1 deux fois pour A
    n(PB, S1, 'new_request_for_you'), n(PB, W1), // S1 prévenu pour A ET B : compte 1 dans le résumé
    n(PC, S3), n(PD, S3), n(PE, S3), // demandes non ouvertes : hors résumé
    n(PB, oid(), 'application_new'), // autre type : ignoré
  ]);
  const a = (postId, status, minutesAgo, extra = {}) => ({ postId, ownerId: O1, sitterId: S1, status, archivedAt: null, createdAt: new Date(Date.now() - minutesAgo * 60000), ...extra });
  await db.collection('applications').insertMany([
    a(PA, 'pending', 120), a(PA, 'rejected', 1),
    a(PB, 'pending', 5), a(PB, 'accepted', 60), a(PB, 'pending', 2, { archivedAt: new Date() }),
    a(PC, 'pending', 0), // fermée : hors résumé (et la plus récente de toutes)
  ]);

  pv = require('../src/services/presentationVideo655');
  app = express();
  app.use(express.json());
  app.use('/api/v1/posts', require('../src/routes/postRoutes'));
  app.use('/api/v1/sitters', require('../src/routes/sitterRoutes'));
  app.use('/api/v1/walkers', require('../src/routes/walkerRoutes'));
  app.use('/api/v1/friends', require('../src/routes/friendRoutes'));
  app.use('/api/v1/users', require('../src/routes/presentationVideo655'));
  app.use('/api/v1/admin/presentation-videos-655', require('../src/routes/adminPresentationVideos655'));
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
}, 60000);

beforeEach(() => { delete process.env.PRESENTATION_VIDEO_655; pv.markChanged655(); });

const PUBLIC_KEYS = ['durationSec', 'thumbUrl', 'uploadedAt', 'url'];
const Q = { lat: PARIS.lat, lng: PARIS.lng, radiusInMeters: 20000 };
const nearby = () => request(app).get('/api/v1/friends/members/nearby').query(Q).set(tok(O1, 'owner'));
const world = () => request(app).get('/api/v1/friends/members/world').set(tok(O1, 'owner'));
const pinOf = (r, id) => (r.body.members || []).find((m) => (m.personIds || [m.id]).map(String).includes(String(id)));
const roleOf = (m, id) => (m.roles || []).find((x) => String(x.id) === String(id));

describe('1 — vidéo sur les épingles des couches membres', () => {
  for (const [label, call] of [['nearby', nearby], ['world', world]]) {
    test(`${label} : personne + rôles, vue publique seulement, jamais le chemin de stockage`, async () => {
      const r = await call();
      expect(r.status).toBe(200);
      const p = pinOf(r, SV);
      expect(p).toBeTruthy();
      // P : le gardien a une vidéo visible, le promeneur une vidéo masquée.
      expect(Object.keys(p.presentationVideo655).sort()).toEqual(PUBLIC_KEYS);
      expect(p.presentationVideo655).toMatchObject({ url: expect.stringContaining('/sv.mp4'), thumbUrl: expect.stringContaining('/sv.jpg'), durationSec: 28, uploadedAt: '2026-12-05T10:00:00.000Z' });
      expect(roleOf(p, SV).presentationVideo655.url).toContain('/sv.mp4');
      expect(roleOf(p, WV)).toBeTruthy();
      expect(roleOf(p, WV)).not.toHaveProperty('presentationVideo655');
      // Q : propriétaire + promeneur ; la personne porte la vidéo du promeneur, le rôle propriétaire n'a rien.
      const q = pinOf(r, WQ);
      expect(q).toBeTruthy();
      expect(q.presentationVideo655.url).toContain('/wq.mp4');
      expect(roleOf(q, WQ).presentationVideo655.url).toContain('/wq.mp4');
      expect(roleOf(q, OQ)).toBeTruthy();
      expect(roleOf(q, OQ)).not.toHaveProperty('presentationVideo655');
      // N : aucune vidéo → champ absent (pas null).
      const nn = pinOf(r, SN);
      expect(nn).toBeTruthy();
      expect(nn).not.toHaveProperty('presentationVideo655');
      expect(roleOf(nn, SN)).not.toHaveProperty('presentationVideo655');
      const raw = JSON.stringify(r.body);
      expect(raw).not.toContain(SECRET_PUBLIC_ID);
      expect(raw).not.toContain('/wv.mp4'); // vidéo masquée
      expect(raw).not.toContain('hiddenReason');
      // Rien d'autre ne change : les champs que lit l'app 654 sont toujours là.
      for (const k of ['id', 'role', 'roles', 'personIds', 'name', 'location', 'priceFrom', 'ownerPriceFrom655', 'rank']) expect(p).toHaveProperty(k);
    });
    test(`${label} : interrupteur PRESENTATION_VIDEO_655=off → champ absent partout`, async () => {
      process.env.PRESENTATION_VIDEO_655 = 'off';
      const r = await call();
      expect(r.status).toBe(200);
      expect(pinOf(r, SV)).toBeTruthy();
      expect(JSON.stringify(r.body)).not.toContain('presentationVideo655');
    });
  }

  test('nearby : AUCUNE requête de plus (le champ est lu avec les épingles)', async () => {
    const Sitter = require('../src/models/Sitter'); const Walker = require('../src/models/Walker');
    const count = async () => {
      const s = jest.spyOn(Sitter, 'find'); const w = jest.spyOn(Walker, 'find');
      await nearby();
      const n = s.mock.calls.length + w.mock.calls.length;
      s.mockRestore(); w.mockRestore();
      return n;
    };
    process.env.PRESENTATION_VIDEO_655 = 'off';
    const off = await count();
    delete process.env.PRESENTATION_VIDEO_655;
    const on = await count();
    expect(on).toBe(off);
  });

  test('world : une seule lecture groupée par modèle, puis rien pendant 60 s (cache des vidéos)', async () => {
    await world(); // remplit le cache partagé de la couche
    const Sitter = require('../src/models/Sitter'); const Walker = require('../src/models/Walker');
    pv.markChanged655();
    const s = jest.spyOn(Sitter, 'find'); const w = jest.spyOn(Walker, 'find');
    const r1 = await world();
    expect(pinOf(r1, SV).presentationVideo655).toBeTruthy();
    expect(s.mock.calls.length).toBe(1);
    expect(w.mock.calls.length).toBe(1);
    const q = s.mock.calls[0][0];
    expect(Object.keys(q._id)).toEqual(['$in']);
    s.mockClear(); w.mockClear();
    const r2 = await world();
    expect(pinOf(r2, SV).presentationVideo655).toBeTruthy();
    expect(s.mock.calls.length + w.mock.calls.length).toBe(0);
    s.mockRestore(); w.mockRestore();
  });

  test('world (cache de 5 min déjà rempli) : vidéo masquée par l’admin → disparaît à la réponse suivante, puis revient', async () => {
    await world();
    const admin = tok(oid(), 'admin');
    const h = await request(app).post(`/api/v1/admin/presentation-videos-655/sitter/${SV}/hide`).set(admin).send({ reason: 'test' });
    expect(h.status).toBe(200);
    for (const call of [world, nearby]) {
      const r = await call();
      expect(pinOf(r, SV)).toBeTruthy();
      expect(pinOf(r, SV)).not.toHaveProperty('presentationVideo655');
      expect(roleOf(pinOf(r, SV), SV)).not.toHaveProperty('presentationVideo655');
    }
    const s = await request(app).post(`/api/v1/admin/presentation-videos-655/sitter/${SV}/show`).set(admin).send({});
    expect(s.status).toBe(200);
    expect(pinOf(await world(), SV).presentationVideo655.url).toContain('/sv.mp4');
  });

  test('world : le prestataire efface sa vidéo → plus d’adresse servie (fichier effacé du stockage)', async () => {
    await world();
    expect(pinOf(await world(), WQ).presentationVideo655).toBeTruthy();
    const d = await request(app).delete('/api/v1/users/me/presentation-video').set(tok(WQ, 'walker'));
    expect(d.status).toBe(200);
    const r = await world();
    expect(pinOf(r, WQ)).not.toHaveProperty('presentationVideo655');
    expect(JSON.stringify(r.body)).not.toContain('/wq.mp4');
    // remise en place pour les autres tests
    await db.collection('walkers').updateOne({ _id: WQ }, { $set: { presentationVideo655: vid('wq') } });
  });

  test('decoratePins655 ne modifie jamais l’objet reçu (cache partagé)', () => {
    const m = { id: String(SV), role: 'sitter', roles: [{ id: String(SV), role: 'sitter' }] };
    const frozen = JSON.stringify(m);
    const views = new Map([[`sitter:${SV}`, { url: 'u', thumbUrl: 't', durationSec: 1, uploadedAt: null }]]);
    const [out] = pv.decoratePins655([m], views);
    expect(JSON.stringify(m)).toBe(frozen);
    expect(out.presentationVideo655.url).toBe('u');
    expect(out.roles[0].presentationVideo655.url).toBe('u');
  });
});

describe('1 bis — /sitters/nearby et /walkers/nearby (déjà en place, vérifiés)', () => {
  test('vue publique sur la fiche qui en a une, absente sinon, jamais le chemin de stockage', async () => {
    const s = await request(app).get('/api/v1/sitters/nearby').query(Q).set(tok(O1, 'owner'));
    expect(s.status).toBe(200);
    const list = s.body.sitters || s.body.data || [];
    const sv = list.find((x) => String(x.id) === String(SV));
    const sn = list.find((x) => String(x.id) === String(SN));
    expect(sv && sn).toBeTruthy();
    expect(Object.keys(sv.presentationVideo655).sort()).toEqual(PUBLIC_KEYS);
    expect(sn).not.toHaveProperty('presentationVideo655');
    const w = await request(app).get('/api/v1/walkers/nearby').query(Q).set(tok(O1, 'owner'));
    expect(w.status).toBe(200);
    const wl = w.body.walkers || [];
    const wq = wl.find((x) => String(x.id || x._id) === String(WQ));
    const wv = wl.find((x) => String(x.id || x._id) === String(WV));
    expect(wq && wv).toBeTruthy();
    expect(Object.keys(wq.presentationVideo655).sort()).toEqual(PUBLIC_KEYS);
    expect(wv).not.toHaveProperty('presentationVideo655'); // masquée
    expect(JSON.stringify(s.body) + JSON.stringify(w.body)).not.toContain(SECRET_PUBLIC_ID);
  });
  test('interrupteur coupé : absente des deux listes', async () => {
    process.env.PRESENTATION_VIDEO_655 = 'off';
    const s = await request(app).get('/api/v1/sitters/nearby').query(Q).set(tok(O1, 'owner'));
    const w = await request(app).get('/api/v1/walkers/nearby').query(Q).set(tok(O1, 'owner'));
    expect(JSON.stringify(s.body) + JSON.stringify(w.body)).not.toContain('presentationVideo655');
  });
});

describe('2 — GET /posts/my : reachSummary655', () => {
  test('demandes ouvertes seulement, prévenus sans double compte, latestPostId = candidature la plus récente', async () => {
    const r = await request(app).get('/api/v1/posts/my').set(tok(O1, 'owner'));
    expect(r.status).toBe(200);
    // A : S1, S2 ; B : S1, W1 → 3 personnes distinctes (et non 4) ; C, D, E, F, H : hors résumé.
    // Candidatures : A 1 en attente ; B 1 en attente + 1 choisie (l'archivée et la refusée ne comptent pas).
    expect(r.body.reachSummary655).toEqual({ requests: 2, notified: 3, candidates: 3, pending: 2, latestPostId: String(PB) });
    // reach0512 par demande : inchangé.
    const byId = new Map(r.body.posts.map((p) => [String(p.id || p._id), p]));
    expect(byId.get(String(PA)).reach0512).toEqual({ notified: 2, candidates: 1, pending: 1 });
    expect(byId.get(String(PB)).reach0512).toEqual({ notified: 2, candidates: 2, pending: 1 });
    expect(Object.keys(r.body).sort()).toEqual(['posts', 'reachSummary655']);
  });
  test('sans candidature : latestPostId = la demande ouverte la plus récente', async () => {
    const live = await db.collection('applications').find({ postId: { $in: [PA, PB] }, archivedAt: null }).project({ _id: 1 }).toArray();
    await db.collection('applications').updateMany({ _id: { $in: live.map((x) => x._id) } }, { $set: { archivedAt: new Date() } });
    try {
      const r = await request(app).get('/api/v1/posts/my').set(tok(O1, 'owner'));
      expect(r.body.reachSummary655).toEqual({ requests: 2, notified: 3, candidates: 0, pending: 0, latestPostId: String(PA) });
    } finally {
      await db.collection('applications').updateMany({ _id: { $in: live.map((x) => x._id) } }, { $set: { archivedAt: null } });
    }
  });
  test('propriétaire sans demande ouverte : zéros et latestPostId null', async () => {
    const r = await request(app).get('/api/v1/posts/my').set(tok(OQ, 'owner'));
    expect(r.status).toBe(200);
    expect(r.body.reachSummary655).toEqual({ requests: 0, notified: 0, candidates: 0, pending: 0, latestPostId: null });
  });
  test('liste publique des demandes (tiers) : pas de résumé', async () => {
    const r = await request(app).get('/api/v1/posts').query({ ownerId: String(O1) }).set(tok(SN, 'sitter'));
    expect(r.status).toBe(200);
    expect(r.body).not.toHaveProperty('reachSummary655');
  });
});
