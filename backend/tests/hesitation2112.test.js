// 21/12/2026 (LEO, contrat BOB « Qu'est-ce qui vous retient ? », ordre de Daniel « site et app de suite »).
// Données FICTIVES, base Mongo en mémoire, vraies routes et vrai middleware d'authentification (jetons de test).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');

const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const UA_WEB = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1';
const WEB = { 'user-agent': UA_WEB, 'x-app-version': 'web' };
const APP = { 'user-agent': 'Dart/3.5 (dart:io)', 'x-app-version': '23.1.633+673' };
const PY = { 'user-agent': 'Python-urllib/3.12' };
const H = 3600000;
const tok = (id, role) => jwt.sign({ id: String(id), role }, process.env.JWT_SECRET);
const oid = (s) => new mongoose.Types.ObjectId(s);

let mongo; let app;
let Owner; let Sitter; let Post; let Application; let Booking; let CandidatesView; let Hesitation;
const ins = async (M, doc) => String((await M.collection.insertOne(doc)).insertedId);

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Post = require('../src/models/Post');
  Application = require('../src/models/Application'); Booking = require('../src/models/Booking');
  CandidatesView = require('../src/models/CandidatesView2610'); Hesitation = require('../src/models/Hesitation2112');
  await Hesitation.init();
  app = express();
  app.use(express.json());
  app.use('/owner-signals', require('../src/routes/candidatesView2610'));
  app.use('/owner-signals', require('../src/routes/hesitation2112'));
  app.use('/admin/hesitation2112', require('../src/routes/hesitation2112').adminRouter);
  app.use('/admin/requests613', require('../src/routes/adminRequestJourney613'));
}, 60000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
afterEach(() => { delete process.env.HESITATION_2112; });

let n = 0;
/** Un propriétaire, une gardienne, une demande à venir, une candidature en attente. */
async function scene({ email, views = 0, status = 'pending', past = false } = {}) {
  n += 1;
  const owner = await ins(Owner, { name: `Claire ${n}`, email: email || `claire2112_${n}@example.org`, city: 'Paris', status: 'active', fcmTokens: [] });
  const sitter = await ins(Sitter, { name: `Hanene ${n}`, email: `hanene2112_${n}@example.org`, city: 'Paris', status: 'active' });
  const start = past ? new Date(Date.now() - 5 * 24 * H) : new Date(Date.now() + 5 * 24 * H);
  const post = await ins(Post, {
    ownerId: oid(owner), postType: 'request', body: 'Visites', serviceTypes: ['home_visit'], location: { city: 'Paris' },
    hidden: false, status: 'open', startDate: start, endDate: new Date(start.getTime() + 3 * 24 * H),
    createdAt: new Date(Date.now() - 48 * H), updatedAt: new Date(Date.now() - 48 * H),
  });
  const appl = await ins(Application, {
    postId: oid(post), ownerId: oid(owner), sitterId: oid(sitter), walkerId: null, status, bookingId: null,
    createdAt: new Date(Date.now() - 47 * H), updatedAt: new Date(Date.now() - 47 * H),
  });
  for (let i = 0; i < views; i += 1) {
    await CandidatesView.create({ postId: post, ownerId: owner, at: new Date(Date.now() - (i + 1) * 10 * 60000), channel: 'web', source: 'direct', origin: 'web' });
  }
  return { owner, sitter, post, appl };
}
const ask = (who, role, postId, headers = WEB) => request(app).get(`/owner-signals/hesitation?postId=${postId}`)
  .set({ Authorization: `Bearer ${tok(who, role)}`, ...headers });
const answer = (who, role, postId, reason, headers = WEB) => request(app).post('/owner-signals/hesitation')
  .set({ Authorization: `Bearer ${tok(who, role)}`, ...headers }).send({ postId, reason });

