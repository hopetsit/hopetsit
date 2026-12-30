// 30/12/2026 (BOB, ordre écrit de Daniel : « Oui, corrige-le ») — candidature partie en « tarif à venir » : le message au
// prestataire nomme le tarif qui manque VRAIMENT (promenade, visite ou journée), et ce qu'il promet est vrai.
// VRAIS routeurs, VRAIE base Mongo en mémoire, zone fictive lat -35 / lng -30.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
delete process.env.RATE_LATER_665; delete process.env.RATE_TEXT_3012;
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
  return { ...actual, sendEmail: jest.fn(async (to, subject, text, html) => { MAILS.push({ to, subject, text: String(text || ''), html: String(html || '') }); return { messageId: 'mock' }; }), sendTemplatedEmail: jest.fn(async () => ({})) };
});
const PUSHES = [];
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async (m) => { PUSHES.push(m); return { successCount: m.tokens.length, failureCount: 0, responses: m.tokens.map(() => ({ success: true })) }; }) }) }));
jest.mock('../src/sockets', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0) }));
jest.mock('../src/sockets/emitter', () => ({
  emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0), emitToConversation: jest.fn(), emitChatMessage: jest.fn(),
  isUserOnline: jest.fn(async () => false), isConversationOpenFor: jest.fn(async () => false), touchConversationOpen: jest.fn(async () => {}),
  buildPresenceIndex: jest.fn(async () => new Map()), isIdentityOnline: jest.fn(() => false),
}));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: jest.fn(async () => ({})) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));
jest.mock('../src/services/paymentAlert0410', () => new Proxy({}, { get: () => jest.fn(async () => null) }));
jest.mock('../src/utils/geocodeCity', () => ({
  baseCityName: (c) => String(c || ''), geocodeCity: jest.fn(async () => null), peekCity: () => undefined, warmCities: () => {}, ensureAnchorsLoaded: async () => {},
}));

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { suivreMailsCandidature } = require('./helpers2312/calme');



