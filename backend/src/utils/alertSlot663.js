'use strict';

/**
 * 663 (lot PUSH, 12/12/2026) — CRÉNEAU DANS LE PUSH « NOUVELLE DEMANDE ».
 *
 * Cahier de Daniel (§3) : « Promenade près de chez toi · Départ dans 30 min » ou
 * « Promenade près de chez toi · Demain à 10 h 30 » (même logique pour une garde).
 * Le texte est DÉDUIT DU CRÉNEAU ENREGISTRÉ, dans la langue du destinataire :
 *   · `startDate` est un INSTANT réel (l'app envoie `toUtc()`), lu dans le fuseau du lieu (`tz663`) ;
 *   · « dans N min » est calculé AU MOMENT DE L'ENVOI (`relative: true`) ; la cloche, relue plus tard,
 *     affiche l'heure absolue (« Aujourd'hui à 15 h 30 ») pour ne jamais dire un « dans 30 min » périmé ;
 *   · une demande « jour seul » (`dayOnly663 = '1'`) n'a pas d'heure : « Demain », « Samedi 19 décembre ».
 * Fonctions pures. Coupe-circuit (dans notifyNearbyProviders) : ALERT_TEXT_663=off → ancien gabarit.
 */

const LOCALES = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const INTL = { fr: 'fr-FR', en: 'en-US', es: 'es-ES', de: 'de-DE', it: 'it-IT', pt: 'pt-PT', ko: 'ko-KR', ja: 'ja-JP', pl: 'pl-PL' };
const DEFAULT_TZ = 'Europe/Paris';
const MIN = 60 * 1000;
/** « Départ dans N min » seulement sous 2 h ; au-delà, l'heure. */
const RELATIVE_MAX_MIN = 120;

const NEAR = {
  walker: { fr: 'Promenade près de chez toi', en: 'Dog walk near you', es: 'Paseo cerca de ti', de: 'Gassi-Runde in deiner Nähe', it: 'Passeggiata vicino a te', pt: 'Passeio perto de ti', ko: '내 근처 산책', ja: '近くでお散歩の募集', pl: 'Spacer w Twojej okolicy' },
  sitter: { fr: 'Garde près de chez toi', en: 'Pet sitting near you', es: 'Cuidado cerca de ti', de: 'Tierbetreuung in deiner Nähe', it: 'Pet sitting vicino a te', pt: 'Cuidado perto de ti', ko: '내 근처 펫시팅', ja: '近くでペットシッターの募集', pl: 'Opieka w Twojej okolicy' },
};
const IN_MIN = {
  walker: { fr: 'Départ dans {n} min', en: 'Starts in {n} min', es: 'Sale en {n} min', de: 'Start in {n} Min.', it: 'Partenza tra {n} min', pt: 'Partida dentro de {n} min', ko: '{n}분 후 출발', ja: '{n}分後に出発', pl: 'Start za {n} min' },
  sitter: { fr: 'Début dans {n} min', en: 'Starts in {n} min', es: 'Empieza en {n} min', de: 'Beginn in {n} Min.', it: 'Inizio tra {n} min', pt: 'Começa dentro de {n} min', ko: '{n}분 후 시작', ja: '{n}分後に開始', pl: 'Początek za {n} min' },
};
const NOW = {
  walker: { fr: 'Départ maintenant', en: 'Starts now', es: 'Sale ahora', de: 'Start jetzt', it: 'Partenza adesso', pt: 'Partida agora', ko: '지금 출발', ja: '今すぐ出発', pl: 'Start teraz' },
  sitter: { fr: 'Début maintenant', en: 'Starts now', es: 'Empieza ahora', de: 'Beginn jetzt', it: 'Inizio adesso', pt: 'Começa agora', ko: '지금 시작', ja: '今すぐ開始', pl: 'Początek teraz' },
};
const TODAY = { fr: 'Aujourd’hui', en: 'Today', es: 'Hoy', de: 'Heute', it: 'Oggi', pt: 'Hoje', ko: '오늘', ja: '今日', pl: 'Dziś' };
const TOMORROW = { fr: 'Demain', en: 'Tomorrow', es: 'Mañana', de: 'Morgen', it: 'Domani', pt: 'Amanhã', ko: '내일', ja: '明日', pl: 'Jutro' };
// « <jour> à <heure> » : ordre et mot de liaison par langue.
const AT = {
  fr: (d, h) => `${d} à ${h}`,
  en: (d, h) => `${d} at ${h}`,
  es: (d, h) => `${d} a las ${h}`,
  de: (d, h) => `${d} um ${h}`,
  it: (d, h) => `${d} alle ${h}`,
  pt: (d, h) => `${d} às ${h}`,
  ko: (d, h) => `${d} ${h}`,
  ja: (d, h) => `${d} ${h}`,
  pl: (d, h) => `${d} o ${h}`,
};

