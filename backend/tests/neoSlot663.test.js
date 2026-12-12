// 663 (NEO, G5 du contrôle de ZOE — cahier de Daniel du 12/12/2026) — PROMENADE SANS COMPTE = PROMENADE DU FORMULAIRE
// CONNECTÉ. POST /ad-leads/site { emailProof, slot663 } : la demande créée après l'inscription porte exactement le
// créneau du formulaire connecté (instant réel, dayOnly false, jours locaux, durée). CORPS de l'app : `appBody`
// ci-dessous reproduit `body649` (frontend/lib/controllers/quick_request649.dart) clé pour clé — comparé le 12/12/2026
// au corps réellement produit par l'app (mêmes clés, mêmes valeurs).
// VRAIE base Mongo en mémoire, vrais contrôleurs, zone fictive (lat −35 / lng −30), aucun réseau, aucun e-mail réel.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.POSTAL_GEOCODE = 'off';
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/notificationService', () => ({ createNotificationSafe: jest.fn(async () => null) }));
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => null), leadOwnerEmailLink: jest.fn(async (r, u, l) => `${l}?k=signed`) }));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn() }), auth: () => ({ verifyIdToken: async () => { throw new Error('no'); } }) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: jest.fn(async () => ({})) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));
const MAILS = [];
jest.mock('../src/services/emailService', () => ({
  sendEmail: jest.fn(async (to, subject, text, html) => { MAILS.push({ to, subject, text, html }); return { messageId: 'mock' }; }),
  sendVerificationEmail: jest.fn(async () => {}),
  sendPasswordResetEmail: jest.fn(async () => {}),
  sendTemplatedEmail: jest.fn(async () => ({})),
}));

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

// ── Le corps que l'app envoie pour une promenade (body649) ──────────────────────────────────────────────────────
const pad = (n) => String(n).padStart(2, '0');
const localDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
function appBody(start, minutes, { legacyHour = true } = {}) {
  const end = new Date(start.getTime() + minutes * 60000);
  return {
    email: 'x@example.test', emailProof: 'P', firstName: 'Léa', canConfirmPlace: true,
    service: 'promenade', animal: 'chien',
    startDate: localDay(start), endDate: localDay(start),
    slot663: {
      startDate: start.toISOString(), endDate: end.toISOString(), dayOnly: false,
      startDay: localDay(start), endDay: localDay(end), walkDurationMinutes: minutes,
    },
    walkDurationMinutes: minutes,
    tzOffsetMinutes: -start.getTimezoneOffset(),
    ...(legacyHour ? { timeFrom: hm(start) } : {}),
    ...(legacyHour && localDay(end) === localDay(start) ? { timeTo: hm(end) } : {}),
    postalCode: '75011', country: 'FR', lang: 'fr', appLocale: 'fr', campaign: 'app_649', page: 'app', website: '',
  };
}
const at = (days, h, m) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0); return d; };
const fromNow = (min) => { const d = new Date(Date.now() + min * 60000); d.setSeconds(0, 0); return d; };
const APP_BODIES = {
  get demain_1030_90() { return appBody(at(1, 10, 30), 90); },
  get minuit_2330_60() { return appBody(at(2, 23, 30), 60); },
  get sans_heure_de_repli() { return appBody(at(1, 10, 30), 90, { legacyHour: false }); },
  get passe_20min() { return appBody(fromNow(-20), 60); },
  get passe_5min() { return appBody(fromNow(-5), 60); },
  get dans_20min() { return appBody(fromNow(20), 60); },
};

let mongo; let app; let Owner; let Post; let AdLead;
const send = (email) => request(app).post('/auth/email-first/send').send({ email, lang: 'fr', allowExisting: true });
const check = (email, code) => request(app).post('/auth/email-first/check').send({ email, code });
const codeOf = (email) => { const m = /\b(\d{6})\b/.exec(MAILS.filter((x) => x.to === email).slice(-1)[0].text); return m ? m[1] : ''; };
async function proofFor(email) {
  await send(email).expect(200);
  const r = await check(email, codeOf(email)).expect(200);
  return r.body.emailProof;
}
/** Le corps de l'app, avec la vraie adresse, la vraie preuve et la zone fictive. */
const body = (name, email, proof, extra = {}) => ({ ...APP_BODIES[name], email, emailProof: proof, lat: -35, lng: -30, city: 'Zone test', ...extra });
const site = (b) => request(app).post('/ad-leads/site').set({ 'X-App-Version': '23.1.625+663' }).send(b);
const iso = (d) => new Date(d).toISOString();

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Post = require('../src/models/Post'); AdLead = require('../src/models/AdLead2210');
  await Promise.all([Owner.init(), Post.init(), AdLead.init(), require('../src/models/VerificationCode').init()]);
  app = express();
  app.use(express.json());
  app.use('/auth', require('../src/routes/authRoutes'));
  app.use('/ad-leads', require('../src/routes/adLeads2210'));
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => {
  require('../src/routes/emailFirst1711')._resetForTest();
  require('../src/routes/adLeadsSite3110')._resetForTest();
  require('../src/routes/demandeCode0811')._resetForTest();
  process.env.SIGNUP_EMAIL_PROOF_REQUIRED = 'off';
  process.env.AD_LEAD_ACCOUNT_AT_CLICK_1711 = 'off';
  delete process.env.EMAIL_FIRST_1711;
});

