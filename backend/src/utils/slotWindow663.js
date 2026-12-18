'use strict';

/**
 * 663 (FLO, lot PRIX — essais de Daniel des 08/12 et 12/12/2026) — CRÉNEAU RÉEL D'UNE DEMANDE.
 *
 * CAUSE RACINE de « Proposer un autre prix » refusé (409 OFFER_REQUEST_CLOSED, raison « past ») :
 *   · l'app envoie le départ d'une demande AVEC heure comme un INSTANT réel (`startDate.toUtc()`, `dayOnly: false`) ;
 *     preuve en production : demande publiée le 12/12 à 14:53:03 UTC (15 h 53 à Pego), début enregistré 14:52:00Z ;
 *   · `sitterFree1011.postBlocker` relisait cet instant comme une heure « murale » (`wallToInstant`) et lui retirait
 *     le décalage du fuseau : 14:52Z devenait « 14 h 52 à Madrid » = 13:52Z. Le serveur croyait donc que la promenade
 *     commençait UNE heure plus tôt qu'en vrai (deux en été ; six heures plus TARD à Dallas). Toute promenade prévue
 *     dans l'heure était « passée », donc non négociable. Essai du 08/12 : promenade à 20 h, refus à 19 h 41.
 *
 * LES DEUX FORMES DE DATE (vérifiées dans le code des clients, 12/12) :
 *   A. INSTANT RÉEL — `dayOnly === false`, ou `dayOnly` inconnu et heure ≠ minuit UTC :
 *        app (formulaire avec heure : `toUtc()`), site « /posts/create » pour une promenade
 *        (`new Date('AAAA-MM-JJTHH:MM:00').toISOString()`, heure locale du navigateur).
 *      → lu TEL QUEL, jamais décalé.
 *   B. JOUR SEUL (heure murale) — `dayOnly === true`, ou `dayOnly` inconnu et minuit UTC pile :
 *        parcours court de l'app, site « /posts/create » pour une garde (`new Date('AAAA-MM-JJ')` = minuit UTC),
 *        formulaire de la pub et du site d'accueil (`adLeads2210.postInputFor` : minuit UTC, `dayOnly: true`).
 *      → le jour vient de `startDay` (sinon le jour UTC), l'heure éventuelle de `timeFrom` (« HH:MM », heure du
 *        lieu) ; c'est CE couple jour + heure murale qu'on ramène à l'instant réel dans le fuseau du lieu.
 *
 * RÈGLE DE BON SENS (BOB, 12/12) : une demande reste négociable tant que son créneau n'est pas TERMINÉ.
 *   · promenade d'un jour avec une heure : fin = début réel + durée (`walkDurationMinutes`, 60 min par défaut) ;
 *   · promenade sans heure, ou sur plusieurs jours : fin du dernier jour (23 h 59, heure du lieu) ;
 *   · garde, visite, garderie : fin du dernier jour (23 h 59, heure du lieu).
 *
 * Fonctions pures (aucune lecture en base, aucune variable d'environnement). Testé : tests/priceOffer663.test.js.
 */

const DEFAULT_WALK_MIN = 60;
const MIN = 60 * 1000;
const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const HHMM = /^(\d{1,2}):(\d{2})$/;

const r615 = () => require('../services/applicationReminder615');
const engine = () => require('./pricingEngine620');

const toDate = (v) => {
  if (v == null || v === '') return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};
const midnightUtc = (d) => d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0;

/** La date porte une VRAIE heure (instant réel) : `dayOnly` faux, ou inconnu et pas minuit UTC pile. */
function hasRealHour(post, date) {
  const p = post || {};
  if (p.dayOnly === false) return true;
  if (p.dayOnly === true) return false;
  return !midnightUtc(date);
}

const cleanDay = (v) => {
  const s = typeof v === 'string' ? v.trim() : '';
  const m = DAY_RE.exec(s);
  if (!m) return '';
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === s ? s : '';
};
const utcDay = (d) => d.toISOString().slice(0, 10);
/** Jour local « AAAA-MM-JJ » d'un instant dans un fuseau ('' si le fuseau est illisible). */
const localDay = (instant, tz) => {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(instant);
    const g = (t) => (parts.find((x) => x.type === t) || {}).value;
    return cleanDay(`${g('year')}-${g('month')}-${g('day')}`);
  } catch (_) {
    return '';
  }
};
/** À un jour près du jour UTC de la date (tous les fuseaux habités sont à ±14 h de l'UTC). */
const nearDay = (day, date) => !!day && Math.abs(Date.parse(`${day}T00:00:00.000Z`) - Date.parse(`${utcDay(date)}T00:00:00.000Z`)) <= 24 * 60 * MIN;

/** Instant réel de « jour à HH:MM:SS, heure du lieu ». */
const wallAt = (day, h, m, s, tz) => {
  const x = DAY_RE.exec(day);
  if (!x) return null;
  return r615().wallToInstant(new Date(Date.UTC(Number(x[1]), Number(x[2]) - 1, Number(x[3]), h, m, s, 0)), tz);
};

/** Jour (local au lieu) d'une des deux dates de la demande : le jour dit par le client s'il est cohérent, sinon déduit. */
function dayOf(post, date, saidDay, tz) {
  const said = cleanDay(saidDay);
  if (said && nearDay(said, date)) return said;
  if (hasRealHour(post, date)) return localDay(date, tz) || utcDay(date);
  return utcDay(date);
}