describe('GET /owner-signals/hesitation', () => {
  test('seuil : 2 ouvertures → non ; la 3e (réelle, via la vraie route) → oui', async () => {
    const s = await scene({ views: 2 });
    let r = await ask(s.owner, 'owner', s.post);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ ask: false });
    // 3e ouverture par la vraie route du site (> 2 min après les autres : pas fusionnée)
    expect((await request(app).post('/owner-signals/candidates-view').set({ Authorization: `Bearer ${tok(s.owner, 'owner')}`, ...WEB }).send({ postId: s.post })).status).toBe(204);
    r = await ask(s.owner, 'owner', s.post);
    expect(r.body).toEqual({ ask: true });
    // depuis l'app aussi
    expect((await ask(s.owner, 'owner', s.post, APP)).body).toEqual({ ask: true });
  });

  test('les ouvertures « script » ne comptent jamais', async () => {
    const s = await scene({ views: 2 });
    await CandidatesView.create({ postId: s.post, ownerId: s.owner, at: new Date(), channel: '', source: '', origin: 'script' });
    await CandidatesView.create({ postId: s.post, ownerId: s.owner, at: new Date(), channel: '', source: '', origin: 'script' });
    expect((await ask(s.owner, 'owner', s.post)).body).toEqual({ ask: false });
  });

  test('un script qui demande : non', async () => {
    const s = await scene({ views: 3 });
    expect((await ask(s.owner, 'owner', s.post, PY)).body).toEqual({ ask: false });
  });

  test('non-propriétaire (la gardienne, un autre propriétaire) : non', async () => {
    const s = await scene({ views: 3 });
    const other = await scene({ views: 0 });
    expect((await ask(s.sitter, 'sitter', s.post)).body).toEqual({ ask: false });
    expect((await ask(other.owner, 'owner', s.post)).body).toEqual({ ask: false });
  });

  test('autre profil de la même personne (même e-mail) : oui', async () => {
    const s = await scene({ views: 3, email: 'meme2112@example.org' });
    const sitterSame = await ins(Sitter, { name: 'Claire', email: 'meme2112@example.org', city: 'Paris', status: 'active' });
    expect((await ask(sitterSame, 'sitter', s.post)).body).toEqual({ ask: true });
  });

  test('déjà répondu : non (et la première réponse reste)', async () => {
    const s = await scene({ views: 3 });
    expect((await ask(s.owner, 'owner', s.post)).body).toEqual({ ask: true });
    expect((await answer(s.owner, 'owner', s.post, 'price')).status).toBe(204);
    expect((await answer(s.owner, 'owner', s.post, 'trust', APP)).status).toBe(204);
    const rows = await Hesitation.find({ postId: s.post }).lean();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ ownerId: s.owner, reason: 'price', channel: 'web', origin: 'web' });
    expect((await ask(s.owner, 'owner', s.post)).body).toEqual({ ask: false });
  });

  test('demande acceptée : non', async () => {
    const s = await scene({ views: 3 });
    await scene({ views: 0 });
    await Application.collection.updateOne({ _id: oid(s.appl) }, { $set: { status: 'accepted' } });
    expect((await ask(s.owner, 'owner', s.post)).body).toEqual({ ask: false });
  });

  test('réservation payée sur la demande : non', async () => {
    const s = await scene({ views: 3 });
    const sitter2 = await ins(Sitter, { name: 'Bob', email: 'bob2112@example.org', city: 'Paris', status: 'active' });
    const bk = await ins(Booking, { ownerId: oid(s.owner), sitterId: oid(sitter2), status: 'paid', paymentStatus: 'paid', paidAt: new Date() });
    await ins(Application, { postId: oid(s.post), ownerId: oid(s.owner), sitterId: oid(sitter2), walkerId: null, status: 'rejected', bookingId: oid(bk), createdAt: new Date(), updatedAt: new Date() });
    expect((await ask(s.owner, 'owner', s.post)).body).toEqual({ ask: false });
  });

  test('demande réservée (reservedBy) ou fermée : non', async () => {
    const s = await scene({ views: 3 });
    await Post.collection.updateOne({ _id: oid(s.post) }, { $set: { 'reservedBy.bookingId': new mongoose.Types.ObjectId() } });
    expect((await ask(s.owner, 'owner', s.post)).body).toEqual({ ask: false });
    const t = await scene({ views: 3 });
    await Post.collection.updateOne({ _id: oid(t.post) }, { $set: { status: 'closed' } });
    expect((await ask(t.owner, 'owner', t.post)).body).toEqual({ ask: false });
  });

  test('demande passée : non', async () => {
    const s = await scene({ views: 3, past: true });
    expect((await ask(s.owner, 'owner', s.post)).body).toEqual({ ask: false });
  });

  test('aucune candidature en attente : non', async () => {
    const s = await scene({ views: 3, status: 'rejected' });
    expect((await ask(s.owner, 'owner', s.post)).body).toEqual({ ask: false });
  });

  test('interrupteur HESITATION_2112=off : non', async () => {
    const s = await scene({ views: 3 });
    process.env.HESITATION_2112 = 'off';
    expect((await ask(s.owner, 'owner', s.post)).body).toEqual({ ask: false });
    delete process.env.HESITATION_2112;
    expect((await ask(s.owner, 'owner', s.post)).body).toEqual({ ask: true });
  });

  test('identifiant faux ou demande inconnue : non ; sans jeton : 401', async () => {
    const s = await scene({ views: 3 });
    expect((await ask(s.owner, 'owner', 'pas-un-id')).body).toEqual({ ask: false });
    expect((await ask(s.owner, 'owner', String(new mongoose.Types.ObjectId()))).body).toEqual({ ask: false });
    expect((await request(app).get(`/owner-signals/hesitation?postId=${s.post}`)).status).toBe(401);
  });
});

