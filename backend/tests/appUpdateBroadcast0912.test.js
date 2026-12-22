// 09/12/2026 — Daniel : « envoie un message sur toute l'app de mettre à jour l'app » + « fais les 2 » (push + e-mail).
// VRAI routeur admin, base Mongo en mémoire, VRAI sendNotification (Firebase et e-mail simulés). Prouve :
// une seule fois par PERSONNE (3 profils du même e-mail = 1 envoi), seulement l'app sur un build < 660,
// jamais un compte test / équipe / banni, pas d'e-mail à un désabonné (push seul), et un 2e envoi ne renvoie rien.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, res, next) => {
    const id = req.headers['x-test-user'];
    if (!id) return res.status(401).json({ error: 'auth' });
    req.user = { id, role: req.headers['x-test-role'] || 'owner' };
    return next();
  },
  requireRole: (...roles) => (req, res, next) => (roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'forbidden' })),
  requireVerifiedEmail: (req, res, next) => next(),
  attachUserFromToken: (req, res, next) => next(),
  attachOwnerFromToken: (req, res, next) => next(),
  optionalAuth: (req, res, next) => next(),
}));
const MAILS = [];
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async (to, subject) => { MAILS.push({ to, subject }); return { messageId: 'mock' }; }), sendTemplateEmail: jest.fn(async () => ({})) };
});
const PUSHES = [];
jest.mock('../src/config/firebaseAdmin', () => ({
  messaging: () => ({
    send: jest.fn(),
    sendEachForMulticast: jest.fn(async (m) => { PUSHES.push(m); return { successCount: m.tokens.length, failureCount: 0, responses: m.tokens.map(() => ({ success: true })) }; }),
  }),
}));
jest.mock('../src/sockets', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0) }));
jest.mock('../src/sockets/emitter', () => ({
  emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0), emitToConversation: jest.fn(), emitChatMessage: jest.fn(),
  isUserOnline: jest.fn(async () => false), isConversationOpenFor: jest.fn(async () => false), touchConversationOpen: jest.fn(async () => {}),
  buildPresenceIndex: jest.fn(async () => new Map()), isIdentityOnline: jest.fn(() => false),
}));

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const ADMIN = { 'x-test-user': 'admin1', 'x-test-role': 'admin' };
const PASS = 'MotDePasseTest2711!';
const NOW = Date.now(); // les routes admin lisent l'heure réelle
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let mongo; let app; let Owner; let Sitter; let Walker;
const S = {};
const dev = (token, platform = 'ios', appBuild = 657) => ({ fcmTokens: [token], fcmDevices: [{ token, platform, appBuild, at: new Date(NOW - 3600000) }] });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  require('../src/models/LifecycleEmail');
  await Promise.all([Owner.init(), Sitter.init(), Walker.init(), require('../src/models/LifecycleEmail').init()]);
  const base = { password: PASS, city: 'Zone test', country: 'FR', currency: 'EUR', verified: true, appLocale: 'fr', acceptedTerms: true };
  // 1) propriétaire + gardien de la même personne, app 657 sur le gardien → UN envoi, au profil gardien.
  S.claireO = await Owner.create({ ...base, name: 'Claire Deux', email: 'u0912-claire@example.test' });
  S.claireS = await Sitter.create({ ...base, name: 'Claire Deux', email: 'u0912-claire@example.test', ...dev('tok-claire') });
  // 2) promeneur anglais, Android 655, désabonné du marketing → push, pas d'e-mail.
  S.optout = await Walker.create({ ...base, name: 'Ann Out', email: 'u0912-ann@example.test', appLocale: 'en', marketingOptOut: true, ...dev('tok-ann', 'android', 655) });
  // 3) déjà en 660 → rien.
  S.uptodate = await Owner.create({ ...base, name: 'Paul Ajour', email: 'u0912-paul@example.test', ...dev('tok-paul', 'ios', 660) });
  // 4) sans app → rien.
  S.noapp = await Owner.create({ ...base, name: 'Lea Sansapp', email: 'u0912-lea@example.test' });
  // 5) compte test, équipe, banni → rien.
  S.test = await Owner.create({ ...base, name: 'Test', email: 'dadaciao84+testowner@gmail.com', ...dev('tok-test') });
  S.staff = await Sitter.create({ ...base, name: 'Staff', email: 'u0912-staff@example.test', isStaff: true, ...dev('tok-staff') });
  S.banned = await Sitter.create({ ...base, name: 'Ban', email: 'u0912-ban@example.test', status: 'banned', ...dev('tok-ban') });
  app = express(); app.use(express.json());
  app.use('/admin', require('../src/routes/adminRoutes'));
}, 120000);

afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });

test('aperçu : 2 personnes à prévenir, les autres écartées avec la raison', async () => {
  const r = await request(app).get('/admin/app-update-0912/preview').set(ADMIN);
  expect(r.status).toBe(200);
  expect(r.body.toSend).toBe(2);
  expect(r.body.withEmail).toBe(1);
  expect(r.body.skipped.deja_a_jour).toBe(1);
  expect(r.body.skipped.sans_app).toBe(1);
  expect(r.body.skipped.test_ou_equipe).toBeGreaterThanOrEqual(2);
  expect(r.body.skipped.bloque).toBe(1);
  expect(PUSHES.length).toBe(0);
});

test('envoi : un push par personne, e-mail sauf désabonné, route PawMap, puis plus rien', async () => {
  const r = await request(app).post('/admin/app-update-0912/send').set(ADMIN).send({ limit: 10 });
  expect(r.status).toBe(200);
  expect(r.body.sent).toBe(2);
  expect(r.body.pushSent).toBe(2);
  await wait(300);
  const toks = PUSHES.flatMap((m) => m.tokens).sort();
  expect(toks).toEqual(['tok-ann', 'tok-claire']);
  const claire = PUSHES.find((m) => m.tokens.includes('tok-claire'));
  expect(claire.notification.title).toMatch(/Nouvelle version/);
  expect(claire.data.route).toBe('/pawmap');
  const ann = PUSHES.find((m) => m.tokens.includes('tok-ann'));
  expect(ann.notification.title).toMatch(/New HoPetSit version/);
  expect(MAILS.length).toBe(1);
  expect(MAILS[0].to).toMatch(/claire/);
  const again = await request(app).post('/admin/app-update-0912/send').set(ADMIN).send({ limit: 10 });
  expect(again.body.sent).toBe(0);
  expect(again.body.alreadySent).toBe(2);
  expect(PUSHES.length).toBe(2);
});

test('limite illisible : rien ne part', async () => {
  const r = await request(app).post('/admin/app-update-0912/send').set(ADMIN).send({ limit: 0 });
  expect(r.body.reason).toBe('bad_limit');
});

// 664 (13/12/2026, Daniel : « envoie un message dans l'app de mettre à jour l'app ») — même outil, campagne 664.
test('campagne 664 : toute app < 664 (y compris la 660), cloche + push, AUCUN e-mail, une seule fois ; la 0912 ne bloque pas', async () => {
  PUSHES.length = 0; MAILS.length = 0;
  const p = await request(app).get('/admin/app-update-0912/preview?campaign=664').set(ADMIN);
  expect(p.body.toSend).toBe(3); // Claire 657, Ann 655, Paul 660
  expect(p.body.withEmail).toBe(0);
  const r = await request(app).post('/admin/app-update-0912/send').set(ADMIN).send({ limit: 10, campaign: '664' });
  expect(r.body.sent).toBe(3);
  await wait(300);
  expect(PUSHES.flatMap((m) => m.tokens).sort()).toEqual(['tok-ann', 'tok-claire', 'tok-paul']);
  const claire = PUSHES.find((m) => m.tokens.includes('tok-claire'));
  expect(claire.notification.title).toMatch(/Mets à jour HoPetSit/);
  expect(claire.data.route).toBe('/notifications');
  expect(claire.apns.payload.aps['interruption-level']).toBeUndefined(); // jamais « urgent »
  expect(PUSHES.find((m) => m.tokens.includes('tok-ann')).notification.title).toMatch(/Update HoPetSit/);
  expect(MAILS.length).toBe(0);
  const again = await request(app).post('/admin/app-update-0912/send').set(ADMIN).send({ limit: 10, campaign: '664' });
  expect(again.body.sent).toBe(0);
});

