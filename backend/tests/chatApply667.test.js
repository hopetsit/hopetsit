// 667 (14/12/2026, accord de Daniel « oui pour les deux dans le prochain build »).
//   1. « Postuler » dans la conversation : un gardien / promeneur qui écrit sans avoir postulé voit la demande en ligne.
//   2. Le lieu : `placeChosen667` ne vaut true que si le propriétaire a VRAIMENT répondu (les formulaires rapides
//      enregistrent « chez le propriétaire » par défaut, sans poser la question).
// VRAIE base Mongo en mémoire, VRAIE application Express. Zone fictive lat -35 / lng -30. Aucun envoi réel.
process.env.CHAT_FREE_UNTIL_USERS = '1';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
delete process.env.PRICE_OFFER_2211;
delete process.env.PUBLIC_API_URL;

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
  return {
    ...actual,
    sendEmail: jest.fn(async (to, subject, text, html) => { MAILS.push({ to: String(to || '').toLowerCase(), subject: String(subject || ''), html: String(html || '') }); return { messageId: 'mock' }; }),
    sendTemplatedEmail: jest.fn(async () => ({})),
  };
});
const PUSHES = [];
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async (m) => { PUSHES.push(m); return { successCount: m.tokens.length, failureCount: 0, responses: m.tokens.map(() => ({ success: true })) }; }) }) }));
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

const inDays = (n) => new Date(Date.now() + n * 86400000);
const day = (n) => `${inDays(n).toISOString().slice(0, 10)}T00:00:00.000Z`;
const ymd = (n) => day(n).slice(0, 10);
const API = '/api/v1';
const PASS = 'MotDePasseTest0812!';
const ZONE = { type: 'Point', coordinates: [-30, -35] };
const LOC = { city: 'Zone test', lat: -35, lng: -30 };
const hdr = (id, role) => ({ 'x-test-user': String(id), 'x-test-role': role, 'X-App-Version': '23.1.620+660' });
let mongo; let app;
let Owner; let Sitter; let Walker; let Pet; let Application; let Booking; let Conversation; let Message;
const S = {};

const idOf = (r) => String(r.body.conversation.id || r.body.conversation._id);
const ownerStart = (provider, role) => (role === 'walker'
  ? request(app).post(`${API}/conversations/start`).set(hdr(S.owner._id, 'owner')).send({ walkerId: String(provider._id) })
  : request(app).post(`${API}/conversations/start?sitterId=${provider._id}`).set(hdr(S.owner._id, 'owner')).send({}));
const providerStart = (provider, role) => request(app)
  .post(`${API}/conversations/${role === 'walker' ? 'start-by-walker' : 'start-by-sitter'}?ownerId=${S.owner._id}`)
  .set(hdr(provider._id, role)).send({});
const ctx = (convId, who, role) => request(app).get(`${API}/conversations/${convId}/context0812`).set(hdr(who._id, role));
const settle = async () => { await require('../src/services/priceOffer2211').effects(); };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  Pet = require('../src/models/Pet'); Application = require('../src/models/Application'); Booking = require('../src/models/Booking');
  Conversation = require('../src/models/Conversation'); Message = require('../src/models/Message');
  require('../src/models/Post'); require('../src/models/Block'); require('../src/models/Notification');
  await Promise.all([Owner.init(), Sitter.init(), Walker.init(), Pet.init(), Application.init(), Booking.init(), Conversation.init()]);
  app = require('../src/app');
  const fr = { password: PASS, city: 'Zone test', country: 'FR', currency: 'EUR', verified: true, location: ZONE, appLocale: 'fr' };
  S.owner = await Owner.create({ ...fr, name: 'Daniel Essai', email: 'apply667.owner@example.org', acceptedTerms: true, fcmTokens: ['tok-owner-0812'] });
  S.stranger = await Owner.create({ ...fr, name: 'Autre Essai', email: 'apply667.autre@example.org', acceptedTerms: true });
  S.pet = await Pet.create({ ownerId: S.owner._id, petName: 'Hélios', petType: 'dog', avatar: { url: 'https://res.cloudinary.com/x/helios.jpg' } });
  S.sitter = await Sitter.create({ ...fr, name: 'Hanene Essai', email: 'apply667.sitter@example.org', dailyRate: 18 });
  S.sitterAlone = await Sitter.create({ ...fr, name: 'Sans Candidature', email: 'apply667.seul@example.org', dailyRate: 20 });
  S.walker = await Walker.create({ ...fr, name: 'Marc Essai', email: 'apply667.walker@example.org', fcmTokens: ['tok-walker-0812'], walkRates: [{ durationMinutes: 30, basePrice: 15, currency: 'EUR', enabled: true }] });
  // Candidature du gardien (contact libre entre eux) — la négociation complète est faite avec le promeneur.
  S.sitterApp = await Application.create({ ownerId: S.owner._id, sitterId: S.sitter._id, status: 'pending' });
}, 180000);
afterAll(async () => {
  try { require('../src/services/chatUnreadEmailScheduler599').stopChatUnreadEmailScheduler(); } catch (_) { /* pas démarré */ }
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
}, 60000);


