// 27/12/2026 (SAM, ordre écrit de Daniel : « on commence par l'app obligatoire, et s'il commence par hasard par le site
// il faut finir sur l'app sinon ce n'est pas validé ») — une demande créée depuis le SITE est enregistrée mais hors
// ligne ; elle passe en ligne (gardiens prévenus) à la première requête de l'APP avec ce compte.
// VRAIE base Mongo en mémoire, vrai createPost, zone fictive (lat −35 / lng −30), aucun réseau, aucun e-mail réel.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
process.env.POSTAL_GEOCODE = 'off';
process.env.AD_LEAD_ACCOUNT_AT_CLICK_1711 = 'on';

const mockPush = jest.fn(async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] }));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: (m) => mockPush(m) }) }));
jest.mock('../src/sockets/emitter', () => ({ emitToUser: jest.fn(), isUserOnline: () => false }));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
const MAILS = [];
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async (to, subject, text, html) => { MAILS.push({ to, subject, text, html }); return { messageId: 'capté' }; }), sendTemplatedEmail: jest.fn(async () => ({})) };
});
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));
jest.mock('../src/utils/geocodeCity', () => ({
  baseCityName: (c) => String(c || ''), geocodeCity: jest.fn(async () => null), peekCity: () => undefined, warmCities: () => {}, ensureAnchorsLoaded: async () => {},
}));

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const WEB = { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1', 'x-app-version': 'web' };
const APP = { 'user-agent': 'Dart/3.5 (dart:io)', 'x-app-version': '23.1.640+675', 'x-app-platform': 'ios' };
const D = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const mockRes = () => { const res = {}; res.statusCode = 200; res.status = jest.fn((c) => { res.statusCode = c; return res; }); res.json = jest.fn((b) => { res.body = b; return res; }); return res; };

let mongo; let app; let Post; let Owner; let Sitter; let Notification; let AdLead; let postController; let appOnly; let mail;
let ownerId; let sitterId;

const publish = async (headers, over = {}) => {
  const res = mockRes();
  await postController.createPost({
    user: { id: String(ownerId), role: 'owner' }, headers: headers || {},
    body: { body: 'Garde de Rex', serviceTypes: ['pet_sitting'], startDate: `${D(20)}T09:00:00.000Z`, endDate: `${D(22)}T09:00:00.000Z`, location: { city: 'Zone test', lat: -35, lng: -30 }, ...over },
  }, res);
  await wait(400); // l'alerte et l'e-mail suivent la réponse
  return res;
};
const sitterAlerts = () => Notification.countDocuments({ recipientId: sitterId });
const ownerBells = (id = ownerId) => Notification.countDocuments({ recipientId: id, type: 'post_published_617' });
const untilAlerts = async (n) => { for (let i = 0; i < 40 && (await sitterAlerts()) < n; i += 1) await wait(100); }; // eslint-disable-line no-await-in-loop

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Post = require('../src/models/Post'); Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter');
  Notification = require('../src/models/Notification'); AdLead = require('../src/models/AdLead2210');
  postController = require('../src/controllers/postController');
  appOnly = require('../src/utils/appOnly2712');
  mail = require('../src/services/appOnlyMail2712');
  ownerId = (await Owner.collection.insertOne({ name: 'Nicola', firstName: 'Nicola', email: 'nicola-app2712@example.test', appLocale: 'fr', language: 'fr', country: 'FR', status: 'active', verified: true, fcmTokens: ['tok-owner-2712'], location: { type: 'Point', coordinates: [-30, -35], city: 'Zone test' }, createdAt: new Date() })).insertedId;
  sitterId = (await Sitter.collection.insertOne({ name: 'Ines', email: 'ines-app2712@example.test', status: 'active', verified: true, location: { type: 'Point', coordinates: [-30.01, -35.01], city: 'Zone test' } })).insertedId;
  app = express();
  app.use(express.json());
  app.use('/ad-leads', require('../src/routes/adLeads2210'));
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => {
  await Post.deleteMany({}); await Notification.deleteMany({}); await AdLead.deleteMany({});
  // registre « déjà prévenu pour cette demande » (une fois par annonce et par personne) : vidé entre deux tests
  for (const name of mongoose.modelNames()) if (/alert/i.test(name)) await mongoose.model(name).deleteMany({}); // eslint-disable-line no-await-in-loop
  MAILS.length = 0; mockPush.mockClear(); appOnly._resetForTest();
  require('../src/routes/adLeadsSite3110')._resetForTest(); require('../src/routes/demandeCode0811')._resetForTest();
  delete process.env.APP_ONLY_PUBLISH_2712;
});

