// 27/12/2026 (SAM, « 1 oui » de Daniel) — propriétaires muets : « Tu cherches toujours ? » après 3 jours sans réponse aux
// gardiens, demande retirée des listes 48 h plus tard, remise en ligne par « Oui » ou par une vraie réponse.
// VRAIE base Mongo en mémoire, zone fictive (lat −35 / lng −30), aucun réseau, aucun e-mail réel.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

const mockPush = jest.fn(async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] }));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: (m) => mockPush(m) }) }));
jest.mock('../src/sockets/emitter', () => ({ emitToUser: jest.fn(), isUserOnline: () => false }));
const MAILS = [];
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async (to, subject, text, html) => { MAILS.push({ to, subject, text, html }); return { messageId: 'capté' }; }) };
});

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const DAY = 86400000;
let mongo; let app; let sl; let Post; let Owner; let Sitter; let Application; let Conversation; let Message; let Notification;
let ownerId; let sitterA; let sitterB;
// Midi (UTC) : il fait jour à Paris, été comme hiver.
const noon = (daysFromNow = 0) => { const d = new Date(Date.now() + daysFromNow * DAY); d.setUTCHours(11, 0, 0, 0); return d; };
const mkPost = (over = {}) => Post.collection.insertOne({
  ownerId, postType: 'request', status: 'open', hidden: false, body: 'Garde de Rex', serviceTypes: ['pet_sitting'],
  startDate: new Date(Date.now() + 20 * DAY), endDate: new Date(Date.now() + 22 * DAY), location: { city: 'Zone test', lat: -35, lng: -30 },
  createdAt: new Date(), updatedAt: new Date(), ...over,
}).then((r) => r.insertedId);
const mkApp = (postId, sitterId, daysAgo, over = {}) => Application.collection.insertOne({
  postId, ownerId, sitterId, walkerId: null, status: 'pending', archivedAt: null,
  createdAt: new Date(noon(0).getTime() - daysAgo * DAY), updatedAt: new Date(noon(0).getTime() - daysAgo * DAY), ...over,
});
const ownerWrites = async (sitterId, at) => {
  const conv = await Conversation.collection.insertOne({ ownerId, sitterId, walkerId: null, createdAt: at, updatedAt: at });
  await Message.collection.insertOne({ conversationId: conv.insertedId, senderRole: 'owner', senderId: ownerId, body: 'Bonjour, oui', type: 'text', deletedAt: null, createdAt: at, updatedAt: at });
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Post = require('../src/models/Post'); Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter');
  Application = require('../src/models/Application'); Conversation = require('../src/models/Conversation'); Message = require('../src/models/Message');
  Notification = require('../src/models/Notification');
  sl = require('../src/services/stillLooking2712');
  ownerId = (await Owner.collection.insertOne({ name: 'Camille', firstName: 'Camille', email: 'camille-muet2712@example.test', appLocale: 'fr', language: 'fr', country: 'FR', status: 'active', verified: true, fcmTokens: ['tok-2712'], createdAt: new Date() })).insertedId;
  sitterA = (await Sitter.collection.insertOne({ name: 'Ines', email: 'ines-muet2712@example.test', status: 'active', verified: true })).insertedId;
  sitterB = (await Sitter.collection.insertOne({ name: 'Lou', email: 'lou-muet2712@example.test', status: 'active', verified: true })).insertedId;
  app = express();
  app.use(express.json());
  app.use(sl.PAGE_PATH, sl.router);
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => {
  await Promise.all([Post.deleteMany({}), Application.deleteMany({}), Conversation.deleteMany({}), Message.deleteMany({}), Notification.deleteMany({})]);
  MAILS.length = 0; mockPush.mockClear(); delete process.env.STILL_LOOKING_2712;
});

