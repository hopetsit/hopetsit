// 02/12/2026 (BOB) — téléphone réglé États-Unis + code qui existe aussi en France (cas Maria, 92390) : on demande.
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
let NOMI = {}; let nomiCalls = [];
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
  delete process.env.POSTAL_GEOCODE; delete process.env.APP_POSTAL_ABROAD_649; delete process.env.AD_LEAD_ACCOUNT_AT_CLICK_1711; delete process.env.EMAIL_FIRST_1711;
  NOMI = { 'FR:75011': [{ lat: '48.8591', lon: '2.3801', address: { city: 'Paris', country_code: 'fr' } }] }; nomiCalls = []; global.__FBZ = null; MAILS.length = 0;
});
const TEMECULA = [{ lat: '33.49', lon: '-117.15', address: { city: 'Temecula', country_code: 'us' } }];
const VILLENEUVE = [{ lat: '48.927', lon: '2.3268', address: { town: 'Villeneuve-la-Garenne', country_code: 'fr' } }];
const US_APP = (email, proof, extra = {}) => APP(email, proof, { postalCode: '92390', country: 'US', lang: 'en', appLocale: 'en', firstName: 'Maria', ...extra });

describe('Téléphone US + code aussi français', () => {
  test('92390 : 409 avec Temecula proposé et Villeneuve-la-Garenne en « Non, ailleurs », RIEN créé', async () => {
    NOMI['US:92390'] = TEMECULA; NOMI['FR:92390'] = VILLENEUVE;
    const email = 'maria.usfr@example.com';
    const proof = await proofFor(email);
    const r = await site(US_APP(email, proof)).expect(409);
    expect(r.body.code).toBe('POSTAL_ELSEWHERE');
    expect(r.body.suggestion).toEqual({ city: 'Temecula', country: 'US', postalCode: '92390' });
    expect(r.body.alternatives).toEqual([{ city: 'Villeneuve-la-Garenne', country: 'FR' }]);
    expect(await AdLead.countDocuments({ email })).toBe(0);
    expect(await Owner.countDocuments({ email })).toBe(0);
    // « Non, ailleurs » → France : publiée en France, en euros.
    const ok = await site(US_APP(email, proof, { country: 'FR' })).expect(200);
    expect(ok.body.country).toBe('FR');
    expect(ok.body.city).toBe('Villeneuve-la-Garenne');
    const o = await Owner.findOne({ email }).lean();
    expect(o.country).toBe('FR'); expect(o.currency).toBe('EUR');
  }, 60000);

  test('« Oui, c\'est là » (US) : la même demande repart et passe, sans reboucler', async () => {
    NOMI['US:92390'] = TEMECULA; NOMI['FR:92390'] = VILLENEUVE;
    const email = 'vrai.temecula@example.com';
    const proof = await proofFor(email);
    await site(US_APP(email, proof)).expect(409);
    const ok = await site(US_APP(email, proof)).expect(200);
    expect(ok.body.country).toBe('US');
    expect(ok.body.city).toBe('Temecula');
  }, 60000);

  test('code américain inexistant en France (98101 Seattle) : aucune question', async () => {
    NOMI['US:98101'] = [{ lat: '47.61', lon: '-122.33', address: { city: 'Seattle', country_code: 'us' } }];
    const email = 'seattle.usfr@example.com';
    const proof = await proofFor(email);
    const ok = await site(US_APP(email, proof, { postalCode: '98101' })).expect(200);
    expect(ok.body.city).toBe('Seattle');
    expect(nomiCalls.filter((c) => c.startsWith('fr:'))).toEqual([]);
  }, 60000);

  test('téléphone France + 75011 : rien ne change (pas de recherche aux USA)', async () => {
    const email = 'paris.usfr@example.com';
    const proof = await proofFor(email);
    const ok = await site(APP(email, proof)).expect(200);
    expect(ok.body.country).toBe('FR');
    expect(nomiCalls).toEqual(['fr:75011']);
  }, 60000);

  test('recherche française en panne : publiée comme avant (US), jamais bloquée', async () => {
    NOMI['US:92390'] = TEMECULA; NOMI['FR:92390'] = 'PANNE';
    const email = 'panne.usfr@example.com';
    const proof = await proofFor(email);
    const ok = await site(US_APP(email, proof)).expect(200);
    expect(ok.body.country).toBe('US');
  }, 60000);

  test('sans canConfirmPlace (ancienne app) ou APP_POSTAL_US_FR_652=off : aucune question', async () => {
    NOMI['US:92390'] = TEMECULA; NOMI['FR:92390'] = VILLENEUVE;
    const e1 = 'old.usfr@example.com';
    await site(US_APP(e1, await proofFor(e1), { canConfirmPlace: false })).expect(200);
    process.env.APP_POSTAL_US_FR_652 = 'off';
    const e2 = 'off.usfr@example.com';
    await site(US_APP(e2, await proofFor(e2))).expect(200);
    delete process.env.APP_POSTAL_US_FR_652;
  }, 60000);
});