const PASS = 'MotDePasseTest3012!';
const ZONE = { type: 'Point', coordinates: [-30, -35] };
const LOC = { city: 'Zone test', lat: -35, lng: -30 };
const LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const hdr = (id, role) => ({ 'x-test-user': String(id), 'x-test-role': role, 'X-App-Version': 'web' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const d = (n) => `${new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)}T00:00:00.000Z`;
const { rateMissingTemplate } = require('../src/utils/rateMissingTemplate3012');
const sender = require('../src/services/notificationSender');
const { repriceAfterRateChange } = require('../src/services/applicationRepricing620');
let mongo; let app; let Sitter; let Walker; let Application; let Notification;
const S = {};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  const Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  const Pet = require('../src/models/Pet'); const Post = require('../src/models/Post'); Application = require('../src/models/Application');
  require('../src/models/Conversation'); require('../src/models/Message'); require('../src/models/Booking'); require('../src/models/Block'); Notification = require('../src/models/Notification');
  await Promise.all([Owner.init(), Sitter.init(), Walker.init(), Pet.init(), Post.init(), Application.init()]);
  S.base = { password: PASS, city: 'Zone test', country: 'FR', currency: 'EUR', verified: true, location: ZONE, appLocale: 'fr' };
  S.owner = await Owner.create({ ...S.base, name: 'Marie Test', email: 'bob3012+owner@example.test', acceptedTerms: true });
  S.pet = await Pet.create({ ownerId: S.owner._id, petName: 'Rex', petType: 'dog' });
  app = express();
  app.use(express.json());
  app.use('/posts', require('../src/routes/postRoutes'));
  app.use('/applications', require('../src/routes/applicationRoutes'));
  S.mailsPartis = suivreMailsCandidature();
  const mk = async (extra) => {
    const p = await request(app).post('/posts').set(hdr(S.owner._id, 'owner')).send({
      body: 'Demande de test, zone test.', language: 'fr', animalCount: 1, location: LOC, petIds: [String(S.pet._id)],
      startDate: d(30), endDate: d(30), animalTypes: ['dog'], ...extra,
    });
    expect(p.status).toBe(201);
    return p.body.post;
  };
  S.balade = await mk({ serviceTypes: ['dog_walking'], walkDurationMinutes: 30, duration: 30 });
  S.visite = await mk({ serviceTypes: ['home_visit'], visitsPerDay: 1, endDate: d(32) });
  S.sansDates = await mk({ serviceTypes: ['dog_walking'], walkDurationMinutes: 30, duration: 30, dateMode: 'tbd', startDate: undefined, endDate: undefined });
  S.garde = await mk({ serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', endDate: d(32) });
  await wait(300);
}, 180000);
afterAll(async () => {
  try { require('../src/services/applicationEmail2610').stopApplicationEmailScheduler(); } catch (_) { /* pas démarré */ }
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
}, 60000);
beforeEach(() => { MAILS.length = 0; PUSHES.length = 0; });
afterEach(() => { delete process.env.RATE_TEXT_3012; });

const apply = async (who, post, role, serviceType) => {
  const r = await request(app).post(`/applications?ownerId=${S.owner._id}`).set(hdr(who._id, role)).send({
    postId: post.id, description: 'Disponible.', timeSlot: 'morning', serviceType, serviceDate: d(30),
    ...(serviceType === 'house_sitting' ? { houseSittingVenue: 'owners_home' } : {}), ...(serviceType === 'dog_walking' ? { duration: 30 } : {}),
  });
  await S.mailsPartis();
  await wait(900);
  return r;
};
const myPrice = async (id, who, net) => { const r = await request(app).post(`/applications/${id}/my-price`).set(hdr(who._id, 'sitter')).send({ net }); await wait(300); return r; };
const idOf = (r) => String(r.body.application.id || r.body.application._id);
const bell = (who) => Notification.find({ recipientId: who._id, type: 'application_service_changed' }).lean();
const mailOf = (who) => MAILS.filter((m) => m.to === who.email);
let n = 0;
const mkSitter = (extra) => Sitter.create({ ...S.base, name: 'Gardienne Test', email: `bob3012+s${n += 1}@example.test`, ...extra });
const mkWalker = (extra) => Walker.create({ ...S.base, name: 'Promeneuse Test', email: `bob3012+w${n += 1}@example.test`, ...extra });
const RATE30 = [{ durationMinutes: 30, basePrice: 12, currency: 'EUR', enabled: true }];

describe('3012 — quel message', () => {
  test('selon le profil et la demande ; interrupteur', () => {
    expect(rateMissingTemplate({ providerRole: 'sitter', unit: 'walk' })).toBe('rate_walk_offer_3012');
    expect(rateMissingTemplate({ unit: 'walk', tbd: false })).toBe('rate_walk_offer_3012');
    expect(rateMissingTemplate({ providerRole: 'sitter', unit: 'walk', tbd: true })).toBe('rate_walk_dates_3012');
    expect(rateMissingTemplate({ providerRole: 'walker', unit: 'walk', tbd: true })).toBe('rate_walk_3012');
    expect(rateMissingTemplate({ providerRole: 'walker', unit: 'walk' })).toBe('rate_walk_3012');
    expect(rateMissingTemplate({ providerRole: 'sitter', unit: 'visit' })).toBe('rate_visit_3012');
    for (const unit of ['day', 'night', '', undefined]) expect(rateMissingTemplate({ providerRole: 'sitter', unit })).toBe('rate_to_confirm_2511');
    expect(rateMissingTemplate()).toBe('rate_to_confirm_2511');
    process.env.RATE_TEXT_3012 = 'off';
    expect(rateMissingTemplate({ providerRole: 'sitter', unit: 'walk' })).toBe('rate_to_confirm_2511');
  });
});

describe('3012 — textes des 9 langues', () => {
  // libellés EXACTS de l'app 675 : nav_bookings, resa664_tab_requests, bh0812_link_applications, price665_propose_first, nav_profile, dz667_q_rates (tuile),
  // dates620_rates_walk_title, dates620_rates_visit_title ; du site : rates_title, rates_walk, rates_visit (dates620.ts), rates_sitting laissé à 2511b
  const L = {
    fr: ['Réservations', 'Demandes', 'Mes candidatures', 'Proposer mon prix', 'Profil', 'Tarifs', 'Promenade — par balade', 'Visite à domicile — par visite', 'Mes tarifs par service', 'Promenade', 'Visite à domicile'],
    en: ['Bookings', 'Requests', 'My applications', 'Suggest my price', 'Profile', 'Rates', 'Walk — per walk', 'Home visit — per visit', 'My rates per service', 'Dog walking', 'Home visit'],
    es: ['Reservas', 'Solicitudes', 'Mis candidaturas', 'Proponer mi precio', 'Perfil', 'Tarifas', 'Paseo — por paseo', 'Visita a domicilio — por visita', 'Mis tarifas por servicio', 'Paseo', 'Visita a domicilio'],
    de: ['Buchungen', 'Anfragen', 'Meine Bewerbungen', 'Meinen Preis vorschlagen', 'Profil', 'Preise', 'Spaziergang — pro Spaziergang', 'Hausbesuch — pro Besuch', 'Meine Tarife pro Service', 'Gassi-Service', 'Hausbesuch'],
    it: ['Prenotazioni', 'Richieste', 'Le mie candidature', 'Proponi il mio prezzo', 'Profilo', 'Tariffe', 'Passeggiata — a passeggiata', 'Visita a domicilio — a visita', 'Le mie tariffe per servizio', 'Passeggiata', 'Visita a domicilio'],
    pt: ['Reservas', 'Pedidos', 'As minhas candidaturas', 'Propor o meu preço', 'Perfil', 'Preços', 'Passeio — por passeio', 'Visita ao domicílio — por visita', 'As minhas tarifas por serviço', 'Passeio', 'Visita ao domicílio'],
    ko: ['예약', '요청', '내 지원', '내 가격 제안하기', '프로필', '요금', '산책 — 산책 1회 기준', '방문 돌봄 — 방문 1회 기준', '서비스별 내 요금', '산책', '방문 돌봄'],
    ja: ['予約', '依頼', '応募一覧', '自分の金額を提案する', 'プロフィール', '料金', 'お散歩 — 1回ごと', '訪問ケア — 1回ごと', 'サービス別の料金', 'お散歩', '自宅訪問'],
    pl: ['Rezerwacje', 'Prośby', 'Moje zgłoszenia', 'Zaproponuj moją cenę', 'Profil', 'Ceny', 'Spacer — za spacer', 'Wizyta domowa — za wizytę', 'Moje stawki za usługę', 'Spacer', 'Wizyta domowa'],
  };
  const clean = (x) => x.replace(/^[«„"‘「]\s?|\s?[»“”"’」]$/g, '');
  /** Les 3 gestes, chacun avec ses mots en gras, dans l'ordre : le CHEMIN est contrôlé, pas seulement les mots. */
  const gestes = (html) => [...html.matchAll(/<li>(.*?)<\/li>/g)].map((m) => [...m[1].matchAll(/<strong>(.*?)<\/strong>/g)].map((x) => clean(x[1])));
  test.each(LANGS)('%s : court, 3 gestes, vrai chemin dans l\'ordre, aucun tarif à la journée réclamé', (l) => {
    const j = require(`../src/locales/${l}/notifications.json`);
    const day = j.rate_to_confirm_2511;
    for (const k of ['rate_walk_offer_3012', 'rate_walk_dates_3012', 'rate_walk_3012', 'rate_visit_3012']) {
      const r = j[k];
      expect(Object.keys(r).sort()).toEqual(['body', 'emailBody', 'emailSubject', 'title']);
      expect([...r.title].length).toBeLessThanOrEqual(36);
      expect([...r.body].length).toBeLessThanOrEqual(100);
      expect(r.title.startsWith('💶 ')).toBe(true);
      expect(`${r.title}${r.body}${r.emailSubject}`).not.toMatch(/[{}<>]/);
      expect(r.emailBody.split('{{emailLink}}')).toHaveLength(2);
      expect(r.emailBody.replace('{{emailLink}}', '')).not.toMatch(/[{}]|undefined|IBAN/);
      expect((r.emailBody.match(/<li>/g) || []).length).toBe(3);
      expect(r.title).not.toBe(day.title);
      expect(r.emailSubject).not.toBe(day.emailSubject);
      if (l !== 'en') expect(r.emailBody).not.toBe(require('../src/locales/en/notifications.json')[k].emailBody);
    }
    const [resa, demandes, cand, propose, profil, tuile, appW, appV, siteT, siteW, siteV] = L[l];
    const offer = gestes(j.rate_walk_offer_3012.emailBody);
    expect(offer.slice(0, 2)).toEqual([[resa, demandes, cand], [propose]]);
    expect(j.rate_walk_offer_3012.body.endsWith([resa, demandes, cand, propose].join(' › '))).toBe(true);
    const dates = gestes(j.rate_walk_dates_3012.emailBody);
    expect(dates[0]).toEqual([resa, demandes, cand]);
    expect(dates[2]).toEqual([propose]);
    expect(gestes(j.rate_walk_3012.emailBody).slice(0, 2)).toEqual([[profil, tuile, siteT], [appW, siteW]]);
    expect(gestes(j.rate_visit_3012.emailBody).slice(0, 2)).toEqual([[profil, tuile, siteT], [appV, siteV]]);
    expect(day.emailBody).toContain(siteT); // le message « par jour » menait à une page du site sans grille
    expect(day.emailBody).not.toContain('IBAN');
  });
});

describe('3012 — du vrai envoi à la vraie suite', () => {
  test('gardienne avec 20 €/jour sur une promenade : « Proposer mon prix », et ce geste suffit (un seul candidat, un vrai prix)', async () => {
    const s = await mkSitter({ dailyRate: 20, weeklyRate: 150, visitRate: 14 });
    const r = await apply(s, S.balade, 'sitter', 'dog_walking');
    expect(r.status).toBe(201);
    expect(r.body.application.pricing.stale).toBe(true);
    const b = await bell(s);
    expect(b).toHaveLength(1);
    expect(b[0].title).toBe('💶 Propose ton prix de promenade');
    expect(b[0].data.templateKey).toBe('rate_walk_offer_3012');
    for (const l of LANGS) expect(sender.renderNotificationContent('application_service_changed', b[0].data, l).title).toBe(require(`../src/locales/${l}/notifications.json`).rate_walk_offer_3012.title);
    const m = mailOf(s);
    expect(m).toHaveLength(1);
    expect(m[0].subject).toContain('Il manque ton prix pour cette promenade');
    expect(m[0].html).toContain('Proposer mon prix');
    expect(`${m[0].subject}${m[0].html}`).not.toMatch(/journée|\{\{|undefined/);
    // ses tarifs de garde n'y changent rien : c'est pour cela qu'on ne l'envoie pas dans « Mes tarifs »
    await Sitter.updateOne({ _id: s._id }, { $set: { dailyRate: 25, hourlyRate: 10 } });
    await repriceAfterRateChange({ providerId: s._id, providerRole: 'sitter' });
    expect((await Application.findById(idOf(r)).lean()).pricing.stale).toBe(true);
    // le geste demandé : le bouton est là (canPropose) et le prix part
    const mine = await myPrice(idOf(r), s, 12);
    expect(mine.status).toBe(200);
    const a = await Application.findById(idOf(r)).lean();
    expect(a.pricing).toMatchObject({ netPayout: 12, totalPrice: 14.4 });
    expect(a.pricing.stale).not.toBe(true);
    expect(await Application.countDocuments({ postId: S.balade.id, sitterId: s._id })).toBe(1);
  }, 60000);

  test('promenade aux dates pas encore fixées : « dis ton prix », car l\'envoi du prix est refusé ; il marche une fois les dates fixées', async () => {
    const s = await mkSitter({ dailyRate: 20 });
    const r = await apply(s, S.sansDates, 'sitter', 'dog_walking');
    expect(r.status).toBe(201);
    expect(r.body.application.pricing.stale).toBe(true);
    const b = await bell(s);
    expect(b.map((x) => x.title)).toEqual(['💶 Dis ton prix de promenade']);
    expect((await myPrice(idOf(r), s, 12)).body.code).toBe('DATES_REQUIRED');
    const fix = await request(app).patch(`/posts/${S.sansDates.id}`).set(hdr(S.owner._id, 'owner')).send({ dateMode: 'exact', startDate: d(31), endDate: d(31) }); // vraie route du propriétaire
    expect(fix.status).toBe(200);
    await wait(600);
    expect((await myPrice(idOf(r), s, 12)).status).toBe(200);
    expect((await Application.findById(idOf(r)).lean()).pricing).toMatchObject({ netPayout: 12, totalPrice: 14.4 });
  }, 60000);

  test('promeneuse sans tarif sur une promenade : « ajoute ton prix de promenade », puis la candidature se met à jour toute seule', async () => {
    const w = await mkWalker({});
    const r = await apply(w, S.balade, 'walker', 'dog_walking');
    expect(r.status).toBe(201);
    expect(r.body.application.pricing.stale).toBe(true);
    const b = await bell(w);
    expect(b).toHaveLength(1);
    expect(b[0].title).toBe('💶 Ajoute ton prix de promenade');
    expect(mailOf(w)[0].html).toContain('Promenade — par balade');
    await Walker.updateOne({ _id: w._id }, { $set: { walkRates: RATE30 } });
    await repriceAfterRateChange({ providerId: w._id, providerRole: 'walker' });
    const a = await Application.findById(idOf(r)).lean();
    expect(a.pricing.stale).not.toBe(true);
    expect(a.pricing.basePrice).toBe(12);
  }, 60000);

  test('gardienne sans prix par visite sur des visites : « ajoute ton prix par visite », puis mise à jour toute seule', async () => {
    const s = await mkSitter({ hourlyRate: 10 }); // avec un tarif à la journée, la visite a déjà un prix (règle existante)
    const r = await apply(s, S.visite, 'sitter', 'home_visit');
    expect(r.status).toBe(201);
    expect(r.body.application.pricing.stale).toBe(true);
    expect((await bell(s)).map((x) => x.title)).toEqual(['💶 Ajoute ton prix par visite']);
    expect(mailOf(s)[0].html).toContain('Visite à domicile — par visite');
    await Sitter.updateOne({ _id: s._id }, { $set: { visitRate: 14 } });
    await repriceAfterRateChange({ providerId: s._id, providerRole: 'sitter' });
    const a = await Application.findById(idOf(r)).lean();
    expect(a.pricing.stale).not.toBe(true);
    expect(a.pricing.basePrice).toBeGreaterThan(0);
  }, 60000);

  test('garde à la journée : message d\'avant, inchangé', async () => {
    const s = await mkSitter({ hourlyRate: 30 });
    const r = await apply(s, S.garde, 'sitter', 'house_sitting');
    expect(r.status).toBe(201);
    expect(r.body.application.pricing.stale).toBe(true);
    const b = await bell(s);
    expect(b.map((x) => x.title)).toEqual(['💶 Ajoute ton prix par jour']);
    expect(b[0].data.templateKey).toBe('rate_to_confirm_2511');
    expect(mailOf(s)[0].subject).toContain('tarif à la journée');
  }, 60000);

  test('une candidature AVEC un prix ne reçoit aucun de ces messages', async () => {
    const s = await mkSitter({ dailyRate: 20 });
    const r = await apply(s, S.garde, 'sitter', 'house_sitting');
    expect(r.status).toBe(201);
    expect(r.body.application.pricing.stale).not.toBe(true);
    expect(await bell(s)).toHaveLength(0);
    expect(mailOf(s)).toHaveLength(0);
  }, 60000);

  test('RATE_TEXT_3012=off : ancien message', async () => {
    process.env.RATE_TEXT_3012 = 'off';
    const s = await mkSitter({ dailyRate: 20 });
    expect((await apply(s, S.balade, 'sitter', 'dog_walking')).status).toBe(201);
    expect((await bell(s)).map((x) => x.title)).toEqual(['💶 Ajoute ton prix par jour']);
  }, 60000);
});
