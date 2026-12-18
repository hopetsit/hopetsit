/**
 * 620 (ZOE, 24/10/2026 — ordre de Daniel « dates à prévoir, prix par visite, grille de
 * tarifs ») — MOTEUR UNIQUE de quantité et d'estimation. Le site, l'app et le serveur
 * passent tous par ici (POST /pricing/estimate, candidatures, recalcul après dates) :
 * plus aucune copie du calcul côté client.
 *
 *   · dateMode d'une demande : 'exact' | 'approx' | 'tbd'. Une ancienne demande (sans
 *     champ) vaut 'exact' quand elle a ses deux dates, sinon 'tbd' — SAUF si elle est
 *     antérieure au 620 : voir `effectiveDateMode`, qui ne rend 'tbd' que pour les
 *     demandes qui le portent explicitement ou qui n'ont aucune date du tout.
 *   · quantityFor(post, serviceType) → { quantity, unit } :
 *       garde   = tranches de 24 h commencées, ou fin − début sans heure (667, « 2 jours partout » : utils/dayRule667),
 *                 le même nombre chez le propriétaire ('day') et chez le gardien ('night') ;
 *                 demande d'avant la bascule DAY_RULE_667_FROM : jours = fin − début + 1, nuits = jours − 1, comme avant ;
 *       garderie = jours de présence, fin − début + 1        unit 'day'
 *       visites = jours × visitsPerDay (1 par défaut)       unit 'visit'
 *       balades = 1 par jour de la période (1 pour un seul jour) unit 'walk'
 *       'tbd' → quantity null (on ne connaît pas encore la période).
 *   · estimate({ serviceType, unit, rate, post, commissionRate }) →
 *       { quantity, unit, unitRate, unitTotal, commission, ownerTotal, indicative }
 *       indicative = true quand la demande est 'tbd' : on ne renvoie QUE le tarif unitaire.
 *
 * Commission : taux existant (20 %, 15 % Top) passé par l'appelant — jamais recalculé ici.
 * Lecture pure, aucune I/O.
 */
const dayRule667 = require('./dayRule667');

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_MODES = ['exact', 'approx', 'tbd'];
const VISITS_PER_DAY = [1, 2];
const VISIT_DURATIONS = [30, 60];

/** Unité de facturation par service (les clés inconnues sont traitées « au jour »). */
const SERVICE_UNITS = Object.freeze({
  house_sitting: 'day',
  pet_sitting: 'day',
  overnight_stay: 'day',
  long_stay: 'day',
  day_care: 'day',
  home_visit: 'visit',
  dog_walking: 'walk',
});

const VISIT_KEYS = new Set(['home_visit', 'drop_in', 'drop_in_visit', 'pet_visit', 'visit', 'visits']);
const WALK_KEYS = new Set(['dog_walking', 'walking', 'walk']);

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

