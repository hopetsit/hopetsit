// 08/12/2026 (ZOE, lot C « mise en relation », cahier Opetit §3) — essai réel de Daniel (propriétaire) et de son
// frère (promeneur) : « quand j'ai voulu négocier le prix il a rien reçu ».
//   1. UN fil par paire de personnes : double appui (appels simultanés) côté propriétaire, gardien et promeneur
//      → toujours le même fil, jamais une erreur ; ouverture depuis l'autre côté → le même fil.
//   2. Résumé de la demande en tête du fil (GET /conversations/:id/context0812), sur les 3 profils :
//      animal, créneau, prix vu par chacun (frais compris côté propriétaire, net côté prestataire),
//      dernière proposition de prix et QUI doit répondre, réservation et prochaine action.
//   3. Négociation de bout en bout : le propriétaire propose → le message arrive DANS LE MÊME fil, e-mail et
//      notification partent au promeneur → il répond dans l'app → le résumé suit.
//   4. Contact refusé (après le seuil de lancement) : l'étape qui manque est donnée (missingStep0812).
// VRAIE base Mongo en mémoire, VRAIE application Express. Zone fictive lat -35 / lng -30. Aucun envoi réel.
// Seuil de lancement du chat forcé à 1 : le contact libre ne vient QUE d'une candidature (règle 25/11).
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
  S.owner = await Owner.create({ ...fr, name: 'Daniel Essai', email: 'contact0812.owner@example.org', acceptedTerms: true, fcmTokens: ['tok-owner-0812'] });
  S.stranger = await Owner.create({ ...fr, name: 'Autre Essai', email: 'contact0812.autre@example.org', acceptedTerms: true });
  S.pet = await Pet.create({ ownerId: S.owner._id, petName: 'Hélios', petType: 'dog', avatar: { url: 'https://res.cloudinary.com/x/helios.jpg' } });
  S.sitter = await Sitter.create({ ...fr, name: 'Hanene Essai', email: 'contact0812.sitter@example.org', dailyRate: 18 });
  S.sitterAlone = await Sitter.create({ ...fr, name: 'Sans Candidature', email: 'contact0812.seul@example.org', dailyRate: 20 });
  S.walker = await Walker.create({ ...fr, name: 'Marc Essai', email: 'contact0812.walker@example.org', fcmTokens: ['tok-walker-0812'], walkRates: [{ durationMinutes: 30, basePrice: 15, currency: 'EUR', enabled: true }] });
  // Candidature du gardien (contact libre entre eux) — la négociation complète est faite avec le promeneur.
  S.sitterApp = await Application.create({ ownerId: S.owner._id, sitterId: S.sitter._id, status: 'pending' });
}, 180000);
afterAll(async () => {
  try { require('../src/services/chatUnreadEmailScheduler599').stopChatUnreadEmailScheduler(); } catch (_) { /* pas démarré */ }
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
}, 60000);

describe('1. Un seul fil par paire, même au double appui', () => {
  test('propriétaire : 3 appuis simultanés → 3 réponses 201, UN fil', async () => {
    const rs = await Promise.all([ownerStart(S.sitter, 'sitter'), ownerStart(S.sitter, 'sitter'), ownerStart(S.sitter, 'sitter')]);
    expect(rs.map((r) => r.status)).toEqual([201, 201, 201]);
    const ids = new Set(rs.map(idOf));
    expect(ids.size).toBe(1);
    S.convSitter = [...ids][0];
    expect(await Conversation.countDocuments({ ownerId: S.owner._id, sitterId: S.sitter._id })).toBe(1);
  });

  test('gardien : 3 appuis simultanés depuis la fiche du propriétaire → le MÊME fil', async () => {
    const rs = await Promise.all([providerStart(S.sitter, 'sitter'), providerStart(S.sitter, 'sitter'), providerStart(S.sitter, 'sitter')]);
    expect(rs.map((r) => r.status)).toEqual([201, 201, 201]);
    expect(new Set(rs.map(idOf))).toEqual(new Set([S.convSitter]));
  });

  test('promeneur sans fil existant : 3 appuis simultanés → UN fil (E11000 rattrapé), puis le propriétaire rouvre le même', async () => {
    await Application.create({ ownerId: S.owner._id, walkerId: S.walker._id, status: 'rejected' }); // lien de candidature
    const rs = await Promise.all([providerStart(S.walker, 'walker'), providerStart(S.walker, 'walker'), providerStart(S.walker, 'walker')]);
    expect(rs.map((r) => r.status)).toEqual([201, 201, 201]);
    const ids = new Set(rs.map(idOf));
    expect(ids.size).toBe(1);
    S.convWalker = [...ids][0];
    const back = await ownerStart(S.walker, 'walker');
    expect(back.status).toBe(201);
    expect(idOf(back)).toBe(S.convWalker);
    expect(await Conversation.countDocuments({ ownerId: S.owner._id, walkerId: S.walker._id })).toBe(1);
  });
});

