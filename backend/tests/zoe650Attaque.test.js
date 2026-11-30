// ZOE 30/11/2026 — contrôle du build 650 : ATTAQUE des ajouts serveur (BOB) et de ce qu'ils touchent.
//   A. ensureLeadOwner : sans preuve de la boîte, personne ne doit pouvoir renommer ni déplacer le compte d'un autre.
//   B. POST /auth/email-first/social : jeton refusé, boîte non confirmée, rejeu, casse, « + », compte existant, banni.
//   C. 409 POSTAL_ELSEWHERE : rien créé, nombre d'appels à Nominatim, cache.
//   D. « city » de la réponse « existing » : jamais sans preuve.
// VRAIE base Mongo en mémoire, vrais contrôleurs ; aucun réseau (fetch simulé), aucun e-mail réel.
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
const P649 = (email, extra = {}) => Owner.create({ name: 'Propriétaire', firstName: 'Propriétaire', email, password: 'Xx-secret-649-aaaa', city: 'Paris', country: 'FR', currency: 'EUR', verified: true, appLocale: 'fr', acceptedTerms: true, ...extra });

describe('A. ensureLeadOwner — renommer / déplacer le compte d\'un autre', () => {
  test('SANS preuve, page de demande du site (codeFlow) : un inconnu qui connaît l\'e-mail ne change NI le nom NI la position', async () => {
    const email = 'victime649.a1@example.test';
    const v = await P649(email);
    const r = await site({ ...APP(email, null, { firstName: 'Grosmot', page: '/demande', codeFlow: true, canConfirmPlace: undefined }) });
    expect(r.status).toBe(202);
    const o = await Owner.findById(v._id).lean();
    expect(o.name).toBe('Propriétaire');
    expect(o.location == null || !(o.location.coordinates && o.location.coordinates.length === 2)).toBe(true);
  });
  test('SANS preuve, renvoi du code (POST /ad-leads/code/send) : idem', async () => {
    const email = 'victime649.a2@example.test';
    const v = await P649(email);
    process.env.AD_LEAD_ACCOUNT_AT_CLICK_1711 = 'on';
    const r = await site({ ...APP(email, null, { firstName: 'Grosmot', page: '/demande' }) });
    expect(r.status).toBe(202);
    await request(app).post('/ad-leads/code/send').send({ id: r.body.id });
    const o = await Owner.findById(v._id).lean();
    expect(o.name).toBe('Propriétaire');
    expect(o.location == null || !(o.location.coordinates && o.location.coordinates.length === 2)).toBe(true);
  });
  test('AVEC preuve (app 650) : le compte 649 « Propriétaire » prend le prénom et la position de la demande', async () => {
    const email = 'compte649.a3@example.test';
    const v = await P649(email);
    const proof = await proofFor(email);
    const r = await site(APP(email, proof, { firstName: 'Camille' })).expect(200);
    expect(r.body.user.name).toBe('Camille');
    const o = await Owner.findById(v._id).lean();
    expect(o.name).toBe('Camille'); expect(o.firstName).toBe('Camille');
    expect(o.location.coordinates).toEqual([2.3801, 48.8591]);
  });
  test('AVEC preuve : un compte au vrai nom et à la vraie position n\'est ni renommé ni déplacé', async () => {
    const email = 'vrai.a4@example.test';
    const v = await P649(email, { name: 'Jeanne Dupont', firstName: 'Jeanne', location: { type: 'Point', coordinates: [-30, -35] } });
    const proof = await proofFor(email);
    await site(APP(email, proof, { firstName: 'Camille' })).expect(200);
    const o = await Owner.findById(v._id).lean();
    expect(o.name).toBe('Jeanne Dupont'); expect(o.location.coordinates).toEqual([-30, -35]);
  });
  test('prénom « Owner » / « Propriétaire » envoyé à un compte « Propriétaire » : inchangé', async () => {
    const email = 'compte649.a5@example.test';
    const v = await P649(email);
    const proof = await proofFor(email);
    await site(APP(email, proof, { firstName: 'Owner' })).expect(200);
    expect((await Owner.findById(v._id).lean()).name).toBe('Propriétaire');
  });
});

