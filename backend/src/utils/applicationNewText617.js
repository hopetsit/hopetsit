/**
 * 617 (ADA, 16/10/2026) — §D.3 : texte de la notification « candidature reçue »
 * envoyée au PROPRIÉTAIRE : « <Prénom du candidat> a répondu » / « <total>
 * candidat(s) sur ta demande · choisis et paie en 2 minutes ».
 *
 * Le type reste `application_new` (l'app et le site ouvrent déjà Choisir → Payer
 * avec `data.applicationId` / `postId`) ; seul le GABARIT change :
 * `application_new_617`, choisi par `templateType` à l'envoi et par le marqueur
 * `data.appNew617` quand la cloche re-rend le texte (renderNotificationContent).
 * Les anciennes notifications (sans marqueur) gardent l'ancien gabarit : rien ne
 * casse. Le rappel 615 (`application_reminder_615`) n'est pas concerné.
 */
const { deriveNameParts } = require('../utils/personName');

const TEMPLATE = 'application_new_617';
// 2511b (BOB) — candidature reçue en « tarif à venir » (gardien sans tarif à la journée) : le propriétaire ne peut pas
// encore choisir. Gabarit dédié (« Son tarif arrive : tu pourras choisir dès qu'il sera ajouté. »), marqueur
// `data.rateStale2511` pour que la cloche re-rende le même texte.
const TEMPLATE_STALE = 'application_new_stale_2511';

const firstNameOf = (doc) => {
  const { firstName } = deriveNameParts(doc || {});
  return firstName || String((doc && doc.name) || '').trim().split(/\s+/)[0] || '';
};

/**
 * Données à ajouter au `data` de la notification `application_new`.
 * @param {{provider:Object, pendingCount:number}} p provider = doc Sitter/Walker ; pendingCount = candidatures en attente sur la demande
 */
const applicationNewData617 = ({ provider, pendingCount }) => ({
  candidateName: firstNameOf(provider) || 'HoPetSit',
  candidates: String(Math.max(1, Math.floor(Number(pendingCount) || 1))),
  appNew617: '1',
});

// ── 620 (ZOE, 24/10/2026) — prix dans la notification « candidature reçue » ──────────
// Données BRUTES ajoutées à `data` (jamais de texte traduit en base) :
//   priceAmount, priceUnit (day | night | visit | walk | hour | …), priceCurrency,
//   priceIndicative ('1' = demande « dates à prévoir » : tarif unitaire seul).
// `enrichPrice620(data, locale)` produit `priceText` au rendu (envoi ET cloche) :
//   « · 12 €/visite » (indicatif) ou « · 72 € au total » (demande datée) ; '' si absent.
const UNIT_WORDS = {
  fr: { day: 'jour', night: 'nuit', visit: 'visite', walk: 'balade', hour: 'heure', week: 'semaine', month: 'mois', total: 'au total' },
  en: { day: 'day', night: 'night', visit: 'visit', walk: 'walk', hour: 'hour', week: 'week', month: 'month', total: 'in total' },
  es: { day: 'día', night: 'noche', visit: 'visita', walk: 'paseo', hour: 'hora', week: 'semana', month: 'mes', total: 'en total' },
  de: { day: 'Tag', night: 'Nacht', visit: 'Besuch', walk: 'Spaziergang', hour: 'Stunde', week: 'Woche', month: 'Monat', total: 'insgesamt' },
  it: { day: 'giorno', night: 'notte', visit: 'visita', walk: 'passeggiata', hour: 'ora', week: 'settimana', month: 'mese', total: 'in totale' },
  pt: { day: 'dia', night: 'noite', visit: 'visita', walk: 'passeio', hour: 'hora', week: 'semana', month: 'mês', total: 'no total' },
  ko: { day: '일', night: '박', visit: '회', walk: '회', hour: '시간', week: '주', month: '개월', total: '총액' },
  ja: { day: '日', night: '泊', visit: '回', walk: '回', hour: '時間', week: '週', month: 'か月', total: '合計' },
  pl: { day: 'dzień', night: 'noc', visit: 'wizyta', walk: 'spacer', hour: 'godzina', week: 'tydzień', month: 'miesiąc', total: 'łącznie' },
};
const CURRENCY_SYMBOL = { EUR: '€', USD: '$', GBP: '£', CHF: 'CHF', KRW: '₩', JPY: '¥', PLN: 'zł' };

