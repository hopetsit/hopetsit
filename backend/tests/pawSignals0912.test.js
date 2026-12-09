// 09/12/2026 (PAM, lot G — cahier Opetit §4) — signaux de la PawMap.
//   A. GET /pawsignals0912/new-requests : seulement les annonces dont le serveur a PRÉVENU la personne
//      (registre RequestAlert612), encore ouvertes, du service du rôle, jamais la sienne, point FLOUTÉ.
//   B. GET /pawsignals0912/posts/:id/candidates : réservé au propriétaire de l'annonce ; candidats
//      pending/accepted seulement ; refusés, archivés, retirés et comptes disparus absents ; position
//      approximative (jamais l'exacte) ; candidat masqué de la carte = sans position.
// VRAIE base Mongo en mémoire, vrai routeur.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');

jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, res, next) => {
    const id = req.headers['x-test-user'];
    if (!id) return res.status(401).json({ error: 'auth' });
    req.user = { id, role: req.headers['x-test-role'] || 'owner' };
    return next();
  },
  requireRole: (...roles) => (req, res, next) => (roles.includes(req.user.role)
    ? next() : res.status(403).json({ error: 'forbidden' })),
  optionalAuth: (req, res, next) => next(),
}));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => ({ ok: true })), sendEmailOnly: jest.fn(async () => ({ sent: true })) }));
jest.mock('../src/sockets', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0) }));

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app;
let Owner; let Sitter; let Walker; let Post; let Application; let Alert;
const PASS = 'MotDePasse0912!';
const DAY = 86400000;
const H = 3600000;
// Zone fictive (océan Austral) : aucune vraie ville, aucun ancrage de centre-ville.
const LAT = -35.0; const LNG = -30.0;
const km = (a, b) => {
  const R = 6371; const r = (d) => (d * Math.PI) / 180;
  const dLat = r(b.lat - a.lat); const dLng = r(b.lng - a.lng);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
};
const as = (user, role) => ({ 'x-test-user': String(user._id || user), 'x-test-role': role });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  Post = require('../src/models/Post'); Application = require('../src/models/Application');
  Alert = require('../src/models/RequestAlert612');
  await Promise.all([Owner.init(), Sitter.init(), Walker.init(), Post.init(), Application.init(), Alert.init()]);
  app = express();
  app.use(express.json());
  app.use('/pawsignals0912', require('../src/routes/pawSignals0912'));
}, 60000);
afterAll(async () => { await mongoose.disconnect(); await mongo.stop(); });

const mkPost = (owner, extra = {}) => Post.create({
  ownerId: owner._id, postType: 'request', body: 'Garde test',
  serviceTypes: ['pet_sitting'], location: { city: 'Zone test', lat: LAT, lng: LNG },
  startDate: new Date(Date.now() + 3 * DAY), endDate: new Date(Date.now() + 5 * DAY), ...extra,
});
const alertFor = (post, recipient, role, extra = {}) => Alert.create({
  postId: post._id, personKey: `pk_${recipient._id}_${post._id}`, recipientId: recipient._id, recipientRole: role, ...extra,
});