test('campagne inconnue : rien ne part', async () => {
  const r = await request(app).post('/admin/app-update-0912/send').set(ADMIN).send({ limit: 10, campaign: 'xyz' });
  expect(r.body.reason).toBe('bad_campaign');
});

// 18/12 — Daniel : « envoyer uniquement aux Android ». Les iPhone, les comptes à jour, de test et bloqués ne reçoivent rien.
test('668-android : seulement les Android sur une ancienne version, une fois, sans e-mail', async () => {
  const d = (n, platform, build, x = {}) => Owner.create({ password: PASS, city: 'Zone test', country: 'FR', verified: true, appLocale: 'fr', acceptedTerms: true, name: n, email: `${n}@example.test`, ...dev(`tok-${n}`, platform, build), ...x });
  await d('a668', 'android', 667); await d('b668', 'android', 668); await d('c668', 'ios', 667); await d('d668', 'android', 660, { status: 'banned' });
  PUSHES.length = 0; MAILS.length = 0;
  const q = '/admin/app-update-0912/preview?campaign=668-android';
  const avant = (await request(app).get(q).set(ADMIN)).body;
  expect(avant).toMatchObject({ toSend: 2, withEmail: 0, byPlatform: { android: 2 } }); // a668 + Ann (655)
  const r = (await request(app).post('/admin/app-update-0912/send').set(ADMIN).send({ limit: 50, campaign: '668-android' })).body;
  expect(r.sent).toBe(2);
  await wait(300);
  expect(PUSHES.flatMap((m) => m.tokens).sort()).toEqual(['tok-a668', 'tok-ann']);
  expect(MAILS).toHaveLength(0);
  expect((await request(app).get(q).set(ADMIN)).body.toSend).toBe(0);
  expect((await request(app).post('/admin/app-update-0912/send').set(ADMIN).send({ limit: 50, campaign: '668-android' })).body.sent).toBe(0);
});

// 22/12 — Daniel : « Oui, ajoute-la » (notification iPhone pour la 1.70 = build 675). Les Android, les iPhone déjà en 675,
// les comptes de test et bloqués ne reçoivent rien ; le texte dit « App Store », jamais « Google Play ».
test('675-ios : seulement les iPhone sur une version plus ancienne, une fois, sans e-mail, texte App Store', async () => {
  const d = (n, platform, build, x = {}) => Owner.create({ password: PASS, city: 'Zone test', country: 'FR', verified: true, appLocale: 'fr', acceptedTerms: true, name: n, email: `${n}@example.test`, ...dev(`tok-${n}`, platform, build), ...x });
  await d('e675', 'ios', 674); await d('f675', 'ios', 675); await d('g675', 'android', 600); await d('h675', 'ios', 660, { status: 'banned' });
  PUSHES.length = 0; MAILS.length = 0;
  const q = '/admin/app-update-0912/preview?campaign=675-ios';
  const avant = (await request(app).get(q).set(ADMIN)).body;
  expect(avant).toMatchObject({ toSend: 4, withEmail: 0, byPlatform: { ios: 4 } }); // e675 + c668 (667) + Claire (657) + Paul (660)
  const r = (await request(app).post('/admin/app-update-0912/send').set(ADMIN).send({ limit: 50, campaign: '675-ios' })).body;
  expect(r.sent).toBe(4);
  await wait(300);
  expect(PUSHES.flatMap((m) => m.tokens).sort()).toEqual(['tok-c668', 'tok-claire', 'tok-e675', 'tok-paul']);
  const textes = JSON.stringify(PUSHES);
  expect(textes).toContain('App Store');
  expect(textes).not.toContain('Google Play');
  expect(MAILS).toHaveLength(0);
  expect((await request(app).get(q).set(ADMIN)).body.toSend).toBe(0);
  expect((await request(app).post('/admin/app-update-0912/send').set(ADMIN).send({ limit: 50, campaign: '675-ios' })).body.sent).toBe(0);
});
