// 23/12/2026 (BOB, accord écrit de Daniel : « Oui, prépare-la ») — CONFIRMATION D'UN BADGE « IDENTITÉ VÉRIFIÉE » DONNÉ À LA MAIN.
// Relevé du 23/12 : 19 vrais comptes portent un badge posé dans l'admin sans aucun contrôle. On leur demande la vraie
// vérification, offerte, SANS build et SANS retirer le badge :
//   1. une personne non invitée : rien ne change (écran « Vérifié », lancement refusé) ;
//   2. une personne invitée : l'écran d'identité de l'app 675 propose « Lancer la vérification » (GET /kyc/status répond
//      « pending_verification »), POST /kyc/start ouvre une session offerte, le badge public (kycStatus) ne bouge pas ;
//   3. « Approved » chez Didit (webhook ou relecture) = badge confirmé, sur les deux profils de la personne ;
//   4. un refus ne retire rien ; l'écran propose de relancer ;
//   5. l'administration liste qui inviter et pourquoi ; l'envoi est un essai à blanc par défaut, une fois par personne.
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
const mockCreate = jest.fn();
jest.mock('../src/services/diditService', () => {
  const real = jest.requireActual('../src/services/diditService');
  return { ...real, isConfigured: () => true, getSessionDecision: (...a) => mockDecision(...a), createSession: (...a) => mockCreate(...a), verifyWebhookSignature: () => true };
});

jest.setTimeout(30000); // Mac chargé (plusieurs sessions) : pas de faux échec à 5 s
const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let Sitter; let Walker; let confirm; let n = 0; let s = 0;
const ADMIN = { 'x-test-user': 'admin1', 'x-test-role': 'admin' };
const PARIS = { type: 'Point', coordinates: [2.3522, 48.8566], city: 'Paris' };
const HIER = new Date(Date.now() - 86400000);
const session = () => `c0ffee00-0000-4000-8000-${String(++s).padStart(12, '0')}`;
const ins = async (M, d) => String((await M.collection.insertOne({
  status: 'active', name: 'Badge', email: `confirm2312_${++n}@example.org`, verified: true, currency: 'EUR', location: PARIS,
  kycStatus: 'none', identityVerification: { status: 'none' }, ...d,
})).insertedId);
/** Le cas du relevé : badge posé à la main dans l'admin, ni pièce déposée ni session Didit. */
const aLaMain = (M = Sitter, extra = {}) => ins(M, {
  kycStatus: 'verified', kycVerifiedAt: new Date('2026-11-24T10:00:00Z'), identityVerification: { status: 'verified', reviewedAt: new Date('2026-11-24T10:00:00Z') }, ...extra,
});
const invitee = (M = Sitter, extra = {}) => aLaMain(M, { kycConfirmAskedAt: HIER, ...extra });
const as = (id, role = 'sitter') => ({ 'x-test-user': id, 'x-test-role': role });
const statut = (id, role) => request(app).get('/kyc/status').set(as(id, role));
const lancer = (id, role) => request(app).post('/kyc/start').set(as(id, role)).send({});
const lire = async (M, id) => M.findById(id).lean();
const webhook = async (role, id, sessionId, status) => {
  const { diditWebhook } = require('../src/controllers/kycController');
  const payload = { webhook_type: 'status.updated', session_id: sessionId, status, vendor_data: `${role}_${id}` };
  const res = { code: 200, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await diditWebhook({ rawBody: JSON.stringify(payload), body: payload, headers: { 'x-signature': 'x', 'x-timestamp': String(Math.floor(Date.now() / 1000)) } }, res);
  return res;
};
const typesEnvoyes = () => mockSend.mock.calls.map((c) => c[0].type);

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  confirm = require('../src/utils/kycConfirm2312');
  app = express(); app.use(express.json());
  app.use('/kyc', require('../src/routes/kycRoutes'));
  app.use('/admin/kyc-people', require('../src/routes/adminKycRoutes607'));
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => {
  delete process.env.KYC_CONFIRM_2312;
  mockSend.mockClear(); mockDecision.mockReset(); mockCreate.mockReset();
  mockCreate.mockImplementation(async () => { const id = session(); return { session_id: id, url: `https://verif.exemple.test/session/${id}`, status: 'Not Started' }; });
  await Promise.all([Sitter.deleteMany({}), Walker.deleteMany({})]);
});

