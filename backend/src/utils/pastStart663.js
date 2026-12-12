/**
 * 663 (lot FORMULAIRE, essai de Daniel du 12/12/2026) — DÉPART DÉJÀ PASSÉ REFUSÉ.
 *
 * Cas réel (prod, 12/12, heures UTC) : la promenade `6b1d5fcf773898d4c8011500` a été publiée à 14:53:03 avec un
 * début enregistré à 14:52:00. Le sélecteur d'heure de l'app 662 s'ouvrait sur « maintenant » : la demande était
 * déjà « commencée » en arrivant au serveur, et la négociation du prix a été refusée (« demande commencée »).
 *
 * Règle : une demande à date précise (`dateMode` exact) dont le début porte une VRAIE heure et tombe avant
 * « maintenant − tolérance » est refusée en 400 { code: 'START_IN_PAST', error (langue du propriétaire,
 * 9 langues), suggestedStart, serverNow }. `suggestedStart` = maintenant + 15 min arrondi aux 5 minutes
 * suivantes (la règle « Dès que possible » de l'app 663) : la correction proposée.
 *
 * Ce qui n'est PAS touché :
 *  - une demande « jour seul » (dayOnly true) ou sans heure (minuit UTC pile, dayOnly inconnu : site, pub,
 *    parcours court) : le jour d'aujourd'hui reste permis toute la journée ;
 *  - les dates « à prévoir » / approximatives ;
 *  - les GARDES (plusieurs jours, garderie, visite) : seule la PROMENADE est concernée par défaut
 *    (PAST_START_663_ALL=on l'étend à tous les services).
 *
 * APPS PLUS ANCIENNES (BOB, 12/12) : les apps < 663 (X-App-Version « …+NNN » avec NNN < 663), le site et les
 * clients sans en-tête envoient « maintenant » comme heure de départ (essai réel : 14:52:00 publié à 14:53:03).
 * Pour elles, un départ passé de MOINS de 15 min n'est pas refusé : il est RECALÉ sur « Dès que possible »
 * (maintenant + 15 min, arrondi aux 5 min), la fin est décalée d'autant (même durée) et c'est ce créneau
 * recalé qui est enregistré. Au-delà de 15 min, refus pour tout le monde. Les apps ≥ 663 (qui savent afficher
 * la correction) sont refusées dès la tolérance d'horloge (30 s) dépassée.
 *
 * Coupe-circuits (sans redéploiement de code) :
 *  - PAST_START_663=off          → aucun contrôle (comportement d'avant) ;
 *  - PAST_START_663_LEGACY_TOLERANCE_MIN=<min> → retard recalé pour les anciennes apps / le site (15 par défaut ;
 *                                  0 = jamais recalé, refus comme les 663) ;
 *  - PAST_START_663_MIN_BUILD=<n> → premier build qui reçoit le refus strict (663 par défaut) ;
 *  - PAST_START_663_ALL=on       → tous les services, pas seulement la promenade ;
 *  - PAST_START_663_GRACE_S=<s>  → tolérance d'horloge en secondes (30 par défaut) ;
 *  - PAST_START_663_DAYONLY=off  → plus de contrôle des demandes « jour seul » qui portent une heure (ci-dessous).
 *
 * 663 (FINITIONS, relevé par LEO) — « JOUR SEUL » + HEURE : le formulaire court du site envoie un jour (dayOnly true,
 * minuit UTC) ET une heure de départ `timeFrom` (« 10:30 »). Le départ réel = ce jour + cette heure, au fuseau du lieu
 * (même fuseau que le texte des alertes : applicationReminder615.ownerTimeZone). Il suit la MÊME règle : refus 400
 * START_IN_PAST pour les apps ≥ 663 ; site / apps < 663 : retard ≤ 15 min → `timeFrom` recalé sur « Dès que
 * possible » (heure du lieu ; `timeTo` décalé d'autant), sauf si le recalage change de jour (vers minuit) → refus.
 *
 * Pur (sauf lecture de process.env), testé : tests/pastStart663.test.js.
 */