test('règle pure : seul un vrai navigateur attend l\'app ; app, scripts et coupe-circuit publient comme avant', () => {
  expect(appOnly.mustWait({ headers: WEB })).toBe(true);
  expect(appOnly.mustWait({ headers: APP })).toBe(false);
  expect(appOnly.mustWait({ headers: {} })).toBe(false); // nos scripts, les tests
  expect(appOnly.mustWait({ headers: { 'user-agent': 'python-urllib/3.12' } })).toBe(false);
  expect(appOnly.mustWait({ headers: {}, origin2712: 'web' })).toBe(true); // origine posée par publishLead
  expect(appOnly.mustWait({ headers: WEB, origin2712: 'app' })).toBe(false);
  expect(appOnly.mustWait({ headers: WEB }, { APP_ONLY_PUBLISH_2712: 'off' })).toBe(false);
  expect(appOnly.isWaiting({ hidden: true, hiddenWhy2712: 'app' })).toBe(true);
  expect(appOnly.isWaiting({ hidden: true, hiddenWhy2712: '' })).toBe(false); // masquée par la modération : jamais touchée
});

test('demande créée depuis le SITE : enregistrée, hors ligne, aucun gardien prévenu, e-mail « ouvre l\'app » une fois', async () => {
  const res = await publish(WEB);
  expect(res.statusCode).toBe(201);
  expect(res.body.appRequired).toBe(true);
  expect(res.body.notified).toBeUndefined();
  expect(res.body.post.appPending2712).toBe(true);
  const p = await Post.findById(res.body.post.id).lean();
  expect(p.hidden).toBe(true);
  expect(p.hiddenWhy2712).toBe('app');
  expect(p.appPending2712At).toBeTruthy();
  expect(await sitterAlerts()).toBe(0);
  expect(await ownerBells()).toBe(0); // pas de « Ta demande est publiée » : elle ne l'est pas
  expect(await Post.countDocuments({ postType: 'request', hidden: { $ne: true } })).toBe(0); // absente de toutes les listes
  const m = MAILS.filter((x) => x.to === 'nicola-app2712@example.test');
  expect(m).toHaveLength(1);
  expect(m[0].subject).toBe('Nicola, dernière étape : ouvre l\'app pour mettre ta demande en ligne');
  expect(m[0].text).toContain('https://www.hopetsit.com/open');
  expect(m[0].text).not.toMatch(/\bvous\b/i);
  expect((await Post.findById(p._id).lean()).appMail2712At).toBeTruthy();
});

test('lecture : son propriétaire la lit (appPending2712), tout autre lecteur reçoit 404', async () => {
  const res = await publish(WEB);
  const id = res.body.post.id;
  const mine = mockRes();
  await postController.getPostById({ params: { id }, user: { id: String(ownerId), role: 'owner' }, headers: WEB, query: {} }, mine);
  expect(mine.statusCode).toBe(200);
  const other = mockRes();
  await postController.getPostById({ params: { id }, user: { id: String(sitterId), role: 'sitter' }, headers: APP, query: {} }, other);
  expect(other.statusCode).toBe(404);
});

test('première requête de l\'APP avec ce compte : demande en ligne, gardien prévenu, propriétaire prévenu ; jamais deux fois', async () => {
  const res = await publish(WEB);
  const id = res.body.post.id;
  appOnly.onAppActivity(String(ownerId));
  await untilAlerts(1);
  const p = await Post.findById(id).lean();
  expect(p.hidden).toBe(false);
  expect(p.hiddenWhy2712).toBe('');
  expect(p.appActivated2712At).toBeTruthy();
  expect(await sitterAlerts()).toBe(1);
  for (let i = 0; i < 30 && (await ownerBells()) < 1; i += 1) await wait(100); // eslint-disable-line no-await-in-loop
  expect(await ownerBells()).toBe(1);
  appOnly.onAppActivity(String(ownerId));
  appOnly.onAppActivity(String(ownerId));
  await wait(500);
  expect(await sitterAlerts()).toBe(1);
  expect(appOnly._waitingForTest().size).toBe(0);
}, 20000);