describe('personne NON invitée : rien ne change', () => {
  test('badge à la main, pas d’invitation : l’écran dit « vérifié », le lancement est refusé comme avant', async () => {
    const id = await aLaMain();
    const r = await statut(id);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ kycStatus: 'verified', isVerified: true });
    expect(r.body.confirm2312).toBeUndefined();
    const l = await lancer(id);
    expect(l.status).toBe(400);
    expect(l.body.error).toMatch(/Already verified/);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test('compte ordinaire payé, en attente : parcours habituel (session créée, aucune trace de confirmation)', async () => {
    const id = await ins(Sitter, { kycStatus: 'pending_verification', kycPaidAt: new Date(), kycPaymentIntentId: 'int_test', kycPaidAmount: 3, kycPaidCurrency: 'EUR' });
    expect((await statut(id)).body.kycStatus).toBe('pending_verification');
    const l = await lancer(id);
    expect(l.status).toBe(200);
    expect(l.body.oneTimeLink).toMatch(/^https:\/\/verif\.exemple\.test/);
    const d = await lire(Sitter, id);
    await webhook('sitter', id, d.kycApplicantId, 'Approved');
    const apres = await lire(Sitter, id);
    expect(apres.kycStatus).toBe('verified');
    expect(apres.kycConfirmedAt || null).toBeNull();
    expect(typesEnvoyes()).toEqual(['kyc_verified']);
  });
});