describe('B. POST /auth/email-first/social', () => {
  test('jeton inconnu de Firebase (autre projet, expiré, signature fausse) : 401, aucune preuve', async () => {
    const r = await social('jeton-d-un-autre-projet');
    expect(r.status).toBe(401); expect(r.body.emailProof).toBeUndefined();
  });
  test('jeton vide, trop long, objet : 400', async () => {
    expect((await social('')).status).toBe(400);
    expect((await social('x'.repeat(5001))).status).toBe(400);
    expect((await request(app).post('/auth/email-first/social').send({ idToken: { $gt: '' } })).status).toBeGreaterThanOrEqual(400);
  });
  test('fournisseur « password » / « phone » / anonyme : 400 PROVIDER_INVALID', async () => {
    for (const p of ['password', 'phone', 'anonymous', 'custom', 'facebook.com', '']) {
      const r = await social(jeton(`t-${p}`, G('x.b3@example.test', { firebase: { sign_in_provider: p } })));
      expect(r.status).toBe(400); expect(r.body.code).toBe('PROVIDER_INVALID');
    }
  });
  test('boîte NON confirmée (email_verified false, ABSENT, "true" en texte) : aucune preuve', async () => {
    for (const ev of [false, undefined, null, 'true', 0, 1]) {
      const r = await social(jeton(`t-ev-${String(ev)}`, G('nonconf.b4@example.test', { email_verified: ev })));
      expect([ev, r.status, r.body.emailProof]).toEqual([ev, 400, undefined]);
    }
  });
  test('sans e-mail, e-mail illisible, adresse de test : refusé', async () => {
    expect((await social(jeton('t1', G('')))).status).toBe(400);
    expect((await social(jeton('t2', G('pasunemail')))).status).toBe(400);
    expect((await social(jeton('t3', G('dadaciao84+testowner@gmail.com')))).status).toBe(403);
    expect((await social(jeton('t4', G('lea+TEST@gmail.com')))).status).toBe(403);
  });
  test('casse et « + » : la preuve vaut pour l\'adresse EXACTE en minuscules, pas pour une autre boîte', async () => {
    const r = await social(jeton('t5', G('Lea.Martin+Chien@Example.Test'))).expect(200);
    expect(r.body.email).toBe('lea.martin+chien@example.test');
    const pu = require('../src/utils/emailProof1711');
    expect(pu.verifyEmailProof(r.body.emailProof, 'lea.martin+chien@example.test')).toBe(true);
    expect(pu.verifyEmailProof(r.body.emailProof, 'lea.martin@example.test')).toBe(false);
    expect(pu.verifyEmailProof(r.body.emailProof, 'autre@example.test')).toBe(false);
  });
  test('la route ne crée RIEN, n\'envoie aucun e-mail, n\'ouvre aucune session', async () => {
    const before = [await Owner.countDocuments({}), await AdLead.countDocuments({}), await Post.countDocuments({})];
    const r = await social(jeton('t6', G('rien.b7@example.test'))).expect(200);
    expect(r.body.token).toBeUndefined(); expect(r.body.user).toBeUndefined();
    expect([await Owner.countDocuments({}), await AdLead.countDocuments({}), await Post.countDocuments({})]).toEqual(before);
    expect(MAILS).toHaveLength(0);
  });
  test('rejeu du même jeton : accepté 20 fois par boîte et par 24 h, puis 429 (alias « + » compris)', async () => {
    const t = jeton('t7', G('rejeu.b8@example.test'));
    for (let i = 0; i < 20; i += 1) expect((await social(t)).status).toBe(200);
    expect((await social(t)).status).toBe(429);
    expect((await social(jeton('t8', G('rejeu.b8+x@example.test')))).status).toBe(429);
  });
  test('e-mail d\'un compte EXISTANT (propriétaire) : preuve rendue, puis demande publiée sur SON compte, sans 2e compte', async () => {
    const email = 'existant.b9@example.test';
    const v = await P649(email, { name: 'Jeanne Dupont' });
    const s = await social(jeton('t9', G(email))).expect(200);
    const r = await site(APP(email, s.body.emailProof)).expect(200);
    expect(r.body.accountCreated).toBe(false); expect(String(r.body.user.id)).toBe(String(v._id));
    expect(await Owner.countDocuments({ email })).toBe(1);
  });
  test('compte BANNI : la preuve Google ne rouvre pas le compte', async () => {
    const email = 'banni.b10@example.test';
    const v = await P649(email, { name: 'Banni', status: 'banned' });
    const s = await social(jeton('t10', G(email)));
    const r = s.status === 200 ? await site(APP(email, s.body.emailProof)) : s;
    const posts = await Post.countDocuments({ ownerId: v._id });
    expect([r.status, r.body.code]).toEqual([403, 'ACCOUNT_BLOCKED']);
    expect(await AdLead.countDocuments({ email })).toBe(0);
    expect(!!(r.body && r.body.token)).toBe(false);
    expect(posts).toBe(0);
  });
  test('coupe-circuit EMAIL_FIRST_1711=off : 404 (l\'app retombe sur le chemin 649)', async () => {
    process.env.EMAIL_FIRST_1711 = 'off';
    expect((await social(jeton('t11', G('off.b11@example.test')))).status).toBe(404);
  });
});