describe('décision (pure)', () => {
  const now = noon(0);
  const app1 = (daysAgo, over = {}) => ({ status: 'pending', createdAt: new Date(now.getTime() - daysAgo * DAY), updatedAt: new Date(now.getTime() - daysAgo * DAY), ...over });
  test('pas de candidat, ou un candidat déjà choisi : rien', () => {
    expect(sl.decide({}, [], null, now).state).toBe('clear');
    expect(sl.decide({}, [app1(9), app1(8, { status: 'accepted' })], null, now).state).toBe('clear');
  });
  test('silence de moins de 3 jours : on attend ; 3 jours : on pose la question', () => {
    expect(sl.decide({}, [app1(2)], null, now).state).toBe('wait');
    const d = sl.decide({}, [app1(5), app1(3.1)], null, now);
    expect(d.state).toBe('ask');
    expect(d.waiting).toBe(2);
    expect(Math.round((now - d.since) / DAY)).toBe(5);
  });
  test('question posée : 48 h pour répondre, puis masquage ; déjà masquée : on ne refait rien', () => {
    expect(sl.decide({ silentAsked2712At: new Date(now.getTime() - 1 * DAY) }, [app1(6)], null, now).state).toBe('asked');
    expect(sl.decide({ silentAsked2712At: new Date(now.getTime() - 2.1 * DAY) }, [app1(6)], null, now).state).toBe('mask');
    expect(sl.decide({ silentAsked2712At: new Date(now.getTime() - 5 * DAY), silentMasked2712At: new Date(now.getTime() - 3 * DAY) }, [app1(9)], null, now).state).toBe('masked');
  });
  test('une vraie réponse (message à un candidat, ou un refus) efface tout ; un candidat arrivé APRÈS repart de sa date', () => {
    expect(sl.decide({ silentMasked2712At: new Date() }, [app1(9)], new Date(now.getTime() - 1 * DAY), now).state).toBe('clear');
    expect(sl.decide({}, [app1(9, { status: 'rejected', updatedAt: new Date(now.getTime() - 1 * DAY) }), app1(8)], null, now).state).toBe('clear');
    expect(sl.decide({}, [app1(9), app1(1)], new Date(now.getTime() - 4 * DAY), now).state).toBe('wait');
    expect(sl.decide({}, [app1(9), app1(3.5)], new Date(now.getTime() - 4 * DAY), now).state).toBe('ask');
  });
  test('« Oui » sans jamais répondre à personne : même question 7 jours plus tard, pas avant', () => {
    const yes = (d) => ({ silentAnswer2712: 'yes', silentAnswer2712At: new Date(now.getTime() - d * DAY) });
    expect(sl.decide(yes(3), [app1(12)], null, now).state).toBe('wait');
    expect(sl.decide(yes(7.1), [app1(12)], null, now).state).toBe('ask');
  });
});

