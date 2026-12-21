// 21/12/2026 (ADA, refonte admin V4, lot 2) — décisions de modération avec motif, historique gardé, paiement du
// contrôle d'identité séparé de la décision, désabonnements e-mail comptés à part des suppressions de compte.
// Vraie base Mongo en mémoire, vraies routes ; seule l'authentification est simulée.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, res, next) => {
    const id = req.headers['x-test-user'];
    if (!id) return res.status(401).json({ error: 'auth' });
    req.user = { id, role: req.headers['x-test-role'] || 'owner' };
    return next();
  },
  requireRole: (...roles) => (req, res, next) => (roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'forbidden' })),
  optionalAuth: (req, res, next) => next(),
}));
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => ({ ok: true })) }));
const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const ADMIN = { 'x-test-user': 'admin1', 'x-test-role': 'admin' };
let mongo; let app; let Owner; let Sitter; let Walker; let Post;
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker'); Post = require('../src/models/Post');
  app = express(); app.use(express.json()); app.use('/admin', require('../src/routes/adminRoutes'));
}, 60000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });

describe('déblocage d\'un profil', () => {
  test('sans motif → 400, le profil reste bloqué ; avec motif → débloqué', async () => {
    const id = (await Sitter.collection.insertOne({ name: 'Bloqué', email: 'bloque2112@example.org', status: 'banned', banReason: 'spam', bannedAt: new Date() })).insertedId;
    const r1 = await request(app).post(`/admin/users/${id}/unblock`).set(ADMIN).send({ role: 'sitter' });
    expect(r1.status).toBe(400); expect(r1.body.code).toBe('REASON_REQUIRED');
    expect((await Sitter.findById(id).lean()).status).toBe('banned');
    const r2 = await request(app).post(`/admin/users/${id}/unblock`).set(ADMIN).send({ role: 'sitter', reason: 'abc' });
    expect(r2.status).toBe(400);
    const r3 = await request(app).post(`/admin/users/${id}/unblock`).set(ADMIN).send({ role: 'sitter', reason: 'Erreur de modération vérifiée' });
    expect(r3.status).toBe(200);
    expect((await Sitter.findById(id).lean()).status).toBe('active');
  });
  test('non-admin refusé', async () => {
    await request(app).post('/admin/users/000000000000000000000000/unblock').set({ 'x-test-user': 'u', 'x-test-role': 'owner' }).send({ reason: 'xxxxxx' }).expect(403);
  });
});

describe('annonces : masquer / remettre en ligne', () => {
  test('raison obligatoire et historique conservé dans la liste', async () => {
    const o = (await Owner.collection.insertOne({ name: 'Proprio', email: 'proprio2112@example.org' })).insertedId;
    const id = (await Post.collection.insertOne({ ownerId: o, postType: 'request', body: 'Texte', hidden: false, createdAt: new Date(), updatedAt: new Date() })).insertedId;
    expect((await request(app).post(`/admin/posts/${id}/ban`).set(ADMIN).send({})).status).toBe(400);
    expect((await Post.findById(id).lean()).hidden).toBe(false);
    expect((await request(app).post(`/admin/posts/${id}/ban`).set(ADMIN).send({ reason: 'Coordonnées' })).status).toBe(200);
    expect((await request(app).post(`/admin/posts/${id}/unban`).set(ADMIN).send({})).status).toBe(400);
    expect((await Post.findById(id).lean()).hidden).toBe(true);
    expect((await request(app).post(`/admin/posts/${id}/unban`).set(ADMIN).send({ reason: 'Texte corrigé' })).status).toBe(200);
    const p = await Post.findById(id).lean();
    expect(p.hidden).toBe(false);
    expect(p.moderationNote).toMatch(/masquée : Coordonnées/);
    expect(p.moderationNote).toMatch(/remise en ligne : Texte corrigé/);
    const list = await request(app).get('/admin/posts?status=all&limit=20').set(ADMIN).expect(200);
    expect(list.body.posts.find((x) => x.id === String(id)).moderationNote).toMatch(/remise en ligne/);
  });
});

describe('identité et désinscriptions', () => {
  test('le paiement du contrôle est renvoyé à part de la décision', async () => {
    const paid = new Date('2026-12-20T10:00:00Z');
    await Sitter.collection.insertOne({ name: 'Kyc', email: 'kyc2112@example.org', kycStatus: 'pending_verification', kycPaidAt: paid });
    const r = await request(app).get('/admin/identity-verifications?status=pending').set(ADMIN).expect(200);
    const v = r.body.verifications.find((x) => x.email === 'kyc2112@example.org');
    expect(v.status).toBe('pending');
    expect(new Date(v.kycPaidAt).toISOString()).toBe(paid.toISOString());
  });
  test('désabonnés des e-mails comptés à part des comptes supprimés', async () => {
    await Walker.collection.insertOne({ name: 'Désabonné', email: 'optout2112@example.org', marketingOptOut: true });
    await Owner.collection.insertOne({ name: 'Désabonnée', email: 'optout2112b@example.org', marketingOptOut: true });
    const r = await request(app).get('/admin/account-deletions').set(ADMIN).expect(200);
    expect(r.body.optOut).toMatchObject({ walkers: 1, owners: 1, profiles: 2 });
    expect(r.body.total).toBe(0);
  });
});