describe('C. 409 POSTAL_ELSEWHERE', () => {
  const DALLAS = [{ lat: '32.78', lon: '-96.80', address: { city: 'Dallas', country_code: 'us' } }];
  test('téléphone France + 75201 + canConfirmPlace : 409 avec la proposition, RIEN créé, 2 appels à Nominatim', async () => {
    NOMI['*:75201'] = DALLAS;
    const email = 'dallas.c1@example.test';
    const proof = await proofFor(email);
    const before = [await Owner.countDocuments({}), await AdLead.countDocuments({}), await Post.countDocuments({})];
    const r = await site(APP(email, proof, { postalCode: '75201' }));
    expect(r.status).toBe(409); expect(r.body.code).toBe('POSTAL_ELSEWHERE');
    expect(r.body.suggestion).toEqual({ city: 'Dallas', country: 'US', postalCode: '75201' });
    expect([await Owner.countDocuments({}), await AdLead.countDocuments({}), await Post.countDocuments({})]).toEqual(before);
    expect(nomiCalls).toEqual(['fr:75201', '*13:75201']);
    // « Oui, c'est là » : même preuve, pays proposé → publié à Dallas, compte en dollars, position copiée.
    NOMI['US:75201'] = DALLAS;
    const ok = await site(APP(email, proof, { postalCode: '75201', country: 'US' })).expect(200);
    expect(ok.body.city).toBe('Dallas'); expect(ok.body.country).toBe('US');
    const o = await Owner.findOne({ email }).lean();
    expect([o.name, o.currency, o.country, o.location.coordinates]).toEqual(['Léa', 'USD', 'US', [-96.8, 32.78]]);
  });
  test('2e demande du même code : aucun nouvel appel (cache), y compris la réponse « rien »', async () => {
    NOMI['*:75201'] = DALLAS;
    await site(APP('c2a@example.test', null, { postalCode: '75201' }));
    await site(APP('c2b@example.test', null, { postalCode: '75999' }));
    const n = nomiCalls.length;
    await site(APP('c2c@example.test', null, { postalCode: '75201' }));
    await site(APP('c2d@example.test', null, { postalCode: '75999' }));
    expect(nomiCalls.length).toBe(n);
  });
  test('pire cas avec panne : 3 appels au plus pour une demande, et une panne n\'est jamais mémorisée', async () => {
    NOMI['FR:75202'] = 'PANNE'; NOMI['*:75202'] = 'PANNE';
    const r = await site(APP('c3@example.test', null, { postalCode: '75202' }));
    expect(nomiCalls.length).toBeLessThanOrEqual(3);
    expect(r.status).not.toBe(409);
    NOMI['FR:75202'] = []; NOMI['*:75202'] = []; nomiCalls = [];
    await site(APP('c3b@example.test', null, { postalCode: '75202' }));
    expect(nomiCalls.length).toBeGreaterThan(0); // la panne n'avait rien mémorisé
  });
  test('sans canConfirmPlace (app 649) : jamais de 409 → 400 comme avant', async () => {
    NOMI['*:75201'] = DALLAS;
    const r = await site(APP('c4@example.test', null, { postalCode: '75201', canConfirmPlace: undefined }));
    expect(r.status).toBe(400); expect(r.body.reason).toBe('POSTAL_UNKNOWN');
  });
  test('le SITE (page ≠ app) n\'est pas concerné : jamais de 409', async () => {
    NOMI['*:75201'] = DALLAS;
    const r = await site(APP('c5@example.test', null, { postalCode: '75201', page: '/demande' }));
    expect(r.status).not.toBe(409);
  });
  test('proposition = pays du téléphone impossible ; plusieurs pays : le plus haut de la liste (US avant IT, KR)', async () => {
    NOMI['*:75011'] = [
      { lat: '45.1', lon: '7.6', address: { town: 'Torino', country_code: 'it' } },
      { lat: '37.5', lon: '127.0', address: { city: 'Seoul', country_code: 'kr' } },
      { lat: '48.85', lon: '2.38', address: { city: 'Paris', country_code: 'fr' } },
    ];
    delete NOMI['FR:75011'];
    const r = await site(APP('c6@example.test', null, { postalCode: '75011', country: 'US' }));
    expect(r.status).toBe(409); expect(r.body.suggestion.country).toBe('FR'); expect(r.body.suggestion.city).toBe('Paris');
  });
  test('APP_POSTAL_ABROAD_649=off : plus de 409', async () => {
    process.env.APP_POSTAL_ABROAD_649 = 'off'; NOMI['*:75201'] = DALLAS;
    expect((await site(APP('c7@example.test', null, { postalCode: '75201' }))).status).toBe(400);
  });
  test('réponse piégée de Nominatim (ville très longue, HTML, pays hors liste) : jamais renvoyée telle quelle', async () => {
    NOMI['*:75203'] = [{ lat: '1', lon: '1', address: { city: '<script>x</script>'.repeat(40), country_code: 'ru' } }, { lat: '2', lon: '2', address: { city: 'A'.repeat(500), country_code: 'us' } }];
    const r = await site(APP('c8@example.test', null, { postalCode: '75203' }));
    expect(r.status).toBe(409); expect(r.body.suggestion.country).toBe('US'); expect(r.body.suggestion.city.length).toBeLessThanOrEqual(80);
  });
});