const { LANGS, localeOf } = require('./applicationDistance1610');

const MESSAGES = {
  fr: "L'heure de départ est déjà passée. Choisis « Dès que possible » ou une heure à venir.",
  en: 'The start time has already passed. Choose "As soon as possible" or a later time.',
  es: 'La hora de salida ya ha pasado. Elige «Lo antes posible» o una hora futura.',
  de: 'Die Startzeit ist schon vorbei. Wähle „So bald wie möglich“ oder eine spätere Uhrzeit.',
  it: "L'orario di partenza è già passato. Scegli «Prima possibile» o un orario successivo.",
  pt: 'A hora de partida já passou. Escolhe «O mais cedo possível» ou uma hora futura.',
  ko: '출발 시간이 이미 지났어요. "가능한 빨리" 또는 이후 시간을 선택해 주세요.',
  ja: '出発時刻はすでに過ぎています。「できるだけ早く」か、これからの時刻を選んでください。',
  pl: 'Godzina wyjścia już minęła. Wybierz „Jak najszybciej” lub późniejszą godzinę.',
};

const ASAP_LEAD_MIN = 15;
const STEP_MIN = 5;

const enabled = () => String(process.env.PAST_START_663 || '').toLowerCase() !== 'off';
const allServices = () => String(process.env.PAST_START_663_ALL || '').toLowerCase() === 'on';
const graceMs = () => {
  const raw = process.env.PAST_START_663_GRACE_S;
  const s = raw === undefined || raw === '' ? NaN : Number(raw);
  return (Number.isFinite(s) && s >= 0 ? s : 30) * 1000;
};

const toDate = (v) => {
  if (v == null || v === '') return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

const isWalk = (services) => (Array.isArray(services) ? services : [])
  .some((s) => String(s || '').trim().toLowerCase() === 'dog_walking');

/** Le début porte une vraie heure : dayOnly false, ou dayOnly inconnu et pas minuit UTC pile. */
function hasRealHour(start, dayOnly) {
  if (dayOnly === true) return false;
  if (dayOnly === false) return true;
  return !(start.getUTCHours() === 0 && start.getUTCMinutes() === 0 && start.getUTCSeconds() === 0
    && start.getUTCMilliseconds() === 0);
}

/**
 * « Dès que possible » : maintenant + 15 min, arrondi aux 5 minutes SUPÉRIEURES (secondes à 0).
 * 663 (FINITIONS, relevé par LEO) — MÊME règle que l'app (`slot663.dart` roundUp5_663) et le site
 * (`website/src/lib/slot663.ts`) : s'il reste des secondes, la minute en cours compte comme entamée
 * (15:20:30 → 15:25). Avant, les secondes étaient coupées AVANT l'arrondi : 15:20:30 → 15:20, soit
 * 5 minutes plus tôt que l'app une fois sur cinq. Arrondi au pas de 5 min sur l'instant (les fuseaux
 * réels ont des décalages multiples de 15 min : l'heure murale tombe aussi sur un multiple de 5).
 */
function suggestedStart(now = new Date()) {
  const base = now.getTime() + ASAP_LEAD_MIN * 60000;
  const step = STEP_MIN * 60000;
  return new Date(Math.ceil(base / step) * step);
}

/**
 * Vrai si le début de la demande est déjà passé (selon les règles ci-dessus).
 * @param {{ startDate, dateMode, dayOnly }} payload  demande telle qu'elle va être écrite
 * @param {string[]} services
 */
function isPastStart(payload, services, now = new Date()) {
  if (!enabled() || !payload) return false;
  if (!allServices() && !isWalk(services)) return false;
  const mode = String(payload.dateMode || 'exact').toLowerCase();
  if (mode !== 'exact') return false;
  const start = toDate(payload.startDate);
  if (!start) return false;
  const dayOnly = typeof payload.dayOnly === 'boolean' ? payload.dayOnly : null;
  if (!hasRealHour(start, dayOnly)) return false;
  return start.getTime() < now.getTime() - graceMs();
}

const dayOnlyCheckOn = () => String(process.env.PAST_START_663_DAYONLY || '').toLowerCase() !== 'off';
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const HHMM_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/;

/** Heure « HH:MM » valide (« 9:30 » → « 09:30 »), '' sinon. */
function cleanHm(v) {
  const m = String(v == null ? '' : v).trim().match(HHMM_RE);
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : '';
}

/** Jour local « YYYY-MM-DD » et heure « HH:MM » d'un instant dans un fuseau. */
function wallOf(instant, tz) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(instant);
  const g = (t) => (parts.find((x) => x.type === t) || {}).value;
  return { day: `${g('year')}-${g('month')}-${g('day')}`, hm: `${String(Number(g('hour')) % 24).padStart(2, '0')}:${g('minute')}` };
}