describe('2. Résumé de la demande + négociation de prix sur les 3 profils', () => {
  test('candidature du promeneur sur une vraie demande : chacun voit le même créneau et SON prix', async () => {
    const post = (await request(app).post(`${API}/posts`).set(hdr(S.owner._id, 'owner')).send({
      body: 'Promenade d’Hélios 0812, zone test.', language: 'fr', animalCount: 1, animalTypes: ['dog'], petIds: [String(S.pet._id)], location: LOC,
      serviceTypes: ['dog_walking'], serviceLocation: 'pickup', walkDurationMinutes: 30, dateMode: 'exact', startDate: day(20), endDate: day(20), timeFrom: '18:00',
    }).expect(201)).body.post;
    S.post = post;
    const r = await request(app).post(`${API}/applications?ownerId=${S.owner._id}`).set(hdr(S.walker._id, 'walker')).send({
      postId: post.id || String(post._id), description: 'Disponible.', timeSlot: 'evening', serviceType: 'dog_walking', duration: 30,
      serviceDate: day(20), startDate: day(20), endDate: day(20),
    });
    expect(r.status).toBe(201);
    S.walkerApp = String(r.body.application.id || r.body.application._id);
    const a = await Application.findById(S.walkerApp).lean();
    expect(a.pricing.totalPrice).toBeGreaterThan(0);
    S.total = a.pricing.totalPrice;
    S.net = a.pricing.netPayout;

    const o = await ctx(S.convWalker, S.owner, 'owner');
    expect(o.status).toBe(200);
    expect(o.body.context).toMatchObject({
      viewerSide: 'owner', applicationId: S.walkerApp, state: 'application_waiting_owner', awaiting: 'owner', nextAction: 'choose',
      petNames: ['Hélios'], petPhoto: 'https://res.cloudinary.com/x/helios.jpg', providerRole: 'walker', serviceType: 'dog_walking',
      price: { amount: S.total, currency: 'EUR', feesIncluded: true }, offer: null, bookingId: null,
    });
    expect(o.body.context.slot).toMatchObject({ startDay: ymd(20), endDay: ymd(20), timeFrom: '18:00', tbd: false });
    // Le fil relie aussi l'ancienne candidature refusée : on montre la demande ouverte, et on dit qu'il y en a une autre.
    expect(o.body.context.others).toBe(1);

    const w = await ctx(S.convWalker, S.walker, 'walker');
    expect(w.status).toBe(200);
    expect(w.body.context).toMatchObject({
      viewerSide: 'provider', state: 'application_waiting_owner', awaiting: 'owner', nextAction: null,
      price: { amount: S.net, currency: 'EUR', feesIncluded: false },
    });
  }, 90000);

  test('le propriétaire propose un prix : message dans le MÊME fil, e-mail + notification au promeneur, « à lui de répondre »', async () => {
    const before = await Message.countDocuments({ conversationId: S.convWalker });
    const amount = Math.round(S.total * 0.8 * 100) / 100;
    S.amount = amount;
    const r = await request(app).post(`${API}/applications/${S.walkerApp}/price-offer`).set(hdr(S.owner._id, 'owner')).send({ amount });
    await settle();
    expect(r.status).toBe(201);
    // Pas de 2e fil : la proposition est arrivée dans la conversation existante.
    expect(await Conversation.countDocuments({ ownerId: S.owner._id, walkerId: S.walker._id })).toBe(1);
    expect(await Message.countDocuments({ conversationId: S.convWalker })).toBe(before + 1);
    expect(MAILS.some((m) => m.to === 'contact0812.walker@example.org' && /(Price offer|Proposition de prix)/.test(m.subject))).toBe(true);
    expect(PUSHES.some((p) => (p.tokens || []).includes('tok-walker-0812'))).toBe(true);

    const w = await ctx(S.convWalker, S.walker, 'walker');
    expect(w.body.context).toMatchObject({ state: 'offer_waiting_provider', awaiting: 'provider', nextAction: 'answer_offer' });
    expect(w.body.context.offer).toMatchObject({ status: 'pending', amount, currency: 'EUR', by: 'owner', count: 1 });
    expect(w.body.context.offer.providerNet).toBeGreaterThan(0);
    expect(w.body.context.offer.providerNet).toBeLessThan(amount);
    const o = await ctx(S.convWalker, S.owner, 'owner');
    expect(o.body.context).toMatchObject({ state: 'offer_waiting_provider', awaiting: 'provider', nextAction: null });
  }, 90000);

  test('le promeneur accepte dans l’app → le propriétaire voit le prix accepté et peut choisir', async () => {
    const r = await request(app).post(`${API}/applications/${S.walkerApp}/price-offer/answer`).set(hdr(S.walker._id, 'walker')).send({ answer: 'accept' });
    await settle();
    expect(r.status).toBe(200);
    const o = await ctx(S.convWalker, S.owner, 'owner');
    expect(o.body.context).toMatchObject({ state: 'application_waiting_owner', nextAction: 'choose', awaiting: 'owner' });
    expect(o.body.context.offer).toMatchObject({ status: 'accepted', amount: S.amount });
    expect(o.body.context.price.amount).toBe(S.amount);
  }, 90000);
});

