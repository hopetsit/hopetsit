// 30/11/2026 (build 650) — JOUR DU CALENDRIER d'une garde ou d'une promenade, fonctions pures partagées.
// Le « jour » qui circulait de la candidature à la réservation était le jour UTC de l'instant : une garde prise
// à 19 h à Dallas le 15 (= 01:00 UTC le 16) s'affichait au LENDEMAIN. L'app 650 envoie le jour LOCAL choisi
// (« YYYY-MM-DD ») : `startDay` / `endDay` sur la demande, `serviceDay` / `endDay` sur la candidature et la
// réservation. Les INSTANTS (startDate / endDate) ne changent pas : rappels et « demandes passées » les lisent.
//
// RÉTROCOMPATIBLE : champ absent ou invalide → '' (inconnu) ; un client qui n'envoie rien voit tout comme avant.

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

/** « 2026-12-15 » → la même chaîne si c'est un vrai jour du calendrier, sinon '' (« 2026-13-40 », « 15/12/2026 »…). */
function cleanDay(v) {
  if (typeof v !== 'string') return '';
  const s = v.trim();
  if (!DAY_RE.test(s)) return '';
  const d = new Date(`${s}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) return '';
  return s;
}

/** Date (ou chaîne ISO) → Date valide, sinon null. */
function toDate(v) {
  if (v == null || v === '') return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Jour UTC « YYYY-MM-DD » d'une date, '' si illisible. */
function utcDay(v) {
  const d = toDate(v);
  return d ? d.toISOString().slice(0, 10) : '';
}

/** Vrai si `day` est à 1 jour au plus du jour UTC de `date` (tous les fuseaux habités sont à ±14 h de l'UTC). */
function nearDate(day, date) {
  const s = cleanDay(day);
  const ref = utcDay(date);
  if (!s || !ref) return false;
  return Math.abs(Date.parse(`${s}T00:00:00.000Z`) - Date.parse(`${ref}T00:00:00.000Z`)) <= DAY_MS;
}

/** Jour reçu, gardé s'il est valide ET proche de sa date, sinon ''. */
function dayFor(day, date) {
  return nearDate(day, date) ? cleanDay(day) : '';
}

/** Minuit UTC d'un jour (« serviceDate » lu par les apps ≤ 649 et le site), null si le jour est inconnu. */
function midnightOf(day) {
  const s = cleanDay(day);
  return s ? new Date(`${s}T00:00:00.000Z`) : null;
}

/** true / false / null (ni l'un ni l'autre). */
function boolOrNull(v) {
  if (v === true || v === 'true' || v === 1 || v === '1') return true;
  if (v === false || v === 'false' || v === 0 || v === '0') return false;
  return null;
}

/**
 * Jours d'une DEMANDE : ceux qu'elle porte, sinon (demande « jour seul ») le jour UTC de ses dates, sinon ''.
 * @returns {{ startDay: string, endDay: string, dayOnly: boolean|null }}
 */
function postDays(post) {
  const p = post || {};
  const dayOnly = typeof p.dayOnly === 'boolean' ? p.dayOnly : null;
  let startDay = dayFor(p.startDay, p.startDate);
  let endDay = dayFor(p.endDay, p.endDate);
  if (dayOnly === true) {
    if (!startDay) startDay = utcDay(p.startDate);
    if (!endDay) endDay = utcDay(p.endDate);
  }
  return { startDay, endDay, dayOnly };
}

/**
 * Jours d'une CANDIDATURE (ou d'une réservation créée par le propriétaire) : corps valide de l'app d'abord, puis les
 * jours de la demande, sinon ''. `dayOnly` : celui de la demande en priorité, sinon celui du corps.
 * @param body  { serviceDay, endDay, dayOnly } reçus (facultatifs)
 * @param dates { startDate, serviceDate, endDate } instants de référence pour la validation
 * @param post  demande liée (facultative)
 */
function resolveServiceDays(body, dates, post) {
  const b = body || {};
  const d = dates || {};
  const ref = toDate(d.startDate) || toDate(d.serviceDate);
  const fromPost = post ? postDays(post) : { startDay: '', endDay: '', dayOnly: null };
  const serviceDay = dayFor(b.serviceDay, ref) || fromPost.startDay;
  const endDay = dayFor(b.endDay, d.endDate) || fromPost.endDay;
  const dayOnly = fromPost.dayOnly !== null ? fromPost.dayOnly : boolOrNull(b.dayOnly);
  return { serviceDay, endDay, dayOnly };
}

/**
 * Recopie les dates d'une demande sur une candidature (repricing, filet avant réservation) : instants comme avant,
 * plus les jours ; `serviceDate` = minuit UTC du jour quand il est connu, sinon post.startDate (comportement d'avant).
 */
function copyPostDatesTo(app, post) {
  if (!app || !post) return app;
  const days = postDays(post);
  app.serviceDate = midnightOf(days.startDay) || post.startDate || app.serviceDate;
  app.startDate = post.startDate || app.startDate;
  app.endDate = post.endDate || app.endDate;
  app.serviceDay = days.startDay;
  app.endDay = days.endDay;
  app.dayOnly = days.dayOnly;
  return app;
}

/**
 * Dates à ÉCRIRE pour une demande : minuit UTC de startDay / endDay quand ils sont connus (à formater en UTC, comme
 * les textes existants), sinon post.startDate / post.endDate tels quels (comportement d'avant).
 */
function postDisplayDates(post) {
  const p = post || {};
  const d = postDays(p);
  return {
    start: midnightOf(d.startDay) || p.startDate || null,
    end: midnightOf(d.endDay) || p.endDate || null,
  };
}

module.exports = {
  DAY_RE, cleanDay, toDate, utcDay, nearDate, dayFor, midnightOf, boolOrNull,
  postDays, postDisplayDates, resolveServiceDays, copyPostDatesTo,
};