describe('D. fuite de la ville d\'un compte', () => {
  test('demande déjà en ligne : SANS preuve, ni ville, ni pays, ni jeton ; AVEC preuve, la ville', async () => {
    const email = 'ville.d1@example.test';
    const proof = await proofFor(email);
    await site(APP(email, proof)).expect(200);
    const sans = await site(APP(email, null));
    expect(sans.status).toBe(200); expect(sans.body.existing).toBe(true);
    expect(sans.body.city).toBeUndefined(); expect(sans.body.country).toBeUndefined(); expect(sans.body.token).toBeUndefined();
    const avec = await site(APP(email, proof, { service: 'promenade' })).expect(200);
    expect(avec.body.existing).toBe(true); expect(avec.body.city).toBe('Paris'); expect(avec.body.country).toBe('FR');
  });
});

describe('E. identifiant rendu à la page ≠ secret du lien de l\'e-mail (trou d\'avant la 650, fermé le 30/11)', () => {
  const lienId = (email) => { const m = MAILS.filter((x) => x.to === email).map((x) => /confirmer\?l=([a-f0-9]{32})/.exec(x.text || '')).filter(Boolean).pop(); return m ? m[1] : ''; };
  test('compte EXISTANT : un inconnu qui ne connaît que l\'e-mail n\'obtient PAS la session par POST /ad-leads/:id/confirm', async () => {
    const email = 'victime.e1@example.test';
    const v = await P649(email, { name: 'Jeanne Dupont' });
    const r = await site({ ...APP(email, null, { page: '/demande', canConfirmPlace: undefined }) });
    expect(r.status).toBe(202);
    expect(r.body.id).toMatch(/^[a-f0-9]{32}$/);
    const lead = await AdLead.findOne({ email }).lean();
    expect(r.body.id).toBe(lead.publicId); expect(r.body.id).not.toBe(lead._id);
    const c = await request(app).post(`/ad-leads/${r.body.id}/confirm`).set(NAV).send({});
    expect(c.status).toBe(404); expect(c.body.token).toBeUndefined();
    expect(await Post.countDocuments({ ownerId: v._id })).toBe(0);
    // Le résumé public non plus (il ne sert qu'à la page du lien de l'e-mail).
    expect((await request(app).get(`/ad-leads/${r.body.id}`)).status).toBe(404);
    // Le VRAI lien, celui de la boîte, publie et ouvre la session comme avant.
    const secret = lienId(email);
    expect(secret).toBe(lead._id);
    const ok = await request(app).post(`/ad-leads/${secret}/confirm`).set(NAV).send({}).expect(200);
    expect(typeof ok.body.token).toBe('string'); expect(String(ok.body.user.id)).toBe(String(v._id));
  });
  test('adresse NEUVE : sans ouvrir la boîte, pas de compte vérifié ni de demande publiée par /:id/confirm', async () => {
    const email = 'neuve.e2@example.test';
    const r = await site({ ...APP(email, null, { page: '/demande', canConfirmPlace: undefined }) });
    expect(r.status).toBe(202);
    const c = await request(app).post(`/ad-leads/${r.body.id}/confirm`).set(NAV).send({});
    expect(c.status).toBe(404);
    expect(await Post.countDocuments({})).toBe(await Post.countDocuments({ ownerId: { $ne: null }, _id: { $exists: true } }));
    expect(await Owner.countDocuments({ email, verified: true })).toBe(0);
  });
  test('demande déjà en ligne (réponse « existing ») : l\'identifiant rendu ne rouvre pas la session', async () => {
    const email = 'enligne.e3@example.test';
    const proof = await proofFor(email);
    await site(APP(email, proof)).expect(200);
    const again = await site(APP(email, null));
    expect(again.status).toBe(200); expect(again.body.existing).toBe(true);
    const c = await request(app).post(`/ad-leads/${again.body.id}/confirm`).set(NAV).send({});
    expect(c.status).toBe(404); expect(c.body.token).toBeUndefined();
  });
  test('page /demande du site (code tapé sur la page) : envoi, renvoi et bon code marchent avec l\'identifiant rendu', async () => {
    const email = 'page.e4@example.test';
    const r = await site({ ...APP(email, null, { page: '/demande', codeFlow: true, canConfirmPlace: undefined }) });
    expect(r.status).toBe(202); expect(r.body.code).toBe(true);
    const code = codeOf(MAILS.filter((m) => m.to === email).slice(-1)[0]);
    const again = await request(app).post('/ad-leads/code/send').send({ id: r.body.id });
    expect(again.status).toBe(429); expect(again.body.code).toBe('RESEND_TOO_SOON'); // même compteur que l'envoi d'origine
    expect((await request(app).post('/ad-leads/code/check').send({ id: r.body.id, code: '000000' })).status).toBe(400);
    const ok = await request(app).post('/ad-leads/code/check').send({ id: r.body.id, code }).expect(200);
    expect(typeof ok.body.token).toBe('string'); expect(ok.body.published).toBe(true);
  });
  test('ancien contact SANS publicId (créé avant le 30/11) : la page en reçoit un, posé en base, stable', async () => {
    const email = 'ancien.e5@example.test';
    const r1 = await site({ ...APP(email, null, { page: '/demande', canConfirmPlace: undefined }) });
    const lead = await AdLead.findOne({ email }).lean();
    await AdLead.collection.updateOne({ _id: lead._id }, { $unset: { publicId: '' } });
    const r2 = await site({ ...APP(email, null, { page: '/demande', canConfirmPlace: undefined }) });
    const r3 = await site({ ...APP(email, null, { page: '/demande', canConfirmPlace: undefined }) });
    const raw = await AdLead.collection.findOne({ _id: lead._id });
    expect(r2.body.id).toBe(raw.publicId); expect(r3.body.id).toBe(raw.publicId);
    expect(r2.body.id).not.toBe(lead._id); expect(r1.body.id).not.toBe(lead._id);
  });
  test('interrupteur LEAD_PUBLIC_ID_650=off : comportement d\'avant (retour arrière sans redéployer du code)', async () => {
    process.env.LEAD_PUBLIC_ID_650 = 'off';
    try {
      const email = 'off.e6@example.test';
      const r = await site({ ...APP(email, null, { page: '/demande', canConfirmPlace: undefined }) });
      expect(r.body.id).toBe((await AdLead.findOne({ email }).lean())._id);
    } finally { delete process.env.LEAD_PUBLIC_ID_650; }
  });
});

