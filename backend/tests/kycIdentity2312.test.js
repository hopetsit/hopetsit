// 23/12/2026 (BOB, ordre écrit de Daniel : « Oui, lance-le », chantier identité côté serveur et admin, sans build).
// Cas réels : le 23/12 une gardienne paie ses 3 €, ouvre la page de vérification, n'envoie rien, puis est validée à la
// main (badge sans contrôle) ; le 20/12 une gardienne REFUSÉE par Didit est validée à la main.
//   1. la validation à la main prévient d'abord (409 IDENTITY_NOT_CHECKED) et ne passe qu'après confirmation ;
//   2. le dernier état dit par Didit est gardé sur le profil, et la liste de l'admin dit pourquoi un compte payé attend ;
//   3. un rappel « finis ta vérification » part une seule fois à qui a payé sans finir.
// Vraie base Mongo en mémoire, vraies routes ; l'authentification, Didit (réseau) et l'envoi des notifications sont simulés.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');

jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, res, next) => {
    const id = req.headers['x-test-user'];
    if (!id) return res.status(401).json({ error: 'auth' });
    req.user = { id, role: req.headers['x-test-role'] || 'owner' };
    return next();
  },
  requireRole: (...roles) => (req, res, next) => (roles.includes(req.user.role)
    ? next() : res.status(403).json({ error: 'forbidden' })),
  optionalAuth: (req, res, next) => next(),
}));
const mockSend = jest.fn(async () => ({ ok: true }));
jest.mock('../src/services/notificationSender', () => ({ sendNotification: (...a) => mockSend(...a) }));
const mockDecision = jest.fn();
jest.mock('../src/services/diditService', () => {
  const real = jest.requireActual('../src/services/diditService');
  return { ...real, isConfigured: () => true, getSessionDecision: (...a) => mockDecision(...a), verifyWebhookSignature: () => true };
});

jest.setTimeout(30000); // Mac chargé (plusieurs sessions) : pas de faux échec à 5 s
const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let Sitter; let Walker; let n = 0;
const ADMIN = { 'x-test-user': 'admin1', 'x-test-role': 'admin' };
const PARIS = { type: 'Point', coordinates: [2.3522, 48.8566], city: 'Paris' };
const SESSION = 'e67807c1-8cf9-4e4c-96a0-ce4c662195f1';
const JOUR = new Date('2026-12-23T14:00:00.000Z'); // 15 h à Paris
const minutesAvant = (m, base = JOUR) => new Date(base.getTime() - m * 60000);
const ins = async (M, d) => String((await M.collection.insertOne({
  status: 'active', name: 'Identite', email: `identite2312_${++n}@example.org`, verified: false, currency: 'EUR', location: PARIS,
  identityVerification: { status: 'none' }, ...d,
})).insertedId);
/** Le cas du 23/12 : payée, page ouverte, rien envoyé. */
const payee = (extra = {}) => ins(Sitter, { kycStatus: 'pending_verification', kycPaidAt: minutesAvant(45), kycPaymentIntentId: 'int_test', kycPaidAmount: 3, kycPaidCurrency: 'EUR', kycApplicantId: SESSION, ...extra });
const approve = (id, body = {}, headers = ADMIN) => request(app).patch(`/admin/identity-verifications/${id}`).set(headers).send({ action: 'approve', reason: '', ...body });
const lire = async (M, id) => M.findById(id).lean();

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  app = express(); app.use(express.json());
  app.use('/admin/kyc-people', require('../src/routes/adminKycRoutes607'));
  app.use('/admin', require('../src/routes/adminRoutes'));
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => {
  delete process.env.KYC_MANUAL_GUARD_2312; delete process.env.KYC_REMINDER_2312;
  process.env.KYC_REMINDER_SINCE = '2026-01-01T00:00:00.000Z';
  mockSend.mockClear(); mockDecision.mockReset();
  await Promise.all([Sitter.deleteMany({}), Walker.deleteMany({})]);
});