describe('POST /owner-signals/hesitation', () => {
  test('script ignoré, non-propriétaire ignoré, raison inconnue ignorée : toujours 204, rien écrit', async () => {
    const s = await scene({ views: 3 });
    expect((await answer(s.owner, 'owner', s.post, 'price', PY)).status).toBe(204);
    expect((await answer(s.sitter, 'sitter', s.post, 'price')).status).toBe(204);
    expect((await answer(s.owner, 'owner', s.post, 'autre')).status).toBe(204);
    expect((await answer(s.owner, 'owner', 'pas-un-id', 'price')).status).toBe(204);
    expect(await Hesitation.countDocuments({ postId: s.post })).toBe(0);
    expect((await ask(s.owner, 'owner', s.post)).body).toEqual({ ask: true });
  });

  test('la croix (dismissed) compte comme réponse : la carte ne revient plus', async () => {
    const s = await scene({ views: 3 });
    expect((await answer(s.owner, 'owner', s.post, 'dismissed', APP)).status).toBe(204);
    const row = await Hesitation.findOne({ postId: s.post }).lean();
    expect(row).toMatchObject({ reason: 'dismissed', channel: 'app', appVersion: '23.1.633+673' });
    expect((await ask(s.owner, 'owner', s.post, APP)).body).toEqual({ ask: false });
  });
});

describe('admin', () => {
  const admin = () => ({ Authorization: `Bearer ${tok(new mongoose.Types.ObjectId(), 'admin')}` });

  test('GET /admin/hesitation2112 : compteurs, prénom + ville, comptes test exclus, aucun e-mail', async () => {
    const real = await scene({ views: 3 });
    await answer(real.owner, 'owner', real.post, 'trust');
    const test = await scene({ views: 3, email: 'daniel+test2112@example.org' });
    await answer(test.owner, 'owner', test.post, 'dates');
    const r = await request(app).get('/admin/hesitation2112?days=30').set(admin());
    expect(r.status).toBe(200);
    expect(Object.keys(r.body.counts).sort()).toEqual(['dates', 'dismissed', 'price', 'searching', 'trust']);
    expect(r.body.counts.dates).toBe(0);
    const it = r.body.items.find((x) => x.postId === real.post);
    expect(it).toMatchObject({ reason: 'trust', channel: 'web', city: 'Paris' });
    expect(it.ownerName).toBe('Claire');
    expect(r.body.items.some((x) => x.postId === test.post)).toBe(false);
    expect(JSON.stringify(r.body)).not.toMatch(/example\.org/);
  });

  test('GET /admin/hesitation2112 : interdit sans rôle admin', async () => {
    const s = await scene();
    expect((await request(app).get('/admin/hesitation2112').set({ Authorization: `Bearer ${tok(s.owner, 'owner')}` })).status).toBe(403);
  });

  test('/admin/requests613/board : champ hesitation par demande', async () => {
    const s = await scene({ views: 3 });
    await answer(s.owner, 'owner', s.post, 'searching');
    const quiet = await scene({ views: 1 });
    const r = await request(app).get('/admin/requests613/board?limit=200&tz=Europe/Paris').set(admin());
    expect(r.status).toBe(200);
    const byId = Object.fromEntries(r.body.items.map((x) => [x.postId, x]));
    expect(byId[s.post].hesitation).toMatchObject({ reason: 'searching' });
    expect(byId[s.post].hesitation.at).toBeTruthy();
    expect(byId[quiet.post].hesitation).toBeNull();
  });
});