describe('F. marqueur « date seule » (dayOnly) des demandes nées d\'un formulaire sans heure', () => {
  test('demande du parcours court : dates à minuit UTC + dayOnly true en base et dans la réponse des listes', async () => {
    const email = 'jour.f1@example.test';
    const proof = await proofFor(email);
    const r = await site(APP(email, proof)).expect(200);
    const p = await Post.findById(r.body.postId).lean();
    expect(p.dayOnly).toBe(true);
    expect(new Date(p.startDate).toISOString()).toMatch(/T00:00:00\.000Z$/);
    expect(new Date(p.endDate).toISOString()).toMatch(/T00:00:00\.000Z$/);
    const pub = require('../src/utils/postExtras1011').publicExtras(p);
    expect(pub.dayOnly).toBe(true);
  });
  test('écriture : dayOnly envoyé = écrit ; dates envoyées sans lui = inconnu (null) ; rien d\'envoyé = inchangé', () => {
    const { resolveExtras, publicExtras } = require('../src/utils/postExtras1011');
    expect(resolveExtras({ dayOnly: true }).dayOnly).toBe(true);
    expect(resolveExtras({ dayOnly: false, startDate: 'x' }).dayOnly).toBe(false);
    expect(resolveExtras({ startDate: '2026-12-05T18:00:00.000Z' }).dayOnly).toBe(null);
    expect('dayOnly' in resolveExtras({ timeFrom: '09:00' })).toBe(false);
    expect(publicExtras({}).dayOnly).toBe(null);
    expect(publicExtras({ dayOnly: false }).dayOnly).toBe(false);
  });
});