test('après un redémarrage du serveur (registre vide), la requête de l\'app retrouve la demande en attente dans la base', async () => {
  const res = await publish(WEB);
  appOnly._resetForTest();
  appOnly.onAppActivity(String(ownerId));
  await untilAlerts(1);
  expect((await Post.findById(res.body.post.id).lean()).hidden).toBe(false);
  expect(await sitterAlerts()).toBe(1);
}, 20000);

test('une demande masquée par la MODÉRATION n\'est jamais remise en ligne par l\'app', async () => {
  const res = await publish(APP);
  await Post.updateOne({ _id: res.body.post.id }, { $set: { hidden: true, bannedAt: new Date(), bannedReason: 'essai' } });
  const done = await appOnly.activateOwner(String(ownerId));
  expect(done).toHaveLength(0);
  expect((await Post.findById(res.body.post.id).lean()).hidden).toBe(true);
});

test('ZOE 27/12 — masquée par la modération PENDANT qu\'elle attend l\'app : l\'app ne la remet pas en ligne', async () => {
  const res = await publish(WEB);
  const id = res.body.post.id;
  // ce que fait POST /admin/posts/:id/ban sans notre correctif : hidden + bannedAt, l'étiquette « app » reste
  await Post.updateOne({ _id: id }, { $set: { hidden: true, bannedAt: new Date(), bannedReason: 'essai' } });
  expect(appOnly.isWaiting(await Post.findById(id).lean())).toBe(false);
  expect(await appOnly.activateOwner(String(ownerId))).toHaveLength(0);
  appOnly.onAppActivity(String(ownerId));
  await wait(400);
  const p = await Post.findById(id).lean();
  expect(p.hidden).toBe(true);
  expect(p.bannedAt).toBeTruthy();
  expect(await sitterAlerts()).toBe(0);
});

test('ZOE 27/12 — GET /posts lu par un gardien : jamais la demande qui attend l\'app ; son propriétaire la voit dans « Mes annonces »', async () => {
  const res = await publish(WEB);
  const id = res.body.post.id;
  const asSitter = mockRes();
  await postController.listPosts({ query: {}, user: { id: String(sitterId), role: 'sitter' }, headers: APP }, asSitter);
  expect((asSitter.body.posts || []).map((x) => String(x.id || x._id))).not.toContain(id);
  const guest = mockRes();
  await postController.listPosts({ query: { ownerId: String(ownerId) }, headers: WEB }, guest);
  expect((guest.body.posts || []).map((x) => String(x.id || x._id))).not.toContain(id);
  const mine = mockRes();
  await postController.listPosts({ query: { ownerId: String(ownerId) }, user: { id: String(ownerId), role: 'owner' }, headers: WEB }, mine);
  expect((mine.body.posts || []).map((x) => String(x.id || x._id))).toContain(id);
  // l'app construit « Mes annonces » avec GET /posts SANS ownerId : le propriétaire y garde la sienne ; un AUTRE propriétaire, non
  const mineApp = mockRes();
  await postController.listPosts({ query: {}, user: { id: String(ownerId), role: 'owner' }, headers: WEB }, mineApp);
  expect((mineApp.body.posts || []).map((x) => String(x.id || x._id))).toContain(id);
  const otherOwner = mockRes();
  await postController.listPosts({ query: {}, user: { id: String(new mongoose.Types.ObjectId()), role: 'owner' }, headers: APP }, otherOwner);
  expect((otherOwner.body.posts || []).map((x) => String(x.id || x._id))).not.toContain(id);
  // en ligne : le gardien la voit
  await appOnly.activateOwner(String(ownerId));
  const after = mockRes();
  await postController.listPosts({ query: {}, user: { id: String(sitterId), role: 'sitter' }, headers: APP }, after);
  expect((after.body.posts || []).map((x) => String(x.id || x._id))).toContain(id);
}, 20000);