describe('A — nouvelles annonces près de moi', () => {
  let owner; let sitter; let walker;
  let pAlerted; let pWalk; let pNotAlerted; let pClosed; let pOld; let pReserved;
  beforeAll(async () => {
    owner = await Owner.create({ name: 'Olga Proprio', email: 'o0912a@example.org', password: PASS });
    sitter = await Sitter.create({ name: 'Sam Gardien', email: 's0912a@example.org', password: PASS });
    walker = await Walker.create({ name: 'Wes Promeneur', email: 'w0912a@example.org', password: PASS });
    pAlerted = await mkPost(owner);
    pWalk = await mkPost(owner, { serviceTypes: ['dog_walking'] });
    pNotAlerted = await mkPost(owner);
    pClosed = await mkPost(owner, { status: 'closed' });
    pOld = await mkPost(owner);
    pReserved = await mkPost(owner, { reservedBy: { bookingId: new mongoose.Types.ObjectId() } });
    await alertFor(pAlerted, sitter, 'sitter');
    await alertFor(pWalk, walker, 'walker');
    await alertFor(pClosed, sitter, 'sitter');
    await alertFor(pReserved, sitter, 'sitter');
    const old = await alertFor(pOld, sitter, 'sitter');
    await Alert.collection.updateOne({ _id: old._id }, { $set: { createdAt: new Date(Date.now() - 3 * DAY) } });
  });

  test('gardien : seulement l’annonce pour laquelle il a été prévenu, encore ouverte, dans la fenêtre', async () => {
    const r = await request(app).get('/pawsignals0912/new-requests').set(as(sitter, 'sitter'));
    expect(r.status).toBe(200);
    const ids = r.body.requests.map((x) => x.postId);
    expect(ids).toEqual([String(pAlerted._id)]);
    expect(ids).not.toContain(String(pNotAlerted._id)); // jamais prévenu → pas « nouvelle près de toi »
    expect(ids).not.toContain(String(pClosed._id));
    expect(ids).not.toContain(String(pReserved._id));
    expect(ids).not.toContain(String(pOld._id)); // hors des 48 h
  });

  test('point FLOUTÉ (~1 km), jamais l’exact', async () => {
    const r = await request(app).get('/pawsignals0912/new-requests').set(as(sitter, 'sitter'));
    const it = r.body.requests[0];
    expect(typeof it.lat).toBe('number');
    expect(it.lat === LAT && it.lng === LNG).toBe(false);
    expect(km({ lat: LAT, lng: LNG }, it)).toBeLessThan(1.5);
  });

  test('fenêtre élargie : l’alerte d’il y a 3 jours revient avec hours=96', async () => {
    const r = await request(app).get('/pawsignals0912/new-requests?hours=96').set(as(sitter, 'sitter'));
    expect(r.body.requests.map((x) => x.postId).sort()).toEqual([String(pAlerted._id), String(pOld._id)].sort());
  });

  test('promeneur : la promenade, pas la garde ; propriétaire : rien', async () => {
    const w = await request(app).get('/pawsignals0912/new-requests').set(as(walker, 'walker'));
    expect(w.body.requests.map((x) => x.postId)).toEqual([String(pWalk._id)]);
    const o = await request(app).get('/pawsignals0912/new-requests').set(as(owner, 'owner'));
    expect(o.body.requests).toEqual([]);
  });

  test('rôle actif sans le bon service : un gardien prévenu d’une promenade ne la voit pas', async () => {
    await alertFor(pWalk, sitter, 'sitter', { personKey: `pk_cross_${sitter._id}` });
    const r = await request(app).get('/pawsignals0912/new-requests').set(as(sitter, 'sitter'));
    expect(r.body.requests.map((x) => x.postId)).not.toContain(String(pWalk._id));
  });

  test('sans session : 401', async () => {
    const r = await request(app).get('/pawsignals0912/new-requests');
    expect(r.status).toBe(401);
  });
});