test('filtre des listes, coupe-circuit, lien signé, e-mail dans les 9 langues', () => {
  expect(sl.feedFilter()).toEqual({ silentMasked2712At: { $in: [null] } });
  expect(sl.feedFilter({ STILL_LOOKING_2712: 'off' })).toEqual({});
  const a = '6b2e7dcce11985ad26a42a82'; const b = '6b2e7dcce11985ad26a42a55';
  expect(sl.token(a, b)).toMatch(/^[a-f0-9]{32}$/);
  expect(sl.token(a, b)).not.toBe(sl.token(b, a));
  expect(sl.PAGE_PATH).toBe('/price-offer/muets-2712'); // sous /price-offer : seul préfixe où app.js accepte l'origine « null »
  expect(sl.answerUrl(a, b, 'yes')).toContain(`/price-offer/muets-2712?p=${a}&o=${b}&a=yes&t=${sl.token(a, b)}`);
  // jamais la nuit : aux États-Unis l'heure de New York vaut pour tout le pays → pas avant midi là-bas (9 h à San Francisco)
  const utc = (h) => { const d = new Date('2026-12-28T00:00:00Z'); d.setUTCHours(h); return d; };
  expect(sl.quietOk(utc(14), 'US')).toBe(false); // 9 h à New York = 6 h à San Francisco
  expect(sl.quietOk(utc(18), 'US')).toBe(true); // 13 h à New York = 10 h à San Francisco
  expect(sl.quietOk(utc(9), 'FR')).toBe(true);
  expect(sl.quietOk(utc(2), 'FR')).toBe(false);
  expect([...sl.LANGS].sort()).toEqual(['de', 'en', 'es', 'fr', 'it', 'ja', 'ko', 'pl', 'pt']);
  for (const l of sl.LANGS) {
    const m = sl.buildMail({ lang: l, firstName: 'Ana', n: 3, city: 'Paris', days: 4, yesUrl: 'https://x/yes', noUrl: 'https://x/no' });
    expect(m.subject).toContain('Ana');
    expect(m.html).toContain('href="https://x/yes"');
    expect(m.html).toContain('href="https://x/no"');
    expect(m.text).toContain('https://x/no');
    for (const k of ['ask', 'yes', 'no', 'yesHint', 'noHint', 'warn', 'sign', 'pushTitle', 'yesTitle', 'yesBody', 'yesCta', 'noQ', 'noBody', 'noCta', 'noKeep', 'noDone', 'noDoneBody', 'bad', 'gone', 'booked', 'bookedBody']) expect(typeof sl.T[l][k]).toBe('string');
    expect(sl.T[l].pushBody(1).length).toBeGreaterThan(5);
  }
  const fr = sl.buildMail({ lang: 'fr', firstName: 'Camille', n: 1, city: 'Paris', days: 3, yesUrl: 'y', noUrl: 'n' });
  expect(fr.subject).toBe('Camille, tu cherches toujours quelqu\'un pour ton animal ?');
  expect(fr.text).toContain('Tu as 1 réponse pour ta demande à Paris. Elle attend depuis 3 jours.');
  expect(fr.text).not.toMatch(/\bvous\b/i);
});

test('parcours complet : question (une fois) → masquage à 48 h → réponse à un candidat → de nouveau en ligne', async () => {
  const postId = await mkPost();
  await mkApp(postId, sitterA, 5);
  await mkApp(postId, sitterB, 4);
  expect((await sl.runOnce({ now: noon(0), dryRun: true })).wouldAsk).toBe(1);
  expect(MAILS).toHaveLength(0);
  const r1 = await sl.runOnce({ now: noon(0) });
  expect(r1.asked).toBe(1);
  expect(MAILS).toHaveLength(1);
  expect(MAILS[0].to).toBe('camille-muet2712@example.test');
  expect(MAILS[0].text).toContain('Tu as 2 réponses pour ta demande à Zone test. Elles attendent depuis 5 jours.');
  expect(MAILS[0].text).toContain(sl.answerUrl(String(postId), String(ownerId), 'yes'));
  expect(MAILS[0].text).toContain(sl.answerUrl(String(postId), String(ownerId), 'no'));
  expect(await Notification.countDocuments({ recipientId: ownerId, type: sl.TYPE })).toBe(1);
  expect((await Post.findById(postId).lean()).silentAsked2712At).toBeTruthy();
  // Toujours dans les listes pendant les 48 h, et jamais de deuxième question.
  expect(await Post.countDocuments({ _id: postId, ...sl.feedFilter() })).toBe(1);
  expect((await sl.runOnce({ now: noon(1) })).asked).toBe(0);
  expect(MAILS).toHaveLength(1);
  // 48 h plus tard, sans réponse : retirée des listes des gardiens. Aucun message de plus.
  const r2 = await sl.runOnce({ now: noon(3) });
  expect(r2.masked).toBe(1);
  expect(await Post.countDocuments({ _id: postId, ...sl.feedFilter() })).toBe(0);
  expect((await Post.findById(postId).lean()).status).toBe('open'); // le propriétaire garde sa demande et ses candidats
  expect(MAILS).toHaveLength(1);
  // Le propriétaire écrit enfin à un candidat : au passage suivant, la demande est de nouveau proposée.
  await ownerWrites(sitterA, noon(3.2));
  const r3 = await sl.runOnce({ now: noon(4) });
  expect(r3.cleared).toBe(1);
  const p = await Post.findById(postId).lean();
  expect(p.silentMasked2712At).toBeNull();
  expect(p.silentAsked2712At).toBeNull();
  expect(p.silentAnswer2712).toBe('replied');
  expect(await Post.countDocuments({ _id: postId, ...sl.feedFilter() })).toBe(1);
}, 30000);