test('ZOE 27/12 — même demande renvoyée deux fois depuis le site : UNE demande en attente, UN e-mail, même réponse « ouvre l\'app »', async () => {
  const a = await publish(WEB);
  const b = await publish(WEB);
  expect(b.statusCode).toBe(201);
  expect(b.body.appRequired).toBe(true);
  expect(b.body.existing).toBe(true);
  expect(b.body.post.id).toBe(a.body.post.id);
  expect(await Post.countDocuments({ ownerId })).toBe(1);
  expect(MAILS.filter((x) => /dernière étape/.test(x.subject))).toHaveLength(1);
  // la même demande renvoyée par l'APP : refus de doublon habituel (409), et la demande en attente passe en ligne
  const c = await publish(APP);
  expect(c.statusCode).toBe(409);
  await appOnly.activateOwner(String(ownerId));
  expect(await Post.countDocuments({ ownerId, hidden: { $ne: true } })).toBe(1);
}, 20000);

test('demande créée depuis l\'APP ou par un script : en ligne tout de suite, comme avant', async () => {
  const a = await publish(APP);
  expect(a.statusCode).toBe(201);
  expect(a.body.appRequired).toBeUndefined();
  expect(a.body.notified).toBe(1);
  expect((await Post.findById(a.body.post.id).lean()).hidden).toBe(false);
  await Post.deleteMany({}); await Notification.deleteMany({});
  const s = await publish({}, { startDate: `${D(30)}T09:00:00.000Z`, endDate: `${D(31)}T09:00:00.000Z` });
  expect(s.body.appRequired).toBeUndefined();
  expect((await Post.findById(s.body.post.id).lean()).hidden).toBe(false);
  expect(MAILS.filter((x) => /dernière étape/.test(x.subject))).toHaveLength(0); // aucun e-mail « ouvre l'app »
}, 20000);

test('coupe-circuit APP_ONLY_PUBLISH_2712=off : le site publie de nouveau tout de suite', async () => {
  process.env.APP_ONLY_PUBLISH_2712 = 'off';
  const res = await publish(WEB);
  expect(res.body.appRequired).toBeUndefined();
  expect(res.body.notified).toBe(1);
  expect((await Post.findById(res.body.post.id).lean()).hidden).toBe(false);
}, 20000);

