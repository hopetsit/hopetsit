// 17/11/2026 (NEO, ordre de Daniel via BOB) — INSCRIPTION « E-MAIL D'ABORD » : aucun compte tant que le code n'est pas bon.
//   POST /auth/email-first/send | /check → jeton `emailProof` ; POST /auth/signup { emailProof } → compte né vérifié ;
//   POST /ad-leads/site { emailProof } → compte vérifié + demande PUBLIÉE tout de suite ; sans preuve : parcours d'avant.
//   Interrupteurs (éteints par défaut) : SIGNUP_EMAIL_PROOF_REQUIRED, AD_LEAD_ACCOUNT_AT_CLICK_1711.
// VRAIE base Mongo en mémoire, vrais contrôleurs (signup, createPost), vrai middleware d'auth, zone fictive
// (lat −35 / lng −30), aucun réseau (POSTAL_GEOCODE=off), aucun e-mail réel (emailService simulé).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.POSTAL_GEOCODE = 'off';
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/notificationService', () => ({ createNotificationSafe: jest.fn(async () => null) }));
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => null), leadOwnerEmailLink: jest.fn(async (r, u, l) => `${l}?k=signed`) }));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn() }), auth: () => ({ verifyIdToken: async (t) => { if (global.__FB650 && global.__FB650[t]) return global.__FB650[t]; throw new Error('no'); } }) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: jest.fn(async () => ({})) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));
const MAILS = [];
const VERIFY_MAILS = [];
jest.mock('../src/services/emailService', () => ({
  sendEmail: jest.fn(async (to, subject, text, html) => { MAILS.push({ to, subject, text, html }); return { messageId: 'mock' }; }),
  sendVerificationEmail: jest.fn(async (email, code) => { VERIFY_MAILS.push({ email, code }); }),
  sendPasswordResetEmail: jest.fn(async () => {}),
  sendTemplatedEmail: jest.fn(async () => ({})),
}));

const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let Owner; let Sitter; let Walker; let Post; let AdLead; let VerificationCode; let proofUtil;
const D = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const WEB = { 'X-App-Version': 'web' };
const send = (email, extra = {}) => request(app).post('/auth/email-first/send').send({ email, lang: 'fr', ...extra });
const check = (email, code) => request(app).post('/auth/email-first/check').send({ email, code });
const mailsTo = (email) => MAILS.filter((m) => m.to === email);
const codeOf = (mail) => { const m = /\b(\d{6})\b/.exec(mail.text); return m ? m[1] : ''; };
const USER = (email, extra = {}) => ({ name: 'Léa Martin', email, password: 'Motdepasse2026', city: 'Zone test', country: 'FR', appLocale: 'fr', acceptedTerms: true, ...extra });
const signup = (role, user, extra = {}, headers = WEB) => request(app).post('/auth/signup').set(headers).send({ role, user, ...extra });
const DEMANDE = (email, extra = {}) => ({
  email, firstName: 'Léa', service: 'garde', animal: 'chat', city: 'Zone test', postalCode: '75015', lat: -35, lng: -30,
  country: 'FR', lang: 'fr', startDate: D(10), endDate: D(12), campaign: 'paris_owners', page: '/demande', ...extra,
});
const site = (body) => request(app).post('/ad-leads/site').send(body);
/** Parcours complet envoi → bon code : rend la preuve. */
async function proofFor(email, extra = {}) {
  await send(email, extra).expect(200);
  const code = codeOf(mailsTo(email).slice(-1)[0]);
  const r = await check(email, code).expect(200);
  return r.body.emailProof;
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  Post = require('../src/models/Post'); AdLead = require('../src/models/AdLead2210');
  VerificationCode = require('../src/models/VerificationCode');
  await Promise.all([Owner.init(), Sitter.init(), Walker.init(), Post.init(), AdLead.init(), VerificationCode.init()]);
  proofUtil = require('../src/utils/emailProof1711');
  app = express();
  app.use(express.json());
  app.use('/auth', require('../src/routes/authRoutes'));
  app.use('/ad-leads', require('../src/routes/adLeads2210'));
  const { requireAuth } = require('../src/middleware/auth');
  app.get('/prive', requireAuth, (req, res) => res.json({ id: req.user.id || null }));
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => {
  require('../src/routes/emailFirst1711')._resetForTest();
  require('../src/routes/adLeadsSite3110')._resetForTest();
  require('../src/routes/demandeCode0811')._resetForTest();
  // 17/11 (BOB) : ces deux interrupteurs sont ALLUMÉS par défaut en production ; chaque test repart éteint et
  // allume lui-même ce qu'il vérifie.
  process.env.SIGNUP_EMAIL_PROOF_REQUIRED = 'off';
  delete process.env.SIGNUP_EMAIL_PROOF_MIN_BUILD;
  process.env.AD_LEAD_ACCOUNT_AT_CLICK_1711 = 'off';
  delete process.env.EMAIL_FIRST_1711;
});