test('liste brute GET /posts (celle que lit l\'app) : une demande retirée pour silence est cachée aux gardiens et aux autres, jamais à SON propriétaire', async () => {
  const postController = require('../src/controllers/postController');
  const postId = String(await mkPost({ silentAsked2712At: new Date(Date.now() - 5 * DAY), silentMasked2712At: new Date(Date.now() - 3 * DAY) }));
  const read = async (user, query = {}) => {
    const res = {}; res.status = jest.fn(() => res); res.json = jest.fn((b) => { res.body = b; return res; });
    await postController.listPosts({ query, user, headers: {} }, res);
    return ((res.body && res.body.posts) || []).map((x) => String(x.id || x._id));
  };
  expect(await read({ id: String(sitterA), role: 'sitter' })).not.toContain(postId);
  expect(await read(undefined)).not.toContain(postId);
  expect(await read({ id: String(new mongoose.Types.ObjectId()), role: 'owner' })).not.toContain(postId);
  expect(await read({ id: String(ownerId), role: 'owner' })).toContain(postId); // « Mes annonces » de l'app : GET /posts sans ownerId
  expect(await read({ id: String(ownerId), role: 'owner' }, { ownerId: String(ownerId) })).toContain(postId);
  process.env.STILL_LOOKING_2712 = 'off'; // coupe-circuit : tout le monde la revoit
  expect(await read({ id: String(sitterA), role: 'sitter' })).toContain(postId);
}, 20000);

test('jamais la nuit, jamais un compte de test ou de l\'équipe, jamais une demande déjà réservée ou passée', async () => {
  const postId = await mkPost();
  await mkApp(postId, sitterA, 6);
  const nuit = noon(0); nuit.setUTCHours(1, 30, 0, 0);
  expect((await sl.runOnce({ now: nuit })).asked).toBe(0);
  await Owner.updateOne({ _id: ownerId }, { $set: { isStaff: true } });
  expect((await sl.runOnce({ now: noon(0) })).asked).toBe(0);
  await Owner.updateOne({ _id: ownerId }, { $set: { isStaff: false } });
  await Post.updateOne({ _id: postId }, { $set: { 'reservedBy.bookingId': new mongoose.Types.ObjectId() } });
  expect((await sl.runOnce({ now: noon(0) })).asked).toBe(0);
  await Post.updateOne({ _id: postId }, { $set: { 'reservedBy.bookingId': null, startDate: new Date(Date.now() - 5 * DAY), endDate: new Date(Date.now() - 3 * DAY) } });
  expect((await sl.runOnce({ now: noon(0) })).asked).toBe(0);
  expect(MAILS).toHaveLength(0);
}, 20000);

test('coupe-circuit STILL_LOOKING_2712=off : aucune question, et les demandes masquées redeviennent visibles', async () => {
  const postId = await mkPost({ silentAsked2712At: new Date(Date.now() - 5 * DAY), silentMasked2712At: new Date(Date.now() - 3 * DAY) });
  await mkApp(postId, sitterA, 9);
  expect(await Post.countDocuments({ _id: postId, ...sl.feedFilter() })).toBe(0);
  process.env.STILL_LOOKING_2712 = 'off';
  expect((await sl.runOnce({ now: noon(0) })).off).toBe(true);
  expect(await Post.countDocuments({ _id: postId, ...sl.feedFilter() })).toBe(1);
});