describe('B — candidats autour de mon annonce', () => {
  let owner; let other; let post; let otherPost;
  let sPending; let wAccepted; let sRejected; let sArchived; let sHidden; let sNoPos; let gone; let sWithdrawn;
  const HOME = { lat: -35.02, lng: -30.03 };
  const home = (lat, lng) => ({ homeLocation: { type: 'Point', coordinates: [lng, lat], city: '', at: new Date() } });
  beforeAll(async () => {
    owner = await Owner.create({ name: 'Camille Durand', email: 'o0912b@example.org', password: PASS });
    other = await Owner.create({ name: 'Autre Proprio', email: 'o0912c@example.org', password: PASS });
    post = await mkPost(owner);
    otherPost = await mkPost(other);
    sPending = await Sitter.create({ name: 'Paula Martin', email: 's0912b@example.org', password: PASS, ...home(HOME.lat, HOME.lng) });
    wAccepted = await Walker.create({ name: 'Wendy Rossi', email: 'w0912b@example.org', password: PASS, ...home(-35.05, -30.02) });
    sRejected = await Sitter.create({ name: 'Refus Test', email: 's0912c@example.org', password: PASS, ...home(-35.01, -30.01) });
    sArchived = await Sitter.create({ name: 'Archive Test', email: 's0912d@example.org', password: PASS, ...home(-35.01, -30.01) });
    sHidden = await Sitter.create({ name: 'Cache Test', email: 's0912e@example.org', password: PASS, ...home(-35.01, -30.01), preferences: { mapVisibility: 'hidden', hideFromMap: true } });
    sNoPos = await Sitter.create({ name: 'Sans Position', email: 's0912f@example.org', password: PASS });
    sWithdrawn = await Sitter.create({ name: 'Retire Test', email: 's0912g@example.org', password: PASS, ...home(-35.01, -30.01) });
    gone = new mongoose.Types.ObjectId();
    const app0 = (extra) => Application.create({ ownerId: owner._id, postId: post._id, status: 'pending', ...extra });
    await app0({ sitterId: sPending._id });
    await app0({ walkerId: wAccepted._id, status: 'accepted' });
    await app0({ sitterId: sRejected._id, status: 'rejected' });
    await app0({ sitterId: sArchived._id, archivedAt: new Date(), archivedReason: 'test' });
    await app0({ sitterId: sHidden._id });
    await app0({ sitterId: sNoPos._id });
    await app0({ sitterId: gone }); // compte disparu
    const w = await app0({ sitterId: sWithdrawn._id });
    await Application.deleteOne({ _id: w._id }); // candidature retirée par le gardien
    await Application.create({ ownerId: other._id, postId: otherPost._id, status: 'pending', sitterId: sPending._id });
  });

  test('propriétaire : candidats pending + accepted seulement, rôle et état', async () => {
    const r = await request(app).get(`/pawsignals0912/posts/${post._id}/candidates`).set(as(owner, 'owner'));
    expect(r.status).toBe(200);
    const by = Object.fromEntries(r.body.candidates.map((c) => [c.providerId, c]));
    expect(Object.keys(by).sort()).toEqual([sPending, wAccepted, sHidden, sNoPos].map((d) => String(d._id)).sort());
    expect(by[String(sPending._id)]).toMatchObject({ role: 'sitter', status: 'pending', name: 'Paula M.' });
    expect(by[String(wAccepted._id)]).toMatchObject({ role: 'walker', status: 'accepted' });
    for (const x of [sRejected, sArchived, sWithdrawn]) expect(by[String(x._id)]).toBeUndefined();
    expect(by[String(gone)]).toBeUndefined();
  });

  test('position APPROXIMATIVE (≠ exacte, < 1,5 km) ; masqué ou sans position = liste sans point', async () => {
    const r = await request(app).get(`/pawsignals0912/posts/${post._id}/candidates`).set(as(owner, 'owner'));
    const by = Object.fromEntries(r.body.candidates.map((c) => [c.providerId, c]));
    const p = by[String(sPending._id)].location;
    expect(p).not.toBeNull();
    expect(p.lat === HOME.lat && p.lng === HOME.lng).toBe(false);
    expect(km(HOME, p)).toBeLessThan(1.5);
    expect(by[String(sHidden._id)].location).toBeNull();
    expect(by[String(sNoPos._id)].location).toBeNull();
    expect(r.body.approxKm).toBe(1);
  });

  test('chaque annonce garde SES candidats', async () => {
    const r = await request(app).get(`/pawsignals0912/posts/${otherPost._id}/candidates`).set(as(other, 'owner'));
    expect(r.body.candidates.map((c) => c.providerId)).toEqual([String(sPending._id)]);
  });

  test('un autre propriétaire, un gardien, un id inconnu : 404 (rien n’est révélé)', async () => {
    const a = await request(app).get(`/pawsignals0912/posts/${post._id}/candidates`).set(as(other, 'owner'));
    expect(a.status).toBe(404);
    const b = await request(app).get(`/pawsignals0912/posts/${post._id}/candidates`).set(as(sPending, 'sitter'));
    expect(b.status).toBe(404);
    const c = await request(app).get(`/pawsignals0912/posts/${new mongoose.Types.ObjectId()}/candidates`).set(as(owner, 'owner'));
    expect(c.status).toBe(404);
    const d = await request(app).get('/pawsignals0912/posts/pas-un-id/candidates').set(as(owner, 'owner'));
    expect(d.status).toBe(404);
  });

  test('candidat qui se retire : il disparaît au prochain chargement', async () => {
    await Application.deleteOne({ postId: post._id, sitterId: sNoPos._id });
    const r = await request(app).get(`/pawsignals0912/posts/${post._id}/candidates`).set(as(owner, 'owner'));
    expect(r.body.candidates.map((c) => c.providerId)).not.toContain(String(sNoPos._id));
  });

  test('annonce supprimée : plus aucun candidat (404)', async () => {
    const tmp = await mkPost(owner);
    await Application.create({ ownerId: owner._id, postId: tmp._id, status: 'pending', sitterId: sPending._id });
    await Post.deleteOne({ _id: tmp._id });
    const r = await request(app).get(`/pawsignals0912/posts/${tmp._id}/candidates`).set(as(owner, 'owner'));
    expect(r.status).toBe(404);
  });
});

test('règle de service par rôle (pure)', () => {
  const f = require('../src/routes/pawSignals0912').serviceFitsRole0912;
  expect(f(['dog_walking'], 'walker')).toBe(true);
  expect(f(['pet_sitting'], 'walker')).toBe(false);
  expect(f(['pet_sitting'], 'sitter')).toBe(true);
  expect(f(['dog_walking'], 'sitter')).toBe(false);
  expect(f(['dog_walking'], 'owner')).toBe(false);
  expect(H).toBe(3600000);
});