const parseDate = (v) => {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** Clé de service normalisée : 'home_visit' | 'dog_walking' | 'house_sitting' | … */
const serviceKey = (raw) => {
  const s = String(raw == null ? '' : raw).trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (!s) return '';
  if (VISIT_KEYS.has(s)) return 'home_visit';
  if (WALK_KEYS.has(s)) return 'dog_walking';
  if (s === 'house sitting' || s === 'housesitting') return 'house_sitting';
  return s;
};

/** Unité d'un service. */
const unitFor = (serviceType) => SERVICE_UNITS[serviceKey(serviceType)] || 'day';

/** Service principal d'une demande (1er de serviceTypes, ou chaîne). */
const mainService = (post) => {
  const list = Array.isArray(post && post.serviceTypes)
    ? post.serviceTypes
    : (post && post.serviceTypes != null ? [post.serviceTypes] : []);
  const first = list.map(serviceKey).find(Boolean);
  return first || '';
};

/** Normalise une valeur de dateMode ('' quand inconnue). */
const normalizeDateMode = (v) => {
  const s = String(v == null ? '' : v).trim().toLowerCase();
  return DATE_MODES.includes(s) ? s : '';
};

/**
 * Mode de dates réel d'une demande :
 *   · champ explicite → lui ;
 *   · sinon 'exact' si startDate ET endDate, 'exact' aussi si une seule date est posée
 *     (anciennes demandes : une balade n'a souvent que startDate) ;
 *   · sinon 'tbd'.
 */
const effectiveDateMode = (post) => {
  const explicit = normalizeDateMode(post && post.dateMode);
  if (explicit) return explicit;
  const start = parseDate(post && post.startDate);
  const end = parseDate(post && post.endDate);
  return (start || end) ? 'exact' : 'tbd';
};

/**
 * 30/11/2026 (build 650) — JOURS LOCAUX de la période, quand ils sont connus : { s, e } en ms (minuit UTC du jour),
 * sinon null. Lit `startDay` / `endDay` (demande) ou `serviceDay` / `endDay` (candidature, réservation), chacun
 * validé contre son instant (à ±1 jour, utils/serviceDay650.dayFor). Avec une date de fin, il faut AUSSI le jour de
 * fin : mélanger un jour local et un jour UTC donnerait un compte faux → repli complet sur le calcul UTC.
 */
const localDayRange = (post, start) => {
  const p = post || {};
  const sd = require('./serviceDay650');
  const sDay = sd.dayFor(p.startDay || p.serviceDay, start);
  if (!sDay) return null;
  const endRef = parseDate(p.endDate);
  const eDay = endRef ? sd.dayFor(p.endDay, endRef) : sDay;
  if (!eDay) return null;
  return { s: Date.parse(`${sDay}T00:00:00.000Z`), e: Date.parse(`${eDay}T00:00:00.000Z`) };
};

/**
 * Nombre de jours calendaires couverts (fin − début + 1), ≥ 1 ; null sans dates.
 * 30/11/2026 (build 650) — sur les JOURS LOCAUX quand la demande les porte (une visite à Dallas du 15 au 16 finissant
 * à 20 h = 02:00 UTC le 17 comptait 3 jours au lieu de 2) ; sinon, exactement le calcul d'avant, en jours UTC
 * (anciennes demandes, apps ≤ 649, site).
 */
/**
 * 663 (BOB, contrôle de ZOE du 12/12 — G2) — UNE PROMENADE QUI PASSE MINUIT RESTE UNE PROMENADE.
 * Cas du cahier de Daniel : promenade de 23 h à 0 h. Le début et la fin tombent sur deux jours → le compte des jours
 * donnait 2, donc « 2 balades × 3,00 € », « 2 jours », un prix « à vérifier » (stale_too_low) et plus de bouton
 * « Proposer un autre prix ». Règle : demande de PROMENADE dont le début porte une vraie heure (instant réel,
 * utils/slotWindow663.hasRealHour) et dont la fin suit de 5 heures au plus (durée maximale d'une promenade : 300 min)
 * = un seul créneau, donc 1 jour, 1 balade. Les promenades « tous les jours du 20 au 27 » (fin à plus de 5 h) et les
 * gardes ne changent pas. WALK_MIDNIGHT_663=off → compte d'avant.
 */
const MAX_SINGLE_WALK_MS = 300 * 60 * 1000;
const singleWalkSlot663 = (post) => {
  if (String(process.env.WALK_MIDNIGHT_663 || '').toLowerCase() === 'off') return false;
  const p = post || {};
  if (p.dayOnly === true) return false;
  const start = parseDate(p.startDate);
  const end = parseDate(p.endDate);
  if (!start || !end) return false;
  const span = end.getTime() - start.getTime();
  if (!(span > 0 && span <= MAX_SINGLE_WALK_MS)) return false;
  const list = Array.isArray(p.serviceTypes) ? p.serviceTypes : (p.serviceTypes != null ? [p.serviceTypes] : [p.serviceType]);
  if (!list.some((x) => unitFor(x) === 'walk' && serviceKey(x))) return false;
  try { return require('./slotWindow663').hasRealHour(p, start); } catch (_) { return false; }
};

const dayCount = (post) => {
  const start = parseDate(post && post.startDate);
  const end = parseDate(post && post.endDate) || start;
  if (!start) return null;
  if (singleWalkSlot663(post)) return 1;
  const s = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  const e = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  const local = localDayRange(post, start);
  // 30/11/2026 (ZOE, contrôle final 650) — garde-fou : un seul fuseau sépare les jours locaux des jours UTC, donc
  // leurs durées diffèrent d'UN jour au plus, et la fin n'est jamais avant le début. Des jours envoyés qui ne
  // respectent pas ça (corps fabriqué : début repoussé ET fin avancée pour payer 2 jours de moins) → calcul UTC.
  if (local && local.e >= local.s && Math.abs((local.e - local.s) - (e - s)) <= DAY_MS) {
    return Math.floor((local.e - local.s) / DAY_MS) + 1;
  }
  if (e < s) return 1;
  return Math.floor((e - s) / DAY_MS) + 1;
};

/** Visites par jour (1 par défaut, 2 au plus). */
const visitsPerDayOf = (post) => {
  const n = Number(post && post.visitsPerDay);
  return VISITS_PER_DAY.includes(n) ? n : 1;
};

/**
 * Quantité facturée pour un service sur une demande.
 * @returns {{quantity:number|null, unit:string, days:number|null}}
 */
const quantityFor = (post, serviceType) => {
  const key = serviceKey(serviceType) || mainService(post);
  const unit = unitFor(key);
  const mode = effectiveDateMode(post);
  if (mode === 'tbd') return { quantity: null, unit: unit === 'day' && isSittersHome(post, key) ? 'night' : unit, days: null };
  // 667 (Daniel, 17/12 : « 2 jours partout ») — garde à la journée : règle unique, la même qu'en réservation directe.
  if (isStay(key) && dayRule667.ruleOf(post) === dayRule667.SLICES) {
    const n = dayRule667.billedDays(post) || 1;
    return { quantity: n, unit: isSittersHome(post, key) ? 'night' : 'day', days: n };
  }
  const days = dayCount(post) || 1;
  if (unit === 'visit') return { quantity: days * visitsPerDayOf(post), unit: 'visit', days };
  // 2610 (ZOE, ordre de Daniel « corrige les prix des candidatures ») — une balade PAR JOUR de
  // la période : c'est ce que voient les promeneurs sur la demande (« 1 fois / jour »). Avant,
  // une demande de balades du 20/12 au 03/01 valait 1 seule balade (12 € pour 15 jours).
  if (unit === 'walk') return { quantity: days, unit: 'walk', days };
  if (isSittersHome(post, key)) return { quantity: Math.max(1, days - 1), unit: 'night', days };
  return { quantity: days, unit: 'day', days };
};

/** Garde facturée à la journée (jour ou nuit) : tout service au jour, sauf la garderie (une journée de présence par jour). */
const DAYCARE_KEYS = new Set(['day_care', 'daycare', 'garderie']);
const isStay = (key) => unitFor(key) === 'day' && !DAYCARE_KEYS.has(serviceKey(key));

const isSittersHome = (post, key) =>
  (key === 'house_sitting' || key === 'pet_sitting') && post
  && (post.houseSittingVenue === 'sitters_home' || post.serviceLocation === 'at_sitter');

/**
 * Estimation complète.
 * @param {{serviceType?:string, unit?:string, rate:number, post:object, commissionRate?:number, currency?:string}} p
 */
/**
 * 2610 (ZOE, décision de Daniel du 26/10 « applique le tarif semaine du gardien quand la garde
 * dure 7 jours ou plus et que c'est moins cher ») — prestation facturée à la journée (jours ou
 * nuits) de ≥ 7 unités, prestataire avec un tarif semaine (≥ 3 × tarif jour, sinon ignoré) : on prend le MOINS CHER entre
 * (unités × tarif jour) et (semaines entières × tarif semaine + unités restantes × tarif jour).
 * @returns {{unitTotal:number, weeklyApplied:boolean, weeks:number|null, weeklyRate:number|null}}
 */
const dailyTotalWithWeekly = ({ unitRate, quantity, unit, weeklyRate }) => {
  const plain = round2(unitRate * quantity);
  const w = Number(weeklyRate);
  // 2610 (décision de Daniel, 26/10) : un tarif semaine inférieur à 3 jours de tarif jour est une
  // erreur de saisie probable (Sohane 50 €/j, 100 €/sem ; 13 €/j, 12 €/sem) → ignoré, tarif jour.
  if (!(unit === 'day' || unit === 'night') || !(quantity >= 7) || !(w > 0) || w < 3 * unitRate) {
    return { unitTotal: plain, weeklyApplied: false, weeks: null, weeklyRate: null };
  }
  const weeks = Math.floor(quantity / 7);
  const rest = quantity - weeks * 7;
  const alt = round2(weeks * w + rest * unitRate);
  return alt + 0.001 < plain
    ? { unitTotal: alt, weeklyApplied: true, weeks, weeklyRate: round2(w) }
    : { unitTotal: plain, weeklyApplied: false, weeks: null, weeklyRate: null };
};

const estimate = ({ serviceType, unit, rate, post, commissionRate = 0.2, currency = 'EUR', weeklyRate = null } = {}) => {
  const q = quantityFor(post || {}, serviceType);
  const unitRate = round2(rate);
  const mode = effectiveDateMode(post || {});
  const indicative = mode === 'tbd';
  const outUnit = unit || q.unit;
  if (indicative || q.quantity == null || !(unitRate > 0)) {
    return {
      dateMode: mode,
      indicative: true,
      quantity: null,
      unit: outUnit,
      unitRate,
      unitTotal: null,
      commission: null,
      ownerTotal: null,
      commissionRate,
      currency,
    };
  }
  const wk = dailyTotalWithWeekly({ unitRate, quantity: q.quantity, unit: outUnit, weeklyRate });
  const unitTotal = wk.unitTotal;
  // 667 — même formule que le prix payé (utils/pricing) : au centime, à l'unité pour le won et le yen. Avant, une
  // estimation en yen ou en won portait des centimes que personne ne paie (1 798,80 ¥ affichés, 1 799 ¥ débités).
  const { roundMajor } = require('./currency');
  const total0 = roundMajor(unitTotal, currency);
  const commission = require('./pricing').commissionOf(total0, commissionRate, currency);
  return {
    dateMode: mode,
    indicative: false,
    quantity: q.quantity,
    days: q.days, // 667 — jours de la période, comptés par la même règle que la quantité
    unit: outUnit,
    unitRate,
    unitTotal: total0,
    weeklyApplied: wk.weeklyApplied,
    weeks: wk.weeks,
    weeklyRate: wk.weeklyRate,
    commission,
    ownerTotal: roundMajor(total0 + commission, currency),
    commissionRate,
    currency,
  };
};

/**
 * Tarif unitaire d'un prestataire pour un service : { rate, unit, durationMinutes, source }
 * ou null quand il ne propose pas ce service à ce tarif.
 *   · visite   → visitRate (gardien)                       unit 'visit'
 *   · balade   → walkRates (promeneur) : durée demandée, sinon la moins chère   unit 'walk'
 *   · jour     → dailyRate, sinon weeklyRate/7, sinon monthlyRate/30 (plus de repli « heure × 8 » depuis le 25/11)   unit 'day'
 *   · nuit     → même tarif que le jour                    unit 'night'
 */
const rateFor = (provider, serviceType, { durationMinutes, unit } = {}) => {
  const d = provider || {};
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const key = serviceKey(serviceType);
  const u = unit || unitFor(key);
  if (u === 'visit') {
    const r = num(d.visitRate);
    return r > 0 ? { rate: round2(r), unit: 'visit', durationMinutes: VISIT_DURATIONS.includes(Number(d.visitDurationMinutes)) ? Number(d.visitDurationMinutes) : 30, source: 'visitRate' } : null;
  }
  if (u === 'walk') {
    const rates = (Array.isArray(d.walkRates) ? d.walkRates : [])
      .filter((w) => w && w.enabled !== false && num(w.basePrice) > 0);
    if (!rates.length) return null;
    const exact = durationMinutes ? rates.find((w) => Number(w.durationMinutes) === Number(durationMinutes)) : null;
    const pick = exact || rates.slice().sort((a, b) => num(a.basePrice) - num(b.basePrice))[0];
    return { rate: round2(pick.basePrice), unit: 'walk', durationMinutes: num(pick.durationMinutes) || null, source: 'walkRates' };
  }
  const outUnit = u === 'night' ? 'night' : 'day';
  if (num(d.dailyRate) > 0) return { rate: round2(d.dailyRate), unit: outUnit, durationMinutes: null, source: 'dailyRate' };
  if (num(d.weeklyRate) > 0) return { rate: round2(num(d.weeklyRate) / 7), unit: outUnit, durationMinutes: null, source: 'weeklyRate' };
  if (num(d.monthlyRate) > 0) return { rate: round2(num(d.monthlyRate) / 30), unit: outUnit, durationMinutes: null, source: 'monthlyRate' };
  // 2511 (BOB, décision de Daniel du 25/11/2026) — plus de repli « tarif d'une heure × 8 » : une gardienne qui ne fait que
  // des balades (30 €/h) partait à 240 € la nuit et 1 440 € les 5 nuits sans le savoir (4 propriétaires en deux jours).
  // Mesure du 25/11 : 3 gardiens sur 286 n'ont qu'un tarif à l'heure, tous donnaient 200 à 240 €/jour (médiane des vrais
  // tarifs à la journée : 20 €). Sans tarif jour / semaine / mois : pas de prix → candidature « tarif à venir ».
  return null;
};

/**
 * 667 — RÉSERVATION DIRECTE d'une garde à la journée : jours de utils/dayRule667, et le prix affiché sur la fiche est le
 * prix facturé (BOB, 17/12). Le MOINS CHER de :
 *   · jours × tarif jour ;
 *   · dès 7 jours, semaines entières × tarif semaine + jours restants, au tarif jour ou au prorata de la semaine (calcul
 *     d'avant) selon le moins cher. TOUTE semaine affichée compte : le garde-fou du 26/10 (semaine < 3 jours de tarif =
 *     erreur de saisie) reste aux candidatures, où le gardien voit et confirme son prix ;
 *   · dès 30 jours, mois entiers × tarif au mois + jours restants × tarif / 30.
 * Sans tarif jour, le tarif semaine (ou mois) fait le prix dès 7 (ou 30) jours : 400, pas 30 × 13,33 = 399,90.
 * `appliedRate` est le tarif du palier (jour, semaine ou mois) : l'app écrit l'unité à côté.
 * @returns {object|null} même forme que calculateTierBasePrice ; null = pas une garde, règle éteinte ou pas de tarif à
 *   la journée : l'appelant garde le calcul d'avant (garderie, visite, promenade).
 */
const directStay = ({ provider, serviceType, startDate, endDate, startDay, endDay, dayOnly, sittersHome = false, place, country } = {}) => {
  const key = serviceKey(serviceType);
  if (!key || !isStay(key) || !dayRule667.active()) return null;
  const start = parseDate(startDate);
  if (!start) return null;
  const r = rateFor(provider, key);
  if (!r) return null;
  const end = parseDate(endDate);
  const stay = {
    dateMode: 'exact', serviceTypes: [key], startDate: start, endDate: end, startDay, endDay, dayOnly, country,
    location: place, houseSittingVenue: sittersHome ? 'sitters_home' : 'owners_home',
  };
  const n = quantityFor(stay, key).quantity;
  if (!(n > 0)) return null;
  const out = {
    totalHours: end && end > start ? round2((end.getTime() - start.getTime()) / 3600000) : 0,
    totalDays: n,
    weeks: null,
    months: null,
  };
  let best = { pricingTier: 'daily', appliedRate: r.rate, basePrice: round2(r.rate * n) };
  const w = Number(provider.weeklyRate);
  if (n >= 7 && w > 0) {
    const weeks = Math.floor(n / 7);
    const byWeek = round2(weeks * w + (n % 7) * (r.source === 'dailyRate' ? Math.min(r.rate, w / 7) : w / 7));
    if (r.source === 'weeklyRate' || byWeek + 0.001 < best.basePrice) best = { pricingTier: 'weekly', appliedRate: round2(w), basePrice: byWeek, weeks };
  }
  const m = Number(provider.monthlyRate);
  if (n >= 30 && m > 0) {
    const months = Math.floor(n / 30);
    const byMonth = round2(months * m + (n % 30) * (m / 30));
    if (r.source === 'monthlyRate' || byMonth + 0.001 < best.basePrice) best = { pricingTier: 'monthly', appliedRate: round2(m), basePrice: byMonth, months };
  }
  return { ...out, ...best };
};

/**
 * Lit et valide les champs « dates » d'un corps de requête (createPost / updatePost).
 * @param {object} body            corps reçu (dateMode, startDate, endDate, visitsPerDay)
 * @param {object} [current]       demande existante (updatePost) — les champs absents gardent sa valeur
 * @returns {{ok:true, dateMode:string, startDate:Date|null, endDate:Date|null, visitsPerDay:number|null}|{ok:false, error:string, code:string}}
 */
const resolveDates = (body = {}, current = null) => {
  const has = (k) => body && Object.prototype.hasOwnProperty.call(body, k) && body[k] !== undefined;
  const cur = current || {};
  const start = has('startDate') ? parseDate(body.startDate) : parseDate(cur.startDate);
  const end = has('endDate') ? parseDate(body.endDate) : parseDate(cur.endDate);
  let mode = has('dateMode') ? normalizeDateMode(body.dateMode) : '';
  if (has('dateMode') && body.dateMode != null && String(body.dateMode).trim() !== '' && !mode) {
    return { ok: false, error: 'dateMode must be exact, approx or tbd.', code: 'INVALID_DATE_MODE' };
  }
  // Une date illisible n'est refusée qu'avec un dateMode explicite (client ≥ 620) ;
  // sans dateMode elle est ignorée, comme avant le 620 (apps ≤ 619).
  if (mode) {
    if (has('startDate') && body.startDate && !start) return { ok: false, error: 'startDate is invalid.', code: 'INVALID_DATES' };
    if (has('endDate') && body.endDate && !end) return { ok: false, error: 'endDate is invalid.', code: 'INVALID_DATES' };
  }
  if (!mode) {
    // Sans dateMode (apps ≤ 619, site actuel) : 'exact' dès qu'une date est posée, sinon 'tbd'.
    // Une modification qui ne touche ni au mode ni aux dates garde le mode enregistré.
    const kept = normalizeDateMode(cur.dateMode);
    if (kept && !has('startDate') && !has('endDate')) mode = kept;
    else mode = (start || end) ? 'exact' : 'tbd';
  }
  let visits = null;
  if (has('visitsPerDay') && body.visitsPerDay !== null && String(body.visitsPerDay).trim() !== '') {
    const n = Number(body.visitsPerDay);
    if (!VISITS_PER_DAY.includes(n)) return { ok: false, error: 'visitsPerDay must be 1 or 2.', code: 'INVALID_VISITS_PER_DAY' };
    visits = n;
  } else if (!has('visitsPerDay') && VISITS_PER_DAY.includes(Number(cur.visitsPerDay))) {
    visits = Number(cur.visitsPerDay);
  }
  if (mode === 'tbd') {
    if (has('dateMode') && (has('startDate') ? body.startDate : false)) {
      return { ok: false, error: 'dateMode tbd forbids startDate / endDate.', code: 'DATES_FORBIDDEN' };
    }
    return { ok: true, dateMode: 'tbd', startDate: null, endDate: null, visitsPerDay: visits };
  }
  // exact / approx : les deux dates, début ≤ fin (une seule date = ce jour-là).
  const s = start || end;
  const e = end || start;
  if (!s) return { ok: false, error: `dateMode ${mode} requires startDate and endDate.`, code: 'DATES_REQUIRED' };
  if (e < s) return { ok: false, error: 'startDate must be before endDate.', code: 'INVALID_DATES' };
  return { ok: true, dateMode: mode, startDate: s, endDate: e, visitsPerDay: visits };
};

module.exports = {
  DAY_MS,
  DATE_MODES,
  VISITS_PER_DAY,
  VISIT_DURATIONS,
  SERVICE_UNITS,
  serviceKey,
  unitFor,
  mainService,
  normalizeDateMode,
  effectiveDateMode,
  dayCount,
  singleWalkSlot663,
  visitsPerDayOf,
  quantityFor,
  isStay,
  directStay,
  estimate,
  dailyTotalWithWeekly,
  rateFor,
  resolveDates,
  round2,
};