describe('G. code qui existe dans plusieurs pays, et Canada', () => {
  const MULTI = [
    { lat: '50.85', lon: '4.35', address: { city: 'Bruxelles - Brussel', country_code: 'be' } },
    { lat: '46.52', lon: '6.63', address: { city: 'Lausanne', country_code: 'ch' } },
    { lat: '38.72', lon: '-9.14', address: { city: 'Lisboa', country_code: 'pt' } },
  ];
  test('téléphone France + « 1000 » (Bruxelles, Lausanne, Lisbonne) + app 650 : QUESTION, rien créé, les autres pays listés', async () => {
    NOMI['*:1000'] = MULTI;
    const before = await AdLead.countDocuments({});
    const r = await site(APP('g1@example.test', null, { postalCode: '1000' }));
    expect(r.status).toBe(409);
    expect(r.body.suggestion).toEqual({ city: 'Bruxelles - Brussel', country: 'BE', postalCode: '1000' });
    expect(r.body.alternatives).toEqual([{ city: 'Lausanne', country: 'CH' }, { city: 'Lisboa', country: 'PT' }]);
    expect(await AdLead.countDocuments({})).toBe(before);
    // « Oui, c'est là » : même demande avec le pays proposé → placée en Belgique sans nouvelle question.
    NOMI['BE:1000'] = [MULTI[0]];
    const ok = await site(APP('g1@example.test', null, { postalCode: '1000', country: 'BE' }));
    expect(ok.status).toBe(202);
    expect((await AdLead.findOne({ email: 'g1@example.test' }).lean()).country).toBe('BE');
  });
  test('app 649 (sans canConfirmPlace) : inchangé, placée dans le premier pays', async () => {
    NOMI['*:1000'] = MULTI;
    const r = await site(APP('g2@example.test', null, { postalCode: '1000', canConfirmPlace: undefined }));
    expect(r.status).toBe(202);
    expect((await AdLead.findOne({ email: 'g2@example.test' }).lean()).country).toBe('BE');
  });
  test('code d\'UN seul autre pays (98101, ou 99999 tapé au hasard) + app 650 : QUESTION aussi, rien créé ; « Oui » → placée', async () => {
    const SEA = [{ lat: '47.61', lon: '-122.33', address: { city: 'Seattle', country_code: 'us' } }, { lat: '47.60', lon: '-122.34', address: { city: 'Seattle', country_code: 'us' } }];
    NOMI['*:98101'] = SEA; NOMI['US:98101'] = SEA;
    const before = await AdLead.countDocuments({});
    const r = await site(APP('g3@example.test', null, { postalCode: '98101' }));
    expect(r.status).toBe(409); expect(r.body.suggestion).toEqual({ city: 'Seattle', country: 'US', postalCode: '98101' }); expect(r.body.alternatives).toBeUndefined();
    expect(await AdLead.countDocuments({})).toBe(before);
    const ok = await site(APP('g3@example.test', null, { postalCode: '98101', country: 'US' }));
    expect(ok.status).toBe(202);
    const l = await AdLead.findOne({ email: 'g3@example.test' }).lean();
    expect([l.country, l.city]).toEqual(['US', 'Seattle']);
  });
  test('app 649 (sans canConfirmPlace) + 98101 : placée directement comme avant ; APP_POSTAL_ASK_650=off : direct aussi pour la 650', async () => {
    NOMI['*:98101'] = [{ lat: '47.61', lon: '-122.33', address: { city: 'Seattle', country_code: 'us' } }];
    const a = await site(APP('g3b@example.test', null, { postalCode: '98101', canConfirmPlace: undefined }));
    expect(a.status).toBe(202); expect((await AdLead.findOne({ email: 'g3b@example.test' }).lean()).country).toBe('US');
    process.env.APP_POSTAL_ASK_650 = 'off';
    try {
      const b = await site(APP('g3c@example.test', null, { postalCode: '98101' }));
      expect(b.status).toBe(202); expect((await AdLead.findOne({ email: 'g3c@example.test' }).lean()).country).toBe('US');
    } finally { delete process.env.APP_POSTAL_ASK_650; }
  });
  test('Canada : code complet inconnu de Nominatim → repli sur les 3 premiers caractères (M5V → Toronto), 2 appels', async () => {
    NOMI['Q:M5V'] = [{ lat: '43.64', lon: '-79.39', address: { city: 'Toronto', postcode: 'M5V 1K1', country_code: 'ca' } }];
    const r = await site(APP('g4@example.test', null, { postalCode: 'M5V 2T6', country: 'CA' }));
    expect(r.status).toBe(202);
    const l = await AdLead.findOne({ email: 'g4@example.test' }).lean();
    expect([l.country, l.city, l.positionSource]).toEqual(['CA', 'Toronto', 'postal']);
    expect(nomiCalls).toEqual(['ca:M5V 2T6', 'q:M5V']);
  });
  test('Canada : le repli ne prend jamais un lieu d\'une autre région ni d\'un autre pays', async () => {
    NOMI['Q:X0X'] = [{ lat: '1', lon: '1', address: { city: 'Ailleurs', postcode: 'A1A 1A1', country_code: 'ca' } }];
    const a = await site(APP('g5@example.test', null, { postalCode: 'X0X 0X0', country: 'CA' }));
    expect(a.status).toBe(400);
    NOMI['Q:Y0Y'] = [{ lat: '1', lon: '1', address: { city: 'Pike County', postcode: 'Y0Y 1A1', country_code: 'us' } }];
    const b = await site(APP('g6@example.test', null, { postalCode: 'Y0Y 0Y0', country: 'CA' }));
    expect(b.status).toBe(400);
  });
  test('le repli Canada ne joue pour aucun autre pays (pas d\'appel de plus)', async () => {
    const r = await site(APP('g7@example.test', null, { postalCode: '75999', canConfirmPlace: undefined }));
    expect(r.status).toBe(400);
    expect(nomiCalls.filter((c) => c.startsWith('q:'))).toHaveLength(0);
  });
});