describe('avant de valider une identité à la main', () => {
  test('payée, page ouverte, rien envoyé (23/12) : 409 qui le dit, le compte ne bouge pas ; après confirmation : validée', async () => {
    const id = await payee();
    mockDecision.mockResolvedValue({ session_id: SESSION, status: 'Not Started' });
    const r = await approve(id);
    expect(r.status).toBe(409);
    expect(r.body).toMatchObject({ code: 'IDENTITY_NOT_CHECKED', state: 'not_started' });
    expect(r.body.message).toMatch(/pas commencé/);
    expect(r.body.error).toBe(r.body.message);
    expect((await lire(Sitter, id)).kycStatus).toBe('pending_verification');
    expect(mockSend).not.toHaveBeenCalled();

    const ok = await approve(id, { confirmUnchecked: true });
    expect(ok.status).toBe(200);
    const d = await lire(Sitter, id);
    expect(d.kycStatus).toBe('verified');
    expect(d.identityVerification.status).toBe('verified');
    expect(d.identityVerification.reviewedAt).toBeTruthy();
    expect(d.verified).toBe(false); // 677 — valider une pièce ne dit pas que la boîte e-mail est prouvée
    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(mockSend.mock.calls[0][0]).toMatchObject({ type: 'kyc_verified' });
  });

  test('refusée par Didit (20/12) : 409 « REFUSÉ »', async () => {
    const id = await payee({ kycStatus: 'rejected', kycRejectionReason: 'Verification declined by Didit.' });
    mockDecision.mockResolvedValue({ status: 'Declined' });
    const r = await approve(id);
    expect(r.status).toBe(409);
    expect(r.body.state).toBe('declined');
    expect(r.body.message).toMatch(/REFUSÉ/);
    expect((await lire(Sitter, id)).kycStatus).toBe('rejected');
  });

  test('Didit a approuvé mais le compte ne le sait pas encore : la validation passe sans confirmation', async () => {
    const id = await payee();
    mockDecision.mockResolvedValue({ status: 'Approved' });
    const r = await approve(id);
    expect(r.status).toBe(200);
    expect((await lire(Sitter, id)).kycStatus).toBe('verified');
  });

  test.each([
    ['payée, vérification jamais lancée', { kycApplicantId: null }, null, 'no_session', /^Cette personne n'a jamais lancé/],
    ['vérification OFFERTE (novembre), jamais lancée : la phrase ne dit pas « a payé »', { kycApplicantId: null, kycPaidAt: null, kycPaymentIntentId: 'free_1711_1763400000000' }, null, 'no_session', /^Cette personne n'a jamais lancé/],
    ['ni payée ni commencée', { kycApplicantId: null, kycPaidAt: null, kycPaymentIntentId: null, kycStatus: 'none' }, null, 'not_paid', /ni payé/],
    ['en cours chez Didit', {}, 'In Progress', 'in_progress', /en cours/],
    ['en revue chez Didit', {}, 'In Review', 'in_review', /examine encore/],
    ['quittée avant la fin', {}, 'Abandoned', 'abandoned', /quitté/],
    ['lien expiré', {}, 'Expired', 'expired', /expiré avant que/],
    ['pièce approuvée puis périmée', {}, 'Kyc Expired', 'kyc_expired', /date de validité/],
    ['étapes à refaire', {}, 'Resubmitted', 'in_progress', /en cours/],
  ])('%s : 409 avec la bonne phrase', async (_nom, extra, statut, state, phrase) => {
    const id = await payee(extra);
    if (statut) mockDecision.mockResolvedValue({ status: statut });
    const r = await approve(id);
    expect(r.status).toBe(409);
    expect(r.body.state).toBe(state);
    expect(r.body.message).toMatch(phrase);
  });

  test('Didit injoignable : on se rabat sur le dernier état gardé ; sans état gardé, « inconnu »', async () => {
    mockDecision.mockRejectedValue(new Error('Didit 503'));
    const a = await payee({ kycProviderStatus: 'In Review' });
    expect((await approve(a)).body.state).toBe('in_review');
    const b = await payee();
    const r = await approve(b);
    expect(r.status).toBe(409);
    expect(r.body.state).toBe('unknown');
  });

  test('pièce déposée à la main en attente : l’administrateur la regarde lui-même, pas d’avertissement', async () => {
    const id = await ins(Sitter, { kycStatus: 'none', identityVerification: { status: 'pending', documentUrl: 'https://exemple.test/piece.jpg', submittedAt: new Date() } });
    const r = await approve(id);
    expect(r.status).toBe(200);
    expect(mockDecision).not.toHaveBeenCalled();
    expect((await lire(Sitter, id)).identityVerification.status).toBe('verified');
  });

  test('promeneur : même règle ; refuser reste comme avant', async () => {
    const w = await ins(Walker, { kycStatus: 'pending_verification', kycPaidAt: minutesAvant(45), kycApplicantId: SESSION });
    mockDecision.mockResolvedValue({ status: 'Not Started' });
    expect((await approve(w)).status).toBe(409);
    const rej = await request(app).patch(`/admin/identity-verifications/${w}`).set(ADMIN).send({ action: 'reject', reason: 'Pièce illisible' });
    expect(rej.status).toBe(200);
    expect((await lire(Walker, w)).kycStatus).toBe('rejected');
  });

  test('déjà vérifiée (ancien parcours ou nouveau) : approuver à nouveau ne déclenche aucun avertissement', async () => {
    const a = await ins(Sitter, { kycStatus: 'none', identityVerification: { status: 'verified', reviewedAt: new Date() } });
    const b = await payee({ kycStatus: 'verified' });
    expect((await approve(a)).status).toBe(200);
    expect((await approve(b)).status).toBe(200);
    expect(mockDecision).not.toHaveBeenCalled();
  });

  test('interrupteur KYC_MANUAL_GUARD_2312=off : comme avant ; sans droit admin : refusé', async () => {
    const id = await payee();
    mockDecision.mockResolvedValue({ status: 'Not Started' });
    expect((await approve(id, {}, { 'x-test-user': 'u1', 'x-test-role': 'sitter' })).status).toBe(403);
    process.env.KYC_MANUAL_GUARD_2312 = 'off';
    expect((await approve(id)).status).toBe(200);
    expect((await lire(Sitter, id)).kycStatus).toBe('verified');
  });
});

describe('le dernier état dit par Didit est gardé sur le profil', () => {
  const webhook = async (statut, session = SESSION, id) => {
    const { diditWebhook } = require('../src/controllers/kycController');
    const payload = { webhook_type: 'status.updated', session_id: session, status: statut, vendor_data: `sitter_${id}` };
    const res = { code: 200, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
    await diditWebhook({ rawBody: JSON.stringify(payload), body: payload, headers: { 'x-signature': 's', 'x-timestamp': String(Math.floor(Date.now() / 1000)) } }, res);
    return res;
  };

  test('Not Started puis In Review : gardés, le compte reste en attente ; Approved : vérifié', async () => {
    const id = await payee();
    expect((await webhook('Not Started', SESSION, id)).code).toBe(200);
    let d = await lire(Sitter, id);
    expect(d.kycProviderStatus).toBe('Not Started');
    expect(d.kycProviderStatusAt).toBeTruthy();
    expect(d.kycStatus).toBe('pending_verification');
    await webhook('In Review', SESSION, id);
    d = await lire(Sitter, id);
    expect(d.kycProviderStatus).toBe('In Review');
    expect(d.kycStatus).toBe('pending_verification');
    await webhook('Approved', SESSION, id);
    d = await lire(Sitter, id);
    expect(d.kycProviderStatus).toBe('Approved');
    expect(d.kycStatus).toBe('verified');
  });

  test('une vieille session abandonnée ne recouvre pas l’état de la session en cours', async () => {
    const id = await payee({ kycProviderStatus: 'In Progress' });
    await webhook('Abandoned', '11111111-2222-3333-4444-555555555555', id);
    expect((await lire(Sitter, id)).kycProviderStatus).toBe('In Progress');
  });
});

describe('la liste « payé mais pas vérifié » de l’admin dit pourquoi', () => {
  test('blocage et état selon ce que Didit a dit ; une session ancienne est lue en direct, sans rien écrire', async () => {
    const a = await payee({ name: 'PasCommencee', kycProviderStatus: 'Not Started' });
    const b = await payee({ name: 'EnRevue', kycProviderStatus: 'In Review' });
    const c = await payee({ name: 'Quittee', kycProviderStatus: 'Abandoned' });
    const d = await payee({ name: 'Refusee', kycStatus: 'rejected', kycProviderStatus: 'Declined' });
    // 30/12/2026 (BOB) — cette scène datait le paiement du 23/12 (JOUR) alors que la liste lit l'horloge réelle : passé
    // 7 jours (le 30/12 à 14 h 15), « en cours » devenait « session ouverte sans résultat » et le test tombait, sans
    // qu'aucun code ait changé. Le paiement est donc daté d'il y a 45 minutes pour de vrai ; la règle des 7 jours a sa
    // propre assertion juste en dessous.
    const e = await payee({ name: 'EnCours', kycProviderStatus: 'In Progress', kycPaidAt: new Date(Date.now() - 45 * 60000) });
    const e7 = await payee({ name: 'EnCoursDepuis8Jours', kycProviderStatus: 'In Progress', kycPaidAt: new Date(Date.now() - 8 * 24 * 3600 * 1000) });
    const f = await payee({ name: 'Ancienne' }); // session d'avant : aucun état gardé
    mockDecision.mockResolvedValue({ status: 'Not Started' });
    const r = await request(app).get('/admin/kyc-people?status=paid_unverified').set(ADMIN);
    expect(r.status).toBe(200);
    const par = Object.fromEntries(r.body.people.map((p) => [p.name, p]));
    expect(par.PasCommencee).toMatchObject({ blocked: 'pas_commencee', providerState: 'not_started' });
    expect(par.EnRevue).toMatchObject({ blocked: 'en_revue', providerState: 'in_review' });
    expect(par.Quittee).toMatchObject({ blocked: 'abandonnee', providerState: 'abandoned' });
    expect(par.Refusee).toMatchObject({ blocked: 'refusee', providerState: 'declined' });
    expect(par.EnCours).toMatchObject({ blocked: 'en_cours', providerState: 'in_progress' });
    expect(par.EnCoursDepuis8Jours).toMatchObject({ blocked: 'session_ouverte_sans_resultat', providerState: 'in_progress' });
    expect(e7).toBeTruthy();
    expect(par.Ancienne).toMatchObject({ blocked: 'pas_commencee', providerState: 'not_started' });
    expect(mockDecision).toHaveBeenCalledTimes(1); // seulement la session sans état gardé
    expect((await lire(Sitter, f)).kycProviderStatus || '').toBe(''); // lecture seule
    expect([a, b, c, d, e].length).toBe(5);
  });
});

describe('GET /admin/kyc-people/state-2312/:id — où en est ce profil (lecture seule)', () => {
  const etat = (id, headers = ADMIN) => request(app).get(`/admin/kyc-people/state-2312/${id}`).set(headers);

  test('payée, rien envoyé : « not_started », lu en direct, l’approbation préviendrait ; rien n’est écrit, rien de personnel ne sort', async () => {
    const id = await payee();
    mockDecision.mockResolvedValue({ status: 'Not Started' });
    const avant = await lire(Sitter, id);
    const r = await etat(id);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ role: 'sitter', kycStatus: 'pending_verification', verified: false, validatedByHand: false, state: 'not_started', source: 'live', wouldWarn: true });
    expect(r.body.message).toMatch(/pas commencé/);
    expect(JSON.stringify(r.body)).not.toMatch(/example\.org|Identite|e67807c1/); // ni e-mail, ni nom, ni identifiant de session
    expect(await lire(Sitter, id)).toEqual(avant);
  });

  test('validée à la main alors que Didit avait refusé (20/12) : dit « validatedByHand » et « declined »', async () => {
    const id = await payee({ kycStatus: 'verified', identityVerification: { status: 'verified', reviewedAt: new Date() } });
    mockDecision.mockResolvedValue({ status: 'Declined' });
    const r = await etat(id);
    expect(r.body).toMatchObject({ verified: true, validatedByHand: true, state: 'declined', wouldWarn: false });
    expect(r.body.message).toMatch(/REFUSÉ/);
  });

  test('vérifiée par Didit : approuvée, pas « à la main » ; promeneur trouvé aussi', async () => {
    const w = await ins(Walker, { kycStatus: 'verified', kycPaidAt: minutesAvant(600), kycApplicantId: SESSION, identityVerification: { status: 'verified' } });
    mockDecision.mockResolvedValue({ status: 'Approved' });
    const r = await etat(w);
    expect(r.body).toMatchObject({ role: 'walker', verified: true, validatedByHand: false, state: 'approved', wouldWarn: false });
    expect(r.body.message).toMatch(/approuvé/);
  });

  test('identifiant invalide : 400 ; inconnu : 404 ; sans droit admin : 403', async () => {
    expect((await etat('pas-un-id')).status).toBe(400);
    expect((await etat('64b000000000000000000000')).status).toBe(404);
    expect((await etat('64b000000000000000000000', { 'x-test-user': 'u1', 'x-test-role': 'sitter' })).status).toBe(403);
  });
});

describe('rappel « finis ta vérification »', () => {
  const { runKycReminders } = require('../src/services/kycReminder2312');
  const run = (extra = {}) => runKycReminders({ now: JOUR, send: mockSend, readState: async (d) => ({ state: d.kycProviderStatus === 'In Review' ? 'in_review' : d.kycProviderStatus === 'Declined' ? 'declined' : d.kycProviderStatus === 'Approved' ? 'approved' : 'not_started' }), ...extra });

  test('payée il y a 45 min, rien envoyé : UN rappel, jamais un second', async () => {
    const id = await payee();
    const r = await run();
    expect(r).toMatchObject({ enabled: true, seen: 1, sent: 1 });
    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(mockSend.mock.calls[0][0]).toMatchObject({ userId: id, role: 'sitter', type: 'kyc_reminder_2312' });
    expect((await lire(Sitter, id)).kycReminderAt).toBeTruthy();
    const again = await run();
    expect(again.sent).toBe(0);
    expect(mockSend).toHaveBeenCalledTimes(1);
  });

  test('trop tôt (10 min), trop tard (4 jours), déjà vérifiée, pas payée : aucun rappel', async () => {
    await payee({ kycPaidAt: minutesAvant(10) });
    await payee({ kycPaidAt: minutesAvant(4 * 24 * 60) });
    await payee({ kycStatus: 'verified' });
    await payee({ kycStatus: 'pending_payment', kycPaidAt: null });
    expect((await run()).sent).toBe(0);
    expect(mockSend).not.toHaveBeenCalled();
  });

  test('en revue, refusée ou déjà approuvée chez Didit : pas de rappel, et le registre reste vide', async () => {
    const a = await payee({ kycProviderStatus: 'In Review' });
    await payee({ kycProviderStatus: 'Declined' });
    await payee({ kycProviderStatus: 'Approved' });
    const r = await run();
    expect(r.sent).toBe(0);
    expect(r.skipped.provider).toBe(3);
    expect((await lire(Sitter, a)).kycReminderAt || null).toBeNull();
  });

  test('compte de test et nuit (2 h à Paris) : pas de rappel ; le lendemain matin il part', async () => {
    await payee({ email: 'quelquun+testsitter@gmail.com' });
    expect((await run()).skipped.excluded).toBe(1);
    await Sitter.deleteMany({});
    const nuit = new Date('2026-12-24T01:00:00.000Z');
    const id = await payee({ kycPaidAt: minutesAvant(60, nuit) });
    const r = await run({ now: nuit });
    expect(r.sent).toBe(0);
    expect(r.skipped.night).toBe(1);
    expect((await lire(Sitter, id)).kycReminderAt || null).toBeNull();
    expect((await run({ now: new Date('2026-12-24T09:30:00.000Z') })).sent).toBe(1);
  });

  test('la page de vérification vient de bouger (5 min) : on ne dérange pas ; 20 min plus tard le rappel part', async () => {
    const id = await payee({ kycProviderStatus: 'In Progress', kycProviderStatusAt: minutesAvant(5) });
    const r = await run();
    expect(r.sent).toBe(0);
    expect(r.skipped.active).toBe(1);
    expect((await lire(Sitter, id)).kycReminderAt || null).toBeNull();
    expect((await run({ now: new Date(JOUR.getTime() + 20 * 60000) })).sent).toBe(1);
  });

  test('compte suspendu ou banni : jamais relancé', async () => {
    await payee({ status: 'suspended' });
    await payee({ status: 'banned' });
    const r = await run();
    expect(r).toMatchObject({ seen: 0, sent: 0 });
    expect(mockSend).not.toHaveBeenCalled();
  });

  test('même personne, profil gardien ET profil promeneur payés : UN seul rappel ; autre profil déjà vérifié : aucun', async () => {
    const mail = 'deuxprofils2312@example.org';
    const s = await payee({ email: mail });
    const w = await ins(Walker, { email: mail, kycStatus: 'pending_verification', kycPaidAt: minutesAvant(40), kycApplicantId: SESSION });
    const r = await run();
    expect(r.sent).toBe(1);
    expect(r.skipped.sibling).toBe(1);
    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(mockSend.mock.calls[0][0]).toMatchObject({ userId: s, role: 'sitter' });
    expect((await lire(Walker, w)).kycReminderAt || null).toBeNull();
    expect((await run()).sent).toBe(0); // et jamais au passage suivant
    expect(mockSend).toHaveBeenCalledTimes(1);

    await Promise.all([Sitter.deleteMany({}), Walker.deleteMany({})]); mockSend.mockClear();
    const mail2 = 'dejaverifie2312@example.org';
    await ins(Sitter, { email: mail2, kycStatus: 'verified', identityVerification: { status: 'verified' } });
    await ins(Walker, { email: mail2, kycStatus: 'pending_verification', kycPaidAt: minutesAvant(40), kycApplicantId: SESSION });
    const r2 = await run();
    expect(r2.sent).toBe(0);
    expect(r2.skipped.sibling).toBe(1);
    expect(mockSend).not.toHaveBeenCalled();
  });

  test('l’heure est celle de la PERSONNE : New York à 7 h du matin attend 9 h ; sans position, un compte en dollars aussi', async () => {
    const { zoneOf } = require('../src/services/kycReminder2312');
    const NY = { type: 'Point', coordinates: [-73.9857, 40.7484], city: 'New York' };
    expect(zoneOf({ location: NY, currency: 'USD' })).toBe('America/New_York');
    expect(zoneOf({ location: PARIS, currency: 'USD' })).toBe('Europe/Paris'); // la position passe avant la devise
    expect(zoneOf({ currency: 'USD' })).toBe('USD'); // lu « New York » par isNight
    expect(zoneOf({ location: { lat: 32.7767, lng: -96.797 }, currency: 'USD' })).toBe('America/Chicago'); // Dallas, ancien format { lat, lng }
    const midi = new Date('2026-12-23T12:00:00.000Z'); // 13 h à Paris, 7 h à New York
    const a = await payee({ location: NY, currency: 'USD', kycPaidAt: minutesAvant(60, midi) });
    const b = await payee({ location: null, currency: 'USD', kycPaidAt: minutesAvant(60, midi) });
    const r = await run({ now: midi });
    expect(r.sent).toBe(0);
    expect(r.skipped.night).toBe(2);
    const r2 = await run({ now: new Date('2026-12-23T15:00:00.000Z') }); // 10 h à New York
    expect(r2.sent).toBe(2);
    expect([a, b].length).toBe(2);
  });

  test('paiements d’avant la mise en ligne ignorés ; promeneur relancé aussi', async () => {
    process.env.KYC_REMINDER_SINCE = '2026-12-23T13:40:00.000Z'; // 20 minutes avant « maintenant »
    await payee({ kycPaidAt: minutesAvant(45) });
    expect((await run()).sent).toBe(0);
    process.env.KYC_REMINDER_SINCE = '2026-01-01T00:00:00.000Z';
    await Sitter.deleteMany({});
    const w = await ins(Walker, { kycStatus: 'pending_verification', kycPaidAt: minutesAvant(50), kycApplicantId: SESSION });
    const r = await run();
    expect(r.sent).toBe(1);
    expect(mockSend.mock.calls[0][0]).toMatchObject({ userId: w, role: 'walker' });
  });

  test('deux passages en même temps : un seul rappel ; interrupteur coupé : rien ; essai à blanc : rien n’est écrit', async () => {
    const id = await payee();
    const blanc = await run({ dryRun: true });
    expect(blanc.sent).toBe(0);
    expect(blanc.would).toHaveLength(1);
    expect((await lire(Sitter, id)).kycReminderAt || null).toBeNull();
    process.env.KYC_REMINDER_2312 = 'off';
    expect(await run()).toMatchObject({ enabled: false, sent: 0 });
    delete process.env.KYC_REMINDER_2312;
    const [x, y] = await Promise.all([run(), run()]);
    expect(x.sent + y.sent).toBe(1);
    expect(mockSend).toHaveBeenCalledTimes(1);
  });

  test('GET /admin/kyc-people/reminder-2312 : lecture seule, admin seulement', async () => {
    const id = await payee({ kycPaidAt: new Date(Date.now() - 45 * 60000) });
    mockDecision.mockResolvedValue({ status: 'Not Started' });
    const r = await request(app).get('/admin/kyc-people/reminder-2312').set(ADMIN);
    expect(r.status).toBe(200);
    expect(r.body.sent).toBe(0);
    expect((await lire(Sitter, id)).kycReminderAt || null).toBeNull();
    expect((await request(app).get('/admin/kyc-people/reminder-2312').set({ 'x-test-user': 'u1', 'x-test-role': 'sitter' })).status).toBe(403);
  });
});

describe('textes du rappel', () => {
  test('les 9 langues ont le titre, le texte, l’objet et l’e-mail avec son bouton', () => {
    for (const l of ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja']) {
      const k = require(`../src/locales/${l}/notifications.json`).kyc_reminder_2312;
      expect(k).toBeTruthy();
      for (const champ of ['title', 'body', 'emailSubject', 'emailBody']) expect(String(k[champ] || '').length).toBeGreaterThan(8);
      expect(k.body).toMatch(/2/);
      expect(k.emailBody).toMatch(/href="\{\{emailLink\}\}"/);
      expect(k.title.length).toBeLessThanOrEqual(60);
    }
  });
});