const normLocale = (l) => {
  const s = String(l || '').toLowerCase().slice(0, 2);
  return LOCALES.includes(s) ? s : 'fr';
};
const validTz = (tz) => {
  if (typeof tz !== 'string' || !tz.trim()) return '';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz.trim() }).format(new Date(0));
    return tz.trim();
  } catch (_) {
    return '';
  }
};
const toDate = (v) => {
  if (v == null || v === '') return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const HHMM = /^([01]?\d|2[0-3]):([0-5]\d)$/;

/** Jour local « YYYY-MM-DD » d'un instant dans un fuseau. */
const localDay = (instant, tz) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(instant);
  const g = (t) => (parts.find((p) => p.type === t) || {}).value;
  return `${g('year')}-${g('month')}-${g('day')}`;
};
/** Heure et minute locales d'un instant dans un fuseau. */
const localHm = (instant, tz) => {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(instant);
  const g = (t) => Number((parts.find((p) => p.type === t) || {}).value);
  return { h: g('hour') % 24, m: g('minute') };
};
const dayDiff = (a, b) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / (24 * 60 * MIN));

/** « 10 h 30 » (fr), « 10:30 AM » (en)… depuis une heure murale. */
const formatHm = ({ h, m }, lang) => {
  if (lang === 'fr') return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
  const wall = new Date(Date.UTC(2026, 0, 1, h, m));
  return new Intl.DateTimeFormat(INTL[lang], { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })
    .format(wall).replace(/[  ]/g, ' ');
};
/** « Samedi 19 décembre » depuis un jour « YYYY-MM-DD ». */
const formatLongDay = (day, lang) => {
  const s = new Intl.DateTimeFormat(INTL[lang], { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
    .format(new Date(`${day}T12:00:00Z`));
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/**
 * Moment du créneau, prêt à afficher. Ne lève jamais : '' quand rien n'est connu.
 * @param {object} d    données de l'alerte : startDate (ISO), startDay, timeFrom663, dayOnly663, tz663, serviceType
 * @param {string} locale
 * @param {{now?:Date, relative?:boolean, role?:'walker'|'sitter'}} opts
 * @returns {string}
 */
function slotWhen663(d, locale, opts = {}) {
  try {
    const lang = normLocale(locale);
    const role = opts.role === 'sitter' ? 'sitter' : 'walker';
    const tz = validTz(d && d.tz663) || DEFAULT_TZ;
    const now = toDate(opts.now) || new Date();
    const start = toDate(d && d.startDate);
    const dayOnly = String((d && d.dayOnly663) || '') === '1';
    const today = localDay(now, tz);
    // Jour et heure murale du créneau : le jour choisi + l'heure choisie s'ils sont là, sinon l'instant lu dans le fuseau.
    let day = DAY_RE.test(String((d && d.startDay) || '')) ? String(d.startDay) : '';
    if (!day && start) day = dayOnly ? start.toISOString().slice(0, 10) : localDay(start, tz);
    if (!day) return '';
    let hm = null;
    // 663 (BOB, contrôle de ZOE — D14) — une demande « jour seul » qui porte une heure (formulaire court du site :
    // jour + `timeFrom`) annonce AUSSI son heure ; avant, le push disait seulement « Aujourd'hui ».
    {
      const tf = String((d && d.timeFrom663) || '').trim();
      const m = tf.match(HHMM);
      if (m) hm = { h: Number(m[1]), m: Number(m[2]) };
      else if (!dayOnly && start) hm = localHm(start, tz);
    }
    // Instant réel du départ : celui envoyé (demande avec heure), ou jour + heure murale ramenés au fuseau du lieu.
    let startReal = dayOnly ? null : start;
    if (dayOnly && hm) {
      try {
        startReal = require('../services/applicationReminder615').wallToInstant(
          new Date(`${day}T${String(hm.h).padStart(2, '0')}:${String(hm.m).padStart(2, '0')}:00.000Z`), tz,
        ) || null;
      } catch (_) { startReal = null; }
    }
    // « Départ dans N min » : instant réel connu, à moins de 2 h, au moment de l'envoi.
    if (opts.relative === true && hm && startReal) {
      const mins = (startReal.getTime() - now.getTime()) / MIN;
      if (mins <= 2) return NOW[role][lang];
      if (mins <= RELATIVE_MAX_MIN) {
        const n = mins < 10 ? Math.round(mins) : Math.round(mins / 5) * 5;
        return IN_MIN[role][lang].replace('{n}', String(n));
      }
    }
    const diff = dayDiff(day, today);
    const dayLabel = diff === 0 ? TODAY[lang] : (diff === 1 ? TOMORROW[lang] : formatLongDay(day, lang));
    return hm ? AT[lang](dayLabel, formatHm(hm, lang)) : dayLabel;
  } catch (_) {
    return '';
  }
}

/** Titre complet : « Promenade près de chez toi · Départ dans 30 min » (sans créneau : la première partie seule). */
function slotTitle663(d, locale, opts = {}) {
  const lang = normLocale(locale);
  const role = opts.role === 'sitter' ? 'sitter' : 'walker';
  const when = slotWhen663(d, lang, { ...opts, role });
  return when ? `${NEAR[role][lang]} · ${when}` : NEAR[role][lang];
}

/**
 * 663 (FINITIONS, vu par BOB sur iPhone) — la bannière iOS coupe un titre long : « Promenade près de chez toi ·… »,
 * on ne lisait plus « Départ dans 30 min ». Le titre reste COURT (`NEAR`) et le créneau ouvre le CORPS :
 * « Départ dans 30 min · Camille cherche un promeneur · … ». Retourne « <créneau> · » ou '' (rien de connu).
 */
function slotLead663(d, locale, opts = {}) {
  const role = opts.role === 'sitter' ? 'sitter' : 'walker';
  const when = slotWhen663(d, normLocale(locale), { ...opts, role });
  return when ? `${when} · ` : '';
}

/** Titre court seul : « Promenade près de chez toi » / « Garde près de chez toi ». */
function nearTitle663(locale, role) {
  return NEAR[role === 'sitter' ? 'sitter' : 'walker'][normLocale(locale)];
}

/**
 * Le créneau est-il encore « vivant » (envoi permis) ? Règle pure.
 * Expiré = début passé de plus de [graceMin] minutes (demande avec heure), ou fin passée ;
 * demande « jour seul » : expirée quand son dernier jour local est fini.
 * Sans aucune date (« à convenir ») : toujours vivant.
 */
function slotExpired663({ startDate, endDate, dayOnly, endDay, startDay } = {}, now = new Date(), { graceMin = 15, tz = DEFAULT_TZ } = {}) {
  const n = (toDate(now) || new Date()).getTime();
  const zone = validTz(tz) || DEFAULT_TZ;
  if (dayOnly === true) {
    const last = (DAY_RE.test(String(endDay || '')) && endDay) || (DAY_RE.test(String(startDay || '')) && startDay)
      || (toDate(endDate) && toDate(endDate).toISOString().slice(0, 10))
      || (toDate(startDate) && toDate(startDate).toISOString().slice(0, 10)) || '';
    if (!last) return false;
    return localDay(new Date(n), zone) > last;
  }
  const s = toDate(startDate);
  const e = toDate(endDate);
  if (e && e.getTime() <= n && (!s || e.getTime() > s.getTime())) return true;
  if (s && s.getTime() < n - graceMin * MIN) return true;
  return false;
}

module.exports = { slotWhen663, slotTitle663, slotLead663, nearTitle663, slotExpired663, NEAR, DEFAULT_TZ, validTz, localDay };