// 2610 (ZOE, test de FLO) — montant au format de la LANGUE du lecteur : « 14,40 € » en
// français, « €14.40 » en anglais ; sans centimes quand le montant est rond (« 18 € »).
// Espaces insécables d'Intl remplacées par des espaces simples (textes de push et d'e-mail).
const fmtAmount = (n, currency, locale = 'fr') => {
  const v = Number(n);
  if (!Number.isFinite(v)) return '';
  const cur = String(currency || 'EUR').toUpperCase();
  const lang = String(locale || 'fr').slice(0, 2) || 'fr';
  const digits = Number.isInteger(Math.round(v * 100) / 100) ? 0 : 2;
  try {
    return new Intl.NumberFormat(lang, {
      style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: digits, maximumFractionDigits: digits,
    }).format(v).replace(/[\u00A0\u202F]/g, ' ');
  } catch (_) {
    const txt = digits ? v.toFixed(2) : String(Math.round(v));
    const sym = CURRENCY_SYMBOL[cur] || cur;
    return sym === '$' || sym === '£' || sym === '₩' || sym === '¥' ? `${sym}${txt}` : `${txt} ${sym}`;
  }
};

/**
 * 2610 (ZOE, test de FLO) — tarif unitaire FRAIS COMPRIS, celui que le propriétaire paiera
 * (« 24 €/jour » pour un gardien à 20 €/jour avec 20 % de frais ; 15 % pour un Top).
 */
const ownerUnitRate = (pricing) => {
  const p = pricing || {};
  const rate = Number(p.appliedRate);
  if (!(rate > 0)) return 0;
  const c = Number(p.commissionRate);
  // 667 — même formule que le prix payé (won et yen à l'unité).
  const cur = String(p.currency || 'EUR').toUpperCase();
  const base = require('./currency').roundMajor(rate, cur);
  return require('./currency').roundMajor(base + require('./pricing').commissionOf(base, Number.isFinite(c) && c >= 0 && c < 1 ? c : 0.2, cur), cur);
};

const priceData620 = (pricing) => {
  const p = pricing || {};
  if (p.indicative === true) {
    return Number(p.appliedRate) > 0
      ? { priceAmount: String(ownerUnitRate(p)), priceUnit: String(p.unit || ''), priceCurrency: String(p.currency || 'EUR'), priceIndicative: '1' }
      : {};
  }
  return Number(p.totalPrice) > 0
    ? { priceAmount: String(p.totalPrice), priceUnit: 'total', priceCurrency: String(p.currency || 'EUR'), priceIndicative: '0' }
    : {};
};

// 663 (consolidation, cahier de Daniel §3) — titre du push « Nouveau candidat pour ta promenade » / « … pour ta
// garde », selon le rôle du candidat (promeneur = promenade, gardien = garde). Le prénom et le nombre restent dans le
// corps. Coupe-circuit : CAND_TITLE_663=off → ancien titre « <Prénom> a répondu ».
const NEW_CANDIDATE_663 = {
  walker: { fr: 'Nouveau candidat pour ta promenade', en: 'New applicant for your dog walk', es: 'Nuevo candidato para tu paseo', de: 'Neue Bewerbung für deine Gassi-Runde', it: 'Nuovo candidato per la tua passeggiata', pt: 'Novo candidato para o teu passeio', ko: '산책에 새 지원자가 있어요', ja: 'お散歩に新しい応募があります', pl: 'Nowy kandydat na Twój spacer' },
  sitter: { fr: 'Nouveau candidat pour ta garde', en: 'New applicant for your pet sitting', es: 'Nuevo candidato para tu cuidado', de: 'Neue Bewerbung für deine Tierbetreuung', it: 'Nuovo candidato per il tuo pet sitting', pt: 'Novo candidato para o teu cuidado', ko: '펫시팅에 새 지원자가 있어요', ja: 'ペットシッターに新しい応募があります', pl: 'Nowy kandydat na Twoją opiekę' },
};
const REPLIED_663 = { fr: 'a répondu', en: 'replied', es: 'ha respondido', de: 'hat geantwortet', it: 'ha risposto', pt: 'respondeu', ko: '님이 답했어요', ja: 'さんが応募しました', pl: 'odpowiedział(a)' };
const candidateTitle663 = (d, locale) => {
  const lang = Object.prototype.hasOwnProperty.call(REPLIED_663, String(locale || '').slice(0, 2)) ? String(locale).slice(0, 2) : 'fr';
  if (String(process.env.CAND_TITLE_663 || '').trim().toLowerCase() === 'off') {
    const name = String(d.candidateName || 'HoPetSit');
    return lang === 'ko' || lang === 'ja' ? `${name}${REPLIED_663[lang]}` : `${name} ${REPLIED_663[lang]}`;
  }
  const role = String(d.providerRole || '').toLowerCase() === 'walker' ? 'walker' : 'sitter';
  if (shortTitle663On()) return NEW_CANDIDATE_SHORT_663[lang];
  return NEW_CANDIDATE_663[role][lang];
};