describe('personne invitée à confirmer son badge', () => {
  test('l’écran d’identité propose de lancer la vérification ; le badge public ne bouge pas', async () => {
    const id = await invitee();
    const avant = await lire(Sitter, id);
    const r = await statut(id);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ kycStatus: 'pending_verification', isVerified: false, free: true, price: 0, kycRejectionReason: null, confirm2312: true });
    expect(await lire(Sitter, id)).toEqual(avant); // rien n'est écrit par la simple ouverture de l'écran
    expect(mockDecision).not.toHaveBeenCalled(); // pas de session : rien à relire chez Didit
  });

  test('« Lancer la vérification » ouvre une session offerte, sans paiement ; le compte reste « verified »', async () => {
    const id = await invitee();
    const l = await lancer(id);
    expect(l.status).toBe(200);
    expect(l.body.oneTimeLink).toMatch(/^https:\/\/verif\.exemple\.test\/session\//);
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockCreate.mock.calls[0][0]).toMatchObject({ userId: id, role: 'sitter' });
    const d = await lire(Sitter, id);
    expect(d.kycStatus).toBe('verified');
    expect(d.identityVerification.status).toBe('verified');
    expect(d.kycApplicantId).toBe(l.body.inquiryId);
    expect(d.kycProviderStatus).toBe('Not Started');
    expect(d.kycPaymentIntentId || null).toBeNull();
    expect(d.kycConfirmedAt || null).toBeNull();
  });

  test('Didit approuve (webhook) : badge CONFIRMÉ sur les deux profils de la personne, un seul merci, écran « vérifié »', async () => {
    const mail = 'deuxprofils_confirm@example.org';
    const id = await invitee(Sitter, { email: mail });
    const w = await invitee(Walker, { email: mail });
    const l = await lancer(id);
    const r = await webhook('sitter', id, l.body.inquiryId, 'Approved');
    expect(r.code).toBe(200);
    const d = await lire(Sitter, id);
    expect(d.kycConfirmedAt).toBeTruthy();
    expect(d.kycProviderStatus).toBe('Approved');
    expect(d.kycStatus).toBe('verified');
    expect((await lire(Walker, w)).kycConfirmedAt).toBeTruthy();
    expect(typesEnvoyes()).toEqual(['kyc_verified']);
    await webhook('sitter', id, l.body.inquiryId, 'Approved'); // Didit renvoie parfois deux fois le même état
    expect(typesEnvoyes()).toEqual(['kyc_verified']);
    const ecran = await statut(id);
    expect(ecran.body).toMatchObject({ kycStatus: 'verified', isVerified: true });
    expect(ecran.body.confirm2312).toBeUndefined();
    expect((await statut(w, 'walker')).body.kycStatus).toBe('verified'); // l'autre profil ne redemande rien
    expect((await lancer(id)).status).toBe(400); // confirmé : plus de session à ouvrir
  });

  test('Didit approuve mais le webhook n’arrive pas : la relecture au retour dans l’app confirme', async () => {
    const id = await invitee();
    const l = await lancer(id);
    mockDecision.mockResolvedValue({ session_id: l.body.inquiryId, status: 'Approved' });
    const ecran = await statut(id);
    expect(ecran.body).toMatchObject({ kycStatus: 'verified', isVerified: true });
    const d = await lire(Sitter, id);
    expect(d.kycConfirmedAt).toBeTruthy();
    expect(d.kycProviderStatus).toBe('Approved');
    expect(typesEnvoyes()).toEqual(['kyc_verified']);
  });

  test('Didit refuse : RIEN n’est retiré ; l’écran propose de relancer, et une nouvelle session s’ouvre', async () => {
    const id = await invitee();
    const l = await lancer(id);
    await webhook('sitter', id, l.body.inquiryId, 'Declined');
    let d = await lire(Sitter, id);
    expect(d.kycStatus).toBe('verified'); // le badge reste
    expect(d.identityVerification.status).toBe('verified');
    expect(d.kycConfirmedAt || null).toBeNull();
    expect(d.kycProviderStatus).toBe('Declined');
    expect(mockSend).not.toHaveBeenCalled(); // ni « refusé », ni « vérifié »
    mockDecision.mockResolvedValue({ session_id: l.body.inquiryId, status: 'Declined' });
    const ecran = await statut(id);
    expect(ecran.body).toMatchObject({ kycStatus: 'rejected', kycRejectionReason: null, isVerified: false, confirm2312: true });
    const l2 = await lancer(id);
    expect(l2.status).toBe(200);
    expect(l2.body.inquiryId).not.toBe(l.body.inquiryId); // session refusée = jamais réutilisée
    d = await lire(Sitter, id);
    expect(d.kycApplicantId).toBe(l2.body.inquiryId);
    expect(d.kycStatus).toBe('verified');
  });

  test('« Approved » d’une AUTRE session que la sienne, ou « In Review » / « Expired » : pas confirmé, rien ne change', async () => {
    const id = await invitee();
    const l = await lancer(id);
    await webhook('sitter', id, '11111111-2222-4333-8444-555555555555', 'Approved');
    await webhook('sitter', id, l.body.inquiryId, 'In Review');
    await webhook('sitter', id, l.body.inquiryId, 'Expired');
    const d = await lire(Sitter, id);
    expect(d.kycConfirmedAt || null).toBeNull();
    expect(d.kycStatus).toBe('verified');
    expect(mockSend).not.toHaveBeenCalled();
    const fin = await statut(id);
    expect({ code: fin.status, corps: fin.body }).toMatchObject({ code: 200, corps: { kycStatus: 'pending_verification' } });
  });

  test('session commencée puis reprise : la session en cours est rouverte, pas une nouvelle', async () => {
    const id = await invitee();
    const l = await lancer(id);
    mockDecision.mockResolvedValue({ session_id: l.body.inquiryId, status: 'In Progress', url: `https://verif.exemple.test/session/${l.body.inquiryId}` });
    const l2 = await lancer(id);
    expect(l2.status).toBe(200);
    expect(l2.body.inquiryId).toBe(l.body.inquiryId);
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  test('depuis le profil promeneur de la même personne : même parcours, les deux profils confirmés', async () => {
    const mail = 'promeneur_confirm@example.org';
    const sId = await invitee(Sitter, { email: mail });
    const w = await invitee(Walker, { email: mail });
    expect((await statut(w, 'walker')).body.kycStatus).toBe('pending_verification');
    const l = await lancer(w, 'walker');
    expect(mockCreate.mock.calls[0][0]).toMatchObject({ userId: w, role: 'walker' });
    await webhook('walker', w, l.body.inquiryId, 'Approved');
    expect((await lire(Walker, w)).kycConfirmedAt).toBeTruthy();
    expect((await lire(Sitter, sId)).kycConfirmedAt).toBeTruthy();
    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(mockSend.mock.calls[0][0]).toMatchObject({ userId: w, role: 'walker', type: 'kyc_verified' });
  });

  test('interrupteur KYC_CONFIRM_2312=off : comme avant (écran « vérifié », lancement refusé)', async () => {
    const id = await invitee();
    process.env.KYC_CONFIRM_2312 = 'off';
    expect((await statut(id)).body).toMatchObject({ kycStatus: 'verified', isVerified: true });
    expect((await lancer(id)).status).toBe(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test('invitée puis badge retiré par l’admin entre-temps : on n’est plus dans la confirmation, parcours habituel', async () => {
    const id = await invitee(Sitter, { kycStatus: 'rejected', identityVerification: { status: 'rejected', reviewedAt: new Date() } });
    const r = await statut(id);
    expect(r.body.kycStatus).toBe('rejected');
    expect(r.body.confirm2312).toBeUndefined();
  });
});

describe('administration : qui inviter, et l’envoi', () => {
  const liste = (headers = ADMIN) => request(app).get('/admin/kyc-people/confirm-2312').set(headers);
  // 23/12 (ZOE) — la route n'envoie rien la nuit : sans heure fixée, ces tests étaient rouges chaque soir. On juge « la nuit » à 13 h
  // de Paris, le temps de l'appel seulement ; la vraie règle est gardée par le test « pas la nuit chez la personne ».
  const envoyer = async (body, headers = ADMIN) => {
    const rappel = require('../src/services/paymentReminder2910');
    const vraie = rappel.isNight;
    const jour = jest.spyOn(rappel, 'isNight').mockImplementation((zone) => vraie(zone, new Date('2026-12-28T12:00:00.000Z')));
    try { return await request(app).post('/admin/kyc-people/confirm-2312/send').set(headers).send(body); } finally { jour.mockRestore(); }
  };
  let ids;
  const monde = async () => {
    const S1 = session(); const S2 = session();
    mockDecision.mockImplementation(async (sid) => ({ session_id: sid, status: sid === S1 ? 'Approved' : 'Declined' }));
    ids = {
      rien: await aLaMain(Sitter, { name: 'Rien', appLocale: 'fr', fcmTokens: ['jeton'] }),
      deuxS: await aLaMain(Sitter, { name: 'Deux', email: 'deux_profils_admin@example.org' }),
      deuxW: await aLaMain(Walker, { name: 'Deux', email: 'deux_profils_admin@example.org' }),
      approuvee: await aLaMain(Sitter, { name: 'Approuvee', kycApplicantId: S1, kycPaidAt: new Date() }),
      refusee: await aLaMain(Sitter, { name: 'Refusee', kycApplicantId: S2, kycPaidAt: new Date() }),
      test: await aLaMain(Sitter, { name: 'Test', email: 'quelquun+testsitter@gmail.com' }),
      piece: await aLaMain(Sitter, { name: 'Piece', identityVerification: { status: 'verified', reviewedAt: new Date(), documentUrl: 'chiffre:abc' } }),
      suspendue: await aLaMain(Sitter, { name: 'Suspendue', status: 'suspended' }),
      didit: await ins(Sitter, { name: 'ParDidit', kycStatus: 'verified', kycApplicantId: session(), identityVerification: { status: 'verified' } }), // pas de revue admin
    };
    return ids;
  };

  test('liste : une ligne par personne, ce qui couvre le badge, à inviter ou non et pourquoi ; ni nom ni e-mail', async () => {
    await monde();
    const r = await liste();
    expect(r.status).toBe(200);
    const par = Object.fromEntries(r.body.people.map((p) => [p.profileIds.join('+'), p]));
    expect(r.body.people).toHaveLength(7); // « ParDidit » n'a pas de revue par un administrateur : absent
    expect(par[ids.rien]).toMatchObject({ eligible: true, reason: 'a_inviter', covered: 'rien', role: 'sitter', hasDevice: true, locale: 'fr' });
    expect(par[`${ids.deuxS}+${ids.deuxW}`]).toMatchObject({ eligible: true, roles: ['sitter', 'walker'], id: ids.deuxS });
    expect(par[ids.approuvee]).toMatchObject({ eligible: false, reason: 'deja_couvert_par_didit', covered: 'didit_approuve' });
    expect(par[ids.refusee]).toMatchObject({ eligible: true, covered: 'didit_declined', paid: true });
    expect(par[ids.test]).toMatchObject({ eligible: false, reason: 'compte_de_test', isTest: true });
    expect(par[ids.piece]).toMatchObject({ eligible: false, reason: 'piece_deposee', covered: 'piece_deposee' });
    expect(par[ids.suspendue]).toMatchObject({ eligible: false, reason: 'compte_suspendu' });
    expect(r.body.summary).toMatchObject({ people: 7, toInvite: 3, invited: 0, confirmed: 0, coveredByDidit: 1, test: 1 });
    expect(JSON.stringify(r.body)).not.toMatch(/example\.org|gmail\.com|"Rien"|"Deux"|chiffre:abc|_target|_profiles/);
    expect((await liste({ 'x-test-user': 'u1', 'x-test-role': 'sitter' })).status).toBe(403);
  });

  test('envoi : ESSAI À BLANC par défaut (rien d’écrit, rien d’envoyé)', async () => {
    await monde();
    for (const corps of [undefined, {}, { dryRun: true }, { dryRun: 'false' }, { dryRun: 0 }]) {
      // eslint-disable-next-line no-await-in-loop
      const r = await envoyer(corps);
      expect(r.status).toBe(200);
      expect(r.body).toMatchObject({ dryRun: true, invited: 0, would: 3 });
    }
    expect(mockSend).not.toHaveBeenCalled();
    expect(await Sitter.countDocuments({ kycConfirmAskedAt: { $ne: null } })).toBe(0);
    expect(await Walker.countDocuments({ kycConfirmAskedAt: { $ne: null } })).toBe(0);
  });

  test('envoi réel : une invitation par PERSONNE, les deux profils marqués, jamais une seconde fois ; badges intacts', async () => {
    await monde();
    const r = await envoyer({ dryRun: false });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ dryRun: false, invited: 3, would: 0 });
    expect(mockSend).toHaveBeenCalledTimes(3);
    expect(typesEnvoyes()).toEqual(['kyc_confirm_2312', 'kyc_confirm_2312', 'kyc_confirm_2312']);
    expect(mockSend.mock.calls.map((c) => c[0].userId).sort()).toEqual([ids.rien, ids.deuxS, ids.refusee].sort()); // jamais le promeneur en double
    expect((await lire(Sitter, ids.deuxS)).kycConfirmAskedAt).toBeTruthy();
    expect((await lire(Walker, ids.deuxW)).kycConfirmAskedAt).toBeTruthy();
    for (const k of ['approuvee', 'test', 'piece', 'suspendue', 'didit']) expect((await lire(Sitter, ids[k])).kycConfirmAskedAt || null).toBeNull();
    expect(await Sitter.countDocuments({ kycStatus: 'verified' })).toBe(8); // aucun badge retiré
    const encore = await envoyer({ dryRun: false });
    expect(encore.body.invited).toBe(0);
    expect(mockSend).toHaveBeenCalledTimes(3);
    const apres = await liste();
    expect(apres.body.summary).toMatchObject({ toInvite: 0, invited: 3, confirmed: 0 });
    // … et la personne invitée voit maintenant « Lancer la vérification »
    expect((await statut(ids.rien)).body.kycStatus).toBe('pending_verification');
    expect((await statut(ids.deuxW, 'walker')).body.kycStatus).toBe('pending_verification');
  });

  test('envoi ciblé par identifiant ; identifiant invalide refusé ; sans droit admin refusé', async () => {
    await monde();
    const r = await envoyer({ dryRun: false, ids: [ids.deuxW] }); // on peut viser n'importe lequel de ses profils
    expect(r.body.invited).toBe(1);
    expect(mockSend.mock.calls[0][0]).toMatchObject({ userId: ids.deuxS, role: 'sitter', type: 'kyc_confirm_2312' });
    expect((await lire(Sitter, ids.rien)).kycConfirmAskedAt || null).toBeNull();
    expect((await envoyer({ dryRun: false, ids: ['pas-un-id'] })).status).toBe(400);
    expect((await envoyer({ dryRun: false }, { 'x-test-user': 'u1', 'x-test-role': 'sitter' })).status).toBe(403);
    expect(mockSend).toHaveBeenCalledTimes(1);
  });

  test('pas la nuit chez la personne : New York à 7 h attend, Paris à 13 h reçoit ; plus tard dans la journée New York reçoit', async () => {
    const NY = { type: 'Point', coordinates: [-73.9857, 40.7484], city: 'New York' };
    const ny = await aLaMain(Sitter, { location: NY, currency: 'USD' });
    const paris = await aLaMain(Sitter, {});
    const midi = new Date('2026-12-28T12:00:00.000Z'); // 13 h à Paris, 7 h à New York
    const r = await confirm.invite({ dryRun: false, now: midi, send: mockSend });
    expect(r.invited).toBe(1);
    expect(r.skipped.night).toBe(1);
    expect(mockSend.mock.calls[0][0].userId).toBe(paris);
    expect((await lire(Sitter, ny)).kycConfirmAskedAt || null).toBeNull();
    const r2 = await confirm.invite({ dryRun: false, now: new Date('2026-12-28T16:00:00.000Z'), send: mockSend }); // 11 h à New York
    expect(r2.invited).toBe(1);
    expect(mockSend.mock.calls[1][0].userId).toBe(ny);
  });

  test('la liste « payé / vérifié » de l’admin montre l’invitation et la confirmation ; un badge confirmé passe en méthode « didit »', async () => {
    const id = await invitee();
    const liste607 = async () => (await request(app).get('/admin/kyc-people?status=verified').set(ADMIN)).body.people.find((p) => p.id === id);
    let row = await liste607();
    expect(row).toMatchObject({ verified: true, method: 'admin_manual', confirmedAt: null });
    expect(row.confirmAskedAt).toBeTruthy();
    const l = await lancer(id);
    await webhook('sitter', id, l.body.inquiryId, 'Approved');
    row = await liste607();
    expect(row.method).toBe('didit');
    expect(row.confirmedAt).toBeTruthy();
  });

  test('vieux compte incohérent (fiche « vérifié » mais compte pas « verified ») : ni invité, ni changé', async () => {
    const id = await ins(Sitter, { kycStatus: 'none', identityVerification: { status: 'verified', reviewedAt: new Date('2026-10-02T10:00:00Z') } });
    const r = await liste();
    expect(r.body.people.find((p) => p.id === id)).toMatchObject({ eligible: false, reason: 'etat_a_regarder' });
    expect((await envoyer({ dryRun: false })).body.invited).toBe(0);
    // même si une date d'invitation s'y trouvait, son écran resterait celui d'aujourd'hui
    await Sitter.updateOne({ _id: id }, { $set: { kycConfirmAskedAt: new Date() } });
    expect((await statut(id)).body.confirm2312).toBeUndefined();
  });

  test('compte de TEST : jamais par l’envoi général ; invité seulement s’il est nommé avec includeTest (essai en vrai)', async () => {
    await monde();
    expect((await envoyer({ dryRun: false, includeTest: true })).body.people.find((p) => p.id === ids.test).result).toBe('non_concernee');
    expect((await envoyer({ dryRun: false, ids: [ids.test] })).body.invited).toBe(0); // nommé mais sans includeTest
    mockSend.mockClear();
    const r = await envoyer({ dryRun: false, ids: [ids.test], includeTest: true });
    expect(r.body.invited).toBe(1);
    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(mockSend.mock.calls[0][0]).toMatchObject({ userId: ids.test, type: 'kyc_confirm_2312' });
    expect((await statut(ids.test)).body.kycStatus).toBe('pending_verification');
  });

  test('annuler une invitation : l’écran redevient « vérifié » sur les deux profils ; une confirmation faite n’est jamais effacée', async () => {
    await monde();
    await envoyer({ dryRun: false });
    const annuler = (body, headers = ADMIN) => request(app).post('/admin/kyc-people/confirm-2312/cancel').set(headers).send(body);
    expect((await annuler({})).status).toBe(400);
    expect((await annuler({ ids: [ids.deuxS] }, { 'x-test-user': 'u1', 'x-test-role': 'sitter' })).status).toBe(403);
    const r = await annuler({ ids: [ids.deuxW] });
    expect(r.body).toMatchObject({ cancelled: 1, profiles: 2, kept_confirmed: 0 });
    expect((await lire(Sitter, ids.deuxS)).kycConfirmAskedAt || null).toBeNull();
    expect((await lire(Walker, ids.deuxW)).kycConfirmAskedAt || null).toBeNull();
    expect((await statut(ids.deuxS)).body).toMatchObject({ kycStatus: 'verified', isVerified: true });
    expect((await lire(Sitter, ids.deuxS)).kycStatus).toBe('verified'); // badge intact
    expect((await lire(Sitter, ids.rien)).kycConfirmAskedAt).toBeTruthy(); // les autres invitations restent
    // une personne qui a confirmé garde sa confirmation
    const l = await lancer(ids.rien);
    await webhook('sitter', ids.rien, l.body.inquiryId, 'Approved');
    const r2 = await annuler({ ids: [ids.rien] });
    expect(r2.body).toMatchObject({ cancelled: 0, kept_confirmed: 1 });
    expect((await lire(Sitter, ids.rien)).kycConfirmedAt).toBeTruthy();
  });

  test('interrupteur coupé : l’envoi ne fait rien', async () => {
    await monde();
    process.env.KYC_CONFIRM_2312 = 'off';
    const r = await envoyer({ dryRun: false });
    expect(r.body).toMatchObject({ enabled: false, invited: 0 });
    expect(mockSend).not.toHaveBeenCalled();
  });
});

describe('textes de l’invitation', () => {
  test('les 9 langues ont le titre, le texte, l’objet et l’e-mail avec son bouton ; la notification existe pour le merci', () => {
    for (const l of ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja']) {
      const cat = require(`../src/locales/${l}/notifications.json`);
      const k = cat.kyc_confirm_2312;
      expect(k).toBeTruthy();
      for (const champ of ['title', 'body', 'emailSubject', 'emailBody']) expect(String(k[champ] || '').length).toBeGreaterThan(8);
      expect(k.title.length).toBeLessThanOrEqual(60);
      expect(k.body.length).toBeLessThanOrEqual(140);
      expect(k.body).toMatch(/2/);
      expect(k.emailBody).toMatch(/href="\{\{emailLink\}\}"/);
      expect(cat.kyc_verified).toBeTruthy();
    }
    expect(confirm.NOTIF_TYPE).toBe('kyc_confirm_2312');
  });
});