describe('H. limite par boîte et corrections du code postal', () => {
  test('boîte prouvée : 3 corrections (409, 400, 409) puis « Oui » → publiée, pas de « Trop d\'essais »', async () => {
    const email = 'corrige.h1@example.test';
    const proof = await proofFor(email);
    NOMI['*:75201'] = [{ lat: '32.78', lon: '-96.80', address: { city: 'Dallas', country_code: 'us' } }];
    NOMI['US:75201'] = NOMI['*:75201'];
    expect((await site(APP(email, proof, { postalCode: '75201' }))).status).toBe(409);
    expect((await site(APP(email, proof, { postalCode: '75999' }))).status).toBe(400);
    expect((await site(APP(email, proof, { postalCode: '75201' }))).status).toBe(409);
    expect((await site(APP(email, proof, { postalCode: '75201', country: 'US' }))).status).toBe(200);
  });
  test('boîte prouvée : 13e essai en 10 min → 429 ; SANS preuve : 4e → 429 comme avant', async () => {
    const email = 'limite.h2@example.test';
    const proof = await proofFor(email);
    for (let i = 0; i < 12; i += 1) expect((await site(APP(email, proof, { postalCode: '75999' }))).status).toBe(400);
    expect((await site(APP(email, proof, { postalCode: '75999' }))).status).toBe(429);
    for (let i = 0; i < 3; i += 1) expect((await site(APP('sans.h2@example.test', null, { postalCode: '75999' }))).status).toBe(400);
    expect((await site(APP('sans.h2@example.test', null, { postalCode: '75999' }))).status).toBe(429);
  });
});