// 663 (FINITIONS, vu par BOB sur iPhone) — la bannière iOS coupe les titres de plus de ~32 caractères
// (« Nouveau candidat pour ta promenade » = 34, « Neue Bewerbung für deine Tierbetreuung » = 38). Titre COURT
// « Nouveau candidat » et « Pour ta promenade · » en tête du corps. Coupe-circuit : PUSH_SHORT_TITLE_663=off.
const shortTitle663On = () => String(process.env.PUSH_SHORT_TITLE_663 || '').trim().toLowerCase() !== 'off';
const NEW_CANDIDATE_SHORT_663 = { fr: 'Nouveau candidat', en: 'New applicant', es: 'Nuevo candidato', de: 'Neue Bewerbung', it: 'Nuovo candidato', pt: 'Novo candidato', ko: '새 지원자가 있어요', ja: '新しい応募があります', pl: 'Nowy kandydat' };
const FOR_YOUR_663 = {
  walker: { fr: 'Pour ta promenade', en: 'For your dog walk', es: 'Para tu paseo', de: 'Für deine Gassi-Runde', it: 'Per la tua passeggiata', pt: 'Para o teu passeio', ko: '산책 요청', ja: 'お散歩の募集', pl: 'Na Twój spacer' },
  sitter: { fr: 'Pour ta garde', en: 'For your pet sitting', es: 'Para tu cuidado', de: 'Für deine Tierbetreuung', it: 'Per il tuo pet sitting', pt: 'Para o teu cuidado', ko: '펫시팅 요청', ja: 'ペットシッターの募集', pl: 'Na Twoją opiekę' },
};
/** « Pour ta promenade · » (corps), '' quand le titre long est rétabli (coupe-circuit) ou l'ancien titre (CAND_TITLE_663=off). */
const candidateLead663 = (d, locale) => {
  if (!shortTitle663On() || String(process.env.CAND_TITLE_663 || '').trim().toLowerCase() === 'off') return '';
  const lang = Object.prototype.hasOwnProperty.call(REPLIED_663, String(locale || '').slice(0, 2)) ? String(locale).slice(0, 2) : 'fr';
  const role = String(d.providerRole || '').toLowerCase() === 'walker' ? 'walker' : 'sitter';
  return `${FOR_YOUR_663[role][lang]} · `;
};

const enrichPrice620 = (data, locale) => {
  const d = data && typeof data === 'object' ? { ...data } : {};
  if (!d.candidateTitle663) d.candidateTitle663 = candidateTitle663(d, locale);
  if (d.candidateLead663 == null) d.candidateLead663 = candidateLead663(d, locale);
  if (d.priceText !== undefined) return d;
  const amount = fmtAmount(d.priceAmount, d.priceCurrency, locale);
  if (!amount) { d.priceText = ''; return d; }
  const words = UNIT_WORDS[String(locale || '').slice(0, 2)] || UNIT_WORDS.en;
  const unit = String(d.priceUnit || '');
  // 1011 (BOB, constat ZOE) — à partir du 2ᵉ candidat, le prix affiché est celui du DERNIER candidat :
  // on écrit son prénom devant (« · Myriam : 24 € au total »), sinon on le lisait comme un total de tous.
  const who = Number(d.candidates) > 1 && d.candidateName && d.candidateName !== 'HoPetSit' ? `${d.candidateName} : ` : '';
  if (d.priceIndicative === '1') d.priceText = words[unit] ? ` · ${who}${amount}/${words[unit]}` : ` · ${who}${amount}`;
  else d.priceText = ` · ${who}${amount} ${words.total}`;
  return d;
};

module.exports = { candidateTitle663, candidateLead663, NEW_CANDIDATE_663, NEW_CANDIDATE_SHORT_663, FOR_YOUR_663, TEMPLATE, TEMPLATE_STALE, applicationNewData617, firstNameOf, priceData620, enrichPrice620, fmtAmount, ownerUnitRate, UNIT_WORDS };