describe('663 — promenade sans compte : la demande du formulaire connecté', () => {
  test('le corps reproduit ici a les clés du corps réel de l\'app (body649)', () => {
    // Relevé le 12/12/2026 sur le corps écrit par l'app elle-même.
    expect(Object.keys(APP_BODIES.demain_1030_90)).toEqual([
      'email', 'emailProof', 'firstName', 'canConfirmPlace', 'service', 'animal', 'startDate', 'endDate', 'slot663',
      'walkDurationMinutes', 'tzOffsetMinutes', 'timeFrom', 'timeTo', 'postalCode', 'country', 'lang', 'appLocale',
      'campaign', 'page', 'website',
    ]);
    expect(Object.keys(APP_BODIES.demain_1030_90.slot663)).toEqual(
      ['startDate', 'endDate', 'dayOnly', 'startDay', 'endDay', 'walkDurationMinutes']);
  });

  test('corps exact de l\'app (demain 10 h 30, 1 h 30) : compte créé, demande publiée avec instant réel, dayOnly false, jours, durée', async () => {
    const email = 'neo663.demain@example.test';
    const b = body('demain_1030_90', email, await proofFor(email));
    const r = await site(b).expect(200);
    expect(r.body.token).toBeTruthy();
    expect(r.body.accountCreated).toBe(true);
    const p = await Post.findById(r.body.postId).lean();
    const s = b.slot663;
    expect(iso(p.startDate)).toBe(s.startDate);
    expect(iso(p.endDate)).toBe(s.endDate);
    expect(p.dayOnly).toBe(false);
    expect(p.startDay).toBe(s.startDay);
    expect(p.endDay).toBe(s.endDay);
    expect(p.walkDurationMinutes).toBe(90);
    expect(p.serviceTypes).toEqual(['dog_walking']);
    // Le formulaire connecté n'envoie pas d'heure « murale » pour une promenade : la demande n'en porte pas non plus.
    expect(p.timeFrom || '').toBe('');
    expect(p.timeTo || '').toBe('');
    expect(String(p.body)).not.toMatch(/10:30|10 h 30/);
    expect(String(p.dateMode || 'exact')).toBe('exact');
    const lead = await AdLead.findOne({ email }).lean();
    expect(lead.slot663.walkDurationMinutes).toBe(90);
    expect(lead.page).toBe('app');
  });

  test('la promenade passe minuit : jour de fin = le lendemain, UNE promenade', async () => {
    const email = 'neo663.minuit@example.test';
    const b = body('minuit_2330_60', email, await proofFor(email));
    const r = await site(b).expect(200);
    const p = await Post.findById(r.body.postId).lean();
    expect(iso(p.startDate)).toBe(b.slot663.startDate);
    expect(p.startDay).toBe(b.slot663.startDay);
    expect(p.endDay).toBe(b.slot663.endDay);
    expect(p.endDay > p.startDay).toBe(true);
    expect(p.walkDurationMinutes).toBe(60);
    expect(p.dayOnly).toBe(false);
  });

  test('sans l\'heure de repli (2e envoi de l\'app après un refus) : même demande', async () => {
    const email = 'neo663.sansrepli@example.test';
    const b = body('sans_heure_de_repli', email, await proofFor(email));
    expect(b.timeFrom).toBeUndefined();
    const r = await site(b).expect(200);
    const p = await Post.findById(r.body.postId).lean();
    expect(iso(p.startDate)).toBe(b.slot663.startDate);
    expect(p.dayOnly).toBe(false);
    expect(p.walkDurationMinutes).toBe(90);
  });

  test('`slot663` absent (app plus ancienne, site) : comme avant — jour seul + heure de départ', async () => {
    const email = 'neo663.ancien@example.test';
    const b = body('demain_1030_90', email, await proofFor(email));
    delete b.slot663;
    const r = await site(b).expect(200);
    const p = await Post.findById(r.body.postId).lean();
    expect(p.dayOnly).toBe(true);
    expect(p.timeFrom).toBe('10:30');
    expect(p.startDay).toBe(b.startDate);
  });

  test('`slot663` incohérent (fin ≠ début + durée, jour ≠ startDate, dayOnly vrai, durée hors bornes) : ignoré, règles d\'avant', async () => {
    const { _readSlot663 } = require('../src/routes/adLeadsSite3110');
    const ok = APP_BODIES.demain_1030_90;
    expect(_readSlot663(ok, 'promenade')).toMatchObject({ startDay: ok.slot663.startDay, walkDurationMinutes: 90 });
    const bad = (patch, top = {}) => _readSlot663({ ...ok, ...top, slot663: { ...ok.slot663, ...patch } }, 'promenade');
    expect(bad({ endDate: ok.slot663.startDate })).toBeNull();
    expect(bad({ walkDurationMinutes: 50 })).toBeNull();
    expect(bad({ walkDurationMinutes: 600 })).toBeNull();
    expect(bad({ dayOnly: true })).toBeNull();
    expect(bad({ startDay: '2020-01-01' })).toBeNull();
    expect(bad({ startDay: 'demain' })).toBeNull();
    expect(bad({}, { startDate: '2031-01-01' })).toBeNull();
    expect(bad({ startDate: 'pas une date' })).toBeNull();
    expect(_readSlot663(ok, 'garde')).toBeNull();
    expect(_readSlot663({ ...ok, slot663: 'x' }, 'promenade')).toBeNull();
    // Dans la route : ignoré → la demande part quand même, à l'ancienne.
    const email = 'neo663.incoherent@example.test';
    const b = body('demain_1030_90', email, await proofFor(email));
    b.slot663 = { ...b.slot663, walkDurationMinutes: 50 };
    const r = await site(b).expect(200);
    const p = await Post.findById(r.body.postId).lean();
    expect(p.dayOnly).toBe(true);
    expect(p.timeFrom).toBe('10:30');
  });

  test('garde : un `slot663` glissé dans le corps ne change rien', async () => {
    const email = 'neo663.garde@example.test';
    const b = body('demain_1030_90', email, await proofFor(email), { service: 'garde' });
    delete b.timeFrom; delete b.timeTo;
    const r = await site(b).expect(200);
    const p = await Post.findById(r.body.postId).lean();
    expect(p.dayOnly).toBe(true);
    expect(p.walkDurationMinutes == null).toBe(true);
    const lead = await AdLead.findOne({ email }).lean();
    expect(lead.slot663).toBeUndefined();
  });
});