describe('demande rapide du site (POST /ad-leads/site) puis lien de l\'e-mail', () => {
  const email = 'lea.app2712@example.test';
  const BASE = { email, firstName: 'Léa', service: 'garde', animal: 'chat', city: 'Zone test', postalCode: '75015', lat: -35, lng: -30, country: 'FR', lang: 'fr', startDate: D(10), endDate: D(12), campaign: 'paris_owners', page: '/demande' };
  const proof = () => require('../src/utils/emailProof1711').signEmailProof(email);
  const site = (body, h = WEB) => request(app).post('/ad-leads/site').set(h).send(body);

  test('boîte prouvée sur le SITE : compte vérifié, demande enregistrée hors ligne, `appRequired` + lien qui ouvre l\'app, e-mail « ouvre l\'app »', async () => {
    const r = await site({ ...BASE, emailProof: proof() }).expect(200);
    expect(r.body.appRequired).toBe(true);
    expect(r.body.published).toBe(false);
    expect(r.body.notified).toBeUndefined();
    expect(r.body.token).toBeTruthy();
    const lead = await AdLead.findOne({ email }).lean();
    expect(r.body.appLink).toBe(`https://www.hopetsit.com/app/demande?l=${lead._id}&next=%2Fposts`);
    expect(lead.confirmedAt).toBeTruthy();
    const p = await Post.findById(lead.postId).lean();
    expect(p.hidden).toBe(true);
    expect(p.hiddenWhy2712).toBe('app');
    expect((await Owner.findOne({ email })).verified).toBe(true);
    expect(await sitterAlerts()).toBe(0);
    await wait(300);
    const m = MAILS.filter((x) => x.to === email && /dernière étape/.test(x.subject));
    expect(m).toHaveLength(1);
    expect(m[0].text).toContain(`/app/demande?l=${lead._id}&next=%2Fposts`);

    // Le résumé lu par la page : confirmée, mais en attente de l'app.
    const g = await request(app).get(`/ad-leads/${lead._id}`).set(WEB).expect(200);
    expect(g.body.confirmed).toBe(true);
    expect(g.body.appPending).toBe(true);

    // Le lien ouvert dans un NAVIGATEUR ne publie pas : la page dira « ouvre l'app ».
    const w = await request(app).post(`/ad-leads/${lead._id}/confirm`).set(WEB).send({}).expect(200);
    expect(w.body.appRequired).toBe(true);
    expect((await Post.findById(lead.postId).lean()).hidden).toBe(true);
    expect(await sitterAlerts()).toBe(0);

    // Le lien ouvert par l'APP (ce que fait l'app 647 → 675) : en ligne, gardien prévenu, session.
    const a = await request(app).post(`/ad-leads/${lead._id}/confirm`).set(APP).send({}).expect(200);
    expect(a.body.appRequired).toBeUndefined();
    expect(a.body.token).toBeTruthy();
    expect(a.body.postId).toBe(String(lead.postId));
    expect(a.body.notified).toBe(1);
    const p2 = await Post.findById(lead.postId).lean();
    expect(p2.hidden).toBe(false);
    await untilAlerts(1);
    expect(await sitterAlerts()).toBe(1);
    const g2 = await request(app).get(`/ad-leads/${lead._id}`).set(WEB).expect(200);
    expect(g2.body.appPending).toBeUndefined();
  }, 30000);

  test('même formulaire envoyé par l\'APP (publier d\'abord) : en ligne tout de suite', async () => {
    const r = await site({ ...BASE, emailProof: proof(), page: 'app' }, APP).expect(200);
    expect(r.body.appRequired).toBeUndefined();
    expect(r.body.published).toBe(true);
    const lead = await AdLead.findOne({ email }).lean();
    expect((await Post.findById(lead.postId).lean()).hidden).toBe(false);
  }, 20000);

  test('demande commencée sur le site, puis même formulaire renvoyé par l\'APP : la demande en attente passe en ligne (pas de doublon)', async () => {
    await site({ ...BASE, emailProof: proof() }).expect(200);
    const lead = await AdLead.findOne({ email }).lean();
    const r = await site({ ...BASE, emailProof: proof(), page: 'app' }, APP).expect(200);
    expect(r.body.existing).toBe(true);
    expect(r.body.appRequired).toBeUndefined();
    expect(await Post.countDocuments({ ownerId: lead.ownerId })).toBe(1);
    expect((await Post.findById(lead.postId).lean()).hidden).toBe(false);
  }, 20000);

  test('ZOE 27/12 — demande en attente, formulaire renvoyé SANS preuve : `appRequired` (jamais « en ligne »), aucun lien secret, aucune session', async () => {
    await site({ ...BASE, emailProof: proof() }).expect(200);
    const r = await site(BASE).expect(200);
    expect(r.body.existing).toBe(true);
    expect(r.body.appRequired).toBe(true);
    expect(r.body.appLink).toBeUndefined();
    expect(r.body.token).toBeUndefined();
    const lead = await AdLead.findOne({ email }).lean();
    expect(r.body.id).not.toBe(String(lead._id)); // identifiant de page, jamais le secret de l'e-mail
  }, 20000);

  test('ZOE 27/12 — e-mail « confirme » accordé à la règle : plus de « rien à installer » ni de « un clic pour publier »', async () => {
    await site(BASE).expect(202);
    const m = MAILS.filter((x) => x.to === email)[0];
    // compte neuf : « un clic pour confirmer ta demande » ; compte déjà là (créé par un test d'avant) : « confirme ta demande »
    expect(m.subject).toMatch(/^Léa, (un clic pour confirmer|confirme) ta demande$/);
    expect(m.text).toContain('Confirmer ma demande : https://www.hopetsit.com/app/demande?l=');
    expect(m.text).toContain('ouvre l\'app HoPetSit');
    expect(m.text).toContain('1. Tu ouvres l\'app HoPetSit (gratuite) : ta demande passe en ligne.');
    expect(m.text).not.toMatch(/Rien à installer|pour publier ta demande\b.*clic|Confirmer et publier/);
    expect(m.text).not.toMatch(/\bvous\b/i);
  }, 20000);

  test('brouillon sans preuve : l\'e-mail « confirme » pointe vers /app/demande ; l\'APP le publie elle-même, en ligne', async () => {
    const r = await site(BASE).expect(202);
    expect(r.body.pending).toBe(true);
    const lead = await AdLead.findOne({ email }).lean();
    const m = MAILS.filter((x) => x.to === email);
    expect(m).toHaveLength(1);
    expect(m[0].text).toContain(`https://www.hopetsit.com/app/demande?l=${lead._id}&utm_source=site`);
    // Résumé : le navigateur lit « pas confirmée » (la page demande le clic) ; l'app lit « confirmée » pour publier seule.
    expect((await request(app).get(`/ad-leads/${lead._id}`).set(WEB).expect(200)).body.confirmed).toBe(false);
    expect((await request(app).get(`/ad-leads/${lead._id}`).set(APP).expect(200)).body.confirmed).toBe(true);
    const a = await request(app).post(`/ad-leads/${lead._id}/confirm`).set(APP).send({}).expect(200);
    expect(a.body.appRequired).toBeUndefined();
    expect(a.body.postId).toMatch(/^[a-f0-9]{24}$/);
    const p = await Post.findById(a.body.postId).lean();
    expect(p.hidden).toBe(false);
    expect((await Owner.findOne({ email })).verified).toBe(true);
    expect(MAILS.filter((x) => /dernière étape/.test(x.subject))).toHaveLength(0);
  }, 20000);
});