describe('lien de l\'e-mail (page publique)', () => {
  const BROWSER = { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1' };
  const link = (postId, a, t) => `${sl.PAGE_PATH}?p=${postId}&o=${ownerId}&a=${a}&t=${t || sl.token(String(postId), String(ownerId))}`;
  const form = (postId, a, t) => request(app).post(sl.PAGE_PATH).type('form').send({ p: String(postId), o: String(ownerId), a, t: t || sl.token(String(postId), String(ownerId)) });
  const masked = () => mkPost({ silentAsked2712At: new Date(Date.now() - 5 * DAY), silentMasked2712At: new Date(Date.now() - 3 * DAY) });

  test('« Oui » depuis un vrai navigateur : la demande masquée revient en ligne tout de suite, page dans la langue du compte', async () => {
    const postId = await masked();
    const r = await request(app).get(link(postId, 'yes')).set(BROWSER).expect(200);
    expect(r.text).toContain('C\'est noté : ta demande reste en ligne');
    expect(r.headers['referrer-policy']).toBe('same-origin'); // jamais « no-referrer » : le formulaire partirait avec Origin: null
    expect(r.headers['cache-control']).toBe('no-store');
    const p = await Post.findById(postId).lean();
    expect(p.silentMasked2712At).toBeNull();
    expect(p.silentAnswer2712).toBe('yes');
    expect(await Post.countDocuments({ _id: postId, ...sl.feedFilter() })).toBe(1);
  });
  test('ZOE 27/12 — un robot de messagerie qui passe sur « Oui » (HEAD, ou programme sans navigateur) n\'enregistre RIEN ; le bouton de la page, si', async () => {
    const postId = await masked();
    await request(app).head(link(postId, 'yes')).expect(200);
    const g = await request(app).get(link(postId, 'yes')).expect(200); // supertest : pas un navigateur
    expect(g.text).toContain('<form method="post"');
    expect(g.text).toContain('Oui, je cherche toujours');
    expect((await Post.findById(postId).lean()).silentMasked2712At).toBeTruthy();
    expect((await Post.findById(postId).lean()).silentAnswer2712 || '').toBe('');
    const p = await form(postId, 'yes').expect(200);
    expect(p.text).toContain('ta demande reste en ligne');
    expect((await Post.findById(postId).lean()).silentMasked2712At).toBeNull();
  });
  test('« Non » : un simple passage sur le lien ne ferme RIEN ; le bouton de la page ferme la demande', async () => {
    const postId = await mkPost();
    const g = await request(app).get(link(postId, 'no')).set(BROWSER).expect(200);
    expect(g.text).toContain('Tu as trouvé une solution ?');
    expect(g.text).toContain('<form method="post"');
    expect(g.text).toContain(`action="https://hopetsit-backend.onrender.com/api/v1${sl.PAGE_PATH}"`);
    expect(g.headers['referrer-policy']).toBe('same-origin');
    expect((await Post.findById(postId).lean()).status).toBe('open');
    const p = await form(postId, 'no').expect(200);
    expect(p.text).toContain('ta demande est retirée');
    const doc = await Post.findById(postId).lean();
    expect(doc.status).toBe('closed');
    expect(doc.closedReason).toBe('owner_found_2712');
    expect(doc.closedAt).toBeTruthy();
  });
  test('ZOE 27/12 — « Non, j\'ai trouvé » sur une demande RÉSERVÉE ou avec un candidat choisi : rien n\'est fermé (sinon elle serait effacée 48 h après)', async () => {
    const reserved = await mkPost({ reservedBy: { bookingId: new mongoose.Types.ObjectId() }, silentAsked2712At: new Date() });
    const r = await form(reserved, 'no').expect(200);
    expect(r.text).toContain('Ta demande est déjà réservée');
    const d1 = await Post.findById(reserved).lean();
    expect(d1.status).toBe('open');
    expect(d1.closedAt || null).toBeNull();
    expect(d1.silentAnswer2712).toBe('booked');
    expect(d1.silentAsked2712At).toBeNull();
    const chosen = await mkPost();
    await mkApp(chosen, sitterA, 6, { status: 'accepted' });
    await form(chosen, 'no').expect(200);
    expect((await Post.findById(chosen).lean()).status).toBe('open');
  });
  test('lien faux ou trafiqué : 400, rien ne change', async () => {
    const postId = await mkPost({ silentMasked2712At: new Date() });
    await request(app).get(link(postId, 'yes', 'a'.repeat(32))).set(BROWSER).expect(400);
    await form(postId, 'no', 'b'.repeat(32)).expect(400);
    await form(postId, 'yes', 'b'.repeat(32)).expect(400);
    const doc = await Post.findById(postId).lean();
    expect(doc.status).toBe('open');
    expect(doc.silentMasked2712At).toBeTruthy();
  });
});

// 28/12/2026 (BOB, ordre de Daniel « Oui, ajoute-la ») — « Tu as trouvé comment ? » après « Non, j'ai trouvé ».
describe('« Tu as trouvé comment ? » (28/12)', () => {
  const BROWSER = { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1' };
  const tok = (postId) => sl.token(String(postId), String(ownerId));
  const link = (postId, a) => `${sl.PAGE_PATH}?p=${postId}&o=${ownerId}&a=${a}&t=${tok(postId)}`;
  const form = (postId, extra = {}, t) => request(app).post(sl.PAGE_PATH).type('form').send({ p: String(postId), o: String(ownerId), a: 'no', t: t || tok(postId), ...extra });
  let No;
  beforeAll(() => { No = require('../src/models/StillLookingNo2712'); });
  beforeEach(async () => { await No.deleteMany({}); delete process.env.STILL_LOOKING_WHY_2812; await Owner.updateOne({ _id: ownerId }, { $set: { appLocale: 'fr', language: 'fr' } }); });
  afterAll(async () => { delete process.env.STILL_LOOKING_WHY_2812; await Owner.updateOne({ _id: ownerId }, { $set: { appLocale: 'fr', language: 'fr' } }); });

  test('après le bouton « Non » : la demande est retirée ET la page pose la question, 4 réponses en un geste', async () => {
    const postId = await mkPost();
    const p = await form(postId).expect(200);
    expect(p.text).toContain('ta demande est retirée');
    expect(p.text).toContain('Une dernière chose : tu as trouvé comment ?');
    for (const label of ['Un proche s\'en occupe', 'Sur un autre site ou une autre app', 'Avec quelqu\'un trouvé sur HoPetSit', 'Je n\'en ai plus besoin']) expect(p.text).toContain(label);
    expect((p.text.match(/name="w" value="/g) || []).length).toBe(4);
    for (const w of sl.WHYS) expect(p.text).toContain(`name="w" value="${w}"`);
    // Pas de gris : toutes les couleurs de la page sont celles de la charte (orange, encre, crème, blanc).
    const colors = [...p.text.matchAll(/#[0-9a-fA-F]{3,6}\b/g)].map((m) => m[0].toLowerCase());
    expect(colors.length).toBeGreaterThan(8);
    expect(colors.filter((c) => !['#fff5eb', '#210702', '#ffffff', '#fff', '#e53715', '#c92a12', '#6a3825'].includes(c))).toEqual([]);
    expect((await Post.findById(postId).lean()).status).toBe('closed');
    const row = await No.findOne({ postId }).lean();
    expect(row).toMatchObject({ why: '' });
    expect(row.whyAt).toBeNull();
    expect(Object.keys(row).sort()).toEqual(['_id', 'at', 'postId', 'why', 'whyAt']); // aucune donnée personnelle
  });
  test.each(['relative', 'other_site', 'hopetsit', 'no_need'])('une réponse (%s) est notée, la page remercie, et la question n\'est plus reposée', async (why) => {
    const postId = await mkPost();
    await form(postId).expect(200);
    const r = await form(postId, { w: why }).expect(200);
    expect(r.text).toContain('ta demande est retirée');
    expect(r.text).toContain('Merci pour ta réponse !');
    expect(r.text).not.toContain('tu as trouvé comment');
    expect(r.headers['cache-control']).toBe('no-store');
    const row = await No.findOne({ postId }).lean();
    expect(row.why).toBe(why);
    expect(row.whyAt).toBeTruthy();
    // Le lien « Non » de l'e-mail rouvert plus tard : plus de question.
    const again = await request(app).get(link(postId, 'no')).set(BROWSER).expect(200);
    expect(again.text).toContain('ta demande est retirée');
    expect(again.text).not.toContain('tu as trouvé comment');
  });
  test('la personne peut changer d\'avis : la dernière réponse compte, une seule ligne par demande', async () => {
    const postId = await mkPost();
    await form(postId).expect(200);
    await form(postId, { w: 'relative' }).expect(200);
    await form(postId, { w: 'hopetsit' }).expect(200);
    expect(await No.countDocuments({ postId })).toBe(1);
    expect((await No.findOne({ postId }).lean()).why).toBe('hopetsit');
  });
  test('question laissée sans réponse : le lien « Non » rouvert la repropose', async () => {
    const postId = await mkPost();
    await form(postId).expect(200);
    const again = await request(app).get(link(postId, 'no')).set(BROWSER).expect(200);
    expect(again.text).toContain('Une dernière chose : tu as trouvé comment ?');
  });
  test('raison envoyée SANS « Non » confirmé avant : traitée comme le bouton « Non » (même lien signé), raison non notée, question posée', async () => {
    const postId = await mkPost();
    const r = await form(postId, { w: 'hopetsit' }).expect(200);
    expect(r.text).toContain('Une dernière chose : tu as trouvé comment ?');
    expect((await Post.findById(postId).lean()).status).toBe('closed');
    expect((await No.findOne({ postId }).lean()).why).toBe('');
  });
  test('raison inconnue ou trafiquée : rien n\'est noté', async () => {
    const postId = await mkPost();
    await form(postId).expect(200);
    for (const w of ['autre', '<script>', 'HOPETSIT', '$ne']) await form(postId, { w }).expect(200); // eslint-disable-line no-await-in-loop
    await form(postId, { 'w[$ne]': '' }).expect(200);
    expect((await No.findOne({ postId }).lean()).why).toBe('');
  });
  test('lien faux : 400, rien n\'est noté ni fermé', async () => {
    const postId = await mkPost();
    await form(postId, { w: 'hopetsit' }, 'c'.repeat(32)).expect(400);
    expect((await Post.findById(postId).lean()).status).toBe('open');
    expect(await No.countDocuments({})).toBe(0);
    // … et le lien d'une AUTRE demande ne note rien sur celle-ci.
    const other = await mkPost(); await form(other).expect(200);
    await form(postId, { w: 'hopetsit' }, tok(other)).expect(400);
    expect(await No.countDocuments({ postId })).toBe(0);
  });
  test('demande RÉSERVÉE ou candidat choisi : ni fermeture, ni question, ni ligne', async () => {
    const reserved = await mkPost({ reservedBy: { bookingId: new mongoose.Types.ObjectId() } });
    const r = await form(reserved, { w: 'hopetsit' }).expect(200);
    expect(r.text).toContain('Ta demande est déjà réservée');
    expect(r.text).not.toContain('tu as trouvé comment');
    expect(await No.countDocuments({})).toBe(0);
  });
  test('« Oui, je cherche toujours » : jamais de question', async () => {
    const postId = await mkPost({ silentAsked2712At: new Date(), silentMasked2712At: new Date() });
    const r = await request(app).post(sl.PAGE_PATH).type('form').send({ p: String(postId), o: String(ownerId), a: 'yes', t: tok(postId), w: 'hopetsit' }).expect(200);
    expect(r.text).toContain('ta demande reste en ligne');
    expect(r.text).not.toContain('tu as trouvé comment');
    expect(await No.countDocuments({})).toBe(0);
  });
  test('la trace survit à l\'effacement de la demande (48 h après) et la raison peut encore être donnée', async () => {
    const postId = await mkPost();
    await form(postId).expect(200);
    await Post.deleteOne({ _id: postId });
    await form(postId, { w: 'other_site' }).expect(200);
    expect((await No.findOne({ postId }).lean()).why).toBe('other_site');
    const s = await sl.stats();
    expect(s.noWhy).toMatchObject({ enabled: true, confirmed: 1, other_site: 1, hopetsit: 0, relative: 0, no_need: 0, notAnswered: 0 });
  });
  test('compteurs pour l\'admin : « Non » confirmés, par raison, sans réponse', async () => {
    const ids = [await mkPost(), await mkPost(), await mkPost(), await mkPost()];
    for (const id of ids) await form(id).expect(200); // eslint-disable-line no-await-in-loop
    await form(ids[0], { w: 'hopetsit' }); await form(ids[1], { w: 'hopetsit' }); await form(ids[2], { w: 'relative' });
    expect((await sl.stats()).noWhy).toEqual({ enabled: true, confirmed: 4, relative: 1, other_site: 0, hopetsit: 2, no_need: 0, notAnswered: 1 });
  });
  test('coupe-circuit STILL_LOOKING_WHY_2812=off : « Non » marche comme avant, sans question, et rien n\'est noté comme raison', async () => {
    process.env.STILL_LOOKING_WHY_2812 = 'off';
    const postId = await mkPost();
    const r = await form(postId).expect(200);
    expect(r.text).toContain('ta demande est retirée');
    expect(r.text).not.toContain('tu as trouvé comment');
    await form(postId, { w: 'hopetsit' }).expect(200);
    expect((await No.findOne({ postId }).lean()).why).toBe('');
    expect((await sl.stats()).noWhy.enabled).toBe(false);
  });
  test('coupe-circuit général STILL_LOOKING_2712=off : la page refuse tout, rien n\'est noté', async () => {
    const postId = await mkPost();
    await form(postId).expect(200);
    process.env.STILL_LOOKING_2712 = 'off';
    await form(postId, { w: 'hopetsit' }).expect(400);
    expect((await No.findOne({ postId }).lean()).why).toBe('');
  });
  test('les 9 langues : question, 4 réponses et remerciement dans la langue du compte, sans texte vide ni balise', async () => {
    for (const lang of sl.LANGS) { // eslint-disable-line no-restricted-syntax
      await Owner.updateOne({ _id: ownerId }, { $set: { appLocale: lang, language: lang } }); // eslint-disable-line no-await-in-loop
      const postId = await mkPost(); // eslint-disable-line no-await-in-loop
      const p = await form(postId).expect(200); // eslint-disable-line no-await-in-loop
      const esc = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      expect(p.text).toContain(`<html lang="${lang}">`);
      expect(p.text).toContain(esc(sl.W[lang].q));
      for (const w of sl.WHYS) { expect(sl.W[lang][w].length).toBeGreaterThan(3); expect(sl.W[lang][w].length).toBeLessThanOrEqual(48); expect(sl.W[lang][w]).not.toMatch(/[<>{}]/); expect(p.text).toContain(esc(sl.W[lang][w])); }
      const r = await form(postId, { w: 'no_need' }).expect(200); // eslint-disable-line no-await-in-loop
      expect(r.text).toContain(esc(sl.W[lang].thanks));
      if (lang !== 'fr') expect(sl.W[lang].q).not.toBe(sl.W.fr.q);
    }
  }, 60000);
});
