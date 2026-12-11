// 661 (11/12/2026) — /demande (site, parcours de la pub) : le « Prix de la prestation » saisi sur le site devient le
// PRIX FIXÉ de la demande (ownerPriceFixed) quand OWNER_PRICE_661 est allumé ; éteint ou sans montant : comme avant.
// Base du fichier demandeCode0811.test.js.
// 08/11/2026 (NEO, ordre de Daniel 16 h 45) — page /demande : la demande est publiée dès que le CODE reçu par e-mail
// est tapé sur la page (POST /ad-leads/site { codeFlow } → /ad-leads/code/check). Règle du 31/10 maintenue : rien n'est
// publié sans e-mail vérifié. VRAIE base Mongo en mémoire, vrai createPost, zone fictive (lat −35 / lng −30), aucun
// réseau (POSTAL_GEOCODE=off), aucun e-mail réel (emailService simulé).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.POSTAL_GEOCODE = 'off';
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/notificationService', () => ({ createNotificationSafe: jest.fn(async () => null) }));
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => null), leadOwnerEmailLink: jest.fn(async (r, u, l) => `${l}?k=signed`) }));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn() }) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: jest.fn(async () => ({})) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));
const MAILS = [];
jest.mock('../src/services/emailService', () => ({
  sendEmail: jest.fn(async (to, subject, text, html) => { MAILS.push({ to, subject, text, html }); return { messageId: 'mock' }; }),
  sendTemplatedEmail: jest.fn(async () => ({})),
}));
jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, res, next) => { const id = req.headers['x-test-user']; if (!id) return res.status(401).json({ error: 'auth' }); req.user = { id, role: req.headers['x-test-role'] || 'owner' }; return next(); },
  requireRole: (...roles) => (req, res, next) => (roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'forbidden' })),
  optionalAuth: (req, res, next) => next(),
}));

const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let Owner; let Post; let AdLead; let VerificationCode;
const D = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const BASE = {
  email: 'lea.prix661@example.test', firstName: 'Léa', service: 'garde', animal: 'chat',
  city: 'Zone test', postalCode: '75015', lat: -35, lng: -30, country: 'FR', lang: 'fr', startDate: D(10), endDate: D(12),
  campaign: 'paris_owners', page: '/demande', codeFlow: true,
};
const site = (body) => request(app).post('/ad-leads/site').send(body);
// 30/11/2026 (ZOE) — POST /ad-leads/site rend désormais `publicId` à la page ; le lien de l'e-mail porte le SECRET (`_id`).
const lienSecret650 = async (id) => { const l = await require('../src/models/AdLead2210').findOne({ $or: [{ _id: id }, { publicId: id }] }).select('_id').lean(); return l ? l._id : id; };
const send = (id) => request(app).post('/ad-leads/code/send').send({ id });
const check = (id, code) => request(app).post('/ad-leads/code/check').send({ id, code });
const lastMail = () => MAILS[MAILS.length - 1];
const codeOf = (mail) => { const m = /\b(\d{6})\b/.exec(mail.text); return m ? m[1] : ''; };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner');
  Post = require('../src/models/Post');
  AdLead = require('../src/models/AdLead2210');
  VerificationCode = require('../src/models/VerificationCode');
  await Promise.all([Owner.init(), Post.init(), AdLead.init(), VerificationCode.init()]);
  const routes = require('../src/routes/adLeads2210');
  app = express();
  app.use(express.json());
  app.use('/ad-leads', routes);
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { require('../src/routes/adLeadsSite3110')._resetForTest(); require('../src/routes/demandeCode0811')._resetForTest(); });


const publish = async (extra, email) => {
  const r = await site({ ...BASE, email, ...extra }).expect(202);
  const mail = lastMail();
  const ok = await check(r.body.id, codeOf(mail));
  expect(ok.status).toBe(200);
  return ok.body;
};

test('OWNER_PRICE_661=on : montant + ownerPriceFixed → demande au prix fixé, réponse ownerPriceFixed, candidature au prix du propriétaire', async () => {
  process.env.OWNER_PRICE_661 = 'on';
  const out = await publish({ budget: 20, ownerPriceFixed: true }, 'a.prix661@example.test');
  expect(out.postId).toBeTruthy();
  expect(out.ownerPriceFixed).toBe(true);
  const post = await Post.findById(out.postId).lean();
  expect(post.budget).toBe(20);
  expect(post.ownerPriceFixed661).toBe(true);
  expect(require('../src/utils/ownerPrice661').fixedBase(post)).toBe(20);
});

test('montant SANS ownerPriceFixed (ancien site) → budget indicatif, pas de marqueur, réponse sans ownerPriceFixed', async () => {
  process.env.OWNER_PRICE_661 = 'on';
  const out = await publish({ budget: 20 }, 'b.prix661@example.test');
  const post = await Post.findById(out.postId).lean();
  expect(post.budget).toBe(20);
  expect(post.ownerPriceFixed661).toBe(false);
  expect(out.ownerPriceFixed).toBeUndefined();
});

test('ownerPriceFixed SANS montant → rien (ni budget ni marqueur)', async () => {
  process.env.OWNER_PRICE_661 = 'on';
  const out = await publish({ ownerPriceFixed: true }, 'c.prix661@example.test');
  const post = await Post.findById(out.postId).lean();
  expect(Number(post.budget) || 0).toBe(0);
  expect(post.ownerPriceFixed661).toBe(false);
  expect(out.ownerPriceFixed).toBeUndefined();
});

test('interrupteur ÉTEINT : le montant reste un budget indicatif et le site n’affiche pas « prix fixé »', async () => {
  process.env.OWNER_PRICE_661 = 'off';
  const out = await publish({ budget: 20, ownerPriceFixed: true }, 'd.prix661@example.test');
  const post = await Post.findById(out.postId).lean();
  expect(post.budget).toBe(20);
  expect(post.ownerPriceFixed661).toBe(false);
  expect(out.ownerPriceFixed).toBeUndefined();
});
