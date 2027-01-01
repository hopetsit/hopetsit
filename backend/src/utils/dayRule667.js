'use strict';

/**
 * 667 (17/12/2026, décision de Daniel : « 2 jours partout ») — COMBIEN DE JOURS DURE UNE GARDE FACTURÉE À LA JOURNÉE.
 * Une seule fonction, pour les demandes (utils/pricingEngine620) ET la réservation directe (bookingController).
 *
 *   · avec des heures : tranches de 24 h COMMENCÉES, 1 au minimum.
 *       18/12 10 h → 20/12 10 h = 2 ; 18/12 18 h → 20/12 10 h (40 h) = 2 ; 18/12 10 h → 20/12 18 h (56 h) = 3.
 *     Comptées à l'heure du LIEU : un changement d'heure (été / hiver) ne fait jamais payer un jour de plus.
 *   · sans heure : jour de fin − jour de début, 1 au minimum. 18 → 20 = 2 ; 18 → 18 = 1.
 * Chez le propriétaire et chez le gardien : le même nombre (seul le mot change, jour ou nuit).
 * Ne sont PAS concernés : promenades, visites à domicile, garderie (une journée de présence par jour).
 *
 * BASCULE : `DAY_RULE_667_FROM` (date ISO), posée à la mise en ligne. Absente ou illisible → ancienne règle partout.
 * Une demande suit la règle du jour où ses dates ont été posées : publiée avant la bascule, elle garde l'ancien compte
 * (ses candidatures aussi), sauf si son propriétaire change ses dates ensuite (`dayRuleAt667` sur la demande).
 * Fonctions pures, aucune lecture en base.
 */
const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_MS = 60 * 1000;
const HOUR_MS = 60 * MIN_MS;
const CALENDAR = 'calendar';
const SLICES = 'slices24';

/** Champs d'une demande à lire en base pour que le compte soit juste (lectures partielles `.select`). */
const POST_FIELDS = 'dateMode startDate endDate startDay endDay dayOnly location createdAt dayRuleAt667';

const toDate = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** Date de bascule, ou null (règle éteinte). */
const switchDate = () => toDate(String(process.env.DAY_RULE_667_FROM || '').trim());

/** Quand les dates de cette demande ont-elles été posées ? null = brouillon (pas encore enregistré). */
const datedAt = (post) => {
  const p = post || {};
  const marked = toDate(p.dayRuleAt667);
  if (marked) return marked;
  const created = toDate(p.createdAt);
  if (created) return created;
  const id = String((p._id && p._id.toString ? p._id.toString() : p._id) || p.id || '');
  return /^[a-f0-9]{24}$/i.test(id) ? new Date(parseInt(id.slice(0, 8), 16) * 1000) : null;
};

/** 'slices24' (nouvelle règle) ou 'calendar' (ancienne) pour cette demande ; sans demande : pour une garde créée maintenant. */
const ruleOf = (post, now = new Date()) => {
  const from = switchDate();
  if (!from) return CALENDAR;
  return (datedAt(post) || now).getTime() >= from.getTime() ? SLICES : CALENDAR;
};
const active = (now = new Date()) => ruleOf(null, now) === SLICES;

// ───────────────────────────── heure du lieu ─────────────────────────────
// Seules les dates des changements d'heure comptent : un fuseau par zone suffit quand la position manque.
const EUROPE = new Set(['AD', 'AT', 'BE', 'BG', 'CH', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GB', 'GR', 'HR', 'HU', 'IE', 'IT', 'LI', 'LT', 'LU', 'LV', 'MC', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK', 'UK']);
const COUNTRY_TZ = { US: 'America/Chicago', KR: 'Asia/Seoul', JP: 'Asia/Tokyo' };

/** Fuseau d'un lieu ({ lat, lng } ou GeoJSON, sinon `country`), ou null s'il est inconnu. */
const zoneOf = (place, country) => {
  const p = place || {};
  const pt = require('./serviceCurrency667').pointOf(p);
  const tz = pt ? require('./placeTimeZone663').placeTimeZone(pt.lat, pt.lng) : null;
  if (tz) return tz;
  const c = String(p.country || country || '').trim().toUpperCase();
  return COUNTRY_TZ[c] || (EUROPE.has(c) ? 'Europe/Paris' : null);
};