describe('3. Réservation liée : « Voir la réservation » et la prochaine action', () => {
  test('acceptée, non payée → le propriétaire paie, le gardien attend ; payée → « Voir la réservation » des deux côtés', async () => {
    const b = await Booking.create({
      ownerId: S.owner._id, sitterId: S.sitter._id, petIds: [S.pet._id], date: ymd(10), startDate: `${ymd(10)}T00:00:00.000Z`, endDate: `${ymd(12)}T00:00:00.000Z`,
      timeSlot: '8:00 PM', serviceType: 'pet_sitting', status: 'agreed', paymentStatus: 'pending',
      pricing: { basePrice: 54, totalPrice: 64.8, commission: 10.8, netPayout: 54, currency: 'EUR' },
    });
    const o = await ctx(S.convSitter, S.owner, 'owner');
    expect(o.body.context).toMatchObject({
      bookingId: String(b._id), state: 'booking_waiting_payment', awaiting: 'owner', nextAction: 'pay',
      price: { amount: 64.8, feesIncluded: true }, petNames: ['Hélios'],
    });
    expect(o.body.context.slot).toMatchObject({ startDay: ymd(10), endDay: ymd(12), timeSlot: '8:00 PM' });
    const s = await ctx(S.convSitter, S.sitter, 'sitter');
    expect(s.body.context).toMatchObject({ bookingId: String(b._id), nextAction: 'view_booking', awaiting: 'owner', price: { amount: 54, feesIncluded: false } });

    await Booking.updateOne({ _id: b._id }, { $set: { status: 'paid', paymentStatus: 'paid' } });
    const paid = await ctx(S.convSitter, S.owner, 'owner');
    expect(paid.body.context).toMatchObject({ state: 'booking_paid', nextAction: 'view_booking', awaiting: null });
  });

  test('demande de réservation directe en attente → le gardien a « Répondre », le propriétaire attend', async () => {
    await Booking.deleteMany({ sitterId: S.sitter._id });
    await Booking.create({
      ownerId: S.owner._id, sitterId: S.sitter._id, petIds: [S.pet._id], date: ymd(15), timeSlot: 'morning', status: 'pending', paymentStatus: 'pending',
      pricing: { basePrice: 18, totalPrice: 21.6, commission: 3.6, netPayout: 18, currency: 'EUR' },
    });
    const s = await ctx(S.convSitter, S.sitter, 'sitter');
    expect(s.body.context).toMatchObject({ state: 'booking_waiting_provider', awaiting: 'provider', nextAction: 'answer_booking' });
    const o = await ctx(S.convSitter, S.owner, 'owner');
    expect(o.body.context).toMatchObject({ state: 'booking_waiting_provider', awaiting: 'provider', nextAction: 'view_booking' });
  });

  test('un tiers ne lit pas le résumé (403) ; fil inconnu → 404', async () => {
    expect((await ctx(S.convSitter, S.stranger, 'owner')).status).toBe(403);
    expect((await ctx(String(new mongoose.Types.ObjectId()), S.owner, 'owner')).status).toBe(404);
  });
});

