// 29/12/2026 (relevé du contrôle de ZOE du 29/12, constats C1 et C3) — LIENS D'E-MAIL SUR UNE DEMANDE MASQUÉE.
// Deux pages s'ouvrent par un lien signé reçu par e-mail, SANS connexion :
//   · « proposition de prix »     GET /price-offer/:token  → dates, ville, prix proposé, ce que le candidat toucherait ;
//   · « es-tu toujours libre ? »  GET /sitter-free/:token  → dates, ville.
// Elles les montraient encore au candidat après le masquage de la demande (modération, ou demande qui attend l'app),
// alors que GET /posts/by-id/:id lui répond 404 et que le résumé du fil ne la montre plus (chatContextHidden2812).
// Règle des PAGES (utils/hiddenLink2912.closedForLink2912) : demande masquée, fermée ou supprimée → la page n'affiche
// plus rien de la demande et ne propose plus de bouton : 410, « cette demande n'est plus ouverte ». Rien n'est écrit.
// Avec ou sans réservation : sur une telle demande, « Accepter » ne peut qu'échouer et un « oui » ne prévient personne.
// Une demande seulement retirée des listes pour silence garde ses pages (voulu). Les RÉPONSES (POST) ne sont pas
// touchées : ce fichier fixe aussi ce qu'elles font aujourd'hui, pour qu'un changement futur soit voulu.
// Règle de LECTURE (maskedForCandidate2912, pour l'app et les avis) : masquée ou supprimée ET aucune réservation qui
// tient — une réservation refusée, annulée ou remboursée ne garde plus l'accès (contrôle de ZOE du 29/12, L3 à L8).
//
// VRAIE base Mongo en mémoire, VRAIE application Express (src/app), vraies routes : /posts, /applications,
// /applications/:id/price-offer, /applications/:id/respond, /admin/posts/:id/ban et /unban, /price-offer/:token,
// /sitter-free/:token. Le lien « proposition de prix » est celui de l'e-mail réellement fabriqué (envoi simulé) ; le lien
// « toujours libre » est signé par la fonction que l'envoi utilise (signAnswerLink). Simulé : l'identité des comptes
// (en-têtes x-test-user, comme priceOffer2211.test.js — les deux pages testées, elles, n'ont aucune connexion), les
// envois, le prestataire de paiement, et le compteur « 20 appels / minute » partagé par ces routes (hors sujet ici).
// Zone fictive (lat −35 / lng −30). Chaque test fabrique SES comptes et SA demande : le fichier passe avec --randomize.
//
// Contrôle de ZOE du 29/12 (constat L1 : 4 versions fausses du correctif restaient vertes) — ajoutés : un PROMENEUR sur
// les deux liens ; une réservation ANNULÉE (elle ne garde plus l'accès) ; une proposition REFUSÉE ou EXPIRÉE (même page
// fermée, quel que soit l'état) ; la page fermée dans la langue du COMPTE et non du navigateur.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
process.env.OWNER_PRICE_661 = 'off'; // proposition à la baisse, comme priceOffer2211.test.js
delete process.env.PRICE_OFFER_2211;
delete process.env.PRICE_OFFER_663;
delete process.env.SITTER_FREE_1011;
delete process.env.PRICE_OFFER_EMAIL_UNVERIFIED;
delete process.env.PUBLIC_API_URL;

const mockIntents = [];
jest.mock('../src/services/airwallexService', () => {
  const actual = jest.requireActual('../src/services/airwallexService');
  return {
    ...actual,
    findOrCreateCustomer: jest.fn(async ({ userId }) => ({ id: `cus_test_${userId}` })),
    findCustomerByMerchantId: jest.fn(async () => null),
    retrieveCustomer: jest.fn(async (id) => ({ id })),
    listAllPaymentConsents: jest.fn(async () => []),
    listPaymentMethods: jest.fn(async () => []),
    createPlatformPaymentIntent: jest.fn(async (body) => { mockIntents.push(body); return { id: `int_2912_${mockIntents.length}`, client_secret: 'cs', status: 'REQUIRES_PAYMENT_METHOD', amount: body.amount / 100, currency: body.currency }; }),
    retrievePaymentIntent: jest.fn(async (id) => ({ id, status: 'REQUIRES_PAYMENT_METHOD' })),
    cancelPaymentIntent: jest.fn(async (id) => ({ id, status: 'CANCELLED' })),
  };
});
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
// Le compteur « 20 appels / minute / adresse » est UN seul compteur pour /price-offer, /sitter-free et d'autres routes :
// ce fichier ouvre ces pages plus de 20 fois dans la minute. Il n'est pas le sujet du test.
jest.mock('../src/middleware/rateLimiters', () => {
  const actual = jest.requireActual('../src/middleware/rateLimiters');
  return { ...actual, sensitiveLimiter: (req, res, next) => next() };
});
const mockMails = [];
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return {
    ...actual,
    sendEmail: jest.fn(async (to, subject, text, html) => { mockMails.push({ to: String(to || '').toLowerCase(), subject: String(subject || ''), html: String(html || '') }); return { messageId: 'capté' }; }),
    sendTemplatedEmail: jest.fn(async () => ({})),
  };
});
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/sockets', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0) }));
jest.mock('../src/sockets/emitter', () => ({
  emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0), emitToConversation: jest.fn(), emitChatMessage: jest.fn(), touchConversationOpen: jest.fn(),
  buildPresenceIndex: jest.fn(async () => new Map()), isIdentityOnline: jest.fn(() => false), isUserOnline: jest.fn(async () => false), isConversationOpenFor: jest.fn(async () => false),
}));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: jest.fn(async () => ({})) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));
jest.mock('../src/services/paymentAlert0410', () => new Proxy({}, { get: () => jest.fn(async () => null) }));
jest.mock('../src/utils/geocodeCity', () => ({
  baseCityName: (c) => String(c || ''), geocodeCity: jest.fn(async () => null), peekCity: () => undefined, warmCities: () => {}, ensureAnchorsLoaded: async () => {},
}));

