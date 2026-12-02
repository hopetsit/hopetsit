// 652 (PAM, 02/12/2026) — POST /ad-leads/site { placeCity, placePicked } : la ville choisie dans l'app (GET /geo/postal)
// part avec la demande si elle fait partie des villes du code ; sinon rien ne change.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/notificationService', () => ({ createNotificationSafe: jest.fn(async () => null) }));
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => null), leadOwnerEmailLink: jest.fn(async (r, u, l) => `${l}?k=signed`) }));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn() }), auth: () => ({ verifyIdToken: async (t) => { if (global.__FBZ && global.__FBZ[t]) return global.__FBZ[t]; throw new Error('no'); } }) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: jest.fn(async () => ({})) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));
const MAILS = [];
jest.mock('../src/services/emailService', () => ({
  sendEmail: jest.fn(async (to, subject, text, html) => { MAILS.push({ to, subject, text, html }); return { messageId: 'mock' }; }),
  sendVerificationEmail: jest.fn(async () => {}), sendPasswordResetEmail: jest.fn(async () => {}), sendTemplatedEmail: jest.fn(async () => ({})),
}));
const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let Owner; let Sitter; let Post; let AdLead;
const D = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const NAV = { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1' };
const site = (body) => request(app).post('/ad-leads/site').send(body);
const social = (idToken) => request(app).post('/auth/email-first/social').send({ idToken, lang: 'fr' });
const jeton = (nom, payload) => { global.__FBZ = { ...(global.__FBZ || {}), [nom]: payload }; return nom; };
const G = (email, extra = {}) => ({ uid: `u-${email}`, email, email_verified: true, name: 'Léa Martin', firebase: { sign_in_provider: 'google.com' }, ...extra });
const APP = (email, proof, extra = {}) => ({
  email, ...(proof ? { emailProof: proof } : {}), firstName: 'Léa', canConfirmPlace: true, service: 'garde', animal: 'chien', startDate: D(5), endDate: D(8),
  postalCode: '75011', country: 'FR', lang: 'fr', appLocale: 'fr', campaign: 'app_649', page: 'app', website: '', ...extra,
});
const codeOf = (mail) => { const m = /\b(\d{6})\b/.exec(mail.text); return m ? m[1] : ''; };
async function proofFor(email) {
  await request(app).post('/auth/email-first/send').send({ email, lang: 'fr', allowExisting: true }).expect(200);
  const r = await request(app).post('/auth/email-first/check').send({ email, code: codeOf(MAILS.filter((m) => m.to === email).slice(-1)[0]) }).expect(200);
  return r.body.emailProof;
}
// Faux Nominatim : réponses par (pays|*) + code ; compte les appels.
let NOMI = {}; let nomiCalls = []; let GOUV = {};
const vraiFetch = global.fetch;
beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Post = require('../src/models/Post'); AdLead = require('../src/models/AdLead2210');
  await Promise.all([Owner.init(), Sitter.init(), Post.init(), AdLead.init()]);
  app = express(); app.use(express.json());
  app.use('/auth', require('../src/routes/authRoutes'));
  app.use('/ad-leads', require('../src/routes/adLeads2210'));
  global.fetch = async (u) => {
    const url = new URL(String(u));
    if (url.host === 'geo.api.gouv.fr') { const g = GOUV[url.searchParams.get('codePostal')]; nomiCalls.push(`gouv:${url.searchParams.get('codePostal')}`); return { ok: true, status: 200, json: async () => (g || []) }; }
    if (!url.host.includes('nominatim')) throw new Error('réseau interdit dans ce test');
    const libre = url.searchParams.get('q');
    const code = url.searchParams.get('postalcode'); const one = url.searchParams.get('country'); const many = url.searchParams.get('countrycodes');
    nomiCalls.push(libre ? `q:${libre}` : `${one || `*${many.split(',').length}`}:${code}`);
    const hit = libre ? NOMI[`Q:${libre}`] : NOMI[`${one ? one.toUpperCase() : '*'}:${code}`];
    if (hit === 'PANNE') return { ok: false, status: 503, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => (hit || []) };
  };
}, 120000);
afterAll(async () => { global.fetch = vraiFetch; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => {
  require('../src/routes/emailFirst1711')._resetForTest();
  require('../src/routes/adLeadsSite3110')._resetForTest();
  require('../src/routes/demandeCode0811')._resetForTest();
  require('../src/utils/geocodePostal2310')._resetForTest(); GOUV = {}; delete process.env.APP_PLACE_CITY_652;
  delete process.env.POSTAL_GEOCODE; delete process.env.APP_POSTAL_ABROAD_649; delete process.env.AD_LEAD_ACCOUNT_AT_CLICK_1711; delete process.env.EMAIL_FIRST_1711;
  NOMI = { 'FR:75011': [{ lat: '48.8591', lon: '2.3801', address: { city: 'Paris', country_code: 'fr' } }] }; nomiCalls = []; global.__FBZ = null; MAILS.length = 0;
});
const TEMECULA = [{ lat: '33.49', lon: '-117.15', address: { city: 'Temecula', country_code: 'us' } }];
const VILLENEUVE = [{ lat: '48.927', lon: '2.3268', address: { town: 'Villeneuve-la-Garenne', country_code: 'fr' } }];
const US_APP = (email, proof, extra = {}) => APP(email, proof, { postalCode: '92390', country: 'US', lang: 'en', appLocale: 'en', firstName: 'Maria', ...extra });

const CERGY = [{ lat: '49.04', lon: '2.04', address: { city: 'Cergy', country_code: 'fr' } }];
const COMMUNES_95000 = [
  { nom: 'Cergy', centre: { coordinates: [2.04, 49.04] } },
  { nom: 'Neuville-sur-Oise', centre: { coordinates: [2.06, 49.01] } },
];

describe('Ville choisie dans l\'app (652)', () => {
  test('95000 + « Neuville-sur-Oise » choisie : la demande est placée à Neuville, à sa position', async () => {
    NOMI['FR:95000'] = CERGY; GOUV['95000'] = COMMUNES_95000;
    const email = 'neuville.652@example.com';
    const ok = await site(APP(email, await proofFor(email), { postalCode: '95000', placeCity: 'neuville-sur-oise', placePicked: true })).expect(200);
    expect(ok.body.city).toBe('Neuville-sur-Oise');
    const lead = await AdLead.findOne({ email }).lean();
    expect([lead.city, lead.lat, lead.lng]).toEqual(['Neuville-sur-Oise', 49.01, 2.06]);
    expect(typeof ok.body.notified).toBe('number');
  }, 60000);

  test('ville qui n\'est pas dans la liste du code (« Lyon ») : ignorée, la ville du code reste', async () => {
    NOMI['FR:95000'] = CERGY; GOUV['95000'] = COMMUNES_95000;
    const email = 'lyon.652@example.com';
    const ok = await site(APP(email, await proofFor(email), { postalCode: '95000', placeCity: 'Lyon' })).expect(200);
    expect(ok.body.city).toBe('Cergy');
  }, 60000);

  test('sans placeCity : aucun appel de plus (comportement d\'avant)', async () => {
    const email = 'sans.652@example.com';
    await site(APP(email, await proofFor(email))).expect(200);
    expect(nomiCalls).toEqual(['fr:75011']);
  }, 60000);

  test('coupe-circuit APP_PLACE_CITY_652=off : ville choisie ignorée', async () => {
    NOMI['FR:95000'] = CERGY; GOUV['95000'] = COMMUNES_95000;
    process.env.APP_PLACE_CITY_652 = 'off';
    const email = 'off.652@example.com';
    const ok = await site(APP(email, await proofFor(email), { postalCode: '95000', placeCity: 'Neuville-sur-Oise' })).expect(200);
    expect(ok.body.city).toBe('Cergy');
  }, 60000);

  test('téléphone US + 92390, Temecula TOUCHÉE dans la liste : publiée sans reposer la question', async () => {
    NOMI['US:92390'] = [{ lat: '33.49', lon: '-117.15', address: { city: 'Temecula', country_code: 'us' } }];
    NOMI['FR:92390'] = [{ lat: '48.927', lon: '2.3268', address: { town: 'Villeneuve-la-Garenne', country_code: 'fr' } }];
    const email = 'temecula.652@example.com';
    const ok = await site(APP(email, await proofFor(email), { postalCode: '92390', country: 'US', lang: 'en', appLocale: 'en', placeCity: 'Temecula', placePicked: true })).expect(200);
    expect([ok.body.country, ok.body.city]).toEqual(['US', 'Temecula']);
    // sans « touchée » (ville seulement affichée) : la question reste posée (règle du 02/12 inchangée)
    const e2 = 'temecula2.652@example.com';
    await site(APP(e2, await proofFor(e2), { postalCode: '92390', country: 'US', lang: 'en', appLocale: 'en', placeCity: 'Temecula' })).expect(409);
  }, 60000);
  // ── ZOE 02/12 (contrôle indépendant du lot 652) ──
  test('ZOE — téléphone US + 92390, Villeneuve-la-Garenne TOUCHÉE (l\'app envoie country FR) : placée en France, pas à Temecula', async () => {
    NOMI['US:92390'] = TEMECULA; NOMI['FR:92390'] = VILLENEUVE;
    GOUV['92390'] = [{ nom: 'Villeneuve-la-Garenne', centre: { coordinates: [2.3231, 48.9354] } }];
    const email = 'villeneuve.zoe652@example.com';
    const ok = await site(US_APP(email, await proofFor(email), { country: 'FR', placeCity: 'Villeneuve-la-Garenne', placePicked: true })).expect(200);
    expect([ok.body.country, ok.body.city]).toEqual(['FR', 'Villeneuve-la-Garenne']);
    const lead = await AdLead.findOne({ email }).lean();
    expect(lead.lat).toBeGreaterThan(48); expect(lead.lng).toBeGreaterThan(2);
  }, 60000);

  test('ZOE — téléphone US + 92390 + placeCity « Villeneuve-la-Garenne » mais country US : JAMAIS placée en France sans la question', async () => {
    NOMI['US:92390'] = TEMECULA; NOMI['FR:92390'] = VILLENEUVE;
    const email = 'injecte.zoe652@example.com';
    const r = await site(US_APP(email, await proofFor(email), { placeCity: 'Villeneuve-la-Garenne', placePicked: true }));
    expect(r.status).toBe(409);
    expect(await AdLead.countDocuments({ email })).toBe(0);
  }, 60000);

  test('ZOE — placeCity d\'une ville d\'un autre code (Marseille avec 75011) : ignorée, Paris reste', async () => {
    GOUV['75011'] = [{ nom: 'Paris', centre: { coordinates: [2.38, 48.859] } }];
    const email = 'marseille.zoe652@example.com';
    const ok = await site(APP(email, await proofFor(email), { placeCity: 'Marseille', placePicked: true })).expect(200);
    expect(ok.body.city).toBe('Paris');
    const lead = await AdLead.findOne({ email }).lean();
    expect(lead.lat).toBeCloseTo(48.8591, 3);
  }, 60000);
});