describe('4. Contact refusé : l’étape qui manque est donnée', () => {
  test('propriétaire → gardien sans candidature : 402 + « envoie une demande » ; gardien → propriétaire : « candidate »', async () => {
    const o = await ownerStart(S.sitterAlone, 'sitter');
    expect(o.status).toBe(402);
    expect(o.body).toMatchObject({ code: 'CHAT_ACCESS_REQUIRED', missingStep0812: 'send_request' });
    const s = await providerStart(S.sitterAlone, 'sitter');
    expect(s.status).toBe(402);
    expect(s.body).toMatchObject({ code: 'CHAT_ACCESS_REQUIRED', missingStep0812: 'apply' });
  });
  test('demande de réservation DIRECTE entre eux (sans candidature) → chat ouvert des deux côtés ; coupe-circuit → 402', async () => {
    const b = await Booking.create({
      ownerId: S.owner._id, sitterId: S.sitterAlone._id, petIds: [S.pet._id], date: ymd(12), timeSlot: 'morning', status: 'pending', paymentStatus: 'pending',
      pricing: { basePrice: 20, totalPrice: 24, commission: 4, netPayout: 20, currency: 'EUR' },
    });
    const o = await ownerStart(S.sitterAlone, 'sitter');
    expect([200, 201]).toContain(o.status);
    const s = await providerStart(S.sitterAlone, 'sitter');
    expect([200, 201]).toContain(s.status);
    expect(String(s.body.conversation.id || s.body.conversation._id)).toBe(String(o.body.conversation.id || o.body.conversation._id));
    process.env.CHAT_BOOKING_LINK_0812 = 'off';
    try {
      await Conversation.deleteMany({ sitterId: S.sitterAlone._id });
      const off = await ownerStart(S.sitterAlone, 'sitter');
      expect(off.status).toBe(402);
    } finally {
      delete process.env.CHAT_BOOKING_LINK_0812;
      await Booking.deleteOne({ _id: b._id });
    }
  });
});

// 669 (Daniel) — rappel « pas de numéro » : vrai exactement quand les numéros sont masqués.
test('669 — rappel : sans demande oui, réservation payée non, entre amis oui (671, Daniel)', async () => {
  const alone = await Conversation.create({ ownerId: S.owner._id, sitterId: S.sitterAlone._id });
  const a = await ctx(String(alone._id), S.owner, 'owner');
  expect([a.status, a.body.context, a.body.safeNotice669]).toEqual([200, null, true]);
  const b = await Booking.collection.insertOne({ ownerId: S.owner._id, sitterId: S.sitterAlone._id, status: 'paid', paymentStatus: 'paid' });
  expect((await ctx(String(alone._id), S.owner, 'owner')).body.safeNotice669).toBe(false);
  await Booking.collection.deleteOne({ _id: b.insertedId });
  const f = await Conversation.create({ friendChat: true, participants: [{ userId: S.owner._id, userModel: 'Owner' }, { userId: S.stranger._id, userModel: 'Owner' }] });
  expect((await ctx(String(f._id), S.owner, 'owner')).body.safeNotice669).toBe(true);
});

test('671 (X27) — l’heure reste dans le fil après la réservation ; créneau nommé ou garde sans heure : pas d’heure inventée', async () => {
  const pair = { ownerId: S.owner._id, sitterId: S.sitterAlone._id };
  const conv = (await Conversation.findOne(pair)) || (await Conversation.create(pair));
  for (const [timeSlot, from, to] of [['10:00 AM', '10:00', ''], ['12:30 PM', '12:30', ''], ['12:05 AM', '00:05', ''], ['18:30 - 19:30', '18:30', '19:30'], ['allday', '', ''], ['morning', '', '']]) {
    const b = await Booking.collection.insertOne({ ownerId: S.owner._id, sitterId: S.sitterAlone._id, status: 'accepted', paymentStatus: 'pending', serviceDay: '2099-12-21', timeSlot, updatedAt: new Date() });
    const { slot } = (await ctx(String(conv._id), S.owner, 'owner')).body.context;
    expect([timeSlot, slot.startDay, slot.timeFrom, slot.timeTo]).toEqual([timeSlot, '2099-12-21', from, to]);
    await Booking.collection.deleteOne({ _id: b.insertedId });
  }
});

test('671 (X21) — « [MASQUÉ] » dit dans la langue du destinataire, données brutes intactes', () => {
  const { unmaskLabels671 } = require('../src/utils/maskedLabel671');
  const raw = { preview: 'appelle [MASQUÉ] ou [MASQUÉ], [MASQUÉ]', n: 2 };
  expect(unmaskLabels671(raw, 'fr').preview).toBe('appelle (coordonnées masquées) ou (coordonnées masquées)');
  expect(unmaskLabels671(raw, 'en-US').preview).toContain('(contact details hidden)');
  expect(raw.preview).toContain('[MASQUÉ]');
  const same = { preview: 'On se voit a 18 h' };
  expect(unmaskLabels671(same, 'fr')).toBe(same);
});