/**
 * 663 (FINITIONS) — départ réel d'une demande « jour seul » qui porte une heure (`timeFrom`) :
 * { instant, day, tz } ou null (pas « jour seul », pas d'heure, pas de jour, service non concerné, contrôle éteint).
 * Ne lève jamais.
 */
function dayOnlyTimedStart(payload, services, owner) {
  try {
    if (!enabled() || !dayOnlyCheckOn() || !payload || payload.dayOnly !== true) return null;
    if (!allServices() && !isWalk(services)) return null;
    if (String(payload.dateMode || 'exact').toLowerCase() !== 'exact') return null;
    const tf = cleanHm(payload.timeFrom);
    if (!tf) return null;
    const sd = toDate(payload.startDate);
    const day = DAY_RE.test(String(payload.startDay || '')) ? String(payload.startDay) : (sd ? sd.toISOString().slice(0, 10) : '');
    if (!day) return null;
    const r615 = require('../services/applicationReminder615');
    const tz = r615.ownerTimeZone({ location: payload.location }, owner);
    const instant = r615.wallToInstant(new Date(`${day}T${tf}:00.000Z`), tz);
    return instant ? { instant, day, tz } : null;
  } catch (_) {
    return null;
  }
}

function pastStartMessage(lang) {
  return MESSAGES[LANGS.includes(lang) ? lang : 'en'];
}

/** Corps de la réponse 400 (langue du propriétaire). */
function pastStartResponse(owner, now = new Date()) {
  return {
    error: pastStartMessage(localeOf(owner)),
    code: 'START_IN_PAST',
    suggestedStart: suggestedStart(now).toISOString(),
    serverNow: now.toISOString(),
  };
}

const legacyToleranceMs = () => {
  const raw = process.env.PAST_START_663_LEGACY_TOLERANCE_MIN;
  const m = raw === undefined || raw === '' ? NaN : Number(raw);
  return (Number.isFinite(m) && m >= 0 ? m : 15) * 60000;
};
const minBuild = () => {
  const n = Number(process.env.PAST_START_663_MIN_BUILD);
  return Number.isFinite(n) && n > 0 ? n : 663;
};

/** Build de l'app (« 23.1.625+663 » → 663) ; null pour le site, un en-tête absent ou illisible. */
function buildOf(req) {
  const raw = String((req && req.headers && req.headers['x-app-version']) || '').trim();
  const m = raw.match(/\+(\d{1,6})$/);
  return m ? Number(m[1]) : null;
}

/** Vrai si le client sait afficher la correction (app ≥ 663). */
function strictClient(req) {
  const b = buildOf(req);
  return b !== null && b >= minBuild();
}