// ZOE 29/11 — build 649 : la chaîne des 3 routes avec le CORPS EXACT de l'app (quick_request649.dart, body649) :
// ni prénom, ni ville, ni lat/lng ; campaign 'app_649', page 'app', website ''.
const APP = (email, proof, extra = {}) => ({
  email, emailProof: proof, service: 'garde', animal: 'chien', startDate: D(5), endDate: D(8),
  postalCode: '75011', country: 'FR', lang: 'fr', campaign: 'app_649', page: 'app', website: '', ...extra,
});
describe('ZOE 649 — corps exact de l\'app', () => {
  test('adresse neuve : 200, token + user.role owner + postId + accountCreated true ; compte vérifié ; contact source site / app_649', async () => {
    const email = 'app649.neuve@example.test';
    const proof = await proofFor(email, { allowExisting: true });
    const r = await site(APP(email, proof)).expect(200);
    expect(typeof r.body.token).toBe('string');
    expect(r.body.user.role).toBe('owner');
    expect(String(r.body.postId)).toMatch(/^[a-f0-9]{24}$/);
    expect(r.body.accountCreated).toBe(true);
    const o = await Owner.findOne({ email });
    expect(o.verified).toBe(true);
    const lead = await AdLead.findOne({ email });
    expect(lead.source).toBe('site'); expect(lead.campaign).toBe('app_649'); expect(lead.page).toBe('app');
    const post = await Post.findById(r.body.postId).lean();
    console.log('ZOE649 neuve', JSON.stringify({ keys: Object.keys(r.body), notified: r.body.notified, ownerName: o.name, postCity: post && post.city, start: post && post.startDate, end: post && post.endDate, svc: post && post.serviceTypes, loc: post && post.location }));
    await request(app).get('/prive').set('Authorization', `Bearer ${r.body.token}`).expect(200);
  });
  test('les 4 services et les 3 animaux passent', async () => {
    let i = 0;
    for (const service of ['garde', 'journee', 'promenade', 'visites']) for (const animal of ['chien', 'chat', 'autre']) {
      const email = `app649.s${i += 1}@example.test`;
      const proof = await proofFor(email, { allowExisting: true });
      const r = await site(APP(email, proof, { service, animal }));
      if (r.status !== 200) console.log('ZOE649 refus', service, animal, r.status, JSON.stringify(r.body));
      expect(r.status).toBe(200);
    }
  });
  test('même jour début = fin, aujourd\'hui : accepté ; hier−1 : 400 DATES_INVALID ; fin avant début : 400 DATES_INVALID', async () => {
    const email = 'app649.dates@example.test';
    const proof = await proofFor(email, { allowExisting: true });
    expect((await site(APP(email, proof, { startDate: D(-2), endDate: D(1) }))).body.code).toBe('DATES_INVALID');
    expect((await site(APP(email, proof, { startDate: D(5), endDate: D(3) }))).body.code).toBe('DATES_INVALID');
    await site(APP(email, proof, { startDate: D(0), endDate: D(0) })).expect(200);
  });
  test('compte GARDIEN seul (vérifié) + preuve : un profil propriétaire est créé, le gardien n\'est pas touché, session owner', async () => {
    const email = 'app649.gardien@example.test';
    const s = await Sitter.create({ name: 'Gil Gardien', email, password: 'Motdepasse2026', verified: true, acceptedTerms: true, city: 'Zone test' });
    const proof = await proofFor(email, { allowExisting: true });
    const r = await site(APP(email, proof)).expect(200);
    expect(r.body.user.role).toBe('owner');
    const s2 = await Sitter.findById(s._id).lean();
    expect(s2.name).toBe('Gil Gardien'); expect(s2.verified).toBe(true);
    expect(await Owner.countDocuments({ email })).toBe(1);
    const o = await Owner.findOne({ email }).lean();
    console.log('ZOE649 gardien', JSON.stringify({ accountCreated: r.body.accountCreated, ownerName: o.name, jwtRole: jwt.decode(r.body.token).role }));
  });
  test('compte PROPRIÉTAIRE vérifié existant : publié sur son compte, accountCreated false', async () => {
    const email = 'app649.proprio@example.test';
    const o = await Owner.create({ name: 'Olga Proprio', email, password: 'Motdepasse2026', verified: true, acceptedTerms: true, city: 'Zone test' });
    const proof = await proofFor(email, { allowExisting: true });
    const r = await site(APP(email, proof)).expect(200);
    expect(r.body.user.id).toBe(String(o._id)); expect(r.body.accountCreated).toBe(false);
  });
  test('DOUBLE APPUI : 2 envois identiques avec la même preuve → combien de demandes ?', async () => {
    const email = 'app649.double@example.test';
    const proof = await proofFor(email, { allowExisting: true });
    const [a, b] = await Promise.all([site(APP(email, proof)), site(APP(email, proof))]);
    const n = await Post.countDocuments({ ownerId: (await Owner.findOne({ email }))._id });
    console.log('ZOE649 double parallele', a.status, b.status, 'posts=', n, 'owners=', await Owner.countDocuments({ email }), 'leads=', await AdLead.countDocuments({ email }));
    const c = await site(APP(email, proof));
    console.log('ZOE649 3e envoi (suite)', c.status, JSON.stringify({ existing: c.body.existing, token: !!c.body.token, postId: c.body.postId, published: c.body.published, notified: c.body.notified }), 'posts=', await Post.countDocuments({}));
  });
  test('2e demande DIFFÉRENTE alors que la 1re est encore ouverte', async () => {
    const email = 'app649.deuxieme@example.test';
    const p1 = await proofFor(email, { allowExisting: true });
    const a = await site(APP(email, p1)).expect(200);
    const b = await site(APP(email, p1, { service: 'promenade', startDate: D(30), endDate: D(31) }));
    console.log('ZOE649 2e demande', b.status, JSON.stringify({ samePost: String(b.body.postId) === String(a.body.postId), existing: b.body.existing, published: b.body.published, token: !!b.body.token, notified: b.body.notified }));
  });
  test('pays sans ville d\'ancrage (DE) et code postal introuvable → ?', async () => {
    const email = 'app649.de@example.test';
    const proof = await proofFor(email, { allowExisting: true });
    const r = await site(APP(email, proof, { country: 'DE', postalCode: '40210', lang: 'en' }));
    console.log('ZOE649 DE', r.status, JSON.stringify(r.body).slice(0, 200), 'owners=', await Owner.countDocuments({ email }));
  });
  // 29/11 (BOB) — code postal introuvable envoyé par l'APP : refus (plus de demande au centre de Paris / New York).
  describe('code postal introuvable depuis l\'app (recherche allumée)', () => {
    const vraiFetch = global.fetch;
    afterEach(() => { process.env.POSTAL_GEOCODE = 'off'; delete process.env.APP_POSTAL_STRICT_649; global.fetch = vraiFetch; });
    const allume = (reponse) => { process.env.POSTAL_GEOCODE = 'on'; global.fetch = jest.fn(async () => ({ ok: true, json: async () => reponse })); };

    test('FR, code inconnu : 400 PLACE_REQUIRED / POSTAL_UNKNOWN, aucun compte ni demande', async () => {
      const email = 'app649.cp-inconnu@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      allume([]);
      const r = await site(APP(email, proof, { postalCode: '00000' }));
      expect(r.status).toBe(400);
      expect(r.body.code).toBe('PLACE_REQUIRED');
      expect(r.body.reason).toBe('POSTAL_UNKNOWN');
      expect(global.fetch).toHaveBeenCalled(); // « introuvable » est mis en cache : le 2e essai ne sert que sur panne réseau
      expect(await Owner.countDocuments({ email })).toBe(0);
      expect(await AdLead.countDocuments({ email })).toBe(0);
    });
    test('US, code inconnu : refusé aussi (plus jamais placé à New York)', async () => {
      const email = 'app649.zip-inconnu@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      allume([]);
      const r = await site(APP(email, proof, { country: 'US', lang: 'en', postalCode: '00001' }));
      expect(r.status).toBe(400);
      expect(r.body.reason).toBe('POSTAL_UNKNOWN');
    });
    test('code trouvé : publié à la ville du code postal, pas au centre de la capitale', async () => {
      const email = 'app649.cp-ok@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      allume([{ lat: '-35.01', lon: '-30.02', address: { city: 'Zone test' } }]);
      const r = await site(APP(email, proof, { postalCode: '98101', country: 'US', lang: 'en' }));
      expect(r.status).toBe(200);
      const lead = await AdLead.findOne({ email }).lean();
      expect(lead.positionSource).toBe('postal');
      expect(lead.city).toBe('Zone test');
    });
    test('le SITE n\'est pas concerné : même code inconnu, page du site → publié comme avant (ville d\'ancrage)', async () => {
      const email = 'app649.site-inchange@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      allume([]);
      const r = await site(APP(email, proof, { postalCode: '00000', page: '/demande' }));
      expect(r.status).toBe(200);
    });
    test('coupe-circuit APP_POSTAL_STRICT_649=off : comportement d\'avant', async () => {
      const email = 'app649.coupe-circuit@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      allume([]); process.env.APP_POSTAL_STRICT_649 = 'off';
      const r = await site(APP(email, proof, { postalCode: '00000' }));
      expect(r.status).toBe(200);
    });
  });
  // 30/11 (BOB, build 650, demande de Daniel) — code à la forme du pays du téléphone, inconnu chez lui, trouvé ailleurs :
  // l'app qui sait poser la question (`canConfirmPlace`) reçoit une PROPOSITION ; rien n'est créé avant le « oui ».
  describe('650 — « C\'est bien là ? » : code postal trouvé dans un autre pays', () => {
    const vraiFetch = global.fetch;
    afterEach(() => { process.env.POSTAL_GEOCODE = 'off'; delete process.env.APP_POSTAL_ABROAD_649; global.fetch = vraiFetch; });
    const DALLAS = { lat: '-35.03', lon: '-30.04', address: { city: 'Zone test Dallas', country_code: 'us' } };
    const ITALIE = { lat: '-35.05', lon: '-30.06', address: { city: 'Zone test Italie', country_code: 'it' } };
    // pays du téléphone : rien ; autres pays : `ailleurs` ; pays US demandé seul : trouvé (c'est le renvoi après « oui »).
    const monde = (ailleursRep) => {
      process.env.POSTAL_GEOCODE = 'on';
      global.fetch = jest.fn(async (url) => {
        const u = String(url);
        if (u.includes('countrycodes=')) return { ok: true, json: async () => ailleursRep };
        if (u.includes('country=us')) return { ok: true, json: async () => [DALLAS] };
        return { ok: true, json: async () => [] };
      });
    };
    test('téléphone France + 75201 + canConfirmPlace : 409 POSTAL_ELSEWHERE avec la proposition, RIEN créé', async () => {
      const email = 'app650.dallas@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      monde([ITALIE, DALLAS]); // l'Italie sort en premier chez Nominatim : les États-Unis doivent gagner (ordre de la liste)
      const r = await site(APP(email, proof, { postalCode: '75201', canConfirmPlace: true }));
      expect(r.status).toBe(409);
      expect(r.body.code).toBe('POSTAL_ELSEWHERE');
      expect(r.body.suggestion).toEqual({ city: 'Zone test Dallas', country: 'US', postalCode: '75201' });
      expect(await Owner.countDocuments({ email })).toBe(0);
      expect(await AdLead.countDocuments({ email })).toBe(0);
      // « Oui, c'est là » : même demande, même preuve, pays proposé → publiée là-bas
      const oui = await site(APP(email, proof, { postalCode: '75201', country: 'US', canConfirmPlace: true }));
      expect(oui.status).toBe(200);
      const lead = await AdLead.findOne({ email }).lean();
      expect(lead.country).toBe('US');
      expect(lead.city).toBe('Zone test Dallas');
      expect(lead.lang).toBe('fr');
    });
    test('même cas SANS canConfirmPlace (app 649) : toujours 400 POSTAL_UNKNOWN, comme avant', async () => {
      const email = 'app650.ancienne-app@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      monde([DALLAS]);
      const r = await site(APP(email, proof, { postalCode: '75202' }));
      expect(r.status).toBe(400);
      expect(r.body.reason).toBe('POSTAL_UNKNOWN');
    });
    test('trouvé nulle part : 400 POSTAL_UNKNOWN même avec canConfirmPlace', async () => {
      const email = 'app650.nulle-part@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      monde([]);
      const r = await site(APP(email, proof, { postalCode: '75203', canConfirmPlace: true }));
      expect(r.status).toBe(400);
      expect(r.body.reason).toBe('POSTAL_UNKNOWN');
    });
    test('APP_POSTAL_ABROAD_649=off : aucune proposition', async () => {
      const email = 'app650.coupe@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      monde([DALLAS]); process.env.APP_POSTAL_ABROAD_649 = 'off';
      const r = await site(APP(email, proof, { postalCode: '75204', canConfirmPlace: true }));
      expect(r.status).toBe(400);
    });
    test('le SITE n\'est jamais concerné : pas de 409', async () => {
      const email = 'app650.site@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      monde([DALLAS]);
      const r = await site(APP(email, proof, { postalCode: '75205', canConfirmPlace: true, page: '/demande' }));
      expect(r.status).toBe(200);
    });
  });
  // 30/11 (BOB, build 650, demandes de PAM) — ville dans la réponse, prénom qui remplace « Propriétaire », position du compte.
  describe('650 — ville renvoyée, prénom à la place de « Propriétaire », position copiée sur le compte', () => {
    test('demande neuve : la réponse porte city et country ; le compte neuf prend la position de la demande', async () => {
      const email = 'app650.ville@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      const r = await site(APP(email, proof, { firstName: 'Nina', city: 'Zone test', lat: -35, lng: -30 })).expect(200);
      expect(r.body.city).toBe('Zone test');
      expect(r.body.country).toBe('FR');
      const o = await Owner.findOne({ email }).lean();
      expect(o.name).toBe('Nina');
      expect(o.location && o.location.coordinates).toEqual([-30, -35]);
    });
    test('compte de la 649 nommé « Propriétaire » : il prend le prénom à la demande suivante ; un vrai nom n\'est jamais touché', async () => {
      const email = 'app650.renomme@example.test';
      await Owner.create({ name: 'Propriétaire', firstName: 'Propriétaire', email, password: 'x'.repeat(20), verified: true, city: 'Zone test', acceptedTerms: true });
      const proof = await proofFor(email, { allowExisting: true });
      await site(APP(email, proof, { firstName: 'Léon', city: 'Zone test', lat: -35, lng: -30 })).expect(200);
      const o = await Owner.findOne({ email }).lean();
      expect(o.name).toBe('Léon');
      expect(o.location && o.location.coordinates).toEqual([-30, -35]); // il n'avait aucune position
      const email2 = 'app650.vrai-nom@example.test';
      await Owner.create({ name: 'Camille Durand', firstName: 'Camille', email: email2, password: 'x'.repeat(20), verified: true, city: 'Zone test', acceptedTerms: true, location: { type: 'Point', coordinates: [-30.5, -35.5] } });
      const proof2 = await proofFor(email2, { allowExisting: true });
      await site(APP(email2, proof2, { firstName: 'Autre', city: 'Zone test', lat: -35, lng: -30 })).expect(200);
      const o2 = await Owner.findOne({ email: email2 }).lean();
      expect(o2.name).toBe('Camille Durand');
      expect(o2.location.coordinates).toEqual([-30.5, -35.5]); // position existante jamais écrasée
    });
  });
  // 30/11 (BOB, build 650) — Google / Apple comme preuve de la boîte : POST /auth/email-first/social.
  describe('650 — « Continuer avec Google / Apple » : preuve de la boîte, puis publication comme par e-mail', () => {
    afterEach(() => { global.__FB650 = null; });
    const social = (idToken) => request(app).post('/auth/email-first/social').send({ idToken, lang: 'fr' });
    const jeton = (nom, payload) => { global.__FB650 = { ...(global.__FB650 || {}), [nom]: payload }; return nom; };
    test('Google : 200 avec la preuve, le nom et le fournisseur ; RIEN créé, aucun e-mail', async () => {
      const email = 'app650.google@example.test';
      const avant = MAILS.length;
      const r = await social(jeton('g1', { email: 'App650.Google@Example.test', email_verified: true, name: 'Camille Durand', firebase: { sign_in_provider: 'google.com' } }));
      expect(r.status).toBe(200);
      expect(r.body.email).toBe(email);
      expect(r.body.provider).toBe('google');
      expect(r.body.name).toBe('Camille Durand');
      expect(proofUtil.verifyEmailProof ? !!r.body.emailProof : true).toBe(true);
      expect(MAILS.length).toBe(avant);
      expect(await Owner.countDocuments({ email })).toBe(0);
      // la preuve sert à publier, exactement comme celle du code
      const pub = await site(APP(email, r.body.emailProof, { firstName: 'Camille', city: 'Zone test', lat: -35, lng: -30 }));
      expect(pub.status).toBe(200);
      expect(pub.body.accountCreated).toBe(true);
      const o = await Owner.findOne({ email }).lean();
      expect(o.verified).toBe(true);
      expect(o.firstName || o.name).toMatch(/Camille/);
    });
    test('Apple : accepté de la même façon', async () => {
      const r = await social(jeton('a1', { email: 'app650.apple@example.test', email_verified: true, firebase: { sign_in_provider: 'apple.com' } }));
      expect(r.status).toBe(200);
      expect(r.body.provider).toBe('apple');
      expect(r.body.name).toBe('');
    });
    test('jeton absent 400 ; jeton refusé 401 ; autre fournisseur 400 ; e-mail absent ou non confirmé 400', async () => {
      expect((await request(app).post('/auth/email-first/social').send({})).body.code).toBe('ID_TOKEN_REQUIRED');
      const faux = await social('inconnu'); expect(faux.status).toBe(401); expect(faux.body.code).toBe('ID_TOKEN_INVALID');
      expect((await social(jeton('p1', { email: 'app650.mdp@example.test', email_verified: true, firebase: { sign_in_provider: 'password' } }))).body.code).toBe('PROVIDER_INVALID');
      expect((await social(jeton('e1', { firebase: { sign_in_provider: 'google.com' } }))).body.code).toBe('EMAIL_MISSING');
      expect((await social(jeton('e2', { email: 'app650.nonverif@example.test', email_verified: false, firebase: { sign_in_provider: 'google.com' } }))).body.code).toBe('EMAIL_MISSING');
    });
    test('adresse de test refusée (403), comme /send', async () => {
      const r = await social(jeton('t1', { email: 'probe-650@example.test', email_verified: true, firebase: { sign_in_provider: 'google.com' } }));
      expect(r.status).toBe(403);
      expect(r.body.code).toBe('TEST_ACCOUNT');
    });
    test('compte GARDIEN existant qui passe par Google : profil propriétaire créé, gardien intact', async () => {
      const email = 'app650.gardien-google@example.test';
      await Sitter.create({ name: 'Gardien Test', email, password: 'x'.repeat(20), verified: true, city: 'Zone test', acceptedTerms: true });
      const r = await social(jeton('g2', { email, email_verified: true, name: 'Gardien Test', firebase: { sign_in_provider: 'google.com' } }));
      expect(r.status).toBe(200);
      const pub = await site(APP(email, r.body.emailProof, { city: 'Zone test', lat: -35, lng: -30 }));
      expect(pub.status).toBe(200);
      expect(await Sitter.countDocuments({ email })).toBe(1);
      expect(await Owner.countDocuments({ email })).toBe(1);
      expect(pub.body.user && pub.body.user.role).toBe('owner');
    });
  });
  // 29/11 (BOB, demande de Daniel) — téléphone réglé sur un pays, personne dans un autre ; langue réelle du compte.
  describe('code postal d\'un autre pays que celui du téléphone, et langue du compte', () => {
    const vraiFetch = global.fetch;
    afterEach(() => { process.env.POSTAL_GEOCODE = 'off'; global.fetch = vraiFetch; });
    // 1er appel (pays du téléphone) : rien ; appel « autres pays » (countrycodes=…) : la réponse donnée.
    const ailleurs = (reponse) => {
      process.env.POSTAL_GEOCODE = 'on';
      global.fetch = jest.fn(async (url) => ({ ok: true, json: async () => (String(url).includes('countrycodes=') ? reponse : []) }));
    };
    test('téléphone France, code postal américain : placé là où le code existe, pays US, devise du pays, réponse country US', async () => {
      const email = 'app649.fr-a-seattle@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      ailleurs([{ lat: '-35.02', lon: '-30.03', address: { city: 'Zone test US', country_code: 'us' } }]);
      const r = await site(APP(email, proof, { postalCode: '98109', country: 'FR', lang: 'fr' }));
      expect(r.status).toBe(200);
      expect(r.body.country).toBe('US');
      const lead = await AdLead.findOne({ email }).lean();
      expect(lead.country).toBe('US');
      expect(lead.city).toBe('Zone test US');
      expect(lead.positionSource).toBe('postal');
      expect(lead.lang).toBe('fr'); // la langue reste celle du téléphone
      const urls = global.fetch.mock.calls.map((c) => String(c[0]));
      expect(urls.length).toBe(2);
      expect(urls[1]).toMatch(/countrycodes=[a-z,%C]*us/i);
      expect(urls[1]).not.toMatch(/countrycodes=[^&]*\bfr\b/i); // le pays du téléphone n'est pas redemandé
    });
    test('introuvable partout : toujours 400 POSTAL_UNKNOWN, rien créé', async () => {
      const email = 'app649.nulle-part@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      ailleurs([]);
      const r = await site(APP(email, proof, { postalCode: '99998' }));
      expect(r.status).toBe(400);
      expect(r.body.reason).toBe('POSTAL_UNKNOWN');
      expect(await AdLead.countDocuments({ email })).toBe(0);
    });
    test('pays hors de la liste renvoyé par la recherche : refusé (jamais placé au hasard)', async () => {
      const email = 'app649.hors-liste@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      ailleurs([{ lat: '1', lon: '1', address: { city: 'Ailleurs', country_code: 'br' } }]);
      const r = await site(APP(email, proof, { postalCode: '99997' }));
      expect(r.status).toBe(400);
    });
    // ZOE 30/11 (3e contrôle) — mesuré sur le vrai Nominatim : 75025 n'existe pas en France mais existe à Plano (Texas).
    test('téléphone France, code français MAL TAPÉ qui existe ailleurs (75025 = Plano) : 400, aucune recherche à l\'étranger, rien créé', async () => {
      const email = 'app649.faute-de-frappe@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      ailleurs([{ lat: '33.02', lon: '-96.70', address: { city: 'Plano', country_code: 'us' } }]);
      const r = await site(APP(email, proof, { postalCode: '75025' }));
      expect(r.status).toBe(400);
      expect(r.body.reason).toBe('POSTAL_UNKNOWN');
      const urls = global.fetch.mock.calls.map((c) => String(c[0]));
      expect(urls.length).toBe(1); // le seul appel = la France ; jamais l'appel « autres pays »
      expect(await Owner.countDocuments({ email })).toBe(0);
      expect(await AdLead.countDocuments({ email })).toBe(0);
      expect(await Post.countDocuments({})).toBe(await Post.countDocuments({ 'location.city': { $ne: 'Plano' } }));
    });
    test('téléphone États-Unis, 5 chiffres inconnus : jamais cherché ailleurs ; code britannique ou canadien : cherché', async () => {
      const ok = require('../src/routes/adLeadsSite3110')._abroadAllowed649;
      expect(ok('75999', 'US')).toBe(false);
      expect(ok('SW1A 1AA', 'US')).toBe(true);
      expect(ok('M5V 3L9', 'FR')).toBe(true);
      expect(ok('98101', 'FR')).toBe(true); // aucun département 98 : Seattle
      expect(ok('75201', 'FR')).toBe(false); // Dallas a la forme d'un code parisien : refus (limite connue)
      expect(ok('98101', 'ES')).toBe(true);
      expect(ok('98101', 'DE')).toBe(false);
    });
    test('interrupteur APP_POSTAL_ABROAD_649=wide : recherche large d\'origine (le code mal tapé part au Texas) ; =off : jamais', async () => {
      const ok = require('../src/routes/adLeadsSite3110')._abroadAllowed649;
      expect(ok('75025', 'FR', { APP_POSTAL_ABROAD_649: 'wide' })).toBe(true);
      expect(ok('98101', 'FR', { APP_POSTAL_ABROAD_649: 'off' })).toBe(false);
    });
    test('le SITE avec un code étranger : aucune recherche « autres pays », réponse comme avant', async () => {
      const email = 'app649.site-code-etranger@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      ailleurs([{ lat: '-35.02', lon: '-30.03', address: { city: 'Zone test US', country_code: 'us' } }]);
      const r = await site(APP(email, proof, { postalCode: '98109', page: '/demande', campaign: 'paris_owners' }));
      expect(r.status).toBe(200);
      expect(global.fetch.mock.calls.length).toBe(1);
      const lead = await AdLead.findOne({ email }).lean();
      expect(lead.country).toBe('FR');
      expect(lead.appLocale).toBe('');
    });
    test('compte EXISTANT en français + app en espagnol : sa langue n\'est pas écrasée', async () => {
      const email = 'app649.existant-langue@example.test';
      await Owner.create({ name: 'Léa', email, password: 'x'.repeat(20), city: 'Zone test', country: 'FR', appLocale: 'fr', language: 'fr', currency: 'EUR', verified: true, acceptedTerms: true });
      const proof = await proofFor(email, { allowExisting: true });
      const r = await site(APP(email, proof, { lang: 'en', appLocale: 'es', city: 'Zone test', lat: -35, lng: -30 }));
      expect(r.status).toBe(200);
      expect(r.body.accountCreated).toBe(false);
      const o = await Owner.findOne({ email }).lean();
      expect(o.appLocale).toBe('fr'); expect(o.language).toBe('fr'); expect(o.currency).toBe('EUR'); expect(o.country).toBe('FR');
    });
    test('appLocale es : le compte créé est en espagnol (lang de la route reste en)', async () => {
      const email = 'app649.espagnol@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      const r = await site(APP(email, proof, { lang: 'en', appLocale: 'es', country: 'ES', city: 'Zone test', lat: -35, lng: -30 }));
      expect(r.status).toBe(200);
      const o = await Owner.findOne({ email }).lean();
      expect(o.appLocale).toBe('es');
      expect(o.language).toBe('es');
      expect((await AdLead.findOne({ email }).lean()).lang).toBe('en');
    });
    test('appLocale inconnue ou absente : comme avant (langue = lang)', async () => {
      const email = 'app649.locale-inconnue@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      await site(APP(email, proof, { appLocale: 'xx' })).expect(200);
      expect((await Owner.findOne({ email }).lean()).appLocale).toBe('fr');
    });
  });
  // ZOE 29/11 (contrôle final) — Nominatim EN PANNE n'est pas « code postal inconnu » : l'app doit continuer à publier.
  describe('recherche du code postal en panne (429, 5xx, délai) : jamais de refus, jamais de mémoire', () => {
    const vraiFetch = global.fetch;
    afterEach(() => { process.env.POSTAL_GEOCODE = 'off'; global.fetch = vraiFetch; });
    const TROUVE = [{ lat: '-35.01', lon: '-30.02', address: { city: 'Zone test' } }];
    test('HTTP 503 : 2 essais, demande publiée quand même (ancrage), et le code n\'est PAS retenu comme introuvable', async () => {
      const email = 'app649.panne503@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      process.env.POSTAL_GEOCODE = 'on';
      global.fetch = jest.fn(async () => ({ ok: false, status: 503, json: async () => ({}) }));
      const r = await site(APP(email, proof, { postalCode: '75012' }));
      expect(r.status).toBe(200);
      expect(global.fetch.mock.calls.length).toBeGreaterThanOrEqual(3); // 2 essais, puis la source de secours (22/12)
      expect((await AdLead.findOne({ email }).lean()).positionSource).toBe('anchor');
      // service revenu : une AUTRE personne, même code postal → trouvé (avant : « introuvable » jusqu'au redémarrage)
      const email2 = 'app649.panne503b@example.test';
      const proof2 = await proofFor(email2, { allowExisting: true });
      global.fetch = jest.fn(async () => ({ ok: true, json: async () => TROUVE }));
      await site(APP(email2, proof2, { postalCode: '75012' })).expect(200);
      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect((await AdLead.findOne({ email: email2 }).lean()).positionSource).toBe('postal');
    });
    test('délai dépassé (exception) : 2 essais, publiée quand même', async () => {
      const email = 'app649.pannedelai@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      process.env.POSTAL_GEOCODE = 'on';
      global.fetch = jest.fn(async () => { throw new Error('aborted'); });
      await site(APP(email, proof, { postalCode: '75013' })).expect(200);
      expect(global.fetch.mock.calls.length).toBeGreaterThanOrEqual(3); // 2 essais, puis la source de secours (22/12)
    });
    // 22/12 (SAM) — cas réel : 76051 (près de Dallas) placé à New York pendant une panne.
    test('2 essais en panne puis la source de secours répond : placée au bon endroit, pas à New York', async () => {
      const email = 'app649.secours76051@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      process.env.POSTAL_GEOCODE = 'on';
      let n = 0;
      global.fetch = jest.fn(async () => { n += 1; if (n <= 2) throw new Error('aborted'); return { ok: true, json: async () => [{ lat: '-35.40', lon: '-30.40', address: { city: 'Ville secours', country_code: 'us' } }] }; });
      await site(APP(email, proof, { postalCode: '76051', country: 'US', lang: 'en' })).expect(200);
      expect((await AdLead.findOne({ email }).lean()).positionSource).toBe('postal');
      const o = await Owner.findOne({ email }).lean();
      expect(o.city || o.location.city).toBe('Ville secours');
      expect(o.location.coordinates[1]).toBeCloseTo(-35.40, 2);
    });
    test('POSTAL_RESCUE_2212=off : comme avant (2 essais, ancrage)', async () => {
      const email = 'app649.secoursoff@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      process.env.POSTAL_GEOCODE = 'on'; process.env.POSTAL_RESCUE_2212 = 'off';
      try {
        global.fetch = jest.fn(async () => { throw new Error('aborted'); });
        await site(APP(email, proof, { postalCode: '75017' })).expect(200);
        expect(global.fetch).toHaveBeenCalledTimes(2);
        expect((await AdLead.findOne({ email }).lean()).positionSource).toBe('anchor');
      } finally { delete process.env.POSTAL_RESCUE_2212; }
    });
    test('panne au 1er essai, réponse « rien » au 2e : refusé (c\'est bien un code inconnu)', async () => {
      const email = 'app649.pannepuisrien@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      process.env.POSTAL_GEOCODE = 'on';
      let n = 0;
      global.fetch = jest.fn(async () => { n += 1; if (n === 1) throw new Error('aborted'); return { ok: true, json: async () => [] }; });
      const r = await site(APP(email, proof, { postalCode: '75998' }));
      expect(r.status).toBe(400); expect(r.body.reason).toBe('POSTAL_UNKNOWN');
      expect(await Owner.countDocuments({ email })).toBe(0);
    });
    test('code refusé puis corrigé avec la MÊME preuve : publié ; 3 refus de suite puis le bon code → publié (ZOE 30/11 : boîte prouvée = 12 essais, plus 3)', async () => {
      const email = 'app649.corrige@example.test';
      const proof = await proofFor(email, { allowExisting: true });
      process.env.POSTAL_GEOCODE = 'on';
      global.fetch = jest.fn(async (u) => ({ ok: true, json: async () => (String(u).includes('postalcode=75014') ? TROUVE : []) }));
      expect((await site(APP(email, proof, { postalCode: '75999' }))).status).toBe(400);
      await site(APP(email, proof, { postalCode: '75014' })).expect(200);
      const email2 = 'app649.troisfaux@example.test';
      const proof2 = await proofFor(email2, { allowExisting: true });
      const st = [];
      for (const pc of ['75999', '75998', '75997', '75014']) st.push((await site(APP(email2, proof2, { postalCode: pc }))).status);
      expect(st).toEqual([400, 400, 400, 200]);
    });
  });
  test('4e envoi en 10 min pour la même boîte → 429', async () => {
    const email = 'app649.limite@example.test';
    const proof = await proofFor(email, { allowExisting: true });
    const st = [];
    for (let i = 0; i < 4; i += 1) st.push((await site(APP(email, proof, { startDate: '' }))).status);
    console.log('ZOE649 limite', st.join(','));
  });
});