describe('I. e-mail du code : texte de l\'app quand la demande vient de l\'app', () => {
  test('en-tête X-App-Version de l\'app → « dans l\'app » ; site (web ou sans en-tête) → texte d\'avant ; 9 langues complètes', async () => {
    const { buildMail } = require('../src/routes/emailFirst1711');
    for (const l of ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja']) {
      const a = buildMail('123456', l, { app: true }); const w = buildMail('123456', l);
      expect(a.text).toContain('123456'); expect(a.text).not.toContain('hopetsit.com'); expect(a.text).not.toBe(w.text);
      expect(w.text).toContain('hopetsit.com');
      expect(a.subject).toBe(w.subject);
    }
    await request(app).post('/auth/email-first/send').set('X-App-Version', '23.1.613+650').send({ email: 'app.i1@example.test', lang: 'fr' }).expect(200);
    expect(MAILS.filter((m) => m.to === 'app.i1@example.test').pop().text).toContain("dans l'app HoPetSit");
    await request(app).post('/auth/email-first/send').set('X-App-Version', 'web').send({ email: 'web.i1@example.test', lang: 'fr' }).expect(200);
    expect(MAILS.filter((m) => m.to === 'web.i1@example.test').pop().text).toContain('sur hopetsit.com');
    await request(app).post('/auth/email-first/send').send({ email: 'nu.i1@example.test', lang: 'fr' }).expect(200);
    expect(MAILS.filter((m) => m.to === 'nu.i1@example.test').pop().text).toContain('sur hopetsit.com');
  });
});