/** Jour local « YYYY-MM-DD » d'un instant au lieu de la demande, '' si le fuseau est inconnu. */
function localDayAt(date, location) {
  try {
    const loc = location || {};
    let lat = Number(loc.lat);
    let lng = Number(loc.lng);
    if ((!Number.isFinite(lat) || !Number.isFinite(lng)) && Array.isArray(loc.coordinates)) {
      lng = Number(loc.coordinates[0]);
      lat = Number(loc.coordinates[1]);
    }
    const tz = require('./placeTimeZone663').placeTimeZone(lat, lng); // 663 (G6) — fuseau réel du lieu
    if (!tz) return '';
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
      .format(date);
  } catch (_) {
    return '';
  }
}

/**
 * Décision complète pour une création de demande :
 *  - { action: 'ok' } : rien à faire ;
 *  - { action: 'shift', from, to } : départ recalé (payload MODIFIÉ : startDate, endDate, startDay, endDay) ;
 *  - { action: 'refuse', body } : refus 400 START_IN_PAST.
 */
function resolvePastStart({ payload, services, owner, req, now = new Date() }) {
  if (!isPastStart(payload, services, now)) return resolveDayOnlyTimed({ payload, services, owner, req, now });
  const start = toDate(payload.startDate);
  const late = now.getTime() - start.getTime();
  if (!strictClient(req) && late <= legacyToleranceMs()) {
    const to = suggestedStart(now);
    const delta = to.getTime() - start.getTime();
    const end = toDate(payload.endDate);
    payload.startDate = to;
    if (end) payload.endDate = new Date(end.getTime() + delta);
    // Jours locaux recalculés au lieu de la demande ('' = inconnu si le fuseau du lieu ne l'est pas).
    if (Object.prototype.hasOwnProperty.call(payload, 'startDay') || payload.startDay !== undefined) {
      payload.startDay = localDayAt(to, payload.location);
    }
    if (end && (Object.prototype.hasOwnProperty.call(payload, 'endDay') || payload.endDay !== undefined)) {
      payload.endDay = localDayAt(payload.endDate, payload.location);
    }
    return { action: 'shift', from: start, to };
  }
  return { action: 'refuse', body: pastStartResponse(owner, now) };
}

/** 663 (FINITIONS) — même décision pour une demande « jour seul » + `timeFrom` (voir l'en-tête). */
function resolveDayOnlyTimed({ payload, services, owner, req, now = new Date() }) {
  const dt = dayOnlyTimedStart(payload, services, owner);
  if (!dt || dt.instant.getTime() >= now.getTime() - graceMs()) return { action: 'ok' };
  const late = now.getTime() - dt.instant.getTime();
  if (!strictClient(req) && late <= legacyToleranceMs()) {
    const to = suggestedStart(now);
    const w = wallOf(to, dt.tz);
    const delta = Math.round((to.getTime() - dt.instant.getTime()) / 60000);
    let timeTo = cleanHm(payload.timeTo);
    let ok = w.day === dt.day;
    if (ok && timeTo) {
      const [h, m] = timeTo.split(':').map(Number);
      const mins = h * 60 + m + delta;
      if (mins >= 24 * 60) ok = false;
      else timeTo = `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
    }
    if (ok) {
      payload.timeFrom = w.hm;
      if (cleanHm(payload.timeTo)) payload.timeTo = timeTo;
      return { action: 'shift', from: dt.instant, to, dayOnly: true };
    }
  }
  return { action: 'refuse', body: pastStartResponse(owner, now) };
}

/** null si la demande peut partir, sinon le corps du refus 400 (sans recalage : voir resolvePastStart). */
function checkPastStart({ payload, services, owner, now = new Date() }) {
  if (isPastStart(payload, services, now)) return pastStartResponse(owner, now);
  const dt = dayOnlyTimedStart(payload, services, owner);
  return dt && dt.instant.getTime() < now.getTime() - graceMs() ? pastStartResponse(owner, now) : null;
}

module.exports = {
  MESSAGES, ASAP_LEAD_MIN, isWalk, hasRealHour, suggestedStart, isPastStart, pastStartMessage,
  pastStartResponse, checkPastStart, resolvePastStart, buildOf, strictClient, localDayAt,
  dayOnlyTimedStart, resolveDayOnlyTimed,
};