describe('e-mail et rappel', () => {
  test('textes : 9 langues complètes, bouton, tutoiement en français', () => {
    expect([...mail.LANGS].sort()).toEqual(['de', 'en', 'es', 'fr', 'it', 'ja', 'ko', 'pl', 'pt']);
    for (const l of mail.LANGS) {
      const t = mail.T[l];
      for (const k of ['intro', 'introRemind', 'cta', 'why', 'foot', 'sign']) expect(typeof t[k] === 'string' && t[k].length > 3).toBe(true);
      expect(t.steps).toHaveLength(3);
      const m = mail.buildMail({ lang: l, firstName: 'Ana', link: 'https://www.hopetsit.com/open' });
      expect(m.subject).toContain('Ana');
      expect(m.html).toContain('href="https://www.hopetsit.com/open"');
      expect(m.text).toContain('https://www.hopetsit.com/open');
    }
    expect(mail.buildMail({ lang: 'fr', firstName: '', link: 'x' }).subject).toBe('Dernière étape : ouvre l\'app pour mettre ta demande en ligne');
    expect(mail.buildMail({ lang: 'zz', firstName: '', link: 'x' }).subject).toMatch(/^Last step/);
    expect(mail.appLinkFor(null)).toBe('https://www.hopetsit.com/open');
  });

  test('UN rappel à +24 h si la demande attend toujours, jamais avant, jamais deux fois, jamais une fois en ligne', async () => {
    const res = await publish(WEB);
    const id = res.body.post.id;
    const midi = (h) => { const d = new Date(Date.now() + h * 3600000); d.setUTCHours(11, 0, 0, 0); return d; };
    expect((await mail.runReminders({ now: new Date() })).sent).toBe(0); // trop tôt
    const r1 = await mail.runReminders({ now: midi(49) });
    expect(r1.sent).toBe(1);
    const m = MAILS.filter((x) => /attend toujours/.test(x.subject));
    expect(m).toHaveLength(1);
    expect((await mail.runReminders({ now: midi(73) })).sent).toBe(0);
    expect(MAILS.filter((x) => /attend toujours/.test(x.subject))).toHaveLength(1);
    await Post.updateOne({ _id: id }, { $set: { appRemind2712At: null } });
    await appOnly.activateOwner(String(ownerId));
    expect((await mail.runReminders({ now: midi(49) })).examined).toBe(0); // en ligne : plus rien
  }, 20000);
});