/** Heure de début donnée à part (« HH:MM », heure du lieu) pour une demande « jour seul », en minutes ; null sinon. */
function timeFromMinutes(post) {
  const m = HHMM.exec(String((post && post.timeFrom) || '').trim());
  if (!m || Number(m[1]) >= 24 || Number(m[2]) >= 60) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

const isWalk = (post) => {
  try {
    const e = engine();
    return e.unitFor(e.mainService(post)) === 'walk';
  } catch (_) {
    return false;
  }
};

/**
 * DÉBUT RÉEL d'une demande, quand il est connu : l'instant envoyé (forme A), ou jour + `timeFrom` ramené à
 * l'instant réel dans le fuseau du lieu (forme B). null si la demande n'a pas d'heure (jour seul sans `timeFrom`)
 * ou pas de date.
 */
function startInstant(post, tz) {
  const raw = toDate(post && post.startDate);
  if (!raw) return null;
  if (hasRealHour(post, raw)) return raw;
  const minutes = timeFromMinutes(post);
  if (minutes == null) return null;
  return wallAt(dayOf(post, raw, post.startDay, tz), Math.floor(minutes / 60), minutes % 60, 0, tz);
}

/**
 * Créneau réel : { start (Date | null), end (Date), realHour, walk, firstDay, lastDay }.
 * null si la demande n'a pas de date de début lisible.
 */
function slotWindow(post, tz) {
  const p = post || {};
  const raw = toDate(p.startDate);
  if (!raw) return null;
  const realHour = hasRealHour(p, raw);
  const start = startInstant(p, tz);
  const firstDay = dayOf(p, raw, p.startDay, tz);
  const endRaw = toDate(p.endDate);
  let lastDay = endRaw ? dayOf(p, endRaw, p.endDay, tz) : firstDay;
  if (!lastDay || lastDay < firstDay) lastDay = firstDay;
  const endOfLastDay = wallAt(lastDay, 23, 59, 59, tz);
  const walk = isWalk(p);
  let end = endOfLastDay;
  // 667 (18/12) — promenade qui passe minuit (heure du lieu, ou jours envoyés en UTC) : fin à 5 h au plus du début =
  // un seul créneau, même règle que pricingEngine620.singleWalkSlot663. Avant : ouverte jusqu'à 23 h 59 du lendemain.
  const span667 = endRaw && start && hasRealHour(p, endRaw) ? endRaw.getTime() - start.getTime() : NaN;
  if (walk && start && (lastDay === firstDay || (span667 > 0 && span667 <= 300 * MIN))) {
    // Promenade d'un jour, avec une heure : fin = début + durée.
    const raw5h = endRaw && hasRealHour(p, endRaw) ? endRaw.getTime() - start.getTime() : NaN;
    const said = Number(p.walkDurationMinutes);
    const minutes = Number.isFinite(said) && said >= 15 && said <= 300
      ? said
      : (raw5h > 0 && raw5h <= 300 * MIN ? Math.round(raw5h / MIN) : DEFAULT_WALK_MIN);
    end = new Date(start.getTime() + minutes * MIN);
    // Une fin envoyée plus tard le même jour (créneau plus large que la durée) reste respectée.
    if (raw5h > minutes * MIN && raw5h <= 24 * 60 * MIN) end = endRaw;
  } else if (endRaw && hasRealHour(p, endRaw) && endOfLastDay && endRaw.getTime() > endOfLastDay.getTime()) {
    end = endRaw;
  }
  if (!end) return null;
  return { start, end, realHour, walk, firstDay, lastDay };
}

/**
 * 663 (BOB, contrôle de ZOE du 12/12 — G1) — CLÉ D'HEURE d'une demande, pour distinguer deux promenades du même jour.
 *   · forme A (instant réel) : « HH:MM » UTC de l'instant ;
 *   · forme B (jour seul + `timeFrom`) : « wHH:MM » (heure murale du lieu) ;
 *   · sans heure : ''.
 * Aucune lecture de fuseau : deux demandes de la même forme et de la même heure ont la même clé.
 */
function slotKey(post) {
  const raw = toDate(post && post.startDate);
  if (!raw) return '';
  if (hasRealHour(post, raw)) return raw.toISOString().slice(11, 16);
  const minutes = timeFromMinutes(post);
  if (minutes == null) return '';
  return `w${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/**
 * 663 (G1) — minutes qui séparent les départs de deux demandes, quand ils sont comparables sans fuseau :
 * deux instants réels (forme A), ou deux heures murales le même jour (forme B). null sinon (une des deux n'a pas
 * d'heure, ou formes différentes) : l'appelant garde alors sa règle d'avant (même jour = même demande).
 */
function startGapMinutes(a, b) {
  const ra = toDate(a && a.startDate);
  const rb = toDate(b && b.startDate);
  if (!ra || !rb) return null;
  const ha = hasRealHour(a, ra);
  const hb = hasRealHour(b, rb);
  if (ha && hb) return Math.abs(ra.getTime() - rb.getTime()) / MIN;
  if (ha || hb) return null;
  const ma = timeFromMinutes(a);
  const mb = timeFromMinutes(b);
  if (ma == null || mb == null) return null;
  return Math.abs(ma - mb);
}

module.exports = { DEFAULT_WALK_MIN, hasRealHour, startInstant, slotWindow, timeFromMinutes, localDay, slotKey, startGapMinutes };