const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(60000); // Mac chargé : le délai de 5 s par défaut donne de faux échecs

const API = '/api/v1';
const PASS = 'MotDePasseTest2912!';
const ZONE = { type: 'Point', coordinates: [-30, -35] };
const OID = () => new mongoose.Types.ObjectId();
const day = (n) => `${new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)}T00:00:00.000Z`;
const hdr = (id, role) => ({ 'x-test-user': String(id), 'x-test-role': role, 'X-App-Version': '23.1.640+675' });
const ADMIN = { 'x-test-user': String(OID()), 'x-test-role': 'admin' };
const GONE = 'Cette demande n’est plus ouverte : il n’y a rien à faire.'; // la page d'une demande fermée (fr)

let mongo; let app; let Owner; let Sitter; let Walker; let Pet; let Post; let Application; let Booking; let Free;
const offers = () => require('../src/services/priceOffer2211');
const offerText = () => require('../src/utils/priceOfferText2211');
const free = () => require('../src/services/sitterFree1011');
const freeText = () => require('../src/utils/sitterFreeText1011');
const rule = () => require('../src/utils/hiddenLink2912');
const settle = async () => { await offers().effects(); };
const fresh = (id) => Application.findById(id).lean();
const tokenIn = (html) => { const m = String(html).match(/\/price-offer\/([A-Za-z0-9_.%-]+)/); return m ? decodeURIComponent(m[1]) : ''; };
const formActions = (html) => [...String(html).matchAll(/action="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'));
const offerPage = (token) => `${API}/price-offer/${token}`;
const freePage = (token) => `${API}/sitter-free/${token}`;
const get = (url) => request(app).get(url).set('Accept-Language', 'fr');
const post = (url) => request(app).post(url).set('Accept-Language', 'fr').set('Origin', 'null').type('form').send('');

// Comparaison de texte dans une page : entités HTML décodées, toutes les espaces (insécables comprises) ramenées à une.
const norm = (s) => String(s == null ? '' : s)
  .replace(/&nbsp;/g, ' ').replace(/&#(?:39|x27);/gi, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  .replace(/[\s\u00A0\u202F\u2009]+/g, ' ');
const has = (html, value) => norm(html).includes(norm(value));
/** La page d'une demande fermée, et RIEN de la demande : aucune des valeurs relevées avant, ni la ville, ni un bouton. */
const expectClosedPage = (r, values, city) => {
  expect(r.status).toBe(410);
  expect(r.headers['content-type']).toMatch(/text\/html/);
  expect(has(r.text, GONE)).toBe(true);
  expect(values.filter((v) => has(r.text, v))).toEqual([]);
  expect(has(r.text, city)).toBe(false);
  expect(r.text).not.toMatch(/<form/i);
  expect(formActions(r.text)).toEqual([]);
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  Pet = require('../src/models/Pet'); Post = require('../src/models/Post'); Application = require('../src/models/Application');
  Booking = require('../src/models/Booking'); Free = require('../src/models/SitterFree1011');
  require('../src/models/Block'); require('../src/models/Message');
  await Promise.all([Owner.init(), Sitter.init(), Walker.init(), Pet.init(), Post.init(), Application.init(), Booking.init(), Free.init()]);
  app = require('../src/app');
}, 180000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

// ───────────────────────────── un scénario complet, propre à chaque test ─────────────────────────────
let seq = 0;
/**
 * Un propriétaire, son animal, un prestataire, une demande (ville et dates propres au scénario) et la candidature du
 * prestataire — par les vraies routes.
 *  · gardien (défaut) : garde de trois jours, 18 € / jour → 54 € net, 64,80 € payés ; le propriétaire propose 50 € ;
 *  · promeneur (`role: 'walker'`) : promenade d'une heure à 10 h UTC, 15 € → 18 € payés ; le propriétaire propose 15 €.
 * `locale` : langue du COMPTE du prestataire. `withOffer` : le lien vient de l'e-mail réellement fabriqué.
 */
const scenario = async ({ withOffer = true, amount = 0, role = 'sitter', locale = 'fr' } = {}) => {
  seq += 1;
  const n = seq;
  const walk = role === 'walker';
  const city = `Villerepere${String.fromCharCode(64 + n)}`; // jamais ailleurs dans une page
  const d0 = 30 + n * 6;
  const fr = { password: PASS, city: 'Zone test', country: 'FR', currency: 'EUR', verified: true, location: ZONE, appLocale: 'fr' };
  const owner = await Owner.create({ ...fr, name: `Karine Essai${n}`, email: `liens2912.proprio${n}@example.org`, acceptedTerms: true });
  const pet = await Pet.create({ ownerId: owner._id, petName: 'Rex', petType: 'dog' });
  const provider = walk
    ? await Walker.create({ ...fr, appLocale: locale, name: `Malo Essai${n}`, email: `liens2912.promeneur${n}@example.org`, walkRates: [{ durationMinutes: 60, basePrice: 15, currency: 'EUR', enabled: true }] })
    : await Sitter.create({ ...fr, appLocale: locale, name: `Hanene Essai${n}`, email: `liens2912.gardien${n}@example.org`, dailyRate: 18 });
  const theDay = day(d0).slice(0, 10);
  const start = `${theDay}T10:00:00.000Z`;
  const end = `${theDay}T11:00:00.000Z`;
  const what = walk
    ? { serviceTypes: ['dog_walking'], serviceLocation: 'pickup', walkDurationMinutes: 60, dateMode: 'exact', startDate: start, endDate: end, dayOnly: false, startDay: theDay, endDay: theDay }
    : { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', dateMode: 'exact', startDate: day(d0), endDate: day(d0 + 2) };
  const created = await request(app).post(`${API}/posts`).set(hdr(owner._id, 'owner')).send({
    body: `${walk ? 'Promenade' : 'Garde'} de test 2912, scénario ${n}.`, language: 'fr', animalCount: 1, animalTypes: ['dog'], petIds: [String(pet._id)],
    location: { city, lat: -35, lng: -30 }, ...what,
  });
  if (created.status !== 201) console.log('demande →', created.status, JSON.stringify(created.body)); // eslint-disable-line no-console
  expect(created.status).toBe(201);
  const postId = String(created.body.post.id || created.body.post._id);
  const mine = walk
    ? { serviceType: 'dog_walking', duration: 60, serviceDate: start, startDate: start, endDate: end, serviceDay: theDay, endDay: theDay, dayOnly: false }
    : { serviceType: 'house_sitting', houseSittingVenue: 'owners_home', serviceDate: day(d0), startDate: day(d0), endDate: day(d0 + 2) };
  const applied = await request(app).post(`${API}/applications?ownerId=${owner._id}`).set(hdr(provider._id, role)).send({
    postId, description: 'Je suis disponible.', timeSlot: 'morning', ...mine,
  });
  if (applied.status !== 201) console.log('candidature →', applied.status, JSON.stringify(applied.body)); // eslint-disable-line no-console
  expect(applied.status).toBe(201);
  const appId = String(applied.body.application.id || applied.body.application._id);
  const made = await fresh(appId);
  expect(String(made[walk ? 'walkerId' : 'sitterId'])).toBe(String(provider._id));
  expect(made.pricing).toMatchObject(walk ? { totalPrice: 18, netPayout: 15, currency: 'EUR' } : { totalPrice: 64.8, netPayout: 54, currency: 'EUR' });
  const s = { n, city, owner, pet, provider, role, postId, appId, token: '', values: [] };
  if (withOffer) {
    const r = await request(app).post(`${API}/applications/${appId}/price-offer`).set(hdr(owner._id, 'owner')).send({ amount: amount || (walk ? 15 : 50) });
    await settle();
    if (r.status !== 201) console.log('proposition →', r.status, JSON.stringify(r.body)); // eslint-disable-line no-console
    expect(r.status).toBe(201);
    const mail = mockMails.filter((m) => m.to === provider.email && /\/price-offer\//.test(m.html)).pop(); // quelle que soit sa langue
    expect(mail).toBeTruthy();
    s.token = tokenIn(mail.html);
    expect(offers().verifyOfferLink(s.token)).toMatchObject({ ok: true, applicationId: appId, providerId: String(provider._id), index: 0, answer: 'accept' });
    s.values = await offerValues(appId);
  }
  return s;
};
/** Ce que la page « proposition de prix » affiche de la demande : les valeurs de ses lignes, par le vrai rendu. */
const offerValues = async (appId) => {
  const a = await fresh(appId);
  const p = await Post.findById(a.postId).lean();
  const view = offers().offerView(a.pricing, a.priceOffer2211.offers[0]);
  return offerText().rowsFor({ lang: 'fr', post: p, serviceType: a.serviceType, view }).map((row) => row[1]);
};
/**
 * Ce que la page « toujours libre ? » affiche de la demande : sa phrase (« … du 10 avril au 12 avril à Ville ? », par le
 * vrai rendu) et, lus DANS cette phrase, ses jours — pour qu'un jour seul resté dans la page soit vu aussi.
 */
const freeValues = async (s) => {
  const a = await fresh(s.appId);
  const p = await Post.findById(s.postId).lean();
  const line = freeText().questionLine({ lang: 'fr', post: p, serviceType: a.serviceType, petNames: [] });
  const days = line.match(/ du (.+) au (.+) à /) || line.match(/ le (.+) à /); // garde de plusieurs jours | promenade d'un jour
  expect(days).toBeTruthy();
  return [line, ...days.slice(1)];
};
const freeTokens = (s) => ({
  yes: free().signAnswerLink({ applicationId: s.appId, providerId: String(s.provider._id), answer: 'yes' }),
  no: free().signAnswerLink({ applicationId: s.appId, providerId: String(s.provider._id), answer: 'no' }),
});
const ban = async (postId) => {
  const r = await request(app).post(`${API}/admin/posts/${postId}/ban`).set(ADMIN).send({ reason: 'Coordonnées dans le texte' });
  expect(r.status).toBe(200);
  expect((await Post.findById(postId).lean()).hidden).toBe(true);
};
const unban = async (postId) => {
  const r = await request(app).post(`${API}/admin/posts/${postId}/unban`).set(ADMIN).send({ reason: 'Texte corrigé' });
  expect(r.status).toBe(200);
  expect((await Post.findById(postId).lean()).hidden).not.toBe(true);
};
/** Demande « qui attend l'app » : mêmes champs que utils/appOnly2712.holdFields(), posés en base. */
const holdForApp = (postId) => Post.updateOne({ _id: postId }, { $set: require('../src/utils/appOnly2712').holdFields() });
const choose = (s) => request(app).post(`${API}/applications/${s.appId}/respond`).set(hdr(s.owner._id, 'owner')).send({ action: 'accept' });
const snapshot = async (appId) => JSON.stringify(await fresh(appId));

// ───────────────────────────── A. les règles ─────────────────────────────
describe('A. Les règles (utils/hiddenLink2912)', () => {
  test('LECTURE — en ligne, masquée, supprimée ; réservation qui tient, réservation close, disparue ou illisible', async () => {
    const { maskedForCandidate2912: masked } = rule();
    const insert = async (status) => (await Booking.collection.insertOne({ status, createdAt: new Date() })).insertedId;
    const bookingId = await insert('agreed');
    expect(await masked({ app: {}, post: { hidden: false } })).toBe(false);
    expect(await masked({ app: {}, post: {} })).toBe(false);
    expect(await masked({ app: {}, post: { hidden: 'true' } })).toBe(false); // seul le booléen `true` masque
    expect(await masked({ app: {}, post: { hidden: true } })).toBe(true);
    expect(await masked({ app: { bookingId: null }, post: { hidden: true } })).toBe(true);
    expect(await masked({ app: null, post: { hidden: true } })).toBe(true);
    // Une réservation QUI TIENT garde l'accès : convenue, acceptée, payée, terminée.
    for (const status of ['agreed', 'accepted', 'paid', 'completed']) {
      // eslint-disable-next-line no-await-in-loop
      expect(await masked({ app: { bookingId: await insert(status) }, post: { hidden: true } })).toBe(false);
    }
    // Refusée, annulée, remboursée : elle ne protège plus (elle se lit toujours dans Réservations).
    for (const status of ['rejected', 'cancelled', 'refunded']) {
      // eslint-disable-next-line no-await-in-loop
      expect(await masked({ app: { bookingId: await insert(status) }, post: { hidden: true } })).toBe(true);
    }
    expect(await masked({ app: { bookingId: { _id: bookingId } }, post: { hidden: true } })).toBe(false);
    expect(await masked({ app: { bookingId: String(bookingId) }, post: { hidden: true } })).toBe(false);
    expect(await masked({ app: { bookingId }, post: { hidden: false } })).toBe(false);
    expect(await masked({ app: { bookingId: OID() }, post: { hidden: true } })).toBe(true); // réservation disparue
    expect(await masked({ app: { bookingId: 'pas-un-identifiant' }, post: { hidden: true } })).toBe(true); // illisible → on masque
    // Demande SUPPRIMÉE : la candidature garde son identifiant, la demande n'est plus là.
    expect(await masked({ app: { postId: OID() }, post: null })).toBe(true);
    expect(await masked({ app: { postId: OID(), bookingId }, post: null })).toBe(false); // sa réservation tient
    expect(await masked({ app: { postId: OID(), bookingId: await insert('cancelled') }, post: null })).toBe(true);
    expect(await masked({ app: { bookingId: null }, post: null })).toBe(false); // candidature SANS demande : pas concernée
    expect(await masked({ app: { postId: null }, post: null })).toBe(false);
    expect(await masked()).toBe(false);
  });

  test('PAGES DE LIEN — introuvable, masquée, fermée → fermée ; en ligne ou seulement retirée pour silence → ouverte', () => {
    const { closedForLink2912: closed } = rule();
    expect(closed(null)).toBe(true);
    expect(closed(undefined)).toBe(true);
    expect(closed({ hidden: true })).toBe(true);
    expect(closed({ status: 'closed' })).toBe(true);
    expect(closed({ status: 'open', closedAt: new Date() })).toBe(true);
    expect(closed({})).toBe(false);
    expect(closed({ hidden: false, status: 'open', closedAt: null })).toBe(false);
    expect(closed({ hidden: 'true' })).toBe(false); // seul le booléen `true` masque
    expect(closed({ silentMasked2712At: new Date() })).toBe(false); // retirée pour silence : voulu
  });

  test('la phrase du refus de choix existe dans les 9 langues, toutes différentes ; langue inconnue → anglais', () => {
    const { requestOfflineMessage2912: msg } = rule();
    const all = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'].map((l) => msg(l));
    expect(new Set(all).size).toBe(9);
    expect(all.every((t) => typeof t === 'string' && t.length > 10)).toBe(true);
    expect(msg('fr')).toBe("Cette demande n'est plus en ligne. Tu ne peux pas choisir de candidat pour l'instant.");
    expect(msg('fr-FR')).toBe(msg('fr'));
    expect(msg('xx')).toBe(msg('en'));
    expect(msg()).toBe(msg('en'));
  });
});

// ───────────────────────────── B. proposition de prix ─────────────────────────────
describe('B. Lien « proposition de prix » (GET /price-offer/:token)', () => {
  test('témoin — demande en ligne : la page montre service, dates, ville, prix proposé, net et prix actuel, avec ses deux boutons', async () => {
    const s = await scenario();
    const r = await get(offerPage(s.token));
    expect(r.status).toBe(200);
    expect(s.values.length).toBeGreaterThanOrEqual(6);
    expect(s.values.filter((v) => !has(r.text, v))).toEqual([]); // chaque valeur relevée est bien dans la page
    expect(has(r.text, s.city)).toBe(true);
    expect(has(r.text, '41,67')).toBe(true); // ce que le gardien toucherait
    expect(has(r.text, GONE)).toBe(false);
    expect(formActions(r.text)).toHaveLength(2);
  });

  test('demande masquée par la modération (vraie route admin) : 410, la page d\'une demande fermée, plus rien de la demande ; rien n\'est écrit', async () => {
    const s = await scenario();
    await ban(s.postId);
    const before = await snapshot(s.appId);
    const r = await get(offerPage(s.token));
    expectClosedPage(r, s.values, s.city);
    expect(r.headers['cache-control']).toBe('no-store');
    expect(await snapshot(s.appId)).toBe(before);
    expect((await fresh(s.appId)).priceOffer2211.offers[0].status).toBe('pending');
  });

  test('remise en ligne par l\'admin : la page revient, avec les mêmes valeurs et ses deux boutons', async () => {
    const s = await scenario();
    await ban(s.postId);
    expect((await get(offerPage(s.token))).status).toBe(410);
    await unban(s.postId);
    const r = await get(offerPage(s.token));
    expect(r.status).toBe(200);
    expect(s.values.filter((v) => !has(r.text, v))).toEqual([]);
    expect(formActions(r.text)).toHaveLength(2);
  });

  test('demande « qui attend l\'app » (hidden + hiddenWhy2712) : même page fermée', async () => {
    const s = await scenario();
    await holdForApp(s.postId);
    expectClosedPage(await get(offerPage(s.token)), s.values, s.city);
  });

  test('le masquage est PAR demande : la proposition d\'une autre demande, en ligne, reste lisible', async () => {
    const masked = await scenario();
    const online = await scenario();
    await ban(masked.postId);
    expect((await get(offerPage(masked.token))).status).toBe(410);
    const r = await get(offerPage(online.token));
    expect(r.status).toBe(200);
    expect(online.values.filter((v) => !has(r.text, v))).toEqual([]);
  });

  // L5 (ZOE) — avant, le candidat choisi gardait la page et ses deux boutons, dont « Accepter » ne pouvait qu'échouer
  // (et annulait la proposition). La page est fermée pour lui aussi ; par l'app, sa réservation lui garde la lecture.
  test('candidat CHOISI (réservation créée par la vraie route) puis demande masquée : page fermée pour lui aussi, rien n\'est écrit ; réservation annulée ou disparue : pareil ; remise en ligne → la page revient', async () => {
    const s = await scenario();
    const chosen = await choose(s);
    if (chosen.status !== 200) console.log('choix →', chosen.status, JSON.stringify(chosen.body)); // eslint-disable-line no-console
    expect(chosen.status).toBe(200);
    const a = await fresh(s.appId);
    expect(a.status).toBe('accepted');
    expect(a.bookingId).toBeTruthy();
    expect(await Booking.exists({ _id: a.bookingId })).toBeTruthy();
    const online = await get(offerPage(s.token)); // avant le masquage : la proposition attend toujours sa réponse
    expect(online.status).toBe(200);
    expect(s.values.filter((v) => !has(online.text, v))).toEqual([]);
    expect(formActions(online.text)).toHaveLength(2);
    await ban(s.postId);
    const before = await snapshot(s.appId);
    expectClosedPage(await get(offerPage(s.token)), s.values, s.city);
    expect(await snapshot(s.appId)).toBe(before);
    expect((await fresh(s.appId)).priceOffer2211.offers[0].status).toBe('pending'); // la proposition n'est pas annulée par la visite
    // Règle de LECTURE (app, avis) : sa réservation tient → il garde la lecture ; annulée → il ne l'a plus.
    const hiddenPost = await Post.findById(s.postId).lean();
    expect(await rule().maskedForCandidate2912({ app: a, post: hiddenPost })).toBe(false);
    await Booking.updateOne({ _id: a.bookingId }, { $set: { status: 'cancelled' } }); // état forcé en base
    expect((await Booking.findById(a.bookingId).lean()).status).toBe('cancelled');
    expectClosedPage(await get(offerPage(s.token)), s.values, s.city);
    expect(await rule().maskedForCandidate2912({ app: a, post: hiddenPost })).toBe(true);
    await Booking.deleteOne({ _id: a.bookingId });
    expectClosedPage(await get(offerPage(s.token)), s.values, s.city);
    // remise en ligne, réservation de nouveau en cours : la page d'avant revient
    await Booking.collection.insertOne({ _id: a.bookingId, status: 'agreed', createdAt: new Date() });
    await unban(s.postId);
    const back = await get(offerPage(s.token));
    expect(back.status).toBe(200);
    expect(s.values.filter((v) => !has(back.text, v))).toEqual([]);
    expect(formActions(back.text)).toHaveLength(2);
  });

  // L3 et L8 (ZOE) — avant, une demande fermée ou supprimée gardait la page entière avec ses deux boutons : un candidat
  // distinguait « masquée » (410) de « fermée » (page complète). Une seule page pour les trois cas.
  test('demande FERMÉE (état posé en base, comme « j\'ai trouvé » ou la fin du service) : même page fermée, rien n\'est écrit ; rouverte → la page revient', async () => {
    const byStatus = await scenario();
    const byDate = await scenario();
    await Post.updateOne({ _id: byStatus.postId }, { $set: { status: 'closed', closedReason: 'owner_found_2712' } });
    await Post.collection.updateOne({ _id: new mongoose.Types.ObjectId(byDate.postId) }, { $set: { closedAt: new Date() } });
    expect((await Post.findById(byStatus.postId).lean()).hidden).not.toBe(true); // fermée, pas masquée
    for (const s of [byStatus, byDate]) {
      /* eslint-disable no-await-in-loop */
      const before = await snapshot(s.appId);
      expectClosedPage(await get(offerPage(s.token)), s.values, s.city);
      expect(await snapshot(s.appId)).toBe(before);
      /* eslint-enable no-await-in-loop */
    }
    await Post.collection.updateOne({ _id: new mongoose.Types.ObjectId(byStatus.postId) }, { $set: { status: 'open', closedAt: null } });
    const back = await get(offerPage(byStatus.token));
    expect(back.status).toBe(200);
    expect(formActions(back.text)).toHaveLength(2);
  });

  test('demande SUPPRIMÉE — par l\'admin (vraie route) ou disparue de la base : page fermée, ni service ni montants ni bouton', async () => {
    const byAdmin = await scenario();
    const orphan = await scenario();
    const del = await request(app).delete(`${API}/admin/posts/${byAdmin.postId}`).set(ADMIN).send({ reason: 'Annonce frauduleuse' });
    expect(del.status).toBe(200);
    expect(await Post.findById(byAdmin.postId).lean()).toBeNull();
    await Post.deleteOne({ _id: orphan.postId }); // ancienne suppression : la candidature n'a pas été archivée
    expect((await fresh(orphan.appId)).archivedAt).toBeFalsy();
    const paid = offerText().money(50, 'EUR', 'fr');
    const net = offerText().money(41.67, 'EUR', 'fr');
    for (const s of [byAdmin, orphan]) {
      /* eslint-disable no-await-in-loop */
      const r = await get(offerPage(s.token));
      expectClosedPage(r, [...s.values, paid, net], s.city);
      expect((await fresh(s.appId)).priceOffer2211.offers[0].status).toBe('pending');
      /* eslint-enable no-await-in-loop */
    }
  });

  test('demande seulement RETIRÉE DES LISTES pour silence (pas masquée) : la page reste entière, avec ses deux boutons — voulu', async () => {
    const s = await scenario();
    await Post.collection.updateOne({ _id: new mongoose.Types.ObjectId(s.postId) }, { $set: { silentMasked2712At: new Date() } });
    const p = await Post.findById(s.postId).lean();
    expect(p.silentMasked2712At).toBeTruthy();
    expect(p.hidden).not.toBe(true);
    const r = await get(offerPage(s.token));
    expect(r.status).toBe(200);
    expect(s.values.filter((v) => !has(r.text, v))).toEqual([]);
    expect(formActions(r.text)).toHaveLength(2);
  });

  test('proposition DÉJÀ acceptée, puis demande masquée : ni le lien ni un nouvel appui ne réaffichent les montants ; l\'acceptation reste enregistrée ; remise en ligne → la page revient', async () => {
    const s = await scenario();
    const [acceptUrl] = formActions((await get(offerPage(s.token))).text);
    const ok = await post(acceptUrl);
    await settle();
    expect(ok.status).toBe(200);
    const paid = offerText().money(50, 'EUR', 'fr');
    const net = offerText().money(41.67, 'EUR', 'fr');
    expect(has(ok.text, paid) && has(ok.text, net)).toBe(true); // témoin : en ligne, la page dit les deux montants
    const again = await get(offerPage(s.token));
    expect(again.status).toBe(200);
    expect(has(again.text, paid) && has(again.text, net)).toBe(true);

    await ban(s.postId);
    const before = await snapshot(s.appId);
    const values = [...s.values, paid, net];
    expectClosedPage(await get(offerPage(s.token)), values, s.city);
    expectClosedPage(await post(acceptUrl), values, s.city); // nouvel appui sur « Accepter » d'une page restée ouverte
    await settle();
    expect(await snapshot(s.appId)).toBe(before);
    expect((await fresh(s.appId)).priceOffer2211.offers[0].status).toBe('accepted');
    expect((await fresh(s.appId)).pricing).toMatchObject({ totalPrice: 50, netPayout: 41.67, negotiated2211: true });

    await unban(s.postId);
    const back = await get(offerPage(s.token));
    expect(back.status).toBe(200);
    expect(has(back.text, paid) && has(back.text, net)).toBe(true);
  });

  test('réponses depuis une page restée ouverte, demande masquée — comportement d\'AVANT, conservé : « Refuser » est noté, « Accepter » est refusé et annule la proposition ; aucune page ne montre la demande', async () => {
    const a = await scenario();
    const b = await scenario();
    const [, declineA] = formActions((await get(offerPage(a.token))).text);
    const [acceptB] = formActions((await get(offerPage(b.token))).text);
    await ban(a.postId);
    await ban(b.postId);

    const no = await post(declineA);
    await settle();
    expect(no.status).toBe(200);
    expect(has(no.text, 'tu gardes ton prix')).toBe(true);
    expect(a.values.filter((v) => has(no.text, v))).toEqual([]);
    expect(has(no.text, a.city)).toBe(false);
    expect((await fresh(a.appId)).priceOffer2211.offers[0].status).toBe('declined');
    expect((await fresh(a.appId)).pricing.totalPrice).toBe(64.8);

    const yes = await post(acceptB);
    await settle();
    expectClosedPage(yes, b.values, b.city);
    expect((await fresh(b.appId)).priceOffer2211.offers[0]).toMatchObject({ status: 'cancelled', reason: 'request_closed' });
    expect((await fresh(b.appId)).pricing.totalPrice).toBe(64.8);
  });

  test('lien d\'un AUTRE prestataire ou lien faux sur une demande masquée : « lien invalide » (400) comme avant, jamais la page fermée', async () => {
    const s = await scenario();
    await ban(s.postId);
    const stranger = offers().signOfferLink({ applicationId: s.appId, providerId: String(OID()), index: 0, answer: 'accept' });
    const r = await get(offerPage(stranger));
    expect(r.status).toBe(400);
    expect(has(r.text, GONE)).toBe(false);
    expect(s.values.filter((v) => has(r.text, v))).toEqual([]);
    const forged = `${s.token.slice(0, -2)}${s.token.endsWith('AA') ? 'BB' : 'AA'}`;
    expect((await get(offerPage(forged))).status).toBe(400);
    expect((await post(offerPage(forged))).status).toBe(400);
  });

  test('proposition REFUSÉE ou EXPIRÉE, puis demande masquée : la même page fermée, quel que soit l\'état de la proposition ; rien n\'est écrit ; remise en ligne → les pages d\'avant reviennent', async () => {
    const declined = await scenario();
    const expired = await scenario();
    const [, declineUrl] = formActions((await get(offerPage(declined.token))).text);
    expect((await post(declineUrl)).status).toBe(200);
    await settle();
    await Application.updateOne({ _id: expired.appId }, { $set: { 'priceOffer2211.offers.0.expiresAt': new Date(Date.now() - 60000) } }); // le temps a passé
    const t = offerText().L('fr');
    // témoins, demande en ligne : la page « c'est noté » du refus, la page « cette proposition a expiré »
    const wasDeclined = await get(offerPage(declined.token));
    expect(wasDeclined.status).toBe(200);
    expect(has(wasDeclined.text, t.thanksNo)).toBe(true);
    const wasExpired = await get(offerPage(expired.token));
    expect(wasExpired.status).toBe(410);
    expect(has(wasExpired.text, t.expired)).toBe(true);
    expect(has(wasExpired.text, GONE)).toBe(false);

    await ban(declined.postId);
    await ban(expired.postId);
    const before = await snapshot(declined.appId);
    const a = await get(offerPage(declined.token));
    expectClosedPage(a, declined.values, declined.city);
    expect(has(a.text, t.thanksNo)).toBe(false); // plus « tu gardes ton prix » : la demande n'est plus ouverte
    const b = await get(offerPage(expired.token));
    expectClosedPage(b, expired.values, expired.city);
    expect(has(b.text, t.expired)).toBe(false);
    expect(await snapshot(declined.appId)).toBe(before);
    expect((await fresh(declined.appId)).priceOffer2211.offers[0].status).toBe('declined');

    await unban(declined.postId);
    await unban(expired.postId);
    expect(has((await get(offerPage(declined.token))).text, t.thanksNo)).toBe(true);
    expect(has((await get(offerPage(expired.token))).text, t.expired)).toBe(true);
  });
});

// ───────────────────────────── C. « es-tu toujours libre ? » ─────────────────────────────
describe('C. Lien « es-tu toujours libre ? » (GET /sitter-free/:token)', () => {
  test('témoin — demande en ligne : les deux pages (oui / non) montrent la ligne de la demande (dates, ville) et un bouton', async () => {
    const s = await scenario({ withOffer: false });
    const values = await freeValues(s);
    const t = freeTokens(s);
    for (const token of [t.yes, t.no]) {
      const r = await get(freePage(token));
      expect(r.status).toBe(200);
      expect(values.filter((v) => !has(r.text, v))).toEqual([]);
      expect(has(r.text, s.city)).toBe(true);
      expect(has(values[0], s.city)).toBe(true); // la ligne relevée porte bien la ville
      expect(formActions(r.text)).toHaveLength(1);
    }
  });

  test('demande masquée par la modération : 410 pour « oui » comme pour « non », ni dates ni ville ni bouton ; rien n\'est écrit', async () => {
    const s = await scenario({ withOffer: false });
    const values = await freeValues(s);
    const t = freeTokens(s);
    await ban(s.postId);
    const before = await snapshot(s.appId);
    expectClosedPage(await get(freePage(t.yes)), values, s.city);
    expectClosedPage(await get(freePage(t.no)), values, s.city);
    expect(await snapshot(s.appId)).toBe(before);
    expect((await fresh(s.appId)).status).toBe('pending');
    expect(await Free.countDocuments({ applicationId: s.appId })).toBe(0);
  });

  test('remise en ligne par l\'admin : la page revient', async () => {
    const s = await scenario({ withOffer: false });
    const values = await freeValues(s);
    const t = freeTokens(s);
    await ban(s.postId);
    expect((await get(freePage(t.yes))).status).toBe(410);
    await unban(s.postId);
    const r = await get(freePage(t.yes));
    expect(r.status).toBe(200);
    expect(values.filter((v) => !has(r.text, v))).toEqual([]);
    expect(formActions(r.text)).toHaveLength(1);
  });

  test('demande « qui attend l\'app » : même page fermée', async () => {
    const s = await scenario({ withOffer: false });
    const values = await freeValues(s);
    await holdForApp(s.postId);
    expectClosedPage(await get(freePage(freeTokens(s).yes)), values, s.city);
  });

  test('une réservation sur la candidature (état forcé en base) ne rouvre pas la page d\'une demande masquée : en cours, annulée ou disparue → page fermée', async () => {
    const s = await scenario({ withOffer: false });
    const values = await freeValues(s);
    const t = freeTokens(s);
    const bookingId = (await Booking.collection.insertOne({ status: 'agreed', createdAt: new Date() })).insertedId;
    await Application.updateOne({ _id: s.appId }, { $set: { bookingId } });
    expect((await get(freePage(t.yes))).status).toBe(200); // témoin, en ligne : la réservation ne change rien à la page
    await ban(s.postId);
    expectClosedPage(await get(freePage(t.yes)), values, s.city);
    await Booking.collection.updateOne({ _id: bookingId }, { $set: { status: 'cancelled' } });
    expectClosedPage(await get(freePage(t.yes)), values, s.city);
    await Booking.deleteOne({ _id: bookingId });
    expectClosedPage(await get(freePage(t.no)), values, s.city);
  });

  // L3 et L8 (ZOE) — avant : demande fermée → la question avec la ville ; demande supprimée → la question et son bouton.
  test('demande FERMÉE ou SUPPRIMÉE (état posé en base) : la page ne pose plus la question — ni dates, ni ville, ni bouton ; rien n\'est écrit', async () => {
    const closed = await scenario({ withOffer: false });
    const dated = await scenario({ withOffer: false }); // fermée par sa DATE de fermeture seule (l'état est resté « open »)
    const gone = await scenario({ withOffer: false });
    const vc = await freeValues(closed);
    const vd = await freeValues(dated);
    const vg = await freeValues(gone);
    await Post.updateOne({ _id: closed.postId }, { $set: { status: 'closed', closedReason: 'owner_found_2712' } });
    await Post.collection.updateOne({ _id: new mongoose.Types.ObjectId(dated.postId) }, { $set: { closedAt: new Date() } });
    expect((await Post.findById(dated.postId).lean()).status).not.toBe('closed');
    await Post.deleteOne({ _id: gone.postId }); // ancienne suppression : la candidature n'a pas été archivée
    expect((await fresh(gone.appId)).archivedAt).toBeFalsy();
    for (const [s, values] of [[closed, vc], [dated, vd], [gone, vg]]) {
      /* eslint-disable no-await-in-loop */
      const before = await snapshot(s.appId);
      const t = freeTokens(s);
      expectClosedPage(await get(freePage(t.yes)), values, s.city);
      expectClosedPage(await get(freePage(t.no)), values, s.city);
      expect(await snapshot(s.appId)).toBe(before);
      expect(await Free.countDocuments({ applicationId: s.appId })).toBe(0);
      /* eslint-enable no-await-in-loop */
    }
    await Post.collection.updateOne({ _id: new mongoose.Types.ObjectId(closed.postId) }, { $set: { status: 'open' } });
    expect((await get(freePage(freeTokens(closed).yes))).status).toBe(200); // rouverte : la question revient
  });

  test('demande seulement RETIRÉE DES LISTES pour silence : la question reste posée, avec sa ligne et son bouton — voulu', async () => {
    const s = await scenario({ withOffer: false });
    const values = await freeValues(s);
    await Post.collection.updateOne({ _id: new mongoose.Types.ObjectId(s.postId) }, { $set: { silentMasked2712At: new Date() } });
    const r = await get(freePage(freeTokens(s).yes));
    expect(r.status).toBe(200);
    expect(values.filter((v) => !has(r.text, v))).toEqual([]);
    expect(formActions(r.text)).toHaveLength(1);
  });

  test('réponses depuis une page restée ouverte, demande masquée — comportement d\'AVANT, conservé : « non » retire la candidature, « oui » est noté sans prévenir le propriétaire ; aucune page ne montre la demande', async () => {
    const a = await scenario({ withOffer: false });
    const b = await scenario({ withOffer: false });
    const va = await freeValues(a);
    const vb = await freeValues(b);
    await Free.create({ key: `q:${b.appId}`, kind: 'question', postId: b.postId, applicationId: b.appId, ownerId: b.owner._id, providerRole: 'sitter', providerId: b.provider._id, status: 'sent' });
    await ban(a.postId);
    await ban(b.postId);
    const mailsBefore = mockMails.length;

    const no = await post(freePage(freeTokens(a).no));
    expect(no.status).toBe(200);
    expect(va.filter((v) => has(no.text, v))).toEqual([]);
    expect(has(no.text, a.city)).toBe(false);
    expect(await fresh(a.appId)).toBeNull(); // retirée par le chemin existant

    const yes = await post(freePage(freeTokens(b).yes));
    expect(yes.status).toBe(200);
    expect(vb.filter((v) => has(yes.text, v))).toEqual([]);
    expect(has(yes.text, b.city)).toBe(false);
    expect(has(yes.text, freeText().L('fr').page.ownerTold)).toBe(false); // le propriétaire n'est PAS prévenu : demande masquée
    expect((await Free.findOne({ key: `q:${b.appId}` }).lean()).answer).toBe('yes');
    expect(mockMails.slice(mailsBefore).filter((m) => m.to === b.owner.email)).toEqual([]);
  });

  test('lien d\'un AUTRE prestataire sur une demande masquée : « lien invalide » (400) comme avant', async () => {
    const s = await scenario({ withOffer: false });
    const values = await freeValues(s);
    await ban(s.postId);
    const stranger = free().signAnswerLink({ applicationId: s.appId, providerId: String(OID()), answer: 'yes' });
    const r = await get(freePage(stranger));
    expect(r.status).toBe(400);
    expect(has(r.text, GONE)).toBe(false);
    expect(values.filter((v) => has(r.text, v))).toEqual([]);
  });
});

// ───────────────────────────── D. promeneur, langue du compte ─────────────────────────────
describe('D. Promeneur et langue du compte (contrôle de ZOE du 29/12, constat L1)', () => {
  test('PROMENEUR — promenade masquée : les deux liens donnent la page fermée ; en ligne, puis après remise en ligne, les deux pages sont là', async () => {
    const s = await scenario({ role: 'walker' });
    expect((await fresh(s.appId)).walkerId).toBeTruthy();
    const values = await freeValues(s);
    const t = freeTokens(s);
    const bothPagesShown = async () => {
      const o = await get(offerPage(s.token));
      expect(o.status).toBe(200);
      expect(s.values.filter((v) => !has(o.text, v))).toEqual([]);
      expect(has(o.text, s.city)).toBe(true);
      expect(formActions(o.text)).toHaveLength(2);
      const f = await get(freePage(t.yes));
      expect(f.status).toBe(200);
      expect(values.filter((v) => !has(f.text, v))).toEqual([]);
      expect(has(f.text, s.city)).toBe(true);
      expect(formActions(f.text)).toHaveLength(1);
    };
    await bothPagesShown();
    await ban(s.postId);
    expectClosedPage(await get(offerPage(s.token)), s.values, s.city);
    expectClosedPage(await get(freePage(t.yes)), values, s.city);
    expectClosedPage(await get(freePage(t.no)), values, s.city);
    await unban(s.postId);
    await bothPagesShown();
  });

  test('la page fermée est écrite dans la langue du COMPTE (anglais), pas dans celle du navigateur (français) — les deux liens', async () => {
    const s = await scenario({ locale: 'en' });
    const goneEn = freeText().L('en').page.gone;
    expect(goneEn).not.toBe(freeText().L('fr').page.gone);
    await ban(s.postId);
    for (const url of [offerPage(s.token), freePage(freeTokens(s).yes)]) {
      const r = await get(url); // navigateur en français (Accept-Language: fr)
      expect(r.status).toBe(410);
      expect(has(r.text, goneEn)).toBe(true);
      expect(has(r.text, GONE)).toBe(false);
      expect(r.text).toMatch(/<html lang="en"/);
      expect(has(r.text, s.city)).toBe(false);
      expect(formActions(r.text)).toEqual([]);
    }
  });
});