const Post = () => require('../src/models/Post');
const mkPost = (o = {}) => Post().create({
  ownerId: S.owner._id, postType: 'request', body: 'Je cherche une garde', serviceTypes: ['day_care'], petIds: [S.pet._id], animalTypes: ['dog'],
  startDate: new Date(day(3)), endDate: new Date(day(3)), startDay: ymd(3), endDay: ymd(3), dayOnly: true,
  location: { city: 'Zone test', lat: -35, lng: -30 }, ...o,
});
const convFor = async (field, id) => String((await Conversation.create({ ownerId: S.owner._id, [field]: id }))._id);

describe('667 — « Postuler » dans la conversation', () => {
  let conv;
  beforeAll(async () => { conv = await convFor('sitterId', S.sitterAlone._id); });
  afterEach(async () => { await Post().deleteMany({}); await Application.deleteMany({ postId: { $ne: null } }); delete process.env.CHAT_APPLY_667; });

  test('demande en ligne, pas de candidature → le gardien voit la demande et « apply » ; le propriétaire ne voit rien', async () => {
    const p = await mkPost();
    const r = await ctx(conv, S.sitterAlone, 'sitter');
    expect(r.status).toBe(200);
    expect(r.body.context).toMatchObject({
      state: 'request_open', nextAction: 'apply', awaiting: 'provider', viewerSide: 'provider', postId: String(p._id),
      serviceType: 'day_care', petNames: ['Hélios'], serviceLocation: 'at_owner', placeChosen667: false, animalTypes: ['dog'], others: 0,
    });
    expect(r.body.context.slot).toMatchObject({ startDay: ymd(3), endDay: ymd(3) });
    // 27/12 (BOB) — le contrôle cherchait « -30 » partout et tombait sur la date « 2026-12-30 » (rouge 3 jours avant chaque 30) :
    // on cherche la position comme elle sortirait en JSON (:-35, [-30, ,-35), plus dans les dates.
    expect(JSON.stringify(r.body)).not.toMatch(/[:[,]-3[05]\b/); // jamais de position
    expect(JSON.stringify({ lat: -35, c: [-30, -35] })).toMatch(/[:[,]-3[05]\b/); // le contrôle voit bien une position
    expect((await ctx(conv, S.owner, 'owner')).body.context).toBeNull();
  });

  test('dès qu’il a postulé → plus de bouton, « en attente du propriétaire »', async () => {
    const p = await mkPost();
    await Application.create({ ownerId: S.owner._id, sitterId: S.sitterAlone._id, postId: p._id, status: 'pending' });
    const c = (await ctx(conv, S.sitterAlone, 'sitter')).body.context;
    expect(c).toMatchObject({ state: 'application_waiting_owner', nextAction: null });
  });

  test('candidature refusée sur cette demande → pas de 2e « Postuler »', async () => {
    const p = await mkPost();
    await Application.create({ ownerId: S.owner._id, sitterId: S.sitterAlone._id, postId: p._id, status: 'rejected' });
    expect((await ctx(conv, S.sitterAlone, 'sitter')).body.context.state).toBe('application_not_chosen');
  });

  test.each([
    ['masquée', { hidden: true }], ['close', { status: 'closed' }], ['déjà réservée', { reservedBy: { bookingId: new mongoose.Types.ObjectId() } }],
    ['finie depuis longtemps', { startDate: new Date(day(-9)), endDate: new Date(day(-9)), startDay: ymd(-9), endDay: ymd(-9) }],
    // 18/12 (BOB) — « hier » ne suffit pas : une demande reste proposée 30 h après le minuit de son jour de début
    // (utils/openRequest1111, marge pour les fuseaux américains). Écrit avec « hier », ce cas échouait entre 0 h et 6 h UTC.
    ['finie avant-hier (au-delà des 30 h de marge)', { startDate: new Date(day(-2)), endDate: new Date(day(-2)), startDay: ymd(-2), endDay: ymd(-2) }],
    ['promenade (réservée aux promeneurs)', { serviceTypes: ['dog_walking'], serviceLocation: 'pickup' }],
    ['trop loin', { location: { city: 'Ailleurs', lat: 40, lng: 100 } }],
  ])('demande %s → pas de bouton', async (_n, o) => {
    await mkPost(o);
    expect((await ctx(conv, S.sitterAlone, 'sitter')).body.context).toBeNull();
  });

  test('profil actif = propriétaire, ou coupe-circuit CHAT_APPLY_667=off → rien', async () => {
    await mkPost();
    expect((await ctx(conv, S.sitterAlone, 'owner')).body.context).toBeNull();
    process.env.CHAT_APPLY_667 = 'off';
    expect((await ctx(conv, S.sitterAlone, 'sitter')).body.context).toBeNull();
  });

  test('le promeneur voit la promenade ; deux demandes → la plus proche dans le temps, « + 1 autre »', async () => {
    const cw = await convFor('walkerId', S.walker._id);
    const soon = await mkPost({ serviceTypes: ['dog_walking'], serviceLocation: 'pickup' });
    await mkPost({ serviceTypes: ['dog_walking'], serviceLocation: 'pickup', startDate: new Date(day(6)), endDate: new Date(day(6)), startDay: ymd(6), endDay: ymd(6) });
    const c = (await ctx(cw, S.walker, 'walker')).body.context;
    expect(c).toMatchObject({ state: 'request_open', postId: String(soon._id), providerRole: 'walker', others: 1 });
  });
});

describe('667 — lieu vraiment choisi ou valeur par défaut', () => {
  const { placeChosen667 } = require('../src/utils/serviceLocation587');
  const { postInputFor, lieuFor } = require('../src/routes/adLeads2210');
  test('règle pure', () => {
    const g = { serviceTypes: ['house_sitting'] };
    expect(placeChosen667({ ...g, serviceLocation: 'at_owner' })).toBe(true);
    expect(placeChosen667({ ...g, houseSittingVenue: 'sitters_home' })).toBe(true);
    expect(placeChosen667(g)).toBeNull();
    expect(placeChosen667({ ...g, serviceLocation: 'at_owner', placeChosen: false })).toBeNull();
    expect(placeChosen667({ serviceTypes: ['home_visit'] })).toBe(true);
  });
  test('formulaire rapide sans la question → placeChosen false ; réponse donnée → true', () => {
    const lead = { lang: 'fr', animal: 'chien', service: 'journee', quand: 'plus_tard', city: 'Zone test', lieu: 'at_owner' };
    expect(postInputFor(lead, lieuFor({}, lead))).toMatchObject({ serviceLocation: 'at_owner', placeChosen: false });
    expect(postInputFor({ ...lead, lieuGiven: true }, 'at_owner').placeChosen).toBe(true);
    expect(postInputFor({ ...lead, lieu: 'at_sitter' }, 'at_sitter')).toMatchObject({ serviceLocation: 'at_sitter', placeChosen: true });
  });
  test('publier par l’API : le marqueur est enregistré et rendu', async () => {
    const pub = (o) => request(app).post(`${API}/posts`).set(hdr(S.owner._id, 'owner')).send({
      body: 'Je cherche une garde', serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', petIds: [String(S.pet._id)], startDate: day(5), endDate: day(6), location: LOC, ...o,
    });
    const a = await pub({ serviceLocation: 'at_owner' });
    expect(a.status).toBe(201);
    expect(a.body.post).toMatchObject({ serviceLocation: 'at_owner', placeChosen667: true });
    await Post().deleteMany({});
    const b = await pub({ serviceLocation: 'at_owner', placeChosen: false });
    expect(b.status).toBe(201);
    expect(b.body.post.placeChosen667).toBe(false);
    expect((await Post().findOne({}).lean()).placeChosen667).toBeNull();
  });
});