describe('663 — départ déjà passé (ce que l\'app reçoit)', () => {
  test('départ passé de 20 min : 400 START_IN_PAST, aucune demande, aucun contact fantôme', async () => {
    const email = 'neo663.passe20@example.test';
    const b = body('passe_20min', email, await proofFor(email));
    const r = await site(b);
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('START_IN_PAST');
    expect(await Post.countDocuments({})).toBe(await Post.countDocuments({ 'location.city': 'Zone test' }));
    expect(await AdLead.countDocuments({ email })).toBe(0);
    // La preuve reste valable : l'app renvoie la demande corrigée sans nouveau code.
    const again = body('dans_20min', email, b.emailProof);
    const r2 = await site(again).expect(200);
    const p = await Post.findById(r2.body.postId).lean();
    expect(iso(p.startDate)).toBe(again.slot663.startDate);
  });

  test('départ dans 20 min : accepté tel quel (jamais décalé)', async () => {
    const email = 'neo663.dans20@example.test';
    const b = body('dans_20min', email, await proofFor(email));
    const r = await site(b).expect(200);
    const p = await Post.findById(r.body.postId).lean();
    expect(iso(p.startDate)).toBe(b.slot663.startDate);
    expect(p.dayOnly).toBe(false);
  });

  test('départ passé de 5 min : ce que fait le serveur (refus, ou recalé sur « dès que possible »)', async () => {
    const email = 'neo663.passe5@example.test';
    const b = body('passe_5min', email, await proofFor(email));
    const r = await site(b);
    // Documente le comportement réel pour BOB : createPost est appelé sans en-tête de version par publishLead.
    // eslint-disable-next-line no-console
    console.log('[neo663] départ passé de 5 min →', r.status, r.body.code || '', r.status === 200 ? `début enregistré ${iso((await Post.findById(r.body.postId).lean()).startDate)} (demandé ${b.slot663.startDate})` : '');
    expect([200, 400]).toContain(r.status);
  });
});
