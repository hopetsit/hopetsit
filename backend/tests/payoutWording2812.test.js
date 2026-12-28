// 28/12/2026 (BOB, ordre de Daniel « fais le mieux ») — l'e-mail « versement / retrait » ne dit plus « reçu ».
// Le 26/12, le premier gardien payé (160 €) a reçu « Withdrawal received — has been credited to your bank account »
// alors que le virement venait seulement de PARTIR (ACH, 0 à 2 jours ouvrés) : 2 h 30 après, « I can't access my
// payout. Should I contact airwallax? ». Le serveur envoie ce message quand la banque émettrice a expédié le
// virement : il dit maintenant « envoyé à ta banque, arrive en général sous 1 à 3 jours ouvrés ».
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
// Aucun envoi : la messagerie des téléphones et l'e-mail sont neutralisés (le rendu, lui, est le vrai).
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn(async () => ({ responses: [], successCount: 0, failureCount: 0 })) }) }));
jest.mock('../src/services/emailService', () => ({ ...jest.requireActual('../src/services/emailService'), sendEmail: jest.fn(async () => ({ ok: true })) }));
jest.setTimeout(30000);
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja'];
const TYPES = ['withdrawal_completed', 'payout_completed'];
const load = (l) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'locales', l, 'notifications.json'), 'utf8'));
// Les mots qui affirmaient que l'argent était déjà sur le compte.
const FAUX = {
  fr: /reçu|crédité|est arrivé|déposés|sont sur ton compte/i, en: /received|credited|landed|are now on your/i, es: /recibido|acreditado|ha llegado|depositado|están en tu cuenta/i,
  de: /erhalten|gutgeschrieben|eingegangen|eingezahlt|sind auf deinem/i, it: /ricevuto|accreditato|è arrivato|depositati|sono sul tuo/i, pt: /recebido|creditado|chegou|depositados|estão na tua/i,
  pl: /Otrzyman|przelana na|wylądowała|są teraz na/i, ko: /입금됐|입금되었|입금 완료|출금 완료/, ja: /入金されました|着金しました。$|完了/,
};
const DELAI = { fr: '1 à 3 jours ouvrés', en: '1 to 3 business days', es: '1 a 3 días hábiles', de: '1 bis 3 Werktagen', it: '1-3 giorni lavorativi', pt: '1 a 3 dias úteis', pl: '1–3 dni roboczych', ko: '1~3일', ja: '1〜3営業日' };

describe.each(LANGS)('%s', (lang) => {
  const d = load(lang);
  test.each(TYPES)('%s : dit « envoyé », donne le délai, ne dit plus que l\'argent est arrivé', (type) => {
    const x = d[type];
    expect(Object.keys(x).sort()).toEqual(expect.arrayContaining(['body', 'emailBody', 'emailSubject', 'title']));
    for (const k of ['title', 'body', 'emailSubject', 'emailBody']) expect(x[k]).not.toMatch(FAUX[lang]);
    expect(x.body).toContain(DELAI[lang]);
    expect(x.emailBody).toContain(DELAI[lang]);
    // Les montants et le bouton sont toujours là, une seule fois, et rien n'est resté entre accolades.
    for (const k of ['body', 'emailSubject', 'emailBody']) { expect(x[k]).toContain('{{amount}}'); expect(x[k]).toContain('{{currency}}'); }
    expect((x.emailBody.match(/\{\{emailLink\}\}/g) || []).length).toBeGreaterThanOrEqual(1);
    expect(x.emailBody.startsWith('<p>')).toBe(true);
    expect((x.emailBody.match(/<a href="\{\{emailLink\}\}"/g) || []).length).toBe(1);
    const sans = `${x.title} ${x.body} ${x.emailSubject} ${x.emailBody}`.replace(/\{\{(amount|currency|emailLink)\}\}/g, '');
    expect(sans).not.toMatch(/\{\{|\}\}/);
  });
  test('les autres messages d\'argent ne sont pas touchés (lancé, échoué)', () => {
    for (const type of ['withdrawal_initiated', 'withdrawal_failed', 'payout_initiated', 'payout_failed']) {
      expect(d[type]).toBeTruthy();
      expect(d[type].title.length).toBeGreaterThan(2);
    }
  });
});

describe('rendu par le VRAI service de notifications (rien n\'est envoyé)', () => {
  let mongo; let sender; let n = 0;
  const ins = async (role, lang) => { n += 1; return String((await mongoose.connection.db.collection(role === 'walker' ? 'walkers' : 'sitters').insertOne({ status: 'active', name: 'Alex Test', email: `versement2812_${n}@example.org`, verified: true, currency: 'EUR', appLocale: lang })).insertedId); };
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    sender = require('../src/services/notificationSender');
  }, 120000);
  afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

  test.each([
    ['fr', 'sitter', 'withdrawal_completed', /Retrait envoyé — 160 EUR/, /a été envoyé à ta banque/, /sous 1 à 3 jours ouvrés/],
    ['en', 'sitter', 'withdrawal_completed', /Withdrawal sent — 160 EUR/, /has been sent to your bank/, /within 1 to 3 business days/],
    ['fr', 'walker', 'payout_completed', /Versement envoyé — 160 EUR/, /a été envoyé à ta banque/, /sous 1 à 3 jours ouvrés/],
    ['en', 'walker', 'payout_completed', /Payout sent — 160 EUR/, /has been sent to your bank/, /within 1 to 3 business days/],
    ['es', 'sitter', 'withdrawal_completed', /Retiro enviado — 160 EUR/, /se ha enviado a tu banco/, /1 a 3 días hábiles/],
    ['ja', 'sitter', 'withdrawal_completed', /出金を送金しました — 160 EUR/, /銀行へ送金しました/, /1〜3営業日/],
  ])('%s, %s, %s : objet, texte et délai, montant posé, bouton présent, rien entre accolades', async (lang, role, type, objet, texte, delai) => {
    const id = await ins(role, lang);
    const p = await sender.prepareNotification({ userId: id, role, type, rawData: { amount: '160', currency: 'EUR' } });
    expect(p).toBeTruthy();
    expect(p.locale).toBe(lang);
    expect(p.emailSubject).toMatch(objet);
    expect(p.emailBody).toMatch(texte);
    expect(p.emailBody).toMatch(delai);
    expect(p.body).toMatch(delai);
    expect(p.body).toContain('160 EUR');
    for (const s of [p.title, p.body, p.emailSubject, p.emailBody]) expect(String(s)).not.toMatch(/\{\{|\}\}|undefined|\[object/);
    expect(p.emailBody).toMatch(/<a href="https:\/\/www\.hopetsit\.com\//);
    for (const s of [p.title, p.body, p.emailSubject, p.emailBody]) expect(String(s)).not.toMatch(FAUX[lang]);
  });
});
