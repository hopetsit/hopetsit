// 23/12/2026 (BOB, chantier identité) — RENDU du rappel « finis ta vérification » par le VRAI service de notifications
// (rien n'est envoyé : on prépare seulement le message). Vérifie, dans plusieurs langues, que le titre, le texte et
// l'e-mail sont complets (aucun champ « {{…}} » resté vide), que le bouton de l'e-mail mène à l'écran d'identité de
// l'app quand le téléphone de la personne sait l'ouvrir (règle 603 : sinon son Profil, comme l'e-mail « Paiement
// confirmé »), et que la notification est rangée avec les paiements.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');

// Aucun envoi : la messagerie des téléphones et l'e-mail sont neutralisés (le rendu, lui, est le vrai).
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn(async () => ({ responses: [], successCount: 0, failureCount: 0 })) }) }));
jest.mock('../src/services/emailService', () => ({ ...jest.requireActual('../src/services/emailService'), sendEmail: jest.fn(async () => ({ ok: true })) }));

jest.setTimeout(30000); // Mac chargé (plusieurs sessions) : pas de faux échec à 5 s
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let Sitter; let Walker; let sender; let n = 0;
const ins = async (M, d) => String((await M.collection.insertOne({
  status: 'active', name: 'Camille Durand', email: `rendu2312_${++n}@example.org`, verified: true, currency: 'EUR',
  kycStatus: 'pending_verification', kycPaidAt: new Date(), identityVerification: { status: 'none' }, ...d,
})).insertedId);

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  sender = require('../src/services/notificationSender');
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

describe('invitation kyc_confirm_2312 (« confirme ton badge ») — rendu par le vrai service', () => {
  test.each([
    ['fr', /accordé ce badge à la main/, /ton badge reste affiché/, /Confirmer mon badge/],
    ['en', /granted your badge by hand/, /your badge stays on/, /Confirm my badge/],
    ['es', /te dio la insignia a mano/, /sigue visible/, /Confirmar mi insignia/],
    ['ja', /手動で付与/, /そのまま表示/, /バッジを確認する/],
  ])('%s : complet, bouton vers l’écran d’identité, rangée avec « identité vérifiée »', async (lang, debut, fin, bouton) => {
    const id = await ins(Sitter, { appLocale: lang, kycStatus: 'verified', identityVerification: { status: 'verified', reviewedAt: new Date() }, kycConfirmAskedAt: new Date(),
      fcmTokens: ['jeton-test'], fcmDevices: [{ token: 'jeton-test', platform: 'android', appBuild: 675 }] });
    const p = await sender.prepareNotification({ userId: id, role: 'sitter', type: 'kyc_confirm_2312', rawData: { kycStatus: 'pending_verification', confirm2312: true } });
    expect(p).toBeTruthy();
    expect(p.locale).toBe(lang);
    expect(p.body).toMatch(debut);
    expect(p.body).toMatch(fin);
    for (const s of [p.title, p.body, p.emailSubject, p.emailBody, p.emailText]) expect(String(s)).not.toMatch(/\{\{|\}\}|undefined|\[object/);
    expect(p.emailBody).toMatch(bouton);
    expect(p.emailBody).toMatch(/href="https:\/\/www\.hopetsit\.com\/[^"]*identity/);
    expect(p.category).toBe(sender.categoryForType('kyc_verified'));
    expect(p.categoryEnabled).toBe(true);
  });
});

describe('rappel kyc_reminder_2312 — rendu par le vrai service', () => {
  test.each([
    ['fr', /déjà payé/, /Rien à repayer/],
    ['en', /already paid/, /Nothing more to pay/],
    ['es', /Ya has pagado/, /Nada más que pagar/],
    ['de', /Schon bezahlt/, /Nichts weiter zu zahlen/],
    ['it', /già pagato/, /Nient'altro da pagare/],
    ['pt', /Já pagaste/, /Nada mais a pagar/],
    ['pl', /Opłata już jest/, /Nic więcej nie płacisz/],
    ['ko', /결제는 이미/, /추가 결제는 없어요/],
    ['ja', /お支払いは済んでいます/, /追加のお支払いはありません/],
  ])('%s : titre, texte et e-mail complets, bouton vers l’écran d’identité', async (lang, debut, fin) => {
    // Une personne avec l'app à jour (iPhone, build 675) : son e-mail peut viser l'écran précis.
    const id = await ins(Sitter, { appLocale: lang, fcmTokens: ['jeton-test'], fcmDevices: [{ token: 'jeton-test', platform: 'ios', appBuild: 675 }] });
    const p = await sender.prepareNotification({ userId: id, role: 'sitter', type: 'kyc_reminder_2312', rawData: { kycStatus: 'pending_verification' } });
    expect(p).toBeTruthy();
    expect(p.locale).toBe(lang);
    expect(p.title.length).toBeGreaterThan(5);
    expect(p.body).toMatch(debut);
    expect(p.body).toMatch(fin);
    for (const s of [p.title, p.body, p.emailSubject, p.emailBody, p.emailText]) expect(String(s)).not.toMatch(/\{\{|\}\}|undefined|\[object/);
    expect(p.emailSubject).toMatch(/HoPetSit/);
    expect(p.emailBody).toMatch(/href="https:\/\/www\.hopetsit\.com\/[^"]*identity/); // le bouton ouvre l'écran d'identité de l'app
    expect(p.category).toBe('payments');
    expect(p.categoryEnabled).toBe(true);
  });

  test('promeneur sans appareil connu : même message ; liens identiques à ceux de « Paiement confirmé » (bouton → Profil)', async () => {
    const id = await ins(Walker, { appLocale: 'fr' });
    const p = await sender.prepareNotification({ userId: id, role: 'walker', type: 'kyc_reminder_2312', rawData: {} });
    const q = await sender.prepareNotification({ userId: id, role: 'walker', type: 'kyc_payment_succeeded', rawData: {} });
    expect(p.title).toBe('Ta vérification d\'identité t\'attend');
    expect(p.appRoute).toBe(q.appRoute);
    expect(p.emailRoute).toBe(q.emailRoute);
    expect(p.emailBody).toMatch(/href="https:\/\/www\.hopetsit\.com\/profile"/);
    expect(sender.categoryForType('kyc_reminder_2312')).toBe(sender.categoryForType('kyc_payment_succeeded'));
  });
});
