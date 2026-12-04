// 653 (04/12/2026) — POST /ad-leads/site { place653 } : le lieu CHOISI par la personne (pays choisi + ville vue à l'écran)
// fait foi ; reproduit d'abord le défaut vu par Daniel (06700 placé en Espagne).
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
let NOMI = {}; let calls = []; let GOUV = {};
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
    if (url.host === 'geo.api.gouv.fr') { const k = url.searchParams.get('codePostal'); calls.push(`gouv:${k}`); const g = GOUV[k]; if (g === 'PANNE') return { ok: false, status: 503, json: async () => ({}) }; return { ok: true, status: 200, json: async () => (g || []) }; }
    if (!url.host.includes('nominatim')) throw new Error('réseau interdit dans ce test');
    const city = url.searchParams.get('city'); const code = url.searchParams.get('postalcode');
    const one = url.searchParams.get('country'); const many = url.searchParams.get('countrycodes') || '';
    const key = city ? `CITY:${many.toUpperCase()}:${city.toLowerCase()}` : one ? `${one.toUpperCase()}:${code}` : many.includes(',') ? `*:${code}` : `${many.toUpperCase()}:${code}`;
    calls.push(key);
    const hit = NOMI[key];
    if (hit === 'PANNE') return { ok: false, status: 503, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => (hit || []) };
  };
}, 120000);
afterAll(async () => { global.fetch = vraiFetch; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => {
  require('../src/routes/emailFirst1711')._resetForTest();
  require('../src/routes/adLeadsSite3110')._resetForTest();
  require('../src/routes/demandeCode0811')._resetForTest();
  require('../src/utils/geocodePostal2310')._resetForTest(); GOUV = {}; NOMI = {}; calls = []; global.__FBZ = null; MAILS.length = 0;
  delete process.env.GEO_PLACE_653; delete process.env.POSTAL_GEOCODE;
});
const SLV = [{ nom: 'Saint-Laurent-du-Var', centre: { coordinates: [7.1822, 43.6865] } }];
const VILLANUEVA = [{ lat: '38.9785', lon: '-5.7971', address: { city: 'Villanueva de la Serena', country_code: 'es' } }];
const P = (city, country, lat, lng, postalCode) => ({ place653: { city, country, lat, lng, ...(postalCode ? { postalCode } : {}) } });

describe('Lieu choisi par la personne (653)', () => {
  test('REPRODUCTION du défaut : app 652, téléphone réglé Espagne, 06700 → la demande part en ESPAGNE', async () => {
    NOMI['ES:06700'] = VILLANUEVA;
    const email = 'avant.653@example.com';
    const ok = await site(APP(email, await proofFor(email), { postalCode: '06700', country: 'ES' })).expect(200);
    expect([ok.body.country, ok.body.city]).toEqual(['ES', 'Villanueva de la Serena']);
  }, 60000);

  test('653 : téléphone réglé Espagne MAIS France choisie + Saint-Laurent-du-Var → placée en France, à la position de la source', async () => {
    GOUV['06700'] = SLV; NOMI['ES:06700'] = VILLANUEVA;
    const email = 'slv.653@example.com';
    // l'app envoie aussi les anciens champs ; une position fantaisiste côté client ne compte pas (celle de la source fait foi)
    const ok = await site(APP(email, await proofFor(email), { postalCode: '06700', country: 'FR', placeCity: 'Saint-Laurent-du-Var', ...P('Saint-Laurent-du-Var', 'FR', 10, 10, '06700') })).expect(200);
    expect([ok.body.country, ok.body.city]).toEqual(['FR', 'Saint-Laurent-du-Var']);
    const lead = await AdLead.findOne({ email }).lean();
    expect([lead.country, lead.city, lead.lat, lead.lng, lead.postalCode, lead.positionSource]).toEqual(['FR', 'Saint-Laurent-du-Var', 43.6865, 7.1822, '06700', 'place']);
    const post = await Post.findOne({}).sort({ createdAt: -1 }).lean();
    expect(post.location.city).toBe('Saint-Laurent-du-Var');
  }, 60000);

  test('653 : le pays du lieu choisi fait foi même si `country` (ancien champ) dit autre chose ; aucune question 409', async () => {
    NOMI['US:92390'] = [{ lat: '33.49', lon: '-117.15', address: { city: 'Temecula', country_code: 'us' } }];
    GOUV['92390'] = [{ nom: 'Villeneuve-la-Garenne', centre: { coordinates: [2.3231, 48.9354] } }];
    const email = 'maria.653@example.com';
    const ok = await site(APP(email, await proofFor(email), { postalCode: '92390', country: 'US', lang: 'en', appLocale: 'en', ...P('Villeneuve-la-Garenne', 'FR', 48.93, 2.32, '92390') })).expect(200);
    expect([ok.body.country, ok.body.city]).toEqual(['FR', 'Villeneuve-la-Garenne']);
  }, 60000);

  test('653 : France choisie + 75201 tapé à Dallas puis « États-Unis » touché → Dallas, sans 409', async () => {
    NOMI['US:75201'] = [{ lat: '32.78', lon: '-96.8', address: { city: 'Dallas', country_code: 'us' } }];
    const email = 'dallas.653@example.com';
    const ok = await site(APP(email, await proofFor(email), { postalCode: '75201', country: 'US', ...P('Dallas', 'US', 32.78, -96.8, '75201') })).expect(200);
    expect([ok.body.country, ok.body.city]).toEqual(['US', 'Dallas']);
  }, 60000);

  test('653 : ville tapée sans code postal (hors France) → placée à la ville trouvée', async () => {
    NOMI['CITY:US:southlake'] = [{ lat: '32.94', lon: '-97.13', address: { city: 'Southlake', country_code: 'us', state: 'Texas' } }];
    const email = 'southlake.653@example.com';
    const ok = await site(APP(email, await proofFor(email), { postalCode: '', country: 'US', lang: 'en', appLocale: 'en', ...P('Southlake', 'US', 32.9, -97.1) })).expect(200);
    expect([ok.body.country, ok.body.city]).toEqual(['US', 'Southlake']);
    const lead = await AdLead.findOne({ email }).lean();
    expect([lead.lat, lead.lng]).toEqual([32.94, -97.13]);
  }, 60000);

  test('ZOE 653 : deux villes du même nom (Springfield) → celle touchée à l\'écran (la plus proche du point envoyé), position de la source', async () => {
    NOMI['CITY:US:springfield'] = [
      { lat: '39.80', lon: '-89.64', address: { city: 'Springfield', country_code: 'us', state: 'Illinois' } },
      { lat: '37.21', lon: '-93.29', address: { city: 'Springfield', country_code: 'us', state: 'Missouri' } },
    ];
    const email = 'springfield.653@example.com';
    await site(APP(email, await proofFor(email), { postalCode: '', country: 'US', lang: 'en', appLocale: 'en', ...P('Springfield', 'US', 37.2, -93.3) })).expect(200);
    const lead = await AdLead.findOne({ email }).lean();
    expect([lead.lat, lead.lng]).toEqual([37.21, -93.29]);
  }, 60000);

  test('ZOE 653 : pays hors des 18 proposés (« BR ») → lieu ignoré, aucune recherche lancée pour ce pays', async () => {
    NOMI['FR:75011'] = [{ lat: '48.8591', lon: '2.3801', address: { city: 'Paris', country_code: 'fr' } }];
    const email = 'bresil.653@example.com';
    const ok = await site(APP(email, await proofFor(email), { ...P('Rio', 'BR', -22.9, -43.2) })).expect(200);
    expect([ok.body.country, ok.body.city]).toEqual(['FR', 'Paris']);
    expect(calls.some((k) => /BR/.test(k))).toBe(false);
  }, 60000);

  test('653 : ville qui N\'EST PAS dans ce code (« Lyon » pour 06700) → lieu ignoré, règles d\'avant (ville du code)', async () => {
    GOUV['06700'] = SLV; NOMI['FR:06700'] = [{ lat: '43.68', lon: '7.18', address: { city: 'Saint-Laurent-du-Var', country_code: 'fr' } }];
    const email = 'lyon.653@example.com';
    const ok = await site(APP(email, await proofFor(email), { postalCode: '06700', country: 'FR', ...P('Lyon', 'FR', 45.76, 4.83, '06700') })).expect(200);
    expect(ok.body.city).toBe('Saint-Laurent-du-Var');
  }, 60000);

  test('653 : ville seule introuvable et pas de code postal → 400 POSTAL_REQUIRED (rien créé)', async () => {
    const email = 'rien.653@example.com';
    const r = await site(APP(email, await proofFor(email), { postalCode: '', country: 'US', ...P('Zzzz', 'US', 30, -90) })).expect(400);
    expect(r.body.code).toBe('POSTAL_REQUIRED');
    expect(await AdLead.countDocuments({ email })).toBe(0);
  }, 60000);

  test('653 : source en panne → le lieu vu à l\'écran est gardé (jamais de blocage)', async () => {
    GOUV['06700'] = 'PANNE'; NOMI['FR:06700'] = 'PANNE';
    const email = 'panne.653@example.com';
    const ok = await site(APP(email, await proofFor(email), { postalCode: '06700', country: 'FR', ...P('Saint-Laurent-du-Var', 'FR', 43.6865, 7.1822, '06700') })).expect(200);
    expect([ok.body.country, ok.body.city]).toEqual(['FR', 'Saint-Laurent-du-Var']);
  }, 60000);

  test('653 : lieu illisible (position 0/0, pays faux) → ignoré, l\'ancien chemin répond', async () => {
    NOMI['FR:75011'] = [{ lat: '48.8591', lon: '2.3801', address: { city: 'Paris', country_code: 'fr' } }];
    const email = 'illisible.653@example.com';
    const ok = await site(APP(email, await proofFor(email), { place653: { city: 'Paris', country: 'FRA', lat: 0, lng: 0 } })).expect(200);
    expect(ok.body.city).toBe('Paris');
  }, 60000);

  test('coupe-circuit GEO_PLACE_653=off : lieu choisi ignoré (comportement 652)', async () => {
    process.env.GEO_PLACE_653 = 'off';
    NOMI['ES:06700'] = VILLANUEVA; GOUV['06700'] = SLV;
    const email = 'off.653@example.com';
    const ok = await site(APP(email, await proofFor(email), { postalCode: '06700', country: 'ES', ...P('Saint-Laurent-du-Var', 'FR', 43.68, 7.18, '06700') })).expect(200);
    expect(ok.body.country).toBe('ES');
  }, 60000);

  test('rétro-compatibilité : une app 649–652 (sans place653) publie comme avant', async () => {
    NOMI['FR:75011'] = [{ lat: '48.8591', lon: '2.3801', address: { city: 'Paris', country_code: 'fr' } }];
    const email = 'ancienne.653@example.com';
    const ok = await site(APP(email, await proofFor(email))).expect(200);
    expect([ok.body.country, ok.body.city]).toEqual(['FR', 'Paris']);
    expect(calls).toEqual(['FR:75011']);
  }, 60000);
});