const formatters = new Map();
/** Heure affichée par une horloge du lieu, en ms « comme si c'était de l'UTC », à la minute. */
const wallMs = (instant, tz) => {
  const ms = Math.floor(instant.getTime() / MIN_MS) * MIN_MS;
  if (!tz) return ms;
  try {
    let f = formatters.get(tz);
    if (!f) {
      f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
      formatters.set(tz, f);
    }
    const g = {};
    for (const x of f.formatToParts(new Date(ms))) g[x.type] = Number(x.value);
    return Date.UTC(g.year, g.month - 1, g.day, g.hour % 24, g.minute);
  } catch (_) { return ms; }
};

const isUtcMidnight = (d) => d.getTime() % DAY_MS === 0;

/**
 * L'app remplit « 8 h → 20 h » quand la personne n'a donné aucune heure (kDefaultStartHour600 / kDefaultEndHour600).
 * Ces heures-là ne sont pas un choix : pour une période approximative, ou quand l'app ne dit pas si elle a une heure
 * (`dayOnly` absent : estimation avant publication, apps ≤ 649), on compte en jours.
 */
const DEFAULT_START = 8 * HOUR_MS;
const DEFAULT_END = 20 * HOUR_MS;
const filledByApp = (p, s, e, tz) => {
  if (String(p.dateMode || '').toLowerCase() !== 'approx' && typeof p.dayOnly === 'boolean') return false;
  if (tz) return wallMs(s, tz) % DAY_MS === DEFAULT_START && wallMs(e, tz) % DAY_MS === DEFAULT_END;
  // Fuseau inconnu : le jour local est donné, on vérifie que « 8 h ce jour-là » correspond à un décalage plausible.
  const sd = require('./serviceDay650');
  const a = sd.dayFor(p.startDay, s);
  const b = sd.dayFor(p.endDay, e);
  if (!a || !b) return false;
  const oa = Date.parse(`${a}T08:00:00.000Z`) - s.getTime();
  const ob = Date.parse(`${b}T20:00:00.000Z`) - e.getTime();
  return Math.abs(oa) <= 14 * HOUR_MS && Math.abs(oa - ob) <= HOUR_MS && oa % (15 * MIN_MS) === 0;
};

/** Jour de fin − jour de début, 1 au minimum. Jours locaux quand ils sont donnés et cohérents, sinon jours UTC. */
const countDays = (p, s, e) => {
  const sd = require('./serviceDay650');
  const utc = (d) => Math.floor(d.getTime() / DAY_MS) * DAY_MS;
  const plain = utc(e) - utc(s);
  const a = sd.dayFor(p.startDay || p.serviceDay, s);
  const b = sd.dayFor(p.endDay, e);
  const local = a && b ? Date.parse(`${b}T00:00:00.000Z`) - Date.parse(`${a}T00:00:00.000Z`) : null;
  // Un fuseau décale au plus d'un jour : des jours envoyés qui s'écartent davantage de leurs dates ne comptent pas.
  const span = local !== null && local >= 0 && Math.abs(local - plain) <= DAY_MS ? local : plain;
  return Math.max(1, Math.round(span / DAY_MS));
};

/**
 * Nombre de jours facturés d'une garde (nouvelle règle), ou null sans date.
 * @param {{startDate, endDate, startDay?, endDay?, dayOnly?, dateMode?, location?, country?, timeZone667?}} stay
 */
const billedDays = (stay) => {
  const p = stay || {};
  const s = toDate(p.startDate);
  if (!s) return null;
  const e = toDate(p.endDate) || s;
  if (e.getTime() <= s.getTime()) return 1;
  if (p.dayOnly === true) return countDays(p, s, e);
  const tz = p.timeZone667 || zoneOf(p.location, p.country);
  if ((typeof p.dayOnly !== 'boolean' && isUtcMidnight(s) && isUtcMidnight(e)) || filledByApp(p, s, e, tz)) {
    // Heures remplies par l'app : le jour écrit, sinon celui de l'horloge du lieu.
    const local = tz && !isUtcMidnight(s) ? { startDay: new Date(wallMs(s, tz)).toISOString().slice(0, 10), endDay: new Date(wallMs(e, tz)).toISOString().slice(0, 10) } : {};
    return countDays({ ...p, startDay: p.startDay || p.serviceDay || local.startDay, endDay: p.endDay || local.endDay }, s, e);
  }
  // Fuseau inconnu : une heure de battement (changement d'heure possible), au bénéfice de celui qui paie.
  const span = wallMs(e, tz) - wallMs(s, tz) - (tz ? 0 : HOUR_MS);
  return Math.max(1, Math.ceil(span / DAY_MS));
};

module.exports = { CALENDAR, SLICES, DAY_MS, POST_FIELDS, switchDate, datedAt, ruleOf, active, zoneOf, wallMs, filledByApp, billedDays };
